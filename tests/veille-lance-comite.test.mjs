// 16/12/2026 : le robot de veille doit lancer le robot Instagram de 9 h à 14 h UTC même quand le déclencheur externe
// le lance sans la case « horaire » (aucun passage Instagram le matin du 16/12, comité jamais réuni).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('la veille lance le robot Instagram sur un lancement du déclencheur externe sans case « horaire »', () => {
  const wf = readFileSync(new URL('../.github/workflows/teufy-veille.yml', import.meta.url), 'utf8');
  const i = wf.indexOf('- name: Robot Instagram de 9 h à 14 h UTC');
  assert.ok(i > 0);
  const etape = wf.slice(i, wf.indexOf('- name:', i + 10));
  const cond = etape.match(/\n\s+if: (.+)\n/)[1];
  assert.match(cond, /github\.event_name == 'workflow_dispatch' && !inputs\.forcer && !inputs\.exception_ia/);
  assert.doesNotMatch(cond, /inputs\.publier/); // le déclencheur externe coche « publier » (16/12/2026)
  assert.match(etape, /gh workflow run teufy-instagram\.yml/);
});
