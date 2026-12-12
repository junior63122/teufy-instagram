// Décisions du comité marketing du 11/12/2026 (personnages simulés), appliquées par Claude.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { clesAffiche, copieAffiche } from '../src/site.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('affiches expirées : la copie vérifiée de la MÊME soirée est retrouvée, même si le lien de l\'image a changé', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'aff-'));
  writeFileSync(path.join(d, 'abcdef012345.jpg'), 'x');
  const e = { name: 'Ref Session #18', start: '2026-12-12T23:00:00+01:00', url: 'https://shotgun.live/events/ref-18', image: 'https://scontent.cdninstagram.com/v/nouveau-lien.jpg?oe=1' };
  const index = Object.fromEntries(clesAffiche({ ...e, image: 'https://scontent.cdninstagram.com/v/ancien-lien.jpg?oe=0' }).map((k) => [k, 'abcdef012345.jpg']));
  assert.equal(copieAffiche(e, { index, dossier: d }), path.join(d, 'abcdef012345.jpg'));
  // Autre soirée (autre date) : jamais la copie d'une autre soirée.
  assert.equal(copieAffiche({ ...e, start: '2026-12-19T23:00:00+01:00' }, { index, dossier: d }), '');
  // Nom de fichier inattendu dans l'index : ignoré.
  assert.equal(copieAffiche(e, { index: { [clesAffiche(e)[0]]: '../../etc/passwd' }, dossier: d }), '');
});

test('cartes de Noël, du réveillon et du Nouvel An retirées ; rythme des concours noté', () => {
  const c = JSON.parse(readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
  for (const id of ['noel', 'reveillon', 'nouvelan']) assert.equal(c.fetes.liste.find((x) => x.id === id).actif, false);
  assert.match(c._concours_rythme, /deux semaines/);
  const run = readFileSync(path.join(ROOT, 'src/run.mjs'), 'utf8');
  assert.match(run, /x\.date === jour && x\.actif !== false/);
  assert.match(run, /if \(!existsSync\(f\)\) f = copieAffiche\(e\);/);
});
