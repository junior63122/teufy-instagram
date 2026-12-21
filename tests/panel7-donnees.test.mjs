// 08/12/2026 : retours du panel critique simulé, tour 7 (lot données). Cas réels tirés de evenements-web.json,
// evenements-occitanie.json, contenus/api-billetteries.json et des fichiers contenus/. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { finDuTexte, ageDuTexte, finEtAgeDuTexte, sansAnglais, phraseAnglaise, nettoyerTexte, verifierFiche } from '../src/qualite-soirees.mjs';
import { liensPropres, artistesDuTitre, stylesVerifies } from '../src/filtre-agenda.mjs';
import { genresList } from '../src/genres.mjs';
import { pourTests } from '../src/site.mjs';

const lire = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const heure = (t) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(t));

test('panel7 1 : l\'heure de fin écrite dans le texte est reprise (Kosma, Char Bell, La Compil), sinon rien', () => {
  const kosma = { name: 'Nouvel An : Je Dis Techno + After', start: '2026-12-31T22:00:00.000Z', description: 'Le Kosma Club te donne rendez‑vous le 31 décembre 2026 à 23 h pour fêter le Nouvel An avec 12 heures de techno non‑stop jusqu’à 11 h du matin. L\'établissement est ouvert jusqu\'à 5h du matin.' };
  assert.equal(heure(finDuTexte(kosma)), '11:00');
  assert.equal(finDuTexte(kosma), '2027-01-01T10:00:00.000Z');
  const char = { name: 'Char Bell', start: '2026-12-11T20:00:00.000Z', description: 'La jauge est limitée à 600 personnes de 21h à 02h.' };
  assert.equal(heure(finDuTexte(char)), '02:00');
  const compil = { name: "NEW YEAR'S EVE - La compil' Hits 90s 2000s", start: '2026-12-31T19:00:00.000Z', description: "Une consommation est offerte avec le billet d'entrée. Soirée interdite aux mineurs, de 20h à 2h du matin avec masques recommandés." };
  const x = finEtAgeDuTexte(compil);
  assert.equal(heure(x.end), '02:00');
  assert.equal(x.age_min, 18);
  // Pas une fin de soirée : heure d'entrée, petit matin, plusieurs heures différentes, plage d'une autre nuit.
  assert.equal(finDuTexte({ start: '2026-12-12T22:00:00.000Z', description: 'Entrée gratuite jusqu\'à minuit, puis 10 €.' }), null);
  assert.equal(finDuTexte({ start: '2026-12-12T22:00:00.000Z', description: 'Danse jusqu\'au petit matin.' }), null);
  assert.equal(finDuTexte({ start: '2026-12-10T19:00:00.000Z', description: 'Vendredi, drag-DJ set jusqu’à 2 h du matin. Dimanche, le programme se poursuit jusqu’à 20 h.' }), null);
  assert.equal(finDuTexte({ start: '2026-12-12T20:00:00.000Z', description: 'L’Antre propose un after de 05 h à 09 h avec OKILEBO.' }), null);
  assert.equal(finDuTexte({ start: '2026-12-12T22:00:00.000Z', heure_inconnue: true, description: 'Jusqu\'à 5 h.' }), null);
  // Une fin déjà donnée par la billetterie n'est jamais remplacée.
  assert.equal(finEtAgeDuTexte({ ...char, end: '2026-12-12T02:30:00.000Z' }).end, '2026-12-12T02:30:00.000Z');
  // « 2 h 30 »
  assert.equal(heure(finDuTexte({ start: '2026-12-18T17:00:00.000Z', description: 'Le club se situe au 89 route de Turin, et la soirée dure jusqu’à 2 h 30.' })), '02:30');
});

test('panel7 1 : âge minimum seulement quand le texte le dit', () => {
  assert.equal(ageDuTexte({ description: 'Dress code club, 18+. Le dernier after de 2026.' }), 18);
  assert.equal(ageDuTexte({ description: 'Idéal pour les 18‑30 ans qui veulent danser.' }), null);
  assert.equal(ageDuTexte({ description: 'La soirée est réservée aux adultes à 20 € (tapas & conso).' }), null);
});

test('panel7 1 : sur les données réelles, au moins 15 soirées de la Côte retrouvent leur heure de fin', () => {
  const ev = lire('evenements-web.json').evenements;
  const n = ev.filter((e) => !e.end && finDuTexte(e)).length;
  assert.ok(n >= 15, `${n} fins lues`);
});

test('panel7 2 : les phrases anglaises sont retirées des fiches françaises, jamais les phrases françaises', () => {
  assert.ok(phraseAnglaise("No‑stop DJ night techno/house, 24h à L'Antre."));
  assert.ok(phraseAnglaise('Experience the best of Nice nightlife with Riviera Bar Crawl Nice.'));
  assert.ok(phraseAnglaise('A Christmas night in person for students and beginners.'));
  for (const p of ['Full night de minuit à 5h, immersion industrielle.', 'Les DJs résidents de La compil revisitent les plus gros hymnes des années 90 et 2000, de Britney Spears à Rihanna en passant par les Black Eyed Peas.', 'Neon Experience invite Ben Carter au Dix-Huit pour un set afro house et tech house.', 'Brodinski et le Lariate Club fusionnent techno sombre et trap au Frigo 16.'])
    assert.ok(!phraseAnglaise(p), p);
  // Audit du 21/12/2026 : la soirée (18/12) est passée et la reconstruction la retire du fichier, le test échouait alors sur
  // « glow undefined ». Fiche copiée telle qu'elle était dans evenements-occitanie.json : même entrée, même vérification.
  const glow = lire('evenements-occitanie.json').evenements.find((e) => /The Glow/.test(e.name)) || { source: 'eventbrite', name: 'The Glow presents a Christmas night/ La Lueur présente une soirée de Noël',
    start: '2026-12-18T18:00:00.000Z', end: '2026-12-18T20:00:00.000Z', venue: 'Kyriad Montpellier Centre-Antigone', city: 'Montpellier',
    url: 'https://www.eventbrite.com/e/billets-the-glow-presents-a-christmas-night-la-lueur-presente-une-soiree-de-noel-2004776632876', price: 0, tags: [],
    description: 'A Christmas night in person for students and beginners.' };
  assert.equal(glow.description, 'A Christmas night in person for students and beginners.');
  assert.equal(verifierFiche(glow).description, '');
  const x = sansAnglais({ accroche: "No‑stop DJ night techno/house, 24h à L'Antre.", description: 'L’Antre propose une nuit ininterrompue pour accueillir 2027.' });
  assert.equal(x.accroche, '');
  assert.equal(x.description, 'L’Antre propose une nuit ininterrompue pour accueillir 2027.');
  // Toutes les fiches de la Côte : aucune accroche restante en anglais.
  for (const e of lire('evenements-web.json').evenements) assert.ok(!phraseAnglaise(sansAnglais(e).accroche || ''), e.name);
});

test('panel7 2 : émoticône retirée des titres (« Soirée après-ski:) »)', () => {
  assert.equal(nettoyerTexte('Soirée après-ski:)'), 'Soirée après-ski');
  assert.equal(nettoyerTexte('Before : DJ set'), 'Before : DJ set');
});

test('panel7 3 : styles rangés dans l\'ordre de la source, D&B et sound system hors Shatta', () => {
  assert.equal(genresList({ name: 'DJ RÉVOLTEK – Before Party', tags: ['techno', 'Techno', 'techno progressive', 'new rave', 'trance progressive'] }, 3)[0], 'Techno');
  assert.equal(genresList({ name: 'Coachellito & Le Blanchon Auron 1600 - Opening Edition', tags: ['afro house', 'melodic techno', 'tech house'] }, 3)[0], 'Afro House');
  assert.equal(genresList({ name: 'Zona De Perreo • Frigo 16 Nice', tags: ['reggaeton', 'perreo', 'dembow', 'Shatta'] }, 3)[0], 'Reggaeton');
  // Les mots larges passent après : Brodinski n'est plus « Électro · Techno · Club ».
  assert.deepEqual(genresList({ name: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', tags: ['électro', 'techno', 'trap club', 'Hip-Hop', 'club'] }, 2), ['Techno', 'Hip Hop']);
  assert.ok(genresList({ name: 'TOCARDISE B2B', tags: ['hardtechno', 'schranz'] }, 3).includes('Hard Techno'));
  const mungo = { name: 'Mungo’s Hi Fi', venue: 'Le 109', city: 'Nice', styles_web: true,
    tags: ['dub', 'reggae sound system', 'bass music', 'reggae', 'sound system', 'Drum & Bass', 'dancehall', 'Stepper'],
    description: 'Mungo’s Hi Fi est une soirée « sound system » qui rend hommage aux racines jamaïcaines, aux raves et à la culture underground. La première partie est assurée par Red Echoes, un collectif local dans la scène Nice. Le tarif est de 12,49 € et la soirée démarre à 22 h.' };
  assert.ok(!pourTests.styleDe(stylesVerifies(mungo)).includes('shatta'));
  // Une vraie soirée shatta garde son étiquette.
  const spicy = { name: 'LA SPICY — 100% SHATTA', styles_web: true, tags: ['shatta', 'dancehall'], description: 'La Spicy revient au Boka Club pour une nuit 100 % shatta et dancehall. La porte ouvre à minuit et la fête continue jusqu’à 5 h du matin, avec les DJs résidents aux platines toute la nuit.' };
  assert.ok(pourTests.styleDe(stylesVerifies(spicy)).includes('shatta'));
});

test('panel7 4 : les invités nommés dans la parenthèse du titre sont au line-up (Brodinski + Tobhi TM)', () => {
  const e = { name: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', venue: 'Le 109 - Frigo 16', description: 'Le Frigo 16 accueille Brodinski. Il partagera les platines avec Martynikefly, Tobhi.tm et les DJs du Lariate Club.' };
  assert.deepEqual(artistesDuTitre(e), ['BRODINSKI', 'Tobhi TM']);
});

test('panel7 5 : un prix venu seulement d\'une page générique retirée n\'est plus affiché (Kosma 12,99 €)', () => {
  const kosma = { name: 'Nouvel An : Je Dis Techno + After', start: '2026-12-31T22:00:00.000Z', price: 12.99, url: 'https://shotgun.live/fr/cities/cote-d-azur', offres: [{ plateforme: 'shotgun.live', url: 'https://shotgun.live/fr/cities/cote-d-azur', prix: 12.99 }], description: 'Le Kosma Club te donne rendez‑vous le 31 décembre 2026 à 23 h.' };
  const x = liensPropres(kosma, new Set());
  assert.equal(x.url, '');
  assert.equal(x.price, null);
  // Écrit dans le texte : gardé.
  assert.equal(liensPropres({ ...kosma, description: 'Entrée 12,99 € en prévente.' }, new Set()).price, 12.99);
  // Prix d'une offre gardée : gardé.
  const ok = { ...kosma, offres: [...kosma.offres, { plateforme: 'shotgun.live', url: 'https://shotgun.live/fr/events/nouvel-an-je-dis-techno', prix: 12.99 }] };
  assert.equal(liensPropres(ok, new Set()).price, 12.99);
});

test('panel7 7 : photos du lieu qui n\'en sont pas (calendrier « 22 » du Théâtre Denis, photo racoleuse du High Club) écartées', () => {
  const t = lire('contenus/photos-texte.json');
  for (const k of ['v2|site/lieux/theatredenis-couv.jpg|46028', 'v2|site/lieux/theatredenis-couv2.jpg|99673', 'v2|site/lieux/theatredenis-couv3.jpg|175034', 'v2|site/lieux/highclubnice-couv3.jpg|219859']) assert.equal(t[k], true, k);
  // Ben Carter (Neon Experience) : le visuel officiel de sa page Shotgun est validé à la main (sans lecture qui le refuse).
  const v = lire('contenus/affiches-verifiees.json')['v2|6f0cd1870dd0'];
  assert.equal(v.ok, true);
  assert.equal(v.lu, undefined);
});
