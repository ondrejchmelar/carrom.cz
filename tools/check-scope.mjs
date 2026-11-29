// Checks that every changed file is something its author may change (data/roles.yaml).
//
// Usage: node tools/check-scope.mjs --user <login> [--label kód] <file>...
//
// The workflows run this file and data/roles.yaml as they were in the last commit that passed
// (push) or in the target branch (pull request), never the versions being checked, and pass
// the GitHub login of whoever pushed or opened the pull request.
// Exit code 1 = something out of scope; the deploy does not run until Ondrej looks at it.
import fs from 'node:fs';
import yaml from 'js-yaml';

const roles = yaml.load(fs.readFileSync(new URL('../data/roles.yaml', import.meta.url), 'utf8')) ?? {};
const BOTS = new Set(['claude[bot]', 'github-actions[bot]', 'claude']);

const CONTENT = [/^content\//, /^data\/(?!roles\.yaml$)/, /^public\/uploads\//];
const CODE = [/^src\//, /^public\/(?!uploads\/)/, /^tools\//, /^package(-lock)?\.json$/, /^astro\.config\.mjs$/, /^tsconfig\.json$/, /^README\.md$/];
// The monthly Sveltia update (workflow "Sveltia update") may replace only its own copy and the two admin pages.
const SVELTIA_UPDATE = [/^public\/admin\/vendor\//, /^public\/admin\/(vysledky\/)?index\.html$/];
const BLOCKED_FOR_NON_ADMIN = [/^\.github\//, /^CLAUDE\.md$/, /^data\/roles\.yaml$/];

export function allowed(user, file, { labels = [] } = {}) {
  const u = String(user ?? '').toLowerCase();
  const lc = (xs) => (xs ?? []).map((x) => String(x).toLowerCase());
  if (lc(roles.admin).includes(u)) return { ok: true };
  if (BLOCKED_FOR_NON_ADMIN.some((r) => r.test(file))) return { ok: false, why: 'jen admin' };
  if (u === 'github-actions[bot]' && SVELTIA_UPDATE.some((r) => r.test(file))) return { ok: true };
  if (lc(roles.editors).includes(u) || BOTS.has(u)) {
    if (CONTENT.some((r) => r.test(file))) return { ok: true };
    if (BOTS.has(u) && labels.includes('kód') && CODE.some((r) => r.test(file))) return { ok: true, review: true };
    return { ok: false, why: BOTS.has(u) ? 'kód jen se štítkem „kód“ a schválením admina' : 'editor smí jen obsah a data' };
  }
  for (const [league, users] of Object.entries(roles.results ?? {})) {
    if (!lc(users).includes(u)) continue;
    if (new RegExp(`^data/leagues/${league}-\\d{4}/`).test(file) || file.startsWith(`public/uploads/${league}/`)) return { ok: true };
  }
  return { ok: false, why: 'uživatel nemá roli v data/roles.yaml' };
}

function report(rows) {
  let bad = 0;
  for (const { user, file, res } of rows) {
    if (!res.ok) { bad++; console.log(`::error file=${file}::${user} nesmí měnit ${file} (${res.why})`); }
  }
  console.log(bad ? `${bad} souborů mimo oprávnění.` : `Oprávnění v pořádku (${rows.length} souborů).`);
  return bad ? 1 : 0;
}

const args = process.argv.slice(2);
if (args[0] === '--user') {
  const user = args[1];
  let rest = args.slice(2);
  const labels = [];
  while (rest[0] === '--label') { labels.push(rest[1]); rest = rest.slice(2); }
  process.exit(report(rest.map((file) => ({ user, file, res: allowed(user, file, { labels }) }))));
} else if (args.length) {
  console.error('Použití: --user <login> [--label kód] <soubory…>');
  process.exit(2);
}
