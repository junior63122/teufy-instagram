// Décisions du comité (personnages simulés) du 19/12/2026, appliquées le même jour (equipe/questions.json) :
//  - « prix-frais-compris » : le prix de la billetterie, frais compris, l'emporte sur celui de l'organisateur ;
//  - « bouton-haut-telephone » : sur téléphone, l'onglet actif remonte en haut ; plus de code du bouton flottant sous 760 px ;
//  - « fil-ariane-listes » : fil d'Ariane visible sur les pages de liste, identique au BreadcrumbList.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { prixBilletterieDabord, prixDeBilletterie } from '../src/filtre-agenda.mjs';
import { fusionner } from '../src/recherche.mjs';
import { fusionnerMemeNuit } from '../src/qualite-soirees.mjs';
import { arianeVisible } from '../src/site.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const EB = 'https://www.eventbrite.fr/e/billets-xmasroc-house-tech-house-au-castelroc-2005969601076';
// XMASROC (Castelroc, 19/12) : Eventbrite « dès 17,18 € » (frais compris), l'organisateur écrit « 15 € en prévente ».
const billetterie = { source: 'eventbrite', name: 'XMASROC – House × Tech House au Castelroc', start: '2026-12-19T18:30:00.000Z', venue: 'Castelroc', city: 'Monaco', url: EB, price: 17.18, tags: [] };
const web = { source: 'web', name: 'XMASROC House Tech House Castelroc', start: '2026-12-19T18:30:00.000Z', venue: 'Castelroc', city: 'Monaco', url: EB, price: 15, confiance: 1, tags: [], offres: [{ url: EB, prix: 15 }] };

test('prix-frais-compris 1 : seul un prix lu sur la billetterie elle-même compte comme prix de billetterie', () => {
  assert.equal(prixDeBilletterie(billetterie), true);
  assert.equal(prixDeBilletterie({ ...billetterie, source: 'web' }), false, 'prix trouvé par la recherche web');
  assert.equal(prixDeBilletterie({ ...billetterie, url: 'https://castelroc.mc/noel' }), false, 'lien qui n’est pas une billetterie');
  assert.equal(prixDeBilletterie({ ...billetterie, price: null }), false);
  assert.equal(prixDeBilletterie({ ...billetterie, price: 0 }), false);
});

test('prix-frais-compris 2 : fusion d’annonces, le prix de la billetterie (frais compris) l’emporte, sur la soirée et sur l’offre', () => {
  const g = prixBilletterieDabord({ ...web, offres: [{ plateforme: 'eventbrite.fr', url: EB, prix: 15 }] }, billetterie);
  assert.equal(g.price, 17.18);
  assert.equal(g._prix_organisateur, 15, 'l’autre prix est gardé en note, jamais affiché');
  assert.deepEqual(g.offres.map((o) => o.prix), [17.18]);
  // Une saisie de l’équipe n’est jamais changée ; sans prix de billetterie, rien ne change (jamais de prix inventé).
  assert.equal(prixBilletterieDabord({ ...web, manuel: true }, billetterie).price, 15);
  assert.equal(prixBilletterieDabord({ ...web }, { ...billetterie, source: 'web' }).price, 15);
  assert.equal(prixBilletterieDabord({ ...web, price: null }, { ...billetterie, price: null }).price, null);
  // Le prix suit la billetterie quand le palier change (fin de prévente : 22,51 €).
  assert.equal(prixBilletterieDabord({ ...web }, { ...billetterie, price: 22.51 }).price, 22.51);
});

test('prix-frais-compris 3 : fusion de la recherche (fusionner) et de la même nuit (fusionnerMemeNuit)', () => {
  const [f] = fusionner([{ ...web, confiance: 5 }, { ...billetterie }]);
  assert.equal(f.price, 17.18);
  assert.ok((f.offres || []).filter((o) => /eventbrite/.test(o.url)).every((o) => o.prix === 17.18), JSON.stringify(f.offres));
  const [m] = fusionnerMemeNuit([{ ...web, source: 'clubs', url: 'https://castelroc.mc/xmasroc' }, { ...billetterie }]);
  assert.equal(m.price, 17.18);
});

test('bouton-haut-telephone : onglet actif qui remonte en haut sur téléphone, bouton flottant gardé sur tablette et ordinateur', () => {
  const css = lire('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /\.haut\{display:none!important\}/, 'plus de bouton masqué par le CSS (code mort retiré)');
  assert.doesNotMatch(css, /\.haut\{bottom:(?:calc\()?(?:84|76|150)px/, 'plus de position téléphone du bouton');
  assert.doesNotMatch(css, /onglets-caches \.haut|\.barre-billets:not\(\[hidden\]\)\) \.haut|html:has\(\.tete-btn\) \.haut/);
  assert.match(css, /\.haut\{position:fixed;inset-inline-end:16px;bottom:18px;z-index:29;width:46px;height:46px/, 'bouton tablette et ordinateur inchangé');
  const js = lire('site/app.js');
  assert.match(js, /haut\.hidden = mobile\.matches \|\| y </, 'bouton flottant jamais affiché sous 760 px');
  assert.match(js, /const mobile = matchMedia\('\(max-width: 759px\)'\)/);
  // Onglet actif : lien « #top » (le navigateur remonte en haut sans recharger : filtres gardés, clavier et lecteur d'écran natifs).
  const site = lire('src/site.mjs');
  assert.match(site, /chemin === 'ce-soir\/' \? `<a class="tete-soir seul-mobile" href="#top" aria-current="page">/, '« Ce soir » dans l’en-tête');
  assert.match(site, /<a href="\$\{chemin === 'ce-soir\/' \? '#top' : `\$\{accueil\}ce-soir\/`\}"\$\{chemin === 'ce-soir\/' \? ' aria-current="page"' : ''\}>/, 'onglet « Ce soir »');
  assert.match(site, /<a class="marque" href="\$\{chemin === '' \? '#top' : accueil \|\| '\.\/'\}"\$\{chemin === '' \? ' aria-current="page"' : ''\}/, 'logo sur l’agenda');
  // Défilement doux sauf mouvement réduit : html.doux (posé seulement sans « réduire les animations ») et repli du mode réduit.
  assert.match(css, /html\.doux\{scroll-behavior:smooth\}/);
  assert.match(js, /if \(!reduit\) addEventListener\('load', \(\) => setTimeout\(\(\) => document\.documentElement\.classList\.add\('doux'\)/);
  // Rien ne doit porter l'identifiant « top » (sinon le lien viserait cet élément au lieu du haut de la page).
  assert.doesNotMatch(site, /id="top"/);
  assert.match(lire('outils/tester-site.cjs'), /l'onglet actif « Ce soir » ne remonte pas en haut/, 'parcours réel dans le testeur du site');
});

const URL_TEST = 'https://teufyparty.com/';
const fil = (l) => ({ '@type': 'BreadcrumbList', itemListElement: l.map(([name, c], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${URL_TEST}${c}` })) });

test('fil-ariane-listes 1 : fil visible construit à partir du BreadcrumbList (libellés et liens identiques)', () => {
  const h = arianeVisible({ ld: [{ '@type': 'Organization' }, fil([['Teufy', ''], ['Ce soir', 'ce-soir/']])], corps: '<section class="hero"></section>', base: '../', lang: 'fr' });
  // Forme (les liens exacts sont vérifiés sur les pages construites, test suivant : l'adresse du site y est connue).
  assert.match(h, /^<nav class="ariane ariane-liste" aria-label="Fil d&#39;Ariane">/);
  assert.match(h, /<span aria-current="page">Ce soir<\/span><\/nav>/);
  assert.match(h, /<i aria-hidden="true">›<\/i>/);
  // Fiches : elles ont déjà leur fil, rien n'est ajouté ; pas de fil à un seul niveau.
  assert.equal(arianeVisible({ ld: [fil([['Teufy', ''], ['X', 'x/']])], corps: '<nav class="ariane"><a href="./">Teufy</a></nav>' }), '');
  assert.equal(arianeVisible({ ld: [fil([['Teufy', '']])], corps: '' }), '');
  assert.equal(arianeVisible({ ld: [], corps: '' }), '');
  // Libellé échappé (jamais de balise injectée par un nom de page).
  const x = arianeVisible({ ld: [fil([['Teufy', ''], ['<b>x</b>', 'x/']])], corps: '', lang: 'en' });
  assert.doesNotMatch(x, /<b>x<\/b>/);
  assert.match(x, /aria-label="Breadcrumb"/);
  const css = lire('site/style.css');
  assert.match(css, /\.ariane-liste a\{[^}]*min-height:44px;min-width:44px/, 'zone tactile de 44 px');
  assert.match(css, /\.ariane-liste\{display:flex;align-items:center;gap:6px;min-height:44px;margin:0/, 'hauteur fixe dès le 1er affichage (feuille critique), sans saut');
  const J = JSON.parse(lire('site/css-critique.json'));
  for (const g of ['agenda', 'autres', 'ce-soir', 'lieux']) assert.ok(J.groupes[g].includes(' || .ariane-liste') && J.groupes[g].includes(' || .ariane-liste a'), `feuille critique ${g}`);
  assert.match(css, /\[dir=rtl\] \.ariane-liste i\{display:inline-block;transform:scaleX\(-1\)\}/, 'séparateur retourné en arabe');
});

// Pages construites (site reconstruit par le robot ou en local) : sur un échantillon de pages de liste dans les 6 langues, le fil visible
// a exactement les libellés et les liens du BreadcrumbList. Les pages d'avant la reconstruction (sans le fil) sont ignorées, sauf si une
// seule page de l'échantillon l'a déjà : alors toutes doivent l'avoir.
const ECHANTILLON = ['soirees-nice/', 'ce-soir/', 'faq/', 'actus/', 'festivals/', 'soirees-techno/', 'clubs-bars/', 'en/ce-soir/', 'it/soirees-cannes/', 'es/faq/', 'zh/actus/', 'ar/soirees-monaco/'];
const texte = (s) => s.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[\s\u00a0\u202f]+/g, ' ').trim();

test('fil-ariane-listes 2 : correspondance exacte fil visible / BreadcrumbList sur les pages construites', () => {
  const pages = ECHANTILLON.map((c) => [c, `${c}index.html`]).filter(([, f]) => existsSync(new URL(`../${f}`, import.meta.url))).map(([c, f]) => [c, lire(f)]);
  const avecFil = pages.filter(([, h]) => /<nav class="ariane ariane-liste"/.test(h));
  if (!avecFil.length) return; // pages construites avant cette version : le robot les reconstruit
  assert.equal(avecFil.length, pages.length, `pages sans fil visible : ${pages.filter(([, h]) => !/<nav class="ariane ariane-liste"/.test(h)).map(([c]) => c).join(', ')}`);
  for (const [c, h] of pages) {
    const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => [JSON.parse(m[1])].flat());
    const bc = ld.find((x) => x['@type'] === 'BreadcrumbList');
    assert.ok(bc, `${c} : BreadcrumbList`);
    const site = h.match(/<link rel="canonical" href="([^"]+)"/)[1].slice(0, -c.length);
    const nav = h.match(/<nav class="ariane ariane-liste"[^>]*>([\s\S]*?)<\/nav>/)[1];
    const vus = [...nav.matchAll(/<a href="([^"]*)">([\s\S]*?)<\/a>|<span aria-current="page">([\s\S]*?)<\/span>/g)];
    assert.equal(vus.length, bc.itemListElement.length, `${c} : nombre de niveaux`);
    bc.itemListElement.forEach((it, i) => {
      const [, href, nomLien, nomPage] = vus[i];
      assert.equal(texte(nomLien ?? nomPage), texte(it.name), `${c} : libellé ${i + 1}`);
      const cible = i === vus.length - 1 ? `${site}${c}` : new URL(href, `${site}${c}`).href;
      assert.equal(cible, it.item, `${c} : lien ${i + 1}`);
    });
    // Le fil est le premier élément du contenu : il ne repousse que de 44 px, le titre reste au premier écran (tests du site).
    assert.match(h, /<main id="contenu" tabindex="-1">\s*<nav class="ariane ariane-liste"/, `${c} : fil en tête du contenu`);
  }
});
