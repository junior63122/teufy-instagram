// Panel tour 27 (simulé, pas de vraies personnes) : « on sort ce soir », phrase la plus tapée, répondait « Pas de « sort » annoncé »
// (verbes conjugués pris pour un nom cherché). Fonctions extraites de site/app.js comme les autres tests de recherche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const page = app.slice(app.indexOf('  const proche = '), app.indexOf('  // Peu de soirées ce soir'));
const A = new Function(`${tete};
const norm = (x) => versLatin(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
${page};
return { comprendreRecherche };`)();
const C = { auj: '2026-12-10', maintenant: Date.parse('2026-12-10T14:00:00Z') };

test('panel27 1 : les verbes de sortie conjugués ne sont jamais pris pour un nom cherché', () => {
  for (const q of ['on sort ce soir', 'on fait quoi ce soir', 'on sort samedi', 'on va où ce soir', 'je sors ce soir', 'on bouge ce soir', 'tu fais quoi samedi'])
    assert.deepEqual(A.comprendreRecherche(q, C).mots, [], q);
  // Un vrai nom reste cherché.
  assert.deepEqual(A.comprendreRecherche('on sort au kosma ce soir', C).mots, ['kosma']);
});

// --- Lot RECHERCHE du tour 27 (suite) : fonctions pures du haut de site/app.js et câblage de la couche ---------------------------------
const B = new Function(`${tete};
return { soireeDeCeSoir, jourCouche, texteAnnonceCouche, texteCompteurTete, pistesHonnetes, intentionLieu, lieuxPourIntention, texteSansMot,
  motTrouveCache, lieuxNommes, comprendreRecherche, etapesRecherche, soireesCouche, texteVoisines, lieuxOuvertsLeJour, festivalsDuGuide,
  textePasCeSoir, SANS_STYLE, PAS_CE_SOIR, RE_FESTIVAL_MOT };`)();
const jPlus = (n) => new Date(Date.parse('2026-12-09T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

test('panel27 2 : « ce soir » = la même règle sur l’accueil, /ce-soir/ et dans la recherche, sur l’heure de début réelle', () => {
  // Mercredi 9 décembre (auj). La Spicy, datée jeudi 10 « minuit », commence vendredi 11 à 0 h (heure de Paris) : pas ce soir.
  const spicy = Date.parse('2026-12-10T23:00:00Z'), minuitCeSoir = Date.parse('2026-12-09T23:00:00Z'), after5h = Date.parse('2026-12-10T04:00:00Z');
  assert.equal(B.soireeDeCeSoir(spicy, '2026-12-09'), false);
  assert.equal(B.soireeDeCeSoir(minuitCeSoir, '2026-12-09'), true, 'jeudi 10 à 0 h : fin de la nuit de mercredi');
  assert.equal(B.soireeDeCeSoir(after5h, '2026-12-09'), true, 'after de 5 h');
  assert.equal(B.soireeDeCeSoir(Date.parse('2026-12-09T21:00:00Z'), '2026-12-09'), true);
  assert.equal(B.soireeDeCeSoir(Date.parse('2026-12-09T13:00:00Z'), '2026-12-09'), false, 'journée');
  // Recherche : même règle (finDeNuit) ; la couche date « Cette nuit (…) » une soirée qui commence après minuit cette nuit.
  const ctx = { ...C, auj: '2026-12-09', maintenant: Date.parse('2026-12-09T15:00:00Z') };
  const items = [{ n: 'La Spicy', j: '2026-12-10', d: spicy, v: 'Toulon', q: 'la spicy toulon', s: [] }];
  const r = B.soireesCouche(items, 'ce soir', ctx);
  assert.notEqual(r.raison, '', 'La Spicy n’est pas une soirée de ce soir');
  assert.equal(B.jourCouche({ j: '2026-12-10', d: minuitCeSoir }, { jPlus, auj: '2026-12-09' }, 'fr', (j) => `jeu. ${j.slice(8)}`), 'Cette nuit (jeu. 10)');
  assert.equal(B.jourCouche({ j: '2026-12-10', d: spicy }, { jPlus, auj: '2026-12-09' }, 'fr', (j) => `jeu. ${j.slice(8)}`), 'jeu. 10');
  // Câblage : l'encadré « Pas de soirée annoncée ce soir », le bloc « Ce soir » de l'accueil et /ce-soir/ utilisent cette règle.
  assert.match(app, /const deCeSoir = \(c\) => soireeDeCeSoir\(debut\(c\), auj\)/);
  assert.match(app, /!cartes\.some\(\(c\) => !finies\.has\(c\) && deCeSoir\(c\)\)/);
  assert.match(app, /const soir = cartes\.filter\(\(c\) => !finies\.has\(c\) && deCeSoir\(c\)\)/);
  assert.match(app, /#sugg-source \.carte'\)\) if \(c\.dataset\.jour === jPlus\(1\) && deCeSoir\(c\)/);
  assert.match(app, /\[jourCouche\(x, \{ jPlus, auj \}, L, fmtJour\),/);
});

test('panel27 3 : nombre annoncé honnête (lieux tous fermés, recherche de nourriture, compteur de la liste)', () => {
  assert.equal(B.texteAnnonceCouche({ soirees: 6, exactes: false, lieux: 6, aucunOuvert: true, nourriture: true }, 'fr'), 'Aucun lieu ouvert ce soir ; 6 lieux proposés');
  assert.equal(B.texteAnnonceCouche({ soirees: 2, exactes: false, lieux: 5, aucunOuvert: true }, 'en'), 'No place open tonight; 5 places suggested; 2 upcoming parties');
  assert.equal(B.texteAnnonceCouche({ soirees: 34, exactes: false, lieux: 6, repli: true, ville: 'Nice', nourriture: true }, 'fr'), 'Pas de cette cuisine précisée ; 6 restos à Nice proposés');
  assert.equal(B.texteAnnonceCouche({ soirees: 1, exactes: false, lieux: 1, aucunOuvert: true }, 'fr'), 'Aucun lieu ouvert ce soir ; 1 lieu proposé ; 1 soirée à venir');
  // « bar lgbt nice » + Entrée : « 4 lieux » seulement quand les soirées ne sont que des pistes.
  assert.equal(B.texteCompteurTete('fr', 4, '35 soirées', true), '4 lieux');
  assert.equal(B.texteCompteurTete('fr', 4, '12 soirées', false), '4 lieux · 12 soirées');
  assert.equal(B.texteCompteurTete('fr', 0, '12 soirées', true), '12 soirées');
  assert.match(app, /const nourriture = itMot\?\.type === 'resto' && !itMot\.soiree/);
  assert.match(app, /const blocSoirees = sansSoirees \? '' :/);
});

test('panel27 4 : questions pratiques (match, prix d’entrée, enfants et ados, dress code, tapas, guillemets)', () => {
  const p = (q, L = 'fr') => B.pistesHonnetes(q, L);
  // Match : pas de soirée au hasard, les pubs et bars ouverts ce soir, sans dire qu'ils diffusent le match.
  assert.ok(p('where to watch football tonight', 'en').sport);
  assert.match(p('where to watch football tonight', 'en').info, /does not track matches/);
  const it = B.intentionLieu('where to watch football tonight');
  assert.ok(it && it.type === 'bar' && it.sport && it.ceSoir);
  // Enfants, ados : phrase honnête, rubrique Activités seule, aucun âge affirmé.
  for (const q of ['sortir avec des ados', 'what to do with kids in nice', 'soiree pour mineurs']) { const r = p(q); assert.ok(r?.seul, q); assert.deepEqual(r.pages.map((x) => x[0]), ['activites/'], q); }
  assert.doesNotMatch(JSON.stringify(p('sortir avec des ados')), /18/);
  assert.match(app, /if \(honnete\?\.seul\) pages\.splice\(0, pages\.length, \.\.\.honnete\.pages\);/);
  // Prix d'entrée : phrase vraie (prix sur chaque soirée quand il est publié), jamais un tarif.
  assert.match(p('how much is entry at a club in nice', 'en').info, /price is shown on each party/);
  // Jamais un bout de phrase de plusieurs mots cité ; un mot seul reste cité.
  const c = B.comprendreRecherche('how much is entry at a club in nice', C);
  assert.doesNotMatch(B.texteSansMot(c, 'mots', 'en'), /how much|entry/);
  const c2 = B.comprendreRecherche('soiree dress code chic', C);
  assert.equal(B.texteSansMot(c2, 'mots', 'fr'), 'Rien d’annoncé pour ces mots pour l’instant. Autres pistes :');
  // « dress code jimmyz » : la fiche du Jimmy'z.
  const idx = [{ n: 'Jimmy’z Monte-Carlo', d: 'Club · Monaco', u: 'clubs-bars/jimmy-z/', q: 'jimmy z monte carlo monaco' }, { n: 'Le Code', d: 'Bar · Nice', u: 'x/', q: 'le code nice' }, { n: 'Dress Bar', d: 'Festival · Nice', u: 'y/', q: 'dress' }];
  assert.deepEqual(B.lieuxNommes(idx, ['dress', 'jimmyz']).map((x) => x.n), ['Jimmy’z Monte-Carlo']);
  assert.deepEqual(B.lieuxNommes(idx, ['soir', 'nice', 'techno']), []);
  // « bar de tapas » : pas de « Pas de soirée tapas », et le mot qui explique le lieu sans guillemets.
  const t = B.comprendreRecherche('bar de tapas en niza', C);
  assert.equal(B.texteSansMot(t, 'mots', 'es', [{ n: 'Magnolia', q: 'magnolia nice tapas' }]), '');
  assert.equal(B.motTrouveCache(['tapas'], 'magnolia restaurant nice', 'magnolia nice tapas'), 'tapas');
  // Page après Entrée : la phrase, puis le bouton ; une réponse dédiée remplace « Aucune soirée pour … ».
  assert.match(app, /if \(au && !visibles && h\?\.info\) au\.hidden = true;/);
  assert.match(app, /if \(au && !au\.hidden && au\.parentElement === liste\.parentElement\) au\.after\(b\);/);
});

test('panel27 5 : style + ville + moment : d’abord les villes voisines, puis les autres styles ; jour + ville : lieux ouverts ce jour-là', () => {
  const ctx = { ...C, auj: '2026-12-09', maintenant: Date.parse('2026-12-09T14:00:00Z') };
  const c = B.comprendreRecherche('techno this weekend in cannes', ctx);
  const et = B.etapesRecherche(c), i = et.findIndex(([, r]) => r === 'voisines'), s = et.findIndex(([, r]) => r === 'style');
  assert.ok(i > 0 && i < s, 'voisines avant le style');
  assert.deepEqual([...et[i][0].ville].sort(), ['antibes', 'nice']);
  assert.equal(et[i][0].quand, 'weekend');
  const items = [{ n: 'Showcase', j: '2026-12-12', v: 'Cannes', f: 'cannes', q: 'showcase cannes electro', w: 'electro', s: [] },
    { n: 'La Tocardise', j: '2026-12-12', v: 'Antibes', f: 'antibes', q: 'la tocardise antibes techno', w: 'techno', s: ['techno'], g: 'techno' }];
  const r = B.soireesCouche(items, 'techno this weekend in cannes', ctx);
  assert.equal(r.raison, 'voisines'); assert.equal(r[0].n, 'La Tocardise');
  assert.equal(B.texteVoisines(r.c, r.raison, 'en'), 'No techno party listed in Cannes: close by, in nearby towns:');
  assert.match(app, /textePasCeSoir\(soirees\.c, soirees\.raison, L\) \|\| texteVoisines\(soirees\.c, soirees\.raison, L\)/);
  assert.match(app, /texteSansMot\(c, raison, langueCourte\(\), lieuxCompris\(etat\.q\)(?:, etat\.qBrut)?\) \|\| texteVoisines\(c, raison, langueCourte\(\)\)/);
  // « samedi à Monaco » : clubs et bars ouverts le samedi d'après leurs horaires publiés ; jamais un lieu sans horaires.
  const idx = [{ n: 'Twiga', d: 'Club · Monaco', u: 'a/', h: [{ j: [4, 5, 6], de: '20:00', a: '05:00' }] }, { n: 'Fermé Sam', d: 'Bar · Monaco', u: 'b/', h: [{ j: [1, 2], de: '18:00', a: '01:00' }] },
    { n: 'Sans horaires', d: 'Club · Monaco', u: 'c/' }, { n: 'Rascasse', d: 'Bar · Monaco', u: 'd/', h: [{ j: [6], de: '19:00', a: '04:00' }] }, { n: 'Nice Bar', d: 'Bar · Nice', u: 'e/', h: [{ j: [6], de: '18:00', a: '02:00' }] }];
  assert.deepEqual(B.lieuxOuvertsLeJour(idx, 'Monaco', 6, '12-12').map((o) => o.x.n), ['Twiga', 'Rascasse']);
  assert.match(app, /blocJour \+ blocSoirees \+ blocLieux/);
});

test('panel27 6 : festivals et jazz ; « bon plan » ; « santa » ; chinois', () => {
  const idx = [{ n: 'Nice Jazz Fest', d: 'Festival · Nice', mo: [7] }, { n: 'Esprit', d: 'Festival · PACA', mo: [12] }, { n: 'REF', d: 'Festival · Nice', mo: [5] }, { n: 'Bar', d: 'Bar · Nice' }];
  assert.deepEqual(B.festivalsDuGuide(idx, '2026-12-09').map((x) => x.n), ['Esprit', 'REF', 'Nice Jazz Fest']);
  assert.ok(B.RE_FESTIVAL_MOT.test(' summer festival '));
  // Un style tapé : une ligne « Festivals » en fin au lieu des fiches de festival ; « jazz » seul : les concerts à venir, en le disant.
  assert.match(app, /festStyle\.length \? ligne\(`\$\{RACINE\}\$\{PRE\}festivals\/`/);
  assert.match(app, /soireesCouche\(SOIREES_IDX \|\| \[\], `concert \$\{norm\(brut\)\}`, ctxSoirees\(\)\)/);
  // « bon plan soirée » : gratuit ou petit prix.
  assert.equal(B.comprendreRecherche('bon plan soiree', C).prix, '10');
  assert.equal(B.comprendreRecherche('bons plans nice', C).prix, '10');
  // « santa » : un mot écrit tel quel dans une soirée ne cherche pas de lieu « approchant » (Sanary).
  assert.match(app, /soireeExacte \? \(\) => false :/);
  // Chinois : le style latin n'est pas collé aux caractères.
  assert.equal(B.PAS_CE_SOIR.zh[1].replace('{s}', 'techno'), '今晚没有 techno 派对；接下来的派对：');
  assert.equal(B.SANS_STYLE.zh.replace('{s}', 'techno'), '暂无 techno 派对。其他选择：');
});

test('panel27 7 : liste complète après Entrée : « Organisé par » sur les cartes', () => {
  assert.match(app, /async function organisateursListe\(q\)/);
  assert.match(app, /const t = x \? texteOrganise\(x, q, langueCourte\(\)\) : '';/);
  assert.match(app, /nbLieuxTete = enTete \? trouves\.length : 0; majNbRes\(\);\n\s+organisateursListe\(q\);/);
});
