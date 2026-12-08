// 08/12/2026 (panel critique simulé, tour 3, lot « style3 ») : photo d'illustration qui ne remplissait que la moitié de la
// fiche, étiquette « Illustration », pastilles « ouvert » qui pulsaient sans fin, liens « source » minuscules, logo invisible
// en contraste forcé, titre de fiche figé avec « grand texte », tuiles de chiffres avec un trou, bloc « Ouverts ce soir ».
// Le CSS est minifié comme au build (src/site.mjs) : on teste ce qui part en ligne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const brut = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const css = brut.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { lieuxOuvertsSource };`)();

// Dernière déclaration d'une propriété pour un sélecteur exact : hors @media (par défaut) ou dans un @media donné.
function derniere(selecteur, prop, { media = null } = {}) {
  let val = null, pile = [], debut = 0;
  for (let k = 0; k < css.length; k++) {
    if (css[k] === '{') { pile.push(css.slice(debut, k).trim()); debut = k + 1; }
    else if (css[k] === '}') {
      const sel = pile.pop(); const parents = pile.slice();
      const corps = css.slice(debut, k); debut = k + 1;
      if (!sel || sel.startsWith('@') || corps.includes('{')) continue;
      const dansMedia = parents.find((x) => x.startsWith('@media'));
      if ((media ? dansMedia !== `@media${media}` : !!dansMedia)) continue;
      if (!sel.split(',').map((x) => x.trim()).includes(selecteur)) continue;
      for (const d of corps.split(';')) { const [p, ...v] = d.split(':'); if (p === prop) val = v.join(':'); }
    }
  }
  return val;
}

test('fiche sans affiche : la photo d\'illustration couvre toute la vignette, sans déformation', () => {
  // Avant : « .fiche-affiche img{height:auto} » (0,1,1) battait « .vignette-ville{height:100%} » (0,1,0).
  assert.equal(derniere('.fiche-affiche .vignette img.vignette-ville', 'height'), '100%');
  assert.equal(derniere('.fiche-affiche .vignette img.vignette-ville', 'object-fit'), 'cover');
  assert.equal(derniere('.fiche-affiche .vignette img.vignette-ville', 'inset'), '0');
  // Cadre au format de la photo (3:2) : pas de grand aplat, pas d'agrandissement flou d'une photo de 800 x 533.
  assert.equal(derniere('.affiche-fiche:has(>.vignette.avec-photo-lieu)', 'aspect-ratio'), '3/2');
});

test('« Illustration » : petite étiquette en minuscules, dans un coin, jamais en capitales sur toute la vignette', () => {
  assert.equal(derniere('.vignette em.illustration', 'text-transform'), 'none');
  const t = parseFloat(derniere('.vignette em.illustration', 'font-size'));
  assert.ok(t > 0 && t <= 0.75, `taille ${t}rem`);
  assert.match(derniere('.vignette em.illustration', 'max-width'), /calc\(100% - \d+px\)/);
  assert.equal(derniere('.vignette em.illustration', 'white-space'), 'nowrap');
  // Téléphone (vignette de 104 px) : 10 px, sans espacement des lettres, dans le coin.
  assert.equal(derniere('.liste .carte .vignette em.illustration', 'font-size', { media: '(max-width:759px)' }), '0.625rem');
  // Le nom de la ville (en bas à gauche) laisse la place à l'étiquette (en bas à droite).
  assert.match(derniere('.affiche:has(em.illustration) .ville-tag', 'max-width'), /calc\(100% - 1\d\dpx\)/);
});

test('pastilles « ouvert » et point Live : 3 pulsations puis fixes, rien avec « réduire les animations »', () => {
  const a = derniere('.lieu-statut.ouvert::before', 'animation');
  assert.ok(a && !/infinite/.test(a) && /\b3$/.test(a), `animation : ${a}`);
  assert.equal(derniere('.point', 'animation-iteration-count'), '3');
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.lieu-statut\.ouvert::before,\.point,\.repere\.en-cours\{animation:none!important\}\}/);
});

test('liens « source » des lieux et fil d\'Ariane : zone tactile d\'au moins 24 px (ici 32 x 44)', () => {
  assert.ok(parseFloat(derniere('.lieu-maj a', 'min-height')) >= 24);
  assert.ok(parseFloat(derniere('.lieu-maj a', 'min-width')) >= 44);
  assert.ok(parseFloat(derniere('.ariane a', 'min-height')) >= 24);
});

test('contraste forcé (Windows) : le logo garde son fond nuit, il ne disparaît plus sur fond clair', () => {
  const i = css.indexOf('@media(forced-colors:active){');
  assert.ok(i >= 0);
  const bloc = css.slice(i, css.indexOf('}}', i) + 2);
  assert.match(bloc, /img\[src\*="img\/logo-"\]\{forced-color-adjust:none;background:#0b0b0f/);
});

test('titre de la fiche soirée : taille en rem (suit « grand texte »), plus jamais un minimum en px', () => {
  const v = derniere('main .fiche-tete h1', 'font-size');
  assert.match(v, /^clamp\([\d.]+rem,/);
  assert.doesNotMatch(v, /\d+px/);
});

test('tuiles de chiffres : grille auto-fit, plus de trou à droite avec 2 tuiles', () => {
  assert.match(derniere('.tarifs-preuves', 'grid-template-columns'), /^repeat\(auto-fit,/);
  assert.match(css, /\.chiffres-teufy li:first-child:nth-last-child\(2\),\.chiffres-teufy li:first-child:nth-last-child\(2\)~li[^{]*\{grid-column:span 3\}/);
});

test('« Ouverts ce soir » : image du lieu en grand (72 px), 2 tuiles par ligne sur téléphone', () => {
  assert.equal(derniere('.pas-ce-soir .pcs-lieux .lieu-mini img', 'width'), '72px');
  assert.equal(derniere('.pas-ce-soir .pcs-lieux', 'grid-template-columns', { media: '(max-width:759px)' }), 'repeat(2,minmax(0,1fr))');
});

// Faux document : juste ce que lit lieuxOuvertsSource.
const lieu = (nom, ville, statut) => ({ dataset: { ville, statut }, outerHTML: nom });
const doc = (l) => ({ querySelectorAll: () => l });
const L = [lieu('Blue Gin', 'monaco', 'ouvert'), lieu('Gustave', 'monaco', 'ouvert'), lieu('Fermé', 'nice', 'ferme'), lieu('Trafalbar', 'nice', 'ouvert'),
  lieu('Bientôt Nice', 'nice', 'bientot'), lieu('Bäzäär', 'cannes', 'soiree'), lieu('Le Swing', 'nice', 'ouvert')];

test('« Ouverts ce soir » : ouverts d\'abord, Nice en tête à statut égal, jamais un lieu fermé', () => {
  assert.deepEqual(F.lieuxOuvertsSource(doc(L)), ['Trafalbar', 'Le Swing', 'Blue Gin', 'Gustave', 'Bäzäär', 'Bientôt Nice']);
  assert.deepEqual(F.lieuxOuvertsSource(doc(L), 3), ['Trafalbar', 'Le Swing', 'Blue Gin']);
});

test('« Ouverts ce soir » : avec une ville choisie, seulement les lieux de cette ville', () => {
  assert.deepEqual(F.lieuxOuvertsSource(doc(L), 6, new Set(['monaco'])), ['Blue Gin', 'Gustave']);
  assert.deepEqual(F.lieuxOuvertsSource(doc(L), 6, new Set(['toulon'])), []);
  assert.deepEqual(F.lieuxOuvertsSource(doc(L), 6, new Set()).length, 6);
  // L'accueil ne cache plus le bloc quand seule une ville est choisie.
  assert.match(app, /if \(seuleVille\) p\.hidden = !p\.villes\(etat\.ville\)/);
});
