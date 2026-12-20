// Compress, Repair, OCR.
import { PDFDocument, PDFName, PDFRawStream, PDFArray, PDFNumber, PDFDict, decodePDFRawStream, degrees } from 'pdf-lib';
import { h, baseName, formatBytes, canvasToBlob, blobToBytes } from '../lib/util.js';
import { openPdfLib, openPdfJs, renderPageToCanvas, savePdf, FriendlyError, isPdfBytes, closePdf } from '../lib/pdf.js';
import { qpdfRewrite } from '../lib/qpdf.js';
import { segmented, checkbox, note } from '../ui.js';
import { docFor, bytesFor, pdfOut } from './common.js';
import { renderThumb } from '../lib/pdf.js';

async function fileCard(ctx) {
  const f = ctx.files[0];
  const doc = await docFor(f);
  const th = await renderThumb(doc, 1, 260);
  th.style.boxShadow = '0 2px 10px rgba(0,0,0,.2)';
  return h('div', { style: { display: 'flex', gap: '22px', alignItems: 'center', flexWrap: 'wrap' } },
    h('div', { style: { background: '#fff', padding: '6px', borderRadius: '8px' } }, th),
    h('div', {}, h('h3', {}, f.name), h('p', { class: 'muted' }, `${doc.numPages} page${doc.numPages === 1 ? '' : 's'} · ${formatBytes(f.size)}`)));
}

// ---------------- Compress ----------------
const LEVELS = {
  light: { images: false },
  balanced: { images: true, maxDim: 2000, quality: 0.72 },
  strong: { images: true, maxDim: 1300, quality: 0.5 },
};

function nameOf(v) { return v instanceof PDFName ? v.asString() : null; }

function colorComponents(cs, ctxObj) {
  let v = cs;
  if (v && ctxObj) v = ctxObj.lookup(v);
  const n = nameOf(v);
  if (n === '/DeviceRGB' || n === '/CalRGB') return 3;
  if (n === '/DeviceGray' || n === '/CalGray') return 1;
  if (v instanceof PDFArray && v.size() >= 2) {
    const kind = nameOf(v.get(0));
    if (kind === '/ICCBased') {
      const stream = ctxObj.lookup(v.get(1));
      const nn = stream && stream.dict ? stream.dict.get(PDFName.of('N')) : null;
      const num = nn instanceof PDFNumber ? nn.asNumber() : 0;
      return num === 3 || num === 1 ? num : 0;
    }
  }
  return 0;
}

async function recompressImages(doc, level, onProgress) {
  const context = doc.context;
  const objs = context.enumerateIndirectObjects();
  let changed = 0;
  let i = 0;
  for (const [ref, obj] of objs) {
    i++;
    if (i % 20 === 0) onProgress && onProgress(i / objs.length);
    if (!(obj instanceof PDFRawStream)) continue;
    const d = obj.dict;
    if (d.get(PDFName.of('Subtype')) !== PDFName.of('Image')) continue;
    if (d.get(PDFName.of('ImageMask'))) continue;
    if (d.get(PDFName.of('Decode')) || d.get(PDFName.of('Mask'))) continue;
    const w = context.lookup(d.get(PDFName.of('Width')));
    const hgt = context.lookup(d.get(PDFName.of('Height')));
    const bpc = context.lookup(d.get(PDFName.of('BitsPerComponent')));
    if (!(w instanceof PDFNumber) || !(hgt instanceof PDFNumber)) continue;
    const W = w.asNumber(), H = hgt.asNumber();
    if (W < 64 || H < 64 || obj.contents.length < 24 * 1024) continue;
    const comps = colorComponents(d.get(PDFName.of('ColorSpace')), context);
    if (!comps) continue;
    let filter = context.lookup(d.get(PDFName.of('Filter')));
    if (filter instanceof PDFArray) filter = filter.size() === 1 ? filter.get(0) : null;
    const fname = nameOf(filter);
    let bitmap = null;
    try {
      if (fname === '/DCTDecode') {
        bitmap = await createImageBitmap(new Blob([obj.contents], { type: 'image/jpeg' }));
      } else if (fname === '/FlateDecode' && !d.get(PDFName.of('DecodeParms')) && bpc instanceof PDFNumber && bpc.asNumber() === 8) {
        const raw = decodePDFRawStream(obj).decode();
        if (raw.length < W * H * comps) continue;
        const rgba = new Uint8ClampedArray(W * H * 4);
        for (let p = 0, q = 0; p < W * H; p++, q += comps) {
          const r = raw[q], g = comps === 3 ? raw[q + 1] : r, b = comps === 3 ? raw[q + 2] : r;
          rgba[p * 4] = r; rgba[p * 4 + 1] = g; rgba[p * 4 + 2] = b; rgba[p * 4 + 3] = 255;
        }
        bitmap = await createImageBitmap(new ImageData(rgba, W, H));
      } else continue;
    } catch { continue; }
    const scale = Math.min(1, level.maxDim / Math.max(W, H));
    const nw = Math.max(1, Math.round(W * scale)), nh = Math.max(1, Math.round(H * scale));
    const canvas = document.createElement('canvas');
    canvas.width = nw; canvas.height = nh;
    const cx = canvas.getContext('2d');
    cx.fillStyle = '#fff';
    cx.fillRect(0, 0, nw, nh);
    cx.drawImage(bitmap, 0, 0, nw, nh);
    bitmap.close && bitmap.close();
    const jpg = await blobToBytes(await canvasToBlob(canvas, 'image/jpeg', level.quality));
    if (jpg.length >= obj.contents.length * 0.92) continue;
    const dict = {
      Type: 'XObject', Subtype: 'Image', Width: nw, Height: nh,
      ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode',
    };
    const smask = d.get(PDFName.of('SMask'));
    const stream = context.stream(jpg, dict);
    if (smask) stream.dict.set(PDFName.of('SMask'), smask);
    const interp = d.get(PDFName.of('Interpolate'));
    if (interp) stream.dict.set(PDFName.of('Interpolate'), interp);
    context.assign(ref, stream);
    changed++;
  }
  return changed;
}

export const compressPdf = {
  async setup(ctx) {
    ctx.stage.append(await fileCard(ctx));
    const level = segmented('Compression level', [
      ['light', 'Light', 'Lossless: rebuilds and recompresses the file structure.'],
      ['balanced', 'Balanced', 'Re-encodes large photos (max 2000 px). Recommended.'],
      ['strong', 'Strong', 'Smallest file. Photos down to 1300 px, lower quality.'],
    ], 'balanced');
    const strip = checkbox('Remove document metadata (title, author, XMP)');
    ctx.opts.append(level.el, strip.el, note('Text and vector graphics are never rasterized, so they stay perfectly sharp.'));
    ctx.action('Compress PDF', async () => {
      const f = ctx.files[0];
      const original = await bytesFor(f);
      const lv = LEVELS[level.get()];
      ctx.progress(0.05, 'Reading PDF…');
      const doc = await openPdfLib(original);
      let changed = 0;
      if (lv.images) changed = await recompressImages(doc, lv, (p) => ctx.progress(0.05 + p * 0.6, 'Optimizing images…'));
      if (strip.get()) {
        doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]); doc.setProducer(''); doc.setCreator('');
        doc.catalog.delete(PDFName.of('Metadata'));
      }
      ctx.progress(0.7, 'Rebuilding file…');
      const viaLib = await doc.save({ useObjectStreams: true });
      ctx.progress(0.8, 'Recompressing streams…');
      let best = viaLib;
      try {
        const r = await qpdfRewrite(viaLib, ['--object-streams=generate', '--compress-streams=y', '--recompress-flate', '--compression-level=9']);
        if (r.ok && r.out.length < best.length && isPdfBytes(r.out)) best = r.out;
      } catch (e) { console.warn('qpdf optimise skipped', e); }
      ctx.progress(1, 'Done');
      if (best.length >= original.length) {
        ctx.done([pdfOut(original, `${baseName(f.name)}_compressed.pdf`)], {
          compare: true, title: 'Already optimized',
          summary: 'This PDF is already compact — PDFShots could not make it smaller, so your original is returned unchanged.',
          note: level.get() === 'light' ? 'Try Balanced or Strong to re-encode embedded photos.' : null,
        });
        return;
      }
      ctx.done([pdfOut(best, `${baseName(f.name)}_compressed.pdf`)], {
        compare: true,
        summary: `${formatBytes(original.length)} → ${formatBytes(best.length)}${changed ? ` · ${changed} image${changed > 1 ? 's' : ''} re-encoded` : ''}`,
      });
    });
  },
};

// ---------------- Repair ----------------
export const repairPdf = {
  async setup(ctx) {
    const f = ctx.files[0];
    const bytes = await bytesFor(f);
    let ok = true;
    try { await docFor(f); } catch { ok = false; }
    ctx.stage.append(ok ? await fileCard(ctx) : h('div', {}, h('h3', {}, f.name), h('p', { class: 'muted' }, formatBytes(f.size)), note('This file could not be opened as-is. Repair will try to rebuild it.', 'warn')));
    ctx.opts.append(note('Repair rebuilds the cross-reference table and object structure. If that is not enough, each readable page is rebuilt from scratch.'));
    ctx.action('Repair PDF', async () => {
      if (!isPdfBytes(bytes)) throw new FriendlyError('This file has no PDF header, so it is not a PDF (or it is too damaged to recover).');
      const tryOpen = async (b) => { try { const d = await openPdfJs(b); const n = d.numPages; await closePdf(d); return n; } catch { return 0; } };
      // 1. qpdf structural repair.
      ctx.progress(0.2, 'Rebuilding structure with qpdf…');
      try {
        const r = await qpdfRewrite(bytes, ['--object-streams=preserve']);
        if (r.out && (await tryOpen(r.out))) {
          ctx.done([pdfOut(r.out, `${baseName(f.name)}_repaired.pdf`)], { summary: `Repaired with a full structure rebuild (${await tryOpen(r.out)} pages).`, note: r.code === 3 ? 'qpdf fixed these problems:\n' + r.log.split('\n').slice(0, 6).join('\n') : null });
          return;
        }
      } catch (e) { console.warn(e); }
      // 2. pdf-lib tolerant parse.
      ctx.progress(0.5, 'Trying tolerant parser…');
      try {
        const d = await PDFDocument.load(bytes, { ignoreEncryption: true, throwOnInvalidObject: false, updateMetadata: false });
        if (d.getPageCount() > 0) {
          const out = await d.save();
          if (await tryOpen(out)) { ctx.done([pdfOut(out, `${baseName(f.name)}_repaired.pdf`)], { summary: `Recovered ${d.getPageCount()} page${d.getPageCount() === 1 ? '' : 's'}.` }); return; }
        }
      } catch (e) { console.warn(e); }
      // 3. Page-by-page rebuild from rendering.
      ctx.progress(0.6, 'Rebuilding page by page…');
      let doc;
      try { doc = await openPdfJs(bytes); } catch { throw new FriendlyError('This PDF is too damaged to recover: no readable pages were found.'); }
      const out = await PDFDocument.create();
      let good = 0;
      for (let i = 1; i <= doc.numPages; i++) {
        try {
          const page = await doc.getPage(i);
          const vp = page.getViewport({ scale: 1 });
          const c = await renderPageToCanvas(page, 2);
          const img = await out.embedJpg(await blobToBytes(await canvasToBlob(c, 'image/jpeg', 0.9)));
          const p = out.addPage([vp.width, vp.height]);
          p.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
          good++;
        } catch (e) { console.warn('page', i, e); }
        ctx.progress(0.6 + 0.4 * (i / doc.numPages), `Page ${i} of ${doc.numPages}`);
      }
      if (!good) throw new FriendlyError('No pages could be recovered from this file.');
      ctx.done([pdfOut(await savePdf(out), `${baseName(f.name)}_repaired.pdf`)], { summary: `Recovered ${good} of ${doc.numPages} pages as images.`, note: 'The structure was too damaged to keep the text layer. Run OCR PDF on the result to make it searchable again.' });
    });
  },
};

// ---------------- OCR ----------------
export const OCR_LANGS = [
  ['eng', 'English'], ['spa', 'Spanish'], ['fra', 'French'], ['deu', 'German'], ['ita', 'Italian'], ['por', 'Portuguese'],
  ['nld', 'Dutch'], ['hin', 'Hindi'], ['chi_sim', 'Chinese (Simplified)'], ['jpn', 'Japanese'], ['kor', 'Korean'],
  ['ara', 'Arabic'], ['rus', 'Russian'], ['tur', 'Turkish'], ['pol', 'Polish'],
];

function placeOnPage(page, emb, rotation) {
  const crop = page.getCropBox();
  const r = ((rotation % 360) + 360) % 360;
  const W = crop.width, H = crop.height;
  const vw = r % 180 ? H : W, vh = r % 180 ? W : H;
  let x = crop.x, y = crop.y;
  if (r === 90) x = crop.x + W;
  else if (r === 180) { x = crop.x + W; y = crop.y + H; }
  else if (r === 270) y = crop.y + H;
  page.drawPage(emb, { x, y, width: vw, height: vh, rotate: degrees(r) });
}

export const ocrPdf = {
  async setup(ctx) {
    ctx.stage.append(await fileCard(ctx));
    const sel = new Set(['eng']);
    const langBox = h('div', { class: 'sheet-list' }, OCR_LANGS.map(([code, name]) => {
      const c = checkbox(name, code === 'eng', (on) => { if (on) sel.add(code); else sel.delete(code); });
      return c.el;
    }));
    const skip = checkbox('Skip pages that already have text', true);
    const quality = segmented('Accuracy', [['fast', 'Faster'], ['best', 'More accurate']], 'best');
    ctx.opts.append(h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Document language(s)'), langBox), quality.el, skip.el,
      note('The OCR engine and language data download once (2–15 MB per language) and are cached. Your PDF stays on this device.'));
    ctx.action('Run OCR', async () => {
      if (!sel.size) throw new FriendlyError('Choose at least one language.');
      const f = ctx.files[0];
      const bytes = await bytesFor(f);
      const doc = await docFor(f);
      const out = await openPdfLib(bytes);
      ctx.progress(0.01, 'Loading OCR engine…');
      const { createWorker } = await import('tesseract.js');
      let pageNo = 0;
      const total = doc.numPages;
      const worker = await createWorker([...sel], 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') ctx.progress((pageNo - 1 + m.progress) / total, `Reading page ${pageNo} of ${total}…`);
          else if (/loading|initializ/i.test(m.status) && pageNo === 0) ctx.progress(0.02, m.status.replace(/^\w/, (c) => c.toUpperCase()) + '…');
        },
      });
      let done = 0, skipped = 0, chars = 0;
      try {
        for (let i = 1; i <= total; i++) {
          pageNo = i;
          const page = await doc.getPage(i);
          if (skip.get()) {
            const tc = await page.getTextContent();
            if (tc.items.map((x) => x.str || '').join('').trim().length > 20) { skipped++; continue; }
          }
          const vp1 = page.getViewport({ scale: 1 });
          const dpi = quality.get() === 'best' ? 300 : 200;
          let scale = dpi / 72;
          const maxDim = 4200;
          if (Math.max(vp1.width, vp1.height) * scale > maxDim) scale = maxDim / Math.max(vp1.width, vp1.height);
          const canvas = await renderPageToCanvas(page, scale);
          await worker.setParameters({ user_defined_dpi: String(Math.round(scale * 72)) });
          const { data } = await worker.recognize(canvas, { pdfTitle: f.name, pdfTextOnly: true }, { pdf: true, text: true });
          canvas.width = canvas.height = 0;
          chars += (data.text || '').trim().length;
          if (!data.pdf) continue;
          const [emb] = await out.embedPdf(new Uint8Array(data.pdf), [0]);
          const target = out.getPage(i - 1);
          placeOnPage(target, emb, target.getRotation().angle || 0);
          done++;
        }
      } finally {
        await worker.terminate();
      }
      if (!done && skipped === total) throw new FriendlyError('Every page already has selectable text, so no OCR was needed. Untick “Skip pages that already have text” to OCR them anyway.');
      const saved = await out.save({ useObjectStreams: true });
      ctx.done([pdfOut(saved, `${baseName(f.name)}_ocr.pdf`)], {
        summary: `Text layer added to ${done} page${done === 1 ? '' : 's'}${skipped ? `, ${skipped} already had text` : ''}. ${chars.toLocaleString()} characters recognized.`,
        note: chars === 0 ? 'No text was recognized. Check that the document language is correct and that the scan is legible.' : null,
      });
    });
  },
};
