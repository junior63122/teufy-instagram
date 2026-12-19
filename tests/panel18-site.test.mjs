// Panel tour 18 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, marquerProgrammes, aVisuel, visuelEnTete, ordreAfter, soireeNouvelAn, lienOrganisateur, sansOrganisateur, ORGA_INCONNU,
  blocFermentTard, fermeturesNuit,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const tr = (x) => x;
const t = TXT.fr;
const S = (o = {}) => ({ id: 'essai-2026-12-12', nom: 'Essai', debut: '2026-12-12T19:30:00.000Z', jour: '2026-12-12', lieu: 'Lieu Sans Photo Connue', ville: 'Nice', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', zone: 'cote', ...o });
const VRAIE = 'site/affiches/4dfe2612ef89.jpg';
const AFF = [VRAIE, 'site/affiches/fecf45aea512.jpg', 'site/affiches/3990def1fe5a.jpg'];
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { htmlPasCeSoir, accordResultats, motsRecherche, motLgbtEntier };`)();
const echap = (x) => String(x).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

test('panel18 1 : /ce-soir/ sans soirée ce soir : en-tête « Prochaines soirées » légendé et daté, plus d\'éventail sans date', () => {
  const soirees = marquerProgrammes(['a', 'b', 'c'].map((k, i) => S({ id: `${k}-2026-12-1${i + 1}`, nom: `Soirée ${k}`, lieu: `Lieu ${k}`, jour: `2026-12-1${i + 1}`, debut: `2026-12-1${i + 1}T21:00:00.000Z`, affiche: AFF[i], dims: [844, 1126] })));
  const h = P.pageCeSoir({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'ce-soir/', maj: '', soirees, lieux: [], now: new Date('2026-12-09T20:30:00Z') });
  const hero = h.slice(h.indexOf('<section class="hero'), h.indexOf('</section>', h.indexOf('<section class="hero')));
  assert.match(hero, /class="hero court sans-photo avec-prochaines hero-soir-proch"/);
  assert.match(hero, /<p class="hp-titre">Prochaines <em>soirées<\/em><\/p>/, 'légende visible');
  assert.doesNotMatch(hero, /class="collage/, 'plus d\'affiches d\'autres soirs sans légende');
  assert.equal((hero.match(/class="hp-soiree"/g) || []).length, 3);
  assert.match(hero, /<small><bdi class="hp-date">[^<]*1[123][^<]*<\/bdi> <span class=\"hp-ville\"><bdi>Nice<\/bdi><\/span><\/small>/, 'chaque affiche porte sa date et sa ville (panel tour 27 : isolées pour l\'arabe ; tour 28 : point dessiné par la feuille)');
  // Le titre reste visible sur téléphone.
  assert.match(css, /@media\(max-width:979px\)\{\.hero\.hero-soir-proch \.hero-prochaines \.hp-titre\{display:block/);
});

test('panel18 1 : accueil sans soirée ce soir : la phrase titre le bloc (plus de petite ligne grise) ; villes à 0 masquées', () => {
  const html = A.htmlPasCeSoir('fr', { lienLieux: '#x', lieux: ['<a class="fiche-lieu lieu-mini">Le Kosma</a>'] }, echap);
  assert.match(html, /^<p class="pcs-alerte">Pas de soirée annoncée ce soir\.<\/p><p class="pcs-h">Ouverts ce soir<\/p>/);
  assert.doesNotMatch(html, /pcs-note/);
  assert.match(css, /\.pas-ce-soir \.pcs-alerte\{[^}]*font-size:1\.375rem/);
  // Puces de ville « Juan-les-Pins 0 » : cachées (sauf la ville déjà choisie).
  assert.match(app, /b\.classList\.toggle\('zero', !n\); b\.hidden = !n && !b\.classList\.contains\('actif'\); \}\);/);
});

test('panel18 2 : bandeau Noël sur une ligne, « Couper la neige » à côté (plus par-dessus), texte court quand il est étroit', () => {
  assert.match(site, /<a class="bandeau-saison bandeau-sa" href="\$\{accueil\}\$\{SA\.slug\}\/"><b>\$\{esc\(SA\.nom\[lang\] \|\| SA\.nom\.fr\)\}<\/b><span class="bs-suite"><span class="bs-sep" aria-hidden="true">·<\/span>\$\{esc\(t\.toutes\)\}<\/span><span class="bs-fleche" aria-hidden="true">→<\/span><\/a>/);
  assert.doesNotMatch(site, /<\/b> · \$\{esc\(t\.toutes\)\}/, 'plus d\'espace avant le point');
  assert.match(css, /\.bandeau-saison\.bandeau-sa\{white-space:nowrap;line-height:1\.5\}/, 'une seule ligne, interligne proportionnel');
  assert.match(css, /\.bandeau-zone>\.arret-decor\{position:static;inset:auto;transform:none;flex:none;min-height:32px/, 'bouton à côté, cible de 32 px');
  assert.match(css, /\.bandeau-zone:has\(>\.arret-decor\)\{display:flex;align-items:center;gap:8px/, 'cibles séparées');
  // Le seuil est en em : il suit le texte agrandi (150 % et 200 % sur 375 px → texte court ; 100 % sur 360 px → texte complet).
  const em = Number(css.match(/@container bandeau \(max-width:([\d.]+)em\)\{\.bandeau-sa \.bs-suite\{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset\(50%\)/)[1]);
  const corps = 17; // body : 1.0625rem
  assert.ok(360 > em * corps, '360 px au texte normal : complet');
  assert.ok(375 <= em * corps * 1.5 && 375 <= em * corps * 2, '150 % et 200 % : court');
});

test('panel18 3 : /after/ : cartes compactes, les soirées avec affiche d\'abord (plus de grands billets « TECHNO » en tête)', () => {
  P.vignetteTexte(true);
  try {
    const sans = S({ id: 'didjok-2026-12-13', nom: 'Didjok', debut: '2026-12-13T04:00:00.000Z', jour: '2026-12-13' });
    const avec = S({ id: 'okilebo-2026-12-19', nom: 'Okilebo', debut: '2026-12-19T04:00:00.000Z', jour: '2026-12-19', affiche: VRAIE, dims: [844, 1126] });
    assert.equal(aVisuel(sans), false); assert.equal(aVisuel(avec), true);
    // Panel tour 19 : l'ordre des dates d'abord ; le visuel d'abord seulement à date égale (tests/panel19-site).
    const memeNuit = S({ id: 'okilebo-2026-12-13', nom: 'Okilebo bis', debut: '2026-12-13T05:00:00.000Z', jour: '2026-12-13', affiche: VRAIE, dims: [844, 1126] });
    assert.deepEqual(ordreAfter([sans, avec, memeNuit]).map((x) => x.id), ['okilebo-2026-12-13', 'didjok-2026-12-13', 'okilebo-2026-12-19']);
    const h = P.pageAfter({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'after/', maj: '', lieux: [], soirees: [sans, avec] });
    const liste = h.slice(h.indexOf('<div class="grille compacte after-liste">'));
    assert.ok(liste.length > 100, 'grille compacte');
    // Panel tour 22 (consigne du fil principal) : jamais un billet texte en 1re carte de /after/ quand une soirée a son visuel ; ordreAfter
    // garde l'ordre des dates (ci-dessus), seule la 1re carte avec visuel passe en tête (tests/panel22-donnees).
    // Panel tour 28 (jeunes) : l'ordre des dates l'emporte ; le visuel d'abord seulement à date égale (ordreAfter).
    assert.ok(liste.indexOf('didjok-2026-12-13') < liste.indexOf('okilebo-2026-12-19'), 'ordre des dates');
  } finally { P.vignetteTexte(false); }
});

test('panel18 4 : 1re carte d\'une journée = une carte avec visuel quand la journée en a une ; billets plus sobres sur ordinateur', () => {
  const a = S({ id: 'gare-2026-12-10', nom: 'Gare Croisette', debut: '2026-12-10T17:00:00.000Z', jour: '2026-12-10' });
  const b = S({ id: 'pony-2026-12-10', nom: 'Pony Pony', debut: '2026-12-10T19:00:00.000Z', jour: '2026-12-10', affiche: VRAIE, dims: [844, 1126] });
  const c = S({ id: 'z-2026-12-10', nom: 'Z', debut: '2026-12-10T21:00:00.000Z', jour: '2026-12-10' });
  assert.deepEqual(visuelEnTete([a, b, c]).map((x) => x.id), ['pony-2026-12-10', 'gare-2026-12-10', 'z-2026-12-10'], 'le reste garde l\'ordre des heures');
  assert.deepEqual(visuelEnTete([a, c]).map((x) => x.id), ['gare-2026-12-10', 'z-2026-12-10'], 'aucun visuel : rien ne bouge');
  const h = P.agenda([a, b, c], { t, base: '', lang: 'fr' });
  assert.ok(h.indexOf('pony-2026-12-10') < h.indexOf('gare-2026-12-10'));
  assert.match(css, /@media\(min-width:980px\)\{\.grille \.carte \.vtypo \.vt-echo\{display:none\}/, 'plus de « SOIRÉE SOIRÉE SOIRÉE » en contours');
});

test('panel18 5 : fiche sur ordinateur : l\'affiche monte à côté du titre ; une carte isolée sur 2 colonnes au plus', () => {
  assert.match(css, /@media\(min-width:980px\)\{\.fiche\.carte-donnees:has\(>\.fiche-grille\)\{display:grid;grid-template-columns:minmax\(0,460px\) minmax\(0,1fr\);grid-template-areas:"ariane ariane" "affiche tete" "affiche infos" "aside infos"/);
  assert.match(css, /\.fiche\.carte-donnees>\.fiche-grille\{display:contents\}/);
  // La fiche garde l'ordre ariane, en-tête, grille (affiche, infos, aside) : la grille CSS s'appuie dessus.
  const s = S({ id: 'essai-2026-12-12', affiche: VRAIE, dims: [844, 1126] });
  const f = P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { email: 'contact@exemple.fr' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
  const art = f.slice(f.indexOf('<article class="fiche carte-donnees"'));
  assert.ok(art.indexOf('<nav class="ariane"') < art.indexOf('<header class="fiche-tete"') && art.indexOf('<header class="fiche-tete"') < art.indexOf('<div class="fiche-grille">'));
  assert.match(app, /if \(reste === 1\) for \(const der of vis\.slice\(-reste\)\) \{[^}]*`span \$\{Math\.min\(2, cols\)\}`/);
});

test('panel18 6 : /manger-tard/ sur ordinateur : les 3 adresses qui ferment le plus tard à droite du titre', () => {
  const x = (nom, f, cat = 'Snack') => ({ nom, ville: 'Nice', type: 'manger-tard', categorie: cat, horaires: 'lun–dim 18h–5h', fermetures: f, slug: nom.toLowerCase(), source: 'https://www.openstreetmap.org/node/1' });
  const tous = (m) => ({ 1: m, 2: m, 3: m, 4: m, 5: m, 6: m, 7: m });
  const L = [x('A', tous(180)), x('B', { 5: 300, 6: 300 }), x('C', tous(240), 'Pizzeria'), x('D', tous(120)), x('E', tous(1440))];
  assert.deepEqual(fermeturesNuit(L[4]), [], 'jamais une fermeture hors de la nuit');
  const h = blocFermentTard(L, { lang: 'fr' });
  assert.match(h, /^<nav class="hero-prochaines hero-tard" aria-label="Ferment le plus tard"><p class="hp-titre">Ferment le plus <em>tard<\/em><\/p>/);
  assert.ok(h.indexOf('<b>B</b>') < h.indexOf('<b>C</b>') && h.indexOf('<b>C</b>') < h.indexOf('<b>A</b>'), 'les plus tardives d\'abord');
  assert.match(h, /href="#tard-b"/);
  assert.match(h, /jusqu&#39;à 5 h · selon les jours/, 'heure variable dite');
  assert.match(h, /Pizzeria · Nice<\/small><small class="tard-hp-h">jusqu&#39;à 4 h<\/small>/);
  assert.equal(blocFermentTard(L.slice(0, 2)), '', 'moins de 3 adresses : rien');
  P.tardifs(L);
  try {
    const p = P.pageMangerTard({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'manger-tard/', maj: '' });
    assert.match(p, /class="hero court sans-photo avec-tard"/);
    assert.match(p, /<article class="fiche-lieu fiche-tard cat-[a-z]+" id="tard-b"/, 'l\'ancre existe');
  } finally { P.tardifs([]); }
  for (const l of LANGUES) assert.match(blocFermentTard(L, { lang: l }), /hp-titre/, l);
  assert.match(css, /@media\(max-width:979px\)\{\.hero-prochaines\.hero-tard\{display:none\}\}/, 'téléphone inchangé');
});

test('panel18 7 : recherche « nouvel an Monaco » : toutes les soirées du réveillon, « 1 résultat » au singulier ; « gay bar » : lieux LGBTQ+', () => {
  assert.equal(soireeNouvelAn(S({ nom: "Cerrone X Jimmy'Z MC - New Year's Eve", jour: '2026-12-31' })), true);
  assert.equal(soireeNouvelAn(S({ nom: 'Étoile Dinner Show', jour: '2026-12-31' })), true, 'le 31 sans le mot');
  assert.equal(soireeNouvelAn(S({ nom: 'Brodinski', jour: '2026-12-11' })), false);
  assert.match(P.carte(S({ nom: 'Étoile Dinner Show', jour: '2026-12-31', debut: '2026-12-31T21:00:00.000Z' }), { t, base: '', lang: 'fr' }), /data-q="[^"]*teufynouvelan/);
  assert.doesNotMatch(P.carte(S(), { t, base: '', lang: 'fr' }), /teufynouvelan/);
  assert.ok(P.SELECTIONS.find((x) => x.slug === 'nouvel-an').garde === undefined || /soireeNouvelAn/.test(String(P.SELECTIONS.find((x) => x.slug === 'nouvel-an').garde)), 'même règle que la page');
  assert.match(app, /nouvelan: synFam\("teufynouvelan:nouvel an\|/); // panel tour 31 : familles compactes
  assert.match(app, /teufynouvelan:[^;)]*\|reveillon\|/); assert.match(app, /teufynouvelan:[^;)]*\|nye\|/);
  assert.match(app, /else if \(f === 'theme' \|\| f === 'nouvelan'/);
  // Accord.
  assert.equal(A.accordResultats('{n} résultats pour « x »'.replace('{n}', 1), 1), '1 résultat pour « x »');
  assert.equal(A.accordResultats('2 résultats pour « x »', 2), '2 résultats pour « x »');
  assert.equal(A.accordResultats('1 results for “x”', 1), '1 result for “x”');
  assert.equal(A.accordResultats('1 resultados para «x»', 1), '1 resultado para «x»');
  assert.equal(A.accordResultats('1 risultati per «x»', 1), '1 risultato per «x»');
  // « gay bar » validé : « bar » général retiré, « gay » lu comme mot entier (Le Swing, Le Glam… sourcés).
  assert.deepEqual(A.motsRecherche(['gay', 'bar']), ['gay']);
  assert.equal(A.motLgbtEntier('le swing nice gay lgbt lgbtq queer', 'gay'), true);
  assert.equal(A.motLgbtEntier('agay plage', 'gay'), false);
  assert.match(app, /const tous = q\.split\(' '\), mots = motsRecherche\(tous\), generaux = tous\.filter/);
  assert.match(app, /const a = \(x, m\) => \(RE_LGBT\.test\(m\) \? motLgbtEntier\(x\.q, m\) : m\.length < 4 \? ` \$\{x\.q\} `\.includes\(` \$\{m\} `\) : x\.q\.includes\(m\)\);/);
});

test('panel18 8 : /en/clubs-bars/ : les soirées des cartes de lieux ont leur titre traduit', () => {
  const l = { nom: 'Le Kosma', slug: 'le-kosma-nice', ville: 'Nice', type: 'bar', prochaines: [{ id: 'nouvel-an-je-dis-techno-after-2026-12-31', nom: 'Nouvel An : Je Dis Techno + After' }] };
  const h = P.carteLieu(l, { t: TXT.en, tr, base: '../', lang: 'en' }, 0);
  assert.match(h, /New Year(&#39;|')s Eve: Je Dis Techno \+ After/);
  assert.doesNotMatch(h, /Nouvel An/);
});

test('panel18 9 : fiche sans organisateur : « Organisateur non précisé · C\'est toi ? » vers le formulaire prérempli', () => {
  for (const l of LANGUES) assert.equal(ORGA_INCONNU[l]?.length, 2, l);
  const s = S({ nom: 'Roots Reggae', jour: '2026-12-12' });
  assert.equal(sansOrganisateur(s), true);
  const h = lienOrganisateur({ t, base: '../../', lang: 'fr', s });
  assert.match(h, /<p class="y-note orga-lien orga-inconnu"><b>Organisateur non précisé<\/b> · <a href="\.\.\/\.\.\/partenaires\/\?soiree=Roots\+Reggae&amp;date=2026-12-12[^"]*#contact">C&#39;est toi \? Corrige la fiche<\/a><\/p>/);
  const avec = lienOrganisateur({ t, base: '../../', lang: 'fr', s: S({ organisateur: 'Reggae Lovers 06' }) });
  assert.doesNotMatch(avec, /non précisé/); assert.match(avec, /Tu organises cette soirée \?/);
  assert.equal(sansOrganisateur(S({ instagram: 'reggaelovers06' })), false);
  assert.equal(sansOrganisateur(S({ billetterieOrga: { url: 'https://exemple.fr/billets' } })), false, 'règle organisateurNonPrecise du lot données');
  // Sur la fiche.
  const f = P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { email: 'contact@exemple.fr' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
  assert.match(f, /Organisateur non précisé<\/b> · <a href="[^"]*partenaires\/\?soiree=Roots/);
});

test('panel18 3 bis : /noel/ « Ailleurs en France » : cartes compactes (plus de grand billet pleine largeur au titre répété)', () => {
  const sel = P.SELECTIONS.find((x) => x.slug === 'noel') || P.SELECTIONS[0];
  const loin = S({ id: 'xmas-electro-2026-12-11', nom: 'Xmas Electro', ville: 'Béziers', zone: 'occitanie', jour: '2026-12-11', debut: '2026-12-11T20:00:00.000Z' });
  const h = P.pageSelection({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: `${sel.slug}/`, maj: '', sel, soirees: [], ailleurs: [loin] });
  const bloc = h.slice(h.indexOf('<section class="bloc-large selection-ailleurs">'));
  assert.match(bloc, /<div class="grille compacte">/);
  assert.ok(bloc.indexOf('xmas-electro-2026-12-11') > 0);
});
