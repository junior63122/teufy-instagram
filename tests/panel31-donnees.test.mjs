// Panel tour 31, lot DONNÉES : affiches (nom écrit avec ø), fiches partenaires sans « Envoie-la », page Noël (X-Mas, Santa),
// Toulon jamais « Toulouse » dans les traductions, villes en chinois et en arabe, actus (slugs coupés sur un mot, Nouvel An sans
// date), remplissage des fiches, frais de table, titres (Kosma, La Spicy), vitrine des partenaires, adresses traduites.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filtrerActus, nouvelAnSansDate } from '../src/filtre-agenda.mjs';
import { sansFraisAnnexes } from '../src/qualite-soirees.mjs';
import {
  pourTests as P, jugerAffiche, lienEnvoieAffiche, RE_NOEL, villesFideles, villeLangue, VILLES_LOCALES, idsActu, slugAuMot, aliasActus,
  actuSure, lienOrganisateur, titreFiche, fusionnerPartenaires, ordreVitrine, ALIAS_PAGES_LANGUE, TYPES_LIEU_TRAD, attrFr,
} from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => readFileSync(path.join(ROOT, f), 'utf8');

test('panel31 1a : affiche lue « DïDJÖK » pour la soirée « DÏDJØK » (ø) : reconnue comme la sienne', () => {
  const e = { name: 'DÏDJØK', start: '2026-12-19T22:00:00+01:00', venue: "L'Antre", city: 'Nice' };
  assert.equal(jugerAffiche(e, { titre: '', dates: ['2026-12-19'], artistes: ['DïDJÖK'], lieu: "L'ANTRE" }), true);
  // Une autre date reste refusée.
  assert.equal(jugerAffiche(e, { titre: '', dates: ['2026-12-05'], artistes: ['DïDJÖK'], lieu: "L'ANTRE" }), false);
});

test('panel31 1b : fiche d\'un organisateur partenaire : jamais « Tu as l\'affiche ? Envoie-la »', () => {
  const s = { nom: 'Je Dis Techno', jour: '2026-12-10', ville: 'Nice', instagram: 'je_dis_techno_nice' };
  const part = [{ instagram: 'je_dis_techno_nice' }];
  assert.equal(lienEnvoieAffiche(s, { partenaires: part }), '');
  assert.equal(lienEnvoieAffiche({ ...s, instagram: '' }, { L: { partenaire: true }, partenaires: [] }), '', 'lieu partenaire');
  assert.match(lienEnvoieAffiche({ ...s, instagram: 'autre_compte' }, { partenaires: part }), /envoie-affiche/);
});

test('panel31 2 : /noel/ reconnaît X-Mas, x mas, Santa', () => {
  for (const n of ['X-Mas Party by Nightcore', 'XMAS ELECTRO', 'soirée x mas', "Santa's House Party", 'Les Bonnes Franquettes - Christmas', 'La Sauvagerie de Noël']) assert.ok(RE_NOEL.test(n), n);
  for (const n of ['Masquerade', 'Santana tribute', 'Xmasterclass', 'Samedi techno']) assert.ok(!RE_NOEL.test(n), n);
  assert.match(lire('src/site.mjs'), /garde: \(x\) => RE_NOEL\.test\(x\.nom\)/);
});

test('panel31 3 : Toulon jamais traduit « Toulouse » ; villes de la zone en chinois et en arabe', () => {
  const fr = 'Club gay historique du centre-ville de Toulon.';
  assert.equal(villesFideles('zh', fr, '图卢兹市中心的历史同性恋俱乐部'), '土伦市中心的历史同性恋俱乐部');
  assert.equal(villesFideles('ar', fr, 'نادٍ تاريخي في وسط تولوز'), 'نادٍ تاريخي في وسط تولون');
  assert.equal(villesFideles('it', fr, 'Club storico del centro di Tolosa'), 'Club storico del centro di Tolone');
  assert.equal(villesFideles('es', fr, 'Club histórico del centro de Tolosa'), 'Club histórico del centro de Tolón');
  assert.equal(villesFideles('en', fr, 'Historic club in Toulouse city centre'), 'Historic club in Toulon city centre');
  // Le texte parle vraiment de Toulouse : rien ne change.
  assert.equal(villesFideles('zh', 'Soirée à Toulouse', '图卢兹的派对'), '图卢兹的派对');
  assert.match(lire('src/site.mjs'), /if \(v\) v = villesFideles\(lang, x, v\)/);
  assert.equal(villeLangue('NICE', TXT.ar, 'ar'), 'نيس');
  assert.equal(villeLangue('Saint-Laurent-du-Var', null, 'ar'), 'سان لوران دو فار');
  assert.equal(villeLangue('Six-Fours-les-Plages', null, 'ar'), 'سيس فور لي بلاج');
  assert.equal(villeLangue('Toulon', null, 'zh'), '土伦');
  assert.equal(villeLangue('Saint-Laurent-du-Var', null, 'en'), 'Saint-Laurent-du-Var');
  for (const l of ['zh', 'ar']) for (const [k, v] of Object.entries(VILLES_LOCALES[l])) assert.doesNotMatch(v, /[a-z]/i, `${l} ${k}`);
  assert.equal(VILLES_LOCALES.zh.toulon, TXT.zh.villes.toulon); assert.equal(VILLES_LOCALES.ar.toulon, TXT.ar.villes.toulon);
  assert.match(lire('src/site.mjs'), /<h2>\$\{esc\(villeLangue\(v, null, lang\)\)\}<\/h2>/);
});

test('panel31 4a : adresse d\'actu coupée sur un mot entier ; l\'adresse coupée en plein mot renvoie vers la nouvelle', () => {
  const a = { titre: 'New Year Party 2027 au Bulldog Pompei Pub : soirée du 31 décembre et plus encore', date: '2026-12-03' };
  const ids = idsActu(a);
  assert.equal(ids.id, 'new-year-party-2027-au-bulldog-pompei-pub-soiree-du-31-2026-12-03');
  assert.ok(ids.anciens.includes('new-year-party-2027-au-bulldog-pompei-pub-soiree-du-31-decem-2026-12-03'));
  assert.equal(slugAuMot('court titre'), 'court-titre');
  const lues = [{ ...a, ...ids }], m = aliasActus(lues, { actus: lues, ecartees: [] });
  assert.equal(m.get('new-year-party-2027-au-bulldog-pompei-pub-soiree-du-31-decem-2026-12-03'), ids.id);
  // Toutes les actus du fichier : adresse sans mot coupé (aucune ne finit par un morceau de mot connu).
  for (const x of JSON.parse(lire('contenus/actus.json')).map((y) => actuSure(y, {}))) {
    const { id } = idsActu(x), mots = id.replace(/-\d{4}-\d{2}-\d{2}$/, '').split('-'), plein = x.titre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' et ').split(/[^a-z0-9]+/).filter(Boolean);
    assert.ok(plein.includes(mots[mots.length - 1]), `${id} coupé en plein mot`);
  }
});

test('panel31 4b : actu qui annonce une date précise (11/12) : pas de « Nouvel An » sans date dans le résumé', () => {
  const naya = JSON.parse(lire('contenus/actus.json')).find((x) => /Alonzo/.test(x.titre));
  const r = nouvelAnSansDate(naya);
  assert.equal(r.titre, 'Naya Club Cannes : retour d’Alonzo');
  assert.doesNotMatch(`${r.titre} ${r.chapo} ${r.paragraphes.join(' ')}`, /nouvel an/i);
  assert.match(r.chapo, /11 décembre/);
  const f = filtrerActus([{ id: 'x', type: 'annonce', ...naya }]);
  assert.equal(f.actus.length, 1); assert.doesNotMatch(JSON.stringify(f.actus[0]), /Nouvel An/);
  // Le 31 écrit, ou aucune autre date : rien ne change.
  assert.equal(nouvelAnSansDate({ titre: 'Nouvel An au club', chapo: 'Le 31 décembre, DJ set.', paragraphes: [] }), false);
  assert.equal(nouvelAnSansDate({ titre: 'Le réveillon du club', chapo: 'Soirée de minuit à 5 h.', paragraphes: [] }), false);
  // Le titre ne parle que du Nouvel An, la seule date est autre : actu écartée.
  assert.equal(nouvelAnSansDate({ titre: 'Soirée du Nouvel An', chapo: 'Le 12 décembre au club.', paragraphes: [] }), null);
});

test('panel31 5a : fiches sans remplissage, sans étiquette « Au programme de » sous la carte du lieu', () => {
  const site = lire('src/site.mjs');
  assert.doesNotMatch(site, /Ajoute-la à ton agenda, envoie-la à tes potes/);
  const h = lienOrganisateur({ t: TXT.fr, s: { nom: 'Bazr', lieu: 'Urban Lab', ville: 'Nice', jour: '2026-12-12' } });
  assert.doesNotMatch(h, /Au programme/); assert.match(h, /Tu organises cette soirée \?/);
  assert.match(lienOrganisateur({ t: TXT.fr, s: { nom: 'X', lieu: '', ville: 'Nice' } }), /Organisateur non précisé/);
});

test('panel31 5b : « booking fee de 150 € » jamais écrit (ce n\'est pas le prix d\'entrée)', () => {
  const t = "Le vendredi 18 décembre, Jimmy'z Monte‑Carlo accueille le DJ Karl Hannaberg. La soirée commence à 22h et se termine à 3h, avec un booking fee de 150 €. L'ambiance est club.";
  const r = sansFraisAnnexes(t);
  assert.doesNotMatch(r, /150|booking/); assert.match(r, /se termine à 3h\. L'ambiance est club\./);
  assert.equal(sansFraisAnnexes('Entrée 20 €. Minimum de consommation de 300 € par table.'), 'Entrée 20 €.');
  assert.equal(sansFraisAnnexes('Entrée 15 € sur Shotgun.'), 'Entrée 15 € sur Shotgun.');
});

test('panel31 5c : titres français : NYE → Nouvel An, « at <lieu> » retiré, « 100 % »', () => {
  assert.equal(titreFiche({ nom: 'AFTER NYE 2027 – Hard Techno at Kosma Club', lieu: 'Le Kosma' }).titre, 'After du Nouvel An 2027 – Hard Techno');
  assert.equal(titreFiche({ nom: 'La Spicy — 100% Shatta', lieu: 'Boka Club' }).titre, 'La Spicy — 100 % Shatta');
  assert.equal(titreFiche({ nom: 'Dinner at Twiga', lieu: 'Le Bar' }).titre, 'Dinner at Twiga'); // pas le lieu : gardé
  assert.match(titreFiche({ nom: 'AFTER NYE 2027 – Hard Techno at Kosma Club', lieu: 'Le Kosma' }, 'en').titre, /NYE/); // autres langues inchangées
});

test('panel31 6 : vitrine sans doublon « Le Bar Éphémère », partenaires sans ville en fin, /en/partners/, « Plage » en espagnol', () => {
  const r = fusionnerPartenaires([{ fichier: 'a.png', nom: 'Le Bar Éphémère', categorie: 'bar', ville: 'Antibes', instagram: 'bar_eph' }, { fichier: 'b.png', nom: "L'étoile", categorie: 'club', ville: 'Nice' }],
    [{ nom: 'Le Bar Éphémère', instagram: 'le.bar.ephemere', categorie: 'organisateur', ville: 'Biot', suivi: true }]);
  assert.equal(r.filter((x) => x.nom === 'Le Bar Éphémère').length, 1);
  assert.equal(r.find((x) => x.nom === 'Le Bar Éphémère').instagram, 'le.bar.ephemere');
  assert.ok(r.some((x) => x.nom === "L'étoile"), 'deux lieux différents restent');
  const o = ordreVitrine([{ nom: 'A', categorie: 'organisateur' }, { nom: 'B', categorie: 'artiste', ville: 'Nice' }, { nom: 'C', categorie: 'club', ville: 'Nice', payant: 'visibilite' }], ['club', 'organisateur', 'artiste']);
  assert.deepEqual(o.map((x) => x.nom), ['C', 'B', 'A']);
  assert.equal(ALIAS_PAGES_LANGUE.en.partners, 'partenaires/');
  assert.match(lire('src/site.mjs'), /ALIAS_PAGES_LANGUE\[l\]/);
  assert.equal(TYPES_LIEU_TRAD['Plage et beach club'].es, 'Playa y beach club');
  assert.doesNotMatch(TYPES_LIEU_TRAD['Plage et beach club'].zh, /[a-z]/i);
});

test('panel31 7 : texte français resté en chinois ou en arabe marqué lang="fr", même hors du relevé des traductions', () => {
  assert.equal(attrFr('zh', 'Le sound system dub de Mungo’s Hi Fi revient au Frigo 16.'), ' lang="fr"');
  assert.equal(attrFr('ar', 'Le sound system dub de Mungo’s Hi Fi revient au Frigo 16.'), ' lang="fr" dir="ltr"');
  assert.equal(attrFr('zh', '芒戈的音响系统回来了 Frigo 16'), '');
  assert.ok(P);
});
