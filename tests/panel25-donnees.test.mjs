// Panel tour 25 (simulé, 09/12/2026), lot DONNÉES-PAGES : chaque correction a son test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, copyFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SRC = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');

test('P1 Gare Croisette : le menu « La Carte » est refusé (nom et empreinte), un menu n\'est jamais une affiche', async () => {
  const { afficheRefusee, afficheEcartee, legendeDeMenu } = await import('../src/site.mjs');
  assert.equal(afficheRefusee('site/affiches/e05decddbc68.jpg'), true);
  const d = mkdtempSync(path.join(os.tmpdir(), 'menu-'));
  const autre = path.join(d, 'autrenom.jpg');
  copyFileSync(new URL('../site/affiches/e05decddbc68.jpg', import.meta.url), autre);
  assert.equal(afficheRefusee(autre), true, 'même image sous un autre nom');
  assert.equal(afficheEcartee(autre, 'Gare Croisette – Week of Parties'), true);
  // Légende de la publication d'où venait l'image.
  assert.equal(legendeDeMenu('LA CARTE EST SERVIE\n\nPinsas, planches et camembert au four,\nCocktails signatures ou mocktails fruités'), true);
  assert.equal(legendeDeMenu('NOUVEAU MENU\nà découvrir dès ce soir'), true);
  assert.equal(legendeDeMenu('Pizzas, planches, cocktails et desserts maison'), true);
  assert.equal(legendeDeMenu('GARE CROISETTE, LE MODE D’EMPLOI\n\nTu viens quand, tu te gares où ? Happy hour de 18h à 20h'), true, 'infos pratiques');
  // Une vraie annonce de soirée n'est pas un menu, même si elle parle de cocktails.
  assert.equal(legendeDeMenu('SAMEDI 13 DÉCEMBRE\nDJ set California Love de 22h à 4h, cocktails et planches au bar'), false);
  assert.equal(legendeDeMenu('Soirée Madonna avec drag-DJ set jusqu\'à 2h'), false);
});

test('P1 Gare Croisette : une image refusée par la vérification n\'est jamais reprise en secours pour la même soirée', async () => {
  const { noterRefusVerif, afficheEcartee } = await import('../src/site.mjs');
  const d = mkdtempSync(path.join(os.tmpdir(), 'verif-'));
  const f = path.join(d, 'abcdef123456.jpg');
  copyFileSync(new URL('../site/affiches/e58f9f3b571c.jpg', import.meta.url), f);
  assert.equal(afficheEcartee(f, 'Soirée test refus'), false);
  noterRefusVerif(f, 'Soirée test refus');
  assert.equal(afficheEcartee(f, 'Soirée test refus'), true, 'même fichier');
  const copie = path.join(d, 'copie-sous-autre-nom.jpg');
  copyFileSync(f, copie);
  assert.equal(afficheEcartee(copie, 'Soirée Test Refus'), true, 'même image sous un autre nom');
  assert.equal(afficheEcartee(copie, 'Une autre soirée du lieu'), false, 'elle peut rester l\'affiche d\'une autre soirée');
  // Câblage : la vérification note ses refus, et l'étape de secours (Instagram du lieu) les lit, menus exclus.
  assert.match(SRC, /if \(!ok\) noterRefusVerif\(fichier, e\.name\)/);
  const corps = SRC.slice(SRC.indexOf('async function imagesManquantes('), SRC.indexOf('function ressembleAffiche('));
  assert.match(corps, /!afficheEcartee\(deja\.fichier, s\.nom\)/);
  assert.match(corps, /afficheEcartee\(f, s\.nom\)\) continue;/);
  assert.match(corps, /!legendeDeMenu\(p\.c\)/);
});

test('P1 Jimmy\'z Nouvel An : une seule fiche, au Jimmy\'z (lieu nommé dans le texte), sans la fin d\'une saison', async () => {
  const { assainir, memeSoiree, fusionner, lieuNommeDansLeTexte } = await import('../src/recherche.mjs');
  const { uneSaison, soireesDuLieu } = await import('../src/sites-clubs.mjs');
  const saison = { source: 'site-club', name: "L'année 2027 s'annonce festive au Jimmy'z Monte-Carlo !", start: '2027-01-01T00:00:00.000Z', end: '2027-12-31T00:00:00.000Z', venue: 'Casino de Monte-Carlo', city: 'Monaco', address: "Jimmy'z Monte-Carlo 98000 Monaco", url: 'https://www.montecarlosbm.com/fr/agenda/programmation-saison-jimmyz-monte-carlo', price: null, confiance: 0.9 };
  const cerrone = { source: 'web', source_site: 'Shotgun', name: "Cerrone X Jimmy'Z MC - New Year's Eve", start: '2026-12-31T21:00:00.000Z', venue: "Jimmy'z Monte-Carlo", city: 'Monaco', url: 'https://shotgun.live/events/cerrone-x-jimmy-z-mc-new-year-s-eve', price: 55, confiance: 0.95, organisateur: 'Tantrüm' };
  // Le lieu cité dans le titre et l'adresse prime sur le lieu deviné.
  assert.equal(lieuNommeDansLeTexte(saison), "Jimmy'z Monte-Carlo");
  assert.equal(assainir(saison).venue, "Jimmy'z Monte-Carlo");
  assert.equal(lieuNommeDansLeTexte({ name: 'Soirée Madonna', venue: 'Gare Maritime', address: '12 rue Jean Jaurès, Cannes' }), '');
  assert.equal(lieuNommeDansLeTexte({ name: 'Cerrone au Jimmy\'z', venue: "Jimmy'z", address: "Jimmy'z Monte-Carlo 98000 Monaco" }), '');
  // Même lieu, même nuit, titre sans rien de propre à la soirée : une seule fiche, la plus complète.
  assert.equal(memeSoiree(assainir(cerrone), assainir(saison)), true);
  const f = fusionner([saison, cerrone]);
  assert.equal(f.length, 1);
  assert.equal(f[0].name, cerrone.name); assert.equal(f[0].price, 55); assert.equal(f[0].end, undefined);
  // Deux vraies soirées différentes du même club, la même nuit, restent deux fiches.
  assert.equal(memeSoiree(assainir({ ...cerrone, name: 'Cerrone', url: '' }), assainir({ ...cerrone, name: 'Bob Sinclar', url: '', start: '2026-12-31T23:30:00.000Z' })), false);
  // Une annonce de saison (plus de 14 jours) lue sur le site d'un club n'est jamais une soirée.
  assert.equal(uneSaison(saison), true);
  assert.equal(uneSaison(cerrone), false);
  assert.equal(typeof soireesDuLieu, 'function');
});

test('P1 Honey Club : un lieu qui a une soirée à venir n\'est jamais « fermé » ; la saison de la ville ne ferme pas tous ses lieux', async () => {
  const { reouverture, aUneSoireeAVenir, indexRecherche } = await import('../src/site.mjs');
  const S = { villes: { 'Juan-les-Pins': { de: '04-01', a: '10-15' } }, lieux: [{ nom: 'Le Pam Pam', ville: 'Juan-les-Pins', de: '04-01', a: '10-15' }] };
  const dec = new Date('2026-12-09T12:00:00Z');
  const honey = { nom: 'Honey Club', ville: 'Juan-les-Pins' };
  const soirees = [{ nom: 'Honey Club X Shafro', lieu: 'Honey Club', ville: 'Juan-les-Pins', debut: '2026-12-11T23:00:00.000Z' }];
  assert.equal(reouverture(honey, dec, S), '', 'la saison de la ville ne suffit pas');
  assert.equal(reouverture({ nom: 'Le Pam Pam', ville: 'Juan-les-Pins' }, dec, S), '04-01', 'lieu saisonnier connu');
  assert.equal(aUneSoireeAVenir(honey, soirees, dec), true);
  assert.equal(reouverture({ nom: 'Le Pam Pam', ville: 'Juan-les-Pins' }, dec, S, { soirees: [{ ...soirees[0], lieu: 'Le Pam Pam' }] }), '', 'une soirée à venir : jamais fermé');
  assert.equal(aUneSoireeAVenir({ nom: 'Honey Club', soirs: [['2026-12-11', 'minuit']] }, [], dec), true);
  assert.equal(aUneSoireeAVenir({ nom: 'Honey Club', soirs: [['2026-12-01', 'minuit']] }, [], dec), false);
  // Index de recherche : le Honey Club, avec ses soirées, n'a pas de date de réouverture.
  const idx = indexRecherche({ lieux: [{ ...honey, slug: 'honey-club-juan-les-pins', type: 'club' }], soirees });
  const h = idx.find((x) => x.n === 'Honey Club');
  assert.ok(h && !h.ro, JSON.stringify(h));
});

test('P2 organisateurs : casse lisible des noms en capitales, lieu crédité seulement quand la source est son site officiel', async () => {
  const { casseLisible, lieuSourceOfficielle, creditSoiree } = await import('../src/site.mjs');
  assert.equal(casseLisible('HONEY'), 'Honey');
  assert.equal(casseLisible('WADO'), 'Wado');
  assert.equal(casseLisible('LES TOCARDS'), 'Les Tocards');
  assert.equal(casseLisible('LE QUARTIER DU POULPE'), 'Le Quartier du Poulpe');
  assert.equal(casseLisible('BDE NICE'), 'BDE Nice');
  assert.equal(casseLisible('Gare Croisette Pop up'), 'Gare Croisette Pop up', 'un nom déjà en minuscules reste tel quel');
  // Showcase #5 lu sur le site de la MJC Picaud : la MJC est créditée (sa propre page de programme).
  const showcase = { source: 'web', source_site: 'MJC Picaud', name: 'Showcase #5 : Luzula / Venin Carmin / Code 150 / Harfaang', venue: 'MJC Picaud / Studio 13', city: 'Cannes', url: 'https://mjcpicaud.fr/concert/', instagram: ['mjcpicaud'] };
  assert.equal(lieuSourceOfficielle(showcase), 'MJC Picaud');
  assert.equal(creditSoiree(showcase).organisateur, 'MJC Picaud');
  // Rim'K et Piche à El Mediator (See Tickets) : la billetterie ne dit pas qui organise : rien d'inventé.
  const rimk = { source: 'web', source_site: 'See Tickets France', name: "Rim'K", venue: 'El Mediator', city: 'Perpignan', url: 'https://www.seetickets.com/fr/d/event/rim-k/el-mediator/10848201', instagram: [] };
  assert.equal(lieuSourceOfficielle(rimk), '');
  assert.equal(creditSoiree(rimk).organisateur, '');
  assert.equal(lieuSourceOfficielle({ venue: 'Le Dix-Huit', url: 'https://shotgun.live/events/x' }), '');
});

test('P2 /clubs-bars/ : type d\'après le nom (Club / Bar), aucune note interne visible dans aucune langue', async () => {
  const { typeDuNom, typeSelonNom, sansNoteInterne } = await import('../src/site.mjs');
  assert.equal(typeSelonNom({ nom: 'Down Town Club', type: 'bar' }), 'club');
  assert.equal(typeSelonNom({ nom: 'Up Town Bar', type: 'club' }), 'bar');
  assert.equal(typeSelonNom({ nom: 'Club 55', type: 'beach-club' }), 'beach-club', 'un beach club garde son type');
  assert.equal(typeSelonNom({ nom: 'Sky Bar', type: 'rooftop' }), 'rooftop');
  assert.equal(typeSelonNom({ nom: 'Le Bar Club', type: 'bar' }), 'bar', 'nom ambigu : rien ne change');
  assert.equal(typeSelonNom({ nom: 'Up Town Bar', type: 'club', typeEquipe: true }), 'club', 'l\'équipe (fiabilité haute) garde le dernier mot');
  assert.equal(typeDuNom('Le Kosma'), '');
  // Le Kosma : type corrigé à la source (club : « Kosma Live Club », boîte de nuit sur la carte).
  const M = JSON.parse(readFileSync(new URL('../contenus/lieux-manuels.json', import.meta.url), 'utf8')).lieux;
  assert.equal(M.find((l) => l.nom === 'Le Kosma').type, 'club');
  // Notes internes : jamais dans les données ni à l'écran, dans les 6 langues.
  for (const l of M) assert.doesNotMatch(String(l.description || ''), /selon privateaser|à confirmer/i, l.nom);
  for (const x of ['Bar à cocktails, karaoké (selon Privateaser ; ouverture actuelle à confirmer).', 'Cocktail bar (according to Privateaser; current opening to be confirmed).',
    'Bar di cocktail (secondo Privateaser; apertura attuale da confermare).', 'Bar de cócteles (según Privateaser; apertura actual por confirmar).',
    '鸡尾酒吧（根据Privateaser；当前开放时间待确认）', 'بار كوكتيل (حسب Privateaser؛ وقت الفتح الحالي غير مؤكد).']) assert.doesNotMatch(sansNoteInterne(x), /Privateaser|confirm|confer|待确认|غير مؤكد/, x);
  assert.equal(sansNoteInterne('Ouvert tous les soirs (en saison, d\'avril à septembre).'), 'Ouvert tous les soirs (en saison, d\'avril à septembre).');
  const T = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
  const { createHash } = await import('node:crypto');
  const k = createHash('sha1').update(M.find((l) => l.nom === 'Balancia Bar').description).digest('hex').slice(0, 12);
  for (const lang of ['en', 'it', 'es', 'zh', 'ar']) assert.ok(T[`${lang}|${k}`] && !/Privateaser/.test(T[`${lang}|${k}`]), lang);
});

test('P2 cartes de lieux : heure de fermeture comme dans la recherche, lieux de nuit avant les lounges qui ferment tôt', async () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const { TXT } = await import('../src/site-langues.mjs');
  const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
  const { statutLieu, texteStatutAvecFin } = new Function(`${tete}; return { statutLieu, texteStatutAvecFin };`)();
  const r = statutLieu({ plages: [{ j: [5], de: '23:00', a: '05:00' }] }, { jour: 5, min: 21 * 60, mmjj: '12-11' });
  assert.equal(texteStatutAvecFin(r, TXT.fr.js, 'fr'), `${TXT.fr.js.ouvreA.replace('{h}', '23h')} – 5h`);
  assert.match(texteStatutAvecFin(r, TXT.en.js, 'en'), /11 pm – 5 am$/);
  // Les cartes (accueil, /clubs-bars/, /manger-tard/) et la couche utilisent ce texte.
  assert.match(app, /let cls = r\.cls, txt = texteStatutAvecFin\(r, T, LG\);/);
  const { rangNuitLieu, fermetureMax } = await import('../src/site.mjs');
  assert.equal(fermetureMax([{ j: [5], de: '23:00', a: '05:00' }]), 29 * 60);
  assert.equal(fermetureMax([{ j: [5], de: '18:00', a: '00:30' }]), 24 * 60 + 30);
  assert.equal(rangNuitLieu({ type: 'lounge' }, { plages: [{ j: [5], de: '18:00', a: '00:30' }] }), 1, 'lounge qui ferme tôt');
  assert.equal(rangNuitLieu({ type: 'club' }, { plages: [] }), 0);
  assert.equal(rangNuitLieu({ type: 'bar' }, { plages: [{ j: [5], de: '20:00', a: '02:30' }] }), 0, 'bar de nuit');
});

test('P2 actus sans alcool mis en avant (Magnolia « avec champagne ») ; festivals hors saison en fin, un logo après les vrais visuels', async () => {
  const { sansAlcoolTexte, filtrerActus } = await import('../src/filtre-agenda.mjs');
  assert.equal(sansAlcoolTexte('Le Magnolia Café de Nice organise une soirée du Nouvel An le 31 décembre 2026 dès 18 h, avec champagne, créations spéciales et ambiance festive.'),
    'Le Magnolia Café de Nice organise une soirée du Nouvel An le 31 décembre 2026 dès 18 h, avec créations spéciales et ambiance festive.');
  assert.equal(sansAlcoolTexte("L'événement promet une ambiance élégante avec du champagne, des créations culinaires exclusives et une atmosphère festive."),
    "L'événement promet une ambiance élégante avec des créations culinaires exclusives et une atmosphère festive.");
  assert.equal(sansAlcoolTexte('Une carte incluant frites cheddar, pizzas, cocktails et champagne.'), 'Une carte incluant frites cheddar et pizzas.');
  assert.equal(sansAlcoolTexte('Cocktails et champagne à volonté. DJ set jusqu\'à 2h.'), 'DJ set jusqu\'à 2h.');
  assert.equal(sansAlcoolTexte('Soirée house avec DJ Greenhigh et tombola.'), 'Soirée house avec DJ Greenhigh et tombola.', 'rien à retirer : texte inchangé');
  // Les actus réelles : plus aucune mention de champagne ni de cocktails.
  const A = JSON.parse(readFileSync(new URL('../contenus/actus.json', import.meta.url), 'utf8'));
  const { actus } = filtrerActus(A, {});
  for (const a of actus) for (const x of [a.titre, a.chapo, ...a.paragraphes]) assert.doesNotMatch(String(x || ''), /champagne|cocktails?\b/i, x);
  // Festivals : en décembre, l'été passe après ; un logo après les vrais visuels.
  const { ordreFestivals, festivalEnSaison, visuelLogo } = await import('../src/site.mjs');
  const dec = new Date('2026-12-09T12:00:00Z');
  assert.equal(festivalEnSaison({ periode: 'fin mai / début juin' }, dec), false);
  assert.equal(festivalEnSaison({ periode: 'automne, hiver et printemps' }, dec), true);
  assert.equal(festivalEnSaison({ periode: "toute l'année" }, dec), true);
  assert.equal(visuelLogo({ image: 'https://festival-couleursurbaines.com/images/logo.webp' }), true);
  const l = [{ nom: 'Logo', periode: 'juin', image: 'https://x/logo.webp' }, { nom: 'Photo', periode: 'juillet', image: 'https://x/visuel.jpg' }, { nom: 'Hiver', periode: 'hiver' }];
  assert.deepEqual(ordreFestivals(l, (f) => !!f.image, dec).map((f) => f.nom), ['Hiver', 'Photo', 'Logo']);
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(src, /ete\.some\(\(f\) => festivalEnSaison\(f\)\) \|\| !blocAnnee \? `\$\{blocEte\}\$\{blocAnnee\}` : `\$\{blocAnnee\}\$\{blocEte\}`/);
});

test('P2 fiches avec Instagram seul : le site officiel du lieu connu dans nos fiches de lieux est montré, sinon rien d\'inventé', async () => {
  const { siteDeNosLieux, siteDuLieu } = await import('../src/filtre-agenda.mjs');
  const fiches = [{ nom: 'Le Kosma', ville: 'Nice', site: 'http://www.kosmaclub.com/' }, { nom: 'Honey Club', ville: 'Juan-les-Pins', site: 'https://linktr.ee/honey' }, { nom: 'High Club', ville: 'Nice', site: 'https://www.highclub.fr' }];
  assert.equal(siteDeNosLieux({ venue: 'Kosma', city: 'Nice' }, fiches), 'https://www.kosmaclub.com');
  assert.equal(siteDeNosLieux({ venue: 'Honey Club', city: 'Juan-les-Pins' }, fiches), '', 'page de liens : jamais');
  assert.equal(siteDeNosLieux({ venue: 'High Club', city: 'Cannes' }, fiches), '', 'autre ville : jamais');
  assert.equal(siteDeNosLieux({ venue: 'Gare Maritime de Cannes', city: 'Cannes' }, fiches), '', 'lieu inconnu : rien');
  const opts = { comptes: {}, lieux: {}, confirmes: () => [], fiches };
  assert.equal(siteDuLieu({ name: 'X', venue: 'High club', city: 'Nice', url: 'https://www.instagram.com/p/x/' }, opts).site_lieu, 'https://www.highclub.fr');
  assert.equal(siteDuLieu({ name: 'X', venue: 'High club', city: 'Nice', offres: [{ url: 'https://shotgun.live/events/x' }] }, opts).site_lieu, undefined, 'billetterie connue : inutile');
});

test('P1 Gare Croisette : le nom du compte cité par toutes ses publications ne prouve pas qu\'une publication annonce la soirée', async () => {
  const { horsCompte, titreHorsCompte, titreCiteSoiree, motsCitesSoiree } = await import('../src/site.mjs');
  const s = { nom: 'Gare Croisette – Week of Parties', lieu: 'Gare Maritime de Cannes', ville: 'Cannes' };
  assert.equal(titreHorsCompte(titreCiteSoiree(s), 'garecroisette'), '');
  assert.deepEqual(horsCompte(motsCitesSoiree(s), 'garecroisette'), ['week', 'parties']);
  assert.equal(titreHorsCompte('pony pony run run', 'stockfish_nice'), 'pony pony run run');
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(src, /const mots = horsCompte\(motsCitesSoiree\(s\), compte\);/);
  assert.match(src, /titre = titreHorsCompte\(titreCiteSoiree\(s\), compte\);/);
});
