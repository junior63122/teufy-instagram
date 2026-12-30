// Panel tour 26 (organisateurs, curieux, concurrents) : fiches de lieu en double ou en triple, indexées dans les 6 langues
// (Jimmy’z / Jimmy’z Monte-Carlo aux horaires contradictoires, Boka Club / Boka Club del Magot / Club Le Magot (BOKA Club),
// Poupoune / Poupoune Bandol, No Stress / No Stresss). Les sources (liste de l'IA, carte OpenStreetMap, fiches de l'équipe)
// écrivent le même lieu sous plusieurs noms. Règle sans IA, appliquée à chaque construction : même ville + même nom une fois
// retirés les mots de ville et les mots génériques (club, bar, le, del…), ou un nom contenu dans l'autre ; jamais deux lieux dont
// les coordonnées connues sont à plus de 400 m. La fiche la plus complète est gardée (ses horaires restent les siens : on ne
// mélange jamais deux horaires), les champs qui lui manquent viennent des autres, et l'adresse des autres pages devient un alias
// (page de redirection sans index, hors plan du site et hors recherche).
const sansAccent = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const GENERIQUES = new Set(['le', 'la', 'les', 'l', 'de', 'del', 'du', 'des', 'd', 'the', 'club', 'bar', 'pub', 'discotheque', 'disco', 'boite', 'nuit', 'nightclub', 'lounge', 'et', 'and', 'hotel']);
// Monaco et Monte-Carlo : une seule ville pour les lieux.
// Contrôle terrain du 30/12/2026 (Le Pam Pam : une fiche « Antibes », une « Juan-les-Pins », même adresse) : Juan-les-Pins est un quartier
// d'Antibes, une seule ville pour comparer.
const villeCle = (v) => { const k = sansAccent(v).replace(/[^a-z]+/g, ' ').trim(); return /^(monaco|monte carlo)$/.test(k) ? 'monaco' : /^(juan les pins|antibes juan les pins)$/.test(k) ? 'antibes' : k; };
const motsVille = (v) => new Set([...sansAccent(v).split(/[^a-z0-9]+/), ...(villeCle(v) === 'monaco' ? ['monaco', 'monte', 'carlo'] : []), ...(villeCle(v) === 'antibes' ? ['antibes', 'juan', 'pins'] : [])].filter(Boolean));
/** Mots qui distinguent un lieu : sans accents, apostrophes collées (« jimmy’z » → « jimmyz »), lettres répétées réduites (« stresss » = « stress »). */
export function motsDuLieu(nom, ville = '') {
  const v = motsVille(ville);
  // Contrôle terrain du 30/12/2026 (« Le Roof Top du Méditerranée » / « Le Rooftop (Hôtel Méditerranée) », Menton) : « roof top » = « rooftop »,
  // et « hôtel » ne distingue pas un bar d'hôtel.
  return [...new Set(sansAccent(nom).replace(/['’`´]/g, '').replace(/\broof[\s-]+top\b/g, 'rooftop').split(/[^a-z0-9]+/).filter(Boolean)
    .filter((m) => !GENERIQUES.has(m) && !v.has(m)).map((m) => m.replace(/(.)\1+/g, '$1')))];
}
const distanceM = (a, b) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
};
const coord = (l) => (Number.isFinite(+l?.lat) && Number.isFinite(+l?.lng) && l.lat !== '' && l.lat != null ? [+l.lat, +l.lng] : null);
/** Deux fiches décrivent-elles le même lieu ? */
export function memeLieu(a, b) {
  if (!a?.nom || !b?.nom || villeCle(a.ville) !== villeCle(b.ville) || !villeCle(a.ville)) return false;
  const ca = coord(a), cb = coord(b);
  if (ca && cb && distanceM(ca, cb) > 400) return false;
  const A = motsDuLieu(a.nom, a.ville), B = motsDuLieu(b.nom, b.ville);
  if (!A.length || !B.length) return false;
  const [p, g] = A.length <= B.length ? [A, B] : [B, A];
  // Le nom le plus court doit être entièrement contenu dans l'autre, avec au moins un mot qui distingue vraiment (4 lettres et plus).
  // Même nom exact (« Le Pam Pam », mots courts) : même lieu.
  { const n = (x) => sansAccent(x.nom).replace(/[^a-z0-9]+/g, ''); if (n(a) === n(b) && n(a).length >= 6) return true; }
  return p.every((m) => g.includes(m)) && p.some((m) => m.length >= 4);
}
/** Fiche la plus complète : vérifiée par l'équipe, partenaire, horaires sourcés, photo, coordonnées, site, Instagram, soirées. */
export const richesseLieu = (l) => (l.typeEquipe ? 3 : 0) + (l.partenaire ? 5 : 0) + (l.details?.horaires ? 2 : 0) + (l.details && !l.details.vide ? 1 : 0)
  + (l.photo ? 1 : 0) + (coord(l) ? 1 : 0) + (l.site ? 1 : 0) + (l.instagram ? 1 : 0) + (l.adresse ? 1 : 0) + (l.saison ? 1 : 0) + ((l.soirees || []).length ? 1 : 0);
const CHAMPS = ['insta', 'adresse', 'site', 'instagram', 'photo', 'description', 'lat', 'lng', 'typeOsm', 'source_carte'];
/**
 * Fusionne les fiches d'un même lieu. Rend { lieux, alias } : `lieux` sans doublon (la fiche gardée porte `alias`, les adresses
 * des fiches fusionnées), `alias` : Map ancienne adresse (slug) → adresse gardée. Les objets gardés sont modifiés sur place.
 */
export function fusionnerLieux(liste = []) {
  const groupes = [];
  for (const l of liste) {
    const g = groupes.find((x) => x.some((y) => memeLieu(y, l)));
    if (g) g.push(l); else groupes.push([l]);
  }
  const alias = new Map(), lieux = [];
  for (const g of groupes) {
    if (g.length === 1) { lieux.push(g[0]); continue; }
    const [k, ...autres] = [...g].sort((a, b) => richesseLieu(b) - richesseLieu(a) || String(a.nom).length - String(b.nom).length);
    // « No Stresss » (lettre en trop) gardée pour sa richesse : son nom et son adresse deviennent ceux de l'orthographe juste.
    const cle = (n) => sansAccent(n).replace(/[^a-z0-9]+/g, '').replace(/(.)\1+/g, '$1');
    const juste = autres.find((o) => o.nom && o.slug && cle(o.nom) === cle(k.nom) && String(o.nom).length < String(k.nom).length);
    if (juste && k.slug) [juste.nom, juste.slug, k.nom, k.slug] = [k.nom, k.slug, juste.nom, juste.slug];
    for (const o of autres) {
      for (const c of CHAMPS) if ((k[c] === undefined || k[c] === '' || k[c] === null) && o[c] !== undefined && o[c] !== '' && o[c] !== null) k[c] = o[c];
      if (!k.details && o.details) k.details = o.details; // jamais deux horaires mélangés : seulement si la fiche gardée n'en a aucun
      if (o.partenaire) { k.partenaire = true; if (o.formule && !k.formule) k.formule = o.formule; }
      k.soirees = [...new Set([...(k.soirees || []), ...(o.soirees || [])])];
      k.fusion = [...(k.fusion || []), { nom: o.nom, ville: o.ville, slug: o.slug || '' }, ...(o.fusion || [])];
      if (o.slug && o.slug !== k.slug) alias.set(o.slug, k.slug);
      for (const s of o.alias || []) if (s !== k.slug) alias.set(s, k.slug);
    }
    k.noms = [...new Set([k.nom, ...(k.noms || []), ...autres.flatMap((o) => [o.nom, ...(o.noms || [])])].filter(Boolean))]; // la soirée « Boka Club » retrouve sa fiche fusionnée
    k.alias = [...new Set([...(k.alias || []), ...[...alias].filter(([, v]) => v === k.slug).map(([a]) => a)])];
    lieux.push(k);
  }
  return { lieux, alias };
}
