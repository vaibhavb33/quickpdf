import { h } from './lib/util.js';

export const FAQ = [
  ['Is PDFShots free to use?', 'Yes. Every tool is free with no account, no watermark and no daily limit.'],
  ['Which tools upload my file?', 'None. All 34 tools run inside your browser. The only time anything leaves your device is if you switch on the optional AI mode in Summarize, Chat or Translate with your own Anthropic API key: then only the extracted text (never the PDF) goes directly from your browser to Anthropic.'],
  ['Do I need an internet connection?', 'Only to load the page and, the first time you use OCR, to download the recognition model for your language. The work itself happens offline.'],
  ['How large can my files be?', 'Up to 100 MB per file. Very large or long documents depend on your device’s memory; a laptop handles several hundred pages comfortably.'],
  ['Does PDFShots work on a phone or tablet?', 'Yes. The layout adapts to small screens and all tools work in current mobile browsers. On-device translation needs desktop Chrome 138 or newer.'],
  ['What if a file can’t be converted?', 'You get a clear message explaining why — for example, that a PDF is password-protected or scanned — instead of a broken or empty file.'],
  ['Are Word, Excel and PowerPoint conversions exact?', 'They are faithful for normal documents: text, headings, lists, tables and images are kept. Complex layouts (text wrapping around shapes, SmartArt, charts) are simplified because there is no Office engine in the browser.'],
];

export function securityPage() {
  return h('main', { id: 'main', class: 'wrap prose-page' },
    h('p', { class: 'kicker' }, 'Security'),
    h('h1', {}, 'How your files stay private'),
    h('p', { class: 'lede' }, 'PDFShots is built so that your documents never need to leave your device. Here is exactly what happens when you use a tool.'),
    h('div', { class: 'steps-grid' },
      [['1', 'The tool code loads', 'Opening a tool downloads the JavaScript and WebAssembly that do the work: PDF.js for reading, pdf-lib for writing, qpdf for encryption and repair, Tesseract for OCR.'],
        ['2', 'Your file is read locally', 'When you choose a file, the browser reads it into the memory of this tab. It is never sent in a network request.'],
        ['3', 'The result is handed back', 'The finished file is created in memory and offered as a download. Closing the tab clears everything.']].map(([n, a, b]) => h('article', { class: 'why-card' }, h('span', { class: 'why-n' }, n), h('h3', {}, a), h('p', {}, b)))),
    h('h2', {}, 'Check it yourself'),
    h('p', {}, 'Open your browser’s developer tools, switch to the Network tab and run any tool. You will see the page’s own code load, and no request carrying your file.'),
    h('h2', {}, 'Optional AI mode'),
    h('p', {}, 'Summarize, Chat and Translate work without any AI service. If you choose to add your own Anthropic API key, the extracted text — not the PDF file — is sent directly from your browser to Anthropic’s API to generate the answer. The key is kept only in this browser’s local storage and you can remove it at any time from the tool’s settings.'),
    h('h2', {}, 'Encryption strength'),
    h('p', {}, 'Protect PDF uses qpdf to apply 256-bit AES encryption, the strongest standard PDF encryption. Redact PDF removes content for good by replacing redacted pages with flattened images, so the hidden text cannot be copied back out.'));
}

export function privacyPage() {
  return h('main', { id: 'main', class: 'wrap prose-page' },
    h('p', { class: 'kicker' }, 'Privacy policy'),
    h('h1', {}, 'Privacy'),
    h('p', { class: 'lede' }, 'Short version: we do not collect your files, and we do not use tracking cookies.'),
    h('h2', {}, 'Files'),
    h('p', {}, 'Files are processed in your browser and are never transmitted to us. We cannot see, store or recover them.'),
    h('h2', {}, 'Stored preferences'),
    h('p', {}, 'Your browser’s local storage keeps your language, light/dark theme and — only if you enter one — your Anthropic API key for AI mode. Nothing else is stored.'),
    h('h2', {}, 'Third parties'),
    h('p', {}, 'OCR downloads the Tesseract engine and its language model from the jsDelivr CDN the first time you use it (your file is not sent). AI mode, if you turn it on, sends extracted text to Anthropic under their API terms. No analytics or advertising scripts are loaded.'));
}
