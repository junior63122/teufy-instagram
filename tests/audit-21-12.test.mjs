// Audit intégral du 21/12/2026 (outils/PROMPT-AUDIT.md) : défauts reproduits deux fois sur la copie locale du site
// (outils/audit-seo.mjs et requêtes au serveur local), corrigés, puis ces tests (en échec avant correction).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { PRESSE_CONTACT, introAgenda, pourTests as P } from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const racine = new URL('../', import.meta.url);

test('audit 21/12 : /favicon.ico existe à la racine (les outils qui ne lisent pas la balise icon ne prennent plus de 404)', () => {
  const f = new URL('favicon.ico', racine);
  assert.ok(existsSync(f), 'favicon.ico absent');
  const b = readFileSync(f);
  // En-tête ICO : réservé 0, type 1 (icône), au moins 2 tailles dont une de 32 px.
  assert.equal(b.readUInt16LE(0), 0);
  assert.equal(b.readUInt16LE(2), 1);
  const n = b.readUInt16LE(4);
  assert.ok(n >= 2, `${n} taille(s)`);
  const tailles = Array.from({ length: n }, (_, i) => b[6 + 16 * i] || 256);
  assert.ok(tailles.includes(16) && tailles.includes(32), `tailles ${tailles}`);
  assert.ok(b.length < 20000, `favicon.ico trop lourd (${b.length} o)`);
  // Publié : le workflow de mise en ligne n'exclut pas les .ico de la racine.
  const wf = readFileSync(new URL('.github/workflows/teufy-pages.yml', racine), 'utf8');
  assert.doesNotMatch(wf, /--exclude='[^']*\.ico'/);
});

test('audit 21/12 : la photo d\'en-tête d\'une page artiste porte ses dimensions (audit-seo : 366 images sans largeur ni hauteur)', () => {
  const photo = readdirSync(new URL('site/artistes/', racine)).find((f) => /^[a-z0-9-]+\.jpg$/.test(f) && !/avatar/.test(f));
  assert.ok(photo, 'aucune photo d\'artiste dans site/artistes/');
  const a = { slug: 'essai', nom: 'Essai', type: 'dj', styles: ['Techno'], soirees: [], photo: `site/artistes/${photo}` };
  const html = P.pageArtiste({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: 'artistes/essai/', maj: '', a, soirees: [] });
  const img = html.match(/<div class="artiste-fond"><img\b[^>]*>/)?.[0] || '';
  assert.ok(img, 'image d\'en-tête absente');
  assert.match(img, /\swidth="\d+" height="\d+"/, img.slice(0, 200));
  assert.match(img, /fetchpriority="high"/);
  // Sans photo : pas d'attribut vide ni de « undefined ».
  const sans = P.pageArtiste({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: 'artistes/essai/', maj: '', a: { ...a, photo: '' }, soirees: [] });
  assert.doesNotMatch(sans, /width="undefined"|height="null"/);
  // Le cadre reste fixé par la feuille de style : les dimensions ne changent rien à l'écran.
  assert.match(readFileSync(new URL('site/style.css', racine), 'utf8'), /\.artiste-fond img\{width:100%;height:100%;object-fit:cover/);
});

test('audit 21/12 : descriptions des pages Presse et Contact assez longues dans les 6 langues (audit-seo : 42 à 49 caractères)', () => {
  for (const [lang, v] of Object.entries(PRESSE_CONTACT)) {
    for (const cle of ['presse', 'contact']) {
      const d = v[cle][1], min = lang === 'zh' ? 25 : 50;
      assert.ok(d.length >= min && d.length <= 160, `${lang} ${cle} : ${d.length} caractères (« ${d} »)`);
      assert.match(d, /Teufy/);
      assert.doesNotMatch(d, /\d/, 'aucun chiffre ajouté');
    }
  }
});

test('audit 21/12 : tous les scripts des outils et du robot se lisent (revue-visuelle.cjs en erreur de syntaxe depuis la fusion du 14/12)', async () => {
  const { spawnSync } = await import('node:child_process');
  const fichiers = ['outils', 'src'].flatMap((d) => readdirSync(new URL(`${d}/`, racine)).filter((f) => /\.(c|m)?js$/.test(f)).map((f) => `${d}/${f}`));
  assert.ok(fichiers.includes('outils/revue-visuelle.cjs'));
  const ko = fichiers.filter((f) => spawnSync(process.execPath, ['--check', new URL(f, racine).pathname], { encoding: 'utf8' }).status !== 0);
  assert.deepEqual(ko, [], `erreur de syntaxe : ${ko.join(', ')}`);
});

test('audit 21/12 : jamais « 0 soirée à venir » (en tête ni dans la description) sur une page sans soirée', () => {
  assert.equal(introAgenda('Soirées étudiantes.', '0 soirée à venir.', []), '<span class="intro-phrase">Soirées étudiantes.</span>');
  assert.match(introAgenda('Phrase.', '2 soirées à venir.', [{ id: 'a' }, { id: 'b' }]), /class="intro-nb" data-nb-avenir="2"/);
  for (const lang of ['fr', 'en']) {
    const h = P.pageSelection({ lang, t: TXT[lang], tr: (x) => x, base: '', compte: '@teufy_official', T: {}, chemin: 'soirees-etudiantes/', maj: '', sel: P.SELECTIONS.find((x) => x.slug === 'soirees-etudiantes'), soirees: [] });
    assert.doesNotMatch(h, /\b0 (soirée|upcoming)/, lang);
    assert.doesNotMatch(h, /content="[^"]* \.?"/, 'description sans espace final');
    assert.match(h, /class="vide"/, 'le message « aucune soirée annoncée » reste');
  }
});

test('audit 21/12 : description d\'une actu jamais trop courte quand le chapô traduit est bref (audit-seo : 22 caractères en chinois)', async () => {
  const { descriptionActu } = await import('../src/site.mjs');
  const a = { chapo: 'Une soirée scintillante dès 21 h.', paragraphes: ['Le pub organise une Glitter Party jeudi.', 'Entrée gratuite.'], titre: 'Glitter Party' };
  const zh = { 'Une soirée scintillante dès 21 h.': 'DJ Kenzo的闪耀之夜将于21:00开始', 'Le pub organise une Glitter Party jeudi.': '酒吧周四举办闪耀派对，现场气氛热烈，欢迎大家一起来跳舞。' };
  const d = descriptionActu(a, (x) => zh[x] || x);
  assert.ok(d.length >= 25, `${d.length} caractères`);
  assert.ok(d.startsWith('DJ Kenzo'), 'le chapô reste en tête');
  assert.doesNotMatch(d, /Glitter Party$/, 'jamais le titre ajouté');
  // Chapô déjà assez long (110 caractères et plus, Bing 24/12/2026) : inchangé.
  const long = 'Une soirée scintillante animée par DJ Kenzo vous attend dès 21 h au pub du port, avec entrée libre toute la nuit.';
  assert.equal(descriptionActu({ chapo: long, paragraphes: ['Autre phrase.'] }), long);
  // Chapô court : la phrase suivante est ajoutée si elle tient sous 160 caractères.
  assert.equal(descriptionActu({ chapo: 'Une soirée scintillante dès 21 h.', paragraphes: ['Le pub organise une Glitter Party jeudi.', 'Entrée gratuite.'] }), 'Une soirée scintillante dès 21 h. Le pub organise une Glitter Party jeudi. Entrée gratuite.');
  assert.ok(descriptionActu({ chapo: 'x', paragraphes: ['y'.repeat(300)] }).length <= 160);
});
