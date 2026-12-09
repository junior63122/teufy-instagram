// Panel simulé, tour 16 (09/12/2026), lot données : cas réels relevés par le panel. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { organisateursDuTexte, organisateurDeLaSoiree, creditOrganisateur, casseNom } from '../src/organisateur-texte.mjs';
import { organisateurDeLaDescription } from '../src/api-billetteries.mjs';
import { sourceOfficielle } from '../src/qualite-soirees.mjs';
import { datesEvenementActu, actuPassee, rangerActus, filtrerActus } from '../src/filtre-agenda.mjs';
import { photoLieuRefusee, empreintePhoto } from '../src/photos-lieux.mjs';
import { pourTests, imagePartage, debutLd, lienSansAgregateur, estPlateforme, lienBilletDe, imageDeSaPublication, marquerProgrammes } from '../src/site.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test("heure : le <time> des fiches « minuit » (23:59 des billetteries) dit 00:00, comme le JSON-LD (plus de 22:59Z)", () => {
  assert.equal(debutLd('2026-12-12T22:59:00.000Z'), '2026-12-12T23:00:00.000Z');
  assert.equal(debutLd('2026-12-12T19:30:00.000Z'), '2026-12-12T19:30:00.000Z');
  assert.match(lire('src/site.mjs'), /<time datetime="\$\{esc\(s\.heureInconnue \? s\.jour : debutLd\(s\.debut\)\)/);
  assert.doesNotMatch(lire('src/site.mjs'), /<time datetime="\$\{esc\(s\.heureInconnue \? s\.jour : s\.debut\)\}/);
});

test("programme du mois de L'Antre : jamais l'image donnée à Google (JSON-LD) ni l'image de partage", () => {
  const base = { id: 'dj-k-net-after-berlin-techno-2026-12-13', nom: 'DJ K-NET (after) - Berlin Techno', debut: '2026-12-13T04:00:00.000Z', jour: '2026-12-12', lieu: "L'Antre", ville: 'Nice', zone: 'cote', offres: [], prix: null, artistes: [] };
  const prog = { ...base, affiche: 'site/affiches/b7f9e0bbbdc3.jpg', afficheProgramme: true };
  marquerProgrammes([prog]);
  assert.equal(pourTests.jsonEvent(prog, 'fr').image, undefined);
  assert.notEqual(imagePartage(prog), prog.affiche);
  // Une vraie affiche reste donnée à Google et au partage.
  const vraie = { ...base, id: 'x', affiche: 'site/affiches/4dfe2612ef89.jpg' };
  marquerProgrammes([vraie]);
  assert.match(pourTests.jsonEvent(vraie, 'fr').image[0], /site\/affiches\/4dfe2612ef89\.jpg$/);
  assert.equal(imagePartage(vraie), vraie.affiche);
});

// Adapté au panel tour 26 : le robot retélécharge les photos du Zénith sous d'autres noms (couv, couv2, couv3 changent de contenu) ;
// le test ne vise plus un nom de fichier mais le CONTENU : les deux photos d'autres artistes sur scène restent refusées par leur
// empreinte, quel que soit le nom du fichier, et aucune photo du Zénith présente dans le dépôt n'est utilisable sans refus relu.
test("RFM Party 80 : la photo du Zénith avec un autre artiste sur scène est refusée (par son empreinte, quel que soit son nom)", () => {
  const liste = JSON.parse(readFileSync(new URL('../contenus/photos-lieux-refusees.json', import.meta.url), 'utf8')).refusees;
  const zen = liste.filter((r) => r.compte === 'zenithdetoulon' && /artiste/i.test(r.raison || ''));
  assert.ok(zen.length >= 2 && zen.every((r) => /^[0-9a-f]{16}$/.test(r.empreinte)), 'les deux photos d\'autres artistes sont dans la liste, par empreinte');
  // Même image sous un autre nom : refusée (copie d'une photo du dépôt, liste réduite à son empreinte).
  const src = ['', '2', '3'].map((n) => `site/lieux/zenithdetoulon-couv${n}.jpg`).find((f) => existsSync(new URL(`../${f}`, import.meta.url)));
  if (src) {
    const dir = mkdtempSync(path.join(tmpdir(), 'zen-')), copie = path.join(dir, 'autre-nom.jpg');
    copyFileSync(new URL(`../${src}`, import.meta.url), copie);
    const e = empreintePhoto(copie);
    assert.ok(photoLieuRefusee(copie, { liste: [{ empreinte: e, raison: 'autre artiste' }] }), 'reconnue par le contenu, pas par le nom');
    rmSync(dir, { recursive: true, force: true });
  }
  // Toutes les photos du Zénith présentes aujourd'hui sont refusées (aucune n'est une vraie photo de la salle pour RFM Party 80).
  for (const n of ['', '2', '3']) { const f = `site/lieux/zenithdetoulon-couv${n}.jpg`; if (existsSync(new URL(`../${f}`, import.meta.url))) assert.ok(photoLieuRefusee(f), f); }
});

test("RFM Party 80 : « Source : Provence-Alpes-Côte d'Azur Tourisme » mène à la page de l'office, jamais à Ticketmaster", () => {
  const e = { source_site: "Provence-Alpes-Côte d'Azur Tourisme", url: 'https://www.ticketmaster.fr/fr/manifestation/rfm-party-80-billet/idmanif/650145',
    lien_verifie: 'https://provence-alpes-cotedazur.com/que-faire/sortir/toutes-les-sorties/concert-20-ans-rfm-party-80-toulon-fr-6331912/' };
  assert.equal(sourceOfficielle(e).url, e.lien_verifie);
  // Seule une billetterie connue : pas de lien (le nom de la source reste, sans lien trompeur).
  assert.deepEqual(sourceOfficielle({ source_site: "Provence-Alpes-Côte d'Azur Tourisme", url: e.url }), { nom: "Provence-Alpes-Côte d'Azur Tourisme", url: '' });
  // Une page de la ville reste la source.
  assert.equal(sourceOfficielle({ source_site: 'Ville de Fréjus', url: 'https://www.esterel-cotedazur.com/fiches/soiree-annees-80/' }).url, 'https://www.esterel-cotedazur.com/fiches/soiree-annees-80/');
});

test("organisateur : « PANDA EVENTS, LE 109 ET LA VILLE DE NICE PRÉSENTENT » donne Panda Events (premier nommé, casse normale)", () => {
  assert.deepEqual(organisateursDuTexte('PANDA EVENTS, LE 109 ET LA VILLE DE NICE PRÉSENTENT\n* Pa'), ['Panda Events']);
  assert.equal(casseNom('PANDA EVENTS'), 'Panda Events');
  assert.equal(casseNom('Reggae Lovers 06'), 'Reggae Lovers 06');
  const e = { name: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', instagram: ['pandaevents', 'le109nice'], venue: 'Frigo 16' };
  assert.equal(organisateurDeLaSoiree(e, 'PANDA EVENTS, LE 109 ET LA VILLE DE NICE PRÉSENTENT'), 'Panda Events');
});

test("organisateur : « Une soirée présentée par Reggae Lovers 06 » (description Eventbrite), même quand le compte Eventbrite est le bar", () => {
  assert.deepEqual(organisateursDuTexte('Une soirée présentée par Reggae Lovers 06.'), ['Reggae Lovers 06']);
  const html = '<p>Une soirée 100 % reggae.</p><br><p>Reggae Lovers 06 vous donne rendez-vous au Quartier du Poulpe.</p><p>Entrée : 10 € sur place</p><p>Une soirée présentée par Reggae Lovers 06.</p><p><strong>ONE LOVE, ONE PEOPLE !</strong></p>';
  assert.equal(organisateurDeLaDescription(html), 'Reggae Lovers 06');
  assert.equal(organisateurDeLaDescription('<p>Soirée 100 % reggae au bar.</p>'), '');
  assert.match(lire('src/api-billetteries.mjs'), /\/v3\/events\/\$\{id\}\/description\//);
});

test("organisateur écrit devant le compte du lieu : jamais « Panda Events @frigo.16 » ; la salle n'est pas le producteur (RFM Party 80)", () => {
  // Nom écrit : il garde le compte qui porte son nom, sinon aucun compte.
  assert.deepEqual(creditOrganisateur({ nom: 'Panda Events', compte: 'frigo.16', comptes: ['frigo.16'], nommes: ['pandaevents', 'le109nice'], lieu: 'Frigo 16' }), { organisateur: 'Panda Events', instagram: '' });
  assert.deepEqual(creditOrganisateur({ nom: 'Panda Events', compte: 'frigo.16', comptes: ['frigo.16', 'pandaevents06'], lieu: 'Frigo 16' }), { organisateur: 'Panda Events', instagram: 'pandaevents06' });
  assert.deepEqual(creditOrganisateur({ nom: 'Nightcore Music', compte: 'nightcore_musicoff', comptes: ['nightcore_musicoff'] }), { organisateur: 'Nightcore Music', instagram: 'nightcore_musicoff' });
  // Sans nom écrit : la salle n'est pas créditée quand la source nomme d'abord un autre compte.
  assert.deepEqual(creditOrganisateur({ compte: 'zenithdetoulon', comptes: ['zenithdetoulon'], nommes: ['rfmfrance', 'zenithdetoulon'], lieu: 'Zénith de Toulon', soiree: 'RFM PARTY 80 - LES 20 ANS !' }), { organisateur: '', instagram: '' });
  // Le club qui organise ses soirées reste crédité ; un compte d'artiste nommé d'abord ne lui retire rien.
  assert.deepEqual(creditOrganisateur({ compte: 'highclubnice', comptes: ['highclubnice'], nommes: ['highclubnice'], lieu: 'High Club', soiree: 'Take Control' }), { organisateur: '', instagram: 'highclubnice' });
  assert.deepEqual(creditOrganisateur({ compte: 'ledixhuit_nice', comptes: ['ledixhuit_nice'], nommes: ['bencartermusic', 'ledixhuit_nice'], lieu: 'Le Dix-Huit', soiree: 'Ben Carter' }), { organisateur: '', instagram: 'ledixhuit_nice' });
});

test("boutons : jamais un agrégateur concurrent (allevents.in, infoconcert.com) ; une fiche d'office de tourisme n'est pas « Réserver »", () => {
  const ae = 'https://allevents.in/nice/xmasroc/200028', ic = 'https://www.infoconcert.com/concerts/concert-harfaang-luzula-code-150-12-12-2026.html';
  assert.equal(lienSansAgregateur(ae, ['https://www.instagram.com/p/AbCdE12345/']), 'https://www.instagram.com/p/AbCdE12345/');
  assert.equal(lienSansAgregateur(ic, []), '');
  assert.equal(lienSansAgregateur(ae, [ic, 'https://www.castelroc.fr/agenda/xmasroc']), 'https://www.castelroc.fr/agenda/xmasroc');
  assert.equal(lienSansAgregateur('https://shotgun.live/fr/events/ben-carter', []), 'https://shotgun.live/fr/events/ben-carter');
  assert.equal(lienSansAgregateur('', ['https://www.instagram.com/p/AbCdE12345/']), '');
  assert.match(lire('src/site.mjs'), /!PAGE_GENERALE\.test\(o\.url\) && !AGREGATEUR\.test\(o\.url\)\)/);
  // Bandol : la fiche de l'office de tourisme n'est pas une billetterie (« Infos », pas « Réserver (gratuit) »).
  assert.equal(estPlateforme('https://provence-alpes-cotedazur.com/fiche/soirees-dj-8041695/'), false);
  assert.equal(estPlateforme('https://shotgun.live/fr/events/x'), true);
  const bandol = { nom: 'Soirées DJ du Village de Noël de Bandol', url: 'https://provence-alpes-cotedazur.com/fiche/soirees-dj-8041695/', prix: 0, offres: [] };
  // Contrôle terrain du 09/12/2026 : une fiche d'office de tourisme n'est pas non plus une billetterie (« Billets » seulement vers une
  // page de vente) : elle reste le lien « Infos » de la fiche (s.url).
  assert.equal(lienBilletDe(bandol), '');
});

test('actus : une actu dont l\'événement est passé sort de la une (9 décembre : Santa à la Playa le 5, Latino Party le 3)', () => {
  const now = new Date('2026-12-09T10:00:00Z');
  const santa = { titre: 'La Dinette : Santa à la Playa le 5 décembre', chapo: 'Soirée de Noël sur la plage le 5 décembre.', date: '2026-11-24T17:57:31+0000' };
  const latino = { titre: 'Latino Party au Bulldog Pompei Pub le 3 décembre 2026', chapo: 'Le jeudi 3 décembre 2026, avec le DJ Kenzo.', date: '2026-12-03T07:31:06+0000' };
  const nouvelAn = { titre: 'Rooftop du Nouvel An le 1er janvier 2027', chapo: '', date: '2026-12-08T10:00:00Z' };
  const sansDate = { titre: 'Carnaval Créole : une nouvelle vibe à Nice', chapo: '', date: '2026-12-08T09:00:00Z' };
  const raclette = { titre: 'Toulon Raclette Winter Festival – 11‑12 décembre', chapo: '', date: '2026-12-01T09:00:00Z' };
  assert.deepEqual(datesEvenementActu(santa), ['2026-12-05']);
  assert.deepEqual(datesEvenementActu(nouvelAn), ['2027-01-01']);
  assert.equal(actuPassee(santa, now), true);
  assert.equal(actuPassee(latino, now), true);
  assert.equal(actuPassee(nouvelAn, now), false);
  assert.equal(actuPassee(sansDate, now), false);
  assert.equal(actuPassee(raclette, now), false);
  assert.deepEqual(rangerActus([santa, nouvelAn, latino, sansDate], now).map((a) => a.titre), [nouvelAn, sansDate, santa, latino].map((a) => a.titre));
  // Sur les vraies actus du dépôt : aucune actu passée dans les 10 premières.
  const actus = JSON.parse(lire('contenus/actus.json')).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const r = filtrerActus(actus, { now }).actus;
  assert.ok(r.length > 10);
  for (const a of r.slice(0, 10)) assert.equal(actuPassee(a, now), false, a.titre);
  assert.match(lire('src/site.mjs'), /filtrerActus\(actusLues, \{ retirees: soireesRetirees\(soirees, now\), now \}\)/);
});

test("soirée sans affiche : l'image de sa propre publication Instagram (« PP1 Red Mill Night », Fac de Médecine) est son annonce", () => {
  const fac = { source: 'web', source_site: 'instagram', name: 'Soirée étudiante Fac de Médecine – High club', url: 'https://www.instagram.com/p/DgpN1idMezd/',
    image: 'https://scontent-iad6-1.cdninstagram.com/v/t51.82787-15/944730037_18117577187607553_3931861981922594563_n.jpg?stp=dst-jpg', instagram: ['highclubnice'] };
  assert.equal(imageDeSaPublication(fac), true);
  // Pas une publication (billetterie), ni une image d'ailleurs, ni un programme mis de côté.
  assert.equal(imageDeSaPublication({ ...fac, url: 'https://www.highclub.fr/event/x/' }), false);
  assert.equal(imageDeSaPublication({ ...fac, image: 'https://www.highclub.fr/wp-content/uploads/x.png' }), false);
  assert.equal(imageDeSaPublication({ ...fac, affiche_non_specifique: fac.image }), false);
  assert.match(lire('src/site.mjs'), /imageDeSaPublication\(e\) && !\(lu\?\.dates \|\| \[\]\)\.length/);
});
