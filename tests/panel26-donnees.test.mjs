// Panel tour 26, lot DONNÉES : un test par point (photos de lieu validées, doublons de lieux, saison, organisateurs, Monaco,
// ligne d'accès, actus, fiches avec Instagram seul).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pourTests as P, ligneAcces, accesConnu, horsSaisonAvecSoiree, nomLisible, organisateurLieuComplet, lienOrganisateur, estMonaco, phrasesSures, completerSiteLieu, causeSeulInstagram, siteOfficielLieu, nomCompteSuivi } from '../src/site.mjs';
import { fusionnerLieux, memeLieu } from '../src/lieux-doublons.mjs';
import { photoLieuPourSoiree, empreintePhoto } from '../src/photos-lieux.mjs';
import { TXT } from '../src/site-langues.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = readFileSync(path.join(ROOT, 'src/site.mjs'), 'utf8');
const t = TXT.fr;

test('panel26 1-2 : une photo de lieu ne va sur une soirée que si elle a été validée à l\'œil (sinon ticket typographique)', () => {
  const f = path.join('site/lieux', readdirSync(path.join(ROOT, 'site/lieux')).find((x) => /-couv\d?\.jpg$/.test(x)));
  const e = empreintePhoto(path.join(ROOT, f));
  assert.ok(e, 'empreinte calculée');
  assert.equal(photoLieuPourSoiree(f, { liste: [{ empreinte: e }], refusees: [] }), true, 'validée : gardée');
  assert.equal(photoLieuPourSoiree(f, { liste: [{ empreinte: e.replace(/^./, (c) => (c === 'f' ? '0' : 'f')).split('').reverse().join('') }], refusees: [] }), false, 'non validée : pas de photo');
  assert.equal(photoLieuPourSoiree(f, { liste: [{ empreinte: e }], refusees: [{ empreinte: e }] }), false, 'refusée (alcool, vieille affiche) : jamais, même validée');
  assert.equal(photoLieuPourSoiree(''), false);
  // La construction s'en sert pour le choix, la règle « une photo par soirée », la relecture et les vignettes.
  assert.match(site, /refusee: \(f\) => !photoLieuPourSoiree\(f\)/);
  assert.match(site, /return photoLieuPourSoiree\(x\); \};/);
  // Les photos signalées (verres de vin, verre à paille, vieille affiche) sont refusées par empreinte.
  const R = JSON.parse(readFileSync(path.join(ROOT, 'contenus/photos-lieux-refusees.json'), 'utf8')).refusees;
  for (const [c, emp] of [['_boka_officiel_', '2b1244e4c7064d0c'], ['highclubnice', '772f3b3b5b359b9b'], ['glass_club_cannes', '01415e3c9c1cf031']]) {
    assert.ok(R.some((r) => r.compte === c && r.empreinte === emp), c);
  }
});

test('panel26 3 : un lieu = une page (Jimmy’z, Boka x3, Poupoune, No Stress), jamais deux lieux différents fusionnés', () => {
  const L = (nom, ville, o = {}) => ({ nom, ville, slug: nom.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ...o });
  const { lieux, alias } = fusionnerLieux([
    L('Jimmy’z', 'Monaco', { details: { horaires: 'Fr-Sa 23:30-05:00' }, instagram: 'jimmyzmc', description: 'Club' }), L('Jimmy’z Monte-Carlo', 'Monte-Carlo'),
    L('Boka Club', 'Toulon', { instagram: '_boka_officiel_' }), L('Boka Club del Magot', 'Toulon'), L('Club Le Magot (BOKA Club)', 'Toulon'),
    L('Poupoune', 'Bandol', { site: 'https://poupoune.fr/' }), L('Poupoune Bandol', 'Bandol'),
    L('No Stress', 'Nice', { instagram: 'nostress' }), L('No Stresss', 'Nice'),
    L('Trinity Cocktail Club', 'Nice'), L('Trinity Irish Bar', 'Nice'),
    L('Le Boka', 'Nice'),
  ]);
  const noms = lieux.map((l) => l.nom);
  for (const n of ['Jimmy’z', 'Boka Club', 'Poupoune', 'No Stress', 'Trinity Cocktail Club', 'Trinity Irish Bar', 'Le Boka']) assert.ok(noms.includes(n), n);
  assert.equal(lieux.length, 7, 'Jimmy’z, Boka, Poupoune, No Stress fusionnés ; Trinity x2 et le Boka de Nice restent à part');
  const j = lieux.find((l) => l.nom === 'Jimmy’z');
  assert.equal(j.details.horaires, 'Fr-Sa 23:30-05:00', 'la fiche la plus complète garde ses horaires');
  assert.ok(j.noms.includes('Jimmy’z Monte-Carlo'));
  assert.ok(alias.size >= 5, 'les autres adresses deviennent des alias');
  const ns = fusionnerLieux([L('No Stresss', 'Nice', { instagram: 'nostress', description: 'Bar', details: { horaires: 'x' } }), L('No Stress', 'Nice')]);
  assert.deepEqual([ns.lieux[0].nom, ns.lieux[0].slug, [...ns.alias]], ['No Stress', 'no-stress', [['no-stresss', 'no-stress']]], 'la fiche gardée prend l\'orthographe juste');
  assert.equal(memeLieu({ nom: 'Boka', ville: 'Toulon', lat: 43.1, lng: 5.9 }, { nom: 'Boka', ville: 'Toulon', lat: 43.2, lng: 5.9 }), false, 'à plus de 400 m : deux lieux');
  // Les alias : page de redirection sans index (hors plan du site et hors recherche).
  assert.match(site, /function pageAliasLieu/);
  assert.match(site, /noindex/);
});

test('panel26 4 : hors saison mais avec une soirée dans les 30 jours, jamais « Fermé hors saison »', () => {
  const saison = { de: '05-01', a: '09-30' }, now = new Date('2026-12-09T12:00:00+01:00');
  assert.equal(horsSaisonAvecSoiree(saison, { soirs: [['2026-12-19', '23:30']] }, now), true);
  assert.equal(horsSaisonAvecSoiree(saison, { soirs: [] }, now), false, 'sans soirée : reste fermé');
  assert.equal(horsSaisonAvecSoiree(saison, { soirs: [['2027-02-20', '23:30']] }, now), false, 'soirée trop lointaine');
  assert.equal(horsSaisonAvecSoiree(saison, { soirs: [['2026-07-10', '23:30']] }, new Date('2026-07-01T12:00:00+02:00')), false, 'en saison : rien à changer');
  assert.match(site, /if \(horsSaisonAvecSoiree\(H\.saison, l, new Date\(now\)\)\) return null;/);
});

test('panel26 5 : organisateurs lisibles, nom complet du lieu, jamais présentés comme DJ', () => {
  for (const c of ['sowetolesprit', 'magnoliacafenice']) {
    const n = nomLisible({ instagram: c, organisateur: '' }, () => null).organisateur;
    assert.doesNotMatch(n, /^@|_|^[a-z0-9.]+$/, `${c} : pas de pseudo affiché (« ${n} »)`);
  }
  assert.equal(nomLisible({ instagram: 'collectif_zz_inconnu', organisateur: '' }, () => null).organisateur, '', 'sans nom lisible : rien');
  assert.equal(organisateurLieuComplet('Honey', 'Honey Club', 'Nice'), 'Honey Club');
  assert.equal(organisateurLieuComplet('Wado', 'Honey Club', 'Nice'), 'Wado', 'un autre organisateur reste tel quel');
  // Organisateur inconnu mais lieu connu : « Au programme de <lieu> », rien d'inventé (Le Dix-Huit).
  const h = lienOrganisateur({ t, s: { nom: 'X', lieu: 'Le Dix-Huit', ville: 'Nice', organisateur: '', instagram: '' }, L: { nom: 'Le Dix-Huit' } });
  assert.match(h, /Tu organises cette soirée \?/); assert.doesNotMatch(h, /Au programme|non précisé/); // panel tour 31 : le lieu est déjà sur la carte « Lieu de la soirée »
  // Un organisateur crédité (ou son compte) ne devient jamais une page DJ.
  assert.match(site, /estOrgaDe/);
  assert.ok(nomCompteSuivi('latinaddict') === '' || !/^@/.test(nomCompteSuivi('latinaddict')));
});

test('panel26 6 : Monaco est un pays (MC), sans région française', () => {
  const s = { id: 'm', nom: 'Soirée', debut: '2026-12-19T23:00:00+01:00', jour: '2026-12-19', lieu: 'Jimmy’z', ville: 'Monte-Carlo', adresse: '', prix: 30, offres: [], url: 'https://example.com/', styles: [], tags: [], genres: '', artistes: [] };
  assert.ok(estMonaco(s) && estMonaco({ ville: 'Monaco' }) && estMonaco({ ville: '', adresse: '26 avenue Princesse Grace, 98000 Monaco' }));
  assert.ok(!estMonaco({ ville: 'Beausoleil', adresse: '06240 Beausoleil' }));
  const a = P.jsonEvent(s, 'fr').location.address;
  assert.equal(a.addressCountry, 'MC');
  assert.equal(a.addressRegion, undefined);
  assert.ok(P.jsonEvent({ ...s, ville: 'Nice', lieu: 'Le Club' }, 'fr').location.address.addressRegion, 'Nice garde sa région');
});

test('panel26 7 : ligne « Accès fauteuil » seulement si l\'accès est relevé ; titre une seule fois sur une photo ; actu sans renvoi vide', () => {
  const S = { id: 'a', nom: 'Essai', debut: '2026-12-12T23:00:00+01:00', fin: '', jour: '2026-12-12', lieu: 'Le Club Test', ville: 'Nice', adresse: '', prix: 10, offres: [], styles: [], tags: [], genres: 'Techno', url: 'https://example.com/', artistes: [] };
  const fiche = (s) => P.pageSoiree({ lang: 'fr', t, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: 'soiree/a/', s, soirees: [s], maj: '', lieux: [] });
  assert.doesNotMatch(fiche(S), /Accès fauteuil|acces-court/);
  assert.match(fiche({ ...S, accesFauteuil: 'accès de plain-pied' }), /Accès fauteuil[\s\u00a0]: accès de plain-pied/);
  assert.equal(accesConnu(S, { details: { acces_fauteuil: 'rampe à l\'entrée' } }), 'rampe à l\'entrée');
  assert.match(ligneAcces(S, { t }), /pas encore relevé par Teufy/, 'la phrase générale reste disponible (page Accessibilité)');
  assert.match(site, /\$\{pv \? '' \/\* panel tour 26 : sur une vraie photo/, 'sur une vraie photo, ni style ni titre incrustés');
  const a = { chapo: '', paragraphes: [] };
  assert.equal(phrasesSures('Soirée kompa samedi. Réservations ouvertes via le numéro indiqué.', a), 'Soirée kompa samedi.');
  assert.equal(phrasesSures('Concert vendredi. Places limitées, réserve vite !', a), 'Concert vendredi.');
  assert.equal(phrasesSures('Réservations via le numéro indiqué : 04 93 00 00 00.', { paragraphes: ['04 93 00 00 00'] }), 'Réservations via le numéro indiqué : 04 93 00 00 00.', 'numéro donné : la phrase reste');
});

test('panel26 8 : fiche avec Instagram seul, le site du lieu est ajouté quand la donnée existe ; sinon la cause est comptée', () => {
  const s = { nom: 'X', url: 'https://www.instagram.com/p/abc/', instagram: 'orga', offres: [] };
  assert.equal(siteOfficielLieu({ site: 'https://linktr.ee/club' }), '', 'agrégateur de liens : pas un site officiel');
  assert.equal(siteOfficielLieu({ site: 'http://www.leclub-nice.fr/' }), 'https://www.leclub-nice.fr/');
  assert.ok(causeSeulInstagram({ ...s }, {}), 'sans site : une cause');
  const c = completerSiteLieu({ ...s }, { site: 'https://www.leclub-nice.fr/' });
  assert.equal(c.siteLieu, 'https://www.leclub-nice.fr/');
  assert.equal(causeSeulInstagram(c, {}), '', 'avec le site du lieu : plus seulement Instagram');
  assert.equal(completerSiteLieu({ ...s, offres: [{ url: 'https://shotgun.live/fr/events/x' }] }, { site: 'https://www.leclub-nice.fr/' }).siteLieu, undefined, 'billetterie : rien à ajouter');
});
