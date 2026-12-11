// Comité réuni en avance (directeur, 11/12/2026 : « le comité doit se réunir bien avant l'heure de post, sinon il ne pourra jamais
// poster à l'heure, c'est logique ») : le passage de l'heure qui précède prépare le post et réunit le comité ; le post approuvé est
// gardé dans le dépôt et le passage de l'heure prévue le publie tel quel, sans refaire la préparation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const run = readFileSync(path.join(ROOT, 'src/run.mjs'), 'utf8');
const wf = readFileSync(path.join(ROOT, '.github/workflows/teufy-instagram.yml'), 'utf8');

test('run.mjs : « --avance » répond le post de l\'heure suivante, et un post déjà approuvé aujourd\'hui n\'est pas refait', () => {
  assert.match(run, /enAvance = rep !== 'rien' && NOW\.getUTCHours\(\) < choisi && NOW\.getUTCHours\(\) >= choisi - avance && !dejaPrepare\(rep, NOW\)/);
  assert.match(run, /if \(flag\('avance'\)\) rep = enAvance && s \? slotId\(s\) : 'rien';/);
  assert.match(run, /if \(\(etape === 'preparer' \|\| etape === 'tout'\) && !dejaPret\)/);
  // Seulement un post du même jour (heure de Paris), approuvé par le comité.
  assert.match(run, /p\.comite\?\.decision !== 'valide' \|\| !p\.prepare_le\) return ''/);
  assert.match(run, /jourParisDe\(le\) !== jourParisDe\(now\)/);
  // La date de préparation est écrite dans les deux chemins (comité seul, comité qui choisit parmi plusieurs posts).
  assert.match(run, /out\.prepare_le = new Date\(\)\.toISOString\(\);/);
  assert.match(run, /const pub = \{ \.\.\.g\.pub, id, prepare_le: new Date\(\)\.toISOString\(\)/);
});

test('workflow : préparation en avance gardée dans le dépôt, sans publication, images mises en ligne', () => {
  assert.match(wf, /AV=\$\(node src\/run\.mjs auto --quoi --horaire --avance\)/);
  // 6 h avant (directeur, 11/12/2026) : passages horaires dès 9 h UTC, pour que le comité puisse refaire plusieurs essais.
  assert.match(wf, /cron: "7 9-22 \* \* \*"/);
  assert.match(run, /const avance = Number\(config\.instagram\?\.comite_avance_h \?\? 6\);/);
  assert.match(wf, /\[ -n "\$ANTICIPE" \] && PUBLIER=false/);
  assert.match(wf, /continue-on-error: \$\{\{ steps\.choix\.outputs\.anticipe == 'true' \}\}/);
  const etape = wf.slice(wf.indexOf('Garder le post préparé en avance'), wf.indexOf("Garder l'aperçu dans le dépôt"));
  assert.match(etape, /if: steps\.choix\.outputs\.anticipe == 'true'/);
  assert.match(etape, /ls -d media equipe/);
  assert.match(etape, /gh workflow run teufy-pages\.yml/);
});
