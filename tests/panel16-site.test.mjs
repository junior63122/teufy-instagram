// Panel tour 16 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, marquerProgrammes, prochainesHero, joursDOuverture, estLgbt, INFOS_INSTAGRAM, VOIR_INSTAGRAM, estLienInstagram, ratioActu,
  mutualiserSvg, jsonAttr,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css');
const t = TXT.fr, tr = (x) => x;
const S = (o = {}) => ({ id: 'essai-2026-12-12', nom: 'Essai', debut: '2026-12-12T19:30:00.000Z', jour: '2026-12-12', lieu: 'Le Dix-Huit', ville: 'Nice', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', zone: 'cote', ...o });
const PROG = 'site/affiches/985fa1d8f565.jpg', VRAIE = 'site/affiches/4dfe2612ef89.jpg', AUTRE = 'site/affiches/fecf45aea512.jpg', TROIS = 'site/affiches/4945b81abdeb.jpg';
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { htmlPasCeSoir, horsTypeLieu, clubsDeLaVille, PROCHAINES_SOIREES };`)();
const regle = (sel) => css.slice(css.lastIndexOf(sel)).split('}')[0];

test('panel16 1 : jamais l\'affiche-programme dans les vignettes « Prochaines soirées » (à la une) de l\'accueil', () => {
  const l = marquerProgrammes([
    S({ id: 'gare-2026-12-10', debut: '2026-12-10T17:00:00.000Z', jour: '2026-12-10', affiche: VRAIE, lieu: 'Gare Maritime' }),
    S({ id: 'pony-2026-12-10', debut: '2026-12-10T19:00:00.000Z', jour: '2026-12-10', affiche: AUTRE, lieu: 'Stockfish' }),
    S({ id: 'je-dis-techno-2026-12-10', debut: '2026-12-10T20:00:00.000Z', jour: '2026-12-10', affiche: PROG, afficheProgramme: true, lieu: "L'Antre" }),
    S({ id: 'jimmy-2026-12-11', debut: '2026-12-11T22:00:00.000Z', jour: '2026-12-11', affiche: TROIS, lieu: "Jimmy'z" }),
  ]);
  const ids = prochainesHero(l, new Date('2026-12-09T20:00:00Z')).map((x) => x.id);
  assert.deepEqual(ids, ['gare-2026-12-10', 'pony-2026-12-10', 'jimmy-2026-12-11']);
  const h = P.blocProchainesHero(l, { t, tr, base: '', lang: 'fr', now: new Date('2026-12-09T20:00:00Z') });
  assert.doesNotMatch(h, /985fa1d8f565|je-dis-techno/);
  // /after/ : même carte que partout : un programme n'y est jamais l'image (vignette texte à la place).
  P.vignetteTexte(true);
  try { assert.doesNotMatch(P.pageAfter({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'after/', maj: '', soirees: [{ ...l[2], nom: 'DJ K-NET (after)', accroche: 'after techno', debut: '2026-12-13T04:00:00.000Z', jour: '2026-12-13' }], lieux: [] }), /<img[^>]*985fa1d8f565/); } finally { P.vignetteTexte(false); }
});

test('panel16 2 : /clubs-bars/ : villes sur une rangée qui défile (téléphone) et filtre LGBTQ+ seulement pour les lieux sourcés', () => {
  const lieux = [
    { nom: 'Le Glam', type: 'club', ville: 'Nice', slug: 'le-glam-nice', description: 'Club gay du Vieux-Nice' },
    { nom: 'Le Kosma', type: 'club', ville: 'Nice', slug: 'le-kosma-nice', description: 'Club techno' },
    { nom: 'Bar Y', type: 'bar', ville: 'Monaco', slug: 'bar-y-monaco', details: { styles: 'LGBTQ+ friendly', le: '2026-12-07T10:00:00Z' } },
    { nom: 'Bar Z', type: 'bar', ville: 'Cannes', slug: 'bar-z-cannes', description: 'Agay en vue' },
  ];
  assert.deepEqual(lieux.map(estLgbt), [true, false, true, false], 'jamais « Agay » ni deviné');
  const h = P.pageLieux({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'clubs-bars/', maj: '', lieux });
  assert.match(h, /<button type="button" class="puce" aria-pressed="false" data-type-lieu="lgbt">LGBTQ\+ · 2<\/button><\/p>/);
  assert.match(h, /<p class="liens-styles villes-lieux"><a class="puce" href="#v-nice">Nice · 2<\/a>/);
  assert.equal((h.match(/data-lgbt="1"/g) || []).length, 2);
  // Sans lieu sourcé LGBTQ+ : pas de puce.
  assert.doesNotMatch(P.pageLieux({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'clubs-bars/', maj: '', lieux: [lieux[1], lieux[3]] }), /data-type-lieu="lgbt"/);
  assert.equal(A.horsTypeLieu('lgbt', { type: 'club', lgbt: '1' }), false);
  assert.equal(A.horsTypeLieu('lgbt', { type: 'club' }), true);
  assert.equal(A.horsTypeLieu('club', { type: 'bar' }), true);
  assert.equal(A.horsTypeLieu('', { type: 'bar' }), false);
  assert.match(css, /@media\(max-width:759px\)\{\.villes-lieux,\.filtre-types\{flex-wrap:nowrap;overflow-x:auto/);
});

test('panel16 3 : festivals sans image : carte à la hauteur de son texte, texte entier', () => {
  assert.match(css, /\.cartes-texte>\.carte-texte\.festival\.sans-image\{align-self:flex-start\}/);
  assert.match(regle('.carte-texte.festival.sans-image>p:not(.genre):not(.petit):not(.lieu-liens){'), /-webkit-line-clamp:unset;overflow:visible/);
});

test('panel16 4 : un seul vocabulaire de bouton : Billets, Réserver (gratuit), Infos (logo Instagram vers Instagram)', () => {
  const post = P.boutonBillets(S({ url: 'https://www.instagram.com/p/ABC123/', prix: null }), t);
  assert.match(post, /^<a class="bouton contour bouton-infos vers-instagram" href="https:\/\/www\.instagram\.com\/p\/ABC123\/"[^>]*aria-label="Voir sur Instagram : Essai"><svg[^]*<\/svg>Voir sur Instagram<\/a>$/); // panel tour 29
  const profil = P.boutonBillets(S({ url: '', instagram: 'kosma.club', prix: null }), t);
  assert.match(profil, /vers-instagram[^>]*>[^]*<\/svg>Voir sur Instagram<\/a>$/);
  const mairie = P.boutonBillets(S({ url: 'https://www.ville-frejus.fr/agenda/x', prix: 0 }), t);
  assert.match(mairie, /class="bouton contour bouton-infos" [^>]*aria-label="Infos : Essai">Infos<\/a>$/);
  assert.match(P.boutonBillets(S({ url: 'https://shotgun.live/fr/events/x', prix: 15 }), t), />Billets<\/a>/);
  assert.doesNotMatch(post + profil + mairie, /Voir l&#39;annonce/);
  for (const l of LANGUES) { assert.ok(INFOS_INSTAGRAM[l], l); assert.match(P.boutonBillets(S({ url: 'https://www.instagram.com/reel/X1/' }), TXT[l]), new RegExp(`</svg>${VOIR_INSTAGRAM[l]}</a>`), l); }
  assert.ok(estLienInstagram('https://instagram.com/x/') && !estLienInstagram('https://shotgun.live/x'));
});

test('panel16 5 : /ce-soir/ ne dit qu\'une fois qu\'il n\'y a pas de soirée (sous le titre des prochaines soirées)', () => {
  const e = (x) => String(x);
  const h = A.htmlPasCeSoir('fr', { ouverts: 36, lienLieux: '#lieux-ouverts', dejaDit: true }, e);
  assert.doesNotMatch(h, /Pas de soirée annoncée/);
  assert.match(h, /36 boîtes et bars sont ouverts ou ouvrent ce soir\./);
  assert.match(h, /href="#lieux-ouverts">Voir les clubs et bars ouverts ce soir</);
  assert.match(A.htmlPasCeSoir('fr', { ouverts: 2, lienLieux: '#x' }, e), /Pas de soirée annoncée ce soir\./, 'sans titre au-dessus, la phrase reste');
  assert.match(app, /vide\?\.remove\(\); listeSoir\.before\(h, g\); g\.before\(p\); p\.classList\.add\('pcs-sous-titre'\);/);
  assert.match(app, /dejaDit: h\?\.textContent === \(PROCHAINES_SOIREES\[langueCourte\(\)\] \|\| PROCHAINES_SOIREES\.fr\)/);
  assert.match(css, /\.pcs-suite-liste \.carte \.quand-long\{display:block!important/, 'chaque carte dit son jour');
});

test('panel16 6 : deux journées ouvertes ensemble : ordre des jours strict (jeudi avant vendredi)', () => {
  const jeudi = S({ id: 'thursday-2026-12-17', jour: '2026-12-17', debut: '2026-12-17T20:00:00.000Z' });
  const vendredi = S({ id: 'jimmy-2026-12-18', jour: '2026-12-18', debut: '2026-12-18T22:00:00.000Z', affiche: VRAIE, dims: [844, 1126] });
  const r = joursDOuverture([['2026-12-17', [jeudi]], ['2026-12-18', [vendredi]]], { ouvrirSurAffiche: true });
  assert.deepEqual(r.map((x) => x[1].map((y) => y.id)), [['thursday-2026-12-17'], ['jimmy-2026-12-18']]); // panel tour 20 : plus de fusion
  // Panel tour 19 : seule la 1re carte passe devant (carte avec visuel, datée) ; le reste garde l'ordre des jours (tests/panel19-site).
  const jeudi2 = S({ id: 'jeudi-bis-2026-12-17', jour: '2026-12-17', debut: '2026-12-17T21:00:00.000Z' });
  const h = P.agenda([vendredi, jeudi2, jeudi], { t, base: '', lang: 'fr', ouvrirSurAffiche: true });
  // Panel tour 23 : la seule affiche (vendredi) ouvre la page dans son bloc daté ; les jours suivent dans l'ordre (jeudi : 20 h puis 21 h).
  assert.ok(h.indexOf('jimmy-2026-12-18') < h.indexOf('thursday-2026-12-17') && h.indexOf('thursday-2026-12-17') < h.indexOf('jeudi-bis-2026-12-17'));
  assert.match(h, /<section class="jour jour-une" data-jour="2026-12-18">/); assert.doesNotMatch(h, /jours-ouverture/);
});

test('panel16 7 : texte agrandi : plus de « … » sur les vignettes à la une, le sous-titre, les styles, les boutons', () => {
  assert.match(regle('.hp-soiree b,.hp-soiree small{'), /-webkit-line-clamp:unset;overflow:visible;white-space:normal;text-overflow:clip/);
  assert.match(css, /\.hero\.court:has\(~\.agenda\) \.hero-texte>p:not\(\[class\]\),\.hero\.court\.hero-affiches:has\(~\.agenda\) \.hero-texte>p:not\(\[class\]\)\{display:block;-webkit-line-clamp:unset;overflow:visible\}/);
  assert.match(css, /\.carte \.genre,\.liste \.carte \.genre,\.compacte \.carte \.genre,\.mise-compacte \.liste \.carte \.genre\{white-space:normal;display:block;-webkit-line-clamp:unset/);
  assert.match(css, /\.bouton,\.carte \.actions \.bouton,\.carte \.actions \.lien\{white-space:normal/);
  // Petite vignette texte décorative (aria-hidden) : tailles relatives à la vignette (pas à la taille du texte de la page).
  assert.match(css, /@container vt \(max-width:170px\)\{\.vtypo \.vt-style\{font-size:min\(calc\(var\(--k\) \* 1\.05cqw\),calc\(var\(--k\) \* \.9cqh\)\);overflow-wrap:anywhere\}\.vtypo \.vt-court,\.vtypo \.vt-lieu\{font-size:max\(12px,11\.5cqw\)\}\}/); // panel tour 17 : jamais sous 12 px
  // Les règles du tour 16 viennent après celles qu'elles remplacent.
  assert.ok(css.lastIndexOf('.hp-soiree b,.hp-soiree small{') > css.lastIndexOf('.hp-soiree b{-webkit-line-clamp:3}'));
});

test('panel16 8 : actus : le cadre prend la forme de l\'image (plus de grand cadre noir sous une image paysage)', () => {
  assert.equal(ratioActu({ image_site: 'site/img/actus/d0c2f09e1628-src.jpg' }), ' style="--ratio:1.776"', 'dimensions lues dans le fichier');
  assert.equal(ratioActu({ image_site: 'x.jpg', dims: [1000, 1000] }), ' style="--ratio:1"');
  assert.equal(ratioActu({ image_site: '' }), '');
  assert.match(site, /<span class="actu-img\$\{x\.visuel \? ' visuel' : ''\}"\$\{ratioActu\(x\)\}>/, 'autres actus aussi');
});

test('panel16 9 : /ce-soir/ plus léger : icônes mutualisées, JSON des lieux sans &quot;, 3 adresses de nuit par ville', () => {
  const ico = '<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const page = `<body>${ico.repeat(5)}</body>`, o = mutualiserSvg(page);
  assert.ok(o.length < page.length, 'horloge mutualisée');
  assert.equal((o.match(/<use href="#ic-/g) || []).length, 5);
  assert.equal(jsonAttr([{ j: [1, 2], de: '22:00', a: "05:00'<&" }]), '[{"j":[1,2],"de":"22:00","a":"05:00&#39;&lt;&amp;"}]');
  const c = P.carteLieu({ nom: 'Le Glam', type: 'club', ville: 'Nice', slug: 'le-glam', details: { horaires: 'ven-sam 23h-5h', le: '2026-12-07T10:00:00Z' } }, { t, tr, base: '', lang: 'fr' });
  assert.doesNotMatch(c, /data-horaires="/);
  assert.match(c, /data-horaires='\[\{"j":/);
  assert.equal(P.MAX_TARD['manger-tard'], 3);
  assert.equal(P.MAX_TARD['resto-soir'], 6, 'les restos du soir n\'ont pas d\'autre page');
});

test('panel16 10 : recherche « discoteca Monaco » : les clubs de Monaco ; un seul anneau de focus ; pied de page en 32 px', () => {
  assert.deepEqual(A.clubsDeLaVille('discoteca monaco'), { slug: 'monaco', nom: 'Monaco' });
  assert.deepEqual(A.clubsDeLaVille('nightclub in cannes'), { slug: 'cannes', nom: 'Cannes' });
  assert.deepEqual(A.clubsDeLaVille('boite de nuit a saint tropez'), { slug: 'saint-tropez', nom: 'Saint-Tropez' });
  assert.deepEqual(A.clubsDeLaVille('discotecas en niza'), { slug: 'nice', nom: 'Nice' });
  assert.equal(A.clubsDeLaVille('techno club nice'), null, 'un style reste une recherche dans l\'agenda');
  assert.equal(A.clubsDeLaVille('monaco'), null);
  assert.equal(A.clubsDeLaVille('discoteca'), null);
  assert.match(app, /if \(re\.test\(q\) && !\(cv && u === 'clubs-bars\/'\)[^\n]*\) lignes\.push\(/, 'plus de « Tous les clubs » générique à la place');
  // Panel tour 25 : la même page, filtrée sur les boîtes quand seul un mot de boîte est tapé (lienClubsVille : clubs-bars/?type=club#v-…).
  assert.match(app, /cv = clubsDeLaVille\(q\), u = cv \? lienClubsVille\(cv, q\)/, 'Entrée y mène'); assert.equal((app.match(/if \(allerRubrique\(/g) || []).length, 3); // panel tour 31 : allerRubrique
  assert.match(app, /const lienClubsVille = \(cv, q\) => `clubs-bars\/\$\{seulementClubs\(q\) \? '\?type=club' : ''\}#v-\$\{cv\.slug\}`;/);
  assert.match(css, /\.recherche input\[type=search\]:focus-visible,\.recherche input:focus-visible\{outline:none\}\n\.recherche:has\(input:focus-visible\)\{box-shadow:none\}/);
  assert.match(css, /footer p a\{min-height:32px;line-height:32px\}/);
});

test('panel16 11 : une photo du lieu en tête de fiche porte la légende « Photo du lieu : X » (6 langues)', async () => {
  const { LIB_PHOTO_LIEU, legendePhotoLieu } = await import('../src/site.mjs');
  const s = S({ id: 'rfm-2027-01-07', nom: 'RFM Party 80', lieu: 'Zénith de Toulon', ville: 'Toulon', photoLieu: 'site/lieux/jimmyzmc-couv3.jpg' }); // adapté au panel tour 26 : la photo du Boka (verre à paille) est refusée ; une photo vérifiée à l'œil
  P.vignetteTexte(true);
  try {
    const m = P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { email: 'contact@exemple.fr' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
    assert.match(m, /<\/div><p class="legende-photo-lieu">Photo du lieu : <bdi>Zénith de Toulon<\/bdi><\/p>/);
    const sans = S({ id: 'x-2027-01-07', lieu: 'Lieu inconnu sans photo' });
    assert.doesNotMatch(P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: {}, chemin: `soiree/${sans.id}/`, s: sans, soirees: [sans], maj: '', lieux: [] }), /legende-photo-lieu/, 'billet texte : pas de légende');
  } finally { P.vignetteTexte(false); }
  for (const l of LANGUES) assert.ok(LIB_PHOTO_LIEU[l], l);
  assert.equal(legendePhotoLieu({ lieu: 'Zénith' }, 'en'), '<p class="legende-photo-lieu">Photo of the venue: <bdi>Zénith</bdi></p>');
});
