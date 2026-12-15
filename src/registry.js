// Registry of every tool: metadata only. Implementations are lazy-loaded by id.
export const CATEGORIES = [
  { id: 'pages', color: '#6366F1' },
  { id: 'optimize', color: '#0D9488' },
  { id: 'to', color: '#2563EB' },
  { id: 'from', color: '#A855F7' },
  { id: 'edit', color: '#D97706' },
  { id: 'secure', color: '#E11D48' },
  { id: 'ai', color: '#0891B2' },
];

// Most-used tools first, the way people look for them.
export const POPULAR = ['merge-pdf', 'split-pdf', 'compress-pdf', 'edit-pdf', 'pdf-to-word', 'word-to-pdf', 'pdf-to-jpg', 'jpg-to-pdf', 'sign-pdf', 'pdf-to-excel', 'excel-to-pdf', 'pdf-to-powerpoint', 'powerpoint-to-pdf', 'organize-pdf', 'rotate-pdf', 'protect-pdf', 'unlock-pdf', 'add-watermark', 'add-page-numbers', 'ocr-pdf', 'summarize-pdf', 'chat-with-pdf', 'translate-pdf', 'crop-pdf', 'redact-pdf', 'repair-pdf', 'html-to-pdf', 'pdf-to-pdfa', 'png-to-pdf', 'pdf-to-png', 'remove-pdf-pages', 'extract-pdf-pages', 'reorder-pdf-pages', 'pdf-to-text'];

// Filter chips group "to" and "from" under one "convert" chip, like the original.
export const FILTERS = ['all', 'pages', 'optimize', 'convert', 'edit', 'secure', 'ai'];

const PDF = { mime: ['application/pdf'], ext: ['pdf'] };
const IMG_JPG = { mime: ['image/jpeg'], ext: ['jpg', 'jpeg'] };
const IMG_PNG = { mime: ['image/png'], ext: ['png'] };

export const TOOLS = [
  // Pages & Merge
  { id: 'merge-pdf', cat: 'pages', mono: 'Mg', accept: PDF, multiple: true, min: 2, mod: 'pages' },
  { id: 'split-pdf', cat: 'pages', mono: 'Sp', accept: PDF, mod: 'pages' },
  { id: 'organize-pdf', cat: 'pages', mono: 'Or', accept: PDF, multiple: true, mod: 'pages' },
  { id: 'reorder-pdf-pages', cat: 'pages', mono: 'Ro', accept: PDF, mod: 'pages' },
  { id: 'remove-pdf-pages', cat: 'pages', mono: 'Rm', accept: PDF, mod: 'pages' },
  { id: 'extract-pdf-pages', cat: 'pages', mono: 'Ex', accept: PDF, mod: 'pages' },
  { id: 'rotate-pdf', cat: 'pages', mono: 'Rt', accept: PDF, mod: 'pages' },
  // Compress & Repair
  { id: 'compress-pdf', cat: 'optimize', mono: 'Cm', accept: PDF, mod: 'optimize' },
  { id: 'repair-pdf', cat: 'optimize', mono: 'Rp', accept: PDF, mod: 'optimize' },
  { id: 'ocr-pdf', cat: 'optimize', mono: 'Oc', accept: PDF, mod: 'optimize' },
  // Convert to PDF
  { id: 'jpg-to-pdf', cat: 'to', mono: 'Jp', accept: { mime: ['image/jpeg', 'image/webp'], ext: ['jpg', 'jpeg', 'webp'] }, multiple: true, mod: 'to' },
  { id: 'png-to-pdf', cat: 'to', mono: 'Pn', accept: { mime: ['image/png', 'image/gif', 'image/bmp'], ext: ['png', 'gif', 'bmp'] }, multiple: true, mod: 'to' },
  { id: 'word-to-pdf', cat: 'to', mono: 'Wd', accept: { mime: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'], ext: ['docx'] }, mod: 'to' },
  { id: 'powerpoint-to-pdf', cat: 'to', mono: 'Pp', accept: { mime: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'], ext: ['pptx'] }, mod: 'to' },
  { id: 'excel-to-pdf', cat: 'to', mono: 'Xl', accept: { mime: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel', 'text/csv'], ext: ['xlsx', 'xls', 'csv', 'ods'] }, mod: 'to' },
  { id: 'html-to-pdf', cat: 'to', mono: 'Ht', accept: { mime: ['text/html'], ext: ['html', 'htm'] }, mod: 'to', optionalFile: true },
  // Convert from PDF
  { id: 'pdf-to-jpg', cat: 'from', mono: 'Jp', accept: PDF, mod: 'from' },
  { id: 'pdf-to-png', cat: 'from', mono: 'Pn', accept: PDF, mod: 'from' },
  { id: 'pdf-to-word', cat: 'from', mono: 'Wd', accept: PDF, mod: 'from' },
  { id: 'pdf-to-powerpoint', cat: 'from', mono: 'Pp', accept: PDF, mod: 'from' },
  { id: 'pdf-to-excel', cat: 'from', mono: 'Xl', accept: PDF, mod: 'from' },
  { id: 'pdf-to-pdfa', cat: 'from', mono: 'Pa', accept: PDF, mod: 'from' },
  // Edit & Annotate
  { id: 'edit-pdf', cat: 'edit', mono: 'Ed', accept: PDF, mod: 'edit' },
  { id: 'add-watermark', cat: 'edit', mono: 'Wm', accept: PDF, mod: 'edit' },
  { id: 'add-page-numbers', cat: 'edit', mono: '#', accept: PDF, mod: 'edit' },
  { id: 'crop-pdf', cat: 'edit', mono: 'Cr', accept: PDF, mod: 'edit' },
  // Sign & Protect
  { id: 'protect-pdf', cat: 'secure', mono: 'Pr', accept: PDF, mod: 'secure' },
  { id: 'unlock-pdf', cat: 'secure', mono: 'Ul', accept: PDF, mod: 'secure' },
  { id: 'sign-pdf', cat: 'secure', mono: 'Sg', accept: PDF, mod: 'edit' },
  { id: 'redact-pdf', cat: 'secure', mono: 'Rd', accept: PDF, mod: 'edit' },
  // AI & Text
  { id: 'summarize-pdf', cat: 'ai', mono: 'Su', accept: PDF, mod: 'ai' },
  { id: 'chat-with-pdf', cat: 'ai', mono: 'Ch', accept: PDF, mod: 'ai' },
  { id: 'translate-pdf', cat: 'ai', mono: 'Tr', accept: PDF, mod: 'ai' },
  { id: 'pdf-to-text', cat: 'ai', mono: 'Tx', accept: PDF, mod: 'ai' },
];

export const toolById = (id) => TOOLS.find((t) => t.id === id);

export function catColor(cat) {
  return (CATEGORIES.find((c) => c.id === cat) || CATEGORIES[0]).color;
}

export function fileExt(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || '');
  return m ? m[1].toLowerCase() : '';
}

export function fileMatches(tool, file) {
  const ext = fileExt(file.name);
  return tool.accept.ext.includes(ext) || (file.type && tool.accept.mime.includes(file.type));
}

export function acceptAttr(tool) {
  return [...tool.accept.ext.map((e) => '.' + e), ...tool.accept.mime].join(',');
}

// Related tools shown at the bottom of each tool page.
export const RELATED = {
  'merge-pdf': ['split-pdf', 'organize-pdf', 'compress-pdf', 'add-page-numbers'],
  'split-pdf': ['extract-pdf-pages', 'merge-pdf', 'remove-pdf-pages', 'organize-pdf'],
  'organize-pdf': ['merge-pdf', 'rotate-pdf', 'remove-pdf-pages', 'reorder-pdf-pages'],
  'reorder-pdf-pages': ['organize-pdf', 'rotate-pdf', 'merge-pdf', 'add-page-numbers'],
  'remove-pdf-pages': ['extract-pdf-pages', 'split-pdf', 'organize-pdf', 'compress-pdf'],
  'extract-pdf-pages': ['split-pdf', 'remove-pdf-pages', 'merge-pdf', 'pdf-to-jpg'],
  'rotate-pdf': ['organize-pdf', 'crop-pdf', 'reorder-pdf-pages', 'compress-pdf'],
  'compress-pdf': ['merge-pdf', 'repair-pdf', 'pdf-to-jpg', 'protect-pdf'],
  'repair-pdf': ['compress-pdf', 'ocr-pdf', 'unlock-pdf', 'pdf-to-pdfa'],
  'ocr-pdf': ['pdf-to-text', 'summarize-pdf', 'pdf-to-word', 'translate-pdf'],
  'summarize-pdf': ['chat-with-pdf', 'pdf-to-text', 'translate-pdf', 'ocr-pdf'],
  'chat-with-pdf': ['summarize-pdf', 'pdf-to-text', 'translate-pdf', 'ocr-pdf'],
  'translate-pdf': ['ocr-pdf', 'extract-pdf-pages', 'pdf-to-text', 'summarize-pdf'],
  'pdf-to-text': ['ocr-pdf', 'summarize-pdf', 'pdf-to-word', 'chat-with-pdf'],
};

export function relatedFor(id) {
  if (RELATED[id]) return RELATED[id];
  const t = toolById(id);
  return TOOLS.filter((x) => x.cat === t.cat && x.id !== id).slice(0, 3).map((x) => x.id).concat(['compress-pdf'].filter((x) => x !== id)).slice(0, 4);
}
