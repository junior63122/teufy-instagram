// Zone et jour attestés par la SOURCE d'une soirée (31/12/2026, sans IA).
// Contrôle du 31/12/2026 : « Girls Night Bringue » publiée « Ven 1 · Bringue, Nice » alors que le post de @bringue_party annonçait
// « SAMEDI 2 JANVIER » à @la.nuit.paris (Paris) ; « Bringue Techno Night » (Strasbourg, @lerafiot_club) et l'actu « Concorde
// Atlantique » (Paris) avaient aussi été placées à Nice. Cause : la veille lit les posts des comptes suivis avec une consigne
// « Côte d'Azur » et l'IA y écrit Nice quand la ville manque ; puis la lecture de la page (src/sources.mjs, enrich) marquait la
// fiche « vérifiée » dès que son NOM figurait sur la page, sans regarder la ville ni le jour. Ce module dit, à partir du seul
// texte de la source (légende, affiche lue, comptes tagués), si la zone est attestée, si la source prouve une ville hors zone,
// et si le jour de la semaine écrit concorde avec la date de la fiche.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Traits d'union typographiques (« Aix‑en‑Provence » avec U+2011, relevé le 31/12/2026) ramenés au trait d'union simple.
const sansAccent = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`]/g, "'").replace(/[\u2010-\u2015]/g, '-');
const echap = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Communes et noms de la zone couverte (Alpes-Maritimes, Monaco, Var). Les villes des posts (config.villes) et du site
// (VILLES_SITE) s'y ajoutent à l'appel.
const COMMUNES_ZONE = ['nice', 'cannes', 'antibes', 'juan-les-pins', 'juan les pins', 'monaco', 'monte-carlo', 'monte carlo', 'menton', 'cagnes-sur-mer', 'cagnes',
  'saint-laurent-du-var', 'villefranche-sur-mer', 'villefranche', 'beaulieu-sur-mer', 'eze', 'cap-d\'ail', 'roquebrune-cap-martin', 'grasse', 'mandelieu', 'theoule',
  'golfe-juan', 'vallauris', 'valbonne', 'sophia-antipolis', 'sophia antipolis', 'biot', 'villeneuve-loubet', 'saint-tropez', 'st-tropez', 'st tropez', 'frejus',
  'saint-raphael', 'st-raphael', 'sainte-maxime', 'ramatuelle', 'carros', 'la colle-sur-loup', 'vence', 'saint-paul-de-vence', 'le cannet', 'mougins', 'toulon',
  'hyeres', 'la seyne-sur-mer', 'la seyne', 'six-fours', 'sanary', 'bandol', 'draguignan', 'cogolin', 'grimaud', 'gassin', 'beausoleil', 'isola 2000', 'auron', 'valberg',
  'cote d\'azur', 'french riviera', 'riviera', 'principaute', 'vieux-nice', 'vieux nice'];
// Habitants (le public visé par un post : « les Niçoises », « les Parisiennes »).
const HABITANTS_ZONE = ['nicois', 'cannois', 'antibois', 'monegasque', 'mentonnais', 'toulonnais', 'azureen', 'raphaelois', 'tropezien', 'grassois', 'frejusien', 'hyerois'];
// Grandes villes hors zone (et leurs habitants). Marseille, Aix et Avignon sont hors zone (Bouches-du-Rhône, Vaucluse).
const VILLES_HORS = ['paris', 'lyon', 'marseille', 'strasbourg', 'lille', 'bordeaux', 'toulouse', 'nantes', 'montpellier', 'nimes', 'rennes', 'grenoble',
  'aix-en-provence', 'avignon', 'dijon', 'reims', 'metz', 'nancy', 'rouen', 'clermont-ferrand', 'limoges', 'perpignan', 'brest', 'angers', 'le havre', 'saint-etienne',
  'orleans', 'mulhouse', 'caen', 'annecy', 'bruxelles', 'geneve', 'lausanne', 'londres', 'london', 'barcelone', 'barcelona', 'madrid', 'berlin', 'amsterdam',
  // 31/12/2026 (archives des soirées passées) : villes hors zone relevées sur d'anciennes fiches de l'agenda de la Côte.
  'torino', 'turin', 'genova', 'vitrolles', 'arles', 'beziers'];
const HABITANTS_HORS = { parisien: 'Paris', lyonnais: 'Lyon', marseillais: 'Marseille', strasbourgeois: 'Strasbourg', lillois: 'Lille', bordelais: 'Bordeaux',
  toulousain: 'Toulouse', nantais: 'Nantes', montpellierain: 'Montpellier', nimois: 'Nîmes', rennais: 'Rennes', grenoblois: 'Grenoble', bruxellois: 'Bruxelles',
  genevois: 'Genève', londonien: 'Londres' };
// Une ville dans un nom de rue ou d'établissement de la zone n'est pas une ville (« Café de Paris » à Monaco, « Hôtel de Paris »,
// « boulevard de Strasbourg » à Toulon, « Paris Hilton »…), ni un club de foot.
const FAUSSE_VILLE = new RegExp(String.raw`\b(?:rue|avenue|av\.?|boulevard|bd|route|place|quai|chemin|allee|cours|impasse|square|hotel|cafe|bar|gare|porte|pont|faubourg|traverse|montee)\s+(?:de\s+la\s+|de\s+|du\s+|d')?(?:${VILLES_HORS.map(echap).join('|')})\b|\bparis\s+(?:hilton|saint-germain|sg|fc)\b|\bpsg\b|\bolympique\s+(?:de\s+)?(?:marseille|lyonnais)\b|\b(?:venu[es]?\s+(?:tout\s+droit\s+)?de|originaires?\s+de|bas[ée]e?s?\s+a|based\s+in|ne[e]?\s+a)\s+(?:${VILLES_HORS.map(echap).join('|')})\b|\bfrom\s+(?:${VILLES_HORS.map(echap).join('|')})\b|\b(?:${VILLES_HORS.map(echap).join('|')})\s*(?:\/|,)\s*(?:fashion\s+week)`, 'g');
// « hors Côte d'Azur », « loin de Nice » : la zone est citée pour dire qu'on n'y est pas.
const NEGATION_ZONE = /\b(?:hors|loin|en dehors)\s+(?:de\s+(?:la\s+)?|du\s+|d')?(?:cote d'azur|nice|la cote|riviera|zone)\b[^.,;)]*/g;

// Comptes de lieux connus hors zone (relus à la main : contenus/comptes-hors-zone.json).
let COMPTES_HORS;
export function comptesHorsZone() {
  return (COMPTES_HORS ??= (() => { try { return JSON.parse(readFileSync(path.join(ROOT, 'contenus', 'comptes-hors-zone.json'), 'utf8')).comptes || {}; } catch { return {}; } })());
}
// Comptes de lieux de la zone (nom du lieu → compte, contenus/comptes-lieux.json).
let COMPTES_ZONE;
export function comptesZone() {
  return (COMPTES_ZONE ??= (() => { try { return new Set(Object.values(JSON.parse(readFileSync(path.join(ROOT, 'contenus', 'comptes-lieux.json'), 'utf8'))).filter((v) => typeof v === 'string').map((v) => v.toLowerCase())); } catch { return new Set(); } })());
}

const motEntier = (x) => new RegExp(String.raw`(?:^|[^a-z0-9])${echap(x).replace(/-/g, '[- ]')}(?:$|[^a-z0-9])`);
const RE_ZONE_CACHE = new Map();
const reZone = (villes) => { const k = villes.join('|'); if (!RE_ZONE_CACHE.has(k)) RE_ZONE_CACHE.set(k, [...new Set([...COMMUNES_ZONE, ...villes.map(sansAccent)])].filter((v) => v.length >= 3).map((v) => [v, motEntier(v)])); return RE_ZONE_CACHE.get(k); };
// « nice » est aussi un mot anglais (« have a nice night », « so nice ») : la ville seulement écrite « Nice » / « NICE » hors de ces tournures.
const NICE_ANGLAIS_AVANT = /(?:\b(?:so|very|too|really|be|is|are|was|were|such|a|how|looks?|feels?)\s+)$/i;
const NICE_ANGLAIS_APRES = /^\s*(?:to|one|vibes?|day|night|time|work|job|try|people|crowd|music|weekend|week-end)\b/i;
function niceVille(texte) {
  for (const m of texte.matchAll(/(?<![\p{L}\d])(Nice|NICE|nice)(?![\p{L}\d])/gu)) {
    const avant = texte.slice(Math.max(0, m.index - 20), m.index), apres = texte.slice(m.index + m[0].length, m.index + m[0].length + 20);
    if (m[1] === 'nice' && !/(?:\b(?:à|a|au|de|d'|in|at|sur|vers|sud|centre)\s+|@)$/i.test(avant)) continue;
    if (NICE_ANGLAIS_AVANT.test(avant) && !/à\s+$/.test(avant)) continue;
    if (NICE_ANGLAIS_APRES.test(apres) && !/(?:à|au|de|d')\s+$/i.test(avant)) continue;
    return true;
  }
  return false;
}
const RE_HORS = VILLES_HORS.map((v) => [v, motEntier(v)]);
const ecrire = (v) => v.split(/([- ])/).map((m) => (m.length > 1 ? m[0].toUpperCase() + m.slice(1) : m)).join('');
// Code postal : 06xxx, 83xxx, 98000 (zone) ; tout autre code à 5 chiffres suivi d'une ville est hors zone.
const CP_ZONE = /\b(?:06\d{3}|83\d{3}|98000)\b/;
const CP_HORS = /\b(?!06|83|98)\d{5}\s+[a-z][a-z' -]{2,}/;

/** Comptes cités dans un texte (« @la.nuit.paris ») ou donnés à part (handles sans @). */
export function comptesDuTexte(texte = '', autres = []) {
  return [...new Set([...String(texte).matchAll(/@([a-z0-9._]{2,30})/gi)].map((m) => m[1].replace(/\.$/, '').toLowerCase()).concat((autres || []).map((h) => String(h || '').replace(/^@/, '').toLowerCase())).filter(Boolean))];
}

/**
 * Zone d'après le texte de la source. Renvoie { zone: [communes de la zone citées], hors: [preuves hors zone], verdict } :
 *  - 'hors'    : la source cite une ville, des habitants, un code postal ou un compte de lieu hors zone, et aucune commune de la zone ;
 *  - 'cote'    : la source atteste une commune de la zone (nom, habitants, code postal, compte d'un lieu de la zone) et rien d'autre ;
 *  - 'ambigu'  : les deux (tournée, artiste venu d'ailleurs…) : jamais une preuve, ni dans un sens ni dans l'autre ;
 *  - 'inconnu' : rien d'attesté.
 * `comptes` : comptes tagués (lieu, organisateur) à examiner en plus de ceux écrits dans le texte. `villes` : communes en plus.
 */
// Bio des comptes lus par l'API officielle (contenus/comptes-verifies.json) : « 📍 Montpellier » (Dieze Warehouse), « Techno niçoise »
// (L'Antre). Classée une fois : 'hors', 'cote' ou rien.
let BIOS;
export function zoneDesBios() {
  return (BIOS ??= (() => { const m = new Map(); try { for (const [h, v] of Object.entries(JSON.parse(readFileSync(path.join(ROOT, 'contenus', 'comptes-verifies.json'), 'utf8')))) {
    if (!v?.ok || !(v.bio || v.nom)) continue; const r = zoneDeLaSource(`${v.nom || ''} \n ${v.bio || ''}`, { bios: false });
    if (r.verdict === 'hors' || r.verdict === 'cote') m.set(h.toLowerCase(), { verdict: r.verdict, preuve: (r.verdict === 'hors' ? r.hors : r.zone).join(' ; ') }); } } catch { /* pas de relevé */ } return m; })());
}

export function zoneDeLaSource(texte = '', { comptes = [], villes = [], horsConnus = comptesHorsZone(), zoneConnus = comptesZone(), bios = true } = {}) {
  const brut = sansAccent(texte);
  const t = brut.replace(FAUSSE_VILLE, ' ').replace(NEGATION_ZONE, ' ');
  const zone = new Set(), hors = new Set();
  for (const [v, re] of reZone(villes)) if (re.test(t) && (v !== 'nice' || niceVille(String(texte).replace(/[’`]/g, "'")))) zone.add(v);
  for (const h of HABITANTS_ZONE) if (new RegExp(String.raw`\b${h}(?:e|es|s|ne|nes)?\b`).test(t)) zone.add(h);
  if (CP_ZONE.test(t)) zone.add('code postal de la zone');
  for (const [v, re] of RE_HORS) if (re.test(t)) hors.add(`ville : ${ecrire(v)}`);
  for (const [h, ville] of Object.entries(HABITANTS_HORS)) if (new RegExp(String.raw`\b${h}(?:e|es|s|ne|nes)?\b`).test(t)) hors.add(`public : habitants de ${ville}`);
  const cp = t.match(CP_HORS); if (cp && !CP_ZONE.test(cp[0])) hors.add(`code postal ${cp[0].trim()}`);
  for (const c of comptesDuTexte(texte, comptes)) {
    if (horsConnus[c]) { hors.add(`compte de lieu hors zone : @${c} (${horsConnus[c].ville || horsConnus[c]})`); continue; }
    // Ville en mot séparé dans le compte (« la.nuit.paris », « club_lyon ») : un compte local, pas une ville citée en passant.
    const mots = c.split(/[._]+/);
    const vh = VILLES_HORS.find((v) => !v.includes(' ') && !v.includes('-') && mots.includes(v));
    if (vh && mots.length >= 2) { hors.add(`compte de lieu hors zone : @${c} (${ecrire(vh)})`); continue; }
    if (zoneConnus.has(c)) { zone.add(`compte de lieu de la zone : @${c}`); continue; }
    const b = bios ? (bios === true ? zoneDesBios() : bios).get(c) : null;
    if (b?.verdict === 'hors') { hors.add(`compte basé hors zone : @${c} (bio : ${b.preuve})`); continue; }
    if (b?.verdict === 'cote') { zone.add(`compte de la zone : @${c} (bio)`); continue; }
    const vz = [...COMMUNES_ZONE, ...villes.map(sansAccent)].find((v) => !/[ '-]/.test(v) && v.length >= 4 && mots.includes(v));
    if (vz && mots.length >= 2) zone.add(`compte de la zone : @${c}`);
  }
  const verdict = hors.size && !zone.size ? 'hors' : zone.size && !hors.size ? 'cote' : zone.size ? 'ambigu' : 'inconnu';
  return { zone: [...zone], hors: [...hors], verdict };
}

// --- Jour de la semaine ---------------------------------------------------------------------------------------
const JOURS = { lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6, dimanche: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 0 };
const MOIS = { janvier: 1, janv: 1, jan: 1, january: 1, fevrier: 2, fevr: 2, fev: 2, february: 2, feb: 2, mars: 3, march: 3, mar: 3, avril: 4, april: 4, avr: 4, apr: 4, mai: 5, may: 5,
  juin: 6, june: 6, juillet: 7, juil: 7, july: 7, aout: 8, august: 8, aug: 8, septembre: 9, sept: 9, sep: 9, september: 9, octobre: 10, oct: 10, october: 10,
  novembre: 11, nov: 11, november: 11, decembre: 12, dec: 12, december: 12 };
const RE_JOUR_DATE = new RegExp(String.raw`\b(${Object.keys(JOURS).join('|')})\s+(\d{1,2})(?:er|st|nd|rd|th|e)?(?:\s+(${Object.keys(MOIS).sort((a, b) => b.length - a.length).join('|')})\b\.?)?`, 'g');
const NOMS_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const partsParis = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const jourSemaine = (j) => new Date(`${j}T12:00:00Z`).getUTCDay();

/** Nuit de la fiche (même convention que l'affichage : une soirée qui commence avant 5 h est la nuit de la veille), en AAAA-MM-JJ. */
export function nuitDeLaFiche(start) {
  const t = Date.parse(start); if (!Number.isFinite(t)) return null;
  const p = partsParis(t - 5 * 3600e3); return iso(+p.year, +p.month, +p.day);
}

/** Dates écrites avec leur jour dans le texte (« SAMEDI 2 JANVIER ») : [{ ecrit, jour (0-6), date (AAAA-MM-JJ, année la plus proche de `pres`) }]. */
export function joursDatesDuTexte(texte = '', pres = Date.now()) {
  const p = partsParis(pres), out = [];
  for (const m of sansAccent(texte).matchAll(RE_JOUR_DATE)) {
    const n = +m[2]; if (n < 1 || n > 31) continue;
    const mois = m[3] ? MOIS[m[3]] : null;
    // Année et mois les plus proches de la fiche (un post de décembre qui annonce « samedi 2 janvier » parle de janvier suivant).
    const cands = [];
    for (const dy of [-1, 0, 1]) for (let mm = 1; mm <= 12; mm++) { if (mois && mm !== mois) continue; const y = +p.year + dy; const d = new Date(Date.UTC(y, mm - 1, n, 12)); if (d.getUTCMonth() !== mm - 1) continue; cands.push(d); }
    const ref = Date.parse(`${iso(+p.year, +p.month, +p.day)}T12:00:00Z`);
    cands.sort((a, b) => Math.abs(a - ref) - Math.abs(b - ref));
    if (!cands.length || (!mois && Math.abs(cands[0] - ref) > 20 * 864e5)) continue;
    out.push({ ecrit: m[0].trim(), jour: JOURS[m[1]], date: cands[0].toISOString().slice(0, 10) });
  }
  return out;
}

/**
 * Jour de la semaine de la source contre la date de la fiche. null si rien à redire (aucune date écrite avec son jour, ou l'une
 * d'elles est la nuit de la fiche) ; sinon { preuve, date_source } : date_source est la date écrite par la source quand elle est
 * seule et cohérente (son jour est bien celui du calendrier), sinon null.
 */
export function jourContredit(texte = '', start) {
  const nuit = nuitDeLaFiche(start); if (!nuit) return null;
  const dates = joursDatesDuTexte(texte, Date.parse(start));
  if (!dates.length) return null;
  const calendrier = (() => { const q = partsParis(Date.parse(start)); return iso(+q.year, +q.month, +q.day); })();
  // Une date écrite qui tombe sur la nuit de la fiche (ou sur son jour du calendrier, pour un after entre 0 h 01 et 5 h) et dont le
  // jour concorde : rien à redire. 00 h 00 pile est l'heure bouche-trou d'une date lue sans heure (Girls Night Bringue : « SAMEDI 2
  // JANVIER » lu « 2027-01-02T00:00 », affiché « Ven 1 ») : seule la nuit de la fiche compte alors.
  const minuitPile = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(start)) === '00:00';
  if (dates.some((d) => (d.date === nuit || (d.date === calendrier && !minuitPile)) && d.jour === jourSemaine(d.date))) return null;
  const coherentes = [...new Set(dates.filter((d) => d.jour === jourSemaine(d.date)).map((d) => d.date))];
  const fiche = `${NOMS_JOURS[jourSemaine(nuit)]} ${+nuit.slice(8)}/${+nuit.slice(5, 7)}`;
  return { preuve: `la source écrit « ${dates.map((d) => d.ecrit).join(' », « ')} », la fiche dit ${fiche}`, date_source: coherentes.length === 1 ? coherentes[0] : null };
}

/** Texte de la source d'une fiche, quand la collecte l'a gardé (légende du post, texte de l'affiche lue). */
export const texteSourceDe = (e = {}) => [e.texte_source, e._texte_source].filter((x) => typeof x === 'string' && x.trim()).join('\n');

/**
 * Preuve qu'une fiche n'est pas sur la Côte, sans IA : marque posée par la collecte (hors_zone), ou texte de la source (gardé dans
 * texte_source) qui cite une ville ou un lieu hors zone sans commune de la zone, ou texte de la fiche (description, accroche, nom,
 * lieu) qui le fait. null sinon. Le texte écrit par l'IA pour la fiche n'atteste jamais la zone à lui seul, mais une ville hors zone
 * qu'il cite (« soirée club à Paris ») suffit si rien d'autre ne cite la zone.
 */
export function preuveHorsZone(e = {}, { villes = [] } = {}) {
  if (e.hors_zone) return String(e.hors_zone);
  const src = texteSourceDe(e);
  const comptes = Array.isArray(e.instagram) ? e.instagram : [];
  if (src) { const z = zoneDeLaSource(src, { comptes, villes }); if (z.verdict === 'hors') return `source : ${z.hors.join(' ; ')}`; if (z.verdict !== 'inconnu') return null; }
  // Texte de la fiche (écrit par l'IA de la veille ou de la recherche) : seulement pour une fiche lue sur un réseau social, par la
  // veille, la recherche web ou un agrégateur, et seulement sur une ville, un code postal ou un compte de lieu (« le DJ parisien »
  // d'une soirée niçoise n'est pas une preuve).
  if (!(ficheDeReseau(e) || e.source === 'web' || e.source === 'source-auto')) return null;
  const fiche = [e.name, e.description, e.accroche].filter(Boolean).join(' \n ');
  const z = zoneDeLaSource(fiche, { comptes, villes });
  const fortes = z.hors.filter((h) => !h.startsWith('public'));
  return !z.zone.length && fortes.length ? `fiche : ${fortes.join(' ; ')}` : null;
}

/** Source d'une fiche lue par la veille ou un réseau social (ville et date écrites par l'IA à partir d'un post). */
export const ficheDeReseau = (e = {}) => e.via_veille === true || /instagram|facebook/i.test(String(e.source_site || '')) || (Array.isArray(e.sources_sites) && e.sources_sites.some((s) => /instagram/i.test(String(s))) && /instagram\.com\//i.test(String(e.url || '')));

/** La ville de la fiche est-elle attestée par sa source ? (true / false ; null si la source n'a pas été gardée). */
export function villeAttestee(e = {}, { villes = [] } = {}) {
  const src = texteSourceDe(e);
  if (!src) return null;
  return zoneDeLaSource(src, { comptes: Array.isArray(e.instagram) ? e.instagram : [], villes }).verdict === 'cote';
}

// Lieux connus de la zone (contenus/lieux-nuit.json) : un post qui écrit le nom d'un de ces lieux atteste la zone (« ce samedi à
// L'Antre »), à condition que le nom soit assez distinctif (5 lettres au moins, pas un mot courant).
const NOMS_COURANTS = /^(?:club|le club|bar|la nuit|nuit|soiree|party|the club|plage|beach|rooftop|terrasse|town|house|garden|lounge|social club|studio)$/;
let LIEUX_ZONE;
export function lieuxZone() {
  return (LIEUX_ZONE ??= (() => { try { return (JSON.parse(readFileSync(path.join(ROOT, 'contenus', 'lieux-nuit.json'), 'utf8')).lieux || [])
    .filter((l) => l?.nom && l.ville && zoneDeLaSource(`à ${l.ville}`, { zoneConnus: new Set(), horsConnus: {}, bios: false }).verdict === 'cote')
    .map((l) => sansAccent(l.nom).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()).filter((n) => n.length >= 5 && !NOMS_COURANTS.test(n)); } catch { return []; } })());
}
export const lieuDeLaZoneCite = (texte = '', lieux = lieuxZone()) => { const t = ` ${sansAccent(texte).replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ')} `; return lieux.find((n) => t.includes(` ${n} `)) || null; };

const parisMinuit = (j) => { const [y, m, d] = j.split('-').map(Number); const guess = Date.UTC(y, m - 1, d, 23, 59); const p = partsParis(guess);
  const dec = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, new Date(guess).getUTCMinutes()) - guess; return new Date(guess - dec).toISOString(); };

/**
 * Contrôle sans IA d'une fiche lue dans un post (veille, recherche Instagram), avec le texte de ce post (légende, affiche lue).
 * Renvoie { fiche } (corrigée et marquée) ou { fiche: null, raison } si elle n'est pas sur la Côte :
 *  - ville ou lieu hors zone cité sans commune de la zone, ou rien qui atteste la zone (ni commune, ni compte ou lieu de la zone) :
 *    écartée ;
 *  - zone attestée mais aussi une ville hors zone (tournée) : gardée, jamais « vérifiée » (confiance 0,8 au plus) ;
 *  - jour de la semaine contredit : date de la source reprise si elle est seule et cohérente (heure inconnue), sinon fiche douteuse.
 * La fiche garde le texte de sa source (texte_source, 700 caractères), relu par preuveHorsZone à chaque collecte.
 */
export function controlerFicheReseau(e, texte = '', { comptes = [], villes = [] } = {}) {
  const src = String(texte || '').slice(0, 700);
  if (!src.trim()) return { fiche: e };
  const tous = [...new Set([...(comptes || []), ...(Array.isArray(e.instagram) ? e.instagram : [])].map((h) => String(h || '').replace(/^@/, '').toLowerCase()).filter(Boolean))];
  const z = zoneDeLaSource(src, { comptes: tous, villes });
  if (z.verdict === 'hors') return { fiche: null, raison: `hors zone d'après la source (${z.hors.join(' ; ')})` };
  const lieu = z.verdict === 'inconnu' ? lieuDeLaZoneCite(src) : null;
  if (z.verdict === 'inconnu' && !lieu) return { fiche: null, raison: 'aucune commune, aucun compte ni aucun lieu de la zone dans la source' };
  let f = { ...e, texte_source: src };
  if (z.verdict === 'ambigu') f = { ...f, ville_non_attestee: true, verifie: false, confiance: Math.min(f.confiance ?? 0.8, 0.8), _zone_ambigue: z.hors };
  const j = jourContredit(src, f.start);
  if (j?.date_source) f = { ...f, start: parisMinuit(j.date_source), heure_inconnue: true, _jour_corrige: j.preuve };
  else if (j) f = { ...f, douteux: true, verifie: false, _jour_contredit: j.preuve };
  return { fiche: f };
}

// --- Archives des soirées passées (31/12/2026) -------------------------------------------------------------------
// Une soirée passée garde une page « soirée terminée » (src/site.mjs, contenus/soirees-passees.json) seulement si elle était sur
// la Côte. Preuve écrite qu'elle ne l'était pas, d'après son ancienne fiche : rubrique « Ailleurs en France » ou « Occitanie » du
// site, ou ville et lieu de la fiche (avec les mots de son adresse) qui citent une ville hors zone sans commune de la zone. Sans
// ville ni lieu, l'adresse seule ne prouve rien (« dj-k-net-after-berlin-techno » est à L'Antre, Nice) : null.
export const RUBRIQUES_HORS_ZONE = ['Ailleurs en France', 'Occitanie'];
export function preuveArchiveHorsZone({ id = '', ville = '', lieu = '', rubrique = '' } = {}, { villes = [] } = {}) {
  if (RUBRIQUES_HORS_ZONE.includes(String(rubrique || '').trim())) return `rubrique « ${String(rubrique).trim()} » de l'ancienne fiche`;
  if (!String(ville || '').trim() && !String(lieu || '').trim()) return null;
  const mots = String(id || '').replace(/-\d{4}-\d{2}-\d{2}(?:-\d+)?$/, '').replace(/-/g, ' ');
  const z = zoneDeLaSource(`à ${ville || ''} \n ${lieu || ''} \n ${mots}`, { villes, horsConnus: {}, zoneConnus: new Set(), bios: false });
  return z.verdict === 'hors' ? `fiche : ${[ville, lieu].filter(Boolean).join(', ')} (${z.hors.join(' ; ')})` : null;
}
