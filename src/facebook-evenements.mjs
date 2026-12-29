// Affiche, heure et description des soirées annoncées seulement par un événement Facebook (fondateur, 29/12/2026, captures :
// « Pré-Party Réveillon » de SBK06 Latin Dance School à Antibes, lue sur salsa06.com, a son affiche, son heure (19 h 30) et sa
// description sur Facebook, mais le site montrait la carte « Tu as l'affiche ? Envoie-la »).
//
// Cause : salsa06.com (source automatique) ne donne que le nom, le lieu, le jour et le lien de l'événement Facebook. La page
// Facebook ne peut pas être lue par un robot : le robots.txt de facebook.com interdit tout robot non nommé (« User-agent: * /
// Disallow: / ») et la page demande une connexion. On ne la lit donc jamais (ni connexion à un compte, ni contournement).
//
// Moyen légal : l'API officielle de Meta (Graph API, nœud Event : name, description, start_time, end_time, cover, place,
// ticket_uri, is_canceled), avec le jeton du robot (IG_ACCESS_TOKEN). Pour l'événement public d'une page qui n'est pas la
// nôtre, Meta exige la fonctionnalité « Page Public Content Access » de l'application : tant qu'elle manque, Meta refuse,
// le refus est noté (contenus/facebook-evenements.json) et rien ne bloque ; on réessaie après 3 jours.
// Ce que Meta rend n'est repris qu'après contrôle : même nom (60 % des mots), même nuit (heure de Paris), même ville si Meta
// en donne une. Seuls les champs manquants sont remplis (image, heure, fin, description) ; rien n'est deviné.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { nomSurLaPage } from './affiches-sources.mjs';

const lire = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const sansAccent = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const EMOJI = /(\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{20E3}\u{200D}])/gu;
export const CHAMPS = 'id,name,description,start_time,end_time,cover{source},place{name,location{city,street}},ticket_uri,is_canceled';
const OK_H = 12, REFUS_J = 3;

/** Identifiant d'un événement Facebook (facebook.com/events/<id>/, m.facebook.com, fb.me exclu), sinon ''. */
export function idEvenementFacebook(u) {
  return String(u || '').match(/^https?:\/\/(?:[a-z0-9-]+\.)?facebook\.com\/events\/(\d{6,20})(?:[/?#]|$)/i)?.[1] || '';
}
/** Lien Facebook de la soirée : lien principal, lien vérifié, offres ou liens fusionnés. */
export function idFacebookSoiree(e = {}) {
  for (const u of [e.url, e.lien_verifie, ...(Array.isArray(e.offres) ? e.offres.map((o) => o?.url) : []), ...(Array.isArray(e.sources_sites) ? e.sources_sites : []), ...(Array.isArray(e.doublons) ? e.doublons : [])]) {
    const id = idEvenementFacebook(u); if (id) return id;
  }
  return '';
}
/** Il manque à la soirée ce que Facebook peut donner : affiche, heure ou description. */
export const aCompleter = (e = {}) => !!idFacebookSoiree(e) && (!e.image || e.heure_inconnue === true || !String(e.description || '').trim());

/** Date ISO de Meta (« 2026-12-30T19:30:00+0100 ») en millisecondes. */
export const tempsMeta = (s) => Date.parse(String(s || '').replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
const jourParis = (t) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));

/**
 * Applique les données de Meta à la soirée, seulement si c'est bien la même soirée. Rend { e, champs, refus? } ; e est une
 * copie, la soirée d'origine n'est jamais modifiée.
 */
export function appliquerFacebook(e = {}, d = {}) {
  if (!d || typeof d !== 'object' || !d.name) return { e, champs: [], refus: 'réponse vide' };
  if (!nomSurLaPage(sansAccent(d.name), e.name) && !nomSurLaPage(sansAccent(e.name), d.name)) return { e, champs: [], refus: `autre nom (« ${String(d.name).slice(0, 60)} »)` };
  const t = tempsMeta(d.start_time), t0 = Date.parse(e.start);
  if (!Number.isFinite(t) || !Number.isFinite(t0)) return { e, champs: [], refus: 'date illisible' };
  // Même nuit : même jour à Paris, ou une soirée de la fiche notée « minuit » (date seule) dont Meta donne l'heure ce jour-là.
  if (jourParis(t) !== jourParis(t0)) return { e, champs: [], refus: `autre jour (${jourParis(t)} au lieu de ${jourParis(t0)})` };
  const villeMeta = sansAccent(d.place?.location?.city || ''), ville = sansAccent(e.city || '');
  if (villeMeta && ville && !villeMeta.includes(ville) && !ville.includes(villeMeta)) return { e, champs: [], refus: `autre ville (${d.place.location.city})` };
  const x = { ...e }, champs = [];
  const img = d.cover?.source;
  if (!x.image && /^https:\/\/[^\s"<>]+$/.test(img || '')) { x.image = img; x.image_source = 'facebook-api'; champs.push('affiche'); }
  if (x.heure_inconnue === true) {
    x.start = new Date(t).toISOString(); delete x.heure_inconnue; champs.push('heure');
    const tf = tempsMeta(d.end_time);
    if (Number.isFinite(tf) && tf > t && tf - t < 24 * 3600e3) { x.end = new Date(tf).toISOString(); champs.push('fin'); }
  }
  const desc = String(d.description || '').replace(EMOJI, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!String(x.description || '').trim() && desc) { x.description = desc.slice(0, 1500); champs.push('description'); }
  if (!x.billetterie && /^https:\/\/[^\s"<>]+$/.test(d.ticket_uri || '') && !idEvenementFacebook(d.ticket_uri)) { x.billetterie = d.ticket_uri; champs.push('billetterie'); }
  if (champs.length) x.sources_sites = [...new Set([...(Array.isArray(x.sources_sites) ? x.sources_sites : []), `https://www.facebook.com/events/${d.id || idFacebookSoiree(e)}/`])];
  if (d.is_canceled === true) x.annulee_facebook = true;
  return { e: x, champs };
}

/** Appel de l'API officielle (injectable pour les tests). Lève une erreur portant `permission` quand Meta refuse l'accès. */
export async function lireEvenementMeta(id, { token, fetchImpl = fetch, version = process.env.FB_API_VERSION || process.env.IG_API_VERSION || 'v26.0' } = {}) {
  const url = new URL(`https://graph.facebook.com/${version}/${id}`);
  url.searchParams.set('fields', CHAMPS); url.searchParams.set('access_token', token);
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(15000) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) {
    const er = j.error || {}, err = new Error(`Meta ${er.message || `HTTP ${res.status}`} (code ${er.code ?? '?'})`);
    // (#10) / (#100 sous-code 33) / 200 : pas le droit de lire cet objet (Page Public Content Access manquant, ou objet privé).
    err.permission = [10, 200, 210].includes(er.code) || (er.code === 100 && er.error_subcode === 33) || /permission|Page Public Content Access|does not exist, cannot be loaded due to missing permissions/i.test(er.message || '');
    err.quota = [4, 17, 32, 613].includes(er.code);
    throw err;
  }
  return j;
}

/**
 * Complète les soirées qui ne viennent que d'un événement Facebook. Ne lève jamais ; sans jeton, ne fait rien.
 * Cache : contenus/facebook-evenements.json ({ evenements: { <id>: { le, d } | { le, refus } }, acces: { refuse_le, raison } }).
 */
export async function completerDepuisFacebook(events = [], { root, token = (process.env.IG_ACCESS_TOKEN || '').trim(), fetchImpl = fetch, now = new Date(), max = 30, ecrire = true, log = () => {} } = {}) {
  const F = root ? path.join(root, 'contenus', 'facebook-evenements.json') : '';
  const doc = F ? lire(F, {}) : {}; doc.evenements ||= {};
  doc._note = 'Événements Facebook lus par l\'API officielle de Meta (jamais la page : robots.txt de facebook.com), src/facebook-evenements.mjs. acces.refuse_le : Meta refuse la lecture des événements des autres pages (fonctionnalité « Page Public Content Access » à obtenir) ; nouvel essai après 3 jours.';
  const t0 = now.getTime(), bilan = { lus: 0, completees: 0, refus: 0, champs: {} };
  const frais = (c) => c && (c.d ? t0 - Date.parse(c.le) < OK_H * 3600e3 : t0 - Date.parse(c.le) < REFUS_J * 864e5);
  const accesBloque = doc.acces?.refuse_le && t0 - Date.parse(doc.acces.refuse_le) < REFUS_J * 864e5;
  let appels = 0, bloque = !token || accesBloque;
  const out = [];
  for (const e of events) {
    if (!aCompleter(e)) { out.push(e); continue; }
    const id = idFacebookSoiree(e);
    let c = doc.evenements[id];
    if (!frais(c) && !bloque && appels < max) {
      appels++;
      try { c = doc.evenements[id] = { le: now.toISOString(), d: await lireEvenementMeta(id, { token, fetchImpl }) }; bilan.lus++; }
      catch (err) {
        c = doc.evenements[id] = { le: now.toISOString(), refus: String(err.message || err).slice(0, 200) }; bilan.refus++;
        if (err.permission || err.quota) { bloque = true; doc.acces = { refuse_le: now.toISOString(), raison: c.refus }; }
      }
    }
    if (!c?.d) { out.push(e); continue; }
    const r = appliquerFacebook(e, c.d);
    if (r.refus) { c.ecart = r.refus; out.push(e); continue; }
    if (r.e.annulee_facebook) { bilan.annulees = (bilan.annulees || 0) + 1; log(`Facebook (API officielle) : « ${e.name} » annulée par son organisateur, retirée.`); continue; }
    if (r.champs.length) { bilan.completees++; for (const k of r.champs) bilan.champs[k] = (bilan.champs[k] || 0) + 1; }
    out.push(r.e);
  }
  if (bilan.lus && doc.acces) delete doc.acces; // Meta répond de nouveau : l'accès est ouvert
  // Entrées de plus de 30 jours : retirées (soirées passées).
  for (const [k, v] of Object.entries(doc.evenements)) if (t0 - Date.parse(v.le || 0) > 30 * 864e5) delete doc.evenements[k];
  doc.maj = now.toISOString(); doc.dernier = bilan;
  if (F && ecrire && (appels || bilan.completees)) { try { mkdirSync(path.dirname(F), { recursive: true }); writeFileSync(F, `${JSON.stringify(doc, null, 1)}\n`); } catch { /* cache facultatif */ } }
  const aFaire = events.filter(aCompleter).length;
  if (aFaire) log(`Facebook (API officielle) : ${aFaire} soirée(s) à compléter, ${bilan.lus} lue(s), ${bilan.completees} complétée(s)${bilan.refus ? `, ${bilan.refus} refus` : ''}${!token ? ' (pas de jeton)' : accesBloque || doc.acces ? ` (accès refusé par Meta : ${String(doc.acces?.raison || '').slice(0, 120)})` : ''}.`);
  return { events: out, bilan, acces: doc.acces || null };
}
