// Contrôle terrain du 12/12/2026, lot B : défauts confirmés, chacun avec le contrôle qui l'aurait détecté (sans réseau ni IA).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { datesIcs, finIcs, debutIcs, suggestionAssezProche, KM_SUGGESTION, MANQUE_FORM } from '../src/site.mjs';
import { sourceActuPrecise, champsVerifies } from '../src/filtre-agenda.mjs';
import { corrigerVilles, gratuitContredit } from '../src/qualite-soirees.mjs';
import { LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js');
const f = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

test('terrain 12/12 (1) : la fin du .ics est la fin affichée sur la fiche quand elle est connue (Roller Disco 18h–2h30)', () => {
  const s = { debut: '2026-12-18T17:00:00.000Z', fin: '2026-12-19T01:30:00.000Z', jour: '2026-12-18' };
  assert.deepEqual(datesIcs(s, debutIcs(s.debut), f), ['DTSTART:20261218T170000Z', 'DTEND:20261219T013000Z']);
  // Karaoké 20h30–23h30 : plus « 01h30 » (début + 5 h)
  const k = { debut: '2026-12-13T19:30:00.000Z', fin: '2026-12-13T22:30:00.000Z' };
  assert.equal(finIcs(k, Date.parse(k.debut)), Date.parse(k.fin));
  // Fin inconnue ou douteuse (avant le début, plus de 36 h) : règle d'avant (début + 5 h).
  for (const fin of ['', '2026-12-13T18:00:00.000Z', '2026-12-16T18:00:00.000Z']) assert.equal(finIcs({ ...k, fin }, Date.parse(k.debut)), Date.parse(k.debut) + 5 * 3600e3);
});

test('terrain 12/12 (2) : « minuit » à la même heure partout (carte, fiche, compte à rebours = JSON-LD = .ics)', () => {
  assert.match(site, /<article class="fiche carte-donnees" data-id="\$\{s\.id\}" data-jour="\$\{s\.jour\}" data-debut="\$\{esc\(debutLd\(s\.debut\)\)\}"/);
  assert.match(site, /data-jour="\$\{s\.jour\}"[^\n]*data-debut="\$\{esc\(debutLd\(s\.debut\)\)/);
  assert.doesNotMatch(site, /data-debut="\$\{esc\(s\.debut\)\}"/);
  // Compte à rebours arrondi à la minute supérieure : 23 h 00 − 15 h 00 = « 09 h 00 min » pendant toute la minute 15 h 00.
  const texteRebours = new Function(`${app.slice(app.indexOf('function texteRebours'), app.indexOf('// Envoi de soirée (panel tour 4)'))}; return texteRebours;`)();
  assert.match(app, /const r = Math\.ceil\(\(Date\.parse\(e\.dataset\.debut\) - t0\) \/ 6e4\) \* 6e4;/);
  const reste = (ms) => Math.ceil(ms / 6e4) * 6e4; // même calcul que majRebours
  assert.equal(texteRebours(reste(9 * 3600e3 - 500)), '09 h 00 min');
  assert.equal(texteRebours(reste(9 * 3600e3)), '09 h 00 min');
  assert.equal(texteRebours(reste(9 * 3600e3 - 60e3)), '08 h 59 min');
});

test('terrain 12/12 (3) : suggestions à 40 km au plus (Bandol → Roquebrune 79 km, Toulon → Nice 126 km refusés)', () => {
  assert.equal(KM_SUGGESTION, 40);
  assert.equal(suggestionAssezProche(18, {}, {}), true); // Toulon-Bandol
  assert.equal(suggestionAssezProche(73, {}, {}), false); // Bandol-Sainte-Maxime
  assert.equal(suggestionAssezProche(null, { ville: 'Toulon' }, { ville: 'Toulon' }), true); // distance inconnue : même commune
  assert.equal(suggestionAssezProche(null, { ville: 'Nice' }, { ville: 'Toulon' }), false);
  assert.match(site, /const meme = villeDabord\(soirees\.filter\(\(x\) => [^\n]*assezPres\(x\)/);
  assert.match(site, /const style = villeDabord\(soirees\.filter\(\(x\) => [^\n]*assezPres\(x\)/);
});

test('terrain 12/12 (4) : une actu sans lien précis vers sa source n\'est pas publiée', () => {
  for (const u of ['https://www.monacoinfo.com', 'https://www.legifrance.gouv.fr/', 'https://www.panda-events.com', 'https://events.europa.tips/uploads/events/les-plages-electroniques-full.webp', 'https://x.fr/fr/', '', 'monacoinfo.com']) assert.equal(sourceActuPrecise(u), false, u);
  for (const u of ['https://www.instagram.com/p/Dgsn5WwuEzf/', 'https://www.webtimemedias.com/article/panda-events-fait-vibrer-le-frigo-16']) assert.equal(sourceActuPrecise(u), true, u);
  // À la construction : actus gardées par les filtres puis retirées sans source précise (leur adresse renvoie vers /actus/).
  assert.match(site, /const sansSource = triActus\.actus\.filter\(\(a\) => !sourceActuPrecise\(a\.source\)\)/);
  assert.ok(site.indexOf('const sansSource') < site.indexOf('const ALIAS_ACTUS = aliasActus(actusLues, triActus)'));
});

test('terrain 12/12 (5) : formulaires Ambassadeurs et BDE : le message désigne le champ vide, dans les 6 langues', () => {
  for (const l of LANGUES) { assert.equal(MANQUE_FORM[l]?.length, 3, l); assert.ok(MANQUE_FORM[l].every(Boolean), l); }
  assert.match(site, /data-manque-nom="\$\{esc\(type === 'bde' \? M\[1\] : M\[0\]\)\}" data-manque-message="\$\{esc\(M\[2\]\)\}"/);
  // Dans la langue de la page (la page anglaise disait « Écris ton message. »).
  assert.match(site, /blocContact\(\{ tr, handle, email: T\.email, type: 'ambassadeur', lang \}\)/);
  assert.match(site, /blocContact\(\{ tr, handle, email: T\.email, type: 'bde', lang \}\)/);
});

test('terrain 12/12 (6) : prix relus sur la source officielle (Klt 10 €, Stella Peel 10 €, Showcase #5 entrée libre, Dire Straits dès 41 €)', () => {
  const v = JSON.parse(lireF('contenus/soirees-verifiees.json')).soirees;
  const cas = [
    [{ url: 'https://nouvelle-vague.com/evenement/klt-alice-chahbazian/', name: 'KLT & ALICE CHAHBAZIAN', start: '2026-12-18T19:00:00.000Z' }, 10],
    [{ url: 'https://nouvelle-vague.com/evenement/stella-peel-tessina-old-ships/', name: 'STELLA PEEL, TESSINA & OLD SHIPS', start: '2026-12-19T19:30:00.000Z' }, 10],
    [{ url: 'https://mjcpicaud.fr/concert/', name: 'Showcase #5 : Luzula / Venin Carmin / Code 150 / Harfaang', start: '2026-12-12T19:00:00.000Z' }, 0],
    [{ url: 'https://nouvelle-vague.com/evenement/the-dire-straits-experience-3/', name: 'THE DIRE STRAITS EXPERIENCE', start: '2026-12-12T19:00:00.000Z' }, 41],
  ];
  for (const [e, prix] of cas) { const r = champsVerifies(e, v); assert.equal(r.price, prix, e.name); assert.match(r._champs_verifies, /^https:\/\//); }
  // « Entrée libre » relue sur la source : jamais retirée ensuite comme « gratuit sans preuve » (recherche web).
  const sc = champsVerifies({ ...cas[2][0], source: 'web', price: null, description: 'Soirée darkwave au Studio 13.' }, v);
  assert.equal(gratuitContredit(sc).price, 0);
  assert.equal(gratuitContredit({ ...sc, _prix_verifie: undefined }).price, null); // sans relecture : retiré comme avant
  // La page générale des concerts de la MJC ne donne pas « entrée libre » aux autres concerts de la page.
  assert.equal(champsVerifies({ url: 'https://mjcpicaud.fr/concert/', name: 'Autre concert', start: '2026-12-12T19:00:00.000Z' }, v).price, undefined);
});

test('terrain 12/12 (7) : « Fréjus-Plage » (quartier) devient Fréjus (commune)', () => {
  assert.equal(corrigerVilles([{ name: 'Réouverture du Calypso', venue: 'Calypso', city: 'Fréjus-Plage' }])[0].city, 'Fréjus');
});
