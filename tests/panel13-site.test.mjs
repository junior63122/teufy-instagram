// Panel tour 13 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  pourTests as P, marquerProgrammes, espacerMemesAffiches, estProgramme, affichesTete, imagePrioritaire, ratioActu,
  visuelLieuMini, ligneAcces, ACCES_COURT, ACCES_REPONSE, titreFiche, ligneSource, kitPresse, PRESSE_KIT, attribuerPhotosVraies, estVraiAfter, nomRendezVous, imageFestival, fichierFestival,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';
import { RENDEZ_VOUS } from '../src/site-contenus.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css');
const tr = (x) => x;
const t = TXT.fr;
const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', ...o });
const AFF = 'site/affiches/0214d976558b.jpg';
const fiche = (s, o = {}) => P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { email: 'contact@exemple.fr' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [], ...o });

test('panel13 1 : sur un écran bas (loupe, téléphone couché, zoom 200 %), aucune barre collante ; « Je cherche » plus compact', () => {
  const bloc = css.match(/@media\(max-height:500px\)\{\n  ([^{]+)\{position:static!important\}/);
  assert.ok(bloc, 'règle max-height:500px');
  const statiques = bloc[1].split(',').map((x) => x.trim());
  for (const sel of ['.barre', '.je-cherche', '.faq-sommaire', '.fiche-affiche']) assert.ok(statiques.includes(sel), sel);
  // Toutes les barres collantes du site sont dans la règle (la feuille de filtres reste fixe : c'est une fenêtre).
  const collants = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*position:sticky/g)].flatMap((m) => m[1].split(',')).map((x) => x.replace(/^.*\)\{/, '').trim()).filter(Boolean);
  assert.ok(collants.length >= 6);
  for (const c of collants) assert.ok(statiques.some((x) => c === x || c.replace(':first-child', '') === x || `${c}:not(.feuille)` === x), `barre collante non couverte : ${c}`);
  assert.ok(statiques.includes('.filtres:not(.feuille)'));
  assert.match(css, /@media\(max-width:759px\)\{\n  \.je-cherche\{margin-top:10px;padding:6px 16px/);
});

test('panel13 2 : l\'image principale d\'une fiche (affiche ou photo du lieu) est prioritaire et préchargée', () => {
  // Affiche.
  const a = fiche(S({ affiche: AFF, dims: [1080, 1350] }));
  assert.match(a, /<link rel="preload" as="image" href="[^"]*0214d976558b[^"]*"[^>]*fetchpriority="high">/);
  // Photo du lieu (cas Ben Carter au Dix-Huit) : plus en « lazy ».
  const ben = S({ id: 'ben-carter-2026-12-12', nom: 'Ben Carter', lieu: 'Le Dix-Huit', debut: '2026-12-12T21:00:00.000Z', jour: '2026-12-12', genres: 'House', styles: ['house'] });
  attribuerPhotosVraies([ben]);
  try {
    // 09/12/2026 : la photo d'équipe du Dix-Huit a été refusée par le lot données (elle ne montre pas la salle) : le test
    // vérifie la règle sur la photo de lieu retenue, quelle qu'elle soit.
    const h = fiche(ben);
    const img = (h.match(/<img class="vignette-ville"[^>]*>/) || [''])[0];
    if (img) {
      assert.match(img, /fetchpriority="high"/); assert.doesNotMatch(img, /loading="lazy"/);
      const src = img.match(/src="([^"]+)"/)[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      assert.match(h, new RegExp(`<link rel="preload" as="image" href="${src}"[^>]*fetchpriority="high">`));
    }
  } finally { attribuerPhotosVraies([]); }
  // Fonction pure : seule l'image principale (pas le petit logo) passe en priorité.
  assert.equal(imagePrioritaire('<img src="logo.webp" loading="lazy">'), '<img src="logo.webp" loading="lazy">');
  assert.match(imagePrioritaire('<img class="vignette-ville" src="x" loading="lazy" decoding="async">'), /fetchpriority="high" decoding/);
});

test('panel13 3 : /actus/ : le cadre de l\'image suit son format (16:9 pour un paysage), fond dégradé, plus de noir plat', () => {
  assert.equal(ratioActu({ image_site: 'x.jpg', dims: [1920, 1080] }), ' style="--ratio:1.778"');
  assert.equal(ratioActu({ image_site: 'x.jpg', dims: [3000, 1000] }), ' style="--ratio:1.778"', 'jamais plus large que 16:9');
  assert.equal(ratioActu({ image_site: 'x.jpg', dims: [1080, 1350] }), '', 'affiche en hauteur : cadre 4:5 d\'origine');
  assert.equal(ratioActu({ image_site: 'x.jpg' }), '');
  assert.match(site, /<span class="actu-img\$\{a\.visuel \? ' visuel' : ''\}"\$\{ratioActu\(a\)\}>/);
  assert.match(css, /\.actu-img\[style\*="--ratio"\]\{aspect-ratio:var\(--ratio\)\}/);
  assert.match(css, /\.actu-img\{background:radial-gradient\(/);
});

test('panel13 4 : affiche de programme : jamais en tête de page, jamais deux fois côte à côte, petite vignette dans les cartes', () => {
  const p1 = S({ id: 'p1', nom: 'Je-Dis-Techno', affiche: AFF, jour: '2026-12-10', debut: '2026-12-10T20:00:00.000Z', buzz: 0.9 });
  const p2 = S({ id: 'p2', nom: 'Shaï Hulud', affiche: AFF, jour: '2026-12-10', debut: '2026-12-10T21:00:00.000Z', buzz: 0.9 });
  const autre = S({ id: 'a', nom: 'Autre', affiche: 'site/affiches/autre-xyz.jpg', jour: '2026-12-10', debut: '2026-12-10T22:00:00.000Z' });
  const marque = S({ id: 'm', nom: 'Marquée', affiche: 'site/affiches/marquee-xyz.jpg', afficheProgramme: true });
  marquerProgrammes([p1, p2, autre, marque]);
  try {
    assert.ok(p1.programme && p2.programme && marque.programme && !autre.programme);
    assert.ok(estProgramme(AFF));
    // Tête de page.
    assert.deepEqual(affichesTete([p1, p2, autre], new Date('2026-12-09T12:00:00Z')), ['site/affiches/autre-xyz.jpg']);
    assert.doesNotMatch(P.collage('', 0, null, [AFF, 'site/affiches/autre-xyz.jpg']), /0214d976558b/);
    // Jamais deux fois de suite.
    const ordre = espacerMemesAffiches([p1, p2, autre]).map((x) => x.id);
    assert.deepEqual(ordre, ['p1', 'a', 'p2']);
    assert.deepEqual(espacerMemesAffiches([p1, p2]).map((x) => x.id), ['p1', 'p2'], 'rien à intercaler : l\'ordre ne change pas');
    // Petite vignette dans les cartes (pas dans les listes compactes, déjà petites).
    // Panel tour 15 : plus du tout d'affiche de programme dans les cartes (carte texte à la place).
    assert.doesNotMatch(P.carte(p1, { t, base: '', lang: 'fr' }), /0214d976558b|class="affiche[^"]* programme"/);
    assert.doesNotMatch(P.carte(p1, { t, base: '', lang: 'fr', compacte: true }), / programme"/);
    assert.match(css, /\.carte \.affiche\.programme \.principale\{[^}]*max-height:220px!important/);
  } finally { marquerProgrammes([]); }
  assert.match(site, /const vedette = \[\.\.\.semaine\]\.filter\(\(s\) => s\.affiche && !s\.programme/);
  assert.match(site, /<div class="rangee">\$\{espacerMemesAffiches\(l\)\.map/);
});

test('panel13 5 : « Ouverts ce soir » : vraie photo du lieu si on l\'a, sinon son logo, sinon le lieu sort du bloc', () => {
  const lieu = (nom, extra = {}) => ({ nom, ville: 'Nice', type: 'club', slug: nom.toLowerCase().replace(/[^a-z0-9]+/g, '-'), details: { horaires: 'Lun–Dim 18h–5h', le: '2026-12-01T00:00:00Z', sources: ['https://exemple.fr/'] }, ...extra });
  const h = P.lieuxSoirAccueil([lieu('Le Six'), lieu('Opera'), lieu('Avec Logo', { photo: 'site/lieux/logo.webp' })], { tr });
  assert.doesNotMatch(h, /Le Six|Opera/);
  assert.match(h, /Avec Logo/);
  assert.equal(visuelLieuMini({ nom: 'X' }), null);
  assert.deepEqual(visuelLieuMini({ nom: 'X', photo: 'site/lieux/x.webp' }), { src: 'site/lieux/x.webp', photo: false });
  // Photo de salle relue (Le Dix-Huit) : elle passe devant le logo.
  // (Photo du Dix-Huit refusée le 09/12 par le lot données : son logo reste, jamais la photo refusée.)
  assert.equal(visuelLieuMini({ nom: 'Le Dix-Huit', instagram: 'ledixhuit_nice', photo: 'site/lieux/logo.webp' }).src, 'site/lieux/logo.webp');
  assert.match(css, /\.lieu-mini img\.lieu-photo\{border-radius:12px\}/);
});

test('panel13 6 : fiche : « Accès fauteuil » en une ligne courte sous Billets ; titre court, line-up en sous-titre', () => {
  // Adapté au panel tour 26 : la ligne « Accès fauteuil » n'est sur la fiche que si l'accès a été relevé (accesFauteuil) ; même place, même forme.
  const s = S({ url: 'https://shotgun.live/fr/events/x', contactLieu: { instagram: 'leclub' }, accesFauteuil: 'pas de marche à l\'entrée' });
  const h0 = fiche(s), tete = h0.slice(h0.indexOf('<div class="fiche-infos">')); // panel tour 20 : en tête des infos, après l'affiche
  const ligne = tete.match(/<p class="y-note infos-nc acces-court">([^]*?)<\/p>/)[1];
  assert.match(ligne, /^<span class="acces-etat" id="acces-etat">Accès fauteuil[\s ]: pas de marche à l&#39;entrée<\/span><span class="acces-sep" aria-hidden="true"> · <\/span><a href="https:\/\/www\.instagram\.com\/leclub\/"[^>]*>demander au lieu<\/a>$/); // panel tour 14
  assert.match(ligneAcces({ ...s, accesFauteuil: '' }, { t: TXT.fr }), /Accès fauteuil[\s\u00a0]: pas encore relevé par Teufy/, 'la ligne seule garde la phrase générale');
  assert.ok(h0.indexOf('acces-court') > h0.indexOf('fiche-cle-actions') && h0.indexOf('acces-court') > h0.indexOf('</header>'));
  for (const l of LANGUES) for (const k of Object.keys(ACCES_COURT)) { assert.ok(ACCES_COURT[k][l], `${k} ${l}`); assert.ok(ACCES_COURT[k][l].length <= 56, `${k} ${l} court`); }
  // Titre.
  assert.deepEqual(titreFiche({ nom: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', lieu: 'Le 109 - Frigo 16' }), { titre: 'Brodinski', sous: '+ Tobhi TM & Friends / Lariate Club' });
  assert.deepEqual(titreFiche({ nom: "Nouvel An Saint-Sylvestre au Zelli's Club / AREV Saint-Tropez", lieu: 'AREV Saint-Tropez' }), { titre: "Nouvel An Saint-Sylvestre au Zelli's Club", sous: '' });
  assert.deepEqual(titreFiche({ nom: 'Showcase #5 : Luzula / Venin Carmin / Code 150', lieu: 'MJC Picaud' }).sous, '');
  assert.equal(titreFiche({ nom: 'Showcase #5 : Luzula / Venin Carmin / Code 150', lieu: 'MJC Picaud' }).titre, 'Showcase #5 : Luzula / Venin Carmin / Code 150');
  const b = fiche(S({ nom: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)' }));
  assert.match(b, /<h1>Brodinski<\/h1><p class="sous-titre-fiche" dir="auto">\+ Tobhi TM &amp; Friends \/ Lariate Club<\/p>/);
});

test('panel13 7 : neige et bouton seulement sur l\'accueil et la page de la saison', () => {
  const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
  const { pageDecor } = new Function(`${tete}; return { pageDecor };`)();
  const doc = (page, bandeau = 'noel/') => ({ location: { href: `https://teufyparty.com/${page}` }, querySelector: (q) => (q.startsWith('link') ? { href: `https://teufyparty.com/${page}` } : q.startsWith('.bandeau-saison') && bandeau ? { getAttribute: () => `/${bandeau}`, href: `https://teufyparty.com/${bandeau}` } : null) });
  assert.equal(pageDecor(doc('')), true, 'accueil');
  assert.equal(pageDecor(doc('en/')), true, 'accueil anglais');
  assert.equal(pageDecor(doc('noel/')), true, 'page de Noël');
  assert.equal(pageDecor(doc('soirees-techno/')), false);
  assert.equal(pageDecor(doc('ce-soir/')), false);
  assert.equal(pageDecor(doc('nice/', '')), false, 'sans saison : rien');
  assert.match(app, /pageAgenda\(document\) && pageDecor\(document\)\) decorSaison\(/);
});

test('panel13 8 : ordinateur : la grande carte ne s\'étire plus (plus de grand vide crème au-dessus du texte)', () => {
  assert.match(css, /@media\(min-width:980px\)\{\.carte\.solo-large\{align-self:start\}/);
});

test('panel13 9 : entrée libre : la source officielle, avec son lien quand on l\'a, jamais inventé', () => {
  const frejus = S({ prix: 0, url: '', sourceSite: "Ville de Fréjus / Estérel Côte d'Azur" });
  assert.equal(ligneSource(frejus), '<p class="y-note source-officielle">Source : <span dir="auto">Ville de Fréjus / Estérel Côte d&#39;Azur</span></p>');
  assert.match(ligneSource(S({ prix: 0, sourceSite: 'provence-alpes-cotedazur.com', lienVerifie: 'https://provence-alpes-cotedazur.com/fiche/soirees-dj-8041695/' })), /href="https:\/\/provence-alpes-cotedazur\.com\/fiche\/soirees-dj-8041695\/"[^>]*>provence-alpes-cotedazur\.com</);
  assert.match(ligneSource(S({ prix: 0, sourceSite: 'cannes.com' })), /href="https:\/\/cannes\.com\/"/);
  assert.equal(ligneSource(S({ prix: 0, sourceSite: 'Instagram' })), '', 'un réseau social n\'est pas une source officielle');
  assert.equal(ligneSource(S({ prix: 15, sourceSite: 'cannes.com' })), '', 'seulement pour les soirées gratuites');
  assert.equal(ligneSource(S({ prix: 0, sourceSite: 'shotgun.live', url: 'https://shotgun.live/fr/events/roller' })), '', 'gratuite avec réservation : le bouton suffit');
  assert.match(fiche(frejus), /fiche-cle-actions[^]*<p class="y-note source-officielle">Source/);
  assert.match(site, /sourceSite: String\(e\.source_site \|\| ''\)/);
});

test('panel13 10 : /presse/ : logo SVG, logo sur fond crème, 3 captures légères du site', () => {
  for (const f of ['teufy-logo.svg', 'teufy-logo-creme.svg', 'teufy-logo-creme.png', 'capture-accueil.webp', 'capture-fiche.webp', 'capture-agenda.webp']) assert.ok(existsSync(new URL(`../site/img/presse/${f}`, import.meta.url)), f);
  for (const f of ['teufy-logo.svg', 'teufy-logo-creme.svg']) {
    const svg = lireF(`site/img/presse/${f}`);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[-\d ]+"/);
    assert.doesNotMatch(svg, /<image|base64/, 'vrai tracé vectoriel, pas une image collée');
    // Mêmes proportions que le logo d'origine (577 x 472), sans déformation.
    const vb = svg.match(/viewBox="([-\d ]+)"/)[1].split(' ').map(Number);
    if (f === 'teufy-logo.svg') assert.deepEqual(vb, [0, 0, 577, 472]);
  }
  assert.match(lireF('site/img/presse/teufy-logo-creme.svg'), /fill="#F4EFE6"/);
  for (const n of ['accueil', 'fiche', 'agenda']) assert.ok(readFileSync(new URL(`../site/img/presse/capture-${n}.webp`, import.meta.url)).length < 150_000, n);
  const k = kitPresse({ lang: 'fr', base: '../' });
  assert.match(k, /href="\.\.\/site\/img\/presse\/teufy-logo\.svg" download="teufy-logo\.svg"/);
  assert.match(k, /href="\.\.\/site\/img\/presse\/teufy-logo-creme\.svg"/);
  assert.equal((k.match(/<ul class="kit-captures">[^]*?<\/ul>/)[0].match(/<li>/g) || []).length, 3);
  for (const l of LANGUES) for (const c of ['svg', 'creme', 'cremePng', 'captures', 'capAccueil', 'capFiche', 'capAgenda']) assert.ok(PRESSE_KIT[l][c], `${l} ${c}`);
});

test('panel13 11 : e-mail « Accès fauteuil » : aucun délai promis, la réponse du lieu ajoutée sur la fiche dès qu\'on l\'a', () => {
  const h = ligneAcces(S({ nom: 'Soirée X', instagram: '', contactLieu: null }), { t, email: 'contact@exemple.fr' });
  const corps = decodeURIComponent(h.match(/&amp;body=([^"]+)"/)[1].replace(/&#39;/g, "'"));
  assert.match(corps, /« Soirée X » \(Le Club, Nice\) est-elle accessible en fauteuil roulant/);
  assert.match(corps, /La réponse du lieu sera ajoutée sur la fiche de la soirée dès que nous l'aurons\./);
  for (const l of LANGUES) {
    assert.ok(ACCES_REPONSE[l], l);
    assert.doesNotMatch(ACCES_REPONSE[l], /\d|heures?|jours?|hours?|days?|semaine|week|ore|giorni|horas|días|小时|天|ساعة|يوم/i, `${l} : aucun délai`);
  }
});

// Ajouts du panel « curieux » (simulation).
test('panel13 curieux 1 : manger tard : « Ouvert » seulement entre 22 h et 6 h, adresses de 2 h et plus d\'abord, jamais un lieu qui ferme avant minuit en « after »', () => {
  const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
  const { pastilleNuit, fermeTard } = new Function(`${tete}; return { pastilleNuit, fermeTard };`)();
  assert.equal(pastilleNuit(true, 'ouvert', 15 * 60), false, 'Multari à 15 h : pas de « Ouvert maintenant »');
  assert.equal(pastilleNuit(true, 'ouvert', 21 * 60 + 59), false);
  assert.equal(pastilleNuit(true, 'ouvert', 22 * 60), true);
  assert.equal(pastilleNuit(true, 'ouvert', 1440 + 3 * 60), true, '3 h du matin');
  assert.equal(pastilleNuit(false, 'ouvert', 15 * 60), true, 'les clubs et bars gardent leur statut');
  assert.equal(pastilleNuit(true, 'ferme', 15 * 60), true);
  assert.match(app, /if \(!pastilleNuit\(el\.classList\.contains\('fiche-tard'\), cls, min\)\) \{ txt = ''; cls = ''; \}/);
  const el = (f) => ({ dataset: { ferme: JSON.stringify(f) } });
  assert.equal(fermeTard(el({ 1: 0, 5: 180 })), true);
  assert.equal(fermeTard(el({ 1: 60, 5: 90 })), false);
  assert.equal(fermeTard({ dataset: {} }), false);
  assert.match(app, /tardG \? fermeTard\(b\) - fermeTard\(a\) : 0/);
  // « After » sur la fiche d'un club : la plage doit passer minuit et finir au petit matin.
  assert.equal(estVraiAfter({ horaires: 'lun–dim 23h–6h' }), true);
  assert.equal(estVraiAfter({ horaires: 'lun 0h–7h' }), true);
  assert.equal(estVraiAfter({ horaires: 'lun–dim 6h–11h' }), false, 'café du matin');
  assert.equal(estVraiAfter({ horaires: 'lun–dim 10h–23h' }), false, 'ferme avant minuit');
  assert.equal(estVraiAfter({ fermetures: { 1: 0, 5: 300 } }), false, 'ferme à 5 h : manger tard, pas after');
  assert.equal(estVraiAfter({ fermetures: { 6: 420 } }), true);
  assert.match(site, /TARDIFS\.filter\(\(x\) => x\.type === 'after' && estVraiAfter\(x\)\)/);
  assert.match(site, /LIEUX_TOUS\.filter\(\(x\) => x\.nom !== sauf && estVraiAfter\(\{ horaires: x\.details\?\.horaires \}\)\)/);
});

test('panel13 curieux 2 : « 14 juillet » traduit sur /festivals/ dans chaque langue', () => {
  const f = RENDEZ_VOUS.find((x) => x.nom === '14 juillet');
  assert.equal(nomRendezVous(f, 'fr'), '14 juillet');
  for (const l of LANGUES.filter((x) => x !== 'fr')) assert.notEqual(nomRendezVous(f, l), '14 juillet', l);
  assert.match(nomRendezVous(f, 'en'), /Bastille Day/);
  assert.equal(nomRendezVous(RENDEZ_VOUS[0], 'en'), RENDEZ_VOUS[0].nom, 'les noms propres restent');
  assert.match(site, /<h3>\$\{esc\(nomRendezVous\(f, lang\)\)\}<\/h3>/);
});

test('panel13 curieux 3 : « gay bar » : les lieux que leurs sources disent LGBTQ+, sinon une phrase honnête ; jamais « Agay »', () => {
  const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
  const F = new Function(`${tete}; return { motsRecherche, motLgbtEntier, motTrouveCache, texteSugg };`)();
  assert.deepEqual(F.motsRecherche(['gay', 'bar']), ['gay'], 'le mot général ne filtre plus');
  assert.deepEqual(F.motsRecherche(['queer', 'toulon']), ['queer', 'toulon'], 'la ville filtre toujours');
  assert.deepEqual(F.motsRecherche(['techno', 'bar']), ['techno', 'bar'], 'sans mot LGBTQ+ : rien ne change');
  assert.equal(F.motLgbtEntier('le swing nice gay lgbt lgbtq queer', 'gay'), true);
  assert.equal(F.motLgbtEntier('le swing nice gay lgbt lgbtq queer', 'lesbienne'), true, 'étiquette sourcée de l\'index');
  assert.equal(F.motLgbtEntier('soiree plage agay saint raphael', 'gay'), false, 'Agay n\'est pas « gay »');
  assert.equal(F.motTrouveCache(['lesbienne'], 'le swing bar nice', 'le swing nice gay lgbt lgbtq queer'), 'LGBTQ+');
  assert.equal(F.motTrouveCache(['gay'], 'le club nice', 'le club nice'), '', 'jamais d\'étiquette sans la source');
  assert.match(F.texteSugg('lgbt', 'fr'), /Aucun lieu LGBTQ\+ identifié pour l'instant/);
  for (const L of LANGUES) assert.ok(F.texteSugg('lgbt', L), L);
  assert.match(app, /if \(m && RE_LGBT\.test\(m\)\) return motLgbtEntier\(texte, m\);/, 'agenda : mot entier, pas de faute rapprochée');
  assert.match(app, /const lieux = INDEX\.filter\(\(x\) => !\/\^artistes\\\/\/\.test\(x\.u\) && trouve\(x\.q\)\)/);
});

test('panel13 curieux 4 : accueil : chaque soirée reste un vrai lien dans la page (pas de chargement différé), poids transféré contenu', async () => {
  // Décision : pas de chargement différé après 20 soirées. Les filtres, la recherche, « Ce soir » et les compteurs travaillent
  // sur les cartes présentes dans la page ; les charger plus tard casserait ces outils et les liens lus par les moteurs.
  // Le poids vient surtout de la feuille de style écrite dans la page (affichage sans attente) ; compressé, l'accueil reste léger.
  const { gzipSync } = await import('node:zlib');
  if (!existsSync(new URL('../index.html', import.meta.url))) return;
  const h = lireF('index.html');
  assert.ok(gzipSync(h).length < 120_000, `accueil compressé : ${gzipSync(h).length} octets`);
  const cartes = h.match(/<article class="carte[ "][^]*?<\/article>/g) || [];
  assert.ok(cartes.length > 0);
  for (const c of cartes) assert.match(c, /<a [^>]*href="[^"]*soiree\/[^"]+"/, 'lien explorable vers la fiche');
});

test('panel13 lot données : « Source : » officielle, programmes jamais en tête, image du festival', () => {
  // 1. Source officielle { nom, url } : avec lien, ou le nom seul sans url ; affichée même pour une soirée payante.
  assert.match(ligneSource(S({ prix: 12, sourceOfficielle: { nom: 'Ville de Fréjus', url: 'https://www.ville-frejus.fr/agenda/fete' } })), /Source : <a href="https:\/\/www\.ville-frejus\.fr\/agenda\/fete"[^>]*>Ville de Fréjus<\/a>/);
  assert.equal(ligneSource(S({ prix: 12, sourceOfficielle: { nom: 'Office de tourisme de Cannes', url: '' } })), '<p class="y-note source-officielle">Source : <span dir="auto">Office de tourisme de Cannes</span></p>');
  assert.doesNotMatch(ligneSource(S({ sourceOfficielle: { nom: 'Mairie', url: 'javascript:alert(1)' } })), /href/);
  assert.match(site, /sourceOfficielle: sourceOfficielle\(e\)/);
  // 2. Même champ que la collecte : affiche_programme → afficheProgramme → programme.
  assert.match(site, /afficheProgramme: e\.affiche_programme === true/);
  const l = [S({ id: 'a', affiche: 'site/affiches/x.jpg', afficheProgramme: true }), S({ id: 'b', affiche: 'site/affiches/y.jpg' })];
  marquerProgrammes(l);
  assert.equal(l[0].programme, true); assert.ok(!l[1].programme);
  // 3. Image du festival : copiée dans site/festivals/ et montrée seulement si le fichier existe.
  assert.equal(fichierFestival({ nom: 'Nice Jazz Festival' }), 'site/festivals/nice-jazz-festival.jpg');
  assert.equal(imageFestival({ nom: 'Festival Inconnu Zz', image: 'https://exemple.fr/a.png' }, '../'), '', 'pas de fichier : carte en texte');
  assert.equal(imageFestival({ nom: 'Nice Jazz Festival' }, '../'), '', 'pas d\'image relevée : rien');
  assert.match(site, /await imagesFestivals\(festivalsGuide, log\)/);
  assert.match(site, /style="--i:\$\{i % 8\}">\$\{imageFestival\(f, base\)\}/);
  assert.match(css, /\.carte-texte\.festival \.festival-img\{[^}]*object-fit:contain/);
});
