// Ingénieurs sources (directeur, 11/12/2026 : « tu dois créer des développeurs et des ingénieurs qui ont pour but de toujours
// trouver de nouvelles façons d'obtenir de nouvelles sources de soirées en plus, sans que j'aie besoin d'intervenir ! »).
//
// Gratuit, sans IA : à chaque passage quotidien (robot « Veille technique »), les ingénieurs de l'équipe (personnages simulés,
// pôle « ingenierie » d'equipe/effectif.json) cherchent des candidats et les testent :
//   - sites des organisateurs (lien du compte Instagram suivi, contenus/comptes-verifies.json) ;
//   - sites des lieux pas encore lus (contenus/lieux-osm.json, hors lieux déjà lus par src/sites-clubs.mjs) ;
//   - billetteries ou sites cités dans les fiches déjà collectées dont le domaine est inconnu de config.json `sources` ;
//   - pages « agenda » trouvées par le moteur de recherche gratuit Tavily, seulement si sa clé est présente.
// Test de chaque candidat : robots.txt respecté (robot honnête TeufyBot), page lisible, soirées extraites (schema.org Event ou
// données de la page), au moins une soirée future dans notre zone qui n'est pas « pas une soirée Teufy ». Résultat :
// contenus/sources-auto.json (statut active / rejetee / a_retester). Une source active est lue par la collecte
// (lireSourcesAuto, branchée dans collectEvents) ; trois passages de suite sans soirée : elle repasse à retester.
// Durée bornée (4 minutes, 25 candidats par passage) : jamais de retard pour les publications.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extractEvents, nomOrganisateurSource } from './extract.mjs';
import { fetchHtml, dansZoneSite } from './sources.mjs';
import { liensAgenda, soireesDuLieu, uneSaison } from './sites-clubs.mjs';
import { pasUneSoireeTeufy, horsSoiree } from './filtre-agenda.mjs';
import { PAS_SOIREE } from './recherche.mjs';
import { gardienRobots } from './robots.mjs';
import { dateParis } from './dates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FICHIER = path.join(ROOT, 'contenus', 'sources-auto.json');
const lire = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const sansAccent = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const hote = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const normUrl = (u) => String(u || '').trim().replace(/^http:/, 'https:').replace(/^https:\/\/www\./i, 'https://').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
// Pas des sources de soirées : réseaux sociaux (compte exigé), pages de liens, raccourcisseurs, musique, cartes.
// 30/12/2026 (sources données par le directeur) : sortir06.fr (mentions légales : scraping interdit, y compris par IA),
// cotedazurfrance.fr et provence-alpes-cotedazur.com (reproduction réservée à l'usage personnel et privé), native-spaces.com
// (Cloudflare, et location d'espaces), home-booker.com (agence immobilière, aucune soirée datée), cotedazurinsider.fr (guide
// éditorial sans agenda) : jamais candidates, et une fiche déjà trouvée sur ces sites n'est ni relue ni retestée.
const PAS_SOURCE = /(?:^|\.)(?:instagram\.com|facebook\.com|fb\.me|tiktok\.com|x\.com|twitter\.com|threads\.net|youtube\.com|youtu\.be|linktr\.ee|lnk\.bio|beacons\.ai|campsite\.bio|linkin\.bio|taplink\.cc|bio\.link|sptfy\.in|spotify\.com|soundcloud\.com|deezer\.com|apple\.com|bit\.ly|tinyurl\.com|wa\.me|whatsapp\.com|google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl|tripadvisor\.[a-z.]+|thefork\.[a-z.]+|lafourchette\.com|booking\.com|ubereats\.com|deliveroo\.fr|wikipedia\.org|openstreetmap\.org|songkick\.com|bandsintown\.com|jds\.fr|frequence-sud\.fr|infoconcert\.com|sortir06\.fr|cotedazurfrance\.fr|provence-alpes-cotedazur\.com|native-spaces\.com|home-booker\.com|cotedazurinsider\.fr)$/i;
export const pasUneSource = (u) => !/^https?:\/\//.test(u || '') || PAS_SOURCE.test(hote(u));
// Sorties qui ne sont pas des soirées, vues sur les premiers sites testés le 11/12/2026 (course de 10 km, comédie musicale).
const HORS_SOURCE_AUTO = /\bmusical\b|com[ée]die musicale|marathon|\b\d+\s?km\b|course [àa] pied|\btrail\b|\brunning\b|\bjogging\b|randonn[ée]e/i;
// 21/12/2026 (10 000 parcours simulés) : des pièces de théâtre passaient pour des soirées (« Mon mari est enceint(e) » le 31/12,
// « Entre Ils et Elle »), avec un humoriste et un spectacle de danse : le-mensuel.com écrit le genre (« Genre : Comédie »).
// Un genre écrit qui n'est pas une soirée l'écarte ; sans genre écrit, rien n'est deviné (question au comité).
export const GENRE_PAS_SOIREE = /\bGenre\s*:\s*(?:Com[ée]die(?!\s+musicale)|Th[ée][âa]tre|Stand[- ]?up|Humour|One[- ]?(?:wo)?man[- ]?show|Danse|Jeune public|Enfants?|Classique|Op[ée]ra|Cirque|Magie|Conf[ée]rence)/i;
// Comité marketing, 21/12/2026 (« spectacles-sans-genre », 18 voix sur 18) : une sortie des nouvelles sources n'entre que si son nom,
// son genre écrit ou sa description DIT que c'est une soirée ou un concert (soirée, teuf, club, DJ, festival, concert, live, showcase,
// party, night, un style de club écrit dans le nom ou le texte (techno, house, afro…), ou un genre musical écrit : « Genre : Rap », « Variété française / Pop », « Tribute »…). Sinon (« Le Journal d'Anne Frank »,
// « M.O.L.I.È.R.E », fiche sans genre ni description) elle est écartée : rien n'est deviné. Elle revient seule si la source l'écrit.
const GENRES_MUSIQUE = 'rap|hip[- ]?hop|pop|rock|vari[ée]t[ée]|chanson|[ée]lectro\\w*|techno|tekno|house|trance|drum|dnb|bass|dub|jazz|blues|soul|funk|disco|r&b|rnb|reggae\\w*|dancehall|afro\\w*|amapiano|kompa|zouk|latino?|salsa|bachata|reggaeton|metal|punk|folk|world|tribute|k-?pop|gospel';
const DIT_SOIREE = new RegExp(`\\bsoir[ée]es?(?![a-z])|\\bteufs?\\b|\\bclub(?:bing)?s?\\b|\\bdjs?\\b|\\bfestival|\\bconcerts?\\b|\\blive\\b|\\bshowcase|\\bpart(?:y|ies)\\b|\\bnights?\\b|(?<![a-z])(?:techno|tekno|house|[ée]lectro|afro\\w*|amapiano|reggaeton|dancehall|hip[- ]?hop|trance|drum (?:&|and|n) bass|dnb|edm)\\b|\\bchanteu(?:r|se)s?\\b|\\brappeu(?:r|se)s?\\b|\\bmusique\\b|\\bsingle\\b|\\balbum\\b|\\bGenre\\s*:\\s*(?:${GENRES_MUSIQUE})`, 'i'); // pas de limite de mot après le genre : « TributeSalle », « Variété française »
export const ditSoireeOuConcert = (e) => DIT_SOIREE.test(`${e?.name || ''}\n${e?.genre || ''}\n${Array.isArray(e?.genres) ? e.genres.join(' ') : e?.genres || ''}\n${e?.description || ''}`);
// Entités HTML laissées dans les données des sites WordPress (« Laura Perrudin &#038; Louis Winsberg », « Mungo&rsquo;s ») : décodées.
const ENTITES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ecirc: 'ê', ocirc: 'ô', euro: '€' };
export function decoderEntites(t = '') {
  let s = String(t);
  for (let i = 0; i < 3 && /&(?:#\d+|#x[0-9a-f]+|[a-z]+);/i.test(s); i++) s = s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, c) => (c[0] === '#' ? String.fromCodePoint(c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : Number(c.slice(1))) : ENTITES[c.toLowerCase()] ?? m));
  return s;
}
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// Billetteries déjà lues (pages ou API), quel que soit leur pays (eventbrite.it, eventbrite.co.uk…) : jamais une « nouvelle source ».
const MARQUES_CONNUES = /(?:^|\.)(?:eventbrite|ticketmaster|shotgun|dice|allevents|xceed|bizouk|residentadvisor|fnacspectacles)\.[a-z.]+$/i;
/** Domaines déjà lus par la collecte (config.json `sources`, sites des clubs, liens morts). */
export function domainesConnus({ root = ROOT, config = lire(path.join(root, 'config.json'), {}) } = {}) {
  const d = new Set();
  for (const urls of Object.values(config.sources || {})) if (Array.isArray(urls)) for (const u of urls) d.add(hote(u));
  for (const f of ['contenus/lieux-nuit.json', 'contenus/lieux-manuels.json']) for (const l of lire(path.join(root, f), {}).lieux || []) if (l?.site) d.add(hote(l.site));
  const morts = lire(path.join(root, 'contenus', 'liens-morts.json'), {});
  for (const x of morts.domaines || []) d.add(String(x.domaine || x).toLowerCase().replace(/^www\./, ''));
  // Billetteries déjà lues par leur API ou leurs pages (fiches d'événement : jamais une « nouvelle source »).
  for (const x of ['ticketmaster.fr', 'shotgun.live', 'dice.fm', 'allevents.in', 'xceed.me', 'bizouk.com', 'ra.co', 'fnacspectacles.com', 'teufyparty.com']) d.add(x);
  d.delete('');
  return d;
}

/** Candidats du jour (sans réseau, sauf la recherche web gratuite injectée). */
export async function candidats({ root = ROOT, config = lire(path.join(root, 'config.json'), {}), recherche = null, now = new Date() } = {}) {
  const connus = domainesConnus({ root, config }), out = new Map();
  const ajouter = (c) => { if (pasUneSource(c.url)) return; const h = hote(c.url); if (!h || connus.has(h) || MARQUES_CONNUES.test(h) || [...connus].some((d) => h.endsWith(`.${d}`))) return; const k = normUrl(c.url); if (!out.has(k)) out.set(k, c); };
  // 1. Sites des organisateurs suivis (lien de leur compte Instagram).
  const org = lire(path.join(root, 'contenus', 'organisateurs.json'), {}), cv = lire(path.join(root, 'contenus', 'comptes-verifies.json'), {});
  const comptes = new Set([...(org.comptes || []), ...(org.valides || []), ...(org.partenaires || []), ...(org.suggeres || [])].map((x) => String(x).replace(/^@/, '').toLowerCase()));
  for (const h of comptes) { const c = cv[h]; if (c?.ok && /^https?:\/\//.test(c.site || '')) ajouter({ url: c.site.trim(), nom: String(c.nom || h).replace(/[\p{Extended_Pictographic}]/gu, '').trim() || h, type: 'site-organisateur', compte: h }); }
  // 2. Sites des lieux pas encore lus (OpenStreetMap).
  for (const l of lire(path.join(root, 'contenus', 'lieux-osm.json'), {}).lieux || []) if (/^https?:\/\//.test(l?.site || '')) ajouter({ url: l.site.trim(), nom: l.nom, type: 'site-lieu', lieu: { nom: l.nom, ville: l.ville || '', instagram: l.instagram || '' } });
  // 3. Billetteries et sites cités dans les fiches déjà collectées.
  const ev = (f) => { const d = lire(path.join(root, f), {}); return Array.isArray(d) ? d : d.evenements || []; };
  for (const e of [...ev('contenus/billetteries.json'), ...ev('evenements-web.json'), ...ev('contenus/agendas.json'), ...ev('contenus/api-billetteries.json')]) {
    for (const u of [e.url, e.lien_verifie, ...(Array.isArray(e.offres) ? e.offres.map((o) => o?.url) : []), ...(Array.isArray(e.sources_sites) ? e.sources_sites.filter((x) => /^https?:\/\//.test(x)) : [])]) {
      if (!/^https?:\/\//.test(u || '')) continue;
      try { ajouter({ url: `${new URL(u).origin}/`, nom: hote(u), type: 'billetterie-citee', vu_dans: e.name }); } catch { /* adresse invalide */ }
    }
  }
  // 4. Recherche web gratuite (Tavily, seulement avec sa clé) : une ville par jour, à tour de rôle.
  if (recherche) {
    const villes = ['Nice', 'Cannes', 'Antibes', 'Monaco', 'Toulon', 'Fréjus Saint-Raphaël', 'Saint-Tropez', 'Hyères', 'Menton', 'Grasse'];
    const v = villes[Math.floor(now.getTime() / 864e5) % villes.length];
    for (const q of [`agenda soirées ${v} ${MOIS[now.getUTCMonth()]} ${now.getUTCFullYear()}`, `programmation club ${v} DJ`]) {
      try { for (const r of await recherche(q)) ajouter({ url: r.url, nom: String(r.title || hote(r.url)).slice(0, 80), type: 'recherche-web', requete: q }); } catch { /* recherche indisponible : les autres candidats suffisent */ }
    }
  }
  return [...out.values()];
}

/**
 * Soirées d'une source (page + jusqu'à 3 pages « agenda » du même site), robots.txt respecté à chaque page.
 * Rend { evenements, pages, refus } ; refus = raison si la première page n'a pas pu être lue.
 */
export async function evenementsDeSource(c, { lireHtml = (u) => fetchHtml(u, 2), robots = gardienRobots(), now = new Date(), villes = [], fin = Infinity } = {}) {
  const r = await robots(c.url); if (!r.ok) return { evenements: [], pages: [], refus: r.raison, robots: !r.panne };
  let html; try { html = await lireHtml(c.url); } catch (err) { return { evenements: [], pages: [], refus: `page illisible ou refusée (${String(err.message || err).slice(0, 80)})`, definitif: !!err.definitif }; }
  const pages = [{ html, url: c.url }];
  for (const u of [...new Set([...(c.pages || []), ...liensAgenda(html, c.url, 3)])].filter((u) => normUrl(u) !== normUrl(c.url)).slice(0, 3)) {
    if (Date.now() > fin) break;
    if (!(await robots(u)).ok) continue;
    try { pages.push({ html: await lireHtml(u), url: u }); } catch { /* page agenda illisible : on garde les autres */ }
  }
  const t0 = now.getTime();
  const bruts = c.lieu ? soireesDuLieu(pages, c.lieu, now) : pages.flatMap((p) => extractEvents(p.html, { source: 'source-auto', baseUrl: p.url }).map((e) => ({ ...e, url: e.url || p.url })));
  const vus = new Set(), evenements = [];
  for (const e0 of bruts) {
    const e = { ...e0 }; for (const k of ['name', 'venue', 'city', 'address', 'description', 'organisateur']) if (typeof e[k] === 'string') e[k] = decoderEntites(e[k]);
    // Contrôle terrain du 23/12/2026 : salsa06 et Beehive donnent une date seule, lue « minuit UTC » (1 h à Paris) ; le site
    // affichait « 01h00 (nuit du 23 au 24) », une heure inventée sur la mauvaise nuit. Date seule = ce jour-là, heure inconnue.
    if (/T00:00:00(?:\.000)?Z$/.test(e.start || '')) { e.start = dateParis(String(e.start).slice(0, 10), { dateSeule: 'minuit' }).toISOString(); e.heure_inconnue = true; delete e.end; }
    const t = Date.parse(e.start);
    if (!(t > t0 && t < t0 + 90 * 864e5) || uneSaison(e)) continue;
    if (!(e.city || e.address) || !dansZoneSite(e, villes)) continue; // lieu écrit et dans notre zone : rien de deviné
    if (pasUneSoireeTeufy(e) || horsSoiree(e) || HORS_SOURCE_AUTO.test(`${e.name || ''} ${e.description || ''}`) || GENRE_PAS_SOIREE.test(e.description || '') || PAS_SOIREE.test(`${e.name || ''} ${e.description || ''}`)) continue; // mêmes règles que la collecte
    if (!ditSoireeOuConcert(e)) continue; // comité, 21/12/2026 : ni le genre ni la description ne disent soirée ou concert
    const k = `${sansAccent(e.name)}|${String(e.start).slice(0, 10)}`; if (vus.has(k)) continue; vus.add(k);
    evenements.push({ ...e, source: 'source-auto', source_site: hote(c.url), source_auto: c.url, confiance: 0.85 });
  }
  // Même nettoyage que la collecte (spectacles, courses, dates douteuses, textes contredits) : seules les vraies soirées comptent.
  let propres = evenements;
  try { const { nettoyerSoirees } = await import('./qualite-soirees.mjs'); propres = nettoyerSoirees(evenements).filter((e) => e.journee !== true); } catch { /* nettoyage indisponible : filtres ci-dessus seulement */ }
  return { evenements: propres, pages: pages.map((p) => p.url) };
}

export function ingenieurs(effectif) {
  return (effectif?.membres || []).filter((m) => m.pole === 'ingenierie' && (m.statut === 'actif' || m.statut === 'avertissement'));
}

/** Soirées de la source retrouvées sur le site publié (même nuit, deux mots du nom dans l'adresse de la fiche). */
export function soireesPubliees(evenements = [], publiees = []) {
  return evenements.filter((e) => { const j = String(e.start).slice(0, 10); const mots = sansAccent(e.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
    return mots.length && publiees.some((p) => (p.j === j || Math.abs(Date.parse(p.j) - Date.parse(j)) <= 864e5) && mots.filter((w) => String(p.u || '').includes(w)).length >= Math.min(2, mots.length)); }).length;
}

/** Test d'un candidat : statut active, rejetee ou a_retester, avec la raison. */
export async function testerCandidat(c, opts = {}) {
  const r = await evenementsDeSource(c, opts);
  if (r.refus) return { statut: r.robots || r.definitif ? 'rejetee' : 'a_retester', raison: r.robots ? `robots.txt : ${r.refus}` : r.refus, soirees: 0, evenements: [] };
  if (!r.evenements.length) return { statut: 'rejetee', raison: `aucune soirée future dans notre zone (${r.pages.length} page(s) lue(s))`, soirees: 0, pages: r.pages, evenements: [] };
  return { statut: 'active', raison: `${r.evenements.length} soirée(s) future(s) dans la zone`, soirees: r.evenements.length, pages: r.pages.slice(1), evenements: r.evenements };
}

const RETEST_JOURS = { rejetee: 30, a_retester: 3 };
/**
 * Passage quotidien des ingénieurs. Options injectables (tests) : lireHtml, robots, recherche(requete) → [{ url, title }], effectif,
 * candidatsListe. Rend le document écrit dans contenus/sources-auto.json.
 */
export async function decouvrir({ root = ROOT, now = new Date(), lireHtml = (u) => fetchHtml(u, 2), robots = gardienRobots(), recherche, effectif, candidatsListe, minutes = 4, max = 25, ecrire = true, log = console.log } = {}) {
  const F = path.join(root, 'contenus', 'sources-auto.json');
  const doc = lire(F, {}); doc.sources ||= []; doc.passages ||= []; doc.tour ||= 0;
  doc._note = 'Nouvelles sources de soirées trouvées et testées chaque jour par les ingénieurs de l’équipe (personnages simulés, pas de vraies personnes), sans IA et sans intervention du directeur (11/12/2026). Statuts : active (lue par la collecte), rejetee (robots.txt, refus ou aucune soirée dans la zone ; retestée après 30 jours), a_retester (panne, ou 3 passages de suite sans soirée). Écrit par src/nouvelles-sources.mjs.';
  const config = lire(path.join(root, 'config.json'), {}), villes = config.villes || [];
  const equipe = ingenieurs(effectif || lire(path.join(root, 'equipe', 'effectif.json'), { membres: [] }));
  const fin = Date.now() + minutes * 60e3, t0 = now.getTime(), jour = now.toISOString().slice(0, 10);
  const parUrl = new Map(doc.sources.map((s) => [normUrl(s.url), s]));
  const publiees = lire(path.join(root, 'site', 'recherche-soirees.json'), []);
  const du = (s) => { const n = RETEST_JOURS[s.statut]; return n != null && t0 - Date.parse(s.teste_le || 0) >= n * 864e5; };
  // Ordre : sources actives (contrôle quotidien), puis à retester, puis rejetées à revoir, puis nouveaux candidats.
  const liste = [...doc.sources.filter((s) => s.statut === 'active'), ...doc.sources.filter((s) => s.statut === 'a_retester' && du(s)), ...doc.sources.filter((s) => s.statut === 'rejetee' && du(s))].filter((s) => !pasUneSource(s.url));
  const nouveaux = (candidatsListe || await candidats({ root, config, recherche: recherche === undefined ? rechercheGratuite() : recherche, now })).filter((c) => !parUrl.has(normUrl(c.url)));
  // Les nouveaux d'abord par type (un peu de chaque), pour ne pas passer toute la place à un seul gisement.
  const parType = {}; for (const c of nouveaux) (parType[c.type] ||= []).push(c);
  const melange = []; for (let i = 0; Object.values(parType).some((l) => l.length > i); i++) for (const l of Object.values(parType)) if (l[i]) melange.push(l[i]);
  liste.push(...melange);
  const bilan = { le: now.toISOString(), testes: 0, nouvelles: 0, activees: 0, rejetees: 0, a_retester: 0, soirees_en_plus: 0 };
  for (const c of liste) {
    if (Date.now() > fin || bilan.testes >= max) break;
    bilan.testes++;
    let s = parUrl.get(normUrl(c.url));
    if (!s) {
      const m = equipe.length ? equipe[doc.tour++ % equipe.length] : null;
      s = { url: c.url, nom: c.nom, type: c.type, ...(c.lieu ? { lieu: c.lieu } : {}), ...(c.requete ? { requete: c.requete } : {}), ...(c.vu_dans ? { vu_dans: c.vu_dans } : {}), trouvee_le: jour, trouvee_par: m ? { id: m.id, nom: m.nom, poste: m.poste } : null, vides: 0 };
      doc.sources.push(s); parUrl.set(normUrl(c.url), s); bilan.nouvelles++;
    }
    const avant = s.statut;
    const r = await testerCandidat(s, { lireHtml, robots, now, villes, fin });
    s.teste_le = now.toISOString(); s.soirees = r.soirees; s.raison = r.raison;
    if (r.pages?.length) s.pages = r.pages.slice(0, 3);
    if (avant === 'active' && r.statut !== 'active') {
      s.vides = (s.vides || 0) + 1;
      s.statut = s.vides >= 3 ? 'a_retester' : 'active';
      if (s.vides >= 3) s.raison = `3 passages de suite sans soirée (${r.raison})`;
    } else { s.statut = r.statut; if (r.statut === 'active') s.vides = 0; }
    if (r.statut === 'active') { s.exemples = r.evenements.slice(0, 5).map((e) => ({ nom: e.name, debut: e.start, lieu: [e.venue, e.city].filter(Boolean).join(', ') })); s.soirees_publiees = soireesPubliees(r.evenements, publiees); bilan.soirees_en_plus += r.soirees; if (avant !== 'active') { bilan.activees++; s.activee_le = jour; } }
    else { s.exemples = []; s.soirees_publiees = 0; }
    if (r.statut !== 'active' && s.statut === 'rejetee') bilan.rejetees++;
    else if (r.statut !== 'active' && s.statut === 'a_retester') bilan.a_retester++;
  }
  doc.passages = [...doc.passages, bilan].slice(-60);
  doc.maj = now.toISOString();
  doc.resume = { actives: doc.sources.filter((s) => s.statut === 'active').length, rejetees: doc.sources.filter((s) => s.statut === 'rejetee').length, a_retester: doc.sources.filter((s) => s.statut === 'a_retester').length, candidats_restants: Math.max(0, nouveaux.length - bilan.nouvelles), ingenieurs: equipe.map((m) => m.nom) };
  if (ecrire) { mkdirSync(path.dirname(F), { recursive: true }); writeFileSync(F, `${JSON.stringify(doc, null, 1)}\n`); }
  log(`Nouvelles sources : ${bilan.testes} test(s), ${bilan.nouvelles} nouvelle(s), ${bilan.activees} activée(s), ${bilan.rejetees} rejetée(s), ${bilan.a_retester} à retester ; ${doc.resume.actives} source(s) active(s), ${bilan.soirees_en_plus} soirée(s) lues sur les sources actives.`);
  return doc;
}

/** Recherche web gratuite (Tavily) seulement si sa clé est présente ; jamais d'IA payante. */
export function rechercheGratuite() {
  if (!process.env.TAVILY_API_KEY) return null;
  return async (q) => (await import('./llm.mjs')).tavily(q, { max: 8, secondaire: true });
}

/**
 * Lecture des sources actives par la collecte (collectEvents) : relevé gardé 12 h (contenus/sources-auto-releve.json),
 * 2 minutes et 20 sources au plus, mêmes filtres que les autres sources (zone, « pas une soirée Teufy », saison).
 */
export async function lireSourcesAuto({ root = ROOT, now = new Date(), lireHtml = (u) => fetchHtml(u, 2), robots = gardienRobots(), heures = 12, minutes = 2, max = 20, log = () => {} } = {}) {
  const F = path.join(root, 'contenus', 'sources-auto-releve.json');
  const cache = lire(F, { maj: null, evenements: [] });
  // Veille du 14/12/2026 : un relevé gardé d'avant la correction (« Agenda Cote d&#039;Azur (06) ») est nettoyé à la lecture.
  const propre = (e) => { if (typeof e?.organisateur !== 'string') return e; const { organisateur, ...x } = e; const o = nomOrganisateurSource(decoderEntites(organisateur)); return o ? { ...x, organisateur: o } : x; };
  // Comité, 21/12/2026 (« spectacles-sans-genre ») : le relevé gardé d'avant la règle est filtré à la lecture.
  const avenir = (l) => (l || []).filter((e) => Date.parse(e.start) > now.getTime() - 6 * 3600e3 && ditSoireeOuConcert(e) && !(e.url && pasUneSource(e.url))).map(propre); // 30/12 : sites écartés (mentions légales)
  if (cache.maj && now.getTime() - Date.parse(cache.maj) < heures * 3600e3) return avenir(cache.evenements);
  const actives = (lire(path.join(root, 'contenus', 'sources-auto.json'), {}).sources || []).filter((s) => s.statut === 'active' && !pasUneSource(s.url)).slice(0, max);
  if (!actives.length) return [];
  const villes = lire(path.join(root, 'config.json'), {}).villes || [], fin = Date.now() + minutes * 60e3, evenements = [], lus = {};
  for (const s of actives) {
    if (Date.now() > fin) break;
    const r = await evenementsDeSource(s, { lireHtml, robots, now, villes, fin });
    lus[s.url] = r.refus ? { erreur: r.refus } : { soirees: r.evenements.length };
    evenements.push(...r.evenements);
  }
  const ok = Object.values(lus).filter((x) => !x.erreur).length;
  log(`Nouvelles sources : ${ok}/${actives.length} lue(s), ${evenements.length} soirée(s).`);
  if (!ok) return avenir(cache.evenements); // réseau en panne : on garde le relevé précédent
  try { writeFileSync(F, `${JSON.stringify({ maj: now.toISOString(), evenements, sources: lus }, null, 1)}\n`); } catch { /* relevé facultatif */ }
  return evenements;
}

/** Résumé pour le relevé de la veille technique. */
export function versVeilleTechnique(doc, { root = ROOT } = {}) {
  const F = path.join(root, 'contenus', 'veille-technique.json'); const R = lire(F, null); if (!R) return null;
  const dernier = doc.passages?.[doc.passages.length - 1] || {};
  R.nouvelles_sources = { maj: doc.maj, ...doc.resume, dernier_passage: dernier, actives: doc.sources.filter((s) => s.statut === 'active').map((s) => ({ url: s.url, nom: s.nom, type: s.type, soirees: s.soirees, soirees_publiees: s.soirees_publiees || 0, trouvee_par: s.trouvee_par?.nom })) };
  R.alertes = (R.alertes || []).filter((a) => a?.sujet !== 'Nouvelles sources');
  const retest = doc.sources.filter((s) => s.statut === 'a_retester' && /3 passages/.test(s.raison || ''));
  if (retest.length) R.alertes.push({ sujet: 'Nouvelles sources', detail: `${retest.length} source(s) automatique(s) sans soirée depuis 3 passages : ${retest.slice(0, 6).map((s) => s.url).join(', ')}` });
  writeFileSync(F, `${JSON.stringify(R, null, 1)}\n`);
  return R.nouvelles_sources;
}

/** Section « Nouvelles sources » de la réunion du lundi : bilan de la semaine et prime +3 à l'ingénieur dont la source apporte des
 *  soirées publiées (une fois par semaine et par source). Modifie l'effectif ; rend les lignes du rapport. */
export function bilanSourcesSemaine(effectif, { root = ROOT, now = new Date(), doc = lire(path.join(root, 'contenus', 'sources-auto.json'), {}) } = {}) {
  const jour = now.toISOString().slice(0, 10), debut = new Date(now.getTime() - 7 * 864e5).toISOString();
  const passages = (doc.passages || []).filter((p) => p.le >= debut), sources = doc.sources || [];
  const somme = (k) => passages.reduce((n, p) => n + (p[k] || 0), 0);
  const lignes = [`${sources.filter((s) => s.trouvee_le >= debut.slice(0, 10)).length} source(s) trouvée(s) cette semaine, ${somme('activees')} activée(s), ${somme('rejetees')} rejetée(s) ; ${sources.filter((s) => s.statut === 'active').length} source(s) active(s) en tout, ${sources.filter((s) => s.statut === 'active').reduce((n, s) => n + (s.soirees || 0), 0)} soirée(s) en plus au dernier relevé.`];
  for (const s of sources.filter((x) => x.statut === 'active')) lignes.push(`- ${s.nom} (${s.type}, ${s.url}) : ${s.soirees || 0} soirée(s), ${s.soirees_publiees || 0} retrouvée(s) sur le site ; trouvée par ${s.trouvee_par?.nom || 'le robot'}.`);
  for (const s of sources.filter((x) => x.statut === 'active' && x.soirees_publiees > 0 && x.trouvee_par?.id)) {
    const m = (effectif.membres || []).find((x) => x.id === s.trouvee_par.id); if (!m || m.statut === 'licencie') continue;
    m.primes_sources ||= {};
    const derniere = m.primes_sources[s.url]; if (derniere && Date.parse(jour) - Date.parse(derniere) < 6 * 864e5) continue;
    m.primes_sources[s.url] = jour; m.score = Math.min(100, (m.score ?? 50) + 3);
    m.historique = [...(m.historique || []), { le: jour, type: 'prime-source', texte: `source ${s.url} : ${s.soirees_publiees} soirée(s) publiée(s) sur le site`, points: 3 }].slice(-40);
    lignes.push(`- Prime +3 : ${m.nom} (${m.poste}), source ${s.nom}.`);
  }
  return lignes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const doc = await decouvrir({ minutes: Number(process.env.SOURCES_MINUTES) || 4 });
  versVeilleTechnique(doc);
}
