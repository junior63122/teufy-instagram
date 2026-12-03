// 03/12/2026 : deux passages du robot ont tourné 110 min dans la préparation (appels sans délai maximal) et aucun post n'est
// sorti. Tout appel réseau de la vérification des affiches a un délai, et l'échéance du passage vaut pour toutes les IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('vérification des affiches : chaque fetch a un délai maximal', () => {
  const s = readFileSync(new URL('../studio/scripts/affiches.mjs', import.meta.url), 'utf8');
  const appels = s.split('await fetch(').slice(1).map((x) => x.slice(0, 400));
  assert.ok(appels.length >= 3);
  for (const a of appels) assert.match(a, /AbortSignal\.timeout/, `fetch sans délai : ${a.slice(0, 80)}`);
});

test('IA : l\'échéance du passage vaut pour tous les fournisseurs et la préparation a la sienne', () => {
  const llm = readFileSync(new URL('../src/llm.mjs', import.meta.url), 'utf8');
  for (const m of llm.matchAll(/await fetch\([^;]*method: 'POST'[^;]*/g)) if (!/tavily/.test(m[0])) assert.match(m[0], /resteIA\(\)|reste\)/, m[0].slice(0, 100));
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /etape === 'preparer'\) \(await import\('\.\/llm\.mjs'\)\)\.plafondGlobalIA/);
  assert.match(run, /affiches\.mjs'\), fe, dir\], \{[^}]*timeout:/);
});
