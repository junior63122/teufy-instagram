// Contrôle qualité du 28/12/2026 (ordinateur, horloge au mardi 29/12 à 23 h 30) : journée du jour avec une seule soirée, sans affiche
// (billet compact), à côté du panneau « week-end » : la règle du billet (align-self:start, plus précise) l'emportait sur celle du
// panneau (20/12) et laissait 269 px de trou noir sous la carte. La carte et son billet prennent la hauteur de la rangée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const regle = (sel) => { const i = css.indexOf(`${sel}{`); return i < 0 ? null : css.slice(i + sel.length + 1, css.indexOf('}', i)); };

test('panneau « week-end » : la carte voisine prend la hauteur de la rangée, même un billet sans affiche', () => {
  assert.match(regle('.grille:has(> .carte-suggestion) > .carte') || '', /align-self:stretch!important/);
  const billet = regle('.grille:has(> .carte-suggestion) > .carte > .affiche.sans:has(> .vtypo)') || '';
  assert.match(billet, /height:auto!important/);
  assert.match(billet, /align-self:stretch!important/);
  // La règle du billet compact reste sans !important : celle du panneau gagne bien.
  assert.ok(!/\.grille>\.carte:not\(\.solo-large\):not\(\.vedette\):has\(>\s*\.affiche\.sans>\s*\.vtypo\)\{align-self:start!important/.test(css.replace(/\s+/g, '')));
});
