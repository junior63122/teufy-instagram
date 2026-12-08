// 08/12/2026 (directeur : « arrête de demander tout le monde en collaboration, par exemple Jeudi Techno refuse à chaque fois »).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('collaborations coupées : aucune invitation envoyée', () => {
  const c = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  assert.equal(c.collaborations.actif, false);
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /collabs: config\.collaborations\?\.actif \? p\.collabs : \[\]/);
});
