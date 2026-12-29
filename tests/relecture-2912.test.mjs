// Contrôle du soir du 29/12/2026 : un prix qui n'existe plus que sur des tarifs épuisés n'est pas « confirmé ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relireSoiree, tarifsParDispo } from '../src/relecture.mjs';

const page = (offres) => `<html><head><title>NEW YEAR'S EVE 2026 – Twiga Monte Carlo, Monaco</title>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: "NEW YEAR'S EVE 2026",
  startDate: '2026-12-31T23:00:00+01:00', endDate: '2027-01-01T05:00:00+01:00', location: { '@type': 'Place', name: 'Twiga Monte Carlo', address: { '@type': 'PostalAddress', addressLocality: 'Monaco' } },
  offers: offres.map(([price, name, dispo]) => ({ '@type': 'Offer', price, priceCurrency: 'EUR', name, availability: `https://schema.org/${dispo}` })) })}</script></head><body>Twiga Monaco</body></html>`;
const soiree = (price) => ({ name: "NEW YEAR'S EVE 2026", start: '2026-12-31T22:00:00Z', venue: 'Twiga', city: 'Monaco', price, url: 'https://xceed.me/fr/monaco/event/x/1' });
const twiga = page([[100, 'EARLY BIRD', 'SoldOut'], [150, 'FIRST RELEASE', 'SoldOut'], [175, 'SECOND RELEASE', 'InStock']]);

test('29/12 : tarifs lus avec leur disponibilité (épuisés, en vente)', () => {
  const { epuises, enVente } = tarifsParDispo(twiga);
  assert.deepEqual([...epuises].sort(), [100, 150]);
  assert.deepEqual([...enVente], [175]);
});

test('29/12 : Twiga à 150 € (tarif épuisé, 175 € en vente) est contredit, 175 € est confirmé', () => {
  const r = relireSoiree(soiree(150), twiga);
  assert.equal(r.verdicts.prix, 'contredit');
  assert.deepEqual(r.details.prix, { notre: 150, source: 175, raison: 'tarif épuisé' });
  assert.equal(relireSoiree(soiree(175), twiga).verdicts.prix, 'confirme');
});

test('29/12 : tout épuisé ou aucune disponibilité écrite : rien de changé (prix confirmé)', () => {
  assert.equal(relireSoiree(soiree(150), page([[150, 'FIRST RELEASE', 'SoldOut']])).verdicts.prix, 'confirme');
  const sansDispo = twiga.replace(/,"availability":"[^"]*"/g, '');
  assert.equal(relireSoiree(soiree(150), sansDispo).verdicts.prix, 'confirme');
});
