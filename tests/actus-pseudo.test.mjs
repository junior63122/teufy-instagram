import test from 'node:test';
import assert from 'node:assert/strict';
import { sansPseudo, actuSure } from '../src/site.mjs';

// Relevé des clients simulés du 08/12/2026 : « unica_culture » affiché comme un nom dans le titre d'une actu.
test('un pseudo nu dans une actu devient le nom vérifié, sinon @pseudo', () => {
  const a = actuSure({ cle: 'idee_1', titre: 'Carnaval à Nice avec unica_culture et Villa Arson', chapo: 'Par jeudi_techno.', paragraphes: ['Le compte @unica_culture annonce, photo mon_image.jpg.'] }, { unica_culture: 'Direction de la Culture' });
  assert.equal(a.titre, 'Carnaval à Nice avec Direction de la Culture et Villa Arson');
  assert.equal(a.chapo, 'Par @jeudi_techno.');
  assert.equal(a.paragraphes[0], 'Le compte @unica_culture annonce, photo mon_image.jpg.');
  assert.equal(a.cle, 'idee_1');
  assert.equal(sansPseudo('https://site.fr/a_b'), 'https://site.fr/a_b');
});

// Relevé des clients simulés du 14/12/2026 : « krl_mx.666 » restait nu dans le line-up d'une actu (les autres pseudos avaient leur @).
test('un pseudo terminé par un point et des chiffres prend aussi son @, pas un nom de fichier', () => {
  assert.equal(sansPseudo('parmi lesquels krl_mx.666, lounj4h et @waza_sound.'), 'parmi lesquels @krl_mx.666, lounj4h et @waza_sound.');
  assert.equal(sansPseudo('avec dario.saaris_music et sergastek_dj.'), 'avec @dario.saaris_music et @sergastek_dj.');
  assert.equal(sansPseudo('photo mon_image.jpg et video clip_final.mp4'), 'photo mon_image.jpg et video clip_final.mp4');
  assert.equal(sansPseudo('voir https://site.fr/a_b.html'), 'voir https://site.fr/a_b.html');
  assert.equal(sansPseudo('krl_mx.666', { 'krl_mx.666': 'KRL' }), 'KRL');
});
