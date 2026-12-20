// 08/12/2026 : retours du panel critique simulé, tour 6 (lot données). Cas réels tirés de evenements-web.json,
// evenements-manuels.json, evenements-france.json et des fichiers contenus/. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests } from '../src/site.mjs';
import { genresList } from '../src/genres.mjs';
import { stylesVerifies, lieuxNormalises, lieuSansAdresse, titreSansLieu, sansPhrasesCreuses, uneSeuleLangue, texteVerifie, filtrerAgenda } from '../src/filtre-agenda.mjs';
import { STYLES } from '../src/site-contenus.mjs';

const lire = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const styles = (e) => pourTests.styleDe(stylesVerifies(e));

test('panel6 1 : Mungo\'s Hi Fi (sound system, drum & bass) n\'est plus sous Techno ni House', () => {
  const e = { name: 'Mungo’s Hi Fi', venue: 'Le 109', city: 'Nice', styles_web: true,
    tags: ['electro', 'techno', 'dub', 'reggae sound system', 'bass music', 'électro rave', 'reggae', 'sound system', 'Drum & Bass', 'dancehall', 'Stepper', 'Acid Techno', 'House'],
    description: 'Mungo’S Hi Fi est une soirée « sound system » qui rend hommage aux racines jamaïcaines, aux raves et à la culture underground. La première partie est assurée par Red Echoes, un collectif local dans la scène Nice. La nuit promet des vibrations profondes, du techno et du dub. Le tarif est de 12,49 € et la soirée démarre à 22 h.' };
  const s = styles(e);
  assert.ok(!s.includes('techno'), s.join());
  assert.ok(!s.includes('house'), s.join());
});

test('panel6 1 : psytrance, RnB soul / funk, afro-latin, kompa et rock ne vont plus dans le mauvais style', () => {
  const shai = { name: 'L’Antre – Progressive Psytrance – SHAÏ HULUD', styles_web: true, tags: ['progressive psytrance'], description: 'Le vendredi 11 décembre, le before de L’Antre accueille SHAÏ HULUD, DJ de la scène électro niçoise, pour un set progressive psytrance hypnotique. Pas de dress code imposé, ambiance intime et voyageuse, parfaite pour les fans de trance et les curieux de la scène locale.' };
  assert.deepEqual(styles(shai), []);
  const tiwayo = { name: 'Tiwayo et Betsy Rose', styles_web: true, tags: ['soul', 'rnb', 'pop', 'blues'], description: "La Ville d'Hyères et Tandem invitent le chanteur soul Tiwayo. Il partage la scène avec l'artiste Betsy Rose pour une soirée aux accents rhythm and blues et pop urbaine. Concert prévu au Théâtre Denis dès 20h30." };
  assert.ok(!styles(tiwayo).includes('rap'));
  const nico = { name: 'Dj Set - Nico Pac', styles_web: true, tags: ['soul', 'funk', 'rnb', 'house'], description: "Le DJ niçois partagera ses meilleures sélections mêlant soul, funk, RnB old school et touches de house entraînantes. Profite du cadre du bar restaurant pour boire un verre et danser de 20h30 à 00h30." };
  // Directeur, 10/12/2026 : texte écrit par la recherche web, pas la fiche : aucun style (avant : « house » tiré de la description).
  assert.deepEqual(styles(nico), []);
  const ben = { name: 'Ben Carter (Neon Experience)', styles_web: true, tags: ['afro house', 'indie dance', 'tech house', 'Latin Tech', 'Afro-Tech'], description: 'Le DJ Ben Carter débarque aux platines du Dix‑Huit pour une soirée afro‑house et indie dance. Le line‑up promet des percussions puissantes, des rythmes afro‑latins et des sons électroniques.' };
  assert.ok(!styles(ben).includes('latino'), styles(ben).join());
  const kompa = { name: 'Kompa Raboday', styles_web: true, tags: ['kompa', 'afro'], description: 'Le 12 décembre, le Boka Club de Toulon accueille la soirée Kompa Raboday. Aux platines, DJ BADBERONE et DJ KWAN te font voyager entre rythmes haïtiens et good vibes. Ouvert à partir de minuit.' };
  assert.deepEqual(styles(kompa), ['afro']);
  const deep = { name: 'Thursday Live Sessions - DIRTY DEEP', styles_web: true, tags: ['Heavy Blues', 'Garage Rock', 'Rock alternatif', 'deep house', 'techno'],
    accroche: 'Concert heavy blues rock survolté et gratuit face à la mer au Grimaldi Forum.',
    description: "Le Grimaldi Forum t’invite à une session live dédiée à la deep‑house et au techno. La soirée, prévue le 17 décembre, se déroule dans un cadre intime, propice à la découverte de talents émergents. Les DJs sélectionnés promettent une ambiance électrisante, mêlant grooves profonds et beats techno." };
  const d = stylesVerifies(deep);
  assert.ok(!d.tags.some((t) => /techno|house/i.test(t)), d.tags.join());
  assert.ok(!/techno|house/i.test(d.description), d.description);
  assert.ok(!genresList(d, 3).some((g) => /techno|house/i.test(g)));
  assert.ok(!styles(deep).includes('techno'));
});

test('panel6 1 : les vrais styles restent bien classés', () => {
  const re = (cle) => STYLES.find((s) => s.cle === cle).re;
  for (const t of ['Hard Techno', 'hard bounce', 'Acid rave', 'Tekno free party', 'hardgroove']) assert.ok(re('techno').test(t), t);
  for (const t of ['RnB party', 'Hip-Hop', 'Rap FR', 'trap & drill', 'musique urbaine']) assert.ok(re('rap').test(t), t);
  for (const t of ['soirée soul et RnB old school', 'pop urbaine', 'attrape-rêves']) assert.ok(!re('rap').test(t), t);
  for (const t of ['Reggaeton', 'Latino', 'salsa bachata']) assert.ok(re('latino').test(t), t);
  for (const t of ['rythmes afro-latins', 'Latin Tech']) assert.ok(!re('latino').test(t), t);
  for (const t of ['Kompa', 'konpa', 'Afrobeats', 'kizomba']) assert.ok(re('afro').test(t), t);
  assert.ok(!re('shatta').test('Kompa'));
  assert.ok(re('shatta').test('Shatta · Bouyon'));
  assert.ok(!re('house').test('la scène électro niçoise'));
  assert.ok(!re('house').test('Garage Rock'));
  assert.ok(re('house').test('UK garage') && re('house').test('Electro House'));
});

test('panel6 2 : Nightcore garde ses trois styles (hard techno, hard groove, hard bounce)', () => {
  const n = lire('evenements-manuels.json').find((e) => /nightcore/i.test(e.name));
  const t = n.tags.map((x) => x.toLowerCase());
  assert.ok(t.includes('hard techno') && t.includes('hardgroove') && t.includes('hard bounce'), t.join());
  const g = genresList(n, 3);
  assert.ok(g.includes('Hard Techno') && g.includes('Hardgroove'), g.join());
  assert.deepEqual(pourTests.styleDe(n), ['techno']);
});

test('panel6 3 : un seul nom de lieu (L\'Antre écrit de 5 façons, Wado X L\'Antre 2 au même endroit)', () => {
  const base = { city: 'Nice', start: '2026-12-12T21:00:00.000Z' };
  const ev = [
    { ...base, name: 'X-Mas Party by Nightcore', venue: 'L’Antre' },
    { ...base, name: 'DJ K-NET', venue: "L'Antre" },
    { ...base, name: 'OKILEBO', venue: 'L’Antre – 22 bis rue Benoît Bunico – 06300 Vieux‑Nice' },
    { ...base, name: 'Je-Dis-Techno', venue: 'L’Antre – 22 bis rue Benoît Bunico' },
    { ...base, name: "Wado X L'Antre 2", venue: "L'Antre Bar Electro Bar à Cocktails" },
    { ...base, name: 'Hard Industrial Techno – BEFORE - L’Antre', venue: 'BEFORE - L’Antre' },
    { ...base, name: 'Ben Carter', venue: 'Le Dix-Huit' },
    { ...base, name: 'Le Mome', venue: 'Le Dix-Huit' },
    { ...base, name: 'Ben Carter (Neon Experience)', venue: "Le Dix-Huit - Adresse d'Expériences" },
    { ...base, name: 'Brodinski', venue: 'Le 109 - Frigo 16' },
    { ...base, name: 'Mungo', venue: 'Le 109' },
    { ...base, name: 'Roller Disco', venue: 'Frigo 16' },
    { ...base, name: 'Kids Party', venue: 'Mama Nice' },
    { ...base, name: 'DJ Set', venue: 'Mama Shelter Nice' },
    { ...base, name: 'Karl Zen K', venue: 'Mama Shelter Nice' },
    { ...base, name: 'Acidpach', venue: 'Le 109, Nice' },
  ];
  const out = lieuxNormalises(ev);
  const antre = out.filter((e) => /antre/i.test(e._lieu_source || e.venue));
  assert.deepEqual([...new Set(antre.map((e) => e.venue))], ["L'Antre"]);
  assert.equal(out[2].address, '22 bis rue Benoît Bunico, 06300 Vieux‑Nice');
  assert.equal(out[8].venue, 'Le Dix-Huit');
  // 09/12/2026 (panel tour 8) : le Frigo 16 est une salle DU 109 (annuaire, champ `dans`) : « Le 109 – Frigo 16 » = Frigo 16.
  assert.equal(out[9].venue, 'Frigo 16');
  assert.equal(out[12].venue, 'Mama Nice');
  assert.equal(out[13].venue, 'Mama Shelter Nice');
  assert.equal(out[15].venue, 'Le 109');
  // Les variantes géocodées gardent le même point sur la carte.
  const geo = lire('contenus/lieux-geo.json');
  const points = Object.entries(geo).filter(([k, v]) => /^l['’]antre( |$|[–|])/.test(k) && !/&|kosma/.test(k) && k.endsWith('|nice') && v.lat).map(([, v]) => `${v.lat},${v.lng}`);
  assert.deepEqual([...new Set(points)], ['43.69683,7.27672']);
});

test('panel6 3 : IPN (Aix) : le nom du club écrit dans le texte remplace l\'adresse, jamais inventé', () => {
  const ipn = { name: 'IPN : New Year’s Eve 2026', venue: '23 Cours Sextius, 13100 Aix‑en‑Provence', city: 'Aix‑en‑Provence', accroche: 'Sept heures de Hip‑Hop et RnB pour fêter le passage à 2027 dans le club IPN.' };
  assert.deepEqual(lieuSansAdresse(ipn), { venue: 'IPN', adresse: '23 Cours Sextius, 13100 Aix‑en‑Provence' });
  const autre = { name: 'Urban Nation', venue: '23 Cours Sextius, 13100 Aix‑en‑Provence', city: 'Aix‑en‑Provence', description: 'Soirée hip-hop.' };
  const [a, b] = lieuxNormalises([ipn, autre]);
  assert.equal(a.venue, 'IPN'); assert.equal(b.venue, 'IPN', 'même adresse : même lieu');
  assert.equal(b.address, '23 Cours Sextius, 13100 Aix‑en‑Provence');
  const seul = { name: 'ICON', venue: '116 Av. de Digne', city: 'Toulon', description: 'Soirée rap.' };
  assert.equal(lieuxNormalises([seul])[0].venue, '116 Av. de Digne', 'sans nom écrit, l\'adresse reste (rien n\'est deviné)');
  const fr = lire('evenements-france.json').evenements.filter((e) => /sextius/i.test(e.venue));
  assert.ok(fr.length && filtrerAgenda(fr).soirees.every((e) => e.venue === 'IPN'));
});

test('panel6 3 : titres bruts « lieu – style – nom » nettoyés', () => {
  assert.equal(titreSansLieu({ name: 'L’Antre – Hard Techno / Rave – Je-Dis-Techno', venue: "L'Antre", city: 'Nice' }), 'Je-Dis-Techno');
  assert.equal(titreSansLieu({ name: 'L’Antre – Progressive Psytrance – SHAÏ HULUD', venue: "L'Antre", city: 'Nice' }), 'SHAÏ HULUD');
  assert.equal(titreSansLieu({ name: 'Hard Industrial Techno – BEFORE - L’Antre', venue: "L'Antre", city: 'Nice' }), 'Hard Industrial Techno – BEFORE');
  assert.equal(titreSansLieu({ name: 'GLASS – Nuit techno à Cannes', venue: 'Glass Club Cannes', city: 'Cannes' }), 'GLASS – Nuit techno à Cannes');
  assert.equal(titreSansLieu({ name: 'Okilebo – AFTER', venue: "L'Antre", city: 'Nice' }), 'Okilebo – AFTER');
  const web = lire('evenements-web.json').evenements.filter((e) => /antre/i.test(e.venue || ''));
  const { soirees } = filtrerAgenda(web, { now: Date.parse('2026-12-01') });
  assert.ok(soirees.length && soirees.every((e) => !/^L['’]Antre\s+[–-]/.test(e.name)), soirees.map((e) => e.name).join(' / '));
});

test('panel6 3 : le Bull-Dog Pub est un pub, pas un club', () => {
  const l = lire('contenus/lieux-manuels.json').lieux.find((x) => /bull-?dog/i.test(x.nom));
  assert.equal(l.type, 'pub');
  assert.ok(!/discoth/i.test(l.description));
});

test('panel6 4 : « enflamment » et « mythique » remplacés par des tournures neutres', () => {
  assert.equal(sansPhrasesCreuses('Blackout Party : DJ SEVEN & DJ BL4KOS enflamment le Boka Club jusqu’à l’aube.'), 'Blackout Party : DJ SEVEN & DJ BL4KOS jouent au Boka Club jusqu’à l’aube.');
  assert.equal(sansPhrasesCreuses('DJ BADBERONE et DJ MIIXTERIO enflamment les platines de house, de minuit à 5 h.'), 'DJ BADBERONE et DJ MIIXTERIO sont aux platines de house, de minuit à 5 h.');
  assert.equal(sansPhrasesCreuses('Les DJs officiels viennent enflammer le club jusqu\'à 5 h.'), 'Les DJs officiels viennent jouer au club jusqu\'à 5 h.');
  assert.equal(sansPhrasesCreuses('Les nuits s\'enflamment au port. Entrée 10 €.'), 'Entrée 10 €.');
  for (const e of lire('evenements-web.json').evenements) for (const t of [e.description, e.accroche]) if (t) assert.ok(!/enflamm/i.test(texteVerifie(t, e)), t);
  // Jazz à Juan (contenus/festivals.json) : texte à changer avec ses traductions (lot contenu) ; ici les fiches des lieux.
  const textes = JSON.stringify(lire('contenus/lieux-nuit.json').lieux.map((l) => l.description));
  assert.ok(!/mythique|enflamm/i.test(textes));
});

test('panel6 4 (20/12/2026) : la recherche web des lieux ne remet plus « mythique » ni « enflamme » dans une description', async () => {
  const { ajouterLieuxWeb } = await import('../src/site.mjs');
  const r = ajouterLieuxWeb([{ nom: 'Jimmy’z', ville: 'Monaco', description: 'Club mythique depuis 50 ans, DJ internationaux.' }],
    [{ nom: 'La Rascasse', ville: 'Monaco', description: 'Établissement culte situé sur le virage mythique de la F1, DJ sets jusqu’à l’aube.' }]);
  assert.equal(r.find((l) => l.nom === 'La Rascasse').description, 'Établissement culte situé sur le virage de la F1, DJ sets jusqu’à l’aube.');
  assert.equal(r.find((l) => /Jimmy/.test(l.nom)).description, 'Club depuis 50 ans, DJ internationaux.');
  assert.ok(!/mythique|enflamm/i.test(JSON.stringify(r)));
});

test('panel6 5 : texte recopié en français et en anglais : seule la partie française reste', () => {
  assert.equal(uneSeuleLangue('Jeudi 17 décembre @ High club - NICE. Thursday December 17th @ High club - NICE. Soirée étudiante, entrée 15 € sur place. Entrance fee 15€ on site.'),
    'Jeudi 17 décembre @ High club - NICE. Soirée étudiante, entrée 15 € sur place.');
  const en = 'Join us for the best party in town. Doors open at 11pm.';
  assert.equal(uneSeuleLangue(en), en, 'un texte seulement en anglais reste (rien à garder en français)');
  const fr = 'Le vendredi 11 décembre, le Boka Club ouvre avec DJ SEVEN. Dress to impress, danse jusqu’à l’aube. Entrée libre.';
  assert.equal(uneSeuleLangue(fr), fr, 'une expression anglaise dans un texte français reste');
});

test('panel6 6 : un parking n\'est jamais listé deux fois autour d\'un lieu', () => {
  for (const [k, v] of Object.entries(lire('contenus/lieux-proches.json'))) {
    const noms = (v?.parkings || []).map((p) => (p.nom || '').trim().toLowerCase()).filter(Boolean);
    assert.equal(new Set(noms).size, noms.length, k);
  }
});
