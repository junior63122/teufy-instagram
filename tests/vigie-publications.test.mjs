// 15/12/2026 (directeur : « ils n'ont pas vu que t'avais pas de publications ? et les managers alors ?? ») : vigie sans IA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { vigiePublications, alerteSansPublication, MANAGERS_PUBLICATION } from '../src/equipe-robot.mjs';

const NOW = new Date('2026-12-15T20:00:00Z');
function dossierTest(historique) {
  const racine = mkdtempSync(path.join(os.tmpdir(), 'vigie-'));
  writeFileSync(path.join(racine, 'historique.json'), JSON.stringify(historique));
  mkdirSync(path.join(racine, 'equipe'));
  return racine;
}
const effectif = () => ({ membres: [
  { id: 'a', nom: 'A', pole: 'direction', poste: 'Direction marketing', statut: 'actif', score: 50 },
  { id: 'b', nom: 'B', pole: 'direction', poste: 'Rédaction en chef', statut: 'actif', score: 50 },
  { id: 'c', nom: 'C', pole: 'digital', poste: 'Chef de pôle experts digitaux', statut: 'actif', score: 50 },
  { id: 'd', nom: 'D', pole: 'digital', poste: 'Community manager', statut: 'actif', score: 50 },
  { id: 'e', nom: 'E', pole: 'direction', poste: 'Direction artistique', statut: 'actif', score: 50 },
] });

test('vigie : jours sans post comptés, posts retirés par le directeur exclus', () => {
  const racine = dossierTest([{ le: '2026-12-11T19:14:00Z' }, { le: '2026-12-13T17:00:00Z', supprime: { par: 'directeur' } }]);
  const v = vigiePublications({ racine, now: NOW });
  assert.equal(v.jours_sans_post_d_affilee, 3); // 12, 13, 14
  assert.equal(v.publie_aujourdhui, false);
  assert.ok(v.jours_vides_7j.includes('2026-12-13'));
});

test('vigie : alerte, avertissement aux managers seulement, réunion convoquée, une fois par jour', () => {
  const racine = dossierTest([{ le: '2026-12-11T19:14:00Z' }]);
  const dossier = path.join(racine, 'equipe'), e = effectif(), convocs = [];
  const args = { config: { reglages: { chaque_jour: true } }, racine, dossier, now: NOW, effectif: e, convoquerFn: (c) => convocs.push(c) };
  const l = alerteSansPublication(args);
  assert.ok(l && l.join('\n').includes('3 jour(s)'));
  assert.deepEqual(MANAGERS_PUBLICATION(effectif()).map((m) => m.id), ['a', 'b', 'c']);
  assert.deepEqual(e.membres.filter((m) => m.statut === 'avertissement').map((m) => m.id), ['a', 'b', 'c']);
  assert.equal(e.membres.find((m) => m.id === 'a').score, 45);
  assert.equal(convocs.length, 1);
  assert.match(readFileSync(path.join(dossier, 'journal.md'), 'utf8'), /Vigie des publications/);
  assert.equal(alerteSansPublication(args), null); // pas deux fois le même jour
});

test('vigie : rien si un post est sorti hier, ou si le planning prévoit des jours sans post', () => {
  const racine = dossierTest([{ le: '2026-12-14T17:00:00Z' }]);
  assert.equal(alerteSansPublication({ config: {}, racine, dossier: path.join(racine, 'equipe'), now: NOW, effectif: effectif(), convoquerFn: () => {} }), null);
  const r2 = dossierTest([{ le: '2026-12-01T17:00:00Z' }]);
  assert.equal(alerteSansPublication({ config: { reglages: { chaque_jour: false } }, racine: r2, dossier: path.join(r2, 'equipe'), now: NOW, effectif: effectif(), convoquerFn: () => {} }), null);
});
