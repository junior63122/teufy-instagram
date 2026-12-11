// Relecteurs (directeur, 11/12/2026 : « Il faut que tu embauches 4 relecteurs qui relisent chaque article ou événement afin de
// vérifier que les infos sont justes et pas inventées ou manquantes ! »). Pages HTML simulées : aucun accès réseau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { relireSoiree, statutSoiree, appliquerRelecture, relireTout, relireActu, statutActu, actuContredite, manquants, cleSoiree, cleActu, versVeilleTechnique, soireesContredites } from '../src/relecture.mjs';
import { deliberer, dossierPost, lireEffectif } from '../src/equipe.mjs';

const ld = (o) => `<html><head><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'MusicEvent', ...o })}</script></head><body><h1>${o.name}</h1><p>${o.texte || ''}</p></body></html>`;
const soiree = { name: 'Techno Bunker', start: '2026-12-19T22:00:00.000Z', venue: 'Le Bunker', city: 'Nice', price: 15, tags: ['techno'], url: 'https://salle.example/evenements/techno-bunker', image: 'https://salle.example/a.jpg', source: 'site-club' };
const page = (o = {}) => ld({ name: 'Techno Bunker', startDate: '2026-12-19T23:00:00+01:00', url: soiree.url, location: { '@type': 'Place', name: 'Le Bunker', address: { addressLocality: 'Nice' } }, offers: { '@type': 'Offer', price: '15', priceCurrency: 'EUR' }, texte: 'Une nuit techno au Bunker.', ...o });
const tmp = () => { const d = mkdtempSync(path.join(tmpdir(), 'relecture-')); mkdirSync(path.join(d, 'contenus'), { recursive: true }); return d; };
const effectif = () => JSON.parse(JSON.stringify(lireEffectif()));
const toutPermis = async () => ({ ok: true });

test('équipe : 4 relecteurs embauchés le 11/12/2026, personnages simulés, avec la raison écrite', () => {
  const r = effectif().membres.filter((m) => m.pole === 'relecture');
  assert.equal(r.length, 4);
  for (const m of r) {
    assert.equal(m.statut, 'actif'); assert.equal(m.score, 50); assert.equal(m.embauche, '2026-12-11');
    assert.ok(m.personnalite && m.gouts?.musique?.length && m.parti_pris && m.defaut && m.veille?.length);
    assert.match(m.historique[0].texte, /4 relecteurs/);
  }
  assert.match(readFileSync(new URL('../equipe/CHARTE.md', import.meta.url), 'utf8'), /## Relecteurs[\s\S]*4 relecteurs qui relisent chaque article/);
});

test('soirée confirmée par sa source : date, heure, lieu, prix, style', () => {
  const r = relireSoiree(soiree, page());
  assert.deepEqual(r.verdicts, { date: 'confirme', heure: 'confirme', lieu: 'confirme', prix: 'confirme', styles: 'confirme' });
  assert.equal(statutSoiree(r.verdicts), 'confirmee');
});

test('date contredite par la source : soirée retirée de l’agenda publié et refusée en comité', async () => {
  const r = relireSoiree(soiree, page({ startDate: '2026-12-26T23:00:00+01:00' }));
  assert.equal(r.verdicts.date, 'contredit');
  assert.equal(statutSoiree(r.verdicts), 'contredite');
  const relecture = { soirees: { [cleSoiree(soiree.url, soiree.start)]: { statut: 'contredite', verdicts: r.verdicts, details: r.details, relecteur: 'Inès Carpentier', relu_le: '2026-12-11T05:00:00Z' } } };
  const autre = { ...soiree, name: 'Autre', url: 'https://salle.example/evenements/autre' };
  const { soirees, retirees } = appliquerRelecture([soiree, autre], relecture);
  assert.deepEqual(soirees.map((e) => e.name), ['Autre']);
  assert.match(retirees[0].raison, /date contredite/);
  // Un post qui contiendrait encore cette soirée : refusé, sans même réunir le comité.
  let appels = 0;
  const d = await deliberer({ id: 'p', type: 'incontournables', titre: 'T', soirees: [soiree] }, { effectif: effectif(), ia: async () => { appels++; return {}; }, relecture });
  assert.equal(d.decision, 'refuse'); assert.match(d.motif, /relecture/); assert.equal(appels, 0);
  assert.equal(soireesContredites([soiree, autre], relecture).length, 1);
  assert.equal(dossierPost({ soirees: [soiree] }, { relecture }).soirees[0].relecture.statut, 'contredite');
  assert.equal(dossierPost({ soirees: [autre] }, { relecture }).soirees[0].relecture.statut, 'pas_encore_relue');
});

test('page d’une période (Noël à Fréjus, du 5/12 au 2/1) : jamais une contradiction de date ou d’heure', () => {
  const r = relireSoiree({ ...soiree, name: 'Électro Party DJ de Noël', venue: 'Place Formigé', city: 'Fréjus', url: 'https://office.example/fiches/electro-party' },
    ld({ name: 'Noël à Fréjus', startDate: '2026-12-05T00:00:00Z', endDate: '2027-01-02T00:00:00Z', location: { name: 'Fréjus', address: { addressLocality: 'Fréjus' } }, texte: 'Électro Party DJ : le 19 décembre, place Formigé.' }));
  assert.equal(r.verdicts.date, 'confirme', 'la date est écrite dans le texte');
  assert.notEqual(r.verdicts.heure, 'contredit');
  assert.notEqual(statutSoiree(r.verdicts), 'contredite');
});

test('lieu contredit (autre ville sur une page d’une seule soirée) : soirée retirée', () => {
  const r = relireSoiree(soiree, page({ texte: 'Une nuit techno au Warehouse.', location: { '@type': 'Place', name: 'Warehouse', address: { addressLocality: 'Marseille' } } }));
  assert.equal(r.verdicts.lieu, 'contredit');
  const { soirees } = appliquerRelecture([soiree], { soirees: { [cleSoiree(soiree.url, soiree.start)]: { statut: 'contredite', verdicts: r.verdicts, details: r.details } } });
  assert.equal(soirees.length, 0);
});

test('prix, heure et style contredits : le champ est retiré de la fiche, jamais remplacé', () => {
  const r = relireSoiree({ ...soiree, tags: ['techno', 'reggaeton'] }, page({ startDate: '2026-12-20T02:00:00+01:00', offers: { '@type': 'Offer', price: '25', priceCurrency: 'EUR' } }));
  assert.equal(r.verdicts.prix, 'contredit');
  assert.equal(r.verdicts.heure, 'contredit');
  assert.equal(r.verdicts.styles, 'contredit');
  assert.equal(r.verdicts.date, 'confirme', 'même nuit (2 h du matin = la nuit du 19)');
  assert.deepEqual(r.details.styles_absents, ['reggaeton']);
  const e = { ...soiree, tags: ['techno', 'reggaeton'], end: '2026-12-20T04:00:00Z', offres: [{ url: soiree.url, prix: 15 }] };
  const { soirees: [x] } = appliquerRelecture([e], { soirees: { [cleSoiree(soiree.url, soiree.start)]: { statut: 'corrigee', verdicts: r.verdicts, details: r.details } } });
  assert.equal(x.price, null, 'prix contredit retiré, pas remplacé par 25');
  assert.equal(x.offres[0].prix, null);
  assert.equal(x.heure_inconnue, true); assert.equal(x.start, e.start, 'heure retirée (affichée « non précisée »), jamais devinée');
  assert.equal(x.end, undefined);
  assert.deepEqual(x.tags, ['techno']);
});

test('fiche fusionnée de plusieurs sources : prix et styles jamais contredits par une seule page', () => {
  const r = relireSoiree({ ...soiree, sources: ['shotgun', 'site-club'], tags: ['house'] }, page({ offers: { '@type': 'Offer', price: '30' } }));
  assert.notEqual(r.verdicts.prix, 'contredit'); assert.notEqual(r.verdicts.styles, 'contredit');
});

test('source illisible (refus, anti-robot, réseau social, robots.txt) : jamais confirmée, jamais contournée', async () => {
  const d = tmp();
  const e2 = { ...soiree, name: 'Soirée Insta', url: 'https://www.instagram.com/p/abc/' };
  const e3 = { ...soiree, name: 'Soirée interdite', url: 'https://interdit.example/soiree' };
  const lus = [];
  const doc = await relireTout({ root: d, now: new Date('2026-12-11T06:00:00Z'), agenda: [soiree, e2, e3], actus: [], effectif: effectif(), pause: 0,
    lireHtml: async (u) => { lus.push(u); const err = new Error('HTTP 403'); err.definitif = true; throw err; },
    robots: async (u) => (/interdit/.test(u) ? { ok: false, raison: 'robots.txt interdit cette page à notre robot' } : { ok: true }) });
  assert.deepEqual(lus, [soiree.url], 'Instagram et la page interdite par robots.txt ne sont jamais demandés');
  const v = Object.values(doc.soirees);
  assert.equal(v.length, 3);
  for (const x of v) { assert.equal(x.statut, 'source_illisible'); assert.ok(!Object.values(x.verdicts).includes('confirme')); }
  assert.match(v.find((x) => x.nom === 'Soirée interdite').raison, /robots\.txt/);
  // Une soirée à source illisible reste (rien ne la contredit) mais n'est jamais marquée confirmée.
  const { soirees } = appliquerRelecture([soiree], doc);
  assert.equal(soirees.length, 1); assert.equal(soirees[0]._relecture.statut, 'source_illisible');
});

test('relecteurs à tour de rôle, nom écrit ; pas relue deux fois en 3 jours ; manquants relevés', async () => {
  const d = tmp();
  const evs = [0, 1, 2, 3, 4].map((i) => ({ ...soiree, name: `Soirée ${i}`, url: `https://salle.example/e/${i}`, start: `2026-12-1${3 + i}T22:00:00.000Z`, price: null, image: '' }));
  let n = 0;
  const opts = { root: d, agenda: evs, actus: [], effectif: effectif(), pause: 0, robots: toutPermis, lireHtml: async () => { n++; return '<html><body>rien</body></html>'; } };
  const doc = await relireTout({ ...opts, now: new Date('2026-12-11T06:00:00Z') });
  const noms = Object.values(doc.soirees).map((x) => x.relecteur);
  assert.equal(new Set(noms).size, 4, 'les 4 relecteurs se partagent le travail');
  assert.ok(noms.every((x) => /Relect/.test(x)));
  assert.equal(n, 5);
  await relireTout({ ...opts, now: new Date('2026-12-12T06:00:00Z') });
  assert.equal(n, 5, 'pas relue avant 3 jours');
  await relireTout({ ...opts, now: new Date('2026-12-14T07:00:00Z') });
  assert.ok(n > 5, 'relue après 3 jours');
  const f = JSON.parse(readFileSync(path.join(d, 'contenus', 'relecture.json'), 'utf8'));
  assert.ok(f.resume.manquants.prix >= 1 && f.resume.manquants.affiche >= 1);
  assert.deepEqual(manquants({ start: '2026-12-12T23:00:00Z', price: null, image: '', url: 'https://www.instagram.com/p/x/' }), ['heure', 'prix', 'affiche', 'billetterie']);
  // Relevé de la veille technique : infos manquantes et contradictions.
  writeFileSync(path.join(d, 'contenus', 'veille-technique.json'), JSON.stringify({ le: 'x', alertes: [] }));
  const vt = versVeilleTechnique(f, { root: d });
  assert.ok(vt.infos_manquantes.length >= 1 && vt.infos_manquantes[0].manque.includes('prix'));
});

test('actu contredite par sa source : masquée ; actu confirmée : gardée', async () => {
  const a = { cle: 'k1', titre: 'Le DJ Fenrick attendu au Bunker', chapo: 'Le samedi 19 décembre, au Bunker à Nice.', paragraphes: ['Texte.'], date: '2026-12-10T10:00:00Z', source: 'https://salle.example/actu/fenrick', ville: 'Nice', type: 'annonce' };
  const faux = relireActu(a, ld({ name: 'Fenrick au Bunker', startDate: '2027-01-23T23:00:00+01:00', location: { name: 'Le Bunker' } }), { dates: ['2026-12-19'] });
  assert.equal(faux.verdicts.date, 'contredit'); assert.equal(statutActu(faux.verdicts), 'contredite');
  const bon = relireActu(a, ld({ name: 'Fenrick au Bunker', startDate: '2026-12-19T23:00:00+01:00', location: { name: 'Le Bunker' } }), { dates: ['2026-12-19'] });
  assert.equal(statutActu(bon.verdicts), 'confirmee');
  const d = tmp();
  const doc = await relireTout({ root: d, now: new Date('2026-12-11T06:00:00Z'), agenda: [soiree], actus: [a], effectif: effectif(), pause: 0, robots: toutPermis,
    lireHtml: async (u) => (u === a.source ? ld({ name: 'Fenrick au Bunker', startDate: '2027-01-23T23:00:00+01:00' }) : page()) });
  assert.equal(doc.actus[cleActu(a)].statut, 'contredite');
  assert.ok(/Relect/.test(doc.actus[cleActu(a)].relecteur));
  assert.equal(actuContredite(a, doc), true);
  assert.equal(actuContredite({ ...a, cle: 'autre' }, doc), false);
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(site, /triActus\.actus = triActus\.actus\.filter\(\(a\) => !contredites\.includes\(a\)\)/, 'le site retire les actus contredites');
});

test('branchements : collecte, comité, réunion et robot de veille technique', () => {
  const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(src('src/sources.mjs'), /appliquerRelecture\(events, lireRelecture\(path\.join\(root, 'contenus', 'relecture\.json'\)\)\)/);
  assert.match(src('src/sources.mjs'), /return \{ events: r\.soirees, report \}/);
  assert.match(src('src/equipe.mjs'), /soireesContredites\(p\.soirees \|\| \[\], relecture\)/);
  const wf = src('.github/workflows/teufy-veille-technique.yml');
  assert.match(wf, /node src\/relecture\.mjs/);
  assert.match(wf, /contenus\/relecture\.json/);
  assert.doesNotMatch(wf.split('Relecture des soirées')[1].split('- name:')[0], /GEMINI|ANTHROPIC|GROQ/, 'aucune IA dans la relecture');
});
