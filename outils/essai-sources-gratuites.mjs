// Essai réel des sources gratuites (10/12/2026), en LECTURE SEULE : lit les vraies pages des salles avec les lecteurs de
// src/sources.mjs et affiche combien de soirées à venir chaque source donne, par ville. N'écrit rien (ni contenus/, ni pages).
// Usage : node outils/essai-sources-gratuites.mjs
import { readFileSync } from 'node:fs';
import { LECTEURS_GRATUITS, fetchHtml, dansZoneSite } from '../src/sources.mjs';

const cfg = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
let total = 0;
for (const [source, l] of Object.entries(LECTEURS_GRATUITS)) {
  for (const url of cfg.sources?.[source] || []) {
    try {
      const html = await fetchHtml(url, 2);
      const evs = (await l.soirees(html, url)).filter((e) => dansZoneSite(e, cfg.villes || []));
      const villes = {};
      for (const e of evs) villes[e.city || '?'] = (villes[e.city || '?'] || 0) + 1;
      total += evs.length;
      console.log(`${source} (${url}) : ${l.liens(html)} fiche(s) listée(s), ${evs.length} soirée(s) à venir gardée(s) ; par ville : ${JSON.stringify(villes)}`);
      for (const e of evs) console.log(`   - ${e.start.slice(0, 16)} ${e.name} | ${e.venue}, ${e.city} | ${e.price ?? 'prix ?'} € | ${e.image ? 'affiche' : 'sans affiche'}`);
    } catch (err) { console.log(`${source} (${url}) : ÉCHEC ${err.message}`); }
  }
}
console.log(`Total : ${total} soirée(s) à venir.`);
