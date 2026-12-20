// Panel tour 26 (09/12/2026), lot « pages » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  pourTests as P, CSS_SECOURS, lienFeuille, teteStyle, SCRIPT_FEUILLE, MOTIFS_CONTACT, CLES_MOTIFS, MOTIFS_A_PRECISER, MANQUE_CONTACT, champMotif,
  lienContactSoiree, lienOrganisateur,
} from '../src/site.mjs';
import { decouperCss, cleRegle, cssCritique, selecteurTestable, groupeCritique } from '../src/css-critique.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js');
const css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { cleMotif, champManquant, lieuxOuvertsSource, enJournee };`)();
const t = TXT.fr, tr = (x) => x;
const page = (o = {}) => P.gabarit({ lang: 'fr', t, titre: 'Essai · Teufy', description: 'Essai', chemin: 'x/', base: '../', corps: '<p>c</p>', compte: '@teufy_official', maj: '', ...o });

test('panel26 1 : feuille critique du 1er écran dans la page, feuille complète versionnée chargée sans bloquer, jamais sans style', () => {
  // Avec une feuille critique pour le modèle : <style> critique, preload de la feuille complète, script qui l'applique, <noscript>.
  const crit = { fiche: '.barre{display:flex}@font-face{font-family:X;src:url(__BASE__site/fonts/x.woff2)}' };
  const t1 = teteStyle('../../', 'soiree/x/', crit, 'ab12cd34');
  assert.equal(t1, '<style>.barre{display:flex}@font-face{font-family:X;src:url(../../site/fonts/x.woff2)}</style><link rel="preload" as="style" href="../../site/style.min.css?v=ab12cd34">'
    + `<script>${SCRIPT_FEUILLE}</script><noscript><link rel="stylesheet" href="../../site/style.min.css?v=ab12cd34"></noscript>`);
  assert.match(SCRIPT_FEUILLE, /createElement\('link'\);l\.rel='stylesheet';l\.href=p\.href;document\.head\.appendChild\(l\)/);
  // Sans feuille critique pour ce modèle : lien bloquant (jamais de page sans style).
  assert.equal(teteStyle('../', 'faq/', crit, 'ab12cd34'), `<style>${CSS_SECOURS}</style><link rel="stylesheet" href="../site/style.min.css?v=ab12cd34">`);
  assert.equal(lienFeuille('../', 'ab12cd34'), '<link rel="stylesheet" href="../site/style.min.css?v=ab12cd34">');
  // Modèles : même découpage pour l'outil et la construction (langues comprises).
  assert.deepEqual(['', 'en/', 'soiree/x/', 'ar/soiree/x/', 'clubs-bars/', 'clubs-bars/le-six/', 'ce-soir/', 'soirees-nice/', 'noel/', 'faq/', 'partenaires/'].map(groupeCritique),
    ['accueil', 'accueil', 'fiche', 'fiche', 'lieux', 'lieux', 'ce-soir', 'agenda', 'agenda', 'autres', 'autres']);
  // Le script est autorisé par la politique de sécurité ; la page appelle teteStyle en tête de <head>.
  assert.match(site, /'sha256-\$\{HASH_COUCHE\}' 'sha256-\$\{HASH_FEUILLE\}'/);
  assert.match(site, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n\$\{teteStyle\(base, chemin\)\}/);
  assert.doesNotMatch(site, /CSS_EN_LIGNE/);
  assert.match(site, /VERSION = h\(css \+ js\)\.slice\(0, 8\);/);
  // Le service worker garde les fichiers .min.css versionnés (servis depuis le cache aux pages suivantes).
  assert.match(lireF('site/sw-source.js'), /\\\/site\\\/\[\^\/\]\+\\\.min\\\.\(js\|css\)\$/);
  assert.match(css, /src:url\(fonts\/bricolage-titre\.woff2\)/);
});

test('panel26 1 : feuille critique : découpage fidèle, règles retrouvées dans la feuille actuelle, quelques dizaines de Ko par modèle', () => {
  // Découpage : toutes les règles reprises = la feuille (au regroupement près des @media voisins identiques).
  const mini = 'a{color:red}@media(min-width:760px){.b{x:1}.c::before{content:"{"}}@media(min-width:760px){.d{y:2}}@keyframes k{0%{o:0}}.e{animation:k 1s}@font-face{font-family:F}';
  const n = decouperCss(mini);
  assert.deepEqual(n.map((x) => x.type === 'regle' ? cleRegle(x) : x.prelude), [' || a', '@media(min-width:760px) || .b', '@media(min-width:760px) || .c::before', '@media(min-width:760px) || .d', '@keyframes k', ' || .e', '@font-face']);
  assert.equal(cssCritique(mini, [' || a', '@media(min-width:760px) || .d']), 'a{color:red}@media(min-width:760px){.d{y:2}}@font-face{font-family:F}');
  assert.equal(cssCritique(mini, [' || .e']), '@keyframes k{0%{o:0}}.e{animation:k 1s}@font-face{font-family:F}', 'animation nommée gardée');
  assert.equal(selecteurTestable('.a:hover>.b::before,.c:focus-visible'), '.a>.b,.c');
  // Le fichier des clés : par modèle, presque toutes retrouvées dans la feuille actuelle (sinon relancer outils/css-critique.cjs).
  const J = JSON.parse(lireF('site/css-critique.json')), feuille = decouperCss(css).filter((x) => x.type === 'regle').map(cleRegle), connues = new Set(feuille);
  for (const g of ['accueil', 'ce-soir', 'agenda', 'fiche', 'lieux']) {
    const cles = J.groupes[g]; assert.ok(cles?.length > 100, g);
    const absentes = cles.filter((c) => !connues.has(c));
    assert.ok(absentes.length <= cles.length * 0.03, `${g} : ${absentes.length} règles disparues (${absentes.slice(0, 3).join(' ; ')})`);
    const c = cssCritique(css, cles);
    assert.ok(c.length < 80_000, `${g} : ${c.length} octets`);
    for (const x of [' || body', ' || .barre', ' || :root']) assert.ok(cles.some((k) => k.startsWith(x) || k === x), `${g} : ${x}`);
  }
  // Grilles tassées par app.js d'après la hauteur de TOUTES leurs cartes : sans les règles des cartes plus bas, le plan changeait à
  // l'arrivée de la feuille complète et les affiches du haut grandissaient (saut vu sur /ce-week-end/ à l'ordinateur).
  for (const g of ['ce-soir', 'agenda']) assert.ok(J.groupes[g].some((k) => k.includes('.affiche.grandie')), `${g} : affiche agrandie`);
  // Blocs présents sur une partie des fiches seulement (« Ta nuit complète ») : l'outil prend la fiche où chaque classe arrive le plus haut.
  assert.ok(J.groupes.fiche.some((k) => k.endsWith('|| .nuit-complete')), 'fiche : Ta nuit complète');
  const outil = lireF('outils/css-critique.cjs');
  assert.match(outil, /closest\('main \.grille'\)/, 'les cartes d’une grille du 1er écran comptent toutes');
  assert.match(outil, /couvrir\('soiree', fiches\)/, 'couverture des classes des fiches');
});

test('panel26 1 : poids : une page construite ne porte plus 216 Ko de CSS (accueil, Ce soir, clubs et bars)', () => {
  // Pages construites avec ce code (feuille versionnée) : budget HTML. Les pages d'avant la reconstruction du robot sont ignorées.
  // 20/12/2026 : le budget total (330 Ko pour l'accueil) suivait le nombre de soirées, pas le CSS : la collecte du jour a fait passer
  // l'accueil de 61 à 107 cartes (263 → 374 Ko) avec une partie fixe inchangée (127 → 128 Ko). Le budget porte donc sur la partie
  // fixe (page sans ses cartes : 216 Ko de CSS recollés la font dépasser) et sur le poids moyen d'une carte, quel que soit leur nombre.
  const budgets = { 'index.html': 160_000, 'ce-soir/index.html': 160_000, 'clubs-bars/index.html': 160_000 };
  for (const [f, max] of Object.entries(budgets)) {
    if (!existsSync(new URL(`../${f}`, import.meta.url))) continue;
    const h = lireF(f); if (!/site\/style\.min\.css\?v=/.test(h)) continue;
    const cartes = [...h.matchAll(/<article\b[\s\S]*?<\/article>/g)].map((m) => m[0].length);
    const fixe = h.length - cartes.reduce((a, b) => a + b, 0);
    assert.ok(fixe < max, `${f} : partie fixe de ${fixe} octets (budget ${max})`);
    assert.ok(!cartes.length || cartes.reduce((a, b) => a + b, 0) / cartes.length < 3_000, `${f} : carte moyenne de ${Math.round(cartes.reduce((a, b) => a + b, 0) / cartes.length)} octets (budget 3 000)`);
    const styles = [...h.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1].length);
    assert.ok(Math.max(0, ...styles) < 80_000, `${f} : bloc <style> de ${Math.max(...styles)} octets`);
  }
});

test('panel26 2 : /clubs-bars/ : bouton « Voir les autres villes » dans la marge des blocs, cartes à la hauteur de leur contenu', () => {
  assert.match(css, /\.villes-suite\{max-width:1240px;margin:56px auto 0;padding:0 16px\}/);
  assert.match(css, /\.villes-suite>\.bloc-large\{padding-inline:0\}/, 'pas de double marge pour les villes repliées');
  assert.match(css, /\.fiches:not\(\.fiches-tendance\)>\.fiche-lieu\{align-self:start\}/, 'plus de vide sous le texte des cartes de lieu');
  // Le bouton reste un <details> placé hors des blocs : c'est lui qui porte la marge.
  const lieu = (nom, ville) => ({ nom, ville, type: 'bar', slug: nom.toLowerCase().replace(/[^a-z0-9]+/g, '-') });
  const villes = ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Toulon', 'Menton', 'Grasse', 'Hyères'];
  const lieux = villes.flatMap((v) => Array.from({ length: 6 }, (_, i) => lieu(`${v} ${i}`, v)));
  const h = P.pageLieux({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'clubs-bars/', maj: '', lieux });
  assert.match(h, /<details class="villes-suite"><summary class="bouton contour">Voir les \d+ autres villes/);
});

test('panel26 3 : formulaire : chaque lien présélectionne son motif, l\'erreur désigne le champ vide, « Corriger » demande quoi', () => {
  // Un motif « Mettre en avant » pour les liens de partenariat, dans les 6 langues, même nombre de libellés que de clés.
  assert.equal(CLES_MOTIFS.at(-1), 'avant');
  for (const l of LANGUES) { assert.equal(MOTIFS_CONTACT[l][2].length, CLES_MOTIFS.length, l); assert.equal(MANQUE_CONTACT[l].length, 4, l); assert.ok(MANQUE_CONTACT[l].every(Boolean), l); }
  assert.match(champMotif('fr'), /<option data-cle="avant">Mettre en avant ma soirée ou mon lieu<\/option>/);
  // ?motif=avant, premium, partenaire : le même motif ; un motif inconnu ou piégé : rien.
  for (const x of ['avant', 'premium', 'partenaire', 'Partenariat']) assert.equal(F.cleMotif(x), 'avant', x);
  assert.equal(F.cleMotif('fiche'), 'fiche'); assert.equal(F.cleMotif('correction'), 'fiche'); assert.equal(F.cleMotif('<x>'), ''); assert.equal(F.cleMotif(null), '');
  // Le choix du motif depuis l'adresse ne dépend plus de la présence d'une soirée dans l'adresse.
  const bloc = app.slice(app.indexOf("const cle = q.get('affiche') === '1' ? 'affiche' : cleMotif(q.get('motif'));") - 200, app.indexOf("const cle = q.get('affiche') === '1' ? 'affiche' : cleMotif(q.get('motif'));"));
  assert.match(bloc, /\{ const f = document\.querySelector\('#contact \.form-contact'\), q = new URLSearchParams\(location\.search\), m = f\?\.elements\.motif;/);
  // « Tu organises cette soirée ? Corrige-la ou mets-la en avant » : « Je suis l'organisateur » présélectionné.
  const s = { nom: 'Ben & Co', jour: '2026-12-12', organisateur: 'Ben Prod', ville: 'Nice', url: '' };
  assert.match(lienOrganisateur({ t, s }), /motif=orga[^"]*">Corrige-la ou mets-la en avant<\/a>/);
  assert.match(lienContactSoiree(s, { motif: 'avant' }), /motif=avant#contact/);
  // « Choisir cette formule » présélectionne « Mettre en avant ».
  assert.match(app, /const mo = m\?\.form\?\.elements\.motif, o = mo && \[\.\.\.mo\.options\]\.find\(\(x\) => x\.dataset\.cle === 'avant'\);/);
  // Validation : le premier champ vide, jamais « Indique ton nom » quand le nom est rempli.
  const P0 = MOTIFS_A_PRECISER;
  assert.deepEqual(F.champManquant({ nom: '', message: 'x', motif: 'fiche', aPreciser: P0 }), ['nom', 'nom']);
  assert.deepEqual(F.champManquant({ nom: 'Zona', message: '', motif: '', aPreciser: P0 }), ['message', 'message']);
  assert.deepEqual(F.champManquant({ nom: 'Zona', message: '  ', motif: 'fiche', aPreciser: P0 }), ['correction', 'message'], 'Corriger une fiche + message vide : refusé');
  assert.deepEqual(F.champManquant({ nom: 'Zona', message: '', motif: 'date', aPreciser: P0 }), ['correction', 'message']);
  assert.equal(F.champManquant({ nom: 'Zona', message: '', motif: 'affiche', aPreciser: P0 }), null, 'un motif sans correction suffit (panel tour 23)');
  assert.equal(F.champManquant({ nom: 'Zona', message: "C'est 23h, pas 22h", motif: 'fiche', aPreciser: P0 }), null);
  assert.match(app, /const manque = champManquant\(\{ nom: v\(c1\), message: v\(c2\), motif: cleChoisie\(\), aPreciser(, soiree: [^}]*)? \}\);/);
  // Les phrases du formulaire partenaire disent quel champ manque, avec un exemple pour une correction.
  assert.match(site, /data-manque-nom="\$\{esc\(M\[0\]\)\}" data-manque-message="\$\{esc\(M\[1\]\)\}" data-manque-correction="\$\{esc\(M\[2\]\)\}" data-exemple="\$\{esc\(M\[3\]\)\}"/);
  assert.equal(MANQUE_CONTACT.fr[2], "Dis-nous ce qu'il faut corriger : écris-le dans le message.");
  assert.doesNotMatch(MANQUE_CONTACT.fr[1], /nom/, 'le message sur le texte vide ne parle pas du nom');
});

test('panel26 4 : ordinateur : une soirée sans affiche dans une rangée d\'affiches devient une carte compacte (plus de bandeau noir)', () => {
  // Panel tour 29 : jamais dans la colonne étroite des soirées d'une page de lieu (.lieu-etroit, 251 px).
  const sel = '*:not(.lieu-etroit)>.grille>.carte:not(.solo-large):not(.vedette)';
  const m = css.slice(css.lastIndexOf(`@media(min-width:760px){${sel}:has(>.affiche.sans>.vtypo){display:grid`));
  assert.ok(m.length > 100, 'règle de la carte compacte');
  assert.match(m, /grid-template-columns:132px minmax\(0,1fr\);align-items:start;align-self:start/);
  assert.ok(m.includes(`${sel}>.affiche.sans:has(>.vtypo){grid-column:1;grid-row:1;width:116px;height:auto!important;aspect-ratio:4/5!important`), 'petite vignette, plus une bande sur toute la largeur');
  assert.ok(m.includes(`${sel}:has(>.affiche.sans>.vtypo)>.infos{grid-column:2;grid-row:1;min-width:0`));
  assert.ok(m.includes('margin-inline-start:16px'), 'marge logique (arabe : à droite)');
  assert.ok(m.includes(`${sel}:has(>.affiche.sans>.vtypo)>.infos>:is(.genre,h3){padding-inline-end:44px}`), 'le titre ne passe pas sous le cœur');
  // La minification du build colle « :is( » au sélecteur précédent : jamais d'espace devant une pseudo-classe (sélecteur cassé).
  assert.doesNotMatch(lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, ''), /[\w)\]] :(?:is|where|not|has)\(/);
  // Ces règles viennent après le bandeau de 136 px du panel tour 20 (elles l'emportent).
  assert.ok(css.lastIndexOf('height:136px!important') < css.lastIndexOf('width:116px;height:auto!important'));
});

test('panel26 5 : accueil « Ouverts ce soir » : en journée, les lieux de nuit d\'abord (club, bar qui ferme tard), pas le lounge ouvert à midi', () => {
  const lieu = (nom, ville, statut, nuit) => ({ dataset: { ville, statut, ...(nuit ? { nuit } : {}) }, outerHTML: nom });
  const doc = (l) => ({ querySelectorAll: () => l });
  const L = [lieu("Wayne's Bar", 'nice', 'ouvert'), lieu('Les Incompris', 'menton', 'ouvert'), lieu('Le Kosma', 'nice', 'bientot', 'club'),
    lieu('Trafalbar', 'nice', 'bientot', '1'), lieu('Skyfall', 'cannes', 'bientot', 'club'), lieu('Fermé', 'nice', 'ferme', 'club')];
  assert.deepEqual(F.lieuxOuvertsSource(doc(L), 6, null, 11), ['Le Kosma', 'Trafalbar', 'Skyfall', "Wayne's Bar", 'Les Incompris']);
  // Le soir : les lieux ouverts maintenant d'abord, comme avant.
  assert.deepEqual(F.lieuxOuvertsSource(doc(L), 6, null, 22).slice(0, 2), ["Wayne's Bar", 'Les Incompris']);
  assert.equal(F.enJournee(11), true); assert.equal(F.enJournee(18), false); assert.equal(F.enJournee(3), false);
  assert.match(app, /lieuxOuvertsSource\(document, 6, null, heureParisMaintenant\(\)\)/);
  // La source de l'accueil marque les lieux de nuit (club, ou fermeture à 2 h ou plus tard).
  const l = (nom, type, horaires) => ({ nom, ville: 'Nice', type, slug: nom.toLowerCase().replace(/[^a-z0-9]+/g, '-'), photo: `site/lieux/${nom}.webp`, details: { horaires, le: '2026-12-01T00:00:00Z', sources: ['https://exemple.fr/'] } });
  const h = P.lieuxSoirAccueil([l('Club', 'club', 'Ven–Sam 23h–5h'), l('BarTard', 'bar', 'Lun–Dim 18h–2h30'), l('Lounge', 'lounge', 'Lun–Dim 11h–23h')], { tr });
  assert.match(h, /clubs-bars\/club\/" data-ville="nice" data-nuit="club"/);
  assert.match(h, /clubs-bars\/bartard\/" data-ville="nice" data-nuit="1"/);
  assert.match(h, /clubs-bars\/lounge\/" data-ville="nice" data-horaires/);
});
