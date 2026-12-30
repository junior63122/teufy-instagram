// Contrôle terrain du 09/12/2026, lot « fiches » (prix, billetterie, fiches de soirée) : chaque défaut reproduit deux fois par
// les testeurs a ici le contrôle qui l'aurait détecté.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gratuitContredit, gratuitSansPreuve, prixDeGroupe, billetterieCitee, heureDouteuse, prixSurPlace, verifierFiche, nettoyerSoirees, prixCitesDuTexte } from '../src/qualite-soirees.mjs';
import { billetterieImitee, lienBillet, offreDeConfiance, uneOffreParBilletterie, libelleOrga, finFiche, gratuitSurAffiche, prixSansSource, billetterieDeLaSoiree, prixAffiche, aBilletterie } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');

const tocardise = { source: 'web', name: 'La Tocardise – édition Hard', start: '2026-12-12T22:00:00.000Z', venue: 'Green Musik', city: 'Antibes', url: 'https://www.instagram.com/reel/Dfz-kJDBQ-4/', price: 0,
  description: 'La soirée démarre à 23 h et se prolonge jusqu’à 5 h. Entrée gratuite, prévente disponible via le lien en bio, dress‑code libre.',
  offres: [{ plateforme: 'shotgun.live', url: 'https://shotgun.live/fr/cities/cote-d-azur', prix: 9 }] };

test('1. « Gratuit » seulement avec une preuve : La Tocardise (9 € sur Shotgun, prévente), Copains d’Abord (« généralement »), Showcase sans un mot', () => {
  assert.equal(gratuitContredit(tocardise).price, null);
  assert.equal(gratuitContredit({ ...tocardise, offres: [] }).price, null, 'la prévente suffit à contredire « gratuit »');
  const copains = { source: 'web', name: "Les Copains d'Abord", price: 0, description: "L'ambiance démarre à 23h59 avec entrée gratuite généralement proposée en début de nuit.", offres: [{ url: 'https://www.highclub.fr/agenda/les-copains-dabord/', prix: 0 }] };
  const c = gratuitContredit(copains);
  assert.equal(c.price, null); assert.equal(c.offres[0].prix, null);
  assert.equal(gratuitSansPreuve({ source: 'web', name: 'Showcase #5', price: 0, url: 'https://mjcpicaud.fr/concert/', description: '' }), true);
  assert.equal(gratuitSansPreuve({ source: 'web', name: 'Soirée', price: 0, description: 'Entrée gratuite avant minuit, 15 € ensuite.' }), true);
  // Vraies soirées gratuites : le texte le dit sans réserve, ou la billetterie connue donne la place de la soirée à 0 €.
  assert.equal(gratuitContredit({ source: 'web', name: 'Soirée Années 80', price: 0, description: "L'entrée est totalement gratuite et ouverte à tous." }).price, 0);
  assert.equal(gratuitContredit({ source: 'web', name: 'Dj Set - Karl Zen K', price: 0, offres: [{ url: 'https://shotgun.live/events/dj-set-karl-zen-k', prix: 0 }] }).price, 0);
  assert.equal(gratuitSansPreuve({ source: 'web', name: 'X', price: 0, offres: [{ url: 'https://shotgun.live/fr/venues/l-antre', prix: 0 }] }), true, 'une page de lieu n’est pas une preuve');
  // Les sources officielles (API Eventbrite, saisie de l'équipe) ne sont pas touchées.
  assert.equal(gratuitSansPreuve({ source: 'eventbrite', name: 'Glow', price: 0 }), false);
  assert.equal(gratuitSansPreuve({ name: 'Saisie', price: 0, manuel: true }), false);
  // Rubriques France / Occitanie : même règle.
  assert.equal(verifierFiche(tocardise).price, null);
});

test('1b. « booking fee » ou table : pas le prix d’une entrée (Jimmy’z « dès 150 € »)', () => {
  const j = { source: 'web', name: "Jimmy'z Monte‑Carlo – Friday Night DJ Set", price: 150, description: 'La soirée commence à 22h et se termine à 3h, avec un booking fee de 150 €.', offres: [{ url: 'https://www.montecarlosbm.com/en/nightlife/jimmyz-monte-carlo', prix: 150 }] };
  const r = prixDeGroupe(j);
  assert.equal(r.price, null); assert.equal(r.offres[0].prix, null);
  assert.equal(prixDeGroupe({ ...j, description: 'Entrée 20 €.', price: 20 }).price, 20);
});

test('2. Comparateur : jamais un domaine inventé (shotgun.fm), une ligne par billetterie, seulement des billetteries connues ou le lien de la soirée', () => {
  const jdt = { url: 'https://shotgun.live/fr/venues/l-antre', lien_verifie: 'https://www.instagram.com/p/Dgpp4ZqCKPk/' };
  assert.equal(billetterieImitee('https://shotgun.fm/event/hard-indus-lantre'), true);
  assert.equal(billetterieImitee('https://shotgun.co/boka-club/caribbean-royal-2027'), true);
  assert.equal(billetterieImitee('https://shotgun.live/events/x'), false);
  assert.equal(offreDeConfiance({ url: 'https://shotgun.fm/event/hard-indus-lantre' }, jdt), false);
  assert.equal(offreDeConfiance({ url: 'https://www.lantretechno.com/billetterie' }, jdt), false);
  assert.equal(offreDeConfiance({ url: 'https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085' }, jdt), true);
  assert.equal(offreDeConfiance({ url: 'https://le109.nice.fr/reserver/brodinski', officielle: true }, jdt), true, 'lien « Réserver » du site officiel du lieu');
  assert.equal(offreDeConfiance({ url: 'https://www.panda-events.com/evenement/brodinsky/' }, { source: 'le109', affiche_du_lieu: true }), true, 'lien « Réserver » lu sur le site du lieu (Le 109)');
  assert.equal(offreDeConfiance({ url: 'https://www.panda-events.com/evenement/brodinsky/' }, { source: 'web' }), false);
  assert.equal(offreDeConfiance({ url: 'https://www.grimaldiforum.com/fr/agenda/x' }, { url: 'https://www.grimaldiforum.com/fr/agenda/x' }), true, 'le lien de la soirée elle-même');
  assert.equal(uneOffreParBilletterie([{ url: 'https://shotgun.live/events/a', prix: 5 }, { url: 'https://shotgun.live/fr/events/a', prix: 7 }, { url: 'https://dice.fm/event/a', prix: 6 }]).length, 2);
  assert.match(site, /uneOffreParBilletterie\(offresPropres\(\(e\.offres \|\| \[\]\)\.filter\(\(o\) => [^\n]*offreDeConfiance\(o, e\) && !PAGE_GENERALE/);
});

test('3. « Billets » seulement vers une vraie page de vente (Bandol, Jimmy’z, page de lieu) ; idem dans le fichier .ics', () => {
  assert.equal(lienBillet('https://www.bandoltourisme.fr/agenda/soirees-dj/'), false);
  assert.equal(lienBillet('https://www.montecarlosbm.com/en/nightlife/jimmyz-monte-carlo'), false);
  assert.equal(lienBillet('https://shotgun.fr/lantre'), false);
  assert.equal(lienBillet('https://shotgun.live/fr/venues/l-antre'), false);
  assert.equal(lienBillet('https://www.cannes.com/fr/agenda/annee-2026/decembre/feu-d-artifice-du-nouvel-an.html'), false);
  assert.equal(lienBillet('https://shotgun.live/events/honey-club-x-shafro-france-tour'), true);
  assert.equal(lienBillet('https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085'), true);
  assert.equal(lienBillet('https://www.highclub.fr/event/take-control/'), true, 'page de vente du site du club');
  const t = TXT.fr;
  const bandol = { nom: 'Soirées DJ', url: 'https://www.bandoltourisme.fr/agenda/soirees-dj/', offres: [], prix: null };
  assert.equal(aBilletterie(bandol), false);
  assert.notEqual(prixAffiche(bandol, t), t.prixBillet, 'pas de « Prix sur la billetterie » sans billetterie');
  assert.match(site, /\$\{lienBillet\(s\.url\) \? 'Billets' : 'Infos'\} : \$\{s\.url\}/);
});

test('4. L’Antre : page Shotgun du lieu sur shotgun.live (compte confirmé) avant l’ancien shotgun.fr, montrée comme « Page du lieu sur Shotgun »', () => {
  const knet = { name: 'DJ K‑NET (after)', venue: 'L’Antre', url: 'https://www.instagram.com/reel/DgYM00mxSB4/', instagram: ['lantretechno'], description: 'After techno.', offres: [{ url: 'https://shotgun.fr/lantre', prix: 10 }] };
  const [r] = billetterieCitee([knet], [knet], { comptes: { lantretechno: 'https://shotgun.live/fr/venues/l-antre' } });
  assert.equal(r.url, 'https://shotgun.live/fr/venues/l-antre');
  assert.equal(r.billetterie_du_lieu, true);
  assert.equal(billetterieCitee([knet], [knet], { comptes: {} })[0].url, 'https://shotgun.fr/lantre');
  assert.equal(libelleOrga('https://shotgun.live/fr/venues/l-antre'), 'Page du lieu sur Shotgun');
  assert.equal(libelleOrga('https://shotgun.fr/lantre'), 'Page du lieu sur Shotgun');
  assert.match(site, /e\.billetterie_du_lieu === true/);
});

test('5. Fiche d’une soirée passée : « Soirée terminée », plus de bouton Billets ni de barre (app.js), fin connue ou estimée', () => {
  assert.equal(finFiche({ debut: '2026-12-11T22:00:00.000Z', fin: '2026-12-12T04:00:00.000Z' }), '2026-12-12T04:00:00.000Z');
  assert.equal(finFiche({ debut: '2026-12-11T22:00:00.000Z' }), '2026-12-12T06:00:00.000Z');
  assert.equal(finFiche({ debut: '2026-12-10T22:59:00.000Z' }), '2026-12-11T07:00:00.000Z', 'minuit : compté depuis 00h00');
  assert.match(site, /<article class="fiche carte-donnees" data-id="\$\{s\.id\}" data-jour="\$\{s\.jour\}" data-debut="\$\{esc\(debutLd\(s\.debut\)\)\}" data-fin="\$\{esc\(finFiche\(s\)\)\}">/);
  assert.match(app, /article\.fiche\[data-fin\]/);
  assert.match(app, /\.fiche-cle-actions \.bouton, \.fiche-cle-actions \.pas-billets, \.barre-billets, \.rebours-bloc'\)\.forEach\(\(x\) => x\.remove\(\)\)/);
  // Le bloc s'exécute avant la barre « Billets » (sinon elle se réaffiche au défilement).
  assert.ok(app.indexOf('const ficheFin =') < app.indexOf("const barre = document.querySelector('.barre-billets')"));
  for (const l of LANGUES) assert.ok(TXT[l].js.terminee, `texte « Soirée terminée » en ${l}`);
});

test('6. Compte à rebours des soirées « minuit » réglé sur 00h00 (pas 23h59)', () => {
  assert.match(site, /<div class="rebours-bloc" data-debut="\$\{esc\(debutLd\(s\.debut\)\)\}">[^\n]*rebours-grand rebours" data-debut="\$\{esc\(debutLd\(s\.debut\)\)\}"/);
});

test('7. Prix sans source : « dès 40 € » sans lien ni texte qui le donne n’est pas affiché', () => {
  assert.equal(prixSansSource(40, { source: 'web', name: 'Nouvel An 2027', description: '' }, 'https://www.instagram.com/p/x/', []), true);
  assert.equal(prixSansSource(10, { source: 'web', name: 'After', description: 'Tickets 10 € sur place.' }, 'https://www.instagram.com/p/x/', []), false);
  assert.equal(prixSansSource(15, { source: 'web' }, 'https://shotgun.live/events/a', []), false);
  assert.equal(prixSansSource(40, { source: 'xceed' }, '', []), false);
  // Fourchette avec tiret insécable, espace insécable, et phrase retirée par le nettoyage (prix relevé avant) : le prix reste.
  assert.equal(prixSansSource(25, { source: 'web', description: 'ou 25‑35 € pour la soirée seule' }, 'https://www.instagram.com/p/x/', []), false);
  const spicy = nettoyerSoirees([{ source: 'web', name: 'La Spicy', start: '2026-12-10T23:00:00.000Z', venue: 'Boka Club', city: 'Toulon', price: 10, url: 'https://www.instagram.com/p/x/', description: 'La Spicy au Boka Club. L’entrée coûte 10 € avec une consommation incluse.' }])[0];
  if (spicy) assert.equal(prixSansSource(10, spicy, spicy.url, []), false);
  assert.deepEqual(prixCitesDuTexte('prévente 120 € ou 25‑35 € ; 5 h du matin'), [120, 25, 35]);
});

test('8. Heure bouche-trou 18h00 contredite par le texte (Nouvel An ininterrompu, « de 21 h ») : l’heure écrite (une seule) ; sinon non précisée', () => {
  const nye = { source: 'web', name: 'Nouvel An ininterrompu', start: '2026-12-31T17:00:00.000Z', end: '2027-01-01T08:00:00.000Z', description: 'Le club fait vibrer la piste de 21 h jusqu’au lever du jour.' };
  // Panel tour 30 (lot données) : une seule heure de début écrite par la source, le soir : c'est l'heure de la fiche.
  const r = heureDouteuse(nye);
  assert.equal(r.heure_inconnue, undefined); assert.equal(r.start, '2026-12-31T20:00:00.000Z'); assert.equal(r.end, undefined);
  // Deux heures différentes : rien n'est choisi, heure non précisée.
  const deux = heureDouteuse({ ...nye, description: 'Before de 21 h, puis after dès 5 h.' });
  assert.equal(deux.heure_inconnue, true); assert.equal(deux.start, nye.start); assert.equal(deux.end, undefined);
  assert.equal(heureDouteuse({ ...nye, description: 'Soirées DJ de 18 h à 23 h.' }).heure_inconnue, undefined);
  assert.equal(heureDouteuse({ ...nye, start: '2026-12-31T20:00:00.000Z' }).heure_inconnue, undefined);
  assert.equal(heureDouteuse({ ...nye, source: 'eventbrite' }).heure_inconnue, undefined);
});

test('9. Prix sur place écrit par l’organisateur dans le texte complet de la billetterie (Roots Reggae Vibes : 10 € sur place, 11,85 € en ligne)', () => {
  const r = prixSurPlace({ source: 'eventbrite', name: 'ROOTS REGGAE VIBES', price: 11.85, description: 'Une soirée 100 % reggae !', texte_complet: "INFORMATIONS PRATIQUES\n🕗 À partir de 20h\n📍 34 boulevard Auguste Raynaud, 06100 Nice\n🎟️ Entrée : 10 € sur place entièrement au profit de l'association" });
  // Décision du comité marketing du 19/12/2026 (« prix-sur-place ») : le prix de la billetterie frais compris reste affiché (11,85 €),
  // les 10 € sur place sont relevés à part et seulement écrits sur la fiche de la soirée. Avant : 10 € affichés.
  assert.equal(r.price, 11.85);
  assert.equal(r.prix_sur_place, 10);
});

test('10. « Entrée gratuite » lue sur l’affiche officielle (Damn Peach), jamais une gratuité sous condition', () => {
  assert.equal(gratuitSurAffiche('DAMN PEACH 19h-00h Entrée gratuite – Restauration sur place'), true);
  assert.equal(gratuitSurAffiche('ENTREE GRATUITE\nPOUR LES FILLES AVANT OOHSO'), false);
  assert.equal(gratuitSurAffiche('Entrée gratuite avant minuit'), false);
  assert.equal(gratuitSurAffiche('Prévente 10 € · entrée libre'), false);
  assert.equal(gratuitSurAffiche('DJ SET 23H'), false);
});

test('11. Okilebo : la page Shotgun de la soirée (relue, mot du titre dans l’adresse) suffit pour l’agenda', () => {
  const oki = { source: 'web', name: 'Okilebo – AFTER', url: 'https://shotgun.live/event/antre-okilebo', lien_verifie: 'https://shotgun.live/event/antre-okilebo', confiance: 0.8 };
  assert.equal(billetterieDeLaSoiree(oki), true);
  assert.equal(billetterieDeLaSoiree({ ...oki, lien_verifie: '' }), false, 'lien jamais relu');
  assert.equal(billetterieDeLaSoiree({ ...oki, name: 'Hard Night' }), false, 'adresse d’une autre soirée');
  assert.equal(billetterieDeLaSoiree({ ...oki, url: 'https://shotgun.live/fr/venues/l-antre', lien_verifie: 'https://shotgun.live/fr/venues/l-antre' }), false);
  assert.match(site, /\(e\.confiance \?\? 0\) >= 0\.7 && billetterieDeLaSoiree\(e\)/);
});

test('12. Story Instagram : un titre long réduit le bloc au lieu de couper l’adresse et les styles', () => {
  assert.match(app, /ech = hb > place \? place \/ hb : 1/);
  assert.match(app, /cc\.height = 2100/);
});

test('13. Petite affiche sur téléphone : bornée à la largeur et à la hauteur du cadre', () => {
  assert.match(css, /\.fiche-affiche\.cadre\{grid-template:minmax\(0,1fr\)\/minmax\(0,1fr\)\}/);
  assert.match(css, /\.fiche-affiche\.cadre>img\.petite\{max-width:100%;max-height:100%/);
  assert.match(site, /class="petite" style="max-width:min\(100%,\$\{s\.dims\[0\]\}px\)"/);
});

test('14. Favoris : une soirée qui n’est plus en ligne n’est pas comptée et la liste le dit', () => {
  // 16/12/2026 : chargement partagé avec le badge des favoris (chargerIdsEnLigne, I = IDS_EN_LIGNE).
  // 19/12/2026 (C-01) : fichier de toutes les fiches en ligne, France et Occitanie comprises.
  assert.match(app, /site\/soirees-en-ligne\.json`\)\.then\(\(r\) => r\.json\(\)\)\.then\(\(x\) => \{ I\.ids = new Set/);
  assert.match(app, /if \(horsPage0\.length\) chargerIdsEnLigne\(appliquer\)/);
  assert.match(app, /const horsPage = horsPage0\.filter\(\(id\) => !horsProgramme\.includes\(id\)\)/);
  assert.match(app, /PLUS_AU_PROGRAMME = \{ fr: "n'est plus au programme"/);
});

test('15. « Le même soir » : même secteur puis distance (centre de la ville quand la soirée n’a pas de position)', () => {
  assert.match(site, /const posDe = \(x\) =>/);
  assert.match(site, /Number\(memeSecteur\(b\)\) - Number\(memeSecteur\(a\)\) \|\| \(kmDe\(a\) \?\? 25\) - \(kmDe\(b\) \?\? 25\)/);
});

test('16. Artistes : « DJ K-NET » et « K-NET » sur une seule page ; groupes en MusicGroup', () => {
  assert.match(site, /const cleA = \(k\) => k\.replace\(\/\^dj-\/, ''\)/);
  assert.match(site, /typesConnus\.get\(kc\) \|\| a\.type \|\| 'artiste'/);
  assert.match(site, /const kc = cleA\(k\); if \(s\.artistes\.some\(\(x\) => x\.slug === kc\)\) continue;/);
});
