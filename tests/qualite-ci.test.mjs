// 09/12/2026 : le contrôle qualité du site échouait à chaque envoi (« image floue 480px affichée à 239 % ») :
// une image en paysage recadrée dans le cadre 4:5 d'une carte doit annoncer sa taille réellement affichée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taillesCarte } from '../src/site.mjs';

const px = (t) => Number(t.match(/\(min-width:980px\) (\d+)px/)[1]);

test('affiche en hauteur : taille de carte normale', () => {
  assert.equal(taillesCarte({ affiche: 'a.jpg', dims: [1080, 1350] }), '(min-width:980px) 360px, (min-width:640px) 46vw, 92vw');
});
test('image 16:9 recadrée dans la carte 4:5 : le navigateur doit prendre au moins 858 px (cadre de 483 px de haut)', () => {
  const t = taillesCarte({ affiche: 'a.jpg', dims: [1080, 608] });
  assert.ok(px(t) >= 858, t);
  assert.ok(Number(t.match(/, (\d+)vw$/)[1]) > 92, t);
});
test('agrandissement plafonné (bannière très large)', () => {
  assert.ok(px(taillesCarte({ affiche: 'a.jpg', dims: [3000, 600] })) <= 900);
});
