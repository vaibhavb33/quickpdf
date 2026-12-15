// Content-stream reader/rewriter used by the PDF editor's "Edit text" tool.
// It finds where each piece of text is drawn and can remove chosen text-showing operators,
// keeping the text position for whatever follows so nothing else on the page moves.
import { PDFName, PDFArray, PDFDict, PDFNumber, PDFRawStream, PDFStream, PDFRef, decodePDFRawStream } from 'pdf-lib';

const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
const isReg = (c) => !WS.has(c) && !DELIM.has(c);
const dec = new TextDecoder('latin1');

// ---------- tokenizer ----------
function readString(b, i) {
  // b[i] === '('
  const out = [];
  let depth = 1;
  i++;
  while (i < b.length) {
    const c = b[i];
    if (c === 92) { // backslash
      const n = b[i + 1];
      i += 2;
      if (n === 110) out.push(10); else if (n === 114) out.push(13); else if (n === 116) out.push(9);
      else if (n === 98) out.push(8); else if (n === 102) out.push(12);
      else if (n === 13) { if (b[i] === 10) i++; } else if (n === 10) { /* line continuation */ }
      else if (n >= 48 && n <= 55) {
        let v = n - 48, k = 0;
        while (k < 2 && b[i] >= 48 && b[i] <= 55) { v = v * 8 + (b[i] - 48); i++; k++; }
        out.push(v & 255);
      } else if (n !== undefined) out.push(n);
      continue;
    }
    if (c === 40) depth++;
    else if (c === 41) { depth--; if (depth === 0) { i++; break; } }
    out.push(c);
    i++;
  }
  return { v: { t: 'str', bytes: Uint8Array.from(out) }, i };
}

function readHex(b, i) {
  // b[i] === '<' and next is not '<'
  i++;
  let s = '';
  while (i < b.length && b[i] !== 62) { const c = b[i]; if (!WS.has(c)) s += String.fromCharCode(c); i++; }
  i++;
  if (s.length % 2) s += '0';
  const out = new Uint8Array(s.length / 2);
  for (let k = 0; k < out.length; k++) out[k] = parseInt(s.substr(k * 2, 2), 16) || 0;
  return { v: { t: 'str', bytes: out, hex: true }, i };
}

function skipWs(b, i) {
  for (;;) {
    while (i < b.length && WS.has(b[i])) i++;
    if (b[i] === 37) { while (i < b.length && b[i] !== 10 && b[i] !== 13) i++; continue; }
    return i;
  }
}

function readToken(b, i) {
  i = skipWs(b, i);
  if (i >= b.length) return null;
  const c = b[i];
  if (c === 40) return { ...readString(b, i), start: i };
  if (c === 60) {
    if (b[i + 1] === 60) return { v: { t: '<<' }, i: i + 2, start: i };
    return { ...readHex(b, i), start: i };
  }
  if (c === 62 && b[i + 1] === 62) return { v: { t: '>>' }, i: i + 2, start: i };
  if (c === 91) return { v: { t: '[' }, i: i + 1, start: i };
  if (c === 93) return { v: { t: ']' }, i: i + 1, start: i };
  if (c === 123 || c === 125 || c === 41 || c === 62) return { v: { t: 'junk' }, i: i + 1, start: i };
  if (c === 47) {
    let j = i + 1;
    while (j < b.length && isReg(b[j])) j++;
    return { v: { t: 'name', v: dec.decode(b.subarray(i + 1, j)) }, i: j, start: i };
  }
  let j = i;
  while (j < b.length && isReg(b[j])) j++;
  const word = dec.decode(b.subarray(i, j));
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) return { v: { t: 'num', v: parseFloat(word) }, i: j, start: i };
  if (word === 'true' || word === 'false' || word === 'null') return { v: { t: 'kw', v: word }, i: j, start: i };
  return { v: { t: 'op', v: word }, i: j, start: i };
}

/** Parse a content stream into operations: { op, args, start, end } (byte offsets). */
export function parseOps(b) {
  const ops = [];
  let i = 0;
  let args = [];
  let argStart = -1;
  const stack = []; // open arrays/dicts
  while (i < b.length) {
    const tk = readToken(b, i);
    if (!tk) break;
    i = tk.i;
    const v = tk.v;
    if (argStart < 0 && v.t !== 'op') argStart = tk.start;
    const push = (val) => { if (stack.length) stack[stack.length - 1].items.push(val); else args.push(val); };
    if (v.t === '[' || v.t === '<<') { stack.push({ kind: v.t, items: [] }); continue; }
    if (v.t === ']' || v.t === '>>') {
      const top = stack.pop();
      if (!top) continue;
      if (top.kind === '[') push({ t: 'arr', v: top.items });
      else {
        const d = {};
        for (let k = 0; k + 1 < top.items.length; k += 2) if (top.items[k].t === 'name') d[top.items[k].v] = top.items[k + 1];
        push({ t: 'dict', v: d });
      }
      continue;
    }
    if (v.t !== 'op') { push(v); continue; }
    if (stack.length) { push(v); continue; } // stray keyword inside an array: keep going
    const start = argStart >= 0 ? argStart : tk.start;
    if (v.v === 'BI') {
      // Inline image: skip to "EI" that follows the binary data.
      let j;
      let k = i;
      // find "ID" keyword
      for (; k < b.length - 1; k++) if (b[k] === 73 && b[k + 1] === 68 && WS.has(b[k - 1]) && (WS.has(b[k + 2]) || k + 2 >= b.length)) break;
      k += 3;
      for (j = k; j < b.length - 1; j++) {
        if (b[j] === 69 && b[j + 1] === 73 && (j === 0 || WS.has(b[j - 1])) && (j + 2 >= b.length || WS.has(b[j + 2]))) break;
      }
      i = Math.min(b.length, j + 2);
      ops.push({ op: 'BI', args: [], start, end: i });
    } else {
      ops.push({ op: v.v, args, start, end: tk.i });
    }
    args = [];
    argStart = -1;
  }
  return ops;
}

// ---------- matrices ----------
export const mul = (m, n) => [
  m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5],
];
const ID = [1, 0, 0, 1, 0, 0];
const num = (a) => (a && a.t === 'num' ? a.v : 0);

// ---------- fonts ----------
function lookup(ctx, o) { return o instanceof PDFRef ? ctx.lookup(o) : o; }
function streamBytes(s) {
  if (s instanceof PDFRawStream) return decodePDFRawStream(s).decode();
  if (s instanceof PDFStream && s.getContents) return s.getContents();
  return null;
}

function parseCMap(bytes) {
  const s = dec.decode(bytes);
  const map = new Map(); // codeHex -> unicode string
  const hexToStr = (h) => {
    let out = '';
    for (let k = 0; k + 3 < h.length + 1; k += 4) out += String.fromCharCode(parseInt(h.substr(k, 4).padEnd(4, '0'), 16));
    return out;
  };
  for (const m of s.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const p of m[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) map.set(p[1].toLowerCase(), hexToStr(p[2]));
  }
  for (const m of s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const p of m[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<([0-9a-fA-F]*)>|\[([^\]]*)\])/g)) {
      const lo = parseInt(p[1], 16), hi = parseInt(p[2], 16), len = p[1].length;
      if (hi - lo > 65535) continue;
      if (p[4] !== undefined) {
        const base = p[4];
        const head = base.slice(0, -4), last = parseInt(base.slice(-4) || '0', 16);
        for (let c = lo; c <= hi; c++) map.set(c.toString(16).padStart(len, '0'), hexToStr(head + (last + c - lo).toString(16).padStart(4, '0')));
      } else {
        const arr = [...p[5].matchAll(/<([0-9a-fA-F]*)>/g)].map((x) => x[1]);
        for (let c = lo; c <= hi && c - lo < arr.length; c++) map.set(c.toString(16).padStart(len, '0'), hexToStr(arr[c - lo]));
      }
    }
  }
  return map;
}

/** Information about a font resource: widths, code length and (when possible) how to write new text with it. */
export function fontInfo(pdfCtx, dict) {
  const info = { name: '', subtype: '', type3: false, bytes: 1, widths: null, inverse: null, ok: false };
  if (!(dict instanceof PDFDict)) return info;
  const get = (d, k) => lookup(pdfCtx, d.get(PDFName.of(k)));
  const st = get(dict, 'Subtype');
  info.subtype = st ? st.asString().slice(1) : '';
  const bf = get(dict, 'BaseFont');
  info.name = bf ? bf.asString().slice(1).replace(/^[A-Z]{6}\+/, '') : '';
  info.type3 = info.subtype === 'Type3';
  if (info.subtype === 'Type0') {
    const enc = get(dict, 'Encoding');
    const identity = enc instanceof PDFName && /Identity-H/.test(enc.asString());
    info.bytes = 2;
    if (!identity) { info.unknownEncoding = true; }
    const desc = get(dict, 'DescendantFonts');
    const df = desc instanceof PDFArray ? lookup(pdfCtx, desc.get(0)) : null;
    if (df instanceof PDFDict) {
      const dw = get(df, 'DW');
      const def = dw instanceof PDFNumber ? dw.asNumber() : 1000;
      const w = get(df, 'W');
      const table = new Map();
      if (w instanceof PDFArray) {
        const a = w.asArray().map((x) => lookup(pdfCtx, x));
        for (let k = 0; k < a.length;) {
          const first = a[k] instanceof PDFNumber ? a[k].asNumber() : 0;
          const nx = a[k + 1];
          if (nx instanceof PDFArray) {
            nx.asArray().forEach((x, j) => { const v = lookup(pdfCtx, x); if (v instanceof PDFNumber) table.set(first + j, v.asNumber()); });
            k += 2;
          } else {
            const last = nx instanceof PDFNumber ? nx.asNumber() : first;
            const v = a[k + 2] instanceof PDFNumber ? a[k + 2].asNumber() : def;
            for (let c = first; c <= last && c - first < 65536; c++) table.set(c, v);
            k += 3;
          }
        }
      }
      if (!info.unknownEncoding) info.widths = (code) => (table.has(code) ? table.get(code) : def);
    }
  } else if (!info.type3) {
    const fc = get(dict, 'FirstChar'), ws = get(dict, 'Widths');
    if (fc instanceof PDFNumber && ws instanceof PDFArray) {
      const first = fc.asNumber();
      const arr = ws.asArray().map((x) => { const v = lookup(pdfCtx, x); return v instanceof PDFNumber ? v.asNumber() : 0; });
      let missing = 0;
      const fd = get(dict, 'FontDescriptor');
      if (fd instanceof PDFDict) { const mw = get(fd, 'MissingWidth'); if (mw instanceof PDFNumber) missing = mw.asNumber(); }
      info.widths = (code) => (code >= first && code - first < arr.length ? arr[code - first] : missing);
    }
  }
  const tu = get(dict, 'ToUnicode');
  if (tu instanceof PDFStream && !info.type3 && !info.unknownEncoding) {
    try {
      const map = parseCMap(streamBytes(tu));
      const inv = new Map();
      for (const [code, uni] of map) {
        if ([...uni].length !== 1) continue;
        if (code.length !== info.bytes * 2) continue;
        if (!inv.has(uni)) inv.set(uni, code);
      }
      if (inv.size) info.inverse = inv;
    } catch { /* unreadable CMap: no reuse */ }
  }
  info.ok = !!(info.inverse && info.widths);
  return info;
}

/** Codes of a string operand, as numbers. */
export function codesOf(bytes, n) {
  const out = [];
  if (n === 2) for (let k = 0; k + 1 < bytes.length; k += 2) out.push((bytes[k] << 8) | bytes[k + 1]);
  else for (let k = 0; k < bytes.length; k++) out.push(bytes[k]);
  return out;
}

/** Returns hex string for text in this font, or null with the characters it can't write. */
export function encodeWith(info, text) {
  if (!info || !info.ok) return { hex: null, missing: [...new Set([...text])] };
  let hex = '';
  const missing = new Set();
  for (const ch of text) {
    const c = info.inverse.get(ch);
    if (!c) missing.add(ch); else hex += c;
  }
  return missing.size ? { hex: null, missing: [...missing] } : { hex };
}

export function widthWith(info, hex, size) {
  let w = 0;
  for (let k = 0; k < hex.length; k += info.bytes * 2) w += info.widths(parseInt(hex.substr(k, info.bytes * 2), 16));
  return (w / 1000) * size;
}

// ---------- interpreter ----------
function cmykToRgb(c, m, y, k) { return [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)]; }

/**
 * Walk the operations and report every text-showing operator:
 * { index, font, size, origin:[x,y] (user space), trm, color:[r,g,b], mode, info, advance }.
 */
export function textRuns(ops, fontFor) {
  const runs = [];
  let gs = { ctm: ID, fill: [0, 0, 0], Tc: 0, Tw: 0, Th: 1, TL: 0, font: null, size: 0, Tr: 0, Ts: 0 };
  const stack = [];
  let Tm = ID, Tlm = ID;
  const nextLine = () => { Tlm = mul([1, 0, 0, 1, 0, -gs.TL], Tlm); Tm = Tlm; };
  ops.forEach((o, index) => {
    const a = o.args;
    switch (o.op) {
      case 'q': stack.push({ ...gs, fill: [...gs.fill] }); break;
      case 'Q': if (stack.length) gs = stack.pop(); break;
      case 'cm': if (a.length >= 6) gs.ctm = mul(a.slice(0, 6).map(num), gs.ctm); break;
      case 'BT': Tm = ID; Tlm = ID; break;
      case 'Td': Tlm = mul([1, 0, 0, 1, num(a[0]), num(a[1])], Tlm); Tm = Tlm; break;
      case 'TD': gs.TL = -num(a[1]); Tlm = mul([1, 0, 0, 1, num(a[0]), num(a[1])], Tlm); Tm = Tlm; break;
      case 'Tm': if (a.length >= 6) { Tlm = a.slice(0, 6).map(num); Tm = Tlm; } break;
      case 'T*': nextLine(); break;
      case 'Tc': gs.Tc = num(a[0]); break;
      case 'Tw': gs.Tw = num(a[0]); break;
      case 'Tz': gs.Th = num(a[0]) / 100; break;
      case 'TL': gs.TL = num(a[0]); break;
      case 'Tr': gs.Tr = num(a[0]); break;
      case 'Ts': gs.Ts = num(a[0]); break;
      case 'Tf': gs.font = a[0] && a[0].t === 'name' ? a[0].v : gs.font; gs.size = num(a[1]); break;
      case 'g': gs.fill = [num(a[0]), num(a[0]), num(a[0])]; break;
      case 'rg': gs.fill = [num(a[0]), num(a[1]), num(a[2])]; break;
      case 'k': gs.fill = cmykToRgb(num(a[0]), num(a[1]), num(a[2]), num(a[3])); break;
      case 'sc': case 'scn': {
        const n = a.filter((x) => x.t === 'num').map((x) => x.v);
        if (n.length === 1) gs.fill = [n[0], n[0], n[0]];
        else if (n.length === 3) gs.fill = n;
        else if (n.length === 4) gs.fill = cmykToRgb(...n);
        break;
      }
      case 'cs': gs.fill = [0, 0, 0]; break;
      case "'": case '"': case 'Tj': case 'TJ': {
        if (o.op === '"') { gs.Tw = num(a[0]); gs.Tc = num(a[1]); }
        if (o.op === "'" || o.op === '"') nextLine();
        const info = fontFor(gs.font);
        const trm = mul([gs.size * gs.Th, 0, 0, gs.size, 0, gs.Ts], mul(Tm, gs.ctm));
        const items = o.op === 'TJ' ? (a[0] && a[0].t === 'arr' ? a[0].v : []) : [a[a.length - 1]];
        // Advance the text matrix (needs glyph widths).
        let tx = 0;
        let known = !!(info && info.widths);
        for (const it of items) {
          if (!it) continue;
          if (it.t === 'num') { tx += (-it.v / 1000) * gs.size * gs.Th; continue; }
          if (it.t !== 'str') continue;
          const codes = codesOf(it.bytes, info ? info.bytes : 1);
          for (const c of codes) {
            const w0 = known ? info.widths(c) / 1000 : 0.5;
            tx += (w0 * gs.size + gs.Tc + (c === 32 && (!info || info.bytes === 1) ? gs.Tw : 0)) * gs.Th;
          }
        }
        runs.push({ index, op: o.op, font: gs.font, size: gs.size, origin: [trm[4], trm[5]], trm, color: [...gs.fill], mode: gs.Tr, info, advance: tx, known, Th: gs.Th, args: a });
        Tm = mul([1, 0, 0, 1, tx, 0], Tm);
        break;
      }
      default: break;
    }
  });
  return runs;
}

const fmt = (n) => (Math.abs(n) < 1e-6 ? '0' : String(+n.toFixed(4)));

/**
 * Rewrite a content stream with the given text runs removed.
 * The text position after each removed run is kept by an empty TJ that moves by the same amount.
 */
export function removeRuns(bytes, ops, runs) {
  const parts = [];
  let pos = 0;
  const sorted = [...runs].sort((x, y) => ops[x.index].start - ops[y.index].start);
  const enc = new TextEncoder();
  for (const r of sorted) {
    const o = ops[r.index];
    parts.push(bytes.subarray(pos, o.start));
    let rep = '';
    if (r.op === '"') rep = `${fmt(num(r.args[0]))} Tw ${fmt(num(r.args[1]))} Tc T* `;
    else if (r.op === "'") rep = 'T* ';
    const k = r.size * r.Th;
    if (r.known && k) rep += `[${fmt((-r.advance * 1000) / k)}] TJ`;
    parts.push(enc.encode(' ' + rep + ' '));
    pos = o.end;
  }
  parts.push(bytes.subarray(pos));
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

/** All of a page's content streams, decoded and joined. */
export function pageContentBytes(page) {
  const ctx = page.doc.context;
  const c = page.node.Contents();
  const list = c instanceof PDFArray ? c.asArray().map((x) => lookup(ctx, x)) : c ? [c] : [];
  const chunks = list.map((s) => streamBytes(s) || new Uint8Array());
  const total = chunks.reduce((s, x) => s + x.length + 1, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const x of chunks) { out.set(x, off); off += x.length; out[off++] = 10; }
  return out;
}

/** Font dictionary for a resource name on a page (resources may be inherited). */
export function pageFonts(page) {
  const ctx = page.doc.context;
  const res = page.node.Resources();
  const fonts = res ? lookup(ctx, res.get(PDFName.of('Font'))) : null;
  const cache = new Map();
  return (name) => {
    if (!name) return null;
    if (cache.has(name)) return cache.get(name);
    const d = fonts instanceof PDFDict ? lookup(ctx, fonts.get(PDFName.of(name))) : null;
    const info = fontInfo(ctx, d);
    info.res = name;
    cache.set(name, info);
    return info;
  };
}
