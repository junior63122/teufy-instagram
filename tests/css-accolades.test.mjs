// 09/12/2026 (panel tour 29, P0) : trois accolades en trop dans site/style.css (fusion du lot pages du tour 28) faisaient
// ignorer au navigateur les règles suivantes (.decor-hero : premier écran de l'accueil vide, CLS 0,99). Chaque feuille de style
// doit rester équilibrée : jamais une accolade fermante sans ouvrante, et autant d'ouvrantes que de fermantes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const equilibre = (css) => {
  const s = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (m) => ' '.repeat(m.length));
  let d = 0, l = 1; const neg = [];
  for (const c of s) { if (c === '\n') l++; else if (c === '{') d++; else if (c === '}') { d--; if (d < 0) { neg.push(l); d = 0; } } }
  return { neg, fin: d };
};

for (const f of ['site/style.css']) {
  test(`${f} : accolades équilibrées`, () => {
    const r = equilibre(readFileSync(f, 'utf8'));
    assert.deepEqual(r.neg, [], `accolade fermante en trop aux lignes ${r.neg.join(', ')}`);
    assert.equal(r.fin, 0, `${r.fin} accolade(s) non fermée(s)`);
  });
}
test('site/css-critique.json : chaque CSS critique équilibrée', { skip: !existsSync('site/css-critique.json') }, () => {
  const j = JSON.parse(readFileSync('site/css-critique.json', 'utf8'));
  for (const [k, v] of Object.entries(j)) { if (typeof v !== 'string') continue; const r = equilibre(v); assert.deepEqual(r.neg, [], `${k} : accolade en trop`); assert.equal(r.fin, 0, `${k} : non fermée`); }
});
test('le décor du haut des pages reste une règle de premier niveau', () => {
  const css = readFileSync('site/style.css', 'utf8');
  assert.match(css, /\n\.decor-hero\{position:absolute;inset:0/);
});
