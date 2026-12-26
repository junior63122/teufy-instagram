// Panel tour 28 (09/12/2026), lot « pages » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, BILAN_PREMIUM, blocBilanPremium, pointFormule, cuisineDe, cuisineTexte, cuisineTardive, visuelTeteLieu } from '../src/site.mjs';
import { cssCritique, seulementInteraction, decouperCss, cleRegle } from '../src/css-critique.mjs';
import { TXT, LANGUES, TRAD_FIXES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs');
const brut = lireF('site/style.css');
const css = brut.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}');
const T = JSON.parse(lireF('config.json')).site;
const ALCOOL = /verre offert|free drink|bicchiere offerto|copa gratis|免费饮料|مشروب مجاني|shooter|cocktail offert/i;

test('panel28 1 : bilan Premium : quand, sous quelle forme, par où ; sans chiffre ; 6 langues', () => {
  for (const l of LANGUES) {
    const B = BILAN_PREMIUM[l];
    assert.equal(B.quand.length, 3, l);
    const h = blocBilanPremium({ points: ['Un bilan chiffré chaque mois'] }, l);
    assert.match(h, /<dl class="bilan-quand">/, l);
    assert.doesNotMatch(h.replace(/<[^>]+>|&#?\w+;/g, ''), /\d/, `${l} : aucun chiffre ni date promise`);
    // Chaque case porte le titre de sa colonne (lecture en fiches à 360 px).
    for (const c of B.cols.slice(1)) assert.ok(h.includes(`data-label="${c.replace(/'/g, '&#39;')}"`) || h.includes(`data-label="${c}"`), `${l} : ${c}`);
  }
  assert.match(BILAN_PREMIUM.fr.quand.map((x) => x.join(' ')).join(' '), /e-mail.*Instagram/);
});

test('panel28 1 : bilan dans la grille des formules (après Premium sur téléphone), titres de colonnes sans césure', () => {
  const h = P.blocTarifs({ tr: (x) => x, T, base: '../', lang: 'fr', t: TXT.fr });
  const abos = h.slice(h.indexOf('<div class="abos">'), h.indexOf('<h3 class="tarifs-sous">'));
  assert.match(abos, /class="bilan-premium"/, 'le bilan est dans .abos');
  // Panel tour 31 (organisateurs) : sur téléphone, le bilan passe après les deux formules (Visibilité n'est plus 3 écrans plus bas).
  assert.match(css, /\.abos>\.bilan-premium\{order:1;margin-top:0\}/);
  assert.match(css, /\.abo\.vedette\{order:-1/, 'Premium reste premier sur téléphone');
  assert.match(css, /@media\(min-width:860px\)\{\.abos>\.bilan-premium\{order:2;grid-column:1\/-1\}\}/);
  assert.doesNotMatch(css, /\.bilan-premium th,\.bilan-premium td\{[^}]*hyphens:auto/);
  assert.match(css, /@media\(max-width:560px\)\{[^@]*\.bilan-premium td::before\{content:attr\(data-label\)/);
});

test('panel28 2 : plus de « verre offert » / « free drink » dans les formules, dans aucune langue', () => {
  for (const f of T.tarifs.formules) for (const x of f.points) assert.doesNotMatch(x, ALCOOL, x);
  for (const l of LANGUES) {
    const tr = (x) => (l === 'fr' ? x : TRAD_FIXES[x]?.[l] || P.trad(l, x));
    const h = P.blocTarifs({ tr, T, base: '../', lang: l, t: TXT[l] });
    assert.doesNotMatch(h, ALCOOL, l);
  }
  const point = T.tarifs.formules.find((f) => f.cle === 'visibilite').points.find((x) => /avantage/i.test(x));
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.ok(TRAD_FIXES[point]?.[l], `traduction ${l}`);
  // Filet de sécurité : un point de formule qui offrirait de l'alcool est réécrit.
  assert.equal(pointFormule('Ton avantage (verre offert, code promo…)'), 'Ton avantage (entrée offerte, code promo…)');
});

test('panel28 3 : zoom 200 % (moins de 300 px) : en-tête sur deux lignes avec logo et menu, titre plus petit', () => {
  const m = css.match(/@media\(max-width:299px\)\{(.*?)\}\}/)?.[1] || '';
  assert.match(m, /\.barre:has\(\.tete-btn\)\{flex-wrap:wrap/);
  assert.match(m, /\.barre:has\(\.tete-btn\) \.barre-droite\{display:contents\}/);
  assert.match(m, /\.barre:has\(\.tete-btn\) \.marque\{flex:none/);
  assert.match(m, /\.barre:has\(\.tete-btn\)::after\{content:"";flex-basis:100%;order:1\}/);
  assert.match(m, /\.hero h1[^{]*\{font-size:2\.25rem;hyphens:auto/);
  assert.match(m, /\.propose-langue span[^{]*\{flex:1 1 100%;overflow-wrap:normal/);
  // Ces règles sont dans la feuille critique de chaque modèle (l'en-tête est sur toutes les pages).
  const J = JSON.parse(lireF('site/css-critique.json'));
  for (const [g, cles] of Object.entries(J.groupes)) assert.match(cssCritique(css, cles), /@media\(max-width:299px\)\{[^@]*display:contents/, g);
});

test('panel28 4 : page de lieu : logo au-dessus du titre, visuel à droite (photo relue ou affiche officielle), sinon une colonne', () => {
  // Panel tour 29 : sans visuel, l'en-tête porte les infos pratiques à droite (classe avec-infos) au lieu d'une seule colonne.
  assert.match(site, /<div class="lieu-tete\$\{visuelTete \? ' avec-visuel' : ' avec-infos'\}">/);
  assert.match(css, /\.lieu-tete\{flex-direction:column;align-items:flex-start;gap:14px\}/);
  assert.match(css, /@media\(min-width:900px\)\{\.lieu-tete\.avec-visuel\{display:grid/);
  const s = { id: 'x-2026-12-31', nom: 'Soirée test', debut: '2026-12-31T23:00:00+01:00', affiche: 'site/affiches/inexistante.jpg' };
  const v = visuelTeteLieu({ nom: 'Lieu test', instagram: '' }, [s], { t: TXT.fr, base: '../../', lang: 'fr' });
  assert.match(v, /class="lieu-visuel lieu-visuel-affiche" href="\.\.\/\.\.\/soiree\/x-2026-12-31\/"/);
  assert.match(v, /Prochaine soirée ici/);
  // Programme du mois (pas une affiche de soirée) ou aucune soirée : pas de visuel, rien d'inventé.
  assert.equal(visuelTeteLieu({ nom: 'Lieu test' }, [{ ...s, programme: true }], { t: TXT.fr }), '');
  assert.equal(visuelTeteLieu({ nom: 'Lieu test' }, [], { t: TXT.fr }), '');
});

test('panel28 5 : vignettes de l\'accueil : plus de « · Nice » seul à la ligne (point dessiné par la feuille, ville sous la date)', () => {
  assert.doesNotMatch(site, /<span class="hp-ville">· /);
  assert.match(css, /\.hp-soiree \.hp-ville::before\{content:"· "\}/);
  assert.match(css, /@media\(max-width:979px\)\{\.hero-prochaines \.hp-soiree \.hp-ville\{display:block\}\.hero-prochaines \.hp-soiree \.hp-ville::before\{content:none\}\}/);
  const G = JSON.parse(lireF('site/css-critique.json')).groupes;
  assert.match(cssCritique(css, G.accueil), /\.hero-prochaines \.hp-soiree \.hp-ville::before\{content:none\}/);
});

test('panel28 6 : type de cuisine lu dans les données (description, nom, catégorie), jamais deviné', () => {
  assert.deepEqual(cuisineDe('Restaurant méditerranéen et italien installé sous une véranda'), ['Méditerranéen', 'Italien']);
  assert.deepEqual(cuisineDe("cuisine d'inspiration méditerranéenne et asiatique"), ['Méditerranéen', 'Asiatique']);
  assert.deepEqual(cuisineDe('Restaurant festif avec DJ sets'), []);
  assert.equal(cuisineTexte(['Méditerranéen', 'Italien'], 'en'), 'Mediterranean · Italian');
  assert.deepEqual(cuisineTardive({ categorie: 'Restaurant', nom: 'Crousty Thaï' }), ['Thaï']);
  assert.deepEqual(cuisineTardive({ categorie: 'Pizzeria', nom: 'Pizza Noli' }), [], 'pas « Pizza » sous « Pizzeria »');
  assert.deepEqual(cuisineTardive({ categorie: 'Restaurant', nom: 'Gioia Restaurant' }), []);
  assert.match(site, /ligneCuisine\(cuisineTardive\(l\), lang\)/);
  assert.match(site, /p\.categorie === 'restaurant' \? ligneCuisine\(cuisineDe\(p\.description\), lang\)/);
  assert.match(css, /\.cuisine-type\{/);
});

test('panel28 7 : poids : plus de CSS morte, règles de survol hors de la feuille critique, vide des festivals réduit', () => {
  for (const c of ['guirlande', 'leaflet-zone', 'pop-titre', 'grille-tarifs', 'lieu-initiale', 'vignette-lieu', 'carte-vide']) assert.doesNotMatch(css, new RegExp(`\\.${c}(?![\\w-])`), c);
  assert.ok(seulementInteraction('.bouton:hover,.bouton:focus-visible') && seulementInteraction('.carte.appui'));
  assert.ok(!seulementInteraction('.bouton,.bouton:hover') && !seulementInteraction('details[open]>summary'));
  const J = JSON.parse(lireF('site/css-critique.json'));
  for (const [g, cles] of Object.entries(J.groupes)) {
    const c = cssCritique(css, cles);
    const regles = decouperCss(c).filter((n) => n.type === 'regle');
    assert.ok(!regles.some((n) => seulementInteraction(n.sel)), `${g} : règle de survol dans la feuille critique`);
    assert.ok(c.length < 66_000, `${g} : ${c.length} octets`);
  }
  assert.ok(cleRegle);
  assert.match(css, /@media\(max-width:759px\)\{\.cartes-texte:has\(>\.carte-texte\.festival\)\{padding-bottom:8px\}\.bloc-large:has\(>\.cartes-texte:last-child>\.carte-texte\.festival\)\+\.bloc-large\{margin-top:40px\}\}/);
  // 26/12/2026 : plafond relevé à 282 000 caractères (+ 2 000) pour les micro-interactions demandées par le fondateur (application de ses
  // skills), après retrait de la CSS morte de .orga-visuel et .tard-ville (aucune page ni aucun script ne les produit).
  assert.ok(brut.length < 282_000, `style.css ${brut.length}`);
});
