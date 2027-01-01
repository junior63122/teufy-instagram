// 01/01/2027 : le Magnolia Café était sans photo sur /restaurants/. Le robot Lieux (outils/images-lieux.mjs) remplaçait à chaque relevé
// les fichiers site/lieux/<compte>-couv, -couv2, -couv3 par les dernières publications du compte ; sa photo validée (pâtes aux
// palourdes, vérifiée à l'œil le 23/12/2026) a disparu dès que le compte a publié trois autres images, toutes refusées (verres de vin,
// lumières floues, carte de vœux). La dernière photo validée est maintenant gardée tant qu'aucune nouvelle photo validée ne la remplace.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { photoLieuValidee, photoLieuRefusee, photoValideeAGarder, emplacementPhotoGardee, photoValideeDuCompte, photoLieuPourSoiree } from '../src/photos-lieux.mjs';

const PATES = new URL('./fixtures-reelles/magnoliacafenice-pates-palourdes.jpg', import.meta.url).pathname;

test('emplacement de l’ancienne photo validée après un relevé', () => {
  const valide = (f) => f === 'ok.jpg';
  // Relevé du 01/01 : trois nouvelles photos, aucune validée → l'ancienne reprend la dernière place (jamais perdue).
  assert.equal(emplacementPhotoGardee([{ fichier: 'a.jpg' }, { fichier: 'b.jpg' }, { fichier: 'c.jpg' }], { valide }), 2);
  // Toutes refusées (retirées du relevé) → première place.
  assert.equal(emplacementPhotoGardee([], { valide }), 0);
  assert.equal(emplacementPhotoGardee([{ fichier: 'a.jpg' }], { valide }), 1);
  // Une nouvelle photo validée la remplace.
  assert.equal(emplacementPhotoGardee([{ fichier: 'a.jpg' }, { fichier: 'ok.jpg' }], { valide }), -1);
});

test('la photo gardée est la photo validée du compte, jamais une photo refusée', () => {
  assert.ok(photoLieuValidee(PATES) && !photoLieuRefusee(PATES));
  assert.equal(photoLieuPourSoiree(PATES), false, 'plat seulement : jamais comme visuel d’une soirée');
  const ex = (f) => /-couv3\.jpg$/.test(f);
  assert.equal(photoValideeAGarder('magnoliacafenice', { existe: () => true, valide: (f) => (ex(f) ? photoLieuValidee(PATES) : '') }), 'site/lieux/magnoliacafenice-couv3.jpg');
  // Refusée après coup (photoLieuValidee rend '') : rien n'est gardé.
  assert.equal(photoValideeAGarder('magnoliacafenice', { existe: () => true, valide: () => '' }), '');
});

test('le robot Lieux met la photo validée de côté avant le relevé et la remet si rien ne la remplace', () => {
  const src = readFileSync(new URL('../outils/images-lieux.mjs', import.meta.url), 'utf8');
  const avant = src.indexOf('copyFileSync(path.join(ROOT, validee), sauvee)'), boucle = src.indexOf('for (const m of photosLieu)'), remise = src.indexOf('emplacementPhotoGardee(gardees');
  assert.ok(avant > 0 && boucle > avant && remise > boucle, 'copie avant le téléchargement des nouvelles photos, remise après');
  assert.match(src, /if \(i >= 0 && photoLieuValidee\(sauvee\)\)/, 'remise seulement si elle est toujours validée (refus appliqués)');
  assert.match(src, /-1200\.webp/, 'la variante 1200 d’un emplacement est retirée quand l’image change');
});

test('Magnolia Café : sa photo validée est de nouveau montrée sur /restaurants/', () => {
  const f = photoValideeDuCompte('magnoliacafenice');
  assert.ok(f, 'une photo validée du compte est en place');
  assert.ok(photoLieuValidee(f) && !photoLieuRefusee(f));
});
