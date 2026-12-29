// Revue de croissance du 29/12/2026 : titres de début d'année (« Les premières soirées techno de l'année », 02/01/2026 :
// 3 821 comptes, 80 partages) proposés seulement quand toutes les soirées tombent dans les 15 premiers jours de janvier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titresDebutAnnee, anneeDebut, periodeTitre } from '../src/coherence.mjs';

test('titres de début d\'année : soirées des 15 premiers jours de janvier seulement', () => {
  assert.deepEqual(titresDebutAnnee(['2027-01-02T23:00:00+01:00', '2027-01-09T23:30:00+01:00'], 'techno'), ['Les premières dates techno de [2027]']);
  assert.deepEqual(titresDebutAnnee(['2027-01-02T23:00:00+01:00'], 'commercial'), ['Les premières soirées de [2027]']);
  assert.deepEqual(titresDebutAnnee(['2027-01-02T23:00:00+01:00'], 'tekno'), []);
  // Nuit du réveillon (1er janvier 3 h) : comptée le 31 décembre.
  assert.equal(anneeDebut(['2027-01-01T03:00:00+01:00']), null);
  assert.equal(anneeDebut(['2027-01-02T23:00:00+01:00', '2027-01-16T23:00:00+01:00']), null);
});

test('periodeTitre refuse « premières … de l\'année » hors du début de janvier', () => {
  const jan = [{ start: '2027-01-02T23:00:00+01:00' }, { start: '2027-01-08T23:00:00+01:00' }];
  assert.equal(periodeTitre('Les premières dates techno de [2027]', jan), '');
  assert.equal(periodeTitre('Les premières soirées de l’année', jan), '');
  assert.match(periodeTitre('Les premières soirées de 2026', jan), /premiers jours de l'année/);
  assert.match(periodeTitre('Les premières soirées de l’année', [{ start: '2026-12-31T22:00:00+01:00' }]), /premiers jours/);
  assert.equal(periodeTitre('Ton week-end est réglé', [{ start: '2027-01-02T23:00:00+01:00' }], new Date('2027-01-01T12:00:00Z')), '');
});
