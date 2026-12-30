// Relecture de chaque soirée et de chaque actu contre sa source (directeur, 11/12/2026 : « Il faut que tu embauches 4 relecteurs
// qui relisent chaque article ou événement afin de vérifier que les infos sont justes et pas inventées ou manquantes ! »).
//
// Sans IA : chaque soirée à venir (14 jours) et chaque actu de contenus/actus.json est relue au plus une fois tous les 3 jours,
// par un des relecteurs de l'équipe (personnages simulés, pôle « relecture » d'equipe/effectif.json), à tour de rôle. La page
// source (champ url) est lue par un robot honnête (TeufyBot, robots.txt respecté) ; on compare ce qu'elle dit (données
// structurées schema.org, sinon le texte) à notre fiche. Verdict par champ : confirme, contredit, absent_de_la_source.
// Source refusée ou illisible (Shotgun et Eventbrite refusent souvent les robots depuis GitHub, Instagram exige un compte) :
// « source_illisible », jamais contournée et jamais comptée comme confirmée.
//
// Effets (appliquerRelecture, actuContredite, soireesContredites) : date ou lieu contredit = soirée retirée de l'agenda publié
// et des posts ; prix, heure ou style contredit = ce champ retiré de la fiche affichée (jamais remplacé par une valeur devinée) ;
// actu contredite = pas affichée ; manquants (heure, prix, affiche, billetterie) = relevé de la veille technique.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extractEvents } from './extract.mjs';
import { fetchHtml } from './sources.mjs';
import { stylesSurFiche } from './genres.mjs';
import { gardienRobots } from './robots.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FICHIER = path.join(ROOT, 'contenus', 'relecture.json');
export const JOURS_ENTRE_RELECTURES = 3;
export const HORIZON_JOURS = 14;
const lire = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };

// --- Outils ----------------------------------------------------------------------------------------------------------
export const sansAccent = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const normUrl = (u) => String(u || '').trim().replace(/^http:/, 'https:').replace(/^https:\/\/www\./i, 'https://').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
const fmt = (opts) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', ...opts });
export const jourParis = (iso) => { const t = Date.parse(iso); return t ? fmt({}).format(new Date(t)) : ''; };
/** Nuit d'une soirée : jour de Paris 6 h plus tôt (une soirée qui commence à 1 h du matin samedi est celle du vendredi). */
export const nuitParis = (iso) => { const t = Date.parse(iso); return t ? fmt({}).format(new Date(t - 6 * 3600e3)) : ''; };
export const heureParis = (iso) => { const t = Date.parse(iso); return t ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t)) : ''; };
const RESEAU_SOCIAL = /^https?:\/\/(?:[a-z0-9-]+\.)*(?:instagram\.com|facebook\.com|fb\.me|tiktok\.com|x\.com|twitter\.com|threads\.net)\//i;
export const liensSoiree = (e = {}) => [e.url, e.lien_verifie, ...(Array.isArray(e.offres) ? e.offres.map((o) => o?.url) : [])].filter((u) => /^https?:\/\//.test(u || ''));
export const cleSoiree = (url, start) => `${normUrl(url)}#${nuitParis(start)}`;
export const cleActu = (a = {}) => `actu|${a.cle || a.id || normUrl(a.source)}`;

const texteVisible = (html) => String(html || '').replace(/<(style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, ' $1 ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&#8217;/g, '’').replace(/&euro;/g, '€').replace(/\\u20ac/gi, '€').replace(/\s+/g, ' ');
const contient = (hay, mot) => { const m = sansAccent(mot).replace(/[^a-z0-9]+/g, ' ').trim(); return !!m && ` ${hay} `.includes(` ${m} `); };
const meule = (html) => sansAccent(texteVisible(html)).replace(/[^a-z0-9€]+/g, ' ');
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const MOIS_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** La date (AAAA-MM-JJ) est-elle écrite dans le texte (12 décembre, 12 dec, 12/12, 2026-12-12, December 12) ? */
export function dateEcrite(hay, jour) {
  const [a, m, j] = jour.split('-').map(Number); if (!a) return false;
  const mo = MOIS[m - 1], en = MOIS_EN[m - 1];
  const formes = [`${j} ${mo}`, `${j}er ${mo}`, `${j} ${mo.slice(0, 3)}`, `${String(j).padStart(2, '0')} ${mo}`, `${String(j).padStart(2, '0')} ${mo.slice(0, 3)}`, `${en} ${j}`, `${j} ${en}`, `${en.slice(0, 3)} ${j}`, `${j} ${en.slice(0, 3)}`,
    `${String(j).padStart(2, '0')} ${String(m).padStart(2, '0')}`, `${a} ${String(m).padStart(2, '0')} ${String(j).padStart(2, '0')}`];
  return formes.some((f) => ` ${hay} `.includes(` ${f} `));
}
// Veille du 19/12/2026 : les soirées DJ du village de Noël de Bandol (« Du 12/12/2026 au 02/01/2027, le samedi » ; « Tous les
// samedis du 12 décembre au 2 janvier ») restaient « date absente de la source ». Une période ne confirme une date que si le
// jour est dans la période ET que la page nomme ce jour de la semaine (ou « tous les jours ») juste avant ou juste après.
const JOURS_SEM = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export function periodeEcrite(hay, jour) {
  const [a, m, j] = jour.split('-').map(Number); if (!a) return false;
  const cible = Date.UTC(a, m - 1, j), js = JOURS_SEM[new Date(cible).getUTCDay()];
  const mois = (x) => (/^\d+$/.test(x) ? Number(x) : MOIS.findIndex((mo) => mo === x || mo.slice(0, 3) === x) + 1);
  const M = `(\\d{1,2}|${MOIS.join('|')}|${MOIS.map((x) => x.slice(0, 3)).join('|')})`;
  const re = new RegExp(` du (\\d{1,2})(?:er)? ${M}(?: (\\d{4}))? au (\\d{1,2})(?:er)? ${M}(?: (\\d{4}))? `, 'g');
  for (const r of ` ${hay} `.matchAll(re)) {
    const m1 = mois(r[2]), m2 = mois(r[5]); if (!m1 || !m2 || m1 > 12 || m2 > 12) continue;
    const a2 = r[6] ? Number(r[6]) : m1 > m2 && m >= m1 ? a + 1 : a; // période à cheval sur deux années
    const a1 = r[3] ? Number(r[3]) : m1 > m2 ? a2 - 1 : a2;
    const debut = Date.UTC(a1, m1 - 1, Number(r[1])), fin = Date.UTC(a2, m2 - 1, Number(r[4]));
    if (!(debut <= cible && cible <= fin) || fin - debut > 120 * 86400e3) continue;
    const autour = ` ${hay} `.slice(Math.max(0, r.index - 40), r.index + r[0].length + 30);
    if (new RegExp(`\\b(?:le|les|tous les|chaque) ${js}s?\\b|\\btous les jours\\b`).test(autour)) return true;
  }
  return false;
}
const heureEcrite = (hay, hhmm) => { const [h, mi] = hhmm.split(':'); const hh = String(+h); return [`${hh}h${mi === '00' ? '' : mi}`, `${hh}h ${mi}`, `${hh} h ${mi}`, `${hh}h`, `${hh} h`, `${h} ${mi}`, `${hh} ${mi}`].some((f) => ` ${hay} `.includes(` ${f.trim()} `)); };
const prixDuTexte = (html) => {
  const t = texteVisible(html), r = new Set();
  for (const m of t.matchAll(/(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:€|eur\b|euros?\b)/gi)) r.add(Number(m[1].replace(',', '.')));
  for (const m of t.matchAll(/€\s*(\d{1,4}(?:[.,]\d{1,2})?)/g)) r.add(Number(m[1].replace(',', '.')));
  for (const m of String(html).matchAll(/"(?:price|lowPrice|highPrice|amount)"\s*:\s*"?(\d{1,5}(?:\.\d{1,2})?)/g)) r.add(Number(m[1]));
  if (/\b(gratuit|gratuite|entree libre|free entry|entree offerte)\b/.test(sansAccent(t))) r.add(0);
  return r;
};
// Contrôle du soir du 29/12/2026 : Twiga (Xceed) affiché à 150 € et « confirmé » alors que ce tarif (« FIRST RELEASE ») était
// épuisé et que la billetterie vendait à 175 € : un prix qui n'existe plus que sur des offres « SoldOut » n'est pas confirmé.
export function tarifsParDispo(html) {
  const epuises = new Set(), enVente = new Set();
  for (const m of String(html).matchAll(/\{[^{}]*"price"\s*:\s*"?(\d{1,5}(?:\.\d{1,2})?)"?[^{}]*\}/g)) {
    const dispo = /"availability"\s*:\s*"[^"]*?(SoldOut|OutOfStock|Discontinued|InStock|LimitedAvailability|PreOrder|OnlineOnly)"/i.exec(m[0])?.[1];
    if (!dispo) continue;
    (/SoldOut|OutOfStock|Discontinued/i.test(dispo) ? epuises : enVente).add(Number(m[1]));
  }
  return { epuises, enVente };
}
const MOTS_LIEU_VIDES = new Set(['les', 'des', 'the', 'club', 'bar', 'pub', 'salle', 'cafe', 'restaurant', 'beach', 'plage', 'rooftop', 'lounge', 'nice', 'cannes', 'monaco', 'antibes', 'toulon', 'monte', 'carlo', 'saint', 'rue', 'avenue', 'boulevard', 'place', 'quai', 'port', 'france', 'disco', 'discotheque', 'nightclub']);
const motsLieu = (v) => [...new Set(sansAccent(v).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !MOTS_LIEU_VIDES.has(w) && !/^\d+$/.test(w)))];
const VILLES_EGALES = [['monaco', 'monte carlo'], ['antibes', 'juan les pins'], ['saint raphael', 'agay'], ['frejus', 'saint aygulf']];
const villeNorm = (v) => sansAccent(v).replace(/[^a-z]+/g, ' ').replace(/\b(cedex|france|\d+)\b/g, ' ').trim();
export function memeVille(a, b) {
  const x = villeNorm(a), y = villeNorm(b); if (!x || !y) return null;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  return VILLES_EGALES.some((g) => g.some((v) => x.includes(v)) && g.some((v) => y.includes(v)));
}
const MOTS_NOM_VIDES = new Set(['soiree', 'party', 'night', 'the', 'les', 'des', 'une', 'avec', 'and', 'live', 'club', 'edition', 'presente', 'presents', 'special', 'speciale']);
const motsNom = (n) => [...new Set(sansAccent(n).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !MOTS_NOM_VIDES.has(w)))];
/** Fiche de la page qui correspond à notre soirée : même adresse, ou la seule fiche de la page, ou le nom le plus proche. */
export function ficheCorrespondante(evs, e) {
  const u = new Set(liensSoiree(e).map(normUrl));
  const parUrl = evs.find((x) => x.url && u.has(normUrl(x.url)));
  if (parUrl) return { fiche: parUrl, seule: evs.length === 1 || evs.filter((x) => normUrl(x.url) === normUrl(parUrl.url)).length === evs.length };
  if (evs.length === 1) return { fiche: evs[0], seule: true };
  const nom = motsNom(e.name);
  const score = (x) => { const m = new Set(motsNom(x.name)); return nom.length ? nom.filter((w) => m.has(w)).length / nom.length : 0; };
  const best = evs.map((x) => ({ x, s: score(x) })).sort((a, b) => b.s - a.s)[0];
  return best && best.s >= 0.5 ? { fiche: best.x, seule: false } : { fiche: null, seule: false };
}

// --- Ce qui manque sur notre fiche --------------------------------------------------------------------------------------
export function manquants(e = {}) {
  const m = [];
  const h = heureParis(e.start);
  if (e.heure_inconnue === true || !h || h === '00:00' || h === '23:59') m.push('heure');
  if (!(typeof e.price === 'number') && !(e.offres || []).some((o) => typeof o?.prix === 'number')) m.push('prix');
  if (!e.image) m.push('affiche');
  if (!liensSoiree(e).some((u) => /^https?:\/\/[^/]+\/.+/.test(u) && !RESEAU_SOCIAL.test(u))) m.push('billetterie');
  return m;
}

// --- Relecture d'une soirée (page déjà lue) -----------------------------------------------------------------------------
/** Verdicts d'une soirée contre le HTML de sa source. */
// Contrôle terrain du 30/12/2026 (feu d'artifice de Saint-Tropez annulé, « Annulation du feu d'artifice du 31 décembre », confirmé la
// veille ; billetterie Billetweb du Studio 87 « suspended by the organizer ») : une source qui annonce l'annulation, le report ou la
// suspension de sa page retire la soirée. Seuls le titre de la page, le statut schema.org et l'avis de suspension comptent (jamais un
// bouton « Annuler »).
export function sourceAnnulee(html) {
  const h = String(html || ''), titre = sansAccent((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
  if (/(^|[^a-z])(annulation|annulee?s?|cancell?ed|reportee?s?|postponed)([^a-z]|$)/.test(titre)) return 'titre';
  if (/schema\.org\/Event(Cancelled|Postponed)|"eventStatus"\s*:\s*"(https?:\/\/schema\.org\/)?Event(Cancelled|Postponed)"/i.test(h)) return 'statut';
  if (/publication of this page was suspended|page suspendue par l'organisateur|publication de cette page a ete suspendue/i.test(sansAccent(h))) return 'suspendue';
  return '';
}
export function relireSoiree(e, html, url = e.url) {
  const evs = extractEvents(String(html || ''), { source: 'relecture', baseUrl: url });
  let { fiche, seule } = ficheCorrespondante(evs, e);
  // Fiche « période » (Noël à Fréjus, du 5/12 au 2/1, qui contient l'Électro Party du 19/12) : elle ne donne ni la date ni l'heure
  // d'une soirée précise ; seul le texte de la page compte (jamais une contradiction tirée de son début).
  if (fiche && Date.parse(fiche.end) - Date.parse(fiche.start) > 36 * 3600e3) { fiche = null; seule = false; }
  const hay = meule(html), prixPage = prixDuTexte(html);
  const v = {}, details = {};
  // Fiche fusionnée de plusieurs sources : son prix et ses styles peuvent venir d'une autre page, jamais contredits par celle-ci.
  const sourceUnique = !(Array.isArray(e.sources) && e.sources.length > 1) && !(Array.isArray(e.sources_sites) && e.sources_sites.length > 1);
  // Date (la nuit de la soirée).
  const nuit = nuitParis(e.start), jour = jourParis(e.start);
  // Veille du 23/12/2026 : Saint-Tropez Tourisme (feu d'artifice, « Jeudi 31 décembre à partir de 19h30 ») et Xceed (Twiga) donnent
  // une date seule, écrite minuit UTC (« 2026-12-31T01:00+01:00 ») : lue comme la nuit du 30, date et heure étaient « contredites ».
  // Une source à minuit UTC ou minuit à Paris ne donne que le jour : on compare le jour, et l'heure se lit dans le texte.
  const dateSeule = fiche && (Date.parse(fiche.start) % 864e5 === 0 || heureParis(fiche.start) === '00:00');
  if (fiche && dateSeule) { const j = jourParis(fiche.start); v.date = j === jour || j === nuit ? 'confirme' : 'contredit'; if (v.date === 'contredit') details.date = { notre: jour, source: j }; }
  else if (fiche) { const n = nuitParis(fiche.start); v.date = n === nuit ? 'confirme' : 'contredit'; if (n !== nuit) details.date = { notre: nuit, source: n }; }
  else v.date = dateEcrite(hay, jour) || dateEcrite(hay, nuit) || periodeEcrite(hay, jour) ? 'confirme' : 'absent_de_la_source';
  // Heure (seulement si elle est affichée).
  const h = heureParis(e.start);
  if (h && h !== '00:00' && h !== '23:59' && e.heure_inconnue !== true) {
    const hs = fiche && !dateSeule ? heureParis(fiche.start) : '';
    if (hs && hs !== '00:00') {
      const min = (x) => { const [a, b] = x.split(':').map(Number); return a * 60 + b; };
      const ecart = Math.min(Math.abs(min(hs) - min(h)), 1440 - Math.abs(min(hs) - min(h)));
      v.heure = ecart <= 30 ? 'confirme' : 'contredit'; if (ecart > 30) details.heure = { notre: h, source: hs };
    } else v.heure = heureEcrite(hay, h) ? 'confirme' : 'absent_de_la_source';
  }
  // Lieu.
  const mots = motsLieu(e.venue);
  if (mots.length || e.city) {
    const lieuSource = fiche ? sansAccent(`${fiche.venue} ${fiche.address} ${fiche.city}`).replace(/[^a-z0-9]+/g, ' ') : '';
    // Contrôle terrain du 30/12/2026 (« Le Bal Pop' » annoncé à Toulon, la billetterie dit Saint-Herblain, près de Nantes : le nom du lieu
    // suffisait à le « confirmer ») : une autre ville sur la fiche de la source contredit le lieu, même si le nom du lieu y est.
    // Code postal de la source hors de la zone (Alpes-Maritimes, Var, Monaco : 06, 83, 98000) : autre ville (Weezevent n'écrit que « 44800 »).
    const cpHors = (x) => { const m = String(x || '').match(/(?:^|\D)(\d{5})(?:\D|$)/); return !!m && !/^(06|83|980)/.test(m[1]); };
    const autreVille = fiche && seule && ((fiche.city && memeVille(e.city || e.address, `${fiche.city} ${fiche.address}`) === false) || (cpHors(`${fiche.address} ${fiche.city}`) && !cpHors(e.address)));
    if (fiche && !autreVille && mots.some((w) => contient(lieuSource, w))) v.lieu = 'confirme';
    else if (autreVille || (fiche && seule && (fiche.city || fiche.address) && memeVille(e.city || e.address, `${fiche.city} ${fiche.address}`) === false)) { v.lieu = 'contredit'; details.lieu = { notre: [e.venue, e.city].filter(Boolean).join(', '), source: [fiche.venue, fiche.city || fiche.address].filter(Boolean).join(', ') }; }
    else v.lieu = mots.some((w) => contient(hay, w)) ? 'confirme' : 'absent_de_la_source';
  }
  // Prix (seulement s'il est affiché).
  if (typeof e.price === 'number') {
    const egal = (p) => Math.abs(p - e.price) < 0.01;
    const { epuises, enVente } = tarifsParDispo(html);
    if ([...epuises].some(egal) && enVente.size && ![...enVente].some(egal)) { v.prix = 'contredit'; details.prix = { notre: e.price, source: Math.min(...enVente), raison: 'tarif épuisé' }; }
    else if ([...prixPage].some(egal) || (fiche && typeof fiche.price === 'number' && egal(fiche.price))) v.prix = 'confirme';
    else if (fiche && seule && sourceUnique && typeof fiche.price === 'number') { v.prix = 'contredit'; details.prix = { notre: e.price, source: fiche.price }; }
    else v.prix = 'absent_de_la_source';
  }
  // Styles affichés (seulement ceux qui viennent de la fiche, règle stylesSurFiche).
  const tags = stylesSurFiche(e) ? (e.tags || []).map(String).filter(Boolean) : [];
  if (tags.length) {
    const absents = tags.filter((t) => !contient(hay, t) && !contient(hay, t.replace(/[-_]/g, ' ')));
    v.styles = !absents.length ? 'confirme' : fiche && sourceUnique ? 'contredit' : 'absent_de_la_source';
    if (absents.length) details.styles_absents = absents;
  }
  // Artistes.
  const art = (Array.isArray(e.artistes) ? e.artistes : []).map((a) => (typeof a === 'string' ? a : a?.nom || '')).filter(Boolean);
  if (art.length) { const absents = art.filter((a) => !contient(hay, a)); v.artistes = absents.length ? 'absent_de_la_source' : 'confirme'; if (absents.length) details.artistes_absents = absents; }
  { const an = sourceAnnulee(html); if (an) { v.annulation = 'contredit'; details.annulation = an; } }
  return { verdicts: v, details, fiche_trouvee: !!fiche, page_une_seule_soiree: !!seule };
}

export function statutSoiree(verdicts = {}) {
  const vals = Object.values(verdicts);
  if (vals.includes('source_illisible')) return 'source_illisible';
  if (verdicts.date === 'contredit' || verdicts.lieu === 'contredit' || verdicts.annulation === 'contredit') return 'contredite';
  if (['prix', 'heure', 'styles'].some((k) => verdicts[k] === 'contredit')) return 'corrigee';
  if (verdicts.date === 'confirme') return 'confirmee';
  return 'non_confirmee';
}

// --- Relecture d'une actu -----------------------------------------------------------------------------------------------
const MOTS_COMMUNS = new Set(['nice', 'cannes', 'monaco', 'antibes', 'toulon', 'france', 'cote', 'azur', 'nouvel', 'soiree', 'soirees', 'decembre', 'janvier', 'novembre', 'samedi', 'vendredi', 'dimanche', 'jeudi', 'mercredi', 'mardi', 'lundi', 'party', 'club', 'dans', 'pour', 'avec', 'cette', 'les', 'une', 'des']);
/** Noms propres du titre (mots avec majuscule, hors premier mot générique et villes). */
export const nomsDuTitre = (t = '') => [...new Set(String(t).split(/[\s,;:!?«»"()]+/).filter((w) => /^[A-ZÀ-Ý0-9][\p{L}0-9'’.&-]{2,}$/u.test(w)).map((w) => w.replace(/[’'.]+$/, '')).filter((w) => w.length >= 3 && !MOTS_COMMUNS.has(sansAccent(w))))];
export function relireActu(a, html, { dates = [], soiree = null } = {}) {
  const hay = meule(html), evs = extractEvents(String(html || ''), { source: 'relecture', baseUrl: a.source });
  const v = {}, details = {};
  const noms = nomsDuTitre(a.titre);
  if (noms.length) { const ok = noms.filter((n) => contient(hay, n)); v.nom = ok.length >= Math.ceil(noms.length / 2) ? 'confirme' : 'absent_de_la_source'; if (ok.length < noms.length) details.noms_absents = noms.filter((n) => !ok.includes(n)); }
  if (dates.length) {
    if (evs.length === 1) { const n = nuitParis(evs[0].start), j = jourParis(evs[0].start); v.date = dates.includes(n) || dates.includes(j) ? 'confirme' : 'contredit'; if (v.date === 'contredit') details.date = { actu: dates, source: j }; }
    else v.date = dates.some((d) => dateEcrite(hay, d)) ? 'confirme' : 'absent_de_la_source';
  }
  const mots = soiree ? motsLieu(soiree.lieu) : [];
  if (mots.length) v.lieu = mots.some((w) => contient(hay, w)) ? 'confirme' : 'absent_de_la_source';
  else if (a.ville) v.lieu = contient(hay, a.ville) ? 'confirme' : 'absent_de_la_source';
  return { verdicts: v, details };
}
export function statutActu(verdicts = {}) {
  if (Object.values(verdicts).includes('source_illisible')) return 'source_illisible';
  if (verdicts.date === 'contredit' || verdicts.lieu === 'contredit' || verdicts.nom === 'contredit') return 'contredite';
  if (verdicts.nom === 'confirme' && verdicts.date !== 'absent_de_la_source') return 'confirmee';
  return 'non_confirmee';
}

// --- Effets ---------------------------------------------------------------------------------------------------------------
export const lireRelecture = (f = FICHIER) => lire(f, { soirees: {}, actus: {} });
/** Relecture d'une soirée (la plus récente de ses liens), ou null. */
export function verdictSoiree(e, relecture = lireRelecture()) {
  const s = relecture?.soirees || {};
  const l = liensSoiree(e).map((u) => s[cleSoiree(u, e.start)]).filter(Boolean).sort((a, b) => String(b.relu_le).localeCompare(String(a.relu_le)));
  return l[0] || null;
}
/** Agenda corrigé par la relecture : { soirees, retirees: [{ name, start, raison }] }. Rien n'est remplacé par une valeur devinée. */
export function appliquerRelecture(events = [], relecture = lireRelecture()) {
  const soirees = [], retirees = [];
  for (const e0 of events) {
    const r = verdictSoiree(e0, relecture);
    if (!r) { soirees.push(e0); continue; }
    const v = r.verdicts || {};
    if (v.annulation === 'contredit') { retirees.push({ name: e0.name, start: e0.start, raison: `relecture (${r.relecteur || 'relecteur'}) : la source annonce l'annulation, le report ou la suspension (${r.details?.annulation || '?'})` }); continue; }
    if (v.date === 'contredit' || v.lieu === 'contredit') { retirees.push({ name: e0.name, start: e0.start, raison: `relecture (${r.relecteur || 'relecteur'}) : ${v.date === 'contredit' ? `date contredite par la source (${r.details?.date?.source || '?'})` : `lieu contredit par la source (${r.details?.lieu?.source || '?'})`}` }); continue; }
    // Veille du 18/12/2026 (« Jimmy'z – Friday Night DJ Set (DJ Karl Hannaberg) », 18/12, 150 € : source = la page générale du club, qui
    // ne donne ni cette date ni cette heure ; programme officiel arrêté en septembre) : source lisible sans la date NI l'heure de la
    // soirée = rien de daté n'est sourcé, soirée retirée (jamais d'invention). Une date absente mais l'heure lue (soirée récurrente,
    // « tous les samedis ») reste.
    if (sansDateNiHeure(v)) { retirees.push({ name: e0.name, start: e0.start, raison: `relecture (${r.relecteur || 'relecteur'}) : ni la date ni l'heure ne figurent sur sa source` }); continue; }
    let e = { ...e0, _relecture: { statut: r.statut, par: r.relecteur, le: r.relu_le } };
    if (v.prix === 'contredit') e = { ...e, price: null, offres: (e.offres || []).map((o) => ({ ...o, prix: null })), _prix_retire_relecture: r.details?.prix || true };
    if (v.heure === 'contredit') { const { end, ...reste } = e; void end; e = { ...reste, heure_inconnue: true, _heure_retiree_relecture: r.details?.heure || true }; }
    if (v.styles === 'contredit' && (r.details?.styles_absents || []).length) { const absents = new Set(r.details.styles_absents.map(sansAccent)); e = { ...e, tags: (e.tags || []).filter((t) => !absents.has(sansAccent(t))), _styles_retires_relecture: r.details.styles_absents }; }
    soirees.push(e);
  }
  return { soirees, retirees };
}
export const sansDateNiHeure = (v = {}) => v.date === 'absent_de_la_source' && v.heure === 'absent_de_la_source';
/** Soirées d'un post contredites par la relecture (date ou lieu), ou sans date ni heure sur leur source : le post ne peut pas partir avec elles. */
export const soireesContredites = (liste = [], relecture = lireRelecture()) => liste.filter((s) => { const v = verdictSoiree({ ...s, name: s.name || s.nom, start: s.start || s.debut }, relecture)?.verdicts || {}; return v.date === 'contredit' || v.lieu === 'contredit' || v.annulation === 'contredit' || sansDateNiHeure(v); });
export const actuContredite = (a, relecture = lireRelecture()) => relecture?.actus?.[cleActu(a)]?.statut === 'contredite';

// --- Passage quotidien --------------------------------------------------------------------------------------------------
/** Soirées à venir de nos relevés (billetteries, recherche, sites des clubs, agendas, nouvelles sources, saisies), nettoyées comme
 *  par la collecte (sans réseau). */
export async function agendaLocal(root = ROOT) {
  const ev = (f) => { const d = lire(path.join(root, f), {}); return Array.isArray(d) ? d : d.evenements || []; };
  const manuels = ev('evenements-manuels.json').filter((e) => e.name && e.start).map((e) => ({ ...e, manuel: true }));
  const all = [...ev('contenus/billetteries.json'), ...ev('evenements-web.json'), ...ev('contenus/sites-clubs.json'), ...ev('contenus/agendas.json'), ...ev('contenus/api-billetteries.json'), ...ev('contenus/sources-auto-releve.json'), ...manuels];
  try {
    const { dansZoneCollecte } = await import('./sources.mjs'); const { dedupe } = await import('./extract.mjs'); const { fusionner } = await import('./recherche.mjs'); const { nettoyerSoirees } = await import('./qualite-soirees.mjs');
    const config = lire(path.join(root, 'config.json'), {});
    return nettoyerSoirees(fusionner(dedupe(dansZoneCollecte(all.filter((e) => e.name && Date.parse(e.start)), config.villes))));
  } catch { return all.filter((e) => e.name && Date.parse(e.start)); }
}

export function relecteurs(effectif) {
  return (effectif?.membres || []).filter((m) => m.pole === 'relecture' && (m.statut === 'actif' || m.statut === 'avertissement'));
}

async function lirePage(url, { lireHtml, robots }) {
  if (RESEAU_SOCIAL.test(url)) return { illisible: 'réseau social : lecture sans compte impossible (jamais contournée)' };
  const r = await robots(url); if (!r.ok) return { illisible: r.raison };
  try { return { html: await lireHtml(url) }; }
  catch (err) { return { illisible: `source refusée ou illisible (${String(err.message || err).slice(0, 80)})` }; }
}

/**
 * Passage des relecteurs. Options injectables (tests) : lireHtml(url), robots(url) → { ok, raison }, effectif, actus, agenda.
 * Rend le document écrit dans contenus/relecture.json et un résumé.
 */
export async function relireTout({ root = ROOT, now = new Date(), lireHtml = (u) => fetchHtml(u, 2), robots = gardienRobots(), effectif, actus, agenda, minutes = 8, maxPages = 120, pause = 1200, ecrire = true, log = console.log } = {}) {
  const F = path.join(root, 'contenus', 'relecture.json');
  const doc = lire(F, {}); doc.soirees ||= {}; doc.actus ||= {}; doc.tour ||= 0;
  doc._note = 'Relecture de chaque soirée à venir (14 jours) et de chaque actu contre sa source, par les relecteurs de l’équipe (personnages simulés, pas de vraies personnes), au plus une fois tous les 3 jours. Verdicts : confirme, contredit, absent_de_la_source, source_illisible (jamais comptée comme confirmée). Écrit par src/relecture.mjs (directeur, 11/12/2026).';
  const equipe = relecteurs(effectif || lire(path.join(root, 'equipe', 'effectif.json'), { membres: [] }));
  const relecteur = () => { const m = equipe.length ? equipe[doc.tour++ % equipe.length] : null; return m ? { relecteur: `${m.nom} (${m.poste})`, relecteur_id: m.id } : { relecteur: 'relecture automatique', relecteur_id: null }; };
  const t0 = now.getTime(), fin = Date.now() + minutes * 60e3, delai = JOURS_ENTRE_RELECTURES * 864e5;
  const evs = (agenda || await agendaLocal(root)).filter((e) => { const t = Date.parse(e.start); return t > t0 - 6 * 3600e3 && t < t0 + HORIZON_JOURS * 864e5; });
  // Une entrée par soirée (lien principal + nuit) ; d'abord les plus proches.
  const vues = new Set(), aRelire = [], manquantsListe = [];
  for (const e of evs.sort((a, b) => String(a.start).localeCompare(String(b.start)))) {
    const url = liensSoiree(e).find((u) => !RESEAU_SOCIAL.test(u)) || liensSoiree(e)[0];
    const m = manquants(e); if (m.length) manquantsListe.push({ nom: e.name, jour: nuitParis(e.start), lieu: [e.venue, e.city].filter(Boolean).join(', '), manque: m });
    if (!url) continue;
    const k = cleSoiree(url, e.start); if (vues.has(k)) continue; vues.add(k);
    const deja = doc.soirees[k];
    if (deja) deja.manquants = m;
    if (deja && t0 - Date.parse(deja.relu_le || 0) < delai) continue;
    aRelire.push({ k, e, url, m });
  }
  const derniereParHote = new Map();
  const attendreHote = async (url) => { let h = ''; try { h = new URL(url).hostname; } catch {} const d = derniereParHote.get(h) || 0; const w = d + pause - Date.now(); derniereParHote.set(h, Math.max(Date.now(), d + pause)); if (w > 0) await new Promise((r) => setTimeout(r, w)); };
  let pages = 0;
  for (const { k, e, url, m } of aRelire) {
    if (Date.now() > fin || pages >= maxPages) break;
    await attendreHote(url); pages++;
    const p = await lirePage(url, { lireHtml, robots });
    const base = { nom: e.name, jour: nuitParis(e.start), url, lieu: [e.venue, e.city].filter(Boolean).join(', '), relu_le: now.toISOString(), ...relecteur(), manquants: m };
    if (p.illisible) { const champs = ['date', 'heure', 'lieu', 'prix', 'styles', 'artistes']; doc.soirees[k] = { ...base, statut: 'source_illisible', raison: p.illisible, verdicts: Object.fromEntries(champs.map((c) => [c, 'source_illisible'])) }; continue; }
    const r = relireSoiree(e, p.html, url);
    doc.soirees[k] = { ...base, statut: statutSoiree(r.verdicts), verdicts: r.verdicts, details: r.details, fiche_trouvee: r.fiche_trouvee };
  }
  // Actus : source relue, soirée citée cherchée dans l'agenda.
  const { datesActuSoiree, soireeDeLActu, actuPassee } = await import('./filtre-agenda.mjs');
  const listeAgenda = evs.map((e) => ({ id: cleSoiree(liensSoiree(e)[0] || e.name, e.start), nom: e.name, lieu: e.venue || '', jour: jourParis(e.start), debut: e.start }));
  for (const a of actus || lire(path.join(root, 'contenus', 'actus.json'), [])) {
    if (Date.now() > fin || pages >= maxPages) break;
    if (!a?.titre || actuPassee(a, now)) continue;
    const k = cleActu(a), deja = doc.actus[k];
    if (deja && t0 - Date.parse(deja.relu_le || 0) < delai) continue;
    const dates = datesActuSoiree(a), soiree = soireeDeLActu(a, listeAgenda);
    const base = { titre: a.titre, source: a.source || '', relu_le: now.toISOString(), ...relecteur(), soiree_dans_agenda: soiree ? 'confirme' : 'absent_de_l_agenda', ...(soiree ? { soiree: soiree.nom } : {}) };
    if (!/^https?:\/\//.test(a.source || '')) { doc.actus[k] = { ...base, statut: 'source_illisible', raison: 'aucune source', verdicts: { nom: 'source_illisible', date: 'source_illisible', lieu: 'source_illisible' } }; continue; }
    if (!RESEAU_SOCIAL.test(a.source)) { await attendreHote(a.source); pages++; }
    const p = await lirePage(a.source, { lireHtml, robots });
    if (p.illisible) { doc.actus[k] = { ...base, statut: 'source_illisible', raison: p.illisible, verdicts: { nom: 'source_illisible', date: 'source_illisible', lieu: 'source_illisible' } }; continue; }
    const r = relireActu(a, p.html, { dates, soiree });
    doc.actus[k] = { ...base, statut: statutActu(r.verdicts), verdicts: r.verdicts, details: r.details };
  }
  // Ménage : soirées passées depuis plus de 2 jours.
  const limite = new Date(t0 - 2 * 864e5).toISOString().slice(0, 10);
  for (const [k, x] of Object.entries(doc.soirees)) if (x.jour && x.jour < limite) delete doc.soirees[k];
  const ids = new Set((actus || lire(path.join(root, 'contenus', 'actus.json'), [])).map(cleActu));
  for (const k of Object.keys(doc.actus)) if (!ids.has(k)) delete doc.actus[k];
  const compte = (o) => Object.values(o).reduce((c, x) => ((c[x.statut] = (c[x.statut] || 0) + 1), c), {});
  const parChamp = {}; for (const m of manquantsListe) for (const x of m.manque) parChamp[x] = (parChamp[x] || 0) + 1;
  doc.maj = now.toISOString();
  doc.resume = { soirees_a_venir: evs.length, relues_ce_passage: Math.min(pages, aRelire.length), soirees: compte(doc.soirees), actus: compte(doc.actus), manquants: parChamp, relecteurs: equipe.map((m) => m.nom) };
  doc.a_completer = manquantsListe.slice(0, 80);
  if (ecrire) { mkdirSync(path.dirname(F), { recursive: true }); writeFileSync(F, `${JSON.stringify(doc, null, 1)}\n`); }
  log(`Relecture : ${evs.length} soirée(s) à venir, ${pages} page(s) lue(s) ; soirées ${JSON.stringify(doc.resume.soirees)} ; actus ${JSON.stringify(doc.resume.actus)} ; manquants ${JSON.stringify(parChamp)}.`);
  return doc;
}

/** Ajoute la relecture au relevé de la veille technique (infos manquantes, contradictions), sans effacer le reste. */
export function versVeilleTechnique(doc, { root = ROOT } = {}) {
  const F = path.join(root, 'contenus', 'veille-technique.json'); const R = lire(F, null); if (!R) return null;
  const contredites = Object.values(doc.soirees || {}).filter((x) => x.statut === 'contredite' || x.statut === 'corrigee');
  R.relecture = { maj: doc.maj, ...doc.resume, contradictions: contredites.slice(0, 30).map((x) => ({ nom: x.nom, jour: x.jour, statut: x.statut, details: x.details, par: x.relecteur })), infos_manquantes: (doc.a_completer || []).slice(0, 40) };
  R.alertes = (R.alertes || []).filter((a) => a?.sujet !== 'Relecture');
  if (contredites.length) R.alertes.push({ sujet: 'Relecture', detail: `${contredites.length} soirée(s) contredite(s) par leur source (date ou lieu : retirées ; prix, heure ou style : champ retiré) : ${contredites.slice(0, 8).map((x) => `${x.nom} (${x.jour})`).join(' ; ')}` });
  writeFileSync(F, `${JSON.stringify(R, null, 1)}\n`);
  return R.relecture;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const doc = await relireTout({ minutes: Number(process.env.RELECTURE_MINUTES) || 8 });
  versVeilleTechnique(doc);
}
