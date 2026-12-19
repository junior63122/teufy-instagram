// Contrôle terrain du 19/12/2026, domaine « vérité des contenus » (F-03 à F-10) : chaque défaut confirmé reçoit le test qui l'aurait
// détecté. Testeurs simulés (Playwright), pas de vrais humains. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { promoDe, codesPourTests, reouverture, prixAvecCondition, sourceVerifiee } from '../src/site.mjs';
import { champsVerifies, lienMortConnu } from '../src/filtre-agenda.mjs';
import { constatSite, ajouterLiensMorts, PAGE_CONNEXION } from '../src/lieux-verite.mjs';
import { lireHoraires } from '../src/horaires.mjs';

const lireJ = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const config = lireJ('config.json'), details = lireJ('contenus/lieux-details.json'), saisons = lireJ('contenus/saisons-nuit.json');

test('F-03 : le code de Panda Events n\'est annoncé que sur les soirées éligibles (REF Session, billetterie Weezevent)', () => {
  codesPourTests(config.codes_promo);
  const base = { prix: 12, debut: '2026-12-19T22:00:00.000Z', lieu: 'Frigo 16' };
  assert.equal(promoDe({ ...base, nom: 'Zona De Perreo • Frigo 16 Nice', url: 'https://shotgun.live/events/zona-de-perreo-frigo-16-nice', offres: [] }), undefined, 'Latin Addict sur Shotgun : pas de code');
  assert.equal(promoDe({ ...base, nom: 'REF Session #19 x Outcast Torino', url: 'https://shotgun.live/events/ref-session-19-outcast-torino', offres: [] })?.code, 'TEUFYxPANDA20');
  assert.equal(promoDe({ ...base, nom: 'Concert au Frigo 16', url: 'https://weez.li/billetterie-frigo-16', offres: [] })?.code, 'TEUFYxPANDA20');
  assert.equal(promoDe({ ...base, prix: 0, nom: 'REF Session', url: 'https://shotgun.live/events/ref-session-x', offres: [] }), null, 'gratuit : jamais de code');
  codesPourTests([]);
});

test('F-04 : Les Caves du Roy et le Club 55 sont fermés hors saison, avec leur source', () => {
  const nuit = new Date('2026-12-19T22:30:00Z');
  assert.equal(reouverture({ nom: 'Les Caves du Roy', ville: 'Saint-Tropez' }, nuit, saisons), '03-26');
  assert.equal(reouverture({ nom: 'Club 55', ville: 'Ramatuelle' }, nuit, saisons), '03-24');
  assert.equal(reouverture({ nom: 'Le Club 55', ville: 'Menton' }, nuit, saisons), '', 'homonyme de Menton non concerné');
  assert.equal(reouverture({ nom: 'Les Caves du Roy', ville: 'Saint-Tropez' }, new Date('2027-04-24T21:00:00Z'), saisons), '');
  for (const l of saisons.lieux) assert.match(l.source, /^https:\/\//, `${l.nom} : source obligatoire`);
});

test('F-05 et F-06 : horaires d\'hiver du Beau Rivage et jours d\'ouverture de l\'Inky Bar', () => {
  const br = lireHoraires(details['plage-beau-rivage-nice'].horaires);
  assert.deepEqual(br, { plages: [{ j: [1, 2, 3, 4, 5, 6, 7], de: '10:00', a: '18:00' }], saison: false });
  assert.doesNotMatch(details['plage-beau-rivage-nice'].horaires, /\(saison, jusqu'à début octobre\)/);
  const inky = lireHoraires(details['inky-bar-menton'].horaires);
  assert.deepEqual(inky, { plages: [{ j: [5, 6], de: '18:00', a: '02:00' }], saison: false }, 'vendredi et samedi seulement, ouvert toute l\'année');
  assert.doesNotMatch(details['inky-bar-menton'].horaires, /jours non précisés/);
});

test('F-07 : une page de connexion WordPress est un site non public (lien retiré)', async () => {
  const page = '<html><head><title>WordPress &rsaquo; You need to login to access that page</title></head><body>wp-staging</body></html>';
  assert.ok(PAGE_CONNEXION.test(page));
  assert.ok(!PAGE_CONNEXION.test('<title>Le Barathym, bar à Toulon</title>'));
  const c = await constatSite('https://exemple-bar.fr', { resoudre: async () => ({}), ouvrir: async () => ({ status: 200, text: async () => page }) });
  assert.equal(c, 'connexion');
  assert.equal(await constatSite('https://exemple-bar.fr', { resoudre: async () => ({}), ouvrir: async () => ({ status: 200, text: async () => '<title>Bar</title>' }) }), '');
  const d = { liens: [], domaines: [] };
  assert.equal(ajouterLiensMorts(d, [{ url: 'https://exemple-bar.fr', constat: 'connexion' }], '2026-12-19'), 1);
  assert.match(d.liens[0].source, /page de connexion/);
  assert.ok(lienMortConnu('https://barathym.net'), 'barathym.net retiré des fiches');
});

test('F-08 : « consommation obligatoire » suit le prix de La Posada', () => {
  const e = champsVerifies({ name: 'La Posada Mexicaine – Fiesta Latina au Quartier du Poulpe', start: '2026-12-19T18:00:00.000Z', price: 0, url: 'https://www.eventbrite.com/e/la-posada-mexicaine-fiesta-latina-au-quartier-du-poulpe-tickets-2006834997500' });
  assert.equal(e.prix_condition, 'consommation obligatoire');
  const t = { gratuit: 'Gratuit', locale: 'fr-FR', des: (x) => `dès ${x}` };
  assert.equal(prixAvecCondition({ prix: 0, prixCondition: 'consommation obligatoire' }, t), 'Gratuit · consommation obligatoire');
  assert.equal(prixAvecCondition({ prix: 0, prixCondition: '' }, t), 'Gratuit');
});

test('F-09 : les soirées DJ de Bandol finissent à 23 h (bandoltourisme.fr)', () => {
  for (const jour of ['2026-12-19', '2026-12-26', '2027-01-02']) {
    const e = champsVerifies({ name: 'Soirées DJ du Village de Noël de Bandol', start: `${jour}T17:00:00.000Z`, url: 'https://www.bandoltourisme.fr/agenda/soirees-dj/' });
    assert.equal(e.end, `${jour}T22:00:00.000Z`, jour);
    assert.equal(e.start, `${jour}T17:00:00.000Z`, 'le début de chaque date reste le sien');
  }
});

test('F-10 : le prix de Stella Peel cite nice.fr, la page où il est écrit', () => {
  const e = champsVerifies({ name: 'Stella Peel, Tessina & Old Ships', start: '2026-12-19T19:30:00.000Z', url: 'https://nouvelle-vague.com/evenement/stella-peel-tessina-old-ships/' });
  assert.equal(e._verifie_sur.url, 'https://www.nice.fr/agenda/stella-peel-tessina-old-ships/20261219-2030/');
  const h = sourceVerifiee({ url: 'https://nouvelle-vague.com/evenement/stella-peel-tessina-old-ships/', verifieSur: { url: e._verifie_sur.url, champs: e._verifie_sur.champs } });
  assert.match(h, /^Prix relevé sur <a href="https:\/\/www\.nice\.fr\/agenda\/stella-peel-tessina-old-ships\/20261219-2030\/"[^>]*>nice\.fr<\/a> · $/);
  assert.equal(sourceVerifiee({ url: 'https://www.nice.fr/x', verifieSur: { url: 'https://www.nice.fr/y', champs: ['price'] } }), '', 'même site : rien à ajouter');
});
