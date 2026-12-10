// 08/12/2026 : panel critique simulé, tour 5 (lot « site5 ») : carte texte activée (affiche typographique dans la DA),
// vraie photo du lieu avant tout, /a-propos/ traduit et honnête, arabe (fragments de gauche à droite isolés), accès fauteuil,
// pages Presse et Contact, heure de fin, héros hors sujet retirés, premier écran du téléphone, bandeau de langue sans
// décalage, cibles de 24 px, pages artistes factuelles, styles (programmes de lieu, styles du web).
// Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pourTests as P, ligneAcces, styleAffiche, teinteCarteTexte, PAS_ANNONCEE, SCRIPT_LANGUE, peutRecevoirAffiche, gardeAffichePartagee, NC_PRATIQUE } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const TR = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const tr = (x) => x;
const S = { id: 'essai', nom: 'Hard Techno Night', debut: '2026-12-12T23:00:00+01:00', fin: '', jour: '2026-12-12', lieu: 'Le Club Test', ville: 'Nice', adresse: '', prix: 15, offres: [], styles: ['techno'], tags: [], genres: 'Techno', url: 'https://shotgun.live/fr/events/hard-techno-night', filtreVille: 'nice', zone: 'cote', artistes: [], instagram: '' };
const T = { directeur: 'X', nbPartenaires: '200' };
const fiche = (s = S, lang = 'fr') => P.pageSoiree({ lang, t: TXT[lang], tr, base: '../../', compte: '@teufy_official', T, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&#39;');
const main = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const ETRANGERES = LANGUES.filter((l) => l !== 'fr');

test('panel5 : carte texte activée dans la config du site', () => {
  assert.equal(config.site.vignette_texte, true);
});

test('panel5 : carte texte = affiche typographique (style en grand, date, nom, lieu), teinte selon le style, 6 langues', () => {
  P.vignetteTexte(true);
  P.photosLieux([]);
  try {
    for (const l of LANGUES) {
      const v = P.vignette(S, '', TXT[l], l);
      assert.match(v, /class="vignette vignette-typo vtypo vt-nuit vt-c[12]"/, l);
      assert.match(v, /<span class="vt-style" dir="auto">Techno<\/span>/, l);
      assert.match(v, /<span class="vt-nom" dir="auto">Hard Techno Night<\/span>/, l);
      assert.match(v, /class="vt-lieu"><span dir="auto"(?: data-ville="[^"]*")?>Le Club Test/, l); // panel tour 21 : ville à part pour la petite vignette
      assert.match(v, /class="vt-date">[^<]*12/, l);
      assert.doesNotMatch(v, /Illustration|decors\//, l);
    }
    assert.match(P.vignette(S, '', TXT.fr, 'fr'), /class="vt-date">[^<]*[Ss]amedi 12 décembre/);
    // La carte d'agenda l'utilise aussi (date et ville déjà sur l'affiche : pastilles masquées par la feuille de style).
    assert.match(P.carte(S, { t: TXT.fr, base: '', lang: 'fr' }), /vtypo/);
    assert.match(css, /\.carte \.affiche:has\(>\.vtypo\) \.date/);
  } finally { P.vignetteTexte(false); }
  assert.equal(teinteCarteTexte(S), 'nuit');
  assert.equal(teinteCarteTexte({ ...S, styles: ['house'] }), 'corail');
  assert.equal(teinteCarteTexte({ ...S, styles: ['rap'], genres: 'Rap' }), 'creme');
  assert.equal(styleAffiche({ ...S, genres: 'Club · Afro House' }, TXT.fr, 'fr'), 'Afro House', '« Club » n\'est pas un style');
  assert.equal(styleAffiche({ ...S, genres: '', styles: [] }, TXT.fr, 'fr'), 'Soirée');
  for (const t of ['nuit', 'corail', 'creme']) assert.match(css, new RegExp(`\\.vt-${t}\\{`));
  assert.match(css, /\[dir=rtl\][^{]*\.vt-style/);
  assert.match(css, /orientation:\s?landscape/, 'mise en page 16:9');
});

test('panel5 : une vraie photo du lieu passe avant la carte texte ; une photo non relue ou une affiche, jamais', () => {
  P.vignetteTexte(true);
  try {
    assert.equal(P.photoVraieDuLieu({ ...S, lieu: 'Lieu Inconnu Zzz' }), '');
    assert.match(P.vignette({ ...S, lieu: 'Lieu Inconnu Zzz' }, '', TXT.fr, 'fr'), /vtypo/);
  } finally { P.vignetteTexte(false); }
  // Adapté au panel tour 26 : plus strict que « relue pas une affiche » : seulement une photo vérifiée à l'œil (ni alcool ni texte daté).
  assert.match(site, /return photoLieuPourSoiree\(x\); \};/, 'seulement une photo vérifiée');
  assert.match(site, /if \(!VIGNETTE_TEXTE \|\| pv\) return vignetteIllustration/);
});

test('panel5 : /a-propos/ : étapes de la méthode traduites, rien de faux (« page officielle » de chaque soirée)', () => {
  const m = site.slice(site.indexOf('const METHODE = ['), site.indexOf('];', site.indexOf('const METHODE = [')));
  const textes = [...m.matchAll(/\['([^']+)', "([^"]+)"\]/g)].flatMap((x) => [x[1], x[2]]);
  assert.equal(textes.length, 6);
  for (const x of textes) for (const l of ETRANGERES) assert.ok(TR[`${l}|${h(x)}`], `${l} : ${x}`);
  assert.doesNotMatch(m.split('\n').filter((x) => !x.trim().startsWith('//')).join('\n'), /renvoie à sa page officielle/);
});

test('panel5 : accroche du haut de page sans promesse exagérée, 6 langues ; plus de « mis à jour en direct »', () => {
  for (const l of LANGUES) {
    const p = TXT[l].heroP(42);
    assert.match(p, /42/, l);
    assert.doesNotMatch(p, /officiel|official|ufficial|oficial|官方|رسمي|toutes|every|ogni|todas/i, l);
  }
  assert.doesNotMatch(site, /mis à jour en direct/);
});

test('panel5 : recherche sans résultat : un seul message, textes traduits envoyés au script', () => {
  assert.match(site, /pasDeSoireeMais: t\.pasDeSoireeMais/);
  assert.match(site, /pasAnnoncee: PAS_ANNONCEE\[lang\] \|\| PAS_ANNONCEE\.fr/);
  assert.match(app, /!visibles \? ''/, 'compteur vide quand le message « aucun résultat » est montré');
});

test('panel5 : « Ce soir » : jamais de titre de groupe vide, « Pas de soirée annoncée » en 6 langues', () => {
  for (const l of LANGUES) assert.ok(PAS_ANNONCEE[l], l);
  assert.match(app, /T\.pasAnnoncee/);
});

test('panel5 : arabe : codes promo, réductions et comptes isolés de gauche à droite', () => {
  assert.match(site, /<p class="code-ligne"><b dir="ltr">/);
  assert.match(site, /<span class="promo" dir="ltr">/);
  assert.match(site, /<em dir="ltr">@\$\{compteCoupable\(s\.instagram\)\}<\/em>/); // panel tour 8 : coupé proprement après « _ »
});

test('panel5 : accès fauteuil dit honnêtement (pas encore relevé, appeler le lieu) ; heure de fin « non précisée »', () => {
  assert.equal(TXT.fr.accesNC, 'pas encore relevé par Teufy'); // tour 6 : ligne regroupée, moyen de contact à côté
  for (const l of LANGUES) {
    assert.ok(TXT[l].accesNC && TXT[l].finSoiree && TXT[l].finNC, l);
    const m = main(fiche(S, l));
    // Adapté au panel tour 26 : la ligne « Accès fauteuil » ne s'affiche que si l'accès est relevé ; même vérification avec un accès connu, et ligne absente sinon.
    assert.doesNotMatch(m, /acces-court/, l);
    assert.match(ligneAcces(S, { t: TXT[l], lang: l }), new RegExp(`<span class="acces-etat" id="acces-etat">${TXT[l].accesFauteuil}[\\s\\u00a0]?[:：][\\s\\u00a0]?${TXT[l].accesNC}</span>`), l); // panel tour 14 : état visible et lu
    assert.ok(m.replace(/\u00a0/g, ' ').includes(esc(NC_PRATIQUE[l].fin)), l); // panel tour 15 : « Heure de fin : non précisée »
  }
});

test('panel5 : pages Presse et Contact : e-mail officiel seulement (pas d\'adresse postale), liées dans le pied de page', () => {
  for (const l of LANGUES) for (const quoi of ['presse', 'contact']) {
    const p = P.pagePresseContact({ lang: l, t: TXT[l], base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: `${quoi}/`, maj: '', quoi });
    assert.match(main(p), /href="mailto:teufy\.app@gmail\.com/, `${l} ${quoi}`);
    assert.doesNotMatch(main(p), /\b\d{5}\b|rue |avenue /i, `${l} ${quoi} : pas d'adresse postale`);
  }
  assert.match(site, /ajoute\('presse\/'/);
  assert.match(site, /ajoute\('contact\/'/);
  assert.match(site, /href="\$\{accueil\}presse\/"/);
  assert.match(site, /href="\$\{accueil\}contact\/"/);
});

test('panel5 : héros hors sujet retirés (festivals, manger tard, activités)', () => {
  assert.match(site, /sansCollage = cleS === 'activites'/);
  assert.match(site, /seules: true \/\* panel tour 5 : jamais d'affiches d'autres soirées/);
  assert.match(site, /seules: true \/\* panel tour 5 : plus d'affiches de club en tête d'une page sur la nourriture/);
});

test('panel5 : téléphone : une soirée visible au premier écran, affiches du haut de l\'accueil chargées tout de suite', () => {
  assert.match(css, /\.hero\.avec-prochaines \.collage\{display:none\}/);
  assert.doesNotMatch(site.slice(site.indexOf('hp-soiree'), site.indexOf('hp-soiree') + 600), /loading="lazy"/);
  assert.match(site, /hp-soiree[\s\S]{0,600}loading="eager"/);
});

test('panel5 : bouton « manger après » dans la charte (corail, plus de vert) ; liens du pied de page de 24 px', () => {
  const r = css.slice(css.lastIndexOf('.sugg-apres'));
  assert.doesNotMatch(r.slice(0, 400), /--live|#3DFF8A|green/i);
  assert.match(css, /footer p a\{[^}]*min-height:24px/);
});

test('panel5 : bandeau de langue sans décalage de la page (place réservée, script autorisé par la CSP)', () => {
  const hash = createHash('sha256').update(SCRIPT_LANGUE).digest('base64');
  assert.ok(hash.length > 20);
  assert.match(site, /'sha256-\$\{HASH_LANGUE\}'/);
  assert.match(site, /<div class="pl-place"><\/div>/);
  assert.match(css, /html\.pl \.pl-place\{display:block;min-height:\d+px\}/);
  assert.match(app, /\.pl-place/);
});

test('panel5 : pages artistes : présentation tirée des données, jamais la phrase toute faite', () => {
  const a = { nom: 'DJ Test', styles: ['Techno'], soirees: ['x', 'y'] };
  const liste = [{ ...S, id: 'x' }, { ...S, id: 'y', lieu: 'Autre Club', debut: '2026-12-19T23:00:00+01:00' }];
  const fr = P.presentationArtiste(a, liste, TXT.fr, 'fr');
  assert.match(fr, /^DJ Test joue au Le Club Test|^DJ Test joue à Le Club Test|^DJ Test joue au Club Test/);
  assert.match(fr, /samedi 12 décembre/);
  assert.match(fr, /Techno/);
  assert.match(fr, /Autre Club/);
  for (const l of LANGUES) {
    const p = P.presentationArtiste(a, liste, TXT[l], l);
    assert.ok(p.includes('Le Club Test'), l);
    assert.doesNotMatch(p, /désemplisse|ramène ta bande/, l);
  }
  assert.equal(P.presentationArtiste(a, [], TXT.fr, 'fr'), '');
});

test('panel5 : styles : « platines » n\'est pas latino ; styles venus seulement du web passent après le nom et le texte', () => {
  assert.ok(!P.styleDe({ name: 'Nightcore X-Mas', tags: [], description: 'Aux platines toute la nuit' }).includes('latino'));
  assert.deepEqual(P.styleDe({ name: 'Techno Night', tags: ['Latino'], styles_web: true, description: '' }), ['techno']);
  // Directeur, 10/12/2026 : plus de « dernier recours » aux étiquettes de la recherche web : style vu sur la fiche, sinon aucun.
  assert.deepEqual(P.styleDe({ name: 'Soirée X', tags: ['Reggaeton'], styles_web: true, description: '' }), []);
});

test('panel5 : programme du lieu ou image partagée (affiche_non_specifique) : jamais remis comme affiche', () => {
  const s = { nom: 'X-Mas Party by Nightcore', afficheNonSpecifique: true };
  assert.equal(peutRecevoirAffiche(s), false);
  assert.equal(peutRecevoirAffiche({ nom: 'Autre' }), true);
  assert.equal(gardeAffichePartagee(s, s, () => true), false, 'ni gardée, ni « au programme »');
  const g = { nom: 'Y' };
  assert.equal(gardeAffichePartagee(g, g, () => false), true);
  assert.match(site, /affiche: e\.affiche_non_specifique === true \? '' : /);
});
