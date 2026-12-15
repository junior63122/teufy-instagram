// 23/11/2026 (directeur : « la dernière publication date d'il y a deux jours, c'est absolument pas normal ») :
// chaque jour de la semaine a au moins une publication prévue dans le fil (post ou reel).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// 08/12/2026 : la règle « jamais un jour sans post » (23/11) est levée par le directeur (« à toi de voir ce qui est le mieux ») :
// les jours sans format fort n'ont que des stories ; l'interrupteur est explicite dans config.json.
test('planning : jours sans post seulement si le réglage chaque_jour est explicitement coupé', () => {
  const c = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  const vides = [1, 2, 3, 4, 5, 6, 7].filter((j) => !c.calendrier.some((x) => x.jour === j) && !(c.calendrier_reels || []).some((x) => x.jour === j));
  // 15/12/2026 (directeur : « réactive les publications ») : un post chaque jour ; les jours sans format prévu reçoivent un post libre.
  assert.notEqual(c.reglages.chaque_jour, false, `jours ${vides} sans post : le réglage chaque_jour doit rester actif`);
  assert.ok(vides.length <= 4, 'au moins 3 jours avec un post fort'); // 08/12/2026 : guide du dimanche retiré
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /config\.reglages\?\.chaque_jour !== false\) base\.push\(\{ type: 'libre' \}\)/);
});
