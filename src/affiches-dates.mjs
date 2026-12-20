// Date lue sur une affiche (panel tour 15, lot données, 09/12/2026) : la fiche « RFM Party 80 » (jeudi 7 janvier, Zénith de
// Toulon) montrait la case n°1 du calendrier de l'Avent du Zénith, « One Night of Queen, 8 JAN. 2027 ». Cause : le relevé des
// publications Instagram du lieu (outils/images-lieux.mjs) prenait une publication qui annonce le LENDEMAIN sans exiger
// qu'elle nomme la soirée, et la construction du site reprenait cette affiche sans aucun contrôle (contenus/affiches-instagram.json).
// Règle, sans IA (lecture gratuite Tesseract quand elle est installée, ce qui est le cas des robots) : une affiche dont les dates
// lues ne sont pas celle de la soirée est refusée. Tolérances : le lendemain seulement pour une soirée qui passe minuit (début à
// 21 h ou plus tard), un chiffre perdu par la lecture (« 1/12 » pour « 11/12 »), une période (« du 5 au 20 décembre ») ou un
// programme qui contient la date.
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_F = path.join(ROOT, 'contenus', 'affiches-dates-lues.json');

const MOIS = { jan: 1, janv: 1, fev: 2, fevr: 2, feb: 2, mar: 3, mars: 3, avr: 4, apr: 4, mai: 5, may: 5, juin: 6, jun: 6, juil: 7, jul: 7, aou: 8, aout: 8, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const RE_MOIS = '(janv|jan|fevr|fev|feb|mars|mar|avr|apr|mai|may|juin|jun|juil|jul|aout|aou|aug|sept|sep|oct|nov|dec)';
const sansAccent = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Dates écrites dans un texte (lecture d'affiche, légende) : [[jour, mois], …]. « 8 JAN. 2027 », « 26/11 », « Dec 31 ». */
export function datesDansTexte(texte) {
  const t = sansAccent(texte), out = [];
  const ajoute = (j, m) => { if (j >= 1 && j <= 31 && m >= 1 && m <= 12 && !out.some(([a, b]) => a === j && b === m)) out.push([j, m]); };
  // Jamais un nom de rue (« av du 11 Novembre », « rue du 8 mai 1945 », « place du 4 septembre »).
  const rue = (i) => /\b(rue|av|avenue|bd|boulevard|place|pl|allee|quai|cours|route|rte|chemin|impasse|square|esplanade|parvis|rond-point)\.?\s+(du\s+|de\s+|des\s+)?$/.test(t.slice(Math.max(0, i - 20), i));
  for (const x of t.matchAll(new RegExp(`\\b([0-3]?\\d)(?:er)?\\s+${RE_MOIS}[a-z]*\\b`, 'g'))) if (!rue(x.index)) ajoute(+x[1], MOIS[x[2]]);
  for (const x of t.matchAll(new RegExp(`\\b${RE_MOIS}[a-z]*\\.?\\s+([0-3]?\\d)(?:st|nd|rd|th)?\\b(?!\\s*[h:])`, 'g'))) ajoute(+x[2], MOIS[x[1]]);
  // « 26/11 », « 26.11.2026 » ; jamais une heure (« 23.30 ») ni un prix (« 10.5 € »).
  // Au moins 3 chiffres (« 12/12 », « 8/01 ») : la lecture voit des « 1.4 » dans les décors.
  for (const x of t.matchAll(/(?<![\d.,/])([0-3]?\d)[./]([01]?\d)(?:[./](?:20)?2\d)?(?![\d.,/]|\s*(?:€|eur|h\b))/g)) if (x[1].length + x[2].length >= 3) ajoute(+x[1], +x[2]);
  return out;
}

/** Jour (AAAA-MM-JJ) de la nuit de la soirée et heure de début à Paris. */
function nuitEtHeure(debut) {
  const t = Date.parse(debut); if (!t) return null;
  const f = (d, o) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', ...o }).format(d);
  return { jour: f(new Date(t - 5 * 3600e3), {}), heure: +f(new Date(t), { hour: '2-digit', hourCycle: 'h23' }) };
}
const plus1 = (jour) => new Date(Date.parse(`${jour}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
const partie = (a, b) => a === b || (String(a).length < String(b).length && String(b).includes(String(a)));

/** La date lue [j, m] est-elle celle de la soirée ? Lendemain seulement pour une soirée qui passe minuit. */
export function dateLueDeLaSoiree([j, m], debut) {
  const n = nuitEtHeure(debut); if (!n) return true;
  const [, M, J] = n.jour.split('-').map(Number);
  if (m === M && partie(j, J)) return true;
  if (partie(m, M) && j === J) return true;
  const nuitLongue = n.heure >= 21 || n.heure < 6;
  if (nuitLongue) { const [, M2, J2] = plus1(n.jour).split('-').map(Number); if (m === M2 && j === J2) return true; }
  return false;
}

/** Les dates lues contredisent la soirée : au moins une date, aucune n'est la sienne, et la soirée n'est pas dans la période lue. */
export function datesLuesContredisent(lues, debut) {
  const l = (lues || []).filter((x) => Array.isArray(x) && x.length === 2);
  if (!l.length) return false;
  if (l.some((d) => dateLueDeLaSoiree(d, debut))) return false;
  const n = nuitEtHeure(debut); if (!n) return false;
  const [, M, J] = n.jour.split('-').map(Number), v = M * 100 + J;
  const vs = l.map(([j, m]) => m * 100 + j);
  if (l.length >= 2 && v > Math.min(...vs) && v < Math.max(...vs) && Math.max(...vs) - Math.min(...vs) < 400) return false; // période
  return true;
}

let CACHE = null, LUES = 0;
/** Dates lues sur l'affiche (Tesseract, gratuit) ; le texte lu est gardé dans contenus/affiches-dates-lues.json. null : lecture impossible. */
export function datesDeLAffiche(f, { cacheFichier = CACHE_F, lire = null } = {}) {
  if (!f || !existsSync(f)) return null;
  if (cacheFichier === CACHE_F) CACHE ||= (() => { try { return JSON.parse(readFileSync(CACHE_F, 'utf8')); } catch { return {}; } })();
  const cache = cacheFichier === CACHE_F ? CACHE : (() => { try { return JSON.parse(readFileSync(cacheFichier, 'utf8')); } catch { return {}; } })();
  const k = `${path.basename(f)}|${statSync(f).size}`;
  if (typeof cache[k] === 'string') return datesDansTexte(cache[k]); // texte lu gardé : relu avec les règles du jour
  let texte = null;
  if (lire) texte = lire(f);
  else if (LUES >= (Number(process.env.AFFICHES_OCR_MAX) || 60)) return null; // temps de la construction : 60 lectures nouvelles au plus par passage
  else {
    LUES++;
    const tmp = path.join(ROOT, 'out', `ocr-dates-${path.basename(f)}.png`);
    mkdirSync(path.dirname(tmp), { recursive: true });
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', 'scale=iw*2:-1,format=gray', tmp]);
    const r = spawnSync('tesseract', [existsSync(tmp) ? tmp : f, '-', '-l', 'fra+eng', '--psm', '11'], { encoding: 'utf8', timeout: 60000 });
    rmSync(tmp, { force: true });
    if (r.status === 0 && !r.error) texte = r.stdout;
  }
  if (texte == null) return null; // pas de Tesseract ici : rien n'est gardé, relu au prochain passage
  cache[k] = String(texte).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, 1500); // lignes gardées (« X présente » en tête de ligne)
  try { writeFileSync(cacheFichier, `${JSON.stringify(cache, null, 1)}\n`); } catch {}
  return datesDansTexte(cache[k]);
}

/** L'affiche (fichier local) montre une autre date que la soirée. Sans lecture possible : false (les autres contrôles s'appliquent). */
export function afficheAutreDate(f, debut, o = {}) {
  const lues = datesDeLAffiche(f, o);
  return !!lues && datesLuesContredisent(lues, debut);
}

/** Entrée de contenus/affiches-instagram.json à refuser : légende qui annonce une autre date, ou même image relevée pour une autre
 *  date au même lieu (sauf publication liée à la soirée elle-même, champ post, ou affiche lue à la date de la soirée). */
export function afficheInstaDouteuse(cleAI, entree, AI = {}, debut = '', lues = null) {
  if (!entree?.fichier) return true;
  if (entree.legende && debut && datesLuesContredisent(datesDansTexte(entree.legende), debut)) return true;
  if (lues && debut && datesLuesContredisent(lues, debut)) return true;
  if (entree.post) return false;
  // Image partagée : gardée seulement pour la soirée dont l'affiche lue porte la date.
  if (lues && debut && lues.some((d) => dateLueDeLaSoiree(d, debut))) return false;
  const [lieu, jour] = String(cleAI).split('|');
  return Object.entries(AI).some(([k, v]) => k !== cleAI && v?.fichier === entree.fichier && k.split('|')[0] === lieu && k.split('|')[1] !== jour);
}

/** La légende nomme la soirée : un mot de 4 lettres ou plus de son titre (hors nom du lieu, de la ville et mots courants). */
const MOTS_VIDES = new Set(['soiree', 'party', 'night', 'club', 'live', 'concert', 'avec', 'pour', 'dans', 'les', 'des', 'the', 'edition', 'special', 'speciale', 'nuit', 'fete', 'ans', 'and', 'sur', 'aux', 'une', 'par', 'new', 'year', 'eve']);
export function citeLaSoiree(legende, e = {}) {
  const mots = (x) => new Set((sansAccent(x).match(/[a-z0-9]{3,}/g) || []).filter((m) => !MOTS_VIDES.has(m) && !/^20\d\d$/.test(m)));
  const lieu = mots(`${e.venue || e.lieu || ''} ${e.city || e.ville || ''}`), t = sansAccent(legende);
  return [...mots(e.name || e.nom)].some((m) => !lieu.has(m) && new RegExp(`\\b${m}\\b`).test(t));
}

/** Texte lu sur l'affiche (lecture gratuite, gardée en cache) ; '' si rien. Sert aussi à créditer l'organisateur (« X présente »). */
export function texteDeLAffiche(f) {
  if (!f || !existsSync(f) || datesDeLAffiche(f) === null) return '';
  const k = `${path.basename(f)}|${statSync(f).size}`;
  return typeof CACHE?.[k] === 'string' ? CACHE[k] : '';
}

// Panel tour 17 (lot données) : couverture de reel « /DÉCEMBRE prog, DJS/ BEFORE & AFTER » (L'Antre) en image principale de la fiche
// DJ K-NET du 13/12, en 1re carte de /after/ et donnée à Google ; visuel « 10 → 13 décembre, PROGRAMMATION » de Gare Croisette en
// 1re vignette de l'accueil. Le texte lu sur l'image (Tesseract, gratuit, déjà en cache) dit que c'est un programme, pas l'affiche
// d'une soirée : mot « prog » / « programmation » / « programme » (pas « au programme »), « before & after », ou au moins 4 jours
// de la semaine datés (« jeu.03 », « sam.19 »). Sans IA.
// 20/12/2026 (affiche du réveillon Area Tahiti Eve, Toulon : « Le programme et les détails arrivent lundi matin ») : un programme
// annoncé pour plus tard (« arrive », « sera dévoilé », « bientôt », « à venir ») n'en est pas un ; l'affiche reste celle de la soirée.
const MOT_PROGRAMME = /(?:^|[^a-z])(?:prog|programmation|line\s?-?up du mois)(?![a-z])|(?<!\bau )\bprogramme\b(?![^.\n]{0,40}?\b(?:arrivent?|arrive|sera|seront|bientot|a venir|devoile)\b)|\bbefore\s*(?:&|et|and)\s*after\b/i;
export function texteDeProgramme(t = '') {
  const x = String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (!x.trim()) return false;
  if (MOT_PROGRAMME.test(x)) return true;
  const jours = new Set([...x.matchAll(/\b(lun|mar|mer|jeu|ven|sam|dim)[a-z]*\.?\s*\/?\s*([0-3]?\d)\b/g)].map((m) => +m[2]).filter((j) => j >= 1 && j <= 31));
  return jours.size >= 4;
}
/** Texte déjà lu sur l'image (cache seulement : aucune nouvelle lecture, le build garde son temps) ; '' si jamais lue. */
export function texteLuEnCache(f) {
  if (!f || !existsSync(f)) return '';
  CACHE ||= (() => { try { return JSON.parse(readFileSync(CACHE_F, 'utf8')); } catch { return {}; } })();
  const t = CACHE[`${path.basename(f)}|${statSync(f).size}`];
  return typeof t === 'string' ? t : '';
}
/** L'image locale (site/affiches/…) est un programme d'après son texte déjà lu (cache de lecture gratuite) ; false si jamais lue. */
export const afficheLueProgramme = (f) => texteDeProgramme(texteLuEnCache(f));
