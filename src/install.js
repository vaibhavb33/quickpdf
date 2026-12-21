// "Add to home screen" prompt, shown once per visit (not inside the installed app).
// Chrome, Edge and Android browsers: our button opens the browser's own install dialog.
// iPhone and iPad Safari have no install API, so the card shows the two taps instead.
import { h } from './lib/util.js';

const SEEN = 'pdfshots.installSeen';
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isMobile = () => matchMedia('(max-width: 820px) and (pointer: coarse)').matches;

const SHARE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
const APP = '<svg viewBox="0 0 32 32" width="44" height="44" aria-hidden="true"><defs><linearGradient id="ig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366F1"/><stop offset="1" stop-color="#A855F7"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#ig)"/><path d="M10 8.5h8.2L23 13.3V22a1.5 1.5 0 0 1-1.5 1.5h-11.5A1.5 1.5 0 0 1 8.5 22V10A1.5 1.5 0 0 1 10 8.5z" fill="#fff"/><path d="M12 16.5h7M12 19.5h4.5" stroke="#6366F1" stroke-width="1.6" stroke-linecap="round"/></svg>';

let deferred = null;
let card = null;

function close() {
  if (!card) return;
  const c = card; card = null;
  c.classList.remove('in');
  setTimeout(() => c.remove(), 200);
  document.removeEventListener('keydown', onKey);
}
const onKey = (e) => { if (e.key === 'Escape') close(); };

function show(mode) {
  if (card || standalone()) return;
  try { sessionStorage.setItem(SEEN, '1'); } catch { /* ignore */ }
  const action = mode === 'ios'
    ? h('p', { class: 'ip-steps', html: `Tap <span class="ip-key">${SHARE} Share</span> then <strong>Add to Home Screen</strong>.` })
    : h('button', { class: 'btn primary', type: 'button', onclick: async () => {
      if (!deferred) return close();
      deferred.prompt();
      try { await deferred.userChoice; } catch { /* ignore */ }
      deferred = null; close();
    } }, 'Add to Home Screen');
  card = h('div', { class: 'install-pop', role: 'dialog', 'aria-labelledby': 'ip-t', 'aria-describedby': 'ip-d' },
    h('button', { class: 'ip-x', type: 'button', 'aria-label': 'Close', onclick: close, html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' }),
    h('div', { class: 'ip-row' },
      h('span', { class: 'ip-icon', html: APP }),
      h('div', {},
        h('p', { class: 'ip-t', id: 'ip-t' }, 'Your PDF toolkit, one tap away'),
        h('p', { class: 'ip-d', id: 'ip-d' }, 'Add PDFShots to your home screen. Opens in a second, works offline, and your files still never leave your device.'))),
    h('div', { class: 'ip-actions' }, action, h('button', { class: 'btn ghost', type: 'button', onclick: close }, 'Not now')));
  document.body.append(card);
  requestAnimationFrame(() => requestAnimationFrame(() => card && card.classList.add('in')));
  document.addEventListener('keydown', onKey);
}

export function setupInstall() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    const reg = () => navigator.serviceWorker.register('/sw.js').catch(() => { /* offline support is optional */ });
    if (document.readyState === 'complete') reg(); else addEventListener('load', reg);
  }
  if (standalone()) return;
  let seen = false;
  try { seen = sessionStorage.getItem(SEEN) === '1'; } catch { /* ignore */ }

  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    if (!seen) setTimeout(() => show('prompt'), 2500);
  });
  addEventListener('appinstalled', () => { deferred = null; close(); });
  if (!seen && isIOS() && isMobile()) setTimeout(() => show('ios'), 2500);
}
