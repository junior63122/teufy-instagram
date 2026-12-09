// Images officielles des festivals du guide (panel tour 13, 09/12/2026 : festivals affichés en texte seul). Sans IA.
// Pour chaque festival de contenus/festivals.json qui a son propre site officiel (pas une page Shotgun, Linktree ni l'accueil
// d'un groupe) : on lit robots.txt (refus = on n'y va pas), puis la page d'accueil, et on garde son image de partage
// officielle (balise og:image). Rien n'est deviné : pas d'og:image, pas d'image. Jamais de contournement d'anti-robot
// (réponse 403 / 429 / 503 ou page de défi : on s'arrête là).
// Usage : node outils/images-festivals.mjs  (écrit image, image_source et image_le dans contenus/festivals.json)
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FICHIER = path.join(ROOT, 'contenus', 'festivals.json');
const UA = 'Mozilla/5.0 (compatible; TeufyBot/1.0; +https://teufyparty.com/)';
// Sites qui ne sont pas le site officiel du festival lui-même.
const PAS_OFFICIEL = /(^|\.)(shotgun\.live|linktr\.ee|instagram\.com|facebook\.com|montecarlosbm\.com|allevents\.in|eventbrite\.[a-z.]+|ticketmaster\.[a-z.]+|fnacspectacles\.com|dice\.fm)$/i;

/** Le site est-il le site officiel du festival (et pas une billetterie, un réseau social ou un groupe) ? */
export function siteOfficiel(u) {
  try { const h = new URL(u).hostname.replace(/^www\./, '').toLowerCase(); return /^https?:$/.test(new URL(u).protocol) && !PAS_OFFICIEL.test(h); } catch { return false; }
}

/** robots.txt autorise-t-il `chemin` pour un robot quelconque (groupe « * ») ? Règle la plus longue gagne, Allow à égalité. */
export function robotsAutorise(robots, chemin = '/') {
  const lignes = String(robots || '').split(/\r?\n/).map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean);
  let dansEtoile = false, enCours = false; const regles = [];
  for (const l of lignes) {
    const m = l.match(/^([a-z-]+)\s*:\s*(.*)$/i); if (!m) continue;
    const cle = m[1].toLowerCase(), val = m[2].trim();
    if (cle === 'user-agent') { if (!enCours) dansEtoile = false; enCours = true; if (val === '*') dansEtoile = true; continue; }
    enCours = false;
    if (dansEtoile && (cle === 'allow' || cle === 'disallow') && val) regles.push({ ok: cle === 'allow', motif: val });
  }
  const correspond = (motif) => new RegExp(`^${motif.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')}`).test(chemin);
  const touchees = regles.filter((r) => correspond(r.motif)).sort((a, b) => b.motif.length - a.motif.length || b.ok - a.ok);
  return touchees.length ? touchees[0].ok : true;
}

/** Image de partage officielle (og:image) d'une page, en adresse absolue https ; '' sinon. */
export function ogImage(html, base) {
  const s = String(html || '').slice(0, 400000);
  const m = s.match(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]*content=["']([^"']+)["']/i) || s.match(/<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image(?::secure_url)?["']/i);
  if (!m) return '';
  try { const u = new URL(m[1].replace(/&amp;/g, '&'), base); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
}

const PAGE_DEFI = /cf-chl|challenge-platform|captcha|access denied|attention required/i;
async function lire(u) {
  const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'fr' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  return { ok: r.ok, statut: r.status, texte: r.ok ? await r.text() : '' };
}

async function principal() {
  const d = JSON.parse(readFileSync(FICHIER, 'utf8'));
  let n = 0;
  for (const f of d.festivals || []) {
    if (!siteOfficiel(f.site)) { console.log(`- ${f.nom} : pas de site officiel propre (${f.site || 'aucun'})`); continue; }
    try {
      const site = new URL(f.site);
      const robots = await lire(`${site.origin}/robots.txt`).catch(() => ({ ok: false, statut: 0, texte: '' }));
      if (!robotsAutorise(robots.ok ? robots.texte : '', site.pathname || '/')) { console.log(`- ${f.nom} : robots.txt refuse, on n'y va pas`); continue; }
      const p = await lire(f.site);
      if (!p.ok || PAGE_DEFI.test(p.texte.slice(0, 5000))) { console.log(`- ${f.nom} : page refusée (${p.statut}), on n'insiste pas`); continue; }
      const img = ogImage(p.texte, f.site);
      if (!img) { console.log(`- ${f.nom} : pas d'image de partage officielle`); continue; }
      Object.assign(f, { image: img, image_source: f.site, image_le: new Date().toISOString().slice(0, 10) }); n++;
      console.log(`+ ${f.nom} : ${img}`);
    } catch (e) { console.log(`- ${f.nom} : ${String(e.message).slice(0, 80)}`); }
  }
  writeFileSync(FICHIER, JSON.stringify(d, null, 1) + '\n');
  console.log(`${n} image(s) officielle(s) de festival`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await principal();
