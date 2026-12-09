// Panel simulé, tour 22 (09/12/2026), lot données : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, villesPremierRendu, LIEUX_PREMIER_RENDU, voirAutresVilles, RENDU_DIFFERE, fermetureApres5h, avecFermeture, visuelEnPremier,
  aVisuel, ordreAfter, nomLisible, moisDuReleve, villeOccitanieIndexee, adressesDesSoirees, adresseDuLieu,
} from '../src/site.mjs';
import { organisateurDeLaSoiree, organisateursDuTexte } from '../src/organisateur-texte.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js');
const tr = (x) => x;
const t = TXT.fr;
const S = (o = {}) => ({ id: 'essai-2026-12-12', nom: 'Essai', debut: '2026-12-12T19:30:00.000Z', jour: '2026-12-12', lieu: 'Lieu Sans Photo Connue', ville: 'Nice', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', ...o });
const VRAIE = 'site/affiches/4dfe2612ef89.jpg';

test('1. affiche Magnolia « Golden Nights » (flûtes de champagne au premier plan) refusée comme Twiga', () => {
  const r = JSON.parse(lireF('contenus/affiches-refusees.json'));
  assert.ok(r['2abcfb2d5d8c'], 'Magnolia');
  assert.ok(r['363a39f57a10'], 'Twiga toujours refusée');
});

test('2. horaires : une ouverture le matin n’est pas « ce soir » (« Ouvre à 11h », « Opens at 11 am »)', () => {
  const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
  const { cleOuverture } = new Function(`${tete}; return { cleOuverture };`)();
  assert.equal(cleOuverture(11 * 60), 'ouvreAJour', '11 h du matin');
  assert.equal(cleOuverture(16 * 60 + 59), 'ouvreAJour');
  assert.equal(cleOuverture(17 * 60), 'ouvreA', '17 h : « ce soir »');
  assert.equal(cleOuverture(23 * 60), 'ouvreA');
  // Panel tour 23 : le calcul est une fonction pure partagée (fiches et loupe) ; on vérifie le texte produit.
  const { statutLieu, texteStatutLieu } = new Function(`${tete}; return { statutLieu, texteStatutLieu };`)();
  const r = statutLieu({ plages: [{ j: [3], de: '11:00', a: '15:00' }] }, { jour: 3, min: 9 * 60, mmjj: '12-09' });
  assert.equal(r.cle, 'ouvreAJour');
  assert.equal(texteStatutLieu(r, TXT.fr.js, 'fr'), 'Ouvre à 11h');
  assert.equal(texteStatutLieu(r, TXT.en.js, 'en'), 'Opens at 11 am');
  assert.match(app, /let cls = r\.cls, txt = texteStatutAvecFin\(r, T, LG\);/); // panel tour 25 : même texte, avec l'heure de fermeture
  for (const l of LANGUES) {
    assert.ok(TXT[l].js.ouvreAJour?.includes('{h}'), l);
    assert.doesNotMatch(TXT[l].js.ouvreAJour, /soir|tonight|stasera|noche|今晚|الليلة/, `${l} : pas de « ce soir »`);
  }
  assert.equal(TXT.fr.js.ouvreAJour, 'Ouvre à {h}');
  assert.equal(TXT.en.js.ouvreAJour, 'Opens at {h}');
});

test('3. /after/ : « Ouverts après 5 h » seulement avec une fermeture publiée après 5 h, écrite sur la carte', () => {
  assert.equal(fermetureApres5h({ details: { horaires: 'lun–dim 23h–6h' } }), '06:00', 'Bull-Dog Pub');
  assert.equal(fermetureApres5h({ details: { horaires: 'ven–sam 23h–5h' } }), '', 'ferme à 5 h pile : pas « après 5 h »');
  assert.equal(fermetureApres5h({ details: { horaires: 'ven–sam 23h–5h30' } }), '05:30');
  assert.equal(fermetureApres5h({ details: { horaires: 'lun–dim 18h–2h' } }), '', 'ferme à 2 h : pas un after');
  assert.equal(fermetureApres5h({}), '', 'sans horaires : rien');
  const c = '<article><p class="lieu-statut" hidden></p></article>';
  assert.match(avecFermeture(c, '06:00', 'fr'), /<p class="lieu-jusqua">Jusqu&#39;à 6h d&#39;après ses horaires publiés<\/p>/);
  assert.match(avecFermeture(c, '05:30', 'en'), /Until 5:30 am according to its published hours/);
  assert.equal(avecFermeture(c, '', 'fr'), c);
  assert.match(site, /clubs\.map\(\(l, i\) => avecFermeture\(carteLieu\(l, ctx, i\), fermetureApres5h\(l\), lang\)\)/);
});

test('3. /after/ : visuelEnPremier (outil) ; la page garde l’ordre des dates (panel tour 28)', () => {
  const a = S({ id: 'k-net-2026-12-13', nom: 'DJ K-NET', jour: '2026-12-13', debut: '2026-12-13T04:00:00.000Z' });
  const b = S({ id: 'didjok-2026-12-19', nom: 'Didjok', jour: '2026-12-19', debut: '2026-12-19T04:00:00.000Z' });
  const c = S({ id: 'kosma-2027-01-01', nom: 'After NYE Kosma', jour: '2027-01-01', debut: '2027-01-01T05:00:00.000Z', affiche: VRAIE, dims: [844, 1126] });
  assert.equal(aVisuel(c), true);
  assert.deepEqual(visuelEnPremier(ordreAfter([a, b, c])).map((x) => x.id), ['kosma-2027-01-01', 'k-net-2026-12-13', 'didjok-2026-12-19']);
  assert.deepEqual(visuelEnPremier([a, b]).map((x) => x.id), ['k-net-2026-12-13', 'didjok-2026-12-19'], 'aucun visuel : rien ne bouge');
  const h = P.pageAfter({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'after/', maj: '', lieux: [], soirees: [a, b, c] });
  const liste = h.slice(h.indexOf('<div class="grille compacte after-liste">'));
  assert.ok(liste.indexOf('k-net-2026-12-13') < liste.indexOf('kosma-2027-01-01'), 'panel tour 28 : /after/ dans l\'ordre des dates, même si une soirée plus lointaine a une affiche');
});

test('4. organisateur : « Organisateurs : Le Castelroc & Munegu Infinity Events » (XMASROC, page Eventbrite) est crédité', () => {
  const e = { name: 'XMASROC – House × Tech House au Castelroc', venue: 'Castelroc', city: 'Monaco', artistes: ['Diego (CO)', 'Nico Farow', 'Arkitek'],
    description: 'La soirée de Noël house et tech house sur le Rocher, avec Diego (CO), Arkitek et Nico Farow.',
    texte_complet: 'Pour Noël, le Castelroc et Munegu Infinity Events transforment la place du Palais en dancefloor.\nDe 19h30 à 03h00\nOrganisateurs : Le Castelroc & Munegu Infinity Events' };
  assert.equal(organisateurDeLaSoiree(e), 'Le Castelroc');
  assert.deepEqual(organisateursDuTexte('Organizer: Panda Events'), ['Panda Events']);
  // Jamais deviné : pas de ligne « Organisateur : X », rien (Char Bell : le texte ne dit pas qui organise).
  assert.equal(organisateurDeLaSoiree({ name: 'Nice | Char Bell | 11 December @ Casino De Beaulieu', venue: 'Casino de Beaulieu', description: 'Le concept international Arabic House Night pose ses valises dans la somptueuse salle du Casino de Beaulieu. Le DJ et producteur Char Bell prend les commandes.' }), '');
  assert.deepEqual(organisateursDuTexte('Les organisateurs sont ravis : On verra bien'), []);
});

test('4. organisateur donné par son pseudo : nom lisible du compte VÉRIFIÉ, sinon le pseudo tel quel', () => {
  const verifie = (h) => (h === 'ledixhuit_nice' ? { compte: h, nom: 'Le Dix-Huit' } : null);
  assert.deepEqual(nomLisible({ organisateur: '', instagram: 'ledixhuit_nice' }, verifie), { organisateur: 'Le Dix-Huit', instagram: 'ledixhuit_nice' });
  assert.deepEqual(nomLisible({ organisateur: '', instagram: 'glofadproduction' }, verifie), { organisateur: '', instagram: 'glofadproduction' });
  assert.deepEqual(nomLisible({ organisateur: 'Panda Events', instagram: 'pandaevents06' }, verifie), { organisateur: 'Panda Events', instagram: 'pandaevents06' });
  // Panel tour 24 (lot pages) : nomLisible reçoit en plus les textes de la soirée (nom lisible tiré du pseudo) ; le compte vérifié reste exigé.
  assert.match(site, /export const creditSoiree = \(e, affiche = ''\) => \{ const c = nomLisible\(creditSoiree0\(e, affiche\)[,)]/);
  const ld = P.jsonEvent(S({ instagram: 'ledixhuit_nice', organisateur: 'Le Dix-Huit' }), 'fr');
  assert.equal(ld.organizer.name, 'Le Dix-Huit');
});

test('6. /partenaires/ : le chiffre d’abonnés porte le mois de son relevé ; jamais les téléchargements (affirmation « a_prouver »)', () => {
  assert.equal(moisDuReleve('2026-12-09'), 'décembre 2026');
  assert.equal(moisDuReleve('2026-12-09', 'en-GB'), 'December 2026');
  assert.equal(moisDuReleve(''), '');
  // Panel tour 23 : la date exacte du relevé (comme /presse/), plus seulement le mois (tests/panel23-pages).
  assert.match(site, /abonnes && moisAbonnes && \[abonnesCompact\(abonnes, loc\), `\$\{tr\('abonnés sur Instagram'\)\} \(\$\{moisAbonnes\}\)`\]/);
  const h = P.blocTarifs({ tr, T: { tarifs: { tva: 20, formules: [{ cle: 'premium', nom: 'Premium', prix: 50, periode: 'mois', points: ['x'] }] } }, base: '../', lang: 'fr', t });
  assert.match(h, /<li><b>\d+\s?k<\/b><span>abonnés sur Instagram \(relevé du \d{1,2} [a-zéû]+ \d{4}\)<\/span><\/li>/, 'chiffre daté');
  assert.doesNotMatch(h, /téléchargement/i);
});

test('7. données Google : la rue écrite par la source d’une soirée sert aux autres soirées du même lieu ; deux rues différentes : aucune', () => {
  const carte = adressesDesSoirees([{ lieu: 'Le Dix‑Huit, 18 boulevard Carabacel, Nice' }, { lieu: 'Le Dix-Huit' }]);
  assert.equal(adresseDuLieu({ lieu: 'Le Dix-Huit' }, carte), '18 boulevard Carabacel, Nice', 'Ben Carter');
  assert.equal(adressesDesSoirees([{ lieu: 'X Club, 1 rue A, Nice' }, { lieu: 'X Club', adresse: '5 avenue B, Nice' }]).size, 0, 'contradiction : rien');
  assert.equal(adressesDesSoirees([{ lieu: 'Castelroc', adresse: 'Place du Palais 98000 Monaco' }]).size, 0, 'sans numéro : rien');
  assert.match(site, /ADRESSES_LIEUX = new Map\(\[\.\.\.adressesDesSoirees\(soirees\), \.\.\.adressesDesLieux\(lieux\)\]\)/, 'la fiche du lieu prime');
  const ld = P.jsonEvent(S({ adresse: '18 boulevard Carabacel, Nice', affiche: VRAIE }), 'fr');
  assert.equal(ld.location.address.streetAddress, '18 boulevard Carabacel, Nice');
  assert.equal(ld.image.length, 1); assert.ok(ld.image[0].endsWith(VRAIE), 'image de l’affiche');
});

test('8. /occitanie/<ville>/ avec moins de 3 soirées : noindex et hors du plan du site', () => {
  assert.equal(villeOccitanieIndexee('montpellier', 1), false);
  assert.equal(villeOccitanieIndexee('montpellier', 2), false);
  assert.equal(villeOccitanieIndexee('toulouse', 3), true);
  assert.equal(villeOccitanieIndexee(undefined, 1), true, 'la page Occitanie reste indexée');
  assert.match(site, /indexer: villeOccitanieIndexee\(cleVille, soirees\.length\)/);
});

test('9. /clubs-bars/ : 24 premiers lieux au premier rendu, les autres villes dans un <details> (contenu gardé dans le HTML)', () => {
  assert.equal(LIEUX_PREMIER_RENDU, 24);
  const [tete, suite] = villesPremierRendu([['Nice', 30], ['Cannes', 12], ['Monaco', 20], ['Antibes', 4], ['Toulon', 9], ['Menton', 2], ['Bandol', 7]]);
  assert.deepEqual(tete, ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Toulon']);
  assert.deepEqual(suite, ['Menton', 'Bandol']);
  assert.deepEqual(villesPremierRendu([['Nice', 40]]), [['Nice'], []], 'une seule ville : jamais repliée');
  assert.equal(voirAutresVilles('fr', 2, 9), 'Voir les 2 autres villes (9 lieux)');
  for (const l of LANGUES) assert.match(voirAutresVilles(l, 2, 9), /2.*9/, l);
  const L = Array.from({ length: 40 }, (_, i) => ({ nom: `Lieu ${i}`, slug: `lieu-${i}`, ville: ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Toulon', 'Menton', 'Bandol', 'Hyères'][i % 8], type: 'bar', score: 0 }));
  const h = P.pageLieux({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'clubs-bars/', maj: '', lieux: L });
  assert.match(h, /<details class="villes-suite"><summary class="bouton contour">Voir les \d+ autres villes \(\d+ lieux\)<\/summary>/);
  assert.equal((h.match(/class="fiche-lieu/g) || []).length, 40, 'tous les lieux restent dans le HTML');
  assert.match(app, /closest\('details\.villes-suite'\)/, 'un lien #v-ville ouvre le bloc replié');
});

test('9. /ce-soir/ : rubriques du bas en rendu différé (content-visibility), contenu gardé', () => {
  assert.match(RENDU_DIFFERE, /^content-visibility:auto;contain-intrinsic-size:auto \d+px$/);
  assert.match(site, /<section class="bloc-large" id="\$\{type\}" data-rubrique="\$\{type\}" style="\$\{RENDU_DIFFERE\}">/);
});
