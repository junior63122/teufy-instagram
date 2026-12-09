// Organisateur écrit dans la soirée elle-même (panel tour 15, lot données, 09/12/2026 : 21 fiches sur 73 sans « Organisé par »
// alors que l'affiche ou la source le nomme, « Reggae Lovers 06 présente »). Sans IA : « X présente », « X presents »,
// « organisé par X », « by X » dans le titre, la description ou le texte lu sur l'affiche (Tesseract, contenus/affiches-dates-lues.json).
// Jamais deviné : un nom qui n'est pas écrit tel quel n'est pas repris ; dans le doute, rien.
import { contexteComptes } from './comptes.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const sansAccent = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const VIDES = /^(?:on|nous|il|elle|ils|elles|qui|que|ce|cette|ceci|cela|ca|voici|la ville|la mairie|teufy|l'equipe|le club|le bar|le lieu|la soiree|la nuit|this|we|he|she|they|it|who|and|et|ou|the|le|la|les|un|une|des|du|de|a|en|avec|pour|par|sur|chez|tout|toute|tous|all|new|nouvelle|nouveau|edition|soiree|party|night|event|evenement)$/;
// Mots trop courants pour confirmer un nom lu sur une affiche (styles, fêtes, mots de soirée).
const MOTS_COMMUNS = new Set(['reggae', 'techno', 'house', 'electro', 'afro', 'shatta', 'latino', 'salsa', 'jazz', 'funk', 'soul', 'disco', 'rock', 'club', 'party', 'night', 'soiree', 'live', 'music', 'musique', 'events', 'event', 'production', 'productions', 'prod', 'nice', 'cannes', 'toulon', 'monaco', 'antibes', 'noel', 'christmas', 'nouvel', 'sound', 'system', 'festival', 'association', 'asso', 'collectif', 'crew', 'presente', 'presentent', 'lovers', 'friends', 'family', 'records', 'agency']);
const MOT_TEMPS = /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|ce soir|tonight|demain|billets?|tickets?|entree|gratuit|free|prix|tarif)\b/;

function propre(n) {
  let x = String(n || '').replace(/[«»"“”]/g, '').replace(/^[\s\-–—|•:.,!]+|[\s\-–—|•:.,!]+$/g, '').replace(/\s{2,}/g, ' ').trim();
  x = x.replace(/^(?:et|and|&)\s+/i, '');
  return x;
}
/** Le nom trouvé ressemble-t-il à un nom d'organisateur ? (1 à 5 mots, pas un mot vide, pas une date, une majuscule ou un chiffre au début). */
export function nomOrganisateurPlausible(n) {
  const x = propre(n);
  if (x.length < 3 || x.length > 40) return false;
  const mots = x.split(/\s+/);
  if (mots.length > 5) return false;
  if (!/^[A-Z0-9À-Ý@]/.test(x)) return false;
  const s = sansAccent(x);
  if (VIDES.test(s) || MOT_TEMPS.test(s)) return false;
  if (/^(?:on|nous|je|j|il|elle|ils|elles|qui|ce|c|cette|vous|tu|we|i|he|she|they|it|this|voici|ici|ensemble)\b/.test(s)) return false; // une phrase, pas un nom
  if (!/[a-z]{2}/.test(s)) return false;
  if (/^\d+$/.test(s.replace(/\s/g, ''))) return false;
  return true;
}

const RE_PRESENTE = /(?:^|[\n|•·:.!?]\s*|\s[-–—]\s)([A-Z0-9À-Ý@][^\n|•·:.!?]{1,40}?)\s+(?:pr[ée]sentent|pr[ée]sente|presents|present|PR[ÉE]SENTENT|PR[ÉE]SENTE|PRESENTS?)\b/gu;
// Panel tour 16 : « Une soirée présentée par Reggae Lovers 06 » (Eventbrite) compte comme « organisé par ».
const RE_ORGANISE = /\b(?:organis[ée]e?s?|pr[ée]sent[ée]e?s?)\s+par\s+([A-Z0-9À-Ý@][^\n,;.!?()]{1,40})/giu;
// Panel tour 22 (XMASROC au Castelroc : « Organisateurs : Le Castelroc & Munegu Infinity Events » en fin de page Eventbrite,
// fiche « Organisateur non précisé ») : la ligne « Organisateur(s) : X », « Organizer: X », « Organisé par : X » nomme l'organisateur
// (le premier nommé d'une liste, comme pour « présentent »).
const RE_ORGANISATEURS = /(?:^|\n|[.!?]\s)\s*(?:organisateurs?|organisatrices?|organizers?|organisers?|organis[ée]e? par)\s*:\s*([\p{Lu}\p{N}@][^\n]{1,60})/giu;
// « by X » seulement après un mot de soirée (« X-Mas Party by Nightcore ») : « Coldplay Tribute by Coldshivers » nomme le groupe.
const RE_BY = /\b(?:party|soir[ée]e|night|rave|session|sessions|edition|showcase|club|takeover|nite)\s+(?:by|par)\s+([A-Z0-9À-Ý@][\w'’&.\- ]{1,30}?)(?=\s*(?:$|[\n,;:!?()|•\-–—]|\s(?:au|at|à|a|@|le|la|les|du|de|pour|for)\b))/giu;

// « le collectif Les Bonnes Franquettes », « avec le crew Coachellito » : suite de mots à majuscule après le mot. Jamais « label »
// (« le cofondateur du label Bromance » nomme le label de l'artiste) ni « l'album collectif X ».
const RE_COLLECTIF = /\b(?:[Ll]e|[Dd]u|[Aa]u|[Tt]he)\s+(?:collectif|crew|association|asso)\s+(?:(?:house|techno|electro|rap|afro|reggae|tekno|niçois|nicois|toulonnais|cannois|local|de\s+DJs?)\s+)?((?:[\p{Lu}\p{N}][\p{L}\p{N}'’&-]*)(?:\s+(?:(?:de|des|du|d'|la|le|les|of|the)\s+)?[\p{Lu}\p{N}][\p{L}\p{N}'’&-]*){0,4})/gu;

/** Nom écrit tout en capitales (affiche lue) remis en casse normale : « PANDA EVENTS » → « Panda Events » ; mots de 3 lettres ou moins (« DJ », « QDP ») et chiffres gardés. */
export function casseNom(n) {
  const x = String(n || '');
  if (!/[A-ZÀ-Ý]{3}/.test(x) || /[a-zà-ÿ]/.test(x)) return x;
  return x.split(/(\s+)/).map((m, i) => (/^\s+$/.test(m) || m.length <= 3 || /\d/.test(m) ? m : m[0] + m.slice(1).toLowerCase())).join('');
}
// Panel tour 20 (NŌR, So Blue Antibes : « A CREATIVE COLLABORATION / Maison ALEXIA × HOBI » sur l'affiche) : la ligne qui suit
// « collaboration » (ou « collaboration entre / between / avec / with X ») nomme les organisateurs associés. Lue sur l'affiche
// seulement, et créditée seulement si elle est confirmée (compte de la soirée, mot propre de ses textes ou compte d'organisateur
// connu de Teufy, contenus/organisateurs.json, au nom identique).
const RE_COLLAB = /\bcollaboration\s*(?:(?:entre|between|avec|with)\s+|[:\-–—]?\s*\n\s*)([\p{Lu}\p{N}][^\n]{2,44})/giu;
/** « Maison ALEXIA × HOBI » → « Maison Alexia × Hobi » : mots en capitales de 4 lettres ou plus remis en casse normale, sigles gardés. */
export const casseMots = (n) => String(n || '').split(/(\s+)/).map((m) => (/^[A-ZÀ-Ý]{4,}$/.test(m) ? m[0] + m.slice(1).toLowerCase() : m)).join('');
export function collaborationDuTexte(texte) {
  const out = [];
  for (const m of String(texte || '').matchAll(RE_COLLAB)) {
    const parts = m[1].replace(/[|•·].*$/, '').split(/\s+(?:x|×|&|et|and)\s+/i).map((p) => casseMots(propre(p))).filter(Boolean);
    if (parts.length >= 1 && parts.length <= 3 && parts.every(nomOrganisateurPlausible)) out.push(parts.join(' × '));
  }
  return out;
}
// Comptes d'organisateurs connus de Teufy (suivis ou repérés par la recherche) : servent seulement à confirmer l'orthographe d'un nom lu.
let ANNUAIRE;
const annuaireOrganisateurs = () => (ANNUAIRE ??= (() => { try { const o = JSON.parse(readFileSync(fileURLToPath(new URL('../contenus/organisateurs.json', import.meta.url)), 'utf8'));
  return [...(o.comptes || []), ...(o.suggeres || []), ...(o.partenaires || []).map((x) => (typeof x === 'string' ? x : x?.instagram))].map((h) => sansAccent(h).replace(/[^a-z0-9]/g, '')).filter((h) => h.length >= 5); } catch { return []; } })());
/** Le nom (ou une de ses parties « A × B ») est exactement celui d'un compte d'organisateur connu (« Maison Alexia » = @maisonalexia). */
export const nomDeLAnnuaire = (n, annuaire = annuaireOrganisateurs()) => String(n || '').split(/\s+×\s+/).some((p) => { const k = sansAccent(p).replace(/[^a-z0-9]/g, ''); return k.length >= 6 && annuaire.includes(k); });

/** Organisateurs nommés dans un texte, dans l'ordre de confiance (« organisé par » > « présente » > « by »). */
export function organisateursDuTexte(texte, { titre = false } = {}) {
  const t = String(texte || '');
  const out = [];
  // Panel tour 16 (Brodinski : « PANDA EVENTS, LE 109 ET LA VILLE DE NICE PRÉSENTENT ») : une liste de co-organisateurs donne le
  // premier nommé ; un nom écrit tout en capitales sur l'affiche est remis en casse normale (« Panda Events »).
  const ajoute = (n) => { for (const brut of [n, String(n || '').split(/\s*,\s*|\s+(?:et|and|&)\s+/i)[0]]) { const x = casseNom(propre(brut)); if (nomOrganisateurPlausible(x)) { if (!out.some((y) => sansAccent(y) === sansAccent(x))) out.push(x); return; } } };
  for (const m of t.matchAll(RE_ORGANISATEURS)) ajoute(m[1]);
  for (const m of t.matchAll(RE_ORGANISE)) ajoute(m[1]);
  for (const m of t.matchAll(RE_PRESENTE)) ajoute(m[1]);
  for (const m of t.matchAll(RE_COLLECTIF)) ajoute(m[1]);
  // « by X » seulement dans un titre (« X-Mas Party by Nightcore ») : dans une description, « par » suit trop de verbes.
  if (titre) for (const m of t.matchAll(RE_BY)) ajoute(m[1]);
  return out;
}

/**
 * Organisateur de la soirée e ({ name, description, accroche, venue, artistes }) écrit dans son titre, sa description ou le
 * texte lu sur son affiche (`texteAffiche`). Rend '' si rien de sûr. Jamais le nom d'un artiste de la soirée (un DJ « présente »
 * son set), jamais Teufy.
 */
export function organisateurDeLaSoiree(e = {}, texteAffiche = '') {
  const artistes = new Set((e.artistes || []).map((a) => sansAccent(typeof a === 'string' ? a : a?.nom)));
  // Lecture d'affiche (Tesseract) : elle coupe des lettres (« CHARD WALTER PRODUCTIONS » pour « RICHARD WALTER… ») ; un nom lu
  // sur l'affiche n'est repris que s'il est confirmé par un compte Instagram de la soirée ou par un mot propre de ses textes.
  const textes = sansAccent(`${e.name || e.nom || ''} ${e.description || ''} ${e.accroche || ''} ${e.texte_complet || ''} ${e.url || ''}`);
  const confirme = (n) => (e.instagram || []).some((c) => compteDuNom(c, n))
    || (sansAccent(n).match(/[a-z0-9]{4,}/g) || []).some((m) => !MOTS_COMMUNS.has(m) && new RegExp(`\\b${m}\\b`).test(textes))
    || nomDeLAnnuaire(n);
  const candidats = [
    ...organisateursDuTexte(e.name || e.nom, { titre: true }),
    // Panel tour 20 : description complète de la page de la billetterie (texte_complet, src/extract.mjs) lue aussi.
    ...organisateursDuTexte(`${e.description || ''}\n${e.accroche || ''}\n${e.texte_complet || ''}`),
    ...[...organisateursDuTexte(texteAffiche), ...collaborationDuTexte(texteAffiche)].filter(confirme),
  ];
  const nom = candidats.find((c) => !artistes.has(sansAccent(c)) && !/teufy/i.test(c));
  return nom || '';
}

/** Compte Instagram compatible avec le nom (« lesbonnesfranquettes_officiel » et « Les Bonnes Franquettes ») : sinon le nom n'est pas
 *  affiché à côté du compte, pour ne jamais coller un nom à un autre compte. */
export function compteDuNom(compte, nom) {
  const c = sansAccent(compte).replace(/[^a-z0-9]/g, ''), n = sansAccent(nom).replace(/[^a-z0-9]/g, '');
  if (!c || n.length < 3) return false;
  return c.includes(n.slice(0, Math.min(n.length, 8))) || n.includes(c.slice(0, Math.min(c.length, 8)));
}

/**
 * Crédit « Organisé par » d'une soirée (panel tour 16, 09/12/2026). `nom` : organisateur écrit (source, affiche, billetterie) ;
 * `compte` : compte retenu par défaut ; `comptes` : comptes confirmés de la soirée ; `nommes` : comptes donnés par la source, dans
 * l'ordre ; `compteLieu` : compte Instagram du lieu.
 *  - Un nom écrit passe devant le compte du lieu : il garde le compte qui porte son nom, sinon aucun compte (jamais « Panda Events
 *    @frigo.16 »).
 *  - Sans nom écrit, le compte du lieu n'est pas crédité quand la source nomme d'abord un autre compte (RFM Party 80 : « rfmfrance »
 *    puis « zenithdetoulon » ; la salle n'est pas le producteur de la tournée).
 */
// Panel tour 17 (régression du tour 16 : 6 organisateurs de moins pour Google) : quand le lieu n'est plus crédité parce que la source
// nomme d'abord un autre compte, ce premier compte (corrigé par contenus/comptes-corrections.json) est crédité s'il est VÉRIFIÉ
// (contenus/comptes-verifies.json, ok) ou suivi : « pandaevents » → @pandaevents06, Panda Events, pour Mungo's Hi-Fi au 109.
// Un compte non vérifié n'est jamais affiché (règle du directeur : on ne tague que des comptes vérifiés) : rien, comme avant.
export function compteVerifie(h) {
  const x0 = String(h || '').trim().replace(/^@/, '').toLowerCase(); if (!x0) return null;
  const { cache, corr, surs } = contexteComptes();
  const x = String(corr[x0] || x0).toLowerCase(), v = cache[x];
  return v?.ok || surs.has(x) ? { compte: x, nom: v?.ok && v.nom && compteDuNom(x, v.nom) ? String(v.nom).trim() : '' } : null;
}
export function creditOrganisateur({ nom = '', compte = '', comptes = [], nommes = [], compteLieu = '', lieu = '', soiree = '', verifie = compteVerifie } = {}) {
  const net = (c) => String(c || '').trim().replace(/^@/, '').toLowerCase();
  const n = String(nom || '').trim();
  if (n) return { organisateur: n, instagram: [compte, ...comptes].map(net).find((c) => c && compteDuNom(c, n)) || '' };
  const c = net(compte), l = (Array.isArray(nommes) ? nommes : [nommes]).map(net).filter(Boolean);
  const duLieu = (x) => !!x && (x === net(compteLieu) || (String(lieu || '').trim().length >= 3 && compteDuNom(x, lieu)));
  // Le premier compte nommé est celui d'un artiste de la soirée (« bencartermusic » pour Ben Carter) : il ne remplace pas le lieu.
  const artiste = (x) => String(soiree || '').trim().length >= 3 && compteDuNom(x, soiree);
  const v0 = l.length ? verifie(l[0]) : null, premier = v0?.compte || l[0];
  // Lieu associé dans le titre (« Aztek X Club Sonore X Playa Chica ») : partenaire nommé de la soirée, il reste crédité.
  const associe = (x) => String(soiree || '').split(/\s+[x×]\s+/i).length > 1 && String(soiree).split(/\s+[x×]\s+/i).some((p) => compteDuNom(x, p));
  if (c && duLieu(c) && !associe(c) && l.length && premier !== c && !duLieu(premier) && !artiste(premier)) return v0 ? { organisateur: v0.nom, instagram: v0.compte } : { organisateur: '', instagram: '' };
  return { organisateur: '', instagram: c };
}

/** Panel tour 18 (lot données, pour le lot site) : fiche préparée (src/site.mjs) dont aucun organisateur n'est connu (ni nom écrit
 *  dans la source ou sur l'affiche, ni compte Instagram, ni billetterie de l'organisateur) : le site affiche « Organisateur non
 *  précisé · c'est toi ? » avec le lien du formulaire de correction (Roots Reggae Vibes : « Reggae Lovers 06 » n'est écrit que dans
 *  la description complète d'Eventbrite, lue seulement par le robot avec sa clé). Jamais un nom deviné. */
export const organisateurNonPrecise = (s = {}) => !String(s.organisateur || '').trim() && !String(s.instagram || '').trim() && !s.billetterieOrga?.url;

// --- Panel tour 19 (lot données) : fêtes des villes -----------------------------------------------------------------------
// « Organisateur non précisé · C'est toi ? » sous la Saint-Sylvestre de la Ville de Cannes ou les soirées gratuites de la place
// Formigé (Fréjus) : la mairie lisait qu'on ne sait pas qui organise sa propre fête. Sans IA, la ville n'est créditée que si :
//  - le texte de la source la nomme comme celle qui organise (« La ville de Cannes propose… », « Fréjus installe… ») ;
//  - ou la source est le site de la ville (« Ville de Saint-Tropez / … ») et la soirée est gratuite, dans un lieu public.
// Toujours la ville de la soirée (jamais une autre), sinon rien.
const ESPACE_PUBLIC = /\b(?:place|port|quais?|plages?|croisette|baie|esplanade|parvis|jardins?|parc|promenade|centre[- ]ville|village (?:de no[eë]l|d['’]hiver)|cours|square|m[ôo]le|front de mer)\b/i;
const VERBE_VILLE = '(?:propose|organise|offre|installe|t[\'’]invite|vous invite|pr[ée]sente|met en place|lance|c[ée]l[èe]bre)';
const motsVille = (v) => sansAccent(v).replace(/[^a-z0-9]+/g, ' ').trim();
export function organisateurPublic(e = {}) {
  const ville = String(e.city || e.ville || '').trim(); if (ville.length < 3 || /c[ôo]te d.azur|var\b|alpes/i.test(ville)) return '';
  const v = motsVille(ville), nomVille = `Ville de ${ville}`;
  const texte = sansAccent(`${e.description || ''} ${e.accroche || ''}`).replace(/[’]/g, "'").replace(/-/g, ' ');
  const vRe = v.replace(/ /g, '[ -]');
  if (new RegExp(`(?:^|[.!?]\\s+|\\bla ville de |\\bla mairie de )${vRe} ${VERBE_VILLE}\\b`).test(texte) || new RegExp(`\\b(?:la ville|la mairie) de ${vRe} ${VERBE_VILLE}\\b`).test(texte)) return nomVille;
  const src = motsVille(String(e.source_site || '').split(/[/|,]/)[0]);
  if (src === `ville de ${v}` || src === `mairie de ${v}`) return e.price === 0 && ESPACE_PUBLIC.test(`${e.venue || ''}`) ? nomVille : '';
  return '';
}

// --- Panel tour 21 (lot données) : le club en tête du titre ---------------------------------------------------------------
// « Jimmy'z Monte-Carlo – Friday Night DJ Set (DJ Karl Hannaberg) » (site officiel du lieu, Monte-Carlo SBM) restait
// « Organisateur non précisé » : quand le titre COMMENCE par le nom du lieu de la soirée (suivi d'un tiret, d'un deux-points ou
// d'une barre), c'est la soirée du lieu, écrite comme telle par la source : le lieu est crédité (nom tel qu'écrit dans la source).
// Jamais pour un titre qui cite le lieu ailleurs (« X au Quartier du Poulpe », « XMASROC … au Castelroc » : la salle n'est pas
// forcément l'organisatrice), ni pour une annonce d'agrégateur (Allevents, Eventbrite : panel tour 11).
const cleLieuTitre = (x) => sansAccent(x).replace(/[^a-z0-9]+/g, ' ').trim();
export function lieuEnTeteDuTitre(e = {}, { agregateur = false } = {}) {
  if (agregateur) return '';
  const lieu = String(e.venue || '').split(/\s+[–—|]\s+|\s+-\s+|,/)[0].trim();
  const k = cleLieuTitre(lieu); if (k.replace(/ /g, '').length < 4) return '';
  const brut = String(e.name || e.nom || '');
  const m = brut.match(/^(.+?)\s*(?:[–—|:]|\s-\s)/u); if (!m) return '';
  // Le lieu peut être écrit plus court par la fiche du lieu (« Jimmy’z ») que par le titre (« Jimmy'z Monte-Carlo ») : la tête du
  // titre commence par le nom du lieu (mot entier) ; le nom crédité est alors celui du titre, tel qu'écrit par la source.
  const tete = cleLieuTitre(m[1]), k2 = k.replace(/^(?:le|la|les|l) /, '');
  if (tete === k || tete === k2) return lieu;
  return (tete.startsWith(`${k} `) || (k2.length >= 4 && tete.startsWith(`${k2} `))) && m[1].trim().split(/\s+/).length <= 4 ? m[1].trim() : '';
}

// --- Panel tour 30 (lot données, organisateurs) -------------------------------------------------------------------------------
// « Je-Dis-Techno » (jeudi 10/12, before du collectif à L'Antre) était « Organisé par L'Antre @lantretechno » alors que le collectif
// Je Dis Techno (@je_dis_techno_nice, compte vérifié, partenaire de la vitrine, bio : « Before: @lantretechno 21h-2h ») est nommé
// dans le titre. Quand le titre écrit EXACTEMENT le nom d'un partenaire suivi par Teufy (contenus/partenaires-comptes.json) dont le
// compte est vérifié, et que la soirée n'est créditée à personne ou seulement au lieu, ce partenaire est crédité. Deux partenaires
// différents nommés : rien (jamais deviné). Le nom doit faire au moins deux mots ou 6 lettres (« Bliss » seul ne suffit pas).
const motsNom = (x) => ` ${sansAccent(x).replace(/['’]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()} `;
export function partenaireDuTitre(titre = '', partenaires = [], { verifie = compteVerifie, lieu = '' } = {}) {
  const t = motsNom(titre), l = motsNom(lieu).trim();
  const ok = (partenaires || []).filter((p) => { const n = motsNom(p?.nom).trim(); if (!p?.instagram || !n || (n.split(' ').length < 2 && n.length < 6)) return false;
    return t.includes(` ${n} `) && n !== l && !!verifie(p.instagram); });
  const comptes = [...new Set(ok.map((p) => String(p.instagram).toLowerCase()))];
  if (comptes.length !== 1) return null;
  const p = ok.sort((a, b) => b.nom.length - a.nom.length)[0];
  return { organisateur: String(p.nom).trim(), instagram: comptes[0] };
}
/** Titre écrit avec des tirets à la place des espaces du nom officiel du partenaire (« Je-Dis-Techno ») : nom officiel (« Je Dis Techno »). */
export const titreNomOfficiel = (titre = '', nom = '') => { const n = String(nom || '').trim(); if (!n.includes(' ')) return titre;
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])${n.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[-‐‑]')}(?=$|[^\\p{L}\\p{N}])`, 'giu');
  return String(titre).replace(re, (m, a) => `${a}${n}`); };
