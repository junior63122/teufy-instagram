// Cohérence avec la source de vérité du directeur (08/12/2026) : ville du directeur (Cannes et Monaco, plus « Niçois »),
// zone couverte (« de Montpellier à Menton »), abonnés arrondis vers le bas (« 14 k », jamais « 14,4 k »),
// chiffres non publiables masqués (téléchargements de l'app), e-mail officiel teufy.app@gmail.com.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TXT } from '../src/site-langues.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('directeur : plus jamais présenté comme niçois, ville Cannes et Monaco', () => {
  const src = lire('src/site-langues.mjs');
  assert.doesNotMatch(src, /Niçois|Born in Nice|Nizzardo|Nizardo|土生土长的尼斯人|ابن نيس/);
  for (const [code, t] of Object.entries(TXT)) assert.ok(t.bio && /Cannes|戛纳|كان/.test(t.bio), `bio sans Cannes (${code})`);
});

test('zone couverte : de Montpellier à Menton, plus « de Nice à Monaco » ni « de Monaco à Saint-Tropez »', () => {
  assert.doesNotMatch(lire('src/site-langues.mjs'), /de Nice à Monaco|from Nice to Monaco|da Nizza a Monaco|de Niza a Mónaco|从尼斯到摩纳哥|من نيس إلى موناكو/);
  assert.doesNotMatch(lire('src/site-contenus.mjs'), /Côte d'Azur, de Monaco à Saint-Tropez/);
  assert.match(lire('src/site-langues.mjs'), /de Montpellier à Menton/);
});

test('chiffres : abonnés arrondis au millier inférieur, téléchargements masqués (non publiables)', () => {
  const nf = (n) => new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 0 }).format(Math.floor(n / 1000) * 1000);
  assert.equal(nf(14393).replace(/\s/g, ' '), '14 k');
  assert.match(lire('src/site.mjs'), /Math\.floor\((abonnes|n) \/ 1000\) \* 1000/); // abonnesCompact (panel tour 2)
  const cfg = JSON.parse(lire('config.json'));
  assert.equal(cfg.site.entreprise.telechargements, '', 'le nombre de téléchargements n\'est pas publiable (source de vérité)');
  assert.equal(cfg.site.email, 'teufy.app@gmail.com');
  assert.match(lire('LICENSE'), /teufy\.app@gmail\.com/);
  assert.doesNotMatch(lire('LICENSE'), /contact@teufyparty\.com/);
});
