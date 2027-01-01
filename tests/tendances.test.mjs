import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, unlinkSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// 01/01/2027 : le relevé écrit par ces tests va dans un dossier temporaire, jamais dans le vrai tendances-auto.json (effacé puis
// remis à chaque passage : perdu si le test s'arrêtait entre les deux, et lu tel quel par un autre test lancé en même temps).
const AUTO = path.join(mkdtempSync(path.join(tmpdir(), 'teufy-tendances-')), 'tendances-auto.json');
process.env.TEUFY_TENDANCES_AUTO = AUTO;
const { analyserComptes, scoreHashtag, rapportTendances } = await import('../src/tendances.mjs');
const { hashtags, rng } = await import('../src/captions.mjs');
const { chooser } = await import('../src/learn.mjs');

test('veille : hashtags et formats des comptes suivis', async () => {
  const avant = existsSync(AUTO) ? readFileSync(AUTO) : null; // le vrai fichier est remis après le test
  if (existsSync(AUTO)) unlinkSync(AUTO);
  const media = (h) => Array.from({ length: 10 }, (_, i) => ({
    caption: i % 2 ? `Ce soir ça part 🔥 #nicenightlife #afrohouse #${h}` : `Programme #nice #${h}`,
    like_count: i % 2 ? 300 : 40, comments_count: i % 2 ? 30 : 2,
    media_type: i % 2 ? 'VIDEO' : 'CAROUSEL_ALBUM', media_product_type: i % 2 ? 'REELS' : 'FEED',
    timestamp: `2026-11-0${(i % 7) + 1}T18:00:00+0000`, permalink: 'https://instagram.com/p/x',
  }));
  const api = { businessDiscovery: async (h) => ({ username: h, followers_count: 5000, media: { data: media(h) } }) };
  const t = await analyserComptes({ ig: {}, api, force: true });
  assert.ok(t.hashtags['#nicenightlife'] > t.hashtags['#nice'], 'les hashtags des posts qui marchent passent devant');
  assert.ok(t.formats.reel.score > t.formats.carrousel.score);
  assert.ok(scoreHashtag('#nicenightlife') > 0.9);
  assert.match(rapportTendances(), /Accroches des meilleurs posts/);
  const h = hashtags(chooser({ arms: {}, feats: {} }, rng('x')), 'commercial').split(' ');
  assert.equal(h[0], '#TeufyParty');
  assert.ok(h.length <= 5);
  if (existsSync(AUTO)) unlinkSync(AUTO);
  if (avant) writeFileSync(AUTO, avant);
});

// 08/12/2026 : un compte illisible (« Invalid user id ») n'est plus retenté avant 14 jours (il usait le quota chaque matin).
test('veille des comptes : un compte en erreur est mis de côté 14 jours', async () => {
  const avant = existsSync(AUTO) ? readFileSync(AUTO) : null;
  const now = new Date('2026-12-08T12:00:00Z');
  writeFileSync(AUTO, JSON.stringify({ maj: '2026-12-01T00:00:00Z', comptes: { lebonbon: { erreur: 'Invalid user id', erreur_le: '2026-12-05T00:00:00Z' } }, detail: {} }));
  const lus = [];
  const api = { businessDiscovery: async (h) => { lus.push(h); throw new Error('Invalid user id'); } };
  await analyserComptes({ ig: {}, api, now, force: true });
  assert.ok(!lus.includes('lebonbon'), 'en pause depuis 3 jours');
  assert.ok(lus.length > 0, 'les autres comptes sont lus');
  const t = JSON.parse(readFileSync(AUTO, 'utf8'));
  assert.ok(t.comptes[lus[0]].erreur_le, 'date de l\'erreur gardée');
  if (avant) writeFileSync(AUTO, avant); else unlinkSync(AUTO);
});
