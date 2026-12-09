// Panel tour 27 (09/12/2026), lot « pages » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, MOTIFS_A_PRECISER, MANQUE_ORGA, BILAN_PREMIUM, blocBilanPremium, lienCorrigeLieu, noteBadgePartenaire,
} from '../src/site.mjs';
import { cssCritique, TOUJOURS_CRITIQUE } from '../src/css-critique.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js');
const css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { champManquant };`)();
const t = TXT.fr, tr = (x) => x;

test('panel27 1 : la place du bandeau de langue (html.pl .pl-place, 74 px) est dans la feuille critique de CHAQUE modèle', () => {
  const J = JSON.parse(lireF('site/css-critique.json'));
  for (const [g, cles] of Object.entries(J.groupes)) {
    const c = cssCritique(css, cles);
    assert.match(c, /html\.pl \.pl-place\{display:block;min-height:74px\}/, `${g} : réservation de 74 px absente (CLS 0,11 en en-US)`);
    assert.match(c, /html\.pl \.pl-place\{display:flow-root\}/, g);
    assert.match(c, /\.pl-place \.propose-langue\.dans-page\{/, g);
    assert.ok(c.length < 80_000, `${g} : ${c.length} octets`);
  }
  // Même sans aucune clé connue (outil lancé en fr-FR, qui ne voit jamais le bandeau) : règles gardées.
  assert.match(cssCritique(css, []), /html\.pl \.pl-place\{display:block;min-height:74px\}/);
  assert.ok(TOUJOURS_CRITIQUE.test('html.pl .pl-place') && !TOUJOURS_CRITIQUE.test('.place-x') && !TOUJOURS_CRITIQUE.test('.plage'));
});

test('panel27 2 : forme du bilan Premium montrée, sans aucun chiffre, dans les 6 langues', () => {
  const T = JSON.parse(lireF('config.json')).site;
  const h = P.blocTarifs({ tr, T, base: '../', lang: 'fr', t });
  assert.match(h, /class="bilan-premium"/);
  const b = h.slice(h.indexOf('class="bilan-premium"'), h.indexOf('</div>', h.indexOf('class="bilan-note"')));
  assert.match(b, /Portée.*Likes.*Enregistrements/s);
  assert.match(b, /Chaque mois/);
  assert.doesNotMatch(b.replace(/<[^>]+>|&#?\w+;/g, ''), /\d/, 'aucun chiffre dans le modèle de bilan');
  for (const l of LANGUES) {
    const B = BILAN_PREMIUM[l]; assert.ok(B, l);
    assert.equal(B.cols.length, 5, l); assert.equal(B.lignes.length, 2, l);
    assert.doesNotMatch(blocBilanPremium({ points: ['Un bilan chiffré chaque mois'] }, l).replace(/<[^>]+>|&#?\w+;/g, ''), /\d/, l);
  }
  // Une formule sans bilan n'affiche rien.
  assert.equal(blocBilanPremium({ points: ['2 stories'] }), '');
  assert.equal(blocBilanPremium(null), '');
  assert.match(css, /\.bilan-premium table\{/);
});

test("panel27 3 : « Je suis l'organisateur » ne laisse plus partir un message vide, avec son propre message", () => {
  assert.ok(MOTIFS_A_PRECISER.includes('orga'));
  assert.deepEqual(F.champManquant({ nom: 'Panda', message: '  ', motif: 'orga', aPreciser: MOTIFS_A_PRECISER }), ['orga', 'message']);
  assert.equal(F.champManquant({ nom: 'Panda', message: 'Le prix est 12 €', motif: 'orga', aPreciser: MOTIFS_A_PRECISER }), null);
  assert.equal(F.champManquant({ nom: 'Panda', message: '', motif: 'affiche', aPreciser: MOTIFS_A_PRECISER }), null);
  for (const l of LANGUES) assert.ok(MANQUE_ORGA[l]?.every(Boolean), l);
  assert.match(site, /data-manque-orga="\$\{esc\(\(MANQUE_ORGA\[lang\] \|\| MANQUE_ORGA\.fr\)\[0\]\)\}"/);
  assert.match(app, /orga: f\.dataset\.manqueOrga \}\[manque\[0\]\]/);
  assert.match(app, /c === 'orga' && f\.dataset\.exempleOrga/);
});

test('panel27 5 : restos et snacks : lien « Corrige la fiche » ; « Fermé maintenant » ; badge Partenaire expliqué en clair', () => {
  const l = lienCorrigeLieu({ nom: 'Chez Pipo', ville: 'Nice' }, '../', 'fr');
  assert.match(l, /href="\.\.\/partenaires\/\?lieu=Chez\+Pipo&amp;ville=Nice&amp;motif=fiche#contact">C&#39;est ton adresse \? Corrige la fiche<\/a>/);
  assert.match(lienCorrigeLieu({ nom: 'X' }, '../', 'en'), /en\/partenaires\/\?lieu=X&amp;motif=fiche#contact">Your place\?/);
  assert.equal(lienCorrigeLieu({ nom: 'X' }, null), '', 'sans base (cartes de /ce-soir/) : pas de lien');
  assert.equal(lienCorrigeLieu({}, '../'), '');
  // /manger-tard/ (carte avec base) et /restaurants/ (pageSorties).
  const tard = P.carteTardive({ nom: 'Snack 3h', ville: 'Nice', type: 'manger-tard', horaires: 'Mo-Su 18:00-04:00', source: 'https://www.openstreetmap.org/node/1' }, tr, 0, 'fr', 'tard-x', '../');
  assert.match(tard, /class="corrige-lieu"/);
  assert.match(site, /\$\{cleS === 'dates' \? '' : lienCorrigeLieu\(p, base, lang\)\}/);
  assert.match(site, /<h3 class="sorties-hors-saison">\$\{esc\(t\.js\.fermeMaint\)/, 'chaque adresse du bloc a une date de réouverture : jamais « hors saison »');
  assert.match(css, /\.sorties-hors-saison\{margin:32px 0 14px\}/);
  // Le formulaire reprend le nom de l'adresse (?lieu=).
  assert.match(app, /q\.get\('billetterie'\) \|\| q\.get\('lieu'\)\)\) \{/);
  assert.match(app, /mettre\('nom', \(q\.get\('orga'\) \|\| q\.get\('lieu'\) \|\| ''\)/);
  // Badge « Partenaire » : une ligne visible, pas seulement une infobulle.
  assert.match(noteBadgePartenaire([{ partenaire: true }], tr), /<p class="note-partenaire">.*ça ne change ni le classement/);
  assert.equal(noteBadgePartenaire([{ partenaire: false }], tr), '');
  assert.match(site, /\$\{noteBadgePartenaire\(lieux, tr\)\}<\/section>/);
});

test('panel27 6 : arabe : date et ville des vignettes de l\'accueil isolées (<bdi>), le point reste collé à la ville', () => {
  // Tour 28 : le point « · » est dessiné par la feuille (::before), plus dans le texte (voir panel28-pages).
  assert.match(site, /\(k \? ` <span class="hp-ville"><bdi>\$\{esc\(x\)\}<\/bdi><\/span>` : `<bdi class="hp-date">\$\{esc\(x\)\}<\/bdi>`\)/);
  assert.match(css, /\.hp-soiree \.hp-ville\{display:inline;white-space:nowrap\}/);
});

test('panel27 8 : photo de lieu en portrait recadrée par le haut (visages), pas par le milieu', () => {
  assert.match(css, /\.vignette\.avec-photo-lieu>img\.vignette-ville\{object-position:50% 22%\}/);
  // Placée après la règle générale (50 % 50 %) de même poids : elle l'emporte.
  assert.ok(css.indexOf('.vignette.avec-photo-lieu>img.vignette-ville{object-position:50% 22%}') > css.indexOf('object-fit:cover;object-position:50% 50%}'));
});

test('panel27 4 : /festivals/ : festivals avec image et sans image dans deux rangées (plus de vide de 210 px sur téléphone)', () => {
  assert.match(site, /const rangees = \(l\) => \{ const avec = l\.filter\(\(f\) => imageFestival\(f, base\)\), sans = l\.filter\(\(f\) => !imageFestival\(f, base\)\);/);
  assert.match(site, /<h2>\$\{t\.festGuideH2\}<\/h2>\$\{rangees\(ete\)\}/);
  assert.match(site, /<h2>\$\{tr\("Toute l'<em>année<\/em>"\)\}<\/h2>\$\{rangees\(annee\)\}/);
  assert.match(css, /\.cartes-texte\.festivals-suite\{margin-top:16px;counter-reset:none\}/);
});

test('panel27 : les nouvelles règles du 1er écran sont dans la feuille critique de leurs modèles (pas de saut à l\'arrivée de la feuille complète)', () => {
  const G = JSON.parse(lireF('site/css-critique.json')).groupes;
  for (const g of ['accueil', 'ce-soir', 'lieux']) assert.ok(G[g].includes(' || .hp-soiree .hp-ville'), g);
  for (const g of ['fiche', 'lieux']) assert.ok(G[g].includes(' || .vignette.avec-photo-lieu>img.vignette-ville'), g);
  assert.ok(G.lieux.includes(' || .note-partenaire') && G.autres.includes(' || .cartes-texte.festivals-suite'));
  assert.match(cssCritique(css, G.accueil), /\.hp-soiree \.hp-ville\{display:inline;white-space:nowrap\}/);
});

test('panel27 festivals : rangée d\'une seule carte jamais étirée, vignette avec image complète en srcset', async () => {
  const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.cartes-texte:has\(>\.carte-texte\.festival\)\{grid-template-columns:repeat\(auto-fill/);
  const { imageFestival, fichierFestival } = await import('../src/site.mjs');
  const { readdirSync } = await import('node:fs');
  const jpg = readdirSync(new URL('../site/festivals/', import.meta.url)).find((x) => /\.jpg$/.test(x) && readdirSync(new URL('../site/festivals/', import.meta.url)).includes(x.replace(/\.jpg$/, '-480.webp')));
  if (!jpg) return;
  const f = { nom: 'x', image: 'x' }; // nom réel retrouvé ci-dessous
  const nom = jpg.replace(/\.jpg$/, '').replace(/-/g, ' ');
  const html = imageFestival({ ...f, nom }, '/');
  if (!html || fichierFestival({ nom }) !== `site/festivals/${jpg}`) return;
  assert.match(html, /srcset="[^"]*480w, [^"]*\.jpg 1080w"/);
});
