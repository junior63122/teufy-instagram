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

// 14/12/2026 (audit des bots) : contexteFonctionnement lisait « controle.passages » alors que le journal de l'auto-contrôle est
// { jours: [...] } : l'équipe ne voyait jamais aucun échec (ex. post du 10/12 « introuvable sur Instagram »), et ne voyait que
// l'horaire GitHub théorique (« 7 9-22 »), pas les heures où le robot a vraiment tourné (rien avant 15 h 07 UTC certains jours).
test('contexte du fonctionnement : échecs du vrai journal d\'auto-contrôle et heures réelles des passages', () => {
  const d = racine();
  mkdirSync(path.join(d, 'contenus'), { recursive: true });
  writeFileSync(path.join(d, 'contenus', 'controle-publication.json'), JSON.stringify({ _note: 'x', jours: [
    { jour: '2026-12-10', le: '2026-12-10T22:07:50Z', passages: ['15:07', '16:07', '22:07'], ok: ['story soirees : 3 image(s) en ligne', 'techno : EN RETARD (prévu à 17 h 07, repris au prochain passage)'], problemes: ['incontournables-techno (https://www.instagram.com/p/X/) : introuvable sur Instagram'] },
    { jour: '2026-12-11', le: '2026-12-11T22:13:54Z', ok: ['pret : en ligne et conforme'], problemes: [] },
    { jour: '2026-12-20', le: '2026-12-20T22:00:00Z', passages: ['15:07'], ok: [], problemes: ['futur : ne doit pas compter'] },
  ] }));
  const c = contexteFonctionnement({ racine: d, now: new Date('2026-12-11T19:00:00Z') });
  assert.ok(c.echecs_recents.some((l) => /2026-12-10 : incontournables-techno .*introuvable sur Instagram/.test(l)), JSON.stringify(c.echecs_recents));
  assert.ok(c.echecs_recents.some((l) => /EN RETARD/.test(l)));
  assert.ok(!c.echecs_recents.some((l) => /en ligne|futur/.test(l)), 'ni les réussites ni un jour à venir');
  assert.deepEqual(c.passages_constates, [{ jour: '2026-12-10', nombre: 3, heures_utc: ['15:07', '16:07', '22:07'] }]); // nombre de passages du jour (22/12/2026)
  assert.match(c.passages_note, /théorique/);
});

test('l\'auto-contrôle garde l\'heure réelle de chaque passage du jour', async () => {
  const { readFileSync } = await import('node:fs');
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const bloc = run.slice(run.indexOf("if (cible === 'controle')"), run.indexOf("if (cible === 'reactif')"));
  assert.match(bloc, /passages = \[\.\.\.new Set\(\[\.\.\.\(avant\?\.passages \|\| \[\]\), NOW\.toISOString\(\)\.slice\(11, 16\)\]\)\]/);
  assert.match(bloc, /\{ jour, le: NOW\.toISOString\(\), passages, ok: lignes, problemes \}/);
});

// 14/12/2026 (audit des bots) : le premier « git pull » d'un passage récupérait les 37 branches et les tags (plus de 5 min
// de retard sur la publication, relevé dans les journaux du 12 et du 13/12). Seule la branche du robot est récupérée.
test('robot Instagram : la récupération git est limitée à sa branche, avant le premier git pull', async () => {
  const { readFileSync } = await import('node:fs');
  const wf = readFileSync(new URL('../.github/workflows/teufy-instagram.yml', import.meta.url), 'utf8');
  const config = wf.indexOf('git config remote.origin.fetch "+refs/heads/${GITHUB_REF_NAME}:refs/remotes/origin/${GITHUB_REF_NAME}"');
  assert.ok(config > wf.indexOf('actions/checkout'), 'après la récupération du dépôt');
  assert.ok(config < wf.indexOf('git pull --rebase'), 'avant le premier git pull');
  assert.match(wf, /git config remote\.origin\.tagOpt --no-tags/);
});
