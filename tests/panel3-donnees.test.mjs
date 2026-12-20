// 08/12/2026 : retours du panel critique simulé, tour 3 (lot données). Cas réels tirés de evenements-web.json,
// contenus/billetteries.json et contenus/api-billetteries.json. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  artistesDuTitre, filtrerAgenda, horsSoiree, sortieHorsSoiree, fusionnerSansHeure, liensPropres, lienMortConnu, liensMorts,
} from '../src/filtre-agenda.mjs';
import { memeSoiree, fusionner } from '../src/recherche.mjs';
import { avecWebFige } from './soirees-figees.mjs';

const LIEUX = new Map();
const SANS_MORTS = new Set();

// --- 1. Régression : les têtes d'affiche n'avaient plus de page artiste ----------------------------------------------------
test('panel3 : les têtes d\'affiche du titre deviennent des artistes (Brodinski, Cerrone, Mungo\'s Hi Fi, Pony Pony Run Run)', () => {
  const cas = [
    [{ name: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', venue: 'Le 109 - Frigo 16', city: 'Nice' }, ['BRODINSKI', 'Tobhi TM']], // tour 7 : invités de la parenthèse
    [{ name: 'New Year Celebration with Cerrone', venue: 'Monte Carlo Bay Resort & Hotel', city: 'Monaco' }, ['Cerrone']],
    [{ name: "Cerrone X Jimmy'Z MC - New Year's Eve", venue: "Jimmy'z Monte-Carlo", city: 'Monaco' }, ['Cerrone']],
    [{ name: 'Mungo’S Hi Fi', venue: 'Le 109', city: 'Nice', description: 'Mungo’S Hi Fi est une soirée « sound system ».' }, ["Mungo's Hi Fi"]],
    [{ name: 'PONY PONY RUN RUN / ALASTAIR LANE en concert', venue: 'Le Stockfish', city: 'Nice' }, ['PONY PONY RUN RUN', 'ALASTAIR LANE']],
    [{ name: 'Pony Pony Run Run Live', venue: 'Stockfish, Nice', city: 'Nice' }, ['Pony Pony Run Run']],
    [{ name: 'Brodinski + Tobhi + Friends', venue: 'Frigo 16', city: 'Nice' }, ['Brodinski', 'Tobhi']],
    [{ name: 'DÏDJØK', venue: 'L’Antre', city: 'Nice', description: 'Dïdjøk ouvre l’after du 19 décembre à L’Antre avec un set qui navigue entre house et techno.', accroche: 'After de DÏDJØK, un voyage house-tech-house.' }, ['DÏDJØK']],
  ];
  for (const [e, attendu] of cas) assert.deepEqual(artistesDuTitre(e), attendu, e.name);
});

test('panel3 : jamais de faux artiste tiré du titre (compil\', soirée, concept, collectif, lieu, marque)', () => {
  const cas = [
    { name: "NEW YEAR'S EVE - La compil' Hits 90s 2000s @ Palais de la Méditerranée", venue: 'Hyatt Regency Palais de la Méditerranée', description: 'De Britney Spears à Rihanna en passant par les Black Eyed Peas.' },
    { name: 'Nouvel An 2027', venue: 'High Club Nice' },
    { name: 'Grande soirée du Nouvel An 2027', venue: 'The Place' },
    { name: 'Kompa Raboday', venue: 'BOKA CLUB', description: 'Le Boka Club de Toulon accueille la soirée Kompa Raboday. Aux platines, DJ BADBERONE et DJ KWAN.' },
    { name: 'Take Control', venue: 'High Club', description: 'Le High Club active son concept Take Control, avec un set des DJs résidents.' },
    { name: 'Aztek X Club Sonore X Playa Chica - New Year Eve 31.12', venue: 'Playa Chica', description: 'Les collectifs Aztek et Club Sonore s’associent.' },
    { name: 'SOIRÉE PICON', venue: 'Bar du Port' },
    { name: 'Les Copains d\'Abord', venue: 'High Club' },
    { name: 'CARIBBEAN ROYAL 2027', venue: 'BOKA CLUB' },
    { name: 'Office de Tourisme de Bandol + Ville de Bandol', venue: 'Port de Bandol' },
  ];
  for (const e of cas) assert.deepEqual(artistesDuTitre(e), [], e.name);
});

test('panel3 : filtrerAgenda remplit les artistes du titre seulement quand la source n\'en donne pas', () => {
  const B = { name: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', start: '2026-12-11T19:00:00.000Z', venue: 'Le 109 - Frigo 16', city: 'Nice', url: 'https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085' };
  const M = { ...B, name: 'Soirée manuelle', start: '2026-12-12T19:00:00.000Z', artistes: ['Saisi Par Equipe'] };
  const { soirees } = filtrerAgenda([B, M], { now: Date.parse('2026-12-08T12:00:00Z'), lieux: LIEUX, morts: SANS_MORTS });
  assert.deepEqual(soirees.find((s) => s.name === B.name).artistes, ['BRODINSKI', 'Tobhi TM']); // tour 7
  assert.deepEqual(soirees.find((s) => s.name === 'Soirée manuelle').artistes, ['Saisi Par Equipe']);
});

// --- 2. Régression : réveillons mêlés -------------------------------------------------------------------------------------
test('panel3 : deux réveillons de la même ville ne se fusionnent jamais (heure, prix, lien gardés)', () => {
  const sansHeure = { name: 'Grande soirée du Nouvel An 2027', start: '2026-12-30T23:00:00.000Z', venue: 'The Place', city: 'Nice', price: 50, url: 'https://exemple.fr/the-place' };
  const high = { name: 'Nouvel An 2027 au High', start: '2026-12-31T22:59:00.000Z', venue: 'High Club', city: 'Nice', price: 20, url: 'https://www.highclub.fr/event/nouvel-an' };
  const out = fusionnerSansHeure([sansHeure, high].map((e) => ({ ...e })));
  assert.equal(out.length, 2);
  const h = out.find((e) => e.venue === 'High Club');
  assert.equal(h.price, 20); assert.equal(h.url, high.url); assert.equal(h.start, high.start);
  // Mais la même soirée lue sans heure dans un autre lieu partenaire (avant / soirée) avec trois mots propres en commun : fusionnée.
  const a = { name: 'Hard Industrial Techno – Kosma Full Night', start: '2026-12-09T23:00:00.000Z', venue: 'Kosma', city: 'Nice' };
  const b = { name: 'Hard Industrial Techno – BEFORE - L’Antre', start: '2026-12-10T21:00:00.000Z', venue: 'BEFORE - L’Antre', city: 'Nice' };
  assert.equal(fusionnerSansHeure([a, b]).length, 1);
});

test('panel3 : Mas d\'Hiver, The Place et High Club restent trois soirées à la fusion des sources', () => {
  const HIGH = { name: 'Nouvel An 2027', start: '2026-12-31T22:59:00.000Z', venue: 'High Club Nice', city: 'Nice', price: 20, confiance: 0.95 };
  const MAS = { name: "Nouvel An 2027 – Le Mas d'Hiver", start: '2026-12-31T19:00:00.000Z', venue: "Le Mas d'Hiver", city: 'Puget-sur-Argens', price: 18.2, url: 'https://masevenement.seetickets.com/event/nouvel-an-2027/le-mas-d-hiver/3201407', confiance: 0.9 };
  const PLACE = { name: 'Grande soirée du Nouvel An 2027', start: '2026-12-31T19:00:00.000Z', venue: 'The Place', city: 'Nice', price: 50, confiance: 0.6 };
  const f = fusionner([HIGH, MAS, PLACE]);
  assert.equal(f.length, 3);
  assert.deepEqual(f.map((e) => e.price), [20, 18.2, 50]);
});

test('panel3 : même post Instagram, même nuit, lieu écrit en adresse = une seule soirée (Magnolia Café)', () => {
  const a = { name: 'Réveillon du Nouvel An', start: '2026-12-31T17:00:00.000Z', venue: 'Magnolia Café, Nice', city: 'Nice', url: 'https://www.instagram.com/p/DgF3JP3o8Nk/' };
  const b = { name: 'Nouvel An au Magnolia Café', start: '2026-12-31T17:00:00.000Z', venue: '7 rue Bonaparte, Nice', city: 'Nice', url: 'https://www.instagram.com/p/DgF3JP3o8Nk/' };
  assert.ok(memeSoiree(a, b));
  // Un post qui annonce le programme de la semaine : deux nuits, deux lieux, deux soirées.
  const c = { name: 'Pony Pony Run Run Live', start: '2026-12-09T23:00:00.000Z', venue: 'Stockfish, Nice', city: 'Nice', url: 'https://www.instagram.com/p/DgZ3v-VgNYj/' };
  const d = { name: 'Brodinski + Tobhi + Friends', start: '2026-12-10T23:00:00.000Z', venue: 'Frigo 16, 89 route de Turin, 06300 Nice', city: 'Nice', url: 'https://www.instagram.com/p/DgZ3v-VgNYj/' };
  assert.ok(!memeSoiree(c, d));
});

// --- 3. Sorties qui ne sont pas des soirées -------------------------------------------------------------------------------
test('panel3 : jeux, dîner et musique d\'ambiance hors de l\'agenda (Game Nite, Dolce Farniente, Chilli No. 5)', () => {
  const game = { name: 'Naughty or Nice - Gift Grab & Game Nite at Le Quartier du Poulpe (Nice, FR)', start: '2026-12-17T18:00:00.000Z', end: '2026-12-17T20:00:00.000Z', description: 'Our last event of the year: a white elephant gift grab and game night.' };
  const dolce = { name: 'Soirée Live Music avec Dolce Farniente', start: '2026-12-13T18:30:00.000Z', end: '2026-12-13T21:00:00.000Z', description: "Venez profiter d'une soirée musicale chaleureuse et conviviale en compagnie de Dolce Farniente" };
  const chilli = { name: 'Chilli No. 5 - 80s Après-Ski Christmas Party', start: '2026-12-11T18:00:00.000Z', end: '2026-12-11T22:30:00.000Z', price: 75, description: 'Christmas party! Neon ski suits, big hair, world tapas and DJ Grace, followed by melting raclette, dinner together and karaoke!' };
  for (const e of [game, dolce, chilli]) assert.ok(horsSoiree(e), e.name);
});

test('panel3 : les vraies soirées restent (réveillon avec dîner jusqu\'au matin, concert qui finit tard, after, sans heure de fin)', () => {
  const garder = [
    { name: 'Twiga Monte-Carlo – Étoile Dinner Show', start: '2027-01-01T00:00:00.000Z', end: '2027-01-01T04:00:00.000Z', tags: ['house', 'dj set'] },
    { name: 'Réveillon : dîner + DJ jusqu\'à 5 h', start: '2026-12-31T19:00:00.000Z', end: '2027-01-01T04:00:00.000Z', description: 'Dîner puis DJ set.' },
    { name: 'Live Music & DJ', start: '2026-12-12T20:00:00.000Z', end: '2026-12-12T22:00:00.000Z', description: 'Live puis DJ set house.' },
    { name: 'Wado X L\'Antre 2', start: '2026-12-19T21:00:00.000Z', end: '2026-12-20T01:00:00.000Z', description: 'Set acidcore et tekno.' },
    { name: 'Chilli No. 5 - 80s Après-Ski Christmas Party', start: '2026-12-11T18:00:00.000Z', description: 'Thème 80s avec DJ set.' },
    { name: 'Quiz & House Party', start: '2026-12-11T21:00:00.000Z', end: '2026-12-12T03:00:00.000Z' },
  ];
  for (const e of garder) assert.ok(!sortieHorsSoiree(e) && !horsSoiree(e), e.name);
});

// --- 4. Lien Billets vers un domaine qui n'existe pas -----------------------------------------------------------------------
test('panel3 : highclubnice.com (domaine inexistant) n\'est jamais un lien Billets ; highclub.fr reste', () => {
  assert.ok(lienMortConnu('https://highclubnice.com/soiree-nouvel-an-2027'));
  assert.ok(lienMortConnu('https://www.highclubnice.com/'));
  assert.ok(!lienMortConnu('https://www.highclub.fr/event/take-control/'));
  const e = { name: 'Nouvel An 2027', venue: 'High Club Nice', url: 'https://highclubnice.com/soiree-nouvel-an-2027', lien_verifie: 'https://highclubnice.com/soiree-nouvel-an-2027', offres: [{ plateforme: 'highclubnice.com', url: 'https://highclubnice.com/soiree-nouvel-an-2027', prix: 25 }] };
  const p = liensPropres(e, liensMorts());
  assert.equal(p.url, ''); assert.equal(p.offres.length, 0); assert.equal(p.lien_verifie, '');
});

test('panel3 : données du Nouvel An du High Club sans lien, prix ni heure venus de la page inventée', () => {
  const ew = JSON.parse(readFileSync(new URL('../evenements-web.json', import.meta.url), 'utf8')).evenements;
  // 20/12/2026 : la collecte a fusionné ce post avec sa billetterie Xceed (heure et prix de la billetterie, voir panel8 4) ; la
  // fiche d'origine est vérifiée sur la copie figée, et aucune soirée du jour n'envoie vers le domaine inventé (plus bas).
  const h = avecWebFige(ew).filter((e) => e.venue === 'High Club Nice' && /^2026-12-31/.test(e.start));
  assert.ok(h.length >= 1);
  for (const e of h) {
    assert.ok(!/highclubnice\.com/.test(JSON.stringify([e.url, e.lien_verifie, e.offres, e.image])), 'aucun lien vers highclubnice.com');
    assert.equal(e.price, null);
    assert.equal(e.heure_inconnue, true);
  }
  // Aucune autre soirée n'envoie vers ce domaine.
  assert.ok(!ew.some((e) => /highclubnice\.com/.test(`${e.url || ''} ${e.lien_verifie || ''} ${JSON.stringify(e.offres || [])}`)));
});
