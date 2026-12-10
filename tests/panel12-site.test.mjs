// Panel tour 12 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, nomVignette, apresCartes, textesPartage, imagePartage, attribuerPhotosVraies, nomRetirePropre, casseTitre,
  RESERVER_GRATUIT, ENTREE_LIBRE,
} from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css');
const tr = (x) => x;
const t = TXT.fr;
const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', ...o });
const AFF = 'site/affiches/0214d976558b.jpg';

test('panel12 1 : le haut des pages à liste ne montre que les affiches de la liste (jamais d\'autres soirées pour compléter)', () => {
  P.affichesCollage(['site/affiches/autre-soiree.jpg', 'site/affiches/autre-2.jpg', 'site/affiches/autre-3.jpg']);
  assert.equal(P.collage('', 5, null, []), '', 'aucune affiche à soi : pas de pile d\'affiches');
  const une = P.collage('', 5, null, [AFF]);
  assert.match(une, /collage-1/);
  assert.doesNotMatch(une, /autre-soiree|autre-2|autre-3/);
  // Page /after/ : seules les soirées after (aucune ici) ; XMASROC (19h30) n'y est pas.
  const after = P.pageAfter({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'after/', maj: '', lieux: [], soirees: [S({ id: 'xmasroc-2026-12-12', nom: 'XMASROC', affiche: AFF, debut: '2026-12-12T18:30:00.000Z' })] });
  assert.doesNotMatch(after.slice(0, after.indexOf('</section>')), /0214d976558b|autre-soiree/);
  P.affichesCollage([]);
  assert.match(css, /\.hero \.collage\.collage-2 img/);
});

test('panel12 2 : « Réserver (gratuit) », « Entrée libre » en texte simple, une seule action par carte', () => {
  const shotgun = P.boutonBillets(S({ prix: 0, url: 'https://shotgun.live/fr/events/roller-disco' }), t);
  assert.match(shotgun, new RegExp(`class="bouton"[^>]*>${RESERVER_GRATUIT.fr.replace(/[()]/g, '\\$&')}<`));
  const eventbrite = P.boutonBillets(S({ prix: 0, url: 'https://www.eventbrite.fr/e/karl-zen-123' }), t);
  assert.match(eventbrite, /Réserver \(gratuit\)/);
  // Gratuit avec un lien qui n'est pas une billetterie : « Infos » en contour (jamais corail).
  assert.match(P.boutonBillets(S({ prix: 0, url: 'https://www.ville-frejus.fr/agenda/annees-80' }), t), /class="bouton contour bouton-infos"[^>]*>Infos</);
  // Gratuit sans rien : « Entrée libre », plus « Billets pas encore annoncés » (contradiction avec « Gratuit »).
  const libre = P.boutonBillets(S({ prix: 0 }), t);
  assert.match(libre, new RegExp(`<span class="pas-billets entree-libre">${ENTREE_LIBRE.fr}</span>`));
  assert.doesNotMatch(libre, /pas encore annoncés|bouton/);
  assert.match(P.boutonBillets(S({ prix: null }), t), /<span class="pas-billets">Billets pas encore annoncés<\/span>/);
  assert.doesNotMatch(css, /\.pas-billets\{[^}]*dashed/);
  // Cartes : Billets / Réserver (gratuit) / Infos (vers la fiche) ; « Voir la soirée » n'est plus affiché à côté.
  const c1 = P.carte(S({ prix: 15, url: 'https://shotgun.live/fr/events/x' }), { t, base: '../', lang: 'fr' });
  assert.match(c1, /<p class="actions"><a class="bouton" href="https:\/\/shotgun/);
  const c2 = P.carte(S({ prix: null }), { t, base: '../', lang: 'fr' });
  assert.match(c2, /<p class="actions"><a class="bouton contour bouton-infos" href="\.\.\/soiree\/essai-2026-12-31\/"/);
  assert.match(css, /\.carte \.actions \.lien\{display:none\}/);
  assert.doesNotMatch(css, /\.liste \.carte \.actions \.bouton-infos\{display:none\}|,\.liste \.carte \.actions \.bouton-infos\{display:none\}/);
});

test('panel12 3 : la vignette ne finit jamais par « / » (lieu retiré de la fin du nom)', () => {
  const s = { nom: "Nouvel An Saint-Sylvestre au Zelli's Club / AREV Saint-Tropez", lieu: 'AREV Saint-Tropez' };
  assert.equal(nomVignette(s), "Nouvel An Saint-Sylvestre au Zelli's Club");
  assert.doesNotMatch(nomVignette({ nom: 'Soirée Techno @ Le Club', lieu: 'Le Club' }), /[@/|-]\s*$/);
});

test('panel12 4 : sans affiche, la vraie photo du lieu (Le Dix-Huit) avant la carte texte, une seule fois', () => {
  const ben = S({ id: 'ben-carter-2026-12-12', nom: 'Ben Carter', lieu: 'Le Dix-Huit', debut: '2026-12-12T21:00:00.000Z', jour: '2026-12-12', genres: 'House', styles: ['house'] });
  const autre = S({ id: 'autre-dix-huit-2026-12-19', nom: 'Autre', lieu: 'Le Dix-Huit', debut: '2026-12-19T21:00:00.000Z', jour: '2026-12-19', genres: 'House', styles: ['house'] });
  attribuerPhotosVraies([autre, ben]);
  // Panel tour 13 (lot données) : cette photo est une photo d'équipe posée, pas la salle : refusée, elle ne revient sur aucune soirée.
  assert.doesNotMatch(P.vignette(ben, '../', t, 'fr'), /ledixhuit_nice-couv/);
  assert.doesNotMatch(P.vignette(autre, '../', t, 'fr'), /ledixhuit_nice-couv/);
  attribuerPhotosVraies([]);
});

test('panel12 5 : image de partage avec style, heure et prix quand ils sont connus', () => {
  const x = textesPartage(S({ nom: 'Nightcore', lieu: "L'Antre", genres: 'Hard Techno · Techno · Club', prix: 11, debut: '2026-12-26T20:00:00.000Z' }));
  assert.equal(x.date, '26.12.2026 · HARD TECHNO');
  assert.equal(x.infos, '21h00 · dès 11 €');
  assert.equal(textesPartage(S({ prix: 0, heureInconnue: true })).infos, 'Gratuit');
  assert.equal(textesPartage(S({ prix: null, heureInconnue: true, genres: '' })).infos, '');
  assert.match(site, /infos \? txt\(ecrire\('infos', infos\)/);
});

test('panel12 6 : ordinateur : mise compacte (cartes en grille à côté d\'une date étroite) en attente de validation, dans les deux états', () => {
  const page = () => P.gabarit({ lang: 'fr', t, titre: 'Essai · Teufy', description: 'Essai', chemin: '', base: '', corps: '<div class="liste"></div>', compte: '@teufy_official', maj: '' });
  // Désactivée par défaut (validation du directeur avant mise en ligne) : rien ne change sur la page.
  assert.match(site, /let MISE_COMPACTE_ORDI = false;/);
  assert.doesNotMatch(page(), /<html[^>]*mise-compacte/);
  P.miseCompacte(true);
  try { assert.match(page(), /<html lang="fr" dir="ltr" class="mise-compacte">/); } finally { P.miseCompacte(false); }
  assert.doesNotMatch(page(), /mise-compacte/);
  // Tout le CSS de la mise compacte est sous la classe : sans elle, aucune règle ne s'applique.
  const bloc = css.slice(css.indexOf('/* Panel tour 12 (ordinateur : une grande tuile'), css.indexOf('/* Panel tour 12 (téléphone couché'));
  const regles = bloc.replace(/\/\*[\s\S]*?\*\//g, '').match(/(?:^|[{}])\s*([^{}@]+)\{/g).map((x) => x.replace(/^[{}\s]+|\{$/g, '')).filter((x) => !/^@/.test(x));
  assert.ok(regles.length > 15);
  for (const r of regles) for (const sel of r.split(',')) assert.match(sel.trim(), /^\.mise-compacte \.liste/, sel);
  assert.match(css, /@media\(min-width:980px\)\{\n  \.mise-compacte \.liste \.jour\{display:grid;grid-template-columns:150px minmax\(0,1fr\)/);
  // Tuile de date et carte élargie : désactivées seulement en mise compacte.
  assert.match(app, /!j\.dataset\.jours && !j\.closest\('\.mise-compacte \.liste'\)\)/);
  assert.match(app, /g\.closest\('\.mise-compacte \.liste'\) \|\| g\.querySelector\('\.carte-suggestion'\)/);
  // Marge de la vignette (active dans tous les cas) : la colonne compte la vignette ET sa marge.
  assert.match(css, /@media\(max-width:759px\)\{\.liste \.carte,\.compacte \.carte\{grid-template-columns:114px minmax\(0,1fr\)\}\}/);
});

test('panel12 7 : « Ouverts ce soir » entre deux journées, jamais au milieu d\'une journée', () => {
  const cartes = Array.from({ length: 12 }, (_, i) => `<article class="carte" data-id="c${i}"></article>`);
  const html = `<div class="liste">\n<section class="jour" data-jour="a"><h2>A</h2><div class="grille">${cartes.slice(0, 3).join('')}</div></section>\n<section class="jour" data-jour="b"><h2>B</h2><div class="grille">${cartes.slice(3, 9).join('')}</div></section>\n<section class="jour" data-jour="c"><h2>C</h2><div class="grille">${cartes.slice(9).join('')}</div></section>\n</div>`;
  const r = apresCartes(html, '<div id="pcs-place"></div>', 6);
  assert.ok(r.indexOf('pcs-place') < r.indexOf('data-jour="b"') && r.indexOf('pcs-place') > r.indexOf('data-id="c2"'));
  // Première journée très longue : juste après elle.
  const long = `<div class="liste">\n<section class="jour" data-jour="a"><h2>A</h2><div class="grille">${cartes.slice(0, 9).join('')}</div></section>\n<section class="jour" data-jour="b"><h2>B</h2><div class="grille">${cartes.slice(9).join('')}</div></section>\n</div>`;
  const r2 = apresCartes(long, '<div id="pcs-place"></div>', 6);
  assert.ok(r2.indexOf('pcs-place') > r2.indexOf('data-id="c8"') && r2.indexOf('pcs-place') < r2.indexOf('data-jour="b"'));
});

test('panel12 8 : fiche : 6 suggestions au plus, en petites vignettes (srcset, 120 px sur téléphone)', () => {
  const s = S({ id: 'ben-2026-12-12', jour: '2026-12-12', debut: '2026-12-12T21:00:00.000Z' });
  const autres = Array.from({ length: 10 }, (_, i) => S({ id: `x${i}-2026-12-${i < 5 ? 12 : 13 + i}`, nom: `X${i}`, jour: i < 5 ? '2026-12-12' : `2026-12-${13 + i}`, debut: i < 5 ? '2026-12-12T22:00:00.000Z' : `2026-12-${13 + i}T22:00:00.000Z`, affiche: AFF, dims: [1080, 1350] }));
  const h = P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { email: 'contact@exemple.fr' }, chemin: `soiree/${s.id}/`, s, soirees: [s, ...autres], maj: '', lieux: [] });
  const sugg = h.slice(h.indexOf('<section class="similaires'));
  assert.ok((sugg.match(/<article class="carte/g) || []).length <= 6);
  assert.match(sugg, /sizes="\(min-width:980px\) 360px, \(min-width:760px\) 46vw, 120px"/);
});

test('panel12 9 : barre Billets dans la page sur un écran bas (640x360)', () => {
  assert.match(css, /@media\(max-height:400px\) and \(min-height:300px\) and \(max-width:759px\)\{\.barre-billets,[^}]*position:static!important/);
});

test('panel12 10 : pages retirées : villes en capitales et apostrophe rendue', () => {
  assert.equal(nomRetirePropre('Afterwork 06 nice'), 'Afterwork 06 Nice');
  assert.equal(nomRetirePropre('Nice new year s eve 2026 2027'), "Nice New Year's Eve 2026-2027");
  assert.equal(nomRetirePropre('Soirée des étudiants de cannes'), 'Soirée des étudiants de Cannes');
  assert.equal(nomRetirePropre('Ben Carter (NEON XP)'), 'Ben Carter (NEON XP)');
  assert.match(site, /lieu = lieuValide\(lieu\); nom = nomRetirePropre\(nom\);/);
});

test('panel12 11 : /partenaires/ : preuves sans tuile orpheline', () => {
  assert.match(site, /<ul class="tarifs-preuves" style="--n:\$\{preuves\.length === 4 \? 2 : Math\.min\(3, preuves\.length\)\}">/);
  assert.match(css, /\.tarifs-preuves\[style\*="--n"\]\{grid-template-columns:repeat\(var\(--n\),minmax\(0,1fr\)\)\}/);
});

test('panel12 12 : titres en capitales : casse propre à l\'affichage, sigles gardés, données inchangées', () => {
  assert.equal(casseTitre('BRODINSKI (+ Tobhi TM & Friends / Lariate Club)'), 'Brodinski (+ Tobhi TM & Friends / Lariate Club)');
  assert.equal(casseTitre('SHAÏ HULUD'), 'Shaï Hulud');
  assert.equal(casseTitre('RFM PARTY 80'), 'RFM Party 80');
  assert.equal(casseTitre('LA SPICY – 100% SHATTA'), 'La Spicy – 100% Shatta');
  assert.equal(casseTitre('SOIRÉE DE NOËL À SAINT-TROPEZ'), 'Soirée de Noël à Saint-Tropez');
  assert.equal(casseTitre("Nouvel An au ZELLI'S Club"), "Nouvel An au Zelli's Club");
  assert.equal(casseTitre('Je-Dis-Techno · DJ K-NET'), 'Je-Dis-Techno · DJ K-NET');
  const s = S({ nom: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)' });
  // Panel tour 14 : sur la carte aussi, titre court et line-up dessous (titreFiche).
  assert.match(P.carte(s, { t, base: '../', lang: 'fr' }), /<h3><a [^>]*>Brodinski<\/a><\/h3><p class="sous-titre-carte">\+ Tobhi TM &amp; Friends/);
  assert.equal(s.nom, 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)');
});

test('panel12 13 (curieux) : étape 2 du bloc organisateurs traduite partout ; « Trier » à côté du compteur sur ordinateur', () => {
  P.chargerTraductions();
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) {
    for (const x of ["On l'ajoute", 'Date, lieu et prix repris de ta billetterie, qui est citée sur la fiche.']) {
      const v = P.trad(l, x);
      assert.notEqual(v, x, `${l} : ${x}`);
      assert.doesNotMatch(v, /repris de ta billetterie/, l);
    }
  }
  assert.match(css, /@media\(min-width:760px\)\{\.menus \.filtre\[data-bloc="tri"\]\{margin-inline-start:auto\}/);
});
