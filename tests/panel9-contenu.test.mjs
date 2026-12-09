// 09/12/2026 (panel simulé, tour 9, lot « contenu ») : français resté en espagnol, chinois et arabe (Nightcore, sous-titre
// des partenaires), « Avant : un verre », « 109 » à côté de « Frigo 16 », vignette « TECHNO » sur la page rap, cocktail sur
// Nico Pac, fiches hors zone indexées, libellés trop petits, page Brodinski d'une phrase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pourTests as P, ordreLots, traductionValable, unSeulNomDeLieu, styleAffiche, HORS_INDEX, faitsArtiste } from '../src/site.mjs';
import { PARTENAIRE, BDE, FAQ, STYLES, PAGES_STYLES } from '../src/site-contenus.mjs';
import { filtrerAgenda } from '../src/filtre-agenda.mjs';
import { photoLieuRefusee } from '../src/photos-lieux.mjs';
import { TXT } from '../src/site-langues.mjs';

const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const TR = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
const LANGS = ['en', 'it', 'es', 'zh', 'ar'];
// Français resté dans une autre langue : traduction absente, recopiée, ou sans un seul caractère chinois / arabe.
const resteFr = (fr) => LANGS.filter((l) => !traductionValable(l, fr, TR[`${l}|${h(fr)}`]));
// Phrase française (pas une simple liste de marques : « Shotgun, DICE, Resident Advisor… »).
const PHRASE_FR = /\b(?:le|la|les|de|des|du|ta|ton|tes|et|pour|sur|un|une|avec|en|est)\b|\bà\b/i;
const textes = (x, out = []) => { if (typeof x === 'string') { if (PHRASE_FR.test(x) && /\s/.test(x)) out.push(x); } else if (Array.isArray(x)) x.forEach((y) => textes(y, out)); else if (x && typeof x === 'object' && !(x instanceof RegExp)) Object.values(x).forEach((y) => textes(y, out)); return out; };

test('panel9 : pages Partenaires, BDE, FAQ et pages de style traduites dans les 5 langues (rien de resté en français)', () => {
  const cles = [...textes(PARTENAIRE), ...textes(BDE), ...textes(FAQ), ...STYLES.filter((s) => PAGES_STYLES.includes(s.cle)).map((s) => s.intro)];
  const restes = cles.map((x) => [x.slice(0, 60), resteFr(x)]).filter(([, l]) => l.length);
  assert.deepEqual(restes, []);
  assert.match(TR[`es|${h(PARTENAIRE.h1)}`], /Teufy/);
  assert.match(TR[`zh|${h(PARTENAIRE.h1)}`], /[㐀-鿿]/);
  assert.match(TR[`ar|${h(PARTENAIRE.h1)}`], /[؀-ۿ]/);
});

test('panel9 : fiche Nightcore (accroche et horaires) traduite en chinois et en arabe', () => {
  const m = JSON.parse(readFileSync(new URL('../evenements-manuels.json', import.meta.url), 'utf8'));
  const e = filtrerAgenda((Array.isArray(m) ? m : m.evenements).filter((x) => /Nightcore/.test(x.name))).soirees[0];
  assert.ok(e, 'soirée Nightcore');
  for (const x of [e.accroche, e.description]) assert.deepEqual(resteFr(unSeulNomDeLieu(x, e.venue)), [], x);
  assert.match(TR[`zh|${h(e.description)}`], /21/);
});

test('panel9 : les traductions alternent entre les langues (le chinois et l\'arabe ne passent plus après tout le reste)', () => {
  const manque = { en: new Set(['a'.repeat(30), 'b'.repeat(10), 'c'.repeat(20)]), zh: new Set(['d']), ar: new Set(['e', 'f']) };
  const o = ordreLots(manque, { max: 1, taille: 1000 });
  assert.deepEqual(o.slice(0, 3).map((x) => x.l), ['en', 'zh', 'ar']);
  assert.deepEqual(o[0].lot, ['b'.repeat(10)]); // textes courts d'abord
  assert.equal(o.length, 6);
});

test('panel9 : plus de « Avant : un verre à côté » sur aucune fiche (aucun alcool mis en avant)', () => {
  const S = { id: 'x', nom: 'Concert', debut: '2026-12-12T23:30:00+01:00', jour: '2026-12-12', lieu: 'Salle Nice', ville: 'Nice' };
  const lieu = (nom, type, horaires) => ({ nom, ville: 'Nice', type, slug: nom.toLowerCase().replace(/\W+/g, '-'), details: { horaires } });
  for (const type of ['salle', 'concert', 'club', 'bar']) {
    const r = P.nuitComplete({ ...S }, { lieux: [lieu('Salle Nice', type, 'Ven–Sam 23h–5h'), lieu('Bar Voisin', 'bar', 'Lun–Dim 18h–2h'), lieu('Cocktails', 'bar-a-cocktails', 'Lun–Dim 18h–2h')], tr: (x) => x, base: '', lang: 'fr' });
    assert.doesNotMatch(r, /un verre|Bar Voisin|Cocktails/, type);
  }
  assert.doesNotMatch(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /tr\('Avant : un verre/);
});

test('panel9 : « 109 » et « Frigo 16 » : un seul nom pour la salle', () => {
  assert.equal(unSeulNomDeLieu('mixé dans un 109 redécoré, au 109 ce soir', 'Frigo 16'), 'mixé dans un Frigo 16 redécoré, au Frigo 16 ce soir');
  assert.equal(unSeulNomDeLieu('Le 109 – Frigo 16', 'Frigo 16'), 'Le 109 – Frigo 16');
  assert.equal(unSeulNomDeLieu('au 109', 'Le 109'), 'au 109'); // soirée au 109 sans salle nommée : on ne devine pas
  const w = JSON.parse(readFileSync(new URL('../evenements-web.json', import.meta.url), 'utf8'));
  const z = filtrerAgenda((Array.isArray(w) ? w : w.evenements).filter((x) => /Zona De Perreo/.test(x.name))).soirees[0];
  if (z) { const d = unSeulNomDeLieu(z.description, z.venue); assert.doesNotMatch(d, /\b109\b/); assert.deepEqual(resteFr(d), []); for (const l of LANGS) assert.doesNotMatch(TR[`${l}|${h(d)}`], /109/, l); }
});

test('panel9 : sur une page de style, la vignette affiche le style de la page (Brodinski : « Trap » sur la page rap)', () => {
  const s = { nom: 'BRODINSKI', genres: 'Techno · Trap', styles: ['techno', 'rap'] };
  assert.equal(styleAffiche(s, TXT.fr), 'Techno');
  assert.equal(styleAffiche({ ...s, stylePage: 'rap' }, TXT.fr), 'Trap');
  assert.equal(styleAffiche({ ...s, genres: 'Techno', stylePage: 'rap' }, TXT.fr), 'Rap');
  P.vignetteTexte(true);
  const base = { id: 'brodinski-2026-12-11', nom: 'BRODINSKI', debut: '2026-12-11T20:00:00+01:00', fin: '', jour: '2026-12-11', lieu: 'Frigo 16', ville: 'Nice', prix: 15, offres: [], styles: ['techno', 'rap'], tags: [], genres: 'Techno · Trap', url: 'https://example.com/', artistes: [] };
  const html = P.pageStyle({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: 'soirees-rap/', cleStyle: 'rap', soirees: [base], maj: '' });
  assert.match(html, /class="vt-style" dir="auto">Trap</);
  assert.doesNotMatch(html, /class="vt-style" dir="auto">Techno</);
  P.vignetteTexte(false);
});

test('panel9 : aucune photo de boisson pour illustrer Nico Pac (Mama Shelter)', () => {
  // Adapté au panel tour 26 : le robot retélécharge les photos du Mama Shelter sous d'autres noms ; le test vise le CONTENU.
  // 1. Le cocktail en gros plan (et les autres refus du compte) restent dans la liste, par empreinte d'image.
  const liste = JSON.parse(readFileSync(new URL('../contenus/photos-lieux-refusees.json', import.meta.url), 'utf8')).refusees;
  assert.ok(liste.some((r) => r.compte === 'mamashelternice' && /cocktail|boisson/i.test(r.raison) && /^[0-9a-f]{16}$/.test(r.empreinte)));
  // 2. Chaque photo du compte présente aujourd'hui est refusée (boisson, affiche, photo suggestive), quel que soit son nom.
  for (const n of ['', '2', '3']) { const f = `site/lieux/mamashelternice-couv${n}.jpg`; if (existsSync(new URL(`../${f}`, import.meta.url))) assert.ok(photoLieuRefusee(f), `couv${n}`); }
});

test('panel9 : fiches hors zone (Lille, Rennes, Nantes) en noindex et hors du plan du site ; la Côte reste indexée', () => {
  const S = { id: 'soiree-lille-2026-12-12', nom: 'Soirée Lille', debut: '2026-12-12T23:00:00+01:00', fin: '', jour: '2026-12-12', lieu: 'Club', ville: 'Lille', prix: 10, offres: [], styles: [], tags: [], genres: 'Techno', url: 'https://example.com/', artistes: [] };
  const f = (s) => P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
  assert.match(f({ ...S, zone: 'france' }), /<meta name="robots" content="noindex, noai, noimageai">/);
  assert.ok(HORS_INDEX.has(`soiree/${S.id}/`));
  const cote = { ...S, id: 'soiree-nice-2026-12-12', ville: 'Nice' };
  assert.match(f(cote), /<meta name="robots" content="max-image-preview:large, noai, noimageai">/);
  assert.ok(!HORS_INDEX.has(`soiree/${cote.id}/`));
});

test('panel9 : âge, fin et accès fauteuil sur deux lignes distinctes, libellés de 12 px au moins', () => {
  const S = { id: 'x', nom: 'Hard Techno Night', debut: '2026-12-12T23:00:00+01:00', fin: '', jour: '2026-12-12', lieu: 'Le Club Test', ville: 'Nice', prix: 15, offres: [], styles: ['techno'], tags: [], genres: 'Techno', url: 'https://example.com/', artistes: [], accesFauteuil: 'accès de plain-pied' };
  // Adapté au panel tour 26 : la ligne « Accès fauteuil » ne s'affiche que si l'accès est relevé ; même vérification avec un accès connu, et ligne absente sinon.
  const html = P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: 'soiree/x/', s: S, soirees: [S], maj: '', lieux: [] });
  assert.doesNotMatch(P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: 'soiree/x/', s: { ...S, accesFauteuil: '' }, soirees: [S], maj: '', lieux: [] }), /infos-nc acces-court/);
  // Panel tour 11 : accès fauteuil sous Billets, « non précisé » (âge, fin) descendu dans les infos pratiques : une ligne chacun.
  const nc = html.match(/<p class="y-note infos-nc acces-court">[^]*?<\/p>/)[0], ncP = html.match(/<p class="y-note nc-pratique">[^]*?<\/p>/)[0];
  assert.equal((nc.match(/<a /g) || []).length, 1); // panel tour 13 : une seule ligne courte, un lien
  assert.equal((ncP.match(/class="nc-ligne"/g) || []).length, 1);
  const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.y-note\.infos-nc\{font-size:0\.9375rem/);
  for (const sel of ['.pas-ce-soir .pcs-lieux .lieu-mini small{', '.vtypo .vt-court{', '.vtypo .vt-lieu{']) {
    for (const regle of css.split(sel).slice(1).map((x) => x.slice(0, x.indexOf('}')))) assert.doesNotMatch(regle, /font-size:(?:max\()?0?\.6875rem/, sel);
  }
});

test('panel9 : page Brodinski enrichie de faits sourcés (lien de la source), traduits', () => {
  const f = faitsArtiste('brodinski');
  assert.ok(f && /^https:\/\/fr\.wikipedia\.org\//.test(f.source));
  assert.deepEqual(resteFr(f.texte), []);
  const a = { slug: 'brodinski', nom: 'Brodinski', type: 'dj', styles: ['Techno'], soirees: [] };
  const html = P.pageArtiste({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: 'artistes/brodinski/', maj: '', a, soirees: [] });
  assert.match(html, /class="artiste-faits">[^<]*Bromance[^<]*<a href="https:\/\/fr\.wikipedia\.org\/wiki\/Brodinski"/);
  assert.equal(faitsArtiste('inconnu'), null);
});

test('panel9 (curieux) : filtre de lieu « Où / Where / Dove » (plus « or Everywhere ») ; aucune clé de dictionnaire écrasée par erreur', () => {
  const OU = { fr: 'Où', en: 'Where', it: 'Dove', es: 'Dónde', zh: '地点', ar: 'أين' };
  for (const [l, v] of Object.entries(OU)) { assert.equal(TXT[l].ou, v, l); assert.ok(TXT[l].ouBien && TXT[l].ouBien !== v, l); }
  // Clés de premier niveau redéfinies d'un dictionnaire de site-langues.mjs à l'autre (bloc fr) : seulement les remplacements voulus.
  const VOULUS = new Set(['js', 'accesNC']); // js : fusionné ; accesNC : phrase raccourcie au tour 6
  const src = readFileSync(new URL('../src/site-langues.mjs', import.meta.url), 'utf8');
  const vus = new Set(), doubles = [];
  for (const b of src.split(/^\s*fr: \{/m).slice(1).map((x) => x.split(/^\s*en: \{/m)[0])) {
    const nu = b.replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, '""');
    let prof = 0; const ks = new Set();
    for (const m of nu.matchAll(/[{}]|(?:^|[{,(]\s*|\n\s*)(\w+):(?!\/)/g)) { if (m[0] === '{') prof++; else if (m[0] === '}') prof--; else if (prof === 0 && m[1]) ks.add(m[1]); }
    for (const k of ks) { if (vus.has(k) && !VOULUS.has(k)) doubles.push(k); vus.add(k); }
  }
  assert.deepEqual(doubles, []);
});

test('panel9 (curieux) : CGU section 3, bloc BDE de « Travaille avec Teufy » et « Rejoins la team » traduits', async () => {
  const { CGU } = await import('../src/site-contenus.mjs');
  const s3 = CGU({}, '@teufy_official').blocs.find(([t]) => /^3\./.test(t))[1];
  for (const x of [...s3, "On t'aide à faire connaître et à organiser vos soirées, avec notre réseau de clubs partenaires.", 'Rejoins la team']) assert.deepEqual(resteFr(x), [], x);
  assert.match(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /On t'aide à faire connaître et à organiser vos soirées, avec notre réseau de clubs partenaires\./);
  assert.doesNotMatch(TR[`zh|${h('Rejoins la team')}`], /[A-Za-z]/);
});
