// Panel tour 6 (08/12/2026) : Nightcore fait de la hard techno, du hard groove et du hard bounce : les trois s'affichent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genresList } from '../src/genres.mjs';

test('hard groove et hard bounce reconnus dans les tags', () => {
  const g = genresList({ name: 'X-Mas Party by Nightcore', tags: ['hard techno', 'hard groove', 'hard bounce'] });
  assert.deepEqual(g.slice(0, 3), ['Hard Techno', 'Hardgroove', 'Hard Bounce']);
});
