// Panel tour 26 (09/12/2026), lot « pages » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  pourTests as P, CSS_SECOURS, lienFeuille, MOTIFS_CONTACT, CLES_MOTIFS, MOTIFS_A_PRECISER, MANQUE_CONTACT, champMotif,
  lienContactSoiree, lienOrganisateur,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js');
const css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { cleMotif, champManquant, lieuxOuvertsSource, enJournee };`)();
const t = TXT.fr, tr = (x) => x;
const page = (o = {}) => P.gabarit({ lang: 'fr', t, titre: 'Essai · Teufy', description: 'Essai', chemin: 'x/', base: '../', corps: '<p>c</p>', compte: '@teufy_official', maj: '', ...o });

test('panel26 1 : la feuille de style n\'est plus recopiée dans chaque page : fichier versionné, bloquant, jamais de page sans style', () => {
  const h = page(), head = h.slice(0, h.indexOf('</head>'));
  // Lien bloquant dans <head> (pas de chargement différé : aucun affichage sans style), version dans l'adresse (cache rechargé).
  assert.match(head, /<link rel="stylesheet" href="\.\.\/site\/style\.min\.css\?v=[^"]+">/);
  assert.equal(lienFeuille('../', 'ab12cd34'), '<link rel="stylesheet" href="../site/style.min.css?v=ab12cd34">');
  assert.doesNotMatch(head, /<link[^>]*style\.min\.css[^>]*(?:media="print"|onload|rel="preload")/, 'feuille jamais chargée après l\'affichage');
  // Seul un petit style de secours reste dans la page (fond et couleur du texte), avant la feuille.
  const enLigne = [...head.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('');
  assert.ok(enLigne.length < 2000, `CSS en ligne : ${enLigne.length} octets`);
  assert.ok(head.indexOf(`<style>${CSS_SECOURS}</style>`) < head.indexOf('style.min.css'));
  assert.match(CSS_SECOURS, /background:#0B0B0F/); assert.match(CSS_SECOURS, /color:#F4EFE6/);
  // Le code ne recopie plus le CSS complet dans la page ; la version suit le CSS et le JS (même empreinte que le service worker).
  assert.doesNotMatch(site, /CSS_EN_LIGNE/);
  assert.match(site, /<style>\$\{CSS_SECOURS\}<\/style>\$\{lienFeuille\(base\)\}/);
  assert.match(site, /VERSION = h\(css \+ js\)\.slice\(0, 8\);/);
  // Le service worker garde les fichiers .min.css versionnés (servis depuis le cache aux pages suivantes).
  assert.match(lireF('site/sw-source.js'), /\\\/site\\\/\[\^\/\]\+\\\.min\\\.\(js\|css\)\$/);
  // Polices : chemins relatifs au fichier CSS (site/fonts/), qui marchent depuis toutes les pages.
  assert.match(css, /src:url\(fonts\/bricolage-titre\.woff2\)/);
});

test('panel26 1 : poids : une page construite ne porte plus 216 Ko de CSS (accueil, Ce soir, fiche, clubs et bars)', () => {
  // Pages construites avec ce code (lien versionné) : budget HTML. Les pages d'avant la reconstruction du robot sont ignorées.
  const budgets = { 'index.html': 330_000, 'ce-soir/index.html': 400_000, 'clubs-bars/index.html': 420_000 };
  for (const [f, max] of Object.entries(budgets)) {
    if (!existsSync(new URL(`../${f}`, import.meta.url))) continue;
    const h = lireF(f); if (!/site\/style\.min\.css\?v=/.test(h)) continue;
    assert.ok(h.length < max, `${f} : ${h.length} octets (budget ${max})`);
    const styles = [...h.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1].length);
    assert.ok(Math.max(0, ...styles) < 4000, `${f} : bloc <style> de ${Math.max(...styles)} octets`);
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
  assert.match(app, /const manque = champManquant\(\{ nom: v\(c1\), message: v\(c2\), motif: cleChoisie\(\), aPreciser \}\);/);
  // Les phrases du formulaire partenaire disent quel champ manque, avec un exemple pour une correction.
  assert.match(site, /data-manque-nom="\$\{esc\(M\[0\]\)\}" data-manque-message="\$\{esc\(M\[1\]\)\}" data-manque-correction="\$\{esc\(M\[2\]\)\}" data-exemple="\$\{esc\(M\[3\]\)\}"/);
  assert.equal(MANQUE_CONTACT.fr[2], "Dis-nous ce qu'il faut corriger : écris-le dans le message.");
  assert.doesNotMatch(MANQUE_CONTACT.fr[1], /nom/, 'le message sur le texte vide ne parle pas du nom');
});

test('panel26 4 : ordinateur : une soirée sans affiche dans une rangée d\'affiches devient une carte compacte (plus de bandeau noir)', () => {
  const sel = '.grille>.carte:not(.solo-large):not(.vedette)';
  const m = css.slice(css.lastIndexOf('@media(min-width:760px){.grille>.carte:not(.solo-large):not(.vedette):has(>.affiche.sans>.vtypo){display:grid'));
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
