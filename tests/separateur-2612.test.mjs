// Décision du comité marketing du 26/12/2026 (personnages simulés, equipe/questions.json « separateur-point-median ») : plus de
// « · » entre deux infos dans le texte du site. Des mots en français (« Club à Nice », « à 20h00 »), une virgule ailleurs,
// un retour à la ligne ou une virgule dans le pied de page. Les titres d'onglet « … · Teufy » restent l'exception écrite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, typeVille, aVille, VIRG, heureCollee, vtLieu, genresTexte, prixAvecCondition, villesFestival } from '../src/site.mjs';
import { LANGUES, TXT } from '../src/site-langues.mjs';

const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Magnolia Café', ville: 'Nice', prix: 10, offres: [{ url: 'a' }, { url: 'b' }], styles: ['techno'], tags: [], genres: 'Techno · House', accroche: '', filtreVille: 'nice', url: '', artistes: [], ...o });

test('séparateur : mots en français (« Club à Nice », « au Cannet »), virgule dans les autres langues', () => {
  assert.equal(typeVille('Club', 'Nice'), 'Club à Nice');
  assert.equal(typeVille('Bar', 'Le Cannet'), 'Bar au Cannet');
  assert.equal(typeVille('Bar', 'Les Arcs'), 'Bar aux Arcs');
  assert.equal(typeVille('Club', ''), 'Club');
  assert.equal(typeVille('', 'Nice'), 'Nice');
  assert.equal(aVille('Monaco'), 'à Monaco');
  assert.equal(typeVille('Club', 'Nice', 'en'), 'Club, Nice');
  assert.equal(typeVille('Club', 'نيس', 'ar'), 'Club، نيس');
  assert.equal(VIRG('zh'), '，');
  assert.equal(genresTexte('Techno · House'), 'Techno, House');
  assert.equal(villesFestival('Toulon et Nice', 'en'), 'Toulon, Nice');
  assert.equal(vtLieu(S()), 'Magnolia Café à Nice');
  assert.equal(heureCollee(S(), TXT.fr), '\u00a0à\u00a023h00');
  assert.equal(prixAvecCondition({ prix: 0, prixCondition: 'consommation obligatoire' }, TXT.fr), 'Gratuit, consommation obligatoire');
});

test('séparateur : carte, vignette, étiquettes et pied de page sans « · » dans les 6 langues', () => {
  P.vignetteTexte(true); P.photosLieux([]);
  try {
    for (const l of LANGUES) {
      const t = TXT[l];
      assert.doesNotMatch(P.vignette(S(), '', t, l), /·/, `${l} : vignette`);
      assert.doesNotMatch(heureCollee(S(), t), /·/, `${l} : heure`);
      const c = P.carte(S(), { t, base: '', lang: l });
      for (const cl of ['quand-long', 'comparer', 'genre']) { const m = c.match(new RegExp(`class="${cl}"[^>]*>([^]*?)</(?:p|span)>`)); if (m) assert.doesNotMatch(m[1], /·/, `${l} : ${cl}`); }
      assert.doesNotMatch(t.heroEtiquette, /·/, `${l} heroEtiquette`); assert.doesNotMatch(t.villeEtiquette('Nice'), /·/, `${l} villeEtiquette`);
      assert.doesNotMatch(t.js.ouvertJusqua, /·/, `${l} ouvertJusqua`);
      const g = P.gabarit({ lang: l, t, titre: 'Soirées à Nice · Teufy', description: 'D', chemin: '', base: './', corps: '<p>c</p>', compte: '@teufy_official' });
      assert.doesNotMatch(g.slice(g.indexOf('<footer')), /·/, `${l} : pied de page`);
    }
  } finally { P.vignetteTexte(false); }
  assert.equal(TXT.fr.villeEtiquette('Antibes'), "Agenda d'Antibes");
  assert.equal(TXT.fr.comparerN(2), 'Comparer 2 prix');
  assert.equal(TXT.fr.heroEtiquette, "Agenda de la Côte d'Azur");
});

test('séparateur : les modèles traités du générateur n\'écrivent plus « · » (lieux, compteurs, pied de page)', () => {
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  for (const re of [/\$\{l\.ville \? ` · \$\{esc\(villeLangue/, /\$\{esc\(t\.comparer\)\} · /, /<strong>Teufy<\/strong> · /, /<\/a> · <a href="\$\{accueil\}/, /class="bs-sep"/,
    /\$\{esc\(nom\)\} · <b class="jc-n">/, /enJournee\(s\) \? ` · /, /\$\{d\.sources\?\.\[0\] \? ` · /]) assert.doesNotMatch(src, re, String(re));
});
