import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fusionnerMemeNuit } from '../src/qualite-soirees.mjs';

// Veille du 27/12/2026 : le Nouvel An du Town (Vieux Nice) apparaissait deux fois sur le site, sous deux titres sans mot commun.
const ev = JSON.parse(readFileSync(new URL('../evenements-web.json', import.meta.url), 'utf8')).evenements;
const A = { name: 'Journée de l’An 2027 – Town', start: '2026-12-31T19:00:00.000Z', venue: 'Town', city: 'Nice', url: 'https://www.instagram.com/reel/Dha65TJssmr/', source: 'web', price: 10,
  description: 'Le 31 décembre 2026, le Town à Nice (25 Rue Benoit Bunico, Vieux Nice) organise la soirée du Nouvel An. Happy‑hour de 20 h à 22 h au Up Town bar, puis le Down Town club prend le relais jusqu’à 5 h du matin.' };
const B = { name: "Uptown Nice New Year's Eve", start: '2026-12-31T21:00:00.000Z', venue: 'Town – Up Town & Down Town', city: 'Nice', url: 'https://www.instagram.com/reel/Dg-l_f2NZsV/', source: 'web', price: 10,
  description: 'Uptown Nice te donne rendez‑vous le 31 décembre au Town (25 Rue Benoit Bunico, Vieux Nice) pour le dernier soir de l’année.' };

test('27/12 : même lieu, même nuit, même adresse écrite dans les deux textes = une seule soirée (Town, 31/12)', () => {
  assert.equal(fusionnerMemeNuit([A, B]).length, 1);
  assert.equal(fusionnerMemeNuit([A, { ...B, price: 25 }]).length, 2, 'prix différent : deux soirées');
  assert.equal(fusionnerMemeNuit([A, { ...B, start: '2026-12-31T23:30:00.000Z' }]).length, 2, 'plus de 3 h d’écart : deux soirées (before et club)');
  assert.equal(fusionnerMemeNuit([A, { ...B, description: 'Au 22 bis Rue Benoit Bunico.' }]).length, 2, 'autre adresse');
  assert.equal(fusionnerMemeNuit([A, { ...B, description: '' }]).length, 2, 'sans adresse écrite : la règle ne joue pas');
});

test('27/12 : les deux annonces réelles du Town se rejoignent', () => {
  const town = ev.filter((e) => /^Journée de l’An 2027 – Town$|^Uptown Nice New Year's Eve$/.test(e.name));
  if (town.length < 2) return; // annonces passées ou déjà fusionnées par la collecte
  assert.equal(fusionnerMemeNuit(town).length, 1);
});
