// Panel tour 11 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, ordreDuJour, trv, traductionValable, mutualiserSvg, apresCartes, titrePage, titreRetiree, nomVignette,
  ligneAcces, ACCES_DEMANDE, PRESSE_KIT, kitPresse, avantJours,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css'), langues = lireF('src/site-langues.mjs');
const tr = (x) => x;
const ETRANGERES = LANGUES.filter((l) => l !== 'fr');
const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', ...o });
const fiche = (s, { lang = 'fr', lieux = [], T = { email: 'contact@exemple.fr' }, soirees = [s] } = {}) => { const h = P.pageSoiree({ lang, t: TXT[lang], tr, base: '../../', compte: '@teufy_official', T, chemin: `soiree/${s.id}/`, s, soirees, maj: '', lieux }); return h.slice(h.indexOf('<main'), h.indexOf('</main>')); };
const ids = (html) => [...html.matchAll(/<article class="carte[^"]*"[^>]*data-id="([^"]+)"/g)].map((m) => m[1]);

test('panel11 1 : /manger-tard/ traduit dans les 5 langues (le nombre d\'adresses est un repère {n}, plus dans la phrase traduite)', () => {
  const villes = ['Nice', 'Cannes', 'Toulon'];
  P.tardifs(Array.from({ length: 39 }, (_, i) => ({ type: 'manger-tard', nom: `Snack ${i}`, ville: villes[i % 3], categorie: 'Snack', horaires: 'Mo-Su 18:00-05:00', fermetures: { 0: i % 2 ? 300 : 120 }, source: 'osm', slug: `snack-${i}` })));
  P.chargerTraductions();
  const FR = ['Kebabs, pizzerias, snacks et', 'Teufy recense', "d'après leurs horaires", 'd&#39;après leurs horaires', 'adresses ouvertes après 2 h', 'ouverts tard la nuit'];
  for (const lang of ETRANGERES) {
    const h = P.pageMangerTard({ lang, t: TXT[lang], tr: (x) => P.trad(lang, x), base: '../', compte: '@teufy_official', T: {}, chemin: 'manger-tard/', maj: '' });
    for (const x of FR) assert.ok(!h.includes(x), `${lang} : « ${x} » resté en français`);
    assert.match(h, /\b39\b/, `${lang} : le nombre est bien remis`);
    assert.doesNotMatch(h.replace(/<script[^]*?<\/script>/g, ''), /\{n\}|\{villes\}|\{liste\}/, `${lang} : repère non remplacé`);
    const desc = h.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.ok(!/Kebabs, pizzerias, snacks et/.test(desc) && desc.includes('39'), `${lang} : meta description`);
  }
  P.tardifs([]);
  // Plus aucune phrase traduite qui embarque un nombre variable sur les pages touchées.
  assert.doesNotMatch(site, /tr\(`[^`]*\$\{(L|liste|soirees)\.length\}/);
  assert.doesNotMatch(site, /tr\(`[^`]*\$\{pl\(soirees\.length/);
  // Repères : remplacés après la traduction ; une traduction qui en perd un n'entre jamais dans le cache.
  assert.equal(trv((x) => x.replace('adresses', 'places'), '{n} adresses à {villes}', { n: 39, villes: 'Nice, Cannes' }), '39 places à Nice, Cannes');
  assert.equal(traductionValable('en', '{n} adresses', 'places'), false);
  assert.equal(traductionValable('en', '{n} adresses', '{n} places'), true);
  assert.match(site, /every placeholder in braces \(\{n\}, \{villes\}, \{liste\}\) unchanged/);
});

test('panel11 2 : CLS des fiches : polices de secours ajustées (size-adjust) et fil d\'Ariane sur une ligne', () => {
  assert.match(css, /@font-face\{font-family:'TexteSecours';src:local\('Arial'\)[^}]*size-adjust:95%/);
  assert.match(css, /@font-face\{font-family:'TitreSecours';src:local\('Arial Bold'\)[^}]*size-adjust:72%/);
  assert.match(css, /--titre:'Bricolage','TitreSecours','TitreSecoursD',/);
  assert.match(css, /--texte:'InterTight','TexteSecours','TexteSecoursD',/);
  for (const r of css.match(/@font-face\{font-family:'(Texte|Titre)Secours[^}]*\}/g)) assert.match(r, /unicode-range:U\+0000-024F/, 'arabe et chinois : polices habituelles');
  assert.match(css, /\.ariane\{flex-wrap:nowrap;white-space:nowrap;overflow:hidden;min-width:0\}/);
  assert.match(css, /\.ariane>span\{flex:1 1 auto;min-width:0;max-width:none\}/);
  assert.match(css, /html\.pl \.pl-place\{display:flow-root\}/);
});

test('panel11 3 : neige hors du rectangle des textes du haut de page, bouton « Couper la neige » / « Remettre la neige »', () => {
  const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
  const F = new Function(`${tete}; return { TEXTES_DECOR, TEXTES_REMETTRE, zoneTexte, distanceTexte, MARGE_DECOR };`)();
  assert.equal(F.TEXTES_DECOR.flocon.fr, 'Couper la neige');
  assert.equal(F.TEXTES_REMETTRE.flocon.fr, 'Remettre la neige');
  for (const l of LANGUES) { assert.ok(F.TEXTES_DECOR.flocon[l] && F.TEXTES_REMETTRE.flocon[l] && F.TEXTES_DECOR.autre[l], l); assert.notEqual(F.TEXTES_DECOR.flocon[l], F.TEXTES_REMETTRE.flocon[l], l); }
  assert.doesNotMatch(Object.values(F.TEXTES_DECOR.flocon).join(' '), /No snow|Sans neige|Senza neve|Sin nieve/);
  // Entre deux lignes de texte (hors de chaque bloc, mais dans leur rectangle commun) : plus aucun flocon.
  const rects = [{ l: 20, r: 340, t: 100, b: 140 }, { l: 20, r: 200, t: 180, b: 220 }];
  const z = F.zoneTexte(rects);
  assert.deepEqual(z, { l: 20, r: 340, t: 100, b: 220 });
  assert.ok(F.distanceTexte(300, 160, rects) > 0, 'avant : un flocon pouvait passer entre les lignes');
  assert.equal(F.distanceTexte(300, 160, [...rects, z]), 0);
  assert.ok(F.distanceTexte(8, 400, [...rects, z]) > 0, 'les bords restent enneigés');
  assert.ok(F.MARGE_DECOR >= 24);
  assert.match(app, /const z = zoneTexte\(rects\); if \(z\) rects\.push\(z\);/);
});

test('panel11 4a : à même jour, affiches d\'abord dans les listes à thème et « Le même soir » ; l\'agenda garde l\'ordre des heures', () => {
  const l = [S({ id: 'tot-sans', debut: '2026-12-31T18:00:00Z' }), S({ id: 'tard-affiche', debut: '2026-12-31T23:00:00Z', affiche: 'site/affiches/a.jpg' }), S({ id: 'milieu-sans', debut: '2026-12-31T20:00:00Z' }), S({ id: 'milieu-affiche', debut: '2026-12-31T21:00:00Z', affiche: 'site/affiches/b.jpg' })];
  assert.deepEqual(ordreDuJour(l).map((x) => x.id), ['tot-sans', 'milieu-sans', 'milieu-affiche', 'tard-affiche']);
  assert.deepEqual(ordreDuJour(l, { afficheDabord: true }).map((x) => x.id), ['milieu-affiche', 'tard-affiche', 'tot-sans', 'milieu-sans']);
  // Page de style (liste à thème) : affiches d'abord. Ce week-end (période) : ordre des heures.
  const style = P.pageStyle({ lang: 'fr', t: TXT.fr, tr, base: '', compte: '@teufy_official', T: {}, chemin: 'soirees-techno/', cleStyle: 'techno', soirees: l, maj: '' });
  assert.deepEqual(ids(style.slice(style.indexOf('id="agenda"'))).slice(0, 2), ['milieu-affiche', 'tard-affiche']);
  const sel = (slug) => P.pageSelection({ lang: 'fr', t: TXT.fr, tr, base: '', compte: '@teufy_official', T: {}, chemin: `${slug}/`, maj: '', sel: P.SELECTIONS.find((x) => x.slug === slug), soirees: l });
  assert.deepEqual(ids(sel('ce-week-end')).slice(0, 4), ['milieu-affiche', 'tard-affiche', 'tot-sans', 'milieu-sans']); // panel tour 20 : visuels d'abord dans la journée, puis les heures
  assert.deepEqual(ids(sel('soirees-gratuites')).slice(0, 2), ['milieu-affiche', 'tard-affiche']);
  assert.equal(P.SELECTIONS.find((x) => x.slug === 'ce-week-end').parHeure, true);
  // Agenda général (accueil, villes) : ordre des heures.
  assert.match(site, /\$\{agenda\(soirees, \{ t, base, lang, filtresVille: false, ouvrirSurAffiche: true \}\)\}/); // panel tour 15 : jour d'ouverture sans affiche fusionné avec le suivant
  // « Le même soir » : affiches d'abord.
  const moi = S({ id: 'moi', debut: '2026-12-31T22:00:00Z' });
  const m = fiche(moi, { soirees: [moi, ...l] });
  const meme = m.slice(m.indexOf('class="similaires'));
  assert.deepEqual(ids(meme).slice(0, 2), ['milieu-affiche', 'tard-affiche']);
});

test('panel11 4b : « non précisé » dans les infos pratiques, accès fauteuil sous Billets ; gratuit = « Infos » ; « Autres dates » en police des méta', () => {
  // Adapté au panel tour 26 : la ligne « Accès fauteuil » n'est sur la fiche que si l'accès a été relevé (accesFauteuil) ; même place, même forme.
  const m = fiche(S({ url: 'https://shotgun.live/fr/events/x', accesFauteuil: 'entrée de plain-pied' }));
  const tete = m.slice(0, m.indexOf('</header>'));
  assert.match(m.slice(m.indexOf('<div class="fiche-infos">')), /class="y-note infos-nc acces-court"><span class="acces-etat" id="acces-etat">Accès fauteuil[\s\u00a0]: entrée de plain-pied<\/span>/); // panel tour 14 : état visible
  assert.ok(!tete.includes(TXT.fr.ncTitre.replace(/'/g, '&#39;')), 'plus de « Non précisé » au premier écran');
  const iNc = m.indexOf('class="y-note nc-pratique"');
  assert.ok(iNc > m.indexOf('</header>'), 'mention « non précisé » plus bas, dans les infos pratiques');
  assert.match(m, /nc-pratique"><span class="nc-ligne">Âge minimum[\s\u00a0]: non précisé<br>Heure de fin[\s\u00a0]: non précisée<\/span>/); // panel tour 15 : formulation naturelle
  for (const l of LANGUES) assert.ok(fiche(S(), { lang: l }).includes('class="y-note nc-pratique"'), l);
  assert.match(css, /\.y-note\.nc-pratique\{font-size:0\.9375rem/);
  // Gratuit sur une billetterie : panel tour 12, « Réserver (gratuit) » à la place de « Billets », sur la fiche et sur la carte.
  const g = S({ prix: 0, url: 'https://shotgun.live/fr/events/gratuit' });
  assert.match(fiche(g), /<a class="bouton" href="https:\/\/shotgun\.live\/fr\/events\/gratuit"[^>]*>Réserver \(gratuit\)<\/a>/);
  assert.doesNotMatch(fiche(g).slice(0, fiche(g).indexOf('</header>')), />Billets<\/a>/);
  assert.match(P.carte(g, { t: TXT.fr, base: '', lang: 'fr' }), />Réserver \(gratuit\)<\/a>/);
  assert.match(P.carte(S({ url: 'https://shotgun.live/fr/events/x' }), { t: TXT.fr, base: '', lang: 'fr' }), />Billets<\/a>/);
  assert.match(css, /\.carte p\.autres-dates\{font-family:var\(--texte\);font-size:0\.8125rem;font-weight:600/);
});

test('panel11 5 : accueil 375 px : « Plus de filtres » dans le flux ; « Ouverts ce soir » après les 6 premières soirées ; icônes mutualisées', () => {
  assert.match(css, /\.agenda \.rapides:has\(\.groupe\.rapide~\.groupe\.rapide\)>\.plus-filtres\{grid-column:1\/-1;justify-self:start;position:static;z-index:auto\}/);
  const cartes = Array.from({ length: 9 }, (_, i) => `<article class="carte" data-id="c${i}"></article>`);
  const html = `<div class="liste">\n<section class="jour" data-jour="a"><h2>A</h2><div class="grille">${cartes.slice(0, 4).join('\n')}</div></section>\n<section class="jour" data-jour="b"><h2>B</h2><div class="grille">${cartes.slice(4).join('\n')}</div></section>\n  <p class="vide" id="aucune" hidden>x</p>\n  </div>`;
  const r = apresCartes(html, '<div id="pcs-place"></div>', 6);
  // Panel tour 12 : jamais au milieu d'une journée (avant la journée qui contient la 6e carte).
  assert.ok(r.indexOf('id="pcs-place"') > r.indexOf('data-id="c3"') && r.indexOf('id="pcs-place"') < r.indexOf('<section class="jour" data-jour="b"'));
  // La 6e carte finit une journée : le bloc va avant la journée suivante (jamais entre un titre de jour et ses cartes).
  const r2 = apresCartes(html, '<div id="pcs-place"></div>', 4);
  assert.ok(r2.indexOf('id="pcs-place"') < r2.indexOf('<section class="jour" data-jour="b"') && r2.indexOf('id="pcs-place"') > r2.indexOf('data-id="c3"'));
  // Peu de soirées : le bloc va après elles.
  const r3 = apresCartes(html.replace(/<article[^]*<\/article>/, '<article class="carte" data-id="seule"></article>'), '<div id="pcs-place"></div>', 6);
  assert.ok(r3.indexOf('id="pcs-place"') > r3.indexOf('data-id="seule"'));
  // Panel tour 15 : le bloc « Pas de soirée ce soir » va en haut, avant les jours suivants.
  assert.match(site, /avantJours\(agenda\(sel, \{ t, base, lang, rechercheIci: false \}\), placePasCeSoir\(soirees, now\)\)/ /* 20/12/2026 : sélection de l'accueil (selectionAccueil) */);
  assert.ok(avantJours(html, '<div id="pcs-place"></div>').indexOf('id="pcs-place"') < avantJours(html, '<div id="pcs-place"></div>').indexOf('<section class="jour"'));
  assert.match(css, /\.grille>\.pcs-place,\.grille>\.pas-ce-soir\{grid-column:1\/-1\}/);
  // Icônes répétées : un seul symbole + <use>, rendu identique, page plus légère.
  const ico = '<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';
  const page = `<html><body><p>${Array(20).fill(ico).join('</p><p>')}</p><svg viewBox="0 0 1 1"><path d="M0 0"/></svg></body></html>`;
  const o = mutualiserSvg(page);
  assert.ok(o.length < page.length * 0.7);
  assert.equal((o.match(/<symbol id="ic-[0-9a-f]{8}"><g fill="none" stroke="currentColor" stroke-width="2"><path/g) || []).length, 1);
  assert.equal((o.match(/<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><use href="#ic-[0-9a-f]{8}"\/><\/svg>/g) || []).length, 20);
  assert.ok(o.includes('<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>'), 'une icône unique reste telle quelle');
  assert.equal(mutualiserSvg('<body><svg><path d="M1"/></svg></body>'), '<body><svg><path d="M1"/></svg></body>');
  assert.match(site, /function gabarit\(o\) \{ return mutualiserSvg\(/);
});

test('panel11 6 : titre des pages retirées : lieu retiré d\'abord, puis nom raccourci avec « … », jamais la phrase coupée', () => {
  const nom = 'Soirée de gala exceptionnelle du Nouvel An au Palais des Festivals et des Congrès de Cannes';
  for (const l of LANGUES) {
    const x = titrePage(titreRetiree({ t: TXT[l], nom, ou: 'Palais des Festivals, Cannes' }));
    assert.ok(x.length <= 60, `${l} ${x}`); // 60 depuis l'audit du 25/12/2026 (90 avant)
    assert.match(x, / \| Teufy$/, l);
    assert.ok(x.includes('…'), `${l} ${x}`);
    assert.ok(x.startsWith(TXT[l].retireeNom('X').split('X')[0]) && x.replace(/ \| Teufy$/, '').endsWith(TXT[l].retireeNom('X').split('X')[1]), `${l} : phrase entière (${x})`);
    assert.doesNotMatch(x, /· Palais des · Teufy/);
  }
  assert.equal(titreRetiree({ t: TXT.fr, nom: 'Court', ou: 'Le Club, Nice' }), '« Court » n\'est plus au programme · Le Club, Nice · Teufy');
  const moyen = 'Un nom moyen'; // 60 caractères au plus depuis le 25/12/2026
  assert.equal(titreRetiree({ t: TXT.fr, nom: moyen, ou: 'Palais des Festivals et des Congrès, Cannes' }), `« ${moyen} » n'est plus au programme · Teufy`);
  assert.doesNotMatch(titrePage('Un titre … · Teufy'), /…/, 'les « … » isolés restent retirés (tour 1)');
});

test('panel11 7 : filtre des transports : « Tous transports » (plus « Tout accès », pris pour un filtre d\'accessibilité)', () => {
  assert.equal(TXT.fr.acces[0], 'Tous transports');
  assert.equal(TXT.fr.accesL, 'Transports');
  for (const l of LANGUES) { assert.ok(TXT[l].acces[0] && TXT[l].accesL, l); assert.doesNotMatch(TXT[l].acces[0], /accès|access|accessi|acceso/i, l); }
  assert.doesNotMatch(langues, /acces: \['(Tout accès|Any access)'/);
});

test('panel11 8 : « Envoie-la » : champ affiche en premier avec le curseur ; champs Instagram, liens et date en ltr ; vignette coupée avant « / »', () => {
  assert.match(app, /const champAffiche = q\.get\('affiche'\) === '1' \? f\.elements\.affiche : null;/);
  assert.match(app, /if \(champAffiche\) \{ const lab = champAffiche\.closest\('label'\); if \(lab\) \{ lab\.classList\.add\('affiche-dabord'\); f\.prepend\(lab\); \} \}/);
  assert.match(app, /champAffiche\.focus\(\{ preventScroll: true \}\)/);
  assert.doesNotMatch(site, /<input name="insta"(?![^>]*dir="ltr")/);
  assert.doesNotMatch(site, /<input name="\w+" type="url"(?![^>]*dir="ltr")/);
  assert.match(site, /<input name="date" type="date" dir="ltr">/);
  assert.equal(nomVignette({ nom: "Nouvel An Saint-Sylvestre au Zelli's Club / AREV Saint-Tropez", lieu: '' }), "Nouvel An Saint-Sylvestre au Zelli's Club");
  assert.equal(nomVignette({ nom: 'PONY / RUN', lieu: '' }), 'Pony / Run'); // panel tour 12 : casse propre à l'affichage
  P.vignetteTexte(true);
  const v = P.vignette(S({ nom: "Nouvel An Saint-Sylvestre au Zelli's Club / AREV Saint-Tropez", affiche: '' }), '', TXT.fr, 'fr');
  assert.doesNotMatch(v, /Club \//);
});

test('panel11 9 : accès fauteuil sans aucun contact : e-mail prérempli « Accès fauteuil » vers Teufy, rien d\'inventé', () => {
  const s = S({ nom: 'Soirée Cannes-Series', instagram: '', contactLieu: null });
  const h = ligneAcces(s, { t: TXT.fr, email: 'contact@exemple.fr' });
  // Panel tour 13 : une ligne courte ; le message prérempli dit que la réponse du lieu sera ajoutée sur la fiche (aucun délai promis).
  assert.match(h, /<a href="mailto:contact@exemple\.fr\?subject=Acc%C3%A8s%20fauteuil%20%3A%20Soir%C3%A9e%20Cannes-Series&amp;body=[^"]+"[^>]*>nous demander<\/a>/); // panel tour 14 : état écrit avant le lien
  assert.match(h, new RegExp(TXT.fr.accesNC));
  // Contact connu : on le garde (pas d'e-mail Teufy à la place).
  assert.doesNotMatch(ligneAcces({ ...s, instagram: 'orga_x' }, { t: TXT.fr, email: 'contact@exemple.fr' }), /mailto:/);
  // Adapté au panel tour 26 : la ligne « Accès fauteuil » n'est sur la fiche que si l'accès a été relevé (accesFauteuil) ; même place, même forme.
  for (const l of LANGUES) { assert.ok(ACCES_DEMANDE[l], l); assert.match(fiche({ ...s, accesFauteuil: 'plain-pied' }, { lang: l }), /infos-nc acces-court"><span class="acces-etat"[^]*?<a href="mailto:contact@exemple\.fr\?subject=/, l); assert.doesNotMatch(fiche(s, { lang: l }), /acces-court/, l); }
});

test('panel11 10 : /presse/ : kit logo téléchargeable et faits déjà publiés ; « The site also covers Occitanie. »', () => {
  const k = kitPresse({ lang: 'fr', base: '../', T: { nbPartenaires: '200' } });
  for (const f of ['site/img/logo.png', 'site/img/icone-512.png', 'site/img/partage-teufy.jpg']) assert.match(k, new RegExp(`<a href="\\.\\./${f.replace(/\./g, '\\.')}" download="teufy-`));
  assert.match(k, /200\+ partenaires/);
  assert.doesNotMatch(kitPresse({ lang: 'fr', T: {} }), /partenaires :/, 'sans nombre publiable, pas de ligne partenaires');
  for (const l of LANGUES) { assert.ok(PRESSE_KIT[l].kit && PRESSE_KIT[l].f('200').length >= 3, l); }
  // Aucun chiffre en dehors de ceux déjà publiés (200+, 6 langues, tailles des fichiers).
  for (const l of LANGUES) for (const x of PRESSE_KIT[l].f('200')) for (const n of x.match(/\d+/g) || []) assert.ok(['200', '6'].includes(n), `${l} : ${n}`);
  const presse = P.pagePresseContact({ lang: 'en', t: TXT.en, base: '../../', compte: '@teufy_official', T: { nbPartenaires: '200' }, chemin: 'presse/', maj: '', quoi: 'presse' });
  assert.match(presse, /class="kit-presse"><h2>Press kit<\/h2>/);
  assert.doesNotMatch(P.pagePresseContact({ lang: 'fr', t: TXT.fr, base: '../', compte: '@teufy_official', T: {}, chemin: 'contact/', maj: '', quoi: 'contact' }), /kit-presse/);
  const trad = JSON.parse(lireF('contenus/traductions.json'));
  assert.ok(!Object.values(trad).some((x) => /And on the site, Occitanie too/.test(x)));
  assert.ok(Object.values(trad).some((x) => /The site also covers Occitanie\./.test(x)));
});
