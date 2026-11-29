// Old carrom.cz addresses -> CSV for a Cloudflare Bulk Redirect List (real 301 redirects).
// GitHub Pages can't redirect, so once carrom.cz runs through Cloudflare (proxied DNS) the
// redirects live there; the 404 page script stays as a fallback.
//
//   node tools/redirects-cloudflare.mjs > redirects-cloudflare.csv
//   Cloudflare → Bulk Redirects → Create Bulk Redirect List → import the CSV
//   → Continue to Redirect Rules → Save and Deploy.
// After changing data/redirects.yaml, re-import (replace the list items).
//
// Columns (no header, as Cloudflare requires): source, target, status, preserve query string,
// include subdomains (www.carrom.cz too), subpath matching, preserve path suffix.
import { loadModel } from './load.mjs';

const HOST = process.env.REDIRECT_HOST || 'carrom.cz';
const m = loadModel();
const map = { ...m.redirects };
for (const d of m.documents) for (const u of d.old_urls ?? []) map[u] = typeof d.file === 'string' ? d.file : d.file?.cs;

const rows = new Map();
const add = (from, to) => {
  const target = String(to);
  if (from === target.split('#')[0]) return; // same address on the new site: no redirect (would loop)
  const src = `${HOST}${encodeURI(from)}`;
  if (!rows.has(src)) rows.set(src, `https://${HOST}${encodeURI(target).replace(/%23/g, '#')}`);
};
for (const [from, to] of Object.entries(map)) {
  if (!to) continue;
  add(from, to);
  // Old folders were reachable with and without the trailing slash.
  if (from.length > 1 && from.endsWith('/')) add(from.slice(0, -1), to);
}

const q = (s) => (/[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
for (const [src, dst] of [...rows].sort()) console.log([q(src), q(dst), 301, 'FALSE', 'TRUE', 'FALSE', 'FALSE'].join(','));
console.error(`${rows.size} přesměrování pro ${HOST}`);
