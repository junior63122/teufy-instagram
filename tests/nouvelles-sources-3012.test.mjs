// Découverte élargie des nouvelles sources (30/12/2026 : plus aucun candidat après 302 sites examinés). Extraits fictifs, sans réseau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gardienRobots } from '../src/robots.mjs';
import { requetesDuJour, VILLES_RECHERCHE, pistesDesPages, interditRecuperation, lienMentions, pagesSitemap, testerCandidat, decouvrir, estCandidat } from '../src/nouvelles-sources.mjs';

const NOW = new Date('2026-12-30T06:00:00Z');
const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', ...o })}</script>`;
const fete = { name: 'Nuit Techno du Port', startDate: '2027-01-09T23:00:00+01:00', location: { '@type': 'Place', name: 'Le Quai', address: { addressLocality: 'Nice', postalCode: '06300' } } };
const robotsDe = (txt = {}) => gardienRobots({ lire: async (u) => { if (txt[u] != null) return txt[u]; const e = new Error('HTTP 404'); e.status = 404; throw e; } });
const lecteur = (pages) => async (u) => { if (pages[u] != null) return pages[u]; const e = new Error('HTTP 404'); e.definitif = true; throw e; };
const tmp = (fichiers = {}) => { const d = mkdtempSync(path.join(tmpdir(), 'sources3012-')); for (const [f, c] of Object.entries({ 'config.json': { villes: ['nice', 'cannes'], sources: {} }, ...fichiers })) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), JSON.stringify(c)); } return d; };

test('recherche : grille mots-clés × villes, mots de saison d’abord, une requête refaite seulement après 45 jours', () => {
  for (const v of ['Nice', 'Cannes', 'Antibes', 'Juan-les-Pins', 'Monaco', 'Menton', 'Saint-Tropez', 'Fréjus', 'Saint-Raphaël', 'Toulon', 'Hyères', 'La Seyne-sur-Mer', 'Grasse', 'Cagnes-sur-Mer', 'Saint-Laurent-du-Var', 'Villefranche-sur-Mer', 'Beaulieu-sur-Mer', 'Mandelieu']) assert.ok(VILLES_RECHERCHE.includes(v), v);
  assert.deepEqual(requetesDuJour({ now: NOW }), ['soirée nouvel an Nice 2027', 'soirée nouvel an Cannes 2027', 'soirée nouvel an Antibes 2027']);
  const deja = Object.fromEntries(requetesDuJour({ now: NOW, n: 1000 }).slice(0, 40).map((q) => [q, '2026-12-29']));
  const suite = requetesDuJour({ now: NOW, deja, n: 1000 });
  assert.ok(!suite.some((q) => q in deja), 'pas de requête refaite avant 45 jours');
  assert.ok(requetesDuJour({ now: new Date('2027-03-01T06:00:00Z'), deja }).length === 3, 'après 45 jours : refaites');
  const tout = requetesDuJour({ now: NOW, n: 1000 }).join('\n');
  for (const mot of ['réveillon', 'after', 'techno', 'house', 'rap', 'afro', 'shatta', 'latino', 'soirée étudiante', 'festival', 'DJ set', 'club', 'mairie', 'salle de concert']) assert.match(tout, new RegExp(mot), mot);
  assert.doesNotMatch(tout, /beach club|rooftop|open air/, 'pas de beach club en décembre');
  const ete = requetesDuJour({ now: new Date('2027-06-15T06:00:00Z'), n: 1000 }).join('\n');
  assert.match(ete, /beach club Saint-Tropez soirée/); assert.match(ete, /rooftop Nice soirée/); assert.match(ete, /open air Cannes soirée/);
  assert.doesNotMatch(ete, /nouvel an|réveillon/);
  assert.ok(requetesDuJour({ now: NOW, n: 1000 }).length >= 15 * VILLES_RECHERCHE.length, 'assez de pistes pour des mois');
});

test('pistes des pages : liens « billetterie » sortants, billetteries des événements schema.org, pages voisines des sources actives', () => {
  const html = `<html><body>
    <a href="https://www.weezevent.com/club-du-port">Billetterie</a>
    <a href="https://collectif-afro.example/agenda">Nos soirées</a>
    <a href="https://boulangerie.example/">Notre boulangerie</a>
    <a href="https://www.instagram.com/club">Instagram</a>
    <a href="/sortir/cannes/techno">Techno à Cannes</a>
    <a href="/sortir/nice/techno">Techno à Nice</a>
    <a href="/sortir/paris/techno">Techno à Paris</a>
    <a href="/contact">Contact</a>
    <a href="/live/festival-midem-2027-a-cannes/">Festival à Cannes</a>
    <a href="/sortir/nice/theatre-humour">Théâtre</a>
    <a href="https://app-orga.example/formulaire">Ajouter un événement</a>
    ${ld({ ...fete, url: 'https://billets-orga.example/evenement/42' })}
  </body></html>`;
  const p = pistesDesPages([{ html, url: 'https://agenda.example/sortir/nice/techno' }], { villes: ['nice', 'cannes'], voisines: true });
  const u = Object.fromEntries(p.map((x) => [x.url, x.type]));
  assert.equal(u['https://www.weezevent.com/club-du-port'], 'lien-billetterie');
  assert.equal(u['https://collectif-afro.example/agenda'], 'lien-billetterie');
  assert.equal(u['https://billets-orga.example/'], 'lien-evenement');
  assert.equal(u['https://agenda.example/sortir/cannes/techno'], 'page-voisine');
  for (const x of ['https://boulangerie.example/', 'https://agenda.example/sortir/nice/techno', 'https://agenda.example/sortir/paris/techno', 'https://agenda.example/contact', 'https://agenda.example/live/festival-midem-2027-a-cannes', 'https://agenda.example/sortir/nice/theatre-humour', 'https://app-orga.example/formulaire']) assert.equal(u[x], undefined, x);
  assert.ok(!pistesDesPages([{ html, url: 'https://agenda.example/sortir/nice/techno' }], { villes: ['nice', 'cannes'] }).some((x) => x.type === 'page-voisine'), 'pages voisines : sources actives seulement');
  assert.equal(estCandidat('https://www.instagram.com/club'), false);
  assert.equal(estCandidat('https://sortir06.fr/agenda'), false, 'site exclu (mentions légales)');
  assert.equal(estCandidat('https://www.cotedazurfrance.fr/agenda'), false, 'comité de tourisme exclu');
});

test('mentions légales : récupération automatique interdite ou balise tdm-reservation = exclue pour de bon ; texte ordinaire accepté', () => {
  for (const t of ['Toute extraction, même partielle, par des robots ou des procédés automatisés est strictement interdite.',
    'Le scraping du site, y compris par une intelligence artificielle, est interdit.',
    'L’éditeur s’oppose à la fouille de textes et de données (article L. 122-5-3 du CPI).',
    'Il est interdit d’utiliser des moyens automatisés pour collecter les contenus du site.']) assert.ok(interditRecuperation(`<p>${t}</p>`), t);
  assert.ok(interditRecuperation('<meta name="tdm-reservation" content="1">'));
  for (const t of ['Toute reproduction des photos sans autorisation est interdite.', 'Ce site utilise des cookies. Les robots des moteurs de recherche suivent le fichier robots.txt.', 'Hébergeur : OVH, 2 rue Kellermann, Roubaix.']) assert.equal(interditRecuperation(`<p>${t}</p>`), '', t);
  assert.equal(lienMentions('<a href="/blog">Blog</a><a href="/mentions-legales/">Mentions légales</a><a href="https://autre.example/cgu">CGU</a>', 'https://club.example/'), 'https://club.example/mentions-legales/');
});

test('test d’un candidat : mentions légales interdisant les robots = rejetée et marquée, jamais retestée', async () => {
  const pages = { 'https://interdit.example/': `<html>${ld(fete)}<a href="/mentions-legales">Mentions légales</a></html>`, 'https://interdit.example/mentions-legales': '<p>Toute aspiration ou extraction automatisée des données est interdite.</p>' };
  const r = await testerCandidat({ url: 'https://interdit.example/' }, { lireHtml: lecteur(pages), robots: robotsDe(), now: NOW, villes: ['nice'] });
  assert.equal(r.statut, 'rejetee'); assert.equal(r.exclusion, 'mentions-legales'); assert.match(r.raison, /mentions légales/);
  // Mentions légales interdites au robot par robots.txt : on ne les lit pas (rien n'est déduit, le site reste testable).
  const ok = await testerCandidat({ url: 'https://interdit.example/' }, { lireHtml: lecteur(pages), robots: robotsDe({ 'https://interdit.example/robots.txt': 'User-agent: *\nDisallow: /mentions-legales' }), now: NOW, villes: ['nice'] });
  assert.equal(ok.statut, 'active');
  const d = tmp({ 'contenus/sources-auto.json': { sources: [{ url: 'https://interdit.example/', statut: 'rejetee', exclusion: 'mentions-legales', teste_le: '2026-01-01T00:00:00Z' }] } });
  let lues = 0;
  await decouvrir({ root: d, now: NOW, lireHtml: async (u) => { lues++; return lecteur(pages)(u); }, robots: robotsDe(), candidatsListe: [], effectif: { membres: [] }, log: () => {} });
  assert.equal(lues, 0, 'source exclue jamais relue');
});

test('sitemap : sans lien d’agenda sur l’accueil, les pages « agenda » du sitemap sont lues (robots.txt respecté)', async () => {
  const pages = {
    'https://salle.example/': '<html><body>Bienvenue</body></html>',
    'https://salle.example/sitemap.xml': '<?xml version="1.0"?><sitemapindex><sitemap><loc>https://salle.example/page-sitemap.xml</loc></sitemap><sitemap><loc>https://salle.example/tribe_events-sitemap.xml</loc></sitemap></sitemapindex>',
    'https://salle.example/tribe_events-sitemap.xml': '<urlset><url><loc>https://salle.example/agenda/vieux/</loc><lastmod>2025-01-01</lastmod></url><url><loc>https://salle.example/agenda/nuit-techno/</loc><lastmod>2026-12-20</lastmod></url><url><loc>https://autre.example/agenda/x</loc></url></urlset>',
    'https://salle.example/agenda/nuit-techno/': `<html>${ld(fete)}</html>`,
  };
  assert.deepEqual(await pagesSitemap('https://salle.example', { lireHtml: lecteur(pages), robots: robotsDe(), n: 3 }), ['https://salle.example/agenda/nuit-techno/', 'https://salle.example/agenda/vieux/']);
  const r = await testerCandidat({ url: 'https://salle.example/' }, { lireHtml: lecteur(pages), robots: robotsDe(), now: NOW, villes: ['nice'] });
  assert.equal(r.statut, 'active'); assert.ok(r.pages.includes('https://salle.example/agenda/nuit-techno/'));
  const refus = await pagesSitemap('https://salle.example', { lireHtml: lecteur(pages), robots: robotsDe({ 'https://salle.example/robots.txt': 'User-agent: *\nDisallow: /sitemap.xml' }) });
  assert.deepEqual(refus, [], 'sitemap interdit : pas lu');
});

test('passage : les sites des clubs connus sont explorés à tour de rôle, leurs pistes testées, jamais de file vide tant qu’il en reste', async () => {
  const pages = {
    'https://club-a.example/': '<html><a href="https://www.billetweb.fr/collectif-house">Réserver</a><a href="https://orga-afro.example/">Agenda des soirées</a></html>',
    'https://club-b.example/': '<html><a href="https://orga-latino.example/evenements">Événements</a></html>',
    'https://www.billetweb.fr/collectif-house': `<html>${ld({ ...fete, name: 'Collectif House' })}</html>`,
    'https://orga-afro.example/': `<html>${ld({ ...fete, name: 'Afro Night' })}</html>`,
  };
  const d = tmp({ 'contenus/lieux-nuit.json': { lieux: [{ nom: 'A', site: 'https://autre-domaine-a.example/' }] }, 'contenus/lieux-manuels.json': { lieux: [{ nom: 'Club A', site: 'https://club-a.example/' }, { nom: 'Club B', site: 'https://club-b.example/' }, { nom: 'Retiré', site: 'https://retire.example/', retirer: true }] } });
  const doc = await decouvrir({ root: d, now: NOW, lireHtml: lecteur(pages), robots: robotsDe(), recherche: null, effectif: { membres: [] }, explorer: 2, log: () => {} });
  const p = doc.passages.at(-1);
  assert.equal(p.sites_explores, 2); assert.ok(p.pistes_trouvees >= 2);
  const s = Object.fromEntries(doc.sources.map((x) => [x.url, x]));
  assert.equal(s['https://www.billetweb.fr/collectif-house']?.statut, 'active');
  assert.equal(s['https://orga-afro.example/']?.statut, 'active');
  assert.equal(doc.curseur_liens, 2, 'curseur avancé : le passage suivant explore d’autres sites');
  assert.ok(!doc.sources.some((x) => /retire\.example/.test(x.url)));
  assert.ok(doc.resume.recherches_restantes > 100 && 'pistes_en_attente' in doc.resume);
  const enr = JSON.parse(readFileSync(path.join(d, 'contenus', 'sources-auto.json'), 'utf8'));
  assert.ok(Array.isArray(enr.pistes) && enr.pistes.every((x) => !enr.sources.some((y) => y.url === x.url)), 'pistes testées retirées de la file');
});

test('passage : recherche gratuite mémorisée (pas deux fois la même requête), sans IA payante', async () => {
  const d = tmp(); const vues = [];
  const recherche = async (q) => { vues.push(q); return [{ url: `https://agenda-${vues.length}.example/soirees`, title: q }]; };
  const opts = { root: d, lireHtml: lecteur({}), robots: robotsDe(), recherche, effectif: { membres: [] }, explorer: 0, log: () => {} };
  await decouvrir({ ...opts, now: NOW });
  await decouvrir({ ...opts, now: new Date(NOW.getTime() + 864e5) });
  assert.equal(vues.length, 6); assert.equal(new Set(vues).size, 6, 'requêtes toutes différentes');
  const src = readFileSync(new URL('../src/nouvelles-sources.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /gemini|anthropic|groq/i);
});
