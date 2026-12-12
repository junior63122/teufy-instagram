// Panel tour 23 (09/12/2026), lot « recherche » : suite de la plainte réelle du directeur sur iPhone (la loupe doit comprendre les
// phrases tapées, et vite). Les panels critiques sont simulés : ce ne sont pas de vrais humains. Aucun réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCRIPT_COUCHE, coucheRecherche, indexSoirees, indexRecherche } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { comprendreRecherche, etapesRecherche, soireesRecherche, chercherSoireesRech, soireesCouche, prixMaxDe, prixDansMax, pucePrix, destinationEntree, intentionLieu, lieuxPourIntention, statutLieu, texteStatutLieu, pistesHonnetes };`)();
// Le texte tolérant aux fautes de la page (même fonction que les cartes de l'agenda), passé au moteur partagé.
const AIDES_LGBT = app.slice(app.indexOf('const RE_LGBT ='), app.indexOf('// (fin des aides de recherche LGBTQ+)'));
const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const { trouveTexte, motsUtiles, court } = new Function('norm', `${AIDES_LGBT}\n${app.slice(app.indexOf('  const proche = '), app.indexOf('  // Pertinence (08/12'))};return { trouveTexte, motsUtiles, court };`)(norm);

// Mercredi 9 décembre 2026, 20 h à Paris.
const auj = '2026-12-09';
const CTX = { auj, maintenant: Date.parse('2026-12-09T19:00:00Z'), trouveTexte, unSeulMot: (q) => motsUtiles(q).filter((m) => !court(m)).length === 1 };
const S = (u, j, o = {}) => ({ n: u, u, j, v: o.v || 'Nice', f: o.f || 'nice', s: o.s || [], q: o.q || `${u} nice`, w: o.w ?? (o.q || `${u} nice`), ...(o.p !== undefined ? { p: o.p } : {}), d: Date.parse(`${j}T21:00:00Z`), ...(o.x ? { x: 1 } : {}) });
const ITEMS = [
  S('la-spicy', '2026-12-12', { s: ['shatta', 'afro'], q: 'la spicy shatta dancehall nice', p: 15 }),
  S('honey', '2026-12-11', { s: ['afro', 'shatta'], q: 'honey club shafro shatta afro nice', p: 10 }),
  S('zona', '2026-12-18', { s: ['latino', 'shatta'], q: 'zona de perreo reggaeton shatta nice', p: 12 }),
  S('caribbean', '2026-12-26', { s: ['shatta'], q: 'caribbean royal shatta nice', p: 15.99 }),
  S('roller', '2026-12-10', { s: ['house'], q: 'roller disco gratuit nice', p: 0 }),
  S('expo', '2026-12-16', { s: ['house'], q: 'vernissage nice', p: 0 }),
  S('gratos-cannes', '2026-12-12', { v: 'Cannes', f: 'cannes', s: ['techno'], q: 'gratos cannes', p: 0 }),
  S('pony', '2026-12-12', { s: ['rap'], q: 'pony pony nice', p: 5 }),
  S('high-winter', '2026-12-17', { s: ['commercial'], q: 'high winter students teufyetudiant nice', p: 8 }),
  S('fac', '2026-12-11', { s: ['commercial'], q: 'soiree fac de medecine teufyetudiant nice', p: 10 }),
  S('brodinski', '2026-12-19', { s: ['techno'], q: 'brodinski frigo 16 nice techno', p: 20 }),
  S('techno-sam', '2026-12-12', { v: 'Toulon', f: 'var', s: ['techno'], q: 'techno toulon', p: 25 }),
  S('techno-jeu', '2026-12-10', { s: ['techno'], q: 'jeudi techno nice', p: 5 }),
];
const ids = (l) => l.map((x) => x.u).sort();

test('panel23 1 : la couche et la page après Entrée passent par le MÊME moteur (lecture de la phrase et élargissement)', () => {
  // La page (interpreter) et la couche (soireesCouche) appellent les mêmes fonctions, sans seconde lecture de la phrase.
  const interp = app.slice(app.indexOf('  function interpreter() {'), app.indexOf('  function sansFiltres() {'));
  assert.match(interp, /const c = comprendreRecherche\(etat\.q, /);
  assert.match(interp, /const etapes = etapesRecherche\(c\);/);
  assert.doesNotMatch(interp, /for \(const \[f, dico\] of Object\.entries\(SYN\)\)/, 'plus de seconde lecture dans la page');
  assert.match(app, /(?:const|let) soirees = soireesCouche\(SOIREES_IDX \|\| \[\], norm\(brut\), ctxSoirees\(\)\);/);
  assert.match(app, /trouveTexte, unSeulMot: \(x\) => motsUtiles\(x\)\.filter\(\(m\) => !court\(m\)\)\.length === 1/, 'même texte tolérant aux fautes que les cartes');
  // terrain 12/12/2026 : + la fin connue (e : spectacle, fin publiée), même champ que l'index de la couche
  assert.match(app, /return quandOk\(\{ j: c\.dataset\.jour, m: c\.dataset\.moment, d: debut\(c\)(?:, \.\.\.\(c\.dataset\.fin \? \{ e: finC\(c\) \} : \{\}\))? \}, etat, ctxQuand\);/, 'même règle de moment');
  // Les 2 chemins sur une liste de phrases : la couche montre les premières soirées de l'ensemble que la page affiche.
  for (const q of ['shatta', 'soiree gratuite', 'soiree gratuite a nice ce week-end', 'soiree etudiante jeudi', 'brodinsky', 'entre 10 et 20 euros', 'techno sabato', 'fiesta gratis', 'rap nice']) {
    const page = A.chercherSoireesRech(ITEMS, q, CTX).liste, couche = A.soireesCouche(ITEMS, q, { ...CTX, max: 50 });
    assert.deepEqual(ids(couche), ids(page), q);
  }
});

test('panel23 1 bis : un critère compris n\'est jamais perdu (gratuit, jour, style principal, faute de frappe)', () => {
  const r = (q) => A.chercherSoireesRech(ITEMS, q, CTX);
  // « shatta » : panel tour 24, une soirée appartient à TOUS ses styles (avant : seulement le style principal, Honey et Zona perdus) ;
  // le même ensemble dans la couche et après Entrée (test 1). Le style principal passe en tête par le tri (panel24-recherche).
  assert.deepEqual(ids(r('shatta').liste), ['caribbean', 'honey', 'la-spicy', 'zona']);
  // « soirée gratuite » : toutes les soirées gratuites, pas le mot « gratuite » cherché comme texte (avant : 1 contre 13).
  assert.deepEqual(ids(r('soiree gratuite').liste), ['expo', 'gratos-cannes', 'roller']);
  // « soirée gratuite à Nice ce week-end » : rien de gratuit à Nice ce week-end → la date s'élargit, le gratuit reste (jamais payant).
  const g = r('soiree gratuite a nice ce week-end');
  assert.equal(g.raison, 'date'); assert.ok(g.liste.length && g.liste.every((x) => x.p === 0 && x.f === 'nice'), JSON.stringify(ids(g.liste)));
  // « soirée étudiante jeudi » : jeudi 10 sans soirée étudiante → le jeudi suivant (17), le thème et le jour restent.
  const e = r('soiree etudiante jeudi');
  assert.deepEqual(ids(e.liste), ['high-winter']); assert.equal(e.o.quand, 'jourSem');
  // « brodinsky » (faute) : trouvé comme sur la page (tolérance aux fautes).
  assert.deepEqual(ids(r('brodinsky').liste), ['brodinski']);
  // Prix maximum jamais retiré.
  assert.ok(r('soiree moins de 12 euros').liste.every((x) => x.p < 12));
});

test('panel23 3 : « entre 10 et 20 euros » est une fourchette de prix, pas le jeudi 10', () => {
  assert.deepEqual(A.prixMaxDe('entre 10 et 20 euros'), { max: 20, incl: true, texte: 'entre 10 et 20 euros', min: 10 });
  assert.equal(A.prixMaxDe('between 10 and 20 euros').min, 10);
  assert.equal(A.prixMaxDe('tra 10 e 20 euro').max, 20);
  assert.equal(A.prixMaxDe('entre 10 y 20 €').max, 20);
  assert.equal(A.prixMaxDe('10-20€').min, 10);
  assert.equal(A.prixMaxDe('de 18 a 25 ans'), null, 'un âge n\'est pas un prix');
  const c = A.comprendreRecherche('entre 10 et 20 euros', CTX);
  assert.equal(c.quand, null, 'aucune date lue'); assert.equal(c.date, '');
  const l = A.chercherSoireesRech(ITEMS, 'entre 10 et 20 euros', CTX).liste;
  assert.ok(l.length && l.every((x) => x.p >= 10 && x.p <= 20), JSON.stringify(ids(l)));
  assert.equal(A.prixDansMax(5, A.prixMaxDe('entre 10 et 20 euros')), false);
  assert.equal(A.pucePrix('fr', A.prixMaxDe('entre 10 et 20 euros')), 'De 10 à 20 €');
  // Couche : prix à la française (Intl, comme les cartes), morceaux isolés pour l'arabe, flèche dans le sens de lecture.
  // Panel tour 25 : même format, chiffres latins et virgule décimale en arabe (localePrix, comme les cartes).
  assert.match(app, /new Intl\.NumberFormat\(localePrix\(T\.locale \|\| 'fr-FR'\), \{ maximumFractionDigits: 2, minimumFractionDigits: Number\.isInteger\(p\) \? 0 : 2 \}\)/);
  assert.doesNotMatch(app, /: `\$\{x\.p\} €`/, 'plus de « 15.99 € »');
  assert.match(app, /<bdi>\$\{echapper\(x\)\}<\/bdi>/);
  assert.match(app, /\$\{RTL \? '←' : '→'\}/);
});

test('panel23 4 : jours, gratuit, manger et « après la boîte » en italien et en espagnol', () => {
  const sab = A.comprendreRecherche('techno sabato', CTX);
  assert.equal(sab.quand, 'date'); assert.equal(sab.date, '2026-12-12'); assert.ok(sab.style.has('techno'));
  assert.equal(A.comprendreRecherche('fiesta viernes', CTX).date, '2026-12-11');
  assert.equal(A.comprendreRecherche('festa domani', CTX).date, '2026-12-10');
  const f = A.comprendreRecherche('fiesta gratis', CTX);
  assert.equal(f.prix, 'gratuit'); assert.deepEqual(f.mots, [], '« fiesta » ne filtre plus le texte');
  assert.deepEqual(ids(A.chercherSoireesRech(ITEMS, 'fiesta gratis', CTX).liste), ['expo', 'gratos-cannes', 'roller']);
  assert.equal(A.comprendreRecherche('serata gratuita', CTX).prix, 'gratuit');
  for (const q of ['dove mangiare dopo la discoteca a Nizza', 'donde comer despues de la discoteca', 'où manger après la boîte', 'eat after the club']) assert.equal(A.destinationEntree(q), 'manger-tard/', q);
  assert.equal(A.destinationEntree('comer esta noche'), null);
  assert.equal(A.intentionLieu('dove mangiare dopo la discoteca').type, 'resto', 'des adresses où manger, pas des clubs');
  const IDX = [{ n: 'Club', d: 'Club · Nice', q: 'club nice' }, { n: 'Diva', d: 'Restaurant · Nice', q: 'diva nice restaurant' }, { n: 'Bosphore', d: 'Manger tard · Nice', q: 'bosphore nice kebab manger tard' }];
  assert.deepEqual(A.lieuxPourIntention(IDX, A.intentionLieu('dove mangiare dopo la discoteca a nizza'), 'dove mangiare dopo la discoteca a nizza').lieux.map((x) => x.n), ['Bosphore']);
  assert.deepEqual(A.lieuxPourIntention(IDX, A.intentionLieu('dove mangiare dopo la discoteca'), 'dove mangiare dopo la discoteca').lieux, []);
  assert.ok(A.comprendreRecherche('fiesta en niza', CTX).ville.has('nice'));
});

test('panel23 2 : « ouvert tard », « ce soir » : seulement les lieux ouverts ce soir d\'après leurs horaires, avec l\'heure', () => {
  const inst = { jour: 3, min: 21 * 60, mmjj: '12-09' }; // mercredi 21 h
  const st = (x) => (x.h ? A.statutLieu({ plages: x.h }, inst) : { cls: '' });
  const INDEX = [
    { n: 'Bar Tôt', d: 'Bar · Cannes', u: 'a/', q: 'bar tot cannes', h: [{ j: [3], de: '18:00', a: '23:00' }] },
    { n: 'Bar Tard', d: 'Bar · Cannes', u: 'b/', q: 'bar tard cannes', h: [{ j: [3], de: '18:00', a: '02:30' }] },
    { n: 'Bar Fermé', d: 'Bar · Cannes', u: 'c/', q: 'bar ferme cannes', h: [{ j: [5, 6], de: '22:00', a: '05:00' }] },
    { n: 'Bar Inconnu', d: 'Bar · Cannes', u: 'd/', q: 'bar inconnu cannes' },
  ];
  const it = A.intentionLieu('bar ouvert tard cannes');
  assert.equal(it.ceSoir, true);
  const r = A.lieuxPourIntention(INDEX, it, 'bar ouvert tard cannes', 8, st);
  assert.deepEqual(r.lieux.map((x) => x.n), ['Bar Tard', 'Bar Tôt', 'Bar Inconnu'], 'fermé retiré, le plus tardif d\'abord, inconnu en dernier');
  assert.equal(A.texteStatutLieu(r.statuts.get(INDEX[1]), TXT.fr.js, 'fr'), 'Ouvert maintenant · jusqu\'à 2h30');
  assert.equal(r.statuts.get(INDEX[3]).cls, '', 'sans horaires : rien de deviné');
  assert.match(app, /texteCouche\('sansHoraire', L\)/, 'sans horaire connu : on le dit');
  // Sans « ce soir / ouvert / tard », aucune coupe (« boîte de nuit nice » n'est pas « ouvert ce soir »).
  assert.equal(A.intentionLieu('boite de nuit nice').ceSoir, false);
  assert.equal(A.lieuxPourIntention(INDEX, A.intentionLieu('bar cannes'), 'bar cannes', 8, st).lieux.length, 4);
  // L'index des lieux porte les horaires publiés (mêmes plages que la fiche), jamais inventés.
  const [l] = indexRecherche({ lieux: [{ slug: 'x', nom: 'X', ville: 'Nice', type: 'bar', details: { horaires: 'mer–sam 18h–2h' } }] });
  assert.ok(Array.isArray(l.h) && l.h.length, JSON.stringify(l));
  const [l2] = indexRecherche({ lieux: [{ slug: 'y', nom: 'Y', ville: 'Nice', type: 'bar' }] });
  assert.equal(l2.h, undefined);
});

test('panel23 5 : couche accessible (focus piégé, fond inerte, focus rendu à la loupe, annonce courte, Rubriques une fois)', () => {
  assert.match(SCRIPT_COUCHE, /e\.inert=true;e\.setAttribute\('aria-hidden','true'\)/, 'page de derrière inerte');
  assert.match(SCRIPT_COUCHE, /if\(e\.key==='Escape'\)\{e\.preventDefault\(\);fermer\(\);return\}/);
  assert.match(SCRIPT_COUCHE, /e\.shiftKey&&\(a===p\|\|!c\.contains\(a\)\)\)\{e\.preventDefault\(\);u\.focus\(\)\}/, 'Maj+Tab reste dans la couche');
  assert.match(SCRIPT_COUCHE, /o\.focus\(\{preventScroll:true\}\)/, 'focus rendu à la loupe');
  // Faux document : ouvrir rend le reste inerte, fermer le rend actif et redonne le focus à la loupe.
  let gestion = null, clavier = null;
  const enfants = [], html = { classList: { add() {}, remove() {} } };
  const champ = { focus() {} }, couche = { hidden: true, querySelectorAll: () => [], contains: () => false };
  const loupe = { closest: (s) => (s === '[data-chercher],a.loupe' ? loupe : null), focus(o) { loupe.focusAvec = o; } };
  const el = () => { const e = { tagName: 'DIV', inert: false, attrs: {}, setAttribute(k, v) { e.attrs[k] = v; }, removeAttribute(k) { delete e.attrs[k]; } }; return e; };
  enfants.push(couche, el(), el());
  const doc = { documentElement: html, body: { children: enfants }, activeElement: null, contains: () => true,
    addEventListener: (t, f) => { if (t === 'click') gestion = f; if (t === 'keydown') clavier = f; }, getElementById: (id) => ({ 'couche-rech': couche, 'couche-q': champ }[id]) };
  const win = {};
  new Function('document', 'window', SCRIPT_COUCHE)(doc, win);
  gestion({ target: loupe, preventDefault() {}, stopPropagation() {}, button: 0 });
  assert.equal(couche.hidden, false);
  assert.ok(enfants.slice(1).every((e) => e.inert && e.attrs['aria-hidden'] === 'true'));
  clavier({ key: 'Escape', preventDefault() {} });
  assert.equal(couche.hidden, true);
  assert.ok(enfants.slice(1).every((e) => !e.inert && !e.attrs['aria-hidden']));
  assert.deepEqual(loupe.focusAvec, { preventScroll: true }, 'focus rendu à la loupe qui l\'a ouverte');
  // aria-live seulement sur une phrase courte, pas sur toute la liste.
  const h = coucheRecherche({ t: TXT.fr, lang: 'fr' });
  assert.match(h, /<div class="couche-res"><\/div><p class="couche-statut vh" role="status"><\/p>/);
  assert.doesNotMatch(h, /couche-res" aria-live/);
  // Panel tour 26 : la phrase courte vient de texteAnnonceCouche (nombre de résultats qui correspondent, ou phrase honnête).
  assert.match(app, /annoncer\(texteAnnonceCouche\(\{ soirees: soirees\.total \?\? soirees\.length, /);
  assert.match(app, /if \(n\) parts\.push\(accordResultats\(texteCouche\('nres', L\)\.replace\('\{n\}', n\), n\)\);/);
  // « Pas de réponse directe » seulement quand aucune rubrique n'est proposée ; jamais deux blocs « Rubriques ».
  assert.match(app, /\+ \(vide && !pages\.length \? /);
});

test('panel23 6 : vignette de l\'affiche dans la couche quand elle existe (240 px déjà produite), sinon rien', () => {
  const s = { id: 'x-2026-12-12', nom: 'CARIBBEAN ROYAL 2027', ville: 'Nice', jour: '2026-12-12', debut: '2026-12-12T21:00:00.000Z', filtreVille: 'nice', styles: ['shatta'], genres: 'Shatta', affiche: 'site/affiches/n-existe-pas.jpg', prix: 15.99 };
  const [x] = indexSoirees([s]);
  assert.equal(x.f, 'nice'); assert.deepEqual(x.s, ['shatta']); assert.equal(x.d, Date.parse(s.debut)); assert.equal(x.x, 1);
  assert.equal(x.a, undefined, 'vignette absente du disque : pas de vignette');
  assert.match(x.w, /shatta/);
  assert.match(app, /<img class="couche-vignette" src="\$\{echapper\(img\)\}" alt="" width="40" height="50" loading="lazy"/);
});

test('panel23 7 : sans réponse, une piste honnête (arnaque, enfants, spectacle, concert)', () => {
  const p = (q, L = 'fr') => A.pistesHonnetes(q, L);
  assert.deepEqual(p('is teufy a scam', 'en').pages.map((x) => x[0]), ['a-propos/', 'bien-sortir/']);
  assert.match(p('what to do with kids in nice', 'en').info, /not activities for kids/);
  assert.equal(p('what to do with kids in nice', 'en').pages[0][0], 'activites/');
  assert.match(p('spectacle cabaret').info, /pas encore de rubrique/);
  assert.equal(p('concert jazz').pages[0][0], 'festivals/');
  assert.equal(p('techno nice'), null);
  for (const L of ['fr', 'en', 'it', 'es', 'zh', 'ar']) assert.ok(p('arnaque', L).pages.every(([, n]) => n && n.length > 3), L);
  // Aucun « 18 ans » affirmé : la FAQ ne le dit pas.
  assert.doesNotMatch(JSON.stringify(p('kids', 'fr')), /18/);
});
