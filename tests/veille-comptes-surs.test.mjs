// Revue de sécurité du 30/11/2026 : le post de veille (publié sans humain) ne tague ni ne mentionne un compte proposé par
// l'IA à partir d'une page web, sauf s'il est déjà vérifié (partenaires, organisateurs suivis, comptes des lieux).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comptesVerifies, comptesSursVeille, mentionsSuresVeille, correspond } from '../src/comptes.mjs';

test('veille : un compte inconnu proposé par l\'IA n\'est ni tagué ni mentionné', () => {
  assert.equal(correspond('arnaque_billets', { nom: 'Arnaque Promo' }, []), true, 'rappel : sans contexte, l\'existence suffisait');
  const surs = comptesVerifies();
  const connu = [...surs][0];
  assert.ok(connu, 'au moins un compte vérifié');
  assert.deepEqual(comptesSursVeille(['@arnaque_billets', `@${connu}`], surs), [connu]);
  assert.deepEqual(comptesSursVeille(undefined, surs), []);
  const leg = mentionsSuresVeille(`Infos chez @arnaque_billets et @${connu}. Contact: test@mail.com`, [connu]);
  assert.match(leg, new RegExp(`@${connu.replace(/\./g, '\\.')}`));
  assert.doesNotMatch(leg, /@arnaque_billets/);
  assert.match(leg, /arnaque_billets/);
  assert.match(leg, /test@mail\.com/, 'une adresse e-mail reste intacte');
});

test('run.mjs : le post de veille passe par les comptes vérifiés (tags, source du visuel, légende)', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /tags: \[comptesSursVeille\(s\.comptes_instagram\)/);
  assert.match(run, /source: comptesSursVeille\(s\.comptes_instagram\)\[0\]/);
  assert.match(run, /legende: mentionsSuresVeille\(s\.post\.legende/);
});
