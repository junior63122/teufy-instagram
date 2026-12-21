// Fusion du contrôle complet du 21/12/2026 : défaut révélé par les données du jour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { texteAutreSoiree } from '../src/filtre-agenda.mjs';

const lieu = { venue: '116 Av. de Digne', city: 'La Garde' };
const BLOCK = { ...lieu, name: 'BLOCK – édition spéciale Noël', start: '2026-12-25T21:00:00.000Z' };
const XMAS = { ...lieu, name: 'Christmas by Naho', start: '2026-12-24T21:00:00.000Z' };
const NYE = { ...lieu, name: 'Naho Club New Year’s Eve Party', start: '2026-12-31T21:30:00.000Z' };
const accroche = 'Après le repas de Noël, le rap français prend le contrôle du Naho !';

test('le nom du club, présent dans le nom de deux autres soirées du lieu, ne fait pas retirer une accroche', () => {
  assert.equal(texteAutreSoiree(BLOCK, accroche, [BLOCK, XMAS, NYE]), '');
});

test("un mot propre d'une seule autre soirée du lieu fait toujours retirer le texte recopié", () => {
  const AUTRE = { ...lieu, name: 'Shatta Paradise', start: '2026-12-26T21:00:00.000Z' };
  assert.match(texteAutreSoiree(BLOCK, 'Le shatta et le dancehall avec Paradise toute la nuit.', [BLOCK, XMAS, NYE, AUTRE]), /Shatta Paradise/);
});
