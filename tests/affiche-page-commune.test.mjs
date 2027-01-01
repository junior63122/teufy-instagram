// 01/01/2027 : le logo de l'agenda Bypass (« og-default.png », image de partage de la page de liste bypass-app.com/soirees/techno)
// était montré comme affiche de deux soirées toulousaines du 16/01/2027 : « 23:59 : KLOFAMA ALL NIGHT LONG » (Interférence, Balma)
// et « Dub to Techno • Sam. 16 janvier 2027 » (Le Rex). Ce n'est l'affiche d'aucune des deux (outils/controle-donnees.mjs : 1 erreur).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { imageGenerique, pagesCommunes, pageCommune, imageDePartage } from '../src/affiches-sources.mjs';
import { ogEnCache, uneAfficheParSoiree } from '../src/site.mjs';

const LISTE = 'https://bypass-app.com/soirees/techno';
const KLOFAMA = { name: '23:59 : KLOFAMA ALL NIGHT LONG', start: '2027-01-16T22:59:00.000Z', url: LISTE };
const DUB = { name: 'Dub to Techno • Sam. 16 janvier 2027', start: '2027-01-16T18:00:00.000Z', url: LISTE };

test('image par défaut d’un site (logo Bypass) : jamais une affiche', () => {
  assert.equal(imageGenerique('https://www.bypass-app.com/og-default.png'), true);
  assert.equal(imageGenerique('https://www.bypass-app.com/media/shotgun_617979_img.jpg'), false);
  assert.equal(imageDePartage('<meta property="og:image" content="https://www.bypass-app.com/og-default.png"/>', LISTE), '');
});

test('page de liste citée par plusieurs soirées : son image de partage n’est pas leur affiche', () => {
  const c = pagesCommunes([KLOFAMA, DUB, { name: 'Autre', url: 'https://www.bypass-app.com/evenements/23-59-klofama-all-night-long-2027-01-16/' }]);
  assert.equal(pageCommune(c, LISTE), true);
  assert.equal(pageCommune(c, `${LISTE}/`), true, 'même page avec une barre finale');
  assert.equal(pageCommune(c, 'https://www.bypass-app.com/evenements/23-59-klofama-all-night-long-2027-01-16/'), false, 'page propre à une soirée');
  // Même soirée sur plusieurs dates (même nom) : page de la soirée, pas une page de liste.
  assert.equal(pageCommune(pagesCommunes([{ name: 'The Glow', url: 'https://x.fr/e/glow' }, { name: 'The Glow', url: 'https://x.fr/e/glow' }]), 'https://x.fr/e/glow'), false);
});

test('cache des images de partage : l’ancienne entrée « og-default.png » n’est plus rendue', async () => {
  const cache = JSON.parse(readFileSync(new URL('../contenus/affiches-verifiees.json', import.meta.url), 'utf8'));
  let lu = 0;
  assert.equal(await ogEnCache({ [`og|${LISTE}`]: cache[`og|${LISTE}`] ?? 'https://www.bypass-app.com/og-default.png' }, LISTE, async () => { lu++; return 'https://www.bypass-app.com/og-default.png'; }), '');
  assert.equal(await ogEnCache({}, LISTE, async () => 'https://www.bypass-app.com/og-default.png'), '', 'lu de nouveau : écarté aussi');
  assert.equal(await ogEnCache({}, 'https://club.example/event/x/', async () => 'https://club.example/img/affiche.jpg'), 'https://club.example/img/affiche.jpg');
  void lu;
});

test('une affiche = une soirée, aussi en Occitanie : noms différents et aucune nommée par l’affiche = aucune ne la garde', () => {
  const a = 'site/affiches/31e8292ab391.jpg';
  const l = [{ nom: KLOFAMA.name, debut: KLOFAMA.start, jour: '2027-01-16', affiche: a, dims: [1080, 568] }, { nom: DUB.name, debut: DUB.start, jour: '2027-01-16', affiche: a, dims: [1080, 568] }];
  uneAfficheParSoiree(l, { x: { nom: DUB.name, lu: { titre: 'BYPASS', dates: [] } } });
  assert.deepEqual(l.map((x) => x.affiche), ['', '']);
  // L'affiche nomme l'une des deux : elle seule la garde.
  const m = [{ nom: 'Blu Techno', debut: '2027-01-16T22:00:00Z', jour: '2027-01-16', affiche: a }, { nom: 'Manigance Club', debut: '2027-01-16T21:00:00Z', jour: '2027-01-16', affiche: a }];
  uneAfficheParSoiree(m, { y: { nom: 'Blu Techno', lu: { titre: 'BLU TECHNO', dates: ['2027-01-16'] } } });
  assert.deepEqual(m.map((x) => x.affiche), [a, '']);
  // Même soirée sur deux dates : la première date la garde (règle du 12/11/2026 inchangée).
  const s = [{ nom: 'The Glow', debut: '2027-01-18T20:00:00Z', jour: '2027-01-18', affiche: a }, { nom: 'The Glow', debut: '2027-01-04T20:00:00Z', jour: '2027-01-04', affiche: a }];
  uneAfficheParSoiree(s, {});
  assert.deepEqual(s.map((x) => x.affiche), ['', a]);
});

test('construireSite applique la règle aux rubriques France et Occitanie et saute les pages communes', () => {
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(src, /uneAfficheParSoiree\(soireesOccitanie, verifs\)/);
  assert.match(src, /uneAfficheParSoiree\(soireesFrance, verifs\)/);
  assert.match(src, /!pageCommune\(PAGES_COMMUNES, e\.url\)/);
});

// Même jour : les deux fiches elles-mêmes étaient fausses (Klofama « au Rex, 16 € », Dub to Techno à 19 h), mélangées par la recherche
// web à partir de la page de liste. Fiches web tirées d'une page de liste commune : écartées des rubriques France et Occitanie ; les
// vraies fiches, relues sur la page Bypass de chaque soirée, sont saisies dans evenements-manuels.json et montrées en Occitanie.
test('rubriques régionales : jamais une fiche web tirée d’une page de liste commune ; fiches saisies montrées', async () => {
  const { sansSourceDeListe, pourJeunes } = await import('../src/qualite-soirees.mjs');
  const { rubriqueDe } = await import('../src/sources.mjs');
  const { PAS_SOIREE } = await import('../src/recherche.mjs');
  const web = (x) => ({ source: 'web', ...x });
  const l = sansSourceDeListe([web({ ...KLOFAMA, venue: 'Le Rex' }), web({ ...DUB, venue: 'Le Rex' }),
    web({ name: 'Autre', url: LISTE, offres: [{ url: 'https://shotgun.live/events/autre' }] }), web({ name: 'Seule', url: 'https://x.fr/e/seule' }), { name: 'Billetterie', source: 'billetterie', url: LISTE }]);
  assert.deepEqual(l.map((e) => e.name), ['Autre', 'Seule', 'Billetterie'], 'une billetterie propre garde la fiche ; les fiches sans source propre sont écartées');
  const occ = JSON.parse(readFileSync(new URL('../evenements-occitanie.json', import.meta.url), 'utf8')).evenements || [];
  assert.ok(!sansSourceDeListe(occ).some((e) => /klofama|dub to techno/i.test(e.name) && e.source === 'web' && /soirees\/techno/.test(e.url || '')));
  const manuels = JSON.parse(readFileSync(new URL('../evenements-manuels.json', import.meta.url), 'utf8'));
  const k = manuels.find((e) => /klofama/i.test(e.name)), d = manuels.find((e) => /dub to techno/i.test(e.name));
  assert.equal(k.venue, 'Interférence'); assert.equal(k.city, 'Balma'); assert.equal(k.price, 15);
  assert.equal(new Date(k.start).toISOString(), '2027-01-16T22:59:00.000Z', '23 h 59, heure de Paris');
  assert.equal(new Date(d.start).toISOString(), '2027-01-16T22:59:00.000Z'); assert.equal(d.venue, 'Le Rex');
  assert.ok(!/marathon de 5|5 h/.test(`${k.description} ${k.accroche}`), 'aucune durée inventée');
  for (const e of [k, d]) {
    assert.match(e.url, /^https:\/\/www\.bypass-app\.com\/evenements\//, 'reliée à sa propre page (relecture future)');
    assert.equal(rubriqueDe(e), 'occitanie'); assert.ok(pourJeunes(e)); assert.ok(!PAS_SOIREE.test(`${e.name} ${e.description}`));
  }
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /manuels\.filter\(\(e\) => rubriqueDe\(e\) !== 'cote'\)/, 'fiches saisies hors Côte ajoutées aux rubriques');
  assert.match(run, /filtrerAgenda\(sansSourceDeListe\(r\.evenements/, 'filtre appliqué aux rubriques France et Occitanie');
});
