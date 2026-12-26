import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heureSi, heure } from '../src/dates.mjs';
import { fusionnerMemeNuit } from '../src/qualite-soirees.mjs';

const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');

test('26/12 : soirée sans heure (agenda lu à 23 h 59) : aucune heure, jamais « minuit », dans les diapos et la légende', () => {
  const sansH = { name: 'Live Music', start: '2026-12-26T22:59:00.000Z', heure_inconnue: true, venue: 'X', city: 'Nice' };
  assert.equal(heure(sansH.start), 'minuit');
  assert.equal(heureSi(sansH), '');
  assert.equal(heureSi({ start: '2026-12-26T20:00:00.000Z' }), '21h00');
  assert.equal(heureSi({ start: '2026-12-26T20:00:00.000Z', heureInconnue: true }), '');
  assert.match(run, /heures: heureSi\(e\) \? `dès \$\{heureSi\(e\)\}` : ''/);
  const cap = readFileSync(new URL('../src/captions.mjs', import.meta.url), 'utf8');
  assert.match(cap, /\$\{heureSi\(e\) \? ` · \$\{heureSi\(e\)\}` : ''\}/);
  assert.doesNotMatch(cap, / · \$\{heure\(e\.start\)\}/);
});

test('26/12 : même adresse, même nuit, titre court contenu dans l\'autre = une seule soirée (Folies d\'Edmonde en double le 25/12)', () => {
  const a = { name: "Live Music aux Folies d'Edmonde", start: '2026-12-26T20:00:00.000Z', venue: "Les folies d'Edmonde", address: '16 Rue Benoît Bunico 06300 Nice', url: 'https://www.eventbrite.com/e/x', source: 'eventbrite' };
  const b = { name: 'Live Music', start: '2026-12-26T22:59:00.000Z', venue: '16 rue Benoit Bunico', address: '16 rue Benoit Bunico, Vieux Nice', url: 'https://beehiveevents.app/x', source: 'source-auto', heure_inconnue: true };
  const r = fusionnerMemeNuit([a, b]);
  assert.equal(r.length, 1);
  assert.equal(r[0].start, a.start, 'la billetterie garde son heure');
  assert.notEqual(r[0].heure_inconnue, true);
  const voisin = { ...b, venue: '22 bis rue Benoit Bunico', address: '22 bis rue Benoit Bunico, Nice', url: 'u2' };
  assert.equal(fusionnerMemeNuit([a, voisin]).length, 2, 'autre numéro : autre lieu (L\'Antre)');
  assert.equal(fusionnerMemeNuit([a, { ...b, start: '2026-12-27T22:59:00.000Z' }]).length, 2, 'autre nuit');
});

test('26/12 : page Ce soir = pastille : l\'after de 5 h du lendemain (même nuit) reste visible dans la liste', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /const ok = \(c\.dataset\.jour === auj \|\| c\.dataset\.jour === jPlus\(1\) && deCeSoir\(c\)\) && maintenant < finC\(c\)/);
});
