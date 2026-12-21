// Veille hebdomadaire du 21/12/2026 : `outils/revue-visuelle.cjs` ne se lançait plus depuis la fusion du 14/12
// (« SyntaxError: missing ) after argument list ») et aucun test ne l'a vu, car les tests ne font que lire ce fichier
// comme du texte. Chaque script des robots et des outils doit au moins être du JavaScript valide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DOSSIERS = ['src', 'outils'];

test('scripts de src/ et outils/ : syntaxe valide (node --check)', () => {
  const fichiers = DOSSIERS.flatMap((d) => readdirSync(path.join(ROOT, d)).filter((f) => /\.(c|m)?js$/.test(f)).map((f) => path.join(d, f)));
  assert.ok(fichiers.length > 20, 'scripts introuvables');
  const fautes = [];
  for (const f of fichiers) {
    const r = spawnSync(process.execPath, ['--check', f], { cwd: ROOT, encoding: 'utf8' });
    if (r.status !== 0) fautes.push(`${f} : ${(r.stderr || '').split('\n').find((l) => /Error/.test(l)) || 'erreur'}`);
  }
  assert.deepEqual(fautes, []);
});

test('le contrôle de syntaxe détecte bien une erreur (anomalie injectée)', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'syntaxe-'));
  const f = path.join(dir, 'faux.cjs');
  writeFileSync(f, "x(() => a(); b());\n"); // l'erreur du 14/12 : deux instructions dans une flèche sans accolades
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  rmSync(dir, { recursive: true, force: true });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /SyntaxError/);
});
