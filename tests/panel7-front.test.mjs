// 08/12/2026 : panel critique simulé, tour 7 (lot « front ») : recherche (filtres d'une recherche précédente restés actifs,
// « Rien d'exact » hors écran, « result(s) », « 1 left », « lgbt » sans raison), carte texte (« DRUM & BASS » coupé), contraste
// des liens de /presse/ et /contact/, barre Billets en très petite hauteur, cibles de 24 px. Aucun appel réseau, aucune IA.
// Vérifié aussi dans un navigateur (Playwright, site local) : « techno toulon » puis « brodinski » = 1 résultat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const AIDES_LGBT = app.slice(app.indexOf('const RE_LGBT ='), app.indexOf('// (fin des aides de recherche LGBTQ+)'));
const F = new Function(`${tete}; return { accordResultats, texteVoirPlus, texteSansFiltres, motTrouveCache, styleDeborde };`)();
const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const { contient, trouveTexte } = new Function('norm', `${AIDES_LGBT}\n${app.slice(app.indexOf('  const proche = '), app.indexOf('  // Pertinence (08/12'))};return { contient, trouveTexte };`)(norm);
const LANGUES = ['fr', 'en', 'it', 'es', 'zh', 'ar'];

test('panel7 : « résultat(s) » accordé au nombre, dans les 6 langues', () => {
  assert.equal(F.accordResultats('{n} résultat(s) pour « {q} »'.replace('{n}', 1), 1), '1 résultat pour « {q} »');
  assert.equal(F.accordResultats('5 résultat(s) pour « x »', 5), '5 résultats pour « x »');
  assert.equal(F.accordResultats('1 result(s) for “x”', 1), '1 result for “x”');
  assert.equal(F.accordResultats('5 result(s) for “lgbt”', 5), '5 results for “lgbt”');
  assert.equal(F.accordResultats('1 risultato/i per «x»', 1), '1 risultato per «x»');
  assert.equal(F.accordResultats('3 risultato/i per «x»', 3), '3 risultati per «x»');
  assert.equal(F.accordResultats('1 resultado(s) para «x»', 1), '1 resultado para «x»');
  assert.equal(F.accordResultats('4 resultado(s) para «x»', 4), '4 resultados para «x»');
  assert.equal(F.accordResultats('4 نتيجة لـ «x»', 4), '4 نتائج لـ «x»');
  for (const n of [1, 2, 7]) assert.doesNotMatch(F.accordResultats(`${n} result(s) / résultat(s) / risultato/i`, n), /\(s\)|\/i/);
  assert.match(app, /accordResultats\(\(T\.resultats/);
});

test('panel7 : bouton « voir plus » sans ambiguïté (plus de « 1 left » ni « quedan 1 »), singulier et pluriel', () => {
  assert.equal(F.texteVoirPlus('en', 1), 'Show 1 more party');
  assert.equal(F.texteVoirPlus('en', 12), 'Show 12 more parties');
  assert.equal(F.texteVoirPlus('fr', 1), 'Voir 1 soirée de plus');
  assert.equal(F.texteVoirPlus('fr', 20), 'Voir 20 soirées de plus');
  assert.equal(F.texteVoirPlus('es', 1), 'Ver 1 fiesta más');
  assert.equal(F.texteVoirPlus('it', 3), 'Mostra altre 3 serate');
  assert.equal(F.texteVoirPlus('ar', 2), 'عرض حفلتين أخريين');
  assert.equal(F.texteVoirPlus('ar', 5), 'عرض 5 حفلات أخرى');
  assert.equal(F.texteVoirPlus('ar', 47), 'عرض 47 حفلة أخرى');
  for (const l of LANGUES) for (const n of [1, 2, 5, 30]) {
    const t = F.texteVoirPlus(l, n);
    assert.doesNotMatch(t, /left|quedan|restant|rimast|متبقية|\{n\}/, `${l} ${n}`);
    if (!(l === 'ar' && n <= 2)) assert.ok(t.includes(String(n)), `${l} ${n}`);
  }
  assert.match(app, /b\.textContent = texteVoirPlus\(langueCourte\(\), reste\)/);
});

test('panel7 : « lgbt » ne trouve plus « club toulon » par les lettres collées ; les vraies fautes restent trouvées', () => {
  assert.equal(contient('kompa raboday boka club toulon afro', 'lgbt'), false);
  assert.equal(trouveTexte(norm("les copains d'abord high club to dance with friends"), 'lgbt'), false);
  assert.ok(trouveTexte(norm('Le Dix-Huit'), norm('Le Dix-uit')));
  assert.ok(trouveTexte(norm("Wado X L'Antre 2"), norm("Wado X L'Ante")));
  assert.ok(trouveTexte(norm('DÏDJØK'), norm('DDJØK')));
});

test('panel7 : un lieu trouvé par un mot caché dit pourquoi (LGBTQ+), sinon rien de plus', () => {
  assert.equal(F.motTrouveCache(['lgbt'], 'le swing bar nice', 'le swing nice gay lgbt lgbtq queer'), 'LGBTQ+');
  assert.equal(F.motTrouveCache(['gay'], 'le glam club nice', 'le glam nice gay lgbt'), 'LGBTQ+');
  assert.equal(F.motTrouveCache(['swing'], 'le swing bar nice', 'le swing nice gay'), '');
  assert.equal(F.motTrouveCache(['nice'], 'le swing bar · nice', 'le swing nice'), '');
  assert.match(app, /motTrouveCache\(mots, norm\(`\$\{x\.n\} \$\{x\.d\}`\), x\.q\)/);
});

test('panel7 : les filtres posés par une recherche tapée ne sont pas gardés ; 0 résultat avec filtres = relance sans eux', () => {
  // garderFiltres garde l'état d'avant la recherche (avantAuto) quand la recherche a été traduite en filtres
  assert.match(app, /const garderFiltres = \(\) => \{ const f = avantAuto\.fait \? avantAuto : etat;/);
  assert.ok(app.indexOf('const avantAuto = { fait: false }') < app.indexOf('const garderFiltres'), 'avantAuto déclaré avant usage');
  assert.equal((app.match(/const avantAuto = /g) || []).length, 1);
  // relance sans filtres dans les deux cas : rien de reconnu (« brodinski ») ou rien trouvé même en élargissant
  assert.match(app, /if \(!lu\.length\) \{ sansFiltres\(\); return; \}/);
  assert.match(app, /if \(!choisi\) \{ restaurer\(\); sansFiltres\(\); return; \}/);
  assert.match(app, /function sansFiltres\(\) \{[\s\S]*?if \(!etat\.q \|\| !poses \|\| compte\(\) > 0\) return;[\s\S]*?sauverAvant\(\);[\s\S]*?if \(!compte\(\)\) \{ restaurer\(\); return; \}/);
  assert.match(app, /moment: avantAuto\.moment/); // le moment revient aussi
  assert.equal(F.texteSansFiltres('fr', ['Var', 'Techno']), 'Trouvé sans tes filtres (Var, Techno) :');
  assert.equal(F.texteSansFiltres('en', ['Var']), 'Found without your filters (Var):');
  assert.equal(F.texteSansFiltres('zh', ['Var', 'Techno']), '去掉筛选条件后找到 (Var、Techno)：');
  for (const l of LANGUES) assert.ok(F.texteSansFiltres(l, []).length > 5, l);
});

test('panel7 : Entrée défile jusqu\'au message de la recherche une fois la liste mise à jour', () => {
  assert.match(app, /function allerResultats\(\) \{\s*if \(minuteur\) lancerRecherche\(\);\s*requestAnimationFrame/);
  // Panel tour 24 : le premier de ces blocs dans l'ordre de la page (« Compris », piste, message, liste ; lieux en tête quand ils y sont).
  assert.match(app, /\['#reponse-res', '#autres-res\.en-tete', '\.compris', '#rac-res', '#aucune', '\.liste'\]/);
  assert.match(app, /else if \(vue === 'liste'\) allerResultats\(\);/);
  assert.doesNotMatch(app, /document\.querySelector\('\.liste'\)\?\.scrollIntoView\(\{ behavior: reduit \? 'auto' : 'smooth' \}\);\n/);
  assert.match(css, /#rac-res,\.compris,#aucune,\.liste\{scroll-margin-top:calc\(var\(--barre\) \+ 12px\)\}/);
});

test('panel7 : le style de la carte texte est réduit jusqu\'à tenir entier (plus de « DRUM &… »)', () => {
  assert.equal(F.styleDeborde({ lignes: 3, basTexte: 100, basBoite: 100, taille: 30 }), true); // 3 lignes pour 2
  assert.equal(F.styleDeborde({ lignes: 2, basTexte: 144, basBoite: 113, taille: 70 }), true); // fiche Mungo's Hi Fi : 31 px coupés
  assert.equal(F.styleDeborde({ lignes: 1, basTexte: 103, basBoite: 100, taille: 26 }), false); // jeu normal des capitales
  assert.match(app, /function ajusterStyles\(\)/);
  assert.match(app, /majCompris\(\);\n    ajusterStyles\(\);/);
  assert.match(app, /paginer\(\); animerCartes\(\); ajusterStyles\(\);/);
});

test('panel7 : CSS (contraste des liens de /presse/, barre Billets basse, cibles de 24 px)', () => {
  assert.match(css, /\.article p \.lien,\.article li \.lien\{opacity:1\}/);
  const bas = css.slice(css.indexOf('@media(max-width:759px) and (max-height:480px){'));
  assert.ok(bas.length > 50);
  assert.match(bas, /\.barre-billets small\{display:none\}/);
  assert.match(bas, /\.barre-billets \.bouton\{[^}]*min-height:32px/);
  assert.match(css, /\.carte h3 a,\.actions a\.lien,\.y-liens a\.lien\{padding-block:2px\}/);
  assert.match(css, /\.y-note a\{padding-block:4px\}/);
});
