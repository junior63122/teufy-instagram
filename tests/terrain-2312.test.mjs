// Contrôle terrain du 23/12/2026 : chaque défaut corrigé a son test (il l'aurait détecté).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('C-08 : un compte Instagram dont le site est à l\'étranger n\'est jamais le compte d\'un lieu de la Côte', async () => {
  const { compteEtranger, compteLieuConfirme } = await import('../src/comptes.mjs');
  assert.equal(compteEtranger({ site: 'http://www.tcgroupsas.com.co' }), true);
  for (const site of ['https://bokaclub.fr', 'https://kosmaclub.com', 'https://www.montecarlosbm.com/fr', 'https://linktr.ee/x', 'https://ristorante.it', '']) assert.equal(compteEtranger({ site }), false, site);
  const cache = { casinodemontecarlo: { ok: true, nom: 'Casino de Montecarlo | Casino Suba', bio: 'Terraza bar Mónaco', site: 'http://www.tcgroupsas.com.co', abonnes: 808 } };
  assert.equal(compteLieuConfirme({ nom: 'Place du Casino' }, { surs: new Set(), cache, lieux: { 'place casino': 'casinodemontecarlo' }, corr: {} }), '');
  const lieux = JSON.parse(readFileSync(new URL('../contenus/comptes-lieux.json', import.meta.url), 'utf8'));
  assert.ok(!Object.values(lieux).includes('casinodemontecarlo'));
});

test('C-08 : le bouton « Site du lieu » ne prend jamais le site d\'un compte étranger', async () => {
  const { siteDuLieu } = await import('../src/filtre-agenda.mjs');
  const e = { name: 'Réveillon et DJ set Place du Casino', venue: 'Place du Casino', city: 'Monaco', start: '2026-12-31T20:30:00.000Z', url: 'https://www.visitmonaco.com/x' };
  const r = siteDuLieu(e, { comptes: { casinodemontecarlo: { ok: true, site: 'http://www.tcgroupsas.com.co' } }, lieux: { 'place casino': 'casinodemontecarlo' }, confirmes: () => [], fiches: [] });
  assert.ok(!/tcgroupsas/.test(r.site_lieu || ''));
});

test('F-01 : un after qui commence à 5 h le jour de son affiche reste ce matin-là (Mansory Muzik, 27/12)', async () => {
  const { nuitDeLAffiche } = await import('../src/site.mjs');
  const e = { name: 'Mansory Muzik - Tech-House / Techno', venue: "L'Antre", city: 'Nice', start: '2026-12-27T04:00:00.000Z' };
  assert.equal(nuitDeLAffiche(e, { titre: 'Mansory Muzik', dates: ['2026-12-27'] }), false);
  // Le cas d'origine reste : affiche « jeudi 26, 00h-05h », soirée lue le 26 à 0 h.
  assert.equal(nuitDeLAffiche({ name: 'Soirée Shatta', venue: 'La Spicy', start: '2026-11-25T23:00:00.000Z' }, { titre: 'Soirée Shatta', dates: ['2026-11-26'] }), true);
});

test('F-06 : l\'affiche d\'une ancienne édition (date passée) ne contredit pas la date d\'une soirée à venir', async () => {
  const { dateContredite } = await import('../src/site.mjs');
  const e = { name: 'SHATTA PARADISE', venue: 'Honey Club', city: 'Juan-les-Pins', start: '2099-12-26T22:59:00.000Z' };
  assert.equal(dateContredite(e, { titre: 'Shatta Paradise', dates: ['2026-11-21'], artistes: [] }), false);
  // Une autre date à venir sur l'affiche reste une contradiction (Je Dis Techno, 24 contre 26).
  assert.equal(dateContredite({ name: 'Je Dis Techno', start: '2099-11-24T22:00:00.000Z' }, { titre: 'Je Dis Techno', dates: ['2099-11-26'] }), true);
});

test('F-06 : un champ « heure inconnue » relu à la main est appliqué, jamais une autre valeur que true', async () => {
  const { champsVerifies } = await import('../src/filtre-agenda.mjs');
  const liste = [{ url: 'https://shotgun.live/events/x', champs: { start: '2026-12-26T22:59:00.000Z', heure_inconnue: true }, source: 'https://lupop.fr/x : « Samedi 26 décembre »' }];
  const r = champsVerifies({ name: 'X', url: 'https://shotgun.live/events/x', start: '2026-12-25T23:00:00.000Z' }, liste);
  assert.equal(r.start, '2026-12-26T22:59:00.000Z'); assert.equal(r.heure_inconnue, true);
  const r2 = champsVerifies({ name: 'X', url: 'https://shotgun.live/events/x', start: '2026-12-25T23:00:00.000Z' }, [{ ...liste[0], champs: { heure_inconnue: 'oui' } }]);
  assert.equal(r2.heure_inconnue, undefined);
});

test('F-02 / F-03 : une date seule d\'une source trouvée par les ingénieurs = ce jour-là, heure inconnue (jamais « 01h00 »)', () => {
  const src = readFileSync(new URL('../src/nouvelles-sources.mjs', import.meta.url), 'utf8');
  assert.match(src, /T00:00:00\(\?:\\\.000\)\?Z\$\/\.test\(e\.start/);
  const rel = JSON.parse(readFileSync(new URL('../contenus/sources-auto-releve.json', import.meta.url), 'utf8'));
  const tous = []; const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.source === 'source-auto' && x.start) tous.push(x); else Object.values(x).forEach(walk); } }; walk(rel);
  assert.ok(!tous.some((x) => /T00:00:00(?:\.000)?Z$/.test(x.start)), 'une date seule lue comme 1 h du matin');
});

test('C-09 : l\'ancienne adresse d\'une soirée ne renvoie pas vers une autre soirée par le seul nom de la ville', async () => {
  const { cibleRedirection } = await import('../src/site.mjs');
  const faites = ['after-christmas-party-barracuda-cannes-2026-12-26'];
  const r = cibleRedirection('cannes-social-club-foodies-new-friends-2026-12-26', { faites, villeDe: new Map([[faites[0], 'Cannes']]), ville: 'Cannes' });
  assert.equal(r, '#agenda');
  // Un vrai mot du nom en commun renvoie toujours vers la fiche renommée.
  assert.equal(cibleRedirection('after-christmas-barracuda-2026-12-26', { faites, villeDe: new Map([[faites[0], 'Cannes']]), ville: 'Cannes' }), `soiree/${faites[0]}/`);
});

test('C-10 : Roquebrune-sur-Argens (Var) n\'a pas le réseau de bus de Menton', async () => {
  const { RESEAUX_OFFICIELS } = await import('../src/site.mjs');
  const res = (v) => RESEAUX_OFFICIELS.find((x) => x.re.test(v))?.nom || '';
  assert.notEqual(res('Roquebrune-sur-Argens'), 'Zestbus');
  assert.equal(res('Roquebrune-Cap-Martin'), 'Zestbus');
  assert.equal(res('Menton'), 'Zestbus');
});

test('NAV-03 / NAV-A01 / C-12 / T-D-03 : messages de page vide, favoris vides, story et « 1 soirée »', async () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /seulFav && T\.aucunFav \? T\.aucunFav : sansFiltre && aucune\.dataset\.vide/);
  assert.match(app, /toast\(`\$\{T\.storyOk\} \$\{d\.compte\}`\)/);
  assert.ok(!/documentElement\.lang === 'fr' \? 'Image/.test(app));
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /id="aucune" data-vide=/);
  assert.match(site, /liste\.length === 1 && t\.js\?\.voirN1/);
  const { TXT } = await import('../src/site-langues.mjs');
  for (const l of ['fr', 'en', 'it', 'es', 'zh', 'ar']) { assert.ok(TXT[l].js.storyOk && TXT[l].js.storyKo, l); }
});

test('CL-04 : les lieux d\'été de Saint-Tropez et Ramatuelle relus ont leur saison sourcée', () => {
  const s = JSON.parse(readFileSync(new URL('../contenus/saisons-nuit.json', import.meta.url), 'utf8'));
  for (const nom of ["Lilly's Club", 'Raspoutine', 'Noto', 'Tahiti Beach', 'Tiki Beach']) {
    const l = s.lieux.find((x) => x.nom === nom); assert.ok(l, nom); assert.match(l.source, /^https:\/\//); assert.match(l.de, /^\d\d-\d\d$/); assert.match(l.a, /^\d\d-\d\d$/);
  }
});

test('contrôle du 23/12 au soir : le fond flou d\'une fiche ne pointe jamais vers une version 480 absente', () => {
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  const l = site.split('\n').find((x) => x.includes('<img class="fond-flou" src="${base}${s.affiche.replace'));
  assert.ok(l && /existsSync\(path\.join\(ROOT, s\.affiche\.replace\(\/\\\.jpg\$\/, '-480\.webp'\)\)\)/.test(l), 'contrôle d\'existence absent');
});

test('contrôle du 23/12 au soir : un post « libre » publié en bon plan la veille écarte un 2e bon plan', async () => {
  const { choixLibre } = await import('../src/coherence.mjs');
  const now = new Date('2026-12-23T12:00:00Z'), jourDe = (d) => d.toISOString().slice(0, 10);
  const historique = [{ id: 'libre', date: '2026-12-22', publication: { id: 'libre', type: 'bonplan', variante: 'petits-prix' } }];
  assert.deepEqual(choixLibre({ now, historique, slots: () => [], jourDe }), ['weekend']); // décision du comité du 23/12 au soir
  // Veille guide : le bon plan reste possible.
  assert.deepEqual(choixLibre({ now, historique: [{ id: 'libre', date: '2026-12-22', publication: { type: 'guide' } }], slots: () => [], jourDe }), ['petits-prix']);
});

test('23/12 au soir : plus de créneau de publication à 20 h (Paris), l\'heure qui touche le moins', async () => {
  const { HEURE_MAX_UTC } = await import('../src/cerveau.mjs');
  assert.equal(HEURE_MAX_UTC, 18);
  const c = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  assert.ok(c.reglages.creneaux_utc.length >= 3 && c.reglages.creneaux_utc.every((h) => h <= HEURE_MAX_UTC), String(c.reglages.creneaux_utc));
});

test('24/12 : une famille publiée la veille (bon plan) n\'est plus préparée comme candidat du comité', async () => {
  const { famillesRecentes } = await import('../src/coherence.mjs');
  const { secoursPossibles } = await import('../src/secours.mjs');
  const now = new Date('2026-12-24T12:00:00Z'), jourDe = (d) => d.toISOString().slice(0, 10);
  const f = famillesRecentes({ now, historique: [{ id: 'libre', date: '2026-12-23', publication: { type: 'bonplan' } }, { id: 'guide', date: '2026-12-20' }], jourDe });
  assert.deepEqual([...f], ['bonplan']);
  assert.ok(!secoursPossibles({ type: 'incontournables', variante: 'tekno' }, f).some((s) => s.type === 'bonplan'));
  assert.equal(famillesRecentes({ now, historique: [{ id: 'bonplan-petits-prix', date: '2026-12-23', supprime: true }], jourDe }).size, 0);
});

test('24/12 au soir : la liste techno sans assez d\'affiches laisse sa place à la liste du Nouvel An (commercial), jamais à elle-même', async () => {
  const { secoursPossibles } = await import('../src/secours.mjs');
  const t = secoursPossibles({ type: 'incontournables', variante: 'techno' }, new Set(['bonplan']));
  assert.ok(t.some((s) => s.type === 'incontournables' && s.variante === 'commercial'));
  assert.ok(!t.some((s) => s.type === 'incontournables' && s.variante === 'techno'));
  assert.ok(secoursPossibles({ type: 'incontournables', variante: 'tekno' }).some((s) => s.variante === 'commercial'));
  const c = secoursPossibles({ type: 'incontournables', variante: 'commercial' });
  assert.ok(!c.some((s) => s.variante === 'commercial') && c.some((s) => s.variante === 'techno'));
});
