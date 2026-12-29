// 08/12/2026 : panel critique simulé, tour 7 (lot « contenu ») : page de soirée retirée dans le gabarit du site (sans renvoi
// automatique), arabe standard, pied de page traduit, lien officiel « Pour rentrer », point qui ne pend plus, légendes sans
// pression, « Électro » traduit sur les fiches de clubs, /festivals/ hors saison sans grand vide. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, pageAncienneFiche, infosAncienneFiche, soireesProches, CGU_CGV, RE_DIALECTE_AR, traductionValable, heureCollee,
  reseauOfficiel, lienRentrer, RESEAUX_OFFICIELS, RESEAU_REGIONAL, postSansPression, titrePostLangue, stylesLangue,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';
import { captionBonPlan } from '../src/captions.mjs';
const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const TR = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
const outil = (f) => readFileSync(new URL(`../outils/${f}`, import.meta.url), 'utf8');
const S = (o = {}) => ({ id: 'essai-2026-12-20', nom: 'Essai', debut: '2026-12-20T22:00:00.000Z', jour: '2026-12-20', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', ...o });

test('panel7 : soirée retirée = page du site (menu, pied de page), nom, date, lieu, 3 soirées proches, sans refresh, 6 langues', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const soirees = [
    S({ id: 'a-2026-12-12', nom: 'A Toulon', ville: 'Toulon', debut: '2026-12-12T22:00:00.000Z', styles: ['house'] }),
    S({ id: 'b-2026-12-14', nom: 'B Nice techno', ville: 'Nice', debut: '2026-12-14T22:00:00.000Z' }),
    S({ id: 'c-2026-12-13', nom: 'C Cannes techno', ville: 'Cannes', debut: '2026-12-13T22:00:00.000Z' }),
    S({ id: 'd-2026-12-11', nom: 'D Nice house', ville: 'Nice', debut: '2026-12-11T22:00:00.000Z', styles: ['house'] }),
    S({ id: 'passee-2026-12-01', nom: 'Passée', ville: 'Nice', debut: '2026-12-01T22:00:00.000Z' }),
  ];
  assert.deepEqual(soireesProches({ soirees, id: 'x', ville: 'Nice', styles: ['techno'], now }).map((x) => x.id), ['b-2026-12-14', 'd-2026-12-11']); // panel tour 8 : jamais Cannes pour Nice
  for (const l of LANGUES) {
    const r = pageAncienneFiche({ lang: l, rel: l === 'fr' ? '../../' : '../../../', id: 'vieille-techno-2026-12-19', nom: 'Vieille Soirée', ville: 'Nice', lieu: 'Le Club', soirees, now });
    assert.doesNotMatch(r, /http-equiv="refresh"/, l);
    assert.match(r, /<meta name="robots" content="noindex">/, l);
    assert.doesNotMatch(r, /content="index, follow, max-image-preview:large, max-snippet:-1"/, l);
    assert.match(r, /<meta name="teufy-ancienne-fiche" content="retiree">/, l);
    assert.match(r, /<header class="barre">/, l);
    assert.match(r, /<footer>/, l);
    assert.ok(r.replace(/\u00a0/g, ' ').includes(`<h1>${esc(TXT[l].retireeNom('Vieille Soirée')).replace(/&#39;/g, /^(fr|en|it|es)$/.test(l) ? '’' : '&#39;')}</h1>`), l); // panel tour 8 : nom dans le titre
    assert.match(r, /class="retiree-infos">[^<]*19[^<]*Le Club, Nice</, l);
    assert.equal((r.match(/<article class="carte/g) || []).length, 2, l);
    assert.ok(r.includes(`soiree/b-2026-12-14/`), l);
    assert.ok(!r.includes('soiree/passee-2026-12-01/'), l);
    const info = infosAncienneFiche(r); // repères relus au passage suivant
    assert.equal(info.nom, 'Vieille Soirée'); assert.equal(info.ville, 'Nice'); assert.equal(info.lieu, 'Le Club'); assert.deepEqual(info.styles, ['techno']);
  }
  // Rien de deviné : sans données, ni nom ni lieu ni carte.
  const vide = pageAncienneFiche({ id: 'x-2026-12-19' });
  assert.doesNotMatch(vide, /retiree-nom|<article class="carte/);
  // Fiche complète : nom, ville et lieu lus dans ses données Google.
  const ld = `<script type="application/ld+json">${JSON.stringify([{ '@type': 'Event', name: 'N', location: { name: 'Frigo 16', address: { addressLocality: 'Nice' } } }])}</script><article class="fiche x"><h1>N</h1>`;
  assert.deepEqual(infosAncienneFiche(ld), { nom: 'N', ville: 'Nice', lieu: 'Frigo 16', styles: [] });
});

test('panel7 : les outils de test reconnaissent les anciennes fiches à leur repère (plus seulement au refresh)', () => {
  for (const f of ['tester-site.cjs', 'revue-visuelle.cjs', 'tester-robustesse.cjs', 'audit-seo.mjs']) assert.match(outil(f), /teufy-ancienne-fiche/, f);
});

test('panel7 : arabe standard (aucun mot de dialecte en cache), dialecte refusé à l\'entrée du cache, « À propos » relu', () => {
  const dialecte = Object.entries(TR).filter(([k, v]) => k.startsWith('ar|') && RE_DIALECTE_AR.test(v));
  assert.deepEqual(dialecte.map(([k]) => k), []);
  assert.equal(traductionValable('ar', 'Comment on choisit tes soirées', 'إزاي بنختار سهراتك'), false);
  assert.equal(traductionValable('ar', 'Comment on choisit tes soirées', 'كيف نختار سهراتك'), true);
  assert.equal(TR['ar|8497f2bfe90d'], 'كيف نختار <em>سهراتك</em>');
  assert.match(TR['ar|a1c84bffaa25'], /يجوب/);
  assert.match(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /Modern Standard Arabic/);
});

test('panel7 : « CGU · CGV » traduits dans le pied de page des 5 autres langues', () => {
  for (const l of LANGUES) {
    const g = P.gabarit({ lang: l, t: TXT[l], titre: 'T', description: 'D', chemin: 'x/', base: '../', corps: '<p>c</p>', compte: '@teufy_official' });
    const pied = g.slice(g.indexOf('<footer>'), g.indexOf('</footer>'));
    assert.ok(pied.includes(`cgu/">${CGU_CGV[l][0].replace(/'/g, /^(fr|en|it|es)$/.test(l) ? '’' : '&#39;')}</a>`), l);
    if (l !== 'fr') assert.doesNotMatch(pied, />CGU<|>CGV</, l);
  }
});

test('panel7 : « Pour rentrer » renvoie au site officiel vérifié du réseau (jamais inventé), rien hors Côte et Var', () => {
  assert.equal(reseauOfficiel(S({ ville: 'Monaco' })).url, 'https://www.cam.mc/');
  assert.equal(reseauOfficiel(S({ ville: 'Juan-les-Pins' })).url, 'https://www.envibus.fr/');
  assert.equal(reseauOfficiel(S({ ville: 'Menton' })).url, 'https://www.zestbus.fr/');
  assert.equal(reseauOfficiel(S({ ville: 'Nice' })).url, 'https://www.lignesdazur.com/'); // confirmé le 09/12/2026 (nice.fr)
  assert.equal(reseauOfficiel(S({ ville: 'Montpellier', zone: 'occitanie' })), null);
  for (const r of [...RESEAUX_OFFICIELS, RESEAU_REGIONAL]) { assert.match(r.url, /^https:\/\//); assert.match(r.verifie, /^\d{4}-\d{2}-\d{2}$/); }
  for (const l of LANGUES) {
    const m = P.pageSoiree({ lang: l, t: TXT[l], tr: (x) => x, base: '../../', compte: '@teufy_official', T: {}, chemin: 'soiree/essai/', s: S({ ville: 'Antibes' }), soirees: [], maj: '', lieux: [] });
    assert.match(m, /class="lien lien-reseau" href="https:\/\/www\.envibus\.fr\/" target="_blank" rel="noopener">[^<]+Envibus<\/a>/, l);
  }
  assert.equal(lienRentrer(S({ zone: 'france', ville: 'Paris' }), TXT.fr), '');
});

test('panel7 : la date ne laisse jamais un point qui pend (heure collée, rien sans heure)', () => {
  assert.equal(heureCollee(S(), TXT.en), ',\u00a011\u00a0pm'); // panel tour 23 : heures anglaises en « 11 pm »
  assert.equal(heureCollee(S({ heureInconnue: true }), TXT.en), '');
  P.vignetteTexte(true);
  const v = P.vignette(S({ heureInconnue: true }), '', TXT.en, 'en');
  P.vignetteTexte(false);
  assert.doesNotMatch(v, /·\s*<\/span>|·\s*$/);
});

test('panel7 : légendes sans pression (pas de « vont partir vite », « sold out », « c\'est complet »)', () => {
  const ch = { pick: (_k, l) => l.join(' | '), pickMany: (_k, l) => l };
  const c = captionBonPlan({ variante: 'a-reserver', events: [], ch, r: {} });
  assert.doesNotMatch(c, /partir vite|sold out|c'est complet/i);
  assert.equal(postSansPression({ titre: 'Petit conseil : ces soirées vont partir vite.' }), false);
  assert.equal(postSansPression({ titre: "À réserver maintenant, pas le jour J. Les dates qu'on surveille" }), false);
  assert.equal(postSansPression({ titre: 'Les incontournables techno en décembre.' }), true);
  for (const l of LANGUES.filter((x) => x !== 'fr')) assert.doesNotMatch(titrePostLangue('Une légende jamais traduite xyz', l), /légende/, l);
  assert.equal(titrePostLangue('Une légende', 'fr'), 'Une légende');
});

test('panel7 : « Musique » des fiches de clubs traduite style par style (plus de « Électro » en anglais)', () => {
  assert.equal(stylesLangue('House · Deep house · Électro', 'en'), 'House · Deep house · Electro');
  assert.equal(stylesLangue('House · Électro', 'fr'), 'House · Électro');
  assert.doesNotMatch(TR['en|a5f2367e2b50'], /Le 109 redecorated/);
});

test('panel7 : /festivals/ hors saison sans bloc vide (une phrase en tête du guide)', () => {
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(src, /const horsSaison = \(html\) => \(soirees\.length \? html :/);
  assert.doesNotMatch(src, /`<p class="vide">\$\{esc\(t\.festAgendaVide\)\}<\/p>`/);
});

test('panel7 : « Voir plus » sans « N left » ni « quedan » (aligné sur app.js)', () => {
  for (const l of LANGUES) {
    assert.match(TXT[l].js.voirPlus, /\{n\}/, l);
    assert.doesNotMatch(TXT[l].js.voirPlus, /left|quedan|ancora|encore|متبقية|还有/, l);
    assert.doesNotMatch(TXT[l].resultats, /\(s\)|\/i/, l);
  }
});

test('panel7 : âge minimum de la soirée (lot données) affiché avant celui du lieu, jamais inventé', () => {
  const avec = P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: {}, chemin: 'soiree/essai/', s: S({ age_min: 18 }), soirees: [], maj: '', lieux: [] });
  assert.match(avec, />18\+</);
  const sans = P.pageSoiree({ lang: 'fr', t: TXT.fr, tr: (x) => x, base: '../../', compte: '@teufy_official', T: {}, chemin: 'soiree/essai/', s: S({ age_min: 99 }), soirees: [], maj: '', lieux: [] });
  assert.doesNotMatch(sans, />99\+</);
  assert.match(readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8'), /age_min: ageMinSoiree\(e\.age_min\)/);
});

// Panel tour 8 : le lien régional ne se fait plus passer pour le réseau de la ville ; Toulon a le Réseau Mistral.
test('pour rentrer : réseau régional nommé comme tel, Mistral à Toulon', async () => {
  const { lienRentrer } = await import('../src/site.mjs');
  assert.match(lienRentrer({ ville: 'Grasse' }, { locale: 'fr' }), /Cars régionaux : ZOU/); // Nice : Lignes d'Azur depuis le 09/12 (panel9-site)
  assert.match(lienRentrer({ ville: 'Toulon' }, { locale: 'fr' }), /reseaumistral\.com/);
});
