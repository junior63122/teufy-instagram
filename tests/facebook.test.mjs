// Relais Facebook (fondateur, 25/12/2026) : tests sans réseau, fetch simulé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fbConfig, relayerFacebook, reprendreFacebook, bilanFacebook, legendeFacebook, publierFacebook, PAGES_INTERDITES } from '../src/facebook.mjs';

const PAGE = '100254999368619';
const env = { IG_ACCESS_TOKEN: 'jeton-test' };
const cfgOk = () => fbConfig({ facebook: { actif: true, page_id: PAGE } }, env);

// Faux Graph API : enregistre les appels ; `pannes` = nombre d'envois en échec avant succès ; `perdue` = l'envoi réussit mais la réponse se perd.
function fauxMeta({ scopes = ['pages_manage_posts', 'pages_read_engagement', 'pages_show_list'], pannes = 0, perdue = false, enfants = 3 } = {}) {
  const appels = [], posts = [];
  let n = 0;
  const rep = (status, json) => ({ ok: status < 400, status, json: async () => json });
  const fetch = async (url, opt = {}) => {
    const u = new URL(url), chemin = u.pathname.replace(/^\/v[\d.]+\//, ''), m = opt.method || 'GET';
    const params = m === 'GET' ? Object.fromEntries(u.searchParams) : Object.fromEntries(opt.body);
    appels.push({ m, chemin, params });
    if (chemin === 'debug_token') return rep(200, { data: { is_valid: true, scopes } });
    if (m === 'GET' && chemin === PAGE) return rep(200, { id: PAGE, name: 'teufy_official', access_token: 'jeton-page' });
    if (m === 'POST' && /\/(photos|feed|videos)$/.test(chemin)) {
      if (/\/photos$/.test(chemin) && params.published === 'false') return rep(200, { id: `ph${++n}` });
      if (!scopes.includes('pages_manage_posts')) return rep(403, { error: { message: '(#200) requires pages_manage_posts', code: 200 } });
      if (pannes > 0) { pannes--; return rep(500, { error: { message: 'Service temporairement indisponible', code: 2 } }); }
      const id = `${PAGE}_${++n}`;
      posts.push({ id, message: params.message ?? params.description, created_time: new Date().toISOString(), permalink_url: `https://www.facebook.com/${id}` });
      if (perdue) { perdue = false; return rep(500, { error: { message: 'Timeout', code: 2 } }); }
      return rep(200, /videos$/.test(chemin) ? { id: `v${n}` } : /photos$/.test(chemin) ? { id: `ph${n}`, post_id: id } : { id });
    }
    if (m === 'GET' && chemin === `${PAGE}/published_posts`) return rep(200, { data: posts });
    if (m === 'GET' && chemin === `${PAGE}/videos`) return rep(200, { data: [] });
    if (m === 'GET') {
      const p = posts.find((x) => x.id === chemin);
      if (p) return rep(200, { ...p, is_published: true, attachments: { data: [{ type: 'album', subattachments: { data: Array.from({ length: enfants }, () => ({ type: 'photo' })) } }] } });
    }
    return rep(404, { error: { message: 'inconnu', code: 100 } });
  };
  return { fetch, appels, posts, envois: () => appels.filter((a) => a.m === 'POST' && /\/feed$|\/videos$/.test(a.chemin) || (a.m === 'POST' && /\/photos$/.test(a.chemin) && a.params.published === 'true')).length };
}

const carrousel = { ig_media: '179', type: 'carrousel', urls: ['https://teufyparty.com/media/x/1.png', 'https://teufyparty.com/media/x/2.png', 'https://teufyparty.com/media/x/3.png'], legende: 'Ce week-end à Nice 🔥 trois soirées techno\n\nEnvoie ça à ton groupe' };

test('succès : carrousel en photos multiples, même légende sans emoji, ID gardé, relu conforme', async () => {
  const meta = fauxMeta(), etat = { posts: {} };
  const e = await relayerFacebook('jeudi|2026-12-25', carrousel, etat, cfgOk(), { fetch: meta.fetch });
  assert.equal(e.etat, 'publie');
  assert.equal(e.verifie, true);
  assert.match(e.fb_id, /^100254999368619_/);
  const feed = meta.appels.find((a) => a.chemin === `${PAGE}/feed`);
  assert.equal(feed.params.message, 'Ce week-end à Nice trois soirées techno\n\nEnvoie ça à ton groupe');
  assert.equal(Object.keys(feed.params).filter((k) => k.startsWith('attached_media')).length, 3);
  assert.equal(feed.params.access_token, 'jeton-page'); // jeton de la page, pas celui de l'utilisateur système
  assert.equal(etat.posts['jeudi|2026-12-25'].fb_id, e.fb_id);
});

test('image seule : /photos publié ; reel : /videos avec file_url', async () => {
  const meta = fauxMeta(), cfg = cfgOk();
  await relayerFacebook('a|1', { type: 'image', urls: ['https://x/1.png'], legende: 'Une image' }, { posts: {} }, cfg, { fetch: meta.fetch });
  assert.ok(meta.appels.some((a) => a.m === 'POST' && a.chemin === `${PAGE}/photos` && a.params.published === 'true' && a.params.url === 'https://x/1.png'));
  const r = await publierFacebook({ type: 'reel', urls: ['https://x/v.mp4'], legende: 'Un reel 🎉' }, cfg, { fetch: meta.fetch });
  const v = meta.appels.find((a) => a.chemin === `${PAGE}/videos`);
  assert.equal(v.params.file_url, 'https://x/v.mp4');
  assert.equal(v.params.description, 'Un reel');
  assert.equal(r.video, true);
});

test('échec Facebook : ne lève jamais (Instagram n est pas touché), noté à reprendre', async () => {
  const meta = fauxMeta({ pannes: 5 }), etat = { posts: {} };
  const e = await relayerFacebook('jeudi|2026-12-25', carrousel, etat, cfgOk(), { fetch: meta.fetch });
  assert.equal(e.etat, 'a_reprendre');
  assert.equal(e.fb_id, undefined);
  assert.match(e.derniere_erreur, /indisponible/);
  assert.equal(bilanFacebook('jeudi|2026-12-25', e).probleme, true);
  // Réseau complètement coupé : toujours aucune exception.
  const coupe = async () => { throw new Error('réseau coupé'); };
  const e2 = await relayerFacebook('b|1', carrousel, { posts: {} }, cfgOk(), { fetch: coupe });
  assert.ok(['a_reprendre', 'permission_manquante'].includes(e2.etat));
});

test('le relais Facebook passe après Instagram dans le robot (rien avant la publication Instagram)', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const pub = run.indexOf('res = dejaEnLigne ? { id: dejaEnLigne.id } : await publier()');
  const relais = run.indexOf('FB.relayerFacebook(cle, pub, etat, cfg)');
  const stories = run.indexOf("débat publié en story");
  assert.ok(pub > 0 && relais > stories && stories > pub, 'relais Facebook après la publication et les stories Instagram');
  assert.match(run.slice(relais - 1500, relais + 900), /catch \(err\) \{ console\.error\(`::warning::\[\$\{id\}\] relais Facebook impossible/);
});

test('reprise sans doublon : réponse perdue puis passage suivant, un seul post sur la page', async () => {
  const meta = fauxMeta({ perdue: true }), etat = { posts: {} }, cfg = cfgOk();
  const e1 = await relayerFacebook('jeudi|2026-12-25', carrousel, etat, cfg, { fetch: meta.fetch });
  // la réponse de l'envoi s'est perdue, mais la relecture de la page le retrouve : pas de deuxième envoi
  assert.ok(e1.fb_id, 'post retrouvé sur la page');
  await reprendreFacebook(etat, cfg, { fetch: meta.fetch });
  await reprendreFacebook(etat, cfg, { fetch: meta.fetch });
  assert.equal(meta.posts.length, 1);
  assert.equal(meta.envois(), 1);
});

test('reprise après panne : republié une seule fois au passage suivant, puis plus rien', async () => {
  const meta = fauxMeta({ pannes: 1 }), etat = { posts: {} }, cfg = cfgOk();
  await relayerFacebook('jeudi|2026-12-25', carrousel, etat, cfg, { fetch: meta.fetch });
  assert.equal(etat.posts['jeudi|2026-12-25'].etat, 'a_reprendre');
  const r = await reprendreFacebook(etat, cfg, { fetch: meta.fetch });
  assert.equal(r[0].e.etat, 'publie');
  await reprendreFacebook(etat, cfg, { fetch: meta.fetch });
  assert.equal(meta.posts.length, 1);
  // Au-delà de 36 h, plus de reprise.
  const vieux = { posts: { 'x|1': { type: 'image', urls: ['u'], legende: 'l', cree_le: '2026-12-01T10:00:00Z', tentatives: 1, etat: 'a_reprendre' } } };
  assert.equal((await reprendreFacebook(vieux, cfg, { fetch: meta.fetch, now: new Date('2026-12-25T10:00:00Z') })).length, 0);
});

test('page en double refusée, même si la config la donne', async () => {
  assert.ok(PAGES_INTERDITES.includes('100081867996808'));
  const cfg = fbConfig({ facebook: { actif: true, page_id: '100081867996808' } }, env);
  assert.equal(cfg.actif, false);
  assert.match(cfg.raison, /double/);
  const meta = fauxMeta();
  const e = await relayerFacebook('a|1', carrousel, { posts: {} }, cfg, { fetch: meta.fetch });
  assert.equal(e.etat, 'desactive');
  assert.equal(meta.appels.length, 0, 'aucun appel vers Meta');
  await assert.rejects(publierFacebook(carrousel, { ...cfg, page_id: '100081867996808', page_token: 't' }, { fetch: meta.fetch }), /refusée/);
});

test('permission pages_manage_posts absente : mise de côté propre, aucun envoi, ligne claire', async () => {
  const meta = fauxMeta({ scopes: ['pages_show_list', 'pages_read_engagement', 'instagram_content_publish'] });
  const e = await relayerFacebook('a|1', carrousel, { posts: {} }, cfgOk(), { fetch: meta.fetch });
  assert.equal(e.etat, 'permission_manquante');
  assert.match(e.derniere_erreur, /pages_manage_posts/);
  assert.equal(meta.appels.filter((a) => a.m === 'POST').length, 0);
  const b = bilanFacebook('a|1', e);
  assert.equal(b.probleme, false);
  assert.match(b.texte, /pages_manage_posts/);
});

test('config du dépôt : page officielle, relais actif ; légende sans emoji', () => {
  const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  assert.equal(config.facebook.page_id, PAGE);
  assert.equal(fbConfig({ facebook: { ...config.facebook, actif: false } }, env).actif, false);
  assert.equal(legendeFacebook('Ce soir 🎶🇫🇷 à Cannes ❤️'), 'Ce soir à Cannes');
});
