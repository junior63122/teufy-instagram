import test from 'node:test';
import assert from 'node:assert/strict';
import { codePost, imageFraiche } from '../src/affiches-fraiches.mjs';

const e = { name: 'Technoël 2026', url: 'https://www.instagram.com/p/DgiaoucDVKp/', instagram: ['prostcrastination'], image: 'https://scontent-hkg4-1.cdninstagram.com/v/x.jpg?oe=1' };
const expire = async () => ({ ok: false, status: 403 });
const bd = (data) => async () => ({ media: { data } });

test('affiche Instagram expirée : image du jour du MÊME post, jamais d\'un autre ni d\'une vidéo', async () => {
  assert.equal(codePost('https://www.instagram.com/lieu/reel/ABC_1/'), 'ABC_1');
  const meme = { permalink: 'https://www.instagram.com/p/DgiaoucDVKp/', media_type: 'IMAGE', media_url: 'https://cdn/neuve.jpg' };
  const autre = { permalink: 'https://www.instagram.com/p/AUTRE/', media_type: 'IMAGE', media_url: 'https://cdn/autre.jpg' };
  assert.equal(await imageFraiche(e, { ig: {}, businessDiscovery: bd([autre, meme]), fetchImpl: expire }), 'https://cdn/neuve.jpg');
  assert.equal(await imageFraiche(e, { ig: {}, businessDiscovery: bd([autre]), fetchImpl: expire }), '');
  assert.equal(await imageFraiche(e, { ig: {}, businessDiscovery: bd([{ ...meme, media_type: 'VIDEO' }]), fetchImpl: expire }), '');
  // lien encore valide : rien à changer ; sans accès à l'API : rien non plus
  assert.equal(await imageFraiche(e, { ig: {}, businessDiscovery: bd([meme]), fetchImpl: async () => ({ ok: true }) }), '');
  assert.equal(await imageFraiche(e, { businessDiscovery: bd([meme]), fetchImpl: expire }), '');
});
