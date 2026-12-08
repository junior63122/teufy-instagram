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

test('pages de redirection (soirées retirées) : politique de sécurité stricte (contrôle du 08/12/2026)', () => {
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  const l = src.split('\n').find((x) => x.includes('http-equiv="refresh" content="0; url=${cible}"'));
  assert.match(l, /http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'/);
});
