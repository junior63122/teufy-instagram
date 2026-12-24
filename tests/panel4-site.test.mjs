// 08/12/2026 : panel critique simulé, tour 4 (lot « site4 ») : pastilles vides (line-up, heure), affiche en double dans le
// collage, « Pour rentrer » remonté, accès fauteuil dit honnêtement, signalement par e-mail, compte à rebours discret,
// deux-points des langues étrangères, bandeau de langue dans la page, offre Premium honnête, envoi de soirée complet,
// recherche (after, bar ouvert, rap nice, monaco samedi), types de lieux traduits, un seul style de bouton sur les cartes.
// Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pourTests as P, ligneAcces, affichesTete, prochainesHero, empreinteAffiche, deuxPointsEtrangers, accrocheFormule, ACCROCHE_PREMIUM, TYPES_LIEU_TRAD } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
const TR = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { reponseRaccourci, raccourcisRecherche, raccourciSeul, texteRebours, lignesExtra };`)();

const tr = (x) => x;
const S = { id: 'essai', nom: 'Hard Techno Night', debut: '2026-12-12T23:00:00+01:00', fin: '', jour: '2026-12-12', lieu: 'Le Club Test', ville: 'Nice', adresse: '', prix: 15, offres: [], styles: ['techno'], tags: [], genres: 'Techno', url: 'https://shotgun.live/fr/events/hard-techno-night', filtreVille: 'nice', zone: 'cote', artistes: [], instagram: '' };
const fiche = (s = S, lang = 'fr', T = { directeur: 'X', nbPartenaires: '200' }) => P.pageSoiree({ lang, t: TXT[lang], tr, base: '../../', compte: '@teufy_official', T, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
const main = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));

// --- 1. Line-up : jamais de lien sans slug ---------------------------------------------------------------------------------
test('panel4 : line-up sans slug (Rim\'K, Bazr Festival) : nom en texte, jamais /artistes/undefined/, jamais de pastille vide', () => {
  const s = { ...S, artistes: ["Rim'K", { nom: 'Bazr Festival' }, { nom: 'Cerrone', slug: 'cerrone' }, { nom: '' }, { slug: 'x' }] };
  const l = P.lineUp(s, { tr, base: '../../', lang: 'fr' });
  assert.doesNotMatch(l, /undefined|null/);
  assert.match(l, /<span class="puce">Rim&#39;K<\/span>|<span class="puce">Rim'K<\/span>/);
  assert.match(l, /<span class="puce">Bazr Festival<\/span>/);
  assert.match(l, /<a class="puce" href="\.\.\/\.\.\/artistes\/cerrone\/">Cerrone<\/a>/);
  assert.equal((l.match(/class="puce"/g) || []).length, 3, 'aucune pastille vide');
  assert.equal(P.lineUp({ ...S, artistes: [{ nom: '' }] }, { tr, base: '', lang: 'fr' }), '');
  for (const lang of LANGUES) assert.doesNotMatch(main(fiche(s, lang)), /artistes\/undefined|class="puce"><\/a>/, lang);
  assert.match(css, /\.line-up a\[href\$="\/undefined\/"\]\{display:none\}/, 'anciennes pages en ligne en attendant la reconstruction');
});

// --- 2. Heure inconnue : pas de pastille vide ------------------------------------------------------------------------------
test('panel4 : carte « Nouvel An 2027 » sans heure : aucune pastille d\'heure vide', () => {
  const s = { ...S, id: 'nouvel-an-2027', nom: 'Nouvel An 2027', debut: '2026-12-31T18:00:00+01:00', jour: '2026-12-31', heureInconnue: true };
  const c = P.carte(s, { t: TXT.fr, base: '', lang: 'fr' });
  const meta = c.match(/<p class="meta">(.*?)<\/p>/s)[1];
  assert.doesNotMatch(meta, /<span[^>]*><\/span><span>/, 'premier <span> vide');
  assert.doesNotMatch(meta.replace(/<span class="distance"><\/span>/, ''), /<span[^>]*><\/span>/);
  assert.match(P.carte(S, { t: TXT.fr, base: '', lang: 'fr' }), /<p class="meta"><span>23h00<\/span>/);
  assert.match(css, /\.meta span:empty\{display:none\}|\.meta span:empty[,{]/);
});

// --- 3. Collage : une affiche une seule fois -------------------------------------------------------------------------------
test('panel4 : même affiche sous deux noms de fichier, ou lieu « L\'Antre » / « L’Antre » : une seule fois en tête', () => {
  // Les deux affiches de L'Antre du site : même image JPEG, deux noms (vérifié sur le dépôt quand elles existent).
  const a = 'site/affiches/3d65fa233df5.jpg', b = 'site/affiches/985fa1d8f565.jpg';
  const e1 = empreinteAffiche(a), e2 = empreinteAffiche(b);
  if (e1 !== a && e2 !== b) assert.equal(e1, e2);
  const now = new Date('2026-12-08T12:00:00Z');
  const sx = [
    { id: '1', nom: 'Hard techno', affiche: 'x/antre-1.jpg', lieu: "L'Antre", debut: '2026-12-10T22:00:00Z', buzz: 0.9 },
    { id: '2', nom: 'Psytrance', affiche: 'x/antre-2.jpg', lieu: 'L’Antre', debut: '2026-12-11T22:00:00Z', buzz: 0.8 },
    { id: '3', nom: 'Autre', affiche: 'x/autre.jpg', lieu: 'Le 109', debut: '2026-12-12T22:00:00Z', buzz: 0.1 },
  ];
  assert.deepEqual(affichesTete(sx, now), ['x/antre-1.jpg', 'x/autre.jpg']);
  assert.deepEqual(prochainesHero(sx, now).map((x) => x.id), ['1', '3']);
  if (e1 !== a && e2 !== b) {
    const memeImage = [{ ...sx[0], affiche: a }, { ...sx[2], affiche: b, lieu: 'Ailleurs' }];
    assert.equal(affichesTete(memeImage, now).length, 1, 'même contenu = même affiche');
  }
});

// --- 4 et 5. Fiche : Pour rentrer remonté, accès fauteuil, signalement par e-mail ---------------------------------------
test('panel4 : « Pour rentrer » avant le code promo et le comparateur, avec la vraie station de taxis', () => {
  const s = { ...S, proches: { taxi: { nom: 'Taxis Riquier', m: 120 } }, offres: [{ url: 'https://shotgun.live/a', prix: 15 }, { url: 'https://www.fnacspectacles.com/b', prix: 18 }] };
  const m = main(fiche(s));
  const i = m.indexOf('rentrer-haut'), j = m.indexOf('class="offres"');
  assert.ok(i > 0 && j > 0 && i < j, 'avant le comparateur');
  assert.ok(i < m.indexOf('class="fiche-actions"') || i < j);
  assert.match(m, /rentrer-haut" id="rentrer">Pour rentrer.: la station de taxis la plus proche est Taxis Riquier/);
  // Sans station connue : le conseil général, rien d'inventé.
  assert.match(main(fiche(S)), new RegExp(`rentrer-haut" id="rentrer">${TXT.fr.rentrer.replace(/'/g, '&#39;').slice(0, 10)}`));
  assert.match(css, /@media\(min-width:860px\)\{\.fiche-infos \.rentrer-haut\{display:none\}\.y-aller \.rentrer-bas\{display:block\}\}/);
});

test('panel4 : « Accès fauteuil : non précisé par le lieu » sur chaque fiche, 6 langues', () => {
  for (const l of LANGUES) {
    assert.ok(TXT[l].accesFauteuil && TXT[l].accesNC, l);
    // Adapté au panel tour 26 : la ligne « Accès fauteuil » ne s'affiche que si l'accès est relevé ; même vérification avec un accès connu, et ligne absente sinon.
    assert.doesNotMatch(main(fiche(S, l)), /acces-court/, l);
    const m = ligneAcces(S, { t: TXT[l], lang: l });
    assert.match(m, new RegExp(`<span class="acces-etat" id="acces-etat">${TXT[l].accesFauteuil}[\\s\\u00a0]?[:：][\\s\\u00a0]?${TXT[l].accesNC}</span>`), l); // panel tour 14 : état visible et lu
  }
  assert.equal(TXT.fr.accesNC, 'pas encore relevé par Teufy'); // revu au tour 6 : plus de « appelle le lieu » sans numéro
});

test('panel4 : « Signale-la » propose aussi l\'e-mail de contact officiel (fiche et page Accessibilité)', () => {
  const m = main(fiche(S));
  assert.match(m, /href="https:\/\/ig\.me\/m\/teufy_official"/);
  assert.match(m, /href="mailto:teufy\.app@gmail\.com\?subject=/, 'adresse de la source de vérité (contacts.general)');
  assert.match(main(fiche(S, 'fr', { email: 'contact@exemple.fr' })), /mailto:contact@exemple\.fr/, 'config du site d\'abord');
  for (const l of LANGUES) {
    const a = P.pageAccessibilite({ lang: l, t: TXT[l], tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'accessibilite/', maj: '' });
    assert.match(a, /href="https:\/\/ig\.me\/m\/teufy_official"/, l);
    assert.match(a, /href="mailto:teufy\.app@gmail\.com\?subject=/, l);
  }
});

// --- 6. Compte à rebours discret -------------------------------------------------------------------------------------------
test('panel4 : compte à rebours de la fiche en jours et heures, sans secondes ni animation à la seconde', () => {
  assert.equal(F.texteRebours(3 * 864e5 + 4 * 3600e3 + 59 * 60e3 + 59e3), '3 j 04 h');
  assert.equal(F.texteRebours(4 * 3600e3 + 12 * 60e3 + 30e3), '04 h 12 min');
  assert.doesNotMatch(app, /setInterval\(majRebours, 1000\)/);
  assert.match(app, /setInterval\(majRebours, 30000\)/);
  const r = css.match(/\.rebours-grand\{([^}]*)\}/)[1];
  assert.match(r, /font-size:0\.9375rem/);
  assert.doesNotMatch(css, /\.rebours-grand\{font-size:1\.875rem/);
});

// --- 7. Deux-points --------------------------------------------------------------------------------------------------------
test('panel4 : pas d\'espace avant « : » hors du français (textes et attributs), scripts intacts', () => {
  const html = '<p><b>Terms :</b> x</p><a aria-label="Getting there : Le Club">a</a><p>Save : 5 €</p><script>var a = b ? c : d;</script>';
  const en = deuxPointsEtrangers(html, 'en');
  assert.match(en, /Terms:<\/b>/); assert.match(en, /Getting there: Le Club/); assert.match(en, /Save: 5/);
  assert.match(en, /b \? c : d/);
  assert.equal(deuxPointsEtrangers(html, 'fr'), html);
  const p = main(fiche({ ...S, proches: { taxi: { nom: 'Taxi', m: 100 } } }, 'en'));
  assert.doesNotMatch(p.replace(/<script[\s\S]*?<\/script>/g, ''), /[^\s>] :[\s<]/);
});

// --- 8. Bandeau de langue : dans la page ----------------------------------------------------------------------------------
test('panel4 : le bandeau de langue est posé dans la page (avant le contenu), plus fixé par-dessus les filtres', () => {
  const r = css.match(/\.propose-langue\.dans-page\{([^}]*)\}/)[1];
  assert.match(r, /position:relative/); assert.match(r, /bottom:auto/);
  assert.match(app, /b\.classList\.add\('dans-page'\); main\.before\(b\)/);
});

// --- 9. Premium honnête ----------------------------------------------------------------------------------------------------
test('panel4 : l\'offre Premium ne promet plus de remplir la salle (fr et traductions)', () => {
  assert.equal(accrocheFormule({ accroche: 'Pour remplir ta salle, pas juste être vu.' }), ACCROCHE_PREMIUM);
  assert.equal(accrocheFormule({ accroche: 'Un post pour une soirée.' }), 'Un post pour une soirée.');
  assert.equal(accrocheFormule({}), '');
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) {
    const v = TR[`${l}|${h(ACCROCHE_PREMIUM)}`];
    assert.ok(v, l); assert.doesNotMatch(v, /爆满|pack|riempire|petar|تملأ/i, l);
  }
  const tarifs = P.blocTarifs ? P.blocTarifs.toString() : '';
  assert.ok(!tarifs || !/remplir ta salle/.test(tarifs));
  assert.match(site, /esc\(tr\(accrocheFormule\(f\)\)\)/);
});

// --- 10. Envoi de soirée : date, billetterie, affiche ------------------------------------------------------------------------
test('panel4 : le brouillon d\'envoi de soirée demande la date, le lien de billetterie et l\'affiche (sans serveur)', () => {
  assert.match(site, /name="date" type="date"/);
  assert.match(site, /name="billetterie" type="url"/);
  assert.match(site, /name="affiche" type="url"/);
  assert.match(app, /\.\.\.lignesExtra\(f[,)]/); // panel tour 24 : + motif déjà en tête du message
  // Le message préparé reprend chaque champ rempli, avec son libellé.
  const champ = (lib, v) => ({ querySelector: (q) => (q === 'span' ? { textContent: lib } : { value: v }) });
  const f = { querySelectorAll: () => [champ('Date de la soirée', '2026-12-20'), champ('Lien de billetterie', 'https://shotgun.live/x'), champ("Lien de l'affiche (Instagram, Drive…)", '')] };
  assert.deepEqual(F.lignesExtra(f), ['Date de la soirée : 2026-12-20', 'Lien de billetterie : https://shotgun.live/x']);
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) for (const x of ['Date de la soirée', 'Lien de billetterie', "Lien de l'affiche (Instagram, Drive…)"]) assert.ok(TR[`${l}|${h(x)}`], `${l} ${x}`);
});

// --- 11. Recherche ---------------------------------------------------------------------------------------------------------
test('panel4 : « after » et « bar ouvert » : la rubrique qui répond, en tête des résultats', () => {
  assert.equal(F.reponseRaccourci('after', 'fr').u, 'after/');
  assert.equal(F.reponseRaccourci('bar ouvert', 'fr').u, 'ce-soir/#lieux-ouverts');
  assert.equal(F.reponseRaccourci('bars ouverts', 'en').n, 'Clubs and bars open tonight');
  assert.equal(F.reponseRaccourci('bar', 'fr').u, 'clubs-bars/', '« bar » seul : toujours l\'annuaire');
  assert.equal(F.reponseRaccourci('monaco samedi', 'fr'), null);
  assert.equal(F.reponseRaccourci('rap nice', 'fr'), null);
  assert.match(app, /id = 'rac-res'/);
});

test('panel4 : « monaco samedi » : plus de bloc « Ouverts ce soir » avant la réponse ; « rap nice » : style principal d\'abord', () => {
  assert.match(app, /if \(etat\.qBrut\) document\.querySelectorAll\('\.pcs-accueil'\)\.forEach\(\(p\) => \{ p\.hidden = true; \}\)/);
  assert.match(app, /const seuleVille = etat\.ville\.size && !etat\.q && !etat\.qBrut/);
  // Panel tour 24 : le style principal (ou le genre affiché) passe en tête par le tri (rangStyle), sans perdre les autres soirées du style ;
  // les mots-clés cachés (Roller Disco, « rap » seulement dans ses tags) ne comptent toujours pas : seul le texte de la carte compte.
  assert.match(app, /&& styleOkRech\(etat\.style, \(c\.dataset\.styles \|\| ''\)\.split\(' '\), c\.dataset\.sv \?\? texteVisible\(c\)\)/); // AG-03 (terrain 24/12) : hors du français, les styles écrits sur la carte française (data-sv)
  assert.match(app, /st: rangStyle\(etat\.style,/);
});

// --- 12. Types de lieux traduits ---------------------------------------------------------------------------------------------
test('panel4 : « Bar à cocktails » et les types de lieux traduits à la main dans les 5 langues', () => {
  for (const [fr, m] of Object.entries(TYPES_LIEU_TRAD)) for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.ok(m[l] && m[l] !== 'Bar à cocktails', `${fr} ${l}`);
  assert.equal(TYPES_LIEU_TRAD['Bar à cocktails'].en, 'Cocktail bar');
  assert.match(TYPES_LIEU_TRAD['Salle de concert'].zh, /[㐀-鿿]/);
});

// --- 13. Un seul style de bouton sur les cartes --------------------------------------------------------------------------
test('panel4 : cartes : « Voir la soirée » n\'est plus un second bouton noir à côté du bouton corail', () => {
  // Panel tour 12 : une seule action par carte ; « Voir la soirée » n'est plus affiché du tout dans les listes.
  assert.match(css, /\.carte \.actions \.lien\{display:none\}/);
  assert.doesNotMatch(css, /\.liste \.carte \.actions \.bouton-infos~\.lien\{[^}]*background:var\(--nuit\)/);
});
