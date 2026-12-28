// Veille du 28/12/2026. Le 27/12, la boucle d'urgence du comité marketing (personnages simulés) a présenté 36 fois le post libre
// « 8 sorties qu'on valide », refusé chaque fois pour les mêmes phrases absentes des fiches (« réveillon géant », « Promenade des
// Anglais », « 2 salles ouvertes », « La plus attendue », #dancehall) : 1 894 appels à Claude Haiku, plafond mensuel atteint, aucun
// post. La boucle continue tant que rien n'est validé (règle du directeur), mais ne représente jamais un post déjà refusé et retire
// sans IA les phrases refusées plusieurs fois. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { retirerPhrasesVisees, phrasesVisees, refusDuJour, empreintePost, correctionsDuComite } from '../src/equipe-robot.mjs';

const LEGENDE = `Plusieurs dates, plusieurs ambiances.
Du rooftop au club, voilà nos coups de cœur du 31 décembre au 2 janvier.
- Soirées à Nice, Monaco, Mandelieu-la-Napoule et Cannes du 31 décembre au 2 janvier

- La plus attendue : Cerrone X Jimmy'Z MC - New Year's Eve.

→ Jeu 31 · Cerrone X Jimmy'Z MC - New Year's Eve · Jimmy’z, Monaco · 22h00 · 55 €
@jimmyzmc @cerroneofficial
→ Jeu 31 · Le nouvel an des Frenchy · Salons VIP Est – Stade Allianz Riviera, Nice · 19h30
Célèbre le réveillon du 31 décembre dans les salons VIP de l'Allianz Riviera. @frenchy_prod @aperodesfrenchy
→ Jeu 31 · NEW YEAR HIGH CLUB · High Club, Nice · 23h00 · 40 €
Le réveillon géant du High Club sur la Promenade des Anglais avec 2 salles ouvertes. @highclubnice
→ Sam 2 · LE CRIME TICKETS HIGH CLUB · High Club, Nice · minuit · 25 €
@highclubnice

Tu sors où du 31 décembre au 2 janvier ? Enregistre le post pour ne pas oublier.

- L'agenda complet, jour par jour : teufyparty.com

#TeufyParty #cannes #dancehall #nightclub`;

// Refus réels du 27/12 (texte abrégé de equipe/comites/2026-12-27-libre--choix2.json).
const REFUS = {
  decision: 'refuse',
  faits: { erreurs: [
    "Intro de la légende : « Du rooftop au club » annonce un rooftop qu'aucune fiche ne mentionne.",
    "Hashtag #dancehall : ce style n'apparaît dans aucune fiche, donc style non sourcé.",
    "Soirée 5 (NEW YEAR HIGH CLUB) : « réveillon géant », « sur la Promenade des Anglais » et « avec 2 salles ouvertes » ne figurent pas dans la fiche (qui indique seulement le lieu « High Club, Nice »).",
    "Soirée 8 (LE CRIME) : la légende indique « minuit » alors que la fiche indique 23:59.",
  ] },
  redaction: { corrections: ['Retirer « La plus attendue », promesse absente de la fiche.', 'Garder #cannes, retirer #dancehall.'] },
};

test('phrases visées : les citations de la légende, pas celles de la fiche ; hashtag retiré seulement si la proposition le dit', () => {
  const pv = phrasesVisees(correctionsDuComite(REFUS, 20));
  for (const q of ['du rooftop au club', 'reveillon geant', 'sur la promenade des anglais', 'avec 2 salles ouvertes', 'minuit', 'la plus attendue']) assert.ok(pv.phrases.includes(q), q);
  assert.ok(!pv.phrases.includes('high club, nice'), 'le lieu cité depuis la fiche n est pas une phrase à retirer');
  assert.deepEqual(pv.hashtags, ['dancehall']);
});

test('retrait sans IA : phrases refusées retirées, rien ajouté, soirées, lieux, mentions et lien gardés', () => {
  const l = retirerPhrasesVisees(LEGENDE, correctionsDuComite(REFUS, 20));
  assert.ok(l);
  assert.doesNotMatch(l, /rooftop|géant|Promenade des Anglais|2 salles|La plus attendue|minuit|#dancehall/i, l);
  assert.match(l, /→ Jeu 31 · NEW YEAR HIGH CLUB · High Club, Nice · 23h00 · 40 €\n@highclubnice/);
  assert.match(l, /→ Sam 2 · LE CRIME TICKETS HIGH CLUB · High Club, Nice · 25 €/);
  assert.match(l, /@frenchy_prod @aperodesfrenchy/);
  assert.match(l, /teufyparty\.com/);
  assert.match(l, /#TeufyParty #cannes #nightclub$/);
  const mots = (t) => new Set(t.toLowerCase().match(/[\p{L}\p{N}@#']+/gu));
  const avant = mots(LEGENDE); for (const m of mots(l)) assert.ok(avant.has(m), `mot ajouté : ${m}`);
  assert.equal(retirerPhrasesVisees(LEGENDE, ['Accroche plus directe']), null, 'aucune citation : rien à retirer sans IA');
  assert.equal(retirerPhrasesVisees('', correctionsDuComite(REFUS, 20)), null);
});

test('« apero » cité ne touche pas la mention @aperodesfrenchy ; une citation courte en double n est pas retirée', () => {
  const l = retirerPhrasesVisees(LEGENDE, [], { phrases: ['apero', '55'] });
  assert.equal(l, null);
  assert.equal(retirerPhrasesVisees('Ven · A · Lieu · 20h · 25 €\n→ Sam · B · Lieu · 21h · 25 €\nTexte de plus pour la longueur.', ['Retirer « 25 € »']), null);
});

test('cas du 27/12 rejoué : le même post refusé n est jamais représenté, les phrases refusées deux fois sont retirées', () => {
  const dossier = mkdtempSync(path.join(tmpdir(), 'comites-'));
  const post = { id: 'libre', titre: "8 sorties qu'on valide", type: 'incontournables', variante: 'commercial', legende: LEGENDE };
  // Deux refus du même post (deux passages), archivés comme le fait archiverComite.
  writeFileSync(path.join(dossier, '2026-12-27-libre.json'), JSON.stringify([{ post, ...REFUS }]));
  writeFileSync(path.join(dossier, '2026-12-27-libre--choix2.json'), JSON.stringify([{ post: { ...post, id: 'libre--choix2', legende: LEGENDE.replace('Plusieurs dates, plusieurs ambiances.', 'Le 31 approche.') }, ...REFUS }]));
  writeFileSync(path.join(dossier, '2026-12-27-autre.json'), JSON.stringify([{ post: { ...post, legende: 'autre' }, ...REFUS }]));
  const m = refusDuJour({ jour: '2026-12-27', id: 'libre--choix7', dossier });
  assert.equal(m.empreintes.size, 2, 'seulement les refus de ce créneau');
  assert.ok(m.empreintes.has(empreintePost(post)));
  assert.ok(m.empreintes.has(empreintePost({ ...post, legende: `${LEGENDE}  `.replace(/\n/g, '\n ') })), 'empreinte insensible aux espaces');
  assert.ok(m.recurrentes.phrases.includes('reveillon geant'));
  assert.ok(!m.recurrentes.phrases.includes('high club, nice'));
  // Le « post prévu refait » du 27/12 : nouvelle intro, mêmes phrases refusées. Sans IA, elles partent avant la présentation.
  const refait = LEGENDE.replace('Plusieurs dates, plusieurs ambiances.', 'Ton groupe hésite encore.');
  const l = retirerPhrasesVisees(refait, [], m.recurrentes);
  assert.ok(l && !/géant|Promenade|2 salles|La plus attendue|rooftop|#dancehall/i.test(l), l);
  assert.ok(!m.empreintes.has(empreintePost({ ...post, legende: l })));
});

test('boucle d urgence : mémoire des refus, retrait sans IA avant l IA, jamais deux fois le même post, autre liste du même type', () => {
  const src = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const fn = src.slice(src.indexOf('async function choisirParComite'), src.indexOf('async function prepareSecours'));
  assert.match(fn, /refusDuJour\(\{ jour: jourComite, id \}\)/);
  assert.match(fn, /memoire\.empreintes\.has\(e\) \|\| presentes\.has\(e\)/);
  assert.match(fn, /retirerPhrasesVisees\(c\.pub\.legende, r\.corrections, memoire\.recurrentes\) \|\| await reviserLegende/);
  // Chaque post ajouté à la boucle passe par assainir (aucun push direct dans nouveaux).
  const pushs = fn.match(/nouveaux\.push\([^)]*\)/g) || [];
  assert.ok(pushs.length >= 3);
  for (const p of pushs) assert.equal(p, 'nouveaux.push(n)', p);
  assert.match(fn, /secoursPossibles\(j\.slot, dejaAutres\)/);
  assert.match(fn, /!echoues\.has\(libelleSecours\(sl\)\)/, 'un format en échec n est pas refait à chaque tour');
  // La règle du directeur reste : pas de limite de tours.
  assert.match(fn, /!res\.gagnant && Date\.now\(\) < finPassage/);
  assert.doesNotMatch(src, /urgence_tours|max_tours/);
  assert.ok(readdirSync(new URL('.', import.meta.url)).includes('urgence-comite.test.mjs'));
});
