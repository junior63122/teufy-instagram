// Forme de la société (directeur, 30/11/2026 : « Teufy est une société privée monégasque ») : mentions légales, CGV,
// confidentialité, signature des e-mails et pied de page de chaque page, dans les 6 langues.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('Teufy est présentée partout comme une société privée monégasque', () => {
  assert.equal(JSON.parse(lire('config.json')).site.forme, 'société privée monégasque');
  const site = lire('src/site.mjs');
  const m = site.match(/const FORME_PIED = (\{[^\n]*\});/);
  assert.ok(m, 'FORME_PIED absent');
  const forme = Function(`return ${m[1]}`)();
  assert.deepEqual(Object.keys(forme).sort(), ['ar', 'en', 'es', 'fr', 'it', 'zh']);
  assert.equal(forme.fr, 'Teufy, société privée monégasque');
  assert.match(site, /<footer>[\s\S]*FORME_PIED\[lang\][\s\S]*<\/footer>/, 'pied de page sans la forme de la société');
  assert.match(lire('src/prospection.mjs'), /Teufy, société privée monégasque\./);
  for (const f of ['src/site.mjs', 'src/site-contenus.mjs', 'src/site-legal.mjs', 'src/prospection.mjs', 'config.json']) assert.doesNotMatch(lire(f), /société de droit monégasque/, f);
});
