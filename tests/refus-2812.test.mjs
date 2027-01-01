// Refus du 28/12/2026 : « Où sortir cette semaine » refusé trois fois par le comité marketing simulé (avis simulés, pas de vraies
// personnes), entre 20 h 31 et 20 h 36 UTC (equipe/comites/2026-12-28-bonplan-petits-prix*.json) : LE CRIME TICKETS HIGH CLUB
// écrit « minuit · 25 € » alors que sa fiche dit « Ticket 20/25€ » et ne donne aucune heure (23 h 59 bouche-trou) ; clôture
// « Ce soir, ce week-end, gratuit ou techno » ; accroche « Premier samedi de décembre. […] la tenue c'est ton problème » ; styles
// des étiquettes de la recherche web (Afro House, Tech House, disco, house) ; titre « cette semaine » sur des soirées du jeudi
// 31 décembre au samedi 2 janvier ; « nb_images 10 » pour 8 soirées. Fiches recopiées de media/bonplan-petits-prix/publication.json.
// Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';

// 01/01/2027 (échec isolé dans la suite complète, jamais seul) : les hashtags tirés dépendaient du relevé vivant tendances-auto.json,
// réécrit chaque matin par le robot et, jusqu'au 01/01, effacé puis remis par tests/tendances.test.mjs. Le relevé est figé ici
// (copie du 01/01/2027) : mêmes tirages à chaque passage, quel que soit le jour ou ce qui tourne à côté.
import { existsSync } from 'node:fs';
process.env.TEUFY_TENDANCES_AUTO = new URL('./fixtures-reelles/tendances-auto-2812.json', import.meta.url).pathname;
assert.ok(existsSync(process.env.TEUFY_TENDANCES_AUTO), 'relevé figé présent (sinon les hashtags seraient tirés sans relevé)');
const { captionIncontournables, rng } = await import('../src/captions.mjs');
const { chooser } = await import('../src/learn.mjs');
const { periodeDe } = await import('../src/periode.mjs');
const { periodeTitre, controlePost } = await import('../src/coherence.mjs');
const { verifierLegende, prixFiche, heureFiche, sansFait } = await import('../src/legende-sourcee.mjs');
const { dossierPost } = await import('../src/equipe.mjs');

const NOW = new Date('2026-12-28T20:31:00Z'); // lundi 28 décembre
const W = { styles_web: true };
const SOIREES = [
  { ...W, source: 'web', name: 'NYE Party – AZTEK & CLUB SONORE', start: '2026-12-31T18:00:00.000Z', venue: 'Playa Chica', city: 'Mandelieu-la-Napoule', price: 50, tags: ['Afro House', 'Tech House', 'house'],
    description: "Le 31 décembre, Playa Chica te donne rendez‑vous pour une soirée NYE. De 19h à 22h, dîner de réveillon, puis de 22h à 2h, l’Afro House et le Tech House d’AZTEK en collab avec Club Sonore. Dress‑code chic & élégant.",
    accroche: 'NYE 2027 à Playa Chica : Afro House & Tech House avec AZTEK & CLUB SONORE, dîner chic et dancefloor jusqu’à 2h du mat’ !' },
  { ...W, source: 'web', name: 'Le nouvel an des Frenchy', start: '2026-12-31T18:30:00.000Z', venue: 'Salons VIP Est – Stade Allianz Riviera', city: 'Nice', price: null, tags: ['chanson française', 'pop'], description: 'DJ set festif dédié aux classiques français. Rendez-vous de 19h30 à 01h30.' },
  { ...W, source: 'web', name: "Cerrone X Jimmy'Z MC - New Year's Eve", start: '2026-12-31T21:00:00.000Z', venue: 'Jimmy’z', city: 'Monaco', price: 55, tags: ['House', 'Disco House', 'Afro House', 'disco'],
    description: "Prépare-toi à un mix percutant entre disco, house et afro house. Début de la soirée dès 22h00, préventes à partir de 55 € sur Shotgun.", buzz: 0.9, buzz_raison: 'Le pionnier du disco aux platines.' },
  { ...W, source: 'web', name: 'NYE · Ambre Ballester B2B Ugo / Yves.B / Sensoria Nico V', start: '2026-12-31T21:00:00.000Z', venue: 'Glass Club Cannes', city: 'Cannes', price: 15.99, tags: ['House', 'Tech House', 'techno'], description: '' },
  { ...W, source: 'xceed', name: 'NEW YEAR HIGH CLUB', start: '2026-12-31T22:00:00.000Z', venue: 'High Club', city: 'Nice', price: 40, tags: ['House', 'Shatta', 'Techno'], description: 'La soirée pour accueillir 2027. Ouverture à 23h / Opening at 11pm. Tickets 40€ en ligne.' },
  { ...W, source: 'web', name: 'NYE 2027 – Spécial Guest « Davy »', start: '2026-12-31T22:30:00.000Z', venue: 'OMA', city: 'Nice', price: 14.69, tags: ['hip-hop', 'rap', 'afro house'], description: 'Sélection de hits hip-hop, rap et afro house. La soirée débute à 23h30.' },
  { ...W, source: 'xceed', name: "NEW YEAR'S EVE 2026", start: '2027-01-01T00:00:00.000Z', venue: 'Twiga', city: 'Monaco', price: 150, tags: [], description: '31 décembre 2026 – À partir de 1h00 Célébrez le réveillon au Twiga Monte Carlo avec un DJ set de Francis Key.' },
  { ...W, source: 'xceed', name: 'LE CRIME TICKETS HIGH CLUB', start: '2027-01-02T22:59:00.000Z', venue: 'High Club', city: 'Nice', price: 25, tags: ['hip-hop', 'Rap', 'Trap'], description: 'Samedi 02 Janvier @ High club - NICE. Ticket 20/25€.', buzz: 0.75, buzz_raison: "Premier grand samedi soir de l'année 2027 dans le plus gros club niçois." },
];
const CRIME = SOIREES[7];
// Légende refusée à 20 h 35 (2026-12-28-bonplan-petits-prix--choix2.json), recopiée telle quelle.
const REFUSEE = `Premier samedi de décembre. Le plan est là, la tenue c'est ton problème. Envoie-le à celui qui décide jamais.
- Soirées à Nice, Monaco, Mandelieu-la-Napoule et Cannes cette semaine

- Notre coup de cœur : Cerrone X Jimmy'Z MC - New Year's Eve.

→ Jeu 31 · NYE Party – AZTEK & CLUB SONORE (Afro House, Tech House) · Playa Chica, Mandelieu-la-Napoule · 19h00 · 50 €
@playachica_official @clubsonore_frenchriviera
→ Jeu 31 · Cerrone X Jimmy'Z MC - New Year's Eve (disco, house) · Jimmy’z, Monaco · 22h00 · 55 €
@jimmyzmc @cerroneofficial
→ Jeu 31 · NEW YEAR HIGH CLUB · High Club, Nice · 23h00 · 40 €
@highclubnice
→ Sam 2 · LE CRIME TICKETS HIGH CLUB · High Club, Nice · minuit · 25 €
@highclubnice

Ta préférée, c'est laquelle ? Enregistre le post pour ne pas oublier. Envoie-le à ceux avec qui tu sors.

- Ce soir, ce week-end, gratuit ou techno : tout est sur teufyparty.com

#TeufyParty #cannesbynight #nouvelancotedazur #toulonbynight #clubbing`;

test('fiche High Club « Ticket 20/25€ » : la fourchette, jamais « 25 € » ; 23 h 59 bouche-trou : aucune heure, jamais « minuit »', () => {
  assert.equal(prixFiche(CRIME), '20/25 €');
  assert.equal(heureFiche(CRIME), '');
  assert.equal(prixFiche(SOIREES[0]), '50 €');
  assert.equal(heureFiche(SOIREES[0]), '19h00');
  assert.equal(prixFiche(SOIREES[3]), '15,99 €');
  assert.equal(prixFiche(SOIREES[1]), '');
});

test('titre de période : soirées du jeudi 31 décembre au samedi 2 janvier = « du 31 décembre au 2 janvier », pas « cette semaine »', () => {
  const P = periodeDe(SOIREES.map((e) => e.start), NOW);
  assert.notEqual(P.cle, 'semaine');
  assert.equal(P.label, 'du 31 décembre au 2 janvier');
  assert.match(periodeTitre('Où sortir cette semaine', SOIREES, NOW), /du 31 décembre au 2 janvier/);
  assert.equal(periodeTitre("8 sorties qu'on valide", SOIREES, NOW), '');
  assert.ok(controlePost({ soirees: SOIREES, titre: 'Où sortir cette semaine', format: null, now: NOW }).some((x) => /période réelle/.test(x)));
  // Une seule nuit en semaine (le 31) : la date.
  assert.equal(periodeDe([SOIREES[0].start, SOIREES[4].start], NOW).label, 'le 31 décembre');
  // Une semaine dans le même mois reste « cette semaine » (jeudi 12 au dimanche 15 novembre).
  assert.equal(periodeDe(['2026-11-12T22:00:00Z', '2026-11-15T22:00:00Z'], new Date('2026-11-12T10:00:00Z')).label, 'cette semaine');
});

test('légende préparée : chaque prix, heure et style vient de la fiche, aucune accroche ne porte de fait (40 tirages)', () => {
  const periode = periodeDe(SOIREES.map((e) => e.start), NOW);
  for (let k = 0; k < 40; k++) {
    const r = rng(`r2812-${k}`); const ch = chooser({ arms: {}, feats: {} }, r);
    const l = captionIncontournables({ variante: 'commercial', events: SOIREES, from: new Date('2026-12-28'), to: new Date('2027-01-04'), ch, r, periode });
    assert.match(l, /→ Sam 2 · LE CRIME TICKETS HIGH CLUB · High Club, Nice · 20\/25 €/, l);
    assert.doesNotMatch(l, /minuit/i, l);
    assert.doesNotMatch(l, /gratuit|techno/i, l);
    assert.doesNotMatch(l, /cette semaine|week-end/i, l);
    assert.doesNotMatch(l, /afro house|tech house|disco|\(house\)/i, l);
    assert.doesNotMatch(l, /Premier samedi|tenue|trois endroits|une à Cannes/i, l);
    assert.match(l, /du 31 décembre au 2 janvier/, l);
    // Vérification sans IA d'avant le comité : rien à retirer d'une légende déjà sourcée.
    assert.deepEqual(verifierLegende(l, SOIREES, { now: NOW }).retraits, [], l);
  }
});

test('vérification sans IA avant le comité : la légende refusée le 28/12 ressort sans aucun fait absent des fiches', () => {
  const { legende, retraits } = verifierLegende(REFUSEE, SOIREES, { now: NOW });
  assert.match(legende, /→ Sam 2 · LE CRIME TICKETS HIGH CLUB · High Club, Nice · 20\/25 €$/m, legende);
  assert.doesNotMatch(legende, /minuit|· 25 €/, legende);
  assert.doesNotMatch(legende, /Afro House|Tech House|disco|\(house\)/i, legende);
  assert.doesNotMatch(legende, /gratuit|techno/i, legende);
  assert.doesNotMatch(legende, /Premier samedi|décembre|tenue|cette semaine|#toulonbynight/i, legende);
  // Ce qui est sourcé reste : lignes des soirées, comptes vérifiés, question, hashtags des villes du post.
  assert.match(legende, /→ Jeu 31 · NYE Party – AZTEK & CLUB SONORE · Playa Chica, Mandelieu-la-Napoule · 19h00 · 50 €/);
  assert.match(legende, /@highclubnice/);
  assert.match(legende, /Ta préférée, c'est laquelle \?/);
  assert.match(legende, /#cannesbynight/);
  assert.ok(retraits.length >= 6, retraits.join('\n'));
  // Deuxième passage : plus rien à retirer.
  assert.deepEqual(verifierLegende(legende, SOIREES, { now: NOW }).retraits, []);
});

test("accroches écrites par l'IA (analyse hebdomadaire) : écartées dès qu'elles portent un fait", () => {
  const P = periodeDe(SOIREES.map((e) => e.start), NOW);
  for (const t of ["Premier samedi de décembre. Le plan est là, la tenue c'est ton problème. Envoie-le à celui qui décide jamais.",
    "Ton groupe hésite encore entre trois endroits. On a fait le tri, de Nice à Monaco. Envoie-leur avant qu'ils proposent de rester au canap'.",
    'Une soirée à Nice, une à Cannes, une à Monaco. Le groupe ne tranche pas ? Ta ville en com, la majorité gagne.',
    'Kicks lourds, il fait froid dehors. Les dates qui tapent de Nice à Toulon.', 'Ce soir, ce week-end, gratuit ou techno : tout est sur teufyparty.com'])
    assert.equal(sansFait(t, SOIREES, { periode: P }), false, t);
  assert.equal(sansFait("Ton groupe a besoin d'un plan, pas d'un sondage.", SOIREES, { periode: P }), true);
});

test('dossier du comité : prix en fourchette, heure non donnée, et nombre d’images expliqué (1 couverture + 8 soirées + 1 fin)', () => {
  const d = dossierPost({ type: 'incontournables', titre: "8 sorties qu'on valide", images: Array.from({ length: 10 }, (_, i) => `carrousel-0${i}.jpg`), legende: 'x', soirees: SOIREES }, { relecture: {} });
  assert.equal(d.nb_images, 10);
  assert.equal(d.nb_soirees, 8);
  assert.match(d.composition_images, /1 couverture, 8 soirée\(s\), 1 diapo/);
  const crime = d.soirees[7];
  assert.equal(crime.prix, '20/25 €');
  assert.match(crime.quand, /samedi 2 janvier \(heure non donnée par la source\)/);
  assert.equal(crime.dans_la_legende.heure, null);
  assert.equal(crime.dans_la_legende.prix, '20/25 €');
});
