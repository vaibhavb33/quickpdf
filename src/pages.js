import { h } from './lib/util.js';
import { PAGES } from './seo/content.js';

export const FAQ = [
  ['Is PDFShots free to use?', 'Yes. Every tool is free with no account, no watermark and no daily limit.'],
  ['Which tools upload my file?', 'None. All 34 tools run inside your browser. The only time anything leaves your device is if you switch on the optional AI mode in Summarize, Chat or Translate with your own Anthropic API key: then only the extracted text (never the PDF) goes directly from your browser to Anthropic.'],
  ['Do I need an internet connection?', 'Only to load the page and, the first time you use OCR, to download the recognition model for your language. The work itself happens offline.'],
  ['How large can my files be?', 'Up to 100 MB per file. Very large or long documents depend on your device’s memory; a laptop handles several hundred pages comfortably.'],
  ['Does PDFShots work on a phone or tablet?', 'Yes. The layout adapts to small screens and all tools work in current mobile browsers. On-device translation needs desktop Chrome 138 or newer.'],
  ['What if a file can’t be converted?', 'You get a clear message explaining why — for example, that a PDF is password-protected or scanned — instead of a broken or empty file.'],
  ['Are Word, Excel and PowerPoint conversions exact?', 'They are faithful for normal documents: text, headings, lists, tables and images are kept. Complex layouts (text wrapping around shapes, SmartArt, charts) are simplified because there is no Office engine in the browser.'],
];

const prose = (sections) => sections.flatMap(([title, paras]) => [h('h2', {}, title), ...paras.map((p) => h('p', {}, p))]);

export function securityPage() {
  const p = PAGES.security;
  return h('main', { id: 'main', class: 'wrap prose-page' },
    h('p', { class: 'kicker' }, 'Security'),
    h('h1', {}, p.h1),
    h('p', { class: 'lede' }, p.intro),
    h('div', { class: 'steps-grid' }, p.steps.map(([a, b], i) => h('article', { class: 'why-card' }, h('span', { class: 'why-n' }, String(i + 1)), h('h2', { class: 'step-t' }, a), h('p', {}, b)))),
    prose(p.sections));
}

export function privacyPage() {
  const p = PAGES.privacy;
  return h('main', { id: 'main', class: 'wrap prose-page' },
    h('p', { class: 'kicker' }, 'Privacy policy'),
    h('h1', {}, p.h1),
    h('p', { class: 'lede' }, p.intro),
    h('p', { class: 'muted small' }, 'Last updated: ' + p.updated),
    prose(p.sections));
}
