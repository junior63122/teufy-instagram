// Contrôle du 18/12/2026 : la page « Ce soir » dépassait son budget de poids (442 Ko pour 420 Ko), dont 28 Ko de JSON-LD
// (23 Event complets). Elle donne maintenant la liste de ses fiches (ItemList) ; chaque fiche garde son Event complet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ldListe } from '../src/site.mjs';

test('controle 18/12 : la page Ce soir donne une liste de fiches, pas 25 Event complets', () => {
  const l = ldListe([{ id: 'a-2026-12-18' }, { id: 'b-2026-12-18' }], 'fr');
  assert.equal(l['@type'], 'ItemList');
  assert.deepEqual(l.itemListElement.map((x) => x.position), [1, 2]);
  assert.match(l.itemListElement[0].url, /\/soiree\/a-2026-12-18\/$/);
  assert.ok(JSON.stringify(ldListe(Array.from({ length: 30 }, (_, i) => ({ id: `s${i}` })), 'fr')).length < 4000);
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /\[ldListe\(soir, lang\)\]/);
  assert.doesNotMatch(site, /jsonld\(soir, lang\)/);
});

test('controle 18/12 : une coupure courte de GitHub ne fait plus perdre un passage Instagram (checkout repris deux fois)', () => {
  const wf = readFileSync(new URL('../.github/workflows/teufy-instagram.yml', import.meta.url), 'utf8');
  assert.match(wf, /id: checkout1\n\s+continue-on-error: true/);
  assert.match(wf, /if: steps\.checkout1\.outcome == 'failure'\n\s+run: sleep 90/);
  assert.equal((wf.match(/uses: actions\/checkout@/g) || []).length, 3);
});
