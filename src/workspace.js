// The shared tool page: upload -> work area (stage + options) -> result.
import { TOOLS, POPULAR, toolById, fileMatches, acceptAttr, relatedFor, fileExt } from './registry.js';
import { t, toolName, toolDesc, getLang } from './i18n.js';
import { h, formatBytes, downloadBlob, zipFiles, baseName } from './lib/util.js';
// The PDF engine (pdf.js + pdf-lib) loads only once a file is chosen, keeping first page loads light.
const isFriendly = (e) => !!(e && (e.friendly || e.name === 'FriendlyError'));
import { HOWTO } from './howto.js';
import { toolIcon } from './icons.js';
import { fileIntake } from './intake.js';
import { go } from './nav.js';
import { TOOL_SEO } from './seo/content.js';
import { toolSections, guidesFor } from './seo/render.js';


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
const isLoadError = (e) => !!e && LOAD_FAIL.test(String(e.message || e));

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
  if (isFriendly(e)) return e.message;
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
  // Search content is written in English; other languages keep their translated name and blurb.
  const en = getLang() === 'en';
  const seo = TOOL_SEO[tool.id];
  const sec = toolSections(tool.id);

  const head = h('section', { class: 'tool-head' },
    h('div', { class: 'wrap' },
      h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' },
        h('a', { href: '/' }, t('common.home')), h('span', {}, '/'), h('a', { href: '/tools' }, t('common.allTools')), h('span', {}, '/'), h('span', { 'aria-current': 'page' }, toolName(tool.id))),
      h('div', { class: 'th-row' },
        h('h1', {}, en ? seo.h1 : toolName(tool.id)),
        h('p', { class: 'th-desc' }, en ? seo.lead : toolDesc(tool.id)))));
  const area = h('section', { class: 'tool-area wrap' });
  const how = HOWTO[tool.id];
  const info = h('section', { class: 'tool-info wrap' },
    h('div', { class: 'tool-about' }, h('p', {}, seo.intro)),
    how ? h('div', { class: 'howto' }, h('h2', {}, en ? `How to use ${sec.name}` : t('common.how')), h('ol', {}, how.steps.map((s) => h('li', {}, s))), how.notes ? h('div', { class: 'how-notes' }, how.notes.map(([a, b]) => h('div', {}, h('h3', {}, a), h('p', {}, b)))) : null) : null,
    sec.more ? h('div', { class: 'tool-use' }, h('h2', {}, sec.useTitle), h('ul', {}, sec.more.use.map((x) => h('li', {}, x)))) : null,
    h('div', { class: 'tool-why' }, h('h2', {}, sec.whyTitle), h('ul', {}, seo.why.map(([a, b]) => h('li', {}, h('strong', {}, a), h('span', {}, b))))),
    sec.more ? h('div', { class: 'tool-use' }, h('h2', {}, sec.tipsTitle), h('ul', {}, sec.more.tips.map((x) => h('li', {}, x)))) : null,
    h('div', { class: 'tool-faq' }, h('h2', {}, sec.faqTitle), h('div', { class: 'faq-list' }, sec.faq.map(([q, a]) => h('details', {}, h('summary', {}, q), h('p', {}, a))))),
    guidesFor(tool.id).length ? h('div', { class: 'tool-use tool-guides' }, h('h2', {}, `Guides for ${sec.name}`), h('ul', {}, guidesFor(tool.id).map((p) => h('li', {}, h('a', { href: '/blog/' + p.slug }, p.h1))))) : null,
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
    setTimeout(() => el.remove(), 4500);
  }

  async function accept(list, mode = 'replace') {
    list = [...list].filter(Boolean);
    if (mode === 'replace' && intake && intake.el.isConnected && list.length) {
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
    const open = () => { pickerMode = 'replace'; picker.click(); };
    intake = fileIntake({ multiple: !!tool.multiple, exts: tool.accept.ext, open, drop: (f) => accept(f) });
    const extra = tool.optionalFile ? h('button', { type: 'button', class: 'btn ghost', onclick: () => { files = []; startWork(); } }, 'Or paste HTML code instead') : null;
    area.replaceChildren(h('div', { class: 'pick' }, intake.el, extra, h('p', { class: 'local-note', html: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> ' + t('drop.local') })));
  }

  // ---------- work state ----------
  const stage = h('div', { class: 'stage' });
  const side = h('aside', { class: 'side' });
  const opts = h('div', { class: 'side-opts' });
  const actionBtn = h('button', { type: 'button', class: 'btn primary block big', hidden: true }); // shown by ctx.action()
  const progressBox = h('div', { class: 'progress', hidden: true }, h('div', { class: 'bar' }, h('span')), h('p', { class: 'small muted', 'aria-live': 'polite' }));
  const errorBox = h('div', { class: 'note error', role: 'alert', hidden: true });
  let leaveGuard = null;
  const setLeaveGuard = (fn) => { leaveGuard = fn || null; window.__pdfshotsLeaveGuard = leaveGuard; };
  const restart = () => { if (leaveGuard && !leaveGuard()) return; files = []; showPicker(); };
  side.append(h('h2', { class: 'side-h' }, t('common.options')), opts, errorBox, progressBox, actionBtn,
    h('button', { type: 'button', class: 'btn ghost block', onclick: restart }, t('drop.clear')));
  // On phones the main button can scroll out of view behind a long page grid: a bottom bar mirrors it.
  // A tool can give the bar its own next step (the editor offers Preview once changes are applied).
  let barAlt = null;
  const barBtn = h('button', { type: 'button', class: 'btn primary', onclick: () => (barAlt ? barAlt.fn() : actionBtn.click()) });
  const barInfo = h('span');
  const actBar = h('div', { class: 'act-bar', 'aria-hidden': 'true' }, barInfo, barBtn);
  let btnSeen = true;
  let areaSeen = true;
  const syncBar = () => {
    barBtn.textContent = barAlt ? barAlt.label : actionBtn.textContent;
    barBtn.disabled = barAlt ? false : actionBtn.disabled;
    barInfo.textContent = files.length > 1 ? files.length + ' files' : (files[0] ? files[0].name : '');
    const show = !btnSeen && areaSeen && !actionBtn.hidden && actBar.isConnected;
    actBar.classList.toggle('in', show);
    actBar.setAttribute('aria-hidden', String(!show));
    barBtn.tabIndex = show ? 0 : -1;
  };
  const barIO = new IntersectionObserver(([e]) => { btnSeen = e.isIntersecting; syncBar(); });
  barIO.observe(actionBtn);
  const areaIO = new IntersectionObserver(([e]) => { areaSeen = e.isIntersecting; syncBar(); }, { rootMargin: '0px 0px -120px 0px' });
  areaIO.observe(area);
  const barMO = new MutationObserver(syncBar);
  barMO.observe(actionBtn, { attributes: true, attributeFilter: ['hidden', 'disabled'], childList: true, characterData: true, subtree: true });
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
      if (!isFriendly(e)) console.error(e);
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
    /** Phone bar only: show { label, fn } in place of the main action, or null to mirror it again. */
    setBarAction(alt) { barAlt = alt || null; syncBar(); },
    progress(frac, msg) {
      progressBox.hidden = false;
      const pct = Math.max(0, Math.min(1, frac || 0));
      progressBox.querySelector('.bar span').style.setProperty('--w', (pct * 100).toFixed(1) + '%');
      if (msg != null) progressBox.querySelector('p').textContent = msg;
    },
    error(msg) {
      errorBox.replaceChildren(msg);
      if (msg === t('common.loadFail')) errorBox.append(h('button', { type: 'button', class: 'btn primary small', onclick: () => location.reload() }, t('common.reload')));
      errorBox.hidden = false;
      errorBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
    clearError() { errorBox.hidden = true; },
    hideProgress() { progressBox.hidden = true; },
    toast,
    async pdfDoc(file = files[0]) {
      if (!file._bytes) file._bytes = new Uint8Array(await file.arrayBuffer());
      if (!file._doc) { const { openPdfJs } = await import('./lib/pdf.js'); file._doc = await openPdfJs(file._bytes); }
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
    barAlt = null;
    actionBtn.hidden = true; // until the tool calls ctx.action()
    actionBtn.disabled = false;
    actionFn = null;
    fileListeners.clear();
    area.replaceChildren(h('div', { class: 'work' }, stage, side, actBar));
    try {
      if (!mod) mod = await loadModule(loaders[tool.mod]);
      if (!alive) return;
      const impl = mod[tool.id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
      if (!impl) throw new Error('This tool is not available.');
      stage.replaceChildren();
      await impl.setup(ctx);
    } catch (e) {
      if (!isFriendly(e)) console.error(e);
      if (!alive) return;
      stage.replaceChildren(h('div', { class: 'note error load-err' }, errMessage(e),
        isLoadError(e) ? h('button', { type: 'button', class: 'btn primary small', onclick: () => location.reload() }, t('common.reload')) : null));
      actionBtn.hidden = true;
    }
  }

  // ---------- result state ----------
  // Names stay valid on every OS: no path or reserved characters, extension kept as produced.
  const splitExt = (name) => { const m = /^(.*?)((?:\.[a-z0-9]{1,5})?)$/i.exec(name); return [m[1], m[2]]; };
  const cleanStem = (s) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '').slice(0, 120);
  const SHARE_IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  const EDIT_IC = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/></svg>';

  /** One editable file name: the stem is an input, the extension stays fixed beside it. */
  function nameField(o, onRename, labelText) {
    const [stem, ext] = splitExt(o.name);
    const input = h('input', { type: 'text', class: 'rn-input', value: stem, spellcheck: 'false', autocomplete: 'off', 'aria-label': labelText, maxlength: '120' });
    const commit = () => {
      const v = cleanStem(input.value) || splitExt(o.name)[0];
      input.value = v;
      if (v + ext !== o.name) { o.name = v + ext; onRename(); }
    };
    input.addEventListener('change', commit);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } if (e.key === 'Escape') { input.value = splitExt(o.name)[0]; input.blur(); } });
    input.addEventListener('focus', () => input.select());
    return { el: h('label', { class: 'rn' }, input, ext ? h('span', { class: 'rn-ext' }, ext) : null), input };
  }

  function showResult(outputs, extra) {
    if (import.meta.env.DEV) window.__pdfshotsLast = { outputs, extra };
    const totalIn = files.reduce((s, f) => s + f.size, 0);
    const single = outputs.length === 1;
    const zipOut = { name: (extra.zipName || baseName(files[0] ? files[0].name : 'pdfshots')) + '.zip' };
    // Two files can't end up with the same name inside the ZIP.
    const unique = () => {
      const seen = new Set();
      return outputs.map((o) => {
        let n = o.name; const [s, e] = splitExt(n); let i = 2;
        while (seen.has(n.toLowerCase())) n = `${s} (${i++})${e}`;
        seen.add(n.toLowerCase());
        return { name: n, data: o.blob };
      });
    };
    const zipBlob = async () => zipFiles(unique());
    const dlAll = async () => {
      if (single) return downloadBlob(outputs[0].blob, outputs[0].name);
      downloadBlob(await zipBlob(), zipOut.name);
    };
    const asFile = (o) => new File([o.blob], o.name, { type: o.blob.type || 'application/octet-stream' });
    const canShareFiles = (list) => { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: list })); } catch { return false; } };
    const share = async () => {
      let list = unique().map((u) => new File([u.data], u.name, { type: u.data.type || 'application/octet-stream' }));
      if (!single && !canShareFiles(list)) list = [new File([await zipBlob()], zipOut.name, { type: 'application/zip' })];
      if (!canShareFiles(list)) { toast(t('common.shareNo')); return; }
      try { await navigator.share({ files: list, title: list.length === 1 ? list[0].name : zipOut.name }); }
      catch (e) { if (e && e.name !== 'AbortError') toast(t('common.shareNo')); }
    };
    const shareable = canShareFiles([asFile(outputs[0])]);
    const dlBtn = h('button', { type: 'button', class: 'btn primary big', onclick: dlAll });
    // The name is in the field above, so a long one never crowds the button.
    const setDlLabel = () => { dlBtn.textContent = single ? t('common.download') + ' ' + (splitExt(outputs[0].name)[1].slice(1).toUpperCase() || 'file') : `${t('common.download')} ${outputs.length} files (.zip)`; dlBtn.title = single ? outputs[0].name : zipOut.name; };
    setDlLabel();
    const pdfOut = outputs.filter((o) => /\.pdf$/i.test(o.name));
    const next = pdfOut.length === 1 ? POPULAR.map(toolById).filter((x) => x && x.accept.ext.includes('pdf') && x.id !== tool.id).slice(0, 8) : [];
    const card = h('div', { class: 'result' },
      h('div', { class: 'res-check', html: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>' }),
      h('h2', {}, extra.title || t('common.done')),
      extra.summary ? h('p', { class: 'res-sum' }, extra.summary) : null,
      single ? h('div', { class: 'rn-block' }, h('span', { class: 'rn-label' }, t('common.fileName')), nameField(outputs[0], setDlLabel, t('common.fileName')).el) : null,
      single ? null : h('div', { class: 'rn-block' }, h('span', { class: 'rn-label' }, t('common.zipName')), nameField(zipOut, () => {}, t('common.zipName')).el),
      h('div', { class: 'res-main' }, dlBtn,
        shareable ? h('button', { type: 'button', class: 'btn ghost big res-share', onclick: share, html: SHARE_IC + '<span>' + t('common.share') + '</span>' }) : null),
      single ? h('p', { class: 'res-size muted' }, formatBytes(outputs[0].blob.size)) : h('ul', { class: 'res-files' }, outputs.slice(0, 200).map((o) => {
        const nameEl = h('span', { class: 'rf-name' }, o.name);
        const li = h('li', {});
        const edit = h('button', { type: 'button', class: 'icon-btn rf-edit', title: t('common.rename'), 'aria-label': t('common.rename') + ' ' + o.name, html: EDIT_IC });
        edit.addEventListener('click', () => {
          const f = nameField(o, () => { nameEl.textContent = o.name; edit.setAttribute('aria-label', t('common.rename') + ' ' + o.name); }, t('common.rename') + ' ' + o.name);
          f.input.addEventListener('blur', () => { f.el.replaceWith(nameEl); edit.hidden = false; }, { once: true });
          nameEl.replaceWith(f.el); edit.hidden = true; f.input.focus();
        });
        li.append(nameEl, edit, h('span', { class: 'muted rf-size' }, formatBytes(o.blob.size)),
          h('button', { type: 'button', class: 'link', onclick: () => downloadBlob(o.blob, o.name) }, t('common.download')));
        return li;
      })),
      extra.note ? h('div', { class: 'note info' }, extra.note) : null,
      h('div', { class: 'res-actions' },
        h('button', { type: 'button', class: 'btn ghost', onclick: () => startWork() }, '← ' + t('common.back')),
        h('button', { type: 'button', class: 'btn ghost', onclick: () => { files = []; showPicker(); } }, t('common.again'))),
      next.length ? h('div', { class: 'continue' },
        h('h3', {}, 'Continue with this file'),
        h('div', { class: 'cont-chips' }, next.map((x) => h('button', {
          type: 'button', class: 'chip',
          onclick: () => {
            const o = pdfOut[0];
            setHandoff([new File([o.blob], o.name, { type: 'application/pdf' })]);
            go('/' + x.id);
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
    barIO.disconnect();
    areaIO.disconnect();
    barMO.disconnect();
    runCleanup();
    window.removeEventListener('drop', onDrop);
    window.removeEventListener('dragover', onOver);
  };
}

