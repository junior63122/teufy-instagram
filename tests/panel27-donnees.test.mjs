// Panel tour 27, lot DONNÉES : un test par point (zone couverte, Mungo's HI FI, organisateurs, casse des titres, Kosma et alcool,
// soirées gratuites d'abord).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteOfficielLieu, sansContradictionTete, lienOrganisateur, lieuProgramme, nomOrgaUnifie, casseTitre, sansAlcoolLieu, musiqueLieu, HORS_ZONE } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = readFileSync(path.join(ROOT, 'src/site.mjs'), 'utf8');

test('panel27 1 : la page /clubs-bars/ ne promet aucune ville hors zone (Montpellier)', () => {
  const hero = site.match(/p: esc\(tr\("(Boîtes de nuit, bars, rooftops[^"]+)"\)\)/)?.[1];
  assert.ok(hero, 'accroche de /clubs-bars/ trouvée');
  assert.ok(!HORS_ZONE.test(hero), hero);
  assert.match(hero, /Côte d'Azur, de Monaco et du Var/);
});

test('panel27 2 : un lien de bio vers la page d\'une soirée n\'est jamais le « Site du lieu »', () => {
  assert.equal(siteOfficielLieu({ site: 'https://www.panda-events.com/evenement/halloween-inter-campus/' }), '');
  assert.equal(siteOfficielLieu({ site: 'https://www.exemple.fr/events/soiree-du-12/' }), '');
  assert.equal(siteOfficielLieu({ site: 'https://www.kosmaclub.com' }), 'https://www.kosmaclub.com');
  assert.equal(siteOfficielLieu({ site: 'https://www.highclub.fr/' }), 'https://www.highclub.fr/');
  assert.match(site, /siteLieu: siteOfficielLieu\(\{ site: e\.site_lieu \}\)/);
});

test('panel27 2 : une phrase qui contredit le prix ou l\'heure de la tête de fiche est retirée (Mungo\'s HI FI)', () => {
  const s = { prix: 15, offres: [{ prix: 15 }], debut: '2026-12-12T19:00:00.000Z' };
  const t = 'Mungo’s Hi Fi est une soirée « sound system ». Le tarif est de 12,49 € et la soirée démarre à 22 h. Le club est réputé.';
  assert.equal(sansContradictionTete(t, s), 'Mungo’s Hi Fi est une soirée « sound system ». Le club est réputé.');
  assert.equal(sansContradictionTete('La soirée démarre à 20h. Billets à 15 €.', s), 'La soirée démarre à 20h. Billets à 15 €.');
  assert.equal(sansContradictionTete('Prévente 10 €, sur place 15 €.', { ...s, offres: [{ prix: 10 }, { prix: 15 }] }), 'Prévente 10 €, sur place 15 €.');
  assert.equal(sansContradictionTete('Le tarif est de 12 €.', { debut: s.debut }), 'Le tarif est de 12 €.', 'aucun prix connu : rien à comparer');
  assert.match(site, /x\.description = sansContradictionTete\(x\.description, x\)/);
});

test('panel27 3 : sans organisateur, la fiche dit « Au programme de <lieu> » même hors de la base des lieux', () => {
  const s = { nom: "Rim'K", lieu: 'El Mediator', ville: 'Perpignan', jour: '2026-12-18' };
  const html = lienOrganisateur({ t: TXT.fr, s, L: null });
  assert.match(html, /Tu organises cette soirée \?/); // panel tour 31 : le lieu est déjà sur la carte, pas d'étiquette « Au programme de » vide
  assert.doesNotMatch(html, /non précisé/);
  assert.equal(lieuProgramme({ lieu: 'Nice', ville: 'Nice' }), '');
  assert.equal(lieuProgramme({ lieu: '12 rue de France', ville: 'Nice' }), '');
  assert.match(lienOrganisateur({ t: TXT.fr, s: { nom: 'X', lieu: '', ville: 'Nice' } }), /Organisateur non précisé/);
});

test('panel27 3 : un organisateur s\'écrit d\'une seule façon ; plus de « portée par @pseudo »', () => {
  assert.equal(nomOrgaUnifie("Soweto L'esprit & Privilux"), "Soweto L'Esprit & Privilux");
  assert.equal(nomOrgaUnifie('High Club Nice'), 'High Club');
  assert.equal(nomOrgaUnifie('Gare Croisette Pop up'), 'Gare Croisette');
  assert.equal(nomOrgaUnifie('High Club Records'), 'High Club Records');
  assert.doesNotMatch(site, /portée par \$\{s\.organisateur \|\| `@\$\{s\.instagram\}`\}/);
});

test('panel27 5 : casse propre des titres sans changer les mots', () => {
  assert.equal(casseTitre("NEW Year's EVE La compil' Hits 90s 2000s"), "New Year's Eve La compil' Hits 90s 2000s");
  assert.equal(casseTitre('Nye See You In 2027 : Ambre Ballester B2B Ugo Puccinelli'), 'NYE See You In 2027 : Ambre Ballester B2B Ugo Puccinelli');
  assert.equal(casseTitre("Cerrone X Jimmy'Z MC - New Year's Eve"), "Cerrone × Jimmy'z MC - New Year's Eve"); // panel tour 28 : « X » seul entre deux noms → « × »
  assert.equal(casseTitre('Kompa Raboday'), 'Kompa Raboday');
  assert.equal(casseTitre('RFM Party 80'), 'RFM Party 80');
});

test('panel27 6 : descriptions de lieux sans alcool mis en avant ; plus de prix des verres ; styles d\'après les soirées', () => {
  assert.equal(sansAlcoolLieu("Ce bar d'ambiance est réputé pour sa large sélection de gins, ses cocktails créatifs et ses déclinaisons de Spritz. Il propose une atmosphère décontractée."), 'Il propose une atmosphère décontractée.');
  assert.equal(sansAlcoolLieu('Bar cabaret gay‑friendly proposant cocktails, karaoké, drag‑shows et animations nocturnes.'), 'Bar cabaret gay‑friendly proposant karaoké, drag‑shows et animations nocturnes.');
  assert.equal(sansAlcoolLieu('Club techno du port, ouvert jusqu\'à 5 h.'), 'Club techno du port, ouvert jusqu\'à 5 h.');
  assert.doesNotMatch(site, /tr\('Verres'\)/);
  const infos = JSON.parse(readFileSync(path.join(ROOT, 'contenus/partenaires-infos.json'), 'utf8'));
  for (const v of Object.values(infos)) if (v?.nom === 'Up Town Bar' && v.fiche) assert.doesNotMatch(`${v.fiche.description} ${v.fiche.date_raison}`, /gin|spritz|cocktail/i);
  for (const v of Object.values(infos)) if (v?.nom === 'Le Kosma' && v.fiche) assert.match(v.fiche.description, /techno/i);
  assert.match(musiqueLieu({ styles: 'Musique live · Disco' }, { stylesSoirees: ['techno'] }), /Musique live · Disco · Techno \(d'après ses soirées\)/);
  assert.equal(musiqueLieu({ styles: 'Techno · House' }, { stylesSoirees: ['techno'] }), 'Techno · House');
});

test('panel27 7 : /soirees-gratuites/ ouvre sur les soirées gratuites, puis les petits prix sous leur titre', () => {
  assert.match(site, /slug: 'soirees-gratuites'[\s\S]{0,400}gratuitesDabord: true/);
  assert.match(site, /tr\('Entrée gratuite'\)[\s\S]{0,400}tr\('Petits prix \(10 € ou moins\)'\)/);
});
