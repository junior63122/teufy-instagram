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
// Contrôle terrain du 23/12/2026, défauts restants corrigés le 24/12/2026 : chaque défaut a son test (il l'aurait détecté).
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { pourTests as P, heureAnglaise, libelleInfos, texteIcs, fichierIcs, siteOfficielLieu, filFiche } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';
import { siteDeNosLieux } from '../src/filtre-agenda.mjs';
import { accueilDUnAutre } from '../src/comptes.mjs';

const tr = (x) => x;
const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', ...o });
const fiche = (s, { lang = 'fr', soirees = [s] } = {}) => { const h = P.pageSoiree({ lang, t: TXT[lang], tr, base: '../../', compte: '@teufy_official', T: { email: 'contact@exemple.fr' }, chemin: `soiree/${s.id}/`, s, soirees, maj: '', lieux: [] }); return h.slice(h.indexOf('<main'), h.indexOf('</main>')); };
const ids = (html) => [...html.matchAll(/<article class="carte[^"]*"[^>]*data-id="([^"]+)"/g)].map((m) => m[1]);

test('C-07 : « Le même soir » s\'affiche dans l\'ordre du choix (même secteur, puis distance), pas affiche d\'abord', () => {
  // Antibes (cas du contrôle) : Nice à 19 km avec affiche et plus tôt, Cannes à 7,8 km sans affiche ; Juan-les-Pins même secteur.
  const moi = S({ id: 'moi', ville: 'Antibes', filtreVille: 'antibes', lat: 43.5808, lng: 7.1251 });
  const nice = S({ id: 'nice', ville: 'Nice', filtreVille: 'nice', lat: 43.6961, lng: 7.2718, debut: '2026-12-31T19:00:00.000Z', affiche: 'site/affiches/a.jpg' });
  const cannes = S({ id: 'cannes', ville: 'Cannes', filtreVille: 'cannes', lat: 43.5513, lng: 7.0128, debut: '2026-12-31T23:00:00.000Z' });
  const juan = S({ id: 'juan', ville: 'Antibes', filtreVille: 'antibes', lat: 43.5700, lng: 7.1100, debut: '2026-12-31T23:30:00.000Z' });
  const m = fiche(moi, { soirees: [moi, nice, cannes, juan] });
  assert.deepEqual(ids(m.slice(m.indexOf('class="similaires'))), ['juan', 'cannes', 'nice']);
  // À égalité (même secteur, distance inconnue) : affiches d'abord puis heures, comme avant (panel tour 11).
  const a = S({ id: 'a', debut: '2026-12-31T18:00:00Z' }), b = S({ id: 'b', debut: '2026-12-31T23:00:00Z', affiche: 'site/affiches/b.jpg' });
  const moi2 = S({ id: 'moi2' }), m2 = fiche(moi2, { soirees: [moi2, a, b] });
  assert.deepEqual(ids(m2.slice(m2.indexOf('class="similaires'))), ['b', 'a']);
});

test('C-11 : le fichier calendrier est dans la langue de la page (libellés et rappels), un fichier par langue', () => {
  const s = S({ url: 'https://shotgun.live/fr/events/essai', accroche: 'Une nuit techno au bord de la mer' });
  const fr = texteIcs(s, { lang: 'fr', compte: '@teufy_official' }).replace(/\r\n /g, '');
  assert.match(fr, /DESCRIPTION:Une nuit techno[^]*Billets : https/);
  assert.match(fr, /DESCRIPTION:Demain : Essai/); assert.match(fr, /DESCRIPTION:Dans 2 h : Essai/);
  const en = texteIcs(s, { lang: 'en', compte: '@teufy_official', tr: (x) => (x === s.accroche ? 'A techno night by the sea' : x) }).replace(/\r\n /g, '');
  assert.match(en, /A techno night by the sea\\nTickets : https/);
  assert.match(en, /DESCRIPTION:Tomorrow : Essai/); assert.match(en, /DESCRIPTION:In 2 hours : Essai/);
  for (const lang of LANGUES.filter((l) => l !== 'fr')) {
    const x = texteIcs(s, { lang, compte: '@teufy_official' }).replace(/\r\n /g, '');
    assert.doesNotMatch(x, /Billets :|Demain :|Dans 2 h :|Une nuit techno/, `${lang} : texte français dans l'agenda`);
  }
  assert.equal(fichierIcs('x-2026-12-31'), 'x-2026-12-31.ics');
  assert.equal(fichierIcs('x-2026-12-31', 'ar'), 'x-2026-12-31.ar.ics');
  assert.match(fiche(s, { lang: 'en' }), /href="\.\.\/\.\.\/site\/ics\/essai-2026-12-31\.en\.ics" download>Add to calendar</);
  assert.match(fiche(s), /href="\.\.\/\.\.\/site\/ics\/essai-2026-12-31\.ics" download>/);
});

test('C-13 : « Infos » vers un événement Facebook dit « Voir sur Facebook » (toutes les langues)', () => {
  const s = S({ url: 'https://www.facebook.com/events/1157920890251618/' });
  assert.equal(libelleInfos(s, TXT.fr), 'Voir sur Facebook');
  assert.equal(libelleInfos(s, TXT.en), 'See on Facebook');
  for (const l of LANGUES) assert.match(libelleInfos(s, TXT[l]), /Facebook/, l);
  assert.match(fiche(s), /class="bouton contour bouton-infos"[^>]*>Voir sur Facebook</);
  assert.equal(libelleInfos(S({ url: 'https://www.mairie-exemple.fr/agenda' }), TXT.fr), 'Infos');
  assert.equal(libelleInfos(S({ url: 'https://www.instagram.com/p/abc/' }), TXT.fr), 'Voir sur Instagram');
});

test('C-14 : « Site du lieu » ne mène jamais à l\'accueil d\'un autre site (port de Saint-Laurent-du-Var pour le Monkeys Bar)', () => {
  assert.equal(accueilDUnAutre('https://port-saint-laurent.com', 'Monkeys Bar'), true);
  assert.equal(siteOfficielLieu({ nom: 'Monkeys Bar', site: 'https://port-saint-laurent.com' }), '');
  assert.equal(siteDeNosLieux({ venue: 'Monkeys Bar', city: 'Saint-Laurent-du-Var' }, [{ nom: 'Monkeys Bar', ville: 'Saint-Laurent-du-Var', site: 'https://port-saint-laurent.com' }]), '');
  // Les vrais sites restent : domaine au nom du lieu, ou page intérieure propre au lieu.
  assert.equal(siteOfficielLieu({ nom: 'Le Zéphyr Club', site: 'https://zephyr-club-essai.fr' }), 'https://zephyr-club-essai.fr');
  assert.equal(siteOfficielLieu({ nom: 'Jimmy’z', site: 'https://www.montecarlosbm.com/fr/nightlife/jimmyz-monte-carlo' }), 'https://www.montecarlosbm.com/fr/nightlife/jimmyz-monte-carlo');
  assert.equal(siteOfficielLieu({ nom: 'Le 109', site: 'https://le109-essai.fr/' }), 'https://le109-essai.fr/');
  assert.equal(accueilDUnAutre('https://exemple.fr', ''), false, 'sans nom de lieu : pas de refus');
  assert.equal(siteDeNosLieux({ venue: 'Kosma Club', city: 'Nice' }, [{ nom: 'Kosma Club', ville: 'Nice', site: 'https://kosmaclub.com' }]), 'https://kosmaclub.com');
});

test('C-15 : 23:55 est « 11:55 pm » en anglais (comme « 23h55 » en français) ; « midnight » pour 00:00 et 23:59 seulement', () => {
  assert.equal(heureAnglaise('23:55'), '11:55 pm');
  assert.equal(heureAnglaise('23:59'), 'midnight');
  assert.equal(heureAnglaise('00:00'), 'midnight');
  const s = S({ id: 'black-code-2026-12-26', nom: 'Black Code', debut: '2026-12-26T22:55:00.000Z', jour: '2026-12-26' });
  const en = fiche(s, { lang: 'en' }), fr = fiche(s);
  assert.match(en, /11:55 pm/); assert.doesNotMatch(en.slice(0, en.indexOf('class="similaires') > 0 ? en.indexOf('class="similaires') : undefined), /midnight/);
  assert.match(fr, /23h55/);
});

test('NAV-A02 : fil d\'Ariane des fiches (soirée, lieu, actu) nommé, page en cours marquée, séparateurs cachés', () => {
  const f = filFiche('en', ['<a href="./">Teufy</a>'], 'X');
  assert.equal(f, '<nav class="ariane" aria-label="Breadcrumb"><a href="./">Teufy</a> <bdi aria-hidden="true">›</bdi> <span aria-current="page">X</span></nav>');
  for (const lang of ['fr', 'en', 'ar']) {
    const nav = fiche(S(), { lang }).match(/<nav class="ariane"[^>]*>[^]*?<\/nav>/)[0];
    assert.match(nav, /^<nav class="ariane" aria-label="[^"]+">/, lang);
    assert.match(nav, /<span aria-current="page">Essai<\/span><\/nav>$/, lang);
    assert.doesNotMatch(nav.replace(/<[^>]+>[^<]*<\/(?:a|span)>|<bdi aria-hidden="true">›<\/bdi>|<[^>]+>/g, ''), /›/, `${lang} : « › » lu à voix haute`);
  }
  // Fiches de lieu et articles d'actus : le même composant, plus aucun fil écrit à la main.
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(site, /<nav class="ariane"><a/);
  assert.equal((site.match(/\$\{filFiche\(lang, \[/g) || []).length, 3, 'soirée, actu, lieu');
// Contrôle terrain du 24/12/2026 : chaque défaut corrigé reçoit le test qui l'aurait détecté (identifiant dans le titre).
// Les testeurs sont des simulations, pas de vrais humains. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const app = lireF('site/app.js'), css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { planGrille };`)();

test('E-02 : les copies « Tendance du moment » de /clubs-bars/ n’ont plus le même id que la fiche de leur ville', () => {
  const t = TXT.fr, tr = (x) => x, ctx = { t, tr, base: '../', lang: 'fr' };
  const lieux = ['high-club-nice', 'boka-club-toulon', 'jimmy-z-monte-carlo-monaco'].map((slug, i) => ({ nom: `Lieu ${i}`, type: 'club', ville: 'Nice', slug }));
  // Bloc Tendance (tendance = true) puis les listes par ville (tendance = false), comme dans pageLieux.
  const html = lieux.map((l, i) => P.carteLieu(l, ctx, i, true)).join('') + lieux.map((l, i) => P.carteLieu(l, ctx, i)).join('');
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `id en double : ${ids.join(', ')}`);
  // L'ancre #high-club-nice mène à la fiche de la section de la ville, pas à la copie Tendance.
  assert.match(P.carteLieu(lieux[0], ctx, 0), /<article class="fiche-lieu[^"]*" id="high-club-nice"/);
  assert.match(P.carteLieu(lieux[0], ctx, 0, true), /<article class="fiche-lieu tendance[^"]*" id="tendance-high-club-nice"/);
  // Le lien de la copie mène toujours à la page du lieu.
  assert.match(P.carteLieu(lieux[0], ctx, 0, true), /href="\.\.\/clubs-bars\/high-club-nice\/"/);
});

test('E-03 : les grilles de lieux (.fiches) sont tassées en colonnes comme les grilles de soirées, sans carte étirée', () => {
  const GR = app.match(/const GR = '([^']+)';/);
  assert.ok(GR, 'sélecteur des grilles tassées');
  assert.ok(GR[1].startsWith('main .grille,'), 'les grilles de soirées restent tassées');
  assert.ok(GR[1].endsWith(',main .fiches[data-max]:not([data-grouper])'), 'grilles des annuaires de lieux tassées (pas les listes regroupées ni le classement Tendance, sans data-max)');
  assert.match(app, /const completerRangees = \(\) => \{ completerRangees0\(\); qsa\(GR\)\.forEach\(tasser\); \};/);
  assert.match(app, /x\.querySelectorAll\(GR\)\.forEach\(tasser\); if \(x\.matches\(GR\)\) tasser\(x\);/, 'section de lieux tassée quand elle s’affiche');
  // Jamais de vide sous le texte d'une carte de lieu (panel 26) : la dernière carte d'une colonne n'est pas étirée.
  assert.match(css, /\.fiches\[data-tasse\]>\.fiche-lieu\{align-self:start!important\}/);
  // Section Monaco relevée le 19/12 en 1440 px (hauteurs des 6 cartes, écart 18 px) : en rangées fixes, 288 px de vide sous
  // New Moods ; tassées, l'écart entre le bas des colonnes est bien plus petit.
  const h = [528, 279, 567, 502, 239, 413], ecart = 18;
  const rangees = Math.max(...[0, 3].flatMap((d) => { const r = h.slice(d, d + 3), m = Math.max(...r); return r.map((x) => m - x); }));
  assert.equal(rangees, 288);
  const p = F.planGrille(h.map((x) => ({ h: x, hLarge: 0, cap: 0 })), 3, ecart);
  const bas = [0, 0, 0], nb = [0, 0, 0];
  h.forEach((x, i) => { const c = p.col[i]; bas[c] += (nb[c] ? ecart : 0) + x; nb[c]++; });
  assert.ok(Math.max(...bas) - Math.min(...bas) <= 120, `bas des colonnes : ${bas.join(', ')}`);
});

test('E-04 : la mini-carte ne décale plus la page (mentions repliées dès leur pose)', () => {
  const nc = app.slice(app.indexOf('const nouvelleCarte = '), app.indexOf('return m;', app.indexOf('const nouvelleCarte = ')));
  // Les mentions ne sont plus posées dépliées puis repliées au chargement (décalage de 0,02 à 0,16 relevé) :
  // elles sont ajoutées au chargement et repliées dans la même tâche.
  assert.doesNotMatch(nc.slice(0, nc.indexOf("m.once('load'")), /AttributionControl/);
  assert.match(nc, /m\.once\('load', \(\) => \{ m\.addControl\(new ml\.AttributionControl\(\{ compact: true \}\), 'bottom-right'\); if \(conteneur\.clientWidth < 720\) conteneur\.querySelector\('\.maplibregl-ctrl-attrib'\)\?\.classList\.remove\('maplibregl-compact-show'\);/);
  // Place réservée : hauteur fixe de la mini-carte.
  assert.match(css, /\.mini-carte\{height:240px;/);
});
