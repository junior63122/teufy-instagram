// 09/12/2026 : le contrôle qualité du site échouait (« image floue 480px affichée à 239 % ») : une image en paysage était recadrée
// dans le cadre 4:5 des cartes. Elle est maintenant montrée entière (contain) : la règle CSS et la taille demandée doivent rester
// cohérentes (pas de recadrage agrandi avec une petite image, pas d'image deux fois trop lourde).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { taillesCarte } from '../src/site.mjs';

test('image en paysage dans une carte : montrée entière, jamais recadrée', () => {
  const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
  const r = css.match(/\.carte:not\(\.solo-large\)>\.affiche\.paysage\.paysage img\.principale\{[^}]*\}/g) || [];
  assert.ok(r.length, 'règle des cartes en paysage introuvable');
  assert.ok(r.every((x) => /object-fit:contain/.test(x)), r.join('\n'));
});
test('taille demandée : celle de la carte, en paysage comme en hauteur', () => {
  const base = '(min-width:980px) 360px, (min-width:640px) 46vw, 92vw';
  assert.equal(taillesCarte({ affiche: 'a.jpg', dims: [1080, 1350] }), base);
  assert.equal(taillesCarte({ affiche: 'a.jpg', dims: [1080, 608] }), base);
});

// 09/12/2026 : le robot écrasait la page officielle d'une soirée (« lien_verifie », RFM Party 80 : page de l'office de tourisme)
// par le lien de billetterie à chaque vérification des liens morts.
test('vérification des liens morts : la page officielle déjà relevée est gardée', async () => {
  const { retirerLiensMorts } = await import('../src/recherche.mjs');
  const e = { url: 'https://www.ticketmaster.fr/fr/manifestation/x/idmanif/1', lien_verifie: 'https://provence-alpes-cotedazur.com/que-faire/x/' };
  const f = { url: 'https://billets.example/y' };
  await retirerLiensMorts([e, f], { log: () => {}, fetchFn: async () => ({ status: 200 }) });
  assert.equal(e.lien_verifie, 'https://provence-alpes-cotedazur.com/que-faire/x/');
  assert.equal(e.url_verifiee, e.url);
  assert.equal(f.lien_verifie, f.url);
});

// 09/12/2026 (directeur : « Enlève ») : l'affiche Twiga du Nouvel An (coupes de champagne) n'est jamais montrée.
test('affiche Twiga au champagne refusée', () => {
  const r = JSON.parse(readFileSync(new URL('../contenus/affiches-refusees.json', import.meta.url), 'utf8'));
  assert.ok(r['363a39f57a10']);
});

// 09/12/2026 (directeur : « on ne peut même pas chercher un événement, un bar ou une boîte en tapant dans la loupe ») : sur
// téléphone, la loupe de l'en-tête ouvrait la feuille des filtres, qui n'a pas de champ de recherche sur l'accueil.
test('loupe de l\'en-tête : mène toujours à un champ de recherche', () => {
  const js = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  const f = js.slice(js.indexOf('const ouvrirRecherche'), js.indexOf("document.querySelectorAll('[data-chercher]')"));
  assert.match(f, /feuille\?\.querySelector\('input\[type="search"\]'\)/);
  assert.match(f, /champ\.focus\(/, 'sans champ dans la feuille, la loupe doit donner le focus au champ de la page');
});

test('une actu sans chapô a quand même une meta description (contrôle qualité du 09/12)', async () => {
  const { descriptionActu } = await import('../src/site.mjs');
  assert.equal(descriptionActu({ chapo: '', paragraphes: ['Les chars fleuris défilent à Mandelieu.'], titre: 'Mimosa' }), 'Les chars fleuris défilent à Mandelieu.');
  assert.equal(descriptionActu({ chapo: '  ', paragraphes: [], titre: 'Mimosa 2027' }), 'Mimosa 2027');
  assert.ok(descriptionActu({ chapo: 'x'.repeat(300) }).length <= 160);
});

test('panel 23 : nom de profil Instagram affiché sans emoji, symbole ni lettres espacées', async () => {
  const { nomProfilAffichable, nomLisible } = await import('../src/site.mjs');
  assert.equal(nomProfilAffichable('HONEY 🍯'), 'HONEY');
  assert.equal(nomProfilAffichable('WADO 🌀'), 'WADO');
  assert.equal(nomProfilAffichable('Gare Croisette 🪩 Pop up - Bar - Restau -'), 'Gare Croisette Pop up');
  assert.equal(nomProfilAffichable('L A T I N A D D I C T 亗'), '');
  assert.equal(nomProfilAffichable('Le Dix-Huit'), 'Le Dix-Huit');
  assert.equal(nomLisible({ organisateur: '', instagram: 'honey' }, () => ({ nom: 'HONEY 🍯' })).organisateur, 'HONEY');
  assert.doesNotMatch(nomLisible({ organisateur: '', instagram: 'x' }, () => ({ nom: 'Club 🎉🎉' })).organisateur, /\p{Extended_Pictographic}/u);
});

test('09/12 : /clubs-bars/ sans ancre ne plante pas le script (la recherche en dépend)', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /const el = id && document\.getElementById\(id\)/);
  assert.match(app, /const el = id \? document\.getElementById\(id\) : null, d = el\?\.closest\('details\.villes-suite'\)/);
});

test('panel 23 : une affiche refusée reste refusée sous un autre nom de fichier (Magnolia au champagne)', async () => {
  const { afficheRefusee } = await import('../src/site.mjs');
  const { mkdtempSync, copyFileSync } = await import('node:fs');
  const os = await import('node:os'); const path = await import('node:path');
  const d = mkdtempSync(path.join(os.tmpdir(), 'aff-'));
  const autreNom = path.join(d, 'nouveaunom123.jpg');
  copyFileSync(new URL('../site/affiches/2abcfb2d5d8c.jpg', import.meta.url), autreNom);
  assert.equal(afficheRefusee(autreNom), true);
  assert.equal(afficheRefusee('site/affiches/2abcfb2d5d8c.jpg'), true);
  assert.equal(afficheRefusee('site/affiches/ad2beb17286f.jpg'), true); // visuel Gare Croisette rogné à la source (09/12/2026)
  assert.equal(afficheRefusee(''), false);
});

test('panel 24 : une image refusée ne sert jamais une actu (Magnolia au champagne sur son actu)', async () => {
  const { afficheRefusee } = await import('../src/site.mjs');
  assert.equal(afficheRefusee('site/img/actus/2abcfb2d5d8c-src.jpg'), true);
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  const corps = src.slice(src.indexOf('async function imagesActus('), src.indexOf('function imageActu('));
  assert.match(corps, /if \(a\.image_site && \(afficheRefusee\(a\.image_site\) \|\| photoLieuRefusee\(a\.image_site\)\)\) \{ a\.image_site = '';/);
  assert.ok(corps.indexOf('afficheRefusee(a.image_site)') < corps.indexOf('// 5. Toujours une image'), 'le refus passe avant l\'illustration de secours');
});

test("traductions arabes : « Côte d'Azur » toujours écrit en arabe, à l'entrée et à la lecture du cache (traduction du robot du 09/12)", async () => {
  const { nettoyerTradAr, nettoyerCacheTrad } = await import('../src/site.mjs');
  assert.equal(nettoyerTradAr("ليشمل عدة مدن على طول ساحل Côte d'Azur."), 'ليشمل عدة مدن على طول الكوت دازور.');
  assert.equal(nettoyerTradAr('في Cote d’Azur'), 'في الكوت دازور');
  const c = nettoyerCacheTrad({ 'ar|x': "sur la Côte d'Azur", 'en|y': "on the Côte d'Azur" });
  assert.equal(c['ar|x'], 'sur الكوت دازور'); assert.equal(c['en|y'], "on the Côte d'Azur"); // les autres langues ne changent pas
});
