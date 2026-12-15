// Dev-only helpers for driving the PDF editor from the console: const P = (await import('/test-fixtures/editor-helpers.js')).default;
import T from './harness.js';

if (!window.__dlBlocked) {
  // Record downloads instead of saving files while testing.
  const orig = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__dl = (window.__dl || []).concat(this.download); return; } return orig.call(this); };
  window.__dlBlocked = true;
}

const P = {
  T,
  tool(name) { [...document.querySelectorAll('.st-tool')].find((x) => x.textContent.trim().startsWith(name)).click(); },
  sub(name) { [...document.querySelectorAll('.st-menu [data-t]')].find((x) => x.textContent === name).click(); },
  fire(el, type, cx, cy, extra = {}) { el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: cx, clientY: cy, button: 0, pointerId: 1, isPrimary: true, ...extra })); },
  pg(i) { return document.querySelectorAll('.st-pg')[i]; },
  async clickEl(el, pgIdx) {
    const pg = this.pg(pgIdx);
    const r = el.getBoundingClientRect();
    const cx = r.left + Math.min(10, r.width / 2), cy = r.top + r.height / 2;
    this.fire(el, 'pointerdown', cx, cy); await T.sleep(30); this.fire(pg, 'pointerup', cx, cy); await T.sleep(150);
  },
  async click(i, fx, fy, extra) {
    const pg = this.pg(i);
    const r = pg.getBoundingClientRect();
    const cx = r.left + r.width * fx, cy = r.top + r.height * fy;
    let t = document.elementFromPoint(cx, cy);
    if (!t || !pg.contains(t)) t = pg;
    this.fire(t, 'pointerdown', cx, cy, extra); await T.sleep(30); this.fire(pg, 'pointerup', cx, cy, extra); await T.sleep(150);
  },
  async dragp(i, a, b) {
    const pg = this.pg(i);
    const r = pg.getBoundingClientRect();
    const Q = (f) => [r.left + r.width * f[0], r.top + r.height * f[1]];
    const [x0, y0] = Q(a), [x1, y1] = Q(b);
    let t = document.elementFromPoint(x0, y0);
    if (!t || !pg.contains(t)) t = pg;
    this.fire(t, 'pointerdown', x0, y0);
    for (let k = 1; k <= 5; k++) { this.fire(pg, 'pointermove', x0 + ((x1 - x0) * k) / 5, y0 + ((y1 - y0) * k) / 5); await T.sleep(15); }
    this.fire(pg, 'pointerup', x1, y1); await T.sleep(150);
  },
  type(text) { const tx = document.activeElement; tx.textContent = text; tx.dispatchEvent(new InputEvent('input', { bubbles: true })); },
  key(key, mods = {}) { document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...mods })); },
  async show(pageNo = 1, scale = 1.25) {
    const { openPdfJs, renderPageToCanvas } = await import('/src/lib/pdf.js');
    const d = await openPdfJs(new Uint8Array(await T.out().blob.arrayBuffer()));
    const c = await renderPageToCanvas(await d.getPage(pageNo), scale);
    document.getElementById('__ov')?.remove();
    const ov = document.createElement('div');
    ov.id = '__ov';
    Object.assign(ov.style, { position: 'fixed', inset: '0', zIndex: 9999, background: '#555', overflow: 'auto' });
    c.style.display = 'block';
    ov.append(c);
    document.body.append(ov);
    return [c.width, c.height];
  },
  hide() { document.getElementById('__ov')?.remove(); },
};
window.P = P;
export default P;
