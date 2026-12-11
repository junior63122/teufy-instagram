// Revue du fonctionnement (directeur, 11/12/2026 : « le comité aurait dû voir de lui-même que ce n'était pas possible de se réunir
// à 18 h pour un post qui doit sortir à 18 h ; il n'a pas fait son job ») : l'équipe voit les retards et propose des corrections.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { contexteFonctionnement, retardRecent } from '../src/equipe-robot.mjs';
import { revueFonctionnement, lireEffectif } from '../src/equipe.mjs';

const racine = () => {
  const d = mkdtempSync(path.join(tmpdir(), 'fonct-'));
  mkdirSync(path.join(d, '.github/workflows'), { recursive: true });
  writeFileSync(path.join(d, '.github/workflows/teufy-instagram.yml'), 'on:\n  schedule:\n    - cron: "7 9-22 * * *"\n');
  writeFileSync(path.join(d, 'config.json'), JSON.stringify({ instagram: { comite_avance_h: 6 } }));
  writeFileSync(path.join(d, 'historique.json'), JSON.stringify([
    { id: 'pret-x', date: '2026-12-11', titre: 'Post en retard', le: '2026-12-11T17:41:00.000Z', publication: { heure_utc: 17 } },
    { id: 'techno', date: '2026-12-10', titre: 'Post à l\'heure', le: '2026-12-10T16:09:00.000Z', publication: { choix: { creneau: '16' } } },
    { id: 'vieux', date: '2026-11-01', le: '2026-11-01T18:00:00.000Z', publication: { heure_utc: 16 } },
  ]));
  return d;
};

test('contexte du fonctionnement : heure prévue, heure réelle, retard, horaires du robot', () => {
  const c = contexteFonctionnement({ racine: racine(), now: new Date('2026-12-11T19:00:00Z') });
  assert.equal(c.passages_du_robot, '7 9-22 * * *');
  assert.equal(c.comite_avance_h, 6);
  assert.equal(c.publications.length, 2, 'seulement les 14 derniers jours');
  const r = c.publications.find((p) => p.titre === 'Post en retard');
  assert.equal(r.prevue_paris, '18:00'); assert.equal(r.reelle_paris, '18:41'); assert.equal(r.retard_min, 41);
  assert.equal(c.publications.find((p) => p.titre === 'Post à l\'heure').retard_min, 9);
});

test('un retard de plus de 20 min dans les 3 jours déclenche la revue sans attendre lundi', () => {
  const d = racine();
  assert.equal(retardRecent({ racine: d, now: new Date('2026-12-11T19:00:00Z') }), true);
  assert.equal(retardRecent({ racine: d, now: new Date('2026-12-16T19:00:00Z') }), false);
});

test('revue du fonctionnement : chaque auteur donne un point, la direction en retient 2 au plus', async () => {
  const effectif = lireEffectif();
  const ia = async (id, { prompt, schema }) => {
    if (schema?.required?.includes('classement')) { const ids = [...prompt.matchAll(/"id": "([^"]+)"/g)].map((m) => m[1]); return { classement: ids, critiques: ids.map((x) => ({ id: x, critique: 'ok' })) }; }
    assert.match(prompt, /retard_min/);
    return { sujet: 'Heure du comité', constat: 'retard de 41 min le 11/12', proposition: 'réunir le comité avant', priorite: 'haute' };
  };
  const r = await revueFonctionnement({ effectif, ia, fonctionnement: contexteFonctionnement({ racine: racine(), now: new Date('2026-12-11T19:00:00Z') }), now: new Date('2026-12-11T19:00:00Z') });
  assert.ok(r.points.length >= 2);
  assert.ok(r.points.filter((p) => p.statut === 'retenu').length <= 2);
  assert.ok(r.points.every((p) => p.id.startsWith('fonct-')));
});

test('avertissements du 11/12/2026 écrits dans l\'historique', () => {
  const e = lireEffectif();
  for (const id of ['adam-renard', 'emma-diallo']) {
    const m = e.membres.find((x) => x.id === id);
    assert.ok(m.historique.some((h) => h.le === '2026-12-11' && h.type === 'avertissement' && /il n’a pas fait son job/.test(h.texte)));
  }
});

test('comité : un appel d\'IA refusé (limite par minute) est réessayé après une pause, deux fois (11/12/2026)', async () => {
  const { PAUSES_IA } = await import('../src/equipe-robot.mjs');
  assert.equal(PAUSES_IA.length, 2);
  const src = (await import('node:fs')).readFileSync(new URL('../src/equipe-robot.mjs', import.meta.url), 'utf8');
  assert.match(src, /for \(const pause of \[0, \.\.\.PAUSES_IA\]\)/);
});
