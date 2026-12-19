// Contrôle terrain du 16/12/2026 : chaque défaut corrigé a ici le test qui l'aurait détecté.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { titreDuBillet, horsSoiree, URGENCE, sansUrgence, separerArtistes } from '../src/filtre-agenda.mjs';
import { texteRechercheSoiree } from '../src/site.mjs';

test('titre inventé remplacé par le nom de la billetterie Ticketmaster (« Le Môme & Adamé »)', () => {
  const url = 'https://www.ticketmaster.fr/fr/manifestation/le-mome-et-adame-billet/idmanif/676342';
  const e = titreDuBillet({ name: 'Le Dix‑Huit – Rap & Pop‑Rock Night', url, artistes: ['Adamé'] });
  assert.equal(e.name, 'Le Mome & Adamé');
  assert.equal(e._titre_source, 'Le Dix‑Huit – Rap & Pop‑Rock Night');
  assert.equal(titreDuBillet({ name: 'Rap & Pop-Rock Night', url, description: 'Le Môme ouvre la soirée, puis Adamé prend le relais.' }).name, 'Le Môme & Adamé');
  // titre déjà juste, ou sans billetterie Ticketmaster : inchangé
  assert.equal(titreDuBillet({ name: 'Le Mome & Adamé', url }).name, 'Le Mome & Adamé');
  assert.equal(titreDuBillet({ name: 'Rap Night', url: 'https://shotgun.live/events/x' }).name, 'Rap Night');
});

test('balade en rollers et hommage symphonique ne sont pas des soirées ; la Roller Disco en reste une', () => {
  assert.equal(horsSoiree({ name: 'The Riviera Skate Balade - Gratuit' }), true);
  assert.equal(horsSoiree({ name: 'Il Était Une Fois… Ennio Morricone & Nino Rota' }), true);
  assert.equal(horsSoiree({ name: 'Roller Disco - Gratuit @ Frigo 16' }), false);
});

test('fausse rareté « les places partent comme des petits pains » retirée', () => {
  const t = "Roller disco au Frigo 16. N'oublie pas de réserver rapidement, les places partent comme des petits pains !";
  assert.ok(URGENCE.test(t));
  assert.equal(sansUrgence(t).includes('petits pains'), false);
  assert.match(sansUrgence(t), /Roller disco au Frigo 16/);
});

test('bio Instagram coupée dans le line-up (« Spaece | DJ & Coach | … »)', () => {
  assert.deepEqual(separerArtistes(['Spaece | DJ & Coach | Nice Cannes Antibes', 'Reckless']), ['Spaece', 'Reckless']);
});

test('le line-up est cherché par la recherche de l agenda (« reckless »)', () => {
  const s = { nom: 'Révoltek', lieu: "L'Antre", ville: 'Nice', artistes: ['Reckless', 'Skeno'], tags: [], styles: [], debut: '2026-12-26T23:00' };
  assert.match(texteRechercheSoiree(s), /reckless/);
  assert.match(texteRechercheSoiree(s), /skeno/);
});

test('bouton de la feuille de filtres accordé (« Voir 1 soirée »)', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /accordSoirees\(visibles, T\.voirN1, T\.voirN/);
  const lang = readFileSync(new URL('../src/site-langues.mjs', import.meta.url), 'utf8');
  assert.match(lang, /voirN1: 'Voir 1 soirée'/);
});

test('badge des favoris : seules les soirées encore au programme comptent', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /const majNbFav = \(\) => \{ const I = IDS_EN_LIGNE\.ids, n = I \? \[\.\.\.favoris\]\.filter\(\(d\) => I\.has\(d\)\)\.length/);
});

test('Barathym : ouvert jusqu à 4 h le samedi aussi (source privateaser)', () => {
  const d = JSON.parse(readFileSync(new URL('../contenus/lieux-details.json', import.meta.url), 'utf8'));
  assert.match(d['le-barathym-toulon'].horaires, /ven–sam 17h30–4h/);
});

test('fichier agenda : lieu, adresse et ville sans répétition ; « minuit » accordé en italien et en espagnol', async () => {
  const { lieuIcs, minuitAccorde } = await import('../src/site.mjs');
  assert.equal(lieuIcs({ lieu: 'Le Dix-Huit', adresse: '18 bd Carabacel, 06000 Nice Nice', ville: 'Nice' }), 'Le Dix-Huit, 18 bd Carabacel, 06000 Nice');
  assert.equal(minuitAccorde('Aperto ora · fino alle mezzanotte'), 'Aperto ora · fino a mezzanotte');
  assert.equal(minuitAccorde('Abierto ahora · hasta las medianoche'), 'Abierto ahora · hasta la medianoche');
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /const accMin = /);
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /demain = jour\(new Date\(\+now \+ 18 \* 3600e3\)\)/);
});

test('« Électro Party DJ » (nom de la soirée) n a pas de page artiste', () => {
  const d = JSON.parse(readFileSync(new URL('../contenus/artistes-exclus.json', import.meta.url), 'utf8'));
  assert.ok(d.noms.includes('Électro Party DJ'));
});

test('nom de profil Instagram coupé à la barre dans les pages artistes ; fiche renommée renvoyée vers la nouvelle adresse', () => {
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /const avantBarre = \(a\) =>/);
  assert.match(site, /\]\.map\(avantBarre\)\.flatMap\(coupe\)\.map\(typeSur\);/); // 19/12/2026 : listes « A, B & C » coupées, type « dj » vérifié
  assert.match(site, /const nomB = String\(x\?\.nom \|\| ''\)\.split\(/);
  assert.match(site, /const c0 = memeLieu\.length === 1 \? `soiree\/\$\{memeLieu\[0\]\.id\}\/` : cibleRedirection/);
});

test('menu plein écran : revenir d une page suivie depuis le menu ne demande qu un Retour', () => {
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(app, /const revenir = \(\) => \(history\.state\?\.menu \|\| location\.hash == '#menu'\) && \(menu\?\.hidden \? history\.back\(\) : fermerMenu\(\)\); addEventListener\('pageshow', revenir\);/);
  assert.match(app, /\[0\]\?\.type == 'back_forward' \? revenir\(\) : location\.hash == '#menu' && ouvrirMenu\(\);/);
  // le raccourci global PAS ne doit jamais être masqué par une constante locale (erreur « avant initialisation » du 16/12)
  assert.doesNotMatch(app, /\n\s+(?:const|let) PAS\b/);
  // la pagination de l'agenda garde son pas numérique (20 ou 36) : jamais l'objet { passive: true }
  assert.doesNotMatch(app, /limite \+?= PAS\b/);
  assert.equal((app.match(/limite \+?= PAQ;/g) || []).length, 3);
});

test('page 404 : le logo renvoie vers l accueil de la langue', () => {
  const js = readFileSync(new URL('../site/page-404.js', import.meta.url), 'utf8');
  assert.match(js, /logo\.href = new URL\(`\$\{l\}\/`, logo\.href\)\.href/);
});

test('fiche soirée : le fil d Ariane des données structurées a l étape Agenda comme la page', () => {
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /s\.zone === 'france' \? \[t\.franceNav, 'france\/'\] : \[t\.agenda, '#agenda'\], \[nomPropre, chemin\]/);
});
