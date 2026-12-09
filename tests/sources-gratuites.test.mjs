// Sources gratuites des salles du Var (10/12/2026, directeur : « des sources de soirées supplémentaires gratuites, incorporées
// automatiquement »). Pages réelles réduites (tests/fixtures-reelles/, relevées le 10/12/2026) ; aucune requête réseau : la
// lecture des fiches passe par une fonction `lire` qui sert les fixtures (une requête inattendue fait échouer le test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cartesZenith, soireeZenith, soireesZenith, liensTandem, soireeTandem, soireesTandem, liensTelegraphe, soireeTelegraphe, soireesTelegraphe,
  dateHeureFr, prixMinEcrit, soireeSalle, dansZoneSite, LECTEURS_GRATUITS,
} from '../src/sources.mjs';

const F = (f) => readFileSync(new URL(`./fixtures-reelles/${f}`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-10T12:00:00Z');
const servir = (pages) => async (u) => { if (!(u in pages)) throw new Error(`requête inattendue : ${u}`); return pages[u]; };
const cfg = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));

test('dates, heures et prix écrits en français (heure de Paris, jamais d\'heure inventée)', () => {
  assert.equal(dateHeureFr('Dim. 24 octobre 2027 -  18h', '18h'), '2027-10-24T16:00:00.000Z'); // heure d'été
  assert.equal(dateHeureFr('ven 12 février 2027', 'Début des concerts : 20h30'), '2027-02-12T19:30:00.000Z'); // heure d'hiver
  assert.equal(dateHeureFr('ven 12 février 2027', 'Ouverture prochainement'), null);
  assert.equal(prixMinEcrit('Early de 15 à 19€ (places limitées)\nNormal de 18 à 22€'), 15);
  assert.equal(prixMinEcrit('Adhérent 20€ / Réduit 20€ / Solidaire 10€ / Plein 25€'), 25); // tarifs réservés ignorés
  assert.equal(prixMinEcrit('À partir de 46,00€'), 46);
  assert.equal(prixMinEcrit('Entrée gratuite'), 0);
  assert.equal(prixMinEcrit('Tarifs à venir'), null);
});

test('Zénith de Toulon : cartes de la programmation (nom, date, prix, affiche, salle)', () => {
  const c = cartesZenith(F('zenith-liste.html'));
  assert.deepEqual(c.map((x) => x.salle), ['zenith', 'le-live', 'zenith']);
  assert.equal(c[1].name, 'ELECTRIC PYRAMID');
  assert.equal(c[1].date, 'Sam. 23 janvier 2027 - 20h');
  assert.equal(c[1].prix, 20);
  assert.match(c[1].image, /^https:\/\/zenith-toulon\.com\/wp-content\/uploads\/.+-768x1024\.jpg$/);
  assert.equal(cartesZenith('<a class="block group relative" href="https://zenith-toulon.com/programmation/congres/"><div data-categorie="palais-neptune"></div><h3>Congrès</h3><p>Lun. 1 mars 2027 - 9h</p></a>').length, 0);
});

test('Zénith de Toulon : fiche d\'un concert électro gardée, spectacle d\'humour écarté', () => {
  const carte = { url: 'https://zenith-toulon.com/programmation/mosimann/', salle: 'zenith', name: 'MOSIMANN', date: 'Dim. 24 octobre 2027 -  18h', prix: null, image: 'https://zenith-toulon.com/wp-content/uploads/2026/12/Sans-titre-2-724x1024.png' };
  const e = soireeZenith(F('zenith-fiche-mosimann.html'), carte);
  assert.equal(e.source, 'zenith-toulon');
  assert.equal(e.start, '2027-10-24T16:00:00.000Z');
  assert.equal(e.venue, 'Zénith de Toulon');
  assert.equal(e.city, 'Toulon');
  assert.equal(e.address, 'Boulevard Commandant Nicolas, 83000 Toulon');
  assert.equal(e.price, 45); // le plus bas des tarifs écrits sur la fiche
  assert.equal(e.offres[0].url, 'https://adamconcerts.trium.fr/fr/t/-/event/71727');
  assert.equal(e.image, carte.image);
  assert.ok(e.description.length <= 201);
  assert.ok(dansZoneSite(e, cfg.villes));
  // « Nouveau spectacle » d'un humoriste : l'encart parking (« … pour la soirée ») ne suffit pas à en faire une soirée.
  assert.equal(soireeZenith(F('zenith-fiche-humour.html'), { ...carte, url: 'https://zenith-toulon.com/programmation/thomas-marty/', name: 'THOMAS MARTY', date: 'Jeu. 11 mars 2027 - 20h' }), null);
  // Vignette trop petite : pas d'affiche plutôt qu'une image floue.
  assert.equal(soireeZenith(F('zenith-fiche-mosimann.html'), { ...carte, image: 'https://zenith-toulon.com/wp-content/uploads/x-150x150.jpg' }).image, '');
});

test('Zénith de Toulon : lecture complète sans réseau, les plus proches d\'abord, passées ignorées', async () => {
  const liste = F('zenith-liste.html').replace('Ven. 8 janvier 2027', 'Ven. 8 janvier 2026');
  const pages = {
    'https://zenith-toulon.com/programmation/electric-pyramid/': F('zenith-fiche-mosimann.html'),
    'https://zenith-toulon.com/programmation/thomas-marty/': F('zenith-fiche-humour.html'),
  };
  const evs = await soireesZenith(liste, 'https://zenith-toulon.com/', { lire: servir(pages), pause: 0, now: NOW });
  assert.deepEqual(evs.map((e) => e.name), ['ELECTRIC PYRAMID']);
  assert.equal(evs[0].price, 20); // prix de la carte (« À partir de »)
});

test('Tandem (SMAC du Var) : liens, fiche complète, jeune public écarté', async () => {
  const liens = liensTandem(F('tandem-programmation.html'));
  assert.equal(liens.length, 3);
  const u = 'https://tandem83.com/evenement/eihwar-hingarfjall-witches_and_vikings_tour-le_live-toulon-concerts-2027/';
  const e = soireeTandem(F('tandem-fiche-eihwar.html'), u);
  assert.equal(e.name, 'EIHWAR + Hindarfjäll – Witches & Vikings Tour');
  assert.equal(e.start, '2027-02-12T19:30:00.000Z');
  assert.equal(e.venue, 'Le Live');
  assert.equal(e.city, 'Toulon');
  assert.equal(e.price, 15);
  assert.match(e.image, /1500x750-1\.jpg$/);
  assert.match(e.offres[0].url, /^https:\/\/www\.billetweb\.fr\//);
  const m = soireeTandem(F('tandem-fiche-malted-milk.html'), 'https://tandem83.com/evenement/malted_milk-theatre_l_escale-la_garde-concerts-2027/');
  assert.equal(m.city, 'La Garde');
  assert.equal(m.price, 25); // pas le tarif solidaire
  assert.ok(dansZoneSite(m, cfg.villes));
  const pages = { [liens[0]]: F('tandem-fiche-eihwar.html'), [liens[1]]: F('tandem-fiche-malted-milk.html') }; // la fiche jeune public n'est jamais demandée
  const evs = await soireesTandem(F('tandem-programmation.html'), 'https://tandem83.com/programmation/', { lire: servir(pages), pause: 0, now: NOW });
  assert.deepEqual(evs.map((x) => x.city), ['Toulon', 'La Garde']);
  // Sans heure de début : écartée (jamais d'heure inventée).
  assert.equal(soireeTandem(F('tandem-fiche-eihwar.html').replace(/Début des concerts : 20h30/, ''), u), null);
});

test('Le Télégraphe : année déduite de la prochaine date, conférence écartée', async () => {
  const liens = liensTelegraphe(F('telegraphe-accueil.html'));
  assert.equal(liens.length, 5);
  assert.ok(liens.every((u) => u.startsWith('https://letelegraphe.org/fr/agenda/')));
  const e = soireeTelegraphe(F('telegraphe-fiche-concert.html'), 'https://letelegraphe.org/fr/agenda/1148/jb-victor', NOW);
  assert.equal(e.start, '2026-12-17T20:00:00.000Z');
  assert.equal(e.price, 20);
  assert.equal(e.image, ''); // taille du visuel inconnue : pas d'affiche
  assert.doesNotMatch(e.description, /data-|class=/);
  // Vue en février 2027, la date du 17 décembre est celle de décembre 2027 (plus de 11 mois : écartée plutôt que devinée).
  assert.equal(soireeTelegraphe(F('telegraphe-fiche-concert.html'), 'u', Date.parse('2027-01-05T12:00:00Z')), null);
  assert.equal(soireeTelegraphe(F('telegraphe-fiche-talk.html'), 'https://letelegraphe.org/fr/agenda/1157/hibernatus', NOW), null);
  const pages = Object.fromEntries(liens.map((u) => [u, u.endsWith('jb-victor') ? F('telegraphe-fiche-concert.html') : F('telegraphe-fiche-talk.html')]));
  const evs = await soireesTelegraphe(F('telegraphe-accueil.html'), 'https://letelegraphe.org/', { lire: servir(pages), pause: 0, now: NOW });
  assert.deepEqual(evs.map((x) => x.url), ['https://letelegraphe.org/fr/agenda/1148/jb-victor']);
});

test('filtre commun : pas une soirée (théâtre, conférence, jeune public, marché) / soirée', () => {
  const base = { start: '2027-02-12T19:30:00.000Z', city: 'Toulon', url: 'https://x/concerts' };
  assert.equal(soireeSalle({ ...base, name: 'Le Jeu de l\'amour et du hasard', description: 'Une pièce de théâtre classique.' }), false);
  assert.equal(soireeSalle({ ...base, name: 'Conférence : le son des machines', description: '' }), false);
  assert.equal(soireeSalle({ ...base, name: 'Concert jeune public', description: 'Dès 4 ans, en famille.' }), false);
  assert.equal(soireeSalle({ ...base, name: 'Marché de Noël nocturne', description: '' }), false);
  assert.equal(soireeSalle({ ...base, name: 'DJ set électro', description: '' }), true);
});

test('branchement : config.json, collecte, veille quotidienne', () => {
  assert.deepEqual(cfg.sources['zenith-toulon'], ['https://zenith-toulon.com/']);
  assert.deepEqual(cfg.sources.tandem, ['https://tandem83.com/programmation/']);
  assert.deepEqual(cfg.sources.telegraphe, ['https://letelegraphe.org/']);
  assert.match(cfg.sources._note_10_12, /robots\.txt/);
  for (const s of ['zenith-toulon', 'tandem', 'telegraphe']) assert.equal(typeof LECTEURS_GRATUITS[s].soirees, 'function');
  assert.equal(LECTEURS_GRATUITS.tandem.liens(F('tandem-programmation.html')), 3);
  const src = readFileSync(new URL('../src/sources.mjs', import.meta.url), 'utf8');
  assert.match(src, /LECTEURS_GRATUITS\[source\] && !fixturesDir \? await LECTEURS_GRATUITS\[source\]\.soirees/); // collectEvents
  assert.match(src, /LECTEURS_GRATUITS\[source\] \? await LECTEURS_GRATUITS\[source\]\.soirees\(html, url\)/); // lirePagesSources
  assert.match(readFileSync(new URL('../outils/veille-technique.mjs', import.meta.url), 'utf8'), /LECTEURS_GRATUITS\[source\] \? LECTEURS_GRATUITS\[source\]\.liens\(html\)/);
});
