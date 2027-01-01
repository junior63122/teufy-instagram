// Panel simulé, tour 21 (09/12/2026), lot données : cas réels relevés par le panel. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alcoolSujet, horsSoiree, stylesVerifies } from '../src/filtre-agenda.mjs';
import { reporterTexteComplet, cacheEventbriteAGarder } from '../src/sources.mjs';
import { lieuEnTeteDuTitre, organisateurDeLaSoiree, organisateurNonPrecise } from '../src/organisateur-texte.mjs';
import { billetterieCitee } from '../src/qualite-soirees.mjs';
import { photoValideeDuCompte, adressesAPhotographier, photoLieuValidee, photoLieuRefusee, photoLieuPourSoiree } from '../src/photos-lieux.mjs';
import { creditSoiree, bandeauPhotoAdresse } from '../src/site.mjs';

const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');

test('1. alcool : une dégustation de whisky, de vin, une soirée de marque ou chez un caviste n’est pas une soirée', () => {
  const balvenie = { name: 'Soirée The Balvenie & The Whisky Shop Cannes', venue: 'The Whisky Shop Cannes', city: 'Cannes', start: '2026-12-17T18:00:00.000Z', end: '2026-12-17T20:00:00.000Z', price: 35, tags: [],
    description: 'Une soirée en personne pour découvrir les whiskies The Balvenie avec The Whisky Shop Cannes, dans une ambiance conviviale.' };
  assert.equal(alcoolSujet(balvenie), true);
  assert.equal(horsSoiree(balvenie), true);
  assert.equal(alcoolSujet({ name: 'Blind Wine Tasting of 6 Local Wines – Nice Experience', venue: 'La pêche à la vigne', description: 'Discover 6 local wines in a fun blind tasting experience.' }), true);
  assert.equal(alcoolSujet({ name: 'Dégustation de Whisky Privée à CANNES', venue: 'The Whisky Shop Cannes' }), true);
  assert.equal(alcoolSujet({ name: 'SOIRÉE PICON', venue: 'Barrio Chicago', description: 'La soirée Picon te fait découvrir un cocktail créatif.' }), true);
  // Une vraie soirée dans un bar, un bar à vins ou une cave à musique reste.
  assert.equal(alcoolSujet({ name: 'Dj Set - Karl Zen K', venue: 'Mama Shelter Nice', description: 'Il s’empare des platines pour distiller un mix festif entre house et nu-disco.' }), false);
  assert.equal(alcoolSujet({ name: 'Techno Night', venue: 'Le Bar à Vins', description: 'DJ set techno toute la nuit.' }), false);
  assert.equal(alcoolSujet({ name: 'Jazz à la Cave', venue: 'La Cave Romagnan', description: 'Concert live dans la cave à musique.' }), false);
  assert.equal(alcoolSujet({ name: "New Year's Party", venue: "L'Usine concept store", description: 'Accès soirée + 1 boisson. Menu : 1 coupe de prosecco et 1 verre de vin.' }), false);
  assert.equal(alcoolSujet({ name: 'Twiga Monte-Carlo – Étoile Dinner Show', venue: 'Twiga Monte-Carlo', description: 'Dîner spectacle et DJ.' }), false);
});

test('2. Roots Reggae : le texte complet de la page Eventbrite survit à la réécriture du relevé par le robot', () => {
  const url = 'https://www.eventbrite.com/e/roots-reggae-vibes-marcus-davidson-wax-digga-au-quartier-du-poulpe-tickets-2005563186479';
  const texte = "Reggae Lovers 06 vous donne rendez-vous au Quartier du Poulpe.\nUne soirée présentée par Reggae Lovers 06.";
  // Page lue le 30/11 (plus de 7 jours) : gardée tant que la soirée n'est pas passée, et reportée sur la carte de la liste.
  const cache = { [url]: { le: '2026-11-30T22:21:13.879Z', d: { name: 'ROOTS REGGAE VIBES', start: '2026-12-12T19:00:00.000Z', end: '2026-12-12T23:30:00.000Z', url, texte_complet: texte } },
    'https://www.eventbrite.com/e/passee': { le: '2026-11-01T00:00:00.000Z', d: { start: '2026-11-02T19:00:00.000Z', url: 'x' } } };
  const garde = cacheEventbriteAGarder(cache, new Map(), Date.parse('2026-12-09T12:00:00Z'));
  assert.ok(garde[url] && !garde['https://www.eventbrite.com/e/passee']);
  const liste = [{ source: 'eventbrite', name: 'ROOTS REGGAE VIBES – Marcus Davidson & Wax Digga au Quartier du Poulpe', venue: 'Le Quartier du Poulpe', city: 'Nice', url, start: '2026-12-12T19:00:00.000Z', description: 'Une soirée 100 % reggae.' }];
  reporterTexteComplet(liste, garde);
  assert.equal(liste[0].texte_complet, texte);
  assert.equal(organisateurDeLaSoiree(liste[0]), 'Reggae Lovers 06');
  // Le code du relevé s'en sert à chaque passage (pas une correction de données à la main).
  const src = readFileSync(new URL('../src/sources.mjs', import.meta.url), 'utf8');
  assert.match(src, /reporterTexteComplet\(trouves, ebCache\)/);
  assert.match(src, /reporterTexteComplet\(evs, ebCache\)/);
  assert.match(src, /cacheEventbriteAGarder\(ebCache, vus\)/);
});

test('2. Jimmy’z : le club en tête du titre est crédité, jamais un lieu cité « au X » ni une annonce d’agrégateur', () => {
  const jimmyz = { source: 'web', source_site: 'Monte‑Carlo Société des Bains de Mer', name: "Jimmy'z Monte‑Carlo – Friday Night DJ Set (DJ Karl Hannaberg)", venue: "Jimmy'z Monte‑Carlo", city: 'Monaco', url: 'https://www.montecarlosbm.com/en/nightlife/jimmyz-monte-carlo', instagram: [] };
  assert.equal(lieuEnTeteDuTitre(jimmyz), "Jimmy'z Monte‑Carlo");
  // Jimmy'z : son compte confirmé est crédité ; un club sans compte connu l'est par son nom.
  assert.ok(!organisateurNonPrecise(creditSoiree(jimmyz)));
  const club = { source: 'web', name: 'Le Zénith Club Test – Friday Night', venue: 'Le Zénith Club Test', city: 'Nice', url: 'https://example.org/agenda', instagram: [] };
  assert.deepEqual(creditSoiree(club), { organisateur: 'Le Zénith Club Test', instagram: '' });
  // Dans la construction, le lieu prend le nom de sa fiche (« Jimmy’z ») : la tête du titre commence par ce nom.
  assert.equal(lieuEnTeteDuTitre({ ...jimmyz, venue: 'Jimmy’z' }), "Jimmy'z Monte‑Carlo");
  assert.equal(lieuEnTeteDuTitre({ name: 'Jimmy’z Club Party Night Special Edition – Live', venue: 'Jimmy’z' }), '');
  assert.equal(lieuEnTeteDuTitre({ name: 'XMASROC – House × Tech House au Castelroc', venue: 'Castelroc' }), '');
  assert.equal(lieuEnTeteDuTitre({ name: 'ROOTS REGGAE VIBES – Marcus Davidson & Wax Digga au Quartier du Poulpe', venue: 'Le Quartier du Poulpe' }), '');
  assert.equal(lieuEnTeteDuTitre({ name: "L'Antre – Hard Techno", venue: "L'Antre" }, { agregateur: true }), '');
  // Un organisateur déjà connu n'est jamais remplacé par le lieu.
  assert.equal(creditSoiree({ ...jimmyz, organisateur: 'Tantrüm' }).organisateur, 'Tantrüm');
});

test('3. L’Antre : l’offre Shotgun de la soirée (page publique du lieu) sert de lien, plus d’Instagram seul', () => {
  const knet = { name: 'DJ K‑NET (after) – Berlin Techno', venue: 'L’Antre', url: 'https://www.instagram.com/reel/DgYM00mxSB4/', description: 'After techno.', offres: [{ plateforme: 'shotgun.fr', url: 'https://shotgun.fr/lantre', prix: 10 }] };
  const [r] = billetterieCitee([knet]);
  assert.equal(r.url, 'https://shotgun.fr/lantre');
  assert.equal(r.billetterie_du_lieu, true);
  // Une page Shotgun de la soirée passe avant la page du lieu.
  const [d] = billetterieCitee([{ ...knet, name: 'DÏDJØK', offres: [{ url: 'https://shotgun.fr/lantre' }, { url: 'https://shotgun.live/fr/events/didjok-after' }] }]);
  assert.equal(d.url, 'https://shotgun.live/fr/events/didjok-after');
  // Offre retirée par le filtre des liens avant cette étape : l'offre d'origine (même nom, même date) compte.
  const brut = { ...knet, start: '2026-12-13T04:00:00.000Z' };
  const [f] = billetterieCitee([{ ...brut, offres: [] }], [brut]);
  assert.equal(f.url, 'https://shotgun.fr/lantre');
  // Sans aucune billetterie dans ses données ni dans son texte : rien d'inventé.
  const [s] = billetterieCitee([{ ...knet, offres: [] }], [knet]);
  assert.equal(s.url, knet.url);
});

test('4. « rap » seulement si le titre ou le texte de la soirée l’écrit (Fac de Médecine au High Club)', () => {
  const fac = { name: 'Soirée étudiante Fac de Médecine – High club', venue: 'High club', tags: ['French Urban Rap', 'Hip-Hop', 'Électro'],
    description: "Fin de partiels oblige, les étudiants de Nice et des environs se rassemblent au High Club pour relâcher la pression avant les vacances. Les résidents mixeront les plus gros bangers électro, urbains et hits radio dans les différentes salles du club de la Promenade des Anglais.",
    accroche: 'Soirée étudiante Fac de Médecine à High club – French Urban Rap, entrée 15€' };
  const r = stylesVerifies(fac);
  assert.deepEqual(r.tags, ['Électro']);
  assert.equal(r.accroche, 'Soirée étudiante Fac de Médecine à High club, entrée 15€');
  const rap = stylesVerifies({ ...fac, description: `${fac.description} Rap français et hip-hop dans la deuxième salle.` });
  assert.deepEqual(rap.tags, ['French Urban Rap', 'Hip-Hop', 'Électro']);
});

test('5. pages « sur la Côte d’Azur » : plus de bloc « Ailleurs en France » (Nantes, Rennes, IPN Aix)', () => {
  assert.match(site, /for \(const sel of SELECTIONS\) ajoute\(`\$\{sel\.slug\}\/`, \(c\) => pageSelection\(\{ \.\.\.c, sel, soirees: soireesSelection\(sel, soirees, sl, now\), ailleurs: \[\]/);
});

test('6. /restaurants/ et /manger-tard/ : photo validée du compte vérifié de l’adresse, jamais une autre', () => {
  // Magnolia Café : 3 photos de son compte ; cocktail et verre de vin refusés (aucun alcool mis en avant), plat de pâtes validé.
  // 09/12/2026 : le robot relit les 3 dernières publications du compte, donc les noms de fichiers changent d'un jour à l'autre ;
  // le refus et la validation suivent l'image elle-même (empreinte), jamais le nom. Aucune photo à la fois validée et refusée,
  // la photo affichée est validée.
  const fichiers = ['', '2', '3'].map((i) => `site/lieux/magnoliacafenice-couv${i}.jpg`);
  assert.ok(fichiers.every((f) => !(photoLieuValidee(f) && photoLieuRefusee(f))));
  // 01/01/2027 : le compte a publié de nouvelles images (clients et verres de vin, lumières floues, carte « Joyeux Noël »), relues à
  // l'œil et refusées ; la photo validée (pâtes aux palourdes, 23/12) n'est plus parmi les 3 dernières publications. Le chemin
  // « photo validée montrée » est donc vérifié sur cette photo, figée dans tests/fixtures-reelles/ (même image, même empreinte),
  // et le jour où aucune photo du compte n'est validée, l'adresse reste sans photo (jamais une photo non relue).
  const PATES = new URL('./fixtures-reelles/magnoliacafenice-pates-palourdes.jpg', import.meta.url).pathname;
  assert.ok(photoLieuValidee(PATES) && !photoLieuRefusee(PATES), 'la photo validée du compte est reconnue par son empreinte');
  assert.equal(photoLieuPourSoiree(PATES), false, 'plat seulement : jamais comme visuel d\'une soirée');
  const choisie = photoValideeDuCompte('magnoliacafenice', { existe: () => true, valide: (f) => (f.endsWith('-couv2.jpg') ? photoLieuValidee(PATES) : '') }); // 01/01/2027 : les autres emplacements simulent des photos non validées (la vraie -couv.jpg est de nouveau la photo validée)
  assert.equal(choisie, 'site/lieux/magnoliacafenice-couv2.jpg', 'la photo validée est choisie, les photos refusées du jour sont sautées');
  const montree = photoValideeDuCompte('magnoliacafenice');
  if (montree) assert.ok(photoLieuValidee(montree) && !photoLieuRefusee(montree));
  // Les photos d'alcool relevées (cocktails, verre de vin) restent refusées par leur empreinte, quel que soit le nom du fichier du jour.
  const refus = JSON.parse(readFileSync(new URL('../contenus/photos-lieux-refusees.json', import.meta.url), 'utf8')).refusees.filter((r) => r.compte === 'magnoliacafenice');
  // 01/01/2027 : d'autres refus du compte ont une autre raison (lumières floues, carte de vœux) ; les trois photos d'alcool relevées au
  // panel (cocktails, verre de vin) restent refusées pour l'alcool, et chaque refus garde sa raison.
  assert.ok(['6705073e3f382c93', '6e6e6c6d652317ce', 'a576575677446feb'].every((e) => refus.some((r) => r.empreinte === e && /alcool/.test(r.raison))));
  assert.ok(refus.length >= 3 && refus.every((r) => String(r.raison || '').trim().length > 10));
  assert.equal(photoValideeDuCompte('magnoliacafenice', { verifie: () => false }), '');
  assert.equal(photoValideeDuCompte('compte-inconnu'), '');
  const b = bandeauPhotoAdresse({ nom: 'Magnolia Café', instagram: 'magnoliacafenice' }, '../');
  if (montree) { assert.match(b, /banniere-photo/); assert.ok(b.includes(montree.replace(/\.jpg$/, ''))); } else assert.equal(b, '', 'aucune photo validée : pas de bandeau photo');
  assert.equal(bandeauPhotoAdresse({ nom: 'Kebab', instagram: '' }, '../'), '');
  // Le relevé des photos (outils/images-lieux.mjs) inclut les restaurants partenaires et les adresses de nuit au compte confirmé.
  const l = adressesAPhotographier({ partenaires: { 'ig:gioianice': { fiche: { categorie: 'restaurant', nom: 'Gioia', ville: 'Nice', instagram: 'gioianice' } }, 'ig:club': { fiche: { categorie: 'club', instagram: 'club' } } },
    tardifs: [{ nom: 'Mitron', type: 'manger-tard', instagram: 'mitronbakery' }, { nom: 'Pizza', type: 'manger-tard', instagram: 'pizzanuit' }], verifie: (c) => c !== 'pizzanuit' });
  assert.deepEqual(l.map((x) => x.instagram), ['gioianice', 'mitronbakery']);
  assert.match(readFileSync(new URL('../outils/images-lieux.mjs', import.meta.url), 'utf8'), /adressesAPhotographier\(/);
});
