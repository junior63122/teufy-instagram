// Contrôle terrain du 09/12/2026 (lot « lieux ») : règles appliquées aux données des lieux et des avantages, qui sont réécrites
// par les robots. Chaque règle est une fonction pure, testée dans tests/terrain-lieux.test.mjs. Rien n'est inventé : une
// donnée douteuse est retirée (le site n'affiche alors rien), jamais remplacée par une autre.

// --- Avantages : aucun alcool mis en avant (règle du directeur ; loi Évin : pas d'incitation par un alcool offert) ----------
// « 1 shooter offert sur présentation de Teufy », pastille « Verre offert » : l'offre est refusée (pas reformulée : « boisson
// offerte » serait une autre offre que celle du partenaire). Le partenaire peut proposer une autre offre (soft, entrée, code).
export const RE_ALCOOL_OFFRE = /\b(?:shooters?|shots?|verres?(?! d'eau)|cocktails?|bi[èe]res?|pintes?|vins?|champagnes?|ros[ée]s?|spritz|mojitos?|sangria|ap[ée]ro|ap[ée]ritifs?|digestifs?|alcools?|alcoolis[ée]e?s?|rhums?|vodkas?|whiske?ys?|gin|tequilas?|j[äa]ger|pastis|punch|consos?|consommations?|open[ -]?bar|happy[ -]?hours?|bouteilles?|magnums?|drinks?|beers?|wines?)\b/i;
/** L'avantage met de l'alcool en avant (type, titre, description ou conditions). */
export function avantageAlcool(a = {}) {
  // « Boisson sans alcool offerte », « soft », « (jamais d'alcool) » : pas une offre d'alcool.
  const net = (x) => String(x || '').replace(/(?:sans|z[ée]ro|0\s?%|jamais d['’]|non[ -]|pas d['’])\s*alcool(?:is[ée]e?s?)?/gi, ' ');
  return ['type', 'titre', 'description', 'conditions'].some((k) => RE_ALCOOL_OFFRE.test(net(a?.[k])));
}
/** Avantages affichables : encore valables et sans alcool. `now` en ms. */
export function avantagesAffichables(liste = [], now = Date.now()) {
  return (liste || []).filter((a) => a && (!a.jusqu_au || Date.parse(a.jusqu_au) >= now) && !avantageAlcool(a));
}

// --- « 7 jours sur 7 » contre des horaires publiés qui ne couvrent pas tous les jours (Le Barathym : lun–ven seulement) ------
const RE_TOUS_LES_JOURS = /7\s*j(?:ours)?\s*(?:sur|\/)\s*7|tous les jours|7j\/7|everyday|every day/i;
/** Jours (1 = lundi … 7 = dimanche) promis par les conditions de l'avantage et absents des horaires publiés du lieu. */
export function joursContredits(a = {}, plages = null) {
  if (!RE_TOUS_LES_JOURS.test(`${a?.conditions || ''} ${a?.description || ''}`) || !Array.isArray(plages) || !plages.length) return [];
  const ouverts = new Set(plages.flatMap((p) => p.j || []));
  return [1, 2, 3, 4, 5, 6, 7].filter((j) => !ouverts.has(j));
}

// --- Fiche pratique d'un lieu (contenus/lieux-details.json, écrite par l'IA) -------------------------------------------------
// Gustave (Monaco) : « Entrée ≈20 $ » et une « source » sur teufyparty.com (Teufy se citait lui-même, page en 404).
const RE_SOURCE_TEUFY = /^https?:\/\/(?:[a-z0-9-]+\.)*teufyparty\.com(?:[/:?#]|$)|^https?:\/\/(?:[a-z0-9-]+\.)*teufy\.(?:fr|com|app)(?:[/:?#]|$)/i;
/** Source vérifiable : une URL http(s) complète, qui n'est pas une page de Teufy. */
export const sourceLieuValable = (u) => typeof u === 'string' && /^https?:\/\/[^\s/$.?#][^\s]*\.[a-z]{2,}(?:[/:?#]|$)/i.test(u.trim()) && !RE_SOURCE_TEUFY.test(u.trim());
// Une devise autre que l'euro (dollar, livre, franc suisse…) : jamais sur la Côte d'Azur, le Var ou Monaco.
const RE_AUTRE_DEVISE = /\$|\bUS ?D\b|\bdollars?\b|£|\bGBP\b|\blivres? sterling\b|\bCHF\b|\bfrancs? suisses?\b|¥|\byens?\b/i;
const PRIX = ['prix_verre', 'entree'];
/** Fiche pratique nettoyée : sources de Teufy ou invalides retirées, prix hors euros vidés. Plus aucune source : fiche vide. */
// Panel tour 28 (concurrents : Opera « Rue de la Préfecture (Vieux-Nice), 06300 Nice — numéro à confirmer (2 ou 7) », L'Omega
// « (code postal à confirmer) », Au Bureau « (à confirmer) », jusque dans le JSON-LD et la recherche Google Maps) : une note de
// vérification n'est jamais affichée. L'adresse garde ce qui est sûr (rue et ville) ; la partie incertaine part.
const RE_A_CONFIRMER = /[àa] confirmer|to be confirmed|incertain|non v[ée]rifi[ée]/i;
export function adresseSure(a) {
  if (typeof a !== 'string' || !RE_A_CONFIRMER.test(a)) return a;
  let x = a.replace(/\s*\([^()]*\)/g, (m) => (RE_A_CONFIRMER.test(m) ? '' : m));
  x = x.replace(/\s+[—–-]\s+[^—–]*$/, (m) => (RE_A_CONFIRMER.test(m) ? '' : m)); // « … — numéro à confirmer (2 ou 7) »
  x = x.split(/,\s*/).filter((p) => !RE_A_CONFIRMER.test(p)).join(', ').replace(/\s{2,}/g, ' ').replace(/[\s,—–-]+$/, '').trim();
  return RE_A_CONFIRMER.test(x) ? '' : x;
}
// Jeanne Cocktail Club « 18h–0h (jours à confirmer : fermé le dimanche) » : ce qui est sûr reste, l'incertitude est dite simplement.
export function horairesSurs(h) {
  if (typeof h !== 'string' || !RE_A_CONFIRMER.test(h)) return h;
  return h.replace(/\(\s*jours? [àa] confirmer\s*:\s*([^)]+)\)/i, '($1, autres jours non précisés)')
    .replace(/\s*\([^()]*\)/g, (m) => (RE_A_CONFIRMER.test(m) ? '' : m)).replace(/\s{2,}/g, ' ').trim();
}
export function nettoyerDetailsLieu(d) {
  if (!d || typeof d !== 'object' || d.vide) return d;
  const sources = (Array.isArray(d.sources) ? d.sources : []).filter(sourceLieuValable);
  if (!sources.length && !d.osm) return { le: d.le, vide: true };
  const out = { ...d, sources, ...(typeof d.horaires === 'string' ? { horaires: horairesSurs(d.horaires) } : {}) };
  for (const k of PRIX) if (typeof out[k] === 'string' && RE_AUTRE_DEVISE.test(out[k])) out[k] = '';
  return out;
}
/** Défauts d'une fiche pratique (pour outils/controle-donnees.mjs) : liste de phrases, vide si tout va bien. */
export function defautsDetailsLieu(cle, d) {
  if (!d || d.vide) return [];
  const r = [];
  for (const u of d.sources || []) if (!sourceLieuValable(u)) r.push(`${cle} : source refusée (${u})`);
  for (const k of PRIX) if (typeof d[k] === 'string' && RE_AUTRE_DEVISE.test(d[k])) r.push(`${cle} : ${k} hors euros (« ${d[k]} »)`);
  return r;
}

// --- Saison d'un lieu -----------------------------------------------------------------------------------------------------
// No Stresss « ven–dim hors saison », Bâoli « hors saison selon l'affluence », Le Cigalon « midi seulement d'octobre à mai » :
// la source dit que le lieu ouvre aussi hors saison ; « Fermé hors saison » la contredisait. Hors saison, le statut est alors
// inconnu (aucune étiquette), jamais deviné.
const MOIS = "(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre)";
const RE_ACTIF_HORS_SAISON = new RegExp(`(?<!ferm[ée]e?s?\\s)hors[ -]saison(?!\\s*[:,]?\\s*(?:ferm|clos))|toute l['’]ann[ée]e|(?:midi|soir|week-end|ven(?:dredi)?[–-]\\w+)\\s+seulement\\s+d['’]${MOIS}\\s+[àa]\\s+${MOIS}|(?<!ferm[ée]e?s?\\s)en hiver|(?<!closed\\s)(?:in winter|off[- ]season)`, 'i');
/** Le texte des horaires publiés annonce une activité en dehors de la saison principale. */
export const actifHorsSaison = (texte) => RE_ACTIF_HORS_SAISON.test(String(texte || ''));
/** mmjj (« MM-JJ ») dans la saison {de, a} (MM-JJ, éventuellement à cheval sur l'année). */
export const dansSaisonMmjj = (s, mmjj) => (s.de <= s.a ? mmjj >= s.de && mmjj <= s.a : mmjj >= s.de || mmjj <= s.a);
const nNom = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Saison propre du lieu dans contenus/saisons-nuit.json (« lieux », avec sa source), sinon null. Elle sert aussi à reouverture()
 *  (Plage Beau Rivage : « réouverture le 18 décembre » sur /restaurants/ et « Fermé hors saison » sur sa fiche jusqu'en mai). */
export function saisonNuitDuLieu(l = {}, S = {}) {
  const x = (S?.lieux || []).find((y) => nNom(y.nom) === nNom(l.nom) && (!y.ville || nNom(y.ville) === nNom(l.ville)));
  return x && /^\d{2}-\d{2}$/.test(x.de || '') && /^\d{2}-\d{2}$/.test(x.a || '') ? { de: x.de, a: x.a } : null;
}
