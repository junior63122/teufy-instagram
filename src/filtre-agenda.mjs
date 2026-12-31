// Filtre de l'agenda des soirées (08/12/2026, panel critique : jeunes P0, concurrents P0/P1). Appelé par
// src/qualite-soirees.mjs (nettoyerSoirees, pourJeunes) : toutes les soirées de la Côte y passent avant le site et les posts,
// et les rubriques France / Occitanie passent par pourJeunes. Aucune donnée source n'est effacée (evenements-web.json,
// agendas.json… restent tels quels) : seules les soirées montrées sont filtrées, et rien n'est jamais deviné.
//  1. Texte d'une autre soirée (fiche « L'Antre – Je-Dis-Techno » Nice 10/12 avec le texte d'une soirée du Dieze Warehouse
//     à Montpellier le 11/12) : description ou accroche dont la date, la ville ou le lieu contredit la soirée = retirée.
//     Si les deux contredisent la date (Naya « samedi 10 décembre » / « le 9 dec, vendredi » pour un mercredi), c'est la
//     date de la soirée qui est douteuse : soirée écartée. Lieu connu dans une autre ville (Technoël au « Dieze Warehouse »
//     classé à Nice) : soirée écartée.
//  2. Prix du texte qui contredit les prix connus (« démarrent à 15 euros » contre « dès 12,49 € ») et promesses jamais
//     vérifiées (« navettes gratuites », « shots inclus », « VIP garanti ») : phrase retirée.
//  3. Urgence et fausse rareté (« L'entrée est limitée, alors prends vite ta place », « 90 % des places déjà vendues ») et
//     fautes connues (« la line-up familiale », « Les entrees sont en ligne des 20 euro ») : corrigées partout.
//  4. Ce qui n'est pas une soirée (ventriloque, atelier sketch, rencontres, échecs, Holiday on Ice) : hors de l'agenda ;
//     doublons (même soirée lue à 0 h sur Instagram et à 20 h en billetterie) fusionnés ; même annonce copiée sur plusieurs
//     dates (4 fois « Soirées DJ du Village de Noël de Bandol ») : une seule carte, les autres dates dans `autres_dates`.
//  5. Styles : une étiquette techno ou shatta / dancehall que le texte de la soirée ne confirme pas est retirée (BLACKOUT
//     PARTY en techno, BRODINSKI en dancehall, étiquettes venues d'une autre soirée fusionnée).
//  6. Liens : jamais un lien de billetterie générique (page ville, page lieu, accueil), jamais une offre d'une autre soirée
//     (« mungo-s-hifi-frigo-16 » pour Brodinski), jamais un lien connu mort (contenus/liens-morts.json). Sans lien exact,
//     pas de bouton (jamais un lien faux). Aucun appel réseau ici.
// Tour 2 du panel (08/12/2026) :
//  7. Annonces regroupées seulement si même lieu ET même titre (« Riviera Bar Crawl » ×3, liens différents) ; un titre
//     générique (« Nouvel An 2027 », « Réveillon », « Soirée ») n'est jamais rapproché d'une soirée d'un autre lieu, et une
//     offre dont l'adresse nomme un autre lieu (« le-mas-d-hiver » pour le High Club) est retirée.
//  8. Liens inventés : Songkick n'est jamais une billetterie ; un identifiant fabriqué (« 32456789 ») ou un agrégateur
//     étranger dont l'adresse ne nomme pas la soirée est refusé ; une soirée qui ne tient qu'à ce lien est écartée.
//  9. Textes inventés : public « 17-30 ans » (sauf âge donné par la billetterie), « garanti(e) », champagne, shots,
//     consommation offerte : retirés des textes et des titres (« — Guaranteed VIP Club Entry & 5 Free Shots »).
// 10. Pas des soirées : tribute et hommages en salle (Coldplay Tribute, One Night of Queen), cabaret, rakugo, concert de jazz.
// 11. Sound system / dub (Mungo's Hi Fi) : jamais classé techno sauf si le titre le dit.
// 12. Artistes : un nom n'a de page artiste que s'il est réellement programmé (pasUnArtiste, utilisé par src/site.mjs et
//     outils/artistes-insta.mjs) : jamais un artiste cité dans une compil' ou un tribute, une ville, un office de tourisme,
//     une organisation ou une marque.
// Tour 3 du panel (08/12/2026) :
// 13. Artistes du titre sans IA (artistesDuTitre) : Brodinski, Cerrone, Mungo's Hi Fi… retrouvent leur page ; jamais un
//     concept, un collectif, un lieu ou une compil'.
// 14. Jeux, dîners et musique d'ambiance qui finissent tôt (sortieHorsSoiree) : hors de l'agenda.
// 15. Domaines inexistants (liens-morts.json « domaines », highclubnice.com) : jamais un lien ; doublons sans heure fusionnés
//     seulement avec le même lieu ou trois mots propres en commun.
import { zoneDeLaSource } from './zone-source.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spectacleSansStyle } from './genres.mjs';
import { comptesConfirmes, cleLieu, compteEtranger, accueilDUnAutre } from './comptes.mjs';

const sansAccent = (s) => String(s || '').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const lire = (rel, def) => { try { return JSON.parse(readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8')); } catch { return def; } };

// --- Dates --------------------------------------------------------------------------------------------------------------
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = { janvier: 1, janv: 1, jan: 1, fevrier: 2, fevr: 2, fev: 2, mars: 3, avril: 4, avr: 4, mai: 5, juin: 6, juillet: 7, juil: 7, aout: 8, septembre: 9, sept: 9, sep: 9, octobre: 10, oct: 10, novembre: 11, nov: 11, decembre: 12, dec: 12 };
const RE_MOIS = Object.keys(MOIS).sort((a, b) => b.length - a.length).join('|');
const ymdParis = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t)).split('-').map(Number);
const jourSemaine = (a, m, j) => new Date(Date.UTC(a, m - 1, j, 12)).getUTCDay();

/** Dates possibles de la soirée : jour calendaire du début (Paris) et nuit (début moins 6 h : une ouverture à 0 h 30 est la nuit d'avant). */
function joursSoiree(e) {
  const t = Date.parse(e.start); if (!t) return [];
  return [ymdParis(t), ymdParis(t - 6 * 3600e3)];
}

/** Raison pour laquelle un texte annonce une autre date que la soirée (ou '' s'il n'y a pas de contradiction). */
export function dateContredite(e, texte) {
  const jours = joursSoiree(e); if (!jours.length || !texte) return '';
  const t = ` ${sansAccent(texte).replace(/[^a-z0-9]+/g, ' ')} `;
  const annee = jours[0][0];
  const mentions = [];
  // « 11 décembre », « 9 dec », avec un jour de la semaine avant (« vendredi 11 décembre ») ou après (« le 9 dec, vendredi »).
  const re = new RegExp(`(?:\\b(${JOURS.join('|')})\\s+)?\\b([0-3]?\\d)(?:er)?\\s+(${RE_MOIS})\\b(?:\\s+(?:20\\d\\d)\\b)?(?:\\s+(${JOURS.join('|')})\\b)?`, 'g');
  for (const m of t.matchAll(re)) {
    const j = +m[2], mo = MOIS[m[3]];
    if (!(j >= 1 && j <= 31)) continue;
    mentions.push({ j, mo, js: m[1] || m[4] || '' });
  }
  // Plages et listes : « du jeudi 10 au dimanche 13 décembre », « le 11 et 12 décembre » : tous les jours compris sont bons.
  const plage = new RegExp(`\\b(?:(?:${JOURS.join('|')})\\s+)?([0-3]?\\d)(?:er)?\\s+(?:au|et|a)\\s+(?:(?:${JOURS.join('|')})\\s+)?([0-3]?\\d)(?:er)?\\s+(${RE_MOIS})\\b`, 'g');
  for (const m of t.matchAll(plage)) {
    const mo = MOIS[m[3]];
    for (let j = +m[1]; j <= +m[2] && j - +m[1] < 31; j++) if (!mentions.some((x) => x.j === j && x.mo === mo)) mentions.push({ j, mo, js: '' });
  }
  if (!mentions.length) return '';
  // Jour de la semaine faux pour la date écrite (« samedi 10 décembre » 2026 = jeudi) : le texte est faux, quel qu'il soit.
  for (const x of mentions) {
    if (!x.js) continue;
    const a = x.mo < jours[0][1] - 6 ? annee + 1 : annee; // texte de décembre qui parle de janvier
    if (JOURS[jourSemaine(a, x.mo, x.j)] !== x.js) return `« ${x.js} ${x.j} » n'existe pas (${JOURS[jourSemaine(a, x.mo, x.j)]})`;
  }
  // Aucune des dates écrites n'est la soirée : texte d'une autre date (un texte sur plusieurs dates passe si l'une est la bonne).
  const ok = mentions.some((x) => jours.some(([, m, j]) => m === x.mo && j === x.j));
  return ok ? '' : `annonce le ${mentions.map((x) => `${x.j}/${x.mo}`).join(', ')}`;
}

// --- Villes et lieux ----------------------------------------------------------------------------------------------------
// Grandes villes hors Côte d'Azur : un texte qui en parle alors que la soirée est ailleurs vient d'une autre soirée.
const VILLES_AILLEURS = ['montpellier', 'marseille', 'paris', 'lyon', 'toulouse', 'bordeaux', 'lille', 'nantes', 'rennes', 'strasbourg',
  'nimes', 'perpignan', 'beziers', 'sete', 'avignon', 'grenoble', 'aix en provence', 'geneve', 'bruxelles', 'barcelone', 'milan', 'turin', 'genes'];
const motsLieu = (s) => sansAccent(s).replace(/[^a-z0-9]+/g, ' ').trim();

/** Lieux connus hors de la Côte, avec leur ville (relevés des rubriques France et Occitanie). */
let LIEUX_AILLEURS;
export function lieuxAilleurs() {
  if (LIEUX_AILLEURS) return LIEUX_AILLEURS;
  const m = new Map();
  for (const f of ['evenements-occitanie.json', 'evenements-france.json']) for (const e of lire(f, {}).evenements || []) {
    const v = motsLieu(e.venue).split(' ').filter((w) => w.length >= 3).slice(0, 3).join(' ');
    if (v.length >= 6 && e.city) m.set(v, e.city);
  }
  return (LIEUX_AILLEURS = m);
}

/** Le texte place la soirée dans une autre ville ou un autre lieu connu ailleurs. */
export function lieuContredit(e, texte, lieux = lieuxAilleurs()) {
  if (!texte) return '';
  const t = ` ${motsLieu(texte)} `, ville = motsLieu(e.city), lieu = motsLieu(e.venue);
  // « Café de Paris », « rue de Paris » : un nom de lieu, pas la ville.
  const nommeVille = (v) => new RegExp(`(?<!(?:cafe|hotel|rue|avenue|boulevard|place|bar|salle|quai|cours|route|chemin|porte|gare) de) ${v} `).test(t);
  for (const v of VILLES_AILLEURS) if (nommeVille(v) && ville !== v && !ville.includes(v) && !(ville && t.includes(` ${ville} `))) return `parle de ${v}`;
  for (const [l, v] of lieux) if (t.includes(` ${l} `) && !lieu.includes(l) && motsLieu(v) !== ville) return `parle de ${l} (${v})`;
  return '';
}

/** Le texte présente un autre lieu (« La soirée Saint-Sylvestre à The Place à Nice » sur la fiche du High Club, panel tour 2) :
 *  « à / au / chez <Nom du lieu> à <Ville> » dont aucun mot n'est dans le lieu de la soirée. */
export function autreLieuNomme(e, texte) {
  if (!texte || !e.venue) return '';
  const lieu = new Set(motsLieu(`${e.venue} ${e.address || ''}`).split(' ').filter((w) => w.length >= 3));
  const re = /(?:^|[\s(])(?:à|au|chez)\s+((?:The|Le|La|Les|L['’]|Chez|Club|Bar)\s*[A-Z][\p{L}'’-]+(?:\s+[A-Z0-9][\p{L}'’-]*)?)\s+(?:à|de|sur)\s+[A-Z]/gu;
  for (const m of String(texte).matchAll(re)) {
    const mots = motsLieu(m[1]).split(' ').filter((w) => w.length >= 3 && !['the', 'les', 'club', 'bar', 'chez'].includes(w));
    if (mots.length && !mots.some((w) => lieu.has(w))) return `présente ${m[1]}`;
  }
  return '';
}

/** Le lieu de la soirée est connu dans une autre ville (Technoël au « Dieze Warehouse », Montpellier, classé à Nice). */
export function lieuAilleurs(e, lieux = lieuxAilleurs()) {
  const lieu = ` ${motsLieu(e.venue)} `, ville = motsLieu(e.city);
  for (const [l, v] of lieux) if (lieu.includes(` ${l} `) && motsLieu(v) !== ville) return v;
  return '';
}

// --- Phrases ------------------------------------------------------------------------------------------------------------
const phrases = (s) => String(s || '').split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);
// Urgence et fausse rareté (CLAUDE.md : « pas de fausse rareté »).
// Panel tour 19 (Twiga, recopié d'Xceed) : « disponibles en quantité limitée », « tarif susceptible d'augmenter » (et leurs
// équivalents anglais) sont de la fausse rareté aussi.
// Contrôle terrain du 16/12/2026 (Roller Disco) : « réserve rapidement, les places partent comme des petits pains » aussi.
export const URGENCE = /quantit[ée]s? limit[ée]es?|stocks? limit[ée]s?|dans la limite des (?:places|stocks|billets)|susceptibles? d['’]augmenter|(?:prix|tarifs?) (?:va|vont|peu(?:t|vent)|risque(?:nt)?|pourr(?:a|ont)) (?:augmenter|grimper|monter)|(?:prix|tarifs?) (?:augmente(?:nt)?|grimpe(?:nt)?) (?:bient[ôo]t|vite|rapidement)|limited (?:quantity|quantities|availability|capacity|tickets|spots)|prices? (?:may|will|can|could) (?:increase|rise|go up)|while (?:stocks?|supplies|tickets) last|\bvite\b|d[ée]p[êe]che|ne tarde|sans tarder|plus que \d|derni[eè]res? (places?|billets?|tickets?)|places? (tr[eè]s )?limit[ée]es?|entr[ée]e(s)? (est |sont )?limit[ée]e|nombre de places|jauge limit|tr[eè]s demand[ée]|s'arrachent|ne (pas )?(rate|manque)[sz]? (pas )?|pour ne (pas|rien) (rater|manquer)|% des places|d[ée]j[aà] vendu|sold.?out imminent|risque de sold|avant qu'il ne soit trop tard|premiers arriv[ée]s|[àa] ne (?:pas|surtout pas) (?:manquer|rater)|comme des petits pains|r[ée]serve[rz]? (?:tr[eè]s )?rapidement/i;
// Promesses qu'aucune source vérifiée ne porte (et alcool mis en avant) : jamais affichées.
export const PROMESSE = /navettes?|consos? (?:incluse|comprise|offerte)s?|(?:avec|\+) (?:une|1|un) (?:conso|consommation|boisson|verre)\b|open.?bar|shots?\b|boissons? offerte|consos? offerte|consommations? offerte|verres? offert|cocktail offert|r[ée]ductions? sur les (verres|boissons)|free (shots?|drinks?)|vip (garanti|guaranteed)|guaranteed|coupe.?file|vestiaire gratuit|parking gratuit|champagne|prosecco|\bcoupe de\b|bouteilles?\b|\b(?:est|sont) offert(?:e|es|s)?\b|offerte? avec (?:le|ton|votre) billet|consommations? (?:incluse|comprise)s?|boissons? (?:incluse|comprise)s?|happy hour|beer.?pong|inclu\w* (?:une|la|1|un) (?:consommation|conso|boisson|coupe|verre)|\bbi[eè]res?\b|\bcocktails?\b|\bspritz\b|\bpicon\b|\bap[ée]ro offert/i;
// Garanties qu'aucune source vérifiée ne donne (« ambiance garantie », « 100+ participants garantis ») : jamais affichées.
export const GARANTIE = /\bgarant(?:i|ie|ies|is|issant|issent|it)\b|\bguarantee[ds]?\b/i;
// Public visé inventé (« soirée réservée aux 17-30 ans », « idéal pour les 17‑30 ») : seul un âge donné par la billetterie compte.
export const AGE_INVENTE = /\b1[5-9]\s*[-‑–]\s*[2-3]\d\b(?:\s*ans)?|\b1[5-9]\s*[àa]\s*[2-3]\d\s*ans\b/i;

/** Retire les tournures d'urgence : « …, alors prends vite ta place » est coupé ; sinon la phrase entière part. */
export function sansUrgence(s) {
  return phrases(s).map((p) => {
    if (!URGENCE.test(sansAccent(p)) && !URGENCE.test(p)) return p;
    const coupe = p.split(/\s*,\s*(?:alors|donc|et)\s+/i)[0];
    return coupe !== p && !URGENCE.test(coupe) && coupe.length > 15 ? `${coupe.replace(/[,;:\s]+$/, '')}.` : '';
  }).filter(Boolean).join(' ');
}

// Un début de phrase gardé seul doit rester une vraie phrase (« L'ambiance club. », « Une consommation. » : non).
const assezLong = (x) => String(x).trim().split(/\s+/).length >= 5;
const montant = (x) => Number(String(x).replace(',', '.'));
/** Prix connus de la soirée (prix + offres), pour vérifier ceux du texte. */
export const prixConnus = (e) => [e.price, ...(e.offres || []).map((o) => o.prix)].filter((x) => typeof x === 'number' && isFinite(x) && x >= 0);

/** Retire les phrases dont le prix contredit les prix connus, et les promesses non vérifiées. */
export function sansPrixNiPromesseFausse(s, e) {
  const connus = prixConnus(e), payants = connus.filter((x) => x > 0), min = payants.length ? Math.min(...payants) : null;
  const ageDonne = e && (e.age_min != null || e.age != null || /\b(1[5-9]|2\d)\s*ans\b|\+\s*1[89]\b|18\+/.test(`${e.billetterie_age || ''}`));
  return phrases(s).map((p) => {
    // Public « 17-30 ans » inventé par la recherche web : la phrase part (jamais deviné), sauf âge donné par la billetterie.
    if (AGE_INVENTE.test(p) && !ageDonne) {
      const coupe = p.split(/\s*(?:,|;|:)\s*/)[0];
      return coupe !== p && !AGE_INVENTE.test(coupe) && assezLong(coupe) && !GARANTIE.test(coupe) && !PROMESSE.test(coupe) ? `${coupe.replace(/[,;:\s]+$/, '')}.` : '';
    }
    // « garanti(e) » : on garde la partie avant la virgule si elle tient seule, sinon la phrase part.
    if (GARANTIE.test(p)) {
      const coupe = p.split(/\s*(?:,|;|:)\s*/).filter((x) => !GARANTIE.test(x));
      const debut = p.split(/\s*(?:,|;|:)\s*/)[0];
      if (!GARANTIE.test(debut) && assezLong(debut) && !PROMESSE.test(debut) && coupe.length) p = `${debut.replace(/[,;:\s]+$/, '')}.`;
      else return '';
    }
    // Promesse : on garde le début de la phrase s'il tient seul (« Le tarif est de 10 € avec un shot offert » → « Le tarif est de 10 €. »).
    const m = p.match(PROMESSE);
    if (m) {
      const debut = p.slice(0, m.index).replace(/\s*(?:,|;|:|\+|\bavec|\bet|\bdes|\bdu|\bun|\bune|\bles?|\bla|\bplus|\bainsi que|\binclut|\bcompris)\s*$/gi, '').replace(/\s*(?:,|;|:|\+|\bavec|\bet|\bdes|\bun|\bune|\bles?|\bla)\s*$/gi, '').trim();
      p = debut.length >= 10 && assezLong(debut) && !PROMESSE.test(debut) && !/\b(avec|et|de|des|du|un|une|les?|la)$/i.test(debut) ? `${debut}.` : '';
      if (!p) return '';
    }
    if (!connus.length) return p; // aucun prix connu : le texte est la seule information, il reste (le site le lit)
    const prix = [...p.matchAll(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?\b|eur\b)/gi)].map((x) => montant(x[1]));
    // « Les billets démarrent à 15 euros » alors que le site affiche « dès 12,49 € » : le prix de départ doit être le même.
    if (min != null && prix.length && /[àa] partir de|\bd[èe]s\b|d[ée]marrent?|commencent? [àa]|\bfrom\b/i.test(p) && Math.abs(Math.min(...prix) - min) >= 0.01) return '';
    // « Entrée gratuite » alors que seuls des prix payants sont connus (« entrée libre jusqu'à 2 h » reste : c'est une condition).
    if (min != null && /\bgratuit|entr[ée]e libre|free entry/i.test(p) && !/jusqu|avant \d/i.test(p) && !connus.includes(0)) return '';
    return p;
  }).filter(Boolean).join(' ');
}

/** Panel tour 18 (/noel/ « Ailleurs en France » : « 10 € avec une conso incluse ») : promesses et alcool retirés de tout texte
 *  de fiche, y compris les rubriques France et Occitanie (sans prix connu à comparer). */
export const sansPromesse = (s) => (s ? sansPrixNiPromesseFausse(s, {}) : s);

// Fautes repérées dans les textes générés (accents manquants, genre).
const FAUTES = [
  [/\b(la|une) line[\s‑-]?up\b/gi, (m, d) => `${/^[LU]/.test(d) ? (d[0] === 'L' ? 'Le' : 'Un') : d.toLowerCase() === 'la' ? 'le' : 'un'} line-up`],
  [/\bline[\s‑-]?up familial(e)?\b/gi, 'line-up'],
  [/\b(\d+(?:[.,]\d{1,2})?)\s*euros?\b/gi, '$1 €'],
  [/\bdes (\d)/g, 'dès $1'], [/\bDes (\d)/g, 'Dès $1'],
  [/\ba partir de\b/g, 'à partir de'], [/\bA partir de\b/g, 'À partir de'],
  [/\bjusqu'a\b/g, "jusqu'à"],
  // Panel tour 29 (organisateurs, Mungo's HI FI : « un collectif local très attendu dans la scène Nice ») : tournure corrigée,
  // « très attendu » (promesse non sourcée) retiré.
  [/\s*\btr[èe]s attendue?s?\s+(?=dans la sc[èe]ne\b)/gi, ' '],
  [/\bdans la sc[èe]ne (?:de )?(Nice|Cannes|Toulon|Monaco|Antibes|Marseille)\b/g, (m, v) => `de la scène ${{ Nice: 'niçoise', Cannes: 'cannoise', Toulon: 'toulonnaise', Monaco: 'monégasque', Antibes: 'antiboise', Marseille: 'marseillaise' }[v]}`],
  [/\bdans la sc[èe]ne\b/g, 'de la scène'],
  [/(\p{Ll})(['’])S(?![\p{L}])/gu, '$1$2s'], // « Mungo’S Hi Fi » → « Mungo’s Hi Fi » (« Rim'K » garde sa capitale)
];
const ACCENTS = { soiree: 'soirée', soirees: 'soirées', entree: 'entrée', entrees: 'entrées', deja: 'déjà', acces: 'accès', debut: 'début', fete: 'fête', fetes: 'fêtes', annee: 'année', reveillon: 'réveillon', special: 'spécial', speciale: 'spéciale', ambiance_: 'ambiance', decembre: 'décembre', fevrier: 'février', aout: 'août', reserve: 'réservé', reservee: 'réservée', reservation: 'réservation', electronique: 'électronique', evenement: 'événement', evenements: 'événements', ecran: 'écran', etudiant: 'étudiant', etudiants: 'étudiants', etudiante: 'étudiante', etudiantes: 'étudiantes', theme: 'thème', premiere: 'première', derniere: 'dernière', tres: 'très', apres: 'après', bientot: 'bientôt', gratuite_: 'gratuite' };
/** Corrige les fautes connues sans toucher au reste. */
export function corrigerFautes(s) {
  let t = String(s || '');
  for (const [re, r] of FAUTES) t = t.replace(re, r);
  return t.replace(/\b[A-Za-z]+\b/g, (w) => { const c = ACCENTS[w.toLowerCase()]; if (!c) return w; return w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? c[0].toUpperCase() + c.slice(1) : c; });
}

/** Titre affiché : un morceau de titre qui promet de l'alcool ou une garantie (« — Guaranteed VIP Club Entry & 5 Free Shots »,
 *  « – 5 Shots, Party Games & VIP Club Entry ») est retiré, s'il reste un vrai titre. */
export function titreVerifie(nom) {
  const n = String(nom || '');
  const morceaux = n.split(/\s+[—–|-]\s+|\s*:\s+/);
  if (morceaux.length < 2) return n;
  const mauvais = (x) => PROMESSE.test(x) || GARANTIE.test(x) || URGENCE.test(x);
  if (!morceaux.some(mauvais) || mauvais(morceaux[0])) return n;
  // On coupe au premier séparateur qui précède un mauvais morceau (le reste du titre est gardé dans l'ordre).
  let garde = n;
  for (const x of morceaux.slice(1)) if (mauvais(x)) { const i = garde.indexOf(x); if (i > 0) garde = garde.slice(0, i); }
  garde = garde.replace(/[\s—–|:-]+$/, '').trim();
  return garde.length >= 6 ? garde : n;
}

// Tour 6 (08/12/2026, High Winter) : « Jeudi 17 décembre @ High club - NICE. Thursday December 17th @ High club - NICE. …
// Entrance fee 15€ on site » recopié en bloc sur la fiche française : quand un texte est écrit en français ET en anglais, on
// garde seulement les phrases françaises (les autres langues du site sont traduites à partir du français).
const MOTS_FR = new Set(['le', 'la', 'les', 'des', 'une', 'est', 'et', 'du', 'au', 'aux', 'pour', 'avec', 'dans', 'sur', 'ton', 'ta', 'tes', 'nous', 'vous', 'qui', 'que', 'pas', 'de', 'un', 'en', 'entree', 'soiree', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche', 'janvier', 'fevrier', 'avril', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'decembre', 'sur', 'place', 'billets', 'partir', 'jusqu', 'ouverture', 'gratuit', 'gratuite', 'ce', 'cette', 'ces', 'il', 'elle', 'son', 'sa', 'ses', 'par', 'plus', 'tout', 'toute', 'nuit', 'soir', 'ou', 'mais']);
const MOTS_EN = new Set(['the', 'and', 'is', 'are', 'for', 'with', 'in', 'on', 'your', 'you', 'we', 'our', 'to', 'of', 'at', 'this', 'that', 'will', 'be', 'from', 'entrance', 'fee', 'tickets', 'night', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'january', 'february', 'april', 'june', 'july', 'august', 'september', 'october', 'december', 'site', 'free', 'doors', 'open', 'until', 'join', 'us', 'party', 'st', 'nd', 'rd', 'th']);
const langueDe = (p) => {
  const mots = sansAccent(p).replace(/['’]/g, ' ').split(/[^a-z0-9]+/).filter(Boolean).map((w) => w.replace(/^\d+(st|nd|rd|th)$/, '$1'));
  const fr = mots.filter((w) => MOTS_FR.has(w)).length + (/[éèêàùçœ]/i.test(p) ? 1 : 0), en = mots.filter((w) => MOTS_EN.has(w)).length;
  return fr > en ? 'fr' : en > fr ? 'en' : '';
};
export function uneSeuleLangue(s) {
  const ps = phrases(s);
  if (ps.length < 2) return String(s || '');
  const l = ps.map(langueDe);
  const fr = ps.filter((p, i) => l[i] === 'fr').join(' ');
  if (fr.length < 25 || !l.includes('en')) return String(s || '');
  return ps.filter((p, i) => l[i] !== 'en').join(' ');
}

// --- Panel tour 19 (Twiga, description d'Xceed recopiée) ------------------------------------------------------------------
// Conditions de vente et règlement de la billetterie (« Politique d'admission stricte », « Les billets ne sont ni remboursables
// ni modifiables », « l'accès pourra être refusé », « Notre équipe s'engage à ») : ce n'est pas la présentation de la soirée.
// Le dress code et l'âge restent (infos pratiques). Les puces « - » de début de phrase partent aussi.
export const CONDITIONS_VENTE = /politique d['’](?:admission|entr[ée]e)|\bni rembours|non[\s-]rembours|aucun remboursement|ne (?:sont|seront) (?:ni )?(?:pas )?rembours|ni [ée]chang|non[\s-][ée]changeable|ni modifiables?|non[\s-]modifiables?|conditions? (?:g[ée]n[ée]rales|de vente|d['’]acc[eè]s|mentionn[ée]es)|se r[ée]serve(?:nt)? le droit|(?:l['’]acc[eè]s|l['’]entr[ée]e) (?:pourra|peut|pourrait) [êe]tre refus|(?:l['’]acc[eè]s|l['’]entr[ée]e) est soumise? |toute somme vers[ée]e|\bnotre (?:[ée]quipe|[ée]tablissement|direction) (?:s['’]engage|se r[ée]serve|veille)|refund|non[\s-]refundable|right (?:of|to) (?:admission|refuse)/i;
export const sansConditionsVente = (s) => phrases(s).map((p) => p.replace(/^[-–—•*·]+\s+/, '')).filter((p) => p && !CONDITIONS_VENTE.test(p)).join(' ');
// Texte coupé par la billetterie (600 caractères) : la dernière phrase sans ponctuation finale, coupée sur un petit mot
// (« Notre équipe s'engage à ») ou en bout de texte long, part. Une phrase complète n'est jamais touchée.
const PETIT_MOT_FINAL = /(?:^|\s)(?:[àa]|de|du|des|la|le|les|l['’]|d['’]|un|une|et|ou|pour|par|avec|en|au|aux|sur|dans|que|qui|son|sa|ses|leur|leurs|nos|notre|vos|votre|ce|cette|est|sont|the|of|and|to|with|for|an?)$/i;
export function sansFinCoupee(s) {
  const t = String(s || '').trim(), ps = phrases(t);
  if (ps.length < 2) return t;
  const der = ps[ps.length - 1];
  if (/\p{L}…$/u.test(der)) return ps.slice(0, -1).join(' '); // coupe de coupePropre (src/extract.mjs)
  if (/[.!?…)»"”]$/.test(der)) return t;
  return t.length >= 590 || PETIT_MOT_FINAL.test(der) ? ps.slice(0, -1).join(' ') : t;
}

// --- Lot vérité (contrôle terrain du 09/12/2026) ---------------------------------------------------------------------------
// « Disiz en grand format au Zénith de Lille pour clore sa tournée des Zéniths » : la tournée continuait jusqu'au 7 janvier. Une
// accroche écrite par la recherche ne peut pas affirmer la place d'une date dans une tournée (dernière, première, seule, clôture,
// adieux…) si le texte de la source ne le dit pas : la phrase est retirée (jamais réécrite).
export const AFFIRMATION_TOURNEE = /\b(?:clore|cl[oô]tur\w*|conclu\w*|termin\w*|achev\w*|boucl\w*|lanc\w*|ouvr\w*|coup d.envoi d\w*)\s+(?:de\s+)?(?:sa|leur|la|cette)\s+(?:\w+\s+)?tourn[ée]e|\b(?:derni[eè]re|premi[eè]re|seule|unique|ultime)\s+(?:date|escale|[ée]tape)\b|\bdate\s+(?:finale|de\s+cl[oô]ture|unique)\b|\b(?:premi[eè]re|derni[eè]re|seule)\s+fois\s+en\s+france\b|\bconcert\s+de\s+cl[oô]ture\b|\btourn[ée]e\s+d.adieu|\bses\s+adieux\b|\b(?:last|final|only)\s+(?:date|show|stop)\b|\bclos(?:e|ing)\s+(?:his|her|their|the)\s+tour\b/i;
const affirmations = (t) => [...String(t || '').matchAll(new RegExp(AFFIRMATION_TOURNEE.source, 'gi'))].map((m) => sansAccent(m[0]).replace(/[^a-z]+/g, ' ').trim());
/** Accroche sans affirmation de tournée absente de la source (description de la billetterie ou de l'organisateur). */
export function sansAffirmationNonSourcee(acc, e = {}) {
  const source = sansAccent(`${e.description || ''} ${e._titre_source || ''} ${e.name || ''}`);
  return phrases(acc).filter((p) => affirmations(p).every((a) => source.includes(a))).join(' ');
}
// « Dakeez s'arrete a l'Etage pour sa premiere tournee solo… cloture a l'Olympia… scenique » : texte français dont les accents ont
// été perdus (copie d'une source sans accents). On ne les devine pas : le texte n'est pas montré.
const SANS_ACCENT_FR = /\b(?:premiere|deuxieme|troisieme|derniere|tournee|soiree|annee|entree|scene|scenique|cloture|fete|theatre|apres|tres|deja|evenement|reveillon|choregraphies?|celebre|general|phenomene|arrete|ete|frere|numero|electronique|scenes|soirees|entrees|tournees)\b/g;
export function accentsPerdus(t, min = 2) {
  const x = String(t || '');
  if (/[àâäéèêëîïôöùûüçœÀÂÉÈÊÎÔÙÛÇ]/.test(x)) return false;
  return new Set(x.toLowerCase().match(SANS_ACCENT_FR) || []).size >= min;
}

/** Texte affiché d'une soirée (description ou accroche) : urgence, promesses, prix faux et fautes retirés. */
export function texteVerifie(s, e) { return corrigerFautes(sansPhrasesCreuses(sansPrixNiPromesseFausse(sansUrgence(sansConditionsVente(sansFinCoupee(uneSeuleLangue(s)))), e))).replace(/\s{2,}/g, ' ').trim(); }

// --- Tour 5 du panel (08/12/2026) ---------------------------------------------------------------------------------------
// Titres bruts des billetteries (« Urban Nation | Hip Hop Music - Stann 09.12 », « Nice | Char Bell | 11 December @ Casino De
// Beaulieu », « Roller Disco - Gratuit @ Frigo 16 ») : le lieu, la ville et la date sont déjà affichés à part sur la fiche.
const MOIS_TITRE = 'janvier|fevrier|février|mars|avril|mai|juin|juillet|aout|août|septembre|octobre|novembre|decembre|décembre|january|february|march|april|may|june|july|august|september|october|november|december|janv|fevr|févr|dec|déc';
const DATE_SEULE = new RegExp(`^(?:(?:lun|mar|mer|jeu|ven|sam|dim)\\w*\\.?\\s+|(?:mon|tue|wed|thu|fri|sat|sun)\\w*\\.?\\s+)?(?:\\d{1,2}(?:er|st|nd|rd|th)?\\s+(?:${MOIS_TITRE})\\.?(?:\\s+\\d{4})?|(?:${MOIS_TITRE})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}[./]\\d{1,2}(?:[./]\\d{2,4})?)$`, 'i');
const VILLES_TITRE = /^(?:nice|cannes|antibes|juan.les.pins|monaco|monte.carlo|menton|toulon|hy[eè]res|fr[ée]jus|saint.rapha[eë]l|saint.tropez|cagnes(?:.sur.mer)?|grasse|mougins|beaulieu(?:.sur.mer)?|villefranche(?:.sur.mer)?|mandelieu(?:.la.napoule)?|valbonne|sophia.antipolis|bandol|sanary|la seyne(?:.sur.mer)?|draguignan|aix(?:.en.provence)?|marseille|paris|lyon|nantes|lille|bordeaux|toulouse|montpellier|c[ôo]te d.azur|french riviera|riviera|var)$/i;
/** Titre sans les morceaux bruts des billetteries (« | » et « @ ») : lieu, ville et date retirés, le reste gardé dans l'ordre. */
export function titrePropre(e) {
  // Panel tour 13 (« PONY PONY RUN RUN / ALASTAIR LANE en concert » resté en français dans toutes les langues) : « en concert » à
  // la fin du titre est retiré, le nom de l'artiste suffit (le type de soirée est affiché à part).
  const n0 = String(e?.name || '').replace(/\s+/g, ' ').trim(), sansConcert = n0.replace(/\s+en concert\s*$/i, '').trim();
  const n = sansConcert.length >= 3 ? sansConcert : n0;
  if (!/[|@]/.test(n)) return n;
  const motsDe = (x) => sansAccent(x).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !/^(les|the|club|bar|des|chez)$/.test(w));
  const lieu = new Set(motsDe(`${e.venue || ''} ${e.city || ''}`));
  const villeSeule = (x) => VILLES_TITRE.test(sansAccent(x).trim()) || (e.city && sansAccent(x).trim() === sansAccent(e.city).trim());
  // « @ Lieu » : le lieu (ou la ville) est affiché à part ; un autre nom après « @ » reste, sans l'arobase.
  let t = n.replace(/\s*@\s*([^|()@#,]+?)(?=\s*(?:$|[|()#,])|\s+[-–—]\s)/g, (m, x) => {
    const w = motsDe(x);
    return villeSeule(x) || (w.length && w.every((y) => lieu.has(y))) || (w.length && w.filter((y) => lieu.has(y)).length >= Math.ceil(w.length / 2)) ? '' : ` · ${x.trim()}`;
  });
  // Morceaux séparés par « | » : ville seule et date seule retirés ; date en fin de morceau (« Student Party 10.12 ») retirée.
  const jour = (() => { const x = Date.parse(e.start); if (!x) return null; const [, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(x - 6 * 3600e3)).split('-').map(Number); const [, m2, d2] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(x)).split('-').map(Number); return [[d, m], [d2, m2]]; })();
  const memeJour = (j, mo) => !jour || jour.some(([d, m]) => d === +j && m === +mo);
  const morceaux = t.split(/\s*\|\s*/).map((x) => x.trim().replace(/\s+(\d{1,2})[./](\d{1,2})(?:[./]\d{2,4})?$/, (m, j, mo) => (memeJour(j, mo) ? '' : m)).trim())
    .filter((x) => x && !DATE_SEULE.test(x) && !villeSeule(x));
  t = morceaux.join(' · ').replace(/\s*·\s*·\s*/g, ' · ').replace(/^[\s·\-–—]+|[\s·\-–—]+$/g, '').replace(/\s{2,}/g, ' ').trim();
  return t.length >= 3 ? t : n;
}

// Phrases creuses (« le before qui met le feu », « du tech-house qui fait vibrer la piste », « Deux DJs techno (non nommés) ») :
// la tournure est retirée ; une phrase qui n'existe que pour elle part.
const PROPOSITION_CREUSE = /\s*,?\s*(?:qui|pour)\s+(?:met|mettent|mettra|mettront|va mettre|vont mettre|fait|font|fera|feront|va faire|vont faire)\s+(?:le feu|vibrer)(?:\s+(?:[àa]|au|aux|sur)?\s*(?:la|le|les|l['’]|ton|ta|tes)?\s*(?:piste|dancefloor|club|salle|foule|nuit|soir[ée]e|sc[eè]ne|murs|public|c[oœ]urs?)\b)?/gi;
const CREUX = /\benflamm|\b(?:met(?:tent|tra|tront)?|mettre)\s+le feu\b|\b(?:fait|font|fera|feront|faire)\s+vibrer\b|\bnon[\s-]nomm[ée]s?\b|\bnon identifi[ée]s?\b|\bpromet(?:tent)?\s+(?:une?|des)\s+(?:vibrations?|ambiances?|soir[ée]es?|nuits?|[ée]nergies?|exp[ée]riences?)\b|\bl['’]endroit id[ée]al\b/i; // panel tour 29 : promesses et jugements du rédacteur automatique
// Tour 6 (08/12/2026) : « DJ SEVEN & DJ BL4KOS enflamment le Boka Club » (11 pages), « viennent enflammer le club », « rave
// enflammées » : verbe neutre (« jouent au Boka Club »), adjectif retiré ; une autre tournure en « enflamm- » fait partir la phrase.
const ART_LIEU = { le: 'au ', la: 'à la ', "l'": "à l'", 'l’': 'à l’', les: 'aux ' };
const sansEnflamme = (p) => p
  .replace(/\b(enflamm(?:e|ent))\s+les platines\b/gi, (m, v) => (/ent$/i.test(v) ? 'sont aux platines' : 'est aux platines'))
  .replace(/\b(viennent|vient|va|vont|venir)\s+enflammer\s+(le|la|l['’]|les)\s*/gi, (m, v, a) => `${v} jouer ${ART_LIEU[a.toLowerCase()]}`)
  .replace(/\benflamm(e|ent)\s+(le|la|l['’]|les)\s*/gi, (m, f, a) => `${f.toLowerCase() === 'ent' ? 'jouent' : 'joue'} ${ART_LIEU[a.toLowerCase()]}`)
  .replace(/\s+enflamm[ée]e?s?\b/gi, '');
export function sansPhrasesCreuses(s) {
  return phrases(s).map((p) => {
    let x = sansEnflamme(p).replace(PROPOSITION_CREUSE, '').replace(/\s*,?\s*\btr[eè]s attendue?s?\b/gi, '').replace(/\s+([,.])/g, '$1').replace(/,\s*([.!?])$/, '$1');
    if (CREUX.test(x)) return '';
    return x.trim();
  }).filter((x) => x && /[a-z0-9]/i.test(x)).join(' ');
}

// Line-up : « Joshy B2B Monpetit » = deux artistes (b2b, vs, &), sauf un nom d'artiste vérifié qui contient « & ».
const SEPARATEUR_ARTISTES = /\s+(?:b2b|b3b|vs\.?|versus|&)\s+/i;
export function separerArtistes(liste = []) {
  const out = [];
  for (const a of Array.isArray(liste) ? liste : []) {
    if (typeof a !== 'string') { out.push(a); continue; }
    // Contrôle terrain du 16/12/2026 : « Spaece | DJ & Coach | Nice Cannes Antibes » (bio Instagram) : le nom est avant la barre.
    const x = a.replace(/\s+/g, ' ').trim().split(/\s+\|\s+/)[0].trim(); if (!x) continue;
    const parts = artistesInsta().has(cleArtiste(x)) ? [x] : x.split(SEPARATEUR_ARTISTES).map((y) => y.trim());
    const ok = parts.length > 1 && parts.every((y) => y.length >= 2 && y.split(' ').length <= 4);
    for (const y of ok ? parts : [x]) if (!out.some((z) => typeof z === 'string' && cleArtiste(z) === cleArtiste(y))) out.push(y);
  }
  return out;
}
/** Le texte ne répète pas le line-up déjà affiché (« Aux platines : Reckless, Bo/Ron, Joshy B2B Monpetit et Aloha, de 21h à 2h30. »). */
export function sansLineUpRepete(texte, artistes = []) {
  const connus = new Set(separerArtistes(artistes).filter((x) => typeof x === 'string').map(cleArtiste));
  if (!texte || !connus.size) return texte;
  return phrases(texte).map((p) => {
    const m = p.match(/^(?:aux platines|derri[eè]re les platines|line[\s-]?up|au line[\s-]?up|au programme)\s*(?::|,)\s*(.+?)(?:,\s*((?:de|d[èe]s|à|a|jusqu|à partir|a partir|from)\b.*))?$/i);
    if (!m) return p;
    const noms = m[1].replace(/[.!?…]+$/, '').split(/\s*,\s*|\s+(?:et|and)\s+/).flatMap((x) => x.split(SEPARATEUR_ARTISTES)).map((x) => x.trim()).filter(Boolean);
    if (!noms.length || !noms.every((x) => connus.has(cleArtiste(x)))) return p;
    const reste = (m[2] || '').trim();
    return reste ? `${reste[0].toUpperCase()}${reste.slice(1)}`.replace(/([^.!?…])$/, '$1.') : '';
  }).filter(Boolean).join(' ');
}

// --- Ce qui n'est pas une soirée ----------------------------------------------------------------------------------------
// Spectacles, ateliers, rencontres, sports… : jamais dans l'agenda des soirées, même avec un DJ (« Sip & Sketch », échecs).
export const HORS_SOIREE = /ventriloq|panacloc|\bsketch\b|[ée]checs|\bchess\b|foodies|new friends|social club|speed.?dating|networking|marketing club|afterwork d'entreprise|holiday on ice|sur glace|patinoire|patin(age)? [àa] glace|\bateliers?\b|workshop|masterclass|cours de (danse|cuisine|yoga|dessin|peinture)|visite guid[ée]e|randonn[ée]e|\byoga\b|m[ée]ditation|d[ée]gustation|cin[ée]ma of|projection|cin[ée]-?(club|concert)|\bmagicien|\bcirque\b|marionnette|th[ée][âa]tre|\bop[ée]ra\b|\bballet\b|exposition|vernissage/i;
// Une vraie marque de soirée (concert, DJ, club, festival) fait passer les cas limites (« vernissage + DJ set », « opéra » d'un club).
const SOIREE = /\bdjs?\b|dj set|clubbing|\bclub\b|party|techno|tekno|\bhouse\b|\brave\b|festival|concert|\blive\b|showcase|open ?air|electro|shatta|afro|dancehall|reggaeton|hip.?hop|\brap\b|disco|after\b/i;
// Contrôle terrain du 16/12/2026 : « Il Était Une Fois… Ennio Morricone & Nino Rota » (Zénith de Toulon, hommage symphonique) affichait
// les deux compositeurs, morts, « aux platines ».
const TOUJOURS_HORS = /\bmorricone\b|\bnino rota\b|ventriloq|panacloc|\bsketch\b|[ée]checs|\bchess\b|foodies|new friends|speed.?dating|networking|marketing club|holiday on ice|sur glace|patinoire|\btribute\b|\bone night of\b|\bcabaret\b|rakugo|talk show|\bcover band\b/i;
// Panel tour 11 (09/12/2026) : tournées des bars (« New Year's Eve Bar Crawl », « Nice Orange Pub Crawl »), concerts Candlelight
// (bougies, quatuor à cordes, assis) et stages ou cours de danse (« Stage Konpa-Gouyad ») ne sont pas des soirées, même avec un DJ.
// Contrôle terrain du 16/12/2026 : « The Riviera Skate Balade » (balade en rollers de 1 h 30, 19 h-20 h 30) affichée comme une soirée.
const PAS_UNE_SOIREE = /\bskate balade\b|\bbalade (?:en |[àa] )?(?:rollers?|skates?|patins?)\b|\brando(?:nn[ée]e)? (?:en )?rollers?\b|\b(?:bar|pub)[ -]?crawls?\b|\bdarts?\b|fl[ée]chettes|tourn[ée]e des bars|\bbar[ -]?hopping\b|candlelight|(?<!\b(?:main|open|big|mini|second|grande?|petite?|sur|on)\s)\bstages?\s+(?:de\s+|d['’]\s?|du\s+)?(?:danse|dance|konpa|kompa|gouyad|kizomba|salsa|bachata|zouk|tango|swing|rock|lindy|hip.?hop|afro|dancehall|reggaeton|ragga|semba|initiation|perfectionnement)|\bcours (?:de |d['’])?(?:danse|salsa|bachata|kizomba|tango|zouk|rock)|\binitiation (?:[àa] la |au |aux )?(?:danse|salsa|bachata|kizomba|tango|zouk)/i;
// Offre d'alcool mise en avant (« 5 Free Shots », « open bar », « drink deals », « Guaranteed VIP Club Entry ») : une formule
// de revendeur, pas une soirée à recommander (règle du directeur : aucun alcool mis en avant).
// Un « shot offert » avec le billet d'un club (Mansory Muzik à L'Antre) n'en est pas une : seulement plusieurs shots, open bar…
const OFFRE_ALCOOL = /\bfree shots?\b|\b(?:[2-9]|\d{2,})\s*(?:free\s+)?shots\b|\bshots (?:offerts|gratuits|inclus)|\bopen[ -]?bar\b|\bdrinks? deals?\b|\bdrinks? (?:included|inclus|offerts?)|\bboissons? (?:[àa] volont[ée]|illimit[ée]es)|\balcool [àa] volont[ée]|guaranteed (?:vip )?(?:club )?entry|entr[ée]e vip garantie/i;
// Panel tour 21 (09/12/2026) : « Soirée The Balvenie & The Whisky Shop Cannes » (dégustation d'une marque de whisky chez un
// caviste, 18 h - 20 h) listée comme soirée. Un événement dont le SUJET est l'alcool (dégustation, masterclass ou tasting de
// whisky, vin, rhum, champagne, spiritueux ; soirée d'une marque d'alcool ; caviste) n'est jamais dans l'agenda. Une vraie
// soirée qui a lieu dans un bar, un bar à vins ou une cave à musique reste (DJ, club, concert dans le titre ou le texte).
const ALCOOLS = String.raw`whisk(?:y|ies|ey|eys)|spiritueux|rhums?|rums?|cognacs?|armagnacs?|mezcal|tequilas?|vins?|wines?|champagnes?|bi[eè]res?|beers?|gins?|sak[eé]s?|calvados|liqueurs?|vodkas?|bourbons?|scotchs?|cocktails?|crus?|c[eé]pages?`;
const RE_ALCOOLS = new RegExp(String.raw`\b(?:${ALCOOLS})\b`, 'i');
const DEGUSTATION = new RegExp(String.raw`d[ée]gustations?|\btastings?\b|\bmasterclass|\bwine pairing|accords? mets|\b(?:d[ée]couvr\w*|go[uû]te[rz]?|taste|discover)\s+(?:(?:les?|la|des|nos|vos|ses|leurs|\d+|trois|six)\s+)?(?:[\wÀ-ÿ'’-]+\s+){0,2}(?:${ALCOOLS})\b`, 'i');
const MARQUE_ALCOOL = /\b(?:balvenie|glenfiddich|glenlivet|macallan|jameson|jack daniel'?s|chivas|johnnie walker|hennessy|r[ée]my martin|picon|ricard|pastis 51|j[äa]germeister|absolut|grey goose|belvedere|ciroc|smirnoff|bacardi|havana club|captain morgan|malibu|aperol|campari|mo[ëe]t(?: (?:&|et) chandon)?|ruinart|veuve clicquot|dom p[ée]rignon|laurent[- ]perrier|taittinger|heineken|desperados|corona extra|don julio|patr[oó]n)\b/i;
const LIEU_ALCOOL = /whisky shop|\bcavistes?\b|\bcave [àa] (?:vins?|whisky|rhums?|bi[eè]res?)\b|\bdistiller(?:ie|y)\b|\bvignobles?\b|\bdomaine viticole|\bwine shop\b/i;
const MARQUE_FETE = /\bdjs?\b|dj set|clubbing|\bclub\b|party|techno|tekno|\bhouse\b|\brave\b|festival|concert|\blive\b|showcase|electro|shatta|afro|dancehall|reggaeton|hip.?hop|\brap\b|disco|\bafter\b|dancefloor|platines/i;
/** L'alcool est le sujet de l'événement (dégustation, marque, caviste) : pas une soirée (le lieu seul ne suffit pas). */
export function alcoolSujet(e) {
  const titre = `${e.name || ''} ${e._titre_source || ''}`, debut = String(e.description || '').slice(0, 300);
  const tout = `${titre} ${debut}`, fete = MARQUE_FETE.test(titre) || MARQUE_FETE.test(debut);
  // Dégustation d'alcool annoncée (« Wine Tasting », « découvrir les whiskies The Balvenie ») : écartée même avec un DJ.
  if (DEGUSTATION.test(tout) && RE_ALCOOLS.test(tout) && (DEGUSTATION.test(titre) || !fete)) {
    const m = tout.match(DEGUSTATION)[0];
    if (RE_ALCOOLS.test(m) || /d[ée]gustation|tasting|masterclass|pairing|accords? mets/i.test(m)) return true;
  }
  // Soirée d'une marque d'alcool (« Soirée Picon », « Soirée The Balvenie »).
  if (MARQUE_ALCOOL.test(titre)) return true;
  // Chez un caviste, une boutique de whisky ou une distillerie, sans rien d'une soirée qui danse.
  if ((LIEU_ALCOOL.test(titre) || LIEU_ALCOOL.test(String(e.venue || ''))) && !fete) return true;
  return false;
}
/** Pas une soirée au sens de Teufy : tournée des bars, Candlelight, stage ou cours de danse, offre d'alcool mise en avant,
 *  événement dont l'alcool est le sujet. */
export function pasUneSoireeTeufy(e) {
  const titre = `${e.name || ''} ${e._titre_source || ''}`, debut = String(e.description || '').slice(0, 300);
  return PAS_UNE_SOIREE.test(titre) || PAS_UNE_SOIREE.test(debut) || OFFRE_ALCOOL.test(titre) || OFFRE_ALCOOL.test(debut) || alcoolSujet(e);
}
// Tribute en salle (« Ce show hommage reprend les hymnes de Queen ») : décrit comme un hommage ou des reprises, sans DJ.
const TRIBUTE_TXT = /\bshow hommage|\bhommage [àa] (?!la |l'|aux )[A-Z]|\btribute\b|reprend(?:re)? les (?:plus grands )?(?:tubes|hymnes|titres|chansons)|\bcover band\b/;
// Concert de jazz, blues, chanson ou classique : une sortie, pas une soirée (pas de DJ, pas de club).
const GENRE_CONCERT = /^(?:jazz|blues|swing|manouche|bossa|groove|soul|gospel|chanson(?: fran[cç]aise)?|classique|lyrique|acoustique|folk|jazz manouche|latin jazz|jazz fusion|world|musique du monde)$/i;
const MARQUE_SOIREE = /\bdjs?\b|dj set|clubbing|party|techno|tekno|\bhouse\b|\brave\b|electro|shatta|afro|dancehall|reggaeton|hip.?hop|\brap\b|disco|after\b|dancefloor|piste/i;
/** Concert assis de jazz, blues, chanson… (tous les styles le disent, et rien d'une soirée dans le texte). */
export function concertHorsSoiree(e) {
  const tags = (e.tags || []).map((t) => String(t).trim()).filter(Boolean);
  if (!tags.length || !tags.every((t) => GENRE_CONCERT.test(t))) return false;
  return !MARQUE_SOIREE.test(`${e.name || ''} ${e.description || ''} ${e.accroche || ''}`.replace(/jazz club/gi, ''));
}

// Panel tour 3 (08/12/2026) : « Naughty or Nice - Gift Grab & Game Nite » (échange de cadeaux et jeux de société), « Soirée
// Live Music avec Dolce Farniente » (musique d'ambiance au restaurant, 19 h 30 - 22 h) et « Chilli No. 5 - 80s Après-Ski
// Christmas Party » (75 € : tapas, raclette, dîner et karaoké, fin 23 h 30) étaient dans l'agenda des soirées.
const JEUX = /\bgame ?n(?:ite|ight)s?\b|\bgames? night\b|gift grab|white elephant|secret santa|jeux? de soci[ée]t[ée]|board ?games?|soir[ée]e jeux\b|\bquiz night\b|pub quiz/i;
// Repas au cœur de l'annonce (le prix paie un dîner) : une sortie, pas une soirée, quand l'événement finit avant minuit et demi.
const REPAS = /\bdinner\b|\bd[iî]ners?\b|\brepas\b|raclette|fondue|\btapas\b|\bbuffet\b|\bbrunch\b|menu (?:compris|inclus|complet)|\bmeal\b/i;
// Musique d'ambiance (« live music », « soirée musicale ») sans rien d'une soirée qui danse, finie avant 23 h 30.
const MUSIQUE_AMBIANCE = /\blive music\b|musique live|soir[ée]e musicale|musique d'ambiance|\bacoustique\b|piano.?bar|\bunplugged\b/i;
/** Heure de fin, en minutes après midi le jour de la nuit (heure de Paris ; une soirée qui commence à 1 h compte pour la
 *  veille). null si inconnue ou incohérente. */
function finApresMidi(e) {
  const d = Date.parse(e.start), f = Date.parse(e.end); if (!d || !f || f <= d || f - d > 20 * 3600e3) return null;
  const jour = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t)).split('-').map(Number);
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(f)).split(':').map(Number);
  const [a1, m1, j1] = jour(d - 6 * 3600e3), [a2, m2, j2] = jour(f);
  const jours = Math.round((Date.UTC(a2, m2 - 1, j2) - Date.UTC(a1, m1 - 1, j1)) / 864e5);
  return (jours * 24 + h - 12) * 60 + m;
}
/** Sortie qui finit tôt (avant 23 h 30, ou minuit et demi pour un repas) : jeux, dîner, musique d'ambiance. */
export function sortieHorsSoiree(e) {
  const nom = `${e.name || ''}`, t = `${nom} ${e.description || ''} ${e.accroche || ''}`;
  if (JEUX.test(nom) || JEUX.test(String(e.description || '').slice(0, 200))) return !/\b(?:dj|clubbing|rave|techno|house)\b/i.test(nom);
  const fin = finApresMidi(e);
  if (fin == null) return false;
  if (REPAS.test(t) && fin <= 12 * 60 + 30) return true;
  return MUSIQUE_AMBIANCE.test(nom) && fin <= 11 * 60 + 30 && !MARQUE_SOIREE.test(t);
}

/** Pas une soirée : jamais dans l'agenda des soirées (les données restent dans les relevés). */
export function horsSoiree(e) {
  const t = `${e.name || ''} ${e.description || ''} ${(e.tags || []).join(' ')}`;
  if (TOUJOURS_HORS.test(`${e.name || ''} ${(e.tags || []).join(' ')}`) || TOUJOURS_HORS.test(String(e.description || '').slice(0, 200))) return true;
  if (pasUneSoireeTeufy(e)) return true;
  if (sortieHorsSoiree(e)) return true;
  if (TRIBUTE_TXT.test(`${e.description || ''} ${e.accroche || ''}`) && !/\bdjs?\b|dj set|clubbing|\bafter\b/i.test(`${e.name || ''} ${e.description || ''}`)) return true;
  if (concertHorsSoiree(e)) return true;
  return HORS_SOIREE.test(`${e.name || ''} ${(e.tags || []).join(' ')}`) && !SOIREE.test(t);
}

// --- Styles -------------------------------------------------------------------------------------------------------------
const TECHNO_TAG = /techno|tekno|hardtek|acid|hard ?groove|schranz|industrial|rave|psytrance|trance|gabber|hardcore|tribe|mental|minimal|\bhard\b/;
const TECHNO_TXT = /techno|tekno|hardtek|acid|rave|schranz|hard ?groove|industrial|psytrance|trance|gabber|hardcore|tribe|warehouse|minimal|\bbpm\b|berlin|mental|kick/;
const SHATTA_TAG = /shatta|dancehall|reggae|\bdub\b|sound ?system|bouyon|kompa|zouk|soca|afro|amapiano|baile|caribb|carib/;
const ROCK_TAG = /\brock\b|blues|\bmetal\b|\bpunk\b|grunge|stoner/;
const ROCK_TXT = /\brock\b|blues|\bmetal\b|\bpunk\b|grunge|stoner/;
const SHATTA_TXT = /shatta|dancehall|reggae|\bdub\b|sound ?system|bouyon|kompa|zouk|soca|afro|amapiano|baile|cara[iï]b|caribb|antill|tropical/;

/** Étiquettes de style que le texte de la soirée ne confirme pas : retirées (seulement quand il y a un vrai texte). */
// Panel tour 12 (09/12/2026) : « Fête de la Saint-Sylvestre : Drone Show & Nuit du Nouvel An sur la Croisette » affichée
// « ÉLECTRO · POP » (étiquettes « Musiques de films remixées », « Électro-Pop » de la ville) : un spectacle de drones, un feu
// d'artifice ou un son et lumière n'est pas une soirée électro. Sans DJ, club ni concert dans le titre : aucun style musical.
export function stylesVerifies(e) {
  if (spectacleSansStyle(e) && (e.tags || []).length) return { ...e, tags: [], _styles_retires: e.tags };
  const tags = Array.isArray(e.tags) ? e.tags : [];
  const desc = `${e.description || ''}`;
  if (!tags.length || (desc.length < 150 && !/sound ?system|\bdub\b|\bhi.?fi\b/i.test(`${e.name || ''}`))) return e;
  const txt = sansAccent(`${e.name || ''} ${desc} ${e.accroche || ''}`);
  // Sound system / dub (Mungo's Hi Fi, 08/12/2026) : une étiquette techno n'est gardée que si le titre dit techno.
  const soundSystem = /sound ?system|\bdub\b|\bhi.?fi\b|reggae|stepper/.test(sansAccent(`${e.name || ''} ${desc.split(/[.!?]/)[0]}`)) && !/techno|tekno/.test(sansAccent(e.name || ''));
  // Tour 4 (08/12/2026) : Mungo's Hi Fi toujours affiché « Techno · House » ; une soirée sound system / dub n'est ni techno ni house
  // (sauf si son titre le dit), et les phrases du texte qui la disent techno (écrites par la recherche web) sont retirées.
  const houseTitre = /house/.test(sansAccent(e.name || ''));
  // Tour 6 (08/12/2026) : Mungo's Hi Fi encore sous le filtre Techno (6e tour) et sur House par « électro » ; un sound system
  // n'est ni techno, ni house, ni électro (sauf si son titre le dit). Concert rock / blues (Thursday Live Sessions · Dirty Deep,
  // « heavy blues rock ») présenté par la recherche web comme « deep house et techno » : étiquettes et phrases électro retirées.
  const titre = sansAccent(e.name || '');
  const rock = !soundSystem && tags.some((t) => ROCK_TAG.test(sansAccent(t))) && ROCK_TXT.test(sansAccent(`${e.name || ''} ${e.accroche || ''}`)) && !/techno|tekno|house|electro|\bdj\b/.test(titre);
  const electroHorsTitre = (n) => /electro/.test(n) && !/electro/.test(titre);
  // Tour 7 (08/12/2026) : Mungo's Hi Fi (sound system dub / drum & bass) sur la page Shatta par une étiquette « dancehall » que
  // son texte ne dit pas : « shatta » et « dancehall » ne sont gardés que si le texte les écrit (un sound system ne suffit pas).
  const shattaNonDit = (n) => /shatta|dancehall/.test(n) && !/shatta|dancehall|ragga|bouyon/.test(txt);
  const retirer = (tg) => { const n = sansAccent(tg); return (TECHNO_TAG.test(n) && !/tech ?house/.test(n) && (soundSystem || rock || !TECHNO_TXT.test(txt))) || ((soundSystem || rock) && (/house|disco/.test(n) && !houseTitre)) || ((soundSystem || rock) && electroHorsTitre(n)) || (SHATTA_TAG.test(n) && !SHATTA_TXT.test(txt)) || shattaNonDit(n); };
  // Panel tour 13 (Gare Croisette « HIP HOP · POP » pour une semaine afterwork / karaoké / créateurs ; Saint-Tropez « Pop · Club »
  // pour un feu d'artifice sur le port) : « hip-hop / rap » et « pop » seulement si le texte de la soirée les dit, et « club »
  // jamais pour une fête en plein air (port, quai, place, plage publique, feu d'artifice) qui n'a pas lieu dans un club.
  const pleinAir = /\bport\b|\bquais?\b|\bplace\b|esplanade|plein air|ciel ouvert|open ?air|feux? d.artifice|pyrotechni|\bplage publique/.test(sansAccent(`${e.name || ''} ${e.venue || ''} ${desc}`)) && !/\bclub\b/.test(sansAccent(`${e.name || ''} ${e.venue || ''}`));
  // Panel tour 21 (« rap nice » ramenait la soirée étudiante Fac de Médecine du High Club, étiquetée « French Urban Rap » par la
  // recherche web : son texte dit seulement « bangers électro, urbains et hits radio », et l'accroche, écrite par la même recherche,
  // répète l'étiquette) : « rap / hip-hop » seulement si le titre ou la description l'écrit (pas « urbain » seul, pas l'accroche).
  const txtRap = sansAccent(`${e.name || ''} ${desc}`);
  const nonDit = (n) => (/hip.?hop|\brap\b/.test(n) && !/hip.?hop|\brap|\btrap\b|drill|rnb|r&b|r'n'b/.test(txtRap)) || (/^\s*pop\s*$/.test(n) && !/pop|variet|hits?\b|tubes?|commercial|charts?|generaliste/.test(txt)) || (pleinAir && /\bclub\b/.test(n));
  const retirer2 = (tg) => retirer(tg) || nonDit(sansAccent(tg));
  const retires = tags.filter(retirer2);
  let x = retires.length ? { ...e, tags: tags.filter((t) => !retirer2(t)), _tags_retires: retires } : e;
  // L'accroche qui recopie une étiquette retirée (« … à High club – French Urban Rap, entrée 15€ ») la perd aussi.
  if (retires.length && x.accroche) {
    let a = String(x.accroche);
    for (const t of retires) if (String(t).length >= 6) a = a.replace(new RegExp(`\\s*[–—-]\\s*${String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s*(?:[,.;!]|$))`, 'i'), '');
    if (a !== x.accroche) x = { ...x, accroche: a.trim() };
  }
  if (soundSystem || rock) {
    const sans = (s) => phrases(s).filter((p) => !(rock ? /techno|tekno|house|\bdjs?\b|beats?\b/ : /techno|tekno/).test(sansAccent(p))).join(' ');
    const d = sans(x.description), a = sans(x.accroche);
    if (d !== (x.description || '') || a !== (x.accroche || '')) x = { ...x, ...(x.description != null ? { description: d } : {}), ...(x.accroche != null ? { accroche: a } : {}) };
  }
  return x;
}

// --- Liens --------------------------------------------------------------------------------------------------------------
// Page ville, lieu, organisateur, artiste, recherche ou accueil d'une billetterie : jamais un bouton « Billets ».
export const LIEN_GENERIQUE = /shotgun\.live\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:cities|venues|organizers|organisateurs|artists|search)\b|ra\.co\/(?:clubs|promoters|dj)\/|ra\.co\/events\/[a-z]{2}\/[a-z-]+\/?$|infoconcert\.com\/(?:salle|artiste|ville)\/|xceed\.me\/[a-z]{2}\/[a-z-]+\/(?:events|venue|club)\/?$|dice\.fm\/(?:venue|browse|bundles?)\/|eventbrite\.[a-z.]+\/(?:d|o|b)\/|allevents\.in\/[a-z-]+\/?(?:all|events|tonight|this-weekend)?\/?$|ticketmaster\.fr\/fr\/(?:salle|ville|artiste|resultat)|fnacspectacles\.com\/(?:city|place|artist)\//i;
// Page d'agenda, de programme ou de billetterie d'un lieu (toutes ses soirées), rubrique d'un agenda (jds « electro-335_B »).
const PAGE_LISTE = /^https?:\/\/[^/]+\/(?:[a-z-]{2,20}\/)?(?:agenda|evenements|events|billetterie|programmation|programme|soirees|tickets)\/?(?:[?#].*)?$|jds\.fr\/.*\/agenda\/[a-z-]+-\d+_[a-z]\/?$|teufyparty\.com|shotgun\.fr\/[a-z0-9-]+\/?$/i;
const ACCUEIL = /^https?:\/\/[^/]+\/?(?:(?:fr|en)\/?)?(?:[?#].*)?$/i;
// Panel tour 13 (Nouvel An des Frenchy : « https://recherche.weezevent.com/ ») : page de recherche ou de résultats d'une
// billetterie ou d'un agenda (sous-domaine « recherche », « ?q= », « /search », « /recherche »), page « tous les concerts »
// d'Infoconcert : jamais la billetterie d'une soirée.
const PAGE_RECHERCHE = /^https?:\/\/(?:recherche|search|find)\.|[?&](?:q|query|search|recherche|keywords?|s)=|\/(?:search|recherche|rechercher|resultats?|results?)(?:[\/?#.]|$)|infoconcert\.com\/(?:salle|artiste|ville|festival|agenda|concerts?-(?:region|departement|ville))\b|weezevent\.com\/?(?:fr\/?|en\/?)?(?:[?#].*)?$/i;
export const lienGenerique = (u) => !!u && (LIEN_GENERIQUE.test(u) || PAGE_LISTE.test(u) || ACCUEIL.test(u) || PAGE_RECHERCHE.test(u));

let MORTS;
/** Liens confirmés morts (404 / 410 relevés par le contrôle des liens ou le panel) : contenus/liens-morts.json. */
// Domaines qui n'existent pas (aucune résolution DNS, panel tour 3 : highclubnice.com, lien inventé par la recherche web pour le
// Nouvel An du High Club, dont le vrai site est highclub.fr) : `domaines` de liens-morts.json, rangés sous « domaine:… ».
export function liensMorts() { const d = lire('contenus/liens-morts.json', {}); return (MORTS ??= new Set([...(d.liens || []).map((x) => normUrl(x.url || x)), ...(d.domaines || []).map((x) => `domaine:${String(x.domaine || x).toLowerCase().replace(/^www\./, '')}`)])); }
/** Lien mort : adresse relevée morte, ou domaine qui n'existe pas. */
export const estMort = (u, morts = liensMorts()) => !!u && (morts.has(normUrl(u)) || morts.has(`domaine:${hote(u)}`));
const normUrl = (u) => String(u || '').trim().replace(/^http:/, 'https:').replace(/^https:\/\/www\./i, 'https://').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
/** Lien connu mort (liens-morts.json), avec ou sans « www. » : pour les liens des lieux (hermitagehotel.com/gustave). */
export const lienMortConnu = (u, morts = liensMorts()) => estMort(u, morts);

// --- Liens inventés (08/12/2026, panel tour 2 : songkick.com/events/32456789-frigo-16-le-109-2 menait à un concert aux
// États-Unis) -------------------------------------------------------------------------------------------------------------
// Agrégateurs de concerts étrangers : jamais une billetterie (Songkick), ou seulement si l'adresse nomme la soirée.
const JAMAIS_BILLETTERIE = /(^|\.)songkick\.com$/i;
const AGREGATEUR_ETRANGER = /(^|\.)(bandsintown\.com|jambase\.com|concertful\.com|setlist\.fm|last\.fm|eventful\.com|evvnt\.com|stay22\.com|allevents\.in|everfest\.com|concertarchives\.org)$/i;
const hote = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
/** Identifiant visiblement fabriqué : suite de chiffres (« 32456789 », « 123456 »), chiffre répété (« 000000 »). */
export function identifiantFabrique(u) {
  let chemin = ''; try { chemin = new URL(u).pathname; } catch { return false; }
  for (const m of chemin.matchAll(/\d{6,}/g)) {
    const d = m[0];
    if (/(\d)\1{4,}/.test(d)) return true;
    let monte = 1, descend = 1;
    for (let i = 1; i < d.length; i++) {
      monte = +d[i] === +d[i - 1] + 1 ? monte + 1 : 1; descend = +d[i] === +d[i - 1] - 1 ? descend + 1 : 1;
      if (monte >= 5 || descend >= 5) return true;
    }
  }
  return false;
}
/** Lien de billetterie refusé : Songkick, identifiant fabriqué, agrégateur étranger qui ne nomme pas la soirée. */
export function lienInvente(u, e = {}) {
  const h = hote(u); if (!h) return false;
  if (JAMAIS_BILLETTERIE.test(h) || identifiantFabrique(u)) return true;
  if (AGREGATEUR_ETRANGER.test(h) && e.name) { // sans nom de soirée (comparateur), on ne juge pas
    const nom = motsSignif(`${e.name || ''}`), chemin = sansAccent(decodeURIComponent(String(u).replace(/^https?:\/\/[^/]+/, ''))).split(/[^a-z0-9]+/);
    return ![...nom].some((w) => w.length >= 4 && chemin.includes(w));
  }
  return false;
}

const MOIS_MOTS = new Set(Object.keys(MOIS));
const MOTS_VIDES = new Set(['billet', 'billets', 'tickets', 'ticket', 'event', 'events', 'evenement', 'soiree', 'party', 'night', 'club', 'live', 'with', 'avec', 'the', 'and', 'les', 'des', 'nice', 'cannes', 'monaco', 'toulon', 'antibes', 'france', 'concert', 'presente', 'presents', '2026', '2027']);
// Mots d'un titre générique (« Nouvel An 2027 », « Réveillon », « Grande soirée du Nouvel An ») : ils ne désignent pas une soirée
// précise, donc ils ne suffisent jamais à dire que deux annonces (ou une annonce et une offre) parlent de la même soirée.
export const MOTS_GENERIQUES = new Set(['nouvel', 'an', 'nouvelan', 'reveillon', 'saint', 'sylvestre', 'nye', 'new', 'year', 'years', 'eve', 'fete', 'grande', 'grand', 'nuit', 'soiree', 'soirees', 'party', 'night', 'noel', 'christmas', 'xmas', 'halloween', 'celebration', 'special', 'speciale', 'edition', 'gala', 'diner', 'decembre', 'janvier', 'fevrier', 'happy', 'bonne', 'annee', 'the', 'and', 'des', 'les', 'une', 'evening', 'dinner', 'menu', 'concert', 'ou', 'sortir', 'reveillons']);
// Panel tour 14 (09/12/2026 : /zh/nouvel-an/ affichait « Réveillon du Nouvel An » 10 fois et « Le nouvel an des Frenchy ») : les
// noms de soirée restent tels quels, sauf les titres génériques en français, traduits ici à la main (jamais par l'IA). Clé :
// titre sans accent ni ponctuation. Mêmes traductions que contenus/traductions.json pour les titres déjà relus au tour 13.
const TITRES_TRADUITS = {
  'reveillon du nouvel an': { en: "New Year's Eve party", it: 'Veglione di Capodanno', es: 'Fiesta de Nochevieja', zh: '跨年夜派对', ar: 'سهرة رأس السنة' },
  'soiree du nouvel an': { en: "New Year's Eve party", it: 'Festa di Capodanno', es: 'Fiesta de Año Nuevo', zh: '新年派对', ar: 'حفلة رأس السنة' },
  'nouvel an 2027': { en: 'New Year 2027', it: 'Capodanno 2027', es: 'Año Nuevo 2027', zh: '2027 新年', ar: 'رأس السنة 2027' },
  'reveillon de la saint sylvestre': { en: "New Year's Eve celebration", it: 'Veglione di San Silvestro', es: 'Nochevieja', zh: '跨年夜庆祝', ar: 'سهرة ليلة رأس السنة' },
  'grande soiree du nouvel an 2027': { en: "Big New Year's Eve party 2027", it: 'Grande festa di Capodanno 2027', es: 'Gran fiesta de Año Nuevo 2027', zh: '2027 跨年盛大派对', ar: 'حفلة رأس السنة الكبرى 2027' },
  'le nouvel an des frenchy': { en: "Frenchy New Year's Eve", it: 'Il Capodanno dei Frenchy', es: 'La Nochevieja de los Frenchy', zh: 'Frenchy 跨年夜', ar: 'سهرة رأس السنة مع Frenchy' },  // Panel tour 15 (lot données) : titres des fêtes de fin d'année encore en français dans les suggestions de recherche (跨年).
  'nouvel an je dis techno after': { en: "New Year's Eve: Je Dis Techno + After", it: 'Capodanno: Je Dis Techno + After', es: 'Nochevieja: Je Dis Techno + After', zh: '跨年夜：Je Dis Techno + After', ar: 'رأس السنة: Je Dis Techno + After' },
  'fete de la saint sylvestre drone show nuit du nouvel an sur la croisette': { en: "New Year's Eve: drone show and New Year's night on the Croisette", it: 'San Silvestro: spettacolo di droni e notte di Capodanno sulla Croisette', es: 'Nochevieja: espectáculo de drones y noche de Año Nuevo en la Croisette', zh: '跨年夜：无人机表演与克鲁瓦塞特大道跨年之夜', ar: 'ليلة رأس السنة: عرض طائرات مسيّرة وسهرة على الكروازيت' },
  'fete de la saint sylvestre drone show nuit du nouvel an': { en: "New Year's Eve: drone show and New Year's night", it: 'San Silvestro: spettacolo di droni e notte di Capodanno', es: 'Nochevieja: espectáculo de drones y noche de Año Nuevo', zh: '跨年夜：无人机表演与跨年之夜', ar: 'ليلة رأس السنة: عرض طائرات مسيّرة وسهرة رأس السنة' },
  'la grande nuit de la saint sylvestre sur le port de saint tropez': { en: "The big New Year's Eve night on the port of Saint-Tropez", it: 'La grande notte di San Silvestro al porto di Saint-Tropez', es: 'La gran noche de Nochevieja en el puerto de Saint-Tropez', zh: '圣特罗佩港跨年之夜', ar: 'ليلة رأس السنة الكبرى في ميناء سان تروبيه' },
  'nouvel an ininterrompu': { en: "Non-stop New Year's Eve", it: 'Capodanno senza sosta', es: 'Nochevieja sin parar', zh: '不间断跨年夜', ar: 'رأس السنة بلا توقف' },
  'kids party de noel': { en: 'Christmas kids party', it: 'Festa di Natale per bambini', es: 'Fiesta de Navidad para niños', zh: '儿童圣诞派对', ar: 'حفلة عيد الميلاد للأطفال' },
  'electro party dj de noel': { en: 'Christmas DJ electro party', it: 'Electro party di Natale con DJ', es: 'Fiesta electro de Navidad con DJ', zh: '圣诞 DJ 电子派对', ar: 'حفلة إلكترو مع دي جي بمناسبة عيد الميلاد' },
};
// Gabarit (panel tour 15) : « Nouvel An : X », « Réveillon : X » → préfixe traduit, la suite (nom propre) telle quelle.
const PREFIXES_FETE = [[/^(?:nouvel an|reveillon(?: du nouvel an)?|saint[- ]sylvestre)\s*[:–—-]\s*/i, { en: "New Year's Eve: ", it: 'Capodanno: ', es: 'Nochevieja: ', zh: '跨年夜：', ar: 'رأس السنة: ' }]];
const gabaritFete = (nom, lang) => { const n = String(nom ?? ''); const b = sansAccent(n); for (const [re, t] of PREFIXES_FETE) { const m = b.match(re); if (m && t[lang] && n.length > m[0].length) return t[lang] + n.slice(m[0].length).trim(); } return ''; };
const cleTitre = (t) => sansAccent(String(t ?? '')).replace(/[^a-z0-9]+/g, ' ').trim();
/** Nom affiché d'une soirée dans une langue : traduction à la main d'un titre générique français, sinon le nom tel quel. */
export const titreTraduit = (nom, lang = 'fr') => (lang === 'fr' ? nom : TITRES_TRADUITS[cleTitre(nom)]?.[lang] || gabaritFete(nom, lang) || nom);
/** Titre générique : aucun mot propre à la soirée une fois les mots de fête, de date et de lieu retirés. */
export function titreGenerique(nom, lieu = '') {
  const l = new Set(sansAccent(lieu).split(/[^a-z0-9]+/));
  return ![...sansAccent(nom).split(/[^a-z0-9]+/)].some((w) => w.length >= 3 && !MOTS_GENERIQUES.has(w) && !/^\d+$/.test(w) && !l.has(w) && !MOTS_VIDES.has(w));
}
const motsSignif = (s) => new Set(sansAccent(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !MOTS_VIDES.has(w) && !/^\d+$/.test(w)));
/** Morceau « nom de l'événement » d'une adresse de billetterie (sinon null : on ne juge pas). */
function slugEvenement(u) {
  const m = String(u || '').match(/shotgun\.live\/(?:[a-z]{2}\/)?events?\/([a-z0-9-]+)|ticketmaster\.[a-z.]+\/.*manifestation\/([a-z0-9-]+?)-billet|eventbrite\.[a-z.]+\/e\/([a-z0-9-]+?)-(?:tickets|billets)-\d|dice\.fm\/event\/[a-z0-9]+-([a-z0-9-]+)|xceed\.me\/.*\/event\/([a-z0-9-]+)|\/evenements?\/([a-z0-9-]+)|\/events?\/([a-z0-9-]+(?:\/[a-z][a-z0-9-]+)?)/i);
  return m ? m.slice(1).find(Boolean)?.replace(/\//g, '-') : null;
}
/** L'offre vend une autre soirée : son adresse nomme d'autres artistes et aucun mot du nom de la soirée. */
export function offreAutreSoiree(o, e) {
  const s = slugEvenement(o.url); if (!s) return false;
  const lieu = motsSignif(`${e.venue || ''} ${e.city || ''}`);
  const reste = [...motsSignif(s.replace(/-/g, ' '))].filter((w) => !lieu.has(w) && !/^\d/.test(w));
  if (!reste.length) return false;
  const nom = new Set([...motsSignif(`${e.name || ''} ${(e.artistes || []).join(' ')}`)].filter((w) => !MOTS_GENERIQUES.has(w)));
  const propres = reste.filter((w) => !MOTS_GENERIQUES.has(w) && !MOIS_MOTS.has(w));
  // Titre générique (« Nouvel An 2027 ») : l'offre est d'une autre soirée dès que son adresse nomme autre chose (« le-mas-d-hiver »).
  if (!nom.size) return propres.length > 0;
  if (!propres.length) return false;
  return !reste.some((w) => nom.has(w) || [...nom].some((n) => n.length >= 5 && (n.startsWith(w) || w.startsWith(n))));
}

/** Liens de la soirée : générique, mort ou d'une autre soirée = retiré ; le lien principal devient la première offre exacte, sinon rien. */
export function liensPropres(e, morts = liensMorts()) {
  const bon = (u) => /^https?:\/\//.test(u || '') && !lienGenerique(u) && !estMort(u, morts) && !lienInvente(u, e);
  const offres = (e.offres || []).filter((o) => bon(o.url) && !offreAutreSoiree(o, e));
  const retires = (e.offres || []).length - offres.length;
  let url = e.url;
  if (url && (!bon(url) || offreAutreSoiree({ url }, e))) url = offres[0]?.url || (bon(e.lien_verifie) ? e.lien_verifie : '');
  const lien_verifie = e.lien_verifie && !bon(e.lien_verifie) ? (url || '') : e.lien_verifie;
  if (url === e.url && !retires && lien_verifie === e.lien_verifie) return e;
  // 08/12/2026 (panel tour 7 : Kosma 31/12 « dès 12,99 € » avec un bouton vers Instagram) : un prix qui venait seulement d'un
  // lien retiré (page ville Shotgun, offre d'une autre soirée) n'est pas sourcé pour cette soirée : retiré, sauf s'il est
  // aussi écrit dans le texte de la soirée ou donné par une offre gardée.
  const prixRetire = (() => {
    if (!(typeof e.price === 'number' && e.price > 0)) return false;
    const egal = (p) => typeof p === 'number' && Math.abs(p - e.price) < 0.01;
    if (offres.some((o) => egal(o.prix))) return false;
    // 09/12/2026 (panel tour 10 : réveillon de La Chapa sans prix, 50 € sur sa page Eventbrite) : le prix lu sur la page de la
    // billetterie elle-même (source autre que la recherche web, lien gardé) est sourcé, même si une offre au même prix est retirée.
    if (url === e.url && e.source && e.source !== 'web' && !e.manuel && bon(e.url)) return false;
    const deRetire = (e.offres || []).some((o) => !offres.includes(o) && egal(o.prix)) || (url !== e.url && (!offres.length || (e.offres || []).some((o) => o.url === e.url && egal(o.prix))));
    if (!deRetire) return false;
    const ecrit = String(e.price).replace('.', '[.,]');
    return !new RegExp(`(?<![\\d.,])${ecrit}0?\\s*(?:€|euros?\\b|eur\\b)`, 'i').test(`${e.description || ''} ${e.accroche || ''}`);
  })();
  // Panel tour 20 (lot données) : Aztek x Club Sonore, Nouvel An Je Dis Techno : le seul lien était une page générale (page
  // d'organisateur ou de ville Shotgun), retirée comme bouton ; la fiche perdait aussi « Infos relevées sur… ». La page où les infos
  // ont été lues reste la source affichée (`source_page`), jamais un bouton « Billets ». Jamais un lien mort ni inventé.
  const sourcePage = !url && !e.source_page ? [e.url, e.lien_verifie].find((u) => /^https:\/\/[^\s"<>]+\/[^\s"<>]+$/.test(u || '') && lienGenerique(u) && !ACCUEIL.test(u) && !PAGE_RECHERCHE.test(u) && !estMort(u, morts) && !lienInvente(u, e)) : '';
  const orga = organisateurDuLien(e);
  return { ...e, url, ...(e.offres ? { offres } : {}), ...(e.lien_verifie !== undefined ? { lien_verifie } : {}), ...(prixRetire ? { price: null, _prix_sans_source: e.price } : {}), ...(sourcePage ? { source_page: sourcePage } : {}), ...orga, _lien_retire: (e.url !== url ? [e.url] : []).concat(retires ? ['offres'] : []) };
}

// Panel tour 20 (lot données) : page d'organisateur Shotgun donnée comme lien de la soirée (« shotgun.live/fr/organizers/club-sonore »)
// dont l'adresse reprend des mots du titre (« Aztek X Club Sonore X Playa Chica ») : la billetterie nomme cet organisateur. Il est
// crédité tel qu'écrit dans le titre (« Club Sonore »), et sa page gardée comme billetterie de l'organisateur. Rien si l'adresse ne
// correspond pas exactement à une suite de mots du titre, ni si la soirée a déjà un organisateur.
const PAGE_ORGA_SHOTGUN = /^https:\/\/(?:www\.)?shotgun\.live\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?organizers\/([a-z0-9-]{3,60})\/?$/i;
export function organisateurDuLien(e = {}) {
  if (e.organisateur || e.manuel) return {};
  const cle = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  for (const u of [e.url, e.lien_verifie, ...(e.offres || []).map((o) => o?.url)]) {
    const m = PAGE_ORGA_SHOTGUN.exec(String(u || '')); if (!m) continue;
    const slug = cle(m[1]); if (slug.length < 4) continue;
    const mots = String(e.name || '').split(/\s+/).filter(Boolean);
    for (let i = 0; i < mots.length; i++) for (let j = i + 1; j <= Math.min(mots.length, i + 5); j++) {
      const nom = mots.slice(i, j).join(' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      if (cle(nom) === slug) return { organisateur: nom, ...(e.billetterie_organisateur ? {} : { billetterie_organisateur: { url: u, compte: '' } }) };
    }
  }
  return {};
}

// Panel tour 11 (09/12/2026) : une soirée dont la seule source est morte ou fausse disparaît. Source morte = adresse ou domaine
// de liens-morts.json (lien d'origine, lien vérifié, offre ou site cité comme source). La soirée reste si une autre source
// vivante la donne : lien exact gardé, offre gardée, publication Instagram, ou autre site source (jamais teufyparty.com).
const hoteSource = (x) => { const s = String(x || '').trim(); if (!s) return ''; return hote(/^https?:\/\//i.test(s) ? s : /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/|$)/i.test(s) ? `https://${s}` : ''); };
export function sourceMorte(e0, e = e0, morts = liensMorts()) {
  const liens = [e0.url, e0.lien_verifie, ...(e0.offres || []).map((o) => o?.url)].filter((u) => /^https?:\/\//i.test(u || ''));
  const sites = [e0.source_site, ...(Array.isArray(e0.sources_sites) ? e0.sources_sites : [])].map(hoteSource).filter(Boolean);
  const mort = liens.some((u) => estMort(u, morts)) || sites.some((h) => morts.has(`domaine:${h}`));
  if (!mort) return false;
  if (e.url || (e.offres || []).length) return false;
  if (liens.some((u) => /instagram\.com\/(?:[a-z0-9._]+\/)?(?:p|reel|reels|tv)\//i.test(u) && !estMort(u, morts))) return false;
  // Autre source nommée (texte sans domaine : « Instagram », « Shotgun ») ou domaine vivant qui n'est pas Teufy.
  const autres = [e0.source_site, ...(Array.isArray(e0.sources_sites) ? e0.sources_sites : [])].filter(Boolean).filter((x) => {
    const h = hoteSource(x); if (h) return !morts.has(`domaine:${h}`) && !/teufyparty\.com$/.test(h);
    return !/^(?:web|recherche)$/i.test(String(x).trim());
  });
  return !autres.length;
}

// Panel tour 11 (09/12/2026) : 4 soirées retirées « l'affiche montre une autre date » à tort. La lecture d'affiche (IA) écrit
// parfois la date à l'envers (« 10.12 » rendu 2026-10-12 pour Je-Dis-Techno, un jeudi 10 décembre), devine l'année (« 2027 » du
// titre CARIBBEAN ROYAL 2027 pour le 31/12/2026), rend une période (« Fréjus vive Noël », 5/12 au 2/1, qui contient l'Électro
// Party du 19/12) ou une date illisible sur une affiche du Nouvel An (After NYE du 1/1). Aucun de ces cas ne contredit la soirée.
const jourMs = (d) => Date.parse(`${d}T12:00:00Z`);
/** La date lue sur l'affiche peut être celle de la soirée (± 1 jour), jour et mois inversés ou année devinée (2026 / 2027). */
export function dateLueCompatible(jour, d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour || '') || !/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return false;
  const proche = (x) => Math.abs(jourMs(x) - jourMs(jour)) <= 864e5;
  const [a, m, j] = d.split('-'), annee = jour.slice(0, 4);
  const variantes = [d, +j <= 12 ? `${a}-${j}-${m}` : ''];
  // Année devinée par la lecture (consigne : « 2026 ou 2027 si elle n'est pas écrite ») ; jamais une autre année (affiche 2025).
  if (/^202[67]$/.test(a) && a !== annee) variantes.push(`${annee}-${m}-${j}`, +j <= 12 ? `${annee}-${j}-${m}` : '');
  return variantes.filter(Boolean).some((x) => !isNaN(jourMs(x)) && proche(x));
}
/** Deux dates lues = une période (début, fin de 62 jours au plus) qui contient la soirée. */
export function dansPeriodeLue(jour, dates = []) {
  const l = dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if (l.length !== 2) return false;
  const [a, b] = l.map(jourMs), x = jourMs(jour);
  return b > a && b - a <= 62 * 864e5 && x >= a && x <= b;
}
/** Affiche du Nouvel An (titre lu) pour une soirée du 31/12 ou du 1/1 : sa date ne peut être que cette nuit-là. */
export const afficheNouvelAn = (jour, lu = {}) => /-(?:12-31|01-01)$/.test(jour || '') && /nouvel\W*an|\bnye\b|new\W*year|r[ée]veillon|saint\W*sylvestre/i.test(sansAccent([lu.titre, ...(lu.artistes || [])].join(' ')));
/** Rien dans les dates lues ne contredit la soirée (règle commune au site et aux contrôles). */
export const datesLuesCompatibles = (jour, lu = {}) => { const dates = (lu.dates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)); return !dates.length || dates.some((d) => dateLueCompatible(jour, d)) || dansPeriodeLue(jour, dates) || afficheNouvelAn(jour, lu); };

// --- Doublons -----------------------------------------------------------------------------------------------------------
const heureParis = (t) => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t)).replace(':', '');
const nomCle = (s) => sansAccent(s).replace(/[^a-z0-9]+/g, ' ').trim();
const rangSource = (e) => (/instagram\.com/.test(e.url || '') || /instagram/i.test(e.source_site || '') ? 1 : 0);

/** Même lieu, ou lieu inconnu d'un côté (mots du lieu, sans « le », « club », la ville…). */
function memeLieu(a, b) {
  const mots = (x) => new Set(sansAccent(x).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !/^(les|club|bar|the|nice|cannes|monaco|toulon|antibes)$/.test(w)));
  const A = mots(a.venue), B = mots(b.venue);
  if (!A.size || !B.size) return true;
  return [...A].some((w) => B.has(w));
}
/** Même lieu, NOMMÉ des deux côtés (mots du lieu en commun ; un lieu vide ne compte pas). */
function memeLieuNomme(a, b) {
  const mots = (x) => new Set(sansAccent(x).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !/^(les|club|bar|the|nice|cannes|monaco|toulon|antibes)$/.test(w)));
  const A = mots(a.venue), B = mots(b.venue);
  return A.size > 0 && B.size > 0 && [...A].some((w) => B.has(w));
}
const cleJourParis = (t) => (Number.isFinite(t) ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t)) : '');
/** Panel tour 18 (lot données) : champ que la fusion ne recopie jamais d'une autre source. Une saisie de l'équipe sans prix ni
 *  heure (« pas encore annoncés ») n'en reçoit pas d'une autre annonce, et une soirée sans heure de début ne reçoit jamais
 *  d'heure de fin (« – 05h00 » seul). Règle commune à toutes les fusions (src/qualite-soirees.mjs, src/filtre-agenda.mjs). */
export function champSansSource(k, garde, autre = {}) {
  if (k === 'heure_inconnue') return true;
  if (/^(end|fin)$/.test(k) && (garde.heure_inconnue === true || autre.heure_inconnue === true)) return true;
  if (/^(price|prix|prix_groupe|prix_sur_place)$/.test(k) && garde.manuel && !autre.manuel) return true;
  return false;
}
/** Même soirée lue sans heure (0 h 00, post Instagram) et avec son heure (billetterie), même ville, 2 mots du nom en commun. */
export function fusionnerSansHeure(events) {
  const out = [...events];
  const avecHeure = (g) => Date.parse(g.start) && heureParis(Date.parse(g.start)) !== 0 && g.heure_inconnue !== true;
  for (const e of events) {
    const t = Date.parse(e.start); if (!t || (heureParis(t) !== 0 && e.heure_inconnue !== true)) continue;
    // Panel tour 3 (08/12/2026) : deux mots propres à la soirée (jamais « nouvel », « réveillon », « grande »…) et le même lieu
    // (ou un lieu inconnu d'un côté), ou trois mots propres en commun (« Hard Industrial Techno – BEFORE - L'Antre » puis
    // « … – Kosma Full Night ») ; sinon deux réveillons de la même ville se mêlaient (heure, prix et lien de l'autre).
    const m = new Set([...motsSignif(e.name)].filter((w) => !MOTS_GENERIQUES.has(w)));
    let autre = out.find((g) => g !== e && avecHeure(g) && Math.abs(Date.parse(g.start) - t) < 24 * 3600e3
      && nomCle(g.city) === nomCle(e.city) && (n => n >= 3 || (n >= 2 && memeLieu(g, e)))([...motsSignif(g.name)].filter((w) => m.has(w)).length));
    // 09/12/2026 (panel tour 8) : « Nouvel An 2027 » du High Club (post Instagram, sans heure ni lien) et sa billetterie Xceed
    // (« NEW YEAR FAST PASS HIGH CLUB », 23 h, même nuit) restaient deux fiches, la première sans bouton Billets. Un titre fait
    // seulement de mots génériques (« Nouvel An 2027 », « Réveillon ») sans heure = LA soirée de ce lieu cette nuit-là, s'il n'y
    // en a qu'une, au même lieu nommé des deux côtés (jamais un lieu inconnu).
    if (!autre && !m.size && e.venue && !e.url && !(e.offres || []).length) {
      const memes = out.filter((g) => g !== e && avecHeure(g) && g.venue && nomCle(g.city) === nomCle(e.city) && cleJourParis(Date.parse(g.start) - 6 * 3600e3) === cleJourParis(t - 6 * 3600e3) && memeLieuNomme(g, e));
      if (memes.length === 1) autre = memes[0];
    }
    if (!autre || rangSource(autre) > rangSource(e)) continue;
    for (const [k, v] of Object.entries(e)) if (v && !champSansSource(k, autre, e) && (autre[k] == null || autre[k] === '')) autre[k] = v;
    (autre.doublons ||= []).push(e.url || e.name);
    out.splice(out.indexOf(e), 1);
  }
  return out;
}

/** Même annonce sur plusieurs dates : même titre ET même lieu (liens différents permis : « Riviera Bar Crawl » ×3 sur Eventbrite).
 *  Jamais deux lieux ni deux titres différents (panel tour 2 : « Nouvel An 2027 » du High Club mêlé au Mas d'Hiver et à The Place).
 *  Une carte, la prochaine date, les autres à part. */
export function regrouperRepetitions(events, now = Date.now()) {
  const groupes = new Map();
  for (const e of events) {
    const k = nomCle(e.name) && nomCle(e.venue) && Date.parse(e.start) ? `${nomCle(e.name)}|${nomCle(e.venue)}|${nomCle(e.city)}` : null;
    if (!k) { groupes.set(Symbol('seul'), [e]); continue; }
    (groupes.get(k) || groupes.set(k, []).get(k)).push(e);
  }
  const out = [];
  for (const g of groupes.values()) {
    // Même nuit (deux annonces de la même soirée) : ce n'est pas une répétition, la fusion des doublons s'en charge ailleurs.
    if (g.length === 1 || new Set(g.map((x) => String(x.start).slice(0, 10))).size < g.length) { out.push(...g); continue; }
    const tri = [...g].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    const premier = tri.find((x) => Date.parse(x.start) > now - 6 * 3600e3) || tri[0];
    // Une « autre date » à plus de 90 jours (CARIBBEAN ROYAL 2027 le 31/12/2026 et le 31/12/2027) n'est pas une série : à part.
    const proches = tri.filter((x) => x !== premier && Math.abs(Date.parse(x.start) - Date.parse(premier.start)) <= 90 * 864e5);
    out.push(proches.length ? { ...premier, autres_dates: proches.map((x) => x.start) } : premier, ...tri.filter((x) => x !== premier && !proches.includes(x)));
  }
  return out;
}

// --- Artistes du titre (panel tour 3, 08/12/2026) ---------------------------------------------------------------------
// Le nettoyage des faux artistes (tour 2) a aussi fait disparaître les vrais : Cerrone, Brodinski, Mungo's Hi Fi, Pony Pony
// Run Run n'avaient plus de page (leurs soirées n'avaient pas de champ `artistes`, et la lecture par l'IA n'avait rien rendu).
// Ici, sans IA et sans rien deviner : seuls les noms que le titre présente comme la tête d'affiche, dans une tournure sans
// ambiguïté, deviennent des artistes. pasUnArtiste garde le dernier mot (organisation, lieu, marque, citation).
const MOTS_SOIREE = /\b(?:soir[ée]es?|party|parties|night|nuit|nouvel|an|reveillon|r[ée]veillon|nye|new|year'?s?|eve|celebration|f[eê]te|festival|edition|[ée]dition|session|closing|opening|after|before|afterwork|anniversaire|birthday|noel|no[eë]l|christmas|xmas|halloween|gala|brunch|apero|ap[ée]ro|tournee|tourn[ée]e|bar crawl|crawl|club|clubbing|techno|tekno|house|disco|rap|afro|shatta|latino|reggaeton|karaok[ée]|blind test|quiz|compil|hits|tribute|hommage|years|annees|ann[ée]es|special|sp[ée]ciale?|presente|pr[ée]sente|invite|takeover|showcase|release|dj set|open air|rave|edition|vol|chapitre|chapter|episode|[ée]pisode|friends|guests?|invit[ée]s?|crew|collectif|tour)\b/i;
const sansAcc = (x) => sansAccent(x).replace(/[^a-z0-9]+/g, ' ').trim();
/** Nom plausible d'artiste : court, sans chiffre de date, sans mot de soirée, pas le lieu. */
function nomArtistePlausible(n, e) {
  const x = String(n || '').replace(/\s+/g, ' ').replace(/^[\s,:;|·-]+|[\s,:;|·-]+$/g, '').trim();
  if (x.length < 2 || x.length > 40 || x.split(' ').length > 5) return '';
  if (/\d{3,}|[@#|]|https?:/i.test(x) || MOTS_SOIREE.test(sansAccent(x)) || titreGenerique(x)) return '';
  const lieu = sansAcc(e.venue), cle = sansAcc(x);
  if (!cle || (lieu && (lieu === cle || lieu.includes(cle) || cle.includes(lieu)))) return '';
  if (exclus().has(cleArtiste(x))) return '';
  // Le texte en fait un concept, une soirée ou un collectif (« la soirée Kompa Raboday », « son concept Take Control »,
  // « les collectifs Aztek et Club Sonore ») : pas un artiste.
  const nr = cle.replace(/ /g, '\\W+');
  if (new RegExp(`\\b(?:soir[ée]es?|concept|collectifs?|crew|label|association|organisateurs?|soiree)\\W+(?:[a-z]+\\W+){0,1}${nr}\\b`, 'i').test(sansAccent(`${e.description || ''} ${e.accroche || ''}`))) return '';
  return pasUnArtiste(x, e) ? '' : x;
}
let EXCLUS;
function exclus() { return (EXCLUS ??= new Set((lire('contenus/artistes-exclus.json', { noms: [] }).noms || []).map(cleArtiste))); }
// Comptes Instagram d'artistes déjà vérifiés (outils/artistes-insta.mjs) : un titre qui est exactement l'un de ces noms est un artiste.
let INSTA_ARTISTES;
const cleArtiste = (n) => sansAccent(n).replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function artistesInsta() { return (INSTA_ARTISTES ??= new Map(Object.entries(lire('contenus/artistes-insta.json', {})).filter(([, x]) => x?.nom).map(([k, x]) => [cleArtiste(x.nom) || k, x.nom]))); }
/** Le texte présente ce nom comme celui qui joue (« X ouvre l'after avec un set », « DJ X », « X en live »). */
function joueDansTexte(nom, e) {
  const t = sansAccent(`${e.description || ''} ${e.accroche || ''}`), n = sansAcc(nom).replace(/ /g, '\\W+');
  if (!n) return false;
  // Dans la même phrase seulement (« la soirée Kompa Raboday. Aux platines, DJ … » ne fait pas de Kompa Raboday un DJ).
  const mot = "[\\w'’-]+[^\\w.!?…]+";
  return new RegExp(`(?:\\bdjs?|aux platines|line.?up|\\bavec|\\bfeat|\\bb2b|(?:after|set|live|concert|mix) de)[^\\w.!?…]+(?:${mot}){0,2}${n}\\b|\\b${n}[^\\w.!?…]+(?:${mot}){0,6}(?:aux platines|en live|en concert|sur sc[eè]ne|mixe|un set|son set|dj set|b2b)`, 'i').test(t);
}
/**
 * Artistes que le titre présente lui-même, sans IA : « BRODINSKI (+ Tobhi TM & Friends) », « New Year Celebration with
 * Cerrone », « Cerrone X Jimmy'Z MC » (le lieu après « x »), « PONY PONY RUN RUN / ALASTAIR LANE en concert »,
 * « Pony Pony Run Run Live », « Brodinski + Tobhi + Friends » ; titre fait du seul nom (« Mungo's Hi Fi », « DÏDJØK ») quand un
 * compte d'artiste vérifié porte ce nom ou que le texte dit qu'il joue. Rien pour « La compil' Hits 90s 2000s », « Nouvel An 2027 ».
 */
export function artistesDuTitre(e) {
  const titre = String(e.name || '').replace(/\s+/g, ' ').trim(); if (!titre) return [];
  const noms = [];
  const garder = (n) => { const x = nomArtistePlausible(n, e); if (x && !noms.some((y) => sansAcc(y) === sansAcc(x))) noms.push(x); };
  let m;
  // « X (+ invités) » : la tête d'affiche avant la parenthèse des premières parties.
  if ((m = titre.match(/^([^()]+?)\s*\(\s*\+/))) {
    garder(m[1]);
    // Tour 7 (08/12/2026) : « BRODINSKI (+ Tobhi TM & Friends / Lariate Club) » n'affichait que Brodinski : les invités nommés
    // dans la parenthèse sont aussi sur l'affiche (« Friends », un club ou un collectif ne sont pas des artistes).
    const p = titre.match(/\(\s*\+\s*([^)]+)\)/);
    if (p) for (const x of p[1].split(/\s*(?:&|\/|,|\+|\band\b|\bet\b)\s*/i)) if (!/^(?:friends?|guests?|invit[ée]s?|amis|more|surprises?|special guests?)$/i.test(x.trim())) garder(x);
  }
  // « … with X » / « … avec X » / « … feat. X » en fin de titre.
  if ((m = titre.match(/\b(?:with|avec|feat\.?|ft\.?)\s+([^()\-–|@:/+]+?)\s*(?:$|[-–|@(])/i))) garder(m[1]);
  // « X x Lieu » : l'autre côté nomme le lieu de la soirée.
  if ((titre.match(/\s[xX×]\s/g) || []).length === 1 && (m = titre.match(/^([^()\-–|@:/+]+?)\s+[xX×]\s+([^()\-–|@:/+]+)/))) {
    const lieu = new Set(sansAcc(e.venue).split(' ').filter((w) => w.length >= 3));
    if (sansAcc(m[2]).split(' ').some((w) => w.length >= 3 && lieu.has(w))) garder(m[1]);
  }
  // « X / Y en concert », « X en concert », « X Live », « X en live ».
  if ((m = titre.match(/^(.+?)\s+(?:en concert|in concert|en live|live|\(live\))$/i))) for (const x of m[1].split(/\s+\/\s+|\s+&\s+|\s*,\s*/)) garder(x);
  // « X + Y + Friends » (affiche sans autre mot) : chaque nom.
  if (!noms.length && /\s\+\s/.test(titre) && !/[()]/.test(titre)) for (const x of titre.split(/\s+\+\s+/)) garder(x);
  // Titre fait du seul nom.
  if (!noms.length && titre.split(' ').length <= 4) {
    const insta = artistesInsta().get(cleArtiste(titre));
    if (insta) garder(insta);
    // « Tiwayo et Betsy Rose » : chaque nom, s'il est présenté comme jouant.
    else for (const x of titre.split(/\s+(?:et|and|&)\s+|\s+\/\s+/i)) if (joueDansTexte(x, e)) garder(x);
  }
  return noms.slice(0, 4);
}

// --- Lieux (08/12/2026, panel tour 6) ----------------------------------------------------------------------------------
// L'Antre écrit de 5 façons (« L’Antre », « L'Antre – 22 bis rue Benoît Bunico – 06300 Vieux-Nice », « L'Antre Bar Electro Bar à
// Cocktails », « BEFORE - L’Antre »…), Wado X L'Antre 2 placé ~900 m plus loin (autre nom, autre point), IPN affiché
// « 23 Cours Sextius, 13100 Aix-en-Provence ». Un seul nom par lieu : adresse et ville sorties du nom (l'adresse va dans
// `address` si elle manque), « BEFORE - » retiré, variantes ramenées au nom connu (annuaire OpenStreetMap, lieux vérifiés, ou
// l'écriture la plus fréquente). Un nom n'est jamais inventé : une adresse seule reste une adresse, sauf si le texte de la
// soirée nomme le club (« le club IPN »).
const RE_ADRESSE = /^\s*\d{1,4}\s*(?:bis|ter)?\s*,?\s*(?:rue|av(?:enue)?\.?|boulevard|bd|cours|place|pl\.|quai|chemin|route|all[ée]e|impasse|promenade|esplanade|traverse|mont[ée]e)\b|\b\d{5}\b/i;
const MOTS_VIDES_LIEU = new Set(['le', 'la', 'les', 'l', 'the', 'club', 'bar', 'pub', 'de', 'du', 'des', 'd', 'a', 'au']);
const motsDuLieu = (x, ville = '') => {
  const v = new Set(sansAccent(ville).split(/[^a-z0-9]+/).filter((w) => w.length >= 3));
  return sansAccent(x).replace(/['’]/g, ' ').split(/[^a-z0-9]+/).filter((w) => w && !MOTS_VIDES_LIEU.has(w) && !v.has(w));
};
const cleDuLieu = (x, ville = '') => motsDuLieu(x, ville).join('');
const estVille = (x, ville = '') => { const n = sansAccent(x).replace(/[\s‑-]+/g, ' ').trim(); return VILLES_TITRE.test(n) || /^vieux nice$/.test(n) || (ville && n === sansAccent(ville).replace(/[\s‑-]+/g, ' ').trim()); };
const PLUSIEURS_LIEUX = /\s(?:&|et|x|\+)\s|\(|\//i;
// 09/12/2026 (panel tour 8) : Juan-les-Pins est un quartier d'Antibes (« Honey Club » à Juan-les-Pins et « HONEY CLUB » à
// Antibes) : même clé de ville pour le NOM du lieu seulement (la ville de la soirée ne change pas).
const VILLES_MEMES = { 'juan les pins': 'antibes' };
const villeDuLieu = (v) => { const n = sansAccent(v || '').replace(/[\s‑-]+/g, ' ').trim(); return VILLES_MEMES[n] || n; };
let LIEUX_CONNUS;
/** Annuaire : clé ville|lieu → nom ; `.dans` : clé ville|complexe → [clés des salles qu'il abrite] (« Frigo 16 », au sein du 109). */
function lieuxConnus() {
  if (LIEUX_CONNUS) return LIEUX_CONNUS;
  const m = new Map(); m.dans = new Map();
  for (const l of [...(lire('contenus/lieux-manuels.json', {}).lieux || []), ...(lire('contenus/lieux-osm.json', {}).lieux || [])]) {
    const k = `${villeDuLieu(l.ville)}|${cleDuLieu(l.nom, l.ville)}`;
    if (l.nom && cleDuLieu(l.nom, l.ville).length >= 3 && !m.has(k)) m.set(k, l.nom);
    if (l.nom && l.dans) { const kd = `${villeDuLieu(l.ville)}|${cleDuLieu(l.dans, l.ville)}`; m.dans.set(kd, [...(m.dans.get(kd) || []), { cle: k, nom: l.nom }]); }
  }
  return (LIEUX_CONNUS = m);
}
// « switch Club » : premier mot en minuscules alors que les suivants ont une capitale → capitale au premier mot (rien d'autre).
const premiereCapitale = (v) => (/^[a-zà-ÿ]/.test(v) && /\s[A-ZÀ-Ý]/.test(v) && !/^[a-z]+[A-Z]/.test(v) ? v[0].toUpperCase() + v.slice(1) : v);
const BRUIT_LIEU = /^(?:france|page officielle|official page|site officiel|official)$/i;
const PETITS_MOTS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'sur', 'au', 'aux', 'à', 'et', 'en']);
/** « 11 RUE LEOTARDI » → « 11 rue Leotardi » ; « Sur La Place De La Mairie De Frejus » → « Place de la Mairie de Frejus ». */
export function casseLieu(v) {
  let s = String(v || '').trim();
  const mots = s.split(/\s+/);
  const lettres = s.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (lettres.length >= 6 && lettres === lettres.toUpperCase() && RE_ADRESSE.test(s)) {
    s = mots.map((w, i) => { const l = w.toLowerCase(); return /^(?:rue|avenue|av\.?|boulevard|bd|chemin|route|place|quai|impasse|all[ée]e|cours|promenade|esplanade|traverse|corniche|plage)$/.test(l) || (i > 0 && PETITS_MOTS.has(l)) ? l : l.charAt(0).toUpperCase() + l.slice(1); }).join(' ');
  } else if (mots.length >= 4 && mots.every((w) => /^[A-ZÀ-Ý0-9]/.test(w)) && mots.some((w) => PETITS_MOTS.has(w.toLowerCase()))) {
    s = mots.map((w, i) => (i > 0 && PETITS_MOTS.has(w.toLowerCase()) ? w.toLowerCase() : w)).join(' ');
  }
  const sansSur = s.replace(/^sur\s+(?=(?:la|le|les|l['’])\s?)/i, '');
  return sansSur !== s ? sansSur.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : s;
}
/** Nom de lieu sans adresse, ville ni « BEFORE - » ; l'adresse retirée est rendue à part. */
export function lieuSansAdresse(e) {
  const v0 = String(e?.venue || '').replace(/\s+/g, ' ').trim();
  if (!v0) return { venue: v0, adresse: '' };
  const v = v0.replace(/^(?:before|after|warm.?up)\s*[-–—:]\s*/i, '').replace(/^(\d{1,4}(?:\s*(?:bis|ter))?)\s*,\s*/i, '$1 ');
  // 09/12/2026 (panel tour 10 : « 8 plage du Mourillon – France », « Hippodrome de la côte d'azur – Page officielle ») : le pays
  // et les mentions de la source ne sont pas des morceaux du nom du lieu.
  const morceaux = v.split(/\s+[–—-]\s+|\s*,\s*/).map((x) => x.trim()).filter((x) => x && !BRUIT_LIEU.test(x));
  const adresse = morceaux.filter((x) => RE_ADRESSE.test(x)).join(', ');
  const garde = morceaux.filter((x) => !RE_ADRESSE.test(x) && !estVille(x, e.city));
  if (garde.length) return { venue: casseLieu(garde.join(' – ')), adresse };
  // Adresse seule : le nom du club seulement s'il est écrit dans le texte de la soirée.
  const m = `${e.accroche || ''} ${e.description || ''}`.match(/\b(?:[Ll]e|[Dd]u|[Aa]u|[Dd]ans le) club ([A-Z0-9][\w’'-]{1,24}(?: [A-Z0-9][\w’'-]{1,24}){0,2})(?=[\s.,;:!?)]|$)/);
  if (m && !RE_ADRESSE.test(m[1]) && !estVille(m[1], e.city)) return { venue: m[1], adresse: adresse || v };
  // Adresse seule (« 11 RUE LEOTARDI, Nice ») : la rue, sans la ville ni le code postal, en casse normale ; rien n'est deviné.
  const rue = morceaux.filter((x) => RE_ADRESSE.test(x) && !/^\s*\d{5}\b/.test(x));
  if (rue.length && rue.join(', ') !== v) return { venue: casseLieu(rue.join(', ')), adresse: v };
  return { venue: casseLieu(v), adresse: '' };
}
/** Un seul nom par lieu dans la liste (par ville). */
export function lieuxNormalises(events, { connus = lieuxConnus() } = {}) {
  const dans = connus.dans || new Map();
  const etape1 = events.map((e) => {
    if (!e || !e.venue) return e;
    const { venue: v1, adresse } = lieuSansAdresse(e);
    let venue = premiereCapitale(v1);
    // Complexe qui abrite une salle connue (« Le 109 » → « Frigo 16 ») : seulement si le texte de la soirée nomme la salle.
    const salles = !PLUSIEURS_LIEUX.test(venue) && dans.get(`${villeDuLieu(e.city)}|${cleDuLieu(venue, e.city)}`);
    if (salles) {
      const texte = cleDuLieu(`${e.name || ''} ${e.accroche || ''} ${e.description || ''}`, '');
      const nommees = salles.filter((x) => texte.includes(x.cle.split('|')[1]));
      if (nommees.length === 1) {
        // Écriture du texte (« Frigo 16 ») plutôt que les capitales de l'annuaire (« FRIGO 16 »).
        const echappe = nommees[0].nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
        const vu = `${e.name || ''} ${e.accroche || ''} ${e.description || ''}`.match(new RegExp(echappe, 'i'))?.[0];
        venue = vu && vu !== vu.toUpperCase() ? vu.replace(/\s+/g, ' ') : nommees[0].nom;
      }
    }
    if (venue === e.venue) return e;
    return { ...e, venue, _lieu_source: e.venue, ...(adresse && !e.address ? { address: adresse } : {}) };
  });
  // Même adresse qu'une soirée dont le texte nomme le club (IPN, 23 Cours Sextius) : même lieu.
  const parAdresse = new Map();
  for (const e of etape1) if (e?._lieu_source && e.address && e.venue !== e._lieu_source && !RE_ADRESSE.test(e.venue) && RE_ADRESSE.test(e._lieu_source) && RE_ADRESSE.test(lieuSansAdresse({ ...e, venue: e._lieu_source, accroche: '', description: '' }).venue)) parAdresse.set(cleDuLieu(e._lieu_source), e.venue);
  for (let i = 0; i < etape1.length; i++) {
    // Lieu resté une adresse (éventuellement raccourcie à la rue, panel tour 10) : comparé par l'adresse d'origine.
    const e = etape1[i]; const src = e?._lieu_source && RE_ADRESSE.test(e.venue || '') ? e._lieu_source : !e?._lieu_source ? e?.venue : '';
    const nom = src && parAdresse.get(cleDuLieu(src));
    if (nom) etape1[i] = { ...e, venue: nom, _lieu_source: src, ...(!e.address ? { address: src } : {}) };
  }
  // Écritures par ville et par clé (« L’Antre » / « L'Antre » / « L'ANTRE »).
  const ecritures = new Map();
  for (const e of etape1) {
    if (!e?.venue) continue;
    const k = `${villeDuLieu(e.city)}|${cleDuLieu(e.venue, e.city)}`;
    if (!ecritures.has(k)) ecritures.set(k, new Map());
    const n = ecritures.get(k); n.set(e.venue, (n.get(e.venue) || 0) + 1);
  }
  const total = (k) => [...(ecritures.get(k)?.values() || [])].reduce((a, b) => a + b, 0);
  // Écriture gardée : jamais tout en capitales s'il y a mieux (« Frigo 16 » plutôt que « FRIGO 16 »), puis le nom de l'annuaire,
  // puis la plus fréquente, puis la plus courte.
  const capitales = (x) => x === x.toUpperCase() && /[A-Z]{3}/.test(x);
  const nomDe = (k) => [...new Map([...(connus.has(k) ? [[connus.get(k), 0]] : []), ...(ecritures.get(k) || new Map())])]
    .sort((a, b) => capitales(a[0]) - capitales(b[0]) || (b[0] === connus.get(k)) - (a[0] === connus.get(k)) || b[1] - a[1] || a[0].length - b[0].length)[0]?.[0];
  const existe = (k) => ecritures.has(k) || connus.has(k);
  return etape1.map((e) => {
    if (!e?.venue) return e;
    const ville = villeDuLieu(e.city), mots = motsDuLieu(e.venue, e.city), k = `${ville}|${mots.join('')}`;
    let cible = k;
    if (!PLUSIEURS_LIEUX.test(e.venue)) {
      const parts = e.venue.split(/\s+[–—-]\s+/);
      // « Le 109 – Frigo 16 » : complexe puis salle qu'il abrite (annuaire, champ `dans`) → la salle.
      // 20/12/2026 (collecte du jour : « Frigo 16 – Le 109 ») : aussi dans l'autre ordre, la salle puis le complexe qui l'abrite.
      const kc = `${ville}|${cleDuLieu(parts[0], e.city)}`, salle = parts.length === 2 && ((dans.get(kc) || []).find((x) => x.cle === `${ville}|${cleDuLieu(parts[1], e.city)}`)
        || (dans.get(`${ville}|${cleDuLieu(parts[1], e.city)}`) || []).find((x) => x.cle === kc));
      // « Le Dix-Huit - Adresse d'Expériences », « KOSMA - Live Club » : le premier morceau est un lieu connu, le reste n'en est pas un.
      const k1 = `${ville}|${cleDuLieu(parts[0], e.city)}`;
      if (salle) cible = salle.cle;
      else if (parts.length > 1 && k1 !== k && cleDuLieu(parts[0], e.city).length >= 3 && existe(k1) && !parts.slice(1).some((x) => existe(`${ville}|${cleDuLieu(x, e.city)}`))) cible = k1;
      else {
        // « L'Antre Bar Electro Bar à Cocktails » : commence par un lieu connu de l'annuaire, ou plus souvent écrit ainsi.
        for (let i = mots.length - 1; i >= 1; i--) {
          const kp = `${ville}|${mots.slice(0, i).join('')}`, reste = `${ville}|${mots.slice(i).join('')}`;
          if (mots.slice(0, i).join('').length >= 3 && (connus.has(kp) || total(kp) > total(k)) && !existe(reste)) { cible = kp; break; }
        }
      }
    }
    const nom = nomDe(cible);
    if (!nom || nom === e.venue) return e;
    return { ...e, venue: nom, _lieu_source: e._lieu_source || e.venue };
  });
}

// Titres bruts « L’Antre – Hard Techno / Rave – Je-Dis-Techno », « Hard Industrial Techno – BEFORE - L’Antre » : le lieu et le
// style sont affichés à part sur la carte.
const MOTS_STYLE = new Set(['hard', 'techno', 'tekno', 'rave', 'new', 'neo', 'progressive', 'psytrance', 'psy', 'trance', 'house', 'tech', 'deep', 'acid', 'minimal', 'industrial', 'berlin', 'berlinoise', 'melodic', 'afro', 'shatta', 'dancehall', 'hip', 'hop', 'rap', 'rnb', 'latino', 'reggaeton', 'disco', 'electro', 'groove', 'hardgroove', 'bounce', 'mental', 'tribe', 'hardtek', 'dub', 'bass', 'drum', 'and', 'et']);
const styleSeul = (x) => { const w = sansAccent(x).split(/[^a-z0-9]+/).filter(Boolean); return w.length > 0 && w.every((m) => MOTS_STYLE.has(m)); };
export function titreSansLieu(e) {
  const n = String(e?.name || '');
  const cle = cleDuLieu(e?.venue || '', e?.city), cleSource = cleDuLieu(e?._lieu_source || '', e?.city);
  if (cle.length < 3) return n;
  const estLieu = (x) => { const c = cleDuLieu(x, e.city); return c === cle || (cleSource && c === cleSource); };
  let parts = n.split(/\s+[–—-]\s+/);
  if (parts.length < 2) return n;
  if (parts.length >= 3 && estLieu(parts[0]) && styleSeul(parts[1])) parts = parts.slice(2);
  if (parts.length >= 2 && estLieu(parts[parts.length - 1])) parts = parts.slice(0, -1);
  const t = parts.join(' – ').trim();
  return t.length >= 3 && t !== n.replace(/\s+[–—-]\s+/g, ' – ') && !titreGenerique(t, e.venue) ? t : n;
}

// --- Billetterie officielle de l'organisateur (09/12/2026, panel tour 8 : 12 réveillons sans bouton Billets) ---------------
// Quand la soirée n'a aucun lien de billetterie, le lien en bio d'un de ses comptes Instagram CONFIRMÉS (contenus/
// comptes-verifies.json, ok) qui mène à sa page de billetterie (Shotgun, Xceed, Eventbrite, Weezevent, Dice : page du lieu
// ou de l'organisateur, pas une autre soirée) est gardé à part : `billetterie_organisateur` { url, compte }. Ce n'est pas le
// lien de LA soirée : le site l'affiche comme « Billetterie de l'organisateur », jamais comme « Billets ». Un seul lien
// possible, sinon rien (deux comptes, deux billetteries : on ne choisit pas).
const PAGE_BILLETTERIE = /^https:\/\/(?:www\.)?(?:shotgun\.live\/(?:[a-z]{2}\/)?(?:venues|organizers)\/[\w-]+\/?$|xceed\.me\/(?:[a-z]{2}\/)?[\w-]+\/venue\/[\w-]+\/?$|eventbrite\.\w+(?:\.\w+)?\/o\/[\w-]+\/?$|dice\.fm\/venue\/[\w-]+\/?$|my\.weezevent\.com\/[\w-]+\/?$)/i;
export const BILLETTERIES = /shotgun\.(?:live|co)|xceed\.me|eventbrite\.|weezevent\.|dice\.fm|ticketmaster\.|fnacspectacles\.|seetickets\.|billetweb\.|helloasso\.|yurplan\.|digitick\.|festik\./i;
// Décision du comité (personnages simulés, question « prix-frais-compris », 19/12/2026) : quand une billetterie officielle donne un
// prix frais compris (Eventbrite « dès 17,18 € ») et l'organisateur un autre prix (« 15 € en prévente »), Teufy affiche celui de la
// billetterie, ce que l'acheteur paie. Prix « de billetterie » = lu par le robot sur la billetterie elle-même (source de la
// billetterie et lien vers elle), jamais un prix trouvé par la recherche web ni écrit dans un texte. Jamais inventé ni arrondi.
const SOURCES_BILLETTERIE = /^(?:eventbrite|shotgun|dice|xceed|bizouk|ticketmaster|weezevent|billetweb|seetickets|fnac|helloasso|yurplan|digitick|festik)$/i;
const LIEN_BILLETTERIE = new RegExp(`${BILLETTERIES.source}|bizouk\\.`, 'i');
/** Vrai quand `e.price` a été lu sur la billetterie officielle elle-même (prix frais compris). */
export const prixDeBilletterie = (e = {}) => SOURCES_BILLETTERIE.test(String(e.source || '')) && LIEN_BILLETTERIE.test(String(e.url || ''))
  && typeof e.price === 'number' && isFinite(e.price) && e.price > 0 && e.price <= 2000;
const hoteDe = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
/** Fusion de deux annonces de la même soirée : le prix de la billetterie (frais compris) l'emporte sur l'autre prix (organisateur,
 *  recherche web), sur la soirée et sur l'offre de cette billetterie. Une saisie de l'équipe n'est jamais changée. Rend la soirée. */
export function prixBilletterieDabord(garde, autre = {}) {
  if (!garde || garde.manuel) return garde;
  const bil = prixDeBilletterie(garde) ? garde : prixDeBilletterie(autre) ? autre : null;
  if (!bil) return garde;
  if (bil !== garde && garde.price !== bil.price) { if (typeof garde.price === 'number') garde._prix_organisateur = garde.price; garde.price = bil.price; }
  const h = hoteDe(bil.url);
  if (h && Array.isArray(garde.offres)) garde.offres = garde.offres.map((o) => (o && hoteDe(o.url) === h && o.prix !== bil.price ? { ...o, prix: bil.price } : o));
  return garde;
}
let COMPTES_VERIFIES;
export function billetterieOrganisateur(e, { comptes = (COMPTES_VERIFIES ??= lire('contenus/comptes-verifies.json', {})) } = {}) {
  if (!e || e.billetterie_organisateur) return e;
  if (BILLETTERIES.test(e.url || '') || (e.offres || []).some((o) => BILLETTERIES.test(o?.url || ''))) return e;
  const liens = new Map();
  for (const brut of Array.isArray(e.instagram) ? e.instagram : []) {
    const h = String(brut || '').toLowerCase().replace(/^@/, '').trim(), x = comptes[h];
    const u = String(x?.site || '').trim().replace(/^http:/, 'https:');
    if (x?.ok === true && PAGE_BILLETTERIE.test(u) && !liens.has(u.replace(/\/$/, ''))) liens.set(u.replace(/\/$/, ''), h);
  }
  if (liens.size !== 1) return e;
  const [[url, compte]] = [...liens];
  return { ...e, billetterie_organisateur: { url, compte } };
}

// --- Site officiel du lieu (panel tour 20, lot données) ------------------------------------------------------------------
// 15 fiches sur 73 n'avaient qu'un bouton « Instagram » (Boka Club, Kosma, Bull-Dog Pompei…) alors que le compte Instagram
// CONFIRMÉ du lieu donne son site officiel en lien de bio (« bokaclub.fr », « kosmaclub.com »). Sans billetterie de la soirée ni de
// l'organisateur, ce site est gardé à part (`site_lieu`) : la fiche le montre comme « Site du lieu », jamais comme « Billets ».
// Compte du lieu : celui de contenus/comptes-lieux.json, ou un compte confirmé de la soirée au nom du lieu. Jamais une page de
// liens (Linktree…), un réseau social ni une page de billetterie (souvent une autre soirée) ; un seul site, sinon rien.
const PAS_SITE_LIEU = /(?:^|\.)(?:linktr\.ee|linkin\.bio|beacons\.ai|lnk\.bio|bio\.link|campsite\.bio|taplink\.cc|linkfly\.to|allmylinks\.com|carrd\.co|instagram\.com|facebook\.com|fb\.me|tiktok\.com|wa\.me|whatsapp\.com|bit\.ly|t\.co|youtube\.com|spotify\.com|soundcloud\.com|google\.[a-z.]+|goo\.gl)$/i;
const compact = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
export function siteDuLieu(e, { comptes = (COMPTES_VERIFIES ??= lire('contenus/comptes-verifies.json', {})), lieux = lire('contenus/comptes-lieux.json', {}), confirmes = comptesConfirmes, fiches = undefined } = {}) {
  if (!e || e.site_lieu || e.billetterie_organisateur || !e.venue) return e;
  if (BILLETTERIES.test(e.url || '') || (e.offres || []).some((o) => BILLETTERIES.test(o?.url || ''))) return e;
  const v = compact(e.venue);
  const auNomDuLieu = (h) => { const c = compact(h).replace(/(?:officiel|official|club|nice|cannes|monaco|antibes|toulon)+$/, ''); return v.length >= 4 && c.length >= 4 && (c.includes(v.slice(0, 8)) || v.includes(c.slice(0, 8))); };
  const k = cleLieu(e.venue);
  const candidats = [...new Set([k && lieux[k], ...confirmes(e).filter(auNomDuLieu)].filter(Boolean).map((h) => String(h).toLowerCase().replace(/^@/, '')))];
  const sites = new Set();
  for (const h of candidats) {
    const x = comptes[h]; if (x?.ok !== true || compteEtranger(x)) continue;
    const u = String(x.site || '').trim().replace(/^http:/, 'https:');
    let hote = ''; try { hote = new URL(u).hostname.replace(/^www\./, ''); } catch { continue; }
    if (!/^https:\/\/[^\s"<>]+$/.test(u) || PAS_SITE_LIEU.test(hote) || BILLETTERIES.test(u)) continue;
    sites.add(u.replace(/\/$/, ''));
  }
  if (sites.size === 1) return { ...e, site_lieu: [...sites][0] };
  if (sites.size) return e;
  // Panel tour 25 (lot données, fiches avec Instagram comme seul bouton) : sans compte vérifié qui le donne, le site officiel du lieu
  // relevé dans nos fiches de lieux (OpenStreetMap, relevé des lieux, saisie de l'équipe) quand le nom du lieu et la ville
  // correspondent exactement ; jamais une page de liens, un réseau social ou une billetterie ; sinon rien (Instagram reste).
  const u = siteDeNosLieux(e, fiches);
  return u ? { ...e, site_lieu: u } : e;
}
let FICHES_LIEUX = null;
const fichesLieux = () => (FICHES_LIEUX ??= ['contenus/lieux-nuit.json', 'contenus/lieux-osm.json', 'contenus/lieux-manuels.json'].flatMap((f) => (lire(f, {}).lieux || []).filter((l) => l && !l.retirer && l.site)));
export function siteDeNosLieux(e = {}, fiches = fichesLieux()) {
  const v = compact(String(e.venue || '').replace(/^(?:le|la|les|l['’])\s*/i, '')), ville = compact(e.city || e.ville || '').slice(0, 5);
  if (v.length < 4) return '';
  const sites = new Set();
  for (const l of fiches || []) {
    if (compact(String(l.nom || '').replace(/^(?:le|la|les|l['’])\s*/i, '')) !== v || (ville && l.ville && compact(l.ville).slice(0, 5) !== ville)) continue;
    const u = String(l.site || '').trim().replace(/^http:/, 'https:');
    let hote = ''; try { hote = new URL(u).hostname.replace(/^www\./, ''); } catch { continue; }
    if (!/^https:\/\/[^\s"<>]+$/.test(u) || PAS_SITE_LIEU.test(hote) || BILLETTERIES.test(u) || accueilDUnAutre(u, l.nom)) continue; // C-14 (23/12/2026)
    sites.add(u.replace(/\/$/, ''));
  }
  return sites.size === 1 ? [...sites][0] : '';
}

// --- Tout ensemble ------------------------------------------------------------------------------------------------------
/**
 * Applique les règles 1 à 6 à une liste de soirées (déjà nettoyées par qualite-soirees : dates corrigées).
 * Rend { soirees, ecartees: [{ name, start, raison }] }.
 */
// Lot vérité (09/12/2026, Dakeez à Rennes affiché 20 h et « dès 20 € » au lieu de 20 h 30 et 26,90 € ; Piche « dès 22 € » au lieu de
// 24,30 €) : un champ relu à la main sur la source officielle (contenus/soirees-verifiees.json) remplace celui de la recherche web.
let VERIFIEES;
export function champsVerifies(e, liste = (VERIFIEES ??= lire('contenus/soirees-verifiees.json', {}).soirees || [])) {
  const u = normUrl(e?.url), jour = String(e?.start || '').slice(0, 10), nom = sansAccent(e?.name).replace(/[^a-z0-9]+/g, '');
  const v = liste.find((x) => x?.champs && x.source && ((x.url && normUrl(x.url) === u) || (x.nom && x.date && sansAccent(x.nom).replace(/[^a-z0-9]+/g, '') === nom && x.date === jour)));
  if (!v) return e;
  // Contrôle terrain du 19/12/2026 : « end » (F-09, fin des soirées DJ de Bandol, 23 h sur bandoltourisme.fr) et « prix_condition »
  // (F-08, La Posada : « Entrée libre – consommation obligatoire » sur Eventbrite) ; la page source est gardée (F-10) pour être citée.
  const champs = Object.fromEntries(Object.entries(v.champs).filter(([k, x]) => ['start', 'end', 'price', 'venue', 'city', 'address', 'prix_condition', 'heure_inconnue'].includes(k) && (k !== 'heure_inconnue' || x === true) && (k !== 'prix_condition' || (typeof x === 'string' && x.trim() && x.length <= 60))));
  const urlSource = String(v.source).match(/https:\/\/[^\s"<>]+/)?.[0] || '';
  return { ...e, ...champs, ...('price' in champs ? { offres: (e.offres || []).map((o) => (normUrl(o?.url) === u ? { ...o, prix: champs.price } : o)), _prix_verifie: true } : {}), _champs_verifies: v.source,
    ...(urlSource ? { _verifie_sur: { url: urlSource, champs: Object.keys(champs) } } : {}) };
}
// Contrôle terrain du 12/12/2026 : lieu donné par son pseudo Instagram (« garecroisette ») et ville prise sur le compte qui
// publie (Nice) alors que le lieu est à Cannes. Le pseudo d'un lieu de contenus/lieux-manuels.json (champ « instagram », fiche
// sourcée) donne son nom, sa ville et son adresse.
let LIEUX_COMPTES;
export function lieuDuCompte(e, fiches = (LIEUX_COMPTES ??= (lire('contenus/lieux-manuels.json', {}).lieux || []).filter((l) => l?.instagram && l.ville && !l.retirer))) {
  const v = String(e?.venue || '').trim().replace(/^@/, '').toLowerCase();
  if (!v || /\s/.test(v)) return e;
  const l = fiches.find((x) => String(x.instagram).toLowerCase() === v);
  return l ? { ...e, venue: l.nom, city: l.ville, address: e.address || l.adresse || '' } : e;
}
// Contrôle terrain du 12/12/2026 : la recherche web (IA) a annoncé un « Friday Night DJ Set » au Jimmy'z le 18/12 d'après la page
// générale du club, fermé d'octobre à février (sauf Nouvel An). Une soirée trouvée par la recherche web dans un lieu fermé à
// cette saison (horaires de contenus/lieux-details.json : « fermé oct.–fév. ») n'est pas montrée ; la nuit du Nouvel An reste.
const MOIS_COURTS = [['jan', 1], ['fev', 2], ['mar', 3], ['avr', 4], ['mai', 5], ['juin', 6], ['juil', 7], ['aou', 8], ['sep', 9], ['oct', 10], ['nov', 11], ['dec', 12]];
const moisCourt = (m) => MOIS_COURTS.find(([k]) => sansAccent(m).startsWith(k))?.[1] || 0;
const slugLieu = (x) => sansAccent(x).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let DETAILS_LIEUX;
export function fermeASaison(e, details = (DETAILS_LIEUX ??= lire('contenus/lieux-details.json', {}))) {
  if (e?.source !== 'web' || !e.start) return false;
  const jour = String(e.start).slice(5, 10);
  if (jour === '12-31' || jour === '01-01') return false;
  const d = details[`${slugLieu(e.venue)}-${slugLieu(e.city)}`] || details[slugLieu(e.venue)];
  const m = String(d?.horaires || '').match(/ferm[ée]e?s?\s+([a-zéû]+)\.?\s*[–-]\s*([a-zéû]+)/i);
  if (!m) return false;
  const de = moisCourt(m[1]), a = moisCourt(m[2]), mois = Number(String(e.start).slice(5, 7));
  if (!de || !a) return false;
  return de <= a ? mois >= de && mois <= a : mois >= de || mois <= a;
}
// Contrôle terrain du 16/12/2026 : « Le Dix-Huit – Rap & Pop-Rock Night » (titre écrit par la recherche web) était en vrai le concert
// « Le Môme & Adamé » : sa page Ticketmaster porte le nom du spectacle (« /manifestation/le-mome-et-adame-billet/ »). Quand aucun mot
// de ce nom n'est dans le titre, le titre devient le nom de la billetterie (accents repris des artistes connus de la soirée).
const MOTS_VIDES_BILLET = new Set(['billet', 'billets', 'ticket', 'tickets', 'les', 'des', 'aux', 'concert', 'soiree', 'spectacle']);
export function titreDuBillet(e) {
  const m = [e?.url, ...((e?.offres || []).map((o) => o?.url))].map((u) => String(u || '').match(/ticketmaster\.fr\/(?:[a-z]{2}\/)?manifestation\/([a-z0-9-]+?)-billet\b/i)).find(Boolean);
  if (!m) return e;
  const mots = m[1].toLowerCase().split('-').filter(Boolean);
  const forts = mots.filter((w) => w.length >= 3 && !MOTS_VIDES_BILLET.has(w));
  const nom = sansAccent(String(e.name || '')).toLowerCase();
  if (!forts.length || forts.some((w) => nom.includes(w))) return e;
  const connus = [...(Array.isArray(e.artistes) ? e.artistes : []).map((a) => a?.nom || a), e.description, e.accroche].flatMap((a) => String(a || '').split(/[^\p{L}\p{N}'’-]+/u)).filter((w) => /\p{Lu}/u.test(w[0] || ''));
  const titre = mots.map((w) => (w === 'et' ? '&' : connus.find((a) => sansAccent(a).toLowerCase() === w) || w[0].toUpperCase() + w.slice(1))).join(' ');
  return { ...e, name: titre, _titre_source: e.name };
}
export function filtrerAgenda(events, { now = Date.now(), lieux = lieuxAilleurs(), morts = liensMorts() } = {}) {
  const ecartees = [], gardees = [];
  const liste = lieuxNormalises(events.map((x) => lieuDuCompte(champsVerifies(x))));
  for (const e0 of liste) {
    if (horsSoiree(e0)) { ecartees.push({ name: e0.name, start: e0.start, raison: 'pas une soirée' }); continue; }
    if (fermeASaison(e0)) { ecartees.push({ name: e0.name, start: e0.start, raison: 'lieu fermé à cette saison (recherche web)' }); continue; }
    const ailleurs = lieuAilleurs(e0, lieux);
    if (ailleurs) { ecartees.push({ name: e0.name, start: e0.start, raison: `lieu connu à ${ailleurs}` }); continue; }
    let e = liensPropres(e0, morts);
    // Soirée qui ne tient qu'à un lien inventé (source Songkick, aucune autre adresse) : rien ne prouve qu'elle existe.
    if (e0.url && lienInvente(e0.url, e0) && !e.url && !(e.offres || []).length && !(e.sources_sites || []).some((x) => !/songkick|bandsintown/i.test(x) && x !== e0.source_site)) { ecartees.push({ name: e0.name, start: e0.start, raison: 'source non vérifiable (lien inventé)' }); continue; }
    // Panel tour 11 : soirée dont la seule source est un domaine mort ou faux (« Soirée Cannes-Series » de cotedazurdream.com,
    // « Nouvel An ininterrompu » de lantre.com) : rien ne prouve qu'elle existe, elle n'est pas montrée.
    if (sourceMorte(e0, e, morts)) { ecartees.push({ name: e0.name, start: e0.start, raison: 'seule source morte ou fausse' }); continue; }
    e = titreDuBillet(e);
    const titre = titreSansLieu({ ...e, name: titrePropre({ ...e, name: titreVerifie(e.name) }) });
    if (titre !== e.name) e = { ...e, name: titre, _titre_source: e.name };
    // Panel tour 18 : texte d'une autre soirée du même lieu (Révoltek avec l'after d'OKILEBO) retiré aussi.
    const d = dateContredite(e, e.description) || lieuContredit(e, e.description, lieux) || autreLieuNomme(e, e.description) || texteAutreSoiree(e, e.description, liste);
    const a = dateContredite(e, e.accroche) || lieuContredit(e, e.accroche, lieux) || texteAutreSoiree(e, e.accroche, liste);
    if (dateContredite(e, e.description) && dateContredite(e, e.accroche)) { ecartees.push({ name: e.name, start: e.start, raison: `date douteuse (texte et accroche : ${dateContredite(e, e.description)})` }); continue; }
    if (d) e = { ...e, description: '', _description_retiree: d };
    if (a) e = { ...e, accroche: '', _accroche_retiree: a };
    // Lot vérité : texte français sans ses accents (jamais deviné) retiré ; affirmation de tournée absente de la source retirée.
    if (accentsPerdus(e.description) || accentsPerdus(e.accroche)) { // même source : l'autre texte sans accents l'a perdus aussi
      if (accentsPerdus(e.description, 1)) e = { ...e, description: '', _description_retiree: 'accents perdus' };
      if (accentsPerdus(e.accroche, 1)) e = { ...e, accroche: '', _accroche_retiree: 'accents perdus' };
    }
    const desc = texteVerifie(e.description, e), acc = sansAffirmationNonSourcee(texteVerifie(e.accroche, e), e);
    if (desc !== (e.description || '') || acc !== (e.accroche || '')) e = { ...e, ...(e.description != null ? { description: desc } : {}), ...(e.accroche != null ? { accroche: acc } : {}) };
    // Artistes du titre (sans IA) quand la source n'en donne pas : leur page artiste revient (panel tour 3).
    if (!(Array.isArray(e.artistes) && e.artistes.length)) { const a = artistesDuTitre(e); if (a.length) e = { ...e, artistes: a, _artistes_du_titre: true }; }
    // Tour 5 : « Joshy B2B Monpetit » = deux artistes ; le texte ne répète pas le line-up affiché à part.
    if (Array.isArray(e.artistes) && e.artistes.length) {
      const a = separerArtistes(e.artistes), d = sansLineUpRepete(e.description, a);
      if (a.length !== e.artistes.length || d !== e.description) e = { ...e, artistes: a, ...(e.description != null ? { description: d } : {}) };
    }
    gardees.push(stylesVerifies(e));
  }
  return { soirees: regrouperRepetitions(fusionnerSansHeure(gardees), now).map((e) => siteDuLieu(billetterieOrganisateur(e))), ecartees };
}

// --- Artistes (08/12/2026, panel tour 2 : /artistes/rihanna/ pour une soirée « La compil' Hits 90s 2000s », « Office de
// Tourisme de Bandol » et « Ville de Bandol » en DJ, « Picon » (une marque) sur scène) -------------------------------------
// Organisations, collectivités, lieux et marques : jamais une page artiste.
const ORGANISATION = /office de tourisme|\btourisme\b|ville de\b|mairie|\bcommune\b|municipal|m[ée]tropole|d[ée]partement|r[ée]gion\b|conseil (?:g[ée]n[ée]ral|d[ée]partemental|r[ée]gional)|\bcomit[ée]\b|association|\bassos?\b|\bagence\b|\bevents?\b|[ée]v[ée]nementiel|productions?\b|\bprod\b|billetterie|\bh[oô]tel\b|\bcasino\b|\brestaurant\b|\bbrasserie\b|\bcamping\b|\bh[oô]stel\b|\bclub\b|\bbar\b|\bdiscoth[eè]que\b|\bfestival\b|\buniversit[ée]|\bfacult[ée]|\bbde\b|\bcrous\b|\bofficiel(?:le)? de la ville|compte officiel/i;
const BIO_ORGA = /organisat|promot|salle de|\bsalle\b|repaire|\bbefore\s*:|\bafter\s*:|office de tourisme|tourisme|compte officiel|ville de|mairie|\bclub\b|\bbar\b|restaurant|h[oô]tel|dinner|d[iî]ner/i;
// Marques (alcool, boissons, sponsors) prises pour des artistes.
const MARQUE = /^(?:picon|ricard|pastis 51|pernod|heineken|desperados|corona|kronenbourg|1664|grimbergen|leffe|affligeam|budweiser|jagermeister|j[äa]germeister|absolut|smirnoff|grey goose|belvedere|bacardi|captain morgan|malibu|martini|aperol|campari|moet|mo[eë]t (?:&|et) chandon|veuve clicquot|ruinart|dom perignon|red ?bull|monster|coca.?cola|pepsi|schweppes|get 27|get 31|clan campbell|jack daniel'?s|havana club|ciroc|hennessy|redbull)$/i;
// Soirée où des noms célèbres sont seulement cités : tribute, compil', hits, hommage, « spécial X », « années 2000 », reprises.
const CITATION_SOIREE = /\btribute\b|hommage|\bcompil|\bhits?\b|\btubes?\b|\bhymnes?\b|ann[ée]es? ?(?:19|20)?[0-9]0\b|\b[0-9]0'?s\b|\bsp[ée]ciale? [A-Z]|\bspecial [A-Z]|reprises?\b|\breprend|\bcover|best of|karaok|blind ?test|\bstyle\b|fa[cç]on\b|[àa] la mani[eè]re/i;
// Phrase qui cite un nom sans le programmer (« de Britney Spears à Rihanna en passant par les Black Eyed Peas »).
const CITATION_PHRASE = /\btribute\b|hommage|\bcompil|\bhits?\b|\btubes?\b|\bhymnes?\b|ann[ée]es? ?(?:19|20)?[0-9]0\b|reprises?\b|reprend|revisit|\bcover|en passant par|\bstyle\b|fa[cç]on\b|[àa] la mani[eè]re/i;
/**
 * Ce nom n'est pas un artiste réellement programmé à cette soirée : pas de page artiste.
 * s : la soirée ({ nom|name, description, accroche, lieu|venue }) ; type : type donné par la lecture du texte (dj, chanteur,
 * groupe…) ; bio : bio Instagram du compte, s'il y en a un.
 */
export function pasUnArtiste(nom, s = {}, { type = '', bio = '' } = {}) {
  const n = String(nom || '').trim(); if (!n) return true;
  const sa = sansAccent(n);
  if (ORGANISATION.test(sa)) return true;
  // Bio d'un compte qui organise, accueille ou représente (lieu, promoteur, ville) sans rien d'un artiste.
  if (BIO_ORGA.test(bio) && !/\bdj\b|producer|producteur|productrice|chanteu|singer|rappeu|musicien|beatmaker|\bartist(?!ic)|\bartiste\b|drag/i.test(bio)) return true;
  if (MARQUE.test(sa)) return true;
  const lieu = sansAccent(s.lieu || s.venue || '');
  if (lieu && (sa === lieu || (sa.length >= 4 && lieu.split(/[^a-z0-9]+/).join(' ').includes(sa.replace(/[^a-z0-9]+/g, ' ').trim())))) return true;
  const titre = `${s.nom || s.name || ''}`, texte = `${s.description || ''} ${s.accroche || ''}`;
  // Le nom est dans une phrase qui le cite comme référence (compil', tribute, « de X à Y en passant par Z ») : pas programmé.
  const phrasesTexte = `${titre}. ${texte}`.split(/(?<=[.!?…])\s+/);
  const cle = sa.replace(/[^a-z0-9]+/g, ' ').trim();
  const phrase = phrasesTexte.find((p) => ` ${sansAccent(p).replace(/[^a-z0-9]+/g, ' ')} `.includes(` ${cle} `));
  const nomRe = cle.replace(/ /g, '\\W+');
  const programme = (p) => /^dj\b/.test(cle) || new RegExp(`(?:\\bdjs?\\b|aux platines|en live|en concert|sur sc[eè]ne|line.?up|\\bavec|\\bfeat|\\bb2b)\\W+(?:\\w+\\W+){0,3}${nomRe}|${nomRe}\\W+(?:\\w+\\W+){0,2}(?:aux platines|en live|en concert|sur sc[eè]ne|mixe|en dj set|b2b)`, 'i').test(sansAccent(p));
  if (phrase && CITATION_PHRASE.test(phrase) && !programme(phrase)) return true;
  // Soirée « compil' / tribute / hits / années 2000 » : seuls les DJ (et artistes saisis à la main) sont programmés, jamais
  // les chanteurs ou groupes célèbres dont on passe les titres.
  if (CITATION_SOIREE.test(`${titre} ${texte}`) && /chanteu|rappeu|groupe|band|singer/i.test(type)) return true;
  // Nom d'une soirée ou d'une marque dans le titre (« SOIRÉE PICON ») : la soirée porte ce nom, personne ne le joue.
  if (new RegExp(`\\bsoir[ée]e\\s+${cle.replace(/ /g, '\\s+')}\\b`, 'i').test(sansAccent(titre))) return true;
  return false;
}

// --- Netteté des affiches (panel tour 12) --------------------------------------------------------------------------------
// Une affiche de 480 px de côté (et plus) suffit pour la petite image des cartes (affichée en 480 px au plus) ; la fiche la
// montre sans l'agrandir (classe « petite » de src/site.mjs). En dessous, c'est flou : vignette Teufy ou photo du lieu.
export const NETTETE_MIN = 480;

// --- Actus (panel tour 12, 09/12/2026) -----------------------------------------------------------------------------------
// /actus/ gardait un ballet (« Cassenoisette »), une promo d'alcool (« Barracuda double ses consommations »), la même actu
// deux fois (New Year Party du Bulldog Pompei), « les places sont limitées » et une nuit du Nouvel An de L'Antre dont la fiche
// dit « n'est plus au programme ». Les actus passent maintenant par les mêmes règles que l'agenda, sans IA.
// Promotions d'alcool (happy hour, « 1 acheté = 1 offert », consommations doublées) : jamais mises en avant.
const ALCOOL_ACTU = /happy.?hours?|\b1\s*achet[ée]e?s?\s*=\s*1\s*offert|\bdouble(?:nt)? (?:ses|les|vos|leurs) (?:consommations|consos|verres|boissons)|consommations? doubl[ée]es?|\b2 pour 1\b|\btwo for one\b|\bdeux verres? pour (?:le prix d|un)/i;
// Spectacles et sorties qui ne sont pas des soirées (en plus de horsSoiree) : humour, stand-up.
const HORS_ACTU = /\bstand.?up\b|\bhumoriste|\bone.?(?:wo)?man.?show\b|spectacle d'humour|\bcom[ée]die club\b/i;
const MOTS_VIDES_ACTU = new Set(['nouvel', 'year', 'years', 'party', 'soiree', 'night', 'nuit', 'reveillon', 'saint', 'sylvestre', 'edition', 'special', 'speciale', 'club', 'live', 'with', 'avec', 'after', 'before', 'techno', 'house', 'nice', 'cannes', 'monaco', 'antibes', 'toulon']);
const racine = (m) => m.replace(/(?:es|e|s)$/, '');
const motsActu = (s) => new Set(sansAccent(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean).map(racine));
const MOIS_NOM = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
/** Le texte parle-t-il de ce jour (« 31 décembre », « 31/12 », « Nouvel An » pour le 31/12) ? */
function parleDuJour(texte, jour) {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(jour || ''); if (!m) return false;
  const t = sansAccent(texte), j = +m[2], mo = +m[1];
  if (new RegExp(`(?:^|[^0-9])0?${j}(?:er)?\\s+${MOIS_NOM[mo - 1]}\\b|(?:^|[^0-9])0?${j}[./]0?${mo}(?:[^0-9]|$)`).test(t)) return true;
  return mo === 12 && j === 31 && /nouvel an|reveillon|saint.sylvestre|new year/.test(t);
}
/** L'actu parle de cette soirée retirée : tous ses mots distinctifs (au moins un) sont dans le titre ou le chapô, le jour aussi. */
export function actuSurSoireeRetiree(a, r) {
  const texte = `${a.titre || ''} ${a.chapo || ''}`, mots = motsActu(texte);
  if (r.url && a.source && String(r.url).replace(/[?#].*$/, '').replace(/\/$/, '') === String(a.source).replace(/[?#].*$/, '').replace(/\/$/, '')) return true;
  const distinctifs = [...motsActu(r.nom)].filter((m) => m.length >= 4 && !MOTS_VIDES_ACTU.has(m) && !/^\d+$/.test(m));
  if (!distinctifs.length || !distinctifs.every((m) => mots.has(m))) return false;
  // Une soirée toujours à l'agenda ce jour-là sous un nom qui a les mêmes mots : ce n'est pas elle qui est retirée.
  if ((r.actuelles || []).some((n) => { const x = motsActu(n); return distinctifs.every((m) => x.has(m)); })) return false;
  if (r.lieu) { const l = [...motsActu(r.lieu)].filter((m) => m.length >= 4 && !MOTS_VIDES_ACTU.has(m)); if (l.length && !l.some((m) => mots.has(m))) return false; }
  return !r.jour || parleDuJour(`${texte} ${(a.paragraphes || []).join(' ')}`, r.jour);
}
// Seulement une adresse précise (publication, article) : jamais l'accueil d'un site (« https://www.monacoinfo.com »).
const cleSource = (u) => { const x = String(u || '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase(); return /^https?:\/\/[^/]+\/./.test(x) ? x : ''; };
// --- Actus (panel tour 13, 09/12/2026) -----------------------------------------------------------------------------------
// Restaient : le même concert en deux actus (Christophe Maé, VITAA & Slimane, Santa à la Playa), des phrases de remplissage
// (« ni sur les mesures sanitaires », « aucune information supplémentaire »), « Mandelié », « ce soir / ce samedi » figés dans
// des actus de la semaine passée, et des sujets hors nuit ou hors zone (SNCF, Festival de Nîmes, Cinema for Space).
// Phrases de remplissage : la phrase part, l'actu reste.
const REMPLISSAGE_ACTU = /sanitaire|\b(?:n['’]ont|n['’]a|n['’]est|ne sont|n['’]ont) pas encore (?:été )?(?:annonc|communiqu|pr[ée]cis|d[ée]voil|d[ée]taill)|aucune? (?:autre )?(?:information|d[ée]tail|pr[ée]cision)s? (?:suppl[ée]mentaire|compl[ée]mentaire)?s? ?(?:n['’]a|n['’]est|n['’]ont|disponible|communiqu|annonc|pour le moment|[àa] ce jour)|restent? [àa] confirmer/i;
export const sansRemplissage = (s) => phrases(s).filter((p) => !REMPLISSAGE_ACTU.test(p)).join(' ');
// Noms de villes déformés par la rédaction automatique (« Mandelié ») : liste des communes de la zone ; une seule lettre
// d'écart (accents à part) et les cinq premières lettres identiques, sinon on ne touche à rien (« Antibois » reste).
const COMMUNES = ['Mandelieu', 'Mandelieu-la-Napoule', 'Fréjus', 'Saint-Raphaël', 'Antibes', 'Villefranche-sur-Mer', 'Beausoleil', 'Roquebrune-Cap-Martin', 'Menton', 'Cagnes-sur-Mer', 'Vallauris', 'Grasse', 'Hyères', 'Toulon', 'Sanary-sur-Mer', 'Bandol', 'Ramatuelle', 'Saint-Tropez', 'Sainte-Maxime', 'Cannes', 'Monaco', 'Monte-Carlo', 'Valbonne', 'Mougins', 'Théoule-sur-Mer', 'Juan-les-Pins', 'Golfe-Juan', 'Saint-Laurent-du-Var', 'Villeneuve-Loubet', 'Beaulieu-sur-Mer', 'Èze', 'Cap-d\'Ail', 'La Seyne-sur-Mer', 'Six-Fours-les-Plages', 'Le Cannet', 'Draguignan', 'Saint-Paul-de-Vence', 'Vence', 'Biot', 'Carros', 'Puget-Théniers'];
const ecart1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i); };
const VILLES_CONNUES = { mandelie: 'Mandelieu', mandelieux: 'Mandelieu', frejuss: 'Fréjus', nikaia: null };
export function corrigerVilles(s) {
  return String(s || '').replace(/\p{Lu}[\p{L}]{4,}/gu, (w) => {
    const x = sansAccent(w);
    if (VILLES_CONNUES[x]) return VILLES_CONNUES[x];
    if (COMMUNES.some((c) => sansAccent(c).split('-')[0] === x)) return w;
    const c = COMMUNES.find((v) => { const y = sansAccent(v).split('-')[0]; return y.length >= 6 && y.slice(0, 5) === x.slice(0, 5) && y !== x && ecart1(x, y); });
    return c ? c.split('-')[0] : w;
  });
}
// Dates relatives (« ce soir », « ce samedi », « demain » ; pas « aujourd'hui », qui veut souvent dire « de nos jours ») : remplacées par la vraie date, comptée depuis la date de l'actu
// (heure de Paris). Une actu se lit des jours plus tard : « ce samedi » n'y veut plus rien dire.
const JOURS_SEM = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export function sansDatesRelatives(s, datePub) {
  const t = Date.parse(datePub || ''); if (isNaN(t) || !s) return String(s || '');
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t)).split('-').map(Number);
  const base = Date.UTC(y, m - 1, d), jourDe = (n) => new Date(base + n * 864e5);
  const fmt = (x, avecJour) => `${avecJour ? `${JOURS_SEM[x.getUTCDay()]} ` : ''}${x.getUTCDate() === 1 ? '1er' : x.getUTCDate()} ${MOIS_FR[x.getUTCMonth()]}`;
  const maj = (orig, rep) => (/^\p{Lu}/u.test(orig) ? rep.charAt(0).toUpperCase() + rep.slice(1) : rep);
  const MOIS_RE = MOIS_FR.map((x) => sansAccent(x)).join('|').replace('fevrier', 'f[ée]vrier').replace('aout', 'ao[ûu]t').replace('decembre', 'd[ée]cembre');
  return String(s)
    .replace(new RegExp(`\\b(ce|cet) (${JOURS_SEM.join('|')})( soir| matin| après-midi)?(?: (\\d{1,2}(?:er)? (?:${MOIS_RE})(?: \\d{4})?))?(?![-\\w])`, 'gi'), (all, ce, js, moment, explicite) => {
      const n = JOURS_SEM.indexOf(js.toLowerCase()), dx = (n - jourDe(0).getUTCDay() + 7) % 7;
      const quand = explicite ? `${js.toLowerCase()} ${explicite}` : fmt(jourDe(dx), true);
      return maj(ce, `le ${quand}${moment ? (moment.trim() === 'soir' ? ' au soir' : ` ${moment.trim()}`) : ''}`);
    })
    .replace(/\b(ce) week-?end(?![-\w])/gi, (all, ce) => { const dx = (6 - jourDe(0).getUTCDay() + 7) % 7; return maj(ce, `le week-end du ${fmt(jourDe(dx === 6 ? -1 : dx), true)}`); })
    .replace(/\b(demain)( soir)?(?![-\w])/gi, (all, w, soir) => maj(w, `le ${fmt(jourDe(1))}${soir ? ' au soir' : ''}`))
    .replace(/\b(ce soir)(?![-\w])/gi, (all, w) => maj(w, `le ${fmt(jourDe(0))}`))
    .replace(/\b(cette nuit)(?![-\w])/gi, (all, w) => maj(w, `dans la nuit du ${fmt(jourDe(0))}`))
    .replace(/[^.!?]+/g, sansDoubleDate);
}
// Panel tour 28 (concurrents : « a annoncé le 5 décembre 2026 que la soirée Santa à la Playa se déroulera le 5 décembre ») : dans une
// même phrase, la date de l'annonce qui répète celle de la soirée est retirée (« a annoncé que la soirée … se déroulera le 5 décembre »).
export function sansDoubleDate(phrase) {
  const re = /\b((?:a|ont|avait|vient d['’]|viennent d['’])\s*(?:annoncé|dévoilé|confirmé|publié|indiqué|précisé|annoncer|dévoiler|confirmer)) le (\d{1,2})(?:er)? ([a-zéû]+)(?: (\d{4}))?(?=[ ,])/i;
  const m = String(phrase).match(re); if (!m) return phrase;
  const reste = phrase.slice(m.index + m[0].length);
  const meme = new RegExp(`\\b${m[2]}(?:er)? ${m[3]}\\b`, 'i').test(reste);
  return meme ? phrase.slice(0, m.index) + m[1] + phrase.slice(m.index + m[0].length) : phrase;
}
// Hors zone : l'agenda couvre la Côte d'Azur et le Var (même liste que HORS_ZONE de src/site.mjs, plus Nîmes et les Alpes).
const HORS_ZONE_ACTU = /toulouse|montpellier|marseille|aix.?en.?provence|n[iî]mes|\bvars\b|avignon|\barles\b|\bparis\b|\blyon\b|\bbordeaux\b|\blille\b|\bnantes\b/i;
// Sorties qui ne sont pas la nuit (cinéma, conférence, exposition, ballet), quand le titre ne parle pas de soirée.
const HORS_NUIT_ACTU = /\bcin[ée]ma\b|\bfilms?\b|conf[ée]rence|projection|exposition|\bexpo\b|\bballet\b|\bmus[ée]e\b/i;
// Actus pratiques (type « actu ») : gardées seulement si elles touchent la nuit (trains coupés le soir, alcool, drogue…).
const NUIT_PRATIQUE = /\bnuit|nocturne|\bsoir|f[êe]tards|noctambul|alcool|drogue|derniers? (?:trains?|bus|tram)|gr[èe]ve/i;
const VIDES_SUJET = new Set('le la les un une des de du au aux et en ce cette ces sur pour par avec dans billetterie billets concert concerts soiree soirees nouvel an new year party festival dj live club nuit night tout que il faut savoir edition nice cannes monaco antibes toulon mandelieu frejus marseille cote azur janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre lundi mardi mercredi jeudi vendredi samedi dimanche'.split(' '));
const nomsTitre = (t) => new Set((String(t).match(/\p{Lu}[\p{L}\d’']*/gu) || []).map((w) => sansAccent(w).replace(/['’].*$/, '')).filter((w) => w.length >= 3 && !VIDES_SUJET.has(w)));
const texteNorm = (a) => ` ${sansAccent([a.titre, a.chapo, ...(a.paragraphes || [])].join(' ')).replace(/[^a-z0-9]+/g, ' ')} `;
const datesTete = (a) => new Set([...sansAccent(`${a.titre} ${a.chapo}`).matchAll(new RegExp(`(?:^|[^0-9])(\\d{1,2})(?:er)?\\s+(${MOIS_NOM.join('|')})\\b`, 'g'))].map((m) => `${+m[1]} ${m[2]}`));
/**
 * Même sujet (artiste + lieu + date) sous deux titres différents. Les mots fréquents des titres (lieux, festivals récurrents :
 * « Palais Nikaïa », « Bulldog Pompei », « Plages Électroniques ») ne comptent pas : il faut un nom propre commun (l'artiste),
 * au moins la moitié des noms de chaque titre en commun, les noms de l'un tous présents dans le texte de l'autre, et pas
 * deux dates différentes.
 */
export function memeSujet(a, b, frequents = new Set()) {
  const na = [...nomsTitre(a.titre)].filter((x) => !frequents.has(x)), nb = [...nomsTitre(b.titre)].filter((x) => !frequents.has(x));
  if (!na.length || !nb.length) return false;
  const communs = na.filter((x) => nb.includes(x));
  if (!communs.length || communs.length * 2 < Math.max(na.length, nb.length)) return false;
  const ta = texteNorm(a), tb = texteNorm(b);
  if (!na.every((x) => tb.includes(` ${x} `)) && !nb.every((x) => ta.includes(` ${x} `))) return false;
  const da = datesTete(a), db = datesTete(b);
  if (da.size && db.size && ![...da].some((x) => db.has(x))) return false;
  const ja = Date.parse(a.date), jb = Date.parse(b.date);
  return isNaN(ja) || isNaN(jb) || Math.abs(ja - jb) <= 60 * 864e5;
}
// Panel tour 14 (09/12/2026 : « Acid Pauli à la REF SESSION #18 : ce que vous devez savoir », « … : tout ce qu'il faut savoir »,
// « Christophe Maé sold out ») : titres gabarits de SEO, vouvoiement sur un site qui tutoie, anglais. Réécrits sans IA : la fin
// gabarit part (le titre garde son sujet), « sold out » devient « complet », les verbes au vouvoiement passent au tutoiement.
const FIN_GABARIT = /\s*[:–—-]\s*(?:(?:tout )?ce qu.(?:il|on) (?:faut|doit) savoir|ce que (?:vous devez|tu dois|l.on|on) (?:savoir|sait)|ce qu.il faut retenir|(?:toutes )?les infos(?: pratiques)?|infos pratiques|le guide complet)\s*[.!]?\s*$/i;
const VOUS_TU = [[/\bRéservez\b/g, 'Réserve'], [/\bréservez\b/g, 'réserve'], [/\bDécouvrez\b/g, 'Découvre'], [/\bdécouvrez\b/g, 'découvre'], [/\bVenez\b/g, 'Viens'], [/\bvenez\b/g, 'viens'],
  [/\bProfitez\b/g, 'Profite'], [/\bprofitez\b/g, 'profite'], [/\bPréparez-vous\b/g, 'Prépare-toi'], [/\bpréparez-vous\b/g, 'prépare-toi'], [/\bNe manquez pas\b/g, 'Ne rate pas'], [/\bne manquez pas\b/g, 'ne rate pas'],
  [/\bRetrouvez\b/g, 'Retrouve'], [/\bretrouvez\b/g, 'retrouve'], [/\bvos\b/g, 'tes'], [/\bVos\b/g, 'Tes']];
// 26/12/2026 : la légende du réel du samedi, réécrite par le comité, disait « découvrez » (Teufy tutoie toujours).
export const tutoyer = (t) => VOUS_TU.reduce((x, [re, v]) => x.replace(re, v), String(t ?? ''));
export const sansSoldOut = (s) => String(s ?? '').replace(/\bsold[ -]?out\b/gi, (m) => (m[0] === 'S' ? 'Complet' : 'complet'));
export function titreActuFactuel(t) {
  let x = sansSoldOut(String(t ?? '').trim().replace(/(\S)\s+sold[ -]?out\b/i, '$1 : complet').replace(/(^|\s)à (Palais|Théâtre|Zénith|Stade) /g, '$1au $2 ')).replace(FIN_GABARIT, '');
  for (const [re, v] of VOUS_TU) x = x.replace(re, v);
  return x.trim();
}
/**
 * Filtre des actus (src/site.mjs) : rend { actus, ecartees: [{ titre, raison }] }. Les actus pratiques (type « actu » :
 * trains, contrôles…) ne passent pas le filtre « pas une soirée ». `retirees` : [{ nom, jour, lieu, url, actuelles }].
 */
// Panel tour 16 (concurrents, 9 décembre : « Santa à la Playa le 5 décembre », « Latino Party… le 3 décembre » encore dans les dix
// premières actus) : dates d'événement écrites dans le titre et le chapô (« le 5 décembre », « jeudi 3 décembre 2026 »), année
// prise dans le texte ou, sinon, la première qui ne tombe pas plus d'un mois avant la publication. Sans IA.
export function datesEvenementActu(a = {}) {
  const t = sansAccent(`${a.titre || ''} ${a.chapo || ''}`).toLowerCase(), pub = Date.parse(a.date) || 0, an0 = pub ? new Date(pub).getUTCFullYear() : new Date().getUTCFullYear();
  const out = [];
  for (const m of t.matchAll(new RegExp(`\\b([0-3]?\\d)(?:er)?\\s+(${RE_MOIS})\\.?(?:\\s+(20\\d\\d))?\\b`, 'g'))) {
    const j = +m[1], mo = MOIS[m[2]]; if (!j || j > 31 || !mo) continue;
    const an = m[3] ? +m[3] : [an0, an0 + 1].find((y) => !pub || Date.UTC(y, mo - 1, j) >= pub - 31 * 864e5) || an0;
    out.push(`${an}-${String(mo).padStart(2, '0')}-${String(j).padStart(2, '0')}`);
  }
  return [...new Set(out)].sort();
}
/** L'actu parle d'un événement déjà passé (toutes ses dates écrites sont avant aujourd'hui, heure de Paris). */
export function actuPassee(a, now = new Date()) {
  const d = datesEvenementActu(a); if (!d.length) return false;
  const auj = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
  return d[d.length - 1] < auj;
}
// Contrôle terrain du 19/12/2026 (D-06, « Nuits Guitares 2027 » publiée le 17/12/2026 : « Upsilone le 19 juin 2026 ») : une annonce qui
// écrit une date complète (jour, mois, année) antérieure à sa propre parution se contredit ; elle n'est pas publiée (rien n'est corrigé
// à la place de la source). Renvoie la première date fautive, ou ''.
export function actuDateAnterieure(a = {}) {
  const pub = Date.parse(a.date); if (!pub) return '';
  const t = sansAccent([a.titre, a.chapo, ...(a.paragraphes || [])].join(' ')).toLowerCase();
  for (const m of t.matchAll(new RegExp(`\\b([0-3]?\\d)(?:er)?\\s+(${RE_MOIS})\\.?\\s+(20\\d\\d)\\b`, 'g'))) {
    const j = +m[1], mo = MOIS[m[2]]; if (!j || j > 31 || !mo) continue;
    if (Date.UTC(+m[3], mo - 1, j) < pub - 864e5) return `${m[3]}-${String(mo).padStart(2, '0')}-${String(j).padStart(2, '0')}`;
  }
  return '';
}
/** Une actu dont l'événement est passé sort de la une : elle passe après les autres (ordre gardé de part et d'autre). */
export const rangerActus = (actus = [], now = new Date()) => [...actus.filter((a) => !actuPassee(a, now)), ...actus.filter((a) => actuPassee(a, now))];
// Panel tour 25 (lot données, actu Magnolia : « avec champagne » dans le chapô et le texte) : l'alcool n'est jamais mis en avant dans
// le texte d'une actu. L'élément d'une énumération qui n'est qu'un alcool (« champagne », « du champagne », « cocktails ») est retiré
// de la phrase, sans rien ajouter (« avec champagne, créations spéciales et ambiance festive » → « avec créations spéciales et
// ambiance festive »). Une phrase dont l'alcool est le sujet ne se répare pas : elle part.
const ALCOOL_SEUL = new RegExp(String.raw`^(?:(?:avec|incluant|dont|et|ou|plus|sans oublier)\s+)?(?:(?:du|de la|de l'|des|de|d'|le|la|les|l'|un|une|ses|leurs?|nos|vos)\s*)?(?:(?:service|bar|carte)\s+(?:de|à|a)\s+)?(?:${ALCOOLS}|shots?|spritz|mojitos?|prosecco|ap[eé]ritifs?|ap[eé]ros?|drinks?|boissons? alcoolis[ée]es?)(?:\s+(?:signatures?|maison|offerts?|à volont[eé]|fruit[ée]s?|frais|premium|millésim[ée]s?|de qualit[eé]|sp[ée]cia(?:l|le|les|ux)|du moment|exclusifs?|exclusives?))*(?:\s+(?:nomm[ée]e?|appel[ée]e?|baptis[ée]e?)\s+.+)?$`, 'i');
const PREPO = /^(avec|incluant|dont|plus|sans oublier)\s+/i;
// « le cocktail Miami Vice » : un alcool suivi de son nom propre compte aussi.
const alcoolSeul = (x) => ALCOOL_SEUL.test(x) || ALCOOL_SEUL.test(String(x).replace(/(?:\s+\p{Lu}[\p{L}'’-]*){1,3}$/u, ''));
export function sansAlcoolTexte(s = '') {
  return String(s || '').split(/(?<=[.!?])\s+/).map((ph) => {
    if (!RE_ALCOOLS.test(ph) && !/\b(?:shots?|spritz|mojitos?|prosecco)\b/i.test(ph)) return ph;
    const fin = (ph.match(/[.!?]+$/) || [''])[0], corps = ph.slice(0, ph.length - fin.length);
    // Morceaux séparés par « , » « et » « & » (énumération), séparateurs gardés.
    const parts = corps.split(/(,\s+|\s+et\s+)/);
    const items = [], seps = [];
    for (let i = 0; i < parts.length; i += 2) { items.push(parts[i]); if (i + 1 < parts.length) seps.push(parts[i + 1]); }
    const garde = [];
    let prepo = '', change = false, etPerdu = false;
    items.forEach((it, i) => {
      const t = it.trim(), sep = i ? seps[i - 1] : '';
      if (alcoolSeul(t)) { change = true; if (/\bet\b/.test(sep) || /\bet\b/.test(seps[i] || '')) etPerdu = true; const p = (t.match(PREPO) || [])[1]; if (p && !prepo) prepo = p; return; }
      // Fin de morceau « … élégante avec du champagne » : la fin alcoolisée part, la préposition passe au morceau suivant.
      const m = t.match(new RegExp(String.raw`^(.*\S)\s+(avec|incluant|dont)\s+(.+)$`, 'i'));
      if (m && alcoolSeul(m[3])) { change = true; garde.push({ t: m[1], sep, colle: m[2] }); return; }
      garde.push({ t: prepo && !PREPO.test(t) ? `${prepo} ${t}` : t, sep }); prepo = '';
    });
    if (!garde.length || !garde.some((g) => /\p{L}{3,}/u.test(g.t))) return '';
    if (!change) return ph;
    // Recolle avec les séparateurs d'origine ; un « et » perdu avec l'alcool retiré revient sur la dernière liaison.
    if (etPerdu && garde.length >= 2 && !garde.slice(1).some((g) => /\bet\b/.test(g.sep))) garde[garde.length - 1].sep = ' et ';
    let out = '';
    garde.forEach((g, i) => {
      if (!i) { out = g.t; return; }
      const prec = garde[i - 1];
      out += prec.colle ? ` ${PREPO.test(g.t) ? g.t : `${prec.colle} ${g.t}`}` : `${g.sep || ', '}${g.t}`;
    });
    return `${out.replace(/\s{2,}/g, ' ').trim()}${fin}`;
  }).filter(Boolean).join(' ');
}
const NOUVEL_AN_ACTU = /nouvel[- ]an|r[ée]veillon|new year|\bnye\b|saint[- ]sylvestre/i;
const WEEKEND_REPETE = /\bchaque\s+(?:vendredi|samedi|week-?end)|\bles\s+vendredis\s+et\s+samedis\b|\btous\s+les\s+(?:vendredis|samedis|week-?ends)\b/i;
const MOIS_ACTU = 'janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre';
const RE_DATE_ACTU = new RegExp(String.raw`\b(\d{1,2})(?:er)?\s+(${MOIS_ACTU})\b`, 'gi');
const SOIREES_NOUVEL_AN = /(?:\b(?:des|les|ses|sa|une|la)\s+)?soir[ée]es?\s+(?:nocturnes?\s+)?(?:du|de)\s+(?:nouvel[- ]an|r[ée]veillon|new year'?s? eve)\s*,?\s+et\s+/gi;
/** Panel tour 31 : actu qui écrit une date précise (« le 11 décembre ») sans jamais le 31/12, le 1/1 ni la Saint-Sylvestre, mais
 *  parle d'un Nouvel An : le Nouvel An n'est pas daté, il est retiré (titre, chapô, paragraphes). Renvoie false (rien à faire),
 *  le texte corrigé, ou null si le titre ne parle que du Nouvel An (actu écartée). */
export function nouvelAnSansDate({ titre = '', chapo = '', paragraphes = [] } = {}) {
  const tout = [titre, chapo, ...paragraphes].join(' ');
  if (!NOUVEL_AN_ACTU.test(tout) || /saint[- ]sylvestre/i.test(tout)) return false;
  const dates = [...tout.matchAll(RE_DATE_ACTU)].map((m) => [+m[1], sansAccent(m[2]).slice(0, 3)]);
  if (!dates.length || dates.some(([j, m]) => (j === 31 && m === 'dec') || (j === 1 && m === 'jan'))) return false;
  const net = (x) => String(x).replace(SOIREES_NOUVEL_AN, '').replace(/\s{2,}/g, ' ').trim();
  const t = net(titre), c = net(chapo);
  if (NOUVEL_AN_ACTU.test(t)) return null;
  return { titre: t, chapo: NOUVEL_AN_ACTU.test(c) ? '' : c, paragraphes: paragraphes.filter((p) => !NOUVEL_AN_ACTU.test(p)) };
}
// Contrôle terrain du 12/12/2026 (5 actus avec pour seule source « monacoinfo.com », « panda-events.com », « legifrance.gouv.fr »,
// ou une image d'events.europa.tips) : une source est un lien précis (la page de l'article ou de la publication), jamais la page
// d'accueil d'un site, une page de langue (« /fr/ ») ni un fichier image. Sinon l'actu n'est pas publiée (règle « 0 fake news »).
export const sourceActuPrecise = (u) => { let x; try { x = new URL(String(u || '')); } catch { return false; }
  if (!/^https?:$/.test(x.protocol)) return false;
  const chemin = x.pathname.replace(/\/+$/, '');
  if (!chemin || /^\/(?:[a-z]{2}(?:-[a-z]{2})?|index\.(?:html?|php))$/i.test(chemin)) return false;
  return !/\.(?:jpe?g|png|webp|gif|avif|svg|bmp|heic)$/i.test(chemin); };
export function filtrerActus(actus = [], { retirees = [], now = null } = {}) {
  const ecartees = [], gardees = [], vues = new Map();
  // Noms propres présents dans 3 titres ou plus : des lieux ou des marques, pas un sujet (panel tour 13).
  const freq = new Map(); for (const a of actus) for (const x of nomsTitre(a.titre)) freq.set(x, (freq.get(x) || 0) + 1);
  const frequents = new Set([...freq].filter(([, n]) => n >= 3).map(([x]) => x));
  for (const a0 of actus) {
    let titre = String(a0.titre || ''), chapo = String(a0.chapo || ''), paras = (a0.paragraphes || []).map(String);
    const tete = `${titre} ${chapo}`, tout = `${tete} ${paras.join(' ')}`;
    const ecarte = (raison) => ecartees.push({ titre, id: a0.id, raison });
    if (a0.type !== 'actu') {
      const e = { name: titre, description: `${chapo} ${paras[0] || ''}`, tags: [] };
      if ((horsSoiree(e) && !SOIREE.test(tete)) || TOUJOURS_HORS.test(tete) || HORS_ACTU.test(tete)) { ecarte('pas une soirée'); continue; }
      if (HORS_NUIT_ACTU.test(titre) && !SOIREE.test(titre)) { ecarte('pas la nuit'); continue; }
      if (/^france$/i.test(String(a0.ville || '').trim()) || HORS_ZONE_ACTU.test(`${a0.ville || ''} ${titre}`)) { ecarte('hors zone'); continue; }
      // 31/12/2026 (actus Bringue « à La Nuit Paris », « club parisien », « Parisiennes ») : texte qui cite une ville, des habitants ou
      // un lieu hors zone sans aucune commune de la zone (src/zone-source.mjs).
      if (zoneDeLaSource(tout).verdict === 'hors') { ecarte('hors zone'); continue; }
    } else if (!NUIT_PRATIQUE.test(tout)) { ecarte('pas la nuit'); continue; }
    if (ALCOOL_ACTU.test(tout) || OFFRE_ALCOOL.test(tout)) { ecarte('alcool mis en avant'); continue; }
    if (URGENCE.test(titre) || URGENCE.test(sansAccent(titre))) { ecarte('fausse rareté dans le titre'); continue; }
    // Panel tour 30 (concurrents : « une soirée New Year's Eve chaque vendredi et samedi, de minuit à 5 h ») : une actu de Nouvel An
    // (réveillon, NYE, New Year) qui le place « chaque vendredi / samedi » sans jamais dire le 31 se contredit : écartée.
    if (NOUVEL_AN_ACTU.test(tout) && WEEKEND_REPETE.test(tout) && !/\b31\b|saint[- ]sylvestre/i.test(tout)) { ecarte('Nouvel An annoncé chaque week-end (contradiction)'); continue; }
    const r = retirees.find((x) => actuSurSoireeRetiree(a0, x));
    if (r) { ecarte(`soirée retirée (${r.nom || r.url})`); continue; }
    // Panel tour 31 (concurrents : actu Naya « soirées du Nouvel An » alors que l'affiche annonce un showcase d'Alonzo le 11/12) :
    // une actu qui écrit une date précise, autre que le 31/12 ou le 1/1, ne parle pas d'un Nouvel An sans date (nouvelAnSansDate).
    const nd = nouvelAnSansDate({ titre, chapo, paragraphes: paras });
    if (nd === null) { ecarte('Nouvel An sans date, autre date annoncée'); continue; }
    if (nd) { titre = nd.titre; chapo = nd.chapo; paras = nd.paragraphes; }
    // Fausse rareté (« les places sont limitées ») et âge inventé : la phrase part, l'actu reste.
    // Panel tour 13 : phrases de remplissage retirées, villes déformées corrigées, dates relatives remplacées par la date.
    const net = (s) => sansDatesRelatives(corrigerVilles(s), a0.date);
    const propre = (s) => net(sansRemplissage(phrases(sansAlcoolTexte(sansUrgence(s))).filter((p) => !AGE_INVENTE.test(p)).join(' '))).trim(); // panel tour 25 : jamais d'alcool mis en avant
    const a = { ...a0, titre: titreActuFactuel(net(titre)), ville: corrigerVilles(a0.ville || ''), chapo: sansSoldOut(propre(chapo)), paragraphes: paras.map(propre).map(sansSoldOut).filter(Boolean) };
    if (!a.paragraphes.length) { ecarte('texte vide une fois nettoyé'); continue; }
    // Doublons : même publication source, ou même titre (aux mots vides près) le même jour. On garde la plus complète.
    const k1 = cleSource(a.source), k2 = `${[...motsActu(titre)].filter((m) => m.length >= 4).slice(0, 6).join(' ')}|${String(a.date || '').slice(0, 10)}`;
    // Contrôle terrain du 30/12/2026 (audit SEO : deux actus Mix Party, deux reels différents, même chapô mot pour mot) : même chapô = même actu.
    const chapoCle = (x) => sansAccent(x.chapo || '').replace(/[^a-z0-9]+/g, ' ').trim();
    const deja = (k1 && vues.get(`s|${k1}`)) || vues.get(`t|${k2}`) || gardees.find((g) => memeSujet(g, a, frequents) || (chapoCle(a).length >= 60 && chapoCle(g) === chapoCle(a)));
    if (deja) {
      const long = (x) => [x.chapo, ...x.paragraphes].join(' ').length;
      // Panel tour 30 : l'actu écartée garde son adresse, qui renvoie vers celle gardée (vers : id de l'actu gardée).
      if (long(a) > long(deja)) { gardees[gardees.indexOf(deja)] = a; ecartees.push({ titre: deja.titre, id: deja.id, raison: 'doublon', vers: a.id }); } else ecartees.push({ titre, id: a0.id, raison: 'doublon', vers: deja.id });
      for (const x of ecartees) if (x.vers === deja.id && long(a) > long(deja)) x.vers = a.id;
      const garde = long(a) > long(deja) ? a : deja;
      if (k1) vues.set(`s|${k1}`, garde); vues.set(`t|${k2}`, garde);
      continue;
    }
    gardees.push(a); if (k1) vues.set(`s|${k1}`, a); vues.set(`t|${k2}`, a);
  }
  return { actus: now ? rangerActus(gardees, now) : gardees, ecartees };
}

// --- Panel tour 18 (lot données) : actu reliée à SA soirée ---------------------------------------------------------------
// L'actu du Twiga (réveillon, 31/12) envoyait « Voir la soirée » vers le Friday Night du Jimmy'z (18/12) : deux mots en commun
// (« Monte », « Carlo ») suffisaient. L'actu du Bulldog Pompei n'avait aucun lien (sa soirée n'avait pas d'affiche). Règle, sans
// IA : la soirée liée a le même lieu (un mot propre du lieu, jamais la ville) ET une date écrite dans l'actu (« 31 décembre »,
// « réveillon », « Nouvel An » = 31/12) ; une seule soirée correspond, sinon aucun lien.
const MOTS_LIEU_VIDES = new Set(['monte', 'carlo', 'montecarlo', 'monaco', 'nice', 'cannes', 'antibes', 'toulon', 'juan', 'pins', 'saint', 'tropez', 'club', 'pub', 'bar', 'beach', 'plage', 'restaurant', 'rooftop', 'lounge', 'the', 'les', 'des', 'chez', 'casino', 'hotel', 'palais', 'salle', 'vieux', 'port', 'rue', 'avenue', 'boulevard', 'bis', 'nightclub', 'disco', 'discotheque', 'techno', 'house']);
const motsPropresLieu = (v) => new Set(sansAccent(String(v || '').split(/[,–—]| - /)[0]).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !MOTS_LIEU_VIDES.has(w) && !/^\d+$/.test(w)));
/** Dates de l'événement écrites dans l'actu (titre, chapô, paragraphes) ; « réveillon », « Nouvel An », « NYE » = 31/12. */
export function datesActuSoiree(a = {}) {
  const tout = { ...a, chapo: `${a.chapo || ''} ${(a.paragraphes || []).join(' ')}` };
  const d = datesEvenementActu(tout);
  const t = sansAccent(`${a.titre || ''} ${tout.chapo}`).toLowerCase();
  if (/r[ée]veillon|nouvel\W*an|new\W*year|\bnye\b|saint\W*sylvestre/.test(t)) {
    const pub = Date.parse(a.date) || Date.now(), an = new Date(pub).getUTCMonth() === 0 && new Date(pub).getUTCDate() <= 2 ? new Date(pub).getUTCFullYear() - 1 : new Date(pub).getUTCFullYear();
    d.push(`${an}-12-31`);
  }
  return [...new Set(d)].sort();
}
/** Soirée du site (objets { id, nom, lieu, jour, debut }) dont parle l'actu : même lieu et même date ; null sinon. */
export function soireeDeLActu(a = {}, soirees = []) {
  const texte = ` ${sansAccent(`${a.titre || ''} ${a.chapo || ''} ${(a.paragraphes || []).join(' ')}`).replace(/[^a-z0-9]+/g, ' ')} `;
  const dates = new Set(datesActuSoiree(a)); if (!dates.size) return null;
  const jours = (s) => { const t = Date.parse(s.debut); const l = [s.jour]; if (t) { l.push(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t)), new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t - 6 * 3600e3))); } return l.filter(Boolean); };
  const ok = (soirees || []).filter((s) => s && s.id && [...motsPropresLieu(s.lieu)].some((w) => texte.includes(` ${w} `)) && jours(s).some((j) => dates.has(j)));
  return ok.length === 1 ? ok[0] : null;
}

// --- Panel tour 18 (lot données) : texte d'une autre soirée du même lieu ------------------------------------------------
// Fiche « DJ RÉVOLTEK – Before Party » (21 h) avec la description de l'after du lendemain matin (« after de 05 h à 09 h avec
// OKILEBO ») : la recherche avait recopié le texte d'une autre soirée du même lieu. Le texte nomme une autre soirée du même lieu
// (à 3 jours au plus) par un mot propre de son nom, et aucun mot propre du nom de la fiche : il est retiré (jamais réécrit).
const MOTS_SOIREE_VIDES = new Set([...MOTS_GENERIQUES, 'before', 'after', 'dj', 'djs', 'techno', 'tekno', 'house', 'hard', 'rave', 'trance', 'progressive', 'psytrance', 'full', 'set', 'open', 'air', 'berlin', 'party', 'night', 'club', 'live', 'antre', 'vibes', 'music', 'musique', 'edition', 'session', 'invite', 'presente', 'presents', 'with', 'avec',
  // 11/12/2026 : « LA FEVER – ÉDITION SINNERS » (accroche « Show drag… ») retirée parce que « DRAG’S LEGACY » joue au même lieu :
  // un genre de spectacle n'est pas le nom d'une autre soirée.
  'drag', 'drags', 'cabaret', 'show', 'shows', 'karaoke', 'quiz', 'blind', 'test', 'concert', 'spectacle', 'humour', 'comedy', 'stand']);
const motsPropresSoiree = (e) => new Set([...motsSignif(`${e.name || ''} ${(Array.isArray(e.artistes) ? e.artistes : []).map((x) => (typeof x === 'string' ? x : x?.nom || '')).join(' ')}`)].filter((w) => w.length >= 4 && !MOTS_SOIREE_VIDES.has(w) && !motsSignif(`${e.venue || ''} ${e.address || ''}`).has(w)));
export function texteAutreSoiree(e, texte, autres = []) {
  if (!texte || !e?.venue) return '';
  const t = ` ${sansAccent(texte).replace(/[^a-z0-9]+/g, ' ')} `, a = Date.parse(e.start);
  const propres = motsPropresSoiree(e);
  // 28/12/2026 (contrôle du soir) : la ville compte aussi comme mot du lieu (« Réveillon du Nouvel An 2027 – Calypso Frejus » faisait
  // retirer la description de « MÊME PAS CAP ! », au Calypso de Fréjus le 1er janvier, parce qu'elle écrit « à Fréjus »).
  const lieuE = motsSignif(`${e.venue || ''} ${e.address || ''} ${e.city || ''}`);
  if (!propres.size || [...propres].some((w) => t.includes(` ${w} `))) return '';
  // 10/12/2026 (« Gare Croisette – Week of Parties ») : le programme de plusieurs jours (« du jeudi 10 au dimanche 13 ») cite les
  // soirées qu'il contient ; ce n'est pas le texte recopié d'une autre soirée.
  if (/ du (?:lundi |mardi |mercredi |jeudi |vendredi |samedi |dimanche )?\d{1,2} (?:[a-z]+ ){0,2}au (?:lundi |mardi |mercredi |jeudi |vendredi |samedi |dimanche )?\d{1,2} /.test(t)) return '';
  // 21/12/2026 (« BLOCK – édition spéciale Noël », lieu écrit « 116 Av. de Digne ») : l'accroche « le rap français prend le contrôle
  // du Naho » était retirée à cause de « Christmas by Naho ». Un mot présent dans le nom de deux autres soirées du même lieu
  // (« Christmas by Naho », « Naho Club New Year's Eve Party ») est le nom du club, pas celui d'une soirée.
  const vus = new Map();
  for (const g of autres) if (g !== e && g?.venue && memeLieuNomme(g, e) && nomCle(g.name) !== nomCle(e.name)) for (const w of motsPropresSoiree(g)) vus.set(w, (vus.get(w) || 0) + 1);
  const nomDuLieu = new Set([...vus].filter(([, n]) => n >= 2).map(([w]) => w));
  for (const g of autres) {
    if (g === e || !g?.venue || !memeLieuNomme(g, e) || nomCle(g.name) === nomCle(e.name)) continue;
    const ecart = Math.abs(Date.parse(g.start) - a);
    if (!(ecart <= 3 * 864e5) || ecart < 3600e3) continue; // même heure : la même soirée annoncée deux fois (la fusion s'en charge)
    // un mot du lieu de la fiche (« Gare Croisette ») n'est pas le nom de l'autre soirée
    const w = [...motsPropresSoiree(g)].find((x) => !propres.has(x) && !lieuE.has(x) && !nomDuLieu.has(x) && t.includes(` ${x} `));
    if (w) return `décrit une autre soirée du lieu (${g.name})`;
  }
  return '';
}
