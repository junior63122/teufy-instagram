import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heureSi } from '../src/dates.mjs';
import { estRetiree } from '../src/coherence.mjs';
import { retirerPhrasesVisees } from '../src/equipe-robot.mjs';

// Contrôle du 31/12/2026 : post « Les premières soirées de 2027 » avec « 00h00 » pour trois soirées sans heure sur leur source
// (post Instagram, agrégateur), et « Girls Night Bringue » placée à Nice le vendredi 1er alors que l'affiche dit samedi 2, à Paris.
test('31/12 : 00h00 bouche-trou (Instagram, agrégateur) jamais affiché ; une billetterie garde son 00h00', () => {
  const minuitParis = '2027-01-01T23:00:00.000Z';
  assert.equal(heureSi({ name: 'Girls Night Bringue', start: minuitParis, source: 'web', source_site: 'instagram.com', via_veille: true }), '');
  assert.equal(heureSi({ name: 'Dernière soirée avant fermeture', start: minuitParis, source: 'source-auto' }), '');
  assert.equal(heureSi({ name: 'X', start: minuitParis, source: 'web', source_site: 'instagram.com', description: 'Ouverture des portes à 00h00.' }), '00h00');
  assert.equal(heureSi({ name: 'Nuit Shotgun', start: minuitParis, source: 'shotgun' }), '00h00');
  assert.equal(heureSi({ name: 'Soirée', start: '2027-01-01T22:00:00.000Z', source: 'source-auto' }), '23h00');
});

test('31/12 : soirées Bringue hors zone retirées (post Instagram relu)', () => {
  assert.ok(estRetiree({ name: 'Girls Night Bringue', url: 'https://www.instagram.com/p/Dgx2v7qIG3a/', start: '2027-01-01T23:00:00.000Z' }));
  assert.ok(estRetiree({ name: 'Bringue Techno Night', url: 'https://www.instagram.com/p/DhdABJ2FvNr/', start: '2027-01-09T21:00:00.000Z' }));
});

test('31/12 : post validé « avec corrections » : les phrases citées sont retirées sans IA avant publication', () => {
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /if \(!res\.gagnant\.legende_corrigee\) \{\s*const cs = res\.candidats\.find\(\(c\) => c\.id === res\.gagnant\.id\)\?\.corrections/);
  const legende = "Ce week-end, la Côte d'Azur ne dort pas.\nNice, Cannes, Monaco… des ambiances, des styles, des vibes pour tous.\n\n→ Ven 1 · Club Francis Key · 10 avenue Princesse Grace, Monaco\n\n- L'agenda complet, jour par jour : teufyparty.com\n\n#TeufyParty";
  const l = retirerPhrasesVisees(legende, ['Remplacer la formule « des ambiances, des styles, des vibes pour tous » par des faits concrets issus des fiches.']);
  assert.ok(l && !/vibes pour tous/.test(l));
  assert.match(l, /→ Ven 1 · Club Francis Key · 10 avenue Princesse Grace, Monaco/);
  assert.match(l, /teufyparty\.com/);
});
