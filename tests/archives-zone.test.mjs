// 31/12/2026 : les soirées passées gardent une page « soirée terminée » seulement si elles étaient sur la Côte (Côte d'Azur,
// Monaco, Var). Pages de Grenoble, Rennes et Montpellier relevées encore en ligne après le correctif de src/zone-source.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { preuveArchiveHorsZone } from '../src/zone-source.mjs';
import { soireesPasseesAGarder, archivesHorsZone, rubriqueAncienneFiche } from '../src/site.mjs';

const lire = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const NOW = new Date('2026-12-31T12:00:00Z');

test('preuve hors zone d\'une archive : rubrique, ville ou lieu de l\'ancienne fiche', () => {
  assert.match(preuveArchiveHorsZone({ id: 'la-bringue-pyjama-party-rennes-2026-11-27', rubrique: 'Ailleurs en France' }), /Ailleurs en France/);
  assert.match(preuveArchiveHorsZone({ id: 'dieze-system-hannibass-and-more-2026-11-20', ville: 'Montpellier', lieu: 'DIEZE Warehouse' }), /Montpellier/);
  assert.match(preuveArchiveHorsZone({ id: 'la-bringue-girls-only-party-2026-11-14', ville: "Saint-Martin-d'Hères", lieu: 'Austra Rocks Grenoble' }), /Grenoble/);
  assert.match(preuveArchiveHorsZone({ id: 'campus-sextius-student-party-10-12-2026-12-10', ville: 'Aix\u2011en\u2011Provence' }), /Aix/, 'trait d\'union insécable');
  assert.match(preuveArchiveHorsZone({ id: 'arcade-aperidixit-2026-11-18', ville: 'Torino' }), /Torino/);
  // Jamais une soirée de la Côte, même si son adresse cite une ville d'ailleurs, et jamais sur la seule adresse.
  assert.equal(preuveArchiveHorsZone({ id: 'dj-k-net-after-berlin-techno-2026-12-13', ville: 'Nice', lieu: "L'Antre", rubrique: 'Agenda' }), null);
  assert.equal(preuveArchiveHorsZone({ id: 'block-2026-11-25', ville: 'La Garde', lieu: 'Naho Club', rubrique: 'Agenda' }), null);
  assert.equal(preuveArchiveHorsZone({ id: 'la-bringue-pyjama-party-rennes-2026-11-27' }), null);
  assert.equal(preuveArchiveHorsZone({ id: 'rencontre-d-echecs-a-nice-alt-f4-2026-12-01', ville: 'Nice', lieu: 'ALT F4' }), null);
});

test('rubrique lue dans le fil d\'Ariane de l\'ancienne fiche', () => {
  const fil = (n) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'BreadcrumbList', itemListElement: n.map((name, i) => ({ '@type': 'ListItem', position: i + 1, name })) })}</script>`;
  assert.equal(rubriqueAncienneFiche(fil(['Teufy', 'Ailleurs en France', 'La Bringue - Pyjama Party - Rennes'])), 'Ailleurs en France');
  assert.equal(rubriqueAncienneFiche(fil(['Teufy', 'Occitanie'])), '', 'fil à deux niveaux : le second est la soirée, pas une rubrique');
  assert.equal(rubriqueAncienneFiche('<p>rien</p>'), '');
});

test('une soirée hors zone n\'est jamais gardée en archive', () => {
  const hz = archivesHorsZone({ 'a-rennes-2026-11-27': { jour: '2026-11-27', preuve: 'rubrique « Ailleurs en France »' }, 'b-2026-11-28': { jour: '2026-11-28' } }, NOW);
  assert.deepEqual(Object.keys(hz), ['a-rennes-2026-11-27'], 'une entrée sans preuve est ignorée');
  assert.deepEqual(soireesPasseesAGarder({ 'a-rennes-2026-11-27': '2026-11-27', 'c-nice-2026-11-27': '2026-11-27' }, NOW, hz), { 'c-nice-2026-11-27': '2026-11-27' });
});

test('contenus/soirees-passees.json : aucune archive hors zone', () => {
  const { soirees = {}, hors_zone: hz = {} } = lire('contenus/soirees-passees.json');
  const retirees = lire('contenus/fiches-retirees.json');
  for (const id of ['la-bringue-girls-only-party-grenoble-2026-11-14', 'la-bringue-pyjama-party-rennes-2026-11-27', 'dieze-system-hannibass-and-more-2026-11-20', 'la-bringue-girls-only-party-2026-11-14']) {
    assert.ok(!(id in soirees), `${id} encore en archive`);
    assert.ok(hz[id]?.preuve, `${id} sans preuve dans hors_zone`);
  }
  for (const [id, v] of Object.entries(hz)) { assert.ok(!(id in soirees), `${id} à la fois archivée et hors zone`); assert.ok(String(v?.preuve || '').trim(), `${id} : preuve manquante`); }
  for (const id of Object.keys(soirees)) { const r = retirees[id] || {}; assert.equal(preuveArchiveHorsZone({ id, ville: r.ville, lieu: r.lieu }), null, `${id} est hors zone (${r.ville})`); }
});
