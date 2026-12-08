// Garde-fou du 08/12/2026 : le robot du site ne doit plus perdre des traductions ajoutées en même temps ailleurs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fusionner } from '../outils/fusion-json.mjs';

test('fusion : les ajouts des deux côtés sont gardés, B gagne en cas de double changement', () => {
  const O = { a: 1, b: 2, c: 3 };
  const A = { a: 1, b: 20, c: 3, x: 'ajout A' };
  const B = { a: 10, b: 21, y: 'ajout B' };
  assert.deepEqual(fusionner(O, A, B), { a: 10, b: 21, x: 'ajout A', y: 'ajout B' });
});

test('fusion : une clé retirée par un côté sans changement de l’autre reste retirée', () => {
  assert.deepEqual(fusionner({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 2 }), { a: 1 });
});

test('fusion réelle : git rebase garde les traductions des deux branches', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'fusion-'));
  const git = (...a) => execFileSync('git', a, { cwd: d, encoding: 'utf8' });
  const f = path.join(d, 'traductions.json');
  const pilote = path.resolve('outils/fusion-json.mjs');
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@t'); git('config', 'user.name', 't');
  git('config', 'merge.json3.driver', `node ${pilote} %O %A %B`);
  writeFileSync(path.join(d, '.gitattributes'), 'traductions.json merge=json3\n');
  const ecrit = (o) => writeFileSync(f, JSON.stringify(o, null, 1) + '\n');
  ecrit({ 'en|aaa': 'A', 'en|ccc': 'C' });
  git('add', '.'); git('commit', '-qm', 'base');
  git('checkout', '-qb', 'robot');
  ecrit({ 'en|aaa': 'A', 'en|bbb': 'robot', 'en|ccc': 'C' });
  git('commit', '-qam', 'robot');
  git('checkout', '-q', 'main');
  ecrit({ 'en|aaa': 'A', 'en|abb': 'humain', 'en|ccc': 'C' });
  git('commit', '-qam', 'humain');
  git('checkout', '-q', 'robot');
  git('rebase', '-q', '-X', 'theirs', 'main');
  const r = JSON.parse(readFileSync(f, 'utf8'));
  assert.equal(r['en|abb'], 'humain');
  assert.equal(r['en|bbb'], 'robot');
});

test('fusion : déclarée dans .gitattributes et activée avant chaque rebase des workflows', () => {
  assert.match(readFileSync('.gitattributes', 'utf8'), /contenus\/traductions\.json merge=json3/);
  for (const w of ['teufy-site.yml', 'teufy-veille.yml', 'teufy-instagram.yml', 'teufy-pages.yml']) {
    const t = readFileSync(path.join('.github/workflows', w), 'utf8');
    const rebases = t.split('\n').filter((l) => l.includes('pull --rebase'));
    for (const l of rebases) assert.match(l, /merge\.json3\.driver/, `${w} : ${l.trim()}`);
  }
});
