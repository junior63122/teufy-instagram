// Panel simulé, tour 15 (09/12/2026), lot données : cas réels relevés par le panel. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { datesDansTexte, dateLueDeLaSoiree, datesLuesContredisent, afficheInstaDouteuse, afficheAutreDate, citeLaSoiree } from '../src/affiches-dates.mjs';
import { organisateursDuTexte, organisateurDeLaSoiree, compteDuNom } from '../src/organisateur-texte.mjs';
import { depuisEventbrite, depuisTicketmaster, nomOrganisateurBilletterie } from '../src/api-billetteries.mjs';
import { titreTraduit } from '../src/filtre-agenda.mjs';
import { photoLieuRefusee } from '../src/photos-lieux.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const RFM = '2027-01-07T19:00:00.000Z'; // jeudi 7 janvier, 20 h (Paris)

test("affiche : « One Night of Queen, 8 JAN. 2027 » refusée pour RFM Party 80 (7 janvier, 20 h)", () => {
  assert.deepEqual(datesDansTexte('CONCERT CONCERT\n8 JAN. 2027'), [[8, 1]]);
  assert.equal(dateLueDeLaSoiree([8, 1], RFM), false); // concert de 20 h : le lendemain n'est pas toléré
  assert.equal(datesLuesContredisent([[8, 1]], RFM), true);
  // Soirée qui passe minuit (23 h) : l'affiche peut porter le lendemain.
  assert.equal(datesLuesContredisent([[13, 12]], '2026-12-12T22:00:00.000Z'), false);
  // Chiffre perdu par la lecture (« 1/12 » pour « 11/12 »), période, programme : jamais refusés.
  assert.equal(datesLuesContredisent([[1, 12]], '2026-12-11T20:00:00.000Z'), false);
  assert.equal(datesLuesContredisent([[5, 12], [20, 12]], '2026-12-11T20:00:00.000Z'), false);
  assert.equal(datesLuesContredisent([[4, 12], [11, 12], [18, 12]], '2026-12-11T20:00:00.000Z'), false);
  assert.equal(datesLuesContredisent([], RFM), false); // aucune date lue : rien à contredire
});

test('dates lues : jamais un nom de rue, une heure, un prix ni un « 1.4 » vu dans un décor', () => {
  assert.deepEqual(datesDansTexte('Green Musik • 11 av du 11 Novembre, 06600 Antibes\n12/12'), [[12, 12]]);
  assert.deepEqual(datesDansTexte('rue du 8 mai 1945'), []);
  assert.deepEqual(datesDansTexte('ouverture 23.30 · entrée 10.5 €'), []);
  assert.deepEqual(datesDansTexte('1.4'), []);
  assert.deepEqual(datesDansTexte('VENDREDI 18 DEC 20H'), [[18, 12]]);
  assert.deepEqual(datesDansTexte('Dec 31 2026'), [[31, 12]]);
});

test('affiche lue par Tesseract (cache) : refusée si elle annonce une autre date ; sans lecture possible, aucun refus', () => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'aff-')), f = path.join(d, 'x.jpg'), cache = path.join(d, 'c.json');
  writeFileSync(f, 'image');
  assert.equal(afficheAutreDate(f, RFM, { cacheFichier: cache, lire: () => 'ONE NIGHT OF QUEEN\n8 JAN. 2027' }), true);
  assert.equal(afficheAutreDate(f, '2027-01-08T19:00:00.000Z', { cacheFichier: cache }), false); // relu du cache : bonne date
  const g = path.join(d, 'y.jpg'); writeFileSync(g, 'autre');
  assert.equal(afficheAutreDate(g, RFM, { cacheFichier: cache, lire: () => null }), false);
});

test("affiches Instagram retrouvées : même image pour deux dates du même lieu = douteuse, sauf lue à la bonne date", () => {
  const AI = {
    'zenithdetoulon|2027-01-08': { fichier: 'site/affiches/17b14c545398.jpg', soiree: 'One Night of Queen' },
    'zenithdetoulon|2027-01-07': { fichier: 'site/affiches/17b14c545398.jpg', soiree: 'RFM PARTY 80' },
  };
  assert.equal(afficheInstaDouteuse('zenithdetoulon|2027-01-07', AI['zenithdetoulon|2027-01-07'], AI, RFM), true);
  assert.equal(afficheInstaDouteuse('zenithdetoulon|2027-01-07', AI['zenithdetoulon|2027-01-07'], AI, RFM, [[8, 1]]), true);
  assert.equal(afficheInstaDouteuse('zenithdetoulon|2027-01-08', AI['zenithdetoulon|2027-01-08'], AI, '2027-01-08T19:00:00.000Z', [[8, 1]]), false);
  // Légende gardée qui annonce une autre date : refusée.
  assert.equal(afficheInstaDouteuse('x|2027-01-07', { fichier: 'a.jpg', legende: 'JOUR 1 : ONE NIGHT OF QUEEN le vendredi 8 janvier 2027' }, {}, RFM), true);
  // Le relevé ne garde plus l'entrée fautive.
  const vrai = JSON.parse(lire('contenus/affiches-instagram.json'));
  assert.equal(vrai['zenithdetoulon|2027-01-07'], undefined);
});

test("relevé Instagram : une publication qui n'annonce que le lendemain doit nommer la soirée", () => {
  const e = { name: 'RFM PARTY 80 - LES 20 ANS !', venue: 'Zénith de Toulon', city: 'Toulon' };
  assert.equal(citeLaSoiree('JOUR 1 - Calendrier de l\'Avent : ONE NIGHT OF QUEEN le vendredi 8 janvier 2027 au Zénith de Toulon', e), false);
  assert.equal(citeLaSoiree('RFM Party 80 fête ses 20 ans le 7 janvier', e), true);
  const src = lire('outils/images-lieux.mjs');
  assert.match(src, /annonceLaDate\(x\.c, lendemain\) && citeLaSoiree\(x\.c, e\)/);
});

test('photos sans rapport (téléphérique, joueurs de cartes) refusées par leur empreinte et leur adresse', () => {
  const L = JSON.parse(lire('contenus/photos-lieux-refusees.json')).refusees;
  assert.ok(L.some((x) => /téléphérique/.test(x.raison)) && L.some((x) => /joueurs de cartes/.test(x.raison)));
  const src = 'https://img.evbuc.com/https%3A%2F%2Fcdn.evbuc.com%2Fimages%2F1198524676%2F2698702644301%2F1%2Foriginal.20261123-112613?auto=format%2Ccompress&q=75&sharp=10&s=084920c27a93b416fd99db90d7169da3';
  assert.ok(photoLieuRefusee('', { source: src }));
  for (const f of ['27d44e73a6eb', '35eb1ccac139']) {
    assert.ok(JSON.parse(lire('contenus/affiches-refusees.json'))[f], f);
    if (existsSync(new URL(`../site/affiches/${f}.jpg`, import.meta.url))) assert.ok(photoLieuRefusee(`site/affiches/${f}.jpg`), f);
  }
  assert.match(lire('src/site.mjs'), /photoLieuRefusee\(fichier, \{ source: e\.image \}\)/);
});

test('organisateur écrit dans la soirée : « X présente », « organisé par X », « le collectif X », « party by X » ; jamais deviné', () => {
  assert.deepEqual(organisateursDuTexte('Reggae Lovers 06 présente\nROOTS REGGAE VIBES'), ['Reggae Lovers 06']);
  assert.deepEqual(organisateursDuTexte('LE QDP PRÉSENTE\n34 BD AUGUSTE RAYNAUD'), ['LE QDP']);
  assert.deepEqual(organisateursDuTexte('La soirée ICON, organisée par Naho Club, met en scène Ozenn.'), ['Naho Club']);
  assert.deepEqual(organisateursDuTexte('Le collectif Les Bonnes Franquettes réunit sa communauté.'), ['Les Bonnes Franquettes']);
  assert.deepEqual(organisateursDuTexte('X-Mas Party by Nightcore', { titre: true }), ['Nightcore']);
  // Le groupe d'un tribute, le label d'un artiste, « l'album collectif », une phrase : rien.
  assert.deepEqual(organisateursDuTexte('Coldplay Tribute by Coldshivers', { titre: true }), []);
  assert.deepEqual(organisateursDuTexte("autour de l'album collectif Mono City. Le cofondateur du label Bromance partagera les platines"), []);
  assert.deepEqual(organisateursDuTexte('On vous présente la soirée de Noël'), []);
  assert.deepEqual(organisateursDuTexte('Une soirée 100 % reggae, entre rythmes jamaïcains !'), []);
  // Un artiste de la soirée qui « présente » son set n'est pas l'organisateur.
  assert.equal(organisateurDeLaSoiree({ name: 'Live', description: 'DJ Abi présente son nouveau set.', artistes: ['DJ Abi'] }), '');
  // Nom lu sur l'affiche : repris seulement s'il est confirmé (compte Instagram de la soirée, mot propre de ses textes).
  assert.equal(organisateurDeLaSoiree({ name: 'Roots Reggae Vibes', description: '', instagram: ['reggaelovers06'] }, 'Reggae Lovers 06 présente\nROOTS'), 'Reggae Lovers 06');
  assert.equal(organisateurDeLaSoiree({ name: 'Roots Reggae Vibes', description: 'Une soirée 100 % reggae' }, 'Reggae Lovers 06 présente\nROOTS'), '');
  assert.equal(organisateurDeLaSoiree({ name: 'One Night of Queen', description: 'Wembley 86' }, 'CHARD WALTER PRODUCTIONS PRESENTE\nQUEEN'), ''); // lettres coupées par la lecture
  // Nom collé à un compte Instagram seulement s'ils se correspondent.
  assert.equal(compteDuNom('lesbonnesfranquettes_officiel', 'Les Bonnes Franquettes'), true);
  assert.equal(compteDuNom('highclubnice', 'Reggae Lovers 06'), false);
});

test('billetteries : organisateur donné par Eventbrite et Ticketmaster, jamais un intitulé générique', () => {
  assert.equal(depuisEventbrite({ name: { text: 'Roots Reggae Vibes' }, organizer: { name: 'Reggae Lovers 06' } }).organisateur, 'Reggae Lovers 06');
  assert.equal(depuisEventbrite({ name: { text: 'X' } }).organisateur, '');
  assert.equal(depuisTicketmaster({ name: 'RFM Party 80', promoter: { name: 'RFM' } }).organisateur, 'RFM');
  assert.equal(nomOrganisateurBilletterie('PROMOTER'), '');
  assert.equal(nomOrganisateurBilletterie('Ticketmaster'), '');
  // Panel tour 16 : le crédit passe par creditSoiree (nom de l'équipe, puis nom écrit, puis billetterie ; compte du lieu après).
  assert.match(lire('src/site.mjs'), /creditSoiree\(e, zone === 'cote' \? affiche : ''\)/);
});

test('suggestions 跨年 : titres des fêtes traduits (gabarit « Nouvel An : X » et titres à la main)', () => {
  assert.equal(titreTraduit('Nouvel An : Je Dis Techno + After', 'zh'), '跨年夜：Je Dis Techno + After');
  assert.equal(titreTraduit('Nouvel An: Je Dis Techno + After', 'en'), "New Year's Eve: Je Dis Techno + After");
  assert.equal(titreTraduit('Réveillon : Club X', 'it'), 'Capodanno: Club X');
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) {
    for (const t of ['Fête de la Saint-Sylvestre : Drone Show & Nuit du Nouvel An sur la Croisette', 'Fête de la Saint-Sylvestre: Drone Show & Nuit du Nouvel An']) {
      const x = titreTraduit(t, l);
      assert.notEqual(x, t, `${l} : ${t}`);
      assert.doesNotMatch(x, /Fête|Nuit du Nouvel An/, `${l} : ${x}`);
    }
  }
  assert.equal(titreTraduit('Nouvel An : Je Dis Techno + After', 'fr'), 'Nouvel An : Je Dis Techno + After');
});

test("italien : « Nightcore Music festa di Natale » corrigé (verbe), aucune phrase « X festa di Natale a »", () => {
  const tr = JSON.parse(lire('contenus/traductions.json'));
  assert.match(tr['it|312e28263d78'], /^Nightcore Music festeggia il Natale a L’Antre/);
  // 20/12/2026 : le contrôle visait « Nom festa di Natale a » (nom employé comme verbe). L'ancienne expression prenait aussi la
  // phrase correcte « Il collettivo … riunisce la sua community per la grande festa di Natale a La Séguinière » : on regarde
  // maintenant le mot juste avant « festa » ; un article, un adjectif ou une préposition (la, una, grande, alla…) font une phrase juste.
  const AVANT_OK = new Set(['la', 'una', 'grande', 'bella', 'sua', 'loro', 'nostra', 'alla', 'della', 'nella', 'per', 'di', 'e', 'una', 'vera', 'tradizionale']);
  for (const [k, v] of Object.entries(tr)) if (k.startsWith('it|')) {
    const m = String(v).match(/^[A-Z][\w’' ]* ([\w’']+) festa di Natale a /u);
    assert.ok(!m || AVANT_OK.has(m[1].toLowerCase()), `${k} : ${v}`);
  }
  // L'ancienne faute est toujours détectée.
  const m0 = 'Nightcore Music festa di Natale a L’Antre'.match(/^[A-Z][\w’' ]* ([\w’']+) festa di Natale a /u);
  assert.ok(m0 && !AVANT_OK.has(m0[1].toLowerCase()));
});

test('kit presse : la capture de fiche n\'est plus l\'ancienne (titre brut « BRODINSKI (+ Tobhi TM & Friends / Lariate Club) »)', () => {
  const b = readFileSync(new URL('../site/img/presse/capture-fiche.webp', import.meta.url));
  assert.notEqual(createHash('sha1').update(b).digest('hex'), '02e5e97708c2eec5c09ab63472aa0ef15e9ad0a7');
  assert.ok(b.length < 150_000);
});
