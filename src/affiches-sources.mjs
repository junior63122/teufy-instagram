// Sources d'affiches officielles pour les soirées qui n'en ont pas (09/12/2026, directeur : « trouve des solutions pour
// augmenter le nombre »). Uniquement des sources lisibles honnêtement : la publication Instagram exacte qui annonce la
// soirée (API officielle), ou l'image de partage de la page officielle de la soirée. Jamais une billetterie qui refuse les
// robots (Shotgun, Ticketmaster), jamais une page d'accueil ou une page d'organisateur (image générique, pas l'affiche).

/** Code d'une publication Instagram (/p/XXX/, /reel/XXX/), sinon ''. */
export const codePost = (u) => String(u || '').match(/instagram\.com\/(?:[a-z0-9._]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,})/)?.[1] || '';

const REFUSENT_ROBOTS = /(^|\.)(shotgun\.(live|fr)|ticketmaster\.(fr|com)|instagram\.com|facebook\.com|fb\.me|linktr\.ee|tiktok\.com|google\.[a-z.]+)$/i;

/** Page propre à une soirée (pas un accueil ni une page de lieu ou d'organisateur), sur un site qui accepte d'être lu. */
export function pageEvenement(u) {
  let x; try { x = new URL(String(u || '')); } catch { return false; }
  if (!/^https?:$/.test(x.protocol) || REFUSENT_ROBOTS.test(x.hostname)) return false;
  const seg = x.pathname.split('/').filter(Boolean);
  if (!seg.length) return false;
  // Un chemin qui désigne un événement : /event/…, /evenement/…, /e/…, /fiche/…, /agenda/…, /manifestation/…, ou au moins 2 niveaux.
  return seg.length >= 2 || /event|evenement|manifestation|soiree|fiche|agenda|billet/i.test(seg[0]);
}

const sansAccent = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** La page nomme bien la soirée : au moins 60 % des mots de 3 lettres et plus de son nom. */
export function nomSurLaPage(html, nom) {
  const txt = sansAccent(html), mots = sansAccent(nom).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  return mots.length > 0 && mots.filter((w) => txt.includes(w)).length / mots.length >= 0.6;
}

/** Image de partage (og:image / twitter:image) de la page, en adresse absolue, sauf logo ou image par défaut. */
export function imageDePartage(html, base) {
  const m = String(html || '').match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]*content=["']([^"']+)["']/i)
    || String(html || '').match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["']/i);
  if (!m) return '';
  let u; try { u = new URL(m[1].replace(/&amp;/g, '&'), base).href; } catch { return ''; }
  if (!/^https?:/.test(u) || /logo|favicon|default|placeholder|share-default|opengraph-default/i.test(u)) return '';
  return u;
}
