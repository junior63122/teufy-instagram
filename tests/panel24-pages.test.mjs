// Panel tour 24 (09/12/2026), lot « pages-données » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, motsCitesSoiree, titreCiteSoiree, refusAffiche, jugerAffiche, dateDeLaSoiree, nomDuPseudo, nomLisible, nomProfilAffichable, typeManuelRetenu,
  lienContactSoiree, lienOrganisateur, champMotif, MOTIFS_CONTACT, CLES_MOTIFS,
} from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { planGrille, dateClaire, lignesExtra, objetForm, heureLangue };`)();
const t = TXT.fr, tr = (x) => x;

test('panel24 1 : une affiche refusée (titre et artistes d\'une autre soirée) n\'est jamais reprise par la seule date', () => {
  const shafro = { name: 'Honey Club X Shafro - France Tour', start: '2026-12-11T22:59:00.000Z', venue: 'Honey Club', city: 'Juan-les-Pins', artistes: [],
    accroche: "L'étape officielle du Shafro France Tour pose ses valises à Juan-les-Pins.", description: '' };
  const lu = { titre: 'HONEY SATURDAY', dates: ['2026-12-12'], artistes: ['DJ SHAYLAN', 'DJ GIANNI'], lieu: 'HONEY Club' };
  assert.equal(jugerAffiche(shafro, lu), false, 'affiche de la soirée du samedi');
  assert.equal(dateDeLaSoiree(shafro, lu), true, 'sa date est la veille ou le lendemain : la règle de date la reprenait');
  assert.equal(refusAffiche(shafro, lu), true, 'refus : aucun mot du titre ni artiste de la soirée sur l\'affiche');
  // La règle de date ne peut plus annuler ce refus (verifier, src/site.mjs).
  assert.match(site, /const juger = \(lu\) => jugerAffiche\(e, lu\) \|\| \(sansLecture\(\) && \(\(!refusAffiche\(e, lu\) && dateDeLaSoiree\(e, lu\)\)/);
  // La règle du panel tour 16 (image de la publication même d'où la soirée a été lue, sans date) reste à part : « PP1 Red Mill Night ».
  assert.match(site, /\|\| \(imageDeSaPublication\(e\) && !\(lu\?\.dates \|\| \[\]\)\.length\)\)\);/);
  // Une affiche qui nomme la soirée ou ses artistes n'est pas un refus ; une lecture sans titre ni artiste non plus.
  const brod = { name: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', start: '2026-12-11T19:00:00.000Z', venue: 'Frigo 16', city: 'Nice' };
  assert.equal(refusAffiche(brod, { titre: "C'ETAIT PREVU - LARIATE CLUB ALL STAR DIS", dates: ['2026-12-11'], artistes: ['BRODINSKI'] }), false);
  assert.equal(refusAffiche(brod, { titre: '', dates: ['2026-12-11'], artistes: [] }), false);
  // Publication Instagram du lieu qui annonce le lendemain : elle doit citer la soirée, jamais seulement le nom du lieu.
  assert.deepEqual(motsCitesSoiree({ nom: 'Honey Club X Shafro - France Tour', lieu: 'Honey Club', ville: 'Juan-les-Pins' }).includes('honey'), false);
  assert.ok(motsCitesSoiree({ nom: 'Honey Club X Shafro - France Tour', lieu: 'Honey Club', ville: 'Juan-les-Pins' }).includes('shafro'));
  assert.match(site, /const mots = horsCompte\(motsCitesSoiree\(s\), compte\);/);
  // Titre coupé à « X » = nom du lieu seul : ne prouve rien ; un vrai titre reste une preuve.
  assert.equal(titreCiteSoiree({ nom: 'Honey Club X Shafro - France Tour', lieu: 'Honey Club', ville: 'Juan-les-Pins' }), '');
  assert.equal(titreCiteSoiree({ nom: 'PP1 Red Mill Night', lieu: 'High Club', ville: 'Nice' }), 'pp1 red mill night');
  assert.match(site, /titre = titreHorsCompte\(titreCiteSoiree\(s\), compte\);/);
});

test('panel24 2 : organisateur crédité par un compte vérifié au nom illisible : le nom écrit dans la soirée (« Latin Addict »), jamais inventé', () => {
  assert.equal(nomProfilAffichable('L A T I N  A D D I C T  亗'), '', 'lettres espacées : illisibles');
  assert.equal(nomDuPseudo('latinaddict', 'Le temple du perreo réinvestit le Frigo 16 avec Latin Addict.'), 'Latin Addict');
  assert.equal(nomDuPseudo('latinaddict', 'Soirée reggaeton au Frigo 16.'), '', 'rien d\'écrit : rien d\'inventé');
  assert.equal(nomDuPseudo('frigo.16', 'Frigo 16'), 'Frigo 16');
  assert.equal(nomDuPseudo('abc', 'Abc'), '', 'pseudo trop court');
  const verifie = (c) => (c === 'latinaddict' ? { compte: c, nom: 'L A T I N  A D D I C T  亗' } : null);
  assert.deepEqual(nomLisible({ organisateur: '', instagram: 'latinaddict' }, verifie, 'Zona De Perreo avec Latin Addict'), { organisateur: 'Latin Addict', instagram: 'latinaddict' });
  // Adapté au panel tour 26 : « Latin Addict » est le nom tenu par Teufy pour ce compte suivi (contenus/partenaires-comptes.json) : repris
  // même sans texte (rien d'inventé) ; un compte au nom illisible et absent de cette liste reste sans nom.
  assert.deepEqual(nomLisible({ organisateur: '', instagram: 'latinaddict' }, verifie, ''), { organisateur: 'Latin Addict', instagram: 'latinaddict' }, 'nom des comptes suivis');
  const verifie2 = (c) => (c === 'collectif_zz' ? { compte: c, nom: 'C O L L E C T I F' } : null);
  assert.deepEqual(nomLisible({ organisateur: '', instagram: 'collectif_zz' }, verifie2, ''), { organisateur: '', instagram: 'collectif_zz' }, 'sans texte ni nom suivi : pas de nom');
  assert.deepEqual(nomLisible({ organisateur: '', instagram: 'inconnu_06' }, verifie, 'Inconnu 06'), { organisateur: '', instagram: 'inconnu_06' }, 'compte non vérifié : pas de nom');
  // Le repli d'avant reste en place quand rien n'est crédité (lieu en tête du titre).
  assert.match(site, /const l = lieuEnTeteDuTitre\(e, \{ agregateur: origineAgregateur\(e\) \}\) \|\| lieuSourceOfficielle\(e\); return l \? \{ organisateur: casseLisible\(l\), instagram: '' \} : c; \};/);
});

test('panel24 3 : une source « fiabilité faible » ne remplace jamais le type donné par OpenStreetMap', () => {
  const honey = { nom: 'Honey Club', type: 'club', typeOsm: 'nightclub' };
  assert.equal(typeManuelRetenu(honey, { nom: 'Honey Club', type: 'salle', _fiabilite: 'faible' }), false);
  assert.equal(typeManuelRetenu(honey, { nom: 'Honey Club', type: 'salle' }), true, 'correction de l\'équipe : dernier mot');
  assert.equal(typeManuelRetenu({ nom: 'X', type: 'bar' }, { type: 'salle', _fiabilite: 'faible' }), true, 'sans type de la carte, la source faible complète');
  assert.match(site, /if \(l && !typeManuelRetenu\(l, m\)\) delete propre\.type;/);
  assert.match(site, /l\.typeOsm = o\.osm \|\| '';/);
  // Données stables : l'entrée Songkick du Honey Club est bien marquée faible, et la carte le classe boîte de nuit.
  const man = JSON.parse(lireF('contenus/lieux-manuels.json')).lieux.find((x) => x.nom === 'Honey Club');
  if (man) assert.equal(man._fiabilite, 'faible');
});

test('panel24 4 : « Corrige la fiche » présélectionne « Corriger une fiche » ; message titré par le motif, date en clair', () => {
  for (const [l, v] of Object.entries(MOTIFS_CONTACT)) { assert.equal(v[2].length, CLES_MOTIFS.length, l); assert.ok(v[2][1], l); }
  assert.equal(MOTIFS_CONTACT.fr[2][CLES_MOTIFS.indexOf('fiche')], 'Corriger une fiche');
  assert.equal(MOTIFS_CONTACT.fr[2][CLES_MOTIFS.indexOf('affiche')], "Envoyer ou changer l'affiche");
  assert.match(champMotif('fr'), /<option data-cle="fiche">Corriger une fiche<\/option>/);
  const s = { nom: 'Char Bell', jour: '2026-12-11', ville: 'Beaulieu-sur-Mer', organisateur: '', instagram: '', offres: [] };
  assert.match(lienContactSoiree(s, { base: '../../', motif: 'fiche' }), /(?:\?|&amp;)motif=fiche#contact/);
  assert.doesNotMatch(lienContactSoiree(s, { motif: '<x>' }), /motif=/);
  assert.match(lienOrganisateur({ t, s }), /Organisateur non précisé<\/b>[\s\u00a0]: <a href="[^"]*motif=fiche[^"]*">C&#39;est toi \? Corrige la fiche/);
  // Le formulaire choisit le motif par sa clé (plus par sa position) ; le message commence par le motif.
  assert.match(app, /\[\.\.\.m\.options\]\.find\(\(x\) => x\.dataset\.cle === cle\)/);
  assert.doesNotMatch(app, /options\[4\]/);
  // 30/12/2026 : la salutation suit la langue de la page (data-bonjour), « Bonjour Teufy ! » en français et par défaut.
  assert.match(app, /const bj = f\.dataset\.bonjour \|\| 'Bonjour Teufy !';/);
  assert.match(app, /\[`\$\{bj\} \$\{objetForm\(f\)\}`/);
  const opt = { textContent: 'Corriger une fiche' };
  assert.equal(F.objetForm({ elements: { motif: { value: 'Corriger une fiche', selectedOptions: [opt] } }, dataset: { objet: 'Demande de partenariat' } }), 'Corriger une fiche');
  assert.equal(F.objetForm({ elements: { motif: { value: '' } }, dataset: { objet: 'Demande de partenariat' } }), 'Demande de partenariat');
  assert.equal(F.dateClaire('2026-12-11', 'fr'), 'vendredi 11 décembre 2026');
  assert.equal(F.dateClaire('2026-12-11', 'en'), 'Friday, 11 December 2026');
  const champ = (lib, name, v) => ({ querySelector: (q) => (q === 'span' ? { textContent: lib } : { name, type: name === 'date' ? 'date' : 'text', value: v }) });
  const f = { ownerDocument: { documentElement: { lang: 'fr' } }, querySelectorAll: () => [champ('Ta demande', 'motif', 'Corriger une fiche'), champ('Date de la soirée', 'date', '2026-12-11')] };
  assert.deepEqual(F.lignesExtra(f, 'Corriger une fiche'), ['Date de la soirée : vendredi 11 décembre 2026']);
});

test('panel24 5 : grille de l\'accueil sur ordinateur : aucun trou de plus de 40 px dans un jour (hauteurs relevées au tour 24)', () => {
  const ecart = 24;
  // bas de chaque colonne (agrandissements compris) : l'écart restant est planGrille().trou
  const verifier = (cartes, nom) => { const p = F.planGrille(cartes, 3, ecart); assert.ok(p.trou <= 40, `${nom} : trou ${p.trou} px`);
    for (let i = 0; i < cartes.length; i++) assert.ok(p.grandir[i] <= cartes[i].cap, `${nom} : carte ${i} agrandie au-delà de sa limite`);
    return p; };
  // Jeudi 10 : Pony Pony Run Run, La Spicy (affiches), Gare Croisette, Je-Dis-Techno, Les Copains d'Abord (billets texte).
  const jeudi = verifier([{ h: 727, cap: 169, hLarge: 300 }, { h: 727, cap: 169, hLarge: 300 }, { h: 354, cap: 136, hLarge: 300 }, { h: 416, cap: 136, hLarge: 300 }, { h: 380, cap: 136, hLarge: 300 }], 'jeudi 10');
  assert.equal(new Set(jeudi.col.filter((c, i) => i !== jeudi.large)).size, 3, 'les 3 colonnes servent');
  // Vendredi 11 : Brodinski, Char Bell (paysage), Fac de Médecine, Honey, Blackout, Shaï Hulud (billet texte).
  verifier([{ h: 830, cap: 169 }, { h: 462, cap: 218 }, { h: 727, cap: 169 }, { h: 727, cap: 169 }, { h: 763, cap: 169 }, { h: 380, cap: 136, hLarge: 300 }], 'vendredi 11');
  // Samedi 12 (12 cartes : recherche locale), sans dépasser les limites.
  verifier([601, 866, 798, 933, 803, 524, 727, 443, 380, 380, 380, 380].map((h, i) => ({ h, cap: [290, 196, 169, 220, 196, 217, 169, 136, 136, 136, 136, 136][i] })), 'samedi 12');
  // Jamais une carte crème étirée : seule la zone d'affiche grandit (hauteur posée sur .affiche, pas sur la carte).
  assert.match(app, /a\.style\.setProperty\('min-height', `\$\{a\.offsetHeight \+ plan\.grandir\[i\]\}px`, 'important'\)/);
  assert.doesNotMatch(app.slice(app.indexOf('const tasser = (g) =>'), app.indexOf('const completerRangees = () =>')), /c\.style\.minHeight/);
});

test('panel24 6 : /manger-tard/ : cartes serrées, villes repliées après 3 adresses, villes au-delà des 4 premières derrière un bouton ; heures anglaises en « 4 am »', () => {
  const L = Array.from({ length: 9 }, (_, i) => ({ nom: `Snack ${i}`, type: 'manger-tard', categorie: 'Snack', ville: i < 7 ? 'Nice' : 'Cannes', adresse: '', horaires: 'lun-dim 18h-5h', fermetures: { 1: 300 }, source: 'https://www.openstreetmap.org/node/1' }));
  P.tardifs(L);
  const h = P.pageMangerTard({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'manger-tard/', maj: '' });
  assert.match(h, /<div class="fiches lieux-tard" data-grouper="1" data-par-ville="3" data-villes="4">/);
  assert.equal((h.match(/class="fiche-lieu fiche-tard/g) || []).length, 9, 'aucune adresse retirée du HTML');
  assert.match(app, /function replierVilles\(g, items, vu\)/);
  assert.match(app, /if \(l\.length <= max \+ 1 \|\| ouvertes\.has\(v\)\) continue;/);
  assert.match(app, /villes\.length > nbV \+ 1 \? villes\.slice\(nbV\) : \[\]/);
  assert.match(app, /LG === 'en' \? heureLangue\(hhmm\(m\), 'en'\)/);
  assert.equal(F.heureLangue('04:00', 'en'), '4 am');
  assert.equal(F.heureLangue('05:30', 'en'), '5:30 am');
});

test('panel24 7 : /clubs-bars/ : un lieu sans photo validée ni logo a une carte compacte, sans dégradé ni icône', () => {
  const lieu = { nom: 'Lieu Sans Photo Connue', slug: 'lieu-sans-photo-connue', type: 'club', ville: 'Monaco', instagram: '', site: '', description: '' };
  const h = P.carteLieu(lieu, { t, tr, base: '../', lang: 'fr' });
  assert.match(h, /class="fiche-lieu lieu-sans-visuel"/);
  assert.doesNotMatch(h, /banniere-neutre|lieu-icone/);
  assert.match(h, /<p class="genre">Club à Monaco<\/p>/);
  const avecLogo = P.carteLieu({ ...lieu, photo: 'site/partenaires/x.webp' }, { t, tr, base: '../', lang: 'fr' });
  assert.doesNotMatch(avecLogo, /lieu-sans-visuel/);
  assert.match(avecLogo, /class="fiche-banniere"/);
});

test('panel24 8 : données Google : offers.availability seulement quand la billetterie la donne', () => {
  // 24/12/2026 (Search Console) : logique déplacée dans offresLd ; comportement vérifié dans tests/search-console-2412.test.mjs.
  assert.match(site, /\.\.\.\(DISPO_OFFRE\[dispo\] \? \{ availability: DISPO_OFFRE\[dispo\] \} : \{\}\)/);
});
