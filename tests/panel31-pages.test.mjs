// Panel tour 31 (09/12/2026), lot « pages » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, prixInconnu, VOIR_PROFIL, teteStyle } from '../src/site.mjs';
import { decouperCss } from '../src/css-critique.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const noeuds = decouperCss(css).filter((n) => n.type === 'regle');
const regles = (sel, ctx = '') => noeuds.filter((n) => n.sel === sel && n.ctx.join() === ctx).map((n) => n.texte).join(';');
const S = { id: 'essai', nom: 'Hard Techno Night', debut: '2026-12-12T23:00:00+01:00', fin: '2026-12-13T05:00:00+01:00', jour: '2026-12-12', lieu: 'Le Club', ville: 'Nice', adresse: '', prix: null, offres: [], styles: ['techno'], tags: [], genres: 'Techno', url: '', filtreVille: 'nice', zone: 'cote' };
const fiche = (s, lang = 'fr') => P.pageSoiree({ lang, t: TXT[lang], tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });

test('panel31 1 : texte agrandi à 200 % : « Ta nuit complète » tient dans sa boîte (horaires qui passent à la ligne)', () => {
  assert.match(regles('.nuit-complete'), /grid-template-columns:minmax\(0,1fr\)/, 'colonne qui ne s\'élargit pas au contenu');
  assert.match(regles('.nuit-complete li a'), /flex-wrap:wrap/);
  const small = regles('.nuit-complete li small');
  assert.doesNotMatch(small, /white-space:nowrap/, 'horaires jamais forcés sur une ligne');
  assert.match(small, /overflow-wrap:break-word/);
});

test('panel31 1 : pied de page : colonnes d\'au moins 8rem (une seule colonne quand le texte est agrandi), rien de coupé', () => {
  assert.match(regles('.pied-colonnes'), /grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,8rem\),1fr\)\)/);
  assert.doesNotMatch(regles('.pied-colonnes'), /repeat\(2,1fr\)/);
  assert.match(regles('.pied-colonnes', '@media(min-width:760px)'), /repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(regles('.pied-colonnes div'), /min-width:0/);
  assert.match(regles('.pied-colonnes div'), /overflow-wrap:break-word/);
});

test('panel31 2 : bilan Premium après les deux formules sur téléphone (Visibilité plus tôt), pleine largeur sur ordinateur', () => {
  assert.match(regles('.abos>.bilan-premium'), /order:1/);
  assert.doesNotMatch(regles('.abos>.bilan-premium'), /order:-1/);
  assert.match(regles('.abo.vedette'), /order:-1/, 'Premium (formule mise en avant) reste en tête');
  assert.match(regles('.abos>.bilan-premium', '@media(min-width:860px)'), /grid-column:1\/-1/);
});

test('panel31 3 : vitrine : noms entiers (plus d\'ellipse), cartes dépliées alignées comme les premières', () => {
  for (const ctx of ['', '@media(max-width:639px)']) {
    const t = noeuds.filter((n) => n.ctx.join() === ctx && /\.vitrine-item (strong|small)\b/.test(n.sel)).map((n) => n.texte).join(';');
    assert.doesNotMatch(t, /text-overflow:ellipsis|white-space:nowrap/, ctx || 'hors media');
  }
  assert.match(regles('.logos-plus'), /text-align:center/);
  assert.match(regles('.logos-plus .vitrine-grille'), /text-align:start/);
});

test('panel31 4 : « Prix non communiqué » en gris (absence d\'info), prix connu ou billetterie en corail', () => {
  const t = TXT.fr;
  assert.equal(prixInconnu(S, t), true);
  assert.equal(prixInconnu({ ...S, prix: 15 }, t), false);
  assert.equal(prixInconnu({ ...S, url: 'https://shotgun.live/fr/events/x' }, t), false);
  const nc = fiche(S);
  assert.match(nc, /<span class="fc-prix fc-nc">Prix non communiqué<\/span>/);
  assert.match(nc, /\.fiche-cle \.fc-prix\.fc-nc\{color:#c8c8d0/);
  assert.match(fiche({ ...S, prix: 15 }), /<span class="fc-prix">/);
});

test('panel31 4 : fiche soirée : « Agenda » allumé dans le menu (comme le fil d\'Ariane), pas « Villes »', () => {
  for (const lang of ['fr', 'ar']) {
    const h = fiche(S, lang), nav = h.slice(h.indexOf('<nav class="nav"'), h.indexOf('</nav>', h.indexOf('<nav class="nav"')));
    assert.doesNotMatch(nav, /class="nav-groupe g-villes actif"/, lang);
    assert.match(nav, /^<nav class="nav"[^>]*><a href="[^"]*" aria-current="true">/, `${lang} : lien Agenda actif`);
  }
});

test('panel31 4 : un seul « Voir sur Instagram » : la carte de l\'organisateur dit « Voir le profil » quand le bouton mène à une publication', () => {
  const s = { ...S, organisateur: 'Bull-Dog', instagram: 'bulldogpompeipub', url: 'https://www.instagram.com/p/DgfrwN_oLsy/' };
  for (const lang of LANGUES) {
    const h = P.carteOrga(s, { t: TXT[lang], tr: (x) => x, lang });
    assert.ok(h.includes(VOIR_PROFIL[lang]), lang);
    assert.ok(!h.includes(TXT[lang].voirInsta) || TXT[lang].voirInsta === VOIR_PROFIL[lang], lang);
  }
  // Billetterie (pas Instagram) : la carte garde « Voir sur Instagram ».
  const b = P.carteOrga({ ...s, url: 'https://shotgun.live/fr/events/x' }, { t: TXT.fr, tr: (x) => x, lang: 'fr' });
  assert.match(b, /Voir sur Instagram/);
  // Fiche entière : le libellé « Voir sur Instagram » n'apparaît qu'une fois dans l'en-tête.
  const h = fiche(s), tete = h.slice(h.indexOf('<main'), h.indexOf('class="fiche-grille"'));
  assert.equal((tete.match(/>Voir sur Instagram</g) || []).length, 1);
});

test('panel31 5 : contraste forcé Windows : tous les boutons gardent une bordure, numéro du billet non rogné', () => {
  const f = regles('.bouton', '@media(forced-colors:active)');
  assert.match(f, /border:2px solid ButtonText/);
  assert.match(regles('.fiche-billet .fb-num', '@media(forced-colors:active)'), /line-height:1/);
});

test('panel31 6 : la feuille complète ne bloque pas l\'affichage quand la feuille critique est en ligne (lien bloquant seulement dans <noscript>)', () => {
  const h = teteStyle('../', 'ce-soir/', { accueil: 'body{color:red}', agenda: 'body{color:red}', lieux: 'x{}', autres: 'x{}', soiree: 'x{}', partenaires: 'x{}' }, 'v1');
  if (!/<style>body\{color:red\}|<style>x\{\}/.test(h)) return; // groupe sans feuille critique : lien bloquant de secours voulu
  const horsNoscript = h.replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
  assert.doesNotMatch(horsNoscript, /<link rel="stylesheet"/);
  assert.match(horsNoscript, /<link rel="preload" as="style"/);
});
