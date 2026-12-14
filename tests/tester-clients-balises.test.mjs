// Parcours clients simulés du 14/12/2026 : l'outil outils/tester-clients.cjs cherchait encore la barre d'onglets du bas (retirée
// le 08/12) et l'ancien message [data-aucune-soiree] (remplacé le 09/12) : 100 % des parcours « Ce soir » comptés « bloqués » alors
// que le site marchait, et les fiches retirées ou déplacées comptées comme fiches sans billet. L'outil doit suivre le vrai site :
// chaque balise qu'il attend doit exister dans le code qui fabrique les pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const outil = lire('outils/tester-clients.cjs'), site = lire('src/site.mjs'), app = lire('site/app.js');

test('« Ce soir » sur téléphone : le lien de l\'en-tête que l\'outil touche existe dans le site', () => {
  assert.match(outil, /header\.barre a\.tete-soir\[href\$="ce-soir\/"\]/);
  assert.match(site, /class="tete-soir seul-mobile" href="\$\{[^}]*\}ce-soir\/"/);
});

test('soir sans soirée : le message que l\'outil reconnaît est bien celui que le site affiche', () => {
  assert.match(outil, /\.pas-ce-soir\[role="status"\]/);
  assert.match(app, /p\.className = 'pas-ce-soir'; p\.setAttribute\('role', 'status'\)/);
});

test('fiches retirées et déplacées : reconnues par l\'outil comme par le site', () => {
  assert.match(outil, /\.page-retiree/);
  assert.match(site, /page-retiree/);
  assert.match(outil, /meta\[http-equiv="refresh"\]/);
  assert.match(site, /http-equiv="refresh"/);
  // Une fiche retirée doit toujours le dire et proposer d'autres soirées : l'outil l'exige (pas d'assouplissement).
  assert.match(outil, /page-retiree h1[\s\S]{0,200}main a\.bouton, main \.carte h3 a/);
});
