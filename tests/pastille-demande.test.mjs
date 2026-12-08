// Directeur, 08/12/2026 : « retire la pastille très demandée » (note de buzz estimée, pas des ventes : fausse rareté)
// et « mets 200 partenaires » (page Partenaires : plus le nombre de logos affichés).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
const contenus = readFileSync(new URL('../src/site-contenus.mjs', import.meta.url), 'utf8');

test('aucune pastille « Très demandée » affichée', () => {
  assert.doesNotMatch(site, /esc\(t\.tresDemandee\)/);
  assert.doesNotMatch(contenus, /Très demandée/);
});

test('la vitrine des partenaires annonce le nombre décidé, pas le nombre de logos', () => {
  assert.match(site, /t\.vitrineN\.replace\('\{n\}', `\$\{T\?\.nbPartenaires/);
  assert.doesNotMatch(site, /vitrineN\.replace\('\{n\}', Math\.max\(l\.length/);
});
