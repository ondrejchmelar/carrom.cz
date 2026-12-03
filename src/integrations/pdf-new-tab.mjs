// Every link to a PDF or a Google document on the site opens in a new tab: after the build,
// <a> tags in the generated HTML whose href ends in .pdf or points to docs.google.com /
// drive.google.com get target="_blank" and rel="noopener".
// Covers markdown (news, pages), data-driven lists and components in one place.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));

/** True for an href whose path (before ? or #) ends in .pdf. */
export const isPdf = (href) => /\.pdf$/i.test(href.split(/[?#]/)[0].trim());

/** True for a Google Docs / Sheets / Forms / Drive link. */
export const isGoogleDoc = (href) => /^(https?:)?\/\/(docs|drive)\.google\.com\//i.test(href.trim());

export const opensNewTab = (href) => isPdf(href) || isGoogleDoc(href);

/** HTML with target="_blank" rel="noopener" on every PDF / Google Docs link that has no target yet. */
export function pdfLinksNewTab(html) {
  return html.replace(/<a\b[^>]*>/gi, (tag) => {
    const href = attr(tag, 'href');
    if (!href || !opensNewTab(href[2] ?? href[3] ?? href[4] ?? '') || attr(tag, 'target')) return tag;
    const rel = attr(tag, 'rel');
    let out = tag;
    if (rel) {
      const v = rel[2] ?? rel[3] ?? rel[4] ?? '';
      if (!/\bnoopener\b/i.test(v)) out = out.replace(rel[0], ` rel="${(v + ' noopener').trim()}"`);
    }
    const add = ' target="_blank"' + (rel ? '' : ' rel="noopener"');
    return out.replace(/\s*\/?>$/, (end) => add + end);
  });
}

const htmlFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return e.name === 'admin' && dir === root ? [] : htmlFiles(p);
  return e.name.endsWith('.html') ? [p] : [];
});
let root;

export default function pdfNewTab() {
  return {
    name: 'carrom-pdf-new-tab',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        root = fileURLToPath(dir).replace(/\/$/, '');
        let n = 0;
        for (const f of htmlFiles(root)) {
          const html = fs.readFileSync(f, 'utf8');
          const out = pdfLinksNewTab(html);
          if (out !== html) { fs.writeFileSync(f, out); n++; }
        }
        logger.info(`PDF and Google Docs links open in a new tab (${n} pages)`);
      },
    },
  };
}
