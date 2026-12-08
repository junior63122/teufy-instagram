// Contrôle terrain du 02/12/2026 : liens « Billets » / « Infos vérifiées sur » en 404 (adresses devinées).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lienMort, retirerLiensMorts } from '../src/recherche.mjs';

const faux = (codes) => async (url) => { const c = codes[url]; if (c === 'panne') throw new Error('réseau'); return { status: c ?? 200 }; };

test('404 et 410 = lien mort ; refus anti-robot ou panne = pas une preuve', async () => {
  const f = faux({ 'https://a.test/x': 404, 'https://b.test/x': 410, 'https://c.test/x': 403, 'https://d.test/x': 429, 'https://e.test/x': 'panne' });
  assert.equal(await lienMort('https://a.test/x', { fetchFn: f }), true);
  assert.equal(await lienMort('https://b.test/x', { fetchFn: f }), true);
  for (const u of ['https://c.test/x', 'https://d.test/x', 'https://e.test/x', 'https://ok.test/x']) assert.equal(await lienMort(u, { fetchFn: f }), false, u);
});

test('un lien mort est retiré (la billetterie suivante prend sa place) ; un lien vivant est noté et pas relu', async () => {
  const f = faux({ 'https://mort.test/fiche': 404 });
  const e1 = { url: 'https://mort.test/fiche', offres: [{ url: 'https://mort.test/fiche', prix: 10 }, { url: 'https://vivant.test/billet', prix: 12 }] };
  const e2 = { url: 'https://vivant.test/soiree' };
  await retirerLiensMorts([e1, e2], { fetchFn: f, log: () => {} });
  assert.equal(e1.url, 'https://vivant.test/billet');
  assert.deepEqual(e1.offres, [{ url: 'https://vivant.test/billet', prix: 12 }]);
  assert.equal(e2.lien_verifie, 'https://vivant.test/soiree');
  let appels = 0; await retirerLiensMorts([e2], { fetchFn: async () => { appels++; return { status: 200 }; }, log: () => {} });
  assert.equal(appels, 0, 'déjà vérifié : pas relu');
});

test('les offres de billetterie mortes sont aussi retirées (panel du 08/12/2026)', async () => {
  const e = { url: 'https://ok.example/e', offres: [{ url: 'https://ok.example/e', prix: 10 }, { url: 'https://mort.example/x', prix: 12 }] };
  const f = async (u) => ({ status: String(u).includes('mort') ? 404 : 200 });
  await retirerLiensMorts([e], { fetchFn: f, log: () => {} });
  assert.deepEqual(e.offres.map((o) => o.url), ['https://ok.example/e']);
  assert.equal(e.url, 'https://ok.example/e');
});
