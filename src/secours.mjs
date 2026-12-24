// Formats de secours (sans IA) quand le format prévu ne se prépare pas.
// 30/11/2026 : le post libre ET le reel tendance ont échoué le même soir et sont tous deux retombés sur le premier secours
// (« 5 soirées à ne pas rater » à 20 h 21, « 4 soirées à ne pas rater » à 21 h 20). Un genre déjà publié aujourd'hui est
// maintenant sauté : le second secours prend le format suivant (bon plan, guide…).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

// 01/12/2026 (revue de croissance) : ordre selon les comptes touchés mesurés.
// 08/12/2026 (refonte demandée par le directeur) : seuls les formats qui marchent servent de secours : petits prix (1 652),
// techno du mois (992, 20 partages), guide « où manger après la boîte » (650 à 1 143). « À réserver » (161 à 261) est retiré ; le carrousel
// « commercial » (158 à 314) ne sont plus que le tout dernier recours, sans IA (« les publications passent toujours ») ; en
// décembre ce carrousel devient « Les soirées du Nouvel An ».
export const SECOURS = [{ type: 'bonplan', variante: 'petits-prix' }, { type: 'incontournables', variante: 'techno' }, { type: 'guide' }, { type: 'incontournables', variante: 'commercial' }];

/** Genres (type) déjà préparés pour publication aujourd'hui par un autre créneau (media/<id>/publication.json). */
export function genresDuJour(dossierMedia, jour, saufId) {
  const g = new Set();
  if (!existsSync(dossierMedia)) return g;
  for (const d of readdirSync(dossierMedia)) {
    if (d === saufId || /--choix\d+$/.test(d)) continue; // candidats du comité (11/12/2026) : pas encore choisis
    try { const p = JSON.parse(readFileSync(path.join(dossierMedia, d, 'publication.json'), 'utf8')); if (p.date === jour && p.type) g.add(p.type); } catch { /* pas de publication dans ce dossier */ }
  }
  return g;
}

/** Ordre des secours à essayer pour un créneau qui a échoué. */
export function secoursPossibles(slot, deja = new Set()) {
  return SECOURS.filter((sl) => !(sl.type === slot.type && sl.variante === slot.variante))
    // 24/12/2026 (aucun post le soir de Noël : la liste techno n'avait que 2 affiches officielles, les petits prix 0, le guide est verrouillé)
    // : une autre liste (techno <-> commercial) prend d'autres soirées et d'autres affiches ; seule la même liste est écartée (filtre au-dessus).
    .filter((sl) => !(sl.type === 'incontournables' && slot.type === 'incontournables' && (sl.variante === 'techno') === ['techno', 'tekno'].includes(slot.variante)))
    .filter((sl) => !deja.has(sl.type)); // jamais deux fois le même genre le même jour
}
/** Nom lisible d'un format de secours pour le journal (contrôle du 09/12/2026 : « secours guide undefined » quand le format n'a pas
 *  de variante, comme le guide d'adresses). */
export const libelleSecours = (sl = {}) => [sl?.type, sl?.variante].filter((x) => typeof x === 'string' && x.trim()).join(' ') || 'format de secours';
