// Textes écrits par l'IA (02/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('texte écrit par l\'IA : crochets parasites retirés, traits d\'union insécables normalisés (post de veille du 02/12/2026)', async () => {
  const { nettoyerTexteIA, nettoyerLegende } = await import('../src/captions.mjs');
  assert.equal(nettoyerTexteIA("Nouvel An à [2h] l'Antre"), "Nouvel An à l'Antre");
  assert.equal(nettoyerTexteIA('le 31 déc‑2026 avec K‑NET à Saint‑Tropez'), 'le 31 déc 2026 avec K-NET à Saint-Tropez');
  assert.doesNotMatch(nettoyerLegende('Rendez-vous le 31 déc‑2026 [2h]'), /‑|\[2h\]/);
});
