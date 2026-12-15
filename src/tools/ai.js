// AI & Text: summarize, chat, translate, PDF to text.
import { h, baseName, downloadBlob, esc } from '../lib/util.js';
import { extractText, FriendlyError, renderThumb } from '../lib/pdf.js';
import { segmented, select, checkbox, note } from '../ui.js';
import { docFor } from './common.js';
import { aiSettings, claude, docForPrompt, MAX_CHARS } from '../lib/ai.js';

const STOP = new Set(('a about above after again against all am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves also may might must shall one two three per via within without upon however therefore thus etc page pages').split(' '));

function words(s) { return (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []); }
function stem(w) { return w.length > 4 ? w.replace(/(ingly|edly|ing|ed|ies|es|s|ly|ment|ness)$/u, '') : w; }
/** stem -> the most frequent real word with that stem, for display. */
function surfaceWords(pages) {
  const counts = new Map();
  for (const p of pages) for (const w of words(p.text)) { if (w.length > 2 && !STOP.has(w)) { const k = stem(w); const m = counts.get(k) || new Map(); m.set(w, (m.get(w) || 0) + 1); counts.set(k, m); } }
  return (t) => { const m = counts.get(t); return m ? [...m.entries()].sort((a, b) => b[1] - a[1])[0][0] : t; };
}
/** Browser AI APIs can hang when their models are missing: never wait forever. */
function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timed out')), ms))]);
}
function terms(s) { return words(s).filter((w) => !STOP.has(w) && w.length > 2 && !/^\d+$/.test(w)).map(stem); }

async function getPages(ctx) {
  const f = ctx.files[0];
  if (f._pages) return f._pages;
  const doc = await docFor(f);
  const pages = await extractText(doc, (p) => ctx.progress(p * 0.5, 'Reading text…'));
  const total = pages.reduce((s, p) => s + p.text.replace(/\s/g, '').length, 0);
  if (total < 20) throw new FriendlyError('No selectable text was found in this PDF — it looks like a scan. Run OCR PDF first, then try again.');
  f._pages = pages;
  return pages;
}

async function header(ctx) {
  const f = ctx.files[0];
  const doc = await docFor(f);
  const th = await renderThumb(doc, 1, 70);
  th.style.boxShadow = '0 1px 6px rgba(0,0,0,.2)';
  return h('div', { class: 'stage-bar' }, h('div', { class: 'grp' }, th, h('div', {}, h('b', {}, f.name), h('div', { class: 'muted small' }, `${doc.numPages} pages`))));
}

function textActions(getText, name) {
  const copyBtn = h('button', { type: 'button', class: 'btn ghost small' }, 'Copy');
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(getText()); copyBtn.textContent = 'Copied ✓'; } catch { copyBtn.textContent = 'Copy failed'; }
    setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1600);
  });
  const dl = h('button', { type: 'button', class: 'btn primary small', onclick: () => downloadBlob(new Blob([getText()], { type: 'text/plain;charset=utf-8' }), name) }, 'Download .txt');
  return h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '12px 0' } }, copyBtn, dl);
}

// ---------------- sentences ----------------
function sentencesOf(pages) {
  const out = [];
  const seen = new Map();
  for (const p of pages) {
    // Lines without end punctuation and short lines are treated as headings and skipped.
    // Blocks are separated by blank lines; a heading block never runs into the next sentence.
    const blocks = p.text.replace(/-\n(?=\p{Ll})/gu, '').split(/\n\s*\n/);
    const parts = blocks.flatMap((blk) => blk.replace(/\s+/g, ' ').match(/[^.!?。！？]+[.!?。！？]+["”’)\]]?/gu) || []);
    for (let s of parts) {
      s = s.trim();
      const wc = words(s).length;
      if (wc < 6 || wc > 80) continue;
      const key = s.toLowerCase();
      seen.set(key, (seen.get(key) || 0) + 1);
      out.push({ s, page: p.page, key });
    }
  }
  const unique = out.filter((x, i, arr) => arr.findIndex((y) => y.key === x.key) === i);
  // Remove boilerplate repeated on several pages — unless that would leave almost nothing
  // (a document whose pages genuinely share their text).
  const pageCount = new Set(out.map((x) => x.page)).size;
  const filtered = pageCount > 2 ? unique.filter((x) => seen.get(x.key) <= 2) : unique;
  return filtered.length >= Math.min(4, unique.length) ? filtered : unique;
}

function extractiveSummary(pages, k) {
  const sents = sentencesOf(pages);
  if (sents.length < 2) return null;
  const tf = new Map();
  for (const s of sents) for (const t of new Set(terms(s.s))) tf.set(t, (tf.get(t) || 0) + 1);
  const top = [...tf.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40);
  const weight = new Map(top.map(([t, c], i) => [t, c * (1 - i / 80)]));
  const scored = sents.map((s, i) => {
    const ts = terms(s.s);
    const sc = ts.reduce((a, t) => a + (weight.get(t) || 0), 0) / Math.pow(Math.max(ts.length, 4), 0.6);
    const pos = i < sents.length * 0.1 ? 1.15 : 1; // slight boost for the opening
    return { ...s, i, score: sc * pos };
  });
  const n = Math.max(1, Math.min(k, Math.floor(sents.length / 2) || 1));
  const picked = [];
  for (const s of [...scored].sort((a, b) => b.score - a.score)) {
    if (picked.length >= n) break;
    const ts = new Set(terms(s.s));
    const dup = picked.some((p) => { const o = terms(p.s); const inter = o.filter((t) => ts.has(t)).length; return inter / Math.max(1, Math.min(o.length, ts.size)) > 0.7; });
    if (!dup) picked.push(s);
  }
  const show = surfaceWords(pages);
  return { points: picked.sort((a, b) => a.i - b.i), keywords: top.slice(0, 8).map(([t]) => show(t)) };
}

// ---------------- Summarize ----------------
export const summarizePdf = {
  async setup(ctx) {
    ctx.stage.append(await header(ctx));
    const out = h('div');
    ctx.stage.append(out);
    const length = segmented('Summary length', [['3', 'Short'], ['6', 'Medium'], ['12', 'Detailed']], '6');
    const modeNote = h('div');
    const ai = aiSettings((on) => { modeNote.replaceChildren(note(on ? 'AI mode: the extracted text is sent to Anthropic and Claude writes the summary.' : 'Browser mode: key sentences are picked on your device. Nothing is reworded or uploaded.', on ? 'info' : 'good')); });
    ctx.opts.append(length.el, modeNote, ai.el);
    modeNote.append(note(ai.enabled() ? 'AI mode: the extracted text is sent to Anthropic and Claude writes the summary.' : 'Browser mode: key sentences are picked on your device. Nothing is reworded or uploaded.', ai.enabled() ? 'info' : 'good'));
    const f = ctx.files[0];
    ctx.action('Summarize', async () => {
      const pages = await getPages(ctx);
      const k = +length.get();
      if (ai.enabled()) {
        const { text, truncated } = docForPrompt(pages);
        const box = h('div', { class: 'text-out' }, '');
        out.replaceChildren(h('h3', {}, 'Summary'), truncated ? note(`This document is longer than ${MAX_CHARS.toLocaleString()} characters; only the first part was summarized. Split it first for a complete summary.`, 'warn') : '', box);
        ctx.progress(0.6, 'Claude is writing the summary…');
        let acc = '';
        const target = { 3: 'a one-sentence overview followed by 3 key points', 6: 'a one-sentence overview followed by 5–6 key points', 12: 'a two-sentence overview followed by 10–12 key points' }[k];
        const res = await claude({
          system: 'You summarize documents faithfully. Use only information in the document. After each key point, cite the page it comes from as (p. N) using the [Page N] markers. Use plain text with "• " bullets, no markdown headings.',
          messages: [{ role: 'user', content: `Document:\n\n${text}\n\nWrite ${target}.` }],
          onText: (t) => { acc += t; box.textContent = acc; },
        });
        box.textContent = res;
        out.append(textActions(() => res, `${baseName(f.name)}_summary.txt`));
        return;
      }
      ctx.progress(0.7, 'Scoring sentences…');
      const sum = extractiveSummary(pages, k);
      if (!sum || !sum.points.length) throw new FriendlyError('There aren’t enough full sentences to summarize. Slide decks and tables have little running prose; try Chat with PDF to search them instead.');
      const asText = sum.points.map((p) => `• ${p.s} (p. ${p.page})`).join('\n');
      out.replaceChildren(
        h('h3', {}, 'Key points'),
        h('p', { class: 'muted small' }, 'Keywords: ' + sum.keywords.join(', ')),
        h('ul', { class: 'bullets' }, sum.points.map((p) => h('li', {}, p.s, h('span', { class: 'pref' }, `p. ${p.page}`)))),
        textActions(() => asText, `${baseName(f.name)}_summary.txt`));
    });
  },
};

// ---------------- Chat ----------------
function buildIndex(pages) {
  const passages = [];
  for (const p of pages) {
    const sents = p.text.replace(/\n(?!\n)/g, ' ').split(/(?<=[.!?])\s+|\n\n+/).map((s) => s.trim()).filter((s) => s.length > 3);
    for (let i = 0; i < sents.length; i += 2) {
      const text = sents.slice(i, i + 3).join(' ');
      passages.push({ page: p.page, text, terms: terms(text) });
    }
  }
  const df = new Map();
  for (const ps of passages) for (const t of new Set(ps.terms)) df.set(t, (df.get(t) || 0) + 1);
  const avg = passages.reduce((s, p) => s + p.terms.length, 0) / Math.max(1, passages.length);
  return { passages, df, avg, N: passages.length };
}

function search(index, q, k = 3) {
  const qt = [...new Set(terms(q))];
  if (!qt.length) return [];
  const { passages, df, avg, N } = index;
  const scored = passages.map((p) => {
    let score = 0;
    for (const t of qt) {
      const f = p.terms.filter((x) => x === t).length;
      if (!f) continue;
      const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
      score += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * p.terms.length / avg));
    }
    // Bonus for exact phrase.
    if (q.length > 6 && p.text.toLowerCase().includes(q.toLowerCase().trim())) score *= 1.6;
    return { ...p, score };
  }).filter((p) => p.score > 0).sort((a, b) => b.score - a.score);
  const out = [];
  for (const s of scored) { if (out.length >= k) break; if (!out.some((o) => o.page === s.page && o.text === s.text)) out.push(s); }
  return out;
}

function highlight(text, q) {
  const qs = [...new Set(words(q).filter((w) => !STOP.has(w) && w.length > 2))];
  let html = esc(text);
  for (const w of qs) html = html.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\p{L}]*)`, 'giu'), '<mark>$1</mark>');
  return html;
}

export const chatWithPdf = {
  async setup(ctx) {
    ctx.stage.append(await header(ctx));
    ctx.hideAction();
    const log = h('div', { class: 'chat-log', 'aria-live': 'polite' });
    const input = h('input', { type: 'text', placeholder: 'Ask a question about this PDF…', 'aria-label': 'Question' });
    const send = h('button', { type: 'submit', class: 'btn primary' }, 'Ask');
    const form = h('form', { class: 'chat-form' }, input, send);
    const sugg = h('div', { class: 'suggest-q' });
    ctx.stage.append(h('div', { class: 'chat' }, log, sugg, form));
    const modeNote = h('div');
    const setNote = (on) => modeNote.replaceChildren(note(on ? 'AI mode: Claude answers from the document text and cites pages.' : 'Browser mode: finds the passages that best match your question and shows their pages. Nothing leaves your device.', on ? 'info' : 'good'));
    const ai = aiSettings(setNote);
    setNote(ai.enabled());
    const clearBtn = h('button', { type: 'button', class: 'btn ghost small', onclick: () => { log.replaceChildren(); history.length = 0; } }, 'Clear conversation');
    ctx.opts.append(modeNote, ai.el, clearBtn);
    const msg = (role, content) => { const m = h('div', { class: 'msg ' + role }); if (typeof content === 'string') m.textContent = content; else m.append(content); log.append(m); log.scrollTop = log.scrollHeight; return m; };
    let pages, index;
    try {
      pages = await getPages(ctx);
      index = buildIndex(pages);
    } catch (e) {
      ctx.stage.append(note(e.message, 'error'));
      form.hidden = true;
      return;
    }
    // Suggested questions from frequent terms.
    const tf = new Map();
    for (const p of index.passages) for (const t of p.terms) tf.set(t, (tf.get(t) || 0) + 1);
    const show = surfaceWords(pages);
    // Topic-like words make better suggestions than verbs and adverbs.
    const top = [...tf.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => show(t)).filter((w) => !/(ed|ing|ly)$/.test(w) && w.length > 3).slice(0, 4);
    sugg.replaceChildren(...['What is this document about?', ...top.map((t) => `What does it say about ${t}?`)].map((q) => h('button', { type: 'button', class: 'chip', onclick: () => { input.value = q; form.requestSubmit(); } }, q)));
    msg('bot', `Ready. ${pages.length} page${pages.length === 1 ? '' : 's'} indexed — ask me anything about “${ctx.files[0].name}”.`);
    const history = [];
    let busy = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q || busy) return;
      input.value = '';
      msg('user', q);
      if (ai.enabled()) {
        busy = true; send.disabled = true;
        const bubble = msg('bot', '…');
        try {
          const { text, truncated } = docForPrompt(pages);
          history.push({ role: 'user', content: q });
          let acc = '';
          const ans = await claude({
            system: `Answer questions using only the document below. Cite pages as (p. N) using the [Page N] markers. If the answer is not in the document, say so plainly. Keep answers concise, in plain text.${truncated ? ' Note: only the first part of the document is included.' : ''}\n\n<document>\n${text}\n</document>`,
            messages: history.slice(-12),
            onText: (t) => { acc += t; bubble.textContent = acc; log.scrollTop = log.scrollHeight; },
          });
          bubble.textContent = ans;
          history.push({ role: 'assistant', content: ans });
        } catch (err) {
          history.pop();
          bubble.textContent = '⚠ ' + (err.message || 'Something went wrong.');
        } finally { busy = false; send.disabled = false; input.focus(); }
        return;
      }
      const hits = search(index, q);
      if (/what is (this|the) (document|pdf|file) about|summar/i.test(q)) {
        const sum = extractiveSummary(pages, 4);
        if (sum && sum.points.length) {
          const box = h('div', {}, 'Main points of the document:');
          sum.points.forEach((p) => box.append(h('div', { class: 'hit' }, p.s, h('span', { class: 'pref' }, `p. ${p.page}`))));
          msg('bot', box);
          return;
        }
      }
      if (!hits.length) { msg('bot', 'I couldn’t find a passage matching those words. Try different keywords, or switch on AI mode for written answers.'); return; }
      const box = h('div', {}, `Best matching passage${hits.length > 1 ? 's' : ''}:`);
      for (const hit of hits) {
        const d = h('div', { class: 'hit' });
        d.innerHTML = highlight(hit.text.length > 600 ? hit.text.slice(0, 600) + '…' : hit.text, q);
        d.append(h('span', { class: 'pref' }, `p. ${hit.page}`));
        box.append(d);
      }
      msg('bot', box);
    });
    input.focus();
  },
};

// ---------------- Translate ----------------
const LANGS = [['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['it', 'Italian'], ['pt', 'Portuguese'], ['nl', 'Dutch'], ['hi', 'Hindi'], ['zh', 'Chinese (Simplified)'], ['ja', 'Japanese'], ['ko', 'Korean'], ['ar', 'Arabic'], ['ru', 'Russian'], ['tr', 'Turkish'], ['pl', 'Polish']];
const langName = (c) => (LANGS.find((l) => l[0] === c) || [c, c])[1];

export const translatePdf = {
  async setup(ctx) {
    ctx.stage.append(await header(ctx));
    const out = h('div');
    ctx.stage.append(out);
    const hasChrome = typeof self !== 'undefined' && 'Translator' in self;
    const src = select('Document language', [['auto', 'Detect automatically'], ...LANGS], 'auto');
    const dst = select('Translate to', LANGS, (navigator.language || 'en').slice(0, 2) === 'en' ? 'es' : 'en');
    const engineNote = h('div');
    const setNote = (on) => engineNote.replaceChildren(
      hasChrome ? note('On-device translation with Chrome’s built-in translator. Nothing is uploaded.', 'good')
        : on ? note('AI mode: the extracted text is translated by Claude.', 'info')
          : note('This browser has no built-in translator. Use desktop Chrome 138 or newer, or add an Anthropic API key below to translate with Claude.', 'warn'));
    const ai = aiSettings(setNote);
    setNote(ai.enabled());
    const engine = hasChrome ? segmented('Engine', [['chrome', 'On-device (Chrome)'], ['ai', 'Claude (AI mode)']], 'chrome') : null;
    ctx.opts.append(src.el, dst.el, ...(engine ? [engine.el] : []), engineNote, ai.el);
    const f = ctx.files[0];
    ctx.action('Translate', async () => {
      const pages = await getPages(ctx);
      const useAi = !hasChrome || (engine && engine.get() === 'ai');
      let from = src.get();
      const to = dst.get();
      const box = h('div', { class: 'text-out' });
      if (useAi) {
        if (!ai.enabled()) throw new FriendlyError(hasChrome ? 'Add your Anthropic API key in AI mode settings, or switch the engine to On-device.' : 'Translation needs desktop Chrome 138+ or an Anthropic API key (AI mode).');
        out.replaceChildren(h('h3', {}, `Translation → ${langName(to)}`), box);
        let all = '';
        // Translate in batches of pages so long documents stream steadily.
        const batches = [];
        let cur = [];
        let len = 0;
        for (const p of pages) { if (len + p.text.length > 40000 && cur.length) { batches.push(cur); cur = []; len = 0; } cur.push(p); len += p.text.length; }
        if (cur.length) batches.push(cur);
        for (let b = 0; b < batches.length; b++) {
          const chunk = batches[b].map((p) => `[Page ${p.page}]\n${p.text}`).join('\n\n');
          ctx.progress(0.5 + 0.5 * (b / batches.length), `Translating part ${b + 1} of ${batches.length}…`);
          const res = await claude({
            system: `You are a professional translator. Translate the user's text into ${langName(to)}${from !== 'auto' ? ` from ${langName(from)}` : ''}. Keep the [Page N] markers and paragraph breaks exactly. Output only the translation.`,
            messages: [{ role: 'user', content: chunk }],
            onText: (t) => { all += t; box.textContent = all; },
          });
          void res;
          all += '\n\n';
        }
        box.textContent = all.trim();
        out.append(textActions(() => box.textContent, `${baseName(f.name)}_${to}.txt`));
        return;
      }
      // Chrome built-in Translator API.
      if (from === 'auto') {
        if (!('LanguageDetector' in self)) throw new FriendlyError('Choose the document language — automatic detection is not available in this browser.');
        let det, res;
        try {
          if (self.LanguageDetector.availability && (await withTimeout(self.LanguageDetector.availability(), 8000)) === 'unavailable') throw new Error('unavailable');
          det = await withTimeout(self.LanguageDetector.create(), 60000);
          res = await withTimeout(det.detect(pages.map((p) => p.text).join(' ').slice(0, 4000)), 20000);
        } catch {
          throw new FriendlyError('Automatic language detection is not available in this browser. Choose the document language above, or switch the engine to Claude (AI mode).');
        }
        from = res && res[0] ? res[0].detectedLanguage.split('-')[0] : 'en';
        det.destroy && det.destroy();
      }
      if (from === to) throw new FriendlyError(`The document already appears to be in ${langName(to)}. Choose a different target language.`);
      let avail;
      try { avail = await withTimeout(self.Translator.availability({ sourceLanguage: from, targetLanguage: to }), 8000); } catch { avail = 'unavailable'; }
      if (avail === 'unavailable') throw new FriendlyError(`Your browser cannot translate from ${langName(from)} to ${langName(to)}. Try another pair or use AI mode.`);
      ctx.progress(0.5, avail === 'available' ? 'Starting translator…' : 'Downloading the translation model (once per language pair)…');
      let tr;
      try {
        tr = await self.Translator.create({
          sourceLanguage: from, targetLanguage: to,
          monitor(m) { m.addEventListener('downloadprogress', (e) => ctx.progress(0.5 + 0.2 * (e.loaded || 0), 'Downloading the translation model…')); },
        });
      } catch (e) {
        if (/user activation|gesture/i.test(e.message)) throw new FriendlyError('Chrome needs one more click to download the translation model. Click Translate again.');
        throw new FriendlyError(`Your browser could not start its on-device translator for ${langName(from)} → ${langName(to)} (${e.message || 'unknown reason'}). Use desktop Chrome 138 or newer, or switch the engine to Claude (AI mode).`);
      }
      out.replaceChildren(h('h3', {}, `${langName(from)} → ${langName(to)}`), box);
      let result = '';
      for (let i = 0; i < pages.length; i++) {
        const lines = pages[i].text.split('\n');
        const outLines = [];
        for (const line of lines) outLines.push(line.trim() ? await withTimeout(tr.translate(line), 30000).catch(() => { throw new FriendlyError('The on-device translator stopped responding. Try again, or switch the engine to Claude (AI mode).'); }) : '');
        result += `[Page ${pages[i].page}]\n${outLines.join('\n')}\n\n`;
        box.textContent = result;
        ctx.progress(0.7 + 0.3 * ((i + 1) / pages.length), `Page ${i + 1} of ${pages.length}`);
      }
      tr.destroy && tr.destroy();
      out.append(textActions(() => result.trim(), `${baseName(f.name)}_${to}.txt`));
    });
  },
};

// ---------------- PDF to Text ----------------
export const pdfToText = {
  async setup(ctx) {
    ctx.stage.append(await header(ctx));
    const out = h('div');
    ctx.stage.append(out);
    const markers = checkbox('Add [Page N] markers', true);
    const layout = segmented('Line breaks', [['keep', 'Keep lines'], ['para', 'Join into paragraphs']], 'keep');
    ctx.opts.append(layout.el, markers.el);
    const f = ctx.files[0];
    ctx.action('Extract text', async () => {
      const pages = await getPages(ctx);
      const txt = pages.map((p) => {
        let t = p.text;
        if (layout.get() === 'para') t = t.replace(/-\n(?=\p{Ll})/gu, '').replace(/([^\n])\n(?!\n)/g, '$1 ');
        return (markers.get() ? `[Page ${p.page}]\n` : '') + t;
      }).join('\n\n');
      const wordsN = (txt.match(/\S+/g) || []).length;
      out.replaceChildren(h('p', { class: 'muted small' }, `${pages.length} page${pages.length === 1 ? '' : 's'} · ${wordsN.toLocaleString()} words · ${txt.length.toLocaleString()} characters`),
        textActions(() => txt, `${baseName(f.name)}.txt`), h('div', { class: 'text-out' }, txt));
    });
  },
};
