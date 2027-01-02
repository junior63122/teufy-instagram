// 12/12/2026 : contrôle terrain, lot C (défauts visuels confirmés par le testeur). Contrôles sans réseau ni IA ; les mesures dans
// un vrai navigateur (chevauchements, contraste, zones tactiles, texte à 200 %, images agrandies, clavier en arabe) sont rejouées
// par outils/tester-scenarios.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { proportionWebp, facteurRecadrage } from '../src/site.mjs';

const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
const scen = readFileSync(new URL('../outils/tester-scenarios.cjs', import.meta.url), 'utf8');

test('1. Carte texte du carrousel « Ce soir » : bande libre pour le cœur et la pastille (plus de chevauchement de la date)', () => {
  assert.match(css, /\.affiche:has\(>\.vtypo\):has\(>\.statut\)>\.vtypo\{padding-top:calc\(82px \+ 1\.25rem\)\}/);
  assert.match(css, /\.rangee \.statut\{top:62px\}/, 'la pastille reste sous le cœur (62 px) : la bande réservée en tient compte');
  assert.match(scen, /pastille hors de la date/);
});

test('2. Mot en corail des grands titres : voile nuit sur les halos du bandeau', () => {
  assert.match(css, /\.hero\.sans-photo \.hero-deco::after\{content:"";position:absolute;inset:0;background:var\(--nuit\);opacity:\.4\}/);
  assert.match(css, /^em\{font-style:normal;color:var\(--corail\)\}/m, 'le corail de la DA est gardé');
  assert.match(scen, /contraste ≥ 3:1/);
});

test('3. Zones tactiles de 44 px sur téléphone (règle du directeur) et contrôle au doigt', () => {
  const tel = css.slice(css.lastIndexOf('@media screen and (max-width:759px){'));
  assert.ok(tel.length > 500, 'bloc téléphone des zones tactiles présent');
  assert.match(tel, /\.faq summary\{padding-block:9px;margin-block:-9px\}/, 'question de la FAQ : 26 → 44 px sans bouger la mise en page');
  assert.match(tel, /\.pied-colonnes a,footer p a\{display:inline-flex;align-items:center;min-height:44px/);
  assert.match(tel, /\.carte \.actions \.bouton,\.fiche-liens \.bouton\{min-height:44px!important;border-block:4px solid transparent;background-clip:padding-box;margin-block:-4px\}/);
  const zone = tel.match(/:is\(([^)]*)\)::after\{content:"";position:absolute;left:50%;top:50%;width:max\(100%,44px\);height:max\(100%,44px\)/);
  assert.ok(zone, 'zone touchable agrandie par pseudo-élément');
  for (const s of ['.marque', '.tete-btn', '.tete-soir', '.groupe button', '.puce', '.hero-partage']) assert.ok(zone[1].split(',').includes(s), s);
  // Le cœur avait déjà sa zone agrandie (::after inset -8 px) : 36 + 16 = 52 px.
  assert.match(css, /\.coeur::after\{content:"";position:absolute;inset:-8px\}/);
  // La minification colle « : » au sélecteur précédent : jamais d'espace devant « :is » dans ce bloc.
  assert.doesNotMatch(tel, /[\w\])] :is\(/);
  // Hors de la feuille critique (poids plafonné, panel28) : contexte distinct, et rien de « toujours critique » dedans.
  assert.doesNotMatch(tel.slice(0, tel.indexOf('@media(max-width:759px){.propose-langue')), /propose-langue/);
  assert.match(scen, /Zones tactiles ≥ 44 px \(téléphone, éléments principaux\)/);
});

test('4. Avantages : la pastille du chiffre grandit avec le texte (rem, pas de px figés)', () => {
  assert.match(css, /\.av-mode b\{flex:none;width:1\.875rem;height:1\.875rem;line-height:1\}/);
});

test('5. Images recadrées en 4:5 : taille déclarée multipliée par le facteur de recadrage', () => {
  assert.equal(facteurRecadrage(0.75), 1.7); // 240x180 dans un cadre 4:5 : x1,67 → on demande 1,7 fois la largeur
  assert.equal(facteurRecadrage(1.5), 1); // affiche en portrait plus haute que le cadre : rien à changer
  assert.equal(facteurRecadrage(0.3), 2); // jamais plus du double
  assert.equal(facteurRecadrage(0), 1); // fichier illisible
  const f = new URL('../site/lieux/honeyclubjuanlespins-couv-800.webp', import.meta.url);
  if (existsSync(f)) { const p = proportionWebp(f.pathname); assert.ok(p > 0.6 && p < 0.7, String(p)); assert.equal(facteurRecadrage(p), 1.9); }
  assert.match(src, /sizes="\(min-width:980px\) \$\{Math\.round\(64 \* k\)\}px, \$\{Math\.round\(31 \* k\)\}vw"/);
  assert.match(src, /sizes="\(min-width:980px\) 50vw, \$\{Math\.round\(92 \* facteurRecadrage\(proportionWebp\(/);
  // Carrousel « Ce soir » : la carte de la liste (vignette 120 px) y est copiée par app.js et agrandie ; une soirée de ce soir
  // déclare la taille du carrousel (sans toucher app.js, dont le poids est plafonné).
  assert.match(src, /sizes: compacte \|\| enListe \? \(soireesCeSoir\(\[s\]\)\.length \? TAILLE_CE_SOIR : TAILLE_COMPACTE\)/);
  assert.match(src, /const TAILLE_CE_SOIR = '\(min-width:980px\) 360px, \(min-width:760px\) 46vw, 78vw';/);
});

test('6. Clavier : une rangée qui défile montre la puce qui reçoit le focus, en arabe aussi (marge de défilement)', () => {
  assert.match(css, /:is\(\.filtre-villes,\.villes-lieux,\.filtre-types,[^)]*\)\{scroll-padding-inline:16px\}/);
  assert.match(scen, /la puce qui a le focus est visible dans sa rangée/);
});

test('7. Liste ordinateur à affiche texte : l\'accroche garde la marge du cœur', () => {
  // 02/01/2027 : même marge de 44 px côté cœur, aussi pour une accroche française (dir=ltr) dans une page en arabe (cœur à gauche).
  assert.match(css, />\.infos>\.accroche\{padding-inline:var\(--pa,0\) var\(--pb,44px\)\}\[dir=rtl\] \[dir=ltr\]\{--pa:44px;--pb:0\}/);
});

test('8. CLS de /soirees-techno/ : « Ce soir » écrit dès la page avec la même nuit que le navigateur (after de 5 h compris)', async () => {
  const { soireesCeSoir } = await import('../src/site.mjs');
  const src2 = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  // Même règle que app.js (soireeDeCeSoir) : date de Paris 6 h avant le début.
  assert.match(src2, /const nuitDe = \(ms\) => new Intl\.DateTimeFormat\('en-CA', \{ timeZone: 'Europe\/Paris' \}\)\.format\(new Date\(ms - 6 \* 3600e3\)\)/);
  assert.match(app, /return \(h >= 17 \|\| h < 6\) && jourParisMs\(debut - 6 \* 3600e3\) === auj; \};/);
  // Une soirée d'il y a plusieurs jours n'est jamais « ce soir ».
  assert.deepEqual(soireesCeSoir([{ debut: '2020-01-01T21:00:00.000Z', jour: '2020-01-01', nom: 'x' }]), []);
  // Pastille du bandeau écrite dans la page ; cachée avec la section quand app.js ne trouve plus rien ce soir.
  assert.match(src2, /live: texteCeSoir\(t, soirees, lang\) \|\| true/);
  assert.match(css, /\.hero:has\(~#ce-soir\[hidden\]\) \.pastille-live\{display:none\}/);
});
