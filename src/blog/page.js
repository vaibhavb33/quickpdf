// HTML for /blog and /blog/<slug>. Pure strings, so the same markup is pre-rendered at build
// time and shown by the app (loaded on demand, only on guide pages).
import { POSTS, CLUSTERS, postBySlug, clusterOf } from './meta.js';
import { renderMd } from './md.js';
import size from './articles-size.js';
import security from './articles-security.js';
import convert from './articles-convert.js';
import edit from './articles-edit.js';
import { TOOL_SEO } from '../seo/content.js';
import { toolName } from '../i18n.js';

const BODIES = { ...size, ...security, ...convert, ...edit };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dateText = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const coverOf = (slug) => `/blog/${slug}.webp`;

const cache = {};
/** Rendered article: html, table of contents, word count and reading time. */
export function article(slug) {
  if (cache[slug]) return cache[slug];
  const src = BODIES[slug];
  if (!src) return null;
  const { html, toc } = renderMd(src, {
    tool: (id) => `<aside class="tool-cta"><div><p class="tc-k">Free tool · runs in your browser</p><p class="tc-t">${esc(toolName(id))}</p><p class="tc-d">${esc(TOOL_SEO[id].lead)}</p></div><a class="btn primary" href="/${id}">Open ${esc(toolName(id))}</a></aside>`,
    img: (src2, alt, cap) => `<figure class="post-fig"><img src="${src2}" alt="${esc(alt)}" width="1200" height="750" loading="lazy" decoding="async">${cap ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure>`,
  });
  const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
  return (cache[slug] = { html, toc, words, mins: Math.max(3, Math.round(words / 220)) });
}

function card(p, level = 'h3') {
  const a = article(p.slug);
  return `<article class="post-card"><a class="pc-link" href="/blog/${p.slug}"><img class="pc-img" src="${coverOf(p.slug)}" alt="" width="1200" height="630" loading="lazy" decoding="async"><div class="pc-body"><p class="pc-k">${esc(clusterOf(p.cluster)[1])}</p><${level} class="pc-t">${esc(p.h1)}</${level}><p class="pc-d">${esc(p.desc)}</p><p class="pc-m">${a.mins} min read</p></div></a></article>`;
}

export const BLOG_INTRO = 'Clear, tested answers to everyday PDF problems: getting a file under an upload limit, keeping an ID copy private, turning a scan into editable text, signing a contract. Every guide is written by the PDFShots team and checked against the tools it describes, so the steps match what you see on screen. All the tools work in your browser, for free, without uploading your files.';

/** One line under the H1: what the reader gets, and the reason to use PDFShots for it. */
export const BLOG_CTA = 'Learn it in a few minutes, then do it free in your browser. Your files never leave your device.';
const FEATURED = 'compress-pdf-to-100kb';

export function blogIndexHtml() {
  const jump = CLUSTERS.map(([id, name]) => `<a href="#${id}">${esc(name)}</a>`).join('');
  const sections = CLUSTERS.map(([id, name, desc]) => `<section class="blog-cluster" id="${id}" aria-labelledby="${id}-h"><div class="bc-head"><h2 id="${id}-h">${esc(name)}</h2><p>${esc(desc)}</p></div><div class="post-grid">${POSTS.filter((p) => p.cluster === id).map((p) => card(p)).join('')}</div></section>`).join('');
  const f = postBySlug(FEATURED); const fa = article(FEATURED);
  const featured = `<a class="bh-feature" href="/blog/${f.slug}"><img src="${coverOf(f.slug)}" alt="${esc(f.alt)}" width="1200" height="630" fetchpriority="high" decoding="async"><span class="bh-f-body"><span class="bh-f-k">Most read guide</span><span class="bh-f-t">${esc(f.h1)}</span><span class="bh-f-m">${fa.mins} min read · Size and sharing</span></span></a>`;
  return `<div class="blog wrap"><header class="blog-hero"><div class="bh-copy"><p class="kicker">PDF guides · ${POSTS.length} step-by-step how-tos</p><h1>How to compress, convert, edit and sign PDFs</h1><p class="bh-cta">${esc(BLOG_CTA)}</p><div class="bh-actions"><a class="btn primary big" href="/tools">Try the free PDF tools</a><a class="btn ghost big" href="#size">Browse the guides</a></div><nav class="blog-jump" aria-label="Guide topics">${jump}</nav></div>${featured}</header>${sections}<section class="blog-about" aria-labelledby="about-h"><h2 id="about-h">About these guides</h2><p>${esc(BLOG_INTRO)}</p></section></div>`;
}

export function blogPostHtml(slug) {
  const p = postBySlug(slug); const a = article(slug);
  if (!p || !a) return null;
  const c = clusterOf(p.cluster);
  const toc = `<nav class="toc" aria-label="On this page"><p class="toc-t">On this page</p><ol>${a.toc.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join('')}</ol></nav>`;
  const tools = `<div class="post-tools"><p class="toc-t">Tools in this guide</p><ul>${p.tools.map((id) => `<li><a href="/${id}">${esc(toolName(id))}</a></li>`).join('')}</ul></div>`;
  const related = p.related.map(postBySlug).filter(Boolean);
  return `<article class="post wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/blog">Guides</a><span>/</span><span aria-current="page">${esc(p.h1)}</span></nav>
<header class="post-head"><p class="kicker"><a href="/blog#${c[0]}">${esc(c[1])}</a></p><h1>${esc(p.h1)}</h1><p class="lede">${esc(p.desc)}</p><p class="post-meta">By the PDFShots team · Updated <time datetime="${p.date}">${dateText(p.date)}</time> · ${a.mins} min read</p></header>
<figure class="post-cover"><img src="${coverOf(p.slug)}" alt="${esc(p.alt)}" width="1200" height="630" fetchpriority="high" decoding="async"></figure>
<div class="post-layout"><aside class="post-side">${toc}${tools}</aside><div class="prose">${a.html}</div></div>
<section class="post-about" aria-label="About this guide"><p><strong>About this guide.</strong> Written by the PDFShots team and checked step by step against the current version of each tool. If something on screen looks different from what is described here, the tool has changed and we will update the guide. <a href="/blog">Browse all PDF guides</a>.</p></section>
<section class="post-related" aria-labelledby="rel-h"><h2 id="rel-h">Related guides</h2><div class="post-grid">${related.map((r) => card(r)).join('')}</div></section>
</article>`;
}
