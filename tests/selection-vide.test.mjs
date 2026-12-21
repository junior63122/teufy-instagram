// Veille hebdomadaire du 21/12/2026 (revue visuelle, test des 15 000 personnes) : /soirees-etudiantes/ ouvrait sur
// « … Monaco et Toulon. 0 soirée à venir. » puis un grand vide, et la page restait dans le plan du site et indexable.
// Une sélection vide garde son texte d'accueil sans le « 0 », n'est pas indexée et sort du plan du site (comme les villes vides).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pourTests as P, HORS_INDEX } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const tr = (x) => x;
const page = (soirees, lang = 'fr') => P.pageSelection({ lang, t: TXT[lang], tr, base: '', compte: '@teufy_official', T: {}, chemin: 'soirees-etudiantes/', maj: '',
  sel: P.SELECTIONS.find((x) => x.slug === 'soirees-etudiantes'), soirees });
const S = { id: 'bde-2026-12-31', nom: 'Soirée BDE', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: [], tags: [], genres: '', accroche: '', filtreVille: 'nice', etudiant: true };

test('sélection vide : ni « 0 soirée à venir », ni indexation, ni plan du site', () => {
  HORS_INDEX.clear();
  for (const lang of ['fr', 'en']) {
    const h = page([], lang);
    assert.doesNotMatch(h, /\b0 (soirée|upcoming)/, lang);
    assert.match(h, /<meta name="robots" content="noindex/);
    assert.match(h, /Aucune soirée annoncée|soirées étudiantes|students/i);
  }
  assert.ok(HORS_INDEX.has('soirees-etudiantes/'));
});

test('sélection avec des soirées : compteur affiché et page indexée', () => {
  HORS_INDEX.clear();
  const h = page([S]);
  assert.match(h, /1 soirée à venir/);
  assert.doesNotMatch(h, /<meta name="robots" content="noindex/);
  assert.ok(!HORS_INDEX.has('soirees-etudiantes/'));
});
