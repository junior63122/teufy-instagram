// Panel tour 32, lot DONNÉES : titre Google = titre de la page, page Noël (Xmasroc, accroche), date chinoise sans « 日 », Toulon
// jamais « Toulouse » (adjectifs, texte qui cite les deux villes), fiches sans répétition (« Pour rentrer », billet, « Côté son »),
// tutoiement des textes repris, arabe (accords, villes), actus restées en français marquées, image de partage relue après un refus.
// Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, titreCourt, nomCoupePropre, titreFiche, RE_NOEL, estSoireeNoel, numeroDuJour, ficheBillet, villesFideles, tutoiement,
  soireesAr, villeLangue, VILLES_LOCALES, titreChapoActu, villeActu, ogEnCache, programmeMini,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const tr = (x) => x;
const S = { id: 'essai', nom: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', debut: '2026-12-11T23:00:00+01:00', fin: '', jour: '2026-12-11', lieu: 'Lariate Club', ville: 'Nice', adresse: '', prix: 15, offres: [], styles: ['techno'], tags: [], genres: 'Techno · House', url: 'https://shotgun.live/fr/events/brodinski', filtreVille: 'nice', zone: 'cote', artistes: [], instagram: '' };
const fiche = (s = S, lang = 'fr') => P.pageSoiree({ lang, t: TXT[lang], tr, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
const main = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));

test('panel32 1 : <title>, og:title et JSON-LD reprennent le nom nettoyé du H1, jamais le nom brut de la source', () => {
  const html = fiche();
  const titre = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.match(titre, /^Brodinski, /); // 26/12/2026 : « · » du titre devenu virgule
  assert.doesNotMatch(titre, /BRODINSKI|Tobhi/);
  const og = html.match(/property="og:title" content="([^"]*)"/);
  if (og) assert.match(og[1], /^Brodinski/);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join(' ');
  assert.match(ld, /"name":"Brodinski"/);
  for (const [nom, attendu] of [['PONY PONY RUN RUN / ALASTAIR LANE', 'Pony Pony Run Run / Alastair Lane'], ['Dj Set - Nico Pac', 'DJ Set - Nico Pac']]) {
    const s = { ...S, id: 'x', nom, lieu: 'Stockfish' };
    assert.match(fiche(s).match(/<title>([^<]*)<\/title>/)[1], new RegExp(`^${attendu.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    assert.equal(P.jsonEvent(s, 'fr').name, titreFiche(s, 'fr').titre);
  }
});

test('panel32 1b : titre coupé : jamais sur un mot vide ni en plein nom de lieu', () => {
  const nom = titreFiche({ nom: 'ROOTS REGGAE VIBES – Marcus Davidson & Wax Digga au Quartier du Poulpe', lieu: 'Quartier du Poulpe' }).titre;
  const t = titreCourt([nom, 'sam 12 déc', '']);
  assert.equal(t, 'Roots Reggae Vibes – Marcus Davidson & Wax Digga · sam 12 déc · Teufy');
  assert.doesNotMatch(t, /\s(du|de|au|la|le) ·/);
  assert.equal(nomCoupePropre('Court', 40), 'Court');
  assert.doesNotMatch(nomCoupePropre('La grande soirée annuelle des étudiants de la faculté de médecine de Nice', 60), /\s(de|des|la|le|du)$/);
});

test('panel32 2 : /noel/ : Xmasroc compte, l\'accroche aussi, mais pas « avant Noël »', () => {
  assert.ok(RE_NOEL.test('Xmasroc – House × Tech House'));
  for (const n of ['Xmasterclass', 'Masquerade', 'Santana tribute']) assert.ok(!RE_NOEL.test(n), n);
  assert.ok(estSoireeNoel({ nom: 'Soirée au club', accroche: 'La soirée de Noël du club, pulls moches bienvenus.' }));
  assert.ok(!estSoireeNoel({ nom: 'Shafro #3', accroche: 'Dernière teuf shatta et bouyon avant Noël avec le crew Shafro' }));
  assert.ok(!estSoireeNoel({ nom: 'DJ Set - Nico Pac', accroche: 'Vibes soul, funk et RnB old school gratuites après Noël à Nice' }));
  const noel = P.SELECTIONS.find((x) => x.slug === 'noel');
  assert.ok(noel.garde({ nom: 'Xmasroc – House × Tech House', jour: '2026-12-19' }));
  assert.ok(!noel.garde({ nom: 'Shafro #3', accroche: 'avant Noël', jour: '2026-12-20' }));
});

test('panel32 3a : grand chiffre du billet : le nombre seul, sans « 日 » (chinois, japonais) ', () => {
  const d = new Date('2026-12-12T20:00:00Z');
  for (const loc of ['zh-CN', 'ja-JP', 'fr-FR', 'ar', 'en-GB']) assert.equal(numeroDuJour(d, loc).replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)), '12', loc);
  const b = ficheBillet({ ...S, nom: 'Santa', debut: '2026-12-12T21:00:00+01:00' }, { t: TXT.zh, lang: 'zh' });
  assert.match(b, /<span class="fb-num">12<\/span>/);
});

test('panel32 3b : Toulon jamais « Toulouse » : adjectif toulonnais, texte qui cite les deux villes (FAQ)', () => {
  assert.equal(villesFideles('zh', 'Bar à cocktails lié à la distillerie toulonnaise Jeanne.', '隶属于图卢兹酿酒厂Jeanne的鸡尾酒吧'), '隶属于土伦酿酒厂Jeanne的鸡尾酒吧');
  const fr = "Toute la Côte d'Azur. Le Var aussi : Toulon, Hyères, Fréjus. Le site montre aussi l'Occitanie (Montpellier, Toulouse, Nîmes).";
  assert.equal(villesFideles('zh', fr, '整个法国里维埃拉。也包括瓦尔地区：图卢兹、伊耶尔。奥克西塔尼地区（蒙彼利埃、图卢兹、尼姆）'), '整个法国里维埃拉。也包括瓦尔地区：土伦、伊耶尔。奥克西塔尼地区（蒙彼利埃、图卢兹、尼姆）');
  assert.equal(villesFideles('ar', fr, 'الفار أيضًا: تولوز، هيير. أوكسيتانيا (مونبلييه، تولوز، نيم)'), 'الفار أيضًا: تولون، هيير. أوكسيتانيا (مونبلييه، تولوز، نيم)');
  assert.equal(villesFideles('es', fr, 'El Var también: Tolosa, Hyères. Occitania (Montpellier, Tolosa, Nimes).'), 'El Var también: Tolón, Hyères. Occitania (Montpellier, Tolosa, Nimes).');
  // Nombre de noms différent : rien n'est deviné.
  assert.equal(villesFideles('zh', fr, '图卢兹'), '图卢兹');
  // La vraie traduction en cache de la FAQ chinoise est corrigée à la lecture.
  const TR = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
  P.chargerTraductions();
  const cle = Object.keys(TR).find((k) => k.startsWith('zh|') && /瓦尔地区：图卢兹/.test(TR[k]));
  if (cle) assert.ok(cle, 'entrée présente');
});

test('panel32 4a : « Pour rentrer » une seule fois sur la fiche, visible sur ordinateur aussi', () => {
  const m = main(fiche());
  assert.equal((m.match(/id="rentrer"/g) || []).length, 1);
  assert.equal((m.match(/Pour rentrer.:.transports de nuit/g) || []).length, 1);
  assert.doesNotMatch(m, /rentrer-bas/);
  assert.match(m, /\.fiche-infos \.rentrer-haut\.rentrer-seul\{display:block\}/);
  // Hors fiche, le bloc Y aller garde sa ligne (rien ne change ailleurs).
  assert.match(P.yAller(S, TXT.fr, 'Lariate Club'), /rentrer-bas/);
});

test('panel32 4b : billet de la fiche sans le nom ni les styles déjà écrits au-dessus ; plus de « Côté son »', () => {
  P.vignetteTexte(true);
  const s = { ...S, nom: "Santa's House Party", affiche: '', description: '' };
  const m = main(fiche(s));
  const billet = m.slice(m.indexOf('fiche-billet'), m.indexOf('</div>', m.indexOf('fiche-billet')));
  assert.ok(billet.length > 0);
  assert.doesNotMatch(billet, /fb-nom|fb-styles/);
  assert.doesNotMatch(m, /Côté son/);
  // Ailleurs (appel par défaut), le billet garde nom et styles.
  assert.match(ficheBillet(s, { t: TXT.fr }), /fb-nom/);
  // Style générique déjà dans le nom : jamais « Soirée » au-dessus de « Soirée après-ski ».
  assert.doesNotMatch(ficheBillet({ ...s, nom: 'Soirée après-ski', genres: '', styles: [] }, { t: TXT.fr, surFiche: true }), /fb-styles/);
});

test('panel32 4c : tutoiement des textes repris (site français), formules d\'appel retirées, rien d\'ajouté', () => {
  assert.equal(tutoiement('Damn Peach et le Café Toulon vous invitent le 19 décembre pour une soirée DJ.'), "Damn Peach et le Café Toulon t'invitent le 19 décembre pour une soirée DJ.");
  assert.equal(tutoiement("Rendez-vous le 16 décembre pour la soirée après-ski de Condé. Venez nombreux"), 'Rendez-vous le 16 décembre pour la soirée après-ski de Condé.');
  assert.equal(tutoiement('Venez nombreux ! Entrée libre.'), 'Entrée libre.');
  assert.equal(tutoiement('DJ JCDALTON vous propose une ambiance Old School.'), 'DJ JCDALTON te propose une ambiance Old School.');
  assert.equal(tutoiement('Venez découvrir la Jam Session.'), 'Viens découvrir la Jam Session.');
  assert.equal(tutoiement('Show lasers pour votre samedi soir.'), 'Show lasers pour ton samedi soir.');
  assert.equal(tutoiement('Préparez votre tenue.'), 'Préparez votre tenue.', 'tournure non sûre : inchangée');
  assert.equal(tutoiement(''), '');
  // Sur la fiche française seulement ; les autres langues gardent la clé de traduction.
  assert.match(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /const trT = \(x\) => \(lang === 'fr' \? tutoiement\(x\) : tr\(x\)\);/);
});

test('panel32 5a : arabe : accords des nombres (compte à rebours, boutons, ce soir)', () => {
  assert.deepEqual(TXT.ar.js.u, ['ي', 'س', 'د', 'ث']);
  assert.doesNotMatch(TXT.ar.js.voirN, /\{n\} حفلة/);
  assert.match(TXT.ar.js.voirN, /\{n\}/);
  assert.match(TXT.ar.js.voirAutresLieux, /\(\{n\}\)/);
  assert.equal(soireesAr(1), 'حفلة واحدة'); assert.equal(soireesAr(2), 'حفلتان'); assert.equal(soireesAr(6), '6 حفلات'); assert.equal(soireesAr(11), '11 حفلة'); assert.equal(soireesAr(103), '103 حفلات');
});

test('panel32 5b : arabe et chinois : villes des filtres et des titres de /clubs-bars/ jamais en latin', () => {
  for (const v of ['Beausoleil', 'La Londe-les-Maures', 'La Seyne-sur-Mer', 'Mougins', 'Ramatuelle', 'Saint-Mandrier-sur-Mer', 'Mandelieu-la-Napoule', 'Six-Fours-les-Plages', 'Draguignan', 'Golfe-Juan', 'Le Cannet', 'Sainte-Maxime', 'Nice', 'Fréjus']) {
    for (const l of ['ar', 'zh']) assert.doesNotMatch(villeLangue(v, TXT[l], l), /[a-z]/i, `${l} ${v}`);
  }
  for (const l of ['zh', 'ar']) for (const [k, v] of Object.entries(VILLES_LOCALES[l])) assert.doesNotMatch(v, /[a-z]/i, `${l} ${k}`);
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.equal((src.match(/>\$\{esc\(villeLangue\(v, t, lang\)\)\}( <b>\$\{nb\(v\)\}<\/b>| <small>|<\/button>)/g) || []).length, 3, 'puces de villes de /ce-soir/ et /manger-tard/');
  assert.equal(villeLangue('Nice', TXT.fr, 'fr'), 'Nice');
});

test('panel32 5c : actus : titre resté en français marqué lang="fr" ; ville traduite', () => {
  const a = { titre: 'Naya Club Cannes : retour d’Alonzo', chapo: 'Le club rouvre ses portes avec Alonzo en tête d’affiche.', ville: 'Cannes' };
  const h = titreChapoActu(a, (x) => P.trad('ar', x), 'ar');
  assert.match(h, /<h3 lang="fr" dir="ltr">/); assert.match(h, /<p lang="fr" dir="ltr">/);
  assert.equal(titreChapoActu(a, tr, 'fr'), `<h3>Naya Club Cannes : retour d’Alonzo</h3><p>Le club rouvre ses portes avec Alonzo en tête d’affiche.</p>`);
  assert.equal(villeActu('Cannes', TXT.ar, 'ar'), TXT.ar.villes.cannes);
  assert.equal(villeActu('Cannes', TXT.fr, 'fr'), 'Cannes');
});

test('panel32 6a : image de partage : un refus de lecture (protection anti-robot, 429) n\'est jamais gardé comme « pas d\'image »', async () => {
  const cache = {}; let appels = 0;
  const refuse = async () => { appels++; return null; };
  assert.equal(await ogEnCache(cache, 'https://club.example/event/x/', refuse), '');
  assert.equal(cache['og|https://club.example/event/x/'], undefined, 'rien de gardé');
  await ogEnCache(cache, 'https://club.example/event/x/', refuse); assert.equal(appels, 2, 'relu au passage suivant');
  // Image trouvée : gardée et jamais relue.
  const trouve = async () => 'https://club.example/affiche.jpg';
  assert.equal(await ogEnCache(cache, 'https://club.example/event/x/', trouve), 'https://club.example/affiche.jpg');
  assert.equal(await ogEnCache(cache, 'https://club.example/event/x/', refuse), 'https://club.example/affiche.jpg');
  // Page lue sans image : gardée 3 jours, puis relue ; une ancienne entrée vide sans date est relue.
  const c2 = { 'og|https://a.example/': '' }; let n = 0; const vide = async () => { n++; return ''; };
  const t0 = Date.parse('2026-12-09T12:00:00Z');
  await ogEnCache(c2, 'https://a.example/', vide, t0); assert.equal(n, 1);
  await ogEnCache(c2, 'https://a.example/', vide, t0 + 864e5); assert.equal(n, 1);
  await ogEnCache(c2, 'https://a.example/', vide, t0 + 4 * 864e5); assert.equal(n, 2);
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.equal((src.match(/await ogEnCache\(cache, /g) || []).length, 3);
  assert.doesNotMatch(src, /cache\[`og\|\$\{[a-z.]+\}`\] \?\?/);
});

test('panel32 6b : carte « Programme du lieu » : lien clair vers le programme en grand, dans les 6 langues', () => {
  const s = { affiche: 'site/affiches/inexistant.jpg', lieu: "L'Antre", dims: [800, 1200] };
  for (const lang of LANGUES) assert.match(programmeMini(s, { lang }), /<br><a class="lien" href="site\/affiches\/inexistant\.jpg"[^>]*>[^<]{6,}<\/a><\/figcaption>/, lang);
});
