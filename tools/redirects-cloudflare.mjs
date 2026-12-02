// Old carrom.cz addresses -> CSV for a Cloudflare Bulk Redirect List (real 301 redirects).
// Normally not needed: `npm run launch:prepare` uploads the same list through the API.
// Manual way: node tools/redirects-cloudflare.mjs > redirects.csv, Cloudflare → Bulk Redirects → the list
// → Edit → replace items with the CSV.
//
// Columns (no header, as Cloudflare requires): source, target, status, preserve query string,
// include subdomains (www.carrom.cz too), subpath matching, preserve path suffix.
import { redirectRows } from './launch/config.mjs';

const host = process.env.REDIRECT_HOST || 'carrom.cz';
const rows = redirectRows(host);
const q = (s) => (/[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
for (const { source, target } of rows) console.log([q(source), q(target), 301, 'FALSE', 'TRUE', 'FALSE', 'FALSE'].join(','));
console.error(`${rows.length} přesměrování pro ${host}`);
