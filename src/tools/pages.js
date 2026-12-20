// Pages & Merge: merge, split, organize, reorder, remove, extract, rotate.
import { PDFDocument, degrees, PageSizes } from 'pdf-lib';
import { h, baseName, parseRanges, uniquePages } from '../lib/util.js';
import { openPdfLib, renderThumb, savePdf, FriendlyError } from '../lib/pdf.js';
import { segmented, number, text, checkbox, note } from '../ui.js';
import { pageGrid, fileList, docFor, bytesFor, stageBar, pdfOut } from './common.js';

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
export const splitPdf = {
  async setup(ctx) {
    const f = ctx.files[0];
    const doc = await docFor(f);
    const n = doc.numPages;
    const entries = await entriesFor(f);
    const grid = pageGrid(entries, {});
    ctx.onCleanup(() => grid.destroy());
    ctx.stage.append(stageBar([h('span', { class: 'stage-title' }, `${f.name} · ${plural(n, "page")}`)], []), grid.el);

    const rangesBox = text('Page ranges (each range becomes a file)', n > 1 ? `1-${Math.ceil(n / 2)}, ${Math.ceil(n / 2) + 1}-${n}` : '1', { hint: 'Example: 1-3, 4-6, 7' });
    const everyBox = number('Pages per file', Math.min(2, n), { min: 1, max: n });
    const modeInfo = h('div');
    const mode = segmented('Split mode', [['ranges', 'Custom ranges'], ['every', 'Every N pages'], ['single', 'Single pages']], 'ranges', (m) => show(m));
    const show = (m) => {
      rangesBox.el.hidden = m !== 'ranges';
      everyBox.el.hidden = m !== 'every';
      modeInfo.replaceChildren(m === 'single' ? note(`Creates ${n} files, one per page, bundled in a ZIP.`) : '');
    };
    ctx.opts.append(mode.el, rangesBox.el, everyBox.el, modeInfo);
    show('ranges');

    ctx.action('Split PDF', async () => {
      if (n < 2 && mode.get() !== 'ranges') throw new FriendlyError('This PDF has only one page, so there is nothing to split.');
      let groups;
      if (mode.get() === 'ranges') groups = parseRanges(rangesBox.get(), n);
      else if (mode.get() === 'every') {
        const k = Math.round(everyBox.get());
        groups = [];
        for (let i = 1; i <= n; i += k) groups.push(Array.from({ length: Math.min(k, n - i + 1) }, (_, j) => i + j));
      } else groups = Array.from({ length: n }, (_, i) => [i + 1]);
      const src = await libFor(f);
      const outs = [];
      for (let gi = 0; gi < groups.length; gi++) {
        const g = groups[gi];
        const out = await PDFDocument.create();
        const pages = await out.copyPages(src, g.map((p) => p - 1));
        pages.forEach((p) => out.addPage(p));
        const label = g.length === 1 ? `${g[0]}` : `${g[0]}-${g[g.length - 1]}`;
        outs.push(pdfOut(await savePdf(out), `${baseName(f.name)}_${label}.pdf`));
        ctx.progress((gi + 1) / groups.length, `Creating file ${gi + 1} of ${groups.length}…`);
      }
      ctx.done(outs, { summary: `${outs.length} file${outs.length > 1 ? 's' : ''} created.`, zipName: baseName(f.name) + '_split' });
    });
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
