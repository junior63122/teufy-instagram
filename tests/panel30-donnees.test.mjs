// Panel tour 30, lot DONNÉES : prix gratuit et heure tirés du texte de la source (sans rien deviner), actus (renvois, slugs sans
// jugement, Nouvel An « chaque vendredi »), organisateur partenaire nommé dans le titre + badge, vitrine des partenaires, traductions,
// noms d'annuaire, Clubs & bars, journal du robot Instagram (affiche non téléchargeable, secours).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gratuitDuTexte, sansGratuitContredit, lieuSansGratuit, nettoyerSoirees, heureDouteuse } from '../src/qualite-soirees.mjs';
import { filtrerActus, sansPromesse } from '../src/filtre-agenda.mjs';
import { partenaireDuTitre, titreNomOfficiel } from '../src/organisateur-texte.mjs';
import { libelleSecours } from '../src/secours.mjs';
import {
  pourTests as P, actuSure, idsActu, aliasActus, sansRemplissage, creditPartenaire, orgaPartenaire, fusionnerPartenaires, partenaireVitrine,
  attrFr, nomLieuPropre, horsListeNuit, sansContradictionTete,
} from '../src/site.mjs';
import { TXT, TRAD_FIXES } from '../src/site-langues.mjs';
import { SORTIES } from '../src/site-contenus.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lireJ = (f) => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
P.chargerTraductions();

// --- 1. Prix et heure écrits dans le texte de la source ---------------------------------------------------------------------
test('panel30 1a : « Entrée libre » sans aucun prix connu → Gratuit ; jamais avec une condition, un prix écarté ou « prix non annoncé »', () => {
  const blackout = { source: 'web', name: 'BLACKOUT PARTY', price: null, offres: [], description: 'Réservation obligatoire au 04 94 27 08 55. Entrée libre, mais prépare ton énergie pour une nuit électrisante.' };
  assert.equal(gratuitDuTexte(blackout).price, 0);
  assert.equal(gratuitDuTexte({ ...blackout, description: "L'ambiance démarre à 23h59 avec entrée gratuite généralement proposée en début de nuit." }).price, null, 'gratuité sous condition');
  assert.equal(gratuitDuTexte({ ...blackout, description: "Entrée gratuite avant minuit." }).price, null);
  assert.equal(gratuitDuTexte({ ...blackout, description: "Le prix n'est pas annoncé. Le pub, entrée gratuite." }).price, null, 'le texte dit que le prix n\'est pas annoncé');
  assert.equal(gratuitDuTexte({ ...blackout, _prix_sans_source: 15 }).price, null, 'un prix payant a été écarté : contradiction, rien n\'est choisi');
  assert.equal(gratuitDuTexte({ ...blackout, description: 'Entrée gratuite. Prévente 10 € sur Shotgun.' }).price, null);
  assert.equal(gratuitDuTexte({ ...blackout, offres: [{ url: 'https://shotgun.live/events/x', prix: 12 }] }).price, null);
});

test('panel30 1b : données réelles : Blackout Party gratuite, Nouvel An ininterrompu à 21 h sans « Entrée gratuite » sous « Prix non communiqué »', () => {
  const ev = [...lireJ('evenements-web.json').evenements, ...(lireJ('evenements-manuels.json').evenements || [])];
  const out = nettoyerSoirees(ev);
  const b = out.find((e) => /blackout/i.test(e.name));
  if (b) assert.equal(b.price, 0, 'Blackout Party : « Entrée libre »');
  const n = out.find((e) => /ininterrompu/i.test(e.name));
  if (n) {
    assert.equal(n.price, null, 'gratuit jusqu\'à 2 h 30 puis 10 € (actu de L\'Antre) : jamais « Gratuit »');
    assert.equal(n.heure_inconnue, undefined); assert.equal(n.start, '2026-12-31T20:00:00.000Z', '« de 21 h » : 21 h à Paris');
    assert.doesNotMatch(sansGratuitContredit(n.description, n.price), /Entr[ée]e gratuite/);
  }
  const c = out.find((e) => /copains d.abord/i.test(e.name));
  if (c) assert.notEqual(c.price, 0, '« généralement en début de nuit » n\'est pas « Gratuit »');
  // Deux heures différentes écrites : rien n'est choisi.
  assert.equal(heureDouteuse({ source: 'web', name: 'x', start: '2026-12-31T17:00:00.000Z', description: 'Before de 21 h, puis after dès 5 h.' }).heure_inconnue, true);
});

test('panel30 1c : phrase « gratuit » qui contredit la fiche retirée ; gratuité sous condition gardée ; clause du lieu retirée', () => {
  const t = 'Le 31 décembre, L’Antre reste ouvert. Entrée gratuite, mais prépare‑toi à danser jusqu’à l’aube. Dress code libre.';
  assert.equal(sansGratuitContredit(t, null), 'Le 31 décembre, L’Antre reste ouvert. Dress code libre.');
  assert.equal(sansGratuitContredit(t, 15), 'Le 31 décembre, L’Antre reste ouvert. Dress code libre.');
  assert.equal(sansGratuitContredit(t, 0), t);
  assert.equal(sansGratuitContredit('Gratuit avant minuit, puis 10 €.', 10), 'Gratuit avant minuit, puis 10 €.');
  assert.equal(sansGratuitContredit("L'événement est gratuit jusqu'à 02h30, puis l'entrée passe à 10 €.", null), "L'événement est gratuit jusqu'à 02h30, puis l'entrée passe à 10 €.");
  assert.equal(lieuSansGratuit('Pub du Vieux-Nice qui se transforme en club la nuit, ambiance pop-rock, entrée gratuite.', null), 'Pub du Vieux-Nice qui se transforme en club la nuit, ambiance pop-rock.');
  assert.equal(lieuSansGratuit('Pub, entrée gratuite.', 0), 'Pub, entrée gratuite.');
  const site = readFileSync(path.join(ROOT, 'src', 'site.mjs'), 'utf8');
  assert.match(site, /x\.description = sansGratuitContredit\(x\.description, x\.prix\); x\.accroche = sansGratuitContredit\(x\.accroche, x\.prix\); x\.description = sansContradictionTete/);
  assert.match(site, /lieuSansGratuit\(L\.description, s\.prix\)/);
});

// --- 2. Actus --------------------------------------------------------------------------------------------------------------
const actusLues = () => lireJ('contenus/actus.json').map((a) => actuSure(a, {})).filter((a) => a.titre && a.paragraphes?.length)
  .sort((a, b) => String(b.date).localeCompare(String(a.date))).map((a) => ({ ...a, ...idsActu(a) }));

test('panel30 2a : Nouvel An « chaque vendredi et samedi » sans le 31 écarté ; l\'actu Alonzo revient ; chaque adresse écartée renvoie quelque part', () => {
  const lues = actusLues(), r = filtrerActus(lues, { retirees: [], now: new Date('2026-12-09T20:00:00Z') });
  const naya = r.ecartees.find((x) => /Naya Cannes lance/.test(x.titre));
  assert.ok(naya && /chaque week-end/.test(naya.raison), 'actu contradictoire écartée');
  assert.ok(r.actus.some((a) => /Alonzo/.test(a.titre)), 'actu Alonzo gardée (elle était en 404)');
  assert.ok(!r.actus.some((a) => /chaque vendredi et samedi/.test(`${a.titre} ${a.chapo}`) && /new year|nouvel an/i.test(a.titre)));
  const alias = aliasActus(lues, r), gardees = new Set(r.actus.map((a) => a.id));
  for (const a of lues) assert.ok(gardees.has(a.id) || alias.has(a.id), `adresse ${a.id} sans page ni renvoi`);
  for (const [k, v] of alias) { assert.ok(!gardees.has(k)); assert.ok(v === '' || gardees.has(v), `renvoi de ${k} vers une actu absente`); }
  // Un doublon renvoie vers l'actu gardée.
  const d = r.ecartees.find((x) => x.raison === 'doublon');
  if (d) assert.ok(gardees.has(alias.get(d.id)));
  // Le Mama Claus (« Le 31 décembre… tandis que chaque vendredi ») reste : la date du 31 est écrite.
  const brutes = filtrerActus([{ id: 'a', type: 'annonce', titre: 'Nouvel An au club', chapo: 'Le 31 décembre, soirée spéciale, tandis que chaque vendredi et samedi des DJ sets animent les lieux.', paragraphes: ['Soirée DJ de minuit à 5 h.'], date: '2026-12-08' }]);
  assert.equal(brutes.actus.length, 1);
});

test('panel30 2b : adresses d\'actus sans jugement (xxl, plus grande, exceptionnelle), l\'ancienne renvoie vers la nouvelle', () => {
  const lues = actusLues(), r = filtrerActus(lues, { retirees: [], now: new Date('2026-12-09T20:00:00Z') });
  for (const a of r.actus) assert.doesNotMatch(a.id, /(?:^|-)(?:xxl|plus-grande|exceptionne\w*|incontournable|mythique|legendaire)(?:-|$)/, a.id);
  const alias = aliasActus(lues, r);
  const x = [...alias].find(([k]) => /festival-techno-xxl/.test(k));
  assert.ok(x && r.actus.some((a) => a.id === x[1]) && !/xxl/.test(x[1]), 'ancienne adresse « xxl » → une actu gardée, sans « xxl »');
  // 09/12 : « passe en XXL » et « avec un format XXL, trois scènes » ne laissent pas de phrase cassée.
  assert.equal(sansRemplissage('Multi Prizme II passe en XXL le 13 février 2027'), 'Multi Prizme II : le 13 février 2027');
  assert.equal(sansRemplissage('Le festival revient le 13 février 2027 avec un format XXL, trois scènes et un line-up inédit.'), 'Le festival revient le 13 février 2027 avec trois scènes et un line-up inédit.');
  assert.deepEqual(idsActu({ titre: 'Rien à juger', titreOrigine: 'Rien à juger', date: '2026-12-01' }), { id: 'rien-a-juger-2026-12-01' });
  const site = readFileSync(path.join(ROOT, 'src', 'site.mjs'), 'utf8');
  assert.match(site, /ALIAS_ACTUS = aliasActus\(actusLues, triActus\)/);
  assert.doesNotMatch(site, /!actus\.some\(\(a\) => a\.id === x\.name\)\) rmSync/, 'une adresse d\'actu n\'est plus supprimée');
});

test('panel30 2c : jugements restants retirés (« la référence écossaise », « a fait vibrer les foules », « promet un format »)', () => {
  assert.equal(sansRemplissage('Pour cette date, la référence écossaise Mungo’s Hi Fi viendra faire résonner ses sélections.'), 'Pour cette date, Mungo’s Hi Fi viendra faire résonner ses sélections.');
  assert.equal(sansRemplissage('SOLOMUN a déjà fait vibrer les foules à Paris et Berlin.'), 'SOLOMUN a déjà joué à Paris et Berlin.');
  assert.equal(sansRemplissage('Le collectif promet un format club de 20h à 02h.'), 'Le collectif propose un format club de 20h à 02h.');
});

// --- 3. Organisateur partenaire ---------------------------------------------------------------------------------------------
const verifie = (c) => (['je_dis_techno_nice', 'pandaevents06', 'kosma.liveclub'].includes(c) ? { compte: c, nom: '' } : null);
const PART = [{ instagram: 'je_dis_techno_nice', nom: 'Je Dis Techno' }, { instagram: 'pandaevents06', nom: 'Panda Events' }, { instagram: 'bliss.evenement', nom: 'Bliss' }];

test('panel30 3a : « Je-Dis-Techno » à L\'Antre créditée au collectif partenaire (compte vérifié), pas au lieu', () => {
  const e = { name: 'L’Antre – Hard Techno / Rave – Je-Dis-Techno', venue: "L'Antre" };
  assert.deepEqual(partenaireDuTitre(e.name, PART, { verifie, lieu: e.venue }), { organisateur: 'Je Dis Techno', instagram: 'je_dis_techno_nice' });
  assert.deepEqual(creditPartenaire(e, { organisateur: 'L’Antre', instagram: 'lantretechno' }, { partenaires: PART, verifie }), { organisateur: 'Je Dis Techno', instagram: 'je_dis_techno_nice' });
  // Un organisateur écrit (autre que le lieu) n'est jamais remplacé.
  assert.deepEqual(creditPartenaire(e, { organisateur: 'Reggae Lovers 06', instagram: '' }, { partenaires: PART, verifie }), { organisateur: 'Reggae Lovers 06', instagram: '' });
  // Deux partenaires nommés : rien n'est choisi ; compte non vérifié ou nom trop court : rien.
  assert.equal(partenaireDuTitre('Je Dis Techno x Panda Events', PART, { verifie }), null);
  assert.equal(partenaireDuTitre('Bliss Night', PART, { verifie: () => ({}) }), null);
  assert.equal(partenaireDuTitre('Je Dis Techno', PART, { verifie: () => null }), null);
  assert.equal(titreNomOfficiel('Je-Dis-Techno', 'Je Dis Techno'), 'Je Dis Techno');
  assert.equal(titreNomOfficiel('Nouvel An : Je Dis Techno + After', 'Je Dis Techno'), 'Nouvel An : Je Dis Techno + After');
  // Données réelles : le collectif est bien un partenaire suivi et vérifié.
  assert.ok(lireJ('contenus/partenaires-comptes.json').comptes.some((c) => c.instagram === 'je_dis_techno_nice'));
  assert.equal(lireJ('contenus/comptes-verifies.json').je_dis_techno_nice?.ok, true);
});

test('panel30 3b : badge « Partenaire » sur la carte « Organisé par » d\'un organisateur partenaire (6 langues)', () => {
  for (const lang of ['fr', 'en', 'ar']) {
    const tr = (x) => P.trad(lang, x);
    const html = P.carteOrga({ organisateur: 'Je Dis Techno', instagram: 'je_dis_techno_nice', lieu: "L'Antre" }, { t: TXT[lang], tr, lang });
    assert.match(html, /class="fiche-prix[ "]/, lang); // panel tour 32 : + badge-partenaire
    if (lang === 'fr') assert.match(html, /Organisateur partenaire de Teufy/);
    const sans = P.carteOrga({ organisateur: 'Inconnu', instagram: 'compte_inconnu_x', lieu: 'Ailleurs' }, { t: TXT[lang], tr, lang });
    assert.doesNotMatch(sans, /fiche-prix/, lang);
  }
  assert.equal(orgaPartenaire({ instagram: 'je_dis_techno_nice' }), true);
  assert.equal(orgaPartenaire({ instagram: '' }, { partenaire: true }), true);
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.ok(TRAD_FIXES['Organisateur partenaire de Teufy : ça ne change ni le classement ni les informations affichées.'][l], l);
});

// --- 4. Vitrine des partenaires ---------------------------------------------------------------------------------------------
function vitrineReelle() {
  const Pl = lireJ('contenus/partenaires.json'), infos = lireJ('contenus/partenaires-infos.json'), C = lireJ('contenus/partenaires-comptes.json').comptes;
  const logos = Pl.liste.map((x) => { const i = infos[x.fichier] || {}; const f = i.fiche && !i.fiche.inconnu ? i.fiche : null; return { ...x, nom: x.nom || i.nom || '', ...(f || {}), instagram: x.instagram || f?.instagram || '' }; });
  const comptes = C.map((c) => { const i = infos[`ig:${c.instagram}`] || {}; const pr = i.profil || {}; const f = i.fiche && !i.fiche.inconnu ? i.fiche : null; return { fichier: pr.fichier || '', nom: c.nom || pr.nom || c.instagram, instagram: c.instagram, ...(f || {}), site: f?.site || pr.site || '', suivi: true }; });
  return fusionnerPartenaires(logos, comptes).filter((x) => x.categorie !== 'personne').map(partenaireVitrine).filter(Boolean);
}
test('panel30 4 : vitrine sans noms seuls, sans Makora (Avignon), Bull-Dog en Pub, Naya Cannes marqué « Service »', () => {
  const v = vitrineReelle();
  for (const x of v) assert.ok(x.ville || x.instagram || /^https?:/.test(x.site || ''), `${x.nom} : ni ville ni lien`);
  for (const n of ['Louis Albert', 'EVENJOY', 'MAAT CLUB', 'Art & Drink', 'Makora']) assert.ok(!v.some((x) => x.nom === n), n);
  assert.equal(v.find((x) => /bull-?dog/i.test(x.nom))?.categorie, 'pub');
  const naya = v.filter((x) => /^naya/i.test(x.nom));
  for (const x of naya) assert.ok(SORTIES.categories[x.categorie], `${x.nom} : catégorie affichée`);
  assert.ok(naya.every((x) => x.categorie === 'club' || x.categorie === 'service'));
  assert.equal(SORTIES.categories.service, 'Service'); assert.equal(SORTIES.categories.pub, 'Pub');
  assert.equal(P.trad('zh', 'Service'), '服务');
  assert.equal(partenaireVitrine({ nom: 'Makora', fichier: 'x.jpg', ville: 'Avignon', instagram: 'makora.music' }), null);
});

// --- 5. Traductions --------------------------------------------------------------------------------------------------------
test('panel30 5 : texte resté en français marqué lang="fr" (et de gauche à droite en arabe) ; accroche de carte = clé de la description', () => {
  P.trad('ar', 'Phrase test panel trente jamais traduite.'); P.trad('en', 'Phrase test panel trente jamais traduite.');
  assert.equal(attrFr('ar', 'Phrase test panel trente jamais traduite.'), ' lang="fr" dir="ltr"');
  assert.equal(attrFr('en', 'Phrase test panel trente jamais traduite.'), ' lang="fr"');
  assert.equal(attrFr('fr', 'Phrase test panel trente jamais traduite.'), '');
  const site = readFileSync(path.join(ROOT, 'src', 'site.mjs'), 'utf8');
  assert.match(site, /class="accroche"\$\{attrFr\(lang, s\.accroche \|\| ph\) \|\| attrFr\(lang, s\.accroche \|\| s\.description\)\}/); // panel tour 31 : phrase de la description traduite à part
  // Six lieux du Var (cinq phrases) traduits en chinois ; description du Nouvel An ininterrompu dans les 5 langues.
  const C = lireJ('contenus/traductions.json');
  for (const fr of ['Bar de plage proposant soirées DJ, ambiance détendue au bord de l’eau.', 'Bar à l’atmosphère « boho » et musique électro‑pop.', 'Beach club animé, musique électro‑dance en soirée.', 'Beach club avec vue mer, playlist reggae‑chill.', 'Rooftop avec ambiance chic, ouvert en soirée d’été.'])
    assert.match(C[`zh|${h(fr)}`] || '', /[㐀-鿿]/, fr);
  const ev = nettoyerSoirees(lireJ('evenements-web.json').evenements).find((e) => /ininterrompu/i.test(e.name));
  if (!ev) return; // la soirée a quitté les données : rien à vérifier
  const nye = sansContradictionTete(sansGratuitContredit(sansPromesse(ev.description), ev.price), { prix: ev.price, debut: ev.start, offres: [] });
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) { assert.ok(C[`${l}|${h(nye)}`], l); assert.doesNotMatch(C[`${l}|${h(nye)}`], /gratuit|free|gratis/i, 'jamais « entrée gratuite » traduit'); }
});

// --- 6. Noms d'annuaire, Clubs & bars ----------------------------------------------------------------------------------------
test('panel30 6a : « Fleur de Sel Outils Avis   Crêperies » → « Fleur de Sel » ; un vrai nom n\'est pas touché', () => {
  assert.equal(nomLieuPropre('Fleur de Sel Outils Avis   Crêperies'), 'Fleur de Sel');
  assert.equal(nomLieuPropre('Chez Pipo Photos Itinéraire'), 'Chez Pipo');
  for (const n of ['Le Menu', 'Avis', 'Socca d\'Or', 'Bull-Dog Pub Pompei']) assert.equal(nomLieuPropre(n), n);
  const site = readFileSync(path.join(ROOT, 'src', 'site.mjs'), 'utf8');
  assert.match(site, /\.lieux \|\| \[\]\)\.map\(\(x\) => \(x\?\.nom && nomLieuPropre\(x\.nom\)/);
});

test('panel30 6b : Au Bureau (centre commercial) et Le Cigalon (midi seulement l\'hiver) hors de Clubs & bars sans soirée ; un bar sans horaires reste', () => {
  const D = lireJ('contenus/lieux-details.json'), dec = new Date('2026-12-09T20:00:00Z'), juil = new Date('2026-07-10T20:00:00Z');
  const bureau = { type: 'pub', description: 'Pub-brasserie de la chaîne Au Bureau situé dans le centre commercial Polygone Riviera.', details: D['au-bureau-polygone-riviera-cagnes-sur-mer'] };
  const cigalon = { type: 'beach-club', saison: { de: '04-01', a: '10-15' }, details: D['le-cigalon-plage-cagnes-sur-mer'] };
  assert.equal(horsListeNuit(bureau, dec), true); assert.equal(horsListeNuit(cigalon, dec), true);
  assert.equal(horsListeNuit({ ...bureau, soirees: ['x'] }, dec), false, 'une soirée annoncée : le lieu reste');
  assert.equal(horsListeNuit({ ...bureau, partenaire: true }, dec), false);
  assert.equal(horsListeNuit({ type: 'bar', details: { horaires: '' } }, dec), false, 'sans horaires connus : rien n\'est deviné');
  assert.equal(horsListeNuit({ type: 'club', details: { horaires: 'lun 12h-15h' } }, dec), false);
  assert.equal(horsListeNuit({ ...bureau, details: { horaires: 'jeu–sam 18h–2h' } }, juil), false, 'horaires de nuit relevés : le lieu reste');
});

// --- 7. Robot Instagram : journal --------------------------------------------------------------------------------------------
test('panel30 7a : secours sans variante écrit « guide », jamais « guide undefined »', () => {
  assert.equal(libelleSecours({ type: 'guide' }), 'guide');
  assert.equal(libelleSecours({ type: 'bonplan', variante: 'petits-prix' }), 'bonplan petits-prix');
  assert.equal(libelleSecours({}), 'format de secours');
  const run = readFileSync(path.join(ROOT, 'src', 'run.mjs'), 'utf8');
  assert.doesNotMatch(run, /secours \$\{sl\.type\} \$\{sl\.variante\}/);
});

test('panel30 7b : affiche refusée (403) : une ligne de journal dit pourquoi la soirée sort du carrousel', async () => {
  const srv = createServer((q, r) => { r.statusCode = 403; r.end('interdit'); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const port = srv.address().port;
  const dir = mkdtempSync(path.join(os.tmpdir(), 'panel30-'));
  const entree = path.join(dir, 'entree.json');
  writeFileSync(entree, JSON.stringify({ minimum: 1, soirees: [{ id: 'test-403', nom: 'Soirée test 403', image: `http://127.0.0.1:${port}/affiche.jpg` }] }));
  const sortie = await new Promise((ok) => {
    const p = spawn(process.execPath, [path.join(ROOT, 'studio', 'scripts', 'affiches.mjs'), entree, path.join(dir, 'out')], { env: { ...process.env, GEMINI_API_KEY: '', GROQ_API_KEY: '', TEUFY_IA_MANUEL: '1' } });
    let o = ''; p.stdout.on('data', (d) => { o += d; }); p.stderr.on('data', (d) => { o += d; }); p.on('close', (code) => ok({ o, code }));
  });
  srv.close();
  assert.match(sortie.o, /Affiche « Soirée test 403 » non téléchargeable \(HTTP 403 sur 127\.0\.0\.1\) : soirée retirée du carrousel\./);
  assert.equal(sortie.code, 3, 'carrousel annulé (aucune affiche)');
});
