// A small Markdown subset for the guides, rendered to an HTML string in Node (build) and in the browser.
// Supports: ## / ### headings, paragraphs, - and 1. lists, | tables |, > callouts,
// ![alt](src "caption") figures, [[tool:id]] call-to-action cards, **bold**, *italic* and [links](/path).
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slugify = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function inline(s) {
  return esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, href) => /^https?:/.test(href)
      ? `<a href="${href}" rel="noopener" target="_blank">${t}</a>`
      : `<a href="${href}">${t}</a>`);
}

/**
 * @param {string} src markdown
 * @param {{ tool?: (id: string) => string, img?: (src: string, alt: string, caption: string) => string }} hooks
 * @returns {{ html: string, toc: [string, string][], words: number }}
 */
export function renderMd(src, hooks = {}) {
  const lines = src.replace(/\r/g, '').trim().split('\n');
  const out = []; const toc = []; let words = 0;
  const count = (s) => { words += s.replace(/[*#>|[\]()!-]/g, ' ').split(/\s+/).filter(Boolean).length; };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m;
    if ((m = /^(##|###) (.+)$/.exec(line))) {
      const lvl = m[1].length; const id = slugify(m[2]); count(m[2]);
      if (lvl === 2) toc.push([id, m[2]]);
      out.push(`<h${lvl} id="${id}">${inline(m[2])}</h${lvl}>`); i++; continue;
    }
    if ((m = /^\[\[tool:([a-z0-9-]+)\]\]$/.exec(line.trim()))) { out.push(hooks.tool ? hooks.tool(m[1]) : ''); i++; continue; }
    if ((m = /^!\[([^\]]*)\]\(([^)\s]+)(?: "([^"]*)")?\)$/.exec(line.trim()))) {
      count(m[3] || ''); out.push(hooks.img ? hooks.img(m[2], m[1], m[3] || '') : `<img src="${m[2]}" alt="${esc(m[1])}">`); i++; continue;
    }
    if (/^- /.test(line) || /^\d+\. /.test(line)) {
      const ordered = /^\d+\. /.test(line); const items = [];
      while (i < lines.length && (ordered ? /^\d+\. / : /^- /).test(lines[i])) { const t = lines[i].replace(/^(- |\d+\. )/, ''); count(t); items.push(`<li>${inline(t)}</li>`); i++; }
      out.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`); continue;
    }
    if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]); const body = rows.slice(2).map(cells);
      [head, ...body].flat().forEach(count);
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c, j) => j === 0 ? `<th scope="row">${inline(c)}</th>` : `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^> /.test(line)) {
      const parts = [];
      while (i < lines.length && /^> /.test(lines[i])) { parts.push(lines[i].slice(2)); i++; }
      const t = parts.join(' '); count(t);
      out.push(`<aside class="callout"><p>${inline(t)}</p></aside>`); continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(##|###) |^- |^\d+\. |^\||^> |^!\[|^\[\[/.test(lines[i])) { para.push(lines[i].trim()); i++; }
    const t = para.join(' '); count(t);
    out.push(`<p>${inline(t)}</p>`);
  }
  return { html: out.join('\n'), toc, words };
}
