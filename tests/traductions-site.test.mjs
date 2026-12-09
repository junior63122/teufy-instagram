// Textes du site dans les 5 langues étrangères (panel « curieux », 08/12/2026 : titre italien « Dove mangiare après la
// boîte », bouton chinois resté en français, intro de Clubs & bars en français partout, « Billets », « Côte d'Azur » en
// lettres latines dans les pages arabes, « Recommandé » traduit en arabe par « le plus demandé »).
// Chaque texte fixe passé à tr() dans src/site.mjs doit avoir une vraie traduction dans contenus/traductions.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const ROOT = new URL('../', import.meta.url);
const SRC = readFileSync(new URL('src/site.mjs', ROOT), 'utf8');
const CACHE = JSON.parse(readFileSync(new URL('contenus/traductions.json', ROOT), 'utf8'));
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12); // même empreinte que src/site.mjs
const ETR = LANGUES.filter((l) => l !== 'fr');

// Argument complet de chaque appel tr(…) (parenthèses et chaînes équilibrées).
function argumentsTr(src) {
  const res = [];
  const re = /(?<![\w$.])tr\(/g;
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length, prof = 1, q = null;
    const debut = i;
    for (; i < src.length && prof; i++) {
      const c = src[i];
      if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
      if (c === '"' || c === "'" || c === '`') q = c;
      else if (c === '(') prof++;
      else if (c === ')') prof--;
    }
    res.push({ arg: src.slice(debut, i - 1), ligne: src.slice(0, m.index).split('\n').length });
  }
  return res;
}
// Chaînes littérales d'un argument (les gabarits avec ${…} sont dynamiques : traduits à la construction, pas testables ici).
function litteraux(arg) {
  if (arg.includes('${')) return [];
  const out = [];
  const re = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
  let m;
  while ((m = re.exec(arg))) {
    // Clés d'objet ({ club: … }) et valeurs comparées (type === 'bde') : ce ne sont pas des textes affichés.
    if (/^\s*:/.test(arg.slice(m.index + m[0].length)) && !/\?\s*$/.test(arg.slice(0, m.index).replace(/'[^']*'$/, ''))) {
      const avant = arg.slice(0, m.index);
      if (/[{,]\s*$/.test(avant)) continue;
    }
    if (/[!=]==?\s*$/.test(arg.slice(0, m.index))) continue;
    out.push(Function(`return ${m[0]}`)());
  }
  return out;
}
const CLES = new Map();
for (const { arg, ligne } of argumentsTr(SRC)) for (const x of litteraux(arg)) if (/[a-zà-ÿ]/i.test(x) && !CLES.has(x)) CLES.set(x, ligne);
// Types de lieux passés à tr() par une variable (tr(type)).
const types = SRC.match(/const TYPES_NOMS = \{([^}]*)\}/)?.[1] || '';
for (const m of types.matchAll(/:\s*'([^']+)'/g)) if (!CLES.has(m[1])) CLES.set(m[1], 0);

// Mots qui trahissent un texte resté en français.
const MOTS_FR = /(?<![\p{L}'’])(après|boîtes?|soirées?|billets|adresses|manger|toutes|tous|ouverts?|ouvertes?|jusqu'(?:à|au)|où|avec|pour|dans|une|est|aux|chaque|vos|nous|quand|leur|cette|sont|horaires|lieux|vérifie|fait|quoi)(?![\p{L}])/giu;
const motsFr = (s) => new Set((s.match(MOTS_FR) || []).map((x) => x.toLowerCase()));

test('les textes fixes du site sont repérés', () => {
  assert.ok(CLES.size > 200, `seulement ${CLES.size} textes trouvés : l'extraction des appels tr() est cassée`);
  for (const x of ['Toutes les adresses pour manger tard', 'Où manger <em>après la boîte</em> ?', "Boîtes de nuit, bars, rooftops et beach clubs de la Côte d'Azur, de Monaco et du Var, avec les plus actifs sur Instagram ces trois dernières semaines.", 'Clique sur « Billets »', 'Line-up', 'Bar à cocktails'])
    assert.ok(CLES.has(x), `texte non repéré : ${x}`);
});

test('chaque texte fixe passé à tr() est traduit dans les 5 langues', () => {
  const manque = [];
  for (const [x, ligne] of CLES) for (const l of ETR) if (!(CACHE[`${l}|${h(x)}`] || '').trim()) manque.push(`${l} (site.mjs:${ligne}) ${x}`);
  assert.deepEqual(manque, [], `traductions manquantes dans contenus/traductions.json :\n${manque.join('\n')}`);
});

test('aucune traduction de l\'interface n\'est restée en français', () => {
  const fautes = [];
  for (const [x, ligne] of CLES) {
    for (const l of ETR) {
      const v = CACHE[`${l}|${h(x)}`];
      if (!v) continue;
      const fr = motsFr(v);
      // Chinois et arabe : aucun mot outil français ; anglais, italien, espagnol : pas deux (un nom propre peut en contenir un).
      if ((l === 'zh' || l === 'ar') ? fr.size >= 1 : fr.size >= 2) fautes.push(`${l} (site.mjs:${ligne}) « ${v} » [${[...fr].join(', ')}]`);
      if (v === x && motsFr(x).size) fautes.push(`${l} (site.mjs:${ligne}) copie du français : « ${v} »`);
      // Ponctuation à la française (« Mangiare tardi : ») hors français.
      if (/\s[:;?!](?=\s|$|<)/.test(v) && l !== 'ar') fautes.push(`${l} (site.mjs:${ligne}) espace avant la ponctuation : « ${v} »`);
    }
  }
  assert.deepEqual(fautes, [], fautes.join('\n'));
});

test('« Côte d\'Azur » et le Var ne restent pas en lettres latines en chinois et en arabe', () => {
  const fautes = [];
  const latin = /Côte d['’]Azur|(?<![\p{L}-])Var(?![\p{L}-])|Occitanie/u;
  for (const [x, ligne] of CLES) for (const l of ['zh', 'ar']) { const v = CACHE[`${l}|${h(x)}`]; if (v && latin.test(v)) fautes.push(`${l} (site.mjs:${ligne}) « ${v} »`); }
  const parcours = (o, p, f) => { if (typeof o === 'string') f(p, o); else if (typeof o === 'function') { try { parcours(o('X', 3, 'Y'), `${p}()`, f); } catch { /* signature différente */ } } else if (o && typeof o === 'object') for (const k of Object.keys(o)) parcours(o[k], `${p}.${k}`, f); };
  for (const l of ['zh', 'ar']) parcours(TXT[l], l, (p, v) => { if (latin.test(v) || /蓝色海岸/.test(v)) fautes.push(`site-langues ${p} « ${v} »`); });
  assert.deepEqual(fautes, [], fautes.join('\n'));
});

test('site-langues : chaque langue a exactement les clés du français', () => {
  const cles = (o, p = '', acc = new Set()) => {
    if (o && typeof o === 'object' && !Array.isArray(o)) for (const k of Object.keys(o)) cles(o[k], `${p}.${k}`, acc);
    else acc.add(`${p}:${Array.isArray(o) ? `tableau de ${o.length}` : typeof o}`);
    return acc;
  };
  const fr = cles(TXT.fr);
  for (const l of ETR) {
    const autre = cles(TXT[l]);
    assert.deepEqual([...fr].filter((k) => !autre.has(k)), [], `${l} : clés manquantes`);
    assert.deepEqual([...autre].filter((k) => !fr.has(k)), [], `${l} : clés en trop (absentes du français)`);
  }
});

test('pas de fausse popularité ni de fausse rareté, dans aucune langue', () => {
  const interdit = /très demandée?|in high demand|high demand|molto richiesta|muy (?:solicitada|demandada)|الأكثر طلب|مطلوبة جد|抢手|超火爆|超值推荐|plus que \d+ places?|only \d+ (?:left|tickets?|spots?)|places limitées/i;
  const fautes = [];
  for (const [k, v] of Object.entries(CACHE)) if (interdit.test(v) && /\|/.test(k)) {
    // Descriptions de soirées écrites par les organisateurs : hors interface, on ne vise que les étiquettes du site.
    if (v.length > 80) continue;
    fautes.push(`${k} « ${v} »`);
  }
  const parcours = (o, p) => { if (typeof o === 'string') { if (interdit.test(o)) fautes.push(`site-langues ${p} « ${o} »`); } else if (o && typeof o === 'object') for (const k of Object.keys(o)) parcours(o[k], `${p}.${k}`); };
  for (const l of LANGUES) parcours(TXT[l], l);
  for (const l of ETR) { const v = CACHE[`${l}|${h('Recommandé')}`]; if (v) assert.doesNotMatch(v, interdit, `${l} : « Recommandé » traduit en « ${v} »`); }
  assert.deepEqual(fautes, [], fautes.join('\n'));
});
