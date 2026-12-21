// Contrôle du 21/12/2026 (partie 4 : données et site). Chaque test rejoue un constat des contrôles précédents.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { memeSoiree, fusionner } from '../src/recherche.mjs';
import { fusionnerMemeNuit } from '../src/qualite-soirees.mjs';

// 1. Deux salles d'un même lieu (Casino de Beaulieu : Salon Belle Époque et Sky Club), le même soir, ne sont pas une seule soirée.
const prohibition = { source: 'web', source_site: 'Shotgun Live', name: "New Year's Eve : Prohibition Edition @ Casino de Beaulieu", start: '2026-12-31T19:00:00.000Z', venue: 'Casino de Beaulieu', city: 'Beaulieu-sur-Mer', url: 'https://shotgun.live/events/new-year-s-eve-prohibition-edition-casino-de-beaulieu', price: 25, tags: ['house', 'nu-disco'], confiance: 0.9, description: 'Célèbre le passage à 2027 dans le Salon Belle Époque du Casino de Beaulieu avec un réveillon Prohibition chic.' };
const otherSide = { source: 'web', source_site: 'Shotgun.live', name: "31 · The Other Side · New Year's Eve · Sky Club", start: '2026-12-31T22:00:00.000Z', venue: 'Sky Club – Casino de Beaulieu', city: 'Beaulieu-sur-Mer', url: 'https://shotgun.live/fr/events/31-the-other-side-new-year-s-eve-sky-club', price: 26, tags: ['pop', 'house', 'rap'], confiance: 0.95 };

test('doublons : deux salles du même casino, titres qui ne partagent que « New Year\'s Eve », restent deux soirées', () => {
  assert.equal(memeSoiree(prohibition, otherSide), false);
  assert.equal(memeSoiree(otherSide, prohibition), false);
  assert.equal(fusionner([prohibition, otherSide]).length, 2);
  assert.equal(fusionnerMemeNuit([prohibition, otherSide]).length, 2);
});

test('doublons : la même soirée annoncée avec et sans le nom de la salle reste fusionnée', () => {
  const salle = { ...otherSide, venue: 'Casino de Beaulieu', url: 'https://example.org/agenda/the-other-side', start: '2026-12-31T22:30:00.000Z' };
  assert.equal(memeSoiree(otherSide, salle), true); // même titre propre (« other side »)
  const meme = { ...prohibition, venue: 'Salon Belle Époque – Casino de Beaulieu', name: 'Prohibition Edition', url: '', start: '2026-12-31T19:30:00.000Z' };
  assert.equal(memeSoiree(prohibition, meme), true);
});

test('données : Prohibition Edition est de retour, The Other Side n\'a plus le texte ni l\'offre de l\'autre soirée', () => {
  const ev = JSON.parse(readFileSync(new URL('../evenements-web.json', import.meta.url))).evenements;
  const p = ev.filter((e) => /Prohibition Edition/.test(e.name));
  const o = ev.filter((e) => /The Other Side/.test(e.name) && e.start.startsWith('2026-12-31'));
  if (!p.length && !o.length) return; // soirées passées et retirées du cache par la collecte
  assert.equal(p.length, 1);
  assert.equal(o.length, 1);
  const { _note, ...champs } = o[0];
  assert.doesNotMatch(JSON.stringify(champs), /prohibition|Belle Époque|Enzo Trulli/i);
  assert.equal(p[0].venue, 'Casino de Beaulieu');
});

test('contrôle des données : deux salles d\'un même lieu n\'ont pas la même clé de doublon', () => {
  const src = readFileSync(new URL('../outils/controle-donnees.mjs', import.meta.url), 'utf8');
  const expr = src.split('\n').find((l) => /^\s*const lieu = sansAccent\(/.test(l)).replace(/^\s*const lieu = /, '').replace(/;\s*$/, '');
  const sansAccent = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const cle = new Function('sansAccent', 'ld', `return ${expr};`);
  assert.notEqual(cle(sansAccent, { location: { name: 'Casino de Beaulieu' } }), cle(sansAccent, { location: { name: 'Casino de Beaulieu - Sky Club' } }));
  assert.equal(cle(sansAccent, { location: { name: 'La Rascasse' } }), cle(sansAccent, { location: [{ name: 'La Rascasse' }] }));
});

// 2. « Les Bonnes Franquettes » à La Séguinière : homonyme d'une commune du Maine-et-Loire, mais le lieu est dans le 06
// (position de la carte : route de Saint-Laurent-du-Var, La Gaude ; post Instagram de l'organisateur : « 2416 Route de Saint-Laurent »).
test('zone : « La Séguinière » annoncée à Valbonne est placée à La Gaude (06), jamais dans le Maine-et-Loire', async () => {
  const { communeDuPoint } = await import('../src/lieux-verite.mjs');
  const geo = JSON.parse(readFileSync(new URL('../contenus/lieux-geo.json', import.meta.url)))['la seguiniere|valbonne'];
  assert.ok(geo && geo.lat > 43.5 && geo.lat < 44 && geo.lng > 7 && geo.lng < 7.4, 'position dans les Alpes-Maritimes');
  assert.equal(communeDuPoint(geo.lat, geo.lng, 'Valbonne'), 'La Gaude');
});

// 3. Panneau « Toutes les soirées du week-end » (ordinateur) vide le samedi et le dimanche, ou quand plus rien d'ici dimanche.
test('panneau week-end : fenêtre du week-end en cours le samedi, du suivant le dimanche, jamais de panneau vide', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const ligne = app.split('\n').find((l) => /const \[weDe, weA\] = /.test(l));
  assert.ok(ligne, 'fenêtre du week-end calculée');
  const fenetre = new Function('dow', 'jPlus', 'vendredi', 'dimanche', `${ligne.trim()} return [weDe, weA];`);
  const auj = { 6: '2026-12-26', 0: '2026-12-27', 1: '2026-12-21' };
  const jp = (d) => (n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  // samedi 26/12 : du vendredi 25 au dimanche 27 (avant : du vendredi 01/01 au dimanche 27, aucune date possible)
  assert.deepEqual(fenetre(6, jp(auj[6]), '2027-01-01', '2026-12-27'), ['2026-12-25', '2026-12-27']);
  // dimanche 27/12 : le week-end suivant (01/01 au 03/01)
  assert.deepEqual(fenetre(0, jp(auj[0]), '2027-01-01', '2026-12-27'), ['2027-01-01', '2027-01-03']);
  // lundi 21/12 : vendredi 25 au dimanche 27, comme avant
  assert.deepEqual(fenetre(1, jp(auj[1]), '2026-12-25', '2026-12-27'), ['2026-12-25', '2026-12-27']);
  assert.match(app, /prochaines = \(duWeekend \? tout\.filter\(dansWe\) : tout\)\.slice\(0, 4\);\n\s*if \(!prochaines\.length\) return;/);
  assert.match(app, /duWeekend \? T\.suggWe : T\.suggProchaines/);
  const langues = readFileSync(new URL('../src/site-langues.mjs', import.meta.url), 'utf8');
  assert.equal((langues.match(/suggProchaines: '/g) || []).length, 6, 'titre traduit à la main dans les 6 langues');
});

// 4. Fiche « Le Club 55 » de Menton (lieu démenti) qui citait le site du Club 55 de Ramatuelle.
test('lieux démentis : aucune fiche pratique gardée (Club 55 « Menton » citait club55.fr, le Club 55 de Ramatuelle)', () => {
  const dem = JSON.parse(readFileSync(new URL('../contenus/lieux-dementis.json', import.meta.url))).lieux;
  const det = JSON.parse(readFileSync(new URL('../contenus/lieux-details.json', import.meta.url)));
  const slug = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');
  for (const l of dem) assert.equal(det[slug(`${l.nom}-${l.ville}`)], undefined, `${l.nom} (${l.ville})`);
  for (const [k, d] of Object.entries(det)) if (!/ramatuelle|saint-tropez/.test(k)) assert.ok(!(d.sources || []).some((u) => /club55\.fr/.test(u)), k);
});

// 5. Cible du directeur (19/12/2026, source de vérité) : 18-25 ans dans les textes visibles du site.
test('textes visibles : public « 18-25 ans » (plus de « 18-30 » ni « 17-30 » sur les pages)', () => {
  const contenus = readFileSync(new URL('../src/site-contenus.mjs', import.meta.url), 'utf8');
  const langues = readFileSync(new URL('../src/site-langues.mjs', import.meta.url), 'utf8');
  const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
  const visibles = [contenus.match(/chapo: "[^"]*"/)[0], ...contenus.match(/\["Un public qui sort vraiment", "[^"]*"\]/), ...(langues.match(/orgaP: (['"]).*?\1(?=, orgaBouton)/g) || []), JSON.stringify(config.site.entreprise)];
  assert.ok(visibles.length >= 9);
  for (const t of visibles) assert.doesNotMatch(t, /1[78]\s?(?:[-‑–]|à|a|إلى|و)\s?30/, t.slice(0, 80));
  assert.ok(visibles.some((t) => /18-25/.test(t)));
  // traductions faites à la main (sans IA) pour les nouveaux textes
  const { createHash } = require_();
  const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
  const tr = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url)));
  for (const fr of [config.site.entreprise.modele[3][1], contenus.match(/chapo: "([^"]*)"/)[1]]) for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.match(tr[`${l}|${h(fr)}`] || '', /18.{0,3}25/, `${l} ${fr.slice(0, 30)}`);
});
import { createRequire } from 'node:module';
const require_ = () => createRequire(import.meta.url)('node:crypto');

// 6. Carrousel du 31/12 : « prix sur la billetterie » pour Magnolia Café et Club Sonore, réservés par téléphone (sans billetterie).
test('carrousel : « prix sur la billetterie » seulement avec une billetterie, sinon « prix non communiqué »', async () => {
  const { prixDiapo } = await import('../src/site.mjs');
  assert.equal(prixDiapo({ price: null, url: 'https://www.instagram.com/p/DgF3JP3o8Nk/' }), 'prix non communiqué');
  assert.equal(prixDiapo({ price: null, url: 'https://shotgun.live/events/une-soiree', offres: [] }), 'prix sur la billetterie');
  assert.equal(prixDiapo({ price: null, url: 'https://www.instagram.com/p/x/', offres: [{ url: 'https://shotgun.live/events/une-soiree' }] }), 'prix sur la billetterie');
  assert.equal(prixDiapo({ price: 0 }), 'gratuit');
  assert.equal(prixDiapo({ price: 12.5 }), 'dès 12,5 €');
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(run, /'prix sur la billetterie'/);
  assert.match(run, /prix: prixDiapo\(e\), lieu:/);
});

// 7. Infos manquantes des 7 jours complétées sans rien inventer.
test('collecte : lien générique remplacé par la page exacte de l\'offre, même titre même heure même ville fusionnés', async () => {
  const { assainir } = await import('../src/recherche.mjs');
  const e = { name: "Merry Switch'mas - Devine La Line Up", start: '2026-12-26T22:30:00.000Z', venue: 'switch Club', city: 'Roquebrune-sur-Argens', url: 'https://shotgun.live/fr/events', offres: [{ url: 'https://shotgun.live/fr/events/merry-switch-mas-devine-la-line-up-pour-gagner-ta-place', prix: 0 }] };
  assert.equal(assainir(e).url, 'https://shotgun.live/fr/events/merry-switch-mas-devine-la-line-up-pour-gagner-ta-place');
  assert.equal(assainir({ ...e, offres: [{ url: 'https://shotgun.live/fr/events/autre-artiste-ailleurs-xyz' }] }).url, 'https://shotgun.live/fr/events', 'jamais la page d\'une autre soirée');
  const a = { name: 'Arrava Winter Opening', start: '2026-12-27T13:00:00.000Z', venue: "Station d'Auron", city: 'Saint-Étienne-de-Tinée', url: 'https://shotgun.live/fr/events' };
  const b = { ...a, venue: 'Front de neige / domaine de Saint-Étienne-de-Tinée', url: 'https://shotgun.live/fr/events/arrava-winter-opening' };
  assert.equal(memeSoiree(a, b), true);
  assert.equal(memeSoiree(a, { ...b, start: '2026-12-27T15:00:00.000Z', venue: 'Isola 2000' }), false);
  assert.equal(memeSoiree({ ...a, name: 'Nouvel An 2027' }, { ...b, name: 'Nouvel An 2027' }), false, 'titre générique : jamais sur le seul titre');
  const ev = JSON.parse(readFileSync(new URL('../evenements-web.json', import.meta.url))).evenements;
  assert.ok(ev.filter((x) => x.name === 'Arrava Winter Opening').length <= 1);
});
