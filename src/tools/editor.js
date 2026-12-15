// Visual page editor: overlay objects (text, images, shapes, links, redactions) on rendered PDF pages,
// then write them into the PDF with pdf-lib.
import { StandardFonts, rgb, degrees, PDFName, PDFString } from 'pdf-lib';
import { h, hexToRgb01, toWinAnsi, canvasToBlob, blobToBytes } from '../lib/util.js';
import { renderPageToCanvas } from '../lib/pdf.js';

let nextId = 1;
export const FONT_CSS = { Helvetica: 'Helvetica, Arial, sans-serif', Times: '"Times New Roman", Times, serif', Courier: '"Courier New", Courier, monospace' };

/**
 * createEditor(stage, doc, { tools, onSelect, defaultTool })
 * Objects live in visual page coordinates (points, top-left origin, rotation already applied).
 */
export function createEditor(container, doc, opts = {}) {
  const objects = [];
  const pages = [];
  let tool = opts.defaultTool || 'select';
  let selected = null;
  let displayW = Math.min(820, Math.max(320, container.clientWidth - 40 || 760));
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn(selected));
  const wrap = h('div', { class: 'ed-pages' });
  container.append(wrap);

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const pg = pages.find((p) => p.el === e.target);
      if (pg && !pg.rendered) { pg.rendered = true; renderBg(pg).catch(console.warn); }
    }
  }, { rootMargin: '600px' });

  async function renderBg(pg) {
    const page = await doc.getPage(pg.n);
    const c = await renderPageToCanvas(page, (pg.scale * (window.devicePixelRatio || 1)) * 1);
    c.className = 'bg';
    pg.el.prepend(c);
    page.cleanup();
  }

  async function build() {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const vp = page.getViewport({ scale: 1 });
      const scale = displayW / vp.width;
      const layer = h('div', { class: 'layer' });
      const el = h('div', { class: 'ed-page', style: { width: vp.width * scale + 'px', height: vp.height * scale + 'px' } }, layer);
      const pg = { n, vp, scale, el, layer, rendered: false };
      pages.push(pg);
      wrap.append(el, h('div', { class: 'ed-label' }, `Page ${n} of ${doc.numPages}`));
      io.observe(el);
      layer.addEventListener('pointerdown', (e) => onLayerDown(e, pg));
    }
  }

  function toPage(e, pg) {
    const r = pg.layer.getBoundingClientRect();
    return { x: (e.clientX - r.left) / pg.scale, y: (e.clientY - r.top) / pg.scale };
  }

  // ---------- creation ----------
  function onLayerDown(e, pg, force = false) {
    if (!force && e.target !== pg.layer) return;
    if (tool === 'select') { select(null); return; }
    const p = toPage(e, pg);
    const style = opts.style ? opts.style() : {};
    if (tool === 'text') {
      const o = add({ type: 'text', page: pg.n, x: p.x, y: p.y, text: opts.defaultText || 'Type here', size: style.size || 14, color: style.color || '#111111', font: style.font || 'Helvetica', bold: !!style.bold });
      startEdit(o);
      if (!opts.sticky) setTool('select');
      return;
    }
    if (tool === 'image' || tool === 'signature') {
      if (opts.place) opts.place(pg.n, p, (o) => { add(o); if (!opts.sticky) setTool('select'); });
      return;
    }
    if (tool === 'draw') { startDraw(e, pg, p, style); return; }
    // Box-like tools: drag to size, or click for a default box.
    startBox(e, pg, p, style);
  }

  function startBox(e, pg, p, style) {
    const defaults = { rect: [140, 90], ellipse: [120, 90], whiteout: [140, 30], highlight: [160, 18], link: [150, 22], redact: [160, 22], line: [160, 0] };
    const [dw, dh] = defaults[tool] || [120, 60];
    const o = add({ type: tool, page: pg.n, x: p.x, y: p.y, w: 1, h: 1, stroke: style.stroke || '#e0552b', fill: style.fill || null, width: style.width || 2, url: '' });
    if (tool === 'line') { o.x2 = p.x; o.y2 = p.y; }
    const startX = e.clientX, startY = e.clientY;
    let moved = false;
    pg.layer.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const dx = (ev.clientX - startX) / pg.scale, dy = (ev.clientY - startY) / pg.scale;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      if (o.type === 'line') { o.x2 = p.x + dx; o.y2 = p.y + dy; }
      else { o.x = Math.min(p.x, p.x + dx); o.y = Math.min(p.y, p.y + dy); o.w = Math.abs(dx); o.h = Math.abs(dy); }
      paint(o);
    };
    const up = () => {
      pg.layer.removeEventListener('pointermove', move);
      pg.layer.removeEventListener('pointerup', up);
      if (!moved || (o.type !== 'line' && (o.w < 4 || o.h < 4))) {
        if (o.type === 'line') { o.x2 = p.x + dw; o.y2 = p.y; }
        else { o.w = dw; o.h = dh; }
      }
      clampObj(o);
      paint(o);
      select(o);
      if (o.type === 'link' && opts.askUrl) opts.askUrl(o);
      if (!opts.sticky) setTool('select');
    };
    pg.layer.addEventListener('pointermove', move);
    pg.layer.addEventListener('pointerup', up);
  }

  function startDraw(e, pg, p, style) {
    const o = add({ type: 'draw', page: pg.n, pts: [[p.x, p.y]], stroke: style.stroke || '#1c2333', width: style.width || 2 });
    pg.layer.setPointerCapture(e.pointerId);
    const move = (ev) => { const q = toPage(ev, pg); o.pts.push([q.x, q.y]); bboxDraw(o); paint(o); };
    const up = () => {
      pg.layer.removeEventListener('pointermove', move);
      pg.layer.removeEventListener('pointerup', up);
      if (o.pts.length < 2) { remove(o); return; }
      bboxDraw(o); paint(o); select(o);
    };
    pg.layer.addEventListener('pointermove', move);
    pg.layer.addEventListener('pointerup', up);
  }

  function bboxDraw(o) {
    const xs = o.pts.map((p) => p[0]), ys = o.pts.map((p) => p[1]);
    o.x = Math.min(...xs); o.y = Math.min(...ys);
    o.w = Math.max(2, Math.max(...xs) - o.x); o.h = Math.max(2, Math.max(...ys) - o.y);
  }

  // ---------- object model ----------
  function add(o) {
    o.id = nextId++;
    objects.push(o);
    const pg = pages.find((p) => p.n === o.page);
    o.el = h('div', { class: 'obj ' + o.type, tabindex: '0' });
    o.el.append(h('span', { class: 'rs', 'aria-hidden': 'true' }), h('button', { type: 'button', class: 'del-x', 'aria-label': 'Delete', onclick: (ev) => { ev.stopPropagation(); remove(o); } }, '✕'));
    pg.layer.append(o.el);
    wireDrag(o, pg);
    paint(o);
    return o;
  }

  function remove(o) {
    const i = objects.indexOf(o);
    if (i >= 0) objects.splice(i, 1);
    o.el && o.el.remove();
    if (selected === o) select(null);
    opts.onChange && opts.onChange();
  }

  function clampObj(o) {
    const pg = pages.find((p) => p.n === o.page);
    if (!pg || o.type === 'line') return;
    if (o.w != null) {
      o.x = Math.max(-o.w + 10, Math.min(o.x, pg.vp.width - 10));
      o.y = Math.max(-o.h + 10, Math.min(o.y, pg.vp.height - 10));
    }
  }

  function paint(o) {
    const pg = pages.find((p) => p.n === o.page);
    const s = pg.scale;
    const el = o.el;
    let content = el.querySelector('.content');
    if (o.type === 'text') {
      if (!content) { content = h('div', { class: 'content' }); el.prepend(content); }
      if (document.activeElement !== content) content.textContent = o.text;
      Object.assign(el.style, { left: o.x * s + 'px', top: o.y * s + 'px', width: '', height: '' });
      Object.assign(content.style, { font: `${o.bold ? 700 : 400} ${o.size * s}px/1.2 ${FONT_CSS[o.font] || FONT_CSS.Helvetica}`, color: o.color, whiteSpace: 'pre' });
      const r = content.getBoundingClientRect();
      o.w = r.width / s; o.h = r.height / s;
      return;
    }
    if (o.type === 'line') {
      const x = Math.min(o.x, o.x2), y = Math.min(o.y, o.y2);
      const w = Math.abs(o.x2 - o.x) || 1, hh = Math.abs(o.y2 - o.y) || 1;
      Object.assign(el.style, { left: x * s + 'px', top: (y * s - 6) + 'px', width: w * s + 'px', height: hh * s + 12 + 'px' });
      el.innerHTML = '';
      const svg = `<svg viewBox="0 0 ${w * s} ${hh * s + 12}"><line x1="${(o.x - x) * s}" y1="${(o.y - y) * s + 6}" x2="${(o.x2 - x) * s}" y2="${(o.y2 - y) * s + 6}" stroke="${o.stroke}" stroke-width="${o.width * s}" stroke-linecap="round"/></svg>`;
      el.insertAdjacentHTML('afterbegin', svg);
      el.append(h('span', { class: 'rs', 'aria-hidden': 'true' }), h('button', { type: 'button', class: 'del-x', 'aria-label': 'Delete', onclick: (ev) => { ev.stopPropagation(); remove(o); } }, '✕'));
      return;
    }
    Object.assign(el.style, { left: o.x * s + 'px', top: o.y * s + 'px', width: o.w * s + 'px', height: o.h * s + 'px' });
    if (o.type === 'image' || o.type === 'signature') {
      if (!content) { content = h('img', { class: 'content', alt: '', src: o.src, draggable: 'false' }); el.prepend(content); }
    } else if (o.type === 'rect' || o.type === 'ellipse') {
      el.style.border = `${Math.max(0, o.width) * s}px solid ${o.width ? o.stroke : 'transparent'}`;
      el.style.background = o.fill || 'transparent';
      el.style.borderRadius = o.type === 'ellipse' ? '50%' : '0';
    } else if (o.type === 'whiteout') {
      el.style.background = '#ffffff';
      el.style.boxShadow = '0 0 0 1px rgba(0,0,0,.15)';
    } else if (o.type === 'highlight') {
      el.style.background = (o.fill || '#ffe066');
      el.style.opacity = '.45';
    } else if (o.type === 'redact') {
      el.style.background = '#000';
    } else if (o.type === 'link') {
      if (!content) { content = h('span', { class: 'content' }); el.prepend(content); }
      content.textContent = o.url || 'Set link URL…';
    } else if (o.type === 'draw') {
      const pts = o.pts.map(([x, y]) => `${(x - o.x) * s},${(y - o.y) * s}`).join(' ');
      el.querySelectorAll('svg').forEach((n) => n.remove());
      el.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 ${o.w * s} ${o.h * s}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${o.stroke}" stroke-width="${o.width * s}" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    }
  }

  function startEdit(o) {
    const c = o.el.querySelector('.content');
    if (!c) return;
    select(o);
    c.contentEditable = 'true';
    o.el.contentEditable = 'false';
    c.focus();
    const range = document.createRange();
    range.selectNodeContents(c);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const done = () => {
      c.contentEditable = 'false';
      o.text = c.innerText.replace(/\n$/, '');
      if (!o.text.trim()) { remove(o); return; }
      paint(o);
      opts.onChange && opts.onChange();
    };
    c.addEventListener('blur', done, { once: true });
    c.addEventListener('input', () => { const r = c.getBoundingClientRect(); const pg = pages.find((p) => p.n === o.page); o.w = r.width / pg.scale; o.h = r.height / pg.scale; });
    c.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); c.blur(); } ev.stopPropagation(); });
  }

  function wireDrag(o, pg) {
    const el = o.el;
    el.addEventListener('dblclick', () => { if (o.type === 'text') startEdit(o); else if (o.type === 'link' && opts.askUrl) opts.askUrl(o); });
    el.addEventListener('pointerdown', (e) => {
      if (e.target.classList.contains('del-x')) return;
      const content = el.querySelector('.content');
      if (content && content.isContentEditable) return;
      e.stopPropagation();
      e.preventDefault();
      // With a creation tool active, clicking on an existing item creates a new one on top.
      if (tool !== 'select' && !e.target.classList.contains('rs')) { onLayerDown(e, pg, true); return; }
      select(o);
      const resizing = e.target.classList.contains('rs');
      const sx = e.clientX, sy = e.clientY;
      const start = { x: o.x, y: o.y, w: o.w, h: o.h, x2: o.x2, y2: o.y2, size: o.size, pts: o.pts ? o.pts.map((p) => [...p]) : null };
      el.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const dx = (ev.clientX - sx) / pg.scale, dy = (ev.clientY - sy) / pg.scale;
        if (resizing) {
          if (o.type === 'text') { o.size = Math.max(4, start.size * (1 + dx / Math.max(20, start.w))); }
          else if (o.type === 'line') { o.x2 = start.x2 + dx; o.y2 = start.y2 + dy; }
          else if (o.keepRatio) { const k = Math.max(0.05, (start.w + dx) / start.w); o.w = start.w * k; o.h = start.h * k; }
          else if (o.type === 'draw') {
            const kx = Math.max(0.05, (start.w + dx) / start.w), ky = Math.max(0.05, (start.h + dy) / start.h);
            o.pts = start.pts.map(([x, y]) => [start.x + (x - start.x) * kx, start.y + (y - start.y) * ky]);
            bboxDraw(o);
          } else { o.w = Math.max(4, start.w + dx); o.h = Math.max(4, start.h + dy); }
        } else {
          o.x = start.x + dx; o.y = start.y + dy;
          if (o.type === 'line') { o.x2 = start.x2 + dx; o.y2 = start.y2 + dy; }
          if (o.type === 'draw') o.pts = start.pts.map(([x, y]) => [x + dx, y + dy]);
        }
        paint(o);
      };
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        clampObj(o); paint(o);
        opts.onChange && opts.onChange();
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
    });
  }

  function select(o) {
    if (selected && selected.el) selected.el.classList.remove('sel');
    selected = o;
    if (o && o.el) { o.el.classList.add('sel'); }
    emit();
  }

  const onKey = (e) => {
    if (!selected) return;
    if (/input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(selected); }
    const step = e.shiftKey ? 10 : 1;
    const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv) {
      e.preventDefault();
      const o = selected;
      o.x += mv[0]; o.y += mv[1];
      if (o.type === 'line') { o.x2 += mv[0]; o.y2 += mv[1]; }
      if (o.type === 'draw') o.pts = o.pts.map(([x, y]) => [x + mv[0], y + mv[1]]);
      paint(o);
    }
  };
  document.addEventListener('keydown', onKey);

  function setTool(t) {
    tool = t;
    wrap.style.cursor = t === 'select' ? '' : 'crosshair';
    opts.onTool && opts.onTool(t);
  }

  const ready = build();
  return {
    ready,
    objects,
    pages,
    add: (o) => add(o),
    remove,
    paint,
    select,
    get selected() { return selected; },
    onSelect(fn) { listeners.add(fn); },
    setTool,
    get tool() { return tool; },
    pageVisibleIndex() {
      // Page closest to the viewport centre (for "add to current page").
      const mid = window.innerHeight / 2;
      let best = pages[0], bd = Infinity;
      for (const p of pages) { const r = p.el.getBoundingClientRect(); const d = Math.abs((r.top + r.bottom) / 2 - mid); if (d < bd) { bd = d; best = p; } }
      return best;
    },
    destroy() { io.disconnect(); document.removeEventListener('keydown', onKey); },
  };
}

// ---------- writing objects into a pdf-lib document ----------
function toUser(vp, x, y) {
  const [ux, uy] = vp.convertToPdfPoint(x, y);
  return { x: ux, y: uy };
}

async function textAsImage(pdf, o) {
  // For characters outside the standard PDF fonts (e.g. Hindi, Chinese), render the text to an image.
  const k = 4;
  const c = document.createElement('canvas');
  const cx = c.getContext('2d');
  const font = `${o.bold ? 700 : 400} ${o.size * k}px ${FONT_CSS[o.font] || FONT_CSS.Helvetica}`;
  cx.font = font;
  const lines = o.text.split('\n');
  const w = Math.max(...lines.map((l) => cx.measureText(l).width), 1);
  c.width = Math.ceil(w) + 4;
  c.height = Math.ceil(lines.length * o.size * 1.2 * k) + 4;
  cx.font = font;
  cx.fillStyle = o.color;
  cx.textBaseline = 'alphabetic';
  lines.forEach((l, i) => cx.fillText(l, 0, (i * 1.2 + 0.95) * o.size * k));
  const img = await pdf.embedPng(await blobToBytes(await canvasToBlob(c, 'image/png')));
  return { img, w: c.width / k, h: c.height / k };
}

const STD = {
  Helvetica: [StandardFonts.Helvetica, StandardFonts.HelveticaBold],
  Times: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold],
  Courier: [StandardFonts.Courier, StandardFonts.CourierBold],
};

export async function applyObjects(pdf, objects, viewports, onProgress) {
  const fonts = {};
  const getFont = async (name, bold) => {
    const key = name + (bold ? 'B' : '');
    if (!fonts[key]) fonts[key] = await pdf.embedFont((STD[name] || STD.Helvetica)[bold ? 1 : 0]);
    return fonts[key];
  };
  const imgCache = new Map();
  let i = 0;
  for (const o of objects) {
    i++;
    const page = pdf.getPage(o.page - 1);
    const vp = viewports[o.page - 1];
    const rot = degrees(((vp.rotation % 360) + 360) % 360);
    const col = (hex) => { const c = hexToRgb01(hex); return rgb(c.r, c.g, c.b); };
    const bl = (x, y) => toUser(vp, x, y); // visual point -> user space
    switch (o.type) {
      case 'text': {
        if (o.text.split('\n').some((l) => toWinAnsi(l) !== l)) {
          const { img, w, h: hh } = await textAsImage(pdf, o);
          const p = bl(o.x, o.y + hh);
          page.drawImage(img, { x: p.x, y: p.y, width: w, height: hh, rotate: rot });
        } else {
          const font = await getFont(o.font, o.bold);
          o.text.split('\n').forEach((line, li) => {
            const p = bl(o.x, o.y + (li * 1.2 + 0.95) * o.size);
            page.drawText(line, { x: p.x, y: p.y, size: o.size, font, color: col(o.color), rotate: rot });
          });
        }
        break;
      }
      case 'image': case 'signature': {
        let img = imgCache.get(o.src);
        if (!img) {
          const bytes = await (await fetch(o.src)).arrayBuffer();
          img = /^data:image\/jpe?g/.test(o.src) ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
          imgCache.set(o.src, img);
        }
        const p = bl(o.x, o.y + o.h);
        page.drawImage(img, { x: p.x, y: p.y, width: o.w, height: o.h, rotate: rot, opacity: o.opacity ?? 1 });
        break;
      }
      case 'rect': case 'whiteout': case 'highlight': case 'redact': {
        const p = bl(o.x, o.y + o.h);
        const fill = o.type === 'whiteout' ? '#ffffff' : o.type === 'redact' ? '#000000' : o.type === 'highlight' ? (o.fill || '#ffe066') : o.fill;
        page.drawRectangle({
          x: p.x, y: p.y, width: o.w, height: o.h, rotate: rot,
          color: fill ? col(fill) : undefined, opacity: o.type === 'highlight' ? 0.45 : 1,
          borderColor: o.type === 'rect' && o.width ? col(o.stroke) : undefined, borderWidth: o.type === 'rect' ? o.width : 0,
          blendMode: o.type === 'highlight' ? 'Multiply' : undefined,
        });
        break;
      }
      case 'ellipse': {
        const c = bl(o.x + o.w / 2, o.y + o.h / 2);
        const quarter = (vp.rotation / 90) % 2 === 1;
        page.drawEllipse({ x: c.x, y: c.y, xScale: (quarter ? o.h : o.w) / 2, yScale: (quarter ? o.w : o.h) / 2, color: o.fill ? col(o.fill) : undefined, borderColor: o.width ? col(o.stroke) : undefined, borderWidth: o.width || 0 });
        break;
      }
      case 'line': {
        const a = bl(o.x, o.y), b = bl(o.x2, o.y2);
        page.drawLine({ start: a, end: b, thickness: o.width, color: col(o.stroke), lineCap: 1 });
        break;
      }
      case 'draw': {
        for (let k = 1; k < o.pts.length; k++) {
          const a = bl(...o.pts[k - 1]), b = bl(...o.pts[k]);
          page.drawLine({ start: a, end: b, thickness: o.width, color: col(o.stroke), lineCap: 1 });
        }
        break;
      }
      case 'link': {
        if (!o.url) break;
        const a = bl(o.x, o.y), b = bl(o.x + o.w, o.y + o.h);
        const rect = [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)];
        const annot = pdf.context.obj({
          Type: 'Annot', Subtype: 'Link', Rect: rect, Border: [0, 0, 0],
          A: { Type: 'Action', S: 'URI', URI: PDFString.of(o.url) },
        });
        const ref = pdf.context.register(annot);
        const annots = page.node.lookup(PDFName.of('Annots'));
        if (annots && annots.push) annots.push(ref);
        else page.node.set(PDFName.of('Annots'), pdf.context.obj([ref]));
        break;
      }
      default: break;
    }
    onProgress && onProgress(i / objects.length);
  }
}
