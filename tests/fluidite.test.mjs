// 08/12/2026 (directeur : « quand on appuie quelque part, qu'il y ait un suivi, qu'on voie que c'est lié et pas juste une
// page statique ; des changements de page plus fluides, qu'on ressente bien la continuité ») : transitions entre pages,
// affiche qui vole de la carte à la fiche, retour au toucher, barre de chargement, préchargement, mouvements réduits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { pourTests as P } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
// Même réduction que src/site.mjs (le style part en ligne minifié, dans chaque page).
const cssMin = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const tete = app.slice(app.indexOf('// --- Fluidité des changements de page'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { idSoiree, estRetour, finirBarre, cibleAppui, TOUCHABLES, CARTES_TOUCHABLES };`)();
const bloc = app.slice(app.indexOf('// Changement de page fluide (08/12/2026'), app.indexOf("addEventListener('focusin', precharger);"));

test('transitions entre pages : activées, courtes (200 à 300 ms), en-tête fixe, repli sans risque', () => {
  assert.match(cssMin, /@view-transition\{navigation:auto\}/);
  const duree = (sel) => Number((cssMin.match(new RegExp(`::view-transition-${sel}\\(root\\)\\{animation:[\\w-]+ ([\\d.]+)s`)) || [])[1]);
  for (const sel of ['old', 'new']) { const d = duree(sel); assert.ok(d >= 0.2 && d <= 0.3, `${sel} : ${d} s`); }
  assert.match(cssMin, /\.barre\{view-transition-name:barre\}/, 'en-tête nommé : il reste en place');
  assert.match(cssMin, /::view-transition-old\(barre\),::view-transition-new\(barre\)\{animation:none\}/);
  // Un élément nommé présent d'un seul côté suit le fondu (sinon il resterait affiché puis disparaîtrait d'un coup).
  for (const n of ['affiche-soiree', 'barre', 'nav', 'onglets']) assert.match(cssMin, new RegExp(`::view-transition-old\\(${n}\\)(:only-child)?[^{]*:only-child`), n);
  // Retour en arrière : sens inversé ; arabe : sens miroir.
  assert.match(cssMin, /html\[dir=rtl\],html\.vt-retour\{--vt-dx:-22px\}/);
  // Jamais de nom de transition écrit en dur dans le HTML (risque de doublon sur une page).
  assert.doesNotMatch(site, /view-transition-name/);
});

test('affiche partagée : un seul élément nommé à la fois, posé par le script, effacé après', () => {
  assert.equal((app.match(/viewTransitionName = /g) || []).length, 2, 'seuls nommer() et effacer() touchent les noms');
  assert.match(bloc, /const lier = \(el\) => \{\s*effacer\(\);/, 'chaque pose efface d\'abord les noms précédents');
  assert.match(bloc, /if \(f && f !== el\) nommer\(f, 'none'\)/, "l'affiche de la fiche ouverte cède son nom à la carte touchée");
  assert.match(bloc, /addEventListener\('pageswap'/);
  assert.match(bloc, /addEventListener\('pagereveal'/);
  assert.match(bloc, /vt\.finished\.finally\(\(\) => \{ effacer\(\);/);
  assert.match(bloc, /if \(e\.persisted\) effacer\(\)/, 'page gardée en mémoire : noms du départ retirés');
  // Côté fiche, le style nomme la seule affiche de la page (image ou illustration), jamais en mouvements réduits.
  assert.match(cssMin, /@media\(prefers-reduced-motion:no-preference\)\{\.fiche-affiche>img:not\(\.fond-flou\),\.fiche-affiche>\.affiche-fiche\{view-transition-name:affiche-soiree\}\}/);
});

test('adresse de fiche → identifiant de la soirée, dans toutes les langues', () => {
  assert.equal(F.idSoiree('https://teufyparty.com/soiree/ben-carter-2026-12-12/'), 'ben-carter-2026-12-12');
  assert.equal(F.idSoiree('../../en/soiree/x-2026-12-31/'), 'x-2026-12-31');
  assert.equal(F.idSoiree('https://teufyparty.com/soirees-techno/'), null);
  assert.equal(F.idSoiree('https://teufyparty.com/'), null);
  assert.equal(F.idSoiree(''), null);
});

test('retour en arrière détecté seulement pour un vrai retour dans l\'historique', () => {
  assert.equal(F.estRetour({ navigationType: 'traverse', from: { index: 4 }, entry: { index: 3 } }), true);
  assert.equal(F.estRetour({ navigationType: 'traverse', from: { index: 3 }, entry: { index: 4 } }), false);
  assert.equal(F.estRetour({ navigationType: 'push', from: { index: 3 }, entry: { index: 4 } }), false);
  assert.equal(F.estRetour({ navigationType: 'traverse', from: null, entry: { index: 1 } }), false);
  assert.equal(F.estRetour(undefined), false);
});

test('barre de chargement : visible au départ après 150 ms, finie à l\'arrivée, jamais pour un vieil onglet', () => {
  assert.match(cssMin, /html\.en-route::before\{animation:en-route 8s [^}]* \.15s both\}/);
  assert.match(cssMin, /html\.arrive::before\{animation:arrive/);
  assert.match(cssMin, /background:linear-gradient\(90deg,var\(--corail\)/);
  assert.equal(F.finirBarre(1000, 1100), false, 'page instantanée : la barre n\'est jamais apparue');
  assert.equal(F.finirBarre(1000, 1600), true);
  assert.equal(F.finirBarre(1000, 60000), false);
  assert.equal(F.finirBarre(0 / 0, 1600), false);
  assert.match(bloc, /if \(document\.prerendering\) document\.addEventListener\('prerenderingchange', arrivee/);
});

test('retour au toucher : réaction immédiate, sans reflet gris ni délai, carte entière sous le doigt', () => {
  assert.match(cssMin, /a,button,summary,label,select,\[role=button\]\{-webkit-tap-highlight-color:transparent;touch-action:manipulation\}/);
  assert.match(cssMin, /\.bouton,\.puce,\.tete-btn[^{]*\):is\(:active,\.appui\)\{scale:\.96\}/);
  assert.match(cssMin, /\.carte\.appui\{scale:\.985\}/);
  // « scale » (et non « transform ») : ne casse ni les survols ni les éléments déjà déplacés.
  assert.doesNotMatch(css.slice(css.indexOf('/* Retour au toucher'), css.indexOf('/* Barre de chargement')), /transform:scale/);
  // Faux éléments : closest / matches comme le navigateur.
  const el = (tag, cls = [], parent = null, extra = {}) => ({ tag, cls, parent, ...extra,
    matches(sel) { return sel.split(',').map((x) => x.trim()).some((x) => x === tag || (x.startsWith('.') && cls.includes(x.slice(1))) || (x === 'a[href]' && tag === 'a' && this.href) || (x.startsWith(tag + '.') && cls.includes(x.slice(tag.length + 1)))); },
    closest(sel) { let n = this; while (n) { if (n.matches(sel)) return n; n = n.parent; } return null; } });
  const carte = el('article', ['carte']);
  const affiche = el('a', ['affiche'], carte, { href: '/soiree/x/' });
  const img = el('img', ['principale'], affiche);
  const coeur = el('button', ['coeur'], carte);
  const billets = el('a', ['bouton'], carte, { href: 'https://shotgun.live/x' });
  assert.equal(F.cibleAppui(img), carte, 'toucher l\'affiche enfonce toute la carte');
  assert.equal(F.cibleAppui(coeur), coeur, 'le cœur réagit seul');
  assert.equal(F.cibleAppui(billets), billets, 'le bouton Billets réagit seul');
  const pastille = el('a', ['puce'], null, { href: '/soirees-techno/' });
  assert.equal(F.cibleAppui(pastille), pastille);
  assert.equal(F.cibleAppui(el('p')), null);
  assert.equal(F.cibleAppui(el('button', [], null, { disabled: true })), null);
  // Le relâchement revient en douceur sans toucher aux animations de la page ; au doigt, un défilement n'enfonce rien.
  assert.match(bloc, /el\.animate\(\{ scale: \[s, '1'\] \}/);
  assert.match(bloc, /for \(const t of \['pointerup', 'pointercancel', 'dragstart', 'contextmenu'\]\)/);
  assert.match(bloc, /setTimeout\(\(\) => appuye === el && el\.classList\.add\('appui'\), 50\)/);
});

test('mouvements réduits : aucune transition de page, aucun enfoncement, aucune affiche qui vole', () => {
  const reduit = [...cssMin.matchAll(/@media\(prefers-reduced-motion:reduce\)\{((?:[^{}]*\{[^{}]*\})*)\}/g)].map((m) => m[1]).join('\n');
  assert.match(reduit, /@view-transition\{navigation:none\}|navigation:none/);
  assert.match(cssMin, /@media\(prefers-reduced-motion:reduce\)\{@view-transition\{navigation:none\}\}/);
  assert.match(reduit, /\{scale:none;opacity:\.8\}/);
  assert.match(reduit, /html\.en-route::before\{animation:none/);
  assert.match(bloc, /if \(!el \|\| reduit\(\) \|\| !aLEcran\(el\)\)/, 'le script ne nomme rien en mouvements réduits');
  assert.match(bloc, /!reduit\(\) && el\.animate/);
});

test('préchargement : pages du site survolées ou touchées (modéré), préparées au clic, repli léger ailleurs', () => {
  assert.match(site, /prefetch: \[\{ where: LIENS_SPECULATION, eagerness: 'moderate' \}\]/);
  assert.match(site, /prerender: \[\{ where: LIENS_SPECULATION, eagerness: 'conservative' \}\]/);
  assert.match(site, /href_matches: '\/\*'/, 'liens internes seulement');
  assert.match(site, /'sha256-\$\{HASH_SPECULATION\}'/, 'règles autorisées par la politique de sécurité');
  assert.match(app, /HTMLScriptElement\.supports\?\.\('speculationrules'\)/);
  // Une page préparée en avance n'est comptée dans l'audience que si elle est vraiment ouverte.
  assert.match(app, /if \(document\.prerendering\) document\.addEventListener\('prerenderingchange', vue, \{ once: true \}\); else vue\(\);/);
});

// Noms de transition posés par le style : au plus un élément de chaque par page (sinon la transition est abandonnée).
const nomsStatiques = (html) => {
  const corps = html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '');
  const classes = [...corps.matchAll(/class="([^"]*)"/g)].map((m) => m[1].split(/\s+/));
  const n = (c) => classes.filter((l) => l.includes(c)).length;
  const fiche = corps.match(/class="fiche-affiche"[^>]*>\s*<(img|div)\b([^>]*)>/g) || [];
  return { barre: n('barre'), nav: n('nav'), onglets: n('onglets'), affiche: fiche.length };
};
const pasDeDoublon = (html, page) => { for (const [k, v] of Object.entries(nomsStatiques(html))) assert.ok(v <= 1, `${page} : ${v} éléments « ${k} »`); };

test('fiche générée : un seul élément de chaque nom de transition', () => {
  const S = { id: 'x', nom: 'Soirée techno', styles: ['techno'], genres: 'Techno', lieu: 'Le Club', ville: 'Nice', jour: '2026-12-12', debut: '2026-12-12T23:00:00+01:00', prix: 15, offres: [], tags: [], url: 'https://shotgun.live/fr/events/x', filtreVille: 'nice', zone: 'cote' };
  const html = P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: 'soiree/x/', s: S, soirees: [S], maj: '', lieux: [] });
  pasDeDoublon(html, 'fiche');
  assert.equal(nomsStatiques(html).affiche, 1, 'la fiche a bien son affiche (cible de la carte)');
  assert.doesNotMatch(html, /view-transition-name/);
});

test('pages publiées : aucun doublon de nom de transition', () => {
  const racine = new URL('../', import.meta.url);
  const pages = ['index.html', 'ce-soir/index.html', 'soirees-techno/index.html', 'en/index.html'];
  if (existsSync(new URL('soiree/', racine))) for (const d of readdirSync(new URL('soiree/', racine)).slice(0, 60)) pages.push(`soiree/${d}/index.html`);
  let vues = 0;
  for (const p of pages) {
    const f = new URL(p, racine); if (!existsSync(f)) continue;
    pasDeDoublon(readFileSync(f, 'utf8'), p); vues++;
  }
  if (!vues) test.skip?.('pages non construites ici');
});
