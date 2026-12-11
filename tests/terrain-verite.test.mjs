// Contrôle terrain du 09/12/2026, lot « vérité » (exactitude des données) : chaque défaut corrigé a ici le contrôle qui l'aurait vu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { preuveLieu, lieuxSources, communeDeLAdresse, communeDuPoint, memeCommune, siteNommeLeLieu, constatSite, ajouterLiensMorts } from '../src/lieux-verite.mjs';
import { filtrerAgenda, sansAffirmationNonSourcee, accentsPerdus, champsVerifies, lienMortConnu } from '../src/filtre-agenda.mjs';
import { corrigerVilles, memeAffichePresDeDates } from '../src/qualite-soirees.mjs';
import { cibleRedirection } from '../src/site.mjs';
import { estRetiree } from '../src/coherence.mjs';
import { photoLieuPourSoiree } from '../src/photos-lieux.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lire = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));

test('lieux inventés par la recherche web : sans preuve, jamais publiés', () => {
  const vide = { osm: [], manuels: [], verifs: [] };
  // Les cinq lieux du contrôle terrain : faux site (domaine inexistant ou 404), aucune autre preuve.
  for (const [nom, ville, site] of [['Nikki Beach Menton', 'Menton', 'https://www.nikkibeach.com/menton'], ['Le Club 55', 'Menton', 'https://www.club55-menton.com'],
    ['Bar Le 8', 'Menton', 'https://www.barle8.com'], ['Le Sunset', 'Beausoleil', 'https://www.sunset-beausoleil.com'], ['Le Bar des Amis', 'Beausoleil', 'https://www.bar-des-amis.fr']]) {
    assert.ok(lienMortConnu(site), `${site} est connu mort (liens-morts.json)`);
    assert.equal(preuveLieu({ nom, ville, site }, vide), '', nom);
  }
  // Sans site ni rien d'autre (Ô Petit Monde « à La Seyne ») : écarté ; à Sanary, la fiche de l'équipe le prouve.
  const opm = { nom: 'Ô Petit Monde', ville: 'La Seyne-sur-Mer', site: '' };
  assert.equal(preuveLieu(opm, vide), '');
  assert.equal(preuveLieu({ ...opm, ville: 'Sanary-sur-Mer' }, { ...vide, manuels: [{ nom: 'Ô Petit Monde', ville: 'Sanary-sur-Mer', type: 'beach-club' }] }), 'fiche de l’équipe');
  // Vrais lieux : site qui porte leur nom, carte, soirée, compte confirmé, partenaire.
  assert.ok(preuveLieu({ nom: 'Les Caves du Roy', ville: 'Saint-Tropez', site: 'https://www.lescavesduroy.com' }, vide));
  assert.ok(preuveLieu({ nom: 'Club 55', ville: 'Ramatuelle', site: 'https://www.club55.fr' }, vide));
  assert.ok(preuveLieu({ nom: 'Cohibar', ville: 'Saint-Tropez' }, { ...vide, osm: [{ nom: 'Cohibar', ville: 'Saint-Tropez' }] }));
  assert.ok(preuveLieu({ nom: 'X', ville: 'Nice', soirees: ['x-2026-12-12'] }, vide));
  assert.ok(preuveLieu({ nom: 'X', ville: 'Nice', instagram: 'x' }, vide));
  assert.equal(siteNommeLeLieu({ nom: 'Gustave', ville: 'Monaco', site: 'https://www.montecarlosbm.com/' }), false, 'un site qui ne nomme pas le lieu ne prouve rien');
  // Sur les données réelles : aucun des lieux du contrôle terrain ne passe.
  const L = lire('contenus/lieux-nuit.json').lieux;
  const { ecartes } = lieuxSources(L);
  for (const n of ['Nikki Beach Menton', 'Le Club 55', 'Bar Le 8', 'Le Sunset', 'Le Bar des Amis', 'Ô Petit Monde']) assert.ok(ecartes.some((l) => l.nom === n), n);
  assert.ok(!ecartes.some((l) => /Môme Monte/.test(l.nom)), 'La Môme Monte-Carlo existe (Visit Monaco, fiche de l’équipe)');
  // Le contrôle des données le relève sur les pages publiées.
  const c = readFileSync(new URL('../outils/controle-donnees.mjs', import.meta.url), 'utf8');
  assert.match(c, /lieu démenti publié/);
  assert.match(c, /lien « Site » mort connu/);
  // La construction applique la règle et ne garde aucun site mort connu, quelle que soit la source du lieu.
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /lieuxSources\(tous\)/);
  assert.match(site, /for \(const l of tous\) if \(lienMortConnu\(l\.site\)\) l\.site = '';\n  \{ const \{ lieux: prouves/);
});

test('La Môme Monte-Carlo : ni l’adresse ni le site inventés', () => {
  const m = lire('contenus/lieux-manuels.json').lieux.find((x) => x.nom === 'La Môme Monte‑Carlo');
  assert.ok(m && /visitmonaco/.test(m._source));
  assert.doesNotMatch(m.adresse, /3 rue du Port/);
  assert.ok(lienMortConnu('https://www.lamomme.com'));
});

test('ville du lieu : code postal, position de la carte, quartier', () => {
  assert.equal(communeDeLAdresse("Route de l'Epi, 83350 St. Tropez, Ramatuelle"), 'Ramatuelle');
  assert.equal(communeDeLAdresse('5 avenue Georges Gallice, 06160 Antibes (Juan-les-Pins)'), 'Antibes');
  assert.equal(communeDeLAdresse('2 rue X, 06230 Villefranche'), '', 'code de plusieurs communes : on ne devine pas');
  assert.equal(communeDuPoint(43.72058, 7.16498, 'Valbonne'), 'La Gaude', 'La Séguinière (position OpenStreetMap)');
  assert.equal(communeDuPoint(43.66, 7.21, 'Nice'), '', 'ouest de Nice : à moins de 8 km du centre, rien ne change');
  assert.equal(communeDuPoint(43.7, 7.27, 'Nice'), '');
  assert.ok(memeCommune('Juan-les-Pins', 'Antibes') && memeCommune('Monte-Carlo', 'Monaco'));
  const ev = corrigerVilles([
    { name: 'Honey Club X Shafro', venue: 'Honey Club', city: 'Juan-les-Pins', start: '2026-12-11T23:00:00Z' },
    { name: 'La Sauvagerie de Noël', venue: 'HONEY CLUB', city: 'Antibes', start: '2026-12-24T23:00:00Z' },
    { name: 'Soirée', venue: 'Nikki Beach', city: 'Saint-Tropez', address: "Route de l'Epi, 83350", start: '2026-12-24T23:00:00Z' },
  ]);
  assert.deepEqual(ev.map((e) => e.city), ['Antibes', 'Antibes', 'Ramatuelle']);
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /communeDuPoint\(g\.lat, g\.lng, s\.ville\)/, 'géocodage : la position corrige la ville');
  assert.match(site, /communeDeLAdresse\(l\.adresse\); if \(c\) l\.ville = c;/, 'annuaire : la ville vient du code postal');
});

test('affirmation de tournée absente de la source : retirée (Disiz « pour clore sa tournée »)', () => {
  assert.equal(sansAffirmationNonSourcee('Disiz en grand format au Zénith de Lille pour clore sa tournée des Zéniths.', { name: 'Disiz - Tournée des Zéniths' }), '');
  assert.equal(sansAffirmationNonSourcee('Dernière date de la tournée ! Ambiance garantie.', { description: 'Ce sera la dernière date de la tournée.' }), 'Dernière date de la tournée ! Ambiance garantie.');
  assert.equal(sansAffirmationNonSourcee('Rap et drag pop au Mediator.', {}), 'Rap et drag pop au Mediator.');
  const F = lire('evenements-france.json').evenements;
  const d = F.find((x) => /^Disiz/.test(x.name));
  if (d) assert.doesNotMatch(filtrerAgenda([d]).soirees[0]?.accroche || '', /clore/);
});

test('texte français sans accents : jamais montré (Dakeez), jamais deviné', () => {
  assert.ok(accentsPerdus("Dakeez s'arrete a l'Etage pour sa premiere tournee solo, avant son concert de cloture."));
  assert.ok(!accentsPerdus('Le DJ mixe de la house toute la nuit pour les fans.'));
  assert.ok(!accentsPerdus('Première tournée, soirée de clôture.'));
});

test('heure et prix relus sur la source officielle (Dakeez, Piche) : ils remplacent la recherche web', () => {
  const dak = champsVerifies({ name: 'Dakeez - Première Tournée Solo', url: 'https://shotgun.live/events/dakeez-rennes', start: '2026-12-12T19:00:00.000Z', price: 20 });
  assert.equal(dak.start, '2026-12-12T19:30:00.000Z'); // 20 h 30 à Paris
  assert.equal(dak.price, 26.9);
  assert.match(dak._champs_verifies, /jds\.fr/);
  const pi = champsVerifies({ name: 'Piche', url: 'https://www.seetickets.com/fr/d/event/piche/el-mediator/10786524', start: '2026-12-12T19:30:00.000Z', price: 22, offres: [{ url: 'https://www.seetickets.com/fr/d/event/piche/el-mediator/10786524', prix: 22 }] });
  assert.equal(pi.price, 27);
  assert.equal(pi.offres[0].prix, 27);
  for (const v of lire('contenus/soirees-verifiees.json').soirees) assert.ok(/^https?:\/\//.test(v.source.split(' ')[0]), 'chaque champ relu cite sa source');
  const F = lire('evenements-france.json').evenements, e = F.find((x) => /^Dakeez/.test(x.name));
  if (e) { const s = filtrerAgenda([e]).soirees[0]; assert.equal(s.price, 26.9); assert.equal(s.description, ''); }
});

test('Ben Carter : la fausse date du 17/12 démentie, et le contrôle relève ce genre de doublon', () => {
  for (const name of ['Ben Carter @ Le Dix-Huit (Neon Experience)', 'Ben Carter Live']) assert.ok(estRetiree({ name, start: '2026-12-17T19:30:00.000Z', url: 'https://shotgun.live/events/ben-carter-nice' }), name);
  assert.ok(!estRetiree({ name: 'Ben Carter', start: '2026-12-12T19:30:00.000Z', url: 'https://shotgun.live/fr/events/ben-carter' }), 'la vraie date reste');
  const p = memeAffichePresDeDates([{ nom: 'Ben Carter', lieu: 'Le Dix-Huit', jour: '2026-12-12' }, { nom: 'Ben Carter (Neon Experience)', lieu: 'Le Dix-Huit', jour: '2026-12-17' }, { nom: 'Kevin Saura Group', lieu: 'Le Dix-Huit', jour: '2026-12-11' }]);
  assert.equal(p.length, 1);
  assert.equal(memeAffichePresDeDates([{ nom: 'DJ K-NET After', lieu: "L'Antre", jour: '2026-12-13', autres_dates: ['2026-12-20T23:00:00Z'] }, { nom: 'DJ K-NET After', lieu: "L'Antre", jour: '2026-12-20' }]).length, 0, 'série déclarée');
  assert.match(readFileSync(new URL('../outils/controle-donnees.mjs', import.meta.url), 'utf8'), /memeAffichePresDeDates/);
});

test('soirée retirée : jamais « elle a pu être annulée » sans preuve ; une date de série renvoie vers sa fiche', () => {
  for (const l of LANGUES) assert.doesNotMatch(TXT[l].retireeP, /annul[ée]e, d|cancelled, moved|annullata, spostata|cancelado, cambiado|已取消、改期|أُلغيت أو/, l);
  assert.match(TXT.fr.retireeP, /ne veut pas dire qu'elle est annulée/);
  const c = cibleRedirection('soirees-dj-du-village-de-noel-de-bandol-2026-12-19', { faites: ['soirees-dj-du-village-de-noel-de-bandol-2026-12-12'], villeDe: new Map([['soirees-dj-du-village-de-noel-de-bandol-2026-12-12', 'Bandol']]), ville: 'Bandol',
    series: new Map([['soirees-dj-du-village-de-noel-de-bandol-2026-12-12', ['2026-12-19', '2026-12-26', '2027-01-02']]]) });
  assert.equal(c, 'soiree/soirees-dj-du-village-de-noel-de-bandol-2026-12-12/');
});

test('lieux fermés à cette saison : Plage de Rock(s) a sa saison, Amazónico « ouverture non garantie »', () => {
  const m = lire('contenus/lieux-manuels.json').lieux.find((x) => x.nom === 'Plage de Rock');
  assert.deepEqual(m.saison, { de: '03-28', a: '10-11' });
  assert.ok(m._saison_source);
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
  const { statutLieu, texteStatutLieu } = new Function(`${tete}; return { statutLieu, texteStatutLieu };`)();
  const r = statutLieu({ plages: null, saison: true }, { jour: 3, min: 21 * 60, mmjj: '12-09' });
  assert.equal(r.cle, 'horsSaisonFlou');
  for (const l of LANGUES) assert.ok(texteStatutLieu(r, TXT[l].js, l), l);
  assert.equal(statutLieu({ plages: null, saison: true, soir: ['2026-12-31', '20:00'] }, { jour: 4, min: 19 * 60, mmjj: '12-31' }).cle, 'soireeA', 'une soirée annoncée prime');
  assert.equal(statutLieu({ plages: null, saison: true }, { jour: 3, min: 21 * 60, mmjj: '07-09' }).cle, '', 'en été : rien de deviné');
});

test('liens « Site » morts : la veille les relève (DNS + HTTP), seulement sur constat sûr', async () => {
  const nx = async () => { const e = new Error('getaddrinfo ENOTFOUND'); e.code = 'ENOTFOUND'; throw e; };
  const ok = async () => ({ address: '1.2.3.4' });
  assert.equal(await constatSite('https://www.barle8.com', { resoudre: nx, ouvrir: async () => ({ status: 200 }) }), 'domaine');
  assert.equal(await constatSite('https://nikkibeach.com/menton', { resoudre: ok, ouvrir: async () => ({ status: 404 }) }), 'lien');
  for (const s of [403, 429, 500, 200]) assert.equal(await constatSite('https://x.fr', { resoudre: ok, ouvrir: async () => ({ status: s }) }), '', String(s));
  assert.equal(await constatSite('https://x.fr', { resoudre: async () => { throw new Error('ETIMEDOUT'); }, ouvrir: async () => ({ status: 404 }) }), '', 'panne DNS : rien');
  const d = { liens: [], domaines: [] };
  assert.equal(ajouterLiensMorts(d, [{ url: 'https://www.barle8.com', constat: 'domaine' }, { url: 'https://nikkibeach.com/menton', constat: 'lien' }, { url: 'https://barle8.com/x', constat: 'domaine' }]), 2);
  assert.equal(d.domaines[0].domaine, 'barle8.com');
  const v = readFileSync(new URL('../outils/veille-technique.mjs', import.meta.url), 'utf8');
  assert.match(v, /constatSite/);
  assert.match(readFileSync(new URL('../.github/workflows/teufy-veille-technique.yml', import.meta.url), 'utf8'), /contenus\/liens-morts\.json/);
  for (const u of ['https://le109nice.fr', 'https://www.bluegin.mc', 'https://buddhabar.com/monaco', 'https://nikkibeach.com/sttropez/', 'https://lomegaclub.business.site/']) assert.ok(lienMortConnu(u), u);
});

test('photo d’un plat : jamais seul visuel d’une soirée (réveillon du Magnolia Café)', () => {
  const liste = [{ empreinte: 'b1833d4cec3987ef', soiree: false }];
  // La règle lit l'entrée validée : « soiree: false » l'écarte des soirées, sans toucher aux adresses (/restaurants/).
  const v = lire('contenus/photos-lieux-refusees.json').validees.find((x) => x.compte === 'magnoliacafenice');
  assert.equal(v.soiree, false);
  assert.equal(photoLieuPourSoiree('', { liste }), false);
  assert.match(readFileSync(new URL('../src/photos-lieux.mjs', import.meta.url), 'utf8'), /x\.soiree !== false/);
});

test('directeur 09/12 : un lieu sans source reste publié, seuls les lieux démentis sont retirés', async () => {
  const { lieuDementi, sourcesLieux } = await import('../src/lieux-verite.mjs');
  const s = sourcesLieux();
  // Lieu sans aucune source (ni carte, ni équipe, ni site) : publié.
  assert.equal(lieuDementi({ nom: 'Tahiti Beach Test', ville: 'Ramatuelle' }, s), '');
  // Lieux inventés du contrôle terrain : démentis même si le robot les réécrit sans site.
  for (const [nom, ville] of [['Nikki Beach Menton', 'Menton'], ['Le Club 55', 'Menton'], ['Bar Le 8', 'Menton'], ['Le Sunset', 'Beausoleil'], ['Le Bar des Amis', 'Beausoleil']])
    assert.ok(lieuDementi({ nom, ville, site: '' }, s), nom);
  // Site mort connu sans autre preuve : démenti.
  assert.ok(lieuDementi({ nom: 'Bar Inconnu', ville: 'Nice', site: 'https://www.barle8.com' }, s));
  // Au moins 40 lieux de la recherche web restent publiés (règle stricte refusée par le directeur).
  const { lieux } = (await import('../src/lieux-verite.mjs')).lieuxSources(lire('contenus/lieux-nuit.json').lieux);
  assert.ok(lieux.length >= 40, `${lieux.length} lieux publiés`);
});

test('11/12/2026 : une recherche web pauvre ne vide plus l\'annuaire des lieux (fusion, jamais remplacement)', async () => {
  const { ajouterLieuxWeb } = await import('../src/site.mjs');
  const anciens = [{ nom: 'High Club', ville: 'Nice', site: 'https://highclub.fr', description: 'Club' }, { nom: 'Le Ghost', ville: 'Nice' }];
  const r = ajouterLieuxWeb(anciens, [{ nom: 'High  Club', ville: 'Nice', site: '', description: 'Club du port' }, { nom: 'Le Crystal', ville: 'Antibes' }]);
  assert.equal(r.length, 3, 'les lieux non retrouvés sont gardés, les nouveaux ajoutés');
  const hc = r.find((l) => /High/.test(l.nom));
  assert.equal(hc.site, 'https://highclub.fr', 'un champ vide de la recherche n\'efface pas le champ connu');
  assert.equal(hc.description, 'Club du port');
  assert.equal(ajouterLieuxWeb(anciens, []).length, 2);
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.ok(!/cache\.lieux = trouves/.test(src), 'la recherche ne remplace plus la liste');
});
