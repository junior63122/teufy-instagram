// Collaboration demandée par le directeur sur un post prêt (11/12/2026, La Grande Vadrouille) : exception à la règle du 08/12
// (« plus aucune invitation en collaboration »). Elle ne part que si le post prêt porte la phrase du directeur
// (`collabs_directeur`) et seulement vers des comptes vérifiés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const verifies = JSON.parse(readFileSync(path.join(ROOT, 'contenus/comptes-verifies.json'), 'utf8'));
const okCompte = (c) => { const v = verifies[c] ?? verifies.comptes?.[c]; return v && v.ok === true; };

test('posts prêts : une collaboration exige la phrase du directeur et un compte vérifié', () => {
  const dir = path.join(ROOT, 'media/posts-prets');
  for (const d of readdirSync(dir)) {
    const f = path.join(dir, d, 'publication.json');
    if (!existsSync(f)) continue;
    const p = JSON.parse(readFileSync(f, 'utf8'));
    if (!Array.isArray(p.collabs) || !p.collabs.length) continue;
    assert.ok(String(p.collabs_directeur || '').length > 10, `${d} : collaboration sans accord écrit du directeur`);
    assert.ok(p.collabs.length <= 3, `${d} : 3 collaborateurs au plus`);
    for (const c of p.collabs) assert.ok(okCompte(c), `${d} : compte non vérifié ${c}`);
  }
});

test('run.mjs : collaboration seulement si actif ou post prêt avec accord du directeur', () => {
  const src = readFileSync(path.join(ROOT, 'src/run.mjs'), 'utf8');
  assert.match(src, /collabs: config\.collaborations\?\.actif \|\| \(p\.type === 'pret' && p\.collabs_directeur\) \? p\.collabs : \[\]/);
  assert.match(src, /meta\.collabs_directeur \? \{ collabs: meta\.collabs\.slice\(0, 3\)/);
});

test('extra « premier » sans remplacement : passe en tête à son heure, le post du jour reste (11/12/2026)', () => {
  const src = readFileSync(path.join(ROOT, 'src/run.mjs'), 'utf8');
  assert.match(src, /x\.premier \? \{ type: x\.type, variante: x\.variante \|\| undefined, premier: true, \.\.\.\(x\.heure_utc != null/);
  assert.match(src, /const tete = extras\.filter\(\(x\) => x\.premier\);\n  if \(tete\.length\) \{ for \(const c of base\) c\.second = true; return \[\.\.\.tete, \.\.\.base/);
});

test('post prêt : la fiche de la soirée (publication.json « soirees ») va au comité avec sa description (11/12/2026)', async () => {
  const src = readFileSync(path.join(ROOT, 'src/run.mjs'), 'utf8');
  assert.match(src, /Array\.isArray\(meta\.soirees\) && meta\.soirees\.length \? \{ soirees: meta\.soirees \}/);
  const { dossierPost } = await import('../src/equipe.mjs');
  const p = JSON.parse(readFileSync(path.join(ROOT, 'media/posts-prets/2026-12-11-grande-vadrouille/publication.json'), 'utf8'));
  const d = dossierPost({ type: 'pret', soirees: p.soirees, legende: 'x' }, { relecture: {} });
  assert.equal(d.soirees.length, 1);
  assert.match(d.soirees[0].lieu, /Marché Forville, Cannes/);
  assert.match(d.soirees[0].description_de_la_fiche, /kefta marocaine/);
  assert.ok(d.soirees[0].fin);
});

test('post prêt : les collaborations demandées par le directeur ne sont pas écrasées par celles des soirées (11/12/2026)', async () => {
  const { readFile } = await import('node:fs/promises');
  const run = await readFile(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /pub\.images\?\.length > 1 && !pub\.collabs_directeur\) \{ pub\.collabs = comptesCollab/);
});
