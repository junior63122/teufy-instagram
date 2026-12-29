// Contrôle de cohérence des posts (18/11/2026, directeur : « vérifie la cohérence des posts avant de poster, pour éviter
// les infos erronées ou qui ne correspondent pas au titre du carrousel »). Chaque format a une promesse (son titre) ;
// une soirée qui ne la tient pas est retirée AVANT la fabrication, et le post entier est bloqué juste avant la publication
// s'il reste la moindre incohérence (mieux vaut un autre post qu'une fausse info).
import { isTechno, isUnderground, vueStyles } from './genres.mjs';
import { horsSoiree, dateContredite, URGENCE, PROMESSE } from './filtre-agenda.mjs';
import { readFileSync } from 'node:fs';
import { periodeDe } from './periode.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const normNom = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** Soirées démenties par le lieu, l'organisateur ou le directeur (contenus/soirees-retirees.json). */
export function soireesRetirees() { try { return JSON.parse(readFileSync(path.join(ROOT, 'contenus', 'soirees-retirees.json'), 'utf8')).soirees || []; } catch { return []; } }
export function estRetiree(e, liste = soireesRetirees()) {
  const u = String(e.url || '').replace(/\/(en|fr|es|pt-br|pt-pt)\//, '/').replace(/[?#].*$/, '');
  return liste.some((r) => (r.url && u && String(r.url).replace(/\/(en|fr|es|pt-br|pt-pt)\//, '/').replace(/[?#].*$/, '') === u) || (r.nom && r.date && normNom(r.nom) === normNom(e.name) && String(e.start || '').slice(0, 10) === r.date));
}

const ANNULE = /annul|report[ée]|cancel|postpon/i;
const COMPLET = /sold ?out|complet|guichets? ferm/i;
const texte = (e) => `${e.name || ''} ${e.status || ''} ${e.description || ''}`;
export const cleCoherence = (e) => `${String(e.name || '').toLowerCase().replace(/\s+/g, ' ').trim()}|${String(e.start || '').slice(0, 10)}`;

/**
 * Problèmes d'une soirée pour un format donné (liste vide = cohérente).
 * format : 'commercial' | 'tekno' | 'techno' | 'petits-prix' | 'a-reserver' ; fenetre : { from, to } (dates) ; now : Date.
 */
export function problemesSoiree(e, { format, fenetre, now = new Date(), prixMax = 10 } = {}) {
  const p = [];
  const d = Date.parse(e.start);
  if (!Number.isFinite(d)) p.push('date illisible');
  else {
    if (d < now.getTime() - 6 * 3600e3) p.push('soirée passée');
    if (fenetre?.from && fenetre?.to && (d < new Date(fenetre.from).getTime() - 6 * 3600e3 || d > new Date(fenetre.to).getTime() + 30 * 3600e3)) p.push('hors de la période annoncée');
  }
  if (ANNULE.test(texte(e))) p.push('annulée ou reportée');
  if (estRetiree(e)) p.push('démentie (soirees-retirees.json)');
  // 08/12/2026 (panel) : garde-fous avant publication, même si la soirée n'est pas passée par filtre-agenda.
  if (horsSoiree(e)) p.push('pas une soirée');
  { const d = dateContredite(e, e.description) || dateContredite(e, e.accroche); if (d) p.push(`texte d'une autre date (${d})`); }
  if (URGENCE.test(`${e.description || ''} ${e.accroche || ''}`)) p.push('urgence ou fausse rareté dans le texte');
  if (PROMESSE.test(`${e.description || ''} ${e.accroche || ''}`)) p.push('promesse non vérifiée dans le texte');
  // 28/12/2026 (contrôle du soir : « 3 dates techno à ne pas rater » refusé deux fois par le comité, avis simulés : « style techno
  // absent des styles_sur_la_fiche ») : la promesse techno d'un post est tenue par le style de la FICHE (règle du directeur du
  // 10/12/2026, stylesSurFiche), jamais par les étiquettes ou le texte écrits par la recherche web (seul le nom compte alors).
  if (format === 'tekno' && !isUnderground(vueStyles(e))) p.push('pas techno underground');
  if (format === 'techno' && !isTechno(vueStyles(e))) p.push('pas techno');
  if (format === 'commercial' && isTechno(e)) p.push('techno dans un post commercial');
  if (format === 'petits-prix' && !(e.price != null && Number(e.price) <= prixMax)) p.push(`prix inconnu ou supérieur à ${prixMax} €`);
  if (format === 'a-reserver' && COMPLET.test(texte(e))) p.push('déjà complet');
  return p;
}

/** Garde les soirées cohérentes avec le format (sans doublon). */
export function filtrerCoherentes(list, opts) {
  const vu = new Set();
  return list.filter((e) => { const k = cleCoherence(e); if (vu.has(k)) return false; vu.add(k); return problemesSoiree(e, opts).length === 0; });
}

/** Vérification finale d'un post : rend la liste des incohérences (vide = on peut publier). */
// 21/12/2026 (comité du 20/12, « Moins de 10 € l'entrée » refusé : MANSORY MUZIK à 10 €) : un prix promis par le titre
// est tenu par chaque soirée du post. « moins de N € » : strictement sous N ; « N € max », « jusqu'à N € » : N au plus ;
// Un prix inconnu ne tient pas la promesse. (« Gratuit » n'est pas contrôlé ici : « entrée gratuite avant minuit » existe.)
export function promessePrixTitre(titre = '') {
  const t = String(titre || '').replace(/[[\]]/g, '').replace(/\u00a0/g, ' ');
  let m = t.match(/moins de\s*(\d+(?:[.,]\d+)?)\s*(?:€|euros?)/i);
  if (m) return { max: Number(m[1].replace(',', '.')), strict: true };
  m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:€|euros?)\s*max/i) || t.match(/jusqu['’]à\s*(\d+(?:[.,]\d+)?)\s*(?:€|euros?)/i);
  if (m) return { max: Number(m[1].replace(',', '.')), strict: false };
  return null;
}

// 28/12/2026 (comité, avis simulés : « Où sortir cette semaine » refusé trois fois, soirées du 31 décembre au 2 janvier) : la
// période écrite dans le titre est celle des dates réelles des soirées (src/periode.mjs). Rend le problème, ou '' si le titre la tient.
// 29/12/2026 (revue de croissance) : « premières soirées de l'année » seulement si toutes les soirées tombent dans les 15 premiers
// jours de janvier (nuit comptée jusqu'à 5 h, heure de Paris) ; année écrite = année de ces soirées.
const ymdParis = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.parse(d) - 5 * 3600e3)).split('-').map(Number);
export function anneeDebut(dates = []) {
  const l = dates.filter((d) => Number.isFinite(Date.parse(d))).map(ymdParis);
  if (!l.length || !l.every(([y, m, j]) => m === 1 && j <= 15 && y === l[0][0])) return null;
  return l[0][0];
}
export function titresDebutAnnee(dates = [], edition = 'commercial') {
  const y = anneeDebut(dates);
  if (!y || edition === 'tekno') return [];
  return edition === 'techno' ? [`Les premières dates techno de [${y}]`] : [`Les premières soirées de [${y}]`];
}
export function periodeTitre(titre = '', soirees = [], now = new Date()) {
  const t = normNom(String(titre || '').replace(/[[\]]/g, ''));
  const dates = soirees.map((e) => e?.start || e?.debut).filter((d) => Number.isFinite(Date.parse(d)));
  if (!t || !dates.length) return '';
  if (/\bpremier(?:e|es|s)?\b.*\b(?:de l ?annee|de (\d{4}))\b/.test(t)) {
    const y = anneeDebut(dates), ecrite = t.match(/\bde (\d{4})\b/)?.[1];
    if (!y || (ecrite && Number(ecrite) !== y)) return `titre « ${titre} » : les soirées ne sont pas toutes dans les premiers jours de l'année`;
  }
  const P = periodeDe(dates, now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date());
  if (/\bcette semaine\b|\bta semaine\b|\bde la semaine\b/.test(t) && P.cle !== 'semaine') return `titre « ${titre} » : la période réelle est « ${P.label} »`;
  if (/\bweek ?end\b/.test(t) && P.cle !== 'weekend') return `titre « ${titre} » : la période réelle est « ${P.label} »`;
  if (/\bce mois\b/.test(t) && P.cle !== 'mois') return `titre « ${titre} » : la période réelle est « ${P.label} »`;
  const m = t.match(/\ben (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/);
  if (m && normNom(P.mois) !== m[1] && !normNom(P.label).includes(m[1])) return `titre « ${titre} » : la période réelle est « ${P.label} »`;
  return '';
}

export function controlePost({ soirees = [], legende = '', titre = '', ...opts }) {
  const out = [];
  const vu = new Set();
  { const pt = periodeTitre(titre, soirees, opts.now ? new Date(opts.now) : new Date()); if (pt) out.push(pt); }
  const promesse = promessePrixTitre(titre);
  if (promesse) for (const e of soirees) {
    const prix = e.price == null || e.price === '' ? NaN : Number(e.price);
    if (!Number.isFinite(prix) || (promesse.strict ? prix >= promesse.max : prix > promesse.max)) out.push(`${e.name} : prix ${Number.isFinite(prix) ? `${prix} €` : 'inconnu'} contraire au titre « ${titre} »`);
  }
  for (const e of soirees) {
    const k = cleCoherence(e);
    if (vu.has(k)) out.push(`${e.name} : en double`);
    vu.add(k);
    for (const x of problemesSoiree(e, opts)) out.push(`${e.name} : ${x}`);
  }
  return out;
}

// --- Planning : post « libre » sans doublon (18/11/2026, directeur : planning « plus cohérent ») ----------------------
// Écarte la famille (guide / bon plan) publiée la veille ou le jour même, ou prévue le jour même ou le lendemain
// (post ou reel guide). `slots(date)` = publications prévues ce jour-là ; `jourDe(date)` = 'AAAA-MM-JJ' à Paris.
const familleSlot = (c) => (!c ? null : c.type === 'guide' || (c.type === 'reel' && ['viral', 'guide'].includes(c.variante)) ? 'guide' : c.type === 'bonplan' ? 'bonplan' : null);
// 23/12/2026 (contrôle du soir : « 10 € max » trois jours de suite, 21, 22 et 23/12) : un post « libre » est enregistré sous l'id
// « libre » ; sa famille réelle est dans publication.type (bonplan, guide), sinon il n'était jamais reconnu.
const familleHist = (h) => { const id = /^libre/.test(h.id || '') && h.publication?.type ? (h.publication.type === 'reel' ? `reel-${h.publication.variante || ''}` : h.publication.type) : h.id || '';
  return /^guide|^reel-viral|^reel-guide/.test(id) ? 'guide' : /^bonplan/.test(id) ? 'bonplan' : null; };
export function choixLibre({ now, historique = [], slots, jourDe }) {
  const j = (k) => new Date(now.getTime() + k * 864e5);
  const proches = new Set([jourDe(j(-1)), jourDe(now)]);
  const prises = new Set([...historique.filter((h) => proches.has(h.date)).map(familleHist), ...[0, 1].flatMap((k) => slots(j(k)).map(familleSlot))]);
  // 20/11/2026 : guides « où manger » retirés du choix libre (15 et 16/100, aucun partage).
  // 08/12/2026 (refonte) : « À réserver » retiré (161 à 261 comptes) ; le guide revient (650 à 1 143 comptes, partages et enregistrements).
  const toutes = ['petits-prix', 'guide'];
  // 24/12/2026 (comité, question « libre-trois-bons-plans », avis simulés) : bon plan sorti la veille ou prévu = le post libre devient
  // la liste datée des soirées (carrousel « weekend »), plus de repli sur un 3e « 10 € max ».
  if (prises.has('bonplan')) return ['weekend'];
  const ok = toutes.filter((o) => !prises.has(o === 'guide' ? 'guide' : 'bonplan'));
  return ok.length ? ok : toutes;
}
/** Familles (bonplan, guide) publiées la veille ou le jour même : jamais reprises par un candidat du comité (24/12/2026). */
export function famillesRecentes({ now, historique = [], jourDe }) {
  const proches = new Set([jourDe(new Date(now.getTime() - 864e5)), jourDe(now)]);
  return new Set(historique.filter((h) => proches.has(h.date) && !h.supprime).map(familleHist).filter(Boolean));
}
