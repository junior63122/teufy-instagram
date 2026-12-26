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
  // Contrôle terrain du 26/12/2026 (B-26-01) : « /?q=techno » ouvert directement affichait « 2 soirées » (Autres idées comprises), la même
  // recherche tapée « 1 soirée » : majNbRes repart de dataset.base, que rangerAutres doit donc mettre à jour aussi.
  assert.match(r, /if \(!etat\.q\) qsa\('\.nb-res'\)\.forEach\(\(p\) => \{ p\.dataset\.base = p\.textContent = nb\(vis\.length - autres\.length\); \}\);/);
  const m = app.slice(app.indexOf('  function majNbRes()'), app.indexOf('  function majNbRes()') + 400);
  assert.match(m, /const b = p\.dataset\.base \?\? p\.textContent/, 'majNbRes relit dataset.base');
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
});

test('B-09 (fusion du 24/12) : une recherche vide reste vide sur le site français (plus de « free entry » qui cachait toutes les soirées)', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const l = app.split('\n').find((x) => x.startsWith('const aliasRech'));
  assert.ok(l && !l.includes('/$^/'), 'motif qui accepte une chaîne vide');
  for (const s of ['', 'house', 'free party']) assert.equal(s.replace(/(?!)/, '$1free entry'), s);
});
