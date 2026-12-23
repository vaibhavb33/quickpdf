// Small DOM and file helpers shared by all tools.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sv == null) continue; if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function formatBytes(n) {
  if (!Number.isFinite(n)) return '';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(2) + ' MB';
}

export function baseName(name) {
  return (name || 'document').replace(/\.[^.]+$/, '');
}

export async function readBytes(file) {
  return new Uint8Array(await file.arrayBuffer());
}

const UA = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const IOS = /iP(hone|od|ad)/.test(UA) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// In-app browsers (Instagram, Facebook, Snapchat, LINE, WeChat, the Google app on iPhone) can't save files.
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Snapchat|Line\/|MicroMessenger|GSA\//.test(UA);
const standalone = () => (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const asFile = (blob, name) => new File([blob], name, { type: blob.type || 'application/octet-stream' });

/** The share sheet (with Save to Files) for browsers that can't download. Resolves false if sharing files isn't possible. */
async function shareSave(blob, filename) {
  const file = asFile(blob, filename);
  try { if (!navigator.share || !navigator.canShare || !navigator.canShare({ files: [file] })) return false; } catch { return false; }
  try { await navigator.share({ files: [file] }); }
  catch (e) {
    if (e && e.name === 'NotAllowedError') { saveSheet(file); return true; } // the tap was used up while the file was being made
    if (!e || e.name !== 'AbortError') return false;
  }
  return true;
}

/** A Save button the person taps, so the share sheet opens from a fresh tap. */
function saveSheet(file) {
  document.querySelector('.save-sheet')?.remove();
  const close = () => el.remove();
  const el = h('div', { class: 'save-sheet', role: 'dialog', 'aria-label': 'Save file' },
    h('div', { class: 'ss-txt' }, h('b', {}, 'Your file is ready'), h('span', {}, file.name)),
    h('button', { type: 'button', class: 'btn primary', onclick: () => { close(); navigator.share({ files: [file] }).catch(() => {}); } }, 'Save file'),
    h('button', { type: 'button', class: 'ss-x', 'aria-label': 'Close', onclick: close }, '✕'));
  document.body.append(el);
}

function anchorDownload(blob, filename) {
  // iPhone and iPad open a PDF or picture in their viewer in place of the page instead of saving it.
  // A generic type makes Safari, Chrome and the others there save the file to Files.
  const out = IOS && blob.type !== 'application/octet-stream' ? new Blob([blob], { type: 'application/octet-stream' }) : blob;
  const url = URL.createObjectURL(out);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function downloadBlob(blob, filename) {
  // An app opened from the iPhone home screen and in-app browsers can't save downloads: use the share sheet there.
  if ((IOS && standalone()) || IN_APP) {
    shareSave(blob, filename).then((ok) => { if (!ok) anchorDownload(blob, filename); });
    return;
  }
  anchorDownload(blob, filename);
}

export async function zipFiles(entries, onProgress) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const used = new Set();
  for (const { name, data } of entries) {
    let n = name, i = 1;
    while (used.has(n)) n = name.replace(/(\.[^.]+)?$/, `-${i++}$1`);
    used.add(n);
    zip.file(n, data);
  }
  return zip.generateAsync({ type: 'blob' }, (m) => onProgress && onProgress(m.percent / 100));
}

/**
 * Parse a page-range string such as "1-3, 5, 8-" into 1-based page numbers.
 * Returns an array of groups (each a list of pages) so split can keep ranges together.
 */
export function parseRanges(str, pageCount) {
  const groups = [];
  const parts = String(str || '').split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw userError('Enter at least one page or range, e.g. 1-3, 5.');
  for (const part of parts) {
    const m = /^(\d+)?\s*(?:-|–|to)\s*(\d+)?$/i.exec(part);
    let a, b;
    if (/^\d+$/.test(part)) a = b = parseInt(part, 10);
    else if (m && (m[1] || m[2])) {
      a = m[1] ? parseInt(m[1], 10) : 1;
      b = m[2] ? parseInt(m[2], 10) : pageCount;
    } else throw userError(`“${part}” is not a valid page or range.`);
    if (a < 1 || b < 1 || a > pageCount || b > pageCount) throw userError(`“${part}” is outside this document (1–${pageCount}).`);
    const g = [];
    if (a <= b) for (let i = a; i <= b; i++) g.push(i);
    else for (let i = a; i >= b; i--) g.push(i);
    groups.push(g);
  }
  return groups;
}

export function uniquePages(groups) {
  return [...new Set(groups.flat())];
}

export function nextFrame() {
  // Yield so the UI can paint. rAF is paused in hidden tabs, so a timeout backs it up.
  return new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 50); });
}

export function hexToRgb01(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '#000000');
  if (!m) return { r: 0, g: 0, b: 0 };
  return { r: parseInt(m[1], 16) / 255, g: parseInt(m[2], 16) / 255, b: parseInt(m[3], 16) / 255 };
}

// Standard PDF fonts only cover WinAnsi; replace anything else so drawing never throws.
const WIN_ANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
export function toWinAnsi(text) {
  let out = '';
  for (const ch of String(text)) {
    const c = ch.codePointAt(0);
    if (c === 10 || c === 13 || c === 9) out += ' ';
    else if ((c >= 32 && c <= 126) || (c >= 160 && c <= 255) || WIN_ANSI_EXTRA.includes(ch)) out += ch;
    else {
      const n = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
      out += n.length && n.codePointAt(0) < 127 ? n : '?';
    }
  }
  return out;
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode image.'))), type, quality));
}

export async function blobToBytes(blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('This image could not be read.'));
    img.src = src;
  });
}

export async function fileToImage(file) {
  const url = URL.createObjectURL(file);
  try {
    return await loadImage(url);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

export function debounce(fn, ms = 200) {
  let id;
  return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); };
}

/** An error whose message is meant for the user (shown as-is, not logged as a bug). */
function userError(msg) {
  const e = new Error(msg);
  e.friendly = true;
  return e;
}
