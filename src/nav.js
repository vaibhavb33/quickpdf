// Path-based navigation: pdfshots.com/merge-pdf instead of /#/merge-pdf, so search engines
// can index each tool. Links stay plain <a href="/..."> elements that crawlers follow;
// in the browser, clicks on them are handled here without a page reload.
let renderFn = () => {};
let lastPath = location.pathname;

/** Current route without slashes: '' for home, 'merge-pdf' for a tool. */
export const routeOf = () => location.pathname.replace(/^\/+|\/+$/g, '');

// A tool with unsaved work can refuse to leave (it asks the person first).
const allowed = () => { const g = window.__pdfshotsLeaveGuard; return !g || g(); };

export function go(path, { replace = false } = {}) {
  if (path === location.pathname + location.search) return;
  if (!allowed()) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', path);
  lastPath = location.pathname;
  renderFn();
}

export function startRouter(render) {
  renderFn = render;
  // Old links such as /#/merge-pdf keep working.
  const legacy = /^#\/(.*)$/.exec(location.hash);
  if (legacy) history.replaceState(null, '', '/' + legacy[1]);
  // Trailing slashes are not canonical: /merge-pdf/ -> /merge-pdf.
  if (location.pathname.length > 1 && location.pathname.endsWith('/')) history.replaceState(null, '', location.pathname.replace(/\/+$/, '') + location.search);
  lastPath = location.pathname;

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return; // in-page anchors such as the skip link
    if (/\.[a-z0-9]+$/i.test(url.pathname)) return; // files such as /llms.txt
    e.preventDefault();
    go(url.pathname + url.search + url.hash);
  });
  window.addEventListener('popstate', () => {
    if (!allowed()) { history.pushState(null, '', lastPath); return; }
    lastPath = location.pathname;
    renderFn();
  });
  window.addEventListener('hashchange', () => {
    const m = /^#\/(.*)$/.exec(location.hash);
    if (m) go('/' + m[1], { replace: true });
  });
  renderFn();
}
