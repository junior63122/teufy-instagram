// Veille hebdomadaire du 14/12/2026 : la fiche « Carmen » (source automatique sortir06.fr) affichait
// « Organisé par Agenda Cote d&#039;Azur (06) » : entité numérique non décodée, et l'agenda crédité comme organisateur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractEvents, decoderTexte, nomOrganisateurSource } from '../src/extract.mjs';

const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', startDate: '2027-01-23T19:30:00+01:00', location: { '@type': 'Place', name: 'Église Holy Trinity', address: { addressLocality: 'Cannes' } }, ...o })}</script>`;

test('entités numériques et nommées décodées dans le nom et l’organisateur', () => {
  const [e] = extractEvents(ld({ name: 'Carmen &#8211; l&#039;opéra', organizer: { '@type': 'Organization', name: 'Op&eacute;r&#039;Azur' } }), { source: 'x', baseUrl: 'https://ex.example/' });
  assert.equal(e.name, "Carmen – l'opéra");
  assert.equal(e.organisateur, "Opér'Azur");
});

test('un agenda n’est jamais crédité comme organisateur', () => {
  const [e] = extractEvents(ld({ name: 'Carmen', organizer: { '@type': 'Organization', name: 'Agenda Cote d&#039;Azur (06)' } }), { source: 'x', baseUrl: 'https://ex.example/' });
  assert.equal(e.organisateur, undefined);
  assert.equal(nomOrganisateurSource('Agenda Côte d’Azur'), '');
  assert.equal(nomOrganisateurSource('Le Quai'), 'Le Quai');
});

test('decoderTexte : pas de caractère de contrôle, entité inconnue gardée', () => {
  assert.equal(decoderTexte('A&#10;B'), 'A B');
  assert.equal(decoderTexte('&#x27;ok&#x27;'), "'ok'");
  assert.equal(decoderTexte('R&amp;#038;B'), 'R&B');
  assert.equal(decoderTexte('&inconnue;'), '&inconnue;');
});
