// Revue de sécurité du 30/11/2026 : une image locale proposée par la veille ne peut pas sortir du dépôt (« .. »).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assainir } from '../src/recherche.mjs';

test('image locale : « site/../../etc/hostname » refusée, « site/img/x.jpg » gardée', () => {
  const base = { name: 'Soirée test', date: '2026-12-05', venue: 'Lieu', city: 'Nice' };
  assert.equal(assainir({ ...base, image: 'site/../../../../etc/hostname' }).image, '');
  assert.equal(assainir({ ...base, image: 'contenus/..\\..\\x.jpg' }).image, '');
  assert.equal(assainir({ ...base, image: 'site/img/affiche.jpg' }).image, 'site/img/affiche.jpg');
  assert.equal(assainir({ ...base, image: 'https://exemple.test/a.jpg' }).image, 'https://exemple.test/a.jpg');
});
