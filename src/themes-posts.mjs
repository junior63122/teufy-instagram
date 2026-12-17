// Thèmes et titres des carrousels de soirées (analyse des publications du 24/11/2026, ANALYSE-ENGAGEMENT.md).
// Titres du carrousel « commercial » (analyse du 24/11/2026) : une promesse concrète au lieu de « nos coups de cœur ».
// La fenêtre est la semaine en cours : jamais « week-end » dans le titre (règle de cohérence titre / contenu).
export const TITRES_COMMERCIAL = ['Ta semaine de soirées est réglée', 'Où sortir cette semaine sur la Côte', 'Les soirées de la semaine, de Nice à Monaco'];
// Nuit du Nouvel An (31 décembre 17 h → 1er janvier 6 h, Paris) tant qu'on est entre le 1er et le 30 décembre et qu'aucun
// carrousel « Nouvel An » n'est parti ces 6 derniers jours ; sinon null.
// 17/12/2026 (décision du comité simulé, question « nouvel-an-calendrier-posts », 17 voix sur 18) : `listes` = dates (AAAA-MM-JJ,
// Paris) des listes du Nouvel An ; quand elle est donnée, la liste ne part QUE ces jours-là (plus la règle des 6 jours), une
// seule fois par jour. 2026 : samedi 19/12 (les soirées fortes du 09/12 redeviennent possibles, règle des 10 jours) et
// mercredi 30/12 (rappel final, plus de 10 jours après le 19/12).
export function fenetreNouvelAn(now, historique = [], listes = null) {
  const [j, m, a] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric' }).format(now).split('/').map(Number);
  if (m !== 12 || j > 30) return null;
  const jour = `${a}-12-${String(j).padStart(2, '0')}`;
  if (Array.isArray(listes) && listes.some((d) => String(d).startsWith(`${a}-12-`))) {
    if (!listes.includes(jour)) return null;
    if (historique.some((h) => h.publication?.theme === 'nouvel-an' && String(h.date || h.le || '').slice(0, 10) === jour)) return null;
    return { from: new Date(`${a}-12-31T17:00:00+01:00`), to: new Date(`${a + 1}-01-01T06:00:00+01:00`) };
  }
  if (historique.some((h) => h.publication?.theme === 'nouvel-an' && now - Date.parse(h.le || h.date) < 6 * 864e5)) return null;
  return { from: new Date(`${a}-12-31T17:00:00+01:00`), to: new Date(`${a + 1}-01-01T06:00:00+01:00`) };
}
