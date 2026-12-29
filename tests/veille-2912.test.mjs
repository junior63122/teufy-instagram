// Veille du 29/12/2026 : le 28/12 au soir, le journal du robot disait « plafond du jour atteint pour anthropic, appel évité »
// à chaque appel du comité, alors que l'appel partait en exception pour publier (plafond du jour seul) : diagnostic faussé.
import os from 'node:os';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetOk } from '../src/llm.mjs';

const L = { payant_autorise: true, secours_comite: true, max_appels_anthropic_jour: 30, max_appels_anthropic_mois: 3000 };
const avec = (aujourdhui, total, pub, fn) => () => {
  const avant = { ...process.env }, err = console.error, dits = [];
  delete process.env.TEUFY_IA_MANUEL; if (pub) process.env.TEUFY_PUBLICATION = '1'; else delete process.env.TEUFY_PUBLICATION;
  const f = path.join(os.tmpdir(), `teufy-budget-2912-${process.pid}-${Math.random().toString(36).slice(2)}.json`);
  const j = new Date().toISOString().slice(0, 10);
  writeFileSync(f, JSON.stringify({ mois: j.slice(0, 7), jour: j, total, aujourdhui, euros_jour: 0, euros_mois: 0, euros_ia: {} }));
  process.env.TEUFY_BUDGET_FICHIER = f; console.error = (m) => dits.push(String(m));
  try { fn(dits); } finally { console.error = err; process.env = avant; }
};

test('plafond du jour de Claude, publication : appel permis et aucun « appel évité » dans le journal', avec({ anthropic: 31 }, { anthropic: 2600 }, true, (dits) => {
  assert.equal(budgetOk('anthropic', L), true);
  assert.ok(!dits.some((m) => m.includes('appel évité')), dits.join(' | '));
}));

test('plafond du jour de Claude, hors publication : appel refusé et « appel évité » écrit', avec({ anthropic: 31 }, { anthropic: 2600 }, false, (dits) => {
  assert.equal(budgetOk('anthropic', L), false);
  assert.ok(dits.some((m) => m.includes('appel évité')));
}));

test('plafond du mois de Claude, même en publication : refusé et écrit', avec({ anthropic: 1 }, { anthropic: 3000 }, true, (dits) => {
  assert.equal(budgetOk('anthropic', L), false);
  assert.ok(dits.some((m) => m.includes('plafond du mois')));
}));
