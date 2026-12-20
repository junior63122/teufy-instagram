// 08/12/2026 : retours du panel critique simulé, tour 4 (lot données). Cas réels tirés de evenements-web.json,
// evenements-france.json et contenus/billetteries.json. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nettoyerTexte, sansSuperlatif, texteFicheVerifie, prixContreditParTexte, verifierFiche, nettoyerSoirees } from '../src/qualite-soirees.mjs';
import { stylesVerifies } from '../src/filtre-agenda.mjs';
import { genresList } from '../src/genres.mjs';

const BEN_CARTER = {
  source: 'web', name: 'Ben Carter @ Le Dix-Huit (Neon Experience)', start: '2026-12-17T19:30:00.000Z', venue: "Le Dix-Huit - Adresse d'Expériences", city: 'Nice', price: 18,
  offres: [{ plateforme: 'shotgun.live', url: 'https://shotgun.live/fr/events/ben-carter-nice', prix: 18 }],
  description: "Le DJ Ben Carter débarque aux platines du Dix‑Huit pour une soirée afro‑house et indie dance. Le line‑up promet des percussions puissantes, des rythmes afro‑latins et des sons électroniques. Le club, situé au 18 boulevard Carabacel, ouvre ses portes à 22 h pour une nuit de danse. Le tarif d’entrée est de 15 €, sans prévente. L’événement est prévu pour le 17 décembre 2026, un vendredi soir, idéal pour une sortie en fin d’année.",
};

test('panel4 P0 : le texte de la veille web ne contredit plus l\'en-tête (Ben Carter : jeudi 20 h 30, 18 €)', () => {
  const x = texteFicheVerifie(BEN_CARTER);
  assert.doesNotMatch(x.description, /22 h|15 €|vendredi/);
  assert.match(x.description, /^Le DJ Ben Carter débarque/); // le reste du texte est gardé tel quel, rien n'est réécrit
  assert.equal(x.price, 18);
  assert.ok(x._texte_contredit.length >= 3);
});

test('panel4 P0 : Urban Nation (6 €, 23 h) : « L\'entrée coûte 10 € », « porte à minuit » et les « invités locaux » inventés partent', () => {
  const e = { source: 'web', name: 'Urban Nation | Hip Hop Music - Stann 09.12', start: '2026-12-09T21:00:00.000Z', city: 'Aix‑en‑Provence', price: 6, offres: [{ url: 'https://shotgun.live/x', prix: 6 }],
    description: "Le collectif Stann anime la soirée Urban Nation le 9 décembre au club IPN. DJ + MC, invités locaux, programme centré sur le rap français et le R&B. L’entrée coûte 10 €, la porte ouvre à minuit et la fête se prolonge jusqu’à 5 h. Ambiance urbaine, son puissant, dress‑code libre, parfait pour les jeunes fans de hip‑hop." };
  const x = verifierFiche(e);
  assert.doesNotMatch(x.description, /10 €|minuit|locaux/);
  assert.doesNotMatch(x.description, /collectif Stann/); // tour 5 : Stann est l'artiste du titre, « le collectif Stann » est inventé
  const c = verifierFiche({ source: 'web', name: 'Campus Sextius | Student Party 10.12', start: '2026-12-10T20:00:00.000Z', price: 5,
    description: 'Le 10 décembre, Campus Sextius organise une grande soirée étudiante mêlant pop, électro et hits du moment. DJ Campus et des acts locaux assurent une ambiance festive. Entrée 5 € (tarif étudiant).' });
  assert.doesNotMatch(c.description, /DJ Campus|acts locaux/);
});

test('panel4 : un texte juste reste entier (plages de jours, prix connus, prix « sur place » au-dessus du « dès »)', () => {
  const gare = { source: 'web', name: 'Gare Croisette – Week of Parties', start: '2026-12-10T17:00:00.000Z', price: 0,
    description: 'Du jeudi 10 au dimanche 13 décembre, la Gare Maritime de Cannes se transforme en parc nocturne. Vendredi, soirée spéciale avec DJ set jusqu’à 2 h du matin. Samedi, le Festival des Créateurs débute à 11 h. Entrée libre.' };
  assert.equal(texteFicheVerifie(gare), gare);
  const wado = { source: 'web', name: "Wado X L'Antre 2", start: '2026-12-19T21:00:00.000Z', price: 5.99, offres: [{ url: 'https://shotgun.live/x', prix: 5 }],
    description: "Le producteur et DJ Wado prend d'assaut L'Antre pour un set acidcore. Rendez-vous de 22h00 à 02h00 dans le Vieux-Nice. Les préventes sont disponibles au tarif de 5,99 € sur Shotgun." };
  assert.equal(texteFicheVerifie(wado), wado);
  const boka = { source: 'web', name: 'CARIBBEAN ROYAL 2027', start: '2026-12-31T21:00:00.000Z', price: 15, offres: [{ url: 'https://x.fr/a', prix: 15 }],
    description: 'Le Caribbean Royal 2027 débarque le jeudi 31 décembre au Boka Club. Dress code rouge et noir, billets 15 € en prévente (20 € sur place). Ambiance afro pour accueillir la nouvelle année.' };
  assert.equal(texteFicheVerifie(boka), boka);
  // Le texte de l'organisateur (billetterie) n'est pas réécrit ; seule l'accroche, toujours rédigée par la recherche, est contrôlée.
  const orga = { source: 'xceed', name: 'HIGH WINTER STUDENTS', start: '2026-12-17T22:59:00.000Z', price: 20, description: 'Entrée 15€ sur place / Tickets FAST PASS 20€ en ligne.' };
  assert.equal(texteFicheVerifie(orga), orga);
});

test('panel4 P0 : High Club Nouvel An « dès 300 € » contredit par l\'organisateur (30 € sur place, 40 € fast pass) : prix non affiché, sans emoji ni « !!! »', () => {
  // 09/12/2026 : le relevé réel de Xceed donne maintenant 40 € (plus de 300 €) : le cas contredit est gardé tel qu'il a été relevé.
  const brut = { source: 'xceed', name: 'NEW YEAR FAST PASS HIGH CLUB', start: '2026-12-31T22:00:00.000Z', venue: 'High Club', city: 'Nice', price: 300, url: 'https://xceed.me/fr/nice/event/new-year-fast-pass-high-club/252036',
      description: 'La plus grande soirée pour accueillir 2027 !!! The biggest Party to Welcome 2027 !!! Ouverture à 23h / Opening at 11pm ❌ => Entrée 30€ sur place / Tickets FAST PASS 40€ en ligne ( accès rapide et prioritaire ) ❌ => Entrance fee 30€ on site / Tickets FAST PASS 40€ online' };
  const x = verifierFiche(brut);
  // Tour 5 : le 300 € contredit part. Décision du comité marketing du 19/12/2026 (« prix-sur-place ») : le prix « sur place » écrit par
  // l'organisateur (30 €) n'est plus le prix affiché (avant : 30 €) ; le prix reste inconnu, les 30 € sont relevés à part et seulement
  // écrits sur la fiche de la soirée.
  assert.equal(x.price, null);
  assert.equal(x.prix_sur_place, 30);
  assert.deepEqual(x._prix_contredit, { source: 300, texte: [30, 40] });
  assert.doesNotMatch(x.description, /❌|!!|=>|\p{Extended_Pictographic}|plus grande|biggest/u);
  assert.match(x.description, /Entrée 30€ sur place/);
  // Un prix cohérent avec le texte reste (« dès 20 € », texte 15 € sur place / 20 € fast pass).
  const ok = { name: 'HIGH RED MILL', start: '2026-12-11T22:59:00.000Z', price: 20, description: 'Entrée 15€ sur place / Tickets FAST PASS 20€ en ligne.' };
  assert.equal(prixContreditParTexte(ok), ok);
});

test('panel4 : majuscule après l\'apostrophe (« Mungo’S Hi Fi » → « Mungo’s Hi Fi »), sans toucher aux sigles ni à « L\'Antre »', () => {
  assert.equal(nettoyerTexte('Mungo’S Hi Fi'), 'Mungo’s Hi Fi');
  assert.equal(nettoyerTexte("Mungo'S Hi Fi"), "Mungo's Hi Fi");
  assert.equal(nettoyerTexte("MUNGO'S HI FI"), "MUNGO'S HI FI");
  assert.equal(nettoyerTexte("L'Antre"), "L'Antre");
});

test('panel4 : Mungo\'s Hi Fi (sound system dub) n\'est plus « Techno · House »', () => {
  const e = { name: 'Mungo’S Hi Fi', start: '2026-12-12T21:00:00.000Z', venue: 'Le 109', city: 'Nice', price: 12.49,
    tags: ['electro', 'techno', 'dub', 'reggae sound system', 'bass music', 'électro rave', 'reggae', 'Drum & Bass', 'Acid Techno', 'House'],
    description: 'Mungo’S Hi Fi est une soirée « sound system » qui rend hommage aux racines jamaïcaines, aux raves et à la culture underground. La première partie est assurée par Red Echoes. La nuit promet des vibrations profondes, du techno et du dub. Le club Le 109, réputé pour ses soirées techno en hiver, est l’endroit idéal.',
    accroche: 'Red Echoes fait vibrer le club Le 109 avec une nuit electro‑techno deep et dub‑influenced.' };
  const x = stylesVerifies(e);
  assert.doesNotMatch(`${x.tags.join(' ')} ${x.description} ${x.accroche}`, /techno|house/i);
  const g = genresList(x, 3);
  assert.ok(!g.includes('Techno') && !g.includes('House'), g.join(' · '));
});

test('panel4 : superlatifs d\'organisateurs neutralisés sans rien inventer', () => {
  assert.equal(sansSuperlatif('La plus grande tournée des bars du réveillon du Nouvel An dans le Vieux-Nice.'), 'La tournée des bars du réveillon du Nouvel An dans le Vieux-Nice.');
  assert.equal(sansSuperlatif('Réveillon XXL et after hard techno.'), 'Réveillon et after hard techno.');
  assert.equal(sansSuperlatif("Le mythique Zelli's Club investit l'hôtel."), "Le Zelli's Club investit l'hôtel.");
  assert.equal(sansSuperlatif('#1 Social Club'), 'Social Club');
  assert.equal(sansSuperlatif('REF SESSION #19'), 'REF SESSION #19');
  // Panel tour 11 : une tournée des bars n'est plus dans l'agenda ; la règle des superlatifs vaut pour toute soirée.
  const [x] = nettoyerSoirees([{ source: 'web', name: 'Réveillon du Vieux-Nice', start: '2026-12-31T20:00:00.000Z', venue: 'Vieux-Nice', city: 'Nice',
    description: 'Soirée DJ dans le Vieux-Nice pour fêter le Nouvel An entre amis, house et hits jusqu’au bout de la nuit.', accroche: 'La plus grande soirée du réveillon du Nouvel An dans le Vieux-Nice.' }]);
  assert.equal(x?.accroche, 'La soirée du réveillon du Nouvel An dans le Vieux-Nice.');
});

test('panel4 : aucun restaurant hors de la zone dans les fiches partenaires (Magnolia Café « Toulouse »)', () => {
  const infos = JSON.parse(readFileSync(new URL('../contenus/partenaires-infos.json', import.meta.url), 'utf8'));
  const HORS = /toulouse|montpellier|bordeaux|lyon|paris|lille|nantes|tudela|bali|duba[iï]|tr[ée]port/i;
  const restos = Object.values(infos).filter((v) => v?.fiche && !v.fiche.inconnu && v.fiche.categorie === 'restaurant' && HORS.test(v.fiche.ville || ''));
  assert.deepEqual(restos.map((v) => v.nom || v.fiche.ville), []);
});
