// 21/12/2026 (directeur, « oui » à la maquette) : /ce-week-end/ montre en tête, sur téléphone, une rangée de vraies affiches du
// week-end, chacune liée à la fiche de sa soirée ; pas de rangée avec moins de 2 affiches. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, marquerProgrammes } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const AFF = ['site/affiches/4dfe2612ef89.jpg', 'site/affiches/fecf45aea512.jpg', 'site/affiches/3990def1fe5a.jpg'];
const S = (o = {}) => ({ id: 'essai-2026-12-26', nom: 'Essai', debut: '2026-12-26T21:00:00.000Z', jour: '2026-12-26', lieu: 'Lieu', ville: 'Nice', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', zone: 'cote', ...o });
const lot = (n, aff = n) => marquerProgrammes(Array.from({ length: n }, (_, i) => S({ id: `soiree-${i}-2026-12-2${5 + (i % 3)}`, nom: `Soirée ${i}`, lieu: `Lieu ${i}`, jour: `2026-12-2${5 + (i % 3)}`, debut: `2026-12-2${5 + (i % 3)}T2${i}:00:00.000Z`, ...(i < aff ? { affiche: AFF[i % 3], dims: [844, 1126] } : {}) })));
const page = (soirees) => P.pageSelection({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '', compte: '@teufy_official', T: {}, chemin: 'ce-week-end/', maj: '', sel: P.SELECTIONS.find((x) => x.slug === 'ce-week-end'), soirees, now: Date.parse('2026-12-21T12:00:00Z') });
const hero = (h) => h.slice(h.indexOf('<section class="hero'), h.indexOf('</section>', h.indexOf('<section class="hero')));

test('ce-week-end : rangée de vraies affiches en tête, liées à leur fiche', () => {
  const soirees = lot(4, 3); // une affiche partagée par deux soirées passe pour un programme (marquerProgrammes) : 3 affiches distinctes
  const h = hero(page(soirees));
  assert.match(h, /class="hero court sans-photo avec-prochaines"/);
  const liens = [...h.matchAll(/<a class="hp-soiree" href="soiree\/([^/"]+)\/"[^>]*><img src="([^"]+)"[^>]*alt="([^"]*)"[^>]*width="64" height="80" ([^>]*)>/g)];
  assert.equal(liens.length, 3, 'trois affiches');
  for (const [, id, src, alt] of liens) {
    const s = soirees.find((x) => x.id === id);
    assert.ok(s, `lien vers une fiche de la liste (${id})`);
    assert.ok(src.startsWith(s.affiche.replace(/\.jpg$/, '')), 'l\'affiche officielle de cette soirée');
    assert.equal(alt, s.nom, 'texte alternatif = nom de la soirée');
  }
  assert.match(liens[0][4], /loading="eager" fetchpriority="high"/, '1re affiche prioritaire');
  assert.ok(liens.slice(1).every((l) => /loading="lazy"/.test(l[4]) && !/fetchpriority/.test(l[4])), 'les autres en différé');
  assert.doesNotMatch(h, /class="collage/, 'plus de collage décoratif sans lien');
});

test('ce-week-end : 2 affiches suffisent, moins de 2 = pas de rangée', () => {
  assert.equal((hero(page(lot(3, 2))).match(/class="hp-soiree"/g) || []).length, 2);
  for (const n of [0, 1]) {
    const h = hero(page(lot(3, n)));
    assert.doesNotMatch(h, /hp-soiree|avec-prochaines/, `${n} affiche : pas de rangée`);
  }
});

test('ce-week-end : la feuille critique de la page porte déjà les règles de la rangée', () => {
  const g = JSON.parse(readFileSync(new URL('../site/css-critique.json', import.meta.url), 'utf8')).groupes['ce-soir'];
  for (const k of ['@media(max-width:979px) || .hero-prochaines', '@media(max-width:979px) || .hp-soiree img', '@media(min-width:980px) || .hero-prochaines']) assert.ok(g.includes(k), k);
});
