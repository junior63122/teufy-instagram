// Photos d'ambiance (foule, club, scène, feux d'artifice…) pour les fonds des visuels,
// comme sur le compte Teufy. Par ordre de priorité :
//   1. tes photos dans assets/photos/ (sous-dossiers facultatifs : techno/, club/, hiver/,
//      printemps/, ete/, automne/, fetes/) ;
//   2. Pexels (photos libres, gratuites) si le secret PEXELS_API_KEY est défini ;
//   3. à défaut, un fond « faisceaux de lumière de club » teinté de la couleur de saison.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'assets', 'photos');
const IMG = /\.(jpe?g|png|webp)$/i;

// Requêtes Pexels par ambiance ; le sélecteur d'apprentissage choisit celles qui marchent.
export const REQUETES = {
  club: ['nightclub crowd lights', 'club party dancing', 'dj party crowd hands', 'concert crowd confetti', 'disco ball party'],
  techno: ['techno rave crowd', 'rave dark strobe', 'warehouse party dj', 'underground club lights', 'dj booth dark'],
  fetes: ['new year party fireworks', 'christmas party night lights', 'champagne party celebration'],
  ete: ['beach party sunset', 'rooftop party night', 'pool party night', 'summer festival crowd'],
  hiver: ['nightclub red lights', 'party crowd night', 'concert crowd'],
  printemps: ['open air party', 'festival crowd sunset', 'party crowd dancing'],
  automne: ['nightclub purple lights', 'concert crowd stage', 'party crowd night'],
  debat: ['friends party night', 'nightlife friends laughing', 'bar friends night'],
};

// Toutes les photos des dossiers pertinents (le plus précis d'abord, sans doublon).
function local(sousDossiers) {
  const out = [];
  for (const d of sousDossiers) {
    const dir = path.join(DIR, d);
    if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
    for (const f of readdirSync(dir)) if (IMG.test(f) && !out.includes(path.join(dir, f))) out.push(path.join(dir, f));
  }
  return out;
}

const asDataUri = (f) => `data:image/${/png$/i.test(f) ? 'png' : /webp$/i.test(f) ? 'webp' : 'jpeg'};base64,${readFileSync(f).toString('base64')}`;

const cache = new Map();
async function pexels(query) {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return [];
  if (cache.has(query)) return cache.get(query);
  let urls = [];
  try {
    const u = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=40`;
    const res = await fetch(u, { headers: { Authorization: key }, signal: AbortSignal.timeout(20000) });
    if (res.ok) {
      const j = await res.json();
      urls = (j.photos || []).map((p) => `${p.src?.original}?auto=compress&cs=tinysrgb&w=1600`).filter((x) => x.startsWith('http'));
    }
  } catch { /* pas de photos : repli sur les affiches */ }
  cache.set(query, urls);
  return urls;
}

// Renvoie un « fournisseur » de photos distinctes pour un visuel donné.
export async function photoSource({ univers, saison, fetes = false, debat = false, ch, r }) {
  // Dossiers selon le contenu : la techno a ses photos, les fêtes de fin d'année aussi,
  // l'été mélange plages et clubs, les débats mélangent soirées entre amis et clubs.
  const dossiers = univers === 'techno' ? ['techno']
    : fetes ? ['fetes', saison]
      : debat ? ['debat', 'club', saison]
        : ['club', saison, ...(saison === 'ete' ? ['ete'] : [])];
  let pool = local(dossiers).map(asDataUri);
  let requete = null;
  if (pool.length < 4) {
    const cle = debat ? 'debat' : fetes ? 'fetes' : univers === 'techno' ? 'techno' : saison === 'ete' ? 'ete' : 'club';
    const choix = [...REQUETES[cle], ...(cle === 'club' ? REQUETES[saison] || [] : [])];
    requete = ch ? ch.pick('photos', choix) : choix[0];
    pool = [...pool, ...(await pexels(requete))];
  }
  // Mélange déterministe (même date → mêmes photos dans l'aperçu et la publication).
  pool = pool.map((p) => [r(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  let i = 0;
  return {
    requete,
    disponibles: pool.length,
    // Photo suivante ; sans photo, fond « faisceaux de lumière » teinté (dessiné au rendu).
    next() { return pool.length ? { url: pool[i++ % pool.length], photo: true } : { url: '', photo: false }; },
  };
}

// --- Couvertures sans répétition dans la grille (ajouté le 18/11/2026) ---------------------------------------------
// Photos de couverture sans répétition (18/11/2026, directeur : « fais gaffe à ne pas utiliser tout le temps les mêmes
// images dans le flux en couverture »). Banque de la DA : studio/public/decors/da/*.jpg. Une couverture ne reprend jamais
// une photo déjà visible dans les FENETRE dernières cases de la grille (3 rangées) ; si toutes y sont, la moins récente.
const BANQUE_DE_BASE = ['danse', 'foule', 'dj', 'rire', 'terrasse', 'plage', 'lasers', 'selfie', 'rooftop', 'taxi', 'baskets', 'file'];
// 23/11/2026 (directeur : « tout se ressemble ») : la banque grandit chaque jour (variantes « danse-2 », « foule-3 »… générées par
// le robot dans le style de la DA, src/run.mjs enrichirDA) ; elle est lue sur le disque.
// 17/12/2026 : photos où l'alcool est au centre (verres levés, cocktails : « terrasse », « terrasse-2 » et leurs variantes)
// retirées des couvertures (« aucun alcool mis en avant »), et c'était la scène la plus répétée de la grille.
export const AVEC_ALCOOL = ['terrasse', 'terrasse-2'];
const sansAlcool = (x) => !AVEC_ALCOOL.some((a) => x === a || x.startsWith(`${a}-`));
export const BANQUE = (() => { try { const d = path.join(ROOT, 'studio', 'public', 'decors', 'da'); const l = readdirSync(d).filter((f) => f.endsWith('.jpg')).map((f) => f.replace(/\.jpg$/, '')); return [...new Set([...BANQUE_DE_BASE.filter((x) => l.includes(x)), ...l])].filter(sansAlcool); } catch { return BANQUE_DE_BASE.filter(sansAlcool); } })();
// 03/12/2026 (directeur, capture de la grille : « t'étais pas censé faire un beau flux ? ») : la même photo des deux garçons
// au cocktail revenait à 7 cases (« terrasse » puis « terrasse-2 », variante générée de la même scène). Une variante compte
// maintenant comme sa photo d'origine (famille), et la fenêtre couvre 4 rangées (ce qu'on voit d'un coup sur un téléphone).
// 08/12/2026 (refonte, directeur : « re analyse tout ») : depuis l'étiquette « IA info » (24/11), les posts dont la couverture
// est une photo générée tournent à 158-290 comptes touchés, contre 555 à 1 205 pour les posts en vraies images la même période.
// Test : les carrousels de soirées prennent de VRAIES photos (CC0, studio/public/decors/vraies, crédits dans CREDITS.json),
// sans étiquette IA, en mise « cadre » ou « bandeau » (photo paysage, nette). Bilan à la revue du 22/12/2026.
// 17/12/2026 (directeur : grille « trop sombre et triste ») : photos trop sombres (luminosité moyenne < 45 sur 255, mesurée le
// 17/12/2026) retirées des couvertures.
export const TROP_SOMBRES = ['fetes-2', 'fetes-3', 'fetes-4', 'fetes-5', 'fetes-6', 'fetes-8', 'foule-9', 'foule-11', 'techno-4', 'techno-7', 'techno-9'];
// Photos claires (luminosité moyenne ≥ 80 sur 255, mesurée le 17/12/2026) : seules gardées pour la mise « bandeau », dont la
// moitié haute est la photo (une photo sombre coupait la case en deux).
export const LUMINEUSES = ['fetes-11', 'fetes-13', 'foule-1', 'foule-3', 'foule-12', 'foule-14', 'foule-21', 'foule-22', 'plage-2', 'plage-3', 'plage-4', 'plage-5', 'plage-6', 'plage-7', 'plage-8', 'plage-9', 'potes-2', 'potes-3', 'techno-3', 'techno-6', 'techno-11', 'techno-12'];
export const BANQUE_VRAIES = (() => { try { return readdirSync(path.join(ROOT, 'studio', 'public', 'decors', 'vraies')).filter((f) => f.endsWith('.jpg')).map((f) => f.replace(/\.jpg$/, '')).filter((f) => !TROP_SOMBRES.includes(f)); } catch { return []; } })();
// 17/12/2026 : les carrousels de soirées tournent entre crème (« cadre »), corail (« bandeau ») et la vraie affiche en héros
// (« affiche ») : plus aucune couverture de soirées sur fond noir.
export const MISES_VRAIES = ['cadre', 'bandeau', 'affiche', 'affiche-haut'];
// 17/12/2026 (directeur : « corrige aussi les défauts qui restent ») : les cases sombres de la grille (débat, bon plan, reels,
// veille) gardaient des photos générées par IA, plus ternes et moins vues (158-290 comptes contre 555-1 205 en vraies photos).
// Toutes les couvertures prennent maintenant une vraie photo ; les thèmes de la banque IA sont traduits en familles de vraies photos.
const VERS_VRAIES = { danse: 'foule', foule: 'foule', selfie: 'potes', file: 'foule', baskets: 'foule', dj: 'techno', lasers: 'techno', rire: 'potes', rooftop: 'potes', taxi: 'potes', terrasse: 'potes', plage: 'plage', fetes: 'fetes', techno: 'techno', potes: 'potes' };
export function versVraies(preferees) { return [...new Set(preferees.map((p) => VERS_VRAIES[famille(p)] || 'foule'))]; }
export const FENETRE = 12;
export const famille = (p) => String(p).replace(/-\d+$/, '');
// Photos des dernières couvertures de la grille, la plus récente d'abord (historique.json : champ `photo`).
export function photosRecentes(historique, n = FENETRE) {
  return historique.filter((h) => h.photo && !h.hors_grille).slice(-n).reverse().map((h) => h.photo);
}
// `preferees` : photos qui collent au sujet, dans l'ordre ; le reste de la banque sert de réserve.
export function choisirPhoto(preferees, recentes, banque = BANQUE) {
  // Chaque thème préféré compte avec toutes ses variantes (« danse », « danse-2 »…), la moins vue en premier.
  const variantes = (p) => banque.filter((b) => b === p || b.startsWith(`${p}-`)).sort((a, b) => (recentes.indexOf(a) < 0 ? -1 : recentes.indexOf(a)) - (recentes.indexOf(b) < 0 ? -1 : recentes.indexOf(b)));
  const ordre = [...new Set([...preferees.flatMap((p) => { const v = variantes(p); return v.length ? v : [p]; }), ...banque])].filter(sansAlcool);
  const familles = new Set(recentes.map(famille));
  const libre = ordre.find((x) => !familles.has(famille(x))) || ordre.find((x) => !recentes.includes(x));
  if (libre) return libre;
  return [...ordre].sort((a, b) => recentes.indexOf(b) - recentes.indexOf(a))[0];
}

// Mises en page des couvertures (19/11/2026, directeur : grille « triste et monotone », toujours image + texte en bas).
// Cinq compositions de la même DA (studio/src/da/Posts.tsx) qui tournent : on prend celle qui n'a pas servi depuis le plus
// longtemps, jamais une des MISE_FENETRE dernières. Les anciennes couvertures (sans champ `mise`) comptent comme « bas ».
// 17/12/2026 (directeur : « continue à critiquer ») : « affiche » (vraie affiche en héros, couleurs de l'affiche) entre dans la
// rotation de tous les formats et passe en premier ; sans affiche, la couverture retombe sur « bas » (studio/src/da/Posts.tsx).
export const MISES = ['affiche', 'affiche-haut', 'cadre', 'bandeau', 'bas', 'haut', 'centre'];
export const MISE_FENETRE = 3;
// 19/12/2026 : les posts prêts et les réels (sans photo ni mise du studio) étaient sautés : la rotation croyait que la case du
// dessous était celle d'avant, et « Ton 31 décembre » (bandeau) s'est retrouvé au-dessus d'un autre bandeau. Toute case de la grille
// compte désormais pour sa position ; une couverture faite à part vaut « externe » (n'empêche aucune mise).
export function misesRecentes(historique, n = 12) {
  return historique.filter((h) => (h.photo || h.mise || h.media) && !h.hors_grille && !h.supprime).slice(-n).reverse().map((h) => h.mise || (h.photo ? 'bas' : 'externe'));
}
// `eviter` : mise de la dernière publication du même créneau (03/12/2026 : « À réserver avant le sold out » sorti deux mardis de
// suite avec la même photo ET la même mise en page : deux cases identiques dans la grille).
// 17/12/2026 (critique de la nouvelle DA) : la rotation « la moins récente » donnait un cycle de 3 ou 6 sur une grille de
// 3 colonnes, donc des colonnes entières de la même mise (crème toujours au milieu, une rangée entière sombre). Désormais :
// jamais la même mise que la case de gauche ni celle du dessus (et, s'il y a assez de mises, aucune des 3 dernières),
// jamais deux tons pareils côte à côte (clair, corail, couleur, sombre), puis la moins servie des 6 dernières cases.
// 31/12/2026 (after movie du Nouvel An, réel prêt publié le 01/01) : un réel prêt peut fournir une couverture par mise
// (couverture-<mise>.jpg) au lieu d'une seule couverture.jpg ; la mise est choisie le jour même avec la rotation de la grille
// (la case de la veille n'est pas connue quand le réel est préparé). Renvoie { mise, fichier } ou null s'il n'y a aucune variante.
export function couverturePret(fichiers = [], recentes = []) {
  const parMise = Object.fromEntries(fichiers.map((f) => [String(f).match(/^couverture-([a-z-]+)\.jpe?g$/i)?.[1], f]).filter(([m]) => m && MISES.includes(m) && !m.startsWith('affiche')));
  const mises = MISES.filter((m) => parMise[m]);
  if (!mises.length) return null;
  const mise = choisirMise(recentes, mises);
  return { mise, fichier: parMise[mise] };
}
export const TON_MISE = { affiche: 'couleur', 'affiche-haut': 'couleur', cadre: 'clair', bandeau: 'corail', bas: 'sombre', haut: 'sombre', centre: 'sombre' };
export function choisirMise(recentes, mises = MISES, eviter = null) {
  const age = (m) => { const i = recentes.indexOf(m); return i < 0 ? Infinity : i; };
  const voisins = mises.length > 4 ? recentes.slice(0, MISE_FENETRE) : [recentes[0], recentes[2]];
  let l = mises.filter((m) => m !== eviter && !voisins.includes(m));
  const ton = TON_MISE[recentes[0]];
  const autreTon = l.filter((m) => TON_MISE[m] !== ton);
  if (autreTon.length) l = autreTon;
  // 17/12/2026 : pas non plus la mise de la case deux rangées au-dessus (le crème revenait en colonne une rangée sur deux).
  const loin = l.filter((m) => m !== recentes[5]);
  if (loin.length) l = loin;
  if (!l.length) l = mises.filter((m) => m !== eviter && m !== recentes[0]);
  if (!l.length) l = mises;
  const n = (m) => recentes.slice(0, 6).filter((x) => x === m).length;
  return [...l].sort((a, b) => n(a) - n(b) || age(b) - age(a) || mises.indexOf(a) - mises.indexOf(b))[0];
}
