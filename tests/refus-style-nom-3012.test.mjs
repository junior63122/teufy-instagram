// 30/12/2026 : « Les soirées du Nouvel An » refusé 10 fois de suite par le comité (avis simulés, 11 h 19 → 11 h 51 UTC) pour un
// « style absent de la fiche » : Platurne – New Year Techno Blast et Honey Club, deux soirées de la recherche web sans style sur la
// fiche. Le dossier donnait les mots du nom comme styles écrits par la légende, et la révision avait ajouté « (Techno) ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifierLegende } from '../src/legende-sourcee.mjs';
import { dossierPost, dansLaLegende } from '../src/equipe.mjs';

const NOW = new Date('2026-12-30T11:00:00Z');
const PLATURNE = { name: 'Platurne – New Year Techno Blast', start: '2026-12-31T20:00:00.000Z', venue: 'Gare Croisette', city: 'Cannes', source: 'web', styles_web: true, tags: ['techno'], url: 'https://shotgun.live/fr/events/nouvel-an-a-gare-croisette-by-platurne' };
const HONEY = { name: 'HONEY CLUB - NEW YEAR PARTY', start: '2026-12-31T22:00:00.000Z', venue: 'Honey Club', city: 'Juan-les-Pins', source: 'web', styles_web: true, url: 'https://shotgun.live/events/honey-club-new-year-party' };
const FICHE = { name: 'Soirée Techno', start: '2026-12-31T22:00:00.000Z', venue: 'L\'Antre', city: 'Nice', source: 'shotgun', tags: ['techno'], url: 'https://shotgun.live/x' };

test('dossier : les mots du nom ne sont pas des styles écrits par la légende quand la fiche n’en a pas', () => {
  const p = dansLaLegende(PLATURNE);
  assert.deepEqual(p.styles, []);
  assert.deepEqual(p.mots_de_style_dans_le_nom, ['techno']);
  assert.match(p.note_nom, /nom officiel/);
  const d = dossierPost({ type: 'incontournables', titre: 'Les soirées du Nouvel An', legende: 'x', soirees: [PLATURNE, HONEY, FICHE] }, { relecture: {} });
  assert.deepEqual(d.soirees[0].styles_sur_la_fiche, []);
  assert.deepEqual(d.soirees[0].dans_la_legende.styles, []);
  // Une soirée dont la fiche porte le style le garde dans « dans_la_legende ».
  assert.ok(d.soirees[2].dans_la_legende.styles.includes('techno'));
  assert.equal(d.soirees[2].dans_la_legende.mots_de_style_dans_le_nom, undefined);
});

test('ligne de soirée : « (Techno) » qui répète le nom d’une soirée sans style sur la fiche est retiré, le nom reste', () => {
  const leg = '→ Jeu 31 · Platurne – New Year Techno Blast (Techno) · Gare Croisette, Cannes · 21h00\n@laplaturne';
  const { legende, retraits } = verifierLegende(leg, [PLATURNE], { now: NOW });
  assert.match(legende, /→ Jeu 31 · Platurne – New Year Techno Blast · Gare Croisette, Cannes · 21h00/);
  assert.doesNotMatch(legende, /\(Techno\)/);
  assert.ok(retraits.some((r) => /seulement dans le nom/.test(r)), retraits.join('\n'));
  // Style sur la fiche : la parenthèse reste.
  const ok = verifierLegende('→ Jeu 31 · Soirée Techno (techno) · L\'Antre, Nice · 23h00', [FICHE], { now: NOW });
  assert.match(ok.legende, /\(techno\)/);
});
