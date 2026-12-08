// 08/12/2026 (panel tour 5) : la soirée de Nightcore (hard techno) rangée en Latino à cause de « platines ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pourTests as P } from '../src/site.mjs';

test('« Aux platines » ne rend pas une soirée latino', () => {
  const s = P.styleDe({ name: 'X-Mas Party by Nightcore', tags: ['hard techno', 'hard groove', 'hard bounce'], description: 'Aux platines : Reckless, Bo/Ron.' });
  assert.ok(!s.includes('latino'), s.join());
  assert.ok(s.includes('techno'), s.join());
});
test('description utilisée seulement sans étiquette, en mots entiers', () => {
  assert.deepEqual(P.styleDe({ name: 'Soirée', tags: [], description: 'Aux platines toute la nuit, ambiance warehouse.' }), []);
  assert.ok(P.styleDe({ name: 'Noche Latina', tags: [] }).includes('latino'));
  assert.ok(P.styleDe({ name: 'Soirée', tags: ['reggaeton'] }).includes('latino'));
  assert.ok(P.styleDe({ name: 'Deep House Sunset', tags: [] }).includes('house'));
});
