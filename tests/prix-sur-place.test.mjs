// Décision du comité marketing simulé du 19/12/2026 (equipe/questions.json, « prix-sur-place ») : le prix affiché (posts, cartes du
// site) reste celui de la billetterie frais compris ; le prix « sur place » plus bas écrit par l'organisateur est gardé à part
// (prix_sur_place) et n'est écrit que sur la fiche détaillée de la soirée. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prixSurPlace, verifierFiche, nettoyerSoirees } from '../src/qualite-soirees.mjs';
import { filtrerAgenda } from '../src/filtre-agenda.mjs';
import { captionIncontournables, captionBonPlan, rng } from '../src/captions.mjs';
import { chooser } from '../src/learn.mjs';
import { pourTests as P, prixSurPlaceTexte } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const ROOTS = { source: 'eventbrite', name: 'ROOTS REGGAE VIBES', start: '2026-12-27T19:00:00.000Z', venue: 'Le Ketje', city: 'Nice', url: 'https://www.eventbrite.fr/e/roots-reggae-vibes-123', price: 11.85,
  description: 'Une soirée 100 % reggae !', accroche: 'Reggae toute la nuit. Entrée 10 € sur place.', texte_complet: "INFORMATIONS PRATIQUES\nEntrée : 10 € sur place entièrement au profit de l'association" };

test('prix sur place : le prix de la billetterie reste, le prix sur place est relevé à part et survit au nettoyage et au filtre', () => {
  const r = prixSurPlace(ROOTS);
  assert.equal(r.price, 11.85); assert.equal(r.prix_sur_place, 10); assert.equal(r._prix_sur_place, undefined);
  assert.equal(verifierFiche(ROOTS).price, 11.85);
  const [n] = nettoyerSoirees([ROOTS]);
  assert.equal(n.price, 11.85); assert.equal(n.prix_sur_place, 10);
  const [f] = filtrerAgenda([n]).soirees;
  assert.equal(f.price, 11.85); assert.equal(f.prix_sur_place, 10);
  // Prix inconnu : il reste inconnu (jamais le prix sur place en prix principal), le prix sur place est seulement relevé.
  const inconnu = prixSurPlace({ ...ROOTS, price: null });
  assert.equal(inconnu.price, null); assert.equal(inconnu.prix_sur_place, 10);
});

const S = { id: 'roots', nom: 'Roots Reggae Vibes', debut: '2026-12-27T20:00:00+01:00', jour: '2026-12-27', lieu: 'Le Ketje', ville: 'Nice', adresse: '', prix: 11.85, surPlace: 10, offres: [], styles: ['reggae'], tags: [], genres: 'Reggae', url: 'https://www.eventbrite.fr/e/roots-reggae-vibes-123', filtreVille: 'nice', zone: 'cote' };
const fiche = (s = S, lang = 'fr') => P.pageSoiree({ lang, t: TXT[lang], tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });

test('prix sur place : mention distincte sur la fiche de la soirée, jamais sur les cartes des listes', () => {
  const h = fiche();
  assert.match(h, /<span class="fc-prix">dès 11,85 €<\/span><span class="fc-surplace">10 € sur place \(selon l’organisateur\)<\/span>/);
  assert.match(fiche(S, 'en'), /<span class="fc-surplace">€10 at the door \(according to the organiser\)<\/span>/);
  for (const l of Object.keys(TXT)) assert.equal(typeof TXT[l].surPlace, 'function', `libellé surPlace manquant (${l})`);
  // Rien quand le prix sur place n'est pas plus bas, ou quand la soirée est gratuite.
  assert.equal(prixSurPlaceTexte({ ...S, surPlace: 12 }, TXT.fr), '');
  assert.equal(prixSurPlaceTexte({ ...S, prix: 0 }, TXT.fr), '');
  assert.equal(prixSurPlaceTexte({ ...S, surPlace: null }, TXT.fr), '');
  assert.equal(prixSurPlaceTexte({ ...S, prix: null }, TXT.fr), '10 € sur place (selon l’organisateur)');
  const carte = P.carte(S, { t: TXT.fr, base: '../../', lang: 'fr' });
  assert.match(carte, /dès 11,85 €/);
  assert.doesNotMatch(carte, /sur place/, 'carte de liste : jamais le prix sur place');
});

test('prix sur place : jamais dans la légende d\'un post (prix de la billetterie seulement)', () => {
  const e = nettoyerSoirees([{ ...ROOTS, start: '2026-12-26T21:00:00.000Z' }])[0];
  const outils = (s) => { const r = rng(s); return { r, ch: chooser({ arms: {}, feats: {} }, r) }; };
  const from = new Date('2026-12-21T00:00:00Z'), to = new Date('2026-12-28T00:00:00Z');
  const legendes = [captionIncontournables({ variante: 'commercial', events: [e], from, to, ...outils('a') }), captionBonPlan({ variante: 'petits-prix', events: [e], from, to, ...outils('b') })];
  for (const l of legendes) {
    assert.match(l, /11,85 €/);
    assert.doesNotMatch(l, /sur place/i);
    assert.doesNotMatch(l, /\b10 €/);
  }
});
