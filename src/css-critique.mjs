// CSS critique du 1er écran (panel tour 26 : « 216 Ko de CSS recopiés dans chaque page, jamais mis en cache »).
// La feuille complète (site/style.min.css?v=) est chargée sans bloquer l'affichage ; la page porte seulement les règles qui
// servent au 1er écran des modèles de page. Ces règles sont repérées dans un vrai navigateur par outils/css-critique.cjs et
// enregistrées par leur CLÉ (contexte @media / @container + sélecteur), pas par leur texte : à la construction, on reprend
// le texte ACTUEL de chaque règle dans la feuille. Une règle modifiée dans site/style.css garde donc sa nouvelle valeur ;
// seule une règle au sélecteur nouveau doit être ajoutée (relancer l'outil).

/** Découpe une feuille minifiée (sans commentaires) en nœuds, dans l'ordre : règles et blocs @ opaques, avec leur contexte. */
export function decouperCss(css) {
  const noeuds = [];
  const lire = (debut, fin, ctx) => {
    let i = debut;
    while (i < fin) {
      while (i < fin && /\s/.test(css[i])) i++;
      if (i >= fin) break;
      // Prélude jusqu'à « { » (hors chaînes).
      let j = i, q = '';
      while (j < fin) { const c = css[j]; if (q) { if (c === '\\') j++; else if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '{') break; j++; }
      if (j >= fin) break;
      const prelude = css.slice(i, j).trim();
      // Fin du bloc correspondant.
      let k = j + 1, n = 1; q = '';
      while (k < fin && n) { const c = css[k]; if (q) { if (c === '\\') k++; else if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '{') n++; else if (c === '}') n--; k++; }
      if (/^@(media|container|supports|layer)\b/.test(prelude)) lire(j + 1, k - 1, [...ctx, prelude]);
      else if (prelude.startsWith('@')) noeuds.push({ type: 'at', prelude, texte: css.slice(i, k), ctx });
      else noeuds.push({ type: 'regle', sel: prelude, texte: css.slice(i, k), ctx });
      i = k;
    }
  };
  lire(0, css.length, []);
  return noeuds;
}

export const cleRegle = (n) => `${n.ctx.join(' >> ')} || ${n.sel}`;

/** Sélecteur simplifié pour querySelector : sans pseudo-éléments ni états d'interaction (une règle de survol reste gardée). */
export function selecteurTestable(sel) {
  return sel.replace(/::?(?:before|after|placeholder|marker|selection|backdrop|first-letter|first-line|file-selector-button|-webkit-[\w-]+|-moz-[\w-]+|view-transition[\w-]*(?:\([^)]*\))?)/g, '')
    .replace(/:(?:hover|focus-visible|focus-within|focus|active|visited|target|autofill|-webkit-autofill|user-invalid|invalid|placeholder-shown)\b/g, '')
    .replace(/:(?:is|where|not)\(\s*\)/g, '').trim() || '*';
}

/**
 * Feuille critique : les règles dont la clé est connue, dans l'ordre de la feuille complète (même cascade), avec leur
 * @media / @container. Toujours gardés : @font-face, @view-transition (petits) et les @keyframes nommés par une règle gardée.
 */
// Panel tour 27 (CLS 0,11 pour les navigateurs non français) : la place du bandeau « Cette page existe en… » (html.pl .pl-place,
// classe posée dans l'en-tête) n'est visible que dans une autre langue que le français ; l'outil, lancé en fr-FR, ne la voit
// jamais. Ces règles sont donc TOUJOURS gardées dans chaque modèle (le bandeau prend sa place réservée dès le 1er affichage).
export const TOUJOURS_CRITIQUE = /(?:^|[\s,>+~(])(?:html\.pl\b|\.pl-place\b|\.propose-langue\b)/;

// Panel tour 28 (curieux : accueil 458 Ko, feuille critique 53 Ko dans chaque page) : une règle qui ne sert qu'au survol, à l'appui
// ou au focus clavier (:hover, :active, :focus-visible, .appui sur CHAQUE sélecteur de la liste) ne change rien au 1er affichage :
// elle reste dans la feuille complète (chargée tout de suite), plus dans la page.
export const seulementInteraction = (sel) => splitSelecteurs(sel).every((x) => /:(?:hover|active|focus-visible)\b|\.appui\b/.test(x));
const splitSelecteurs = (sel) => { const out = []; let d = 0, cur = ''; for (const c of String(sel)) { if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
export function cssCritique(css, cles) {
  const noeuds = decouperCss(css), gardes = new Set(cles || []);
  for (const n of noeuds) if (n.type === 'regle' && TOUJOURS_CRITIQUE.test(n.sel)) gardes.add(cleRegle(n));
  for (const n of noeuds) if (n.type === 'regle' && seulementInteraction(n.sel) && !TOUJOURS_CRITIQUE.test(n.sel)) gardes.delete(cleRegle(n));
  const regles = noeuds.filter((n) => n.type === 'regle' && gardes.has(cleRegle(n)));
  const anims = new Set(regles.flatMap((n) => [...n.texte.matchAll(/animation(?:-name)?:([^;}]+)/g)].flatMap((m) => m[1].split(/[\s,]+/))));
  const garder = (n) => (n.type === 'regle' ? gardes.has(cleRegle(n))
    : /^@(font-face|view-transition)\b/.test(n.prelude) || (/^@keyframes\s/.test(n.prelude) && anims.has(n.prelude.split(/\s+/)[1])));
  let sortie = '', ouverts = [];
  for (const n of noeuds) {
    if (!garder(n)) continue;
    let commun = 0; while (commun < ouverts.length && commun < n.ctx.length && ouverts[commun] === n.ctx[commun]) commun++;
    sortie += '}'.repeat(ouverts.length - commun);
    for (const p of n.ctx.slice(commun)) sortie += `${p}{`;
    ouverts = n.ctx.slice();
    sortie += n.texte;
  }
  return sortie + '}'.repeat(ouverts.length);
}

/** Modèle de page pour la feuille critique (même règle pour l'outil et la construction), d'après le chemin sans langue. */
export function groupeCritique(chemin = '') {
  const c = String(chemin).replace(/^(?:en|ar|it|es|zh)\//, '');
  if (!c) return 'accueil';
  if (/^soiree\//.test(c)) return 'fiche';
  if (/^(?:clubs-bars|restaurants|manger-tard)\//.test(c)) return 'lieux';
  if (/^(?:ce-soir|ce-week-end|nouvel-an)\//.test(c)) return 'ce-soir'; // 28/12/2026 : /nouvel-an/ a la rangée d'affiches de /ce-week-end/ (même modèle de page)
  if (/^(?:soirees-[\w-]+|agenda|after|noel|nouvel-an|halloween|saint-valentin|fete-de-la-musique|france|occitanie|dates|bde)\//.test(c)) return 'agenda';
  return 'autres';
}
