// 10/12/2026 : le carrousel Nouvel An du 09/12 est parti sur Instagram avec deux slides du carrousel du 02/12 (Wado X L'Antre 2,
// Xmas Party by Nightcore) : même nom de fichier, ancienne image encore servie par le cache, et le robot ne vérifiait que « l'adresse
// répond ». Ces tests auraient détecté le problème.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { adresseVersionnee, servieIdentique, LOCAUX } from '../src/medias-en-ligne.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'medias-'));
const local = path.join(dir, 'carrousel-05.jpg');
writeFileSync(local, 'nouvelle slide Nouvel An');
const reponse = (corps, ok = true) => async () => ({ ok, arrayBuffer: async () => new TextEncoder().encode(corps).buffer });

test('une ancienne image encore en cache sous le même nom n’est jamais prise pour la nouvelle', async () => {
  assert.equal(await servieIdentique('https://x/media/bonplan-petits-prix/carrousel-05.jpg', local, reponse('ancienne slide Xmas Party du 02/12')), false);
  assert.equal(await servieIdentique('https://x/media/bonplan-petits-prix/carrousel-05.jpg', local, reponse('nouvelle slide Nouvel An')), true);
  assert.equal(await servieIdentique('https://x/a.jpg', local, reponse('', false)), false);
});

test('chaque contenu a sa propre adresse (deux versions du même fichier ne partagent jamais une adresse)', () => {
  const a1 = adresseVersionnee('https://x/media/p/carrousel-05.jpg', local);
  writeFileSync(local, 'autre contenu');
  const a2 = adresseVersionnee('https://x/media/p/carrousel-05.jpg', local);
  assert.match(a1, /\?v=[0-9a-f]{12}$/);
  assert.notEqual(a1, a2);
  assert.equal(LOCAUX.get(a2), local);
});

test('la publication et les stories passent par l’adresse versionnée et la vérification du contenu', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /const url = \(name\) => adresseVersionnee\(/);
  assert.match(run, /const url = \(n\) => adresseVersionnee\(/);
  assert.match(run, /servieIdentique\(u, LOCAUX\.get\(u\)\)/);
  assert.doesNotMatch(run, /method: 'HEAD'/);
});

// Relecture après publication (10/12/2026) : chaque image en ligne est comparée à celle préparée.
test('relecture : une slide d’un autre post (Wado du 02/12) est repérée, une recompression Instagram passe', async (t) => {
  const { spawnSync } = await import('node:child_process');
  if (spawnSync('ffmpeg', ['-version']).status !== 0) return t.skip('ffmpeg absent');
  const { ecartImage, SEUIL_ECART, verifierMedia } = await import('../src/instagram.mjs');
  const F = (n) => new URL(`./fixtures/medias-controle/${n}`, import.meta.url).pathname;
  const lire = async (u) => readFileSync(F(u));
  assert.ok((await ecartImage(F('preparee.jpg'), 'en-ligne-recompressee.jpg', lire)) < SEUIL_ECART);
  assert.ok((await ecartImage(F('preparee.jpg'), 'en-ligne-ancienne-wado.jpg', lire)) > SEUIL_ECART);
  assert.equal(await ecartImage(F('preparee.jpg'), '', lire), null);
  assert.equal(typeof verifierMedia, 'function');
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /fichiers: p\.video \? undefined : p\.images\.map/);
  assert.match(run, /!imagesFausses\) \{/);
});
