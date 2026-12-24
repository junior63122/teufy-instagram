// Contrôle terrain du 24/12/2026, lot « agenda et recherche » (testeurs simulés, pas de vraies personnes) : chaque défaut corrigé
// a son test, qui l'aurait détecté. Sans réseau ni IA : fonctions de site/app.js extraites comme dans les autres tests de recherche.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, styleAffiche, stylesEcritsFr, motsStyleApp, texteRechercheSoiree } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const page = app.slice(app.indexOf('  const proche = '), app.indexOf('  // Peu de soirées ce soir'));
const A = new Function(`${tete};
const norm = (x) => versLatin(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
${page};
return { aliasRech, comprendreRecherche, chercherSoireesRech, texteAutreStyle, styleOkRech, trouveTexte, motsUtiles, court };`)();
const CTX = { auj: '2026-12-23', maintenant: Date.parse('2026-12-23T14:00:00Z'), trouveTexte: A.trouveTexte, trouveExact: (t, q) => A.trouveTexte(t, q, false),
  unSeulMot: (x) => A.motsUtiles(x).filter((m) => !A.court(m)).length === 1 };
const KEEN = { id: 'keen-v-2027-01-01', nom: 'Keen V', debut: '2027-01-01T20:00:00+01:00', fin: '', jour: '2027-01-01', lieu: 'Zénith de Toulon', ville: 'Toulon', adresse: '', prix: 44, offres: [], styles: [], tags: [], genres: '', url: '', filtreVille: 'var', zone: 'cote',
  accroche: 'Keen V live à Toulon, 20h', description: 'Keen V en concert au Zénith de Toulon.' };

test('B-01 : « Tout effacer » efface aussi la lecture de la recherche (plus de bandeau « Compris : House »)', () => {
  const i = app.indexOf("if (!e.target.closest('.reinit-filtres')) return;"), h = app.slice(i, i + 800);
  assert.match(h, /compris = prixMaxTape = null; avantAuto\.fait = reponseSeule = false;/);
  // le bandeau est caché dès que compris est vide
  assert.match(app, /if \(!compris \|\| !liste\) \{ if \(bloc\) bloc\.hidden = true; return; \}/);
});

test('B-02 : un filtre de prix posé à la main reste actif pendant une recherche tapée (sauf l\'étape qui le relâche en le disant)', () => {
  const t = app.slice(app.indexOf('const tenter = (o) =>'), app.indexOf('const etapes = etapesRecherche(c);'));
  assert.match(t, /etat\.prix = o\.prix \|\| \(o\.prixLibre \? 'tout' : avantAuto\.prix\);/);
  assert.doesNotMatch(t, /etat\.prix = o\.prix \|\| 'tout'/);
});

test('B-03 : « soirée étudiante », « student party », « festa studenti » trouvent la soirée étudiante (accroche comprise)', () => {
  // La marque cachée suit la règle de la page Soirées étudiantes : l'accroche compte.
  assert.match(src, /etudiant: RE_ETUDIANT\.test\(`\$\{e\.name\} \$\{\(e\.tags \|\| \[\]\)\.join\(' '\)\} \$\{e\.public_cible \|\| ''\} \$\{e\.accroche \|\| ''\}`\)/);
  const s = { nom: "What's Up Nice", lieu: 'High Club', ville: 'Nice', genres: 'Hits · Hip-Hop', styles: ['commercial'], tags: [], accroche: 'Le grand rendez-vous étudiant et jeune niçois du vendredi soir face à la mer.', etudiant: true };
  const q = texteRechercheSoiree(s);
  assert.match(q, /teufyetudiant/);
  const items = [{ n: s.nom, u: 'wun', j: '2027-01-22', v: 'Nice', f: 'nice', s: s.styles, g: 'hits hip hop', q, w: q, d: Date.parse('2027-01-22T22:00:00Z') },
    { n: 'Autre', u: 'autre', j: '2027-01-22', v: 'Nice', f: 'nice', s: ['techno'], g: 'techno', q: 'autre techno nice', w: 'autre techno nice', d: Date.parse('2027-01-22T22:00:00Z') }];
  for (const x of ['soiree etudiante', 'soirees etudiantes', 'student party', 'festa studenti', 'etudiante']) assert.deepEqual(A.chercherSoireesRech(items, x, CTX).liste.map((y) => y.n), ["What's Up Nice"], x);
});

test('B-04 : sur la carte, « Autre style annoncé » ne répète pas le genre déjà écrit au-dessus', () => {
  const t = A.texteAutreStyle(new Set(['techno']), ['techno', 'house', 'afro'], 'Hip Hop · Reggaeton · House', 'fr');
  assert.equal(t, 'Autre style annoncé (hip hop · reggaeton · house)'); // la couche, sans genre affiché, le garde
  const m = app.slice(app.indexOf('  function marquerAutreStyle() {'), app.indexOf('  const placesAutres = new Map();'));
  const re = m.match(/m\.textContent = t\.replace\((\/.+?\/), ''\)/);
  assert.ok(re, 'le marqueur de carte retire la parenthèse');
  const rx = new Function(`return ${re[1]}`)();
  assert.equal(t.replace(rx, ''), 'Autre style annoncé');
  assert.equal(A.texteAutreStyle(new Set(['techno']), ['rap'], 'Hard Bounce', 'zh').replace(rx, ''), '公布的是其他风格');
});

test('B-05 : le compteur d\'un filtre Styles ne compte pas les « Autres idées »', () => {
  const r = app.slice(app.indexOf('  function rangerAutres() {'), app.indexOf('  // Tri : par date'));
  assert.match(r, /if \(!etat\.q\) qsa\('\.nb-res'\)\.forEach\(\(p\) => \{ p\.textContent = nb\(vis\.length - autres\.length\); \}\);/);
});

test('B-06 : « Concert » sur la vignette dans les 6 langues (lu sur la soirée française, pas sur la traduction)', () => {
  assert.equal(styleAffiche(KEEN, TXT.fr, 'fr'), 'Concert');
  const es = { ...KEEN, accroche: 'Keen V en vivo en Toulon, 20h', description: 'Keen V en vivo en el Zénith de Toulon.' };
  assert.notEqual(styleAffiche(es, TXT.es, 'es'), P.trad('es', 'Concert'), 'sans le drapeau, la traduction perdait le concert');
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.equal(styleAffiche({ ...es, concert: true }, TXT[l], l), P.trad(l, 'Concert'), l);
  assert.match(src, /const vf = \(s\) => \(\{ concert: estConcertAssis\(s\),/);
  assert.match(src, /if \(s\.concert \?\? estConcertAssis\(s\)\) return trad\(lang, 'Concert'\);/);
});

test('B-07 : le menu Prix montre le prix tapé dans la recherche (« moins de 10 euros »)', () => {
  assert.match(app, /const pt = g\.dataset\.filtre === 'prix' && prixMaxTape && etat\.prix === 'tout', actifs = pt \? \[pucePrix\(langueCourte\(\), prixMaxTape\)\]/);
  assert.match(app, /: pt \|\| !g\.querySelector\('button\[data-v="tout"\]\.actif'\)\);/);
});

test('B-08 : le résumé d\'un menu prend la virgule de la langue (arabe « ، », chinois « 、 »)', () => {
  assert.match(app, /actifs\.join\(\{ zh: '、', ar: '، ' \}\[langueCourte\(\)\] \|\| ', '\)/);
  assert.doesNotMatch(app, /: actifs\.join\(', '\);/);
});

test('B-09 : « free party » tapé hors du site français = soirées gratuites ; en français, la rave (techno)', () => {
  const avant = globalThis.document;
  try {
    globalThis.document = { documentElement: { lang: 'en' } };
    const en = A.comprendreRecherche(A.aliasRech('free party'), CTX);
    assert.equal(en.prix, 'gratuit'); assert.equal(en.style.size, 0);
    assert.equal(A.comprendreRecherche(A.aliasRech('free parties nice'), CTX).prix, 'gratuit');
    globalThis.document = { documentElement: { lang: 'fr' } };
    const fr = A.comprendreRecherche(A.aliasRech('free party'), CTX);
    assert.ok(fr.style.has('techno')); assert.equal(fr.prix, null);
  } finally { if (avant === undefined) delete globalThis.document; else globalThis.document = avant; }
  // sans page (tests de la couche), rien ne change
  assert.ok(A.comprendreRecherche(A.aliasRech('free party'), CTX).style.has('techno'));
});

test('AG-03 : « Concerts · Live » et les autres styles donnent les mêmes soirées dans les 6 langues (styles lus en français)', () => {
  // La liste des mots est celle du filtre de site/app.js (une seule source).
  const m = motsStyleApp();
  assert.deepEqual(m.live, ['live', 'concert', 'concerts']);
  assert.ok(m.techno.includes('techno') && !Object.values(m).flat().includes('electro'));
  assert.equal(stylesEcritsFr(KEEN), 'live');
  assert.equal(stylesEcritsFr({ ...KEEN, accroche: 'Le rendez-vous généraliste du samedi', genres: 'Hip Hop · Reggaeton' }), 'latino rap commercial');
  // Carte traduite : data-sv vient de la soirée française, même quand la traduction perd le mot (« en vivo »).
  const es = { ...KEEN, accroche: 'Keen V en vivo en Toulon, 20h', sv: stylesEcritsFr(KEEN) };
  const c = P.carte(es, { t: TXT.es, base: '../../', lang: 'es' });
  assert.match(c, / data-sv="live"/);
  assert.doesNotMatch(P.carte(KEEN, { t: TXT.fr, base: '', lang: 'fr' }), /data-sv=/, 'en français, le texte de la carte suffit');
  // Le filtre lit data-sv avant le texte traduit (page et compteur de la recherche).
  assert.equal((app.match(/styleOkRech\(etat\.style, \(c\.dataset\.styles \|\| ''\)\.split\(' '\), c\.dataset\.sv \?\? texteVisible\(c\)\)/g) || []).length, 2);
  assert.equal(A.styleOkRech(new Set(['live']), [], 'live'), true);
  assert.equal(A.styleOkRech(new Set(['live']), [], ''), false, 'data-sv vide : la traduction (« live wines ») ne fait plus entrer une soirée');
// Contrôle terrain du 24/12/2026 : défauts rejoués puis corrigés. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nettoyerSoirees, prixDeGroupe, prixSurPlace } from '../src/qualite-soirees.mjs';
import { extractEvents } from '../src/extract.mjs';
import { nomDepuisId } from '../src/site.mjs';

// Texte et offre relus le 23/12/2026 (UTC) sur https://www.bizouk.com/events/details/xmas-after-christmas/136088.
const XMAS = {
  source: 'web', source_site: 'bizouk.com', name: 'Xmas After Christmas', start: '2026-12-26T19:00:00.000Z', venue: 'Le Skipper', city: 'Saint-Mandrier-sur-Mer',
  url: 'https://bizouk.com/events/details/xmas-after-christmas/136088', price: 20.99, tags: ['zouk'],
  description: "Envie de prolonger les fêtes au bord de l'eau ? Direction Le Skipper à Saint-Mandrier pour la Xmas After Christmas. Une formule repas avec couscous marocain est proposée dès 20,99 euros sur réservation. Pense à bloquer ta prévente sur Bizouk pour assurer ta soirée festive en bord de mer.",
  offres: [{ plateforme: 'bizouk.com', url: 'https://www.bizouk.com/events/details/xmas-after-christmas/136088', prix: 20 }],
};

test('F-04 : le prix d\'un repas (Xmas After Christmas, Bizouk « Repas 20,99 € ») ne devient jamais le prix d\'entrée', () => {
  const x = prixDeGroupe(XMAS);
  assert.equal(x.price, null);
  assert.equal(x.offres[0].prix, null);
  const [n] = nettoyerSoirees([XMAS]);
  assert.equal(n.price, null);
  // Lecture de la billetterie : une page qui ne vend qu'un repas ne donne pas de prix d'entrée.
  const ld = (offers) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: 'Xmas After Christmas', startDate: '2026-12-26T20:00:00+01:00', location: { '@type': 'Place', name: 'Le Skipper', address: { '@type': 'PostalAddress', addressLocality: 'Saint-Mandrier-sur-Mer' } }, offers })}</script>`;
  const [e] = extractEvents(ld([{ '@type': 'Offer', name: 'Repas', price: '20.99', priceCurrency: 'EUR', availability: 'https://schema.org/InStock' }]), { source: 'bizouk', baseUrl: XMAS.url });
  assert.equal(e.price ?? null, null);
  const [f] = extractEvents(ld([{ '@type': 'Offer', name: 'Repas', price: '20.99' }, { '@type': 'Offer', name: 'Entrée', price: '10' }]), { source: 'bizouk', baseUrl: XMAS.url });
  assert.equal(f.price, 10);
  // Une formule « dîner + soirée » reste un prix d'entrée.
  assert.equal(prixDeGroupe({ ...XMAS, description: 'Dîner + soirée à 20,99 € sur réservation.' }).price, 20.99);
  // « Au menu ce soir » annonce un programme, pas un repas : le prix d'entrée reste.
  assert.equal(prixDeGroupe({ price: 15, offres: [], description: "Au menu ce soir : techno et house jusqu'à 5 h, 15 € la place." }).price, 15);
});

test('F-05 : Bal Féérique de Noël garde son pass à 30 € et ne dit plus « 10 € sur place »', () => {
  const b = JSON.parse(readFileSync(new URL('../evenements-manuels.json', import.meta.url), 'utf8')).find((e) => /Bal Féérique/.test(e.name));
  assert.ok(b, 'fiche manuelle du Bal Féérique');
  const e = { source: 'teufy', ...b, manuel: true, start: new Date(b.start).toISOString(), end: new Date(b.end).toISOString() };
  const [n] = nettoyerSoirees([e]);
  assert.equal(n.price, 30);
  assert.equal(n.prix_sur_place, undefined);
  // Un supplément payé à l'entrée n'est pas un prix sur place ; un vrai prix sur place reste relevé.
  assert.equal(prixSurPlace({ source: 'shotgun', price: 30, description: 'Supplément de 10 € à l\'entrée après 18 h.' }).prix_sur_place, undefined);
  assert.equal(prixSurPlace({ source: 'shotgun', price: 30, description: 'Entrée 20 € sur place.' }).prix_sur_place, 20);
  assert.equal(prixSurPlace({ source: 'shotgun', price: 30, description: 'Entrée 20 € sur place, sans supplément.' }).prix_sur_place, 20);
  // Une vraie réservation de table reste écartée.
  assert.equal(prixDeGroupe({ price: 150, description: 'Réservation de table à 150 €.' }).price, null);
});

test('Club 55 de Menton : plus aucune source du Club 55 de Ramatuelle (Pampelonne)', () => {
  const d = JSON.parse(readFileSync(new URL('../contenus/lieux-nuit.json', import.meta.url), 'utf8'));
  const l = d.lieux.find((x) => x.slug === 'le-club-55-menton');
  assert.ok(l, 'le lieu reste (aucune source ne dit ce qu\'il est)');
  for (const u of l.details?.sources || []) assert.doesNotMatch(u, /club55\.fr|riviera-villages\.com\/club-55|tavily\.com\/knowledge/);
});

test('Alerte controle-donnees « Bonnard club club » : mot de type répété écrit une seule fois', () => {
  assert.equal(nomDepuisId('bonnard-club-club-2026-11-10'), 'Bonnard club');
  assert.equal(nomDepuisId('boum-boum-basement-2026-11-12'), 'Boum boum basement');
});
