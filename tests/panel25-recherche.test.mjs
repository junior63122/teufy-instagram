// Panel tour 25 (09/12/2026), lot « recherche » : style + ce soir, mots vides, boîtes de Cannes, « jazz concert », statut des lieux,
// « jdt », « dernier bus », prix en arabe. Les panels critiques sont simulés : ce ne sont pas de vrais humains. Sans réseau ni IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexSoirees, siglesConnus, texteRechercheSoiree, localePrix } from '../src/site.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { comprendreRecherche, chercherSoireesRech, soireesCouche, intentionLieu, lieuxPourIntention, pistesHonnetes, textePasCeSoir,
  texteSansMot, texteAutreStyle, styleTape, indexSaison, texteProchaineLieu, ordreFermes, versLatin, clubsDeLaVille, lienClubsVille, nomClubsVille, seulementClubs, localePrix, netRech };`)();

const auj = '2026-12-09'; // mercredi
const CTX = { auj, maintenant: Date.parse('2026-12-09T19:00:00Z') };
const jPlus = (n) => new Date(Date.parse(`${auj}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const S = (u, j, o = {}) => ({ n: u, u, j, v: o.v || 'Nice', f: o.f || 'nice', s: o.s || [], g: o.g || '', q: o.q || `${u} ${o.g || ''} nice`, w: o.w ?? (o.q || `${u} ${o.g || ''} nice`), ...(o.p !== undefined ? { p: o.p } : {}), d: Date.parse(`${j}T21:00:00Z`) });
// Soirées citées par le panel (styles et textes de l'index du 09/12/2026) : aucune soirée hip-hop ni techno ce soir.
const ITEMS = [
  S('brodinski', '2026-12-11', { s: ['techno', 'rap'], g: 'techno hip hop rap', w: 'techno hip hop rap brodinski frigo 16 nice' }),
  S('fac', '2026-12-11', { s: ['rap', 'commercial'], g: 'electro club', w: 'electro club soiree etudiante fac de medecine high club nice' }),
  S('tiwayo', '2026-12-12', { v: 'Hyères', f: 'var', s: ['commercial', 'live'], g: 'rnb pop', w: 'rnb pop tiwayo et betsy rose hyeres' }),
  S('jdt', '2026-12-10', { s: ['techno'], g: 'hard techno techno acid', w: 'hard techno je dis techno l antre nice' }),
  S('pony', '2026-12-10', { s: ['house', 'commercial'], g: 'disco house electro', w: 'disco house electro pony pony run run nice', p: 5 }),
  S('take', '2026-12-12', { s: ['house'], g: 'tech house electro house club', w: 'tech house electro house club take control nice' }),
  S('bandol', '2026-12-12', { v: 'Bandol', f: 'var', s: ['live'], g: 'house electro', w: 'house electro soirees dj du village de noel de bandol', p: 0 }),
  S('fatcat', '2026-12-18', { s: ['live'], g: 'funk', w: 'funk fat cat live le retour du groove nice' }),
  S('karaoke', '2026-12-09', { s: ['commercial'], g: 'pop', w: 'pop karaoke music night nice' }),
];
const ids = (l) => l.map((x) => x.u).sort();
const norm = (x) => A.versLatin(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

test('panel25 1 : style + ce soir : jamais des bars au hasard ; « Pas de soirée hip hop ce soir ; les prochaines : » ; un autre style le dit', () => {
  for (const [q, s] of [['hip hop tonight', 'hip hop'], ['stasera techno a nizza', 'techno']]) {
    const r = A.chercherSoireesRech(ITEMS, q, CTX);
    assert.equal(r.raison, 'date', q);
    assert.ok(r.liste.length && r.liste.every((x) => x.j > auj), q);
    assert.equal(A.textePasCeSoir(r.c, r.raison, 'fr'), `Pas de soirée ${s} ce soir ; les prochaines :`);
    // Pas de lieux génériques en tête : un style tapé n'est pas une intention « lieu » (couche et page, intentionSoir).
    assert.equal(A.intentionLieu(q), null); assert.equal(A.styleTape(q, { auj, jPlus, dow: 3 }), true, q);
  }
  assert.equal(A.styleTape('on sort ce soir', { auj, jPlus, dow: 3 }), false, 'sans style : les lieux ouverts ce soir restent proposés');
  assert.match(app, /const intentionSoir = \(q, quand, raison, nbSoirees\) => \(quand === 'soir' && \(!nbSoirees \|\| raison === 'date'\) && !styleTape\(q, \{ auj, jPlus, dow \}\) \?/);
  assert.equal(A.textePasCeSoir(A.comprendreRecherche('hip hop tonight', CTX), 'date', 'en'), 'No hip hop party tonight; the next ones:');
  assert.equal(A.textePasCeSoir(A.comprendreRecherche('techno stasera', CTX), 'date', 'it'), 'Nessuna serata techno stasera; le prossime:');
  assert.equal(A.textePasCeSoir(A.comprendreRecherche('techno', CTX), 'date', 'fr'), '', 'sans « ce soir », pas cette phrase');
  // Une soirée gardée par son classement (rap) mais affichée « ÉLECTRO · CLUB » le dit, dans la couche et sur la carte.
  const style = new Set(['rap']);
  assert.equal(A.texteAutreStyle(style, ['rap', 'commercial'], 'ÉLECTRO · CLUB', 'fr'), 'Autre style annoncé (électro · club)');
  assert.equal(A.texteAutreStyle(style, ['techno', 'rap'], 'TECHNO · HIP HOP · RAP', 'fr'), '');
  assert.equal(A.texteAutreStyle(new Set(['live']), ['live'], 'house electro', 'fr'), '', '« concert » n\'est pas un genre écrit');
  assert.match(app, /texteOrganise\(x, q, L\), texteAutreStyle\(soirees\.o\?\.style, x\.s, x\.g, L, x\.n, soirees\.c\?\.lu\)\]/); // panel tour 26 : + titre (soirée DJ)
  assert.match(app, /trier\(\);\n    marquerAutreStyle\(\);/);
  // Même phrase sur la page après Entrée (bandeau « Compris »).
  assert.match(app, /honnete: textePasCeSoir\(c, raison, langueCourte\(\)\) \|\| texteSansMot\(c, raison, langueCourte\(\), lieuxCompris\(etat\.q\)(?:, etat\.qBrut)?\)/); // panel tour 26 : + lieux montrés
  assert.match(app, /if \(compris\.honnete && !compris\.sansFiltres\) p\.textContent = `\$\{compris\.honnete\} `;/);
});

test('panel25 2 : « music », « musique », « party », « soirée », « concert », « night » ne cassent pas la recherche par style (6 langues)', () => {
  const house = ids(A.chercherSoireesRech(ITEMS, 'house', CTX).liste), techno = ids(A.chercherSoireesRech(ITEMS, 'techno', CTX).liste);
  assert.ok(house.length >= 2 && techno.length >= 2);
  for (const q of ['house music party', 'soirée musique house', 'serata musica house', 'fiesta música house', '浩室 音乐 派对', 'حفلة موسيقى هاوس', 'house night', 'nuit house', 'house concert'])
    assert.deepEqual(ids(A.chercherSoireesRech(ITEMS, norm(q).replace(/[^a-z0-9]+/g, ' ').trim(), CTX).liste), house, q);
  for (const q of ['techno music', 'techno musique', 'techno party', 'techno concert', 'musica techno', 'techno 音乐', 'تكنو موسيقى'])
    assert.deepEqual(ids(A.chercherSoireesRech(ITEMS, norm(q).replace(/[^a-z0-9]+/g, ' ').trim(), CTX).liste), techno, q);
  // La couche donne les mêmes soirées (même moteur).
  assert.deepEqual(ids(A.soireesCouche(ITEMS, 'house music party', { ...CTX, max: 50 })), house);
  // « concert » seul : les concerts.
  assert.ok(A.comprendreRecherche('concert', CTX).style.has('live'));
  assert.ok(!A.comprendreRecherche('rap concert', CTX).style.has('live'));
});

test('panel25 3 : boîtes de Cannes : nommées même fermées ce soir, statut honnête ; un pub n\'est pas une boîte ; /en/ aussi', () => {
  const idx = [
    { n: 'Barrel Pub', d: 'Pub · Cannes', u: 'clubs-bars/barrel-pub-cannes/', q: 'barrel pub cannes' },
    { n: 'BB Cannes', d: 'Bar à cocktails · Cannes', u: 'clubs-bars/bb/', q: 'bb cannes' },
    { n: 'Skyfall', d: 'Club · Cannes', u: 'clubs-bars/skyfall-cannes/', q: 'skyfall cannes', h: [{ j: [5, 6], de: '23:00', a: '05:00' }] },
    { n: 'Bisous Bisous', d: 'Club · Cannes', u: 'clubs-bars/bisous-bisous-cannes/', q: 'bisous bisous cannes', h: [{ j: [5, 6], de: '23:30', a: '05:00' }], so: [['2026-12-12', '23:30']] },
    { n: 'Le Six', d: 'Club · Nice', u: 'clubs-bars/le-six/', q: 'le six nice' },
  ];
  const ferme = () => ({ cls: 'ferme' });
  for (const q of ['club in cannes tonight', 'discoteca en cannes esta noche', 'boite de nuit cannes ce soir']) {
    const it = A.intentionLieu(q); assert.equal(it.type, 'club', q); assert.equal(it.ville, 'cannes', q); assert.equal(it.tard, false, `${q} : « de nuit » n'est pas « tard »`);
    const r = A.lieuxPourIntention(idx, it, q, 6, ferme);
    assert.deepEqual(r.lieux.map((x) => x.n), ['Skyfall', 'Bisous Bisous'], q); assert.equal(r.fermes, 2);
  }
  // Les ouvertes d'abord, puis les horaires inconnus, puis les fermées.
  const st = (x) => (x.n === 'Bisous Bisous' ? { cls: 'bientot' } : x.n === 'Skyfall' ? { cls: 'ferme' } : { cls: '' });
  const idx2 = [...idx, { n: 'Chrystie', d: 'Club · Cannes', u: 'c/', q: 'chrystie cannes' }];
  assert.deepEqual(A.lieuxPourIntention(idx2, A.intentionLieu('club cannes tonight'), 'club cannes tonight', 6, st).lieux.map((x) => x.n), ['Bisous Bisous', 'Chrystie', 'Skyfall']);
  // Prochaine soirée du lieu, à côté de son statut.
  assert.equal(A.texteProchaineLieu(idx[3], auj, 'fr', 'fr-FR'), 'Prochaine soirée : sam. 12 déc.');
  assert.equal(A.texteProchaineLieu(idx[3], auj, 'en', 'en-GB'), 'Next party: Sat 12 Dec');
  assert.equal(A.texteProchaineLieu(idx[2], auj, 'fr', 'fr-FR'), '');
  assert.match(app, /return st\.cls === 'soiree' \|\| !pr \? t2 : `\$\{t2\} · \$\{pr\}`;/);
  // Entrée : « boite de nuit cannes » → les seules boîtes de Cannes (filtre de la page), jamais Barrel Pub en premier.
  for (const q of ['boite de nuit cannes', 'nightclub in cannes', 'discoteca cannes']) {
    const cv = A.clubsDeLaVille(q); assert.ok(cv, q);
    assert.equal(A.lienClubsVille(cv, q), 'clubs-bars/?type=club#v-cannes', q);
    assert.equal(A.nomClubsVille(cv, q, 'fr'), 'Boîtes de nuit à Cannes');
  }
  assert.equal(A.nomClubsVille(A.clubsDeLaVille('nightclub in cannes'), 'nightclub in cannes', 'en'), 'Nightclubs in Cannes');
  assert.equal(A.lienClubsVille(A.clubsDeLaVille('bars cannes'), 'bars cannes'), 'clubs-bars/#v-cannes', 'bars : tous les lieux de la ville');
  assert.equal(A.lienClubsVille(A.clubsDeLaVille('clubs et bars cannes'.replace(' et ', ' ')), 'clubs bars cannes'), 'clubs-bars/#v-cannes');
  // La page /clubs-bars/?type=club#v-cannes revient sur la ville une fois les bars cachés (même code sur /en/ : PRE).
  assert.match(app, /const cible = ty && \/\^#v-\[a-z0-9-\]\+\$\/\.test\(location\.hash\) \? document\.getElementById\(location\.hash\.slice\(1\)\) : null;/);
  for (const page of ['clubs-bars/index.html', 'en/clubs-bars/index.html']) {
    const h = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8');
    assert.match(h, /data-type-lieu="club"/, page); assert.match(h, /id="v-cannes"/, page);
  }
});

test('panel25 4 : « jazz concert » / « concert jazz » : « Pas de « jazz » annoncé » avant les autres pistes', () => {
  for (const q of ['jazz concert', 'concert jazz']) {
    const r = A.chercherSoireesRech(ITEMS, q, CTX);
    assert.equal(r.raison, 'mots', q);
    // panel tour 32 (autres : metal et reggae sous « Autres pistes ») : les autres concerts, présentés comme tels.
    assert.equal(A.texteSansMot(r.c, r.raison, 'fr'), 'Pas de concert jazz annoncé pour l’instant ; autres concerts à venir :', q);
    assert.equal(A.texteSansMot(r.c, r.raison, 'en'), 'No jazz concert listed for now; other upcoming concerts:');
    const c = A.soireesCouche(ITEMS, q, { ...CTX, max: 50 });
    assert.deepEqual(ids(c), ids(r.liste)); assert.equal(c.raison, 'mots');
  }
  assert.equal(A.texteSansMot(A.comprendreRecherche('techno', CTX), '', 'fr'), '', 'rien de retiré : rien à dire');
  assert.equal(A.texteSansMot(A.comprendreRecherche('nightclub in cannes', CTX), 'mots', 'en'), '', 'un mot de lieu n\'est pas « annoncé »');
  // Couche : la phrase vient en premier (avant la rubrique « Les festivals » et les soirées).
  assert.match(app, /honnete\?\.info(?: \|\| RE_TENUE\.test\(` \$\{q\} `\))? \? infoDediee : sansMot \|\| infoDediee/); // panel tour 28 : réponse dédiée calculée une fois (reponseRecherche)
});

test('panel25 5 : un lieu avec une soirée à venir n\'est jamais « fermé jusqu\'au … » (Honey Club)', () => {
  const honey = { n: 'Honey Club', d: 'Club · Juan-les-Pins', u: 'clubs-bars/honey-club-juan-les-pins/', q: 'honey club juan les pins', so: [['2026-12-11', 'minuit'], ['2026-12-25', 'minuit']], ro: '04-01' };
  const plage = { n: 'Plage Beau Rivage', d: 'Restaurant · Nice', u: 'r/', q: 'plage beau rivage nice', ro: '12-18' };
  const passe = { n: 'Club Passé', d: 'Club · Nice', u: 'p/', q: 'club passe nice', so: [['2026-12-01', '23:00']], ro: '04-01' };
  const idx = A.indexSaison([honey, plage, passe], auj);
  assert.equal(idx[0].ro, undefined, 'Honey Club : deux soirées annoncées, pas « réouverture le 1 avril »');
  assert.equal(idx[1].ro, '12-18', 'une adresse hors saison sans soirée le reste');
  assert.equal(idx[2].ro, '04-01', 'une soirée passée ne rouvre pas le lieu');
  assert.deepEqual(A.ordreFermes([idx[1], idx[0]]).map((x) => x.n), ['Honey Club', 'Plage Beau Rivage']);
  assert.equal(A.texteProchaineLieu(idx[0], auj, 'fr', 'fr-FR'), 'Prochaine soirée : ven. 11 déc.');
  // Les trois chargements de l'index passent par indexSaison.
  assert.equal((app.match(/INDEX \|\|= indexSaison\(/g) || []).length, 3);
  // Données réelles du site : aucun lieu de l'index ne garde une réouverture avec une soirée à venir.
  const vrai = JSON.parse(readFileSync(new URL('../site/recherche.json', import.meta.url), 'utf8'));
  for (const x of A.indexSaison(vrai, auj)) assert.ok(!(x.ro && (x.so || []).some((y) => y[0] >= auj)), x.n);
});

test('panel25 6 : « jdt » = « je dis techno » ; « dernier bus nice » même réponse partout ; prix en arabe « 7,99 € »', () => {
  const soirees = [
    { id: 'after-nye', nom: 'After NYE 2027', jour: '2027-01-01', organisateur: 'Je Dis Techno', genres: 'techno' },
    { id: 'jdt-antre', nom: 'Hard techno', jour: '2026-12-10', organisateur: 'L’Antre', accroche: 'Hard techno et rave avec Je Dis Techno' },
    { id: 'nouvel-an-jdt', nom: 'Nouvel An Je Dis Techno After', jour: '2026-12-31', organisateur: 'Kosma Live Club' },
    { id: 'tocardise', nom: 'La Tocardise édition hard', jour: '2026-12-12', organisateur: 'Tocard' },
  ];
  const sg = siglesConnus(soirees);
  assert.equal(sg.get('jdt'), 'je dis techno');
  // Cartes de l'agenda (texteRechercheSoiree) et index de la loupe (indexSoirees) : le même sigle, pour les 3 soirées de Je Dis Techno.
  for (const s of soirees.slice(0, 3)) assert.match(` ${texteRechercheSoiree(s, undefined, 'fr', sg).replace(/[^a-z0-9]+/g, ' ')} `, / jdt /, s.id);
  assert.doesNotMatch(` ${texteRechercheSoiree(soirees[3], undefined, 'fr', sg)} `, / jdt /);
  const index = indexSoirees(soirees).map((x) => ({ ...x, s: ['techno'], j: x.j }));
  assert.deepEqual(A.soireesCouche(index, 'jdt', { ...CTX, max: 50 }).map((x) => x.u).sort(), ['after-nye', 'jdt-antre', 'nouvel-an-jdt']);
  // « dernier bus nice » : l'expression est lue (accès en bus), plus aucun mot « dernier » cherché dans les textes ; phrase honnête.
  const c = A.comprendreRecherche('dernier bus nice', CTX);
  assert.deepEqual(c.mots, []); assert.ok(c.acces.has('bus')); assert.ok(c.ville.has('nice'));
  for (const q of ['dernier bus nice', 'last bus nice', 'night bus', 'ultimo autobus nizza']) {
    const h = A.pistesHonnetes(q, 'fr'); assert.ok(h && /horaires des transports/.test(h.info), q); assert.equal(h.pages[0][0], 'bien-sortir/');
  }
  assert.match(A.pistesHonnetes('last bus nice', 'en').info, /^Teufy has no transport timetables/);
  // Couche et page : la même lecture et les mêmes étapes (comprendreRecherche + etapesRecherche) donnent les mêmes soirées.
  const items = [S('a', '2026-12-10'), S('b', '2026-12-11', { v: 'Cannes', f: 'cannes' }), S('dernier', '2026-12-27', { w: 'mansory muzik dernier nice' })];
  assert.deepEqual(ids(A.chercherSoireesRech(items, 'dernier bus nice', CTX).liste), ['a', 'dernier']);
  // L'index de la loupe porte les accès des cartes (data-acces) : « bus » filtre pareil avant et après Entrée.
  assert.deepEqual(indexSoirees([{ id: 'x', nom: 'X', jour: '2026-12-10', proches: { transports: [{ type: 'bus', m: 200 }] } }])[0].acc, ['bus']);
  // Prix : chiffres latins et virgule décimale en arabe, sur les cartes et dans la couche.
  assert.equal(new Intl.NumberFormat(localePrix('ar-u-nu-latn'), { minimumFractionDigits: 2 }).format(7.99), '7,99');
  assert.equal(new Intl.NumberFormat(A.localePrix('ar-u-nu-latn'), { minimumFractionDigits: 2 }).format(7.99), '7,99');
  assert.equal(A.localePrix('fr-FR'), 'fr-FR'); assert.equal(localePrix('en-GB'), 'en-GB');
});
