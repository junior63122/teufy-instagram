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

// 21/12/2026 : 720 dossiers de soiree/ sur 883 sont des pages « soirée terminée » (renvoi vers l'agenda, 19/12). Tirées comme
// des fiches, elles faisaient compter 749 « pas d'itinéraire » et 215 « rien pour rentrer » sur l'agenda. Et le bouton « afro »
// cherché alors qu'aucune soirée afro n'était au programme (le site cache ce style) : 212 faux « filtre introuvable ».
test('pages « soirée terminée » : l\'outil reconnaît la balise que le site écrit et contrôle le renvoi vers l\'agenda', () => {
  assert.match(site, /<meta name="teufy-ancienne-fiche" content="terminee">/);
  assert.match(outil, /<meta name="teufy-ancienne-fiche" content="terminee">/);
  // Pas d'assouplissement : une page terminée doit renvoyer sur l'agenda avec des soirées ou le message d'agenda vide.
  assert.match(outil, /surAgenda && \(cartes > 0 \|\| vide > 0\)/);
  assert.match(outil, /soirée terminée : pas de renvoi vers l'agenda/);
  assert.match(site, /const LIB_TERMINEE[\s\S]{0,400}url = `\$\{rel\}\$\{pre\(lang\)\}#agenda`/);
});

test('filtre de style : l\'outil ne choisit que les styles que l\'accueil propose (le site cache un style sans soirée)', () => {
  assert.match(outil, /STYLES_PROPOSES = STYLES\.filter\(\(x\) => blocStyles\.includes\(`data-v="\$\{x\}"`\)\)/);
  assert.match(outil, /style: un\(STYLES_JOUES\)/);
  // L'outil vérifie toujours que les cartes affichées sont du style choisi.
  assert.match(outil, /filtre style « \$\{c\.style\} » : \$\{faux\.length\} soirée\(s\) d'un autre style/);
});

test('recherche qui ouvre une page de thème (« Nouvel An » → /nouvel-an/) : l\'outil attend la page avant de compter', () => {
  assert.match(outil, /if \(p\.url\(\) !== avantUrl\) \{ await p\.waitForLoadState\('domcontentloaded'\)/);
  // Toujours au moins un résultat exigé après le second regard.
  assert.match(outil, /r\.ok = r\.resultats > 0; if \(!r\.ok\) souci\(`recherche « \$\{q\} » : aucun résultat alors que/);
});
