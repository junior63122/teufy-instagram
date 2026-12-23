// Contrôle terrain du 24/12/2026 : défauts rejoués puis corrigés. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nettoyerSoirees, prixDeGroupe, prixSurPlace } from '../src/qualite-soirees.mjs';
import { extractEvents } from '../src/extract.mjs';
import { nomDepuisId } from '../src/site.mjs';

// Texte et offre relus le 23/12/2026 (UTC) sur https://www.bizouk.com/events/details/xmas-after-christmas/136088.
const XMAS = {
  source: 'web', source_site: 'bizouk.com', name: 'Xmas After Christmas', start: '2026-12-26T19:00:00.000Z', venue: 'Le Skipper', city: 'Saint-Mandrier-sur-Mer',
  url: 'https://bizouk.com/events/details/xmas-after-christmas/136088', price: 20.99, tags: ['zouk'],
  description: "Envie de prolonger les fêtes au bord de l'eau ? Direction Le Skipper à Saint-Mandrier pour la Xmas After Christmas. Une formule repas avec couscous marocain est proposée dès 20,99 euros sur réservation. Pense à bloquer ta prévente sur Bizouk pour assurer ta soirée festive en bord de mer.",
  offres: [{ plateforme: 'bizouk.com', url: 'https://www.bizouk.com/events/details/xmas-after-christmas/136088', prix: 20 }],
};

test('F-04 : le prix d\'un repas (Xmas After Christmas, Bizouk « Repas 20,99 € ») ne devient jamais le prix d\'entrée', () => {
  const x = prixDeGroupe(XMAS);
  assert.equal(x.price, null);
  assert.equal(x.offres[0].prix, null);
  const [n] = nettoyerSoirees([XMAS]);
  assert.equal(n.price, null);
  // Lecture de la billetterie : une page qui ne vend qu'un repas ne donne pas de prix d'entrée.
  const ld = (offers) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: 'Xmas After Christmas', startDate: '2026-12-26T20:00:00+01:00', location: { '@type': 'Place', name: 'Le Skipper', address: { '@type': 'PostalAddress', addressLocality: 'Saint-Mandrier-sur-Mer' } }, offers })}</script>`;
  const [e] = extractEvents(ld([{ '@type': 'Offer', name: 'Repas', price: '20.99', priceCurrency: 'EUR', availability: 'https://schema.org/InStock' }]), { source: 'bizouk', baseUrl: XMAS.url });
  assert.equal(e.price ?? null, null);
  const [f] = extractEvents(ld([{ '@type': 'Offer', name: 'Repas', price: '20.99' }, { '@type': 'Offer', name: 'Entrée', price: '10' }]), { source: 'bizouk', baseUrl: XMAS.url });
  assert.equal(f.price, 10);
  // Une formule « dîner + soirée » reste un prix d'entrée.
  assert.equal(prixDeGroupe({ ...XMAS, description: 'Dîner + soirée à 20,99 € sur réservation.' }).price, 20.99);
  // « Au menu ce soir » annonce un programme, pas un repas : le prix d'entrée reste.
  assert.equal(prixDeGroupe({ price: 15, offres: [], description: "Au menu ce soir : techno et house jusqu'à 5 h, 15 € la place." }).price, 15);
});

test('F-05 : Bal Féérique de Noël garde son pass à 30 € et ne dit plus « 10 € sur place »', () => {
  const b = JSON.parse(readFileSync(new URL('../evenements-manuels.json', import.meta.url), 'utf8')).find((e) => /Bal Féérique/.test(e.name));
  assert.ok(b, 'fiche manuelle du Bal Féérique');
  const e = { source: 'teufy', ...b, manuel: true, start: new Date(b.start).toISOString(), end: new Date(b.end).toISOString() };
  const [n] = nettoyerSoirees([e]);
  assert.equal(n.price, 30);
  assert.equal(n.prix_sur_place, undefined);
  // Un supplément payé à l'entrée n'est pas un prix sur place ; un vrai prix sur place reste relevé.
  assert.equal(prixSurPlace({ source: 'shotgun', price: 30, description: 'Supplément de 10 € à l\'entrée après 18 h.' }).prix_sur_place, undefined);
  assert.equal(prixSurPlace({ source: 'shotgun', price: 30, description: 'Entrée 20 € sur place.' }).prix_sur_place, 20);
  assert.equal(prixSurPlace({ source: 'shotgun', price: 30, description: 'Entrée 20 € sur place, sans supplément.' }).prix_sur_place, 20);
  // Une vraie réservation de table reste écartée.
  assert.equal(prixDeGroupe({ price: 150, description: 'Réservation de table à 150 €.' }).price, null);
});

test('Club 55 de Menton : plus aucune source du Club 55 de Ramatuelle (Pampelonne)', () => {
  const d = JSON.parse(readFileSync(new URL('../contenus/lieux-nuit.json', import.meta.url), 'utf8'));
  const l = d.lieux.find((x) => x.slug === 'le-club-55-menton');
  assert.ok(l, 'le lieu reste (aucune source ne dit ce qu\'il est)');
  for (const u of l.details?.sources || []) assert.doesNotMatch(u, /club55\.fr|riviera-villages\.com\/club-55|tavily\.com\/knowledge/);
});

test('Alerte controle-donnees « Bonnard club club » : mot de type répété écrit une seule fois', () => {
  assert.equal(nomDepuisId('bonnard-club-club-2026-11-10'), 'Bonnard club');
  assert.equal(nomDepuisId('boum-boum-basement-2026-11-12'), 'Boum boum basement');
});
