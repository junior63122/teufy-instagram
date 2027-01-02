// Panel simulé, tour 17 (09/12/2026), lot données : cas réels relevés par le panel. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourcesVivantes, agregateurSeul, sourceOfficielle, nettoyerSoirees, fusionnerMemeNuit } from '../src/qualite-soirees.mjs';
import { texteDeProgramme, afficheLueProgramme } from '../src/affiches-dates.mjs';
import { affichesPrises, marquerProgrammes, afficheEstProgramme, pourTests, imagePartage } from '../src/site.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const AFF = (n) => new URL(`../site/affiches/${n}.jpg`, import.meta.url).pathname;

// Données relevées le 09/12/2026 (contenus/billetteries.json, evenements-web.json).
const XMASROC = { source: 'allevents', name: 'XMASROC – House × Tech House au Castelroc', start: '2026-12-19T18:30:00.000Z', end: '2026-12-20T02:00:00.000Z', venue: 'Castelroc', city: 'Monaco City', url: 'https://allevents.in/monaco-city/xmasroc-house-×-tech-house-au-castelroc/100002005969601076', price: 17.18, tags: [], description: 'La soirée de Noël house et tech house sur le Rocher, avec Diego (CO), Arkitek et Nico Farow.' };
const SHOWCASE = { source: 'web', name: 'Showcase #5 : Luzula / Venin Carmin / Code 150 / Harfaang', start: '2026-12-12T22:00:00.000Z', venue: 'MJC Picaud / Studio 13', city: 'Cannes', url: 'https://www.infoconcert.com/concerts/concert-harfaang-luzula-code-150-venin-carmin-cannes-1972419', lien_verifie: 'https://www.infoconcert.com/concerts/concert-harfaang-luzula-code-150-venin-carmin-cannes-1972419', source_site: 'cannes.com', price: 10, offres: [{ plateforme: 'infoconcert.com', url: 'https://www.infoconcert.com/concerts/concert-harfaang-luzula-code-150-venin-carmin-cannes-1972419', prix: 10 }] };
const COPAINS = { source: 'web', name: "Les Copains d'Abord", start: '2026-12-10T22:59:00.000Z', venue: 'High Club', url: 'https://www.highclub.fr/agenda/les-copains-dabord/', lien_verifie: 'https://www.highclub.fr/agenda/les-copains-dabord/', source_site: 'highclub.fr', price: 0, offres: [{ plateforme: 'highclub.fr', url: 'https://www.highclub.fr/agenda/les-copains-dabord/', prix: 0 }] };

test("régression du tour 16 : une soirée connue seulement par un agrégateur sort de l'agenda (XMASROC, « dès 17,18 € » sans source)", () => {
  assert.equal(agregateurSeul(XMASROC), true);
  const { soirees, retirees } = sourcesVivantes([XMASROC]);
  assert.equal(soirees.length, 0);
  assert.deepEqual(retirees.map((x) => x.name), [XMASROC.name]);
  // Même chemin dans la vraie chaîne de nettoyage (src/sources.mjs → nettoyerSoirees).
  assert.ok(!nettoyerSoirees([XMASROC]).some((e) => /xmasroc/i.test(e.name)));
});

test("régression du tour 16 : jamais un prix d'agrégateur sans source affichée (Showcase #5 : « dès 10 € » + « Billets pas encore annoncés »)", () => {
  const { soirees } = sourcesVivantes([SHOWCASE]);
  assert.equal(soirees.length, 1);
  const s = soirees[0];
  assert.equal(s.price, null);
  assert.ok(s.offres.every((o) => o.prix == null));
  // Le site source nommé par la collecte est affiché (« Source : cannes.com »), sans lien inventé.
  assert.deepEqual(sourceOfficielle(s), { nom: 'cannes.com', url: '' });
});

test("une soirée avec un vrai lien (page du lieu, billetterie) ne change pas : ni retirée, ni prix retiré, ni ligne « Source » en plus", () => {
  const { soirees, retirees } = sourcesVivantes([COPAINS]);
  assert.equal(retirees.length, 0);
  assert.equal(soirees[0], COPAINS);
  assert.equal(sourceOfficielle(COPAINS), null);
  // Lien agrégateur + vraie billetterie : la billetterie suffit, la soirée reste entière.
  const mixte = { ...SHOWCASE, offres: [...SHOWCASE.offres, { url: 'https://shotgun.live/fr/events/showcase-5', prix: 10 }] };
  assert.equal(agregateurSeul(mixte), false);
  assert.equal(sourcesVivantes([mixte]).soirees[0].price, 10);
  // Soirée saisie à la main : jamais retirée.
  assert.equal(agregateurSeul({ ...XMASROC, manuel: true }), false);
});

test("« PP1 Red Mill Night » : une affiche déjà prise (même image sous un autre nom de fichier) n'est pas redonnée aux Copains d'Abord", () => {
  // site/affiches/feed1805d05b.jpg (publication de la soirée Fac de Médecine) et fecf45aea512.jpg (même image relevée sur
  // l'Instagram du High Club pour le 10/12) : même contenu. Prise deux fois, elle passait pour le « Programme du mois de High Club ».
  const { dejaPrise, prendre } = affichesPrises([{ affiche: 'site/affiches/feed1805d05b.jpg' }]);
  assert.equal(dejaPrise('site/affiches/fecf45aea512.jpg'), true);
  assert.equal(dejaPrise('site/affiches/3990def1fe5a.jpg'), false);
  prendre('site/affiches/3990def1fe5a.jpg');
  assert.equal(dejaPrise('site/affiches/3990def1fe5a.jpg'), true);
});

test("DJ K-NET du 13/12 : la couverture de reel « /DÉCEMBRE prog, DJS/ BEFORE & AFTER » est un programme (texte lu sans IA), jamais l'image donnée à Google", () => {
  assert.equal(afficheLueProgramme(AFF('b7f9e0bbbdc3')), true); // couverture de reel des afters de L'Antre
  assert.equal(afficheLueProgramme(AFF('a0aa55533fed')), true); // même programme recadré sur « dim.13/AFTER DJ K-NET »
  const knet = { id: 'dj-k-net-after-berlin-techno-2026-12-13', nom: 'DJ K-NET (after) - Berlin Techno', debut: '2026-12-13T04:00:00.000Z', jour: '2026-12-12', lieu: "L'Antre", ville: 'Nice', zone: 'cote', offres: [], prix: 10, affiche: 'site/affiches/b7f9e0bbbdc3.jpg' };
  marquerProgrammes([knet]); // une seule soirée porte l'image : c'est son texte qui la reconnaît
  assert.equal(knet.programme, true);
  assert.equal(afficheEstProgramme(knet), true);
  assert.ok(!(pourTests.jsonEvent(knet, 'fr').image || []).some((u) => u.endsWith(knet.affiche))); // au plus la vraie photo du lieu
  assert.notEqual(imagePartage(knet), knet.affiche);
});

test("Gare Croisette : le visuel « 10 → 13 décembre, PROGRAMMATION » est un programme (hors de la une), pas une affiche de soirée", () => {
  assert.equal(afficheLueProgramme(AFF('e58f9f3b571c')), true);
  const gare = { id: 'gare-croisette-week-of-parties-2026-12-10', nom: 'Gare Croisette – Week of Parties', debut: '2026-12-10T17:00:00.000Z', jour: '2026-12-10', lieu: 'Gare Maritime de Cannes', ville: 'Cannes', zone: 'cote', offres: [], affiche: 'site/affiches/e58f9f3b571c.jpg' };
  marquerProgrammes([gare]);
  assert.equal(gare.programme, true);
});

test("détection du programme par le texte : vraies affiches de soirée jamais prises pour un programme", () => {
  // Affiches d'une seule soirée lues par Tesseract (cache contenus/affiches-dates-lues.json).
  for (const f of ['3990def1fe5a' /* Roots Reggae Vibes */, 'feed1805d05b' /* PP1 Red Mill Night */]) assert.equal(afficheLueProgramme(AFF(f)), false, f);
  assert.equal(texteDeProgramme('PROGRESSIVE PSYTRANCE\nSHAI HULUD\nsamedi 12 décembre'), false);
  assert.equal(texteDeProgramme('Roots Reggae Vibes\nau programme : Marcus Davidson et Wax Digga'), false);
  assert.equal(texteDeProgramme('WEEK/2\njeu.10/BEFORE\nven.11/BEFORE\nsam.12/AFTER\ndim.13/AFTER'), true);
  assert.equal(texteDeProgramme(''), false);
  // 20/12/2026 : programme annoncé pour plus tard sur l'affiche d'une seule soirée (Area Tahiti Eve, 31/12) ; un vrai programme reste reconnu.
  assert.equal(texteDeProgramme('JEUDI 31 DECEMBRE 2026\nAREA TAHITI EVE\nRestez connectés : Le programme et les détails arrivent lundi matin.'), false);
  assert.equal(texteDeProgramme('Le programme sera dévoilé bientôt'), false);
  assert.equal(texteDeProgramme('PROGRAMME DE DÉCEMBRE\n12 Nightcore\n19 Wado'), true);
  // Toutes les lectures en cache : aucune affiche d'une seule soirée ne passe pour un programme (plafond fixé).
  const lues = JSON.parse(lire('contenus/affiches-dates-lues.json'));
  // Les couvertures de la série « prog / DJS / BEFORE & AFTER » de L'Antre (une par date, même en-tête de programme mensuel, comme
  // a0aa55533fed ci-dessus) sont des programmes voulus : le robot en ajoute à chaque nouvelle date (57a270f68d38 le 09/12/2026).
  const serieAntre = (v) => /DJS\s*\/\s*BEFORE\s*&\s*AFT/i.test(v); // « prog » est parfois mal lu (« )26 »), « AFTER » aussi (« AFT, », couverture 3db488fa29c4 du 03/01/2027, vérifiée à l'œil le 01/01/2027)
  const progs = Object.entries(lues).filter(([, v]) => typeof v === 'string' && texteDeProgramme(v) && !serieAntre(v)).map(([k]) => k.split('|')[0]);
  for (const f of progs) assert.ok(['e58f9f3b571c.jpg', '985fa1d8f565.jpg', 'a0aa55533fed.jpg', 'b7f9e0bbbdc3.jpg', '130948a12e76.jpg' /* 2e copie du programme Gare Croisette 10 → 13 décembre, vérifiée à l'œil le 10/12 */, '094c2b28a2a4.jpg' /* « Programme de la semaine du 23.12 au 26.12 », vrai programme vérifié à l'œil le 24/12 */, 'f115cca07e42.jpg' /* « Programme de la semaine, du 23.12 au 26.12 », vrai programme vérifié à l'œil le 23/12/2026 */, '7489ec563d5e.jpg' /* programme Gare Croisette 17 → 20 décembre, vérifié à l'œil le 15/12 */, 'c3daa1351dbc.jpg' /* programme Gare Croisette 26 décembre → 2 janvier, vérifié à l'œil le 20/12 */, 'b639aec02301.jpg' /* « Programme de la semaine du 23.12 au 26.12 » (Barracuda Cannes), vérifié à l'œil le 21/12 */, '3a4f20180174.jpg' /* 2e copie du programme Gare Croisette 26 décembre → 2 janvier, vérifiée à l'œil le 21/12 */, '3c81fc43b9cb.jpg' /* couverture « Programme de la semaine » (boule à facettes de Noël), vérifiée à l'œil le 21/12 */, '3bdce4163f51.jpg' /* 2e copie du « Programme de la semaine du 23.12 au 26.12 » (Barracuda Cannes, même fichier que b639aec02301), vérifiée à l'œil le 21/12 */, '747eb9a952c8.jpg' /* programme Gare Croisette « 26 Déc. → 2 Janv. PROGRAMMATION », vérifié à l'œil le 27/12/2026 */, 'efefc74d50f6.jpg' /* « Programme de la semaine du 30.12 au 02.01 », vrai programme vérifié à l'œil le 28/12/2026 */, 'f9f36f0c40a0.jpg' /* 3e copie du programme Gare Croisette « 26 Déc. → 2 Janv. PROGRAMMATION », vérifiée à l'œil le 30/12/2026 */, '2493125300cc.jpg' /* couverture de la série « *2027 prog /JANVIER DJS/ BEFORE & AFTER » de L'Antre (sam. 02, Moussayon et Baltaz'art) : « DJS/ » mal lu par Tesseract, donc hors du filtre serieAntre ; vérifiée à l'œil le 01/01/2027 */, 'ae5e8cfecb59.jpg' /* « MOVIDA // HOUSE MUSIC January '27 Line-Up », vrai programme du mois (un DJ par soir), vérifié à l'œil au contrôle terrain du 02/01/2027 */].includes(f), `programme inattendu : ${f}`);
  assert.equal(serieAntre('Roots Reggae Vibes\nau programme : Marcus Davidson'), false); // une vraie affiche ne passe pas pour la série
});

test("réveillons relus sur la publication officielle du lieu (Twiga, Bulldog Pompei) : dans l'agenda, sans prix ni heure inventés", () => {
  const man = JSON.parse(lire('evenements-manuels.json'));
  // Tour 18 : Twiga retiré (dîner-spectacle illustré par des verres de vin, et la fusion reprenait un prix et une heure
  // sans source). Il ne doit plus revenir par la saisie manuelle.
  const twiga = man.find((e) => /twiga/i.test(e.venue)), bull = man.find((e) => /bulldog/i.test(e.venue));
  assert.equal(twiga, undefined);
  assert.ok(bull);
  assert.equal(bull.url, 'https://www.instagram.com/p/DgfrwN_oLsy/');
  assert.equal(bull.price, null);
  assert.match(bull.start, /^2026-12-31T22:00/);
  // Fusion avec l'annonce de la recherche web (confiance 0,8, « 100 € » sans source) : la saisie de l'équipe l'emporte, prix vide gardé.
  const web = { source: 'web', name: 'Twiga Monte-Carlo – Étoile Dinner Show', start: '2026-12-31T19:00:00.000Z', venue: 'Twiga Monte-Carlo', city: 'Monaco', url: 'https://www.twigaworld.com', price: 100, confiance: 0.8 };
  const fixe = { name: "New Year's Eve : Étoile Dinner Show", venue: 'Twiga Monte-Carlo', city: 'Monaco', url: 'https://www.instagram.com/p/Dgft_sWBVwC/', price: null, heure_inconnue: true }; // fixture (entrée retirée des données au tour 18)
  const m = { ...fixe, source: 'teufy', start: '2026-12-31T19:00:00.000Z', manuel: true };
  const [x, ...reste] = fusionnerMemeNuit([web, m]);
  assert.equal(reste.length, 0);
  assert.equal(x.name, fixe.name);
  assert.equal(x.source, 'teufy');
  assert.equal(x.price, null);
});

test("régression du tour 16 (organisateurs Google 55 → 49) : le premier compte nommé, s'il est vérifié, est crédité à la place du lieu", async () => {
  const { creditOrganisateur, compteVerifie } = await import('../src/organisateur-texte.mjs');
  // Mungo's Hi-Fi au 109 : la source nomme « pandaevents » puis le lieu ; corrigé en @pandaevents06 (vérifié : « Panda Events »,
  // cité dans la bio de @frigo.16).
  assert.deepEqual(compteVerifie('pandaevents'), { compte: 'pandaevents06', nom: 'Panda Events' });
  assert.deepEqual(creditOrganisateur({ compte: 'le109_officiel', comptes: ['le109_officiel'], nommes: ['pandaevents', 'le109_nice', 'le109nice'], compteLieu: 'le109_officiel', lieu: 'Le 109', soiree: "Mungo's Hi Fi" }),
    { organisateur: 'Panda Events', instagram: 'pandaevents06' });
  // Nouvel An Je Dis Techno à Kosma : « kosma_club » est le lieu (corrigé en @kosma.liveclub) : le lieu reste crédité.
  assert.deepEqual(creditOrganisateur({ compte: 'kosma.liveclub', comptes: ['kosma.liveclub'], nommes: ['kosma_club', 'jedistechno', 'je_dis_techno_nice'], compteLieu: 'kosma.liveclub', lieu: 'KOSMA - Live Club', soiree: 'Nouvel An : Je Dis Techno + After' }),
    { organisateur: '', instagram: 'kosma.liveclub' });
  // RFM Party 80 (« rfmfrance », non vérifié) : ni la salle ni un compte non vérifié (règle du tour 16 gardée).
  assert.deepEqual(creditOrganisateur({ compte: 'zenithdetoulon', comptes: ['zenithdetoulon'], nommes: ['rfmfrance', 'zenithdetoulon'], compteLieu: 'zenithdetoulon', lieu: 'Zénith de Toulon', soiree: 'RFM PARTY 80' }),
    { organisateur: '', instagram: '' });
  assert.equal(compteVerifie('directoproductions'), null);
});

test("ancienne fiche « Nouvel An 2027 » (Nice) : jamais renvoyée vers « 2027 New Year Party » du Bulldog Pompei pour la seule année en commun", async () => {
  const { cibleRedirection } = await import('../src/site.mjs');
  const villeDe = new Map([['2027-new-year-party-2026-12-31', 'Nice']]);
  assert.equal(cibleRedirection('nouvel-an-2027-2026-12-31', { faites: ['2027-new-year-party-2026-12-31'], villeDe, ville: 'Nice' }), 'nouvel-an/');
  assert.equal(cibleRedirection('nice-new-year-s-eve-2026-2027-2026-12-31', { faites: ['2027-new-year-party-2026-12-31'], villeDe, ville: 'Nice' }), 'nouvel-an/');
});

test("Aztek X Club Sonore X Playa Chica : le lieu associé dans le titre reste crédité ; « @ Casino de Beaulieu » (simple lieu) ne suffit pas", async () => {
  const { creditOrganisateur } = await import('../src/organisateur-texte.mjs');
  assert.deepEqual(creditOrganisateur({ compte: 'playachica_official', comptes: ['playachica_official'], nommes: ['aztek_music', 'clubsonore_frenchriviera', 'playachica_mandelieu'], compteLieu: 'playachica_official', lieu: 'Playa Chica', soiree: 'Aztek X Club Sonore X Playa Chica - New Year Eve 31.12' }),
    { organisateur: '', instagram: 'playachica_official' });
  assert.deepEqual(creditOrganisateur({ compte: 'casinodebeaulieu', comptes: ['casinodebeaulieu'], nommes: ['glofadproduction', 'charbellmusic', 'casinodebeaulieu'], compteLieu: 'casinodebeaulieu', lieu: 'Casino de Beaulieu', soiree: 'Nice | Char Bell | 11 December @ Casino De Beaulieu Char Bell' }),
    { organisateur: '', instagram: '' });
});

test("plancher des images données à Google : une soirée sans affiche à elle (ou avec le programme du lieu) donne la vraie photo de son lieu", async () => {
  const { imageLdDuLieu } = await import('../src/site.mjs');
  const base = { id: 'aztek-x-club-sonore-x-playa-chica-new-year-eve-31-12-2026-12-31', nom: 'Aztek X Club Sonore X Playa Chica - New Year Eve 31.12', debut: '2026-12-31T18:00:00.000Z', jour: '2026-12-31', lieu: 'Playa Chica', ville: 'Mandelieu-la-Napoule', zone: 'cote', offres: [] };
  // Adapté au panel tour 26 : seule une photo VÉRIFIÉE à l'œil sert (celle de Playa Chica n'est pas validée : gobelet, foule) ; même intention.
  const avecPhoto = { ...base, photoLieu: 'site/lieux/skyfallinkingdom-couv.jpg' };
  assert.match(pourTests.jsonEvent(avecPhoto, 'fr').image?.[0] || '', /site\/lieux\/skyfallinkingdom-couv\.jpg$/);
  assert.equal(imageLdDuLieu({ ...base, photoLieu: 'site/lieux/playachica_official-couv3.jpg' }).image, undefined, 'photo non vérifiée : jamais donnée à Google');
  assert.deepEqual(imageLdDuLieu(avecPhoto).image, pourTests.jsonEvent(avecPhoto, 'fr').image);
  // Programme du lieu en affiche : jamais lui, la photo du lieu à la place.
  const prog = { ...avecPhoto, affiche: 'site/affiches/b7f9e0bbbdc3.jpg', afficheProgramme: true };
  marquerProgrammes([prog]);
  assert.match(pourTests.jsonEvent(prog, 'fr').image?.[0] || '', /site\/lieux\//);
  // Une vraie affiche passe toujours devant la photo du lieu.
  const vraie = { ...avecPhoto, id: 'roots', affiche: 'site/affiches/3990def1fe5a.jpg' };
  marquerProgrammes([vraie]);
  assert.match(pourTests.jsonEvent(vraie, 'fr').image[0], /site\/affiches\/3990def1fe5a\.jpg$/);
});

test('panel17 (coordination) : légende d\'un programme sans « du mois » (un programme peut couvrir une semaine, Gare Croisette)', async () => {
  const { texteAfficheProgramme } = await import('../src/qualite-soirees.mjs');
  assert.equal(texteAfficheProgramme('Gare Croisette'), 'Programme de Gare Croisette');
  assert.doesNotMatch(texteAfficheProgramme("L'Antre"), /du mois/);
});
