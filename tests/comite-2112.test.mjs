// Décisions du comité marketing (personnages simulés) tranchées le 21/12/2026 et appliquées le jour même (equipe/questions.json) :
// selection-etudiante-vide, prix-sans-billetterie-carrousel, spectacles-sans-genre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, lienMenuVisible, MENU_SI_NON_VIDE, prixDiapo, reservationTelephone } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';
import { ditSoireeOuConcert, evenementsDeSource } from '../src/nouvelles-sources.mjs';

const liensSortir = (lang = 'fr') => P.groupesNav({ t: TXT[lang], lang, SA: null }).find((g) => g[0] === 'sortir')[2].map(([d]) => d);

test('selection-etudiante-vide : /soirees-etudiantes/ hors du menu tant qu\'elle est vide, de retour dès la première soirée', () => {
  assert.ok(MENU_SI_NON_VIDE.has('soirees-etudiantes/'));
  try {
    P.comptesNav({ 'soirees-gratuites/': 4 }); // construction : aucune soirée étudiante à venir
    for (const lang of ['fr', 'en', 'ar']) assert.ok(!liensSortir(lang).includes('soirees-etudiantes/'), lang);
    assert.ok(liensSortir().includes('soirees-gratuites/'));
    P.comptesNav({ 'soirees-gratuites/': 4, 'soirees-etudiantes/': 1 }); // une soirée étudiante annoncée : elle revient
    assert.ok(liensSortir().includes('soirees-etudiantes/'));
    P.comptesNav(null); // compteurs pas encore calculés : rien n'est retiré
    assert.ok(liensSortir().includes('soirees-etudiantes/'));
  } finally { P.comptesNav(null); }
  assert.equal(lienMenuVisible('soirees-gratuites/', {}), true, 'seules les rubriques marquées sont concernées');
  assert.equal(lienMenuVisible('soirees-etudiantes/', {}), false);
  assert.equal(lienMenuVisible('soirees-etudiantes/', { 'soirees-etudiantes/': 2 }), true);
});

test('prix-sans-billetterie-carrousel : « réservation par téléphone » seulement quand c\'est relu à la main', () => {
  const sans = { name: 'Réveillon du Nouvel An', start: '2026-12-31T19:00:00.000Z', price: null, url: 'https://www.instagram.com/p/DgF3JP3o8Nk/' };
  assert.equal(prixDiapo(sans), 'prix non communiqué');
  assert.equal(prixDiapo({ ...sans, reservation_telephone: true }), 'réservation par téléphone');
  assert.equal(prixDiapo({ ...sans, reservation_telephone: 'oui' }), 'prix non communiqué', 'seul true, posé à la main, compte');
  // Jamais deviné : un numéro ou « réservation au 06… » dans le texte ne suffit pas.
  assert.equal(prixDiapo({ ...sans, description: 'Réservations au 06 12 34 56 78' }), 'prix non communiqué');
  // Prix connu ou billetterie : le prix (ou « prix sur la billetterie ») reste prioritaire.
  assert.equal(prixDiapo({ ...sans, price: 20, reservation_telephone: true }), 'dès 20 €');
  assert.equal(prixDiapo({ ...sans, url: 'https://shotgun.live/events/une-soiree', reservation_telephone: true }), 'prix sur la billetterie');
  // Fichier de corrections relues : même nom et même nuit, avec le lien https de la source relue.
  const liste = [{ nom_cle: 'reveillondunouvelan', nuit: '2026-12-31', source: 'https://www.instagram.com/p/DgF3JP3o8Nk/', le: '2026-12-21' }];
  assert.equal(reservationTelephone(sans, liste), true);
  assert.equal(reservationTelephone({ ...sans, start: '2027-01-01T19:00:00.000Z' }, liste), false, 'autre nuit');
  assert.equal(reservationTelephone(sans, [{ ...liste[0], source: '' }]), false, 'sans source relue : rien');
  const fichier = JSON.parse(readFileSync(new URL('../contenus/reservation-telephone.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(fichier.soirees));
  for (const c of fichier.soirees) assert.match(c.source || '', /^https:\/\//, 'chaque ligne cite sa source relue');
  // Les carrousels prennent leur prix par prixDiapo.
  assert.match(readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8'), /prix: prixDiapo\(e\)/);
});

test('spectacles-sans-genre : une sortie des nouvelles sources sans genre ni description de soirée ou de concert est écartée', async () => {
  // Fiches relevées le 21/12 (contenus/sources-auto-releve.json).
  for (const e of [{ name: '« Le Journal d’Anne Frank »', description: '' }, { name: 'Compagnie Grand Tigre "M.O.L.I.È.R.E"', description: '' },
    { name: '« Ghibli Fantasy »', description: '' }, { name: 'Isabelle Aubret "On n’empêche pas un oiseau de chanter"', description: '' },
    { name: '★ Palais Nikaia : Shen Yun', description: 'Genre : DanseSalle : Bd du Mercantour, 06200 Nice' }]) assert.equal(ditSoireeOuConcert(e), false, e.name);
  for (const e of [{ name: '★ Palais Nikaia : Ninho "Quattro Tour"', description: 'Genre : RapSalle : Bd du Mercantour, 06200 Nice' },
    { name: 'Vincent Niclo', description: 'Genre : Variété françaiseSalle : 1 Av.' }, { name: 'The Australian Pink Floyd Show', description: 'Genre : TributeSalle : Bd du Mercantour' },
    { name: 'Thursday Live Sessions : THE SPITTERS', description: '' }, { name: 'Grande soirée de Noël', description: '' }, { name: 'X', description: 'Concert debout, DJ set ensuite.' }]) assert.equal(ditSoireeOuConcert(e), true, e.name);
  // Dans la lecture d'une source : la pièce sans genre ne passe pas, le concert au genre écrit passe.
  const jsonld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', ...o })}</script>`;
  const lieu = { '@type': 'Place', name: 'Espace Magnan', address: { '@type': 'PostalAddress', streetAddress: '31 Rue Louis de Coppet', postalCode: '06000', addressLocality: 'Nice' } };
  const html = `<html><body>${jsonld({ name: 'Le Journal d’Anne Frank', startDate: '2027-01-23T17:00:00+01:00', location: lieu })}${jsonld({ name: 'Ninho', description: 'Genre : Rap', startDate: '2027-01-24T20:00:00+01:00', location: lieu })}</body></html>`;
  const r = await evenementsDeSource({ url: 'https://exemple-agenda.fr/' }, { lireHtml: async () => html, robots: async () => ({ ok: true }), now: new Date('2026-12-21T12:00:00Z') });
  const noms = r.evenements.map((e) => e.name);
  assert.ok(!noms.some((n) => /Anne Frank/.test(n)), noms.join(', '));
  assert.ok(noms.includes('Ninho'), 'le concert au genre écrit reste');
});
