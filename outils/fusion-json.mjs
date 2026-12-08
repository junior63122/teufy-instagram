#!/usr/bin/env node
// Pilote de fusion git pour les caches JSON plats (contenus/traductions.json) : fusion clé par clé à trois voies.
// Pourquoi (08/12/2026) : quand le robot du site et une autre modification ajoutaient des traductions en même temps,
// « git pull --rebase -X theirs » réglait le conflit en gardant un seul des deux côtés et 65 traductions ont disparu.
// Ici : une clé ajoutée d'un côté est toujours gardée ; une clé changée d'un seul côté prend ce changement ;
// changée des deux côtés : le côté B (le commit rejoué, comme -X theirs) l'emporte. Fichier illisible : échec (git signale le conflit).
// Utilisation (déclarée dans .gitattributes, activée dans les workflows) :
//   git config merge.json3.driver "node outils/fusion-json.mjs %O %A %B"
import { readFileSync, writeFileSync } from 'node:fs';

export function fusionner(O, A, B) {
  const res = {};
  const cles = new Set([...Object.keys(A), ...Object.keys(B)]);
  const egal = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  for (const k of cles) {
    const dansA = k in A, dansB = k in B, dansO = k in O;
    if (dansA && dansB) res[k] = egal(A[k], O[k]) ? B[k] : (egal(B[k], O[k]) ? A[k] : B[k]);
    else if (dansA) { if (!(dansO && egal(A[k], O[k]))) res[k] = A[k]; } // retirée par B sans changement de A : reste retirée
    else if (!(dansO && egal(B[k], O[k]))) res[k] = B[k];
  }
  return res;
}

const retrait = (txt) => { const m = txt.match(/\n( +)"/); return m ? m[1].length : 2; };

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [fO, fA, fB] = process.argv.slice(2);
  try {
    const tA = readFileSync(fA, 'utf8');
    const lit = (f) => { try { return JSON.parse(readFileSync(f, 'utf8') || '{}'); } catch { return null; } };
    const O = lit(fO) || {}, A = JSON.parse(tA), B = lit(fB);
    if (!B || typeof A !== 'object' || Array.isArray(A) || typeof B !== 'object' || Array.isArray(B)) process.exit(1);
    writeFileSync(fA, JSON.stringify(fusionner(O, A, B), null, retrait(tA)) + '\n');
  } catch { process.exit(1); }
}
