#!/usr/bin/env node
// Vérificateur SEO et présence locale, hors ligne, sur un site déjà construit (outil de test, rien n'est envoyé).
// Veille du 2026-12-28 (source-de-verite/standards/veille-pointe/depots-seo-local-2026-12-28.md).
//
// Usage :
//   node verifier-seo.mjs --racine dist --site https://exemple.com
//        [--nap "6 avenue Princesse Alice|98000|Monaco|MC"] [--exclure dossier1,dossier2]
//        [--schema chemin/schemaorg-all-https.jsonld] [--max-schema 40] [--avertir]
//
// Contrôles :
//  1. sitemap.xml (et index de sitemaps) : XML bien formé, URL absolues sur le domaine, https, sans doublon,
//     moins de 50 000 URL, lastmod au format W3C et pas dans le futur, chaque URL a son fichier construit,
//     alternatives hreflang du sitemap réciproques.
//  2. robots.txt : sitemap déclaré, moteurs et robots d'IA autorisés sur « / » (standard commun, section 7),
//     aspirateurs listés refusés.
//  3. Pages HTML : balise canonique absolue sur le domaine ; toute page indexable et canonique vers elle-même
//     est dans le sitemap.
//  4. JSON-LD : chaque bloc se lit ; si @adobe/structured-data-validator et @marbec/web-auto-extractor sont
//     installés dans le projet et qu'un vocabulaire schema.org est fourni, validation Schema.org et Google.
//  5. Présence locale (NAP) : toute PostalAddress qui a une rue doit être exactement l'adresse publique
//     donnée par --nap ; un seul numéro de téléphone dans tout le site ; jamais « Ceyrat ».
//
// Sortie : une ligne par contrôle (OK, ERREUR, AVERTISSEMENT) ; code 1 s'il y a une erreur, sauf avec --avertir.

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep, resolve } from "node:path";
import { createRequire } from "node:module";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes(`--${k}`);
const RACINE = resolve(opt("racine", "dist"));
const SITE = (opt("site", "") || "").replace(/\/$/, "");
const NAP = opt("nap", "");
const EXCLURE = new Set((opt("exclure", "node_modules,.git") || "").split(",").filter(Boolean).concat(["node_modules", ".git"]));
const SCHEMA = opt("schema", "");
const MAX_SCHEMA = Number(opt("max-schema", "0")) || Infinity;
const AVERTIR = has("avertir");
if (!SITE || !existsSync(RACINE)) { console.error("Usage : node verifier-seo.mjs --racine <dossier construit> --site https://domaine"); process.exit(2); }
const HOST = new URL(SITE).host;

let nErr = 0, nWarn = 0, nOk = 0;
const res = (etat, nom, detail = "") => {
  if (etat === "ERREUR") nErr++; else if (etat === "AVERTISSEMENT") nWarn++; else nOk++;
  console.log(`${etat.padEnd(13)} ${nom}${detail ? " : " + detail : ""}`);
};
const check = (cond, nom, detail, grave = true) => res(cond ? "OK" : grave ? "ERREUR" : "AVERTISSEMENT", nom, cond ? "" : detail);
const court = (arr, n = 6) => arr.slice(0, n).join(" | ") + (arr.length > n ? ` (+${arr.length - n})` : "");

// ---------- Outils ----------
function fichiers(dir, out = []) {
  for (const e of readdirSync(dir)) {
    if (EXCLURE.has(e)) continue;
    const p = join(dir, e);
    const s = statSync(p);
    if (s.isDirectory()) fichiers(p, out); else out.push(p);
  }
  return out;
}
// Fichier construit qui répond à un chemin d'URL (hébergement statique : /a/ -> a/index.html, /a -> a, a.html, a/index.html).
function fichierDe(pathname) {
  let p = decodeURIComponent(pathname).replace(/^\//, "");
  const cands = p === "" || p.endsWith("/") ? [join(p, "index.html")] : [p, p + ".html", join(p, "index.html")];
  return cands.map((c) => join(RACINE, c)).find((c) => existsSync(c) && statSync(c).isFile());
}
// XML bien formé : pile de balises, entités, une seule racine (sans dépendance).
function xmlBienForme(txt) {
  const s = txt.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "").replace(/<\?[\s\S]*?\?>/g, "");
  if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(s)) return "esperluette non échappée";
  const pile = []; let racines = 0;
  for (const m of s.matchAll(/<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g)) {
    const [, ferme, nom, , auto] = m;
    if (ferme) { if (pile.pop() !== nom) return `balise </${nom}> mal fermée`; }
    else if (!auto) { if (pile.length === 0) racines++; pile.push(nom); }
    else if (pile.length === 0) racines++;
  }
  if (pile.length) return `balise <${pile.at(-1)}> non fermée`;
  if (racines !== 1) return `${racines} éléments racines`;
  const reste = s.replace(/<[^>]*>/g, "");
  if (/[<>]/.test(reste)) return "chevron isolé";
  return "";
}
const W3C = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

// ---------- 1. Sitemaps ----------
const urlsSitemap = new Map(); // url -> { alternates: Map(lang -> href) }
const erreursSm = [];
function lireSitemap(chemin, profondeur = 0) {
  if (!existsSync(chemin)) { erreursSm.push(`${relative(RACINE, chemin)} absent`); return; }
  const txt = readFileSync(chemin, "utf8");
  const nom = relative(RACINE, chemin);
  const xml = xmlBienForme(txt);
  check(!xml, `${nom} : XML bien formé`, xml);
  check(Buffer.byteLength(txt) <= 50 * 1024 * 1024, `${nom} : moins de 50 Mo`, `${Buffer.byteLength(txt)} octets`);
  if (/<sitemapindex/.test(txt)) {
    const enfants = [...txt.matchAll(/<sitemap>[\s\S]*?<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]);
    check(enfants.length > 0, `${nom} : index de sitemaps non vide`, "aucun <sitemap>");
    for (const u of enfants) {
      let url; try { url = new URL(u); } catch { erreursSm.push(`${nom} : URL invalide ${u}`); continue; }
      if (url.host !== HOST) { erreursSm.push(`${nom} : sitemap hors domaine ${u}`); continue; }
      if (profondeur < 2) lireSitemap(join(RACINE, decodeURIComponent(url.pathname)), profondeur + 1);
    }
    return;
  }
  const blocs = [...txt.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
  check(blocs.length > 0 && blocs.length <= 50000, `${nom} : entre 1 et 50 000 URL (${blocs.length})`, String(blocs.length));
  const maintenant = Date.now() + 36 * 3600e3; // marge de fuseau horaire
  const dates = [], hors = [], doublons = [], sansFichier = [];
  for (const b of blocs) {
    const loc = (b.match(/<loc>\s*([^<]+?)\s*<\/loc>/) || [])[1];
    if (!loc) { erreursSm.push(`${nom} : <url> sans <loc>`); continue; }
    let u; try { u = new URL(loc.replace(/&amp;/g, "&")); } catch { hors.push(loc); continue; }
    if (u.protocol !== "https:" || u.host !== HOST) hors.push(loc);
    if (urlsSitemap.has(u.href)) doublons.push(loc);
    const alt = new Map([...b.matchAll(/<xhtml:link[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"/g)].map((m) => [m[1], m[2].replace(/&amp;/g, "&")]));
    urlsSitemap.set(u.href, { alternates: alt });
    const lm = (b.match(/<lastmod>\s*([^<]+?)\s*<\/lastmod>/) || [])[1];
    if (lm && (!W3C.test(lm) || Date.parse(lm) > maintenant)) dates.push(`${loc} ${lm}`);
    if (u.host === HOST && !fichierDe(u.pathname)) sansFichier.push(u.pathname);
  }
  check(hors.length === 0, `${nom} : URL absolues en https sur ${HOST}`, court(hors));
  check(doublons.length === 0, `${nom} : aucune URL en double`, court(doublons));
  check(dates.length === 0, `${nom} : lastmod au format W3C et pas dans le futur`, court(dates));
  check(sansFichier.length === 0, `${nom} : chaque URL a sa page construite`, court(sansFichier));
}
lireSitemap(join(RACINE, "sitemap.xml"));
check(erreursSm.length === 0, "sitemaps lisibles", court(erreursSm));
{ // hreflang réciproque dans le sitemap
  const nonRecip = [];
  for (const [url, { alternates }] of urlsSitemap) {
    for (const [lang, href] of alternates) {
      if (lang === "x-default" || href === url) continue;
      const cible = urlsSitemap.get(href);
      if (!cible) { nonRecip.push(`${url} -> ${href} (absente du sitemap)`); continue; }
      if (![...cible.alternates.values()].includes(url)) nonRecip.push(`${href} ne renvoie pas vers ${url}`);
    }
  }
  check(nonRecip.length === 0, `sitemap : alternatives hreflang réciproques (${urlsSitemap.size} URL)`, court(nonRecip));
}

// ---------- 2. robots.txt ----------
const ROBOTS_AUTORISES = ["Googlebot", "Bingbot", "Applebot", "DuckDuckBot", "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-User", "Claude-SearchBot", "Google-Extended", "GoogleOther", "Applebot-Extended", "PerplexityBot", "Perplexity-User", "Amazonbot", "meta-externalagent", "meta-webindexer", "MistralAI-User", "MistralAI-Index", "DuckAssistBot", "cohere-ai", "CCBot", "facebookexternalhit", "LinkedInBot", "Twitterbot"];
const ASPIRATEURS = ["Bytespider", "img2dataset", "Scrapy", "Diffbot", "Timpibot", "ImagesiftBot", "Omgilibot", "PanguBot", "Kangaroo Bot"];
function lireRobots(txt) {
  const groupes = []; let cur = null, derniereUA = false; const sitemaps = [];
  for (let l of txt.split(/\r?\n/)) {
    l = l.replace(/#.*/, "").trim(); if (!l) continue;
    const i = l.indexOf(":"); if (i < 0) continue;
    const k = l.slice(0, i).trim().toLowerCase(), v = l.slice(i + 1).trim();
    if (k === "user-agent") { if (!derniereUA) { cur = { ua: [], regles: [] }; groupes.push(cur); } cur.ua.push(v.toLowerCase()); derniereUA = true; continue; }
    derniereUA = false;
    if (k === "sitemap") sitemaps.push(v);
    else if ((k === "allow" || k === "disallow") && cur) cur.regles.push({ allow: k === "allow", motif: v });
  }
  return { groupes, sitemaps };
}
function autorise(robots, ua, chemin = "/") {
  const nom = ua.toLowerCase();
  let gs = robots.groupes.filter((g) => g.ua.includes(nom));
  if (!gs.length) gs = robots.groupes.filter((g) => g.ua.includes("*"));
  const regles = gs.flatMap((g) => g.regles).filter((r) => r.motif !== "" || !r.allow);
  let meilleur = null;
  for (const r of regles) {
    if (r.motif === "") continue; // « Disallow: » vide = tout permis
    const re = new RegExp("^" + r.motif.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(chemin) && (!meilleur || r.motif.length > meilleur.motif.length || (r.motif.length === meilleur.motif.length && r.allow))) meilleur = r;
  }
  return meilleur ? meilleur.allow : true;
}
const robotsChemin = join(RACINE, "robots.txt");
if (existsSync(robotsChemin)) {
  const robots = lireRobots(readFileSync(robotsChemin, "utf8"));
  check(robots.sitemaps.some((s) => s === `${SITE}/sitemap.xml` || s.startsWith(`${SITE}/`)), "robots.txt : sitemap déclaré sur le domaine", robots.sitemaps.join(", ") || "aucun");
  const refuses = ROBOTS_AUTORISES.filter((u) => !autorise(robots, u, "/"));
  check(refuses.length === 0, "robots.txt : moteurs, aperçus de liens et robots d'IA autorisés sur « / »", refuses.join(", "));
  const ouverts = ASPIRATEURS.filter((u) => autorise(robots, u, "/"));
  check(ouverts.length === 0, "robots.txt : aspirateurs listés refusés (standard commun, section 7)", ouverts.join(", "), false);
} else res("ERREUR", "robots.txt présent", "absent");

// ---------- 3 à 5. Pages HTML ----------
// Fichiers de validation de Google (google<code>.html) et Bing : pas des pages.
const html = fichiers(RACINE).filter((f) => f.endsWith(".html") && !/(^|[\\/])google[0-9a-f]+\.html$/.test(f));
const sansCanon = [], canonHors = [], orphelines = [], jsonKo = [], adresses = [], adressesKo = [], ceyrat = [];
const telephones = new Map();
const pagesSchema = [];
const [rue, cp, ville, pays] = NAP ? NAP.split("|").map((s) => s.trim()) : [];
function parcourir(n, f, vu = new Set()) {
  if (!n || typeof n !== "object" || vu.has(n)) return; vu.add(n);
  if (Array.isArray(n)) { n.forEach((x) => parcourir(x, f, vu)); return; }
  f(n); for (const v of Object.values(n)) parcourir(v, f, vu);
}
for (const f of html) {
  const rel = "/" + relative(RACINE, f).split(sep).join("/");
  const t = readFileSync(f, "utf8");
  if (/ceyrat/i.test(t)) ceyrat.push(rel);
  const robotsMeta = (t.match(/<meta[^>]+name=["']robots["'][^>]*content=["']([^"']+)/i) || [])[1] || "";
  const noindex = /noindex/i.test(robotsMeta) || /http-equiv=["']refresh/i.test(t) || /\/404(\.html)?$/.test(rel);
  const canon = (t.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)/i) || t.match(/<link[^>]+href=["']([^"']+)["'][^>]*rel=["']canonical/i) || [])[1];
  if (!noindex) {
    if (!canon) sansCanon.push(rel);
    else {
      let cu; try { cu = new URL(canon.replace(/&amp;/g, "&")); } catch { canonHors.push(`${rel} -> ${canon}`); }
      if (cu && cu.host !== HOST) canonHors.push(`${rel} -> ${canon}`);
      if (cu && cu.host === HOST && fichierDe(cu.pathname) === f && !urlsSitemap.has(cu.href)) orphelines.push(cu.pathname);
    }
  }
  const blocs = [...t.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const b of blocs) {
    let d; try { d = JSON.parse(b); } catch (e) { jsonKo.push(`${rel} (${e.message.slice(0, 60)})`); continue; }
    parcourir(d, (n) => {
      const types = [].concat(n["@type"] || []);
      if (types.includes("PostalAddress") && n.streetAddress) {
        adresses.push(rel);
        if (NAP && (n.streetAddress !== rue || n.postalCode !== cp || n.addressLocality !== ville || n.addressCountry !== pays))
          adressesKo.push(`${rel} : ${[n.streetAddress, n.postalCode, n.addressLocality, n.addressCountry].join(", ")}`);
      }
      if (typeof n.telephone === "string") telephones.set(n.telephone.replace(/\s/g, ""), rel);
    });
  }
  if (blocs.length && pagesSchema.length < MAX_SCHEMA && !noindex) pagesSchema.push([rel, t]);
}
check(sansCanon.length === 0, `pages indexables : balise canonique présente (${html.length} fichiers HTML)`, court(sansCanon));
check(canonHors.length === 0, `pages : canonique absolue sur ${HOST}`, court(canonHors));
check(orphelines.length === 0, "pages canoniques indexables toutes dans le sitemap", court(orphelines), false);
check(jsonKo.length === 0, "JSON-LD : tous les blocs se lisent", court(jsonKo));
check(ceyrat.length === 0, "jamais l'adresse de Ceyrat (règle absolue)", court(ceyrat));
if (NAP) {
  check(adresses.length > 0, `présence locale : adresse publique dans le JSON-LD (${adresses.length} occurrences)`, "aucune PostalAddress avec rue");
  check(adressesKo.length === 0, `présence locale : adresse identique partout (${rue}, ${cp} ${ville}, ${pays})`, court(adressesKo));
}
check(telephones.size <= 1, "présence locale : un seul numéro de téléphone dans les données structurées", [...telephones.keys()].join(", "));

// ---------- 4 bis. Validation Schema.org et Google (facultative) ----------
if (SCHEMA) {
  const req = createRequire(join(process.cwd(), "package.json"));
  let Validator, Extracteur;
  try { Validator = req("@adobe/structured-data-validator"); Extracteur = req("@marbec/web-auto-extractor"); } catch {}
  if (!Validator || !Extracteur) res("AVERTISSEMENT", "validation Schema.org", "@adobe/structured-data-validator ou @marbec/web-auto-extractor non installé : non vérifié");
  else {
    Validator = Validator.default || Validator; Extracteur = Extracteur.default || Extracteur;
    const v = new Validator(JSON.parse(readFileSync(SCHEMA, "utf8")));
    const errs = [], warns = [];
    for (const [rel, t] of pagesSchema) {
      const issues = await v.validate(new Extracteur({ addLocation: true, embedSource: ["rdfa", "microdata"] }).parse(t));
      for (const i of issues) (i.severity === "ERROR" ? errs : warns).push(`${rel} ${i.issueMessage}`);
    }
    check(errs.length === 0, `Schema.org et Google Rich Results : 0 erreur (${pagesSchema.length} pages)`, court(errs));
    check(warns.length === 0, "Schema.org : 0 avertissement", court(warns), false);
  }
}

console.log(`\n${nOk} OK, ${nErr} erreur(s), ${nWarn} avertissement(s).`);
process.exit(nErr && !AVERTIR ? 1 : 0);
