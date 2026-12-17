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
  assert.match(run, /\.filter\(\(e\) => !lieuAConfirmer\(e\)(?: && !estConcertAssis\(e\))?\)/);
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

test('refus pour une tournure : la légende est corrigée et relue dans le même tour, puis c est elle qui part', async () => {
  const { comiteChoisir } = await import('../src/equipe-robot.mjs');
  const appels = [];
  const examiner = async (pub, dir, { base } = {}) => {
    appels.push({ legende: pub.legende, rapide: !!base });
    return /menu spécial/.test(pub.legende)
      ? { decision: 'refuse', motif: 'faits non vérifiés : « menu spécial » absent de la fiche', faits: { erreurs: ['Retirer « menu spécial », absent de la fiche'] }, votes: { publier: 0, corriger: 15, refuser: 3 }, avis: [] }
      : { decision: 'valide', motif: 'ok', votes: { publier: 0, corriger: 15, refuser: 3 }, avis: [] };
  };
  const reviser = async (pub, corrections) => (corrections.length ? pub.legende.replace(' avec menu spécial', '') : null);
  const r = await comiteChoisir([{ id: 'libre', pub: { id: 'libre', titre: 'Nouvel An', legende: 'Le Grand Réveillon avec menu spécial, 55 €' }, dir: '/tmp' }], { config: {}, examiner, reviser, journal: null });
  assert.equal(appels.length, 2);
  assert.deepEqual(appels.map((a) => a.rapide), [false, true], 'la relecture est rapide (avis repris), pas une nouvelle réunion');
  assert.equal(r.gagnant?.id, 'libre');
  assert.equal(r.gagnant.legende_corrigee, 'Le Grand Réveillon, 55 €');
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /if \(res\.gagnant\.legende_corrigee\) \{ g\.pub = \{ \.\.\.g\.pub, legende: res\.gagnant\.legende_corrigee/);
});

test('une soirée contredite par sa source n est jamais corrigée dans le tour', async () => {
  const { comiteChoisir } = await import('../src/equipe-robot.mjs');
  let n = 0;
  const examiner = async () => { n++; return { decision: 'refuse', relecture_refus: true, motif: 'relecture', faits: { erreurs: ['date fausse'] }, avis: [] }; };
  const r = await comiteChoisir([{ id: 'x', pub: { id: 'x', legende: 'texte' }, dir: '/tmp' }], { config: {}, examiner, reviser: async () => 'autre', journal: null });
  assert.equal(n, 1); assert.equal(r.gagnant, null);
});

test('relecture rapide : les avis et le débat du premier examen sont repris, sans nouvelle réunion', async () => {
  const { deliberer } = await import('../src/equipe.mjs');
  const src = readFileSync(new URL('../src/equipe.mjs', import.meta.url), 'utf8');
  assert.match(src, /for \(let i = 0; !base\?\.avis\?\.length && i < membres\.length; i \+= 4\)/);
  assert.equal(typeof deliberer, 'function');
});
