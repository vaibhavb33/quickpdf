import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// Writes one static HTML file per page (dist/merge-pdf.html and so on) with that page's
// title, description, canonical URL, JSON-LD and readable content, so search engines and
// AI crawlers that don't run JavaScript see a real page. The app replaces the static body
// with the interactive tool as soon as it starts. Also writes sitemap.xml and llms.txt.
function prerender() {
  let outDir = 'dist';
  return {
    name: 'pdfshots-prerender',
    apply: 'build',
    configResolved(c) { outDir = path.resolve(c.root, c.build.outDir); },
    async closeBundle() {
      // Imported here, after the build, so the app's modules load in Node only for this step.
      const { ROUTES, headTags, bodyFor } = await import('./src/seo/render.js');
      const { sitemapXml, llmsTxt, shell } = await import('./src/seo/render.js');
      const { blogIndexHtml, blogPostHtml } = await import('./src/blog/page.js');
      const body = (route) => route === 'blog' ? shell(blogIndexHtml()) : route.startsWith('blog/') ? shell(blogPostHtml(route.slice(5))) : bodyFor(route);
      fs.mkdirSync(path.join(outDir, 'blog'), { recursive: true });
      const base = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
      // Remove the per-page tags from the built page; headTags() writes them for each route.
      const stripped = base
        .replace(/\s*<title>[\s\S]*?<\/title>/, '')
        .replace(/\s*<meta name="description"[^>]*>/, '')
        .replace(/\s*<link rel="canonical"[^>]*>/, '')
        .replace(/\s*<meta property="og:(url|title|description)"[^>]*>/g, '')
        .replace(/\s*<meta name="twitter:(title|description|image|image:alt)"[^>]*>/g, '')
        .replace(/\s*<meta property="og:(type|image|image:type|image:width|image:height|image:alt)"[^>]*>/g, '')
        .replace(/\s*<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/, '');
      const page = (route, robots) => stripped
        .replace('<meta name="robots" content="index, follow" />', `<meta name="robots" content="${robots}" />`)
        .replace(/(<meta name="viewport"[^>]*>)/, `$1\n  ${headTags(route)}`)
        .replace('<div id="app"></div>', `<div id="app">${body(route)}</div>`);
      for (const route of ROUTES) fs.writeFileSync(path.join(outDir, (route || 'index') + '.html'), page(route, 'index, follow'));
      // Vercel serves 404.html with a 404 status for unknown paths; the app shows its not-found page.
      fs.writeFileSync(path.join(outDir, '404.html'), stripped.replace('<meta name="robots" content="index, follow" />', '<meta name="robots" content="noindex" />').replace(/(<meta name="viewport"[^>]*>)/, '$1\n  <title>Page not found – PDFShots</title>'));
      const today = new Date().toISOString().slice(0, 10);
      fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemapXml(today));
      fs.writeFileSync(path.join(outDir, 'llms.txt'), llmsTxt());
      this.info?.(`pre-rendered ${ROUTES.length} pages, sitemap.xml and llms.txt`);
    },
  };
}

export default defineConfig({
  // Absolute asset paths, so nested page URLs such as /merge-pdf load /assets/... correctly.
  base: '/',
  plugins: [prerender()],
  build: {
    // Lower newer syntax (class static blocks and similar) for Safari 15+ and Chrome 92+.
    target: ['es2021', 'safari15', 'chrome92', 'firefox90', 'edge92'],
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        // Emit the pdf.js worker as .js: some servers (nginx's default types) send .mjs as a
        // download, which browsers refuse to run as a module.
        assetFileNames: (a) => (/\.mjs$/.test(a.names?.[0] || a.name || '') ? 'assets/[name]-[hash].js' : 'assets/[name]-[hash][extname]'),
      },
    },
  },
  optimizeDeps: {
    // Pre-bundle everything a tool may load later, so opening a tool never makes the dev
    // server re-bundle dependencies (which breaks pages that are already open).
    include: ['@neslinesli93/qpdf-wasm', 'pdfjs-dist/legacy/build/pdf.mjs', 'pdf-lib', 'jszip', 'docx', 'pptxgenjs', 'xlsx', 'mammoth', 'tesseract.js', 'html2canvas', 'sortablejs', '@anthropic-ai/sdk'],
  },
  worker: { format: 'es' },
});
