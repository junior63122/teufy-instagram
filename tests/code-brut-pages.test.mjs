// 08/12/2026 (panel simulé, tour 3) : « ${ESC(MOT_ILLUSTRATION...)} » affiché en clair sur 1 140 pages.
// Une page ou une vignette générée ne doit jamais contenir de code de gabarit non interprété.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pourTests as P } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const S = { id: 'x', nom: 'Soirée techno', styles: ['techno'], genres: 'Techno', lieu: 'Le Club', ville: 'Nice', jour: '2026-12-12', debut: '2026-12-12T23:00:00+01:00', prix: 15, offres: [], tags: [], url: 'https://shotgun.live/fr/events/x', filtreVille: 'nice', zone: 'cote' };

test('vignette : mot « Illustration » traduit, jamais de code brut', () => {
  for (const lang of LANGUES) {
    const v = P.vignette(S, '', TXT[lang], lang);
    assert.doesNotMatch(v, /\$\{|MOT_ILLUSTRATION|esc\(/, lang);
  }
  assert.match(P.vignette(S, '', TXT.it, 'it'), /Illustrazione/);
});

test('fiche soirée : aucun « ${ » dans la page générée', () => {
  const html = P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: 'soiree/x/', s: S, soirees: [S], maj: '', lieux: [] });
  assert.doesNotMatch(html, /\$\{/);
});
