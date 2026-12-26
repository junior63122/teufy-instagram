// 08/12/2026 (panel critique simulé, tour 1) : fiche soirée lisible dès le premier écran, cartes sans fausse photo,
// numéros d'urgence visibles, chiffres non publiables retirés, villes et totaux cohérents, titres sans « … ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pourTests as P, sansTailleEquipe, villeLieu, lieuxNuit, titreCourt, titrePage, couperMot, URGENCES, PERIMETRE_SOIREES } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const t = TXT.fr, tr = (x) => x;
const S = { id: 'essai', nom: 'Hard Techno Night', debut: '2026-12-12T23:00:00+01:00', fin: '2026-12-13T05:00:00+01:00', jour: '2026-12-12', lieu: 'Le Club', ville: 'Nice', adresse: '', prix: 15, offres: [], styles: ['techno'], tags: [], genres: 'Techno', url: 'https://shotgun.live/fr/events/hard-techno-night', filtreVille: 'nice', zone: 'cote' };
const fiche = (s = S) => P.pageSoiree({ lang: 'fr', t, tr, base: '../../', compte: '@teufy_official', T: { directeur: 'X', nbPartenaires: '200' }, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux: [] });
const main = (html) => html.slice(html.indexOf('<main'));

test('fiche soirée : nom, date, heure, prix et Billets avant l\'affiche', () => {
  const m = main(fiche({ ...S, affiche: 'site/affiches/x.jpg', dims: [1080, 1350] }));
  const pos = (re) => m.search(re);
  const affiche = pos(/class="fiche-affiche/);
  for (const re of [/<h1>Hard Techno Night<\/h1>/, /Samedi 12 décembre\s·\s23h00/, /dès 15 €/, /aria-label="Billets : Hard Techno Night"/]) {
    assert.ok(pos(re) > 0 && pos(re) < affiche, `${re} doit précéder l'affiche`);
  }
  assert.match(m, /– 05h00/); // heure de fin donnée par la billetterie
  assert.equal((m.match(/<h1/g) || []).length, 1);
});

test('fiche soirée : pas d\'heure de fin ni d\'âge inventés', () => {
  const m = main(fiche({ ...S, fin: '' }));
  assert.doesNotMatch(m, /23h00 – /);
  assert.doesNotMatch(m, /<dt>Âge<\/dt>/);
});

test('cartes : « Billets » et « Voir la soirée » ont un nom accessible avec le nom de la soirée', () => {
  const c = P.carte(S, { t, base: '', lang: 'fr' });
  assert.match(c, /aria-label="Billets : Hard Techno Night">Billets</);
  assert.match(c, /aria-label="Voir la soirée : Hard Techno Night">/);
});

test('soirée sans affiche : carte typographique, jamais de photo « Illustration » (quand le directeur l\'a validée)', () => {
  P.vignetteTexte(true);
  const c = P.carte({ ...S, genres: 'Latino', techno: false }, { t, base: '', lang: 'fr' });
  assert.doesNotMatch(c, /Illustration|site\/ambiance\//);
  assert.match(c, /vignette-typo/);
  const v = P.vignette(S, '', t);
  assert.match(v, /Hard Techno Night/); assert.match(v, /Samedi 12 décembre/); assert.match(v, /Le Club · Nice/); assert.match(v, /TECHNO|Techno/);
  assert.match(v, /--a:rgb\(255,90,60\)/); // corail de la DA
  P.vignetteTexte(false);
});

test('sans validation du directeur : la photo « Illustration » demandée le 08/12/2026 reste', () => {
  P.vignetteTexte(false);
  assert.doesNotMatch(P.vignette({ ...S, nom: 'Autre soirée' }, '', t), /vignette-typo/);
});

test('Bien sortir : numéros d\'urgence en tête, en liens d\'appel et SMS, hors des volets', () => {
  const h = main(P.pageBienSortir({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'bien-sortir/', maj: '' }));
  const urg = h.indexOf('class="urgences"');
  assert.ok(urg > 0 && urg < h.indexOf('<details'));
  for (const n of ['112', '15', '17', '18', '3919']) assert.match(h, new RegExp(`href="tel:${n}"`));
  assert.match(h, /href="sms:114"/); assert.match(h, /href="tel:0800231313"/);
  assert.doesNotMatch(h, /<summary>112<\/summary>/);
  assert.equal(URGENCES.length, 7);
});

test('À propos : aucun chiffre non publiable (CA, bénéfice, téléchargements, taille de l\'équipe)', () => {
  const T = { nbPartenaires: '200', entreprise: { chiffre_affaires: '≈ 400 000 €', benefice: '≈ 160 000 €', telechargements: '15 000', chiffre_affaires_legende: 'x', benefice_legende: 'y', telechargements_legende: 'z' } };
  const h = P.chiffresTeufy({ tr, T, nb: 84 });
  assert.doesNotMatch(h, /400 000|160 000|15 000/);
  assert.match(h, /<strong>84<\/strong><span>soirées à venir sur la Côte d&#39;Azur et dans le Var/);
  assert.match(h, /200\+/);
  for (const l of LANGUES) {
    assert.doesNotMatch(sansTailleEquipe(TXT[l].bio), /dizaine|about ten|decina|decena|约十人|عشرة/, l);
    assert.doesNotMatch(sansTailleEquipe(TXT[l].apDesc('Junior William Joyant', 200)), /dizaine|about ten|decina|decena|约十人|عشرة/, l);
    assert.match(sansTailleEquipe(TXT[l].apDesc('Junior William Joyant', 200)), /200/, l);
  }
  assert.equal(PERIMETRE_SOIREES, "sur la Côte d'Azur et dans le Var");
});

test('Partenaires : plus de « personnes touchées par post » (portée non publiable)', () => {
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /tr\('personnes touchées par post'\)/);
  assert.doesNotMatch(src, /E\.chiffre_affaires|E\.benefice/);
});

test('villes des lieux : une seule écriture par commune', () => {
  assert.equal(villeLieu('Saint‑Tropez'), 'Saint-Tropez');
  assert.equal(villeLieu('Monaco – Monte‑Carlo'), 'Monaco');
  assert.equal(villeLieu('Monte-Carlo'), 'Monaco');
  assert.equal(villeLieu('Fréjus (Saint-Aygulf)'), 'Fréjus');
  assert.equal(villeLieu('Nice'), 'Nice');
});

test('Clubs & bars et Ce soir comptent les mêmes lieux', () => {
  const L = [{ type: 'club' }, { type: 'bar' }, { type: 'salle' }, { type: 'lounge' }];
  assert.equal(lieuxNuit(L).length, 3);
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(src, /function pageCeSoir[\s\S]{0,600}const L = lieuxNuit\(lieux\)/);
  assert.match(src, /function pageLieux[^\n]*\n[^\n]*lieux = lieuxNuit\(tousLieux\)/);
});

test('titres : jamais de « … » écrit en dur', () => {
  const long = 'AFRO HEAT’S THURSDAY : le nouveau rendez-vous du jeudi à Marseille pour toute la scène afro de la ville';
  assert.doesNotMatch(titrePage(`${long} · Teufy`), /…/);
  assert.match(titrePage(`${long} · Teufy`), / \| Teufy$/);
  assert.doesNotMatch(titreCourt([long, 'sam. 12 déc.', 'Le Club']), /…/);
  // Audit du 25/12/2026 : sujet d'abord, marque ensuite, 60 caractères au plus.
  assert.equal(titrePage("Soirées Côte d'Azur ce soir : Nice, Cannes, Monaco · Teufy"), "Soirées Côte d'Azur ce soir : Nice, Cannes, Monaco | Teufy");
  assert.equal(titrePage("Teufy · Soirées à Nice"), "Soirées à Nice | Teufy");
  assert.equal(couperMot('un deux trois quatre', 12), 'un deux');
});

test('pas d\'emoji dans les titres de la page dates, plus de suggestion d\'after sur une fiche', () => {
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /'🌅'/);
  assert.doesNotMatch(src, /tr\('Après : manger tard ou finir en after'\)/);
});

test('étiquette « Partenaire » au singulier, expliquée', () => {
  const html = P.carteLieu({ nom: 'Bar X', type: 'bar', ville: 'Nice', slug: 'bar-x-nice', partenaire: true }, { t, tr, base: '', lang: 'fr' });
  assert.match(html, />Partenaire</);
  assert.match(html, /title="Lieu partenaire de Teufy/);
  assert.doesNotMatch(html, />Partenaires</);
});

test('pluriels : jamais de « s » en chinois ni en arabe, règles par langue', async () => {
  const { pl } = await import('../src/site.mjs');
  assert.equal(pl(3, '场派对', 'zh'), '3 场派对');
  assert.equal(pl(3, 'سهرة', 'ar'), '3 سهرة');
  assert.equal(pl(3, 'soirée'), '3 soirées');
  assert.equal(pl(1, 'soirée'), '1 soirée');
  assert.equal(pl(3, 'party', 'en'), '3 parties');
  assert.equal(pl(3, 'serata', 'it'), '3 serate');
  assert.equal(pl(3, 'fiesta', 'es'), '3 fiestas');
});

test('traductions : une copie du français ou du latin en zh/ar n\'entre pas dans le cache', async () => {
  const { traductionValable } = await import('../src/site.mjs');
  assert.equal(traductionValable('en', 'Les soirées de ce soir', 'Les soirées de ce soir'), false);
  assert.equal(traductionValable('en', 'Les soirées de ce soir', "Tonight's parties"), true);
  assert.equal(traductionValable('zh', 'Manger tard', 'Late food'), false);
  assert.equal(traductionValable('zh', 'Manger tard', '深夜美食'), true);
  assert.equal(traductionValable('ar', 'Partenaire', 'Partner'), false);
  assert.equal(traductionValable('en', 'Techno', 'Techno'), true);
  assert.equal(traductionValable('it', 'x', ''), false);
});

test('carte sans affiche : étiquette de secours traduite', () => {
  // Le cache de traductions n'est chargé qu'à la construction : on vérifie que le texte passe par la traduction.
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(src, /: trad\(lang, 'Soirée'\);/); // tour 5 : la carte texte reçoit la langue
  assert.match(src, /: vignette\(s, base, t, lang\)/);
});

test('annonces regroupées : les autres dates restent visibles (carte et fiche)', () => {
  const s = { ...S, autres_dates: ['2026-12-19T23:00:00+01:00', '2026-12-26T23:00:00+01:00'] };
  const c = P.carte(s, { t, base: '', lang: 'fr' });
  assert.match(c, /Autres dates\s:\s19\sdéc, 26\sdéc/);
  assert.match(main(fiche(s)), /class="fc-autres">Autres dates\s:\s19\sdéc, 26\sdéc/);
  assert.doesNotMatch(P.carte(S, { t, base: '', lang: 'fr' }), /Autres dates/);
});
