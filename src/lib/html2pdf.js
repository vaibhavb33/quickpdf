// Render HTML into a PDF entirely in the browser.
// Each page is rasterized with html2canvas for visual fidelity, and an invisible text
// layer is placed on top (positions measured from the DOM) so text stays selectable/searchable.
import html2canvas from 'html2canvas';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { canvasToBlob, blobToBytes, nextFrame } from './util.js';
import { drawInvisibleText } from './pdf.js';

const PX2PT = 0.75; // 96 dpi CSS px -> 72 dpi points

export const PAGE_SIZES = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  legal: [612, 1008],
  a3: [841.89, 1190.55],
  a5: [419.53, 595.28],
};

/** Remove scripts and inline handlers: the frame is sandboxed anyway, this just keeps it quiet and inert. */
function stripScripts(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, noscript, iframe, object, embed').forEach((el) => el.remove());
  doc.querySelectorAll('*').forEach((el) => {
    for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name) || (/^(href|src|action)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
    }
  });
  return '<!DOCTYPE html>' + doc.documentElement.outerHTML;
}

async function makeFrame(html, widthPx, heightPx) {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: 'fixed', left: '-20000px', top: '0', width: widthPx + 'px', height: (heightPx || 1200) + 'px', border: '0', opacity: '1', pointerEvents: 'none' });
  document.body.append(frame);
  await new Promise((res) => {
    frame.addEventListener('load', res, { once: true });
    frame.srcdoc = stripScripts(html);
  });
  const doc = frame.contentDocument;
  // Wait for images and fonts.
  const imgs = [...doc.images];
  await Promise.all(imgs.map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; setTimeout(r, 8000); }))));
  if (doc.fonts && doc.fonts.ready) { try { await Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 3000))]); } catch { /* ignore */ } }
  await nextFrame();
  return frame;
}

/** Collect word boxes (document coordinates) for the invisible text layer. */
function collectWords(doc, root) {
  const words = [];
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = doc.createRange();
  const win = doc.defaultView;
  let node;
  while ((node = walker.nextNode())) {
    const txt = node.nodeValue;
    if (!txt || !txt.trim()) continue;
    const parent = node.parentElement;
    if (!parent) continue;
    const cs = win.getComputedStyle(parent);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const re = /\S+/g;
    let m;
    while ((m = re.exec(txt))) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      const rects = range.getClientRects();
      if (!rects.length) continue;
      const r = rects[0];
      if (r.width < 0.5 || r.height < 0.5) continue;
      words.push({ s: m[0], x: r.left + win.scrollX, y: r.top + win.scrollY, w: r.width, h: r.height });
    }
  }
  return words;
}

/** Atoms that should not be cut by a page break (lines, images, table rows). */
function collectAtoms(doc, words) {
  const atoms = words.map((w) => [w.y, w.y + w.h]);
  const win = doc.defaultView;
  doc.querySelectorAll('img, svg, tr, .keep, canvas, hr, li').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.height > 0) atoms.push([r.top + win.scrollY, r.bottom + win.scrollY]);
  });
  return atoms;
}

function pageBreaks(totalH, pageH, atoms) {
  const breaks = [0];
  let y = 0;
  while (y + pageH < totalH - 1) {
    let cand = y + pageH;
    for (let guard = 0; guard < 50; guard++) {
      let moved = false;
      for (const [a, b] of atoms) {
        if (a < cand && b > cand && b - a < pageH * 0.9 && a > y + 20) { cand = a; moved = true; }
      }
      if (!moved) break;
    }
    if (cand <= y + 20) cand = y + pageH; // atom taller than a page: cut it
    breaks.push(cand);
    y = cand;
  }
  breaks.push(totalH);
  return breaks;
}

async function drawPage(pdf, font, canvas, words, { pageW, pageH, margin, scalePt, offX, offY, ox = 0 }) {
  const jpg = await pdf.embedJpg(await blobToBytes(await canvasToBlob(canvas, 'image/jpeg', 0.82)));
  const page = pdf.addPage([pageW, pageH]);
  const drawW = canvas._cssW * scalePt;
  const drawH = canvas._cssH * scalePt;
  page.drawImage(jpg, { x: margin + ox, y: pageH - margin - drawH, width: drawW, height: drawH });
  for (const w of words) {
    const size = Math.max(1, w.h * scalePt * 0.8);
    try {
      drawInvisibleText(page, font, w.s, margin + ox + (w.x - offX) * scalePt, pageH - margin - (w.y - offY + w.h * 0.8) * scalePt, size, w.w * scalePt);
    } catch { /* skip glyph issues */ }
  }
  canvas.width = canvas.height = 0;
}

/**
 * Flowing document -> paginated PDF.
 * opts: { html (full document), page: [w,h] pt, margin pt, fitWidth, onProgress }
 */
export async function flowToPdf({ html, page = PAGE_SIZES.a4, margin = 40, fitWidth = true, onProgress = () => {} }) {
  const [pageW, pageH] = page;
  const contentWpt = pageW - margin * 2;
  const contentHpt = pageH - margin * 2;
  let widthPx = Math.round(contentWpt / PX2PT);
  let frame = await makeFrame(html, widthPx, 1200);
  try {
    let doc = frame.contentDocument;
    let scrollW = Math.ceil(doc.documentElement.scrollWidth);
    if (fitWidth && scrollW > widthPx + 2) {
      // Content is wider than the page: lay it out wider and scale it down to fit.
      widthPx = Math.min(scrollW, 6000);
      frame.style.width = widthPx + 'px';
      await nextFrame();
      scrollW = widthPx;
    }
    const scalePt = contentWpt / widthPx;
    const pageHpx = contentHpt / scalePt;
    // Measure with a tiny viewport: scrollHeight is never less than the viewport height,
    // so a tall frame would make short documents look long (and add blank pages).
    frame.style.height = '10px';
    await nextFrame();
    const totalH = Math.max(1, Math.ceil(Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight)));
    frame.style.height = totalH + 'px';
    await nextFrame();
    const words = collectWords(doc, doc.body);
    const breaks = pageBreaks(totalH, pageHpx, collectAtoms(doc, words));
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const n = breaks.length - 1;
    const renderScale = Math.min(2, 3000 / widthPx * 1.0) || 1.5;
    for (let i = 0; i < n; i++) {
      const y0 = breaks[i], y1 = breaks[i + 1];
      const hgt = Math.max(1, Math.ceil(y1 - y0));
      const canvas = await html2canvas(doc.documentElement, {
        x: 0, y: y0, width: widthPx, height: hgt, windowWidth: widthPx, windowHeight: totalH,
        scale: renderScale, backgroundColor: '#ffffff', useCORS: true, logging: false, scrollX: 0, scrollY: 0,
      });
      canvas._cssW = widthPx; canvas._cssH = hgt;
      const pw = words.filter((w) => w.y >= y0 - 1 && w.y + w.h <= y1 + 1);
      await drawPage(pdf, font, canvas, pw, { pageW, pageH, margin, scalePt, offX: 0, offY: y0 });
      onProgress((i + 1) / n);
    }
    return { bytes: await pdf.save({ useObjectStreams: true }), pages: n };
  } finally {
    frame.remove();
  }
}

/**
 * Fixed-size pages (slides) -> PDF, one page per element.
 * opts: { html (document whose body has one .slide per page), slideW, slideH (px), pageW, pageH (pt) }
 */
export async function fixedToPdf({ html, slideW, slideH, pageW, pageH, onProgress = () => {} }) {
  const frame = await makeFrame(html, slideW, slideH);
  try {
    const doc = frame.contentDocument;
    const slides = [...doc.querySelectorAll('.slide')];
    frame.style.height = Math.ceil(doc.documentElement.scrollHeight) + 'px';
    await nextFrame();
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const scalePt = pageW / slideW;
    for (let i = 0; i < slides.length; i++) {
      const el = slides[i];
      const canvas = await html2canvas(el, { scale: Math.min(2, 2400 / slideW), backgroundColor: '#ffffff', useCORS: true, logging: false, width: slideW, height: slideH, windowWidth: slideW });
      canvas._cssW = slideW; canvas._cssH = slideH;
      const r = el.getBoundingClientRect();
      const top = r.top + doc.defaultView.scrollY, left = r.left + doc.defaultView.scrollX;
      const words = collectWords(doc, el).filter((w) => w.y >= top - 1 && w.y <= top + slideH);
      await drawPage(pdf, font, canvas, words, { pageW, pageH, margin: 0, scalePt, offX: left, offY: top });
      onProgress((i + 1) / slides.length);
    }
    return { bytes: await pdf.save({ useObjectStreams: true }), pages: slides.length };
  } finally {
    frame.remove();
  }
}
