// Edit & Annotate (edit, watermark, page numbers, crop) plus Sign and Redact.
import { PDFDocument, StandardFonts, rgb, degrees, PDFName } from 'pdf-lib';
import { h, baseName, hexToRgb01, toWinAnsi, canvasToBlob, blobToBytes, parseRanges, uniquePages, debounce, fileToImage } from '../lib/util.js';
import { openPdfLib, renderPageToCanvas, openPdfJs, FriendlyError, drawInvisibleText, closePdf } from '../lib/pdf.js';
import { segmented, select, text, number, range, checkbox, color, note, fileButton } from '../ui.js';
import { docFor, bytesFor, pdfOut } from './common.js';
import { createEditor, applyObjects, FONT_CSS } from './editor.js';

const col = (hex) => { const c = hexToRgb01(hex); return rgb(c.r, c.g, c.b); };
const rad = (d) => (d * Math.PI) / 180;

async function viewportsOf(doc) {
  const vps = [];
  for (let i = 1; i <= doc.numPages; i++) vps.push((await doc.getPage(i)).getViewport({ scale: 1 }));
  return vps;
}

function pageSet(which, rangeStr, n) {
  if (which === 'all') return new Set(Array.from({ length: n }, (_, i) => i + 1));
  return new Set(uniquePages(parseRanges(rangeStr, n)));
}

/** Draw a box (text or image) centred on a visual point, rotated by theta (visual, CCW). */
function drawCentered(page, vp, item, cxv, cyv, theta, opacity) {
  const r = ((vp.rotation % 360) + 360) % 360;
  const [ux, uy] = vp.convertToPdfPoint(cxv, cyv);
  const phi = rad(r + theta);
  const cos = Math.cos(phi), sin = Math.sin(phi);
  if (item.kind === 'text') {
    const sx = ux - (item.w / 2) * cos + (item.h * 0.35) * sin;
    const sy = uy - (item.w / 2) * sin - (item.h * 0.35) * cos;
    page.drawText(item.text, { x: sx, y: sy, size: item.size, font: item.font, color: item.color, opacity, rotate: degrees(r + theta) });
  } else {
    const sx = ux - (item.w / 2) * cos + (item.h / 2) * sin;
    const sy = uy - (item.w / 2) * sin - (item.h / 2) * cos;
    page.drawImage(item.img, { x: sx, y: sy, width: item.w, height: item.h, opacity, rotate: degrees(r + theta) });
  }
}

async function textImage(pdf, str, size, hex, bold, fontCss) {
  const k = 4;
  const c = document.createElement('canvas');
  const cx = c.getContext('2d');
  const f = `${bold ? 700 : 400} ${size * k}px ${fontCss}`;
  cx.font = f;
  const w = Math.max(1, cx.measureText(str).width);
  c.width = Math.ceil(w) + 8; c.height = Math.ceil(size * 1.3 * k);
  cx.font = f; cx.fillStyle = hex; cx.textBaseline = 'middle';
  cx.fillText(str, 4, c.height / 2);
  const img = await pdf.embedPng(await blobToBytes(await canvasToBlob(c, 'image/png')));
  return { kind: 'image', img, w: c.width / k, h: c.height / k };
}

/** Live preview of the first page (or a chosen page) with the tool's changes applied. */
function previewer(ctx, apply) {
  const holder = h('div', { style: { display: 'flex', justifyContent: 'center' } }, h('div', { class: 'loading' }, h('span', { class: 'spinner' }), 'Rendering preview…'));
  const caption = h('p', { class: 'muted small', style: { textAlign: 'center' } }, 'Live preview of page 1');
  ctx.stage.append(holder, caption);
  let seq = 0;
  const run = debounce(async () => {
    const my = ++seq;
    try {
      const src = await openPdfLib(await bytesFor(ctx.files[0]));
      const one = await PDFDocument.create();
      const [p] = await one.copyPages(src, [0]);
      one.addPage(p);
      const doc = await docFor(ctx.files[0]);
      const vp = (await doc.getPage(1)).getViewport({ scale: 1 });
      await apply(one, [vp], { preview: true, total: doc.numPages });
      const bytes = await one.save();
      if (my !== seq) return;
      const pd = await openPdfJs(bytes);
      const page = await pd.getPage(1);
      const v1 = page.getViewport({ scale: 1 });
      const scale = Math.min(1.4, 620 / v1.width);
      const c = await renderPageToCanvas(page, scale * (window.devicePixelRatio || 1));
      c.style.width = v1.width * scale + 'px';
      c.style.boxShadow = '0 2px 12px rgba(0,0,0,.2)';
      c.style.maxWidth = '100%';
      await closePdf(pd);
      if (my === seq) holder.replaceChildren(c);
    } catch (e) {
      if (my === seq) holder.replaceChildren(note(e.message || 'Preview unavailable', 'warn'));
    }
  }, 250);
  run();
  return run;
}

// ---------------- Watermark ----------------
export const addWatermark = {
  async setup(ctx) {
    const doc = await docFor(ctx.files[0]);
    let imgFile = null;
    const kind = segmented('Watermark type', [['text', 'Text'], ['image', 'Image']], 'text', (v) => { textBox.hidden = v !== 'text'; imgBox.hidden = v !== 'image'; refresh(); });
    const txt = text('Text', 'CONFIDENTIAL', { onInput: () => refresh() });
    const font = select('Font', [['Helvetica', 'Helvetica'], ['Times', 'Times'], ['Courier', 'Courier']], 'Helvetica', () => refresh());
    const bold = checkbox('Bold', true, () => refresh());
    const size = number('Font size', 60, { min: 6, max: 300, suffix: 'pt', onInput: () => refresh() });
    const clr = color('Color', '#e0552b', () => refresh());
    const imgName = h('span', { class: 'muted small' }, 'No image chosen');
    const imgScale = range('Image size', 40, { min: 5, max: 100, fmt: (v) => v + '% of page width', onInput: () => refresh() });
    const textBox = h('div', { class: 'side-opts' }, txt.el, h('div', { class: 'row2' }, font.el, size.el), h('div', { class: 'row2' }, clr.el, h('div', { class: 'field', style: { justifyContent: 'end' } }, bold.el)));
    const imgBox = h('div', { class: 'side-opts', hidden: true },
      h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Image (PNG or JPG)'), h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
        fileButton('Choose image', 'image/png,image/jpeg', (f) => { imgFile = f; imgName.textContent = f.name; imgFile._bytes = null; refresh(); }), imgName)), imgScale.el);
    const opacity = range('Opacity', 30, { min: 5, max: 100, fmt: (v) => v + '%', onInput: () => refresh() });
    const rotation = range('Rotation', 45, { min: -90, max: 90, fmt: (v) => v + '°', onInput: () => refresh() });
    const pos = select('Position', [['center', 'Center'], ['tile', 'Tiled (repeat)'], ['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right']], 'center', () => refresh());
    const which = segmented('Pages', [['all', 'All'], ['some', 'Custom']], 'all', (v) => { pages.el.hidden = v !== 'some'; });
    const pages = text('Page range', `1-${doc.numPages}`);
    pages.el.hidden = true;
    ctx.opts.append(kind.el, textBox, imgBox, opacity.el, rotation.el, pos.el, which.el, pages.el);

    async function build(pdf, vps, { preview } = {}) {
      let item;
      if (kind.get() === 'text') {
        const s = txt.get();
        if (!s.trim()) { if (preview) return; throw new FriendlyError('Type the watermark text.'); }
        if (toWinAnsi(s) !== s) item = await textImage(pdf, s, size.get(), clr.get(), bold.get(), FONT_CSS[font.get()]);
        else {
          const map = { Helvetica: [StandardFonts.Helvetica, StandardFonts.HelveticaBold], Times: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold], Courier: [StandardFonts.Courier, StandardFonts.CourierBold] };
          const f = await pdf.embedFont(map[font.get()][bold.get() ? 1 : 0]);
          item = { kind: 'text', text: s, font: f, size: size.get(), color: col(clr.get()), w: f.widthOfTextAtSize(s, size.get()), h: size.get() };
        }
      } else {
        if (!imgFile) { if (preview) return; throw new FriendlyError('Choose an image for the watermark.'); }
        if (!imgFile._bytes) imgFile._bytes = new Uint8Array(await imgFile.arrayBuffer());
        const isPng = imgFile.type === 'image/png' || /\.png$/i.test(imgFile.name);
        const img = isPng ? await pdf.embedPng(imgFile._bytes) : await pdf.embedJpg(imgFile._bytes);
        item = { kind: 'image', img, w: img.width, h: img.height };
      }
      const set = preview ? new Set([1]) : pageSet(which.get(), pages.get(), vps.length);
      const theta = -rotation.get(); // slider: positive = rising left-to-right
      vps.forEach((vp, i) => {
        if (!set.has(preview ? 1 : i + 1)) return;
        const page = pdf.getPage(i);
        let it = item;
        if (item.kind === 'image') {
          const w = vp.width * imgScale.get() / 100;
          it = { ...item, w, h: item.h * (w / item.w) };
        }
        const t = rad(theta);
        const bw = Math.abs(it.w * Math.cos(t)) + Math.abs(it.h * Math.sin(t));
        const bh = Math.abs(it.w * Math.sin(t)) + Math.abs(it.h * Math.cos(t));
        const m = 24;
        const p = pos.get();
        if (p === 'tile') {
          const stepX = bw + 60, stepY = bh + 60;
          for (let y = bh / 2 + 10; y < vp.height + bh; y += stepY) {
            for (let x = bw / 2 + 10 - ((Math.round(y / stepY) % 2) * stepX) / 2; x < vp.width + bw; x += stepX) drawCentered(page, vp, it, x, y, -theta, opacity.get() / 100);
          }
          return;
        }
        const cx = p.endsWith('l') ? m + bw / 2 : p.endsWith('r') ? vp.width - m - bw / 2 : vp.width / 2;
        const cy = p.startsWith('t') ? m + bh / 2 : p.startsWith('b') ? vp.height - m - bh / 2 : vp.height / 2;
        drawCentered(page, vp, it, cx, cy, -theta, opacity.get() / 100);
      });
    }
    const refresh = previewer(ctx, build);
    ctx.action('Add watermark', async () => {
      const pdf = await openPdfLib(await bytesFor(ctx.files[0]));
      ctx.progress(0.3, 'Stamping pages…');
      await build(pdf, await viewportsOf(doc));
      ctx.done([pdfOut(await pdf.save({ useObjectStreams: true }), `${baseName(ctx.files[0].name)}_watermarked.pdf`)], { summary: 'Watermark added.' });
    });
  },
};

// ---------------- Page numbers ----------------
export const addPageNumbers = {
  async setup(ctx) {
    const doc = await docFor(ctx.files[0]);
    const n = doc.numPages;
    const position = select('Position', [['bc', 'Bottom center'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tc', 'Top center'], ['tr', 'Top right'], ['tl', 'Top left'], ['outer', 'Bottom outer corner (book)']], 'bc', () => refresh());
    const format = select('Format', [['n', '1'], ['page', 'Page 1'], ['of', 'Page 1 of N'], ['slash', '1 / N'], ['dash', '- 1 -'], ['roman', 'i, ii, iii'], ['ROMAN', 'I, II, III']], 'n', () => refresh());
    const start = number('Start at', 1, { min: 0, max: 99999, onInput: () => refresh() });
    const size = number('Font size', 11, { min: 5, max: 72, suffix: 'pt', onInput: () => refresh() });
    const margin = number('Distance from edge', 28, { min: 4, max: 200, suffix: 'pt', onInput: () => refresh() });
    const font = select('Font', [['Helvetica', 'Helvetica'], ['Times', 'Times'], ['Courier', 'Courier']], 'Helvetica', () => refresh());
    const clr = color('Color', '#333333', () => refresh());
    const skipFirst = checkbox('Don’t number the first page (cover)', false, () => refresh());
    const which = segmented('Pages', [['all', 'All'], ['some', 'Custom']], 'all', (v) => { pages.el.hidden = v !== 'some'; });
    const pages = text('Number these pages', `1-${n}`);
    pages.el.hidden = true;
    ctx.opts.append(position.el, format.el, h('div', { class: 'row2' }, start.el, size.el), h('div', { class: 'row2' }, margin.el, clr.el), font.el, skipFirst.el, which.el, pages.el);
    const roman = (num) => {
      if (num <= 0) return String(num);
      const map = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
      let s = '';
      for (const [v, r] of map) while (num >= v) { s += r; num -= v; }
      return s;
    };
    async function build(pdf, vps, { preview, total } = {}) {
      const map = { Helvetica: StandardFonts.Helvetica, Times: StandardFonts.TimesRoman, Courier: StandardFonts.Courier };
      const f = await pdf.embedFont(map[font.get()]);
      const count = total || vps.length;
      const set = preview ? new Set([1]) : pageSet(which.get(), pages.get(), count);
      if (skipFirst.get()) set.delete(1);
      const ordered = [...set].sort((a, b) => a - b);
      const N = ordered.length + Math.round(start.get()) - 1;
      vps.forEach((vp, i) => {
        const pageNo = preview ? 1 : i + 1;
        if (!set.has(pageNo)) return;
        const num = ordered.indexOf(pageNo) + Math.round(start.get());
        const label = { n: `${num}`, page: `Page ${num}`, of: `Page ${num} of ${N}`, slash: `${num} / ${N}`, dash: `- ${num} -`, roman: roman(num), ROMAN: roman(num).toUpperCase() }[format.get()];
        const s = size.get();
        const w = f.widthOfTextAtSize(label, s);
        const m = margin.get();
        let p = position.get();
        if (p === 'outer') p = pageNo % 2 === 0 ? 'bl' : 'br';
        const cx = p.endsWith('l') ? m + w / 2 : p.endsWith('r') ? vp.width - m - w / 2 : vp.width / 2;
        const cy = p.startsWith('t') ? m + s / 2 : vp.height - m - s / 2;
        drawCentered(pdf.getPage(i), vp, { kind: 'text', text: label, font: f, size: s, color: col(clr.get()), w, h: s }, cx, cy, 0, 1);
      });
    }
    const refresh = previewer(ctx, build);
    ctx.action('Add page numbers', async () => {
      const pdf = await openPdfLib(await bytesFor(ctx.files[0]));
      ctx.progress(0.3, 'Numbering pages…');
      await build(pdf, await viewportsOf(doc));
      ctx.done([pdfOut(await pdf.save({ useObjectStreams: true }), `${baseName(ctx.files[0].name)}_numbered.pdf`)], { summary: 'Page numbers added.' });
    });
  },
};

// ---------------- Crop ----------------
export const cropPdf = {
  async setup(ctx) {
    const doc = await docFor(ctx.files[0]);
    let pageNo = 1;
    const m = { top: 36, right: 36, bottom: 36, left: 36 };
    const inputs = {};
    const wrap = h('div', { class: 'crop-wrap' });
    const box = h('div', { class: 'crop-box' });
    const nav = h('div', { class: 'stage-bar' });
    let vp, scale;
    const handles = ['nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'].map((d) => {
      const el = h('span', { class: 'h', 'data-d': d });
      const pos = { nw: ['-8px', '-8px', 'nwse'], ne: ['-8px', 'calc(100% - 6px)', 'nesw'], sw: ['calc(100% - 6px)', '-8px', 'nesw'], se: ['calc(100% - 6px)', 'calc(100% - 6px)', 'nwse'], n: ['-8px', 'calc(50% - 7px)', 'ns'], s: ['calc(100% - 6px)', 'calc(50% - 7px)', 'ns'], e: ['calc(50% - 7px)', 'calc(100% - 6px)', 'ew'], w: ['calc(50% - 7px)', '-8px', 'ew'] }[d];
      Object.assign(el.style, { top: pos[0], left: pos[1], cursor: pos[2] + '-resize' });
      box.append(el);
      return el;
    });
    void handles;
    const layout = () => {
      Object.assign(box.style, { left: m.left * scale + 'px', top: m.top * scale + 'px', width: Math.max(10, vp.width - m.left - m.right) * scale + 'px', height: Math.max(10, vp.height - m.top - m.bottom) * scale + 'px' });
      for (const k of Object.keys(m)) if (document.activeElement !== inputs[k].input) inputs[k].set(Math.round(m[k]));
    };
    const clampM = () => {
      for (const k of Object.keys(m)) m[k] = Math.max(0, m[k]);
      if (m.left + m.right > vp.width - 20) m.right = Math.max(0, vp.width - 20 - m.left);
      if (m.top + m.bottom > vp.height - 20) m.bottom = Math.max(0, vp.height - 20 - m.top);
    };
    const show = async () => {
      const page = await doc.getPage(pageNo);
      vp = page.getViewport({ scale: 1 });
      scale = Math.min(1.3, (ctx.stage.clientWidth - 40) / vp.width, 700 / vp.height);
      const c = await renderPageToCanvas(page, scale * (window.devicePixelRatio || 1));
      Object.assign(c.style, { width: vp.width * scale + 'px', height: vp.height * scale + 'px', display: 'block' });
      Object.assign(wrap.style, { width: vp.width * scale + 'px', height: vp.height * scale + 'px' });
      wrap.replaceChildren(c, box);
      clampM();
      layout();
      nav.replaceChildren(
        h('button', { type: 'button', class: 'btn ghost small', disabled: pageNo <= 1, onclick: () => { pageNo--; show(); } }, '← Prev'),
        h('span', { class: 'stage-title' }, `Page ${pageNo} of ${doc.numPages} · ${Math.round(vp.width)}×${Math.round(vp.height)} pt`),
        h('button', { type: 'button', class: 'btn ghost small', disabled: pageNo >= doc.numPages, onclick: () => { pageNo++; show(); } }, 'Next →'));
    };
    box.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const d = e.target.dataset.d || 'move';
      const sx = e.clientX, sy = e.clientY;
      const s0 = { ...m };
      box.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const dx = (ev.clientX - sx) / scale, dy = (ev.clientY - sy) / scale;
        if (d === 'move') {
          const w = vp.width - s0.left - s0.right, hh = vp.height - s0.top - s0.bottom;
          m.left = Math.max(0, Math.min(vp.width - w, s0.left + dx)); m.right = vp.width - w - m.left;
          m.top = Math.max(0, Math.min(vp.height - hh, s0.top + dy)); m.bottom = vp.height - hh - m.top;
        } else {
          if (d.includes('w')) m.left = s0.left + dx;
          if (d.includes('e')) m.right = s0.right - dx;
          if (d.includes('n')) m.top = s0.top + dy;
          if (d.includes('s')) m.bottom = s0.bottom - dy;
        }
        clampM(); layout();
      };
      const up = () => { box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', up); };
      box.addEventListener('pointermove', move);
      box.addEventListener('pointerup', up);
    });
    for (const k of ['top', 'right', 'bottom', 'left']) {
      inputs[k] = number(k[0].toUpperCase() + k.slice(1), m[k], { min: 0, suffix: 'pt', onInput: (v) => { if (Number.isFinite(v)) { m[k] = v; clampM(); layout(); } } });
    }
    const which = segmented('Apply to', [['all', 'All pages'], ['this', 'This page'], ['some', 'Custom']], 'all', (v) => { pages.el.hidden = v !== 'some'; });
    const pages = text('Page range', `1-${doc.numPages}`);
    pages.el.hidden = true;
    ctx.stage.append(nav, wrap);
    ctx.opts.append(note('Drag the box or its handles, or type the margins (72 pt = 1 inch).'), h('div', { class: 'row2' }, inputs.top.el, inputs.bottom.el), h('div', { class: 'row2' }, inputs.left.el, inputs.right.el),
      h('button', { type: 'button', class: 'btn ghost small', onclick: () => { Object.assign(m, { top: 0, right: 0, bottom: 0, left: 0 }); layout(); } }, 'Reset margins'), which.el, pages.el);
    await show();
    ctx.action('Crop PDF', async () => {
      const pdf = await openPdfLib(await bytesFor(ctx.files[0]));
      const vps = await viewportsOf(doc);
      const set = which.get() === 'this' ? new Set([pageNo]) : pageSet(which.get() === 'all' ? 'all' : 'some', pages.get(), vps.length);
      let count = 0;
      vps.forEach((v, i) => {
        if (!set.has(i + 1)) return;
        const l = Math.min(m.left, v.width - 10), r = Math.min(m.right, v.width - l - 10);
        const t = Math.min(m.top, v.height - 10), b = Math.min(m.bottom, v.height - t - 10);
        const [ax, ay] = v.convertToPdfPoint(l, t);
        const [bx, by] = v.convertToPdfPoint(v.width - r, v.height - b);
        const x = Math.min(ax, bx), y = Math.min(ay, by), w = Math.abs(bx - ax), hh = Math.abs(by - ay);
        const page = pdf.getPage(i);
        page.setCropBox(x, y, w, hh);
        page.setMediaBox(x, y, w, hh);
        page.node.delete(PDFName.of('TrimBox'));
        page.node.delete(PDFName.of('BleedBox'));
        page.node.delete(PDFName.of('ArtBox'));
        count++;
      });
      ctx.done([pdfOut(await pdf.save({ useObjectStreams: true }), `${baseName(ctx.files[0].name)}_cropped.pdf`)], { summary: `${count} page${count > 1 ? 's' : ''} cropped.` });
    });
  },
};

// ---------------- Edit PDF ----------------
function toolbarButton(label, title, onClick) {
  return h('button', { type: 'button', class: 'tbtn', title, 'aria-label': title, onclick: onClick }, label);
}

export { editPdf } from './studio.js';

// ---------------- Sign PDF ----------------
const SIG_FONTS = [['Dancing Script', "'Dancing Script'"], ['Great Vibes', "'Great Vibes'"], ['Caveat', "'Caveat'"]];

function trimCanvas(c) {
  const cx = c.getContext('2d');
  const { width: w, height: hh } = c;
  const data = cx.getImageData(0, 0, w, hh).data;
  let x0 = w, y0 = hh, x1 = 0, y1 = 0;
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < x0) return null;
  const pad = 6;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(hh - 1, y1 + pad);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

export const signPdf = {
  async setup(ctx) {
    await Promise.all([import('@fontsource/dancing-script/700.css'), import('@fontsource/great-vibes/400.css'), import('@fontsource/caveat/600.css')]);
    const doc = await docFor(ctx.files[0]);
    const sigs = [];
    let current = null;
    const holder = h('div');
    const tb = h('div', { class: 'ed-toolbar' });
    ctx.stage.append(tb, holder);
    const ed = createEditor(holder, doc, {
      style: () => ({ font: 'Helvetica', size: 12, color: '#111111' }),
      place: (pageN, p, cb) => {
        if (!current) { ctx.toast('Create a signature first.'); return; }
        const w = current.w, hh = current.h;
        cb({ type: 'signature', page: pageN, x: p.x - w / 2, y: p.y - hh / 2, w, h: hh, src: current.src, keepRatio: true });
      },
      onTool: (t) => { placeBtn.classList.toggle('on', t === 'signature'); textBtn.classList.toggle('on', t === 'text'); },
    });
    ctx.onCleanup(() => ed.destroy());
    const placeBtn = toolbarButton('✍ Place signature', 'Click on a page to place your signature', () => { if (!current) { ctx.toast('Create a signature in the panel first.'); return; } ed.setTool('signature'); });
    const textBtn = toolbarButton('T Add text', 'Add text such as your name', () => ed.setTool('text'));
    const dateBtn = toolbarButton('📅 Add date', 'Add today’s date', () => {
      const pg = ed.pageVisibleIndex();
      const o = ed.add({ type: 'text', page: pg.n, x: pg.vp.width / 2 - 40, y: pg.vp.height / 2, text: new Date().toLocaleDateString(), size: 12, color: '#111111', font: 'Helvetica', bold: false });
      ed.select(o);
    });
    tb.append(placeBtn, textBtn, dateBtn, toolbarButton('↖ Select', 'Select and move', () => ed.setTool('select')));

    // Signature creator.
    const list = h('div', { class: 'sig-list' });
    const renderList = () => list.replaceChildren(...sigs.map((s) => h('button', { type: 'button', class: 'sig-thumb' + (s === current ? ' on' : ''), title: 'Use this signature', onclick: () => { current = s; renderList(); ed.setTool('signature'); } }, h('img', { src: s.src, alt: 'Signature' }))));
    const addSig = (canvas) => {
      const t = trimCanvas(canvas);
      if (!t) { ctx.toast('The signature is empty.'); return; }
      const src = t.toDataURL('image/png');
      const ratio = t.width / t.height;
      const w = Math.min(180, 50 * ratio);
      current = { src, w, h: w / ratio };
      sigs.push(current);
      renderList();
      ed.setTool('signature');
      ctx.toast('Signature ready — click on the page to place it.', 'info');
    };
    const inkColor = color('Ink color', '#1a2a6c');
    // Draw tab
    const pad = h('canvas', { class: 'sig-pad', width: 600, height: 200 });
    const pctx = pad.getContext('2d');
    let drawing = false, last = null, dirty = false;
    const pt = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * (pad.width / r.width), (e.clientY - r.top) * (pad.height / r.height)]; };
    pad.addEventListener('pointerdown', (e) => { drawing = true; last = pt(e); pad.setPointerCapture(e.pointerId); pctx.beginPath(); pctx.arc(last[0], last[1], 1.6, 0, Math.PI * 2); pctx.fillStyle = inkColor.get(); pctx.fill(); dirty = true; });
    pad.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pt(e);
      pctx.strokeStyle = inkColor.get(); pctx.lineWidth = 3.2; pctx.lineCap = 'round'; pctx.lineJoin = 'round';
      pctx.beginPath(); pctx.moveTo(...last); pctx.lineTo(...p); pctx.stroke();
      last = p;
    });
    pad.addEventListener('pointerup', () => { drawing = false; });
    const drawTab = h('div', { class: 'side-opts' }, pad, h('div', { class: 'row2' },
      h('button', { type: 'button', class: 'btn ghost small', onclick: () => { pctx.clearRect(0, 0, pad.width, pad.height); dirty = false; } }, 'Clear'),
      h('button', { type: 'button', class: 'btn primary small', onclick: () => { if (!dirty) { ctx.toast('Draw your signature first.'); return; } addSig(pad); pctx.clearRect(0, 0, pad.width, pad.height); dirty = false; } }, 'Use signature')));
    // Type tab
    const nameIn = text('Your name', '', { placeholder: 'Jane Doe' });
    let fontPick = SIG_FONTS[0][1];
    const fontBtns = SIG_FONTS.map(([label, css]) => h('button', { type: 'button', style: { fontFamily: css }, class: css === fontPick ? 'on' : '', onclick: (e) => { fontPick = css; fontBtns.forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } }, label));
    nameIn.input.addEventListener('input', () => fontBtns.forEach((b, i) => { b.textContent = nameIn.get() || SIG_FONTS[i][0]; }));
    const typeTab = h('div', { class: 'side-opts', hidden: true }, nameIn.el, h('div', { class: 'font-pick' }, fontBtns),
      h('button', { type: 'button', class: 'btn primary small', onclick: async () => {
        const name = nameIn.get().trim();
        if (!name) { ctx.toast('Type your name first.'); return; }
        await document.fonts.load(`64px ${fontPick}`);
        const c = document.createElement('canvas');
        const cx = c.getContext('2d');
        cx.font = `64px ${fontPick}`;
        c.width = Math.ceil(cx.measureText(name).width) + 40; c.height = 120;
        cx.font = `64px ${fontPick}`; cx.fillStyle = inkColor.get(); cx.textBaseline = 'middle';
        cx.fillText(name, 20, 62);
        addSig(c);
      } }, 'Use signature'));
    // Upload tab
    const removeBg = checkbox('Remove white background', true);
    const upTab = h('div', { class: 'side-opts', hidden: true }, removeBg.el, fileButton('Choose image…', 'image/*', async (f) => {
      try {
        const img = await fileToImage(f);
        const c = document.createElement('canvas');
        const k = Math.min(1, 1200 / img.naturalWidth);
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const cx = c.getContext('2d');
        cx.drawImage(img, 0, 0, c.width, c.height);
        if (removeBg.get()) {
          const d = cx.getImageData(0, 0, c.width, c.height);
          for (let i = 0; i < d.data.length; i += 4) { const v = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3; if (v > 215) d.data[i + 3] = 0; else if (v > 170) d.data[i + 3] = Math.round(d.data[i + 3] * (215 - v) / 45); }
          cx.putImageData(d, 0, 0);
        }
        addSig(c);
      } catch (e) { ctx.toast(e.message); }
    }));
    const tabs = segmented('', [['draw', 'Draw'], ['type', 'Type'], ['upload', 'Upload']], 'draw', (v) => { drawTab.hidden = v !== 'draw'; typeTab.hidden = v !== 'type'; upTab.hidden = v !== 'upload'; });
    ctx.opts.append(h('div', { class: 'lbl' }, 'Create your signature'), tabs.el, inkColor.el, drawTab, typeTab, upTab, h('div', { class: 'lbl' }, 'Your signatures'), list,
      note('Click “Place signature”, then click on the page. Drag to move it and use the orange dot to resize.'));
    await ed.ready;
    ctx.action('Save signed PDF', async () => {
      if (!ed.objects.some((o) => o.type === 'signature' || o.type === 'text')) throw new FriendlyError('Place your signature on a page first.');
      if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
      const pdf = await openPdfLib(await bytesFor(ctx.files[0]));
      await applyObjects(pdf, ed.objects, await viewportsOf(doc), (p) => ctx.progress(p, 'Signing…'));
      ctx.done([pdfOut(await pdf.save({ useObjectStreams: true }), `${baseName(ctx.files[0].name)}_signed.pdf`)], { summary: 'Your signature has been added.', note: 'This is a visual (electronic) signature. It does not add a cryptographic digital certificate.' });
    });
  },
};

// ---------------- Redact PDF ----------------
export const redactPdf = {
  async setup(ctx) {
    const doc = await docFor(ctx.files[0]);
    const holder = h('div');
    const tb = h('div', { class: 'ed-toolbar' });
    ctx.stage.append(tb, holder);
    const ed = createEditor(holder, doc, { defaultTool: 'redact', sticky: true, onTool: (t) => { boxBtn.classList.toggle('on', t === 'redact'); selBtn.classList.toggle('on', t === 'select'); } });
    ctx.onCleanup(() => ed.destroy());
    const boxBtn = toolbarButton('▮ Draw redaction', 'Drag over content to black it out', () => ed.setTool('redact'));
    const selBtn = toolbarButton('↖ Select', 'Select, move or delete boxes', () => ed.setTool('select'));
    boxBtn.classList.add('on');
    const countEl = h('span', { class: 'small muted' });
    const updateCount = () => { countEl.textContent = `${ed.objects.length} redaction${ed.objects.length === 1 ? '' : 's'}`; };
    tb.append(boxBtn, selBtn, h('span', { class: 'sep' }), countEl,
      toolbarButton('Clear all', 'Remove all redaction boxes', () => { [...ed.objects].forEach((o) => ed.remove(o)); updateCount(); }));
    const q = text('Find text to redact', '', { placeholder: 'e.g. a name, email or number' });
    const caseS = checkbox('Match case', false);
    const findBtn = h('button', { type: 'button', class: 'btn ghost small' }, 'Find & mark all');
    const presetEmail = h('button', { type: 'button', class: 'btn ghost small' }, 'Emails');
    const presetPhone = h('button', { type: 'button', class: 'btn ghost small' }, 'Phone numbers');
    const stripMeta = checkbox('Also remove document metadata', true);
    ctx.opts.append(note('Redacted pages are turned into images with the boxes burned in, and only the text outside the boxes is kept as a searchable layer. The hidden content is gone for good.', 'info'),
      q.el, caseS.el, h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } }, findBtn, presetEmail, presetPhone), stripMeta.el);
    await ed.ready;
    const texts = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      const tc = await page.getTextContent();
      texts.push({ vp, styles: tc.styles || {}, items: tc.items.filter((it) => it.str) });
    }
    const markMatches = (re) => {
      let found = 0;
      texts.forEach(({ vp, styles, items }, pi) => {
        for (const it of items) {
          re.lastIndex = 0;
          let m;
          while ((m = re.exec(it.str))) {
            if (!m[0]) { re.lastIndex++; continue; }
            const sb = spanBox(it, vp, m.index, m.index + m[0].length, styles);
            // Generous padding: glyph positions are measured with a stand-in font.
            const pad = Math.max(1.5, sb.size * 0.15);
            ed.add({ type: 'redact', page: pi + 1, x: sb.box.x - pad, y: sb.box.y - pad * 0.5, w: Math.max(4, sb.box.w + pad * 2), h: sb.box.h + pad });
            found++;
            if (!re.global) break;
          }
        }
      });
      updateCount();
      ctx.toast(found ? `Marked ${found} match${found > 1 ? 'es' : ''}.` : 'No matches found.', found ? 'info' : 'error');
    };
    findBtn.addEventListener('click', () => {
      const s = q.get().trim();
      if (!s) { ctx.toast('Type the text to find.'); return; }
      markMatches(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), caseS.get() ? 'g' : 'gi'));
    });
    presetEmail.addEventListener('click', () => markMatches(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi));
    presetPhone.addEventListener('click', () => markMatches(/\+?\d[\d\s().-]{7,}\d/g));
    holder.addEventListener('pointerup', () => setTimeout(updateCount, 0));
    updateCount();
    ctx.action('Apply redactions', async () => {
      const boxes = ed.objects.filter((o) => o.type === 'redact');
      if (!boxes.length) throw new FriendlyError('Draw or find at least one area to redact.');
      const pdf = await openPdfLib(await bytesFor(ctx.files[0]));
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      const pagesHit = [...new Set(boxes.map((b) => b.page))].sort((a, b) => a - b);
      for (let k = 0; k < pagesHit.length; k++) {
        const n = pagesHit[k];
        const page = await doc.getPage(n);
        const vp = page.getViewport({ scale: 1 });
        const scale = 2.5;
        const c = await renderPageToCanvas(page, scale);
        const cx = c.getContext('2d');
        cx.fillStyle = '#000';
        const mine = boxes.filter((b) => b.page === n);
        for (const b of mine) cx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
        const img = await pdf.embedJpg(await blobToBytes(await canvasToBlob(c, 'image/jpeg', 0.9)));
        c.width = c.height = 0;
        // Replace the page with a flat one of the same visual size.
        const newPage = pdf.insertPage(n - 1, [vp.width, vp.height]);
        pdf.removePage(n);
        newPage.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
        // Re-add, word by word, only the text that lies clearly outside every redaction box.
        // Word boxes are computed in the page's visual space (so rotated pages and rotated
        // text are handled), and boxes are padded because character positions are estimated.
        const inter = (a, b, pad) => a.x < b.x + b.w + pad && a.x + a.w > b.x - pad && a.y < b.y + b.h && a.y + a.h > b.y;
        for (const it of texts[n - 1].items) {
          for (const wd of wordBoxes(it, vp, texts[n - 1].styles)) {
            if (mine.some((bx) => inter(wd.box, bx, wd.size * 0.3))) continue;
            try { drawInvisibleText(newPage, font, wd.s, wd.ox, vp.height - wd.oy, wd.size, wd.w, wd.ang); } catch { /* skip */ }
          }
        }
        page.cleanup();
        ctx.progress((k + 1) / pagesHit.length, `Redacting page ${n}…`);
      }
      // Copy pages into a fresh document so the removed originals (and their hidden text)
      // are not carried along as orphaned objects in the saved file.
      ctx.progress(0.98, 'Removing hidden content…');
      const clean = await PDFDocument.create();
      (await clean.copyPages(pdf, pdf.getPageIndices())).forEach((p) => clean.addPage(p));
      if (!stripMeta.get()) {
        clean.setTitle(pdf.getTitle() || ''); clean.setAuthor(pdf.getAuthor() || ''); clean.setSubject(pdf.getSubject() || '');
      }
      clean.setProducer('PDFShots'); clean.setCreator('PDFShots');
      ctx.done([pdfOut(await clean.save({ useObjectStreams: true }),`${baseName(ctx.files[0].name)}_redacted.pdf`)], { summary: `${boxes.length} area${boxes.length > 1 ? 's' : ''} redacted on ${pagesHit.length} page${pagesHit.length > 1 ? 's' : ''}.` });
    });
  },
};

const measureCtx = document.createElement('canvas').getContext('2d');
/** Width of the first k characters of str, as a fraction of the whole, measured with a font close to the PDF's. */
function textFractions(str, family) {
  measureCtx.font = '100px ' + (family || 'sans-serif');
  const full = measureCtx.measureText(str).width || 1;
  return (k) => (k <= 0 ? 0 : k >= str.length ? 1 : measureCtx.measureText(str.slice(0, k)).width / full);
}

/**
 * Visual-space box of characters [start, end) of a pdf.js text item. Handles rotated
 * pages and rotated text by transforming the four corners through the viewport.
 */
function spanBox(it, vp, start, end, styles = {}) {
  const [a, b, c, d, e, f] = it.transform;
  const la = Math.hypot(a, b) || 1, lc = Math.hypot(c, d) || la;
  const ux = a / la, uy = b / la, vx = c / lc, vy = d / lc;
  const size = lc || 10;
  const str = it.str || '';
  const W = it.width || size * str.length * 0.5;
  const st = styles[it.fontName] || {};
  const frac = textFractions(str, st.fontFamily);
  const t0 = frac(start) * W, t1 = frac(end) * W;
  const desc = st.descent != null ? Math.min(0, st.descent) : -0.25;
  const asc = st.ascent != null ? Math.max(0.7, st.ascent) : 0.95;
  const pts = [[t0, desc * size], [t1, desc * size], [t0, asc * size], [t1, asc * size]]
    .map(([t, sv]) => vp.convertToViewportPoint(e + ux * t + vx * sv, f + uy * t + vy * sv));
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const [ox, oy] = vp.convertToViewportPoint(e + ux * t0, f + uy * t0);
  const [ex, ey] = vp.convertToViewportPoint(e + ux * (t0 + 1), f + uy * (t0 + 1));
  const ang = Math.atan2(-(ey - oy), ex - ox); // text direction on the flattened page (y up)
  return { size, ox, oy, ang, w: t1 - t0, box: { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) } };
}

/** Split a pdf.js text item into words, each with its visual-space box. */
function wordBoxes(it, vp, styles) {
  const out = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(it.str || ''))) out.push({ s: m[0], ...spanBox(it, vp, m.index, m.index + m[0].length, styles) });
  return out;
}
