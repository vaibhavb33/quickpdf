// Convert to PDF: images, Word, PowerPoint, Excel, HTML.
import { PDFDocument, degrees } from 'pdf-lib';
import Sortable from 'sortablejs';
import { h, baseName, esc, formatBytes, canvasToBlob, blobToBytes, fileToImage, readBytes } from '../lib/util.js';
import { FriendlyError } from '../lib/pdf.js';
import { flowToPdf, fixedToPdf, PAGE_SIZES } from '../lib/html2pdf.js';
import { segmented, select, checkbox, note, text } from '../ui.js';
import { pdfOut, stageBar } from './common.js';
import { fileExt } from '../registry.js';

function pageSizeSelect(withFit) {
  const opts = [['a4', 'A4'], ['letter', 'US Letter'], ['legal', 'US Legal'], ['a3', 'A3'], ['a5', 'A5']];
  if (withFit) opts.unshift(['fit', 'Same as image']);
  return select('Page size', opts, withFit ? 'fit' : 'a4');
}

// ---------------- Images ----------------
function jpegOrientation(bytes) {
  // Minimal EXIF parser: returns orientation 1-8 (1 = normal).
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return 1;
  let off = 2;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  while (off + 4 < bytes.length) {
    if (view.getUint8(off) !== 0xff) return 1;
    const marker = view.getUint8(off + 1);
    const len = view.getUint16(off + 2);
    if (marker === 0xe1 && view.getUint32(off + 4) === 0x45786966) {
      const tiff = off + 10;
      const little = view.getUint16(tiff) === 0x4949;
      const ifd = tiff + view.getUint32(tiff + 4, little);
      const count = view.getUint16(ifd, little);
      for (let i = 0; i < count; i++) {
        const e = ifd + 2 + i * 12;
        if (e + 10 > bytes.length) return 1;
        if (view.getUint16(e, little) === 0x0112) return view.getUint16(e + 8, little) || 1;
      }
      return 1;
    }
    if (marker === 0xda) return 1;
    off += 2 + len;
  }
  return 1;
}

async function imageEntry(file) {
  const bytes = await readBytes(file);
  const ext = fileExt(file.name);
  const isJpg = file.type === 'image/jpeg' || ext === 'jpg' || ext === 'jpeg';
  const isPng = file.type === 'image/png' || ext === 'png';
  const img = await fileToImage(file);
  return { file, bytes, isJpg, isPng, orient: isJpg ? jpegOrientation(bytes) : 1, w: img.naturalWidth, h: img.naturalHeight, img, rot: 0 };
}

async function embedImage(pdf, e) {
  // Re-encode when the browser must apply EXIF rotation, for non-JPG/PNG formats, or when the user rotated it.
  if (e.isJpg && e.orient === 1 && !e.rot) { try { return await pdf.embedJpg(e.bytes); } catch { /* fall through */ } }
  if (e.isPng && !e.rot) { try { return await pdf.embedPng(e.bytes); } catch { /* fall through */ } }
  const quarter = (e.rot / 90) % 2 === 1;
  const c = document.createElement('canvas');
  c.width = quarter ? e.h : e.w;
  c.height = quarter ? e.w : e.h;
  const cx = c.getContext('2d');
  cx.translate(c.width / 2, c.height / 2);
  cx.rotate((e.rot * Math.PI) / 180);
  const hasAlpha = !e.isJpg;
  if (!hasAlpha) { cx.fillStyle = '#fff'; cx.fillRect(-c.width, -c.height, c.width * 2, c.height * 2); }
  cx.drawImage(e.img, -e.w / 2, -e.h / 2, e.w, e.h);
  if (e.isJpg) return pdf.embedJpg(await blobToBytes(await canvasToBlob(c, 'image/jpeg', 0.95)));
  return pdf.embedPng(await blobToBytes(await canvasToBlob(c, 'image/png')));
}

function imagesTool() {
  return {
    async setup(ctx) {
      const cache = new Map();
      const getEntry = async (f) => { if (!cache.has(f)) cache.set(f, imageEntry(f)); return cache.get(f); };
      const grid = h('div', { class: 'img-grid' });
      const count = h('span', { class: 'stage-title' });
      const draw = () => {
        count.textContent = `${ctx.files.length} image${ctx.files.length === 1 ? '' : 's'}`;
        ctx.setActionEnabled(ctx.files.length > 0);
        grid.replaceChildren(...ctx.files.map((f) => {
          const im = h('img', { alt: f.name });
          const card = h('div', { class: 'img-card' }, im,
            h('button', { type: 'button', class: 'x-btn', 'aria-label': 'Remove ' + f.name, onclick: () => ctx.setFiles(ctx.files.filter((x) => x !== f)) }, '✕'),
            h('button', { type: 'button', class: 'x-btn rot', title: 'Rotate', 'aria-label': 'Rotate ' + f.name, onclick: async () => { const e = await getEntry(f); e.rot = (e.rot + 90) % 360; im.style.transform = `rotate(${e.rot}deg)`; } }, '⟳'),
            h('div', { class: 'cap', title: f.name }, f.name));
          card._file = f;
          getEntry(f).then((e) => { im.src = e.img.src; im.style.transform = `rotate(${e.rot}deg)`; }).catch(() => { card.append(h('div', { class: 'cap', style: { color: 'var(--bad)' } }, 'Unreadable image')); });
          return card;
        }));
      };
      Sortable.create(grid, { delay: 180, delayOnTouchOnly: true, touchStartThreshold: 5, animation: 160, filter: '.x-btn', preventOnFilter: false, onEnd: () => ctx.setFiles([...grid.children].map((c) => c._file)) });
      ctx.onFiles(draw);
      ctx.stage.append(stageBar([count], [
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => ctx.setFiles([...ctx.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))) }, 'Sort A→Z'),
        h('button', { type: 'button', class: 'btn primary small', onclick: () => ctx.pickMore() }, '+ Add images')]), grid);
      draw();
      const size = pageSizeSelect(true);
      const orient = segmented('Orientation', [['auto', 'Auto'], ['portrait', 'Portrait'], ['landscape', 'Landscape']], 'auto');
      const margin = segmented('Margin', [['0', 'None'], ['18', 'Small'], ['40', 'Large']], '0');
      ctx.opts.append(size.el, orient.el, margin.el, note('Drag images to set the page order.'));
      ctx.action('Convert to PDF', async () => {
        if (!ctx.files.length) throw new FriendlyError('Add at least one image.');
        const pdf = await PDFDocument.create();
        for (let i = 0; i < ctx.files.length; i++) {
          const e = await getEntry(ctx.files[i]);
          const img = await embedImage(pdf, e);
          const iw = img.width, ih = img.height;
          const m = +margin.get();
          let pw, ph;
          if (size.get() === 'fit') { pw = iw * 0.75 + m * 2; ph = ih * 0.75 + m * 2; }
          else {
            [pw, ph] = PAGE_SIZES[size.get()];
            const o = orient.get();
            if ((o === 'landscape') || (o === 'auto' && iw > ih)) [pw, ph] = [ph, pw];
          }
          const page = pdf.addPage([pw, ph]);
          const s = Math.min((pw - m * 2) / iw, (ph - m * 2) / ih, size.get() === 'fit' ? 0.75 : Infinity);
          const dw = iw * s, dh = ih * s;
          page.drawImage(img, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
          ctx.progress((i + 1) / ctx.files.length, `Image ${i + 1} of ${ctx.files.length}`);
        }
        const name = ctx.files.length === 1 ? baseName(ctx.files[0].name) + '.pdf' : 'images.pdf';
        ctx.done([pdfOut(await pdf.save(), name)], { summary: `${ctx.files.length} image${ctx.files.length > 1 ? 's' : ''} → ${pdf.getPageCount()} page${pdf.getPageCount() === 1 ? '' : 's'}.` });
      });
    },
  };
}
export const jpgToPdf = imagesTool();
export const pngToPdf = imagesTool();

// ---------------- shared document page options ----------------
function docPageOptions(ctx, { orientationDefault = 'portrait' } = {}) {
  const size = pageSizeSelect(false);
  const orient = segmented('Orientation', [['portrait', 'Portrait'], ['landscape', 'Landscape']], orientationDefault);
  const margin = segmented('Margins', [['20', 'Narrow'], ['48', 'Normal'], ['72', 'Wide']], '48');
  ctx.opts.append(size.el, orient.el, margin.el);
  return () => {
    let [w, hh] = PAGE_SIZES[size.get()];
    if (orient.get() === 'landscape') [w, hh] = [hh, w];
    return { page: [w, hh], margin: +margin.get() };
  };
}

function previewFrame(html) {
  const f = h('iframe', { class: 'preview-frame', sandbox: 'allow-same-origin', title: 'Preview' });
  f.srcdoc = html;
  return f;
}

const DOC_CSS = `
  html,body{margin:0;padding:0;background:#fff}
  body{font:11pt/1.45 Calibri,Carlito,'Segoe UI',Arial,sans-serif;color:#111;word-wrap:break-word}
  h1{font-size:20pt;margin:.6em 0 .3em}h2{font-size:16pt;margin:.6em 0 .3em}h3{font-size:13pt;margin:.6em 0 .3em}
  h4,h5,h6{font-size:11.5pt;margin:.5em 0 .2em}
  p{margin:0 0 .55em}img{max-width:100%;height:auto}
  table{border-collapse:collapse;margin:.4em 0 .8em;max-width:100%}
  td,th{border:1px solid #999;padding:3px 6px;vertical-align:top}
  ul,ol{margin:0 0 .6em 1.4em;padding:0}a{color:#1155cc}
  blockquote{margin:.5em 1.5em;color:#444}
`;

// ---------------- Word ----------------
export const wordToPdf = {
  async setup(ctx) {
    const f = ctx.files[0];
    const mammoth = (await import('mammoth')).default || (await import('mammoth'));
    const ab = await f.arrayBuffer();
    let result;
    try {
      result = await mammoth.convertToHtml({ arrayBuffer: ab }, {
        styleMap: ['p[style-name=\'Title\'] => h1.title:fresh', 'p[style-name=\'Subtitle\'] => h2.subtitle:fresh', 'u => u', 'strike => s'],
      });
    } catch (e) {
      throw new FriendlyError('This .docx could not be read. It may be damaged, password-protected or an older .doc file saved with a .docx name.');
    }
    const body = result.value || '<p></p>';
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${DOC_CSS}</style></head><body>${body}</body></html>`;
    const warnings = (result.messages || []).filter((m) => m.type === 'warning');
    ctx.stage.append(stageBar([h('span', { class: 'stage-title' }, `${f.name} · ${formatBytes(f.size)}`)], []), h('p', { class: 'muted small' }, 'Preview of the converted content:'), previewFrame(html));
    const getPage = docPageOptions(ctx);
    if (warnings.length) ctx.opts.append(note(`Some Word features are simplified (${warnings.length} note${warnings.length > 1 ? 's' : ''}), e.g. ${warnings[0].message.slice(0, 120)}`, 'warn'));
    ctx.action('Convert to PDF', async () => {
      const { page, margin } = getPage();
      const { bytes, pages } = await flowToPdf({ html, page, margin, onProgress: (p) => ctx.progress(p, 'Rendering pages…') });
      ctx.done([pdfOut(bytes, baseName(f.name) + '.pdf')], { summary: `${pages} page${pages > 1 ? 's' : ''} created.` });
    });
  },
};

// ---------------- Excel ----------------
export const excelToPdf = {
  async setup(ctx) {
    const f = ctx.files[0];
    const XLSX = await import('xlsx');
    let wb;
    try {
      wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true, cellStyles: true });
    } catch { throw new FriendlyError('This spreadsheet could not be read. It may be damaged or password-protected.'); }
    if (!wb.SheetNames.length) throw new FriendlyError('This workbook has no sheets.');
    const chosen = new Set(wb.SheetNames.filter((n) => { const s = wb.Sheets[n]; return s && s['!ref']; }));
    if (!chosen.size) chosen.add(wb.SheetNames[0]);
    const grid = checkbox('Show gridlines', true);
    const headings = checkbox('Print sheet names as headings', true);
    const sheetBox = h('div', { class: 'sheet-list' }, wb.SheetNames.map((n) => checkbox(n, chosen.has(n), (on) => { if (on) chosen.add(n); else chosen.delete(n); refresh(); }).el));
    const buildHtml = () => {
      const parts = [];
      for (const n of wb.SheetNames) {
        if (!chosen.has(n)) continue;
        const ws = wb.Sheets[n];
        const tbl = ws && ws['!ref'] ? XLSX.utils.sheet_to_html(ws, { header: '', footer: '' }) : '<p><i>Empty sheet</i></p>';
        parts.push(`<section class="sheet">${headings.get() ? `<h2>${esc(n)}</h2>` : ''}${tbl}</section>`);
      }
      const css = `html,body{margin:0;background:#fff}body{font:9pt/1.3 Calibri,Carlito,Arial,sans-serif;color:#111}
        h2{font-size:12pt;margin:0 0 6px}.sheet{margin-bottom:18px}.sheet+.sheet{break-before:page}
        table{border-collapse:collapse}td,th{padding:2px 5px;white-space:nowrap;${grid.get() ? 'border:1px solid #bbb;' : 'border:0;'}}
        td[t="n"]{text-align:right}`;
      return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${parts.join('')}</body></html>`;
    };
    const holder = h('div');
    const refresh = () => holder.replaceChildren(previewFrame(buildHtml()));
    grid.input.addEventListener('change', refresh);
    headings.input.addEventListener('change', refresh);
    ctx.stage.append(stageBar([h('span', { class: 'stage-title' }, `${f.name} · ${wb.SheetNames.length} sheet${wb.SheetNames.length > 1 ? 's' : ''}`)], []), holder);
    refresh();
    ctx.opts.append(h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Sheets to include'), sheetBox));
    const getPage = docPageOptions(ctx, { orientationDefault: 'landscape' });
    ctx.opts.append(grid.el, headings.el, note('Wide sheets are scaled down to fit the page width.'));
    ctx.action('Convert to PDF', async () => {
      if (!chosen.size) throw new FriendlyError('Choose at least one sheet.');
      const { page, margin } = getPage();
      // Render each sheet separately so every sheet starts on a new page.
      const pdf = await PDFDocument.create();
      const names = wb.SheetNames.filter((n) => chosen.has(n));
      for (let i = 0; i < names.length; i++) {
        const keep = new Set(chosen);
        chosen.clear(); chosen.add(names[i]);
        const html = buildHtml();
        chosen.clear(); keep.forEach((x) => chosen.add(x));
        const { bytes } = await flowToPdf({ html, page, margin, onProgress: (p) => ctx.progress((i + p) / names.length, `Sheet ${i + 1} of ${names.length}: ${names[i]}`) });
        const part = await PDFDocument.load(bytes);
        (await pdf.copyPages(part, part.getPageIndices())).forEach((p) => pdf.addPage(p));
      }
      ctx.done([pdfOut(await pdf.save({ useObjectStreams: true }), baseName(f.name) + '.pdf')], { summary: `${names.length} sheet${names.length > 1 ? 's' : ''} → ${pdf.getPageCount()} page${pdf.getPageCount() === 1 ? '' : 's'}.` });
    });
  },
};

// ---------------- HTML ----------------
export const htmlToPdf = {
  async setup(ctx) {
    const f = ctx.files[0];
    let source = f ? await f.text() : '<h1>Hello</h1>\n<p>Paste or type your HTML here.</p>';
    const area = text('HTML code', source, { multiline: true, rows: 12, spellcheck: 'false' });
    area.input.style.minHeight = '220px';
    const holder = h('div');
    const wrapDoc = (src) => (/<html[\s>]/i.test(src) ? src : `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font:12pt/1.5 Arial,sans-serif;color:#111;margin:0}img{max-width:100%}</style></head><body>${src}</body></html>`);
    const refresh = () => holder.replaceChildren(previewFrame(wrapDoc(area.get())));
    let tm;
    area.input.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(refresh, 400); });
    ctx.stage.append(stageBar([h('span', { class: 'stage-title' }, f ? f.name : 'Pasted HTML')], []), area.el, h('p', { class: 'muted small' }, 'Preview (scripts are disabled):'), holder);
    refresh();
    const getPage = docPageOptions(ctx);
    const bg = checkbox('Keep background colors', true);
    ctx.opts.append(bg.el, note('To convert a live web page, open it, press Ctrl+S to save it as “Web page, complete”, and upload the .html file. Images from other sites may be skipped if that site blocks cross-origin access.'));
    ctx.action('Convert to PDF', async () => {
      const src = area.get();
      if (!src.trim()) throw new FriendlyError('There is no HTML to convert.');
      let html = wrapDoc(src);
      if (!bg.get()) html = html.replace(/<\/head>/i, '<style>*{background:transparent!important}</style></head>');
      // Remove scripts: the preview is sandboxed and conversion uses the same rules.
      html = html.replace(/<script[\s\S]*?<\/script>/gi, '');
      const { page, margin } = getPage();
      const { bytes, pages } = await flowToPdf({ html, page, margin, onProgress: (p) => ctx.progress(p, 'Rendering pages…') });
      ctx.done([pdfOut(bytes, (f ? baseName(f.name) : 'page') + '.pdf')], { summary: `${pages} page${pages > 1 ? 's' : ''} created.` });
    });
  },
};

// ---------------- PowerPoint ----------------
const EMU_PER_PX = 9525;

function xml(str) { return new DOMParser().parseFromString(str, 'application/xml'); }
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const kids = (el, ns, name) => (el ? [...el.children].filter((c) => c.namespaceURI === ns && c.localName === name) : []);
const kid = (el, ns, name) => kids(el, ns, name)[0] || null;
const desc = (el, ns, name) => (el ? el.getElementsByTagNameNS(ns, name)[0] || null : null);

function resolvePath(base, target) {
  if (target.startsWith('/')) return target.slice(1);
  const parts = base.split('/');
  parts.pop();
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

async function readRels(zip, partPath) {
  const dir = partPath.split('/');
  const file = dir.pop();
  const relPath = [...dir, '_rels', file + '.rels'].join('/');
  const f = zip.file(relPath);
  const map = {};
  if (!f) return map;
  const doc = xml(await f.async('text'));
  for (const r of doc.getElementsByTagName('Relationship')) {
    map[r.getAttribute('Id')] = { target: r.getAttribute('TargetMode') === 'External' ? r.getAttribute('Target') : resolvePath(partPath, r.getAttribute('Target')), type: r.getAttribute('Type') || '' };
  }
  return map;
}

function colorOf(el, theme) {
  if (!el) return null;
  const srgb = kid(el, A, 'srgbClr');
  if (srgb) return '#' + srgb.getAttribute('val');
  const scheme = kid(el, A, 'schemeClr');
  if (scheme) {
    const v = scheme.getAttribute('val');
    const map = { tx1: 'dk1', tx2: 'dk2', bg1: 'lt1', bg2: 'lt2' };
    return theme[map[v] || v] || null;
  }
  const sys = kid(el, A, 'sysClr');
  if (sys) return '#' + (sys.getAttribute('lastClr') || '000000');
  const prst = kid(el, A, 'prstClr');
  if (prst) return prst.getAttribute('val');
  return null;
}

function xfrmOf(spPr) {
  const x = kid(spPr, A, 'xfrm');
  if (!x) return null;
  const off = kid(x, A, 'off'), ext = kid(x, A, 'ext');
  if (!off || !ext) return null;
  return { x: +off.getAttribute('x'), y: +off.getAttribute('y'), w: +ext.getAttribute('cx'), h: +ext.getAttribute('cy'), rot: +(x.getAttribute('rot') || 0) / 60000 };
}

function phKey(sp) {
  const nv = kid(sp, P, 'nvSpPr') || kid(sp, P, 'nvPicPr');
  const ph = nv ? desc(nv, P, 'ph') : null;
  if (!ph) return null;
  return { type: ph.getAttribute('type') || 'body', idx: ph.getAttribute('idx') };
}

function findPlaceholder(tree, key) {
  if (!tree || !key) return null;
  const shapes = [...tree.getElementsByTagNameNS(P, 'sp')];
  return shapes.find((s) => { const k = phKey(s); return k && k.idx && key.idx && k.idx === key.idx; })
    || shapes.find((s) => { const k = phKey(s); return k && k.type === key.type; })
    || (key.type === 'ctrTitle' ? shapes.find((s) => { const k = phKey(s); return k && k.type === 'title'; }) : null)
    || (key.type === 'subTitle' ? shapes.find((s) => { const k = phKey(s); return k && k.type === 'body'; }) : null);
}

function textHtml(txBody, theme, defaultSize) {
  if (!txBody) return '';
  const bodyPr = kid(txBody, A, 'bodyPr');
  const anchor = bodyPr ? bodyPr.getAttribute('anchor') : null;
  const paras = kids(txBody, A, 'p').map((p) => {
    const pPr = kid(p, A, 'pPr');
    const algn = pPr ? pPr.getAttribute('algn') : null;
    const lvl = pPr ? +(pPr.getAttribute('lvl') || 0) : 0;
    const bullet = pPr && (kid(pPr, A, 'buChar') ? kid(pPr, A, 'buChar').getAttribute('char') : null);
    let runs = '';
    for (const r of p.children) {
      if (r.namespaceURI !== A) continue;
      if (r.localName === 'br') { runs += '<br>'; continue; }
      if (r.localName !== 'r' && r.localName !== 'fld') continue;
      const t = kid(r, A, 't');
      if (!t) continue;
      const rPr = kid(r, A, 'rPr');
      const st = [];
      if (rPr) {
        if (rPr.getAttribute('sz')) st.push(`font-size:${+rPr.getAttribute('sz') / 100}pt`);
        if (rPr.getAttribute('b') === '1') st.push('font-weight:700');
        if (rPr.getAttribute('i') === '1') st.push('font-style:italic');
        if (rPr.getAttribute('u') && rPr.getAttribute('u') !== 'none') st.push('text-decoration:underline');
        const c = colorOf(kid(rPr, A, 'solidFill'), theme);
        if (c) st.push('color:' + c);
        const latin = kid(rPr, A, 'latin');
        if (latin && latin.getAttribute('typeface') && !latin.getAttribute('typeface').startsWith('+')) st.push(`font-family:'${latin.getAttribute('typeface')}',Calibri,Arial,sans-serif`);
      }
      runs += `<span style="${st.join(';')}">${esc(t.textContent)}</span>`;
    }
    const align = { ctr: 'center', r: 'right', just: 'justify' }[algn] || 'left';
    const bul = bullet ? `<span style="margin-right:.4em">${esc(bullet)}</span>` : '';
    return `<p style="margin:0 0 .15em;text-align:${align};padding-left:${lvl * 1.2}em">${bul}${runs || '&nbsp;'}</p>`;
  });
  const justify = { ctr: 'center', b: 'flex-end' }[anchor] || 'flex-start';
  return `<div style="display:flex;flex-direction:column;justify-content:${justify};height:100%;font-size:${defaultSize}pt">${paras.join('')}</div>`;
}

async function pptxToHtml(file) {
  const { default: JSZip } = await import('jszip');
  let zip;
  try { zip = await JSZip.loadAsync(await file.arrayBuffer()); } catch { throw new FriendlyError('This .pptx could not be opened. It may be damaged or password-protected.'); }
  const presF = zip.file('ppt/presentation.xml');
  if (!presF) throw new FriendlyError('This file is not a PowerPoint presentation.');
  const pres = xml(await presF.async('text'));
  const sldSz = desc(pres, P, 'sldSz');
  const cx = sldSz ? +sldSz.getAttribute('cx') : 9144000, cy = sldSz ? +sldSz.getAttribute('cy') : 6858000;
  const presRels = await readRels(zip, 'ppt/presentation.xml');
  const ids = [...pres.getElementsByTagNameNS(P, 'sldId')].map((s) => s.getAttributeNS(R, 'id'));
  const slidePaths = ids.map((id) => presRels[id] && presRels[id].target).filter(Boolean);
  // Theme colors.
  const theme = {};
  const themeRel = Object.values(presRels).find((r) => /theme$/.test(r.type));
  if (themeRel && zip.file(themeRel.target)) {
    const th = xml(await zip.file(themeRel.target).async('text'));
    const cs = desc(th, A, 'clrScheme');
    if (cs) for (const c of cs.children) theme[c.localName] = colorOf(c, {}) || null;
  }
  const scale = 960 / (cx / EMU_PER_PX);
  const W = Math.round((cx / EMU_PER_PX) * scale), H = Math.round((cy / EMU_PER_PX) * scale);
  const px = (emu) => (emu / EMU_PER_PX) * scale;
  const mediaCache = new Map();
  const media = async (path) => {
    if (mediaCache.has(path)) return mediaCache.get(path);
    const f = zip.file(path);
    if (!f) return null;
    const ext = path.split('.').pop().toLowerCase();
    const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp' }[ext];
    if (!mime) return null; // EMF/WMF etc. are not renderable in browsers
    const url = `data:${mime};base64,` + (await f.async('base64'));
    mediaCache.set(path, url);
    return url;
  };

  const slides = [];
  for (const sp of slidePaths) {
    const sf = zip.file(sp);
    if (!sf) continue;
    const sdoc = xml(await sf.async('text'));
    const rels = await readRels(zip, sp);
    const layoutRel = Object.values(rels).find((r) => /slideLayout$/.test(r.type));
    let layoutTree = null, masterTree = null, layoutDoc = null, masterDoc = null, layoutRels = {}, masterRels = {};
    if (layoutRel && zip.file(layoutRel.target)) {
      layoutDoc = xml(await zip.file(layoutRel.target).async('text'));
      layoutTree = desc(layoutDoc, P, 'spTree');
      layoutRels = await readRels(zip, layoutRel.target);
      const mRel = Object.values(layoutRels).find((r) => /slideMaster$/.test(r.type));
      if (mRel && zip.file(mRel.target)) {
        masterDoc = xml(await zip.file(mRel.target).async('text'));
        masterTree = desc(masterDoc, P, 'spTree');
        masterRels = await readRels(zip, mRel.target);
      }
    }
    // Background: slide, then layout, then master.
    let bg = '#ffffff', bgImg = null;
    for (const [d, rl] of [[sdoc, rels], [layoutDoc, layoutRels], [masterDoc, masterRels]]) {
      if (!d) continue;
      const bgEl = desc(d, P, 'bg');
      if (!bgEl) continue;
      const fill = desc(bgEl, A, 'solidFill');
      if (fill) { bg = colorOf(fill, theme) || bg; break; }
      const blip = desc(bgEl, A, 'blip');
      if (blip) { const rel = rl[blip.getAttributeNS(R, 'embed')]; if (rel) bgImg = await media(rel.target); break; }
      const grad = desc(bgEl, A, 'gs');
      if (grad) { bg = colorOf(grad, theme) || bg; break; }
    }
    const out = [];
    const renderTree = async (tree, relMap, offset, isLayer) => {
      if (!tree) return;
      for (const node of tree.children) {
        if (node.namespaceURI !== P) continue;
        const name = node.localName;
        if (name === 'grpSp') {
          const gPr = kid(node, P, 'grpSpPr');
          const gx = kid(gPr, A, 'xfrm');
          let off2 = offset;
          if (gx) {
            const o = kid(gx, A, 'off'), e = kid(gx, A, 'ext'), co = kid(gx, A, 'chOff'), ce = kid(gx, A, 'chExt');
            if (o && e && co && ce) {
              const sx = (+e.getAttribute('cx') || 1) / (+ce.getAttribute('cx') || 1), sy = (+e.getAttribute('cy') || 1) / (+ce.getAttribute('cy') || 1);
              off2 = { fx: (v) => offset.fx(+o.getAttribute('x') + (v - +co.getAttribute('x')) * sx), fy: (v) => offset.fy(+o.getAttribute('y') + (v - +co.getAttribute('y')) * sy), sx: offset.sx * sx, sy: offset.sy * sy };
            }
          }
          await renderTree(node, relMap, off2, isLayer);
          continue;
        }
        if (name !== 'sp' && name !== 'pic' && name !== 'graphicFrame' && name !== 'cxnSp') continue;
        const key = phKey(node);
        if (isLayer && key) continue; // layout/master placeholders are prompts, not content
        const spPr = kid(node, P, 'spPr');
        let xf = name === 'graphicFrame' ? (() => { const x = kid(node, P, 'xfrm'); if (!x) return null; const o = kid(x, A, 'off'), e = kid(x, A, 'ext'); return o && e ? { x: +o.getAttribute('x'), y: +o.getAttribute('y'), w: +e.getAttribute('cx'), h: +e.getAttribute('cy'), rot: 0 } : null; })() : xfrmOf(spPr);
        let inheritedSize = null;
        if (!xf && key) {
          const ph = findPlaceholder(layoutTree, key) || findPlaceholder(masterTree, key);
          if (ph) xf = xfrmOf(kid(ph, P, 'spPr'));
          if (!xf) { const mph = findPlaceholder(masterTree, key); if (mph) xf = xfrmOf(kid(mph, P, 'spPr')); }
        }
        if (!xf) continue;
        if (key) inheritedSize = /title/i.test(key.type) ? (key.type === 'ctrTitle' ? 40 : 32) : key.type === 'subTitle' ? 22 : 18;
        const left = px(offset.fx(xf.x)), top = px(offset.fy(xf.y)), w = px(xf.w * offset.sx), hh = px(xf.h * offset.sy);
        const style = [`left:${left}px`, `top:${top}px`, `width:${w}px`, `height:${hh}px`];
        if (xf.rot) style.push(`transform:rotate(${xf.rot}deg)`);
        if (name === 'pic') {
          const blip = desc(node, A, 'blip');
          const rel = blip && relMap[blip.getAttributeNS(R, 'embed')];
          const src = rel ? await media(rel.target) : null;
          if (src) out.push(`<img src="${src}" style="position:absolute;${style.join(';')};object-fit:fill">`);
          continue;
        }
        if (name === 'graphicFrame') {
          const tbl = desc(node, A, 'tbl');
          if (tbl) {
            const rows = kids(tbl, A, 'tr').map((tr) => '<tr>' + kids(tr, A, 'tc').map((tc) => `<td style="border:1px solid #888;padding:4px 6px;vertical-align:top">${textHtml(kid(tc, A, 'txBody'), theme, 12).replace('height:100%', '')}</td>`).join('') + '</tr>').join('');
            out.push(`<div style="position:absolute;${style.join(';')}"><table style="border-collapse:collapse;width:100%;height:100%;font-size:12pt">${rows}</table></div>`);
          }
          continue;
        }
        // Shape: fill, outline, text.
        if (spPr) {
          const fill = kid(spPr, A, 'solidFill');
          const fc = colorOf(fill, theme);
          if (fc) style.push('background:' + fc);
          const ln = kid(spPr, A, 'ln');
          if (ln && !kid(ln, A, 'noFill')) {
            const lc = colorOf(kid(ln, A, 'solidFill'), theme);
            if (lc) style.push(`border:${Math.max(1, px(+(ln.getAttribute('w') || 12700)))}px solid ${lc}`);
          }
          const geom = kid(spPr, A, 'prstGeom');
          if (geom && /ellipse/.test(geom.getAttribute('prst'))) style.push('border-radius:50%');
          if (geom && /roundRect/.test(geom.getAttribute('prst'))) style.push('border-radius:12px');
          if (name === 'cxnSp' || (geom && /line/.test(geom.getAttribute('prst')))) { style.push('height:0', 'border-top:2px solid ' + (colorOf(kid(kid(spPr, A, 'ln'), A, 'solidFill'), theme) || '#444'), 'background:none'); }
        }
        const tx = kid(node, P, 'txBody');
        const bodyPr = tx ? kid(tx, A, 'bodyPr') : null;
        const ins = bodyPr ? ['lIns', 'tIns', 'rIns', 'bIns'].map((k, i) => px(+(bodyPr.getAttribute(k) || [91440, 45720, 91440, 45720][i]))) : [9, 5, 9, 5];
        style.push(`padding:${ins[1]}px ${ins[2]}px ${ins[3]}px ${ins[0]}px`, 'box-sizing:border-box', 'overflow:hidden', 'color:' + (theme.dk1 || '#000'));
        out.push(`<div style="position:absolute;${style.join(';')}">${textHtml(tx, theme, inheritedSize || 18)}</div>`);
      }
    };
    const id = { fx: (v) => v, fy: (v) => v, sx: 1, sy: 1 };
    await renderTree(masterTree, masterRels, id, true);
    await renderTree(layoutTree, layoutRels, id, true);
    await renderTree(desc(sdoc, P, 'spTree'), rels, id, false);
    slides.push(`<div class="slide" style="position:relative;overflow:hidden;width:${W}px;height:${H}px;background:${bg}${bgImg ? `;background-image:url('${bgImg}');background-size:cover` : ''}">${out.join('')}</div>`);
  }
  if (!slides.length) throw new FriendlyError('This presentation has no slides.');
  // Point sizes are written as authored; powerpointToPdf scales them to the 960px-wide rendering.
  const css = `html,body{margin:0;background:#fff}body{font-family:Calibri,Carlito,'Segoe UI',Arial,sans-serif;font-size:18pt}
    .slide{margin:0 0 20px}.slide span{line-height:1.15}`;
  return { html: `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${slides.join('')}</body></html>`, W, H, cx, cy, count: slides.length, scale };
}

export const powerpointToPdf = {
  async setup(ctx) {
    const f = ctx.files[0];
    const conv = await pptxToHtml(f);
    // Scale point sizes inside slides: slide is rendered at 960px wide.
    const fixed = conv.html.replace(/font-size:([\d.]+)pt/g, (m, v) => `font-size:${(+v * conv.scale).toFixed(2)}pt`);
    const frame = previewFrame(fixed);
    frame.style.height = '520px';
    ctx.stage.append(stageBar([h('span', { class: 'stage-title' }, `${f.name} · ${conv.count} slide${conv.count > 1 ? 's' : ''}`)], []), frame);
    ctx.opts.append(note('Each slide becomes one page at the presentation’s own size. Text, images, shapes, tables and background colors are kept; animations, charts and SmartArt are not.'));
    ctx.action('Convert to PDF', async () => {
      const pageW = conv.cx / 12700, pageH = conv.cy / 12700;
      const { bytes, pages } = await fixedToPdf({ html: fixed, slideW: conv.W, slideH: conv.H, pageW, pageH, onProgress: (p) => ctx.progress(p, 'Rendering slides…') });
      ctx.done([pdfOut(bytes, baseName(f.name) + '.pdf')], { summary: `${pages} slide${pages > 1 ? 's' : ''} converted.` });
    });
  },
};

export { degrees };
