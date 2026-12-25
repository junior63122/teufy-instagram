// Relais Facebook (fondateur, 25/12/2026 : « à partir de maintenant il faudra publier sur ces profils Facebook des
// publications et tout »). Chaque post publié sur Instagram (après validation du comité, règles inchangées) part aussi sur
// la page Facebook teufy_official (ID 100254999368619), avec la même image, le carrousel en photos multiples ou la vidéo
// du reel, et la même légende, sans emoji.
// Règles :
// - une panne Facebook n'empêche ni ne retarde jamais Instagram : le relais passe APRÈS la publication, la relecture et les
//   stories Instagram, et ne lève jamais d'erreur ;
// - l'échec est noté dans contenus/facebook.json et repris au passage suivant (auto-contrôle), sans doublon : l'ID du post
//   Facebook est gardé, et avant toute nouvelle tentative on relit la page pour voir si l'envoi précédent est en fait parti ;
// - la page en double vide (100081867996808) est refusée, quoi que dise la configuration.
// Jeton : celui de l'utilisateur système « teufy-bot » (secret IG_ACCESS_TOKEN, ou FACEBOOK_PAGE_TOKEN s'il est fourni) ;
// le jeton de la page s'obtient par GET /{page-id}?fields=access_token. Il faut pages_manage_posts (publier) et
// pages_read_engagement (relire). Sans pages_manage_posts, le relais se met de côté proprement (« permission_manquante »).
import { existsSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { VERSION } from './instagram.mjs';

export const PAGE_OFFICIELLE = '100254999368619';
export const PAGES_INTERDITES = ['100081867996808']; // page en double, vide : ne jamais l'utiliser (fondateur, 25/12/2026)
export const PERMISSIONS = ['pages_manage_posts', 'pages_read_engagement'];
const HOST = 'graph.facebook.com';
const MAX_TENTATIVES = 8;
const REPRISE_MAX_H = 36; // au-delà, un post de soirée n'a plus de sens sur Facebook : on ne le reprend plus

const EMOJI = /(\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{20E3}\u{200D}])/gu;
export function legendeFacebook(texte) {
  return String(texte || '').replace(EMOJI, '').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}
const debut = (x) => String(x || '').replace(/\s+/g, ' ').trim().slice(0, 80);

/** Configuration du relais : { actif, page_id, token, raison? }. actif = false si désactivé, page interdite ou pas de jeton. */
export function fbConfig(config = {}, env = process.env) {
  const c = config.facebook || {};
  const page_id = String(c.page_id || '').trim();
  const token = String(env.FACEBOOK_PAGE_TOKEN || env.IG_ACCESS_TOKEN || '').trim();
  if (c.actif !== true) return { actif: false, page_id, token: '', raison: 'désactivé (config facebook.actif)' };
  if (!page_id) return { actif: false, page_id, token: '', raison: 'pas de page (config facebook.page_id)' };
  if (PAGES_INTERDITES.includes(page_id)) return { actif: false, page_id, token: '', raison: `page ${page_id} refusée : c'est la page en double vide, pas teufy_official` };
  if (!token) return { actif: false, page_id, token: '', raison: 'pas de jeton Meta (IG_ACCESS_TOKEN)' };
  return { actif: true, page_id, token };
}

async function appel(method, chemin, params, token, f) {
  const url = new URL(`https://${HOST}/${process.env.FB_API_VERSION || VERSION}/${chemin}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  let res;
  if (method === 'GET') { for (const [k, v] of body) url.searchParams.set(k, v); res = await f(url, { signal: AbortSignal.timeout(60000) }); }
  else res = await f(url, { method, body, signal: AbortSignal.timeout(120000) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const e = json.error || {};
    const err = new Error(`Facebook ${chemin.replace(/\?.*/, '')} : ${e.message || res.status} (code ${e.code ?? '?'}, sous-code ${e.error_subcode ?? '-'})`);
    err.code = e.code;
    err.permission = /pages_manage_posts|pages_read_engagement|permission/i.test(e.message || '') || [10, 200, 210].includes(e.code);
    throw err;
  }
  return json;
}

/** Jeton de la page (mis en cache dans cfg). { ok, raison?, permission_manquante? }. Ne lève jamais. */
export async function preparerPage(cfg, { fetch: f = globalThis.fetch } = {}) {
  if (cfg.page_token) return { ok: true };
  if (!cfg.actif) return { ok: false, raison: cfg.raison };
  try {
    const d = (await appel('GET', 'debug_token', { input_token: cfg.token }, cfg.token, f)).data || {};
    const manque = Array.isArray(d.scopes) && d.scopes.length ? PERMISSIONS.filter((p) => !d.scopes.includes(p)) : [];
    if (manque.length) return { ok: false, permission_manquante: manque, raison: `permission(s) manquante(s) sur le jeton : ${manque.join(', ')}` };
  } catch { /* debug_token illisible : on tente quand même */ }
  try {
    const p = await appel('GET', cfg.page_id, { fields: 'id,name,access_token' }, cfg.token, f);
    if (String(p.id) !== cfg.page_id || PAGES_INTERDITES.includes(String(p.id))) return { ok: false, raison: `page renvoyée ${p.id} au lieu de ${cfg.page_id}` };
    if (!p.access_token) return { ok: false, permission_manquante: ['pages_manage_posts'], raison: `pas de jeton pour la page ${cfg.page_id} : page non assignée à l'utilisateur système, ou permission manquante` };
    cfg.page_token = p.access_token;
    cfg.page_nom = p.name;
    return { ok: true };
  } catch (err) { return { ok: false, permission_manquante: err.permission ? ['pages_manage_posts'] : undefined, raison: err.message.slice(0, 200) }; }
}

/** Envoi. pub = { type: 'image'|'carrousel'|'reel', urls: [...], legende }. Renvoie { id, post_id }. Lève en cas d'échec. */
export async function publierFacebook(pub, cfg, { fetch: f = globalThis.fetch } = {}) {
  const t = cfg.page_token, page = cfg.page_id, message = legendeFacebook(pub.legende);
  if (PAGES_INTERDITES.includes(page)) throw new Error(`page ${page} refusée`);
  if (pub.type === 'reel') {
    const r = await appel('POST', `${page}/videos`, { file_url: pub.urls[0], description: message, published: 'true' }, t, f);
    return { id: String(r.id), post_id: r.post_id ? String(r.post_id) : null, video: true };
  }
  if (pub.type === 'image' || pub.urls.length === 1) {
    const r = await appel('POST', `${page}/photos`, { url: pub.urls[0], message, published: 'true' }, t, f);
    return { id: String(r.post_id || r.id), photo: String(r.id) };
  }
  const ids = [];
  for (const u of pub.urls.slice(0, 10)) ids.push(String((await appel('POST', `${page}/photos`, { url: u, published: 'false' }, t, f)).id));
  const params = { message, published: 'true' };
  ids.forEach((id, i) => { params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id }); });
  const r = await appel('POST', `${page}/feed`, params, t, f);
  return { id: String(r.id), photos: ids };
}

/** Le post est-il déjà sur la page (envoi précédent dont la réponse s'est perdue) ? Même début de légende, publié depuis `depuis`. */
export async function dejaSurFacebook(pub, depuis, cfg, { fetch: f = globalThis.fetch } = {}) {
  const attendu = debut(legendeFacebook(pub.legende));
  if (!attendu) return null;
  const recents = [];
  try { recents.push(...((await appel('GET', `${cfg.page_id}/published_posts`, { fields: 'id,message,created_time,permalink_url', limit: '15' }, cfg.page_token, f)).data || [])); } catch { /* illisible */ }
  if (pub.type === 'reel') {
    try { recents.push(...((await appel('GET', `${cfg.page_id}/videos`, { fields: 'id,description,created_time,permalink_url', limit: '10' }, cfg.page_token, f)).data || []).map((v) => ({ ...v, message: v.description, video: true }))); } catch { /* illisible */ }
  }
  const m = recents.find((x) => debut(x.message) === attendu && Date.parse(x.created_time) >= depuis - 60e3);
  return m ? { id: String(m.id), lien: m.permalink_url || null, video: !!m.video } : null;
}

/** Relecture sur Facebook (comme verifierMedia pour Instagram). Ne lève jamais : { ok, problemes, lien, en_traitement? }. */
export async function verifierFacebook(ref, pub, cfg, { fetch: f = globalThis.fetch } = {}) {
  const problemes = [];
  try {
    if (ref.video) {
      const v = await appel('GET', ref.id, { fields: 'id,permalink_url,description,status' }, cfg.page_token, f);
      const st = v.status?.video_status;
      if (st === 'error') problemes.push('vidéo en erreur chez Facebook');
      if (debut(v.description) !== debut(legendeFacebook(pub.legende))) problemes.push('légende en ligne différente de celle prévue (ou absente)');
      if (!v.permalink_url) problemes.push('pas de lien public');
      return { ok: !problemes.length, problemes, lien: v.permalink_url ? new URL(v.permalink_url, 'https://www.facebook.com').href : null, en_traitement: st && st !== 'ready' && st !== 'error' };
    }
    const p = await appel('GET', ref.id, { fields: 'id,permalink_url,message,is_published,attachments{type,subattachments.limit(20){type}}' }, cfg.page_token, f);
    if (p.is_published === false) problemes.push('post non publié');
    if (!p.permalink_url) problemes.push('pas de lien public');
    if (debut(p.message) !== debut(legendeFacebook(pub.legende))) problemes.push('légende en ligne différente de celle prévue (ou absente)');
    const a = p.attachments?.data?.[0];
    if (pub.type === 'carrousel') {
      const n = a?.subattachments?.data?.length || 0;
      if (n !== Math.min(10, pub.urls.length)) problemes.push(`${n} photo(s) en ligne sur ${Math.min(10, pub.urls.length)} prévues`);
    } else if (!a || !/photo/.test(a.type || '')) problemes.push(`attendu une photo, Facebook dit ${a?.type || 'rien'}`);
    return { ok: !problemes.length, problemes, lien: p.permalink_url || null };
  } catch (err) { return { ok: false, problemes: [`introuvable sur Facebook (${err.message.slice(0, 120)})`], lien: null }; }
}

/** Relaie un post sur la page (ou reprend un relais en échec). Met à jour etat.posts[cle] ; ne lève jamais. */
export async function relayerFacebook(cle, pub, etat, cfg, deps = {}) {
  const now = deps.now || new Date();
  etat.posts ||= {};
  const e = (etat.posts[cle] ||= { ig_media: pub.ig_media || null, type: pub.type, urls: pub.urls, legende: legendeFacebook(pub.legende), cree_le: now.toISOString(), tentatives: 0 });
  const p = { type: e.type, urls: e.urls, legende: e.legende };
  try {
    if (!cfg.actif) { if (!e.fb_id) { e.etat = 'desactive'; e.derniere_erreur = cfg.raison; } return e; }
    const page = await preparerPage(cfg, deps);
    if (!page.ok) { if (!e.fb_id) { e.etat = page.permission_manquante ? 'permission_manquante' : 'a_reprendre'; e.derniere_erreur = page.raison; } return e; }
    if (!e.fb_id) {
      // Une tentative précédente a peut-être réussi sans réponse : on regarde la page avant de renvoyer (jamais de doublon).
      const deja = e.tentatives > 0 ? await dejaSurFacebook(p, Date.parse(e.premiere_tentative || e.cree_le), cfg, deps) : null;
      if (deja) { e.fb_id = deja.id; e.video = deja.video || undefined; e.lien = deja.lien; }
      else {
        if (e.tentatives >= MAX_TENTATIVES) { e.etat = 'abandonne'; return e; }
        e.tentatives++;
        e.premiere_tentative ||= now.toISOString();
        try {
          const r = await publierFacebook(p, cfg, deps);
          e.fb_id = r.id; e.video = r.video || undefined; if (r.post_id) e.post_id = r.post_id;
        } catch (err) {
          const parti = await dejaSurFacebook(p, Date.parse(e.premiere_tentative), cfg, deps).catch(() => null);
          if (parti) { e.fb_id = parti.id; e.video = parti.video || undefined; e.lien = parti.lien; }
          else { e.etat = err.permission ? 'permission_manquante' : 'a_reprendre'; e.derniere_erreur = err.message.slice(0, 200); return e; }
        }
      }
      e.publie_le = now.toISOString();
      delete e.derniere_erreur;
    }
    const v = await verifierFacebook({ id: e.fb_id, video: e.video }, p, cfg, deps);
    e.lien = v.lien || e.lien || null;
    e.verifie = v.ok ? true : v.problemes;
    e.etat = v.ok ? 'publie' : v.en_traitement ? 'en_traitement' : 'publie_non_conforme';
  } catch (err) { if (!e.fb_id) e.etat = 'a_reprendre'; e.derniere_erreur = err.message.slice(0, 200); }
  return e;
}

/** Reprises de l'auto-contrôle : chaque relais des dernières 36 h sans post Facebook (ou pas encore relu conforme). */
export async function reprendreFacebook(etat, cfg, deps = {}) {
  const now = deps.now || new Date();
  const out = [];
  for (const [cle, e] of Object.entries(etat.posts || {})) {
    if ((now - Date.parse(e.cree_le)) / 3600e3 > REPRISE_MAX_H) continue;
    if (e.fb_id && e.verifie === true) { out.push({ cle, e, reprise: false }); continue; }
    if (e.etat === 'abandonne') { out.push({ cle, e, reprise: false }); continue; }
    out.push({ cle, e: await relayerFacebook(cle, e, etat, cfg, deps), reprise: true });
  }
  return out;
}

/** Ligne de l'auto-contrôle pour un relais. { texte, probleme } : probleme = à signaler après l'heure limite. */
export function bilanFacebook(cle, e) {
  if (e.etat === 'publie' && e.verifie === true) return { texte: `Facebook ${cle} : en ligne et conforme (${e.lien || e.fb_id})`, probleme: false };
  if (e.etat === 'en_traitement') return { texte: `Facebook ${cle} : vidéo envoyée, encore en traitement chez Facebook (${e.fb_id})`, probleme: false };
  if (e.etat === 'desactive') return { texte: `Facebook ${cle} : relais désactivé (${e.derniere_erreur || 'config'})`, probleme: false };
  if (e.etat === 'permission_manquante') return { texte: `Facebook ${cle} : PAS RELAYÉ, ${e.derniere_erreur || 'permission manquante'} (le fondateur doit ajouter pages_manage_posts au jeton de teufy-bot)`, probleme: false };
  if (e.etat === 'publie_non_conforme') return { texte: `Facebook ${cle} (${e.lien || e.fb_id}) : ${(e.verifie || []).join(' ; ')}`, probleme: true };
  if (e.etat === 'abandonne') return { texte: `Facebook ${cle} : abandonné après ${e.tentatives} tentatives (${e.derniere_erreur || '?'})`, probleme: true };
  return { texte: `Facebook ${cle} : en échec (${e.derniere_erreur || '?'}), repris au prochain passage`, probleme: true };
}

export function lireEtat(fichier) {
  try { if (existsSync(fichier)) return JSON.parse(readFileSync(fichier, 'utf8')); } catch { /* fichier abîmé : on repart */ }
  return { _note: 'Relais Facebook des posts Instagram (src/facebook.mjs, page teufy_official 100254999368619). Clé : <id du créneau>|<date>. fb_id = post Facebook (jamais renvoyé une fois connu).', posts: {} };
}
export async function ecrireEtat(fichier, etat) {
  // On ne garde que les 60 derniers relais.
  const cles = Object.keys(etat.posts || {}).sort((a, b) => Date.parse(etat.posts[a].cree_le) - Date.parse(etat.posts[b].cree_le));
  for (const k of cles.slice(0, Math.max(0, cles.length - 60))) delete etat.posts[k];
  await writeFile(fichier, JSON.stringify(etat, null, 1) + '\n');
}
