// Veille du 19/12/2026 : une période écrite (« du 12/12/2026 au 02/01/2027, le samedi ») confirme un samedi de la période,
// jamais un autre jour ni une date hors de la période.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { periodeEcrite } from '../src/relecture.mjs';

const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9€]+/g, ' ');

test('relecture 19/12 : période avec jour de la semaine (soirées DJ du village de Noël de Bandol)', () => {
  const a = norm('Du 12/12/2026 au 02/01/2027, le samedi de 18h à 23h.');
  assert.equal(periodeEcrite(a, '2026-12-19'), true, 'samedi 19/12 dans la période');
  assert.equal(periodeEcrite(a, '2026-12-18'), false, 'vendredi : pas le bon jour');
  assert.equal(periodeEcrite(a, '2027-01-09'), false, 'hors période');
  const b = norm('Tous les samedis du 12 décembre au 2 janvier, venez découvrir les soirées DJ');
  assert.equal(periodeEcrite(b, '2026-12-26'), true);
  assert.equal(periodeEcrite(b, '2026-12-24'), false);
  assert.equal(periodeEcrite(norm('Exposition du 12 décembre au 2 janvier.'), '2026-12-19'), false, 'sans jour de la semaine : rien de confirmé');
});
