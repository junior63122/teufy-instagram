// Veille du 01/01/2027 : réunions « tenues » sans aucun avis (24/12, 28/12, 31/12), jamais reprises.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { reunionNonTenue } from '../src/equipe-robot.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('une réunion sans salle de rédaction ni revue du planning n\'est pas tenue', () => {
  const absente = ['# Réunion d’amélioration', '## Salle de rédaction', '', '## Revue du planning', '', 'Décision : **absent**. comité impossible à réunir (IA indisponible ou réponses invalides)'].join('\n');
  assert.equal(reunionNonTenue(absente), true);
  const tenue = ['## Salle de rédaction', '', '- **Retenue** · Lina (Rédactrice) : « Top techno » (carrousel). ok', '', '## Revue du planning', '', 'Décision : **absent**.'].join('\n');
  assert.equal(reunionNonTenue(tenue), false, 'une salle de rédaction tenue suffit');
  assert.equal(reunionNonTenue('## Revue du planning\n\nDécision : **garder**.'), false);
  assert.equal(reunionNonTenue(''), false);
});

test('le robot reconvoque une réunion non tenue après le compte rendu', () => {
  const run = readFileSync(path.join(ROOT, 'src/run.mjs'), 'utf8');
  assert.match(run, /reprendreReunion\(compteRendu, convocation, NOW\)/);
  const src = readFileSync(path.join(ROOT, 'src/equipe-robot.mjs'), 'utf8');
  assert.match(src, /export function reprendreReunion\([\s\S]{0,200}?reunionNonTenue\(rapport\)[\s\S]{0,120}?return convoquer\(/);
});
