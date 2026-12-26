// 08/12/2026 : panel critique simulé, tour 6 (lot « visuel ») : carte texte qui ne fait plus « image non chargée »
// (petite vignette : date, style, lieu ; crème contrastée ; fiche en bandeau compact), en-tête des pages artistes sans
// grand vide, bandeaux de /manger-tard/ dans la DA. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const sansCommentaires = css.replace(/\/\*[\s\S]*?\*\//g, '');
const S = { id: 'essai', nom: 'Réveillon du Nouvel An', debut: '2026-12-31T23:00:00+01:00', fin: '', jour: '2026-12-31', lieu: 'Magnolia Café', ville: 'Nice', adresse: '', prix: null, offres: [], styles: [], tags: [], genres: '', url: '', instagram: '' };
const T = { directeur: 'X', nbPartenaires: '200' };
// Règles CSS (sélecteur → déclarations) hors commentaires, dans l'ordre du fichier.
const regles = (sel) => [...sansCommentaires.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').map((x) => x.trim()).includes(sel)).map((m) => m[2]);

test('panel6 : petite vignette des listes = date courte + style + lieu (6 langues), plus seulement un mot sur un aplat', () => {
  P.vignetteTexte(true);
  P.photosLieux([]);
  try {
    for (const l of LANGUES) {
      const v = P.vignette(S, '', TXT[l], l);
      assert.match(v, /<span class="vt-court">[^<]*31[^<]*<\/span>/, `${l} : date courte`);
      assert.match(v, /class="vt-lieu"><span dir="auto"(?: data-ville="[^"]*")?>Magnolia Café(?: à |, |، |，)Nice/, `${l} : lieu`); // panel tour 21
      assert.match(v, /<span class="vt-echo">(<span>[^<]+<\/span>){3}<\/span><span class="vt-style"/, `${l} : le style répété remplit le haut`);
      assert.doesNotMatch(v, /[\p{Extended_Pictographic}]/u, `${l} : pas d'emoji`);
    }
    assert.match(P.vignette(S, '', TXT.fr, 'fr'), /<span class="vt-court">31 déc\.<\/span>/);
  } finally { P.vignetteTexte(false); }
  // En petite taille, la date courte et le lieu sont affichés (la v2 masquait tout sauf le style).
  const petit = sansCommentaires.slice(sansCommentaires.lastIndexOf('@container vt (max-width:170px){\n'));
  assert.match(petit, /\.vtypo \.vt-haut,\.vtypo \.vt-bas\{display:flex\}/);
  assert.match(petit, /\.vtypo \.vt-court\{display:block/);
  assert.match(petit, /\.vtypo \.vt-lieu\{font-size:\.75rem/, 'lieu lisible (12 px, panel tour 9)');
});

test('panel6 : carte crème contrastée (bloc corail et cadre nuit), jamais crème sur crème', () => {
  assert.ok(regles('.vtypo.vt-creme .vt-style').some((d) => /background:var\(--corail\)/.test(d) && /color:var\(--nuit\)/.test(d)));
  assert.ok(regles('.vignette.vtypo.vt-creme::before').some((d) => /border:2px solid var\(--nuit\)/.test(d)));
});

test('panel6 : sur la fiche, la carte texte est un bandeau compact (le titre, la date et le bouton restent au premier écran)', () => {
  const r = regles('.affiche-fiche:has(>.vtypo)');
  assert.ok(r.some((d) => /aspect-ratio:16\/10/.test(d)), 'téléphone : 16:10');
  assert.match(sansCommentaires, /@media\(min-width:860px\)\{\.affiche-fiche:has\(>\.vtypo\)\{aspect-ratio:4\/3\}\}/, 'ordinateur : 4:3');
  assert.ok(!regles('.affiche-fiche .vtypo .vt-nom').some((d) => /display:none/.test(d)), 'panel tour 8 : le nom de la soirée reste sur la carte texte');
  P.vignetteTexte(true);
  try {
    const html = P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T, chemin: 'soiree/essai/', s: S, soirees: [S], maj: '', lieux: [] });
    const m = html.slice(html.indexOf('<main'));
    assert.ok(m.indexOf('<h1') < m.indexOf('class="affiche-fiche'), 'le titre passe avant la carte texte');
  } finally { P.vignetteTexte(false); }
});

test('panel6 : page artiste sans photo, pas de grand vide au-dessus du nom ; partage en haut de l\'en-tête', () => {
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  const f = site.slice(site.indexOf('function pageArtiste('), site.indexOf('function pageArtistes('));
  const texte = f.slice(f.indexOf('<div class="artiste-texte">'), f.indexOf('</section>`;'));
  assert.ok(texte.indexOf("boutonPartage(t.partager, 'hero-partage')") > texte.indexOf('</div>'), 'bouton de partage hors du bloc de texte');
  assert.ok(regles('.artiste-hero.sans-photo').some((d) => /min-height:0/.test(d)));
});

test('panel6 : /manger-tard/ : bandeaux dans la DA (nuit ou crème, pictogramme corail), plus de vert, jaune ou violet', () => {
  // Panel tour 14 : plus de bandeau (liste compacte) ; les règles qui restent gardent la DA.
  for (const sel of ['.tard-bandeau', '.fiche-tard .tard-bandeau', '.fiche-tard.cat-pizza .tard-bandeau', '.fiche-tard.cat-couverts .tard-bandeau', '.fiche-tard.cat-croissant .tard-bandeau', '.fiche-tard.cat-verre .tard-bandeau', '.fiche-tard.cat-tasse .tard-bandeau'])
    for (const d of regles(sel)) assert.doesNotMatch(d, /#3dff8a|#14966e|#ffc83c|#ff9a3c|#8250ff|#28aaff|#a0643c/i, sel);
  assert.ok(regles('.fiche-tard .tard-ico svg').some((d) => /color:var\(--corail\)/.test(d)), 'pictogramme corail, petit, dans la ligne du type');
  const c = P.carteTardive({ nom: 'Snack Test', type: 'manger-tard', categorie: 'Snack', ville: 'Nice', horaires: 'lun-dim 18h-5h', source: 'https://www.openstreetmap.org/', adresse: '1 rue Test' }, (x) => x, 0, 'fr');
  assert.doesNotMatch(c, /class="tard-bandeau"/);
  assert.match(c, /<p class="genre tard-genre"><span class="tard-ico" aria-hidden="true"><svg[^]*?<\/svg><\/span>Snack à Nice<\/p><h3>Snack Test<\/h3>/);
});

test('panel6 : styles traduits sur la carte texte, la vignette photo et la page artiste (plus de « Électro » en anglais)', () => {
  P.vignetteTexte(true);
  P.photosLieux([]);
  try {
    const e = { ...S, genres: 'Électro · House', styles: [] };
    assert.match(P.vignette(e, '', TXT.en, 'en'), /<span class="vt-style" dir="auto">Electro<\/span>/);
    assert.match(P.vignette(e, '', TXT.fr, 'fr'), /<span class="vt-style" dir="auto">Électro<\/span>/);
  } finally { P.vignetteTexte(false); }
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /<small>\$\{esc\(genresTexte\(genresLangue\(/, 'vignette photo');
  assert.match(site, /a\.styles\.map\(\(x\) => `<span class="puce">\$\{esc\(genresLangue\(x, lang\)\)\}/, 'puces de la page artiste');
});
