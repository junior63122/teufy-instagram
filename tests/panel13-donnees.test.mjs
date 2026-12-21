// Panel simulé, tour 13 (09/12/2026), lot données : cas réels relevés par le panel. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filtrerActus, memeSujet, corrigerVilles, sansDatesRelatives, sansRemplissage } from '../src/filtre-agenda.mjs';

const actu = (titre, date, chapo, paragraphes, extra = {}) => ({ titre, date, chapo, paragraphes, type: 'annonce', ...extra });

test('actus : même concert sous deux titres (artiste + lieu + date) gardé une seule fois', () => {
  const l = [
    actu('Christophe Maé en concert au Palais Nikaia à Nice', '2026-12-04T17:42:01Z', 'Le chanteur Christophe Maé se produit au Palais Nikaia le 4 décembre 2026.', ['Le spectacle aura lieu le vendredi 4 décembre à 20 h au Palais Nikaia, situé à Nice.']),
    actu('Christophe Maé sold out le 4 décembre à Palais Nikaïa', '2026-11-24T08:03:01Z', 'Christophe Maé se produit le 4 décembre à Palais Nikaïa à Nice, déjà complet.', ['Le 4 décembre 2026, le concert se tiendra à Palais Nikaïa, un lieu de Nice.', 'Les billets sont sur la billetterie officielle du Palais Nikaïa.']),
    actu('Billetterie ouverte pour VITAA & SLIMANE : tout ce qu\'il faut savoir', '2026-11-27T11:35:54Z', 'Le Palais Nikaïa ouvre la billetterie pour les concerts de VITAA et SLIMANE les 16 et 17 juin 2028.', ['Le Palais Nikaïa annonce la mise en vente des billets.']),
    actu('Versus Tour II : VITAA & SLIMANE reviennent au Palais Nikaïa en juin 2028', '2026-11-25T17:10:43Z', 'Le duo VITAA & SLIMANE annonce deux concerts les 16 et 17 juin 2028 au Palais Nikaïa.', ['Le projet VERSUS TOUR II réunit VITAA et SLIMANE au Palais Nikaïa, à Nice, avec des billets de 39 à 129 euros.']),
    actu('La Dinette organise la soirée Santa à la Playa ce soir', '2026-12-05T06:54:31Z', 'La Dinette annonce la soirée Santa à la Playa à Playa Chica.', ['La soirée Santa à la Playa se tiendra à Playa Chica, Mandelieu.']),
    actu('La Dinette : Santa à la Playa le 5 décembre', '2026-11-24T17:57:31Z', 'La Dinette à Mandelieu organise une soirée de Noël sur la plage le 5 décembre.', ['La Dinette, à Playa Chica, annonce Santa à la Playa de 19 h à 2 h.']),
    // Même festival, artistes différents : deux actus distinctes.
    actu('Les Plages Électroniques 2027 : HUGEL premier nom confirmé en clôture', '2026-11-09T10:00:00Z', 'Les Plages Électroniques annoncent HUGEL.', ['HUGEL fermera la Main Stage du festival à Cannes.']),
    actu('Les Plages Électroniques 2027 officialisent la venue de NOVAH à Cannes', '2026-11-10T10:00:00Z', 'Après HUGEL, NOVAH est annoncée.', ['Après avoir annoncé HUGEL, les Plages Électroniques confirment NOVAH à Cannes.']),
    actu('Plages Électroniques 2027 : SOLOMUN sur Main Stage le 7 août', '2026-11-20T10:00:00Z', 'SOLOMUN rejoint les Plages Électroniques.', ['SOLOMUN jouera sur la Main Stage à Cannes.']),
  ];
  const r = filtrerActus(l);
  const titres = r.actus.map((a) => a.titre);
  assert.equal(titres.filter((t) => /Maé/.test(t)).length, 1);
  assert.equal(titres.filter((t) => /VITAA/.test(t)).length, 1);
  assert.equal(titres.filter((t) => /Santa/.test(t)).length, 1);
  assert.equal(titres.filter((t) => /Plages/.test(t)).length, 3);
  assert.equal(memeSujet(l[6], l[7], new Set(['plages', 'electroniques'])), false);
});

test('actus : phrases « mesures sanitaires » et « aucune information supplémentaire » retirées', () => {
  const t = 'Le concert commence à 20 h. Les organisateurs n\'ont pas encore annoncé de détails sur la durée de la soirée ni sur les mesures sanitaires en vigueur. Aucune information supplémentaire n’a été communiquée à ce jour. Billets sur le site officiel.';
  assert.equal(sansRemplissage(t), 'Le concert commence à 20 h. Billets sur le site officiel.');
  const r = filtrerActus([actu('Latino Party au Bulldog Pompei Pub le 3 décembre 2026', '2026-12-03T07:31:06Z', 'Soirée latino au Bulldog.', ['Avec le DJ Kenzo aux platines.', 'Il n\'y a pas encore d\'information sur les restrictions d\'âge ou les mesures sanitaires.'])]);
  assert.doesNotMatch(JSON.stringify(r.actus), /sanitaire/);
});

test('actus : noms de villes déformés corrigés (Mandelié), les gentilés restent', () => {
  assert.equal(corrigerVilles('les habitants de Mandelié à la soirée'), 'les habitants de Mandelieu à la soirée');
  assert.equal(corrigerVilles('Les Antibois et les Cannois à Fréjus'), 'Les Antibois et les Cannois à Fréjus');
  const r = filtrerActus([actu('Soirée Santa à la Playa', '2026-12-05T06:54:31Z', 'À Mandelié.', ['Une soirée de Noël à Playa Chica, Mandelié.'], { ville: 'Mandelié' })]);
  assert.equal(r.actus[0].ville, 'Mandelieu'); assert.doesNotMatch(JSON.stringify(r.actus[0]), /Mandelié/);
});

test('actus : « ce soir », « ce samedi », « demain » remplacés par la vraie date (heure de Paris)', () => {
  assert.equal(sansDatesRelatives('La Dinette organise la soirée Santa à la Playa ce soir', '2026-12-05T06:54:31+0000'), 'La Dinette organise la soirée Santa à la Playa le 5 décembre');
  assert.equal(sansDatesRelatives('Bringue Party revient à Concorde Atlantique ce samedi', '2026-12-03T18:56:29+0000'), 'Bringue Party revient à Concorde Atlantique le samedi 5 décembre');
  assert.equal(sansDatesRelatives('Ce mardi 10 novembre, pas de train', '2026-11-08T16:58:21Z'), 'Le mardi 10 novembre, pas de train');
  assert.equal(sansDatesRelatives('pour sortir ce mardi soir.', '2026-11-09T18:00:00Z'), 'pour sortir le mardi 10 novembre au soir.');
  assert.equal(sansDatesRelatives('Rendez-vous demain soir', '2026-11-30T23:30:00Z'), 'Rendez-vous le 2 décembre au soir'); // 1er décembre à Paris
  assert.equal(sansDatesRelatives('des années 90 à aujourd\'hui', '2026-11-26T10:00:00Z'), 'des années 90 à aujourd\'hui');
});

test('actus : hors nuit et hors zone écartées (SNCF, Nîmes, Cinema for Space), les actus pratiques de nuit restent', () => {
  const l = [
    actu('SNCF : les billets de train pour l\'hiver et le printemps 2027 sont en vente', '2026-11-11T08:00:00+01:00', 'La SNCF ouvre ses réservations.', ['Les billets TGV INOUI deviennent réservables.'], { type: 'actu', ville: 'Côte d\'Azur' }),
    actu('Aucun train entre Nice, Monaco et l\'Italie pendant 48 heures : les infos', '2026-11-09T19:00:00+01:00', 'Trafic coupé.', ['Les fêtards devront revoir leurs plans pour rentrer tard dans la nuit.'], { type: 'actu', ville: 'Côte d\'Azur' }),
    actu('Festival de Nîmes 2027 : Ninho, Fontaines D.C. et Slash confirmés aux Arènes', '2026-11-10T09:30:00+01:00', 'Concerts aux Arènes.', ['Le festival annonce ses concerts.'], { ville: 'France' }),
    actu('Cinema for Space à Cannes : Thomas Pesquet et Mathieu Kassovitz en ouverture', '2026-11-08T10:00:00+01:00', 'Un festival de films sur l\'espace.', ['Projection en ouverture au Palais.'], { ville: 'Cannes' }),
    actu('Brodinski en date club à Nice : le producteur attendu au Frigo 16', '2026-11-09T10:00:00+01:00', 'Brodinski au Frigo 16.', ['Le DJ sera en mix au club.'], { ville: 'Nice' }),
  ];
  const r = filtrerActus(l);
  assert.deepEqual(r.actus.map((a) => a.titre.split(' ')[0]), ['Aucun', 'Brodinski']);
});

// --- Données et règles des soirées (tour 13) ------------------------------------------------------------------------------
import { readFileSync } from 'node:fs';
import { lienGenerique, liensPropres, stylesVerifies, titrePropre } from '../src/filtre-agenda.mjs';
import { affichesNonSpecifiques, programmeNommeLaSoiree, sourceOfficielle, cleImage } from '../src/qualite-soirees.mjs';
import { jugerAffiche, imageDeLaSource, nomDepuisId, lienBilletDe } from '../src/site.mjs';
import { photoLieuRefusee, photoLieuValidee, empreintePhoto, ecartEmpreintes } from '../src/photos-lieux.mjs';
import { siteOfficiel, robotsAutorise, ogImage } from '../outils/images-festivals.mjs';
import { genresList } from '../src/genres.mjs';
import { createHash } from 'node:crypto';

import { avecWebFige } from './soirees-figees.mjs';
const WEB = avecWebFige(JSON.parse(readFileSync(new URL('../evenements-web.json', import.meta.url), 'utf8')).evenements);
const paris = (iso) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

test('Fréjus : années 80 et Électro Party à 19 h (heure de Paris) comme sur l\'affiche officielle, affiche entière, page officielle', () => {
  for (const nom of ['Soirée Années 80 : Fréjus remonte le temps !', 'Électro Party DJ de Noël']) {
    const e = WEB.find((x) => x.name === nom);
    assert.ok(e, nom);
    assert.equal(paris(e.start), '19:00', `${nom} : ${e.start}`);
    assert.match(e.url, /^https:\/\/www\.esterel-cotedazur\.com\/fiches\//);
    assert.match(e.image, /-710x1000\.png$/, 'affiche entière, pas le bandeau 1600x741');
    assert.doesNotMatch(e.description, /18h00/);
    assert.equal(imageDeLaSource(e), true, 'image de la page officielle : acceptée sans IA');
  }
});

test('billetterie : une page de recherche ou de liste n\'est jamais la billetterie d\'une soirée', () => {
  for (const u of ['https://recherche.weezevent.com/', 'https://recherche.weezevent.com/?q=frenchy', 'https://www.weezevent.com/', 'https://shotgun.live/fr/cities/nice', 'https://www.infoconcert.com/artiste/rfm-party-80-33307/concerts.html', 'https://www.infoconcert.com/ville/nice-1234/concerts.html', 'https://www.example-billetterie.fr/search?q=nouvel+an', 'https://billets.example.fr/recherche/nice'])
    assert.equal(lienGenerique(u), true, u);
  for (const u of ['https://www.weezevent.com/le-nouvel-an-des-frenchy', 'https://shotgun.live/events/zona-de-perreo-frigo-16-nice', 'https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085'])
    assert.equal(lienGenerique(u), false, u);
  const frenchy = WEB.find((x) => /nouvel an des Frenchy/i.test(x.name));
  const p = liensPropres(frenchy, new Set());
  // Panel tour 14 : la page Weezevent de la soirée a été relevée sur la fiche de l'office de tourisme : elle remplace la
  // page de recherche (qui reste refusée).
  assert.match(p.url, /^https:\/\/my\.weezevent\.com\/le-nouvel-an-des-frenchy/, 'Frenchy : page de la soirée, jamais la recherche Weezevent');
  // 20/12/2026 : la collecte du jour a ajouté la page Weezevent de la soirée en offre ; avec elle, c'est elle qui remplace la page
  // de recherche (jamais la recherche) ; sans offre exacte, aucun lien (vérification d'origine inchangée).
  assert.equal(liensPropres({ ...frenchy, url: 'https://recherche.weezevent.com/', lien_verifie: '', offres: [] }, new Set()).url, '');
  assert.equal(liensPropres({ ...frenchy, url: 'https://recherche.weezevent.com/', lien_verifie: '', offres: [{ url: 'https://recherche.weezevent.com/?q=frenchy' }] }, new Set()).url, '');
  assert.match(liensPropres({ ...frenchy, url: 'https://recherche.weezevent.com/', lien_verifie: '', offres: [{ url: 'https://my.weezevent.com/le-nouvel-an-des-frenchy-a-lallianz-riviera-nice' }] }, new Set()).url, /^https:\/\/my\.weezevent\.com\/le-nouvel-an-des-frenchy/);
});

test('billetterie : Infoconcert est un agenda, le bouton dit « Infos » (pas « Billets »)', () => {
  const s = { nom: 'Showcase #5', prix: 10, url: 'https://www.infoconcert.com/concerts/concert-harfaang-luzula-code-150-venin-carmin-cannes-1972419', offres: [] };
  assert.equal(lienBilletDe(s), '');
  assert.equal(lienBilletDe({ ...s, offres: [{ url: 'https://www.ticketmaster.fr/fr/manifestation/x-billet/idmanif/1' }] }), 'https://www.ticketmaster.fr/fr/manifestation/x-billet/idmanif/1');
});

test('affiches : le programme de décembre de L\'Antre, relu à la main, illustre X-Mas Party, Mansory Muzik et Dïdjøk à leur date', () => {
  const img = 'https://scontent.cdninstagram.com/v/t51.82787-15/938665658_17941288554407529_6915036546820684335_n.jpg?x=1';
  assert.equal(cleImage(img), '938665658_17941288554407529_6915036546820684335_n.jpg');
  const ev = (name, start) => ({ name, start, venue: 'L’Antre', city: 'Nice', image: img });
  const l = [ev('X-Mas Party by Nightcore', '2026-12-26T20:00:00.000Z'), ev('MANSORY MUZIK', '2026-12-27T04:00:00.000Z'), ev('DÏDJØK', '2026-12-19T04:00:00.000Z'), ev('Soirée inconnue', '2026-12-26T20:00:00.000Z')];
  const r = affichesNonSpecifiques(l, { posts: new Map(), lecture: () => null });
  // Panel tour 14 : une affiche-programme par nuit : Mansory Muzik (nuit du 26, comme Nightcore) repasse sans affiche.
  assert.deepEqual(r.map((e) => !!e.affiche_programme), [true, false, true, false]);
  assert.equal(r[1].image, '');
  assert.equal(r[3].image, '', 'une soirée que le programme ne nomme pas reste sans affiche');
  // Nommée, mais pas à cette date : refusée.
  assert.equal(programmeNommeLaSoiree(ev('MANSORY MUZIK', '2026-12-19T04:00:00.000Z'), { programme: [{ date: '2026-12-27', artistes: ['MANSORY MUZIK'] }] }), false);
});

test('affiches : titre générique (« Réveillon du Nouvel An ») et affiche du lieu à la bonne date gardée ; Zona De Perreo a son affiche officielle', () => {
  const magnolia = { name: 'Réveillon du Nouvel An', venue: 'Magnolia Café, Nice', city: 'Nice', start: '2026-12-31T17:00:00.000Z' };
  assert.equal(jugerAffiche(magnolia, { titre: 'GOLDEN NIGHTS', dates: ['2026-12-31'], artistes: [], lieu: 'MAGNOLIA CAFE' }), true);
  assert.equal(jugerAffiche(magnolia, { titre: 'GOLDEN NIGHTS', dates: ['2026-12-30'], artistes: [], lieu: 'MAGNOLIA CAFE' }), false);
  assert.equal(jugerAffiche({ ...magnolia, name: 'Soirée Kizomba' }, { titre: 'GOLDEN NIGHTS', dates: ['2026-12-31'], artistes: [], lieu: 'MAGNOLIA CAFE' }), false);
  // 20/12/2026 : une autre date de Zona De Perreo (Gare Croisette, 15/01, affiche Shotgun) est arrivée ; la vérification vise la
  // soirée du Frigo 16 (19/12, passée : copie figée), dont l'affiche officielle vient de la page de Panda Events.
  const zona = WEB.find((x) => x.name === 'Zona De Perreo • Frigo 16 Nice');
  assert.match(zona.image, /panda-events\.com\/wp-content\/uploads\//);
  assert.equal(imageDeLaSource(zona), true);
  assert.equal(imageDeLaSource({ ...zona, sources_sites: ['shotgun.live'] }), false, 'image d\'un site qui n\'est pas une source de la soirée : jamais acceptée sans lecture');
});

test('photo de lieu : la photo d\'équipe posée devant l\'enseigne du Dix-Huit n\'est plus une photo du lieu', () => {
  // 21/12/2026 : le robot des lieux a retiré la photo d'équipe (29f633d9fd2) puis relevé à sa place la dernière publication du
  // compte (visuel « Joyeuses fêtes, 2 places offertes », ni validé ni refusé : jamais montré). Le fichier du site change avec les
  // relevés ; la vérification porte sur la photo elle-même, gardée en réduction dans tests/fixtures-reelles (même empreinte à 4 bits près).
  const f = 'tests/fixtures-reelles/photo-equipe-dixhuit.jpg';
  if (!empreintePhoto(f)) return; // ffmpeg absent
  assert.equal(photoLieuValidee(f), '');
  assert.match(photoLieuRefusee(f), /équipe/);
  // Quel que soit le fichier relevé aujourd'hui sous ce nom, il n'est montré que s'il a été validé à l'œil, et jamais s'il est la photo d'équipe.
  for (const n of ['', '2', '3']) {
    const g = `site/lieux/ledixhuit_nice-couv${n}.jpg`;
    const e = empreintePhoto(g);
    if (!e) continue;
    if (ecartEmpreintes(e, empreintePhoto(f)) <= 8) { assert.match(photoLieuRefusee(g), /équipe/); assert.equal(photoLieuValidee(g), ''); }
  }
});

test('source officielle des soirées gratuites (ville, office de tourisme) préparée pour la fiche', () => {
  const e = WEB.find((x) => x.name === 'Soirée Années 80 : Fréjus remonte le temps !');
  assert.deepEqual(sourceOfficielle(e), { nom: 'Ville de Fréjus / Estérel Côte d\'Azur', url: 'https://www.esterel-cotedazur.com/fiches/soiree-annees-80/' });
  const st = WEB.find((x) => /Grande Nuit de la Saint-Sylvestre/.test(x.name));
  // Panel tour 19 : la fiche officielle de l'Office de Tourisme est maintenant connue (avant : accueil du site seulement, nom sans lien).
  assert.deepEqual(sourceOfficielle(st), { nom: 'Ville de Saint-Tropez / Saint-Tropez Tourisme', url: 'https://www.sainttropeztourisme.com/fr/fiche/feu-d-artifice-du-31-decembre-7137640' });
  assert.deepEqual(sourceOfficielle({ ...st, url: 'https://www.ville-sainttropez.fr/', lien_verifie: 'https://www.ville-sainttropez.fr/' }), { nom: 'Ville de Saint-Tropez / Saint-Tropez Tourisme', url: '' }, 'accueil du site seulement : nom sans lien');
  assert.equal(sourceOfficielle({ source_site: 'shotgun.live', url: 'https://shotgun.live/events/x' }), null);
});

test('styles : pas de « Club » pour un feu d\'artifice sur le port, pas de hip-hop ni de pop que le texte ne dit pas', () => {
  const st = stylesVerifies({ name: 'La Grande Nuit de la Saint-Sylvestre sur le Port de Saint-Tropez', tags: ['Open format', 'Pop', 'Club hits'],
    description: "Pour le passage à la nouvelle année, rendez-vous sur le port de Saint-Tropez, au môle Jean-Réveille : feu d'artifice au-dessus de la mer, à partir de 19h30. L'accès est libre et gratuit.",
    accroche: "Feu d'artifice de la Saint-Sylvestre sur le port de Saint-Tropez, gratuit, dès 19h30." });
  assert.ok(!genresList(st).includes('Club') && !genresList(st).includes('Pop'), genresList(st).join(','));
  // Copie figée de la fiche (11/12/2026 : la soirée est sortie de l'agenda, le test ne dépend plus des données du jour).
  const gare = stylesVerifies({ name: 'Gare Croisette – Week of Parties', tags: ['hip‑hop', 'pop', 'drag‑DJ set', 'karaoké'],
    description: 'Du jeudi 10 au dimanche 13 décembre, la Gare Maritime de Cannes se transforme en un véritable parc d’attractions nocturne. Après‑work Picon dès 18 h le jeudi, un tournoi de beer‑pong, puis karaoké à 22 h. Vendredi, soirée spéciale Madonna avec drag‑DJ set jusqu’à 2 h du matin. Samedi, le Festival des Créateurs débute à 11 h, suivi d’un set "California Love" de tweltyprod de 22 h à 4 h. Dimanche, le programme créateurs se poursuit jusqu’à 20 h. Entrée libre, aucune réservation nécessaire, dress‑code libre, et l’ambiance est résolument jeune et festive.',
    accroche: 'Une semaine de folie à la Gare Maritime : afterwork, karaoké, drag‑DJ set et festival créateurs, tout gratuit à Cannes !' });
  assert.ok(!genresList(gare).some((g) => /Hip Hop|Pop|Rap/.test(g)), genresList(gare).join(','));
  // Styles écrits dans le texte : gardés.
  const ok = stylesVerifies({ name: 'Urban Night', tags: ['hip-hop', 'pop'], description: 'Une soirée hip-hop et pop au club, avec les tubes rap du moment et les hits pop des années 2010, de 23 h à 5 h, au cœur de Nice, avec deux DJ résidents aux platines toute la nuit.' });
  assert.deepEqual(ok.tags, ['hip-hop', 'pop']);
});

test('noms des pages retirées : l\'apostrophe perdue dans l\'adresse revient (« Nice’s »)', () => {
  assert.equal(nomDepuisId('new-year-s-eve-bar-crawl-party-nice-2026-12-31'), 'New year’s eve bar crawl party Nice');
  assert.match(nomDepuisId('riviera-bar-crawl-nice-s-1-social-club-for-global-travelers-2026-12-11'), /Nice’s 1/);
  const r = JSON.parse(readFileSync(new URL('../contenus/fiches-retirees.json', import.meta.url), 'utf8'));
  assert.match(r['riviera-bar-crawl-nice-s-1-social-club-for-global-travelers-2026-12-11'].nom, /Nice’s #1/);
});

test('titres : « en concert » retiré à la fin du titre ; titres génériques traduits à la main dans les 5 langues', () => {
  assert.equal(titrePropre({ name: 'PONY PONY RUN RUN / ALASTAIR LANE en concert' }), 'PONY PONY RUN RUN / ALASTAIR LANE');
  assert.equal(titrePropre({ name: 'Alastair Lane en concert' }), 'Alastair Lane');
  assert.equal(titrePropre({ name: 'En concert' }), 'En concert');
  const tr = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
  const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
  for (const fr of ['Réveillon du Nouvel An', 'Nouvel An 2027', 'Soirée du Nouvel An', 'Grande soirée du Nouvel An 2027', 'Soirée de Noël'])
    for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.ok(tr[`${l}|${h(fr)}`], `${l} : ${fr}`);
});

test('festivals : image officielle seulement (og:image du site du festival, robots.txt respecté)', () => {
  assert.equal(siteOfficiel('https://www.nicejazzfest.fr/'), true);
  for (const u of ['https://shotgun.live/fr/venues/la-mescla-festival', 'https://linktr.ee/espritfestival', 'https://www.montecarlosbm.com/']) assert.equal(siteOfficiel(u), false, u);
  assert.equal(robotsAutorise('User-agent: *\nDisallow: /', '/'), false);
  assert.equal(robotsAutorise('User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php', '/'), true);
  assert.equal(robotsAutorise('User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow: /prive/', '/'), true);
  assert.equal(robotsAutorise('', '/'), true);
  assert.equal(ogImage('<meta property="og:image" content="/img/partage.jpg">', 'https://www.festival.fr/'), 'https://www.festival.fr/img/partage.jpg');
  assert.equal(ogImage('<title>x</title>', 'https://www.festival.fr/'), '');
  const f = JSON.parse(readFileSync(new URL('../contenus/festivals.json', import.meta.url), 'utf8')).festivals;
  for (const x of f.filter((y) => y.image)) { assert.equal(siteOfficiel(x.image_source), true, x.nom); assert.match(x.image, /^https:\/\//); }
});
