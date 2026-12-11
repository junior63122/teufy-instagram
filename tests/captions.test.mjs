// Textes écrits par l'IA (02/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('texte écrit par l\'IA : crochets parasites retirés, traits d\'union insécables normalisés (post de veille du 02/12/2026)', async () => {
  const { nettoyerTexteIA, nettoyerLegende } = await import('../src/captions.mjs');
  assert.equal(nettoyerTexteIA("Nouvel An à [2h] l'Antre"), "Nouvel An à l'Antre");
  assert.equal(nettoyerTexteIA('le 31 déc‑2026 avec K‑NET à Saint‑Tropez'), 'le 31 déc 2026 avec K-NET à Saint-Tropez');
  assert.doesNotMatch(nettoyerLegende('Rendez-vous le 31 déc‑2026 [2h]'), /‑|\[2h\]/);
});

test('légende : un « # » dans le nom d\'une soirée ne crée plus de hashtag (revue du 11/12/2026 : 7 hashtags pour 5 permis)', async () => {
  const { nettoyerLegende, sansHashtagsDansLeTexte } = await import('../src/captions.mjs');
  const brut = '→ Ven 4 déc · Ref Session #18 Acid Pauli @ Frigo 16 (Acid · Techno) · Frigo 16, Nice\nAfter #AfterParty au 109.\n\nEnvoie-le à ton binôme.\n\n#TeufyParty #cotedazur #nice #techno #hardtechno';
  const l = nettoyerLegende(brut);
  assert.match(l, /Ref Session n°18 Acid Pauli/);
  assert.match(l, /After AfterParty au 109/);
  assert.equal((l.match(/#[\p{L}\p{N}_]+/gu) || []).length, 5);
  assert.match(l, /\n\n#TeufyParty #cotedazur #nice #techno #hardtechno$/);
  // rien d'autre ne change : mentions, prix, liens
  assert.equal(sansHashtagsDansLeTexte('@frigo.16 · 12,49 € · teufyparty.com'), '@frigo.16 · 12,49 € · teufyparty.com');
});
