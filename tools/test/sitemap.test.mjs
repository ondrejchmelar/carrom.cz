import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { collectPages, sitemapXml } from '../../src/integrations/sitemap.mjs';

function page(dir, rel, head) {
  const f = path.join(dir, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `<!doctype html><html><head>${head}</head><body></body></html>`);
}

test('sitemap lists only pages whose canonical is themselves, with their alternates', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-'));
  const S = 'https://example.org/carrom.cz/';
  page(dir, 'index.html', `<link rel="canonical" href="${S}"><link rel="alternate" hreflang="cs" href="${S}"><link rel="alternate" hreflang="en" href="${S}en/">`);
  page(dir, 'en/index.html', `<link rel="canonical" href="${S}en/"><meta name="robots" content="noindex">`);
  page(dir, 'en/news/2015/x/index.html', `<link rel="canonical" href="${S}novinky/2015/x/">`);
  page(dir, '404.html', `<link rel="canonical" href="${S}404.html">`);
  page(dir, 'admin/prehled/index.html', `<link rel="canonical" href="${S}admin/prehled/">`);
  const opts = { site: 'https://example.org', base: '/carrom.cz/' };

  const preview = collectPages(dir, { ...opts, preview: true });
  assert.deepEqual(preview.map((p) => p.loc), [S, `${S}en/`]);
  assert.deepEqual(preview[0].alternates, [{ hreflang: 'cs', href: S }, { hreflang: 'en', href: `${S}en/` }]);

  const live = collectPages(dir, { ...opts, preview: false });
  assert.deepEqual(live.map((p) => p.loc), [S], 'noindex pages are left out once the preview banner is off');

  const xml = sitemapXml(live);
  assert.match(xml, /<loc>https:\/\/example\.org\/carrom\.cz\/<\/loc>/);
  assert.match(xml, /<xhtml:link rel="alternate" hreflang="en" href="https:\/\/example\.org\/carrom\.cz\/en\/"\/>/);
});
