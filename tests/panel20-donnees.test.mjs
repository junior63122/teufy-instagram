// Panel simulé, tour 20 (09/12/2026), lot données : cas réels relevés par le panel. Aucun appel réseau, aucune IA.
import { avecWebFige, avecBilletteriesFigees } from './soirees-figees.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractEvents } from '../src/extract.mjs';
import { organisateurDeLaSoiree, collaborationDuTexte, nomDeLAnnuaire, casseMots } from '../src/organisateur-texte.mjs';
import { correspond } from '../src/comptes.mjs';
import { liensPropres, organisateurDuLien, siteDuLieu } from '../src/filtre-agenda.mjs';
import { boutonOrga, faitAbonnes, imageDeLaSource, creditSoiree } from '../src/site.mjs';

const lire = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));

// Page Eventbrite publique (extrait) : le résumé seul dans le JSON-LD, la description complète dans les modules de la page.
const PAGE_EB = `<html><head><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: 'ROOTS REGGAE VIBES – Marcus Davidson & Wax Digga au Quartier du Poulpe',
  startDate: '2026-12-12T20:00:00+01:00', url: 'https://www.eventbrite.com/e/roots-reggae-vibes-tickets-2005563186479', description: 'Une soirée 100 % reggae, entre rythmes jamaïcains, vibrations positives et culture sound system !',
  organizer: { '@type': 'Organization', name: 'LE QUARTIER DU POULPE' }, location: { '@type': 'Place', name: 'Le Quartier du Poulpe', address: { '@type': 'PostalAddress', addressLocality: 'Nice' } } })}</script>
<script>window.__SERVER_DATA__ = ${JSON.stringify({ event_listing_response: { structuredContent: { modules: [{ type: 'text', text: '<br><p>Reggae Lovers 06 vous donne rendez-vous au Quartier du Poulpe.</p><p>🎟️ Entrée : 10 € sur place</p><p>Une soirée présentée par Reggae Lovers 06.</p>' }, { type: 'image', url: 'x' }] } } })};</script></head></html>`;

test('Roots Reggae : description complète de la page Eventbrite gardée à part, « présentée par Reggae Lovers 06 » crédité', () => {
  const [e] = extractEvents(PAGE_EB, { source: 'eventbrite', baseUrl: 'https://www.eventbrite.com/' });
  assert.match(e.texte_complet, /Une soirée présentée par Reggae Lovers 06\./);
  assert.doesNotMatch(e.texte_complet, /<p>|<br>/);
  assert.equal(e.description, 'Une soirée 100 % reggae, entre rythmes jamaïcains, vibrations positives et culture sound system !'); // jamais affichée telle quelle
  assert.equal(organisateurDeLaSoiree(e), 'Reggae Lovers 06');
  // Le nom écrit passe devant l'organisateur de la billetterie (ici le bar, qui vend les places).
  assert.equal(creditSoiree(e).organisateur, 'Reggae Lovers 06');
});

test('Roots Reggae et Twiga : relevés gardés avec le texte complet et l’organisateur de la billetterie', () => {
  const bil = avecBilletteriesFigees(lire('contenus/billetteries.json').evenements);
  const roots = bil.filter((e) => /roots-reggae-vibes/.test(e.url || ''));
  assert.ok(roots.length && roots.every((e) => /présentée par Reggae Lovers 06/.test(e.texte_complet || '')));
  const twiga = bil.filter((e) => /xceed\.me\/fr\/monaco\/event\/new-years-eve-2026-4/.test(e.url || ''));
  assert.ok(twiga.length && twiga.every((e) => e.organisateur === 'Twiga Monte Carlo'));
  assert.equal(creditSoiree({ ...twiga[0], venue: 'Twiga' }).organisateur, 'Twiga Monte Carlo');
});

test('NŌR : « A creative collaboration / Maison ALEXIA × HOBI » lu sur l’affiche, crédité seulement s’il est confirmé', () => {
  const ocr = '———@ o—=\n+e\n1 À\nNOR\nNIGHTS\nORIENTAL\nRHYTHMS\n+\nA CREATIVE COLLABORATION\nMaison ALEXIA x HOBI\nORIENTAL\nAFRO\nMEDITERRANEAN';
  assert.deepEqual(collaborationDuTexte(ocr), ['Maison Alexia × Hobi']);
  assert.equal(casseMots('Maison ALEXIA'), 'Maison Alexia');
  assert.ok(nomDeLAnnuaire('Maison Alexia × Hobi', ['maisonalexia']));
  assert.ok(!nomDeLAnnuaire('Maison Alex', ['maisonalexia'])); // jamais un nom coupé
  const e = { name: 'NŌR - Nights Oriental Rhythms · Édition #2', venue: 'So Blue Hôtel Restaurant', instagram: ['sobluehotel', 'nor_nights'] };
  assert.equal(organisateurDeLaSoiree(e, ocr), 'Maison Alexia × Hobi'); // @maisonalexia : compte d'organisateur connu (contenus/organisateurs.json)
  assert.equal(organisateurDeLaSoiree({ name: 'Soirée', instagram: [] }, 'A CREATIVE COLLABORATION\nPierre DUPONTEL x HOBI'), ''); // rien ne le confirme
  assert.equal(organisateurDeLaSoiree({ name: 'Soirée' }, 'en collaboration'), '');
});

test('La Tocardise : le compte @_lestocards_ (« LES TOCARDS ») est reconnu pour « La Tocardise – édition Hard »', () => {
  const fiche = { ok: true, nom: 'LES TOCARDS', bio: 'Diffuseurs de Dopamine' };
  assert.ok(correspond('_lestocards_', fiche, ['Green Musik', 'La Tocardise – édition Hard']));
  assert.ok(!correspond('_lestocards_', fiche, ['Green Musik', 'Techno Hard'])); // aucun mot du nom : pas de rapprochement
  assert.ok(!correspond('lesnuits', { ok: true, nom: 'LES NUITS' }, ['Nuitsdorées'])); // racine trop courte (5 lettres)
});

test('Aztek x Club Sonore : page d’organisateur Shotgun = source affichée et organisateur écrit dans le titre', () => {
  const e = { name: 'Aztek X Club Sonore X Playa Chica - New Year Eve 31.12', venue: 'Playa Chica', url: 'https://shotgun.live/fr/organizers/club-sonore', lien_verifie: 'https://shotgun.live/fr/organizers/club-sonore', offres: [{ url: 'https://shotgun.live/fr/organizers/club-sonore', prix: null }] };
  const x = liensPropres(e, new Set());
  assert.equal(x.url, ''); // jamais un bouton « Billets » vers une page générale
  assert.equal(x.source_page, 'https://shotgun.live/fr/organizers/club-sonore');
  assert.equal(x.organisateur, 'Club Sonore');
  assert.deepEqual(x.billetterie_organisateur, { url: 'https://shotgun.live/fr/organizers/club-sonore', compte: '' });
  // Adresse qui ne reprend pas le titre : rien de crédité.
  assert.deepEqual(organisateurDuLien({ name: 'Nouvel An au Club', url: 'https://shotgun.live/fr/organizers/panda-events' }), {});
  assert.deepEqual(organisateurDuLien({ name: 'Aztek X Club Sonore', organisateur: 'Aztek', url: 'https://shotgun.live/fr/organizers/club-sonore' }), {});
});

test('Nouvel An Je Dis Techno : la page Shotgun lue reste la source ; jamais une page morte, d’accueil ou de recherche', () => {
  const e = { name: 'Nouvel An : Je Dis Techno + After', url: 'https://shotgun.live/fr/cities/cote-d-azur', lien_verifie: 'https://shotgun.live/fr/cities/cote-d-azur' };
  assert.equal(liensPropres(e, new Set()).source_page, 'https://shotgun.live/fr/cities/cote-d-azur');
  assert.equal(liensPropres(e, new Set(['domaine:shotgun.live'])).source_page, undefined); // lien mort : jamais une source
  assert.equal(liensPropres({ name: 'X', url: 'https://www.weezevent.com/' }, new Set()).source_page, undefined);
  assert.equal(liensPropres({ name: 'X', url: 'https://shotgun.live/fr/search?q=x' }, new Set()).source_page, undefined);
});

test('Site officiel du lieu (bio du compte confirmé du lieu) quand la fiche n’a qu’Instagram', () => {
  const comptes = { _boka_officiel_: { ok: true, site: 'http://www.bokaclub.fr/' }, honey: { ok: true, site: 'https://linktr.ee/honey' }, bar: { ok: true, site: 'https://shotgun.live/events/autre-soiree' }, kosma: { ok: true, site: 'https://www.kosmaclub.com/' }, faux: { ok: false, site: 'https://faux.fr' } };
  const opts = { comptes, lieux: { boka: '_boka_officiel_', honey: 'honey', kosma: 'kosma', faux: 'faux' }, confirmes: () => [] };
  assert.equal(siteDuLieu({ name: 'BLACKOUT PARTY', venue: 'Boka Club', url: 'https://www.instagram.com/p/x/' }, opts).site_lieu, 'https://www.bokaclub.fr');
  assert.equal(siteDuLieu({ name: 'X', venue: 'Honey Club' }, opts).site_lieu, undefined); // page de liens : non
  assert.equal(siteDuLieu({ name: 'X', venue: 'Faux' }, opts).site_lieu, undefined); // compte non vérifié : non
  assert.equal(siteDuLieu({ name: 'X', venue: 'Boka Club', offres: [{ url: 'https://shotgun.live/events/x' }] }, opts).site_lieu, undefined); // billetterie : inutile
  assert.equal(siteDuLieu({ name: 'X', venue: 'Boka Club', billetterie_organisateur: { url: 'https://shotgun.live/venues/y' } }, opts).site_lieu, undefined);
  // Compte de la soirée au nom du lieu (Bull-Dog Pub Pompei) ; une billetterie d'une autre soirée en bio n'est jamais prise.
  const opts2 = { comptes: { bulldogpompeipub: { ok: true, site: 'https://www.bulldogpompei.com/' }, 'le.bar.ephemere': { ok: true, site: 'https://shotgun.live/events/noche' } }, lieux: { 'auberge tao': 'le.bar.ephemere' }, confirmes: (e) => e.instagram || [] };
  assert.equal(siteDuLieu({ name: '2027 New Year Party', venue: 'Bull-Dog Pub Pompei', instagram: ['bulldogpompeipub'] }, opts2).site_lieu, 'https://www.bulldogpompei.com');
  assert.equal(siteDuLieu({ name: 'Réveillon', venue: 'Auberge TAO', instagram: ['le.bar.ephemere'] }, opts2).site_lieu, undefined);
  // Rendu : simple lien « Site du lieu », jamais présenté comme les billets ; rien quand la soirée a sa billetterie.
  const s = { nom: 'BLACKOUT PARTY', url: 'https://www.instagram.com/p/x/', offres: [], siteLieu: 'https://www.bokaclub.fr' };
  assert.match(boutonOrga(s, 'fr'), /class="lien-orga lien-site-lieu" href="https:\/\/www\.bokaclub\.fr"[^>]*>Site du lieu</);
  assert.match(boutonOrga(s, 'en'), />Venue website</);
  assert.equal(boutonOrga({ ...s, url: 'https://shotgun.live/events/blackout' }, 'fr'), '');
});

test('Fiche : la ligne « Infos relevées sur… » utilise aussi la page source quand le lien de la soirée a été retiré', () => {
  const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.match(src, /<p class="source-fiche">\$\{s\.url \|\| s\.sourcePage \?/);
  assert.match(src, /sourcePage: \/\^https:/);
});

test('/presse/ : abonnés Instagram (chiffre publiable) avec la date du relevé ; rien sans relevé daté', () => {
  const A = { abonnes: [{ date: '2026-12-08', n: 14393 }, { date: '2026-12-09', n: 14391 }] };
  assert.equal(faitAbonnes('fr', A).replace(/\s/g, ' '), '<li>14 k abonnés sur Instagram (relevé du 9 décembre 2026).</li>');
  assert.match(faitAbonnes('en', A), /14k Instagram followers \(as of 9 December 2026\)/);
  assert.equal(faitAbonnes('fr', { abonnes: [{ n: 14391 }] }), '');
  assert.equal(faitAbonnes('fr', {}), '');
});

test('/noel/ Bandol : page officielle de l’Office de Tourisme et son visuel, rien de plus que ce qu’elle écrit', () => {
  const b = avecWebFige(lire('evenements-web.json').evenements).filter((e) => e.name === 'Soirées DJ du Village de Noël de Bandol');
  assert.equal(b.length, 4);
  for (const e of b) {
    assert.equal(e.url, 'https://www.bandoltourisme.fr/agenda/soirees-dj/');
    assert.match(e.image, /^https:\/\/www\.bandoltourisme\.fr\/wp-content\//);
    assert.ok(imageDeLaSource(e)); // image de la source même : gardée sans lecture par IA
    assert.equal(e.price, null); // « gratuit » n'est pas écrit sur la page officielle
    assert.doesNotMatch(`${e.description} ${e.accroche}`, /gratuit|bars?\b/i);
    assert.ok(!/provence-alpes-cotedazur\.com\/fiche\/soirees-dj-8041695/.test(JSON.stringify(e.offres))); // ancien lien : page de test
  }
});

test('Jimmy’z et Nikki Beach Monte-Carlo : vrai site officiel (image de partage = photo du lieu)', () => {
  const L = lire('contenus/lieux-manuels.json').lieux;
  assert.equal(L.find((l) => l.nom === 'Jimmy’z Monte-Carlo').site, 'https://www.montecarlosbm.com/fr/nightlife/jimmyz-monte-carlo'); // jimmyz.com : domaine parqué
  assert.equal(L.find((l) => l.nom === 'Nikki Beach Monte-Carlo').site, 'https://nikkibeach.com/monte-carlo/'); // /monaco : 404
  assert.equal(L.find((l) => l.nom === 'Jimmy’z' && l.ville === 'Monaco').site, 'https://www.montecarlosbm.com/fr/nightlife/jimmyz-monte-carlo'); // lieu relevé automatiquement, corrigé
  assert.ok(!L.some((l) => /jimmyz\.com/.test(l.site || '')));
});
