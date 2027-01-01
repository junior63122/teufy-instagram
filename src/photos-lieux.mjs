// Photos de lieu refusées à la main (09/12/2026, panel tour 8) : le calendrier « 22 » du Théâtre Denis, la photo racoleuse
// du High Club, les raviolis sur la fiche de Nico Pac (Mama Shelter) revenaient à chaque relevé, parce que les fichiers
// site/lieux/<compte>-couvN.jpg sont retéléchargés (même nom, autre ordre, autre taille). La liste
// contenus/photos-lieux-refusees.json les reconnaît par leur EMPREINTE D'IMAGE (dHash 64 bits : la même photo, recompressée
// ou redimensionnée, garde la même empreinte à quelques bits près) et par l'adresse d'origine de la publication Instagram
// (nom du fichier sur le CDN, ou lien de la publication) ; jamais par le nom ni la taille du fichier.
// Utilisé par outils/images-lieux.mjs (rien de refusé n'est téléchargé) et par src/site.mjs (choix de la photo d'une soirée).
import { readFileSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FICHIER = path.join(ROOT, 'contenus', 'photos-lieux-refusees.json');
const ECART_MAX = 8; // bits d'écart tolérés entre deux empreintes de la même photo

let LISTE = null;
export function photosRefusees({ fichier = FICHIER } = {}) {
  if (LISTE && fichier === FICHIER) return LISTE;
  let l = [];
  try { l = (JSON.parse(readFileSync(fichier, 'utf8')).refusees || []).filter((x) => x && (x.empreinte || x.source)); } catch {}
  if (fichier === FICHIER) LISTE = l;
  return l;
}

/** Nom stable d'une image Instagram : le fichier sur le CDN sans paramètres (« 919716…_n.jpg »), ou le lien de la publication. */
export function sourceStable(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  const post = s.match(/instagram\.com\/(?:p|reel)\/([\w-]+)/i);
  if (post) return `ig:${post[1]}`;
  const base = s.split(/[?#]/)[0].split('/').pop() || '';
  return /\.(?:jpe?g|png|webp|heic)$/i.test(base) ? base.toLowerCase() : s.split(/[?#]/)[0].toLowerCase();
}

const CACHE = new Map();
/** dHash 64 bits (16 caractères hexadécimaux) d'une image locale, par ffmpeg (gris 9 x 8) ; '' si illisible. */
export function empreintePhoto(f) {
  if (!f || !existsSync(f)) return '';
  let cle;
  try { const st = statSync(f); cle = `${f}|${st.size}|${st.mtimeMs}`; } catch { return ''; }
  if (CACHE.has(cle)) return CACHE.get(cle);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-frames:v', '1', '-vf', 'scale=9:8:flags=area,format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 16 });
  let hex = '';
  if (r.status === 0 && r.stdout && r.stdout.length >= 72) {
    let bits = '';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += r.stdout[y * 9 + x] > r.stdout[y * 9 + x + 1] ? '1' : '0';
    for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  CACHE.set(cle, hex);
  return hex;
}
export function ecartEmpreintes(a, b) {
  if (!/^[0-9a-f]{16}$/.test(a) || !/^[0-9a-f]{16}$/.test(b)) return 64;
  let n = 0;
  for (let i = 0; i < 16; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { n += x & 1; x >>= 1; } }
  return n;
}

/**
 * Photo de lieu refusée ? `fichier` : chemin (absolu ou relatif à la racine) d'une image locale ; `source` : adresse
 * d'origine (CDN Instagram ou lien de la publication). Rend la raison du refus, ou '' si la photo peut servir.
 */
export function photoLieuRefusee(fichier, { source = '', liste = photosRefusees() } = {}) {
  if (!liste.length) return '';
  const src = sourceStable(source);
  if (src) { const x = liste.find((r) => r.source && sourceStable(r.source) === src); if (x) return x.raison || 'refusée'; }
  if (!fichier) return '';
  const f = path.isAbsolute(fichier) ? fichier : path.join(ROOT, fichier);
  const e = empreintePhoto(f);
  if (!e) return '';
  const x = liste.find((r) => r.empreinte && ecartEmpreintes(r.empreinte, e) <= ECART_MAX);
  return x ? x.raison || 'refusée' : '';
}

/**
 * Une photo de lieu = une soirée (09/12/2026 : la même photo du High Club illustrait Take Control et More Than Dream).
 * `soirees` : objets avec `photoLieu` (chemin relatif) ; la plus proche dans le temps garde la photo, les suivantes la perdent
 * (ou prennent une autre photo du même lieu encore libre, parmi `autres(s)` si fourni). Les photos refusées sont retirées.
 * Modifie et rend la liste.
 */
export function unePhotoParSoiree(soirees, { autres = () => [], refusee = (f) => photoLieuRefusee(f) } = {}) {
  const prises = new Set();
  const date = (s) => Date.parse(s.debut || s.start || '') || 0;
  for (const s of [...soirees].sort((a, b) => date(a) - date(b))) {
    if (!s.photoLieu) continue;
    const candidats = [s.photoLieu, ...autres(s).filter((x) => x !== s.photoLieu)];
    const libre = candidats.find((f) => !prises.has(f) && !refusee(f));
    if (libre) { prises.add(libre); s.photoLieu = libre; } else { delete s.photoLieu; delete s.photoLieuDe; }
  }
  return soirees;
}

// Panel tour 12 (09/12/2026) : vraies photos du lieu VALIDÉES à l'œil, que la lecture automatique (Tesseract) prenait pour
// une affiche parce que le nom du lieu y est écrit en capitales (enseigne « LE DIX HUIT » derrière l'équipe). Même liste
// (contenus/photos-lieux-refusees.json, clé « validees »), reconnues par l'empreinte d'image, jamais par le nom du fichier.
let VALIDEES = null;
export function photosValidees({ fichier = FICHIER } = {}) {
  if (VALIDEES && fichier === FICHIER) return VALIDEES;
  let l = [];
  try { l = (JSON.parse(readFileSync(fichier, 'utf8')).validees || []).filter((x) => x && /^[0-9a-f]{16}$/.test(x.empreinte || '')); } catch {}
  if (fichier === FICHIER) VALIDEES = l;
  return l;
}
/** Photo de lieu validée à la main (vraie photo, pas une affiche) : rend la raison, ou ''. Une photo refusée ne l'est jamais. */
export function photoLieuValidee(fichier, { liste = photosValidees(), refusees = photosRefusees() } = {}) {
  if (!liste.length || !fichier) return '';
  const f = path.isAbsolute(fichier) ? fichier : path.join(ROOT, fichier);
  const e = empreintePhoto(f);
  if (!e || photoLieuRefusee(f, { liste: refusees })) return '';
  const x = liste.find((r) => ecartEmpreintes(r.empreinte, e) <= ECART_MAX);
  return x ? x.raison || 'validée' : '';
}

// Panel tour 26 (verres de vin du High Club sur Les Copains d'Abord, verre à paille du Boka sur Kompa Raboday, vieille affiche
// « SAT. 10 OCT. BILAL BARKA » du Glass Club légendée « Photo du lieu » sur Santa's House Party) : la lecture automatique (Tesseract)
// ne voit ni l'alcool ni toujours le texte. Une photo de lieu ne sert sur une soirée (carte, fiche, image de partage) que si elle a
// été VÉRIFIÉE à l'œil (« validees » : vraie photo, aucun alcool au premier plan, aucun texte daté) ; sinon la soirée garde son billet
// typographique. Règle dans le code : une nouvelle photo relevée par le robot n'est jamais montrée avant d'être vérifiée.
// Lot vérité (09/12/2026 : une assiette de pâtes, validée pour /restaurants/, seul visuel du réveillon du Magnolia Café) : une photo
// validée avec « soiree »: false (plat, menu, vitrine) sert pour l'adresse, jamais comme visuel d'une soirée.
export const photoLieuPourSoiree = (fichier, opts = {}) => {
  if (!fichier || !photoLieuValidee(fichier, opts)) return false;
  const e = empreintePhoto(path.isAbsolute(fichier) ? fichier : path.join(ROOT, fichier));
  const x = (opts.liste || photosValidees()).find((r) => ecartEmpreintes(r.empreinte, e) <= ECART_MAX);
  return !x || x.soiree !== false;
};

// Panel tour 21 (6e tour : /restaurants/ et /manger-tard/ sans aucune vraie photo) : photo d'une adresse tirée des publications de
// SON compte Instagram vérifié (site/lieux/<compte>-couv.jpg, -couv2, -couv3, relevées par outils/images-lieux.mjs), montrée
// seulement si elle a été VALIDÉE à l'œil (contenus/photos-lieux-refusees.json, « validees » : vraie photo du lieu ou de sa cuisine,
// aucun alcool au premier plan). Jamais la photo d'un autre lieu, jamais une image générée ; sinon '' (l'adresse reste sans photo).
export function photoValideeDuCompte(compte, { verifie = () => true, valide = (f) => photoLieuValidee(f), existe = (f) => existsSync(path.join(ROOT, f)) } = {}) {
  const c = String(compte || '').trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9._]{2,30}$/.test(c) || !verifie(c)) return '';
  for (const n of ['', '2', '3']) {
    const f = `site/lieux/${c.replace(/[^a-z0-9._-]/g, '')}-couv${n}.jpg`;
    if (existe(f) && valide(f)) return f;
  }
  return '';
}
// 01/01/2027 (Magnolia Café sans photo sur /restaurants/ : sa photo validée, les pâtes aux palourdes, n'était plus parmi les dernières
// publications relevées, et le robot Lieux remplaçait les fichiers -couv, -couv2, -couv3 par les nouvelles, toutes refusées) : la
// dernière photo validée d'un compte est gardée tant qu'aucune nouvelle photo validée ne la remplace. Elle reste soumise aux refus
// (photoLieuValidee rend '' pour une photo refusée) : une photo refusée après coup n'est jamais gardée.
/** Fichier (relatif à la racine) de la photo validée actuelle du compte, parmi ses emplacements -couv, -couv2, -couv3, sinon ''. */
export const photoValideeAGarder = (compte, opts = {}) => photoValideeDuCompte(compte, opts);
/** Emplacement (0, 1 ou 2) où remettre l'ancienne photo validée après un relevé (`gardees` : [{ fichier }] du relevé), ou -1 si une
 *  nouvelle photo du relevé est validée (elle la remplace) : après les nouvelles photos, à la dernière place au plus. */
export function emplacementPhotoGardee(gardees = [], { valide = (f) => photoLieuValidee(f), max = 3 } = {}) {
  if (gardees.some((g) => g?.fichier && valide(g.fichier))) return -1;
  return Math.min(gardees.length, max - 1);
}
/** Adresses (restaurants partenaires, manger tard) dont le compte Instagram est confirmé : { nom, ville, instagram } à relever. */
export function adressesAPhotographier({ partenaires = {}, tardifs = [], verifie = () => false } = {}) {
  const out = new Map();
  const ajoute = (nom, ville, ig) => { const c = String(ig || '').trim().replace(/^.*instagram\.com\//, '').replace(/[/?#].*$/, '').replace(/^@/, '').toLowerCase();
    if (/^[a-z0-9._]{2,30}$/.test(c) && verifie(c) && !out.has(c)) out.set(c, { nom: nom || c, ville: ville || '', instagram: c }); };
  for (const [k, v] of Object.entries(partenaires || {})) { const f = v?.fiche || {}; if (f.categorie === 'restaurant') ajoute(f.nom || v?.nom, f.ville, f.instagram || (k.startsWith('ig:') ? k.slice(3) : '')); }
  for (const t of tardifs || []) if (t && ['manger-tard', 'resto-soir', undefined].includes(t.type)) ajoute(t.nom, t.ville, t.instagram);
  return [...out.values()];
}
