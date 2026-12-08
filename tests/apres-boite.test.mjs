// 08/12/2026 (directeur : « je cherchais où manger après Bisous Bisous, pas facile ni intuitif ; 60/100 des événements
// n'ont même pas de photo ») : la fiche d'un club classe d'abord les adresses encore ouvertes à sa fermeture ; une affiche de
// la page même de la soirée est gardée quand sa date est la bonne ; la recherche propose des résultats dès 2 lettres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heureDeSortie, ouvertA, dateDeLaSoiree, photoIllustration } from '../src/site.mjs';

test('heure de sortie du club lue dans ses horaires', () => {
  assert.equal(heureDeSortie('jeu–sam 0h–5h'), 300);
  assert.equal(heureDeSortie('ven-sam 23h-6h'), 360);
  assert.equal(heureDeSortie(''), null);
});

test('encore ouvert à la sortie du club : 2 h 30 non, 4 h oui', () => {
  const sortie = Math.max(0, heureDeSortie('jeu–sam 0h–5h') - 30); // 4 h 30
  assert.equal(ouvertA('lun-dim 11h-2h30', sortie), false); // Steak 'n Shake
  assert.equal(ouvertA('lun-dim 19h-5h', sortie), true);
  assert.equal(ouvertA('lun-dim 2h-20h', sortie), true); // ouvre en pleine nuit
});

test('affiche de la soirée : date lue = date de la soirée (± 1 jour)', () => {
  const e = { start: '2026-12-11T22:00:00+01:00' };
  assert.equal(dateDeLaSoiree(e, { dates: ['2026-12-11'] }), true);
  assert.equal(dateDeLaSoiree(e, { dates: ['2026-12-12'] }), true);
  assert.equal(dateDeLaSoiree(e, { dates: ['2026-11-29'] }), false); // affiche d'une autre date
  assert.equal(dateDeLaSoiree(e, { dates: [] }), false);
});

test('photo d\'ambiance libre de droits, du genre de la soirée, stable', () => {
  const a = photoIllustration({ nom: 'Hard Techno Night', jour: '2026-12-12', techno: true });
  assert.match(a, /^site\/ambiance\/techno-\d+\.jpg$/);
  assert.equal(photoIllustration({ nom: 'Hard Techno Night', jour: '2026-12-12', techno: true }), a);
  assert.match(photoIllustration({ nom: 'Soirée Latino', jour: '2026-12-12', genres: 'Latino' }), /^site\/ambiance\/(foule|fetes)-\d+\.jpg$/);
});

test('recherche : suggestions dès 2 lettres, raccourci « manger après la boîte »', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /suggestions\(c\)/);
  assert.match(app, /q\.length < 2/);
  assert.match(app, /manger-tard\//);
  assert.match(app, /#manger/);
});
