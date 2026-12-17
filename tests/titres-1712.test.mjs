import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { titreFrais, dejaVu, titresRecents, nomDiapo } from '../src/titres.mjs';
import { nomVignette } from '../src/site.mjs';
import { versVraies, choisirMise, MISES, MISES_VRAIES } from '../src/photos.mjs';

const h = (titre) => ({ titre, photo: 'x' });

test('un titre des 9 dernières cases ne revient pas (relevé de la grille du 17/12/2026)', () => {
  const hist = [h('La techno en décembre'), h('Les afters à Nice'), h('Les soirées du Nouvel An sur la Côte')];
  assert.equal(titreFrais(['La techno en [décembre]', 'Les dates techno de [décembre]'], hist), 'Les dates techno de [décembre]');
  assert.equal(titreFrais(['Les soirées du [Nouvel An]', 'Ton [31 décembre] sur la Côte'], hist), 'Ton [31 décembre] sur la Côte');
  assert.ok(dejaVu('Les soirées du Nouvel An', titresRecents(hist)));
});

test('au-delà de 9 cases, le titre peut revenir ; si tout est pris, le premier part quand même', () => {
  const hist = [h('Sortir à moins de 10 €'), ...Array.from({ length: 9 }, (_, i) => h(`Autre ${i}`))];
  assert.equal(titreFrais(['Sortir à moins de [10 €]'], hist), 'Sortir à moins de [10 €]');
  assert.equal(titreFrais(['Autre [3]', 'Autre 4'], hist), 'Autre [3]');
});

test('les titres hors grille ne comptent pas', () => {
  assert.equal(titreFrais(['Où sortir [cette semaine]'], [{ titre: 'Où sortir cette semaine', hors_grille: true, photo: 'x' }]), 'Où sortir [cette semaine]');
});

test('noms des soirées sur les diapos : casse lisible, lieu retiré, longueur tenue', () => {
  assert.equal(nomDiapo({ name: 'BAL DES FOUS DE NOËL - FRIGO 16', venue: 'Frigo 16' }, nomVignette), 'Bal des Fous de Noël');
  assert.equal(nomDiapo({ name: 'soirée afro' }, nomVignette), 'Soirée afro');
  const long = nomDiapo({ name: 'La Grande Nuit Électronique de Fin d’Année · Avec Plein de DJ Invités Surprise' }, nomVignette);
  assert.ok(long.length <= 42, long);
});

test('toutes les couvertures prennent une vraie photo (thèmes IA traduits)', () => {
  assert.deepEqual(versVraies(['lasers', 'dj', 'foule']), ['techno', 'foule']);
  assert.deepEqual(versVraies(['terrasse', 'rire']), ['potes']);
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.equal((run.match(/`decors\/da\/\$\{photoCouv\(/g) || []).length, 1, 'seul le repli de cheminCouv garde la banque IA');
});

test('grille : jamais la même mise deux rangées au-dessus dans la même colonne', () => {
  const r = [];
  for (let i = 0; i < 60; i++) r.unshift(choisirMise(r, i % 3 === 1 ? MISES : MISES_VRAIES));
  const g = [...r].reverse();
  for (let i = 6; i < g.length; i++) assert.notEqual(g[i], g[i - 6], `case ${i}`);
});
