// Extraction générique des événements contenus dans une page HTML.
// Shotgun et DICE sont des sites Next.js : les données sont présentes soit en
// schema.org (application/ld+json), soit dans le JSON de la page (__NEXT_DATA__,
// application/json, flux RSC self.__next_f). On parcourt tout ce JSON et on garde
// les objets qui ressemblent à un événement (un nom + une date de début).

import { dateParis } from './dates.mjs';
const EVENT_TYPES = /event$/i; // Event, MusicEvent, DanceEvent, SocialEvent…

export function extractEvents(html, { source, baseUrl }) {
  const blobs = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1];
    const body = m[2].trim();
    if (!body) continue;
    if (/application\/(ld\+)?json/i.test(attrs) || /id=["']__NEXT_DATA__["']/i.test(attrs)) {
      const j = safeJson(decodeEntities(body));
      if (j) blobs.push(j);
    } else if (body.includes('self.__next_f.push')) {
      for (const s of rscStrings(body)) blobs.push(...jsonFragments(s));
    } else if (/window\.__[A-Z_]+__\s*=/.test(body)) {
      const idx = body.indexOf('{');
      if (idx >= 0) {
        const j = safeJson(body.slice(idx).replace(/;\s*$/, ''));
        if (j) blobs.push(j);
      }
    }
  }

  const found = [];
  const seen = new WeakSet();
  const walk = (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 40 || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) { for (const x of node) walk(x, depth + 1); return; }
    const ev = toEvent(node, { source, baseUrl });
    if (ev) found.push(ev);
    for (const v of Object.values(node)) walk(v, depth + 1);
  };
  for (const b of blobs) walk(b, 0);
  const out = dedupe(found);
  // Panel tour 20 (lot données) : la description complète d'une page Eventbrite (modules de texte publics de la page, sans clé)
  // n'était lue que par l'API ; « Une soirée présentée par Reggae Lovers 06 » n'y figurait que là. Gardée à part (texte_complet),
  // pour créditer l'organisateur écrit (src/organisateur-texte.mjs), jamais affichée telle quelle. Page d'une seule soirée seulement.
  if (out.length === 1 && !out[0].texte_complet) { const t = texteCompletPage(blobs); if (t) out[0].texte_complet = t; }
  return out;
}

/** Texte complet d'une page d'événement (Eventbrite : structuredContent.modules de type « text »), balises retirées ; '' sinon. */
export function texteCompletPage(blobs = []) {
  const morceaux = [];
  const vus = new WeakSet();
  const cherche = (n, d) => {
    if (!n || typeof n !== 'object' || d > 40 || vus.has(n)) return;
    vus.add(n);
    if (Array.isArray(n)) { for (const x of n) cherche(x, d + 1); return; }
    const mods = n.structuredContent?.modules;
    if (Array.isArray(mods)) for (const m of mods) if (m?.type === 'text' && typeof m.text === 'string') morceaux.push(m.text);
    for (const v of Object.values(n)) cherche(v, d + 1);
  };
  for (const b of blobs) cherche(b, 0);
  const t = [...new Set(morceaux)].join('\n').replace(/<\/(?:p|div|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ');
  return decodeEntities(t).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, 3000);
}

function toEvent(o, { source, baseUrl }) {
  const type = [].concat(o['@type'] || []).join(' ');
  const isLd = EVENT_TYPES.test(type);
  const name = str(o.name) || str(o.title) || str(o.eventName);
  if (!name || name.length > 200) return null;

  const start = date(
    o.startDate, o.start_date, o.startTime, o.start_time, o.startsAt, o.starts_at, o.beginAt, o.begin_at,
    o.dates?.event_start_date, o.dates?.start, o.date?.start, o.eventStartDate, o.date
  );
  if (!start) return null;
  // Sans @type schema.org, on exige un indice supplémentaire d'événement pour éviter les faux positifs.
  const hasHint = isLd || o.venue || o.venues || o.location || o.lineup || o.dates || o.slug || o.perm_name || o.ticketing || o.price;
  if (!hasHint) return null;

  const end = date(o.endDate, o.end_date, o.endTime, o.end_time, o.endsAt, o.ends_at, o.dates?.event_end_date, o.date?.end);

  const venueObj = first(o.location, o.venue, Array.isArray(o.venues) ? o.venues[0] : o.venues, o.place);
  const venue = typeof venueObj === 'string' ? venueObj : str(venueObj?.name) || str(venueObj?.title) || '';
  const addr = venueObj && typeof venueObj === 'object' ? venueObj.address : null;
  const city = str(o.city?.name) || str(o.city) || str(venueObj?.city?.name) || str(venueObj?.city) ||
    (typeof addr === 'string' ? addr : str(addr?.addressLocality)) || str(o.geolocation?.city) || '';
  const address = typeof addr === 'string' ? addr : [str(addr?.streetAddress), str(addr?.postalCode), str(addr?.addressLocality)].filter(Boolean).join(' ');

  let url = str(o.url) || str(o.link) || str(o.permalink) || '';
  if (!url && o.perm_name) url = `https://dice.fm/event/${o.perm_name}`;
  if (!url && o.slug && source === 'shotgun') url = `https://shotgun.live/fr/events/${o.slug}`;
  if (url && !/^https?:/i.test(url)) { try { url = new URL(url, baseUrl).href; } catch { url = ''; } }

  const image = img(o.image) || img(o.images) || img(o.coverUrl) || img(o.cover) || img(o.cover_image) ||
    img(o.flyer) || img(o.event_images) || img(o.picture) || img(o.imageUrl) || '';

  const price = priceOf(o);
  const tags = tagsOf(o);
  // Panel tour 19 (Twiga sur Xceed : « Notre équipe s'engage à » coupé en plein milieu) : coupe propre, sur une fin de phrase.
  const description = coupePropre(clean(str(o.description) || str(o.about) || str(o.summary)), 600);
  // Panel tour 19 (lot données) : organisateur et artistes donnés par la billetterie elle-même (schema.org organizer / performer,
  // Xceed : « Twiga Monte Carlo », Francis Key). Jamais la billetterie comme organisateur ; rien de deviné.
  const organisateur = nomOrganisateurSource(first(o.organizer, o.organiser, Array.isArray(o.organizers) ? o.organizers[0] : o.organizers, o.promoter, Array.isArray(o.promoters) ? o.promoters[0] : undefined));
  const artistes = isLd ? artistesSource(o.performer ?? o.performers, name) : [];

  const popularite = num(o.interestedCount ?? o.interested_count ?? o.attendeesCount ?? o.attendees_count ?? o.goingCount ?? o.going_count ??
    o.likesCount ?? o.likes_count ?? o.favouritesCount ?? o.favourites_count ?? o.followersCount ?? o.ticketsSold ?? o.tickets_sold ?? o.savesCount);

  const disponibilite = disponibiliteOf(o);
  const vente_debut = venteDebutOf(o);
  return { source, name: clean(name), start, end, venue: clean(venue), city: clean(city), address: clean(address), url, image: bigImage(image), price, tags, description, popularite, ...(disponibilite ? { disponibilite } : {}), ...(vente_debut ? { vente_debut } : {}), ...(organisateur ? { organisateur } : {}), ...(artistes.length ? { artistes } : {}) };
}

/** Texte coupé à `max` caractères sur une fin de phrase (sinon sur un espace, avec « … ») : jamais en plein mot. */
export function coupePropre(t, max = 600) {
  const x = String(t || '');
  if (x.length <= max) return x;
  const c = x.slice(0, max + 1);
  const fin = Math.max(...['. ', '! ', '? ', '… '].map((p) => c.lastIndexOf(p)));
  if (fin >= Math.min(120, max / 3)) return c.slice(0, fin + 1).trim();
  const esp = c.lastIndexOf(' ');
  return `${(esp > 0 ? c.slice(0, esp) : x.slice(0, max)).replace(/[\s,;:–—-]+$/, '')}…`;
}
// Billetteries, agendas (« Agenda Cote d'Azur (06) » de sortir06.fr, veille du 14/12/2026) et intitulés génériques : jamais crédités comme organisateur.
const PAS_ORGANISATEUR = /^(?:xceed|shotgun|dice|eventbrite|ticketmaster|live nation|fnac(?: spectacles)?|see ?tickets|weezevent|billetweb|resident advisor|ra|allevents|infoconcert|bizouk|festik|helloasso|yurplan|fever|digitick|tickeasy|promoter|promoteur|organizer|organiser|organisateur|unknown|inconnu|n\/a|-+|agendas?\b.*)$/i;
/** Nom d'organisateur donné par la source (objet schema.org ou texte), '' s'il est vide, générique ou une billetterie. */
export function nomOrganisateurSource(v) {
  const n = clean(typeof v === 'string' ? v : str(v?.name) || str(v?.title) || str(v?.displayName));
  return n.length >= 2 && n.length <= 60 && !PAS_ORGANISATEUR.test(n) && /\p{L}/u.test(n) ? n : '';
}
const TYPES_SCHEMA = /^(?:thing|organi[sz]ation|person|musicgroup|performinggroup|dancegroup|theatergroup|place|event|localbusiness)$/i;
const TYPES_ARTISTE = /^(?:person|musicgroup|performinggroup|dancegroup|theatergroup)$/i;
/** Artistes donnés par la billetterie (performer schema.org) : personnes ou groupes nommés, au plus 10 ; jamais le titre de la soirée. */
export function artistesSource(v, titre = '') {
  const cle = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
  const out = [];
  for (const p of [].concat(v || [])) {
    const type = typeof p === 'object' && p ? [].concat(p['@type'] || []).join(' ') : '';
    if (type && !type.split(/\s+/).some((x) => TYPES_ARTISTE.test(x))) continue;
    const n = clean(typeof p === 'string' ? p : str(p?.name));
    // Contrôle terrain du 12/12/2026 : nouvelle-vague.com écrit « performer »: "Organization" (un nom de type schema.org, pas un artiste).
    if (TYPES_SCHEMA.test(n)) continue;
    if (n.length < 2 || n.length > 60 || cle(n) === cle(titre) || out.some((x) => cle(x) === cle(n))) continue;
    out.push(n);
  }
  return out.slice(0, 10);
}

// Styles musicaux / catégories (Shotgun : tags, genres ; DICE : genre_tags, tags…)
function tagsOf(o) {
  const out = new Set();
  for (const k of ['tags', 'genres', 'genre_tags', 'genreTags', 'musicGenres', 'musicGenre', 'genre', 'keywords', 'categories', 'category', 'type_tags']) {
    for (const t of [].concat(o[k] || [])) {
      const v = typeof t === 'string' ? t : str(t?.name) || str(t?.title) || str(t?.label) || str(t?.value);
      if (v) v.split(/[,;|]/).forEach((x) => x.trim() && out.add(clean(x).toLowerCase()));
    }
  }
  return [...out].slice(0, 15);
}

// Offres schema.org (09/12/2026, panel tour 10 : Xceed liste d'abord les tables à 300 €, le billet d'entrée à 40 € est plus loin) :
// le prix est le plus bas des offres encore en vente (toutes si aucune ne dit sa disponibilité, ou si toutes sont épuisées) ;
// un 0 € (invitation, liste) ne compte que s'il n'y a aucun prix payant.
const offresLd = (o) => [].concat(o.offers || []).flatMap((x) => (x && typeof x === 'object' && x.offers ? [x, ...[].concat(x.offers)] : [x])).filter((x) => x && typeof x === 'object');
const dispo = (x) => String(x?.availability || '').replace(/^https?:\/\/schema\.org\//i, '').toLowerCase();
/** Disponibilité donnée par la billetterie (champ availability des offres), sinon '' (jamais supposée). */
export function disponibiliteOf(o) {
  const d = offresLd(o).map(dispo).filter(Boolean);
  if (!d.length) return '';
  if (d.some((x) => /^(instock|limitedavailability|onlineonly|instoreonly)$/.test(x))) return 'en_vente';
  if (d.some((x) => /^(preorder|presale)$/.test(x))) return 'bientot';
  return d.every((x) => x === 'soldout') ? 'complet' : '';
}
// Search Console (24/12/2026, « validFrom manquant dans offers ») : début des ventes publié par la billetterie (offers.validFrom,
// le plus tôt des offres d'entrée), jamais supposé.
export function venteDebutOf(o) {
  const d = offresLd(o).filter(offreEntree).map((x) => String(x.validFrom || '').trim()).filter((v) => /^\d{4}-\d{2}-\d{2}/.test(v) && !isNaN(Date.parse(v)));
  return d.length ? d.sort((a, b) => Date.parse(a) - Date.parse(b))[0] : '';
}
// Contrôle terrain du 24/12/2026 (F-04, Xmas After Christmas sur Bizouk : seule offre « Repas » à 20,99 €) : une offre de repas,
// de parking ou de vestiaire n'est pas une entrée ; si la page ne vend que cela, le prix d'entrée reste inconnu.
const PAS_ENTREE = /\brepas\b|d[iî]ner|\bmenu|restauration|couscous|buffet|parking|vestiaire|navette/i;
const offreEntree = (x) => !PAS_ENTREE.test(String(x?.name || '')) || /entr[ée]e|soir[ée]e|\+|inclus|compris/i.test(String(x?.name || ''));
function priceOf(o) {
  const tout = offresLd(o), offers = tout.filter(offreEntree);
  if (tout.length && !offers.length) return null;
  const avecPrix = offers.map((x) => ({ p: num(x.lowPrice ?? x.price), d: dispo(x) })).filter((x) => x.p != null && x.p >= 0);
  if (avecPrix.length) {
    const enVente = avecPrix.filter((x) => x.d !== 'soldout');
    const l = (enVente.length ? enVente : avecPrix).map((x) => x.p);
    const payants = l.filter((x) => x > 0);
    return payants.length ? Math.min(...payants) : 0;
  }
  const p = o.price;
  if (p && typeof p === 'object') {
    const a = num(p.amount ?? p.amount_from ?? p.value ?? p.min);
    if (a != null) return a > 500 && Number.isInteger(a) ? a / 100 : a; // DICE : centimes
  }
  return num(o.price ?? o.minPrice ?? o.lowestPrice ?? o.priceFrom);
}

// --- utilitaires -----------------------------------------------------------

function str(v) { return typeof v === 'string' && v.trim() ? v.trim() : ''; }
function first(...xs) { return xs.find((x) => x != null && x !== ''); }
function num(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
// Veille du 14/12/2026 : entités numériques des sites WordPress (« Cote d&#039;Azur », « Carmen &#8211; ») et entités nommées
// courantes décodées dans les textes (nom, lieu, organisateur…) ; un caractère de contrôle devient une espace.
const ENTITES_TEXTE = { nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', apos: "'", eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ecirc: 'ê', ocirc: 'ô', euro: '€' };
export function decoderTexte(s) {
  let t = decodeEntities(String(s || ''));
  for (let i = 0; i < 2 && /&(?:#\d+|#x[0-9a-f]+|[a-z]+);/i.test(t); i++) {
    t = t.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, c) => {
      if (c[0] !== '#') { const v = ENTITES_TEXTE[c.toLowerCase()] ?? { amp: '&', quot: '"', lt: '<', gt: '>' }[c.toLowerCase()]; return v ?? m; }
      const n = c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : Number(c.slice(1));
      return !Number.isFinite(n) || n > 0x10ffff ? m : n < 32 ? ' ' : String.fromCodePoint(n);
    });
  }
  return t;
}
function clean(s) { return decoderTexte(s).replace(/\s+/g, ' ').trim(); }

function date(...cands) {
  for (const c of cands) {
    if (c == null || c === '') continue;
    let d;
    if (typeof c === 'number') d = new Date(c < 1e12 ? c * 1000 : c);
    // Heure sans fuseau (JSON-LD de certains sites) : heure de Paris, pas celle du serveur. Date seule : inchangée
    // (minuit UTC sert de repère « heure inconnue » à la lecture Eventbrite).
    else if (typeof c === 'string' && /\d{4}-\d{2}-\d{2}/.test(c)) d = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(c.trim()) ? dateParis(c) : new Date(c);
    else continue;
    if (!isNaN(d)) return d.toISOString();
  }
  return null;
}

function img(v) {
  if (!v) return '';
  if (typeof v === 'string') return /^https?:\/\//.test(v) ? v : '';
  if (Array.isArray(v)) { for (const x of v) { const u = img(x); if (u) return u; } return ''; }
  if (typeof v === 'object') {
    return img(v.url) || img(v.contentUrl) || img(v.square) || img(v.portrait) || img(v.landscape) ||
      img(v.original) || img(v.large) || img(v.src) || img(v.image) || '';
  }
  return '';
}

// Affiche en grande taille : les CDN (imgix, Cloudinary…) redimensionnent via l'URL.
export function bigImage(u) {
  if (!u) return u;
  try {
    const url = new URL(u);
    for (const k of ['w', 'width']) if (url.searchParams.has(k) && +url.searchParams.get(k) < 1080) url.searchParams.set(k, '1080');
    for (const k of ['h', 'height']) if (url.searchParams.has(k)) url.searchParams.delete(k);
    return url.href.replace(/\/w_\d{2,3},/, '/w_1080,').replace(/\/c_fill,h_\d+,w_\d+/, '/c_limit,w_1080');
  } catch { return u; }
}

function safeJson(s) { try { return JSON.parse(s); } catch { return null; } }

function decodeEntities(s) {
  return s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

// Flux RSC de Next.js : self.__next_f.push([1,"...chaîne JS échappée..."])
function rscStrings(body) {
  const out = [];
  for (const m of body.matchAll(/self\.__next_f\.push\(\[\s*\d+\s*,\s*("(?:[^"\\]|\\.)*")\s*\]\)/g)) {
    const s = safeJson(m[1]);
    if (typeof s === 'string') out.push(s);
  }
  return out;
}

// Extrait les objets/tableaux JSON valides contenus dans une chaîne quelconque.
export function jsonFragments(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '{' || c === '[') {
      const end = matchBracket(s, i);
      if (end > i) {
        const j = safeJson(s.slice(i, end + 1));
        if (j && typeof j === 'object') { out.push(j); i = end + 1; continue; }
      }
    }
    i++;
  }
  return out;
}

function matchBracket(s, start) {
  const stack = [];
  let inStr = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === '\\') i++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') stack.push(c);
    else if (c === '}' || c === ']') {
      const o = stack.pop();
      if ((c === '}' && o !== '{') || (c === ']' && o !== '[')) return -1;
      if (!stack.length) return i;
    }
  }
  return -1;
}

// Même annonce sous deux titres (23/11/2026 : « HBR Book Webinar » et « HBR Press Webinar ») : même heure de début et
// même image (adresse sans ses paramètres de recadrage) = un seul événement.
const cleImage = (e) => (e.image && e.start ? `${e.start}|${String(e.image).replace(/^https?:\/\//, '').split('?')[0]}` : '');
const agregateur = (e) => /^(?:allevents|infoconcert)/i.test(String(e?.source || '')) || /allevents\.in|infoconcert\.com/i.test(String(e?.url || ''));
export function dedupe(events) {
  const map = new Map(), parImage = new Map();
  for (const e of events) {
    const k = keyOf(e);
    const ki = cleImage(e);
    const prev = map.get(k) || (ki && parImage.get(ki));
    if (!prev && ki) parImage.set(ki, e);
    if (!prev) { map.set(k, e); continue; }
    // Contrôle terrain du 19/12/2026 (F-01, XMASROC : l'annonce Allevents, lue en premier, gardait son lien ; le lien Eventbrite de la
    // billetterie était perdu et la soirée sortait de l'agenda, « seule source : un agrégateur ») : la billetterie passe devant l'agrégateur.
    if (agregateur(prev) && !agregateur(e)) { const p0 = { ...prev }; for (const f of Object.keys(p0)) delete prev[f]; Object.assign(prev, e); for (const f of Object.keys(p0)) if (!prev[f] && p0[f]) prev[f] = p0[f]; if (p0.tags?.length) prev.tags = [...new Set([...(e.tags || []), ...p0.tags])]; if (p0.source !== e.source && !prev.sources) prev.sources = [e.source, p0.source]; continue; }
    // On fusionne en gardant les champs renseignés.
    // Contrôle terrain du 26/12/2026 (Nouvel An du High Club : la billetterie Xceed ne donne aucun style ; les étiquettes écrites par
    // la recherche web, « techno, afro… », passaient pour celles de la billetterie et la soirée sortait dans le filtre Techno) : des
    // étiquettes de la recherche web ne s'ajoutent jamais à celles d'une billetterie, et gardent leur marque `styles_web` sinon.
    const web = (x) => x.styles_web === true || (x.source === 'web' && !x.manuel && x.styles_web !== false), wp = web(prev), we = web(e);
    for (const f of Object.keys(e)) if (!prev[f] && e[f] && f !== 'styles_web') prev[f] = e[f];
    if (e.tags?.length && wp === we) prev.tags = [...new Set([...(prev.tags || []), ...e.tags])];
    else if (e.tags?.length && !we) { prev.tags = [...e.tags]; if (prev.source === 'web') prev.styles_web = false; else delete prev.styles_web; }
    else if (e.tags?.length && !prev.tags?.length) { prev.tags = [...e.tags]; prev.styles_web = true; }
    if (prev.source !== e.source && !prev.sources) prev.sources = [prev.source, e.source];
  }
  return [...map.values()];
}

export function keyOf(e) {
  const n = e.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 40);
  return `${n}|${e.start.slice(0, 10)}`;
}
