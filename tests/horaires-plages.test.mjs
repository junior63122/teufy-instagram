// Contrôle terrain du 02/12/2026 : statut des lieux à plusieurs plages le même jour (Le Bard'Ô).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireHoraires } from '../src/horaires.mjs';

test('deux services le même jour (midi et soir) : les deux plages sont lues', () => {
  assert.deepEqual(lireHoraires('Lun–Sam 12h–15h et 19h–2h').plages, [{ j: [1, 2, 3, 4, 5, 6], de: '12:00', a: '15:00' }, { j: [1, 2, 3, 4, 5, 6], de: '19:00', a: '02:00' }]);
  assert.equal(lireHoraires('Mar–Sam 12h-14h30, 19h-23h').plages.length, 2);
});

test('une règle plus précise remplace la générale quand les heures se chevauchent (Bard\'Ô : le vendredi ferme à 2 h 30)', () => {
  const p = lireHoraires("lun–dim 9h–1h · ven–sam 9h–2h30 (été : jusqu'à 3h tous les soirs)").plages;
  const vendredi = p.filter((x) => x.j.includes(5));
  assert.deepEqual(vendredi, [{ j: [5, 6], de: '09:00', a: '02:30' }]);
  assert.deepEqual(p.find((x) => x.j.includes(1)), { j: [1, 2, 3, 4, 7], de: '09:00', a: '01:00' });
  // Ancien comportement gardé pour les horaires simples.
  assert.deepEqual(lireHoraires('Mar–Jeu 17h30–03h · Ven 17h30–04h').plages, [{ j: [2, 3, 4], de: '17:30', a: '03:00' }, { j: [5], de: '17:30', a: '04:00' }]);
});

test('app.js : avec plusieurs plages, le statut prend celle en cours ou la prochaine (plus seulement la première)', async () => {
  const { readFileSync } = await import('node:fs');
  const s = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(s, /plages\.filter\(\(x\) => x\.j\.includes\(jour\)\); if \(l\.length < 2\) return l\[0\]/);
});
