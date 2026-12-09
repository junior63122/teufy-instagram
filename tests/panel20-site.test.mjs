// Panel tour 20 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  pourTests as P, visuelEnTete, visuelEnTeteParJour, joursDOuverture, ratioPaysage, titreLangue, titreFiche, nomVignette,
  indexRecherche, fichiersKitPresse, kitPresse, MAX_LIEUX_CE_SOIR,
} from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const t = TXT.fr, tr = (x) => x;
const S = (o = {}) => ({ id: 'essai-2026-12-12', nom: 'Essai', debut: '2026-12-12T19:30:00.000Z', jour: '2026-12-12', lieu: 'Lieu Sans Photo Connue', ville: 'Nice', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', zone: 'cote', ...o });
const VRAIE = 'site/affiches/4dfe2612ef89.jpg';
const AFF = (o) => S({ affiche: VRAIE, dims: [844, 1126], ...o });
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { ordreSuite, jourDuMois, SOUS_STYLES, raccourcisRecherche, raccourciSeul };`)();
const regles = (sel) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').map((x) => x.trim()).includes(sel)).map((m) => m[2]);
// Fausse carte du navigateur (dataset seulement) pour les fonctions de tri de site/app.js.
const C = (id, jour, debut, visuel) => ({ id, dataset: { jour, debut, ...(visuel ? { visuel: '1' } : {}) } });

test('panel20 1 : /ce-soir/ sans soirée ce soir : le navigateur garde l\'affiche d\'abord (même jour seulement), pas le tri par heure', () => {
  // Cartes servies par le serveur : data-visuel sur une carte avec affiche, rien sur un billet texte.
  const gare = S({ id: 'gare-2026-12-10', jour: '2026-12-10', debut: '2026-12-10T17:00:00.000Z' });
  const pony = AFF({ id: 'pony-2026-12-10', jour: '2026-12-10', debut: '2026-12-10T19:00:00.000Z' });
  assert.match(P.carte(pony, { t, base: '', lang: 'fr', compacte: true }), /<article class="carte" [^>]*data-visuel="1"/);
  assert.doesNotMatch(P.carte(gare, { t, base: '', lang: 'fr', compacte: true }), /data-visuel/);
  // Le tri du navigateur (ordreSuite) : jour d'abord, puis visuel, puis heure. Jamais une carte d'un autre jour devant.
  const l = [C('gare', '2026-12-10', '2026-12-10T17:00:00Z', false), C('lantre', '2026-12-10', '2026-12-10T20:00:00Z', false), C('high', '2026-12-10', '2026-12-10T22:00:00Z', true), C('pony', '2026-12-10', '2026-12-10T19:00:00Z', true), C('brod', '2026-12-11', '2026-12-11T19:00:00Z', true)];
  assert.deepEqual(A.ordreSuite(l).map((c) => c.id), ['pony', 'high', 'gare', 'lantre', 'brod']);
  // Le bloc « pas ce soir » de app.js passe par ordreSuite (plus de .sort par heure qui défaisait l'ordre du serveur).
  assert.match(app, /const suite = ordreSuite\(\[\.\.\.document\.querySelectorAll\('#sugg-source \.carte'\)\]\.filter\(/);
  assert.doesNotMatch(app, /#sugg-source \.carte'\)\]\.filter\(\(c\) => c\.dataset\.jour > auj && maintenant < debut\(c\) \+ DUREE\)\.sort\(/);
  // Et la page servie : #sugg-source porte les cartes rangées pareil, avec leur marque.
  const h = P.pageCeSoir({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'ce-soir/', maj: '', soirees: [gare, pony], lieux: [], now: new Date('2026-12-09T20:30:00Z') });
  const src = h.slice(h.indexOf('id="sugg-source"'));
  assert.ok(src.indexOf('pony-2026-12-10') < src.indexOf('gare-2026-12-10'));
  assert.match(src, /data-id="pony-2026-12-10"[^>]*data-visuel="1"|data-visuel="1"[^>]*data-id="pony/);
});

test('panel20 2 : jamais deux jours sous un même titre ; /after/ téléphone : l\'affiche seule tient au-dessus du titre', () => {
  const techno = S({ id: 'je-dis-techno-2026-12-10', jour: '2026-12-10', debut: '2026-12-10T20:00:00.000Z' });
  const brod = AFF({ id: 'brodinski-2026-12-11', jour: '2026-12-11', debut: '2026-12-11T19:00:00.000Z' });
  assert.equal(joursDOuverture([['2026-12-10', [techno]], ['2026-12-11', [brod]]], { ouvrirSurAffiche: true }).length, 2);
  const ag = P.agenda([brod, techno], { t, base: '', lang: 'fr', filtreStyle: false, afficheDabord: true, ouvrirSurAffiche: true });
  assert.doesNotMatch(ag, /jours-ouverture|et vendredi/);
  assert.match(ag, /<section class="jour" data-jour="2026-12-10"><h2>Jeudi 10 décembre<\/h2>/);
  // Panel tour 23 : Brodinski (affiche) passe en tête dans son bloc « À l'affiche · Vendredi 11 décembre » ; le jeudi garde son titre.
  assert.match(ag, /<section class="jour jour-une" data-jour="2026-12-11"><h2>À l&#39;affiche · Vendredi 11 décembre<\/h2>/);
  assert.ok(ag.indexOf('brodinski-2026-12-11') < ag.indexOf('je-dis-techno-2026-12-10'), 'la 1re carte a une affiche');
  // /after/ : une seule affiche dans l'en-tête (collage-1) tient dans son cadre sur téléphone (hauteur, pas la largeur de l'écran).
  const r = regles('.hero.sans-photo .collage.collage-1 img');
  assert.ok(r.some((d) => /height:100%!important/.test(d) && /width:auto!important/.test(d)));
  P.affichesCollage([]);
  const after = P.pageAfter({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'after/', maj: '', soirees: [AFF({ id: 'after-2027-01-01', nom: 'After Party', jour: '2027-01-01', debut: '2027-01-01T05:00:00.000Z' })], lieux: [] });
  assert.match(after, /<div class="collage collage-1" aria-hidden="true">/);
});

test('panel20 3 : billet texte compact sur ordinateur (bandeau de 136 px, rangée pleine) ; dans un jour, tous les visuels d\'abord', () => {
  const gare = S({ id: 'gare', debut: '2026-12-10T17:00:00.000Z' }), lantre = S({ id: 'lantre', debut: '2026-12-10T20:00:00.000Z' });
  const pony = AFF({ id: 'pony', debut: '2026-12-10T19:00:00.000Z' }), high = AFF({ id: 'high', debut: '2026-12-10T23:00:00.000Z' });
  assert.deepEqual(visuelEnTete([gare, pony, lantre, high]).map((x) => x.id), ['pony', 'high', 'gare', 'lantre']);
  assert.deepEqual(visuelEnTeteParJour([gare, pony, S({ id: 'demain', jour: '2026-12-11' })]).map((x) => x.id), ['pony', 'gare', 'demain']);
  assert.ok(regles('.grille .carte:not(.solo-large):not(.vedette)>.affiche.sans:has(>.vtypo)').some((d) => /height:136px!important/.test(d) && /aspect-ratio:auto!important/.test(d)));
  assert.ok(regles('.grille>.carte:not(.solo-large):not(.vedette):has(>.affiche.sans>.vtypo)').some((d) => /align-self:start/.test(d))); // panel tour 21 : plus d'étirement (crème vide)
  // Panel tour 21 : la carte n'est plus étirée à la hauteur de sa voisine (crème vide) ; voir tests/panel21-site.test.mjs.
  assert.ok(regles('.grille .carte:not(.solo-large):not(.vedette)>.affiche.sans>.vtypo .vt-bas').some((d) => /display:none!important/.test(d)), 'pas de nom répété dans le bandeau');
});

test('panel20 4 : ordinateur : le cadre d\'une image en paysage prend son format (entre 4:5 et 16:9)', () => {
  assert.equal(ratioPaysage(S({ affiche: VRAIE, dims: [1600, 900] })), '1.778');
  assert.equal(ratioPaysage(S({ affiche: VRAIE, dims: [3000, 1000] })), '1.778', 'jamais plus large que 16:9');
  assert.equal(ratioPaysage(S({ affiche: VRAIE, dims: [1300, 1000] })), '1.3');
  assert.equal(ratioPaysage(S({ affiche: VRAIE, dims: [844, 1126] })), '', 'affiche portrait : rien');
  const h = P.carte(S({ affiche: VRAIE, dims: [1600, 900] }), { t, base: '', lang: 'fr' });
  assert.match(h, /<a class="affiche[^"]* paysage" [^>]*style="[^"]*--ar:1\.778"/);
  assert.ok(regles('.grille .carte:not(.solo-large):not(.vedette)>.affiche.paysage[style*="--ar"]').some((d) => /aspect-ratio:var\(--ar\)!important/.test(d)));
  // /noel/ ordinateur : tuile de date non étirée, billet seul en vignette, en-tête à deux affiches entier.
  assert.ok(regles('.jour.jour-court').some((d) => /align-items:start/.test(d)));
  assert.ok(regles('.carte.solo-large>.affiche.sans:has(>.vtypo)').some((d) => /max-height:300px!important/.test(d)));
  assert.ok(regles('.hero.court.sans-photo .collage.collage-2 img').some((d) => /width:170px/.test(d)));
});

test('panel20 5 : fiche : « Accès fauteuil » après l\'affiche (en tête des infos), plus dans l\'en-tête', () => {
  const s = S({ url: 'https://shotgun.live/fr/events/x', contactLieu: { instagram: 'leclub' }, accesFauteuil: 'accès de plain-pied' });
  // Adapté au panel tour 26 : la ligne « Accès fauteuil » ne s'affiche que si l'accès est relevé ; même vérification avec un accès connu, et ligne absente sinon.
  const m = P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
  const iTete = m.indexOf('</header>'), iAff = m.indexOf('class="fiche-affiche'), iInfos = m.indexOf('<div class="fiche-infos">'), iAcc = m.indexOf('class="y-note infos-nc acces-court"');
  assert.ok(iAcc > iTete && iAcc > iAff && iAcc > iInfos, 'après l\'en-tête et après l\'affiche');
  assert.ok(iAcc < m.indexOf('class="fiche-desc"') || m.indexOf('class="fiche-desc"') < 0);
  assert.equal((m.match(/class="y-note infos-nc acces-court"/g) || []).length, 1);
  assert.ok(regles('.fiche-infos>.acces-court').length > 0);
});

test('panel20 6 : /ce-soir/ : 8 lieux ouverts, puis « Voir les N autres lieux » (repli recalculé dans l\'ordre affiché)', () => {
  assert.equal(MAX_LIEUX_CE_SOIR, 8);
  assert.match(site, /<div class="fiches lieux-ce-soir" id="lieux-ce-soir" data-replier="1" data-grouper="1" data-max="\$\{MAX_LIEUX_CE_SOIR\}">/);
  assert.match(site, /<div class="fiches lieux-tard" data-grouper="1" data-max="\$\{MAX_LIEUX_CE_SOIR\}">\$\{clubsTard\.map/, 'restos, manger tard, afters de la page aussi');
  assert.match(app, /if \(g\.dataset\.grouper && window\.__regrouper\) \{ window\.__regrouper\(g\); return; \}/);
  assert.match(app, /if \(max\) \{ const vus = items\.filter\(visible\); if \(!g\.dataset\.deplie\) vus\.slice\(max\)\.forEach\(\(x\) => x\.classList\.add\('en-trop'\)\); boutonAutres\(g, vus\.length - max\); \}/);
  // Les titres de ville comptent aussi les lieux repliés (« Nice · 12 ouverts », pas 3).
  assert.match(app, /const ouverts = items\.filter\(\(y\) => vu\(y\) && /);
  assert.match(css, /\.carte\.plus-loin,\.fiche-lieu\.en-trop\{display:none!important\}/, 'lieux repliés : images non chargées');
});

test('panel20 7 : texte agrandi : évitement caché sans focus, titre bilingue réduit à la langue de la page', () => {
  assert.ok(regles('.saut:not(:focus)').some((d) => /transform:translateY\(calc\(-100% - 24px\)\)/.test(d)));
  assert.ok(regles('.hero h1').some((d) => /overflow-wrap:break-word/.test(d)));
  assert.ok(regles('.lieu-mini>span *').some((d) => /overflow-wrap:break-word/.test(d))); // panel tour 21 : plus de mot coupé au milieu
  assert.ok(regles('.vtypo .vt-style').some((d) => /padding-bottom:\.2em/.test(d)));
  const n = 'The Glow presents a Christmas night/ La Lueur présente une soirée de Noël';
  assert.equal(titreLangue(n, 'fr'), 'La Lueur présente une soirée de Noël');
  assert.equal(titreLangue(n, 'en'), 'The Glow presents a Christmas night');
  assert.equal(titreFiche({ nom: n }).titre, 'La Lueur présente une soirée de Noël');
  assert.equal(nomVignette({ nom: n }, 'en'), 'The Glow presents a Christmas night');
  for (const x of ['Pony Pony Run Run / Alastair Lane', 'AC/DC Tribute night', 'Brodinski / Lariate Club']) assert.equal(titreLangue(x, 'fr'), x, x);
  assert.match(P.carte(S({ nom: n }), { t, base: '', lang: 'fr' }), /<h3><a [^>]*>La Lueur présente une soirée de Noël<\/a><\/h3>/);
});

test('panel20 8 : recherche : « hard techno 31 », « sushi », « restaurant Antibes »', () => {
  const jPlus = (n) => new Date(Date.parse('2026-12-09T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  assert.deepEqual(A.jourDuMois(' 31 ', jPlus), { date: '2026-12-31', mot: '31', reste: ' ' });
  assert.equal(A.jourDuMois(' le 5 ', jPlus).date, '2027-01-05', 'jour passé ce mois-ci : le mois suivant');
  assert.equal(A.jourDuMois(' 1er ', jPlus).date, '2027-01-01');
  for (const q of [' 10 euros ', ' 15 € ', ' 18 ans ', ' 2 places ', ' 45 ', ' 0 ']) assert.equal(A.jourDuMois(q, jPlus), null, q);
  assert.equal(A.SOUS_STYLES['hard techno'], 'hard');
  assert.match(app, /if \(f === 'style' && SOUS_STYLES\[k\] && !sousMots\.includes\(SOUS_STYLES\[k\]\)\) sousMots\.push\(SOUS_STYLES\[k\]\);/);
  // Panel tour 23 : la lecture de la phrase est partagée (comprendreRecherche) ; la page lui passe toujours les noms connus.
  assert.match(app, /const jm = jourDuMois\(reste, ctx\.jPlus, ctx\.noms \|\| \[\]\)/); // panel tour 21 : avec les noms connus
  assert.match(app, /comprendreRecherche\(etat\.q, \{ (?:auj, )?jPlus, dow, noms: \[\.\.\.cartes\.map\(\(k\) => k\.dataset\.q\), \.\.\.\(INDEX \|\| \[\]\)\.map\(\(x\) => x\.q\)\] \}\)/);
  // « sushi » : la page des restos (Entrée), la page « manger tard » aussi proposée.
  const R = A.raccourcisRecherche('fr');
  assert.equal(A.raccourciSeul('sushi', R), 'restaurants/');
  assert.ok(R.some(([re, , u]) => u === 'manger-tard/' && re.test('sushi')));
  assert.match(app, /!lignes\.some\(\(l\) => l\.u === `\$\{RACINE\}\$\{PRE\}\$\{u\}`\)/, 'pas deux fois la même rubrique');
  // L'index contient les restaurants partenaires et les adresses de nuit (avec ancre).
  const I = indexRecherche({ restos: [{ nom: 'Chez Test', ville: 'Antibes', categorie: 'restaurant', description: 'Sushi et cuisine japonaise' }, { nom: 'Club X', ville: 'Antibes', categorie: 'club' }], tardifs: [{ nom: 'Snack Nuit', ville: 'Nice', type: 'manger-tard', categorie: 'Kebab' }] });
  const r = I.find((x) => x.n === 'Chez Test');
  assert.equal(r.u, 'restaurants/'); assert.match(r.q, /restaurant/); assert.match(r.q, /antibes/); assert.match(r.q, /sushi/);
  assert.ok(!I.some((x) => x.n === 'Club X'), 'seulement les restaurants');
  assert.equal(I.find((x) => x.n === 'Snack Nuit').u, 'manger-tard/#tard-snack-nuit-nice');
  assert.match(site, /restos: partenaires, tardifs: TARDIFS \}\)/);
});

test('panel20 9 : kit presse : captures aussi en JPG (fichiers, zip, liens)', () => {
  for (const n of ['accueil', 'fiche', 'agenda', 'ordinateur']) {
    const f = new URL(`../site/img/presse/capture-${n}.jpg`, import.meta.url);
    assert.ok(existsSync(f), n);
    const b = readFileSync(f); assert.equal(b[0], 0xff); assert.equal(b[1], 0xd8, `${n} est un vrai JPG`); assert.ok(b.length < 300_000, n);
  }
  const l = fichiersKitPresse().map(([, nom]) => nom);
  for (const n of ['accueil', 'fiche', 'agenda', 'ordinateur']) { assert.ok(l.includes(`captures/teufy-capture-${n}.jpg`), n); assert.ok(l.includes(`captures/teufy-capture-${n}.webp`), n); }
  const k = kitPresse({ lang: 'fr', base: '../', T: {} });
  assert.match(k, /<figure><a href="\.\.\/site\/img\/presse\/capture-accueil\.jpg" download="teufy-capture-accueil\.jpg"><img src="\.\.\/site\/img\/presse\/capture-accueil\.webp"/);
  assert.match(k, /<p class="kit-formats"><a href="\.\.\/site\/img\/presse\/capture-fiche\.jpg" download="teufy-capture-fiche\.jpg">JPG<\/a> · <a href="\.\.\/site\/img\/presse\/capture-fiche\.webp" download="teufy-capture-fiche\.webp">WebP<\/a><\/p>/);
});
