// Veille du 02/01/2027 : Graph API v21.0 fermée le 21/01/2027 ; le repli de l'API Instagram passe en v25.0 (ouverte jusqu'au 29/07/2028).
import test from 'node:test';
import assert from 'node:assert/strict';
import { REPLI, VERSION } from '../src/instagram.mjs';

test('le repli de l\'API Instagram est une version encore ouverte, plus ancienne que la version utilisée', () => {
  assert.equal(REPLI.version, 'v25.0');
  assert.ok(Date.parse(REPLI.fin) > Date.parse('2027-01-21'), 'v21.0 ferme le 21/01/2027');
  assert.ok(parseFloat(REPLI.version.slice(1)) < parseFloat(VERSION.slice(1)), 'le repli doit être plus ancien que la version principale');
});
