// Billetteries par leurs API officielles (22/11/2026, directeur : « trouve une solution pour vraiment avoir toutes les soirées
// de la Côte automatiquement, comme avant mais encore mieux »). Eventbrite et Shotgun bloquent désormais la lecture de leurs
// pages par nos robots : on ne contourne pas un blocage, on passe par les accès officiels et gratuits.
//
// - Eventbrite : API officielle (jeton personnel gratuit, secret EVENTBRITE_TOKEN). La recherche publique n'existe plus dans
//   l'API, mais « les événements d'un organisateur » oui : on retrouve les organisateurs de la Côte à partir des soirées déjà
//   vues (contenus/eventbrite-pages.json) et de celles trouvées par la recherche web, puis on lit leurs prochaines soirées.
// - Ticketmaster : API « Discovery » officielle (clé gratuite, secret TICKETMASTER_KEY) : concerts, festivals et soirées
//   autour de Nice et de Toulon (Nikaïa, Zénith, Palais des Festivals…).
// Sans clé : la source est simplement sautée (rien n'est inventé). Relevé gardé 6 h (contenus/api-billetteries.json).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { organisateursDuTexte } from './organisateur-texte.mjs';
import { coupePropre } from './extract.mjs';

const lire = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Zones Ticketmaster (22/11/2026, directeur : « ce n'est pas que la Côte d'Azur, mais aussi les grandes villes ») : la Côte, l'Occitanie et
// les grandes villes de la rubrique France ; seulement la musique (concerts, festivals, soirées), pas le sport ni le théâtre.
const ZONES = [
  { nom: 'Nice', latlong: '43.70,7.26', rayon: 45 }, { nom: 'Toulon', latlong: '43.20,6.05', rayon: 40 }, { nom: 'Fréjus', latlong: '43.43,6.74', rayon: 25 },
  { nom: 'Montpellier', latlong: '43.61,3.88', rayon: 30 }, { nom: 'Toulouse', latlong: '43.60,1.44', rayon: 30 }, { nom: 'Nîmes', latlong: '43.84,4.36', rayon: 20 }, { nom: 'Perpignan', latlong: '42.70,2.90', rayon: 25 },
  { nom: 'Paris', latlong: '48.86,2.35', rayon: 15 }, { nom: 'Lyon', latlong: '45.76,4.84', rayon: 20 }, { nom: 'Marseille', latlong: '43.30,5.37', rayon: 20 },
  { nom: 'Bordeaux', latlong: '44.84,-0.58', rayon: 20 }, { nom: 'Lille', latlong: '50.63,3.06', rayon: 20 }, { nom: 'Nantes', latlong: '47.22,-1.55', rayon: 20 },
  { nom: 'Strasbourg', latlong: '48.58,7.75', rayon: 20 }, { nom: 'Rennes', latlong: '48.11,-1.68', rayon: 20 }, { nom: 'Grenoble', latlong: '45.19,5.72', rayon: 20 }, { nom: 'Aix-en-Provence', latlong: '43.53,5.45', rayon: 15 },
];

async function json(url, opts = {}) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(25000) });
  if (r.status === 429) { await attendre(5000); const r2 = await fetch(url, { ...opts, signal: AbortSignal.timeout(25000) }); if (!r2.ok) throw new Error(`HTTP ${r2.status}`); return r2.json(); }
  if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error(`HTTP ${r.status}${t ? ` ${t.replace(/\s+/g, ' ').slice(0, 160)}` : ''}`); }
  return r.json();
}

/** Identifiant d'événement Eventbrite tiré d'une adresse de page (…-tickets-1234567890). */
export const idEventbrite = (u) => (String(u || '').match(/eventbrite\.[a-z.]+\/e\/[^?#]*?-(\d{9,})(?:[/?#]|$)/) || [])[1] || null;

/** Événement Eventbrite (API v3, avec venue et prix) → format commun des soirées. */
export function depuisEventbrite(e) {
  const v = e.venue || {}, a = v.address || {};
  const prix = e.is_free ? 0 : e.ticket_availability?.minimum_ticket_price?.major_value != null ? Number(e.ticket_availability.minimum_ticket_price.major_value) : null;
  return { source: 'eventbrite', name: e.name?.text || '', start: e.start?.utc ? new Date(e.start.utc).toISOString() : null, end: e.end?.utc ? new Date(e.end.utc).toISOString() : '',
    venue: v.name || '', city: a.city || '', address: a.localized_address_display || [a.address_1, a.postal_code, a.city].filter(Boolean).join(', '),
    url: e.url || '', image: e.logo?.original?.url || e.logo?.url || '', price: prix, tags: [], description: coupePropre(e.summary || '', 400) /* panel tour 19 : jamais coupé en plein mot */, popularite: null, pays: a.country || '',
    // Panel tour 15 (lot données) : l'organisateur donné par la billetterie (son nom de compte Eventbrite), jamais deviné.
    organisateur: nomOrganisateurBilletterie(e.organizer?.name) };
}
/** Panel tour 16 (Roots Reggae Vibes : le compte Eventbrite est celui du bar, la page dit « Une soirée présentée par Reggae Lovers
 *  06 ») : organisateur écrit dans la description complète de la soirée (HTML d'Eventbrite), '' si rien de sûr. Sans IA. */
export function organisateurDeLaDescription(html) {
  const t = String(html || '').replace(/<br\s*\/?>|<\/p>|<\/li>|<\/h\d>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/[ \t]+/g, ' ');
  return organisateursDuTexte(t)[0] || '';
}
/** Nom d'organisateur donné par une billetterie, gardé s'il est propre (pas un intitulé générique de la billetterie). */
export function nomOrganisateurBilletterie(n) {
  const x = String(n || '').replace(/\s+/g, ' ').trim();
  if (x.length < 2 || x.length > 60) return '';
  if (/^(?:promoter|promoteur|organizer|organisateur|organiser|unknown|inconnu|n\/a|ticketmaster|eventbrite|live nation|-+)$/i.test(x)) return '';
  return x;
}

/** Événement Ticketmaster Discovery v2 → format commun. */
export function depuisTicketmaster(e) {
  const v = e._embedded?.venues?.[0] || {};
  const img = [...(e.images || [])].sort((x, y) => (y.width || 0) - (x.width || 0))[0];
  const g = (e.classifications || []).flatMap((c) => [c.genre?.name, c.subGenre?.name]).filter((x) => x && x !== 'Undefined');
  const start = e.dates?.start?.dateTime || (e.dates?.start?.localDate && e.dates?.start?.localTime ? `${e.dates.start.localDate}T${e.dates.start.localTime}+01:00` : null);
  return { source: 'ticketmaster', name: e.name || '', start: start ? new Date(start).toISOString() : null, end: '', venue: v.name || '', city: v.city?.name || '',
    address: [v.address?.line1, v.postalCode, v.city?.name].filter(Boolean).join(', '), url: e.url || '', image: img?.url || '',
    price: e.priceRanges?.[0]?.min ?? null, tags: [...new Set(g)].slice(0, 4), description: '', popularite: null, pays: v.country?.countryCode || '',
    organisateur: nomOrganisateurBilletterie(e.promoter?.name || e.promoters?.[0]?.name) }; // producteur donné par Ticketmaster (panel tour 15)
}

async function eventbrite({ root, token, log, villes }) {
  // Seulement des soirées (pas d'ateliers, conférences, stand-up…) : mêmes règles que pour les pages des billetteries.
  const { PAS_SOIREE, EST_SOIREE } = await import('./recherche.mjs');
  // 22/11/2026 (directeur : « ces soirées correspondent à Teufy, Teufy est aussi pour les touristes, d'où le multilingue ») : bar
  // crawls, pub crawls, speakeasy, soirées entre filles sont gardés ; seuls les événements qui ne sont pas des soirées sont écartés
  // (vente privée, lancement de produit en magasin).
  const HORS_SUJET = /black friday|vente priv|optique|leica|\bsoldes\b|portes ouvertes/i;
  const soiree = (t) => EST_SOIREE.test(t) && !PAS_SOIREE.test(t) && !HORS_SUJET.test(t);
  const H = { headers: { authorization: `Bearer ${token}` } };
  const etat = lire(path.join(root, 'contenus', 'eventbrite-organisateurs.json'), { organisateurs: {}, evenements_vus: {} });
  // 1. Organisateurs : à partir des soirées Eventbrite déjà connues (pages lues avant le blocage + recherche web).
  const urls = [...Object.keys(lire(path.join(root, 'contenus', 'eventbrite-pages.json'), {})),
    ...['evenements-web.json', 'evenements-france.json', 'evenements-occitanie.json'].flatMap((f) => (lire(path.join(root, f), {}).evenements || []).map((e) => e.url))];
  let lus = 0;
  for (const id of [...new Set(urls.map(idEventbrite).filter(Boolean))]) {
    if (etat.evenements_vus[id] || lus >= 120) continue;
    try { const e = await json(`https://www.eventbriteapi.com/v3/events/${id}/`, H); if (e.organizer_id) etat.organisateurs[e.organizer_id] ||= { depuis: id, le: new Date().toISOString() }; etat.evenements_vus[id] = new Date().toISOString(); }
    catch (err) {
      // Jeton refusé : on s'arrête et on le dit (avant : erreur avalée, « 0 organisateur » sans explication).
      if (/HTTP 40[13]/.test(err.message)) throw new Error(`Eventbrite : jeton refusé (${err.message}) : vérifier le « Private token » dans le secret EVENTBRITE_TOKEN`);
      if (/HTTP 404/.test(err.message)) etat.evenements_vus[id] = new Date().toISOString(); // soirée supprimée : inutile de réessayer
      else log(`  Eventbrite (API) : soirée ${id} illisible (${err.message})`);
    }
    lus++; await attendre(250);
  }
  // 2. Prochaines soirées de chaque organisateur, gardées si elles sont dans nos villes.
  const sortie = [], ecartees = [];
  let recues = 0, erreurs = 0;
  for (const org of Object.keys(etat.organisateurs)) {
    try {
      // 22/11/2026 : « HTTP 400 » pour tous les organisateurs avec la requête complète → repli sur la requête la plus simple.
      const base = `https://www.eventbriteapi.com/v3/organizers/${org}/events/`;
      // Nom de l'organisateur (panel tour 15) : lu une fois sur son compte Eventbrite, gardé dans contenus/eventbrite-organisateurs.json.
      if (!etat.organisateurs[org].nom) { try { const o = await json(`https://www.eventbriteapi.com/v3/organizers/${org}/`, H); if (o?.name) etat.organisateurs[org].nom = String(o.name).slice(0, 80); } catch { /* sans nom : rien d'inventé */ } }
      const r = await json(`${base}?status=live&expand=venue,ticket_availability`, H).catch((err) => (/HTTP 400/.test(err.message) ? json(`${base}?expand=venue`, H) : Promise.reject(err)))
        .catch((err) => (/HTTP 400/.test(err.message) ? json(base, H) : Promise.reject(err)));
      for (const e of r.events || []) { recues++; const x = depuisEventbrite(e); x.organisateur ||= nomOrganisateurBilletterie(etat.organisateurs[org].nom); if (x.start && Date.parse(x.start) > Date.now() - 6 * 3600e3 && ['FR', 'MC'].includes(x.pays) && villes(x) && soiree(`${x.name} ${x.description}`)) sortie.push(x); else ecartees.push(`${x.name.slice(0, 40)} (${x.city || x.venue || 'lieu inconnu'})`); }
    } catch (err) { if (/HTTP 40[13]/.test(err.message)) throw new Error(`Eventbrite : jeton refusé (${err.message})`); erreurs++; if (erreurs <= 3) log(`  Eventbrite (API) : organisateur ${org} illisible (${err.message})`); }
    await attendre(250);
  }
  // 22/11/2026 : premier essai « 34 organisateurs, 0 soirée » sans explication : on dit ce qui est reçu et écarté.
  log(`  Eventbrite (API) : ${recues} soirée(s) reçue(s), ${ecartees.length} hors de nos villes${ecartees.length ? ` (ex. ${ecartees.slice(0, 5).join(' ; ')})` : ''}, ${erreurs} organisateur(s) illisible(s).`);
  // Soirée répétée (ex. un bar crawl deux fois par semaine) : ses 3 prochaines dates seulement, pour ne pas inonder l'agenda.
  sortie.sort((x, y) => x.start.localeCompare(y.start));
  const parNom = {};
  const garde = sortie.filter((x) => { const k = `${x.name.toLowerCase().replace(/\s+/g, ' ').trim()}|${x.venue}`; parNom[k] = (parNom[k] || 0) + 1; return parNom[k] <= 3; });
  sortie.length = 0; sortie.push(...garde);
  // Panel tour 16 : l'organisateur écrit dans la description complète (« présentée par X », « X présente ») passe devant le nom du
  // compte Eventbrite (souvent le lieu). Une lecture par soirée gardée, 60 au plus par passage.
  for (const x of sortie.slice(0, 60)) {
    const id = idEventbrite(x.url); if (!id) continue;
    try { const d = await json(`https://www.eventbriteapi.com/v3/events/${id}/description/`, H); const n = organisateurDeLaDescription(d?.description); if (n) x.organisateur = n; } catch { /* description illisible : rien d'inventé */ }
    await attendre(250);
  }
  writeFileSync(path.join(root, 'contenus', 'eventbrite-organisateurs.json'), JSON.stringify(etat, null, 1) + '\n');
  log(`  Eventbrite (API) : ${Object.keys(etat.organisateurs).length} organisateur(s), ${sortie.length} soirée(s) dans nos villes.`);
  return sortie;
}

async function ticketmaster({ key, log, villes }) {
  const sortie = [], debut = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  for (const z of ZONES) {
    for (let page = 0; page < 3; page++) {
      const u = new URL('https://app.ticketmaster.com/discovery/v2/events.json');
      for (const [k, v] of Object.entries({ apikey: key, latlong: z.latlong, radius: z.rayon, unit: 'km', locale: '*', size: 100, page, sort: 'date,asc', startDateTime: debut, classificationName: 'Music' })) u.searchParams.set(k, v);
      const r = await json(u.href);
      for (const e of r._embedded?.events || []) { const x = depuisTicketmaster(e); if (x.start && ['FR', 'MC'].includes(x.pays) && villes(x)) sortie.push(x); }
      if ((r.page?.totalPages ?? 1) <= page + 1) break;
      await attendre(300);
    }
  }
  log(`  Ticketmaster (API) : ${sortie.length} événement(s) dans nos villes.`);
  return sortie;
}

/** Soirées des API officielles (relevé gardé 6 h). `villes(e)` : vrai si la soirée est dans une zone couverte par le site
 *  (Côte d'Azur, Occitanie, grandes villes) ; le rangement par rubrique se fait ensuite (sources.mjs et run.mjs). */
export async function lireApiBilletteries({ root, log = console.log, villes = () => true, now = Date.now() } = {}) {
  const f = path.join(root, 'contenus', 'api-billetteries.json');
  const cache = lire(f, {});
  if (cache.maj && now - Date.parse(cache.maj) < 6 * 3600e3) return { evenements: cache.evenements || [], rapport: cache.rapport || [] };
  const rapport = [], evenements = [];
  for (const [nom, cle, fn] of [['eventbrite', process.env.EVENTBRITE_TOKEN, (k) => eventbrite({ root, token: k, log, villes })], ['ticketmaster', process.env.TICKETMASTER_KEY, (k) => ticketmaster({ key: k, log, villes })]]) {
    if (!cle) { rapport.push({ source: `${nom}-api`, erreur: 'pas de clé (secret à ajouter)' }); continue; }
    try { const ev = await fn(cle); evenements.push(...ev); rapport.push({ source: `${nom}-api`, evenements: ev.length }); }
    catch (err) { rapport.push({ source: `${nom}-api`, erreur: String(err.message).slice(0, 160) }); evenements.push(...(cache.evenements || []).filter((e) => e.source === nom)); }
  }
  // Une clé présente mais refusée ou une panne : nouvel essai dans 30 min (et non 6 h), pour qu'une clé corrigée serve vite.
  const panne = rapport.some((r) => r.erreur && !/pas de clé/.test(r.erreur));
  const maj = new Date(panne ? now - 5.5 * 3600e3 : now).toISOString();
  writeFileSync(f, JSON.stringify({ maj, evenements, rapport }, null, 1) + '\n');
  return { evenements, rapport };
}
