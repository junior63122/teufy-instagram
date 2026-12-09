import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Panel critique simulé du 08/12/2026 (lot « neige-js ») : neige limitée à la grande image des pages d'agenda et arrêtée
// au bout de 5 s, encadré « pas de soirée ce soir », textes du script en 6 langues, proposition de langue, pastille des
// nouveautés, recherche (rubriques, pertinence), tailles de texte et décalage de mise en page.
const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
// Fonctions pures placées avant le corps du script (aucun accès à la page au chargement).
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const AIDES_LGBT = app.slice(app.indexOf('const RE_LGBT ='), app.indexOf('// (fin des aides de recherche LGBTQ+)'));
const F = new Function(`${tete}; return { saisonDu, MOTIFS_SAISON, pageAgenda, distanceTexte, DUREE_DECOR, etatFlocon, creerFlocons, langueCourte, motVille, TEXTES_PAS_CE_SOIR, htmlPasCeSoir, langueProposee, TEXTES_LANGUE, depuisVisite, raccourcisRecherche, raccourciSeul, estAccueil };`)();
const echap = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

test('neige : saison de Noël en décembre, aperçu ?saison=, rien hors saison', () => {
  assert.equal(F.saisonDu('12-08', null), 'noel');
  assert.equal(F.saisonDu('12-29', null), 'nouvel-an');
  assert.equal(F.saisonDu('07-10', null), 'ete');
  assert.equal(F.saisonDu('04-10', null), null);
  assert.equal(F.saisonDu('04-10', 'noel'), 'noel');
  assert.ok(F.MOTIFS_SAISON.noel[2] >= 100, 'beaucoup de flocons (demande du directeur)');
});

test('neige : seulement sur les pages d\'agenda (accueil, villes, styles, Ce soir), jamais sur une fiche ni une page d\'info', () => {
  const doc = (ids) => ({ getElementById: (i) => (ids.includes(i) ? {} : null) });
  assert.equal(F.pageAgenda(doc(['agenda'])), true);
  assert.equal(F.pageAgenda(doc(['lieux-ouverts'])), true);
  assert.equal(F.pageAgenda(doc([])), false);
  assert.match(app, /if \(saison && MOTIFS_SAISON\[saison\] && heroDecor && pageAgenda\(document\) && pageDecor\(document\)\) decorSaison\(/);
  // Plus aucun calque plein écran ni animation sans fin.
  assert.doesNotMatch(app, /decor-saison/);
  assert.doesNotMatch(css, /\.decor-saison|body::(after|before)\{content:"";position:fixed|@keyframes (neige|flocon|tombe)\b/);
  assert.match(css, /\.decor-hero\{position:absolute;inset:0;[^}]*z-index:-1;pointer-events:none\}/);
});

test('neige : tous les flocons sont posés avant 5 s (WCAG 2.2.2) et restent dans la grande image', () => {
  assert.ok(F.DUREE_DECOR <= 5);
  let graine = 7; const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  for (const [W, H] of [[390, 500], [1440, 445]]) {
    const fl = F.creerFlocons(200, W, H, alea);
    for (const f of fl) {
      assert.ok(f.delai + f.chute <= F.DUREE_DECOR + 1e-9, 'fini à temps');
      const fin = F.etatFlocon(f, F.DUREE_DECOR);
      assert.equal(fin.pose, true);
      assert.ok(fin.y <= H && fin.y >= H - 16, 'posé en bas de l\'image');
      for (let t = 0; t <= F.DUREE_DECOR; t += 0.25) assert.ok(F.etatFlocon(f, t).y <= H, 'ne sort jamais par le bas');
    }
  }
  // La boucle d'animation s'arrête après la chute.
  assert.match(app, /if \(t < DUREE_DECOR \+ 0\.2\) requestAnimationFrame\(pas\)/);
});

test('neige : effacée devant et autour de chaque texte (jamais entre les lignes)', () => {
  const r = [{ l: 10, r: 200, t: 100, b: 180 }];
  assert.equal(F.distanceTexte(50, 140, r), 0, 'entre deux lignes d\'un même bloc : dedans');
  assert.equal(F.distanceTexte(210, 140, r), 10);
  assert.match(app, /alpha = f\.a \* Math\.min\(1, distanceTexte\(e\.x, e\.y, rects\) \/ MARGE_DECOR\)/); // panel tour 11 : marge 28 px + rectangle commun des textes
  assert.match(app, /querySelectorAll\('h1,h2,h3,p,li,a,button,label,\.recherche,\.etiquette,\.collage img/);
});

test('« pas de soirée ce soir » : accueil seulement (pas les pages de style ni la recherche), avec lieux ouverts et prochaine soirée', () => {
  const lieu = (href) => ({ querySelector: () => ({ href }), location: { href } });
  assert.equal(F.estAccueil(lieu('https://teufyparty.com/')), true);
  assert.equal(F.estAccueil(lieu('https://teufyparty.com/en/')), true);
  assert.equal(F.estAccueil(lieu('https://teufyparty.com/soirees-techno/')), false);
  assert.equal(F.estAccueil(lieu('https://teufyparty.com/it/ce-week-end/')), false);
  assert.match(app, /const avecBloc = l && estAccueil\(document\) && cartes\.length/);
  assert.match(app, /\.pcs-accueil'\)\.forEach\(\(p\) => \{ p\.hidden = !!\(etat\.q \|\| filtresActifs\(\)\); \}\)/);
  for (const L of ['fr', 'en', 'it', 'es', 'zh', 'ar']) {
    const h = F.htmlPasCeSoir(L, { ouverts: 34, lienLieux: '#lieux-ouverts', prochaine: { nom: 'A <b>', url: '/x/', quand: 'Mercredi' } }, echap);
    assert.match(h, /34/); assert.match(h, /href="#lieux-ouverts"/); assert.match(h, /A &lt;b&gt;/);
    if (L !== 'en') assert.doesNotMatch(h, /Nothing listed|tonight/);
  }
  // Sans compte disponible (accueil) : pas de chiffre inventé.
  assert.doesNotMatch(F.htmlPasCeSoir('fr', { lienLieux: 'ce-soir/#lieux-ouverts' }, echap), /\d/);
});

test('textes du script traduits en it, es, zh, ar (plus de « open », « places », « closed tonight »)', () => {
  assert.equal(F.motVille('ouverts', 3, 'it'), '3 aperti');
  assert.equal(F.motVille('ouverts', 1, 'es'), '1 abierto');
  assert.equal(F.motVille('ouverts', 6, 'zh'), '6家营业中');
  assert.equal(F.motVille('fermes', 0, 'ar'), 'مغلقة الليلة');
  assert.equal(F.motVille('adresses', 2, 'fr'), '2 adresses');
  for (const L of ['it', 'es', 'zh', 'ar']) for (const k of ['ouverts', 'fermes', 'adresses']) assert.doesNotMatch(F.motVille(k, 2, L), /open|places|closed/);
  assert.doesNotMatch(app, /'closed tonight'\)|: 'open'\}/);
});

test('proposition de langue : navigateur en/it/es/zh/ar sur une page française, jamais pour un visiteur français', () => {
  assert.equal(F.langueProposee('fr', ['en-US', 'en']), 'en');
  assert.equal(F.langueProposee('fr', ['zh-CN']), 'zh');
  assert.equal(F.langueProposee('fr', ['ar']), 'ar');
  assert.equal(F.langueProposee('fr', ['fr-FR', 'en']), null);
  assert.equal(F.langueProposee('fr', ['en-GB', 'fr']), 'en');
  assert.equal(F.langueProposee('en', ['en-US']), null, 'déjà dans sa langue');
  assert.equal(F.langueProposee('fr', ['de-DE']), 'en'); // panel tour 10 : langue absente du site : anglais proposé
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.equal(F.TEXTES_LANGUE[l].length, 3);
  assert.match(app, /localStorage\.getItem\('teufy-langue-refus'\)/);
  assert.match(app, /link\[rel="alternate"\]\[hreflang="\$\{l\}"\]/);
});

test('pastille des actus : rien à la toute première visite, puis seulement les nouveautés depuis la visite précédente', () => {
  const stock = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  const ls = stock();
  let ss = stock();
  assert.equal(F.depuisVisite(ls, ss, 1000), 1000, 'première visite : on compte à partir de maintenant (0 nouveauté)');
  assert.equal(F.depuisVisite(ls, ss, 1500), 1000, 'même visite : même point de départ');
  ss = stock(); // nouvelle visite, plus tard
  assert.equal(F.depuisVisite(ls, ss, 9000), 1500);
  assert.equal(F.depuisVisite(null, null, 5), 5, 'stockage refusé : aucune pastille');
  assert.doesNotMatch(app, /Date\.now\(\) - 3 \* 864e5/);
});

test('recherche : une rubrique tapée est proposée en premier et Entrée y mène', () => {
  const R = F.raccourcisRecherche('fr');
  const premier = (q) => R.find(([re]) => re.test(q))?.[2];
  assert.equal(premier('festival'), 'festivals/');
  assert.equal(premier('restaurant'), 'restaurants/');
  assert.equal(premier('manger'), 'manger-tard/');
  assert.equal(premier('club'), 'clubs-bars/');
  for (const [q, u] of [['restaurant', 'restaurants/'], ['restaurants', 'restaurants/'], ['festival', 'festivals/'], ['les festivals', 'festivals/'], ['manger', 'manger-tard/'], ['club', 'clubs-bars/'], ['les clubs', 'clubs-bars/'], ['bars', 'clubs-bars/'], ['discotheque', 'clubs-bars/'], ['ristorante', 'restaurants/']]) assert.equal(F.raccourciSeul(q, R), u, q);
  for (const q of ['techno club', 'festival jazz', 'barcelona', 'afterwork', 'jazz', '']) assert.equal(F.raccourciSeul(q, R), null, q);
  assert.equal(F.raccourcisRecherche('it').find(([re]) => re.test('festival'))[1], 'Festival');
  assert.match(app, /if \(allerRubrique\(c\.value\)\) return;/); assert.match(app, /raccourciSeul\(q, RACCOURCIS\)/); // panel tour 31 : une seule fonction pour Entrée
});

test('recherche : « jazz » ne renvoie plus une soirée qui ne l\'affiche nulle part (mot-clé caché)', () => {
  const debut = app.indexOf('  const proche = '), fin = app.indexOf('  // Peu de soirées ce soir');
  const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const carte = (q, visible) => ({ dataset: { q }, querySelector: () => ({ textContent: visible }) });
  const kevin = carte('kevin saura group le dix-huit nice jazz groove concert jazz fusion', 'Kevin Saura Group en concert Concert jazz fusion au Dix-Huit à Nice.');
  const roller = carte('roller disco frigo 16 nice acid tech house disco funk acid jazz hip-hop roller', 'Acid · Tech House · Disco House Roller Disco - Gratuit @ Frigo 16 Patins, boules à facettes et son disco.');
  const etat = { q: 'jazz' };
  const { texteOk } = new Function('norm', 'cartes', 'finies', 'etat', `${AIDES_LGBT}\n${app.slice(debut, fin)};return { texteOk };`)(norm, [kevin, roller], new Set(), etat);
  assert.equal(texteOk(kevin), true);
  assert.equal(texteOk(roller), false);
  // Sans carte qui l'affiche, le mot-clé caché suffit encore (on ne perd pas de résultat).
  const seul = new Function('norm', 'cartes', 'finies', 'etat', `${AIDES_LGBT}\n${app.slice(debut, fin)};return { texteOk };`)(norm, [roller], new Set(), { q: 'jazz' }).texteOk;
  assert.equal(seul(roller), true);
  assert.match(app, /&& texteOk\(c\)\n/);
});

test('accessibilité : aucun texte sous 12 px, contour de focus du champ de recherche, suggestions non coupées', () => {
  assert.doesNotMatch(css, /font-size:(1[01]|[0-9])(\.\d+)?px|font:\d+ (1[01]|[0-9])(\.\d+)?px/);
  assert.match(css, /\.recherche:has\(input:focus-visible\)\{outline:3px solid var\(--corail\)/);
  assert.match(css, /\.hero:has\(\.sugg:not\(\[hidden\]\)\),\.hero-texte:has\(\.sugg:not\(\[hidden\]\)\)\{overflow:visible\}/);
});

test('Ce soir sur ordinateur : le bandeau de saison ne change plus de taille quand le script démarre (décalage 0,23)', () => {
  const base = css.match(/\.bandeau-saison\{[^}]*\}/)[0];
  assert.match(base, /padding:7px 16px/); assert.match(base, /font-size:(13px|0\.8125rem)/); // 08/12/2026 (panel tour 2) : tailles en rem (13 px)
  for (const m of css.matchAll(/html\[data-saison=[a-z-]+\][^{]*\.bandeau-saison[^{]*\{([^}]*)\}/g)) assert.doesNotMatch(m[1], /font-size|padding|line-height/, m[0]);
});
