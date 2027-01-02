// Panel simulé, tour 18 (09/12/2026), lot données : cas réels relevés par le panel. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fusionner, assainir } from '../src/recherche.mjs';
import { fusionnerMemeNuit, couvertureDeReel, imagePartageInterdite } from '../src/qualite-soirees.mjs';
import { fusionnerSansHeure, champSansSource, texteAutreSoiree, filtrerAgenda, soireeDeLActu, datesActuSoiree, sansPromesse } from '../src/filtre-agenda.mjs';
import { dateParis, heureAbsente } from '../src/dates.mjs';
import { organisateurNonPrecise } from '../src/organisateur-texte.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const heureParis = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(d));

// Saisie de l'équipe (tour 17) : relue sur la publication du lieu, ni heure ni prix annoncés.
const TWIGA = { source: 'teufy', manuel: true, name: "New Year's Eve : Étoile Dinner Show", start: '2026-12-31T19:00:00.000Z', heure_inconnue: true, venue: 'Twiga Monte-Carlo', city: 'Monaco', url: 'https://www.instagram.com/p/Dgft_sWBVwC/', price: null, end: null, image: '', description: "Réveillon du 31 décembre au Twiga Monte-Carlo : dîner-spectacle Étoile. L'heure et le prix ne sont pas encore annoncés." };
// Relevé Xceed du même lieu (contenus/billetteries.json), nuit corrigée au 1er janvier 1 h.
const XCEED = { source: 'xceed', name: "NEW YEAR'S EVE 2026", start: '2027-01-01T00:00:00.000Z', end: '2027-01-01T04:00:00.000Z', venue: 'Twiga Monte Carlo', city: 'Monaco', url: 'https://xceed.me/fr/monaco/event/new-years-eve-2026-4/253955', price: 100, image: 'https://images.xceed.me/events/banners/new-years-eve-2026-4-monaco-xceed-square-c5ee.png' };

test("fusion (Twiga) : une saisie de l'équipe sans prix ni heure ne reçoit jamais « dès 100 € » ni « – 05h00 » d'une autre source", () => {
  for (const liste of [[XCEED, TWIGA], [TWIGA, XCEED]]) {
    const r = fusionner(liste.map((e) => ({ ...e })));
    assert.equal(r.length, 1); // même lieu, même nuit : rapprochées (c'est la règle des champs qui protège la fiche)
    const f = r[0];
    assert.equal(f.name, TWIGA.name);
    assert.equal(f.price, null);
    assert.ok(!f.end, `heure de fin reprise : ${f.end}`);
    assert.equal(f.heure_inconnue, true);
    assert.equal(f.start, TWIGA.start);
    // La billetterie reste en lien, sans son prix : aucun « dès X € » possible sur la fiche.
    assert.ok((f.offres || []).every((o) => o.prix == null), JSON.stringify(f.offres));
  }
  // Même règle dans les deux autres fusions (même nuit : qualite-soirees ; sans heure : filtre-agenda).
  const m = fusionnerMemeNuit([{ ...XCEED, name: "NEW YEAR'S EVE Étoile Dinner Show" }, { ...TWIGA }]).find((e) => e.manuel);
  assert.equal(m.price, null); assert.ok(!m.end);
  assert.equal(champSansSource('price', TWIGA, XCEED), true);
  assert.equal(champSansSource('end', TWIGA, XCEED), true);
  assert.equal(champSansSource('end', { heure_inconnue: false }, XCEED), false);
  assert.equal(champSansSource('price', { source: 'web' }, XCEED), false); // une billetterie complète bien une annonce de la recherche
  // Doublon lu sans heure : son heure de fin n'est jamais recopiée sur la soirée qui a son heure.
  const sans = { source: 'web', name: 'Fiesta Latina Rooftop', start: '2026-12-19T22:59:00.000Z', heure_inconnue: true, end: '2026-12-20T04:00:00.000Z', venue: 'Rooftop Tilt', city: 'Nice', url: 'https://www.instagram.com/p/AAA/' };
  const avec = { source: 'shotgun', name: 'Fiesta Latina Rooftop Tilt', start: '2026-12-19T21:00:00.000Z', venue: 'Rooftop Tilt', city: 'Nice', url: 'https://shotgun.live/fr/events/fiesta-latina-rooftop' };
  const s = fusionnerSansHeure([sans, avec]);
  assert.equal(s.length, 1); assert.ok(!s[0].end);
});

test("fusion : une annonce sans heure prend l'heure d'une billetterie de la même soirée (jamais l'inverse)", () => {
  const web = { source: 'web', name: 'Soirée Bachata Sensual', start: '2026-12-12T22:59:00.000Z', heure_inconnue: true, venue: 'La Cave', city: 'Nice', confiance: 0.9, url: 'https://www.instagram.com/p/BBB/' };
  const bil = { source: 'shotgun', name: 'Soirée Bachata Sensual', start: '2026-12-12T21:00:00.000Z', end: '2026-12-13T02:00:00.000Z', venue: 'La Cave', city: 'Nice', url: 'https://shotgun.live/fr/events/bachata-sensual-la-cave', price: 12 };
  const [f] = fusionner([web, bil]);
  assert.equal(f.start, bil.start); assert.ok(!f.heure_inconnue); assert.equal(f.end, bil.end);
});

test("Xmas Electro : une date sans heure (« 2026-12-12T00:00:00Z » de la recherche web) n'affiche jamais « 01h00 »", () => {
  assert.equal(heureAbsente('2026-12-12T00:00:00Z'), true);
  assert.equal(heureAbsente('2026-12-12T00:00:00.000Z'), true);
  assert.equal(heureAbsente('2026-12-12'), true);
  assert.equal(heureAbsente('2026-12-12T00:00'), false); // minuit à Paris, écrit par la source
  assert.equal(heureAbsente('2026-12-12T23:00:00Z'), false);
  // À l'import : date seule à Paris, le bon jour.
  const d = dateParis('2026-12-12T00:00:00Z', { dateSeule: 'minuit' });
  assert.equal(heureParis(d), '23:59');
  assert.equal(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d), '2026-12-12');
  // Données déjà enregistrées (evenements-occitanie.json) : corrigées à la lecture.
  const occ = JSON.parse(lire('evenements-occitanie.json')).evenements;
  const brut = occ.find((e) => /xmas electro/i.test(e.name));
  if (brut) {
    const x = assainir(brut);
    assert.equal(x.heure_inconnue, true);
    assert.equal(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(x.start)), brut.start.slice(0, 10));
  }
  // Une billetterie qui donne minuit UTC (Xceed, « À partir de 1h00 ») garde son heure.
  assert.ok(!assainir({ ...XCEED, start: '2026-12-31T00:00:00.000Z' }).heure_inconnue);
  // Le code d'import marque les dates sans heure (les trois lectures de la recherche web).
  const src = lire('src/recherche.mjs');
  assert.equal((src.match(/heureAbsente\(e\.start\) \? \{ heure_inconnue: true \}/g) || []).length, 3);
  // Jamais « – 05h00 » seul sur une fiche : la fin n'est pas montrée sans heure de début.
  assert.match(lire('src/site.mjs'), /fin: e\.end && e\.heure_inconnue !== true/);
});

const ANTRE = "L'Antre – 22 bis rue Benoît Bunico – 06300 Vieux-Nice";
const REVOLTEK = { source: 'web', name: 'DJ RÉVOLTEK – Before Party', start: '2026-12-12T20:00:00.000Z', venue: ANTRE, city: 'Nice', url: 'https://www.instagram.com/reel/DgXoZdgKq5F/', lien_verifie: 'https://www.instagram.com/reel/DgXoZdgKq5F/', image: 'https://scontent-sjc3-1.cdninstagram.com/v/t51.82787-15/938665658_17941288554407529_6915036546820684335_n.jpg', tags: ['techno'], description: "Samedi 12 décembre, L'Antre propose un after de 05 h à 09 h avec OKILEBO, qui mêle techno progressive, new rave et trance progressive. Les tickets coûtent 5 € en prévente ou sur place.", accroche: "Before party à L'Antre avec DJ RÉVOLTEK : techno directe et groove." };
const OKILEBO = { source: 'web', name: 'Okilebo – AFTER', start: '2026-12-12T04:00:00.000Z', venue: ANTRE, city: 'Nice', url: 'https://shotgun.live/event/antre-okilebo', tags: ['techno'] };

test("Révoltek : la description de l'after d'OKILEBO (même lieu) est retirée de la fiche du before, l'accroche propre reste", () => {
  assert.match(texteAutreSoiree(REVOLTEK, REVOLTEK.description, [REVOLTEK, OKILEBO]), /OKILEBO|Okilebo/);
  assert.equal(texteAutreSoiree(REVOLTEK, REVOLTEK.accroche, [REVOLTEK, OKILEBO]), ''); // elle nomme la soirée
  const { soirees } = filtrerAgenda([REVOLTEK, OKILEBO], { now: Date.parse('2026-12-09T12:00:00Z') });
  const r = soirees.find((e) => /voltek/i.test(e.name));
  assert.equal(r.description, '');
  assert.match(r._description_retiree, /autre soirée du lieu/);
  assert.match(r.accroche, /RÉVOLTEK/);
  // Un texte qui nomme la soirée (même s'il cite l'autre) n'est jamais retiré ; un autre lieu ne compte pas.
  assert.equal(texteAutreSoiree(REVOLTEK, 'DJ Révoltek ouvre la nuit avant OKILEBO.', [OKILEBO]), '');
  assert.equal(texteAutreSoiree(REVOLTEK, 'After avec OKILEBO.', [{ ...OKILEBO, venue: 'High Club' }]), '');
  // Données réelles : aucune autre fiche touchée par la règle.
  const web = JSON.parse(lire('evenements-web.json')).evenements;
  const touchees = filtrerAgenda(web, { now: Date.parse('2026-12-09T12:00:00Z') }).soirees.filter((e) => /autre soirée du lieu/.test(`${e._description_retiree || ''} ${e._accroche_retiree || ''}`)).map((e) => e.name);
  // 18/12/2026 : « More Than Dream » (High Club, 18/12) portait le texte de l'autre fiche du club ce soir-là (« Soirée étudiante
  // High Club », BDE Staps, rap) : retrait vérifié et juste. Toute autre fiche touchée reste une erreur.
  // 02/01/2027 (contrôle terrain) : « L'Antre Saturday Night » (02/01) décrit le before de Moussayon Baltaz'art ET l'after de Lyllian,
  // deux soirées qui ont chacune leur fiche : retrait vérifié et juste (l'accroche reste).
  assert.ok(touchees.every((n) => /voltek|^More Than Dream$|^L'Antre Saturday Night$/i.test(n)), touchees.join(', '));
});

test("couverture de reel (bouton lecture) jamais affiche de la soirée, sauf si sa lecture en donne le nom (vraie affiche)", () => {
  const lu = (titre) => () => ({ titre, dates: ['2026-12-12'], artistes: ['DJ RÉVOLTEK'] });
  const r = couvertureDeReel(REVOLTEK, { lecture: lu('/DÉCEMBRE') });
  assert.equal(r.image, ''); assert.equal(r.affiche_non_specifique, REVOLTEK.image); assert.match(r._affiche_retiree, /reel/);
  assert.equal(couvertureDeReel(REVOLTEK, { lecture: () => null }).image, ''); // pas de lecture : pas d'affiche
  // La Tocardise : couverture de reel qui est la vraie affiche (« LA TOCARDISE », une date) : gardée.
  const toca = { source: 'web', name: 'La Tocardise – édition Hard', start: '2026-12-12T22:00:00.000Z', venue: 'Green Musik', city: 'Antibes', url: 'https://www.instagram.com/reel/XYZ/', image: 'https://scontent.cdninstagram.com/v/t51/1.jpg' };
  assert.equal(couvertureDeReel(toca, { lecture: () => ({ titre: 'LA TOCARDISE', dates: ['2026-12-12'] }) }).image, toca.image);
  // Publication photo (pas un reel), programme reconnu, saisie de l'équipe : inchangés.
  assert.equal(couvertureDeReel({ ...REVOLTEK, url: 'https://www.instagram.com/p/ABC/', lien_verifie: '' }, { lecture: () => null }).image, REVOLTEK.image);
  assert.equal(couvertureDeReel({ ...REVOLTEK, affiche_programme: true }, { lecture: () => null }).image, REVOLTEK.image);
  // Le site ne la reprend pas par l'image de partage de la même publication.
  // (panel tour 19 : règle déplacée dans imagePartageInterdite, src/qualite-soirees.mjs, qui couvre aussi tout lien de reel)
  assert.match(lire('src/site.mjs'), /!imagePartageInterdite\(e\)/);
  assert.equal(imagePartageInterdite({ affiche_non_specifique: 'x', url: 'https://www.instagram.com/p/ABC/' }), true);
});

test("actus : « Voir la soirée » seulement vers la soirée du même lieu à la même date (Twiga ≠ Jimmy'z ; Bulldog relié sans affiche)", () => {
  const actus = JSON.parse(lire('contenus/actus.json')); const L = Array.isArray(actus) ? actus : actus.actus;
  const twiga = L.find((a) => /Twiga/.test(a.titre)), bull = L.find((a) => /New Year Party 2027 au Bulldog Pompei Pub :/.test(a.titre));
  assert.ok(twiga && bull);
  const jimmyz = { id: 'jimmy-z-monte-carlo-friday-night-dj-set-dj-karl-hannaberg-2026-12-18', nom: "Jimmy'z Monte-Carlo : Friday Night DJ set", lieu: "Jimmy'z Monte-Carlo", jour: '2026-12-18', debut: '2026-12-18T22:00:00.000Z', affiche: 'site/affiches/x.jpg' };
  const bulldog = { id: '2027-new-year-party-2026-12-31', nom: '2027 New Year Party', lieu: 'Bulldog Pompei', jour: '2026-12-31', debut: '2026-12-31T21:00:00.000Z' };
  const twigaFiche = { id: 'new-year-s-eve-etoile-dinner-show-2026-12-31', nom: "New Year's Eve : Étoile Dinner Show", lieu: 'Twiga Monte-Carlo', jour: '2026-12-31', debut: '2026-12-31T19:00:00.000Z' };
  assert.deepEqual(datesActuSoiree(twiga), ['2026-12-31']);
  assert.equal(soireeDeLActu(twiga, [jimmyz, bulldog]), null); // « Monte » et « Carlo » ne suffisent plus
  assert.equal(soireeDeLActu(twiga, [jimmyz, bulldog, twigaFiche])?.id, twigaFiche.id);
  assert.equal(soireeDeLActu(bull, [jimmyz, bulldog])?.id, bulldog.id); // même sans affiche
  assert.equal(soireeDeLActu(bull, [{ ...bulldog, jour: '2026-12-19', debut: '2026-12-19T21:00:00.000Z' }]), null); // autre date
  assert.equal(soireeDeLActu({ titre: 'Le Bulldog Pompei recrute', chapo: '' }, [bulldog]), null); // aucune date écrite
  assert.match(lire('src/site.mjs'), /const liee = soireeDeLActu\(a, soirees\)/);
});

test("/noel/ « Ailleurs en France » : jamais « avec une conso incluse » (pas d'alcool mis en avant), le prix reste", () => {
  assert.equal(sansPromesse('Soirée électro de Noël au Minotaure, 10 € avec une conso incluse.'), 'Soirée électro de Noël au Minotaure, 10 €.');
  assert.equal(sansPromesse('Entrée 8 € + 1 boisson.'), '');
  assert.equal(sansPromesse("Rim'K en concert au Mediator, un vendredi rap avant les fêtes"), "Rim'K en concert au Mediator, un vendredi rap avant les fêtes");
  assert.match(lire('src/site.mjs'), /accroche: sansStyleNonVerifie\(sansFraisAnnexes\(sansPromesse\(e\.accroche\)\), e\)/); // panel tour 31 : frais de table retirés aussi
});

test("organisateur non précisé : donnée fournie au site (« c'est toi ? »), jamais un nom deviné", () => {
  assert.equal(organisateurNonPrecise({ organisateur: '', instagram: '' }), true);
  assert.equal(organisateurNonPrecise({ organisateur: 'Reggae Lovers 06', instagram: '' }), false);
  assert.equal(organisateurNonPrecise({ organisateur: '', instagram: 'lantretechno' }), false);
  assert.equal(organisateurNonPrecise({ billetterieOrga: { url: 'https://shotgun.live/fr/venues/x' } }), false);
});

test("Programme de plusieurs jours (Gare Croisette – Week of Parties, 10/12) : il cite ses soirées sans être retiré", () => {
  const sem = { name: 'Gare Croisette – Week of Parties', venue: 'Gare Maritime de Cannes', start: '2026-12-10T17:00:00.000Z' };
  const cl = { name: 'California Love', venue: 'Gare Maritime de Cannes', start: '2026-12-12T21:00:00.000Z' };
  const txt = 'Du jeudi 10 au dimanche 13 décembre, la Gare Maritime de Cannes se transforme. Samedi, set « California Love » de 22 h à 4 h.';
  assert.equal(texteAutreSoiree(sem, txt, [sem, cl]), '');
  // la règle d'origine reste active sur un texte d'une seule soirée
  assert.match(texteAutreSoiree(sem, 'Samedi, set California Love de 22 h à 4 h.', [sem, cl]), /autre soirée du lieu/);
  // l'accroche de California Love nomme son propre lieu (« Gare Croisette »), pas la soirée « Gare Croisette – Week of Parties »
  const cl2 = { ...cl, venue: 'Gare Croisette' }, sem2 = { ...sem };
  assert.equal(texteAutreSoiree(cl2, 'Soirée gratuite dédiée aux hits urbains des années 90/2000 à la Gare Croisette.', [cl2, sem2]), '');
});

test("11/12/2026 : un genre de spectacle (« drag », « cabaret ») commun à deux soirées du même lieu n'efface pas l'accroche", () => {
  const fever = { name: 'LA FEVER – ÉDITION SINNERS', venue: 'Swing Nice', city: 'Nice', start: '2026-12-12T21:30:00.000Z', accroche: 'Show drag inspiré des 7 péchés capitaux et 10 commandements' };
  const legacy = { name: 'DRAG’S LEGACY – Maison CABARET', venue: 'Swing Nice', city: 'Nice', start: '2026-12-11T19:00:00.000Z', accroche: 'Show drag sans élimination, vote public' };
  assert.equal(texteAutreSoiree(fever, fever.accroche, [fever, legacy]), '');
});
