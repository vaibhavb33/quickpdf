// Edit PDF: a full page editor.
// Change existing text (the old characters are removed from the page), add text, images, signatures,
// links, form fields, comments and shapes, rearrange pages, with undo/redo and find & replace.
import {
  StandardFonts, PDFName, PDFArray, PDFDict, PDFString, PDFHexString, PDFRef,
  PDFTextField, PDFCheckBox, PDFRadioGroup, PDFDropdown, PDFOptionList, degrees, rgb,
} from 'pdf-lib';
import { h, formatBytes, baseName, hexToRgb01, toWinAnsi, canvasToBlob, blobToBytes, fileToImage, downloadBlob, debounce } from '../lib/util.js';
import { openPdfLib, renderPageToCanvas, openPdfJs, FriendlyError, closePdf } from '../lib/pdf.js';

const svgIcon = (d) => () => h('span', { class: 'ic', html: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>` });
const EYE_ICON = svgIcon('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
const DL_ICON = svgIcon('<path d="M12 4v11.5M7.5 11 12 15.5 16.5 11"/><path d="M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V17"/>');
import { select as uSelect, text as uText, number as uNumber, range as uRange, checkbox as uCheck, color as uColor, segmented, note } from '../ui.js';
import { docFor, bytesFor, pdfOut } from './common.js';
import { parseOps, textRuns, removeRuns, pageContentBytes, pageFonts, encodeWith, widthWith, mul } from '../lib/content.js';

const CSSF = { Helvetica: 'Helvetica, Arial, sans-serif', Times: '"Times New Roman", Times, serif', Courier: '"Courier New", Courier, monospace' };
const BASE = { Helvetica: 0.947, Times: 0.938, Courier: 0.866 }; // CSS baseline position inside a 1.2 line box
const STDF = {
  Helvetica: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique],
  Times: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic],
  Courier: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique],
};
const FAMILY_LABEL = { Helvetica: 'Helvetica / Arial', Times: 'Times New Roman', Courier: 'Courier' };
const SIG_FONTS = [['Dancing Script', "'Dancing Script'"], ['Great Vibes', "'Great Vibes'"], ['Caveat', "'Caveat'"]];
const REASONS = {
  graphic: 'This text is drawn inside an embedded graphic, so it can’t be edited. Use Whiteout and Add text instead.',
  ocr: 'This is an invisible OCR text layer. Editing it wouldn’t change what you see, so it’s left alone. Use Whiteout and Add text for corrections.',
  type3: 'This text uses a Type 3 (drawn) font, which can’t be edited. Use Whiteout and Add text instead.',
};
const ICON = {
  select: 'M5 3l14 8-6 1.5L10 19z',
  edittext: 'M12 4v16M8 4h8M8 20h8',
  addtext: 'M5 6V4h14v2M12 4v16M9 20h6',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  forms: 'M4 5h16v14H4zM8 9h8M8 13h5',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01',
  sign: 'M3 17c3-1 4-9 7-9s-1 9 2 9 3-4 5-4 2 2 4 2',
  whiteout: 'M4 16l8-10 8 6-6 8H8zM8 20h12',
  annotate: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  shapes: 'M4 14h7v7H4zM17 3l4 7h-8zM17 14a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7',
  draw: 'M3 21c4-6 6-12 9-12s0 8 3 8 3-5 6-5',
};
const icon = (d) => h('span', { class: 'ic', html: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>` });

let uid = 1;
const nid = () => 'o' + uid++;
const f4 = (n) => (Math.abs(n) < 1e-6 ? '0' : String(+(+n).toFixed(4)));
const rgbStr = (hex) => { const c = hexToRgb01(hex); return `${f4(c.r)} ${f4(c.g)} ${f4(c.b)}`; };
const toHex = ([r, g, b]) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
const norm = (r) => ({ x: Math.min(r[0], r[2]), y: Math.min(r[1], r[3]), w: Math.abs(r[2] - r[0]), h: Math.abs(r[3] - r[1]) });
const squash = (s) => String(s).replace(/\s+/g, '');
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const cloneObj = (o) => ({ ...o, pts: o.pts ? o.pts.map((p) => [...p]) : undefined, rects: o.rects ? o.rects.map((r) => ({ ...r })) : undefined, options: o.options ? [...o.options] : undefined, L: o.L ? { ...o.L } : undefined });

function familyOf(name, css) {
  const n = `${name || ''} ${css || ''}`;
  if (/courier|mono|consol|menlo|typewriter/i.test(n)) return 'Courier';
  if (!/sans/i.test(n) && /times|serif|georgia|garamond|cambria|minion|palatino|book|roman|caslon|baskerville/i.test(n)) return 'Times';
  return 'Helvetica';
}

function vrect(vp, r) {
  const a = vp.convertToViewportPoint(r[0], r[1]), b = vp.convertToViewportPoint(r[2], r[3]);
  return [a[0], a[1], b[0], b[1]];
}

function blankVp(w, hh) {
  return { width: w, height: hh, rotation: 0, convertToPdfPoint: (x, y) => [x, hh - y], convertToViewportPoint: (x, y) => [x, hh - y], convertToViewportRectangle: (r) => [r[0], hh - r[1], r[2], hh - r[3]] };
}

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

async function imageFileToSrc(file) {
  if (file.size > 20 * 1024 * 1024) throw new FriendlyError('That image is larger than 20 MB.');
  const img = await fileToImage(file);
  const c = document.createElement('canvas');
  const k = Math.min(1, 4000 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const src = file.type === 'image/jpeg' ? c.toDataURL('image/jpeg', 0.92) : c.toDataURL('image/png');
  return { src, w: c.width, h: c.height };
}

/** Links (URI actions) in a page's annotation list. */
function uriLinks(pdf, page) {
  const out = [];
  const an = page.node.lookup(PDFName.of('Annots'));
  if (!(an instanceof PDFArray)) return out;
  an.asArray().forEach((raw) => {
    const d = raw instanceof PDFRef ? pdf.context.lookup(raw) : raw;
    if (!(d instanceof PDFDict)) return;
    const st = d.get(PDFName.of('Subtype'));
    if (!st || st.toString() !== '/Link') return;
    const a = d.lookup(PDFName.of('A'));
    if (!(a instanceof PDFDict)) return;
    const s = a.get(PDFName.of('S'));
    if (!s || s.toString() !== '/URI') return;
    const u = a.lookup(PDFName.of('URI'));
    let url = '';
    try { url = u && u.decodeText ? u.decodeText() : ''; } catch { url = ''; }
    const r = d.lookup(PDFName.of('Rect'));
    if (!(r instanceof PDFArray)) return;
    const rect = r.asArray().map((x) => { const v = pdf.context.lookup(x) || x; return v.asNumber ? v.asNumber() : 0; });
    out.push({ raw, rect, url });
  });
  return out;
}

function normalizeUrl(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s)) return s;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return 'mailto:' + s;
  if (/^\+?[\d\s().-]{6,}$/.test(s)) return 'tel:' + s.replace(/[^\d+]/g, '');
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s)) return 'https://' + s;
  return null;
}

// =====================================================================
export const editPdf = {
  async setup(ctx) {
    const file = ctx.files[0];
    const doc = await docFor(file);
    const srcBytes = await bytesFor(file);
    const lib = await openPdfLib(srcBytes);
    const N = doc.numPages;
    const baseVp = [];
    for (let i = 1; i <= N; i++) baseVp.push((await doc.getPage(i)).getViewport({ scale: 1 }));
    const origRot = baseVp.map((v) => ((v.rotation % 360) + 360) % 360);
    const libPages = lib.getPages();

    // ---------------- state ----------------
    let pages = baseVp.map((v, i) => ({ id: 'p' + i, src: i, rot: 0 }));
    let objs = [];
    let fieldValues = {};
    const initialFields = {};
    const fieldDefs = [];
    const blankVps = new Map();
    const vpOf = (e) => {
      if (e.src != null) return baseVp[e.src];
      if (!blankVps.has(e.id)) blankVps.set(e.id, blankVp(e.w, e.h));
      return blankVps.get(e.id);
    };
    const entryById = (id) => pages.find((p) => p.id === id);

    // Existing links become editable objects.
    libPages.forEach((pg, i) => {
      for (const l of uriLinks(lib, pg)) {
        const b = norm(vrect(baseVp[i], l.rect));
        objs.push({ id: nid(), type: 'link', pid: 'p' + i, x: b.x, y: b.y, w: Math.max(4, b.w), h: Math.max(4, b.h), url: l.url, orig: true });
      }
    });
    const initialLinks = JSON.stringify(objs.map((o) => [o.pid, o.x, o.y, o.w, o.h, o.url]));

    // Existing form fields: shown as inputs on the page.
    try {
      const form = lib.getForm();
      const refIdx = new Map(libPages.map((p, i) => [p.ref.toString(), i]));
      for (const fld of form.getFields()) {
        const kind = fld instanceof PDFTextField ? 'text' : fld instanceof PDFCheckBox ? 'checkbox' : fld instanceof PDFRadioGroup ? 'radio' : fld instanceof PDFDropdown ? 'dropdown' : fld instanceof PDFOptionList ? 'list' : null;
        if (!kind) continue;
        const name = fld.getName();
        let value = '';
        try {
          if (kind === 'text') value = fld.getText() || '';
          else if (kind === 'checkbox') value = fld.isChecked();
          else if (kind === 'radio') value = fld.getSelected() || '';
          else value = fld.getSelected()[0] || '';
        } catch { /* unreadable value */ }
        const options = kind === 'dropdown' || kind === 'list' ? fld.getOptions() : null;
        let multiline = false, readOnly = false;
        try { multiline = kind === 'text' && fld.isMultiline(); readOnly = fld.isReadOnly(); } catch { /* ignore */ }
        let radioOpts = null;
        if (kind === 'radio') { try { radioOpts = fld.getOptions(); } catch { radioOpts = null; } }
        fld.acroField.getWidgets().forEach((w, wi) => {
          let pi = -1;
          const P = w.P();
          if (P) pi = refIdx.has(P.toString()) ? refIdx.get(P.toString()) : -1;
          if (pi < 0) {
            const wref = lib.context.getObjectRef(w.dict);
            if (wref) pi = libPages.findIndex((p) => { const an = p.node.lookup(PDFName.of('Annots')); return an instanceof PDFArray && an.asArray().some((x) => x.toString() === wref.toString()); });
          }
          if (pi < 0) return;
          const r = w.getRectangle();
          const box = norm(vrect(baseVp[pi], [r.x, r.y, r.x + r.width, r.y + r.height]));
          let on = null;
          if (kind === 'radio' && radioOpts && radioOpts[wi] != null) on = radioOpts[wi];
          else if (kind === 'radio' || kind === 'checkbox') { try { const ov = w.getOnValue(); on = ov ? ov.decodeText() : null; } catch { on = null; } }
          fieldDefs.push({ name, kind, src: pi, box, on, multiline, readOnly, options });
        });
        fieldValues[name] = value;
        initialFields[name] = value;
      }
    } catch { /* no usable form */ }

    // ---------------- text analysis ----------------
    const analysis = new Map();
    function analyze(src) {
      if (analysis.has(src)) return analysis.get(src);
      const p = (async () => {
        const page = await doc.getPage(src + 1);
        const vp = baseVp[src];
        const tc = await page.getTextContent();
        let runs = [];
        try { runs = textRuns(parseOps(pageContentBytes(libPages[src])), pageFonts(libPages[src])); } catch (e) { console.warn('content parse', e); }
        // Visual, horizontal text items.
        const items = [];
        let rotated = 0;
        for (const it of tc.items) {
          if (!it.str || !it.transform) continue;
          const m = mul(it.transform, vp.transform);
          const size = Math.hypot(m[2], m[3]);
          if (!(m[0] > 0) || Math.abs(m[1]) > 0.02 * Math.abs(m[0]) || Math.abs(m[2]) > 0.02 * size || size < 1) { if (it.str.trim()) rotated++; continue; }
          const st = tc.styles[it.fontName] || {};
          items.push({ str: it.str, x: m[4], base: m[5], w: it.width * (Math.hypot(m[0], m[1]) / Math.hypot(it.transform[0], it.transform[1]) || 1), size, asc: st.ascent, desc: st.descent, css: st.fontFamily });
        }
        items.sort((a, b) => a.base - b.base || a.x - b.x);
        // Cluster by baseline, then split by large horizontal gaps.
        const rows = [];
        for (const it of items) {
          const r = rows[rows.length - 1];
          if (r && Math.abs(it.base - r.base) < 0.3 * Math.min(it.size, r.size)) r.items.push(it);
          else rows.push({ base: it.base, items: [it] });
        }
        const lines = [];
        for (const r of rows) {
          r.items.sort((a, b) => a.x - b.x);
          let cur = null;
          for (const it of r.items) {
            if (cur && it.x - cur.x1 < 1.4 * Math.max(it.size, cur.size) && it.x > cur.x0 - cur.size && Math.abs(it.size - cur.size) < 0.5 * cur.size) {
              const gap = it.x - cur.x1;
              if (gap > 0.18 * cur.size && !/\s$/.test(cur.str) && !/^\s/.test(it.str)) cur.str += ' ';
              cur.str += it.str;
              cur.x1 = Math.max(cur.x1, it.x + it.w);
            } else {
              if (cur) lines.push(cur);
              cur = { str: it.str, x0: it.x, x1: it.x + it.w, base: it.base, size: it.size, asc: it.asc, desc: it.desc, css: it.css, runs: [] };
            }
          }
          if (cur) lines.push(cur);
        }
        // Attach the content-stream operators that draw each line.
        for (const run of runs) {
          const o = vp.convertToViewportPoint(run.origin[0], run.origin[1]);
          const d = vp.convertToViewportPoint(run.origin[0] + run.trm[0], run.origin[1] + run.trm[1]);
          const dx = d[0] - o[0], dy = d[1] - o[1];
          if (!(dx > 0) || Math.abs(dy) > 0.02 * dx) continue;
          let best = null, bd = Infinity;
          for (const L of lines) {
            const dyb = Math.abs(o[1] - L.base);
            if (dyb > 0.4 * L.size) continue;
            if (o[0] < L.x0 - 0.5 * L.size || o[0] > L.x1 - 0.05 * L.size) continue;
            if (dyb < bd) { bd = dyb; best = L; }
          }
          if (best) {
            best.runs.push(run);
            if (run.known && o[0] + run.advance * (dx / Math.hypot(run.trm[0], run.trm[1]) || 1) > best.x1 + Math.max(2, 0.8 * best.size)) best.spill = true;
          }
        }
        lines.forEach((L) => {
          L.w = Math.max(1, L.x1 - L.x0);
          const asc = Math.min(1.1, Math.max(0.6, L.asc || 0.85));
          const desc = Math.min(0.45, Math.max(0.12, Math.abs(L.desc || 0.22)));
          L.top = L.base - asc * L.size;
          L.h = (asc + desc) * L.size;
          const vis = L.runs.filter((r) => r.mode !== 3 && r.mode !== 7);
          const first = vis[0] || L.runs[0];
          L.info = first ? first.info : null;
          L.fontRes = first ? first.font : null;
          L.color = first ? toHex(first.color) : '#000000';
          L.fontName = (L.info && L.info.name) || '';
          L.family = familyOf(L.fontName, L.css);
          L.bold = /bold|black|heavy|semibold|demi/i.test(L.fontName);
          L.italic = /italic|oblique/i.test(L.fontName);
          if (!L.runs.length) { L.editable = false; L.reason = 'graphic'; }
          else if (!vis.length) { L.editable = false; L.reason = 'ocr'; }
          else if (L.runs.some((r) => r.info && r.info.type3)) { L.editable = false; L.reason = 'type3'; }
          else L.editable = true;
          L.str = L.str.replace(/\s+$/, '');
        });
        return { lines: lines.filter((L) => L.str.trim()), rotated };
      })();
      analysis.set(src, p);
      return p;
    }

    // ---------------- history ----------------
    const snap = () => ({ pages: pages.map((p) => ({ ...p })), objs: objs.map(cloneObj), fields: { ...fieldValues } });
    let hist = [snap()], hi = 0, lastKey = null, lastT = 0, savedAt = 0;
    // Apply / preview / download state (used by updateChrome, so declared up front).
    let applied = null, working = false;
    const isApplied = () => !!applied && applied.state === hist[hi];
    let applyChrome = () => {}; // set once the apply section is built
    const isDirty = () => hi !== savedAt;
    function commit(key) {
      const now = Date.now();
      if (key && key === lastKey && now - lastT < 1500 && hi === hist.length - 1 && hi > 0) hist[hi] = snap();
      else { hist.splice(hi + 1); hist.push(snap()); hi = hist.length - 1; if (hist.length > 200) { hist.shift(); hi--; savedAt--; } }
      lastKey = key || null; lastT = now;
      updateChrome();
    }
    function restore(s) {
      stopEditing();
      pages = s.pages.map((p) => ({ ...p }));
      objs = s.objs.map(cloneObj);
      fieldValues = { ...s.fields };
      const keepSel = [...selection].filter((id) => objs.some((o) => o.id === id));
      selection.clear();
      keepSel.forEach((id) => selection.add(id));
      layout();
      renderAllObjects();
      renderThumbs();
      renderPanel();
      updateChrome();
    }
    const undo = () => { if (hi > 0) { hi--; lastKey = null; restore(hist[hi]); } };
    const redo = () => { if (hi < hist.length - 1) { hi++; lastKey = null; restore(hist[hi]); } };

    // ---------------- DOM ----------------
    const root = h('div', { class: 'studio t-select' });
    const imgInput = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', hidden: true });
    const btn = (label, title, onclick, extra = {}) => h('button', { type: 'button', class: 'st-btn', title, 'aria-label': title, onclick, ...extra }, label);
    const undoBtn = btn(h('span', { html: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>' }), 'Undo (Ctrl+Z)', () => undo());
    const redoBtn = btn(h('span', { html: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>' }), 'Redo (Ctrl+Shift+Z)', () => redo());
    const zoomSel = h('select', { class: 'st-zoom', 'aria-label': 'Zoom' }, [['width', 'Fit width'], ['page', 'Fit page'], ['0.5', '50%'], ['0.75', '75%'], ['1', '100%'], ['1.25', '125%'], ['1.5', '150%'], ['2', '200%'], ['3', '300%']].map(([v, l]) => h('option', { value: v }, l)));
    const pageNo = h('span', { class: 'st-pageno', 'aria-live': 'polite' }, `1 / ${N}`);
    const thumbsBtn = btn(h('span', { html: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></svg>' }), 'Page thumbnails', () => { root.classList.toggle('no-thumbs'); thumbsBtn.classList.toggle('on', !root.classList.contains('no-thumbs')); setTimeout(() => { if (zoomMode !== 'num') setZoom(zoomMode); }, 0); }, { class: 'st-btn on' });
    const fsBtn = btn(h('span', { html: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>' }), 'Fullscreen', () => {
      const w = ctx.stage.closest('.work') || root;
      if (document.fullscreenElement) document.exitFullscreen(); else if (w.requestFullscreen) w.requestFullscreen().catch(() => ctx.toast('Fullscreen isn’t available here.'));
    });
    const openBtn = btn(h('span', { html: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 12v6M9 15h6"/></svg>' }), 'Open a different PDF', () => ctx.restart());
    const previewBtn = h('button', { type: 'button', class: 'st-btn st-txt', title: 'Preview the edited PDF', onclick: () => runTask(previewNow) }, EYE_ICON(), h('span', {}, 'Preview'));
    const downloadBtn = h('button', { type: 'button', class: 'st-btn st-txt st-dl', title: 'Apply changes and download', onclick: () => runTask(downloadNow) }, DL_ICON(), h('span', {}, 'Download'));
    const top = h('div', { class: 'st-top', role: 'toolbar', 'aria-label': 'Document' },
      h('span', { class: 'st-name', title: file.name }, file.name),
      h('div', { class: 'st-grp' }, undoBtn, redoBtn),
      h('div', { class: 'st-grp' }, btn('−', 'Zoom out', () => stepZoom(-1)), zoomSel, btn('+', 'Zoom in', () => stepZoom(1))),
      h('div', { class: 'st-grp' }, btn('‹', 'Previous page', () => goPage(curIdx - 1)), pageNo, btn('›', 'Next page', () => goPage(curIdx + 1))),
      h('div', { class: 'st-grp st-right' }, thumbsBtn, fsBtn, openBtn),
      h('div', { class: 'st-grp st-out' }, previewBtn, downloadBtn));

    const toolsBar = h('div', { class: 'st-tools', role: 'toolbar', 'aria-label': 'Editing tools' });
    const TOOLDEFS = [
      ['select', 'Select', 'Select, move and resize objects (V)'],
      ['edittext', 'Edit text', 'Click existing text to change it (E)'],
      ['addtext', 'Add text', 'Click on the page to add new text (T)'],
      ['link', 'Links', 'Drag to add a link, or click text / an existing link'],
      ['forms', 'Forms', 'Add form fields', [['f-text', 'Text field'], ['f-multiline', 'Multiline text field'], ['f-checkbox', 'Checkbox'], ['f-radio', 'Radio button'], ['f-dropdown', 'Dropdown']]],
      ['image', 'Images', 'Insert an image (PNG, JPEG, WebP, GIF)'],
      ['sign', 'Sign', 'Draw, type or upload a signature'],
      ['whiteout', 'Whiteout', 'Cover an area with white (visual only, not redaction)'],
      ['annotate', 'Annotate', 'Comments and markup', [['highlight', 'Highlight'], ['underline', 'Underline'], ['strike', 'Strikethrough'], ['note', 'Comment (sticky note)']]],
      ['shapes', 'Shapes', 'Rectangles, ellipses, lines and arrows', [['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['line', 'Line'], ['arrow', 'Arrow']]],
      ['draw', 'Draw', 'Freehand drawing'],
    ];
    const toolBtns = {};
    let openMenu = null;
    const closeMenus = () => { if (openMenu) { openMenu.hidden = true; openMenu.previousSibling.setAttribute('aria-expanded', 'false'); openMenu = null; } };
    for (const [k, label, title, menu] of TOOLDEFS) {
      const b = h('button', { type: 'button', class: 'st-tool', title, 'aria-label': title }, icon(ICON[k]), h('span', {}, label), menu ? h('span', { class: 'caret' }, '▾') : null);
      toolBtns[k] = b;
      if (!menu) {
        b.addEventListener('click', () => {
          closeMenus();
          if (k === 'image') { imgInput.click(); return; }
          if (k === 'sign') { openSignature(); return; }
          setTool(k);
        });
        toolsBar.append(b);
        continue;
      }
      b.setAttribute('aria-haspopup', 'menu');
      b.setAttribute('aria-expanded', 'false');
      const m = h('div', { class: 'st-menu', role: 'menu', hidden: true }, menu.map(([t, l]) => h('button', { type: 'button', role: 'menuitemradio', 'data-t': t, onclick: () => { closeMenus(); setTool(t); } }, l)));
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const was = openMenu === m;
        closeMenus();
        if (!was) { m.hidden = false; b.setAttribute('aria-expanded', 'true'); openMenu = m; }
      });
      toolsBar.append(h('div', { class: 'st-menu-wrap' }, b, m));
    }
    const onDocClick = (e) => { if (openMenu && !e.target.closest('.st-menu-wrap')) closeMenus(); };
    document.addEventListener('click', onDocClick);

    const thumbs = h('nav', { class: 'st-thumbs', 'aria-label': 'Pages' });
    const view = h('div', { class: 'st-view', tabindex: '-1' });
    const column = h('div', { class: 'st-pages' });
    view.append(column);
    root.append(top, toolsBar, h('div', { class: 'st-body' }, thumbs, view), imgInput);
    ctx.stage.classList.add('studio-stage');
    ctx.stage.append(root);
    const work = ctx.stage.closest('.work');
    if (work) work.classList.add('studio-work');
    ctx.onCleanup(() => { ctx.stage.classList.remove('studio-stage'); if (work) work.classList.remove('studio-work'); });

    // ---------------- tools ----------------
    let tool = 'select';
    const MENU_OF = { 'f-text': 'forms', 'f-multiline': 'forms', 'f-checkbox': 'forms', 'f-radio': 'forms', 'f-dropdown': 'forms', highlight: 'annotate', underline: 'annotate', strike: 'annotate', note: 'annotate', rect: 'shapes', ellipse: 'shapes', line: 'shapes', arrow: 'shapes' };
    function setTool(t) {
      tool = t;
      root.className = root.className.replace(/\bt-\S+/g, '').trim() + ' t-' + t;
      const group = MENU_OF[t] || t;
      Object.entries(toolBtns).forEach(([k, b]) => { b.classList.toggle('on', k === group); b.setAttribute('aria-pressed', String(k === group)); });
      root.querySelectorAll('.st-menu [data-t]').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.t === t)));
      if (t === 'edittext') pages.forEach((e) => { if (e.src != null) ensureLines(e); });
      if (t !== 'select' && t !== 'edittext') { /* keep selection, panel shows tool hints */ }
      renderPanel();
    }

    // ---------------- zoom & layout ----------------
    let z = 1, zoomMode = 'width';
    const slots = new Map(); // entry id -> slot
    const dims = (e) => { const v = vpOf(e); return e.rot % 180 ? [v.height, v.width] : [v.width, v.height]; };
    function fitZoom(mode) {
      const padX = view.clientWidth < 600 ? 20 : 48;
      const W = Math.max(200, view.clientWidth - padX), H = Math.max(200, view.clientHeight - 40);
      const e = pages[curIdx] || pages[0];
      const [w, hh] = dims(e);
      const zw = W / w;
      return Math.max(0.2, Math.min(4, mode === 'page' ? Math.min(zw, H / hh) : zw));
    }
    function setZoom(v) {
      const keepIdx = curIdx;
      if (v === 'width' || v === 'page') { zoomMode = v; z = fitZoom(v); } else { zoomMode = 'num'; z = Math.max(0.2, Math.min(4, +v)); }
      const pct = Math.round(z * 100) + '%';
      [...zoomSel.options].forEach((o) => { if (o.value === 'width') o.textContent = zoomMode === 'width' ? `Fit width (${pct})` : 'Fit width'; if (o.value === 'page') o.textContent = zoomMode === 'page' ? `Fit page (${pct})` : 'Fit page'; });
      if (zoomMode === 'num') {
        let o = [...zoomSel.options].find((x) => +x.value === z);
        if (!o) { o = [...zoomSel.options].find((x) => x.dataset.custom) || h('option', { 'data-custom': '1' }); o.value = String(z); o.textContent = pct; if (!o.parentNode) zoomSel.append(o); }
        zoomSel.value = o.value;
      } else zoomSel.value = zoomMode;
      layout();
      renderAllObjects();
      goPage(keepIdx, true);
    }
    zoomSel.addEventListener('change', () => setZoom(zoomSel.value));
    const STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
    function stepZoom(d) {
      const next = d > 0 ? STEPS.find((s) => s > z + 0.01) : [...STEPS].reverse().find((s) => s < z - 0.01);
      if (next) setZoom(String(next));
    }

    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) { const s = [...slots.values()].find((x) => x.slot === en.target); if (s) paintBg(s); }
    }, { root: view, rootMargin: '500px' });

    function makeSlot(e) {
      const canvasBox = h('div', { class: 'st-bg' });
      const tl = h('div', { class: 'st-tl' });
      const ff = h('div', { class: 'st-ff' });
      const layer = h('div', { class: 'st-objs' });
      const hits = h('div', { class: 'st-hits' });
      const pg = h('div', { class: 'st-pg' }, canvasBox, tl, ff, layer, hits);
      const label = h('div', { class: 'st-label' });
      const slot = h('div', { class: 'st-slot', role: 'group' }, pg);
      const s = { id: e.id, slot, pg, canvasBox, tl, ff, layer, hits, label, renderedZ: 0, linesFor: null };
      pg.addEventListener('pointerdown', (ev) => onPageDown(ev, s));
      pg.addEventListener('click', (ev) => onPageTap(ev, s));
      pg.addEventListener('dblclick', (ev) => onPageDbl(ev, s));
      io.observe(slot);
      return s;
    }

    function layout() {
      const ids = new Set(pages.map((p) => p.id));
      for (const [id, s] of slots) if (!ids.has(id)) { io.unobserve(s.slot); s.slot.remove(); s.label.remove(); slots.delete(id); }
      pages.forEach((e, i) => {
        let s = slots.get(e.id);
        if (!s) { s = makeSlot(e); slots.set(e.id, s); }
        const v = vpOf(e);
        const W = v.width * z, H = v.height * z;
        const [sw, sh] = e.rot % 180 ? [H, W] : [W, H];
        Object.assign(s.slot.style, { width: sw + 'px', height: sh + 'px' });
        Object.assign(s.pg.style, { width: W + 'px', height: H + 'px', left: (sw - W) / 2 + 'px', top: (sh - H) / 2 + 'px', transform: e.rot ? `rotate(${e.rot}deg)` : '' });
        s.slot.setAttribute('aria-label', `Page ${i + 1}`);
        s.label.textContent = `Page ${i + 1} of ${pages.length}`;
        column.append(s.slot, s.label);
        if (s.renderedZ !== z) { s.stale = true; }
        renderFieldOverlays(s, e);
        if (s.linesFor) renderLineBoxes(s, e, s.linesFor);
      });
      requestAnimationFrame(() => { for (const s of slots.values()) { const r = s.slot.getBoundingClientRect(), vr = view.getBoundingClientRect(); if (r.bottom > vr.top - 500 && r.top < vr.bottom + 500) paintBg(s); } });
      pageNo.textContent = `${Math.min(curIdx + 1, pages.length)} / ${pages.length}`;
    }

    async function paintBg(s) {
      const e = entryById(s.id);
      if (!e || s.renderedZ === z || s.painting === z) return;
      const zz = z;
      s.painting = zz;
      if (e.src == null) { s.canvasBox.replaceChildren(); s.renderedZ = zz; s.painting = 0; return; }
      try {
        const page = await doc.getPage(e.src + 1);
        const c = await renderPageToCanvas(page, zz * Math.min(2, window.devicePixelRatio || 1));
        if (zz !== z) { s.painting = 0; return; }
        s.canvasBox.replaceChildren(c);
        s.renderedZ = zz;
        ensureLines(e);
      } catch (err) { console.warn(err); } finally { if (s.painting === zz) s.painting = 0; }
    }

    async function ensureLines(e) {
      if (e.src == null) return;
      const an = await analyze(e.src);
      const s = slots.get(e.id);
      if (!s) return;
      s.linesFor = an;
      renderLineBoxes(s, e, an);
    }
    function renderLineBoxes(s, e, an) {
      s.tl.replaceChildren(...an.lines.map((L, li) => h('div', {
        class: 'st-line' + (L.editable ? '' : ' no'), 'data-li': li, title: L.editable ? 'Click to edit this text' : REASONS[L.reason],
        style: { left: L.x0 * z - 2 + 'px', top: L.top * z - 1 + 'px', width: L.w * z + 4 + 'px', height: L.h * z + 2 + 'px' },
      })));
    }

    function renderFieldOverlays(s, e) {
      s.ff.replaceChildren();
      if (e.src == null) return;
      for (const d of fieldDefs.filter((x) => x.src === e.src)) {
        const st = { left: d.box.x * z + 'px', top: d.box.y * z + 'px', width: d.box.w * z + 'px', height: d.box.h * z + 'px', fontSize: Math.max(8, Math.min(d.box.h * 0.62, 14) * z) + 'px' };
        let el;
        const set = (v) => { fieldValues[d.name] = v; commit('field:' + d.name); syncFieldInputs(d.name); };
        if (d.kind === 'text') {
          el = d.multiline ? h('textarea', { class: 'st-field', style: st }) : h('input', { class: 'st-field', type: 'text', style: st });
          el.value = fieldValues[d.name] || '';
          el.addEventListener('input', () => set(el.value));
        } else if (d.kind === 'checkbox') {
          el = h('input', { class: 'st-field chk', type: 'checkbox', style: st, checked: !!fieldValues[d.name] });
          el.addEventListener('change', () => set(el.checked));
        } else if (d.kind === 'radio') {
          el = h('input', { class: 'st-field chk', type: 'radio', name: 'rf-' + d.name, style: st, checked: fieldValues[d.name] === d.on });
          el.addEventListener('change', () => { if (el.checked) set(d.on); });
        } else {
          el = h('select', { class: 'st-field', style: st }, h('option', { value: '' }, ''), (d.options || []).map((o) => h('option', { value: o }, o)));
          el.value = fieldValues[d.name] || '';
          el.addEventListener('change', () => set(el.value));
        }
        el.dataset.name = d.name;
        if (d.on != null) el.dataset.on = d.on;
        el.title = d.name;
        if (d.readOnly) el.disabled = true;
        el.addEventListener('pointerdown', (ev) => ev.stopPropagation());
        s.ff.append(el);
      }
    }
    function syncFieldInputs(name) {
      root.querySelectorAll('.st-field').forEach((el) => {
        if (el.dataset.name !== name || el === document.activeElement) return;
        if (el.type === 'checkbox') el.checked = !!fieldValues[name];
        else if (el.type === 'radio') el.checked = fieldValues[name] === el.dataset.on;
        else el.value = fieldValues[name] || '';
      });
    }

    // ---------------- current page ----------------
    let curIdx = 0;
    function goPage(i, instant) {
      if (!pages.length) return;
      i = Math.max(0, Math.min(pages.length - 1, i));
      const s = slots.get(pages[i].id);
      if (s) view.scrollTo({ top: s.slot.offsetTop - 16, left: Math.max(0, s.slot.offsetLeft + s.slot.offsetWidth / 2 - view.clientWidth / 2), behavior: instant ? 'auto' : 'smooth' });
      setCur(i);
    }
    function setCur(i) {
      if (i === curIdx && pageNo.textContent.startsWith(String(i + 1) + ' ')) return;
      curIdx = i;
      pageNo.textContent = `${i + 1} / ${pages.length}`;
      thumbs.querySelectorAll('.st-thumb').forEach((t, k) => t.classList.toggle('on', k === i));
      const t = thumbs.querySelectorAll('.st-thumb')[i];
      if (t && t.scrollIntoView && !root.classList.contains('no-thumbs')) t.scrollIntoView({ block: 'nearest' });
      if (!selection.size) updatePageSection();
    }
    view.addEventListener('scroll', debounce(() => {
      const mid = view.getBoundingClientRect().top + view.clientHeight / 2;
      let best = 0, bd = Infinity;
      pages.forEach((e, i) => { const s = slots.get(e.id); if (!s) return; const r = s.slot.getBoundingClientRect(); const d = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid)); if (d < bd) { bd = d; best = i; } });
      setCur(best);
    }, 60));

    // ---------------- thumbnails & page operations ----------------
    const thumbCache = new Map();
    const thumbIO = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        thumbIO.unobserve(en.target);
        const id = en.target.dataset.id;
        const e = entryById(id);
        if (!e || e.src == null || thumbCache.has(e.src)) continue;
        const p = (async () => { const page = await doc.getPage(e.src + 1); return renderPageToCanvas(page, 96 / baseVp[e.src].width * 1.5); })();
        thumbCache.set(e.src, p);
        p.then(() => renderThumbs()).catch(() => {});
      }
    }, { root: thumbs, rootMargin: '300px' });
    async function thumbImage(e) {
      if (e.src == null) return null;
      const p = thumbCache.get(e.src);
      if (!p) return null;
      try { return await p; } catch { return null; }
    }
    function renderThumbs() {
      const items = pages.map((e, i) => {
        const [w, hh] = dims(e);
        const k = 96 / Math.max(w, hh * 0.78);
        const v = vpOf(e);
        const inner = h('div', { class: 'tb-in', style: { width: v.width * k + 'px', height: v.height * k + 'px', transform: e.rot ? `rotate(${e.rot}deg)` : '' } });
        const box = h('div', { class: 'tb-box', style: { width: w * k + 'px', height: hh * k + 'px' } }, inner);
        thumbImage(e).then((c) => { if (c) { const img = h('img', { alt: '', src: c.toDataURL ? c.toDataURL('image/jpeg', 0.7) : '' }); inner.replaceChildren(img); } });
        const card = h('div', { class: 'st-thumb' + (i === curIdx ? ' on' : ''), 'data-id': e.id },
          h('button', { type: 'button', class: 'tb-go', 'aria-label': `Go to page ${i + 1}`, onclick: () => goPage(i) }, box, h('span', {}, String(i + 1))),
          h('div', { class: 'tb-acts' },
            h('button', { type: 'button', title: 'Rotate', 'aria-label': `Rotate page ${i + 1}`, onclick: () => pageOp('rotr', i) }, '⟳'),
            h('button', { type: 'button', title: 'Move up', 'aria-label': `Move page ${i + 1} up`, disabled: i === 0, onclick: () => pageOp('up', i) }, '↑'),
            h('button', { type: 'button', title: 'Move down', 'aria-label': `Move page ${i + 1} down`, disabled: i === pages.length - 1, onclick: () => pageOp('down', i) }, '↓'),
            h('button', { type: 'button', title: 'Insert a blank page after', 'aria-label': `Insert a blank page after page ${i + 1}`, onclick: () => pageOp('blank', i) }, '+'),
            h('button', { type: 'button', title: 'Delete page', 'aria-label': `Delete page ${i + 1}`, disabled: pages.length < 2, onclick: () => pageOp('del', i) }, '✕')));
        if (!thumbCache.has(e.src) && e.src != null) thumbIO.observe(card);
        return card;
      });
      thumbs.replaceChildren(...items);
    }
    function pageOp(op, i) {
      const e = pages[i];
      if (!e) return;
      if (op === 'rotr') e.rot = (e.rot + 90) % 360;
      else if (op === 'rotl') e.rot = (e.rot + 270) % 360;
      else if (op === 'up' && i > 0) { [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]]; i--; }
      else if (op === 'down' && i < pages.length - 1) { [pages[i + 1], pages[i]] = [pages[i], pages[i + 1]]; i++; }
      else if (op === 'blank') {
        const v = vpOf(e);
        const [w, hh] = e.rot % 180 ? [v.height, v.width] : [v.width, v.height];
        pages.splice(i + 1, 0, { id: 'b' + uid++, src: null, rot: 0, w, h: hh });
        i++;
      } else if (op === 'del') {
        if (pages.length < 2) { ctx.toast('A PDF needs at least one page.'); return; }
        pages.splice(i, 1);
        objs = objs.filter((o) => o.pid !== e.id);
        selection.clear();
        i = Math.min(i, pages.length - 1);
      } else return;
      commit();
      layout();
      renderAllObjects();
      renderThumbs();
      curIdx = -1;
      goPage(i, true);
      renderPanel();
    }

    // ---------------- objects ----------------
    const els = new Map();
    const selection = new Set();
    const selected = () => objs.filter((o) => selection.has(o.id));
    const famOf = (o) => (o.type === 'textedit' && o.font === 'original' ? o.L.family : o.font);
    const boldOf = (o) => (o.type === 'textedit' && o.font === 'original' ? o.L.bold : !!o.bold);
    const italicOf = (o) => (o.type === 'textedit' && o.font === 'original' ? o.L.italic : !!o.italic);

    function bbox(o) {
      if (o.type === 'line' || o.type === 'arrow') return { x: Math.min(o.x1, o.x2), y: Math.min(o.y1, o.y2), w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) };
      if (o.type === 'draw') { const xs = o.pts.map((p) => p[0]), ys = o.pts.map((p) => p[1]); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(1, Math.max(...xs) - x), h: Math.max(1, Math.max(...ys) - y) }; }
      if (o.rects) { const x = Math.min(...o.rects.map((r) => r.x)), y = Math.min(...o.rects.map((r) => r.y)); return { x, y, w: Math.max(...o.rects.map((r) => r.x + r.w)) - x, h: Math.max(...o.rects.map((r) => r.y + r.h)) - y }; }
      if (o.type === 'note') return { x: o.x, y: o.y, w: 22, h: 22 };
      return { x: o.x, y: o.y, w: o.w || 0, h: o.h || 0 };
    }
    function moveBy(o, dx, dy) {
      if (o.type === 'textedit') return;
      if (o.type === 'line' || o.type === 'arrow') { o.x1 += dx; o.y1 += dy; o.x2 += dx; o.y2 += dy; return; }
      if (o.pts) { o.pts = o.pts.map(([x, y]) => [x + dx, y + dy]); return; }
      if (o.rects) { o.rects = o.rects.map((r) => ({ ...r, x: r.x + dx, y: r.y + dy })); return; }
      o.x += dx; o.y += dy;
    }

    function addObj(o, opts = {}) {
      o.id = o.id || nid();
      objs.push(o);
      createEl(o);
      if (opts.select !== false) selectOnly(o);
      if (opts.commit !== false) commit();
      return o;
    }
    function removeObjs(list) {
      if (!list.length) return;
      const ids = new Set(list.map((o) => o.id));
      objs = objs.filter((o) => !ids.has(o.id));
      ids.forEach((id) => { const el = els.get(id); if (el) el.remove(); els.delete(id); selection.delete(id); });
      commit();
      renderPanel();
    }
    function renderAllObjects() {
      for (const el of els.values()) el.remove();
      els.clear();
      for (const o of objs) createEl(o);
    }
    function createEl(o) {
      const s = slots.get(o.pid);
      if (!s) return;
      const el = h('div', { class: 'so so-' + o.type, 'data-id': o.id });
      els.set(o.id, el);
      s.layer.append(el);
      paint(o);
    }
    function handles(o) {
      if (o.type === 'textedit' || o.type === 'note' || o.rects) return [];
      if (o.type === 'line' || o.type === 'arrow') return ['p1', 'p2'];
      if (o.type === 'image' || o.type === 'signature') return ['se', 'rot'];
      return ['se'];
    }
    function paint(o) {
      const el = els.get(o.id);
      if (!el) return;
      const sel = selection.has(o.id);
      el.className = 'so so-' + o.type + (sel ? ' sel' : '') + (o.orig ? ' orig' : '');
      const keep = el.querySelector('.tx');
      const editing = keep && keep.isContentEditable;
      if (!editing) el.replaceChildren();
      el.style.cssText = '';
      const Z = z;
      const box = (x, y, w, hh) => Object.assign(el.style, { left: x * Z + 'px', top: y * Z + 'px', width: w * Z + 'px', height: hh * Z + 'px' });
      if (o.type === 'text' || o.type === 'textedit') {
        const fam = famOf(o);
        const tx = keep || h('div', { class: 'tx', spellcheck: 'false' });
        if (!tx.parentNode) el.append(tx);
        if (!editing) tx.textContent = o.text;
        Object.assign(tx.style, { font: `${italicOf(o) ? 'italic ' : ''}${boldOf(o) ? 700 : 400} ${o.size * Z}px/1.2 ${CSSF[fam]}`, color: o.color, textAlign: o.align || 'left', opacity: o.opacity ?? 1 });
        if (o.type === 'textedit') {
          const L = o.L;
          o.x = L.x0; o.y = L.base - BASE[fam] * o.size;
          Object.assign(el.style, { left: (L.x0 * Z - 2) + 'px', top: o.y * Z + 'px', minWidth: (L.w * Z + 4) + 'px', minHeight: Math.max(L.h, o.size * 1.2) * Z + 'px' });
          Object.assign(tx.style, { padding: '0 2px', minWidth: (L.w * Z) + 'px' });
          if (!o.text) el.classList.add('empty');
        } else Object.assign(el.style, { left: o.x * Z + 'px', top: o.y * Z + 'px' });
        o.w = tx.offsetWidth / Z; o.h = tx.offsetHeight / Z;
        if (editing) return;
      } else if (o.type === 'image' || o.type === 'signature') {
        box(o.x, o.y, o.w, o.h);
        el.style.transform = o.rot ? `rotate(${o.rot}deg)` : '';
        el.append(h('img', { src: o.src, alt: '', draggable: 'false', style: { opacity: o.opacity ?? 1 } }));
      } else if (o.type === 'whiteout') {
        box(o.x, o.y, o.w, o.h);
      } else if (o.type === 'rect' || o.type === 'ellipse') {
        box(o.x, o.y, o.w, o.h);
        Object.assign(el.style, { border: `${Math.max(0, o.width) * Z}px solid ${o.width ? o.stroke : 'transparent'}`, background: o.fill || 'transparent', borderRadius: o.type === 'ellipse' ? '50%' : '0', opacity: o.opacity ?? 1 });
      } else if (o.type === 'line' || o.type === 'arrow' || o.type === 'draw') {
        const b = bbox(o);
        const pad = (o.width || 2) * 3 + 8;
        Object.assign(el.style, { left: (b.x * Z - pad) + 'px', top: (b.y * Z - pad) + 'px', width: (b.w * Z + pad * 2) + 'px', height: (b.h * Z + pad * 2) + 'px', opacity: o.opacity ?? 1 });
        const P = (x, y) => `${f4((x - b.x) * Z + pad)},${f4((y - b.y) * Z + pad)}`;
        let inner;
        if (o.type === 'draw') { const pts = o.pts.map(([x, y]) => P(x, y)).join(' '); inner = `<polyline points="${pts}" fill="none" stroke="transparent" stroke-width="${Math.max(12, o.width * Z + 8)}"/><polyline points="${pts}" fill="none" stroke="${o.stroke}" stroke-width="${o.width * Z}" stroke-linecap="round" stroke-linejoin="round"/>`; }
        else {
          const [ax, ay] = P(o.x1, o.y1).split(','), [bx, by] = P(o.x2, o.y2).split(',');
          inner = `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="transparent" stroke-width="${Math.max(12, o.width * Z + 8)}"/><line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${o.stroke}" stroke-width="${o.width * Z}" stroke-linecap="round"/>`;
          if (o.type === 'arrow') inner += `<polygon points="${arrowHead(o).map(([x, y]) => P(x, y)).join(' ')}" fill="${o.stroke}"/>`;
        }
        el.insertAdjacentHTML('afterbegin', `<svg width="100%" height="100%">${inner}</svg>`);
        // endpoint handle positions (relative)
        el._p1 = [(o.x1 - b.x) * Z + pad, (o.y1 - b.y) * Z + pad];
        el._p2 = [(o.x2 - b.x) * Z + pad, (o.y2 - b.y) * Z + pad];
      } else if (o.type === 'link') {
        box(o.x, o.y, o.w, o.h);
        el.append(h('span', { class: 'lk' }, o.url || 'Set link address…'));
      } else if (o.rects) {
        const b = bbox(o);
        box(b.x, b.y, b.w, b.h);
        for (const r of o.rects) {
          el.append(h('i', { class: 'mk', style: { left: (r.x - b.x) * Z + 'px', top: (r.y - b.y) * Z + 'px', width: r.w * Z + 'px', height: r.h * Z + 'px', '--mc': o.color } }));
        }
      } else if (o.type === 'note') {
        box(o.x, o.y, 22, 22);
        Object.assign(el.style, { width: '22px', height: '22px', '--mc': o.color });
        el.append(h('span', { class: 'nt', html: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 3h18v14H9l-6 4z" fill="currentColor" stroke="#333" stroke-width="1.2"/><path d="M7 8h10M7 12h7" stroke="#333" stroke-width="1.4"/></svg>' }));
        if (o.text) el.title = o.text;
      } else if (o.type === 'field') {
        box(o.x, o.y, o.w, o.h);
        const lbl = { text: 'Text field', multiline: 'Multiline text', checkbox: '☐', radio: '◯', dropdown: (o.options && o.options[0]) || 'Dropdown ▾' }[o.kind];
        el.append(h('span', { class: 'fl' }, lbl));
        el.title = o.name;
      }
      if (sel && selection.size === 1) {
        for (const hk of handles(o)) {
          const hd = h('span', { class: 'hd hd-' + hk, 'data-h': hk });
          if (hk === 'p1' || hk === 'p2') Object.assign(hd.style, { left: el['_' + hk][0] - 7 + 'px', top: el['_' + hk][1] - 7 + 'px' });
          el.append(hd);
        }
      }
    }
    function arrowHead(o) {
      const L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1) || 1;
      const ux = (o.x2 - o.x1) / L, uy = (o.y2 - o.y1) / L;
      const s = Math.max(8, o.width * 4);
      const bx = o.x2 - ux * s, by = o.y2 - uy * s;
      return [[o.x2, o.y2], [bx - uy * s * 0.5, by + ux * s * 0.5], [bx + uy * s * 0.5, by - ux * s * 0.5]];
    }

    function selectOnly(o) {
      const prev = [...selection];
      selection.clear();
      if (o) selection.add(o.id);
      prev.forEach((id) => { const x = objs.find((q) => q.id === id); if (x) paint(x); });
      if (o) paint(o);
      renderPanel();
    }
    function toggleSel(o) {
      if (selection.has(o.id)) selection.delete(o.id); else selection.add(o.id);
      objs.forEach((x) => paint(x));
      renderPanel();
    }

    // ---------------- inline text editing ----------------
    let editingId = null;
    // Phones and tablets: typing into a few-pixel box on a zoomed-out page doesn't work, and iOS zooms
    // the whole page in when a small field gets focus. Edit in a full-width box instead.
    const touchUI = () => window.matchMedia('(pointer: coarse)').matches;
    let sheet = null;
    function closeTextSheet() {
      if (!sheet) return;
      const sh = sheet;
      sheet = null;
      if (window.visualViewport) window.visualViewport.removeEventListener('resize', sh.place), window.visualViewport.removeEventListener('scroll', sh.place);
      sh.el.remove();
    }
    function openTextSheet(o) {
      closeTextSheet();
      const isNew = o.type === 'text' && o.text === 'Type here';
      const title = o.type === 'textedit' ? 'Edit text' : isNew ? 'Add text' : 'Edit text';
      const ta = h('textarea', { class: 'ts-input', rows: o.type === 'textedit' ? 2 : 3, placeholder: o.type === 'textedit' ? 'Text for this line' : 'Type your text', autocapitalize: 'sentences', 'aria-label': title });
      ta.value = isNew ? '' : o.text;
      const finish = (save) => {
        if (!sheet) return;
        closeTextSheet();
        if (!objs.includes(o)) return;
        const v = save ? ta.value.replace(/\r/g, '') : o.text;
        if (o.type === 'text' && (!v.trim() || (!save && isNew))) { removeObjs([o]); renderPanel(); return; }
        if (v !== o.text) {
          o.text = v;
          paint(o);
          const el = els.get(o.id);
          if (el) el.classList.toggle('empty', !o.text);
          updateTextNotes(o);
          commit('type:' + o.id);
        }
        selectOnly(o);
        renderPanel();
      };
      const cancel = h('button', { type: 'button', class: 'btn ghost', onclick: () => finish(false) }, 'Cancel');
      const done = h('button', { type: 'button', class: 'btn primary', onclick: () => finish(true) }, 'Done');
      ta.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); finish(false); } ev.stopPropagation(); });
      const el = h('div', { class: 'ts-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'ts-card' },
          h('div', { class: 'ts-head' }, h('b', {}, title), o.type === 'textedit' ? h('span', { class: 'ts-sub' }, 'Page ' + (pages.findIndex((x) => x.id === o.pid) + 1)) : null),
          ta,
          h('div', { class: 'ts-foot' }, cancel, done)));
      // Keep the box in view above the keyboard while iOS scrolls the visual viewport.
      const place = () => { const vv = window.visualViewport; el.style.top = (vv ? vv.offsetTop : 0) + 'px'; };
      sheet = { el, place, o };
      document.body.append(el);
      place();
      if (window.visualViewport) { window.visualViewport.addEventListener('resize', place); window.visualViewport.addEventListener('scroll', place); }
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
    ctx.onCleanup(closeTextSheet);

    function startEditing(o, caretAtEnd) {
      if (touchUI()) { selectOnly(o); openTextSheet(o); return; }
      const el = els.get(o.id);
      if (!el) return;
      const tx = el.querySelector('.tx');
      if (!tx) return;
      if (editingId && editingId !== o.id) stopEditing();
      editingId = o.id;
      try { tx.contentEditable = 'plaintext-only'; } catch { tx.contentEditable = 'true'; }
      if (tx.contentEditable !== 'plaintext-only') tx.contentEditable = 'true';
      tx.focus();
      const r = document.createRange();
      r.selectNodeContents(tx);
      if (caretAtEnd) r.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      tx.oninput = () => {
        o.text = tx.innerText.replace(/\n$/, '');
        o.w = tx.offsetWidth / z; o.h = tx.offsetHeight / z;
        el.classList.toggle('empty', !o.text);
        const ta = panelBody.querySelector('textarea[data-bind="text"]');
        if (ta && ta !== document.activeElement) ta.value = o.text;
        updateTextNotes(o);
        commit('type:' + o.id);
      };
      tx.onkeydown = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); stopEditing(); } ev.stopPropagation(); };
      tx.onblur = () => setTimeout(() => { if (editingId === o.id && document.activeElement !== tx) stopEditing(); }, 0);
    }
    function stopEditing() {
      if (!editingId) return;
      const id = editingId;
      editingId = null;
      const o = objs.find((x) => x.id === id);
      const el = els.get(id);
      const tx = el && el.querySelector('.tx');
      if (tx) { tx.contentEditable = 'false'; tx.oninput = tx.onkeydown = tx.onblur = null; }
      if (!o) return;
      if (o.type === 'text' && !o.text.trim()) { removeObjs([o]); return; }
      paint(o);
    }

    // ---------------- pointer handling ----------------
    function localPt(s, ev) {
      const e = entryById(s.id);
      const r = s.slot.getBoundingClientRect();
      const v = vpOf(e);
      const W = v.width * z, H = v.height * z;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const vx = ev.clientX - cx, vy = ev.clientY - cy;
      const a = (e.rot * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
      const lx = c * vx + sn * vy + W / 2, ly = -sn * vx + c * vy + H / 2;
      return { x: lx / z, y: ly / z };
    }
    function drag(s, ev, onMove, onUp) {
      const p0 = localPt(s, ev);
      let moved = false;
      const target = s.pg;
      try { target.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
      const mv = (e2) => { const p = localPt(s, e2); if (Math.hypot(e2.clientX - ev.clientX, e2.clientY - ev.clientY) > 3) moved = true; onMove && onMove(p0, p, moved, e2); };
      const up = (e2) => { target.removeEventListener('pointermove', mv); target.removeEventListener('pointerup', up); target.removeEventListener('pointercancel', up); onUp && onUp(p0, localPt(s, e2), moved, e2); };
      target.addEventListener('pointermove', mv);
      target.addEventListener('pointerup', up);
      target.addEventListener('pointercancel', up);
    }
    const lineAt = (s, p) => {
      if (!s.linesFor) return -1;
      let best = -1, area = Infinity;
      s.linesFor.lines.forEach((L, li) => {
        if (p.x >= L.x0 - 2 && p.x <= L.x0 + L.w + 2 && p.y >= L.top - 2 && p.y <= L.top + L.h + 2 && L.w * L.h < area) { area = L.w * L.h; best = li; }
      });
      return best;
    };
    const style = { font: 'Helvetica', size: 14, color: '#111111', bold: false, italic: false, align: 'left', opacity: 1, stroke: '#e0552b', fill: '', width: 2, hl: '#ffd400', ul: '#e23b3b', ink: '#1c2333' };

    function onPageDbl(ev, s) {
      const oel = ev.target.closest('.so');
      if (!oel) return;
      const o = objs.find((x) => x.id === oel.dataset.id);
      if (o && (o.type === 'text' || o.type === 'textedit')) startEditing(o, true);
    }

    // On touch, the page scrolls under the finger in these tools, so they act on a clean tap (click),
    // never on touch-down. A click also lets iOS open the keyboard for the text box.
    const TAP_TOOLS = new Set(['select', 'edittext', 'addtext', 'note']);
    let pendingTap = false, pendingEdit = null;
    function onPageTap(ev, s) {
      if (pendingEdit) { const o = pendingEdit; pendingEdit = null; if (objs.includes(o)) startEditing(o, true); return; }
      if (!pendingTap) return;
      pendingTap = false;
      onPageDown({ button: 0, target: ev.target, clientX: ev.clientX, clientY: ev.clientY, shiftKey: false, pointerType: 'touch', tap: true, preventDefault() {} }, s);
    }
    function onPageDown(ev, s) {
      if (ev.button !== 0) return;
      const t = ev.target;
      if (ev.pointerType === 'touch' && !ev.tap) {
        pendingTap = false; pendingEdit = null;
        const hit = t.closest('.so');
        const ho = hit ? objs.find((x) => x.id === hit.dataset.id) : null;
        if (TAP_TOOLS.has(tool) && (!ho || ho.type === 'textedit') && !t.closest('[data-h]')) { closeMenus(); pendingTap = true; return; }
      }
      if (t.closest('.tx') && t.closest('.tx').isContentEditable) return;
      const e = entryById(s.id);
      closeMenus();
      const hd = t.closest('[data-h]');
      const oel = t.closest('.so');
      const o = oel ? objs.find((x) => x.id === oel.dataset.id) : null;
      if (hd && o) { ev.preventDefault(); startHandle(ev, s, o, hd.dataset.h); return; }
      const grabs = o && (tool === 'select' || (tool === 'link' && o.type === 'link') || (tool === 'edittext' && o.type === 'textedit') || (tool === 'addtext' && o.type === 'text'));
      if (grabs) {
        ev.preventDefault();
        if (ev.shiftKey && tool === 'select') { toggleSel(o); return; }
        if (o.type === 'textedit') { selectOnly(o); startEditing(o); return; }
        const wasOnly = selection.size === 1 && selection.has(o.id);
        if (!selection.has(o.id)) selectOnly(o);
        const moving = selected().filter((x) => x.type !== 'textedit');
        const start = moving.map(cloneObj);
        drag(s, ev, (p0, p, moved) => {
          if (!moved) return;
          moving.forEach((m, k) => { Object.assign(m, cloneObj(start[k])); moveBy(m, p.x - p0.x, p.y - p0.y); paint(m); });
        }, (p0, p, moved) => {
          if (moved) { commit(); renderPanel(); }
          else if (wasOnly && o.type === 'text') { if (ev.pointerType === 'touch') pendingEdit = o; else startEditing(o, true); }
          else if (o.type === 'link' && tool === 'link') focusPanel('url');
        });
        return;
      }
      ev.preventDefault();
      stopEditing();
      const p = localPt(s, ev);
      switch (tool) {
        case 'select': {
          if (ev.shiftKey) return;
          const li = e.src != null ? lineAt(s, p) : -1;
          if (li >= 0) {
            const L = s.linesFor.lines[li];
            if (!L.editable) { ctx.toast(REASONS[L.reason], 'info'); if (selection.size) selectOnly(null); return; }
            openTextEdit(e, s, li);
            return;
          }
          if (selection.size) selectOnly(null);
          return;
        }
        case 'edittext': {
          const li = lineAt(s, p);
          if (li < 0) {
            const an = s.linesFor;
            const msg = e.src == null ? 'This is a new blank page. Use Add text instead.'
              : an && an.lines.length ? (touchUI() ? 'Tap directly on a line of text.' : 'Click directly on a line of text.') + (an.rotated ? ' Only horizontal lines can be edited; text set at an angle or vertically stays as it is.' : '')
                : an && an.rotated ? 'The text on this page runs at an angle or vertically. Only horizontal lines can be edited; use Whiteout and Add text instead.'
                  : 'No editable text found on this page. A scanned page is a picture, so use Whiteout and Add text, or run OCR PDF and then PDF to Word for bigger rewrites.';
            ctx.toast(msg, 'info');
            return;
          }
          openTextEdit(e, s, li);
          return;
        }
        case 'addtext': {
          const fam = style.font;
          const o2 = addObj({ type: 'text', pid: e.id, x: p.x, y: p.y - style.size * 0.6, text: 'Type here', font: fam, size: style.size, color: style.color, bold: style.bold, italic: style.italic, align: style.align, opacity: style.opacity }, { commit: false });
          commit();
          startEditing(o2);
          setTool('select');
          selectOnly(o2);
          return;
        }
        case 'note': {
          const o2 = addObj({ type: 'note', pid: e.id, x: p.x - 4, y: p.y - 4, text: '', color: '#ffd400' });
          setTool('select');
          selectOnly(o2);
          focusPanel('note');
          return;
        }
        case 'draw': {
          const o2 = { type: 'draw', pid: e.id, pts: [[p.x, p.y]], stroke: style.ink, width: Math.max(1, style.width), opacity: style.opacity, id: nid() };
          objs.push(o2); createEl(o2);
          drag(s, ev, (p0, q) => { o2.pts.push([q.x, q.y]); paint(o2); }, () => {
            if (o2.pts.length < 2) { objs = objs.filter((x) => x !== o2); els.get(o2.id)?.remove(); els.delete(o2.id); return; }
            selectOnly(o2); commit();
          });
          return;
        }
        case 'highlight': case 'underline': case 'strike': {
          const col = tool === 'highlight' ? style.hl : style.ul;
          const temp = h('div', { class: 'st-rubber' });
          s.layer.append(temp);
          drag(s, ev, (p0, q, moved) => {
            if (!moved) return;
            const r = norm([p0.x, p0.y, q.x, q.y]);
            Object.assign(temp.style, { left: r.x * z + 'px', top: r.y * z + 'px', width: r.w * z + 'px', height: r.h * z + 'px' });
          }, (p0, q, moved) => {
            temp.remove();
            const rects = markupRects(s, p0, q, moved);
            if (!rects.length) { ctx.toast(moved ? 'Drag across text to mark it.' : 'Click on a line of text, or drag across it.', 'info'); return; }
            addObj({ type: tool, pid: e.id, rects, color: col, opacity: 1 });
          });
          return;
        }
        case 'link': {
          const temp = h('div', { class: 'st-rubber' });
          s.layer.append(temp);
          drag(s, ev, (p0, q, moved) => {
            if (!moved) return;
            const r = norm([p0.x, p0.y, q.x, q.y]);
            Object.assign(temp.style, { left: r.x * z + 'px', top: r.y * z + 'px', width: r.w * z + 'px', height: r.h * z + 'px' });
          }, (p0, q, moved) => {
            temp.remove();
            let r;
            if (moved) { r = norm([p0.x, p0.y, q.x, q.y]); if (r.w < 4 || r.h < 4) r = null; }
            if (!r) {
              const li = lineAt(s, p0);
              if (li >= 0) { const L = s.linesFor.lines[li]; r = { x: L.x0, y: L.top, w: L.w, h: L.h }; } else r = { x: p0.x, y: p0.y - 10, w: 150, h: 20 };
            }
            addObj({ type: 'link', pid: e.id, ...r, url: '' });
            focusPanel('url');
          });
          return;
        }
        default: break;
      }
      // Box-like tools: drag to size, or click for a default size.
      const DEF = { whiteout: [140, 28], rect: [140, 90], ellipse: [120, 90], 'f-text': [170, 22], 'f-multiline': [220, 70], 'f-checkbox': [14, 14], 'f-radio': [14, 14], 'f-dropdown': [150, 22] };
      if (tool === 'line' || tool === 'arrow') {
        const o2 = { id: nid(), type: tool, pid: e.id, x1: p.x, y1: p.y, x2: p.x, y2: p.y, stroke: style.stroke, width: Math.max(0.5, style.width), opacity: style.opacity };
        objs.push(o2); createEl(o2);
        drag(s, ev, (p0, q) => { o2.x2 = q.x; o2.y2 = q.y; paint(o2); }, (p0, q, moved) => {
          if (!moved || Math.hypot(o2.x2 - o2.x1, o2.y2 - o2.y1) < 4) { o2.x2 = o2.x1 + 160; o2.y2 = o2.y1; }
          selectOnly(o2); commit();
        });
        return;
      }
      if (!DEF[tool]) return;
      const [dw, dh] = DEF[tool];
      const fixed = tool === 'f-checkbox' || tool === 'f-radio';
      const base = tool.startsWith('f-')
        ? { type: 'field', kind: tool.slice(2), name: '', options: tool === 'f-dropdown' ? ['Option 1', 'Option 2'] : undefined, group: tool === 'f-radio' ? 'Group1' : undefined, value: tool === 'f-radio' ? '' : undefined }
        : tool === 'whiteout' ? { type: 'whiteout' } : { type: tool, stroke: style.stroke, fill: style.fill, width: style.width, opacity: style.opacity };
      const o2 = { id: nid(), pid: e.id, x: p.x, y: p.y, w: 1, h: 1, ...base };
      if (o2.type === 'field') {
        o2.name = uniqueFieldName(o2.kind === 'radio' ? 'Choice' : o2.kind === 'checkbox' ? 'Checkbox' : o2.kind === 'dropdown' ? 'Dropdown' : 'Text');
        if (o2.kind === 'radio') { o2.group = lastRadioGroup || 'Group1'; o2.value = 'Option ' + (objs.filter((x) => x.kind === 'radio' && x.group === o2.group).length + 1); }
      }
      objs.push(o2); createEl(o2);
      drag(s, ev, (p0, q, moved) => {
        if (!moved || fixed) return;
        const r = norm([p0.x, p0.y, q.x, q.y]);
        Object.assign(o2, { x: r.x, y: r.y, w: r.w, h: r.h });
        paint(o2);
      }, (p0, q, moved) => {
        if (fixed || !moved || o2.w < 4 || o2.h < 4) Object.assign(o2, { x: p0.x - (fixed ? dw / 2 : 0), y: p0.y - (fixed ? dh / 2 : 0), w: dw, h: dh });
        paint(o2);
        selectOnly(o2);
        commit();
        if (o2.type === 'field' && o2.kind === 'radio') lastRadioGroup = o2.group;
      });
    }
    let lastRadioGroup = null;
    function uniqueFieldName(base) {
      const taken = new Set([...Object.keys(fieldValues), ...objs.filter((o) => o.type === 'field').map((o) => o.name)]);
      let k = 1;
      while (taken.has(`${base} ${k}`)) k++;
      return `${base} ${k}`;
    }

    function markupRects(s, p0, p1, moved) {
      if (!s.linesFor) return moved ? [norm([p0.x, p0.y, p1.x, p1.y])].filter((r) => r.w > 3 && r.h > 3) : [];
      const lines = s.linesFor.lines;
      if (!moved) {
        const li = lineAt(s, p0);
        if (li < 0) return [];
        const L = lines[li];
        return [{ x: L.x0, y: L.top, w: L.w, h: L.h }];
      }
      const [a, b] = p0.y <= p1.y ? [p0, p1] : [p1, p0];
      const hit = lines.filter((L) => L.top + L.h >= a.y - 1 && L.top <= b.y + 1 && L.x0 + L.w >= Math.min(p0.x, p1.x) - 2 && L.x0 <= Math.max(p0.x, p1.x) + 2).sort((x, y) => x.top - y.top || x.x0 - y.x0);
      if (!hit.length) { const r = norm([p0.x, p0.y, p1.x, p1.y]); return r.w > 3 && r.h > 3 ? [r] : []; }
      const single = hit.length === 1 || (Math.abs(p0.y - p1.y) < hit[0].h * 0.8);
      return hit.map((L, k) => {
        let x0 = L.x0, x1 = L.x0 + L.w;
        if (single) { x0 = Math.max(x0, Math.min(p0.x, p1.x)); x1 = Math.min(x1, Math.max(p0.x, p1.x)); }
        else { if (k === 0) x0 = Math.max(x0, a.x); if (k === hit.length - 1) x1 = Math.min(x1, b.x); }
        return { x: x0, y: L.top, w: Math.max(2, x1 - x0), h: L.h };
      }).filter((r) => r.w > 1);
    }

    function openTextEdit(e, s, li) {
      const L = s.linesFor.lines[li];
      let o = objs.find((x) => x.type === 'textedit' && x.pid === e.id && x.li === li);
      if (!o) {
        if (!L.editable) { ctx.toast(REASONS[L.reason], 'info'); return; }
        o = addObj({
          type: 'textedit', pid: e.id, src: e.src, li, text: L.str, orig: L.str, font: 'original',
          size: Math.round(L.size * 10) / 10, color: L.color, bold: L.bold, italic: L.italic, align: 'left', opacity: 1,
          L: { x0: L.x0, base: L.base, w: L.w, h: L.h, top: L.top, size: L.size, family: L.family, bold: L.bold, italic: L.italic, fontName: L.fontName, color: L.color, str: L.str, ok: !!(L.info && L.info.ok), spill: !!L.spill },
        }, { commit: false });
        o.origSize = o.size;
      } else selectOnly(o);
      startEditing(o);
    }

    function startHandle(ev, s, o, which) {
      const start = cloneObj(o);
      const cx = o.x + (o.w || 0) / 2, cy = o.y + (o.h || 0) / 2;
      drag(s, ev, (p0, p) => {
        const dx = p.x - p0.x, dy = p.y - p0.y;
        if (which === 'p1') { o.x1 = start.x1 + dx; o.y1 = start.y1 + dy; }
        else if (which === 'p2') { o.x2 = start.x2 + dx; o.y2 = start.y2 + dy; }
        else if (which === 'rot') {
          let a = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
          if (ev.shiftKey || Math.abs(((a % 15) + 15) % 15) < 3) a = Math.round(a / 15) * 15;
          o.rot = ((Math.round(a) % 360) + 360) % 360;
        } else if (o.type === 'text') {
          o.size = Math.max(4, Math.min(300, start.size * (1 + dx / Math.max(20, start.w))));
        } else if (o.type === 'draw') {
          const b = bbox({ ...start, pts: start.pts });
          const kx = Math.max(0.05, (b.w + dx) / b.w), ky = Math.max(0.05, (b.h + dy) / b.h);
          o.pts = start.pts.map(([x, y]) => [b.x + (x - b.x) * kx, b.y + (y - b.y) * ky]);
        } else if (o.type === 'image' || o.type === 'signature') {
          if (o.rot) {
            const d0 = Math.hypot(p0.x - cx, p0.y - cy) || 1, d1 = Math.hypot(p.x - cx, p.y - cy);
            const k = Math.max(0.05, d1 / d0);
            o.w = start.w * k; o.h = start.h * k; o.x = cx - o.w / 2; o.y = cy - o.h / 2;
          } else {
            const k = Math.max(0.05, Math.max((start.w + dx) / start.w, (start.h + dy) / start.h));
            o.w = start.w * k; o.h = start.h * k;
          }
        } else {
          o.w = Math.max(4, start.w + dx); o.h = Math.max(4, start.h + dy);
          if (o.type === 'field' && (o.kind === 'checkbox' || o.kind === 'radio')) { o.h = o.w; }
        }
        paint(o);
      }, (p0, p, moved) => { if (moved) { commit(); renderPanel(); } });
    }

    // ---------------- images & signatures ----------------
    imgInput.addEventListener('change', async () => {
      const f = imgInput.files[0];
      imgInput.value = '';
      if (!f) return;
      try { const im = await imageFileToSrc(f); placeImage('image', im); } catch (err) { ctx.toast(err.message || 'This image could not be read.'); }
    });
    function placeImage(type, im) {
      const e = pages[curIdx] || pages[0];
      const v = vpOf(e);
      const k = Math.min(1, (v.width * (type === 'signature' ? 0.3 : 0.5)) / im.w, (v.height * 0.4) / im.h, type === 'signature' ? 60 / im.h : 1);
      setTool('select');
      addObj({ type, pid: e.id, x: (v.width - im.w * k) / 2, y: (v.height - im.h * k) / 2, w: im.w * k, h: im.h * k, src: im.src, rot: 0, opacity: 1 });
      ctx.toast(type === 'signature' ? 'Signature added. Drag it into place and resize it with the corner handle.' : 'Image added. Drag to move; use the handles to resize or rotate.', 'info');
    }
    async function openSignature() {
      await Promise.all([import('@fontsource/dancing-script/700.css'), import('@fontsource/great-vibes/400.css'), import('@fontsource/caveat/600.css')]).catch(() => {});
      const close = () => { ov.remove(); document.removeEventListener('keydown', esc, true); };
      const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
      const ink = uColor('Ink color', '#1a2a6c');
      const pad = h('canvas', { class: 'sig-pad', width: 600, height: 200 });
      const pc = pad.getContext('2d');
      let drawing = false, last = null, has = false;
      const pt = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * (pad.width / r.width), (e.clientY - r.top) * (pad.height / r.height)]; };
      pad.addEventListener('pointerdown', (e) => { drawing = true; last = pt(e); pad.setPointerCapture(e.pointerId); pc.beginPath(); pc.arc(last[0], last[1], 1.6, 0, Math.PI * 2); pc.fillStyle = ink.get(); pc.fill(); has = true; });
      pad.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pt(e); pc.strokeStyle = ink.get(); pc.lineWidth = 3.2; pc.lineCap = 'round'; pc.lineJoin = 'round'; pc.beginPath(); pc.moveTo(...last); pc.lineTo(...p); pc.stroke(); last = p; });
      pad.addEventListener('pointerup', () => { drawing = false; });
      const nameIn = uText('Your name', '', { placeholder: 'Jane Doe' });
      let fontPick = SIG_FONTS[0][1];
      const fontBtns = SIG_FONTS.map(([label, css]) => h('button', { type: 'button', style: { fontFamily: css }, class: css === fontPick ? 'on' : '', onclick: (e) => { fontPick = css; fontBtns.forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } }, label));
      nameIn.input.addEventListener('input', () => fontBtns.forEach((b, i) => { b.textContent = nameIn.get() || SIG_FONTS[i][0]; }));
      let upCanvas = null;
      const upPrev = h('div', { class: 'sig-up-prev' });
      const upIn = h('input', { type: 'file', accept: 'image/*' });
      upIn.addEventListener('change', async () => {
        const f = upIn.files[0];
        if (!f) return;
        try {
          const img = await fileToImage(f);
          const c = document.createElement('canvas');
          const k = Math.min(1, 1200 / img.naturalWidth);
          c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
          const cx = c.getContext('2d');
          cx.drawImage(img, 0, 0, c.width, c.height);
          const d = cx.getImageData(0, 0, c.width, c.height);
          for (let i = 0; i < d.data.length; i += 4) { const v = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3; if (v > 215) d.data[i + 3] = 0; else if (v > 170) d.data[i + 3] = Math.round(d.data[i + 3] * (215 - v) / 45); }
          cx.putImageData(d, 0, 0);
          upCanvas = c;
          upPrev.replaceChildren(h('img', { src: c.toDataURL(), alt: 'Uploaded signature' }));
        } catch (err) { ctx.toast(err.message); }
      });
      const drawTab = h('div', { class: 'side-opts' }, pad, h('button', { type: 'button', class: 'btn ghost small', onclick: () => { pc.clearRect(0, 0, pad.width, pad.height); has = false; } }, 'Clear'));
      const typeTab = h('div', { class: 'side-opts', hidden: true }, nameIn.el, h('div', { class: 'font-pick' }, fontBtns));
      const upTab = h('div', { class: 'side-opts', hidden: true }, upIn, upPrev, h('small', { class: 'muted' }, 'A white background is made transparent.'));
      let mode = 'draw';
      const tabs = segmented('', [['draw', 'Draw'], ['type', 'Type'], ['upload', 'Upload']], 'draw', (v) => { mode = v; drawTab.hidden = v !== 'draw'; typeTab.hidden = v !== 'type'; upTab.hidden = v !== 'upload'; });
      const use = async () => {
        let c = null;
        if (mode === 'draw') { if (!has) { ctx.toast('Draw your signature first.'); return; } c = pad; }
        else if (mode === 'type') {
          const name = nameIn.get().trim();
          if (!name) { ctx.toast('Type your name first.'); return; }
          await document.fonts.load(`64px ${fontPick}`).catch(() => {});
          c = document.createElement('canvas');
          const cx = c.getContext('2d');
          cx.font = `64px ${fontPick}`;
          c.width = Math.ceil(cx.measureText(name).width) + 40; c.height = 120;
          cx.font = `64px ${fontPick}`; cx.fillStyle = ink.get(); cx.textBaseline = 'middle';
          cx.fillText(name, 20, 62);
        } else { if (!upCanvas) { ctx.toast('Choose an image first.'); return; } c = upCanvas; }
        const tr = trimCanvas(c);
        if (!tr) { ctx.toast('The signature is empty.'); return; }
        close();
        placeImage('signature', { src: tr.toDataURL('image/png'), w: tr.width, h: tr.height });
      };
      const ov = h('div', { class: 'st-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Create your signature', onclick: (e) => { if (e.target === ov) close(); } },
        h('div', { class: 'st-modal-box' },
          h('div', { class: 'st-modal-head' }, h('h2', {}, 'Create your signature'), h('button', { type: 'button', class: 'st-btn', 'aria-label': 'Close', onclick: close }, '✕')),
          tabs.el, ink.el, drawTab, typeTab, upTab,
          h('div', { class: 'st-modal-foot' }, h('button', { type: 'button', class: 'btn ghost', onclick: close }, 'Cancel'), h('button', { type: 'button', class: 'btn primary', onclick: use }, 'Use signature'))));
      document.addEventListener('keydown', esc, true);
      (document.fullscreenElement || document.body).append(ov);
    }

    // ---------------- side panel ----------------
    const panelBody = h('div', { class: 'st-panel' });
    const hint = h('p', { class: 'small muted st-hint' }, 'Make a change to the document first.');
    ctx.opts.append(h('h3', { class: 'st-ph' }, 'Properties'), panelBody, hint);
    // Persistent "nothing selected" content.
    const pageHead = h('h4', {}, 'Page 1');
    const pageSection = h('div', { class: 'st-sec' }, pageHead, h('div', { class: 'st-pagebtns' },
      h('button', { type: 'button', class: 'btn ghost small', onclick: () => pageOp('rotl', curIdx) }, '⟲ Rotate left'),
      h('button', { type: 'button', class: 'btn ghost small', onclick: () => pageOp('rotr', curIdx) }, '⟳ Rotate right'),
      h('button', { type: 'button', class: 'btn ghost small', onclick: () => pageOp('up', curIdx) }, '↑ Move up'),
      h('button', { type: 'button', class: 'btn ghost small', onclick: () => pageOp('down', curIdx) }, '↓ Move down'),
      h('button', { type: 'button', class: 'btn ghost small', onclick: () => pageOp('blank', curIdx) }, '+ Blank page after'),
      h('button', { type: 'button', class: 'btn ghost small danger', onclick: () => pageOp('del', curIdx) }, '✕ Delete page')));
    function updatePageSection() { pageHead.textContent = `Page ${curIdx + 1}`; }
    const findIn = uText('Find', '', { placeholder: 'Word or phrase' });
    const replIn = uText('Replace with', '');
    const caseCb = uCheck('Match case', false);
    const findStatus = h('p', { class: 'small muted', 'aria-live': 'polite' });
    let findState = null;
    const findSection = h('div', { class: 'st-sec' }, h('h4', {}, 'Find & Replace'), findIn.el, replIn.el, caseCb.el,
      h('div', { class: 'row2' },
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => doFind() }, 'Find'),
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => doReplaceAll() }, 'Replace all')),
      findStatus);
    findIn.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doFind(); } });
    findIn.input.addEventListener('input', () => { findState = null; clearHits(); findStatus.textContent = ''; });
    caseCb.input.addEventListener('change', () => { findState = null; });
    const help = note('Click any text on the page to edit it. Click an object to select it, drag to move, use the handles to resize. Shift-click selects several. Delete removes, arrow keys nudge, Ctrl+D duplicates.');
    const TOOL_HINT = {
      edittext: 'Click any line of text on the page to change it. On download, the original characters are removed and your text is drawn in their place. Lines don’t reflow, so keep replacements close to the original length.',
      addtext: 'Click anywhere on the page to place a text box, then type.',
      link: 'Drag over an area, or click a line of text, to add a link. Click an existing link (outlined) to change or delete it.',
      'f-text': 'Click or drag on the page to add a text field.', 'f-multiline': 'Click or drag to add a multiline text field.', 'f-checkbox': 'Click to add a checkbox.', 'f-radio': 'Click to add a radio button. Buttons with the same group name work together.', 'f-dropdown': 'Click or drag to add a dropdown.',
      whiteout: 'Drag over an area to cover it with white. This hides content visually only. To remove sensitive content for good, use Redact PDF.',
      highlight: 'Click a line of text, or drag across text, to highlight it.', underline: 'Click a line of text, or drag across text, to underline it.', strike: 'Click a line of text, or drag across text, to strike it through.', note: 'Click on the page to attach a sticky-note comment.',
      rect: 'Drag to draw a rectangle.', ellipse: 'Drag to draw an ellipse.', line: 'Drag to draw a line.', arrow: 'Drag to draw an arrow.', draw: 'Drag on the page to draw freehand.',
    };

    function clearHits() { for (const s of slots.values()) s.hits.replaceChildren(); }
    function matchCount(str, term, cs) {
      if (!term) return 0;
      const a = cs ? str : str.toLowerCase(), b = cs ? term : term.toLowerCase();
      let n = 0, i = 0;
      while ((i = a.indexOf(b, i)) >= 0) { n++; i += b.length; }
      return n;
    }
    async function collectMatches(term, cs) {
      const res = [];
      for (const e of pages) {
        if (e.src == null) continue;
        const an = await analyze(e.src);
        an.lines.forEach((L, li) => {
          const te = objs.find((o) => o.type === 'textedit' && o.pid === e.id && o.li === li);
          const str = te ? te.text : L.str;
          const n = matchCount(str, term, cs);
          if (n) res.push({ e, li, L, n, te, str });
        });
      }
      return res;
    }
    async function doFind() {
      const term = findIn.get();
      if (!term.trim()) { findStatus.textContent = 'Type something to find.'; return; }
      if (!findState || findState.term !== term) {
        const m = await collectMatches(term, caseCb.get());
        findState = { term, m, k: -1 };
        clearHits();
        for (const x of m) {
          const s = slots.get(x.e.id);
          if (!s) continue;
          const cs = caseCb.get();
          const a = cs ? x.str : x.str.toLowerCase(), b = cs ? term : term.toLowerCase();
          let i = 0;
          while ((i = a.indexOf(b, i)) >= 0) {
            const fx0 = i / Math.max(1, x.str.length), fx1 = (i + b.length) / Math.max(1, x.str.length);
            s.hits.append(h('i', { class: 'hit', style: { left: (x.L.x0 + x.L.w * fx0) * z + 'px', top: x.L.top * z + 'px', width: Math.max(4, x.L.w * (fx1 - fx0)) * z + 'px', height: x.L.h * z + 'px' } }));
            i += b.length;
          }
        }
      }
      const m = findState.m;
      if (!m.length) { findStatus.textContent = 'No matches.'; return; }
      findState.k = (findState.k + 1) % m.length;
      const cur = m[findState.k];
      const total = m.reduce((s, x) => s + x.n, 0);
      const pagesHit = new Set(m.map((x) => x.e.id)).size;
      findStatus.textContent = `${plural(total, 'match', 'matches')} on ${plural(pagesHit, 'page')}. Showing ${findState.k + 1} of ${m.length} lines.`;
      const s = slots.get(cur.e.id);
      if (s) {
        const idx = pages.indexOf(cur.e);
        const r = s.slot.getBoundingClientRect(), vr = view.getBoundingClientRect();
        view.scrollTo({ top: view.scrollTop + (r.top - vr.top) + cur.L.top * z - view.clientHeight / 3, behavior: 'smooth' });
        setCur(idx);
      }
    }
    async function doReplaceAll() {
      const term = findIn.get();
      if (!term) { findStatus.textContent = 'Type something to find.'; return; }
      const rep = replIn.get();
      const cs = caseCb.get();
      const m = await collectMatches(term, cs);
      if (!m.length) { findStatus.textContent = 'No matches.'; return; }
      const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), cs ? 'g' : 'gi');
      let done = 0, skipped = 0;
      const skippedPages = new Set();
      for (const x of m) {
        if (!x.L.editable) { skipped += x.n; skippedPages.add(x.e.id); continue; }
        let o = x.te;
        if (!o) {
          const L = x.L;
          o = { id: nid(), type: 'textedit', pid: x.e.id, src: x.e.src, li: x.li, text: L.str, orig: L.str, font: 'original', size: Math.round(L.size * 10) / 10, color: L.color, bold: L.bold, italic: L.italic, align: 'left', opacity: 1,
            L: { x0: L.x0, base: L.base, w: L.w, h: L.h, top: L.top, size: L.size, family: L.family, bold: L.bold, italic: L.italic, fontName: L.fontName, color: L.color, str: L.str, ok: !!(L.info && L.info.ok), spill: !!L.spill } };
          objs.push(o);
          createEl(o);
        }
        o.text = o.text.replace(re, () => rep);
        paint(o);
        done += x.n;
      }
      findState = null;
      clearHits();
      if (done) commit();
      findStatus.textContent = `Replaced ${plural(done, 'occurrence')}.` + (skipped ? ` ${plural(skipped, 'occurrence')} on ${plural(skippedPages.size, 'page')} couldn’t be edited and ${skipped === 1 ? 'was' : 'were'} skipped.` : '');
      ctx.toast(findStatus.textContent, 'info');
    }

    function focusPanel(what) {
      setTimeout(() => {
        const el = panelBody.querySelector(`[data-bind="${what}"]`);
        if (el) { el.focus(); if (el.select) el.select(); }
      }, 30);
    }
    function bindInput(ctl, key) { ctl.input.dataset.bind = key; return ctl; }

    function updateTextNotes(o) {
      const box = panelBody.querySelector('.st-textnotes');
      if (!box) return;
      box.replaceChildren(...textNotes(o));
    }
    function textNotes(o) {
      const out = [];
      const lines = o.text.split('\n');
      const fam = famOf(o);
      if (o.type === 'textedit' && o.font === 'original') {
        const standard = /^(helvetica|arial|times|courier)([-,]?(bold|italic|oblique|roman|mt|ps|new|newroman)*)*$/i.test((o.L.fontName || '').replace(/[\s-]+/g, '-'));
        if (!o.L.ok && !standard) out.push(note(`The document’s font (${o.L.fontName || 'embedded'}) can’t be reused for new text, so the closest standard font, ${FAMILY_LABEL[fam]}, will be used.`, 'info'));
        else if (o.L.ok) {
          const miss = new Set();
          const L = lineFont(o);
          if (L) for (const l of lines) { const r = encodeWith(L, l); (r.missing || []).forEach((c) => miss.add(c)); }
          if (miss.size) out.push(note(`The document’s font doesn’t include ${[...miss].map((c) => `“${c}”`).join(' ')}, so ${FAMILY_LABEL[fam]} will be used for this line.`, 'info'));
        }
      }
      const bad = new Set();
      const stdUsed = !(o.type === 'textedit' && o.font === 'original' && o.L.ok && lineFont(o) && lines.every((l) => encodeWith(lineFont(o), l).hex !== null));
      if (stdUsed) for (const l of lines) for (const ch of l) if (toWinAnsi(ch) !== ch) bad.add(ch);
      if (bad.size) out.push(note(`${[...bad].slice(0, 12).map((c) => `“${c}”`).join(' ')} can’t be written with ${FAMILY_LABEL[fam]}, so this text will be saved as an image. Remove those characters to keep it as real text.`, 'warn'));
      if (o.type === 'textedit' && o.L.spill) out.push(note('This line is drawn together with nearby text, so the original may be covered with white instead of removed.', 'info'));
      return out;
    }
    const lineFontCache = new Map();
    function lineFont(o) {
      const k = o.src + ':' + o.li;
      if (lineFontCache.has(k)) return lineFontCache.get(k);
      return null;
    }
    async function cacheLineFont(o) {
      const an = await analyze(o.src);
      const L = an.lines[o.li];
      lineFontCache.set(o.src + ':' + o.li, L && L.info && L.info.ok ? L.info : null);
    }

    function renderPanel() {
      const sel = selected();
      panelBody.replaceChildren();
      if (!sel.length) {
        if (TOOL_HINT[tool]) panelBody.append(note(TOOL_HINT[tool]));
        else panelBody.append(help);
        updatePageSection();
        panelBody.append(pageSection, findSection);
        return;
      }
      if (sel.length > 1) {
        panelBody.append(h('p', {}, `${sel.length} objects selected.`), h('div', { class: 'row2' },
          h('button', { type: 'button', class: 'btn ghost small', onclick: () => duplicate() }, 'Duplicate'),
          h('button', { type: 'button', class: 'btn ghost small danger', onclick: () => removeObjs(sel.filter((o) => o.type !== 'textedit')) }, 'Delete')));
        return;
      }
      const o = sel[0];
      const upd = (key) => { paint(o); commit(key + ':' + o.id); };
      const sec = (title, ...kids) => h('div', { class: 'st-sec' }, h('h4', {}, title), ...kids);
      const opacity = () => uRange('Opacity', Math.round((o.opacity ?? 1) * 100), { min: 5, max: 100, fmt: (v) => v + '%', onInput: (v) => { o.opacity = v / 100; upd('op'); } });
      if (o.type === 'text' || o.type === 'textedit') {
        const ta = bindInput(uText('Text', o.text, { multiline: true, rows: 3, onInput: (v) => { o.text = v; paint(o); updateTextNotes(o); commit('type:' + o.id); } }), 'text');
        const fontOpts = o.type === 'textedit' ? [['original', `Original: ${o.L.fontName || FAMILY_LABEL[o.L.family]}`], ['Helvetica', 'Helvetica / Arial'], ['Times', 'Times New Roman'], ['Courier', 'Courier']] : [['Helvetica', 'Helvetica / Arial'], ['Times', 'Times New Roman'], ['Courier', 'Courier']];
        const fontSel = uSelect('Font', fontOpts, o.font, (v) => {
          if (o.type === 'textedit' && v !== 'original' && o.font === 'original') { o.bold = o.L.bold; o.italic = o.L.italic; }
          o.font = v; style.font = v === 'original' ? style.font : v; upd('font'); renderPanel();
        });
        const size = uNumber('Size', Math.round(o.size * 10) / 10, { min: 4, max: 300, step: 0.5, onInput: (v) => { if (v >= 4 && v <= 300) { o.size = v; style.size = v; upd('size'); } } });
        const col = uColor('Colour', o.color, (v) => { o.color = v; style.color = v; upd('color'); });
        const tog = (label, key, on) => h('button', { type: 'button', class: 'st-tog' + (on ? ' on' : ''), 'aria-pressed': String(!!on), title: label, 'aria-label': label, onclick: () => {
          if (o.type === 'textedit' && o.font === 'original' && (key === 'bold' || key === 'italic')) { o.font = o.L.family; o.bold = o.L.bold; o.italic = o.L.italic; }
          if (key === 'bold' || key === 'italic') { o[key] = !o[key]; style[key] = o[key]; } else { o.align = key; style.align = key; }
          upd(key); renderPanel();
        } }, { bold: 'B', italic: 'I', left: '⯇', center: '≡', right: '⯈' }[key]);
        const styleRow = h('div', { class: 'st-togs', role: 'group', 'aria-label': 'Text style' }, tog('Bold', 'bold', boldOf(o)), tog('Italic', 'italic', italicOf(o)), tog('Align left', 'left', (o.align || 'left') === 'left'), tog('Align center', 'center', o.align === 'center'), tog('Align right', 'right', o.align === 'right'));
        const notes = h('div', { class: 'st-textnotes' }, ...textNotes(o));
        if (o.type === 'textedit') {
          if (!lineFontCache.has(o.src + ':' + o.li)) cacheLineFont(o).then(() => updateTextNotes(o));
          panelBody.append(sec('Existing text', ta.el, fontSel.el, h('div', { class: 'row2' }, size.el, col.el), styleRow, opacity().el,
            note('On download, the original characters are removed from the page and this text is drawn in their place.'), notes,
            h('div', { class: 'st-acts' },
              h('button', { type: 'button', class: 'btn ghost small', onclick: () => { Object.assign(o, { text: o.orig, font: 'original', size: o.origSize || o.L.size, color: o.L.color, bold: o.L.bold, italic: o.L.italic, align: 'left', opacity: 1 }); stopEditing(); paint(o); commit(); renderPanel(); } }, 'Reset'),
              h('button', { type: 'button', class: 'btn ghost small', onclick: () => { o.text = ''; stopEditing(); paint(o); commit(); renderPanel(); } }, 'Remove text'),
              h('button', { type: 'button', class: 'btn ghost small danger', onclick: () => { stopEditing(); removeObjs([o]); } }, 'Discard this edit (keep the original text)'))));
        } else {
          panelBody.append(sec('Text', ta.el, fontSel.el, h('div', { class: 'row2' }, size.el, col.el), styleRow, opacity().el, notes, delRow(o)));
        }
        return;
      }
      if (o.type === 'image' || o.type === 'signature') {
        const rot = uNumber('Rotation', o.rot || 0, { min: -360, max: 360, suffix: '°', onInput: (v) => { o.rot = ((Math.round(v) % 360) + 360) % 360; upd('rot'); } });
        panelBody.append(sec(o.type === 'signature' ? 'Signature' : 'Image', opacity().el, rot.el, note('Drag to move. Use the corner handle to resize and the round top handle to rotate.'), delRow(o)));
        return;
      }
      if (o.type === 'link') {
        const kindOf = (u) => (/^mailto:/i.test(u) ? 'email' : /^tel:/i.test(u) ? 'phone' : 'web');
        const url = bindInput(uText('Link to', o.url, { placeholder: 'https://example.com, name@example.com or +1 555 0100', onInput: () => {} }), 'url');
        const status = h('p', { class: 'small muted' }, o.url ? `Opens ${kindOf(o.url) === 'web' ? 'the web page' : kindOf(o.url) === 'email' ? 'an email to' : 'a call to'} ${o.url.replace(/^(mailto|tel):/i, '')}` : 'Enter a web address, an email address or a phone number.');
        const apply = () => {
          const v = normalizeUrl(url.get());
          if (v === null) { status.textContent = 'That doesn’t look like a web address, email or phone number.'; status.className = 'small bad'; return; }
          o.url = v; url.set(v); upd('url');
          status.className = 'small muted';
          status.textContent = v ? `Saved: ${v}` : 'Enter a web address, an email address or a phone number.';
        };
        url.input.addEventListener('change', apply);
        url.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
        panelBody.append(sec(o.orig ? 'Existing link' : 'Link', url.el, status, h('button', { type: 'button', class: 'btn ghost small', onclick: apply }, 'Set link'), delRow(o, 'Delete link')));
        return;
      }
      if (o.type === 'field') {
        const nameIn = uText('Field name', o.name, { onInput: (v) => { o.name = v; paint(o); commit('fname:' + o.id); } });
        const kids = [nameIn.el];
        if (o.kind === 'radio') {
          kids.push(uText('Group', o.group, { hint: 'Radio buttons in the same group: only one can be picked.', onInput: (v) => { o.group = v; lastRadioGroup = v; commit('fgroup:' + o.id); } }).el);
          kids.push(uText('Value', o.value, { onInput: (v) => { o.value = v; commit('fval:' + o.id); } }).el);
        }
        if (o.kind === 'dropdown') kids.push(uText('Options (one per line)', (o.options || []).join('\n'), { multiline: true, rows: 4, onInput: (v) => { o.options = v.split('\n').map((x) => x.trim()).filter(Boolean); paint(o); commit('fopt:' + o.id); } }).el);
        if (o.kind === 'text' || o.kind === 'multiline') kids.push(uText('Default text', o.value || '', { onInput: (v) => { o.value = v; commit('fdef:' + o.id); } }).el);
        if (o.kind === 'checkbox') kids.push(uCheck('Checked by default', !!o.checked, (v) => { o.checked = v; commit(); }).el);
        panelBody.append(sec({ text: 'Text field', multiline: 'Multiline text field', checkbox: 'Checkbox', radio: 'Radio button', dropdown: 'Dropdown' }[o.kind], ...kids, delRow(o)));
        return;
      }
      if (o.type === 'note') {
        const ta = bindInput(uText('Comment', o.text, { multiline: true, rows: 4, onInput: (v) => { o.text = v; upd('note'); } }), 'note');
        panelBody.append(sec('Comment', ta.el, uColor('Colour', o.color, (v) => { o.color = v; upd('ncolor'); }).el, note('Saved as a standard PDF comment that other readers can show or remove.'), delRow(o)));
        return;
      }
      if (o.rects) {
        const label = { highlight: 'Highlight', underline: 'Underline', strike: 'Strikethrough' }[o.type];
        panelBody.append(sec(label, uColor('Colour', o.color, (v) => { o.color = v; if (o.type === 'highlight') style.hl = v; else style.ul = v; upd('mcolor'); }).el, note('Saved as a standard PDF annotation that other readers can show or remove.'), delRow(o)));
        return;
      }
      if (o.type === 'whiteout') {
        panelBody.append(sec('Whiteout', note('Whiteout covers content visually; the text underneath stays in the file. To remove it for good, use Redact PDF. To change wording, use Edit text.', 'warn'), delRow(o)));
        return;
      }
      if (o.type === 'draw') {
        panelBody.append(sec('Drawing', uColor('Colour', o.stroke, (v) => { o.stroke = v; style.ink = v; upd('stroke'); }).el, uNumber('Line width', o.width, { min: 0.5, max: 40, step: 0.5, onInput: (v) => { if (v > 0) { o.width = v; style.width = v; upd('width'); } } }).el, opacity().el, delRow(o)));
        return;
      }
      // shapes
      const isLine = o.type === 'line' || o.type === 'arrow';
      const kids = [uColor(isLine ? 'Colour' : 'Border colour', o.stroke, (v) => { o.stroke = v; style.stroke = v; upd('stroke'); }).el,
        uNumber(isLine ? 'Line width' : 'Border width', o.width, { min: 0, max: 40, step: 0.5, onInput: (v) => { if (v >= 0) { o.width = isLine ? Math.max(0.5, v) : v; style.width = v; upd('width'); } } }).el];
      if (!isLine) {
        const fillCol = uColor('Fill colour', o.fill || '#ffe066', (v) => { if (fillOn.get()) { o.fill = v; style.fill = v; upd('fill'); } });
        const fillOn = uCheck('Fill', !!o.fill, (v) => { o.fill = v ? fillCol.get() : ''; style.fill = o.fill; upd('fill'); });
        kids.push(fillOn.el, fillCol.el);
      }
      kids.push(opacity().el, delRow(o));
      panelBody.append(sec({ rect: 'Rectangle', ellipse: 'Ellipse', line: 'Line', arrow: 'Arrow' }[o.type], ...kids));
    }
    function delRow(o, label = 'Delete') {
      return h('div', { class: 'st-acts' },
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => duplicate() }, 'Duplicate'),
        h('button', { type: 'button', class: 'btn ghost small danger', onclick: () => removeObjs([o]) }, label));
    }
    function duplicate() {
      const list = selected().filter((o) => o.type !== 'textedit');
      if (!list.length) return;
      selection.clear();
      const copies = list.map((o) => { const c = cloneObj(o); c.id = nid(); delete c.orig; if (c.type === 'field') c.name = uniqueFieldName(c.name.replace(/\s\d+$/, '')); moveBy(c, 12, 12); objs.push(c); createEl(c); selection.add(c.id); return c; });
      copies.forEach(paint);
      list.forEach(paint);
      commit();
      renderPanel();
    }

    function updateChrome() {
      undoBtn.disabled = hi === 0;
      redoBtn.disabled = hi >= hist.length - 1;
      const d = isDirty();
      ctx.setActionEnabled(!working && (d || !!applied) && !isApplied());
      // Phone bar: once the edits are applied, its next step is Preview, until something changes again.
      ctx.setBarAction(!working && isApplied() ? { label: 'Preview', fn: () => runTask(previewNow) } : null);
      hint.hidden = d || !!applied;
      applyChrome();
    }

    // ---------------- keyboard ----------------
    const typing = () => { const a = document.activeElement; return a && (/^(input|textarea|select)$/i.test(a.tagName) || a.isContentEditable); };
    const onKey = (e) => {
      if (!root.isConnected) return;
      if (document.querySelector('.st-modal')) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !typing() && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && !typing() && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (typing()) return;
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return; }
      if (mod) return;
      const sel = selected();
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) { e.preventDefault(); removeObjs(sel.filter((o) => o.type !== 'textedit')); return; }
      const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (mv && sel.length) {
        e.preventDefault();
        const st = e.shiftKey ? 10 : 1;
        sel.forEach((o) => { moveBy(o, mv[0] * st, mv[1] * st); paint(o); });
        commit('nudge');
        return;
      }
      if (e.key === 'Escape') { closeMenus(); if (sel.length) selectOnly(null); else setTool('select'); return; }
      const k = e.key.toLowerCase();
      if (k === 'v') setTool('select'); else if (k === 'e') setTool('edittext'); else if (k === 't') setTool('addtext');
    };
    document.addEventListener('keydown', onKey);
    const onBeforeUnload = (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', onBeforeUnload);
    ctx.setLeaveGuard(() => !isDirty() || window.confirm('Discard your edits? Leaving discards the changes you haven’t downloaded yet.'));
    const ro = new ResizeObserver(debounce(() => { if (zoomMode !== 'num' && root.isConnected) setZoom(zoomMode); }, 150));
    ro.observe(view);
    ctx.onCleanup(() => {
      io.disconnect(); thumbIO.disconnect(); ro.disconnect();
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onDocClick);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.querySelectorAll('.st-modal').forEach((m) => m.remove());
    });

    // ---------------- start ----------------
    setZoom('width');
    renderThumbs();
    setTool('select');
    updateChrome();
    if (fieldDefs.length) ctx.toast(`This PDF has ${plural(new Set(fieldDefs.map((d) => d.name)).size, 'form field')}. Type into them directly on the page.`, 'info');

    // =================================================================
    // Saving
    // =================================================================
    async function build(fallback) {
      const pdf = await openPdfLib(srcBytes);
      const C = pdf.context;
      const origPages = pdf.getPages();
      const blankPages = new Map();
      for (const e of pages) if (e.src == null) blankPages.set(e.id, pdf.addPage([e.w, e.h]));
      const pageOf = (e) => (e.src != null ? origPages[e.src] : blankPages.get(e.id));
      const buf = new Map();
      const out = (pg, s) => { if (!buf.has(pg)) buf.set(pg, []); buf.get(pg).push(s); };
      const rewritten = new Set();
      const fontCache = new Map();
      const stdFont = async (fam, bold, italic) => {
        const k = fam + (bold ? 'B' : '') + (italic ? 'I' : '');
        if (!fontCache.has(k)) fontCache.set(k, await pdf.embedFont(STDF[fam][(bold ? 1 : 0) + (italic ? 2 : 0)]));
        return fontCache.get(k);
      };
      const resName = new Map();
      const fontRes = (pg, font) => {
        const k = pg.ref.toString() + '|' + font.ref.toString();
        if (!resName.has(k)) resName.set(k, pg.node.newFontDictionary(font.name, font.ref).toString().slice(1));
        return resName.get(k);
      };
      const gsCache = new Map();
      const gs = (pg, op) => {
        if (op >= 0.999) return '';
        const k = pg.ref.toString() + '|' + op.toFixed(3);
        if (!gsCache.has(k)) gsCache.set(k, pg.node.newExtGState('GS', C.obj({ Type: 'ExtGState', ca: op, CA: op })).toString().slice(1));
        return `/${gsCache.get(k)} gs `;
      };
      const imgCache = new Map();
      const embedImg = async (src) => {
        if (!imgCache.has(src)) {
          const bytes = new Uint8Array(await (await fetch(src)).arrayBuffer());
          imgCache.set(src, /^data:image\/jpe?g/i.test(src) ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes));
        }
        return imgCache.get(src);
      };
      const U = (vp, x, y) => vp.convertToPdfPoint(x, y);
      const poly = (vp, pts) => pts.map((p, i) => { const u = U(vp, p[0], p[1]); return `${f4(u[0])} ${f4(u[1])} ${i ? 'l' : 'm'}`; }).join(' ') + ' h';
      const rectPts = (x, y, w, hh) => [[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]];
      const userRect = (vp, x, y, w, hh) => { const a = U(vp, x, y), b = U(vp, x + w, y + hh); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
      const textMatrix = (vp, x, y) => { const P = U(vp, x, y), Px = U(vp, x + 1, y), Py = U(vp, x, y - 1); return `${f4(Px[0] - P[0])} ${f4(Px[1] - P[1])} ${f4(Py[0] - P[0])} ${f4(Py[1] - P[1])} ${f4(P[0])} ${f4(P[1])} Tm`; };
      const ellipsePts = (cx, cy, rx, ry) => {
        const k = 0.5523;
        return [[cx + rx, cy], [cx + rx, cy + ry * k], [cx + rx * k, cy + ry], [cx, cy + ry], [cx - rx * k, cy + ry], [cx - rx, cy + ry * k], [cx - rx, cy], [cx - rx, cy - ry * k], [cx - rx * k, cy - ry], [cx, cy - ry], [cx + rx * k, cy - ry], [cx + rx, cy - ry * k], [cx + rx, cy]];
      };
      const ellipsePath = (vp, cx, cy, rx, ry) => {
        const p = ellipsePts(cx, cy, rx, ry).map(([x, y]) => U(vp, x, y).map(f4).join(' '));
        return `${p[0]} m ${p[1]} ${p[2]} ${p[3]} c ${p[4]} ${p[5]} ${p[6]} c ${p[7]} ${p[8]} ${p[9]} c ${p[10]} ${p[11]} ${p[12]} c h`;
      };
      async function textAsImage(pg, vp, lines, fam, bold, italic, size, color, align, x, yTop, op, boxW) {
        const k = 4;
        const c = document.createElement('canvas');
        const cx = c.getContext('2d');
        const font = `${italic ? 'italic ' : ''}${bold ? 700 : 400} ${size * k}px ${CSSF[fam]}`;
        cx.font = font;
        const widths = lines.map((l) => cx.measureText(l).width);
        const W = Math.max(boxW * k, ...widths, 1);
        c.width = Math.ceil(W) + 4; c.height = Math.ceil(lines.length * size * 1.2 * k) + 4;
        cx.font = font; cx.fillStyle = color; cx.textBaseline = 'alphabetic';
        lines.forEach((l, i) => { const off = align === 'center' ? (W - widths[i]) / 2 : align === 'right' ? W - widths[i] : 0; cx.fillText(l, off + 2, (i * 1.2 + BASE[fam]) * size * k); });
        const img = await pdf.embedPng(await blobToBytes(await canvasToBlob(c, 'image/png')));
        const w = c.width / k, hh = c.height / k;
        drawImg(pg, vp, img, x - 2 / k, yTop, w, hh, 0, op);
      }
      function drawImg(pg, vp, img, x, y, w, hh, rot, op) {
        const cx = x + w / 2, cy = y + hh / 2, a = ((rot || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
        const R = (dx, dy) => [cx + dx * c - dy * s, cy + dx * s + dy * c];
        const bl = U(vp, ...R(-w / 2, hh / 2)), br = U(vp, ...R(w / 2, hh / 2)), tl = U(vp, ...R(-w / 2, -hh / 2));
        const name = pg.node.newXObject('Im', img.ref).toString().slice(1);
        out(pg, `q ${gs(pg, op)}${f4(br[0] - bl[0])} ${f4(br[1] - bl[1])} ${f4(tl[0] - bl[0])} ${f4(tl[1] - bl[1])} ${f4(bl[0])} ${f4(bl[1])} cm /${name} Do Q\n`);
      }
      async function drawTextBlock(pg, vp, { lines, fam, bold, italic, size, color, align, x, base, boxW, op, origInfo, origRes }) {
        // Returns after writing text with the original font (if it can) or a standard font, or as an image.
        let useOrig = !!(origInfo && origRes);
        let enc = [];
        if (useOrig) { enc = lines.map((l) => encodeWith(origInfo, l)); if (enc.some((r) => r.hex === null)) useOrig = false; }
        if (useOrig) {
          const widths = enc.map((r) => widthWith(origInfo, r.hex, size));
          const W = Math.max(boxW, ...widths);
          lines.forEach((l, i) => {
            if (!l) return;
            const off = align === 'center' ? (W - widths[i]) / 2 : align === 'right' ? W - widths[i] : 0;
            out(pg, `q ${gs(pg, op)}BT /${origRes} ${f4(size)} Tf 0 Tr ${rgbStr(color)} rg ${textMatrix(vp, x + off, base + i * 1.2 * size)} <${enc[i].hex}> Tj ET Q\n`);
          });
          return 'original';
        }
        if (lines.some((l) => toWinAnsi(l) !== l)) {
          await textAsImage(pg, vp, lines, fam, bold, italic, size, color, align, x, base - BASE[fam] * size, op, boxW);
          return 'image';
        }
        const font = await stdFont(fam, bold, italic);
        const res = fontRes(pg, font);
        const widths = lines.map((l) => font.widthOfTextAtSize(l, size));
        const W = Math.max(boxW, ...widths);
        lines.forEach((l, i) => {
          if (!l) return;
          const off = align === 'center' ? (W - widths[i]) / 2 : align === 'right' ? W - widths[i] : 0;
          out(pg, `q ${gs(pg, op)}BT /${res} ${f4(size)} Tf 0 Tr ${rgbStr(color)} rg ${textMatrix(vp, x + off, base + i * 1.2 * size)} ${font.encodeText(l).toString()} Tj ET Q\n`);
        });
        return 'standard';
      }

      const stats = { text: 0, cover: 0, image: 0 };
      // 1. Text edits: remove original characters, then draw the new text.
      const editsBySrc = new Map();
      for (const o of objs) if (o.type === 'textedit' && pages.some((e) => e.id === o.pid) && (o.text !== o.orig || o.font !== 'original' || Math.abs(o.size - (o.origSize || o.size)) > 0.01 || o.color !== o.L.color || o.align !== 'left' || (o.opacity ?? 1) < 1 || o.bold !== o.L.bold || o.italic !== o.L.italic)) {
        if (!editsBySrc.has(o.src)) editsBySrc.set(o.src, []);
        editsBySrc.get(o.src).push(o);
      }
      for (const [src, list] of editsBySrc) {
        const pg = origPages[src];
        const vp = baseVp[src];
        const an = await analyze(src);
        const fonts = pageFonts(pg);
        let removed = false;
        const coverAll = fallback.has(src);
        if (!coverAll) {
          try {
            const bytes = pageContentBytes(pg);
            const ops = parseOps(bytes);
            const runs = textRuns(ops, fonts);
            const kill = [];
            for (const o of list) {
              const L = an.lines[o.li];
              if (!L || L.spill) continue;
              for (const r of L.runs) { const m = runs.find((x) => x.index === r.index); if (m) kill.push(m); }
            }
            if (kill.length) {
              const nb = removeRuns(bytes, ops, kill);
              const enc = new TextEncoder();
              const all = new Uint8Array(nb.length + 6);
              all.set(enc.encode('q\n'), 0); all.set(nb, 2); all.set(enc.encode('\nQ\n'), nb.length + 2);
              pg.node.set(PDFName.of('Contents'), C.register(C.flateStream(all)));
              rewritten.add(pg);
              removed = true;
            }
          } catch (err) { console.warn('text removal failed', err); }
        }
        for (const o of list) {
          const L = an.lines[o.li];
          if (!L) continue;
          const cover = coverAll || !removed || L.spill;
          if (cover) { out(pg, `q 1 1 1 rg ${poly(vp, rectPts(L.x0 - 1, L.top - 1, L.w + 2, L.h + 2))} f Q\n`); stats.cover++; }
          const fam = o.font === 'original' ? L.family : o.font;
          const bold = o.font === 'original' ? L.bold : o.bold, italic = o.font === 'original' ? L.italic : o.italic;
          const lines = o.text.split('\n');
          if (!o.text) { stats.text++; continue; }
          const info = o.font === 'original' && L.info && L.info.ok ? fonts(L.fontRes) : null;
          const how = await drawTextBlock(pg, vp, { lines, fam, bold, italic, size: o.size, color: o.color, align: o.align, x: L.x0, base: L.base, boxW: L.w, op: o.opacity ?? 1, origInfo: info && info.ok ? info : null, origRes: L.fontRes });
          if (how === 'image') stats.image++;
          stats.text++;
        }
      }

      // 2. Other objects, in stacking order.
      const form = pdf.getForm();
      const taken = new Set(form.getFields().map((x) => x.getName()));
      const uniq = (n) => { let b = (n || 'Field').trim() || 'Field', k = 2, s = b; while (taken.has(s)) s = `${b} ${k++}`; taken.add(s); return s; };
      const radioGroups = new Map();
      const linkPages = new Set();
      const linksNow = JSON.stringify(objs.filter((o) => o.type === 'link').map((o) => [o.pid, o.x, o.y, o.w, o.h, o.url]));
      const linksChanged = linksNow !== initialLinks;
      if (linksChanged) {
        // Original URI links are rewritten from the current link objects.
        pages.forEach((e) => { if (e.src != null) linkPages.add(e.src); });
        for (const src of linkPages) {
          const pg = origPages[src];
          const ls = uriLinks(pdf, pg);
          if (!ls.length) continue;
          const drop = new Set(ls.map((l) => l.raw));
          const an = pg.node.lookup(PDFName.of('Annots'));
          const kept = an.asArray().filter((x) => !drop.has(x));
          ls.forEach((l) => { if (l.raw instanceof PDFRef) C.delete(l.raw); });
          pg.node.set(PDFName.of('Annots'), C.obj(kept));
        }
      }
      const addAnnot = (pg, dict) => {
        dict.P = pg.ref;
        const ref = C.register(C.obj(dict));
        const an = pg.node.lookup(PDFName.of('Annots'));
        if (an instanceof PDFArray) an.push(ref); else pg.node.set(PDFName.of('Annots'), C.obj([ref]));
      };
      const ap = (bbox, content, resources) => C.register(C.flateStream(content, { Type: 'XObject', Subtype: 'Form', BBox: bbox, Resources: resources || {} }));
      let skippedLinks = 0;
      for (const o of objs) {
        if (o.type === 'textedit') continue;
        const e = pages.find((x) => x.id === o.pid);
        if (!e) continue;
        const pg = pageOf(e);
        const vp = vpOf(e);
        const op = o.opacity ?? 1;
        switch (o.type) {
          case 'text': {
            if (!o.text.trim()) break;
            const lines = o.text.split('\n');
            await drawTextBlock(pg, vp, { lines, fam: o.font, bold: o.bold, italic: o.italic, size: o.size, color: o.color, align: o.align || 'left', x: o.x, base: o.y + BASE[o.font] * o.size, boxW: 0, op });
            break;
          }
          case 'image': case 'signature': drawImg(pg, vp, await embedImg(o.src), o.x, o.y, o.w, o.h, o.rot, op); break;
          case 'whiteout': out(pg, `q 1 1 1 rg ${poly(vp, rectPts(o.x, o.y, o.w, o.h))} f Q\n`); break;
          case 'rect': case 'ellipse': {
            const path = o.type === 'rect' ? poly(vp, rectPts(o.x + o.width / 2, o.y + o.width / 2, Math.max(0, o.w - o.width), Math.max(0, o.h - o.width))) : ellipsePath(vp, o.x + o.w / 2, o.y + o.h / 2, Math.max(0.5, (o.w - o.width) / 2), Math.max(0.5, (o.h - o.width) / 2));
            const paintOp = o.fill && o.width ? 'B' : o.fill ? 'f' : o.width ? 'S' : 'n';
            out(pg, `q ${gs(pg, op)}${o.fill ? rgbStr(o.fill) + ' rg ' : ''}${o.width ? rgbStr(o.stroke) + ' RG ' + f4(o.width) + ' w ' : ''}${path} ${paintOp} Q\n`);
            break;
          }
          case 'line': case 'arrow': {
            const a = U(vp, o.x1, o.y1);
            let end = [o.x2, o.y2];
            if (o.type === 'arrow') { const hd = arrowHead(o); end = [(hd[1][0] + hd[2][0]) / 2, (hd[1][1] + hd[2][1]) / 2]; }
            const b = U(vp, ...end);
            let s = `q ${gs(pg, op)}${rgbStr(o.stroke)} RG ${f4(o.width)} w 1 J ${f4(a[0])} ${f4(a[1])} m ${f4(b[0])} ${f4(b[1])} l S`;
            if (o.type === 'arrow') s += ` ${rgbStr(o.stroke)} rg ${poly(vp, arrowHead(o))} f`;
            out(pg, s + ' Q\n');
            break;
          }
          case 'draw': {
            const pts = o.pts.map(([x, y]) => U(vp, x, y));
            out(pg, `q ${gs(pg, op)}${rgbStr(o.stroke)} RG ${f4(o.width)} w 1 J 1 j ${pts.map((p, i) => `${f4(p[0])} ${f4(p[1])} ${i ? 'l' : 'm'}`).join(' ')} S Q\n`);
            break;
          }
          case 'link': {
            if (!o.url) { skippedLinks++; break; }
            if (!linksChanged && o.orig) break;
            const r = userRect(vp, o.x, o.y, o.w, o.h);
            addAnnot(pg, { Type: 'Annot', Subtype: 'Link', Rect: r, Border: [0, 0, 0], F: 4, A: { Type: 'Action', S: 'URI', URI: PDFString.of(o.url) } });
            break;
          }
          case 'highlight': case 'underline': case 'strike': {
            const c = hexToRgb01(o.color);
            const quads = [];
            const bands = [];
            for (const r of o.rects) {
              const tl = U(vp, r.x, r.y), tr = U(vp, r.x + r.w, r.y), bl = U(vp, r.x, r.y + r.h), br = U(vp, r.x + r.w, r.y + r.h);
              quads.push(...tl, ...tr, ...bl, ...br);
              if (o.type === 'highlight') bands.push(rectPts(r.x, r.y, r.w, r.h));
              else {
                const t = Math.max(0.6, r.h * 0.07);
                const yy = o.type === 'underline' ? r.y + r.h * 0.92 - t : r.y + r.h * 0.52 - t / 2;
                bands.push(rectPts(r.x, yy, r.w, t));
              }
            }
            const b = bbox(o);
            const rr = userRect(vp, b.x - 1, b.y - 1, b.w + 2, b.h + 2);
            const content = `${o.type === 'highlight' ? '/G0 gs ' : ''}${f4(c.r)} ${f4(c.g)} ${f4(c.b)} rg ${bands.map((p) => poly(vp, p)).join(' ')} f`;
            const res = o.type === 'highlight' ? { ExtGState: { G0: { Type: 'ExtGState', BM: 'Multiply' } } } : {};
            addAnnot(pg, { Type: 'Annot', Subtype: { highlight: 'Highlight', underline: 'Underline', strike: 'StrikeOut' }[o.type], Rect: rr, QuadPoints: quads, C: [c.r, c.g, c.b], F: 4, CA: 1, AP: { N: ap(rr, content, res) } });
            break;
          }
          case 'note': {
            const c = hexToRgb01(o.color);
            const rr = userRect(vp, o.x, o.y, 22, 22);
            const content = `${f4(c.r)} ${f4(c.g)} ${f4(c.b)} rg 0.2 0.2 0.2 RG 0.8 w ${poly(vp, [[o.x + 2, o.y + 2], [o.x + 20, o.y + 2], [o.x + 20, o.y + 16], [o.x + 9, o.y + 16], [o.x + 4, o.y + 20], [o.x + 4, o.y + 16], [o.x + 2, o.y + 16]])} B ${poly(vp, [[o.x + 6, o.y + 6.5], [o.x + 16, o.y + 6.5]])} S ${poly(vp, [[o.x + 6, o.y + 10.5], [o.x + 13, o.y + 10.5]])} S`;
            addAnnot(pg, { Type: 'Annot', Subtype: 'Text', Rect: rr, Contents: PDFHexString.fromText(o.text || ''), Name: 'Comment', C: [c.r, c.g, c.b], F: 4, Open: false, M: PDFString.fromDate(new Date()), AP: { N: ap(rr, content) } });
            break;
          }
          case 'field': {
            const rot = e.src != null ? origRot[e.src] : 0;
            const r = userRect(vp, o.x, o.y, o.w, o.h);
            const vw = o.w, vh = o.h;
            let x = r[0], y = r[1];
            if (rot === 90) x = r[0] + vh; else if (rot === 180) { x = r[0] + vw; y = r[1] + vh; } else if (rot === 270) y = r[1] + vw;
            const opts = { x, y, width: vw, height: vh, rotate: degrees(rot), borderColor: rgb(0.45, 0.5, 0.6), borderWidth: 1, backgroundColor: rgb(1, 1, 1) };
            if (o.kind === 'text' || o.kind === 'multiline') {
              const tf = form.createTextField(uniq(o.name));
              if (o.kind === 'multiline') tf.enableMultiline();
              if (o.value) tf.setText(toWinAnsi(o.value));
              tf.addToPage(pg, opts);
            } else if (o.kind === 'checkbox') {
              const cb = form.createCheckBox(uniq(o.name));
              cb.addToPage(pg, opts);
              if (o.checked) cb.check();
            } else if (o.kind === 'radio') {
              const gname = (o.group || 'Group').trim() || 'Group';
              let g = radioGroups.get(gname);
              if (!g) { g = { field: form.createRadioGroup(uniq(gname)), values: new Set() }; radioGroups.set(gname, g); }
              let v = toWinAnsi((o.value || 'Option').trim() || 'Option'), k = 2;
              const bv = v;
              while (g.values.has(v)) v = `${bv} ${k++}`;
              g.values.add(v);
              g.field.addOptionToPage(v, pg, opts);
            } else if (o.kind === 'dropdown') {
              const dd = form.createDropdown(uniq(o.name));
              dd.setOptions((o.options && o.options.length ? o.options : ['Option 1']).map(toWinAnsi));
              dd.addToPage(pg, opts);
            }
            break;
          }
          default: break;
        }
      }

      // 3. Values typed into the PDF's own form fields.
      for (const [name, v] of Object.entries(fieldValues)) {
        if (v === initialFields[name]) continue;
        try {
          const fld = form.getField(name);
          if (fld instanceof PDFTextField) fld.setText(v || undefined);
          else if (fld instanceof PDFCheckBox) { if (v) fld.check(); else fld.uncheck(); }
          else if (fld instanceof PDFRadioGroup) { if (v) fld.select(v); else fld.clear(); }
          else if (fld instanceof PDFDropdown || fld instanceof PDFOptionList) { if (v) fld.select(v); else fld.clear(); }
        } catch (err) { throw new FriendlyError(`The form field “${name}” couldn’t be filled: ${err.message}`); }
      }

      // 4. Write drawing buffers.
      for (const [pg, parts] of buf) {
        if (!parts.length) continue;
        if (!rewritten.has(pg)) {
          const q = C.register(C.flateStream('q\n')), Q = C.register(C.flateStream('\nQ\n'));
          if (!pg.node.wrapContentStreams(q, Q)) { /* page had no content */ }
        }
        pg.node.addContentStream(C.register(C.flateStream(parts.join(''))));
      }

      // 5. Page order, rotation, blank and deleted pages.
      const changedPages = pages.length !== N || pages.some((e, i) => e.src !== i || e.rot);
      if (changedPages) {
        const all = pdf.getPages();
        const keep = new Set(pages.filter((e) => e.src != null).map((e) => e.src));
        for (let i = pdf.getPageCount() - 1; i >= 0; i--) pdf.removePage(i);
        for (const e of pages) {
          const pg = pageOf(e);
          pdf.addPage(pg);
          const baseRot = e.src != null ? origRot[e.src] : 0;
          pg.setRotation(degrees((baseRot + e.rot) % 360));
        }
        origPages.forEach((pg, i) => {
          if (keep.has(i)) return;
          const c = pg.node.Contents();
          const list = c instanceof PDFArray ? c.asArray() : [];
          list.forEach((r) => { if (r instanceof PDFRef) C.delete(r); });
          C.delete(pg.ref);
        });
        void all;
      }
      let bytes;
      try { bytes = await pdf.save({ useObjectStreams: true }); }
      catch (err) {
        if (/WinAnsi cannot encode/i.test(String(err.message))) throw new FriendlyError('A form field contains characters the standard PDF font can’t write. Remove them and try again.');
        throw err;
      }
      return { bytes, stats, skippedLinks, edited: [...editsBySrc.keys()] };
    }

    async function verify(bytes, editedSrcs, fallback) {
      const d = await openPdfJs(bytes);
      try {
        if (d.numPages !== pages.length) throw new Error(`The saved file has ${d.numPages} pages instead of ${pages.length}.`);
        const bad = new Set();
        for (const src of editedSrcs) {
          if (fallback.has(src)) continue;
          const k = pages.findIndex((e) => e.src === src);
          if (k < 0) continue;
          const an = await analyze(src);
          const page = await d.getPage(k + 1);
          const vp = page.getViewport({ scale: 1, rotation: origRot[src] });
          const tc = await page.getTextContent();
          const items = [];
          for (const it of tc.items) {
            if (!it.str || !it.transform) continue;
            const m = mul(it.transform, vp.transform);
            items.push({ str: it.str, x: m[4], base: m[5] });
          }
          const near = (L, xr) => items.filter((it) => Math.abs(it.base - L.base) < 0.4 * L.size && it.x >= xr[0] && it.x <= xr[1]).sort((a, b) => a.x - b.x).map((it) => it.str).join('');
          const editedLis = new Map(objs.filter((o) => o.type === 'textedit' && o.src === src).map((o) => [o.li, o]));
          for (let li = 0; li < an.lines.length; li++) {
            const L = an.lines[li];
            const te = editedLis.get(li);
            if (!te) {
              const got = squash(near(L, [L.x0 - L.size, L.x1 + L.size]));
              if (!got.includes(squash(L.str))) { bad.add(src); break; }
            } else if (!L.spill) {
              const got = squash(near(L, [L.x0 - 0.5 * L.size, L.x0 + Math.max(L.w, te.w || 0) + 0.5 * L.size]));
              const want = squash(te.text.split('\n')[0]);
              if (got.length > want.length + 1) { bad.add(src); break; }
            }
          }
        }
        return bad;
      } finally { await closePdf(d); }
    }

    // ---------------- apply, preview, download ----------------
    // `applied` is the last file built from the edits, tied to the history state it was built from,
    // so Preview and Download reuse it until something changes (undoing back to that state counts as unchanged).

    async function applyNow() {
      if (isApplied()) return applied;
      stopEditing();
      ctx.progress(0.2, 'Applying your changes…');
      const fallback = new Set();
      let res = await build(fallback);
      ctx.progress(0.7, 'Re-opening and checking the file…');
      const bad = await verify(res.bytes, res.edited, fallback);
      if (bad.size) {
        bad.forEach((s) => fallback.add(s));
        ctx.progress(0.8, 'Adjusting text edits…');
        res = await build(fallback);
        await verify(res.bytes, [], fallback);
      }
      ctx.progress(1, 'Done');
      const parts = [];
      const nObjs = objs.filter((o) => o.type !== 'textedit' && !(o.type === 'link' && o.orig)).length;
      const linksTouched = JSON.stringify(objs.filter((o) => o.type === 'link').map((o) => [o.pid, o.x, o.y, o.w, o.h, o.url])) !== initialLinks;
      if (res.stats.text) parts.push(`${plural(res.stats.text, 'text block')} changed`);
      if (nObjs) parts.push(`${plural(nObjs, 'item')} added`);
      const fv = Object.keys(fieldValues).filter((k) => fieldValues[k] !== initialFields[k]).length;
      if (fv) parts.push(`${plural(fv, 'form field')} filled`);
      if (linksTouched && !nObjs) parts.push('links updated');
      if (pages.length !== N || pages.some((e, i) => e.src !== i || e.rot)) parts.push('pages rearranged');
      const notes = [];
      if (bad.size || res.stats.cover) notes.push(`On ${plural(bad.size || new Set(objs.filter((o) => o.type === 'textedit').map((o) => o.src)).size, 'page')}, the original text couldn’t be removed cleanly without disturbing nearby text, so it was covered with white and your text drawn on top.`);
      if (res.stats.image) notes.push(`${plural(res.stats.image, 'text block')} used characters the standard fonts can’t write and ${res.stats.image === 1 ? 'was' : 'were'} saved as an image.`);
      if (res.skippedLinks) notes.push(`${plural(res.skippedLinks, 'link')} without an address ${res.skippedLinks === 1 ? 'was' : 'were'} left out.`);
      const name = `${baseName(file.name)}_edited.pdf`;
      applied = {
        state: hist[hi], bytes: res.bytes, name, out: pdfOut(res.bytes, name),
        summary: (parts.length ? parts.join(', ') : 'Changes applied') + '. The file was re-opened and checked.',
        note: notes.join(' '),
      };
      applyChrome();
      return applied;
    }

    const needsChange = () => { if (!isDirty() && !applied) throw new FriendlyError('Make a change to the document first.'); };

    async function downloadNow() {
      needsChange();
      const a = await applyNow();
      downloadBlob(a.out.blob, a.name);
      savedAt = hi;
      updateChrome();
      ctx.toast(`Downloaded ${a.name}`, 'info');
    }

    async function previewNow() {
      // Nothing changed yet: show the original so the button is still useful.
      const a = isDirty() || applied ? await applyNow() : null;
      const bytes = a ? a.bytes : await ctx.bytes(file);
      ctx.progress(1, 'Opening preview…');
      const d = await openPdfJs(bytes.slice());
      openPreview(d, a, bytes.length);
    }

    // Toolbar buttons run outside the side panel's action button, so they handle busy state and errors here.
    async function runTask(fn) {
      if (working) return;
      working = true;
      ctx.clearError();
      [previewBtn, downloadBtn].forEach((b) => { b.disabled = true; });
      ctx.setActionEnabled(false);
      try { await fn(); }
      catch (e) {
        if (!(e instanceof FriendlyError || e?.friendly)) console.error(e);
        ctx.error(e instanceof FriendlyError || e?.friendly ? e.message : 'Something went wrong while building the file. ' + (e?.message || ''));
      } finally {
        working = false;
        ctx.hideProgress();
        [previewBtn, downloadBtn].forEach((b) => { b.disabled = false; });
        updateChrome();
      }
    }

    function openPreview(d, a, size) {
      const pagesBox = h('div', { class: 'st-pv-pages' });
      let io = null;
      const onKey = (e) => { if (e.key === 'Escape') close(); };
      const close = () => { io?.disconnect(); ov.remove(); document.removeEventListener('keydown', onKey); closePdf(d); previewBtn.focus(); };
      const what = a ? (isApplied() ? 'With your changes' : 'Your last applied changes') : 'Original — no changes yet';
      const dl = h('button', { type: 'button', class: 'btn primary', onclick: () => { close(); runTask(downloadNow); } }, DL_ICON(), 'Download');
      if (!a) dl.disabled = true;
      const ov = h('div', { class: 'st-modal st-pv', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Preview', onclick: (e) => { if (e.target === ov) close(); } },
        h('div', { class: 'st-pv-box' },
          h('div', { class: 'st-pv-head' },
            h('div', { class: 'st-pv-title' }, h('h2', {}, 'Preview'),
              h('p', {}, `${what} · ${d.numPages} ${d.numPages === 1 ? 'page' : 'pages'} · ${formatBytes(size)}`)),
            h('div', { class: 'st-pv-acts' }, h('button', { type: 'button', class: 'btn ghost', onclick: close }, 'Keep editing'), dl)),
          a && a.note ? h('p', { class: 'st-pv-note' }, a.note) : null,
          pagesBox));
      document.body.append(ov);
      document.addEventListener('keydown', onKey);
      dl.disabled ? ov.querySelector('.btn.ghost').focus() : dl.focus();
      // Pages render as they scroll into view.
      io = new IntersectionObserver((entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const box = en.target;
          io.unobserve(box);
          d.getPage(+box.dataset.n).then((page) => {
            const vp = page.getViewport({ scale: 1 });
            const scale = (box.clientWidth * Math.min(2, window.devicePixelRatio || 1)) / vp.width;
            return renderPageToCanvas(page, scale).then((c) => { box.querySelector('canvas')?.remove(); box.prepend(c); box.classList.add('ready'); });
          }).catch(() => {});
        }
      }, { root: pagesBox, rootMargin: '600px 0px' });
      (async () => {
        for (let n = 1; n <= d.numPages; n++) {
          const page = await d.getPage(n);
          const vp = page.getViewport({ scale: 1 });
          const box = h('div', { class: 'st-pv-page', 'data-n': n, style: { aspectRatio: `${vp.width} / ${vp.height}` } }, h('span', { class: 'st-pv-no' }, `${n} / ${d.numPages}`));
          pagesBox.append(box);
          io.observe(box);
        }
      })().catch(() => {});
    }

    // Side panel: status of the applied file, with the same Preview / Download choices.
    const appliedBox = h('div', { class: 'st-applied', hidden: true });
    ctx.opts.append(appliedBox);
    applyChrome = () => {
      if (!applied) { appliedBox.hidden = true; return; }
      appliedBox.hidden = false;
      const fresh = isApplied();
      appliedBox.className = 'st-applied' + (fresh ? ' ok' : ' stale');
      appliedBox.replaceChildren(
        h('b', {}, fresh ? 'Changes applied' : 'You’ve made more changes'),
        h('p', {}, fresh ? applied.summary : 'Apply them again to update the file. Preview and Download apply them for you.'),
        ...(fresh && applied.note ? [h('p', { class: 'small' }, applied.note)] : []),
        h('div', { class: 'st-applied-acts' },
          h('button', { type: 'button', class: 'btn ghost small', onclick: () => runTask(previewNow) }, EYE_ICON(), 'Preview'),
          h('button', { type: 'button', class: 'btn ghost small', onclick: () => runTask(downloadNow) }, DL_ICON(), 'Download')));
    };

    ctx.action('Apply changes', async () => {
      needsChange();
      if (isApplied()) { ctx.toast('Your changes are already applied.', 'info'); return; }
      await applyNow();
      ctx.toast('Changes applied. Preview or download the file.', 'info');
      setTimeout(updateChrome, 0); // the panel re-enables its button when this returns
    });
    updateChrome();
  },
};
