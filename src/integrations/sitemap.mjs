// Writes sitemap.xml after the build from the finished pages themselves:
// a page is listed when its <link rel="canonical"> points to itself (so English copies of
// Czech-only stories, the 404 page and the admin are left out), with the cs/en alternates
// the page declares. Pages marked noindex are left out too, except while the preview banner
// makes every page noindex (data/settings.yaml preview_banner).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attr = (tag, name) => (new RegExp(`\\b${name}="([^"]*)"`).exec(tag) ?? [])[1];
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');

function htmlFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...htmlFiles(full));
    else if (e.name.endsWith('.html')) out.push(full);
  }
  return out;
}

/** Pages to list: [{ loc, alternates: [{ hreflang, href }] }], sorted by URL. */
export function collectPages(dist, { site, base, preview }) {
  const root = new URL(base.replace(/\/?$/, '/'), site);
  const pages = [];
  for (const file of htmlFiles(dist)) {
    const rel = path.relative(dist, file).split(path.sep).join('/');
    if (rel === '404.html' || rel.startsWith('admin/')) continue;
    const self = new URL(rel.replace(/(^|\/)index\.html$/, '$1'), root).href;
    const head = fs.readFileSync(file, 'utf8').split('</head>')[0];
    const links = head.match(/<link\b[^>]*>/g) ?? [];
    const canonical = links.map((l) => (attr(l, 'rel') === 'canonical' ? attr(l, 'href') : null)).find(Boolean);
    if (!canonical || unesc(canonical) !== self) continue;
    if (!preview && /<meta name="robots" content="[^"]*noindex/.test(head)) continue;
    const alternates = links
      .filter((l) => attr(l, 'rel') === 'alternate' && attr(l, 'hreflang'))
      .map((l) => ({ hreflang: attr(l, 'hreflang'), href: unesc(attr(l, 'href')) }));
    pages.push({ loc: self, alternates });
  }
  return pages.sort((a, b) => a.loc.localeCompare(b.loc));
}

export function sitemapXml(pages) {
  const urls = pages.map((p) => [
    '  <url>',
    `    <loc>${esc(p.loc)}</loc>`,
    ...p.alternates.map((a) => `    <xhtml:link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(a.href)}"/>`),
    '  </url>',
  ].join('\n'));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

export default function sitemap() {
  let cfg;
  return {
    name: 'carrom-sitemap',
    hooks: {
      'astro:config:done': ({ config }) => { cfg = config; },
      'astro:build:done': ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        const settings = yaml.load(fs.readFileSync(new URL('../../data/settings.yaml', import.meta.url), 'utf8')) ?? {};
        const pages = collectPages(dist, { site: cfg.site, base: cfg.base, preview: !!settings.preview_banner });
        fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemapXml(pages));
        logger.info(`sitemap.xml: ${pages.length} stránek`);
      },
    },
  };
}
