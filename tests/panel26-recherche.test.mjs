// Panel tour 26 (09/12/2026), lot « recherche » : libellés traduits, phrases honnêtes non contradictoires, rangement des lieux et des
// soirées, festivals hors saison, nombre annoncé au lecteur d'écran, noms de lieux composés. Les panels critiques sont simulés : ce ne
// sont pas de vrais humains. Sans réseau ni IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexRecherche } from '../src/site.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { comprendreRecherche, chercherSoireesRech, soireesCouche, intentionLieu, lieuxPourIntention, texteSansMot, textePasCeSoir,
  texteAutreStyle, separerAutreStyle, descIndex, motTrouveCache, pisteRecherche, festivalHorsSaison, texteSaisonFestival, ordreFermes, texteAnnonceCouche, netRech };`)();

const auj = '2026-12-09'; // mercredi
const CTX = { auj, maintenant: Date.parse('2026-12-09T19:00:00Z') };
const S = (u, j, o = {}) => ({ n: o.n || u, u, j, v: o.v || 'Nice', f: o.f || 'nice', s: o.s || [], g: o.g || '', q: o.q || `${u} ${o.g || ''} nice`, w: o.w ?? (o.q || `${u} ${o.g || ''} nice`), d: Date.parse(`${j}T21:00:00Z`) });
const LANGUES = ['en', 'it', 'es', 'zh', 'ar'];

test('panel26 1 : « Resto du soir », « Manger tard », « Restaurant » traduits ; jamais « « restaurant » » entre guillemets', () => {
  const idx = indexRecherche({ tardifs: [{ nom: 'Menthe Et Balico', ville: 'Antibes', type: 'resto-soir' }, { nom: 'Multari', ville: 'Nice', type: 'manger-tard', slug: 'multari' }] });
  const menthe = idx.find((x) => x.n === 'Menthe Et Balico'), multari = idx.find((x) => x.n === 'Multari');
  assert.equal(menthe.d, 'Resto du soir · Antibes'); assert.equal(multari.d, 'Manger tard · Nice');
  for (const L of LANGUES) for (const d of [menthe.d, multari.d, 'Restaurant · Nice']) {
    const t = A.descIndex(d, L);
    assert.doesNotMatch(t, /Resto du soir|Manger tard/, `${L} : ${t}`);
    assert.ok(t !== d || L === 'en' && /^Restaurant/.test(d), `${L} : ${d} non traduit`);
  }
  assert.equal(A.descIndex(menthe.d, 'en'), 'Dinner spot · Antibes');
  assert.equal(A.descIndex(multari.d, 'it'), 'Cibo a tarda notte · Nice');
  assert.equal(A.descIndex('Restaurant · Nice', 'zh'), '餐厅 · Nice');
  assert.equal(A.descIndex(menthe.d, 'fr'), menthe.d);
  // Le mot de type tapé (restaurant, resto, soir) n'est jamais répété entre guillemets : le type affiché le dit déjà.
  for (const mots of [['restaurant'], ['sushi', 'restaurant', 'antibes'], ['resto', 'soir'], ['bar'], ['club']])
    assert.equal(A.motTrouveCache(mots, 'menthe et balico resto du soir antibes', menthe.q), '', mots.join(' '));
  // Un vrai mot caché reste montré (il explique le résultat), l'étiquette LGBTQ+ aussi.
  assert.equal(A.motTrouveCache(['groove'], 'x club nice', 'x nice funk groove'), 'groove'); // panel tour 27 : sans guillemets
  assert.equal(A.motTrouveCache(['lgbt'], 'le swing bar nice', 'le swing nice gay lgbt lgbtq queer'), 'LGBTQ+');
});

test('panel26 2 : « Pas de « X » annoncé » seulement si rien ne répond à X ; « dopo », « después » ne sont pas des styles', () => {
  const lgbt = [{ n: 'Le Swing', d: 'Bar · Nice', q: 'le swing nice gay lgbt lgbtq queer' }, { n: 'Le Glam', d: 'Club · Nice', q: 'le glam nice gay lgbt lgbtq queer' }];
  const c = A.comprendreRecherche('bar lgbt nice', CTX);
  assert.ok(c.mots.includes('lgbt'));
  assert.equal(A.texteSansMot(c, 'mots', 'fr'), 'Pas de « lgbt » annoncé pour l’instant. Autres pistes :', 'sans lieu montré');
  const t = A.texteSansMot(c, 'mots', 'fr', lgbt);
  assert.doesNotMatch(t, /Pas de « lgbt » annoncé/); assert.equal(t, 'Pas de soirée LGBTQ+ annoncée pour l’instant ; autres soirées :');
  assert.equal(A.texteSansMot(c, 'mots', 'en', lgbt), 'No LGBTQ+ party listed for now; other parties:');
  // Les lieux montrés pour la phrase (même calcul que le bloc « Lieux ») satisfont le mot.
  const it = A.intentionLieu('bar lgbt nice'), r = A.lieuxPourIntention([...lgbt, { n: 'Trafalbar', d: 'Bar à cocktails · Nice', q: 'trafalbar nice' }], it, 'bar lgbt nice', 8);
  assert.deepEqual(r.lieux.map((x) => x.n), ['Le Swing', 'Le Glam']);
  assert.doesNotMatch(A.texteSansMot(c, 'mots', 'fr', r.lieux), /« lgbt »/);
  // « jazz » : aucun lieu ne le porte : la phrase reste.
  assert.match(A.texteSansMot(A.comprendreRecherche('concert jazz', CTX), 'mots', 'fr', lgbt), /^Pas de concert jazz annoncé/); // panel tour 32
  // Mots de liaison des 6 langues.
  for (const q of ['dove mangiare dopo la discoteca a nizza', 'donde comer despues de la discoteca en niza', 'manger apres la boite nice', 'eat after the club nice', 'mangiare prima della serata'])
    assert.equal(A.texteSansMot(A.comprendreRecherche(q, CTX), 'mots', 'it'), '', q);
  // Câblage : couche (lieux affichés) et page (lieux de la phrase, recalculés quand l'index arrive).
  assert.match(app, /sansMot = soirees\.length(?: && !nommes\.length)? \? texteSansMot\(soirees\.c, soirees\.raison, L, lieux(?:, brut)?\) : ''/);
  assert.match(app, /texteSansMot\(compris\.c, compris\.raison, langueCourte\(\), enTete \? trouves : \[\](?:, etat\.qBrut)?\)/);
});

test('panel26 3 : ouverts maintenant d\'abord ; le type précis d\'abord ; une soirée DJ n\'est ni un concert ni « les prochaines » d\'un autre style', () => {
  const bars = [
    { n: 'Trafalbar', d: 'Bar à cocktails · Nice', q: 'trafalbar nice' }, { n: 'Le Swing', d: 'Bar · Nice', q: 'le swing nice' },
    { n: 'Bull-Dog', d: 'Pub · Nice', q: 'bull dog nice' }, { n: 'Wayne’s Bar', d: 'Pub · Nice', q: 'wayne s bar nice' },
  ];
  const st = (x) => (x.n === 'Wayne’s Bar' ? { cls: 'ouvert', fin: 1560 } : { cls: 'bientot', fin: 1590 });
  const it = A.intentionLieu('bar ouvert maintenant nice');
  assert.equal(A.lieuxPourIntention(bars, it, 'bar ouvert maintenant nice', 8, st).lieux[0].n, 'Wayne’s Bar');
  // « tard » : l'heure de fermeture range toujours (le plus tard d'abord).
  assert.equal(A.lieuxPourIntention(bars, A.intentionLieu('bar ouvert tard nice'), 'bar ouvert tard nice', 8, st).lieux[0].n !== 'Wayne’s Bar', true);
  // « rooftop bar nice » : le seul rooftop en premier.
  const toits = [...bars, { n: 'Up Town Bar', d: 'Bar · Nice', q: 'up town bar nice' }, { n: 'Bocca Nissa', d: 'Rooftop · Nice', q: 'bocca nissa nice' }];
  assert.equal(A.lieuxPourIntention(toits, A.intentionLieu('rooftop bar nice'), 'rooftop bar nice', 8).lieux[0].n, 'Bocca Nissa');
  assert.equal(A.lieuxPourIntention(toits, A.intentionLieu('pub nice'), 'pub nice', 8).lieux[0].d, 'Pub · Nice');
  // « live music tonight » / « concert jazz » : la soirée DJ (classée live, genre house) passe après les vrais concerts, marquée.
  const items = [
    S('bandol', '2026-12-12', { n: 'Soirées DJ du Village de Noël de Bandol', s: ['live'], g: 'house electro', w: 'house electro soirees dj du village de noel de bandol concerts live' }),
    S('thursday', '2026-12-17', { n: 'Thursday Live Sessions - Dirty Deep', s: ['live'], g: 'blues live', w: 'blues live thursday live sessions dirty deep monaco' }),
    S('fatcat', '2026-12-18', { n: 'FAT CAT Live', s: ['live'], g: 'funk', w: 'funk fat cat live le retour du groove nice' }),
    S('brodinski', '2026-12-11', { s: ['techno', 'rap'], g: 'techno hip hop rap', w: 'techno hip hop rap brodinski frigo 16 nice' }),
    S('fac', '2026-12-11', { n: 'Soirée étudiante Fac de Médecine', s: ['rap', 'commercial'], g: 'electro club', w: 'electro club soiree etudiante fac de medecine high club nice' }),
    S('rapnight', '2026-12-13', { s: ['rap'], g: 'rap', w: 'rap night nice' }),
  ];
  for (const q of ['live music tonight', 'concert jazz', 'live']) {
    const c = A.soireesCouche(items, q, { ...CTX, max: 50 });
    assert.notEqual(c[0].u, 'bandol', q); assert.equal(c.at(-1).u, 'bandol', q);
    assert.equal(c.bons, c.length - 1, q);
  }
  assert.equal(A.texteAutreStyle(new Set(['live']), ['live'], 'HOUSE · ELECTRO', 'en', 'Soirées DJ du Village de Noël de Bandol'), 'Different style listed (DJ · house · electro)');
  assert.equal(A.texteAutreStyle(new Set(['live']), ['live'], 'BLUES · LIVE', 'fr', 'Thursday Live Sessions'), '');
  assert.equal(A.texteAutreStyle(new Set(['live']), ['live'], 'house electro', 'fr'), '', 'sans titre DJ : rien de supposé');
  // « hip hop tonight » : Fac (électro) après les soirées hip hop, sous « Autres idées », jamais parmi « les prochaines ».
  const h = A.soireesCouche(items, 'hip hop tonight', { ...CTX, max: 50 });
  assert.deepEqual(h.map((x) => x.u), ['brodinski', 'rapnight', 'fac']); assert.equal(h.bons, 2);
  assert.match(app, /\(i && i === soirees\.bons \? `<p class="couche-info">\$\{echapper\(AUTRES_IDEES\[L\] \|\| AUTRES_IDEES\.fr\)\}<\/p>` : ''\)/);
  // Page après Entrée : mêmes soirées marquées rangées en fin de liste, sous « Autres idées ».
  assert.match(app, /trier\(\);\n    marquerAutreStyle\(\);\n    rangerAutres\(\);\n    paginer\(\);/);
  assert.match(app, /c\.querySelector\('h3'\)\?\.textContent \|\| '', compris\?\.c\?\.lu\);/);
});

test('panel26 4 : « summer festival » propose la page Festivals ; festivals hors saison : leur période, après le reste', () => {
  assert.equal(A.pisteRecherche('summer festival', 'en').u, 'festivals/');
  assert.equal(A.pisteRecherche('festival ete nice', 'fr').u, 'festivals/');
  assert.equal(A.pisteRecherche('techno nice', 'fr'), null);
  // Index : les mois du festival (période officielle du guide), rien quand elle est inconnue ou toute l'année.
  const idx = indexRecherche({ festivals: [{ nom: 'Nice Jazz Fest', ville: 'Nice', periode: 'mi-juillet ou fin juillet', styles: 'Jazz' }, { nom: 'Monte-Carlo Sporting Summer Festival', ville: 'Monaco', periode: 'juillet et août' },
    { nom: 'La Mescla Festival', ville: 'Toulon', periode: "toute l'année" }, { nom: 'Sans date', ville: 'Nice', periode: '' }, { nom: 'Esprit Festival', ville: 'Région PACA', periode: 'automne, hiver et printemps' }] });
  const f = (n) => idx.find((x) => x.n === n);
  assert.deepEqual(f('Nice Jazz Fest').mo, [7]); assert.deepEqual(f('Monte-Carlo Sporting Summer Festival').mo, [7, 8]);
  assert.equal(f('La Mescla Festival').mo, undefined); assert.equal(f('Sans date').mo, undefined);
  assert.equal(A.texteSaisonFestival(f('Nice Jazz Fest'), auj, 'fr', 'fr-FR'), 'Hors saison (en juillet)');
  assert.equal(A.texteSaisonFestival(f('Monte-Carlo Sporting Summer Festival'), auj, 'en', 'en-GB'), 'Off-season (in July – August)');
  assert.equal(A.texteSaisonFestival(f('Nice Jazz Fest'), '2026-06-20', 'fr', 'fr-FR'), '', 'le mois d\'avant : en saison');
  assert.equal(A.texteSaisonFestival(f('Esprit Festival'), auj, 'fr', 'fr-FR'), '', 'en saison en décembre');
  assert.equal(A.texteSaisonFestival(f('Sans date'), auj, 'fr', 'fr-FR'), '', 'période inconnue : rien de deviné');
  // Hors saison : après les lieux et festivals de la saison.
  const l = A.ordreFermes([f('Nice Jazz Fest'), f('Esprit Festival'), { n: 'Le Six', d: 'Club · Nice', q: 'le six nice' }], auj);
  assert.deepEqual(l.map((x) => x.n), ['Esprit Festival', 'Le Six', 'Nice Jazz Fest']);
  // Données réelles : Nice Jazz Fest porte ses mois dans l'index publié dès la prochaine construction (index construit par le robot).
  assert.match(app, /texteSaisonFestival\(x, auj, L, T\.locale\)/);
  assert.match(app, /trouves\.every\(\(x\) => festivalHorsSaison\(x, auj\)\)\) \{ if \(liste\.nextElementSibling !== bloc\) liste\.after\(bloc\); \}/);
});

test('panel26 5 : le nombre annoncé compte ce qui correspond ; un repli le dit ; couche et page partent des mêmes lieux', () => {
  assert.equal(A.texteAnnonceCouche({ soirees: 0, exactes: true, lieux: 6, repli: true, ville: 'Nice', artistes: 0, pages: 2 }, 'fr'), 'Pas de cette cuisine précisée ; 6 restos à Nice proposés');
  assert.equal(A.texteAnnonceCouche({ soirees: 0, exactes: true, lieux: 6, repli: true, ville: 'Nice', artistes: 0, pages: 2 }, 'en'), 'This cuisine is not listed; 6 restaurants in Nice suggested');
  assert.doesNotMatch(A.texteAnnonceCouche({ soirees: 0, exactes: true, lieux: 6, repli: true, ville: 'Nice', pages: 2 }, 'fr'), /6 résultats/);
  assert.equal(A.texteAnnonceCouche({ soirees: 13, exactes: true, lieux: 0, pages: 1 }, 'fr'), '13 résultats');
  assert.equal(A.texteAnnonceCouche({ soirees: 1, exactes: true, lieux: 0, pages: 1 }, 'en'), '1 result');
  assert.equal(A.texteAnnonceCouche({ soirees: 11, exactes: false, lieux: 0, pages: 1 }, 'fr'), 'Rien d’exact ; 11 pistes proches proposées');
  assert.equal(A.texteAnnonceCouche({ soirees: 34, exactes: false, lieux: 4, pages: 0 }, 'fr'), '4 résultats');
  assert.equal(A.texteAnnonceCouche({ soirees: 0, exactes: true, lieux: 0, pages: 1 }, 'fr'), '1 rubrique proposée');
  // « sushi nice » : la couche (6 lignes) et la page (8 lignes) partent du même calcul, donc des mêmes premiers lieux.
  const idx = ['Gioia', 'Diva', 'Magnolia', 'Le Cessole', 'Rosa', 'Lou', 'Bianca', 'Oz'].map((n) => ({ n, d: 'Restaurant · Nice', q: `${n.toLowerCase()} nice restaurant` }));
  const it = A.intentionLieu('sushi nice'), six = A.lieuxPourIntention(idx, it, 'sushi nice', 6), huit = A.lieuxPourIntention(idx, it, 'sushi nice', 8);
  assert.ok(six.repli && huit.repli); assert.deepEqual(huit.lieux.slice(0, 6).map((x) => x.n), six.lieux.map((x) => x.n));
  assert.match(app, /lieuxPourIntention\(INDEX, it, itMot \? q : '', 6, statutIndex\)/);
  assert.match(app, /lieuxPourIntention\(INDEX, it, intentionLieu\(q\) \? q : '', 8, statutIndex\)/);
});

test('panel26 6 : « glass club » trouve le Glass Club (classé bar à cocktails) ; « club cannes » reste les boîtes', () => {
  const idx = [
    { n: 'Glass Club Cannes', d: 'Bar à cocktails · Cannes', q: 'glass club cannes cannes' },
    { n: 'Jimmy’z', d: 'Club · Monaco', q: 'jimmy z monaco' }, { n: 'Boka Club', d: 'Club · Toulon', q: 'boka club toulon' },
    { n: 'Skyfall', d: 'Club · Cannes', q: 'skyfall cannes' }, { n: 'Up Town Bar', d: 'Bar · Nice', q: 'up town bar nice' },
  ];
  for (const q of ['glass club', 'glass club cannes', 'le glass club'])
    assert.deepEqual(A.lieuxPourIntention(idx, A.intentionLieu(q), q, 6).lieux.map((x) => x.n), ['Glass Club Cannes'], q);
  assert.deepEqual(A.lieuxPourIntention(idx, A.intentionLieu('up town club'), 'up town club', 6).lieux.map((x) => x.n), ['Up Town Bar']);
  assert.deepEqual(A.lieuxPourIntention(idx, A.intentionLieu('club cannes'), 'club cannes', 6).lieux.map((x) => x.n), ['Skyfall']);
  // Données réelles du site : « glass club » trouve bien le Glass Club.
  const vrai = JSON.parse(readFileSync(new URL('../site/recherche.json', import.meta.url), 'utf8'));
  if (vrai.some((x) => /^Glass Club/.test(x.n))) assert.match(A.lieuxPourIntention(vrai, A.intentionLieu('glass club'), 'glass club', 6).lieux[0]?.n || '', /^Glass Club/);
});
