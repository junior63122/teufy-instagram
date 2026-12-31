// Veille du 31/12/2026 : 177 appels Claude restaient sur 3 000 au matin du Nouvel An, après 257 pris par le comité le 30/12.
// La réserve Groq (passages hors publication limités à 40 appels) ne s'ouvrait qu'au plafond atteint : trop tard. Elle s'ouvre
// maintenant quand il reste moins de `reserve_groq_si_claude_restant_sous` appels Claude (300 par défaut).
import os from 'node:os';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetOk, groqSeulPourLeComite } from '../src/llm.mjs';

const L = { payant_autorise: true, secours_comite: true, max_appels_anthropic_mois: 3000, max_appels_groq_hors_publication_jour: 40 };
const avecBudget = (total, aujourdhui, fn) => () => {
  const avant = { ...process.env };
  delete process.env.TEUFY_PUBLICATION; delete process.env.TEUFY_IA_MANUEL;
  const f = path.join(os.tmpdir(), `teufy-budget-3112-${process.pid}-${Math.random().toString(36).slice(2)}.json`);
  const j = new Date().toISOString().slice(0, 10);
  writeFileSync(f, JSON.stringify({ mois: j.slice(0, 7), jour: j, total, aujourdhui, euros_jour: 0, euros_mois: 0, euros_ia: {} }));
  process.env.TEUFY_BUDGET_FICHIER = f;
  try { fn(); } finally { process.env = avant; }
};

test('Claude presque au plafond (2 823 / 3 000) : la réserve Groq du comité s’ouvre déjà', avecBudget({ anthropic: 2823 }, { groq: 40 }, () => {
  assert.equal(groqSeulPourLeComite(L), true);
  assert.equal(budgetOk('groq', L), false); // réunion, veille, site : reportés
  process.env.TEUFY_PUBLICATION = '1';
  assert.equal(budgetOk('groq', L), true); // comité et post : toujours
}));

test('Claude loin du plafond (2 600 / 3 000) : pas de réserve', avecBudget({ anthropic: 2600 }, { groq: 200 }, () => {
  assert.equal(groqSeulPourLeComite(L), false);
  assert.equal(budgetOk('groq', L), true);
}));

test('seuil réglable : 0 = ancien fonctionnement (réserve au plafond seulement)', avecBudget({ anthropic: 2823 }, { groq: 40 }, () => {
  assert.equal(groqSeulPourLeComite({ ...L, reserve_groq_si_claude_restant_sous: 0 }), false);
}));

// Comité marketing (personnages simulés), question « menu-telephone-rubriques » tranchée le 30/12 : groupe « Styles » dans le
// menu du téléphone, Techno en tête, dans toutes les langues.
test('menu du téléphone : groupe « Styles » (Techno en tête), juste après « Sortir »', async () => {
  const { menuCourt } = await import('../src/site.mjs');
  const { TXT, LANGUES } = await import('../src/site-langues.mjs');
  for (const lang of LANGUES) {
    const m = menuCourt({ t: TXT[lang], lang, SA: null });
    const i = m.findIndex((g) => g[0] === 'styles');
    assert.equal(i, 1, lang);
    assert.deepEqual(m[i][2].map((x) => x[0]), ['soirees-techno/', 'soirees-house/', 'soirees-afro/', 'soirees-shatta/', 'soirees-latino/', 'soirees-rap/'], lang);
    assert.ok(m.every((g) => g[2].length), `aucun groupe vide (${lang})`);
  }
});
