// Checks carrom.cz from the outside: DNS, mail records, HTTPS, redirects, eurocup, en.carrom.cz.
// No token needed. Read-only.
//
//   npm run launch:check -- ns     after the nameserver switch (old site still runs, nothing may break)
//   npm run launch:check           after go-live (the new site with everything)
import tls from 'node:tls';
import { pathToFileURL } from 'node:url';
import { DOMAIN, SITE_URL, OLD_SERVER, PAGES, EN, MOVED_HOSTS, MAIL, redirectRows } from './config.mjs';
import { dns, say, title } from './api.mjs';

const get = async (url) => {
  try { return await fetch(url, { redirect: 'manual', headers: { 'user-agent': 'carrom-launch-check' } }); }
  catch (e) { return { status: 0, error: e.cause?.code || e.message, headers: new Headers() }; }
};
const loc = (r) => r.headers.get('location') ?? '';
const same = (a, b) => { try { return decodeURI(a) === decodeURI(b); } catch { return a === b; } };

/** Origin certificate GitHub Pages serves for carrom.cz (behind Cloudflare it is otherwise invisible). */
export function originCert(ip, servername) {
  return new Promise((resolve) => {
    const s = tls.connect({ host: ip, port: 443, servername, timeout: 10000 }, () => {
      const c = s.getPeerCertificate();
      resolve({ ok: s.authorized, error: s.authorizationError, until: c?.valid_to ? new Date(c.valid_to) : null });
      s.end();
    });
    s.on('error', (e) => resolve({ ok: false, error: e.code || e.message }));
    s.on('timeout', () => { s.destroy(); resolve({ ok: false, error: 'timeout' }); });
  });
}

export async function checkLive(stage = 'live') {
  let fails = 0, warns = 0;
  const ok = (m) => say('ok', m);
  const fail = (m) => { fails++; say('fail', m); };
  const warn = (m) => { warns++; say('warn', m); };
  const tryDns = async (n, t, r) => { try { return await dns(n, t, r); } catch (e) { fail(`${n} ${t}: ${e.message}`); return []; } };

  title(`DNS (${stage === 'ns' ? 'po přepnutí nameserverů' : 'po spuštění'})`);
  for (const r of ['cloudflare', 'google']) {
    const ns = await tryDns(DOMAIN, 'NS', r);
    if (ns.length && ns.every((n) => n.endsWith('.ns.cloudflare.com'))) ok(`nameservery (${r}): ${ns.join(', ')}`);
    else fail(`nameservery (${r}): ${ns.join(', ') || 'žádné'}; čekáme na *.ns.cloudflare.com`);
  }
  const ds = await tryDns(DOMAIN, 'DS', 'google');
  if (ds.length) warn(`DNSSEC: doména má DS záznam (${ds[0].slice(0, 30)}…). Funguje jen, když patří Cloudflare; když weby výše a níže odpovídají, je v pořádku.`);
  const apexA = await tryDns(DOMAIN, 'A', 'google');
  if (stage === 'ns') {
    if (apexA.includes(OLD_SERVER.A)) ok(`carrom.cz A ${apexA.join(', ')} (starý web, jak má být do spuštění)`);
    else if (apexA.length) warn(`carrom.cz A ${apexA.join(', ')}: čekal jsem starý server ${OLD_SERVER.A}`);
  } else if (apexA.length) ok(`carrom.cz A ${apexA.join(', ')}`);
  const mx = await tryDns(DOMAIN, 'MX', 'google');
  const mxHosts = mx.map((m) => m.split(' ').pop());
  if (MAIL.mx.every((h) => mxHosts.includes(h))) ok(`MX ${mx.join(', ')}`);
  else fail(`MX ${mx.join(', ') || 'žádné'}: chybí ${MAIL.mx.filter((h) => !mxHosts.includes(h)).join(', ')} – e-mail by nechodil!`);
  const dkim = await tryDns(MAIL.dkim, 'TXT', 'google');
  if (dkim.some((t) => /p=/.test(t))) ok(`DKIM ${MAIL.dkim}`);
  else fail(`DKIM ${MAIL.dkim} chybí`);
  const spf = (await tryDns(DOMAIN, 'TXT', 'google')).filter((t) => t.startsWith('v=spf1'));
  say('info', spf.length ? `SPF: ${spf[0]}` : 'SPF: žádný (stejně jako na starém DNS; doplnit jen s hodnotou od Savany)');

  title('Eurocup, Eurocup 2016 a en.carrom.cz');
  for (const h of [...MOVED_HOSTS, EN]) {
    const r = await get(`https://${h.host}/`);
    if (stage === 'ns') {
      const a = await tryDns(h.host, 'A', 'google');
      if (a.includes(OLD_SERVER.A)) ok(`${h.host} A ${a.join(', ')} (zatím starý server)`);
      else fail(`${h.host} A ${a.join(', ') || 'žádné'}: do spuštění má zůstat ${OLD_SERVER.A}`);
      if (r.status >= 200 && r.status < 400) ok(`https://${h.host}/ → ${r.status} (zatím starý web)`);
      else (MOVED_HOSTS.includes(h) ? fail : warn)(`https://${h.host}/ → ${r.status || r.error}`);
    } else if (r.status === 301 && same(loc(r), h.target)) ok(`https://${h.host}/ → 301 ${h.target}`);
    else fail(`https://${h.host}/ → ${r.status || r.error} ${loc(r)}; čekal jsem 301 na ${h.target}`);
  }
  if (stage !== 'ns') {
    for (const h of MOVED_HOSTS) {
      const r = await get(h.target);
      if (r.status === 200) ok(`${h.target} → 200`);
      else fail(`${h.target} → ${r.status || r.error}`);
    }
  }

  title('Web');
  const home = await get(`${SITE_URL}/`);
  const body = home.status === 200 ? await home.text() : '';
  if (home.status !== 200) fail(`${SITE_URL}/ → ${home.status || home.error}`);
  else if (stage === 'ns') ok(`${SITE_URL}/ → 200`);
  else if (/\/_astro\//.test(body)) ok(`${SITE_URL}/ → 200, nový web${home.headers.get('server') === 'cloudflare' ? ' přes Cloudflare' : ''}`);
  else fail(`${SITE_URL}/ → 200, ale je to pořád starý web`);
  if (stage === 'ns') return summary(fails, warns);

  if (home.headers.get('server') !== 'cloudflare') warn('carrom.cz neběží přes Cloudflare (záznamy nejsou Proxied): přesměrování starých adres nefungují');
  const http = await get(`http://${DOMAIN}/`);
  if ([301, 308].includes(http.status) && loc(http).startsWith(SITE_URL)) ok(`http://${DOMAIN}/ → ${http.status} https`);
  else fail(`http://${DOMAIN}/ → ${http.status || http.error} ${loc(http)}`);
  const www = await get(`https://www.${DOMAIN}/`);
  if ([301, 308].includes(www.status) && loc(www).replace(/\/$/, '') === SITE_URL) ok(`https://www.${DOMAIN}/ → ${www.status} ${loc(www)}`);
  else fail(`https://www.${DOMAIN}/ → ${www.status || www.error} ${loc(www)}`);
  const miss = await get(`${SITE_URL}/tahle-stranka-neexistuje/`);
  if (miss.status === 404) ok('neexistující stránka → 404');
  else warn(`neexistující stránka → ${miss.status}`);
  for (const p of ['/sitemap.xml', '/robots.txt']) {
    const r = await get(`${SITE_URL}${p}`);
    const t = r.status === 200 ? await r.text() : '';
    if (r.status === 200 && (p !== '/sitemap.xml' || t.includes(`${SITE_URL}/`))) ok(`${p} → 200`);
    else fail(`${p} → ${r.status || r.error}`);
  }
  const adm = await get(`${SITE_URL}/admin/config.yml`);
  const admT = adm.status === 200 ? await adm.text() : '';
  if (admT.includes(`site_url: ${SITE_URL}/`)) ok('admin: site_url https://carrom.cz/');
  else fail(`admin/config.yml → ${adm.status}, site_url není ${SITE_URL}/`);

  title('Přesměrování starých adres (vzorek)');
  const rows = redirectRows();
  const pick = rows.filter((r, i) => r.source === `${DOMAIN}/cml/cml_2011.php` || i % Math.ceil(rows.length / 12) === 0);
  pick.push({ ...pick[0], source: `www.${pick[0].source}` });
  let bad = 0;
  for (const { source, target } of pick) {
    const r = await get(`https://${source}`);
    if (r.status === 301 && same(loc(r), target)) continue;
    bad++;
    fail(`https://${source} → ${r.status || r.error} ${loc(r)} (čekáno 301 ${target})`);
  }
  if (!bad) ok(`${pick.length} z ${rows.length} starých adres vrací 301 na správnou stránku`);

  title('Certifikát GitHub Pages (Cloudflare Full strict ho potřebuje platný)');
  const c = await originCert(PAGES.A[0], DOMAIN);
  if (!c.ok) fail(`certifikát GitHubu pro ${DOMAIN}: ${c.error}`);
  else {
    const days = Math.round((c.until - Date.now()) / 864e5);
    (days < 21 ? warn : ok)(`certifikát GitHubu pro ${DOMAIN} platí ještě ${days} dní (GitHub ho obnovuje sám)`);
  }
  return summary(fails, warns);
}

function summary(fails, warns) {
  title(fails ? `${fails} chyb, ${warns} upozornění` : warns ? `Vše funguje, ${warns} upozornění` : 'Vše v pořádku');
  return fails;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const stage = process.argv[2] === 'ns' ? 'ns' : 'live';
  process.exitCode = (await checkLive(stage)) ? 1 : 0;
}
