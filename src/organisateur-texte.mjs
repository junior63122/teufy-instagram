// Organisateur écrit dans la soirée elle-même (panel tour 15, lot données, 09/12/2026 : 21 fiches sur 73 sans « Organisé par »
// alors que l'affiche ou la source le nomme, « Reggae Lovers 06 présente »). Sans IA : « X présente », « X presents »,
// « organisé par X », « by X » dans le titre, la description ou le texte lu sur l'affiche (Tesseract, contenus/affiches-dates-lues.json).
// Jamais deviné : un nom qui n'est pas écrit tel quel n'est pas repris ; dans le doute, rien.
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
const RE_ORGANISE = /\borganis[ée]e?s?\s+par\s+([A-Z0-9À-Ý@][^\n,;.!?()]{1,40})/giu;
// « by X » seulement après un mot de soirée (« X-Mas Party by Nightcore ») : « Coldplay Tribute by Coldshivers » nomme le groupe.
const RE_BY = /\b(?:party|soir[ée]e|night|rave|session|sessions|edition|showcase|club|takeover|nite)\s+(?:by|par)\s+([A-Z0-9À-Ý@][\w'’&.\- ]{1,30}?)(?=\s*(?:$|[\n,;:!?()|•\-–—]|\s(?:au|at|à|a|@|le|la|les|du|de|pour|for)\b))/giu;

// « le collectif Les Bonnes Franquettes », « avec le crew Coachellito » : suite de mots à majuscule après le mot. Jamais « label »
// (« le cofondateur du label Bromance » nomme le label de l'artiste) ni « l'album collectif X ».
const RE_COLLECTIF = /\b(?:[Ll]e|[Dd]u|[Aa]u|[Tt]he)\s+(?:collectif|crew|association|asso)\s+(?:(?:house|techno|electro|rap|afro|reggae|tekno|niçois|nicois|toulonnais|cannois|local|de\s+DJs?)\s+)?((?:[\p{Lu}\p{N}][\p{L}\p{N}'’&-]*)(?:\s+(?:(?:de|des|du|d'|la|le|les|of|the)\s+)?[\p{Lu}\p{N}][\p{L}\p{N}'’&-]*){0,4})/gu;

/** Organisateurs nommés dans un texte, dans l'ordre de confiance (« organisé par » > « présente » > « by »). */
export function organisateursDuTexte(texte, { titre = false } = {}) {
  const t = String(texte || '');
  const out = [];
  const ajoute = (n) => { const x = propre(n); if (nomOrganisateurPlausible(x) && !out.some((y) => sansAccent(y) === sansAccent(x))) out.push(x); };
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
  const textes = sansAccent(`${e.name || e.nom || ''} ${e.description || ''} ${e.accroche || ''} ${e.url || ''}`);
  const confirme = (n) => (e.instagram || []).some((c) => compteDuNom(c, n))
    || (sansAccent(n).match(/[a-z0-9]{4,}/g) || []).some((m) => !MOTS_COMMUNS.has(m) && new RegExp(`\\b${m}\\b`).test(textes));
  const candidats = [
    ...organisateursDuTexte(e.name || e.nom, { titre: true }),
    ...organisateursDuTexte(`${e.description || ''}\n${e.accroche || ''}`),
    ...organisateursDuTexte(texteAffiche).filter(confirme),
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
