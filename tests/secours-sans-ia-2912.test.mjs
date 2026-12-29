// 29/12/2026 : aucun post depuis le 26/12. Le 28/12, Groq était épuisé et Gemini sans crédit (HTTP 402) : le contrôle des affiches du
// carrousel (studio/scripts/affiches.mjs) écrivait « Affiche … : ok () » pour chaque soirée, une erreur de Gemini lue comme un
// verdict « correspond ». Ces tests, sans aucune clé IA, vérifient que :
//  1. une affiche déjà lue et jugée conforme par la reconstruction du site est reprise sans nouvel appel d'IA ;
//  2. sans Groq ni Gemini, la vérification passe au contrôle gratuit (OCR), sans réseau ;
//  3. une erreur de Gemini (402, 429) n'est jamais un « ok » muet : contrôle gratuit, raison écrite ;
//  4. le robot transmet au studio les affiches déjà lues (afficheDejaLue) ;
//  5. le titre « cette semaine » n'est jamais gardé pour des soirées du 31/12 au 2/01 (règle de cohérence).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const CLES = ['GEMINI_API_KEY', 'GROQ_API_KEY', 'ANTHROPIC_API_KEY', 'TEUFY_IA_MANUEL', 'GEMINI_EN_PAUSE'];
async function sansIA(env, fn) {
  const avant = Object.fromEntries(CLES.map((k) => [k, process.env[k]]));
  const fetchAvant = globalThis.fetch;
  const appels = [];
  try {
    for (const k of CLES) delete process.env[k];
    Object.assign(process.env, env.vars || {});
    globalThis.fetch = async (url, o) => { appels.push(String(url)); if (env.fetch) return env.fetch(String(url), o); throw new Error(`appel réseau interdit dans ce test : ${url}`); };
    return { r: await fn(), appels };
  } finally {
    globalThis.fetch = fetchAvant;
    for (const k of CLES) { if (avant[k] == null) delete process.env[k]; else process.env[k] = avant[k]; }
  }
}
const { verifierAffiche } = await import('../studio/scripts/affiches.mjs');
const IMAGE = 'decors/vraies/fetes-1.jpg'; // image du studio (studio/public), seulement lue pour le format

test('29/12 : affiche déjà lue et conforme (site) : verdict repris, aucun appel d\'IA', async () => {
  const { r, appels } = await sansIA({ vars: { GROQ_API_KEY: 'gsk_test', GEMINI_API_KEY: 'test' } }, () => verifierAffiche({ nom: 'Jetlag Gang', jour: 'Ven. 13 nov.', lieu: 'Frigo 16', image: IMAGE, affiche_lue: true }));
  assert.equal(r.ok, true);
  assert.match(r.raison, /déjà lue/);
  assert.equal(appels.length, 0, 'aucun appel Groq ni Gemini pour une affiche déjà lue');
});

test('29/12 : sans aucune clé IA, contrôle gratuit (OCR), sans réseau', async () => {
  const { r, appels } = await sansIA({ vars: { TEUFY_IA_MANUEL: '1' } }, () => verifierAffiche({ nom: 'Soirée', jour: 'Jeu. 31 déc.', lieu: 'Nice', image: IMAGE }));
  assert.equal(appels.length, 0);
  assert.equal(typeof r.ok, 'boolean');
  assert.ok(r.raison && !/Gemini|Groq/.test(r.raison), `raison du contrôle gratuit : ${r.raison}`);
});

test('29/12 : Groq épuisé (429) et Gemini sans crédit (402) : jamais « ok () », contrôle gratuit avec la raison', async () => {
  const rep = (status, corps) => ({ ok: status < 400, status, json: async () => corps });
  const { r, appels } = await sansIA({
    vars: { GROQ_API_KEY: 'gsk_test', GEMINI_API_KEY: 'test', GEMINI_EN_PAUSE: '0' },
    fetch: (url) => (url.includes('groq.com') ? rep(429, { error: { message: 'Rate limit reached' } })
      : /models\?/.test(url) ? rep(200, { models: [{ name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] }] })
        : rep(402, { error: { code: 402, message: 'Payment required' } })),
  }, () => verifierAffiche({ nom: 'NYE Party', jour: 'Jeu. 31 déc.', lieu: 'Nice', image: IMAGE }));
  assert.ok(appels.some((u) => u.includes('generativelanguage')), 'Gemini essayé');
  assert.ok(appels.some((u) => u.includes('groq.com')), 'puis Groq (gratuit) en repli');
  assert.ok(r.raison && r.raison.trim(), 'une raison est toujours écrite');
  assert.match(r.secours || '', /Gemini HTTP 402/);
});

test('29/12 : Gemini en pause : aucun appel Gemini, contrôle gratuit', async () => {
  const { appels } = await sansIA({ vars: { GEMINI_API_KEY: 'test', GEMINI_EN_PAUSE: '1' } }, () => verifierAffiche({ nom: 'NYE Party', jour: 'Jeu. 31 déc.', lieu: 'Nice', image: IMAGE }));
  assert.equal(appels.filter((u) => u.includes('generativelanguage')).length, 0);
});

test('29/12 : afficheDejaLue : lecture conforme oui ; lecture vide, autre soirée ou jamais lue non', async () => {
  const { afficheDejaLue } = await import('../src/site.mjs');
  const e = { name: 'Jetlag Gang (+ Opening Act)', start: '2026-11-13T22:30:00Z', venue: 'Frigo 16', image: 'https://exemple.test/jetlag.jpg' };
  const k = `v2|${h(`${e.image}|${e.name}`)}`;
  assert.equal(afficheDejaLue(e, { [k]: { ok: true, lu: { titre: 'JETLAG GANG', dates: ['2026-11-13'], artistes: [] } } }), true);
  assert.equal(afficheDejaLue(e, { [k]: { ok: false, vide: true, lu: { titre: '', dates: [], artistes: [] } } }), false);
  assert.equal(afficheDejaLue(e, { [k]: { ok: false, lu: { titre: 'CARIBBEAN MOOD', dates: ['2026-11-12'], artistes: [] } } }), false);
  assert.equal(afficheDejaLue(e, {}), false, 'gardée par la seule règle de la source : pas « déjà lue »');
  assert.equal(afficheDejaLue({ ...e, manuel: true }, {}), true, 'affiche fournie par l\'équipe');
});

test('29/12 : le robot transmet au studio les affiches déjà lues', () => {
  const src = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(src, /afficheDejaLue\(e\)/);
  assert.match(src, /affiche_lue: true/);
});

test('29/12 : « cette semaine » refusé pour des soirées du 31/12 au 2/01 (vu du mardi 29/12)', async () => {
  const { periodeTitre } = await import('../src/coherence.mjs');
  const { periodeDe } = await import('../src/periode.mjs');
  const now = new Date('2026-12-29T09:00:00Z');
  const soirees = [{ start: '2026-12-31T22:00:00Z' }, { start: '2027-01-02T22:00:00Z' }];
  assert.ok(periodeTitre('Où sortir cette semaine', soirees, now));
  assert.equal(periodeDe(soirees.map((s) => s.start), now).label, 'du 31 décembre au 2 janvier');
  assert.equal(periodeTitre('Où sortir du 31 décembre au 2 janvier', soirees, now), '');
});
