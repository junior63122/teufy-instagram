// Faits sourcés des légendes de listes (« Où sortir cette semaine », « 8 sorties qu'on valide », incontournables, bons plans).
// 28/12/2026 (comité, avis simulés : « Où sortir cette semaine » refusé trois fois le 28/12 entre 20 h 31 et 20 h 36 UTC, et
// « 8 sorties qu'on valide » 36 fois le 27/12) : la légende portait des faits absents des fiches, et les corrections demandées
// d'un tour à l'autre n'étaient pas appliquées :
//  - « 25 € » pour LE CRIME TICKETS HIGH CLUB, dont la fiche dit « Ticket 20/25€ » (prix arrondi à la borne haute) ;
//  - « minuit » pour la même soirée, lue à 23 h 59 (heure bouche-trou d'une source sans heure, src/dates.mjs) ;
//  - « Ce soir, ce week-end, gratuit ou techno » en clôture, sans soirée gratuite ni techno ;
//  - une accroche de l'analyse hebdomadaire (« Premier samedi de décembre », « trois endroits », « une à Cannes ») ;
//  - le titre « cette semaine » sur des soirées du 31/12 au 2/01 (src/periode.mjs).
// Règle : chaque fait d'une soirée (date, prix, heure, style) vient de sa fiche par un format déterministe ; le texte libre
// (accroche, ton, clôture) ne porte aucun fait que les fiches ne portent pas. `verifierLegende` passe sans IA juste avant le
// comité : il remet dans chaque ligne de soirée le prix et l'heure de la fiche, retire un style absent de la fiche, et retire
// du texte libre toute phrase qui affirme un prix, une heure, un style, un chiffre, un jour, un mois, une ville ou une promesse
// que les fiches ne portent pas. Le comité ne reçoit ainsi que des posts vérifiables ; il décide toujours seul.
import { heureSi, jourCourt, jourNum } from './dates.mjs';
import { stylesSurFiche, motsStyleDe } from './genres.mjs';
import { periodeDe } from './periode.mjs';

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").replace(/[\u00a0\u202f]/g, ' ');
const num = (s) => Number(String(s).replace(',', '.'));
const euros = (x) => `${String(Math.round(x * 100) / 100).replace('.', ',')} €`;
const hmParis = (d) => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d)); } catch { return ''; } };
const nuit = (d) => new Date(Date.parse(d) - 5 * 3600e3);

/** Fourchette écrite sur la fiche (« Ticket 20/25€ », « 25-35 € », « de 20 à 25 € ») qui contient le prix relevé, sinon ''. */
export function fourchetteFiche(e = {}) {
  const p = Number(e.price);
  if (!(p > 0)) return '';
  const t = `${e.name || ''} ${e.description || ''}`;
  for (const m of t.matchAll(/(?<![\d.,])(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|euros?)?\s*(?:\/|-|–|à)\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|euros?)/gi)) {
    const a = num(m[1]), b = num(m[2]);
    if (a < b && p >= a && p <= b) return `${String(a).replace('.', ',')}/${euros(b)}`;
  }
  return '';
}
/** Prix tel qu'il s'écrit : « gratuit », la fourchette de la fiche, ou le prix relevé ; '' si la fiche n'en a pas. */
export function prixFiche(e = {}) {
  if (e.price === 0) return 'gratuit';
  if (e.price == null || e.price === '' || !(Number(e.price) > 0)) return '';
  return fourchetteFiche(e) || euros(Number(e.price));
}
/** 23 h 59 à Paris = date donnée sans heure par la source (src/dates.mjs) : aucune heure, sauf si la fiche écrit « minuit ». */
export const heureBoucheTrou = (e = {}) => hmParis(e.start) === '23:59';
export const heureFiche = (e = {}) => (e.start ? heureSi(e) : '');
/** Styles qu'une légende peut écrire pour cette soirée : ceux de la fiche (règle du 10/12/2026, stylesSurFiche), sinon ceux du nom. */
export function stylesFiche(e = {}) {
  if (!stylesSurFiche(e)) return motsStyleDe(e.name || '');
  return motsStyleDe([e.name, ...(e.tags || []), ...(e.genres || []), e.description].filter(Boolean).join(' '));
}
/** Ce que la légende écrit d'une soirée (pour le dossier du comité). */
export const faitsLegende = (e = {}) => ({ jour: e.start ? `${jourCourt(e.start)} ${jourNum(e.start)}` : '', heure: heureFiche(e) || null, prix: prixFiche(e) || null, styles: stylesFiche(e) });

// --- Faits du texte libre ----------------------------------------------------------------------------------------------
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12 };
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const VILLES = ['nice', 'cannes', 'monaco', 'monte-carlo', 'antibes', 'toulon', 'menton', 'frejus', 'saint-raphael', 'saint-tropez', 'juan', 'juan-les-pins', 'marseille', 'hyeres', 'grasse', 'beaulieu', 'biot', 'mandelieu', 'villefranche', 'cagnes', 'sophia', 'paris', 'croisette', 'prom', 'promenade', 'rocher', 'vieux-nice', 'carre d\'or', 'isola'];
const PROMESSES = /rooftop|cocktail|bond[ée]|tenue|dress.?code|r[ée]serv|physio|sold.?out|(?:c'est|deja|presque|bientot) complet|derni[eè]res? places|file\b|salles?\b|face [àa] la mer|vue sur|bouteille|champagne|open.?bar|jusqu'?au (?:matin|lever)|vacances/i;
const fetes = (e) => { const d = nuit(e.start); const md = `${d.getUTCMonth() + 1}-${d.getUTCDate()}`; return { an: md === '12-31', noel: md === '12-24' || md === '12-25' }; };

/** Ce que les fiches permettent d'affirmer (ensemble des soirées du post). */
export function permisDe(soirees = [], { periode, now = new Date() } = {}) {
  const ev = soirees.filter((e) => e && e.start && Number.isFinite(Date.parse(e.start)));
  const P = periode || periodeDe(ev.map((e) => e.start), now);
  const paris = (e, o) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...o }).format(nuit(e.start));
  return {
    n: ev.length,
    periode: P,
    prix: new Set(ev.map(prixFiche).filter(Boolean).map((x) => norm(x).replace(/\s+/g, ''))),
    gratuit: ev.some((e) => e.price === 0),
    heures: new Set(ev.map(heureFiche).filter(Boolean)),
    styles: new Set(ev.flatMap(stylesFiche)),
    nombres: new Set([String(ev.length), ...ev.map((e) => jourNum(e.start))]),
    jours: new Set(ev.map((e) => norm(paris(e, { weekday: 'long' })))),
    mois: new Set(ev.map((e) => norm(paris(e, { month: 'long' })))),
    lieux: norm(ev.map((e) => [e.city, e.venue].filter(Boolean).join(' ')).join(' | ')),
    an: ev.some((e) => fetes(e).an), noel: ev.some((e) => fetes(e).noel),
    noms: ev.flatMap((e) => [e.name, e.venue, e.city]).filter((x) => String(x || '').length >= 3).sort((a, b) => String(b).length - String(a).length),
  };
}

/** Faits d'une phrase de texte libre que les fiches ne portent pas (liste vide = la phrase peut rester). */
export function faitsNonSources(phrase, permis) {
  const out = [];
  // Les noms des soirées, des lieux et des villes du post, les comptes et le site ne sont pas des affirmations.
  let t = String(phrase || '');
  for (const n of permis.noms) t = t.split(n).join(' ');
  t = t.replace(/@[A-Za-z0-9._]+/g, ' ').replace(/\bteufyparty\.com\S*/gi, ' ').replace(/#[\p{L}\p{N}_]+/gu, ' ');
  const b = norm(t);
  for (const m of b.matchAll(/(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?)\s*(?:€|euros?\b)/g)) if (!permis.prix.has(`${m[1].replace(/\s+/g, '')}€`)) out.push(`prix « ${m[0].trim()} »`);
  if (/\b(?:gratuit|gratuite|gratuits|gratuites|free)\b/.test(b) && !permis.gratuit) out.push('« gratuit » sans soirée gratuite');
  for (const m of b.matchAll(/\b(\d{1,2})\s?h\s?(\d{2})?\b|\b(\d{1,2}):(\d{2})\b|\bminuit\b/g)) {
    const h = m[0] === 'minuit' ? 'minuit' : `${String(m[1] ?? m[3]).padStart(2, '0')}h${m[2] ?? m[4] ?? '00'}`;
    if (!permis.heures.has(h)) out.push(`heure « ${m[0]} »`);
  }
  for (const s of motsStyleDe(t)) if (!permis.styles.has(s)) out.push(`style « ${s} »`);
  for (const m of b.replace(/(\d+(?:[.,]\d+)?)\s*(?:€|euros?\b)/g, ' ').replace(/\b\d{1,2}\s?h\s?\d{0,2}\b|\b\d{1,2}:\d{2}\b/g, ' ').matchAll(/\b\d+\b/g)) if (!permis.nombres.has(String(Number(m[0])))) out.push(`chiffre « ${m[0]} »`);
  for (const m of b.matchAll(/\b(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze)\b/g)) if (NOMBRES[m[1]] !== permis.n) out.push(`nombre « ${m[1]} »`);
  if (/\bune\s+(?:soiree\s+)?(?:a|par)\s/.test(b)) out.push('« une par ville »');
  for (const j of JOURS) if (new RegExp(`\\b${j}s?\\b`).test(b) && !permis.jours.has(j)) out.push(`jour « ${j} »`);
  for (const m of MOIS) if (new RegExp(`\\b${m}\\b`).test(b) && !permis.mois.has(m)) out.push(`mois « ${m} »`);
  if (/\b(?:premier|premiere|1er|dernier|derniere)s?\s+(?:week-end|weekend|semaine|samedi|vendredi|jeudi|dimanche|jour|soir|nuit|mois|annee|kick)/.test(b)) out.push('« premier » ou « dernier » non sourcé');
  if (/\bce soir\b|\bdemain\b|\bce matin\b/.test(b)) out.push('moment relatif (ce soir, demain)');
  const P = permis.periode || {};
  if (/\bcette semaine\b|\bde la semaine\b/.test(b) && P.cle !== 'semaine') out.push('« cette semaine » contraire aux dates');
  if (/\bweek-?end\b/.test(b) && P.cle !== 'weekend') out.push('« week-end » contraire aux dates');
  if (/\bce mois\b|\bdu mois\b/.test(b) && P.cle !== 'mois') out.push('« ce mois » contraire aux dates');
  if (/\b(?:nouvel an|reveillon|saint-sylvestre|nye|le 31)\b/.test(b) && !permis.an) out.push('Nouvel An sans soirée du 31');
  if (/\bnoel\b/.test(b) && !permis.noel) out.push('Noël sans soirée de Noël');
  for (const v of VILLES) if (new RegExp(`(^|[^a-z])${v.replace(/[-']/g, '[- \']')}([^a-z]|$)`).test(b) && !permis.lieux.includes(v)) out.push(`lieu « ${v} »`);
  const pr = t.match(PROMESSES); if (pr) out.push(`promesse « ${pr[0]} »`);
  return out;
}
/** Une phrase sans aucun fait non sourcé (accroche ajoutée par l'analyse hebdomadaire, src/captions.mjs). */
export const sansFait = (phrase, soirees = [], opts = {}) => faitsNonSources(phrase, permisDe(soirees, opts)).length === 0;

const phrases = (l) => String(l).split(/(?<=[.!?…])\s+/);
const ligneSoiree = (l) => /^\s*→/.test(l);
const seulementComptes = (l) => /^(?:@[A-Za-z0-9._]{2,30}\s*)+$/.test(l.trim());
const seulementHashtags = (l) => /^(?:#[\p{L}\p{N}_]+\s*)+$/u.test(l.trim());

/** Ligne « → Jeu 31 · Nom (style) · lieu · heure · prix » refaite avec les faits de la fiche. */
function reparerLigne(l, e, retraits) {
  const seg = l.split(' · ');
  const out = [];
  const jour = `${jourCourt(e.start)} ${jourNum(e.start)}`;
  if (!norm(seg[0]).includes(norm(jour))) { retraits.push(`${e.name} : date « ${seg[0].replace(/^\s*→\s*/, '')} » remplacée par « ${jour} »`); seg[0] = seg[0].replace(/→\s*.*/, `→ ${jour}`); }
  out.push(seg[0]);
  const permis = new Set(stylesFiche(e));
    for (const s of seg.slice(1)) {
    const x = s.trim();
    if (/^(?:dès\s+)?(?:\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?\s*(?:€|euros?)|gratuit)$/i.test(x)) {
      const p = prixFiche(e);
      if (!p) retraits.push(`${e.name} : prix « ${x} » absent de la fiche`); else { if (p !== x) retraits.push(`${e.name} : prix « ${x} » remplacé par « ${p} » (fiche)`); out.push(p); }
      continue;
    }
    if (/^(?:dès\s+)?(?:\d{1,2}h\d{2}|\d{1,2}h|minuit)$/i.test(x)) {
      const h = heureFiche(e);
      if (!h) retraits.push(`${e.name} : heure « ${x} » absente de la fiche`); else { if (h !== x) retraits.push(`${e.name} : heure « ${x} » remplacée par « ${h} » (fiche)`); out.push(h); }
      continue;
    }
    // « Nom (style) » : un style absent de la fiche est retiré.
    const m = x.match(/^(.*?)\s*\(([^()]*)\)$/);
    // 30/12/2026 : « Platurne – New Year Techno Blast (Techno) » (style repris du nom par la révision, fiche sans style) restait, et le
    // comité refusait le post pour un style absent de la fiche. Sans style sur la fiche, la parenthèse qui répète le nom est retirée
    // (le nom officiel, lui, est gardé tel quel, parenthèses comprises).
    if (m && motsStyleDe(m[2]).length && !stylesSurFiche(e) && norm(x) !== norm(e.name)) {
      retraits.push(`${e.name} : style « ${m[2]} » retiré (seulement dans le nom, pas sur la fiche)`); out.push(m[1]);
      continue;
    }
    if (m && motsStyleDe(m[2]).length && !motsStyleDe(e.name).some((w) => m[2].toLowerCase().includes(w))) {
      if (motsStyleDe(m[2]).every((w) => permis.has(w))) out.push(x);
      else { retraits.push(`${e.name} : style « ${m[2]} » absent de la fiche`); out.push(m[1]); }
      continue;
    }
    out.push(s);
  }
  return out.join(' · ');
}

/**
 * Légende vérifiée sans IA contre les fiches des soirées du post. Rend { legende, retraits } ; `retraits` dit ce qui a été
 * remplacé ou retiré (pour le journal du robot).
 */
export function verifierLegende(legende, soirees = [], { periode, now = new Date() } = {}) {
  const retraits = [];
  const ev = (soirees || []).filter((e) => e && e.name && e.start);
  if (!legende || !ev.length) return { legende, retraits };
  const permis = permisDe(ev, { periode, now });
  const parNom = [...ev].sort((a, b) => String(b.name).length - String(a.name).length);
  const lignes = String(legende).split('\n');
  const out = [];
  let courante = null; // soirée de la dernière ligne « → »
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i];
    if (!l.trim()) { courante = null; out.push(l); continue; }
    if (ligneSoiree(l)) {
      const e = parNom.find((x) => norm(l).includes(norm(x.name)));
      if (!e) { retraits.push(`ligne sans fiche retirée : « ${l.trim().slice(0, 80)} »`); courante = 'aucune'; continue; }
      courante = e; out.push(reparerLigne(l, e, retraits)); continue;
    }
    if (seulementHashtags(l)) {
      // Hashtag d'une ville absente du post ou d'un style absent des fiches.
      const garde = l.trim().split(/\s+/).filter((h) => { const x = norm(h.slice(1)).replace(/[^a-z0-9]/g, '');
        const ville = VILLES.map((v) => v.replace(/[^a-z]/g, '')).find((v) => v.length >= 4 && x.includes(v));
        if (ville && !permis.lieux.replace(/[^a-z]/g, '').includes(ville)) { retraits.push(`hashtag ${h} : ville absente du post`); return false; }
        const fam = x.match(/techno|tekno|house|afro|shatta|amapiano|dancehall|reggaeton|latino|trance|disco|hiphop|rap/);
        if (fam && ![...permis.styles].some((s) => { const y = s.replace(/[^a-z]/g, ''); return y.includes(fam[0]) || fam[0].includes(y); })) { retraits.push(`hashtag ${h} : style absent des fiches`); return false; }
        return true; });
      out.push(garde.join(' ')); continue;
    }
    if (courante === 'aucune') { if (seulementComptes(l)) continue; }
    if (seulementComptes(l)) { out.push(l); continue; }
    // Texte libre (accroche d'une soirée sous sa ligne, intro, coup de cœur, question, clôture) : phrase par phrase.
    const pm = courante && courante !== 'aucune' ? permisDe([courante], { periode: permis.periode, now }) : permis;
    if (courante && courante !== 'aucune') pm.noms = permis.noms; // les noms du post restent des noms
    const gardees = phrases(l).filter((ph) => { const f = faitsNonSources(ph, pm); if (f.length) retraits.push(`phrase retirée (${f.join(', ')}) : « ${ph.trim().slice(0, 100)} »`); return !f.length; });
    const reste = gardees.join(' ').trim();
    if (reste && !/^[-–•\s]*$/.test(reste)) out.push(reste);
  }
  const t = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { legende: t, retraits };
}
