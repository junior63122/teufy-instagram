// Lecture des billetteries (08/12/2026) : allevents par les fiches, Bizouk par la page région, en-têtes honnêtes, 429.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liensAllevents, soireeFicheAllevents, soireesAllevents, soireeAllevents, liensBizouk, fetchHtml, delaiRetryAfter, UA, rubriqueDe } from '../src/sources.mjs';
import { EST_SOIREE, PAS_SOIREE } from '../src/recherche.mjs';

const fx = (f) => readFileSync(new URL(`./fixtures-reelles/${f}`, import.meta.url), 'utf8');

test('allevents : seuls les liens des fiches de la Côte sont gardés, sans doublon ni page de catégorie', () => {
  const l = liensAllevents(fx('allevents-liste.html'));
  assert.deepEqual(l, [
    'https://allevents.in/nice/dj-revoltek-techno/200031159634129',
    'https://allevents.in/cannes/aj-dee-live/200031106950920',
    'https://allevents.in/st-laurent-du-var/parade/200031111111111',
    'https://allevents.in/monaco-city/gala/200031122222222',
  ]);
});

test('allevents : la fiche donne date, heure, lieu et adresse (JSON-LD), et la soirée est rangée sur la Côte', () => {
  const u = 'https://allevents.in/nice/dj-revoltek-techno/200031159634129';
  const e = soireeFicheAllevents(fx('allevents-fiche.html'), u);
  assert.equal(e.name, 'DJ RÉVOLTEK - Techno');
  assert.equal(e.start, '2026-12-12T20:00:00.000Z');
  assert.equal(e.venue, "L'Antre");
  assert.match(e.address, /06300 Nice/);
  assert.equal(e.url, u);
  assert.equal(rubriqueDe(e), 'cote');
});

test('allevents : seules les soirées du soir passent (pas de chorale, de jogging ni d\'atelier en journée)', () => {
  const mots = { EST_SOIREE, PAS_SOIREE };
  assert.equal(soireeAllevents({ name: 'DJ RÉVOLTEK - Techno', start: '2026-12-12T20:00:00Z' }, mots), true);
  assert.equal(soireeAllevents({ name: 'Jogging du Père Noël', start: '2026-12-19T15:30:00Z' }, mots), false); // pas une soirée
  assert.equal(soireeAllevents({ name: 'Live jazz brunch', start: '2026-12-13T10:00:00Z' }, mots), false); // 11 h
  assert.equal(soireeAllevents({ name: 'Techno night', start: '2026-12-13T01:00:00Z' }, mots), true); // 2 h du matin
});

test('allevents : fiches lues une à une, gardées en cache, plafond par passage, panne non mise en cache', async () => {
  const liste = fx('allevents-liste.html'), fiche = fx('allevents-fiche.html');
  const lues = [];
  const lire = async (u) => { lues.push(u); if (/cannes/.test(u)) throw new Error('HTTP 500'); return /revoltek/.test(u) ? fiche : '<html></html>'; };
  const vus = new Map(), nv = { n: 0 };
  const evs = await soireesAllevents(liste, 'https://allevents.in/nice-fr/parties', vus, nv, { lire, pause: 0 });
  assert.equal(evs.length, 1);
  assert.equal(evs[0].name, 'DJ RÉVOLTEK - Techno');
  assert.equal(lues.length, 4);
  assert.equal(vus.has('https://allevents.in/cannes/aj-dee-live/200031106950920'), false); // panne : relue la prochaine fois
  assert.equal(vus.get('https://allevents.in/monaco-city/gala/200031122222222'), null); // fiche sans soirée : mémorisée
  // 2e passage : seules les fiches pas encore connues sont relues.
  lues.length = 0;
  await soireesAllevents(liste, 'https://allevents.in/nice-fr/parties', vus, nv, { lire, pause: 0 });
  assert.deepEqual(lues, ['https://allevents.in/cannes/aj-dee-live/200031106950920']);
  // Plafond atteint : plus aucune fiche nouvelle.
  lues.length = 0;
  await soireesAllevents(liste, 'u', new Map(), { n: 40 }, { lire, pause: 0 });
  assert.equal(lues.length, 0);
});

test('Bizouk : la page région PACA donne toutes ses fiches (ville contrôlée sur la fiche), l\'accueil seulement celles de la Côte', () => {
  const html = fx('bizouk-region.html');
  assert.equal(liensBizouk(html, 'https://www.bizouk.com/?region=provence-alpes-cote-d-azur').length, 2);
  assert.equal(liensBizouk(html, 'https://www.bizouk.com/').length, 0);
  const accueil = `<div class="bzk-kicker">Clubbing · Nice</div><a href="https://www.bizouk.com/events/details/a/1">a</a>${' '.repeat(700)}<div class="bzk-kicker">Clubbing · Paris</div><a href="https://www.bizouk.com/events/details/b/2">b</a>`;
  assert.deepEqual(liensBizouk(accueil, 'https://www.bizouk.com/'), ['https://www.bizouk.com/events/details/a/1']);
});

const rep = (status, body = '', headers = {}) => ({ ok: status < 400, status, text: async () => body, headers: { get: (k) => headers[k.toLowerCase()] ?? null } });

test('lecture des pages : robot annoncé honnêtement, avec Accept et Accept-Language', async () => {
  let h;
  await fetchHtml('https://exemple.test/', 1, { fetchFn: async (u, o) => { h = o.headers; return rep(200, 'ok'); }, pause: async () => {} });
  assert.equal(h['user-agent'], UA);
  assert.match(UA, /compatible; TeufyBot/);
  assert.doesNotMatch(UA, /Chrome|Safari/);
  assert.match(h.accept, /text\/html/);
  assert.match(h['accept-language'], /^fr-FR/);
});

test('HTTP 429 : une seule nouvelle tentative, après le délai demandé (Retry-After)', async () => {
  const pauses = [];
  let n = 0;
  const html = await fetchHtml('u', 3, { fetchFn: async () => (++n === 1 ? rep(429, '', { 'retry-after': '7' }) : rep(200, 'page')), pause: async (ms) => pauses.push(ms) });
  assert.equal(html, 'page');
  assert.deepEqual(pauses, [7000]);
  n = 0;
  await assert.rejects(fetchHtml('u', 3, { fetchFn: async () => (++n, rep(429, '')), pause: async () => {} }), /429/);
  assert.equal(n, 2); // jamais plus de 2 requêtes
});

test('vérification anti-robot ou refus des robots (405) : abandon immédiat, aucun contournement', async () => {
  let n = 0;
  await assert.rejects(fetchHtml('u', 3, { fetchFn: async () => (++n, rep(429, '<title>Vercel Security Checkpoint</title>')), pause: async () => {} }), /anti-robot/);
  assert.equal(n, 1);
  n = 0;
  await assert.rejects(fetchHtml('u', 3, { fetchFn: async () => (++n, rep(405, '')), pause: async () => {} }), /HTTP 405/);
  assert.equal(n, 1);
  n = 0; // panne du serveur : nouvelles tentatives
  await assert.rejects(fetchHtml('u', 3, { fetchFn: async () => (++n, rep(503, '')), pause: async () => {} }), /HTTP 503/);
  assert.equal(n, 3);
});

test('Retry-After : secondes ou date HTTP, borné à 60 s, 10 s par défaut', () => {
  assert.equal(delaiRetryAfter('5'), 5000);
  assert.equal(delaiRetryAfter('3600'), 60000);
  assert.equal(delaiRetryAfter(null), 10000);
  assert.equal(delaiRetryAfter(new Date(Date.UTC(2026, 11, 8, 12, 0, 20)).toUTCString(), Date.UTC(2026, 11, 8, 12, 0, 0)), 20000);
});
