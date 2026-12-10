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

test('fluidité : jourCourts remet à zéro, mesure, puis écrit (plus un recalcul forcé par journée)', () => {
  const app = lire('site/app.js'), i = app.indexOf('const jourCourts = () =>'), f = app.indexOf('const completerAutres', i), corps = app.slice(i, f);
  const mesure = corps.indexOf('getComputedStyle'), ecrit = corps.indexOf("j.classList.add('jour-court')"), remise = corps.indexOf("j.classList.remove('jour-court')");
  assert.ok(remise > 0 && remise < mesure && mesure < ecrit, 'ordre : remise à zéro, mesures, écritures');
});
