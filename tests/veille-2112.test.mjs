import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { minutesUtcJourParis } from '../src/dates.mjs';

// Veille du 21/12/2026 : à 23 h 26 UTC le 20/12 (0 h 26 à Paris, jour du 21/12), le bon plan prévu le 21 à 17 h 07 était noté
// « EN RETARD » dans contenus/controle-publication.json : l'heure UTC de la veille était comparée à l'heure prévue du jour de Paris.
test('minutes UTC depuis minuit à Paris : juste après minuit, négatives (pas de faux retard)', () => {
  assert.equal(minutesUtcJourParis(new Date('2026-12-20T23:26:00Z')), -34);
  assert.equal(minutesUtcJourParis(new Date('2026-12-21T17:10:00Z')), 17 * 60 + 10);
  // Heure d'été : 0 h 30 à Paris = 22 h 30 UTC la veille.
  assert.equal(minutesUtcJourParis(new Date('2026-07-14T22:30:00Z')), -90);
  assert.ok(minutesUtcJourParis(new Date('2026-12-20T23:26:00Z')) < 16 * 60 + 7 + 60);
});

test('le contrôle compare avec l’heure prévue réelle du créneau et les minutes du jour de Paris', () => {
  const src = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const bloc = src.slice(src.indexOf("if (cible === 'controle')"), src.indexOf("if (cible === 'controle')") + 2500);
  assert.match(bloc, /const prevu = heurePrevueSlot\(sl, NOW\) \* 60 \+ 7;/);
  assert.match(bloc, /const hUtc = minutesUtcJourParis\(NOW\);/);
});

// Veille du 21/12/2026 : le reel Flash « Afrochella Mountain à Isola 2000 », écrit d'après une actu vérifiée, a été refusé
// trois fois le 20/12 (« le champ soirees est vide : aucune fiche source »). L'actu d'origine est maintenant sa fiche.
test('reel tiré d’une actu : l’actu vérifiée et sa source sont dans le dossier du comité', async () => {
  const { actusDeSource, dossierPost } = await import('../src/equipe.mjs');
  const actus = actusDeSource('https://www.instagram.com/reel/DgvJMgsIGS9/');
  assert.equal(actus.length, 1);
  assert.match(actus[0].titre, /Afrochella/);
  assert.match(actus[0].texte, /Isola/);
  assert.deepEqual(actusDeSource(''), []);
  assert.deepEqual(actusDeSource('https://exemple.invalid/rien'), []);
  const d = dossierPost({ type: 'reel', variante: 'flash', titre: 'Afrochella Mountain à Isola 2000', legende: 'x', video: 'v.mp4', actus }, { relecture: {} });
  assert.equal(d.actus_sources.length, 1);
  assert.equal(d.actus_sources[0].source, 'https://www.instagram.com/reel/DgvJMgsIGS9/');
  const src = readFileSync(new URL('../src/equipe.mjs', import.meta.url), 'utf8');
  assert.match(src, /actus_sources.*c'est la fiche/);
  assert.match(readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8'), /actusDeSource\(c\.source\)/);
});

// Veille du 21/12/2026 : « Moins de 10 € l'entrée » refusé trois fois le 20/12 (MANSORY MUZIK à 10 € pile) : la règle de
// cohérence garde les soirées à 10 € ou moins, le titre le dit désormais (« 10 € max »).
test('bon plan petits prix : le titre ne promet jamais « moins de » le plafond qu’il inclut', () => {
  const src = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const ligne = src.split('\n').find((l) => l.includes('const titresBP ='));
  assert.doesNotMatch(ligne, /moins de \[\$\{prixMax\}/i);
  assert.match(ligne, /\$\{prixMax\} € max/);
  assert.match(readFileSync(new URL('../src/coherence.mjs', import.meta.url), 'utf8'), /Number\(e\.price\) <= prixMax/);
});
