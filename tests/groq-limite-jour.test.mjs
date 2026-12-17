// 17/12/2026 : limite du jour Groq (« tokens per day ») : le modèle est mis de côté pour le passage, sans attente inutile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Groq : 429 « per day » = modèle mis de côté, pas de nouvel essai', () => {
  const s = readFileSync(new URL('../src/llm.mjs', import.meta.url), 'utf8');
  assert.match(s, /const parJour = res\.status === 429 && \/per day\/i\.test\(txt\)/);
  assert.match(s, /res\.status === 429 && !parJour && essai < 2/);
  assert.match(s, /filter\(\(m\) => !GROQ_EPUISES\.has\(m\)\)\.slice\(0, 3\)/);
  assert.match(s, /modeles\.filter\(\(m\) => !GROQ_EPUISES\.has\(m\)\)/);
  // le type de limite reste visible dans le journal
  assert.match(s, /err\.message\.match\(\/ \\\[on \[\^\\\]\]\+\\\]\/\)/);
});
