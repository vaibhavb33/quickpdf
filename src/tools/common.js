// Shared building blocks for tool modules.
import Sortable from 'sortablejs';
import { h, formatBytes } from '../lib/util.js';
import { renderThumb, openPdfJs } from '../lib/pdf.js';

/** Lazily render thumbnails when they scroll into view. */
export function lazyThumbs(root) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const fn = e.target._render;
      if (fn) fn().catch((err) => { console.warn(err); e.target.textContent = '⚠'; });
    }
  }, { root: null, rootMargin: '300px' });
  return {
    observe(el, render) { el._render = render; io.observe(el); },
    disconnect() { io.disconnect(); },
  };
}

/** Load a PDF.js document for a File, cached on the File object. */
export async function docFor(file) {
  if (!file._bytes) file._bytes = new Uint8Array(await file.arrayBuffer());
  if (!file._doc) file._doc = await openPdfJs(file._bytes);
  return file._doc;
}

export async function bytesFor(file) {
  if (!file._bytes) file._bytes = new Uint8Array(await file.arrayBuffer());
  return file._bytes;
}

/**
 * Page grid. entries: [{ file, index (0-based), rot, blank, deleted, selected, label }]
 * opts: { sortable, selectable, rotate, del, insertBlank, badge, onChange }
 */
export function pageGrid(entries, opts = {}) {
  const grid = h('div', { class: 'pages-grid' });
  const lazy = lazyThumbs(grid);
  let sortable = null;

  const thumbCache = new Map();
  async function thumbFor(e) {
    const key = e.file ? e.file.name + ':' + e.file.size + ':' + e.file.lastModified + ':' + e.index : null;
    if (key && thumbCache.has(key)) {
      const src = thumbCache.get(key);
      const c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      c.getContext('2d').drawImage(src, 0, 0);
      return c;
    }
    const doc = await docFor(e.file);
    const c = await renderThumb(doc, e.index + 1, 200);
    if (key) thumbCache.set(key, c);
    const copy = document.createElement('canvas');
    copy.width = c.width; copy.height = c.height;
    copy.getContext('2d').drawImage(c, 0, 0);
    return copy;
  }

  function applyRot(card, e) {
    const cv = card.querySelector('canvas');
    if (cv) cv.style.transform = `rotate(${e.rot || 0}deg)` + ((e.rot || 0) % 180 ? ' scale(.72)' : '');
  }

  function card(e, i) {
    const img = h('div', { class: 'pg-img' });
    const tools = h('div', { class: 'pg-tools' });
    const c = h('div', {
      class: 'pg' + (e.blank ? ' blank' : '') + (e.deleted ? ' del' : '') + (e.selected ? ' sel' : ''),
      tabindex: opts.selectable ? '0' : null, role: opts.selectable ? 'checkbox' : null, 'aria-checked': opts.selectable ? String(!!e.selected) : null,
    }, img, h('div', { class: 'pg-n' }, e.label || (e.blank ? 'Blank page' : `Page ${e.index + 1}`)), tools);
    c._entry = e;
    if (opts.badge && e.file && !e.blank) c.append(h('span', { class: 'badge', title: e.file.name }, e.file.name));
    if (opts.rotate) {
      tools.append(h('button', { type: 'button', title: 'Rotate left', 'aria-label': 'Rotate left', onclick: (ev) => { ev.stopPropagation(); e.rot = ((e.rot || 0) + 270) % 360; applyRot(c, e); changed(); } }, '⟲'));
      tools.append(h('button', { type: 'button', title: 'Rotate right', 'aria-label': 'Rotate right', onclick: (ev) => { ev.stopPropagation(); e.rot = ((e.rot || 0) + 90) % 360; applyRot(c, e); changed(); } }, '⟳'));
    }
    if (opts.insertBlank) tools.append(h('button', { type: 'button', title: 'Insert blank page after', 'aria-label': 'Insert blank page after', onclick: (ev) => { ev.stopPropagation(); const at = entries.indexOf(e); entries.splice(at + 1, 0, { blank: true, rot: 0, refFile: e.file, refIndex: e.index }); draw(); changed(); } }, '＋'));
    if (opts.del) tools.append(h('button', { type: 'button', title: 'Delete page', 'aria-label': 'Delete page', onclick: (ev) => { ev.stopPropagation(); const at = entries.indexOf(e); entries.splice(at, 1); draw(); changed(); } }, '✕'));
    if (opts.selectable) {
      const toggle = () => { e.selected = !e.selected; c.classList.toggle('sel', e.selected); c.setAttribute('aria-checked', String(e.selected)); changed(); };
      c.addEventListener('click', toggle);
      c.addEventListener('keydown', (ev) => { if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); toggle(); } });
    }
    if (!e.blank) lazy.observe(img, async () => { const cv = await thumbFor(e); img.replaceChildren(cv); applyRot(c, e); });
    return c;
  }

  function changed() { opts.onChange && opts.onChange(entries); }

  function draw() {
    grid.replaceChildren(...entries.map(card));
  }

  if (opts.sortable) {
    sortable = Sortable.create(grid, { delay: 180, delayOnTouchOnly: true, touchStartThreshold: 5,
      animation: 160,
      ghostClass: 'sortable-ghost',
      filter: '.pg-tools button',
      preventOnFilter: false,
      onEnd: () => {
        const order = [...grid.children].map((c) => c._entry);
        entries.splice(0, entries.length, ...order);
        changed();
      },
    });
  }
  draw();
  return {
    el: grid,
    redraw: draw,
    refreshMarks() {
      [...grid.children].forEach((c) => {
        const e = c._entry;
        c.classList.toggle('sel', !!e.selected);
        c.classList.toggle('del', !!e.deleted);
        if (opts.selectable) c.setAttribute('aria-checked', String(!!e.selected));
        applyRot(c, e);
      });
    },
    destroy() { lazy.disconnect(); sortable && sortable.destroy(); },
  };
}

/** Sortable list of files with a thumbnail, used by merge and image tools. */
export function fileList(ctx, { thumb, sub, onChange } = {}) {
  const ul = h('ul', { class: 'file-list' });
  const lazy = lazyThumbs(ul);
  const draw = () => {
    ul.replaceChildren(...ctx.files.map((f) => {
      const th = h('div', { class: 'thumb' }, '…');
      const subEl = h('div', { class: 'fi-sub' }, formatBytes(f.size));
      const li = h('li', { class: 'file-item' },
        h('span', { class: 'handle', title: 'Drag to reorder', 'aria-hidden': 'true' }, '⠿'),
        th,
        h('div', { class: 'fi-meta' }, h('div', { class: 'fi-name', title: f.name }, f.name), subEl),
        h('button', { type: 'button', class: 'x-btn', 'aria-label': 'Remove ' + f.name, onclick: () => { ctx.setFiles(ctx.files.filter((x) => x !== f)); } }, '✕'));
      li._file = f;
      if (thumb) lazy.observe(th, async () => { th.replaceChildren(await thumb(f)); });
      if (sub) sub(f).then((s) => { subEl.textContent = `${formatBytes(f.size)} · ${s}`; }).catch((e) => { subEl.textContent = e.message || 'Could not read file'; subEl.style.color = 'var(--bad)'; });
      return li;
    }));
    onChange && onChange();
  };
  Sortable.create(ul, { delay: 180, delayOnTouchOnly: true, touchStartThreshold: 5,
    animation: 160, handle: '.file-item', ghostClass: 'sortable-ghost', filter: '.x-btn', preventOnFilter: false,
    onEnd: () => { const order = [...ul.children].map((li) => li._file); ctx.setFiles(order); },
  });
  ctx.onFiles(draw);
  draw();
  ctx.onCleanup(() => lazy.disconnect());
  return ul;
}

export function stageBar(left, right) {
  return h('div', { class: 'stage-bar' }, h('div', { class: 'grp' }, left), h('div', { class: 'grp' }, right));
}

export function pdfOut(bytes, name) {
  return { blob: new Blob([bytes], { type: 'application/pdf' }), name };
}
