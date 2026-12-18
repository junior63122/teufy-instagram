import test from 'node:test';
import assert from 'node:assert/strict';
import { appliquerRelecture, soireesContredites, cleSoiree } from '../src/relecture.mjs';

test('relecture : source lisible sans la date ni l\'heure = soirée retirée ; date absente mais heure lue = gardée', () => {
  const jimmyz = { name: "Jimmy'z – Friday Night DJ Set", start: '2026-12-18T21:00:00.000Z', url: 'https://www.montecarlosbm.com/en/nightlife/jimmyz-monte-carlo' };
  const bandol = { name: 'Soirées DJ du Village de Noël', start: '2026-12-19T17:00:00.000Z', url: 'https://www.bandoltourisme.fr/agenda/soirees-dj/' };
  const relecture = { soirees: {
    [cleSoiree(jimmyz.url, jimmyz.start)]: { relu_le: '2026-12-14', statut: 'non_confirmee', verdicts: { date: 'absent_de_la_source', heure: 'absent_de_la_source', lieu: 'confirme' } },
    [cleSoiree(bandol.url, bandol.start)]: { relu_le: '2026-12-14', statut: 'non_confirmee', verdicts: { date: 'absent_de_la_source', heure: 'confirme', lieu: 'confirme' } },
  } };
  const { soirees, retirees } = appliquerRelecture([jimmyz, bandol], relecture);
  assert.deepEqual(soirees.map((e) => e.name), [bandol.name]);
  assert.match(retirees[0].raison, /ni la date ni l'heure/);
  assert.deepEqual(soireesContredites([jimmyz, bandol], relecture).map((e) => e.name), [jimmyz.name]);
});
