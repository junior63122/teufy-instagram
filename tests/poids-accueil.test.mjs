// 20/12/2026 (contrôle qualité en échec, run 50673238169 : partie fixe de l'accueil 115 054 o pour un budget de 113 864, accueil
// 377 722 o pour un plafond de 360 000, après la collecte du 20/12 : 107 soirées au lieu de 61) : le poids de l'accueil ne doit plus
// dépendre du nombre de soirées. Avec 200 soirées simulées, l'accueil garde une sélection (MAX_CARTES_ACCUEIL cartes, les prochaines
// dans l'ordre des dates), un lien vers l'agenda complet (/agenda/, toutes les soirées), une partie fixe qui ne grossit pas, et il
// tient dans le budget de outils/tester-site.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pourTests as P, MAX_CARTES_ACCUEIL, selectionAccueil, soirsProches, feuillesCritiques, lieuxSoirAccueil } from '../src/site.mjs';
import { cssCritique, groupeCritique } from '../src/css-critique.mjs';
import { TXT } from '../src/site-langues.mjs';

const require = createRequire(import.meta.url);
const { poidsAccueil, BUDGET_ACCUEIL } = require('../outils/tester-site.cjs');
const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const tr = (x) => x;
const VILLES = ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Toulon', 'Hyères', 'Fréjus'];
const STYLES = ['techno', 'house', 'afro', 'shatta', 'latino', 'rap', 'commercial'];
const jourDe = (k) => new Date(Date.UTC(2026, 11, 21 + k)).toISOString().slice(0, 10);
const soirees = (n) => Array.from({ length: n }, (_, i) => { const jour = jourDe(Math.floor(i / 5)), ville = VILLES[i % VILLES.length], style = STYLES[i % STYLES.length];
  return { id: `soiree-${i}-${jour}`, nom: `Soirée numéro ${i} au club`, debut: `${jour}T${String(19 + (i % 4)).padStart(2, '0')}:00:00.000Z`, fin: '', jour, lieu: `Club ${i % 23}`, ville,
    prix: i % 3 ? 10 + (i % 20) : 0, offres: [], styles: [style], tags: [], genres: style, accroche: 'Une nuit entière de musique, de la première à la dernière heure.', filtreVille: ville.toLowerCase(),
    url: `https://shotgun.live/fr/events/soiree-${i}`, artistes: [], autres_dates: [], affiche: i % 2 ? `site/affiches/a${i}.jpg` : '' }; });
const accueil = (l, lang = 'fr') => P.pageAccueil({ lang, t: TXT[lang], tr, base: lang === 'fr' ? '' : '../', compte: '@teufy_official', T: {}, soirees: l, posts: [], now: new Date('2026-12-20T18:00:00Z'), maj: '', partenaires: [], lieux: [] });
const idsCartes = (h) => [...h.matchAll(/<article class="carte[^"]*"[^>]*data-id="([^"]+)"/g)].map((m) => m[1]);

test('poids : avec 200 soirées, l\'accueil garde une sélection et tient dans son budget', () => {
  // Feuille critique de l'accueil, comme à la construction (src/site.mjs, CSS_CRITIQUE).
  const css = lireF('site/style.css'), groupes = JSON.parse(lireF('site/css-critique.json')).groupes || {};
  const avant = feuillesCritiques();
  feuillesCritiques(Object.fromEntries(Object.entries(groupes).map(([k, cles]) => [k, cssCritique(css, cles)]).filter(([, v]) => v)));
  try {
    assert.equal(groupeCritique('agenda/'), 'agenda', 'l\'agenda complet a la feuille critique des pages d\'agenda');
    const peu = accueil(soirees(MAX_CARTES_ACCUEIL)), beaucoup = accueil(soirees(200));
    const a = poidsAccueil(peu), b = poidsAccueil(beaucoup);
    assert.equal(a.cartes, MAX_CARTES_ACCUEIL);
    assert.equal(b.cartes, MAX_CARTES_ACCUEIL, `200 soirées : ${b.cartes} cartes sur l'accueil`);
    assert.doesNotMatch(peu, /voir-agenda/, 'pas de lien en trop quand tout tient sur l\'accueil');
    assert.match(beaucoup, /<p class="retour voir-agenda"><a class="bouton contour" href="agenda\/">Voir toutes les soirées<\/a><\/p>/);
    assert.match(accueil(soirees(200), 'en'), /<p class="retour voir-agenda"><a class="bouton contour" href="\.\.\/en\/agenda\/">See all events<\/a><\/p>/);
    // Les prochaines soirées, dans l'ordre des dates : jamais une soirée de janvier à la place d'une du 21/12.
    assert.deepEqual(idsCartes(beaucoup).sort(), soirees(200).slice(0, MAX_CARTES_ACCUEIL).map((s) => s.id).sort());
    // Le nombre total de soirées reste annoncé (hero, menu), seule la liste est une sélection.
    assert.match(beaucoup, /data-nb-avenir="200"/);
    assert.ok(b.fixe - a.fixe <= 1024, `la partie fixe grossit avec le nombre de soirées (${a.fixe} → ${b.fixe} octets)`);
    assert.ok(b.total <= BUDGET_ACCUEIL.total && b.fixe <= BUDGET_ACCUEIL.fixe, `accueil ${b.total} o (partie fixe ${b.fixe} o) au-delà du budget`);
    // Garantie quel que soit le jour : partie fixe au budget + MAX_CARTES_ACCUEIL cartes au poids moyen maximal tiennent sous le plafond.
    assert.ok(BUDGET_ACCUEIL.fixe + MAX_CARTES_ACCUEIL * BUDGET_ACCUEIL.carte <= BUDGET_ACCUEIL.total - 20000, 'MAX_CARTES_ACCUEIL trop grand pour le plafond');
  } finally { feuillesCritiques(avant); }
});

test('poids : la sélection de l\'accueil prend les prochaines soirées sans changer l\'ordre de la liste', () => {
  const l = [{ id: 'c', jour: '2026-12-23', debut: '2026-12-23T20:00:00Z' }, { id: 'a', jour: '2026-12-21', debut: '2026-12-21T22:00:00Z' }, { id: 'b', jour: '2026-12-21', debut: '2026-12-21T20:00:00Z' }, { id: 'sans-date' }];
  assert.deepEqual(selectionAccueil(l, 2).map((s) => s.id), ['a', 'b']);
  assert.deepEqual(selectionAccueil(l, 3).map((s) => s.id), ['c', 'a', 'b']);
  assert.equal(selectionAccueil(l, 10), l, 'liste courte : rien ne change');
});

test('poids : les lieux de l\'accueil n\'emportent que leurs soirées proches (statut « ce soir »)', () => {
  const s = [['2026-12-19', '23:00', 'hier'], ['2026-12-20', '23:00', 'ce-soir'], ['2026-12-22', '23:00', 'apres-demain'], ['2026-12-31', '23:00', 'nouvel-an']];
  assert.deepEqual(soirsProches(s, new Date('2026-12-20T18:00:00Z')).map((x) => x[2]), ['hier', 'ce-soir', 'apres-demain']);
  assert.equal(soirsProches(s), s, 'sans date : tout est gardé (autres pages)');
  const lieu = { nom: 'Le Club', slug: 'le-club-nice', ville: 'Nice', type: 'club', photo: 'site/lieux/x.jpg', score: 1, details: { horaires: 'jeu–sam 23h–5h' }, soirs: s };
  const h = lieuxSoirAccueil([lieu], { tr, now: new Date('2026-12-20T18:00:00Z') });
  // 30/12/2026 : data-soirs ne garde que [jour, heure] (seuls lus par la page) : les soirées gardées se lisent à leur date.
  assert.match(h, /data-soirs='\[\["2026-12-19","23:00"\],\["2026-12-20","23:00"\],\["2026-12-22","23:00"\]\]'/); assert.doesNotMatch(h, /2026-12-31/);
  assert.doesNotMatch(lieuxSoirAccueil([{ ...lieu, soirs: [s[3]] }], { tr, now: new Date('2026-12-20T18:00:00Z') }), /data-soirs/);
});

test('poids : l\'agenda complet existe (menu « Toute la Côte d\'Azur et le Var ») avec toutes les soirées, ses filtres et sa recherche', () => {
  const sel = P.SELECTIONS.find((x) => x.slug === 'agenda');
  assert.ok(sel, 'page /agenda/');
  const l = soirees(200), h = P.pageSelection({ lang: 'fr', t: TXT.fr, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'agenda/', maj: '', sel, soirees: P.soireesSelection(sel, l, l, Date.now()) });
  assert.equal(idsCartes(h).length, 200);
  assert.match(h, /class="filtres"/); assert.match(h, /id="recherche"/);
  const site = lireF('src/site.mjs');
  assert.match(site, /\['villes', L\.villes, \[\['agenda\/', t\.js\.toutCote/);
});
