// Contrôle terrain du 26/12/2026 : chaque défaut confirmé par les testeurs simulés (6 domaines, Playwright ; ce ne sont pas de vrais
// humains), rejoué deux fois, reçoit le test qui l'aurait détecté. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dedupe } from '../src/extract.mjs';
import { fusionner, rangStyles } from '../src/recherche.mjs';
import { fusionnerMemeNuit, sourceSansRapport } from '../src/qualite-soirees.mjs';
import { stylesSurFiche, genresList } from '../src/genres.mjs';

// Relevé réel du 26/12/2026 : Xceed (billetterie, aucun style) et Beehive (agenda, l'adresse donnée comme lieu).
const XCEED = { name: 'NEW YEAR HIGH CLUB', start: '2026-12-31T22:00:00.000Z', venue: 'High Club', address: '45 Prom. des Anglais, 06000 Nice, France Nice', city: 'Nice', source: 'xceed', url: 'https://xceed.me/fr/nice/event/new-year-high-club/252036', image: 'https://images.xceed.me/events/banners/hc.png', tags: [], price: 40 };
const WEB = { name: 'NEW YEAR FAST PASS HIGH CLUB', start: '2026-12-31T22:00:00.000Z', venue: 'High Club', address: '', city: 'Nice', source: 'web', url: 'https://xceed.me/fr/nice/event/new-year-fast-pass-high-club--148674', image: 'https://images.xceed.me/events/banners/hc.png?w=1920', tags: ['techno', 'afro', 'house', 'hip-hop', 'reggaeton'], styles_web: true, confiance: 0.95 };
const BEEHIVE = { name: 'New Year 2027 · High Club', start: '2026-12-31T22:59:00.000Z', venue: '45 Promenade des Anglais', address: '45 Promenade des Anglais, Nice', city: 'Nice', source: 'source-auto', url: 'https://beehiveevents.app/fr/evenements/nice/decembre-2026', tags: ['soiree'] };

test('F-26-01 : même nuit, même adresse abrégée (« 45 Prom. » / « 45 Promenade ») : une seule soirée', () => {
  const r = fusionnerMemeNuit([{ ...XCEED }, { ...BEEHIVE }]);
  assert.equal(r.length, 1, 'le Nouvel An du High Club apparaissait deux fois');
  assert.equal(r[0].url, XCEED.url, 'la billetterie est gardée');
  // Abréviations courantes ; deux numéros différents de la même rue restent deux lieux.
  assert.equal(fusionnerMemeNuit([{ name: 'Live Music', start: '2026-12-25T20:00:00Z', venue: '12 av. Jean Médecin' }, { name: 'Live Music aux Folies', start: '2026-12-25T20:00:00Z', venue: 'Folies', address: '12 avenue Jean Medecin, 06000 Nice' }]).length, 1);
  assert.equal(fusionnerMemeNuit([{ name: 'Soirée Tropicale', start: '2026-12-31T22:00:00Z', venue: 'Bar A', address: '45 Promenade des Anglais, Nice' }, { name: 'Soirée Tropicale', start: '2026-12-31T22:00:00Z', venue: 'Bar B', address: '47 Promenade des Anglais, Nice' }]).length, 2);
});

test('F-26-02 : des étiquettes de la recherche web reprises par une billetterie restent « web » (aucun style affiché sans source)', () => {
  // dedupe réunit les deux annonces (même heure, même image) : la billetterie n'avait aucun style.
  const d = dedupe([{ ...XCEED, tags: [] }, { ...WEB }]);
  assert.equal(d.length, 1); assert.equal(d[0].source, 'xceed');
  assert.equal(d[0].styles_web, true, 'les étiquettes viennent de la recherche web');
  assert.equal(rangStyles(d[0]), 1);
  const [f] = fusionner(d);
  assert.equal(stylesSurFiche(f), false, 'aucun style de la recherche web sur le site (règle du directeur, 10/12/2026)');
  assert.ok(!genresList(f, 3).some((g) => /techno|afro|house|hip|reggaeton/i.test(g)), genresList(f, 3).join(', ')); // « Club » vient du nom
  // Une billetterie qui donne ses propres styles garde les siens, sans ceux de la recherche web.
  const b = dedupe([{ ...XCEED, tags: ['house'] }, { ...WEB }]);
  assert.deepEqual(b[0].tags, ['house']); assert.notEqual(b[0].styles_web, true);
  // Annonce web lue d'abord, billetterie ensuite : les styles de la billetterie remplacent ceux de la recherche web.
  const c = dedupe([{ ...WEB }, { ...XCEED, tags: ['house'] }]);
  assert.deepEqual(c[0].tags, ['house']); assert.equal(c[0].styles_web, false);
  // Deux billetteries : leurs styles s'additionnent comme avant.
  const e = dedupe([{ ...XCEED, tags: ['house'] }, { ...XCEED, source: 'shotgun', tags: ['techno'] }]);
  assert.deepEqual(e[0].tags, ['house', 'techno']);
});

test('F-26-03 : soirées démenties retirées aussi des rubriques France et Occitanie (Nîmes, Next Club)', async () => {
  const { estRetiree } = await import('../src/coherence.mjs');
  assert.equal(estRetiree({ name: 'Soirées Nouvel An à Nîmes', start: '2026-12-31T18:00:00.000Z', url: 'https://30.agendaculturel.fr/festival/fete-de-la-musique-ales.html' }), true);
  assert.equal(estRetiree({ name: 'Rêvéél (Nouvel An) – Bilel Tachini EN Live Exclusive AU Next Club', start: '2026-12-31T22:00:00.000Z', url: 'https://oazis.app/it/evento/queer-up' }), true);
  assert.equal(estRetiree({ name: 'Ninho – Quattro Tour', start: '2027-01-20T19:00:00.000Z', url: 'https://www.eventim.fr/en/city/nantes-2034/concerts-festivals-93/rap-2046' }), true);
  const run = (await import('node:fs')).readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /for \(const r of \[france, occitanie\]\) r\.evenements = \(r\.evenements \|\| \[\]\)\.filter\(\(e\) => !estRetiree\(e\)\);/, 'le filtre ne s’appliquait qu’à la Côte');
});

test('F-26-03 bis : contrôle automatique « source sans rapport » (controle-donnees), sans fausse alerte sur un identifiant', () => {
  assert.equal(sourceSansRapport({ nom: 'Soirées Nouvel An à Nîmes', lieu: 'Hôtel de Ville', ville: 'Nîmes', url: 'https://30.agendaculturel.fr/festival/fete-de-la-musique-ales.html' }), true);
  assert.equal(sourceSansRapport({ nom: 'Rêvéél (Nouvel An) – Bilel Tachini', lieu: 'Next Club', ville: 'Strasbourg', url: 'https://oazis.app/it/evento/queer-up' }), true);
  assert.equal(sourceSansRapport({ nom: 'Kaaris · Live Showcase Exclusif', lieu: 'Sky Club', url: 'https://shotgun.live/fr/events/kaaris-live-showcase-sky-club-casino-de-beaulieu' }), false);
  assert.equal(sourceSansRapport({ nom: 'Astaa', lieu: 'Les Incompris, Menton', url: 'https://www.lesincompris.com/event/astaa-58/' }), false);
  assert.equal(sourceSansRapport({ nom: 'La Mescla', url: 'https://www.instagram.com/reel/DhYQ-swNr9K/' }), false, 'identifiant Instagram');
  assert.equal(sourceSansRapport({ nom: 'NEW YEAR HIGH CLUB', url: 'https://xceed.me/fr/nice/event/new-year-high-club/252036' }), false);
  const cd = readFileSync(new URL('../outils/controle-donnees.mjs', import.meta.url), 'utf8');
  assert.match(cd, /sourceSansRapport\(\{ nom:/);
});
