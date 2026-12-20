// Head tags, structured data and static HTML for every page.
// Used in two places, so search engines and people see the same content:
//  - at build time (vite.config.js) to write dist/<route>/index.html for crawlers that don't run JavaScript;
//  - in the app (main.js) to keep <title>, meta tags and JSON-LD in step with the current page.
import { TOOLS, CATEGORIES, POPULAR, toolById, relatedFor } from '../registry.js';
import { HOWTO } from '../howto.js';
import { SITE, PAGES, TOOL_SEO } from './content.js';
import { TOOL_MORE } from './more.js';
import { FAQ } from '../pages.js';
import { POSTS, CLUSTERS, postBySlug, clusterOf, postsForTool } from '../blog/meta.js';

// English names, independent of the visitor's language setting.
import { toolName as trName } from '../i18n.js';
const NAMES = {};
const nameOf = (id) => NAMES[id] || (NAMES[id] = trName(id));

export const CAT_LABEL = {
  pages: 'Pages & Merge', optimize: 'Compress & Repair', to: 'Convert to PDF', from: 'Convert from PDF',
  edit: 'Edit & Annotate', secure: 'Sign & Protect', ai: 'AI & Text',
};

export const ROUTES = ['', 'tools', 'security', 'privacy', ...TOOLS.map((t) => t.id), 'blog', ...POSTS.map((p) => 'blog/' + p.slug)];
export const urlFor = (route) => SITE.url + (route ? '/' + route : '/');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const OG_IMAGE = SITE.url + '/og-image.png';
export const OG_ALT = 'PDFShots: free PDF tools that never upload your files. 34 tools, no sign-up, no watermark, no daily limit.';
const ORG = { '@type': 'Organization', '@id': SITE.url + '/#org', name: SITE.name, url: SITE.url + '/', logo: SITE.url + '/favicon.svg', image: OG_IMAGE, description: 'Free PDF tools that run in the web browser, so files are never uploaded.' };
const WEBSITE = { '@type': 'WebSite', '@id': SITE.url + '/#website', name: SITE.name, url: SITE.url + '/', publisher: { '@id': ORG['@id'] }, inLanguage: 'en' };

function crumbs(items) {
  return { '@type': 'BreadcrumbList', itemListElement: items.map(([name, route], i) => ({ '@type': 'ListItem', position: i + 1, name, item: urlFor(route) })) };
}
const faqLd = (faq) => ({ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

/** Title, description, canonical URL and JSON-LD for a route. */
export function headFor(route) {
  const url = urlFor(route);
  if (!route) {
    const app = {
      '@type': 'WebApplication', '@id': SITE.url + '/#app', name: SITE.name, url: SITE.url + '/', description: SITE.desc, image: OG_IMAGE,
      applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any (runs in a web browser)', browserRequirements: 'Requires a modern web browser with JavaScript',
      isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@id': ORG['@id'] },
      featureList: POPULAR.map(nameOf),
    };
    const list = { '@type': 'ItemList', name: 'PDF tools', itemListElement: POPULAR.map((id, i) => ({ '@type': 'ListItem', position: i + 1, name: nameOf(id), url: urlFor(id) })) };
    return { title: SITE.title, desc: SITE.desc, url, ld: [ORG, WEBSITE, app, list, faqLd(FAQ)] };
  }
  if (route === 'blog') {
    const title = 'PDF Guides and How-Tos: Compress, Convert, Sign | PDFShots';
    const desc = 'Step-by-step PDF guides: compress a PDF to 100 KB, merge and split files, redact and protect documents, convert scans to Word and sign PDFs for free.';
    const blog = { '@type': 'Blog', '@id': url + '#blog', name: 'PDFShots guides', url, description: desc, publisher: { '@id': ORG['@id'] }, inLanguage: 'en',
      blogPost: POSTS.map((p) => ({ '@type': 'BlogPosting', headline: p.h1, url: urlFor('blog/' + p.slug), datePublished: p.date })) };
    return { title, desc, url, ld: [ORG, WEBSITE, blog, crumbs([['Home', ''], ['Guides', 'blog']])] };
  }
  if (route.startsWith('blog/')) {
    const p = postBySlug(route.slice(5));
    if (!p) return null;
    const image = SITE.url + '/blog/' + p.slug + '.webp';
    const post = {
      '@type': 'BlogPosting', '@id': url + '#article', headline: p.h1, name: p.title, description: p.desc, url, mainEntityOfPage: url,
      image: { '@type': 'ImageObject', url: image, width: 1200, height: 630 }, datePublished: p.date, dateModified: p.date,
      author: { '@type': 'Organization', name: 'PDFShots team', url: SITE.url + '/' }, publisher: { '@id': ORG['@id'] },
      articleSection: clusterOf(p.cluster)[1], keywords: p.kw, inLanguage: 'en', isPartOf: { '@id': urlFor('blog') + '#blog' },
      about: p.tools.map((id) => ({ '@type': 'SoftwareApplication', name: nameOf(id), url: urlFor(id), applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any (web browser)' })),
    };
    return { title: p.title, desc: p.desc, url, image, imageAlt: p.alt, type: 'article', ld: [ORG, post, crumbs([['Home', ''], ['Guides', 'blog'], [p.h1, route]])] };
  }
  if (PAGES[route]) {
    const p = PAGES[route];
    const page = { '@type': route === 'privacy' ? 'WebPage' : route === 'tools' ? 'CollectionPage' : 'AboutPage', name: p.h1, url, description: p.desc, isPartOf: { '@id': WEBSITE['@id'] }, about: { '@id': ORG['@id'] }, inLanguage: 'en' };
    if (p.updated) page.dateModified = p.updated;
    return { title: p.title, desc: p.desc, url, ld: [ORG, page, crumbs([['Home', ''], [p.h1, route]])] };
  }
  const tool = toolById(route);
  if (!tool) return null;
  const s = TOOL_SEO[route];
  const name = nameOf(route);
  const how = HOWTO[route];
  const app = {
    '@type': 'WebApplication', name: `${name} – ${SITE.name}`, url, description: s.desc, image: OG_IMAGE,
    applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any (runs in a web browser)',
    isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    featureList: s.why.map(([a]) => a), keywords: s.kw.join(', '), publisher: { '@id': ORG['@id'] }, isPartOf: { '@id': WEBSITE['@id'] },
  };
  const ld = [ORG, app, crumbs([['Home', ''], ['All tools', 'tools'], [name, route]]), faqLd(toolSections(route).faq)];
  if (how) ld.push({ '@type': 'HowTo', name: `How to use ${name}`, description: s.lead, tool: { '@type': 'HowToTool', name: `${SITE.name} ${name}` }, step: how.steps.map((x, i) => ({ '@type': 'HowToStep', position: i + 1, text: x })) });
  return { title: s.title, desc: s.desc, url, ld };
}

/** <head> tags that change per page (the rest of index.html stays as built). */
export function headTags(route) {
  const m = headFor(route);
  const graph = JSON.stringify({ '@context': 'https://schema.org', '@graph': m.ld }).replace(/</g, '\\u003c');
  return [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.desc)}" />`,
    `<link rel="canonical" href="${m.url}" />`,
    `<meta property="og:url" content="${m.url}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.desc)}" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.desc)}" />`,
    `<meta property="og:type" content="${m.type || 'website'}" />`,
    `<meta property="og:image" content="${m.image || OG_IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(m.imageAlt || OG_ALT)}" />`,
    `<meta name="twitter:image" content="${m.image || OG_IMAGE}" />`,
    `<meta name="twitter:image:alt" content="${esc(m.imageAlt || OG_ALT)}" />`,
    `<script type="application/ld+json" id="ld-page">${graph}</script>`,
  ].join('\n  ');
}

// ---------- static page bodies (shown until the app starts, and to crawlers) ----------
const link = (id) => `<a href="/${id}">${esc(nameOf(id))}</a>`;

export function shell(main) {
  const nav = ['merge-pdf', 'split-pdf', 'compress-pdf', 'edit-pdf', 'pdf-to-word', 'sign-pdf'].map(link).join(' ');
  const foot = CATEGORIES.map((c) => `<div><h2>${esc(CAT_LABEL[c.id])}</h2><ul>${TOOLS.filter((t) => t.cat === c.id).map((t) => `<li>${link(t.id)}</li>`).join('')}</ul></div>`).join('');
  return `<header class="pre-head"><a href="/" class="pre-logo">${SITE.name}</a><nav aria-label="Main">${nav} <a href="/tools">All tools</a> <a href="/blog">Guides</a></nav></header>
<main id="main" class="pre-main">${main}</main>
<footer class="pre-foot"><nav aria-label="All tools">${foot}</nav><p><a href="/blog">PDF guides</a> · <a href="/security">How it works</a> · <a href="/privacy">Privacy</a> · © ${SITE.name}</p></footer>`;
}

/** Guides that explain this tool (internal links from tool page to articles). */
export const guidesFor = (id) => postsForTool(id).slice(0, 4);
const guidesHtml = (id) => { const g = guidesFor(id); return g.length ? `<h2>Guides for ${esc(nameOf(id))}</h2><ul>${g.map((p) => `<li><a href="/blog/${p.slug}">${esc(p.h1)}</a></li>`).join('')}</ul>` : ''; };
export const HOME_GUIDES = ['compress-pdf-to-100kb', 'merge-pdf-files', 'scanned-pdf-to-word', 'how-to-sign-a-pdf', 'how-to-redact-a-pdf', 'are-online-pdf-tools-safe'];

export function toolSections(id) {
  const s = TOOL_SEO[id];
  const name = nameOf(id);
  return {
    s, name,
    // 'Merge PDF files online' -> 'Why use PDFShots to merge PDF files online' (acronyms such as PDF keep their case).
    whyTitle: `Why use ${SITE.name} to ${/^[A-Z][a-z]/.test(s.h1) ? s.h1[0].toLowerCase() + s.h1.slice(1) : s.h1}`,
    faqTitle: `${name}: frequently asked questions`,
    useTitle: `When to use ${name}`,
    tipsTitle: `Tips for better results`,
    more: TOOL_MORE[id],
    faq: [...s.faq, ...(TOOL_MORE[id] ? TOOL_MORE[id].faq : [])],
  };
}

export function bodyFor(route) {
  if (!route) {
    const groups = CATEGORIES.map((c) => `<section><h2>${esc(CAT_LABEL[c.id])}</h2><ul>${TOOLS.filter((t) => t.cat === c.id).map((t) => `<li>${link(t.id)}: ${esc(TOOL_SEO[t.id].lead)}</li>`).join('')}</ul></section>`).join('');
    return shell(`<h1>Every PDF tool you need, working right in your browser</h1>
<p>${esc(SITE.intro)}</p>
<h2>Why PDFShots is different</h2>
<ul><li><strong>No upload:</strong> files are processed on your device, not on a server.</li><li><strong>No sign-up:</strong> every tool works without an account.</li><li><strong>No watermark or daily limit:</strong> use any tool as often as you need.</li><li><strong>34 tools:</strong> merge, split, compress, convert, edit, sign, protect, OCR and AI tools.</li></ul>
${groups}
<h2>PDF guides</h2><ul>${HOME_GUIDES.map((s) => { const p = postBySlug(s); return `<li><a href="/blog/${s}">${esc(p.h1)}</a></li>`; }).join('')}</ul><p><a href="/blog">All PDF guides</a></p>
<h2>Frequently asked questions</h2>${FAQ.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}`);
  }
  if (route === 'tools') {
    const p = PAGES.tools;
    const groups = CATEGORIES.map((c) => `<section><h2>${esc(CAT_LABEL[c.id])}</h2><ul>${TOOLS.filter((t) => t.cat === c.id).map((t) => `<li>${link(t.id)}: ${esc(TOOL_SEO[t.id].lead)}</li>`).join('')}</ul></section>`).join('');
    return shell(`<h1>${esc(p.h1)}</h1><p>${esc(p.intro)}</p>${groups}`);
  }
  if (PAGES[route]) {
    const p = PAGES[route];
    const steps = p.steps ? `<ol>${p.steps.map(([a, b]) => `<li><strong>${esc(a)}:</strong> ${esc(b)}</li>`).join('')}</ol>` : '';
    const prose = p.sections.map(([t, ps]) => `<h2>${esc(t)}</h2>${ps.map((x) => `<p>${esc(x)}</p>`).join('')}`).join('');
    return shell(`<h1>${esc(p.h1)}</h1><p>${esc(p.intro)}</p>${p.updated ? `<p>Last updated: ${p.updated}</p>` : ''}${steps}${prose}<p>Start with a popular tool: ${POPULAR.slice(0, 6).map(link).join(', ')}.</p>`);
  }
  const { s, name, whyTitle, faqTitle, useTitle, tipsTitle, more, faq } = toolSections(route);
  const how = HOWTO[route];
  return shell(`<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools">All tools</a> / ${esc(name)}</nav>
<h1>${esc(s.h1)}</h1>
<p>${esc(s.lead)}</p>
<p>${esc(s.intro)}</p>
${how ? `<h2>How to use ${esc(name)}</h2><ol>${how.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>${(how.notes || []).map(([a, b]) => `<h3>${esc(a)}</h3><p>${esc(b)}</p>`).join('')}` : ''}
${more ? `<h2>${esc(useTitle)}</h2><ul>${more.use.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<h2>${esc(whyTitle)}</h2><ul>${s.why.map(([a, b]) => `<li><strong>${esc(a)}:</strong> ${esc(b)}</li>`).join('')}</ul>
${more ? `<h2>${esc(tipsTitle)}</h2><ul>${more.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<h2>${esc(faqTitle)}</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}
${guidesHtml(route)}
<h2>Related tools</h2><ul>${relatedFor(route).map((x) => `<li>${link(x)}: ${esc(TOOL_SEO[x].lead)}</li>`).join('')}</ul>`);
}

// ---------- discovery files ----------
export function sitemapXml(date) {
  const pri = (r) => (!r ? '1.0' : POPULAR.slice(0, 8).includes(r) ? '0.9' : r === 'blog' ? '0.7' : r.startsWith('blog/') ? '0.6' : PAGES[r] ? (r === 'tools' ? '0.8' : '0.3') : '0.7');
  const mod = (r) => (r.startsWith('blog/') ? postBySlug(r.slice(5)).date : date);
  const rows = ROUTES.map((r) => `  <url><loc>${urlFor(r)}</loc><lastmod>${mod(r)}</lastmod><priority>${pri(r)}</priority></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>\n`;
}

export function llmsTxt() {
  const groups = CATEGORIES.map((c) => `## ${CAT_LABEL[c.id]}\n\n${TOOLS.filter((t) => t.cat === c.id).map((t) => `- [${nameOf(t.id)}](${urlFor(t.id)}): ${TOOL_SEO[t.id].lead}`).join('\n')}`).join('\n\n');
  return `# ${SITE.name}

> ${SITE.intro}

Key facts:
- Price: free. No account, no watermark, no daily limit.
- Privacy: files are processed locally in the browser with pdf.js, pdf-lib, qpdf (WebAssembly) and Tesseract OCR. Files are not uploaded to a server.
- Limits: files up to 100 MB each; the practical limit is the device's memory.
- Optional AI: Summarize, Chat and Translate can use Claude with the visitor's own Anthropic API key; text then goes directly from the browser to Anthropic.

${groups}

## Guides

${CLUSTERS.map(([id, name]) => POSTS.filter((p) => p.cluster === id).map((p) => `- [${p.h1}](${urlFor('blog/' + p.slug)}): ${p.desc}`).join('\n')).join('\n')}

## About

- [How it works and security](${urlFor('security')}): what happens to a file when you use a tool
- [Privacy policy](${urlFor('privacy')})
`;
}
