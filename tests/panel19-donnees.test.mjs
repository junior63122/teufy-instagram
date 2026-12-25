// Panel simulé, tour 19 (09/12/2026), lot données : cas réels relevés par le panel. Aucun appel réseau, aucune IA.
import { avecWebFige } from './soirees-figees.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractEvents, coupePropre, nomOrganisateurSource, artistesSource } from '../src/extract.mjs';
import { texteVerifie, URGENCE, sansConditionsVente, sansFinCoupee, filtrerAgenda } from '../src/filtre-agenda.mjs';
import { organisateurPublic } from '../src/organisateur-texte.mjs';
import { imagePartageInterdite, estAfterSoiree, nettoyerSoirees } from '../src/qualite-soirees.mjs';
import { precisionMinuit, zipStocke, dateDos, dateFichierDepot } from '../src/site.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// Description Xceed du réveillon du Twiga, telle que la billetterie la publie (JSON-LD de la page de l'événement).
const DESC_TWIGA = "31 décembre 2026 – À partir de 1h00  Célébrez le réveillon du Nouvel An au Twiga Monte Carlo avec un DJ set exceptionnel de Francis Key. - Politique d’admission stricte. - L’accès est réservé aux personnes âgées de 18 ans et plus. - Les billets d’entrée sont disponibles en quantité limitée et leur tarif est susceptible d’augmenter. - Les billets ne sont ni remboursables ni modifiables. Une tenue chic et élégante est exigée. Les clients sont invités à adopter une tenue raffinée et soignée. Les vêtements de sport, les jeans déchirés et les casquettes ne sont pas autorisés.  Notre équipe s’engage à préserver l’atmosphère, l’élégance et le style de l’établissement. Par conséquent, l’accès est soumis au respect des conditions mentionnées ci-dessus.  Si la tenue vestimentaire est jugée inappropriée, l’accès pourra être refusé et toute somme versée sera intégralement remboursée.";
const PAGE_XCEED = `<html><head><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: "NEW YEAR'S EVE 2026", url: 'https://xceed.me/fr/monaco/event/new-years-eve-2026-4/253955', startDate: '2026-12-31T01:00:00+01:00', endDate: '2027-01-01T05:00:00+01:00',
  performer: [{ '@type': 'MusicGroup', name: 'Francis Key' }], description: DESC_TWIGA, organizer: { '@type': 'Organization', name: 'Twiga Monte Carlo' },
  location: { '@type': 'NightClub', name: 'Twiga Monte Carlo', address: { '@type': 'PostalAddress', streetAddress: '10 Avenue Princesse Grace', addressLocality: 'Monaco' } }, offers: [{ '@type': 'Offer', price: 100, priceCurrency: 'EUR' }] })}</script></head></html>`;

test('Twiga (Xceed) : organisateur et artiste donnés par la billetterie, description coupée sur une fin de phrase', () => {
  const [e] = extractEvents(PAGE_XCEED, { source: 'xceed', baseUrl: 'https://xceed.me/' });
  assert.equal(e.organisateur, 'Twiga Monte Carlo');
  assert.deepEqual(e.artistes, ['Francis Key']);
  assert.ok(e.description.length <= 600);
  assert.match(e.description, /[.!?]$/, 'jamais coupé en plein mot (« Notre équipe s’engage à »)');
  assert.doesNotMatch(e.description, /s’engage à$/);
});

test('organisateur de la source : jamais une billetterie ni un intitulé générique', () => {
  for (const x of ['XCEED', 'Shotgun', { name: 'Eventbrite' }, 'Organizer', '', { name: '' }, 'Live Nation']) assert.equal(nomOrganisateurSource(x), '', JSON.stringify(x));
  assert.equal(nomOrganisateurSource({ '@type': 'Organization', name: 'Panda Events' }), 'Panda Events');
  assert.deepEqual(artistesSource([{ '@type': 'Place', name: 'Le 109' }, { '@type': 'Person', name: 'Disiz' }, 'Disiz'], 'Disiz - Tournée'), ['Disiz']);
  assert.deepEqual(artistesSource([{ '@type': 'PerformingGroup', name: 'Le Môme & Adame' }], 'LE MOME & ADAME'), [], 'jamais le titre de la soirée');
});

test('coupe propre : fin de phrase, sinon un mot entier suivi de « … »', () => {
  assert.equal(coupePropre('Court.', 600), 'Court.');
  const long = `${'Une phrase entière de la soirée. '.repeat(30)}Notre équipe s’engage à préserver`;
  const c = coupePropre(long, 600);
  assert.ok(c.length <= 600 && c.endsWith('.'));
  const sansPoint = 'mot '.repeat(200);
  assert.match(coupePropre(sansPoint, 100), /^(mot )*mot…$/);
});

test('Twiga : fausse rareté, conditions de vente et fin coupée retirées, dress code et âge gardés', () => {
  const coupe = `${DESC_TWIGA.slice(0, 597)}`; // relevé coupé à 600 caractères par l'ancienne collecte
  for (const d of [DESC_TWIGA, coupe]) {
    const t = texteVerifie(d, { price: 100 });
    assert.doesNotMatch(t, /quantit[ée] limit|susceptible|rembours|modifiable|Politique d|s’engage|refusé/i, t);
    assert.doesNotMatch(t, /(^|\s)- /, 'plus de puces « - »');
    assert.match(t, /Francis Key\./);
    assert.match(t, /18 ans et plus/);
    assert.match(t, /tenue chic et élégante est exigée/);
    assert.match(t, /[.!?]$/);
  }
});

test('fausse rareté : règle générale (français et anglais), jamais une phrase normale', () => {
  for (const p of ['Billets disponibles en quantité limitée.', 'Le tarif est susceptible d’augmenter.', "Les prix vont augmenter.", 'Dans la limite des places disponibles.', 'Limited tickets available.', 'Prices may increase closer to the date.', 'Offre valable while stocks last.']) assert.ok(URGENCE.test(p), p);
  for (const p of ['La soirée commence à 23h.', 'Une tenue correcte est exigée.', 'Le DJ fait monter la température.', 'Entrée gratuite avant minuit.']) assert.ok(!URGENCE.test(p), p);
  assert.equal(sansConditionsVente('Super soirée house. - Les billets ne sont ni remboursables ni modifiables. Dress code chic.'), 'Super soirée house. Dress code chic.');
  assert.equal(sansFinCoupee('Soirée house au port. On danse jusqu’au matin'), 'Soirée house au port. On danse jusqu’au matin', 'phrase complète sans point : gardée');
  assert.equal(sansFinCoupee('Soirée house au port. Notre équipe s’engage à'), 'Soirée house au port.');
});

test('Twiga : la fiche filtrée par l’agenda garde la soirée, son organisateur et un texte propre', () => {
  const [e] = extractEvents(PAGE_XCEED, { source: 'xceed', baseUrl: 'https://xceed.me/' });
  const { soirees } = filtrerAgenda([{ ...e, start: '2027-01-01T00:00:00.000Z', city: 'Monaco' }], { lieux: [], morts: new Set() });
  assert.equal(soirees.length, 1);
  assert.equal(soirees[0].organisateur, 'Twiga Monte Carlo');
  assert.doesNotMatch(soirees[0].description, /quantité limitée|susceptible d’augmenter/);
});

test('heure après minuit : la fiche précise la nuit (Twiga 1er janvier 1 h = nuit du 31 au 1er)', () => {
  const fr = { locale: 'fr-FR' };
  assert.equal(precisionMinuit({ debut: '2027-01-01T00:00:00.000Z' }, fr), ' (nuit du 31 au 1er)');
  assert.equal(precisionMinuit({ debut: '2026-12-13T03:30:00+01:00' }, fr), ' (nuit du 12 au 13)');
  assert.equal(precisionMinuit({ debut: '2026-12-13T05:00:00+01:00' }, fr), '', 'à partir de 5 h, la date affichée est celle du jour');
  assert.equal(precisionMinuit({ debut: '2026-12-12T22:00:00+01:00' }, fr), '');
  assert.equal(precisionMinuit({ debut: '2027-01-01T01:00:00+01:00' }, { locale: 'en-GB' }), ' (night of 31 to 1)');
  assert.equal(precisionMinuit({ debut: '2027-01-01T01:00:00+01:00', heureInconnue: true }, fr), '');
  // Barre collante de la fiche : même précision.
  assert.match(lire('src/site.mjs'), /\$\{esc\(avecHeure\(s, t\)\)\}\$\{esc\(precisionMinuit\(s, t\)\)/);
});

test("organisateur des fêtes de villes : la ville quand sa source la nomme, sinon rien", () => {
  const web = avecWebFige(JSON.parse(lire('evenements-web.json')).evenements);
  const parNom = (n) => web.find((e) => e.name.startsWith(n));
  assert.equal(organisateurPublic(parNom('Fête de la Saint-Sylvestre')), 'Ville de Cannes'); // « La ville de Cannes propose… »
  assert.equal(organisateurPublic(parNom('Soirée Années 80')), 'Ville de Fréjus'); // source : Ville de Fréjus, place, gratuit
  assert.equal(organisateurPublic(parNom('Électro Party DJ de Noël')), 'Ville de Fréjus'); // « Fréjus installe… »
  assert.equal(organisateurPublic(parNom('La Grande Nuit de la Saint-Sylvestre')), 'Ville de Saint-Tropez');
  // Jamais : soirée payante d'un club, source d'une autre ville, ville seulement citée.
  assert.equal(organisateurPublic({ name: 'Techno', city: 'Cannes', venue: 'Bâoli', price: 20, source_site: 'Ville de Cannes', description: 'Soirée au club.' }), '');
  assert.equal(organisateurPublic({ name: 'Fête', city: 'Nice', venue: 'Place Masséna', price: 0, source_site: 'Ville de Cannes' }), '');
  assert.equal(organisateurPublic({ name: 'Soirée', city: 'Nice', venue: 'High Club', description: 'Le club le plus connu de Nice propose une nuit house.' }), '');
  // Dans le nettoyage complet : crédité, sans écraser un organisateur déjà connu.
  const [c] = nettoyerSoirees([{ ...parNom('Fête de la Saint-Sylvestre') }]);
  assert.equal(c?.organisateur, 'Ville de Cannes');
  const [d] = nettoyerSoirees([{ ...parNom('Fête de la Saint-Sylvestre'), organisateur: 'Palais des Festivals' }]);
  assert.equal(d?.organisateur, 'Palais des Festivals');
});

test('Sauvagerie de Noël : l’image de partage d’un reel (couverture de vidéo) n’est jamais prise pour affiche', () => {
  // Cas figé (25/12/2026 : la collecte a depuis trouvé la publication photo de la soirée, son lien n'est plus le reel).
  const sauvagerie = { name: 'La Sauvagerie de Noël', url: 'https://www.instagram.com/reel/DgsrESEBRTd/' };
  assert.equal(imagePartageInterdite(sauvagerie), true);
  assert.equal(imagePartageInterdite({ url: 'https://instagram.com/reels/AbC123/' }), true, 'variante « reels »');
  assert.equal(imagePartageInterdite({ url: 'https://www.instagram.com/p/DgdAW-MiIeb/' }), false, 'publication photo : son image est l’affiche');
  assert.equal(imagePartageInterdite({ url: 'https://shotgun.live/fr/events/char-bell' }), false);
  assert.match(lire('src/site.mjs'), /!imagePartageInterdite\(e\)/);
});

test('/after/ : un after commence après 2 h ou s’annonce comme after, jamais un réveillon de 23 h « + After »', () => {
  assert.equal(estAfterSoiree('Nouvel An : Je Dis Techno + After', '2026-12-31T23:00:00+01:00'), false);
  assert.equal(estAfterSoiree('After NYE', '2027-01-01T06:00:00+01:00'), true);
  assert.equal(estAfterSoiree('Afterparty officielle', '2026-12-19T23:30:00+01:00'), true);
  assert.equal(estAfterSoiree('Techno Night', '2026-12-13T03:00:00+01:00'), true);
  assert.equal(estAfterSoiree('Techno Night', '2026-12-13T01:00:00+01:00'), false);
  assert.equal(estAfterSoiree('Afterwork du jeudi', '2026-12-10T18:00:00+01:00'), false);
  assert.match(lire('src/site.mjs'), /const estAfter = \(s\) => estAfterSoiree\(s\.nom, s\.debut\)/);
});

test('kit presse : chaque fichier du zip porte sa vraie date, plus le 09/12/2025 fixe', () => {
  const lireDate = (z) => { const d = z.readUInt16LE(12), h = z.readUInt16LE(10); return [(d >> 9) + 1980, (d >> 5) & 15, d & 31, h >> 11, (h >> 5) & 63]; };
  assert.deepEqual(lireDate(zipStocke([['a.txt', Buffer.from('x'), '2026-12-09T12:30:00+01:00']])), [2026, 12, 9, 12, 30]);
  assert.notDeepEqual(lireDate(zipStocke([['a.txt', Buffer.from('x')]])).slice(0, 3), [2025, 12, 9]);
  assert.equal(dateDos('1970-01-01T00:00:00Z'), null);
  assert.ok(Date.parse(dateFichierDepot('src/site.mjs')) > Date.parse('2026-01-01'), 'date du dépôt (git) ou du fichier');
  assert.doesNotMatch(lire('src/site.mjs'), /0x5b89/);
});

test('Showcase #5 et Saint-Tropez : lien vers la source officielle, faits de la source seulement', () => {
  const web = avecWebFige(JSON.parse(lire('evenements-web.json')).evenements);
  const sc = web.find((e) => e.name.startsWith('Showcase #5'));
  assert.equal(sc.url, 'https://mjcpicaud.fr/concert/');
  assert.equal(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(sc.start)), '20:00');
  assert.doesNotMatch(`${sc.accroche} ${sc.url} ${sc.lien_verifie}`, /3h du matin|infoconcert/);
  const st = web.find((e) => e.name.includes('Port de Saint-Tropez'));
  assert.match(st.url, /^https:\/\/www\.sainttropeztourisme\.com\/fr\/fiche\/feu-d-artifice-du-31-decembre/);
  assert.doesNotMatch(`${st.description} ${st.accroche} ${st.image}`, /\bDJ\b|18h30|chalet/i);
  assert.equal(st.price, 0);
});
