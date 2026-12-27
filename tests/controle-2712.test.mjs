// Contrôle quotidien du 27/12/2026 : le post libre « 8 sorties qu'on valide » a été refusé 36 fois par le comité marketing simulé
// (faits absents des fiches), sans que la révision puisse rien corriger : accroches venues d'une autre fiche fusionnée (High Club,
// Twiga), « La plus attendue » (note de l'IA de recherche), « Afro, house, shatta, électro… » et #dancehall sans style sur les fiches.
// Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captionIncontournables, hashtags, accrocheSourcee, rng } from '../src/captions.mjs';
import { chooser } from '../src/learn.mjs';

const TWIGA = { source: 'xceed', name: "NEW YEAR'S EVE 2026", start: '2027-01-01T00:00:00.000Z', venue: 'Twiga', city: 'Monaco', price: 150, tags: [], artistes: ['Francis Key'],
  description: '31 décembre 2026 – À partir de 1h00 Célébrez le réveillon du Nouvel An au Twiga Monte Carlo avec un DJ set exceptionnel de Francis Key.',
  accroche: 'Saint-Sylvestre face à la mer au Twiga avec DJ Francis Key.', buzz: 0.8, buzz_raison: 'Lieu jet-set très fréquenté par les jeunes de Monaco pour la Saint-Sylvestre.', styles_web: true };
const HIGH = { source: 'web', name: 'NEW YEAR HIGH CLUB', start: '2026-12-31T22:00:00.000Z', venue: 'High Club', city: 'Nice', price: 40,
  tags: ['Shatta', 'dancehall', 'afro', 'house', 'electro'], description: 'La soirée pour accueillir 2027 au High Club.',
  accroche: 'Le réveillon géant du High Club sur la Promenade des Anglais avec 2 salles ouvertes.', buzz: 0.9, buzz_raison: 'Club incontournable de la Promenade des Anglais, 2 salles et gros risque de sold out.' };
const OMA = { source: 'xceed', name: 'NYE 2027', start: '2026-12-31T22:30:00.000Z', venue: 'OMA', city: 'Nice', price: 14.69, tags: [], description: 'Réveillon au OMA avec un invité spécial.', accroche: 'Réveillon au OMA avec un invité spécial.' };

test("accroche reprise seulement si chaque mot porteur est sur la fiche (Twiga « face à la mer », High Club « 2 salles »)", () => {
  assert.equal(accrocheSourcee(TWIGA.accroche, TWIGA), false);
  assert.equal(accrocheSourcee(HIGH.accroche, HIGH), false);
  assert.equal(accrocheSourcee(OMA.accroche, OMA), true);
  assert.equal(accrocheSourcee('', OMA), false);
});

test("légende du 27/12 : ni accroche d'une autre fiche, ni « La plus attendue », ni style absent des fiches", () => {
  const events = [HIGH, OMA, TWIGA];
  for (let k = 0; k < 40; k++) {
    const r = rng(`c${k}`); const ch = chooser({ arms: {}, feats: {} }, r);
    const l = captionIncontournables({ variante: 'commercial', events, from: new Date('2026-12-31'), to: new Date('2027-01-02'), ch, r, periode: { cle: 'autre', label: 'du 31 décembre au 2 janvier' } });
    assert.doesNotMatch(l, /face à la mer|2 salles|géant|Promenade des Anglais|sold out/i, l);
    assert.doesNotMatch(l, /La plus attendue/i, l);
    assert.doesNotMatch(l, /rooftop|47 messages|cocktail|tenue correcte|r[ée]servation conseill/i, l);
    assert.doesNotMatch(l, /shatta|dancehall|électro/i, l);
    assert.match(l, /Réveillon au OMA avec un invité spécial/);
  }
});

test('hashtags : les étiquettes de la recherche web (styles hors fiche) ne donnent aucun hashtag de style', () => {
  const STYLE = /afro|shatta|amapiano|dancehall|afrobeat|house|techno|rave/;
  for (let k = 0; k < 40; k++) {
    const h = hashtags(chooser({ arms: {}, feats: {} }, rng(`h${k}`)), 'commercial', { events: [HIGH, OMA, TWIGA] }).split(' ');
    assert.deepEqual(h.filter((t) => STYLE.test(t.toLowerCase())), [], h.join(' '));
  }
});
