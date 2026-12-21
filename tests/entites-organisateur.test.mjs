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

test('relevé des sources automatiques gardé en cache : organisateur nettoyé à la lecture', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const path = (await import('node:path')).default;
  const { lireSourcesAuto } = await import('../src/nouvelles-sources.mjs');
  const root = mkdtempSync(path.join(tmpdir(), 'teufy-releve-'));
  mkdirSync(path.join(root, 'contenus'));
  const now = new Date('2026-12-14T09:00:00Z');
  const ev = (nom, organisateur) => ({ name: nom, start: '2027-01-23T18:30:00.000Z', city: 'Cannes', description: 'Concert', organisateur }); // 21/12 : une sortie des nouvelles sources doit dire soirée ou concert (comité, spectacles-sans-genre)
  writeFileSync(path.join(root, 'contenus', 'sources-auto-releve.json'), JSON.stringify({ maj: '2026-12-13T22:21:32.917Z', evenements: [ev('Carmen', 'Agenda Cote d&#039;Azur (06)'), ev('Autre', 'Op&#039;Azur'), ev('Sans', undefined)] }));
  const l = await lireSourcesAuto({ root, now });
  assert.equal(l.length, 3);
  assert.equal('organisateur' in l[0], false);
  assert.equal(l[1].organisateur, "Op'Azur");
  assert.equal(l[2].organisateur, undefined);
});
