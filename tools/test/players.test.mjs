import test from 'node:test';
import assert from 'node:assert/strict';
import { buildModel, HIDDEN_NAME } from '../../src/lib/core/model.js';

const raw = {
  competitions: { jarni: { name: { cs: 'Jarní turnaj' }, kind: 'tournament' } },
  editions: { 'jarni/2020': { competition: 'jarni', year: 2020, start_date: '2020-04-01', results: { singles: [{ place: 1, player: 'jana-nova' }, { place: 2, player: 'petr-maly' }] } } },
  players: {
    'jana-nova': { first_name: 'Jana', last_name: 'Nová', nickname: 'JN', hidden: true },
    'petr-maly': { first_name: 'Petr', last_name: 'Malý', page: 'always' },
  },
  settings: { player_page: { min_wins: 1, min_results: 5 } },
};

test('hidden player: no page and no name, results stay', () => {
  const m = buildModel(raw);
  const p = m.players['jana-nova'];
  assert.equal(p.hasPage, false);
  assert.equal(p.first_name, HIDDEN_NAME);
  assert.equal(p.last_name, '');
  assert.equal(p.nickname, undefined);
  assert.equal(p.wins, 1);
  assert.ok(!JSON.stringify(p).includes('Nová'));
  assert.equal(m.players['petr-maly'].hasPage, true);
});
