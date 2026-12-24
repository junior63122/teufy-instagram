// Search Console et Bing Webmaster Tools, relevé du 24/12/2026 : données Event complétées seulement avec des données réelles,
// meta descriptions trop courtes complétées (110 à 160 caractères), IndexNow sans gros lot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pourTests as P, offresLd, urlOrganisateur, complementsSoiree, venteDebutPropre, couper } from '../src/site.mjs';
import { venteDebutOf, extractEvents } from '../src/extract.mjs';
import { completerDescription, longueurDesc, SIGNATURES, DESC_MIN, DESC_MAX } from '../src/descriptions.mjs';
import { empreinte, urlsAEnvoyer, nouvelEtat, lots, fichierDeUrl, TAILLE_LOT, MAX_PAR_PASSAGE } from '../src/indexnow.mjs';
import { TXT } from '../src/site-langues.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const ctx = (lang) => ({ lang, t: TXT[lang], tr: (x) => P.trad(lang, x), base: '../../', compte: '@teufy_official', T: {}, maj: '' });
const S = { id: 'x-2027-01-09', nom: 'Nuit X', debut: '2027-01-09T22:00:00.000Z', jour: '2027-01-09', lieu: 'High Club', ville: 'Nice', prix: null, offres: [], url: '', accroche: '', artistes: [] };

// --- Données Event -------------------------------------------------------------------------------------------------------
test('Event : eventStatus et location toujours présents', () => {
  const ev = P.jsonEvent(S, 'fr');
  assert.equal(ev.eventStatus, 'https://schema.org/EventScheduled');
  assert.equal(ev.location['@type'], 'Place');
  assert.ok(ev.location.name);
});

test('Event : offre sans prix mais avec un vrai lien de billetterie = l\'offre avec son lien seul (jamais un prix deviné)', () => {
  const o = offresLd({ ...S, url: 'https://shotgun.live/fr/events/nuit-x' }).offers;
  assert.equal(o.length, 1);
  assert.equal(o[0].url, 'https://shotgun.live/fr/events/nuit-x');
  assert.equal(o[0].price, undefined);
  assert.equal(o[0].priceCurrency, undefined);
  assert.equal(o[0].availability, undefined, 'disponibilité jamais supposée');
  assert.equal(o[0].validFrom, undefined, 'début des ventes jamais inventé');
});

test('Event : ni prix ni billetterie = pas d\'offre ; jamais un lien Instagram comme billetterie', () => {
  assert.deepEqual(offresLd({ ...S, url: 'https://www.instagram.com/p/abc/' }), {});
  const o = offresLd({ ...S, prix: 15, url: 'https://www.instagram.com/p/abc/' }).offers;
  assert.equal(o[0].price, 15);
  assert.equal(o[0].url, undefined);
});

test('Event : offre sans lien prend le lien de la billetterie de la soirée ; disponibilité seulement celle de sa billetterie', () => {
  const s = { ...S, url: 'https://xceed.me/fr/nice/event/x/1', disponibilite: 'en_vente', offres: [{ prix: 20, url: 'https://xceed.me/fr/nice/event/x/1' }, { prix: 25, url: 'https://www.billetweb.fr/x' }] };
  const o = offresLd(s).offers;
  assert.equal(o[0].availability, 'https://schema.org/InStock');
  assert.equal(o[1].availability, undefined, 'la disponibilité de Xceed ne vaut pas pour Billetweb');
  const sansLien = offresLd({ ...S, url: 'https://xceed.me/fr/nice/event/x/1', offres: [{ prix: 20 }, { prix: 30, url: 'https://www.billetweb.fr/x' }] }).offers;
  assert.equal(sansLien[0].url, 'https://xceed.me/fr/nice/event/x/1');
});

test('Event : validFrom seulement quand la billetterie publie le début des ventes', () => {
  assert.equal(venteDebutPropre('2026-11-02T10:00:00+01:00'), '2026-11-02T10:00:00+01:00');
  assert.equal(venteDebutPropre('demain'), '');
  assert.equal(venteDebutPropre('1999-01-01'), '');
  const o = offresLd({ ...S, url: 'https://shotgun.live/fr/events/nuit-x', prix: 12, venteDebut: '2026-11-02' }).offers;
  assert.equal(o[0].validFrom, '2026-11-02');
  assert.equal(venteDebutOf({ offers: [{ price: 10, validFrom: '2026-11-02T10:00:00+01:00' }, { price: 5, validFrom: '2026-10-01' }, { name: 'Parking', validFrom: '2026-09-01' }] }), '2026-10-01');
  assert.equal(venteDebutOf({ offers: [{ price: 10 }] }), '');
  const html = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: 'Nuit X', startDate: '2027-01-09T23:00:00+01:00', location: { '@type': 'Place', name: 'High Club', address: { addressLocality: 'Nice' } }, offers: [{ '@type': 'Offer', price: 12, priceCurrency: 'EUR', validFrom: '2026-11-02T10:00:00+01:00' }] })}</script>`;
  const [e] = extractEvents(html, { source: 'test', baseUrl: 'https://exemple.fr/' });
  assert.equal(e.vente_debut, '2026-11-02T10:00:00+01:00');
});

test('Event : description de la fiche quand il n\'y a pas d\'accroche ; endDate jamais calculée', () => {
  const ev = P.jsonEvent({ ...S, description: 'Soirée techno au High Club avec trois DJ résidents.' }, 'fr');
  assert.equal(ev.description, 'Soirée techno au High Club avec trois DJ résidents.');
  assert.equal(ev.endDate, undefined);
  assert.equal(P.jsonEvent({ ...S, accroche: 'Accroche.', description: 'Autre.' }, 'fr').description, 'Accroche.');
});

test('Event : url de l\'organisateur seulement quand elle est réelle', () => {
  assert.deepEqual(urlOrganisateur({ instagram: 'panda.events' }), { url: 'https://www.instagram.com/panda.events/' });
  assert.deepEqual(urlOrganisateur({ organisateur: 'Panda', billetterieOrga: { url: 'https://www.billetweb.fr/shop.php?event=x', compte: 'panda' } }), { url: 'https://www.billetweb.fr/shop.php?event=x' });
  assert.deepEqual(urlOrganisateur({ organisateur: 'Panda', billetterieOrga: { url: 'https://shotgun.live/venues/high', compte: '' } }), {}, 'page du lieu sur une billetterie : pas l\'organisateur');
  assert.deepEqual(urlOrganisateur({ organisateur: 'High Club', lieu: 'High Club' }, { nom: 'High Club', site: 'https://www.highclub.fr/' }), { url: 'https://www.highclub.fr/' });
  assert.deepEqual(urlOrganisateur({ organisateur: 'Collectif Y', lieu: 'High Club' }, { nom: 'High Club', site: 'https://www.highclub.fr/' }), {}, 'jamais le site du lieu pour un autre organisateur');
});

test('Event : les pages de lieu donnent le même Event complet que la fiche (performer, offers, organizer, image)', () => {
  const site = lire('src/site.mjs');
  assert.match(site, /event: soirees\.slice\(0, 10\)\.map\(\(x\) => \{ const \{ '@context': _c, \.\.\.ev \} = jsonEvent\(x, lang, l\); return ev; \}\)/);
  const l = { nom: 'High Club', ville: 'Nice', slug: 'high-club-nice', type: 'club', adresse: '45 Promenade des Anglais', details: {}, soirees: ['x-2027-01-09'] };
  const s = { ...S, url: 'https://shotgun.live/fr/events/nuit-x', artistes: ['DJ A'], organisateur: 'Collectif Y', instagram: 'collectif.y', styles: [] };
  const page = P.pageLieu({ ...ctx('fr'), chemin: 'clubs-bars/high-club-nice/', l, soirees: [s], lieux: [l] });
  const ld = [...page.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).flat().find((x) => x.event);
  const ev = ld.event[0];
  assert.equal(ev['@context'], undefined);
  assert.equal(ev.eventStatus, 'https://schema.org/EventScheduled');
  assert.deepEqual(ev.performer.map((p) => p.name), ['DJ A']);
  assert.equal(ev.organizer.url, 'https://www.instagram.com/collectif.y/');
  assert.equal(ev.offers[0].url, 'https://shotgun.live/fr/events/nuit-x');
  // Description de la page du lieu : nombre de soirées dans la langue de la page (avant : « 1 soirée » en français partout).
  P.chargerTraductions();
  const en = P.pageLieu({ ...ctx('en'), chemin: 'clubs-bars/high-club-nice/', l, soirees: [s], lieux: [l] });
  const d = en.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.match(d, /1 upcoming party\./);
  assert.doesNotMatch(d, /soirée/);
});

// --- Meta descriptions ---------------------------------------------------------------------------------------------------
test('description courte complétée par les infos réelles données, puis par une phrase vraie sur Teufy, jamais au-delà de 160', () => {
  const d = completerDescription('Comment écrire à Teufy : par e-mail ou sur Instagram.', [], 'fr');
  assert.ok(longueurDesc(d) >= DESC_MIN && longueurDesc(d) <= DESC_MAX, `${longueurDesc(d)} : ${d}`);
  assert.ok(d.startsWith('Comment écrire à Teufy'));
  assert.ok(d.endsWith(SIGNATURES.fr[0]));
  const s = completerDescription('Nuit X, samedi 9 janvier 23h00, High Club, Nice.', ['Organisée par Collectif Y.', '', 'Avec DJ A.'], 'fr');
  assert.match(s, /Organisée par Collectif Y\. Avec DJ A\./);
  assert.ok(longueurDesc(s) <= DESC_MAX);
  const long = 'x'.repeat(120);
  assert.equal(completerDescription(long, ['Ajout.'], 'fr'), long, 'assez longue : inchangée');
  assert.equal(completerDescription('Toutes les soirées à Toulouse : 11 soirées à venir avec date, lieu, prix et billetterie.', [], 'fr', { region: false }), 'Toutes les soirées à Toulouse : 11 soirées à venir avec date, lieu, prix et billetterie. Mis à jour chaque jour par Teufy.');
  assert.equal(longueurDesc('派对'), 4, 'idéogrammes comptés double');
  const zh = completerDescription('如何联系 Teufy：发邮件或在 Instagram 上留言。', [], 'zh');
  assert.equal((zh.match(/Teufy/g) || []).length, 2, `une seule signature : ${zh}`);
  assert.equal(completerDescription('所有图卢兹的派对：11场即将举行。Teufy 每天更新。', [], 'zh'), '所有图卢兹的派对：11场即将举行。Teufy 每天更新。', 'déjà dit : rien ajouté');
  for (const l of Object.keys(SIGNATURES)) assert.ok(SIGNATURES[l].every((x) => !/[\u00b7\u2014]/.test(x)), 'ni point médian ni tiret cadratin');
});

test('description de soirée : organisateur nommé et line-up réel, jamais un pseudo ni le lieu lui-même', () => {
  assert.deepEqual(complementsSoiree({ organisateur: 'Collectif Y', lieu: 'High Club', artistes: ['DJ A', 'DJ B', 'DJ A', 'DJ C', 'DJ D'] }, 'en'), ['Organised by Collectif Y.', 'With DJ A, DJ B, DJ C.']);
  assert.deepEqual(complementsSoiree({ organisateur: 'High Club', lieu: 'High Club', artistes: [] }, 'fr'), ['', '']);
  assert.deepEqual(complementsSoiree({ organisateur: '@pseudo', artistes: [] }, 'fr'), ['', '']);
});

test('gabarit : toute page passe par completerDescription ; villes hors Côte d\'Azur sans la phrase régionale', () => {
  const site = lire('src/site.mjs');
  assert.match(site, /description = completerDescription\(description, complements, lang, \{ region: signatureRegion \}\);/);
  const g = P.gabarit({ ...ctx('fr'), titre: 'Contact · Teufy', description: 'Comment écrire à Teufy : par e-mail ou sur Instagram.', chemin: 'contact/', corps: '<main></main>' });
  const d = g.match(/<meta name="description" content="([^"]*)"/)[1].replace(/&#39;/g, "'");
  assert.ok(d.length >= 110 && d.length <= 160, `${d.length} : ${d}`);
  assert.equal((site.match(/signatureRegion: false/g) || []).length >= 2, true, 'pages Occitanie et France : phrase courte');
});

test('description coupée jamais sur une abréviation ni dans une parenthèse ouverte (FRIGO 16 : « (ex. »)', () => {
  const x = "FRIGO 16, club à Nice : ouvert ce soir ? Selon les soirées : de gratuit à environ 20 € (ex. 15 € en prévente, 20 € sur place). Ouvert du jeudi au samedi, de minuit à 6 h du matin.";
  const c = couper(x, 160);
  assert.doesNotMatch(c, /\(ex\.$/);
  assert.ok(c.length <= 160);
  assert.equal(couper('Une phrase assez longue pour compter ici. Une autre phrase qui dépasse la limite de coupe fixée à cinquante.', 60), 'Une phrase assez longue pour compter ici.');
});

// --- IndexNow --------------------------------------------------------------------------------------------------------------
test('IndexNow : seules les pages changées, nouvelles ou retirées partent, en lots de 100, 500 au plus par passage', () => {
  const page = (menu, corps) => `<html><head><title>T</title><meta name="description" content="D"></head><body><nav><small class="nb-nav" data-fins="1,2">${menu}</small></nav><main>${corps}</main></body></html>`;
  assert.equal(empreinte(page(142, 'A')), empreinte(page(150, 'A')), 'le compteur du menu ne compte pas');
  assert.notEqual(empreinte(page(142, 'A')), empreinte(page(142, 'B')));
  const urls = ['https://teufyparty.com/', 'https://teufyparty.com/a/', 'https://teufyparty.com/b/'];
  const empreintes = { [urls[0]]: '1', [urls[1]]: '2', [urls[2]]: '3' };
  const ancien = { [urls[0]]: '1', [urls[1]]: 'x', 'https://teufyparty.com/vieille/': '9' };
  assert.deepEqual(urlsAEnvoyer({ urls, empreintes, ancien }), [urls[1], urls[2], 'https://teufyparty.com/vieille/']);
  const e = nouvelEtat({ urls, empreintes, ancien, envoyees: [urls[1]] });
  assert.deepEqual(e, { [urls[0]]: '1', [urls[1]]: '2', 'https://teufyparty.com/vieille/': '9' }, 'non envoyées : gardées pour le passage suivant');
  assert.equal(TAILLE_LOT, 100);
  assert.equal(MAX_PAR_PASSAGE, 500);
  assert.deepEqual(lots(Array.from({ length: 250 }, (_, i) => i)).map((l) => l.length), [100, 100, 50]);
  const beaucoup = Array.from({ length: 3000 }, (_, i) => `https://teufyparty.com/p${i}/`);
  assert.equal(urlsAEnvoyer({ urls: beaucoup, empreintes: Object.fromEntries(beaucoup.map((u) => [u, 'n'])), ancien: { x: 'y' } }).length, 500);
  assert.equal(fichierDeUrl('https://teufyparty.com/'), 'index.html');
  assert.equal(fichierDeUrl('https://teufyparty.com/en/agenda/'), 'en/agenda/index.html');
  const outil = lire('outils/indexnow.mjs');
  assert.doesNotMatch(outil, /i \+= 10000/, 'plus jamais tout le sitemap en un seul lot');
  assert.match(outil, /premier passage : état enregistré sans rien envoyer/);
  assert.match(lire('.github/workflows/teufy-instagram.yml'), /git add -- contenus\/indexnow-etat\.json/);
});
