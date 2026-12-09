// Panel tour 27 (simulé, pas de vraies personnes) : « on sort ce soir », phrase la plus tapée, répondait « Pas de « sort » annoncé »
// (verbes conjugués pris pour un nom cherché). Fonctions extraites de site/app.js comme les autres tests de recherche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const page = app.slice(app.indexOf('  const proche = '), app.indexOf('  // Peu de soirées ce soir'));
const A = new Function(`${tete};
const norm = (x) => versLatin(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
${page};
return { comprendreRecherche };`)();
const C = { auj: '2026-12-10', maintenant: Date.parse('2026-12-10T14:00:00Z') };

test('panel27 1 : les verbes de sortie conjugués ne sont jamais pris pour un nom cherché', () => {
  for (const q of ['on sort ce soir', 'on fait quoi ce soir', 'on sort samedi', 'on va où ce soir', 'je sors ce soir', 'on bouge ce soir', 'tu fais quoi samedi'])
    assert.deepEqual(A.comprendreRecherche(q, C).mots, [], q);
  // Un vrai nom reste cherché.
  assert.deepEqual(A.comprendreRecherche('on sort au kosma ce soir', C).mots, ['kosma']);
});
