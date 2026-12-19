// Contrôle terrain du 19/12/2026 : chaque défaut confirmé par les testeurs simulés (6 domaines, Playwright, ce ne sont pas de vrais
// humains) reçoit le test qui l'aurait détecté. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { introAgenda, lienBilletDe, SCRIPT_HP, pourTests } from '../src/site.mjs';
import { actuDateAnterieure, sansAlcoolTexte } from '../src/filtre-agenda.mjs';
import { dedupe } from '../src/extract.mjs';
import { fusionnerMemeNuit, agregateurSeul } from '../src/qualite-soirees.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const app = lireF('site/app.js'), site = lireF('src/site.mjs'), css = lireF('site/style.css');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { suiteVide, chercherSoireesRech, SYN_RECHERCHE };`)();

test('C-01 et C-02 (P1) : favoris des soirées France, Occitanie et des fiches renommées', () => {
  // Toutes les fiches en ligne (pas seulement la Côte) et la table ancien identifiant → nouvelle fiche.
  assert.match(site, /if \(l === 'fr'\) ENLIGNE\.u = \[\.\.\.faites\];/);
  assert.match(site, /if \(l === 'fr' && cible && \(memeLieu\.length === 1 \|\| dans\(mots\(x\), mots\(cible\)\) \|\| dans\(mots\(cible\), mots\(x\)\)\)\) ENLIGNE\.a\[x\] = cible;/);
  assert.match(site, /writeFile\(path\.join\(SITE, 'soirees-en-ligne\.json'\), JSON\.stringify\(ENLIGNE\)\)/);
  // Le navigateur lit ce fichier, remplace l'ancien identifiant par le nouveau, puis remet les cœurs à jour.
  const m = app.match(/fetch\(`\$\{T\.base \|\| ''\}site\/soirees-en-ligne\.json`\)\.then\(\(r\) => r\.json\(\)\)\.then\(\(x\) => \{([^\n]+)\}\)\.catch/);
  assert.ok(m, 'chargement de site/soirees-en-ligne.json');
  const I = { suite: [] }, favoris = new Set(['didj-k-2026-12-19', 'ipn-new-year-s-eve-2026-2026-12-31']); let sauve = 0, coeurs = 0;
  new Function('I', 'x', 'favoris', 'sauverFav', 'majCoeurs', m[1])(I, { u: ['didj-k-house-tech-house-techno-2026-12-19', 'ipn-new-year-s-eve-2026-2026-12-31'], a: { 'didj-k-2026-12-19': 'didj-k-house-tech-house-techno-2026-12-19' } }, favoris, () => sauve++, () => coeurs++);
  assert.deepEqual([...favoris].sort(), ['didj-k-house-tech-house-techno-2026-12-19', 'ipn-new-year-s-eve-2026-2026-12-31']);
  assert.ok(I.ids.has('ipn-new-year-s-eve-2026-2026-12-31'), 'soirée Occitanie en ligne');
  assert.equal(sauve, 1); assert.equal(coeurs, 1);
});

test('NAV-02 / D-04 : le nombre de l\'introduction des pages d\'agenda est décompté comme le menu', () => {
  const fin = Date.now() + 3600e3;
  const h = introAgenda('Phrase', '2 soirées à venir.', [{ debut: new Date(fin - 6 * 3600e3).toISOString() }, { debut: new Date(Date.now() + 30 * 864e5).toISOString() }]);
  assert.match(h, /<span class="intro-nb" data-nb-avenir="2" data-fins="\d+">2 soirées à venir\.<\/span>/);
  assert.equal(introAgenda('Phrase', '3 soirées.'), '<span class="intro-phrase">Phrase</span> <span class="intro-nb">3 soirées.</span>');
  for (const x of ['t.intro[v.cle]', 'tr(st.intro)', 'tr(sel.intro)']) assert.ok(site.includes(`introAgenda(esc(${x}), esc(t.villeN(soirees.length)), soirees)`), x);
});

test('NAV-01 / D-02 : bloc « Entrée gratuite » : soirées finies cachées, titre décompté, bloc vide caché', () => {
  assert.match(site, /<span data-nb-avenir="\$\{gratuites\.length\}"\$\{finsProches\(gratuites, GENERE\)/);
  assert.match(app, /qsa\('\.hp-soiree\[data-debut\],\.selection-gratuites \.carte,\.collage img\[data-fin\],\.av-soirees li'\)\.forEach\(\(a\) => \{ if \(maintenant > finC\(a\)\) a\.hidden = true; \}\);/);
  assert.match(app, /qsa\('\.selection-gratuites'\)\.forEach\(\(s\) => \{ s\.hidden = !s\.querySelector\('\.carte:not\(\[hidden\]\)'\); \}\);/);
});

test('D-03 et D-11 : affiches de /ce-soir/ et soirées de /avantages/ portent leur fin', () => {
  assert.match(site, /if \(affSoir\.length >= 3\) FIN_AFFICHE = new Map/);
  assert.match(site, /fins\.get\(a\) \? ` data-fin="\$\{fins\.get\(a\)\}"`/);
  assert.match(site, /<li data-debut="\$\{esc\(debutLd\(x\.debut\)\)\}"/);
});

test('D-01 : la section des lieux fermés de /ce-soir/ prend toute la largeur', () => {
  assert.match(css, /\.lieux-fermes\{margin-top:28px;flex-basis:100%;width:100%\}/);
});

test('E-01 : soirées finies du bandeau « Prochaines soirées » cachées avant le premier affichage (CLS)', () => {
  assert.match(site, /<\/nav><script>\$\{SCRIPT_HP\}<\/script>`;/);
  assert.match(site, /'sha256-\$\{HASH_HP\}'/);
  const el = (debut, fin = '') => ({ hidden: false, getAttribute: (k) => (k === 'data-fin' ? fin : debut) });
  const l = [el(new Date(Date.now() - 8 * 3600e3).toISOString()), el(new Date(Date.now() - 3600e3).toISOString(), new Date(Date.now() - 60e3).toISOString()), el(new Date(Date.now() + 3600e3).toISOString())];
  globalThis.document = { querySelectorAll: () => l };
  try { new Function(SCRIPT_HP)(); } finally { delete globalThis.document; }
  assert.deepEqual(l.map((x) => x.hidden), [true, true, false]);
});

test('V4 (La Grande Vadrouille) : entrée libre avec réservation payante facultative : pas de « Réserver (gratuit) »', () => {
  const s = { nom: 'La Grande Vadrouille', prix: 0, url: 'https://my.weezevent.com/la-grande-vadrouille', reservationPayante: true, offres: [] };
  assert.equal(lienBilletDe(s), '');
  assert.equal(lienBilletDe({ ...s, reservationPayante: false }), s.url);
  const ev = JSON.parse(lireF('evenements-manuels.json')).find((e) => /grande vadrouille/i.test(e.name));
  assert.equal(ev.reservation_payante, true);
  assert.match(site, /e\.reservation_payante === true \? \{ reservationPayante: true \}/);
  void pourTests;
});

test('C-04 et C-05 : type « DJ » seulement si DJ est écrit ; listes « A, B & C » coupées ; une agence n\'est pas un artiste', () => {
  assert.match(site, /const typeSur = \(a\) => \(a\.type === 'dj' && !\/\\bdj\\b\/i\.test/);
  assert.match(site, /const coupe = \(a\) =>/);
  assert.match(site, /\/\\b\(agency\|agence\)\\b\/i\.test\(String\(nom\)\)/);
});

test('AG-11 : « gratos » veut dire gratuit ; AG-03 : « années » ne range plus en Commercial', () => {
  assert.equal(A.SYN_RECHERCHE.prix.gratos, 'gratuit');
  assert.equal(A.SYN_RECHERCHE.prix.gratosse, 'gratuit');
  assert.equal(A.SYN_RECHERCHE.style.annees, undefined);
});

test('AG-09 : « soirée étudiante » sans soirée étudiante : rien, et jamais 64 soirées « à d\'autres dates »', () => {
  const it = (u, q) => ({ n: u, u, j: '2026-12-20', v: 'Nice', f: 'nice', q, w: q });
  const items = [it('a', 'soiree techno nice'), it('b', 'soiree house cannes')];
  const r = A.chercherSoireesRech(items, 'soiree etudiante', { auj: '2026-12-19', jPlus: (n) => new Date(Date.parse('2026-12-19T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), dow: 6, maintenant: Date.parse('2026-12-19T14:00:00Z'), duree: 6 * 3600e3 });
  assert.notEqual(r.raison, 'date');
  assert.equal(r.liste.length, 0);
  // Le thème reste quand il trouve.
  const r2 = A.chercherSoireesRech([...items, it('c', 'soiree teufyetudiant bde nice')], 'soiree etudiante', { auj: '2026-12-19', jPlus: (n) => new Date(Date.parse('2026-12-19T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), dow: 6, maintenant: Date.parse('2026-12-19T14:00:00Z'), duree: 6 * 3600e3 });
  assert.deepEqual(r2.liste.map((x) => x.u), ['c']);
});

test('AG-04 : dans la loupe, un mot de moins de 4 lettres (« rap ») est cherché entier (pas « Saint-Raphaël »)', () => {
  assert.match(app, /m\.length < 4 \? ` \$\{x\.q\} `\.includes\(` \$\{m\} `\) : x\.q\.includes\(m\)/);
});

test('D-05 et D-12 : ville aux lieux sans horaires confirmés ; total « aux horaires publiés » sans les inconnus', () => {
  const ds = { sansLieux: 'L', sansOuverts: 'O', sansHoraires: 'H', annuaire: 'hyeres la-seyne-sur-mer' };
  assert.equal(A.suiteVide('hyeres', 'avec', ds, 0, false), 'H');
  assert.equal(A.suiteVide('draguignan', 'avec', ds, 0, false), 'L');
  assert.equal(A.suiteVide('nice', 'avec', ds, 0, true), 'O');
  assert.match(site, /data-annuaire="\$\{esc\(\[\.\.\.new Set\(L\.filter\(\(l\) => !Lc\.includes\(l\)/);
  assert.match(app, /tt\.textContent = String\(l\.filter\(\(x\) => x\.dataset\.statut != 'inconnu'\)\.length\)/);
});

test('D-06 : une annonce qui écrit une date antérieure à sa parution n\'est pas publiée', () => {
  assert.equal(actuDateAnterieure({ date: '2026-12-17T17:01:45+00:00', titre: 'Nuits Guitares 2027', chapo: 'Upsilone le 19 juin 2026 et Synapson le 1 juillet 2027.' }), '2026-06-19');
  assert.equal(actuDateAnterieure({ date: '2026-12-17T17:01:45+00:00', titre: 'Nuits Guitares 2027', chapo: 'Synapson le 1 juillet 2027.' }), '');
  assert.match(site, /raison: `date antérieure à sa parution/);
});

test('F-01 (XMASROC) : la billetterie passe devant l\'agrégateur à la fusion, la soirée reste dans l\'agenda', () => {
  const base = { name: 'XMASROC – House × Tech House au Castelroc', start: '2026-12-19T18:30:00.000Z', venue: 'Castelroc', city: 'Monaco', price: 17.18 };
  const ae = { ...base, source: 'allevents', url: 'https://allevents.in/monaco-city/xmasroc/100002005969601076' };
  const eb = { ...base, source: 'eventbrite', url: 'https://www.eventbrite.fr/e/billets-xmasroc-house-tech-house-au-castelroc-2005969601076' };
  const d = dedupe([{ ...ae }, { ...eb }]);
  assert.equal(d.length, 1); assert.equal(d[0].url, eb.url); assert.deepEqual(d[0].sources, ['eventbrite', 'allevents']);
  const f = fusionnerMemeNuit([{ ...ae, name: 'XMASROC House Tech House Castelroc' }, { ...eb }]);
  assert.equal(f.length, 1); assert.equal(f[0].url, eb.url); assert.equal(agregateurSeul(f[0]), false);
});

test('Alcool : « un service de cocktails » retiré du texte d\'une actu', () => {
  assert.equal(sansAlcoolTexte('Il y aura un DJ set, un service de cocktails, ainsi qu’un menu bistronomique.'), 'Il y aura un DJ set, ainsi qu’un menu bistronomique.');
});
