// Panel tour 14 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  pourTests as P, ligneAcces, accesEtat, ACCES_LIEN, ACCESSIBILITE, ficheBillet, ordreFestivals, indexRecherche, kitPresse,
  titreFiche, SAUT_SOIREES, altProgramme, VOIR_ANNONCE, PUBLICATION_INSTA, boutonCarte,
} from '../src/site.mjs';
import { texteAfficheProgramme } from '../src/qualite-soirees.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css'), serveur = lireF('outils/serveur-local.cjs');
const tr = (x) => x;
const t = TXT.fr;
const S = (o = {}) => ({ id: 'essai-2026-12-12', nom: 'Essai', debut: '2026-12-12T19:30:00.000Z', jour: '2026-12-12', lieu: 'Le Dix-Huit', ville: 'Nice', prix: 18, offres: [], styles: ['house'], tags: [], genres: 'House · Électro', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', ...o });
const fiche = (s, o = {}) => P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { email: 'contact@exemple.fr' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [], ...o });
// Fonctions pures du haut de site/app.js (même extraction que les tests des tours précédents).
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { raccourciSeul, raccourcisRecherche, apresUtile, assezDeLieux, MIN_OUVERTS };`)();

test('panel14 1 (P0) : « Accès fauteuil : pas encore relevé par Teufy » est écrit en clair, lu avec le lien, et cité mot pour mot par /accessibilite/', () => {
  const h = ligneAcces(S({ contactLieu: { instagram: 'ledixhuit_nice' } }), { t });
  assert.match(h, /<span class="acces-etat" id="acces-etat">Accès fauteuil : pas encore relevé par Teufy<\/span>/);
  assert.match(h, /<a href="https:\/\/www\.instagram\.com\/ledixhuit_nice\/"[^>]* aria-describedby="acces-etat">demander au lieu<\/a>/);
  for (const l of LANGUES) {
    const e = accesEtat(l), x = ligneAcces(S(), { t: TXT[l], lang: l, email: 'contact@exemple.fr' });
    assert.ok(x.includes(`>${e.replace(/'/g, '&#39;')}</span>`), `${l} : état visible`);
    assert.ok(ACCESSIBILITE[l].pasEncore[1].some((p) => p.includes(e)), `${l} : /accessibilite/ cite la phrase exacte « ${e} »`);
    for (const k of Object.keys(ACCES_LIEN)) assert.ok(ACCES_LIEN[k][l], `${k} ${l}`);
  }
  assert.doesNotMatch(h, /title="pas encore relevé/, 'plus seulement dans un attribut title');
  assert.match(css, /\.fiche-tete \.acces-court a\{min-height:24px/);
});

test('panel14 2 : fiche sans affiche ni photo : « billet » compact (date, heure, styles, nom, lieu), plus le grand bloc typographique', () => {
  P.vignetteTexte(true);
  try {
    const s = S({ id: 'ben-carter-2026-12-12', nom: 'Ben Carter' });
    const m = fiche(s);
    assert.match(m, /<div class="affiche-fiche fiche-billet fb-corail" aria-hidden="true">/);
    assert.match(m, /<span class="fb-jour">samedi<\/span><span class="fb-num">12<\/span><span class="fb-mois">décembre<\/span><span class="fb-h">[^<]*20h30<\/span>/);
    // Panel tour 32 : sur la fiche, le billet ne répète plus le nom ni les styles écrits juste au-dessus (en-tête) ; ailleurs, inchangé.
    assert.match(m, /<span class="fb-corps"><span class="fb-lieu"><span dir="auto">Le Dix-Huit · Nice<\/span>/);
    assert.match(ficheBillet(s, { t }), /<span class="fb-styles" dir="auto">House · Électro<\/span><span class="fb-nom" dir="auto">Ben Carter<\/span><span class="fb-lieu"><span dir="auto">Le Dix-Huit · Nice<\/span>/);
    assert.doesNotMatch(m.slice(m.indexOf('fiche-grille')), /class="vignette vignette-typo/, 'plus le bloc typographique sur la fiche');
    assert.match(m, /class="envoie-affiche"/, '« Tu as l\'affiche ? Envoie-la » reste');
    assert.doesNotMatch(ficheBillet(s, { t }), /<img/, 'aucune image inventée');
  } finally { P.vignetteTexte(false); }
  assert.match(css, /\.affiche-fiche\.fiche-billet\{aspect-ratio:auto;[^}]*min-height:176px/);
});

test('panel14 3 : manger tard et restaurants en liste compacte ; « Manger en sortant » seulement s\'il répond à la recherche ou si le lieu est un vrai after', () => {
  const c = P.carteTardive({ nom: 'Royal Food', type: 'manger-tard', categorie: 'Snack', ville: 'Nice', horaires: 'lun-dim 18h-5h', source: 'https://www.openstreetmap.org/', adresse: '6 route de Turin' }, tr, 0, 'fr');
  assert.doesNotMatch(c, /tard-bandeau|fiche-banniere/);
  assert.match(c, /Snack · Nice<\/p><h3>Royal Food<\/h3>/);
  const r = P.pageSorties({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'restaurants/', maj: '', cleS: 'restaurants', partenaires: [{ nom: 'Resto Test', categorie: 'restaurant', ville: 'Nice', fichier: 'site/img/logo.png', instagram: 'resto_test' }] });
  const main = r.slice(r.indexOf('<main'));
  assert.doesNotMatch(main, /class="fiche-banniere"/, 'plus de logo sur fond flou');
  // Recherche « gay bar » : pas de « Manger en sortant » sur un bar qui ferme avant le matin.
  assert.equal(A.apresUtile('gay bar', { d: 'Bar · Nice' }), false);
  assert.equal(A.apresUtile('le swing manger', { d: 'Bar · Nice' }), true);
  assert.equal(A.apresUtile('glam', { d: 'Club · Nice', a: 1 }), true);
  assert.equal(A.apresUtile('kebab', { d: 'Ville · agenda' }), false);
  const idx = indexRecherche({ lieux: [{ nom: 'Club Matin', slug: 'club-matin', type: 'club', ville: 'Nice', details: { horaires: 'ven-sam 23h-6h' } }, { nom: 'Bar Tot', slug: 'bar-tot', type: 'bar', ville: 'Nice', details: { horaires: 'lun-dim 18h-1h' } }] });
  assert.equal(idx.find((x) => x.n === 'Club Matin').a, 1);
  assert.equal(idx.find((x) => x.n === 'Bar Tot').a, undefined);
});

test('panel14 4 : festivals : ceux qui ont leur image officielle d\'abord, les autres en cartes compactes', () => {
  const l = [{ nom: 'Plages', debut_prochaine: '2027-07-01' }, { nom: 'Avec image', debut_prochaine: '2027-08-01' }, { nom: 'Bal', debut_prochaine: '2027-06-01' }];
  assert.deepEqual(ordreFestivals(l, (f) => f.nom === 'Avec image').map((f) => f.nom), ['Avec image', 'Bal', 'Plages']);
  assert.match(site, /carte-texte festival\$\{[^}]*\}\$\{imageFestival\(f, base\) \? '' : ' sans-image'\}/);
  assert.match(css, /\.carte-texte\.festival\.sans-image>p:not\(\.genre\):not\(\.petit\):not\(\.lieu-liens\)\{[^}]*-webkit-line-clamp:3/);
});

test('panel14 5 : poids et chargement : icônes mutualisées, serveur local qui sert les SVG en image/svg+xml', () => {
  assert.match(site, /function gabarit\(o\) \{ return mutualiserSvg\(/);
  assert.match(serveur, /'\.svg': 'image\/svg\+xml'/);
  assert.match(serveur, /listen\(Number\(process\.env\.PORT\) \|\| 8765\)/);
});

test('panel14 6 : ordinateur : dernière rangée sans grand vide, « Ouverts ce soir » à partir de 2 lieux, affiche-programme entière dans la grille', () => {
  assert.equal(A.MIN_OUVERTS, 2);
  assert.deepEqual(A.assezDeLieux(['a']), []);
  assert.deepEqual(A.assezDeLieux(['a', 'b']), ['a', 'b']);
  // Panel tour 18 : une carte isolée seulement, sur 2 colonnes au plus (plus de carte pleine largeur).
  assert.match(app, /if \(reste === 1\) for \(const der of vis\.slice\(-reste\)\) \{ der\.classList\.add\('rangee-fin', 'solo-large', 'solo-3'\); der\.style\.gridColumn = `span \$\{Math\.min\(2, cols\)\}`; \}/);
  assert.match(css, /\.grille \.carte:not\(\.solo-large\) \.affiche\.programme\{aspect-ratio:4\/5/);
  assert.match(css, /\.grille \.carte:not\(\.solo-large\) \.affiche\.programme \.principale\{[^}]*object-fit:contain!important/);
});

test('panel14 7 : page Monaco : plus de photo d\'ambiance en tête (comme les autres villes)', () => {
  const v = { slug: 'soirees-monaco', cle: 'monaco', re: /monaco/i, photo: 'monaco', video: true };
  const h = P.pageVille({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'soirees-monaco/', v, soirees: [], now: new Date('2026-12-09T12:00:00Z'), maj: '' });
  assert.match(h, /<section class="hero court sans-photo">/);
  assert.doesNotMatch(h, /class="hero-media"/);
});

test('panel14 8 : recherche « boîte ce soir » : les boîtes ouvertes ce soir', () => {
  const R = A.raccourcisRecherche('fr');
  assert.equal(A.raccourciSeul('boite ce soir', R), 'ce-soir/?type=club#lieux-ouverts');
  assert.equal(A.raccourciSeul('boites de nuit ce soir', R), 'ce-soir/?type=club#lieux-ouverts');
  assert.equal(A.raccourciSeul('bar ce soir', R), 'ce-soir/?type=bar#lieux-ouverts');
  assert.equal(A.raccourciSeul('ce soir', R), 'ce-soir/');
  // En suggestions, la rubrique « Boîtes de nuit ouvertes ce soir » vient avant « Les soirées de ce soir ».
  const ordre = R.filter(([re]) => re.test('boite ce soir')).map((x) => x[2]);
  assert.equal(ordre[0], 'ce-soir/?type=club#lieux-ouverts');
  assert.match(app, /get\('type'\); if \(\/\^\(club\|bar\|lgbt\)\$\/\.test\(ty \|\| ''\)\) \(qs\(`\.jc-rubriques \[data-rubrique="\$\{ty\}s"\]`\) \|\| qs\(`\.filtre-types \[data-type-lieu="\$\{ty\}"\]`\)\)\?\.click\(\)/); // panel tour 32 : par la barre « Je cherche » quand elle existe
});

test('panel14 9 : accessibilité : lien « source » lisible, titres de cartes entiers, lien d\'évitement vers les soirées', () => {
  assert.match(css, /\.tard-horaires a\{color:var\(--creme\)\}/);
  assert.match(css, /\.carte h3,\.liste \.carte h3,\.compacte \.carte h3\{display:block;-webkit-line-clamp:unset;overflow:visible/);
  const page = (corps) => P.gabarit({ lang: 'fr', t, titre: 'Essai · Teufy', description: 'Essai', chemin: '', base: '', corps, compte: '@teufy_official', maj: '' });
  assert.match(page('<div class="liste" id="liste-soirees" tabindex="-1"></div>'), /<a class="saut saut-soirees" href="#liste-soirees">Aller aux soirées<\/a>/);
  assert.doesNotMatch(page('<p>Rien</p>'), /saut-soirees/, 'seulement là où la liste existe');
  for (const l of LANGUES) assert.ok(SAUT_SOIREES[l], l);
  assert.match(site, /<div class="liste" id="liste-soirees" tabindex="-1">/);
  assert.match(css, /\.barre-billets \.bouton\{padding-inline:1\.1em\}/);
});

test('panel14 10 : kit presse : capture ordinateur, date de création (source de vérité), contact presse = adresse existante', () => {
  assert.ok(existsSync(new URL('../site/img/presse/capture-ordinateur.webp', import.meta.url)));
  assert.ok(readFileSync(new URL('../site/img/presse/capture-ordinateur.webp', import.meta.url)).length < 150_000);
  const k = kitPresse({ lang: 'fr', base: '../', T: { fondation: '2021-03', email: 'contact@exemple.fr' } });
  assert.match(k, /<li class="kit-large"><figure><a href="\.\.\/site\/img\/presse\/capture-ordinateur\.jpg" download="teufy-capture-ordinateur\.jpg"><img [^>]*width="1440" height="900"/);
  assert.match(k, /<li>Créé en mars 2021\.<\/li>/);
  assert.match(k, /Contact presse : <a class="lien" href="mailto:contact@exemple\.fr\?subject=[^"]*"><bdi>contact@exemple\.fr<\/bdi><\/a>/);
  assert.doesNotMatch(kitPresse({ lang: 'fr', T: {} }), /Créé en/, 'sans date dans la source : rien');
  assert.match(kitPresse({ lang: 'en', T: { fondation: '2021-03' } }), /Founded in March 2021\./);
  const cfg = JSON.parse(lireF('config.json'));
  assert.equal(Object.values(cfg).find((x) => x && typeof x === 'object' && x.fondation)?.fondation, '2021-03');
});

test('panel14 11 : titre court sur les cartes (Brodinski), fil d\'Ariane propre ; la neige seulement sur l\'accueil et la page de saison', () => {
  const s = S({ id: 'brodinski-2026-12-11', nom: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', lieu: 'Le 109' });
  const c = P.carte(s, { t, base: '../', lang: 'fr' });
  assert.match(c, /<h3><a [^>]*>Brodinski<\/a><\/h3><p class="sous-titre-carte">\+ Tobhi TM &amp; Friends \/ Lariate Club<\/p>/);
  assert.match(c, /data-q="[^"]*tobhi/i, 'la recherche garde le nom entier');
  assert.equal(titreFiche(s).titre, 'Brodinski');
  assert.match(fiche(s), /<nav class="ariane" aria-label="Fil d&#39;Ariane">[^]*? <bdi aria-hidden="true">›<\/bdi> <span aria-current="page">Brodinski<\/span><\/nav>/); // NAV-A02 (23/12/2026) : fil accessible
  const D = new Function(`${tete}; return { pageDecor };`)();
  const doc = (canon, saison) => ({ location: { href: canon }, querySelector: (q) => (q.startsWith('link') ? { href: canon } : q.startsWith('.bandeau-saison') && saison ? { getAttribute: () => saison } : null) });
  assert.equal(D.pageDecor(doc('https://teufyparty.com/')), true);
  assert.equal(D.pageDecor(doc('https://teufyparty.com/noel/', '/noel/')), true);
  assert.equal(D.pageDecor(doc('https://teufyparty.com/ce-soir/', '/noel/')), false);
});

test('panel14 (coordination) : affiche-programme : texte alternatif et légende « Programme de <lieu> », lien « Envoie-la » gardé', () => {
  const s = S({ lieu: "L'Antre", affiche: 'site/affiches/0214d976558b.jpg', dims: [1080, 1350], programme: true, nom: 'X-Mas Party by Nightcore' });
  const m = fiche(s);
  const txt = texteAfficheProgramme("L'Antre");
  assert.equal(txt, "Programme de L'Antre");
  assert.equal(altProgramme("L'Antre", 'fr'), txt);
  assert.match(m, /alt="Programme de L&#39;Antre"/);
  assert.doesNotMatch(m, /alt="Affiche : X-Mas Party/);
  assert.match(m, /<figcaption class="legende-programme">Programme de L&#39;Antre<br><a class="lien" [^>]*>Voir le programme en grand<\/a><\/figcaption><\/figure><p class="envoie-affiche">/); // panel tour 15 : petit programme sous le billet);
  for (const l of LANGUES) assert.ok(altProgramme("L'Antre", l).includes("L'Antre"), l);
  assert.doesNotMatch(P.carte(s, { t, base: '../', lang: 'fr' }), /0214d976558b/); // panel tour 15 : jamais dans une carte
});

test('panel14 (coordination, revu au tour 16) : bouton vers une publication Instagram : « Infos » avec le logo Instagram, jamais « Billets »', () => {
  for (const l of LANGUES) assert.ok(VOIR_ANNONCE[l], l);
  assert.ok(PUBLICATION_INSTA.test('https://www.instagram.com/p/DAbc123/'));
  assert.ok(PUBLICATION_INSTA.test('https://www.instagram.com/reel/DAbc123/'));
  assert.ok(!PUBLICATION_INSTA.test('https://www.instagram.com/kosma.club/'));
  const s = S({ url: 'https://www.instagram.com/p/DAbc123/' });
  const m = fiche(s);
  assert.match(m, /<a class="bouton contour bouton-infos vers-instagram" href="https:\/\/www\.instagram\.com\/p\/DAbc123\/"[^>]*><svg[^]*?<\/svg>Voir sur Instagram<\/a>/ /* panel tour 29 : vers Instagram, le bouton le dit */);
  assert.doesNotMatch(m, />Billets<\/a>/);
  assert.match(fiche(S({ url: 'https://www.instagram.com/reel/X1/' }), { lang: 'en', t: TXT.en }), /<\/svg>See on Instagram<\/a>/);
  // Profil Instagram (pas une publication) : « Voir sur Instagram » (panel tour 29).
  assert.match(fiche(S({ url: '', instagram: 'kosma.club' })), />Voir sur Instagram<\/a>/);
  assert.ok(typeof boutonCarte === 'function');
});
