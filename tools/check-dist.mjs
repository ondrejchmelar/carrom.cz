// Checks the built site in dist/ (run after `npm run build`):
//  - every internal link and image points to a file that exists,
//  - every old-URL redirect (data/redirects.yaml, documents' old_urls) leads to an existing page or file,
//  - canonical, hreflang and sitemap.xml entries exist, and cs/en twins point back at each other.
// Usage: node tools/check-dist.mjs [dist]    (BASE_PATH and SITE_URL as for the build)
import fs from 'node:fs';
import path from 'node:path';
import { loadModel } from './load.mjs';

const dist = path.resolve(process.argv[2] ?? 'dist');
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
const site = process.env.SITE_URL || 'https://carrom.cz';
const origin = new URL(site).origin;
const errors = [];

/** Site path (with base) -> does dist have it? */
function exists(p) {
  let rel = decodeURI(p.split('#')[0].split('?')[0]);
  if (!rel.startsWith(base)) return false;
  rel = rel.slice(base.length);
  const f = path.join(dist, rel);
  if (rel === '' || rel.endsWith('/')) return fs.existsSync(path.join(f, 'index.html'));
  return fs.existsSync(f) && fs.statSync(f).isFile();
}
const withBase = (p) => base.replace(/\/$/, '') + p;

function htmlFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...htmlFiles(full));
    else if (e.name.endsWith('.html')) out.push(full);
  }
  return out;
}

// ---------- links, canonical, hreflang ----------
const alt = new Map(); // page url -> { cs, en }
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
for (const file of htmlFiles(dist)) {
  const rel = path.relative(dist, file).split(path.sep).join('/');
  if (rel.startsWith('admin/')) continue;
  const html = fs.readFileSync(file, 'utf8');
  const self = withBase('/' + rel.replace(/(^|\/)index\.html$/, '$1'));
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    let u = unesc(m[1]);
    if (u.startsWith(origin + '/')) u = u.slice(origin.length);
    if (!u.startsWith('/') || u.startsWith('//')) continue;
    if (!exists(u)) errors.push(`${self}: odkaz na neexistující ${u}`);
  }
  const links = html.split('</head>')[0].match(/<link\b[^>]*>/g) ?? [];
  const get = (l, n) => (new RegExp(`\\b${n}="([^"]*)"`).exec(l) ?? [])[1];
  const hl = {};
  for (const l of links) if (get(l, 'rel') === 'alternate' && get(l, 'hreflang')) hl[get(l, 'hreflang')] = unesc(get(l, 'href')).slice(origin.length);
  if (Object.keys(hl).length) {
    if (hl.cs !== self && hl.en !== self) errors.push(`${self}: hreflang neobsahuje samu sebe`);
    alt.set(self, hl);
  }
}
for (const [page, hl] of alt) {
  for (const twin of [hl.cs, hl.en]) {
    if (!twin || twin === page) continue;
    const back = alt.get(twin);
    if (!back) errors.push(`${page}: protějšek ${twin} nemá hreflang`);
    else if (back.cs !== hl.cs || back.en !== hl.en) errors.push(`${page}: protějšek ${twin} neodkazuje zpět`);
  }
}

// ---------- sitemap ----------
const smFile = path.join(dist, 'sitemap.xml');
if (!fs.existsSync(smFile)) errors.push('chybí sitemap.xml');
else for (const m of fs.readFileSync(smFile, 'utf8').matchAll(/<(?:loc>|xhtml:link [^>]*href=")([^<"]+)/g)) {
  const u = unesc(m[1]).slice(origin.length);
  if (!exists(u)) errors.push(`sitemap.xml: ${u} neexistuje`);
}

// ---------- old-URL redirects ----------
const m = loadModel();
const redirects = { ...m.redirects };
for (const d of m.documents) for (const u of d.old_urls ?? []) redirects[u] = typeof d.file === 'string' ? d.file : d.file?.cs;
let nRed = 0;
for (const [from, to] of Object.entries(redirects)) {
  nRed++;
  if (!to || !exists(withBase(String(to)))) errors.push(`přesměrování ${from} → ${to}: cíl neexistuje`);
}

// ---------- launch: live address but preview settings left on ----------
if (process.env.SITE_URL && new URL(process.env.SITE_URL).hostname.replace(/^www\./, '') === 'carrom.cz') {
  if (m.settings.preview_banner) console.log('::warning::Web se staví pro carrom.cz, ale v data/settings.yaml je zapnutý preview_banner: všechny stránky mají noindex a pruh Testovací verze.');
  for (const f of ['public/admin/config.yml', 'public/admin/vysledky/config.yml']) {
    if (/^site_url:.*github\.io/m.test(fs.readFileSync(f, 'utf8'))) console.log(`::warning::${f}: site_url stále míří na github.io, přepište na https://carrom.cz/.`);
  }
}

for (const e of errors.slice(0, 200)) console.log(`::error::${e}`);
if (errors.length > 200) console.log(`… a dalších ${errors.length - 200}`);
console.log(errors.length ? `${errors.length} chyb v hotovém webu.` : `Hotový web v pořádku (${alt.size} stránek s hreflang, ${nRed} přesměrování).`);
process.exit(errors.length ? 1 : 0);
