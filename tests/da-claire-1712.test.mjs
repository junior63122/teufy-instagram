// 17/12/2026, directeur (capture de la grille) : « trop sombre et triste comme DA pour une app de soirée ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BANQUE_VRAIES, MISES_VRAIES, TROP_SOMBRES } from '../src/photos.mjs';

const tsx = readFileSync(new URL('../studio/src/da/Posts.tsx', import.meta.url), 'utf8');

test('carrousels de soirées : plus aucune couverture sur fond noir (crème, corail, affiche)', () => {
  for (const m of MISES_VRAIES) assert.ok(['cadre', 'bandeau', 'affiche', 'affiche-haut'].includes(m), m);
  assert.ok(MISES_VRAIES.includes('affiche'));
});

test('photos trop sombres retirées des couvertures', () => {
  assert.ok(TROP_SOMBRES.length > 0);
  for (const p of TROP_SOMBRES) assert.ok(!BANQUE_VRAIES.includes(p), p);
});

test('DA : bandeau sur aplat corail, affiche en héros, voiles allégés', () => {
  assert.match(tsx, /vif \? C\.corail : C\.nuit/);
  assert.match(tsx, /'affiche'/);
  assert.match(tsx, /blur\(50px\) saturate\(1\.6\)/);
  assert.doesNotMatch(tsx, /<Voile bas=\{0\.92\} haut=\{0\.5\} \/>/);
  assert.doesNotMatch(tsx, /assombrir=\{0\.58\}/);
  // un reel n'a pas d'affiche : il retombe sur « bas »
  assert.match(tsx, /miseDemandee === 'affiche' \|\| miseDemandee === 'affiche-haut' \? 'bas'/);
});

test('comité : la DA dit si la couverture fait triste ou trop sombre', () => {
  const eq = readFileSync(new URL('../src/equipe.mjs', import.meta.url), 'utf8');
  assert.match(eq, /triste, terne ou trop sombre/);
});

test('plus de photo avec alcool en couverture, « affiche » en tête de la rotation', async () => {
  const { BANQUE, AVEC_ALCOOL, MISES, choisirPhoto } = await import('../src/photos.mjs');
  for (const a of AVEC_ALCOOL) assert.ok(!BANQUE.some((b) => b === a || b.startsWith(`${a}-`)), a);
  assert.ok(!AVEC_ALCOOL.includes(choisirPhoto(['terrasse', 'rire'], [])));
  assert.equal(MISES[0], 'affiche');
});

test('critique de la nouvelle DA : mot mis en avant lisible et jamais coupé', () => {
  const charte = readFileSync(new URL('../studio/src/da/charte.tsx', import.meta.url), 'utf8');
  assert.match(charte, /accentFond \? \{color: accent, background: accentFond/);
  assert.match(charte, /replace\(\/ \/g, '\\u00a0'\)/);
  assert.match(tsx, /const accentFond = vif \|\| m === 'affiche' \|\| m === 'affiche-haut' \? C\.nuit : undefined;/);
  assert.match(tsx, /mixBlendMode: 'soft-light'/);
});

test('défauts restants corrigés : affiche plus petite, titre en haut ou en bas, bandeau sur photo claire, plus de « glisse »', async () => {
  assert.match(tsx, /const afficheHaut = m === 'affiche-haut';/);
  assert.match(tsx, /m === 'haut' \|\| afficheHaut/);
  assert.match(tsx, /width: 410, height: 512/);
  assert.doesNotMatch(tsx, />glisse →</);
  const { LUMINEUSES, BANQUE_VRAIES } = await import('../src/photos.mjs');
  assert.ok(BANQUE_VRAIES.filter((x) => LUMINEUSES.includes(x)).length >= 10);
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /entree\.mise === 'bandeau' && !LUMINEUSES\.includes\(couv\)/);
});

test('grille : plus de colonne ni de rangée d’une seule mise (gauche et dessus différents, tons alternés)', async () => {
  const { choisirMise, MISES, MISES_VRAIES, TON_MISE } = await import('../src/photos.mjs');
  for (const M of [MISES, MISES_VRAIES]) {
    let r = []; const seq = [];
    for (let i = 0; i < 30; i++) { const m = choisirMise(r, M); seq.push(m); r = [m, ...r]; }
    for (let i = 1; i < seq.length; i++) {
      assert.notEqual(seq[i], seq[i - 1], `gauche ${i}`);
      if (i >= 3) assert.notEqual(seq[i], seq[i - 3], `dessus ${i}`);
    }
    // aucune colonne figée : sur 4 rangées, chaque colonne voit au moins 2 mises
    for (let c = 0; c < 3; c++) assert.ok(new Set([0, 1, 2, 3].map((r2) => seq[r2 * 3 + c])).size >= 2, `colonne ${c} : ${seq.join(' ')}`);
    // jamais une rangée entièrement sombre
    for (let r2 = 0; r2 < 10; r2++) assert.ok(new Set(seq.slice(r2 * 3, r2 * 3 + 3).map((m) => TON_MISE[m])).size >= 2, `rangée ${r2}`);
  }
});
