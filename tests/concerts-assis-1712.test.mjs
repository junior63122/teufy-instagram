// 17/12/2026 : décision du comité « concerts-assis-agenda » (avis simulés) : étiquette « Concert », hors des posts de soirées.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { estConcertAssis } from '../src/qualite-soirees.mjs';

test('concerts en salle reconnus, soirées de club jamais', () => {
  assert.ok(estConcertAssis({ nom: 'Felix Radu', lieu: 'Le Carré Sainte-Maxime' }));
  assert.ok(estConcertAssis({ name: 'Le Môme & Adamé', venue: 'Le Dix-Huit', description: 'Le Môme ouvre la soirée sur la scène du Dix-Huit' }));
  assert.ok(estConcertAssis({ name: 'Coldplay Tribute by Coldshivers', venue: 'New Moods' }));
  assert.ok(!estConcertAssis({ name: 'Shafro @Toulon - Afro, Shatta, Bouyon', venue: 'Le Factory', description: 'concert et DJ' }));
  assert.ok(!estConcertAssis({ name: 'Je Dis Techno', venue: 'Kosma Club' }));
  assert.ok(!estConcertAssis({ nom: 'Le Carrefour', lieu: 'Le Carrefour' }));
  assert.ok(!estConcertAssis({ name: 'Techno au théâtre', venue: 'Théâtre de Verdure', tags: ['techno'] }));
});

test('site : « Concert » au lieu du style ; posts : concerts exclus', () => {
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /if \(s\.concert \?\? estConcertAssis\(s\)\) return trad\(lang, 'Concert'\);/); // B-06 (terrain 24/12) : drapeau lu sur la soirée française
  assert.match(site, /Concert: \{ en: 'Concert'/);
  const run = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /!lieuAConfirmer\(e\) && !estConcertAssis\(e\)/);
});
