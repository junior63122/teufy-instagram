// Panel simulé, tour 14 (09/12/2026), lot données : cas réels relevés par le panel. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unProgrammeParNuit, texteAfficheProgramme, nettoyerTexte } from '../src/qualite-soirees.mjs';
import { titreActuFactuel, filtrerActus, titreTraduit } from '../src/filtre-agenda.mjs';
import { spectacleSansStyle, genresList } from '../src/genres.mjs';
import { casseVille } from '../src/horaires-osm.mjs';
import { debutLd } from '../src/site.mjs';
import { estRetiree } from '../src/coherence.mjs';
import { avecWebFige } from './soirees-figees.mjs';

const PROG = 'https://scontent.cdninstagram.com/v/t51/938665658_programme_n.jpg?oe=1';
const S = (name, start, extra = {}) => ({ name, start, venue: "L'Antre", city: 'Nice', image: PROG, affiche_programme: true, ...extra });

test("affiche-programme : une seule soirée par nuit, jamais 3 cartes en 2 jours (programme de décembre de L'Antre)", () => {
  const l = [
    S('Je-Dis-Techno', '2026-12-10T20:00:00.000Z'),
    S('SHAÏ HULUD', '2026-12-11T20:00:00.000Z'),
    S('OKILEBO', '2026-12-12T01:00:00.000Z'), // même nuit que Shaï Hulud
    S('DJ RÉVOLTEK – Before Party', '2026-12-12T20:00:00.000Z'), // 3e en 2 jours
    S('DÏDJØK', '2026-12-19T04:00:00.000Z'),
    S('X-Mas Party by Nightcore', '2026-12-26T21:00:00+01:00', { image: PROG.replace('oe=1', 'oe=2') }), // même fichier
    S('MANSORY MUZIK', '2026-12-27T04:00:00.000Z'), // même nuit que Nightcore
    { name: 'Autre soirée', start: '2026-12-12T21:00:00.000Z', image: 'https://x.test/affiche.jpg' },
  ];
  const r = unProgrammeParNuit(l);
  const garde = r.filter((e) => e.affiche_programme).map((e) => e.name);
  assert.deepEqual(garde, ['Je-Dis-Techno', 'SHAÏ HULUD', 'DÏDJØK', 'X-Mas Party by Nightcore']);
  for (const n of ['OKILEBO', 'DJ RÉVOLTEK – Before Party', 'MANSORY MUZIK']) {
    const e = r.find((x) => x.name === n);
    assert.equal(e.image, ''); assert.equal(e.affiche_non_specifique, PROG.replace(/oe=\d/, 'oe=1'));
  }
  assert.equal(r[7].image, 'https://x.test/affiche.jpg'); // une vraie affiche n'est jamais touchée
  // Jamais 3 cartes en 2 jours, quelle que soit la journée.
  const nuits = r.filter((e) => e.affiche_programme).map((e) => Math.floor((Date.parse(e.start) - 6 * 3600e3) / 864e5));
  for (const n of nuits) assert.ok(nuits.filter((x) => x >= n && x <= n + 2).length <= 2);
  assert.equal(texteAfficheProgramme('L’Antre'), "Programme de L'Antre");
});

test('Frenchy, La Compil, RFM Party 80 : source officielle et billetterie ; Zelli\'s sans source retiré', () => {
  // 01/01/2027 : les réveillons du 31/12 sont passés ; vérifications sur la copie figée (tests/soirees-figees.json), données du jour d'abord.
  const ev = avecWebFige(JSON.parse(readFileSync(new URL('../evenements-web.json', import.meta.url), 'utf8')).evenements);
  const de = (re) => ev.find((e) => re.test(e.name));
  for (const [re, url] of [[/^Le nouvel an des Frenchy/, /^https:\/\/my\.weezevent\.com\/le-nouvel-an-des-frenchy/], [/La compil/, /^https:\/\/my\.weezevent\.com\/new-years-eve-la-compil/]]) {
    const e = de(re); assert.match(e.url, url); assert.equal(e.organisateur, 'Frenchy Prod'); assert.ok(e.sources_sites.some((u) => /explorenicecotedazur\.com\/evenement\//.test(u)));
  }
  const rfm = de(/^RFM PARTY 80/);
  assert.match(rfm.url, /^https:\/\/www\.ticketmaster\.fr\/.*rfm-party-80/); assert.match(rfm.lien_verifie, /provence-alpes-cotedazur\.com\/.*rfm-party-80-toulon/);
  assert.equal(estRetiree({ name: "Nouvel An Saint-Sylvestre au Zelli's Club / AREV Saint-Tropez", start: '2026-12-31T19:00:00.000Z' }), true);
});

test('données pour Google : « minuit » (23:59 des billetteries) devient 00:00 du lendemain', () => {
  assert.equal(debutLd('2026-12-17T22:59:00.000Z'), '2026-12-17T23:00:00.000Z'); // High Winter : 00:00 heure de Paris
  assert.equal(debutLd('2026-12-12T20:00:00.000Z'), '2026-12-12T20:00:00.000Z');
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /startDate: s\.heureInconnue \? s\.jour : debutLd\(s\.debut\)/);
});

test('actus : titres gabarits réécrits sans IA, tutoiement, « sold out » → « complet »', () => {
  assert.equal(titreActuFactuel('Acid Pauli à la REF SESSION #18 : ce que vous devez savoir'), 'Acid Pauli à la REF SESSION #18');
  assert.equal(titreActuFactuel('Le Dix-Huit ouvre officiellement ses portes à Nice : tout ce qu’il faut savoir'), 'Le Dix-Huit ouvre officiellement ses portes à Nice');
  assert.equal(titreActuFactuel("Monaco annonce la création du Festival RESONANCE : ce que l'on sait"), 'Monaco annonce la création du Festival RESONANCE');
  assert.equal(titreActuFactuel('Christophe Maé sold out le 4 décembre à Palais Nikaïa'), 'Christophe Maé : complet le 4 décembre au Palais Nikaïa');
  assert.equal(titreActuFactuel('Réservez vos places pour Caribbean Royal'), 'Réserve tes places pour Caribbean Royal');
  const { actus } = filtrerActus([{ titre: 'Caribbean Royal 2027 au Boka Club de Toulon : tout ce qu’il faut savoir', date: '2026-12-01T10:00:00Z', type: 'annonce', ville: 'Toulon', chapo: 'Soirée caribéenne au Boka Club pour le Nouvel An, déjà sold out en prévente.', paragraphes: ['Le Boka Club de Toulon accueille Caribbean Royal le 31 décembre avec DJ et sound system.'] }]);
  assert.equal(actus[0].titre, 'Caribbean Royal 2027 au Boka Club de Toulon');
  assert.doesNotMatch(actus[0].chapo, /sold out/i);
});

test('style : feu d\'artifice public du port de Saint-Tropez sans style (pas « Commercial »)', () => {
  const e = { name: 'La Grande Nuit de la Saint-Sylvestre sur le Port de Saint-Tropez', venue: 'Port de Saint-Tropez', price: 0, tags: ['Open format'], accroche: "Feu d'artifice à minuit et ambiance DJ sur les quais du port de Saint-Tropez.", description: 'Musique open format et DJ.' };
  assert.equal(spectacleSansStyle(e), true); assert.deepEqual(genresList(e), []);
  assert.match(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /const styleDe = \(e\) => \{\n {2}if \(spectacleSansStyle\(e\)\) return \[\];/);
  // Une soirée de club payante qui annonce un feu d'artifice garde son style.
  assert.equal(spectacleSansStyle({ name: 'NYE Club Party', venue: 'Port de Nice', price: 30, accroche: "Feu d'artifice puis DJ" }), false);
});

test('titres génériques traduits à la main (/zh/nouvel-an/), les autres noms restent tels quels', () => {
  assert.equal(titreTraduit('Réveillon du Nouvel An', 'zh'), '跨年夜派对');
  assert.equal(titreTraduit('Le nouvel an des Frenchy', 'zh'), 'Frenchy 跨年夜');
  assert.equal(titreTraduit('Le nouvel an des Frenchy', 'en'), "Frenchy New Year's Eve");
  assert.equal(titreTraduit('Réveillon du Nouvel An', 'fr'), 'Réveillon du Nouvel An');
  assert.equal(titreTraduit('DJ RÉVOLTEK', 'zh'), 'DJ RÉVOLTEK');
  assert.match(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /const sl = soirees\.map\(\(s\) => \(\{ \.\.\.s, nom: titreTraduit\(s\.nom, lang\)/);
});

test('apostrophes perdues remises au nettoyage (fiche RFM Party 80)', () => {
  assert.equal(nettoyerTexte('Même si l événement cible un public plus large, l ambiance rassemble des jeunes en quête d une teuf.'), 'Même si l’événement cible un public plus large, l’ambiance rassemble des jeunes en quête d’une teuf.');
  assert.equal(nettoyerTexte('Et s il pleut, c est fini. L after suit.'), 'Et s’il pleut, c’est fini. L’after suit.');
  assert.equal(nettoyerTexte('Vitamin D in the mix'), 'Vitamin D in the mix');
  assert.equal(nettoyerTexte('DJ L AMOUR'), 'DJ L AMOUR');
});

test('casse des villes des adresses (« 06400 cannes »)', () => {
  assert.equal(casseVille('cannes'), 'Cannes'); assert.equal(casseVille('la seyne-sur-mer'), 'La Seyne-sur-Mer'); assert.equal(casseVille('Nice'), 'Nice');
  const tard = JSON.parse(readFileSync(new URL('../contenus/nuit-tardive.json', import.meta.url), 'utf8')).lieux || [];
  assert.deepEqual(tard.filter((l) => /\b\d{5} \p{Ll}/u.test(l.adresse || '')).map((l) => l.adresse), []);
  assert.match(readFileSync(new URL('../outils/nuit-tardive.mjs', import.meta.url), 'utf8'), /casseVille\(t\['addr:city'\]\)/);
});
