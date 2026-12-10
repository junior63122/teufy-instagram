// Directeur, 10/12/2026 : « N'invente jamais de données ! Si tu mets un style de musique, c'est que tu l'as vu sur la fiche de
// l'événement en question précisément, sinon tu ne le mets pas » ; « en 3 jours tu as mis 3 fois les mêmes soirées ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genresList, styleLabel, genresListBrut, stylesSurFiche } from '../src/genres.mjs';
import { dejaMontree, soireesMontrees } from '../src/repetition.mjs';

// Fiche telle que la recherche web l'avait écrite (étiquettes de tout le programme du mois de L'Antre).
const xmas = { source: 'web', styles_web: true, name: 'Xmas Party by Nightcore', start: '2026-12-26T20:00:00.000Z', url: 'https://www.instagram.com/p/DgYce0-EVTu/',
  tags: ['techno', 'hard rave', 'psytrance', 'dub', 'house', 'tribe'], description: 'Un before techno et house explosif', accroche: 'un before house' };

test('soirée de la recherche web : aucun style affiché s’il n’est pas dans son nom', () => {
  assert.equal(stylesSurFiche(xmas), false);
  assert.deepEqual(genresList(xmas), []);
  assert.equal(styleLabel(xmas), '');
  assert.ok(genresListBrut(xmas).length > 0); // le tri interne garde ses étiquettes
});

test('style écrit dans le nom de la soirée : affiché', () => {
  assert.deepEqual(genresList({ ...xmas, name: 'L’Antre – Progressive Psytrance – SHAÏ HULUD' }).length > 0, true);
});

test('billetterie lue directement, soirée saisie à la main, étiquettes confirmées : styles affichés', () => {
  assert.ok(genresList({ source: 'shotgun', name: 'Wado X L’Antre 2', tags: ['Acid Tekno', 'Acidcore'] }).length > 0);
  assert.ok(genresList({ ...xmas, manuel: true }).length > 0);
  assert.ok(genresList({ ...xmas, styles_web: false }).length > 0);
});

test('légende : ni style ni accroche inventés pour une soirée de la recherche web', async () => {
  const { captionIncontournables } = await import('../src/captions.mjs');
  assert.equal(typeof captionIncontournables, 'function');
  const src = (await import('node:fs')).readFileSync(new URL('../src/captions.mjs', import.meta.url), 'utf8');
  assert.match(src, /sansStyleNonVerifie\(String\(e\.accroche/);
  assert.match(src, /sansStyleNonVerifie\(star\.buzz_raison, star\) \?/);
});

test('une soirée déjà montrée dans un post des 10 derniers jours ne repasse pas (même avec un autre lien)', () => {
  const now = new Date('2026-12-07T12:00:00Z');
  const hist = [{ le: '2026-12-02T16:00:00Z', soirees: ['https://shotgun.live/events/wado-x-l-antre-2', 'Xmas Party by Nightcore|2026-12-26'] }];
  assert.equal(dejaMontree({ url: 'https://shotgun.live/events/wado-x-l-antre-2', name: 'Wado X L\'Antre 2', start: '2026-12-19T21:00:00Z' }, hist, now), true);
  assert.equal(dejaMontree({ ...xmas, url: 'https://autre.lien/xmas' }, hist, now), true);
  assert.equal(dejaMontree({ name: 'Autre soirée', start: '2026-12-19T21:00:00Z', url: 'https://x/y' }, hist, now), false);
  assert.equal(soireesMontrees(hist, new Date('2026-12-13T12:00:00Z')).size, 0); // 11 jours après : de nouveau possible
});

test('tous les posts de soirées passent par la règle anti-répétition', async () => {
  const { readFileSync } = await import('node:fs');
  assert.match(readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8'), /\.filter\(\(e\) => !dejaMontree\(e, hist, now\)\)/);
});

test('texte de la recherche web : les phrases qui annoncent un style absent du nom sont retirées, le reste est gardé', async () => {
  const { sansStyleNonVerifie } = await import('../src/genres.mjs');
  const rev = { source: 'web', styles_web: true, name: 'DJ Révoltek – Before Party' };
  assert.equal(sansStyleNonVerifie('Before party à L’Antre avec DJ RÉVOLTEK : techno directe et groove.', rev), '');
  assert.equal(sansStyleNonVerifie('Rendez-vous à L’Antre dès 21 h. Une nuit techno et trap.', rev), 'Rendez-vous à L’Antre dès 21 h.');
  const shai = { source: 'web', styles_web: true, name: 'L’Antre – Progressive Psytrance – SHAÏ HULUD' };
  assert.equal(sansStyleNonVerifie('Voyage psytrance progressive ce vendredi.', shai), 'Voyage psytrance progressive ce vendredi.');
  assert.equal(sansStyleNonVerifie('Une nuit techno.', { source: 'shotgun', name: 'X' }), 'Une nuit techno.');
});
