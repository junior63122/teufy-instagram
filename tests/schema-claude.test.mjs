// 30/11/2026 : l'API Claude refusait chaque schéma du scénariste (« minItems » > 1 non accepté), Claude ne prenait jamais le relais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schemaClaude } from '../src/llm.mjs';

test('schéma envoyé à Claude : minItems > 1 ramené à 1, partout, sans toucher l\'original', () => {
  const s = { type: 'object', properties: { repliques: { type: 'array', minItems: 6, maxItems: 8, items: { type: 'object', properties: { mots: { type: 'array', minItems: 2, items: { type: 'string' } } } } }, tags: { type: 'array', minItems: 1, items: { type: 'string' } } } };
  const c = schemaClaude(s);
  assert.equal(c.properties.repliques.minItems, 1);
  assert.equal(c.properties.repliques.items.properties.mots.minItems, 1);
  assert.equal(c.properties.tags.minItems, 1);
  assert.equal(c.properties.repliques.maxItems, 8);
  assert.equal(s.properties.repliques.minItems, 6, 'le schéma d\'origine (utilisé pour relire la réponse) est intact');
  const tout = JSON.stringify(c);
  assert.ok(![...tout.matchAll(/"minItems":(\d+)/g)].some((m) => Number(m[1]) > 1));
});
