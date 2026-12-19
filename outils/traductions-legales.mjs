#!/usr/bin/env node
// Recopie dans le cache contenus/traductions.json les traductions des pages juridiques écrites à la main dans
// src/site-legal.mjs (refonte du 19/12/2026, aucune IA). À relancer après toute modification d'une page juridique.
// Usage : node outils/traductions-legales.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toutesTraductions, LANGUES_LEGALES } from '../src/site-legal.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FICHIER = path.join(ROOT, 'contenus', 'traductions.json');
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const config = JSON.parse(readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const cache = JSON.parse(readFileSync(FICHIER, 'utf8'));
let n = 0;
// La configuration réelle du site, et une configuration vide (les tests construisent aussi les pages ainsi).
for (const T of [{ ...(config.site || {}) }, {}]) {
  for (const [fr, tr] of toutesTraductions(T, config.compte || '@teufy_official')) {
    for (const l of LANGUES_LEGALES) {
      if (!tr?.[l]) throw new Error(`traduction ${l} absente : ${fr.slice(0, 60)}`);
      const k = `${l}|${h(fr)}`;
      if (cache[k] !== tr[l]) { cache[k] = tr[l]; n++; }
    }
  }
}
writeFileSync(FICHIER, JSON.stringify(cache, null, 1) + '\n');
console.log(`${n} traductions juridiques écrites dans contenus/traductions.json`);
