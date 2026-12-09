// Panel tour 29 (09/12/2026), lot « pages » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P } from '../src/site.mjs';
import { cssCritique, decouperCss, cleRegle } from '../src/css-critique.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const brut = lireF('site/style.css');
const css = brut.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const critique = JSON.parse(lireF('site/css-critique.json')).groupes;
const ctx = (lang) => ({ lang, t: TXT[lang], tr: (x) => P.trad(lang, x), base: '../../', compte: '@teufy_official', T: {}, maj: '' });
const lieu = { nom: 'Lieu test', ville: 'Nice', slug: 'lieu-test-nice', type: 'club', adresse: '1 rue de test, 06000 Nice', details: { horaires: 'ven-sam 23h-5h', dress_code: 'Tenue correcte', le: '2026-12-01T00:00:00Z', sources: ['https://exemple.fr/'] } };
const soireeSans = { id: 'je-dis-techno-2026-12-10', nom: 'Je Dis Techno', debut: '2026-12-10T23:00:00+01:00', ville: 'Nice', lieu: 'Autre lieu', genre: 'Techno', styles: ['techno'], billets: [], offres: [] };
const soireeAvec = { ...soireeSans, id: 'avec-affiche-2026-12-11', nom: 'Avec affiche', affiche: 'site/affiches/inexistante.jpg', dims: [800, 1000] };

test('panel29 1 : carte compacte de soirée jamais dans la colonne étroite des soirées d\'un lieu (« Je-/Dis-/Tech/no »)', () => {
  // Toutes les règles de la carte compacte horizontale (vignette 116 px à gauche) excluent .lieu-etroit.
  const regles = decouperCss(css).filter((n) => n.type === 'regle' && n.ctx.join() === '@media(min-width:760px)' && /grid-template-columns:132px|width:116px|grid-column:2;grid-row:1/.test(n.texte));
  assert.equal(regles.length, 3, 'les trois règles de mise en page compacte');
  for (const r of regles) assert.match(r.sel, /^\*:not\(\.lieu-etroit\)>\.grille>\.carte/, r.sel);
  // Lieu avec visuel (affiche à droite de l'en-tête) : la grille des soirées est dans la colonne étroite.
  const avec = P.pageLieu({ ...ctx('fr'), chemin: 'clubs-bars/lieu-test-nice/', l: lieu, soirees: [soireeAvec, soireeSans], lieux: [lieu] });
  assert.match(avec, /<div class="lieu-tete avec-visuel">/);
  assert.match(avec, /<section class="lieu-bloc lieu-etroit" id="soirees-lieu">/);
});

test('panel29 2 : en-tête d\'un lieu sans visuel : infos pratiques à droite, soirées sur toute la largeur (6 langues)', () => {
  for (const lang of ['fr', 'en', 'it', 'es', 'zh', 'ar']) {
    const h = P.pageLieu({ ...ctx(lang), chemin: 'clubs-bars/lieu-test-nice/', l: lieu, soirees: [], lieux: [lieu], toutes: [soireeSans] });
    const tete = h.slice(h.indexOf('<div class="lieu-tete'), h.indexOf('</article>'));
    assert.match(tete, /^<div class="lieu-tete avec-infos">/, lang);
    assert.match(tete, /<section class="lieu-bloc lieu-infos-tete">/, `${lang} : infos dans l'en-tête`);
    assert.match(tete, /class="lieu-infos"/, lang);
    assert.match(tete, /class="lieu-actions"/, `${lang} : itinéraire dans l'en-tête`);
    assert.equal((h.match(/class="lieu-infos"/g) || []).length, 1, `${lang} : infos pratiques une seule fois`);
    assert.match(h, /<div class="lieu-grille seule">\s*<section class="lieu-bloc">/, `${lang} : soirées seules, pleine largeur`);
  }
  // Ni soirée ni visuel : pas de grille vide.
  const vide = P.pageLieu({ ...ctx('fr'), chemin: 'clubs-bars/lieu-test-nice/', l: lieu, soirees: [], lieux: [lieu], toutes: [] });
  assert.doesNotMatch(vide, /class="lieu-grille/);
  const m = css.match(/@media\(min-width:900px\)\{\.lieu-tete\.avec-infos\{([^}]*)\}/)?.[1] || '';
  assert.match(m, /display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(340px,440px\)/);
  assert.match(css, /@media\(min-width:980px\)\{\.lieu-grille\.seule\{grid-template-columns:minmax\(0,1fr\)\}\.lieu-grille\.seule>\.lieu-bloc:first-child\{position:static\}\.lieu-grille\.seule \.grille\{grid-template-columns:repeat\(auto-fill,minmax\(320px,1fr\)\)\}\}/,
    'la colonne des soirées ne devient pas collante ; 3 colonnes (texte des cartes compactes lisible)');
  // La grille rangée par le script (colonnes tassées) n'apparaît qu'une fois rangée : pas de cartes qui sautent (CLS 0,09 à 0,14 mesuré).
  assert.match(css, /@media\(min-width:980px\) and \(scripting:enabled\)\{\.lieu-grille\.seule \.grille:not\(\[data-tasse\]\)\{visibility:hidden;animation:lieu-montre 0s 1\.5s forwards\}\}/);
  assert.match(css, /@keyframes lieu-montre\{to\{visibility:visible\}\}/);
  assert.match(lireF('site/app.js'), /g\.dataset\.tasse = '1'/, 'le script marque la grille rangée');
});

test('panel29 3 : /ce-soir/ : la section des lieux ouverts n\'est plus en content-visibility (43 000 px au chargement)', () => {
  const regles = decouperCss(css).filter((n) => n.type === 'regle' && !n.ctx.length);
  const derniere = regles.filter((n) => /(^|,)#lieux-ouverts(,|$)/.test(n.sel) && /content-visibility/.test(n.texte)).pop();
  assert.ok(derniere, 'règle présente');
  assert.match(derniere.texte, /content-visibility:visible/);
  // Elle passe après la règle générale .bloc-large (content-visibility:auto) dans la feuille.
  const iGen = css.indexOf('.bloc-large,.qui,.insta,.orga2,.pros,.pied{content-visibility:auto');
  assert.ok(iGen >= 0 && css.lastIndexOf('#lieux-ouverts{content-visibility:visible}') > iGen);
  assert.match(cssCritique(css, critique['ce-soir']), /#lieux-ouverts\{content-visibility:visible\}/, 'dès le premier rendu');
});

test('panel29 4 : feuille critique à jour : les nouvelles règles des pages de lieu et de la carte compacte y sont (pas de saut au chargement)', () => {
  const cles = new Set(decouperCss(css).filter((n) => n.type === 'regle').map(cleRegle));
  for (const [g, liste] of Object.entries(critique)) for (const k of liste) if (/lieu-etroit|avec-infos|lieu-infos-tete|lieu-grille\.seule|#lieux-ouverts/.test(k)) assert.ok(cles.has(k), `${g} : clé « ${k} » absente de la feuille`);
  const lieux = cssCritique(css, critique.lieux);
  assert.match(lieux, /\.lieu-tete\.avec-infos\{display:grid/);
  assert.match(lieux, /\.lieu-tete\.avec-infos>\.lieu-infos-tete\{grid-area:infos/);
  assert.match(lieux, /\.lieu-grille\.seule\{/);
  for (const g of ['accueil', 'agenda', 'lieux']) assert.match(cssCritique(css, critique[g]), /\*:not\(\.lieu-etroit\)>\.grille>\.carte/, g);
});

test('panel29 5 : test de bout en bout : CLS < 0,1 et titre h1 au premier écran (accueil et /noel/, fr en ar), lieux et /ce-soir/', () => {
  const t = lireF('outils/tester-site.cjs');
  assert.match(t, /const PAGES_STABLES = \['', 'en\/', 'ar\/', 'noel\/', 'en\/noel\/', 'ar\/noel\/'\]/);
  assert.match(t, /type: 'layout-shift'/);
  assert.match(t, /cls < 0\.1/);
  assert.match(t, /m\.haut >= 0 && m\.bas <= m\.ecran/);
  assert.match(t, /await controlerStabilite\(b\);/);
  assert.match(t, /carte\(s\) de soirée au texte écrasé/);
  assert.match(t, /\/ce-soir\/ mesure/);
});

test('panel29 6 : poids : l\'accueil ne porte que 10 soirées en JSON-LD (25 ailleurs)', async () => {
  const { LD_ACCUEIL } = await import('../src/site.mjs');
  assert.equal(LD_ACCUEIL, 10);
  const site = lireF('src/site.mjs');
  assert.match(site, /ldFaq\(faq\), \.\.\.jsonld\(soirees, lang, LD_ACCUEIL\)\], compte, maj, agendaIci: true \}\);/);
  assert.match(site, /const jsonld = \(soirees, lang, n = 25\) => soirees\.slice\(0, n\)/);
});

test('panel29 2b : infos pratiques de l\'en-tête : pas de case encadrée par ligne ni de libellé qui chevauche (« DRESS CODE »)', () => {
  assert.match(css, /\.lieu-infos-tete \.lieu-infos div\{grid-template-columns:110px 1fr;gap:10px;background:none;border:0;border-radius:0;padding:0\}/);
  assert.match(css, /\.lieu-infos-tete \.lieu-infos dt\{letter-spacing:\.06em;opacity:1;padding-top:0\}/);
  // Plus spécifique que « .fiche dl div » (l'en-tête du lieu est dans .fiche) : 2 classes contre 1.
  assert.match(css, /\.fiche dl div\{/);
});
