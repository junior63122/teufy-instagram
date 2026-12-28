// Contrôle du soir du 28/12/2026 : aucun post (bon plan petits prix sans 2 affiches officielles ; « 3 dates techno » refusé par le
// comité, avis simulés, pour des styles absents des fiches ; Groq épuisé en jetons dès 10 h 22 UTC, comité impossible à réunir).
import os from 'node:os';
import path from 'node:path';
import { writeFileSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetOk, compterRequeteGroq, etatBudget } from '../src/llm.mjs';
import { problemesSoiree } from '../src/coherence.mjs';
import { texteAutreSoiree } from '../src/filtre-agenda.mjs';

const L = { payant_autorise: true, secours_comite: true, max_appels_anthropic_mois: 2500, max_appels_groq_hors_publication_jour: 40, max_jetons_groq_hors_publication_jour: 150000 };
const avecBudget = (b, fn) => () => {
  const avant = { ...process.env };
  delete process.env.TEUFY_PUBLICATION; delete process.env.TEUFY_IA_MANUEL;
  const f = path.join(os.tmpdir(), `teufy-budget-2812-${process.pid}-${Math.random().toString(36).slice(2)}.json`);
  const j = new Date().toISOString().slice(0, 10);
  writeFileSync(f, JSON.stringify({ mois: j.slice(0, 7), jour: j, euros_jour: 0, euros_mois: 0, euros_ia: {}, total: { anthropic: 2501 }, aujourdhui: {}, ...b }));
  process.env.TEUFY_BUDGET_FICHIER = f;
  try { fn(f); } finally { process.env = avant; }
};

test('réserve Groq : les requêtes envoyées comptent, pas seulement les appels réussis', avecBudget({ aujourdhui: { groq: 12 }, requetes_jour: { groq: 40 } }, () => {
  assert.equal(budgetOk('groq', L), false);
  process.env.TEUFY_PUBLICATION = '1';
  assert.equal(budgetOk('groq', L), true); // le comité et le post gardent Groq
}));

test('réserve Groq : les jetons du jour comptent (200 000 par modèle et par jour chez Groq)', avecBudget({ aujourdhui: { groq: 10 }, requetes_jour: { groq: 10 }, jetons_jour: { groq: 150000 } }, () => {
  assert.equal(budgetOk('groq', L), false);
}));

test('réserve Groq : sous les deux seuils, Groq reste permis ; chaque requête est comptée avec ses jetons', avecBudget({ aujourdhui: { groq: 10 } }, (f) => {
  assert.equal(budgetOk('groq', L), true);
  compterRequeteGroq(6200); compterRequeteGroq(undefined);
  const b = JSON.parse(readFileSync(f, 'utf8'));
  assert.equal(b.requetes_jour.groq, 2); assert.equal(b.jetons_jour.groq, 6200);
  assert.equal(etatBudget().aujourdhui.groq, 10); // les appels réussis restent comptés à part
}));

test('liste techno : le style techno doit être sur la fiche (ou dans le nom), jamais tiré des étiquettes de la recherche web', () => {
  const now = new Date('2026-12-28T12:00:00Z');
  const web = { source: 'web', styles_web: true, start: '2026-12-31T20:00:00.000Z', venue: "L'Antre", city: 'Nice', tags: ['Techno', 'mental techno'], description: 'techno tribe et mentale' };
  assert.deepEqual(problemesSoiree({ ...web, name: "New Year's Eve: Skeno / K-Net Trakkass" }, { format: 'techno', now }), ['pas techno']);
  assert.deepEqual(problemesSoiree({ ...web, name: 'Platurne – New Year Techno Blast' }, { format: 'techno', now }), []);
  // fiche lue sur la billetterie (styles confirmés) : ses étiquettes comptent
  assert.deepEqual(problemesSoiree({ ...web, styles_web: false, name: 'Nuit au club' }, { format: 'techno', now }), []);
});

test('la ville n’est pas le nom d’une autre soirée du lieu (MÊME PAS CAP !, Calypso de Fréjus)', () => {
  const e = { name: 'MÊME PAS CAP !', start: '2027-01-01T21:00:00.000Z', venue: 'Calypso', city: 'Fréjus' };
  const autre = { name: 'Réveillon du Nouvel An 2027 – Calypso Frejus', start: '2026-12-31T21:00:00.000Z', venue: 'Calypso', city: 'Fréjus' };
  assert.equal(texteAutreSoiree(e, "Le 1er janvier 2027, le Calypso à Fréjus te propose une nuit de folie pour bien commencer l'année.", [e, autre]), '');
});
