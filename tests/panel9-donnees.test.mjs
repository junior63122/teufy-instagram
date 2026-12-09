// Panel tour 9 (09/12/2026), lot données : vraies affiches et vrais liens de billetterie, sans rien inventer ni contourner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { soireeLe109, soireesLe109, liensLe109, isoParis } from '../src/sources.mjs';
import { fusionner } from '../src/recherche.mjs';
import { imageEvenementJsonLd, aChercher, pageEvenement } from '../src/affiches-sources.mjs';
import { estMort, liensMorts } from '../src/filtre-agenda.mjs';

// Extrait réduit de https://le109.nice.fr/programmation/brodinski (relevé le 09/12/2026).
const PAGE_BRODINSKI = `<html><head>
<meta property="og:title" content="BRODINSKI - vendredi 11 d&eacute;cembre 2026 | Le 109 - Nice">
<meta property="og:image" content="https://le109.nice.fr/thumbs/600x315c/2026-08/capture-d-e-cran-2026-08-17-a-10.42.26.png">
</head><body>
<a href="https://le109.nice.fr/files/2026-08/capture-d-e-cran-2026-08-17-a-10.42.26.png"><img src="/thumbs/1024x562r/2026-08/capture-d-e-cran-2026-08-17-a-10.42.26.png"></a>
<p>vendredi 11 décembre 2026 à 20h00</p><h1>BRODINSKI</h1><h2>BRODINSKI au Frigo 16</h2><p>+ TOBHI TM &amp; Friends</p>
<p>à partir de 15€</p><a class="button" href="https://www.panda-events.com/evenement/brodinsky/" target="_blank">Réserver</a>
</body></html>`;

test('Le 109 : la page « programmation » donne l’affiche en grand, la date, l’heure, le prix et le lien Réserver', () => {
  const e = soireeLe109(PAGE_BRODINSKI, 'https://le109.nice.fr/programmation/brodinski');
  assert.equal(e.name, 'BRODINSKI');
  assert.equal(e.start, '2026-12-11T19:00:00.000Z'); // 20 h à Paris (heure d'hiver)
  assert.equal(e.venue, 'Le 109 – Frigo 16');
  assert.equal(e.city, 'Nice');
  assert.equal(e.image, 'https://le109.nice.fr/files/2026-08/capture-d-e-cran-2026-08-17-a-10.42.26.png'); // pas la vignette 600x315
  assert.equal(e.price, 15);
  assert.equal(e.affiche_du_lieu, true);
  assert.deepEqual(e.offres, [{ plateforme: 'panda-events.com', url: 'https://www.panda-events.com/evenement/brodinsky/', prix: 15 }]);
  // Heure de fin seulement si elle est écrite (« De 20h à 04h » → le lendemain).
  const avecFin = soireeLe109(PAGE_BRODINSKI.replace('</body>', '<p>De 20h à 04h, REF poursuit…</p></body>'), 'https://le109.nice.fr/programmation/x');
  assert.equal(avecFin.end, '2026-12-12T03:00:00.000Z');
  assert.equal(e.end, undefined);
});

test('Le 109 : exposition, journée ou concert de l’après-midi = pas une soirée', () => {
  const expo = `<meta property="og:title" content="Oh ! Oh ! Oh ! - vendredi 11 décembre 2026 | Le 109 - Nice"><p>Du 11 décembre au 13 décembre 2026</p>`;
  assert.equal(soireeLe109(expo, 'https://le109.nice.fr/programmation/oh-oh-oh'), null);
  const apresMidi = PAGE_BRODINSKI.replace('à 20h00', 'à 14h00');
  assert.equal(soireeLe109(apresMidi, 'https://le109.nice.fr/programmation/x'), null);
  assert.equal(soireeLe109('<p>rien</p>', 'https://le109.nice.fr/programmation/x'), null);
  // Sortie de résidence de danse à 19 h, hors du Frigo 16 (« Mon futur ne sera pas mon passé », relevé du 09/12/2026).
  const danse = `<meta property="og:title" content="Mon futur ne sera pas mon passé - jeudi 10 décembre 2026 | Le 109 - Nice"><p>jeudi 10 décembre 2026 à 19h00</p><p>Ouverture studio</p>`;
  assert.equal(soireeLe109(danse, 'https://le109.nice.fr/programmation/mon-futur'), null);
});

test('Le 109 : la page d’accueil liste les pages, lues une à une ; les soirées passées sont écartées', async () => {
  const accueil = '<a href="/programmation/brodinski">a</a><a href="/programmation/brodinski">b</a><a href="/programmation/vieille">c</a><a href="/agenda">d</a>';
  assert.deepEqual(liensLe109(accueil), ['https://le109.nice.fr/programmation/brodinski', 'https://le109.nice.fr/programmation/vieille']);
  const pages = { 'https://le109.nice.fr/programmation/brodinski': PAGE_BRODINSKI, 'https://le109.nice.fr/programmation/vieille': PAGE_BRODINSKI.replace('2026 | Le', '2025 | Le').replace('11 décembre 2026', '12 décembre 2025') };
  const evs = await soireesLe109(accueil, 'https://le109.nice.fr/', { lire: async (u) => pages[u], pause: 0, now: Date.parse('2026-12-09T12:00:00Z') });
  assert.deepEqual(evs.map((e) => e.name), ['BRODINSKI']);
});

test('heure de Paris : hiver +01:00, été +02:00', () => {
  assert.equal(isoParis(2026, 12, 31, 23, 0), '2026-12-31T22:00:00.000Z');
  assert.equal(isoParis(2027, 7, 14, 22, 30), '2027-07-14T20:30:00.000Z');
});

test('fusion : l’affiche officielle du lieu remplace la vignette Ticketmaster d’une autre soirée, le reste de la fiche est gardé', () => {
  const tm = { source: 'web', confiance: 1, name: 'BRODINSKI (+ Tobhi TM & Friends / Lariate Club)', start: '2026-12-11T19:00:00.000Z', venue: 'Le 109 - Frigo 16', city: 'Nice', url: 'https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085', image: 'https://assets.tmassets.fr/image/upload/v1785414458/mediaflows/event%20image%20final/a_669387.jpg', price: 15 };
  const lieu = soireeLe109(PAGE_BRODINSKI, 'https://le109.nice.fr/programmation/brodinski');
  for (const ordre of [[tm, lieu], [lieu, tm]]) {
    const out = fusionner(ordre.map((x) => ({ ...x })));
    assert.equal(out.length, 1);
    assert.equal(out[0].image, lieu.image);
    assert.ok(out[0].offres.some((o) => /panda-events/.test(o.url)));
  }
  // Une soirée saisie par l'équipe garde son affiche.
  const manuel = fusionner([{ ...tm, manuel: true, image: 'https://teufyparty.com/contenus/affiches-manuelles/b.jpg' }, { ...lieu }]);
  assert.equal(manuel[0].image, 'https://teufyparty.com/contenus/affiches-manuelles/b.jpg');
});

test('Le 109 est une source de config.json, comptée par la veille technique', () => {
  const cfg = JSON.parse(readFileSync('config.json', 'utf8'));
  assert.deepEqual(cfg.sources.le109, ['https://le109.nice.fr/']);
  assert.match(readFileSync('outils/veille-technique.mjs', 'utf8'), /source === 'le109' \? liensLe109\(html\)\.length/);
  // Jamais une source qui refuse les robots.
  assert.ok(!JSON.stringify(cfg.sources).match(/highclub\.fr|ra\.co|shotgun\.live\/fr\/venues|ticketmaster/));
});

test('image de l’événement (JSON-LD) quand la page officielle n’a pas d’og:image, seulement si le nom correspond', () => {
  // Extrait réduit de la page du Grimaldi Forum (Thursday Live Sessions - Dirty Deep, relevé le 09/12/2026).
  const html = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"MusicEvent","name":"THURSDAY LIVE SESSIONS - DIRTY DEEP","startDate":"2026-12-17T18:30:00+01:00","image":["https://www.grimaldiforum.com/medias/content/AGENDA/2026/TLS/dirty-deep.jpg"]}</script>`;
  assert.equal(imageEvenementJsonLd(html, 'Thursday Live Sessions - DIRTY DEEP', 'https://www.grimaldiforum.com/fr/x'), 'https://www.grimaldiforum.com/medias/content/AGENDA/2026/TLS/dirty-deep.jpg');
  assert.equal(imageEvenementJsonLd(html, 'Soirée Shrek', 'https://www.grimaldiforum.com/fr/x'), '');
  assert.equal(imageEvenementJsonLd('<script type="application/ld+json">{"@type":"Organization","name":"Dirty Deep","logo":"x.png"}</script>', 'Dirty Deep', 'https://x.fr/'), '');
  assert.match(readFileSync('outils/images-lieux.mjs', 'utf8'), /imageDePartage\(html, e\.url\) \|\| imageEvenementJsonLd\(html, e\.name, e\.url\)/);
});

test('les soirées dont l’image a été écartée (liste soirees-sans-image.json) sont aussi recherchées', () => {
  const liste = [{ nom: 'DJ K‑NET (after)', jour: '2026-12-20' }];
  assert.equal(aChercher({ name: 'X', image: '' }, liste), true);
  assert.equal(aChercher({ name: 'DJ K‑NET (after)', start: '2026-12-20T20:00:00Z', image: 'https://x/programme.jpg' }, liste), true);
  assert.equal(aChercher({ name: 'DJ K‑NET (after)', start: '2026-12-21T20:00:00Z', image: 'https://x/a.jpg' }, liste), false);
  assert.match(readFileSync('outils/images-lieux.mjs', 'utf8'), /aChercher\(e, SANS_SITE/);
});

test('liens vers des domaines faux : lantre.com (revendeur Apple polonais) et cotedazurdream.com (inexistant)', () => {
  const m = liensMorts();
  assert.equal(estMort('https://lantre.com/', m), true);
  assert.equal(estMort('https://www.lantre.com/soiree/31-12-2026', m), true);
  assert.equal(estMort('https://cotedazurdream.com/soiree/cannes-series-12-dec', m), true);
  assert.equal(estMort('https://le109.nice.fr/programmation/brodinski', m), false);
  assert.equal(pageEvenement('https://www.ticketmaster.fr/fr/manifestation/brodinski-billet/idmanif/677085'), false);
});
