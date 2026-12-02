// Launch tooling (tools/launch/): the redirect list and the admin site_url rewrite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { redirectRows, listItem, PAGES } from '../launch/config.mjs';
import { withSiteUrl } from '../../src/integrations/admin-site-url.mjs';

test('redirect rows: unique sources on carrom.cz, absolute https targets, no loops', () => {
  const rows = redirectRows();
  assert.ok(rows.length > 500);
  assert.equal(new Set(rows.map((r) => r.source)).size, rows.length);
  for (const { source, target } of rows) {
    assert.match(source, /^carrom\.cz\//);
    assert.match(target, /^https:\/\/carrom\.cz\//);
    assert.notEqual(`https://${source}`, target.split('#')[0]);
  }
  assert.deepEqual(rows.find((r) => r.source === 'carrom.cz/cml/cml_2011.php'), { source: 'carrom.cz/cml/cml_2011.php', target: 'https://carrom.cz/ligy/cml/2011/' });
  assert.equal(listItem(rows[0]).redirect.include_subdomains, true);
});

test('GitHub Pages addresses: 4 × A and 4 × AAAA', () => {
  assert.equal(PAGES.A.length, 4);
  assert.equal(PAGES.AAAA.length, 4);
});

test('admin site_url follows the build address', () => {
  for (const f of ['public/admin/config.yml', 'public/admin/vysledky/config.yml']) {
    const out = withSiteUrl(readFileSync(f, 'utf8'), 'https://ondrejchmelar.github.io/carrom.cz/');
    assert.match(out, /^site_url: https:\/\/ondrejchmelar\.github\.io\/carrom\.cz\/$/m);
    assert.equal(out.match(/^site_url:/gm).length, 1);
  }
});
