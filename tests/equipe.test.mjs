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
  assert.equal(d.soirees[0].styles_confirmes_par_la_source, false);
  assert.equal('fiche_lue' in d.soirees[0], false); // 16/12/2026 : lu « fiche non lue » par le comité, quatre refus de suite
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
  // 16/12/2026 (directeur : « le comité doit être logique ») : une majorité contre ne bloque plus seule ; la direction, qui voit
  // les votes, ne refuse que pour une raison bloquante (et ce refus bloque toujours).
  const contre = await deliberer(post, { effectif: effectif(), ia: iaSimulee({ verdict: 'refuser' }) });
  assert.equal(contre.decision, 'valide');
  const direction = await deliberer(post, { effectif: effectif(), ia: iaSimulee({ decision: (id) => (lireEffectif().membres.find((m) => m.id === id)?.poste === 'Direction marketing' ? { decision: 'refuse', motif: 'alcool mis en avant', corrections: [] } : null) }) });
  assert.equal(direction.decision, 'refuse');
  assert.match(direction.motif, /direction marketing : alcool/);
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
  Object.assign(a, { score: 35, comites: 3, statut: 'actif' }); Object.assign(b, { score: 35, comites: 3, statut: 'avertissement' }); Object.assign(c2, { score: 20, comites: 3 }); Object.assign(d, { score: 90, comites: 3 }); // statut de a remis : le fichier réel évolue (avertissements du 15/12)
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

// Directeur, 11/12/2026 : « prépare toujours plusieurs posts afin que le comité ne se retrouve jamais sans rien à choisir ».
test('choix : seul un post approuvé gagne ; le plus de voix, le post prévu à égalité, un post prêt du directeur devant', async () => {
  const { choisirCandidat, voixDe } = await import('../src/equipe.mjs');
  const d = (decision, publier, corriger, refuser) => ({ decision, votes: { publier, corriger, refuser } });
  assert.equal(voixDe(d('valide', 4, 0, 0)), 1);
  assert.equal(voixDe(d('valide', 2, 2, 0)), 0.75);
  const c = [{ id: 'prevu', prevu: true, pub: { type: 'incontournables' }, decision_comite: d('valide', 3, 1, 0) },
    { id: 'a--choix1', pub: { type: 'bonplan' }, decision_comite: d('valide', 4, 0, 0) },
    { id: 'a--choix2', pub: { type: 'guide' }, decision_comite: d('refuse', 6, 0, 0) }];
  assert.equal(choisirCandidat(c).id, 'a--choix1', 'le plus de voix gagne');
  c[1].decision_comite = d('valide', 3, 1, 0);
  assert.equal(choisirCandidat(c).id, 'prevu', 'à égalité, le post prévu');
  assert.equal(choisirCandidat([c[2]]), null, 'un post refusé ne gagne jamais, même avec des voix');
  assert.equal(choisirCandidat([{ ...c[0], pub: { type: 'pret' }, decision_comite: d('valide', 1, 3, 1) }, c[1]]).pub.type, 'pret');
});

test('choix : le comité examine chaque candidat et garde le meilleur approuvé', async () => {
  const { comiteChoisir } = await import('../src/equipe-robot.mjs');
  const vus = [];
  const examiner = async (p) => { vus.push(p.id); return p.id === 'x--choix1' ? { decision: 'valide', votes: { publier: 5, corriger: 0, refuser: 0 } } : p.id === 'x' ? { decision: 'refuse', motif: 'fait non vérifié' } : { decision: 'absent' }; };
  const r = await comiteChoisir([{ id: 'x', prevu: true, pub: { id: 'x' } }, { id: 'x--choix1', pub: { id: 'x--choix1', titre: 'Petits prix' } }, { id: 'x--choix2', pub: { id: 'x--choix2' } }], { examiner, ia: async () => ({}), journal: null });
  assert.deepEqual(vus, ['x', 'x--choix1', 'x--choix2'], 'tous les posts sont examinés');
  assert.equal(r.gagnant.id, 'x--choix1');
  const r2 = await comiteChoisir([{ id: 'x', pub: { id: 'x' } }], { examiner: async () => ({ decision: 'refuse' }), ia: async () => ({}), journal: null });
  assert.equal(r2.gagnant, null, 'aucun approuvé : rien n’est publié');
});

test('robot : plusieurs posts préparés à chaque passage automatique, choisis par le comité', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /const avecChoix = cible === 'auto' && !DRY && !ordonne && \(config\.equipe\?\.candidats \?\? 3\) > 1;/); // sauf post dont le directeur a ordonné la publication
  assert.match(run, /if \(avecChoix\) await choisirParComite\(j, id\);/);
  assert.match(run, /if \(COMITE_DIFFERE\) out\.comite = \{ decision: 'en_attente'/);
  assert.match(run, /if \(!res\.gagnant\) throw new Error\(`Comité marketing : aucun des/);
  // Le post prévu passe par les mêmes secours qu'avant, sans sauter l'étape du choix (plus de « continue » dans ce bloc).
  const bloc = run.slice(run.indexOf('const avecChoix'), run.indexOf('if (avecChoix) await choisirParComite'));
  assert.doesNotMatch(bloc, /continue;/);
});

test('choix : les dossiers des candidats ne comptent pas comme genres déjà publiés', async () => {
  const { genresDuJour } = await import('../src/secours.mjs');
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const os = await import('node:os'); const path = await import('node:path');
  const m = mkdtempSync(path.join(os.tmpdir(), 'choix-'));
  for (const [d, type] of [['bonplan-x--choix1', 'bonplan'], ['guide-y', 'guide']]) { mkdirSync(path.join(m, d)); writeFileSync(path.join(m, d, 'publication.json'), JSON.stringify({ date: '2026-12-11', type })); }
  assert.deepEqual([...genresDuJour(m, '2026-12-11', 'z')], ['guide']);
});

test('auto-contrôle : un post supprimé par le directeur n’est ni une panne ni republié', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /if \(h\.supprime\) \{ lignes\.push\(/);
  const h = JSON.parse(readFileSync(new URL('../historique.json', import.meta.url), 'utf8'));
  const l = (Array.isArray(h) ? h : h.posts).filter((x) => x.supprime?.par === 'directeur').map((x) => x.media);
  assert.ok(l.includes('18096751613657429') && l.includes('17867837244695503'));
});

test('questions : le comité tranche (avis puis direction), dans les options ; les règles du directeur lui restent', async () => {
  const { trancherQuestion, reserveeAuDirecteur } = await import('../src/equipe.mjs');
  const q = { id: 'q', question: 'Rythme des concours ?', options: ['Toutes les deux semaines', 'Par mois'] };
  const ia = async (id, { schema }) => (schema.required.includes('motif') ? { choix: 'Par mois', motif: 'assez de lots', conditions: ['visuels validés par le directeur'] } : { choix: 'Toutes les deux semaines', argument: 'abonnés' });
  const r = await trancherQuestion(q, { effectif: effectif(), ia, now: new Date('2026-12-11T12:00:00Z') });
  assert.equal(r.reponse.choix, 'Par mois');
  assert.ok(r.reponse.avis.length >= 3 && r.reponse.votes['Toutes les deux semaines'] === r.reponse.avis.length);
  assert.match(r.reponse.par, /Direction marketing/);
  await assert.rejects(() => trancherQuestion(q, { effectif: effectif(), ia: async () => ({ choix: 'Autre chose', argument: 'x', motif: 'x', conditions: [] }) }), /comité impossible|hors des options/);
  await assert.rejects(() => trancherQuestion(q, { effectif: effectif(), ia: async () => { throw new Error('panne'); } }), /comité impossible/);
  for (const t of ['Faut-il une clé secrète ?', 'Relancer les collaborations ?', 'Dépenser du crédit IA à la main ?', 'Qui valide les visuels du concours ?']) assert.equal(reserveeAuDirecteur({ question: t, options: ['a', 'b'] }), true, t);
  assert.equal((await trancherQuestion({ id: 'c', question: 'Relancer les collaborations ?', options: ['oui', 'non'] }, { effectif: effectif(), ia })).reserve_directeur, true);
  // Les trois questions du 11/12 sont dans la file du comité, pas réservées au directeur.
  const Q = JSON.parse(readFileSync(new URL('../equipe/questions.json', import.meta.url), 'utf8')).questions;
  for (const id of ['affiches-expirees', 'rythme-concours', 'cartes-fetes']) { const x = Q.find((y) => y.id === id); assert.ok(x && x.options.length >= 2 && !reserveeAuDirecteur(x), id); }
});

test('questions : file traitée par le robot à n’importe quel passage, décision écrite', async () => {
  const { trancherQuestionsEnAttente } = await import('../src/equipe-robot.mjs');
  const { mkdtempSync, writeFileSync: w } = await import('node:fs'); const os = await import('node:os'); const p = await import('node:path');
  const f = p.join(mkdtempSync(p.join(os.tmpdir(), 'q-')), 'questions.json');
  w(f, JSON.stringify({ questions: [{ id: 'a', question: 'x ?', options: ['o1', 'o2'] }, { id: 'b', question: 'y ?', options: ['o1', 'o2'], reponse: { choix: 'o1' } }] }));
  let vus = [];
  const lignes = await trancherQuestionsEnAttente({ fichier: f, journal: null, ia: null, trancher: async (q) => { vus.push(q.id); return { ...q, reponse: { choix: 'o2', motif: 'm', conditions: [], par: 'D (Direction marketing)' } }; } });
  assert.deepEqual(vus, ['a'], 'une question déjà tranchée ne repasse pas');
  assert.equal(JSON.parse(readFileSync(f, 'utf8')).questions[0].reponse.choix, 'o2');
  assert.match(lignes[0], /o2/);
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /questionsOuvertes\(\)\.length\) \{ console\.log\(\(await trancherQuestionsEnAttente/);
});

test('site : le comité revoit le site chaque lundi (améliorer, changer, supprimer), à partir des vraies pages', async () => {
  const { revueSite } = await import('../src/equipe.mjs');
  const { contexteSite } = await import('../src/equipe-robot.mjs');
  const c = contexteSite({ now: new Date('2026-12-14T08:00:00Z') });
  assert.ok(c.pages.some((x) => x.page === '/') && c.pages.length >= 5, 'pages lues dans le site construit');
  assert.ok(c.pages.every((x) => x.titre && !/<[a-z]/i.test(x.debut)), 'texte sans balises');
  let n = 0;
  const ia = async (id, { schema }) => (schema.required.includes('classement') ? { classement: [`site-${id}-x`], critiques: [] } : { page: '/', constat: `constat ${++n}`, action: 'ameliorer', proposition: 'p', priorite: 'haute' });
  const r = await revueSite({ effectif: effectif(), ia, site: c, now: new Date('2026-12-14T08:00:00Z') });
  assert.ok(r.points.length >= 4, 'pôles site, application, DA, communication');
  assert.ok(r.points.every((p) => ['retenu', 'refuse'].includes(p.statut)));
  const rob = readFileSync(new URL('../src/equipe-robot.mjs', import.meta.url), 'utf8');
  assert.match(rob, /revueSite\(\{ effectif, ia, site: contexteSite/);
});
