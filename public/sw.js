// PDFShots service worker: makes the app installable and usable offline.
// Pages: network first, so a new deploy shows at once; the cached copy is the offline fallback.
// /assets/*: file names carry a content hash, so a cached copy never goes stale (cache first).
// Everything else on this origin: cached copy now, refreshed in the background.
// Files you open are never sent anywhere; this worker only caches the app itself.
const VERSION = 'v1';
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const STATIC = `static-${VERSION}`;
const PRECACHE = ['/', '/site.webmanifest', '/icons/icon-192.png', '/favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  const keep = [PAGES, ASSETS, STATIC];
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const put = (cache, req, res) => { if (res && res.ok && res.type === 'basic') caches.open(cache).then((c) => c.put(req, res)); return res; };

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req)
      .then((res) => put(PAGES, req, res.clone()) && res)
      .catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match('/')) || Response.error()));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(ASSETS, req, res.clone()) && res)));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    const fresh = fetch(req).then((res) => put(STATIC, req, res.clone()) && res).catch(() => hit);
    return hit || fresh;
  }));
});
