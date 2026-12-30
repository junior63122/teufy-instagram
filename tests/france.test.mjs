// Teufy France (30/12/2026) : collecte DATAtourisme et pages régionales. Extraits FICTIFS, aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { analyserCsv, estSoireeNuit, prochaineDate, regionDuCodePostal, lienDesContacts, dedoublonner, villePropre, texteBrut, collecter,
  ecrirePages, depuisGabarit, carteFrance, genreCase, SEUIL_REGION_INDEX, REGIONS, franceActive, pagesSiActive } from '../src/france.mjs';
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const TETE = 'Nom_du_POI,Categories_de_POI,Latitude,Longitude,Adresse_postale,Code_postal_et_commune,Periodes_regroupees,Covid19_mesures_specifiques,Createur_de_la_donnee,SIT_diffuseur,Date_de_mise_a_jour,Contacts_du_POI,Classements_du_POI,Description,URI_ID_du_POI';
const C = (...k) => k.map((x) => `https://www.datatourisme.fr/ontology/core#${x}`).join('|');
const ligne = (o) => [o.nom, o.cats || C('Event', 'MusicEvent'), o.lat ?? '45.1', o.lng ?? '5.7', o.adr ?? 'Salle fictive', o.cp ?? '38000#Grenoble', o.per ?? '2027-01-15<->2027-01-15', '', o.prod ?? 'OT fictif', '', '2026-12-29', o.contacts ?? '', '', o.desc ?? '', 'https://data.datatourisme.fr/15/abc']
  .map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',');
const csv = (l) => `${TETE}\n${l.map(ligne).join('\n')}\n`;

test('estSoireeNuit : garde les soirées, écarte jour, enfants, repas, classique', () => {
  assert.equal(estSoireeNuit({ nom: 'Soirée techno au Hangar', categories: ['MusicEvent'] }), true);
  assert.equal(estSoireeNuit({ nom: 'Concert rap', description: 'Plateau hip-hop', categories: ['Concert'] }), true);
  assert.equal(estSoireeNuit({ nom: 'Réveillon dansant', categories: ['SocialEvent'] }), true);
  assert.equal(estSoireeNuit({ nom: 'Menu de la Saint-Sylvestre', description: 'avec DJ', categories: ['SocialEvent'] }), false);
  assert.equal(estSoireeNuit({ nom: 'Réveillon au restaurant', categories: ['SocialEvent'] }), false);
  assert.equal(estSoireeNuit({ nom: 'Concert du Nouvel An', description: 'Orchestre symphonique', categories: ['Concert'] }), false);
  assert.equal(estSoireeNuit({ nom: 'Marché de nuit', description: 'DJ', categories: ['Market', 'LocalAnimation'] }), false);
  assert.equal(estSoireeNuit({ nom: 'Boum des enfants', description: 'DJ', categories: ['SocialEvent'] }), false);
  assert.equal(estSoireeNuit({ nom: 'Soirée dansante', description: 'à la résidence Domitys', categories: ['SocialEvent'] }), false);
  assert.equal(estSoireeNuit({ nom: 'Exposition électro', categories: ['Exhibition'] }), false); // catégorie hors soirée
});

test('prochaineDate : prochaine occurrence dans l\'horizon, périodes longues écartées', () => {
  assert.deepEqual(prochaineDate('2026-12-31<->2027-01-01|2027-06-21<->2027-06-21', '2026-12-30'), { debut: '2026-12-31', fin: '2027-01-01' });
  assert.equal(prochaineDate('2026-11-01<->2026-11-02', '2026-12-30'), null); // passée
  assert.equal(prochaineDate('2027-01-01<->2027-03-31', '2026-12-30'), null); // saison de 3 mois : pas une soirée
  assert.equal(prochaineDate('2027-06-21<->2027-06-21', '2026-12-30'), null); // hors des 60 jours
  assert.deepEqual(prochaineDate('2026-12-29<->2026-12-31', '2026-12-30'), { debut: '2026-12-30', fin: '2026-12-31' }); // en cours
});

test('régions : code postal, outre-mer, Corse, Monaco exclu ; ville sans arrondissement', () => {
  assert.equal(regionDuCodePostal('75011').slug, 'ile-de-france');
  assert.equal(regionDuCodePostal('20000').slug, 'corse');
  assert.equal(regionDuCodePostal('97400').slug, 'la-reunion');
  assert.equal(regionDuCodePostal('98000'), null);
  assert.equal(regionDuCodePostal('abc'), null);
  assert.equal(villePropre('Marseille 5e Arrondissement'), 'Marseille');
  assert.equal(REGIONS.filter((r) => !r.outremer).length, 13);
});

test('lienDesContacts : billetterie d\'abord, réseau social en dernier, rien d\'inventé', () => {
  assert.equal(lienDesContacts('#https://www.facebook.com/x<>https://lieu.example|Billetterie Shotgun#https://shotgun.live/fr/events/x'), 'https://shotgun.live/fr/events/x');
  assert.equal(lienDesContacts('#https://www.facebook.com/x<>https://lieu.example'), 'https://lieu.example');
  assert.equal(lienDesContacts('#javascript:alert(1)'), '');
  assert.equal(lienDesContacts(''), '');
});

test('analyserCsv : champs de la source seulement, HTML retiré, doublons fusionnés', () => {
  const l = analyserCsv(csv([
    { nom: 'Soirée électro fictive', desc: '<p>DJ <b>Fictif</b> &amp; amis</p>', contacts: 'Billetterie#https://billets.example/soiree' },
    { nom: 'Soirée électro fictive', desc: '', prod: 'Autre OT' }, // même soirée publiée par un deuxième office
    { nom: 'Marché de Noël', cats: C('Market', 'LocalAnimation'), desc: 'DJ' },
    { nom: 'Concert rock "Les Fictifs"', cp: '14000#Caen', per: '2027-01-20<->2027-01-20' },
  ]), '2026-12-30');
  const d = dedoublonner(l);
  assert.equal(d.length, 2);
  const e = d.find((x) => /électro/.test(x.nom));
  assert.equal(e.description, 'DJ Fictif & amis');
  assert.equal(e.url, 'https://billets.example/soiree');
  assert.equal(e.region, 'auvergne-rhone-alpes');
  assert.equal(e.heure, undefined); assert.equal(e.prix, undefined); assert.equal(e.image, undefined); // jamais inventés
  assert.equal(d.find((x) => /rock/.test(x.nom)).region, 'normandie');
  assert.equal(texteBrut('a&nbsp;<br>b'), 'a b');
});

test('dedoublonner : une soirée déjà collectée par le site n\'est pas montrée deux fois', () => {
  const l = analyserCsv(csv([{ nom: 'Soirée techno fictive' }]), '2026-12-30');
  assert.equal(dedoublonner(l, [{ name: 'Soirée Techno Fictive', start: '2027-01-15T21:00:00.000Z' }]).length, 0);
});

test('collecter : flux officiel seulement, robots.txt respecté, format contrôlé (sans réseau)', async () => {
  const api = { license: 'fr-lo', resources: [{ title: 'datatourisme-fma.csv', url: 'https://static.data.gouv.fr/r/fma.csv', last_modified: '2026-12-30' }] };
  const fetchImpl = async (u) => (u.includes('/api/1/') ? new Response(JSON.stringify(api)) : new Response(csv([{ nom: 'Soirée house fictive' }])));
  const flux = 'https://diffuseur.datatourisme.fr/webservice/fictif/cle-fictive';
  await assert.rejects(collecter({ fetchImpl, gardien: async () => ({ ok: true }), log: () => {}, flux: '' }), /DATATOURISME_FLUX/); // sans flux : sautée
  await assert.rejects(collecter({ fetchImpl, gardien: async () => ({ ok: true }), log: () => {}, flux: 'https://static.data.gouv.fr/resources/x.csv' }), /DATATOURISME_FLUX/); // robots.txt de data.gouv : jamais
  const r = await collecter({ now: new Date('2026-12-30T10:00:00Z'), fetchImpl, gardien: async () => ({ ok: true }), log: () => {}, flux });
  assert.doesNotMatch(JSON.stringify(r), /cle-fictive/); // la clé du flux n'est jamais gardée
  assert.equal(r.evenements.length, 1);
  assert.match(r.source.licence, /Licence Ouverte/);
  await assert.rejects(collecter({ fetchImpl, gardien: async () => ({ ok: false, raison: 'robots.txt interdit' }), log: () => {}, flux }), /robots/);
  const casse = async () => new Response('a,b\n1,2\n');
  await assert.rejects(collecter({ fetchImpl: casse, gardien: async () => ({ ok: true }), log: () => {}, flux }), /format/);
});

test('carte : case date, genre écrit par la source, aucun emoji, liens échappés', () => {
  const e = { nom: 'Soirée <techno> fictive', debut: '2027-01-15', ville: 'Grenoble', lieu: 'Salle', cp: '38000', description: '', url: 'https://x.example/?a=1&b="2"', producteur: 'OT' };
  const h = carteFrance(e);
  assert.match(h, /Techno/); assert.match(h, /Vendredi 15 janvier/); assert.match(h, /Heure non communiquée/);
  assert.doesNotMatch(h, /<techno>/); assert.match(h, /&amp;b=&quot;2&quot;/);
  assert.doesNotMatch(h, /\p{Extended_Pictographic}/u);
  assert.equal(genreCase({ nom: 'Réveillon dansant' }), 'Nouvel an');
});

test('pages : régions minces en noindex et hors du plan du site, chemins et données structurées justes', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'teufy-france-'));
  mkdirSync(path.join(d, 'france'), { recursive: true });
  const gabarit = `<!doctype html><html lang="fr"><head><title>T</title><meta name="description" content="x"><link rel="canonical" href="https://teufyparty.com/france/">
<link rel="alternate" hreflang="en" href="https://teufyparty.com/en/france/">
<meta property="og:title" content="x"><meta property="og:description" content="x"><meta property="og:url" content="x"><meta name="robots" content="index, follow">
<link rel="stylesheet" href="../site/style.min.css"><script type="application/ld+json">[{"@type":"Organization","name":"Teufy"},{"@type":"Event","name":"vieux"}]</script></head>
<body><main id="contenu"><section class="hero">h</section><section><a href="../france/paris/">Paris <span class="nb-puce">3</span></a></section></main><footer><a href="../cgu/">CGU</a></footer></body></html>`;
  writeFileSync(path.join(d, 'france', 'index.html'), gabarit);
  writeFileSync(path.join(d, 'sitemap.xml'), '<?xml version="1.0"?><urlset>\n</urlset>');
  const ev = (i, cp, ville, region) => ({ nom: `Soirée techno ${i}`, debut: `2027-01-${String(10 + (i % 15)).padStart(2, '0')}`, ville, cp, region, lieu: 'Salle', description: '', url: '', producteur: 'OT' });
  const evenements = [...Array.from({ length: SEUIL_REGION_INDEX }, (_, i) => ev(i, '38000', 'Grenoble', 'auvergne-rhone-alpes')), ev(1, '75011', 'Paris', 'ile-de-france')];
  const { pages } = ecrirePages({ maj: '2026-12-30T05:00:00Z', source: { maj_fichier: '2026-12-30' }, evenements }, d, { log: () => {} });
  const ara = readFileSync(path.join(d, 'france/auvergne-rhone-alpes/index.html'), 'utf8');
  const idf = readFileSync(path.join(d, 'france/ile-de-france/index.html'), 'utf8');
  assert.match(ara, /content="index, follow/); assert.match(idf, /content="noindex, follow"/);
  assert.match(ara, /href="\.\.\/\.\.\/site\/style\.min\.css"/); assert.match(ara, /href="\.\.\/\.\.\/cgu\/"/);
  assert.match(ara, /<link rel="canonical" href="https:\/\/teufyparty\.com\/france\/auvergne-rhone-alpes\/">/);
  assert.doesNotMatch(ara, /hreflang/); // français seulement
  assert.doesNotMatch(ara, /"vieux"/); assert.match(ara, /"ItemList"/); assert.match(ara, /"BreadcrumbList"/); assert.match(ara, /"Organization"/);
  assert.match(ara, /Licence Ouverte/);
  assert.match(idf, /Paris : les plus attendues/); // lien vers la page de ville déjà en place
  const sm = readFileSync(path.join(d, 'sitemap.xml'), 'utf8');
  assert.match(sm, /france\/auvergne-rhone-alpes\//); assert.doesNotMatch(sm, /ile-de-france/);
  const hub = readFileSync(path.join(d, 'france', 'index.html'), 'utf8');
  assert.match(hub, /Toutes les <em>régions<\/em>/); assert.match(hub, /href="ile-de-france\/" class="peu"/);
  assert.deepEqual(pages.filter((p) => p.indexer).map((p) => p.chemin), ['france/auvergne-rhone-alpes/', 'france/auvergne-rhone-alpes/grenoble/']); // ville : 10 soirées ≥ 8
  // Deuxième passage sur le même dossier : le bloc des régions n'est pas ajouté deux fois.
  ecrirePages({ maj: '2026-12-30T05:00:00Z', evenements }, d, { log: () => {} });
  assert.equal((readFileSync(path.join(d, 'france', 'index.html'), 'utf8').match(/id="regions"/g) || []).length, 1);
  assert.ok(existsSync(path.join(d, 'france/corse/index.html')));
});

test('gabarit sans <main> : erreur claire, jamais une page cassée', () => {
  assert.throws(() => depuisGabarit('<html><head></head><body></body></html>', { profondeur: 1, titre: 't', description: 'd', chemin: 'france/x/', indexer: false, corps: '', ld: [] }), /main/);
});

test('score « soirée jeune » : style, club, nuit ; institutionnel relégué', async () => {
  const { scoreJeune, estJeune } = await import('../src/france.mjs');
  assert.equal(estJeune({ nom: 'Manigance Club #13', heure: '23:55' }), true); // heure de nuit + club
  assert.equal(estJeune({ nom: 'Soirée afro', description: 'DJ set' }), true);
  assert.equal(estJeune({ nom: 'Bal du comité des fêtes', description: 'DJ, repas' }), false);
  assert.equal(estJeune({ nom: 'Réveillon dansant', heure: '20:00' }), false);
  assert.equal(estJeune({ nom: 'Concert', typeLieu: 'nightclub' }), true);
  assert.ok(scoreJeune({ nom: 'Techno all night long', heure: '23:00', typeLieu: 'nightclub' }) >= 6);
});

test('OpenStreetMap : lieux avec site ou Instagram, région du code postal, réseaux sociaux jamais pris pour un site', async () => {
  const { lieuxDepuisOsm, requeteOverpass } = await import('../src/france.mjs');
  const l = lieuxDepuisOsm({ elements: [
    { type: 'node', id: 1, lat: 45.7, lon: 4.8, tags: { amenity: 'nightclub', name: 'Club Fictif', website: 'https://club-fictif.example/', 'addr:postcode': '69002', 'addr:city': 'Lyon' } },
    { type: 'way', id: 2, center: { lat: 48.8, lon: 2.3 }, tags: { amenity: 'music_venue', name: 'Salle Fictive', website: 'https://www.facebook.com/salle', 'contact:instagram': 'https://www.instagram.com/salle.fictive/' } },
    { type: 'node', id: 3, tags: { amenity: 'nightclub', name: 'Sans site' } },
  ] }, 'ile-de-france');
  assert.equal(l.length, 2);
  assert.equal(l[0].region, 'auvergne-rhone-alpes'); assert.equal(l[0].type, 'nightclub');
  assert.equal(l[1].site, ''); assert.equal(l[1].instagram, 'salle.fictive'); assert.equal(l[1].region, 'ile-de-france');
  assert.match(requeteOverpass('ile-de-france'), /"name"="Île-de-France"/);
});

test('agendas des lieux : soirée de la page reprise telle quelle, refus robots ou mentions = lieu exclu pour de bon', async () => {
  const { lireAgendasLieux } = await import('../src/france.mjs');
  const lieux = {
    a: { id: 'a', nom: 'Club Fictif', type: 'nightclub', site: 'https://a.example/', ville: 'Lyon', cp: '69002', region: 'auvergne-rhone-alpes' },
    b: { id: 'b', nom: 'Interdit', type: 'nightclub', site: 'https://b.example/', ville: 'Paris', cp: '75011', region: 'ile-de-france' },
    c: { id: 'c', nom: 'En panne', type: 'nightclub', site: 'https://c.example/', ville: 'Lille', cp: '59000', region: 'hauts-de-france' },
  };
  const lireSource = async (l) => (l.id === 'a' ? { evenements: [{ name: 'Nuit techno fictive', start: '2027-01-16T22:30:00.000Z', city: 'Lyon', venue: 'Club Fictif', url: 'https://a.example/nuit', price: 12, tags: ['Techno'] }] }
    : l.id === 'b' ? { evenements: [], refus: 'mentions légales : récupération automatique interdite', definitif: true } : { evenements: [], refus: 'robots.txt inaccessible (HTTP 503) : lecture refusée par prudence', robots: true });
  const s = await lireAgendasLieux(lieux, { now: new Date('2026-12-30T10:00:00Z'), lireSource, log: () => {} });
  assert.equal(s.length, 1);
  assert.deepEqual({ nom: s[0].nom, debut: s[0].debut, heure: s[0].heure, prix: s[0].prix, region: s[0].region, type: s[0].type }, { nom: 'Nuit techno fictive', debut: '2027-01-16', heure: '23:30', prix: 12, region: 'auvergne-rhone-alpes', type: 'lieu' });
  assert.match(lieux.b.exclu, /mentions/); assert.equal(lieux.c.exclu, undefined); // panne : relu plus tard, pas exclu
  const encore = await lireAgendasLieux(lieux, { now: new Date('2026-12-30T12:00:00Z'), lireSource: async () => { throw new Error('ne doit pas relire'); }, log: () => {} });
  assert.equal(encore.length, 0); // lu il y a 2 h : pas relu
});

test('pages : soirées jeunes en avant, autres reléguées, indexation sur les seules soirées jeunes', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'teufy-france-j-'));
  mkdirSync(path.join(d, 'france'), { recursive: true });
  writeFileSync(path.join(d, 'france', 'index.html'), '<html><head><title>T</title><meta name="robots" content="index"></head><body><main><section>h</section></main></body></html>');
  const autres = Array.from({ length: 30 }, (_, i) => ({ nom: `Réveillon dansant ${i}`, debut: '2026-12-31', ville: 'Caen', cp: '14000', region: 'normandie', lieu: '', description: '', url: '', producteur: 'OT' }));
  const jeunes = Array.from({ length: 3 }, (_, i) => ({ type: 'lieu', typeLieu: 'nightclub', nom: `Soirée house ${i}`, debut: '2027-01-09', heure: '23:30', ville: 'Caen', cp: '14000', region: 'normandie', lieu: 'Club', description: '', url: 'https://club.example/', producteur: 'Club' }));
  const { pages } = ecrirePages({ maj: '2026-12-30T05:00:00Z', evenements: [...jeunes, ...autres] }, d, { log: () => {} });
  const h = readFileSync(path.join(d, 'france/normandie/index.html'), 'utf8');
  assert.match(h, /noindex/); // 3 soirées jeunes < 10, même avec 30 réveillons
  assert.ok(h.indexOf('Soirée house 0') < h.indexOf('Réveillon dansant 0'));
  assert.match(h, /<details class="autres-france">/); assert.match(h, /23h30/); assert.match(h, /Source : site de Club/);
  assert.equal(pages.find((p) => p.chemin === 'france/normandie/').indexer, false);
});

// Pause du 30/12/2026 (directeur : « tant que teufy france c'est pas parfait ne le met pas en ligne stp ») : config.json france.actif.
test('interrupteur éteint : aucune page régionale, /france/ et plan du site identiques, robot nocturne sans planification', () => {
  const racine = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const cfg = JSON.parse(readFileSync(path.join(racine, 'config.json'), 'utf8'));
  assert.equal(cfg.france?.actif, false, 'Teufy France doit rester en pause tant que le directeur ne le relance pas');
  assert.equal(franceActive(racine), false);
  // Absent ou illisible = éteint ; true explicite seulement = allumé.
  const t = mkdtempSync(path.join(tmpdir(), 'teufy-france-cfg-'));
  assert.equal(franceActive(t), false);
  writeFileSync(path.join(t, 'config.json'), '{"france":{"actif":"oui"}}'); assert.equal(franceActive(t), false);
  writeFileSync(path.join(t, 'config.json'), '{"france":{"actif":true}}'); assert.equal(franceActive(t), true);
  // Dossier publié : /france/ (faite par src/site.mjs) et sitemap.xml ne doivent pas changer d'un octet.
  const d = mkdtempSync(path.join(tmpdir(), 'teufy-france-pause-'));
  mkdirSync(path.join(d, 'france'), { recursive: true });
  const hub = '<!doctype html><html lang="fr"><head><title>T</title><meta name="description" content="avant"><meta name="robots" content="index, follow"></head><body><main id="contenu"><section class="hero">h</section><section><a href="../france/paris/">Paris <span class="nb-puce">3</span></a></section></main></body></html>';
  const sm = '<?xml version="1.0"?><urlset>\n  <url><loc>https://teufyparty.com/france/</loc></url>\n</urlset>';
  writeFileSync(path.join(d, 'france', 'index.html'), hub); writeFileSync(path.join(d, 'sitemap.xml'), sm);
  const evenements = Array.from({ length: SEUIL_REGION_INDEX + 2 }, (_, i) => ({ nom: `Soirée techno ${i}`, debut: '2027-01-15', ville: 'Grenoble', cp: '38000', region: 'auvergne-rhone-alpes', lieu: 'Salle', description: '', url: '', producteur: 'OT' }));
  const releve = { maj: new Date().toISOString(), evenements };
  const r = pagesSiActive(releve, d, { actif: false, log: () => {} });
  assert.equal(r.pause, true); assert.deepEqual(r.pages, []);
  const verifier = () => {
    assert.deepEqual(readdirSync(path.join(d, 'france')), ['index.html'], 'aucun dossier /france/<region>/');
    assert.equal(readFileSync(path.join(d, 'france', 'index.html'), 'utf8'), hub);
    assert.equal(readFileSync(path.join(d, 'sitemap.xml'), 'utf8'), sm);
    assert.doesNotMatch(readFileSync(path.join(d, 'france', 'index.html'), 'utf8'), /teufy-regions|Toutes les <em>régions/);
  };
  verifier();
  // Même chose par la ligne de commande du workflow de mise en ligne (lit le vrai config.json).
  const f = path.join(d, 'releve.json'); writeFileSync(f, JSON.stringify(releve));
  const cli = spawnSync(process.execPath, [path.join(racine, 'src', 'france.mjs'), 'pages', f, d], { encoding: 'utf8' });
  assert.equal(cli.status, 0); assert.match(cli.stdout, /en pause/);
  verifier();
  const cli2 = spawnSync(process.execPath, [path.join(racine, 'src', 'france.mjs'), 'collecter', path.join(d, 'nouveau.json')], { encoding: 'utf8' });
  assert.equal(cli2.status, 0); assert.match(cli2.stdout, /en pause/); assert.equal(existsSync(path.join(d, 'nouveau.json')), false);
  // Contrôle : allumé, les mêmes données produisent bien des pages (le test ci-dessus n'est pas vide par construction).
  const d2 = mkdtempSync(path.join(tmpdir(), 'teufy-france-on-'));
  mkdirSync(path.join(d2, 'france'), { recursive: true }); writeFileSync(path.join(d2, 'france', 'index.html'), hub); writeFileSync(path.join(d2, 'sitemap.xml'), sm);
  assert.ok(pagesSiActive(releve, d2, { actif: true, log: () => {} }).pages.length > 0);
  // Workflows : robot nocturne sans planification active, et étapes France de la mise en ligne gardées par l'interrupteur.
  const wf = readFileSync(path.join(racine, '.github', 'workflows', 'teufy-france.yml'), 'utf8');
  assert.doesNotMatch(wf, /^\s*schedule:/m); assert.doesNotMatch(wf, /^\s*- cron:/m);
  assert.match(wf, /steps\.actif\.outputs\.actif == 'oui'/);
  const wp = readFileSync(path.join(racine, '.github', 'workflows', 'teufy-pages.yml'), 'utf8');
  const etape = wp.slice(wp.indexOf('- name: Pages France par région'), wp.indexOf('node src/france.mjs pages'));
  assert.match(etape, /if: steps\.france_actif\.outputs\.actif == 'oui'/);
  assert.match(wp, /rsync -a --delete/); assert.match(wp, /actions\/deploy-pages@/);
});
