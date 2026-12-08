// Panel tour 6 (08/12/2026) : le bouton contour des pages /presse/ et /contact/ était invisible (texte nuit sur fond nuit).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('bouton contour dans un article : texte crème, déclaré après la règle .article a.bouton', () => {
  const css = readFileSync('site/style.css', 'utf8');
  const general = css.indexOf('.article a.bouton{');
  const contour = css.search(/\.article a\.bouton\.contour[^{]*\{color:var\(--creme\)\}/);
  assert.ok(general >= 0 && contour > general);
});
