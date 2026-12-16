// Décision du comité (question carmen-opera, tranchée le 14/12/2026, appliquée le 16/12) : l'opéra, l'art lyrique et le ballet
// restent hors de l'agenda principal et des posts ; une soirée clubbing qui porte le mot reste dans l'agenda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pourJeunes } from '../src/qualite-soirees.mjs';

const ev = (name, description) => ({ name, description, start: '2027-01-23T20:30:00Z' });
test('opéra et ballet hors de l agenda principal', () => {
  assert.equal(pourJeunes(ev('Carmen', "Avec La Troupe Opér'Azur, Alexia Ercolani")), false);
  assert.equal(pourJeunes(ev('Carmen', 'Opéra de Bizet')), false);
  assert.equal(pourJeunes(ev('Le Lac des cygnes', 'Ballet en deux actes')), false);
});
test('les soirées qui portent le mot restent', () => {
  assert.equal(pourJeunes(ev('Opera Club Night', 'DJ set house')), true);
  assert.equal(pourJeunes(ev('Techno Ballet', 'techno, DJ set all night')), true);
});
