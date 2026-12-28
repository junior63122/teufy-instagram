#!/usr/bin/env node
// Contrôle « zéro IA » (anti-slop) commun aux sites du fondateur.
// Version 1.0.0 du 2026-12-28. Copie maîtresse : rapport
// source-de-verite/standards/veille-pointe/depots-tests-anti-slop-2026-12-28.md.
//
// Aucune dépendance, aucun accès réseau, aucune IA : lecture des fichiers seulement.
// Idées reprises (règles réécrites, pas de code copié) de Gesso-Build/skills (MIT),
// yetone/kill-ai-slop (Apache-2.0), pbakaus/impeccable (Apache-2.0),
// FeedHive/ai-slop-detector (MIT) et tbhb/vale-ai-tells (MIT).
//
// Usage : node anti-slop.mjs [--config=chemin.json] [--json] [--strict] [dossiers ou fichiers...]
//   --strict : les avertissements comptent aussi comme des échecs.
// Code de sortie : 0 propre, 1 interdit trouvé, 2 erreur d'usage.
//
// Configuration (JSON, facultative) :
// {
//   "racines": ["dist"],                 // dossiers ou fichiers à lire
//   "exclure": ["dist/vendor/"],         // préfixes ou fragments de chemin ignorés
//   "bloquant": ["cadratin", ...],       // règles qui font échouer (sinon défaut ci-dessous)
//   "ignorer": ["fleche"],               // règles désactivées
//   "autoriser": [{"regle": "degrade-violet", "fichier": "assets/emblem.css", "motif": "#7c3aed", "raison": "..."}],
//   "extensions": ["html", "css"],       // types de fichiers lus (défaut : html, css, tsx, jsx, json, md, mdx, txt)
//   "avertissements": false,             // ne lit que les règles bloquantes (plus rapide)
//   "citations": "autorisees"            // ne juge pas le texte des <blockquote> et <q> (citations de tiers)
// }

import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
const flag = (n) => args.includes(`--${n}`);
const cfgPath = opt("config");
let cfg = {};
if (cfgPath) {
  try { cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8")); }
  catch (e) { console.error(`anti-slop : configuration illisible (${cfgPath}) : ${e.message}`); process.exit(2); }
}
const base = cfgPath ? path.dirname(path.resolve(cfgPath)) : process.cwd();
const positional = args.filter((a) => !a.startsWith("--"));
const racines = (positional.length ? positional.map((p) => path.resolve(p)) : (cfg.racines || ["."]).map((p) => path.resolve(base, p)));
const exclure = (cfg.exclure || []).concat(["node_modules/", "/.git/", "/vendor/"]);
const ignorer = new Set(cfg.ignorer || []);
const autoriser = cfg.autoriser || [];

// Règles. « bloquant » par défaut = les règles absolues du fondateur.
const REGLES = {
  "cadratin": "tiret cadratin (—) dans un texte",
  "point-median": "point médian (·) dans un texte",
  "emoji": "emoji dans un texte (présentation emoji, en couleur)",
  "pictogramme": "pictogramme Unicode affiché en texte (♥, ✓, ☎)",
  "capitales-espacees": "capitales espacées (text-transform: uppercase et letter-spacing de 0,05 em ou plus)",
  "degrade-violet": "dégradé violet ou indigo (teinte entre 230 et 300 degrés)",
  "titre-degrade": "texte en dégradé (background-clip: text)",
  "filet-decoratif": "filet décoratif (pseudo-élément vide de 1 à 3 px de haut ou de large, avec un fond)",
  "hr": "séparateur <hr>",
  "formule-creuse": "formule passe-partout",
  "non-pas-mais": "tournure « non pas X mais Y » ou « plus qu'un simple »",
  "fleche": "flèche (→, ←, ⟶) dans un texte",
  "numero-decoratif": "étiquette numérotée décorative (01, 02, 03)",
  "lueur": "lueur (ombre colorée sans décalage, flou de 16 px ou plus)",
  "animation-infinie": "animation en boucle (infinite)",
};
const DEFAUT_BLOQUANT = ["cadratin", "point-median", "emoji", "capitales-espacees", "degrade-violet", "titre-degrade"];
const bloquant = new Set(cfg.bloquant || DEFAUT_BLOQUANT);
// "avertissements": false : seules les règles bloquantes sont lues (plus rapide sur un gros site).
if (cfg.avertissements === false) for (const r of Object.keys(REGLES)) if (!bloquant.has(r)) ignorer.add(r);
const actif = (r) => !ignorer.has(r);
const CSS_ACTIF = ["capitales-espacees", "degrade-violet", "titre-degrade", "filet-decoratif", "lueur", "animation-infinie"].some(actif);

// Formules creuses (français, puis anglais). Liste courte et ciblée pour limiter les faux positifs.
const FORMULES = [
  /\bil est (important|essentiel|crucial) de (noter|souligner)\b/i,
  /(^|[\s>(])à noter( que)?\b/i,
  /\bdans un monde o[uù]\b/i,
  /\ben constante évolution\b/i,
  /\bnavigue[rz]? (dans|à travers) (le|les|ce|ces)\b/i,
  /\bplonge[zr]? (dans|au cœur)\b/i,
  /\blibére[rz]? (tout )?(le|votre) (plein )?potentiel\b/i,
  /\bpropulse[rz]? votre\b/i,
  /\bune expérience (unique|inoubliable|inégalée|sans pareille)\b/i,
  /\bvéritable (pierre angulaire|révolution|game.changer)\b/i,
  /\bgame.changer\b/i,
  /\ben somme\b/i,
  /\ben conclusion\b/i,
  /\bil convient de noter\b/i,
  /\bun voyage (au cœur|à travers)\b/i,
  /\bincontournable\b/i,
  /\brévolutionn(e|ez|er|aire)\b/i,
  /\bde pointe\b/i,
  /\bclés en main\b/i,
  /\bdelve\b|\btapestry\b|\btestament to\b|\bseamless(ly)?\b|\bunlock (the|your)\b|\bever-evolving\b|\bgame-changer\b|\bin today's (fast-paced|digital)\b|\bit's (important|worth) (to note|noting)\b|\bnavigate the (complex|ever)\b|\belevate your\b/i,
];
const NON_PAS_MAIS = [
  /\bnon pas [^.;:!?]{1,60}\bmais\b/i,
  /\bpas (seulement|simplement|uniquement) [^.;:!?]{1,60}\bmais (aussi|bien)\b/i,
  /\bplus qu'un(e)? simple\b/i,
  /\bce n'est pas (qu'un|seulement|juste) [^.;:!?]{1,60}(c'est|mais)\b/i,
  /\bnot (just|only|merely) [^.;:!?]{1,60}\bbut\b/i,
  /\bit'?s not [^.;:!?]{1,40}[,;] it'?s\b/i,
];
const EMOJI = /\p{Emoji_Presentation}|(?![\u00a9\u00ae\u2122])\p{Extended_Pictographic}\uFE0F/u;
// Pictogrammes affichés en texte (♥, ✓, ☎) : avertissement seulement.
const PICTO = /(?![\u00a9\u00ae\u2122\u2190-\u21ff])\p{Extended_Pictographic}(?!\uFE0F)/u;

const constats = [];
const ligne = (txt, i) => txt.slice(0, i).split("\n").length;
function noter(regle, fichier, txt, i, extrait) {
  if (ignorer.has(regle)) return;
  const rel = path.relative(base, fichier).split(path.sep).join("/");
  if (autoriser.some((a) => a.regle === regle && rel.includes(a.fichier) && (!a.motif || String(extrait).includes(a.motif)))) return;
  constats.push({ regle, fichier: rel, ligne: ligne(txt, i), extrait: String(extrait).replace(/\s+/g, " ").trim().slice(0, 120), bloquant: bloquant.has(regle) || flag("strict") });
}

// Masque une zone en gardant les sauts de ligne (pour garder les numéros de ligne).
const masque = (s) => s.replace(/[^\n]/g, " ");

function decoder(s) {
  return s
    .replace(/&mdash;|&#8212;|&#x2014;/gi, "\u2014")
    .replace(/&middot;|&#183;|&#xb7;|&centerdot;/gi, "\u00b7")
    .replace(/&rarr;|&#8594;|&#x2192;/gi, "\u2192")
    .replace(/&larr;|&#8592;|&#x2190;/gi, "\u2190")
    .replace(/&nbsp;|&#160;|&#xa0;/gi, " ")
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => { const n = parseInt(h, 16); return n > 0x10ffff ? m : String.fromCodePoint(n).padEnd(m.length, " ").slice(0, Math.max(m.length, 2)); })
    .replace(/&#(\d+);/g, (m, d) => (+d > 0x10ffff ? m : String.fromCodePoint(+d).padEnd(m.length, " ")));
}

function texteCaracteres(fichier, txt) {
  for (const [re, regle] of [[/\u2014|\u2015/g, "cadratin"], [/\u00b7/g, "point-median"], [/[\u2192\u2190\u27f6\u27f5]/g, "fleche"]]) {
    let m; while ((m = re.exec(txt))) noter(regle, fichier, txt, m.index, txt.slice(Math.max(0, m.index - 40), m.index + 40));
  }
  const reE = new RegExp(EMOJI.source, "gu");
  let m; while ((m = reE.exec(txt))) noter("emoji", fichier, txt, m.index, txt.slice(Math.max(0, m.index - 40), m.index + 40));
  const reP = new RegExp(PICTO.source, "gu");
  while ((m = reP.exec(txt))) { if (EMOJI.test(m[0])) continue; noter("pictogramme", fichier, txt, m.index, txt.slice(Math.max(0, m.index - 40), m.index + 40)); }
  if (actif("formule-creuse")) for (const re of FORMULES) { const r = new RegExp(re.source, "gi"); let x; while ((x = r.exec(txt))) noter("formule-creuse", fichier, txt, x.index, txt.slice(Math.max(0, x.index - 30), x.index + 60)); }
  if (actif("non-pas-mais")) for (const re of NON_PAS_MAIS) { const r = new RegExp(re.source, "gi"); let x; while ((x = r.exec(txt))) noter("non-pas-mais", fichier, txt, x.index, x[0]); }
}

function analyserHTML(fichier, brut) {
  // Garde les données structurées JSON-LD (lues par Google et les IA), masque les autres scripts,
  // les commentaires, et analyse les <style> à part.
  let t = brut.replace(/<!--[\s\S]*?-->/g, masque);
  // Citations reprises mot pour mot d'un tiers (bio d'artiste, avis) : on ne les juge pas si la configuration le dit.
  if (cfg.citations === "autorisees") t = t.replace(/<blockquote\b[\s\S]*?<\/blockquote>|<q\b[\s\S]*?<\/q>/gi, masque);
  const styles = [];
  t = t.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (m, css, off) => { styles.push([css, off]); return masque(m); });
  t = t.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (m, attrs) => (/ld\+json/i.test(attrs) ? m : masque(m)));
  // Attributs techniques sans texte lisible : on les masque (classes, liens, sources, données).
  t = t.replace(/\s(class|id|href|src|srcset|style|data-[\w-]+|d|viewBox|points|transform|integrity|nonce|rel|type|sizes|media|xmlns(:\w+)?|fill|stroke)\s*=\s*("[^"]*"|'[^']*')/gi, masque);
  // Attribut style= : CSS en ligne.
  brut.replace(/\sstyle\s*=\s*"([^"]*)"/gi, (m, css, off) => { styles.push([`x{${css}}`, off]); return m; });
  texteCaracteres(fichier, decoder(t));
  // <hr> et étiquettes numérotées.
  let m; const reHr = /<hr\b/gi; while ((m = reHr.exec(t))) noter("hr", fichier, t, m.index, "<hr>");
  const reNum = />\s*(0[1-9])\s*</g; while ((m = reNum.exec(t))) noter("numero-decoratif", fichier, t, m.index, m[1]);
  if (CSS_ACTIF) for (const [css, off] of styles) analyserCSS(fichier, brut, css, off);
}

function teinte(hex) {
  let h = hex.replace("#", ""); if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split("").map((c) => c + c).join(""); h = h.slice(0, 6);
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let hu = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (hu * 60 + 360) % 360, s, l };
}
const violet = ({ h, s, l }) => h >= 230 && h <= 300 && s >= 0.35 && l >= 0.3 && l <= 0.85;
const couleurViolette = (s) => {
  for (const x of s.match(/#[0-9a-f]{3,8}\b/gi) || []) if (violet(teinte(x))) return x;
  for (const x of s.matchAll(/hsla?\(\s*([\d.]+)(deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/gi)) if (violet({ h: +x[1], s: +x[3] / 100, l: +x[4] / 100 })) return x[0];
  for (const x of s.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/gi)) { const hx = "#" + [x[1], x[2], x[3]].map((n) => (+n).toString(16).padStart(2, "0")).join(""); if (violet(teinte(hx))) return x[0]; }
  if (/\b(purple|violet|indigo|blueviolet|mediumpurple|darkviolet|rebeccapurple|slateblue)\b/i.test(s)) return s.match(/\b(purple|violet|indigo|blueviolet|mediumpurple|darkviolet|rebeccapurple|slateblue)\b/i)[0];
  return null;
};

function analyserCSS(fichier, brut, css, decalage = 0) {
  const sans = css.replace(/\/\*[\s\S]*?\*\//g, masque);
  // Variables CSS (pour résoudre var(--x) dans les dégradés).
  const vars = {}; for (const v of sans.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) vars[v[1]] = v[2];
  const resoudre = (s) => s.replace(/var\((--[\w-]+)[^)]*\)/g, (m, n) => vars[n] || m);
  const reBloc = /([^{}]+)\{([^{}]*)\}/g; let b;
  while ((b = reBloc.exec(sans))) {
    const sel = b[1].trim(), decl = b[2], i = decalage + b.index, ou = brut;
    const prop = (p) => { const m = decl.match(new RegExp(`(?:^|[;\\s])${p}\\s*:\\s*([^;]+)`, "i")); return m ? m[1].trim() : null; };
    const ls = prop("letter-spacing"), tt = prop("text-transform");
    if (tt && /uppercase/i.test(tt) && ls) {
      const v = ls.match(/(-?[\d.]+)(em|rem|px)?/); const n = v ? +v[1] : 0, u = v ? v[2] : "";
      if ((u === "em" || u === "rem") ? n >= 0.05 : u === "px" ? n >= 1 : false) noter("capitales-espacees", fichier, ou, i, `${sel} { text-transform: ${tt}; letter-spacing: ${ls} }`);
    }
    for (const g of decl.matchAll(/(?:repeating-)?(?:linear|radial|conic)-gradient\(([^;]*)/gi)) {
      const c = couleurViolette(resoudre(g[1])); if (c) noter("degrade-violet", fichier, ou, i, `${sel} : ${c}`);
    }
    const clip = prop("background-clip") || prop("-webkit-background-clip");
    if (clip && /text/i.test(clip) && /gradient/i.test(decl)) noter("titre-degrade", fichier, ou, i, `${sel} { background-clip: text }`);
    if (/::?(before|after)\b/.test(sel) && /content\s*:\s*(""|'')/.test(decl)) {
      const h = prop("height"), w = prop("width"), bg = prop("background") || prop("background-color") || prop("border-top") || prop("border-bottom");
      const fin = (x) => x && /^(0?\.\d+|[123])px$|^1\s*px$/.test(x.replace(/\s/g, ""));
      if (bg && !/none|transparent/i.test(bg) && (fin(h) || fin(w))) noter("filet-decoratif", fichier, ou, i, `${sel} { height: ${h}; width: ${w} }`);
    }
    for (const sh of [prop("box-shadow"), prop("text-shadow"), prop("filter")].filter(Boolean)) {
      if (/^0(px)?\s+0(px)?\s+(1[6-9]|[2-9]\d|\d{3})px/i.test(sh) && /#|rgb|hsl/i.test(sh) && !/rgba?\(\s*0[\s,]+0[\s,]+0/.test(sh)) noter("lueur", fichier, ou, i, `${sel} : ${sh}`);
      if (/drop-shadow\(\s*0(px)?\s+0(px)?\s+(1[6-9]|[2-9]\d)px/i.test(sh)) noter("lueur", fichier, ou, i, `${sel} : ${sh}`);
    }
    const an = prop("animation") || prop("animation-iteration-count");
    if (an && /infinite/i.test(an)) noter("animation-infinie", fichier, ou, i, `${sel} : ${an}`);
  }
}

// Chaînes visibles dans du code (TS/JS/TSX) : on retire les commentaires, on garde chaînes et texte JSX.
function sansCommentaires(src) {
  let out = "", i = 0, etat = null;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (!etat) {
      if (c === "/" && n === "/") { const j = src.indexOf("\n", i); const fin = j < 0 ? src.length : j; out += masque(src.slice(i, fin)); i = fin; continue; }
      if (c === "/" && n === "*") { const j = src.indexOf("*/", i + 2); const fin = j < 0 ? src.length : j + 2; out += masque(src.slice(i, fin)); i = fin; continue; }
      if (c === '"' || c === "'" || c === "`") etat = c;
    } else if (c === "\\") { out += c + (n || ""); i += 2; continue; }
    else if (c === etat) etat = null;
    else if (c === "\n" && etat !== "`") etat = null;
    out += c; i++;
  }
  return out;
}

function valeursJSON(fichier, brut) {
  // Lit seulement les valeurs (pas les clés) des fichiers de traduction.
  const t = brut.replace(/"((?:[^"\\]|\\.)*)"\s*:/g, (m) => masque(m));
  texteCaracteres(fichier, t.replace(/\\u([0-9a-f]{4})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)).padEnd(6, " ")));
}

function lister(p, acc = []) {
  let st; try { st = fs.statSync(p); } catch { return acc; }
  const rel = p.split(path.sep).join("/");
  if (exclure.some((e) => rel.includes(e))) return acc;
  if (st.isDirectory()) { for (const f of fs.readdirSync(p)) lister(path.join(p, f), acc); }
  else if (new RegExp(`\\.(${(cfg.extensions || ["html", "htm", "css", "tsx", "jsx", "json", "md", "mdx", "txt"]).join("|")})$`, "i").test(p)) acc.push(p);
  return acc;
}

const fichiers = racines.flatMap((r) => lister(r));
if (!fichiers.length) { console.error("anti-slop : aucun fichier à lire dans " + racines.join(", ")); process.exit(2); }
// Tri rapide : si seules des règles de caractères sont actives, un fichier sans aucun de ces caractères est sauté.
const CARACTERES = { "cadratin": "\\u2014|\\u2015|&mdash;|&#8212;|&#x2014;", "point-median": "\\u00b7|&middot;|&#183;|&#xb7;|&centerdot;", "fleche": "[\\u2190\\u2192\\u27f5\\u27f6]|&rarr;|&larr;|&#8594;|&#8592;", "emoji": "\\p{Extended_Pictographic}|\\p{Emoji_Presentation}|&#x?[0-9a-f]{4,7};", "pictogramme": "\\p{Extended_Pictographic}|&#x?[0-9a-f]{4,6};" };
const actives = Object.keys(REGLES).filter(actif);
const TRI = actives.every((r) => r in CARACTERES) ? new RegExp(actives.map((r) => CARACTERES[r]).join("|"), "iu") : null;
for (const f of fichiers) {
  const brut = fs.readFileSync(f, "utf8");
  if (TRI && !TRI.test(brut)) continue;
  if (/\.html?$/i.test(f)) analyserHTML(f, brut);
  else if (/\.css$/i.test(f)) { if (CSS_ACTIF) analyserCSS(f, brut, brut, 0); }
  else if (/\.(tsx|jsx)$/i.test(f)) texteCaracteres(f, sansCommentaires(brut));
  else if (/\.json$/i.test(f)) valeursJSON(f, brut);
  else texteCaracteres(f, brut);
}

const bloq = constats.filter((c) => c.bloquant), avert = constats.filter((c) => !c.bloquant);
if (flag("json")) { console.log(JSON.stringify({ fichiers: fichiers.length, bloquants: bloq, avertissements: avert }, null, 2)); }
else {
  const parRegle = (l) => Object.entries(l.reduce((a, c) => ((a[c.regle] ||= []).push(c), a), {}));
  for (const [titre, l] of [["INTERDITS", bloq], ["Avertissements (à relire, ne bloquent pas)", avert]]) {
    if (!l.length) continue;
    console.log(`\n${titre} : ${l.length}`);
    for (const [r, cs] of parRegle(l)) {
      console.log(`  ${r} (${REGLES[r]}) : ${cs.length}`);
      for (const c of cs.slice(0, 15)) console.log(`    ${c.fichier}:${c.ligne}  ${c.extrait}`);
      if (cs.length > 15) console.log(`    ... ${cs.length - 15} de plus`);
    }
  }
  console.log(`\nanti-slop : ${fichiers.length} fichiers lus, ${bloq.length} interdit(s), ${avert.length} avertissement(s).`);
}
process.exit(bloq.length ? 1 : 0);
