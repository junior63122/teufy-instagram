// 08/12/2026 : panel critique simulé, fin du tour 3 (lot « finitions ») : doublon Cerrone à Monaco, compteurs de la page Ce soir,
// recherche (jazz, date, Noël, LGBTQ+), libellés restés en français, titre de l'accueil un soir vide, prochaines soirées dans le
// premier écran sur ordinateur. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { memeSoiree, fusionner, billetterieDuClub } from '../src/recherche.mjs';
import { indexRecherche, villesFestival, prochainesHero, pourTests as P } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';
import { SPOTS_DATE } from '../src/site-contenus.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { raccourcisRecherche, raccourciSeul, versLatin, descIndex, nomIndex, texteSugg, RE_MARCHE_NOEL, RE_LGBT, h1SansSoir, texteCompteSoir };`)();
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const TR = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
const norm = (x) => F.versLatin(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// --- 1. Doublon Cerrone (post Instagram du Jimmy'z + Shotgun) -------------------------------------------------------------
const POST = { name: 'New Year Celebration with Cerrone', venue: 'Monte Carlo Bay Resort & Hotel', city: 'Monaco', start: '2026-12-31T22:00:00.000Z', url: 'https://www.instagram.com/p/DgKIBCusUSL/', instagram: ['jimmyzmc'], source_site: 'Instagram', confiance: 0.93, image: 'https://scontent.cdninstagram.com/x.jpg' };
const SHOTGUN = { name: "Cerrone X Jimmy'Z MC - New Year's Eve", venue: "Jimmy'z Monte-Carlo", city: 'Monaco', start: '2026-12-31T21:00:00.000Z', url: 'https://shotgun.live/events/cerrone-x-jimmy-z-mc-new-year-s-eve', instagram: ['jimmyzmc', 'tantrum_music', 'cerroneofficial'], source_site: 'Shotgun', confiance: 0.95 };

test('panel3 finitions : le post Instagram du Jimmy\'z et la soirée Shotgun du Jimmy\'z = une seule soirée, au Jimmy\'z', () => {
  assert.ok(memeSoiree(POST, SHOTGUN));
  for (const liste of [[POST, SHOTGUN], [SHOTGUN, POST], [{ ...POST, confiance: 0.99 }, SHOTGUN]]) {
    const f = fusionner(liste);
    assert.equal(f.length, 1);
    assert.equal(f[0].venue, "Jimmy'z Monte-Carlo", 'le lieu du compte, pas le lieu deviné à partir du post');
    assert.match(f[0].url, /shotgun\.live/);
  }
  // Les vraies données : plus qu'une soirée Cerrone le 31/12.
  const web = JSON.parse(readFileSync(new URL('../evenements-web.json', import.meta.url), 'utf8')).evenements;
  const cerrone = fusionner(web).filter((e) => /cerrone/i.test(e.name) && e.start.startsWith('2026-12-31'));
  if (web.some((e) => /cerrone/i.test(e.name))) assert.equal(cerrone.length, 1);
});

test('panel3 finitions : jamais de fusion entre deux lieux vraiment différents', () => {
  // Billetterie d'un autre lieu (pas le compte du post), même artiste, même nuit.
  assert.equal(memeSoiree(POST, { ...SHOTGUN, venue: 'Sea Club', url: 'https://shotgun.live/events/cerrone-sea-club' }), false);
  assert.equal(billetterieDuClub(POST, { ...SHOTGUN, venue: 'Sea Club' }), null);
  // Autre ville, autre nuit, aucun artiste en commun, compte absent du post : jamais.
  assert.equal(billetterieDuClub({ ...POST, city: 'Nice' }, SHOTGUN), null);
  assert.equal(memeSoiree({ ...POST, start: '2027-01-01T22:00:00.000Z' }, SHOTGUN), false);
  assert.equal(memeSoiree({ ...POST, name: 'Friday Night au Jimmy\'z' }, SHOTGUN), false);
  assert.equal(memeSoiree({ ...POST, instagram: ['montecarlobay'] }, SHOTGUN), false);
  // Deux posts Instagram, ou deux billetteries : la règle ne s'applique pas.
  assert.equal(billetterieDuClub(POST, { ...SHOTGUN, url: 'https://www.instagram.com/p/AUTRE/' }), null);
});

// --- 2. Page Ce soir : compteurs ----------------------------------------------------------------------------------------
test('panel3 finitions : le titre des soirées de ce soir n\'écrit jamais « 0 »', () => {
  const nb = (n) => `${n} soirée${n > 1 ? 's' : ''}`;
  for (const L of ['fr', 'en', 'it', 'es', 'zh', 'ar']) {
    for (const [vis, tot, ville] of [[0, 0, ''], [0, 0, 'Nice'], [0, 5, 'Nice'], [0, 5, ''], [2, 5, 'Nice'], [5, 5, '']]) {
      const txt = F.texteCompteSoir(L, { vis, tot, ville }, nb);
      assert.doesNotMatch(txt, /(^|\D)0(\D|$)/, `${L} ${vis}/${tot} ${ville} : ${txt}`);
    }
  }
  assert.equal(F.texteCompteSoir('fr', { vis: 0, tot: 5, ville: 'Nice' }, nb), '· pas de soirée annoncée à Nice (5 au total)');
  assert.equal(F.texteCompteSoir('fr', { vis: 2, tot: 5, ville: 'Nice' }, nb), '· 2 soirées à Nice (5 au total)');
  assert.equal(F.texteCompteSoir('fr', { vis: 0, tot: 0, ville: '' }, nb), '');
  assert.match(app, /texteCompteSoir\(langueCourte\(\)/);
});

test('panel3 finitions : les pastilles Boîtes / Bars comptent les lieux ouverts ce soir, comme le titre', () => {
  const bloc = app.slice(app.indexOf('const elementsDe = (r) =>'), app.indexOf('const RUBS = '));
  assert.match(bloc, /r === 'clubs'\) return lieux\.filter\(\(l\) => l\.dataset\.type === 'club' && ouvertCeSoir\(l\)\)/);
  assert.match(bloc, /r === 'bars'\) return lieux\.filter\(\(l\) => l\.dataset\.type !== 'club' && ouvertCeSoir\(l\)\)/);
  assert.match(bloc, /\['ouvert', 'soiree', 'bientot'\]/, 'même liste de statuts que le compteur « N ouverts sur M »');
});

// --- 3. Recherche -------------------------------------------------------------------------------------------------------
test('panel3 finitions : « date », « cita », « 约会 » mènent aux idées de date ; « christmas » à la page Noël', () => {
  for (const L of ['fr', 'en', 'it', 'es', 'zh', 'ar']) {
    const R = F.raccourcisRecherche(L);
    for (const q of ['date', 'dates', 'date night', 'cita', 'appuntamento', norm('约会'), norm('موعد')]) assert.equal(F.raccourciSeul(q, R), 'dates/', `${L} ${q}`);
    for (const q of ['christmas', 'noel', 'natale', 'navidad', norm('圣诞节')]) assert.equal(F.raccourciSeul(q, R), 'noel/', `${L} ${q}`);
    assert.ok(R.some(([re, , u]) => u === 'noel/' && re.test(norm('christmas market'))), 'une recherche « christmas market » propose la page Noël');
  }
  // « update », « candidate » : pas la page des dates.
  for (const q of ['update', 'candidate', 'jazz', 'date du concert']) assert.notEqual(F.raccourciSeul(q, F.raccourcisRecherche('fr')), 'dates/', q);
  // Marché de Noël : la page Noël ne parle que de soirées, on le dit.
  for (const q of ['marche de noel', 'christmas market', 'mercatini di natale', 'mercado de navidad']) assert.ok(F.RE_MARCHE_NOEL.test(q), q);
  assert.equal(F.RE_MARCHE_NOEL.test('soiree de noel'), false);
  for (const L of ['fr', 'en', 'it', 'es', 'zh', 'ar']) assert.ok(F.texteSugg('marche', L) && F.texteSugg('lgbt', L), L);
});

test('panel3 finitions : l\'index de recherche contient les festivals (jazz) et les lieux décrits LGBTQ+ par leurs sources seulement', () => {
  const festivals = JSON.parse(readFileSync(new URL('../contenus/festivals.json', import.meta.url), 'utf8')).festivals;
  const lieux = [
    { nom: 'Le Swing', ville: 'Nice', slug: 'le-swing-nice', type: 'bar', description: 'Bar gay-friendly du quartier Carabacel avec karaoké.' },
    { nom: 'Le Glam', ville: 'Nice', slug: 'le-glam-nice', type: 'club', description: '', details: { styles: 'Électro · Tea dance gay · DJ internationaux' } },
    { nom: 'High Club', ville: 'Nice', slug: 'high-club-nice', type: 'club', description: 'Grand club de la Promenade.' },
  ];
  const idx = indexRecherche({ lieux, festivals });
  const trouve = (q) => idx.filter((x) => q.split(' ').every((m) => x.q.includes(m))).map((x) => x.n);
  assert.deepEqual(trouve('jazz').sort(), ['Jazz à Juan', 'Nice Jazz Fest']);
  assert.ok(idx.filter((x) => /jazz/.test(x.q)).every((x) => x.u === 'festivals/' && /^Festival · /.test(x.d)));
  assert.deepEqual(trouve('gay').sort(), ['Le Glam', 'Le Swing']);
  assert.deepEqual(trouve('lgbt').sort(), ['Le Glam', 'Le Swing']);
  assert.ok(!trouve('gay').includes('High Club'), 'jamais deviné');
  assert.match(F.RE_LGBT.source, /gay/);
  assert.ok(F.RE_LGBT.test('lgbt') && F.RE_LGBT.test('gay bar') && !F.RE_LGBT.test('gayant'));
});

test('panel3 finitions : suggestions traduites (type de lieu, « Eat after », villes, artistes)', () => {
  assert.equal(F.descIndex('Bar à cocktails · Nice', 'it'), 'Cocktail bar · Nice');
  assert.equal(F.descIndex('Bar à cocktails · Nice', 'zh'), '鸡尾酒吧 · Nice');
  assert.equal(F.descIndex('Salle de concert · Cannes', 'es'), 'Sala de conciertos · Cannes');
  assert.equal(F.descIndex('Ville · agenda', 'ar'), 'مدينة · الأجندة');
  assert.equal(F.descIndex('12 soirées · France', 'en'), '12 parties · France');
  assert.equal(F.descIndex('Bar à cocktails · Nice', 'fr'), 'Bar à cocktails · Nice');
  assert.equal(F.nomIndex('Soirées à Nice', 'it'), 'Serate a Nice');
  for (const L of ['it', 'es', 'zh', 'ar']) {
    assert.ok(!/Eat after|Manger/.test(F.texteSugg('apres', L)), L);
    for (const m of ['Bar à cocktails', 'Salle de concert', 'Artiste', 'Lieu']) assert.doesNotMatch(F.descIndex(`${m} · Nice`, L), /à cocktails|Salle de|Artiste|Lieu/, `${L} ${m}`);
  }
  assert.doesNotMatch(app, /'Eat after'/, 'plus de bouton en anglais sur les pages it, es, zh, ar');
  assert.match(app, /texteSugg\('apres', L\)/);
});

// --- 4. Textes restés en français ---------------------------------------------------------------------------------------
test('panel3 finitions : Plages Électroniques, Mont Boron et toutes les idées de date traduites dans les 5 langues', () => {
  const festivals = JSON.parse(readFileSync(new URL('../contenus/festivals.json', import.meta.url), 'utf8')).festivals;
  const textes = [...festivals.flatMap((f) => [f.periode, f.styles, f.description]), ...SPOTS_DATE.flatMap((g) => [g.titre, ...g.lieux.map((l) => l[2])])].filter(Boolean);
  for (const x of textes) for (const l of ['en', 'it', 'es', 'zh', 'ar']) {
    const v = TR[`${l}|${h(x)}`];
    assert.ok(v, `${l} : ${x.slice(0, 60)}`);
  }
  // Les deux textes signalés par le panel : vraiment traduits (plus de français affiché).
  for (const x of [festivals.find((f) => /Plages/.test(f.nom)).description, SPOTS_DATE.flatMap((g) => g.lieux).find((l) => l[0] === 'Mont Boron')[2]]) for (const l of ['en', 'it', 'es', 'zh', 'ar']) {
    const v = TR[`${l}|${h(x)}`];
    assert.ok(v && v !== x && !/\b(les|sur|une|jusqu)\b/.test(v), `${l} : ${v}`);
    if (l === 'zh') assert.match(v, /[㐀-鿿]/); if (l === 'ar') assert.match(v, /[؀-ۿ]/);
  }
  assert.equal(villesFestival('Toulon et Nice'), 'Toulon · Nice');
  assert.equal(villesFestival('La Seyne / Toulon'), 'La Seyne / Toulon');
  assert.equal(villesFestival('Antibes Juan-les-Pins'), 'Antibes Juan-les-Pins');
});

// --- 5. Titre de l'accueil un soir sans soirée --------------------------------------------------------------------------
test('panel3 finitions : un soir sans soirée, le titre de l\'accueil ne promet plus « ce soir »', () => {
  for (const L of ['fr', 'en', 'it', 'es', 'zh', 'ar']) for (const semaine of [true, false]) {
    const t = F.h1SansSoir(L, semaine);
    assert.ok(t && /<em>/.test(t), L);
    assert.doesNotMatch(t, /ce soir|tonight|stasera|esta noche|今晚|الليلة/i, `${L} : ${t}`);
  }
  assert.match(F.h1SansSoir('fr', true), /cette semaine/);
  assert.doesNotMatch(F.h1SansSoir('fr', false), /semaine/, 'aucune soirée dans les 7 jours : pas de « cette semaine »');
  const bloc = app.slice(app.indexOf("p.className = 'pas-ce-soir pcs-accueil'"), app.indexOf("document.querySelectorAll('.la-plus .carte')"));
  assert.match(bloc, /h1\.innerHTML = h1SansSoir\(langueCourte\(\)/);
});

// --- 6. Prochaines soirées dans le premier écran (ordinateur) -----------------------------------------------------------
test('panel3 finitions : l\'accueil sur ordinateur montre les 3 prochaines soirées avec leur affiche à côté du titre', () => {
  const now = new Date('2026-12-08T18:00:00Z');
  const s = (id, debut, lieu, affiche = `site/affiches/${id}.jpg`) => ({ id, nom: `Soirée ${id}`, debut, jour: debut.slice(0, 10), lieu, ville: 'Nice', affiche });
  const soirees = [s('passee', '2026-12-07T21:00:00Z', 'A'), s('c', '2026-12-12T21:00:00Z', 'C'), s('a', '2026-12-09T21:00:00Z', 'A'), s('a2', '2026-12-10T21:00:00Z', 'A'),
    s('sans', '2026-12-09T22:00:00Z', 'D', ''), s('b', '2026-12-11T21:00:00Z', 'B'), s('e', '2026-12-20T21:00:00Z', 'E')];
  assert.deepEqual(prochainesHero(soirees, now).map((x) => x.id), ['a', 'b', 'c'], 'dans l\'ordre des dates, une par lieu, avec affiche, pas finie');
  const html = P.blocProchainesHero(soirees, { t: TXT.en, tr: (x) => x, base: '../', lang: 'en', now });
  assert.equal((html.match(/class="hp-soiree"/g) || []).length, 3);
  assert.match(html, /href="\.\.\/en\/soiree\/a\/"/);
  assert.match(html, /<img src="\.\.\/site\/affiches\/a\.jpg"/);
  assert.equal(P.blocProchainesHero(soirees.slice(0, 3), { t: TXT.en, tr: (x) => x, base: '', lang: 'en', now }), '', 'moins de 3 : le collage reste');
  // Téléphone : rien ne change (bloc caché, collage gardé) ; ordinateur : le bloc remplace le collage.
  assert.match(css, /\.hero-prochaines\{display:none\}/);
  const ordi = css.slice(css.lastIndexOf('.hero-prochaines{display:none}'));
  assert.match(ordi, /@media\(min-width:980px\)\{\s*\.hero\.avec-prochaines \.collage\{display:none\}/);
  assert.match(app, /\.hp-soiree\[data-debut\]/, 'une soirée finie disparaît du haut de l\'accueil');
});
