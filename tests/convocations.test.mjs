// Réunions extraordinaires (directeur, 11/12/2026 : « le comité est indépendant ; c'est censé être une vraie entreprise »).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { convocationDue } from '../src/equipe-robot.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('une convocation due est tenue au passage suivant, quel que soit le jour', () => {
  const run = readFileSync(path.join(ROOT, 'src/run.mjs'), 'utf8');
  assert.match(run, /process\.argv\.includes\('--si-lundi'\) && !convocation && \(!lundi/);
  assert.match(run, /if \(convocation\) marquerConvocationTenue\(convocation\.id, NOW\);/);
  const l = JSON.parse(readFileSync(path.join(ROOT, 'equipe/convocations.json'), 'utf8'));
  for (const c of l) { assert.ok(c.id && c.le && c.motif && Array.isArray(c.ordre_du_jour)); if (!c.tenue_le) assert.equal(convocationDue(new Date(Date.parse(c.le) + 60e3))?.id, l.find((x) => !x.tenue_le && Date.parse(x.le) <= Date.parse(c.le) + 60e3).id); }
});

test('le comité se convoque lui-même sur un point urgent ; pas de seconde évaluation RH en réunion extraordinaire', () => {
  const src = readFileSync(path.join(ROOT, 'src/equipe-robot.mjs'), 'utf8');
  assert.match(src, /if \(urgents\.length\) convoquer\(/);
  assert.match(src, /const rh = convocation \? \[\] : decisionsRH\(/);
});

test('la salle de rédaction reçoit la concurrence (formats, accroches, comptes comparables)', async () => {
  const { resumeConcurrence } = await import('../src/equipe-robot.mjs');
  const r = resumeConcurrence();
  if (r) { assert.ok(r.formats); assert.ok(Array.isArray(r.meilleures_accroches)); }
  const src = readFileSync(path.join(ROOT, 'src/equipe-robot.mjs'), 'utf8');
  assert.match(src, /concurrence: resumeConcurrence\(\)/);
});

test('réunion d\'amélioration tenue par le comité de lui-même chaque jeudi, une fois', async () => {
  const { reunionReguliereDue } = await import('../src/equipe-robot.mjs');
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const d = mkdtempSync(path.join(tmpdir(), 'reu-'));
  assert.equal(reunionReguliereDue(new Date('2026-12-16T10:00:00Z'), d), null, 'mercredi : rien');
  const r = reunionReguliereDue(new Date('2026-12-17T10:00:00Z'), d);
  assert.equal(r?.id, 'amelioration');
  assert.ok(r.ordre_du_jour.length >= 3);
  mkdirSync(path.join(d, 'reunions')); writeFileSync(path.join(d, 'reunions', '2026-12-17-amelioration.md'), 'x');
  assert.equal(reunionReguliereDue(new Date('2026-12-17T15:00:00Z'), d), null, 'déjà tenue ce jeudi');
});
