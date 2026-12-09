// Panel tour 10 (09/12/2026), lot « données » : une correction = un test qui l'aurait détectée. Tout marche sans IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soireeAllevents, titreAllevents, adresseAllevents, villeAllevents, nettoyerAllevents } from '../src/sources.mjs';
import * as mots from '../src/recherche.mjs';
import { fusionner, PAS_BILLETTERIE, offresDe, contactDuLieu } from '../src/recherche.mjs';
import { lieuSansAdresse, casseLieu, liensPropres } from '../src/filtre-agenda.mjs';
import { corrigerFuseau, adresseUtile, titreSansEmoji, nettoyerSoirees } from '../src/qualite-soirees.mjs';
import { extractEvents } from '../src/extract.mjs';
import { pourTests as P, aBilletterie, contactLieuPropre, ligneAcces } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const ae = (name, description = '', start = '2026-12-11T21:00:00.000Z') => ({ source: 'allevents', name, description, start });

test('panel10 1 : allevents ne garde que les vraies soirées (style reconnu ou mot de soirée clair), sans IA', () => {
  const hors = [
    ae('BÉJART BALLET LAUSANNE / DANSE / CANNES', 'Le Béjart Ballet Lausanne revient au Palais.', '2027-01-10T20:00:00.000Z'),
    ae('A Fleur de poésie', 'Lecture et musique, scène ouverte.', '2026-12-11T19:00:00.000Z'),
    ae('Soirée de Gala de la Société des Amis du Musée des Beaux-Arts de Nice', 'Dîner et soirée dansante.', '2026-12-12T18:30:00.000Z'),
    ae('La grande parade de Noël suivie du feu d\'artifice !', 'Grande fête pour toute la famille, DJ sur la place.', '2026-12-19T17:00:00.000Z'),
    ae('RACLETTE PARTY ❄️🧀 - L\'STAC - 11 DÉCEMBRE', 'Raclette à volonté et DJ.', '2026-12-11T18:00:00.000Z'),
    ae('Soirée The Balvenie & The Whisky Shop', 'Dégustation de whisky avec un DJ.', '2026-12-17T18:00:00.000Z'),
    ae('Le Réveillon du Théâtre de la Libé', 'Spectacle puis réveillon.', '2026-12-31T18:30:00.000Z'),
    ae('Marché de Noël nocturne', 'Chalets et vin chaud.', '2026-12-12T18:00:00.000Z'),
    ae('Lemon Festival', 'Le carnaval des agrumes.', '2027-02-12T18:30:00.000Z'), // ni style ni mot de soirée
    ae('AJ Dee - TV Idol Live in Cannes', 'Show starts at 19h30, for ticket call…', '2026-12-11T18:30:00.000Z'),
  ];
  for (const e of hors) assert.equal(soireeAllevents(e, mots), false, e.name);
  const soirees = [
    ae('DJ RÉVOLTEK - Techno', 'Set techno direct.', '2026-12-12T20:00:00.000Z'),
    ae('ROLLER DISCO // VEN.18 DÉCEMBRE 2026 // 109', 'La Roller Disco is back.', '2026-12-18T17:00:00.000Z'),
    ae('NOUVEL AN - Bal Masqué', 'Pour célébrer le passage à 2027.', '2026-12-31T21:00:00.000Z'),
    ae('Soirée ROCK', 'Soirée rock animée par Dj Wild.', '2026-12-11T21:30:00.000Z'),
    ae('INFINITY CONNECTION #4 - DNB/DUBSTEP/JUNGLETEK', '', '2026-12-19T22:00:00.000Z'),
  ];
  for (const e of soirees) assert.equal(soireeAllevents(e, mots), true, e.name);
});

test('panel10 1 : titre, adresse et ville allevents nettoyés (sans date, sans « // », sans « France » ni ville répétée)', () => {
  assert.equal(titreAllevents('ROLLER DISCO // VEN.18 DÉCEMBRE 2026 // 109', { venue: '89 route de Turin', city: 'Nice' }), 'ROLLER DISCO');
  assert.equal(titreAllevents('RACLETTE PARTY - L\'STAC - 11 DÉCEMBRE'), 'RACLETTE PARTY – L\'STAC');
  assert.equal(titreAllevents('LES NUITS GUITARES - Samedi 3 juillet 2027 🎸'), 'LES NUITS GUITARES');
  assert.equal(titreAllevents('DJ RÉVOLTEK - Techno'), 'DJ RÉVOLTEK - Techno', 'rien retiré : titre inchangé');
  assert.equal(adresseAllevents('1 Allee du Palais, 06000 Nice, France Nice', 'Nice'), '1 Allee du Palais, 06000 Nice');
  assert.equal(adresseAllevents('No. 52 Rue Jean Jaures Cannes ,Cannes Cannes', 'Cannes'), 'No. 52 Rue Jean Jaures Cannes');
  assert.equal(adresseAllevents('Intermarche Frejus, 96 Avenue de l\'Europe, 83600 Frejus, France Frejus', 'Frejus'), 'Intermarche Frejus, 96 Avenue de l\'Europe, 83600 Frejus');
  assert.equal(adresseAllevents('Monaco City', 'Monaco City'), '', 'une ville seule n\'est pas une adresse');
  assert.equal(villeAllevents('1 Rue Ernest Renan, 83000 Toulon, France La Seyne-sur-mer', 'La Seyne-sur-mer'), 'Toulon');
  const e = nettoyerAllevents({ source: 'allevents', name: 'ROLLER DISCO // VEN.18 DÉCEMBRE 2026 // 109', city: 'Nice', address: '89 Route de Turin, 06300 Nice, France Nice', venue: '89 route de Turin, 06300' });
  assert.deepEqual([e.name, e.address, e.city], ['ROLLER DISCO', '89 Route de Turin, 06300 Nice', 'Nice']);
  // Titre : l'emoji retiré ne devient pas un point (« RACLETTE PARTY. »).
  assert.equal(titreSansEmoji('Soirée ROCK 💣🧨🔥'), 'Soirée ROCK');
});

test('panel10 1 : lieu sans « – France », « – Page officielle » ni adresse en capitales', () => {
  assert.equal(lieuSansAdresse({ venue: '8 plage du Mourillon , 83000 Toulon, France', city: 'Toulon' }).venue, '8 plage du Mourillon');
  assert.equal(lieuSansAdresse({ venue: 'Hippodrome de la côte d\'azur - Page officielle', city: 'Cagnes-sur-Mer' }).venue, 'Hippodrome de la côte d\'azur');
  assert.equal(lieuSansAdresse({ venue: '11 RUE LEOTARDI, Nice', city: 'Nice' }).venue, '11 rue Leotardi');
  assert.equal(lieuSansAdresse({ venue: '33 Avenue des Baumettes , 06000 Nice, France', city: 'Nice' }).venue, '33 Avenue des Baumettes', 'jamais « Le France » (bar de Nice) pour le pays');
  assert.equal(casseLieu('Sur La Place De La Mairie De Frejus'), 'La Place de la Mairie de Frejus');
  assert.equal(casseLieu('iBoat'), 'iBoat');
});

test('panel10 1 : jamais de bouton « Billets » vers allevents.in (agrégateur), au plus « Infos »', () => {
  const t = TXT.fr;
  const s = { nom: 'Roller Disco', lieu: 'Frigo 16', url: 'https://allevents.in/nice/roller-disco/200031046983802', offres: [] };
  assert.equal(aBilletterie(s), false);
  const b = P.boutonBillets(s, t);
  assert.match(b, /bouton-infos/);
  assert.doesNotMatch(b, new RegExp(`>${t.billets}<`));
  assert.ok(PAS_BILLETTERIE.test('allevents.in') && PAS_BILLETTERIE.test('teufyparty.com'));
  assert.deepEqual(offresDe([{ url: 'https://allevents.in/nice/x/200031046983802', prix: 10 }, { url: 'https://teufyparty.com/soiree/x-2026-12-31', prix: 50 }]), []);
});

test('panel10 2 : heure saisie dans un autre fuseau (AJ Dee 4 h 30 au lieu de 19 h 30) ramenée à l\'heure écrite', () => {
  const aj = { name: 'AJ Dee - TV Idol Live in Cannes', start: '2026-12-12T03:30:00.000Z', description: 'AJ Dee - TV Idol Live in Cannes on 11 Dec 2026 /Friday Asian Fusion Show starts at 19h30 With Boyet' };
  const c = corrigerFuseau(aj);
  assert.equal(c.start, '2026-12-11T18:30:00.000Z'); // 19 h 30 à Paris le vendredi 11
  assert.equal(c._fuseau_corrige, aj.start);
  // Cohérence : jour affiché = jour écrit, heure affichée = heure écrite.
  const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(c.start));
  assert.match(p, /^11 .*19:30$/);
  // Un vrai after (5 h) ne bouge pas, même si le texte parle de la soirée de 23 h.
  const after = { name: 'OKILEBO', start: '2026-12-12T04:00:00.000Z', description: 'Okilebo prend l\'after. Soirée dès 23h00 le vendredi 11 décembre.' };
  assert.equal(corrigerFuseau(after), after);
  // Jour non écrit, ou minutes différentes : rien n'est deviné.
  assert.equal(corrigerFuseau({ ...aj, description: 'Show starts at 19h30' }).start, aj.start);
  assert.equal(corrigerFuseau({ ...aj, description: 'on 11 Dec, show starts at 19h00' }).start, aj.start);
  // Toute la chaîne de qualité applique la correction.
  const [x] = nettoyerSoirees([{ ...aj, source: 'eventbrite', venue: 'Asian Fusion', city: 'Cannes', url: 'https://www.eventbrite.fr/e/aj-dee-tv-idol-live-in-cannes-tickets-2004295126679', description: `${aj.description}. DJ set after the show.` }].map((e) => ({ ...e, description: e.description.replace(' after the show', '') })));
  assert.equal(x?.start, '2026-12-11T18:30:00.000Z');
});

test('panel10 3 : Roller Disco du 18/12 (Frigo 16, gratuit) et la fiche allevents « 109 » ne font qu\'une soirée', () => {
  const web = { source: 'web', name: 'Roller Disco - Gratuit', start: '2026-12-18T17:00:00.000Z', venue: 'Frigo 16', city: 'Nice', price: 0, url: 'https://shotgun.live/events/roller-disco-gratuit-frigo-16', confiance: 0.9 };
  const brut = { source: 'allevents', name: 'ROLLER DISCO // VEN.18 DÉCEMBRE 2026 // 109', start: '2026-12-18T17:00:00.000Z', venue: '89 route de Turin, 06300', city: 'Nice', address: '89 Route de Turin, 06300 Nice, France Nice', price: null, url: 'https://allevents.in/nice/roller-disco-ven18-decembre-2026-109/200031046983802' };
  const l = fusionner([nettoyerAllevents(brut), web]);
  assert.equal(l.length, 1);
  assert.equal(l[0].venue, 'Frigo 16');
  assert.equal(l[0].price, 0, 'l\'affiche dit « Entrée gratuite »');
});

test('panel10 5 : Nouvel An : le prix lu sur la page de la billetterie reste, même si une offre au même prix est retirée', () => {
  const e = { source: 'eventbrite', name: 'Nice New Year\'s Eve 2026-2027 — Guaranteed VIP Club Entry & 5 Free Shots', start: '2026-12-31T20:00:00.000Z', venue: 'La Chapa', city: 'Nice', price: 50,
    url: 'https://www.eventbrite.fr/e/nice-new-years-eve-2026-2027-guaranteed-vip-club-entry-5-free-shots-tickets-2004295126678',
    offres: [{ plateforme: 'teufyparty.com', url: 'https://teufyparty.com/soiree/nice-new-year-s-eve-2026-2027-2026-12-31', prix: 50 }] };
  const x = liensPropres(e, new Set());
  assert.equal(x.price, 50);
  // Prix venu seulement d'un lien retiré (page ville Shotgun) : toujours retiré.
  const w = { source: 'web', name: 'Nouvel An Kosma', start: '2026-12-31T22:00:00.000Z', venue: 'Le Kosma', city: 'Nice', price: 12.99, url: 'https://shotgun.live/fr/cities/cote-d-azur', offres: [{ url: 'https://shotgun.live/fr/cities/cote-d-azur', prix: 12.99 }] };
  assert.equal(liensPropres(w, new Set()).price, null);
});

test('panel10 5-6 : JSON-LD : prix = billet le moins cher encore en vente (pas la table à 300 €), disponibilité seulement si donnée', () => {
  const ld = { '@context': 'https://schema.org', '@type': 'Event', name: 'NEW YEAR FAST PASS HIGH CLUB', startDate: '2026-12-31T23:00:00+01:00', endDate: '2027-01-01T06:00:00+01:00',
    location: { '@type': 'NightClub', name: 'High Club', address: { '@type': 'PostalAddress', streetAddress: '45 Prom. des Anglais', postalCode: '06000', addressLocality: 'Nice' } },
    offers: [{ '@type': 'Offer', price: 300, availability: 'https://schema.org/InStock' }, { '@type': 'Offer', price: 25, availability: 'https://schema.org/SoldOut' }, { '@type': 'Offer', price: 0, availability: 'https://schema.org/InStock' }, { '@type': 'Offer', price: 40, availability: 'https://schema.org/InStock' }] };
  const [e] = extractEvents(`<script type="application/ld+json">${JSON.stringify(ld)}</script>`, { source: 'xceed', baseUrl: 'https://xceed.me/' });
  assert.equal(e.price, 40);
  assert.equal(e.disponibilite, 'en_vente');
  assert.equal(e.end, '2027-01-01T05:00:00.000Z');
  assert.match(e.address, /45 Prom\. des Anglais/);
  const sansDispo = { ...ld, offers: [{ '@type': 'Offer', price: 15 }] };
  const [f] = extractEvents(`<script type="application/ld+json">${JSON.stringify(sansDispo)}</script>`, { source: 'xceed', baseUrl: 'https://xceed.me/' });
  assert.equal(f.price, 15); assert.equal(f.disponibilite, undefined, 'jamais supposée');
  const [g] = extractEvents(`<script type="application/ld+json">${JSON.stringify({ ...ld, offers: [{ '@type': 'Offer', price: 20, availability: 'SoldOut' }] })}</script>`, { source: 'xceed', baseUrl: 'https://xceed.me/' });
  assert.equal(g.disponibilite, 'complet');
  // Le site reprend la disponibilité relevée (offre unique) dans les données structurées, sinon rien.
  const S = { id: 'x-2026-12-31', nom: 'X', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'High Club', ville: 'Nice', prix: 40, offres: [], url: 'https://xceed.me/fr/nice/event/x/1', accroche: '' };
  assert.equal(P.jsonEvent({ ...S, disponibilite: 'en_vente' }, 'fr').offers[0].availability, 'https://schema.org/InStock');
  assert.equal(P.jsonEvent(S, 'fr').offers[0].availability, undefined);
  assert.deepEqual(offresDe([{ url: 'https://xceed.me/fr/nice/event/x/1', price: 40, disponibilite: 'en_vente' }])[0].disponibilite, 'en_vente');
});

test('panel10 6 : une « adresse » réduite à la ville (streetAddress « Frejus ») est retirée', () => {
  assert.equal(adresseUtile('Frejus', 'Fréjus'), '');
  assert.equal(adresseUtile('06000 Nice, France', 'Nice'), '');
  assert.equal(adresseUtile('45 Prom. des Anglais, 06000 Nice', 'Nice'), '45 Prom. des Anglais, 06000 Nice');
  assert.equal(adresseUtile('Place Formige', 'Fréjus'), 'Place Formige');
});

test('panel10 7 : accès fauteuil : contact officiel du lieu déjà connu (Instagram vérifié ou site), jamais inventé', () => {
  assert.deepEqual(contactDuLieu({ venue: 'High Club', city: 'Nice' }), { instagram: 'highclubnice' });
  assert.equal(contactDuLieu({ venue: 'Lieu inconnu du tout', city: 'Nice' }), null);
  assert.equal(contactDuLieu({ venue: '89 route de Turin', city: 'Nice' }), null, 'une adresse n\'est pas un lieu');
  assert.equal(contactLieuPropre({ instagram: 'javascript:alert(1)' }), null);
  assert.equal(contactLieuPropre({ site: 'http://exemple.fr' }), null, 'https seulement');
  const t = TXT.fr;
  const s = { nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', fin: '', lieu: 'High Club', ville: 'Nice', instagram: '', contactLieu: { instagram: 'highclubnice' } };
  const h = ligneAcces(s, { t }); // la ligne d'accès est sous le bouton Billets depuis le lot site du tour 10
  assert.match(h, /instagram\.com\/highclubnice\//);
  assert.match(h, new RegExp(t.accesNC));
  assert.doesNotMatch(ligneAcces({ ...s, contactLieu: null }, { t }), /instagram\.com/, 'pas de contact connu : rien');
});
