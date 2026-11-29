// Updates the Sveltia CMS copy in public/admin/vendor/ to the newest release that is at least
// MIN_AGE_DAYS old (a delay so a broken or tampered release is noticed by others first).
// Prints the new version, or nothing when there is nothing to do.
//   node tools/update-sveltia.mjs [--dry-run]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const MIN_AGE_DAYS = Number(process.env.MIN_AGE_DAYS ?? 14);
const root = path.resolve(import.meta.dirname, '..');
const vendor = path.join(root, 'public/admin/vendor');
const pages = ['public/admin/index.html', 'public/admin/vysledky/index.html'].map((p) => path.join(root, p));

const current = fs.readdirSync(vendor).map((d) => /^sveltia-cms-(\d+\.\d+\.\d+)$/.exec(d)?.[1]).find(Boolean);
if (!current) throw new Error('public/admin/vendor/sveltia-cms-X.Y.Z not found');

const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const times = JSON.parse(execFileSync('npm', ['view', '@sveltia/cms', 'time', '--json'], { encoding: 'utf8' }));
const cutoff = Date.now() - MIN_AGE_DAYS * 86400e3;
const next = Object.entries(times)
  .filter(([v, t]) => /^\d+\.\d+\.\d+$/.test(v) && Date.parse(t) <= cutoff && cmp(v, current) > 0)
  .map(([v]) => v)
  .sort(cmp)
  .pop();
if (!next) { console.error(`Sveltia ${current} is current (releases younger than ${MIN_AGE_DAYS} days are skipped).`); process.exit(0); }
console.error(`Sveltia ${current} -> ${next}`);
if (process.argv.includes('--dry-run')) { console.log(next); process.exit(0); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sveltia-'));
const tgz = execFileSync('npm', ['pack', `@sveltia/cms@${next}`, '--silent'], { cwd: tmp, encoding: 'utf8' }).trim();
execFileSync('tar', ['xzf', tgz], { cwd: tmp });
const dist = path.join(tmp, 'package/dist');
const dest = path.join(vendor, `sveltia-cms-${next}`);
fs.mkdirSync(dest, { recursive: true });
fs.copyFileSync(path.join(dist, 'sveltia-cms.js'), path.join(dest, 'sveltia-cms.js'));
fs.copyFileSync(path.join(tmp, 'package/LICENSE.txt'), path.join(dest, 'LICENSE.txt'));
fs.cpSync(path.join(dist, 'chunks'), path.join(dest, 'chunks'), { recursive: true, filter: (f) => !f.endsWith('.map') });

for (const p of pages) {
  const html = fs.readFileSync(p, 'utf8');
  const out = html.replaceAll(`sveltia-cms-${current}/`, `sveltia-cms-${next}/`).replaceAll(`Sveltia CMS ${current}`, `Sveltia CMS ${next}`);
  if (out === html) throw new Error(`${p}: Sveltia path not found`);
  fs.writeFileSync(p, out);
}
fs.rmSync(path.join(vendor, `sveltia-cms-${current}`), { recursive: true });
console.log(next);
