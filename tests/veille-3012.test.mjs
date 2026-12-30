// 30/12/2026 (veille quotidienne) : le 29/12, la vigie écrivait « Réunion extraordinaire convoquée » alors que convoquer() n'avait
// rien convoqué (la vigie en avait déjà tenu une le 28/12, moins de 3 jours avant). Le journal dit maintenant ce qui s'est passé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { alerteSansPublication } from '../src/equipe-robot.mjs';

const effectif = () => ({ membres: [
  { id: 'a', nom: 'A', pole: 'direction', poste: 'Direction marketing', statut: 'actif', score: 50 },
  { id: 'b', nom: 'B', pole: 'direction', poste: 'Rédaction en chef', statut: 'actif', score: 50 },
] });
function racineTest() {
  const racine = mkdtempSync(path.join(os.tmpdir(), 'vigie-3012-'));
  writeFileSync(path.join(racine, 'historique.json'), JSON.stringify([{ le: '2026-12-26T18:11:00Z' }]));
  mkdirSync(path.join(racine, 'equipe'));
  return racine;
}

test('vigie : aucune convocation faite = le journal ne dit pas « réunion convoquée »', () => {
  const racine = racineTest(), dossier = path.join(racine, 'equipe');
  const l = alerteSansPublication({ config: {}, racine, dossier, now: new Date('2026-12-29T09:00:00Z'), effectif: effectif(), convoquerFn: () => null });
  const t = l.join('\n');
  assert.doesNotMatch(t, /Réunion extraordinaire convoquée/);
  assert.match(t, /Pas de nouvelle réunion extraordinaire/);
  assert.match(readFileSync(path.join(dossier, 'journal.md'), 'utf8'), /Pas de nouvelle réunion extraordinaire/);
});

test('vigie : convocation faite = « réunion convoquée »', () => {
  const racine = racineTest(), dossier = path.join(racine, 'equipe');
  const l = alerteSansPublication({ config: {}, racine, dossier, now: new Date('2026-12-29T09:00:00Z'), effectif: effectif(), convoquerFn: (c) => c });
  assert.match(l.join('\n'), /Réunion extraordinaire convoquée/);
});

// 30/12/2026 : partie fixe de l'accueil au-dessus de son budget (115 370 o pour 113 864) pendant la semaine du Nouvel An.
import { finsProches, placePasCeSoir, SCRIPT_PCS, FINS_FENETRE_H } from '../src/site.mjs';
test('accueil : data-fins sans les écarts nuls, fenêtre de 30 h, même décompte côté page', () => {
  const now = Date.parse('2026-12-30T10:00:00Z');
  const l = [{ debut: '2026-12-30T21:00:00Z' }, { debut: '2026-12-30T21:00:00Z' }, { debut: '2026-12-30T22:00:00Z' }, { debut: '2027-01-01T21:00:00Z' }];
  const f = finsProches(l, now);
  assert.equal(FINS_FENETRE_H, 30);
  assert.equal(f.split(',').length, 3, 'la soirée du 1er janvier (fin au-delà de 30 h) n\'y est pas');
  assert.match(f, /^\d+,,60$/);
  const finies = (t) => { let p = 0; return f.split(',').filter((x) => (p += +x) * 6e4 <= t).length; }; // calcul de site/app.js
  assert.equal(finies(Date.parse('2026-12-31T03:00:00Z')), 2);
  assert.equal(finies(Date.parse('2026-12-31T04:00:00Z')), 3);
});
test('accueil : data-soirs de la veille au surlendemain, débuts en minutes, lus par le script', () => {
  const now = new Date('2026-12-30T10:00:00Z');
  const S = (jour, debut) => ({ jour, debut, heureInconnue: false, genres: ['techno'], lieu: 'Club', ville: 'Nice', titre: 'Soirée' });
  const p = placePasCeSoir([S('2026-12-30', '2026-12-30T21:00:00Z'), S('2027-01-05', '2027-01-05T21:00:00Z')], now);
  assert.match(p, new RegExp(`data-soirs="2026-12-30@${Date.parse('2026-12-30T21:00:00Z') / 6e4}"`));
  const essai = (soirs, n) => { const el = { className: 'pcs-place', getAttribute: () => soirs }; const D = Date; globalThis.document = { getElementById: () => el };
    const n0 = D.now; D.now = () => n; try { new Function(SCRIPT_PCS)(); } finally { D.now = n0; delete globalThis.document; } return el.className; };
  assert.equal(essai(`2026-12-30@${Date.parse('2026-12-30T21:00:00Z') / 6e4}`, Date.parse('2026-12-30T22:00:00Z')), 'pcs-place');
  assert.equal(essai(`2026-12-30@${Date.parse('2026-12-30T21:00:00Z') / 6e4}`, Date.parse('2026-12-31T04:00:00Z')), 'pcs-place pcs-reserve');
});

import { createRequire } from 'node:module';
test('budget de l\'accueil : listes par soirée (data-fins, data-soirs) comptées à part, avec leur plafond', () => {
  const { poidsAccueil, BUDGET_ACCUEIL } = createRequire(import.meta.url)('../outils/tester-site.cjs');
  const a = poidsAccueil(`<html>${'f'.repeat(100)}<small class="nb-nav" data-fins="29977890,90,,239">3</small><div data-soirs='[["2026-12-30",[1260,1440]]]'></div></html>`);
  assert.equal(a.listes, Buffer.byteLength(` data-fins="29977890,90,,239"`) + Buffer.byteLength(` data-soirs='[["2026-12-30",[1260,1440]]]'`));
  assert.equal(a.fixe, a.total - a.listes);
  assert.equal(BUDGET_ACCUEIL.fixe, 113864, 'budget de la partie fixe jamais relevé');
  assert.ok(BUDGET_ACCUEIL.listes <= 4000);
});
