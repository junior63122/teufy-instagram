// Directeur, 16/12/2026 : « si le comité ne valide pas un post, ça doit être une urgence ; il faut ultra rapidement un autre post
// avec les modifs, pour qu'en 10-15 min au plus il valide le post ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { correctionsDuComite, revisionSure, reviserLegende } from '../src/equipe-robot.mjs';
import { dossierPost } from '../src/equipe.mjs';

test('corrections du comité : rédaction, direction, journaliste et avis, sans doublon', () => {
  const d = { redaction: { corrections: ['Retirer « techno » : absent de la fiche'] }, direction: { corrections: ['Accroche plus directe', 'retirer « techno » : absent de la fiche'] },
    faits: { erreurs: ['Prix de la soirée 2 non sourcé'] }, avis: [{ verdict: 'refuser', amelioration: 'Mettre le lieu dès la première ligne' }, { verdict: 'publier', amelioration: 'rien' }, { erreur: 'x' }] };
  assert.deepEqual(correctionsDuComite(d), ['Retirer « techno » : absent de la fiche', 'Accroche plus directe', 'Prix de la soirée 2 non sourcé', 'Mettre le lieu dès la première ligne']);
  assert.deepEqual(correctionsDuComite({}), []);
});

test('une révision ne peut ajouter aucun nombre (date, heure, prix)', () => {
  const avant = 'Ven 18 déc · Roller Disco @ Frigo 16 · 18h00 · gratuit';
  assert.equal(revisionSure(avant, 'Vendredi 18 déc, Roller Disco au Frigo 16, dès 18h00, gratuit'), true);
  assert.equal(revisionSure(avant, 'Ven 18 déc · Roller Disco @ Frigo 16 · 18h00 · 10 €'), false);
  assert.equal(revisionSure(avant, 'Sam 19 déc · Roller Disco @ Frigo 16'), false);
  assert.equal(revisionSure(avant, ''), false);
});

test('légende réécrite selon les corrections ; refusée si elle invente', async () => {
  const pub = { legende: 'Ven 18 déc · Roller Disco @ Frigo 16 (techno) · 18h00 · gratuit' };
  const bonne = async () => ({ legende: 'Ven 18 déc · Roller Disco @ Frigo 16 · 18h00 · gratuit' });
  const r = await reviserLegende(pub, ['Retirer « techno »'], { config: {}, ia: bonne });
  assert.match(r, /^Ven 18 déc · Roller Disco @ Frigo 16 · 18h00 · gratuit/); // nettoyée (appel au partage ajouté s'il manque)
  assert.doesNotMatch(r, /techno/);
  const invente = async () => ({ legende: 'Ven 18 déc · Roller Disco @ Frigo 16 · 18h00 · 5 €' });
  assert.equal(await reviserLegende(pub, ['Donner le prix'], { config: {}, ia: invente }), null);
  const panne = async () => { throw new Error('IA indisponible'); };
  assert.equal(await reviserLegende(pub, ['x'], { config: {}, ia: panne }), null);
  assert.equal(await reviserLegende(pub, [], { config: {}, ia: bonne }), null);
});

test('le comité voit les corrections demandées au tour précédent', () => {
  const d = dossierPost({ type: 'bonplan', legende: 'x', corrections_appliquees: ['Accroche plus directe'] }, { relecture: {} });
  assert.deepEqual(d.corrections_demandees_au_tour_precedent, ['Accroche plus directe']);
  assert.equal('corrections_demandees_au_tour_precedent' in dossierPost({ type: 'bonplan', legende: 'x' }, { relecture: {} }), false);
});

test('boucle d urgence sans limite de tours, relance immédiate du passage, nouveau post et post corrigé', () => {
  const src = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(src, /!res\.gagnant && Date\.now\(\) < finPassage/);
  assert.match(src, /relancer-comite/);
  assert.doesNotMatch(src, /urgence_tours/);
  assert.match(src, /reviserLegende\(c\.pub, r\.corrections/);
  assert.match(src, /res = await examiner\(nouveaux\)/);
  const wf = readFileSync(new URL('../.github/workflows/teufy-instagram.yml', import.meta.url), 'utf8');
  assert.match(wf, /hashFiles\('out\/relancer-comite'\)/);
  assert.match(wf, /gh workflow run teufy-instagram\.yml[^\n]*quoi="horaire \(déclencheur externe/);
});
