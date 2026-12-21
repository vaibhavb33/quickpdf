import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/inter';
import './styles.css';

if (/iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
  const vp = document.querySelector('meta[name="viewport"]');
  if (vp && !/maximum-scale/.test(vp.content)) vp.content += ', maximum-scale=1';
}
import { TOOLS, CATEGORIES, FILTERS, POPULAR, toolById, fileMatches } from './registry.js';
import { toolIcon } from './icons.js';
import { t, toolName, toolDesc, toolSearchText, LANGS, getLang, setLang } from './i18n.js';
import { h, $, $$, formatBytes } from './lib/util.js';
import { mountTool, setHandoff } from './workspace.js';
import { FAQ, securityPage, privacyPage } from './pages.js';
import { go, routeOf, startRouter } from './nav.js';
import { headFor, OG_IMAGE, OG_ALT, HOME_GUIDES } from './seo/render.js';
import { postBySlug } from './blog/meta.js';
import { SITE } from './seo/content.js';
import { setupInstall } from './install.js';

const app = document.getElementById('app');
document.documentElement.lang = getLang();

// ---------- theme ----------
function applyTheme(mode) {
  document.documentElement.dataset.theme = mode;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = mode === 'dark' ? '#0F172A' : '#FFFFFF';
}
let theme = 'light';
try { theme = localStorage.getItem('pdfshots.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch { /* ignore */ }
applyTheme(theme);

// ---------- icons ----------
const ICON = {
  search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  upload: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15.5V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 15.5v3a2.5 2.5 0 0 0 2.5 2.5h11a2.5 2.5 0 0 0 2.5-2.5v-3"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z"/></svg>',
  devices: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="14" height="10.5" rx="1.8"/><path d="M6 18.5h7"/><rect x="16.5" y="8" width="5" height="11.5" rx="1.4"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21.5s7.5-3.2 7.5-9.5V5.4L12 2.5 4.5 5.4V12c0 6.3 7.5 9.5 7.5 9.5z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
};

export function logo() {
  return h('a', { href: '/', class: 'logo', 'aria-label': 'PDFShots home' },
    h('span', { class: 'logo-mark', html: '<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#4F46E5"/><path d="M10 8.5h8.2L23 13.3V22a1.5 1.5 0 0 1-1.5 1.5h-11.5A1.5 1.5 0 0 1 8.5 22V10A1.5 1.5 0 0 1 10 8.5z" fill="#fff"/><path d="M18 8.5v3.6a1.2 1.2 0 0 0 1.2 1.2H23" fill="none" stroke="#C7C9FB" stroke-width="1.4"/><path d="M12 16.5h7M12 19.5h4.5" stroke="#4F46E5" stroke-width="1.6" stroke-linecap="round"/></svg>' }),
    h('span', { class: 'logo-word' }, 'PDFShots'));
}

export function toolCard(tool, onClick) {
  const props = { class: 'tool-card', href: '/' + tool.id };
  if (onClick) props.onclick = (e) => { e.preventDefault(); onClick(tool); };
  return h('a', props,
    toolIcon(tool),
    h('span', { class: 'tc-name' }, toolName(tool.id)),
    h('span', { class: 'tc-desc' }, toolDesc(tool.id)));
}

// ---------- header ----------
function megaMenu(label, cats) {
  const panel = h('div', { class: 'mega', role: 'menu' },
    cats.map((c) => h('div', { class: 'mega-col' },
      h('div', { class: 'mega-h' }, t('cat.' + c)),
      TOOLS.filter((x) => x.cat === c).map((x) => h('a', { href: '/' + x.id, class: 'mega-link', role: 'menuitem' },
        toolIcon(x, 'xs'), toolName(x.id))))));
  const btn = h('button', { class: 'nav-btn', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', html: label + ' ' + ICON.chevron });
  const wrap = h('div', { class: 'nav-item' }, btn, panel);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = !wrap.classList.contains('open');
    $$('.nav-item.open').forEach((n) => { n.classList.remove('open'); $('button', n).setAttribute('aria-expanded', 'false'); });
    if (open) { wrap.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
  });
  return wrap;
}

function header() {
  const langMenu = h('div', { class: 'lang-menu', role: 'menu' },
    LANGS.map((l) => h('button', {
      type: 'button', role: 'menuitemradio', 'aria-checked': String(l.code === getLang()), class: l.code === getLang() ? 'active' : '',
      onclick: () => { setLang(l.code); render(); },
    }, l.name)));
  const langBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('nav.lang'), title: t('nav.lang'), html: ICON.globe + `<span class="lang-code">${getLang().toUpperCase()}</span>` });
  const langWrap = h('div', { class: 'nav-item lang' }, langBtn, langMenu);
  langBtn.addEventListener('click', (e) => { e.stopPropagation(); langWrap.classList.toggle('open'); });

  const themeBtn = h('button', {
    class: 'icon-btn', type: 'button', 'aria-label': t('nav.theme'), title: t('nav.theme'),
    html: document.documentElement.dataset.theme === 'dark' ? ICON.sun : ICON.moon,
    onclick: () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('pdfshots.theme', next); } catch { /* ignore */ }
      applyTheme(next);
      themeBtn.innerHTML = next === 'dark' ? ICON.sun : ICON.moon;
    },
  });
  const searchBtn = h('button', { class: 'icon-btn search-trigger', type: 'button', 'data-label': t('nav.search'), 'aria-label': t('nav.search'), title: t('nav.search') + ' (Ctrl+K)', html: ICON.search + '<kbd>Ctrl K</kbd>', onclick: openSearch });
  const menuBtn = h('button', { class: 'icon-btn burger', type: 'button', 'aria-label': t('nav.menu'), html: ICON.menu, onclick: () => document.body.classList.toggle('nav-open') });

  return h('header', { class: 'site-header' },
    h('div', { class: 'wrap hdr' },
      logo(),
      h('nav', { class: 'main-nav', 'aria-label': 'Main' },
        ['merge-pdf', 'split-pdf', 'compress-pdf', 'edit-pdf'].map((id) => h('a', { href: '/' + id, class: 'nav-btn' + (routeOf() === id ? ' on' : '') }, toolName(id))),
        megaMenu(t('nav.convert'), ['to', 'from']),
        megaMenu(t('nav.all'), CATEGORIES.map((c) => c.id)),
        h('a', { href: '/blog', class: 'nav-btn' + (routeOf() === 'blog' || routeOf().startsWith('blog/') ? ' on' : '') }, 'Guides')),
      h('div', { class: 'hdr-actions' }, searchBtn, langWrap, themeBtn, menuBtn)));
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav-item')) $$('.nav-item.open').forEach((n) => n.classList.remove('open'));
  if (e.target.closest('.mega-link, .main-nav a')) document.body.classList.remove('nav-open');
});

function footer() {
  const col = (title, ids) => h('div', { class: 'foot-col' }, h('h2', {}, title), ids.map((id) => h('a', { href: '/' + id }, toolName(id))));
  return h('footer', { class: 'site-footer' },
    h('div', { class: 'wrap foot' },
      h('div', { class: 'foot-brand' }, logo(), h('p', {}, t('footer.tag'))),
      col(t('cat.pages'), ['merge-pdf', 'split-pdf', 'organize-pdf', 'rotate-pdf']),
      col(t('cat.convert'), ['pdf-to-word', 'word-to-pdf', 'pdf-to-jpg', 'jpg-to-pdf']),
      col(t('cat.edit'), ['edit-pdf', 'sign-pdf', 'compress-pdf', 'protect-pdf']),
      h('div', { class: 'foot-col' }, h('h2', {}, 'PDFShots'),
        h('a', { href: '/tools' }, t('footer.tools')),
        h('a', { href: '/blog' }, 'PDF guides'),
        h('a', { href: '/security' }, t('footer.security')),
        h('a', { href: '/privacy' }, t('footer.privacy')))),
    h('div', { class: 'wrap foot-base' },
      h('span', {}, `© ${new Date().getFullYear()} PDFShots`),
      h('span', { class: 'foot-love', html: 'Built with <span class="heart" role="img" aria-label="love">♥</span> for files that stay yours' })));
}

// ---------- search modal ----------
function searchTools(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return TOOLS;
  return TOOLS.filter((tool) => { const s = toolSearchText(tool.id); return words.every((w) => s.includes(w)); });
}

function openSearch() {
  if ($('.search-modal')) return;
  let idx = 0;
  const input = h('input', { type: 'search', class: 'sm-input', placeholder: t('hero.search'), 'aria-label': t('nav.search'), autocomplete: 'off' });
  const list = h('ul', { class: 'sm-list', role: 'listbox' });
  const close = () => { modal.remove(); document.removeEventListener('keydown', onKey); };
  const draw = () => {
    const res = searchTools(input.value);
    idx = Math.min(idx, Math.max(0, res.length - 1));
    list.replaceChildren(...(res.length ? res.map((tool, i) => h('li', {
      role: 'option', 'aria-selected': String(i === idx), class: i === idx ? 'sel' : '',
      onclick: () => { close(); go('/' + tool.id); },
      onmousemove: () => { if (idx !== i) { idx = i; draw(); } },
    }, toolIcon(tool, 'sm'),
      h('span', {}, h('b', {}, toolName(tool.id)), h('small', {}, toolDesc(tool.id))))) : [h('li', { class: 'empty' }, t('tools.none'))]));
    const sel = list.querySelector('.sel');
    if (sel) sel.scrollIntoView({ block: 'nearest' });
    list._res = res;
  };
  const onKey = (e) => {
    const res = list._res || [];
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(res.length - 1, idx + 1); draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, idx - 1); draw(); }
    else if (e.key === 'Enter' && res[idx]) { close(); go('/' + res[idx].id); }
  };
  input.addEventListener('input', () => { idx = 0; draw(); });
  const modal = h('div', { class: 'search-modal', onclick: (e) => { if (e.target === modal) close(); } },
    h('div', { class: 'sm-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('nav.search') },
      h('div', { class: 'sm-top', html: ICON.search }, input, h('button', { class: 'sm-esc', type: 'button', onclick: close }, 'Esc')), list));
  document.body.append(modal);
  document.addEventListener('keydown', onKey);
  draw();
  input.focus();
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
  else if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); openSearch(); }
});

// ---------- tool directory ----------
const byPopularity = (a, b) => POPULAR.indexOf(a.id) - POPULAR.indexOf(b.id);

// Tool grid with category chips. On the home page the hero search drives it; the
// all-tools page gets its own search box.
function directory({ withSearch = false, input = null } = {}) {
  let filter = 'all';
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter tools by category' });
  const count = h('p', { class: 'dir-count', 'aria-live': 'polite' });
  const grid = h('div', { class: 'grid' });
  const own = withSearch ? h('input', { type: 'search', class: 'dir-search', placeholder: t('hero.search'), 'aria-label': t('nav.search') }) : null;
  const src = own || input;
  const draw = () => {
    chips.replaceChildren(...FILTERS.map((f) => h('button', {
      type: 'button', class: 'chip' + (f === filter ? ' on' : ''), 'aria-pressed': String(f === filter),
      onclick: () => { filter = f; draw(); },
    }, t('cat.' + f))));
    const q = src ? src.value : '';
    const list = searchTools(q)
      .filter((x) => filter === 'all' || x.cat === filter || (filter === 'convert' && (x.cat === 'to' || x.cat === 'from')))
      .slice().sort(byPopularity);
    count.textContent = q.trim() || filter !== 'all' ? `${list.length} ${t('tools.found')}` : '';
    grid.replaceChildren(...(list.length ? list.map((tool) => toolCard(tool)) : [h('p', { class: 'empty-state' }, t('tools.none'))]));
  };
  if (src) src.addEventListener('input', draw);
  draw();
  return h('section', { class: 'directory wrap', id: 'tools' },
    own ? h('div', { class: 'dir-search-wrap' }, h('span', { class: 'hs-icon', html: ICON.search }), own) : null,
    chips, count, grid);
}

// ---------- home ----------
function homeDrop() {
  const fileInput = h('input', { type: 'file', multiple: true, hidden: true, accept: '.pdf,.docx,.xlsx,.xls,.csv,.pptx,.jpg,.jpeg,.png,.webp,.gif,.bmp,.html,.htm' });
  const suggest = h('div', { class: 'suggest', hidden: true });
  const zone = h('div', { class: 'dropzone big', tabindex: '0', role: 'button' },
    h('span', { class: 'dz-icon', html: ICON.upload }),
    h('strong', { class: 'dz-title' }, t('drop.title')),
    h('span', { class: 'muted' }, t('drop.formats')),
    h('span', { class: 'btn primary' }, t('drop.select')));
  const take = (files) => {
    files = [...files].filter((f) => f.size > 0);
    if (!files.length) return;
    const tools = TOOLS.filter((tool) => files.every((f) => fileMatches(tool, f)) && (tool.multiple || files.length === 1));
    const sameKind = TOOLS.filter((tool) => files.some((f) => fileMatches(tool, f)));
    const list = tools.length ? tools : sameKind;
    suggest.hidden = false;
    zone.hidden = true;
    suggest.replaceChildren(
      h('div', { class: 'sg-head' },
        h('div', {},
          h('strong', {}, `${t('drop.suggest')} ${files.length === 1 ? files[0].name : files.length + ' ' + t('drop.files')}?`),
          h('div', { class: 'muted small' }, files.map((f) => `${f.name} · ${formatBytes(f.size)}`).join(' — '))),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { suggest.hidden = true; zone.hidden = false; fileInput.value = ''; } }, t('drop.clear'))),
      list.length ? h('div', { class: 'grid compact' }, list.map((tool) => toolCard(tool, (picked) => {
        setHandoff(files.filter((f) => fileMatches(picked, f)));
        go('/' + picked.id);
      }))) : h('p', { class: 'empty-state' }, 'No tool accepts these files. Try PDF, Word, Excel, PowerPoint, images or HTML.'));
  };
  zone.addEventListener('click', () => fileInput.click());
  zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  fileInput.addEventListener('change', () => take(fileInput.files));
  ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('over'); }));
  zone.addEventListener('drop', (e) => take(e.dataTransfer.files));
  return h('div', { class: 'home-drop' }, zone, suggest, fileInput);
}

function heroSearch() {
  const input = h('input', { type: 'search', placeholder: t('hero.search'), 'aria-label': t('nav.search'), autocomplete: 'off', 'aria-controls': 'tools' });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const r = searchTools(input.value).sort(byPopularity)[0]; if (r && input.value.trim()) go('/' + r.id); }
  });
  const box = h('div', { class: 'hero-search', role: 'search' }, h('span', { html: ICON.search, class: 'hs-icon' }), input, h('kbd', { class: 'hs-kbd' }, 'Enter'));
  return { box, input };
}

// A still of what Compress PDF hands back: the page, the before and after size, and where it ran.
function heroDemo() {
  const line = (w) => '<i style="width:' + w + '%"></i>';
  return h('figure', { class: 'hero-demo', 'aria-label': 'Example: a 12-page PDF compressed from 4.8 MB to 186 KB on this device' },
    h('div', { class: 'hd-page', 'aria-hidden': 'true', html:
      '<span class="hd-photo"></span><span class="hd-lines">' + [92, 100, 84, 96, 60].map(line).join('') + '</span>' +
      '<span class="hd-lines two">' + [100, 88, 94, 70].map(line).join('') + '</span>' }),
    h('figcaption', { class: 'hd-panel' },
      h('div', { class: 'hd-file' }, h('b', {}, 'visa-application.pdf'), h('span', {}, t('demo.pages'))),
      h('div', { class: 'hd-row' }, h('span', {}, t('demo.before')), h('span', { class: 'hd-bar' }, h('i', { style: { width: '100%' } })), h('b', {}, '4.8 MB')),
      h('div', { class: 'hd-row now' }, h('span', {}, t('demo.after')), h('span', { class: 'hd-bar' }, h('i', { style: { width: '4%' } })), h('b', {}, '186 KB')),
      h('p', { class: 'hd-note', html: ICON.lock + '<span>' + t('demo.note') + '</span>' })));
}

function home() {
  const why = [
    [ICON.shield, 'why.1t', 'why.1d'],
    [ICON.bolt, 'why.2t', 'why.2d'],
    [ICON.devices, 'why.3t', 'why.3d'],
  ];
  const search = heroSearch();
  return h('main', { id: 'main' },
    h('section', { class: 'hero' },
      h('div', { class: 'wrap hero-in' },
        h('div', { class: 'hero-copy' },
          h('p', { class: 'kicker', html: ICON.lock + '<span>' + t('hero.kicker') + '</span>' }),
          h('h1', {}, t('hero.title')),
          h('p', { class: 'lede' }, t('hero.sub')),
          search.box),
        heroDemo())),
    directory({ input: search.input }),
    h('section', { class: 'drop-band wrap' },
      h('div', { class: 'db-copy' },
        h('h2', {}, 'Not sure which tool you need?'),
        h('p', {}, 'Drop any file here. PDFShots looks at what it is and shows you every tool that can open it. Nothing is uploaded while it checks.'),
        h('ul', { class: 'ticks' }, ['PDF, Word, Excel and PowerPoint', 'JPG, PNG, WebP and HTML', 'Up to 100 MB per file'].map((s) => h('li', { html: ICON.check + '<span>' + s + '</span>' })))),
      homeDrop()),
    h('section', { class: 'why wrap' },
      h('div', { class: 'sec-head center' }, h('h2', {}, t('why.title')), getLang() === 'en' ? h('p', { class: 'site-intro' }, SITE.intro) : null),
      h('div', { class: 'why-grid' }, why.map(([ic, a, b]) => h('article', { class: 'why-card' }, h('span', { class: 'why-ic', html: ic }), h('h3', {}, t(a)), h('p', {}, t(b)))))),
    h('section', { class: 'trust' },
      h('div', { class: 'wrap trust-card' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Privacy'),
          h('h2', {}, 'Your documents never leave your computer'),
          h('p', {}, 'PDFShots is a static web app. When you open a tool, the code that does the work downloads once and runs inside your browser tab. Your files are read into memory and the result comes straight back to you as a download.'),
          h('a', { href: '/security', class: 'btn light' }, 'How it works')),
        h('ul', { class: 'trust-list' },
          h('li', {}, h('b', {}, 'Local processing'), h('span', {}, 'Every tool, including Office conversion, passwords and OCR, runs on your device.')),
          h('li', {}, h('b', {}, 'Nothing stored'), h('span', {}, 'Close the tab and everything is gone. There is no server copy to delete.')),
          h('li', {}, h('b', {}, 'Honest limits'), h('span', {}, 'When a conversion is approximate, the tool tells you instead of handing back a broken file.'))))),
    h('section', { class: 'home-guides wrap' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'PDF guides'), h('a', { href: '/blog', class: 'link' }, 'All PDF guides')),
      h('ul', { class: 'hg-list' }, HOME_GUIDES.map((s) => h('li', {}, h('a', { href: '/blog/' + s }, postBySlug(s).h1))))),
    h('section', { class: 'faq wrap' },
      h('div', { class: 'sec-head center' }, h('h2', {}, t('faq.title'))),
      h('div', { class: 'faq-list' }, FAQ.map(([q, a]) => h('details', {}, h('summary', {}, q), h('p', {}, a))))));
}

// ---------- router ----------
function setTitle(s) { document.title = s ? `${s} – PDFShots` : SITE.title; }
function setMeta(sel, attr, val) { const el = document.head.querySelector(sel); if (el) el.setAttribute(attr, val); }
function applyHead(route) {
  const m = headFor(route);
  if (!m) { setMeta('meta[name="robots"]', 'content', 'noindex'); return; }
  setMeta('meta[name="robots"]', 'content', 'index, follow');
  document.title = m.title;
  setMeta('meta[name="description"]', 'content', m.desc);
  setMeta('link[rel="canonical"]', 'href', m.url);
  setMeta('meta[property="og:url"]', 'content', m.url);
  setMeta('meta[property="og:title"]', 'content', m.title);
  setMeta('meta[property="og:description"]', 'content', m.desc);
  setMeta('meta[name="twitter:title"]', 'content', m.title);
  setMeta('meta[name="twitter:description"]', 'content', m.desc);
  setMeta('meta[property="og:type"]', 'content', m.type || 'website');
  for (const [sel, val] of [['meta[property="og:image"]', m.image || OG_IMAGE], ['meta[name="twitter:image"]', m.image || OG_IMAGE], ['meta[property="og:image:alt"]', m.imageAlt || OG_ALT], ['meta[name="twitter:image:alt"]', m.imageAlt || OG_ALT]]) setMeta(sel, 'content', val);
  let ld = document.getElementById('ld-page');
  if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'ld-page'; document.head.append(ld); }
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': m.ld });
}

let currentCleanup = null;
// The pre-rendered guide markup, kept so the first paint isn't cleared and redrawn (no layout shift).
const PRE = { route: routeOf(), html: document.querySelector('#app .blog, #app article.post')?.outerHTML };

function render() {
  if (currentCleanup) { try { currentCleanup(); } catch { /* ignore */ } currentCleanup = null; }
  const route = routeOf();
  document.body.classList.remove('nav-open');
  const shell = [header()];
  let main;
  if (!route) { main = home(); setTitle(''); }
  else if (route === 'tools') {
    main = h('main', { id: 'main' }, h('section', { class: 'page-hero wrap' }, h('h1', {}, t('nav.all')), h('p', { class: 'lede' }, t('tools.sub'))), directory({ withSearch: true }));
    setTitle(t('nav.all'));
  } else if (route === 'blog' || (route.startsWith('blog/') && postBySlug(route.slice(5)))) {
    main = h('main', { id: 'main', class: 'blog-main', 'aria-busy': 'true' });
    if (PRE.html && PRE.route === route) { main.innerHTML = PRE.html; main.removeAttribute('aria-busy'); PRE.html = null; }
    else import('./blog/page.js').then((b) => {
      if (routeOf() !== route) return;
      main.innerHTML = route === 'blog' ? b.blogIndexHtml() : b.blogPostHtml(route.slice(5));
      main.removeAttribute('aria-busy');
      const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) target.scrollIntoView();
    }).catch(() => { main.innerHTML = '<p class="wrap">This guide could not load. Check your connection and try again.</p>'; });
  } else if (route === 'security') { main = securityPage(); setTitle('Security'); }
  else if (route === 'privacy') { main = privacyPage(); setTitle('Privacy'); }
  else if (toolById(route)) {
    const tool = toolById(route);
    main = h('main', { id: 'main', class: 'tool-main' });
    setTitle(toolName(tool.id));
    currentCleanup = mountTool(main, tool, { toolCard });
  } else {
    main = h('main', { id: 'main', class: 'wrap notfound' }, h('h1', {}, '404'), h('p', {}, t('notfound')), h('a', { href: '/', class: 'btn primary' }, t('nav.home')));
    setTitle('Not found');
  }
  applyHead(route);
  shell.push(main, footer());
  app.replaceChildren(...shell);
  window.scrollTo(0, 0);
}

startRouter(render);
setupInstall();
