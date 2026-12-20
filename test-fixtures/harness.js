// Dev-only test harness: import('/test-fixtures/harness.js') in the browser console.
const T = {
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  async waitFor(fn, ms = 40000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await T.sleep(120); }
    throw new Error('timeout');
  },
  async file(name, type) {
    const b = await (await fetch('/test-fixtures/' + name)).blob();
    return new File([b], name, { type: type || b.type });
  },
  fromBlob(blob, name) { return new File([blob], name, { type: blob.type }); },
  async open(tool, files) {
    window.__pdfshotsLast = null;
    location.hash = '#/x';
    await T.sleep(50);
    location.hash = '#/' + tool;
    const input = await T.waitFor(() => document.querySelector('main input[type=file]'));
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(f);
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    await T.waitFor(() => document.querySelector('.work') && !document.querySelector('.stage .loading'), 30000);
    await T.waitFor(() => document.querySelector('.work .side > .btn.primary.big:not([hidden])') || document.querySelector('.stage > .note.error'), 15000).catch(() => {});
    await T.sleep(400);
    const err = document.querySelector('.stage > .note.error');
    return err ? 'SETUP ERROR: ' + err.textContent : 'ready';
  },
  async run(ms = 40000) {
    window.__pdfshotsLast = null;
    const btn = document.querySelector('.work .side > .btn.primary.big');
    btn.click();
    const r = await T.waitFor(() => window.__pdfshotsLast || document.querySelector('.side .note.error:not([hidden])') || (!btn.disabled && document.querySelector('.text-out, .bullets') ? { textOut: true } : null), ms);
    if (r.outputs) return { ok: true, files: r.outputs.map((o) => o.name + ' ' + o.blob.size), summary: r.extra.summary, note: r.extra.note };
    if (r.textOut) return { ok: true, text: (document.querySelector('.text-out, .bullets') || {}).innerText.slice(0, 300) };
    return { ok: false, error: r.textContent };
  },
  /** Lists option controls in the side panel. */
  side() {
    return [...document.querySelectorAll('.work .side .field, .work .side .check')].map((f) => {
      const lbl = (f.querySelector('label,.lbl,span') || {}).textContent;
      const inp = f.querySelector('input,select,textarea');
      const segs = [...f.querySelectorAll('.seg button')].map((b) => b.textContent);
      if (inp && inp.tagName === 'SELECT') return lbl + ' = ' + inp.value + ' {' + [...inp.options].map((o) => o.text).join('|') + '}';
      return lbl + ' = ' + (segs.length ? '[' + segs.join('|') + ']' : inp ? (inp.type === 'checkbox' ? inp.checked : inp.value) : '');
    });
  },
  /** Set a control by (partial) label text. For segmented, value = button text. */
  set(label, value) {
    const fs = [...document.querySelectorAll('.work .side .field, .work .side .check')];
    const f = fs.find((x) => (x.querySelector('label,.lbl,span') || {}).textContent.toLowerCase().includes(label.toLowerCase()));
    if (!f) throw new Error('no field ' + label);
    const seg = [...f.querySelectorAll('.seg button')];
    if (seg.length) { const b = seg.find((x) => x.textContent.toLowerCase().includes(String(value).toLowerCase())); if (!b) throw new Error('no seg ' + value); b.click(); return; }
    const inp = f.querySelector('input,select,textarea');
    if (inp.type === 'checkbox') { if (inp.checked !== value) inp.click(); return; }
    if (inp.tagName === 'SELECT') { const o = [...inp.options].find((x) => x.value === value) || [...inp.options].find((x) => x.text.toLowerCase().includes(String(value).toLowerCase())); if (!o) throw new Error('no option ' + value + ' in ' + [...inp.options].map((x) => x.text)); value = o.value; }
    inp.value = value;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  },
  out(i = 0) { return window.__pdfshotsLast.outputs[i]; },
  async pdfInfo(i = 0, password) {
    const { openPdfJs, extractText } = await import('/src/lib/pdf.js');
    const o = window.__pdfshotsLast.outputs[i];
    const d = await openPdfJs(new Uint8Array(await o.blob.arrayBuffer()), password);
    const t = await extractText(d);
    const p1 = await d.getPage(1);
    const vp = p1.getViewport({ scale: 1 });
    return { pages: d.numPages, size: [Math.round(vp.width), Math.round(vp.height)], rot: (await d.getPage(d.numPages)).rotate, text: t.map((x) => x.text).join(' | ').slice(0, 200) };
  },
};
window.T = T;
if (!window.__errs) {
  window.__errs = [];
  window.addEventListener('error', (e) => window.__errs.push(e.message));
  window.addEventListener('unhandledrejection', (e) => window.__errs.push(String(e.reason && e.reason.message || e.reason)));
}
export default T;
