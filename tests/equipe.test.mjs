// Équipe marketing (directeur, 10/12/2026) : chaque post critiqué et validé avant publication, faits vérifiés, débat,
// responsables qui valident, primes et sanctions. IA simulée (aucune clé IA dans les tests).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireEffectif, composerComite, deliberer, decisionsRH, nouveauMembre, noterAvis, estImportant, dossierPost } from '../src/equipe.mjs';

const effectif = () => JSON.parse(JSON.stringify(lireEffectif()));
const post = { id: 'incontournables-techno', type: 'incontournables', variante: 'techno', date: '2026-12-11', titre: 'La techno ce week-end', legende: 'Légende',
  images: ['a.jpg', 'b.jpg'], soirees: [{ name: 'X-Mas Party by Nightcore', start: '2026-12-26T20:00:00Z', venue: 'L’Antre', city: 'Nice', price: 5, url: 'https://shotgun.live/fr/events/x-mas-party-by-nightcore', manuel: true, tags: ['hard techno', 'hardgroove'] }] };
// IA simulée : `regle(id, prompt)` donne la réponse de chaque personnage.
const iaSimulee = (regle = {}) => async (id, { prompt, schema }) => {
  if (regle.panne) throw new Error('IA indisponible');
  if (schema.required.includes('faits_ok')) return regle.faits || { faits_ok: true, erreurs: [] };
  if (schema.required.includes('repliques')) return { repliques: [] };
  if (schema.required.includes('decision')) return regle.decision?.(id, prompt) || { decision: 'valide', motif: 'passe le test des 15 000', corrections: [] };
  return { note: 8, verdict: regle.verdict || 'publier', arguments: ['affiche officielle', 'date claire'], risque: 'aucun', amelioration: 'rien' };
};

test('effectif : au moins les effectifs demandés par le directeur, et des responsables qui valident', () => {
  const e = effectif(), n = (p) => e.membres.filter((m) => m.pole === p).length;
  assert.ok(n('digital') >= 40 && n('marketing') >= 20 && n('evenementiel') >= 15 && n('app') >= 10 && n('site') >= 20 && n('presse') >= 5 && n('polemique') >= 10 && n('communication') >= 20);
  for (const p of ['redaction', 'verification', 'rh', 'da', 'data']) assert.ok(n(p) >= 3, p);
  for (const r of ['Direction marketing', 'Rédaction en chef', 'Direction artistique', 'Direction des ressources humaines']) assert.ok(e.membres.some((m) => m.poste === r), r);
  assert.equal(new Set(e.membres.map((m) => m.id)).size, e.membres.length, 'identifiants uniques');
  assert.ok(new Set(e.membres.map((m) => m.personnalite)).size > 50, 'des personnalités différentes');
  assert.ok(e.membres.every((m) => m.gouts?.musique?.length && m.veille?.length && m.parti_pris && m.defaut));
});

test('comité : responsables, journaliste et DA toujours ; panel élargi pour un post important', () => {
  const e = effectif();
  const c = composerComite(e, post, 'x');
  assert.ok(c.decideur && c.redac && c.da && c.verificateur && c.graphiste);
  assert.equal(c.panel.length, 6);
  assert.equal(estImportant({ type: 'pret', titre: 'Concours Frigo 16' }), true);
  assert.equal(composerComite(e, { type: 'pret', titre: 'Concours' }, 'x').panel.length, 16);
  const suspendu = e.membres.find((m) => m.pole === 'polemique'); suspendu.statut = 'suspendu';
  for (let i = 0; i < 20; i++) assert.ok(!composerComite(e, post, String(i)).panel.includes(suspendu), 'un suspendu ne siège pas');
});

test('le comité voit d’où vient chaque fait (fiche lue ou recherche web)', () => {
  const d = dossierPost({ ...post, soirees: [{ name: 'Soirée web', styles_web: true, tags: ['house'], start: '2026-12-12T21:00:00Z' }] });
  assert.deepEqual(d.soirees[0].styles_sur_la_fiche, []);
  assert.equal(d.soirees[0].fiche_lue, false);
});

test('décision : validé seulement si faits vérifiés, rédaction en chef et direction d’accord', async () => {
  const ok = await deliberer(post, { effectif: effectif(), ia: iaSimulee() });
  assert.equal(ok.decision, 'valide');
  assert.ok(ok.avis.length >= 7 && ok.comite.verificateur);
  const faux = await deliberer(post, { effectif: effectif(), ia: iaSimulee({ faits: { faits_ok: false, erreurs: ['Xmas Party : style « Techno & House » absent de la fiche'] } }) });
  assert.equal(faux.decision, 'refuse');
  assert.match(faux.motif, /faits non vérifiés.*Techno & House/);
  const redac = await deliberer(post, { effectif: effectif(), ia: iaSimulee({ decision: (id) => (lireEffectif().membres.find((m) => m.id === id)?.poste === 'Rédaction en chef' ? { decision: 'refuse', motif: 'prix non sourcé', corrections: [] } : null) }) });
  assert.equal(redac.decision, 'refuse');
  const contre = await deliberer(post, { effectif: effectif(), ia: iaSimulee({ verdict: 'refuser' }) });
  assert.equal(contre.decision, 'refuse');
  const panne = await deliberer(post, { effectif: effectif(), ia: iaSimulee({ panne: true }) });
  assert.equal(panne.decision, 'absent', 'comité impossible à réunir : jamais pris pour une validation');
});

test('robot : aucun post écrit ni publié sans la validation du comité', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /const d = await comiteAvantPublication\(\{ \.\.\.out, id \}, dir, \{ config \}\);/);
  assert.match(run, /if \(d\.decision !== 'valide'\) throw new Error\(`Comité marketing/);
  assert.match(run, /if \(p\.comite\?\.decision !== 'valide'\) throw new Error/);
  const wf = readFileSync(new URL('../.github/workflows/teufy-instagram.yml', import.meta.url), 'utf8');
  assert.match(wf, /node src\/run\.mjs equipe --si-lundi/);
  assert.match(wf, /contenus\/organisateurs\.json equipe 2>\/dev\/null/);
});

test('résultats : bon pronostic récompensé, mauvais pénalisé', () => {
  const c = { post: { titre: 'T' }, avis: [{ id: 'a', verdict: 'publier' }, { id: 'b', verdict: 'refuser' }] };
  const n = noterAvis(c, { portee: 900, mediane: 400 });
  assert.deepEqual(n.map((x) => [x.id, x.points]), [['a', 3], ['b', -2]]);
  assert.deepEqual(noterAvis(c, { portee: 100, mediane: 400 }).map((x) => x.points), [-2, 3]);
});

test('RH : avertissement, suspension, licenciement avec remplaçant, primes', () => {
  const e = effectif(); const now = new Date('2026-12-14T08:00:00Z');
  const [a, b, c2, d] = e.membres.filter((m) => m.pole === 'digital');
  Object.assign(a, { score: 35, comites: 3 }); Object.assign(b, { score: 35, comites: 3, statut: 'avertissement' }); Object.assign(c2, { score: 20, comites: 3 }); Object.assign(d, { score: 90, comites: 3 });
  const j = decisionsRH(e, { now, recruter: (m) => nouveauMembre(m, { now, existants: e.membres }) });
  assert.equal(a.statut, 'avertissement');
  assert.equal(b.statut, 'suspendu'); assert.equal(b.suspendu_jusqu_au, '2026-12-28');
  assert.equal(c2.statut, 'licencie');
  const r = e.membres.find((m) => m.remplace === c2.id);
  assert.ok(r && r.pole === c2.pole && r.statut === 'actif' && r.score === 50, 'un remplaçant est embauché dans le même pôle');
  assert.ok(j.some((x) => x.type === 'prime' && x.id === d.id));
  // Retour de suspension : licencié si toujours sous l'objectif.
  const j2 = decisionsRH(e, { now: new Date('2026-12-29T08:00:00Z'), recruter: (m) => nouveauMembre(m, { now, existants: e.membres }) });
  assert.equal(b.statut, 'licencie');
  assert.ok(j2.some((x) => x.type === 'embauche'));
});
