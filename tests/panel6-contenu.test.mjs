// 08/12/2026 : panel critique simulé, tour 6 (lot « contenu ») : infos inconnues regroupées sur la fiche, accès fauteuil avec
// un vrai moyen de contact, lien pour l'organisateur, anciennes fiches qui disent qu'elles ne sont plus au programme,
// « À propos » exact, données Event sans « @pseudo », traductions (styles, compteur d'offres, arabe), « verre avant »
// seulement s'il est utile, premier écran du Nouvel an, adresses hors saison. Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pourTests as P, ligneAcces, pageAncienneFiche, nomAncienneFiche, genresLangue, reouverture, cibleRedirection, ORGA_INCONNU, AU_PROGRAMME } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
const TR = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const tr = (x) => x;
const S = { id: 'essai', nom: 'Hard Techno Night', debut: '2026-12-12T23:00:00+01:00', fin: '', jour: '2026-12-12', lieu: 'Le Club Test', ville: 'Nice', adresse: '', prix: 15, offres: [], styles: ['techno'], tags: [], genres: 'Techno · Électro', url: 'https://shotgun.live/fr/events/hard-techno-night', filtreVille: 'nice', zone: 'cote', artistes: [], instagram: '' };
const T = { directeur: 'X', nbPartenaires: '200' };
const fiche = (s = S, lang = 'fr', lieux = []) => P.pageSoiree({ lang, t: TXT[lang], tr, base: '../../', compte: '@teufy_official', T, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux });
const main = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const ldEvent = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]).find((x) => x['@type'] === 'Event');
const ETRANGERES = LANGUES.filter((l) => l !== 'fr');

test('panel6 : âge, fin et accès inconnus sur une seule ligne discrète, plus trois cases « non précisé »', () => {
  // Adapté au panel tour 26 : la ligne « Accès fauteuil » ne s'affiche que si l'accès est relevé ; même vérification avec un accès connu, et ligne absente sinon.
  const SA = { ...S, accesFauteuil: 'accès de plain-pied' };
  for (const l of LANGUES) {
    const m = main(fiche(SA, l));
    assert.equal((m.match(/class="y-note infos-nc acces-court"/g) || []).length, 1, l);
    assert.equal((main(fiche(S, l)).match(/class="y-note infos-nc acces-court"/g) || []).length, 0, l);
    assert.doesNotMatch(m, /class="age-nc"/, l);
    for (const k of ['ageMin', 'finSoiree', 'accesFauteuil']) assert.ok(!m.includes(`<dt>${TXT[l][k]}</dt>`), `${l} ${k}`);
    for (const k of ['ncTitre', 'ncAge', 'ncFin', 'accesNC', 'accesPlus']) assert.ok(TXT[l][k], `${l} ${k}`);
  }
  // Heure de fin connue : elle reste en case, et sort de la ligne « non précisé ».
  const m = main(fiche({ ...SA, fin: '2026-12-13T05:00:00+01:00' }));
  assert.match(m, /<dt>Fin<\/dt><dd>/);
  assert.doesNotMatch(m.match(/infos-nc acces-court">[^]*?<\/p>/)[0], /heure de fin/);
});

test('panel6 : accès fauteuil, jamais « appelle le lieu » sans numéro ; contact du lieu ou de l\'organisateur', () => {
  for (const l of LANGUES) assert.doesNotMatch(TXT[l].accesNC, /appelle|call|chiama|llama|致电|اتصل/i, l);
  // Adapté au panel tour 26 : la ligne « Accès fauteuil » ne s'affiche que si l'accès est relevé ; même vérification avec un accès connu, et ligne absente sinon.
  const S0 = S, SA = { ...S, accesFauteuil: 'accès de plain-pied' };
  assert.doesNotMatch(main(fiche(S0, 'fr')), /acces-court/);
  const L = { nom: 'Le Club Test', slug: 'le-club-test', instagram: 'leclubtest', type: 'club', ville: 'Nice' };
  assert.match(main(fiche(SA, 'fr', [L])), /infos-nc acces-court">[^]*?<a href="https:\/\/www\.instagram\.com\/leclubtest\/"[^>]*title="@leclubtest" aria-describedby="acces-etat">demander au lieu<\/a>/);
  assert.match(main(fiche(SA, 'fr', [{ ...L, instagram: '' }])), /infos-nc acces-court">[^]*?<a href="\.\.\/\.\.\/clubs-bars\/le-club-test\/"[^>]*>demander au lieu/);
  assert.match(main(fiche({ ...SA, instagram: 'orga_x' })), /infos-nc acces-court">[^]*?<a href="https:\/\/www\.instagram\.com\/orga_x\/"[^>]*>demander à l’organisateur/);
  assert.match(ligneAcces(S0, { t: TXT.en, lang: 'en', base: '../../' }), /infos-nc acces-court"><span class="acces-etat" id="acces-etat">Wheelchair access: not checked by Teufy yet<\/span>[^]*?<a href="(?:mailto:[^"]+|\.\.\/\.\.\/en\/accessibilite\/)"[^>]*>(?:ask us|learn more)</);
});

test('panel6 : « Tu organises cette soirée ? » sur chaque fiche, vers le contact Partenaires, 6 langues', () => {
  for (const l of LANGUES) {
    const m = main(fiche(S, l));
    assert.ok(TXT[l].orgaQ && TXT[l].orgaLien, l);
    assert.ok(m.includes(`<a href="../../${l === 'fr' ? '' : `${l}/`}partenaires/?soiree=`) && (m.includes(`#contact">${TXT[l].orgaLien}</a>`) || (m.includes('<p class="y-note orga-lien orga-inconnu">') && (m.includes(ORGA_INCONNU[l][0]) || m.includes(AU_PROGRAMME[l]) || m.includes(AU_PROGRAMME[l].replace(/ de$/, ' '))))), l); // panel tour 28 : « Au programme du / d' … » // panel tour 27 : « Au programme de <lieu> » // panel tour 8 : formulaire prérempli ; tour 18 : « Organisateur non précisé · C'est toi ? »
  }
});

test('panel6 : ancienne fiche retirée = vraie page (titre, message, bouton), 6 langues ; renommée = renvoi immédiat', () => {
  for (const l of LANGUES) {
    const r = pageAncienneFiche({ lang: l, rel: l === 'fr' ? '../../' : '../../../', cible: '#agenda', nom: 'Soirée Test', ville: 'Nice', id: 'soiree-test-2026-12-12' });
    assert.doesNotMatch(r, /<title>Teufy<\/title>/, l);
    assert.match(r, /<title>[^<]{12,} \| Teufy<\/title>/, l);
    assert.ok(r.replace(/\u00a0/g, ' ').includes(`<h1>${TXT[l].retireeNom('Soirée Test').replace(/'/g, /^(fr|en|it|es)$/.test(l) ? '’' : '&#39;')}</h1>`), l); // panel tour 8 : la soirée est nommée
    assert.ok(r.includes(TXT[l].retireeAgenda), l);
    assert.match(r, /<meta name="robots" content="noindex">/);
    assert.doesNotMatch(r, /http-equiv="refresh"/); // panel tour 7 : plus de renvoi automatique (axe meta-refresh)
    assert.match(r, /<meta name="teufy-ancienne-fiche" content="retiree">/); // repère des outils de test
    assert.match(r, /<meta name="teufy-ville" content="Nice">/); // repère gardé pour le passage suivant
    assert.equal(nomAncienneFiche(r), 'Soirée Test');
    if (l === 'ar') assert.match(r, /<html lang="ar" dir="rtl">/);
  }
  assert.match(pageAncienneFiche({ cible: 'nouvel-an/', id: 'x-2026-12-31' }), /Voir les soirées du Nouvel an/);
  const ren = pageAncienneFiche({ cible: 'soiree/autre-2026-12-31/' });
  assert.match(ren, /http-equiv="refresh" content="0; url=\.\.\/\.\.\/soiree\/autre-2026-12-31\/"/);
  assert.match(ren, /<link rel="canonical" href="https:\/\/[^"]+\/soiree\/autre-2026-12-31\/">/); // panel tour 7 : adresse complète
  assert.equal(nomAncienneFiche(main(fiche({ ...S, nom: "L'Antre & co" })).replace(/^/, '')), 'L’Antre & co'); // 29/12/2026 : apostrophe typographique dans le titre affiché
  assert.equal(cibleRedirection('autre-soiree-2026-12-12', { ville: 'Toulon' }), '#agenda');
  assert.match(site, /const html = pageAncienneFiche\(\{ lang: l, rel, cible: c0/);
});

test('panel6 : « À propos » ne promet plus une source officielle sur chaque fiche ; traduit dans les 5 langues', () => {
  assert.doesNotMatch(site, /citée sur chaque fiche/);
  const fr = "Date, heure, lieu, prix : repris de la billetterie ou de la page officielle de la soirée, citée sur la fiche quand elle existe.";
  assert.ok(site.includes(fr));
  for (const l of ETRANGERES) assert.ok(TR[`${l}|${h(fr)}`], l);
});

test('panel6 : données Event : organisateur sans « @ », adresse du lieu connue, pas d\'Instagram comme offre', () => {
  const e = P.jsonEvent({ ...S, instagram: 'orga_x', url: 'https://www.instagram.com/p/abc/' }, 'fr', { adresse: '22 rue Test, Nice' });
  assert.equal(e.organizer.name, 'orga_x');
  assert.equal(e.location.address.streetAddress, '22 rue Test, Nice');
  assert.ok(e.offers.every((o) => !o.url || !/instagram/.test(o.url)));
  assert.equal(P.jsonEvent({ ...S, instagram: 'orga_x', organisateur: 'Orga Officielle' }, 'fr').organizer.name, 'Orga Officielle');
  assert.equal(P.jsonEvent(S, 'fr').location.address.streetAddress, undefined); // rien d'inventé
  assert.equal(P.jsonEvent(S, 'fr').endDate, undefined);
  assert.equal(ldEvent(fiche({ ...S, instagram: 'orga_x' })).organizer.name, 'orga_x');
});

test('panel6 : traductions : styles (« Électro »), compteur d\'offres, recherche vide, « offert par », pseudo en arabe', () => {
  assert.equal(genresLangue('Techno · Électro · Années 2000', 'en'), 'Techno · Electro · 2000s');
  assert.equal(genresLangue('Électro', 'fr'), 'Électro');
  for (const l of ETRANGERES) assert.doesNotMatch(main(fiche(S, l)).match(/<p class="genre">[^<]*/)[0], /Électro/, l);
  assert.doesNotMatch(P.carte(S, { t: TXT.en, base: '', lang: 'en' }).match(/<p class="genre">[^<]*/)[0], /Électro/); // (la vignette texte est au lot visuel)
  for (const l of LANGUES) assert.equal(typeof TXT[l].offre, 'function', l);
  assert.equal(TXT.en.offre(2), '2 offers');
  assert.doesNotMatch(site, /\? 'offres' : 'offre'/);
  assert.equal(TXT.en.pasDeSoireeMais, 'Nothing coming up, but listed on Teufy');
  assert.equal(TR[`zh|${h('offert par')}`], '提供方：');
  assert.doesNotMatch(TR['en|a5f2367e2b50'], /in a 109/);
  // Adapté au panel tour 26 : le pseudo n'est plus le nom affiché ; il reste isolé de gauche à droite sous le nom (arabe).
  const ar = main(fiche({ ...S, instagram: 'latinaddict', organisateur: 'Latin Addict' }, 'ar'));
  assert.match(ar, /<em dir="ltr">@latinaddict<\/em>/);
});

test('panel6 : « Avant : un verre à côté » jamais devant un club ou un bar', () => {
  const lieu = (nom, type, horaires = 'Lun–Dim 18h–2h') => ({ nom, ville: 'Nice', type, slug: nom.toLowerCase().replace(/\W+/g, '-'), details: { horaires } });
  const autre = lieu('Bar Voisin', 'bar');
  for (const type of ['club', 'bar', 'rooftop', 'beach-club']) {
    const r = P.nuitComplete({ ...S, lieu: 'Le Lieu', debut: '2026-12-12T23:30:00+01:00' }, { lieux: [lieu('Le Lieu', type, 'Ven–Sam 23h–5h'), autre], tr, base: '', lang: 'fr' });
    assert.doesNotMatch(r, /Avant : un verre/, type);
  }
});

test('panel6 : /nouvel-an/ : pas de rangée de styles en pastilles (premier écran du téléphone)', () => {
  const sel = P.SELECTIONS.find((x) => x.slug === 'nouvel-an');
  const s = { ...S, jour: '2026-12-31', debut: '2026-12-31T23:00:00+01:00', styles: ['techno'] }, s2 = { ...s, id: 'b', styles: ['house'] };
  const html = P.pageSelection({ lang: 'fr', t: TXT.fr, tr, base: '../', compte: '@teufy_official', T, chemin: 'nouvel-an/', maj: '', sel, soirees: [s, s2] });
  assert.doesNotMatch(html, /class="groupe rapide" data-filtre="style"/);
  assert.match(html, /class="groupe rapide" data-filtre="ville"/);
  assert.match(html, /data-bloc="style"/); // toujours dans « Plus de filtres »
});

test('panel6 : adresse hors saison (saisons-nuit.json) en fin de liste avec sa réouverture', () => {
  const S2 = { lieux: [{ nom: 'Plage Beau Rivage', ville: 'Nice', de: '12-18', a: '11-15', source: 'x' }] };
  assert.equal(reouverture({ nom: 'Plage Beau Rivage', ville: 'Nice' }, new Date('2026-12-08T12:00:00Z'), S2), '12-18');
  assert.equal(reouverture({ nom: 'Plage Beau Rivage', ville: 'Nice' }, new Date('2026-12-20T12:00:00Z'), S2), '');
  assert.equal(reouverture({ nom: 'Gioia', ville: 'Nice' }, new Date('2026-12-08T12:00:00Z'), S2), '');
  const vrai = JSON.parse(readFileSync(new URL('../contenus/saisons-nuit.json', import.meta.url), 'utf8'));
  assert.ok(vrai.lieux.some((x) => x.nom === 'Plage Beau Rivage' && x.source));
  for (const l of LANGUES) assert.match(TXT[l].horsSaison('18 décembre'), /18/, l);
  assert.match(site, /p\.reouverture \? `<p class="petit hors-saison">/);
});
