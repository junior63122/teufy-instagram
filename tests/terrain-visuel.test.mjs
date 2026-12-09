// 09/12/2026 : contrôle terrain (lot navigation et visuel). Contrôles sans réseau ni IA ; les comportements dans le navigateur
// sont rejoués par outils/tester-scenarios.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';
import { titreTraduit } from '../src/filtre-agenda.mjs';

const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');

test('Noël (et toutes les sélections) : choisies sur la soirée d\'origine, pas sur le nom traduit', () => {
  const S = (id, nom, jour) => ({ id, nom, jour, accroche: '', styles: [], prix: null });
  const fr = [S('a', 'Electro Party DJ de Noël', '2026-12-19'), S('b', 'Techno', '2026-12-19'), S('c', 'Christmas Party', '2026-12-20')];
  const noel = P.SELECTIONS.find((x) => x.slug === 'noel');
  for (const l of LANGUES) {
    // Nom traduit qui ne contient plus « Noël » (cas de /it/noel/ : « Festa elettronica… »).
    const tr = fr.map((s) => ({ ...s, nom: s.id === 'a' ? 'Festa elettronica DJ' : titreTraduit(s.nom, l) }));
    assert.deepEqual(P.soireesSelection(noel, fr, tr, Date.parse('2026-12-10T12:00:00Z')).map((x) => x.id), ['a', 'c'], l);
  }
  assert.match(src, /soirees: soireesSelection\(sel, soirees, sl, now\)/, 'les pages de sélection passent par soireesSelection');
});

test('Liste partagée (?liste=) : jamais écrasée par les filtres mémorisés ; « Tout ajouter » met à jour le compteur', () => {
  assert.match(app, /if \(!q0 && !listePartagee\.size && cartes\.length && document\.querySelector\('\.filtres'\)\) reprendreFiltres\(\)/);
  assert.match(app, /f\.quand === 'liste' && !listePartagee\.size\) f\.quand = 'tout'/, 'un filtre « liste » mémorisé sans lien ne vide pas l\'agenda');
  const ajout = app.match(/ajouter\.addEventListener\('click', \(\) => \{[^\n]*/)[0];
  assert.match(ajout, /majNbFav\(\)/);
});

test('Sélecteur de langue : garde la recherche et l\'ancre ; 404 : titre de l\'onglet traduit', () => {
  assert.match(app, /details\.langues a\[hreflang\][^\n]*u\.search = location\.search/);
  const js404 = readFileSync(new URL('../site/page-404.js', import.meta.url), 'utf8');
  assert.match(js404, /document\.title = d\.dataset\.titre/);
});

test('Menu en chinois et en arabe : aria-label et « Occitanie » traduits', () => {
  const T = { directeur: 'X', nbPartenaires: '200' };
  for (const l of ['zh', 'ar']) {
    const h = P.gabarit({ lang: l, t: TXT[l], titre: 'x', description: 'x', chemin: 'faq/', base: '../', corps: '', compte: '@teufy_official', T });
    assert.doesNotMatch(h, /<nav class="nav" aria-label="Menu">/, l);
    const occ = [...h.matchAll(/<a href="[^"]*occitanie\/"[^>]*>([^<]*)/g)].map((m) => m[1]);
    assert.ok(occ.length, `${l} : lien Occitanie présent`);
    assert.ok(occ.every((x) => !/Occitanie/.test(x)), `${l} : ${occ.join(' | ')}`);
  }
});

test('Champ de recherche : exemple court sur téléphone dans les 6 langues', () => {
  for (const l of LANGUES) {
    assert.ok(TXT[l].placeholderCourt && TXT[l].placeholderCourt.length <= 24, `${l} : ${TXT[l].placeholderCourt}`);
    assert.ok(TXT[l].placeholderCourt.length < TXT[l].placeholder.length, l);
  }
  assert.match(app, /matchMedia\('\(max-width:480px\)'\)[^\n]*phCourt/);
});

test('CSS : survol des titres de carte réservé aux souris, sans barrer la 2e ligne ; pas d\'arc orange seul ; langues entières', () => {
  // La règle de soulignement n'existe plus hors @media(hover:hover).
  const horsMedia = css.replace(/@media\(hover:hover\)\{(?:[^{}]*\{[^{}]*\})*\}/g, '');
  assert.doesNotMatch(horsMedia, /\.carte:hover h3 a[^{]*\{[^}]*text-decoration:underline/);
  const r = css.match(/@media\(hover:hover\)\{\.carte:hover h3 a,\.fiche-lieu:hover h3 a\{([^}]*)\}/);
  assert.ok(r, 'règle de survol sous hover:hover');
  assert.ok(parseFloat(r[1].match(/text-underline-offset:([\d.]+)px/)[1]) <= 2, 'trait proche du texte (titres à interligne 1)');
  // Le trait de fond (background-size 100% 2px) au survol barrait la 2e ligne : plus jamais réactivé sur les titres de carte.
  assert.doesNotMatch(css, /\.carte h3 a:(?:hover|focus-visible)[^{]*\{[^}]*background-size:100%/);
  assert.match(css, /@media\(hover:hover\)\{\.carte h3 a:hover\{text-decoration:underline[^}]*text-underline-offset:2px\}\}/);
  assert.match(css, /\.fiche-lieu\.lieu-entete\.lieu-sans-visuel\{border-top:0;border-radius:0\}/);
  assert.match(css, /\.langues-pied a\{[^}]*white-space:nowrap/);
  // Bouton « Couper la neige » : le bandeau s'aligne sur la colonne de contenu (1240 px, marge 16 px) sur ordinateur.
  assert.match(css, /\.bandeau-zone:has\(>\.arret-decor\)\{padding-inline:max\(0px,calc\(\(100% - 1240px\) \/ 2 \+ 16px\)\) max\(8px,calc\(\(100% - 1240px\) \/ 2 \+ 16px\)\)\}/);
});
