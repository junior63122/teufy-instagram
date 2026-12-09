// Panel tour 30 (09/12/2026), lot « pages » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, villeLangue } from '../src/site.mjs';
import { cssCritique, decouperCss, cleRegle } from '../src/css-critique.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const noeuds = decouperCss(css).filter((n) => n.type === 'regle');
const critique = JSON.parse(lireF('site/css-critique.json')).groupes;
const ctx = (lang = 'fr') => ({ lang, t: TXT[lang], tr: (x) => P.trad(lang, x), base: '../', compte: '@teufy_official', T: {}, maj: '' });
// Spécificité simplifiée (id, classes / attributs / pseudo-classes, balises) : suffit pour les sélecteurs comparés ici.
const spec = (sel) => { const s = sel.replace(/:not\(([^)]*)\)/g, ' $1'); return [(s.match(/#/g) || []).length, (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length, (s.match(/(^|[\s>+~])[a-z]+/g) || []).length]; };
const plusFort = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };

test('panel30 1 : infos pratiques dans l\'en-tête d\'un lieu = une colonne sur téléphone (régression du tour 29, texte coupé à droite)', () => {
  const deux = noeuds.find((n) => n.ctx.join() === '@media(max-width:759px)' && n.sel === '.fiche dl' && /grid-template-columns:1fr 1fr/.test(n.texte));
  assert.ok(deux, 'la règle des fiches soirée (deux colonnes) existe toujours');
  const une = noeuds.filter((n) => !n.ctx.length && n.sel === '.lieu-infos-tete .lieu-infos' && /grid-template-columns:minmax\(0,1fr\)/.test(n.texte));
  assert.equal(une.length, 1, 'règle une colonne, valable à toutes les largeurs');
  assert.ok(plusFort(spec(une[0].sel), spec(deux.sel)), 'elle l\'emporte sur « .fiche dl » (téléphone)');
  // Chaque info reprend sa place (pas de case étirée sur deux colonnes) et un mot long passe à la ligne au lieu de déborder.
  assert.ok(noeuds.some((n) => !n.ctx.length && n.sel === '.lieu-infos-tete .lieu-infos div' && /grid-column:auto/.test(n.texte)));
  assert.ok(noeuds.some((n) => !n.ctx.length && n.sel === '.lieu-infos-tete .lieu-infos dd' && /overflow-wrap:break-word/.test(n.texte)));
  // Présente dès le premier affichage des pages de lieu (feuille critique).
  const crit = cssCritique(css, critique.lieux);
  assert.match(crit, /\.lieu-infos-tete \.lieu-infos\{grid-template-columns:minmax\(0,1fr\)\}/);
  // Et la règle deux colonnes n'est pas dans la feuille critique des pages de lieu (pas de saut à l'arrivée de la feuille complète).
  assert.doesNotMatch(crit, /\.fiche dl\{grid-template-columns:1fr 1fr/);
});

test('panel30 2 : titres des en-têtes visibles tout de suite (plus de fondu sur /partenaires/, /actus/, /bde/)', () => {
  // Aucune règle n'anime le texte de l'en-tête (étiquette, h1, phrase).
  const anim = noeuds.filter((n) => /\.hero-texte(>|\s|$|,)|\.hero h1|\.hero\.court h1/.test(n.sel) && /animation(-name)?:(?!none)/.test(n.texte) && !/html\[data-saison/.test(n.sel));
  assert.deepEqual(anim.map((n) => n.sel), []);
  for (const g of Object.keys(critique)) assert.doesNotMatch(cssCritique(css, critique[g]), /\.hero-texte>\*\{animation/, g);
  // /actus/ sur ordinateur : en-tête plus court pour que la première actu soit au premier écran, dès la feuille critique.
  const crit = cssCritique(css, critique.autres);
  assert.match(crit, /@media\(min-width:980px\)\{[^@]*\.hero\.court:has\(\+\.bloc-large>\.actus\)\{padding-top:28px;padding-bottom:20px\}/);
  assert.match(crit, /\.hero\.court:has\(\+\.bloc-large>\.actus\) \.collage\{height:250px\}/);
  assert.match(crit, /\.hero\.court\+\.bloc-large:has\(>\.actus\)\{margin-top:24px\}/);
  // La page Actus a bien cette structure (en-tête puis section qui contient directement la liste .actus).
  assert.match(lireF('src/site.mjs'), /heroCourt\(\{ partage: t\.partager, base, photo: null, images: actus\.filter[^\n]*\n<section class="bloc-large reveal"><h2 class="vh">\$\{esc\(t\.actus\)\}<\/h2>\$\{actus\.length \? `<div class="actus">/);
});

test('panel30 3 : /partenaires/ : le formulaire « soirée » avant celui de l\'avantage', () => {
  for (const lang of ['fr', 'en', 'ar']) {
    const h = P.pagePartenaire({ ...ctx(lang), chemin: 'partenaires/', T: { email: 'x@y.z' }, partenaires: [] });
    const iSoiree = h.indexOf('id="contact"'), iAvantage = h.indexOf('id="avantage"');
    assert.ok(iSoiree > 0 && iAvantage > 0, lang);
    assert.ok(iSoiree < iAvantage, `${lang} : soirée d'abord`);
    assert.ok(h.indexOf('class="form-contact"') < h.indexOf('form-avantage'), lang);
  }
});

test('panel30 3b : carte « Lieu de la soirée » vers l\'itinéraire : épingle, jamais l\'icône Instagram', () => {
  const IG = /<rect x="3" y="3" width="18" height="18" rx="5"/;
  const s = { id: 'char-bell-2026-12-11', nom: 'Char Bell', lieu: 'Casino de Beaulieu', ville: 'Beaulieu-sur-Mer' };
  const sansIg = P.carteOrga(s, { t: TXT.fr, tr: (x) => x, lang: 'fr', L: null, lieu: 'Casino de Beaulieu, Beaulieu-sur-Mer' });
  assert.match(sansIg, /google\.com\/maps/);
  assert.match(sansIg, /class="orga-ico orga-ico-carte"/);
  assert.doesNotMatch(sansIg, IG);
  assert.match(sansIg, /Itinéraire →/);
  // Lieu avec compte Instagram vérifié : la carte mène à Instagram, l'icône Instagram reste.
  const avecIg = P.carteOrga(s, { t: TXT.fr, tr: (x) => x, lang: 'fr', L: { nom: 'Casino de Beaulieu', instagram: 'casinobeaulieu' } });
  assert.match(avecIg, IG);
  assert.doesNotMatch(avecIg, /orga-ico-carte/);
  assert.match(css, /\.orga-ico\.orga-ico-carte\{background:var\(--corail\);color:var\(--nuit\)\}/);
});

test('panel30 4 : /avantages/ : jamais les affiches d\'autres soirées en tête de page', () => {
  P.affichesCollage(['site/affiches/sans-rapport-a.jpg', 'site/affiches/sans-rapport-b.jpg', 'site/affiches/sans-rapport-c.jpg']);
  try {
    const autre = { id: 'autre-2026-12-12', nom: 'Autre soirée', debut: '2026-12-12T22:00:00+01:00', ville: 'Nice', lieu: 'Ailleurs', affiche: 'site/affiches/sans-rapport-d.jpg', styles: [], billets: [], offres: [] };
    for (const lang of ['fr', 'ar']) {
      const h = P.pageAvantages({ ...ctx(lang), chemin: 'avantages/', T: { avantages: [] }, now: new Date('2026-12-09T12:00:00Z'), lieux: [], soirees: [autre] });
      const hero = h.slice(h.indexOf('<section class="hero'), h.indexOf('</section>', h.indexOf('<section class="hero')));
      assert.doesNotMatch(hero, /sans-rapport/, `${lang} : aucune affiche sans rapport`);
      assert.doesNotMatch(hero, /class="collage/, `${lang} : pas de collage pour remplir`);
    }
  } finally { P.affichesCollage([]); }
});

test('panel30 5 : arabe et chinois : la ville sous l\'affiche dans la langue de la page quand le site a sa traduction', () => {
  assert.equal(villeLangue('Nice', TXT.ar, 'ar'), 'نيس');
  assert.equal(villeLangue('Toulon', TXT.ar, 'ar'), 'تولون');
  assert.equal(villeLangue('Antibes', TXT.ar, 'ar'), 'أنتيب');
  assert.equal(villeLangue('Saint-Tropez', TXT.zh, 'zh'), '圣特罗佩');
  assert.equal(villeLangue('Monaco', TXT.zh, 'zh'), '摩纳哥');
  // Pas de traduction dans les données : nom d'origine, jamais une traduction devinée.
  assert.equal(villeLangue('Grimaud', TXT.ar, 'ar'), 'Grimaud');
  assert.equal(villeLangue('Beaulieu-sur-Mer', TXT.ar, 'ar'), 'بوليو سور مير'); // panel tour 31 : table des villes de la zone (VILLES_LOCALES)
  // Autres langues : inchangé.
  assert.equal(villeLangue('Nice', TXT.fr, 'fr'), 'Nice');
  assert.equal(villeLangue('Nice', TXT.it, 'it'), 'Nice');
  const s = { id: 'test-2026-12-11', nom: 'Test', debut: '2026-12-11T23:00:00+01:00', jour: '2026-12-11', ville: 'Nice', filtreVille: 'nice', lieu: 'L\'Antre', styles: [], billets: [], offres: [], genres: 'Techno' };
  assert.match(P.carte(s, { t: TXT.ar, base: '', lang: 'ar' }), /<span class="ville-tag">نيس<\/span>/);
  assert.match(P.carte(s, { t: TXT.zh, base: '', lang: 'zh' }), /<span class="ville-tag">尼斯<\/span>/);
  assert.match(P.carte(s, { t: TXT.fr, base: '', lang: 'fr' }), /<span class="ville-tag">Nice<\/span>/);
  // Le filtre par ville (data-ville, data-commune) garde la clé latine.
  assert.match(P.carte(s, { t: TXT.ar, base: '', lang: 'ar' }), /data-ville="nice" data-commune="nice"/);
});

test('panel30 : feuille critique sans clé inconnue ajoutée par ce lot', () => {
  const cles = new Set(noeuds.map(cleRegle));
  for (const k of [...critique.autres, ...critique.lieux, ...critique.fiche].filter((x) => /actus\)|lieu-infos-tete \.lieu-infos( dd)?$|orga-ico-carte/.test(x))) assert.ok(cles.has(k), k);
});

test('panel30 5b : arabe et chinois : la ligne « lieu, ville » de la carte écrit la ville dans la langue de la page', () => {
  const s = { id: 'test-2026-12-11', nom: 'Test', debut: '2026-12-11T23:00:00+01:00', jour: '2026-12-11', ville: 'Nice', filtreVille: 'nice', lieu: 'Stockfish', styles: [], billets: [], offres: [], genres: 'Techno' };
  assert.match(P.carte(s, { t: TXT.ar, base: '', lang: 'ar' }), /<span class="ou"><bdi>Stockfish<\/bdi>، نيس<\/span>/);
  assert.match(P.carte(s, { t: TXT.zh, base: '', lang: 'zh' }), /<span class="ou"><bdi>Stockfish<\/bdi>，尼斯<\/span>/);
  assert.match(P.carte(s, { t: TXT.fr, base: '', lang: 'fr' }), /<span class="ou">Stockfish, Nice<\/span>/);
  // Ville déjà dans le nom du lieu : pas de répétition ; ville sans traduction : nom d'origine.
  assert.match(P.carte({ ...s, lieu: 'Gare Maritime de Nice' }, { t: TXT.ar, base: '', lang: 'ar' }), /<span class="ou"><bdi>Gare Maritime de Nice<\/bdi><\/span>/);
  assert.match(P.carte({ ...s, ville: 'Beaulieu-sur-Mer', lieu: 'Casino' }, { t: TXT.ar, base: '', lang: 'ar' }), /<span class="ou"><bdi>Casino<\/bdi>، بوليو سور مير<\/span>/);
});

test('panel30 5c : « Prochaines soirées » sous les affiches de l\'accueil : ville en arabe et en chinois', () => {
  const S = (o) => ({ nom: 'Essai', ville: 'Nice', lieu: 'Stockfish', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', billets: [], ...o });
  const l = [S({ id: 'a-2026-12-10', nom: 'Soirée A', debut: '2026-12-10T19:00:00.000Z', jour: '2026-12-10', affiche: 'site/affiches/4dfe2612ef89.jpg' }),
    S({ id: 'b-2026-12-11', nom: 'Soirée B', lieu: 'Boka Club', debut: '2026-12-11T19:00:00.000Z', jour: '2026-12-11', affiche: 'site/affiches/fecf45aea512.jpg', ville: 'Toulon', filtreVille: 'var' }),
    S({ id: 'c-2026-12-11', nom: 'Soirée C', debut: '2026-12-11T22:00:00.000Z', jour: '2026-12-11', affiche: 'site/affiches/4945b81abdeb.jpg', lieu: "Jimmy'z", ville: 'Monaco', filtreVille: 'monaco' })];
  const now = new Date('2026-12-09T20:00:00Z');
  const ar = P.blocProchainesHero(l, { t: TXT.ar, tr: (x) => x, base: '', lang: 'ar', now });
  assert.match(ar, /<span class="hp-ville"><bdi>نيس<\/bdi><\/span>/);
  assert.match(ar, /<span class="hp-ville"><bdi>تولون<\/bdi><\/span>/);
  assert.doesNotMatch(ar, /<bdi>(Nice|Toulon)<\/bdi>/);
  assert.match(P.blocProchainesHero(l, { t: TXT.zh, tr: (x) => x, base: '', lang: 'zh', now }), /<bdi>尼斯<\/bdi>/);
  assert.match(P.blocProchainesHero(l, { t: TXT.fr, tr: (x) => x, base: '', lang: 'fr', now }), /<span class="hp-ville"><bdi>Nice<\/bdi><\/span>/);
});
