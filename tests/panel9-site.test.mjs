import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  pourTests as P, ordreDuJour, estPaysage, imagePartage, IMAGE_MARQUE, textesPartage, lignesPartage, nomDepuisId, villeDepuisId,
  infosAncienneFiche, pageAncienneFiche, soireesProches, boutonOrga, libelleOrga, horaireDouteux, horairesLangue, reseauOfficiel,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

// Panel simulé, tour 9 (09/12/2026), lot site : gabarits, CSS, tri, pages générées.
const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css');
const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], ...o });
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { raccourciSeul, raccourcisRecherche, TEXTES_DECOR, PROCHAINES_SOIREES };`)();

test('panel9 : photo en paysage dans une carte : entière dans le cadre (contain depuis le tour 19)', () => {
  assert.equal(estPaysage(S({ affiche: 'site/affiches/x.jpg', dims: [1600, 900] })), true);
  assert.equal(estPaysage(S({ affiche: 'site/affiches/x.jpg', dims: [1080, 1350] })), false);
  assert.equal(estPaysage(S({ affiche: 'site/affiches/x.jpg', dims: [1080, 1080] })), false); // carrée : entière
  assert.equal(estPaysage(S({ affiche: '', dims: null })), false);
  const html = P.carte(S({ affiche: 'site/affiches/x.jpg', dims: [1600, 900] }), { t: TXT.fr, base: '', lang: 'fr' });
  assert.match(html, /class="affiche[^"]* paysage"/);
  assert.match(css, /\.carte:not\(\.solo-large\)>\.affiche\.paysage\.paysage img\.principale\{object-fit:contain!important/, 'panel tour 19 : jamais rognée');
});

test('panel9 : soirées d\'un même jour dans l\'ordre des heures (Billets d\'abord seulement à heure égale)', () => {
  const l = [S({ id: 'tard', debut: '2026-12-31T23:00:00Z', url: 'https://shotgun.live/fr/events/x' }), S({ id: 'tot', debut: '2026-12-31T19:00:00Z' }),
    S({ id: 'egal-sans', debut: '2026-12-31T21:00:00Z' }), S({ id: 'egal-billets', debut: '2026-12-31T21:00:00Z', url: 'https://dice.fm/event/y' }), S({ id: 'inconnue', heureInconnue: true, debut: '2026-12-31T17:00:00Z' })];
  assert.deepEqual(ordreDuJour(l).map((x) => x.id), ['tot', 'egal-billets', 'egal-sans', 'tard', 'inconnue']);
});

test('panel9 : image de partage d\'une fiche sans affiche : jamais la photo de Monaco de jour', () => {
  assert.doesNotMatch(site, /site\/img\/equipe\/monaco\.jpg'/);
  assert.ok(existsSync(new URL(`../${IMAGE_MARQUE}`, import.meta.url)), 'image neutre de la marque présente');
  assert.equal(imagePartage(S({ affiche: 'site/affiches/a.jpg' })), 'site/affiches/a.jpg');
  assert.equal(imagePartage(S({ id: 'essai-sans-image-2026-12-31', nom: 'Essai sans image' })), IMAGE_MARQUE); // hors build : rien n'est fabriqué
  assert.match(site, /image: imagePartage\(s\), ld: \[jsonEvent/);
  assert.match(site, /PARTAGE_ACTIF = true;[^\n]*\n  let pages = rendre\(\);/);
  const tx = textesPartage(S({ nom: 'X-Mas Party by Nightcore : Hard Techno Christmas Special Edition', debut: '2026-12-26T20:00:00Z', lieu: "L'Antre", ville: 'Nice' }));
  assert.equal(tx.date, '26.12.2026 · TECHNO'); // panel tour 12 : le style connu suit la date
  assert.ok(tx.nom.length <= 3 && tx.nom.every((x) => x.length <= 25));
  assert.equal(tx.lieu, "L'Antre, Nice");
  assert.deepEqual(lignesPartage('Un deux trois', 25, 3), ['Un deux trois']);
});

test('panel9 : page de soirée retirée : nom et lieu dans le titre et le h1, relus ou tirés de l\'adresse', () => {
  const r = JSON.parse(lireF('contenus/fiches-retirees.json'));
  assert.ok(Object.keys(r).length >= 20 && Object.values(r).every((x) => x.nom));
  assert.equal(r['kevin-saura-group-en-concert-2026-12-11'].nom, 'Kevin Saura Group en concert');
  assert.equal(nomDepuisId('afterwork-06-nice-2026-12-16'), 'Afterwork 06 Nice'); // panel tour 10 : majuscule aux villes
  assert.equal(nomDepuisId('grande-soiree-du-nouvel-an-2027-2026-12-31'), 'Grande soirée du nouvel an 2027');
  assert.equal(villeDepuisId('afterwork-06-nice-2026-12-16'), 'Nice');
  assert.equal(villeDepuisId('naughty-or-nice-gift-grab-2026-12-17'), ''); // « nice » au milieu : pas une ville
  // Nom lu dans les données Google d'une ancienne fiche quand le h1 manque.
  assert.equal(infosAncienneFiche('<script type="application/ld+json">{"@type":"Event","name":"Soirée &amp; Co","location":{"name":"Le Club","address":{"addressLocality":"Nice"}}}</script>').nom, 'Soirée & Co');
  const now = new Date('2026-12-10T12:00:00Z');
  const html = pageAncienneFiche({ nom: 'Kevin Saura Group en concert', ville: 'Nice', lieu: 'Le Dix-Huit', id: 'kevin-saura-group-en-concert-2026-12-11', now, soirees: [] }).replace(/\u00a0/g, ' ');
  assert.match(html, /<h1>« Kevin Saura Group en concert » n&#39;est plus au programme<\/h1>/);
  // Titre de 60 caractères au plus depuis l'audit du 25/12/2026 : le lieu est retiré du titre en premier, il reste dans la page.
  assert.match(html, /<title>[^<]*Kevin Saura[^<]*<\/title>/);
  assert.ok(html.match(/<title>([^<]*)<\/title>/)[1].replace(/&#39;/g, "'").length <= 60);
  assert.match(html, /Le Dix-Huit, Nice/);
  assert.match(html, /<meta name="teufy-nom" content="Kevin Saura Group en concert">/);
  assert.match(site, /info\.nom \|\|= nomDepuisId\(x\); info\.ville \|\|= villeDepuisId\(x\);/);
  // Ville sans autre soirée : le même coin d'abord, pas Toulon pour Mandelieu.
  const soirees = [S({ id: 'toulon', ville: 'Toulon', debut: '2026-12-11T22:00:00Z' }), S({ id: 'cannes', ville: 'Cannes', debut: '2026-12-12T22:00:00Z' })];
  assert.deepEqual(soireesProches({ soirees, ville: 'Mandelieu', now }).map((x) => x.id), ['cannes']);
});

test('panel9 : /nouvel-an/ : les soirées du thème hors Côte d\'Azur sont listées à part, pas oubliées', () => {
  assert.match(site, /pageSelection\(\{ \.\.\.c, sel, soirees: soireesSelection\(sel, soirees, sl, now\), ailleurs: \[\]/); // panel tour 21 : zone seulement
  const sel = P.SELECTIONS.find((x) => x.slug === 'nouvel-an');
  const html = P.pageSelection({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '', compte: '@teufy_official', T: {}, chemin: 'nouvel-an/', maj: '', sel, soirees: [S()], ailleurs: [S({ id: 'ipn-2026-12-31', nom: 'IPN', ville: 'Aix-en-Provence', zone: 'france' })] });
  assert.match(html, /selection-ailleurs"><h2>Ailleurs en France[\s\u00a0]: 1 soirée à venir<\/h2>[\s\S]*IPN/);
});

test('panel9 : lien vers la page du club : libellé honnête, simple lien après le bouton principal', () => {
  const s = S({ billetterieOrga: { url: 'https://xceed.me/fr/nice/venue/high-club', compte: 'highclub' } });
  assert.equal(libelleOrga('https://xceed.me/fr/nice/venue/high-club', 'fr'), 'Page du lieu sur Xceed');
  assert.equal(libelleOrga('https://shotgun.live/fr/organizers/je-dis-techno', 'fr'), "Page de l'organisateur sur Shotgun");
  assert.equal(libelleOrga('https://shotgun.live/venues/je-dis-techno', 'en'), 'Venue page on Shotgun');
  for (const l of LANGUES) { const b = boutonOrga(s, l); assert.match(b, /^<a class="lien-orga"/); assert.doesNotMatch(b, /class="bouton/); assert.doesNotMatch(b, /Billetterie/); }
  assert.match(css, /\.fiche-cle-actions \.lien-orga\{/);
});

test('panel9 : accueil : vignettes « Prochaines soirées » prioritaires, en 240 px sur écran normal', () => {
  assert.match(site, /\$\{srcsetHero\(s\.affiche, base\)\} alt="" width="64" height="80" loading="eager" fetchpriority="high" decoding="async">/);
  // 12/12/2026 (lot C) : 64 px et 31vw multipliés par le facteur de recadrage (affiche en paysage dans le cadre 4:5).
  assert.match(site, /srcset="\$\{base\}\$\{esc\(v240\)\} 240w, \$\{base\}\$\{esc\(v480\)\} 480w\$\{avec800\}" sizes="\(min-width:980px\) \$\{Math\.round\(64 \* k\)\}px, \$\{Math\.round\(31 \* k\)\}vw"/);
  // 23/12/2026 (contrôle terrain) : version 800 proposée pour une affiche en paysage (recadrage > 1,2), si elle existe.
  assert.match(site, /avec800 = k > 1\.2 && existsSync\(path\.join\(ROOT, v800\)\)/);
  assert.match(site, /PARTAGE_ACTIF && existsSync\(path\.join\(ROOT, rel\)\)\) webp\(path\.join\(ROOT, rel\), 240\)/); // jamais pendant les tests
});

test('panel9 : neige : un bouton pour la masquer (6 langues), préférence gardée, posée sans mouvement si « réduire les animations »', () => {
  for (const l of LANGUES) assert.ok(F.TEXTES_DECOR.flocon[l] && F.TEXTES_DECOR.autre[l], l);
  assert.match(app, /if \(sansDecor\(\)\) \{/); // panel tour 10 : bouton « Remettre la neige » au lieu de rien
  assert.match(app, /localStorage\.setItem\(CLE_SANS_DECOR, '1'\)/);
  assert.match(app, /if \(arrete\) return;\n    image\(t\);/);
  assert.match(app, /if \(reduit\) \{ image\(DUREE_DECOR \+ 1\); return; \}/);
  assert.match(css, /\.bandeau-zone:has\(>\.arret-decor\)>\.bandeau-saison\{padding-inline:12px 100px\}/);
});

test('panel9 : transports : Lignes d\'Azur à Nice, Palm Bus à Cannes, ZOU ! ailleurs', () => {
  assert.equal(reseauOfficiel(S({ ville: 'Nice' })).nom, "Lignes d'Azur");
  assert.equal(reseauOfficiel(S({ ville: 'Cagnes-sur-Mer' })).url, 'https://www.lignesdazur.com/');
  assert.equal(reseauOfficiel(S({ ville: 'Cannes' })).url, 'https://www.palmbus.fr/');
  assert.equal(reseauOfficiel(S({ ville: 'Monaco' })).url, 'https://www.cam.mc/');
  assert.equal(reseauOfficiel(S({ ville: 'Grasse', lieu: 'La Salle' })).nom, 'ZOU ! Région Sud');
});

test('panel9 (curieux) : manger tard : « 0h–0h » douteux écarté, 24 h/24 écrit sans contradiction', () => {
  assert.equal(horaireDouteux('lun–mar 0h–0h · ven–dim 0h–0h'), true);
  assert.equal(horaireDouteux('lun 00:00-00:00'), true);
  assert.equal(horaireDouteux('lun–dim 0h–24h'), false);
  assert.equal(horaireDouteux('mar–dim 18h–0h30'), false);
  assert.equal(horaireDouteux('lun–sam 10h–0h'), false);
  assert.equal(horairesLangue('lun–dim 0h–24h', 'en'), 'Every day, 24 hours');
  assert.equal(horairesLangue('lun–dim 0h–24h', 'fr'), 'Tous les jours, 24 h/24');
  assert.equal(horairesLangue('ven 20h–24h', 'en'), 'fri 8 pm–midnight'); // panel tour 23 : heures anglaises en « 8 pm », minuit en toutes lettres
  assert.match(site, /!horsSaison\(x\) && !horaireDouteux\(x\.horaires\)/);
});

test('panel9 (curieux) : « new years eve » + Entrée mène au Nouvel An', () => {
  const R = F.raccourcisRecherche('en');
  for (const q of ['new years eve', 'new year s eve', 'nye', 'reveillon du nouvel an', 'capodanno', 'nochevieja']) assert.equal(F.raccourciSeul(q, R), 'nouvel-an/', q);
  assert.equal(F.raccourciSeul('new york', R), null);
});

test('panel9 (curieux) : /ce-soir/ sans soirée : les prochaines soirées en tête de la rubrique', () => {
  for (const l of LANGUES) assert.ok(F.PROCHAINES_SOIREES[l], l);
  assert.match(app, /listeSoir\.before\(h, g\)/);
  assert.match(app, /#sugg-source \.carte'\)\]\.filter\(\(c\) => c\.dataset\.jour > auj/);
});
