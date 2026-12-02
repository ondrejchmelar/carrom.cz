// Small clients for the launch scripts: Cloudflare API (token in CLOUDFLARE_API_TOKEN),
// GitHub through the local `gh` CLI (your own login), and public DNS over HTTPS.
import { execFileSync } from 'node:child_process';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const C = { ok: '\x1b[32m✔\x1b[0m', warn: '\x1b[33m!\x1b[0m', fail: '\x1b[31m✘\x1b[0m', do: '\x1b[36m→\x1b[0m', info: ' ' };
export const say = (kind, msg) => console.log(`${C[kind] ?? ' '} ${msg}`);
export const title = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);

// ---------- Cloudflare ----------
export class CloudflareError extends Error {}

export async function cf(method, path, body) {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) throw new CloudflareError('Chybí CLOUDFLARE_API_TOKEN (viz README, krok "API token").');
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const why = (json.errors ?? []).map((e) => `${e.code}: ${e.message}`).join('; ') || res.statusText;
    const err = new CloudflareError(`Cloudflare ${method} ${path}: ${res.status} ${why}` +
      (res.status === 403 ? ' (tokenu chybí oprávnění, viz README)' : ''));
    err.status = res.status;
    throw err;
  }
  return json;
}

/** GET of every page of a page-numbered list (DNS records, lists). */
export async function cfPages(path) {
  const out = [];
  const sep = path.includes('?') ? '&' : '?';
  for (let page = 1; page < 100; page++) {
    const j = await cf('GET', `${path}${sep}per_page=100&page=${page}`);
    out.push(...(j.result ?? []));
    if (!j.result_info?.total_pages || page >= j.result_info.total_pages) break;
  }
  return out;
}

/** GET of every page of a cursor-paged list (list items). */
export async function cfCursor(path) {
  const out = [];
  let cursor = '';
  for (let i = 0; i < 100; i++) {
    const j = await cf('GET', `${path}?per_page=500${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    out.push(...(j.result ?? []));
    cursor = j.result_info?.cursors?.after;
    if (!cursor) break;
  }
  return out;
}

/** Phase entrypoint ruleset (account or zone), or null when it doesn't exist yet. */
export async function entrypoint(scope, phase) {
  try { return (await cf('GET', `${scope}/rulesets/phases/${phase}/entrypoint`)).result; }
  catch (e) { if (e.status === 404) return null; throw e; }
}

/** Create or update one rule (found by description) in a phase entrypoint. */
export async function upsertRule(scope, phase, rule) {
  const rs = await entrypoint(scope, phase);
  if (!rs) { await cf('PUT', `${scope}/rulesets/phases/${phase}/entrypoint`, { rules: [rule] }); return 'created'; }
  const cur = (rs.rules ?? []).find((r) => r.description === rule.description);
  if (!cur) { await cf('POST', `${scope}/rulesets/${rs.id}/rules`, rule); return 'created'; }
  const same = cur.expression === rule.expression && cur.enabled === rule.enabled &&
    JSON.stringify(cur.action_parameters) === JSON.stringify(rule.action_parameters);
  if (same) return 'ok';
  await cf('PATCH', `${scope}/rulesets/${rs.id}/rules/${cur.id}`, rule);
  return 'updated';
}

// ---------- GitHub (gh CLI) ----------
export function gh(method, path, body) {
  const args = ['api', '-X', method, path, '-H', 'Accept: application/vnd.github+json'];
  if (body !== undefined) args.push('--input', '-');
  try {
    const out = execFileSync('gh', args, { input: body === undefined ? undefined : JSON.stringify(body), stdio: ['pipe', 'pipe', 'pipe'] }).toString();
    return out.trim() ? JSON.parse(out) : {};
  } catch (e) {
    if (e.code === 'ENOENT') throw new Error('Chybí příkaz gh (GitHub CLI): https://cli.github.com, pak `gh auth login`.');
    const msg = `${e.stderr ?? ''}${e.stdout ?? ''}`.trim();
    const err = new Error(`GitHub ${method} ${path}: ${msg}`);
    err.notFound = /HTTP 404|Not Found/.test(msg);
    throw err;
  }
}

// ---------- public DNS (DNS over HTTPS, so the answer is what the internet sees) ----------
const TYPES = { A: 1, NS: 2, CNAME: 5, MX: 15, TXT: 16, AAAA: 28, DS: 43 };
const RESOLVERS = {
  cloudflare: (n, t) => `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(n)}&type=${t}`,
  google: (n, t) => `https://dns.google/resolve?name=${encodeURIComponent(n)}&type=${t}`,
};

/** Records of one type, as data strings (TXT without quotes, names without the trailing dot). */
export async function dns(name, type, resolver = 'cloudflare') {
  const res = await fetch(RESOLVERS[resolver](name, type), { headers: { accept: 'application/dns-json' } });
  const j = await res.json();
  if (j.Status !== 0 && j.Status !== 3) throw new Error(`DNS ${name} ${type} (${resolver}): status ${j.Status}`);
  return (j.Answer ?? []).filter((a) => a.type === TYPES[type])
    .map((a) => (type === 'TXT' ? a.data.replace(/^"|"$/g, '').replace(/" "/g, '') : a.data.replace(/\.$/, '')));
}
