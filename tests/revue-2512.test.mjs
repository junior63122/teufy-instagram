import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vueRelecture, SENS_RELECTURE } from '../src/equipe.mjs';

test('25/12 : une soirée « source_illisible » ou pas encore relue porte dans le dossier du comité le sens du statut (pas un motif de refus)', () => {
  const s = { name: 'Rewind - Old School Night', start: '2026-12-27T18:00:00.000Z', url: 'https://shotgun.live/events/rewind-old-school-night' };
  const rel = { soirees: { 'https://shotgun.live/events/rewind-old-school-night#2026-12-27': { nom: s.name, jour: '2026-12-27', url: s.url, statut: 'source_illisible', verdicts: { date: 'source_illisible' }, relu_le: '2026-12-24T12:00:00Z' } } };
  const v = vueRelecture(s, rel);
  if (v.statut === 'source_illisible') assert.equal(v.sens, SENS_RELECTURE.source_illisible);
  else assert.equal(v.sens, SENS_RELECTURE[v.statut]);
  const vide = vueRelecture(s, { soirees: {} });
  assert.equal(vide.statut, 'pas_encore_relue');
  assert.match(vide.sens, /pas un motif de refus/);
  for (const t of Object.values(SENS_RELECTURE)) assert.match(t, /pas un motif de refus/);
});
