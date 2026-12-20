// Veille du 20/12/2026 : le contrôle qualité échouait depuis le 19/12 sur un faux doublon (« New Year's Eve » à La Rascasse et au
// Monte-Carlo Bay : deux soirées, même titre affiché, lieux différents).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('contrôle des données : un doublon demande le même nom, le même jour ET le même lieu', () => {
  const src = readFileSync(new URL('../outils/controle-donnees.mjs', import.meta.url), 'utf8');
  const ligne = src.split('\n').find((l) => /const cle = `/.test(l) && /jp\.join/.test(l));
  assert.ok(ligne && /\$\{lieu\}/.test(ligne), ligne);
});

test('corrections automatiques : pas de soirée écartée à tort comme doublon de La Rascasse', () => {
  const c = JSON.parse(readFileSync(new URL('../contenus/corrections-auto.json', import.meta.url), 'utf8'));
  assert.ok(!c.soirees.some((x) => /la-rascasse/.test(x.raison || '') && /monte-carlo-bay/.test(x.page || '')));
});

test('historique : l’heure prévue réelle de chaque post est gardée (retards du comité justes)', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /function heurePrevueSlot\(s, d\)/);
  assert.match(run, /const choisi = heurePrevueSlot\(s, NOW\)/);
  assert.match(run, /heure_utc: pub\.heure_utc \?\? heurePrevueSlot\(slot, now\)/);
  assert.match(run, /publication: \{[^}]*heure_utc: p\.heure_utc/);
  const eq = readFileSync(new URL('../src/equipe-robot.mjs', import.meta.url), 'utf8');
  assert.match(eq, /h\.publication\?\.heure_utc \?\?/);
});
