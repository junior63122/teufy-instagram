// Panel tour 30 (simulé, pas de vraies personnes), lot RECHERCHE : billetterie dite seulement si la fiche en a une, phrases de base
// (« ou faire la fete », « teuf », « soirée »), pages pro (partenaire, avantages, contact, qui est Teufy), questions pratiques (âge, tenue,
// fauteuil roulant, dégustation, « high club ce soir »), Noël en chinois et en arabe, réveillon « barata », « prix entrée boite nice »,
// « sortir mercredi » un mercredi, codes promo masqués sous une réponse de confiance.
// Fonctions extraites de site/app.js comme les autres tests de recherche ; données d'essai écrites ici (jamais l'index du jour).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { billetIndex } from '../src/site.mjs';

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
return { reponseRecherche, teteActive, texteIntention, sansMotsIntention, comprendreRecherche, soireesCouche, ctxSoirees, phraseGenerique, aliasRech, raccourciSeul, RACCOURCIS,
  destinationEntree, pagePro, pistesPages, pistesHonnetes, texteSansMot, motTape, contient, trouveTexte, promosACacher, textePrixRelache, lieuxNomEntier, norm, netRech,
  TEXTES_PISTES, TENUE, DETAIL_LIEU };`);

const INDEX = [
  { n: 'Jimmy’z Monte-Carlo', d: 'Club · Monaco', u: 'clubs-bars/jimmyz/', q: 'jimmy z monte carlo club monaco' },
  { n: 'Sass Café', d: 'Club · Monaco', u: 'clubs-bars/sass/', q: 'sass cafe club monaco', h: [{ j: [1, 2, 3, 4, 5, 6, 7], de: '20:00', a: '05:00' }] },
  { n: 'High Club', d: 'Club · Nice', u: 'clubs-bars/high-club/', q: 'high club nice promenade', h: [{ j: [5, 6], de: '23:30', a: '06:00' }] },
  { n: 'Le Six', d: 'Bar · Nice', u: 'clubs-bars/le-six/', q: 'le six bar nice lgbt' },
  { n: 'Boka Club', d: 'Club · Nice', u: 'clubs-bars/boka/', q: 'boka club nice' },
  { n: 'Kelly’s Pub', d: 'Pub · Nice', u: 'clubs-bars/kellys/', q: 'kelly s pub nice' },
];
const S = (n, j, h, v, q, x = {}) => ({ n, j, d: Date.parse(`${j}T${h}:00Z`), v, q, u: n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ...x });
const SOIREES = [
  S('La Spicy', '2026-12-10', '23:00', 'Toulon', 'la spicy toulon shatta', { s: ['shatta'], p: 10, b: 'i' }),
  S('Brodinski', '2026-12-11', '22:00', 'Nice', 'brodinski frigo 16 nice techno', { s: ['techno'], p: 15, b: 1 }),
  S('Apéro offert', '2026-12-12', '18:00', 'Nice', 'apero offert nice', { s: ['house'], p: 0, b: 'g' }),
  S('Soirée sans lien', '2026-12-13', '21:00', 'Cannes', 'soiree sans lien cannes house', { s: ['house'] }),
  S('X-Mas Party by Nightcore', '2026-12-26', '22:00', 'Nice', 'x mas party by nightcore l antre nice techno', { s: ['techno'], p: 12 }),
  S('Réveillon à Nice', '2026-12-31', '22:00', 'Nice', 'reveillon nice teufynouvelan', { s: ['house'], p: 40 }),
  S('Réveillon à Biot', '2026-12-31', '21:00', 'Biot', 'reveillon biot teufynouvelan', { s: ['house'], p: 30, f: 'antibes' }),
  S('Réveillon à Saint-Tropez', '2026-12-31', '20:00', 'Saint-Tropez', 'reveillon saint tropez port teufynouvelan', { s: ['house'], p: 5, f: 'var' }),
];
const R = A(structuredClone(INDEX), SOIREES);

test('panel30 1 : « billets / prix + soirée » ne parle de billetterie officielle que si la fiche en a une', () => {
  assert.match(R.reponseRecherche('billets brodinski', 'fr').infoDediee, /Billets : le lien de la billetterie officielle est sur la fiche de la soirée\.$/);
  const sp = R.reponseRecherche('billets la spicy', 'fr').infoDediee;
  assert.match(sp, /^La Spicy : /); assert.doesNotMatch(sp, /billetterie officielle/);
  assert.match(sp, /Pas de billetterie en ligne annoncée : infos sur l’Instagram de l’organisateur/);
  assert.match(R.texteIntention({ n: 'X', j: '2026-12-12', p: 0, b: 'g' }, 'fr'), /Prix : gratuit\. Réservation gratuite : le lien est sur la fiche/);
  assert.match(R.texteIntention({ n: 'X', j: '2026-12-12' }, 'fr'), /Pas de billetterie en ligne annoncée : infos sur la fiche de la soirée, ou sur place\.$/);
  assert.match(R.texteIntention({ n: 'X', j: '2026-12-12', b: 'i' }, 'en'), /No online ticketing announced: info on the organiser’s Instagram/);
  for (const L of ['fr', 'en', 'it', 'es', 'zh', 'ar']) for (const b of [1, 'g', 'i', undefined]) assert.doesNotMatch(R.texteIntention({ n: 'X', j: '2026-12-12', b }, L), /\{b\}|undefined/, `${L} ${b}`);
  // Index de la loupe : même règle que le bouton de la fiche (Billets, Réserver (gratuit), Voir sur Instagram, Infos).
  assert.deepEqual(billetIndex({ url: 'https://shotgun.live/fr/events/brodinski', prix: 15 }), { b: 1 });
  assert.deepEqual(billetIndex({ url: 'https://shotgun.live/fr/events/apero', prix: 0 }), { b: 'g' });
  assert.deepEqual(billetIndex({ url: 'https://www.instagram.com/p/Dgpp4ZqCKPk/', prix: 10 }), { b: 'i' });
  assert.deepEqual(billetIndex({ instagram: 'lantretechno' }), { b: 'i' });
  assert.deepEqual(billetIndex({ url: 'https://www.ville-nice.fr/agenda/fete', prix: 0 }), {});
  assert.deepEqual(billetIndex({}), {});
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /\.\.\.billetIndex\(s\) \/\* panel tour 30/);
});

test('panel30 2 : « ou faire la fete », « on fait la fête où », « soirée pour danser », « teuf », « soirée » : les prochaines soirées', () => {
  const ref = R.soireesCouche(SOIREES, 'cette semaine', R.ctxSoirees()).map((x) => x.n);
  assert.ok(ref.length >= 3);
  for (const q of ['ou faire la fete', 'on fait la fête où ?', 'soirée pour danser', 'teuf', 'soirée', 'soirees', 'party', 'fiesta', 'حفلة']) {
    assert.equal(R.phraseGenerique(R.norm(q).replace(/[^a-z0-9]+/g, ' ').trim()), true, q);
    const r = R.reponseRecherche(q, 'fr');
    assert.deepEqual(r.soirees.map((x) => x.n), ref, q); assert.equal(r.vide, false, q);
  }
  // Pas une phrase générique : un mot de boîte, un style, un prix, un nom ou un moment gardent leur sens.
  for (const q of ['club', 'boite', 'soiree techno', 'fiesta gratis', 'soiree brodinski', 'on fait la fete ce soir', 'after matin', '']) assert.equal(R.phraseGenerique(q), false, q);
  assert.equal(R.aliasRech('teuf'), 'cette semaine'); assert.equal(R.aliasRech('le 109'), 'frigo 16');
  assert.deepEqual(R.reponseRecherche('soiree techno', 'fr').soirees.map((x) => x.n)[0], 'Brodinski');
});

test('panel30 3 : pages pro et Teufy (partenaire, tarifs, ajouter ma soirée, organisateur, avantages, contact, qui est Teufy)', () => {
  const attendu = { partenaire: 'partenaires/', partenariat: 'partenaires/', tarifs: 'partenaires/', 'ajouter ma soiree': 'partenaires/', 'publier ma soiree': 'partenaires/', organisateur: 'partenaires/',
    'add my event': 'partenaires/', avantages: 'avantages/', 'code promo': 'avantages/', 'promo codes': 'avantages/', contact: 'contact/', 'contact us': 'contact/', contatti: 'contact/',
    'qui est teufy': 'a-propos/', 'what is teufy': 'a-propos/', 'que es teufy': 'a-propos/', 'c est quoi teufy': 'a-propos/', 'qui sommes nous': 'a-propos/', 'about us': 'a-propos/' };
  for (const [q, u] of Object.entries(attendu)) {
    assert.equal(R.raccourciSeul(q, R.RACCOURCIS), u, `Entrée : ${q}`);
    assert.ok(R.reponseRecherche(q, 'fr').pages.some(([p]) => p === u), `couche : ${q}`);
  }
  // Chinois, arabe, espagnol : la page aussi.
  assert.ok(R.reponseRecherche('Teufy 是什么', 'zh').pages.some(([p]) => p === 'a-propos/'));
  assert.ok(R.reponseRecherche('联系', 'zh').pages.some(([p]) => p === 'contact/'));
  assert.ok(R.reponseRecherche('اتصال', 'ar').pages.some(([p]) => p === 'contact/'));
  // « pub teufy », « qué es Teufy » : la page pro seule (ni pubs ni soirée au hasard), et Entrée y mène.
  for (const [q, u] of [['pub teufy', 'partenaires/'], ['qué es Teufy', 'a-propos/'], ['contact teufy', 'contact/']]) {
    const r = R.reponseRecherche(q, 'es'); assert.deepEqual(r.lieux, [], q); assert.ok(r.sansSoirees, q);
    assert.equal(R.destinationEntree(R.norm(q)), u, q);
  }
  assert.equal(R.pagePro('is teufy a scam'), null); assert.equal(R.pagePro('partenaire'), null, 'sans « teufy » : raccourci habituel');
  // Toujours une recherche : « tarifs brodinski » répond sur la soirée ; « bde » : soirées étudiantes et page BDE.
  assert.match(R.reponseRecherche('tarifs brodinski', 'fr').infoDediee, /^Brodinski/);
  assert.deepEqual(R.reponseRecherche('bde', 'fr').pages.map(([u]) => u).slice(0, 2), ['soirees-etudiantes/', 'bde/']);
  // Repli sans résultat : les lieux de sortie d'abord, jamais « Où manger après la boîte » en tête.
  assert.deepEqual(R.pistesPages('fr').map(([u]) => u), ['clubs-bars/', 'after/', 'restaurants/', 'manger-tard/']);
});

test('panel30 4 : âge, tenue, fauteuil roulant, dégustation, « high club ce soir »', () => {
  for (const [q, L] of [['minimum age to enter a club', 'en'], ['âge minimum boîte de nuit', 'fr'], ['what age to get into clubs', 'en'], ['soirée 18 ans', 'fr'], ['年龄 夜店', 'zh']]) {
    const r = R.reponseRecherche(q, L); assert.equal(r.infoDediee, R.TEXTES_PISTES.age[['fr', 'en', 'it', 'es', 'zh', 'ar'].indexOf(L)], q); assert.ok(R.teteActive(r), q);
  }
  assert.match(R.TEXTES_PISTES.age[0], /en général réservée aux 18 ans/); assert.match(R.TEXTES_PISTES.age[0], /fixé par son organisateur/);
  // Tenue sans lieu nommé : la phrase et les boîtes de la ville ; avec un lieu nommé (même de plusieurs mots courts) : sa fiche.
  const m = R.reponseRecherche('dress code monaco', 'en');
  assert.equal(m.infoDediee, R.TENUE.en); assert.equal(m.pages[0][0], 'clubs-bars/?type=club#v-monaco');
  assert.equal(R.reponseRecherche('dress code for clubs in Monaco', 'en').infoDediee, R.TENUE.en);
  for (const [q, n] of [['dress code high club', 'High Club'], ['tenue high club', 'High Club'], ['dress code le six', 'Le Six'], ['dress code jimmyz', 'Jimmy’z Monte-Carlo']]) {
    const r = R.reponseRecherche(q, 'fr'); assert.deepEqual(r.lieux.map((x) => x.n), [n], q); assert.equal(r.infoDediee, R.DETAIL_LIEU.fr, q);
  }
  assert.deepEqual(R.lieuxNomEntier(INDEX, 'six fours').map((x) => x.n), [], 'un mot seul du nom ne suffit pas');
  // « high club ce soir » : le lieu, sans « Ce détail n'est pas sur Teufy ».
  const h = R.reponseRecherche('high club ce soir', 'fr');
  assert.deepEqual(h.lieux.map((x) => x.n), ['High Club']); assert.notEqual(h.infoDediee, R.DETAIL_LIEU.fr); assert.ok(!h.info.includes('Ce détail'));
  // Fauteuil roulant : la page Accessibilité et « pas encore relevé », jamais une liste de clubs.
  for (const [q, L] of [['wheelchair accessible club', 'en'], ['soirée accessible fauteuil roulant', 'fr'], ['silla de ruedas discoteca', 'es'], ['轮椅 夜店', 'zh'], ['كرسي متحرك', 'ar']]) {
    const r = R.reponseRecherche(q, L);
    assert.deepEqual(r.lieux, [], q); assert.ok(r.sansSoirees, q); assert.deepEqual(r.pages.map(([u]) => u), ['accessibilite/'], q);
    assert.match(r.infoDediee, /relevé|checked|verificato|comprobado|核实|التحقق/, q);
    assert.equal(R.pistesHonnetes(R.netRech(R.norm(q)), L)?.seul, true, `après Entrée : réponse seule (${q})`);
  }
  assert.deepEqual(R.pistesHonnetes('prix accessible', 'fr'), R.pistesHonnetes('prix', 'fr'), '« accessible » seul (prix) n’est pas le fauteuil');
  // Dégustation, spectacle, marché de Noël, musée : une phrase d'explication.
  for (const q of ['dégustation whisky', 'spectacle cabaret', 'christmas market', 'museum']) { const r = R.reponseRecherche(q, 'fr'); assert.ok(r.infoDediee && R.teteActive(r), q); }
  assert.equal(R.reponseRecherche('dégustation whisky', 'fr').infoDediee, R.TEXTES_PISTES.degustation[0]);
});

test('panel30 5 : Noël en chinois et en arabe, réveillon « barata », « prix entrée boite nice », « sortir mercredi »', () => {
  // « noel » trouve aussi X-Mas / Christmas et le mot de Noël des cartes traduites.
  assert.ok(R.contient('x mas party by nightcore', 'noel')); assert.ok(R.contient('圣诞派对 尼斯', 'noel')); assert.ok(R.contient('حفلة عيد الميلاد', 'noel'));
  for (const [q, L] of [['圣诞节 尼斯', 'zh'], ['عيد الميلاد نيس', 'ar'], ['noël nice', 'fr']]) {
    const r = R.reponseRecherche(q, L); assert.deepEqual(r.soirees.map((x) => x.n), ['X-Mas Party by Nightcore'], q); assert.ok(!/noel/.test(r.info), q);
  }
  // Un mot traduit en interne est cité tel qu'il a été tapé.
  assert.equal(R.motTape('noel', '圣诞节 尼斯'), '圣诞节'); assert.equal(R.motTape('noel', 'عيد الميلاد نيس'), 'عيد الميلاد'); assert.equal(R.motTape('jazz', 'jazz nice'), 'jazz');
  assert.equal(R.texteSansMot({ mots: ['noel'] }, 'mots', 'zh', [], '圣诞节 尼斯'), '暂无「圣诞节」相关活动。其他选择：');
  // Réveillon pas cher à Nice : les réveillons de Nice à d'autres prix (dit), avant toute autre ville.
  const n = R.reponseRecherche('fiesta de nochevieja en Niza barata', 'es');
  assert.deepEqual(n.soirees.map((x) => x.n), ['Réveillon à Nice']); assert.equal(n.honneteSoirees, 'Nada a ese precio en Niza por ahora; en Niza, a otros precios:');
  assert.equal(R.textePrixRelache({ lu: ['nice'] }, 'prix', 'fr'), 'Rien à ce prix-là à Nice pour l’instant ; à Nice, à d’autres prix :');
  // Ville élargie : la plus proche d'abord (de Monaco : Nice avant Biot, Saint-Tropez en dernier).
  const c = R.soireesCouche(SOIREES, 'nye monaco', R.ctxSoirees());
  assert.equal(c.raison, 'ville'); assert.deepEqual(c.map((x) => x.n), ['Réveillon à Nice', 'Réveillon à Biot', 'Réveillon à Saint-Tropez']);
  // « prix entrée boite nice » : question générale (jamais une soirée au hasard) ; « prix brodinski nice » : la soirée.
  const p = R.reponseRecherche('prix entrée boite nice', 'fr'); assert.equal(p.infoDediee, R.TEXTES_PISTES.prix[0]);
  assert.equal(R.sansMotsIntention('prix entree boite nice', ['brodinski frigo 16 nice techno']), null);
  assert.deepEqual(R.sansMotsIntention('prix brodinski nice', ['brodinski frigo 16 nice techno']), { q: 'brodinski nice', intention: 'prix' });
  // « sortir mercredi » un mercredi : ce soir.
  const w = R.comprendreRecherche('sortir mercredi', { auj: '2026-12-09', dow: 3 }); assert.equal(w.quand, 'soir'); assert.equal(w.date, '');
  assert.equal(R.comprendreRecherche('sortir jeudi', { auj: '2026-12-09', dow: 3 }).date, '2026-12-10');
  assert.equal(R.reponseRecherche('sortir mercredi', 'fr').honneteSoirees, 'Pas de soirée ce soir ; les prochaines :');
  assert.match(app, /const c = comprendreRecherche\(etat\.q, \{ auj, jPlus, dow,/, 'la page connaît aujourd’hui');
});

test('panel30 6 : codes promo jamais sous une réponse de confiance ni sous une recherche vide', () => {
  const h = (q) => R.pistesHonnetes(q, 'en');
  assert.equal(R.promosACacher({ q: 'is teufy a scam', visibles: 3, honnete: h('is teufy a scam'), seule: false }), true);
  assert.equal(R.promosACacher({ q: 'is it safe', visibles: 0, honnete: h('is it safe'), seule: true }), true);
  assert.equal(R.promosACacher({ q: 'kids', visibles: 0, honnete: h('kids'), seule: true }), true);
  assert.equal(R.promosACacher({ q: 'spectacle cabaret', visibles: 0, honnete: h('spectacle cabaret'), seule: false }), true);
  assert.equal(R.promosACacher({ q: 'zzzzqx', visibles: 0, honnete: null, seule: false }), true);
  assert.equal(R.promosACacher({ q: 'techno', visibles: 12, honnete: null, seule: false }), false);
  assert.equal(R.promosACacher({ q: '', visibles: 0, honnete: null, seule: false }), false, 'recherche effacée : le bloc revient');
  assert.match(app, /if \(sp\) sp\.hidden = promosACacher\(\{ q: etat\.q, visibles, honnete: h, seule: reponseSeule \}\);/);
});
