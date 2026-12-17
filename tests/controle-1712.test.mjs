import test from 'node:test';
import assert from 'node:assert/strict';
import { hashtags } from '../src/captions.mjs';
import { dossierPost } from '../src/equipe.mjs';

const ch = { pickMany: (_k, l, n) => l.slice(0, n) };

test('pas de hashtag du Nouvel An sans soirée du 31 décembre (post du 17/12/2026)', () => {
  for (let i = 0; i < 5; i++) {
    const h = hashtags(ch, 'commercial', { events: [{ city: 'Nice', start: '2026-12-19T18:00:00Z' }] });
    assert.doesNotMatch(h, /nouvelan|newyear|reveillon/i, h);
  }
});

test('un début à minuit appartient à la soirée de la veille dans la fiche du comité (Afro Experience, 17/12/2026)', () => {
  const d = JSON.stringify(dossierPost({ soirees: [{ name: 'Afro Experience', start: '2026-12-18T23:00:00.000Z' }] }, { relecture: {} }));
  assert.match(d, /soirée du vendredi 18 décembre/);
  const d2 = JSON.stringify(dossierPost({ soirees: [{ name: 'X', start: '2026-12-19T21:00:00.000Z' }] }, { relecture: {} }));
  assert.match(d2, /"quand":"samedi 19 décembre à 22:00"/);
});
