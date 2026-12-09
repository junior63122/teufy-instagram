// Panel tour 19 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, ordreAfter, visuelEnTeteParJour, ordreParJours, raccourcisFiche, ficheBillet } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const tr = (x) => x;
const t = TXT.fr;
const S = (o = {}) => ({ id: 'essai-2026-12-12', nom: 'Essai', debut: '2026-12-12T19:30:00.000Z', jour: '2026-12-12', lieu: 'Lieu Sans Photo Connue', ville: 'Nice', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', zone: 'cote', ...o });
const VRAIE = 'site/affiches/4dfe2612ef89.jpg';
const AFF = (o) => S({ affiche: VRAIE, dims: [844, 1126], ...o });
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { raccourcisRecherche, raccourciSeul, reponseRaccourci, RE_CULTURE, TEXTES_SUGG };`)();
// Règles CSS (sans commentaires) dont la liste de sélecteurs contient exactement `sel`.
const regles = (sel) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').map((x) => x.trim()).includes(sel)).map((m) => m[2]);

test('panel19 1 : pages de style et Noël (une seule rangée de puces) : « Plus de filtres » sur sa propre ligne, ne recouvre plus « Cannes »', () => {
  const bloc = css.slice(css.indexOf('.agenda .rapides:not(:has(.groupe.rapide~.groupe.rapide)){'));
  assert.match(bloc, /^\.agenda \.rapides:not\(:has\(\.groupe\.rapide~\.groupe\.rapide\)\)\{flex-direction:column;align-items:stretch\}/);
  assert.doesNotMatch(css, /\.agenda \.rapides:not\(:has\(\.groupe\.rapide~\.groupe\.rapide\)\)\{flex-direction:row/, 'plus de bouton à côté de la rangée');
  assert.ok(regles('.agenda .rapides:not(:has(.groupe.rapide~.groupe.rapide)) .plus-filtres').some((d) => /align-self:flex-start/.test(d) && /position:static/.test(d)));
  // La page de style n'a qu'une rangée (villes) : c'est bien ce cas-là qui est rendu.
  const h = P.agenda([S()], { t, base: '', lang: 'fr', filtreStyle: false });
  assert.equal((h.match(/class="groupe rapide"/g) || []).length, 1);
});

test('panel19 2 : /after/ dans l\'ordre des dates, visuel d\'abord seulement à date égale, date sur chaque carte', () => {
  const nye = AFF({ id: 'nye-2026-12-31', jour: '2026-12-31', debut: '2026-12-31T22:00:00.000Z' });
  const ap = AFF({ id: 'after-nye-2027-01-01', jour: '2027-01-01', debut: '2027-01-01T05:00:00.000Z' });
  const knet = S({ id: 'knet-2026-12-13', jour: '2026-12-13', debut: '2026-12-13T04:00:00.000Z' });
  const knetAff = AFF({ id: 'autre-2026-12-13', jour: '2026-12-13', debut: '2026-12-13T05:00:00.000Z' });
  assert.deepEqual(ordreAfter([nye, ap, knet, knetAff]).map((x) => x.id), ['autre-2026-12-13', 'knet-2026-12-13', 'nye-2026-12-31', 'after-nye-2027-01-01']);
  assert.ok(regles('.after-liste .carte .quand-long').some((d) => /display:block!important/.test(d)), 'la date est visible sur toutes les cartes de /after/');
  // Panel tour 22 : l'ordre des dates (ordreAfter) est gardé ; seule la 1re carte avec visuel passe en tête (visuelEnPremier).
  assert.match(site, /<div class="grille compacte after-liste">\$\{visuelEnPremier\(ordreAfter\(S\)\)/);
});

test('panel19 3 : 1re carte de chaque jour avec visuel : /ce-soir/, deux jours ouverts ensemble ; billet texte compact sur ordinateur', () => {
  const gare = S({ id: 'gare-2026-12-10', jour: '2026-12-10', debut: '2026-12-10T17:00:00.000Z' });
  const pony = AFF({ id: 'pony-2026-12-10', jour: '2026-12-10', debut: '2026-12-10T19:00:00.000Z' });
  const jeudi = S({ id: 'shai-2026-12-11', jour: '2026-12-11', debut: '2026-12-11T19:00:00.000Z' });
  assert.deepEqual(visuelEnTeteParJour([gare, pony, jeudi]).map((x) => x.id), ['pony-2026-12-10', 'gare-2026-12-10', 'shai-2026-12-11'], 'l\'ordre des jours est gardé');
  // /ce-soir/ : la liste du soir et les suggestions (« les prochaines ») suivent la règle.
  const h = P.pageCeSoir({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'ce-soir/', maj: '', soirees: [gare, pony, jeudi], lieux: [], now: new Date('2026-12-09T20:30:00Z') });
  const sugg = h.slice(h.indexOf('id="sugg-source"'), h.indexOf('</div>', h.indexOf('id="sugg-source"')) + 2000);
  assert.ok(sugg.indexOf('pony-2026-12-10') > 0 && sugg.indexOf('pony-2026-12-10') < sugg.indexOf('gare-2026-12-10'), 'Pony Pony avant le billet « PARTY »');
  assert.match(site, /<div class="grille ce-soir-liste compacte">\$\{visuelEnTeteParJour\(soir\)\.map/);
  // Pages de style et de ville : deux journées ouvertes ensemble (« Jeudi 10 et vendredi 11 ») commencent aussi par une carte avec visuel.
  const techno = S({ id: 'je-dis-techno-2026-12-10', jour: '2026-12-10', debut: '2026-12-10T20:00:00.000Z' });
  const brod = AFF({ id: 'brodinski-2026-12-11', jour: '2026-12-11', debut: '2026-12-11T19:00:00.000Z' });
  const ag = P.agenda([techno, brod], { t, base: '', lang: 'fr', filtreStyle: false, afficheDabord: true, ouvrirSurAffiche: true });
  assert.doesNotMatch(ag, /class="jour jours-ouverture"/, 'panel tour 20 : plus de fusion de deux jours');
  assert.ok(ag.indexOf('brodinski-2026-12-11') < ag.indexOf('je-dis-techno-2026-12-10'), 'panel tour 23 : la 1re carte de la page a une affiche (bloc « À l\'affiche »)');
  // Ordinateur : le billet texte n'est plus un aplat 4:5 de 480 px.
  // Panel tour 20 : bandeau compact de 136 px, carte étirée à sa rangée (tests/panel20-site).
  assert.ok(regles('.grille .carte:not(.solo-large):not(.vedette)>.affiche.sans:has(>.vtypo)').some((d) => /height:136px!important/.test(d)));
});

test('panel19 4 : une affiche n\'est jamais rognée (paysage : entière, sur fond teinté)', () => {
  assert.doesNotMatch(css, /\.affiche\.paysage[^{]*img\.principale\{object-fit:cover/);
  assert.ok(regles('.carte:not(.solo-large)>.affiche.paysage.paysage img.principale').some((d) => /object-fit:contain!important/.test(d)));
  const html = P.carte(S({ affiche: VRAIE, dims: [1600, 900] }), { t, base: '', lang: 'fr' });
  assert.match(html, /class="affiche[^"]* paysage"/);
});

test('panel19 5 : pas de point orphelin « · 21h00 », plus de « Mougins 0 », liens de texte d\'au moins 32 px', () => {
  const b = ficheBillet(S({ debut: '2026-12-12T20:00:00.000Z' }), { t, lang: 'fr' });
  assert.match(b, /<span class="fb-h">21h00<\/span>/);
  assert.doesNotMatch(b, /class="fb-h">[\s ]*·/);
  assert.doesNotMatch(ficheBillet(S({ heureInconnue: true }), { t, lang: 'fr' }), /fb-h/, 'heure inconnue : rien');
  // Le script masque les villes à 0 ([hidden]) : la règle téléphone des villes repliées ne l'écrase plus.
  assert.doesNotMatch(css, /\.je-cherche \.jc-plus\{display:inline-flex!important\}/);
  assert.ok(regles('.je-cherche .jc-plus:not([hidden])').some((d) => /display:inline-flex!important/.test(d)));
  assert.match(app, /b\.hidden = !n && !b\.classList\.contains\('actif'\); \}\);/);
  const z = regles('.carte h3 a');
  assert.ok(z.some((d) => /padding-block:6px/.test(d)), 'titre de carte : 27 px + 12 px');
  assert.ok(regles('.code-promo .pied-titre a').some((d) => /padding-block:8px/.test(d)));
  for (const sel of ['.fiche-lieu h3 a', '.fiche-tete .y-note a', '.fiche-infos p a']) assert.ok(regles(sel).some((d) => /padding-block:6px/.test(d)), sel);
  assert.ok(regles('.y-liens .lien').some((d) => /min-height:32px/.test(d)));
  assert.ok(regles('.carte .actions .lien').some((d) => /padding-block:7px/.test(d)));
  // « Voir la soirée » reste masqué sur les cartes de l'agenda : la règle de taille ne change jamais son affichage.
  assert.ok(regles('.carte .actions .lien').every((d) => !/display:(?!none)/.test(d)));
});

test('panel19 6 : fiche : raccourcis « Y aller » et « Pour rentrer » près du haut, vers des ancres qui existent', () => {
  for (const l of LANGUES) assert.match(raccourcisFiche(TXT[l], l), /<p class="fiche-raccourcis"><a href="#y-aller">[\s\S]*<a class="rc-rentrer" href="#rentrer">/, l);
  const s = S({ id: 'brodinski-2026-12-11', nom: 'Brodinski', lat: 43.7, lng: 7.27 });
  const h = P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
  const entete = h.slice(h.indexOf('<header class="fiche-tete">'), h.indexOf('</header>', h.indexOf('<header class="fiche-tete">')));
  assert.match(entete, /fiche-raccourcis/, 'dans l\'en-tête de la fiche');
  assert.equal((h.match(/id="y-aller"/g) || []).length, 1);
  assert.equal((h.match(/id="rentrer"/g) || []).length, 1);
  assert.ok(h.indexOf('fiche-raccourcis') < h.indexOf('id="rentrer"') && h.indexOf('id="rentrer"') < h.indexOf('id="y-aller"'));
  assert.ok(regles('.fiche-raccourcis a').some((d) => /min-height:44px/.test(d)));
});

test('panel19 7 : /clubs-bars/ : cartes compactes sur téléphone, plus jamais d\'icône de cocktail', () => {
  const l = { nom: "Jimmy'z", slug: 'jimmy-z', type: 'club', ville: 'Monaco' };
  const c = P.carteLieu(l, { t, tr, base: '', lang: 'fr' }, 0);
  // Panel tour 24 (lot pages) : sans photo ni logo, plus d'icône sur un grand dégradé (faux visuel) : carte compacte sans bandeau.
  assert.match(c, /class="fiche-lieu lieu-sans-visuel"/, 'carte compacte');
  assert.doesNotMatch(c, /fiche-banniere|lieu-icone/, 'aucun faux visuel');
  assert.match(site, /musique: '<path d="M9 18V5l11-2v13"/, 'note de musique pour les icônes de type');
  assert.doesNotMatch(c, /M6 4h12l-6 8v7/, 'plus de verre à cocktail');
  assert.doesNotMatch(site, /\bverre: '<path d="M6 4h12l-6 8v7/);
  assert.ok(regles('.fiches>.fiche-lieu:not(.tendance):not(.fiche-tard):has(>.fiche-banniere:not(.banniere-photo))').some((d) => /grid-template-columns:72px minmax\(0,1fr\)/.test(d)));
  assert.ok(regles('.fiches>.fiche-lieu:not(.tendance):not(.fiche-tard) .fiche-desc').some((d) => /-webkit-line-clamp:2/.test(d)));
});

test('panel19 8 : recherche « wheelchair » → page Accessibilité ; « museum » → phrase honnête', () => {
  for (const [L, i] of [['fr', 0], ['en', 1], ['it', 2], ['es', 3]]) {
    const r = A.raccourcisRecherche(L);
    for (const q of ['wheelchair', 'fauteuil roulant', 'accessibilite', 'pmr', 'handicap']) assert.equal(A.raccourciSeul(q, r), 'accessibilite/', `${L} ${q}`);
    assert.ok(A.reponseRaccourci('wheelchair', L).n.length > 5, L);
    assert.ok(A.TEXTES_SUGG.culture[i].length > 20);
  }
  assert.equal(A.raccourciSeul('techno', A.raccourcisRecherche('fr')), null, 'une recherche de style reste une recherche');
  for (const q of ['museum', 'musee', 'museo', 'exposition', 'gallery']) assert.ok(A.RE_CULTURE.test(q), q);
  for (const q of ['techno', 'house nice', 'musique']) assert.ok(!A.RE_CULTURE.test(q), q);
  assert.equal(A.TEXTES_SUGG.culture.length, 6);
  assert.match(app, /RE_CULTURE\.test\(q\) && !lieux\.length && !soirees\.length \? texteSugg\('culture', L\)/);
  assert.match(app, /RE_CULTURE\.test\(etat\.q\) \? ` \$\{texteSugg\('culture', langueCourte\(\)\)\}` : ''/, 'aussi après Entrée');
});

test('panel19 9 : bandeau de langue jamais coupé au texte 200 % ; « Ailleurs en France » dans l\'ordre des dates', () => {
  const r = regles('.pl-place .propose-langue span');
  assert.ok(r.length && r.every((d) => !/text-overflow:ellipsis|white-space:nowrap/.test(d)));
  assert.ok(r.some((d) => /white-space:normal/.test(d)));
  const glow = S({ id: 'glow-2026-12-18', jour: '2026-12-18', debut: '2026-12-18T20:00:00.000Z', ville: 'Montpellier', zone: 'occitanie' });
  const xmas = S({ id: 'xmas-2026-12-12', jour: '2026-12-12', debut: '2026-12-12T20:00:00.000Z', heureInconnue: true, ville: 'Béziers', zone: 'occitanie' });
  assert.deepEqual(ordreParJours([glow, xmas], { afficheDabord: true }).map((x) => x.id), ['xmas-2026-12-12', 'glow-2026-12-18']);
  assert.match(site, /ailleurs: \[\] \/\* panel tour 21/); // panel tour 21 : plus de bloc hors zone sur les pages Côte d'Azur
});
