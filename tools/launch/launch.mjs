// Launch of the new site on carrom.cz through Cloudflare. Guide: README.md, section "Doména carrom.cz".
//
//   npm run launch:status    read-only: what is ready, what each next step would change
//   npm run launch:prepare   phase 1, any time before the nameserver switch (changes nothing people see)
//   npm run launch:go-live   phase 2, after Cloudflare says the domain is active
//
// Needs CLOUDFLARE_API_TOKEN (all commands) and, for go-live, the GitHub CLI `gh` signed in as the repo owner.
// Every command can be run again: it does only what is still missing.
import { DOMAIN, REPO, SITE_URL, OLD_SERVER, PAGES, EN, PROBE_NAMES, REDIRECT_LIST, redirectRows, listItem } from './config.mjs';
import { cf, cfPages, cfCursor, entrypoint, upsertRule, gh, dns, sleep, say, title } from './api.mjs';
import { checkLive } from './check-live.mjs';

const WWW = `www.${DOMAIN}`;
const cmd = process.argv[2] ?? 'status';
const apply = cmd !== 'status';

// ---------- zone ----------
async function zone() {
  const z = (await cf('GET', `/zones?name=${DOMAIN}`)).result?.[0];
  if (!z) throw new Error(`Zóna ${DOMAIN} v Cloudflare není (nebo k ní token nemá přístup).`);
  return z;
}
const records = (z) => cfPages(`/zones/${z.id}/dns_records`);
const isLive = (recs) => recs.some((r) => r.name === DOMAIN && r.type === 'A' && PAGES.A.includes(r.content));

async function zoneStatus(z) {
  title('Zóna v Cloudflare');
  if (z.status === 'active') { say('ok', `${DOMAIN} je v Cloudflare aktivní`); return true; }
  say('warn', `${DOMAIN}: ${z.status}. Nameservery pro registrátora (Savana): ${z.name_servers.join(', ')}`);
  let pub = [];
  try { pub = await dns(DOMAIN, 'NS', 'google'); } catch { /* offline */ }
  say('info', `Teď na internetu: ${pub.join(', ') || '?'}`);
  if (pub.length && pub.every((n) => z.name_servers.includes(n))) {
    if (apply) { await cf('PUT', `/zones/${z.id}/activation_check`).catch(() => {}); say('do', 'nameservery už jsou přepnuté: požádal jsem Cloudflare o kontrolu, aktivace trvá minuty až hodiny'); }
    else say('info', 'nameservery už jsou přepnuté, Cloudflare zónu brzy aktivuje');
  }
  return false;
}

// ---------- phase 1: prepare ----------
async function oldDnsCompare(recs) {
  title('Záznamy starého DNS (Savana) proti Cloudflare');
  const have = new Set(recs.map((r) => `${r.type} ${r.name}`));
  let missing = 0;
  for (const n of PROBE_NAMES) {
    const name = n ? `${n}.${DOMAIN}` : DOMAIN;
    for (const t of ['A', 'AAAA', 'CNAME', 'MX', 'TXT']) {
      let ans = [];
      try { ans = await dns(name, t, 'google'); } catch { continue; }
      if (!ans.length || have.has(`${t} ${name}`)) continue;
      if (t !== 'CNAME' && have.has(`CNAME ${name}`)) continue;
      missing++;
      say('fail', `${t} ${name} = ${ans.join(' | ')} je na starém DNS, v Cloudflare chybí. Doplň ho (DNS only).`);
    }
  }
  if (!missing) say('ok', `${PROBE_NAMES.length} běžných jmen (www, mail, smtp, autodiscover, _dmarc …) odpovídá; MX a DKIM jsou v Cloudflare`);
  try {
    const ds = await dns(DOMAIN, 'DS', 'google');
    if (ds.length) say('fail', 'Doména má DNSSEC (DS záznam). Před změnou nameserverů musí kamarád v Savaně DNSSEC vypnout a pak počkat aspoň den, jinak carrom.cz i e-mail přestanou fungovat. Viz README.');
    else say('ok', 'DNSSEC není zapnutý: nameservery jde přepnout rovnou');
  } catch (e) { say('warn', `DNSSEC nejde zjistit: ${e.message}`); }
}

async function prepareRecords(z, recs) {
  title('Záznamy v Cloudflare');
  if (isLive(recs)) { say('ok', 'carrom.cz už míří na GitHub Pages (go-live proběhl): záznamy nechávám'); return; }
  // Until go-live everything stays exactly as on the old DNS: grey cloud, old server, nothing proxied.
  for (const r of recs.filter((r) => ['A', 'AAAA', 'CNAME'].includes(r.type) && r.proxied)) {
    say('do', `${r.type} ${r.name} → DNS only (do spuštění se nic nemění, starý web i Eurocup běží jako dnes)`);
    if (apply) await cf('PATCH', `/zones/${z.id}/dns_records/${r.id}`, { proxied: false });
  }
  const need = [[DOMAIN, 'A', OLD_SERVER.A], [EN.host, 'A', OLD_SERVER.A], [`eurocup.${DOMAIN}`, 'A', OLD_SERVER.A], [WWW, 'CNAME', DOMAIN]];
  for (const [name, type, content] of need) {
    if (recs.some((r) => r.name === name && (r.type === type || r.type === 'CNAME'))) continue;
    say('do', `vytvořit ${type} ${name} → ${content} (DNS only)`);
    if (apply) await cf('POST', `/zones/${z.id}/dns_records`, { type, name, content, ttl: 1, proxied: false });
  }
  say('ok', 'carrom.cz, www, en a eurocup: starý server, DNS only; MX a TXT beze změny');
}

async function prepareSettings(z) {
  title('Nastavení SSL/TLS');
  // Explicit mode instead of "Automatic SSL/TLS", so Full (strict) is really used once records are proxied.
  try {
    const m = (await cf('GET', `/zones/${z.id}/settings/ssl_automatic_mode`)).result?.value;
    if (m !== 'custom') { say('do', `SSL/TLS: Automatic → Custom (bylo ${m})`); if (apply) await cf('PATCH', `/zones/${z.id}/settings/ssl_automatic_mode`, { value: 'custom' }); }
  } catch (e) { say('warn', `nastavení Automatic SSL/TLS nejde přečíst (${e.status ?? e.message}); v Cloudflare → SSL/TLS → Configure zvol Custom`); }
  for (const [k, v, label] of [['ssl', 'strict', 'SSL/TLS Full (strict)'], ['always_use_https', 'on', 'Always Use HTTPS']]) {
    const cur = (await cf('GET', `/zones/${z.id}/settings/${k}`)).result?.value;
    if (cur === v) { say('ok', label); continue; }
    say('do', `${label} (bylo ${cur}); platí jen pro Proxied záznamy, tedy až po spuštění`);
    if (apply) await cf('PATCH', `/zones/${z.id}/settings/${k}`, { value: v });
  }
}

async function prepareRedirects(z) {
  title('Přesměrování starých adres (Bulk Redirects)');
  const acc = `/accounts/${z.account.id}`;
  const rows = redirectRows();
  const lists = (await cf('GET', `${acc}/rules/lists`)).result.filter((l) => l.kind === 'redirect');
  let list = lists.find((l) => l.name === REDIRECT_LIST) ?? (lists.length === 1 ? lists[0] : null);
  if (!list && lists.length > 1) throw new Error(`Účet má víc seznamů přesměrování (${lists.map((l) => l.name).join(', ')}); nech jen jeden.`);
  if (!list) {
    say('do', `vytvořit seznam ${REDIRECT_LIST}`);
    if (!apply) { say('do', `nahrát ${rows.length} přesměrování`); return; }
    list = (await cf('POST', `${acc}/rules/lists`, { name: REDIRECT_LIST, kind: 'redirect', description: 'Staré adresy carrom.cz (z data/redirects.yaml)' })).result;
  }
  const items = await cfCursor(`${acc}/rules/lists/${list.id}/items`);
  const key = (r) => `${r.source_url ?? r.source} ${r.target_url ?? r.target}`;
  const want = new Set(rows.map(key));
  const has = new Set(items.map((i) => key(i.redirect ?? {})));
  const same = want.size === has.size && [...want].every((k) => has.has(k));
  if (same) say('ok', `seznam ${list.name}: ${rows.length} přesměrování, shodné s data/redirects.yaml`);
  else {
    say('do', `seznam ${list.name}: nahradit ${items.length} položek aktuálními ${rows.length} z data/redirects.yaml`);
    if (apply) {
      const op = (await cf('PUT', `${acc}/rules/lists/${list.id}/items`, rows.map(listItem))).result.operation_id;
      for (let i = 0; i < 60; i++) {
        const s = (await cf('GET', `${acc}/rules/lists/bulk_operations/${op}`)).result;
        if (s.status === 'completed') { say('ok', 'seznam nahrán'); break; }
        if (s.status === 'failed') throw new Error(`Nahrání seznamu selhalo: ${s.error}`);
        await sleep(2000);
      }
    }
  }
  // The rule that uses the list. Harmless while nothing is proxied; works from go-live on.
  const rule = { description: `Staré adresy carrom.cz (${list.name})`, expression: `http.request.full_uri in $${list.name}`,
    action: 'redirect', action_parameters: { from_list: { name: list.name, key: 'http.request.full_uri' } }, enabled: true };
  const rs = await entrypoint(acc, 'http_request_redirect');
  const existing = rs?.rules?.find((r) => r.action_parameters?.from_list?.name === list.name);
  if (existing) rule.description = existing.description; // keep the rule made by hand in the dashboard
  if (existing?.enabled && existing.expression === rule.expression) { say('ok', `pravidlo „${existing.description}“ zapnuté`); return; }
  say('do', existing ? `zapnout pravidlo „${existing.description}“ (platí, až budou záznamy Proxied)` : 'vytvořit a zapnout pravidlo pro seznam');
  if (apply) await upsertRule(acc, 'http_request_redirect', rule);
}

async function prepareEn(z) {
  title(`${EN.host} → ${EN.target}`);
  const rule = { description: EN.rule, expression: `(http.host eq "${EN.host}")`, action: 'redirect', enabled: true,
    action_parameters: { from_value: { status_code: 301, target_url: { value: EN.target }, preserve_query_string: false } } };
  if (!apply) { say('info', 'pravidlo Single Redirect (vytvoří prepare, pokud chybí; platí, až go-live přepne en na Proxied)'); return; }
  const r = await upsertRule(`/zones/${z.id}`, 'http_request_dynamic_redirect', rule);
  say(r === 'ok' ? 'ok' : 'do', r === 'ok' ? 'pravidlo existuje' : `pravidlo ${r === 'created' ? 'vytvořeno' : 'upraveno'}`);
}

// ---------- phase 2: go-live ----------
function ghVars() {
  title('GitHub: proměnné SITE_URL a BASE_PATH');
  let changed = false, updated = 0;
  for (const [name, value] of [['SITE_URL', SITE_URL], ['BASE_PATH', '/']]) {
    let cur = null;
    try { cur = gh('GET', `repos/${REPO}/actions/variables/${name}`); } catch (e) { if (!e.notFound) throw e; }
    if (cur?.value === value) { say('ok', `${name}=${value}`); updated = Math.max(updated, Date.parse(cur.updated_at)); continue; }
    say('do', `${name}=${value}`);
    if (cur) gh('PATCH', `repos/${REPO}/actions/variables/${name}`, { name, value });
    else gh('POST', `repos/${REPO}/actions/variables`, { name, value });
    changed = true;
  }
  return changed ? Date.now() : updated;
}

async function ghDeploy(varsAt) {
  title('GitHub: nasazení webu pro carrom.cz');
  const runs = gh('GET', `repos/${REPO}/actions/workflows/deploy.yml/runs?branch=main&status=success&per_page=1`).workflow_runs ?? [];
  if (runs[0] && Date.parse(runs[0].run_started_at ?? runs[0].created_at) > varsAt) { say('ok', `poslední úspěšné nasazení už je pro carrom.cz (${runs[0].html_url})`); return; }
  const t0 = Date.now() - 60e3;
  gh('POST', `repos/${REPO}/actions/workflows/deploy.yml/dispatches`, { ref: 'main' });
  say('do', 'spuštěn workflow Web, čekám na dokončení (2–4 min)');
  for (let i = 0; i < 120; i++) {
    await sleep(10e3);
    const run = (gh('GET', `repos/${REPO}/actions/workflows/deploy.yml/runs?event=workflow_dispatch&per_page=5`).workflow_runs ?? [])
      .find((r) => Date.parse(r.created_at) >= t0);
    if (!run || run.status !== 'completed') continue;
    if (run.conclusion === 'success') { say('ok', `nasazeno: ${run.html_url}`); return; }
    throw new Error(`Workflow Web skončil „${run.conclusion}“: ${run.html_url}. Oprav a spusť go-live znovu.`);
  }
  throw new Error('Workflow Web nedoběhl do 20 minut. Spusť go-live znovu, až doběhne.');
}

async function pointToPages(z, recs) {
  title('Cloudflare: carrom.cz a www na GitHub Pages (zatím DNS only, kvůli certifikátu)');
  const apex = recs.filter((r) => r.name === DOMAIN && (r.type === 'A' || r.type === 'AAAA'));
  for (const type of ['A', 'AAAA']) {
    for (const ip of PAGES[type]) {
      if (apex.some((r) => r.type === type && r.content === ip)) continue;
      say('do', `${type} ${DOMAIN} → ${ip}`);
      await cf('POST', `/zones/${z.id}/dns_records`, { type, name: DOMAIN, content: ip, ttl: 1, proxied: false });
    }
  }
  for (const r of apex.filter((r) => !PAGES[r.type].includes(r.content))) {
    say('do', `smazat ${r.type} ${DOMAIN} → ${r.content} (starý server)`);
    await cf('DELETE', `/zones/${z.id}/dns_records/${r.id}`);
  }
  const www = recs.filter((r) => r.name === WWW);
  if (!(www.length === 1 && www[0].type === 'CNAME' && www[0].content === PAGES.www)) {
    for (const r of www) await cf('DELETE', `/zones/${z.id}/dns_records/${r.id}`);
    say('do', `CNAME ${WWW} → ${PAGES.www}`);
    await cf('POST', `/zones/${z.id}/dns_records`, { type: 'CNAME', name: WWW, content: PAGES.www, ttl: 1, proxied: false });
  }
  say('ok', 'záznamy míří na GitHub Pages');
  say('info', 'čekám, až to uvidí veřejné DNS (obvykle do 5 minut)');
  for (let i = 0; i < 90; i++) {
    const seen = await Promise.all(['cloudflare', 'google'].map((r) => dns(DOMAIN, 'A', r).catch(() => [])));
    const wwwSeen = await dns(WWW, 'CNAME', 'google').catch(() => []);
    if (seen.every((a) => a.length && a.every((ip) => PAGES.A.includes(ip))) && wwwSeen.includes(PAGES.www)) { say('ok', 'veřejné DNS ukazuje GitHub Pages'); return; }
    await sleep(10e3);
  }
  throw new Error('Veřejné DNS ještě ukazuje starý server. Spusť go-live znovu za pár minut.');
}

async function pagesDomain() {
  title('GitHub Pages: vlastní doména a certifikát');
  let p = gh('GET', `repos/${REPO}/pages`);
  if (p.cname !== DOMAIN) { say('do', `Custom domain ${DOMAIN}`); gh('PUT', `repos/${REPO}/pages`, { cname: DOMAIN }); }
  else say('ok', `Custom domain ${DOMAIN}`);
  let last = '', retried = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 60 * 60e3) {
    p = gh('GET', `repos/${REPO}/pages`);
    const c = p.https_certificate;
    if (c?.state === 'approved' && c.domains?.includes(DOMAIN)) { say('ok', `certifikát vydán (${c.domains.join(', ')})`); break; }
    if (c?.state !== last) { say('info', `certifikát: ${c?.state ?? 'zatím žádný'} (${Math.round((Date.now() - t0) / 60e3)} min; obvykle 5–30 min)`); last = c?.state; }
    if (['errored', 'bad_authz'].includes(c?.state) && !retried) {
      say('do', 'GitHub hlásí chybu certifikátu: doménu jednou odeberu a znovu nastavím');
      gh('PUT', `repos/${REPO}/pages`, { cname: null }); await sleep(5e3); gh('PUT', `repos/${REPO}/pages`, { cname: DOMAIN });
      retried = true;
    }
    await sleep(30e3);
  }
  if (p.https_certificate?.state !== 'approved') throw new Error('Certifikát ještě není. Web zatím běží bez HTTPS; spusť go-live znovu později, pokračuje tam, kde skončil.');
  if (!p.https_enforced) { say('do', 'Enforce HTTPS'); gh('PUT', `repos/${REPO}/pages`, { https_enforced: true }); }
  else say('ok', 'Enforce HTTPS');
}

async function proxy(z) {
  title('Cloudflare: Proxied (oranžový mráček), od teď platí přesměrování');
  const recs = await records(z);
  const targets = recs.filter((r) => (r.name === DOMAIN && ['A', 'AAAA'].includes(r.type)) || r.name === WWW || (r.name === EN.host && ['A', 'AAAA', 'CNAME'].includes(r.type)));
  for (const r of targets) {
    if (r.proxied) continue;
    say('do', `${r.type} ${r.name} → Proxied`);
    await cf('PATCH', `/zones/${z.id}/dns_records/${r.id}`, { proxied: true });
  }
  say('ok', `carrom.cz, www a ${EN.host} jsou Proxied; eurocup zůstává DNS only na starém serveru`);
}

// ---------- main ----------
try {
  const z = await zone();
  const active = await zoneStatus(z);
  const recs = await records(z);
  if (cmd === 'status' || cmd === 'prepare') {
    await prepareRecords(z, recs);
    await prepareSettings(z);
    await prepareRedirects(z);
    await prepareEn(z);
    if (!isLive(recs)) await oldDnsCompare(recs);
    title(cmd === 'status' ? 'Konec přehledu (nic jsem neměnil). Řádky → udělá npm run launch:prepare.' : 'Příprava hotová.');
  } else if (cmd === 'go-live') {
    if (!active) throw new Error('Zóna ještě není aktivní: nejdřív musí kamarád v Savaně přepnout nameservery (README, fáze 2).');
    gh('GET', `repos/${REPO}`); // gh is installed and signed in
    await prepareRecords(z, recs); // nothing to do normally, but go-live must not start from a half-prepared zone
    await prepareSettings(z);
    await prepareRedirects(z);
    await prepareEn(z);
    const varsAt = ghVars();
    await ghDeploy(varsAt);
    await pointToPages(z, await records(z));
    await pagesDomain();
    await proxy(z);
    say('info', 'Za minutu kontroluji web zvenku…');
    await sleep(60e3);
    process.exitCode = (await checkLive('live')) ? 1 : 0;
  } else {
    console.log('Použití: node tools/launch/launch.mjs status | prepare | go-live');
    process.exitCode = 2;
  }
} catch (e) {
  say('fail', e.message);
  process.exitCode = 1;
}
