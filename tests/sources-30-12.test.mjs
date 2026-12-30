// Sources ajoutées le 30/12/2026 (directeur : « ajoute ces sources pour les événements ») : Panda Events et l'agenda de l'Office
// de Tourisme Métropolitain Nice Côte d'Azur. Extraits fictifs et réduits, écrits pour le test (aucun contenu des sites recopié) ;
// aucune requête réseau : `lire` sert les pages (une requête inattendue fait échouer le test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  liensPanda, soireePanda, soireesPanda, heuresEcrites, cartesOtNice, carteOtNiceSoir, soireeOtNice, soireesOtNice, SOURCE_OT_NICE, LECTEURS_GRATUITS,
} from '../src/sources.mjs';
import { pasUneSource } from '../src/nouvelles-sources.mjs';

const servir = (pages) => async (u) => { if (!(u in pages)) throw new Error(`requête inattendue : ${u}`); return pages[u]; };
const NOW = Date.parse('2026-12-30T10:00:00Z');
const cfg = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));

// --- Panda Events (fictif) ---------------------------------------------------------------------------------------------------
const champ = (t) => `<div class="jet-listing-dynamic-field__inline-wrap"><h2 class="jet-listing-dynamic-field__content" >${t}</h2></div>`;
const fichePanda = ({ nom = 'NUIT TEST', salle = 'Frigo 16', prix = 'à partir de 12 € + FL*', date = '15 janvier, 2027', pratiques = '📍 Frigo 16, Nice\n🕙 22h00 &#8211; 05h00', texte = 'Une nuit techno et house avec trois DJ fictifs.' } = {}) => `<html><head>
<meta property="og:title" content="${nom} à Nice | Panda Events" />
<meta property="og:image" content="https://www.panda-events.com/wp-content/uploads/2026/12/affiche-test.jpg" />
<meta property="og:image:width" content="1080" />
</head><body><h1 class="elementor-heading-title elementor-size-default">${nom}</h1>${champ(salle)}${champ(prix)}${champ('')}${champ(date)}
<p>INFORMATIONS :</p><p>${texte}</p><p>*frais de location</p><h2>Infos Pratiques</h2>${pratiques.split('\n').map((l) => `<p>${l}</p>`).join('')}
<h2>BILLETTERIE EN LIGNE</h2><a class="elementor-button" href="https://shotgun.live/events/nuit-test-fictive?uhandle=quelquun&#038;utm_campaign=share">Billets</a>
<div>PANDA EVENTS</div></body></html>`;

test('Panda Events : liens des fiches de l\'agenda', () => {
  const agenda = '<div data-url="https://www.panda-events.com/evenement/nuit-test/"></div><a href="https://www.panda-events.com/evenement/nuit-test/">x</a><div data-url="https://www.panda-events.com/evenement/autre-nuit/"></div><a href="https://www.panda-events.com/calendar/action~month/">x</a>';
  assert.deepEqual(liensPanda(agenda), ['https://www.panda-events.com/evenement/nuit-test/', 'https://www.panda-events.com/evenement/autre-nuit/']);
});

test('Panda Events : fiche lue (date, heure de Paris, fin le lendemain, prix, salle, ville, billetterie sans pseudo de suivi)', () => {
  const e = soireePanda(fichePanda(), 'https://www.panda-events.com/evenement/nuit-test/');
  assert.equal(e.source, 'panda-events');
  assert.equal(e.name, 'NUIT TEST');
  assert.equal(e.start, '2027-01-15T21:00:00.000Z'); // 22 h à Paris en hiver
  assert.equal(e.end, '2027-01-16T04:00:00.000Z'); // 5 h le lendemain
  assert.equal(e.price, 12);
  assert.equal(e.venue, 'Frigo 16');
  assert.equal(e.city, 'Nice'); // écrite dans le titre de la page (« … à Nice | Panda Events »)
  assert.equal(e.offres[0].url, 'https://shotgun.live/events/nuit-test-fictive');
  assert.match(e.image, /affiche-test\.jpg$/);
  assert.equal(e.organisateur, 'Panda Events');
});

test('Panda Events : « GRATUIT », « À partir de 20h00 », adresse écrite ; jamais d\'heure devinée', () => {
  const e = soireePanda(fichePanda({ prix: 'GRATUIT', pratiques: '📍 Frigo 16, Le 109 89 route de Turin, 06300 Nice.\n🕗 À partir de 20h00' }), 'u');
  assert.equal(e.price, 0);
  assert.equal(e.start, '2027-01-15T19:00:00.000Z');
  assert.equal(e.end, undefined);
  assert.equal(e.city, 'Nice');
  assert.match(e.address, /06300 Nice$/);
  assert.equal(soireePanda(fichePanda({ pratiques: '📍 Frigo 16, Nice' }), 'u'), null); // pas d'heure écrite
  assert.equal(soireePanda(fichePanda({ nom: 'SPECTACLE TEST', texte: 'Un one-woman-show d\'humour.' }), 'u'), null); // pas une soirée
});

test('heures écrites : formats des infos pratiques', () => {
  assert.deepEqual(heuresEcrites('🕕 20h00 – 04h00'), { h: 20, mi: 0, fh: 4, fmi: 0 });
  assert.deepEqual(heuresEcrites('🕗 20 h 00 > 23 h 00'), { h: 20, mi: 0, fh: 23, fmi: 0 });
  assert.deepEqual(heuresEcrites('Ouverture des portes.\nDe 21h à 2h, place à la house.'), { h: 21, mi: 0, fh: 2, fmi: 0 });
  assert.equal(heuresEcrites('📆 Ven. 29 janvier 2027'), null);
});

test('Panda Events : agenda → fiches à venir seulement, une à la fois', async () => {
  const agenda = '<div data-url="https://www.panda-events.com/evenement/passee/"></div><div data-url="https://www.panda-events.com/evenement/nuit-test/"></div>';
  const pages = { 'https://www.panda-events.com/evenement/passee/': fichePanda({ date: '18 décembre, 2026' }), 'https://www.panda-events.com/evenement/nuit-test/': fichePanda() };
  const evs = await soireesPanda(agenda, 'https://www.panda-events.com/agenda/', { lire: servir(pages), pause: 0, now: NOW });
  assert.deepEqual(evs.map((e) => e.start), ['2027-01-15T21:00:00.000Z']);
});

// --- Office de Tourisme Nice Côte d'Azur (fictif) ----------------------------------------------------------------------------
const OT = 'https://www.explorenicecotedazur.com';
const periode = (j, m, a) => `<span class="iris-card__period__day"   >${j}</span><span class="iris-card__period__shortMonthName"   >${m}</span>${a ? `<span class="iris-card__period__year"   >${a}</span>` : ''}`;
const carte = (slug, nom, ville, etiquettes, dates) => `<li class="wpet-block-list__offer" data-wpet-wrapper="offer"><div class="iris-card" data-layer-wpet-offer-title="${nom}" data-layer-wpet-offer-location="${ville}">
<p class="iris-card__period">${dates}</p><h2><a class="stretched-link" href="${OT}/evenement/${slug}/">${nom}</a></h2>
${etiquettes.map((x) => `<p class="entry-meta"><span class="content"   >${x}</span></p>`).join('')}<div class="iris-card__media"></div></div></li>`;
const liste1 = `<ul>${carte('expo-test', 'Exposition test', 'Nice', ['Exposition', 'Peinture'], `${periode('01', 'janv.', '2026')}${periode('31', 'déc.', '2027')}`)}
${carte('bal-test', 'Bal d&#039;hiver test', 'Nice', ['Bal', 'DJ'], `Le ${periode('31', 'déc.', '2026')}`)}
${carte('recital-test', 'Récital test', 'Nice', ['Concert', 'Musique classique'], `Le ${periode('02', 'janv.', '2027')}`)}</ul>
<a href="${OT}/evenements/agenda-de-tous-les-evenements/page/2/">2</a><a href="${OT}/evenements/agenda-de-tous-les-evenements/page/9/">9</a>`;
const liste2 = `<ul>${carte('concert-test', 'Groupe fictif', 'Cannes', ['Concert', 'Rock'], `Le ${periode('16', 'janv.', '2027')}`)}
${carte('loin-test', 'Concert lointain', 'Nice', ['Concert'], `Le ${periode('20', 'févr.', '2027')}`)}</ul>`;
const ficheOt = ({ nom, lieu, ville, cp, horaires, tarifs }) => `<html><head><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: nom, description: 'Une soirée dansante fictive avec un DJ.', image: ['https://cdn.iris-etourism.io/media/nice/1/test.webp'], startDate: '2026-12-31', location: { '@type': 'Place', name: lieu, address: { '@type': 'PostalAddress', addressLocality: ville, postalCode: cp } } })}</script></head>
<body><h1>${nom}</h1><div>Toutes les dates et horaires</div><div>Tarifs</div><p>Une soirée fictive.</p><h2>Toutes les dates et horaires</h2><p>${horaires}</p><h2>Tarifs</h2>${tarifs.map((t) => `<p>${t}</p>`).join('')}<h2>À télécharger</h2><h2>FAQ</h2><p>Le lieu ouvre à 9h.</p></body></html>`;

test('OT Nice : cartes de la liste (nom, commune, catégories, période) et tri soir / journée', () => {
  const c = cartesOtNice(liste1);
  assert.deepEqual(c.map((x) => x.name), ['Exposition test', 'Bal d’hiver test', 'Récital test']);
  assert.deepEqual(c[0], { url: `${OT}/evenement/expo-test/`, name: 'Exposition test', ville: 'Nice', etiquettes: ['Exposition', 'Peinture'], du: '2026-01-01', au: '2027-12-31' });
  assert.equal(c[1].du, '2026-12-31');
  assert.deepEqual(c.map(carteOtNiceSoir), [false, true, false]); // exposition et musique classique écartées
  assert.equal(carteOtNiceSoir({ name: 'Soirée Nouvel An', etiquettes: [] }), true);
  assert.equal(carteOtNiceSoir({ name: 'Atelier DJ pour enfants', etiquettes: ['Atelier'] }), false);
});

test('OT Nice : fiche (schema.org Event + heure écrite), source citée, « Gratuit » prioritaire, sans heure : écartée', () => {
  const c = cartesOtNice(liste1)[1];
  const e = soireeOtNice(ficheOt({ nom: 'Bal d’hiver test', lieu: 'Salle fictive', ville: 'Nice', cp: '06000', horaires: 'Jeudi 31 décembre 2026, de 21h à 2h.', tarifs: ['Information(s) complémentaire(s) :', 'Vestiaire : 2€', 'Gratuit'] }), c, NOW);
  assert.equal(e.source, 'explorenice');
  assert.equal(e.start, '2026-12-31T20:00:00.000Z');
  assert.equal(e.end, '2027-01-01T01:00:00.000Z');
  assert.equal(e.price, 0);
  assert.equal(e.venue, 'Salle fictive');
  assert.equal(e.city, 'Nice');
  assert.equal(e.address, '06000 Nice');
  assert.equal(e.url, `${OT}/evenement/bal-test/`);
  assert.equal(e.source_site, SOURCE_OT_NICE); // mentions légales : reproduction autorisée en citant la source
  assert.equal(soireeOtNice(ficheOt({ nom: 'Bal', lieu: 'Salle', ville: 'Nice', cp: '06000', horaires: 'Jeudi 31 décembre 2026.', tarifs: [] }), c, NOW), null);
  assert.equal(soireeOtNice(ficheOt({ nom: 'Bal', lieu: 'Église fictive', ville: 'Nice', cp: '06000', horaires: 'Jeudi 31 décembre 2026, à partir de 21h.', tarifs: [] }), c, NOW), null);
  assert.equal(soireeOtNice('<html><body>Toutes les dates et horaires\nJeudi 31 décembre 2026, à 21h.</body></html>', c, NOW), null); // pas de schema.org
});

test('OT Nice : pages lues dans l\'ordre jusqu\'à l\'horizon, fiches du soir dans les 35 jours seulement', async () => {
  const base = `${OT}/evenements/agenda-de-tous-les-evenements/`;
  const pages = {
    [`${base}page/2/`]: liste2,
    [`${OT}/evenement/bal-test/`]: ficheOt({ nom: 'Bal d’hiver test', lieu: 'Salle fictive', ville: 'Nice', cp: '06000', horaires: 'Jeudi 31 décembre 2026, à partir de 22h.', tarifs: ['Gratuit'] }),
    [`${OT}/evenement/concert-test/`]: ficheOt({ nom: 'Groupe fictif', lieu: 'Club fictif', ville: 'Cannes', cp: '06400', horaires: 'Samedi 16 janvier 2027 à 20h30.', tarifs: ['Plein tarif : 18 €'] }),
  };
  // Page 3 non servie : la page 2 finit après l'horizon (20 février), la lecture s'arrête ; le concert lointain n'est pas ouvert.
  const evs = await soireesOtNice(liste1, base, { lire: servir(pages), pause: 0, now: NOW });
  assert.deepEqual(evs.map((e) => [e.name, e.start, e.price]), [['Bal d’hiver test', '2026-12-31T21:00:00.000Z', 0], ['Groupe fictif', '2027-01-16T19:30:00.000Z', 18]]);
});

test('branchement du 30/12 : config.json, lecteurs, sources écartées', () => {
  assert.deepEqual(cfg.sources['panda-events'], ['https://www.panda-events.com/agenda/']);
  assert.deepEqual(cfg.sources.explorenice, [`${OT}/evenements/agenda-de-tous-les-evenements/`]);
  assert.match(cfg.sources._note_30_12, /Crawl-delay 5/);
  for (const s of ['panda-events', 'explorenice']) assert.equal(typeof LECTEURS_GRATUITS[s].soirees, 'function');
  assert.equal(LECTEURS_GRATUITS.explorenice.liens(liste1), 3); // veille quotidienne : sorties listées (page 1 = expositions en cours)
  // Mentions légales qui interdisent la reprise (sortir06, comités de tourisme Woody), agrégateurs de location, anti-robot : jamais candidats.
  for (const u of ['https://www.sortir06.fr/agenda/par-mois/x/', 'https://cotedazurfrance.fr/', 'https://provence-alpes-cotedazur.com/', 'https://native-spaces.com/fr/search/cote-d-azur', 'https://home-booker.com/fr/cote-azur/festivites', 'https://www.tripadvisor.fr/x']) assert.equal(pasUneSource(u), true, u);
  const auto = JSON.parse(readFileSync(new URL('../contenus/sources-auto.json', import.meta.url), 'utf8')).sources;
  assert.equal(auto.filter((s) => /sortir06\.fr/.test(s.url) && s.statut === 'active').length, 0);
  assert.ok(auto.some((s) => /plageprivee\.com\/agenda-soiree/.test(s.url)));
  const orgas = JSON.parse(readFileSync(new URL('../contenus/organisateurs.json', import.meta.url), 'utf8'));
  assert.ok(orgas.comptes.includes('cotedazur_eventss'));
});
