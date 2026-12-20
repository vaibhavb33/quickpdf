// Protect and Unlock with qpdf (WebAssembly).
import { h, baseName, formatBytes } from '../lib/util.js';
import { FriendlyError, openPdfJs, pdfjs, closePdf } from '../lib/pdf.js';
import { qpdfEncrypt, qpdfDecrypt } from '../lib/qpdf.js';
import { text, checkbox, note } from '../ui.js';
import { bytesFor, pdfOut } from './common.js';

function strength(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(4, s);
}

async function isEncrypted(bytes) {
  try { const d = await openPdfJs(bytes); await closePdf(d); return false; } catch (e) { return /password/i.test(e.message); }
}

function simpleCard(f, extra) {
  return h('div', { style: { display: 'flex', gap: '16px', alignItems: 'center' } },
    h('span', { class: 'ticon lg', style: { '--c': '#E11D48' }, html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10.5" width="16" height="10.5" rx="2.2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/></svg>' }),
    h('div', {}, h('h3', {}, f.name), h('p', { class: 'muted' }, formatBytes(f.size)), extra || null));
}

export const protectPdf = {
  async setup(ctx) {
    const f = ctx.files[0];
    const bytes = await bytesFor(f);
    if (await isEncrypted(bytes)) {
      ctx.stage.append(simpleCard(f, note('This PDF already has a password. Unlock it first, then protect it again with a new password.', 'warn')));
      ctx.hideAction();
      return;
    }
    ctx.stage.append(simpleCard(f));
    const pw = text('Password', '', { type: 'password', autocomplete: 'new-password' });
    const pw2 = text('Repeat password', '', { type: 'password', autocomplete: 'new-password' });
    const meter = h('div', { class: 'progress' }, h('div', { class: 'bar' }, h('span')), h('p', { class: 'small muted' }, 'Password strength'));
    pw.input.addEventListener('input', () => {
      const s = strength(pw.get());
      meter.querySelector('.bar span').style.setProperty('--w', (s / 4) * 100 + '%');
      meter.querySelector('.bar span').style.background = ['#c0392b', '#c0392b', '#c9861a', '#2f7d6d', '#2f7d6d'][s];
      meter.querySelector('p').textContent = 'Password strength: ' + ['very weak', 'weak', 'fair', 'good', 'strong'][s];
    });
    const show = checkbox('Show password', false, (on) => { pw.input.type = pw2.input.type = on ? 'text' : 'password'; });
    const allowPrint = checkbox('Allow printing', true);
    const allowCopy = checkbox('Allow copying text and images', true);
    const allowModify = checkbox('Allow editing', false);
    const allowAnnot = checkbox('Allow comments and form filling', true);
    ctx.opts.append(pw.el, pw2.el, meter, show.el, h('div', { class: 'lbl' }, 'Permissions'), allowPrint.el, allowCopy.el, allowModify.el, allowAnnot.el,
      note('Encrypted with 256-bit AES. Keep the password safe: it cannot be recovered.'));
    ctx.action('Protect PDF', async () => {
      const p = pw.get();
      if (!p) throw new FriendlyError('Enter a password.');
      if (p !== pw2.get()) throw new FriendlyError('The two passwords do not match.');
      if (/[^\x20-\x7e]/.test(p)) throw new FriendlyError('Use only standard keyboard characters (A–Z, 0–9 and symbols) so every PDF reader can open the file.');
      ctx.progress(0.4, 'Encrypting…');
      // Owner password: random, so permissions can't be lifted with the open password.
      const owner = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(36)).join('');
      const out = await qpdfEncrypt(bytes, p, owner, { print: allowPrint.get(), copy: allowCopy.get(), modify: allowModify.get(), annotate: allowAnnot.get() });
      // Verify the result opens with the password.
      const check = await pdfjs.getDocument({ data: out.slice(), password: p }).promise;
      await closePdf(check);
      ctx.done([pdfOut(out, `${baseName(f.name)}_protected.pdf`)], { summary: 'Your PDF is now password-protected (AES-256).' });
    });
  },
};

export const unlockPdf = {
  async setup(ctx) {
    const f = ctx.files[0];
    const bytes = await bytesFor(f);
    const encrypted = await isEncrypted(bytes);
    ctx.stage.append(simpleCard(f, encrypted ? null : note('This PDF opens without a password. Unlocking will remove any remaining permission restrictions (printing, copying).', 'info')));
    const pw = text('Password', '', { type: 'password', autocomplete: 'current-password' });
    if (encrypted) ctx.opts.append(pw.el);
    ctx.opts.append(note('Only unlock files you own or are allowed to open. PDFShots never tries to guess passwords.'));
    pw.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ctx.side.querySelector('.btn.primary').click(); });
    ctx.action('Unlock PDF', async () => {
      const p = encrypted ? pw.get() : '';
      if (encrypted && !p) throw new FriendlyError('Enter the PDF’s password.');
      ctx.progress(0.4, 'Decrypting…');
      const out = await qpdfDecrypt(bytes, p);
      const check = await openPdfJs(out);
      const n = check.numPages;
      await closePdf(check);
      ctx.done([pdfOut(out, `${baseName(f.name)}_unlocked.pdf`)], { summary: `Password removed. ${n} page${n > 1 ? 's' : ''}.` });
    });
  },
};
