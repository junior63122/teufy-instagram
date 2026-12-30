// 08/12/2026 (panel critique simulé, tour 2, lot « site2 ») : bandeau de langue au-dessus de la barre Billets, accueil un soir
// sans soirée, date de création, noms courts, abonnés en chinois, fiche sans doublons, accessibilité, recherche (étudiants,
// chinois, arabe), page Partenaires honnête et en arabe standard, menu « Organisateurs » sur téléphone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pourTests as P, nomCourtCarte, abonnesCompact, prepLieu, prixAffiche, menuCourt, lieuxSoirAccueil, horairesLangue } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';
import { PAGES_LEGALES, PARTENAIRE, dateFondation } from '../src/site-contenus.mjs';

const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const TR = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
const CONFIG = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { htmlPasCeSoir, versLatin, accordArabe, raccourcisRecherche, lieuxOuvertsSource };`)();
const echap = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const t = TXT.fr, tr = (x) => x;
const S = { id: 'essai', nom: 'Hard Techno Night', debut: '2026-12-12T23:00:00+01:00', fin: '', jour: '2026-12-12', lieu: "L'Antre", ville: 'Nice', adresse: '', prix: null, offres: [], styles: ['techno'], tags: [], genres: 'Techno', url: '', filtreVille: 'nice', zone: 'cote' };
const fiche = (s = S) => { const html = P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] }); return html.slice(html.indexOf('<main')); };

test('nom court des cartes : on ne coupe pas « Saint-Tropez » ni « Le Dix-Huit »', () => {
  assert.equal(nomCourtCarte({ nom: 'Nouvel An à Saint-Tropez' }), 'Nouvel An à Saint-Tropez');
  assert.equal(nomCourtCarte({ nom: 'Ben Carter au Dix-Huit', lieu: '' }), 'Ben Carter au Dix-Huit');
  assert.equal(nomCourtCarte({ nom: 'Ben Carter - Le Dix-Huit', lieu: 'Le Dix-Huit' }), 'Ben Carter');
  assert.equal(nomCourtCarte({ nom: 'Hard Night | Frigo 16' }), 'Hard Night, Frigo 16');
  assert.equal(nomCourtCarte({ nom: 'Afro Vibes @ Le Seven' }), 'Afro Vibes, Le Seven');
});

test('abonnés : arrondi par défaut, au dixième de l\'unité compacte (chinois 1,4万, jamais gonflé)', () => {
  assert.equal(abonnesCompact(14393, 'zh-CN'), '1.4万');
  assert.equal(abonnesCompact(14393, 'fr-FR'), '14 k');
  assert.equal(abonnesCompact(19999, 'en-GB'), '19k');
});

test('date de création : mars 2021 (décision du fondateur du 15/12/2026) partout, plus jamais 2022', () => {
  assert.equal(CONFIG.site.fondation, '2021-03');
  assert.equal(dateFondation('2021-03'), 'mars 2021');
  const T = { ...CONFIG.site };
  const tout = JSON.stringify(Object.values(PAGES_LEGALES).map((f) => f(T, '@teufy_official')));
  assert.match(tout, /créée en mars 2021/);
  assert.doesNotMatch(tout, /2022/);
  for (const l of LANGUES) { assert.doesNotMatch(TXT[l].bio, /2022/, l); assert.match(TXT[l].bio, /2021/, l); }
  // Les mentions légales traduites existent avec la nouvelle date (pas de retour au français).
  const s = `Le site Teufy est édité par ${'Teufy'}`;
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) {
    const k = Object.keys(TR).filter((x) => x.startsWith(`${l}|`) && /2021/.test(TR[x]) && /Teufy/.test(TR[x]));
    assert.ok(k.length >= 5, `${l} : traductions avec 2021`);
  }
  assert.ok(s);
});

test('fiche soirée : en-tête + barre Billets, sans doublons (Quand / Où / Prix, titre sur la photo), « Prix non communiqué »', () => {
  const m = fiche();
  assert.doesNotMatch(m, /<dt>Quand<\/dt>|<dt>Où<\/dt>|<dt>Prix<\/dt>/);
  assert.doesNotMatch(m, /c&#39;est samedi|c'est samedi/);
  // Panel tour 10 : sans billetterie connue, plus de bouton « Rechercher sur le web » : une étiquette en contour dans l'en-tête
  // seulement, et pas de barre collante.
  assert.doesNotMatch(m, /Rechercher sur le web|google\.com\/search/);
  assert.equal((m.match(/class="pas-billets">Billets pas encore annoncés<\/span>/g) || []).length, 1, 'en-tête seulement');
  assert.doesNotMatch(m, /class="barre-billets"/);
  assert.match(fiche({ ...S, url: 'https://shotgun.live/fr/events/x' }), /<div class="barre-billets" hidden>[^]*>Billets<\/a><\/div>/);
  assert.match(m, /<span class="fc-prix fc-nc">Prix non communiqué<\/span>/); // panel tour 31 : en gris (absence d'info)
  assert.doesNotMatch(m, /Prix sur la billetterie/);
  assert.match(fiche({ ...S, url: 'https://shotgun.live/fr/events/x' }), /Prix sur la billetterie/);
  assert.match(css, /\.affiche-fiche \.vignette>b/);
  assert.equal(prixAffiche({ prix: 15, offres: [] }, t), 'dès 15 €');
});

test('préposition devant le lieu : jamais « au L\'Antre », « au Cannes »', () => {
  assert.equal(prepLieu("L'Antre"), "à L'Antre");
  assert.equal(prepLieu('L’Antre'), 'à L’Antre');
  assert.equal(prepLieu('Le Dix-Huit'), 'au Dix-Huit');
  assert.equal(prepLieu('Les Planches'), 'aux Planches');
  assert.equal(prepLieu('Cannes', 'Cannes'), 'à Cannes');
  assert.equal(prepLieu('Frigo 16'), 'au Frigo 16');
});

test('accessibilité : favoris nommés avec la soirée, petits liens « source » de 24 px, tailles de texte en rem', () => {
  const c = P.carte({ ...S, nom: 'Soirée X' }, { t, base: '', lang: 'fr' });
  assert.match(c, /class="coeur" aria-label="Ajouter aux favoris : Soirée X"/);
  assert.match(fiche(), /class="coeur grand" aria-label="Ajouter aux favoris : Hard Techno Night"/);
  assert.match(css, /\.tard-horaires a,\.source-fiche a[^{]*\{[^}]*min-height:24px/);
  // Seule exception (panel tour 17) : la petite vignette décorative (aria-hidden) suit la taille de la vignette, avec un plancher
  // de 12 px ; en rem, elle débordait au texte 200 % (date coupée, style écrasé). Le texte de la carte, lui, suit la page.
  assert.doesNotMatch(css.replace('.vtypo .vt-court,.vtypo .vt-lieu{font-size:max(12px,11.5cqw)}', ''), /font-size:[^;}]*\d+px/);
  assert.doesNotMatch(css, /font:\d{3} \d+px/);
});

test('recherche : « student party » / « soirée étudiante » trouvent les soirées étudiantes ; chinois et arabe reconnus', () => {
  const c = P.carte({ ...S, nom: 'Soirée BDE Skema', etudiant: true }, { t, base: '', lang: 'fr' });
  assert.match(c, /data-q="[^"]*teufyetudiant/);
  assert.doesNotMatch(P.carte({ ...S }, { t, base: '', lang: 'fr' }), /teufyetudiant/);
  assert.match(app, /theme: synFam\('teufyetudiant:student\|/);
  assert.match(app, /else if \(f === 'theme' \|\| f === 'nouvelan'/); // panel tour 18 : thème Nouvel An
  assert.equal(F.versLatin('尼斯'), 'nice');
  assert.equal(F.versLatin('餐厅'), 'restaurant');
  assert.equal(F.versLatin('مطعم'), 'restaurant');
  assert.equal(F.versLatin('أخبار'), 'أخبار', 'jamais un morceau de mot arabe');
  const R = F.raccourcisRecherche('zh');
  for (const q of ['餐厅', '音乐节', '夜店', 'مطعم', 'نادي']) assert.ok(R.some(([re]) => re.test(F.versLatin(q))), q);
  assert.equal(F.accordArabe('4 نتيجة لـ «x»', 4), '4 نتائج لـ «x»');
  assert.equal(F.accordArabe('1 نتيجة لـ «x»', 1), '1 نتيجة لـ «x»');
  assert.match(css, /\.liste \.carte \.genre\{[^}]*padding-inline-end:40px/);
});

test('bandeau de langue : toujours au-dessus des éléments fixés en bas (barre Billets comprise)', () => {
  assert.match(app, /querySelectorAll\('\.onglets, \.barre-billets'\)/);
  assert.match(app, /setProperty\('--pl-bas'/);
  assert.match(css, /\.propose-langue\{[^}]*bottom:max\(calc\(12px \+ env\(safe-area-inset-bottom\)\),calc\(var\(--pl-bas,0px\) \+ 8px\)\)/);
});

test('accueil un soir sans soirée : d\'abord les clubs et bars ouverts (vraies horaires), le message honnête en petit', () => {
  const lieux = [{ nom: 'Le Club', slug: 'le-club-nice', ville: 'Nice', type: 'club', photo: 'site/lieux/x.jpg', score: 1, details: { horaires: 'jeu–sam 23h–5h' } }, { nom: 'Sans Horaires', slug: 'sh', ville: 'Nice', type: 'bar' }];
  const src = lieuxSoirAccueil(lieux);
  assert.match(src, /id="soir-lieux-source" hidden/);
  // 20/12/2026 (budget de poids) : données JSON entre apostrophes, sans « &quot; » ; &, ' et < toujours échappés.
  // 30/12/2026 (budget de poids) : plages en forme compacte (jeu-sam 23 h - 5 h), data-soirs réduit à [jour, heure] (seuls lus).
  assert.match(src, /data-horaires="456,2300,0500"/);
  const piege = lieuxSoirAccueil([{ ...lieux[0], soirs: [['2026-12-31', '23:00', 'x', "L'<img src=x onerror=alert(1)>&"]] }]);
  assert.match(piege, /data-soirs='\[\["2026-12-31","23:00"\]\]'/);
  assert.doesNotMatch(piege, /<img src=x|onerror/);
  assert.doesNotMatch(src, /Sans Horaires/, 'jamais un lieu sans horaires publiés');
  const html = F.htmlPasCeSoir('fr', { lienLieux: 'ce-soir/#lieux-ouverts', prochaine: { nom: 'X', url: 'soiree/x/', quand: 'jeudi' }, lieux: ['<a class="fiche-lieu lieu-mini">Le Club</a>'] }, echap);
  // Panel tour 18 : le message n'est plus une petite ligne grise en pied ; il titre le bloc, avant les lieux ouverts.
  assert.ok(html.indexOf('Pas de soirée annoncée') < html.indexOf('Ouverts ce soir') && html.indexOf('Ouverts ce soir') < html.indexOf('Le Club'));
  assert.match(html, /<p class="pcs-alerte">Pas de soirée annoncée ce soir\.<\/p>/);
  assert.match(html, /<bdi>X<\/bdi>/);
  assert.match(app, /n\.textContent = restantes\.length \? /, 'jamais « · 0 soirées »');
});

test('Manger tard : un seul état par carte, horaires dans la langue de la page', () => {
  assert.match(app, /if \(!f && o && !\['ouvert', 'bientot', 'soiree'\]\.includes\(el\.dataset\.statut\)\)/);
  assert.equal(horairesLangue('lun–sam 5h–20h', 'en'), 'mon–sat 5 am–8 pm'); // panel tour 23 : heures anglaises en « 5 am », « 8 pm »
  assert.equal(horairesLangue('lun–sam 5h–20h', 'fr'), 'lun–sam 5h–20h');
  assert.doesNotMatch(horairesLangue('lun–dim 18h–5h', 'zh'), /lun|dim|h/);
});

test('page Partenaires : promesses honnêtes, arabe standard, formulaire traduit', () => {
  const tout = JSON.stringify(PARTENAIRE);
  assert.doesNotMatch(tout, /vérifié chaque jour|en collaboration|carrousel du lundi|dans l'heure/i);
  assert.match(tout, /ton affiche officielle dès que tu nous l'envoies/);
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) {
    for (const x of [PARTENAIRE.desc, ...PARTENAIRE.pourquoi.flat(), ...PARTENAIRE.offre.flat(), ...PARTENAIRE.etapes.flat()]) assert.ok(TR[`${l}|${h(x)}`], `${l} : ${x.slice(0, 40)}`);
  }
  assert.equal(TR[`ar|${h('Formule souhaitée')}`], 'الباقة المطلوبة');
  const DIALECTE = /بتاع|عشان|دلوقتي|لينك|هالكم|عبّي|هلق|ابعت|إزاي|شو |بنرد|بيعمل|التقيلة|كوب مجاني/;
  const fr = [PARTENAIRE.chapo, ...PARTENAIRE.pourquoi.flat(), ...PARTENAIRE.offre.flat(), ...PARTENAIRE.etapes.flat(), ...PARTENAIRE.faq.flat(), ...PARTENAIRE.pourQui, 'Verre offert', 'Formule souhaitée'];
  for (const x of fr) { const v = TR[`ar|${h(x)}`]; if (v) assert.doesNotMatch(v, DIALECTE, x); }
  assert.ok(!Object.entries(TR).some(([k, v]) => k.startsWith('ar|') && /Côte d.Azur/.test(v)), 'Côte d\'Azur en lettres arabes');
});

test('menu du téléphone : rubrique « Organisateurs » visible (partenaires et tarifs)', () => {
  for (const lang of LANGUES) {
    const m = menuCourt({ t: TXT[lang], lang, SA: null });
    const pros = m.find((g) => g[0] === 'pros');
    assert.ok(pros, lang);
    assert.deepEqual(pros[2].map((x) => x[0]), ['partenaires/', 'partenaires/#tarifs']);
  }
});

test('branchements du lot données : artistes filtrés (soirées et comptes Instagram), sites morts retirés des lieux', () => {
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(src, /import \{ pasUnArtiste, lienMortConnu(?:, \w+)* \} from '\.\/filtre-agenda\.mjs';/);
  assert.match(src, /!pasUnArtiste\(a\.nom, s\) && !pasUnArtiste\(a\.nom, s, \{ type: a\.type \}\)/);
  assert.match(src, /for \(const \[k, x\] of Object\.entries\(INSTA\)\) \{\n\s+if \(pasUnArtiste\(x\.nom, \{\}, \{ bio: x\.bio \}\)\) continue;/);
  assert.match(src, /const tous = \[\.\.\.cache\.lieux\];\n\s+for \(const l of tous\) if \(lienMortConnu\(l\.site\)\) l\.site = '';/);
});

test('barre Billets : surveille le bouton Billets de l\'en-tête de la fiche', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /querySelector\('\.fiche-cle-actions'\) \|\| document\.querySelector\('\.fiche-actions'\)/);
});
