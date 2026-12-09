// 09/12/2026 : le contrôle qualité du site échouait (« image floue 480px affichée à 239 % ») : une image en paysage était recadrée
// dans le cadre 4:5 des cartes. Elle est maintenant montrée entière (contain) : la règle CSS et la taille demandée doivent rester
// cohérentes (pas de recadrage agrandi avec une petite image, pas d'image deux fois trop lourde).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { taillesCarte } from '../src/site.mjs';

test('image en paysage dans une carte : montrée entière, jamais recadrée', () => {
  const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
  const r = css.match(/\.carte:not\(\.solo-large\)>\.affiche\.paysage\.paysage img\.principale\{[^}]*\}/g) || [];
  assert.ok(r.length, 'règle des cartes en paysage introuvable');
  assert.ok(r.every((x) => /object-fit:contain/.test(x)), r.join('\n'));
});
test('taille demandée : celle de la carte, en paysage comme en hauteur', () => {
  const base = '(min-width:980px) 360px, (min-width:640px) 46vw, 92vw';
  assert.equal(taillesCarte({ affiche: 'a.jpg', dims: [1080, 1350] }), base);
  assert.equal(taillesCarte({ affiche: 'a.jpg', dims: [1080, 608] }), base);
});

// 09/12/2026 : le robot écrasait la page officielle d'une soirée (« lien_verifie », RFM Party 80 : page de l'office de tourisme)
// par le lien de billetterie à chaque vérification des liens morts.
test('vérification des liens morts : la page officielle déjà relevée est gardée', async () => {
  const { retirerLiensMorts } = await import('../src/recherche.mjs');
  const e = { url: 'https://www.ticketmaster.fr/fr/manifestation/x/idmanif/1', lien_verifie: 'https://provence-alpes-cotedazur.com/que-faire/x/' };
  const f = { url: 'https://billets.example/y' };
  await retirerLiensMorts([e, f], { log: () => {}, fetchFn: async () => ({ status: 200 }) });
  assert.equal(e.lien_verifie, 'https://provence-alpes-cotedazur.com/que-faire/x/');
  assert.equal(e.url_verifiee, e.url);
  assert.equal(f.lien_verifie, f.url);
});
