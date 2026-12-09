// Panel tour 22 (09/12/2026), lot « recherche » : plainte réelle du directeur sur iPhone (« on ne peut pas rechercher un événement,
// un bar ou une boîte en le tapant dans la loupe ; avant on pouvait taper une phrase »). Une correction = un test. Aucun réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCRIPT_COUCHE, coucheRecherche, texteRechercheSoiree, indexSoirees, pourTests as P } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { intentionLieu, lieuxPourIntention, destinationEntree, prixMaxDe, prixDansMax, pucePrix, soireesCouche, villeAilleurs, pistesPages, raccourciSeul, raccourcisRecherche };`)();
const t = TXT.fr;
const INDEX = [
  { n: 'Bäzäär Cannes', d: 'Bar · Cannes', u: 'clubs-bars/bazaar-cannes-cannes/', q: 'bazaar cannes cannes' },
  { n: 'Skyfall', d: 'Club · Cannes', u: 'clubs-bars/skyfall-cannes/', q: 'skyfall cannes' },
  { n: 'Late Bar', d: 'Bar · Cannes', u: 'clubs-bars/late-bar-cannes/', q: 'late bar cannes', a: 1 },
  { n: 'Le Swing', d: 'Bar · Nice', u: 'clubs-bars/le-swing-nice/', q: 'le swing nice gay lgbt lgbtq queer' },
  { n: 'Le Six', d: 'Club · Nice', u: 'clubs-bars/le-six-nice/', q: 'le six nice gay lgbt lgbtq queer' },
  { n: 'Trafalbar', d: 'Bar à cocktails · Nice', u: 'clubs-bars/trafalbar-nice/', q: 'trafalbar nice' },
  { n: 'High Club', d: 'Club · Nice', u: 'clubs-bars/high-club-nice/', q: 'high club nice' },
  { n: 'Gioia', d: 'Resto du soir · Nice', u: 'ce-soir/#resto-soir', q: 'gioia nice restaurant resto' },
  { n: 'Sushi Shop', d: 'Resto du soir · Antibes', u: 'ce-soir/#resto-soir', q: 'sushi shop antibes sushi restaurant resto' },
  { n: 'Pulcinella', d: 'Resto du soir · Antibes', u: 'ce-soir/#resto-soir', q: 'pulcinella antibes pizzeria restaurant resto' },
];

// --- 1 et 2. La loupe ouvre la recherche sur place, focus DANS le geste (iOS) ---------------------------------------------------
test('panel22 1 : la loupe ouvre la couche de recherche sur place et donne le focus de façon synchrone dans le clic', () => {
  // Faux document : on récupère le gestionnaire de clic posé par le script de l'en-tête.
  let gestion = null; const html = { classList: { add() {}, remove() {} } };
  const champ = { focus() { champ.focusEtat = couche.hidden === false; champ.appels = (champ.appels || 0) + 1; } };
  const couche = { hidden: true }, menu = { hidden: false };
  const doc = { documentElement: html, addEventListener: (type, f, capture) => { if (type === 'click') { gestion = f; assert.equal(capture, true, 'phase de capture'); } },
    getElementById: (id) => ({ 'couche-rech': couche, 'couche-q': champ, menu }[id]) };
  const win = {};
  new Function('document', 'window', `${SCRIPT_COUCHE.replace(/^\(function\(\)\{var d=document;/, '(function(){var d=document;')}`)(doc, win);
  assert.ok(gestion, 'gestionnaire de clic posé dès l\'en-tête');
  const lien = { closest: (s) => (s === '[data-chercher],a.loupe' ? lien : null) };
  let empeche = false, arrete = false;
  gestion({ target: lien, preventDefault: () => { empeche = true; }, stopPropagation: () => { arrete = true; }, button: 0 });
  // Tout est fait PENDANT le clic (aucune attente) : couche visible, menu refermé, champ focalisé, lien non suivi.
  assert.equal(couche.hidden, false); assert.equal(menu.hidden, true);
  assert.equal(champ.appels, 1); assert.equal(champ.focusEtat, true, 'focus donné après que la couche est visible');
  assert.ok(empeche && arrete, 'la page n\'est pas rechargée (avant : /#recherche rechargeait l\'accueil)');
  // Ctrl / Cmd + clic : lien normal (nouvel onglet).
  couche.hidden = true; empeche = false;
  gestion({ target: lien, ctrlKey: true, preventDefault: () => { empeche = true; }, stopPropagation() {}, button: 0 });
  assert.equal(couche.hidden, true); assert.equal(empeche, false);
});

test('panel22 1 bis : la couche est dans chaque page (formulaire vers l\'accueil, sans JS le lien garde son href), script autorisé par la CSP', () => {
  assert.doesNotMatch(SCRIPT_COUCHE, /setTimeout|scrollIntoView|requestAnimationFrame/, 'aucune attente ni défilement avant le focus');
  assert.match(site, /'sha256-\$\{HASH_COUCHE\}'/);
  assert.match(site, /<script>\$\{SCRIPT_COUCHE\}<\/script>/);
  assert.match(site, /<body>\n\$\{coucheRecherche\(\{ t, lang, accueil \}\)\}/, 'couche au tout début du corps : utilisable au premier appui');
  const h = coucheRecherche({ t, lang: 'fr', accueil: '../../' });
  assert.match(h, /<div class="couche-rech" id="couche-rech" role="dialog" aria-modal="true"[^>]* hidden>/);
  assert.match(h, /<form class="couche-tete" action="\.\.\/\.\.\/" method="get" role="search">/);
  assert.match(h, /<input id="couche-q" type="search" name="q"[^>]*enterkeyhint="search"/);
  // Les liens de la loupe gardent leur adresse (sans JavaScript, ils marchent comme avant).
  assert.match(site, /class="tete-btn seul-mobile" href="\$\{agendaIci \? '' : accueil\}#recherche" data-chercher/);
  // Style : jamais affichée quand elle est cachée ; champ de 16 px au moins (Safari ne zoome pas).
  assert.match(css, /\.couche-rech:not\(\[hidden\]\)\{position:fixed;inset:0/);
  assert.match(css, /\.couche-tete input\{[^}]*font-size:1rem/);
  // app.js : résultats instantanés depuis l'index léger chargé à la demande ; l'ancien chemin (recharger l'accueil) seulement sans couche.
  assert.match(app, /fetch\(`\$\{RACINE\}site\/recherche-soirees\.json`\)/);
  assert.match(app, /window\.teufyCouche = \(\) => \{ rendre\(\); charger\(\)\.then\(rendre\); \}/);
  assert.match(app, /if \(location\.hash === '#recherche' && !ouvrirCouche\(\)\) allerRecherche\(false\);/);
});

// --- 3. Une phrase qui cherche un lieu mène aux lieux, en tête ---------------------------------------------------------------------
test('panel22 3 : « bar ouvert tard Cannes », « boite ce soir nice », « bar lgbt nice », « sushi Antibes » : les lieux', () => {
  const l = (q) => A.lieuxPourIntention(INDEX, A.intentionLieu(q), q);
  const tard = l('bar ouvert tard Cannes').lieux.map((x) => x.n);
  assert.deepEqual(tard, ['Late Bar', 'Bäzäär Cannes'], 'les bars de Cannes, celui qui ferme au petit matin d\'abord, aucune boîte');
  assert.deepEqual(l('boite ce soir nice').lieux.map((x) => x.n).sort(), ['High Club', 'Le Six']);
  assert.deepEqual(l('bar lgbt nice').lieux.map((x) => x.n), ['Le Swing', 'Le Six'], 'seulement les lieux marqués par leurs sources');
  assert.deepEqual(l('bar lgbt cannes').lieux, [], 'jamais deviné');
  assert.deepEqual(l('sushi Antibes').lieux.map((x) => x.n), ['Sushi Shop']);
  const repli = l('ramen Antibes'); assert.equal(repli.repli, true, 'pas de ramen connu : les restos d\'Antibes, en le disant');
  assert.deepEqual(l('bar à cocktails nice').lieux.map((x) => x.n)[0], 'Trafalbar');
  assert.equal(A.intentionLieu('soirée étudiante jeudi'), null);
  assert.equal(A.intentionLieu('club techno cannes vendredi').soiree, true, 'une soirée dans un club : les soirées restent en tête');
  // Après Entrée : le bloc des lieux passe AVANT les soirées et on y défile.
  assert.match(app, /const enTete = !!\(parIntention\.lieux\.length && !it\.soiree\);/);
  assert.match(app, /if \(enTete\) \{ const liste = document\.querySelector\('\.liste'\); const ref = liste && \[\.\.\.liste\.parentElement\.children\]\.find\(\(e\) => e\.id === 'rac-res' \|\| e\.classList\.contains\('compris'\) \|\| e === liste\);/);
  // Panel tour 24 : on défile vers le PREMIER de ces blocs dans l'ordre de la page (les lieux en tête quand ils y sont).
  assert.match(app, /const vus = \['#reponse-res', '#autres-res\.en-tete', '\.compris', '#rac-res', '#aucune', '\.liste'\]/);
  assert.match(app, /DOCUMENT_POSITION_FOLLOWING/);
  assert.match(css, /#autres-res\{scroll-margin-top:calc\(var\(--barre\) \+ 12px\)\}/);
});

test('panel22 3 bis : manger la nuit → /manger-tard/ ; « restaurant » → /restaurants/', () => {
  for (const q of ['kebab à 3h à Nice', 'où manger après la boîte', 'manger à 3h', 'eat after the club']) assert.equal(A.destinationEntree(q), 'manger-tard/', q);
  for (const q of ['sushi Antibes', 'pizza', 'restaurant', 'techno 3 decembre']) assert.equal(A.destinationEntree(q), null, q);
  assert.equal(A.raccourciSeul('restaurant', A.raccourcisRecherche('fr')), 'restaurants/');
  // Entrée (couche, champ de l'accueil, champ de l'agenda) passe par la même règle.
  assert.equal((app.match(/\|\| destinationEntree\(norm\(/g) || []).length, 1); assert.equal((app.match(/if \(allerRubrique\(/g) || []).length, 3); // panel tour 31 : une seule fonction
});

// --- 4. Prix maximum ---------------------------------------------------------------------------------------------------------------
test('panel22 4 : « moins de 30 euros », « under 50 euros », « - de 20 € », « max 15€ » : vrai filtre de prix, jamais plus cher', () => {
  assert.deepEqual(A.prixMaxDe('nouvel an moins de 30 euros'), { max: 30, incl: false, texte: 'moins de 30 euros' });
  assert.equal(A.prixMaxDe('new years eve party monaco under 50 euros').max, 50);
  assert.equal(A.prixMaxDe('- de 20 €').max, 20);
  assert.deepEqual(A.prixMaxDe('max 15€'), { max: 15, incl: true, texte: 'max 15 euros' });
  assert.equal(A.prixMaxDe('nouvel an nice 50 euros max').max, 50);
  for (const q of ['soirée 18 ans', 'moins de 25 ans', 'after - 6h', 'techno 31', 'frigo 16']) assert.equal(A.prixMaxDe(q), null, q);
  const pm = A.prixMaxDe('moins de 30 euros');
  assert.equal(A.prixDansMax(25, pm), true); assert.equal(A.prixDansMax(55, pm), false); assert.equal(A.prixDansMax(30, pm), false);
  assert.equal(A.prixDansMax('', pm), false, 'prix inconnu : pas affiché comme « moins de 30 € »');
  assert.equal(A.prixDansMax(15, A.prixMaxDe('max 15€')), true);
  assert.equal(A.pucePrix('fr', pm), 'Moins de 30 €');
  // Le filtre est appliqué au comptage et à l'affichage, et n'est jamais retiré quand la recherche s'élargit (variable à part).
  assert.match(app, /&& prixDansMax\(p, prixMaxTape\) && momentOk\(c\) && accesOk\(c\); \}\)\.length;/);
  assert.match(app, /&& prixDansMax\(p, prixMaxTape\)\n\s+&& momentOk\(c\) && accesOk\(c\);/);
  assert.match(app, /prixMaxTape \? pucePrix\(langueCourte\(\), prixMaxTape\) : ''/);
});

// --- 5. Thèmes gardés, afters, autre ville ----------------------------------------------------------------------------------------
test('panel22 5 : « soirée étudiante jeudi » garde le thème en élargissant la date ; « after » ; une autre ville que la page', () => {
  const f = app.slice(app.indexOf('const etapes = ['), app.indexOf('let choisi = null;'));
  const iTheme = f.indexOf("q: themes.join(' '), quand: quand === 'soir'"), iSansTheme = f.indexOf("[{ ...base, q: '', quand: quand === 'soir'");
  assert.ok(iTheme > 0 && iTheme < iSansTheme, 'le thème est gardé avant d\'être retiré');
  assert.match(app, /teufyafter:after\|afters\|/);
  // Panel tour 23 : prix lu dans comprendreRecherche (partagée couche / page), puis posé comme filtre de la page.
  assert.match(app, /if \(pm\) \{ prixMax = pm; lu\.push\(pm\.texte\);/);
  assert.match(app, /if \(c\.prixMax\) prixMaxTape = c\.prixMax;/);
  const S = [{ n: 'Karaoké', u: 'k', j: '2026-12-13', v: 'Nice', q: 'karaoke nice' }, { n: 'K-NET After', u: 'a', j: '2026-12-13', v: 'Nice', q: 'k net after nice teufyafter' },
    { n: 'Soirée BDE', u: 'e', j: '2026-12-17', v: 'Nice', p: 8, q: 'soiree bde nice teufyetudiant' }, { n: 'Gala', u: 'g', j: '2026-12-17', v: 'Cannes', p: 55, q: 'gala cannes' }];
  assert.deepEqual(A.soireesCouche(S, 'after ce dimanche', { auj: '2026-12-09' }).map((x) => x.u), ['a']);
  assert.deepEqual(A.soireesCouche(S, 'soirée étudiante jeudi', { auj: '2026-12-09' }).map((x) => x.u), ['e']);
  assert.deepEqual(A.soireesCouche(S, 'soirée moins de 30 euros', { auj: '2026-12-09' }).map((x) => x.u), ['e'], 'jamais plus cher');
  assert.deepEqual(A.soireesCouche(S, 'gala cannes', { auj: '2026-12-09' }).map((x) => x.u), ['g']);
  const SYN = { nice: 'nice', cannes: 'cannes', monaco: 'monaco' };
  assert.equal(A.villeAilleurs('bar ouvert tard cannes', ['nice', 'nice'], SYN), 'cannes');
  assert.equal(A.villeAilleurs('techno nice', ['nice'], SYN), null);
  assert.match(app, /if \(!estAccueil\(document\) && villeAilleurs\(norm\(c\.value\)/);
});

// --- 6. Organisateur dans l'index ---------------------------------------------------------------------------------------------
test('panel22 6 : « Reggae Lovers 06 », « Maison Alexia » : l\'organisateur crédité est cherché (agenda et loupe)', () => {
  const s = { id: 'reggae-2026-12-12', nom: 'Sound System', lieu: 'Le Ketje', ville: 'Nice', jour: '2026-12-12', debut: '2026-12-12T21:00:00.000Z', organisateur: 'Reggae Lovers 06', instagram: 'maisonalexia', styles: ['shatta'], tags: [], genres: 'Reggae', accroche: '', prix: 10 };
  assert.match(texteRechercheSoiree(s), /reggae lovers 06/);
  const [x] = indexSoirees([s]);
  assert.equal(x.u, 'reggae-2026-12-12'); assert.equal(x.p, 10);
  assert.match(x.q, /^sound system le ketje nice reggae lovers 06 maisonalexia/, 'organisateur au début : jamais coupé');
  const carte = P.carte({ ...s, filtreVille: 'nice', offres: [], artistes: [], url: '' }, { t, base: '', lang: 'fr' });
  assert.match(carte, /data-q="[^"]*reggae lovers 06/);
  assert.match(site, /writeFile\(path\.join\(SITE, 'recherche-soirees\.json'\), JSON\.stringify\(indexSoirees\(soirees\)\)\)/);
});

// --- 7. Jamais d'impasse ----------------------------------------------------------------------------------------------------------
test('panel22 7 : sans résultat, toujours une piste vers une page ; « appuie sur Entrée » ne reste plus affiché', () => {
  assert.deepEqual(A.pistesPages('fr').map((x) => x[0]), ['clubs-bars/', 'after/', 'restaurants/', 'manger-tard/'] /* ordre changé au panel tour 30 (lieux de sortie d'abord) */);
  assert.ok(A.pistesPages('en').every(([, n]) => n && !/^[a-z-]+\/$/.test(n)), 'libellés traduits');
  const sugg = app.slice(app.indexOf('async function suggestions(champ)'), app.indexOf('function interpreter()'));
  assert.doesNotMatch(sugg, /texteSugg\('vide'/, 'plus de « Nothing yet: press Enter »');
  assert.match(app, /pistesPages\(L\)\.map\(\(\[u, n\]\) => `<a class="puce"/, 'pistes sous « Aucune soirée »');
  const aller = app.slice(app.indexOf('function allerResultats()'), app.indexOf('const SYN = {'));
  assert.match(aller, /document\.querySelectorAll\('\.sugg'\)\.forEach\(\(p\) => \{ p\.hidden = true; \}\);/);
});
