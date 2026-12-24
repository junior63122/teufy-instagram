// Contrôle terrain du 23/12/2026, corrections du 24/12 : chaque défaut corrigé a son test (il l'aurait détecté).
// Les testeurs sont des simulations, pas de vraies personnes. Aucun appel réseau, aucune IA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const app = lireF('site/app.js');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { statutLieu, motVille, OUV, VT, lireSaison };`)();

// --- Groupe « Ce soir et lieux » ---------------------------------------------------------------------------------------
test('T-D-01 : L\'Eden Bar (12h–19h puis 19h–3h) est « ouvert jusqu\'à 3h » à 15 h, pas « jusqu\'à 19h »', () => {
  const plages = [{ j: [2, 3, 4, 5, 6, 7], de: '12:00', a: '19:00' }, { j: [2, 3, 4, 5, 6], de: '19:00', a: '03:00' }];
  const r = A.statutLieu({ plages }, { jour: 3, min: 15 * 60, mmjj: '12-23' });
  assert.equal(r.cls, 'ouvert');
  assert.equal(r.h, '03:00');
  assert.equal(r.fin, 27 * 60);
  // Le dimanche, seule la plage de jour existe : « jusqu'à 19h » reste juste.
  assert.equal(A.statutLieu({ plages }, { jour: 7, min: 15 * 60, mmjj: '12-27' }).h, '19:00');
  // Deux plages séparées (midi, soir) ne sont pas fusionnées.
  const coupe = [{ j: [3], de: '12:00', a: '14:30' }, { j: [3], de: '19:00', a: '23:00' }];
  assert.equal(A.statutLieu({ plages: coupe }, { jour: 3, min: 13 * 60, mmjj: '12-23' }).h, '14:30');
  // Une nuit coupée à minuit (20h–24h puis 0h–3h) se lit d'un seul tenant.
  const minuit = [{ j: [3], de: '20:00', a: '24:00' }, { j: [4], de: '00:00', a: '03:00' }];
  assert.equal(A.statutLieu({ plages: minuit }, { jour: 3, min: 22 * 60, mmjj: '12-23' }).h, '03:00');
});

test('CL-03 : sur /ce-soir/, un lieu qui ferme avant 20 h (Plage Beau Rivage, 18 h) n\'est pas compté « ouvert ce soir »', () => {
  const r = A.statutLieu({ plages: [{ j: [1, 2, 3, 4, 5, 6, 7], de: '10:00', a: '18:00' }] }, { jour: 3, min: 15 * 60, mmjj: '12-23' });
  assert.equal(r.cls, 'ouvert');
  assert.ok(r.fin < 1200, 'fin avant 20 h');
  // La liste « ouverts ce soir » range ce lieu avec les fermés (le libellé « Ouvert maintenant · jusqu'à 18h » reste vrai).
  assert.match(app, /if \(cls == 'ouvert' && r\.fin >= 720 && r\.fin < 1200 && el\.closest\('\.lieux-ce-soir'\)\) el\.dataset\.statut = 'ferme';/);
  assert.equal(A.OUV({ dataset: { statut: 'ferme' } }), false);
  // Relecture : un after ouvert jusqu'à 7 h, vu à 6 h 30 (fin = 420), reste ouvert : seules les fermetures entre 12 h et 20 h sont visées.
  assert.equal(A.statutLieu({ plages: [{ j: [6], de: '23:00', a: '07:00' }] }, { jour: 7, min: 390, mmjj: '12-27' }).fin, 420);
  assert.equal(A.OUV({ dataset: { statut: 'bientot' } }), true);
});

test('T-D-02 : après 20 h, les lieux fermés sont titrés « Fermés maintenant », dans les 6 langues', () => {
  for (const L of LANGUES) {
    const m = A.motVille('fermesM', 0, L);
    assert.ok(m && m !== A.motVille('fermes', 0, L), L);
    assert.doesNotMatch(m, /soir|tonight|stasera|noche|今晚|الليلة/, L);
    const js = TXT[L]?.js || {};
    if (js.fermesCeSoir) assert.ok(js.fermesMaint && js.fermesMaint !== js.fermesCeSoir, `fermesMaint ${L}`);
  }
  assert.match(app, /\['ferme', \(min < 1200 \? T\.fermesCeSoir : T\.fermesMaint\) \|\| 'Fermés ce soir'\]/);
  assert.match(app, /motVille\(instantParis\(maintenant\)\.min < 1200 \? 'fermes' : 'fermesM', 0, L\)/);
});

test('D-07 : à 2 h, une rubrique de /ce-soir/ dont toutes les adresses sont fermées (restos du soir) est cachée', () => {
  assert.match(app, /qsa\('section\[data-rubrique\] > \.lieux-tard'\)\.forEach\(\(g\) => \{ if \(!g\.querySelector\('\.fiche-lieu:not\(\[data-statut=ferme\]\)'\)\) g\.parentElement\.style\.display = 'none'; \}\);/);
  // La règle tourne après le calcul des statuts (même bloc que le repli des boîtes et bars fermés).
  assert.ok(app.indexOf("section[data-rubrique] > .lieux-tard") > app.indexOf("qsa('.lieux-ce-soir').forEach((g) => {"));
});

test('D-08 : /ce-soir/ montre les mêmes adresses pour manger tard que /manger-tard/ (repli dans le navigateur)', async () => {
  const { pourTests: P } = await import('../src/site.mjs');
  const t = TXT.fr, tr = (x) => x;
  const H = (de, a) => `lun–dim ${de}–${a}`;
  const tardifs = [];
  for (const [ville, n] of [['Nice', 6], ['Cannes', 5], ['Monaco', 2]]) for (let i = 0; i < n; i++) tardifs.push({ nom: `Snack ${ville} ${i}`, type: 'manger-tard', categorie: 'Snack', ville, horaires: H('18h', `${2 + (i % 3)}h`), fermetures: { 1: 120 + 60 * (i % 3) }, lat: 43.7, lng: 7.2, source: 'https://www.openstreetmap.org/node/1', slug: `snack-${ville}-${i}`.toLowerCase() });
  P.tardifs(tardifs);
  const h = P.pageCeSoir({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'ce-soir/', maj: '', soirees: [], lieux: [], now: new Date('2026-12-23T22:30:00Z') });
  const bloc = h.slice(h.indexOf('id="manger-tard"'), h.indexOf('</section>', h.indexOf('id="manger-tard"')));
  assert.equal((bloc.match(/class="fiche-lieu/g) || []).length, tardifs.length, 'toutes les adresses, pas 3 par ville choisies à la construction');
  assert.match(bloc, /data-max="8"/, 'repli dans le navigateur (ouvertes d\'abord), rien n\'est retiré');
  assert.match(bloc, /href="\.\.\/manger-tard\/"/, 'le lien vers la page complète reste');
  assert.equal(P.MAX_TARD['manger-tard'], 3);
  P.tardifs([]);
});

test('D-09 : Le Petit Bain (Hyères) n\'a plus qu\'une fiche : l\'adresse « 19h–1h » d\'OpenStreetMap, contredite par le site officiel, est retirée', async () => {
  const man = JSON.parse(lireF('contenus/nuit-tardive-manuels.json'));
  const r = (man.retirer || []).find((x) => x.nom === 'Le Petit Bain' && x.ville === 'Hyères');
  assert.ok(r, 'retrait écrit dans le fichier');
  assert.match(r.source, /lepetitbainhyeres\.fr/);
  assert.equal(r.relu, '2026-12-24');
  const { nuitTardive } = await import('../src/site.mjs');
  const l = await nuitTardive();
  assert.ok(!l.some((x) => x.nom === 'Le Petit Bain' && x.ville === 'Hyères'), 'plus de resto du soir « Le Petit Bain »');
  assert.ok(l.length > 20, 'les autres adresses restent');
  const lm = JSON.parse(lireF('contenus/lieux-manuels.json')).lieux.find((x) => x.nom === 'Le Petit Bain' && x.ville === 'Hyères' && !x.retirer);
  assert.equal(lm.type, 'beach-club');
  assert.match(lm._source, /lepetitbainhyeres\.fr/);
  assert.equal(lm._verifie, '2026-12-24');
  assert.ok(!lm.horaires, 'aucun horaire deviné');
});

test('D-10 : un favori terminé retiré est nommé dans le message (« … est terminée »), en 6 langues', () => {
  for (const L of LANGUES) { const js = TXT[L]?.js || {}; if (js.aucunFav) assert.match(js.favFini || '', /\{n\}/, `favFini ${L}`); }
  assert.match(app, /localStorage\.setItem\('teufy-fav-finis', JSON\.stringify\(fin\.map\(/);
  // Le message vide (liste et toast du filtre « Favoris ») devient « « X » est terminée… » quand il ne reste aucun favori.
  assert.match(app, /if \(f\?\.length && T\.favFini && !favoris\.size\) T\.aucunFav = T\.favFini\.replace\('\{n\}', f\[0\]\);/);
  assert.match(app, /seulFav && T\.aucunFav \? T\.aucunFav :/);
  // La politique de confidentialité annonce la nouvelle clé de stockage.
  assert.match(lireF('src/site-legal.mjs'), /teufy-fav-finis \(tes favoris, et le nom de ceux qui sont terminés\)/);
  // Un nouveau favori efface le message.
  assert.match(app, /const sauverFav = \(\) => \{ try \{ localStorage\.removeItem\('teufy-fav-finis'\);/);
});

test('terrain 24/12 : aides partagées des statuts de lieux (OUV, VT, lireSaison), mêmes résultats qu\'avant', () => {
  assert.equal(A.lireSaison('1'), true);
  assert.deepEqual(A.lireSaison('{"de":"05-01","a":"09-15"}'), { de: '05-01', a: '09-15' });
  assert.equal(A.lireSaison(''), null);
  assert.equal(A.VT({ classList: { contains: (c) => c === 'hors-type' } }), false);
});

test('24/12 : la nuit d\'une soirée qui commence à minuit est celle de son affiche, jamais la veille de plus (pastille Ce soir)', async () => {
  const { nuitDe } = await import('../src/site.mjs');
  // La Sauvagerie de Noël : affiche du 25, début le 26 à 0 h (Paris), déjà rangée au 25 par nuitDeLAffiche.
  assert.equal(nuitDe({ jour: '2026-12-25', debut: '2026-12-25T23:00:00.000Z' }), '2026-12-25');
  // After du dimanche matin à 5 h, rangé à sa date : nuit du samedi.
  assert.equal(nuitDe({ jour: '2026-12-27', debut: '2026-12-27T04:00:00.000Z' }), '2026-12-26');
  assert.equal(nuitDe({ jour: '2026-12-24', debut: '2026-12-24T21:00:00.000Z' }), '2026-12-24');
  assert.equal(nuitDe({ jour: '2026-12-26', debut: '2026-12-26T01:00:00.000Z', heureInconnue: true }), '2026-12-26');
});
