// Suites du contrôle terrain du 30/12/2026 : chaque défaut restant corrigé a le test qui l'aurait détecté. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCRIPT_CS, lieuxAfterCeSoir, precisionMinuit } from '../src/site.mjs';
import { TRAD_FIXES } from '../src/site-langues.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const app = lire('site/app.js'), site = lire('src/site.mjs');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { styleEcrit, styleOkRech, statutLieu };`)();

// Faux DOM minimal du bloc « Ce soir » : deux groupes (live, tard), des cartes data-debut / data-fin.
const faux = (cartes) => {
  const groupe = (nom) => { const g = { nom, hidden: nom === 'live', enfants: [] };
    g.rangee = { contains: (c) => g.enfants.includes(c), appendChild: (c) => { for (const x of groupes) x.enfants = x.enfants.filter((y) => y !== c); g.enfants.push(c); } };
    g.querySelector = (q) => (q === '.carte:not([hidden])' ? g.enfants.find((c) => !c.hidden) || null : null); return g; };
  const groupes = [groupe('live'), groupe('tard')];
  for (const [debut, fin, nom = 'tard'] of cartes) groupes.find((g) => g.nom === nom).enfants.push({ hidden: false, getAttribute: (k) => (k === 'data-fin' ? fin : debut) });
  const section = { hidden: false, querySelector: (q) => (q === '[data-groupe=live] .rangee' ? groupes[0].rangee : null),
    querySelectorAll: (q) => (q === '.carte' ? groupes.flatMap((g) => g.enfants) : groupes) };
  return { section, groupes };
};
const jouer = (dom) => { globalThis.document = { getElementById: (id) => (id === 'ce-soir' ? dom.section : null) }; try { new Function(SCRIPT_CS)(); } finally { delete globalThis.document; } };

test('suites 30/12 (CLS 0,35 à 0,70 à 2 h) : soirées finies du bloc « Ce soir » cachées avant le premier affichage', () => {
  // Le script suit le bloc dans la page et son empreinte est dans la CSP.
  assert.match(site, /<\/section>\$\{soir\.length \? `<script>\$\{SCRIPT_CS\}<\/script>` : ''\}`;/);
  assert.match(site, /'sha256-\$\{HASH_CS\}'/);
  const h = 3600e3, n = Date.now(), iso = (ms) => new Date(ms).toISOString();
  // Toutes finies (fin publiée passée, ou début + 6 h passé) : le bloc entier se cache, plus rien ne bouge après app.js.
  const fini = faux([[iso(n - 3 * h), iso(n - 60e3)], [iso(n - 7 * h), '']]);
  jouer(fini);
  assert.equal(fini.section.hidden, true);
  // Une soirée commencée passe dans « En ce moment », une soirée à venir reste dans « Plus tard ».
  const mix = faux([[iso(n - 3 * h), iso(n - 60e3)], [iso(n - 600e3), iso(n + 2 * h)], [iso(n + 60e3), '']]);
  jouer(mix);
  assert.equal(mix.section.hidden, false);
  assert.equal(mix.groupes[0].hidden, false); assert.equal(mix.groupes[0].enfants.length, 1);
  assert.equal(mix.groupes[1].hidden, false); assert.deepEqual(mix.groupes[1].enfants.map((c) => c.hidden), [true, false]);
});

test('suites 30/12 (Arkitek, set techno « avec boucles et percussions live ») : pas rangé dans « Concerts live »', () => {
  const live = new Set(['live']);
  assert.equal(A.styleEcrit('live', 'techno arkitek raw techno after set hybride avec boucles et percussions live l antre nice'), false);
  assert.equal(A.styleOkRech(live, ['techno'], 'set hybride avec boucles et percussions live'), false);
  // Un vrai concert le reste.
  assert.equal(A.styleEcrit('live', 'le piume di morris concert live au quartier du poulpe'), true);
  assert.equal(A.styleOkRech(live, ['live'], 'concert los liiiicos port hercule monaco'), true);
});

test('suites 30/12 (Naya Club Cannes) : jamais « Fermé ce soir » la nuit du Nouvel An d’après des horaires de semaine', () => {
  const naya = { plages: [{ j: [5, 6], de: '24:00', a: '05:00' }] };
  assert.equal(A.statutLieu(naya, { jour: 3, min: 1320, mmjj: '12-30' }).cls, 'ferme'); // mercredi 30, 22 h : fermé (horaires)
  assert.equal(A.statutLieu(naya, { jour: 4, min: 1320, mmjj: '12-31' }).cls, ''); // jeudi 31, 22 h : inconnu
  assert.equal(A.statutLieu(naya, { jour: 4, min: 1560, mmjj: '01-01' }).cls, ''); // 1er janvier, 2 h : toujours la nuit du 31
  assert.equal(A.statutLieu(naya, { jour: 4, min: 1320, mmjj: '01-07' }).cls, 'ferme'); // un jeudi ordinaire
  assert.notEqual(A.statutLieu(naya, { jour: 4, min: 1320, mmjj: '12-31' }).cls, 'ouvert'); // jamais « Ouvert » deviné
});

test('suites 30/12 (Jimmy’z hors saison) : la rubrique « Afters » de /ce-soir/ ne compte que les lieux ouverts en ce moment', () => {
  const now = new Date('2026-12-30T22:00:00Z');
  const jimmyz = { nom: 'Jimmy’z Monte-Carlo', type: 'club', ville: 'Monaco', saison: { de: '03-20', a: '09-30' }, details: { horaires: 'Mer–Sam · 23h30–6h (en saison)' } };
  const pub = { nom: 'Bull-Dog Pub', type: 'bar', ville: 'Nice', details: { horaires: 'lun–dim 18h–6h' } };
  assert.deepEqual(lieuxAfterCeSoir([jimmyz, { ...jimmyz, soirs: [['2026-12-31', '22:00', 'x', 'X']] }, pub], now).map((l) => l.nom), ['Bull-Dog Pub']);
  assert.deepEqual(lieuxAfterCeSoir([jimmyz], new Date('2027-06-12T22:00:00Z')).map((l) => l.nom), ['Jimmy’z Monte-Carlo']);
  assert.match(site, /const afterLieux = lieuxAfterCeSoir\(L, now\);/);
});

test('suites 30/12 : menu « Quand » rempli après « nice techno samedi » (jour de la semaine tapé)', () => {
  assert.match(app, /const nomJourSem = \(j\) => IDF\(T\.locale \|\| 'fr-FR', \{ weekday: 'long', timeZone: 'UTC' \}\)/);
  assert.match(app, /choix\.textContent = g\.dataset\.filtre === 'quand' && etat\.quand === 'jourSem' \? nomJourSem\(etat\.jourSem\) :/);
  assert.match(app, /o\.quand === 'jourSem' \? nomJourSem\(o\.jourSem\)/);
});

test('suites 30/12 : formulaires partenaires et contact salués dans la langue de la page', () => {
  assert.deepEqual(TRAD_FIXES['Bonjour Teufy !'], { en: 'Hello Teufy!', it: 'Ciao Teufy!', es: '¡Hola, Teufy!', zh: '你好，Teufy！', ar: 'مرحبًا Teufy!' });
  assert.equal((site.match(/<form class="form-contact[^>]*data-bonjour="\$\{esc\(tr\('Bonjour Teufy !'\)\)\}"/g) || []).length, 3);
  assert.doesNotMatch(app, /`Bonjour Teufy ! \$\{/);
});

test('suites 30/12 : story « à minuit » précisée comme WhatsApp ; favori pris sur une fiche avec son jour', () => {
  assert.match(site, /quand: `\$\{dateLongue\(s\.debut, t\)\}\$\{avecHeure\(s, t\)\}\$\{precisionMinuit\(s, t\)/);
  assert.equal(precisionMinuit({ debut: '2026-12-31T23:00:00.000Z' }, { locale: 'fr-FR' }), ' (nuit du 31 au 1er)');
  assert.match(site, /<article class="fiche carte-donnees" data-id="\$\{s\.id\}" data-jour="\$\{s\.jour\}"/);
  assert.match(app, /jour: k\.dataset\.jour \|\| ''/);
});

test('suites 30/12 : app.js et app.min.js sous leurs plafonds, sans les relever', () => {
  const min = app.split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.trim()).filter(Boolean).join('\n');
  assert.ok(Buffer.byteLength(app) <= 436900, `app.js : ${Buffer.byteLength(app)}`);
  assert.ok(Buffer.byteLength(min) <= 316900, `app.min.js : ${Buffer.byteLength(min)}`);
  // Raccourcis du début du fichier (qs, qsa, byId, DE, IDF) utilisés dans le script principal.
  assert.match(app.split('\n')[5], /IDF = \(l, o\) => new Intl\.DateTimeFormat\(l, o\);$/);
});

test('suites 30/12 : saisons de Sky Bar et NAŌ (Saint-Tropez) prouvées sur leur source, sans date inventée', () => {
  const L = JSON.parse(lire('contenus/lieux-manuels.json')).lieux;
  const sky = L.find((l) => l.nom === 'Sky Bar' && l.ville === 'Saint-Tropez'), nao = L.find((l) => l.nom === 'NAŌ' && l.ville === 'Saint-Tropez');
  assert.equal(sky.saison, true); // « Fermé pour la saison. Rendez-vous au printemps 2027 » : pas de date exacte
  assert.match(sky._saison_preuve, /Fermé pour la saison\. Rendez-vous au printemps 2027/);
  assert.deepEqual(nao.saison, { de: '04-03', a: '10-31' });
  assert.match(nao._saison_preuve, /From April 3 to October 31, 2027/);
  for (const l of [sky, nao]) { assert.match(l._source, /^https:\/\//); assert.equal(l._verifie, '2026-12-30'); assert.equal(l.type, undefined); }
});
