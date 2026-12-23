// 23/12/2026 : chiffres annuels de Teufy sur /a-propos/#chiffres (source de vérité, projets/teufy/donnees/chiffres.yaml).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P } from '../src/site.mjs';
import { TRAD_FIXES } from '../src/site-langues.mjs';

const T = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8')).site;
const trDe = (lang) => (x) => (lang === 'fr' ? x : TRAD_FIXES[x]?.[lang] || x);

test('historique : valeurs de la source de vérité (2026 exact), sans « net » ni « environ »', () => {
  assert.deepEqual(T.entreprise.historique, [[2021, 12231, null], [2022, 58460, null], [2023, 146480, null], [2024, 264400, null], [2025, 342800, 124980], [2026, 384700, 165214]]);
  const h = P.blocHistorique({ tr: trDe('fr'), T, lang: 'fr' });
  for (const v of ['12 231', '58 460', '146 480', '264 400', '342 800', '124 980', '384 700', '165 214']) assert.ok(h.replace(/[\u202f\u00a0]/g, ' ').includes(v), v);
  assert.ok(!/\bnet\b|environ|≈/.test(h));
  assert.ok(h.includes('class="histo-teufy" aria-hidden="true"'));
  assert.ok(h.includes('id="chiffres"'));
});

test('historique : traduit dans les 5 autres langues', () => {
  for (const lang of ['en', 'it', 'es', 'zh', 'ar']) {
    const h = P.blocHistorique({ tr: trDe(lang), T, lang });
    assert.ok(!/chiffre d'affaires|bénéfice|Nos chiffres/.test(h), lang);
    assert.ok(h.includes('2025'), lang);
  }
});

test('historique : rien sans données', () => {
  assert.equal(P.blocHistorique({ tr: (x) => x, T: { entreprise: {} }, lang: 'fr' }), '');
});
