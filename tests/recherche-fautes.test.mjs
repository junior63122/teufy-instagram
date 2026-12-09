import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Recherche du site (site/app.js) : fautes de frappe relevées par les clients simulés du 08/12/2026.
const src = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const AIDES_LGBT = src.slice(src.indexOf('const RE_LGBT ='), src.indexOf('// (fin des aides de recherche LGBTQ+)'));
const debut = src.indexOf('  const proche = '), fin = src.indexOf('  // Peu de soirées ce soir');
const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const { trouveTexte } = new Function('norm', `${AIDES_LGBT}\n${src.slice(debut, fin)};return { trouveTexte };`)(norm);

test('une faute de frappe trouve quand même la soirée', () => {
  for (const [q, t] of [["Wado X L'Ante", "Wado X L'Antre 2"], ['Muno’S Hi Fi', 'Mungo’S Hi Fi'], ['DDJØK', 'DÏDJØK'], ['Le Dix-uit', 'Le Dix-Huit'],
    ['Nw Year’s Eve', 'New Year’s Eve Bar Crawl'], ["Ls Copains d'Abord", "Les Copains d'Abord"], ['Nouvel An Saint-Sylvesre', 'Nouvel An Saint-Sylvestre'],
    ['L’Atre', 'L’Antre – Psytrance'], ['25 Rte des', '245 Rte des Lucioles']]) assert.ok(trouveTexte(norm(t), norm(q)), q);
});

test('pas de faux résultat', () => {
  assert.equal(trouveTexte(norm('Soirée techno au High Club'), norm('reggae')), false);
  assert.equal(trouveTexte(norm('Les Copains'), norm('zelli')), false);
  assert.equal(trouveTexte(norm('Soirée techno'), norm('%')), false);
});
