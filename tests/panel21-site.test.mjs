// Panel tour 21 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, duSoir, enJournee, motsDomaines, lieuVignette } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const t = TXT.fr;
const S = (o = {}) => ({ id: 'essai-2026-12-12', nom: 'Essai', debut: '2026-12-12T19:30:00.000Z', jour: '2026-12-12', lieu: 'Lieu Sans Photo Connue', ville: 'Nice', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], ...o });
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { ordreSuite, jourDuMois, pisteRecherche, RE_CUISINE_MOT, masquerFermes, rangNom, demarrerApresChargement };`)();
// Règles CSS d'un sélecteur exact (dans un @media ou non).
const regles = (sel) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').map((x) => x.trim()).includes(sel)).map((m) => m[2]);
const C = (id, jour, debut, visuel, href) => ({ id, dataset: { jour, debut, ...(visuel ? { visuel: '1' } : {}) }, querySelector: () => ({ textContent: id, getAttribute: () => href || `/soiree/${id}/` }) });

test('panel21 1 : ordinateur : une carte courte n\'est jamais étirée à la hauteur de sa voisine (plus de crème vide)', () => {
  // La grille et la journée courte alignent leurs cartes en haut ; aucune règle ne remet l'étirement sur les cartes de soirée.
  assert.ok(regles('.grille').some((d) => /align-items:start/.test(d)));
  assert.ok(regles('.jour.jour-court').some((d) => /align-items:start/.test(d)));
  const apres21 = css.slice(css.indexOf('.grille,.jour.jour-court{align-items:start}'));
  assert.ok(apres21.length > 100, 'bloc du tour 21 présent');
  // 20/12/2026 : seule exception, la rangée complétée par le panneau « week-end » (.carte-suggestion, 1 ou 2 soirées) : la carte courte
  // laissait un trou noir de 283 px (contrôle qualité). Elle prend la hauteur de la rangée, mais c'est sa zone d'affiche qui s'allonge
  // (fond flou), jamais le bloc crème : vérifié juste en dessous. Toute autre règle d'étirement reste interdite.
  const horsSugg = apres21.replace(/\.grille:has\(> ?\.carte-suggestion\)[^{}]*\{[^{}]*\}/g, '');
  assert.doesNotMatch(horsSugg, /\.grille[^{}]*\{[^{}]*align-(?:items|self):stretch/, 'rien ne remet l\'étirement après le tour 21');
  assert.match(css, /\.grille:has\(> ?\.carte-suggestion\) ?> ?\.carte ?> ?\.affiche\{flex:1 0 auto\}/);
  assert.match(css, /\.grille:has\(> ?\.carte-suggestion\) ?> ?\.carte ?> ?\.infos\{flex-grow:0\}/);
  assert.ok(regles('.grille>.carte:not(.solo-large):not(.vedette):has(>.affiche.sans>.vtypo)').every((d) => !/align-self:stretch/.test(d)));
});

test('panel21 2 : bandeau du billet texte : le jour n\'est plus écrit deux fois ; journée d\'une seule soirée : tuile étroite', () => {
  assert.ok(regles('.grille .carte:not(.solo-large):not(.vedette)>.affiche.sans>.vtypo .vt-num').some((d) => /display:none!important/.test(d)));
  assert.ok(regles('.grille .carte:not(.solo-large):not(.vedette)>.affiche.sans>.vtypo .vt-date').some((d) => /max-width:none/.test(d)));
  // La date longue contient déjà le numéro du jour : le grand chiffre (vt-num) était un doublon.
  P.vignetteTexte(true);
  let html; try { html = P.carte(S({ nom: 'Mansory Muzik', debut: '2026-12-27T04:00:00.000Z', jour: '2026-12-27' }), { t, base: '', lang: 'fr' }); } finally { P.vignetteTexte(false); }
  const date = (html.match(/<span class="vt-date">([^<]*)/) || [])[1] || '';
  assert.match(date, /27/, 'la date longue porte le jour');
  assert.ok(regles('.jour.jour-court:has(>.grille>.carte.solo-large)').some((d) => /grid-template-columns:minmax\(0,220px\)/.test(d)));
});

test('panel21 3 : recherche : un nombre qui fait partie d\'un nom connu n\'est pas une date ; « le 109 » ; pistes honnêtes', () => {
  const jPlus = (n) => new Date(Date.parse('2026-12-09T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const noms = ['brodinski frigo 16 nice techno', 'frigo 16 nice'];
  assert.equal(A.jourDuMois(' frigo 16 ', jPlus, noms), null, '« frigo 16 » : le lieu, pas le 16 du mois');
  assert.equal(A.jourDuMois(' 16 frigo ', jPlus, ['le 16 frigo bar']), null);
  assert.equal(A.jourDuMois(' techno 16 ', jPlus, noms).date, '2026-12-16', '« techno 16 » reste le 16');
  assert.equal(A.jourDuMois(' 31 ', jPlus, noms).date, '2026-12-31');
  // Panel tour 23 : lecture partagée (comprendreRecherche), les noms des cartes et de l'index lui sont toujours passés.
  assert.match(app, /const jm = jourDuMois\(reste, ctx\.jPlus, ctx\.noms \|\| \[\]\)/);
  assert.match(app, /comprendreRecherche\(etat\.q, \{ (?:auj, )?jPlus, dow, noms: \[\.\.\.cartes\.map\(\(k\) => k\.dataset\.q\), \.\.\.\(INDEX \|\| \[\]\)\.map\(\(x\) => x\.q\)\] \}\)/);
  // « le 109 » : le domaine de la billetterie (le109.nice.fr) entre dans le texte cherché, coupé en mots. Rien d'inventé.
  assert.equal(motsDomaines({ url: 'https://le109.nice.fr/programmation/brodinski', offres: [{ url: 'https://shotgun.live/fr/events/x' }] }), 'le 109');
  assert.equal(motsDomaines({ url: 'https://www.weezevent.com/x' }), '');
  assert.match(P.carte(S({ url: 'https://le109.nice.fr/programmation/x' }), { t, base: '', lang: 'fr' }), /data-q="[^"]* le 109"/);
  // « sushi nice » : la piste des restos (plus les 34 soirées de Nice sans sushi) ; marché de Noël, musée : une page honnête.
  assert.equal(A.pisteRecherche('sushi nice', 'fr').u, 'restaurants/');
  assert.equal(A.pisteRecherche('sushi', 'fr').u, 'restaurants/');
  assert.equal(A.pisteRecherche('christmas market', 'en').u, 'noel/');
  assert.equal(A.pisteRecherche('museum', 'en').u, 'activites/');
  assert.equal(A.pisteRecherche('techno nice', 'fr'), null);
  assert.equal(A.pisteRecherche('frigo 16', 'fr'), null);
  assert.ok(A.RE_CUISINE_MOT.test('sushi') && !A.RE_CUISINE_MOT.test('nice'));
  assert.match(app, /cuisine: mots\.some\(\(m\) => RE_CUISINE_MOT\.test\(m\)\)/); assert.match(app, /if \(c\.cuisine\) \{ sansFiltres\(\); return; \}/); // panel tour 23 : lecture partagée
  assert.match(app, /const r = qn \? pisteRecherche\(qn, langueCourte\(\)\) : null;/); // panel tour 23 : qn = etat.qBrut normalisé
});

test('panel21 4 : « Prochaine soirée » suit l\'ordre de la liste (même jour : l\'affiche d\'abord)', () => {
  const gare = C('gare', '2026-12-10', '2026-12-10T17:00:00.000Z', false), pony = C('pony', '2026-12-10', '2026-12-10T19:00:00.000Z', true);
  assert.equal(A.ordreSuite([gare, pony], (c) => Date.parse(c.dataset.debut))[0].id, 'pony');
  assert.match(app, /const prochaineSoiree = \(liste\) => \{ const c = ordreSuite\(liste\.filter\(/);
  assert.match(app, /const prochaineSoiree = [^\n/]*\[0\]; const a = c\?\.querySelector\('h3 a'\);/, 'aucun commentaire ne coupe la ligne (« a is not defined »)');
  assert.doesNotMatch(app, /const prochaineSoiree = [^\n]*\.sort\(\(a, b\) => debut\(a\) - debut\(b\)\)/);
});

test('panel21 5 : /after/ : « Ouverts après 5 h » sans lieu fermé ce soir ; after de 6 h : pas « En journée »', () => {
  // Faux document : deux lieux, l'un fermé ce soir.
  const lieu = (statut) => ({ hidden: false, dataset: { statut } });
  const l = [lieu('ouvert'), lieu('ferme')], sec = { hidden: false };
  A.masquerFermes({ querySelectorAll: () => [{ querySelectorAll: () => l, closest: () => sec }] });
  assert.deepEqual(l.map((x) => x.hidden), [false, true]);
  assert.equal(sec.hidden, false);
  const l2 = [lieu('ferme')], sec2 = { hidden: false };
  A.masquerFermes({ querySelectorAll: () => [{ querySelectorAll: () => l2, closest: () => sec2 }] });
  assert.equal(sec2.hidden, true, 'plus aucun lieu ouvert : la rubrique se cache');
  assert.match(site, /<div class="fiches" data-grouper="1" data-ouverts-seuls="1">\$\{clubs\.map/);
  assert.match(app, /masquerFermes\(document\);\n {2}setTimeout\(\(\) => document\.querySelectorAll\('\[data-grouper\]'\)\.forEach\(regrouper\), 0\);/);
  // Kosma, 1er janvier, 6 h - 11 h : un after (fin de nuit), pas un événement de journée.
  const kosma = S({ nom: 'Je Dis Techno Nouvel An After Party', debut: '2027-01-01T05:00:00.000Z', jour: '2027-01-01' });
  assert.equal(duSoir(kosma), true);
  assert.equal(enJournee(kosma), false);
  assert.equal(duSoir(S({ nom: 'Brunch du dimanche', debut: '2026-12-13T06:00:00.000Z' })), false, 'un brunch à 7 h reste en journée');
  assert.equal(duSoir(S({ nom: 'After', debut: '2026-12-13T08:00:00.000Z' })), false, '9 h : journée');
  assert.doesNotMatch(P.carte(kosma, { t, base: '', lang: 'fr' }), /txt-jour/);
});

test('panel21 6 : /restaurants/ téléphone : la première adresse arrive au premier écran', () => {
  assert.ok(regles('.hero.court:has(+.bloc-large .sortie-compacte) .hero-media').some((d) => /height:180px!important/.test(d)));
  assert.ok(regles('.hero.court+.bloc-large:has(.sortie-compacte)').some((d) => /margin-top:16px/.test(d)));
});

test('panel21 7 : poids : la vignette de 104 px de la liste du téléphone ne charge plus l\'image de 480 px', () => {
  // Soirée qui n'est pas de ce soir (12/12/2026 : une soirée de ce soir déclare la taille du carrousel « Ce soir », lot C).
  const s = S({ affiche: 'site/affiches/4dfe2612ef89.jpg', dims: [844, 1126], debut: '2030-01-10T19:30:00.000Z', jour: '2030-01-10', id: 'essai-2030-01-10' });
  assert.match(P.carte(s, { t, base: '', lang: 'fr', enListe: true }), /sizes="\(min-width:980px\) 360px, \(min-width:760px\) 46vw, 120px"/);
  assert.match(P.carte(s, { t, base: '', lang: 'fr' }), /sizes="\(min-width:980px\) 360px, \(min-width:640px\) 46vw, 92vw"/, 'les autres grilles gardent leur taille');
  assert.match(site, /carte\(s, \{ t, base, lang, enListe: true \}\)/);
});

test('panel21 8 : texte agrandi à 200 % : plus de mot coupé au milieu ; petite vignette : la ville seule', () => {
  for (const sel of ['.pas-ce-soir .pcs-lieux .lieu-mini b', '.vtypo .vt-nom', '.fiche-billet .fb-nom']) assert.ok(regles(sel).some((d) => /overflow-wrap:break-word/.test(d)), sel);
  // La dernière règle qui touche ces textes est « break-word » (jamais « anywhere » après le tour 21).
  const apres21 = css.slice(css.indexOf('.grille,.jour.jour-court{align-items:start}'));
  assert.doesNotMatch(apres21, /overflow-wrap:anywhere/);
  assert.ok(regles('.pas-ce-soir.pcs-accueil .pcs-lieux .fiche-lieu.lieu-mini').some((d) => /flex:0 0 max\(44%,9rem\)/.test(d)));
  assert.equal(lieuVignette('Théâtre Minotaure · Béziers', { ville: 'Béziers' }), '<span dir="auto" data-ville="Béziers">Théâtre Minotaure · Béziers</span>');
  assert.equal(lieuVignette('Nice', { ville: 'Nice' }), '<span dir="auto">Nice</span>');
  assert.match(css, /@container vt \(max-width:170px\)\{\.vtypo \.vt-lieu span\[data-ville\]\{font-size:0!important\}\.vtypo \.vt-lieu span\[data-ville\]::before\{content:attr\(data-ville\);font-size:\.75rem\}\}/);
  P.vignetteTexte(true);
  try { assert.match(P.carte(S({ lieu: 'Théâtre Minotaure', ville: 'Béziers' }), { t, base: '', lang: 'fr' }), /<span dir="auto" data-ville="Béziers">Théâtre Minotaure · Béziers<\/span>/); } finally { P.vignetteTexte(false); }
});

test('panel21 9 : recherche « le six » : la boîte « Le Six » passe avant les lieux de Six-Fours', () => {
  const I = [{ n: 'Le Cabestan', q: 'le cabestan six fours les plages' }, { n: "L'Eden Bar", q: 'l eden bar six fours les plages' }, { n: 'Le Six', q: 'le six nice' }];
  assert.equal([...I].sort((a, b) => A.rangNom(a.n, 'le six') - A.rangNom(b.n, 'le six'))[0].n, 'Le Six');
  assert.equal(A.rangNom('Le Six', 'six'), 0);
  assert.equal(A.rangNom('Frigo 16', 'frigo'), 1);
  assert.equal(A.rangNom('Le Cabestan', 'six'), 2);
  assert.match(app, /\.sort\(\(x, y\) => rangNom\(x\.n, q\) - rangNom\(y\.n, q\) \|\| horsType\(x\) - horsType\(y\)\)/, 'autres résultats');
  assert.match(app, /\.sort\(\(a, b\) => rangNom\(a\.n, q\) - rangNom\(b\.n, q\) \|\| horsType\(a\) - horsType\(b\)\)\.slice\(0, 4\)/, 'suggestions');
});

test('panel21 10 : vitesse sur téléphone : la neige de l\'en-tête démarre après le chargement et s\'arrête hors de l\'écran', () => {
  const appels = []; const w = { setTimeout: (f, ms) => { appels.push(ms); f(); }, addEventListener: (e, f) => appels.push(e) };
  let lance = 0;
  A.demarrerApresChargement(() => { lance++; }, { readyState: 'loading' }, w);
  assert.deepEqual([appels, lance], [['load'], 0], 'page pas encore chargée : rien ne démarre');
  A.demarrerApresChargement(() => { lance++; }, { readyState: 'complete' }, w);
  assert.equal(lance, 1);
  assert.match(app, /demarrerApresChargement\(\(\) => requestAnimationFrame\(pas\)\);/);
  assert.match(app, /if \(horsVue && !arrete\) \{ image\(DUREE_DECOR \+ 1\); return; \}/);
  assert.doesNotMatch(app, /\n {2}requestAnimationFrame\(pas\);\n\}/, 'plus de démarrage pendant le chargement');
});
