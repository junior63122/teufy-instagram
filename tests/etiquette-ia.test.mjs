// 08/12/2026 (directeur : « enlève le contenu IA stp ») : plus d'étiquette « IA info » demandée à Instagram.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ETIQUETTE_IA } from '../src/instagram.mjs';

test('étiquette « contenu IA » désactivée sur décision du directeur', () => {
  assert.equal(ETIQUETTE_IA, false);
});
