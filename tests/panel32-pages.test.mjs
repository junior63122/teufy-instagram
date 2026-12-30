// Panel tour 32 (09/12/2026), lot « pages » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { readFileSync, statSync } from 'node:fs';
import { pourTests as P, blocBilanPremium, BILAN_PREMIUM, noteBadgePartenaire } from '../src/site.mjs';
import { decouperCss } from '../src/css-critique.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const noeuds = decouperCss(css).filter((n) => n.type === 'regle');
const regles = (sel, ctx = '') => noeuds.filter((n) => n.sel === sel && n.ctx.join() === ctx).map((n) => n.texte).join(';');
// Dernière valeur d'une propriété pour un sélecteur (ordre du fichier) : c'est elle qui s'applique à spécificité égale.
const derniere = (sel, prop, ctx = '') => { const v = [...regles(sel, ctx).matchAll(new RegExp(`(?:[{;])${prop}:([^;}]+)`, 'g'))].map((m) => m[1]); return v[v.length - 1]; };
const ordre = (sel, ctx = '') => noeuds.findLastIndex((n) => n.sel === sel && n.ctx.join() === ctx);

test('panel32 1 : /avantages/ à 200 % : la colonne de la carte ne s\'élargit jamais au contenu (minmax(0,1fr) partout)', () => {
  const grilles = noeuds.filter((n) => n.sel === '.avantage-carte' && /grid-template-columns/.test(n.texte)).map((n) => n.texte.match(/grid-template-columns:([^;}]+)/)[1]);
  assert.ok(grilles.length >= 3);
  for (const g of grilles) assert.doesNotMatch(g, /(^|\s|\))1fr/, `colonne « 1fr » nue (largeur min-content) : ${g}`);
  assert.match(regles('.avantage-carte .code,.avantage-carte .av-offre'), /overflow-wrap:break-word;max-width:100%/); // jamais « anywhere » (panel21 8)
  assert.match(regles('.avantage-carte .fiche-corps,.avantage-carte .av-bandeau'), /min-width:0/);
  assert.match(regles('.avantage-carte .av-bandeau'), /width:100%/, 'bandeau 16/9 avec hauteur mini : largeur tenue par la colonne');
});

test('panel32 1 : cartes de lieux : texte agrandi (liste étroite en em), titres de soirées et description jamais coupés en « … »', () => {
  assert.match(regles('.fiches'), /container:fiches\/inline-size/);
  const ctx = '@container fiches (max-width:15em)';
  const a = regles('.fiche-lieu .lieu-soirees a', ctx);
  assert.match(a, /white-space:normal/); assert.match(a, /text-overflow:clip/);
  assert.match(regles('.fiche-lieu .fiche-desc', ctx), /-webkit-line-clamp:unset/);
  assert.match(regles('.fiches>.fiche-lieu:not(.tendance):not(.fiche-tard):has(>.fiche-banniere:not(.banniere-photo))', ctx), /flex-direction:column/, 'logo au-dessus du nom : plus de colonne de 72 px');
  // À taille normale (15em = 240 px pour 16 px), une liste de téléphone (343 px) n'est pas concernée : rien ne change.
  assert.ok(343 / 16 > 15 && 343 / 32 < 15);
});

test('panel32 2 : bas des fiches : « Toutes les soirées » sans la pilule du lien retour des artistes', () => {
  assert.equal(regles('.retour').match(/border-radius|inline-flex|backdrop-filter/), null, 'aucune pilule sur la classe nue .retour');
  assert.match(regles('a.retour'), /display:inline-flex/, 'le lien retour des artistes garde sa pilule');
  assert.match(regles('p.retour'), /text-align:center/);
  assert.match(regles('p.retour'), /background:none/);
  assert.match(regles('p.retour'), /border:0/);
  // La fiche soirée rend bien un <p class="retour"> autour du bouton corail, et la page artiste un <a class="retour">.
  const s = { id: 'essai', nom: 'Hard Techno Night', debut: '2026-12-12T23:00:00+01:00', fin: '2026-12-13T05:00:00+01:00', jour: '2026-12-12', lieu: 'Le Club', ville: 'Nice', adresse: '', prix: null, offres: [], styles: ['techno'], tags: [], genres: 'Techno', url: 'https://shotgun.live/fr/events/essai', source: 'shotgun', image: '' };
  const h = P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
  assert.match(h, /<p class="retour"><a class="bouton"/);
});

test('panel32 3 : badge « Partenaire » lisible : contour et texte corail, 13 px, plus sous l\'opacité de « Organisé par »', () => {
  const b = regles('.fiche-prix.badge-partenaire');
  assert.match(b, /border:1\.5px solid var\(--corail\)/);
  assert.match(b, /color:var\(--corail\)/);
  assert.match(b, /font-size:0\.8125rem/);
  assert.match(b, /font-weight:800/);
  assert.equal(derniere('.orga-txt small', 'opacity'), '1', 'le badge n\'hérite plus d\'une opacité de 65 %');
  assert.ok(ordre('.orga-txt small') > noeuds.findIndex((n) => n.sel === '.orga-txt small'), 'la règle corrigée vient après l\'ancienne');
  const note = noteBadgePartenaire([{ partenaire: true }], (x) => x);
  assert.match(note, /class="fiche-prix badge-partenaire"/);
  // Le texte de neutralité reste (pas de « vérifié », pas de fausse rareté).
  assert.match(note, /ça ne change ni le classement ni les informations affichées/);
  assert.doesNotMatch(note, /vérifi|limit|vite/i);
  assert.match(lireF('src/site.mjs'), /<span class="fiche-prix badge-partenaire" title=/);
});

test('panel32 4 : bilan Premium : quand / forme / canal visibles, tableau modèle replié, 6 langues, aucun chiffre', () => {
  for (const l of ['fr', 'en', 'it', 'es', 'zh', 'ar']) {
    const h = blocBilanPremium({ points: ['Un bilan chiffré chaque mois'] }, l);
    assert.ok(BILAN_PREMIUM[l].voir, `libellé du bouton en ${l}`);
    const dl = h.indexOf('<dl class="bilan-quand">'), d = h.indexOf('<details class="bilan-modele">'), t = h.indexOf('<table>');
    assert.ok(dl > 0 && d > dl && t > d, `${l} : quand/forme/canal avant le tableau replié`);
    assert.match(h, new RegExp(`<summary>${BILAN_PREMIUM[l].voir}</summary>`));
    assert.doesNotMatch(h, /<details[^>]* open/, `${l} : replié par défaut`);
    assert.ok(h.indexOf('</details>') > h.indexOf('class="bilan-note"'), `${l} : la note « cases vides » est avec le tableau`);
    assert.doesNotMatch(h.replace(/<[^>]+>|&#?\w+;/g, ''), /\d/, `${l} : aucun chiffre`);
  }
  assert.match(regles('.bilan-modele>summary'), /min-height:44px/, 'zone tactile');
});

test('panel32 5 : contraste forcé : « SAMEDI » n\'est plus mangé par le « 12 » (règle écrite après celle du billet)', () => {
  const ctx = '@media(forced-colors:active)';
  assert.ok(ordre('.fiche-billet .fb-num', ctx) > ordre('.fiche-billet .fb-num'), 'la règle du contraste forcé doit venir après line-height:.85');
  assert.ok(parseFloat(derniere('.fiche-billet .fb-num', 'line-height', ctx)) >= 1);
  assert.match(regles('.fiche-billet .fb-date', ctx), /gap:6px/);
});

test('panel32 5 : téléphone, après Entrée : la réponse arrive juste sous l\'en-tête (rien à moitié caché au-dessus)', () => {
  const r = regles('#rac-res,.compris,#aucune,.liste,#reponse-res,#autres-res', '@media(max-width:759px)');
  assert.ok(r, 'règle de téléphone présente');
  assert.match(r, /scroll-margin-top:calc\(var\(--barre\) - 66px\)/);
  // #reponse-res reçoit une marge en style en ligne (site/app.js) : seule une déclaration !important la remplace.
  assert.match(regles('#reponse-res', '@media(max-width:759px)'), /scroll-margin-top:calc\(var\(--barre\) - 66px\)!important/);
  // html{scroll-padding-top:70px} + marge = barre + 4 px : la réponse colle à l'en-tête (barre 57 px + 2 px de bordure).
  assert.match(css, /html\{scroll-padding-top:70px;/);
});

test('panel32 6 : budget de poids dans outils/tester-site.cjs (accueil, app.min.js, CSS : valeurs du 09/12 + 2 %)', () => {
  const src = lireF('outils/tester-site.cjs');
  const m = src.match(/const BUDGET_POIDS = (\{[^}]+\});/);
  assert.ok(m, 'budget présent');
  const B = JSON.parse(m[1].replace(/'/g, '"'));
  assert.deepEqual(B, { 'site/app.min.js': Math.floor(313467 * 1.02), 'site/style.css': Math.floor(281563 * 1.02) });
  // 10/12/2026 : accueil = partie fixe + carte moyenne (le nombre de soirées du jour ne fait plus échouer le test), valeurs en ligne + 2 %.
  const A = src.match(/const BUDGET_ACCUEIL = (\{[^}]+\});/);
  assert.ok(A, 'budget de l\'accueil présent');
  assert.deepEqual(JSON.parse(A[1].replace(/(\w+):/g, '"$1":')), { fixe: Math.floor(111632 * 1.02), carte: Math.floor(2404 * 1.02), total: 360000, listes: 4000 }); // 30/12/2026 : listes par soirée à part
  const { poidsAccueil } = require('../outils/tester-site.cjs');
  const carte = '<article class="carte">' + 'x'.repeat(967) + '</article>';
  const p = poidsAccueil(`<html>${'f'.repeat(500)}${carte}${carte}<script type="application/ld+json">{}</script></html>`);
  assert.deepEqual([p.cartes, p.carte, p.fixe], [2, 1000, 513], 'cartes et données structurées hors de la partie fixe');
  assert.match(src, /controlerPoids\(\);\n {2}const exe/, 'contrôlé à chaque passage du test de bout en bout');
  // Les fichiers du code (pas les pages reconstruites) tiennent déjà dans le budget.
  for (const f of ['site/app.min.js', 'site/style.css']) assert.ok(statSync(new URL(`../${f}`, import.meta.url)).size <= B[f], `${f} au-delà du budget`);
});
