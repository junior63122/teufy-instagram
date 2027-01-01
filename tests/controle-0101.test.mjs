import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

test('01/01/2027 : la DA du comité voit les visuels aussi avec Claude (images jointes avant le texte)', async () => {
  const { contenuClaude, imagesJointes } = await import('../src/llm.mjs');
  assert.equal(contenuClaude('texte'), 'texte');
  const c = contenuClaude('texte', ['QUJD']);
  assert.deepEqual(c[0], { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } });
  assert.deepEqual(c.at(-1), { type: 'text', text: 'texte' });
  const dir = mkdtempSync(path.join(os.tmpdir(), 'img-'));
  const f = path.join(dir, 'a.jpg'); writeFileSync(f, Buffer.from('ABC'));
  assert.deepEqual(imagesJointes([f, path.join(dir, 'absente.jpg')]), ['QUJD']);
  assert.equal(imagesJointes([f, f, f, f]).length, 3);
  assert.deepEqual(imagesJointes(), []);
  // Le comité transmet les images au secours (llm.json), pas seulement à Groq.
  assert.match(readFileSync(new URL('../src/equipe-robot.mjs', import.meta.url), 'utf8'), /nom: 'equipe', gratuit: true, images \}/);
});

test('01/01/2027 : « 23:59 reçoit » (nom de l\'organisateur de Klofama) ne devient pas « minuit reçoit »', async () => {
  const { propreTexte } = await import('../src/site.mjs');
  const d = '23:59 reçoit à Interférence (Balma) KLOFAMA. De 23h59 à 6 h.';
  assert.equal(propreTexte(d, '23:59 : Klofama All Night Long'), '23:59 reçoit à Interférence (Balma) KLOFAMA. De minuit à 6 h.');
  assert.equal(propreTexte('Ouverture à 23:59.', 'Soirée'), 'Ouverture à minuit.');
});

test('comité du 01/01/2027 (jeudi-techno-07-01, avis simulés) : post libre le jeudi 07/01, liste techno le jeudi 14/01', async () => {
  const { extrasDu } = await import('../src/reactif.mjs');
  const plan = JSON.parse(readFileSync(new URL('../contenus/planning-auto.json', import.meta.url), 'utf8'));
  assert.ok(extrasDu(plan, '2027-01-07').some((x) => x.type === 'libre' && x.remplace === 'post'));
  assert.ok(extrasDu(plan, '2027-01-14').some((x) => x.type === 'incontournables' && x.variante === 'techno' && x.remplace === 'post'));
});
