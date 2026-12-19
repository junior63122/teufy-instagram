// Contrôle du 19/12/2026 au soir : réel prêt passé au comité sans ses fiches, révision de légende qui laisse une mention seule
// et un hashtag sans #.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reparerRevision } from '../src/equipe-robot.mjs';

test('révision : hashtag d’origine remis avec son #, mention orpheline retirée', () => {
  const avant = 'Samedi.\n\n1. Soirées DJ, Bandol, 18 h (@villedebandol)\n2. Xmasroc\n\nToutes les soirées : teufyparty.com\n\n#TeufyParty';
  const apres = 'Samedi.\n\nToutes les soirées : teufyparty.com\n\n@villedebandol\nTeufyParty';
  assert.equal(reparerRevision(avant, apres), 'Samedi.\n\nToutes les soirées : teufyparty.com\n\n#TeufyParty');
});

test('révision : une ligne de mentions déjà seule dans l’original est gardée, un hashtag déjà présent n’est pas doublé', () => {
  const avant = 'Ce soir.\n\n@lebaldesfous\n\n#TeufyParty #nice';
  assert.equal(reparerRevision(avant, 'Ce soir, enfin.\n\n@lebaldesfous\n\n#TeufyParty #nice'), 'Ce soir, enfin.\n\n@lebaldesfous\n\n#TeufyParty #nice');
});

test('réel prêt : les fiches de publication.json « soirees » vont au comité', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const reel = run.slice(run.indexOf("existsSync(path.join(src, 'video.mp4'))"), run.indexOf('} else {', run.indexOf("existsSync(path.join(src, 'video.mp4'))")));
  assert.match(reel, /meta\.soirees/);
});

test('Club Sonore du 31/12 : lieu de l’affiche (Playa Chica, Mandelieu), pas Nice', () => {
  const ev = JSON.parse(readFileSync(new URL('../evenements-web.json', import.meta.url), 'utf8')).evenements;
  const e = ev.find((x) => x.url === 'https://www.instagram.com/p/DhBA4IXgjN7/');
  if (!e) return; // soirée passée et sortie du cache
  assert.equal(e.city, 'Mandelieu-la-Napoule');
  assert.match(e.venue, /Playa Chica/);
});

test('grille : un post prêt ou un réel garde sa case dans la rotation des mises', async () => {
  const { misesRecentes, choisirMise, MISES_VRAIES } = await import('../src/photos.mjs');
  // Ordre réel du 16 au 18/12 : libre (bandeau), tekno (affiche), Bal des Fous (post prêt, couverture faite à part).
  const hist = [{ id: 'libre', mise: 'bandeau', photo: 'vraies/plage-2' }, { id: 'tekno', mise: 'affiche', photo: 'vraies/potes-1' }, { id: 'bal', media: '1' }];
  const r = misesRecentes(hist);
  assert.deepEqual(r, ['externe', 'affiche', 'bandeau']);
  assert.notEqual(choisirMise(r, MISES_VRAIES), 'bandeau'); // la case du dessous serait un bandeau
  assert.deepEqual(misesRecentes([...hist, { id: 'retire', mise: 'cadre', photo: 'x', supprime: true }]), r);
});
