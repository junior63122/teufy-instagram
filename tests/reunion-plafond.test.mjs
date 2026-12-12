// 12/12/2026 : réunion extraordinaire coupée à 12 min à chaque passage horaire, jamais marquée tenue (relancée toutes les heures).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('réunion de l\'équipe : plafond IA posé avant la réunion, sous la limite de l\'étape du robot', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const bloc = run.slice(run.indexOf("if (cible === 'equipe')"), run.indexOf("if (cible === 'planning')"));
  const iPlafond = bloc.indexOf('plafondGlobalIA(Date.now() + (Number(process.env.REUNION_BUDGET_MIN) || 9) * 60e3)');
  assert.ok(iPlafond > 0, 'plafond IA de la réunion absent');
  assert.ok(iPlafond < bloc.indexOf('reunionHebdo({'), 'plafond posé après la réunion');
  assert.ok(bloc.lastIndexOf('marquerConvocationTenue(') > bloc.indexOf('reunionHebdo({'));
  const wf = readFileSync(new URL('../.github/workflows/teufy-instagram.yml', import.meta.url), 'utf8');
  const etape = wf.slice(wf.indexOf("Réunion de l'équipe marketing (lundi)")).slice(0, 1500);
  const limite = Number(etape.match(/timeout-minutes: (\d+)/)[1]);
  assert.ok(9 + 2 <= limite, `plafond de 9 min + 2 min d'écriture et d'envoi > limite de l'étape (${limite} min)`);
});
