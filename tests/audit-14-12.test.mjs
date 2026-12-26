// Audit intégral du 14/12/2026 (outils/PROMPT-AUDIT.md) : défauts reproduits deux fois sur la copie locale du site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titrePage, nomRetirePropre, titreRetiree, pourTests as P } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

test('audit 14/12 : un titre raccourci ne finit jamais sur un petit mot (« sur la », « de », « en »)', () => {
  const cas = [
    ["Spaece | DJ & Coach | Nice Cannes Antibes : prochaines dates et soirées sur la Côte d'Azur · Teufy", 'fr'],
    ['Multi Prizme II: el 109 de Niza se transforma en multiverso el 13 de febrero de 2027 · Teufy', 'es'],
    ['Dónde comer después de la discoteca: abierto a las 2 h, 3 h, 5 h de la mañana en Niza, Cannes, Tolón · Teufy', 'es'],
    ['Spaece | DJ & Coach | Nice Cannes Antibes: prossime date e serate in Costa Azzurra e dintorni della · Teufy', 'it'],
  ];
  for (const [t] of cas) {
    const x = titrePage(t);
    assert.ok(x.length <= 90, x);
    assert.match(x, / \| Teufy$/);
    assert.doesNotMatch(x.replace(/ \| Teufy$/, ''), /[\s(](sur|la|le|de|en|el|del|della|e|y|à|and|of|the)$/i, x);
  }
  // un titre court n'est jamais touché, même s'il finit par un petit mot
  assert.equal(titrePage('Sortir à Nice · Teufy'), 'Sortir à Nice | Teufy');
});

test('audit 14/12 : nom déjà entre guillemets, jamais « « Nom » » sur une page retirée', () => {
  assert.equal(nomRetirePropre('« Echoes From Morocco »'), 'Echoes From Morocco');
  assert.equal(nomRetirePropre('“Echoes From Morocco”'), 'Echoes From Morocco');
  assert.equal(nomRetirePropre('Le « Grand » bal'), 'Le « Grand » bal');
  const x = titreRetiree({ t: TXT.fr, nom: nomRetirePropre('« Echoes From Morocco »'), ou: 'Théâtre de Grasse' });
  assert.doesNotMatch(x, /« «|» »/, x);
});

test('audit 14/12 : le cœur et « Voir la soirée » lisent le nom avec la casse du titre visible, pas en capitales brutes', () => {
  const S = { id: 'essai', nom: 'Thursday Live Sessions - DIRTY DEEP', debut: '2026-12-17T21:00:00+01:00', fin: '', jour: '2026-12-17', lieu: 'Le Club', ville: 'Monaco', adresse: '', prix: null, offres: [], styles: ['rock'], tags: [], genres: 'Rock', url: '', filtreVille: 'monaco', zone: 'cote' };
  for (const nom of ['Thursday Live Sessions - DIRTY DEEP', 'DAVID SUN']) {
    const c = P.carte({ ...S, nom }, { t: TXT.fr, base: '', lang: 'fr' });
    const visible = c.match(/<h3><a [^>]*>([^<]*)</)[1];
    const coeur = c.match(/class="coeur" aria-label="Ajouter aux favoris : ([^"]*)"/)[1];
    assert.equal(coeur, visible, `${nom} : cœur « ${coeur} », titre « ${visible} »`);
    assert.match(c, new RegExp(`aria-label="Voir la soirée : ${visible}"`));
  }
});

test('audit 14/12 : pages de style sans photo d\'ambiance en tête (première affiche au premier écran du téléphone)', () => {
  const S = { id: 'essai-2026-12-17', nom: 'Hard Techno Night', debut: '2026-12-17T23:00:00+01:00', fin: '', jour: '2026-12-17', lieu: "L'Antre", ville: 'Nice', adresse: '', prix: null, offres: [], styles: ['techno'], tags: [], genres: 'Techno', url: '', filtreVille: 'nice', zone: 'cote' };
  for (const cleStyle of ['techno', 'afro', 'shatta', 'latino', 'rap', 'house']) {
    const html = P.pageStyle({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soirees-${cleStyle}/`, cleStyle, soirees: [{ ...S, styles: [cleStyle] }], maj: '' });
    assert.match(html, /<section class="hero court sans-photo/, cleStyle);
    assert.doesNotMatch(html, /class="hero-photo"/, `${cleStyle} : photo d'ambiance en tête`);
  }
});

test('audit 14/12 : l\'image d\'une actu reprise de sa source garde ses dimensions (width/height, pas de décalage de page)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  // Chaque image d'actu téléchargée (source, og:image, illustration) a ses dimensions lues dans le fichier.
  for (const motif of ['-src.jpg', '-og.jpg']) {
    const bloc = src.slice(src.indexOf(motif), src.indexOf(motif) + 400);
    assert.match(bloc, /a\.image_site = path\.relative\(ROOT, g\); a\.dims = tailleJpeg\(g\)/, `${motif} : dimensions non lues`);
  }
});
