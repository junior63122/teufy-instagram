// Veille hebdomadaire du 14/12/2026 : la revue visuelle signalait « texte coupé » sur tous les boutons arabes (/ar/) alors que le
// texte était entier : le reflet animé (::after poussé hors du bouton) gonflait scrollWidth en écriture de droite à gauche.
// Vérifié dans Chromium : bouton LTR vraiment coupé = signalé ; bouton RTL coupé = signalé ; bouton RTL entier = plus signalé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../outils/revue-visuelle.cjs', import.meta.url), 'utf8');

test('revue visuelle : texte coupé mesuré sur le texte lui-même, scrollWidth toujours exigé', () => {
  const ligne = src.split('\n').find((l) => l.includes('const coupes ='));
  assert.match(ligne, /e\.scrollWidth > e\.clientWidth \+ 2/); // la condition d'origine est gardée
  assert.match(ligne, /&& texteDeborde\(e\)\)/);
  const corps = src.match(/const texteDeborde = (\(e\) => \{.*?\};)\n/)[1];
  const elt = (texte, client, pad = 16) => ({ clientWidth: client, texte, pad });
  const document = { createRange: () => { let e; return { selectNodeContents: (x) => { e = x; }, getBoundingClientRect: () => ({ width: e.texte }) }; } };
  const getComputedStyle = (e) => ({ paddingLeft: `${e.pad}px`, paddingRight: `${e.pad}px` });
  const texteDeborde = new Function('document', 'getComputedStyle', `return ${corps.replace(/;$/, '')}`)(document, getComputedStyle);
  assert.equal(texteDeborde(elt(146, 178)), false); // « كل الأماكن المفتوحة الليلة » : 146 px de texte, 178 px de bouton
  assert.equal(texteDeborde(elt(300, 60)), true); // vraiment coupé
  assert.equal(texteDeborde(elt(150, 178)), true); // dépasse la place du contenu (178 - 32)
});

// Veille du 14/12/2026 : deux fausses alertes « grand vide » (/soirees-nice/ sur téléphone, /faq/ sur ordinateur). Les cartes de
// l'agenda n'entrent qu'au défilement (opacité 0 avant) et les questions de la FAQ (<summary>) n'étaient pas comptées.
// Contrôle de l'outil : un vrai vide de 700 px injecté dans /soirees-nice/ est toujours signalé (720 px sur téléphone).
test('revue visuelle : cartes de l’agenda entrées et questions de la FAQ comptées avant la mesure du vide', () => {
  assert.match(src, /querySelectorAll\('\.liste \.carte:not\(\.entre\)'\)\.forEach\(\(e\) => e\.classList\.add\('entre'\)\)/);
  const ligne = src.split('\n').find((l) => l.includes('const blocs ='));
  assert.match(ligne, /figure, summary'/);
  assert.match(src, /if \(vide > H \* 0\.4\)/); // seuil inchangé
});
