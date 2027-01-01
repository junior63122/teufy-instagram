// Titres de couverture sans répétition dans la grille (17/12/2026, directeur : « corrige aussi les défauts qui restent »).
// Relevé de la grille : « La techno en décembre » trois fois en six cases, « Les soirées du Nouvel An sur la Côte » deux fois
// en deux rangées. Une couverture ne reprend jamais le titre d'une des FENETRE_TITRES dernières cases (3 rangées) ; un titre
// qui en contient un autre compte comme le même (« Les soirées du Nouvel An » et « … sur la Côte »).
export const FENETRE_TITRES = 9;
export const normTitre = (t) => String(t || '').replace(/[[\]]/g, '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9€ ]/g, ' ').replace(/\s+/g, ' ').trim();
export function titresRecents(historique, n = FENETRE_TITRES) {
  return historique.filter((h) => !h.hors_grille && h.titre && (h.photo || h.mise || h.media)).slice(-n).map((h) => normTitre(h.titre)).filter(Boolean);
}
export function dejaVu(titre, recents) {
  const t = normTitre(titre);
  return !!t && recents.some((r) => r === t || r.startsWith(t) || t.startsWith(r));
}
// Premier candidat absent des dernières cases ; si tous y sont, le premier (le format part quand même).
export function titreFrais(candidats, historique, n = FENETRE_TITRES) {
  const l = [...new Set(candidats.filter(Boolean))];
  const recents = titresRecents(historique, n);
  return l.find((t) => !dejaVu(t, recents)) || l[0];
}

// 17/12/2026 (critique de la DA : « BAL DES FOUS DE NOËL - FRIGO 16 » en capitales sur les diapos, noms à rallonge) : le nom
// d'une soirée sur les diapos est celui des cartes du site (casse lisible, lieu retiré de la fin, nom à barre raccourci),
// coupé à la dernière séparation avant 42 caractères ; première lettre en capitale.
export function nomDiapo(e, nomVignette) {
  let n = String(nomVignette({ nom: e.name || '', lieu: e.venue || '' }) || e.name || '').trim();
  if (n.length > 42) { const k = Math.max(n.lastIndexOf(' · ', 42), n.lastIndexOf(', ', 42) /* 26/12 : nomCourtCarte sépare par une virgule */, n.lastIndexOf(' - ', 42), n.lastIndexOf(' : ', 42)); if (k >= 10) n = n.slice(0, k).trim(); }
  return n.charAt(0).toUpperCase() + n.slice(1);
}

// 21/12/2026 (comité du 20/12) : « 8 soirées à ne pas rater » est parti au comité avec 7 soirées, le studio ayant écarté une
// diapo après le calcul du titre. Titre recompté sur les soirées gardées : seul un nombre qui compte des soirées, des sorties ou
// des dates (« 8 soirées », « 8 dates techno ») est remplacé ; un prix (« 10 € max ») ou une date (« 31 décembre ») ne bouge pas.
export function titreApresRetrait(titre, avant, apres) {
  if (!titre || avant === apres) return titre;
  return String(titre).replace(new RegExp(`(^|[^\\d,.])${avant}(\\s+(?:\\[)?(?:soirées|sorties|dates))`, 'u'), (m, a, b) => `${a}${apres}${b}`);
}

// Titres des listes selon la période réelle des soirées (sortis de src/run.mjs le 01/01/2027 pour être testés).
// 01/01/2027 (revue de croissance) : « Où sortir ce week-end » est notre liste la plus faible (25/11 : 208 comptes, 25/12 : 238,
// aucun partage) : remplacé dans les titres du week-end par « 8 sorties qu'on valide » (29/12 : 9 partages, 4 commentaires, la
// meilleure interaction de nos listes du mois). La rotation hebdomadaire de run.mjs reste (T.slice(sem % T.length)).
export function titresListe(edition, P = {}, nb = 0) {
  const T = edition === 'tekno' ? ['Édition [Tekno]', 'Spécial [underground]', 'Ça tape [fort]']
    : P.cle === 'semaine' ? ['Où sortir [cette semaine]', 'Ta semaine est [réglée]', `${nb} soirées à ne pas [rater]`]
    : P.cle === 'weekend' ? [`${nb} sorties qu'on [valide]`, 'Ton week-end est [réglé]', `${nb} soirées à ne pas [rater]`]
    : P.cle === 'mois' ? [`Où sortir en [${P.mois}]`, `${nb} dates à ne pas rater en [${P.mois}]`]
    : [`${nb} soirées à ne pas [rater]`, `${nb} sorties qu'on [valide]`];
  if (edition === 'techno') T.splice(0, T.length, ...(P.cle === 'mois' ? [`La techno en [${P.mois}]`, `Les dates techno de [${P.mois}]`, `${nb} soirées techno en [${P.mois}]`] : [`${nb} dates techno à ne pas [rater]`, `Les dates techno à [bloquer]`, `Ça tape [fort] ${P.label}`]));
  return T;
}
