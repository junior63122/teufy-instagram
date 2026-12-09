// Panel tour 28, lot DONNÉES : un test par point (pages de lieu traduites, « Au programme du … », adresses « à confirmer »,
// geo et adresses de page sans ville répétée, lieux voisins du soir, code promo et bouton réel, actus et casse, affiches de secours).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  pourTests as P, auProgramme, deLieu, lienOrganisateur, organisateurLieuLd, geoLd, slugLieu, voisinDuSoir, etapeBillet, casseTitre,
  imagesDeSecours, ordreAfter, stylesLangue,
} from '../src/site.mjs';
import { adresseSure, horairesSurs, nettoyerDetailsLieu } from '../src/lieux-regles.mjs';
import { sansDatesRelatives, sansDoubleDate } from '../src/filtre-agenda.mjs';
import { fusionner } from '../src/recherche.mjs';
import { fusionnerMemeNuit } from '../src/qualite-soirees.mjs';
import { TXT } from '../src/site-langues.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = readFileSync(path.join(ROOT, 'src/site.mjs'), 'utf8');
const h12 = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const ctx = (lang) => ({ lang, t: TXT[lang], tr: (x) => P.trad(lang, x), base: '../../', compte: '@teufy_official', T: {}, maj: '' });

test('panel28 1 : page de lieu traduite (chapô et données Google) ; texte resté en français marqué lang="fr" ; styles traduits', () => {
  P.chargerTraductions();
  const cache = JSON.parse(readFileSync(path.join(ROOT, 'contenus/traductions.json'), 'utf8'));
  const fr = 'Établissement « Town » du Vieux-Nice sur deux niveaux : bar à cocktails au rez-de-chaussée (Up Town) et dancefloor au sous-sol (Down Town) ouvert jusqu\'à 4h30.';
  const en = cache[`en|${h12(fr)}`];
  assert.ok(en, 'traduction anglaise en cache');
  const l = { nom: 'Down Town Club', ville: 'Nice', slug: 'down-town-club-nice', type: 'club', description: fr, lat: 43.697, lng: 7.276, details: { styles: 'Musique live · Techno', le: '2026-12-01T00:00:00Z', sources: ['https://exemple.fr/'] } };
  const page = P.pageLieu({ ...ctx('en'), chemin: 'clubs-bars/down-town-club-nice/', l, soirees: [], lieux: [l] });
  assert.match(page, /<p class="chapo">“Town” venue/, 'chapô traduit');
  assert.doesNotMatch(page, /class="chapo" lang="fr"/, 'traduit : pas marqué français');
  assert.doesNotMatch(page, /Établissement « Town »/, 'plus de présentation française sur /en/');
  assert.match(page, /Live music/);
  const ld = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]).find((x) => x['@type'] === 'NightClub');
  assert.equal(ld.description, en);
  assert.deepEqual(ld.geo, { '@type': 'GeoCoordinates', latitude: 43.697, longitude: 7.276 });
  const sansTrad = { ...l, description: 'Phrase de test jamais traduite, écrite pour le panel du tour 28.' };
  assert.match(P.pageLieu({ ...ctx('it'), chemin: 'clubs-bars/x/', l: sansTrad, soirees: [], lieux: [] }), /<p class="chapo" lang="fr">Phrase de test/);
  for (const lang of ['en', 'it', 'es', 'zh', 'ar']) assert.doesNotMatch(stylesLangue('Musique live · DJ', lang), /Musique live/, lang);
});

test('panel28 2 : « Au programme du Dix-Huit / d\'El Mediator / du Casino de Beaulieu » (fr), « del Mediator » (es)', () => {
  const cas = { 'Le Dix-Huit': 'Au programme du Dix-Huit', 'El Mediator': "Au programme d'El Mediator", 'Le Dancing (Chai des Moulins)': 'Au programme du Dancing (Chai des Moulins)',
    'Casino de Beaulieu': 'Au programme du Casino de Beaulieu', 'Zénith de Toulon': 'Au programme du Zénith de Toulon', 'Théâtre Minotaure': 'Au programme du Théâtre Minotaure',
    'Urban Lab': "Au programme d'Urban Lab", 'Condé Toulouse': 'Au programme de Condé Toulouse', 'Les Arènes': 'Au programme des Arènes', "L'Étage": "Au programme de L'Étage", 'La Rascasse': 'Au programme de La Rascasse' };
  for (const [n, attendu] of Object.entries(cas)) assert.equal(auProgramme(n, 'fr'), attendu, n);
  assert.equal(auProgramme('El Mediator', 'es'), 'En el programa del Mediator');
  assert.equal(deLieu('Le Dix-Huit', 'en'), 'Le Dix-Huit');
  assert.equal(auProgramme('Le Dix-Huit', 'en'), 'On the programme at Le Dix-Huit');
  const html = lienOrganisateur({ t: TXT.fr, s: { nom: "Rim'K", lieu: 'El Mediator', ville: 'Perpignan', jour: '2026-12-18' } });
  assert.match(html, /Tu organises cette soirée \?/); // panel tour 31 : plus d'étiquette « Au programme de » sous la carte du lieu
  assert.doesNotMatch(html, /de Le |de El /);
});

test('panel28 2 : JSON-LD organizer = le lieu seulement s\'il vend ou annonce lui-même la soirée, sinon rien', () => {
  const L = { nom: 'Le Dix-Huit', site: 'https://www.ledixhuit.fr/', instagram: 'ledixhuit_nice' };
  assert.deepEqual(organisateurLieuLd({ lieu: 'Le Dix-Huit', ville: 'Nice', url: 'https://www.ticketmaster.fr/fr/manifestation/x/idmanif/1' }, L), {});
  assert.deepEqual(organisateurLieuLd({ lieu: 'Le Dix-Huit', ville: 'Nice', url: 'https://www.ledixhuit.fr/agenda/le-mome' }, L).organizer, { '@type': 'Organization', name: 'Le Dix-Huit', url: 'https://www.ledixhuit.fr/' });
  assert.equal(organisateurLieuLd({ lieu: 'Le Dix-Huit', ville: 'Nice', url: 'https://www.instagram.com/ledixhuit_nice/p/abc/' }, L).organizer.name, 'Le Dix-Huit');
  assert.deepEqual(organisateurLieuLd({ lieu: 'El Mediator', ville: 'Perpignan', url: 'https://www.seetickets.com/fr/d/event/rim-k/el-mediator/1' }, null), {});
  assert.match(site, /: organisateurLieuLd\(s, L\)\),/);
});

test('panel28 3 : jamais « à confirmer » dans une adresse ou des horaires de lieu (page, JSON-LD, Google Maps)', () => {
  assert.equal(adresseSure('Rue de la Préfecture (Vieux-Nice), 06300 Nice — numéro à confirmer (2 ou 7)'), 'Rue de la Préfecture (Vieux-Nice), 06300 Nice');
  assert.equal(adresseSure('8 passage Émile Négrin, Nice (code postal à confirmer)'), '8 passage Émile Négrin, Nice');
  assert.equal(adresseSure('Polygone Riviera, 421 Av. de la Santoline, 06800 Cagnes-sur-Mer (à confirmer)'), 'Polygone Riviera, 421 Av. de la Santoline, 06800 Cagnes-sur-Mer');
  assert.equal(adresseSure('Port Pierre Canto (Croisette), 06400 Cannes'), 'Port Pierre Canto (Croisette), 06400 Cannes', 'adresse sûre inchangée');
  assert.equal(adresseSure('Saint-Laurent - du Var, 12 rue X'), 'Saint-Laurent - du Var, 12 rue X');
  assert.equal(horairesSurs('18h–0h (jours à confirmer : fermé le dimanche)'), '18h–0h (fermé le dimanche, autres jours non précisés)');
  assert.equal(nettoyerDetailsLieu({ horaires: '18h–0h (jours à confirmer : fermé le dimanche)', sources: ['https://exemple.fr/'] }).horaires, '18h–0h (fermé le dimanche, autres jours non précisés)');
  const man = JSON.parse(readFileSync(path.join(ROOT, 'contenus/lieux-manuels.json'), 'utf8')).lieux;
  for (const m of man) assert.doesNotMatch(String(m.adresse || ''), /confirmer/i, m.nom);
  assert.match(site, /if \(l\.adresse\) l\.adresse = adresseSure\(l\.adresse\)/);
  assert.match(site, /const rue = adresseSure\(rue0\)/);
});

test('panel28 4 : JSON-LD des lieux avec geo ; adresse de page sans ville répétée, ancienne adresse en redirection', () => {
  assert.deepEqual(geoLd({ lat: '43.5', lng: '7.01' }), { geo: { '@type': 'GeoCoordinates', latitude: 43.5, longitude: 7.01 } });
  assert.deepEqual(geoLd({ nom: 'Lieu inconnu de test', ville: 'Nulle-part' }), {});
  assert.equal(slugLieu('Naya Club Cannes', 'Cannes'), 'naya-club-cannes');
  assert.equal(slugLieu('Brasserie de Monaco', 'Monaco'), 'brasserie-de-monaco');
  assert.equal(slugLieu('Le Kosma', 'Nice'), 'le-kosma-nice', 'adresse inchangée quand la ville n\'est pas déjà dans le nom');
  assert.equal(slugLieu('Monaco', 'Monaco'), 'monaco-monaco');
  assert.match(site, /l\.slug = slugLieu\(l\.nom, l\.ville\);/);
  assert.match(site, /if \(tous\.some\(\(y\) => y !== l && slug\(`\$\{y\.nom\}-\$\{y\.ville\}`\) === l\.slug\)\) l\.slug = a; else l\.slugAncien = a;/, 'jamais l\'adresse d\'un autre lieu');
  assert.match(site, /const anc = \[l\.slugAncien,/, 'l\'ancienne adresse devient un alias (page de redirection sans index)');
});

test('panel28 5 : lieux voisins : jamais un lieu fermé le soir en cette saison ni un lieu qui ferme à 23 h', () => {
  const dec = new Date('2026-12-09T18:00:00Z'), juil = new Date('2026-07-09T18:00:00Z');
  const cigalon = { nom: 'Le Cigalon Plage', ville: 'Cagnes-sur-Mer', saison: { de: '04-01', a: '10-15' }, details: { horaires: "lun–dim 12h–15h · lun–dim 19h–23h (juin–sept ; midi seulement d'octobre à mai)" } };
  assert.equal(voisinDuSoir(cigalon, dec), false);
  assert.equal(voisinDuSoir({ nom: 'Test midi', ville: 'X', details: { horaires: "lun–dim 12h–15h (midi seulement d'octobre à mai)" } }, dec), false);
  assert.equal(voisinDuSoir({ nom: 'Brasserie test', ville: 'X', details: { horaires: 'lun–dim 10h–23h' } }, juil), false, 'ferme à 23 h : pas un lieu de nuit');
  assert.equal(voisinDuSoir({ nom: 'Club test', ville: 'X', details: { horaires: 'mer–sam 23h–5h' } }, dec), true);
  assert.equal(voisinDuSoir({ nom: 'Au Bureau test', ville: 'X' }, dec), true, 'sans horaires connus : rien de deviné');
  assert.equal(voisinDuSoir({ nom: 'Plage test', ville: 'X', saison: { de: '04-01', a: '10-15' }, details: {} }, dec), false, 'hors saison');
  assert.match(site, /x\.slug && voisinDuSoir\(x\)\)\.slice\(0, 6\)/);
});

test('panel28 6 : l\'étape du code promo nomme le bouton réel de la fiche (« Infos » pour Mungo\'s HI FI)', () => {
  const tr = (x) => x;
  assert.equal(etapeBillet({ prix: 15, url: 'https://shotgun.live/events/x' }, TXT.fr, tr), 'Clique sur « Billets »');
  assert.equal(etapeBillet({ prix: 15, url: 'https://le109.nice.fr/agenda/mungos' }, TXT.fr, tr), 'Clique sur « Infos », puis prends ta place sur la billetterie de la soirée');
  assert.equal(etapeBillet({ prix: 15, url: 'https://le109.nice.fr/agenda/mungos' }, TXT.en, tr), 'Click “Info”, then get your ticket from the event’s ticket office');
  assert.equal(etapeBillet({ prix: 15 }, TXT.fr, tr), 'Prends ta place sur la billetterie de la soirée');
  assert.doesNotMatch(site, /<li>\$\{esc\(tr\('Clique sur « Billets »'\)\)\}<\/li>/);
});

test('panel28 7 : actus sans double date ; titres « DJ », « B2B », « × »', () => {
  assert.equal(sansDatesRelatives('Le compte officiel de La Dinette a annoncé le 5 décembre 2026 que la soirée Santa à la Playa se déroulera ce soir à Playa Chica.', '2026-12-05T10:00:00Z'),
    'Le compte officiel de La Dinette a annoncé que la soirée Santa à la Playa se déroulera le 5 décembre à Playa Chica.');
  assert.equal(sansDoubleDate('Le Barracuda a annoncé le 7 décembre 2026 le lancement de soirées le 12 décembre'), 'Le Barracuda a annoncé le 7 décembre 2026 le lancement de soirées le 12 décembre', 'dates différentes : rien ne change');
  assert.equal(casseTitre('Dj Set - Karl Zen K'), 'DJ Set - Karl Zen K');
  assert.equal(casseTitre('Odyze B2b Nzø'), 'Odyze B2B Nzø');
  assert.equal(casseTitre("Cerrone X Jimmy'Z MC"), "Cerrone × Jimmy'z MC");
  assert.equal(casseTitre('Malcolm X'), 'Malcolm X');
  assert.equal(casseTitre('Djibouti Party'), 'Djibouti Party');
});

test('panel28 8 : l\'image d\'une annonce fusionnée reste en secours ; /after/ dans l\'ordre des dates', () => {
  const a = { source: 'web', name: 'Okilebo', start: '2026-12-12T04:00:00.000Z', venue: "L'Antre", city: 'Nice', url: 'https://shotgun.live/event/antre-okilebo', image: 'https://cdn.exemple.fr/programme.jpg', confiance: 0.8 };
  const b = { ...a, url: 'https://shotgun.live/event/antre-okilebo', image: 'https://cdn.exemple.fr/okilebo.jpg', confiance: 0.7 };
  const f = fusionner([a, b]);
  assert.equal(f.length, 1);
  assert.deepEqual(imagesDeSecours(f[0]), ['https://cdn.exemple.fr/okilebo.jpg']);
  const m = fusionnerMemeNuit([{ ...a, name: 'Okilebo After Techno' }, { ...b, name: 'Okilebo After', url: a.url }]);
  assert.equal(m.length, 1);
  assert.deepEqual(m[0].images_autres, ['https://cdn.exemple.fr/okilebo.jpg']);
  assert.deepEqual(imagesDeSecours({ image: 'https://x.fr/a.jpg', images_autres: ['https://x.fr/a.jpg', 'http://x.fr/b.jpg', 'javascript:alert(1)'] }), [], 'https seulement, jamais la même image');
  assert.match(site, /for \(const im of imagesDeSecours\(e\)\)/);
  const S = (id, jour, aff) => ({ id, jour, debut: `${jour}T04:00:00.000Z`, ...(aff ? { affiche: 'site/affiches/x.jpg', dims: [800, 1000] } : {}) });
  assert.deepEqual(ordreAfter([S('nye', '2027-01-01', true), S('oki', '2026-12-12'), S('knet', '2026-12-13')]).map((x) => x.id), ['oki', 'knet', 'nye']);
  assert.doesNotMatch(site, /visuelEnPremier\(ordreAfter\(S\)\)/);
});

