// Meta descriptions (Bing Webmaster Tools, 24/12/2026 : « Meta descriptions on many pages are too short ») : une description de
// moins de 110 caractères est complétée par des informations réelles de la page (nombre de soirées, adresse, organisateur, line-up,
// prochaine date…), données par la page dans l'ordre, puis par une phrase vraie sur Teufy ; jamais au-delà de 160 caractères.
// Les idéogrammes (chinois) comptent double : 50 caractères chinois disent autant que 100 lettres latines.
const LARGE = /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/u;
export const longueurDesc = (s) => [...String(s || '')].reduce((n, c) => n + (LARGE.test(c) ? 2 : 1), 0);
export const DESC_MIN = 110;
export const DESC_MAX = 160;

// Phrases vraies sur le site, dans l'ordre d'essai : la régionale (guide de la Côte d'Azur et du Var), puis la courte.
export const SIGNATURES = {
  fr: ["Teufy, le guide des soirées de la Côte d'Azur et du Var, mis à jour chaque jour.", 'Mis à jour chaque jour par Teufy.'],
  en: ['Teufy, the party guide to the French Riviera and the Var, updated every day.', 'Updated every day by Teufy.'],
  it: ['Teufy, la guida delle serate in Costa Azzurra e nel Var, aggiornata ogni giorno.', 'Aggiornato ogni giorno da Teufy.'],
  es: ['Teufy, la guía de fiestas de la Costa Azul y el Var, actualizada cada día.', 'Actualizado cada día por Teufy.'],
  zh: ['Teufy：蔚蓝海岸和瓦尔省派对指南，每天更新。', 'Teufy 每天更新。'],
  ar: ['Teufy، دليل السهرات في الكوت دازور والفار، يُحدَّث كل يوم.', 'يحدّثه Teufy كل يوم.'],
};

// Petites phrases de complément, par langue (le contenu vient toujours de la fiche : nom de l'organisateur, artistes, adresse…).
export const PHRASES = {
  orga: { fr: (x) => `Organisée par ${x}.`, en: (x) => `Organised by ${x}.`, it: (x) => `Organizzata da ${x}.`, es: (x) => `Organizada por ${x}.`, zh: (x) => `主办方：${x}。`, ar: (x) => `من تنظيم ${x}.` },
  avec: { fr: (x) => `Avec ${x}.`, en: (x) => `With ${x}.`, it: (x) => `Con ${x}.`, es: (x) => `Con ${x}.`, zh: (x) => `演出：${x}。`, ar: (x) => `بمشاركة ${x}.` },
  adresse: { fr: (x) => `Adresse : ${x}.`, en: (x) => `Address: ${x}.`, it: (x) => `Indirizzo: ${x}.`, es: (x) => `Dirección: ${x}.`, zh: (x) => `地址：${x}。`, ar: (x) => `العنوان: ${x}.` },
  prochaine: { fr: (x) => `Prochaine date : ${x}.`, en: (x) => `Next date: ${x}.`, it: (x) => `Prossima data: ${x}.`, es: (x) => `Próxima fecha: ${x}.`, zh: (x) => `下一场：${x}。`, ar: (x) => `الموعد القادم: ${x}.` },
};
export const phrase = (cle, lang, x) => (x ? (PHRASES[cle][lang] || PHRASES[cle].fr)(x) : '');

// Jour de la semaine en milieu de phrase : minuscule en français, italien et espagnol (« Prochaine date : jeudi 31 décembre »).
export const minuscule = (x, lang) => (['fr', 'it', 'es'].includes(lang) ? String(x || '').charAt(0).toLowerCase() + String(x || '').slice(1) : String(x || ''));
// « mis à jour chaque jour » déjà écrit dans la description, dans l'une des langues du site.
const DEJA_DIT = /mis(?:e)? à jour chaque jour|updated (?:every day|daily)|aggiornat[oa] ogni giorno|actualizad[oa] (?:cada día|a diario)|每天更新|كل يوم/i;
const propre = (x) => String(x || '').replace(/\s+/g, ' ').trim();
const finDePhrase = (d) => /[.!?。！？؟]$/.test(d);

/** Complète `desc` (sans jamais la couper) avec les compléments donnés, puis une signature, tant qu'elle fait moins de DESC_MIN
 *  et que chaque ajout tient sous DESC_MAX. Un complément vide, déjà présent ou trop long est sauté. */
export function completerDescription(desc, complements = [], lang = 'fr', { region = true } = {}) {
  let d = propre(desc);
  const sig = SIGNATURES[lang] || SIGNATURES.fr;
  const sigs = new Set(region ? sig : sig.slice(1));
  // La page dit déjà qu'elle est mise à jour chaque jour : pas de signature (jamais deux fois la même idée).
  const dejaDit = DEJA_DIT.test(d);
  let signee = false;
  for (const c0 of [...complements, ...sigs]) {
    if (longueurDesc(d) >= DESC_MIN) break;
    const c = propre(c0), estSig = sigs.has(c0);
    if (!c || d.includes(c) || (estSig && (signee || dejaDit))) continue;
    const sep = !d ? '' : finDePhrase(d) ? (lang === 'zh' && /[。！？]$/.test(d) ? '' : ' ') : (lang === 'zh' ? '。' : /[:：]$/.test(d) ? ' ' : '. ');
    const n = `${d}${sep}${c}`;
    if (longueurDesc(n) <= DESC_MAX) { d = n; if (estSig) signee = true; }
  }
  return d;
}
