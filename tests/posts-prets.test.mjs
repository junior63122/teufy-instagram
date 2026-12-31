// Posts et stories prêts (media/posts-prets/, contenus/stories-pretes.json) : complets, légendes propres, fichiers présents.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { couverturePret, choisirMise } from '../src/photos.mjs';
import { dossierPost } from '../src/equipe.mjs';

const ROOT = path.join(import.meta.dirname, '..');
const D = path.join(ROOT, 'media', 'posts-prets');
const dossiers = existsSync(D) ? readdirSync(D).filter((x) => /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(x)) : [];

test('chaque post prêt a 1 à 10 images, une légende propre et au plus 5 hashtags', () => {
  for (const d of dossiers) {
    const imgs = readdirSync(path.join(D, d)).filter((x) => /^\d+[^/]*\.jpe?g$/i.test(x));
    // Réel prêt (27/11/2026) : video.mp4 + couverture.jpg à la place des images.
    // 31/12/2026 : ou une couverture par mise (couverture-<mise>.jpg), choisie le jour même par couverturePret.
    if (existsSync(path.join(D, d, 'video.mp4'))) assert.ok(existsSync(path.join(D, d, 'couverture.jpg')) || couverturePret(readdirSync(path.join(D, d))), `${d} : réel sans couverture`);
    else assert.ok(imgs.length >= 1 && imgs.length <= 10, `${d} : ${imgs.length} images`);
    const l = readFileSync(path.join(D, d, 'legende.txt'), 'utf8');
    assert.ok(l.length <= 2200, `${d} : légende trop longue`);
    assert.ok((l.match(/#[\p{L}\p{N}_]+/gu) || []).length <= 5, `${d} : plus de 5 hashtags`);
    assert.doesNotMatch(l, /plus que \d+|dernières? places?|places? limitées/i, `${d} : fausse rareté`);
    assert.doesNotMatch(l, /—/, `${d} : tiret cadratin`);
    assert.doesNotMatch(l, /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{20E3}]/u, `${d} : emoji dans la légende (directeur : « ça fait IA »)`);
    const html = path.join(D, d, 'sources', 'visuels.html');
    if (existsSync(html)) assert.doesNotMatch(readFileSync(html, 'utf8'), /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u, `${d} : emoji dans les visuels`);
  }
});

test('les stories prêtes pointent vers des fichiers présents dans media/', () => {
  const S = JSON.parse(readFileSync(path.join(ROOT, 'contenus', 'stories-pretes.json'), 'utf8'));
  for (const s of S) {
    assert.match(s.jour, /^\d{4}-\d{2}-\d{2}$/); assert.ok(s.h >= 8 && s.h <= 23, `${s.cle} : heure ${s.h}`);
    for (const f of s.fichiers) { assert.ok(f.startsWith('media/'), f); assert.ok(existsSync(path.join(ROOT, f)), `${f} absent`); }
  }
});

test('réel prêt à plusieurs couvertures : la mise suit la rotation de la grille (31/12/2026)', () => {
  const f = ['video.mp4', 'legende.txt', 'couverture-bas.jpg', 'couverture-centre.jpg', 'couverture-bandeau.jpg', 'couverture-cadre.jpg', 'couverture-affiche.jpg'];
  assert.equal(couverturePret(['video.mp4', 'couverture.jpg']), null);
  // Veille en bandeau (corail), crème juste avant : ni corail ni crème, donc une mise sombre.
  const a = couverturePret(f, ['bandeau', 'cadre', 'affiche']);
  assert.ok(['bas', 'centre'].includes(a.mise), a.mise); assert.equal(a.fichier, `couverture-${a.mise}.jpg`);
  // Veille sombre : plus de mise sombre côte à côte.
  const b = couverturePret(f, ['bas', 'affiche', 'cadre']);
  assert.equal(b.mise, 'bandeau');
  // Jamais d'affiche sur un réel, même fournie.
  for (const r of [[], ['bas'], ['bandeau', 'bas', 'cadre']]) assert.notEqual(couverturePret(f, r).mise, 'affiche');
  assert.equal(couverturePret(f, ['bandeau', 'cadre', 'affiche']).mise, choisirMise(['bandeau', 'cadre', 'affiche'], ['cadre', 'bandeau', 'bas', 'centre']));
});

test('after movie du 01/01/2027 : validé par le directeur, à la place du post du jour, aucun fait inventé', () => {
  const d = path.join(D, '2027-01-01-reel-nouvel-an');
  const m = JSON.parse(readFileSync(path.join(d, 'publication.json'), 'utf8'));
  assert.equal(m.valide, true); assert.match(m._valide, /after movie/i);
  assert.equal(m.publication_ordonnee, undefined, 'le comité contrôle : pas de publication ordonnée');
  const P = JSON.parse(readFileSync(path.join(ROOT, 'contenus', 'planning-auto.json'), 'utf8'));
  const x = P.extras.filter((e) => e.date === '2027-01-01' && ['post', 'reel'].includes(e.remplace));
  assert.equal(x.length, 1); assert.equal(x[0].type, 'pret'); assert.equal(x[0].variante, '2027-01-01-reel-nouvel-an'); assert.equal(x[0].remplace, 'post');
  assert.match(dossierPost({ type: 'pret', video: 'v.mp4', legende: 'x', contexte_comite: m.contexte_comite }).contexte_du_post, /directeur/);
  const l = readFileSync(path.join(d, 'legende.txt'), 'utf8');
  assert.doesNotMatch(l, /@|\d+ ?€|Côte d'Azur|Nice|Cannes|Monaco/, 'ni tag, ni prix, ni lieu');
});
