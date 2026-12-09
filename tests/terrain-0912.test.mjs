// Contrôle terrain du 09/12/2026 : régressions reproduites deux fois par les testeurs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');

test('paginer : le bouton « Voir plus » est réaffiché (pas tombé dans un commentaire)', () => {
  const i = app.indexOf('b.textContent = texteVoirPlus(');
  assert.ok(i > 0);
  const ligne = app.slice(i, app.indexOf('\n', i));
  const code = ligne.split('//')[0];
  assert.match(code, /b\.hidden = false/);
});

test("index des lieux : minuit stocké en 00:00, et l'appli lit encore « minuit »", async () => {
  const { heureIndex } = await import('../src/site.mjs');
  assert.equal(heureIndex('minuit'), '00:00');
  assert.equal(heureIndex('22h'), '22:00');
  assert.equal(heureIndex('23h30'), '23:30');
  const src = app.match(/const enMinutes = [^\n]+/)[0];
  const enMinutes = eval(src.replace('const enMinutes = ', '(').replace(/;\s*$/, '') + ')');
  assert.equal(enMinutes('minuit'), 0);
  assert.equal(enMinutes('23:30'), 1410);
  assert.ok(!Number.isNaN(enMinutes('22h')));
  assert.match(app, /24:00\|minuit\|midnight\)\$\/i\.test/);
});
