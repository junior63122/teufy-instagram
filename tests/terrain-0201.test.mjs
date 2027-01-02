// Contrôle terrain du 02/01/2027 : chaque défaut corrigé a le test qui l'aurait détecté. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { saisonActive, offresLd, SITE_INFO_SEULE } from '../src/site.mjs';
import { lieuDuTitre } from '../src/nouvelles-sources.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const app = lire('site/app.js'), site = lire('src/site.mjs');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { statutLieu, texteStatutAvecFin };`)();

test('terrain 02/01 : le bandeau « Nouvel an » s’arrête le lendemain du réveillon (page vide le 02/01)', () => {
  assert.equal(saisonActive(Date.parse('2026-12-31T20:00:00Z'))?.cle, 'nouvel-an');
  assert.equal(saisonActive(Date.parse('2027-01-01T12:00:00Z'))?.cle, 'nouvel-an', 'le jour de l’an : encore mis en avant');
  assert.equal(saisonActive(Date.parse('2027-01-02T10:00:00Z')), null, 'le 02/01 : plus de bandeau');
  assert.equal(saisonActive(Date.parse('2026-12-26T10:00:00Z'))?.cle, 'nouvel-an');
});

test('terrain 02/01 : un agenda d’information (le-mensuel.com) n’est jamais une ligne du comparateur de prix', () => {
  assert.ok(SITE_INFO_SEULE.test('le-mensuel.com'));
  assert.match(site, /const offres = uneOffreParBilletterie\(offresPropres\(\(e\.offres \|\| \[\]\)\.filter\(\(o\) => [^\n]*!SITE_INFO_SEULE\.test\(nomDomaine\(o\.url\)\)/);
});

test('terrain 02/01 : JSON-LD sans offres identiques (même lien, même prix)', () => {
  const s = { url: 'https://www.ticketmaster.fr/fr/manifestation/keen-v-billet/idmanif/637059', offres: [
    { url: 'https://www.ticketmaster.fr/fr/manifestation/keen-v-billet/idmanif/637059', prix: 39 },
    { url: 'https://zenith-toulon.com/programmation/keenv/', prix: 39 },
    { url: 'https://zenith-toulon.com/programmation/keenv/', prix: 39 }] };
  const { offers } = offresLd(s);
  const cles = offers.map((o) => `${o.url}|${o.price}`);
  assert.equal(new Set(cles).size, cles.length, cles.join(' , '));
});

test('terrain 02/01 : « ★ Palais Nikaia : Keen’V » → lieu Palais Nikaia, titre sans l’étoile ni la salle ; rien de deviné sinon', () => {
  assert.deepEqual(lieuDuTitre({ name: '★ Palais Nikaia : Keen\'V "À nos 20 ans"', venue: 'Nice', city: 'Nice' }), { name: 'Keen\'V "À nos 20 ans"', venue: 'Palais Nikaia', city: 'Nice' });
  assert.deepEqual(lieuDuTitre({ name: '★ La Palestre : Garou "Solo"', venue: 'Le Cannet', city: 'Le Cannet' }), { name: 'Garou "Solo"', venue: 'La Palestre', city: 'Le Cannet' });
  // lieu déjà précis : seul le titre perd l'étoile
  assert.deepEqual(lieuDuTitre({ name: '★ Soirée : techno', venue: 'High Club', city: 'Nice' }), { name: 'Soirée : techno', venue: 'High Club', city: 'Nice' });
  // sans étoile : « Concert : X » n'est pas une salle
  assert.deepEqual(lieuDuTitre({ name: 'Concert : Machin', venue: 'Nice', city: 'Nice' }), { name: 'Concert : Machin', venue: 'Nice', city: 'Nice' });
  assert.deepEqual(lieuDuTitre({ name: '★ Félix Radu "Infini +3"', venue: 'Fréjus', city: 'Fréjus' }), { name: 'Félix Radu "Infini +3"', venue: 'Fréjus', city: 'Fréjus' });
  assert.deepEqual(lieuDuTitre({ name: 'Luz Casal', venue: 'Cannes', city: 'Cannes' }), { name: 'Luz Casal', venue: 'Cannes', city: 'Cannes' });
});

test('terrain 02/01 (restant du 30/12, Au P’tit Creux d’Azur) : fermé le soir mais ouvre avant 6 h → « Ouvre à 2h », pas « Fermé maintenant »', () => {
  const creux = { plages: [{ j: [1, 2, 3, 4, 5, 6], de: '02:00', a: '20:00' }] };
  const T = { ouvreAJour: 'Ouvre à {h}', ouvreA: 'Ouvre ce soir à {h}', fermeMaint: 'Fermé maintenant', ouvertJusqua: 'Ouvert jusqu’à {h}' };
  // mercredi 23 h 30 : ouvre jeudi à 2 h
  let r = A.statutLieu(creux, { jour: 3, min: 1410, mmjj: '01-06' });
  assert.equal(r.cls, 'bientot'); assert.equal(A.texteStatutAvecFin(r, T, 'fr'), 'Ouvre à 2h');
  // jeudi 1 h 30 (nuit de mercredi) : toujours « Ouvre à 2h »
  r = A.statutLieu(creux, { jour: 3, min: 1530, mmjj: '01-07' }); assert.equal(r.cls, 'bientot');
  // jeudi 3 h (nuit de mercredi) : ouvert
  assert.equal(A.statutLieu(creux, { jour: 3, min: 1620, mmjj: '01-07' }).cls, 'ouvert');
  // samedi 23 h 30 : fermé le dimanche → reste fermé
  assert.equal(A.statutLieu(creux, { jour: 6, min: 1410, mmjj: '01-02' }).cls, 'ferme');
  // mercredi 18 h : ouvert ; mercredi 20 h 30 : trop tôt pour annoncer la nuit → « ouvre à » seulement à partir de 20 h
  assert.equal(A.statutLieu(creux, { jour: 3, min: 1080, mmjj: '01-06' }).cls, 'ouvert');
  // boulangerie 5 h 30 : mercredi 22 h → « Ouvre à 5h30 »
  assert.equal(A.texteStatutAvecFin(A.statutLieu({ plages: [{ j: [1, 2, 3, 4, 5, 6, 7], de: '05:30', a: '20:00' }] }, { jour: 3, min: 1320, mmjj: '01-06' }), T, 'fr'), 'Ouvre à 5h30');
  // bar qui ouvre à 18 h : mercredi 23 h après sa fermeture à 22 h → pas d'« ouvre à 18h » (au-delà de 6 h)
  assert.equal(A.statutLieu({ plages: [{ j: [1, 2, 3, 4, 5, 6, 7], de: '18:00', a: '22:00' }] }, { jour: 3, min: 1380, mmjj: '01-06' }).cls, 'ferme');
  // hors saison : jamais « ouvre à »
  assert.notEqual(A.statutLieu({ plages: creux.plages, saison: { de: '04-01', a: '10-31' } }, { jour: 3, min: 1410, mmjj: '01-06' }).cls, 'bientot');
});

test("terrain 02/01 (T30-07, CLS 0,33 à 6 h) : la 1re journée de la liste, finie, est cachée avant le premier affichage", async () => {
  const { SCRIPT_JF } = await import('../src/site.mjs');
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  // Le script suit la 1re journée seulement, et son empreinte est dans la CSP.
  assert.match(site, /<\/div><\/section>\$\{i \? '' : `<script>\$\{SCRIPT_JF\}<\/script>`\}`\)\.join/);
  assert.match(site, /'sha256-\$\{HASH_JF\}'/);
  const h = 3600e3, n = Date.now(), iso = (ms) => new Date(ms).toISOString();
  const carte = (debut, fin = '') => ({ getAttribute: (k) => (k === 'data-fin' ? fin : debut) });
  const jouer = (cartes) => { const j = { hidden: false, querySelectorAll: () => cartes };
    globalThis.document = { currentScript: { previousElementSibling: j } }; try { new Function(SCRIPT_JF)(); } finally { delete globalThis.document; } return j.hidden; };
  assert.equal(jouer([carte(iso(n - 9 * h)), carte(iso(n - 3 * h), iso(n - 60e3))]), true); // toutes finies (début + 6 h, fin publiée)
  assert.equal(jouer([carte(iso(n - 9 * h)), carte(iso(n - h), iso(n + h))]), false); // une en cours
  assert.equal(jouer([carte(iso(n - 2 * h))]), false); // commencée il y a 2 h, sans fin publiée : pas finie
  assert.equal(jouer([]), false);
});

test("terrain 02/01 (AG-03, Arkitek) : « percussions live » ne range pas la soirée dans « live » sur les pages traduites non plus", async () => {
  const { stylesEcritsFr } = await import('../src/site.mjs');
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8'), site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  const exc = "/ (percussions?|sax|saxophone|violon|batterie) live /g";
  assert.ok(app.includes(exc) && site.includes(exc), 'même exception dans app.js (styleEcrit) et src/site.mjs (stylesEcritsFr)');
  const ark = { nom: 'Arkitek - Raw Techno After', genres: ['techno'], accroche: 'Set hybride avec boucles et percussions live.', lieu: "L'Antre", ville: 'Nice' };
  assert.doesNotMatch(stylesEcritsFr(ark), /\blive\b/);
  assert.match(stylesEcritsFr(ark), /techno/);
  assert.match(stylesEcritsFr({ nom: 'Concert live au Quartier du Poulpe', genres: [], ville: 'Nice' }), /\blive\b/);
});
