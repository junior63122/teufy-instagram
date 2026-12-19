// Directeur, 19/12/2026 : « Tu es censé taguer les gens non ? » (Bal des Fous publié sans identification, @lebaldesfous retiré par
// le comité alors qu'il était vérifié).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tagsPret } from '../src/comptes.mjs';
import { dossierPost } from '../src/equipe.mjs';

test('tags 19/12 : un post prêt sans identification tague les comptes cités dans sa légende (1re image)', () => {
  assert.deepEqual(tagsPret([[], []], 3, 'Billetterie : site du Bal des Fous @lebaldesfous.\n#TeufyParty @teufy_official'), [['lebaldesfous'], [], []]);
  assert.deepEqual(tagsPret([['frigo.16'], []], 2, 'avec @autre'), [['frigo.16'], []], 'identifications du dossier gardées');
  assert.deepEqual(tagsPret(undefined, 2, 'sans compte'), []);
});

test('tags 19/12 : le comité voit les comptes déjà vérifiés et la consigne de ne pas les retirer', () => {
  const d = dossierPost({ type: 'pret', legende: 'Billets sur le site @lebaldesfous', tags: [['lebaldesfous'], []] }, { relecture: {} });
  assert.deepEqual(d.comptes_instagram_verifies, ['@lebaldesfous']);
  assert.match(d.note_comptes, /ne jamais demander de les retirer/);
  assert.equal(dossierPost({ type: 'pret', legende: 'rien' }, { relecture: {} }).comptes_instagram_verifies, undefined);
});
