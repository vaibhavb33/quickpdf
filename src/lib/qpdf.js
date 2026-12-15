// qpdf compiled to WebAssembly: encryption, decryption, repair and lossless optimisation.
import createModule from '@neslinesli93/qpdf-wasm';
import wasmUrl from '@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url';

/**
 * Run qpdf with args. Use "IN" and "OUT" as placeholders for the input/output paths.
 * Returns { ok, code, out (Uint8Array|null), log }.
 */
export async function runQpdf(input, args) {
  const log = [];
  // This build binds console.log/console.error when the module is created instead of
  // honouring print/printErr, so route the console into our log for the module's life.
  const origLog = console.log, origErr = console.error;
  let capture = true;
  console.log = (...m) => (capture ? log.push(m.join(' ')) : origLog(...m));
  console.error = (...m) => (capture ? log.push(m.join(' ')) : origErr(...m));
  let mod;
  try {
    mod = await createModule({
      locateFile: () => wasmUrl,
      noInitialRun: true,
      print: (s) => log.push(String(s)),
      printErr: (s) => log.push(String(s)),
    });
  } finally {
    console.log = origLog; console.error = origErr;
  }
  mod.FS.writeFile('/in.pdf', input);
  const finalArgs = args.map((a) => (a === 'IN' ? '/in.pdf' : a === 'OUT' ? '/out.pdf' : a));
  let code;
  try {
    code = mod.callMain(finalArgs);
  } catch (e) {
    // Emscripten throws ExitStatus on exit(); read its status.
    code = e && typeof e.status === 'number' ? e.status : 2;
    if (!(e && typeof e.status === 'number')) log.push(String(e && e.message || e));
  }
  capture = false; // later output from this module goes back to the real console
  let out = null;
  try { out = mod.FS.readFile('/out.pdf'); } catch { out = null; }
  // qpdf exit codes: 0 ok, 3 ok-with-warnings, 2 error.
  return { ok: (code === 0 || code === 3) && !!out, code, out, log: log.join('\n') };
}

export async function qpdfEncrypt(bytes, userPw, ownerPw, perms) {
  const args = ['IN', '--encrypt', userPw, ownerPw || userPw, '256'];
  if (!perms.print) args.push('--print=none');
  if (!perms.modify) args.push('--modify=none');
  if (!perms.copy) args.push('--extract=n');
  if (!perms.annotate) args.push('--annotate=n');
  args.push('--', 'OUT');
  const r = await runQpdf(bytes, args);
  if (!r.ok) throw new Error('Encryption failed: ' + (r.log || 'unknown error'));
  return r.out;
}

export async function qpdfDecrypt(bytes, password) {
  const r = await runQpdf(bytes, ['--password=' + password, '--decrypt', 'IN', 'OUT']);
  if (!r.ok) {
    if (/invalid password/i.test(r.log)) {
      const e = new Error('That password is not correct.');
      e.friendly = true;
      throw e;
    }
    throw new Error('Could not unlock: ' + (r.log || 'unknown error'));
  }
  return r.out;
}

export async function qpdfRewrite(bytes, extra = []) {
  return runQpdf(bytes, ['IN', ...extra, 'OUT']);
}
