// Panel tour 28 (simulé, pas de vraies personnes), lot RECHERCHE : la liste complète après Entrée reprend la réponse de la couche (une
// seule fonction, reponseRecherche), sécurité, enfants, horaires inconnus, kebab, musée, arabe, LGBTQ+, « ce soir » sans ville.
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
return { reponseRecherche, teteActive, pistesHonnetes, comprendreRecherche, texteSansMot, etiquetteMots, etatOuvertureLieux, texteOuvertureLieux,
  texteAnnonceCouche, lieuxPourIntention, intentionLieu, grouperParVille, texteSugg, norm, netRech, statutIndex,
  DETAIL_LIEU, FESTIVALS_GUIDE, SANS_SOIREE_LGBT, TEXTES_PISTES };`);

const tousLesJours = [{ j: [1, 2, 3, 4, 5, 6, 7], de: '20:00', a: '05:00' }];
const INDEX = [
  { n: 'Jimmy’z Monte-Carlo', d: 'Club · Monaco', u: 'clubs-bars/jimmyz/', q: 'jimmy z monte carlo club monaco' },
  { n: 'Twiga Monte-Carlo', d: 'Club · Monaco', u: 'clubs-bars/twiga/', q: 'twiga monte carlo club monaco', h: [{ j: [5, 6], de: '20:00', a: '05:00' }] },
  { n: 'La Rascasse', d: 'Bar · Monaco', u: 'clubs-bars/rascasse/', q: 'la rascasse bar monaco', h: [{ j: [5, 6], de: '19:00', a: '04:00' }] },
  { n: 'Skyfall', d: 'Club · Cannes', u: 'clubs-bars/skyfall/', q: 'skyfall club cannes', h: [{ j: [5, 6], de: '23:00', a: '05:00' }] },
  { n: 'Nice Jazz Fest', d: 'Festival · Nice', u: 'festivals/#nice-jazz', q: 'nice jazz fest festival nice', mo: [7] },
  { n: 'Le Bal des Fous', d: 'Festival · Cannes', u: 'festivals/#bal', q: 'le bal des fous festival cannes', mo: [7, 8] },
  { n: 'Monte-Carlo Sporting Summer Festival', d: 'Festival · Monaco', u: 'festivals/#sporting', q: 'monte carlo sporting summer festival monaco', mo: [7, 8] },
  { n: 'Gioia Restaurant', d: 'Restaurant · Nice', u: 'restaurants/#gioia', q: 'gioia restaurant nice italien soiree' },
  { n: 'Le Cessole', d: 'Resto du soir · Nice', u: 'ce-soir/#resto-soir', q: 'le cessole nice restaurant resto' },
  { n: 'Le Swing', d: 'Bar · Nice', u: 'clubs-bars/swing/', q: 'le swing bar nice lgbtq', h: tousLesJours },
  { n: 'Le Six', d: 'Club · Nice', u: 'clubs-bars/six/', q: 'le six club nice lgbtq' },
  { n: 'Bosphore Kebab', d: 'Manger tard · Cannes', u: 'manger-tard/#bosphore', q: 'bosphore kebab cannes kebab manger tard' },
  { n: 'Royal Food by Night', d: 'Manger tard · Nice', u: 'manger-tard/#royal', q: 'royal food by night nice snack manger tard' },
];
const SOIREES = [
  { n: 'Friday Night DJ Set', j: '2026-12-18', d: Date.parse('2026-12-18T22:00:00Z'), v: 'Monaco', q: 'friday night dj set jimmy z monaco', s: ['house'], u: 'jimmyz-18' },
  { n: 'Showcase #5', j: '2026-12-12', d: Date.parse('2026-12-12T20:00:00Z'), v: 'Cannes', q: 'showcase 5 cannes', s: ['metal'], u: 'showcase' },
  { n: 'Brodinski', j: '2026-12-11', d: Date.parse('2026-12-11T22:00:00Z'), v: 'Nice', q: 'brodinski nice techno', s: ['techno'], u: 'brodinski' },
];
const R = A(structuredClone(INDEX), SOIREES);

test('panel28 1 : la liste complète après Entrée reprend la réponse de la couche (une seule fonction)', () => {
  // Les deux affichages lisent la même réponse.
  assert.match(app, /= reponseRecherche\(brut, L\);\n      const statutTxt/, 'couche');
  assert.match(app, /const L = langueCourte\(\), r = reponseRecherche\(brut, L\);\n    if \(!teteActive\(r\)\)/, 'liste complète');
  // Jamais « Aucune soirée pour … » ni la piste sous une réponse dédiée ; la tête est le premier bloc atteint par Entrée.
  assert.match(app, /for \(const id of \['aucune', 'rac-res', 'autres-res'\]\) \{ const e = document\.getElementById\(id\); if \(e\) e\.hidden = true; \}/);
  assert.match(app, /const vus = \['#reponse-res', /);
  assert.match(app, /\/\/ panel tour 28[^\n]*\n\s*teteReponse\(\);/);
  // « jimmyz dress code » : la fiche du Jimmy'z et la phrase « ce détail n'est pas sur Teufy ».
  const j = R.reponseRecherche('jimmyz dress code', 'en');
  assert.equal(j.infoDediee, R.DETAIL_LIEU.en); assert.deepEqual(j.lieux.map((x) => x.n), ['Jimmy’z Monte-Carlo']); assert.ok(R.teteActive(j));
  // « summer festival », « festival estate » : les festivals du guide avec leur période.
  for (const [q, L] of [['summer festival', 'en'], ['festival estate', 'it']]) {
    const f = R.reponseRecherche(q, L);
    assert.equal(f.infoDediee, R.FESTIVALS_GUIDE[L], q); assert.ok(f.lieux.length >= 3 && f.lieux.every((x) => /^Festival/.test(x.d)), q); assert.ok(R.teteActive(f), q);
  }
  // « monaco samedi », « soirée vendredi cannes » : les clubs et bars ouverts ce jour-là (horaires publiés), en tête de la liste aussi.
  const m = R.reponseRecherche('monaco samedi', 'fr');
  assert.equal(m.titreJour, 'Clubs et bars ouverts samedi à Monaco'); assert.deepEqual(m.oJ.map((o) => o.x.n), ['Twiga Monte-Carlo', 'La Rascasse']); assert.ok(R.teteActive(m));
  const c = R.reponseRecherche('soirée vendredi cannes', 'fr');
  assert.deepEqual(c.oJ.map((o) => o.x.n), ['Skyfall']); assert.ok(R.teteActive(c));
  // « marché de Noël », « christmas market » : la phrase honnête et la rubrique Noël.
  for (const [q, L] of [['marché de noël', 'fr'], ['christmas market', 'en']]) { const n = R.reponseRecherche(q, L); assert.equal(n.infoDediee, R.texteSugg('marche', L), q); assert.ok(R.teteActive(n), q); }
  // Une recherche ordinaire (« brodinski ») n'a pas de tête : la liste des soirées suffit.
  assert.equal(R.teteActive(R.reponseRecherche('brodinski', 'fr')), false);
});

test('panel28 2 : « is it safe to go out in Nice at night » : la page Bien sortir, sans soirée ni étiquette « it safe »', () => {
  for (const [q, L] of [['is it safe to go out in nice at night', 'en'], ['est ce dangereux de sortir a nice la nuit', 'fr'], ['e sicuro uscire a nizza di notte', 'it'], ['es seguro salir en niza por la noche', 'es']]) {
    const h = R.pistesHonnetes(q, L);
    assert.ok(h?.seul, q); assert.deepEqual(h.pages.map((p) => p[0]), ['bien-sortir/'], q); assert.doesNotMatch(h.info, /Nouvel|New Year/);
  }
  // Chinois et arabe : « 安全 », « آمن » ramenés au même mot.
  for (const [q, L] of [['尼斯晚上安全吗', 'zh'], ['هل نيس آمن في الليل', 'ar']]) assert.ok(R.pistesHonnetes(R.netRech(R.norm(q)), L)?.seul, q);
  const r = R.reponseRecherche('is it safe to go out in Nice at night', 'en');
  assert.ok(r.sansSoirees && !r.lieux.length && R.teteActive(r)); assert.equal(r.infoDediee, R.TEXTES_PISTES.securite[1]);
  // Étiquette : jamais un bout de phrase ; un nom connu de plusieurs mots reste cité.
  assert.equal(R.etiquetteMots('it safe', ['brodinski nice techno']), '');
  assert.equal(R.etiquetteMots('pony pony run run', ['pony pony run run alastair lane nice']), 'pony pony run run');
  assert.equal(R.etiquetteMots('brodinski', []), 'brodinski');
  assert.match(app, /const qM = o\.q\.replace\(/); assert.match(app, /etiquetteMots\(qM, /); // panel tour 31
});

test('panel28 3 : enfants : la phrase honnête et Activités, aucune soirée de club dessous', () => {
  for (const [q, L] of [['what to do with kids in nice', 'en'], ['que faire avec des enfants a nice', 'fr'], ['cosa fare con i bambini a nizza', 'it'], ['que hacer con ninos en niza', 'es'], ['尼斯 孩子', 'zh'], ['أطفال نيس', 'ar']]) {
    const h = R.pistesHonnetes(R.netRech(R.norm(q)), L); assert.ok(h?.seul, q); assert.deepEqual(h.pages.map((p) => p[0]), ['activites/'], q);
  }
  const r = R.reponseRecherche('what to do with kids in Nice', 'en');
  assert.ok(r.sansSoirees && R.teteActive(r)); assert.deepEqual(r.lieux, []);
  // Liste complète : réponse seule, toutes les cartes masquées, ni « Compris » ni étiquette.
  assert.match(app, /if \(pistesHonnetes\(netRech\(etat\.q\), langueCourte\(\)\)\?\.seul\) \{ reponseSeule = true; return; \}/);
  assert.match(app, /const ok = !\(reponseSeule && etat\.q\) && !finies\.has\(c\)/, '« Tout effacer » rend les soirées');
});

test('panel28 4 : horaires inconnus = « appelle avant », jamais « aucun n’est ouvert » ; kebab trouve les snacks de nuit', () => {
  const it = R.intentionLieu('resto ouvert ce soir nice'), pi = R.lieuxPourIntention(INDEX, it, 'resto ouvert ce soir nice', 6, R.statutIndex);
  assert.ok(pi.lieux.length >= 2);
  const e = R.etatOuvertureLieux(pi.lieux, pi, it);
  assert.equal(e.aucunOuvert, false); assert.equal(e.inconnus, true);
  assert.equal(R.texteOuvertureLieux(e, 'fr'), 'Horaires non confirmés : appelle avant d’y aller.');
  assert.equal(R.texteAnnonceCouche({ soirees: 0, exactes: true, lieux: 6, inconnus: true, nourriture: true }, 'fr'), '6 lieux proposés, horaires non confirmés : appelle avant');
  assert.doesNotMatch(R.texteAnnonceCouche({ soirees: 0, exactes: true, lieux: 6, inconnus: true, nourriture: true }, 'en'), /No place open/);
  // Tous fermés d'après leurs horaires : « aucun ouvert » ; fermés + inconnus : les deux dits.
  const ferme = { cls: 'ferme' }, a = { n: 'a' }, b = { n: 'b' };
  const ceSoir = { ceSoir: true };
  assert.deepEqual(R.etatOuvertureLieux([a, b], { statuts: new Map([[a, ferme], [b, ferme]]), fermes: 0 }, ceSoir), { aucunOuvert: true, inconnus: false, mixte: false });
  const mixte = R.etatOuvertureLieux([a, b], { statuts: new Map([[a, ferme], [b, { cls: '' }]]), fermes: 0 }, ceSoir);
  assert.ok(mixte.mixte && !mixte.aucunOuvert); assert.match(R.texteOuvertureLieux(mixte, 'fr'), /appelle avant/);
  assert.equal(R.etatOuvertureLieux([a], { statuts: new Map([[a, { cls: 'ouvert' }]]) }, ceSoir).inconnus, false);
  // « kebab ouvert » : kebab, grec et snack se valent ; le mot tapé d'abord, puis les adresses de nuit, Nice d'abord sans ville.
  const k = R.lieuxPourIntention(INDEX, R.intentionLieu('kebab ouvert'), 'kebab ouvert', 6, R.statutIndex);
  assert.deepEqual(k.lieux.map((x) => x.n), ['Bosphore Kebab', 'Royal Food by Night']);
});

test('panel28 5 : musée (phrase puis bouton), arabe « ليلي » mot vide, « soirée lgbt » : les lieux LGBTQ+ du guide', () => {
  const m = R.reponseRecherche('museum', 'en');
  assert.equal(m.infoDediee, R.texteSugg('culture', 'en')); assert.ok(R.teteActive(m));
  // Dans la tête de la liste : la phrase (rac-info) avant les boutons.
  assert.match(app, /<p class="rac-res">\$\{r\.infoDediee \? `<span class="rac-info">\$\{echapper\(r\.infoDediee\)\}<\/span>` : ''\}\$\{pages\}<\/p>/);
  // « نادي ليلي في كان » : ni « ليلي » ni « في » cherchés ou cités.
  const c = R.comprendreRecherche(R.norm('نادي ليلي في كان'), { auj: '2026-12-09' });
  assert.deepEqual(c.mots, []); assert.equal(R.texteSansMot(c, 'mots', 'ar'), '');
  for (const w of ['nocturne', 'notturno', 'nocturno']) assert.deepEqual(R.comprendreRecherche(`club ${w} cannes`, { auj: '2026-12-09' }).mots, [], w);
  // « soirée lgbt » : plus de restaurant (le mot « soirée » de sa fiche) ; les lieux LGBTQ+ et une phrase honnête.
  const it = R.intentionLieu('soiree lgbt');
  assert.deepEqual(R.lieuxPourIntention(INDEX, it, 'soiree lgbt', 6).lieux.map((x) => x.n).sort(), ['Le Six', 'Le Swing']);
  const l = R.reponseRecherche('soirée lgbt', 'fr');
  assert.equal(l.infoDediee, R.SANS_SOIREE_LGBT.fr); assert.ok(l.lieux.every((x) => /lgbtq/.test(x.q)));
});

test('panel28 6 : « ce soir » sans ville : lieux groupés par ville (Nice d’abord), « tard » garde l’heure de fermeture', () => {
  const g = R.grouperParVille([{ d: 'Bar · Monaco', n: 1 }, { d: 'Bar · Nice', n: 2 }, { d: 'Pub · Toulon', n: 3 }, { d: 'Bar · Monaco', n: 4 }, { d: 'Pub · Nice', n: 5 }]);
  assert.deepEqual(g.map((x) => x.n), [2, 5, 1, 4, 3]);
  const ouvert = () => ({ cls: 'ouvert' });
  const idx = [{ n: 'Gustave', d: 'Bar · Monaco', q: 'gustave bar monaco', u: 'g/' }, { n: 'Wayne', d: 'Pub · Nice', q: 'wayne pub nice', u: 'w/' }, { n: 'Barathym', d: 'Pub · Toulon', q: 'barathym pub toulon', u: 'b/' }, { n: 'Américain', d: 'Bar · Monaco', q: 'americain bar monaco', u: 'a/' }];
  const r = R.lieuxPourIntention(idx, { ...R.intentionLieu('on sort ce soir bar club'), soiree: false, ceSoir: true }, '', 8, ouvert);
  assert.ok(r.parVille); assert.deepEqual(r.lieux.map((x) => x.n), ['Wayne', 'Gustave', 'Américain', 'Barathym']);
  assert.equal(R.lieuxPourIntention(idx, R.intentionLieu('bar ouvert tard'), 'bar ouvert tard', 8, ouvert).parVille, false);
  // Couche et liste : une section par ville.
  assert.match(app, /villes\.length > 1 \? villes\.map\(\(\[v, l\]\) => section\(`\$\{titreLieux\} · \$\{v\}`/);
  assert.match(app, /const grpV = parIntention\.parVille && trouves === parIntention\.lieux \? groupesVille\(trouves\) : \[\];/);
});
