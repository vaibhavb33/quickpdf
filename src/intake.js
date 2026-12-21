// Mobile file picker: a card with a cloud. Picked files fly into the cloud one by one
// while each is read into memory, then the cloud turns green and the tool opens.
// Files are never uploaded, so the copy says "adding", not "uploading".
import { h, formatBytes } from './lib/util.js';
import { t } from './i18n.js';

const SHEET = 'M34 8h40l22 22v70a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z';
const ARROW = '<path class="mup-arrow" d="M63 82V54M52.5 64.5 63 54l10.5 10.5" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
const CHECK = '<path class="mup-check" d="m50 68 9 9 18-19" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>';

function cloudSvg() {
  return `<svg class="mup-cloud" viewBox="0 0 120 112" aria-hidden="true">
    <path class="mup-back" d="${SHEET}" transform="rotate(-8 63 56) translate(-6 2)"/>
    <path class="mup-c w" d="${SHEET}"/>
    <path class="mup-c b" d="${SHEET}"/>
    <path class="mup-c g" d="${SHEET}"/>
    <path class="mup-fold" d="M74 8v18a4 4 0 0 0 4 4h18"/>
    ${ARROW}${CHECK}
  </svg>`;
}

const DOC_ICON = (ext) => `<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M3 1.5h12l7 7V27a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 27V3a1.5 1.5 0 0 1 1-1.5z" fill="#fff" stroke="#CBD5E1"/><path d="M15 1.5V7a1.5 1.5 0 0 0 1.5 1.5H22" fill="#EEF2F7" stroke="#CBD5E1"/><rect x="5" y="13" width="11" height="1.6" rx=".8" fill="#CBD5E1"/><rect x="5" y="16.5" width="14" height="1.6" rx=".8" fill="#CBD5E1"/><rect x="0" y="20" width="${ext.length > 3 ? 18 : 15}" height="7" rx="1.6" fill="${ext === 'PDF' ? '#E5484D' : '#6366F1'}"/><text x="${ext.length > 3 ? 9 : 7.5}" y="25.4" text-anchor="middle" font-size="5" font-weight="800" fill="#fff" font-family="sans-serif">${ext}</text></svg>`;

function thumbFor(file) {
  const ext = (/\.([a-z0-9]+)$/i.exec(file.name) || [, 'FILE'])[1].toUpperCase().slice(0, 4);
  if (/^image\//.test(file.type)) {
    const url = URL.createObjectURL(file);
    const img = h('img', { src: url, alt: '' });
    img.addEventListener('load', () => URL.revokeObjectURL(url), { once: true });
    return h('span', { class: 'mup-thumb img' }, img);
  }
  return h('span', { class: 'mup-thumb', html: DOC_ICON(ext) });
}

async function readWithProgress(file, onP) {
  const reader = file.stream().getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onP(file.size ? got / file.size : 1);
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * @param {{ multiple: boolean, exts: string[], open: () => void, drop: (files: File[]) => void }} o
 */
export function fileIntake(o) {
  const shown = [...new Set(o.exts.map((e) => (e === 'jpeg' ? 'jpg' : e === 'htm' ? 'html' : e).toUpperCase()))];
  o.types = shown.slice(0, 4).join(', ') + ' · ' + t('up.max');
  const title = h('h2', { class: 'mup-title' }, t(o.multiple ? 'up.title' : 'up.titleOne'));
  const sub = h('p', { class: 'mup-sub' }, o.types);
  const stack = h('span', { class: 'mup-stack', 'aria-hidden': 'true' });
  const stage = h('button', { type: 'button', class: 'mup-stage' },
    h('span', { class: 'mup-cloudwrap', html: cloudSvg() }),
    stack,
    h('span', { class: 'mup-hint' }, h('b', {}, t(matchMedia('(hover: hover) and (pointer: fine)').matches ? 'up.click' : 'up.tap')), h('small', {}, t('up.orDrop'))));
  const types = h('div', { class: 'mup-types' },
    h('span', { class: 'mup-type-icons', html: shown.slice(0, 3).map(DOC_ICON).join('') }),
    h('b', {}, t(o.multiple ? 'up.typesMany' : 'up.typesOne', { types: shown.slice(0, 3).join(', ') })),
    h('small', {}, t(o.multiple ? 'up.limitMany' : 'up.limitOne')));
  const list = h('ul', { class: 'mup-list', 'aria-live': 'polite' });
  const barLabel = h('span', { class: 'mup-lbl' });
  const barLabel2 = h('span', { class: 'mup-lbl on-fill', 'aria-hidden': 'true' });
  const barFill = h('span', { class: 'mup-fill' }, barLabel2);
  const label = (html) => { barLabel.innerHTML = html; barLabel2.innerHTML = html; };
  const barPct = h('span', { class: 'mup-pct' });
  const bar = h('button', { type: 'button', class: 'mup-bar', disabled: true }, barFill, barLabel, barPct);
  const browse = h('button', { type: 'button', class: 'mup-browse', html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5 12 11l2.5 2.5"/></svg><span>' + t('up.browse') + '</span>' });
  const el = h('div', { class: 'mup', 'data-state': 'idle' },
    h('div', { class: 'mup-head' }, h('div', {}, title, sub),
      h('span', { class: 'mup-pill', html: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg>' + t('up.onDevice') })),
    stage, types, list, h('div', { class: 'mup-foot' }, browse, bar));

  const busy = () => el.dataset.state !== 'idle';
  stage.addEventListener('click', () => { if (!busy()) o.open(); });
  browse.addEventListener('click', () => { if (!busy()) o.open(); });
  // The whole card takes drops. A counter keeps the highlight steady while dragging across child elements.
  let depth = 0;
  el.addEventListener('dragenter', (e) => { e.preventDefault(); depth++; if (!busy()) el.classList.add('over'); });
  el.addEventListener('dragover', (e) => { e.preventDefault(); });
  el.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; el.classList.remove('over'); } });
  el.addEventListener('drop', (e) => { e.preventDefault(); depth = 0; el.classList.remove('over'); if (!busy()) o.drop([...e.dataTransfer.files]); });

  function reset() {
    el.dataset.state = 'idle';
    title.textContent = t(o.multiple ? 'up.title' : 'up.titleOne');
    sub.textContent = o.types;
    list.replaceChildren();
    stack.replaceChildren();
    bar.disabled = true;
    barFill.style.setProperty('--w', '0%');
  }

  /**
   * Plays the intake for the picked files. `check(file)` returns an error string or ''.
   * Resolves with the files that were read, or [] if none could be used.
   */
  async function play(files, check) {
    const total = files.reduce((s, f) => s + f.size, 0);
    el.dataset.state = 'busy';
    title.textContent = t('up.adding');
    sub.textContent = `${files.length} ${files.length === 1 ? t('up.file') : t('drop.files')} · ${formatBytes(total)}`;
    const rows = files.map((f) => {
      const status = h('span', { class: 'mup-st' });
      const meta = h('small', {}, formatBytes(f.size) + ' · ' + t('up.next'));
      const li = h('li', { class: 'mup-row' }, thumbFor(f), h('span', { class: 'mup-meta' }, h('b', {}, f.name), meta), status);
      return { f, li, meta, status };
    });
    list.replaceChildren(...rows.map((r) => r.li));
    const cards = files.slice(0, 3).map((f, i) => h('span', { class: 'mup-card', style: { '--i': i, '--n': Math.min(3, files.length) } }, thumbFor(f)));
    stack.replaceChildren(...cards);
    el.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });

    const ok = [];
    const setBar = (done, frac, idx) => {
      const pct = Math.round(((done + frac) / files.length) * 100);
      barFill.style.setProperty('--w', pct + '%');
      barPct.textContent = pct + '%';
      label(t('up.addingN', { n: Math.min(idx + 1, files.length), total: files.length }));
    };
    setBar(0, 0, 0);
    await sleep(reduced() ? 0 : 450);

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const card = cards[i] || null;
      const bad = check(r.f);
      setBar(i, 0, i);
      r.li.classList.add('on');
      if (card) card.classList.add('fly');
      if (bad) {
        await sleep(reduced() ? 0 : 350);
        r.li.classList.remove('on');
        r.li.classList.add('bad');
        r.meta.textContent = bad;
        r.status.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/></svg>';
        setBar(i + 1, 0, i + 1);
        continue;
      }
      r.meta.textContent = formatBytes(r.f.size) + ' · ' + t('up.reading');
      // Show real read progress, but never faster than a short minimum so each step is visible.
      const minMs = reduced() ? 0 : Math.max(380, 1100 / files.length);
      const start = performance.now();
      let real = 0;
      let shown = 0;
      // A timer, not requestAnimationFrame: frames pause when the page is in the background.
      const tick = () => {
        const tFrac = minMs ? Math.min(1, (performance.now() - start) / minMs) : 1;
        shown = Math.min(real, tFrac);
        r.li.style.setProperty('--p', (shown * 100).toFixed(1) + '%');
        r.status.textContent = Math.round(shown * 100) + '%';
        setBar(i, shown, i);
      };
      const raf = setInterval(tick, 30);
      try {
        r.f._bytes = await readWithProgress(r.f, (p) => { real = p; });
        real = 1;
        while (shown < 1) { tick(); await sleep(30); }
      } catch {
        clearInterval(raf);
        r.li.classList.add('bad');
        r.meta.textContent = t('up.readFail');
        r.status.textContent = '!';
        r.li.classList.remove('on');
        continue;
      }
      clearInterval(raf);
      r.li.classList.remove('on');
      r.li.classList.add('ok');
      r.meta.textContent = formatBytes(r.f.size) + ' · ' + t('up.ready');
      r.status.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5.5 12.5 4 4 9-9.5"/></svg>';
      ok.push(r.f);
      setBar(i + 1, 0, i);
    }

    if (!ok.length) {
      await sleep(reduced() ? 0 : 900);
      reset();
      return [];
    }
    el.dataset.state = 'finishing';
    label(t('up.finishing'));
    barPct.textContent = '';
    await sleep(reduced() ? 0 : 500);
    el.dataset.state = 'done';
    title.textContent = t(ok.length < files.length ? 'up.someReady' : ok.length === 1 ? 'up.oneReady' : 'up.allReady', { n: ok.length });
    sub.textContent = `${ok.length} ${ok.length === 1 ? t('up.file') : t('drop.files')} · ${formatBytes(ok.reduce((s, f) => s + f.size, 0))} · ${t('up.justNow')}`;
    barFill.style.setProperty('--w', '100%');
    label('<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5.5 12.5 4 4 9-9.5"/></svg>' + t('up.continue'));
    bar.disabled = false;
    // Open the tool on tap, or by itself after a short pause.
    await Promise.race([new Promise((r) => bar.addEventListener('click', r, { once: true })), sleep(reduced() ? 300 : 1500)]);
    return ok;
  }

  return { el, play, reset };
}
