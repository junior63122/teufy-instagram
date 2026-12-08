// 08/12/2026 : guide « Où manger à Saint-Tropez après la boîte » publié le 7/12 avec Gaïo et L'Opéra, fermés l'hiver.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { horsSaison, heureCle, adressesGuide, choisirGuide } from '../src/guide.mjs';

const hiver = new Date('2026-12-08T12:00:00Z'), ete = new Date('2026-07-08T12:00:00Z');

test('saisons : stations et adresses saisonnières écartées hors saison', () => {
  assert.equal(horsSaison({ nom: 'GAÏO', ville: 'Saint-Tropez' }, hiver), true);
  assert.equal(horsSaison({ nom: 'L’Opéra', ville: 'Saint-Tropez' }, hiver), true);
  assert.equal(horsSaison({ nom: 'Castel', ville: 'Nice' }, hiver), true);
  assert.equal(horsSaison({ nom: 'Bosphore Kebab', ville: 'Cannes' }, hiver), false);
  assert.equal(horsSaison({ nom: 'L’Opéra', ville: 'Saint-Tropez' }, ete), false);
});

test('guide de décembre : jamais Saint-Tropez, Ramatuelle ni Juan-les-Pins', () => {
  const A = adressesGuide({ now: hiver });
  for (const v of ['Saint-Tropez', 'Ramatuelle', 'Juan-les-Pins']) { assert.ok(!A.manger[v]?.length, v); assert.ok(!A.after[v]?.length, v); }
  assert.ok(!['Saint-Tropez', 'Ramatuelle', 'Juan-les-Pins'].includes(choisirGuide({ now: hiver })?.ville));
});

test('fiche du guide : grand chiffre = heure qui compte', () => {
  assert.equal(heureCle('lun–sam 17h30–3h', 'Pizzeria'), '3h');
  assert.equal(heureCle('lun–dim 12h–2h30', 'Kebab'), '2h30');
  assert.equal(heureCle('mar–sam 4h–19h · dim 4h–14h30', 'Boulangerie'), '4h');
});

test('guide en vraies photos ou en fiches, jamais de photo IA de décor par adresse', () => {
  const src = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const bloc = src.slice(src.indexOf("slot.type === 'guide'"), src.indexOf("} else if (slot.type === 'debat'"));
  assert.match(bloc, /fond: 'creme', grand: heureCle/);
  assert.match(bloc, /decors\/vraies\//);
});

test('test des 15 000 personnes : pas de guide sans vraie photo du lieu ni type de cuisine, plus de guide le dimanche', () => {
  const src = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(src, /Guide refusé \(pas de vraie photo du lieu ou pas de type de cuisine\)/);
  const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  assert.ok(!config.calendrier.some((x) => x.type === 'guide'));
});
