// Panel tour 32 (simulé, pas de vraies personnes ; dernier tour), lot RECHERCHE : jours (« demain », « غدا », « 明天晚上 », « يوم السبت »,
// « week-end prochain », « christmas day », « samedi » seul), bandeau « Rien d'annoncé pour ces mots » jamais au-dessus d'une phrase pratique
// ni de soirées d'une ville comprise, « pas de soirée ce soir » avant les lieux, Noël = même règle que /noel/, mots du métier → /partenaires/
// (6 langues), questions pratiques (billets, Teufy gratuit, tram, cinéma, halal, Italie), mots absurdes (chicha, 17 ans, after work, menton,
// salsa, free party, concert jazz), lieu nommé sans soirée (« bâoli »), aria-pressed des puces de filtre et poids du script.
// Fonctions extraites de site/app.js comme les autres tests de recherche ; données d'essai écrites ici (jamais l'index du jour).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const entre = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, `${a} … ${b}`); return app.slice(i, j); };
const ligneDe = (debut) => { const i = app.indexOf(debut); assert.ok(i >= 0, debut); return app.slice(i, app.indexOf('\n', i)); };
const tete = entre('// --- Décor de saison (08/12/2026)', '(() => {\n  const T = JSON.parse');
const page = entre('  const proche = ', '  // Peu de soirées ce soir');
const reponse = entre('  let SOIREES_IDX = null, chargement = null;', "  const couche = document.getElementById('couche-rech')");

// Mercredi 9 décembre 2026, 16 h à Nice.
const A = new Function('INDEX0', 'SOIREES0', `${tete};
const norm = (x) => versLatin(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const maintenant = Date.parse('2026-12-09T15:00:00Z'), auj = '2026-12-09';
const jPlus = (n) => new Date(Date.parse(auj + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = 3, vendredi = jPlus(2), dimanche = jPlus(4), DUREE = 6 * 3600e3;
const T = { locale: 'fr-FR' }, RACINE = '', PRE = '';
let INDEX = indexSaison(INDEX0, auj);
${page};
const RACCOURCIS = raccourcisRecherche('fr');
${ligneDe('  const instantLieux = ')}
${ligneDe('  const statutIndex = ')}
let nomsClubs = null; const clubsConnus = () => (nomsClubs ||= INDEX ? nomsClubsIndex(INDEX) : null);
${ligneDe('  const intentionSoir = ')}
${reponse}
SOIREES_IDX = SOIREES0;
return { noelSoiree, texteVoisines, quandOk, reponseRecherche, teteActive, texteIntention, sansMotsIntention, comprendreRecherche, soireesCouche, ctxSoirees, phraseGenerique, aliasRech, raccourciSeul, RACCOURCIS,
  destinationEntree, pagePro, pistesPages, pistesHonnetes, texteSansMot, motTape, contient, trouveTexte, promosACacher, textePrixRelache, lieuxNomEntier, norm, netRech,
  TEXTES_PISTES, TENUE, DETAIL_LIEU, jourDuMois, versLatin, champManquant, textePasCeSoir, pagePro, RACCOURCIS_BASE };`);


const INDEX = [
  { n: 'High Club', d: 'Club · Nice', u: 'clubs-bars/high-club/', q: 'high club nice promenade', h: [{ j: [5, 6], de: '23:30', a: '06:00' }] },
  { n: 'Le Six', d: 'Bar · Nice', u: 'clubs-bars/le-six/', q: 'le six bar nice lgbt' },
  { n: 'Bâoli Club', d: 'Club · Cannes', u: 'clubs-bars/baoli/', q: 'baoli club cannes port canto' },
  { n: 'Jimmy’z Monte-Carlo', d: 'Club · Monaco', u: 'clubs-bars/jimmyz/', q: 'jimmy z monte carlo monaco club' },
  { n: 'Gioia Restaurant', d: 'Restaurant · Nice', u: 'restaurants/', q: 'gioia restaurant nice italien' },
];
const S = (n, j, h, v, q, x = {}) => ({ n, j, d: Date.parse(`${j}T${h}:00Z`), v, q, u: n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ...x });
const SOIREES = [
  S('Brodinski', '2026-12-11', '22:00', 'Nice', 'brodinski frigo 16 nice techno', { s: ['techno'], p: 15, b: 1 }),
  S('Apéro offert', '2026-12-12', '18:00', 'Nice', 'apero offert nice', { s: ['house'], p: 0, b: 'g' }),
  S('Showcase Metal', '2026-12-12', '20:00', 'Cannes', 'showcase metal cannes concert live', { s: ['live'] }),
  S('Okilebo', '2026-12-19', '22:00', 'Cannes', 'okilebo cannes afro', { s: ['afro'] }),
  S('Zona de Perreo', '2026-12-19', '23:00', 'Nice', 'zona de perreo frigo 16 nice reggaeton', { s: ['latino'], p: 10 }),
  S('Royal Monaco Night', '2026-12-19', '23:00', 'Monaco', 'royal monaco night monte carlo house', { s: ['house'], f: 'monaco' }),
  S('Santa’s House Party', '2026-12-21', '22:00', 'Cannes', 'santa s house party cannes house', { s: ['house'] }),
  S('La Sauvagerie', '2026-12-25', '23:00', 'Antibes', 'la sauvagerie honey club antibes house', { s: ['house'] }),
  S('DJ Set - Nico Pac', '2026-12-26', '20:00', 'Nice', 'dj set nico pac soul funk gratuites apres noel a nice', { s: ['house'], p: 0 }),
  S('X-Mas Party by Nightcore', '2026-12-26', '22:00', 'Nice', 'x mas party by nightcore l antre nice techno', { s: ['techno'], p: 12 }),
  S('RFM Party 80 - Les 20 Ans !', '2027-01-07', '22:00', 'Cannes', 'rfm party 80 les 20 ans cannes', { s: ['commercial'] }),
];
const R = A(structuredClone(INDEX), SOIREES);
const noms = (r) => r.soirees.map((x) => x.n);
const P = R.TEXTES_PISTES, ctx = { auj: '2026-12-09', dow: 3 };

test('panel32 1 : demain, jours en arabe et en chinois, week-end prochain, christmas day, « samedi » seul = ce jour-là', () => {
  const date = (q) => R.comprendreRecherche(R.norm(q), ctx);
  for (const q of ['demain', 'غدا', 'غداً في نيس', '明天晚上 戛纳', 'mañana por la noche Cannes']) { const c = date(q); assert.equal(c.quand, 'date', q); assert.equal(c.date, '2026-12-10', q); assert.deepEqual(c.mots, [], `${q} : aucun mot « non trouvé »`); }
  for (const q of ['حفلة يوم السبت في كان', 'samedi', '周六', '星期六 尼斯']) { const c = date(q); assert.equal(c.date, '2026-12-12', q); assert.deepEqual(c.mots, [], q); }
  assert.equal(date('vendredi').date, '2026-12-11');
  // « samedi » / « vendredi » seuls : pas la rubrique week-end (Entrée cherche ce jour-là).
  for (const q of ['samedi', 'vendredi', 'saturday', 'sabato']) assert.equal(R.raccourciSeul(q, R.RACCOURCIS), null, q);
  assert.equal(R.raccourciSeul('weekend', R.RACCOURCIS), 'ce-week-end/');
  // Week-end prochain : vendredi 18 à dimanche 20 (pas ce week-end), jamais « Pas de « prochain » ».
  for (const [q, L] of [['week-end prochain', 'fr'], ['le week end prochain', 'fr'], ['next weekend', 'en'], ['prossimo fine settimana', 'it'], ['下周末', 'zh'], ['عطلة نهاية الأسبوع القادمة', 'ar']]) {
    const r = R.reponseRecherche(q, L); assert.equal(r.soirees.c.quand, 'wkp', q); assert.ok(noms(r).length && r.soirees.every((x) => x.j >= '2026-12-18' && x.j <= '2026-12-20'), q);
    assert.equal(r.info, '', q); assert.ok(!r.pages.some(([u]) => u === 'ce-week-end/'), `${q} : pas la page de CE week-end`);
  }
  const qo = (j, dow) => R.quandOk({ j }, { quand: 'wkp' }, { auj: '', jPlus: (n) => new Date(Date.parse('2026-12-12T12:00:00Z') + (n - (6 - dow)) * 864e5).toISOString().slice(0, 10), dow });
  assert.ok(qo('2026-12-18', 6) && qo('2026-12-20', 6) && !qo('2026-12-13', 6), 'un samedi, « week-end prochain » = le suivant');
  // Christmas day = le 25 décembre (comme « 25 december »).
  for (const [q, L] of [['christmas day what is open', 'en'], ['jour de noël', 'fr'], ['día de navidad', 'es']]) { const r = R.reponseRecherche(q, L); assert.equal(r.soirees.c.date, '2026-12-25', q); assert.deepEqual(noms(r), ['La Sauvagerie'], q); assert.equal(r.info, '', q); }
  // Un jour nommé sans soirée ce jour-là le dit (« this friday in cannes »), avant les lieux ouverts ce soir-là.
  assert.equal(R.reponseRecherche('this friday in cannes', 'en').honneteSoirees, 'Nothing listed on December 11 for now; the next parties:');
  assert.match(R.reponseRecherche('حفلة يوم السبت في كان', 'ar').honneteSoirees, /^$|12/);
  assert.match(app, /const hTete = !info && !sansSoirees && \(lieuxDabord \|\| oJ\.length\) \? honneteSoirees : '';/);
  assert.match(app, /const corps = `\$\{info \|\| hTete \?/);
});

test('panel32 2 : « Rien d’annoncé pour ces mots » jamais au-dessus d’une phrase pratique ni des soirées d’une ville comprise', () => {
  const SM = 'Rien d’annoncé pour ces mots pour l’instant. Autres pistes :';
  for (const [q, L] of [['first time in nice', 'en'], ['je viens d arriver à nice, que faire', 'fr'], ['feu d artifice nouvel an nice', 'fr'], ['bares con música en vivo Niza', 'es'], ['lgbt friendly club cannes', 'en'], ['soirée sans alcool nice', 'fr']]) {
    const r = R.reponseRecherche(q, L); assert.ok(!/Rien d’annoncé pour ces mots|Nothing listed for these words|Nada anunciado con estas palabras/.test(r.info + r.sansMot), q);
  }
  // La liste complète (interpreter) : même règle, et jamais sous la phrase de la tenue, du spectacle, du transport…
  for (const [q, L] of [['dress code monaco', 'en'], ['casino monaco dress code', 'en'], ['comedy show nice', 'en'], ['taxi nice', 'fr']]) {
    const c = R.comprendreRecherche(R.norm(q), ctx); assert.equal(R.texteSansMot({ ...c, mots: ['zzz', 'yyy'] }, 'mots', L, [], q), '', q);
  }
  // Sans ville ni date comprise : la phrase reste (rien n'est inventé).
  assert.equal(R.texteSansMot({ mots: ['zzzq', 'yyyq'], lu: [] }, 'mots', 'fr', [], 'zzzq yyyq'), SM);
  // « Ce soir » sans soirée : « Pas de soirée ce soir » en première ligne de la couche, avant les lieux ouverts.
  const r = R.reponseRecherche('things to do in Nice tonight', 'en'); assert.equal(r.honneteSoirees, 'No party tonight; the next ones:');
});

test('panel32 3 : Noël : la même règle que /noel/ (nom de la soirée ou 24-25 décembre), filtrée par ville', () => {
  const ref = ['Santa’s House Party', 'La Sauvagerie', 'X-Mas Party by Nightcore'];
  for (const [q, L] of [['noel', 'fr'], ['soirée noel', 'fr'], ['christmas party', 'en'], ['圣诞节', 'zh']]) assert.deepEqual(noms(R.reponseRecherche(q, L)), ref, q);
  assert.deepEqual(noms(R.reponseRecherche('noel nice', 'fr')), ['X-Mas Party by Nightcore'], '« après Noël » dans la description ne suffit pas');
  assert.equal(R.noelSoiree('Xmasroc – House × Tech House', '2026-12-19'), true);
  assert.equal(R.noelSoiree('DJ Set - Nico Pac', '2026-12-26'), false);
  assert.equal(R.noelSoiree('La Sauvagerie', '2026-12-25'), true);
  assert.match(app, /if \(\/teufynoel\/\.test\(etat\.q\) && !noelSoiree\(c\.querySelector\('h3'\)\?\.textContent, c\.dataset\.jour\)\) return false;/);
});

test('panel32 4 : mots du métier (6 langues) → /partenaires/, jamais « Aucune soirée »', () => {
  for (const [q, L] of [['premium', 'fr'], ['abonnement', 'fr'], ['résilier mon abonnement', 'fr'], ['facture', 'fr'], ['statistiques', 'fr'], ['envoyer mon affiche', 'fr'], ['affiche', 'fr'], ['je suis organisateur', 'fr'],
    ['supprimer ma soirée', 'fr'], ['prix d un post', 'fr'], ['combien coute un post', 'fr'], ['sponsoring', 'fr'], ['kit média', 'fr'], ['premium subscription', 'en'], ['remove my event', 'en'], ['invoice', 'en'], ['abbonamento premium', 'it'], ['fattura', 'it'],
    ['suscripción', 'es'], ['estadísticas', 'es'], ['会员', 'zh'], ['发票', 'zh'], ['اشتراك', 'ar'], ['فاتورة', 'ar']]) {
    const r = R.reponseRecherche(q, L); assert.deepEqual(r.pages.map(([u]) => u), ['partenaires/'], q); assert.deepEqual(r.lieux, [], q); assert.ok(R.teteActive(r), `${q} : la tête de la liste (pas « Aucune soirée »)`);
    assert.equal(R.destinationEntree(R.norm(q)), 'partenaires/', `Entrée : ${q}`);
  }
  assert.equal(R.pagePro('affiche la spicy'), null, 'une affiche de soirée reste une recherche');
});

test('panel32 5 : questions pratiques : billets, Teufy gratuit (écrit sur le site), tram, hors de la nuit, halal, Italie', () => {
  for (const [q, L] of [['how do I buy tickets', 'en'], ['acheter un billet', 'fr'], ['est-ce que les billets sont vendus à l entrée', 'fr'], ['do I need to book in advance', 'en'], ['guest list', 'en'], ['réserver', 'fr']]) {
    const r = R.reponseRecherche(q, L); assert.equal(r.infoDediee, P.paiement[['fr', 'en'].indexOf(L)], q); assert.ok(r.sansSoirees, q);
  }
  // Vu au navigateur : « how », « do » se retrouvaient dans « Showcase … Code 150 » et la question devenait une recherche de soirée.
  assert.equal(R.sansMotsIntention('how do i buy tickets', ['showcase luzula venin carmin code 150']), null);
  // … et sa réponse dédiée n'est plus suivie de « Pas de réponse directe » dans la couche.
  assert.match(readFileSync(new URL('../site/app.js', import.meta.url), 'utf8'), /!\(aucunOuvert && pi\.fermes\) && !info, pret =/);
  assert.match(R.reponseRecherche('acheter billet brodinski', 'fr').infoDediee, /^Brodinski : vendredi 11 décembre/, 'billet d’une soirée nommée : sa réponse');
  assert.equal(R.reponseRecherche('réserver une table nice', 'fr').infoDediee, '', 'réserver une table n’est pas une billetterie');
  for (const [q, L] of [['is teufy free', 'en'], ['teufy c est gratuit', 'fr'], ['Teufy 免费', 'zh']]) { const r = R.reponseRecherche(q, L); assert.equal(r.infoDediee, P.site[['fr', 'en', 'it', 'es', 'zh'].indexOf(L)], q); assert.ok(r.sansSoirees, q); assert.deepEqual(r.pages.map(([u]) => u), ['a-propos/'], q); }
  assert.ok(R.reponseRecherche('soirée gratuite', 'fr').soirees.length, 'une soirée gratuite reste une recherche');
  for (const [q, L] of [['horaires tram nice nuit', 'fr'], ['does the tram run all night', 'en']]) assert.equal(R.reponseRecherche(q, L).infoDediee, P.transport[['fr', 'en'].indexOf(L)], q);
  for (const [q, L] of [['cinema tonight', 'en'], ['brunch dimanche nice', 'fr'], ['pharmacie de nuit', 'fr'], ['nice airport late night', 'en'], ['chicha', 'fr']]) {
    const r = R.reponseRecherche(q, L); assert.equal(r.infoDediee, P.hors[['fr', 'en'].indexOf(L)], q); assert.ok(r.sansSoirees && !r.lieux.length, q);
  }
  for (const [q, L] of [['halal restaurant nice', 'en'], ['مطعم حلال في نيس', 'ar'], ['soirée sans alcool', 'fr']]) assert.equal(R.reponseRecherche(q, L).infoDediee, P.info[['fr', 'en', 'it', 'es', 'zh', 'ar'].indexOf(L)], q);
  const it = R.reponseRecherche('discoteca Sanremo', 'it'); assert.equal(it.infoDediee, P.italie[2]); assert.deepEqual(it.pages, [['clubs-bars/?type=club#v-monaco', 'Discoteche a Monaco']]); assert.deepEqual(it.lieux, []);
  for (const k of ['site', 'info', 'hors', 'italie']) assert.equal(P[k].length, 6, k);
  // Rien d'inventé : « gratuit pour toi » est écrit sur le site (page Qui sommes-nous).
  assert.match(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /Le site est gratuit pour toi/);
});

test('panel32 6 : mots absurdes : 17 ans, after work, menton, salsa, free party, concert jazz ; lieu nommé sans soirée', () => {
  const ans = R.reponseRecherche('17 ans', 'fr'); assert.equal(ans.infoDediee, P.age[0]); assert.ok(!noms(ans).includes('RFM Party 80 - Les 20 Ans !'), '« 17 ans » ne trouve pas « Les 20 Ans »');
  assert.ok(noms(R.reponseRecherche('rfm party', 'fr')).includes('RFM Party 80 - Les 20 Ans !'));
  assert.ok(!R.comprendreRecherche('les 20 ans', ctx).mots.includes('ans'), '« ans » ne filtre jamais');
  assert.equal(R.aliasRech('after work nice'), 'bar ce soir nice'); assert.equal(R.aliasRech('afterwork'), 'bar ce soir');
  const m = R.reponseRecherche('menton', 'fr'); assert.equal(m.honneteSoirees, 'Rien d’annoncé à Menton pour l’instant ; tout près :'); assert.deepEqual(noms(m), ['Royal Monaco Night']);
  assert.equal(R.texteVoisines({ texteVille: ['toulon'], lu: ['toulon'] }, 'ville-precise', 'en'), 'Nothing listed in Toulon for now; close by:');
  const s = R.reponseRecherche('salsa', 'fr'); assert.equal(s.info, 'Pas de « salsa » annoncé pour l’instant. Autres pistes :'); assert.ok(!noms(s).includes('Apéro offert'));
  const fp = R.reponseRecherche('free party', 'fr'); assert.ok(!fp.pages.some(([u]) => u === 'soirees-gratuites/'), 'free party ≠ soirées gratuites'); assert.deepEqual(noms(fp), ['Brodinski', 'X-Mas Party by Nightcore']);
  const cj = R.reponseRecherche('concert jazz', 'fr'); assert.equal(cj.info, 'Pas de concert jazz annoncé pour l’instant ; autres concerts à venir :'); assert.deepEqual(noms(cj), ['Showcase Metal']);
  const b = R.reponseRecherche('bâoli', 'fr'); assert.deepEqual(b.lieux.map((x) => x.n), ['Bâoli Club']); assert.ok(R.teteActive(b), 'la fiche en tête, pas « Aucune soirée »');
  assert.deepEqual(R.reponseRecherche('brodinski', 'fr').nommes, [], 'une soirée trouvée : pas de lieu en tête');
});

test('panel32 7 : puces de filtre : aria-pressed au rendu et au clic ; ?type= coche la barre « Je cherche »', () => {
  assert.match(app, /const choisirPuce = \(l, b\) => l\.forEach\(\(x\) => \{ x\.classList\.toggle\('actif', x === b\); if \(x\.hasAttribute\('aria-pressed'\)\) x\.setAttribute\('aria-pressed', x === b\); \}\);/);
  assert.equal((app.match(/choisirPuce\(/g) || []).length, 6);
  assert.doesNotMatch(app, /querySelectorAll\('[^']*\.puce'\)\.forEach\(\(x\) => x\.classList\.toggle\('actif', x === b\)\)/);
  assert.match(app, /\(qs\(`\.jc-rubriques \[data-rubrique="\$\{ty\}s"\]`\) \|\| qs\(`\.filtre-types \[data-type-lieu="\$\{ty\}"\]`\)\)\?\.click\(\)/);
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  for (const re of [/class="puce actif" aria-pressed="true" data-type-lieu=""/, /class="puce" aria-pressed="false" data-type-lieu="club"/, /class="puce\$\{i \? '' : ' actif'\}" aria-pressed="\$\{!i\}" data-jusqua/,
    /class="puce actif" aria-pressed="true" data-ville=""/, /class="puce" aria-pressed="false" data-ville="\$\{esc\(slug\(v\)\)\}"/, /class="puce actif" aria-pressed="true" data-rubrique=""/, /class="puce" aria-pressed="false" data-rubrique="\$\{k\}"/,
    /class="puce actif" aria-pressed="true" data-jc-ville=""/, /aria-pressed="false" data-jc-ville="\$\{esc\(slug\(v\)\)\}"/, /class="puce pres-moi" aria-pressed="false" data-pres/]) assert.match(site, re);
  // Simulation du clic : seule la puce choisie est « enfoncée » ; un lien sans aria-pressed n'en reçoit pas.
  const choisirPuce = new Function(`${app.match(/const choisirPuce = [^\n]+/)[0]} return choisirPuce;`)();
  const puce = (a) => { const at = new Map(a ? [['aria-pressed', 'false']] : []), cl = new Set(); return { at, cl, classList: { toggle: (c, v) => (v ? cl.add(c) : cl.delete(c)) }, hasAttribute: (k) => at.has(k), setAttribute: (k, v) => at.set(k, String(v)) }; };
  const l = [puce(true), puce(true), puce(false)]; choisirPuce(l, l[1]);
  assert.deepEqual(l.map((x) => x.at.get('aria-pressed')), ['false', 'true', undefined]); assert.ok(l[1].cl.has('actif') && !l[0].cl.has('actif'));
});

test('panel32 8 : poids : site/app.js ne grossit pas (avant le tour 32 : 432 010 octets, 313 467 une fois minifié)', () => {
  const min = app.split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.trim()).filter(Boolean).join('\n');
  // Contrôle terrain du 19/12/2026 : plafonds relevés à 433 100 et 314 000 octets (+ 1 090 et + 533) pour les corrections P1 et P2
  // (favoris des soirées France, Occitanie et renommées, bloc « Entrée gratuite », lieux sans horaires, recherche). Budget de
  // outils/tester-site.cjs inchangé (319 736 octets minifiés).
  // 21/12/2026 : plafonds relevés à 433 400 et 314 250 octets (+ 300 et + 250) : panneau « week-end » vide sur ordinateur le samedi et le
  // dimanche (fenêtre du week-end fausse), repli sur les prochaines soirées. Budget de outils/tester-site.cjs inchangé (319 736 octets).
  // 26/12/2026 : plafonds relevés à 436 900 et 316 900 octets (+ 3 500 et + 2 650 au plus) : micro-interactions demandées par le fondateur
  // (application de ses skills : pastille de sélecteur qui glisse, compteur en fondu, champ qui tremble, code promo qui se transforme).
  // Budget de outils/tester-site.cjs inchangé (319 736 octets minifiés).
  assert.ok(Buffer.byteLength(app) <= 436900, `app.js : ${Buffer.byteLength(app)} octets`);
  assert.ok(Buffer.byteLength(min) <= 316900, `app.min.js : ${Buffer.byteLength(min)} octets`);
});
