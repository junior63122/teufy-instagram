// Panel tour 31 (simulé, pas de vraies personnes), lot RECHERCHE : dates écrites (« 19 décembre », « 26/12 », « 12月19日 », « 19 ديسمبر »),
// âge jamais lu comme une date, argot du week-end (« ce we », « on sort où »), « boire un verre » = bars ouverts ce soir, Noël (christmas eve,
// nochebuena, boxing day), mot tapé au début d'un mot (« uber » ≠ Auberge), lieu nommé gardé après Entrée, demandes d'organisateur, questions
// pratiques (taxi, parking, remboursement, fermeture), focus après Entrée, formulaire « organisateur » pré-rempli, et poids du script.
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
return { reponseRecherche, teteActive, texteIntention, sansMotsIntention, comprendreRecherche, soireesCouche, ctxSoirees, phraseGenerique, aliasRech, raccourciSeul, RACCOURCIS,
  destinationEntree, pagePro, pistesPages, pistesHonnetes, texteSansMot, motTape, contient, trouveTexte, promosACacher, textePrixRelache, lieuxNomEntier, norm, netRech,
  TEXTES_PISTES, TENUE, DETAIL_LIEU, jourDuMois, versLatin, champManquant, textePasCeSoir, pagePro, RACCOURCIS_BASE };`);


const INDEX = [
  { n: 'High Club', d: 'Club · Nice', u: 'clubs-bars/high-club/', q: 'high club nice promenade', h: [{ j: [5, 6], de: '23:30', a: '06:00' }] },
  { n: 'Le Six', d: 'Bar · Nice', u: 'clubs-bars/le-six/', q: 'le six bar nice lgbt' },
  { n: 'L’Eden Bar', d: 'Bar · Six-Fours-les-Plages', u: 'clubs-bars/eden/', q: 'l eden bar six fours les plages' },
  { n: 'Auberge TAO', d: 'Restaurant · Biot', u: 'restaurants/tao/', q: 'auberge tao biot' },
  { n: 'Kelly’s Pub', d: 'Pub · Nice', u: 'clubs-bars/kellys/', q: 'kelly s pub nice' },
];
const S = (n, j, h, v, q, x = {}) => ({ n, j, d: Date.parse(`${j}T${h}:00Z`), v, q, u: n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ...x });
const SOIREES = [
  S('Brodinski', '2026-12-11', '22:00', 'Nice', 'brodinski frigo 16 nice techno', { s: ['techno'], p: 15, b: 1 }),
  S('Apéro offert', '2026-12-12', '18:00', 'Nice', 'apero offert nice', { s: ['house'], p: 0, b: 'g' }),
  S('Zona de Perreo', '2026-12-19', '23:00', 'Nice', 'zona de perreo frigo 16 nice reggaeton', { s: ['latino'], p: 10 }),
  S('Okilebo', '2026-12-19', '22:00', 'Cannes', 'okilebo cannes afro', { s: ['afro'] }),
  S('Santa’s House Party', '2026-12-21', '22:00', 'Cannes', 'santa s house party cannes house', { s: ['house'] }),
  S('X-Mas Party by Nightcore', '2026-12-26', '22:00', 'Nice', 'x mas party by nightcore l antre nice techno', { s: ['techno'], p: 12 }),
  S('Réveillon à Nice', '2026-12-31', '22:00', 'Nice', 'reveillon nice teufynouvelan', { s: ['house'], p: 40 }),
];
const R = A(structuredClone(INDEX), SOIREES);
const noms = (r) => r.soirees.map((x) => x.n);
const jPlus = (n) => new Date(Date.parse('2026-12-09T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

test('panel31 1 : dates écrites dans les 6 langues, jamais un âge', () => {
  for (const [q, L] of [['soirée 19 décembre nice', 'fr'], ['party 19 december nice', 'en'], ['party december 19th nice', 'en'], ['festa 19 dicembre Nizza', 'it'], ['fiesta 19 diciembre niza', 'es'], ['soirée le 19/12 nice', 'fr'], ['12月19日 尼斯', 'zh'], ['19 ديسمبر نيس', 'ar']]) {
    const r = R.reponseRecherche(q, L); assert.deepEqual(noms(r), ['Zona de Perreo'], q); assert.ok(!/decembre|december|dicembre|diciembre/.test(r.info), `${q} : jamais « Pas de « décembre » »`);
  }
  assert.deepEqual(R.jourDuMois(' 26/12 ', jPlus), { date: '2026-12-26', mot: '26/12', reste: '  ' });
  assert.equal(R.jourDuMois(' 5 janvier ', jPlus).date, '2027-01-05', 'date passée : l’an prochain');
  assert.equal(R.jourDuMois(' 31 fevrier ', jPlus), null, 'date impossible');
  assert.equal(R.versLatin('12月19日'), '19/12');
  // Rien ce jour-là : on le dit, puis les prochaines.
  assert.equal(R.reponseRecherche('soirée 24 décembre', 'fr').honneteSoirees, 'Rien d’annoncé le 24 décembre pour l’instant ; les prochaines soirées :');
  assert.match(R.reponseRecherche('24 ديسمبر', 'ar').honneteSoirees, /^لا شيء معلن يوم 24 ديسمبر/);
  // Un âge n'est jamais une date : la phrase de l'âge.
  for (const [q, L] of [['can a 17 year old get in', 'en'], ['party for 18 year olds', 'en'], ['mon fils de 17 ans peut il entrer en boite', 'fr']]) {
    const r = R.reponseRecherche(q, L); assert.equal(r.infoDediee, R.TEXTES_PISTES.age[L === 'en' ? 1 : 0], q);
    assert.equal(R.comprendreRecherche(R.norm(q), { auj: '2026-12-09', dow: 3 }).date, '', q);
  }
  assert.equal(R.reponseRecherche('dj set 19 nice', 'fr').soirees.c.date, '2026-12-19', '« set » n’est pas un mois');
});

test('panel31 2 : « ce we », « on sort où », « soire » ; « boire un verre » = bars ouverts ce soir', () => {
  const we = noms(R.reponseRecherche('ce week-end', 'fr'));
  assert.ok(we.length >= 2);
  for (const q of ['ce we', 'y a quoi ce we', 'ce wk', 'ce wknd']) assert.deepEqual(noms(R.reponseRecherche(q, 'fr')), we, q);
  const ref = noms(R.reponseRecherche('soirée', 'fr'));
  for (const q of ['on sort où', 'on sort ou', 'soire', 'soirés']) assert.deepEqual(noms(R.reponseRecherche(q, 'fr')), ref, q);
  for (const q of ['ou boire un verre', 'un bar sympa', 'prendre un verre']) {
    assert.equal(R.aliasRech(q), 'bar ce soir', q);
    assert.equal(R.reponseRecherche(q, 'fr').pages[0][0], 'ce-soir/?type=bar#lieux-ouverts', q);
    assert.equal(R.raccourciSeul(R.aliasRech(q), R.RACCOURCIS), 'ce-soir/?type=bar#lieux-ouverts', `Entrée : ${q}`);
  }
  assert.equal(R.aliasRech('boire un verre nice'), 'bar ce soir nice');
  // Entrée : une seule fonction, avec les surnoms de la couche.
  assert.match(app, /const allerRubrique = \(v\) => \{ const q = aliasRech\(norm\(v\)/);
  assert.equal((app.match(/if \(allerRubrique\(/g) || []).length, 3);
});

test('panel31 3 : Noël : même liste quels que soient les mots (christmas eve, nochebuena, boxing day, soirée noel, santa)', () => {
  const ref = ['Santa’s House Party', 'X-Mas Party by Nightcore'];
  for (const [q, L] of [['noel', 'fr'], ['soirée noel', 'fr'], ['christmas eve', 'en'], ['christmas party', 'en'], ['nochebuena', 'es'], ['boxing day party', 'en'], ['réveillon de noël', 'fr'], ['vacances de noel', 'fr'], ['圣诞节', 'zh']]) {
    const r = R.reponseRecherche(q, L); assert.deepEqual(noms(r), ref, q); assert.ok(!/noel|teufynoel/.test(r.info), q);
  }
  assert.deepEqual(noms(R.reponseRecherche('noel nice', 'fr')), ['X-Mas Party by Nightcore']);
  assert.deepEqual(noms(R.reponseRecherche('nochebuena Niza', 'es')), ['X-Mas Party by Nightcore']);
  assert.ok(!R.reponseRecherche('réveillon de noël', 'fr').pages.some(([u]) => u === 'nouvel-an/'), 'Noël, pas le Nouvel An');
  // Étiquette « Compris » : le nom de la rubrique, jamais « teufynoel ».
  assert.match(app, /noel: 'noel\/' \}\)\.map\(\(\[k, u\]\) => \(o\.q\.includes\(`teufy\$\{k\}`\)/);
});

test('panel31 4 : début de mot seulement, « dnb », lieu nommé gardé après Entrée', () => {
  assert.equal(R.contient('auberge tao biot', 'uber'), false); assert.equal(R.contient('six fours les plages', 'six'), true);
  assert.equal(R.contient('le grill du port', 'drill'), false, 'faute : même première lettre');
  assert.equal(R.contient('brodinski frigo 16', 'brodinsky'), true, 'une vraie faute reste trouvée');
  assert.deepEqual(R.reponseRecherche('uber', 'fr').lieux, []);
  assert.equal(R.aliasRech('dnb nice'), 'drum bass nice');
  for (const [q, n] of [['high club ce soir', 'High Club'], ['le six', 'Le Six']]) {
    const r = R.reponseRecherche(q, 'fr'); assert.deepEqual(r.lieux.map((x) => x.n), [n], q); assert.ok(R.teteActive(r), `${q} : la tête de la page après Entrée garde le lieu`);
  }
});

test('panel31 5 : organisateurs, Teufy en arabe, contact, questions pratiques', () => {
  for (const q of ['faire de la pub', 'mettre en avant ma soirée', 'corriger ma soirée', 'prix story', 'promoter', 'promotor', 'anunciar mi fiesta']) {
    const r = R.reponseRecherche(q, 'fr'); assert.deepEqual(r.pages.map(([u]) => u), ['partenaires/'], q); assert.deepEqual(r.lieux, [], q); assert.equal(r.infoDediee, '', q);
    assert.equal(R.destinationEntree(R.norm(q)), 'partenaires/', `Entrée : ${q}`);
  }
  assert.equal(R.pagePro('pub irlandais nice'), null, 'un pub reste un pub');
  assert.equal(R.destinationEntree(R.norm('من هو تيوفي')), 'a-propos/'); assert.equal(R.destinationEntree(R.norm('تيوفي')), 'a-propos/');
  assert.equal(R.destinationEntree(R.norm('how to contact you')), 'contact/');
  const P = R.TEXTES_PISTES;
  for (const [q, L, k] of [['taxi at 4am nice', 'en', 'transport'], ['uber', 'fr', 'transport'], ['parking près de la promenade', 'fr', 'transport'], ['how to get back from Monaco at 5am', 'en', 'transport'], ['come tornare da Monaco di notte', 'it', 'transport'],
    ['remboursement billet', 'fr', 'paiement'], ['ticket refund', 'en', 'paiement'], ['can I pay by card at the door', 'en', 'paiement'], ['is there a cloakroom', 'en', 'paiement'],
    ['what time do clubs close in Nice', 'en', 'fermeture'], ['à quelle heure finit la soirée', 'fr', 'fermeture']]) {
    const r = R.reponseRecherche(q, L); assert.equal(r.infoDediee, P[k][['fr', 'en', 'it'].indexOf(L)], q); assert.ok(R.teteActive(r), q);
    if (k !== 'fermeture') assert.ok(r.sansSoirees, `${q} : pas de liste de soirées sous la phrase`);
  }
  assert.equal(R.pistesHonnetes('club close to the beach', 'en'), null, '« close to » n’est pas une fermeture');
  for (const k of ['paiement', 'fermeture', 'transport']) assert.equal(P[k].length, 6, k);
});

test('panel31 6 : focus et annonce après Entrée ; formulaire « organisateur » pré-rempli', () => {
  assert.match(app, /function allerReponse\(\) \{ const b = premierBlocReponse\(\); if \(!b\) return; b\.scrollIntoView\(\{ behavior: 'auto', block: 'start' \}\); if \(!b\.hasAttribute\('tabindex'\)\) b\.tabIndex = -1; if \(document\.activeElement !== b\) b\.focus\(\{ preventScroll: true \}\); \}/);
  assert.match(app, /className: 'reponse-res' \}\); b\.setAttribute\('role', 'status'\);/);
  const P0 = ['fiche', 'date', 'prix', 'orga'];
  assert.equal(R.champManquant({ nom: 'Nightcore', message: '', motif: 'orga', aPreciser: P0, soiree: 'X-Mas Party by Nightcore' }), null);
  assert.deepEqual(R.champManquant({ nom: 'Nightcore', message: '', motif: 'orga', aPreciser: P0 }), ['orga', 'message'], 'sans soirée : il faut dire quoi');
  assert.deepEqual(R.champManquant({ nom: 'Nightcore', message: '', motif: 'fiche', aPreciser: P0, soiree: 'X' }), ['correction', 'message'], 'une correction dit toujours quoi corriger');
  assert.match(app, /soiree: v\('soiree'\) \|\| v\('date'\) \}\);/);
});

test('panel31 7 : poids : site/app.js ne grossit pas (tour 31 : 432 717 octets, 315 476 une fois minifié)', () => {
  const min = app.split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.trim()).filter(Boolean).join('\n');
  // 19/12/2026 : plafond relevé à 433 100 octets (corrections du contrôle terrain : favoris en ligne et renommés, compteurs, recherche).
  // 21/12/2026 : plafond relevé à 433 400 octets (+ 300) : panneau « week-end » jamais vide (samedi, dimanche, plus rien d'ici dimanche).
  // 26/12/2026 : plafonds relevés à 436 900 et 316 900 octets (+ 3 500 et + 2 650 au plus) : micro-interactions demandées par le fondateur
  // (application de ses skills : pastille de sélecteur qui glisse, compteur en fondu, champ qui tremble, code promo qui se transforme).
  // Budget de outils/tester-site.cjs inchangé (319 736 octets minifiés).
  assert.ok(Buffer.byteLength(app) <= 436900, `app.js : ${Buffer.byteLength(app)} octets`);
  assert.ok(Buffer.byteLength(min) <= 316900, `app.min.js : ${Buffer.byteLength(min)} octets`);
});
