// Refonte juridique du 19/12/2026 (fondateur : « de vraies mentions légales, politique de confidentialité, cite les
// articles légaux, sois vraiment complet ; aucun « à compléter » »). Ce test bloque : un trou visible, un identifiant
// inventé ou interdit, une langue oubliée, et une politique de confidentialité qui ne suit plus le code du site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PAGES_LEGALES, NOMS_LEGAUX, LANGUES_LEGALES, toutesTraductions } from '../src/site-legal.mjs';
import { traductionValable } from '../src/site.mjs';
import { TRAD_FIXES } from '../src/site-langues.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const CONFIG = JSON.parse(lire('config.json'));
const T = { ...CONFIG.site };
const TR = JSON.parse(lire('contenus/traductions.json'));
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const pages = Object.fromEntries(Object.entries(PAGES_LEGALES).map(([k, f]) => [k, f(T, '@teufy_official')]));
const textes = (C) => [C.titre, C.h1, C.desc, ...C.blocs.flatMap(([t, ps]) => [t, ...ps])];
const tout = Object.values(pages).flatMap(textes);
const toutesLangues = [...tout, ...tout.flatMap((x) => LANGUES_LEGALES.map((l) => TRAD_FIXES[x]?.[l] || ''))].join('\n');

test('pages juridiques : cinq pages, dont le règlement des concours, toutes reliées entre elles', () => {
  assert.deepEqual(Object.keys(PAGES_LEGALES), ['mentions-legales', 'cgu', 'cgv', 'confidentialite', 'reglement-concours']);
  assert.deepEqual(Object.keys(NOMS_LEGAUX), Object.keys(PAGES_LEGALES));
  for (const [k, C] of Object.entries(pages)) assert.ok(C.blocs.length > 6, `${k} : sommaire attendu`);
});

test('pages juridiques : aucun trou visible ni valeur inventée, dans aucune langue', () => {
  assert.doesNotMatch(toutesLangues, /compl[ée]ter/i);
  assert.doesNotMatch(toutesLangues, /\bTODO\b|\bXXX\b|\[\s*\]|\bundefined\b|\bnull\b|\{[a-z]+\}|\bNaN\b/);
  // Interdits de la source de vérité : adresse et ville de l'ancienne structure, numéros non publiés.
  assert.doesNotMatch(toutesLangues, /Ceyrat|Clermont|Pinsons|63122|897 ?422 ?879|SIREN|SIRET|\bRCI\b|capital social|share capital/i);
  // Style du site : ni emoji, ni tiret cadratin ; point médian nulle part, titres d'onglet compris depuis le 26/12/2026 (« … | Teufy »).
  assert.doesNotMatch(toutesLangues, /\p{Extended_Pictographic}|—/u);
  for (const x of tout.filter((y) => !Object.values(pages).some((C) => C.titre === y))) assert.doesNotMatch(x, /·/, x.slice(0, 50));
});

test('pages juridiques : chaque texte est traduit dans les cinq langues (TRAD_FIXES et cache), en arabe standard', () => {
  for (const [fr, tr] of toutesTraductions(T, '@teufy_official')) for (const l of LANGUES_LEGALES) {
    assert.ok(tr?.[l], `${l} : ${fr.slice(0, 50)}`);
    if (fr.length > 20) assert.equal(traductionValable(l, fr, tr[l]), true, `${l} : ${fr.slice(0, 50)}`);
    assert.equal(TR[`${l}|${h(fr)}`], tr[l], `cache ${l} : ${fr.slice(0, 50)} (lancer node outils/traductions-legales.mjs)`);
  }
});

test('mentions légales : éditeur, directeur de la publication, hébergeur et textes cités', () => {
  const m = textes(pages['mentions-legales']).join('\n');
  assert.match(m, /édité par Teufy, société privée monégasque, Monaco, créée en mars 2021/);
  assert.match(m, /Directeur de la publication : Junior William Joyant/);
  assert.match(m, /GitHub, Inc\., 88 Colin P\. Kelly Jr\. Street, San Francisco, CA 94107/);
  for (const re of [/article 33 de la loi monégasque n° 1\.383 du 2 août 2011/, /article 1-1 de la loi n° 2004-575 du 21 juin 2004/, /loi monégasque n° 491 du 24 novembre 1948/,
    /L111-1 et L122-4/, /L341-1 et L342-1/, /L335-2/, /article 9 du Code civil/, /droit de réponse/]) assert.match(m, re, String(re));
  assert.match(m, new RegExp(CONFIG.site.email.replace('.', '\\.')));
});

test('confidentialité : textes, droits, autorités et inventaire du stockage conforme au code du site', () => {
  const c = textes(pages.confidentialite).join('\n');
  for (const re of [/loi monégasque n° 1\.565 du 3 décembre 2024/, /règlement \(UE\) 2016\/679/, /directive 2002\/58\/CE/, /article 82 de la loi n° 78-17/,
    /délibérations n° 2020-091 et n° 2020-092/, /APDP ; article 39 de la loi n° 1\.565/, /CNIL/, /articles 7 et 15 à 21 du RGPD/, /articles 33 et 34 du RGPD/, /article 14 du RGPD/,
    /GoatCounter/, /OpenFreeMap/, /Stripe/, /Brevo/, /GitHub/, /Meta Platforms Ireland/, /Data Privacy Framework/, /3 ans/]) assert.match(c, re, String(re));
  // Chaque clé de stockage du navigateur utilisée par site/app.js est annoncée dans la politique (et rien d'autre).
  const app = lire('site/app.js');
  const cles = new Set([...app.matchAll(/(?:localStorage|sessionStorage|stockLocal|stockSession|ls|ss)\??\.(?:getItem|setItem|removeItem)\(\s*'(teufy-[a-z-]+)/g)].map((x) => x[1]));
  for (const m of app.matchAll(/const CLE_[A-Z_]+ = [`'](teufy-[a-z-]+)/g)) cles.add(m[1]);
  for (const m of app.matchAll(/ecrire\(stock(?:Local|Session), '(teufy-[a-z-]+)'/g)) cles.add(m[1]);
  cles.delete('teufy-jc'); // ancienne clé, seulement effacée (jamais écrite)
  assert.ok(cles.size >= 8, [...cles].join(', '));
  for (const k of cles) assert.match(c, new RegExp(`\\b${k}\\b`), `clé ${k} absente de la politique`);
  assert.doesNotMatch(app, /document\.cookie/, 'un cookie impose de mettre à jour la politique et un bandeau de consentement');
  // Seuls tiers chargés par les pages (CSP) : GoatCounter et OpenFreeMap, tous deux décrits.
  const csp = lire('src/site.mjs').match(/connect-src[^;]*;/)[0] + lire('src/site.mjs').match(/img-src[^;]*;/)[0];
  for (const hote of csp.match(/https:\/\/[a-z0-9.-]+/g)) assert.ok(/goatcounter|openfreemap/.test(hote), `tiers non décrit : ${hote}`);
});

test('CGV et concours : rétractation, clients professionnels, loteries, 18 ans, faux comptes', () => {
  const v = textes(pages.cgv).join('\n'), r = textes(pages['reglement-concours']).join('\n');
  for (const re of [/L221-28, 12°/, /directive 2011\/83\/UE/, /L221-18/, /L221-28, 1°/, /réservées aux professionnels/, /La commission de Teufy sur les billets/, /Stripe/, /sans engagement/, /montant payé pour la prestation/]) assert.match(v, re, String(re));
  for (const re of [/gratuits et sans obligation d'achat/, /article L121-20 du Code de la consommation/, /18 ans ou plus/, /ni organisés, ni parrainés, ni gérés par Instagram/, /Teufy ne demande jamais de paiement/, /30 jours/]) assert.match(r, re, String(re));
});
