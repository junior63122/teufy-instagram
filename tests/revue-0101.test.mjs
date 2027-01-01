// Revue de croissance du 01/01/2027 : titres du week-end et relevé des concurrents sans comptes aux likes masqués.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titresListe } from '../src/titres.mjs';
import { postsComparables, engagementRelatif, likesMasques, REL_MAX } from '../src/tendances.mjs';

test('titres du week-end : plus de « Où sortir ce week-end », « N sorties qu\'on valide » à la place', () => {
  const T = titresListe('commercial', { cle: 'weekend', label: 'ce week-end' }, 8);
  assert.ok(!T.some((t) => /Où sortir \[ce week-end\]/.test(t)));
  assert.equal(T[0], "8 sorties qu'on [valide]");
  assert.equal(T.length, 3);
});

test('titres des autres périodes inchangés', () => {
  assert.deepEqual(titresListe('commercial', { cle: 'semaine' }, 6), ['Où sortir [cette semaine]', 'Ta semaine est [réglée]', '6 soirées à ne pas [rater]']);
  assert.deepEqual(titresListe('techno', { cle: 'mois', mois: 'janvier' }, 5), ['La techno en [janvier]', 'Les dates techno de [janvier]', '5 soirées techno en [janvier]']);
  assert.deepEqual(titresListe('tekno', { cle: 'weekend' }, 4), ['Édition [Tekno]', 'Spécial [underground]', 'Ça tape [fort]']);
});

test('comptes aux likes masqués écartés des moyennes des concurrents', () => {
  const masque = { abonnes: 50000, posts: [{ format: 'image', likes: 0, comm: 0 }, { format: 'image', likes: 0, comm: 0 }, { format: 'image', likes: 900, comm: 5 }] };
  const club = { abonnes: 2000, posts: [{ format: 'reel', likes: 40, comm: 1 }, { format: 'carrousel', likes: 20, comm: 0 }, { format: 'image', likes: 30, comm: 0 }] };
  assert.equal(likesMasques(masque.posts), true);
  assert.equal(likesMasques(club.posts), false);
  const p = postsComparables({ masque, club });
  assert.equal(p.length, 3);
  assert.ok(p.every((x) => x.handle === 'club'));
});

test('un post viral pèse au plus REL_MAX fois la médiane de son compte', () => {
  const l = engagementRelatif([{ eng: 0.01 }, { eng: 0.01 }, { eng: 5 }]);
  assert.equal(l[2].rel, REL_MAX);
  assert.equal(l[0].rel, 1);
  const zero = engagementRelatif([{ eng: 0 }, { eng: 0 }, { eng: 0.2 }]);
  assert.ok(zero.every((x) => Number.isFinite(x.rel) && x.rel <= REL_MAX));
});
