// Veille hebdomadaire du 28/12/2026. (1) Revue visuelle : sans langue, Chromium se présentait en anglais et chaque page française
// montrait le bandeau « This page exists in English » (fausses alertes « aucune affiche au premier écran »). (2) Test des 15 000
// personnes : /nouvel-an/ (74 soirées du réveillon) n'avait aucune affiche au premier écran du téléphone ; elle reprend la rangée
// d'affiches validée pour /ce-week-end/, avec sa feuille critique. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, marquerProgrammes } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';
import { groupeCritique } from '../src/css-critique.mjs';

test('revue visuelle : le navigateur se présente comme un visiteur français, à l heure de Paris', () => {
  const src = readFileSync(new URL('../outils/revue-visuelle.cjs', import.meta.url), 'utf8');
  assert.match(src, /newContext\(\{ \.\.\.opts, locale: 'fr-FR', timezoneId: 'Europe\/Paris' \}\)/);
});

const AFF = ['site/affiches/4dfe2612ef89.jpg', 'site/affiches/fecf45aea512.jpg', 'site/affiches/3990def1fe5a.jpg'];
const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Lieu', ville: 'Nice', prix: 30, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', zone: 'cote', ...o });
const lot = (n, aff) => marquerProgrammes(Array.from({ length: n }, (_, i) => S({ id: `reveillon-${i}-2026-12-31`, nom: `Réveillon ${i}`, lieu: `Lieu ${i}`, debut: `2026-12-31T2${i}:00:00.000Z`, ...(i < aff ? { affiche: AFF[i % 3], dims: [844, 1126] } : {}) })));
const page = (soirees) => P.pageSelection({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '', compte: '@teufy_official', T: {}, chemin: 'nouvel-an/', maj: '', sel: P.SELECTIONS.find((x) => x.slug === 'nouvel-an'), soirees, now: Date.parse('2026-12-28T06:00:00Z') });
const hero = (h) => h.slice(h.indexOf('<section class="hero'), h.indexOf('</section>', h.indexOf('<section class="hero')));

test('/nouvel-an/ : vraies affiches du réveillon en tête, liées à leur fiche ; pas de rangée sous 2 affiches', () => {
  const soirees = lot(4, 3);
  const h = hero(page(soirees));
  const liens = [...h.matchAll(/<a class="hp-soiree" href="soiree\/([^/"]+)\/"/g)].map((m) => m[1]);
  assert.equal(liens.length, 3);
  for (const id of liens) assert.ok(soirees.find((x) => x.id === id)?.affiche, id);
  assert.doesNotMatch(hero(page(lot(3, 1))), /hp-soiree/);
});

test('/nouvel-an/ a la feuille critique qui porte les règles de la rangée (pas de saut à l affichage)', () => {
  assert.equal(groupeCritique('nouvel-an/'), 'ce-soir');
  assert.equal(groupeCritique('en/nouvel-an/'), 'ce-soir');
  assert.equal(groupeCritique('noel/'), 'agenda');
  const g = JSON.parse(readFileSync(new URL('../site/css-critique.json', import.meta.url), 'utf8')).groupes['ce-soir'];
  assert.ok(g.includes('@media(max-width:979px) || .hero-prochaines'));
});
