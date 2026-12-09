// 09/12/2026 : panel critique simulé, tour 17 (lot site). Régressions du tour 16 : billet crème (date et lieu corail sur crème
// à 3,95:1, heure à 3,3:1, textes de 9,9 px et 8,5 px), barre collante de la fiche au texte 200 % (« Bille / ts », 31 % de
// l'écran) ; liens des festivals sous 32 px. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
// Déclarations de toutes les règles dont la liste de sélecteurs contient exactement « sel » (dans l'ordre du fichier).
const regles = (sel) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').map((x) => x.trim()).includes(sel)).map((m) => m[2]);
// Dernière valeur d'une propriété (ou variable) pour un sélecteur, comme la cascade (même spécificité).
const valeur = (sel, prop) => { let v = null; for (const d of regles(sel)) for (const m of d.matchAll(new RegExp(`(?:^|;)\\s*${prop.replace(/[-]/g, '\\-')}:([^;]+)`, 'g'))) v = m[1].trim(); return v; };
const racine = (nom) => valeur(':root', `--${nom}`);
const couleur = (v) => {
  v = v.trim(); const r = v.match(/^var\(--([\w-]+)\)$/); if (r) return couleur(racine(r[1]));
  const h = v.replace('#', ''); assert.match(h, /^[0-9a-f]{6}([0-9a-f]{2})?$/i, `couleur lisible : ${v}`);
  return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
};
const sur = (avant, fond) => avant.rgb.map((c, i) => c * avant.a + fond.rgb[i] * (1 - avant.a)); // couleur transparente posée sur le fond
const lum = (rgb) => { const [r, g, b] = rgb.map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test('panel17 1 : billet crème : date, heure, lieu et texte à 4,5:1 au moins sur le crème (WCAG AA)', () => {
  const sel = '.vignette.vtypo.vt-creme';
  const fond = couleur(valeur(sel, '--vt-fond'));
  for (const v of ['--vt-accent', '--vt-texte', '--vt-doux']) {
    const c = couleur(valeur(sel, v)), r = ratio(sur(c, fond), fond.rgb);
    assert.ok(r >= 4.5, `${v} sur crème : ${r.toFixed(2)}:1`);
  }
  // Le fond crème du papier un peu plus sombre relevé par axe (#eeeae1) passe aussi.
  assert.ok(ratio(couleur(valeur(sel, '--vt-accent')).rgb, couleur('#eeeae1').rgb) >= 4.5);
  // Bloc du style : encre nuit sur corail.
  assert.ok(ratio(couleur('var(--nuit)').rgb, couleur('var(--corail)').rgb) >= 4.5);
  // Les autres teintes du billet gardent aussi 4,5:1 (accent et texte sur leur fond uni).
  assert.ok(ratio(couleur(valeur('.vignette.vtypo.vt-nuit', '--vt-accent')).rgb, couleur('var(--nuit)').rgb) >= 4.5);
  assert.ok(ratio(couleur(valeur('.vignette.vtypo.vt-corail', '--vt-accent')).rgb, couleur('var(--corail)').rgb) >= 4.5);
});

test('panel17 1 : l\'heure du billet n\'est plus éclaircie par une opacité', () => {
  const o = valeur('.vtypo .vt-h', 'opacity');
  assert.ok(o === null || Number(o) === 1, `opacité de .vt-h : ${o}`);
});

test('panel17 1 : textes des billets jamais sous 12 px (plus de 9,9 px ni de 8,5 px)', () => {
  assert.match(valeur('.vtypo .vt-date', 'font-size'), /^max\(\.75rem,/, 'date : 12 px au moins');
  const petit = css.slice(css.lastIndexOf('@container vt (max-width:170px){.vtypo .vt-style'));
  assert.match(petit, /\.vtypo \.vt-court,\.vtypo \.vt-lieu\{font-size:max\(12px,11\.5cqw\)\}/, 'petite vignette : 12 px au moins');
  // Aucune taille fixe sous 12 px dans les règles des billets.
  for (const m of css.matchAll(/([^{}]*\.vt-[\w-]+[^{}]*)\{([^{}]*)\}/g)) {
    const t = m[2].match(/font-size:([\d.]+)(px|rem)(?![^;]*\))/);
    if (t) assert.ok((t[2] === 'rem' ? Number(t[1]) * 16 : Number(t[1])) >= 12, `${m[1].trim()} : ${t[0]}`);
  }
});

test('panel17 2 : barre « Billets » : le bouton ne coupe jamais son mot, il passe sous le prix s\'il manque de place', () => {
  assert.ok(regles('.barre-billets').some((d) => /flex-wrap:wrap/.test(d)));
  const b = regles('.barre-billets .bouton').join(';');
  assert.match(b, /flex:none/); assert.match(b, /white-space:nowrap/); assert.match(b, /overflow-wrap:normal/);
  // Cette règle vient après celle du tour 16 qui autorisait la coupure de tous les boutons.
  assert.ok(css.lastIndexOf('.barre-billets .bouton{flex:none') > css.lastIndexOf('.bouton,.carte .actions .bouton,.carte .actions .lien{white-space:normal'));
});

test('panel17 2 : barres collantes au-delà de 20 % de l\'écran : elles ne collent plus', () => {
  assert.match(css, /html\.collants-lourds \.je-cherche\{position:static\}/);
  assert.match(css, /@media\(max-width:759px\)\{html\.collants-lourds \.barre-billets,html\.collants-lourds \.barre-billets\[hidden\][^{]*\{position:static!important;display:flex!important/, 'sur téléphone seulement (la barre reste cachée sur ordinateur)');
  assert.match(css, /html\.collants-lourds\.barre-lourde \.barre\{position:relative\}/);
  // app.js : mesure de l'en-tête, de « Je cherche » et de la barre Billets (même cachée), seuil d'environ 20 %.
  const f = app.slice(app.indexOf("const collants = ['.barre', '.je-cherche', '.barre-billets']"));
  assert.ok(f.length > 100, 'mesure présente');
  assert.match(f, /classList\.toggle\('collants-lourds', total > ecran \* 0\.2\d?\)/);
  assert.match(f, /new ResizeObserver/, 'suit le texte agrandi après le chargement');
  // Simulation : texte 200 % sur 375 x 667 (en-tête 59 px + barre 145 px = 31 %) → classe posée ; texte normal (128 px) → non.
  const seuil = Number(f.match(/total > ecran \* (0\.\d+)/)[1]);
  assert.ok(59 + 145 > 667 * seuil); assert.ok(59 + 69 <= 667 * seuil); assert.ok(59 + 69 <= 640 * seuil, 'téléphone de 640 px au texte normal : la barre reste collante');
});

test('panel17 7 : liens « Site officiel » et Instagram des festivals : cibles de 32 px', () => {
  assert.ok(regles('.lieu-liens a.lien').some((d) => /min-height:32px/.test(d) && /display:inline-flex/.test(d)));
});
