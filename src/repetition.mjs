// Directeur, 10/12/2026 : « en 3 jours tu as mis 3 fois les mêmes soirées » (Wado X L'Antre 2, Xmas Party by Nightcore,
// Je Dis Techno : carrousels des 02, 04 et 07/12). Une soirée montrée dans un post du flux ne repasse dans aucun autre post
// avant JOURS jours, sans exception ni repli : s'il n'en reste pas assez, le post passe à son format de secours.
export const JOURS = 10;
const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const cles = (e) => {
  const jour = String(e.start || e.debut || '').slice(0, 10);
  return [e.url, `${norm(e.name || e.nom)}|${jour}`].filter((k) => k && !/^\|/.test(k));
};
const cleHist = (k) => { const i = String(k).lastIndexOf('|'); return i > 0 && !/^https?:/.test(k) ? `${norm(k.slice(0, i))}|${k.slice(i + 1)}` : k; };

export function soireesMontrees(hist = [], now = new Date(), jours = JOURS) {
  return new Set(hist.filter((h) => h.le && (now - new Date(h.le)) / 864e5 < jours).flatMap((h) => (h.soirees || []).map(cleHist)));
}
export function dejaMontree(e, hist = [], now = new Date(), jours = JOURS) {
  const vues = soireesMontrees(hist, now, jours);
  return cles(e).some((k) => vues.has(k));
}

// Lieu non confirmé par la source (recherche web : « Nice (lieu à confirmer) ») : jamais dans un post Instagram (le site garde la soirée).
// 16/12/2026 : le comité a refusé quatre posts de suite, dont un pour « Nice (lieu à confirmer) ».
export const lieuAConfirmer = (e = {}) => /(?:^|[\s(])(?:[àa]|lieu (?:exact )?)\s*(?:confirmer|d[ée]finir|pr[ée]ciser)(?![a-z])|\bTBA\b|\bsecret location\b/i.test(`${e.venue || ''} ${e.lieu || ''}`);
