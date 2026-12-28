// Veille du 28/12/2026 : le 27/12, plafond du mois de Claude atteint (2 501 / 2 500) et Gemini sans crédit ; Groq, dernier
// recours du comité, était épuisé dès 9 h 11 UTC par les passages hors publication (veille, site, réunion de nuit) : comité
// « impossible à réunir », aucun post. Quand Claude ne peut plus relayer le comité, Groq est gardé pour les publications.
import os from 'node:os';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetOk, groqSeulPourLeComite } from '../src/llm.mjs';

const L = { payant_autorise: true, secours_comite: true, max_appels_anthropic_mois: 2500, max_appels_groq_hors_publication_jour: 40 };
const avecBudget = (total, aujourdhui, fn) => () => {
  const avant = { ...process.env };
  delete process.env.TEUFY_PUBLICATION; delete process.env.TEUFY_IA_MANUEL;
  const f = path.join(os.tmpdir(), `teufy-budget-groq-${process.pid}-${Math.random().toString(36).slice(2)}.json`);
  const j = new Date().toISOString().slice(0, 10);
  writeFileSync(f, JSON.stringify({ mois: j.slice(0, 7), jour: j, total, aujourdhui, euros_jour: 0, euros_mois: 0, euros_ia: {} }));
  process.env.TEUFY_BUDGET_FICHIER = f;
  try { fn(); } finally { process.env = avant; }
};

test('Claude au plafond du mois : hors publication, Groq s’arrête à 40 appels du jour ; la publication le garde', avecBudget({ anthropic: 2501, groq: 3900 }, { groq: 40 }, () => {
  assert.equal(groqSeulPourLeComite(L), true);
  assert.equal(budgetOk('groq', L), false); // veille, site, réunion : reportés
  process.env.TEUFY_PUBLICATION = '1';
  assert.equal(budgetOk('groq', L), true); // comité et création du post : toujours
}));

test('Claude au plafond : sous 40 appels du jour, Groq reste permis partout', avecBudget({ anthropic: 2501 }, { groq: 39 }, () => {
  assert.equal(budgetOk('groq', L), true);
}));

test('Claude disponible pour le comité : aucune réserve Groq (fonctionnement habituel)', avecBudget({ anthropic: 1200 }, { groq: 200 }, () => {
  assert.equal(groqSeulPourLeComite(L), false);
  assert.equal(budgetOk('groq', L), true);
}));
