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
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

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

/** Le lieu de la soirée est connu dans une autre ville (Technoël au « Dieze Warehouse », Montpellier, classé à Nice). */
export function lieuAilleurs(e, lieux = lieuxAilleurs()) {
  const lieu = ` ${motsLieu(e.venue)} `, ville = motsLieu(e.city);
  for (const [l, v] of lieux) if (lieu.includes(` ${l} `) && motsLieu(v) !== ville) return v;
  return '';
}

// --- Phrases ------------------------------------------------------------------------------------------------------------
const phrases = (s) => String(s || '').split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);
// Urgence et fausse rareté (CLAUDE.md : « pas de fausse rareté »).
export const URGENCE = /\bvite\b|d[ée]p[êe]che|ne tarde|sans tarder|plus que \d|derni[eè]res? (places?|billets?|tickets?)|places? (tr[eè]s )?limit[ée]es?|entr[ée]e(s)? (est |sont )?limit[ée]e|nombre de places|jauge limit|tr[eè]s demand[ée]|s'arrachent|ne (pas )?(rate|manque)[sz]? (pas )?|pour ne (pas|rien) (rater|manquer)|% des places|d[ée]j[aà] vendu|sold.?out imminent|risque de sold|avant qu'il ne soit trop tard|premiers arriv[ée]s/i;
// Promesses qu'aucune source vérifiée ne porte (et alcool mis en avant) : jamais affichées.
export const PROMESSE = /navettes?|open.?bar|shots?\b|boissons? offerte|consos? offerte|consommations? offerte|verres? offert|cocktail offert|r[ée]ductions? sur les (verres|boissons)|free (shots?|drinks?)|vip (garanti|guaranteed)|guaranteed|coupe.?file|vestiaire gratuit|parking gratuit/i;

/** Retire les tournures d'urgence : « …, alors prends vite ta place » est coupé ; sinon la phrase entière part. */
export function sansUrgence(s) {
  return phrases(s).map((p) => {
    if (!URGENCE.test(sansAccent(p)) && !URGENCE.test(p)) return p;
    const coupe = p.split(/\s*,\s*(?:alors|donc|et)\s+/i)[0];
    return coupe !== p && !URGENCE.test(coupe) && coupe.length > 15 ? `${coupe.replace(/[,;:\s]+$/, '')}.` : '';
  }).filter(Boolean).join(' ');
}

const montant = (x) => Number(String(x).replace(',', '.'));
/** Prix connus de la soirée (prix + offres), pour vérifier ceux du texte. */
export const prixConnus = (e) => [e.price, ...(e.offres || []).map((o) => o.prix)].filter((x) => typeof x === 'number' && isFinite(x) && x >= 0);

/** Retire les phrases dont le prix contredit les prix connus, et les promesses non vérifiées. */
export function sansPrixNiPromesseFausse(s, e) {
  const connus = prixConnus(e), payants = connus.filter((x) => x > 0), min = payants.length ? Math.min(...payants) : null;
  return phrases(s).map((p) => {
    // Promesse : on garde le début de la phrase s'il tient seul (« Le tarif est de 10 € avec un shot offert » → « Le tarif est de 10 €. »).
    const m = p.match(PROMESSE);
    if (m) {
      const debut = p.slice(0, m.index).replace(/\s*(?:,|;|:|\+|\bavec|\bet|\bdes|\bdu|\bun|\bune|\bles?|\bla|\bplus|\bainsi que|\binclut|\bcompris)\s*$/gi, '').replace(/\s*(?:,|;|:|\+|\bavec|\bet|\bdes|\bun|\bune|\bles?|\bla)\s*$/gi, '').trim();
      p = debut.length >= 10 && !PROMESSE.test(debut) && !/\b(avec|et|de|des|du|un|une|les?|la)$/i.test(debut) ? `${debut}.` : '';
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

// Fautes repérées dans les textes générés (accents manquants, genre).
const FAUTES = [
  [/\b(la|une) line[\s‑-]?up\b/gi, (m, d) => `${/^[LU]/.test(d) ? (d[0] === 'L' ? 'Le' : 'Un') : d.toLowerCase() === 'la' ? 'le' : 'un'} line-up`],
  [/\bline[\s‑-]?up familial(e)?\b/gi, 'line-up'],
  [/\b(\d+(?:[.,]\d{1,2})?)\s*euros?\b/gi, '$1 €'],
  [/\bdes (\d)/g, 'dès $1'], [/\bDes (\d)/g, 'Dès $1'],
  [/\ba partir de\b/g, 'à partir de'], [/\bA partir de\b/g, 'À partir de'],
  [/\bjusqu'a\b/g, "jusqu'à"],
];
const ACCENTS = { soiree: 'soirée', soirees: 'soirées', entree: 'entrée', entrees: 'entrées', deja: 'déjà', acces: 'accès', debut: 'début', fete: 'fête', fetes: 'fêtes', annee: 'année', reveillon: 'réveillon', special: 'spécial', speciale: 'spéciale', ambiance_: 'ambiance', decembre: 'décembre', fevrier: 'février', aout: 'août', reserve: 'réservé', reservee: 'réservée', reservation: 'réservation', electronique: 'électronique', evenement: 'événement', evenements: 'événements', ecran: 'écran', etudiant: 'étudiant', etudiants: 'étudiants', etudiante: 'étudiante', etudiantes: 'étudiantes', theme: 'thème', premiere: 'première', derniere: 'dernière', tres: 'très', apres: 'après', bientot: 'bientôt', gratuite_: 'gratuite' };
/** Corrige les fautes connues sans toucher au reste. */
export function corrigerFautes(s) {
  let t = String(s || '');
  for (const [re, r] of FAUTES) t = t.replace(re, r);
  return t.replace(/\b[A-Za-z]+\b/g, (w) => { const c = ACCENTS[w.toLowerCase()]; if (!c) return w; return w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? c[0].toUpperCase() + c.slice(1) : c; });
}

/** Texte affiché d'une soirée (description ou accroche) : urgence, promesses, prix faux et fautes retirés. */
export function texteVerifie(s, e) { return corrigerFautes(sansPrixNiPromesseFausse(sansUrgence(s), e)).replace(/\s{2,}/g, ' ').trim(); }

// --- Ce qui n'est pas une soirée ----------------------------------------------------------------------------------------
// Spectacles, ateliers, rencontres, sports… : jamais dans l'agenda des soirées, même avec un DJ (« Sip & Sketch », échecs).
export const HORS_SOIREE = /ventriloq|panacloc|\bsketch\b|[ée]checs|\bchess\b|foodies|new friends|social club|speed.?dating|networking|marketing club|afterwork d'entreprise|holiday on ice|sur glace|patinoire|patin(age)? [àa] glace|\bateliers?\b|workshop|masterclass|cours de (danse|cuisine|yoga|dessin|peinture)|visite guid[ée]e|randonn[ée]e|\byoga\b|m[ée]ditation|d[ée]gustation|cin[ée]ma of|projection|cin[ée]-?(club|concert)|\bmagicien|\bcirque\b|marionnette|th[ée][âa]tre|\bop[ée]ra\b|\bballet\b|exposition|vernissage/i;
// Une vraie marque de soirée (concert, DJ, club, festival) fait passer les cas limites (« vernissage + DJ set », « opéra » d'un club).
const SOIREE = /\bdjs?\b|dj set|clubbing|\bclub\b|party|techno|tekno|\bhouse\b|\brave\b|festival|concert|\blive\b|showcase|open ?air|electro|shatta|afro|dancehall|reggaeton|hip.?hop|\brap\b|disco|after\b/i;
const TOUJOURS_HORS = /ventriloq|panacloc|\bsketch\b|[ée]checs|\bchess\b|foodies|new friends|speed.?dating|networking|marketing club|holiday on ice|sur glace|patinoire/i;

/** Pas une soirée : jamais dans l'agenda des soirées (les données restent dans les relevés). */
export function horsSoiree(e) {
  const t = `${e.name || ''} ${e.description || ''} ${(e.tags || []).join(' ')}`;
  if (TOUJOURS_HORS.test(`${e.name || ''} ${(e.tags || []).join(' ')}`) || TOUJOURS_HORS.test(String(e.description || '').slice(0, 200))) return true;
  return HORS_SOIREE.test(`${e.name || ''} ${(e.tags || []).join(' ')}`) && !SOIREE.test(t);
}

// --- Styles -------------------------------------------------------------------------------------------------------------
const TECHNO_TAG = /techno|tekno|hardtek|acid|hard ?groove|schranz|industrial|rave|psytrance|trance|gabber|hardcore|tribe|mental|minimal|\bhard\b/;
const TECHNO_TXT = /techno|tekno|hardtek|acid|rave|schranz|hard ?groove|industrial|psytrance|trance|gabber|hardcore|tribe|warehouse|minimal|\bbpm\b|berlin|mental|kick/;
const SHATTA_TAG = /shatta|dancehall|reggae|\bdub\b|sound ?system|bouyon|kompa|zouk|soca|afro|amapiano|baile|caribb|carib/;
const SHATTA_TXT = /shatta|dancehall|reggae|\bdub\b|sound ?system|bouyon|kompa|zouk|soca|afro|amapiano|baile|cara[iï]b|caribb|antill|tropical/;

/** Étiquettes de style que le texte de la soirée ne confirme pas : retirées (seulement quand il y a un vrai texte). */
export function stylesVerifies(e) {
  const tags = Array.isArray(e.tags) ? e.tags : [];
  const desc = `${e.description || ''}`;
  if (!tags.length || desc.length < 150) return e;
  const txt = sansAccent(`${e.name || ''} ${desc} ${e.accroche || ''}`);
  const retirer = (tg) => { const n = sansAccent(tg); return (TECHNO_TAG.test(n) && !/tech ?house/.test(n) && !TECHNO_TXT.test(txt)) || (SHATTA_TAG.test(n) && !SHATTA_TXT.test(txt)); };
  const retires = tags.filter(retirer);
  return retires.length ? { ...e, tags: tags.filter((t) => !retirer(t)), _tags_retires: retires } : e;
}

// --- Liens --------------------------------------------------------------------------------------------------------------
// Page ville, lieu, organisateur, artiste, recherche ou accueil d'une billetterie : jamais un bouton « Billets ».
export const LIEN_GENERIQUE = /shotgun\.live\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:cities|venues|organizers|organisateurs|artists|search)\b|ra\.co\/(?:clubs|promoters|dj)\/|ra\.co\/events\/[a-z]{2}\/[a-z-]+\/?$|infoconcert\.com\/(?:salle|artiste|ville)\/|xceed\.me\/[a-z]{2}\/[a-z-]+\/(?:events|venue|club)\/?$|dice\.fm\/(?:venue|browse|bundles?)\/|eventbrite\.[a-z.]+\/(?:d|o|b)\/|allevents\.in\/[a-z-]+\/?(?:all|events|tonight|this-weekend)?\/?$|ticketmaster\.fr\/fr\/(?:salle|ville|artiste|resultat)|fnacspectacles\.com\/(?:city|place|artist)\//i;
// Page d'agenda, de programme ou de billetterie d'un lieu (toutes ses soirées), rubrique d'un agenda (jds « electro-335_B »).
const PAGE_LISTE = /^https?:\/\/[^/]+\/(?:[a-z]{2}\/)?(?:agenda|evenements|events|billetterie|programmation|programme|soirees|tickets)\/?(?:[?#].*)?$|jds\.fr\/.*\/agenda\/[a-z-]+-\d+_[a-z]\/?$|teufyparty\.com|shotgun\.fr\/[a-z0-9-]+\/?$/i;
const ACCUEIL = /^https?:\/\/[^/]+\/?(?:(?:fr|en)\/?)?(?:[?#].*)?$/i;
export const lienGenerique = (u) => !!u && (LIEN_GENERIQUE.test(u) || PAGE_LISTE.test(u) || ACCUEIL.test(u));

let MORTS;
/** Liens confirmés morts (404 / 410 relevés par le contrôle des liens ou le panel) : contenus/liens-morts.json. */
export function liensMorts() { return (MORTS ??= new Set((lire('contenus/liens-morts.json', {}).liens || []).map((x) => normUrl(x.url || x)))); }
const normUrl = (u) => String(u || '').trim().replace(/^http:/, 'https:').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();

const MOTS_VIDES = new Set(['billet', 'billets', 'tickets', 'ticket', 'event', 'events', 'evenement', 'soiree', 'party', 'night', 'club', 'live', 'with', 'avec', 'the', 'and', 'les', 'des', 'nice', 'cannes', 'monaco', 'toulon', 'antibes', 'france', 'concert', 'presente', 'presents', '2026', '2027']);
const motsSignif = (s) => new Set(sansAccent(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !MOTS_VIDES.has(w) && !/^\d+$/.test(w)));
/** Morceau « nom de l'événement » d'une adresse de billetterie (sinon null : on ne juge pas). */
function slugEvenement(u) {
  const m = String(u || '').match(/shotgun\.live\/(?:[a-z]{2}\/)?events?\/([a-z0-9-]+)|ticketmaster\.[a-z.]+\/.*manifestation\/([a-z0-9-]+?)-billet|eventbrite\.[a-z.]+\/e\/([a-z0-9-]+?)-(?:tickets|billets)-\d|dice\.fm\/event\/[a-z0-9]+-([a-z0-9-]+)|xceed\.me\/.*\/event\/([a-z0-9-]+)|\/evenements?\/([a-z0-9-]+)/i);
  return m ? m.slice(1).find(Boolean) : null;
}
/** L'offre vend une autre soirée : son adresse nomme d'autres artistes et aucun mot du nom de la soirée. */
export function offreAutreSoiree(o, e) {
  const s = slugEvenement(o.url); if (!s) return false;
  const lieu = motsSignif(`${e.venue || ''} ${e.city || ''}`);
  const reste = [...motsSignif(s.replace(/-/g, ' '))].filter((w) => !lieu.has(w) && !/^\d/.test(w));
  if (!reste.length) return false;
  const nom = motsSignif(`${e.name || ''} ${(e.artistes || []).join(' ')}`);
  return !reste.some((w) => nom.has(w) || [...nom].some((n) => n.length >= 5 && (n.startsWith(w) || w.startsWith(n))));
}

/** Liens de la soirée : générique, mort ou d'une autre soirée = retiré ; le lien principal devient la première offre exacte, sinon rien. */
export function liensPropres(e, morts = liensMorts()) {
  const bon = (u) => /^https?:\/\//.test(u || '') && !lienGenerique(u) && !morts.has(normUrl(u));
  const offres = (e.offres || []).filter((o) => bon(o.url) && !offreAutreSoiree(o, e));
  const retires = (e.offres || []).length - offres.length;
  let url = e.url;
  if (url && (!bon(url) || offreAutreSoiree({ url }, e))) url = offres[0]?.url || (bon(e.lien_verifie) ? e.lien_verifie : '');
  const lien_verifie = e.lien_verifie && !bon(e.lien_verifie) ? (url || '') : e.lien_verifie;
  if (url === e.url && !retires && lien_verifie === e.lien_verifie) return e;
  return { ...e, url, ...(e.offres ? { offres } : {}), ...(e.lien_verifie !== undefined ? { lien_verifie } : {}), _lien_retire: (e.url !== url ? [e.url] : []).concat(retires ? ['offres'] : []) };
}

// --- Doublons -----------------------------------------------------------------------------------------------------------
const heureParis = (t) => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t)).replace(':', '');
const nomCle = (s) => sansAccent(s).replace(/[^a-z0-9]+/g, ' ').trim();
const rangSource = (e) => (/instagram\.com/.test(e.url || '') || /instagram/i.test(e.source_site || '') ? 1 : 0);

/** Même soirée lue sans heure (0 h 00, post Instagram) et avec son heure (billetterie), même ville, 2 mots du nom en commun. */
export function fusionnerSansHeure(events) {
  const out = [...events];
  for (const e of events) {
    const t = Date.parse(e.start); if (!t || heureParis(t) !== 0) continue;
    const m = motsSignif(e.name);
    const autre = out.find((g) => g !== e && Date.parse(g.start) && heureParis(Date.parse(g.start)) !== 0 && Math.abs(Date.parse(g.start) - t) < 24 * 3600e3
      && nomCle(g.city) === nomCle(e.city) && [...motsSignif(g.name)].filter((w) => m.has(w)).length >= 2);
    if (!autre || rangSource(autre) > rangSource(e)) continue;
    for (const [k, v] of Object.entries(e)) if (v && (autre[k] == null || autre[k] === '')) autre[k] = v;
    (autre.doublons ||= []).push(e.url || e.name);
    out.splice(out.indexOf(e), 1);
  }
  return out;
}

/** Même annonce copiée sur plusieurs dates (même nom, même lieu, même lien) : une carte, la prochaine date, les autres à part. */
export function regrouperRepetitions(events, now = Date.now()) {
  const groupes = new Map();
  for (const e of events) {
    const k = e.url && !lienGenerique(e.url) ? `${nomCle(e.name)}|${nomCle(e.venue)}|${normUrl(e.url)}` : null;
    if (!k) { groupes.set(Symbol('seul'), [e]); continue; }
    (groupes.get(k) || groupes.set(k, []).get(k)).push(e);
  }
  const out = [];
  for (const g of groupes.values()) {
    if (g.length === 1) { out.push(g[0]); continue; }
    const tri = [...g].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    const premier = tri.find((x) => Date.parse(x.start) > now - 6 * 3600e3) || tri[0];
    out.push({ ...premier, autres_dates: tri.filter((x) => x !== premier).map((x) => x.start) });
  }
  return out;
}

// --- Tout ensemble ------------------------------------------------------------------------------------------------------
/**
 * Applique les règles 1 à 6 à une liste de soirées (déjà nettoyées par qualite-soirees : dates corrigées).
 * Rend { soirees, ecartees: [{ name, start, raison }] }.
 */
export function filtrerAgenda(events, { now = Date.now(), lieux = lieuxAilleurs(), morts = liensMorts() } = {}) {
  const ecartees = [], gardees = [];
  for (const e0 of events) {
    if (horsSoiree(e0)) { ecartees.push({ name: e0.name, start: e0.start, raison: 'pas une soirée' }); continue; }
    const ailleurs = lieuAilleurs(e0, lieux);
    if (ailleurs) { ecartees.push({ name: e0.name, start: e0.start, raison: `lieu connu à ${ailleurs}` }); continue; }
    let e = liensPropres(e0, morts);
    const d = dateContredite(e, e.description) || lieuContredit(e, e.description, lieux);
    const a = dateContredite(e, e.accroche) || lieuContredit(e, e.accroche, lieux);
    if (dateContredite(e, e.description) && dateContredite(e, e.accroche)) { ecartees.push({ name: e.name, start: e.start, raison: `date douteuse (texte et accroche : ${dateContredite(e, e.description)})` }); continue; }
    if (d) e = { ...e, description: '', _description_retiree: d };
    if (a) e = { ...e, accroche: '', _accroche_retiree: a };
    const desc = texteVerifie(e.description, e), acc = texteVerifie(e.accroche, e);
    if (desc !== (e.description || '') || acc !== (e.accroche || '')) e = { ...e, ...(e.description != null ? { description: desc } : {}), ...(e.accroche != null ? { accroche: acc } : {}) };
    gardees.push(stylesVerifies(e));
  }
  return { soirees: regrouperRepetitions(fusionnerSansHeure(gardees), now), ecartees };
}
