import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    // Lower newer syntax (class static blocks and similar) for Safari 15+ and Chrome 92+.
    target: ['es2021', 'safari15', 'chrome92', 'firefox90', 'edge92'],
    chunkSizeWarningLimit: 4000,
  },
  optimizeDeps: {
    // Pre-bundle everything a tool may load later, so opening a tool never makes the dev
    // server re-bundle dependencies (which breaks pages that are already open).
    include: ['@neslinesli93/qpdf-wasm', 'pdfjs-dist/legacy/build/pdf.mjs', 'pdf-lib', 'jszip', 'docx', 'pptxgenjs', 'xlsx', 'mammoth', 'tesseract.js', 'html2canvas', 'sortablejs', '@anthropic-ai/sdk'],
  },
  worker: { format: 'es' },
});
