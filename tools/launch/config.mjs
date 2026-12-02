// What carrom.cz should look like on Cloudflare and GitHub, shared by the launch scripts.
// Guide: README.md, section "Doména carrom.cz".
import { loadModel } from '../load.mjs';

export const DOMAIN = 'carrom.cz';
export const REPO = 'ondrejchmelar/carrom.cz';
export const SITE_URL = `https://${DOMAIN}`;

// Old hosting (Savana). eurocup stays there for good; carrom.cz and www point here until go-live.
export const OLD_SERVER = { A: '62.109.154.16', AAAA: '2001:1ab0:7e1e:151:62:109:154:16' };

// GitHub Pages (https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site)
export const PAGES = {
  A: ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'],
  AAAA: ['2606:50c0:8000::153', '2606:50c0:8001::153', '2606:50c0:8002::153', '2606:50c0:8003::153'],
  www: 'ondrejchmelar.github.io',
};

// en.carrom.cz: whole host answers 301 to the English part of the new site (Ondrej, 2026-12-02).
export const EN = { host: `en.${DOMAIN}`, target: `${SITE_URL}/en/`, rule: 'en.carrom.cz -> carrom.cz/en/' };

export const MAIL = { mx: ['mx1.savana.cz', 'mx2.savana.cz'], dkim: `default._domainkey.${DOMAIN}` };

// Names checked on public DNS before the switch, so nothing the old DNS has is forgotten.
export const PROBE_NAMES = ['', 'www', 'en', 'eurocup', 'mail', 'smtp', 'imap', 'pop', 'pop3', 'webmail', 'autodiscover',
  'autoconfig', 'ftp', 'admin', 'm', 'test', 'dev', 'old', '_dmarc', 'default._domainkey'];

export const REDIRECT_LIST = 'carrom_cz_redirects'; // used only if the account has no redirect list yet

/**
 * Old address -> new address rows for the Cloudflare Bulk Redirect List.
 * [{ source, target }] sorted by source; source is host+path without scheme, as Cloudflare wants.
 */
export function redirectRows(host = DOMAIN) {
  const m = loadModel();
  const map = { ...m.redirects };
  for (const d of m.documents) for (const u of d.old_urls ?? []) map[u] = typeof d.file === 'string' ? d.file : d.file?.cs;
  const rows = new Map();
  const add = (from, to) => {
    const target = String(to);
    if (from === target.split('#')[0]) return; // same address on the new site: no redirect (would loop)
    const src = `${host}${encodeURI(from)}`;
    if (!rows.has(src)) rows.set(src, `https://${host}${encodeURI(target).replace(/%23/g, '#')}`);
  };
  for (const [from, to] of Object.entries(map)) {
    if (!to) continue;
    add(from, to);
    // Old folders were reachable with and without the trailing slash.
    if (from.length > 1 && from.endsWith('/')) add(from.slice(0, -1), to);
  }
  return [...rows].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([source, target]) => ({ source, target }));
}

/** Cloudflare list item for a row. include_subdomains: www.carrom.cz and en.carrom.cz old paths too. */
export const listItem = ({ source, target }) => ({
  redirect: { source_url: source, target_url: target, status_code: 301, preserve_query_string: false,
    include_subdomains: true, subpath_matching: false, preserve_path_suffix: false },
});
