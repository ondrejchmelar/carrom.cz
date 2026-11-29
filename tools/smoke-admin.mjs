// Opens the built admin in a headless browser with the local test backend and fails when
// Sveltia doesn't start, a page error appears or the Content-Security-Policy blocks something.
// Needs Playwright (npm i --no-save playwright && npx playwright install chromium) and a built dist/.
//   node tools/smoke-admin.mjs [dist]
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';

const src = path.resolve(process.argv[2] ?? 'dist');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-'));
fs.cpSync(src, dir, { recursive: true });
const cfg = path.join(dir, 'admin/config.yml');
fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^  name: github$/m, '  name: test-repo'));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.yml': 'text/yaml', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let p = path.join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] ?? 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const base = `http://localhost:${server.address().port}`;

const problems = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
// Where unpkg.com can't be reached (sandboxes), SMOKE_UNPKG_FROM_NPM=1 serves its files from npm packages.
if (process.env.SMOKE_UNPKG_FROM_NPM) {
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-'));
  await page.route(/unpkg\.com/, async (r) => {
    const m = /^\/((?:@[^/]+\/)?[^@/]+)(?:@([^/]+))?\/(.*)$/.exec(decodeURIComponent(new URL(r.request().url()).pathname));
    if (!m) return r.fulfill({ status: 404, body: '' });
    const [, name, ver = 'latest', file] = m;
    const d = path.join(cache, `${name.replace('/', '__')}@${ver}`);
    if (!fs.existsSync(d)) {
      fs.mkdirSync(d);
      try { execSync(`tar xzf $(npm pack ${name}@${ver} --silent)`, { cwd: d, shell: '/bin/bash' }); } catch { /* not on npm */ }
    }
    const f = path.join(d, 'package', file);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': f.endsWith('.json') ? 'application/json' : 'text/javascript', 'access-control-allow-origin': '*' } });
  });
}
await page.exposeFunction('reportCsp', (v) => problems.push(`CSP blokuje: ${v}`));
await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => window.reportCsp(`${e.violatedDirective} ${e.blockedURI}`)));
page.on('pageerror', (e) => { if (!/ViewTransition|Transition was aborted/.test(String(e))) problems.push(`chyba stránky: ${e}`); });

for (const admin of ['/admin/', '/admin/vysledky/']) {
  await page.goto(base + admin, { waitUntil: 'load' });
  await page.waitForTimeout(6000);
  const started = await page.evaluate(() => !!window.CMS && document.body.innerText.trim().length > 0);
  if (!started) problems.push(`${admin}: Sveltia se nespustila`);
}
// Sign in with the test backend and open a new edition (preview panel, date and slug widgets).
await page.goto(base + '/admin/', { waitUntil: 'load' });
await page.waitForTimeout(5000);
const btn = page.getByRole('button', { name: /test|work|pracovat|sign in|přihl/i }).first();
if (await btn.count()) { await btn.click().catch(() => {}); await page.waitForTimeout(4000); }
await page.goto(base + '/admin/#/collections/editions/new', { waitUntil: 'load' });
await page.waitForTimeout(6000);
const found = await Promise.all(page.frames().map((f) => f.evaluate(() => document.body?.innerText ?? '').catch(() => '')));
if (!found.some((t) => /postup turnaje/i.test(t))) problems.push('formulář ročníku se neotevřel (chybí panel Postup turnaje)');

await browser.close();
server.close();
for (const p of problems) console.log(`::error::${p}`);
console.log(problems.length ? `${problems.length} problémů v adminu.` : 'Admin se načetl bez chyb.');
process.exit(problems.length ? 1 : 0);
