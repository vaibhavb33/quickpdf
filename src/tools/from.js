// Convert from PDF: JPG, PNG, Word, PowerPoint, Excel, PDF/A.
import { PDFDocument, PDFName, PDFString, PDFHexString, PDFDict, PDFArray, PDFStream, StandardFonts } from 'pdf-lib';
import { h, baseName, parseRanges, uniquePages, canvasToBlob, blobToBytes, formatBytes, toWinAnsi } from '../lib/util.js';
import { renderPageToCanvas, renderThumb, openPdfLib, FriendlyError, drawInvisibleText } from '../lib/pdf.js';
import { segmented, select, text, checkbox, note, range } from '../ui.js';
import { docFor, bytesFor, pdfOut } from './common.js';

async function fileCard(ctx) {
  const f = ctx.files[0];
  const doc = await docFor(f);
  const th = await renderThumb(doc, 1, 240);
  th.style.boxShadow = '0 2px 10px rgba(0,0,0,.2)';
  return h('div', { style: { display: 'flex', gap: '22px', alignItems: 'center', flexWrap: 'wrap' } },
    h('div', { style: { background: '#fff', padding: '6px', borderRadius: '8px' } }, th),
    h('div', {}, h('h3', {}, f.name), h('p', { class: 'muted' }, `${doc.numPages} page${doc.numPages === 1 ? '' : 's'} · ${formatBytes(f.size)}`)));
}

function pagePicker(n) {
  const which = segmented('Pages', [['all', 'All pages'], ['some', 'Choose pages']], 'all', (v) => { box.el.hidden = v !== 'some'; });
  const box = text('Pages to convert', n > 1 ? `1-${Math.min(n, 3)}` : '1', { placeholder: 'e.g. 1, 3-5' });
  box.el.hidden = true;
  return {
    els: [which.el, box.el],
    get: () => (which.get() === 'all' ? Array.from({ length: n }, (_, i) => i + 1) : uniquePages(parseRanges(box.get(), n))),
  };
}

// ---------------- Images ----------------
function toImages(kind) {
  return {
    async setup(ctx) {
      const f = ctx.files[0];
      const doc = await docFor(f);
      ctx.stage.append(await fileCard(ctx));
      const dpi = segmented('Resolution', [['72', '72 dpi', 'Screen'], ['150', '150 dpi', 'Standard'], ['300', '300 dpi', 'Print']], '150');
      const q = kind === 'jpg' ? range('JPG quality', 85, { min: 40, max: 100, fmt: (v) => v + '%' }) : null;
      const pages = pagePicker(doc.numPages);
      ctx.opts.append(dpi.el, ...(q ? [q.el] : []), ...pages.els);
      ctx.action(`Convert to ${kind.toUpperCase()}`, async () => {
        const list = pages.get();
        const outs = [];
        const pad = String(doc.numPages).length;
        for (let i = 0; i < list.length; i++) {
          const n = list[i];
          const page = await doc.getPage(n);
          const vp = page.getViewport({ scale: 1 });
          let scale = +dpi.get() / 72;
          const maxSide = 10000;
          if (Math.max(vp.width, vp.height) * scale > maxSide) scale = maxSide / Math.max(vp.width, vp.height);
          const c = await renderPageToCanvas(page, scale);
          const blob = kind === 'jpg' ? await canvasToBlob(c, 'image/jpeg', q.get() / 100) : await canvasToBlob(c, 'image/png');
          c.width = c.height = 0;
          page.cleanup();
          outs.push({ blob, name: `${baseName(f.name)}-${String(n).padStart(pad, '0')}.${kind}` });
          ctx.progress((i + 1) / list.length, `Page ${i + 1} of ${list.length}`);
        }
        ctx.done(outs, { summary: `${outs.length} image${outs.length > 1 ? 's' : ''} at ${dpi.get()} dpi.`, zipName: `${baseName(f.name)}-${kind}` });
      });
    },
  };
}
export const pdfToJpg = toImages('jpg');
export const pdfToPng = toImages('png');

// ---------------- text layout analysis ----------------
async function pageLines(page) {
  const tc = await page.getTextContent();
  const vp = page.getViewport({ scale: 1 });
  // Resolve real font names (for bold/italic) once the operator list is loaded.
  const names = {};
  try {
    await page.getOperatorList();
    for (const it of tc.items) {
      if (!it.fontName || names[it.fontName] !== undefined) continue;
      try { const fo = page.commonObjs.get(it.fontName); names[it.fontName] = (fo && fo.name) || ''; } catch { names[it.fontName] = ''; }
    }
  } catch { /* ignore */ }
  const items = tc.items.filter((it) => it.str && it.str.trim() !== '' || (it.str === ' ')).map((it) => {
    const [a, b, , d, e, fy] = it.transform;
    const size = Math.hypot(b, d) || Math.abs(a) || it.height || 10;
    // Convert to top-left coordinates with the page viewport (handles rotation/offset).
    const [x, y] = vp.convertToViewportPoint(e, fy);
    const fname = names[it.fontName] || (tc.styles[it.fontName] && tc.styles[it.fontName].fontFamily) || '';
    return { str: it.str, x, y, w: it.width, size, bold: /bold|black|heavy|semibold/i.test(fname), italic: /italic|oblique/i.test(fname), font: fname.replace(/^[A-Z]{6}\+/, '').replace(/[-,].*$/, '') };
  });
  items.sort((p, q) => (Math.abs(p.y - q.y) > Math.min(p.size, q.size) * 0.4 ? p.y - q.y : p.x - q.x));
  const lines = [];
  for (const it of items) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - it.y) <= Math.min(last.size, it.size) * 0.45) {
      last.items.push(it);
      last.size = Math.max(last.size, it.size);
    } else lines.push({ y: it.y, size: it.size, items: [it] });
  }
  for (const l of lines) {
    l.items.sort((p, q) => p.x - q.x);
    l.x0 = l.items[0].x;
    const lastIt = l.items[l.items.length - 1];
    l.x1 = lastIt.x + lastIt.w;
  }
  return { lines, width: vp.width, height: vp.height };
}

function lineText(line) {
  let s = '';
  let prevEnd = null;
  for (const it of line.items) {
    if (prevEnd !== null && it.x - prevEnd > it.size * 0.2 && !s.endsWith(' ') && !it.str.startsWith(' ')) s += ' ';
    s += it.str;
    prevEnd = it.x + it.w;
  }
  return s.replace(/\s+/g, ' ').trim();
}

// ---------------- Word ----------------
export const pdfToWord = {
  async setup(ctx) {
    ctx.stage.append(await fileCard(ctx));
    const mode = segmented('Conversion mode', [
      ['text', 'Editable text', 'Rebuilds paragraphs, headings, bold and italic. Recommended.'],
      ['image', 'Exact look', 'Each page as a picture: looks identical, not editable.'],
    ], 'text');
    ctx.opts.append(mode.el);
    ctx.action('Convert to Word', async () => {
      const f = ctx.files[0];
      const doc = await docFor(f);
      const D = await import('docx');
      const children = [];
      let firstVp = null;
      let totalChars = 0;
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const vp = page.getViewport({ scale: 1 });
        if (!firstVp) firstVp = vp;
        if (mode.get() === 'image') {
          const c = await renderPageToCanvas(page, 2);
          const data = await blobToBytes(await canvasToBlob(c, 'image/jpeg', 0.9));
          const maxW = 6.5 * 72, maxH = 9 * 72;
          const s = Math.min(maxW / vp.width, maxH / vp.height);
          children.push(new D.Paragraph({ pageBreakBefore: p > 1, children: [new D.ImageRun({ type: 'jpg', data, transformation: { width: Math.round(vp.width * s * 96 / 72), height: Math.round(vp.height * s * 96 / 72) } })] }));
          totalChars += 1;
        } else {
          const { lines, width } = await pageLines(page);
          const sizes = lines.map((l) => l.size).sort((a, b) => a - b);
          const body = sizes.length ? sizes[Math.floor(sizes.length / 2)] : 11;
          // Merge lines into paragraphs.
          const paras = [];
          for (const l of lines) {
            const txt = lineText(l);
            if (!txt) continue;
            totalChars += txt.length;
            const prev = paras[paras.length - 1];
            const gap = prev ? l.y - prev.lastY : Infinity;
            const sameStyle = prev && Math.abs(prev.size - l.size) < 1;
            if (prev && sameStyle && gap < l.size * 1.75 && gap > 0 && !/^[•\-–·▪●]\s/.test(txt)) {
              prev.lines.push(l); prev.lastY = l.y;
            } else paras.push({ lines: [l], size: l.size, lastY: l.y, x0: l.x0, x1: l.x1 });
          }
          let first = true;
          for (const para of paras) {
            const runs = [];
            para.lines.forEach((l, li) => {
              let prevEnd = null;
              l.items.forEach((it) => {
                let t = it.str;
                if (prevEnd !== null && it.x - prevEnd > it.size * 0.2 && !t.startsWith(' ')) t = ' ' + t;
                prevEnd = it.x + it.w;
                runs.push(new D.TextRun({ text: t, bold: it.bold, italics: it.italic, size: Math.max(12, Math.round(it.size * 2)), font: it.font || undefined }));
              });
              if (li < para.lines.length - 1) {
                const lt = lineText(l);
                if (lt.endsWith('-') && lt.length > 1) { /* hyphenated: join without space */ } else runs.push(new D.TextRun({ text: ' ' }));
              }
            });
            const isHeading = para.size >= body * 1.3 && para.lines.length <= 3;
            const lineCenter = (para.x0 + Math.max(...para.lines.map((l) => l.x1))) / 2;
            const centered = Math.abs(lineCenter - width / 2) < width * 0.05 && para.x0 > width * 0.15;
            children.push(new D.Paragraph({
              children: runs,
              pageBreakBefore: first && p > 1,
              heading: isHeading ? (para.size >= body * 1.8 ? D.HeadingLevel.HEADING_1 : D.HeadingLevel.HEADING_2) : undefined,
              alignment: centered ? D.AlignmentType.CENTER : undefined,
              spacing: { after: 120 },
            }));
            first = false;
          }
          if (first) children.push(new D.Paragraph({ pageBreakBefore: p > 1, children: [] }));
        }
        page.cleanup();
        ctx.progress(p / doc.numPages, `Page ${p} of ${doc.numPages}`);
      }
      if (mode.get() === 'text' && totalChars < 5) throw new FriendlyError('No selectable text was found — this looks like a scanned PDF. Run OCR PDF first, or choose “Exact look”.');
      const tw = (pt) => Math.round(pt * 20);
      const document = new D.Document({
        creator: 'PDFShots', title: baseName(f.name),
        sections: [{ properties: { page: { size: { width: tw(firstVp.width), height: tw(firstVp.height) }, margin: { top: tw(54), bottom: tw(54), left: tw(54), right: tw(54) } } }, children }],
      });
      const blob = await D.Packer.toBlob(document);
      ctx.done([{ blob, name: baseName(f.name) + '.docx' }], { summary: `${doc.numPages} page${doc.numPages > 1 ? 's' : ''} converted ${mode.get() === 'image' ? 'to Word, laid out exactly as in the PDF' : 'to an editable Word document'}.` });
    });
  },
};

// ---------------- PowerPoint ----------------
export const pdfToPowerpoint = {
  async setup(ctx) {
    ctx.stage.append(await fileCard(ctx));
    const notes = checkbox('Copy each page’s text into the speaker notes', true);
    const quality = segmented('Image quality', [['1.5', 'Standard'], ['2.5', 'High']], '2.5');
    ctx.opts.append(quality.el, notes.el, note('Each page becomes a full-slide picture, so the design is preserved exactly.'));
    ctx.action('Convert to PowerPoint', async () => {
      const f = ctx.files[0];
      const doc = await docFor(f);
      const { default: PptxGenJS } = await import('pptxgenjs');
      const pptx = new PptxGenJS();
      const p1 = await doc.getPage(1);
      const vp1 = p1.getViewport({ scale: 1 });
      const W = vp1.width / 72, H = vp1.height / 72;
      pptx.defineLayout({ name: 'PDF', width: W, height: H });
      pptx.layout = 'PDF';
      pptx.title = baseName(f.name);
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 1 });
        const c = await renderPageToCanvas(page, +quality.get());
        const dataUrl = c.toDataURL('image/jpeg', 0.9);
        c.width = c.height = 0;
        const slide = pptx.addSlide();
        // Fit page into the slide (pages may differ in size).
        const s = Math.min(W / (vp.width / 72), H / (vp.height / 72));
        const w = (vp.width / 72) * s, hh = (vp.height / 72) * s;
        slide.background = { color: 'FFFFFF' };
        slide.addImage({ data: dataUrl, x: (W - w) / 2, y: (H - hh) / 2, w, h: hh });
        if (notes.get()) {
          const tc = await page.getTextContent();
          const txt = tc.items.map((it) => it.str + (it.hasEOL ? '\n' : '')).join('').trim();
          if (txt) slide.addNotes(txt.slice(0, 20000));
        }
        page.cleanup();
        ctx.progress(i / doc.numPages, `Slide ${i} of ${doc.numPages}`);
      }
      const blob = await pptx.write({ outputType: 'blob' });
      ctx.done([{ blob, name: baseName(f.name) + '.pptx' }], { summary: `${doc.numPages} slide${doc.numPages > 1 ? 's' : ''} created.` });
    });
  },
};

// ---------------- Excel ----------------
function tableFromLines(lines) {
  // Column starts: cluster the x positions of text chunks separated by wide gaps.
  const chunks = [];
  for (const l of lines) {
    let cur = null;
    for (const it of l.items) {
      if (!it.str.trim()) continue;
      if (cur && it.x - (cur.x + cur.w) < it.size * 0.9) { cur.str += (it.x - (cur.x + cur.w) > it.size * 0.15 ? ' ' : '') + it.str; cur.w = it.x + it.w - cur.x; }
      else { cur = { x: it.x, w: it.w, str: it.str, size: it.size }; chunks.push({ line: l, chunk: cur }); }
    }
  }
  const xs = chunks.map((c) => c.chunk.x).sort((a, b) => a - b);
  const cols = [];
  for (const x of xs) {
    const c = cols.find((cc) => Math.abs(cc.x - x) < 14);
    if (c) { c.n++; c.x = (c.x * (c.n - 1) + x) / c.n; } else cols.push({ x, n: 1 });
  }
  cols.sort((a, b) => a.x - b.x);
  const rows = lines.map(() => []);
  for (const { line, chunk } of chunks) {
    const r = lines.indexOf(line);
    let best = 0, bd = Infinity;
    cols.forEach((c, i) => { const d = Math.abs(c.x - chunk.x); if (d < bd) { bd = d; best = i; } });
    const t = chunk.str.trim();
    rows[r][best] = rows[r][best] ? rows[r][best] + ' ' + t : t;
  }
  return rows.map((r) => Array.from({ length: cols.length }, (_, i) => {
    const v = r[i];
    if (v == null) return null;
    const num = v.replace(/[\s,]/g, '');
    if (/^-?\(?\$?€?£?\d+(\.\d+)?\)?%?$/.test(num) && !/^0\d/.test(num)) {
      let n = parseFloat(num.replace(/[()$€£%]/g, ''));
      if (/^\(.*\)$/.test(num)) n = -n;
      if (num.endsWith('%')) return { v: n / 100, t: 'n', z: '0.##%' };
      if (Number.isFinite(n)) return n;
    }
    return v;
  }));
}

export const pdfToExcel = {
  async setup(ctx) {
    ctx.stage.append(await fileCard(ctx));
    const layout = segmented('Sheets', [['page', 'One sheet per page'], ['one', 'All pages in one sheet']], 'page');
    ctx.opts.append(layout.el, note('Text is placed into rows and columns by its position. Numbers are stored as real numbers so formulas work.'));
    ctx.action('Convert to Excel', async () => {
      const f = ctx.files[0];
      const doc = await docFor(f);
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      const all = [];
      let cells = 0;
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const { lines } = await pageLines(page);
        const rows = tableFromLines(lines);
        cells += rows.reduce((s, r) => s + r.filter((c) => c != null).length, 0);
        if (layout.get() === 'page') {
          const ws = XLSX.utils.aoa_to_sheet(rows.length ? rows : [['(no text on this page)']]);
          ws['!cols'] = (rows[0] || []).map((_, i) => ({ wch: Math.min(60, Math.max(8, ...rows.map((r) => String(r[i] && r[i].v !== undefined ? r[i].v : r[i] ?? '').length))) }));
          XLSX.utils.book_append_sheet(wb, ws, `Page ${p}`);
        } else {
          if (all.length) all.push([]);
          all.push(...rows);
        }
        page.cleanup();
        ctx.progress(p / doc.numPages, `Page ${p} of ${doc.numPages}`);
      }
      if (!cells) throw new FriendlyError('No selectable text was found — this looks like a scanned PDF. Run OCR PDF first.');
      if (layout.get() === 'one') XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(all), 'Data');
      const data = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      ctx.done([{ blob: new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name: baseName(f.name) + '.xlsx' }], { summary: `${cells.toLocaleString()} cells extracted from ${doc.numPages} page${doc.numPages > 1 ? 's' : ''}.` });
    });
  },
};

// ---------------- PDF/A ----------------
function srgbIcc() {
  const tags = [];
  const enc = new TextEncoder();
  const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const s15 = (v) => u32(Math.round(v * 65536) >>> 0);
  const sig = (s) => [...enc.encode(s)];
  const desc = (() => {
    const txt = 'sRGB IEC61966-2.1';
    const b = [...sig('desc'), 0, 0, 0, 0, ...u32(txt.length + 1), ...sig(txt), 0, ...u32(0), ...u32(0), 0, 0, 0, ...new Array(67).fill(0)];
    return b;
  })();
  const cprt = [...sig('text'), 0, 0, 0, 0, ...sig('No copyright, use freely'), 0];
  const xyz = (x, y, z) => [...sig('XYZ '), 0, 0, 0, 0, ...s15(x), ...s15(y), ...s15(z)];
  const curv = [...sig('curv'), 0, 0, 0, 0, ...u32(1), 0x02, 0x33, 0, 0]; // gamma 2.2 (u8Fixed8 = 0x0233)
  tags.push(['desc', desc], ['cprt', cprt], ['wtpt', xyz(0.9642, 1.0, 0.8249)],
    ['rXYZ', xyz(0.4361, 0.2225, 0.0139)], ['gXYZ', xyz(0.3851, 0.7169, 0.0971)], ['bXYZ', xyz(0.1431, 0.0606, 0.7141)],
    ['rTRC', curv], ['gTRC', curv], ['bTRC', curv]);
  const tableSize = 4 + tags.length * 12;
  let offset = 128 + tableSize;
  const entries = [], data = [];
  const seen = new Map();
  for (const [s, b] of tags) {
    const key = b.join(',');
    if (seen.has(key)) { entries.push([s, seen.get(key), b.length]); continue; }
    while (offset % 4) { data.push(0); offset++; }
    entries.push([s, offset, b.length]);
    seen.set(key, offset);
    data.push(...b);
    offset += b.length;
  }
  while (offset % 4) { data.push(0); offset++; }
  const size = offset;
  const header = [...u32(size), 0, 0, 0, 0, ...u32(0x02100000), ...sig('mntr'), ...sig('RGB '), ...sig('XYZ '),
    ...new Array(12).fill(0), ...sig('acsp'), ...new Array(4).fill(0), ...u32(0), ...new Array(8).fill(0), ...new Array(8).fill(0), ...u32(0),
    ...s15(0.9642), ...s15(1.0), ...s15(0.8249), ...new Array(4).fill(0), ...new Array(44).fill(0)];
  const table = [...u32(tags.length)];
  for (const [s, off, len] of entries) table.push(...sig(s), ...u32(off), ...u32(len));
  return new Uint8Array([...header, ...table, ...data]);
}

function xmlEsc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function pdfDate(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

function unembeddedFonts(doc) {
  const missing = new Set();
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict)) continue;
    if (obj.get(PDFName.of('Type')) !== PDFName.of('Font')) continue;
    const sub = obj.get(PDFName.of('Subtype'));
    if (sub === PDFName.of('Type0') || sub === PDFName.of('Type3')) continue;
    const fd = doc.context.lookup(obj.get(PDFName.of('FontDescriptor')));
    const base = obj.get(PDFName.of('BaseFont'));
    if (!(fd instanceof PDFDict) || !(fd.get(PDFName.of('FontFile')) || fd.get(PDFName.of('FontFile2')) || fd.get(PDFName.of('FontFile3')))) {
      missing.add(base ? base.asString().slice(1) : 'unknown');
    }
  }
  return [...missing];
}

export const pdfToPdfa = {
  async setup(ctx) {
    ctx.stage.append(await fileCard(ctx));
    const part = segmented('Conformance', [['2', 'PDF/A-2b', 'Recommended: modern archival standard.'], ['1', 'PDF/A-1b', 'Oldest, most widely required.']], '2');
    const mode = segmented('Fonts', [
      ['keep', 'Keep text as is', 'Best when all fonts are embedded.'],
      ['flatten', 'Flatten pages', 'Guarantees font compliance: pages become images with an invisible, searchable text layer.'],
    ], 'keep');
    ctx.opts.append(part.el, mode.el);
    const f = ctx.files[0];
    const probe = await openPdfLib(await bytesFor(f));
    const missing = unembeddedFonts(probe);
    if (missing.length) ctx.opts.append(note(`This PDF uses ${missing.length} font${missing.length > 1 ? 's' : ''} that ${missing.length > 1 ? 'are' : 'is'} not embedded (${missing.slice(0, 3).join(', ')}${missing.length > 3 ? '…' : ''}). PDF/A requires embedded fonts, so choose “Flatten pages” for a fully compliant file.`, 'warn'));
    ctx.action('Convert to PDF/A', async () => {
      let doc;
      if (mode.get() === 'flatten') {
        const src = await docFor(f);
        doc = await PDFDocument.create();
        const font = await doc.embedFont(StandardFonts.Helvetica);
        for (let i = 1; i <= src.numPages; i++) {
          const page = await src.getPage(i);
          const vp = page.getViewport({ scale: 1 });
          const c = await renderPageToCanvas(page, 2.5);
          const img = await doc.embedJpg(await blobToBytes(await canvasToBlob(c, 'image/jpeg', 0.9)));
          c.width = c.height = 0;
          const p = doc.addPage([vp.width, vp.height]);
          p.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
          const tc = await page.getTextContent();
          for (const it of tc.items) {
            const s = toWinAnsi(it.str || '');
            if (!s.trim()) continue;
            const [x, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
            const size = Math.max(1, Math.hypot(it.transform[2], it.transform[3]) || 10);
            // Invisible text via render mode 3 (allowed in PDF/A; transparency is not in PDF/A-1).
            try { drawInvisibleText(p, font, s, x, vp.height - y, size, it.width || undefined); } catch { /* skip */ }
          }
          page.cleanup();
          ctx.progress(i / src.numPages * 0.8, `Flattening page ${i} of ${src.numPages}`);
        }
      } else {
        doc = await openPdfLib(await bytesFor(f));
      }
      const now = new Date();
      const title = (doc.getTitle && doc.getTitle()) || baseName(f.name);
      doc.setTitle(title);
      doc.setProducer('PDFShots PDF/A converter');
      doc.setCreator('PDFShots');
      doc.setCreationDate(now);
      doc.setModificationDate(now);
      const cat = doc.catalog;
      // Remove things PDF/A forbids.
      cat.delete(PDFName.of('OpenAction'));
      cat.delete(PDFName.of('AA'));
      const names = doc.context.lookup(cat.get(PDFName.of('Names')));
      if (names instanceof PDFDict) { names.delete(PDFName.of('JavaScript')); names.delete(PDFName.of('EmbeddedFiles')); }
      // OutputIntent with an sRGB profile.
      const icc = doc.context.stream(srgbIcc(), { N: 3 });
      const iccRef = doc.context.register(icc);
      const intent = doc.context.obj({
        Type: 'OutputIntent', S: 'GTS_PDFA1',
        OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'), Info: PDFString.of('sRGB IEC61966-2.1'), RegistryName: PDFString.of('http://www.color.org'),
        DestOutputProfile: iccRef,
      });
      cat.set(PDFName.of('OutputIntents'), doc.context.obj([doc.context.register(intent)]));
      // XMP metadata.
      const iso = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
      const xmp = `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>${part.get()}</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(title)}</rdf:li></rdf:Alt></dc:title></rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreateDate>${iso}</xmp:CreateDate><xmp:ModifyDate>${iso}</xmp:ModifyDate><xmp:MetadataDate>${iso}</xmp:MetadataDate><xmp:CreatorTool>PDFShots</xmp:CreatorTool></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>PDFShots PDF/A converter</pdf:Producer></rdf:Description>
</rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
      const meta = doc.context.stream(new TextEncoder().encode(xmp), { Type: 'Metadata', Subtype: 'XML' });
      cat.set(PDFName.of('Metadata'), doc.context.register(meta));
      // File identifier.
      const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
      doc.context.trailerInfo.ID = doc.context.obj([PDFHexString.of(id), PDFHexString.of(id)]);
      void pdfDate; void PDFArray; void PDFStream;
      ctx.progress(0.95, 'Saving…');
      // PDF/A-1 forbids object streams; keep the classic layout for both parts.
      const bytes = await doc.save({ useObjectStreams: false });
      // PDF/A-1 is based on PDF 1.4. pdf-lib always writes "%PDF-1.7"; the replacement has
      // the same length, so every byte offset in the cross-reference table stays valid.
      if (part.get() === '1' && bytes[5] === 0x31 && bytes[6] === 0x2e && bytes[7] === 0x37) bytes[7] = 0x34;
      const stillMissing = mode.get() === 'keep' ? missing : [];
      ctx.done([pdfOut(bytes, `${baseName(f.name)}_pdfa.pdf`)], {
        summary: `Saved as PDF/A-${part.get()}b with XMP identification and an sRGB output intent.`,
        note: stillMissing.length ? `Note: ${stillMissing.length} font${stillMissing.length > 1 ? 's are' : ' is'} still not embedded, so strict validators (veraPDF) will flag it. Use “Flatten pages” for guaranteed compliance.` : 'You can verify the result with a validator such as veraPDF.',
      });
    });
  },
};
