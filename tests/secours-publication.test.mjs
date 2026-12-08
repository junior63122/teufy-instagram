// 23/11/2026 : « Cannot access 'SECOURS' before initialization » : la liste des formats de secours était déclarée après la
// boucle principale de src/run.mjs ; le post du jour n'a pas pu partir en secours (17 h, 18 h, 19 h).
// 30/11/2026 : la liste vit dans src/secours.mjs (module importé par prepareSecours) ; deux secours le même soir ne sont
// plus du même genre (« 5 soirées à ne pas rater » puis « 4 soirées à ne pas rater » à une heure d'écart).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { SECOURS, secoursPossibles, genresDuJour } from '../src/secours.mjs';

test('formats de secours disponibles dès la boucle principale (pas de constante déclarée après son usage)', () => {
  const s = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const fn = s.indexOf('async function prepareSecours');
  assert.ok(fn > 0);
  const corps = s.slice(fn, s.indexOf('\n}\n', fn));
  assert.match(corps, /await import\('\.\/secours\.mjs'\)/, 'la liste est chargée dans la fonction');
  assert.ok(!/^const SECOURS\b/m.test(s), 'aucune constante SECOURS au niveau du module run.mjs');
  assert.ok(SECOURS.length >= 4);
});

// 27/11/2026 : jamais un format arrêté (spots promo, « Tague ton pote ») en secours.
test('secours : aucun format arrêté par le directeur', () => {
  assert.doesNotMatch(JSON.stringify(SECOURS), /spot-promo|tague-ton-pote|promo"/);
});

test('secours : jamais deux fois le même genre le même jour', () => {
  const reel = { type: 'reel', variante: 'tendance' };
  assert.deepEqual(secoursPossibles(reel)[0], { type: 'bonplan', variante: 'petits-prix' }, '01/12 : le format qui touche le plus en premier');
  assert.deepEqual(SECOURS.at(-1), { type: 'incontournables', variante: 'commercial' }, '08/12 : le plus faible en tout dernier recours (sans IA)');
  assert.doesNotMatch(JSON.stringify(SECOURS), /a-reserver/, '08/12 : « À réserver » retiré (161 à 261 comptes)');
  const ordre = secoursPossibles(reel, new Set(['bonplan']));
  assert.ok(ordre.every((x) => x.type !== 'bonplan'), 'bon plan déjà publié aujourd\'hui : pas un second');
  assert.deepEqual(ordre[0], { type: 'incontournables', variante: 'techno' });
  // Lecture des publications du jour sur le disque (dossier du créneau en cours ignoré, autres jours ignorés).
  const d = mkdtempSync(path.join(tmpdir(), 'secours-'));
  const ecrire = (id, p) => { mkdirSync(path.join(d, id)); writeFileSync(path.join(d, id, 'publication.json'), JSON.stringify(p)); };
  ecrire('libre', { type: 'incontournables', date: '2026-11-30' });
  ecrire('reel-tendance', { type: 'bonplan', date: '2026-11-30' });
  ecrire('vieux', { type: 'guide', date: '2026-11-29' });
  assert.deepEqual([...genresDuJour(d, '2026-11-30', 'reel-tendance')], ['incontournables']);
});

test('tous les chemins de secours passent par prepareSecours (aucun carrousel des soirées appelé en direct)', () => {
  const s = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(s, /prepare\(\{ type: 'incontournables', variante: 'commercial' \}/);
  assert.ok((s.match(/await prepareSecours\(j, id, err\)/g) || []).length >= 3, 'texte refusé, reel sans IA, autre panne');
});
