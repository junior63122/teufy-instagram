// 09/12/2026 (directeur : « trouve des solutions pour augmenter le nombre ») : plus d'affiches officielles retrouvées.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { codePost, pageEvenement, imageDePartage, nomSurLaPage } from '../src/affiches-sources.mjs';

test('code de publication Instagram (post et reel)', () => {
  assert.equal(codePost('https://www.instagram.com/reel/DgXoZdgKq5F/'), 'DgXoZdgKq5F');
  assert.equal(codePost('https://www.instagram.com/lantretechno/p/DgF3JP3o8Nk/?img_index=1'), 'DgF3JP3o8Nk');
  assert.equal(codePost('https://shotgun.live/fr/events/x'), '');
});

test('page propre à la soirée, jamais une billetterie qui refuse les robots ni une page d’organisateur', () => {
  assert.equal(pageEvenement('https://www.highclub.fr/event/take-control/'), true);
  assert.equal(pageEvenement('https://www.grimaldiforum.com/fr/agenda-manifestations-monaco/thursday'), true);
  assert.equal(pageEvenement('https://shotgun.fr/lantre'), false);
  assert.equal(pageEvenement('https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085'), false);
  assert.equal(pageEvenement('https://www.instagram.com/reel/DgXoZdgKq5F/'), false);
  assert.equal(pageEvenement('https://www.leclub.fr/'), false);
});

test('image de partage : absolue, jamais un logo ; la page doit nommer la soirée', () => {
  const html = '<title>Take Control au High Club</title><meta property="og:image" content="/media/take-control.jpg">';
  assert.equal(imageDePartage(html, 'https://www.highclub.fr/event/take-control/'), 'https://www.highclub.fr/media/take-control.jpg');
  assert.equal(imageDePartage('<meta property="og:image" content="https://x.fr/logo.png">', 'https://x.fr/e/1'), '');
  assert.equal(imageDePartage('<meta property="og:image" content="">', 'https://x.fr/e/1'), '');
  assert.equal(nomSurLaPage(html, 'Take Control'), true);
  assert.equal(nomSurLaPage('<title>FICHE TEST PRESTATAIRE</title>', 'Soirées DJ du Village de Noël de Bandol'), false);
});

test('les reels comptent (image de couverture) et l’API demande thumbnail_url', () => {
  assert.match(readFileSync('src/instagram.mjs', 'utf8'), /media_url,thumbnail_url,timestamp,permalink/);
  const t = readFileSync('outils/images-lieux.mjs', 'utf8');
  assert.match(t, /thumbnail_url/);
  assert.match(t, /codesPostsSoiree\(e\)\.includes\(codePost\(x\.permalink\)\)/); // panel tour 11 : url, lien vérifié, offres, doublons
});

test('Xceed : chaque fiche de soirée de la zone listée par une page de ville ou de club est lue', async () => {
  const { soireesXceed, liensXceed } = await import('../src/sources.mjs');
  const liste = '<a href="/fr/nice/event/high-soiree-blanche/255680">x</a><a href="/fr/roma/event/autre/1">y</a>';
  assert.deepEqual(liensXceed(liste), ['https://xceed.me/fr/nice/event/high-soiree-blanche/255680']);
  const fiche = '<script type="application/ld+json">{"@context":"https://schema.org","@type":"MusicEvent","name":"HIGH SOIRÉE BLANCHE","startDate":"2099-12-18T23:59:00+01:00","location":{"@type":"Place","name":"High Club","address":{"addressLocality":"Nice"}},"image":"https://x/a.jpg","offers":{"price":"20"}}</script>';
  const evs = await soireesXceed(liste, 'https://xceed.me/fr/nice/events', { lire: async () => fiche, pause: 0 });
  assert.equal(evs.length, 1);
  assert.equal(evs[0].name, 'HIGH SOIRÉE BLANCHE');
});
