// Teufy France (30/12/2026, directeur : « tu peux créer une partie Teufy 2 qui répertorie toutes les soirées et événements de
// France […] un Teufy par région, sur le même site »). Pages /france/<region>/ et /france/<region>/<ville>/, en français seulement.
//
// Coût zéro (décision du 30/12/2026) : aucune IA, aucune clé payante, rien de généré n'est committé (le dépôt fait déjà 8,4 Go).
// La collecte tourne chaque nuit (workflow « teufy-france.yml ») et garde un petit relevé dans le cache des actions ; les pages sont
// faites AU MOMENT DE LA MISE EN LIGNE (workflow « teufy-pages.yml »), dans le dossier publié (_site).
//
// Sources (toutes gratuites, sans IA) :
//   1. les sites des clubs et des salles de toute la France (liste OpenStreetMap, ODbL), lus avec les garde-fous de
//      src/nouvelles-sources.mjs (robots.txt, mentions légales anti-robots, aucun contournement) : la source des soirées jeunes ;
//   2. Ticketmaster Discovery (clé gratuite à créer par le directeur, secret TICKETMASTER_KEY) ;
//   3. DATAtourisme (ADN Tourisme, Licence Ouverte 2.0 : attribution obligatoire), par le diffuseur officiel (flux gratuit à créer
//      par le directeur, secret DATATOURISME_FLUX) : surtout réveillons, bals et concerts, relégués sous les soirées jeunes.
// Shotgun, DICE et Resident Advisor ne sont jamais lus (pas d'accès autorisé aux robots) : partenariat à demander par le directeur.
// Les fiches ne donnent souvent ni heure, ni prix, ni image : rien n'est inventé, la carte de la soirée est une case date.
//
// Usage : node src/france.mjs collecter <relevé.json>   (télécharge et filtre, garde l'ancien relevé si la source ne répond pas)
//         node src/france.mjs pages <relevé.json> <dossier du site publié>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const SOURCE = { nom: 'DATAtourisme (ADN Tourisme)', licence: 'Licence Ouverte 2.0 (Etalab)', url_licence: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/',
  url: 'https://www.datatourisme.fr/' };
export const HORIZON_JOURS = 60;
export const SEUIL_REGION_INDEX = 10; // moins de 10 soirées JEUNES à venir : page consultable, mais noindex et hors du plan du site
export const SEUIL_VILLE = 8; // une page de ville seulement à partir de 8 soirées jeunes à venir
export const MAX_CARTES = 120; // poids des pages : au-delà, les pages de ville prennent le relais

export const REGIONS = [
  { slug: 'auvergne-rhone-alpes', nom: 'Auvergne-Rhône-Alpes', de: "d'Auvergne-Rhône-Alpes", deps: ['01', '03', '07', '15', '26', '38', '42', '43', '63', '69', '73', '74'] },
  { slug: 'bourgogne-franche-comte', nom: 'Bourgogne-Franche-Comté', de: 'de Bourgogne-Franche-Comté', deps: ['21', '25', '39', '58', '70', '71', '89', '90'] },
  { slug: 'bretagne', nom: 'Bretagne', de: 'de Bretagne', deps: ['22', '29', '35', '56'] },
  { slug: 'centre-val-de-loire', nom: 'Centre-Val de Loire', de: 'du Centre-Val de Loire', deps: ['18', '28', '36', '37', '41', '45'] },
  { slug: 'corse', nom: 'Corse', de: 'de Corse', deps: ['20'] },
  { slug: 'grand-est', nom: 'Grand Est', de: 'du Grand Est', deps: ['08', '10', '51', '52', '54', '55', '57', '67', '68', '88'] },
  { slug: 'hauts-de-france', nom: 'Hauts-de-France', de: 'des Hauts-de-France', deps: ['02', '59', '60', '62', '80'] },
  { slug: 'ile-de-france', nom: 'Île-de-France', de: "d'Île-de-France", deps: ['75', '77', '78', '91', '92', '93', '94', '95'] },
  { slug: 'normandie', nom: 'Normandie', de: 'de Normandie', deps: ['14', '27', '50', '61', '76'] },
  { slug: 'nouvelle-aquitaine', nom: 'Nouvelle-Aquitaine', de: 'de Nouvelle-Aquitaine', deps: ['16', '17', '19', '23', '24', '33', '40', '47', '64', '79', '86', '87'] },
  // Occitanie : la rubrique /occitanie/ (clubs et billetteries) reste en place ; /france/occitanie/ montre les soirées des offices de
  // tourisme (autres soirées, pas de doublon) et renvoie vers elle.
  { slug: 'occitanie', nom: 'Occitanie', de: "d'Occitanie", deps: ['09', '11', '12', '30', '31', '32', '34', '46', '48', '65', '66', '81', '82'], rubrique: ['../../occitanie/', "Clubs et billetteries d'Occitanie : l'agenda complet"] },
  { slug: 'pays-de-la-loire', nom: 'Pays de la Loire', de: 'des Pays de la Loire', deps: ['44', '49', '53', '72', '85'] },
  { slug: 'provence-alpes-cote-d-azur', nom: "Provence-Alpes-Côte d'Azur", de: "de Provence-Alpes-Côte d'Azur", deps: ['04', '05', '06', '13', '83', '84'], rubrique: ['../../#agenda', 'Côte d’Azur et Var : l’agenda complet'] },
  { slug: 'guadeloupe', nom: 'Guadeloupe', de: 'de Guadeloupe', deps: ['971'], outremer: true },
  { slug: 'martinique', nom: 'Martinique', de: 'de Martinique', deps: ['972'], outremer: true },
  { slug: 'guyane', nom: 'Guyane', de: 'de Guyane', deps: ['973'], outremer: true },
  { slug: 'la-reunion', nom: 'La Réunion', de: 'de La Réunion', deps: ['974'], outremer: true },
  { slug: 'mayotte', nom: 'Mayotte', de: 'de Mayotte', deps: ['976'], outremer: true },
];
// Grandes villes déjà suivies par la rubrique France du site (/france/<ville>/), rattachées à leur région.
export const VILLE_REGION = { paris: 'ile-de-france', lyon: 'auvergne-rhone-alpes', grenoble: 'auvergne-rhone-alpes', marseille: 'provence-alpes-cote-d-azur',
  'aix-en-provence': 'provence-alpes-cote-d-azur', bordeaux: 'nouvelle-aquitaine', lille: 'hauts-de-france', nantes: 'pays-de-la-loire', strasbourg: 'grand-est', rennes: 'bretagne' };

export const sansAccent = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const slug = (x) => sansAccent(x).replace(/['’]/g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Région d'un code postal français (« 14390 » → normandie), null hors France (Monaco 980, étranger). */
export function regionDuCodePostal(cp) {
  const c = String(cp || '').trim();
  if (!/^\d{5}$/.test(c)) return null;
  const dep = c.startsWith('97') ? c.slice(0, 3) : c.slice(0, 2);
  return REGIONS.find((r) => r.deps.includes(dep)) || null;
}
/** « Marseille 5e Arrondissement » → « Marseille », « Paris 11e » → « Paris ». */
export const villePropre = (v) => String(v || '').replace(/\s+\d{1,2}(?:e|er|ème)?\s*(?:arrondissement)?$/i, '').replace(/\s+/g, ' ').trim();

// --- Lecture CSV en flux (le fichier national pèse ~115 Mo) -------------------------------------------------------------
/** Analyse CSV (RFC 4180 : guillemets, guillemets doublés, retours à la ligne dans un champ). Appelle `ligne(cellules)`. */
export function lecteurCsv(ligne) {
  let champ = '', cellules = [], entre = false, guillemetVu = false;
  const pousser = (c) => {
    for (let i = 0; i < c.length; i++) {
      const ch = c[i];
      if (entre) {
        if (guillemetVu) { guillemetVu = false; if (ch === '"') { champ += '"'; continue; } entre = false; }
        else if (ch === '"') { guillemetVu = true; continue; } else { champ += ch; continue; }
      }
      if (ch === '"' && champ === '') { entre = true; continue; }
      if (ch === ',') { cellules.push(champ); champ = ''; continue; }
      if (ch === '\n') { cellules.push(champ.replace(/\r$/, '')); ligne(cellules); cellules = []; champ = ''; continue; }
      champ += ch;
    }
  };
  const finir = () => { if (guillemetVu) { guillemetVu = false; entre = false; } if (champ || cellules.length) { cellules.push(champ.replace(/\r$/, '')); ligne(cellules); } cellules = []; champ = ''; };
  return { pousser, finir };
}

// --- Ce qui est une soirée (nuit) et ce qui n'en est pas une ---------------------------------------------------------------
const CATS_OK = new Set(['MusicEvent', 'Concert', 'Festival', 'SocialEvent', 'ShowEvent', 'LocalAnimation', 'TraditionalCelebration', 'Carnival', 'Guinguette']);
// Mots qui disent la nuit : club, DJ, électro, soirée dansante, réveillon festif… (dans le nom ou le texte de la source).
const NUIT = /(?<![\p{L}\d])(dj|djs|deejay|clubbing|night ?club|bo[iî]te de nuit|discoth[eè]que|[ée]lectro|techno|house music|deep house|tech house|trance|drum ?(?:&|and|n) ?bass|rave|free party|teuf|sound ?system|open[- ]air|dancefloor|dance floor|after[- ]?party|afterwork)(?![\p{L}\d])/iu;
const NUIT_NOM = /(?<![\p{L}\d])(soir[ée]e|party|boum|bal|nuit|night|r[ée]veillon|nouvel an|saint[- ]sylvestre|festival|concert|live|club|carnaval)(?![\p{L}\d])/iu;
const GENRE = /(?<![\p{L}\d])(rap|hip[- ]hop|rnb|r&b|afro|afrobeat|amapiano|dancehall|shatta|reggae|dub|reggaeton|latino|salsa|kompa|zouk|disco|funk|rock|metal|punk|pop[- ]rock|[ée]lectro|techno|house|ann[ée]es (?:80|90|2000)|karaok[ée])(?![\p{L}\d])/iu;
const FESTIF = /(?<![\p{L}\d])(dansant|dansante|dj|party|club|soir[ée]e|bal|f[eê]te)(?![\p{L}\d])/iu;
// Jamais : jour, enfants, marchés, expositions, repas, seniors, musique classique ou sacrée, sport.
const EXCLU_NOM = /(?<![\p{L}\d])(menu|d[iî]ner|repas|d[ée]jeuner|brunch|restaurant|march[ée]|exposition|expo\b|vide[- ]grenier|brocante|bourse|salon|loto|th[ée] dansant|enfant|enfants|jeune public|famille|familial|kids|atelier|stage|cours|initiation|conf[ée]rence|lecture|club de lecture|visite|randonn[ée]e|balade|messe|[ée]glise|cath[ée]drale|chorale|chor|orgue|symphon|philharmon|orchestre|classique|baroque|op[ée]ra|op[ée]rette|lyrique|r[ée]cital|requiem|gospel|cr[eê]pe|galette|gourmande|sapin|no[eë]l des|pyjama|halloween des enfants|aîn[ée]s|ain[ée]s|seniors|r[ée]sidence|ehpad|cin[ée]ma|projection|th[ée][aâ]tre|spectacle pour|marionnette|cirque|course|trail|tournoi|match|p[eê]che|chasse|d[ée]gustation|foire)(?![\p{L}\d])/iu;
const EXCLU_TEXTE = /(?<![\p{L}\d])(r[ée]sidence (?:seniors|domitys)|ehpad|club des a[iî]n[ée]s|th[ée] dansant|jeune public|d[èe]s \d ans|pour les enfants|adolescent|coll[ée]giens|lyc[ée]ens|enfantillages|musique classique|musique sacr[ée]e|danse contemporaine|chor[ée]graph|compagnie de danse|pi[eè]ce de th[ée][aâ]tre)(?![\p{L}\d])/iu;

// --- Score « soirée jeune » (30/12/2026, directeur : « on va pas avoir des événements jeunes si on a que ces sources-là ») ----
// Sans IA, sur les seuls mots de la source et le type du lieu. Les pages régionales mettent en avant les soirées jeunes ; une page
// n'est indexée que si elle en a assez. Les événements institutionnels sont écartés ou relégués plus bas.
const STYLE_JEUNE = /(?<![\p{L}\d])(techno|tech[- ]?house|house|deep house|minimal|trance|hardstyle|hard ?techno|drum ?(?:&|and|n) ?bass|dnb|jungle|dubstep|bass music|[ée]lectro|electronic|rap|hip[- ]hop|trap|drill|rnb|r&b|afro|afrobeats?|amapiano|shatta|dancehall|bouyon|kompa|zouk|latino|reggaeton|baile funk|[ée]tudiante?s?|students?|bde|erasmus)(?![\p{L}\d])/iu;
const MOTS_NUIT = /(?<![\p{L}\d])(after|afterparty|after[- ]party|open[- ]air|dj|djs|dj set|b2b|line[- ]?up|clubbing|club|rave|warehouse|free party|teuf|sound ?system|all night long|jusqu.{1,3}(?:[àa] )?l.aube|until late)(?![\p{L}\d])/iu;
const INSTITUTIONNEL = /(?<![\p{L}\d])(comit[ée] des f[eê]tes|f[eê]te (?:du village|patronale|communale|locale)|salle des f[eê]tes|salle polyvalente|foyer rural|mairie|municipalit[ée]|amicale|association des parents|apel|harmonie|fanfare|accord[ée]on|musette|th[ée] dansant|bal (?:folk|trad|musette)|folklore|chorale|orchestre|classique|[ée]glise|chapelle|abbaye|march[ée]|repas|d[îi]ner|menu|a[îi]n[ée]s|seniors|loto|kermesse|vide[- ]grenier)(?![\p{L}\d])/iu;
/** Score (entier) : style jeune +2, lieu de type club +2, mots de la nuit +1 chacun (2 au plus), heure de nuit +2 (23 h à 6 h) ou +1 (22 h),
 *  marqueur institutionnel -3. Une soirée est « jeune » à partir de 2. */
export function scoreJeune(e) {
  const t = `${e.nom || ''} ${e.description || ''} ${(e.styles || []).join(' ')}`;
  let s = 0;
  if (STYLE_JEUNE.test(t)) s += 2;
  if (e.typeLieu === 'nightclub') s += 2;
  const mots = new Set([...t.matchAll(new RegExp(MOTS_NUIT.source, 'giu'))].map((m) => m[1].toLowerCase()));
  s += Math.min(2, mots.size);
  if (e.heure && (e.heure >= '23:00' || e.heure < '06:00')) s += 2; else if (e.heure && e.heure >= '22:00') s += 1;
  if (INSTITUTIONNEL.test(t)) s -= 3;
  return s;
}
export const SEUIL_JEUNE = 2;
export const estJeune = (e) => scoreJeune(e) >= SEUIL_JEUNE;

/** Ce relevé DATAtourisme est-il une soirée ou un événement de nuit pour les 18-30 ans ? Sans IA, sur les seuls mots de la source. */
export function estSoireeNuit({ nom = '', description = '', categories = [] }) {
  const cats = new Set(categories);
  if (![...cats].some((c) => CATS_OK.has(c))) return false;
  if (EXCLU_NOM.test(nom) || EXCLU_TEXTE.test(`${nom} ${description}`)) return false;
  const t = `${nom} ${description}`;
  if (NUIT.test(t)) return true; // DJ, électro, club, open air…
  if (/(?<![\p{L}\d])(r[ée]veillon|nouvel an|saint[- ]sylvestre)(?![\p{L}\d])/iu.test(nom)) return FESTIF.test(nom); // réveillon dansant, pas le menu du restaurant
  if (NUIT_NOM.test(nom) && GENRE.test(t)) return true; // « Soirée reggae », « Concert rap », « Festival rock »
  if (/(?<![\p{L}\d])soir[ée]e (dansante|disco|ann[ée]es|karaok[ée]|latino|salsa|afro|zouk|caliente|blanche|mousse|fluo|[àa] th[eè]me|d[ée]guis[ée]e)(?![\p{L}\d])/iu.test(nom)) return true;
  return false;
}

/** Prochaine date (AAAA-MM-JJ) des périodes « 2026-12-31<->2027-01-01|… » à partir d'aujourd'hui, dans l'horizon ; null sinon.
 *  Une période de plus de 4 jours (saison, exposition, programme d'un mois) n'est pas une soirée : écartée. */
export function prochaineDate(periodes, jour, horizonJours = HORIZON_JOURS) {
  const fin = new Date(Date.parse(`${jour}T00:00:00Z`) + horizonJours * 86400e3).toISOString().slice(0, 10);
  let mieux = null;
  for (const p of String(periodes || '').split('|')) {
    const [a, b = a] = p.split('<->').map((x) => x.trim());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || !/^\d{4}-\d{2}-\d{2}$/.test(b)) continue;
    if ((Date.parse(b) - Date.parse(a)) / 86400e3 > 4) continue;
    const debut = a < jour ? (b >= jour ? jour : null) : a;
    if (!debut || debut > fin) continue;
    if (!mieux || debut < mieux.debut) mieux = { debut, fin: b };
  }
  return mieux;
}

/** Premier lien web des contacts DATAtourisme (« Nom#https://…<>https://…|Billetterie Shotgun#https://… ») ; la billetterie d'abord.
 *  Jamais un réseau social seul comme lien principal s'il y a mieux ; https et http seulement. */
export function lienDesContacts(contacts) {
  const liens = [];
  for (const c of String(contacts || '').split('|')) {
    const i = c.indexOf('#'); const nom = i >= 0 ? c.slice(0, i) : ''; const urls = (i >= 0 ? c.slice(i + 1) : c).split('<>');
    for (const u of urls) { const x = u.trim(); if (/^https?:\/\/[^\s"<>]+$/i.test(x) && x.length < 400) liens.push({ url: x, billetterie: /billet/i.test(nom) }); }
  }
  const social = (u) => /facebook\.com|instagram\.com|tiktok\.com|twitter\.com|x\.com\//i.test(u);
  const l = [...liens.filter((x) => x.billetterie), ...liens.filter((x) => !x.billetterie && !social(x.url)), ...liens.filter((x) => !x.billetterie && social(x.url))];
  return l[0]?.url || '';
}
/** Coupe un texte à n caractères, sur un mot entier. */
export function couper(t, n = 220) {
  const x = String(t || '').replace(/\s+/g, ' ').trim();
  if (x.length <= n) return x;
  const c = x.slice(0, n); const i = c.lastIndexOf(' ');
  return `${(i > n * 0.6 ? c.slice(0, i) : c).replace(/[,;:.\s]+$/, '')}…`;
}

/** Texte sans balises HTML ni entités (certaines fiches de la source contiennent du HTML). */
export const texteBrut = (t) => String(t || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&apos;/g, '’').replace(/&quot;/g, '"').replace(/&lt;|&gt;|&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
/** Une ligne du CSV (objet par en-tête) → soirée Teufy France, ou null. Seuls les champs écrits par la source sont repris. */
export function versSoiree(row, jour) {
  const nom = texteBrut(row.Nom_du_POI);
  if (!nom || nom.length > 160) return null;
  const categories = String(row.Categories_de_POI || '').split('|').map((k) => k.split('#').pop().split('/').pop());
  const description = texteBrut(row.Description);
  if (!estSoireeNuit({ nom, description, categories })) return null;
  const quand = prochaineDate(row.Periodes_regroupees, jour);
  if (!quand) return null;
  const [cp, commune] = String(row.Code_postal_et_commune || '').split('#');
  const region = regionDuCodePostal(cp);
  if (!region || !commune) return null;
  const ville = villePropre(commune);
  const lat = Number(row.Latitude), lng = Number(row.Longitude);
  return {
    type: 'office', nom, debut: quand.debut, ...(quand.fin !== quand.debut ? { fin: quand.fin } : {}), ville, cp, region: region.slug,
    lieu: String(row.Adresse_postale || '').replace(/\s+/g, ' ').trim().slice(0, 140),
    ...(isFinite(lat) && isFinite(lng) && lat && lng ? { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 } : {}),
    description: couper(description, 220), url: lienDesContacts(row.Contacts_du_POI),
    producteur: String(row.Createur_de_la_donnee || '').replace(/\s*\|\s*/g, ', ').replace(/\s+/g, ' ').trim().slice(0, 80),
    maj_source: /^\d{4}-\d{2}-\d{2}$/.test(row.Date_de_mise_a_jour) ? row.Date_de_mise_a_jour : '',
    uri: /^https:\/\/data\.datatourisme\.fr\/[\w/-]+$/.test(row.URI_ID_du_POI || '') ? row.URI_ID_du_POI : '',
  };
}
/** Événement « institutionnel » écarté (fête de village, concert classique, église, marché, repas…) : région, sinon null.
 *  Sert seulement au compte rendu (combien d'événements la source donne et que Teufy ne montre pas). */
export function institutionnel(row, jour) {
  const categories = String(row.Categories_de_POI || '').split('|').map((k) => k.split('#').pop().split('/').pop());
  if (!categories.some((c) => CATS_OK.has(c))) return null;
  const nom = texteBrut(row.Nom_du_POI);
  if (!(EXCLU_NOM.test(nom) || EXCLU_TEXTE.test(`${nom} ${texteBrut(row.Description)}`) || INSTITUTIONNEL.test(`${nom} ${texteBrut(row.Description)}`))) return null;
  if (!prochaineDate(row.Periodes_regroupees, jour)) return null;
  return regionDuCodePostal(String(row.Code_postal_et_commune || '').split('#')[0])?.slug || null;
}
const cleDoublon = (e) => `${sansAccent(e.nom).replace(/[^a-z0-9]+/g, '')}|${e.debut}|${sansAccent(e.ville).replace(/[^a-z0-9]+/g, '')}`;
/** Doublons retirés : même nom, même jour, même ville (le fichier national répète une fiche par office de tourisme), et les
 *  soirées déjà sur le site par la collecte existante (même nom et même jour). */
export function dedoublonner(liste, dejaSurLeSite = []) {
  const deja = new Set(dejaSurLeSite.map((e) => `${sansAccent(e.name || e.nom).replace(/[^a-z0-9]+/g, '')}|${String(e.start || e.debut || '').slice(0, 10)}`));
  const vus = new Map();
  for (const e of liste) {
    if (deja.has(`${sansAccent(e.nom).replace(/[^a-z0-9]+/g, '')}|${e.debut}`)) continue;
    const k = cleDoublon(e); const p = vus.get(k);
    if (!p || (!p.url && e.url) || (p.type === e.type && p.description.length < e.description.length && !!p.url === !!e.url)) vus.set(k, e);
  }
  return [...vus.values()].sort((a, b) => a.debut.localeCompare(b.debut) || a.ville.localeCompare(b.ville) || a.nom.localeCompare(b.nom));
}

/** Analyse un texte CSV complet (tests, petits fichiers). */
export function analyserCsv(texte, jour) {
  const out = []; let tete = null;
  const l = lecteurCsv((c) => { if (!tete) { tete = c.map((x) => x.replace(/^\uFEFF/, '')); return; } const row = Object.fromEntries(tete.map((k, i) => [k, c[i] ?? ''])); const e = versSoiree(row, jour); if (e) out.push(e); });
  l.pousser(texte); l.finir();
  return out;
}

// --- Collecte (réseau) ---------------------------------------------------------------------------------------------------
// 30/12/2026 : le fichier publié sur data.gouv.fr (static.data.gouv.fr/resources/…) est interdit aux robots par son robots.txt
// (« Disallow: /resources ») ; le miroir data.cquest.org aussi (« Disallow: / », sauf wget : jamais de faux nom de robot). Le même
// fichier s'obtient par le diffuseur officiel DATAtourisme (diffuseur.datatourisme.fr, robots.txt ouvert), avec un compte gratuit :
// le directeur crée un flux « Fêtes et manifestations, France entière, format CSV » et enregistre son adresse dans le secret
// DATATOURISME_FLUX. Sans ce secret, la source est sautée (rien n'est inventé).
export const fluxValide = (u) => /^https:\/\/diffuseur\.datatourisme\.fr\/[^\s"<>]+$/.test(u || '');
/** Télécharge le fichier national et garde les soirées de nuit à venir. `dejaSurLeSite` : soirées déjà collectées ailleurs. */
export async function collecter({ now = new Date(), fetchImpl = fetch, gardien = null, dejaSurLeSite = [], log = console.log, flux = process.env.DATATOURISME_FLUX } = {}) {
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
  if (!fluxValide(flux)) throw new Error('flux DATAtourisme absent (compte gratuit et flux à créer par le directeur, secret DATATOURISME_FLUX)');
  const garde = gardien || (await import('./robots.mjs')).gardienRobots();
  const url = flux, maj = now.toISOString();
  const g = await garde(url); if (!g.ok) throw new Error(`diffuseur DATAtourisme : ${g.raison}`);
  const r = await fetchImpl(url, { signal: AbortSignal.timeout(240000) });
  if (!r.ok || !r.body) throw new Error(`fichier DATAtourisme : HTTP ${r.status}`);
  const out = [], institutionnels = {}; let tete = null, lignes = 0;
  const l = lecteurCsv((c) => { if (!tete) { tete = c.map((x) => x.replace(/^\uFEFF/, '')); return; } lignes++; const row = {}; for (let i = 0; i < tete.length; i++) row[tete[i]] = c[i] ?? ''; const e = versSoiree(row, jour); if (e) out.push(e); else { const r = institutionnel(row, jour); if (r) institutionnels[r] = (institutionnels[r] || 0) + 1; } });
  const dec = new TextDecoder('utf-8');
  for await (const morceau of r.body) l.pousser(dec.decode(morceau, { stream: true }));
  l.pousser(dec.decode()); l.finir();
  if (!tete || !tete.includes('Nom_du_POI') || !tete.includes('Periodes_regroupees')) throw new Error('format du fichier changé : relevé ignoré');
  const evenements = dedoublonner(out, dejaSurLeSite);
  log(`France : ${lignes} événements lus dans DATAtourisme, ${evenements.length} soirées de nuit à venir gardées.`);
  return { maj: now.toISOString(), jour, source: { ...SOURCE, maj_fichier: maj }, evenements, institutionnels }; // l'adresse du flux (avec sa clé) n'est jamais gardée
}

/** Soirées déjà sur le site (collecte existante), pour ne pas les montrer deux fois. */
export function soireesDejaSurLeSite(root) {
  const l = [];
  for (const f of ['evenements-france.json', 'evenements-occitanie.json', 'evenements-web.json', 'evenements-manuels.json']) {
    try { const d = JSON.parse(readFileSync(path.join(root, f), 'utf8')); l.push(...(Array.isArray(d) ? d : d.evenements || [])); } catch {}
  }
  return l;
}

// --- Clubs et salles de toute la France (OpenStreetMap), puis leurs propres agendas ------------------------------------------
// Liste des lieux : OpenStreetMap (© contributeurs OpenStreetMap, ODbL), API Overpass publique, une requête par région et au plus une
// fois par semaine (règles d'usage d'Overpass : peu de requêtes, un nom de robot). Seuls les clubs (amenity=nightclub) et les salles de
// musique (amenity=music_venue) qui ont un site sont gardés. Chaque site est lu avec les garde-fous de src/nouvelles-sources.mjs
// (robots.txt, mentions légales anti-robots = site exclu pour de bon, balise tdm-reservation, aucun contournement) ; la soirée doit
// écrire sa ville (ou se tenir au lieu même) : rien n'est deviné.
export const SERVEURS_OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
export const NOMS_OSM = { 'auvergne-rhone-alpes': 'Auvergne-Rhône-Alpes', 'bourgogne-franche-comte': 'Bourgogne-Franche-Comté', bretagne: 'Bretagne', 'centre-val-de-loire': 'Centre-Val de Loire',
  corse: 'Corse', 'grand-est': 'Grand Est', 'hauts-de-france': 'Hauts-de-France', 'ile-de-france': 'Île-de-France', normandie: 'Normandie', 'nouvelle-aquitaine': 'Nouvelle-Aquitaine',
  occitanie: 'Occitanie', 'pays-de-la-loire': 'Pays de la Loire', 'provence-alpes-cote-d-azur': "Provence-Alpes-Côte d'Azur", guadeloupe: 'Guadeloupe', martinique: 'Martinique', guyane: 'Guyane', 'la-reunion': 'La Réunion', mayotte: 'Mayotte' };
export const requeteOverpass = (region) => `[out:json][timeout:90];area["boundary"="administrative"]["admin_level"="4"]["name"="${NOMS_OSM[region].replace(/"/g, '')}"]->.r;(nwr["amenity"~"^(nightclub|music_venue)$"](area.r););out center tags;`;
const siteOk = (u) => /^https?:\/\/[^\s"<>]+\.[a-z]{2,}(?:[/?#][^\s"<>]*)?$/i.test(u || '') && !/facebook\.com|instagram\.com|tiktok\.com|linktr\.ee|shotgun\.live|dice\.fm|residentadvisor|ra\.co\//i.test(u);
/** Réponse Overpass → lieux { id, nom, type, site, instagram, ville, cp, region, lat, lng }. */
export function lieuxDepuisOsm(json, region) {
  const out = [];
  for (const el of json?.elements || []) {
    const t = el.tags || {}; const nom = String(t.name || '').trim(); if (!nom) continue;
    const site = [t.website, t['contact:website'], t.url].map((x) => String(x || '').trim().split(';')[0]).find(siteOk) || '';
    const ig = String(t['contact:instagram'] || t.instagram || '').trim();
    const instagram = (ig.match(/instagram\.com\/([A-Za-z0-9._]{2,30})/) || [null, /^@?[A-Za-z0-9._]{2,30}$/.test(ig) ? ig.replace(/^@/, '') : ''])[1] || '';
    if (!site && !instagram) continue;
    const cp = String(t['addr:postcode'] || '').trim();
    out.push({ id: `${el.type}/${el.id}`, nom: nom.slice(0, 80), type: t.amenity === 'nightclub' ? 'nightclub' : 'music_venue', site, instagram, ville: String(t['addr:city'] || '').trim().slice(0, 60), cp: /^\d{5}$/.test(cp) ? cp : '',
      region: (regionDuCodePostal(cp)?.slug) || region, lat: el.lat ?? el.center?.lat ?? null, lng: el.lon ?? el.center?.lon ?? null });
  }
  return out;
}
/** Lieux de toutes les régions (Overpass). `ancien` : lieux du relevé précédent, gardés pour une région qui ne répond pas. */
export async function collecterLieux({ fetchImpl = fetch, ancien = {}, log = console.log, attendre = (ms) => new Promise((ok) => setTimeout(ok, ms)), regions = Object.keys(NOMS_OSM) } = {}) {
  const lieux = {}; let ok = 0;
  for (const r of regions) {
    let trouve = null;
    for (const srv of SERVEURS_OVERPASS) {
      try {
        const rep = await fetchImpl(srv, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'TeufyBot/1.0 (+https://teufyparty.com)' }, body: `data=${encodeURIComponent(requeteOverpass(r))}`, signal: AbortSignal.timeout(120000) });
        if (!rep.ok) continue;
        trouve = lieuxDepuisOsm(await rep.json(), r); break;
      } catch { /* serveur suivant */ }
    }
    if (trouve) { ok++; for (const l of trouve) lieux[l.id] = { ...(ancien[l.id] || {}), ...l }; }
    else for (const [id, l] of Object.entries(ancien)) if (l.region === r) lieux[id] = l; // région muette : liste précédente gardée
    await attendre(3000); // Overpass : une requête à la fois, avec une pause
  }
  log(`France : ${Object.keys(lieux).length} clubs et salles avec un site ou un compte Instagram (${ok}/${regions.length} régions relues sur OpenStreetMap).`);
  return { lieux, regionsLues: ok };
}
const heureParis = (iso) => { try { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)).replace(/\s/g, ''); } catch { return ''; } };
const jourParis = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(iso));
/** Soirée lue sur le site d'un lieu (format commun de la collecte) → format Teufy France. Seuls les champs donnés par la page. */
export function depuisLieu(e, lieu) {
  const t = Date.parse(e.start); if (!isFinite(t)) return null;
  const ville = villePropre(e.city || lieu.ville); if (!ville) return null;
  const cp = (String(e.address || '').match(/\b(\d{5})\b/) || [])[1] || lieu.cp || '';
  const region = regionDuCodePostal(cp)?.slug || lieu.region;
  const prix = typeof e.price === 'number' && isFinite(e.price) && e.price >= 0 && e.price < 500 ? e.price : null;
  return { type: 'lieu', typeLieu: lieu.type, nom: couper(texteBrut(e.name), 140), debut: jourParis(t), ...(e.heure_inconnue ? {} : { heure: heureParis(t) }), ville, cp, region,
    lieu: couper(texteBrut(e.venue || lieu.nom), 100), description: couper(texteBrut(e.description), 220), url: /^https?:\/\//.test(e.url || '') ? e.url : lieu.site,
    ...(prix != null ? { prix } : {}), styles: (e.tags || []).filter((x) => typeof x === 'string').slice(0, 4), producteur: lieu.nom, site_source: lieu.site };
}
/** Lit les agendas des lieux, les plus anciens d'abord, dans le temps donné. Rend les soirées et l'état mis à jour des lieux. */
export async function lireAgendasLieux(lieux, { now = new Date(), minutes = 10, paralleles = 6, lireSource = null, log = console.log } = {}) {
  const fin = Date.now() + minutes * 60e3;
  const lire = lireSource || (async (lieu) => { const ns = await import('./nouvelles-sources.mjs'); return ns.evenementsDeSource({ url: lieu.site, lieu: { nom: lieu.nom, ville: lieu.ville } }, { now, villes: lieu.ville ? [lieu.ville] : [], fin, mentions: true, sitemap: true }); });
  const jour = jourParis(now);
  const age = (l) => (l.lu ? (Date.parse(now) - Date.parse(l.lu)) / 86400e3 : 999);
  const dus = Object.values(lieux).filter((l) => l.site && !l.exclu && age(l) >= (l.nb > 0 ? 2 : 10)).sort((a, b) => age(b) - age(a));
  const soirees = []; let lus = 0;
  const travail = async () => {
    while (dus.length && Date.now() < fin) {
      const l = dus.shift();
      try {
        const r = await lire(l);
        l.lu = now.toISOString();
        // robots.txt qui interdit, mentions légales anti-robots, page disparue : jamais relu. robots.txt en panne (5xx, 403) : relu plus tard.
        if (r.definitif || (r.refus && /interdit/.test(r.refus))) { l.exclu = String(r.refus || 'refus').slice(0, 160); l.nb = 0; continue; }
        if (r.refus) { l.erreur = String(r.refus).slice(0, 120); l.nb = 0; continue; }
        const ev = (r.evenements || []).map((e) => depuisLieu(e, l)).filter((e) => e && e.debut >= jour);
        l.nb = ev.length; l.soirees = ev; soirees.push(...ev); lus++;
      } catch (err) { l.lu = now.toISOString(); l.erreur = String(err.message || err).slice(0, 120); }
    }
  };
  await Promise.all(Array.from({ length: paralleles }, travail));
  log(`France : ${lus} agendas de lieux lus (${dus.length} restent pour les prochains passages), ${soirees.length} soirées trouvées.`);
  return soirees;
}

// --- Ticketmaster Discovery (clé gratuite à créer par le directeur, secret TICKETMASTER_KEY) : sauté sans clé ----------------------
export async function collecterTicketmaster({ key = process.env.TICKETMASTER_KEY, fetchImpl = fetch, now = new Date(), log = console.log } = {}) {
  if (!key) { log('France : Ticketmaster sauté (clé gratuite à créer par le directeur, secret TICKETMASTER_KEY).'); return []; }
  const { depuisTicketmaster } = await import('./api-billetteries.mjs');
  const out = []; const debut = now.toISOString().replace(/\.\d+Z$/, 'Z');
  for (let page = 0; page < 5; page++) {
    const u = new URL('https://app.ticketmaster.com/discovery/v2/events.json');
    for (const [k, v] of Object.entries({ apikey: key, countryCode: 'FR', classificationName: 'Music', size: 200, page, sort: 'date,asc', startDateTime: debut, locale: '*' })) u.searchParams.set(k, v);
    let r; try { const rep = await fetchImpl(u.href, { signal: AbortSignal.timeout(25000) }); if (!rep.ok) break; r = await rep.json(); } catch { break; }
    for (const ev of r._embedded?.events || []) {
      const e = depuisTicketmaster(ev); const cp = (e.address.match(/\b(\d{5})\b/) || [])[1] || ''; const region = regionDuCodePostal(cp)?.slug;
      if (!e.start || e.pays !== 'FR' || !region) continue;
      out.push({ type: 'billetterie', nom: couper(e.name, 140), debut: jourParis(e.start), heure: heureParis(e.start), ville: villePropre(e.city), cp, region, lieu: e.venue, description: '', url: e.url,
        ...(typeof e.price === 'number' ? { prix: e.price } : {}), styles: e.tags || [], producteur: 'Ticketmaster' });
    }
    if ((r.page?.totalPages ?? 1) <= page + 1) break;
  }
  log(`France : ${out.length} événements musicaux lus sur Ticketmaster.`);
  return out;
}

/** Collecte complète (passage quotidien) : DATAtourisme une fois par jour, liste des lieux une fois par semaine, agendas des lieux
 *  dans le temps donné, Ticketmaster si la clé existe. Le relevé précédent garde les soirées des lieux pas relus ce passage-ci. */
export async function collecterTout({ ancien = null, now = new Date(), root, minutes = 10, log = console.log, fetchImpl = fetch } = {}) {
  const jour = jourParis(now);
  const deja = soireesDejaSurLeSite(root);
  const rel = { maj: now.toISOString(), jour, source: ancien?.source || null, office: ancien?.office || [], institutionnels: ancien?.institutionnels || {}, lieux: ancien?.lieux || {}, lieux_maj: ancien?.lieux_maj || null, billetterie: [] };
  if (ancien?.jour !== jour || !rel.office.length) {
    try { const d = await collecter({ now, fetchImpl, dejaSurLeSite: deja, log }); rel.source = d.source; rel.office = d.evenements; rel.institutionnels = d.institutionnels; }
    catch (err) { log(`France : DATAtourisme sauté (${err.message}).`); }
  }
  if (!rel.lieux_maj || (Date.parse(now) - Date.parse(rel.lieux_maj)) / 86400e3 >= 7) {
    const { lieux, regionsLues } = await collecterLieux({ fetchImpl, ancien: rel.lieux, log });
    rel.lieux = lieux; if (regionsLues) rel.lieux_maj = now.toISOString();
  }
  await lireAgendasLieux(rel.lieux, { now, minutes, log });
  rel.billetterie = await collecterTicketmaster({ fetchImpl, now, log }).catch(() => []);
  for (const l of Object.values(rel.lieux)) if (l.soirees) l.soirees = l.soirees.filter((e) => (e.fin || e.debut) >= jour);
  rel.evenements = fusionnerReleve(rel, deja);
  return rel;
}
/** Toutes les soirées du relevé (lieux, billetterie, offices de tourisme), sans doublon : le site du lieu d'abord. */
export function fusionnerReleve(rel, deja = []) {
  const lieux = Object.values(rel.lieux || {}).flatMap((l) => l.soirees || []);
  return dedoublonner([...lieux, ...(rel.billetterie || []), ...(rel.office || [])], deja);
}
/** Comptes Instagram des clubs et salles par région (pour la lecture « business discovery » des passages automatiques). */
export const instagramParRegion = (lieux) => { const o = {}; for (const l of Object.values(lieux || {})) if (l.instagram) (o[l.region] ||= []).push({ compte: l.instagram, lieu: l.nom, ville: l.ville, type: l.type }); return o; };

// --- Pages ---------------------------------------------------------------------------------------------------------------
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const dateDe = (iso) => { const d = new Date(`${iso}T12:00:00Z`); return { j: JOURS[d.getUTCDay()], n: d.getUTCDate(), m: d.getUTCMonth() }; };
export const jourLong = (iso) => { const { j, n, m } = dateDe(iso); return `${j.charAt(0).toUpperCase()}${j.slice(1)} ${n === 1 ? '1er' : n} ${MOIS[m]}`; };
const jourCourt = (iso) => { const { n, m } = dateDe(iso); return `${n} ${MOIS_C[m]}`; };
const dateFr = (iso) => { const [a, m, j] = String(iso).slice(0, 10).split('-'); return `${j}/${m}/${a}`; };
const TONS = ['vt-creme vt-c1', 'vt-corail vt-c2', 'vt-nuit vt-c3'];
// Mot de la case date : le genre écrit par la source (nom ou texte), sinon « Soirée ». Jamais deviné.
const GENRES_CASE = [[/r[ée]veillon|nouvel an|saint[- ]sylvestre/i, 'Nouvel an'], [/techno/i, 'Techno'], [/[ée]lectro|house|trance|drum ?(?:&|and|n) ?bass/i, 'Électro'],
  [/\brap\b|hip[- ]hop/i, 'Rap'], [/afro|amapiano|dancehall|shatta/i, 'Afro'], [/reggae|\bdub\b|sound ?system/i, 'Reggae'], [/latino|salsa|reggaeton|kompa|zouk/i, 'Latino'],
  [/disco|ann[ée]es (?:80|90|2000)|r[ée]tro/i, 'Disco'], [/\bmetal\b|\bpunk\b|\brock\b/i, 'Rock'], [/carnaval/i, 'Fête'], [/\bbal\b/i, 'Bal'], [/festival/i, 'Festival'], [/\bdj\b|\bdjs\b/i, 'DJ'], [/concert|\blive\b/i, 'Concert']];
export const genreCase = (e) => (GENRES_CASE.find(([re]) => re.test(e.nom)) || GENRES_CASE.find(([re]) => re.test(e.description || '')) || [null, 'Soirée'])[1];

/** Carte d'une soirée France : case date (le fichier national n'a pas d'affiche), lien vers la page de l'organisateur si la source
 *  en donne une, producteur de la donnée cité. */
export function carteFrance(e, i = 0) {
  const g = esc(genreCase(e));
  const lien = e.url ? ` href="${esc(e.url)}" target="_blank" rel="noopener nofollow"` : '';
  const vignette = `<span class="vignette vignette-typo vtypo ${TONS[i % TONS.length]}" style="--a:rgb(255,90,60);--k:28" aria-hidden="true"><span class="vt-haut"><span class="vt-date">${esc(jourLong(e.debut))}</span><span class="vt-court">${esc(jourCourt(e.debut))}</span></span><span class="vt-echo"><span>${g}</span><span>${g}</span><span>${g}</span></span><span class="vt-style" dir="auto">${g}</span><span class="vt-bas"><span class="vt-nom" dir="auto">${esc(e.nom)}</span><span class="vt-lieu"><span dir="auto">${esc(e.ville)}</span></span></span></span><span class="date">${esc(jourCourt(e.debut))}</span><span class="ville-tag">${esc(e.ville)}</span>`;
  return `<article class="carte carte-france" data-jour="${esc(e.debut)}">
${e.url ? `<a class="affiche sans"${lien} tabindex="-1" aria-hidden="true">${vignette}</a>` : `<span class="affiche sans">${vignette}</span>`}
<div class="infos">
<h3>${e.url ? `<a${lien}>${esc(e.nom)}</a>` : esc(e.nom)}</h3>
<p class="quand-long">${esc(jourLong(e.debut))}${e.fin ? ` au ${esc(jourLong(e.fin).toLowerCase())}` : ''}</p>
${e.description ? `<p class="accroche">${esc(e.description)}</p>` : ''}
<p class="meta"><span>${e.heure ? esc(e.heure.replace(':', 'h')) : 'Heure non communiquée'}</span>${typeof e.prix === 'number' ? `<span>${e.prix === 0 ? 'Gratuit' : `dès ${esc(String(e.prix).replace('.', ','))} €`}</span>` : ''}<span class="ou">${esc([e.lieu, e.ville].filter(Boolean).filter((x, k, a) => a.indexOf(x) === k).join(', '))}</span></p>
<p class="source-france">Source : ${e.type === 'lieu' ? `site de ${esc(e.producteur)}` : e.type === 'billetterie' ? 'Ticketmaster' : `${esc(e.producteur || 'office de tourisme')}, via DATAtourisme`}</p>
${e.url ? `<p class="actions"><a class="bouton contour bouton-infos"${lien} aria-label="Infos : ${esc(e.nom)}">Infos</a></p>` : ''}
</div>
</article>`;
}

/** Données structurées : liste des soirées (ItemList d'Event) et fil d'Ariane. Seulement ce que la source donne. */
export function jsonLd({ url, titre, soirees, fil }) {
  const ev = (e) => ({ '@type': 'Event', name: e.nom, startDate: e.heure ? `${e.debut}T${e.heure}` : e.debut, ...(e.fin ? { endDate: e.fin } : {}), eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: e.lieu || e.ville, address: { '@type': 'PostalAddress', ...(e.lieu ? { streetAddress: e.lieu } : {}), addressLocality: e.ville, postalCode: e.cp, addressCountry: 'FR' },
      ...(e.lat ? { geo: { '@type': 'GeoCoordinates', latitude: e.lat, longitude: e.lng } } : {}) }, ...(e.description ? { description: e.description } : {}), ...(e.url ? { url: e.url } : {}) });
  return [
    { '@context': 'https://schema.org', '@type': 'ItemList', name: titre, url, numberOfItems: soirees.length, itemListElement: soirees.map((e, i) => ({ '@type': 'ListItem', position: i + 1, item: ev(e) })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: fil.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
  ];
}

const URL_SITE = 'https://teufyparty.com/';
const ldTexte = (x) => JSON.stringify(x).replace(/</g, '\\u003c');

/** Gabarit : la page /france/ publiée (même tête, même menu, même pied, même CSS), avec la tête et le contenu remplacés.
 *  `profondeur` : nombre de dossiers sous /france/ (1 pour une région, 2 pour une ville). */
export const courbes = (t) => String(t).replace(/>([^<]*)</g, (m, x) => `>${x.replace(/'/g, '’')}<`); // apostrophe typographique (29/12/2026), texte seulement
export function depuisGabarit(gabarit, { profondeur, titre, description, chemin, indexer, corps, ld }) {
  let h = gabarit;
  titre = String(titre).replace(/'/g, '’'); description = String(description).replace(/'/g, '’'); corps = courbes(corps);
  const remonte = '../'.repeat(profondeur);
  // Chemins relatifs du gabarit (../site/…) : un dossier plus bas par niveau.
  h = h.replace(/((?:href|src|content|action|poster)=["'])\.\.\//g, `$1${remonte}../`).replace(/(srcset=["'][^"']*)/g, (m) => m.replace(/(^|,\s*|srcset=["'])\.\.\//g, `$1${remonte}../`)).replace(/url\(\.\.\//g, `url(${remonte}../`);
  const canon = `${URL_SITE}${chemin}`;
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(titre)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(description)}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${canon}">`)
    .replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n?/g, '') // français seulement (pas de traduction des pages France)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(titre)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(description)}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${canon}">`)
    .replace(/<meta name="robots" content="[^"]*">/, `<meta name="robots" content="${indexer ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, follow'}">`);
  // Données structurées de la page /france/ (ses soirées) remplacées par celles de la page ; celle de l'organisation est gardée.
  h = h.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (m, j) => {
    try { const d = JSON.parse(j); const l = (Array.isArray(d) ? d : [d]).filter((x) => x && ['Organization', 'WebSite'].includes(x['@type'])); return l.length ? `<script type="application/ld+json">${ldTexte(l)}</script>` : ''; } catch { return ''; }
  });
  h = h.replace('</head>', `<script type="application/ld+json">${ldTexte(ld)}</script>\n</head>`);
  const i = h.indexOf('<main'); const j = h.indexOf('</main>');
  if (i < 0 || j < 0) throw new Error('gabarit sans <main>');
  const ouverture = h.slice(i, h.indexOf('>', i) + 1);
  return `${h.slice(0, i)}${ouverture}\n${corps}\n${h.slice(j)}`;
}

const hero = ({ etiquette, h1, p }) => `<section class="hero court sans-photo">
<div class="hero-deco" aria-hidden="true"><span></span><span></span><span></span></div>
<div class="hero-texte">
<p class="etiquette">${esc(etiquette)}</p>
<h1>${h1}</h1>
<p>${esc(p)}</p>
</div>
</section>`;
const filAriane = (l) => `<nav class="fil" aria-label="Fil d'Ariane"><ol>${l.map(([n, u], k) => `<li>${k === l.length - 1 ? `<span aria-current="page">${esc(n)}</span>` : `<a href="${u}">${esc(n)}</a>`}</li>`).join('')}</ol></nav>`;
const attribution = (rel) => `<p class="attribution-france">Sources : les sites des clubs et des salles (liste des lieux : © les contributeurs d'<a href="https://www.openstreetmap.org/copyright" rel="noopener" target="_blank">OpenStreetMap</a>, ODbL) ; <a href="${esc(SOURCE.url)}" rel="noopener" target="_blank">DATAtourisme</a> (ADN Tourisme, offices de tourisme), sous <a href="${esc(SOURCE.url_licence)}" rel="noopener" target="_blank">${esc(SOURCE.licence)}</a>, fichier du ${esc(dateFr(rel.source?.maj_fichier || rel.maj))}${(rel.billetterie || []).length ? ' ; Ticketmaster' : ''}. Teufy ne reprend que ce que la source écrit : ni heure, ni prix, ni affiche quand elle ne les donne pas. Vérifie toujours sur la page de l'organisateur.</p>`;
const STYLE = `<style>.carte-france .source-france{font-size:.8rem;opacity:.72;margin:.35rem 0 0}.autres-france{margin-top:2rem}.autres-france summary{cursor:pointer;font-weight:600;min-height:2.75rem;display:flex;align-items:center;gap:.6rem;list-style:none}.autres-france summary::-webkit-details-marker{display:none}.autres-france summary::before{content:"+";display:inline-grid;place-items:center;flex:none;width:1.75rem;height:1.75rem;border:1px solid currentColor;border-radius:50%;font-weight:700}.autres-france[open] summary::before{content:"\\2212"}.attribution-france{font-size:.85rem;opacity:.78;max-width:60rem;margin:2rem auto 0;line-height:1.5}.regions-france li{margin:0}.regions-france{display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:.75rem;list-style:none;padding:0;margin:1rem 0 0}.regions-france a{display:flex;justify-content:space-between;align-items:center;gap:.75rem;min-height:3.25rem;padding:.8rem 1rem;border:1px solid currentColor;border-radius:.9rem;text-decoration:none;font-weight:600}.regions-france a small{font-weight:400;opacity:.75;white-space:nowrap}.regions-france .peu{opacity:.7}.fil ol{display:flex;flex-wrap:wrap;gap:.4rem;list-style:none;padding:0;margin:0 0 1rem;font-size:.9rem}.fil li+li:before{content:"/";margin-right:.4rem;opacity:.5}</style>`;

/** Regroupe et classe. Rend { region: { soirees, villes: { slug: { nom, soirees } } } }. */
export function regrouper(evenements) {
  const parRegion = {};
  for (const r of REGIONS) parRegion[r.slug] = { soirees: [], jeunes: [], autres: [], villes: {} };
  for (const e of evenements) {
    const g = parRegion[e.region]; if (!g) continue;
    const j = estJeune(e);
    g.soirees.push(e); (j ? g.jeunes : g.autres).push(e);
    const v = slug(e.ville); if (!v) continue;
    const gv = (g.villes[v] ||= { nom: e.ville, soirees: [], jeunes: [], autres: [] }); gv.soirees.push(e); (j ? gv.jeunes : gv.autres).push(e);
  }
  return parRegion;
}
const parJour = (l) => { const m = new Map(); for (const e of l) { if (!m.has(e.debut)) m.set(e.debut, []); m.get(e.debut).push(e); } return [...m]; };
const listeParJour = (l, max = MAX_CARTES) => parJour(l.slice(0, max)).map(([j, x]) => `<h2 class="jour-titre">${esc(jourLong(j))} <small>${x.length}</small></h2><div class="grille">${x.map((e, i) => carteFrance(e, i)).join('')}</div>`).join('\n');
const pluriel = (n, un, plus) => `${n} ${n > 1 ? plus : un}`;
/** Liste d'une page : les soirées jeunes d'abord (par jour) ; les autres événements de nuit relégués dans un bloc replié. */
const listePage = (g, de) => `${g.jeunes.length ? listeParJour(g.jeunes) : `<p class="vide">Pas encore assez de soirées club, DJ ou électro relevées ${esc(de)}. Teufy relit chaque jour les agendas des clubs, des salles et des offices de tourisme.</p>`}
${g.jeunes.length > MAX_CARTES ? `<p class="vide">Et ${g.jeunes.length - MAX_CARTES} autres : choisis une ville plus haut.</p>` : ''}
${g.autres.length ? `<details class="autres-france"><summary>Aussi dans le coin : ${pluriel(g.autres.length, 'autre événement de nuit', 'autres événements de nuit')} (réveillons, bals, concerts)</summary>${listeParJour(g.autres, 40)}</details>` : ''}`;

/** Écrit les pages France dans le dossier du site publié. Rend { pages: [{ chemin, indexer, n }], octets }. */
export function ecrirePages(releve, dossier, { log = console.log } = {}) {
  const gabaritF = path.join(dossier, 'france', 'index.html');
  if (!existsSync(gabaritF)) throw new Error('france/index.html absent du site publié : pages France non générées');
  const gabarit = readFileSync(gabaritF, 'utf8');
  // Grandes villes déjà suivies (/france/<ville>/), avec leur nombre de soirées affiché sur la page /france/.
  const grandes = {}; for (const m of gabarit.matchAll(/href="\.\.\/france\/([a-z0-9-]+)\/">([^<]+?)\s*<span class="nb-puce">(\d+)<\/span>/g)) grandes[m[1]] = { nom: m[2].trim(), n: Number(m[3]) };
  const groupes = regrouper(releve.evenements || []);
  const pages = []; let octets = 0;
  const ecrire = (chemin, html, indexer, n) => { const d = path.join(dossier, chemin); mkdirSync(d, { recursive: true }); writeFileSync(path.join(d, 'index.html'), html); octets += Buffer.byteLength(html); pages.push({ chemin, indexer, n }); };
  // Pages d'une génération précédente (mise en ligne d'avant) : le dossier publié est refait à chaque fois, rien à nettoyer ici.
  for (const r of REGIONS) {
    const g = groupes[r.slug]; const n = g.soirees.length; const nj = g.jeunes.length; const indexer = nj >= SEUIL_REGION_INDEX;
    const villes = Object.entries(g.villes).filter(([, v]) => v.jeunes.length >= SEUIL_VILLE).sort((a, b) => b[1].jeunes.length - a[1].jeunes.length);
    const liensGrandes = Object.entries(grandes).filter(([v]) => VILLE_REGION[v] === r.slug);
    const chemin = `france/${r.slug}/`; const url = `${URL_SITE}${chemin}`;
    const titre = `Soirées en ${r.nom} : clubs, DJ, électro | Teufy`;
    const description = nj ? couper(`${pluriel(nj, 'soirée à venir', 'soirées à venir')} ${r.de} : clubs, DJ, techno, rap, afro et open airs, avec la date, le lieu et le lien de l'organisateur.`, 158) : `Les soirées ${r.de} sur Teufy : agenda en cours de remplissage, d'après les clubs, les salles et les offices de tourisme.`;
    const fil = [['Teufy', URL_SITE], ['France', `${URL_SITE}france/`], [r.nom, url]];
    const corps = `${hero({ etiquette: 'Teufy France', h1: `Les soirées <em>${esc(r.de)}</em>`, p: nj ? `${pluriel(nj, 'soirée club, DJ ou électro à venir', 'soirées club, DJ ou électro à venir')} dans les 60 prochains jours${g.autres.length ? `, et ${pluriel(g.autres.length, 'autre événement', 'autres événements')} de nuit plus bas` : ''}.` : 'Pas encore assez de soirées relevées dans cette région : la liste se remplit chaque jour.' })}
<section class="bloc-large reveal">${filAriane([['Teufy', '../../'], ['France', '../'], [r.nom]])}
${villes.length || liensGrandes.length || r.rubrique ? `<p class="liens-styles">${r.rubrique ? `<a class="puce" href="${r.rubrique[0]}">${esc(r.rubrique[1])}</a>` : ''}${liensGrandes.map(([v, x]) => `<a class="puce" href="../${v}/">${esc(x.nom)} : les plus attendues <span class="nb-puce">${x.n}</span></a>`).join('')}${villes.map(([v, x]) => `<a class="puce" href="${v}/">${esc(x.nom)} <span class="nb-puce">${x.jeunes.length}</span></a>`).join('')}</p>` : ''}
${listePage(g, r.de)}
${attribution(releve)}</section>`;
    ecrire(chemin, depuisGabarit(gabarit, { profondeur: 1, titre, description, chemin, indexer, corps: STYLE + corps, ld: jsonLd({ url, titre, soirees: g.jeunes.slice(0, MAX_CARTES), fil }) }), indexer, nj);
    for (const [v, x] of villes) {
      const cv = `${chemin}${v}/`; const uv = `${URL_SITE}${cv}`; const nv = x.jeunes.length;
      const tv = `Soirées à ${x.nom} : clubs, DJ, électro | Teufy`;
      const dv = couper(`${pluriel(nv, 'soirée à venir', 'soirées à venir')} à ${x.nom} (${r.nom}) : clubs, DJ, techno, rap, afro, avec la date, le lieu et le lien de l'organisateur.`, 158);
      const filv = [...fil, [x.nom, uv]];
      const cvorps = `${hero({ etiquette: `Teufy ${r.nom}`, h1: `Les soirées à <em>${esc(x.nom)}</em>`, p: `${pluriel(nv, 'soirée club, DJ ou électro à venir', 'soirées club, DJ ou électro à venir')} dans les 60 prochains jours.` })}
<section class="bloc-large reveal">${filAriane([['Teufy', '../../../'], ['France', '../../'], [r.nom, '../'], [x.nom]])}
<p class="liens-styles"><a class="puce" href="../">Toute la région ${esc(r.nom)} <span class="nb-puce">${nj}</span></a>${villes.filter(([w]) => w !== v).map(([w, y]) => `<a class="puce" href="../${w}/">${esc(y.nom)} <span class="nb-puce">${y.jeunes.length}</span></a>`).join('')}</p>
${listePage(x, `à ${x.nom}`)}
${attribution(releve)}</section>`;
      ecrire(cv, depuisGabarit(gabarit, { profondeur: 2, titre: tv, description: dv, chemin: cv, indexer: true, corps: STYLE + cvorps, ld: jsonLd({ url: uv, titre: tv, soirees: x.jeunes.slice(0, MAX_CARTES), fil: filv }) }), true, nv);
    }
  }
  // Page /france/ : bloc « Toutes les régions » ajouté sous l'en-tête, avec le nombre de soirées à venir de chacune.
  const lignes = REGIONS.map((r) => { const n = groupes[r.slug].jeunes.length; return `<li><a href="${r.slug}/"${n < SEUIL_REGION_INDEX ? ' class="peu"' : ''}>${esc(r.nom)} <small>${n ? pluriel(n, 'soirée', 'soirées') : 'bientôt'}</small></a></li>`; });
  const bloc = `<!--teufy-regions-->${STYLE}<section class="bloc-large reveal" id="regions"><h2>Toutes les <em>régions</em></h2><p>Les soirées club, DJ et électro à venir dans chaque région, lues sur les sites des clubs, des salles et des offices de tourisme. La Côte d'Azur et le Var gardent leur agenda complet.</p><ul class="regions-france">${lignes.join('')}</ul>${attribution(releve)}</section><!--/teufy-regions-->`;
  let hub = gabarit.replace(/<!--teufy-regions-->[\s\S]*?<!--\/teufy-regions-->/, '');
  const blocC = courbes(bloc);
  const k = hub.indexOf('</section>', hub.indexOf('<main')); // juste après l'en-tête de la page
  hub = k > 0 ? `${hub.slice(0, k + 10)}\n${blocC}${hub.slice(k + 10)}` : hub.replace('</main>', `${blocC}\n</main>`);
  hub = hub.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="Les soirées de toute la France, région par région, et les plus attendues à Paris, Lyon, Marseille, Bordeaux, Lille, Nantes, Strasbourg et Rennes.">');
  writeFileSync(gabaritF, hub);
  // Plan du site : seulement les pages indexables.
  const sm = path.join(dossier, 'sitemap.xml');
  if (existsSync(sm)) {
    const jour = String(releve.maj || '').slice(0, 10);
    let x = readFileSync(sm, 'utf8'); // le plan publié vient du dépôt : aucune page France régionale dedans
    const ajout = pages.filter((p) => p.indexer).map((p) => `  <url><loc>${URL_SITE}${p.chemin}</loc><lastmod>${jour}</lastmod><changefreq>daily</changefreq><priority>${p.chemin.split('/').length > 3 ? '0.5' : '0.6'}</priority></url>`).join('\n');
    x = x.replace('</urlset>', `${ajout}\n</urlset>`);
    writeFileSync(sm, x);
  }
  log(`France : ${pages.length} pages écrites (${pages.filter((p) => p.indexer).length} indexables), ${Math.round(octets / 1024)} Ko.`);
  return { pages, octets };
}

// --- Interrupteur (30/12/2026) ---------------------------------------------------------------------------------------------
// Directeur, 30/12/2026 : « tant que teufy france c'est pas parfait ne le met pas en ligne stp ça sert à rien pour le moment, on
// attend la validation des différentes plateformes potentielles partenaires ». config.json `france.actif` : false = ni collecte, ni
// page régionale, ni bloc « Toutes les régions », ni ajout au plan du site ; /france/ reste la page faite par src/site.mjs (avant 2.13.01).
// Absent ou illisible = éteint (jamais de mise en ligne par défaut).
export function franceActive(root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')) {
  try { return JSON.parse(readFileSync(path.join(root, 'config.json'), 'utf8'))?.france?.actif === true; } catch { return false; }
}
/** Pages France seulement si l'interrupteur est allumé ; sinon le dossier publié n'est pas touché. */
export function pagesSiActive(releve, dossier, { actif = franceActive(), log = console.log } = {}) {
  if (!actif) { log('France : en pause (config.json france.actif = false), aucune page régionale générée.'); return { pages: [], octets: 0, pause: true }; }
  return ecrirePages(releve, dossier, { log });
}

// --- Ligne de commande (workflow de mise en ligne) ------------------------------------------------------------------------
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, fichier, dossier] = process.argv.slice(2);
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  try {
    if ((cmd === 'collecter' || cmd === 'pages') && !franceActive(root)) { console.log('France : en pause (config.json france.actif = false), rien à faire.'); process.exit(0); }
    if (cmd === 'collecter') {
      const ancien = (() => { try { return JSON.parse(readFileSync(fichier, 'utf8')); } catch { return null; } })();
      const minutes = Number(process.env.FRANCE_MINUTES || 10);
      const r = await collecterTout({ ancien, root, minutes });
      mkdirSync(path.dirname(path.resolve(fichier)), { recursive: true });
      writeFileSync(fichier, JSON.stringify(r));
      // Compte rendu par région (soirées jeunes, autres événements de nuit, événements institutionnels écartés) et comptes Instagram.
      const g = regrouper(r.evenements); const bilan = {};
      for (const x of REGIONS) bilan[x.slug] = { jeunes: g[x.slug].jeunes.length, autres: g[x.slug].autres.length, institutionnels_ecartes: r.institutionnels?.[x.slug] || 0 };
      const ig = instagramParRegion(r.lieux);
      writeFileSync(path.join(path.dirname(path.resolve(fichier)), 'bilan.json'), JSON.stringify({ maj: r.maj, bilan, lieux: Object.keys(r.lieux || {}).length, lieux_exclus: Object.values(r.lieux || {}).filter((l) => l.exclu).length, instagram: ig }, null, 1));
      console.log(`France : bilan par région ${JSON.stringify(bilan)}`);
    } else if (cmd === 'pages') {
      if (!existsSync(fichier)) { console.log('France : pas de relevé, pages régionales non générées.'); process.exit(0); }
      const r = JSON.parse(readFileSync(fichier, 'utf8'));
      const age = (Date.now() - Date.parse(r.maj)) / 86400e3;
      if (!(age <= 7)) { console.log(`::warning::France : relevé trop ancien (${Math.round(age)} j), pages régionales non générées.`); process.exit(0); }
      const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
      r.evenements = (r.evenements || []).filter((e) => (e.fin || e.debut) >= jour);
      pagesSiActive(r, dossier, { actif: true });
    } else { console.log('Usage : node src/france.mjs collecter <relevé.json> | pages <relevé.json> <dossier>'); process.exit(2); }
  } catch (err) { console.log(`::warning::France : ${err.message}`); } // jamais bloquant pour la mise en ligne du site
}
