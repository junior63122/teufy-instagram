// 10/12/2026 (directeur : « le site est ultra lent et pas fluide du tout »).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cssCritique } from '../src/css-critique.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const css = lire('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();

test('fluidité : aucun flou d\'arrière-plan (backdrop-filter) : 20 à 40 par page, recalculés au défilement sur téléphone', () => {
  assert.doesNotMatch(lire('site/style.css'), /backdrop-filter:\s*blur/);
  assert.doesNotMatch(lire('site/app.js'), /backdropFilter\s*=\s*['"`]blur/);
});

test('fluidité : « Ce soir » est dans la feuille critique des pages d\'agenda (saut de 0,44 sur /soirees-nice/ ordinateur)', () => {
  const J = JSON.parse(lire('site/css-critique.json'));
  const c = cssCritique(css, J.groupes.agenda);
  assert.match(c, /\.ce-soir\{[^}]*margin/);
  assert.match(c, /\.rangee\{[^}]*display:grid/);
});

test('fluidité : le grand cœur des fiches garde sa zone de clic à lui (sans flou, plus de cadre implicite pour son ::after)', () => {
  // 10/12/2026 : le flou d'arrière-plan servait de cadre à « .coeur::after{position:absolute;inset:-8px} » ; sans lui, la zone
  // du grand cœur (position:static) couvrait toute la fiche et bloquait le bouton « Partager ».
  const st = lire('site/style.css');
  assert.match(st, /\.coeur::after\{content:"";position:absolute;inset:-8px\}/);
  assert.match(st, /\.coeur\.grand\{position:relative;/);
  assert.doesNotMatch(st, /\.coeur\.grand\{position:static/);
});

test('fluidité : indentation entre balises réduite au retour à la ligne (le blanc entre deux éléments en ligne reste)', async () => {
  const { compacterBlancs } = await import('../src/site.mjs');
  assert.equal(compacterBlancs('<p>\n    <b>a</b>\n    <i>b</i>\n  </p>'), '<p>\n<b>a</b>\n<i>b</i>\n</p>');
  assert.equal(compacterBlancs('<b>a</b> <i>b</i>'), '<b>a</b> <i>b</i>', 'une espace simple ne bouge pas');
  assert.equal(compacterBlancs('<textarea name="m"></textarea>'), '<textarea name="m"></textarea>');
});

test('grille tassée : colonnes comptées sans les placements du plan précédent (CI 10/12 : carte écrasée dans une colonne en trop)', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const t = app.slice(app.indexOf('const tasser = (g) => {'), app.indexOf('const completerRangees = '));
  const compte = t.indexOf('gridTemplateColumns.split');
  const remettre = t.slice(t.indexOf('const remettre = '), t.indexOf('\n', t.indexOf('const remettre = ')));
  assert.match(remettre, /if \(c\.dataset\.plan\) \{ c\.style\.gridColumn = ''/, 'les colonnes du plan sont retirées');
  assert.match(remettre, /c\.style\.gridRow = ''/, 'les lignes du plan aussi (sinon colonnes implicites)');
  assert.ok(t.indexOf('if (g.dataset.tasse && !cachee) remettre();') > 0 && t.indexOf('if (g.dataset.tasse && !cachee) remettre();') < compte, 'remis à plat avant de compter les colonnes');
  assert.match(t, /if \(g\.dataset\.tasse && !cachee\) remettre\(\)/, 'une grille hors écran garde son plan (pas de cartes en vrac)');
});

test('grille tassée : une colonne plus courte n’a pas de trou en bas (contrôle du soir du 10/12 : soirée sans affiche à côté de deux affiches)', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const t = app.slice(app.indexOf('const tasser = (g) => {'), app.indexOf('const completerRangees = '));
  assert.match(t, /if \(plan\.large < 0\) \{ const f = Math\.max\(\.\.\.bas\); der\.forEach/);
  assert.match(t, /alignSelf: 'stretch'/);
});
