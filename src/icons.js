// Line icons for every tool, drawn on a 24px grid with a 1.8 stroke.
import { h } from './lib/util.js';
import { catColor } from './registry.js';

const DOC = '<path d="M14 2.8H7a2 2 0 0 0-2 2v14.4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.8z"/><path d="M14 2.8v5h5"/>';
const WORD = DOC + '<path d="M8.5 12h7M8.5 15h7M8.5 18h4.5"/>';
const SHEET = '<rect x="3.5" y="4" width="17" height="16" rx="2.2"/><path d="M3.5 9.4h17M3.5 14.7h17M9.6 4v16"/>';
const SLIDE = '<path d="M3 4h18"/><path d="M4.6 4v10.4a1.6 1.6 0 0 0 1.6 1.6h11.6a1.6 1.6 0 0 0 1.6-1.6V4"/><path d="M12 16v4.5M8.5 20.5h7M9 12.5v-2.6M12 12.5V7.6M15 12.5v-1.8"/>';
const PHOTO = '<rect x="3" y="3" width="18" height="18" rx="2.4"/><circle cx="9" cy="9" r="1.8"/><path d="m21 15-4.2-4.2a1.6 1.6 0 0 0-2.3 0L5 20.5"/>';
const PHOTO2 = '<rect x="3" y="3" width="18" height="18" rx="2.4" stroke-dasharray="3 2.2"/><circle cx="9" cy="9" r="1.8"/><path d="m21 15-4.2-4.2a1.6 1.6 0 0 0-2.3 0L5 20.5"/>';

const P = {
  'merge-pdf': '<rect x="3" y="3" width="8" height="10" rx="1.6"/><rect x="13" y="3" width="8" height="10" rx="1.6"/><path d="M7 13v2.5a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V13"/><path d="M12 17.5V21"/><path d="m9.6 19 2.4 2.4 2.4-2.4"/>',
  'split-pdf': '<rect x="7" y="2.8" width="10" height="8" rx="1.6"/><path d="M12 10.8v2.4"/><path d="M12 13.2 6.5 16M12 13.2l5.5 2.8"/><rect x="2.6" y="16" width="7.8" height="5.2" rx="1.4"/><rect x="13.6" y="16" width="7.8" height="5.2" rx="1.4"/>',
  'organize-pdf': '<rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6" stroke-dasharray="2.2 2"/>',
  'reorder-pdf-pages': '<rect x="3" y="3.5" width="9" height="7" rx="1.5"/><rect x="3" y="13.5" width="9" height="7" rx="1.5"/><path d="M17.5 4v16"/><path d="m14.8 6.8 2.7-2.8 2.7 2.8M14.8 17.2l2.7 2.8 2.7-2.8"/>',
  'remove-pdf-pages': DOC + '<path d="M9 14.5h6"/>',
  'extract-pdf-pages': '<path d="M12 2.8H7a2 2 0 0 0-2 2v14.4a2 2 0 0 0 2 2h4"/><path d="M12 2.8 17 7.8v3"/><path d="M15 14.5h6.2M18.4 11.6l2.9 2.9-2.9 2.9"/>',
  'rotate-pdf': '<path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M20.6 3.6V8h-4.4"/><rect x="9" y="9" width="6" height="6" rx="1.2"/>',
  'compress-pdf': '<path d="M4 14h6v6M20 10h-6V4"/><path d="m14 10 6.5-6.5M3.5 20.5 10 14"/>',
  'repair-pdf': '<path d="M14.6 6.3a1 1 0 0 0 0 1.4l1.7 1.7a1 1 0 0 0 1.4 0l3.6-3.6a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  'ocr-pdf': '<path d="M3 7.5V5a2 2 0 0 1 2-2h2.5M16.5 3H19a2 2 0 0 1 2 2v2.5M21 16.5V19a2 2 0 0 1-2 2h-2.5M7.5 21H5a2 2 0 0 1-2-2v-2.5"/><path d="M7.5 8.5h9M7.5 12h9M7.5 15.5h5.5"/>',
  'jpg-to-pdf': PHOTO,
  'png-to-pdf': PHOTO2,
  'word-to-pdf': WORD,
  'powerpoint-to-pdf': SLIDE,
  'excel-to-pdf': SHEET,
  'html-to-pdf': DOC + '<path d="m10 12.2-2.2 2.3 2.2 2.3M14 12.2l2.2 2.3-2.2 2.3"/>',
  'pdf-to-jpg': PHOTO,
  'pdf-to-png': PHOTO2,
  'pdf-to-word': WORD,
  'pdf-to-powerpoint': SLIDE,
  'pdf-to-excel': SHEET,
  'pdf-to-pdfa': '<rect x="2.8" y="3.5" width="18.4" height="5" rx="1.2"/><path d="M4.6 8.5v10a2 2 0 0 0 2 2h10.8a2 2 0 0 0 2-2v-10"/><path d="M10 12.5h4"/>',
  'edit-pdf': '<path d="M12 20.5h8.5"/><path d="M16.4 3.6a2.1 2.1 0 0 1 3 3L7.2 18.8l-4 1 1-4z"/>',
  'add-watermark': '<path d="M12 21.5a6.8 6.8 0 0 0 6.8-6.8c0-2-1-3.8-2.9-5.4S12.5 5.4 12 2.5c-.5 2.9-2 5.2-3.9 6.8S5.2 12.7 5.2 14.7a6.8 6.8 0 0 0 6.8 6.8z"/>',
  'add-page-numbers': DOC + '<path d="M10.2 12.5h4.6M9.7 16h4.6M11.4 10.8l-.8 7M14 10.8l-.8 7"/>',
  'crop-pdf': '<path d="M6 2.5V16a2 2 0 0 0 2 2h13.5"/><path d="M18 21.5V8a2 2 0 0 0-2-2H2.5"/>',
  'protect-pdf': '<rect x="4" y="10.5" width="16" height="10.5" rx="2.2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/><path d="M12 14.5v2.5"/>',
  'unlock-pdf': '<rect x="4" y="10.5" width="16" height="10.5" rx="2.2"/><path d="M8 10.5V7a4 4 0 0 1 7.8-1.2"/><path d="M12 14.5v2.5"/>',
  'sign-pdf': '<path d="M3 20.5h18"/><path d="M4 16.2c2.8-.6 4.4-3.4 5.2-7.4.6-3 2.9-3.2 3.3-1.4.6 2.6-2.4 6.3-3.3 8.8 1.6-1.6 3.1-2.9 3.9-2.1.6.6 0 1.9.8 2.1s1.9-1.3 3-1.3 1.4 1 2.6 1.1"/>',
  'redact-pdf': DOC + '<rect x="8" y="11.2" width="8" height="2.6" rx=".6" fill="currentColor" stroke="none"/><path d="M8 16.6h5"/>',
  'summarize-pdf': '<path d="M4 6h16M4 10.5h16M4 15h10M4 19.5h6"/><path d="m17.5 15.5 1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="currentColor" stroke-width="1"/>',
  'chat-with-pdf': '<path d="M20.5 14.5a2 2 0 0 1-2 2H8l-4.5 4V5.2a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z"/><path d="M8 8.5h8M8 12h5"/>',
  'translate-pdf': '<path d="M3 5h10M8 3v2M5 5c.8 3.4 3.4 6.4 6.8 8M11 5c-.8 3.6-3.6 6.8-7.5 8.8"/><path d="m12.5 21 4.3-10 4.2 10M14 17.6h5.6"/>',
  'pdf-to-text': '<path d="M4.5 7V4h15v3M9 20.5h6M12 4v16.5"/>',
};

/** The coloured icon tile for a tool. size: 'sm' | 'md' | 'lg' */
export function toolIcon(tool, size = 'md') {
  return h('span', { class: 'ticon ' + size, style: { '--c': catColor(tool.cat) }, 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[tool.id] || DOC}</svg>` });
}
