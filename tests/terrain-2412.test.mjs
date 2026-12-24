// Contrôle terrain du 24/12/2026 : chaque défaut corrigé reçoit le test qui l'aurait détecté (identifiant dans le titre).
// Les testeurs sont des simulations, pas de vrais humains. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const app = lireF('site/app.js'), css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { planGrille };`)();

test('E-02 : les copies « Tendance du moment » de /clubs-bars/ n’ont plus le même id que la fiche de leur ville', () => {
  const t = TXT.fr, tr = (x) => x, ctx = { t, tr, base: '../', lang: 'fr' };
  const lieux = ['high-club-nice', 'boka-club-toulon', 'jimmy-z-monte-carlo-monaco'].map((slug, i) => ({ nom: `Lieu ${i}`, type: 'club', ville: 'Nice', slug }));
  // Bloc Tendance (tendance = true) puis les listes par ville (tendance = false), comme dans pageLieux.
  const html = lieux.map((l, i) => P.carteLieu(l, ctx, i, true)).join('') + lieux.map((l, i) => P.carteLieu(l, ctx, i)).join('');
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `id en double : ${ids.join(', ')}`);
  // L'ancre #high-club-nice mène à la fiche de la section de la ville, pas à la copie Tendance.
  assert.match(P.carteLieu(lieux[0], ctx, 0), /<article class="fiche-lieu[^"]*" id="high-club-nice"/);
  assert.match(P.carteLieu(lieux[0], ctx, 0, true), /<article class="fiche-lieu tendance[^"]*" id="tendance-high-club-nice"/);
  // Le lien de la copie mène toujours à la page du lieu.
  assert.match(P.carteLieu(lieux[0], ctx, 0, true), /href="\.\.\/clubs-bars\/high-club-nice\/"/);
});

test('E-03 : les grilles de lieux (.fiches) sont tassées en colonnes comme les grilles de soirées, sans carte étirée', () => {
  const GR = app.match(/const GR = '([^']+)';/);
  assert.ok(GR, 'sélecteur des grilles tassées');
  assert.ok(GR[1].startsWith('main .grille,'), 'les grilles de soirées restent tassées');
  assert.ok(GR[1].endsWith(',main .fiches[data-max]:not([data-grouper])'), 'grilles des annuaires de lieux tassées (pas les listes regroupées ni le classement Tendance, sans data-max)');
  assert.match(app, /const completerRangees = \(\) => \{ completerRangees0\(\); qsa\(GR\)\.forEach\(tasser\); \};/);
  assert.match(app, /x\.querySelectorAll\(GR\)\.forEach\(tasser\); if \(x\.matches\(GR\)\) tasser\(x\);/, 'section de lieux tassée quand elle s’affiche');
  // Jamais de vide sous le texte d'une carte de lieu (panel 26) : la dernière carte d'une colonne n'est pas étirée.
  assert.match(css, /\.fiches\[data-tasse\]>\.fiche-lieu\{align-self:start!important\}/);
  // Section Monaco relevée le 19/12 en 1440 px (hauteurs des 6 cartes, écart 18 px) : en rangées fixes, 288 px de vide sous
  // New Moods ; tassées, l'écart entre le bas des colonnes est bien plus petit.
  const h = [528, 279, 567, 502, 239, 413], ecart = 18;
  const rangees = Math.max(...[0, 3].flatMap((d) => { const r = h.slice(d, d + 3), m = Math.max(...r); return r.map((x) => m - x); }));
  assert.equal(rangees, 288);
  const p = F.planGrille(h.map((x) => ({ h: x, hLarge: 0, cap: 0 })), 3, ecart);
  const bas = [0, 0, 0], nb = [0, 0, 0];
  h.forEach((x, i) => { const c = p.col[i]; bas[c] += (nb[c] ? ecart : 0) + x; nb[c]++; });
  assert.ok(Math.max(...bas) - Math.min(...bas) <= 120, `bas des colonnes : ${bas.join(', ')}`);
});

test('E-04 : la mini-carte ne décale plus la page (mentions repliées dès leur pose)', () => {
  const nc = app.slice(app.indexOf('const nouvelleCarte = '), app.indexOf('return m;', app.indexOf('const nouvelleCarte = ')));
  // Les mentions ne sont plus posées dépliées puis repliées au chargement (décalage de 0,02 à 0,16 relevé) :
  // elles sont ajoutées au chargement et repliées dans la même tâche.
  assert.doesNotMatch(nc.slice(0, nc.indexOf("m.once('load'")), /AttributionControl/);
  assert.match(nc, /m\.once\('load', \(\) => \{ m\.addControl\(new ml\.AttributionControl\(\{ compact: true \}\), 'bottom-right'\); if \(conteneur\.clientWidth < 720\) conteneur\.querySelector\('\.maplibregl-ctrl-attrib'\)\?\.classList\.remove\('maplibregl-compact-show'\);/);
  // Place réservée : hauteur fixe de la mini-carte.
  assert.match(css, /\.mini-carte\{height:240px;/);
});
