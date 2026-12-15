// 15/12/2026 : comité impossible à réunir (Gemini sans crédit, Groq saturé), donc rien publié. Le comité avant publication
// passe sur Claude Haiku en secours ; les autres tâches de l'équipe restent sur les IA gratuites seulement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { configSecoursComite } from '../src/equipe-robot.mjs';
import { fournisseurs } from '../src/llm.mjs';

test('secours du comité : Claude Haiku seul, sans Groq', () => {
  const c = configSecoursComite({ llm: { payant_autorise: true, secours_payant: false, modele_claude: 'claude-opus-5-5' } });
  assert.equal(c.llm.modele_claude, 'claude-haiku-5-5');
  assert.equal(c.llm.groq, false);
  const avant = { ...process.env };
  process.env.ANTHROPIC_API_KEY = 'x'; process.env.GROQ_API_KEY = 'x'; delete process.env.GEMINI_API_KEY;
  try {
    assert.deepEqual(fournisseurs(c, { gratuit: true }), ['anthropic']);
    // Les autres tâches gratuites de l'équipe ne prennent jamais Claude (secours_payant: false du 11/11).
    assert.ok(!fournisseurs({ llm: { payant_autorise: true, secours_payant: false } }, { gratuit: true }).includes('anthropic'));
  } finally { for (const k of ['ANTHROPIC_API_KEY', 'GROQ_API_KEY', 'GEMINI_API_KEY']) { if (k in avant) process.env[k] = avant[k]; else delete process.env[k]; } }
});

test('secours du comité désactivable et jamais sans payant autorisé', () => {
  assert.equal(configSecoursComite({ llm: { payant_autorise: true, secours_comite: false } }), null);
  assert.equal(configSecoursComite({ llm: { payant_autorise: false } }), null);
});
