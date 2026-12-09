// Panel tour 12 (09/12/2026), lot « données » : une correction = un test qui l'aurait détectée. Tout marche sans IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { filtrerActus, actuSurSoireeRetiree, stylesVerifies, NETTETE_MIN } from '../src/filtre-agenda.mjs';
import { affichesNonSpecifiques, programmeNommeLaSoiree } from '../src/qualite-soirees.mjs';
import { genresList, spectacleSansStyle } from '../src/genres.mjs';
import { photoLieuValidee, empreintePhoto } from '../src/photos-lieux.mjs';
import { jugerAffiche, soireesRetirees } from '../src/site.mjs';

const actu = (titre, chapo, paragraphes, x = {}) => ({ type: 'annonce', date: '2026-12-04T10:00:00Z', source: `https://www.instagram.com/p/${titre.length}${chapo.length}/`, titre, chapo, paragraphes, ...x });

test('panel12 1 : /actus/ passe par les filtres de l\'agenda (ballet, alcool, stand-up, fausse rareté, doublon)', () => {
  const l = [
    actu('Cassenoisette : ballet à la maison de la culture le 8 décembre 2026', 'La maison de la culture présente le ballet « Cassenoisette ».', ['Le spectacle se déroulera à 19h.']),
    actu('Barracuda Cannes double ses consommations 20h-22h', 'Barracuda Cannes lance un happy‑hour 1 acheté = 1 offert.', ['Soirée jusqu’à 02h30.']),
    actu('Hakim Jemili réunis pour un plateau stand-up à l\'Opéra de Nice', 'Un plateau d\'humour.', ['Billets en vente.']),
    actu('New Year Party 2027 au Bulldog Pompei Pub de Cannes', 'Soirée du 31 décembre.', ['DJ toute la nuit.'], { source: 'https://www.instagram.com/p/DgfrwN_oLsy/' }),
    actu('New Year Party 2027 au Bulldog Pompei Pub : soirée exceptionnelle du 31 décembre', 'Soirée du 31 décembre au Bulldog.', ['DJ toute la nuit.', 'Ouverture à 22h.'], { source: 'https://www.instagram.com/p/DgfrwN_oLsy/' }),
    actu('Magnolia Café prépare son réveillon du Nouvel An à Nice', 'Le Magnolia Café annonce son réveillon avec DJ.', ['Dîner puis DJ set jusqu\'à 2h.', 'Cette soirée cible les 17‑30 ans, avec un nombre de places limitées qui incite à réserver rapidement.']),
    // Deux actus pratiques dont la source est l'accueil du même site : jamais prises pour un doublon.
    actu('Aucun train entre Nice, Monaco et l\'Italie pendant 48 heures', 'Travaux SNCF.', ['Bus de substitution, aucun train de nuit.'], { type: 'actu', source: 'https://www.monacoinfo.com' }),
    actu('Monaco annonce la création du Festival RESONANCE', 'Un nouveau festival électro.', ['Première édition en 2027.'], { source: 'https://www.monacoinfo.com' }),
  ];
  const r = filtrerActus(l);
  const titres = r.actus.map((a) => a.titre);
  assert.deepEqual(r.ecartees.map((x) => x.raison).sort(), ['alcool mis en avant', 'doublon', 'pas une soirée', 'pas une soirée'].sort());
  assert.ok(!titres.some((t) => /Cassenoisette|Barracuda|stand-up/.test(t)));
  assert.equal(titres.filter((t) => /Bulldog/.test(t)).length, 1);
  assert.match(titres.find((t) => /Bulldog/.test(t)), /exceptionnelle/, 'la plus complète des deux est gardée');
  const magnolia = r.actus.find((a) => /Magnolia/.test(a.titre));
  assert.ok(magnolia && !/limit|17.30/.test(magnolia.paragraphes.join(' ')), 'phrase de fausse rareté et âge inventé retirés');
  assert.ok(titres.some((t) => /train/.test(t)) && titres.some((t) => /RESONANCE/.test(t)));
});

test('panel12 1 bis : une actu sur une soirée retirée (fiche « plus au programme ») est écartée, jamais une soirée encore là', () => {
  const antre = actu('L\'Antre propose une nuit de Nouvel An ininterrompue à Vieux‑Nice', 'Le 31 décembre 2026, L\'Antre ouvre toute la nuit.', ['Deux DJs techno.']);
  const retiree = { nom: 'Nouvel An ininterrompu', jour: '2026-12-31', lieu: '', url: '', actuelles: ['Nouvel An : Je Dis Techno + After'] };
  assert.equal(actuSurSoireeRetiree(antre, retiree), true);
  assert.equal(filtrerActus([antre], { retirees: [retiree] }).actus.length, 0);
  // Même nom encore à l'agenda ce jour-là : pas retirée.
  assert.equal(actuSurSoireeRetiree(antre, { ...retiree, actuelles: ['Nouvel An ininterrompu à L\'Antre'] }), false);
  // Autre jour : pas elle.
  assert.equal(actuSurSoireeRetiree(antre, { ...retiree, jour: '2026-12-12' }), false);
  // Mots génériques seulement (« Nouvel An ») : jamais assez pour écarter une actu.
  assert.equal(actuSurSoireeRetiree(antre, { nom: 'Nouvel An', jour: '2026-12-31' }), false);
  // Soirée démentie : même publication source.
  assert.equal(actuSurSoireeRetiree({ ...antre, source: 'https://www.instagram.com/reel/X1/' }, { nom: 'Autre', url: 'https://www.instagram.com/reel/X1/' }), true);
  // Les retirées viennent des fiches encore en ligne d'une soirée à venir qui n'est plus dans l'agenda.
  const d = mkdtempSync(path.join(tmpdir(), 'teufy-soiree-'));
  try {
    for (const x of ['nouvel-an-ininterrompu-2026-12-31', 'brodinski-2026-12-12', 'vieille-soiree-2026-11-01']) mkdirSync(path.join(d, x));
    const l = soireesRetirees([{ id: 'brodinski-2026-12-12', nom: 'Brodinski', jour: '2026-12-12' }], new Date('2026-12-09T12:00:00Z'), { dossier: d, dementies: [] });
    assert.deepEqual(l.map((x) => [x.nom.toLowerCase(), x.jour]), [['nouvel an ininterrompu', '2026-12-31']]);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('panel12 2 : un programme du lieu qui nomme l\'artiste à sa date illustre sa soirée ; Nightcore reste refusée', () => {
  const sem = 'https://scontent.cdninstagram.com/v/946193321_semaine_n.jpg?x=1', mois = 'https://scontent.cdninstagram.com/v/938665658_mois_n.jpg?x=1';
  const luSem = { titre: 'WEEK/ 2', dates: ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'], artistes: ['JE-DIS-TECHNO', 'SHAI HULUD', 'OKILEBO', 'DJ RÉVOLTEK', 'DJ K-NET'] };
  const ev = [
    { name: 'L’Antre – Hard Techno / Rave – Je-Dis-Techno', venue: 'L’Antre', start: '2026-12-10T20:00:00.000Z', image: sem },
    { name: 'L’Antre – Progressive Psytrance – SHAÏ HULUD', venue: 'L’Antre', start: '2026-12-11T20:00:00.000Z', image: sem },
    { name: 'DJ RÉVOLTEK – Before Party', venue: "L'Antre", start: '2026-12-12T20:00:00.000Z', image: mois },
    { name: 'DJ K‑NET (after) – Berlin Techno', venue: "L'Antre", start: '2026-12-13T04:00:00.000Z', image: mois },
    { name: 'X-Mas Party by Nightcore', venue: "L'Antre", start: '2026-12-26T20:00:00.000Z', image: mois },
  ];
  const lecture = (e) => (e.image === sem ? luSem : { titre: "L'ANTRE_TECHNO", dates: ['2026-12-12', '2026-12-13', '2026-12-26'], artistes: ['JE-DIS-TECHNO', 'DUB COAST', 'MAGAM'] });
  const r = affichesNonSpecifiques(ev, { posts: new Map(), lecture });
  const de = (n) => r.find((e) => e.name.startsWith(n));
  // Panel tour 14 : l'affiche de la semaine les nomme, mais Je-Dis-Techno (10) et Shaï Hulud (11) l'ont déjà : jamais 3 cartes
  // en 2 jours avec la même affiche-programme. Révoltek et K-NET (nuit du 12) repassent en carte sans affiche (« Envoie-la »).
  assert.equal(de('L’Antre – Hard').affiche_programme, true); assert.equal(de('L’Antre – Progressive').image, sem);
  assert.equal(de('DJ RÉVOLTEK').image, ''); assert.equal(de('DJ RÉVOLTEK').affiche_non_specifique, sem);
  assert.equal(de('DJ K‑NET').image, '');
  assert.equal(de('X-Mas').image, '', 'le programme ne nomme pas Nightcore');
  assert.equal(de('X-Mas').affiche_non_specifique, mois);
  // Artiste nommé mais autre date, ou seulement le lieu nommé : non.
  assert.equal(programmeNommeLaSoiree({ name: 'DJ RÉVOLTEK', venue: "L'Antre", start: '2026-12-19T20:00:00.000Z' }, luSem), false);
  assert.equal(programmeNommeLaSoiree({ name: 'Soirée à L\'Antre', venue: "L'Antre", start: '2026-12-12T20:00:00.000Z' }, { dates: ['2026-12-12'], artistes: ["L'ANTRE", 'DJ'] }), false);
});

test('panel12 2 bis : netteté 480 px pour les cartes ; vrais refus « ne correspond pas » corrigés sans faux positifs', () => {
  assert.equal(NETTETE_MIN, 480);
  // Année devinée (« 2027 » du titre) et affiche du Nouvel An : même titre, c'est bien l'affiche.
  assert.equal(jugerAffiche({ name: 'CARIBBEAN ROYAL 2027', start: '2026-12-31T22:00:00Z', venue: 'Boka Club' }, { titre: 'CARIBBEAN ROYAL 2027', dates: ['2027-12-31'], artistes: ['ZICIANO'] }), true);
  assert.equal(jugerAffiche({ name: 'AFTER NYE 2027 – Hard Techno at Kosma Club', start: '2027-01-01T05:00:00Z', venue: 'KOSMA CLUB' }, { titre: 'JE DIS TECHNO NOUVEL AN AFTER PARTY', dates: ['2026-01-12'], artistes: ['INSOLENTE'] }), true);
  // Titre court (« RIM'K ») lu en entier.
  assert.equal(jugerAffiche({ name: "Rim'K", start: '2026-12-20T20:00:00Z', venue: 'Le Dôme' }, { titre: "RIM'K", dates: [], artistes: ['MOHA LE VAGABOND'] }), true);
  // Restent refusées : période d'une fête de ville, titre = nom du lieu, autre soirée à une autre date.
  assert.equal(jugerAffiche({ name: 'Électro Party DJ de Noël', start: '2026-12-19T20:00:00Z', venue: 'Fréjus' }, { titre: 'FRÉJUS VIVE NOËL', dates: ['2026-12-05', '2027-01-02'], artistes: [] }), false);
  assert.equal(jugerAffiche({ name: 'Zona De Perreo • Frigo 16 Nice', start: '2026-12-20T20:00:00Z', venue: 'Frigo 16' }, { titre: 'FRIGO 16', dates: [], artistes: ['63OG', 'ACID PAULI'] }), false);
  assert.equal(jugerAffiche({ name: 'Caribbean Mood', start: '2026-11-14T20:00:00Z' }, { titre: 'CARIBBEAN MOOD', dates: ['2026-11-20'] }), false);
});

test('panel12 3 : la vraie photo du Dix-Huit (enseigne en capitales) est validée à l\'œil, pas prise pour une affiche', () => {
  const f = 'site/lieux/ledixhuit_nice-couv.jpg';
  if (!empreintePhoto(f)) return; // ffmpeg ou fichier absent : rien à vérifier ici
  // Panel tour 13 : photo d'équipe posée, plus validée (elle ne montre pas la salle) ; une liste vide ne valide rien.
  assert.equal(photoLieuValidee(f), '');
  assert.equal(photoLieuValidee('site/lieux/ledixhuit_nice-couv.jpg', { liste: [] }), '');
});

test('panel12 5 : un spectacle de drones ou un feu d\'artifice n\'a pas de style musical', () => {
  const e = { name: 'Fête de la Saint-Sylvestre : Drone Show & Nuit du Nouvel An sur la Croisette', tags: ['Musiques de films remixées', 'Électro-Pop'], description: 'Un spectacle électro-pop dans le ciel.' };
  assert.equal(spectacleSansStyle(e), true);
  assert.deepEqual(genresList(e), []);
  assert.deepEqual(stylesVerifies(e).tags, []);
  // Avec un DJ ou un concert dans le titre, les styles restent.
  assert.deepEqual(stylesVerifies({ name: 'Drone Show + DJ set', tags: ['electro'] }).tags, ['electro']);
  assert.equal(spectacleSansStyle({ name: 'Feu d\'artifice puis concert' }), false);
});
