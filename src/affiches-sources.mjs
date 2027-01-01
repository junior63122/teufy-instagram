// Sources d'affiches officielles pour les soirées qui n'en ont pas (09/12/2026, directeur : « trouve des solutions pour
// augmenter le nombre »). Uniquement des sources lisibles honnêtement : la publication Instagram exacte qui annonce la
// soirée (API officielle), ou l'image de partage de la page officielle de la soirée. Jamais une billetterie qui refuse les
// robots (Shotgun, Ticketmaster), jamais une page d'accueil ou une page d'organisateur (image générique, pas l'affiche).

/** Code d'une publication Instagram (/p/XXX/, /reel/XXX/), sinon ''. */
export const codePost = (u) => String(u || '').match(/instagram\.com\/(?:[a-z0-9._]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,})/)?.[1] || '';
/** Codes des publications Instagram de la soirée (panel tour 11) : lien principal, lien vérifié, offres et liens des sources
 *  fusionnées (un reel du lieu gardé seulement en « lien_verifie » après la fusion n'était jamais cherché). */
export const codesPostsSoiree = (e = {}) => [...new Set([e.url, e.lien_verifie, ...(e.offres || []).map((o) => o?.url), ...(Array.isArray(e.doublons) ? e.doublons : [])].map(codePost).filter(Boolean))];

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

/** Image générique d'un site (logo, image de partage par défaut : « og-default.png » de l'agenda Bypass, 01/01/2027) : jamais l'affiche
 *  d'une soirée. */
export const imageGenerique = (u) => /logo|favicon|default|placeholder|share-default|opengraph-default/i.test(String(u || '').split(/[?#]/)[0]);

/** Pages citées comme source par plusieurs soirées de noms différents (page de liste d'un agenda, « bypass-app.com/soirees/techno ») :
 *  leur image de partage n'est l'affiche d'aucune d'elles (01/01/2027 : le logo de Bypass donné à Klofama et à Dub to Techno). */
export function pagesCommunes(evenements = []) {
  const noms = new Map();
  const cle = (n) => sansAccent(n).replace(/[^a-z0-9]+/g, ' ').trim();
  for (const e of evenements) {
    if (!e || !/^https?:\/\//.test(e.url || '')) continue;
    const u = String(e.url).replace(/[?#].*$/, '').replace(/\/+$/, '');
    noms.set(u, (noms.get(u) || new Set()).add(cle(e.name)));
  }
  return new Set([...noms].filter(([, n]) => n.size >= 2).map(([u]) => u));
}
export const pageCommune = (communes, u) => !!u && communes.has(String(u).replace(/[?#].*$/, '').replace(/\/+$/, ''));

/** Image de partage (og:image / twitter:image) de la page, en adresse absolue, sauf logo ou image par défaut. */
export function imageDePartage(html, base) {
  const m = String(html || '').match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]*content=["']([^"']+)["']/i)
    || String(html || '').match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["']/i);
  if (!m) return '';
  let u; try { u = new URL(m[1].replace(/&amp;/g, '&'), base).href; } catch { return ''; }
  if (!/^https?:/.test(u) || imageGenerique(u)) return '';
  return u;
}

/** Image d'un événement schema.org (JSON-LD) de la page dont le nom est celui de la soirée (09/12/2026, panel tour 9 : la page
 *  du Grimaldi Forum pour Dirty Deep n'a pas d'og:image mais donne l'image officielle dans ses données Event). */
export function imageEvenementJsonLd(html, nom, base) {
  for (const m of String(html || '').matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let d; try { d = JSON.parse(m[1].trim()); } catch { continue; }
    const liste = [d].flat().flatMap((x) => (x && x['@graph'] ? x['@graph'] : [x]));
    for (const x of liste) {
      if (!x || !/Event$/.test([x['@type']].flat().join(' ')) || !nomSurLaPage(x.name, nom)) continue;
      const img = [x.image].flat()[0], src = typeof img === 'string' ? img : img?.url;
      let u; try { u = new URL(String(src || ''), base).href; } catch { continue; }
      if (/^https?:/.test(u) && !/logo|favicon|default|placeholder/i.test(u)) return u;
    }
  }
  return '';
}

/** Soirée à (re)chercher : sans image, ou listée par la dernière construction comme encore sans affiche ni photo (son image
 *  avait été écartée : vignette floue, affiche d'une autre soirée). */
export function aChercher(e, sansImageSite = [], jour = (x) => String(x.start || '').slice(0, 10)) {
  if (!e.image) return true;
  return sansImageSite.some((x) => x && x.nom === e.name && x.jour === jour(e));
}
