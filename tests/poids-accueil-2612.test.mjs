import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { finsProches } from '../src/site.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');

test('26/12 : data-fins en écarts de minutes (accueil sous son budget), fins triées et décomptées comme avant', () => {
  const now = Date.parse('2026-12-26T10:00:00Z');
  const l = [{ debut: '2026-12-26T21:00:00Z' }, { debut: '2026-12-26T19:00:00Z' }, { debut: '2026-12-26T19:00:00Z' }];
  const f = finsProches(l, now).split(',').map(Number);
  assert.deepEqual(f.slice(1), [0, 120], 'écarts : même fin, puis 2 h plus tard');
  let p = 0; const abs = f.map((x) => (p += x));
  assert.deepEqual(abs, [Date.parse('2026-12-27T01:00:00Z') / 6e4, Date.parse('2026-12-27T01:00:00Z') / 6e4, Date.parse('2026-12-27T03:00:00Z') / 6e4]);
  assert.ok(f.join(',').length < abs.join(',').length);
});

test('26/12 : pastille « Ce soir » en minutes (data-notif entre apostrophes), même calcul côté page', () => {
  assert.match(site, /data-notif='\$\{JSON\.stringify\(NOTIF\)\.replace\(\/&\/g, '&amp;'\)\.replace\(\/'\/g, '&#39;'\)/);
  assert.match(site, /\[Math\.round\(Date\.parse\(x\.debut\) \/ 6e4\), Math\.round\(finAffichage\(x\) \/ 6e4\)\]/);
  assert.match(app, /S\.filter\(\(t\) => maintenant < \(t\[1\] \?\? t \+ DUREE \/ 6e4\) \* 6e4\)/);
  // Même résultat que l'ancien calcul en millisecondes.
  const DUREE = 6 * 3600e3, m = 6e4, maintenant = Date.parse('2026-12-26T23:00:00Z');
  const S = [Date.parse('2026-12-26T19:00:00Z') / m, [Date.parse('2026-12-26T20:00:00Z') / m, Date.parse('2026-12-26T22:00:00Z') / m], Date.parse('2026-12-26T21:00:00Z') / m];
  assert.equal(S.filter((t) => maintenant < (t[1] ?? t + DUREE / 6e4) * 6e4).length, 2);
});
