// Planning cohérent (18/11/2026, directeur : « réarrange le planning pour le rendre plus cohérent sans enlever de contenu »).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { choixLibre } from '../src/coherence.mjs';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const famille = (c) => (c.type === 'guide' || (c.type === 'reel' && ['viral', 'guide'].includes(c.variante)) ? 'guide' : c.type === 'bonplan' ? 'bonplan' : c.type);

// 20/11/2026 : planning confié à Claude (directeur : « à toi de gérer le planning ; minimum 1 réel de promotion par semaine ;
// les soirées tekno fonctionnent »). Règles qui restent : au moins 4 posts et 3 reels, 1 promo minimum, la techno chaque semaine.
test('planning : 3 posts forts par semaine, aucun reel de remplissage, techno chaque jeudi (refonte du 08/12/2026)', () => {
  const R = config.calendrier_reels;
  assert.equal(R.length, 0, 'reels de remplissage retirés (08/12/2026)');
  assert.ok(!R.some((r) => r.variante === 'promo'), 'réels promo arrêtés (directeur, 25/11/2026)');
  assert.ok(config.calendrier.filter((c) => c.jour === 3).every((c) => c.type === 'bonplan' && c.variante === 'petits-prix'), 'mercredi : petits prix');
  assert.ok(new Set(config.calendrier.map((c) => c.jour)).size >= 3); // 08/12/2026 : guide du dimanche retiré
  assert.ok(!config.calendrier.some((c) => c.type === 'guide'), 'guide retiré tant que les adresses n\'ont ni photo ni type de cuisine');
  for (let rang = 1; rang <= 5; rang++) assert.match(config.calendrier.find((c) => c.jour === 4 && c.rang === rang)?.variante || '', /^(tekno|techno)$/, `jeudi rang ${rang}`);
  assert.ok(!R.some((r) => r.variante === 'grand-debat'), 'Grand Débat retiré (0 like)');
});

const J = (s) => new Date(`${s}T12:00:00Z`);
const jourDe = (d) => d.toISOString().slice(0, 10);
test('post libre : pas de guide le jour du reel guide', () => {
  const slots = (d) => (jourDe(d) === '2026-11-26' ? [{ type: 'libre' }, { type: 'reel', variante: 'viral' }] : []);
  assert.deepEqual(choixLibre({ now: J('2026-11-26'), slots, jourDe }), ['petits-prix']);
});
test('post libre : pas de bon plan la veille du bon plan', () => {
  const slots = (d) => (jourDe(d) === '2026-11-24' ? [{ type: 'bonplan', variante: 'petits-prix' }] : [{ type: 'libre' }]);
  assert.deepEqual(choixLibre({ now: J('2026-11-23'), slots, jourDe }), ['weekend']); // 24/12/2026 : décision du comité « libre-trois-bons-plans » (liste datée des soirées)
});
test('post libre : pas de guide le lendemain d\'un guide publié', () => {
  const slots = () => [];
  assert.deepEqual(choixLibre({ now: J('2026-11-23'), historique: [{ id: 'guide', date: '2026-11-22' }], slots, jourDe }), ['petits-prix']);
});
test('post libre : si tout est pris, il reste un choix', () => {
  const slots = () => [{ type: 'guide' }, { type: 'bonplan' }];
  assert.deepEqual(choixLibre({ now: J('2026-11-23'), slots, jourDe }), ['weekend']); // 24/12/2026 : liste datée, jamais un 2e bon plan
});

import { serieEnEchec } from '../src/reactif.mjs';
const R = (variante, note, j) => ({ source: 'bot', type: 'reel', variante, note, publie_le: `2026-11-${String(j).padStart(2, '0')}T18:00:00Z` });
test('Grand Débat : remplacé seulement après 3 épisodes mesurés et nettement sous les autres reels', () => {
  const now = new Date('2026-11-23T12:00:00Z');
  const base = [R('flash', 14, 9), R('tendance', 41, 13), R('promo', 30, 18)];
  assert.equal(serieEnEchec([...base, R('grand-debat', 3, 14), R('grand-debat', 19, 16)], 'grand-debat', { now }), null, '2 épisodes : trop tôt');
  assert.ok(serieEnEchec([...base, R('grand-debat', 3, 14), R('grand-debat', 19, 16), R('grand-debat', 10, 21)], 'grand-debat', { now }));
  assert.equal(serieEnEchec([...base, R('grand-debat', 30, 14), R('grand-debat', 25, 16), R('grand-debat', 28, 21)], 'grand-debat', { now }), null, 'il marche : on garde');
});


// 08/12/2026 (refonte demandée par le directeur) : plus de format faible dans le calendrier des posts.
test('refonte 08/12 : plus de « À réserver », Nouvel An le vendredi, lundi et mardi sans post', async () => {
  const { readFileSync } = await import('node:fs');
  const c = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  assert.ok(!c.calendrier.some((s) => s.variante === 'a-reserver'), '« À réserver » retiré (161 à 261 comptes)');
  assert.ok(c.calendrier.filter((s) => s.jour === 5).every((s) => s.type === 'incontournables' && s.variante === 'commercial'), 'vendredi : liste à thème (Nouvel An en décembre)');
  assert.ok(!c.calendrier.some((s) => [1, 2].includes(s.jour)), 'lundi et mardi : stories seulement');
  assert.ok(c.calendrier.filter((s) => s.jour === 3).every((s) => s.variante === 'petits-prix'));
});

// 08/12/2026 : test des vraies photos sur les carrousels (pas d'étiquette IA) ; aucune photo d'alcool dans la banque.
test('vraies photos : banque présente, crédits CC0, publication sans étiquette IA', async () => {
  const { BANQUE_VRAIES, MISES_VRAIES } = await import('../src/photos.mjs');
  const { readFileSync } = await import('node:fs');
  const cr = JSON.parse(readFileSync(new URL('../studio/public/decors/vraies/CREDITS.json', import.meta.url), 'utf8'));
  assert.ok(BANQUE_VRAIES.length >= 20);
  for (const b of BANQUE_VRAIES) assert.equal(cr[b]?.licence, 'CC0', `${b} : crédit CC0`);
  assert.deepEqual(MISES_VRAIES, ['cadre', 'bandeau', 'affiche', 'affiche-haut'], 'photos paysage : mises encadrées (nettes) ou affiche en héros (17/12/2026)');
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /VRAIE_COUV && pub\.ia == null \? \{ ia: false \}/);
});
