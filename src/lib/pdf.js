// PDF.js (render/read) and pdf-lib (write) helpers.
// The legacy build carries polyfills, so older phones and tablets (Safari before 17.4) can open PDFs too.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import {
  PDFDocument, PDFName, pushGraphicsState, popGraphicsState, beginText, endText, setFontAndSize,
  setTextRenderingMode, TextRenderingMode, setTextMatrix, showText, setCharacterSqueeze,
} from 'pdf-lib';
import { toWinAnsi } from './util.js';

/**
 * Draw invisible (render mode 3) text so it can be selected and searched but is never seen.
 * `width` (optional) stretches the text horizontally to cover exactly that many points.
 */
export function drawInvisibleText(page, font, text, x, y, size, width, angle = 0) {
  const s = toWinAnsi(text);
  if (!s.trim()) return;
  if (!page._qFontKeys) page._qFontKeys = new Map();
  let key = page._qFontKeys.get(font);
  if (!key) {
    key = page.node.newFontDictionary(font.name, font.ref);
    page._qFontKeys.set(font, key);
  }
  let squeeze = 100;
  if (width) {
    const natural = font.widthOfTextAtSize(s, size);
    if (natural > 0) squeeze = Math.max(10, Math.min(1000, (width / natural) * 100));
  }
  page.pushOperators(
    pushGraphicsState(), beginText(), setFontAndSize(key, size), setTextRenderingMode(TextRenderingMode.Invisible),
    setCharacterSqueeze(squeeze), setTextMatrix(Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), x, y), showText(font.encodeText(s)), endText(), popGraphicsState(),
  );
}
export { PDFName };

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
export { pdfjs };

export class FriendlyError extends Error {
  constructor(msg) { super(msg); this.name = 'FriendlyError'; this.friendly = true; }
}

/** Open with PDF.js. Always pass a copy: PDF.js transfers (detaches) the buffer. */
export async function openPdfJs(bytes, password) {
  try {
    const task = pdfjs.getDocument({ data: bytes.slice(), password, isEvalSupported: false });
    return await task.promise;
  } catch (e) {
    if (e && e.name === 'PasswordException') {
      throw new FriendlyError(password ? 'That password is not correct.' : 'This PDF is password-protected. Open it with Unlock PDF first.');
    }
    if (e && e.name === 'InvalidPDFException') throw new FriendlyError('This file is not a valid PDF or is badly damaged. Try Repair PDF.');
    throw e;
  }
}

/** Release a pdf.js document (v6 destroys through its loading task). Never throws. */
export async function closePdf(d) {
  try { if (d && d.loadingTask) await d.loadingTask.destroy(); else if (d && d.destroy) await d.destroy(); } catch { /* ignore */ }
}

/** Open with pdf-lib for editing; encrypted files get a clear message. */
export async function openPdfLib(bytes, opts = {}) {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false, ...opts });
  } catch (e) {
    const msg = String(e && e.message);
    if (/encrypted/i.test(msg)) throw new FriendlyError('This PDF is encrypted. Remove its password with Unlock PDF first.');
    if (/No PDF header|Failed to parse|Expected instance/i.test(msg)) throw new FriendlyError('This file is not a valid PDF or is damaged. Try Repair PDF.');
    throw e;
  }
}

export async function renderPageToCanvas(page, scale, canvas) {
  const viewport = page.getViewport({ scale });
  const c = canvas || document.createElement('canvas');
  c.width = Math.max(1, Math.floor(viewport.width));
  c.height = Math.max(1, Math.floor(viewport.height));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, canvas: c, viewport }).promise;
  return c;
}

/** Render page `n` (1-based) so its longest side is about `px` pixels. */
export async function renderThumb(doc, n, px = 220) {
  const page = await doc.getPage(n);
  const vp = page.getViewport({ scale: 1 });
  const scale = px / Math.max(vp.width, vp.height);
  const c = await renderPageToCanvas(page, scale);
  page.cleanup();
  return c;
}

/** Extract text per page, returned as [{page, text, items}]. Lines are rebuilt from positions. */
export async function extractText(doc, onProgress) {
  const out = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const items = tc.items.filter((it) => typeof it.str === 'string');
    let text = '';
    let lastY = null;
    for (const it of items) {
      const y = it.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > Math.max(2, (it.height || 10) * 0.5)) text += '\n';
      else if (text && !text.endsWith(' ') && !text.endsWith('\n') && it.str && !it.str.startsWith(' ')) text += ' ';
      text += it.str;
      if (it.hasEOL) { text += '\n'; lastY = null; } else lastY = y;
    }
    out.push({ page: i, text: text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), items, viewport: page.getViewport({ scale: 1 }) });
    page.cleanup();
    onProgress && onProgress(i / doc.numPages);
  }
  return out;
}

export async function savePdf(doc) {
  return doc.save({ useObjectStreams: true });
}

export function isPdfBytes(bytes) {
  const head = new TextDecoder().decode(bytes.slice(0, 1024));
  return head.includes('%PDF-');
}
