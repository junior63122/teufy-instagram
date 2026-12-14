// Ingénieurs sources (directeur, 11/12/2026 : « tu dois créer des développeurs et des ingénieurs qui ont pour but de toujours trouver
// de nouvelles façons d'obtenir de nouvelles sources de soirées en plus, sans que j'aie besoin d'intervenir ! »).
// Pages et robots.txt simulés : aucun accès réseau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { robotsPermet, gardienRobots } from '../src/robots.mjs';
import { testerCandidat, decouvrir, lireSourcesAuto, candidats, bilanSourcesSemaine, soireesPubliees } from '../src/nouvelles-sources.mjs';
import { lireEffectif } from '../src/equipe.mjs';

const NOW = new Date('2026-12-11T06:00:00Z');
const ld = (evs) => `<html><body>${evs.map((o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', ...o })}</script>`).join('')}<a href="/agenda/">Agenda</a></body></html>`;
const fete = { name: 'Nuit House du Port', startDate: '2026-12-19T23:00:00+01:00', location: { '@type': 'Place', name: 'Le Quai', address: { addressLocality: 'Nice', postalCode: '06300' } } };
const pages = {
  'https://orga.example/': ld([fete]),
  'https://orga.example/agenda/': ld([{ ...fete, name: 'Afro Night', startDate: '2026-12-20T23:00:00+01:00' }]),
  'https://paris.example/': ld([{ ...fete, location: { name: 'Club', address: { addressLocality: 'Paris', postalCode: '75011' } } }]),
  'https://vieux.example/': ld([{ ...fete, startDate: '2026-11-01T23:00:00+01:00' }]),
  'https://bars.example/': ld([{ ...fete, name: 'Tournée des bars de Noël' }]),
};
const lireHtml = async (u) => { if (pages[u] != null) return pages[u]; const e = new Error('HTTP 404'); e.definitif = true; throw e; };
const robotsTxt = { 'https://interdit.example/robots.txt': 'User-agent: *\nDisallow: /', 'https://teufy-interdit.example/robots.txt': 'User-agent: *\nAllow: /\n\nUser-agent: TeufyBot\nDisallow: /agenda' };
const robots = gardienRobots({ lire: async (u) => { if (robotsTxt[u] != null) return robotsTxt[u]; const e = new Error('HTTP 404'); e.status = 404; throw e; } });
const tmp = (fichiers = {}) => { const d = mkdtempSync(path.join(tmpdir(), 'sources-')); for (const [f, c] of Object.entries({ 'config.json': { villes: ['nice', 'cannes'], sources: { shotgun: ['https://shotgun.live/fr/cities/nice'] } }, ...fichiers })) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), JSON.stringify(c)); } return d; };
const effectif = () => JSON.parse(JSON.stringify(lireEffectif()));

test('équipe : ingénieurs sources (développeurs et ingénieurs, un chef de pôle) embauchés le 11/12/2026', () => {
  const g = effectif().membres.filter((m) => m.pole === 'ingenierie');
  assert.ok(g.length >= 6);
  assert.ok(g.filter((m) => /Développeu/.test(m.poste)).length >= 4 && g.filter((m) => /ingénieur/i.test(m.poste)).length >= 2);
  assert.ok(g.some((m) => /^Chef de pôle/.test(m.poste)));
  for (const m of g) { assert.equal(m.embauche, '2026-12-11'); assert.ok(Number.isFinite(m.score)); assert.match(m.historique[0].texte, /nouvelles sources de soirées/); }
  assert.match(readFileSync(new URL('../equipe/CHARTE.md', import.meta.url), 'utf8'), /## Ingénieurs sources[\s\S]*sans que j’aie besoin d’intervenir|## Ingénieurs sources[\s\S]*sans que j'aie besoin d'intervenir/);
});

test('robots.txt : groupe de notre robot, sinon « * » ; règle la plus longue ; refus respecté', async () => {
  assert.equal(robotsPermet('User-agent: *\nDisallow: /', 'https://a.fr/x'), false);
  assert.equal(robotsPermet('User-agent: *\nDisallow: /wp-admin/', 'https://a.fr/agenda'), true);
  assert.equal(robotsPermet('User-agent: *\nDisallow: /\nAllow: /agenda', 'https://a.fr/agenda/1'), true);
  assert.equal(robotsPermet(robotsTxt['https://teufy-interdit.example/robots.txt'], 'https://a.fr/agenda'), false);
  assert.equal(robotsPermet('User-agent: *\nDisallow:', 'https://a.fr/x'), true);
  assert.equal(robotsPermet('User-agent: *\nDisallow: /*.php$', 'https://a.fr/index.php'), false);
  const refus = gardienRobots({ lire: async () => { const e = new Error('HTTP 403'); e.status = 403; throw e; } });
  assert.equal((await refus('https://b.fr/agenda')).ok, false, 'robots.txt refusé : rien n’est lu');
});

test('test d’un candidat : robots.txt qui interdit = rejetée sans lire la page ; soirée future dans la zone = active', async () => {
  let lues = 0;
  const r1 = await testerCandidat({ url: 'https://interdit.example/' }, { lireHtml: async () => { lues++; return ld([fete]); }, robots, now: NOW, villes: ['nice'] });
  assert.equal(r1.statut, 'rejetee'); assert.match(r1.raison, /robots\.txt/); assert.equal(lues, 0);
  const ok = await testerCandidat({ url: 'https://orga.example/' }, { lireHtml, robots, now: NOW, villes: ['nice'] });
  assert.equal(ok.statut, 'active'); assert.equal(ok.soirees, 2, 'page d’accueil + page « agenda » du même site');
  for (const u of ['https://paris.example/', 'https://vieux.example/', 'https://bars.example/']) assert.equal((await testerCandidat({ url: u }, { lireHtml, robots, now: NOW, villes: ['nice'] })).statut, 'rejetee', u);
  const panne = await testerCandidat({ url: 'https://panne.example/' }, { lireHtml: async () => { throw new Error('fetch failed'); }, robots, now: NOW, villes: ['nice'] });
  assert.equal(panne.statut, 'a_retester');
});

test('passage des ingénieurs : sources testées, créditées, et une source muette 3 fois repasse à retester', async () => {
  const d = tmp({ 'site/recherche-soirees.json': [{ n: 'Nuit House', u: 'nuit-house-du-port-le-quai-2026-12-19', j: '2026-12-19' }] });
  const liste = [{ url: 'https://orga.example/', nom: 'Orga', type: 'site-organisateur' }, { url: 'https://interdit.example/', nom: 'Interdit', type: 'site-lieu' }, { url: 'https://paris.example/', nom: 'Paris', type: 'billetterie-citee' }];
  const doc = await decouvrir({ root: d, now: NOW, lireHtml, robots, effectif: effectif(), candidatsListe: liste, log: () => {} });
  const s = Object.fromEntries(doc.sources.map((x) => [x.url, x]));
  assert.equal(s['https://orga.example/'].statut, 'active');
  assert.equal(s['https://orga.example/'].soirees_publiees, 1);
  assert.equal(s['https://interdit.example/'].statut, 'rejetee');
  assert.equal(s['https://paris.example/'].statut, 'rejetee');
  assert.ok(doc.sources.every((x) => x.trouvee_par && /Développeu|Ingénieur|Chef de pôle/.test(x.trouvee_par.poste)), 'chaque source est créditée à un ingénieur');
  assert.equal(new Set(doc.sources.map((x) => x.trouvee_par.id)).size, 3, 'à tour de rôle');
  assert.deepEqual(JSON.parse(readFileSync(path.join(d, 'contenus', 'sources-auto.json'), 'utf8')).resume.actives, 1);
  // La source se tait : active encore deux passages, puis « a_retester » au troisième.
  const muet = async () => '<html><body>plus rien</body></html>';
  for (const [i, attendu] of [[1, 'active'], [2, 'active'], [3, 'a_retester']]) {
    const x = await decouvrir({ root: d, now: new Date(NOW.getTime() + i * 864e5), lireHtml: muet, robots, effectif: effectif(), candidatsListe: [], log: () => {} });
    assert.equal(x.sources.find((y) => y.url === 'https://orga.example/').statut, attendu, `passage ${i}`);
  }
  // Prime +3 à l'ingénieur dont la source apporte des soirées publiées, une fois par semaine.
  const e = effectif(); const auteur = s['https://orga.example/'].trouvee_par.id;
  const avant = e.membres.find((m) => m.id === auteur).score;
  const lignes = bilanSourcesSemaine(e, { now: new Date('2026-12-14T08:00:00Z'), doc });
  assert.equal(e.membres.find((m) => m.id === auteur).score, avant + 3);
  assert.ok(lignes.some((l) => /Prime \+3/.test(l)));
  bilanSourcesSemaine(e, { now: new Date('2026-12-15T08:00:00Z'), doc });
  assert.equal(e.membres.find((m) => m.id === auteur).score, avant + 3, 'pas deux primes la même semaine');
});

test('une source active est lue par la collecte (mêmes filtres), relevé gardé 12 h', async () => {
  const d = tmp({ 'contenus/sources-auto.json': { sources: [{ url: 'https://orga.example/', statut: 'active' }, { url: 'https://paris.example/', statut: 'rejetee' }] } });
  let lues = 0; const compter = async (u) => { lues++; return lireHtml(u); };
  const ev = await lireSourcesAuto({ root: d, now: NOW, lireHtml: compter, robots });
  assert.deepEqual(ev.map((e) => e.name).sort(), ['Afro Night', 'Nuit House du Port']);
  assert.ok(ev.every((e) => e.source === 'source-auto' && e.source_site === 'orga.example' && e.city === 'Nice'));
  const n = lues;
  assert.equal((await lireSourcesAuto({ root: d, now: new Date(NOW.getTime() + 3600e3), lireHtml: compter, robots })).length, 2);
  assert.equal(lues, n, 'relevé gardé 12 h : pas relu');
  assert.match(readFileSync(new URL('../src/sources.mjs', import.meta.url), 'utf8'), /const \{ lireSourcesAuto \} = await import\('\.\/nouvelles-sources\.mjs'\); const ev = await lireSourcesAuto\(\{ root \}\)/);
});

test('noms et lieux : entités HTML décodées, Aix-en-Provence jamais prise pour Vence', async () => {
  const { decoderEntites } = await import('../src/nouvelles-sources.mjs');
  assert.equal(decoderEntites('LAURA PERRUDIN &amp;#038; LOUIS WINSBERG · Mungo&rsquo;s · l&#039;Ariane'), 'LAURA PERRUDIN & LOUIS WINSBERG · Mungo’s · l\'Ariane');
  const { dansZoneSite } = await import('../src/sources.mjs');
  assert.equal(dansZoneSite({ city: 'Aix-en-Provence', address: '1 Rue Emile Tavan 13100 Aix-en-Provence' }, ['vence']), false);
  assert.equal(dansZoneSite({ city: 'Saint-Paul-de-Vence', address: '' }, ['vence']), true);
  const aix = await testerCandidat({ url: 'https://aix.example/' }, { lireHtml: async () => ld([{ ...fete, location: { name: 'Le Petit Duc', address: { addressLocality: 'Aix-en-Provence', streetAddress: '1 Rue Emile Tavan' } } }]), robots, now: NOW, villes: ['nice', 'vence'] });
  assert.equal(aix.statut, 'rejetee');
});

test('candidats : sites d’organisateurs et de lieux, billetteries inconnues citées ; jamais les domaines déjà lus ni les réseaux sociaux', async () => {
  const d = tmp({
    'contenus/organisateurs.json': { comptes: ['orga1', 'orga2'], valides: ['orga3'] },
    'contenus/comptes-verifies.json': { orga1: { ok: true, nom: 'Orga Un', site: 'https://orga-un.fr/' }, orga2: { ok: true, site: 'https://linktr.ee/orga2' }, orga3: { ok: true, site: 'https://shotgun.live/fr/organizers/x' } },
    'contenus/lieux-osm.json': { lieux: [{ nom: 'Bar A', ville: 'Nice', site: 'https://bar-a.fr/' }, { nom: 'Club B', ville: 'Nice', site: 'https://club-b.fr/' }] },
    'contenus/lieux-nuit.json': { lieux: [{ nom: 'Club B', site: 'https://www.club-b.fr' }] },
    'contenus/billetteries.json': { evenements: [{ name: 'X', url: 'https://www.billetweb.fr/soiree-x', offres: [{ url: 'https://www.instagram.com/p/1/' }] }] },
  });
  const c = await candidats({ root: d, now: NOW, recherche: async () => [{ url: 'https://agenda-nice.example/soirees', title: 'Agenda' }, { url: 'https://www.facebook.com/x' }] });
  const urls = c.map((x) => x.url).sort();
  assert.deepEqual(urls, ['https://agenda-nice.example/soirees', 'https://bar-a.fr/', 'https://orga-un.fr/', 'https://www.billetweb.fr/']);
  assert.equal(c.find((x) => x.url === 'https://bar-a.fr/').lieu.ville, 'Nice');
  assert.equal(soireesPubliees([{ name: 'Nuit House du Port', start: '2026-12-19T22:00:00Z' }], [{ u: 'autre-soiree-2026-12-19', j: '2026-12-19' }]), 0);
});

test('robot de veille technique : découverte branchée, gratuite, sans IA payante, fichiers enregistrés', () => {
  const wf = readFileSync(new URL('../.github/workflows/teufy-veille-technique.yml', import.meta.url), 'utf8');
  const etape = wf.split('- name: Nouvelles sources de soirées')[1].split('- name:')[0];
  assert.match(etape, /node src\/nouvelles-sources\.mjs/);
  assert.match(etape, /continue-on-error: true/);
  assert.doesNotMatch(etape, /GEMINI|ANTHROPIC|GROQ/);
  assert.match(wf, /contenus\/sources-auto\.json contenus\/sources-auto-releve\.json/);
  const robot = readFileSync(new URL('../src/equipe-robot.mjs', import.meta.url), 'utf8');
  assert.match(robot, /'## Nouvelles sources'/);
});
