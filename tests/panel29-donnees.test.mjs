// Panel tour 29, lot DONNÉES : vitrine des partenaires (fusion par nom sans ville, « 89 », doublons), page Avantages honnête,
// actus (lien vers le lieu, date absente de l'agenda, jugements inventés), bouton « Voir sur Instagram », descriptions de lieux
// partenaires traduites, arabe (tenue, Grand Prix), casse « Rim'K », phrase de Mungo's, FAQ Partenaires cohérente, BDE en « tu ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  pourTests as P, fusionnerPartenaires, partenaireDansZone, nomPartenaireLisible, AV_PEU_UN, sansRemplissage, sansAdjectifCreux, actuSure,
  lieuDeLActu, datesAVenirSansFiche, PAS_ENCORE_AGENDA, VOIR_INSTAGRAM, etapeBillet, sansAlcoolLieu, sansNoteInterne, nettoyerTradAr,
  casseTitre, faqPartenaire,
} from '../src/site.mjs';
import { texteVerifie } from '../src/filtre-agenda.mjs';
import { PARTENAIRE, BDE } from '../src/site-contenus.mjs';
import { TXT } from '../src/site-langues.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lireJ = (f) => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const LANGS = ['en', 'it', 'es', 'zh', 'ar'];
P.chargerTraductions();
const ctx = (lang = 'fr') => ({ lang, t: TXT[lang], tr: (x) => P.trad(lang, x), base: '../', compte: '@teufy_official', maj: '', chemin: 'x/' });

// Vitrine construite comme sur le site (identifierPartenaires sans clé : logos + comptes suivis, cache des fiches).
function vitrineReelle() {
  const Pl = lireJ('contenus/partenaires.json'), infos = lireJ('contenus/partenaires-infos.json'), C = lireJ('contenus/partenaires-comptes.json').comptes;
  const logos = Pl.liste.map((x) => { const i = infos[x.fichier] || {}; const f = i.fiche && !i.fiche.inconnu ? i.fiche : null; return { ...x, nom: x.nom || i.nom || '', ...(f || {}), instagram: x.instagram || f?.instagram || '' }; });
  const comptes = C.map((c) => { const i = infos[`ig:${c.instagram}`] || {}; const pr = i.profil || {}; const f = i.fiche && !i.fiche.inconnu ? i.fiche : null; return { fichier: pr.fichier || '', nom: c.nom || pr.nom || c.instagram, instagram: c.instagram, ...(f || {}), site: f?.site || pr.site || '', suivi: true }; });
  return fusionnerPartenaires(logos, comptes).filter((x) => x.categorie !== 'personne' && x.nom && x.fichier && partenaireDansZone(x));
}

test('panel29 1a : un logo et un compte de même nom mais de villes différentes ne sont pas fusionnés (L\'étoile Nice ≠ @letoilecannes)', () => {
  const r = fusionnerPartenaires(
    [{ fichier: 'l.png', nom: "L'étoile", categorie: 'club', ville: 'Nice', instagram: '' }],
    [{ fichier: 'c.jpg', nom: "L'Étoile", instagram: 'letoilecannes', categorie: 'bar', ville: 'Cannes', suivi: true }]);
  assert.equal(r.length, 2);
  assert.equal(r.find((x) => x.ville === 'Nice').instagram, '', 'le club de Nice ne renvoie pas vers le bar de Cannes');
  // Même nom et même ville : fusionnés, le compte suivi par Teufy est gardé.
  const m = fusionnerPartenaires([{ fichier: 'l.png', nom: 'Barrel Pub', categorie: 'bar', ville: 'Cannes', instagram: 'barrelpubcannes' }], [{ fichier: 'c.jpg', nom: 'Barrel Pub Cannes', instagram: 'barrelcannespub', categorie: 'bar', ville: 'Cannes', suivi: true }]);
  assert.equal(m.length, 1); assert.equal(m[0].instagram, 'barrelcannespub'); assert.equal(m[0].fichier, 'l.png');
  // Même ville mais activités différentes (service VIP « Naya Cannes » ≠ Naya Club) : pas de fusion, le club garde son compte.
  const n = fusionnerPartenaires([{ fichier: 'n.png', nom: 'Naya Club Cannes', categorie: 'club', ville: 'Cannes', instagram: 'nayaclubcannes' }], [
    { fichier: 'a.jpg', nom: 'Naya Club Cannes', instagram: 'nayaclubcannes', categorie: 'club', ville: 'Cannes', suivi: true },
    { fichier: 'b.jpg', nom: 'Naya Cannes', instagram: 'cdr_cannes', categorie: 'service', ville: 'Cannes', suivi: true }]);
  assert.equal(n.find((x) => x.categorie === 'club').instagram, 'nayaclubcannes');
});

test('panel29 1b : jamais un nom illisible (« 89 ») ; un logo non identifié qui double une fiche connue disparaît', () => {
  assert.equal(nomPartenaireLisible('89'), false); assert.equal(nomPartenaireLisible('La South 89'), true);
  const r = fusionnerPartenaires([{ fichier: '064.png', nom: '89' }, { fichier: '037.png', nom: 'Makao' }, { fichier: 'x.png', nom: 'Soweto Lesprit' }],
    [{ fichier: 'm.jpg', nom: 'Makao Klub', instagram: 'makaoklub', categorie: 'bar', ville: 'Antibes', suivi: true }, { fichier: 's.jpg', nom: "Soweto L'Esprit", instagram: 'sowetolesprit', categorie: 'organisateur', ville: 'Toulon', suivi: true }]);
  assert.deepEqual(r.map((x) => x.nom).sort(), ['Makao Klub', "Soweto L'Esprit"]);
  // Données réelles : plus de lien croisé, plus de « 89 », plus de doublons signalés par le panel.
  const v = vitrineReelle(), noms = v.map((x) => x.nom);
  assert.ok(!v.some((x) => x.ville === 'Nice' && x.instagram === 'letoilecannes'), 'L\'étoile de Nice liée au bar de Cannes');
  assert.ok(!noms.includes('89'));
  for (const [a, b] of [['Makao', 'Makao Klub'], ['Magnolia Café', 'Magnolia'], ['Fiesta Beach Club', 'Fiesta Beach'], ['Great Game', 'Great Game Party Room'], ['Barrel Pub', 'Barrel Pub Cannes'], ['Soweto Lesprit', "Soweto L'Esprit"]])
    assert.ok(!(noms.includes(a) && noms.includes(b)), `doublon ${a} / ${b}`);
});

test('panel29 1c : page Avantages avec une seule offre : formulation honnête et carte « Ton lieu ici », aucune offre inventée', () => {
  const T = { avantages: [{ partenaire_nom: 'Essai Bar', ville: 'Nice', type: 'Entrée offerte', titre: 'Entrée offerte avant minuit', conditions: 'Le vendredi', jusqu_au: '2099-01-01' }] };
  const html = P.pageAvantages({ ...ctx(), T, now: new Date('2026-12-09T12:00:00Z'), lieux: [], soirees: [] });
  const n = (html.match(/class="fiche-lieu avantage-carte"/g) || []).length + (html.match(/avantage-carte av-ton-lieu/g) || []).length;
  assert.ok(html.includes(AV_PEU_UN.slice(0, 40)), 'chapô honnête');
  assert.doesNotMatch(html, /1 offre en ce moment : codes promo/);
  assert.match(html, /av-ton-lieu[^]*Ton lieu ici[^]*partenaires\/#avantage/);
  assert.ok(n >= 2);
  assert.match(P.pageAvantages({ ...ctx('en'), T, now: new Date('2026-12-09T12:00:00Z'), lieux: [], soirees: [] }), /Your venue here/);
});

test('panel29 2a : actus : les jugements inventés partent, les faits restent ; l\'adresse de la page ne change pas', () => {
  assert.equal(sansRemplissage("Le 11 décembre 2026, l'artiste Alonzo revient au club. Cette programmation renforce la position du Naya Club comme lieu de référence pour les jeunes de la Côte d'Azur."), "Le 11 décembre 2026, l'artiste Alonzo revient au club.");
  assert.equal(sansAdjectifCreux('Multi Prizme II : le festival techno XXL à venir'), 'Multi Prizme II : le festival techno à venir');
  assert.equal(sansRemplissage("Depuis plusieurs années, L'Antre est un repère incontournable de la scène techno niçoise."), "Depuis plusieurs années, L'Antre est un repère de la scène techno niçoise.");
  assert.equal(sansRemplissage('Sa présence à Nice promet une soirée mémorable. Billets dès 45 €.'), 'Billets dès 45 €.');
  const a = actuSure({ titre: 'Le festival techno XXL', chapo: 'Une soirée exceptionnelle le 11 décembre.', paragraphes: ['Cette édition promet une ambiance immersive.', 'Ouverture à 23 h.'], date: '2026-12-09' });
  assert.equal(a.titre, 'Le festival techno'); assert.equal(a.titreOrigine, 'Le festival techno XXL');
  assert.equal(a.chapo, 'Une soirée le 11 décembre.'); assert.deepEqual(a.paragraphes, ['Ouverture à 23 h.']);
  // Données réelles : plus aucun de ces mots dans les actus affichées.
  const RE = /lieu de r[ée]f[ée]rence|renforce la position|\bXXL\b|incontournable|promet une ambiance/i;
  for (const x of lireJ('contenus/actus.json').map((y) => actuSure(y))) for (const s of [x.titre, x.chapo, ...x.paragraphes]) assert.doesNotMatch(s, RE, s);
});

test('panel29 2b : actu d\'une date absente de l\'agenda : lien vers le lieu et « pas encore dans l\'agenda »', () => {
  const a = { ...actuSure({ titre: 'Naya Club Cannes : soirées du Nouvel An et retour d’Alonzo', chapo: 'Le Naya Club à Cannes propose le retour d’Alonzo le 11 décembre.', paragraphes: ['Le 11 décembre 2026, l’artiste Alonzo revient au club.'], date: '2026-12-09T14:03:23+0000', ville: 'Cannes', source: 'https://www.instagram.com/reel/Dguv5MPhoSL/' }), id: 'naya-2026-12-09' };
  const lieux = [{ nom: 'Naya Club Cannes', ville: 'Cannes', slug: 'naya-club-cannes' }, { nom: 'Le Kosma', ville: 'Nice', slug: 'le-kosma-nice' }];
  assert.equal(lieuDeLActu(a, lieux)?.slug, 'naya-club-cannes');
  assert.equal(lieuDeLActu({ titre: 'Soirée au Kosma', ville: 'Cannes' }, lieux), null, 'autre ville : pas de lien');
  assert.ok(datesAVenirSansFiche(a, new Date('2026-12-09T12:00:00Z')).includes('2026-12-11'));
  assert.deepEqual(datesAVenirSansFiche({ ...a, soiree: 'x' }, new Date('2026-12-09T12:00:00Z')), []);
  const html = P.pageActu({ ...ctx(), a, actus: [a], lieux, now: new Date('2026-12-09T12:00:00Z') });
  assert.match(html, /actu-agenda[^>]*>Cette date n&#39;est pas encore dans l&#39;agenda Teufy/, 'phrase « pas encore dans l\'agenda »');
  assert.match(html, /href="\.\.\/clubs-bars\/naya-club-cannes\/"/);
  assert.match(P.pageActu({ ...ctx('en'), a, actus: [a], lieux, now: new Date('2026-12-09T12:00:00Z') }), /not in the Teufy listings yet/);
});

test('panel29 3 : un lien vers Instagram dit « Voir sur Instagram » (bouton et étape du code promo), dans les 6 langues', () => {
  const s = { id: 'x', nom: 'Essai', url: 'https://www.instagram.com/p/ABC123/', prix: null, offres: [] };
  for (const l of ['fr', ...LANGS]) assert.match(P.boutonBillets(s, TXT[l]), new RegExp(`</svg>${VOIR_INSTAGRAM[l]}</a>`), l);
  assert.match(etapeBillet(s, TXT.fr), /Clique sur « Voir sur Instagram »/);
  assert.match(P.boutonBillets({ ...s, url: 'https://www.ville-frejus.fr/agenda/x', prix: 0 }, TXT.fr), />Infos<\/a>$/, 'site d\'information : « Infos »');
});

test('panel29 4 : descriptions des lieux partenaires traduites (texte exact affiché, après le filtre alcool) ; arabe propre', () => {
  P.chargerTraductions();
  const infos = lireJ('contenus/partenaires-infos.json'), manuels = lireJ('contenus/lieux-manuels.json').lieux;
  const affiche = (d) => sansAlcoolLieu(sansNoteInterne(d));
  const textes = [infos['site/partenaires/003.png'].fiche.description, infos['site/partenaires/010.png'].fiche.description, infos['site/partenaires/012.png'].fiche.description,
    ...['GROOVZ', 'Le Barathym', 'Le Petit Chicago'].map((n) => manuels.find((m) => m.nom === n).description)].map(affiche);
  for (const x of textes) for (const l of LANGS) assert.notEqual(P.trad(l, x), x, `${l} : ${x}`);
  assert.match(P.trad('en', textes[0]), /Place Masséna/);
  // Filtre alcool : une phrase laissée bancale part entière (La Cale Sèche : « tourne autour avec terrasse »).
  assert.equal(affiche('Bar musical et festif de la place Monsenergue, dont le concept tourne autour du rhum et de la bière, avec terrasse.'), '');
  assert.doesNotMatch(affiche('Rhumerie au décor de bateau en bois, proposant rhums arrangés, planteurs et cocktails maison.'), /planteurs/);
  assert.equal(nettoyerTradAr('الزي الرسمي الأنيق والراقي مطلوب (smart‑élégant)'), 'الزي الرسمي الأنيق والراقي مطلوب');
  assert.equal(nettoyerTradAr('400 €/شخص في جائزة الجائزة الكبرى 2026'), '400 €/شخص في الجائزة الكبرى 2026');
});

test('panel29 5 : casse « Rim\'K », phrase de Mungo\'s, FAQ Partenaires cohérente, un seul « Comment ça marche », BDE en « tu »', () => {
  assert.equal(casseTitre("Rim'k"), "Rim'K"); assert.equal(casseTitre("RIM'K"), "Rim'K"); assert.equal(casseTitre('Mungo’S Hi Fi'), 'Mungo’s Hi Fi');
  const m = texteVerifie('La première partie est assurée par Red Echoes, un collectif local très attendu dans la scène Nice. La nuit promet des vibrations profondes.', {});
  assert.equal(m, 'La première partie est assurée par Red Echoes, un collectif local de la scène niçoise.');
  const T = { tarifs: lireJ('config.json').site.tarifs, email: 'x@gmail.com' };
  const faq = faqPartenaire(T, (x) => x, { locale: 'fr-FR' });
  assert.match(faq[0][1], /Post dédié : 40 € HT, story dédiée : 15 € HT/);
  assert.ok(!faq.some(([, r]) => /proposition adaptée|dans la journée/.test(r)));
  for (const l of LANGS) assert.doesNotMatch(faqPartenaire(T, (x) => P.trad(l, x), TXT[l])[0][1], /ajout de ta soirée/, l);
  const page = P.pagePartenaire({ ...ctx(), T, partenaires: [] });
  assert.doesNotMatch(page, /Écris-nous sur Instagram<\/strong>|<h2>Comment ça <em>marche<\/em><\/h2>/);
  assert.doesNotMatch(page, /proposition adaptée/);
  const vous = /\b(?:vous|votre|vos)\b|[ée]crivez|[Ee]nvoyez|[Pp]arlez/;
  const tout = JSON.stringify(BDE);
  assert.doesNotMatch(tout, vous);
  const bde = P.pageBde({ ...ctx(), T, soirees: [], partenaires: [] });
  assert.doesNotMatch(bde.replace(/<script[^]*?<\/script>/g, ''), /Parlez-nous|Votre école|vous n'avez/);
  for (const l of LANGS) assert.notEqual(P.trad(l, BDE.h1), BDE.h1, l);
  assert.ok(PARTENAIRE.faq.length >= 4);
});
