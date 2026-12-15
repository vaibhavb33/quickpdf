# Quire — private PDF tools in the browser

A redesigned take on the longpdf.com feature set: 34 PDF tools that run entirely in the browser.
Files are never uploaded. The only network use is loading the OCR engine (tesseract.js, from a CDN)
and, only if you switch on AI mode and add your own Anthropic API key, sending extracted text to Claude.

## Run

```
npm install
npm run dev        # http://localhost:5199
npm run build      # static site in dist/ — host it anywhere
npm run preview    # serve the built site
```

## Tools

- **Pages:** Merge, Split, Organize, Reorder, Rotate, Remove pages, Extract pages
- **Optimize:** Compress, Repair, OCR (15 languages)
- **To PDF:** JPG, PNG, Word, Excel/CSV, PowerPoint, HTML (file or pasted code)
- **From PDF:** JPG, PNG, Word (editable or exact look), PowerPoint, Excel, PDF/A (1b, 2b)
- **Edit:** Edit PDF (text, images, shapes, drawing, highlight, whiteout, links), Watermark, Page numbers, Crop, Sign, Redact
- **Secure:** Protect (AES-256), Unlock
- **AI & text:** Summarize, Chat with PDF, Translate, PDF to Text. They work offline by default; AI mode with Claude is optional.

The site is available in English, Spanish, French, German, Portuguese and Hindi, with light and dark themes.

## Known limits

- Office conversions (Word, Excel and PowerPoint, in both directions) are close but not pixel-identical to Microsoft Office.
  Office-to-PDF pages are rendered images with a selectable text layer.
- On-device translation needs desktop Chrome 138+ with its built-in Translator. Elsewhere, use AI mode.
- Redacted pages are flattened to images, so the removed content is truly gone. Words right next to a box may also drop out of the search layer.
- Sign adds a visual signature, not a certified digital signature.
- Tool option labels are in English in every language. The rest of the site is translated.

`test-fixtures/` contains sample files and a dev-only browser test harness. It isn't part of the build.
