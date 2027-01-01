// Qualité des soirées avant affichage (23/11/2026, testeur « vérité » sur les 52 soirées de la semaine, directeur : « 0 fake
// news ») : quatre erreurs de fond, corrigées pour toutes les sources, jamais en inventant.
//  1. « Le vendredi 27, ouverture à minuit » lu comme le 27 à 0 h (donc la nuit du jeudi) : décalé à la nuit annoncée.
//  2. « Tous les vendredis » placé un jeudi : ramené au jour annoncé (même heure), dans les 7 jours.
//  3. Événement de journée : gardé mais signalé « journee » (24/11/2026), jamais présenté comme une soirée de nuit.
//  4. Même soirée sous plusieurs annonces (« Marwa Loud Showcase » sur Instagram + « MARWA LOUD FAST PASS HIGH CLUB » sur la
//     billetterie, même club, même nuit) : fusionnées, la billetterie l'emporte (heure, lien).
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { filtrerAgenda, horsSoiree, prixConnus, champSansSource, prixBilletterieDabord } from './filtre-agenda.mjs';
import { organisateurPublic } from './organisateur-texte.mjs';
import { communeDeLAdresse, communeDuQuartier } from './lieux-verite.mjs';
import { pagesCommunes, pageCommune } from './affiches-sources.mjs';
// Soirées signalées par le contrôle des données du site après une construction (outils/controle-donnees.mjs →
// contenus/corrections-auto.json) : écartées à la construction suivante (24/11/2026, directeur : « le contrôle doit contrôler et corriger »).
const FICHIER_CORRECTIONS = fileURLToPath(new URL('../contenus/corrections-auto.json', import.meta.url));
let CORRECTIONS;
export function estCorrigee(e, liste) {
  liste ??= (CORRECTIONS ??= (() => { try { return JSON.parse(readFileSync(FICHIER_CORRECTIONS, 'utf8')).soirees || []; } catch { return []; } })());
  const n = sansAccent(e.name).replace(/[^a-z0-9]/g, ''), j = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.parse(e.start) - 5 * 3600e3));
  return liste.some((c) => c.nom_cle === n && c.nuit === j);
}
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const partsParis = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
const JOUR_EN = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const sansAccent = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const texte = (e) => sansAccent(`${e.name || ''} ${e.description || ''}`);
// Une sortie de journée reste une sortie : day party, open air, festival, plage, pool party, DJ…
// 24/11/2026 (directeur : « garde le principe d'événements pour jeunes ; un événement d'orgue, je ne sais pas si ça va intéresser
// les jeunes ») : ce qui ne parle pas à un public 18-30 ans est retiré, de jour comme de nuit.
// 16/12/2026 (comité, question carmen-opera tranchée le 14/12) : opéra, art lyrique et ballet hors de l'agenda principal et des posts.
export const PAS_JEUNE = /\bop[ée]ras? (?:de|d['’]|en \d|lyrique|comique|bouffe)\b|op[ée]r['’ ]?azur|\bart lyrique|\blyrique\b|\bbizet\b|\bverdi\b|\bpuccini\b|\brossini\b|\bsoprano|\bbaryton|\bmezzo|\bballet\b|\borgue|messe\b|liturg|chorale|chœur|choeur|cantate|oratorio|\bbach\b|vivaldi|mozart|beethoven|requiem|musique (de chambre|classique|sacr[ée]e|baroque)|concert (classique|baroque|spirituel)|quatuor|r[ée]cital|th[ée].dansant|apr[eè]s.midi dansant|seniors?\b|retrait[ée]s|3e [aâ]ge|troisi[eè]me [aâ]ge|club des a[iî]n[ée]s|\bloto\b|conf[ée]rence|heure du conte|spectacle (pour )?enfants?|jeune public|atelier (enfant|parent)/;
const SOIREE_JEUNE = /\bdjs?\b|party|techno|\bhouse\b|shatta|afro|dancehall|reggaeton|\brave\b|open ?air|electro|hip.?hop|\brap\b|clubbing|\bafter\b|disco|funk|amapiano|drill/;
// En journée, seules les sorties qui parlent aux jeunes restent (day party, open air, festival, brunch, concert, stand-up…).
const JEUNE_DE_JOUR = /\bdj\b|techno|house|party|open ?air|festival|rave|club|afro|shatta|dancehall|reggaeton|latino|electro|pool|beach|plage|brunch|after\b|sunset|rooftop|apero|rap\b|hip.?hop|concert|live\b|showcase|stand.?up|comedy|blind.?test|karaok|quiz|gaming|esport|street ?food|food ?truck|friperie|vintage|skate|surf|block.?party|coachell/;
const SORTIE_DE_JOUR = /\bdj\b|techno|house|party|open ?air|festival|rave|club|afro|shatta|dancehall|reggaeton|latino|electro|pool|beach|plage|brunch|after\b|sunset|rooftop|apero/;

/** 1. Ouverture « à minuit » le jour J lue comme J à 0 h : c'est la nuit du jour J (donc J+1 à 0 h). */
export function corrigerNuit(e) {
  const t = Date.parse(e.start); if (!t) return e;
  const p = partsParis(t), h = +p.hour;
  if (h >= 2) return e; // « minuit » ou « 1 h » seulement (une vraie ouverture à 2 h du matin reste telle quelle)
  const jour = JOURS[JOUR_EN[p.weekday]], d = +p.day;
  // La description annonce ce jour-là (« vendredi 27 ») : la soirée commence le soir de ce jour, pas la nuit d'avant.
  // « vendredi 27 » ou « 27 novembre » (24/11/2026 : « Soirée Shatta 26 novembre », affiche « Jeudi 26 novembre 00h-05h », lue à
  // 0 h le 26 et donc affichée mercredi 25).
  const mois = MOIS[+p.month - 1];
  if (new RegExp(`\\b${jour}\\s+${d}\\b|\\b${d}(er)?\\s+${mois}\\b`).test(texte(e))) return { ...e, start: new Date(t + 864e5).toISOString(), ...(e.end && Date.parse(e.end) && Date.parse(e.end) <= t + 864e5 ? { end: new Date(Date.parse(e.end) + 864e5).toISOString() } : {}) /* fin déjà après le nouveau début (Twiga, 31/12 1 h → 1er/01 5 h) : gardée, 08/12/2026 */, _nuit_corrigee: true };
  return e;
}

/** 1 bis. Fuseau faux à la source (09/12/2026, panel tour 10 : « AJ Dee » sur allevents à 4 h 30 le samedi 12, alors que la fiche
 *  dit « 11 Dec 2026 / Friday, Show starts at 19h30 » : heure saisie dans un autre fuseau). Le début est ramené à l'heure écrite
 *  seulement si tout concorde : début lu entre 0 h et 9 h, heure de début écrite le soir (17 h ou plus) avec les mêmes minutes,
 *  écart de moins de 15 h, jour écrit = jour corrigé, aucun « after ». Sinon rien ne change (jamais deviné). */
const MOIS_FUSEAU = [['janvier', 'january', 'jan', 'janv'], ['fevrier', 'february', 'feb', 'fev', 'fevr'], ['mars', 'march', 'mar'], ['avril', 'april', 'apr', 'avr'], ['mai', 'may'], ['juin', 'june', 'jun'], ['juillet', 'july', 'jul', 'juil'], ['aout', 'august', 'aug'], ['septembre', 'september', 'sep', 'sept'], ['octobre', 'october', 'oct'], ['novembre', 'november', 'nov'], ['decembre', 'december', 'dec']];
const JOURS_EN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const HEURE_ECRITE = /(?:starts?\s+at|start\s+time|doors?\s+(?:open\s+)?at|show\s+at|ouverture(?:\s+des\s+portes)?\s+(?:a|des)|debut\s+(?:a|des)|des|a\s+partir\s+de|rendez-vous\s+a|rdv\s+a)\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?/;
export function corrigerFuseau(e) {
  const t = Date.parse(e.start); if (!t) return e;
  const tx = sansAccent(`${e.description || ''} ${e.accroche || ''}`);
  if (/\bafter\b|afterparty|after-party/.test(`${sansAccent(e.name)} ${tx}`)) return e;
  const m = tx.match(HEURE_ECRITE); if (!m) return e;
  const H = +m[1], M = +(m[2] || 0); if (H < 17 || H > 23 || M > 59) return e;
  const p = partsParis(t), h = +p.hour, mn = minutesParis(t) % 60;
  if (h >= 9 || mn !== M) return e;
  const ecart = ((h * 60 + mn) - (H * 60 + M) + 1440) % 1440;
  if (!ecart || ecart > 14 * 60) return e;
  const nt = t - ecart * 60e3, q = partsParis(nt), d = +q.day, mois = MOIS_FUSEAU[+q.month - 1], jour = JOURS[JOUR_EN[q.weekday]], jourEn = JOURS_EN[JOUR_EN[q.weekday]];
  const re = new RegExp(`\\b${d}(?:er|st|nd|rd|th)?\\s+(?:${mois.join('|')})\\b|\\b(?:${mois.join('|')})\\.?\\s+${d}\\b|\\b(?:${jour}|${jourEn})\\s+${d}\\b`);
  if (!re.test(tx)) return e;
  const dt = nt - t;
  return { ...e, start: new Date(nt).toISOString(), ...(e.end && Date.parse(e.end) ? { end: new Date(Date.parse(e.end) + dt).toISOString() } : {}), _fuseau_corrige: e.start };
}

/** 2. « Tous les vendredis » : la date doit tomber un vendredi (on prend le prochain, même heure, dans les 7 jours). */
export function corrigerRecurrence(e) {
  const t = Date.parse(e.start); if (!t) return e;
  const m = texte(e).match(/tous les (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?\b/); if (!m) return e;
  const voulu = JOURS.indexOf(m[1]);
  // Jour de la soirée = jour de son début, en comptant la nuit jusqu'à 6 h (une soirée du vendredi peut commencer à 0 h 30 le samedi).
  const p = partsParis(t - 6 * 3600e3); const jour = JOUR_EN[p.weekday];
  if (jour === voulu) return e;
  const ecart = (voulu - jour + 7) % 7;
  return { ...e, start: new Date(t + ecart * 864e5).toISOString(), ...(e.end && Date.parse(e.end) ? { end: new Date(Date.parse(e.end) + ecart * 864e5).toISOString() } : {}), _jour_corrige: true };
}

/** 5. « Week-end » placé du lundi au jeudi (23/11/2026 : « Week-end Techno L'Antre » un lundi, lu dans une vidéo) : date fausse. */
export function weekEndIncoherent(e) {
  const t = Date.parse(e.start); if (!t || !/week.?end/.test(texte(e))) return false;
  const j = JOUR_EN[partsParis(t - 6 * 3600e3).weekday];
  return j >= 1 && j <= 4;
}

/** 3. Événement de journée (6 h–17 h, heure de Paris) qui n'a rien d'une sortie : pas dans l'agenda de nuit. */
export function estJourneeHorsSujet(e) {
  const t = Date.parse(e.start); if (!t) return false;
  const h = +partsParis(t).hour;
  return h >= 6 && h < 17 && !SORTIE_DE_JOUR.test(texte(e));
}

const MOTS_VIDES = new Set(['soiree', 'party', 'night', 'club', 'nice', 'cannes', 'monaco', 'toulon', 'antibes', 'high', 'pass', 'fast', 'live', 'showcase', 'with', 'avec', 'the', 'les', 'des', 'and', 'presente', 'presents', 'edition', 'special', 'speciale', 'tickets', 'billets']);
const mots = (s) => new Set(sansAccent(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !MOTS_VIDES.has(w)));
const lieuCle = (e) => sansAccent(e.venue || e.lieu || '').replace(/[^a-z0-9]+/g, ' ').trim();
// 26/12/2026 (carrousel du 25/12 : « Live Music » des Folies d'Edmonde deux fois, l'agenda Beehive donnant l'adresse comme lieu) :
// même numéro et même rue (adresse, ou lieu qui est une adresse) = même lieu.
// Contrôle terrain du 26/12/2026 (Nouvel An du High Club deux fois : « 45 Prom. des Anglais » chez Xceed, « 45 Promenade des Anglais »
// chez Beehive) : les abréviations de voie après un numéro sont écrites en entier avant la comparaison.
const VOIES = { prom: 'promenade', av: 'avenue', ave: 'avenue', bd: 'boulevard', bld: 'boulevard', blvd: 'boulevard', pl: 'place', ch: 'chemin', chem: 'chemin', rte: 'route', imp: 'impasse', all: 'allee', crs: 'cours' };
const rueCle = (x) => (sansAccent(x || '').replace(/[^a-z0-9]+/g, ' ').replace(/\b(\d+(?: bis| ter)?) ([a-z]+)\b/g, (m, n, v) => (VOIES[v] ? `${n} ${VOIES[v]}` : m)).match(/\b\d+ (?:bis |ter )?(?:rue|avenue|av|boulevard|bd|quai|place|chemin|route|cours|allee|impasse|promenade) [a-z ]+?(?= \d{5}\b| [a-z]+ nice\b|$)/) || [''])[0].replace(/ (vieux|nice|cannes|monaco|antibes|toulon)$/, '').trim();
const ruesDe = (e) => new Set([rueCle(e.address), rueCle(e.venue || e.lieu)].filter(Boolean));
const memeLieu = (a, b) => { const x = lieuCle(a), y = lieuCle(b); if (x && y && (x === y || x.startsWith(y) || y.startsWith(x))) return true; const r = ruesDe(b); return [...ruesDe(a)].some((k) => r.has(k)); };
const nuit = (e) => { const t = Date.parse(e.start); return t ? new Date(t - 6 * 3600e3).toISOString().slice(0, 10) : ''; };
// Panel tour 17 : une soirée saisie par l'équipe (evenements-manuels.json, source relue) passe toujours devant, comme dans fusionner
// (src/recherche.mjs) : le réveillon du Twiga relu sur sa publication perdait son nom et sa date face à la recherche web (confiance 0,8).
// Contrôle terrain du 19/12/2026 (F-01, XMASROC au Castelroc : l'annonce Allevents passait devant la billetterie Eventbrite, la soirée
// fusionnée n'avait plus que le lien de l'agrégateur et sortait de l'agenda, « seule source : un agrégateur ») : un agrégateur passe après
// tout le reste.
const rang = (e) => (e.manuel ? -1 : /^(?:allevents|infoconcert)/i.test(String(e.source || '')) || /allevents\.in|infoconcert\.com/i.test(e.url || '') ? 2 : /instagram\.com/.test(e.url || '') || e.source === 'web' ? 1 : 0); // équipe, billetterie, puis agrégateur

/** 4. Même lieu, même nuit, mêmes mots du titre (2 au moins) ou même lien : une seule soirée. */
// 26/12/2026 : titre court entièrement contenu dans l'autre (« Live Music » / « Live Music aux Folies d'Edmonde »), même lieu, même nuit.
const inclus = (a, b) => a.size >= 1 && [...a].every((w) => b.has(w));
// Veille du 27/12/2026 (31/12 au Town, Vieux Nice : « Journée de l'An 2027 – Town », 20 h, et « Uptown Nice New Year's Eve », « Town –
// Up Town & Down Town », 22 h, deux posts Instagram, mêmes 10 €, même DJ, même « 25 Rue Benoit Bunico » dans les deux textes : deux
// cartes, les titres n'ont aucun mot en commun). Même lieu, même nuit, débuts à 3 h au plus d'écart, même adresse écrite dans les deux
// textes et aucun prix différent = la même soirée.
const adresseTexte = (e) => (sansAccent(`${e.description || ''} ${e.accroche || ''}`).replace(/[^a-z0-9]+/g, ' ').match(/\b\d+(?: bis| ter)? (?:rue|avenue|boulevard|quai|place|chemin|route|cours|allee|impasse|promenade) [a-z]+(?: [a-z]+)?/) || [''])[0];
const memeAdresseTexte = (a, b) => { const x = adresseTexte(a); return !!x && x === adresseTexte(b) && Math.abs(Date.parse(a.start) - Date.parse(b.start)) <= 3 * 3600e3 && (a.price == null || b.price == null || Number(a.price) === Number(b.price)); };
export function fusionnerMemeNuit(events) {
  const tri = [...events].sort((a, b) => rang(a) - rang(b));
  const gardes = [];
  for (const e of tri) {
    const m = mots(e.name);
    const double = gardes.find((g) => nuit(g) === nuit(e) && memeLieu(g, e) && ((e.url && (e.url === g.url || e.url === g.billet || e.billet === g.url)) || [...mots(g.name)].filter((w) => m.has(w)).length >= 2 || inclus(m, mots(g.name)) || inclus(mots(g.name), m) || memeAdresseTexte(g, e)));
    if (!double) { gardes.push(e); continue; }
    // Panel tour 17 : le prix laissé vide par l'équipe n'est jamais complété par la recherche web (« 100 € » sans source pour le Twiga).
    // Panel tour 18 : règle généralisée (toute source, pas seulement la recherche web ; heure de fin jamais sans heure de début).
    for (const [k, v] of Object.entries(e)) if (v && !double[k] && !champSansSource(k, double, e)) double[k] = v;
    prixBilletterieDabord(double, e); // comité, 19/12/2026 : le prix de la billetterie (frais compris) l'emporte
    // Panel tour 28 (/after/ : Okilebo en billet texte alors que l'annonce fusionnée avait sa propre affiche) : l'image de l'annonce
    // fusionnée est gardée en secours ; le site l'essaie (mêmes contrôles) si l'image gardée est refusée. Jamais une image inventée.
    for (const im of [e.image, ...(e.images_autres || [])]) if (/^https?:\/\//.test(im || '') && im !== double.image && !(double.images_autres || []).includes(im)) (double.images_autres ||= []).push(im);
    (double.doublons ||= []).push(e.url || e.name);
  }
  return gardes;
}

/** 6. Ville d'un lieu (24/11/2026, « Je Dis Techno » à L'Antre placée à Antibes) : si au moins 2 autres annonces du même lieu
 *  donnent toutes une même autre ville, c'est elle (une IA qui lit un post peut se tromper de ville, pas plusieurs billetteries). */
// Communes mal orthographiées par les sources (28/11/2026 : « Tourette » pour Tourrettes, Var 83440, soirée Kontakt Road).
const ORTHOGRAPHE_VILLES = { tourette: 'Tourrettes', mandelieu: 'Mandelieu-la-Napoule', 'monaco city': 'Monaco', 'frejus-plage': 'Fréjus', 'frejus plage': 'Fréjus' }; // panel tour 11 : « Monaco City » (allevents) et « Monaco » dans les données structurées // 02/12/2026 : « Mandelieu » et « Mandelieu-la-Napoule » ne se reconnaissaient pas, La Dinette (Playa Chica) restait à Cannes
// Contrôle terrain du 12/12/2026 (Calypso : ville « Fréjus-Plage ») : Fréjus-Plage est un quartier de Fréjus (83600) ; la ville
// affichée est la commune.
export function corrigerVilles(events) {
  const v = (e) => sansAccent(e.city || '').trim();
  events = events.map((e) => { const o = ORTHOGRAPHE_VILLES[v(e).toLowerCase()]; return o ? { ...e, city: o, _ville_corrigee: e.city } : e; });
  return events.map((e) => {
    if (!lieuCle(e) || !v(e)) return e;
    const autres = events.filter((x) => x !== e && memeLieu(x, e) && v(x));
    if (autres.some((x) => v(x) === v(e))) return e;
    const villes = [...new Set(autres.map(v))];
    return villes.length === 1 && autres.length >= 2 ? { ...e, city: autres[0].city, _ville_corrigee: e.city } : e;
  }).map((e, _, tous) => {
    // Lot vérité (09/12/2026) : la ville vient du code postal de l'adresse quand il n'en désigne qu'une (src/lieux-verite.mjs) ;
    // un quartier (« Juan-les-Pins ») prend le nom de sa commune quand une autre annonce du même lieu l'écrit ainsi (Honey Club :
    // « Juan-les-Pins » sur une fiche, « Antibes » sur l'autre).
    const cp = communeDeLAdresse(e.address);
    if (cp && sansAccent(cp) !== v(e)) return { ...e, city: cp, _ville_corrigee: e.city };
    const c = communeDuQuartier(e.city);
    if (c && lieuCle(e) && tous.some((x) => x !== e && memeLieu(x, e) && sansAccent(x.city || '').trim() === sansAccent(c))) return { ...e, city: c, _ville_corrigee: e.city };
    return e;
  });
}

/** Intéresse un public jeune : jamais d'orgue, de thé dansant, de chorale… ; en journée, une vraie sortie (day party, concert…). */
export function pourJeunes(e) {
  // 08/12/2026 (panel) : ventriloque, atelier sketch, rencontres, Holiday on Ice… ne sont pas des soirées (src/filtre-agenda.mjs).
  if (horsSoiree(e)) return false;
  const t = texte(e);
  // Une vraie marque de soirée l'emporte (« ce quatuor envoie des basses funk », « DJ Dezze Recital aux platines »).
  if (PAS_JEUNE.test(t) && !SOIREE_JEUNE.test(t)) return false;
  return !estDeJour(e) || JEUNE_DE_JOUR.test(t);
}

/** 7. Texte abîmé par une source (24/11/2026, contrôle des données : « R&amp;amp;B », « The Boiler R*** ») : réparé avant affichage. */
export function nettoyerTexte(t) {
  return String(t ?? '').replace(/&amp;(?=(amp|lt|gt|quot|#\d+);)/g, '&').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\*{2}([^*\n]{1,60})\*{2}/g, '$1')
    // 08/12/2026 (panel tour 4) : « Mungo'S Hi Fi » (majuscule de titre après l'apostrophe) → « Mungo's Hi Fi » ; « MUNGO'S » reste.
    .replace(/(\p{Ll})(['’])S\b/gu, '$1$2s')
    // Panel tour 14 (fiche RFM Party 80 : « l événement », « l ambiance », « d une teuf ») : apostrophe perdue devant une
    // voyelle remise (l’, d’, j’, n’, qu’ ; s’ devant il/ils ; c’ devant est). Jamais au milieu d'un mot.
    // Majuscule seulement en début de phrase (« Vitamin D in the mix » reste tel quel).
    .replace(/(^|[\s(«"])([ldjn]|qu) (?=[aeiouyhâàäéèêëîïôöûùü])/gu, '$1$2’').replace(/(^|[.!?]\s+)([LDJN]|Qu) (?=[aeiouyhâàäéèêëîïôöûùü])/gu, '$1$2’')
    .replace(/(^|[\s(«"])s (?=ils?\b)/gu, '$1s’').replace(/(^|[\s(«"])c (?=est\b|était\b)/gu, '$1c’').replace(/(^|[.!?]\s+)C (?=est\b)/gu, '$1C’')
    // Pas d'emoji (règle du directeur) : « Opening at 11pm ❌ => Entrée 30€ » → « Opening at 11pm. Entrée 30€ ».
    .replace(/\s*(?:[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]\uFE0F?\s*)+(?:=>|->|→)?\s*/gu, '. ').replace(/\s*(?:=>|→)\s*/g, ' : ')
    // Tour 7 : émoticône collée au titre (« Soirée après-ski:) ») retirée.
    .replace(/\s*[:;]-?[)(](?=\s|$)/g, '')
    .replace(/!{2,}/g, '.').replace(/\s+([.,])/g, '$1').replace(/([.!?])(?:\s*\.)+/g, '$1').replace(/^[.\s]+/, '')
    .replace(/\s{2,}/g, ' ').trim();
}

/** Superlatifs recopiés des organisateurs (08/12/2026, panel tour 4 : « La plus grande soirée pour accueillir 2027 », « #1 Social
 *  Club », « Réveillon XXL », « le mythique Zelli's ») : neutralisés, jamais remplacés par une autre promesse. */
export function sansSuperlatif(t) {
  const casse = (m, mot) => (m[0] === m[0].toUpperCase() ? mot[0].toUpperCase() + mot.slice(1) : mot);
  return String(t ?? '')
    .replace(/\b(la|le|les)\s+plus\s+grand(?:e|s|es)?\s+/gi, (m, art) => `${art} `)
    .replace(/\b(?:the|our)\s+biggest\s+/gi, (m) => casse(m, 'the '))
    .replace(/\s*\bXXL\b/g, '').replace(/\s*\bmythiques?\b/gi, '').replace(/(^|\s)#1\b(?![\d.,])\s*/g, '$1')
    .replace(/\s{2,}/g, ' ').replace(/\s+([.,])/g, '$1').trim();
}

// --- Texte qui contredit la fiche (08/12/2026, panel tour 4, P0 : 7 fiches sur 86) ------------------------------------------
// « Ben Carter au Dix-Huit » : en-tête jeudi 20 h 30, 18 € ; texte « ouvre ses portes à 22 h », « 15 € », « un vendredi soir ».
// La donnée de la fiche (billetterie) fait foi : une phrase du texte qui cite un autre jour, une autre heure d'ouverture ou un
// autre prix est retirée (jamais réécrite). Détails inventés par la recherche (« DJ Campus et des acts locaux ») : retirés aussi.
const JOURS_RE = /\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?\b/g;
const PLAGE_JOURS = /\bdu\s+(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b.{0,25}?\bau\s+(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/;
const DEBUT = /(?:ouvr\w*(?:\s+ses\s+portes)?|ouverture(?:\s+des\s+portes)?|portes?\s+ouvert\w*|debut(?:e|ent)?(?:\s+de\s+la\s+(?:soiree|fete|nuit))?|commence\w*|demarr\w*|\bdes|a\s+partir\s+de|rendez-vous|\brdv|opening(?:\s+at)?|starts?(?:\s+at)?|doors(?:\s+open)?(?:\s+at)?)\s*(?:a\s+|at\s+|de\s+)?(minuit|midnight|\d{1,2}\s*(?:h|:)\s*\d{0,2}(?!\s*(?:€|euro|eur\b|ans\b|%)))/g;
const INVENTE = /\b(?:acts?|invit[ée]s|guests?|artistes|talents|djs|dj's)\s+locaux\b|\b(?:des|d')\s*(?:invit[ée]s|guests?)\s+surprises?\b/i;
const QUALIFIE = /sur place|on site|\bdoor|pr[ée]ventes?|presale|early|formules?|d[iî]ners?|repas|restauration|menu|\bvip\b|\btables?\b|fast ?pass|plein tarif|tarif plein|tarif r[ée]duit|[ée]tudiant|groupe|paliers?|jusqu|ensuite|\bpuis\b|apr[eè]s|[àa] partir de|\bd[èe]s\b|\bou\b|\bor\b/i;
const minutesParis = (t) => { const p = partsParis(t); const m = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', minute: '2-digit' }).format(new Date(t)); return (+p.hour % 24) * 60 + m; };
const phrasesDe = (s) => String(s || '').split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);
const prixDuTexte = (p) => {
  const l = [];
  for (const m of p.matchAll(/(\d+(?:[.,]\d{1,2})?)\s*[-‑–]\s*(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?\b|eur\b)/gi)) l.push(+m[1].replace(',', '.'), +m[2].replace(',', '.'));
  for (const m of p.replace(/(\d+(?:[.,]\d{1,2})?)\s*[-‑–]\s*(?=\d)/g, ' ').matchAll(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?\b|eur\b)/gi)) l.push(+m[1].replace(',', '.'));
  return [...new Set(l)];
};

/** Raison pour laquelle une phrase contredit la fiche (jour, heure d'ouverture, prix) ou invente un détail ; '' sinon. */
export function phraseContredit(p, e, { joursOk, debut, connus, plage, nuitsOk = new Set(), artistes = new Set(), organisateur = '' } = contexteFiche(e)) {
  const n = sansAccent(p);
  if (INVENTE.test(p)) return 'détail inventé';
  // « le collectif Dayvin » alors que Dayvin est l'artiste annoncé par le titre (tour 5) : un collectif inventé.
  for (const m of n.matchAll(/\bcollectifs?\s+([a-z0-9][a-z0-9'’-]*(?:\s+[a-z0-9][a-z0-9'’-]*){0,2})/g)) {
    const mots = m[1].replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
    for (let k = mots.length; k >= 1; k--) { const c = mots.slice(0, k).join(' '); if (artistes.has(c) && !organisateur.includes(c)) return `détail inventé : collectif ${c}`; }
  }
  // Date écrite qui n'est pas la nuit affichée (« Le 12 décembre » pour une soirée affichée le vendredi 11 à minuit).
  if (nuitsOk.size && !/\b\d{1,2}(?:er)?\s+(?:au|et|a)\s+(?:[a-z]+\s+)?\d{1,2}(?:er)?\s+[a-z]/.test(n)) for (const m of n.matchAll(/\b([0-3]?\d)(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/g)) {
    const avant = n.slice(Math.max(0, m.index - 14), m.index);
    if (/jusqu|au\s+$|-\s*$|et\s+$/.test(avant)) continue; // la fin ou une plage, pas le jour de la soirée
    if (!nuitsOk.has(`${+m[1]}-${MOIS.indexOf(m[2]) + 1}`)) return `date : ${m[1]} ${m[2]}`;
  }
  if (!plage) {
    for (const m of n.matchAll(JOURS_RE)) {
      const avant = n.slice(Math.max(0, m.index - 12), m.index), apres = n.slice(m.index + m[0].length, m.index + m[0].length + 8);
      if (/jusqu.{0,4}$/.test(avant) || /^\s+matin/.test(apres)) continue; // « jusqu'au samedi matin » : la fin, pas le jour
      if (!joursOk.has(m[1])) return `jour : ${m[1]}`;
    }
    if (debut != null) for (const m of n.matchAll(DEBUT)) {
      const h = /^(minuit|midnight)$/.test(m[1]) ? 0 : (() => { const x = m[1].match(/(\d{1,2})\s*(?:h|:)\s*(\d{0,2})/); return x && +x[1] <= 24 ? (+x[1] % 24) * 60 + (+x[2] || 0) : null; })();
      if (h == null) continue;
      const ecart = Math.min(Math.abs(h - debut), 1440 - Math.abs(h - debut));
      if (ecart >= 30) return `heure : ${m[1]}`;
    }
  }
  if (connus.length) {
    const faux = prixDuTexte(p).filter((x) => !connus.some((c) => Math.abs(c - x) < 0.05));
    // Un prix plus élevé que le « dès » ne le contredit que s'il est donné comme LE prix d'entrée (« L'entrée coûte 10 € » pour
    // une soirée « dès 6 € ») ; « 20 € sur place », « formule dîner 120 € » restent vrais à côté d'un « dès 15 € ».
    const min = Math.min(...connus);
    if (faux.length && !(QUALIFIE.test(p) && faux.every((x) => x > min))) return `prix : ${faux.join(', ')} €`;
  }
  return '';
}
function contexteFiche(e) {
  const t = Date.parse(e.start);
  const joursOk = new Set();
  for (const d of [e.start, ...(Array.isArray(e.autres_dates) ? e.autres_dates : [])]) { const x = Date.parse(d); if (x) for (const y of [x, x - 6 * 3600e3]) joursOk.add(JOURS[JOUR_EN[partsParis(y).weekday]]); }
  const tous = prixConnus(e), payants = tous.filter((x) => x > 0);
  // Une offre à 0 € à côté de prix payants est un prix mal lu (src/site.mjs offresPropres) : pas un prix connu.
  const connus = payants.length ? [...new Set([...payants, ...(e.price === 0 ? [0] : [])])] : tous;
  const plage = PLAGE_JOURS.test(sansAccent(`${e.description || ''} ${e.accroche || ''}`));
  // Tour 5 (Ritual : en-tête « vendredi 11 décembre · 00h00 », texte « Le 12 décembre ») : la date écrite doit être la nuit
  // affichée (début moins 5 h, comme src/site.mjs), pas le jour calendaire d'une ouverture après minuit.
  const nuitsOk = new Set();
  for (const d of [e.start, ...(Array.isArray(e.autres_dates) ? e.autres_dates : [])]) { const x = Date.parse(d); if (x) { const p = partsParis(x - 5 * 3600e3); nuitsOk.add(`${+p.day}-${+p.month}`); } }
  // Artistes de la soirée (champ `artistes` et nom après le dernier « - » du titre : « Urban Nation | Hip Hop Music - Dayvin 16.12 »).
  const fin = String(e._titre_source || e.name || '').split(/\s+[-–—]\s+/).slice(1).pop() || '';
  const artistes = new Set([...(Array.isArray(e.artistes) ? e.artistes : []), fin.replace(/\s+\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?$/, '')].filter((x) => typeof x === 'string' && x.trim()).map((x) => sansAccent(x).replace(/[^a-z0-9]+/g, ' ').trim()));
  return { joursOk, debut: t && !e.heure_inconnue ? minutesParis(t) : null, connus, plage, nuitsOk, artistes, organisateur: sansAccent(e.organisateur || '') };
}

/** Prix de la source contredit par le texte de l'organisateur (« NEW YEAR FAST PASS HIGH CLUB » : 300 € sur Xceed, sans doute une
 *  table, et « Entrée 30€ sur place / FAST PASS 40€ » dans le texte) : le prix douteux n'est pas affiché (jamais deviné). */
export function prixContreditParTexte(e) {
  if (!(e.price > 0)) return e;
  const billets = phrasesDe(e.description).filter((p) => /entr[ée]e|billet|ticket|tarif|pr[ée]vente|\bpass\b|\bplaces?\b|\bprix\b|entrance/i.test(p)).flatMap(prixDuTexte).filter((x) => x > 0);
  if (!billets.length) return e;
  const max = Math.max(...billets);
  if (max >= e.price / 2 || (e.offres || []).some((o) => o.prix > 0 && o.prix <= max)) return e;
  return { ...e, price: null, offres: (e.offres || []).map((o) => (o.prix > 2 * max ? { ...o, prix: null } : o)), _prix_contredit: { source: e.price, texte: [...new Set(billets)] } };
}

/** Prix « sur place » plus bas que le prix de la billetterie (tour 5, High Winter Students : « dès 20 € » sur Xceed alors que
 *  l'organisateur écrit « Entrée 15€ sur place / FAST PASS 20€ en ligne ») : relevé dans prix_sur_place (le prix de la billetterie
 *  reste le prix affiché, décision du comité du 19/12/2026). Seulement le texte de l'organisateur (billetterie), jamais celui écrit
 *  par la recherche web ; un prix inconnu (retiré car contredit) reste inconnu, le prix sur place est seulement relevé. */
export function prixSurPlace(e) {
  if (!e.source || e.source === 'web' || !(e.price == null || e.price > 0)) return e;
  // F-05 (24/12/2026, Bal Féérique : « supplément de 10 € à l'entrée ») : un supplément n'est pas un prix sur place.
  // Contrôle terrain du 09/12/2026 (Roots Reggae Vibes « dès 11,85 € » en ligne, « Entrée : 10 € sur place » dans la description
  // complète de la page Eventbrite, texte_complet) : le texte complet de l'organisateur est lu aussi, ligne par ligne.
  const l = phrasesDe(`${e.description || ''}\n${e.texte_complet || ''}`.replace(/\s+\/\s+/g, '. ').replace(/\s*\n+\s*/g, '. ')).filter((p) => /sur place|on site|[àa] l['’]entr[ée]e|at the door|\bdoor\b/i.test(p) && !/fast ?pass|pr[ée]vente|en ligne|online/i.test(p.split(/sur place|on site|at the door|\bdoor\b/i)[0].slice(-40)) && !/suppl[ée]ment|surco[uû]t|majoration/i.test(p.replace(/sans (?:aucun )?(?:suppl[ée]ment|surco[uû]t|majoration)/gi, '')))
    .flatMap(prixDuTexte).filter((x) => x > 0 && x < 500);
  if (!l.length) return e;
  const p = Math.min(...l);
  if (e.price != null && p >= e.price) return e;
  // Décision du comité marketing du 19/12/2026 (equipe/questions.json, « prix-sur-place ») : le prix affiché reste celui de la
  // billetterie, frais compris (posts, cartes du site) ; le prix sur place plus bas est gardé à part (prix_sur_place) et n'est écrit
  // que sur la fiche détaillée de la soirée, « X € sur place (selon l'organisateur) ». Un prix inconnu reste inconnu.
  return { ...e, prix_sur_place: p };
}

/** « Gratuit » qui n'en est pas un (tour 5, IPN New Year's Eve : prix 0 donné par la recherche web, bouton « Billets » et texte
 *  « Les billets sont requis, même si le prix exact n'est pas indiqué ») : le prix devient inconnu, jamais « Gratuit » ; la phrase
 *  creuse sur le prix non indiqué part. Un texte qui dit gratuit / entrée libre garde le 0. */
// Contrôle terrain du 09/12/2026 (ancien défaut 8 : La Tocardise « Gratuit » alors que la billetterie la vend 9 € et que le texte
// parle de prévente ; Les Copains d'Abord « entrée gratuite généralement proposée en début de nuit » ; Showcase #5 à 0 € sans un mot
// sur le prix) : un 0 venu de la recherche web n'est « Gratuit » qu'avec une preuve : le texte le dit sans réserve, ou une
// billetterie connue donne la place de CETTE soirée à 0 €. Une offre payante, une prévente, une P.A.F. ou une gratuité sous
// condition (« généralement », « avant 1h ») le contredisent : prix inconnu (« Prix non communiqué »), jamais deviné.
export const BILLETTERIE_CONNUE = /^https:\/\/(?:[a-z0-9-]+\.)*(?:shotgun\.live|dice\.fm|ra\.co|residentadvisor\.net|weezevent\.com|billetweb\.fr|eventbrite\.(?:fr|com|co\.uk)|helloasso\.com|feverup\.com|fnacspectacles\.com|ticketmaster\.(?:fr|com)|seetickets\.(?:com|fr)|yurplan\.com|xceed\.me|bizouk\.com|billetreduc\.com|digitick\.com|tickeasy\.com|festik\.net|ticketswap\.(?:fr|com))\//i;
const PAGE_DE_LISTE = /\/(?:venues?|cities|organizers|organisateurs|clubs|promoters)\//i;
const DIT_GRATUIT = /gratuit|\bfree\b|entr[ée]e libre|acc[eè]s libre|sans billet/i;
const GRATUIT_SOUS_CONDITION = /g[ée]n[ée]ralement|souvent|parfois|selon|sous condition|en d[ée]but de (?:nuit|soir[ée]e)|sur (?:liste|invitation)|guest ?list|gratuit\w*\s+(?:[^\s.]+\s+){0,3}(?:avant|jusqu['’]?\s?[àa])\s+(?:\d|minuit)/i;
export function gratuitSansPreuve(e = {}) {
  const offres = (e.offres || []).filter(Boolean);
  if (e.source !== 'web' || !(e.price === 0 || (e.price == null && offres.some((o) => o.prix === 0)))) return false;
  const t = `${e.description || ''} ${e.accroche || ''}`;
  if (offres.some((o) => o.prix > 0) || /pr[ée]-?ventes?\b|\bp\.\s?a\.\s?f\b|\bpaf\b/i.test(t)) return true;
  if (phrasesDe(t).some((p) => DIT_GRATUIT.test(p) && GRATUIT_SOUS_CONDITION.test(p))) return true;
  const billetGratuit = offres.some((o) => o.prix === 0 && BILLETTERIE_CONNUE.test(o.url || '') && !PAGE_DE_LISTE.test(o.url || ''));
  return !(billetGratuit || DIT_GRATUIT.test(`${e.name || ''} ${t}`));
}
const PRIX_NON_DIT = /prix (?:exact |des billets |d['’]entr[ée]e )?(?:n['’]est pas|non|pas encore) (?:indiqu|communiqu|pr[ée]cis|connu|annonc)\w*|aucun (?:tarif|prix) (?:n['’]est )?(?:encore )?(?:publi|annonc|communiqu|indiqu)\w*/i; // tour 7 : « Aucun tarif publié »
export function gratuitContredit(e) {
  // Contrôle terrain du 12/12/2026 (Showcase #5 : « entrée libre » relu sur la page de la MJC Picaud, affiché « non communiqué ») :
  // un prix relu à la main sur la source officielle (contenus/soirees-verifiees.json) n'est jamais retiré.
  if (e?._prix_verifie) return e;
  if (gratuitSansPreuve(e)) return { ...e, price: null, offres: (e.offres || []).map((o) => (o?.prix === 0 ? { ...o, prix: null } : o)), _gratuit_sans_preuve: true };
  if (e.price !== 0) return e;
  const t = `${e.description || ''} ${e.accroche || ''}`;
  if (/gratuit|\bfree\b|entr[ée]e libre|acc[eè]s libre|sans billet/i.test(`${e.name || ''} ${t}`)) return e;
  if (!(PRIX_NON_DIT.test(t) || /billets? (?:sont |est )?(?:requis|obligatoires?|n[ée]cessaires?)|r[ée]servation (?:obligatoire|requise)/i.test(t))) return e;
  const sans = (s) => (s == null ? s : phrasesDe(s).filter((p) => !PRIX_NON_DIT.test(p)).join(' '));
  return { ...e, price: null, offres: (e.offres || []).map((o) => (o.prix === 0 ? { ...o, prix: null } : o)), description: sans(e.description), ...(e.accroche != null ? { accroche: sans(e.accroche) } : {}), _gratuit_contredit: true };
}

// Panel tour 30 (lot données, concurrents et curieux : « Blackout Party » au Boka Club, texte « Entrée libre » mais en-tête « Prix non
// communiqué », absente de /soirees-gratuites/) : quand AUCUN prix n'est connu (ni la source, ni une billetterie, ni un montant écrit)
// et que le texte de la source dit la gratuité sans réserve (« entrée gratuite », « entrée libre », « open air gratuit »), le prix
// devient 0 (« Gratuit »). Jamais quand le texte dit aussi que le prix n'est pas annoncé, parle de prévente / P.A.F., ou met une
// condition (« généralement », « avant minuit ») ; jamais quand un prix payant a été écarté (« Nouvel An ininterrompu » : 15 € sans
// source, et l'actu de L'Antre dit « gratuit jusqu'à 2 h 30, puis 10 € ») : la phrase « Entrée gratuite » sort alors du texte
// (sansGratuitContredit), pour que la fiche ne se contredise plus. Rien n'est deviné.
const GRATUIT_AFFIRME = /entr[ée]e\s+(?:gratuite|libre)|acc[eè]s\s+(?:libre|gratuit)|\bgratuit(?:e|s|es)?\b|free\s+entry|\bfree\s+admission|entrance\s+is\s+free/i;
const PAYANT_ECRIT = /pr[ée]-?ventes?\b|\bp\.\s?a\.\s?f\b|\bpaf\b|payant|billets?\s+(?:sont\s+|est\s+)?(?:en\s+vente|requis|obligatoires?)|\d\s*(?:€|euros?\b)/i;
export function gratuitDuTexte(e) {
  if (e.price != null || e.manuel || e._prix_sans_source != null || e._prix_contredit || e.prix_groupe || e.prix_sur_place != null || e._gratuit_sans_preuve || e._gratuit_contredit || e._prix_agregateur_retire != null) return e;
  if ((e.offres || []).some((o) => o && o.prix != null) || (e._prix_cites || []).length) return e;
  const ph = phrasesDe(`${e.description || ''} ${e.accroche || ''}`);
  if (!ph.some((p) => GRATUIT_AFFIRME.test(p))) return e;
  if (ph.some((p) => (GRATUIT_AFFIRME.test(p) && GRATUIT_SOUS_CONDITION.test(p)) || PRIX_NON_DIT.test(p) || PAYANT_ECRIT.test(p))) return e;
  return { ...e, price: 0, _gratuit_du_texte: true };
}
/** Phrases qui disent « gratuit » sans réserve alors que la fiche n'est pas gratuite (prix inconnu ou payant) : retirées. Une gratuité
 *  sous condition (« gratuit avant minuit ») reste : elle ne contredit pas un prix. */
export function sansGratuitContredit(texte, prix) {
  if (!texte || prix === 0) return texte;
  const m = phrasesDe(texte), garde = m.filter((p) => !(GRATUIT_AFFIRME.test(p) && !GRATUIT_SOUS_CONDITION.test(p) && !/(?:gratuit\w*|libre)[^.!?]{0,40}?\b(?:avant|jusqu['’]?\s?[àa]|puis|ensuite|apr[eè]s)\s+(?:\d|minuit|l['’]ouverture)/i.test(p)));
  return garde.length === m.length ? texte : garde.join(' ').trim();
}
/** Clause « entrée gratuite » de la description d'un LIEU (« Pub du Vieux-Nice…, ambiance pop-rock, entrée gratuite ») sous une soirée
 *  qui n'est pas gratuite (« 2027 New Year Party » : « Le prix n'est pas annoncé ») : la clause part, le reste du texte reste. */
export const lieuSansGratuit = (texte, prix) => (!texte || prix === 0 ? texte : String(texte).replace(/,?\s*(?:l['’]\s*)?entr[ée]e\s+(?:gratuite|libre)(?=\s*[.,;!]|\s*$)/gi, '').replace(/\s+([.,;!])/g, '$1').trim());

/** Rubriques France et Occitanie (src/run.mjs), qui ne passent pas par nettoyerSoirees : mêmes contrôles des textes et des prix. */
export function verifierFiche(e0) {
  const e = avecPrixCites(e0);
  const x = { ...e, name: sansSuperlatif(nettoyerTexte(titreSansEmoji(e.name))), ...(e.description != null ? { description: sansSuperlatif(nettoyerTexte(e.description)) } : {}), ...(e.accroche != null ? { accroche: sansSuperlatif(nettoyerTexte(e.accroche)) } : {}) };
  return finEtAgeDuTexte(sansAnglais(texteFicheVerifie(gratuitDuTexte(gratuitContredit(prixSurPlace(prixContreditParTexte(heureDouteuse(prixDeGroupe(x)))))))));
}

/** Rubriques France et Occitanie (tour 5 : 7 fiches d'un même club d'Aix tirées de sa page lieu Shotgun, textes inventés
 *  « DJ Ritual 2 », « collectif Dayvin ») : une soirée de la recherche web sans aucun lien précis (page de la soirée, post,
 *  billetterie) n'est pas vérifiable hors de notre zone, elle n'est pas montrée. */
/** 01/01/2027 (Klofama et Dub to Techno du 16/01 : la recherche web, à partir de la seule page de liste bypass-app.com/soirees/techno,
 *  avait mis Klofama « au Rex, 16 € » au lieu d'Interférence à Balma, 15 à 30 €, et Dub to Techno à 19 h au lieu de 23 h 59) : une
 *  soirée de la recherche web dont le seul lien est une page de liste citée par d'autres soirées de noms différents n'a aucune source
 *  propre ; ses lieu, prix et heure ont pu être pris à une autre fiche de la liste. Rend la liste sans ces soirées (une billetterie ou un
 *  lien vérifié propre à la soirée la garde). Les fiches saisies par l'équipe et les billetteries lues directement ne sont pas touchées. */
export function sansSourceDeListe(evs = []) {
  const communes = pagesCommunes(evs.filter((e) => e && e.source === 'web' && !e.manuel));
  const propre = (e) => [e.lien_verifie, ...(e.offres || []).map((o) => o?.url)].some((u) => /^https?:\/\//.test(u || '') && u !== e.url && !pageCommune(communes, u));
  return evs.filter((e) => !(e && e.source === 'web' && !e.manuel && pageCommune(communes, e.url) && !propre(e)));
}
export const sourceVerifiable = (e) => e.manuel || e.source !== 'web' || /^https?:\/\//.test(e.url || '') || (e.offres || []).some((o) => /^https?:\/\//.test(o.url || ''));

// --- Liste entière (tour 5) ----------------------------------------------------------------------------------------------
// Affiche d'une soirée qui est en fait le programme du mois d'un lieu (X-Mas Party by Nightcore : image du post « Décembre à
// L'Antre », la même que six autres soirées de L'Antre) : pas l'affiche de cette soirée. L'image est mise de côté
// (`affiche_non_specifique`) et la fiche retombe sur la vignette (ou sur l'image de la billetterie).
const MOIS_RE = 'janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|january|february|march|april|may|june|july|august|september|october|november|december';
const PROGRAMME_POST = new RegExp(`^\\W*(?:${MOIS_RE})\\b|\\bweek\\s*\\d\\b|\\bsemaine\\s*\\d\\b|\\bun mois de\\b|\\bprogramme (?:du mois|de la semaine)\\b|\\bline.?up (?:du mois|of the month)\\b`, 'i');
/** La légende d'un post annonce un programme (mois, semaine, au moins trois dates différentes), pas une seule soirée. */
export function legendeProgramme(c) {
  const t = sansAccent(c);
  if (PROGRAMME_POST.test(t)) return true;
  const jours = new Set([...t.matchAll(/\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?\s+([0-3]?\d)\b/g)].map((m) => +m[1]));
  return jours.size >= 3;
}
export const cleImage = (u) => { const x = String(u || '').trim(); if (!x) return ''; try { const url = new URL(x); return /cdninstagram|fbcdn/.test(url.hostname) ? url.pathname.split('/').pop() : `${url.hostname}${url.pathname}`; } catch { return x; } };
let POSTS_LIEUX;
function postsLieux() {
  return (POSTS_LIEUX ??= (() => { try { const d = JSON.parse(readFileSync(fileURLToPath(new URL('../contenus/lieux-nuit.json', import.meta.url)), 'utf8')); return new Map(Object.values(d.insta || {}).flatMap((x) => (x?.posts || []).map((p) => [cleImage(p.u), p.c || '']))); } catch { return new Map(); } })());
}
// Panel tour 12 (09/12/2026) : l'affiche de la semaine de L'Antre nomme « DJ RÉVOLTEK » et « DJ K-NET » avec leurs dates, mais
// leurs cartes restaient sans affiche. Un programme dont la lecture (déjà en cache, contenus/affiches-verifiees.json : aucune
// IA ici) donne l'artiste de la soirée ET sa date l'illustre ; un programme qui ne la nomme pas (X-Mas Party by Nightcore)
// reste refusé.
let LECTURES;
function lecturesAffiches() {
  return (LECTURES ??= (() => { try { return JSON.parse(readFileSync(fileURLToPath(new URL('../contenus/affiches-verifiees.json', import.meta.url)), 'utf8')); } catch { return {}; } })());
}
const h12 = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const normNom = (s) => ` ${sansAccent(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;
const ARTISTE_VIDE = /^(?:dj|mc|b2b|live|after|before|party|techno|house|soiree|guest|guests|line up|lineup|special guest|tba|l antre(?: techno)?|antre(?: techno)?)$/;
/** La lecture `lu` d'une affiche de programme nomme cette soirée (un artiste du programme dans son nom ou ses artistes) à sa date.
 *  Panel tour 13 : une lecture humaine (contenus/programmes-lus.json) donne les artistes de chaque date (`lu.programme`) ; la
 *  soirée doit alors être nommée à SA date (Mansory Muzik le 27/12), plus seulement quelque part dans le mois. */
export function programmeNommeLaSoiree(e, lu) {
  if (!lu) return false;
  const jours = new Set([nuit(e), String(e.start || '').slice(0, 10), (() => { const t = Date.parse(e.start); return t ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t)) : ''; })()].filter(Boolean));
  const nom = normNom(`${e.name || ''} ${(e.artistes || []).join(' ')}`), lieu = normNom(`${e.venue || ''}`).trim();
  const nomme = (artistes) => artistes.some((a) => {
    const x = normNom(a).trim().replace(/^(?:dj|mc)\s+/, '');
    return x.length >= 4 && !ARTISTE_VIDE.test(x) && x !== lieu && nom.includes(` ${x} `);
  });
  if (Array.isArray(lu.programme) && lu.programme.length) return lu.programme.some((p) => jours.has(p.date) && nomme(p.artistes || []));
  if (!Array.isArray(lu.dates) || !Array.isArray(lu.artistes)) return false;
  if (!lu.dates.some((d) => jours.has(d))) return false;
  return nomme(lu.artistes);
}
// Programmes relus à la main (lecture complète, sans IA) : contenus/programmes-lus.json, par nom de fichier d'image.
let PROGRAMMES_LUS;
export function programmesLus() {
  return (PROGRAMMES_LUS ??= (() => { try { return JSON.parse(readFileSync(fileURLToPath(new URL('../contenus/programmes-lus.json', import.meta.url)), 'utf8')); } catch { return {}; } })());
}
/** Lecture d'affiche en cache pour cette soirée (même clé que le site : image + nom) ; null si l'affiche n'a jamais été lue. */
export function lectureAffiche(e, cache = lecturesAffiches()) {
  const c = cache[`v2|${h12(`${e.image}|${e.name}`)}`];
  return c?.lu || null;
}
// Panel tour 14 (09/12/2026 : le programme de décembre de L'Antre en visuel de 8 soirées, 3 cartes en 2 jours sur
// /soirees-techno/ : « on croit à un doublon ») : une même affiche-programme ne sert de visuel qu'à UNE soirée par nuit, et
// jamais à 3 soirées en 2 nuits (au plus 2 sur 3 nuits de suite). Les premières dates la gardent ; les autres repassent en
// carte sans affiche (lien « Tu as l'affiche ? Envoie-la »), sans jamais la recevoir de nouveau. Sans IA.
const jourDe = (j) => Date.parse(`${j}T12:00:00Z`) / 864e5;
export function unProgrammeParNuit(events) {
  const gardees = new Map(); // image du programme → nuits (en jours) déjà illustrées
  const ordre = events.map((e, i) => [e, i]).filter(([e]) => e.affiche_programme === true && cleImage(e.image)).sort(([a], [b]) => (Date.parse(a.start) || 0) - (Date.parse(b.start) || 0));
  const refusees = new Set();
  for (const [e, i] of ordre) {
    const k = cleImage(e.image), n = jourDe(nuit(e)), l = gardees.get(k) || [];
    // Même nuit déjà illustrée, ou deux autres dans une fenêtre de 3 nuits qui contient celle-ci.
    const trop = l.includes(n) || [n - 2, n - 1, n].some((d) => l.filter((x) => x >= d && x <= d + 2).length >= 2);
    if (trop) refusees.add(i); else gardees.set(k, [...l, n]);
  }
  return events.map((e, i) => {
    if (!refusees.has(i)) return e;
    const { affiche_programme, ...x } = e; // eslint-disable-line no-unused-vars
    return { ...x, image: '', affiche_non_specifique: e.image, _affiche_retiree: 'programme du lieu déjà montré pour une soirée proche (une seule soirée par nuit, jamais 3 en 2 jours)' };
  });
}
/** Légende et texte alternatif d'une affiche-programme : « Programme de L'Antre » (mois ou semaine : on ne précise pas) (jamais « Affiche : <soirée> »). */
export const texteAfficheProgramme = (lieu = '') => { const l = String(lieu || '').replace(/\s+/g, ' ').trim().replace(/’/g, "'"); return l ? `Programme de ${l}` : 'Programme du lieu'; };
export function affichesNonSpecifiques(events, opts = {}) {
  return unProgrammeParNuit(affichesNonSpecifiques0(events, opts));
}
function affichesNonSpecifiques0(events, { posts = postsLieux(), lecture = (e) => lectureAffiche(e), relus = programmesLus() } = {}) {
  const nuits = new Map();
  for (const e of events) { const k = cleImage(e.image); if (k && /^https?:/.test(e.image)) nuits.set(k, (nuits.get(k) || new Set()).add(nuit(e))); }
  // Lectures réunies par image (une image lue sous plusieurs noms : la lecture est tronquée à 6 artistes).
  const lus = new Map();
  for (const e of events) {
    const k = cleImage(e.image), lu = k && /^https?:/.test(e.image) ? lecture(e) : null; if (!lu) continue;
    const x = lus.get(k) || { image: e.image, lieu: e, dates: new Set(), artistes: new Set() };
    for (const d of lu.dates || []) x.dates.add(d); for (const a of lu.artistes || []) x.artistes.add(a);
    lus.set(k, x);
  }
  // Programme relu à la main : il remplace la lecture automatique (tronquée) de la même image.
  for (const e of events) {
    const k = cleImage(e.image), r = k && /^https?:/.test(e.image) ? relus[k] : null; if (!r?.programme) continue;
    const x = lus.get(k) || { image: e.image, lieu: e, dates: new Set(), artistes: new Set() };
    x.programme = r.programme; lus.set(k, x);
  }
  const luDe = (k) => { const x = lus.get(k); return x ? (x.programme ? { programme: x.programme } : { dates: [...x.dates], artistes: [...x.artistes] }) : null; };
  return events.map((e) => {
    const k = cleImage(e.image), image = k && /^https?:/.test(e.image);
    const raison = !image ? '' : (nuits.get(k)?.size || 0) >= 2 ? 'même image que d\'autres soirées à d\'autres dates' : posts.has(k) && legendeProgramme(posts.get(k)) ? 'post de programme du lieu' : '';
    if (image && !raison) return e;
    // Le programme lui-même nomme la soirée à sa date : il l'illustre.
    if (raison && programmeNommeLaSoiree(e, luDe(k))) return { ...e, affiche_programme: true };
    // Sinon, un autre programme du même lieu qui la nomme à sa date (affiche de la semaine).
    const autre = [...lus.entries()].find(([k2, x]) => k2 !== k && memeLieu(x.lieu, e) && programmeNommeLaSoiree(e, luDe(k2)));
    if (autre) return { ...e, image: autre[1].image, affiche_programme: true, ...(raison ? { _affiche_remplacee: e.image } : {}) };
    return raison ? { ...e, image: '', affiche_non_specifique: e.image, _affiche_retiree: raison } : e;
  });
}

// Panel tour 18 (jeunes, concurrents : la vignette de « DJ RÉVOLTEK – Before Party » est la couverture d'un reel de L'Antre,
// « /DÉCEMBRE » avec un bouton lecture, en tête de /soirees-techno/) : une couverture de reel (image Instagram d'une soirée
// dont le lien est un reel) n'est l'affiche de la soirée que si sa lecture (cache, sans IA) en donne le nom dans le titre
// (« LA TOCARDISE »). Sinon (titre de série « /DÉCEMBRE », pas de lecture) : pas d'affiche ; un programme reconnu reste un programme.
const REEL = /instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:reels?|tv)\/[A-Za-z0-9_-]+/i;
const MOTS_TITRE_VIDES = /^(?:soiree|party|night|before|after|techno|house|edition|special|presente|presents|club|live|nouvel|reveillon|decembre|janvier|novembre|programme|prog|week|semaine)$/;
export function couvertureDeReel(e, { lecture = (x) => lectureAffiche(x) } = {}) {
  if (!e?.image || e.manuel || e.affiche_programme === true || !/cdninstagram|fbcdn/i.test(e.image)) return e;
  if (![e.url, e.lien_verifie].some((u) => REEL.test(String(u || '')))) return e;
  const titre = normNom(lecture(e)?.titre || '');
  const mots = sansAccent(`${e.name || ''} ${(e.artistes || []).map((a) => (typeof a === 'string' ? a : a?.nom || '')).join(' ')}`).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !MOTS_TITRE_VIDES.test(w));
  if (mots.some((w) => titre.includes(` ${w} `))) return e;
  return { ...e, image: '', affiche_non_specifique: e.image, _affiche_retiree: 'couverture de reel (vidéo), pas une affiche de la soirée' };
}
export const couverturesDeReel = (events, opts) => events.map((e) => couvertureDeReel(e, opts));
// Panel tour 19 (La Sauvagerie de Noël : image de partage de son reel, triangle de lecture au centre) : l'image de partage d'un
// lien de reel est la couverture de la vidéo, jamais l'affiche ; src/site.mjs ne la prend pas (affiche ou billet sans visuel).
export const imagePartageInterdite = (e = {}) => REEL.test(String(e.url || '')) || (!!e.affiche_non_specifique && /instagram\.com/i.test(String(e.url || '')));

// Billetterie citée par le texte (tour 5, L'Antre : « à prendre sur Shotgun ou sur place », bouton vers Instagram) : le bouton
// mène à la page Shotgun de la soirée si une offre la donne, sinon à la page Shotgun du lieu déjà relevée dans les données
// (offres et liens des autres soirées du même lieu). Jamais une adresse fabriquée.
const SHOTGUN_SOIREE = /^https?:\/\/(?:www\.)?shotgun\.live\/(?:[a-z]{2}\/)?events?\/[a-z0-9-]+\/?$/i;
const SHOTGUN_LIEU = /^https?:\/\/(?:www\.)?shotgun\.(?:fr\/[a-z0-9-]+|live\/(?:[a-z]{2}\/)?venues\/[a-z0-9-]+)\/?$/i;
// Contrôle terrain du 09/12/2026 (L'Antre : page du lieu sur l'ancien domaine shotgun.fr, injoignable) : la page Shotgun du lieu
// sur shotgun.live passe devant, qu'elle vienne des données ou du lien en bio du compte confirmé du lieu (comptes-verifies.json).
const FICHIER_COMPTES = fileURLToPath(new URL('../contenus/comptes-verifies.json', import.meta.url));
let SITES_COMPTES;
const sitesComptes = () => (SITES_COMPTES ??= (() => { try { return Object.fromEntries(Object.entries(JSON.parse(readFileSync(FICHIER_COMPTES, 'utf8'))).filter(([, v]) => v?.ok && SHOTGUN_LIEU.test(v.site || '')).map(([k, v]) => [k, v.site])); } catch { return {}; } })());
const prefereShotgunLive = (l) => [...l].sort((a, b) => (/shotgun\.live/i.test(b[1]) ? 1 : 0) - (/shotgun\.live/i.test(a[1]) ? 1 : 0));
export function billetterieCitee(events, toutes = events, { comptes = sitesComptes() } = {}) {
  const pagesLieu = [];
  for (const e of toutes) for (const u of [e.url, ...(e.offres || []).map((o) => o.url)]) if (SHOTGUN_LIEU.test(u || '') && lieuCle(e)) pagesLieu.push([lieuCle(e), u]);
  for (const e of toutes) for (const c of e.instagram || []) if (comptes[c] && lieuCle(e)) pagesLieu.push([lieuCle(e), comptes[c]]);
  const brutes = new Map();
  for (const e of toutes) if (e?.name && e.start) brutes.set(`${e.name}|${e.start}`, [...(brutes.get(`${e.name}|${e.start}`) || []), ...(e.offres || [])]);
  return events.map((e) => {
    // Le texte d'origine compte (« Tickets 10 € avec un shot offert, à prendre sur Shotgun » est retiré pour le shot offert).
    // Panel tour 21 (3 afters de L'Antre, DJ K-NET et Dïdjøk, en « Infos » Instagram seul alors que leur propre offre donne la page
    // Shotgun du lieu, shotgun.fr/lantre, déjà utilisée pour Mansory Muzik) : une offre Shotgun de la soirée elle-même compte
    // comme une billetterie citée (page publique de billetterie, lue telle quelle, sans rien contourner).
    // Les offres d'origine comptent (le filtre des liens retire la page du lieu des offres affichées avant cette étape).
    const offresOrig = [...(e.offres || []), ...(brutes.get(`${e.name}|${e.start}`) || [])].map((o) => o?.url || '');
    const offreShotgun = offresOrig.some((u) => SHOTGUN_SOIREE.test(u) || SHOTGUN_LIEU.test(u));
    if (!(e._cite_shotgun || offreShotgun || /shotgun/i.test(`${e.description || ''} ${e.accroche || ''}`)) || (e.url && !/instagram\.com\//i.test(e.url))) return e;
    const soiree = offresOrig.find((u) => SHOTGUN_SOIREE.test(u || ''));
    const k = lieuCle(e);
    const lieu = !soiree && k ? (prefereShotgunLive(pagesLieu.filter(([l]) => l === k || l.startsWith(k) || k.startsWith(l)))[0]?.[1] || offresOrig.find((u) => SHOTGUN_LIEU.test(u))) : '';
    const u = soiree || lieu;
    return u ? { ...e, url: u, ...(lieu ? { billetterie_du_lieu: true } : {}), _lien_shotgun: e.url || '' } : e;
  });
}

/** Retire du texte et de l'accroche les phrases qui contredisent la fiche ; un texte réduit à presque rien est retiré. */
export function texteFicheVerifie(e) {
  const ctx = contexteFiche(e), raisons = [];
  const verifier = (s) => {
    if (!s) return s;
    const garde = phrasesDe(s).filter((p) => { const r = phraseContredit(p, e, ctx); if (r) raisons.push(r); return !r; }).join(' ');
    return garde.length >= 40 ? garde : '';
  };
  // Texte d'une billetterie (celui de l'organisateur) : seul celui écrit par la recherche web (source « web ») est contrôlé ici ;
  // l'accroche, toujours rédigée par la recherche, l'est toujours.
  const description = !e.source || e.source === 'web' ? verifier(e.description) : e.description, accroche = verifier(e.accroche);
  if (!raisons.length) return e;
  return { ...e, ...(e.description != null ? { description } : {}), ...(e.accroche != null ? { accroche } : {}), _texte_contredit: raisons };
}
const MOIS_N = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
/** 8. Le titre annonce une date (« 26 novembre », « 26/11 ») qui n'est pas la nuit de la soirée (après corrigerNuit) : soirée écartée. */
export function titreDateIncoherente(e) {
  const t = Date.parse(e.start); if (!t) return false;
  const [a, m, j] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t - 5 * 3600e3)).split('-').map(Number);
  const n = sansAccent(e.name);
  for (const x of n.matchAll(/\b([0-3]?\d)(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/g)) if (+x[1] !== j || MOIS_N[x[2]] !== m) return true;
  for (const x of n.matchAll(/\b([0-3]?\d)\/([01]?\d)(?:\/(?:20)?\d\d)?\b/g)) if (+x[2] >= 1 && +x[2] <= 12 && (+x[1] !== j || +x[2] !== m)) return true;
  void a; return false;
}

/** Commence entre 6 h et 17 h (heure de Paris) : événement de journée. */
export function estDeJour(e) { const t = Date.parse(e.start); if (!t) return false; const h = +partsParis(t).hour; return h >= 6 && h < 17; }

// Contrôle terrain du 09/12/2026 (« Nouvel An ininterrompu » à L'Antre affiché 18h00 : 17:00Z, l'heure bouche-trou d'une date
// sans heure, alors que le texte dit « de 21 h jusqu'au lever du jour ») : une heure de 18h00 venue de la recherche web, contredite
// par l'heure de début écrite dans le texte, n'est pas affichée (« heure non précisée ») ; l'heure du texte n'est pas reprise
// (texte rédigé par la recherche, jamais une source) ni aucune autre heure devinée.
const DEBUT_ECRIT = /(?:\bde|\bd[èe]s|[àa] partir de|d[ée]marre(?:ra)? [àa]|commence(?:ra)? [àa]|d[ée]but(?:e|era)? [àa]|portes? (?:ouvertes? )?[àa]|ouvre(?:ra)? (?:ses portes )?[àa])\s+(\d{1,2})\s?h/gi;
export function heureDouteuse(e) {
  if (e.source !== 'web' || e.heure_inconnue === true || e.manuel || !Date.parse(e.start)) return e;
  const p = partsParis(Date.parse(e.start)); if (+p.hour !== 18 || new Date(e.start).getUTCMinutes() !== 0) return e;
  const debuts = [...String(e.description || '').matchAll(DEBUT_ECRIT)].map((m) => +m[1]).filter((h) => h >= 0 && h <= 24);
  if (!debuts.length || debuts.includes(18)) return e;
  const { end, ...reste } = e; void end;
  // Panel tour 30 (lot données : « Nouvel An ininterrompu », texte « de 21 h jusqu'au lever du jour », en-tête sans heure) : quand le
  // texte de la source n'écrit qu'UNE heure de début, du soir ou de la nuit (19 h à 2 h), c'est l'heure de la fiche (le même soir) ;
  // plusieurs heures différentes ou une heure de journée : toujours « heure non précisée », rien n'est deviné.
  const uniques = [...new Set(debuts.map((h) => h % 24))];
  if (uniques.length === 1 && (uniques[0] >= 19 || uniques[0] <= 2)) {
    const decalage = (uniques[0] - 18 + 24) % 24;
    return { ...reste, start: new Date(Date.parse(e.start) + decalage * 3600e3).toISOString(), _heure_du_texte: { source: '18:00', texte: uniques[0] } };
  }
  return { ...reste, heure_inconnue: true, _heure_douteuse: { source: '18:00', texte: debuts } };
}

/** Les règles, dans l'ordre. */
/** Billet vendu pour un groupe (« 10 People Group », « groupe de 6 », « table pour 8 ») : le prix de la source n'est pas
 * le prix d'une entrée (02/12/2026, contrôle terrain : Karao-Quiz annoncé « dès 154,69 € », prix d'un groupe de 10).
 * Le prix par personne n'est jamais calculé ni deviné : il est retiré (le site renvoie vers la billetterie) et la taille du
 * groupe est gardée à part. */
export function prixDeGroupe(e) {
  const t = `${e.name || ''} ${e.description || ''}`;
  const m = t.match(/\b(\d{1,2})\s*(?:people|persons|personnes|pers\.?)\s*(?:group|groupe)\b/i) || t.match(/\b(?:groupe|group|table)\s*(?:de|of|pour|for)\s*(\d{1,2})\b/i);
  // Contrôle terrain du 09/12/2026 (Jimmy'z « dès 150 € » : « booking fee de 150 € », prix d'une réservation de table) : un prix
  // écrit comme frais de réservation, de table ou minimum de consommation n'est pas le prix d'une entrée : retiré.
  // Contrôle terrain du 24/12/2026 (F-05, Bal Féérique de Noël : « Accès réservé aux détenteurs d'un pass ou d'une réservation de
  // table : pass à 30 € ») : un montant écrit comme prix d'un pass, d'une entrée ou d'un billet n'est pas celui d'une table.
  const ph = phrasesDe(`${e.description || ''} ${e.accroche || ''}`), entree = (p, x) => new RegExp(`(?:pass|entr[ée]e|billets?|places?)\\s*(?:[àa]|:|de|du)?\\s*${String(x).replace('.', '[.,]')}\\s*(?:€|euros?)`, 'i').test(p);
  // F-04 (Xmas After Christmas : seul billet Bizouk « Repas 20,00 € », texte « formule repas … dès 20,99 euros ») : le prix d'un
  // repas n'est jamais le prix d'entrée. Le prix part si le texte ne le donne que pour un repas et ne cite aucune entrée payante.
  // « Au menu ce soir : techno… » est un programme, pas un repas ; « la place » est une entrée.
  const repas = ph.filter((p) => /\brepas\b|d[iî]ners?\b|\bmenus?\b|restauration|couscous|\bbuffet\b/i.test(p.replace(/\bau menu\b/gi, '')) && !/soir[ée]e|entr[ée]e|acc[eè]s|compris|inclus|\bplaces?\b|\+/i.test(p)).flatMap(prixDuTexte);
  if (e.price > 0 && repas.some((x) => Math.abs(x - e.price) < 1.5) && !ph.some((p) => prixDuTexte(p).some((x) => entree(p, x)))) return { ...e, price: null, offres: (e.offres || []).map((o) => (repas.some((x) => Math.abs(x - o?.prix) < 1.5) ? { ...o, prix: null } : o)), _prix_repas: e.price };
  if (e.price > 0 && ph.some((p) => /booking fee|frais de r[ée]servation|r[ée]servation (?:de|d['’]une) table|minimum (?:spend|de consommation)|\btables? (?:vip|bouteilles?)\b/i.test(p) && prixDuTexte(p).includes(e.price) && !entree(p, e.price))) return { ...e, price: null, offres: (e.offres || []).map((o) => (o?.prix === e.price ? { ...o, prix: null } : o)), _prix_table: e.price };
  if (!m || !(+m[1] >= 2) || !(e.price > 0)) return e;
  return { ...e, price: null, prix_groupe: { personnes: +m[1], prix: e.price } };
}

// --- Heure de fin et âge écrits dans le texte (08/12/2026, panel tour 7, P1) --------------------------------------------------
// 20 fiches sur 81 affichaient « Non précisé par l'organisateur : heure de fin » alors que leur texte la donne (Kosma « jusqu'à
// 11 h du matin », Char Bell « de 21h à 02h ») ; une fiche disait « âge minimum non précisé » et « interdite aux mineurs ».
// Seulement quand le texte l'écrit sans ambiguïté : une seule heure de fin trouvée (sinon rien), jamais une heure d'entrée
// (« gratuit jusqu'à minuit »), ni l'horaire d'ouverture du lieu (« l'établissement est ouvert jusqu'à 5 h »), ni « le petit
// matin » ; « de X à Y » seulement si X est l'heure de début de la fiche. La fin va dans `end` (le site et le JSON-LD endDate).
const HEURE = '(minuit|midi|\\d{1,2}\\s*(?:h|:)\\s*(?:\\d{2})?)(?!\\s*(?:€|euros?|ans\\b|%|personnes))';
const minutesDe = (x) => { const s = String(x).trim(); if (s === 'minuit') return 0; if (s === 'midi') return 720; const m = s.match(/^(\d{1,2})\s*(?:h|:)\s*(\d{2})?$/); if (!m || +m[1] > 24 || +(m[2] || 0) > 59) return null; return (+m[1] % 24) * 60 + +(m[2] || 0); };
const PAS_LA_FIN = /gratuit|entree|tarif|prevente|happy|offert|reduc|€|prix|ouvert|etablissement|cuisine|restaurant|vestiaire|billet|reservation|inscription|navette|parking|consigne|early/;
// Les mots juste avant, dans la même phrase seulement (« … billet d'entrée. Soirée interdite aux mineurs, de 20h à 2h »).
const memePhrase = (txt, i, n) => txt.slice(Math.max(0, i - n), i).split(/[.!?;|]/).pop();
export function finDuTexte(e) {
  if (e.heure_inconnue === true || !Date.parse(e.start)) return null;
  const txt = sansAccent(`${e.description || ''} ${e.accroche || ''}`).replace(/[  ]/g, ' ').replace(/[‑–]/g, '-').replace(/’/g, "'");
  const debut = minutesParis(Date.parse(e.start)), fins = new Set();
  // « de 21h à 02h », « de 22h00 jusqu'à 07h00 », « de minuit à 5h », « 6h-11h »
  for (const m of txt.matchAll(new RegExp(`(?:\\bde\\s+|\\b)${HEURE}\\s*(?:a|-|jusqu'(?:a|au))\\s*${HEURE}`, 'g'))) {
    const a = minutesDe(m[1]), b = minutesDe(m[2]); if (a == null || b == null) continue;
    if (Math.min(Math.abs(a - debut), 1440 - Math.abs(a - debut)) > 60) continue; // pas la plage de la soirée (after d'une autre nuit, apéro…)
    if (PAS_LA_FIN.test(memePhrase(txt, m.index, 40))) continue;
    fins.add(b);
  }
  // « jusqu'à 5 h (du matin) », « se termine à minuit », « fin à 3h », « dure jusqu'à 2 h 30 »
  for (const m of txt.matchAll(new RegExp(`(?:jusqu'(?:a|au)|se termine (?:a|vers)?|termine a|fin (?:prevue )?a)\\s*${HEURE}(?:\\s*(\\d{2})\\b)?`, 'g'))) {
    if (/vers\s*$/.test(m[0].slice(0, m[0].search(/\d|minuit|midi/)))) continue; // « vers 2 h » : approximatif
    const avant = memePhrase(txt, m.index, 45);
    if (PAS_LA_FIN.test(avant) || /\bde\s+\S+\s*$/.test(avant)) continue; // « de X jusqu'à Y » : vu plus haut
    let b = minutesDe(m[1]); if (b == null) continue;
    if (m[2] && !/\d{2}\s*$/.test(m[1])) b += +m[2]; // « 2 h 30 »
    fins.add(b);
  }
  if (fins.size !== 1) return null; // aucune heure, ou plusieurs (programme sur plusieurs jours) : rien
  const fin = [...fins][0], duree = (fin - debut + 1440) % 1440;
  if (!duree || duree > 14 * 60) return null;
  return new Date(Date.parse(e.start) - (Date.parse(e.start) % 60000) + duree * 60000).toISOString();
}
const MINEURS = /interdit\w* aux mineurs|reserve\w* aux (?:majeurs|plus de 18)|(?:^|[\s,(])(?:18 ?\+|\+ ?18)(?:\s*ans)?(?=[\s,.)]|$)|18 ans (?:et plus|minimum|revolus|requis)|(?:age|ages?) minimum (?:requis )?(?:de |: ?)?18 ans|a partir de 18 ans|des 18 ans|majeurs uniquement/;
/** Âge minimum écrit dans le texte de la soirée (« interdite aux mineurs », « 18+ ») ; '' sinon. */
export function ageDuTexte(e) {
  const t = sansAccent(`${e.name || ''} ${e.description || ''} ${e.accroche || ''}`).replace(/[  ]/g, ' ');
  const m = t.match(/interdit\w* aux moins de (\d{2}) ans/);
  if (m && +m[1] >= 16 && +m[1] <= 25) return +m[1];
  return MINEURS.test(t) ? 18 : null;
}
// 09/12/2026 (panel tour 8) : l'âge était la chaîne « 18 ans », que le site (`ageMinSoiree` : nombre entier 16 à 25) ignorait ;
// Mansory Muzik (« 18+ ») et la Compil 90s-2000s (« interdite aux mineurs ») restaient « âge minimum non précisé ». Toujours un nombre.
/** Âge déjà donné par la source (18, « 18 », « 18 ans », « 18+ ») ramené au nombre que lit le site ; null si illisible. */
export function ageEnNombre(v) {
  const m = String(v ?? '').match(/^\s*\+?\s*(\d{2})\s*(?:\+|ans?)?\s*$/i);
  return m && +m[1] >= 16 && +m[1] <= 25 ? +m[1] : null;
}
export function finEtAgeDuTexte(e) {
  let x = e;
  if (!(e.end && Date.parse(e.end) > Date.parse(e.start))) { const f = finDuTexte(e); if (f) x = { ...x, end: f, _fin_du_texte: true }; }
  const donne = ageEnNombre(e.age_min);
  if (donne != null) { if (donne !== e.age_min) x = { ...x, age_min: donne }; }
  else { const a = ageDuTexte(e); if (a) x = { ...x, age_min: a }; }
  return x;
}

// --- Accroches et phrases en anglais sur les fiches françaises (08/12/2026, panel tour 7) ------------------------------------
// « No-stop DJ night techno/house, 24h à L'Antre », « Experience the best of Nice nightlife… » (Riviera Bar Crawl), « A Christmas
// night in person for students and beginners » (The Glow) : la phrase anglaise est retirée, jamais traduite ni réécrite ici (la
// fiche garde ses autres phrases, ou n'a pas d'accroche).
const MOTS_EN = new Set(['the', 'and', 'with', 'of', 'for', 'your', 'you', 'our', 'we', 'best', 'enjoy', 'meet', 'people', 'experience', 'presents', 'night', 'no', 'stop', 'in', 'at', 'to', 'a', 'an', 'is', 'are', 'will', 'join', 'get', 'come', 'create', 'memories', 'now', 'this', 'that', 'from', 'by', 'all', 'worldwide', 'exclusive', 'deals', 'person', 'students', 'beginners', 'beginner', 'tickets', 'free', 'drinks', 'until', 'doors', 'open', 'only', 'more', 'new', 'year', 'eve', 'its', "it's", 'be', 'have', 'has', 'dance', 'music', 'live', 'friends']);
const MOTS_FR = new Set(['le', 'la', 'les', 'des', 'du', 'de', 'd', 'l', 'a', 'au', 'aux', 'et', 'pour', 'avec', 'une', 'un', 'en', 'sur', 'dans', 'soiree', 'nuit', 'est', 'son', 'sa', 'ses', 'te', 'ton', 'ta', 'tes', 'qui', 'que', 'par', 'chez', 'jusqu', 'dès', 'des', 'nouvel', 'an', 'fete', 'sous', 'entre', 'puis', 'plus', 'ou', 'ce', 'cette', 'il', 'elle', 'on', 'nous', 'vous']);
export function phraseAnglaise(p) {
  const brut = String(p || ''), mots = sansAccent(brut).replace(/[‐-―]/g, '-').split(/[^a-z']+/).filter(Boolean);
  // « à » (accentué) est français, « a » sans accent est l'article anglais.
  const accA = (brut.match(/(?:^|\s)[àÀ](?=\s)/g) || []).length;
  const fr = mots.filter((w) => MOTS_FR.has(w) && w !== 'a').length + accA;
  const en = mots.filter((w) => MOTS_EN.has(w)).length - accA;
  return en >= 2 && en > fr && en >= Math.ceil(mots.length / 4);
}
// Panel tour 11 (09/12/2026) : formules d'agrégateur recopiées telles quelles (« Book early & save! », « Epic NYE 2027 in Nice! »,
// « VIP entry to 3 bars & 1 club ») : retirées des textes, même courtes ou mêlées à du français.
export const FORMULE_AGREGATEUR = /\bbook (?:early|now|your)\b|\b(?:and|&) save\b|\bdon'?t miss\b|\bselling fast\b|\b(?:grab|get|secure) your (?:tickets?|spot|place)\b|\blimited (?:spots|tickets|places)\b|\bepic (?:nye|night|party)\b|\bvip entry to\b|\bguaranteed\b|\bfree shots?\b|\bdrinks? deals?\b|\binternational crowd\b/i;
export function sansAnglais(e) {
  const garder = (s) => (s == null ? s : phrasesDe(s).filter((p) => !phraseAnglaise(p) && !FORMULE_AGREGATEUR.test(p)).join(' '));
  const d = garder(e.description), a = garder(e.accroche);
  if (d === e.description && a === e.accroche) return e;
  const x = { ...e, _anglais_retire: true };
  if (e.description != null) x.description = d;
  if (e.accroche != null) x.accroche = a;
  return x;
}

// 09/12/2026 (panel tour 10 : « RACLETTE PARTY. », « Soirée ROCK. », « KIZ. GUEST ») : dans un titre, l'emoji est retiré sans
// devenir un point (dans un texte, il sépare deux phrases).
// 09/12/2026 (panel tour 10 : streetAddress « Frejus » dans les données structurées) : une « adresse » qui ne contient que la
// ville, le code postal ou le pays n'est pas une adresse ; elle est retirée (la ville reste dans son champ).
export function adresseUtile(a, ville = '') {
  const x = String(a ?? '').trim(); if (!x) return a ?? '';
  const v = sansAccent(ville).replace(/[^a-z0-9]+/g, ' ').trim();
  let r = ` ${sansAccent(x).replace(/[^a-z0-9]+/g, ' ')} `.replace(/\b\d{5}\b|\bfrance\b|\bmonaco\b|\bcity\b|\bcedex\b/g, ' ');
  if (v) r = r.split(` ${v} `).join(' ');
  return r.trim() ? x : '';
}
export const titreSansEmoji = (t) => String(t ?? '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍]+/gu, ' ').replace(/\s{2,}/g, ' ').trim();
// Contrôle terrain du 09/12/2026 : montants écrits avec « € » dans le texte d'origine (« L'entrée coûte 10 € avec une conso »,
// « 25‑35 € »), relevés avant que le nettoyage retire la phrase (alcool, contradiction) : ils servent de preuve du prix.
const ESP = '[\\s\\u00a0\\u202f]*';
export const prixCitesDuTexte = (t) => {
  const r = [], re = new RegExp(`(?:^|[^0-9,.])(\\d{1,4}(?:[.,]\\d{1,2})?)(?:${ESP}[-‐‑–]${ESP}(\\d{1,4}(?:[.,]\\d{1,2})?))?${ESP}(?:€|eur)`, 'gi');
  for (const m of String(t || '').matchAll(re)) for (const v of [m[1], m[2]]) if (v) r.push(Number(v.replace(',', '.')));
  return [...new Set(r)];
};
const avecPrixCites = (e) => { const p = prixCitesDuTexte(`${e.description || ''}\n${e.accroche || ''}\n${e.texte_complet || ''}`); return p.length ? { ...e, _prix_cites: [...new Set([...(e._prix_cites || []), ...p])] } : e; };

export function nettoyerSoirees(events, { log = () => {} } = {}) {
  let n = 0;
  const corriges = corrigerVilles(events.map(avecPrixCites).map((e) => ({ ...e, ...(/shotgun/i.test(`${e.description || ''} ${e.accroche || ''}`) ? { _cite_shotgun: true } : {}), name: sansSuperlatif(nettoyerTexte(titreSansEmoji(e.name))), description: sansSuperlatif(nettoyerTexte(e.description)), venue: nettoyerTexte(e.venue), ...(typeof e.address === 'string' ? { address: adresseUtile(e.address, e.city) } : {}), ...(e.accroche != null ? { accroche: sansSuperlatif(nettoyerTexte(e.accroche)) } : {}) })))
    .map((e) => { const x = corrigerRecurrence(corrigerNuit(corrigerFuseau(e))); if (x !== e || e._ville_corrigee) n++; return x; });
  // 24/11/2026 (directeur : « il peut y avoir des événements en journée, ils peuvent intéresser les gens aussi, mais on doit très
  // bien différencier la nuit de la journée ») : les événements de journée restent, marqués « journee » ; le site les signale
  // (pastille « En journée », menu « Moment ») et ne les met jamais sous « Ce soir ». Seul le « week-end » placé en semaine est retiré.
  // Nom tronqué ou censuré par la source (« The Boiler R*** ») : jamais deviné, la soirée est écartée.
  const exclu = (e) => weekEndIncoherent(e) || !pourJeunes(e) || titreDateIncoherente(e) || estCorrigee(e) || /\*{2,}/.test(e.name);
  const faux = corriges.filter(exclu);
  for (const e of faux.filter((e) => titreDateIncoherente(e) || estCorrigee(e))) log(`  Contrôle : « ${e.name} » écartée (${estCorrigee(e) ? 'signalée par le contrôle des données' : 'le titre annonce une autre date'}).`);
  const fusion0 = fusionnerMemeNuit(corriges.filter((e) => !exclu(e))).map((e) => (estDeJour(e) ? { ...e, journee: true } : e)).map(prixDeGroupe).map(heureDouteuse);
  // 08/12/2026 (panel) : texte d'une autre soirée, prix ou promesse faux, urgence, styles non confirmés, liens génériques ou
  // morts, doublons sans heure et annonces répétées (src/filtre-agenda.mjs).
  const { soirees: filtrees, ecartees } = filtrerAgenda(fusion0);
  // 08/12/2026 (panel tour 4) : prix de la source contredit par le texte, puis phrases qui contredisent la fiche (jour, heure, prix).
  // Tour 5 : prix « sur place » plus bas, « gratuit » contredit ; puis affiches de programme et billetterie citée (liste entière).
  // Tour 7 : phrases en anglais retirées, heure de fin et âge lus dans le texte quand il les écrit sans ambiguïté.
  const fusion = billetterieCitee(couverturesDeReel(affichesNonSpecifiques(filtrees.map((e) => finEtAgeDuTexte(sansAnglais(texteFicheVerifie(gratuitDuTexte(gratuitContredit(prixSurPlace(prixContreditParTexte(e)))))))))), events);
  for (const e of fusion) if (e._affiche_retiree) log(`  Contrôle : affiche de « ${e.name} » mise de côté (${e._affiche_retiree}).`);
  for (const e of fusion) if (e._prix_contredit) log(`  Contrôle : prix de « ${e.name} » retiré (${e._prix_contredit.source} € contredit par le texte : ${e._prix_contredit.texte.join(', ')} €).`);
  for (const e of fusion) if (e._texte_contredit) log(`  Contrôle : phrase(s) de « ${e.name} » retirée(s) (${e._texte_contredit.join(' ; ')}).`);
  for (const x of ecartees.filter((x) => x.raison !== 'pas une soirée')) log(`  Contrôle : « ${x.name} » écartée (${x.raison}).`);
  for (const e of fusion) if (e._description_retiree) log(`  Contrôle : texte de « ${e.name} » retiré (${e._description_retiree}).`);
  log(`  Qualité des soirées : ${n} date(s) corrigée(s), ${fusion.filter((e) => e.journee).length} événement(s) de journée gardé(s), ${faux.length} retiré(s) (date impossible ou pas pour les jeunes), ${corriges.length - faux.length - fusion0.length} doublon(s) fusionné(s).`);
  // Panel tour 17 : une soirée connue seulement par un agrégateur sort ; avec une source nommée, elle reste sans le prix de l'agrégateur.
  const vivantes = sourcesVivantes(fusion);
  for (const x of vivantes.retirees) log(`  Contrôle : « ${x.name} » écartée (${x.raison}).`);
  for (const e of vivantes.soirees) if (e._prix_agregateur_retire != null) log(`  Contrôle : prix de « ${e.name} » retiré (relevé sur un agrégateur, source : ${sourceOfficielle(e)?.nom}).`);
  // Panel tour 19 : fête d'une ville sans organisateur connu, organisée par la ville d'après sa source (src/organisateur-texte.mjs).
  return vivantes.soirees.map((e) => { if (e.organisateur || e.manuel) return e; const o = organisateurPublic(e); return o ? { ...e, organisateur: o, _organisateur_public: true } : e; });
}

// Panel tour 13 (09/12/2026) : soirées gratuites « Entrée libre » d'une ville (Fréjus années 80, Électro Party, Saint-Sylvestre
// sur le port de Saint-Tropez) sans aucune source affichée. Source officielle (ville, mairie, office de tourisme, métropole) donnée
// par la collecte : { nom, url } pour la fiche (« Source : Ville de Fréjus / Estérel Côte d'Azur ») ; url vide si seul l'accueil
// du site est connu (jamais un lien inventé). null si la source n'est pas un organisme officiel.
const SOURCE_OFFICIELLE = /\bville de\b|\bmairie\b|office de tourisme|\btourisme\b|m[ée]tropole|\bd[ée]partement\b|\br[ée]gion\b|est[ée]rel c[ôo]te d.azur|\bcommune\b|\bmunicipal/i;
const PAS_SOURCE_OFFICIELLE = /^https?:\/\/(?:[a-z0-9-]+\.)*(?:ticketmaster|shotgun|fnacspectacles|seetickets|digitick|eventbrite|weezevent|billetweb|dice|xceed|allevents|infoconcert|festik|helloasso|billetreduc|tickeasy)\.[a-z.]+\//i;
export function sourceOfficielle(e = {}) {
  const nom = String(e.source_site || '').trim();
  // Panel tour 17 : soirée connue seulement par un agrégateur, dont la collecte nomme le site source comme un domaine (Showcase #5 :
  // « cannes.com ») : ce site est donné comme source, sans lien (seul son nom est connu).
  if (!nom || nom.length > 80 || !SOURCE_OFFICIELLE.test(nom)) { const d = domaineSource(e); return d && agregateurSeul(e) ? { nom: d, url: '' } : null; }
  // Panel tour 16 (RFM Party 80 : « Source : Provence-Alpes-Côte d'Azur Tourisme » menait à Ticketmaster) : le lien de la source est
  // une page de cet organisme, jamais une billetterie ni un réseau social ; d'abord le lien vérifié et les pages sources citées.
  const pages = [e.lien_verifie, ...(Array.isArray(e.sources_sites) ? e.sources_sites : []), e.url];
  const url = pages.find((u) => /^https:\/\/[^\s"<>]+\/[^\s"<>]+$/.test(u || '') && !/instagram\.com|facebook\.com/i.test(u) && !PAS_SOURCE_OFFICIELLE.test(u)) || '';
  return { nom, url };
}

// --- Panel tour 17 (lot données) : soirées dont la seule source est un agrégateur ---------------------------------------------
// Depuis le retrait des liens Allevents / Infoconcert (tour 16), 5 fiches n'avaient plus ni bouton ni source, dont 2 avec un prix
// relevé sur l'agrégateur (« XMASROC… dès 17,18 € », « Showcase #5… dès 10 € ») ET « Billets pas encore annoncés ». Règles, sans IA :
//  - lien précis (page, publication, billetterie) qui n'est pas un agrégateur : la soirée garde sa source, rien ne change ;
//  - sinon, source nommée par la collecte (organisme officiel, ou site écrit comme un domaine : « cannes.com ») : la soirée reste,
//    avec « Source : cannes.com » (sans lien inventé), mais le prix de l'agrégateur est retiré (jamais un prix sans source affichée) ;
//  - sinon (seulement un agrégateur) : la soirée sort de l'agenda.
const AGREGATEUR_SEUL = /^https?:\/\/(?:[a-z0-9-]+\.)*(?:allevents\.in|infoconcert\.com)\//i;
const SOURCE_AGREGATEUR = /^(?:allevents|infoconcert)/i;
const PAS_DOMAINE_SOURCE = /(?:^|\.)(?:instagram|facebook|tiktok|allevents|infoconcert|google|bing)\.[a-z.]+$/i;
const lienPrecis = (u) => /^https?:\/\/[^\s"<>/]+\/[^\s"<>]+$/.test(String(u || '')) && !/vertexaisearch|googleusercontent|google\.[a-z.]+\/(url|search)/i.test(u);
const liensDe = (e = {}) => [e.url, e.lien_verifie, ...(Array.isArray(e.offres) ? e.offres.map((o) => o?.url) : []), e.billetterie_organisateur?.url].filter(Boolean);
/** Site source écrit comme un domaine (« cannes.com », « www.highclub.fr »), hors réseaux sociaux et agrégateurs ; '' sinon. */
export const domaineSource = (e = {}) => { const n = String(e.source_site || '').trim().toLowerCase().replace(/^www\./, ''); return /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(n) && !PAS_DOMAINE_SOURCE.test(n) ? n : ''; };
/** La soirée n'est connue que par un agrégateur (lien Allevents / Infoconcert, ou relevé Allevents) : aucun autre lien précis. */
export const agregateurSeul = (e = {}) => !e.manuel && (SOURCE_AGREGATEUR.test(String(e.source || '')) || liensDe(e).some((u) => AGREGATEUR_SEUL.test(u)))
  && !liensDe(e).some((u) => lienPrecis(u) && !AGREGATEUR_SEUL.test(u));
/** Source à afficher pour une soirée connue seulement par un agrégateur : { nom, url: '' } (organisme officiel ou domaine), sinon null. */
export const sourceSansAgregateur = (e = {}) => (agregateurSeul(e) ? sourceOfficielle(e) : null);
/** Soirées de l'agenda : celles qui n'ont qu'un agrégateur pour source sortent ; celles qui gardent une source nommée perdent le prix
 *  de l'agrégateur. Rend { soirees, retirees: [{ name, raison }] }. */
export function sourcesVivantes(events = []) {
  const soirees = [], retirees = [];
  for (const e of events) {
    if (!agregateurSeul(e)) { soirees.push(e); continue; }
    if (!sourceSansAgregateur(e)) { retirees.push({ name: e.name, raison: 'seule source : un agrégateur' }); continue; }
    soirees.push({ ...e, price: null, prix: null, offres: (e.offres || []).map((o) => ({ ...o, prix: null })), _prix_agregateur_retire: e.price ?? null });
  }
  return { soirees, retirees };
}

// Panel tour 19 (/after/ ouvrait sur « Nouvel An : Je Dis Techno + After » à 23 h) : un after commence après 2 h (et avant 11 h),
// ou s'annonce comme un after (« After NYE », « Afterparty ») ; une soirée « + After », « & After », « avec after » ou un
// afterwork n'en est pas un.
export function estAfterSoiree(nom, debut) {
  const t = Date.parse(debut || '');
  const h = Number.isNaN(t) ? -1 : +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(new Date(t));
  if (h >= 2 && h < 11) return true;
  const n = String(nom || '');
  if (/after\s*-?\s*works?\b/i.test(n) || /(?:\+|&|\bet\b|\bavec\b|\band\b|\bpuis\b)\s*(?:l['’]\s*|un\s+|the\s+)?after\b/i.test(n)) return false;
  return /\bafter\b|afterparty|after-party/i.test(n);
}

// Lot vérité (contrôle terrain du 09/12/2026 : « Ben Carter » au Dix-Huit le 12 et, recopié par la recherche web, le 17) : même tête
// d'affiche, même lieu, deux nuits à moins de 7 jours d'écart, sans série déclarée (« autres dates ») : une des deux dates est
// probablement fausse. Relevé par outils/controle-donnees.mjs ; la date démentie va dans contenus/soirees-retirees.json.
const teteAffiche = (s) => sansAccent(String((s.artistes || [])[0] || s.nom || s.name || '').split(/\s+(?:@|\||[-–—]|x|feat\.?|ft\.?)\s+|\s*\(/i)[0]).replace(/\b(?:live|dj|set|concert|en|showcase)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const lieuDe = (s) => sansAccent(s.lieu || s.venue || '').replace(/\b(?:le|la|les|l|club|bar)\b/g, ' ').replace(/[^a-z0-9]+/g, '').slice(0, 12);
export function memeAffichePresDeDates(soirees = []) {
  const out = [];
  for (let i = 0; i < soirees.length; i++) for (let j = i + 1; j < soirees.length; j++) {
    const a = soirees[i], b = soirees[j], ta = teteAffiche(a), tb = teteAffiche(b);
    if (!ta || ta.length < 4 || ta !== tb || !lieuDe(a) || lieuDe(a) !== lieuDe(b)) continue;
    const ja = String(a.jour || a.debut || a.start || '').slice(0, 10), jb = String(b.jour || b.debut || b.start || '').slice(0, 10);
    const ecart = Math.abs(Date.parse(ja) - Date.parse(jb)) / 864e5;
    if (!(ecart >= 1 && ecart < 7)) continue;
    const serie = [...(a.autres_dates || a.autresDates || []), ...(b.autres_dates || b.autresDates || [])].some((d) => [ja, jb].includes(String(d).slice(0, 10)));
    if (!serie) out.push([a, b]);
  }
  return out;
}

// Panel tour 31 (concurrents : Jimmy'z « avec un booking fee de 150 € » dans le texte, « Prix non communiqué » en tête) : un montant
// qui n'est pas le prix d'entrée (frais de réservation de table, minimum de consommation) n'est jamais écrit dans la présentation :
// la proposition part (la phrase reste), ou la phrase entière si elle n'est que ce montant. Le prix « dès X € » ne vient jamais de là.
const FRAIS_ANNEXES = String.raw`(?:booking\s+fees?|frais\s+de\s+(?:r[ée]servation|dossier)|minimum\s+de\s+consommation|minimum\s+spend|r[ée]servation\s+de\s+table|table\s+(?:minimum|vip))`;
const RE_CLAUSE_FRAIS = new RegExp(String.raw`\s*,?\s*(?:avec|et|plus)\s+(?:un|une|des|le|la|les)?\s*${FRAIS_ANNEXES}\s+(?:de|d['’]|à|:)?\s*\d[\d\s.,]*\s?(?:€|euros?)`, 'gi');
const RE_FRAIS = new RegExp(`${FRAIS_ANNEXES}[^.!?]*\\d[^.!?]*(?:€|euros?)|\\d[^.!?]*(?:€|euros?)[^.!?]*${FRAIS_ANNEXES}`, 'i');
export const sansFraisAnnexes = (texte = '') => String(texte || '').replace(RE_CLAUSE_FRAIS, '').split(/(?<=[.!?])\s+/).filter((p) => !RE_FRAIS.test(p)).join(' ').trim();

// Concerts et spectacles en salle (17/12/2026, décision du comité, question « concerts-assis-agenda » : « les garder avec
// l'étiquette Concert au lieu de Soirée » ; conditions : pas dans les posts qui promettent une nuit en club). Reconnus par le
// nom ou la description (concert, récital, slam, sur scène…) ou par une salle de spectacle, jamais quand le nom ou les styles
// parlent de club (DJ, techno, house, after, styles de danse).
const CONCERT_MOTS = /\ben concert\b|\bconcerts?\b|r[ée]cital|chanson fran[çc]aise|\bslam\b|piano[- ]voix|sur (?:la )?sc[èe]ne|seule? en sc[èe]ne|\bspectacle\b|\bchanteu(?:r|se)\b|\bjam session\b|\btribute\b/i;
const SALLE_SPECTACLE = /\bth[ée][âa]tre\b|\ble carr[ée](?![a-zé])|auditorium|salle de spectacle|centre culturel|espace culturel|\bconservatoire\b|\bchapiteau\b/i;
const NUIT_CLUB = /\bdj\b|dj.?set|\bclub(?:bing)?\b|\btechno\b|\btekno\b|\bhouse\b|\bafter\b|\bparty\b|\brave\b|dancefloor|\bdisco\b|hard ?(?:style|techno)|soir[ée]e dansante|\bafro|\bshatta\b|\bbouyon\b|dancehall|reggaeton|\bkompa\b|amapiano|\bzouk\b|\bbachata\b|\bsalsa\b|\bdrum ?(?:&|and|n) ?bass\b|\btrance\b/i;
export const estConcertAssis = (e = {}) => {
  const nom = e.name || e.nom || '', lieu = e.venue || e.lieu || '', desc = String(e.description || e.desc || '');
  const styles = [...(e.tags || []), ...(e.styles || []), ...String(e.genres || '').split(' · ')].join(' ');
  if (NUIT_CLUB.test(`${nom} ${styles}`)) return false;
  return CONCERT_MOTS.test(`${nom} ${desc.slice(0, 400)}`) || SALLE_SPECTACLE.test(lieu);
};

/** Contrôle terrain du 26/12/2026 (« Soirées Nouvel An à Nîmes » sourcée par une page « fete-de-la-musique-ales », un Nouvel An
 *  à Strasbourg par « evento/queer-up ») : le dernier segment du lien de la source n'a aucun mot en commun avec le nom, le lieu ou
 *  la ville de la soirée. Alerte à relire (controle-donnees), jamais une suppression automatique. */
const MOTS_LIEN_VIDES = new Set(['event', 'events', 'evento', 'eventi', 'evenement', 'evenements', 'billet', 'billets', 'ticket', 'tickets', 'billetterie', 'concert', 'concerts', 'festival', 'festivals', 'soiree', 'soirees', 'party', 'details', 'detail', 'index', 'html', 'page', 'agenda', 'sortir', 'fiche', 'reservation', 'book', 'booking', 'shop', 'venue', 'venues', 'lieu', 'week', 'edition', 'night', 'nuit', 'live', 'club', 'with', 'avec', 'pour', 'dans', 'presente', 'presents', 'janvier', 'fevrier', 'mars', 'avril', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre', 'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'whats']);
export function sourceSansRapport({ nom = '', lieu = '', ville = '', url = '' } = {}) {
  let seg = ''; try { const u = new URL(url); if (/instagram\.com|facebook\.com|fb\.me|tiktok\.com/i.test(u.hostname)) return false; seg = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || ''); } catch { return false; }
  if (seg.split('-').length < 2) return false; // identifiant (« DhLcZV9lEak », « 252036 ») : rien à comparer
  const mot = (s) => sansAccent(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !/^\d+$/.test(w) && !MOTS_LIEN_VIDES.has(w));
  const lien = mot(seg.replace(/\.[a-z]{2,5}$/, ''));
  if (!lien.length) return false;
  const ref = sansAccent(`${nom} ${lieu} ${ville}`).replace(/[^a-z0-9]+/g, '');
  return !lien.some((w) => ref.includes(w) || ref.includes(w.slice(0, 5)));
}
