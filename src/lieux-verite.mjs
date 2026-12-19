// Exactitude des lieux (contrôle terrain du 09/12/2026, lot « vérité ») : règles sans IA, appliquées à chaque construction du
// site et relues par outils/controle-donnees.mjs.
//  1. Un lieu ne vient que d'une source vérifiée. La liste écrite par la recherche web (contenus/lieux-nuit.json, Gemini) a
//     inventé des lieux avec un faux site (« Nikki Beach Menton » → nikkibeach.com/menton 404, « Le Club 55 » à Menton,
//     « Bar Le 8 », « Le Sunset » et « Le Bar des Amis » à Beausoleil : domaines inexistants) et mis « Ô Petit Monde » à La
//     Seyne. Une fiche de cette liste n'est publiée que si quelque chose d'autre prouve le lieu : la carte OpenStreetMap, une
//     fiche de l'équipe, un partenaire, une soirée de l'agenda, un compte Instagram confirmé, la vérification des lieux de
//     l'équipe (audits/verif-lieux) ou un site officiel qui n'est pas connu mort et qui porte le nom du lieu. Sinon : rien.
//  2. La ville d'un lieu est celle de son adresse : un code postal d'une seule commune fait foi (« Route de l'Épi, 83350 »
//     → Ramatuelle, pas Saint-Tropez ; « 06160 Antibes (Juan-les-Pins) » → Antibes) ; une position OpenStreetMap à plus de
//     8 km de la ville annoncée et à moins de 3 km d'une autre commune donne cette commune (La Séguinière : La Gaude, pas Valbonne).
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { memeLieu, motsDuLieu } from './lieux-doublons.mjs';
import { lienMortConnu } from './filtre-agenda.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f, d) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return d; } };
const sansAccent = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const cleVille = (v) => { const k = sansAccent(v).replace(/[^a-z]+/g, ' ').trim(); return /^(monaco|monte carlo)$/.test(k) ? 'monaco' : k; };

// Codes postaux qui ne désignent qu'UNE commune (Alpes-Maritimes, Monaco, Var). Un code partagé (06230, 06500, 83310, 83600…)
// n'est volontairement pas dans la table : on ne devine pas.
export const CODES_POSTAUX = {
  '06000': 'Nice', '06100': 'Nice', '06200': 'Nice', '06300': 'Nice', '06400': 'Cannes', '06150': 'Cannes', '06110': 'Le Cannet',
  '06160': 'Antibes', '06600': 'Antibes', '06220': 'Vallauris', '06210': 'Mandelieu-la-Napoule', '06590': 'Théoule-sur-Mer',
  '06250': 'Mougins', '06560': 'Valbonne', '06610': 'La Gaude', '06700': 'Saint-Laurent-du-Var', '06800': 'Cagnes-sur-Mer',
  '06270': 'Villeneuve-Loubet', '06410': 'Biot', '06130': 'Grasse', '06240': 'Beausoleil', '06190': 'Roquebrune-Cap-Martin',
  '06310': 'Beaulieu-sur-Mer', '98000': 'Monaco',
  '83000': 'Toulon', '83100': 'Toulon', '83200': 'Toulon', '83500': 'La Seyne-sur-Mer', '83140': 'Six-Fours-les-Plages',
  '83110': 'Sanary-sur-Mer', '83150': 'Bandol', '83400': 'Hyères', '83990': 'Saint-Tropez', '83350': 'Ramatuelle', '83580': 'Gassin',
  '83700': 'Saint-Raphaël', '83370': 'Fréjus', '83980': 'Le Lavandou', '83240': 'Cavalaire-sur-Mer', '83220': 'Le Pradet',
  '83130': 'La Garde', '83160': 'La Valette-du-Var', '83300': 'Draguignan',
};
/** Commune donnée par le code postal de l'adresse (seulement un code d'une seule commune), sinon ''. */
export function communeDeLAdresse(adresse) {
  for (const m of String(adresse || '').matchAll(/(?<!\d)(\d{5})(?!\d)/g)) if (CODES_POSTAUX[m[1]]) return CODES_POSTAUX[m[1]];
  return '';
}

// Centres des communes (mairie, à quelques centaines de mètres près) pour comparer une position OpenStreetMap à la ville annoncée.
export const COMMUNES = [
  ['Monaco', 43.7384, 7.4246], ['Beausoleil', 43.743, 7.422], ['Menton', 43.7747, 7.4975], ['Roquebrune-Cap-Martin', 43.76, 7.47],
  ['Villefranche-sur-Mer', 43.704, 7.311], ['Beaulieu-sur-Mer', 43.7075, 7.3322], ['Nice', 43.7009, 7.2683], ['Saint-Laurent-du-Var', 43.673, 7.19],
  ['Cagnes-sur-Mer', 43.6644, 7.1489], ['Villeneuve-Loubet', 43.6589, 7.1222], ['La Gaude', 43.7217, 7.1531], ['Saint-Jeannet', 43.7476, 7.1434],
  ['Vence', 43.7225, 7.112], ['Saint-Paul-de-Vence', 43.696, 7.122], ['La Colle-sur-Loup', 43.686, 7.104], ['Carros', 43.789, 7.188],
  ['Antibes', 43.5808, 7.1251], ['Biot', 43.628, 7.096], ['Valbonne', 43.6413, 7.0087], ['Vallauris', 43.578, 7.053], ['Le Cannet', 43.577, 7.019],
  ['Mougins', 43.6, 6.995], ['Cannes', 43.5528, 7.0174], ['Mandelieu-la-Napoule', 43.546, 6.938], ['Grasse', 43.658, 6.923],
  ['Saint-Raphaël', 43.425, 6.768], ['Fréjus', 43.433, 6.737], ['Sainte-Maxime', 43.309, 6.635], ['Saint-Tropez', 43.2692, 6.6389],
  ['Ramatuelle', 43.216, 6.611], ['Gassin', 43.228, 6.586], ['Grimaud', 43.2737, 6.5214], ['Cogolin', 43.2525, 6.5306],
  ['Cavalaire-sur-Mer', 43.1727, 6.5302], ['Le Lavandou', 43.1373, 6.3689], ['Hyères', 43.1204, 6.1286], ['La Garde', 43.1246, 6.0106],
  ['Toulon', 43.1242, 5.928], ['La Seyne-sur-Mer', 43.1007, 5.8788], ['Six-Fours-les-Plages', 43.0939, 5.8395], ['Sanary-sur-Mer', 43.1192, 5.8013],
  ['Bandol', 43.1364, 5.7531], ['Draguignan', 43.536, 6.464],
];
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 80.5);
// « Juan-les-Pins », « Golfe-Juan », « Monte-Carlo », « Saint-Aygulf » : quartiers d'une commune.
const QUARTIERS = { 'juan les pins': 'antibes', 'golfe juan': 'vallauris', 'monte carlo': 'monaco', 'saint aygulf': 'frejus', 'frejus plage': 'frejus', 'sophia antipolis': 'valbonne' };
const communeCle = (v) => { const k = cleVille(v); return QUARTIERS[k] || k; };
/**
 * Commune d'une position OpenStreetMap quand elle contredit la ville annoncée : à plus de 8 km du centre de la ville annoncée
 * (connue) et à moins de 3 km du centre d'une autre commune. Sinon '' (rien ne change).
 */
export function communeDuPoint(lat, lng, ville) {
  if (!Number.isFinite(+lat) || !Number.isFinite(+lng) || lat === null || lng === null) return '';
  const p = [+lat, +lng], annoncee = COMMUNES.find(([n]) => cleVille(n) === communeCle(ville));
  if (!annoncee || km(p, [annoncee[1], annoncee[2]]) <= 8) return '';
  const [proche] = [...COMMUNES].map((c) => [c, km(p, [c[1], c[2]])]).sort((a, b) => a[1] - b[1]);
  return proche && proche[1] < 3 && proche[0][0] !== annoncee[0] ? proche[0][0] : '';
}
/** Même commune (« Juan-les-Pins » et « Antibes », « Monte-Carlo » et « Monaco »). */
export const memeCommune = (a, b) => !!a && !!b && communeCle(a) === communeCle(b);
/** Commune à afficher pour une ville qui est un quartier, si une autre écriture du même lieu donne la commune. */
export const communeDuQuartier = (v) => { const k = cleVille(v); return QUARTIERS[k] ? (COMMUNES.find(([n]) => cleVille(n) === QUARTIERS[k]) || [''])[0] : ''; };

/** Le site du lieu porte son nom (domaine ou chemin) : « lescavesduroy.com » pour Les Caves du Roy, pas « montecarlosbm.com » seul. */
export function siteNommeLeLieu(l = {}) {
  let u; try { u = new URL(String(l.site || '')); } catch { return false; }
  const adresse = sansAccent(`${u.hostname} ${decodeURIComponent(u.pathname)}`).replace(/[^a-z0-9]+/g, '').replace(/(.)\1+/g, '$1');
  const mots = [...motsDuLieu(l.nom, l.ville).filter((m) => m.length >= 4), ...(String(l.nom || '').match(/\d{2,}/g) || [])]; // « Club 55 » : le nombre compte
  const brute = sansAccent(`${u.hostname} ${decodeURIComponent(u.pathname)}`).replace(/[^a-z0-9]+/g, '');
  return mots.some((m) => adresse.includes(m) || brute.includes(m));
}

/**
 * Preuve qu'un lieu existe (sinon '') : ce que l'équipe, la carte ou une source vérifiée en dit. `sources` : { osm, manuels,
 * verifs } (listes brutes de contenus/lieux-osm.json, contenus/lieux-manuels.json, audits/verif-lieux/*.json).
 */
export function preuveLieu(l = {}, { osm = [], manuels = [], verifs = [], morts } = {}) {
  if (l.partenaire) return 'partenaire';
  if (l.typeEquipe) return 'fiche de l’équipe';
  if (l.typeOsm || l.source_carte) return 'carte OpenStreetMap';
  if ((l.soirees || []).length) return 'soirées de l’agenda';
  if (l.instagram) return 'compte Instagram confirmé';
  const noms = [l.nom, ...(l.noms || [])].filter(Boolean);
  const pareil = (x) => noms.some((n) => memeLieu({ ...l, nom: n }, x) || (sansAccent(n).replace(/[^a-z0-9]/g, '') === sansAccent(x.nom).replace(/[^a-z0-9]/g, '') && memeCommune(l.ville, x.ville)));
  if (manuels.some((m) => m && !m.retirer && (m.type || m.adresse || m._source) && pareil(m))) return 'fiche de l’équipe';
  if (osm.some((o) => o && pareil(o))) return 'carte OpenStreetMap';
  if (verifs.some((v) => v && (v.slug === l.slug || pareil(v)) && ['ouvert', 'saisonnier'].includes(v.statut) && (v.sources || []).length)) return 'vérification des lieux';
  if (l.site && !lienMortConnu(l.site, morts) && siteNommeLeLieu(l)) return 'site officiel';
  return '';
}
let SOURCES;
/** Listes brutes des sources de lieux (lues une fois). */
export function sourcesLieux() {
  if (SOURCES) return SOURCES;
  let verifs = [];
  try { for (const f of readdirSync(path.join(ROOT, 'audits', 'verif-lieux')).filter((x) => /\.json$/.test(x))) verifs.push(...(lire(`audits/verif-lieux/${f}`, []) || [])); } catch {}
  return (SOURCES = { dementis: lire('contenus/lieux-dementis.json', {}).lieux || [], osm: lire('contenus/lieux-osm.json', {}).lieux || [], manuels: lire('contenus/lieux-manuels.json', {}).lieux || [], verifs });
}
/**
 * Lieu démenti (sinon '') : sans aucune preuve ET avec une preuve du contraire. Directeur, 09/12/2026 (« non » à la règle stricte
 * qui retirait ~25 lieux simplement faute de source) : un lieu sans source reste publié ; on ne retire que les lieux inventés,
 * c'est-à-dire dont le seul site connu est mort (domaine inexistant, 404 : les faux « Nikki Beach Menton », « Le Sunset »…) ou
 * qui sont la copie d'un lieu prouvé dans une autre commune (« Ô Petit Monde » à La Seyne, alors qu'il est à Sanary).
 */
export function lieuDementi(l = {}, sources = {}) {
  const cle = (x) => `${sansAccent(x?.nom || '').replace(/[^a-z0-9]/g, '')}|${sansAccent(x?.ville || '').replace(/[^a-z0-9]/g, '')}`;
  if ((sources.dementis || []).some((d) => cle(d) === cle(l))) return 'lieu démenti (contenus/lieux-dementis.json)';
  if (preuveLieu(l, sources)) return '';
  if (l.site && lienMortConnu(l.site, sources.morts)) return 'site inexistant';
  const n = sansAccent(l.nom || '').replace(/[^a-z0-9]/g, '');
  if (n.length >= 4 && [...(sources.manuels || []), ...(sources.osm || [])].some((x) => x && !x.retirer && x.nom && sansAccent(x.nom).replace(/[^a-z0-9]/g, '') === n && x.ville && !memeCommune(l.ville, x.ville))) return 'lieu prouvé dans une autre commune';
  return '';
}
/** Lieux publiables ; `ecartes` : lieux démentis (inventés), jamais publiés. Un lieu simplement sans source reste publié. */
export function lieuxSources(lieux = [], sources = sourcesLieux()) {
  const gardes = [], ecartes = [];
  for (const l of lieux) (lieuDementi(l, sources) ? ecartes : gardes).push(l);
  return { lieux: gardes, ecartes };
}

// --- Veille des sites de lieux (lot vérité : 14 liens « Site » morts sur les fiches, dont 9 domaines qui n'existent pas) ------------
// Chaque matin (outils/veille-technique.mjs, sans IA) : chaque site de lieu est résolu (DNS) puis ouvert (HTTP). Seuls les constats
// sûrs comptent : domaine inexistant (ENOTFOUND, deux fois) → « domaines » ; 404 ou 410 → « liens » de contenus/liens-morts.json.
// Un 403, un 429, une coupure ou un certificat refusé ne prouvent rien (robots bloqués) : jamais un lien retiré pour ça.
export async function constatSite(url, { resoudre, ouvrir } = {}) {
  let u; try { u = new URL(url); } catch { return ''; }
  for (let i = 0; i < 2; i++) {
    try { await resoudre(u.hostname); break; } catch (err) { if (!/ENOTFOUND|NXDOMAIN/i.test(String(err?.code || err?.message || err))) return ''; if (i === 1) return 'domaine'; }
  }
  try {
    const r = await ouvrir(url); if ([404, 410].includes(r?.status)) return 'lien';
    // Contrôle terrain du 19/12/2026 (F-07 : barathym.net, « WordPress › You need to login to access that page », WP Staging) : une
    // page qui ne montre qu'un écran de connexion n'est pas un site public. Constat sûr (le texte du site lui-même), pas un blocage.
    if (r?.status === 200 && typeof r.text === 'function' && PAGE_CONNEXION.test(String(await r.text()).slice(0, 30000))) return 'connexion';
    return '';
  } catch { return ''; }
}
export const PAGE_CONNEXION = /<title>[^<]*(?:you need to login to access that page|log in\s*(?:&lsaquo;|‹|&rsaquo;|›)|se connecter\s*(?:&lsaquo;|‹))|id=["']loginform["'][^>]*action=["'][^"']*wp-login\.php/i;
/** Ajoute les constats ({ url, constat }) à liens-morts.json (objet), sans doublon ; rend le nombre d'ajouts. */
export function ajouterLiensMorts(d, constats = [], le = new Date().toISOString().slice(0, 10)) {
  d.liens ||= []; d.domaines ||= []; let n = 0;
  for (const { url, constat } of constats) {
    let h = ''; try { h = new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { continue; }
    if (constat === 'domaine' && !d.domaines.some((x) => String(x.domaine || x).toLowerCase().replace(/^www\./, '') === h)) { d.domaines.push({ domaine: h, le, source: 'veille technique (sites des lieux) : domaine inexistant, deux résolutions DNS' }); n++; }
    if ((constat === 'lien' || constat === 'connexion') && !d.liens.some((x) => String(x.url || x).replace(/\/+$/, '') === url.replace(/\/+$/, ''))) { d.liens.push({ url, le, source: constat === 'connexion' ? 'veille technique (sites des lieux) : page de connexion, site non public' : 'veille technique (sites des lieux) : HTTP 404/410' }); n++; }
  }
  return n;
}
