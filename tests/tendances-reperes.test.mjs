// Repères concurrents (20/11/2026) : rythme, likes, commentaires, taux, part de reels, meilleurs posts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reperes } from '../src/tendances.mjs';

test('repères par compte calculés sur les posts gardés', () => {
  const now = new Date('2026-11-20T12:00:00Z');
  const posts = [
    { ts: '2026-11-06T18:00:00Z', format: 'reel', likes: 40, comm: 2, accroche: 'A', lien: 'a' },
    { ts: '2026-11-13T18:00:00Z', format: 'carrousel', likes: 120, comm: 10, accroche: 'B', lien: 'b' },
    { ts: '2026-11-19T18:00:00Z', format: 'image', likes: 60, comm: 1, accroche: 'C', lien: 'c' },
  ];
  const r = reperes({ club: { abonnes: 5000, posts } }, now).club;
  assert.equal(r.likes, 60);
  assert.equal(r.commentaires, 2);
  assert.equal(r.posts_par_semaine, 1.5);
  assert.equal(r.part_reels, 0.33);
  assert.equal(r.meilleurs[0].accroche, 'B');
  assert.equal(r.taux_pour_cent, 1.22);
});

// Revue du 29/12/2026 : @partiful, @dicefm, @jokerplay17 sortaient à 0 % (likes masqués) ; Teufy absent du tableau.
import { parTaux, repereTeufy } from '../src/tendances.mjs';
test('likes masqués : pas de taux, rangés en fin de tableau', () => {
  const now = new Date('2026-12-29T12:00:00Z');
  const masque = [0, 0, 0, 2231].map((likes, i) => ({ ts: `2026-12-2${i}T18:00:00Z`, format: 'reel', likes, comm: 0, accroche: 'x', lien: 'l' }));
  const normal = [10, 20, 30].map((likes, i) => ({ ts: `2026-12-2${i}T18:00:00Z`, format: 'image', likes, comm: 1, accroche: 'y', lien: 'm' }));
  const r = reperes({ masque: { abonnes: 50000, posts: masque }, club: { abonnes: 2000, posts: normal } }, now);
  assert.equal(r.masque.likes_masques, true);
  assert.equal(r.masque.taux_pour_cent, null);
  assert.equal(r.club.likes_masques, false);
  assert.deepEqual(parTaux(r).map(([h]) => h), ['club', 'masque']);
});
test('repère de Teufy calculé sur nos derniers posts mesurés', () => {
  const posts = [4, 1, 3, 9].map((likes, i) => ({ date: `2026-12-2${i}`, metrics: { reach: 200 + i, likes, comments: i === 3 ? 1 : 0 } }));
  const n = repereTeufy({ posts: [...posts, { date: '2026-12-26' }], abonnes: [{ date: '2026-12-29', n: 14348 }] }, new Date('2026-12-29T12:00:00Z'));
  assert.equal(n.abonnes, 14348);
  assert.equal(n.likes, 4);
  assert.equal(n.taux_pour_cent, +((100 * 4) / 14348).toFixed(2));
  assert.equal(repereTeufy({ posts: posts.slice(0, 2), abonnes: [{ n: 1 }] }), null);
});
