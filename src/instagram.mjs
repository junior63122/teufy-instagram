// Publication via l'API officielle Instagram (Graph API, compte professionnel).
// Fonctionne avec graph.facebook.com (compte Instagram relié à une Page Facebook)
// ou graph.instagram.com (« Instagram API with Instagram Login »).
// Les médias doivent être accessibles par une URL publique (ici GitHub Pages).
import { existsSync, readFileSync } from 'node:fs';

// 24/11/2026 : v21.0 retirée le 21/01/2027 (repli passé en v25.0 le 02/01/2027) ; v26.0 = dernière version (29/07/2026). Aucune métrique supprimée depuis v22
// (impressions, plays, clips_replays_count, ig_reels_aggregated_all_plays_count) n'est demandée ici. Réglable par IG_API_VERSION.
export const VERSION = process.env.IG_API_VERSION || 'v26.0';
const HOST = process.env.IG_API_HOST || 'graph.facebook.com';

export function igConfig() {
  // Espaces ou retours à la ligne collés par erreur autour des secrets : on les retire.
  const token = (process.env.IG_ACCESS_TOKEN || '').trim();
  const user = (process.env.IG_USER_ID || '').trim();
  return token && user ? { token, user } : null;
}

// Quota de l'API (19/11/2026) : les analyses de comptes (« business discovery », ~50 par passage) épuisaient la limite
// d'appels d'Instagram, et les stories du jour partaient en erreur « (#4) Application request limit reached ».
// Les publications passent avant : au plus IG_BUDGET_DECOUVERTE analyses par lancement, et plus aucune dès qu'Instagram
// signale la limite.
let LIMITE_ATTEINTE = false;
let DECOUVERTES = 0;
const BUDGET_DECOUVERTE = Number(process.env.IG_BUDGET_DECOUVERTE || 20);
export function quotaInstagram() { return { limite: LIMITE_ATTEINTE, decouvertes: DECOUVERTES, budget: BUDGET_DECOUVERTE }; }

// Filet de la migration (24/11/2026) : si Meta refuse la version demandée (version inconnue ou non autorisée pour l'app), on
// repasse à une version plus ancienne encore ouverte pour la suite du passage, et on le signale dans le journal.
// 02/01/2027 : repli v21.0 (fermée le 21/01/2027) remplacé par v25.0, valable jusqu'au 29/07/2028 (calendrier Meta).
export const REPLI = { version: 'v25.0', fin: '2028-07-29' };
let VERSION_ACTIVE = VERSION;
const REFUS_VERSION = /unsupported .*version|unknown version|version .*(not|n't) (supported|available)|invalid api version/i;
async function call(method, pathname, params, ig) {
  try { return await appel(method, pathname, params, ig); }
  catch (err) {
    if (VERSION_ACTIVE === REPLI.version || !REFUS_VERSION.test(err.message) || Date.now() > Date.parse(REPLI.fin)) throw err;
    console.error(`::warning::API Instagram ${VERSION_ACTIVE} refusée (${err.message.slice(0, 120)}) : repli sur ${REPLI.version} pour ce passage.`);
    VERSION_ACTIVE = REPLI.version;
    return appel(method, pathname, params, ig);
  }
}
async function appel(method, pathname, params, { token }) {
  const url = new URL(`https://${HOST}/${VERSION_ACTIVE}/${pathname}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  let res;
  if (method === 'GET') {
    for (const [k, v] of body) url.searchParams.set(k, v);
    res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  } else {
    res = await fetch(url, { method, body, signal: AbortSignal.timeout(120000) });
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const e = json.error || {};
    if ([4, 17, 32, 613, 80002].includes(e.code)) LIMITE_ATTEINTE = true; // 80002 : trop d'appels pour ce compte Instagram
    throw new Error(`Instagram ${pathname} : ${e.message || res.status} (code ${e.code ?? '?'}, sous-code ${e.error_subcode ?? '-'})`);
  }
  return json;
}

async function waitReady(id, ig, { timeoutMs = 10 * 60e3 } = {}) {
  const t0 = Date.now();
  for (;;) {
    const { status_code, status } = await call('GET', id, { fields: 'status_code,status' }, ig);
    if (status_code === 'FINISHED') return;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`Conteneur ${id} : ${status_code} ${status || ''}`);
    if (Date.now() - t0 > timeoutMs) throw new Error(`Conteneur ${id} pas prêt après ${timeoutMs / 1000} s (${status_code})`);
    await new Promise((r) => setTimeout(r, 8000));
  }
}

async function publish(creationId, ig) {
  for (let i = 0; i < 4; i++) {
    try {
      return await call('POST', `${ig.user}/media_publish`, { creation_id: creationId }, ig);
    } catch (err) {
      if (i === 3) throw err;
      await new Promise((r) => setTimeout(r, 15000)); // « média pas encore prêt » : on réessaie
    }
  }
}

// Post en collaboration : jusqu'à 3 comptes invités (s'ils acceptent, le post apparaît aussi sur leur profil).
// Si Instagram refuse l'invitation (compte inconnu, privé…), on publie sans.
async function avecCollabs(params, collabs, ig) {
  if (collabs?.length) {
    try { return await call('POST', `${ig.user}/media`, { ...params, collaborators: JSON.stringify(collabs.slice(0, 3)) }, ig); } catch (err) { console.log(`Collaboration refusée (${collabs.join(', ')}) : ${err.message}`); }
  }
  return call('POST', `${ig.user}/media`, params, ig);
}

// Identifications (organisateurs, lieux) posées sur l'image ; si Instagram refuse un compte, on publie sans.
// Placées sur l'affiche de la soirée (centre de la diapo, zone de l'affiche), réparties si plusieurs comptes.
const userTags = (handles = []) => JSON.stringify(handles.slice(0, 5).map((username, i, a) => ({ username, x: +(a.length === 1 ? 0.5 : 0.32 + (0.36 * i) / (a.length - 1)).toFixed(2), y: +(0.4 + (i % 2) * 0.06).toFixed(2) })));
async function conteneur(params, handles, ig, acceptes = []) {
  if (handles?.length) {
    try { const r = await call('POST', `${ig.user}/media`, { ...params, user_tags: userTags(handles) }, ig); acceptes.push(...handles); return r; } catch (err) { console.log(`Identification refusée (${handles.join(', ')}) : ${err.message} — test compte par compte`); }
    // Un seul compte refusé faisait tomber toutes les identifications de l'image : on les teste une par une.
    const ok = []; let dernier = null;
    for (const h of handles) {
      try { dernier = await call('POST', `${ig.user}/media`, { ...params, user_tags: userTags([...ok, h]) }, ig); ok.push(h); } catch (err) { console.log(`@${h} refusé par Instagram : ${err.message}`); }
    }
    if (ok.length && dernier) { acceptes.push(...ok); return dernier; }
  }
  return call('POST', `${ig.user}/media`, params, ig);
}

// Étiquette « IA info » (is_ai_generated, API de publication, 22/06/2026, toutes versions) : publications dont un visuel contient une
// image réaliste générée par IA (directeur, 21/11/2026). Carrousel : sur le conteneur principal seulement, jamais sur les enfants.
// 08/12/2026 (directeur : « enlève le contenu IA stp ») : l'étiquette n'est plus demandée. Pour la remettre : ETIQUETTE_IA = true.
export const ETIQUETTE_IA = false;
const etiquetteIA = (ia) => (ETIQUETTE_IA && ia ? { is_ai_generated: 'true' } : {});
export async function publishCarousel(imageUrls, caption, ig, { tags = [], collabs = [], legende = null, ia = false } = {}) {
  const children = [], acceptes = [];
  for (const [i, image_url] of imageUrls.slice(0, 10).entries()) {
    const { id } = await conteneur({ image_url, is_carousel_item: 'true' }, tags[i], ig, acceptes);
    children.push(id);
  }
  for (const id of children) await waitReady(id, ig, { timeoutMs: 3 * 60e3 });
  if (legende) caption = legende(acceptes); // @mentions : seulement les comptes qu'Instagram a acceptés
  const { id } = await avecCollabs({ media_type: 'CAROUSEL', children: children.join(','), caption, ...etiquetteIA(ia) }, collabs, ig);
  await waitReady(id, ig, { timeoutMs: 3 * 60e3 });
  return publish(id, ig);
}

export async function publishSingle(imageUrl, caption, ig, { tags = [], legende = null, ia = false } = {}) {
  // Légende provisoire sans les comptes non confirmés, puis finale une fois les identifications acceptées connues.
  const acceptes = [];
  let { id } = await conteneur({ image_url: imageUrl, caption: legende ? legende((tags[0] || []).filter(() => false)) : caption, ...etiquetteIA(ia) }, tags[0], ig, acceptes);
  if (legende) { const finale = legende(acceptes); if (finale !== legende([])) ({ id } = await conteneur({ image_url: imageUrl, caption: finale, ...etiquetteIA(ia) }, acceptes, ig, [])); }
  await waitReady(id, ig, { timeoutMs: 3 * 60e3 });
  return publish(id, ig);
}

// Sons Instagram autorisés pour la publication par API (API Audio, juin 2026). Sans requête : les tendances.
export async function chercherSons(ig, { type = 'music', requete = '' } = {}) {
  const params = { audio_type: type, user_id: ig.user };
  if (requete) params.search_query = requete;
  return (await call('GET', 'ig_audio', params, ig)).audio || [];
}

// audio = { audio_id, audio_volume, video_volume } : son Instagram attaché au reel. videoSecours = la même
// vidéo avec la musique incluse, publiée si Instagram refuse le son.
export async function publishReel(videoUrl, coverUrl, caption, ig, { essai = false, audio = null, videoSecours = null, collabs = [], grille = true, ia = false } = {}) {
  if (collabs?.length || !grille) essai = false; // collaboration ou reel hors grille : publication normale (pas en essai)
  // grille = false : le reel n'apparaît que dans l'onglet Reels du profil, pas sur la grille (série « Et toi, t'aurais fait quoi ? »).
  const params = { media_type: 'REELS', video_url: videoUrl, caption, share_to_feed: grille ? 'true' : 'false', ...etiquetteIA(ia) };
  if (coverUrl) params.cover_url = coverUrl;
  if (audio?.audio_id) {
    params.audio_configuration = JSON.stringify({ audio_id: audio.audio_id, audio_volume: audio.audio_volume ?? 100, video_volume: audio.video_volume ?? 35 });
    try {
      const { id } = await call('POST', `${ig.user}/media`, { ...params, ...(essai ? { trial_params: JSON.stringify({ graduation_strategy: 'SS_PERFORMANCE' }) } : {}) }, ig);
      await waitReady(id, ig);
      return publish(id, ig);
    } catch (err) {
      console.log(`Son Instagram refusé (${err.message}) : vidéo avec la musique incluse.`);
      delete params.audio_configuration;
      if (videoSecours) params.video_url = videoSecours;
    }
  }
  // Trial Reel : montré d'abord aux non-abonnés, publié sur le profil s'il performe.
  if (essai) params.trial_params = JSON.stringify({ graduation_strategy: 'SS_PERFORMANCE' });
  let id;
  try {
    ({ id } = await (collabs?.length ? avecCollabs(params, collabs, ig) : call('POST', `${ig.user}/media`, params, ig)));
  } catch (err) {
    if (!essai) throw err;
    console.log(`Reel d'essai refusé (${err.message}) : publication normale.`);
    delete params.trial_params;
    ({ id } = await call('POST', `${ig.user}/media`, params, ig));
  }
  await waitReady(id, ig);
  return publish(id, ig);
}

export async function permalink(mediaId, ig) {
  try { return (await call('GET', mediaId, { fields: 'permalink' }, ig)).permalink; } catch { return null; }
}

// --- Statistiques (permission instagram_manage_insights) ----------------------

const FEED_METRICS = ['reach', 'likes', 'comments', 'saved', 'shares', 'total_interactions', 'follows', 'profile_visits'];
const REEL_METRICS = ['reach', 'likes', 'comments', 'saved', 'shares', 'total_interactions', 'views', 'ig_reels_avg_watch_time'];

function parseInsights(json) {
  const out = {};
  for (const d of json.data || []) {
    const v = d.values?.[0]?.value ?? d.total_value?.value;
    if (typeof v === 'number') out[d.name] = v;
  }
  return out;
}

export async function insights(mediaId, isReel, ig) {
  const metrics = isReel ? REEL_METRICS : FEED_METRICS;
  let out = {};
  try {
    out = parseInsights(await call('GET', `${mediaId}/insights`, { metric: metrics.join(',') }, ig));
  } catch {
    // Limite d'appels atteinte : surtout pas 8 appels de plus (une métrique à la fois) qui épuiseraient le quota gardé
    // pour les publications ; la mesure sera reprise au prochain relevé.
    if (LIMITE_ATTEINTE) return null;
    // Une métrique non disponible fait échouer tout l'appel : on les demande une par une.
    for (const m of metrics) {
      try { Object.assign(out, parseInsights(await call('GET', `${mediaId}/insights`, { metric: m }, ig))); } catch { /* ignorée */ }
    }
  }
  // Repli sans permission « insights » : likes et commentaires publics.
  if (out.likes == null || out.comments == null) {
    try {
      const f = await call('GET', mediaId, { fields: 'like_count,comments_count' }, ig);
      out.likes ??= f.like_count;
      out.comments ??= f.comments_count;
    } catch { /* ignorée */ }
  }
  return Object.keys(out).length ? out : null;
}

export async function followers(ig) {
  const f = await call('GET', ig.user, { fields: 'followers_count' }, ig);
  return f.followers_count;
}

// Posts publics d'un autre compte professionnel (API « Business Discovery »).
export async function businessDiscovery(handle, ig) {
  if (LIMITE_ATTEINTE || DECOUVERTES >= BUDGET_DECOUVERTE) throw new Error(`analyse de @${handle} reportée : quota Instagram gardé pour les publications`);
  DECOUVERTES++;
  const fields = `business_discovery.username(${handle}){username,name,biography,website,profile_picture_url,followers_count,media_count,media.limit(25){caption,like_count,comments_count,media_type,media_product_type,media_url,thumbnail_url,timestamp,permalink}}`;
  const j = await call('GET', ig.user, { fields }, ig);
  return j.business_discovery;
}

// Derniers posts du compte (y compris ceux publiés à la main), pour les noter et comparer.
export async function compteMedia(ig, limit = 60, champs = '') {
  const j = await call('GET', `${ig.user}/media`, { fields: `id,caption,media_type,media_product_type,timestamp,permalink${champs ? `,${champs}` : ''}`, limit: String(limit) }, ig);
  return j.data || [];
}

// --- Stories et commentaires -----------------------------------------------------------------

/** Publie une story (image ou vidéo 9:16). L'API ne permet pas d'ajouter un sticker lien. */
export async function publishStory(url, ig, { video = false } = {}) {
  const c = await call('POST', `${ig.user}/media`, { media_type: 'STORIES', ...(video ? { video_url: url } : { image_url: url }) }, ig);
  await waitReady(c.id, ig);
  return publish(c.id, ig);
}

/** Nom du compte (pour reconnaître nos propres réponses). */
export async function monCompte(ig) {
  return (await call('GET', ig.user, { fields: 'username' }, ig)).username;
}

/** Commentaires d'une publication, avec les réponses déjà faites (permission instagram_manage_comments). */
export async function commentaires(mediaId, ig) {
  const j = await call('GET', `${mediaId}/comments`, { fields: 'id,text,username,timestamp,like_count,replies{id,username,text}', limit: '50' }, ig);
  return j.data || [];
}

export async function repondre(commentId, message, ig) {
  return call('POST', `${commentId}/replies`, { message }, ig);
}

/** Validité du jeton : { valide, expire (Date|null), jours (restants|null), message }. */
export async function etatJeton(ig) {
  try {
    if (HOST.includes('facebook')) {
      const j = await call('GET', 'debug_token', { input_token: ig.token }, ig);
      const d = j.data || {};
      const exp = d.data_access_expires_at || d.expires_at;
      const expire = exp ? new Date(exp * 1000) : null;
      return { valide: d.is_valid !== false, expire, jours: expire ? Math.floor((expire - Date.now()) / 864e5) : null, permissions: d.scopes || [] };
    }
    await call('GET', ig.user, { fields: 'id' }, ig);
    return { valide: true, expire: null, jours: null };
  } catch (err) {
    return { valide: false, expire: null, jours: null, message: err.message };
  }
}

// --- Auto-contrôle (19/11/2026, directeur : « juste recevoir un ok ne suffit pas, vérifie que chaque étape a fonctionné ») ---

/** Relit sur Instagram une publication qui vient de partir et vérifie qu'elle est vraiment en ligne, complète et conforme.
 *  `attendu` : { type: 'reel' | 'carrousel' | 'image' | 'story', images?, legende? }. Ne lève jamais : renvoie les problèmes. */
export async function verifierMedia(mediaId, ig, attendu = {}) {
  const problemes = [];
  let m;
  try { m = await call('GET', mediaId, { fields: `id,media_type,media_product_type,permalink,caption,thumbnail_url,media_url,timestamp,children{id${attendu.fichiers ? ',media_url' : ''}}` }, ig); }
  catch (err) { return { ok: false, problemes: [`introuvable sur Instagram (${err.message.slice(0, 120)})`], media: null }; }
  const type = attendu.type;
  if (type === 'reel' && m.media_product_type !== 'REELS') problemes.push(`attendu un reel, Instagram dit ${m.media_product_type || m.media_type}`);
  if (type === 'story' && m.media_product_type !== 'STORY') problemes.push(`attendu une story, Instagram dit ${m.media_product_type || m.media_type}`);
  if (type === 'carrousel') {
    if (m.media_type !== 'CAROUSEL_ALBUM') problemes.push(`attendu un carrousel, Instagram dit ${m.media_type}`);
    const n = m.children?.data?.length || 0;
    if (attendu.images && n !== attendu.images) problemes.push(`${n} image(s) en ligne sur ${attendu.images} prévues`);
  }
  if (type === 'image' && m.media_type !== 'IMAGE') problemes.push(`attendu une image, Instagram dit ${m.media_type}`);
  if (type !== 'story') {
    if (!m.permalink) problemes.push('pas de lien public (publication pas visible)');
    const net = (x) => String(x || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (attendu.legende && net(m.caption) !== net(attendu.legende)) problemes.push('légende en ligne différente de celle prévue (ou absente)');
  }
  if (type === 'reel' && !m.thumbnail_url) problemes.push('pas de couverture visible');
  // Directeur, 10/12/2026 (« tu dois obligatoirement contrôler ») : chaque image en ligne est comparée à celle préparée. Le
  // carrousel Nouvel An du 09/12 était « conforme » (type, nombre, légende) avec deux slides d'un autre post.
  if (attendu.fichiers?.length && type !== 'reel' && type !== 'story') {
    const enLigne = type === 'carrousel' ? (m.children?.data || []).map((c) => c.media_url) : [m.media_url];
    for (const [i, f] of attendu.fichiers.entries()) {
      const d = await ecartImage(f, enLigne[i], attendu.telecharger);
      if (d == null) problemes.push(`image ${i + 1} : contrôle impossible (image en ligne illisible)`);
      else if (d > SEUIL_ECART) problemes.push(`image ${i + 1} en ligne différente de celle préparée (écart ${d.toFixed(1)})`);
    }
  }
  // Étiquette IA demandée : relue à part (champ récent ; une erreur de lecture ne fait pas échouer le contrôle).
  if (ETIQUETTE_IA && attendu.ia) {
    try { const x = await call('GET', mediaId, { fields: 'is_ai_generated' }, ig); if (x.is_ai_generated === false) problemes.push('étiquette « IA info » absente'); m.is_ai_generated = x.is_ai_generated; }
    catch (err) { m.ia_illisible = err.message.slice(0, 120); }
  }
  return { ok: !problemes.length, problemes, media: m };
}

/** Publication déjà en ligne malgré une erreur de l'API (réponse perdue, délai dépassé après la mise en ligne) : même
 *  légende (début), publiée depuis `depuis` (ms). Évite de republier en double un post qui est en fait parti. */
export function correspondPublication(medias = [], legende = '', depuis = 0) {
  const net = (x) => String(x || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!net(legende)) return null;
  return medias.find((m) => Date.parse(m.timestamp) >= depuis - 60e3 && net(m.caption) === net(legende)) || null;
}

/** Stories en ligne en ce moment (24 h) : identifiants, pour vérifier qu'une story publiée est bien visible. */
export async function storiesEnLigne(ig) {
  try { return ((await call('GET', `${ig.user}/stories`, { fields: 'id,timestamp,media_type' }, ig)).data || []).map((s) => s.id); }
  catch { return null; }
}

/** Publication du profil faite le jour `jour` (heure de Paris), du genre `genre` (CAROUSEL_ALBUM, IMAGE, VIDEO), et absente de
 *  l'historique (aucune entrée avec ce `media`) : trace d'un envoi dont l'enregistrement s'est perdu (25/11/2026, doublon). */
export function publicationInconnue(medias = [], hist = [], { genre, jour } = {}) {
  const connus = new Set(hist.map((h) => String(h.media || '')).filter(Boolean));
  const jp = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t));
  return medias.find((m) => m.media_type === genre && m.media_product_type !== 'STORY' && !connus.has(String(m.id)) && m.timestamp && jp(m.timestamp) === jour) || null;
}

// Écart visuel entre l'image préparée et l'image en ligne (moyenne des écarts de gris sur une vignette 32 x 40, 0 à 255).
// Relevé du 10/12/2026 : même image recompressée 0,1 ; slide d'un autre post au moins 19,9. Au-delà de 6 : pas la même image.
export const SEUIL_ECART = 6;
export async function ecartImage(local, distante, telecharger = async (u) => Buffer.from(await (await fetch(u)).arrayBuffer())) {
  try {
    if (!distante || !existsSync(local)) return null;
    const { spawnSync } = await import('node:child_process');
    const px = (entree) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-vf', 'scale=32:40,format=gray', '-f', 'rawvideo', '-'], { input: entree, maxBuffer: 1e6 }); return r.status === 0 && r.stdout?.length === 1280 ? r.stdout : null; };
    const a = px(readFileSync(local)), b = px(await telecharger(distante));
    if (!a || !b) return null;
    let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
    return s / a.length;
  } catch { return null; }
}
