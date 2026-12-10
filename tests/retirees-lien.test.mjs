// 10/12/2026 : fiche d'agrégateur à la mauvaise heure (Mungo's Hi Fi, jds.fr, 22 h au lieu de 20 h) retirée par son lien ;
// la fiche officielle du même nom (evenements-manuels.json) doit rester.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estRetiree, soireesRetirees } from '../src/coherence.mjs';

test("soirée retirée par son lien seulement : la fiche officielle du même nom et du même jour reste", () => {
  const L = soireesRetirees();
  assert.equal(estRetiree({ name: 'Mungo’S Hi Fi', start: '2026-12-12T21:00:00.000Z', url: 'https://www.jds.fr/provence-alpes-cote-d-azur/agenda/electro-335_B' }, L), true);
  assert.equal(estRetiree({ name: 'Mungo’s Hi Fi', start: '2026-12-12T19:00:00.000Z', url: 'https://le109.nice.fr/programmation/mungo-s-hi-fi' }, L), false);
});
