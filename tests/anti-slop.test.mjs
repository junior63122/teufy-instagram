// 28/12/2026 : contrôle « zéro IA » des pages publiées (outils/anti-slop.mjs, règles dans tests/anti-slop.json).
// Règle du directeur du 19/11/2026 : « pas d'emoji bizarre, ça fait IA ». Aucune page ni feuille de style publiée ne doit
// contenir d'emoji en couleur ; les citations reprises mot pour mot (bio d'artiste en <blockquote>) ne sont pas jugées.
// Le contrôle lit seulement les fichiers : aucun réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const lancer = (...a) => {
  try { return { code: 0, out: execFileSync('node', ['outils/anti-slop.mjs', ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }) }; }
  catch (e) { return { code: e.status ?? 1, out: String(e.stdout || e.message) }; }
};

test('anti-slop : repère un emoji, ignore une citation et un pictogramme en texte', () => {
  const d = mkdtempSync(join(tmpdir(), 'anti-slop-'));
  writeFileSync(join(d, 'mauvais.html'), '<p>Ce soir &#x1F525; la fête</p>');
  writeFileSync(join(d, 'bon.html'), '<button>♥ Favoris</button><blockquote>« DJ 🇫🇷 »</blockquote>');
  assert.equal(lancer('--config=tests/anti-slop.json', join(d, 'mauvais.html')).code, 1);
  assert.equal(lancer('--config=tests/anti-slop.json', join(d, 'bon.html')).code, 0);
});

test('pages publiées et site/ : aucun emoji', () => {
  const r = lancer('--config=tests/anti-slop.json');
  assert.equal(r.code, 0, r.out.split('\n').filter((l) => l.trim()).slice(0, 30).join('\n'));
});
