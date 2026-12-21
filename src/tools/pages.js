// Pages & Merge: merge, split, organize, reorder, remove, extract, rotate.
import { PDFDocument, degrees, PageSizes } from 'pdf-lib';
import { h, baseName, parseRanges, uniquePages } from '../lib/util.js';
import { openPdfLib, renderThumb, savePdf, FriendlyError } from '../lib/pdf.js';
import { segmented, number, text, checkbox, note } from '../ui.js';
import { pageGrid, fileList, docFor, bytesFor, stageBar, pdfOut, lazyThumbs } from './common.js';

/** "1 page", "3 pages". */
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const libCache = new WeakMap();
async function libFor(file) {
  if (!libCache.has(file)) libCache.set(file, openPdfLib(await bytesFor(file), { ignoreEncryption: false }));
  return libCache.get(file);
}

/** Build a PDF from entries [{file, index, rot, blank}]. */
async function buildFromEntries(entries, onProgress) {
  const out = await PDFDocument.create();
  const live = entries.filter((e) => !e.deleted);
  if (!live.length) throw new FriendlyError('There are no pages left to save.');
  // Copy all pages of each source document in ONE copyPages call, so shared resources
  // (fonts, images) are copied once instead of once per page.
  const queues = new Map();
  for (const e of live) {
    if (e.blank) continue;
    if (!queues.has(e.file)) queues.set(e.file, []);
    queues.get(e.file).push(e.index);
  }
  for (const [file, idx] of queues) {
    const src = await libFor(file);
    queues.set(file, await out.copyPages(src, idx));
  }
  for (let i = 0; i < live.length; i++) {
    const e = live[i];
    if (e.blank) {
      let size = PageSizes.A4;
      const ref = e.refFile || (live[i - 1] && live[i - 1].file);
      if (ref) {
        const src = await libFor(ref);
        const p = src.getPage(Math.min(e.refIndex ?? 0, src.getPageCount() - 1));
        const { width, height } = p.getSize();
        size = [width, height];
      }
      const page = out.addPage(size);
      if (e.rot) page.setRotation(degrees(e.rot));
    } else {
      const page = queues.get(e.file).shift();
      const base = page.getRotation().angle || 0;
      page.setRotation(degrees(((base + (e.rot || 0)) % 360 + 360) % 360));
      out.addPage(page);
    }
    onProgress && onProgress((i + 1) / live.length);
  }
  return savePdf(out);
}

async function entriesFor(file) {
  const doc = await docFor(file);
  return Array.from({ length: doc.numPages }, (_, i) => ({ file, index: i, rot: 0 }));
}

function selectionSync(entries, grid, input, key = 'selected') {
  // Keep the range text box and the clicked thumbnails in sync.
  const toText = () => {
    const nums = entries.map((e, i) => (e[key] ? i + 1 : 0)).filter(Boolean);
    const parts = [];
    for (let i = 0; i < nums.length; i++) {
      let j = i;
      while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
      parts.push(i === j ? `${nums[i]}` : `${nums[i]}-${nums[j]}`);
      i = j;
    }
    input.value = parts.join(', ');
  };
  input.addEventListener('change', () => {
    if (!input.value.trim()) { entries.forEach((e) => { e[key] = false; }); grid.refreshMarks(); return; }
    try {
      const set = new Set(uniquePages(parseRanges(input.value, entries.length)));
      entries.forEach((e, i) => { e[key] = set.has(i + 1); });
      grid.refreshMarks();
    } catch (err) { input.setCustomValidity(err.message); input.reportValidity(); setTimeout(() => input.setCustomValidity(''), 2500); }
  });
  return toText;
}

// ---------------- Merge ----------------
export const mergePdf = {
  async setup(ctx) {
    const blankBetween = checkbox('Insert a blank page between files');
    const countEl = h('span', { class: 'stage-title' });
    const list = fileList(ctx, {
      thumb: async (f) => renderThumb(await docFor(f), 1, 90),
      sub: async (f) => plural((await docFor(f)).numPages, "page"),
      onChange: () => {
        countEl.textContent = `${ctx.files.length} files`;
        ctx.setActionEnabled(ctx.files.length >= 2);
      },
    });
    ctx.stage.append(
      stageBar([countEl], [
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => ctx.setFiles([...ctx.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))) }, 'Sort A→Z'),
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => ctx.setFiles([...ctx.files].reverse()) }, 'Reverse'),
        h('button', { type: 'button', class: 'btn primary small', onclick: () => ctx.pickMore() }, '+ Add PDFs')]),
      list);
    countEl.textContent = `${ctx.files.length} files`;
    ctx.opts.append(note('Drag files to set the order. Pages are copied without re-encoding, so quality is untouched.'), blankBetween.el);
    ctx.action('Merge PDF', async () => {
      if (ctx.files.length < 2) throw new FriendlyError('Add at least 2 PDF files to merge.');
      const entries = [];
      for (const f of ctx.files) {
        const ents = await entriesFor(f);
        if (blankBetween.get() && entries.length) entries.push({ blank: true, refFile: f, refIndex: 0 });
        entries.push(...ents);
      }
      const bytes = await buildFromEntries(entries, (p) => ctx.progress(p, 'Merging pages…'));
      ctx.done([pdfOut(bytes, 'merged.pdf')], { summary: `${plural(ctx.files.length, "file")}, ${plural(entries.filter((e) => !e.blank).length, "page")}.` });
    });
    ctx.setActionEnabled(ctx.files.length >= 2);
  },
};

// ---------------- Split ----------------
// The stage shows the files the split will create, page by page. A cut between two pages
// splits a file there, "Join" undoes it, and the range box, the mode and the button all follow.
const SCISSORS = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/></svg>';

/** [1,2,3] → "1-3", [7] → "7", [5,4,3] → "5-3". Only runs of +1 or -1 steps are expressible. */
function rangeText(g) {
  if (g.length === 1) return String(g[0]);
  return `${g[0]}-${g[g.length - 1]}`;
}
const isRun = (g) => g.every((p, i) => i === 0 || Math.abs(p - g[i - 1]) === 1 && Math.sign(p - g[i - 1]) === Math.sign(g[1] - g[0]));
const pagesLabel = (g) => (g.length === 1 ? `page ${g[0]}` : `pages ${g[0]}–${g[g.length - 1]}`);

export const splitPdf = {
  async setup(ctx) {
    const f = ctx.files[0];
    const doc = await docFor(f);
    const n = doc.numPages;

    // One render per page, copied into whichever file cards show it.
    const thumbs = new Map();
    const thumb = async (p) => {
      if (!thumbs.has(p)) thumbs.set(p, renderThumb(doc, p, 160));
      const src = await thumbs.get(p);
      const c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      c.getContext('2d').drawImage(src, 0, 0);
      return c;
    };
    let lazy = null;
    ctx.onCleanup(() => lazy && lazy.disconnect());

    const half = Math.ceil(n / 2);
    const rangesBox = text('Page ranges', n > 1 ? `1-${half}, ${half + 1}-${n}` : '1', { hint: 'Each range becomes one file, for example 1-3, 4-6, 9' });
    const everyBox = number('Pages per file', Math.min(2, n), { min: 1, max: n, onInput: () => update() });
    const rangeErr = h('p', { class: 'field-err', role: 'alert', hidden: true });
    rangesBox.el.append(rangeErr);
    const summary = h('p', { class: 'sp-sum', 'aria-live': 'polite' });
    const mode = segmented('Split by', [['ranges', 'Custom'], ['every', 'Fixed size'], ['single', 'Every page']], 'ranges', () => update());
    ctx.opts.append(mode.el, rangesBox.el, everyBox.el, summary);

    let timer = 0;
    rangesBox.input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 250); });
    rangesBox.input.addEventListener('change', () => { clearTimeout(timer); update(); });

    const title = h('span', { class: 'stage-title' });
    const files = h('div', { class: 'sp-files' });
    ctx.stage.append(stageBar([title], [h('span', { class: 'sp-tip' }, 'Click', h('span', { class: 'sp-tip-ic', html: SCISSORS }), 'between pages to cut')]), files);

    let groups = [];
    function compute() {
      const m = mode.get();
      if (m === 'every') {
        const k = Math.max(1, Math.min(n, Math.round(everyBox.get()) || 1));
        const out = [];
        for (let i = 1; i <= n; i += k) out.push(Array.from({ length: Math.min(k, n - i + 1) }, (_, j) => i + j));
        return out;
      }
      if (m === 'single') return Array.from({ length: n }, (_, i) => [i + 1]);
      return parseRanges(rangesBox.get(), n);
    }

    // Turn the current groups into custom ranges, so cuts and joins work from any mode.
    function commit(next) {
      rangesBox.set(next.map(rangeText).join(', '));
      if (mode.get() !== 'ranges') mode.set('ranges'); // set() fires update()
      else update();
    }

    function update() {
      const m = mode.get();
      rangesBox.el.hidden = m !== 'ranges';
      everyBox.el.hidden = m !== 'every';
      try {
        groups = compute();
        rangeErr.hidden = true;
        rangesBox.input.removeAttribute('aria-invalid');
      } catch (err) {
        rangeErr.textContent = err.message;
        rangeErr.hidden = false;
        rangesBox.input.setAttribute('aria-invalid', 'true');
        ctx.setActionEnabled(false);
        return;
      }
      const used = new Set(groups.flat());
      const left = Array.from({ length: n }, (_, i) => i + 1).filter((p) => !used.has(p));
      const k = groups.length;
      title.textContent = `${f.name} · ${plural(n, 'page')} → ${plural(k, 'file')}`;
      summary.textContent = left.length ? `${plural(k, 'file')}. ${plural(left.length, 'page')} not included.` : `${plural(k, 'file')}, every page included.`;
      ctx.action(k === 1 ? 'Create 1 file' : `Split into ${k} files`, run);
      ctx.setActionEnabled(n > 1 || m === 'ranges');
      draw(left);
    }

    function card(g, gi, off) {
      const pages = h('div', { class: 'sp-pages' });
      g.forEach((p, i) => {
        const img = h('span', { class: 'sp-img' });
        pages.append(h('figure', { class: 'sp-pg' }, img, h('figcaption', {}, String(p))));
        lazy.observe(img, async () => img.replaceChildren(await thumb(p)));
        if (!off && i < g.length - 1 && Math.abs(g[i + 1] - p) === 1) {
          pages.append(h('button', {
            type: 'button', class: 'sp-cut', html: SCISSORS, title: `Cut after page ${p}`, 'aria-label': `Cut after page ${p}`,
            onclick: () => commit([...groups.slice(0, gi), g.slice(0, i + 1), g.slice(i + 1), ...groups.slice(gi + 1)]),
          }));
        }
      });
      const prev = groups[gi - 1];
      const canJoin = !off && prev && isRun([...prev, ...g]);
      return h('section', { class: 'sp-file' + (off ? ' off' : '') },
        h('header', { class: 'sp-head' },
          h('b', {}, off ? 'Not included' : `File ${gi + 1}`),
          h('span', { class: 'sp-meta' }, off ? left2text(g) : `${pagesLabel(g)} · ${plural(g.length, 'page')}`),
          canJoin ? h('button', { type: 'button', class: 'link sp-join', onclick: () => commit([...groups.slice(0, gi - 1), [...prev, ...g], ...groups.slice(gi + 1)]) }, 'Join with file ' + gi) : null,
          off ? h('button', { type: 'button', class: 'link sp-join', onclick: () => commit([...groups, ...runs(g)]) }, 'Add as files') : null),
        pages);
    }
    function runs(list) {
      const out = [];
      for (const p of list) { const r = out[out.length - 1]; if (r && p === r[r.length - 1] + 1) r.push(p); else out.push([p]); }
      return out;
    }
    const left2text = (list) => 'pages ' + runs(list).map(rangeText).join(', ').replaceAll('-', '–');

    function draw(left) {
      lazy && lazy.disconnect();
      lazy = lazyThumbs(files);
      const cards = groups.map((g, gi) => card(g, gi, false));
      if (left.length) cards.push(card(left, groups.length, true));
      files.replaceChildren(...cards);
    }

    async function run() {
      if (n < 2 && mode.get() !== 'ranges') throw new FriendlyError('This PDF has only one page, so there is nothing to split.');
      const list = compute();
      const src = await libFor(f);
      const outs = [];
      for (let gi = 0; gi < list.length; gi++) {
        const g = list[gi];
        const out = await PDFDocument.create();
        const pages = await out.copyPages(src, g.map((p) => p - 1));
        pages.forEach((p) => out.addPage(p));
        outs.push(pdfOut(await savePdf(out), `${baseName(f.name)}_${rangeText(g)}.pdf`));
        ctx.progress((gi + 1) / list.length, `Creating file ${gi + 1} of ${list.length}…`);
      }
      ctx.done(outs, { summary: `${plural(outs.length, 'file')} created.`, zipName: baseName(f.name) + '_split' });
    }

    update();
  },
};

// ---------------- Organize / Reorder / Rotate ----------------
function arrangeTool({ multi, rotate, del, insert, label, extraBar, suffix, noReverse }) {
  return {
    async setup(ctx) {
      let entries = [];
      for (const f of ctx.files) entries.push(...(await entriesFor(f)));
      const original = entries.map((e) => ({ ...e }));
      let grid = null;
      const info = h('span', { class: 'stage-title' });
      const update = () => {
        const live = entries.filter((e) => !e.deleted);
        info.textContent = plural(live.length, "page") + (multi && ctx.files.length > 1 ? ` from ${ctx.files.length} files` : '');
        ctx.setActionEnabled(live.length > 0);
      };
      const mount = () => {
        if (grid) grid.destroy();
        grid = pageGrid(entries, { sortable: true, rotate, del, insertBlank: insert, badge: multi && ctx.files.length > 1, onChange: update });
        gridHolder.replaceChildren(grid.el);
        update();
      };
      const gridHolder = h('div');
      const barRight = [];
      if (rotate) {
        barRight.push(h('button', { type: 'button', class: 'btn ghost small', onclick: () => { entries.forEach((e) => { e.rot = ((e.rot || 0) + 270) % 360; }); grid.refreshMarks(); } }, '⟲ All'));
        barRight.push(h('button', { type: 'button', class: 'btn ghost small', onclick: () => { entries.forEach((e) => { e.rot = ((e.rot || 0) + 90) % 360; }); grid.refreshMarks(); } }, '⟳ All'));
      }
      if (!noReverse) barRight.push(h('button', { type: 'button', class: 'btn ghost small', onclick: () => { entries.reverse(); mount(); } }, 'Reverse'));
      barRight.push(h('button', { type: 'button', class: 'btn ghost small', onclick: () => { entries = original.map((e) => ({ ...e })); mount(); } }, 'Reset'));
      if (multi) barRight.push(h('button', { type: 'button', class: 'btn primary small', onclick: () => ctx.pickMore() }, '+ Add PDF'));
      if (extraBar) barRight.push(...extraBar);
      ctx.stage.append(stageBar([info], barRight), gridHolder);
      mount();
      if (multi) {
        ctx.onFiles(async (files) => {
          const known = new Set(entries.map((e) => e.file));
          for (const f of files) {
            if (!known.has(f)) {
              try {
                const add = await entriesFor(f);
                entries.push(...add);
                original.push(...add.map((e) => ({ ...e })));
              } catch (e) { ctx.toast(`${f.name}: ${e.message}`); }
            }
          }
          mount();
        });
      }
      ctx.onCleanup(() => grid && grid.destroy());
      ctx.opts.append(note(rotate && !del ? 'Use the arrows on each page, or rotate all pages at once. The rotation is saved permanently.' : 'Drag pages to reorder.' + (rotate ? ' Hover a page to rotate' + (del ? ', delete' : '') + (insert ? ' or insert a blank page after it' : '') + '.' : '')));
      ctx.action(label, async () => {
        const bytes = await buildFromEntries(entries, (p) => ctx.progress(p, 'Saving pages…'));
        const name = ctx.files.length > 1 ? 'organized.pdf' : `${baseName(ctx.files[0].name)}_${suffix}.pdf`;
        ctx.done([pdfOut(bytes, name)], { summary: `${entries.filter((e) => !e.deleted).length} page${entries.filter((e) => !e.deleted).length === 1 ? '' : 's'} saved.` });
      });
    },
  };
}

export const organizePdf = arrangeTool({ multi: true, rotate: true, del: true, insert: true, label: 'Save PDF', suffix: 'organized' });
export const reorderPdfPages = arrangeTool({ multi: false, rotate: false, del: false, insert: false, label: 'Save PDF', suffix: 'reordered' });
export const rotatePdf = arrangeTool({ multi: false, rotate: true, del: false, insert: false, label: 'Rotate & save PDF', suffix: 'rotated', noReverse: true });

// ---------------- Remove / Extract ----------------
function pickTool(kind) {
  return {
    async setup(ctx) {
      const f = ctx.files[0];
      const entries = await entriesFor(f);
      const n = entries.length;
      const key = kind === 'remove' ? 'deleted' : 'selected';
      const rangeInput = text(kind === 'remove' ? 'Pages to remove' : 'Pages to extract', '', { placeholder: 'e.g. 1, 3-5' });
      const info = h('span', { class: 'stage-title' });
      let toText = () => {};
      const grid = pageGrid(entries, {
        selectable: true,
        onChange: () => {
          if (kind === 'remove') entries.forEach((e) => { e.deleted = !!e.selected; });
          grid && grid.refreshMarks();
          toText();
          update();
        },
      });
      // For remove, "selected" is mirrored into "deleted" so the X mark shows.
      const update = () => {
        const k = entries.filter((e) => e.selected).length;
        info.textContent = kind === 'remove' ? `${k} of ${n} pages marked for removal` + (k === n ? ' — leave at least one' : '') : `${k} of ${n} pages selected`;
        ctx.setActionEnabled(kind === 'remove' ? k > 0 && k < n : k > 0);
      };
      toText = selectionSync(entries, grid, rangeInput.input, 'selected');
      rangeInput.input.addEventListener('change', () => { if (kind === 'remove') { entries.forEach((e) => { e.deleted = !!e.selected; }); grid.refreshMarks(); } update(); });
      ctx.onCleanup(() => grid.destroy());
      const selAll = () => { entries.forEach((e) => { e.selected = true; if (kind === 'remove') e.deleted = true; }); grid.refreshMarks(); toText(); update(); };
      const selNone = () => { entries.forEach((e) => { e.selected = false; e.deleted = false; }); grid.refreshMarks(); toText(); update(); };
      const selOdd = (odd) => { entries.forEach((e, i) => { e.selected = (i % 2 === 0) === odd; if (kind === 'remove') e.deleted = e.selected; }); grid.refreshMarks(); toText(); update(); };
      ctx.stage.append(stageBar([info], [
        h('button', { type: 'button', class: 'btn ghost small', onclick: selAll }, 'All'),
        h('button', { type: 'button', class: 'btn ghost small', onclick: selNone }, 'None'),
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => selOdd(true) }, 'Odd'),
        h('button', { type: 'button', class: 'btn ghost small', onclick: () => selOdd(false) }, 'Even')]), grid.el);
      ctx.opts.append(note(kind === 'remove' ? 'Click the pages you want to delete, or type them below.' : 'Click the pages you want to keep, or type them below.'), rangeInput.el);
      let separate = null;
      if (kind === 'extract') {
        separate = segmented('Save as', [['one', 'One PDF'], ['each', 'Separate PDFs']], 'one');
        ctx.opts.append(separate.el);
      }
      update();
      ctx.action(kind === 'remove' ? 'Remove pages' : 'Extract pages', async () => {
        const chosen = entries.filter((e) => e.selected);
        if (kind === 'remove') {
          if (!chosen.length) throw new FriendlyError('Select at least one page to remove.');
          if (chosen.length === n) throw new FriendlyError('You can’t remove every page. Leave at least one.');
          const bytes = await buildFromEntries(entries.filter((e) => !e.selected).map((e) => ({ ...e, deleted: false })), (p) => ctx.progress(p, 'Saving…'));
          ctx.done([pdfOut(bytes, `${baseName(f.name)}_removed.pdf`)], { summary: `Removed ${chosen.length} page${chosen.length > 1 ? 's' : ''}; ${n - chosen.length} remain.` });
        } else {
          if (!chosen.length) throw new FriendlyError('Select at least one page to extract.');
          if (separate.get() === 'each') {
            const outs = [];
            for (let i = 0; i < chosen.length; i++) {
              outs.push(pdfOut(await buildFromEntries([chosen[i]]), `${baseName(f.name)}_page${chosen[i].index + 1}.pdf`));
              ctx.progress((i + 1) / chosen.length, `Page ${i + 1} of ${chosen.length}`);
            }
            ctx.done(outs, { summary: `${outs.length} page${outs.length === 1 ? '' : 's'} extracted.`, zipName: baseName(f.name) + '_pages' });
          } else {
            const bytes = await buildFromEntries(chosen, (p) => ctx.progress(p, 'Saving…'));
            ctx.done([pdfOut(bytes, `${baseName(f.name)}_extract.pdf`)], { summary: `${chosen.length} page${chosen.length > 1 ? 's' : ''} extracted.` });
          }
        }
      });
    },
  };
}

export const removePdfPages = pickTool('remove');
export const extractPdfPages = pickTool('extract');
