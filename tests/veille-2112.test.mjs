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

test('veille 22/12 : la même soirée sous deux écritures du lieu (L\'Antre) est fusionnée, pas deux soirées du casino de Beaulieu', async () => {
  const { memeSoiree } = await import('../src/recherche.mjs');
  const a = { name: 'X-Mas Party By Nightcore', venue: "L'Antre Bar Électro Bar à Cocktails", city: 'Nice', start: '2026-12-26T20:00:00.000Z', url: 'https://shotgun.live/fr/events/x-mas-party-by-nightcore' };
  const b = { name: 'XMAS PARTY BY NIGHTCORE', venue: "L'Antre Techno", city: 'Nice', start: '2026-12-26T21:00:00.000Z', url: 'https://www.instagram.com/p/DhNN3mCkfj_/' };
  assert.equal(memeSoiree(a, b), true);
  const c = { name: "New Year's Eve : Prohibition Edition @ Casino de Beaulieu", venue: 'Casino de Beaulieu', city: 'Beaulieu-sur-Mer', start: '2026-12-31T19:00:00.000Z' };
  const d = { name: "31 · The Other Side · New Year's Eve · Sky Club", venue: 'Sky Club – Casino de Beaulieu', city: 'Beaulieu-sur-Mer', start: '2026-12-31T22:00:00.000Z' };
  assert.equal(memeSoiree(c, d), false);
  const e = { name: 'Technoël – Deuxième édition', venue: "L'Antre, Nice", city: 'Nice', start: '2026-12-26T18:00:00.000Z' };
  assert.equal(memeSoiree(a, e), false);
});

test('revue du 22/12 : le comité voit le nombre de passages par jour, le jour en cours marqué incomplet, et le retard des 7 derniers jours', async () => {
  const { contexteFonctionnement } = await import('../src/equipe-robot.mjs');
  const c = contexteFonctionnement({ now: new Date('2026-12-22T10:30:00Z') });
  const j21 = c.passages_constates.find((x) => x.jour === '2026-12-21');
  if (j21) { assert.equal(j21.nombre, j21.heures_utc.length); assert.equal(j21.en_cours, undefined); }
  const j22 = c.passages_constates.find((x) => x.jour === '2026-12-22');
  if (j22) assert.equal(j22.en_cours, true);
  assert.ok('retard_moyen_7j_min' in c);
});

test('revue du 22/12 : la revue du site reçoit les visuels de chaque page (affiches réellement affichées)', async () => {
  const { contexteSite } = await import('../src/equipe-robot.mjs');
  const c = contexteSite({ now: new Date('2026-12-22T10:30:00Z') });
  const accueil = c.pages.find((p) => p.page === '/');
  assert.ok(accueil && accueil.visuels, 'accueil sans visuels');
  assert.ok(accueil.visuels.affiches_de_soirees > 0, 'l\'accueil montre des affiches');
  assert.equal(accueil.visuels.affiches_en_tete, true);
});

test('contrôle du 22/12 : un texte qui cite seulement le lieu (« casino de Beaulieu ») ne fusionne pas deux soirées du casino', async () => {
  const { memeSoiree } = await import('../src/recherche.mjs');
  const prohibition = { name: "New Year's Eve : Prohibition Edition @ Casino de Beaulieu", venue: 'Casino de Beaulieu', city: 'Beaulieu-sur-Mer', start: '2026-12-31T19:00:00.000Z', url: 'https://shotgun.live/events/new-year-s-eve-prohibition-edition-casino-de-beaulieu' };
  const otherSide = { name: "31 · The Other Side · New Year's Eve · Sky Club", venue: 'Sky Club – Casino de Beaulieu', city: 'Beaulieu-sur-Mer', start: '2026-12-31T22:00:00.000Z', url: 'https://shotgun.live/fr/events/31-the-other-side-new-year-s-eve-sky-club',
    description: "Direction le Sky Club au casino de Beaulieu-sur-Mer pour fêter le passage à la nouvelle année dans une atmosphère clubbing festive. L'événement démarre à 23h00 pour se clore à 05h00." };
  assert.equal(memeSoiree(prohibition, otherSide), false);
  assert.equal(memeSoiree(otherSide, prohibition), false);
});

test('contrôle du 22/12 : la description d\'une page de style sans soirée ne dit jamais « 0 soirées » (6 langues)', async () => {
  const mod = await import('../src/site-langues.mjs');
  const tables = Object.values(mod).flatMap((v) => (v && typeof v === 'object' ? Object.values(v) : [])).filter((t) => t && typeof t.styleDesc === 'function');
  assert.ok(tables.length >= 6, `tables trouvées : ${tables.length}`);
  for (const t of tables) {
    assert.doesNotMatch(t.styleDesc('Rap', 0), /\b0\b/);
    assert.match(t.styleDesc('Rap', 3), /3/);
  }
});

test('contrôle du 22/12 : la revue du site ne lit pas les blocs cachés (« Pas de soirée annoncée » en double)', async () => {
  const { sansCaches } = await import('../src/equipe-robot.mjs');
  const h = '<main><div class="groupe-soir" data-groupe="live" hidden><h3><span>Pas de soirée annoncée</span></h3><div class="rangee"></div></div><div class="groupe-soir" data-groupe="tard"><h3><span>Plus tard ce soir</span></h3><div class="rangee"><div>carte</div></div></div><p hidden>caché</p><img hidden src="x"></main>';
  const v = sansCaches(h);
  assert.doesNotMatch(v, /Pas de soirée annoncée|caché|<img/);
  assert.match(v, /Plus tard ce soir/);
  assert.match(v, /carte/);
});

test('veille 23/12 : une source qui donne la date seule (minuit UTC) ne contredit ni la date ni l\'heure (Saint-Tropez, 31/12, 19 h 30)', async () => {
  const { relireSoiree } = await import('../src/relecture.mjs');
  const e = { name: 'La Grande Nuit de la Saint-Sylvestre sur le Port de Saint-Tropez', venue: 'Port de Saint-Tropez', city: 'Saint-Tropez', start: '2026-12-31T18:30:00.000Z', price: 0, url: 'https://www.sainttropeztourisme.com/fr/fiche/x' };
  const ld = { '@context': 'https://schema.org', '@type': 'Event', name: "Feu d'artifice du 31 décembre", startDate: '2026-12-31T01:00:00+01:00', location: { '@type': 'Place', name: 'Port de Saint-Tropez', address: 'Saint-Tropez' } };
  const html = `<html><head><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body><p>Jeudi 31 décembre à partir de 19h30. Gratuit.</p></body></html>`;
  const r = relireSoiree(e, html);
  const v = r.verdicts || r;
  assert.notEqual(v.date, 'contredit', JSON.stringify(r));
  assert.notEqual(v.heure, 'contredit', JSON.stringify(r));
  // Une vraie autre date (le 30, à minuit UTC) reste contredite.
  const autre = relireSoiree(e, html.replace('2026-12-31T01:00:00+01:00', '2026-12-29T01:00:00+01:00'));
  assert.equal((autre.verdicts || autre).date, 'contredit');
});
