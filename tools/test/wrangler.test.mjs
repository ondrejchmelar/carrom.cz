// The auth worker has two wrangler.toml files (repo root and auth/), depending on the
// Workers Builds root directory. Everything except `main` and comments must match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const settings = (f) => readFileSync(f, 'utf8').split('\n').map((l) => l.replace(/#.*$/, '').trim()).filter((l) => l && !l.startsWith('main ='));

test('wrangler.toml in root and auth/ have the same settings', () => {
  assert.deepEqual(settings('wrangler.toml'), settings('auth/wrangler.toml'));
});
