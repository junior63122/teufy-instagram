// 08/12/2026 : retours du panel, tour 2 (concurrents, jeunes, organisateurs). Cas réels tirés de evenements-web.json,
// contenus/artistes.json et contenus/artistes-insta.json. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  regrouperRepetitions, offreAutreSoiree, liensPropres, lienInvente, identifiantFabrique, filtrerAgenda, texteVerifie,
  sansPrixNiPromesseFausse, titreVerifie, horsSoiree, stylesVerifies, pasUnArtiste, lienMortConnu, autreLieuNomme, titreGenerique,
} from '../src/filtre-agenda.mjs';
import { memeSoiree, fusionner, offresDe } from '../src/recherche.mjs';

const SANS_MORTS = new Set();
const LIEUX = new Map();

// --- 1. P0 : « Nouvel An 2027 » du High Club fusionné avec deux autres soirées --------------------------------------------
const HIGH = { name: 'Nouvel An 2027', start: '2026-12-31T17:00:00.000Z', venue: 'High Club Nice', city: 'Nice', url: 'https://highclubnice.com/soiree-nouvel-an-2027', price: 25, confiance: 0.95, source_site: 'highclubnice.com' };
const MAS = { name: "Nouvel An 2027 – Le Mas d'Hiver", start: '2026-12-31T19:00:00.000Z', venue: "Le Mas d'Hiver", city: 'Puget-sur-Argens', url: 'https://masevenement.seetickets.com/event/nouvel-an-2027/le-mas-d-hiver/3201407', price: 18.2, confiance: 0.9, source_site: 'seetickets' };
const PLACE = { name: 'Grande soirée du Nouvel An 2027', start: '2026-12-31T19:00:00.000Z', venue: 'The Place', city: 'Nice', url: 'https://the-place-to-be.fr/evenement/soiree-saint-sylvestre-31-decembre-reveillon-nouvel-an-ou-sortir-nice-alpes-maritimes', description: 'La soirée Saint‑Sylvestre à The Place à Nice promet une nuit de fête. Le prix de 50 € inclut la coupe de champagne.', confiance: 0.8, source_site: 'the-place-to-be.fr' };

test('1. titres génériques : trois Nouvel An de trois lieux ne sont jamais fusionnés ; les vrais doublons le restent', () => {
  assert.equal(titreGenerique('Nouvel An 2027', 'High Club Nice'), true);
  assert.equal(titreGenerique('Grande soirée du Nouvel An 2027'), true);
  assert.equal(titreGenerique('Marwa Loud Showcase'), false);
  assert.equal(memeSoiree(HIGH, MAS), false);
  assert.equal(memeSoiree(HIGH, PLACE), false);
  const f = fusionner([HIGH, MAS, PLACE]);
  assert.equal(f.length, 3);
  const h = f.find((e) => e.venue === 'High Club Nice');
  assert.equal(h.description, undefined);
  assert.equal(h.price, 25);
  assert.ok(!(h.offres || []).some((o) => /mas-d-hiver|the-place/.test(o.url)));
  // Toujours fusionnés : même lieu et même nuit ; même nom avec un lieu écrit comme une adresse, même ville.
  assert.equal(memeSoiree({ name: 'Marwa Loud Showcase', start: '2026-12-12T23:00:00Z', venue: 'High Club', city: 'Nice' }, { name: 'MARWA LOUD FAST PASS HIGH CLUB', start: '2026-12-12T22:00:00Z', venue: 'High Club Nice', city: 'Nice' }), true);
  assert.equal(memeSoiree({ name: 'La Jam Session', start: '2026-12-17T19:00:00Z', venue: 'Zitto Speakeasy', city: 'Nice' }, { name: 'JAM SESSION & CONCERT DE JAZZ — Jeudi 17 décembre', start: '2026-12-17T19:00:00Z', venue: '5 Quai des Deux Emmanuels', city: 'Nice' }), true);
  // Même nom dans deux villes (bar crawl Nice / Marseille) : deux soirées.
  assert.equal(memeSoiree({ name: 'New Year’s Eve Bar Crawl Party Nice', start: '2026-12-31T20:00Z', venue: 'Hostel Villa Saint Exupery Beach', city: 'Nice' }, { name: 'New Year’s Eve Bar Crawl Party Marseille', start: '2026-12-31T20:00Z', venue: 'Pub Crawl Marseille', city: 'Marseille' }), false);
});

test('1. annonces regroupées : même lieu ET même titre seulement (Riviera Bar Crawl x3), jamais deux lieux, jamais à un an d\'écart', () => {
  const crawl = ['2026-12-11', '2026-12-12', '2026-12-18'].map((d, i) => ({ name: 'Riviera Bar Crawl Nice’s #1 Social Club for Global Travelers & Party Lovers', start: `${d}T20:00:00.000Z`, venue: 'Hostel Villa Saint Exupery Beach', city: 'Nice', url: `https://www.eventbrite.fr/e/riviera-bar-crawl-tickets-128631317031${i}` }));
  const r = regrouperRepetitions(crawl, Date.parse('2026-12-09T12:00:00Z'));
  assert.equal(r.length, 1);
  assert.equal(r[0].autres_dates.length, 2);
  // Même titre générique dans deux lieux : deux cartes.
  assert.equal(regrouperRepetitions([HIGH, { ...HIGH, venue: 'The Place', start: '2027-01-01T19:00:00Z' }]).length, 2);
  // Même titre, même lieu, même nuit : pas une série (la fusion des doublons s'en charge).
  assert.equal(regrouperRepetitions([HIGH, { ...HIGH, start: '2026-12-31T20:00:00.000Z' }]).length, 2);
  // CARIBBEAN ROYAL 2027 le 31/12/2026 et le 31/12/2027 : pas d'« autre date » à un an.
  const c = regrouperRepetitions([{ name: 'CARIBBEAN ROYAL 2027', venue: 'Boka Club', city: 'Toulon', start: '2026-12-31T21:00:00Z' }, { name: 'CARIBBEAN ROYAL 2027', venue: 'Boka Club', city: 'Toulon', start: '2027-12-31T19:00:00Z' }], Date.parse('2026-12-09T12:00:00Z'));
  assert.equal(c.length, 2);
  assert.ok(c.every((x) => !x.autres_dates));
});

test('1. fiche déjà mélangée : offres et texte d\'une autre soirée retirés à l\'affichage', () => {
  const melange = { ...HIGH, description: PLACE.description, offres: [
    { plateforme: 'highclubnice.com', url: HIGH.url, prix: 25 },
    { plateforme: 'the-place-to-be.fr', url: PLACE.url, prix: 0 },
    { plateforme: 'masevenement.seetickets.com', url: MAS.url, prix: 18.2 },
    { plateforme: 'fnacspectacles.com', url: 'https://www.fnacspectacles.com/event/nouvel-an-le-mas-dhiver-puget-sur-argens-19349887/', prix: 18.2 },
    { plateforme: 'fr.mamashelter.com', url: 'https://fr.mamashelter.com/nice/agenda', prix: null },
  ] };
  assert.equal(offreAutreSoiree({ url: MAS.url }, HIGH), true);
  assert.equal(offreAutreSoiree({ url: HIGH.url }, HIGH), false);
  assert.equal(offreAutreSoiree({ url: 'https://shotgun.live/events/nouvel-an-2027-high-club' }, HIGH), false);
  assert.match(autreLieuNomme(HIGH, PLACE.description), /The Place/);
  assert.equal(autreLieuNomme(PLACE, PLACE.description), '');
  const { soirees } = filtrerAgenda([melange], { lieux: LIEUX, morts: SANS_MORTS });
  assert.equal(soirees.length, 1);
  assert.deepEqual(soirees[0].offres.map((o) => o.url), [HIGH.url]);
  assert.equal(soirees[0].description, '');
});

// --- 3. P0 : lien Songkick inventé ------------------------------------------------------------------------------------------
const AMAPIANO = { source_site: 'songkick', name: 'Amapiano & DJ Phaphane', start: '2027-01-13T21:00:00.000Z', venue: 'Frigo 16', city: 'Nice', url: 'https://www.songkick.com/events/32456789-frigo-16-le-109-2', price: 16, tags: ['Amapiano'],
  offres: [{ plateforme: 'songkick.com', url: 'https://www.songkick.com/events/32456789-frigo-16-le-109-2', prix: 16 }], lien_verifie: 'https://www.songkick.com/events/32456789-frigo-16-le-109-2' };

test('3. liens inventés : Songkick jamais, identifiant fabriqué refusé, soirée qui ne tient qu\'à ce lien écartée', () => {
  assert.equal(identifiantFabrique('https://www.songkick.com/events/32456789-frigo-16-le-109-2'), true);
  assert.equal(identifiantFabrique('https://example.com/e/soiree-1234567'), true);
  assert.equal(identifiantFabrique('https://example.com/e/soiree-9000000'), true);
  for (const u of ['https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085', 'https://www.eventbrite.fr/e/new-years-eve-bar-crawl-party-nice-tickets-2004418564885', 'https://www.eventbrite.fr/e/riviera-bar-crawl-nices-1-social-club-for-global-travelers-party-lovers-tickets-1286313170319', 'https://masevenement.seetickets.com/event/nouvel-an-2027/le-mas-d-hiver/3201407'])
    assert.equal(identifiantFabrique(u), false, u);
  assert.equal(lienInvente('https://www.songkick.com/concerts/123-brodinski', { name: 'Brodinski' }), true, 'Songkick : jamais une billetterie');
  assert.equal(lienInvente('https://www.bandsintown.com/e/1036336677', { name: 'Transmission 03' }), true);
  assert.equal(lienInvente('https://www.bandsintown.com/e/1036336677-transmission-03-at-green-musik', { name: 'Transmission 03' }), false);
  assert.equal(lienInvente('https://shotgun.live/events/roller-disco-gratuit-frigo-16', { name: 'Roller Disco' }), false);
  const l = liensPropres(AMAPIANO, SANS_MORTS);
  assert.equal(l.url, '');
  assert.equal(l.offres.length, 0);
  const { soirees, ecartees } = filtrerAgenda([AMAPIANO], { lieux: LIEUX, morts: SANS_MORTS });
  assert.equal(soirees.length, 0);
  assert.match(ecartees[0].raison, /lien inventé/);
  // La recherche ne garde plus ces offres.
  assert.equal(offresDe([{ url: AMAPIANO.url, prix: 16 }, { url: HIGH.url, prix: 25 }]).length, 1);
});

// --- 4. P1 : textes inventés ----------------------------------------------------------------------------------------------
test('4. « 17-30 ans », « garanti(e) », champagne, consommation offerte, shots : retirés ; âge gardé s\'il vient de la billetterie', () => {
  const e = { price: 15 };
  assert.equal(sansPrixNiPromesseFausse('Dress code libre, soirée réservée aux 17‑30 ans.', e), '');
  assert.equal(sansPrixNiPromesseFausse('L’ambiance club‑centrée et la réputation du DJ attirent les 17‑30 ans.', e), '');
  assert.equal(sansPrixNiPromesseFausse('La soirée démarre à 23 h et se prolonge jusqu’à 5 h, public 18‑30 ans.', e), 'La soirée démarre à 23 h et se prolonge jusqu’à 5 h.');
  assert.equal(sansPrixNiPromesseFausse('Soirée réservée aux 18-30 ans.', { ...e, age_min: 18 }), 'Soirée réservée aux 18-30 ans.');
  assert.equal(sansPrixNiPromesseFausse('24h de techno/house avec DJ sets internationaux, 100+ participants garantis.', e), '24h de techno/house avec DJ sets internationaux.');
  assert.equal(sansPrixNiPromesseFausse('L’ambiance club est garantie grâce à une climatisation puissante.', e), '');
  assert.equal(sansPrixNiPromesseFausse('La climatisation puissante, le son Martin Audio garantissent une expérience club optimale.', e), '');
  assert.equal(sansPrixNiPromesseFausse('Le prix de 50 € inclut l’entrée, la coupe de champagne et l’accès à la piste.', { price: 50 }), 'Le prix de 50 € inclut l’entrée.');
  assert.equal(sansPrixNiPromesseFausse('Une consommation est offerte avec le billet d\'entrée.', e), '');
  assert.equal(sansPrixNiPromesseFausse("L'entrée à 10 € inclut une consommation, alors prépare tes pas.", { price: 10 }), '');
  assert.equal(sansPrixNiPromesseFausse('Le plus grand NYE de Nice : 120+ voyageurs internationaux, 5 shots gratuits, entrée VIP garantie.', e), 'Le plus grand NYE de Nice.');
  const t = texteVerifie('Cerrone en live pour accueillir 2027 au Monte Carlo Bay : électro et feu d’artifice garantis.', e);
  assert.ok(!/garanti/.test(t), t);
  // Rien d'autre n'est touché.
  assert.equal(sansPrixNiPromesseFausse('Le line-up réunit Prost, Blakeys et Zep jusqu’à 11 h du matin.', e), 'Le line-up réunit Prost, Blakeys et Zep jusqu’à 11 h du matin.');
});

test('4. titres : la promesse d\'alcool ou de garantie est retirée du titre (« — Guaranteed VIP Club Entry & 5 Free Shots »)', () => {
  assert.equal(titreVerifie('Nice New Year’s Eve 2026‑2027 — Guaranteed VIP Club Entry & 5 Free Shots'), 'Nice New Year’s Eve 2026‑2027');
  assert.equal(titreVerifie('Nice Orange Pub Crawl – 5 Shots, Party Games & VIP Club Entry'), 'Nice Orange Pub Crawl');
  assert.equal(titreVerifie('BRODINSKI (+ Tobhi TM & Friends / Lariate Club)'), 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)');
  assert.equal(titreVerifie('Nouvel An : Je Dis Techno + After'), 'Nouvel An : Je Dis Techno + After');
  // Panel tour 11 : une tournée des bars avec shots n'est plus une soirée du tout (tests/panel11-donnees.test.mjs).
  const { soirees } = filtrerAgenda([{ name: 'Nice Orange Pub Crawl – 5 Shots, Party Games & VIP Club Entry', start: '2027-03-19T21:00:00Z', venue: 'La Chapa', city: 'Nice', url: 'https://www.eventbrite.fr/e/nice-orange-pub-crawl-5-shots-party-games-vip-club-entry-tickets-2004294865898' }], { lieux: LIEUX, morts: SANS_MORTS });
  assert.equal(soirees.length, 0);
});

// --- 5. P1 : ce qui n'est pas une soirée ----------------------------------------------------------------------------------
test('5. tribute, cabaret, rakugo, concert de jazz : hors de l\'agenda ; les vraies soirées restent', () => {
  const hors = [
    { name: 'Coldplay Tribute by Coldshivers - New Moods Monte-Carlo', tags: ['Pop Rock'], description: 'Le groupe Coldshivers montera sur scène pour reprendre les plus grands tubes pop-rock de Coldplay.' },
    { name: 'One Night of Queen - Wembley Show', tags: ['classic rock'], description: "Gary Mullen and The Works investissent le Zénith de Toulon. Ce show hommage international reprend les hymnes rock de Freddie Mercury." },
    { name: 'The First Talk Show — Cabaret Icônes 3', tags: ['pop', 'drag show', 'cabaret'] },
    { name: 'Rakugo Up Date (Cyril Coppini x DJ Click)', tags: ['electro'] },
    { name: 'Kevin Saura Group en concert', tags: ['Jazz', 'Groove'], description: 'Le guitariste présente son nouvel album en quartet.' },
    { name: 'Nice Jazz Club – Yvan Cujious & Louis Winsberg', tags: ['Jazz', 'Chanson française', 'jazz', 'chanson française'] },
    { name: 'Riviera Bar Crawl', tags: [] }, // panel tour 11 : une tournée des bars n'est pas une soirée
  ];
  for (const e of hors) assert.equal(horsSoiree(e), true, e.name);
  const soirees = [
    { name: 'BRODINSKI', tags: ['techno'] },
    { name: 'NEW YEAR\'S EVE - La compil\' Hits 90s 2000s', tags: ['hits 90s'], description: 'Les DJs résidents de La compil revisitent les plus gros hymnes des années 90 et 2000.' },
    { name: 'La Jam Session', tags: ['live music', 'improvisation'] },
    { name: 'Daft Punk Night', tags: ['house'], description: 'Un DJ set hommage à Daft Punk toute la nuit.' },
    { name: 'Karaoké géant', tags: [] },
  ];
  for (const e of soirees) assert.equal(horsSoiree(e), false, e.name);
});

// --- 6. P1 : Mungo's Hi Fi (sound system dub) classé techno -----------------------------------------------------------------
test('6. sound system / dub : plus d\'étiquette techno sauf si le titre le dit ; Brodinski garde techno', () => {
  const mungo = { name: 'Mungo’S Hi Fi', tags: ['electro', 'techno', 'dub', 'reggae sound system', 'Acid Techno', 'House'],
    description: 'Mungo’S Hi Fi est une soirée « sound system » qui rend hommage aux racines jamaïcaines, aux raves et à la culture underground. La première partie est assurée par Red Echoes. La nuit promet des vibrations profondes, du techno et du dub, avec une ambiance chaleureuse et un son de qualité.' };
  const m = stylesVerifies(mungo);
  assert.ok(!m.tags.some((t) => /techno/i.test(t)), m.tags.join());
  assert.ok(m.tags.includes('dub'));
  const brod = stylesVerifies({ name: 'BRODINSKI', tags: ['techno', 'dub', 'sound system'], description: "Le Frigo 16 accueille Brodinski pour une soirée clubbing pointue. Attends-toi à une rave hybride percutante mêlant techno sombre et trap, avec des basses lourdes qui font trembler les murs du club jusqu'au bout de la nuit." });
  assert.ok(brod.tags.includes('techno'));
  assert.ok(stylesVerifies({ name: 'Techno Sound System', tags: ['techno', 'dub'], description: 'x'.repeat(200) + ' sound system techno' }).tags.includes('techno'));
});

// --- 2. P0 : pages artistes fausses -----------------------------------------------------------------------------------------
test('2. artistes : seulement ceux qui sont programmés (pas Rihanna d\'une compil\', ni une ville, un office de tourisme, une marque)', () => {
  const compil = { nom: "NEW YEAR'S EVE - La compil' Hits 90s 2000s @ Palais de la Méditerranée", lieu: 'Hyatt Regency Palais de la Méditerranée',
    description: "Passe le Nouvel An au Hyatt Regency Palais de la Méditerranée. Les DJs résidents de La compil revisitent les plus gros hymnes des années 90 et 2000, de Britney Spears à Rihanna en passant par les Black Eyed Peas." };
  for (const [n, type] of [['Rihanna', 'chanteur'], ['Britney Spears', 'chanteur'], ['Black Eyed Peas', 'groupe']]) assert.equal(pasUnArtiste(n, compil, { type }), true, n);
  assert.equal(pasUnArtiste('Picon', { nom: 'SOIRÉE PICON', description: 'La soirée Picon du Barrio Chicago te fait découvrir un cocktail.', lieu: 'Barrio Chicago' }, { type: 'artiste' }), true);
  assert.equal(pasUnArtiste('Office de Tourisme de Bandol', { nom: 'Soirées DJ du Village de Noël de Bandol' }, { bio: 'Compte officiel de Bandol Tourisme' }), true);
  assert.equal(pasUnArtiste('Ville de Bandol', { nom: 'Soirées DJ du Village de Noël de Bandol' }, { bio: 'Bienvenue sur le compte instagram officiel de la ville de Bandol' }), true);
  assert.equal(pasUnArtiste('L’Antre', {}, { bio: 'L’Antre repaire de la Techno niçoise\nBefore : 21h-2h30' }), true);
  assert.equal(pasUnArtiste('Hyatt Regency', compil), true, 'le lieu');
  assert.equal(pasUnArtiste('Coldplay', { nom: 'Coldplay Tribute by Coldshivers', description: 'Le groupe Coldshivers montera sur scène pour reprendre les plus grands tubes de Coldplay.' }, { type: 'groupe' }), true);
  // Les vrais artistes restent.
  const brod = { nom: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', lieu: 'Le 109 - Frigo 16', description: 'Le Frigo 16 accueille Brodinski pour une soirée clubbing. Le cofondateur du label Bromance partagera les platines avec Martynikefly et Tobhi.tm.' };
  for (const n of ['Brodinski', 'Martynikefly']) assert.equal(pasUnArtiste(n, brod, { type: 'dj' }), false, n);
  assert.equal(pasUnArtiste('Cerrone', { nom: "Cerrone X Jimmy'Z MC - New Year's Eve", description: 'Cerrone en live pour accueillir 2027.', lieu: "Jimmy'z Monte-Carlo" }, { type: 'groupe' }), false);
  assert.equal(pasUnArtiste('DJ Abi', { nom: 'Soirée Hits 2000 avec DJ Abi', description: 'DJ Abi aux platines pour les hits des années 2000.' }, { type: 'dj' }), false);
  assert.equal(pasUnArtiste('Joe Mix', { nom: 'Soirée Hits 2000 avec Joe Mix', description: 'Joe Mix aux platines pour les hits des années 2000.' }, { type: 'dj' }), false);
  assert.equal(pasUnArtiste('Laurent N.', {}, { bio: 'Boss @clair_de_lune_party\nDj\nFrench Riviera' }), false);
  assert.equal(pasUnArtiste('Mungo\'s Hi Fi', {}, { bio: 'Bookings: Lauren@earth-agency.com' }), false);
});

test('2. données : plus de Rihanna, Britney Spears, Black Eyed Peas, Picon, Ville / Office de Tourisme de Bandol dans les relevés d\'artistes', async () => {
  const { readFileSync } = await import('node:fs');
  const lire = (f) => JSON.parse(readFileSync(new URL(`../contenus/${f}`, import.meta.url), 'utf8'));
  const cache = Object.values(lire('artistes.json')).flat().map((a) => a.nom);
  for (const n of ['Rihanna', 'Britney Spears', 'Black Eyed Peas', 'Picon']) assert.ok(!cache.includes(n), n);
  const insta = lire('artistes-insta.json');
  for (const [k, a] of Object.entries(insta)) assert.equal(pasUnArtiste(a.nom, {}, { bio: a.bio }), false, k);
  const exclus = lire('artistes-exclus.json').noms;
  for (const n of ['Rihanna', 'Picon', 'Office de Tourisme de Bandol', 'Ville de Bandol']) assert.ok(exclus.includes(n), n);
  // Lien Songkick inventé : plus dans les relevés d'affiches.
  assert.ok(!JSON.stringify(lire('affiches-verifiees.json')).includes('songkick.com/events/32456789'));
  assert.ok(!JSON.stringify(lire('soirees-sans-image.json')).includes('songkick.com/events/32456789'));
});

// --- 8. Lien mort des lieux ---------------------------------------------------------------------------------------------------
test('8. lien mort connu avec ou sans « www. » (hermitagehotel.com/gustave) ; Gustave pointe vers une page qui existe', async () => {
  const morts = new Set(['https://hermitagehotel.com/gustave']);
  assert.equal(lienMortConnu('https://www.hermitagehotel.com/gustave', morts), true);
  assert.equal(lienMortConnu('https://www.hermitagehotel.com/gustave/', morts), true);
  assert.equal(lienMortConnu('https://www.jimmyz.com', morts), false);
  assert.equal(lienMortConnu('https://www.hermitagehotel.com/gustave'), true, 'liste réelle contenus/liens-morts.json');
  const { readFileSync } = await import('node:fs');
  const lieux = JSON.parse(readFileSync(new URL('../contenus/lieux-nuit.json', import.meta.url), 'utf8')).lieux;
  for (const l of lieux) assert.equal(lienMortConnu(l.site), false, `${l.nom} : ${l.site}`);
});
