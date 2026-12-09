// Contrôle terrain du 09/12/2026, lot « agenda et recherche » (testeurs simulés, pas de vrais humains) : fautes de frappe (« tehcno »,
// « techo », « hous »), même liste dans la loupe et après Entrée, « rap samedi toulon », « este fin de semana », « antre », « Ce soir »
// à 2 h avec l'after de 5 h, étiquettes en double, style voisin (trance sous Techno), restaurant proposé pour une soirée, accords
// « 0 soirée » / « 5 حفلات ». Sans réseau ni IA : fonctions extraites de site/app.js, comme les autres tests de recherche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexSoirees } from '../src/site.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
// Recherche texte de la page (tolérance aux fautes des cartes de l'agenda), passée à la couche comme sur le site (ctxSoirees).
const page = app.slice(app.indexOf('  const proche = '), app.indexOf('  // Peu de soirées ce soir'));
const A = new Function(`${tete};
const norm = (x) => versLatin(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
${page};
return { comprendreRecherche, chercherSoireesRech, soireesCouche, soireesRecherche, quandOk, ctxRecherche, distanceRech, trouveTexte, contient, motsUtiles, court, norm,
  texteAutreStyle, separerAutreStyle, lieuHorsSujet, accordSoirees };`)();

const CTX = (auj, iso) => ({ auj, maintenant: Date.parse(iso), trouveTexte: A.trouveTexte, trouveExact: (t, q) => A.trouveTexte(t, q, false),
  unSeulMot: (x) => A.motsUtiles(x).filter((m) => !A.court(m)).length === 1 });
const S = (n, j, o = {}) => ({ n, u: n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), j, v: o.v || 'Nice', f: o.f || 'nice', s: o.s || [], g: o.g || '',
  q: o.q || `${n.toLowerCase()} ${o.g || ''} ${(o.v || 'nice').toLowerCase()}`, w: o.w ?? (o.q || `${o.g || ''} ${n.toLowerCase()} ${(o.v || 'nice').toLowerCase()}`), d: o.d ?? Date.parse(`${j}T21:00:00Z`) });
const JEUDI = CTX('2026-12-10', '2026-12-10T14:00:00Z');

test('terrain 1 : « tehcno » (deux lettres inversées) trouve les soirées techno, comme « tecno »', () => {
  assert.equal(A.distanceRech('tehcno', 'techno'), 1);
  assert.equal(A.distanceRech('tecno', 'techno'), 1);
  assert.ok(A.trouveTexte('je dis techno l antre nice', 'tehcno'), 'texte des cartes');
  assert.ok(A.trouveTexte('brodinski nice', 'bordinski'), 'inversion dans un nom');
  for (const q of ['tehcno', 'tecno', 'techo', 'teckno']) assert.ok(A.comprendreRecherche(q, JEUDI).style.has('techno'), q);
  const items = [S('Je-Dis-Techno', '2026-12-10', { s: ['techno'], g: 'techno' }), S('Les Copains', '2026-12-10', { s: ['commercial'], g: 'pop club' })];
  assert.deepEqual(A.chercherSoireesRech(items, 'tehcno', JEUDI).liste.map((x) => x.n), ['Je-Dis-Techno']);
});

test('terrain 2 : « techo » : la loupe et la page lisent le même texte (genres affichés sur la carte, mot exact d\'abord)', () => {
  // Les genres de l'index de la loupe sont ceux de la carte (coupés à 30 caractères) : « tech house », non affiché, ne compte pas.
  const [x] = indexSoirees([{ id: 'char-bell', nom: 'Char Bell', jour: '2026-12-11', debut: '2026-12-11T21:00:00+01:00', ville: 'Beaulieu-sur-Mer', lieu: 'Casino de Beaulieu',
    genres: 'House · Afro House · Tech House · Arabic House', styles: ['house', 'afro'], description: 'Soirée.', tags: [], artistes: [] }]);
  assert.doesNotMatch(` ${x.w} `, / tech /, x.w);
  assert.doesNotMatch(` ${x.g} `, / tech /, x.g);
  assert.match(x.w, /house afro house/);
  // Mot exact présent dans des soirées : la tolérance aux fautes ne s'applique pas (même règle page / loupe).
  const items = [S("Wado X L'Antre", '2026-12-11', { q: 'wado x l antre l antre nice' }), S("Les Copains d'Abord", '2026-12-10', { q: 'les copains d abord high club nice danser entre potes' })];
  assert.deepEqual(A.chercherSoireesRech(items, 'antre', JEUDI).liste.map((y) => y.n), ["Wado X L'Antre"]);
  // Sans mot exact, la tolérance aux fautes reste (« L'Ante »).
  assert.deepEqual(A.chercherSoireesRech(items, 'ante', JEUDI).liste.length > 0, true);
  // La page applique la même règle (texteOk) et la couche reçoit la recherche exacte de la page.
  assert.match(app, /const fautes = !cartes\.some\(\(k\) => !finies\.has\(k\) && trouveTexte\(k\.dataset\.q, etat\.q, false\)\)/);
  assert.match(app, /trouveExact: \(t, q\) => trouveTexte\(t, q, false\)/);
});

test('terrain 3 : « rap samedi toulon » : la soirée rap à Toulon du samedi suivant avant une soirée RnB ailleurs dans le Var', () => {
  const items = [S('Tiwayo et Betsy Rose', '2026-12-12', { v: 'Hyères', f: 'var', s: ['rap'], g: 'rnb pop' }),
    S('Damn Peach X Café Toulonnais', '2026-12-19', { v: 'Toulon', f: 'var', s: ['rap', 'commercial'], g: 'rap hip hop house', q: 'damn peach x cafe toulonnais les halles de toulon toulon rap hip hop' })];
  const r = A.chercherSoireesRech(items, 'rap samedi toulon', JEUDI);
  assert.deepEqual(r.liste.map((x) => x.n), ['Damn Peach X Café Toulonnais']);
  assert.equal(r.raison, 'date');
  // Sans soirée à Toulon un samedi, on élargit au Var comme avant.
  assert.deepEqual(A.chercherSoireesRech(items.slice(0, 1), 'rap samedi toulon', JEUDI).liste.map((x) => x.n), ['Tiwayo et Betsy Rose']);
});

test('terrain 4 : « este fin de semana » est une expression de moment, jamais un nom cherché', () => {
  for (const q of ['fiesta techno en niza este fin de semana', 'techno niza este finde', 'serata techno nizza questo fine settimana']) {
    const c = A.comprendreRecherche(q, JEUDI);
    assert.equal(c.quand, 'weekend', q); assert.deepEqual(c.mots, [], q); assert.ok(c.style.has('techno') && c.ville.has('nice'), q);
  }
});

test('terrain 5 : « antre » ne trouve pas « restaurant » (mot collé seulement à partir d\'un début de mot) ; restos hors sujet pour une soirée', () => {
  assert.equal(A.contient('gioia restaurant nice restaurant restaurants resto', 'antre'), false);
  assert.equal(A.contient('l antre nice', 'lantre'), true);
  assert.equal(A.contient('frigo 16 nice', 'frigo16'), true);
  assert.equal(A.contient("le dix huit", 'dixuit'), true, 'faute dans un nom coupé (inchangé)');
  // Les lieux de la loupe ne sont plus rapprochés par leur description (« entre amis ») mais par leur nom et leur type.
  assert.match(app, /mots\.every\(\(m\) => contient\(netRech\(`\$\{x\.n\} \$\{x\.d\}`\), m\)\)/);
  const gioia = { n: 'Gioia Restaurant', d: 'Restaurant · Nice', q: 'gioia restaurant nice en soiree' }, club = { n: 'High Club', d: 'Club · Nice', q: 'high club nice' };
  for (const q of ['今晚 尼斯 派对', 'حفلة الليلة نيس', 'soirée ce soir Nice']) {
    assert.equal(A.lieuHorsSujet(gioia, A.norm(q)), true, q);
    assert.equal(A.lieuHorsSujet(club, A.norm(q)), false, q);
  }
  assert.equal(A.lieuHorsSujet(gioia, 'restaurant nice'), false, 'un resto demandé reste proposé');
  assert.equal(A.lieuHorsSujet(gioia, 'gioia'), false, 'un nom de resto tapé seul reste proposé');
});

test('terrain 6 : « Ce soir » à 2 h et à 23 h 30 montre l\'after qui commence à 5 h la même nuit', () => {
  const after = S('DJ K-NET (after)', '2026-12-13', { d: Date.parse('2026-12-13T04:00:00Z') }); // 5 h à Paris
  const ctx2h = A.ctxRecherche({ auj: '2026-12-12', maintenant: Date.parse('2026-12-13T01:00:00Z') }); // dimanche 2 h (nuit du samedi)
  const ctx23h = A.ctxRecherche({ auj: '2026-12-12', maintenant: Date.parse('2026-12-12T22:30:00Z') });
  assert.equal(A.quandOk(after, { quand: 'soir' }, ctx2h), true);
  assert.equal(A.quandOk(after, { quand: 'soir' }, ctx23h), true);
  // Jamais une soirée du lendemain soir, ni l'after d'une autre nuit, ni une journée.
  assert.equal(A.quandOk(S('Dimanche soir', '2026-12-13'), { quand: 'soir' }, ctx23h), false);
  assert.equal(A.quandOk(after, { quand: 'soir' }, A.ctxRecherche({ auj: '2026-12-10', maintenant: Date.parse('2026-12-10T14:00:00Z') })), false);
  assert.equal(A.quandOk({ ...after, m: 'jour' }, { quand: 'soir' }, ctx2h), false);
});

test('terrain 7 : étiquettes de « Compris » jamais en double (« Under €10 Under €10 »)', () => {
  assert.match(app, /const etiquettes = \[\.\.\.new Set\(\[o\.quand === 'date'/);
  const c = A.comprendreRecherche('cheap parties under 10 euros', JEUDI);
  assert.equal(c.prix, '10'); assert.equal(c.prixMax.max, 10); // les deux lectures donnent la même étiquette, affichée une fois
});

test('terrain 8 : pastille Techno : une soirée trance non classée techno dit « Autre style annoncé » ; pas quand la trance est tapée', () => {
  const sh = S('Shaï Hulud', '2026-12-11', { s: [], g: 'trance progressive electro' });
  assert.equal(A.texteAutreStyle(new Set(['techno']), sh.s, sh.g, 'fr', sh.n), 'Autre style annoncé (trance progressive electro)');
  assert.equal(A.texteAutreStyle(new Set(['techno']), sh.s, sh.g, 'fr', sh.n, ['trance']), '');
  assert.equal(A.texteAutreStyle(new Set(['techno']), ['techno'], sh.g, 'fr', sh.n), '', 'classée techno par sa source');
  assert.equal(A.texteAutreStyle(new Set(['techno']), [], 'techno trance', 'fr', 'X'), '', 'techno écrite');
  const r = A.soireesCouche([sh, S('Je-Dis-Techno', '2026-12-11', { s: ['techno'], g: 'techno' })], 'techno', JEUDI);
  assert.deepEqual([...r].map((x) => x.n), ['Je-Dis-Techno', 'Shaï Hulud']); assert.equal(r.bons, 1);
  assert.equal(A.soireesCouche([sh], 'trance', JEUDI).bons, 1, '« trance » tapé : la soirée répond');
});

test('terrain 9 : un style mal tapé est compris (« hous ») ; jamais un mot courant', () => {
  const c = A.comprendreRecherche('afro hous', JEUDI);
  assert.deepEqual([...c.style].sort(), ['afro', 'house']); assert.deepEqual(c.mots, []);
  for (const q of ['reggeaton', 'shata', 'latin']) assert.equal(A.comprendreRecherche(q, JEUDI).style.size, 1, q);
  for (const q of ['hours', 'horse', 'tranche', 'love', 'salle', 'nice']) assert.equal(A.comprendreRecherche(q, JEUDI).style.size, 0, q);
});

test('terrain 10 : nombre de soirées accordé (« 0 soirée », « 5 حفلات », « حفلتان »)', () => {
  assert.equal(A.accordSoirees(0, '1 soirée', '{n} soirées', 'fr'), '0 soirée');
  assert.equal(A.accordSoirees(1, '1 soirée', '{n} soirées', 'fr'), '1 soirée');
  assert.equal(A.accordSoirees(12, '1 soirée', '{n} soirées', 'fr'), '12 soirées');
  assert.equal(A.accordSoirees(0, '1 party', '{n} parties', 'en'), '0 parties');
  assert.equal(A.accordSoirees(5, 'حفلة واحدة', '{n} حفلة', 'ar'), '5 حفلات');
  assert.equal(A.accordSoirees(2, 'حفلة واحدة', '{n} حفلة', 'ar'), 'حفلتان');
  assert.equal(A.accordSoirees(11, 'حفلة واحدة', '{n} حفلة', 'ar'), '11 حفلة');
  assert.equal(A.accordSoirees(1, 'حفلة واحدة', '{n} حفلة', 'ar'), 'حفلة واحدة');
  assert.match(app, /const nb = \(n\) => accordSoirees\(n, T\.soiree, T\.soirees, langueCourte\(\)\);/);
});
