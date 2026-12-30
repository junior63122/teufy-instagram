// 30/12/2026 : les questions du comité restaient « pas tranchées » avec le message « Aucune IA disponible (secret gratuit
// GROQ_API_KEY ou GEMINI_API_KEY) », alors que les secrets étaient là : Groq au quota du jour (HTTP 429) et Gemini sans crédit
// (HTTP 402). Le message d'échec doit dire la vraie raison, et ne parler de secret absent que s'il n'y a vraiment aucune clé.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const CLES = ['GEMINI_API_KEY', 'GROQ_API_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'TEUFY_IA_MANUEL', 'GEMINI_EN_PAUSE'];
const { json } = await import('../src/llm.mjs');
const schema = { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] };

async function avec(vars, fetch, fn) {
  const avant = Object.fromEntries(CLES.map((k) => [k, process.env[k]]));
  const fetchAvant = globalThis.fetch;
  try {
    for (const k of CLES) delete process.env[k];
    Object.assign(process.env, vars);
    globalThis.fetch = fetch;
    return await fn();
  } finally {
    globalThis.fetch = fetchAvant;
    for (const k of CLES) { if (avant[k] == null) delete process.env[k]; else process.env[k] = avant[k]; }
  }
}

test('aucune clé IA : le message parle du secret absent', async () => {
  await avec({}, async (u) => { throw new Error(`appel réseau interdit : ${u}`); }, async () => {
    await assert.rejects(json({ config: { llm: {} }, system: 's', prompt: 'p', schema }), /secret gratuit/);
  });
});

test('clé présente mais Gemini sans crédit (402) : la raison est écrite, pas « secret absent »', async () => {
  const rep402 = () => new Response(JSON.stringify({ error: { code: 402, message: 'no credit' } }), { status: 402, headers: { 'content-type': 'application/json' } });
  await avec({ GEMINI_API_KEY: 'test' }, async () => rep402(), async () => {
    await assert.rejects(json({ config: { llm: {} }, system: 's', prompt: 'p', schema }), (err) => {
      assert.match(err.message, /Aucune IA disponible \(.*gemini/);
      assert.doesNotMatch(err.message, /secret gratuit/);
      return true;
    });
  });
});
