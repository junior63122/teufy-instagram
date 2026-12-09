// Panel tour 29 (simulé, pas de vraies personnes), lot RECHERCHE : décor de l'en-tête qui ne peut plus l'agrandir (P0 du tour 28),
// mots d'intention (« billet brodinski »), « drag » ≠ Draguignan, « ليلي », jour demandé (« discoteca Monaco sabato »), « pas cher ce
// soir », flèches en arabe, « bar de tapas » sans soirée sans rapport.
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
return { sansMotsIntention, texteIntention, prefixeVilleSeul, textePasCeSoir, MOTS_LATINS, reponseRecherche, teteActive, pistesHonnetes, comprendreRecherche, texteSansMot, etiquetteMots, etatOuvertureLieux, texteOuvertureLieux,
  texteAnnonceCouche, lieuxPourIntention, intentionLieu, grouperParVille, texteSugg, norm, netRech, statutIndex,
  DETAIL_LIEU, FESTIVALS_GUIDE, SANS_SOIREE_LGBT, TEXTES_PISTES };`);

const tousLesJours = [{ j: [1, 2, 3, 4, 5, 6, 7], de: '20:00', a: '05:00' }];
const INDEX = [
  { n: 'Jimmy’z Monte-Carlo', d: 'Club · Monaco', u: 'clubs-bars/jimmyz/', q: 'jimmy z monte carlo club monaco' },
  { n: 'Twiga Monte-Carlo', d: 'Club · Monaco', u: 'clubs-bars/twiga/', q: 'twiga monte carlo club monaco', h: [{ j: [5, 6], de: '20:00', a: '05:00' }] },
  { n: 'Sass Café', d: 'Club · Monaco', u: 'clubs-bars/sass/', q: 'sass cafe club monaco', h: tousLesJours },
  { n: 'Le Swing', d: 'Bar · Nice', u: 'clubs-bars/swing/', q: 'le swing bar nice', h: tousLesJours },
  { n: 'Magnolia', d: 'Bar · Nice', u: 'clubs-bars/magnolia/', q: 'magnolia bar nice tapas' },
  { n: 'Au Bureau', d: 'Resto du soir · Draguignan', u: 'ce-soir/#au-bureau', q: 'au bureau resto du soir draguignan restaurant' },
  { n: 'Kantin', d: 'Resto du soir · Draguignan', u: 'ce-soir/#kantin', q: 'kantin resto du soir draguignan restaurant' },
  { n: 'DRY Restaurant', d: 'Restaurant · Nice', u: 'restaurants/#dry', q: 'dry restaurant nice', sa: { de: '05-01', a: '09-30' } },
  { n: 'Le Cessole', d: 'Restaurant · Nice', u: 'restaurants/#cessole', q: 'le cessole restaurant nice' },
  { n: 'Royal Food by Night', d: 'Manger tard · Nice', u: 'manger-tard/#royal', q: 'royal food by night nice snack manger tard' },
];
const SOIREES = [
  { n: 'Brodinski', j: '2026-12-11', d: Date.parse('2026-12-11T22:00:00Z'), v: 'Nice', q: 'brodinski nice techno high club', s: ['techno'], u: 'brodinski', b: 1 /* panel tour 30 : billetterie connue */ },
  { n: 'La Spicy', j: '2026-12-10', d: Date.parse('2026-12-10T23:00:00Z'), v: 'Toulon', q: 'la spicy toulon shatta', s: ['shatta'], u: 'la-spicy', p: 15 },
  { n: 'Gare Croisette', j: '2026-12-12', d: Date.parse('2026-12-12T18:00:00Z'), v: 'Cannes', q: 'gare croisette cannes drag dj set karaoke', s: ['house'], u: 'gare' },
  { n: 'Friday Night DJ Set', j: '2026-12-18', d: Date.parse('2026-12-18T22:00:00Z'), v: 'Monaco', q: 'friday night dj set monaco', s: ['house'], u: 'friday', p: 30 },
  { n: 'Apéro gratuit', j: '2026-12-12', d: Date.parse('2026-12-12T19:00:00Z'), v: 'Nice', q: 'apero nice', s: ['house'], u: 'apero', p: 5 },
  { n: 'Ben Carter', j: '2026-12-10', d: Date.parse('2026-12-10T22:00:00Z'), v: 'Nice', q: 'ben carter nice house toute la nuit', s: ['house'], u: 'ben', p: 20 },
];
const R = A(structuredClone(INDEX), SOIREES);

test('panel29 1 (P0) : le décor ne peut plus agrandir l’en-tête, la réponse reste à l’écran après Entrée', () => {
  // La toile est posée par-dessus l'en-tête par son style en ligne, même si la règle .decor-hero manque dans la feuille de style.
  const toile = entre('const TOILE_DECOR = ', ';\n');
  for (const r of ['position:absolute', 'inset:0', 'width:100%', 'height:100%', 'pointer-events:none']) assert.ok(toile.includes(r), r);
  const decor = entre('function decorSaison(', 'function demarrerApresChargement(');
  assert.ok(decor.indexOf('toile.style.cssText = TOILE_DECOR') < decor.indexOf('?.after(toile)'), 'style posé avant l’insertion');
  assert.match(decor, /if \(getComputedStyle\(hero\)\.position === 'static'\) hero\.style\.position = 'relative';/);
  // Garde-fou : si l'en-tête change de taille quand la toile est redimensionnée, le décor est retiré.
  assert.match(decor, /if \(toileAgrandit\(H, hero\.getBoundingClientRect\(\)\.height\)\) \{ arrete = true; toile\.remove\(\); arret\.remove\(\);/);
  const toileAgrandit = new Function(`${ligneDe('const toileAgrandit = ')}; return toileAgrandit;`)();
  assert.equal(toileAgrandit(1123, 1123), false); assert.equal(toileAgrandit(1123, 1123.5), false); assert.equal(toileAgrandit(1123, 2246), true);
  // Après Entrée ou ?q= : la réponse est rappelée si l'en-tête change de hauteur dans les 4 s (sauf si la personne a défilé).
  assert.match(app, /allerReponse\(\); garderReponse\(\);/);
  assert.match(app, /if \(cartes\.length\) \{ allerReponse\(\); garderReponse\(\); \}/);
  // Contrôle de bout en bout : outils/tester-site.cjs vérifie sur l'accueil téléphone que la réponse est à l'écran après Entrée.
  const ts = readFileSync(new URL('../outils/tester-site.cjs', import.meta.url), 'utf8');
  assert.match(ts, /réponse invisible après Entrée/); assert.match(ts, /canvas\.decor-hero/);
});

test('panel29 2 : « billet / tickets / horaire / prix + nom » : la soirée et sa réponse (jour, heure, prix, billetterie)', () => {
  for (const [q, L] of [['billet brodinski', 'fr'], ['brodinski billet', 'fr'], ['tickets brodinski', 'en'], ['horaire brodinski', 'fr'], ['prix brodinski', 'fr'], ['biglietti brodinski', 'it']]) {
    const r = R.reponseRecherche(q, L);
    assert.deepEqual(r.soirees.map((x) => x.n), ['Brodinski'], q); assert.ok(R.teteActive(r), q);
    assert.match(r.infoDediee, /^Brodinski/, q);
  }
  assert.equal(R.reponseRecherche('billet brodinski', 'fr').infoDediee, 'Brodinski : vendredi 11 décembre à 23h. Prix : non annoncé. Billets : le lien de la billetterie officielle est sur la fiche de la soirée.');
  // Prix connu : écrit tel quel ; « billets la spicy ».
  const s = R.reponseRecherche('billets la spicy', 'fr');
  assert.deepEqual(s.soirees.map((x) => x.n), ['La Spicy']); assert.match(s.infoDediee, /Prix : dès 15\u00a0€/); assert.match(s.infoDediee, /à minuit/);
  assert.match(R.texteIntention({ n: 'X', j: '2026-12-12', p: 0 }, 'en'), /Price: free/);
  // Jamais retiré quand la phrase entière trouve déjà quelque chose, ni sans nom derrière.
  assert.equal(R.sansMotsIntention('prix', ['brodinski']), null);
  assert.equal(R.sansMotsIntention('place garibaldi', ['place garibaldi nice']), null);
  assert.deepEqual(R.sansMotsIntention('billet brodinski', ['brodinski nice']), { q: 'brodinski', intention: 'billet' });
  assert.equal(R.sansMotsIntention('billet inconnu', ['brodinski nice']), null);
  // « prix » seul garde la phrase générale sur les prix.
  assert.equal(R.reponseRecherche('prix', 'fr').infoDediee, R.TEXTES_PISTES.prix[0]);
  // La liste complète après Entrée cherche aussi la soirée sans le mot d'intention.
  assert.match(app, /etat\.q = qSansIntention\(aliasRech\(norm\(v\)\)\);/);
  assert.match(app, /etat\.qBrut = q0; etat\.q = qSansIntention\(aliasRech\(norm\(q0\)\)\);/);
});

test('panel29 3 : « drag » ≠ Draguignan ; « ليلي » n’est jamais cherché ; lieux fermés pour la saison en dernier', () => {
  const d = R.reponseRecherche('drag', 'fr');
  assert.deepEqual(d.lieux, []); assert.deepEqual(d.soirees.map((x) => x.n), ['Gare Croisette']);
  assert.equal(R.prefixeVilleSeul('au bureau resto du soir draguignan', 'drag', ['Draguignan']), true);
  assert.equal(R.prefixeVilleSeul('gare croisette cannes drag dj', 'drag', ['Cannes']), false);
  assert.equal(R.prefixeVilleSeul('au bureau draguignan', 'draguignan', ['Draguignan']), false);
  // « ليلي » (nocturne) seul : rien de cherché (avant : « nuit » trouvé dans le texte de Ben Carter).
  assert.equal(R.norm('ليلي'), '');
  const l = R.reponseRecherche('ليلي', 'ar'); assert.equal(l.soirees.length, 0);
  assert.equal(R.norm('مطعم ليلي'), 'manger tard'); assert.equal(R.norm('نادي ليلي في كان'), 'club cannes');
  // Restaurant fermé pour la saison (dates publiées) : après les autres.
  const it = R.intentionLieu('restaurant nice'), r = R.lieuxPourIntention(INDEX, it, 'restaurant nice', 6, R.statutIndex);
  assert.equal(r.lieux.at(-1).n, 'DRY Restaurant'); assert.ok(r.lieux.length >= 2);
});

test('panel29 4 : « discoteca Monaco sabato » : les lieux ouverts samedi, jamais « fermé ce soir » ; « pas cher ce soir » garde le prix', () => {
  const m = R.reponseRecherche('discoteca Monaco sabato', 'it');
  assert.deepEqual(m.oJ.map((o) => o.x.n).sort(), ['Sass Café', 'Twiga Monte-Carlo']); assert.ok(R.teteActive(m));
  assert.equal(m.pi.jour, '2026-12-12'); assert.ok(!m.lieux.some((x) => m.oJ.some((o) => o.x === x)), 'pas deux fois le même lieu');
  assert.match(app, /\/\/ panel tour 29[^\n]*\n\s*if \(pi\?\.jour\) return pr;/);
  assert.match(app, /\$\{lieuxDabord \? blocJour \+ blocLieux \+ blocSoirees/);
  // Ce soir (même jour) : les statuts de ce soir restent.
  assert.equal(R.reponseRecherche('club monaco', 'fr').pi.jour, undefined);
  // « pas cher ce soir » : aucune soirée à moins de 10 € ce soir : on le dit, puis les prochaines à moins de 10 €, sans bars au hasard.
  const p = R.reponseRecherche('pas cher ce soir', 'fr');
  assert.deepEqual(p.lieux, []); assert.deepEqual(p.soirees.map((x) => x.n), ['Apéro gratuit']);
  assert.equal(p.honneteSoirees, 'Pas de soirée à moins de 10 € ce soir ; les prochaines :');
  assert.equal(R.textePasCeSoir({ quand: 'soir', lu: ['gratuit'], prix: 'gratuit' }, 'date', 'en'), 'No free party tonight; the next ones:');
});

test('panel29 5 : flèches dans le sens de lecture (arabe) ; « bar de tapas » : les lieux, sans soirée ajoutée', () => {
  // Liste des lieux après Entrée et tuiles de suggestion : plus de « → » écrit en dur.
  assert.match(app, /const flecheLecture = /);
  assert.match(entre('    const lienAutre = (x) =>', '\n'), /<span aria-hidden="true">\$\{flecheLecture\(\)\}<\/span>/);
  const fl = new Function(`${ligneDe('const flecheLecture = ')}; return flecheLecture;`)();
  assert.equal(fl({ documentElement: { dir: 'rtl' } }), '←'); assert.equal(fl({ documentElement: { dir: 'ltr' } }), '→'); assert.equal(fl(null), '→');
  const t = R.reponseRecherche('bar de tapas en Niza', 'es');
  assert.deepEqual(t.lieux.map((x) => x.n), ['Magnolia']); assert.ok(t.lieuSeul && t.sansSoirees && R.teteActive(t)); assert.equal(t.info, '');
  // Liste complète : la réponse seule (les lieux), sans « Entendido » ni soirées.
  assert.match(app, /if \(r\.lieuSeul && !reponseSeule\) \{ reponseSeule = true; compris = null; majCompris\(\); appliquer\(\); return; \}/);
  // Une recherche de soirée garde ses soirées.
  assert.equal(R.reponseRecherche('brodinski', 'fr').lieuSeul, false);
});
