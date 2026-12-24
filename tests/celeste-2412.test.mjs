import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fusionner } from '../src/recherche.mjs';

// 24/12/2026 : l'organisateur de Celeste (réveillon au Méridien Beach Plaza, Monaco) signale que le bouton Billets menait à un
// autre événement et donne son lien Billetweb officiel.
test('Celeste : la fiche saisie garde le lien Billetweb officiel et écarte le lien signalé', () => {
  const m = JSON.parse(readFileSync(new URL('../evenements-manuels.json', import.meta.url), 'utf8')).find((e) => /^CELESTE/.test(e.name));
  assert.equal(m.url, 'https://www.billetweb.fr/c-leste-new-year-s-eve-monaco');
  const web = { source: 'web', name: "Celeste — Réveillon à Monaco 2027 / New Year's Eve", start: '2026-12-31T21:00:00.000Z', venue: 'Le Méridien Beach Plaza', city: 'Monaco', url: 'https://ra.co/events/2050946', price: 20,
    offres: [{ plateforme: 'ra.co', url: 'https://ra.co/events/2050946', prix: 20 }, { plateforme: 'billetweb.fr', url: m.url, prix: 20 }] };
  const r = fusionner([{ ...m, manuel: true }, web]);
  const e = r.find((x) => /celeste/i.test(x.name));
  assert.equal(e.url, m.url);
  assert.ok(!(e.offres || []).some((o) => /ra\.co/.test(o.url)), JSON.stringify(e.offres));
  assert.ok(!(e.offres || []).some((o) => o.prix === 20), 'Early Bird épuisé');
});
