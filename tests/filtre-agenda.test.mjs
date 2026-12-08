// 08/12/2026 : retours du panel (jeunes P0, concurrents P0/P1), cas réels tirés de evenements-web.json. Aucun appel réseau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateContredite, lieuContredit, lieuAilleurs, sansUrgence, sansPrixNiPromesseFausse, corrigerFautes, texteVerifie, horsSoiree,
  stylesVerifies, lienGenerique, liensPropres, offreAutreSoiree, fusionnerSansHeure, regrouperRepetitions, filtrerAgenda,
} from '../src/filtre-agenda.mjs';
import { pourJeunes, nettoyerSoirees } from '../src/qualite-soirees.mjs';
import { problemesSoiree } from '../src/coherence.mjs';
import { isTechno, genreOf } from '../src/genres.mjs';

const LIEUX = new Map([['dieze warehouse', 'Montpellier']]);
const SANS_MORTS = new Set();

const ANTRE = {
  name: 'L’Antre – Hard Techno / Rave – Je-Dis-Techno', start: '2026-12-10T20:00:00.000Z', venue: 'L’Antre – 22 bis rue Benoît Bunico', city: 'Nice', price: 5,
  url: 'https://www.instagram.com/p/Dgpp4ZqCKPk/', tags: ['hard techno', 'rave'],
  description: "Le Dieze Warehouse de Montpellier accueille la Hard Night le vendredi 11 décembre. Au line‑up : vido.fr, iamnoyse, Emoc Music et Tidjani Official, promettant des kicks percutants et des BPM survoltés. La soirée démarre à minuit et file jusqu'à 6 h du matin. Les billets sont en vente sur Shotgun, alors prends vite ta place pour ne pas rater ce moment brut et intense.",
  accroche: 'Hard techno et rave enflammées avec Je‑Dis‑Techno, le before qui met le feu dès 21 h !',
  offres: [{ plateforme: 'lantretechno.com', url: 'https://www.lantretechno.com/billetterie', prix: null }],
};
const NAYA = {
  name: 'Naya Cannes Night', start: '2026-12-08T23:00:00.000Z', venue: 'Naya Club Cannes', city: 'Cannes', url: 'https://www.instagram.com/p/Dfu1NcdEYA8/', tags: ['house', 'techno'],
  description: 'Le samedi 10 décembre, la programmation électro‑house/techno continue à Naya Club. Horaires : 00 h–05 h.',
  accroche: 'Naya Cannes reprend le rythme le 9 dec, vendredi night jusqu’à 5 h.',
};
const TECHNOEL = { name: 'Technoël 2026', start: '2026-12-19T21:00:00.000Z', venue: 'Dieze Warehouse', city: 'Nice', price: 0, url: 'https://www.instagram.com/p/DgiaoucDVKp/', description: 'Le 19 décembre, Prostcrastination transforme le Dieze Warehouse en une rave de Noël.', accroche: 'Technoël 2026 à Dieze Warehouse, 90 % des places déjà vendues.' };
const BRODINSKI = {
  name: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', start: '2026-12-11T19:00:00.000Z', venue: 'Le 109 - Frigo 16', city: 'Nice', price: 15,
  url: 'https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085',
  tags: ['électro', 'techno', 'dark techno', 'trap', 'dub', 'sound system', 'reggae', 'Dancehall'],
  description: "Le Frigo 16 accueille Brodinski pour une soirée clubbing pointue autour de la release de l'album collectif Mono City. Le cofondateur du label Bromance partagera les platines avec Martynikefly, Tobhi.tm et les DJs du Lariate Club. Attends-toi à une rave hybride percutante mêlant techno sombre et trap club de 20h00 à 02h00. Les billets démarrent à 15 euros en tarif early bird avec bar et food sur place. Des navettes gratuites sont mises en place depuis le centre de Nice.",
  offres: [
    { plateforme: 'ticketmaster.fr', url: 'https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085', prix: 15 },
    { plateforme: 'provence-alpes-cotedazur.com', url: 'https://provence-alpes-cotedazur.com/fiche/brodinski-en-concert-a-nice-8016105/', prix: 15 },
    { plateforme: 'shotgun.live', url: 'https://shotgun.live/events/mungo-s-hifi-frigo-16', prix: 12.49 },
    { plateforme: 'le109.nice.fr', url: 'https://le109.nice.fr/evenement/brodinski-11-12-2026', prix: 15 },
    { plateforme: 'infoconcert.com', url: 'https://www.infoconcert.com/artiste/brodinski-40919/concerts.html', prix: 23.5 },
  ],
};
const KOSMA = {
  name: 'Nouvel An : Je Dis Techno + After', start: '2026-12-31T22:00:00.000Z', venue: 'KOSMA - Live Club', city: 'Nice', price: 12.99, url: 'https://shotgun.live/fr/cities/cote-d-azur',
  lien_verifie: 'https://shotgun.live/fr/cities/cote-d-azur', tags: ['Hard Techno'],
  description: "Le Kosma Club te donne rendez‑vous le 31 décembre 2026 à 23 h pour fêter le Nouvel An avec 12 heures de techno non‑stop. La line‑up familiale réunit Prost, Blakeys, Zep, Furious. L’entrée est limitée, alors prends vite ta place et prépare‑toi à danser jusqu’au petit matin, after inclus.",
  offres: [{ plateforme: 'shotgun.live', url: 'https://shotgun.live/fr/cities/cote-d-azur', prix: 12.99 }],
};
const BLACKOUT = {
  name: 'BLACKOUT PARTY', start: '2026-12-10T23:00:00.000Z', venue: 'Boka Club', city: 'Toulon', tags: ['electro', 'Techno', 'House'],
  description: "Le vendredi 11 décembre, le Boka Club s’illumine avec DJ SEVEN et DJ BL4KOS aux platines. La soirée démarre à minuit et se prolonge jusqu’à 5 h du matin, idéale pour lâcher prise jusqu’au petit matin. Dress to impress, danse jusqu’à l’aube. Réservation obligatoire. Entrée libre, mais prépare ton énergie pour une nuit électrisante.",
};

test('1. description d\'une autre soirée (L\'Antre Nice 10/12 avec le texte du Dieze Warehouse Montpellier 11/12) : retirée, accroche gardée', () => {
  assert.match(dateContredite(ANTRE, ANTRE.description), /11\/12/);
  assert.match(lieuContredit(ANTRE, ANTRE.description, LIEUX), /montpellier|dieze/);
  assert.equal(dateContredite(ANTRE, ANTRE.accroche), '');
  const { soirees } = filtrerAgenda([ANTRE], { lieux: LIEUX, morts: SANS_MORTS });
  assert.equal(soirees.length, 1);
  assert.equal(soirees[0].description, '');
  assert.match(soirees[0].accroche, /Je‑Dis‑Techno/);
  assert.ok(problemesSoiree(ANTRE, { now: new Date('2026-12-08T12:00:00Z') }).some((p) => /autre date/.test(p)), 'garde-fou des posts');
});

test('1. dates justes : plages, listes, minuit et texte de plusieurs jours ne sont pas des contradictions', () => {
  assert.equal(dateContredite({ start: '2026-12-10T17:00:00.000Z' }, 'Du jeudi 10 au dimanche 13 décembre, la Gare Maritime de Cannes'), '');
  assert.equal(dateContredite({ start: '2026-12-11T19:00:00.000Z' }, 'Le 11 et 12 décembre, la Place de l’Équerre accueille le festival.'), '');
  assert.equal(dateContredite({ start: '2026-12-11T23:00:00.000Z' }, 'Le vendredi 11 décembre, ouverture à minuit.'), ''); // samedi 0 h = nuit du vendredi
  assert.equal(dateContredite({ start: '2026-12-11T19:00:00.000Z' }, 'Le Frigo 16 accueille Brodinski.'), '');
  assert.equal(lieuContredit({ city: 'Monaco', venue: 'New Moods' }, "Le New Moods t'accueille sous le Café de Paris.", LIEUX), '');
});

test('1. Naya : « samedi 10 décembre » et « le 9 dec, vendredi » pour un mercredi 0 h : date douteuse, soirée écartée', () => {
  assert.match(dateContredite(NAYA, NAYA.description), /samedi 10/);
  assert.match(dateContredite(NAYA, NAYA.accroche), /vendredi/);
  const { soirees, ecartees } = filtrerAgenda([NAYA], { lieux: LIEUX, morts: SANS_MORTS });
  assert.equal(soirees.length, 0);
  assert.match(ecartees[0].raison, /date douteuse/);
});

test('1. Technoël au « Dieze Warehouse » (Montpellier) classé à Nice : soirée écartée', () => {
  assert.equal(lieuAilleurs(TECHNOEL, LIEUX), 'Montpellier');
  assert.equal(lieuAilleurs({ venue: 'DIEZE WAREHOUSE', city: 'Montpellier' }, LIEUX), '');
  const { soirees, ecartees } = filtrerAgenda([TECHNOEL], { lieux: LIEUX, morts: SANS_MORTS });
  assert.equal(soirees.length, 0);
  assert.match(ecartees[0].raison, /Montpellier/);
});

test('2. Brodinski : offre d\'une autre soirée (Mungo\'s Hifi, 12,49 €), lien mort et page artiste retirés ; navettes retirées ; prix du texte = prix affiché', () => {
  assert.equal(offreAutreSoiree(BRODINSKI.offres[2], BRODINSKI), true);
  assert.equal(offreAutreSoiree(BRODINSKI.offres[0], BRODINSKI), false);
  assert.equal(offreAutreSoiree(BRODINSKI.offres[3], BRODINSKI), false);
  const morts = new Set(['https://provence-alpes-cotedazur.com/fiche/brodinski-en-concert-a-nice-8016105']);
  const { soirees } = filtrerAgenda([BRODINSKI], { lieux: LIEUX, morts });
  const e = soirees[0];
  assert.deepEqual(e.offres.map((o) => o.plateforme), ['ticketmaster.fr', 'le109.nice.fr']);
  assert.ok(!/navette/i.test(e.description));
  assert.match(e.description, /démarrent à 15 €/);
  assert.equal(Math.min(e.price, ...e.offres.map((o) => o.prix)), 15);
  // Le prix de départ du texte doit être celui affiché.
  assert.equal(sansPrixNiPromesseFausse('Les billets démarrent à 15 euros.', { price: 12.49 }), '');
  assert.equal(sansPrixNiPromesseFausse('Entrée à partir de 38,50 euros, réservée aux majeurs.', { price: 35, offres: [{ prix: 38.5 }] }), '');
  assert.equal(sansPrixNiPromesseFausse('Le tarif est de 10 € avec un shot offert et le vestiaire inclus.', { price: 10 }), 'Le tarif est de 10 €.');
  assert.equal(sansPrixNiPromesseFausse('Deux formules : 25 € ou 35 € pour la soirée seule.', { price: 25 }), 'Deux formules : 25 € ou 35 € pour la soirée seule.');
});

test('3. urgence, fausse rareté et fautes (Kosma, Technoël, « Les entrees sont en ligne des 20 euro »)', () => {
  assert.equal(sansUrgence('Les billets sont en vente sur Shotgun, alors prends vite ta place pour ne pas rater ce moment.'), 'Les billets sont en vente sur Shotgun.');
  assert.equal(sansUrgence('Super soirée. L’entrée est limitée, alors prends vite ta place.'), 'Super soirée.');
  assert.equal(sansUrgence('Technoël 2026 à Dieze Warehouse, 90 % des places déjà vendues.'), '');
  assert.equal(sansUrgence('Places limitées !'), '');
  assert.equal(corrigerFautes('La line‑up familiale réunit Prost.'), 'Le line-up réunit Prost.');
  assert.equal(corrigerFautes('Les entrees sont en ligne des 20 euro'), 'Les entrées sont en ligne dès 20 €');
  assert.equal(corrigerFautes('Soiree speciale, deja complete ? Non.'), 'Soirée spéciale, déjà complete ? Non.');
  const t = texteVerifie(KOSMA.description, KOSMA);
  assert.ok(!/vite|limitée|familiale/i.test(t), t);
  assert.match(t, /Le line-up réunit Prost/);
  assert.ok(problemesSoiree({ ...KOSMA, start: '2026-12-31T22:00:00.000Z' }, { now: new Date('2026-12-08T12:00:00Z') }).includes('urgence ou fausse rareté dans le texte'));
});

test('4. ce qui n\'est pas une soirée sort de l\'agenda (ventriloque, sketch, rencontres, échecs, Holiday on Ice) ; les soirées restent', () => {
  for (const name of ['The Jeff Panacloc Company – Tour – Nice', 'Sketch the Halls – Holiday Market Sip & Sketch', 'Foodies + New Friends: Nice', 'Rencontre d’échecs à Mougins · Ami-Amie', 'Holiday on Ice – Cinema of Dreams', 'Cannes Social Club | Foodies + New Friends'])
    assert.equal(horsSoiree({ name }), true, name), assert.equal(pourJeunes({ name, start: '2026-12-12T21:00:00.000Z' }), false, name);
  for (const e of [BRODINSKI, KOSMA, BLACKOUT, { name: 'Soirées DJ du Village de Noël de Bandol', tags: ['house'] }, { name: 'Coldplay Tribute by Coldshivers - New Moods Monte-Carlo', description: 'concert live' }, { name: 'Vernissage + DJ set' }])
    assert.equal(horsSoiree(e), false, e.name);
});

test('4. doublons : soirée lue à 0 h sur Instagram + billetterie à 20 h fusionnées ; annonce répétée (Bandol x4) = une carte', () => {
  const ig = { name: 'Brodinski + Tobhi + Friends', start: '2026-12-10T23:00:00.000Z', venue: 'Frigo 16, 89 route de Turin, 06300 Nice', city: 'Nice', url: 'https://www.instagram.com/p/DgZ3v-VgNYj/' };
  const f = fusionnerSansHeure([BRODINSKI, ig]);
  assert.equal(f.length, 1);
  assert.equal(f[0].start, BRODINSKI.start);
  const bandol = ['2026-12-12', '2026-12-19', '2026-12-26', '2027-01-02'].map((d) => ({ name: 'Soirées DJ du Village de Noël de Bandol', start: `${d}T17:00:00.000Z`, venue: 'Quai Charles de Gaulle', city: 'Bandol', url: 'https://provence-alpes-cotedazur.com/fiche/soirees-dj-8041695/' }));
  const r = regrouperRepetitions(bandol, Date.parse('2026-12-15T12:00:00Z'));
  assert.equal(r.length, 1);
  assert.equal(r[0].start, '2026-12-19T17:00:00.000Z');
  assert.equal(r[0].autres_dates.length, 3);
  // Deux soirées différentes au même lieu ne sont jamais regroupées.
  assert.equal(regrouperRepetitions([{ ...bandol[0] }, { ...bandol[1], name: 'Autre soirée' }]).length, 2);
});

test('5. styles : BLACKOUT PARTY n\'est pas classée techno, BRODINSKI n\'est plus en dancehall / reggae', () => {
  assert.equal(isTechno(BLACKOUT), true, 'avant : classée techno par l\'étiquette');
  const b = stylesVerifies(BLACKOUT);
  assert.deepEqual(b.tags, ['electro', 'House']);
  assert.equal(genreOf(b), 'commercial');
  const br = stylesVerifies(BRODINSKI);
  assert.ok(!br.tags.some((t) => /dub|reggae|dancehall|sound system/i.test(t)), br.tags.join());
  assert.ok(br.tags.includes('techno'));
  // Sans vrai texte, les étiquettes de la billetterie restent (rien n'est deviné).
  assert.deepEqual(stylesVerifies({ name: 'X', tags: ['techno'], description: '' }).tags, ['techno']);
});

test('6. liens : page ville Shotgun (Kosma), accueil, page agenda, organisateur = pas de bouton ; lien mort retiré ; jamais teufyparty', () => {
  for (const u of ['https://shotgun.live/fr/cities/cote-d-azur', 'https://shotgun.live/fr/cities/cote-d-azur/techno', 'https://shotgun.live/fr/organizers/club-sonore', 'https://lantre.com/', 'https://le109.nice.fr/agenda', 'https://www.infoconcert.com/artiste/brodinski-40919/concerts.html', 'https://teufyparty.com/en/soiree/didj-k-2026-12-19', 'https://www.jds.fr/provence-alpes-cote-d-azur/agenda/electro-335_B', 'https://shotgun.fr/lantre', 'https://recherche.weezevent.com/'])
    assert.equal(lienGenerique(u), true, u);
  for (const u of ['https://shotgun.live/events/new-year-s-eve-bar-crawl-party-nice', 'https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085', 'https://www.instagram.com/p/Dgpp4ZqCKPk/', 'https://shotgun.live/fr/events/didjok-house-tech-house-techno-2'])
    assert.equal(lienGenerique(u), false, u);
  const k = liensPropres(KOSMA, SANS_MORTS);
  assert.equal(k.url, '');
  assert.deepEqual(k.offres, []);
  assert.equal(k.lien_verifie, '');
  const crawl = { name: "New Year's Eve Bar Crawl Party Nice", venue: 'Hostel Villa Saint Exupery Beach', city: 'Nice', url: 'https://shotgun.live/events/new-year-s-eve-bar-crawl-party-nice', offres: [{ url: 'https://shotgun.live/events/new-year-s-eve-bar-crawl-party-nice', prix: 35 }, { url: 'https://allevents.in/nice/new-years-eve-bar-crawl-party-nice/', prix: 39 }] };
  assert.equal(liensPropres(crawl, new Set(['https://allevents.in/nice/new-years-eve-bar-crawl-party-nice'])).offres.length, 1);
  // Lien principal mort : remplacé par une offre exacte, sinon retiré.
  assert.equal(liensPropres({ ...crawl, url: 'https://allevents.in/nice/new-years-eve-bar-crawl-party-nice/' }, new Set(['https://allevents.in/nice/new-years-eve-bar-crawl-party-nice'])).url, crawl.url);
});

test('nettoyerSoirees applique le filtre de l\'agenda (branchement dans la chaîne des soirées)', () => {
  const ventriloque = { name: 'The Jeff Panacloc Company – Tour – Nice', start: '2026-12-10T19:00:00.000Z', venue: 'Palais Nikaia', city: 'Nice', description: 'Cabaret interactif, Jeff Panacloc en tournée.' };
  const out = nettoyerSoirees([KOSMA, ventriloque, BLACKOUT]);
  assert.equal(out.length, 2);
  const k = out.find((e) => e.name === KOSMA.name);
  assert.equal(k.url, '');
  assert.ok(!/vite/.test(k.description));
  assert.ok(!out.find((e) => e.name === 'BLACKOUT PARTY').tags.includes('Techno'));
});
