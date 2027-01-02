// Ingénieurs sources (directeur, 11/12/2026 : « tu dois créer des développeurs et des ingénieurs qui ont pour but de toujours
// trouver de nouvelles façons d'obtenir de nouvelles sources de soirées en plus, sans que j'aie besoin d'intervenir ! »).
//
// Gratuit, sans IA : à chaque passage quotidien (robot « Veille technique »), les ingénieurs de l'équipe (personnages simulés,
// pôle « ingenierie » d'equipe/effectif.json) cherchent des candidats et les testent :
//   - sites des organisateurs (lien du compte Instagram suivi, contenus/comptes-verifies.json) ;
//   - sites des lieux pas encore lus (contenus/lieux-osm.json, hors lieux déjà lus par src/sites-clubs.mjs) ;
//   - billetteries ou sites cités dans les fiches déjà collectées dont le domaine est inconnu de config.json `sources` ;
//   - pages « agenda » trouvées par le moteur de recherche gratuit Tavily, seulement si sa clé est présente.
//   - depuis le 30/12/2026 (voir « Découverte élargie » plus bas) : grille de recherche mots-clés × 18 villes, liens « billetterie »
//     des sites des clubs connus et des sources actives, pages voisines des sources actives, sitemaps, mentions légales lues.
// Test de chaque candidat : robots.txt respecté (robot honnête TeufyBot), page lisible, soirées extraites (schema.org Event ou
// données de la page), au moins une soirée future dans notre zone qui n'est pas « pas une soirée Teufy ». Résultat :
// contenus/sources-auto.json (statut active / rejetee / a_retester). Une source active est lue par la collecte
// (lireSourcesAuto, branchée dans collectEvents) ; trois passages de suite sans soirée : elle repasse à retester.
// Durée bornée (5 minutes, 25 candidats et 6 sites explorés par passage) : jamais de retard pour les publications.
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

// ——— Découverte élargie (30/12/2026 : plus aucun candidat après 302 sites examinés) ———
// Les gisements fixes (organisateurs suivis, lieux OpenStreetMap, billetteries citées) étaient tous testés, et la recherche web
// ne faisait que 2 requêtes par jour sur 10 villes. Désormais, sans IA et sans intervention :
//   1. recherche web gratuite (Tavily, seulement avec sa clé) : grille mots-clés × villes, 3 requêtes par passage, une requête
//      n'est refaite qu'après 45 jours, mots-clés de saison (nouvel an et réveillon en novembre-décembre, open air, beach club et
//      rooftop d'avril à septembre), agendas municipaux et salles de concert ;
//   2. liens « billetterie », « agenda », « événements » des sites des clubs déjà connus (lieux des soirées) et des sources
//      actives, et billetteries des pages événements schema.org qu'ils publient (6 sites relus par passage, à tour de rôle) ;
//   3. pages voisines des sources actives (même site, une autre ville de la zone ou un autre style) ;
//   4. sitemap du site quand l'accueil ne donne aucun lien d'agenda.
// Toujours : robots.txt (src/robots.mjs), sites exclus (PAS_SOURCE), mentions légales ou balise « tdm-reservation » qui
// interdisent la récupération automatique (site rejeté pour de bon), jamais de contournement d'anti-robot ; même User-Agent.
const MOTS_CLES = [
  { q: 'soirée nouvel an {v} {a1}', mois: [10, 11] }, { q: 'réveillon {v} {a} soirée', mois: [10, 11] },
  { q: 'soirée techno {v}' }, { q: 'soirée house {v}' }, { q: 'soirée rap {v}' }, { q: 'soirée afro {v}' }, { q: 'soirée shatta {v}' },
  { q: 'soirée latino {v}' }, { q: 'soirée étudiante {v}' }, { q: 'after {v} soirée' }, { q: 'DJ set {v}' }, { q: 'club {v} programmation' },
  { q: 'festival {v} {a}' }, { q: 'agenda concerts mairie {v}' }, { q: 'salle de concert {v} programmation' },
  { q: 'open air {v} soirée', mois: [3, 4, 5, 6, 7, 8] }, { q: 'beach club {v} soirée', mois: [3, 4, 5, 6, 7, 8] }, { q: 'rooftop {v} soirée', mois: [3, 4, 5, 6, 7, 8] },
];
export const VILLES_RECHERCHE = ['Nice', 'Cannes', 'Antibes', 'Juan-les-Pins', 'Monaco', 'Menton', 'Saint-Tropez', 'Fréjus', 'Saint-Raphaël', 'Toulon', 'Hyères', 'La Seyne-sur-Mer', 'Grasse', 'Cagnes-sur-Mer', 'Saint-Laurent-du-Var', 'Villefranche-sur-Mer', 'Beaulieu-sur-Mer', 'Mandelieu'];
/** Requêtes du passage : grille mots-clés de saison × villes, sans celles faites depuis moins de `jours` jours (`deja` : requête → date). */
export function requetesDuJour({ now = new Date(), deja = {}, n = 3, jours = 45 } = {}) {
  const m = now.getUTCMonth(), a = now.getUTCFullYear(), out = [];
  // Ville après ville pour chaque mot-clé : les mots de saison passent en premier, toutes les villes sont couvertes.
  for (const k of MOTS_CLES.filter((x) => !x.mois || x.mois.includes(m))) for (const v of VILLES_RECHERCHE) {
    const q = k.q.replace('{v}', v).replace('{a1}', String(a + 1)).replace('{a}', String(a));
    const d = Date.parse(deja[q] || 0); if (d && now.getTime() - d < jours * 864e5) continue;
    out.push(q); if (out.length >= n) return out;
  }
  return out;
}
// Billetteries en ligne : une page d'organisateur sur ces sites est une piste (clé par adresse, pas par domaine).
const PLATEFORMES = /(?:^|\.)(?:weezevent\.com|billetweb\.fr|helloasso\.com|yurplan\.com|festik\.net|digitick\.com|seetickets\.com|francebillet\.com|ticketnet\.fr|eventim\.[a-z.]+|tickeasy\.com|ticket-online\.fr|billetreduc\.com|monaco-tickets\.com|tickets\.monaco\.mc|lepetitfute\.com)$/i;
export const unePlateforme = (u) => PLATEFORMES.test(hote(u));
const MOT_BILLETTERIE = /billet|ticket|r[ée]serv|agenda|[ée]v[ée]nement|events?\b|programm|concerts?|soir[ée]es?|line-?up|festival|book/i;
const STYLES_PAGE = /techno|tekno|house|electro|clubbing|club|rap|hip-?hop|afro|shatta|latino|salsa|reggae|dancehall|soiree|soirees|nightlife|concerts?|festival|nouvel-an|reveillon|after/i;
const sansBalises = (h) => String(h).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
/**
 * Pistes trouvées dans des pages déjà lues (sans réseau) : liens sortants « billetterie / agenda / événements », billetteries des
 * événements schema.org, et (`voisines`) pages du même site pour une autre ville de la zone ou un autre style.
 */
export function pistesDesPages(pages = [], { villes = [], voisines = false, depuis = '' } = {}) {
  const out = new Map();
  const slugs = [...new Set([...villes, ...VILLES_RECHERCHE].map((v) => sansAccent(v).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).filter((v) => v.length >= 3))];
  const ajouter = (url, type, nom) => { let u; try { u = new URL(url); } catch { return; } if (!/^https?:$/.test(u.protocol)) return; const k = `${u.origin}${u.pathname}`; if (!out.has(normUrl(k))) out.set(normUrl(k), { url: k, nom: String(nom || hote(k)).replace(/\s+/g, ' ').trim().slice(0, 80) || hote(k), type, depuis }); };
  for (const { html, url: base } of pages) {
    const h0 = hote(base); let plateformes = 0;
    for (const m of String(html || '').matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,300}?)<\/a>/gi)) {
      let u; try { u = new URL(m[1].replace(/&amp;/g, '&'), base); } catch { continue; }
      const texte = sansBalises(m[2]).trim(), h = u.hostname.replace(/^www\./, '').toLowerCase();
      let p; try { p = sansAccent(decodeURIComponent(u.pathname)); } catch { continue; }
      if (PAS_PISTE.test(`${sansAccent(texte)} ${p}`)) continue; // théâtre, humour, enfants, formulaires, comptes : jamais une piste
      if (h !== h0) { if (PLATEFORMES.test(h) ? plateformes++ < 3 : MOT_BILLETTERIE.test(`${texte} ${u.pathname}`)) ajouter(u.href, 'lien-billetterie', texte || h); continue; }
      if (!voisines) continue;
      // Page voisine = une LISTE (agenda, sortir, événements…) d'une ville de la zone, jamais la fiche d'une seule soirée.
      const seg = p.split('/').filter(Boolean);
      if (p !== sansAccent(new URL(base).pathname) && seg.length <= 4 && LIENS_LISTE.test(p) && seg.some((s) => slugs.includes(s)) && !seg.some((s) => s.split('-').length > 4) && (seg.length < 4 || STYLES_PAGE.test(seg.at(-1)) || slugs.includes(seg.at(-1)))) ajouter(u.href, 'page-voisine', texte || u.pathname);
    }
    for (const e of extractEvents(String(html || ''), { source: 'piste', baseUrl: base })) {
      for (const x of [e.url, e.ticketUrl, e.ticket_url, e.lien_billetterie]) { if (!/^https?:\/\//.test(x || '') || hote(x) === h0) continue; ajouter(PLATEFORMES.test(hote(x)) ? x : `${new URL(x).origin}/`, 'lien-evenement', e.organisateur || hote(x)); }
    }
  }
  return [...out.values()];
}
const LIENS_LISTE = /\/(agenda|events?|evenements?|soirees?|sortir|programmation|concerts?)(\/|$)/;
const PAS_PISTE = /theatre|humour|comedie(?!-musicale)|one-?man|stand-?up|spectacles?-enfants?|enfants?\b|jeune-public|famille|expositions?|musee|marche-de-noel|conference|formulaire|contact|connexion|login|compte|account|newsletter|panier|cart\b|cgu|cgv|mentions|confidentialite|privacy|recrutement|emploi|wp-admin|wp-login/;
// Mentions légales : récupération automatique interdite (scraping, aspiration, extraction par robot, opposition à la fouille de
// textes et de données de l'article L. 122-5-3 du code de la propriété intellectuelle) = site exclu pour de bon.
const AUTOMATIQUE = "(?:extraction|extraire|aspiration|aspirer|scrap\\w*|crawl\\w*|robots?\\b(?!\\.txt)|moyens? automati\\w*|proc[ée]d[ée]s? automati\\w*|outils? automati\\w*|collecte automati\\w*|r[ée]cup[ée]ration automati\\w*|syst[èe]mes? automati\\w*|data mining|fouille de textes|text (?:and|&) data mining|\\bTDM\\b)";
const INTERDIT = "(?:interdi\\w*|prohib\\w*|(?:n['’]est|ne sont|n['’]est en aucun cas) pas autoris\\w*|non autoris\\w*|s['’]oppos\\w*|opt[- ]?out|r[ée]serve (?:express[ée]ment )?(?:le|son|ses) droits?)";
const RE_INTERDIT = new RegExp(`${INTERDIT}[^.;!?]{0,200}${AUTOMATIQUE}|${AUTOMATIQUE}[^.;!?]{0,200}${INTERDIT}`, 'i');
/** Raison si la page interdit la récupération automatique (texte des mentions légales, ou balise tdm-reservation), sinon ''. */
export function interditRecuperation(html = '') {
  if (/<meta[^>]+name=["']tdm-reservation["'][^>]+content=["']1["']|<meta[^>]+content=["']1["'][^>]+name=["']tdm-reservation["']/i.test(html)) return 'balise tdm-reservation : fouille de données refusée par le site';
  const m = sansBalises(html).match(RE_INTERDIT); return m ? `« ${m[0].slice(0, 140).trim()} »` : '';
}
/** Lien vers les mentions légales ou les conditions d'utilisation du même site. */
export function lienMentions(html = '', base = '') {
  const h0 = hote(base), liens = [];
  for (const m of String(html).matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    let u; try { u = new URL(m[1].replace(/&amp;/g, '&'), base); } catch { continue; }
    if (hote(u.href) !== h0 || !/^https?:$/.test(u.protocol)) continue;
    const t = `${sansAccent(sansBalises(m[2]))} ${sansAccent(u.pathname)}`;
    if (/mentions?[\s_-]*legales?|conditions?[\s_-]*(?:generales|d.utilisation)|\bcgu\b|legal|terms|cgv/.test(t)) liens.push(`${u.origin}${u.pathname}`);
  }
  return [...new Set(liens)].sort((a, b) => (/mention/.test(b) ? 1 : 0) - (/mention/.test(a) ? 1 : 0))[0] || '';
}
const LOC_AGENDA = /\/(agenda|events?|evenements?|soirees?|programmation|programme|concerts?|billetterie|spectacles?|calendrier)(\/|$)/i;
/** Pages « agenda » d'un site lues dans son sitemap (robots.txt respecté), les plus récentes d'abord. */
export async function pagesSitemap(origine, { lireHtml, robots, n = 3, fin = Infinity } = {}) {
  const lire = async (u) => { if (Date.now() > fin || !(await robots(u)).ok) return ''; try { return await lireHtml(u); } catch { return ''; } };
  const locs = (xml) => [...String(xml).matchAll(/<(sitemap|url)>([\s\S]*?)<\/\1>/gi)].map((m) => ({ loc: (m[2].match(/<loc>\s*([^<\s]+)\s*<\/loc>/i) || [])[1] || '', mod: (m[2].match(/<lastmod>\s*([^<\s]+)/i) || [])[1] || '' })).filter((x) => /^https?:\/\//.test(x.loc));
  let xml = await lire(`${origine}/sitemap.xml`); if (!/<(urlset|sitemapindex)\b/i.test(xml)) return [];
  if (/<sitemapindex\b/i.test(xml)) {
    const sous = locs(xml).filter((x) => /event|agenda|evenement|tribe|concert|spectacle|programm|soiree/i.test(x.loc)).slice(0, 1)[0];
    if (!sous) return []; xml = await lire(sous.loc); if (!/<urlset\b/i.test(xml)) return [];
  }
  const h0 = hote(origine);
  return locs(xml).filter((x) => hote(x.loc) === h0 && LOC_AGENDA.test(new URL(x.loc).pathname)).sort((a, b) => (Date.parse(b.mod) || 0) - (Date.parse(a.mod) || 0)).map((x) => x.loc).slice(0, n);
}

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

/** Adresse qui peut devenir une nouvelle source : ni site exclu ou réseau social, ni domaine déjà lu par la collecte. */
export function estCandidat(url, connus = new Set()) {
  if (pasUneSource(url)) return false; const h = hote(url);
  return !!h && !connus.has(h) && !MARQUES_CONNUES.test(h) && ![...connus].some((d) => h.endsWith(`.${d}`));
}

/** Candidats du jour (sans réseau, sauf la recherche web gratuite injectée ; `pistes` : trouvées en ligne aux passages précédents). */
export async function candidats({ root = ROOT, config = lire(path.join(root, 'config.json'), {}), recherche = null, now = new Date(), requetes = null, faites = null, pistes = [] } = {}) {
  const connus = domainesConnus({ root, config }), out = new Map();
  const ajouter = (c) => { if (!estCandidat(c.url, connus)) return; const k = normUrl(c.url); if (!out.has(k)) out.set(k, c); };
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
  // 4. Recherche web gratuite (Tavily, seulement avec sa clé) : grille mots-clés × villes (requetesDuJour), à tour de rôle.
  // 5. Pistes trouvées en ligne aux passages précédents (liens des clubs et des sources actives, pages voisines).
  if (recherche) {
    for (const q of requetes || requetesDuJour({ now })) {
      try { for (const r of await recherche(q)) ajouter({ url: r.url, nom: String(r.title || hote(r.url)).slice(0, 80), type: 'recherche-web', requete: q }); faites?.push(q); } catch { /* recherche indisponible : les autres candidats suffisent */ }
    }
  }
  for (const p of pistes) ajouter(p);
  return [...out.values()];
}

/**
 * Soirées d'une source (page + jusqu'à 3 pages « agenda » du même site), robots.txt respecté à chaque page.
 * Rend { evenements, pages, refus } ; refus = raison si la première page n'a pas pu être lue.
 */
export async function evenementsDeSource(c, { lireHtml = (u) => fetchHtml(u, 2), robots = gardienRobots(), now = new Date(), villes = [], fin = Infinity, mentions = false, sitemap = false, avecHtml = false } = {}) {
  const r = await robots(c.url); if (!r.ok) return { evenements: [], pages: [], refus: r.raison, robots: !r.panne };
  let html; try { html = await lireHtml(c.url); } catch (err) { return { evenements: [], pages: [], refus: `page illisible ou refusée (${String(err.message || err).slice(0, 80)})`, definitif: !!err.definitif }; }
  // 30/12/2026 : mentions légales (ou balise tdm-reservation) qui interdisent la récupération automatique = site exclu pour de bon.
  if (mentions) {
    let interdit = interditRecuperation(html), lien = '';
    if (!interdit && (lien = lienMentions(html, c.url)) && Date.now() < fin && (await robots(lien)).ok) { try { interdit = interditRecuperation(await lireHtml(lien)); } catch { /* page illisible : rien n'est déduit */ } }
    if (interdit) return { evenements: [], pages: [c.url], refus: `mentions légales${lien ? ` (${lien})` : ''} : récupération automatique interdite, ${interdit}`, definitif: true, exclusion: 'mentions-legales' };
  }
  const pages = [{ html, url: c.url }];
  let suite = [...new Set([...(c.pages || []), ...liensAgenda(html, c.url, 3)])].filter((u) => normUrl(u) !== normUrl(c.url));
  // 30/12/2026 : aucun lien d'agenda sur l'accueil → pages « agenda » du sitemap du site (robots.txt respecté).
  if (!suite.length && sitemap && Date.now() < fin) { try { suite = (await pagesSitemap(new URL(c.url).origin, { lireHtml, robots, n: 3, fin })).filter((u) => normUrl(u) !== normUrl(c.url)); } catch { /* sitemap absent */ } }
  for (const u of suite.slice(0, 3)) {
    if (Date.now() > fin) break;
    if (!(await robots(u)).ok) continue;
    try { pages.push({ html: await lireHtml(u), url: u }); } catch { /* page agenda illisible : on garde les autres */ }
  }
  const t0 = now.getTime();
  const bruts = c.lieu ? soireesDuLieu(pages, c.lieu, now) : pages.flatMap((p) => extractEvents(p.html, { source: 'source-auto', baseUrl: p.url }).map((e) => ({ ...e, url: e.url || p.url })));
  const vus = new Set(), evenements = [];
  for (const e0 of bruts) {
    let e = { ...e0 }; for (const k of ['name', 'venue', 'city', 'address', 'description', 'organisateur']) if (typeof e[k] === 'string') e[k] = decoderEntites(e[k]);
    e = lieuDuTitre(e);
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
  return { evenements: propres, pages: pages.map((p) => p.url), ...(avecHtml ? { lues: pages } : {}) };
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
  // Le test d'un candidat lit aussi ses mentions légales et, sans lien d'agenda, son sitemap ; il rend les pages lues (pistes).
  const r = await evenementsDeSource(c, { mentions: true, sitemap: true, avecHtml: true, ...opts });
  if (r.refus) return { statut: r.robots || r.definitif ? 'rejetee' : 'a_retester', raison: r.robots ? `robots.txt : ${r.refus}` : r.refus, soirees: 0, evenements: [], ...(r.exclusion ? { exclusion: r.exclusion } : {}) };
  if (!r.evenements.length) return { statut: 'rejetee', raison: `aucune soirée future dans notre zone (${r.pages.length} page(s) lue(s))`, soirees: 0, pages: r.pages, evenements: [], lues: r.lues };
  return { statut: 'active', raison: `${r.evenements.length} soirée(s) future(s) dans la zone`, soirees: r.evenements.length, pages: r.pages.slice(1), evenements: r.evenements, lues: r.lues };
}

const RETEST_JOURS = { rejetee: 30, a_retester: 3 };
/**
 * Passage quotidien des ingénieurs. Options injectables (tests) : lireHtml, robots, recherche(requete) → [{ url, title }], effectif,
 * candidatsListe. Rend le document écrit dans contenus/sources-auto.json.
 */
export async function decouvrir({ root = ROOT, now = new Date(), lireHtml = (u) => fetchHtml(u, 2), robots = gardienRobots(), recherche, effectif, candidatsListe, minutes = 5, max = 25, explorer = 6, requetesParPassage = 3, ecrire = true, log = console.log } = {}) {
  const F = path.join(root, 'contenus', 'sources-auto.json');
  const doc = lire(F, {}); doc.sources ||= []; doc.passages ||= []; doc.tour ||= 0; doc.pistes ||= []; doc.recherches ||= {}; doc.curseur_liens ||= 0;
  doc._note = 'Nouvelles sources de soirées trouvées et testées chaque jour par les ingénieurs de l’équipe (personnages simulés, pas de vraies personnes), sans IA et sans intervention du directeur (11/12/2026). Statuts : active (lue par la collecte), rejetee (robots.txt, refus ou aucune soirée dans la zone ; retestée après 30 jours), a_retester (panne, ou 3 passages de suite sans soirée). Écrit par src/nouvelles-sources.mjs.';
  const config = lire(path.join(root, 'config.json'), {}), villes = config.villes || [];
  const equipe = ingenieurs(effectif || lire(path.join(root, 'equipe', 'effectif.json'), { membres: [] }));
  const fin = Date.now() + minutes * 60e3, t0 = now.getTime(), jour = now.toISOString().slice(0, 10);
  const parUrl = new Map(doc.sources.map((s) => [normUrl(s.url), s]));
  const publiees = lire(path.join(root, 'site', 'recherche-soirees.json'), []);
  const du = (s) => { const n = RETEST_JOURS[s.statut]; return n != null && t0 - Date.parse(s.teste_le || 0) >= n * 864e5; };
  // Ordre : sources actives (contrôle quotidien), puis à retester, puis rejetées à revoir, puis nouveaux candidats.
  // Une source exclue pour ses mentions légales n'est jamais retestée.
  const liste = [...doc.sources.filter((s) => s.statut === 'active'), ...doc.sources.filter((s) => s.statut === 'a_retester' && du(s))].filter((s) => !pasUneSource(s.url) && !s.exclusion);
  const revoir = doc.sources.filter((s) => s.statut === 'rejetee' && du(s) && !s.exclusion && !pasUneSource(s.url));
  const bilan = { le: now.toISOString(), testes: 0, nouvelles: 0, activees: 0, rejetees: 0, a_retester: 0, soirees_en_plus: 0, sites_explores: 0, pistes_trouvees: 0, requetes: 0, exclues_mentions: 0 };
  const connus = domainesConnus({ root, config });
  const hotesVus = () => new Set([...doc.sources, ...doc.pistes].filter((x) => !unePlateforme(x.url) && x.type !== 'page-voisine' && x.type !== 'recherche-web').map((x) => hote(x.url)));
  let vus = hotesVus();
  const garderPistes = (l) => { for (const p of l) { const k = normUrl(p.url); if (!estCandidat(p.url, connus) || parUrl.has(k) || doc.pistes.some((x) => normUrl(x.url) === k)) continue; if (p.type !== 'page-voisine' && !unePlateforme(p.url) && vus.has(hote(p.url))) continue; doc.pistes.push({ ...p, trouvee_le: jour }); vus.add(hote(p.url)); bilan.pistes_trouvees++; } };
  // 30/12/2026 : exploration (sans IA) de quelques sites déjà connus, à tour de rôle — sources actives et sites des clubs connus —
  // pour leurs liens « billetterie / agenda » et les billetteries de leurs pages événements schema.org.
  if (!candidatsListe && explorer > 0) {
    const sites = [...new Map([...doc.sources.filter((s) => s.statut === 'active').map((s) => s.url), ...['contenus/lieux-nuit.json', 'contenus/lieux-manuels.json'].flatMap((f) => (lire(path.join(root, f), {}).lieux || []).filter((l) => l && !l.retirer && /^https?:\/\//.test(l.site || '')).map((l) => l.site.trim()))].filter((u) => !pasUneSource(u)).map((u) => [normUrl(u), u])).values()];
    const finExplo = Math.min(fin, Date.now() + Math.max(1, minutes / 4) * 60e3);
    for (let i = 0; i < Math.min(explorer, sites.length) && Date.now() < finExplo; i++) {
      const u = sites[(doc.curseur_liens + i) % sites.length]; bilan.sites_explores++;
      if (!(await robots(u)).ok) continue;
      try { garderPistes(pistesDesPages([{ html: await lireHtml(u), url: u }], { villes, voisines: parUrl.get(normUrl(u))?.statut === 'active', depuis: u })); } catch { /* site illisible : on passe au suivant */ }
    }
    doc.curseur_liens = sites.length ? (doc.curseur_liens + bilan.sites_explores) % sites.length : 0;
  }
  const faites = [];
  const nouveaux = (candidatsListe || await candidats({ root, config, recherche: recherche === undefined ? rechercheGratuite() : recherche, now, requetes: requetesDuJour({ now, deja: doc.recherches, n: requetesParPassage }), faites, pistes: doc.pistes })).filter((c) => !parUrl.has(normUrl(c.url)));
  for (const q of faites) doc.recherches[q] = jour;
  bilan.requetes = faites.length;
  doc.recherches = Object.fromEntries(Object.entries(doc.recherches).filter(([, d]) => t0 - Date.parse(d) < 120 * 864e5));
  // Les nouveaux d'abord par type (un peu de chaque), pour ne pas passer toute la place à un seul gisement.
  const parType = {}; for (const c of nouveaux) (parType[c.type] ||= []).push(c);
  const melange = []; for (let i = 0; Object.values(parType).some((l) => l.length > i); i++) for (const l of Object.values(parType)) if (l[i]) melange.push(l[i]);
  // Puis deux nouveaux pour une source rejetée à revoir : les nouvelles pistes ne bloquent jamais les nouveaux essais, et inversement.
  for (let i = 0, j = 0; i < melange.length || j < revoir.length;) { if (i < melange.length) liste.push(melange[i++]); if (i < melange.length && i % 2 === 1) liste.push(melange[i++]); if (j < revoir.length) liste.push(revoir[j++]); }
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
    if (r.exclusion) { s.exclusion = r.exclusion; bilan.exclues_mentions++; }
    if (r.lues?.length) garderPistes(pistesDesPages(r.lues, { villes, voisines: r.statut === 'active', depuis: s.url }));
    if (r.pages?.length) s.pages = r.pages.slice(0, 3);
    if (avant === 'active' && r.statut !== 'active' && !r.exclusion) {
      s.vides = (s.vides || 0) + 1;
      s.statut = s.vides >= 3 ? 'a_retester' : 'active';
      if (s.vides >= 3) s.raison = `3 passages de suite sans soirée (${r.raison})`;
    } else { s.statut = r.statut; if (r.statut === 'active') s.vides = 0; }
    if (r.statut === 'active') { s.exemples = r.evenements.slice(0, 5).map((e) => ({ nom: e.name, debut: e.start, lieu: [e.venue, e.city].filter(Boolean).join(', ') })); s.soirees_publiees = soireesPubliees(r.evenements, publiees); bilan.soirees_en_plus += r.soirees; if (avant !== 'active') { bilan.activees++; s.activee_le = jour; } }
    else { s.exemples = []; s.soirees_publiees = 0; }
    if (r.statut !== 'active' && s.statut === 'rejetee') bilan.rejetees++;
    else if (r.statut !== 'active' && s.statut === 'a_retester') bilan.a_retester++;
  }
  // Pistes testées retirées de la file ; file bornée (les plus anciennes d'abord testées, puis oubliées au-delà de 400).
  doc.pistes = doc.pistes.filter((p) => !parUrl.has(normUrl(p.url)) && estCandidat(p.url, connus)).slice(-400);
  doc.passages = [...doc.passages, bilan].slice(-60);
  doc.maj = now.toISOString();
  doc.resume = { actives: doc.sources.filter((s) => s.statut === 'active').length, rejetees: doc.sources.filter((s) => s.statut === 'rejetee').length, a_retester: doc.sources.filter((s) => s.statut === 'a_retester').length, candidats_restants: Math.max(0, nouveaux.length - bilan.nouvelles), pistes_en_attente: doc.pistes.length, recherches_restantes: requetesDuJour({ now, deja: doc.recherches, n: 1000 }).length, exclues_mentions: doc.sources.filter((s) => s.exclusion).length, ingenieurs: equipe.map((m) => m.nom) };
  if (ecrire) { mkdirSync(path.dirname(F), { recursive: true }); writeFileSync(F, `${JSON.stringify(doc, null, 1)}\n`); }
  log(`Nouvelles sources : ${bilan.sites_explores} site(s) explorés, ${bilan.requetes} recherche(s), ${bilan.pistes_trouvees} piste(s) trouvée(s) ; ${bilan.testes} test(s), ${bilan.nouvelles} nouvelle(s), ${bilan.activees} activée(s), ${bilan.rejetees} rejetée(s), ${bilan.a_retester} à retester ; ${doc.resume.actives} source(s) active(s), ${bilan.soirees_en_plus} soirée(s) lues sur les sources actives.`);
  return doc;
}

/** Recherche web gratuite (Tavily) seulement si sa clé est présente ; jamais d'IA payante. */
export function rechercheGratuite() {
  if (!process.env.TAVILY_API_KEY) return null;
  return async (q) => (await import('./llm.mjs')).tavily(q, { max: 8, secondaire: true });
}

// Contrôle terrain du 02/01/2027 (le-mensuel.com : « ★ Palais Nikaia : Keen'V "À nos 20 ans" », lieu affiché « Nice ») : l'agenda
// écrit la salle en tête du titre (« ★ La Palestre : Garou », « ★ TDG : Bertrand Belin ») et ne donne que la ville comme lieu. Quand
// le lieu relevé est vide ou n'est que la ville, la salle écrite dans le titre devient le lieu et le titre garde le spectacle seul.
// Rien n'est deviné : sans l'étoile et ce préfixe, le lieu reste la ville. L'étoile seule (« coup de cœur » de l'agenda) est retirée du titre.
export function lieuDuTitre(e = {}) {
  if (typeof e?.name !== 'string') return e;
  const nu = e.name.replace(/^\s*[★☆*]\s*/, '');
  // seulement derrière l'étoile de l'agenda (« Concert : X » ou « Jazz : Y » sans étoile ne sont pas des salles)
  const m = nu !== e.name && nu.match(/^([^:«"“]{2,40}?)\s*:\s*(\S.{2,})$/);
  const memeVille = !e.venue || sansAccent(String(e.venue)).trim() === sansAccent(String(e.city || '')).trim();
  if (m && memeVille && !/^\d|https?$/i.test(m[1].trim()) && sansAccent(m[1]).trim() !== sansAccent(String(e.city || '')).trim()) return { ...e, name: m[2].trim(), venue: m[1].trim() };
  return nu === e.name ? e : { ...e, name: nu };
}

/**
 * Lecture des sources actives par la collecte (collectEvents) : relevé gardé 12 h (contenus/sources-auto-releve.json),
 * 2 minutes et 30 sources au plus (les plus utiles d’abord), mêmes filtres que les autres sources (zone, « pas une soirée Teufy », saison).
 */
export async function lireSourcesAuto({ root = ROOT, now = new Date(), lireHtml = (u) => fetchHtml(u, 2), robots = gardienRobots(), heures = 12, minutes = 2, max = 30, log = () => {} } = {}) {
  const F = path.join(root, 'contenus', 'sources-auto-releve.json');
  const cache = lire(F, { maj: null, evenements: [] });
  // Veille du 14/12/2026 : un relevé gardé d'avant la correction (« Agenda Cote d&#039;Azur (06) ») est nettoyé à la lecture.
  const propre = (e) => { if (typeof e?.organisateur !== 'string') return e; const { organisateur, ...x } = e; const o = nomOrganisateurSource(decoderEntites(organisateur)); return o ? { ...x, organisateur: o } : x; };
  // Comité, 21/12/2026 (« spectacles-sans-genre ») : le relevé gardé d'avant la règle est filtré à la lecture.
  const avenir = (l) => (l || []).filter((e) => Date.parse(e.start) > now.getTime() - 6 * 3600e3 && ditSoireeOuConcert(e) && !(e.url && pasUneSource(e.url))).map(propre).map(lieuDuTitre); // terrain 02/01/2027 : relevé gardé d'avant la règle // 30/12 : sites écartés (mentions légales)
  if (cache.maj && now.getTime() - Date.parse(cache.maj) < heures * 3600e3) return avenir(cache.evenements);
  // 30/12/2026 : plus de sources actives grâce à la découverte élargie ; les plus utiles d'abord (soirées publiées, puis soirées lues).
  const actives = (lire(path.join(root, 'contenus', 'sources-auto.json'), {}).sources || []).filter((s) => s.statut === 'active' && !pasUneSource(s.url)).sort((a, b) => (b.soirees_publiees || 0) - (a.soirees_publiees || 0) || (b.soirees || 0) - (a.soirees || 0)).slice(0, max);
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
  const doc = await decouvrir({ minutes: Number(process.env.SOURCES_MINUTES) || 5 });
  versVeilleTechnique(doc);
}
