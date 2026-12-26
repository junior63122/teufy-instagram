// Panel tour 15 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, marquerProgrammes, avecAffiche, ordreDuJour, sansProgramme, programmeMini, nomCourtCarte, nomVignette, vtLieu,
  NC_PRATIQUE, boutonCarte, VOIR_ANNONCE, joursDOuverture, avantJours, zipStocke, fichiersKitPresse, kitPresse, ZIP_PRESSE,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css');
const tr = (x) => x;
const t = TXT.fr;
const S = (o = {}) => ({ id: 'essai-2026-12-12', nom: 'Essai', debut: '2026-12-12T19:30:00.000Z', jour: '2026-12-12', lieu: 'Le Dix-Huit', ville: 'Nice', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', zone: 'cote', ...o });
const PROG = 'site/affiches/985fa1d8f565.jpg', VRAIE = 'site/affiches/4dfe2612ef89.jpg';
const fiche = (s, soirees = [s]) => P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { email: 'contact@exemple.fr' }, chemin: `soiree/${s.id}/`, s, soirees, maj: '', lieux: [] });
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { prochaineUtile, prochainJourOuverture, ROUVRENT, ordreRecherche };`)();

test('panel15 1 (P1) : une affiche-programme n\'est jamais l\'image d\'une carte ni la grande image d\'une fiche ; programme en petit avec sa légende', () => {
  P.vignetteTexte(true);
  try {
    const l = marquerProgrammes([S({ id: 'je-dis-techno-2026-12-10', nom: 'Je-Dis-Techno', lieu: "L'Antre", affiche: PROG, dims: [1080, 1348], afficheProgramme: true }), S({ id: 'brodinski-2026-12-12', nom: 'Brodinski', affiche: VRAIE, dims: [844, 1126] })]);
    const c = P.carte(l[0], { t, base: '', lang: 'fr' });
    assert.match(c, /<a class="affiche sans"/, 'carte sans image du programme');
    assert.doesNotMatch(c, /985fa1d8f565/, 'le fichier du programme n\'est pas sur la carte');
    assert.equal(sansProgramme(l[0]).affiche, '');
    assert.equal(sansProgramme(l[1]).affiche, VRAIE);
    // La soirée avec sa vraie affiche passe devant, même plus tard dans la journée.
    assert.equal(avecAffiche(l[0]), false);
    assert.equal(ordreDuJour([l[0], { ...l[1], debut: '2026-12-12T23:00:00.000Z' }], { afficheDabord: true })[0].id, 'brodinski-2026-12-12');
    const m = fiche(l[0], l);
    const zone = m.slice(m.indexOf('<div class="fiche-affiche'), m.indexOf('<div class="fiche-infos">'));
    assert.match(zone, /^<div class="fiche-affiche avec-programme"><div class="affiche-fiche fiche-billet/, 'le billet date / style / lieu en tête');
    assert.match(zone, /<figure class="programme-mini"><a href="[^"]*985fa1d8f565\.jpg"[^>]*><img [^>]*width="120"[^>]*><\/a><figcaption class="legende-programme">Programme de L&#39;Antre<br><a class="lien" [^>]*>Voir le programme en grand<\/a><\/figcaption><\/figure><p class="envoie-affiche">/);
    assert.doesNotMatch(zone, /fetchpriority="high"[^>]*985fa1d8f565|985fa1d8f565[^"]*"[^>]*fetchpriority="high"/, 'plus de grande image prioritaire du programme');
    assert.match(programmeMini(l[0], { lang: 'en' }), /Programme at L&#39;Antre/);
  } finally { P.vignetteTexte(false); }
  assert.match(css, /\.programme-mini img\{width:96px/);
});

test('panel15 2 : pages à thème et de ville : la 1re journée sans affiche s\'ouvre avec la suivante (2 jours au plus), affiches d\'abord', () => {
  const a = S({ id: 'bandol-2026-12-12', jour: '2026-12-12', debut: '2026-12-12T19:00:00.000Z' });
  const b = S({ id: 'parade-2026-12-13', jour: '2026-12-13', debut: '2026-12-13T19:00:00.000Z', affiche: VRAIE, dims: [844, 1126] });
  // Panel tour 20 (jeunes : « Jeudi 10 et vendredi 11 » fusionnés, le 11 avant le 10) : deux jours ne sont plus jamais fusionnés.
  const r = joursDOuverture([['2026-12-12', [a]], ['2026-12-13', [b]]], { ouvrirSurAffiche: true });
  assert.equal(r.length, 2); assert.equal(r[0][2], null);
  assert.equal(joursDOuverture([['2026-12-12', [a]], ['2026-12-16', [b]]], { ouvrirSurAffiche: true }).length, 2, 'au-delà de 2 jours : rien ne change');
  assert.equal(joursDOuverture([['2026-12-12', [a]], ['2026-12-13', [b]]]).length, 2, 'agenda général (accueil) : rien ne change');
  const h = P.agenda([a, b], { t, base: '', lang: 'fr', ouvrirSurAffiche: true });
  assert.match(h, /<section class="jour" data-jour="2026-12-12"><h2>Samedi 12 décembre<\/h2>/);
  // Panel tour 23 : la 1re affiche de la page passe en tête dans son propre bloc daté (« À l'affiche · Dimanche 13 décembre »),
  // jamais sous le titre d'un autre jour ; les journées restent ensuite dans l'ordre (tests/panel23-pages).
  assert.ok(h.indexOf('class="jour jour-une" data-jour="2026-12-13"') < h.indexOf('data-jour="2026-12-12"><h2>Samedi 12 décembre'), 'affiche en tête');
  assert.doesNotMatch(h, /jours-ouverture/, 'panel tour 20 : jamais deux jours sous un même titre');
  assert.match(site, /agenda\(soirees, \{ t, base, lang, filtresVille: false, ouvrirSurAffiche: true \}\)/, 'pages de ville');
  assert.match(site, /filtreStyle: false, afficheDabord: true, ouvrirSurAffiche: true/, 'pages de style');
  assert.match(site, /afficheDabord: !sel\.parHeure, ouvrirSurAffiche: !sel\.unJour/, 'sélections (/noel/, étudiantes…)');
  assert.match(app, /if \(j\.dataset\.jours\) return;/, 'pas de tuile d\'une seule date sur deux journées');
  assert.match(css, /\.liste \.jour\.jours-ouverture \.carte \.quand-long\{display:block!important/, 'chaque carte redit sa date');
  // Recherche : dans chaque journée, affiches d'abord seulement pendant une recherche.
  const cs = [{ id: 'x', sans: true, rang: 0 }, { id: 'y', sans: false, rang: 1 }];
  assert.deepEqual(A.ordreRecherche(cs, true).map((c) => c.id), ['y', 'x']);
  assert.deepEqual(A.ordreRecherche(cs, false).map((c) => c.id), ['x', 'y']);
});

test('panel15 3 : jamais un nom coupé : « … sur le » garde le lieu ; la vignette ne porte que la ville, passée à la ligne', () => {
  const s = S({ nom: 'La Grande Nuit de la Saint-Sylvestre sur le Port de Saint-Tropez', lieu: 'Port de Saint-Tropez', ville: 'Saint-Tropez' });
  assert.equal(nomCourtCarte(s), 'La Grande Nuit de la Saint-Sylvestre sur le Port de Saint-Tropez');
  assert.equal(nomVignette(s), 'La Grande Nuit de la Saint-Sylvestre sur le Port de Saint-Tropez');
  assert.equal(nomCourtCarte(S({ nom: 'Techno Night High Club', lieu: 'High Club' })), 'Techno Night', 'le lieu reste retiré quand la phrase est entière');
  assert.equal(vtLieu(S({ lieu: 'Espace Indigo – Grimaldi Forum', ville: 'Monaco' })), 'Monaco');
  assert.equal(vtLieu(S({ lieu: 'Magnolia Café', ville: 'Nice' })), 'Magnolia Café à Nice');
  assert.equal(vtLieu(S({ lieu: 'Le Monaco Club', ville: 'Monaco' })), 'Le Monaco Club');
  assert.equal(vtLieu(S({ lieu: 'Quai Charles de Gaulle', ville: '' })), 'Quai Charles de Gaulle');
  P.vignetteTexte(true);
  try { assert.match(P.vignette(S({ lieu: 'Espace Indigo – Grimaldi Forum', ville: 'Monaco' }), '', t, 'fr'), /<span class="vt-lieu">(?:<img[^>]*>)?<span dir="auto">Monaco<\/span>/); } finally { P.vignetteTexte(false); }
  assert.match(css, /\.vtypo \.vt-lieu span\{white-space:normal;overflow:visible;text-overflow:clip/);
});

test('panel15 4 : « Pas de soirée ce soir » avant la 1re journée, « Prochaine soirée » jamais répétée', () => {
  const html = '<div class="liste"><section class="jour" data-jour="2026-12-10"><article class="carte" data-id="a"></article></section><section class="jour" data-jour="2026-12-11"></section></div>';
  const r = avantJours(html, '<div id="pcs-place"></div>');
  assert.ok(r.indexOf('pcs-place') < r.indexOf('<section class="jour"'));
  assert.match(site, /avantJours\(agenda\(sel, \{ t, base, lang, rechercheIci: false \}\), placePasCeSoir\(soirees, now\)\)/ /* 20/12/2026 : sélection de l'accueil (selectionAccueil) */);
  assert.equal(A.prochaineUtile({ url: '/soiree/a/', nom: 'A' }, '/soiree/a/'), null);
  assert.deepEqual(A.prochaineUtile({ url: '/soiree/a/', nom: 'A' }, '/soiree/b/'), { url: '/soiree/a/', nom: 'A' });
  assert.match(app, /prochaine: prochaineUtile\(prochaineSoiree\(cartes\), premiere\)/, 'accueil');
  assert.match(app, /prochaine: prochaineUtile\(prochaineSoiree\(\[\.\.\.document\.querySelectorAll\('#sugg-source \.carte'\)\]\), suite\[0\]/, 'Ce soir');
  assert.match(css, /\.pas-ce-soir\.pcs-accueil \.pcs-lieux\{display:flex;overflow-x:auto/, 'compact sur téléphone');
});

test('panel15 5 : /ce-soir/ : affiches des prochaines soirées en tête (plus de logos ronds) ; « Boîtes de nuit · 0 » dit quand elles rouvrent', () => {
  // Mercredi (3) : une boîte ouvre jeudi et samedi → demain (1 jour) ; une autre seulement le samedi → 3 jours.
  assert.equal(A.prochainJourOuverture([{ plages: [{ j: [4, 6], de: '23:30', a: '06:00' }] }, { plages: [{ j: [6], de: '23:00', a: '05:00' }] }], 3), 1);
  assert.equal(A.prochainJourOuverture([{ plages: [{ j: [6], de: '23:00', a: '05:00' }] }], 3), 3);
  assert.equal(A.prochainJourOuverture([{ plages: [], soirs: [['2026-12-11', '23:00']] }], 3, '2026-12-09'), 2, 'soirée datée du lieu');
  assert.equal(A.prochainJourOuverture([{ plages: [] }], 3), null);
  assert.equal(A.ROUVRENT.fr('jeudi'), 'rouvrent jeudi');
  for (const l of LANGUES) assert.ok(A.ROUVRENT[l], l);
  assert.match(app, /const rouvre = !n && k === 'clubs' \? reouvertureClubs\(v\) : '';/);
  assert.match(css, /\.je-cherche \.jc-rubriques \.puce\.zero\{order:1/, 'ce qui est ouvert d\'abord');
  const soirees = ['a', 'b', 'c'].map((k, i) => S({ id: `${k}-2026-12-1${i + 1}`, nom: k, lieu: `Lieu ${k}`, jour: `2026-12-1${i + 1}`, debut: `2026-12-1${i + 1}T21:00:00.000Z`, affiche: [VRAIE, 'site/affiches/fecf45aea512.jpg', 'site/affiches/3990def1fe5a.jpg' /* panel tour 17 : 985fa1d8f565 est le programme de la semaine de L'Antre (texte lu), plus une affiche */][i], dims: [844, 1126] }));
  marquerProgrammes(soirees);
  const lieux = [];
  const h = P.pageCeSoir({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'ce-soir/', maj: '', soirees, lieux, now: new Date('2026-12-09T20:30:00Z') });
  const hero = h.slice(h.indexOf('<section class="hero'), h.indexOf('</section>', h.indexOf('<section class="hero')));
  // Panel tour 18 : les affiches des prochaines soirées restent en tête, mais légendées (« Prochaines soirées », nom, date).
  assert.match(hero, /<nav class="hero-prochaines"[\s\S]*class="hp-soiree"[\s\S]*class="hp-soiree"[\s\S]*class="hp-soiree"/, 'affiches des prochaines soirées');
  assert.doesNotMatch(hero, /logos-collage/);
});

test('panel15 6 : manger tard : les adresses ouvertes d\'abord dans chaque ville, puis l\'heure de fermeture', () => {
  assert.match(app, /items\.sort\(\(a, b\) => pos\(a\) - pos\(b\) \|\| \(RANG\[a\.dataset\.statut\] \?\? 2\) - \(RANG\[b\.dataset\.statut\] \?\? 2\) \|\| \(tardG \? fermeTard\(b\) - fermeTard\(a\) : 0\)\);/);
});

test('panel15 7 : même libellé sur la carte et la fiche pour une publication Instagram', () => {
  const s = S({ url: 'https://www.instagram.com/p/ABC123/', prix: null });
  const c = boutonCarte(s, t, '/soiree/essai/');
  assert.match(c, /<\/svg>Voir sur Instagram<\/a>/); // panel tour 29 : vers Instagram, « Voir sur Instagram » (logo Instagram)
  assert.ok(VOIR_ANNONCE.fr);
  assert.match(c, /href="https:\/\/www\.instagram\.com\/p\/ABC123\/"/);
  assert.match(P.boutonBillets(s, t), /<\/svg>Voir sur Instagram<\/a>/);
  assert.match(boutonCarte(S({ url: '' }), t, '/soiree/essai/'), />Infos<\/a>/, 'sans lien : « Infos » vers la fiche');
});

test('panel15 8 : « Âge minimum : non précisé » au lieu de « Non précisé par l\'organisateur : âge minimum. »', () => {
  const h = P.infosPratiques(S(), { t, lang: 'fr' });
  assert.match(h, /<span class="nc-ligne">Âge minimum : non précisé<br>Heure de fin : non précisée<\/span>/);
  assert.doesNotMatch(h, /Non précisé par l/);
  for (const l of LANGUES) { assert.ok(NC_PRATIQUE[l].age && NC_PRATIQUE[l].fin, l); assert.ok(P.infosPratiques(S(), { t: TXT[l], lang: l }).includes(NC_PRATIQUE[l].age.replace(/'/g, '&#39;')), l); }
});

test('panel15 9 : ordinateur : la carte seule d\'une rangée garde une hauteur normale', () => {
  assert.match(css, /@media\(min-width:980px\)\{\.carte\.solo-large\{grid-template-columns:minmax\(0,300px\) minmax\(0,1fr\)!important\}\s*\.carte\.solo-large \.affiche\{max-height:340px;padding:18px\}\s*\.carte\.solo-large \.affiche \.principale\{max-height:300px!important\}/);
});

test('panel15 10 : accessibilité : textes agrandis non coupés, lien « source » contrasté, « Aller au contenu » focalisable', () => {
  const fin = css.slice(css.indexOf('/* --- Panel tour 15'));
  assert.match(fin, /\.carte \.genre\{white-space:normal;overflow:visible;text-overflow:clip\}/);
  assert.match(fin, /\.hp-soiree small\{white-space:normal;overflow:visible;text-overflow:clip\}/);
  assert.match(fin, /\.tard-horaires a\{color:var\(--creme\);background:var\(--nuit\)/, 'fond nuit propre au lien (contraste ≥ 4,5:1)');
  assert.match(site, /<main id="contenu" tabindex="-1">/);
  assert.match(fin, /input\[type=search\]:focus-visible\{outline:3px solid var\(--corail\)/);
});

test('panel15 11 : kit presse : zip (logos + captures) écrit au build, sans autre fichier, lien « Tout télécharger »', async () => {
  const l = fichiersKitPresse();
  assert.ok(l.length >= 4);
  assert.ok(l.every(([f]) => /^site\/img\/(presse\/)?[a-z0-9-]+\.(png|svg|jpg|webp)$/.test(f)), 'seulement des logos et des captures');
  const z = zipStocke([['a.txt', Buffer.from('bonjour')], ['captures/b.txt', Buffer.from('x')]]);
  assert.equal(z.readUInt32LE(0), 0x04034b50); assert.equal(z.readUInt32LE(z.length - 22), 0x06054b50); assert.equal(z.readUInt16LE(z.length - 12), 2);
  // Le zip se relit avec un outil standard (unzip) quand il est disponible.
  const { spawnSync } = await import('node:child_process'); const { writeFileSync, mkdtempSync } = await import('node:fs'); const os = await import('node:os');
  const d = mkdtempSync(`${os.tmpdir()}/zip-`); writeFileSync(`${d}/k.zip`, z);
  const u = spawnSync('unzip', ['-t', `${d}/k.zip`], { encoding: 'utf8' });
  if (!u.error) assert.match(u.stdout, /No errors detected/);
  assert.equal(zipStocke([['a', Buffer.from('1')]]).equals(zipStocke([['a', Buffer.from('1')]])), true, 'même contenu = même fichier');
  assert.match(site, /try \{ ecrireZipPresse\(\); \}/);
  const h = kitPresse({ lang: 'fr', T: { email: 'x@y.fr' } });
  assert.match(h, /<figure><a [^>]*><img [^>]*><\/a><figcaption>Accueil \(téléphone\)<\/figcaption><\/figure>/, 'légende sous chaque capture');
  assert.equal(ZIP_PRESSE, 'site/img/presse/teufy-kit-presse.zip');
});

test('panel15 12 : recherche en chinois : la carte (et donc la suggestion) porte le titre traduit', () => {
  const s = S({ nom: '跨年夜派对' });
  const c = P.carte(s, { t: TXT.zh, base: '', lang: 'zh' });
  assert.match(c, /<h3><a [^>]*>跨年夜派对<\/a><\/h3>/);
  assert.match(site, /nom: titreTraduit\(s\.nom, lang\)/, 'les pages étrangères reçoivent le titre traduit');
  assert.match(app, /lignes\.push\(\{ n: a\.textContent/, 'la suggestion reprend le titre de la carte');
});
