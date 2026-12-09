// Panel tour 11 (09/12/2026), lot « données » : une correction = un test qui l'aurait détectée. Tout marche sans IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { soireeAllevents } from '../src/sources.mjs';
import * as mots from '../src/recherche.mjs';
import { horsSoiree, pasUneSoireeTeufy, sourceMorte, filtrerAgenda, dateLueCompatible, dansPeriodeLue, afficheNouvelAn, datesLuesCompatibles } from '../src/filtre-agenda.mjs';
import { pourJeunes, sansAnglais, corrigerVilles } from '../src/qualite-soirees.mjs';
import { compteOrganisateur, origineAgregateur } from '../src/comptes.mjs';
import { codesPostsSoiree } from '../src/affiches-sources.mjs';
import { unePhotoParSoiree, photoLieuRefusee } from '../src/photos-lieux.mjs';
import { dateContredite, pourTests as P } from '../src/site.mjs';

const ae = (name, description = '', start = '2026-12-31T20:00:00.000Z', x = {}) => ({ source: 'allevents', name, description, start, ...x });

test('panel11 1 : tournées des bars, offres d\'alcool, Candlelight, stages et cours de danse ne sont pas des soirées', () => {
  const hors = [
    ae('New Year’s Eve Bar Crawl Party Nice', 'Epic NYE 2027 in Nice! VIP entry to 3 bars & 1 club, 4 free shots. Book early & save!'),
    ae('Nice New Year\'s Eve 2026-2027 — Guaranteed VIP Club Entry & 5 Free Shots', 'The biggest NYE party in Nice.'),
    ae('Nice Orange Pub Crawl – 5 Shots, Party Games & VIP Club Entry', 'The wildest pub crawl in Nice.', '2026-12-18T21:00:00.000Z'),
    ae('Réveillon open bar', 'Soirée DJ et open bar toute la nuit.'),
    { source: 'web', name: 'Candlelight : Coldplay et Imagine Dragons', start: '2026-12-11T20:00:00.000Z', venue: 'Palais des Congrès', city: 'Perpignan', tags: ['pop'] },
    { source: 'web', name: 'Konpa Nwèl Toulouse - Stage Konpa-Gouyad', start: '2026-12-18T22:30:00.000Z', venue: 'Le Baia Club', city: 'Toulouse', tags: ['kompa'] },
    { source: 'web', name: 'Soirée salsa', description: 'Cours de danse salsa puis soirée DJ.', start: '2026-12-18T19:30:00.000Z', tags: ['latino'] },
    { source: 'web', name: 'La Rascasse Darts Tournament', start: '2026-12-17T19:00:00.000Z', venue: 'La Rascasse', city: 'Monaco', tags: [] },
    { source: 'web', name: 'Soirée Nouvel An', description: 'Le programme inclut une tournée des bars avec 5 shots offerts.', start: '2026-12-31T20:00:00.000Z' },
  ];
  for (const e of hors) { assert.equal(horsSoiree(e), true, e.name); assert.equal(pourJeunes(e), false, e.name); }
  for (const e of hors.filter((x) => x.source === 'allevents')) assert.equal(soireeAllevents(e, mots), false, e.name);
  // Restent des soirées : un shot offert avec le billet d'un club, une « Main Stage », un DJ house.
  const soirees = [
    { source: 'web', name: 'MANSORY MUZIK', start: '2026-12-27T04:00:00.000Z', venue: 'L\'Antre', tags: ['techno'], description: 'L\'after de L\'Antre accueille Mansory Muzik. Tickets 10 € avec un shot offert et vestiaire inclus.' },
    { source: 'web', name: 'Main Stage : Vido', start: '2026-12-12T22:30:00.000Z', tags: ['hard techno'], description: 'Scène centrale et DJ set hard techno.' },
    ae('DJ RÉVOLTEK - Techno', 'Set techno direct.', '2026-12-12T20:00:00.000Z'),
  ];
  for (const e of soirees) assert.equal(pasUneSoireeTeufy(e), false, e.name);
  assert.equal(soireeAllevents(soirees[2], mots), true);
});

test('panel11 1 : formules brutes d\'agrégateur (« Book early & save! », « Epic NYE ») retirées des textes, sans IA', () => {
  const e = { name: 'X', description: 'Epic NYE 2027 in Nice! VIP entry to 3 bars & 1 club. Book early & save! Soirée house au bord de l\'eau.', accroche: 'Grab your tickets now. DJ house.' };
  const x = sansAnglais(e);
  assert.equal(x.description, 'Soirée house au bord de l\'eau.');
  assert.equal(x.accroche, 'DJ house.');
});

test('panel11 2 : « Organisé par » seulement si la source le confirme (jamais le lieu d\'une annonce Allevents / Eventbrite)', () => {
  const e = { source: 'allevents', name: 'Nice New Year\'s Eve 2026-2027', venue: 'La Chapa', city: 'Nice', instagram: ['lachapanice', 'eventbrite'], url: 'https://allevents.in/nice/nice-new-years-eve-2026-2027-guaranteed-vip-club-entry-and-5-free-shots/100002004295126678' };
  assert.equal(origineAgregateur(e), true);
  assert.equal(compteOrganisateur(e), '', 'La Chapa n\'est pas prouvée organisatrice');
  // Billetterie du club ou publication Instagram : règle inchangée (compte confirmé du lieu ou de l'organisateur).
  const club = { source: 'xceed', name: 'NEW YEAR FAST PASS HIGH CLUB', venue: 'High Club', city: 'Nice', instagram: ['highclubnice'], url: 'https://xceed.me/fr/nice/event/new-year-fast-pass-high-club/252036' };
  assert.equal(origineAgregateur(club), false);
  assert.equal(compteOrganisateur(club), 'highclubnice');
  // Le site s'en sert pour la carte « Organisé par ».
  assert.match(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /compte: compteOrganisateur\(e\)/ /* panel tour 16 : via creditSoiree */);
});

test('panel11 3 : une soirée dont la seule source est morte ou fausse disparaît (Cannes-Series, Nouvel An ininterrompu)', () => {
  const morts = new Set(['domaine:cotedazurdream.com', 'domaine:lantre.com']);
  const cs = { source: 'web', source_site: 'cotedazurdream.com', name: 'Soirée Cannes‑Series', start: '2026-12-12T19:00:00.000Z', venue: 'Cannes', city: 'Cannes', url: 'https://cotedazurdream.com/', tags: ['pop'], instagram: ['cotedazurdream'], lien_verifie: 'https://cotedazurdream.com/' };
  const na = { source: 'web', source_site: 'lantre.com', name: 'Nouvel An ininterrompu', start: '2026-12-31T17:00:00.000Z', venue: 'L\'Antre', city: 'Nice', url: 'https://lantre.com/', tags: ['techno'], offres: [{ url: 'https://teufyparty.com/actus', prix: null }], sources_sites: ['lantre.com', 'https://teufyparty.com/actus'], lien_verifie: 'https://lantre.com/' };
  assert.equal(sourceMorte(cs, { ...cs, url: '' }, morts), true);
  assert.equal(sourceMorte(na, { ...na, url: '', offres: [] }, morts), true);
  const { soirees, ecartees } = filtrerAgenda([cs, na], { morts, lieux: new Map() });
  assert.equal(soirees.length, 0);
  assert.deepEqual(ecartees.map((x) => x.raison), ['seule source morte ou fausse', 'seule source morte ou fausse']);
  // Une autre source vivante (publication Instagram, autre site) : la soirée reste.
  assert.equal(sourceMorte({ ...na, lien_verifie: 'https://www.instagram.com/reel/DgcZr1CRi-o/' }, { ...na, url: '', offres: [] }, morts), false);
  assert.equal(sourceMorte({ ...cs, sources_sites: ['Instagram'] }, { ...cs, url: '' }, morts), false);
  // Sans lien mort, rien ne change (Électro Party DJ de Noël, sans lien mais source nommée).
  assert.equal(sourceMorte({ source: 'web', source_site: 'Estérel Côte d\'Azur', name: 'Électro Party DJ de Noël', url: '' }, undefined, morts), false);
  // Les vrais domaines morts du dépôt sont bien lus.
  const lm = JSON.parse(readFileSync(new URL('../contenus/liens-morts.json', import.meta.url), 'utf8')).domaines.map((d) => d.domaine);
  assert.ok(lm.includes('cotedazurdream.com') && lm.includes('lantre.com'));
});

test('panel11 4 : « l\'affiche montre une autre date » : date à l\'envers, année devinée, période et Nouvel An ne sont plus des faux positifs', () => {
  // Je-Dis-Techno du jeudi 10/12 : l'affiche « 10.12 » lue 2026-10-12.
  const jdt = { name: 'Je-Dis-Techno', start: '2026-12-10T20:00:00.000Z', venue: 'L\'Antre', city: 'Nice' };
  assert.equal(dateLueCompatible('2026-12-10', '2026-10-12'), true);
  assert.equal(dateContredite(jdt, { titre: 'JE DIS TECHNO ÉDITION HARD INDUS', dates: ['2026-10-12'], artistes: ['INSOLENTE'] }), false);
  // CARIBBEAN ROYAL 2027 du 31/12/2026 : l'année « 2027 » du titre prise pour la date.
  const cr = { name: 'CARIBBEAN ROYAL 2027', start: '2026-12-31T21:00:00.000Z', venue: 'Boka Club', city: 'Toulon' };
  assert.equal(dateContredite(cr, { titre: 'CARIBBEAN ROYAL 2027', dates: ['2027-12-31'], artistes: ['ZICIANO'] }), false);
  // Électro Party DJ de Noël du 19/12 : programme « Fréjus vive Noël » du 5/12 au 2/1.
  const ep = { name: 'Électro Party DJ de Noël', start: '2026-12-19T17:00:00.000Z', venue: 'Place Formigé', city: 'Fréjus' };
  assert.equal(dansPeriodeLue('2026-12-19', ['2026-12-05', '2027-01-02']), true);
  assert.equal(dateContredite(ep, { titre: 'FRÉJUS VIVE NOËL', dates: ['2026-12-05', '2027-01-02'] }), false);
  // After NYE du 1/1 au Kosma : date illisible sur une affiche du Nouvel An.
  const an = { name: 'AFTER NYE 2027 – Hard Techno at Kosma Club', start: '2027-01-01T05:00:00.000Z', venue: 'Le Kosma', city: 'Nice' };
  assert.equal(afficheNouvelAn('2027-01-01', { titre: 'JE DIS TECHNO NOUVEL AN AFTER PARTY' }), true);
  assert.equal(dateContredite(an, { titre: 'JE DIS TECHNO NOUVEL AN AFTER PARTY', dates: ['2026-01-12'], artistes: ['INSOLENTE'] }), false);
  // Les vraies contradictions restent : affiche d'une autre semaine, ancienne édition (2025), période qui ne contient pas la soirée.
  assert.equal(dateContredite({ name: 'Je Dis Techno', start: '2026-11-24T20:00:00.000Z', venue: 'L\'Antre', city: 'Nice' }, { titre: 'JE DIS TECHNO', dates: ['2026-11-26'] }), true);
  assert.equal(dateLueCompatible('2026-12-31', '2025-12-31'), false);
  assert.equal(datesLuesCompatibles('2026-12-19', { titre: 'Noël', dates: ['2027-01-05', '2027-01-20'] }), false);
  assert.equal(afficheNouvelAn('2026-12-19', { titre: 'Nouvel An' }), false);
});

test('panel11 5 : une photo de lieu ne sert qu\'à une soirée (High Club : photos refusées écartées, la seule photo libre une fois)', () => {
  // Adapté au panel tour 26 : le robot retélécharge les photos du High Club sous d'autres noms (couv, couv2, couv3 changent de contenu) ;
  // on ne fige plus quel FICHIER est refusé. Même intention, en deux parties :
  // 1. Les photos refusées du High Club (danseuses, visuel de jeu vidéo, verres de vin) sont dans la liste par leur empreinte d'image.
  const liste = JSON.parse(readFileSync(new URL('../contenus/photos-lieux-refusees.json', import.meta.url), 'utf8')).refusees.filter((r) => r.compte === 'highclubnice');
  assert.ok(liste.length >= 3 && liste.every((r) => /^[0-9a-f]{16}$/.test(r.empreinte)));
  for (const n of ['', '2', '3']) { const f = `site/lieux/highclubnice-couv${n}.jpg`; if (existsSync(new URL(`../${f}`, import.meta.url)) && photoLieuRefusee(f)) assert.ok(liste.some((r) => photoLieuRefusee(f, { liste: [r] })), f); }
  // 2. Cas fixe de la règle « une photo de lieu = une soirée » : photo refusée écartée, chaque photo libre une seule fois, la plus proche d'abord.
  const s = ['2026-12-10', '2026-12-11', '2026-12-17'].map((j, i) => ({ id: `h${i}`, debut: `${j}T21:00:00.000Z`, photoLieu: 'lieu-a.jpg' }));
  unePhotoParSoiree(s, { autres: () => ['lieu-a.jpg', 'lieu-b.jpg', 'lieu-c.jpg'], refusee: (f) => f === 'lieu-a.jpg' });
  assert.deepEqual(s.map((x) => x.photoLieu || ''), ['lieu-b.jpg', 'lieu-c.jpg', '']);
});

test('panel11 6 : affiche d\'une publication Instagram exacte cherchée aussi par le lien vérifié et les doublons fusionnés', () => {
  const e = { url: '', lien_verifie: 'https://www.instagram.com/reel/DgYM-UqRDnK/', offres: [{ url: 'https://shotgun.live/events/x' }], doublons: ['https://www.instagram.com/p/DgXoZdgKq5F/'] };
  assert.deepEqual(codesPostsSoiree(e), ['DgYM-UqRDnK', 'DgXoZdgKq5F']);
  assert.deepEqual(codesPostsSoiree({ url: 'https://www.instagram.com/reel/DgYM00mxSB4/', lien_verifie: 'https://www.instagram.com/reel/DgYM00mxSB4/' }), ['DgYM00mxSB4']);
  assert.match(readFileSync(new URL('../outils/images-lieux.mjs', import.meta.url), 'utf8'), /codesPostsSoiree\(e\)\.includes\(codePost\(x\.permalink\)\)/);
});

test('panel11 7 : « Monaco City » devient « Monaco » ; un artiste n\'apparaît qu\'une fois dans les données structurées', () => {
  const [m] = corrigerVilles([{ name: 'XMASROC', venue: 'Castelroc', city: 'Monaco City', start: '2026-12-19T18:30:00.000Z' }]);
  assert.equal(m.city, 'Monaco');
  const S = { id: 'nye-2026-12-31', nom: 'Nye See You In 2027 : Ambre Ballester B2B Ugo Puccinelli', debut: '2026-12-31T21:00:00.000Z', jour: '2026-12-31', lieu: 'Glass Club Cannes', ville: 'Cannes', prix: 15.99, offres: [], url: 'https://shotgun.live/events/nye', accroche: '',
    artistes: [{ nom: 'Ugo Puccinelli', slug: 'ugo-puccinelli' }, { nom: 'Ugo Puccinelli', slug: 'ugo-puccinelli' }, { nom: 'Ambre Ballester', slug: 'ambre-ballester' }] };
  assert.deepEqual(P.jsonEvent(S, 'fr').performer.map((p) => p.name), ['Ugo Puccinelli', 'Ambre Ballester']);
  assert.match(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /s\.artistes\.some\(\(x\) => x\.slug === k\)\) continue;/);
});
