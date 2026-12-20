// 08/12/2026 : retours du panel critique simulé, tour 5 (lot données). Cas réels tirés de evenements-manuels.json,
// evenements-web.json, evenements-france.json et contenus/billetteries.json. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fusionner } from '../src/recherche.mjs';
import { verifierFiche, prixSurPlace, gratuitContredit, texteFicheVerifie, sourceVerifiable, affichesNonSpecifiques, legendeProgramme, billetterieCitee, nettoyerSoirees } from '../src/qualite-soirees.mjs';
import { titrePropre, sansPhrasesCreuses, separerArtistes, sansLineUpRepete, filtrerAgenda } from '../src/filtre-agenda.mjs';
import { dansZoneCollecte } from '../src/sources.mjs';

const VILLES = ['nice', 'cannes', 'antibes', 'monaco', 'toulon'];
const IMG_PROGRAMME = 'https://scontent-atl3-2.cdninstagram.com/v/t51.82787-15/938665658_17941288554407529_6915036546820684335_n.jpg?stp=dst-jpg_e35_tt6';

test('panel5 1 : à la fusion, les styles de la billetterie ou de l\'équipe ne reçoivent pas ceux de la recherche web', () => {
  const web = { source: 'web', name: 'Xmas Party by Nightcore', start: '2026-12-26T20:00:00.000Z', venue: 'L’Antre', city: 'Nice', confiance: 0.9, tags: ['techno', 'house', 'trance'] };
  const shotgun = { source: 'shotgun', name: 'Xmas Party by Nightcore', start: '2026-12-26T20:00:00.000Z', venue: 'L’Antre', city: 'Nice', url: 'https://shotgun.live/fr/events/x-mas-party-by-nightcore', tags: ['Hard Techno', 'Hard Groove', 'Hard Bounce'] };
  for (const l of [[web, shotgun], [shotgun, web]]) {
    const [x] = fusionner(l);
    assert.deepEqual(x.tags, ['Hard Techno', 'Hard Groove', 'Hard Bounce']);
    assert.ok(!x.styles_web);
  }
  // Saisie de l'équipe : ses styles seuls.
  const [m] = fusionner([web, { ...shotgun, source: 'teufy', manuel: true, tags: ['hard techno', 'hard groove', 'hard bounce'] }]);
  assert.deepEqual(m.tags, ['hard techno', 'hard groove', 'hard bounce']);
  // Styles venus seulement de la recherche web : marqués moins fiables ; deux sources web se complètent.
  const [w] = fusionner([web, { ...web, tags: ['psytrance'] }]);
  assert.deepEqual(w.tags, ['techno', 'house', 'trance', 'psytrance']);
  assert.equal(w.styles_web, true);
  // Une fiche web qui a reçu les styles d'une billetterie le garde à la fusion suivante (le site refusionne).
  const [r] = fusionner([{ ...web, confiance: 1 }, shotgun]);
  assert.deepEqual(fusionner([r, { ...web, tags: ['trance'] }])[0].tags, ['Hard Techno', 'Hard Groove', 'Hard Bounce']);
});

test('panel5 2 : « Joshy B2B Monpetit » = deux artistes ; le line-up n\'est pas répété dans le texte', () => {
  assert.deepEqual(separerArtistes(['Reckless', 'Bo/Ron', 'Joshy B2B Monpetit', 'Aloha', 'Kosma vs Okilebo', 'Tiwayo & Betsy Rose']), ['Reckless', 'Bo/Ron', 'Joshy', 'Monpetit', 'Aloha', 'Kosma', 'Okilebo', 'Tiwayo', 'Betsy Rose']);
  const nightcore = { source: 'teufy', manuel: true, name: 'X-Mas Party by Nightcore', start: '2026-12-26T20:00:00.000Z', venue: 'L’Antre', city: 'Nice', price: 11,
    artistes: ['Reckless', 'Bo/Ron', 'Joshy B2B Monpetit', 'Aloha'], description: 'Aux platines : Reckless, Bo/Ron, Joshy B2B Monpetit et Aloha, de 21h à 2h30. Billets sur Shotgun, à partir de 11 €.' };
  const [x] = filtrerAgenda([nightcore]).soirees;
  assert.deepEqual(x.artistes, ['Reckless', 'Bo/Ron', 'Joshy', 'Monpetit', 'Aloha']);
  assert.equal(x.description, 'De 21h à 2h30. Billets sur Shotgun, à partir de 11 €.');
  // Un line-up qui nomme quelqu'un d'autre reste (rien n'est perdu).
  assert.equal(sansLineUpRepete('Aux platines : Reckless et Inconnu.', ['Reckless']), 'Aux platines : Reckless et Inconnu.');
});

// Décision du comité marketing du 19/12/2026 (equipe/questions.json, « prix-sur-place ») : le prix affiché reste celui de la billetterie
// (20 €) ; les 15 € sur place sont relevés à part (prix_sur_place) et seulement écrits sur la fiche de la soirée. Avant : 15 € affichés.
test('panel5 3 : High Winter « dès 20 € », entrée à 15 € sur place → prix 20 € (billetterie), 15 € dans prix_sur_place', () => {
  const hw = { source: 'xceed', name: 'HIGH WINTER STUDENTS', start: '2026-12-17T22:59:00.000Z', venue: 'High Club', city: 'Nice', url: 'https://xceed.me/fr/nice/event/high-winter-students/253976', price: 20,
    description: 'Jeudi 17 décembre @ High club - NICE 🤩🤗😍 Thursday December 17th @ High club - NICE ❌ => HIGH WINTER STUDENTS ❌ => Entrée 15€ sur place / Tickets FAST PASS 20€ en ligne ( accès rapide et prioritaire ) ❌ => Entrance fee 15€ on site / Tickets FAST PASS 20€ online ( fast and priority access )' };
  assert.equal(verifierFiche(hw).price, 20);
  assert.equal(verifierFiche(hw).prix_sur_place, 15);
  // Le texte de la recherche web n'est jamais lu ; un prix sur place plus cher n'est pas relevé.
  assert.equal(prixSurPlace({ ...hw, source: 'web' }).prix_sur_place, undefined);
  assert.equal(prixSurPlace({ ...hw, price: 12 }).price, 12);
  assert.equal(prixSurPlace({ ...hw, price: 12 }).prix_sur_place, undefined);
});

test('panel5 3 : IPN Nouvel An « Gratuit » + « billets requis, prix non indiqué » → prix inconnu, phrase creuse retirée', () => {
  const ipn = { source: 'web', name: 'IPN : New Year’s Eve 2026', start: '2026-12-31T22:00:00.000Z', venue: '23 Cours Sextius, 13100 Aix‑en‑Provence', city: 'Aix‑en‑Provence', url: 'https://shotgun.live/en/events/ipn-new-year-s-eve-2026', price: 0,
    offres: [{ plateforme: 'shotgun.live', url: 'https://shotgun.live/en/events/ipn-new-year-s-eve-2026', prix: 0 }],
    description: "Le 31 décembre, IPN te propose une nuit de sept heures non‑stop entre Hip‑Hop, RnB, rap et trap. Les billets sont requis, même si le prix exact n’est pas indiqué, alors réserve vite." };
  const x = verifierFiche(ipn);
  assert.equal(x.price, null);
  assert.equal(x.offres[0].prix, null);
  assert.doesNotMatch(x.description, /prix exact|requis/);
  // Une soirée vraiment gratuite garde son 0.
  assert.equal(gratuitContredit({ ...ipn, description: 'Entrée libre et gratuite, billets requis sur Shotgun.' }).price, 0);
});

test('panel5 3 : Ritual (en-tête vendredi 11 à minuit, texte « Le 12 décembre ») et Urban Nation (« collectif Dayvin » inventé)', () => {
  const ritual = { source: 'web', name: 'Ritual – Unfiltered', start: '2026-12-11T23:00:00.000Z', venue: '23 Cours Sextius, 13100 Aix-en-Provence', city: 'Aix-en-Provence', price: 7,
    description: 'Le 12 décembre, Ritual revient avec une programmation renouvelée. Ambiance club, son percutant, parfait pour les noctambules à la recherche de nouvelles vibes.' };
  const r = texteFicheVerifie(ritual);
  assert.doesNotMatch(r.description, /12 décembre/);
  assert.match(r.description, /^Ambiance club/);
  // Une plage (« du jeudi 10 au dimanche 13 décembre ») et une fin (« jusqu'au 1er janvier ») restent.
  assert.equal(texteFicheVerifie({ ...ritual, start: '2026-12-10T17:00:00.000Z', price: null, description: 'Du jeudi 10 au dimanche 13 décembre, la Gare Maritime se transforme en parc nocturne pour toute la semaine.' })._texte_contredit, undefined);
  const urban = { source: 'web', name: 'Urban Nation | Hip Hop Music - Dayvin 16.12', start: '2026-12-16T22:00:00.000Z', city: 'Aix‑en‑Provence', price: 6,
    description: 'Le 16 décembre, Urban Nation revient avec le collectif Dayvin, focalisé sur le rap underground. Ambiance underground, son lourd, idéal pour les amateurs de rap.' };
  const u = texteFicheVerifie(urban);
  assert.doesNotMatch(u.description, /collectif Dayvin/);
  assert.match(u.description, /^Ambiance underground/);
  // Un vrai collectif organisateur reste.
  assert.equal(texteFicheVerifie({ ...urban, organisateur: 'Collectif Dayvin' })._texte_contredit, undefined);
});

test('panel5 4 : titres bruts (« | », « @ ») nettoyés, lieu, ville et date retirés, le reste gardé', () => {
  const cas = [
    ['Urban Nation | Hip Hop Music - Stann 09.12', { venue: '23 Cours Sextius', city: 'Aix‑en‑Provence', start: '2026-12-09T21:00:00.000Z' }, 'Urban Nation · Hip Hop Music - Stann'],
    ['Nice | Char Bell | 11 December @ Casino De Beaulieu', { venue: 'Casino de Beaulieu', city: 'Beaulieu-sur-Mer', start: '2026-12-11T19:00:00.000Z' }, 'Char Bell'],
    ['Ben Carter @ Le Dix-Huit (Neon Experience)', { venue: "Le Dix-Huit - Adresse d'Expériences", city: 'Nice' }, 'Ben Carter (Neon Experience)'],
    ["NEW YEAR'S EVE - La compil' Hits 90s 2000s @ Palais de la Méditerranée", { venue: 'Palais de la Méditerranée', city: 'Nice' }, "NEW YEAR'S EVE - La compil' Hits 90s 2000s"],
    ['Roller Disco - Gratuit @ Frigo 16', { venue: 'Frigo 16', city: 'Nice' }, 'Roller Disco - Gratuit'],
    ['Shafro @Toulon #3 - Afro, Shatta, Bouyon', { venue: 'Le Gecko', city: 'La Farlède' }, 'Shafro #3 - Afro, Shatta, Bouyon'],
    ['NŌR - Nights Oriental Rhythms | Édition #2', { venue: 'So Blue', city: 'Antibes' }, 'NŌR - Nights Oriental Rhythms · Édition #2'],
    ['Campus Sextius | Student Party 10.12', { venue: '23 Cours Sextius', city: 'Aix', start: '2026-12-10T20:00:00.000Z' }, 'Campus Sextius · Student Party'],
    ['Soirée Shatta', { venue: 'X', city: 'Nice' }, 'Soirée Shatta'],
  ];
  for (const [nom, e, attendu] of cas) assert.equal(titrePropre({ name: nom, ...e }), attendu, nom);
  // Dans l'agenda : le titre d'origine est gardé à part.
  const [x] = filtrerAgenda([{ source: 'shotgun', name: 'Roller Disco - Gratuit @ Frigo 16', start: '2026-12-18T19:00:00.000Z', venue: 'Frigo 16', city: 'Nice', url: 'https://shotgun.live/events/roller-disco-gratuit-frigo-16' }]).soirees;
  assert.equal(x.name, 'Roller Disco - Gratuit');
  assert.equal(x._titre_source, 'Roller Disco - Gratuit @ Frigo 16');
});

test('panel5 4 : phrases creuses (« met le feu », « fait vibrer », « non nommés ») retirées', () => {
  assert.equal(sansPhrasesCreuses('Hard techno et rave enflammées avec Je‑Dis‑Techno, le before qui met le feu dès 21 h !'), 'Hard techno et rave avec Je‑Dis‑Techno, le before dès 21 h !'); // tour 6 : « enflammées » retiré aussi
  assert.equal(sansPhrasesCreuses('Deuxième édition de Ritual, du tech‑house qui fait vibrer la piste.'), 'Deuxième édition de Ritual, du tech‑house.');
  assert.equal(sansPhrasesCreuses('Deux DJs techno (non nommés) assurent l’ambiance sur le dancefloor. Rendez-vous dès minuit pour fêter 2027.'), 'Rendez-vous dès minuit pour fêter 2027.');
  assert.equal(sansPhrasesCreuses('Mungo’s Hi Fi met le feu au Frigo 16. Sound system dub.'), 'Sound system dub.');
  assert.equal(sansPhrasesCreuses('Le retour très attendu de Mungo’s Hi Fi au Frigo 16.'), 'Le retour de Mungo’s Hi Fi au Frigo 16.');
});

test('panel5 5 : filtre de zone sur toutes les sources ajoutées (allevents Monaca PA, Eventbrite Turin, Cuneo, Marseille)', () => {
  const l = [
    { source: 'allevents', name: "Bigfoot's Winter Wanderland", city: 'Monaca', address: '1590 Old Brodhead Rd, Monaca, PA 15061-2601, United States Monaca', start: '2026-12-12T20:00:00Z' },
    { source: 'eventbrite', name: 'Ghetto Boogie', city: 'Cuneo', address: '5L Via Carlo Pascal 12100 Cuneo', start: '2026-12-12T20:00:00Z' },
    { source: 'eventbrite', name: 'Capodanno al Casinò', city: 'Torino', address: '138 Strada Comunale Val Pattonera 10133 Torino', start: '2026-12-31T20:00:00Z' },
    { source: 'eventbrite', name: 'NYE Bar Crawl Marseille', city: 'Marseille', address: '75 Rue Sainte 13007 Marseille', start: '2026-12-31T20:00:00Z' },
    { source: 'web', name: 'Ritual', city: 'Aix-en-Provence', venue: '23 Cours Sextius, 13100 Aix-en-Provence', start: '2026-12-11T23:00:00Z' },
    { source: 'eventbrite', name: 'Riviera Bar Crawl', city: 'Nice', address: '06000 Nice', start: '2026-12-11T20:00:00Z' },
    { source: 'teufy', manuel: true, name: 'Soirée de l\'équipe', city: '', start: '2026-12-11T20:00:00Z' },
  ];
  assert.deepEqual(dansZoneCollecte(l, VILLES).map((e) => e.name), ['Riviera Bar Crawl', "Soirée de l'équipe"]);
});

test('panel5 5 : rubrique France, une soirée de la recherche web sans lien précis (page lieu d\'un club d\'Aix) n\'est pas montrée', () => {
  const ritual = { source: 'web', name: 'Ritual – Unfiltered', start: '2026-12-11T23:00:00.000Z', venue: '23 Cours Sextius, 13100 Aix-en-Provence', city: 'Aix-en-Provence', url: 'https://shotgun.live/en/venues/ipnaix', price: 7, confiance: 0.9, verifie: true, description: 'Ambiance club, son percutant, parfait pour les noctambules.' };
  const impact = { source: 'web', name: 'Impact Nantes', start: '2026-12-11T22:59:00.000Z', venue: 'Warehouse Nantes', city: 'Nantes', url: 'https://shotgun.live/events/impact-nantes', price: 26.25, confiance: 0.95, verifie: true, tags: ['Hard Techno'] };
  const gardees = filtrerAgenda([ritual, impact]).soirees.map(verifierFiche).filter(sourceVerifiable);
  assert.deepEqual(gardees.map((e) => e.name), ['Impact Nantes']);
});

test('panel5 6 : le texte cite Shotgun → le bouton mène à la page Shotgun connue (soirée, sinon lieu), jamais une adresse inventée', () => {
  const revoltek = { source: 'web', name: 'DJ RÉVOLTEK – Before Party', start: '2026-12-12T20:00:00.000Z', venue: 'L\'Antre – 22 bis rue Benoît Bunico', city: 'Nice', url: 'https://www.instagram.com/reel/DgXoZdgKq5F/',
    offres: [{ url: 'https://shotgun.live/event/antre-revoltek', prix: 5 }, { url: 'https://shotgun.fr/lantre', prix: 5 }], description: 'Tickets 5 € sur Shotgun ou sur place.' };
  const mansory = { source: 'web', name: 'MANSORY MUZIK', start: '2026-12-27T04:00:00.000Z', venue: 'L’Antre', city: 'Nice', url: 'https://www.instagram.com/reel/DgYUQmoxqAB/', offres: [], description: 'Tickets 10 €, à prendre sur Shotgun ou sur place.' };
  const autre = { ...mansory, name: 'Autre', venue: 'Le Ketje', url: 'https://www.instagram.com/p/x/' };
  const [r, m, a] = billetterieCitee([revoltek, mansory, autre]);
  assert.equal(r.url, 'https://shotgun.live/event/antre-revoltek');
  assert.equal(m.url, 'https://shotgun.fr/lantre');
  assert.equal(m.billetterie_du_lieu, true);
  assert.equal(a.url, 'https://www.instagram.com/p/x/'); // aucune page Shotgun connue pour ce lieu : rien n'est inventé
  // Sans mention de Shotgun, le lien reste.
  assert.equal(billetterieCitee([{ ...mansory, description: 'Tickets 10 € sur place.' }, revoltek])[0].url, mansory.url);
});

test('panel5 7 : le programme du mois de L\'Antre n\'est pas l\'affiche de la X-Mas Party (même image à d\'autres dates, ou post de programme)', () => {
  const nightcore = { source: 'teufy', manuel: true, name: 'X-Mas Party by Nightcore', start: '2026-12-26T20:00:00.000Z', venue: 'L’Antre', city: 'Nice', image: IMG_PROGRAMME };
  const knet = { source: 'web', name: 'DJ K‑NET (after)', start: '2026-12-20T04:00:00.000Z', venue: 'L’Antre', city: 'Nice', image: IMG_PROGRAMME.replace('scontent-atl3-2', 'scontent-sjc3-1') };
  const seule = { source: 'shotgun', name: 'Autre soirée', start: '2026-12-19T20:00:00.000Z', venue: 'Frigo 16', city: 'Nice', image: 'https://assets.shotgun.live/image/upload/affiche.jpg' };
  // Sans lecture du programme (relus: {}) : le programme n'est l'affiche d'aucune soirée.
  const [n, k, s] = affichesNonSpecifiques([nightcore, knet, seule], { posts: new Map(), lecture: () => null, relus: {} });
  assert.equal(n.image, ''); assert.equal(n.affiche_non_specifique, IMG_PROGRAMME);
  assert.equal(k.image, '');
  assert.equal(s.image, seule.image);
  // Seule à utiliser l'image, mais l'image est un post « Décembre à L'Antre » du lieu : pas son affiche non plus.
  const legende = 'Décembre à L’Antre : \n\nUn mois de nuits entre techno, hard rave, psytrance, dub, house et tribe. Le club rouvre le samedi 26 pour une Xmas Party by Nightcore.';
  const [n2] = affichesNonSpecifiques([nightcore], { posts: new Map([['938665658_17941288554407529_6915036546820684335_n.jpg', legende]]), lecture: () => null, relus: {} });
  assert.equal(n2.image, '');
  assert.ok(legendeProgramme('🗓️ NOVEMBER / WEEK 4\n\nDernière semaine du mois'));
  assert.ok(legendeProgramme('Jeudi 10 : before. Vendredi 11 : Kosma. Samedi 12 : Okilebo.'));
  assert.ok(!legendeProgramme('Samedi 26 décembre : X-Mas Party by Nightcore, hard techno et hard groove.'));
  // Panel tour 13 : dans la chaîne complète (nettoyerSoirees), le programme relu à la main (contenus/programmes-lus.json) nomme
  // « Xmas Party By NIGHTCORE » le samedi 26 : il illustre la soirée, marqué affiche_programme (jamais en grande image de tête).
  const fin = nettoyerSoirees([nightcore, knet, seule]).find((e) => /Nightcore/.test(e.name));
  assert.equal(fin.image, IMG_PROGRAMME); assert.equal(fin.affiche_programme, true);
});
