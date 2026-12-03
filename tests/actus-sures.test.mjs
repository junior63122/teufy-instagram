// Revue de sécurité du 30/11/2026 : une actu écrite par l'IA (à partir d'une page web) ne peut glisser ni lien ni HTML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { actuSure } from '../src/site.mjs';

test('actu piégée : clés en trop, lien javascript et HTML retirés avant la page', () => {
  const piege = {
    cle: 'x', date: '2026-11-30', titre: 'Titre', chapo: 'Chapô', ville: 'Nice', type: 'annonce', importance: 90,
    paragraphes: ['Un paragraphe assez long pour être gardé.', 42, 'Un second paragraphe.'],
    source: 'javascript:alert(1)', image: 'http://exemple.test/a.jpg',
    soiree: 'x/"><meta http-equiv=refresh content=0;url=https://faux-billets.example>', insta: 'javascript:fetch(1)', image_site: '../../etc/passwd', visuel: true,
  };
  const a = actuSure(piege);
  for (const k of ['soiree', 'insta', 'image_site', 'visuel']) assert.equal(a[k], undefined, `${k} ne doit pas venir du fichier`);
  assert.equal(a.source, '', 'source non http refusée');
  assert.equal(a.image, '', 'image seulement en https');
  assert.deepEqual(a.paragraphes, ['Un paragraphe assez long pour être gardé.', 'Un second paragraphe.']);
  assert.equal(a.titre, 'Titre');
});

test('page Actus : lien vers la soirée encodé, bouton Instagram seulement vers instagram.com ; veille sans « ...s.article »', () => {
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /soiree\/\$\{encodeURIComponent\(a\.soiree\)\}\//);
  assert.ok(site.includes("/^https:\\/\\/(www\\.)?instagram\\.com\\//.test(a.insta || '')"), 'bouton Instagram filtré');
  assert.doesNotMatch(readFileSync(new URL('../src/veille.mjs', import.meta.url), 'utf8'), /\.\.\.s\.article/);
});

test('offre à 0 € à côté d\'offres payantes : prix inconnu, jamais « 0 € » dans les données (Mamacita, 02/12/2026)', async () => {
  const { offresPropres } = await import('../src/site.mjs');
  assert.deepEqual(offresPropres([{ url: 'a', prix: 0 }, { url: 'b', prix: 10 }]), [{ url: 'a', prix: null }, { url: 'b', prix: 10 }]);
  assert.deepEqual(offresPropres([{ url: 'a', prix: 0 }, { url: 'b', prix: 0 }]), [{ url: 'a', prix: 0 }, { url: 'b', prix: 0 }], 'gratuit partout : reste gratuit');
});

test('« Billets » jamais vers une page générale (agenda d\'une ville, page d\'un club ou d\'une salle) — contrôle terrain du 03/12/2026', async () => {
  const { PAGE_GENERALE } = await import('../src/site.mjs');
  for (const u of ['https://ra.co/events/fr/nantes', 'https://ra.co/clubs/12345', 'https://shotgun.live/fr/venues/l-antre', 'https://shotgun.live/venues/jwles', 'https://www.infoconcert.com/salle/palais-nikaia-1234/concerts.html', 'https://www.infoconcert.com/artiste/dakeez-5/concerts.html'])
    assert.match(u, PAGE_GENERALE, u);
  for (const u of ['https://ra.co/events/2201234', 'https://shotgun.live/events/mamacita-frigo-16', 'https://www.infoconcert.com/ticket/concert-dakeez-nice/billets.html', 'https://www.eventbrite.fr/e/soiree-123456789012'])
    assert.doesNotMatch(u, PAGE_GENERALE, u);
});
