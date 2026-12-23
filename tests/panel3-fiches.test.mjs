// 08/12/2026 (panel critique simulé, tour 3, lot « fiches ») : organisateur ou lieu sur chaque fiche, âge minimum dit
// honnêtement, données Event complètes, page « Ce soir » allégée et cohérente, liens nommés, Nice d'abord, « nuit complète »
// pertinente, rangée de preuves pleine, formulations honnêtes, page Accessibilité, « Pour rentrer » concret.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, artistesConnus, artistesDuTitre, rangVille, parVille, ACCESSIBILITE, NC_PRATIQUE } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const t = TXT.fr, tr = (x) => x;
const S = { id: 'essai', nom: 'Hard Techno Night', debut: '2026-12-12T23:00:00+01:00', fin: '', jour: '2026-12-12', lieu: 'Le Club Test', ville: 'Nice', adresse: '', prix: 15, offres: [], styles: ['techno'], tags: [], genres: 'Techno', url: 'https://shotgun.live/fr/events/hard-techno-night', filtreVille: 'nice', zone: 'cote', artistes: [], instagram: '' };
const fiche = (s = S, lang = 'fr', lieux = []) => P.pageSoiree({ lang, t: TXT[lang], tr, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux });
const main = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const ldEvent = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]).find((x) => x['@type'] === 'Event');

// Adapté au panel tour 26 (« Organisé par @sowetolesprit ») : un @compte n'est jamais affiché comme nom d'organisateur ; avec son nom
// lisible, « Organisé par <nom> » vers son Instagram ; sans nom lisible, la carte du lieu (jamais « organisé par » un pseudo).
test('fiche : « Organisé par » quand on connaît le compte de la soirée (avec son nom lisible, jamais le @ seul)', () => {
  const m = main(fiche({ ...S, instagram: 'orga_test', organisateur: 'Orga Test' }));
  assert.match(m, /<a class="orga-carte" href="https:\/\/www\.instagram\.com\/orga_test\/"[^>]*>.*<small>Organisé par<\/small><b dir="auto">Orga Test<\/b>/s);
  const sansNom = main(fiche({ ...S, instagram: 'orga_test' }));
  assert.doesNotMatch(sansNom, /<small>Organisé par<\/small><b[^>]*><bdi dir="ltr">@/);
  assert.match(sansNom, /<small>Lieu de la soirée<\/small>/);
});

test('fiche sans organisateur connu : le lieu de la soirée, jamais présenté comme organisateur ; sans lieu : rien', () => {
  const m = main(fiche(S));
  assert.match(m, /class="orga-carte orga-lieu"[^>]*>.*<small>Lieu de la soirée<\/small><b>Le Club Test<\/b>/s);
  assert.doesNotMatch(m, /Organisé par/);
  const L = { nom: 'Le Club Test', slug: 'le-club-test', instagram: 'leclubtest', type: 'club', ville: 'Nice' };
  assert.match(P.carteOrga(S, { t, tr, L }), /href="https:\/\/www\.instagram\.com\/leclubtest\/".*@leclubtest/s);
  assert.equal(P.carteOrga({ ...S, lieu: '' }, { t, tr }), '');
  for (const l of LANGUES) assert.ok(TXT[l].lieuSoiree && TXT[l].voirInsta && TXT[l].voirLieu, l);
});

test('fiche : âge minimum inconnu dit honnêtement, dans les 6 langues (ligne regroupée depuis le panel tour 6)', () => {
  for (const l of LANGUES) {
    const m = main(fiche(S, l));
    assert.match(m, /<p class="y-note nc-pratique">/, l); // panel tour 13 : ligne courte ; adapté au panel tour 26 : la ligne « Accès fauteuil » n'apparaît plus quand l'accès n'est pas relevé, l'âge inconnu reste dit sur sa ligne
    assert.doesNotMatch(m, /infos-nc acces-court/, l);
    assert.ok(m.replace(/\u00a0/g, ' ').includes(NC_PRATIQUE[l].age), l); // panel tour 15 : « Âge minimum : non précisé »
    assert.doesNotMatch(m, new RegExp(`<dt>${TXT[l].ageMin}</dt>`), l);
  }
  assert.equal(TXT.fr.ageNC, "non précisé par l'organisateur");
});

test('JSON-LD Event : endDate seulement si la billetterie donne la fin, performer depuis le line-up', () => {
  const sans = ldEvent(fiche(S));
  assert.equal(sans.endDate, undefined); assert.equal(sans.performer, undefined);
  const avec = ldEvent(fiche({ ...S, fin: '2026-12-13T05:00:00+01:00', artistes: [{ nom: 'DJ Test', slug: 'dj-test', type: 'dj' }, { nom: 'Le Groupe', slug: 'le-groupe', type: 'groupe' }] }));
  assert.equal(avec.endDate, '2026-12-13T05:00:00+01:00');
  assert.deepEqual(avec.performer.map((p) => [p['@type'], p.name]), [['Person', 'DJ Test'], ['MusicGroup', 'Le Groupe']]);
  assert.match(avec.performer[0].url, /artistes\/dj-test\/$/);
  // Fin aberrante (avant le début, ou plus de 36 h après) : pas d'endDate.
  assert.equal(ldEvent(fiche({ ...S, fin: '2026-12-12T20:00:00+01:00' })).endDate, undefined);
});

test('artistes : un nom connu écrit dans le titre est repris (« Mungo’S Hi Fi »), jamais un style de musique', () => {
  const connus = artistesConnus({ a: [{ nom: "Mungo's Hi Fi", type: 'groupe' }, { nom: 'Shatta', type: 'artiste' }, { nom: 'Brodinski', type: 'dj' }] }, {});
  assert.deepEqual(artistesDuTitre('Mungo’S Hi Fi', connus).map((a) => a.nom), ["Mungo's Hi Fi"]);
  assert.deepEqual(artistesDuTitre('BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', connus).map((a) => a.nom), ['Brodinski']);
  assert.deepEqual(artistesDuTitre('LA SPICY — 100% SHATTA', connus), []);
  assert.deepEqual(artistesDuTitre('Brodinskiste party', connus), []); // mot entier seulement
});

// Lieux de test : horaires publiés (ou non), villes différentes.
const lieu = (nom, ville, type = 'bar', horaires = 'Lun–Dim 18h–2h', extra = {}) => ({ nom, ville, type, slug: nom.toLowerCase().replace(/[^a-z0-9]+/g, '-'), details: horaires ? { horaires, le: '2026-12-01T00:00:00Z', sources: ['https://exemple.fr/'] } : null, ...extra });

test('accueil, bloc « Ouverts ce soir » : Nice d\'abord, puis les autres villes', () => {
  const lieux = [lieu('Bar Monaco A', 'Monaco', 'bar', 'Lun–Dim 18h–2h', { photo: 'x.jpg', score: 9 }), lieu('Bar Monaco B', 'Monaco', 'bar', 'Lun–Dim 18h–2h', { photo: 'y.jpg', score: 8 }), lieu('Bar Nice', 'Nice', 'bar', 'Lun–Dim 18h–2h', { photo: 'n.jpg' }), lieu('Bar Toulon', 'Toulon', 'bar', 'Lun–Dim 18h–2h', { photo: 't.jpg' })]; // panel tour 13 : un lieu sans visuel n'entre plus dans le bloc
  const h = P.lieuxSoirAccueil(lieux, { tr });
  const ordre = [...h.matchAll(/<b>([^<]+)<\/b>/g)].map((x) => x[1]);
  assert.equal(ordre[0], 'Bar Nice');
  assert.ok(ordre.indexOf('Bar Monaco A') < ordre.indexOf('Bar Toulon') || rangVille('Monaco') < rangVille('Toulon'));
  assert.equal(rangVille('Saint‑Tropez'), 7); assert.equal(rangVille('Bandol'), 99);
});

test('Ce soir : plus de « · 0 soirées », seulement les lieux aux horaires publiés, lien vers tous les lieux, page allégée', () => {
  const lieux = [lieu('Club Nice', 'Nice', 'club', 'Ven–Sam 23h–5h'), lieu('Bar Sans Horaires', 'Nice', 'bar', ''), lieu('Bar Cannes', 'Cannes', 'bar', 'Lun–Dim 18h–1h', { site: 'https://bar-cannes.fr/' })];
  const h = P.pageCeSoir({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'ce-soir/', maj: '', soirees: [], lieux, now: new Date('2026-12-08T20:00:00+01:00') });
  const m = main(h);
  assert.doesNotMatch(m, /data-compte-soir/);
  assert.doesNotMatch(m, /Bar Sans Horaires/);
  assert.match(m, /data-compte-total="lieux-ce-soir">2<\/span> aux horaires publiés/);
  assert.match(m, /href="\.\.\/clubs-bars\/">Tous les clubs et bars \(3\), même sans horaires publiés →/);
  // Liens répétés nommés avec le lieu.
  assert.match(m, /aria-label="Itinéraire : Club Nice"/); assert.match(m, /aria-label="Itinéraire : Bar Cannes"/);
  assert.match(m, /aria-label="Site de Bar Cannes"/);
  // Panel tour 23 : « Infos pratiques » (et son lien « source ») n'est plus répété sur /ce-soir/ ; il reste sur la page du lieu, nommé.
  assert.doesNotMatch(m, />source<\/a>/);
  assert.match(P.carteLieu(lieux[2], { t, tr, base: '../', lang: 'fr' }), /aria-label="Source des infos de Bar Cannes"/);
});

test('Ce soir : restos et adresses de nuit limités par ville, ceux qui ferment le plus tard d\'abord', () => {
  const l = Array.from({ length: 9 }, (_, i) => ({ nom: `R${i}`, ville: i < 8 ? 'Nice' : 'Cannes', fermetures: { 5: i } }));
  const r = parVille(l, 5);
  assert.deepEqual(r.map((x) => x.nom), ['R8', 'R7', 'R6', 'R5', 'R4', 'R3']);
  assert.equal(parVille(l, 0).length, 9);
});

test('adresse de nuit : « Itinéraire », « source » et Instagram nommés avec le lieu', () => {
  const c = P.carteTardive({ nom: 'Snack Test', ville: 'Nice', type: 'manger-tard', horaires: 'Lun–Dim 22h–5h', source: 'https://exemple.fr/', instagram: 'snacktest' }, tr, 0, 'en');
  assert.match(c, /aria-label="Directions: Snack Test"/); assert.match(c, /aria-label="Source of the info on Snack Test"/); assert.match(c, /aria-label="Snack Test on Instagram"/);
});

test('« Ta nuit complète » : pas de « verre ailleurs » sur la fiche d\'une soirée dans un bar ou qui commence tôt', () => {
  const autre = lieu('Bar Voisin', 'Nice', 'bar', 'Lun–Dim 18h–2h');
  const auBar = P.nuitComplete({ ...S, lieu: 'Le Dix-Huit', debut: '2026-12-12T21:00:00+01:00' }, { lieux: [lieu('Le Dix-Huit', 'Nice', 'bar'), autre], tr, base: '', lang: 'fr' });
  assert.doesNotMatch(auBar, /Bar Voisin/);
  // Panel tour 6 : plus de « verre ailleurs » devant un club non plus ; seulement devant une salle (concert, expo) le soir.
  const club = P.nuitComplete({ ...S, lieu: 'Club Nice', debut: '2026-12-12T23:30:00+01:00' }, { lieux: [lieu('Club Nice', 'Nice', 'club', 'Ven–Sam 23h–5h'), autre], tr, base: '', lang: 'fr' });
  assert.doesNotMatch(club, /Bar Voisin/);
  // Panel tour 9 : plus aucun « verre à côté », même devant une salle (aucun alcool mis en avant).
  const salle = P.nuitComplete({ ...S, lieu: 'Salle Nice', debut: '2026-12-12T23:30:00+01:00' }, { lieux: [lieu('Salle Nice', 'Nice', 'salle', 'Ven–Sam 23h–5h'), autre], tr, base: '', lang: 'fr' });
  assert.doesNotMatch(salle, /Bar Voisin|un verre/);
});

test('« Pour rentrer » : la station de taxis la plus proche quand on la connaît, sinon le conseil général', () => {
  assert.match(P.yAller({ ...S, proches: { taxi: { nom: 'Taxis Riquier', m: 120 } } }, t, 'Le Club Test'), /Pour rentrer : la station de taxis la plus proche est Taxis Riquier \(120 m · 2 min à pied\)/);
  assert.match(P.yAller(S, t, 'Le Club Test'), new RegExp(t.rentrer.replace(/'/g, '&#39;').slice(0, 20)));
});

test('tarifs : trois preuves (pas de trou dans la grille de 3 colonnes), « 200+ partenaires » compris', () => {
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(src, /\['200\+', t\.preuvePartenaires\]/);
  for (const l of LANGUES) assert.ok(TXT[l].preuvePartenaires, l);
});

test('formulations honnêtes : plus de « 场场爆满 » ni de « Remplis tes soirées » / « 满场 »', () => {
  const trads = readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8');
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), langues = readFileSync(new URL('../src/site-langues.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(trads, /场场爆满/);
  assert.doesNotMatch(langues, /满场|remplis tes soirées|fill your parties/i);
  assert.doesNotMatch(site, /'Remplis tes soirées'/);
});

test('page Accessibilité : honnête dans les 6 langues, liée depuis le pied de page', () => {
  for (const l of LANGUES) {
    const A = ACCESSIBILITE[l];
    assert.ok(A && A.fait[1].length >= 4 && A.pasEncore[1].length >= 3 && A.signaler[1], l);
    const h = P.pageAccessibilite({ lang: l, t: TXT[l], tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'accessibilite/', maj: '' });
    assert.match(h, /href="https:\/\/ig\.me\/m\/teufy_official"/, l);
    assert.match(h, /href="[^"]*accessibilite\/">/, l); // pied de page
    assert.match(h, new RegExp(`<h1>${A.h1}</h1>`), l);
  }
  // Aucune conformité revendiquée, aucune affirmation inventée.
  assert.match(ACCESSIBILITE.fr.pasEncore[1][0], /ne déclarons donc aucune conformité/);
  assert.doesNotMatch(JSON.stringify(ACCESSIBILITE.fr), /conforme au|100 %|certifi/i);
});

test('heure inconnue : aucune heure affichée (fiche, partage, compte à rebours), date seule pour Google et l\'agenda', async () => {
  const { datesIcs } = await import('../src/site.mjs');
  const s = { ...S, debut: '2026-12-31T18:00:00+01:00', jour: '2026-12-31', heureInconnue: true };
  const h = fiche(s), m = main(h);
  assert.doesNotMatch(m, /18h00/);
  assert.doesNotMatch(m, /rebours-bloc/);
  assert.match(m, /<time datetime="2026-12-31">Jeudi 31 décembre<\/time>/);
  assert.equal(ldEvent(h).startDate, '2026-12-31');
  assert.doesNotMatch(P.carte(s, { t, base: '', lang: 'fr' }), /18h00/);
  assert.deepEqual(datesIcs(s, Date.parse(s.debut), (x) => x), ['DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101']);
  // Heure connue : inchangé.
  assert.match(main(fiche({ ...S })), /Samedi 12 décembre · 23h00/);
});

test('ancienne adresse d\'une fiche retirée : même ville et même nuit, sinon page Nouvel an (31/12), sinon agenda', async () => {
  const { cibleRedirection } = await import('../src/site.mjs');
  const faites = ['high-club-nye-2026-12-31', 'soiree-cannes-x-2026-12-31'];
  const villeDe = new Map([['high-club-nye-2026-12-31', 'Nice'], ['soiree-cannes-x-2026-12-31', 'Cannes']]);
  assert.equal(cibleRedirection('nouvel-an-mas-hiver-2026-12-31', { faites, villeDe, ville: 'Ramatuelle' }), 'nouvel-an/');
  assert.equal(cibleRedirection('nouvel-an-mas-hiver-2026-12-31', { faites, villeDe }), 'nouvel-an/'); // ville inconnue, mots génériques seulement
  // Contrôle terrain du 23/12/2026 (C-09) : le nom de la ville n'est plus un mot commun (« Cannes Social Club » renvoyait vers l'After
  // Christmas du Barracuda). « Réveillon Cannes » et « Soirée Cannes X » n'ont que la ville en commun : page Nouvel an ; avec un vrai
  // mot du nom en commun, la fiche de la même ville et de la même nuit reste choisie.
  assert.equal(cibleRedirection('reveillon-cannes-2026-12-31', { faites, villeDe, ville: 'Cannes' }), 'nouvel-an/');
  assert.equal(cibleRedirection('reveillon-cannes-x-2026-12-31', { faites: [...faites, 'soiree-cannes-xmas-2026-12-31'], villeDe: new Map([...villeDe, ['soiree-cannes-xmas-2026-12-31', 'Cannes']]), ville: 'Cannes' }), 'nouvel-an/');
  assert.equal(cibleRedirection('grande-fete-palm-beach-2026-12-31', { faites: [...faites, 'palm-beach-nye-2026-12-31'], villeDe: new Map([...villeDe, ['palm-beach-nye-2026-12-31', 'Cannes']]), ville: 'Cannes' }), 'soiree/palm-beach-nye-2026-12-31/');
  assert.equal(cibleRedirection('autre-soiree-2026-12-12', { faites, villeDe, ville: 'Toulon' }), '#agenda');
});
