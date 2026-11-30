// Audit d'accessibilité du 30/11/2026 : bandeau qui défile avec pause (2.2.2), deux zones de recherche nommées,
// pas d'identifiant en double pour un lieu listé deux fois sur « Ce soir ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('bandeau qui défile : bouton pause nommé dans les 6 langues, géré par app.js et par le CSS', () => {
  const site = lire('src/site.mjs');
  assert.match(site, /class="defile-pause" aria-pressed="false" aria-label=/);
  const m = site.match(/const PAUSE_DEFILE = (\{[^\n]*\});/);
  assert.deepEqual(Object.keys(Function(`return ${m[1]}`)()).sort(), ['ar', 'en', 'es', 'fr', 'it', 'zh']);
  assert.match(lire('site/app.js'), /\.defile-pause'\)\.forEach[\s\S]{0,200}aria-pressed/);
  assert.match(lire('site/style.css'), /\.defile-zone\.pause \.piste[^{]*\{animation-play-state:paused\}/);
});

test('recherches nommées et identifiant unique des afters', () => {
  const site = lire('src/site.mjs');
  assert.match(site, /role="search" aria-label="\$\{esc\(NOM_RECHERCHE\.agenda/);
  assert.match(site, /role="search" aria-label="\$\{esc\(NOM_RECHERCHE\.rapide/);
  assert.match(site, /clubsTard\.map\(\(x, i\) => carteLieu\(x, ctx, i\)\.replace\(' id="', ' id="tard-'\)\)/);
});
