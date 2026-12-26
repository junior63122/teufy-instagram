// Audit SEO, GEO et sécurité du 25/12/2026 (corrections validées par le fondateur le 25/12/2026, 19 h 57) :
// titres « sujet d'abord, marque ensuite » de 60 caractères au plus, dateModified réel dans le JSON-LD,
// og:image:width / og:image:height pour l'image de partage de la marque, titre « Contact » traduit en anglais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titrePage, TITRE_MAX, ldAvecDate, datePage, IMAGE_MARQUE, IMAGE_MARQUE_TAILLE, PRESSE_CONTACT, pourTests as P } from '../src/site.mjs';
import { LANGUES, TXT } from '../src/site-langues.mjs';

test('titres : 60 caractères au plus, marque à la fin', () => {
  assert.equal(titrePage('Teufy · Soirées à Nice'), 'Soirées à Nice | Teufy');
  const long = titrePage('Thursday Live Sessions avec un très long nom de soirée au Grimaldi Forum Monaco · Teufy');
  assert.ok(long.length <= TITRE_MAX, long);
  assert.match(long, / \| Teufy$/);
  assert.ok(titrePage('x'.repeat(30) + ' ' + 'y'.repeat(40)).length <= TITRE_MAX);
  for (const l of LANGUES) {
    const h = titrePage(TXT[l].homeTitre);
    assert.ok(h.length <= TITRE_MAX, `${l} : ${h}`);
    assert.doesNotMatch(h, /^Teufy/, l);
    assert.match(h, / \| Teufy$/, l);
  }
});

test('Contact : titres différents en français et en anglais', () => {
  assert.notEqual(PRESSE_CONTACT.fr.contact[0], PRESSE_CONTACT.en.contact[0]);
});

test('dateModified : ajouté au nœud de page, sinon nœud WebPage ; les articles gardent leur date', () => {
  const a = ldAvecDate([{ '@type': 'Event', name: 'x' }], { url: 'https://teufyparty.com/soiree/x/', titre: 'X', lang: 'fr', date: '2026-12-20' });
  const p = a.find((x) => x['@type'] === 'WebPage');
  assert.equal(p.dateModified, '2026-12-20');
  assert.equal(p['@id'], 'https://teufyparty.com/soiree/x/#page');
  const f = ldAvecDate([{ '@type': 'FAQPage', mainEntity: [] }], { url: 'u', titre: 'T', lang: 'fr', date: '2026-12-21' });
  assert.equal(f.length, 1);
  assert.equal(f[0].dateModified, '2026-12-21');
  const n = ldAvecDate([{ '@type': 'NewsArticle', dateModified: '2026-12-01' }], { url: 'u', titre: 'T', lang: 'fr', date: '2026-12-21' });
  assert.equal(n.length, 1);
  assert.equal(n[0].dateModified, '2026-12-01');
});

test('date réelle : inchangée tant que la page ne change pas, date du jour quand elle change', () => {
  const cle = `__test__/${Date.now()}/`;
  assert.equal(datePage(cle, 'contenu A', { aujourdhui: '2026-12-20' }), '2026-12-20');
  assert.equal(datePage(cle, 'contenu A', { aujourdhui: '2026-12-25' }), '2026-12-20');
  assert.equal(datePage(cle, 'contenu B', { aujourdhui: '2026-12-25' }), '2026-12-25');
});

test('gabarit : dateModified dans le JSON-LD et dimensions de l\'image de la marque', () => {
  const g = P.gabarit({ lang: 'fr', t: TXT.fr, titre: 'Soirées à Nice · Teufy', description: 'D', chemin: 'soirees-nice/', base: '../', corps: '<p>c</p>', compte: '@teufy_official' });
  assert.match(g, /"dateModified":"\d{4}-\d{2}-\d{2}"/);
  assert.match(g, new RegExp(`og:image" content="[^"]*${IMAGE_MARQUE.replace(/[.]/g, '\\.')}">\\n<meta property="og:image:width" content="${IMAGE_MARQUE_TAILLE[0]}">\\n<meta property="og:image:height" content="${IMAGE_MARQUE_TAILLE[1]}">`));
  const autre = P.gabarit({ lang: 'fr', t: TXT.fr, titre: 'T', description: 'D', chemin: 'x/', base: '../', corps: '<p>c</p>', compte: '@teufy_official', image: 'https://exemple.org/affiche.jpg' });
  assert.doesNotMatch(autre, /og:image:width/);
  const cache = P.gabarit({ lang: 'fr', t: TXT.fr, titre: 'T', description: 'D', chemin: 'y/', base: '../', corps: '<p>c</p>', compte: '@teufy_official', indexer: false });
  assert.doesNotMatch(cache, /"dateModified"/);
});
