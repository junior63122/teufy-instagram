// 16/12/2026 : quatre refus de suite du comité (lieu « à confirmer », « fiche non lue »), relance du passage refusée par GitHub,
// fichiers en conflit qui bloquaient toutes les sauvegardes de fin de passage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lieuAConfirmer } from '../src/repetition.mjs';

test('un lieu « à confirmer » n entre pas dans un post', () => {
  for (const v of ['Nice (lieu à confirmer)', 'Lieu à confirmer (probable club ou espace underground à Nice)', 'Nice (lieu exact à confirmer)', 'Cannes, lieu a definir', 'TBA', 'Secret location'])
    assert.equal(lieuAConfirmer({ venue: v }), true, v);
  for (const v of ['Le Dix-Huit', 'High Club', 'Plage à Antibes', 'La Confiserie']) assert.equal(lieuAConfirmer({ venue: v }), false, v);
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /\.filter\(\(e\) => !lieuAConfirmer\(e\)\)/);
});

test('le comité ne refuse plus pour une relecture pas encore faite ni des styles que la légende ne cite pas', () => {
  const src = readFileSync(new URL('../src/equipe.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /fiche_lue/);
  assert.match(src, /Ne sont PAS des erreurs[^`]*pas_encore_relue/);
  assert.match(src, /refuse si un seul fait ÉCRIT dans la légende/);
});

test('relance du passage : une valeur autorisée de « quoi » ; conflits résolus avant chaque sauvegarde', () => {
  const wf = readFileSync(new URL('../.github/workflows/teufy-instagram.yml', import.meta.url), 'utf8');
  const options = [...wf.matchAll(/^\s+- (.+)$/gm)].map((m) => m[1].trim());
  for (const m of wf.matchAll(/gh workflow run teufy-instagram\.yml[^\n]*-f quoi="([^"]+)"/g)) assert.ok(options.includes(m[1]), `valeur refusée par GitHub : ${m[1]}`);
  const sauvegardes = wf.match(/git config user\.email "teufy-bot@users\.noreply\.github\.com"\n/g).length;
  assert.equal(wf.match(/git config user\.email "teufy-bot@users\.noreply\.github\.com"\n\s+git diff --name-only --diff-filter=U \| xargs -r git checkout HEAD --/g)?.length, sauvegardes);
});

test('un passage en file d attente prend la dernière version du dépôt (post approuvé enregistré entre-temps)', () => {
  const wf = readFileSync(new URL('../.github/workflows/teufy-instagram.yml', import.meta.url), 'utf8');
  const i = wf.indexOf('git pull -q --ff-only origin "${GITHUB_REF_NAME}"');
  assert.ok(i > 0 && i < wf.indexOf('Quelle publication ?'), 'la mise à jour doit précéder le choix de la publication');
});
