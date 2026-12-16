// The shared tool page: upload -> work area (stage + options) -> result.
import { TOOLS, POPULAR, toolById, catColor, fileMatches, acceptAttr, relatedFor, fileExt } from './registry.js';
import { t, toolName, toolDesc } from './i18n.js';
import { h, formatBytes, downloadBlob, zipFiles, baseName } from './lib/util.js';
import { FriendlyError, openPdfJs } from './lib/pdf.js';
import { HOWTO } from './howto.js';
import { toolIcon } from './icons.js';
import { mobileIntake } from './intake.js';

const isPhone = () => matchMedia('(max-width: 640px)').matches;

const MAX = 100 * 1024 * 1024;
let handoff = null;
export function setHandoff(files) { handoff = files && files.length ? files : null; }

const loaders = {
  pages: () => import('./tools/pages.js'),
  optimize: () => import('./tools/optimize.js'),
  to: () => import('./tools/to.js'),
  from: () => import('./tools/from.js'),
  edit: () => import('./tools/edit.js'),
  secure: () => import('./tools/secure.js'),
  ai: () => import('./tools/ai.js'),
};

// A tool's code couldn't be fetched: the server restarted or the site was updated
// while this tab was open, or the connection dropped. Each browser words it differently.
const LOAD_FAIL = /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Unable to preload CSS|Loading chunk .* failed|Outdated Optimize Dep/i;
export const isLoadError = (e) => !!e && LOAD_FAIL.test(String(e.message || e));

// Load a module, trying once more after a short pause before giving up.
async function loadModule(fn) {
  try { return await fn(); } catch (e) {
    if (!isLoadError(e)) throw e;
    await new Promise((r) => setTimeout(r, 800));
    return fn();
  }
}

function errMessage(e) {
  if (!e) return t('common.error');
  if (e instanceof FriendlyError || e.friendly) return e.message;
  const m = String(e.message || e);
  if (isLoadError(e)) return t('common.loadFail');
  if (/out of memory|allocation failed|RangeError: Array buffer/i.test(m)) return 'Your device ran out of memory for this file. Try a smaller file or fewer pages.';
  return m || t('common.error');
}

export function mountTool(main, tool, { toolCard }) {
  let alive = true;
  let files = [];
  let mod = null;
  let cleanupFns = [];
  const color = catColor(tool.cat);

  const head = h('section', { class: 'tool-head', style: { '--c': color } },
    h('div', { class: 'wrap' },
      h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' },
        h('a', { href: '#/' }, t('common.home')), h('span', {}, '/'), h('a', { href: '#/tools' }, t('common.allTools')), h('span', {}, '/'), h('span', { 'aria-current': 'page' }, toolName(tool.id))),
      h('div', { class: 'th-row' },
        toolIcon(tool, 'lg'),
        h('h1', {}, toolName(tool.id)),
        h('p', { class: 'th-desc' }, toolDesc(tool.id)))));
  const area = h('section', { class: 'tool-area wrap' });
  const how = HOWTO[tool.id];
  const info = h('section', { class: 'tool-info wrap' },
    how ? h('div', { class: 'howto' }, h('h2', {}, t('common.how')), h('ol', {}, how.steps.map((s) => h('li', {}, s))), how.notes ? h('div', { class: 'how-notes' }, how.notes.map(([a, b]) => h('div', {}, h('h3', {}, a), h('p', {}, b)))) : null) : null,
    h('div', { class: 'related' }, h('h2', {}, t('common.related')), h('div', { class: 'grid compact' }, relatedFor(tool.id).map(toolById).filter(Boolean).map((x) => toolCard(x)))));
  main.append(head, area, info);

  const picker = h('input', { type: 'file', hidden: true, accept: acceptAttr(tool), multiple: !!tool.multiple });
  main.append(picker);
  let pickerMode = 'replace';
  picker.addEventListener('change', () => { const f = [...picker.files]; picker.value = ''; accept(f, pickerMode); });

  // Why a file can't be used, in a few words, or '' if it is fine.
  function problem(f) {
    if (!fileMatches(tool, f)) return t('up.wrongType', { types: tool.accept.ext.slice(0, 3).map((e) => e.toUpperCase()).join(', ') });
    if (f.size > MAX) return t('up.tooBig');
    if (f.size === 0) return t('up.empty');
    return '';
  }
  function validate(list) {
    const ok = [], bad = [];
    for (const f of list) {
      if (!fileMatches(tool, f)) bad.push(`${t('common.wrongType')} ${f.name}`);
      else if (f.size > MAX) bad.push(`${t('common.tooBig')} ${f.name}`);
      else if (f.size === 0) bad.push(`Empty file: ${f.name}`);
      else ok.push(f);
    }
    return { ok, bad };
  }
  let intake = null;

  function toast(msg, kind = 'error') {
    const el = h('div', { class: 'toast ' + kind, role: kind === 'error' ? 'alert' : 'status' }, msg);
    document.body.append(el);
    setTimeout(() => el.classList.add('out'), 4200);
    setTimeout(() => el.remove(), 4800);
  }

  async function accept(list, mode = 'replace') {
    list = [...list].filter(Boolean);
    if (mode === 'replace' && intake && intake.el.isConnected && isPhone() && list.length) {
      const picked = tool.multiple ? list : [list[0]];
      const ok = await intake.play(picked, problem);
      if (!alive || !ok.length) return;
      files = ok;
      await startWork();
      return;
    }
    const { ok, bad } = validate(list);
    if (bad.length) toast(bad.join('\n'));
    if (!ok.length) return;
    if (mode === 'add') {
      files = files.concat(ok);
      ctx._emitFiles();
      return;
    }
    files = tool.multiple ? ok : [ok[0]];
    await startWork();
  }

  // ---------- pick state ----------
  function showPicker() {
    runCleanup();
    main.classList.remove('is-working');
    const dropLine = tool.multiple ? t('drop.title') : t('drop.titleOne');
    const zone = h('div', { class: 'dropzone tool-drop', tabindex: '0', role: 'button', 'aria-label': tool.multiple ? t('drop.select') : t('drop.selectOne') },
      h('span', { class: 'btn primary xl', html: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15.5V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 15.5v3a2.5 2.5 0 0 0 2.5 2.5h11a2.5 2.5 0 0 0 2.5-2.5v-3"/></svg><span>' + (tool.multiple ? t('drop.select') : t('drop.selectOne')) + '</span>' }),
      h('span', { class: 'dz-or' }, t('drop.or') + ' ' + dropLine.charAt(0).toLowerCase() + dropLine.slice(1)),
      h('span', { class: 'dz-meta' }, tool.accept.ext.map((e) => e.toUpperCase()).join(' · ') + ' · up to 100 MB'));
    const open = () => { pickerMode = 'replace'; picker.click(); };
    zone.addEventListener('click', open);
    zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('over'); }));
    zone.addEventListener('drop', (e) => accept([...e.dataTransfer.files]));
    intake = mobileIntake({ multiple: !!tool.multiple, exts: tool.accept.ext, open, drop: (f) => accept(f) });
    zone.classList.add('desk-only');
    const extra = tool.optionalFile ? h('button', { type: 'button', class: 'btn ghost', onclick: () => { files = []; startWork(); } }, 'Or paste HTML code instead') : null;
    area.replaceChildren(h('div', { class: 'pick' }, zone, intake.el, extra, h('p', { class: 'local-note', html: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> ' + t('drop.local') })));
  }

  // ---------- work state ----------
  const stage = h('div', { class: 'stage' });
  const side = h('aside', { class: 'side' });
  const opts = h('div', { class: 'side-opts' });
  const actionBtn = h('button', { type: 'button', class: 'btn primary block big', hidden: true }); // shown by ctx.action()
  const progressBox = h('div', { class: 'progress', hidden: true }, h('div', { class: 'bar' }, h('span')), h('p', { class: 'small muted', 'aria-live': 'polite' }));
  const errorBox = h('div', { class: 'note error', role: 'alert', hidden: true });
  let leaveGuard = null;
  const setLeaveGuard = (fn) => { leaveGuard = fn || null; window.__quireLeaveGuard = leaveGuard; };
  const restart = () => { if (leaveGuard && !leaveGuard()) return; files = []; showPicker(); };
  side.append(h('h2', { class: 'side-h' }, t('common.options')), opts, errorBox, progressBox, actionBtn,
    h('button', { type: 'button', class: 'btn ghost block', onclick: restart }, t('drop.clear')));
  let actionFn = null;
  let busy = false;

  actionBtn.addEventListener('click', async () => {
    if (!actionFn || busy) return;
    errorBox.hidden = true;
    busy = true;
    actionBtn.disabled = true;
    const label = actionBtn.textContent;
    actionBtn.textContent = t('common.working');
    ctx.progress(0, '');
    try {
      await actionFn();
    } catch (e) {
      if (!(e instanceof FriendlyError || (e && (e.friendly || e.name === 'FriendlyError')))) console.error(e);
      if (alive) ctx.error(errMessage(e));
    } finally {
      busy = false;
      if (alive) {
        actionBtn.disabled = false;
        actionBtn.textContent = label;
        progressBox.hidden = true;
      }
    }
  });

  const fileListeners = new Set();
  const ctx = {
    tool,
    get files() { return files; },
    stage, side, opts,
    el: h,
    onCleanup(fn) { cleanupFns.push(fn); },
    onFiles(fn) { fileListeners.add(fn); },
    _emitFiles() { fileListeners.forEach((fn) => fn(files)); },
    setFiles(list) { files = list; ctx._emitFiles(); },
    pickMore() { pickerMode = 'add'; picker.click(); },
    setLeaveGuard,
    restart,
    action(label, fn) { actionBtn.textContent = label; actionFn = fn; actionBtn.hidden = false; },
    hideAction() { actionBtn.hidden = true; },
    setActionEnabled(on) { actionBtn.disabled = !on; },
    progress(frac, msg) {
      progressBox.hidden = false;
      const pct = Math.max(0, Math.min(1, frac || 0));
      progressBox.querySelector('.bar span').style.width = (pct * 100).toFixed(1) + '%';
      if (msg != null) progressBox.querySelector('p').textContent = msg;
    },
    error(msg) {
      errorBox.replaceChildren(msg);
      if (msg === t('common.loadFail')) errorBox.append(h('button', { type: 'button', class: 'btn primary small', onclick: () => location.reload() }, t('common.reload')));
      errorBox.hidden = false;
      errorBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
    clearError() { errorBox.hidden = true; },
    toast,
    async pdfDoc(file = files[0]) {
      if (!file._bytes) file._bytes = new Uint8Array(await file.arrayBuffer());
      if (!file._doc) file._doc = await openPdfJs(file._bytes);
      return file._doc;
    },
    async bytes(file = files[0]) {
      if (!file._bytes) file._bytes = new Uint8Array(await file.arrayBuffer());
      return file._bytes;
    },
    /** outputs: [{ blob, name }] ; extra: { note, summary } */
    done(outputs, extra = {}) { showResult(outputs, extra); },
  };

  async function startWork() {
    runCleanup();
    main.classList.add('is-working');
    stage.replaceChildren(h('div', { class: 'loading' }, h('span', { class: 'spinner' }), 'Loading tool…'));
    opts.replaceChildren();
    errorBox.hidden = true;
    progressBox.hidden = true;
    actionBtn.hidden = true; // until the tool calls ctx.action()
    actionBtn.disabled = false;
    actionFn = null;
    fileListeners.clear();
    area.replaceChildren(h('div', { class: 'work' }, stage, side));
    try {
      if (!mod) mod = await loadModule(loaders[tool.mod]);
      if (!alive) return;
      const impl = mod[tool.id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
      if (!impl) throw new Error('This tool is not available.');
      stage.replaceChildren();
      await impl.setup(ctx);
    } catch (e) {
      if (!(e instanceof FriendlyError || (e && (e.friendly || e.name === 'FriendlyError')))) console.error(e);
      if (!alive) return;
      stage.replaceChildren(h('div', { class: 'note error load-err' }, errMessage(e),
        isLoadError(e) ? h('button', { type: 'button', class: 'btn primary small', onclick: () => location.reload() }, t('common.reload')) : null));
      actionBtn.hidden = true;
    }
  }

  // ---------- result state ----------
  function showResult(outputs, extra) {
    if (import.meta.env.DEV) window.__quireLast = { outputs, extra };
    const totalIn = files.reduce((s, f) => s + f.size, 0);
    const single = outputs.length === 1;
    const dlAll = async () => {
      if (single) return downloadBlob(outputs[0].blob, outputs[0].name);
      const z = await zipFiles(outputs.map((o) => ({ name: o.name, data: o.blob })));
      downloadBlob(z, (extra.zipName || baseName(files[0] ? files[0].name : 'quire')) + '.zip');
    };
    const pdfOut = outputs.filter((o) => /\.pdf$/i.test(o.name));
    const next = pdfOut.length === 1 ? POPULAR.map(toolById).filter((x) => x && x.accept.ext.includes('pdf') && x.id !== tool.id).slice(0, 8) : [];
    const card = h('div', { class: 'result' },
      h('div', { class: 'res-check', html: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>' }),
      h('h2', {}, extra.title || t('common.done')),
      extra.summary ? h('p', { class: 'res-sum' }, extra.summary) : null,
      h('button', { type: 'button', class: 'btn primary big', onclick: dlAll }, single ? `${t('common.download')} ${outputs[0].name}` : `${t('common.download')} ${outputs.length} files (.zip)`),
      h('ul', { class: 'res-files' }, outputs.slice(0, 200).map((o) => h('li', {},
        h('span', { class: 'rf-name' }, o.name), h('span', { class: 'muted' }, formatBytes(o.blob.size)),
        single ? null : h('button', { type: 'button', class: 'link', onclick: () => downloadBlob(o.blob, o.name) }, t('common.download'))))),
      extra.note ? h('div', { class: 'note info' }, extra.note) : null,
      h('div', { class: 'res-actions' },
        h('button', { type: 'button', class: 'btn ghost', onclick: () => startWork() }, '← ' + t('common.back')),
        h('button', { type: 'button', class: 'btn ghost', onclick: () => { files = []; showPicker(); } }, t('common.again'))),
      next.length ? h('div', { class: 'continue' },
        h('h3', {}, 'Continue with this file'),
        h('div', { class: 'cont-chips' }, next.map((x) => h('button', {
          type: 'button', class: 'chip', style: { '--c': catColor(x.cat) },
          onclick: () => {
            const o = pdfOut[0];
            setHandoff([new File([o.blob], o.name, { type: 'application/pdf' })]);
            location.hash = '#/' + x.id;
          },
        }, toolIcon(x, 'xs'), toolName(x.id))))) : null);
    if (totalIn && extra.showSize !== false && single && /\.pdf$/i.test(outputs[0].name) && extra.compare) {
      const pct = Math.round((1 - outputs[0].blob.size / totalIn) * 100);
      card.insertBefore(h('div', { class: 'res-compare' },
        h('div', {}, h('small', {}, t('common.original')), h('b', {}, formatBytes(totalIn))),
        h('div', { class: 'arrow' }, '→'),
        h('div', {}, h('small', {}, t('common.result')), h('b', {}, formatBytes(outputs[0].blob.size))),
        h('div', { class: 'pct' + (pct > 0 ? ' good' : '') }, pct > 0 ? `−${pct}%` : 'No reduction')), card.children[2]);
    }
    area.replaceChildren(card);
    card.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function runCleanup() {
    setLeaveGuard(null);
    cleanupFns.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
    cleanupFns = [];
  }

  // Start: files handed over from the home page or a previous tool?
  if (handoff) {
    const f = handoff;
    handoff = null;
    accept(f);
  } else showPicker();

  // Allow dropping more files anywhere on the page while working (multi-file tools).
  const onDrop = (e) => {
    if (!area.querySelector('.work') || !e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault();
    accept([...e.dataTransfer.files], tool.multiple ? 'add' : 'replace');
  };
  const onOver = (e) => { if (area.querySelector('.work')) e.preventDefault(); };
  window.addEventListener('drop', onDrop);
  window.addEventListener('dragover', onOver);

  return () => {
    alive = false;
    runCleanup();
    window.removeEventListener('drop', onDrop);
    window.removeEventListener('dragover', onOver);
  };
}

export { fileExt };
