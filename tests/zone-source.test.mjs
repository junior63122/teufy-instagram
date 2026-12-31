import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zoneDeLaSource, jourContredit, controlerFicheReseau, preuveHorsZone, comptesHorsZone } from '../src/zone-source.mjs';
import { isCoteAzur, enrich, VILLES_SITE } from '../src/sources.mjs';
import { filtrerActus } from '../src/filtre-agenda.mjs';
import { estRetiree } from '../src/coherence.mjs';

// Contrôle du 31/12/2026 : « Girls Night Bringue, Ven 1, Nice, 00h00 » publiée dans « Les premières soirées de 2027 » alors que le
// post de @bringue_party annonçait « SAMEDI 2 JANVIER » à @la.nuit.paris (Paris). Ces tests auraient détecté le cas.
const VILLES = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8')).villes;
const LEGENDE_BRINGUE = '2027 commence sous le signe du shatta et du girl power ! SAMEDI 2 JANVIER, rendez-vous @la.nuit.paris pour une Girls Night 100 % meufs. Billets en bio.';
const BRINGUE = { source: 'web', source_site: 'instagram.com', via_veille: true, name: 'Girls Night Bringue', start: '2027-01-01T23:00:00.000Z', venue: 'Bringue, Nice', city: 'Nice', url: 'https://www.instagram.com/p/Dgx2v7qIG3a/', instagram: ['bringue_party'], confiance: 0.8, description: '' };

test('zone : une légende qui tague un lieu ou cite une ville hors zone, sans commune de la zone, est hors zone', () => {
  assert.equal(zoneDeLaSource(LEGENDE_BRINGUE, { comptes: ['bringue_party'] }).verdict, 'hors');
  assert.equal(zoneDeLaSource('Strasbourgeoises, la Bringue Techno Night arrive samedi 9 janvier @lerafiot_club').verdict, 'hors');
  assert.equal(zoneDeLaSource('Parisiennes, on vous attend @concordeatlantique').verdict, 'hors');
  assert.equal(zoneDeLaSource('Rendez-vous au 12 rue Oberkampf, 75011 Paris').verdict, 'hors');
  assert.ok(comptesHorsZone()['la.nuit.paris'], 'compte de La Nuit Paris noté hors zone');
});

test('zone : pas de fausse alerte (rue, hôtel, café, DJ venu d\'ailleurs, tournée, « nice » anglais)', () => {
  assert.equal(zoneDeLaSource('Ce samedi au Café de Paris Monte-Carlo').verdict, 'cote');
  assert.equal(zoneDeLaSource('Soirée au 3 avenue de Paris, 06000 Nice').verdict, 'cote');
  assert.equal(zoneDeLaSource('Le DJ venu de Paris joue samedi 9 janvier à Cannes').verdict, 'cote');
  assert.equal(zoneDeLaSource('Tournée : Paris le 2, Nice le 9').verdict, 'ambigu');
  assert.equal(zoneDeLaSource('Have a nice night, so nice to see you').verdict, 'inconnu');
  assert.equal(zoneDeLaSource('Next stop @highclubnice').verdict, 'cote');
  assert.equal(zoneDeLaSource('soirée club à Paris (hors Côte d’Azur mais conservée pour le public cible)').verdict, 'hors');
});

test('jour : « SAMEDI 2 JANVIER » ne concorde pas avec une fiche affichée vendredi 1er (00h00 bouche-trou)', () => {
  const j = jourContredit(LEGENDE_BRINGUE, BRINGUE.start);
  assert.ok(j && /samedi 2 janvier/i.test(j.preuve) && /vendredi 1\/1/.test(j.preuve));
  assert.equal(j.date_source, '2027-01-02');
  assert.equal(jourContredit('samedi 9 janvier', '2027-01-09T21:00:00.000Z'), null);
  assert.equal(jourContredit('dimanche 3 janvier, after dès 1h', '2027-01-03T00:30:00.000Z'), null, 'un after après minuit reste juste');
  assert.ok(jourContredit('vendredi 9 janvier', '2027-01-09T21:00:00.000Z'), 'le 9 janvier 2027 est un samedi');
  assert.equal(jourContredit('ven 1 et sam 2 janvier', '2027-01-01T21:00:00.000Z'), null, 'programme de plusieurs nuits');
});

test('veille et recherche : la fiche Bringue tirée du post est écartée ; une vraie soirée niçoise reste, date de la source reprise', () => {
  const r = controlerFicheReseau(BRINGUE, LEGENDE_BRINGUE, { comptes: ['bringue_party'] });
  assert.equal(r.fiche, null);
  assert.match(r.raison, /hors zone.*la\.nuit\.paris/);
  // Rien qui atteste la zone : jamais classée sur la Côte.
  assert.equal(controlerFicheReseau(BRINGUE, '2027 commence sous le signe du shatta ! SAMEDI 2 JANVIER, 100 % girls.', { comptes: ['bringue_party'] }).fiche, null);
  // Compte d'un lieu de la zone (bio « Techno niçoise ») : gardée, et le jour écrit (samedi 2) remplace le vendredi 1er à 00h00.
  const ok = controlerFicheReseau({ ...BRINGUE, name: 'Sugar Mama', venue: "L'Antre", instagram: [] }, 'SAMEDI 2 JANVIER : SUGAR MAMA', { comptes: ['lantretechno'] }).fiche;
  assert.ok(ok);
  assert.equal(ok.heure_inconnue, true);
  assert.equal(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(ok.start)), '2027-01-02');
  assert.ok(ok.texte_source.includes('SUGAR MAMA'));
  // Tournée (zone et ailleurs) : gardée mais jamais vérifiée.
  const t = controlerFicheReseau({ ...BRINGUE, start: '2027-01-09T21:00:00.000Z' }, 'Tournée : Paris le 2, Nice samedi 9 janvier', {}).fiche;
  assert.equal(t.ville_non_attestee, true); assert.equal(t.verifie, false); assert.ok(t.confiance < 0.85);
});

test('zone du site et des posts : une fiche dont la source prouve une ville hors zone n\'est jamais sur la Côte', () => {
  const villes = [...VILLES, ...VILLES_SITE];
  assert.equal(isCoteAzur({ ...BRINGUE, texte_source: LEGENDE_BRINGUE }, villes), false);
  assert.equal(isCoteAzur({ ...BRINGUE, hors_zone: 'source lue : compte de lieu hors zone' }, villes), false);
  // « Bringue Techno Night » : description de la recherche qui écrit Paris, ville mise à Nice.
  assert.equal(isCoteAzur({ ...BRINGUE, via_veille: undefined, source_site: 'Instagram', city: 'Nice', description: 'Soirée club à Paris (hors Côte d’Azur mais conservée pour le public cible).' }, villes), false);
  // Dieze Warehouse : bio du compte « 📍 Montpellier ».
  assert.ok(preuveHorsZone({ source: 'web', source_site: 'Instagram', name: 'Dieze System – Techno Night', city: 'Nice', venue: 'Dieze Warehouse', instagram: ['diezewarehouse', 'melio.tek'] }));
  // Une billetterie de Nice dont le texte cite « le DJ parisien » reste.
  assert.equal(isCoteAzur({ source: 'shotgun', name: 'Nuit House', city: 'Nice', description: 'Le DJ parisien X aux platines, Paris Hilton en invitée.' }, villes), true);
  assert.equal(isCoteAzur({ source: 'web', source_site: 'Instagram', name: 'Soirée', city: 'Nice', description: 'Samedi au High Club.' }, villes), true);
});

test('enrich : le nom sur la page ne suffit plus, la ville et le jour de la source doivent concorder', async () => {
  const page = (desc, url = 'https://www.instagram.com/bringue_party/p/Dgx2v7qIG3a/') => `<html><head><meta property="og:title" content="LA BRINGUE sur Instagram" /><meta property="og:url" content="${url}" /><meta property="og:description" content="1 324 likes - bringue_party: &quot;${desc}&quot;" /></head><body>Girls Night Bringue</body></html>`;
  const vrai = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ ok: true, text: async () => page(LEGENDE_BRINGUE) });
    const [a] = await enrich([{ ...BRINGUE }]);
    assert.equal(a.verifie, false); assert.equal(a.douteux, true); assert.match(a.hors_zone, /la\.nuit\.paris/);
    globalThis.fetch = async () => ({ ok: true, text: async () => page('Girls Night Bringue SAMEDI 2 JANVIER à Nice, 100 % girls') });
    const [b] = await enrich([{ ...BRINGUE }]);
    assert.equal(b.verifie, false); assert.match(b._jour_contredit, /samedi 2 janvier/i);
    globalThis.fetch = async () => ({ ok: true, text: async () => page('Girls Night Bringue SAMEDI 2 JANVIER à Nice, 100 % girls') });
    const [c] = await enrich([{ ...BRINGUE, start: '2027-01-02T21:00:00.000Z' }]);
    assert.equal(c.verifie, true); assert.equal(c.hors_zone, undefined);
    globalThis.fetch = async () => ({ ok: true, text: async () => page('Girls Night Bringue samedi 2 janvier, 100 % girls') });
    const [d] = await enrich([{ ...BRINGUE, start: '2027-01-02T21:00:00.000Z' }]);
    assert.equal(d.verifie, false, 'aucune commune de la zone dans la source : pas vérifiée'); assert.equal(d.ville_non_attestee, true);
  } finally { globalThis.fetch = vrai; }
});

test('posts : les marques hors_zone, ville_non_attestee et _jour_contredit écartent la soirée avant le seuil de confiance', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /list\.filter\(\(e\) => !e\.hors_zone && !e\.ville_non_attestee && !e\._jour_contredit\)/);
  const veille = readFileSync(new URL('../src/veille.mjs', import.meta.url), 'utf8');
  assert.match(veille, /controlerFicheReseau\(f, p\.texte/);
  const recherche = readFileSync(new URL('../src/recherche.mjs', import.meta.url), 'utf8');
  assert.match(recherche, /controlerFicheReseau\(evenements\[i\], p\.legende/);
});

test('actus : une annonce qui ne cite qu\'un lieu ou une ville hors zone est écartée', () => {
  const r = filtrerActus([{ type: 'annonce', titre: 'Bringue Shatta Land : soirée 100 % girls le 2 janvier', chapo: 'La Bringue propose une soirée Shatta Land le samedi 2 janvier à La Nuit Paris.', paragraphes: ['La Bringue, collectif parisien, annonce une soirée réservée aux femmes avec trois DJ dancehall et bouyon.'], ville: '', source: 'https://www.instagram.com/p/DhaobAqHoXE/', date: '2026-12-28T10:00:00.000Z' }]);
  assert.equal(r.actus.length, 0);
  assert.equal(r.ecartees[0].raison, 'hors zone');
});

test('données : aucun lieu de la Côte rattaché à un compte hors zone ; soirées hors zone du 31/12 retirées', () => {
  const lieux = JSON.parse(readFileSync(new URL('../contenus/comptes-lieux.json', import.meta.url), 'utf8'));
  const bios = JSON.parse(readFileSync(new URL('../contenus/comptes-verifies.json', import.meta.url), 'utf8'));
  const hors = Object.entries(lieux).filter(([, h]) => typeof h === 'string' && (comptesHorsZone()[h] || zoneDeLaSource(`${bios[h]?.nom || ''} ${bios[h]?.bio || ''}`, { comptes: [h], zoneConnus: new Set(), bios: false }).verdict === 'hors'));
  assert.deepEqual(hors, []);
  assert.ok(estRetiree({ name: 'Dieze System – Techno Night', url: 'https://www.instagram.com/p/Dg-BeKHjR_v/', start: '2027-01-08T23:00:00.000Z' }));
});
