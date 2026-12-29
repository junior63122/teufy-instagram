// 29/12/2026 (fondateur, captures) : « Pré-Party Réveillon » (SBK06, Antibes, lue sur salsa06.com) a son affiche, son heure et sa
// description sur Facebook, mais le site montrait « Tu as l'affiche ? Envoie-la ». La fiche venait de salsa06.com avec image vide,
// heure inconnue, description vide, et seul le lien Facebook : rien ne la complétait. Ces tests l'auraient vu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { idEvenementFacebook, idFacebookSoiree, aCompleter, appliquerFacebook, completerDepuisFacebook, tempsMeta } from '../src/facebook-evenements.mjs';
import { pageEvenement } from '../src/affiches-sources.mjs';
import { pasUneSource } from '../src/nouvelles-sources.mjs';

const META = JSON.parse(readFileSync(new URL('./meta-evenement-sbk06.json', import.meta.url), 'utf8'));
// Fiche réelle du relevé du 29/12/2026 (contenus/sources-auto-releve.json).
const FICHE = { source: 'source-auto', name: 'Pré-Party Réveillon', start: '2026-12-30T22:59:00.000Z', venue: 'SBK06 Latin Dance School', city: 'Antibes', address: '111 voie Marie Fischer Antibes', url: 'https://www.facebook.com/events/1216613057601222/', image: '', price: null, description: '', heure_inconnue: true, source_site: 'salsa06.com', confiance: 0.85 };
const repondre = (j, ok = true) => async () => ({ ok, status: ok ? 200 : 400, json: async () => j });
const dossier = () => { const d = mkdtempSync(path.join(os.tmpdir(), 'fb-ev-')); mkdirSync(path.join(d, 'contenus')); return d; };

test('la fiche salsa06 de la Pré-Party est reconnue comme à compléter depuis Facebook', () => {
  assert.equal(idEvenementFacebook(FICHE.url), '1216613057601222');
  assert.equal(idEvenementFacebook('https://m.facebook.com/events/880025428506136?ref=x'), '880025428506136');
  assert.equal(idEvenementFacebook('https://www.facebook.com/sbk06'), '');
  assert.equal(idFacebookSoiree({ url: 'https://www.salsa06.com', sources_sites: [FICHE.url] }), '1216613057601222');
  assert.equal(aCompleter(FICHE), true);
  assert.equal(aCompleter({ ...FICHE, image: 'https://x.fr/a.jpg', heure_inconnue: false, description: 'texte' }), false);
  // La page Facebook n'est jamais lue directement (robots.txt de facebook.com) : seule l'API officielle sert.
  assert.equal(pageEvenement(FICHE.url), false);
  assert.equal(pasUneSource(FICHE.url), true);
});

test('les données de Meta remplissent affiche, heure et description, sans emoji ni rien d\'inventé', () => {
  const { e, champs, refus } = appliquerFacebook(FICHE, META);
  assert.equal(refus, undefined);
  assert.deepEqual(champs.sort(), ['affiche', 'description', 'heure']);
  assert.equal(e.image, META.cover.source);
  assert.equal(e.start, '2026-12-30T18:30:00.000Z'); // 19 h 30 à Paris
  assert.equal(e.heure_inconnue, undefined);
  assert.match(e.description, /1 salle, 3 ambiances/);
  assert.doesNotMatch(e.description, /\p{Extended_Pictographic}/u);
  assert.equal(e.price, null); // aucun prix donné : aucun prix ajouté
  assert.ok(e.sources_sites.includes('https://www.facebook.com/events/1216613057601222/'));
  assert.equal(FICHE.image, ''); // la fiche d'origine n'est pas modifiée
  assert.equal(tempsMeta('2026-12-30T19:30:00+0100'), Date.parse('2026-12-30T18:30:00Z'));
});

test('une réponse qui ne correspond pas (autre nom, autre jour, autre ville) est refusée', () => {
  assert.match(appliquerFacebook(FICHE, { ...META, name: 'Brunch du dimanche' }).refus, /autre nom/);
  assert.match(appliquerFacebook(FICHE, { ...META, start_time: '2026-12-31T19:30:00+0100' }).refus, /autre jour/);
  assert.match(appliquerFacebook(FICHE, { ...META, place: { location: { city: 'Marseille' } } }).refus, /autre ville/);
  // Champs déjà connus : jamais remplacés.
  const deja = appliquerFacebook({ ...FICHE, image: 'https://salsa06.com/a.jpg', heure_inconnue: false, start: '2026-12-30T20:00:00.000Z', description: 'Texte de la source' }, META);
  assert.equal(deja.e.image, 'https://salsa06.com/a.jpg');
  assert.equal(deja.e.start, '2026-12-30T20:00:00.000Z');
  assert.equal(deja.e.description, 'Texte de la source');
});

test('collecte : la soirée est complétée par l\'API, puis lue dans le cache sans nouvel appel', async () => {
  const root = dossier(); let appels = 0;
  const f = async (u) => { appels++; assert.match(String(u), /^https:\/\/graph\.facebook\.com\/v\d+\.\d+\/1216613057601222\?/); return repondre(META)(); };
  const now = new Date('2026-12-29T12:00:00Z');
  const r = await completerDepuisFacebook([FICHE, { name: 'Autre', url: 'https://shotgun.live/events/x', image: '' }], { root, token: 'jeton-test', fetchImpl: f, now });
  assert.equal(r.events[0].image, META.cover.source);
  assert.equal(r.events[1].name, 'Autre');
  assert.equal(appels, 1);
  assert.ok(existsSync(path.join(root, 'contenus', 'facebook-evenements.json')));
  const r2 = await completerDepuisFacebook([FICHE], { root, token: 'jeton-test', fetchImpl: f, now: new Date('2026-12-29T13:00:00Z') });
  assert.equal(r2.events[0].image, META.cover.source);
  assert.equal(appels, 1);
});

test('Meta refuse (permission manquante) : rien ne casse, la fiche reste telle quelle, plus d\'appel pendant 3 jours', async () => {
  const root = dossier(); let appels = 0;
  const f = async () => { appels++; return repondre({ error: { message: 'Unsupported get request. Object with ID does not exist, cannot be loaded due to missing permissions', code: 100, error_subcode: 33 } }, false)(); };
  const autre = { ...FICHE, name: 'Réveillon Hollywood Night', start: '2026-12-31T22:59:00.000Z', url: 'https://www.facebook.com/events/1195418685441591/' };
  const r = await completerDepuisFacebook([FICHE, autre], { root, token: 'jeton-test', fetchImpl: f, now: new Date('2026-12-29T12:00:00Z') });
  assert.equal(appels, 1);
  assert.deepEqual(r.events, [FICHE, autre]);
  assert.ok(r.acces?.refuse_le);
  await completerDepuisFacebook([FICHE], { root, token: 'jeton-test', fetchImpl: f, now: new Date('2026-12-30T12:00:00Z') });
  assert.equal(appels, 1);
  // Sans jeton : aucun appel.
  await completerDepuisFacebook([FICHE], { root: dossier(), token: '', fetchImpl: f });
  assert.equal(appels, 1);
});

test('une soirée annulée sur Facebook est retirée', async () => {
  const r = await completerDepuisFacebook([FICHE], { root: dossier(), token: 't', fetchImpl: repondre({ ...META, is_canceled: true }), now: new Date('2026-12-29T12:00:00Z') });
  assert.equal(r.events.length, 0);
});
