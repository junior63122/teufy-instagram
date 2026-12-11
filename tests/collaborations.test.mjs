// 08/12/2026 (directeur : « arrête de demander tout le monde en collaboration, par exemple Jeudi Techno refuse à chaque fois »).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('collaborations coupées : aucune invitation envoyée', () => {
  const c = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  assert.equal(c.collaborations.actif, false);
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  // Seule exception : un post prêt dont le directeur a demandé la collaboration par écrit (collabs_directeur, 11/12/2026).
  assert.match(run, /collabs: config\.collaborations\?\.actif \|\| \(p\.type === 'pret' && p\.collabs_directeur\) \? p\.collabs : \[\]/);
});

test('pages de redirection (soirées retirées) : politique de sécurité stricte (contrôle du 08/12/2026)', async () => {
  // Panel tour 6 : les pages d'anciennes fiches sont construites par pageAncienneFiche (retirée ou renommée).
  const { pageAncienneFiche } = await import('../src/site.mjs');
  for (const cible of ['#agenda', 'soiree/x-2026-12-31/']) assert.match(pageAncienneFiche({ cible }), /http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'/);
});
