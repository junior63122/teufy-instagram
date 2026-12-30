// Panel tour 8 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  pourTests as P, ordreDuJour, aBilletterie, brutesParId, soireesProches, pageAncienneFiche, compteCoupable, lienOrganisateur,
  LIB_BANDEAU, sansRacolage, SCRIPT_PCS, placePasCeSoir, morceauxStyles, stylesLangue, heureNuit, ageDuTexte, precisionMinuit,
  adressesDesLieux, adresseDuLieu, DISPO_OFFRE, boutonOrga, LIB_BILLETTERIE_ORGA, siteArtiste, RE_DIALECTE_AR, traductionValable,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css');
const TR = JSON.parse(lireF('contenus/traductions.json'));
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', ...o });

test('panel8 (revu au tour 9) : dans un même jour, ordre des heures ; à heure égale, les soirées avec Billets d\'abord', () => {
  const l = [S({ id: 'a', debut: '2026-12-31T17:00:00Z' }), S({ id: 'b', url: 'https://shotgun.live/fr/events/x' }), S({ id: 'c', url: 'https://www.instagram.com/p/x/' }), S({ id: 'd', url: 'https://dice.fm/event/y' })];
  assert.deepEqual(ordreDuJour(l).map((x) => x.id), ['a', 'b', 'd', 'c']);
  assert.equal(aBilletterie(l[2]), false);
  assert.match(site, /for \(const l of Object\.values\(parJour\)\) l\.splice\(0, l\.length, \.\.\.espacerMemesAffiches\(ordreDuJour\(l, \{ reservablesDabord, afficheDabord \}\)\)\)/); // panel tour 13 : jamais deux fois la même image de suite
  // Ordinateur : haut des pages d'agenda compacté (au moins une soirée au premier écran en 1440x900).
  assert.match(css, /@media\(min-width:980px\)\{\s*\.hero\.court:has\(~\.agenda\)\{padding-top:22px/);
});

test('panel8 : page de soirée retirée : nom dans le titre et le h1, même ville seulement, même lieu d\'abord', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const soirees = [S({ id: 'cannes', ville: 'Cannes', lieu: 'Gare Croisette', debut: '2026-12-11T22:00:00Z' }), S({ id: 'nice-autre', lieu: 'Autre bar', debut: '2026-12-11T22:00:00Z', styles: ['house'] }),
    S({ id: 'nice-meme-lieu', lieu: 'Le Dix-Huit', debut: '2026-12-20T22:00:00Z', styles: ['house'] })];
  assert.deepEqual(soireesProches({ soirees, id: 'x', ville: 'Nice', lieu: 'Le Dix-Huit', styles: ['techno'], now }).map((x) => x.id), ['nice-meme-lieu', 'nice-autre']);
  for (const l of LANGUES) {
    const r = pageAncienneFiche({ lang: l, rel: '../../', id: 'afterwork-06-nice-2026-12-16', nom: 'Afterwork 06', ville: 'Nice', soirees, now }).replace(/\u00a0/g, ' ');
    const t = TXT[l].retireeNom('Afterwork 06').replace(/'/g, /^(fr|en|it|es)$/.test(l) ? '’' : '&#39;');
    assert.ok(r.includes(`<h1>${t}</h1>`), l);
    assert.ok(r.includes(`<title>${t}, Nice | Teufy</title>`), `${l} titre`); // tour 9 : le lieu aussi
    assert.doesNotMatch(r, /soiree\/cannes\//, l);
  }
  // Nom perdu d'une reconstruction à l'autre : relu dans les soirées brutes des sources (même identifiant).
  const b = brutesParId([{ name: 'Afterwork 06 (Nice)', start: '2026-12-16T18:00:00+01:00', city: 'Nice', venue: 'Le Bar' }]);
  assert.deepEqual(b.get('afterwork-06-nice-2026-12-16'), { nom: 'Afterwork 06 (Nice)', ville: 'Nice', lieu: 'Le Bar' });
  assert.match(site, /const b = brutes\.get\(x\.replace/);
});

test('panel8 : carte texte avec le nom de la soirée ; compte de l\'organisateur coupé proprement', () => {
  assert.doesNotMatch(css, /\.affiche-fiche \.vtypo \.vt-nom\{display:none\}/);
  assert.equal(compteCoupable('ledixhuit_nice'), 'ledixhuit_<wbr>nice');
  assert.equal(compteCoupable('a.b_c'), 'a.<wbr>b_<wbr>c');
  assert.match(css, /\.orga-txt b,\.orga-txt em\{white-space:normal;text-overflow:clip;overflow-wrap:break-word\}/);
  // Adapté au panel tour 26 : le compte coupé proprement apparaît avec le nom lisible de l'organisateur (jamais le @ seul comme nom).
  const m = P.carteOrga(S({ instagram: 'ledixhuit_nice', organisateur: 'Le Dix-Huit' }), { t: TXT.fr });
  assert.match(m, /@ledixhuit_<wbr>nice/);
});

test('panel8 : « Tu organises cette soirée ? » préremplit le formulaire Partenaires (nom, date, billetterie) et y amène', () => {
  const l = lienOrganisateur({ t: TXT.fr, base: '../../', s: S({ nom: 'Ben & Co', jour: '2026-12-12', url: 'https://shotgun.live/fr/events/ben' }) });
  assert.match(l, /href="\.\.\/\.\.\/partenaires\/\?soiree=Ben\+%26\+Co&amp;date=2026-12-12&amp;billetterie=https%3A%2F%2Fshotgun\.live%2Ffr%2Fevents%2Fben&amp;ville=Nice(?:&amp;motif=fiche)?#contact"/); // panel tour 24 : « Corrige la fiche » ajoute le motif présélectionné, en dernier
  assert.doesNotMatch(lienOrganisateur({ t: TXT.fr, s: S({ url: 'https://www.instagram.com/p/x/' }) }), /billetterie=/);
  assert.match(app, /mettre\('soiree', \(q\.get\('soiree'\) \|\| ''\)\.slice\(0, 120\)\)/);
  assert.match(app, /\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/\.test\(q\.get\('date'\)/);
  assert.match(app, /document\.getElementById\('contact'\)\?\.scrollIntoView\(\{ block: 'start' \}\)/);
});

test('panel8 : accessibilité : bandeau dans un repère, animations limitées, liens de 24 px sur /presse/ et /contact/', () => {
  const g = P.gabarit({ lang: 'fr', t: TXT.fr, titre: 'x', description: 'x', chemin: 'x/', base: '', corps: '', compte: '@teufy_official' });
  if (/bandeau-saison/.test(g)) assert.match(g, /<aside class="bandeau-zone" aria-label="À la une"><a class="bandeau-saison/);
  for (const l of LANGUES) assert.ok(LIB_BANDEAU[l], l);
  for (const sel of ['.hero-deco span', '.orga-puce', 'img.hero-photo', '.piste']) assert.ok(css.includes(`${sel}{animation-iteration-count:`), sel);
  assert.match(css, /\.page-presse a\.lien,\.page-contact a\.lien\{display:inline-block;padding-block:2px;min-height:24px/);
});

test('panel8 : accueil : accroche jamais coupée, place réservée au bloc « Pas de soirée ce soir » (CLS), formulations neutres', () => {
  assert.match(css, /\.hero\.court\.hero-affiches:has\(~\.agenda\) \.hero-texte>p:not\(\.etiquette\)\{-webkit-line-clamp:2\}/);
  assert.equal(sansRacolage('Une semaine de folie à la Gare Maritime : tout gratuit à Cannes !'), 'Une semaine à la Gare Maritime : tout gratuit à Cannes.');
  assert.equal(sansRacolage('Soirée de rêve, de folie.'), 'Soirée.');
  assert.equal(sansRacolage('Gratuit, sans réservation.'), 'Gratuit, sans réservation.');
  assert.match(site, /accroche: unSeulNomDeLieu\(sansRacolage\(propreTexte\(e\.accroche\)\), e\.venue\)/);
  // Place réservée : script en ligne autorisé par son empreinte, mêmes règles que site/app.js.
  const hash = createHash('sha256').update(SCRIPT_PCS).digest('base64');
  assert.match(site, /'sha256-\$\{HASH_PCS\}'/); assert.ok(hash.length > 20);
  const now = new Date('2026-12-09T10:00:00Z');
  const p = placePasCeSoir([S({ jour: '2026-12-09', debut: '2026-12-09T21:00:00Z' }), S({ jour: '2026-12-10', debut: '2026-12-10T11:00:00Z' })], now);
  assert.match(p, /<div id="pcs-place" class="pcs-place" data-soirs="2026-12-09@\d+"><\/div><script>/);
  // Le script réserve la place seulement sans soirée du soir non finie.
  const essai = (soirs, n) => { const el = { className: 'pcs-place', getAttribute: () => soirs }; const D = Date; globalThis.document = { getElementById: () => el };
    const now0 = D.now; D.now = () => n; try { new Function(SCRIPT_PCS)(); } finally { D.now = now0; delete globalThis.document; } return el.className; };
  assert.equal(essai(`2026-12-09@${Date.parse("2026-12-09T21:00:00Z") / 6e4}`, Date.parse('2026-12-09T10:00:00Z')), 'pcs-place');
  assert.equal(essai('', Date.parse('2026-12-09T10:00:00Z')), 'pcs-place pcs-reserve');
  assert.match(app, /const place = document\.getElementById\('pcs-place'\); if \(place\) place\.replaceWith\(p\)/);
  assert.match(app, /if \(!avecBloc\) document\.getElementById\('pcs-place'\)\?\.remove\(\)/);
  assert.match(css, /\.pcs-place\.pcs-reserve\{display:block;min-height:700px\}/);
});

test('panel8 : traductions : plus de « Électro » à l\'étranger, marque « Teufy » en chinois, arabe standard, heures de nuit par langue', () => {
  assert.deepEqual(morceauxStyles('Électro · Soirées à thème (années 80, tropical, fluo, déguisées)'), ['Électro', 'Soirées à thème (années 80, tropical, fluo, déguisées)']);
  assert.deepEqual(morceauxStyles('Techno, House'), ['Techno', 'House']);
  for (const x of ["Électro (DJ du déjeuner à l'après-dîner)", 'Électro tropicale (électro et sonorités latino) par les DJ résidents', 'Électro (soirées KLUB de mai 2026 : Black Coffee, Adriatique, Peggy Gou…)'])
    for (const l of ['en', 'it', 'es', 'zh', 'ar']) { const v = TR[`${l}|${h(x)}`]; assert.ok(v && !/Électro/.test(v), `${l} ${x}`); assert.equal(traductionValable(l, x, v), true, `${l} ${x}`); }
  assert.equal(stylesLangue('House · Électro', 'en'), 'House · Electro');
  assert.match(site, /genres: genresLangue\(\(s\.genres \|\| ''\)\.split/); // image de partage
  assert.match(site, /genre: a\.styles\.map\(\(x\) => genresLangue\(x, lang\)\)/); // données structurées des artistes
  // Marque : jamais « Teufi » ni « Tufy » dans une traduction.
  assert.deepEqual(Object.entries(TR).filter(([, v]) => /Teufi(?![a-z])|Tufy/.test(v)).map(([k]) => k), []);
  assert.match(site, /lang === 'zh' \? '，' : lang === 'ar' \? '، ' : ', '/);
  // Arabe standard : À propos, CGU, Partenaires.
  assert.equal(TR['ar|b69e9b179686'], 'نحن نسهر، ونختار، <em>وأنت تستمتع بالأجواء.</em>');
  assert.equal(TR['ar|151d7f62dd19'], 'شروط <em>الاستخدام</em> العامة');
  assert.equal(TR['ar|914b4e0b6699'], 'كيف <em>تموّل</em> Teufy نفسها');
  for (const k of ['ar|36452bfae568', 'ar|42c1f601cd92', 'ar|a296d2bdb4d1', 'ar|408090cac332', 'ar|c346cefffbde', 'ar|b6b21ec2077d']) assert.doesNotMatch(TR[k], RE_DIALECTE_AR, k);
  for (const w of ['شوف', 'لمين', 'بنعدّلها', 'احنا', 'بيموّل']) assert.ok(RE_DIALECTE_AR.test(`كلمة ${w} هنا`), w);
  // /manger-tard/ : heures au format de la langue, titre de ville détaché de la phrase des sources.
  assert.equal(heureNuit(2, 'fr'), '2 h'); assert.equal(heureNuit(2, 'en'), '2 am'); assert.equal(heureNuit(5, 'en', true), '5 am or later');
  assert.equal(heureNuit(3, 'it'), '3:00'); assert.equal(heureNuit(4, 'zh'), '凌晨4点');
  assert.match(site, /\[120, heureNuit\(2, lang\)\]/);
  assert.match(css, /\.tard-page \.avert\{margin-bottom:24px\}/);
});

test('panel8 : recherche sans résultat : pistes (Ce soir, Toutes les soirées, styles) en 6 langues', () => {
  assert.match(app, /const PISTES_RECHERCHE = \{ fr: \['Ce soir', 'Toutes les soirées'/);
  for (const l of LANGUES) assert.match(app, new RegExp(`${l}: \\['[^']+', '[^']+', '[^']+', '[^']+'\\]`), l);
  assert.match(app, /pi\.id = 'pistes-res'/);
  assert.match(app, /lienLang\('ce-soir\/'\)/);
});

test('panel8 : âge lu dans le texte (« 18+ », « interdite aux mineurs »), minuit précisé sur la fiche (6 langues)', () => {
  assert.equal(ageDuTexte('Dress code club, 18+'), 18);
  assert.equal(ageDuTexte('Soirée interdite aux mineurs'), 18);
  assert.equal(ageDuTexte('Réservée aux plus de 21 ans'), 21);
  assert.equal(ageDuTexte('Ouvert de 18 à 23h, entrée 20 €'), null);
  assert.match(site, /age_min: ageMinSoiree\(e\.age_min\) \?\? ageDuTexte\(/);
  // Âge connu : plus de « âge minimum non précisé ».
  const f = P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: {}, chemin: 'soiree/essai-2026-12-31/', s: { ...S({ age_min: 18 }), fin: '', artistes: [], autres_dates: [] }, soirees: [], maj: '', lieux: [] });
  assert.match(f, /<dt>Âge minimum<\/dt><dd>18\+<\/dd>/);
  assert.doesNotMatch(f, new RegExp(TXT.fr.ncAge));
  const t = (loc) => ({ locale: loc });
  assert.equal(precisionMinuit({ debut: '2026-12-12T23:59:00+01:00' }, t('fr-FR')), ' (nuit du 12 au 13)');
  assert.equal(precisionMinuit({ debut: '2026-12-13T00:00:00+01:00' }, t('en-GB')), ' (night of 12 to 13)');
  assert.equal(precisionMinuit({ debut: '2026-12-12T23:00:00+01:00' }, t('fr-FR')), '');
  for (const l of LANGUES) assert.ok(precisionMinuit({ debut: '2026-12-31T23:59:00+01:00' }, { locale: TXT[l].locale }).includes('31'), l);
  assert.match(site, /\$\{esc\(dateLongue\(s\.debut, t\)\)\}\$\{esc\(heureFiche\(s, t\)\)\}/);
});

test('panel8 : données structurées : adresse du lieu reprise quand on l\'a, disponibilité seulement si relevée', () => {
  const c = adressesDesLieux([{ nom: 'High Club', adresse: '45 Promenade des Anglais, 06000 Nice' }, { nom: 'Le Six', adresse: 'Nice' }]);
  assert.equal(c.size, 1);
  assert.equal(adresseDuLieu({ lieu: 'High Club' }, c), '45 Promenade des Anglais, 06000 Nice');
  assert.equal(adresseDuLieu({ lieu: 'High Club, 45 Prom. des Anglais, 06000 Nice' }, c), '45 Prom. des Anglais, 06000 Nice');
  assert.equal(adresseDuLieu({ lieu: 'Le Six' }, c), '');
  assert.match(site, /\|\| adresseDuLieu\(s\);/);
  const j = P.jsonEvent(S({ offres: [{ url: 'https://shotgun.live/fr/events/x', prix: 10 }, { url: 'https://dice.fm/event/y', prix: 12, disponibilite: 'complet' }] }), 'fr');
  assert.equal(j.offers[0].availability, undefined); // jamais supposée
  assert.equal(j.offers[1].availability, DISPO_OFFRE.complet);
});

test('panel8 : lot données branché : photos de lieu refusées, une photo par soirée, billetterie de l\'organisateur, site des artistes', () => {
  assert.match(site, /import \{ photoLieuRefusee,(?: \w+,)* unePhotoParSoiree \} from '\.\/photos-lieux\.mjs'/);
  // Adapté au panel tour 26 : la photo d'une soirée doit être non refusée ET vérifiée à l'œil (photoLieuPourSoiree), plus seulement relue.
  assert.match(site, /!photoLieuRefusee\(x\) && photoLieuPourSoiree\(x\)/);
  assert.match(site, /unePhotoParSoiree\(soirees, \{ refusee: \(f\) => !photoLieuPourSoiree\(f\), autres:/);
  assert.match(site, /\|\| photoLieuRefusee\(x\)\) return false;/); // panel tour 12 : contrôle regroupé dans photoRelue
  const s = S({ billetterieOrga: { url: 'https://shotgun.live/fr/venues/le-club', compte: 'leclub' } });
  for (const l of LANGUES) assert.match(boutonOrga(s, l), /class="lien-orga"/, l); // libellé honnête : voir panel9-site.test.mjs
  assert.equal(boutonOrga({ ...s, url: 'https://dice.fm/event/x' }, 'fr'), ''); // jamais à côté de vrais billets
  assert.match(site, /<p class="fiche-cle-actions">\$\{boutonBillets\(s, t, \{ L \}\)\}\$\{boutonOrga\(s, lang\)\}<\/p>\$\{ligneSource\(s, lang\)\}\$\{sousBillets\}/);
  assert.match(site, /billetterieOrga: \/\^https/);
  assert.equal(siteArtiste('https://linktr.ee/UgoPuccinelli'), 'https://linktr.ee/UgoPuccinelli');
  assert.equal(siteArtiste('http://x.com'), ''); assert.equal(siteArtiste('javascript:alert(1)'), '');
  assert.match(site, /site: siteArtiste\(x\.site\)/);
});
