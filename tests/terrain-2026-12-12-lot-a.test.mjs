// Contrôle terrain du 12/12/2026, lot A (page Ce soir, « Près de moi », favoris, compteurs, horaires, recherche) : chaque défaut
// confirmé par les testeurs simulés reçoit le test qui l'aurait détecté. Aucun appel réseau, aucune IA. Les testeurs sont des
// simulations, pas de vrais humains. Les parcours dans le navigateur sont rejoués par outils/tester-scenarios.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireOSM, plageIncoherente } from '../src/horaires-osm.mjs';
import { horaireDouteux, finAffichage, salleDeSpectacle, finsProches, memeCommune, horairesSoir, nuitDe } from '../src/site.mjs';
import { TRAD_FIXES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const app = lireF('site/app.js'), site = lireF('src/site.mjs');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { kmLangue, suiteVide, statutLieu, quandOk, ALIAS_RECH };`)();
const alias = (q) => A.ALIAS_RECH.reduce((y, [re, v]) => y.replace(re, v), q);

test('1. « Près de moi » : le repli « Voir les N autres lieux » est recalculé APRÈS le tri par distance', () => {
  const i = app.indexOf('[...g.children].filter((x) => x.dataset).sort((a, c) =>');
  assert.ok(i > 0, 'tri par distance');
  assert.match(app.slice(i, i + 400), /if \(\+g\.dataset\.max\) replier\(g\);/, 'repli recalculé juste après le tri');
  // replier passe par regrouper, dont la branche « Près de moi » replie dans l'ordre affiché (trié)
  assert.match(app, /if \(g\.dataset\.pres\) \{ if \(max\) \{ const vus = items\.filter\(vu\); if \(!g\.dataset\.deplie\) vus\.slice\(max\)\.forEach\(\(x\) => x\.classList\.add\('en-trop'\)\)/);
});

test('2. Filtre ville de Ce soir : une carte d\'une autre ville reste cachée en grand écran (règle !important)', () => {
  const css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /\.ce-soir-liste \.carte\.hors-ville\{display:none!important\}/);
});

test('3. Favoris d\'autres pages : l\'index des soirées en ligne est lu par « u » (identifiant), plus par « o.id »', () => {
  // 19/12/2026 (C-01) : les identifiants en ligne viennent de site/soirees-en-ligne.json ({ u: [...], a: {...} }).
  assert.match(app, /I\.ids = new Set\(x\.u\)/);
  const idx = JSON.parse(lireF('site/recherche-soirees.json'));
  assert.ok(idx.length && idx.every((o) => typeof o.u === 'string' && o.u), 'chaque entrée de l\'index a son identifiant « u »');
});

test('4. Position approximative (centre de la ville) : jamais de distance précise, seulement la ville', () => {
  assert.match(app, /c\.dataset\.approx \? '' :/, 'agenda : pas de distance sur data-approx');
  assert.match(app, /const va = el\.dataset\.approx && el\.querySelector\('\.ville-tag'\)/, 'Ce soir : « à Nice » au lieu d\'une distance');
  assert.match(app, /\$\{va \|\| txt\(d\)\}/);
  assert.match(site, /\$\{s\.approx \? ' data-approx="1"' : ''\}/, 'les cartes marquent la position approximative');
});

test('5. « les boîtes et bars ouverts sont juste en dessous » seulement s\'il y a des boîtes ou bars ouverts dans la ville', () => {
  const ds = { sansLieux: ' : pas encore de lieu de nuit recensé ici.', sansOuverts: ' : aucune boîte ni aucun bar ouvert ici ce soir.' };
  const avec = ' : les boîtes et bars ouverts sont juste en dessous.';
  assert.equal(A.suiteVide('draguignan', avec, ds, 0, false), ds.sansLieux); // seulement des restos
  assert.equal(A.suiteVide('beausoleil', avec, ds, 0, true), ds.sansOuverts); // « 0 ouvert sur 1 »
  assert.equal(A.suiteVide('nice', avec, ds, 4, true), avec);
  assert.equal(A.suiteVide('', avec, ds, 0, false), avec);
  assert.match(app, /suiteVide\(v, suite\.dataset\.avec, vide\.dataset, compte\('clubs', v\) \+ compte\('bars', v\)/);
  assert.doesNotMatch(app, /!compte\('', v\) && vide\.dataset\.sansLieux/, 'plus le compte qui inclut les restos');
  assert.match(site, /data-sans-ouverts=/);
  const k = ' : aucune boîte ni aucun bar ouvert ici ce soir, choisis une ville voisine.';
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.ok(TRAD_FIXES[k]?.[l], `traduction ${l}`);
});

test('6. Horaires OpenStreetMap incohérents (« 21:00-18:30 ») : aucun horaire, aucun statut ouvert', () => {
  assert.equal(plageIncoherente(21 * 60, 18 * 60 + 30), true);
  assert.equal(plageIncoherente(18 * 60, 2 * 60), false); // vraie nuit
  assert.equal(plageIncoherente(22 * 60, 6 * 60 + 59), false);
  assert.equal(plageIncoherente(23 * 60, 7 * 60), false); // after jusqu'à 7 h
  assert.equal(plageIncoherente(19 * 60, 12 * 60), false); // ouvert de 19 h à midi
  assert.equal(lireOSM('Fr,Sa 23:00-07:00') != null, true);
  assert.equal(lireOSM('Mo-Sa 11:30-15:00,21:00-18:30'), null);
  assert.ok(lireOSM('Mo-Su 18:00-02:00'));
  assert.equal(horaireDouteux('lun–sam 21h–18h30'), true);
  assert.equal(horaireDouteux('mar–dim 18h–0h30'), false);
  assert.equal(horaireDouteux('lun–dim 22h–6h'), false);
  assert.equal(horaireDouteux('lun 11h30–15h · 18h–2h'), false);
  const tard = JSON.parse(lireF('contenus/nuit-tardive.json')).lieux || [];
  const incoherent = (h) => [...String(h || '').matchAll(/(?<![\d:])(\d{1,2})(?:h|:)(\d{2})?\s?[–-]\s?(\d{1,2})(?:h|:)(\d{2})?/g)].some((m) => plageIncoherente(+m[1] * 60 + +(m[2] || 0), +m[3] * 60 + +(m[4] || 0)));
  assert.deepEqual(tard.filter((l) => incoherent(l.horaires)).map((l) => l.nom), [], 'plus aucune adresse aux horaires incohérents dans les données');
});

test('7. Une soirée n\'est rattachée qu\'à une fiche de lieu de la même commune (Skyfall Cannes ≠ Sky Bar Saint-Tropez)', () => {
  assert.equal(memeCommune('Cannes', 'Saint-Tropez'), false);
  assert.equal(memeCommune('Juan-les-Pins', 'Antibes'), true);
  assert.equal(memeCommune('Monte-Carlo', 'Monaco'), true);
  assert.equal(memeCommune('', 'Nice'), true); // ville inconnue : le nom seul décide
  assert.match(site, /const lieuDe = \(s, lieux\) => \(lieux \|\| \[\]\)\.find\(\(l\) => l\.slug && memeCommune\(s\.ville, l\.ville\)/);
  assert.match(site, /const soireesDuLieu = \(l\) => \{ const ls = soirees\.filter\(\(s\) => norm\(s\.lieu\) && memeCommune\(s\.ville, l\.ville\)/);
});

test('8. Gaïo Club : la saison de saisons-nuit.json (sans horaires publiés) donne « Fermé hors saison », rien d\'autre', () => {
  const S = JSON.parse(lireF('contenus/saisons-nuit.json'));
  const g = S.lieux.find((x) => x.nom === 'Gaïo Club');
  const H = horairesSoir({ nom: 'Gaïo Club', ville: 'Saint-Tropez', type: 'club' });
  assert.deepEqual(H, { plages: [], saison: { de: g.de, a: g.a } });
  const ctx = (mmjj) => ({ jour: 6, min: 23 * 60 + 30, mmjj });
  // la page lit data-horaires='[]' comme « aucun horaire » (null)
  assert.match(app, /return v && v\.length \? v : null;/);
  assert.equal(A.statutLieu({ plages: null, saison: H.saison }, ctx('12-12')).cle, 'horsSaison');
  // en saison, sans horaires : aucun statut deviné (ni ouvert ni « Fermé ce soir »)
  assert.equal(A.statutLieu({ plages: null, saison: H.saison }, ctx('07-10')).cls, '');
  // un lieu qui a des horaires n'est jamais rendu saisonnier par cette règle
  assert.equal(horairesSoir({ nom: 'Castel', ville: 'Nice', details: { horaires: 'lun–dim 12h–4h' } }).saison, false);
});

test('9. Pastille « Ce soir » : même règle que la page (l\'after du lendemain avant 6 h compte)', () => {
  // la soirée de 5 h du 13 compte pour la nuit du 12 (et reste sur son jour)
  assert.equal(nuitDe({ jour: '2026-12-13', debut: '2026-12-13T04:00:00Z' }), '2026-12-12');
  assert.equal(nuitDe({ jour: '2026-12-12', debut: '2026-12-12T21:00:00Z' }), '2026-12-12');
  assert.equal(nuitDe({ jour: '2026-12-13', debut: '2026-12-12T23:00:00Z', heureInconnue: true }), '2026-12-13');
  assert.match(site, /for \(const j of new Set\(\[x\.jour, nuitDe\(x\)\]\)\) \(NOTIF\.soirs\[j\] \|\|= \[\]\)/);
  // la pastille lit [début, fin] quand la fin est connue (en minutes depuis le 26/12/2026)
  assert.match(app, /S\.filter\(\(t\) => maintenant < \(t\[1\] \?\? t \+ DUREE \/ 6e4\) \* 6e4\)/);
  const sc = lireF('outils/tester-scenarios.cjs');
  assert.doesNotMatch(sc, /#ce-soir \.carte/, 'le scénario ne lit plus un bloc retiré de l\'accueil');
});

test('10. « Ouverture non garantie » (hors saison sans dates) rangé avec les horaires non confirmés, pas avec les fermés', () => {
  assert.match(app, /el\.dataset\.statut = r\.cle === 'horsSaisonFlou' \? 'inconnu' : cls;/);
  const ctx = { jour: 6, min: 23 * 60, mmjj: '12-12' };
  assert.equal(A.statutLieu({ plages: null, saison: true }, ctx).cle, 'horsSaisonFlou');
});

test('11. Pastilles des rubriques (Manger après, Restos) : seulement ce qui est ouvert ce soir, comme Boîtes et Bars', () => {
  assert.match(app, /\[\.\.\.qsa\(`section#\$\{r\} \.fiche-lieu`\)\]\.filter\(ouvertCeSoir\)/);
});

test('12. Fin d\'une soirée : fin publiée, sinon 3 h pour un spectacle en salle ; la page s\'en sert', () => {
  const t = (s) => finAffichage(s);
  const d = '2026-12-12T19:30:00.000Z';
  assert.equal(t({ debut: d, lieu: 'Théâtre Denis', nom: 'Tiwayo et Betsy Rose' }), Date.parse(d) + 3 * 3600e3);
  assert.equal(t({ debut: d, lieu: 'Le Carré Sainte-Maxime', nom: 'Sharon Eyal' }), Date.parse(d) + 3 * 3600e3);
  assert.equal(t({ debut: d, lieu: 'Frigo 16', nom: 'Mungo’s HI FI' }), null); // soirée de club : durée par défaut
  assert.equal(t({ debut: d, lieu: 'Opera', nom: 'Saturday' }), null); // la boîte Opera n'est pas un opéra
  assert.equal(t({ debut: d, fin: '2026-12-13T04:00:00.000Z', lieu: 'Le Glam' }), Date.parse('2026-12-13T04:00:00.000Z'));
  assert.equal(salleDeSpectacle({ lieu: 'Théâtre Lino Ventura', nom: 'Club Night DJ' }), false);
  assert.match(site, /data-fin="\$\{new Date\(finAffichage\(s\)\)\.toISOString\(\)\}"/);
  assert.match(app, /const finC = \(c\) =>/);
  assert.doesNotMatch(app, /debut\(c\) \+ DUREE\)/, 'plus aucun « début + 6 h » en dur dans les filtres de la page');
  // quandOk : la fin connue prime sur la durée par défaut
  const ctx = { auj: '2026-12-12', jPlus: (n) => (n ? '2026-12-13' : '2026-12-12'), maintenant: Date.parse('2026-12-13T01:00:00Z'), duree: 6 * 3600e3 };
  assert.equal(A.quandOk({ j: '2026-12-12', d: Date.parse(d) }, { quand: 'soir' }, ctx), true);
  assert.equal(A.quandOk({ j: '2026-12-12', d: Date.parse(d), e: Date.parse(d) + 3 * 3600e3 }, { quand: 'soir' }, ctx), false);
});

test('13. Recherche : « drum and bass » = « drum & bass » = « drum bass »', () => {
  assert.equal(alias('drum and bass'), 'drum bass');
  assert.equal(alias('drum & bass'), 'drum bass');
  assert.equal(alias('andalouse'), 'andalouse');
  assert.equal(alias('sandwich'), 'sandwich');
});

test('14. Distances au format de la langue (« 1.2 km » en anglais, « 1,2 km » en français)', () => {
  assert.equal(A.kmLangue(1.24, 'en'), '1.2');
  assert.equal(A.kmLangue(1.24, 'fr'), '1,2');
  assert.equal(A.kmLangue(13, 'zh'), '13.0');
  assert.equal(A.kmLangue(13, 'es'), '13,0');
  assert.doesNotMatch(app, /toFixed\(1\)\.replace\('\.', ','\)/, 'plus de virgule forcée');
});

test('15. Compteurs de l\'accueil et du menu recalculés à l\'heure du visiteur (soirées finies retirées)', () => {
  const now = Date.parse('2026-12-12T10:00:00Z');
  const l = [{ debut: '2026-12-12T19:00:00Z' }, { debut: '2026-12-12T19:30:00Z', lieu: 'Théâtre Denis' }, { debut: '2026-12-20T21:00:00Z' }];
  const f = finsProches(l, now).split(',').map(Number);
  assert.equal(f.length, 2); // la soirée du 20 n'est pas concernée
  // 26/12/2026 : écarts successifs (1re valeur absolue), additionnés par la page.
  const finies = (t) => { let p = 0; return f.filter((x) => (p += +x) * 6e4 <= t).length; }; // même calcul que la page
  assert.equal(finies(Date.parse('2026-12-12T22:00:00Z')), 0);
  assert.equal(finies(Date.parse('2026-12-12T23:00:00Z')), 1);
  assert.equal(finies(Date.parse('2026-12-13T02:00:00Z')), 2);
  assert.match(app, /let p = 0; .*el\.dataset\.fins\.split\(','\)\.filter\(\(x\) => \(p \+= \+x\) \* 6e4 <= maintenant\)\.length/);
  assert.match(site, /<p data-nb-avenir="\$\{soirees\.length\}"/);
  assert.match(site, /<small class="nb-nav"\$\{attrFins\(d\)\}/);
});
