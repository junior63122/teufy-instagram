// Panel tour 24 (09/12/2026), lot « recherche » : suite de la plainte réelle du directeur sur iPhone (la loupe doit comprendre les
// phrases tapées et trouver soirées, bars et boîtes). Les panels critiques sont simulés : ce ne sont pas de vrais humains. Sans réseau ni IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexRecherche, indexSoirees, sigleNom, texteRechercheSoiree } from '../src/site.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { comprendreRecherche, chercherSoireesRech, soireesCouche, villeProcheRech, SYN_RECHERCHE, VILLES_CLUBS, MOTS_COURANTS, styleOkRech, rangStyle, ordreRecherche, aliasRech, rangClub, nomsClubsIndex,
  texteRubriques, texteAutresLieux, texteNbLieux, texteOrganise, texteReouvre, ordreFermes, lieuxPourIntention, intentionLieu, heureFin, heureLangue };`)();

const auj = '2026-12-09'; // mercredi
const CTX = { auj, maintenant: Date.parse('2026-12-09T19:00:00Z') };
const S = (u, j, o = {}) => ({ n: u, u, j, v: o.v || 'Nice', f: o.f || 'nice', s: o.s || [], q: o.q || `${u} nice`, w: o.w ?? (o.q || `${u} nice`), ...(o.g ? { g: o.g } : {}), ...(o.p !== undefined ? { p: o.p } : {}), ...(o.o ? { o: o.o } : {}), d: Date.parse(`${j}T21:00:00Z`) });
// Les vraies soirées citées par le panel (styles et textes de l'index du 09/12/2026).
const ITEMS = [
  S('la-spicy', '2026-12-10', { v: 'Toulon', f: 'var', s: ['shatta'], g: 'shatta club', w: 'shatta club la spicy 100 shatta boka club toulon' }),
  S('honey', '2026-12-11', { v: 'Juan-les-Pins', f: 'antibes', s: ['afro'], g: 'afrobeat shatta dancehall', w: 'afrobeat shatta dancehall honey club x shafro france tour' }),
  S('zona', '2026-12-19', { s: ['latino'], g: 'reggaeton shatta baile funk', w: 'reggaeton shatta baile funk zona de perreo frigo 16 nice', o: 'Latin Addict', q: 'zona de perreo frigo 16 nice latin addict' }),
  S('shafro3', '2026-12-20', { v: 'La Farlède', f: 'var', s: ['afro', 'shatta'], g: 'shatta afrobeat dancehall', w: 'shatta afrobeat dancehall shafro 3 afro shatta bouyon' }),
  S('caribbean', '2026-12-31', { v: 'Toulon', f: 'var', s: ['shatta'], g: 'house afro electro house', w: 'house afro electro house caribbean royal 2027 boka club toulon' }),
  S('fac', '2026-12-11', { s: ['rap', 'commercial'], g: 'electro club', w: 'electro club soiree etudiante fac de medecine high club nice' }),
  S('brodinski', '2026-12-11', { s: ['techno', 'rap'], g: 'techno hip hop rap', w: 'techno hip hop rap brodinski frigo 16 nice', o: 'Panda Events', q: 'brodinski frigo 16 nice panda events' }),
  S('roller', '2026-12-18', { s: ['house'], g: 'disco house funk house', w: 'disco house funk house roller disco gratuit frigo 16 nice', q: 'roller disco gratuit frigo 16 nice rap', p: 0, o: 'Panda Events' }),
  S('mungo', '2026-12-12', { s: [], g: 'drum bass', w: 'drum bass mungo s hi fi frigo 16 nice 109', q: 'mungo s hi fi frigo 16 le 109 nice panda events', o: 'Panda Events' }),
  S('jdt', '2026-12-10', { s: ['techno'], g: 'hard techno techno acid', w: 'hard techno je dis techno l antre nice', q: 'je dis techno l antre nice' }),
  S('bandol', '2026-12-12', { v: 'Bandol', f: 'var', s: ['house'], g: 'house electro', w: 'house electro soirees dj du village de noel de bandol quai', p: 0 }),
  S('jimmyz-soir', '2026-12-12', { v: 'Monaco', f: 'monaco', s: ['house'], g: 'house', w: 'house winter night jimmy z monaco' }),
];
const ids = (l) => l.map((x) => x.u).sort();

test('panel24 1 : une soirée appartient à TOUS ses styles écrits ; le genre affiché qui correspond passe en tête', () => {
  const shatta = A.chercherSoireesRech(ITEMS, 'shatta', CTX).liste;
  for (const u of ['la-spicy', 'honey', 'zona', 'shafro3', 'caribbean']) assert.ok(shatta.some((x) => x.u === u), `« shatta » ⊇ ${u}`);
  const rap = A.chercherSoireesRech(ITEMS, 'rap nice', CTX).liste;
  assert.ok(rap.some((x) => x.u === 'brodinski'), '« rap nice » garde Brodinski (TECHNO · HIP HOP · RAP)');
  assert.ok(!rap.some((x) => x.u === 'roller'), 'les mots-clés cachés (Roller Disco) ne rangent pas une soirée dans le rap');
  // Couche = page : le même ensemble, et en tête une carte dont le genre affiché dit « rap » (jamais « ÉLECTRO · CLUB »).
  const couche = A.soireesCouche(ITEMS, 'rap nice', { ...CTX, max: 50 });
  assert.deepEqual(ids(couche), ids(rap));
  assert.equal(couche[0].u, 'brodinski', JSON.stringify(couche.map((x) => x.u)));
  const cShatta = A.soireesCouche(ITEMS, 'shatta', { ...CTX, max: 50 });
  assert.deepEqual(ids(cShatta), ids(shatta));
  // Même règle pour les cartes de la page : styleOkRech (texte de la carte), rangStyle (genre affiché) puis ordreRecherche.
  const style = new Set(['rap']);
  assert.equal(A.styleOkRech(style, ['techno'], 'TECHNO · HIP HOP · RAP Brodinski'), true);
  assert.equal(A.styleOkRech(new Set(['techno']), ['rap'], 'ÉLECTRO · CLUB soirée étudiante'), false, '« electro » seul ne range pas dans la techno');
  assert.equal(A.rangStyle(style, ['rap', 'commercial'], 'ÉLECTRO · CLUB'), 1);
  assert.equal(A.rangStyle(style, ['techno', 'rap'], 'TECHNO · HIP HOP · RAP'), 0);
  const cs = [{ id: 'fac', rang: 0, st: 1 }, { id: 'brodinski', rang: 1, st: 0 }];
  assert.deepEqual(A.ordreRecherche(cs, true).map((c) => c.id), ['brodinski', 'fac']);
  assert.match(app, /&& styleOkRech\(etat\.style, \(c\.dataset\.styles \|\| ''\)\.split\(' '\), c\.dataset\.sv \?\? texteVisible\(c\)\)/); // AG-03 (terrain 24/12) : hors du français, les styles écrits sur la carte française (data-sv)
  assert.match(app, /const compte = \(\) => cartes\.filter\(\(c\) => \{[^\n]*styleOkRech\(etat\.style,/, 'le compteur de la page suit la même règle');
});

test('panel24 2 : « esta noche » = ce soir, jamais la ville « Niza » ; aucun mot courant des 6 langues n\'est lu comme une ville', () => {
  for (const q of ['discoteca en cannes esta noche', 'cannes esta noche', 'fiesta esta noche en antibes', 'discoteca cannes noche']) {
    const c = A.comprendreRecherche(q, CTX);
    assert.equal(c.ville.size, 1, `${q} : ${[...c.ville]}`); assert.ok(!c.ville.has('nice'), q);
    assert.ok(!c.mots.includes('esta'), q);
  }
  assert.equal(A.comprendreRecherche('cannes esta noche', CTX).quand, 'soir');
  const courants = ('noche noches nuit night notte sera serata tarde tard esta este aqui ahora hoy manana donde cuando nada mucho nous vous elle avec sans chez dans '
    + 'comme toute tous rien bien plus moins tres nine mine more much mind come cosa dove quando anche oggi domani dopo prima molto tutto niente questa nella mare '
    + 'monte mondo mese casa nino ninos nina nombre nuevo nueva nunca cena comer menu mesa calle cine centro noel noir neige note nord nouveau nouvel monde mode mois main '
    + 'canal canard cane canne nicer niche nico mention antique hier fiesta festa party club boite disco bar').split(' ');
  for (const m of courants) assert.equal(A.villeProcheRech(m), null, `« ${m} » n'est pas une ville`);
  // Les vraies fautes de frappe restent comprises.
  assert.equal(A.villeProcheRech('nisse'), 'nice'); assert.equal(A.villeProcheRech('canes'), 'cannes'); assert.equal(A.villeProcheRech('monacco'), 'monaco');
  // Aucun mot de la liste n'est lui-même un nom de ville connu (sinon une vraie ville serait ignorée).
  for (const m of A.MOTS_COURANTS) assert.ok(!A.SYN_RECHERCHE.ville[m] && !A.VILLES_CLUBS[m], m);
});

test('panel24 3 : après Entrée, la réponse en haut (« Compris », piste, puis résultats), jamais un bloc plus bas', () => {
  // La piste honnête (« not activities for kids ») va juste après « Compris », sinon juste avant la liste, jamais dedans.
  assert.match(app, /if \(cp && !cp\.hidden && cp\.parentElement === liste\.parentElement\) cp\.after\(b\); else liste\.before\(b\);/);
  assert.doesNotMatch(app, /\(document\.querySelector\('\.compris'\) \|\| document\.getElementById\('autres-res'\) \|\| document\.getElementById\('aucune'\) \|\| liste\)\.before\(b\)/);
  assert.match(app, /if \(r && r\.parentElement === bloc\.parentElement && bloc\.nextElementSibling !== r\) bloc\.after\(r\);/);
  // Défilement : le premier bloc visible dans l'ordre de la page, rappelé quand les lieux arrivent (4 s au plus après Entrée).
  assert.match(app, /function premierBlocReponse\(\)/);
  assert.match(app, /if \(allerVersLieux && Date\.now\(\) - allerVersLieux < 4000\) \{ allerVersLieux = 0; requestAnimationFrame\(allerReponse\); \}/);
});

test('panel24 4 : lieux ouverts ce soir sans ville, heure de fermeture, boîtes d\'abord pour « boîte samedi soir »', () => {
  const idx = [
    { n: 'Bar Nice', d: 'Bar · Nice', u: 'a/', q: 'bar nice', h: [{ j: [3], de: '18:00', a: '02:00' }] },
    { n: 'Bar Cannes', d: 'Bar · Cannes', u: 'b/', q: 'bar cannes', h: [{ j: [3], de: '18:00', a: '03:00' }] },
    { n: 'Bar Sans Horaire', d: 'Bar · Nice', u: 'c/', q: 'bar sans horaire nice' },
    { n: 'Bar Ferme', d: 'Bar · Nice', u: 'd/', q: 'bar ferme nice', h: [{ j: [5], de: '18:00', a: '02:00' }] },
  ];
  const statut = (x) => (x.h ? (x.h[0].j.includes(3) ? { cls: 'ouvert', fin: x.h[0].a === '02:00' ? 1560 : 1620 } : { cls: 'ferme' }) : { cls: '' });
  const r = A.lieuxPourIntention(idx, A.intentionLieu('bar ouvert ce soir'), 'bar ouvert ce soir', 8, statut);
  assert.deepEqual(r.lieux.map((x) => x.n), ['Bar Nice', 'Bar Cannes'], 'seulement les lieux ouverts d\'après leurs horaires, Nice d\'abord');
  const t = A.lieuxPourIntention(idx, A.intentionLieu('bar ouvert tard'), 'bar ouvert tard', 8, statut);
  assert.equal(t.lieux[0].n, 'Bar Cannes', '« tard » : celui qui ferme le plus tard d\'abord');
  // Heure de fermeture d'un lieu qui ouvre plus tard : 1560 min = 2 h du matin.
  assert.equal(A.heureLangue(A.heureFin(1560), 'fr'), '2h');
  assert.equal(A.heureLangue(A.heureFin(1560), 'en'), '2 am');
  assert.match(app, /st\.cls === 'bientot' && st\.fin != null && st\.fin < 2880 \? `\$\{t\} – \$\{heureLangue\(heureFin\(st\.fin\), L\)\}`/);
  // « on sort ce soir » sans soirée ce soir : le bloc des lieux ouverts ce soir (couche et page).
  assert.match(app, /const intentionSoir = \(q, quand, raison, nbSoirees\) =>/);
  // « boîte samedi soir » : les soirées dans une boîte (nom d'un club de l'index) avant la fête de place publique.
  const noms = A.nomsClubsIndex([{ n: 'Jimmy’z', d: 'Club · Monaco' }, { n: 'Le Six', d: 'Club · Nice' }, { n: 'Bar X', d: 'Bar · Nice' }]);
  assert.deepEqual(noms, ['jimmy z']);
  assert.deepEqual(A.nomsClubsIndex([{ n: 'Village', d: 'Club · Nice' }]), [], 'un nom commun (« Village ») ne range pas la fête du village de Noël en boîte');
  // Toutes les boîtes de la ville fermées ce soir d'après leurs horaires : on le dit (fermes > 0). Panel tour 25 : et elles sont nommées,
  // avec leur statut « fermé ce soir » (avant : aucune boîte nommée, « aucun lieu ouvert » seul).
  const ferme = A.lieuxPourIntention([{ n: 'Skyfall', d: 'Club · Cannes', u: 's/', q: 'skyfall cannes', h: [{ j: [5], de: '23:00', a: '05:00' }] }], A.intentionLieu('club in cannes tonight'), 'club in cannes tonight', 6, () => ({ cls: 'ferme' }));
  assert.deepEqual(ferme.lieux.map((x) => x.n), ['Skyfall']); assert.equal(ferme.statuts.get(ferme.lieux[0]).cls, 'ferme'); assert.equal(ferme.fermes, 1);
  assert.match(app, /\(ouverture && \(lieux\.length \|\| pi\.fermes\)/);
  const l = A.soireesCouche(ITEMS, 'boite samedi soir', { ...CTX, max: 50, nomsClubs: noms });
  assert.equal(l[0].u, 'jimmyz-soir', JSON.stringify(l.map((x) => x.u)));
  assert.ok(l.some((x) => x.u === 'bandol'), 'les autres soirées du samedi restent');
  // Vignette du lieu dans l'index (photo relue ou logo du site), jamais une image distante.
  assert.match(app, /x\.ro \|\| festivalHorsSaison\(x, auj\) \? ' couche-ferme' : '', x\.i \? `\$\{RACINE\}\$\{x\.i\}` : ''/); // panel tour 26 : festivals hors saison aussi
});

test('panel24 5 : compteurs justes et pluriels (6 langues)', () => {
  assert.equal(A.texteRubriques('fr', 1, true), '1 rubrique proposée');
  assert.equal(A.texteRubriques('fr', 2, false), 'Pas de réponse directe, 2 rubriques proposées');
  assert.equal(A.texteRubriques('en', 1, true), '1 section suggested');
  assert.equal(A.texteRubriques('it', 1, true), '1 sezione proposta');
  assert.equal(A.texteRubriques('es', 1, false), 'Sin respuesta directa, 1 sección propuesta');
  assert.equal(A.texteRubriques('ar', 2, true), 'قسمان مقترحان');
  assert.equal(A.texteAutresLieux('fr', 1), 'Voir l’autre lieu');
  assert.equal(A.texteAutresLieux('fr', 2), 'Voir les 2 autres lieux');
  assert.equal(A.texteAutresLieux('en', 1), 'Show 1 more place');
  assert.equal(A.texteAutresLieux('es', 3), 'Ver 3 locales más');
  assert.equal(A.texteNbLieux('fr', 5), '5 lieux'); assert.equal(A.texteNbLieux('fr', 1), '1 lieu');
  // Le nombre annoncé par la couche = le vrai total (celui de la page après Entrée), pas les 6 lignes affichées.
  const c = A.soireesCouche(ITEMS, 'shatta', { ...CTX, max: 2 });
  assert.equal(c.length, 2); assert.equal(c.total, A.chercherSoireesRech(ITEMS, 'shatta', CTX).liste.length);
  // Panel tour 26 : même total, calculé par texteAnnonceCouche (soirées exactes + lieux + artistes ; sinon les rubriques).
  assert.match(app, /annoncer\(texteAnnonceCouche\(\{ soirees: soirees\.total \?\? soirees\.length, exactes: !soirees\.raison \|\| soirees\.raison === 'ville-precise', lieux: lieux\.length, repli: pi\.repli, ville: it\?\.villeNom, artistes: artistes\.length, pages: pages\.length(, [^}]*)? \}, L\)\);/); // panel tour 27 : + aucunOuvert, nourriture
  assert.match(app, /const nS = r\.exactes && !r\.sansSoirees \? r\.soirees : 0, nL = \(r\.repli \|\| r\.aucunOuvert \|\| r\.inconnus \? 0 : r\.lieux - \(r\.horsSaison \|\| 0\)\) \+ \(r\.ouvertsJour \|\| 0\), n = nS \+ nL \+ \(r\.artistes \|\| 0\);/ /* panel tour 27 */);
  assert.match(app, /texteRubriques\(L, r\.pages \|\| PAGES_PISTES\.length, \(r\.pages \|\| 0\) > 0\)/);
  assert.match(app, /b\.textContent = texteAutresLieux\(langueCourte\(\), reste\);/);
  assert.doesNotMatch(app, /'Pas de réponse directe, \{n\} rubriques proposées'/, 'plus de « 1 rubriques »');
});

test('panel24 6 : une adresse hors saison passe en fin avec « Fermé en ce moment »', () => {
  const l = A.ordreFermes([{ n: 'Plage Beau Rivage', ro: '12-18' }, { n: 'Gioia' }, { n: 'Diva' }]);
  assert.deepEqual(l.map((x) => x.n), ['Gioia', 'Diva', 'Plage Beau Rivage']);
  assert.equal(A.texteReouvre('12-18', 'fr', 'fr-FR'), 'Fermé en ce moment, réouverture le 18 décembre');
  assert.equal(A.texteReouvre('12-18', 'en', 'en-GB'), 'Closed at the moment, reopens on 18 December');
  // L'index porte la date de réouverture (même source que /restaurants/, contenus/saisons-nuit.json).
  const idx = indexRecherche({ restos: [{ nom: 'Plage Beau Rivage', ville: 'Nice', categorie: 'restaurant', description: 'plage' }] });
  const pb = idx.find((x) => x.n === 'Plage Beau Rivage');
  if (pb) assert.ok(!pb.ro || /^\d{2}-\d{2}$/.test(pb.ro));
  assert.match(app, /if \(x\?\.ro\) return texteReouvre\(x\.ro, L, T\.locale\);/);
});

test('panel24 7 : « le 109 » = Frigo 16, « jdt » = Je Dis Techno, « Organisé par », organisateur ≠ Artiste', () => {
  assert.equal(A.aliasRech('le 109'), 'frigo 16'); assert.equal(A.aliasRech('soiree au 109 nice'), 'soiree au frigo 16 nice');
  assert.equal(A.aliasRech('109 euros'), '109 euros', 'jamais un prix');
  // « jdt » : sigle de l'organisateur crédité, écrit dans le texte cherché de la soirée (cartes et index) et de sa fiche.
  assert.equal(sigleNom('Je Dis Techno'), 'jdt'); assert.equal(sigleNom('Panda Events'), ''); assert.equal(sigleNom('Reggae Lovers 06'), '');
  assert.match(texteRechercheSoiree({ nom: 'Je-Dis-Techno', organisateur: 'Je Dis Techno', styles: [] }), /(^| )jdt( |$)/);
  const f = A.chercherSoireesRech(ITEMS, 'le 109', CTX).liste;
  assert.deepEqual(ids(f), ids(A.chercherSoireesRech(ITEMS, 'frigo 16', CTX).liste));
  assert.ok(f.length >= 4, JSON.stringify(ids(f)));
  const jdt = [...ITEMS, S('jdt-nye', '2026-12-31', { s: ['techno'], q: 'nouvel an je dis techno jdt le kosma nice' }), S('tocardise', '2026-12-12', { s: ['techno'], q: 'la tocardise edition hard antibes' })];
  jdt[9] = { ...jdt[9], q: 'je dis techno jdt l antre nice' };
  assert.deepEqual(ids(A.chercherSoireesRech(jdt, 'jdt', CTX).liste), ['jdt', 'jdt-nye'], 'jamais « La Tocardise » (le mot « dis » seul)');
  assert.deepEqual(ids(A.soireesCouche(ITEMS, 'le 109', { ...CTX, max: 50 })), ids(f), 'couche = page');
  assert.equal(A.texteOrganise(ITEMS.find((x) => x.u === 'brodinski'), 'panda events', 'fr'), 'Organisé par Panda Events');
  assert.equal(A.texteOrganise(ITEMS.find((x) => x.u === 'brodinski'), 'brodinski', 'fr'), '');
  assert.equal(A.texteOrganise(ITEMS.find((x) => x.u === 'zona'), 'latin addict', 'en'), 'Organised by Latin Addict');
  // Index : un nom crédité comme organisateur de soirées n'est pas classé « Artiste ».
  const idx = indexRecherche({ artistes: [{ nom: 'Latin Addict', slug: 'latin-addict' }, { nom: 'Brodinski', slug: 'brodinski' }], soirees: [{ organisateur: '@latinaddict' }, { organisateur: 'Panda Events' }] });
  assert.equal(idx.find((x) => x.n === 'Latin Addict').d, 'Organisateur');
  assert.equal(idx.find((x) => x.n === 'Brodinski').d, 'Artiste');
  const si = indexSoirees([{ id: 'x-2026-12-19', nom: 'Zona', jour: '2026-12-19', debut: '2026-12-19T22:00:00+01:00', organisateur: 'Latin Addict', genres: 'REGGAETON · SHATTA', styles: ['latino'] }]);
  assert.equal(si[0].o, 'Latin Addict'); assert.equal(si[0].g, 'reggaeton shatta');
});
