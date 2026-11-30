// Audit SEO du 30/11/2026 : la page Nouvel an doit être reliée depuis le site avant son temps fort (réveillon cherché dès novembre).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saisonsAVenir } from '../src/site.mjs';

test('temps forts à venir : Nouvel an relié dès le 30/11, rien de lointain, pas de doublon avec le temps fort en cours', () => {
  const le = (iso) => Date.parse(iso);
  assert.deepEqual(saisonsAVenir(le('2026-11-30T10:00:00Z')).map((x) => x.cle), ['noel', 'nouvel-an']);
  assert.deepEqual(saisonsAVenir(le('2026-12-05T10:00:00Z')).map((x) => x.cle), ['nouvel-an'], 'Noël en cours : seul le Nouvel an est ajouté');
  assert.deepEqual(saisonsAVenir(le('2026-07-15T10:00:00Z')).map((x) => x.cle), [], 'en juillet, aucun temps fort proche');
  assert.deepEqual(saisonsAVenir(le('2026-12-28T10:00:00Z')).map((x) => x.cle), [], 'pendant le Nouvel an : rien de plus (Saint-Valentin, dans 35 jours, au-delà de 30)');
});
