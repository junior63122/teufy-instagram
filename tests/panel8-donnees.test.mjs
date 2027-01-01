// 09/12/2026 : retours du panel critique simulé, tour 8 (lot données). Cas réels (evenements-web.json, contenus/). Aucun appel
// réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ageDuTexte, ageEnNombre, finEtAgeDuTexte } from '../src/qualite-soirees.mjs';
import { lieuxNormalises, fusionnerSansHeure, billetterieOrganisateur } from '../src/filtre-agenda.mjs';
import { photoLieuRefusee, photosRefusees, empreintePhoto, ecartEmpreintes, sourceStable, unePhotoParSoiree } from '../src/photos-lieux.mjs';
import { ageMinSoiree } from '../src/site.mjs';
import { avecWebFige, avecBilletteriesFigees } from './soirees-figees.mjs';

const lire = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const racine = (f) => new URL(`../${f}`, import.meta.url).pathname;
// 20/12/2026 : soirées passées (Wado X L'Antre 2, 19/12) ou fusionnées par la collecte (post « Nouvel An 2027 » du High Club, rejoint
// par sa billetterie Xceed) : les vérifications portent aussi sur la copie figée (tests/soirees-figees.json), données du jour d'abord.
const web = () => avecWebFige(lire('evenements-web.json').evenements);

test('panel8 1 : « 18+ » et « interdite aux mineurs » donnent un âge que le site lit (nombre)', () => {
  const mansory = web().find((e) => /Mansory Muzik/.test(e.description || ''));
  const compil = web().find((e) => /compil' Hits 90s/i.test(e.name));
  for (const e of [mansory, compil]) {
    assert.ok(e, 'soirée présente dans les données');
    const x = finEtAgeDuTexte(e);
    assert.equal(x.age_min, 18, e.name);
    assert.equal(ageMinSoiree(x.age_min), 18, `le site affiche 18+ pour ${e.name}`);
  }
  assert.equal(ageDuTexte({ description: 'Soirée interdite aux moins de 21 ans.' }), 21);
  assert.equal(ageDuTexte({ description: 'Pour les 18-30 ans.' }), null);
  // Âge déjà donné par la source en texte : ramené au nombre ; illisible : lu dans le texte, sinon rien.
  assert.equal(ageEnNombre('18 ans'), 18); assert.equal(ageEnNombre('18+'), 18); assert.equal(ageEnNombre(21), 21);
  assert.equal(ageEnNombre('tout public'), null); assert.equal(ageEnNombre(99), null);
  assert.equal(finEtAgeDuTexte({ name: 'X', start: '2026-12-12T22:00:00Z', age_min: '18 ans' }).age_min, 18);
  assert.equal(finEtAgeDuTexte({ name: 'X', start: '2026-12-12T22:00:00Z', description: 'Soirée club.' }).age_min, undefined);
});

test('panel8 2 : Frigo 16 sous un seul nom ; Honey Club et Switch Club aussi', () => {
  // Données réelles du moment + 6 exemples fixes (les soirées passées sortent des données : le test ne dépend plus de la date).
  const fixes = ['Frigo 16', 'Le Frigo 16', 'FRIGO 16, Nice', 'Le 109 - Frigo 16', 'Frigo16', 'Frigo 16 Nice', 'Frigo 16 – Le 109'].map((venue, i) => ({ name: `Soirée ${i}`, venue, city: 'Nice', description: 'Au Frigo 16.' }));
  const ev = [...web().filter((e) => /frigo|^le.109/i.test((e.venue || '').replace(/\s/g, ' ')) && e.city === 'Nice'), ...fixes];
  const out = lieuxNormalises(ev);
  const avecFrigo = out.filter((e, i) => /frigo/i.test(`${ev[i].venue} ${ev[i].name} ${ev[i].description} ${ev[i].accroche}`));
  assert.ok(avecFrigo.length >= 7); // 20/12/2026 : « Frigo 16 – Le 109 » (salle puis complexe, collecte du jour) ajouté
  assert.deepEqual([...new Set(avecFrigo.map((e) => e.venue))], ['Frigo 16']);
  // « Le 109 » sans mention du Frigo 16 dans le texte : le complexe reste nommé tel quel (rien n'est deviné).
  const seul = lieuxNormalises([{ name: 'Acidpach @ Le 109', venue: 'Le 109, Nice', city: 'Nice', accroche: 'Techno mentale au 109.' }]);
  assert.equal(seul[0].venue, 'Le 109');
  const nomme = lieuxNormalises([{ name: 'Brodinski', venue: 'Le 109', city: 'Nice', description: 'Le Frigo 16 accueille Brodinski.' }]);
  assert.equal(nomme[0].venue, 'Frigo 16');
  const honey = lieuxNormalises([{ name: 'A', venue: 'HONEY CLUB', city: 'Antibes' }, { name: 'B', venue: 'Honey Club', city: 'Juan-les-Pins' }]);
  assert.deepEqual(honey.map((e) => e.venue), ['Honey Club', 'Honey Club']);
  assert.deepEqual(honey.map((e) => e.city), ['Antibes', 'Juan-les-Pins'], 'la ville de la soirée ne change pas');
  assert.equal(lieuxNormalises([{ name: 'S', venue: 'switch Club', city: 'Roquebrune-sur-Argens' }])[0].venue, 'Switch Club');
  assert.equal(lieuxNormalises([{ name: 'S', venue: 'iBoat', city: 'Nice' }])[0].venue, 'iBoat', 'marque en minuscule gardée');
});

test('panel8 3 : photos de lieu refusées reconnues par empreinte et par source, jamais par nom ni taille', () => {
  const l = photosRefusees();
  assert.ok(l.length >= 3);
  for (const r of l) { assert.match(r.empreinte, /^[0-9a-f]{16}$/); assert.ok(r.raison && r.compte); }
  assert.ok(l.some((r) => r.compte === 'theatredenis' && /22/.test(r.raison)));
  assert.ok(l.some((r) => r.compte === 'highclubnice' && /racoleuse/.test(r.raison)));
  assert.ok(l.some((r) => r.compte === 'mamashelternice' && /raviolis/.test(r.raison)));
  // Par source : nom du fichier sur le CDN, paramètres ignorés.
  const src = l.find((r) => r.source);
  assert.ok(src);
  assert.ok(photoLieuRefusee('', { source: `https://scontent-xyz.cdninstagram.com/v/t51/${src.source}?stp=autre&oh=1` }));
  assert.equal(photoLieuRefusee('', { source: 'https://scontent-xyz.cdninstagram.com/v/t51/autre_n.jpg?x=1' }), '');
  assert.equal(sourceStable('https://www.instagram.com/p/AbC-1/?img_index=2'), 'ig:AbC-1');
  assert.equal(ecartEmpreintes('0000000000000000', '000000000000000f'), 4);
  // Par empreinte : une photo refusée, copiée sous un autre nom et recompressée (autre taille), reste refusée.
  const ff = spawnSync('ffmpeg', ['-version']);
  const f = racine('site/lieux/theatredenis-couv3.jpg');
  if (ff.status === 0 && existsSync(f) && empreintePhoto(f) && ecartEmpreintes(empreintePhoto(f), '89591e6a6b694b6a') <= 8) {
    const d = mkdtempSync(path.join(tmpdir(), 'refus-'));
    const g = path.join(d, 'autre-nom.jpg');
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', 'scale=640:-2', '-q:v', '8', g]);
    assert.ok(photoLieuRefusee(g), 'recompressée et renommée : toujours refusée');
    const ok = path.join(d, 'ok.jpg'); copyFileSync(racine('site/lieux/highclubnice-couv2.jpg'), ok);
    assert.equal(photoLieuRefusee(ok), '', 'une autre photo du même lieu reste permise');
  }
});

test('panel8 3 : une photo de lieu = une soirée ; une photo refusée n\'illustre rien', () => {
  const s = [
    { id: 'b', debut: '2026-12-18T23:00:00Z', photoLieu: 'site/lieux/x-couv.jpg' },
    { id: 'a', debut: '2026-12-12T23:00:00Z', photoLieu: 'site/lieux/x-couv.jpg' },
    { id: 'c', debut: '2026-12-19T23:00:00Z', photoLieu: 'site/lieux/x-couv.jpg', photoLieuDe: '@x' },
    { id: 'r', debut: '2026-12-20T23:00:00Z', photoLieu: 'site/lieux/refus.jpg' },
  ];
  unePhotoParSoiree(s, { autres: (x) => (x.id === 'b' ? ['site/lieux/x-couv2.jpg'] : []), refusee: (f) => /refus/.test(f) });
  assert.equal(s[1].photoLieu, 'site/lieux/x-couv.jpg', 'la plus proche garde la photo');
  assert.equal(s[0].photoLieu, 'site/lieux/x-couv2.jpg', 'la suivante prend une autre photo libre');
  assert.equal(s[2].photoLieu, undefined); assert.equal(s[2].photoLieuDe, undefined);
  assert.equal(s[3].photoLieu, undefined);
});

test('panel8 4 : réveillon du High Club : la fiche sans heure rejoint sa billetterie Xceed (même lieu, même nuit)', () => {
  // 01/01/2027 : la billetterie Xceed du réveillon (31/12) est passée ; vérification sur la copie figée, données du jour d'abord.
  const xceed = avecBilletteriesFigees(lire('contenus/billetteries.json').evenements).find((e) => e.source === 'xceed' && /HIGH CLUB/.test(e.name) && e.start.startsWith('2026-12-31'));
  const post = web().find((e) => e.name === 'Nouvel An 2027' && /High Club/.test(e.venue));
  assert.ok(xceed && post);
  const out = fusionnerSansHeure(lieuxNormalises([{ ...xceed }, { ...post }]));
  assert.equal(out.length, 1);
  assert.match(out[0].url, /^https:\/\/xceed\.me\//);
  assert.notEqual(out[0].heure_inconnue, true, 'l\'heure de la billetterie reste');
  // Deux soirées avec heure au même lieu cette nuit-là : on ne choisit pas.
  const deux = fusionnerSansHeure([{ ...post, venue: 'High Club' }, { ...xceed }, { ...xceed, name: 'Autre', url: 'https://xceed.me/x/2' }]);
  assert.equal(deux.length, 3);
  // Titre propre (pas seulement des mots génériques) : jamais fusionné sur le seul lieu.
  assert.equal(fusionnerSansHeure([{ ...post, venue: 'High Club', name: 'Soirée Fac de Médecine' }, { ...xceed }]).length, 2);
});

test('panel8 4 : billetterie de l\'organisateur (lien en bio d\'un compte confirmé), jamais à la place du lien de la soirée', () => {
  const comptes = { orga: { ok: true, site: 'https://shotgun.live/fr/venues/l-antre' }, autre: { ok: true, site: 'https://shotgun.live/venues/je-dis-techno' },
    resto: { ok: true, site: 'https://fr.mamashelter.com/nice/restaurants/' }, evt: { ok: true, site: 'https://shotgun.live/events/une-autre-soiree' }, faux: { ok: false, site: 'https://shotgun.live/venues/x' } };
  assert.deepEqual(billetterieOrganisateur({ instagram: ['orga', 'resto'] }, { comptes }).billetterie_organisateur, { url: 'https://shotgun.live/fr/venues/l-antre', compte: 'orga' });
  assert.equal(billetterieOrganisateur({ instagram: ['orga', 'autre'] }, { comptes }).billetterie_organisateur, undefined, 'deux billetteries : rien');
  assert.equal(billetterieOrganisateur({ instagram: ['evt', 'faux', 'resto'] }, { comptes }).billetterie_organisateur, undefined);
  assert.equal(billetterieOrganisateur({ url: 'https://shotgun.live/events/la-soiree', instagram: ['orga'] }, { comptes }).billetterie_organisateur, undefined);
  // Données réelles : le réveillon de Je Dis Techno au Kosma reçoit la billetterie Shotgun de Je Dis Techno.
  const kosma = web().find((e) => e.name === 'Nouvel An : Je Dis Techno + After');
  assert.equal(billetterieOrganisateur({ ...kosma, url: '', offres: [] }).billetterie_organisateur?.url, 'https://shotgun.live/venues/je-dis-techno');
});

test('panel8 5 : Wado a son compte Instagram confirmé dans les données artistes', () => {
  const a = lire('contenus/artistes-insta.json').wado;
  const c = lire('contenus/comptes-verifies.json')[a.compte];
  assert.equal(c.ok, true);
  assert.ok(web().some((e) => (e.instagram || []).includes(a.compte) && a.soirees.includes(`${e.name}|${new Date(e.start).toISOString()}`)));
  assert.doesNotMatch(a.bio, /\p{Extended_Pictographic}/u);
});
