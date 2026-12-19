// Panel tour 10 (09/12/2026), lot « site » : une correction = un test qui l'aurait détectée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, ordreDuJour, reservableAvecAffiche, lienOrganisateur, lienEnvoieAffiche, ENVOIE_AFFICHE, PAS_BILLETS, SUIVRE_ANNONCE,
  ligneAcces, genresCarte, introAgenda, nomDepuisId, lieuValide, pageAncienneFiche,
} from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css');
const tr = (x) => x;
const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', ...o });
const fiche = (s, lieux = [], lang = 'fr') => { const h = P.pageSoiree({ lang, t: TXT[lang], tr, base: '../../', compte: '@teufy_official', T: {}, chemin: `soiree/${s.id}/`, s, soirees: [s], maj: '', lieux }); return h.slice(h.indexOf('<main')); };
const ids = (html) => [...html.matchAll(/<article class="carte[^"]*"[^>]*data-id="([^"]+)"/g)].map((m) => m[1]);
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { TEXTES_DECOR, TEXTES_REMETTRE, MESSAGE_AFFICHE };`)();

test('panel10 1 : /nouvel-an/ (page d\'un seul jour) : réservables avec vraie affiche d\'abord, puis l\'heure ; l\'agenda général garde l\'ordre des heures', () => {
  const l = [S({ id: 'tot-sans', debut: '2026-12-31T18:00:00Z' }), S({ id: 'billets-sans-affiche', debut: '2026-12-31T19:00:00Z', url: 'https://shotgun.live/fr/events/a' }),
    S({ id: 'tard-reservable', debut: '2026-12-31T23:00:00Z', url: 'https://dice.fm/event/b', affiche: 'site/affiches/b.jpg' }),
    S({ id: 'tot-reservable', debut: '2026-12-31T21:00:00Z', url: 'https://shotgun.live/fr/events/c', affiche: 'site/affiches/c.jpg' }),
    S({ id: 'affiche-sans-billets', debut: '2026-12-31T20:00:00Z', url: 'https://www.instagram.com/p/x/', affiche: 'site/affiches/d.jpg' })];
  assert.equal(reservableAvecAffiche(l[2]), true); assert.equal(reservableAvecAffiche(l[1]), false); assert.equal(reservableAvecAffiche(l[4]), false);
  assert.deepEqual(ordreDuJour(l, { reservablesDabord: true }).map((x) => x.id), ['tot-reservable', 'tard-reservable', 'tot-sans', 'billets-sans-affiche', 'affiche-sans-billets']);
  assert.deepEqual(ordreDuJour(l).map((x) => x.id), ['tot-sans', 'billets-sans-affiche', 'affiche-sans-billets', 'tot-reservable', 'tard-reservable']);
  const page = (slug) => P.pageSelection({ lang: 'fr', t: TXT.fr, tr, base: '', compte: '@teufy_official', T: {}, chemin: `${slug}/`, maj: '', sel: P.SELECTIONS.find((x) => x.slug === slug), soirees: l });
  assert.deepEqual(ids(page('nouvel-an')).slice(0, 2), ['tot-reservable', 'tard-reservable']);
  // Pas une page d'un seul jour : ordre des heures, mais toutes les cartes avec visuel d'abord dans la journée (panel tour 20).
  assert.deepEqual(ids(page('ce-week-end')).slice(0, 5), ['affiche-sans-billets', 'tot-reservable', 'tard-reservable', 'tot-sans', 'billets-sans-affiche']);
  for (const slug of ['nouvel-an', 'noel', 'saint-valentin', 'halloween', 'fete-de-la-musique']) assert.equal(P.SELECTIONS.find((x) => x.slug === slug).unJour, true, slug);
  for (const slug of ['ce-week-end', 'soirees-gratuites', 'soirees-etudiantes']) assert.ok(!P.SELECTIONS.find((x) => x.slug === slug).unJour, slug);
});

test('panel10 2 : jamais de gros bouton corail sans billetterie : « Billets pas encore annoncés » en contour, compte du lieu, pas de barre collante', () => {
  const sans = fiche(S({ affiche: '', lieu: 'Le Dix-Huit' }), [{ nom: 'Le Dix-Huit', slug: 'le-dix-huit', instagram: 'leclub_nice', ville: 'Nice' }]);
  assert.doesNotMatch(sans, /Rechercher sur le web|google\.com\/search/);
  assert.match(sans, /<p class="fiche-cle-actions"><span class="pas-billets">Billets pas encore annoncés<\/span><a class="lien-orga" href="https:\/\/www\.instagram\.com\/leclub_nice\/"[^>]*>Suivre l&#39;annonce sur @leclub_nice<\/a>/);
  assert.doesNotMatch(sans, /class="barre-billets"/);
  // Publication Instagram connue : « Infos » en contour (plus en corail), pas de barre collante.
  const infos = fiche(S({ url: 'https://www.instagram.com/p/abc/' }));
  assert.match(infos, /<a class="bouton contour bouton-infos vers-instagram" href="https:\/\/www\.instagram\.com\/p\/abc\/"/);
  assert.doesNotMatch(infos, /class="barre-billets"/);
  // Vraie billetterie : bouton corail + barre collante.
  assert.match(fiche(S({ url: 'https://shotgun.live/fr/events/x' })), /<div class="barre-billets" hidden>[^]*<a class="bouton" href="https:\/\/shotgun\.live/);
  // Carte de l'agenda : jamais un lien de recherche ; panel tour 12 : bouton « Infos » vers la fiche (une seule action par carte),
  // l'étiquette « Billets pas encore annoncés » reste sur la fiche, en texte simple (plus de bordure en pointillés).
  const c = P.carte(S(), { t: TXT.fr, base: '', lang: 'fr' });
  assert.match(c, /<p class="actions"><a class="bouton contour bouton-infos" href="soiree\/[^"]+\/"/);
  assert.doesNotMatch(c, /google\.com\/search/);
  for (const l of LANGUES) { assert.ok(PAS_BILLETS[l] && SUIVRE_ANNONCE[l]('x').includes('@x'), l); assert.match(fiche(S({ affiche: '' }), [], l), new RegExp(`>${PAS_BILLETS[l]}</span>`), l); }
  assert.doesNotMatch(css, /\.pas-billets\{[^}]*dashed/);
  assert.match(css, /\.carte \.bouton\.contour\.bouton-infos\{color:var\(--nuit\)/); // contour lisible sur la carte crème
});

test('panel10 3 : « Tu organises » prérempli (organisateur, Instagram, ville) ; « Tu as l\'affiche ? Envoie-la » sur la carte texte', () => {
  const s = S({ nom: 'X-Mas Party', jour: '2026-12-26', organisateur: 'Nightcore Music', instagram: 'nightcore_musicoff', ville: 'Nice' });
  const l = lienOrganisateur({ t: TXT.fr, base: '../../', s });
  assert.match(l, /&amp;orga=Nightcore\+Music&amp;insta=%40nightcore_musicoff&amp;ville=Nice(?:&amp;motif=orga)?#contact"/); // panel tour 26 : « Je suis l'organisateur » présélectionné, en dernier
  assert.doesNotMatch(lienOrganisateur({ t: TXT.fr, s: S({ instagram: 'x"><script>' }) }), /insta=/);
  assert.match(app, /mettre\('nom', \(q\.get\('orga'\) \|\| q\.get\('lieu'\) \|\| ''\)\.slice\(0, 120\)\);/); // panel tour 27 : aussi le nom d'une adresse (?lieu=)
  assert.match(app, /if \(\/\^@\?\[A-Za-z0-9\._\]\{1,30\}\$\/\.test\(q\.get\('insta'\) \|\| ''\)\) mettre\('insta'/);
  assert.match(app, /mettre\('ville', /);
  assert.match(css, /#contact\.contact-pro\{scroll-margin-top:calc\(var\(--barre\) \+ 12px\)\}/);
  // Carte texte (fiche sans affiche) : lien discret vers le formulaire prérempli, jamais sur une fiche avec affiche.
  // Panel tour 31 : jamais sur la fiche d'un organisateur partenaire (Nightcore) ; le lien reste pour une soirée sans partenaire.
  assert.doesNotMatch(fiche(s), /envoie-affiche/);
  const s2 = { ...s, organisateur: 'Collectif Test', instagram: 'collectif_test_31' };
  const sansAff = fiche(s2);
  assert.match(sansAff, /<p class="envoie-affiche">Tu as l&#39;affiche[\s\u00a0]\? <a href="\.\.\/\.\.\/partenaires\/\?soiree=X-Mas\+Party[^"]*&amp;affiche=1#contact">Envoie-la<\/a><\/p>/);
  assert.doesNotMatch(fiche({ ...s, affiche: 'site/affiches/x.jpg', dims: [1080, 1350] }), /envoie-affiche/);
  for (const lg of LANGUES) { assert.equal(ENVOIE_AFFICHE[lg].length, 2, lg); assert.ok(F.MESSAGE_AFFICHE[lg], lg); assert.match(lienEnvoieAffiche(s2, { lang: lg }), /affiche=1#contact/); assert.equal(lienEnvoieAffiche(s, { lang: lg }), ''); }
  assert.match(app, /if \(q\.get\('affiche'\) === '1'\) mettre\('message'/);
  // Le formulaire dit déjà comment joindre l'affiche (lien ou pièce jointe dans la conversation) : rien à téléverser.
  assert.match(site, /Pas de lien \? Joins l'affiche dans la conversation Instagram ou l'e-mail\./);
});

test('panel10 4 : ligne âge / fin / accès fauteuil juste sous le bouton Billets (en-tête de la fiche)', () => {
  // Adapté au panel tour 26 : la ligne « Accès fauteuil » n'est sur la fiche que si l'accès a été relevé (accesFauteuil) ; même place, même forme.
  assert.doesNotMatch(fiche(S({ url: 'https://shotgun.live/fr/events/x' })), /acces-court/, 'accès non relevé : pas de ligne vide');
  const m = fiche(S({ url: 'https://shotgun.live/fr/events/x', accesFauteuil: 'entrée de plain-pied' }));
  const iBillets = m.indexOf('class="fiche-cle-actions"'), iNc = m.indexOf('class="y-note infos-nc acces-court"'), iFinTete = m.indexOf('</header>');
  // Panel tour 20 : la ligne est descendue juste après l'affiche (en tête des infos) : elle repoussait l'affiche sous le pli.
  assert.ok(iBillets > 0 && iNc > iFinTete && iNc > m.indexOf('class="fiche-affiche'), 'ligne après l\'affiche');
  assert.equal((m.match(/class="y-note infos-nc acces-court"/g) || []).length, 1);
  assert.match(ligneAcces(S(), { t: TXT.fr }), /Accès fauteuil/);
  assert.match(css, /\.fiche-tete \.acces-court\{margin:10px 0 0;font-size:0\.875rem\}/); // panel tour 13
});

test('panel10 5 : filtre rapide → soirées au premier écran ; « Plus de filtres » sur fond plein ; styles jamais coupés au milieu', () => {
  assert.match(app, /if \(b\.closest\('\.rapides'\) && v !== 'tout'\) allerFiltres\(\);/);
  assert.match(app, /c\.getBoundingClientRect\(\)\.top > innerHeight \* 0\.7\) r\.scrollIntoView\(\{ behavior: 'auto', block: 'start' \}\)/);
  assert.match(css, /\.rapides \.plus-filtres\{background:var\(--nuit\);position:relative;z-index:1\}/);
  assert.match(css, /\.agenda \.rapides \.groupe\.rapide\{-webkit-mask-image:linear-gradient/);
  assert.equal(genresCarte('Techno · Hard Bounce · Hard Techno'), 'Techno · Hard Bounce');
  assert.equal(genresCarte('Techno · Trance · Progressive'), 'Techno · Trance · Progressive');
  assert.equal(genresCarte('Hard Techno Industrielle Très Longue Étiquette'), 'Hard Techno Industrielle Très Longue Étiquette'); // jamais vide
  assert.match(P.carte(S({ genres: 'Techno · Hard Bounce · Hard Techno' }), { t: TXT.fr, base: '', lang: 'fr' }), /<p class="genre">Techno · Hard Bounce<\/p>/);
});

test('panel10 6 : minuit écrit d\'une seule façon (00h00 et 23h59 → « minuit »)', () => {
  const c = (d) => P.carte(S({ debut: d }), { t: TXT.fr, base: '', lang: 'fr' });
  assert.match(c('2026-12-11T23:00:00.000Z'), /data-heure="minuit"/); // 00h00 à Paris
  assert.match(c('2026-12-11T22:59:00.000Z'), /data-heure="minuit"/); // 23h59
  assert.match(c('2026-12-11T22:30:00.000Z'), /data-heure="23h30"/);
  assert.match(P.carte(S({ debut: '2026-12-11T23:00:00.000Z' }), { t: TXT.en, base: '', lang: 'en' }), /data-heure="midnight"/);
});

test('panel10 7 : prix de la fiche juste sous le titre, avant le bouton Billets', () => {
  const m = fiche(S({ url: 'https://shotgun.live/fr/events/x', prix: 12 }));
  const iH1 = m.indexOf('<h1>'), iPrix = m.indexOf('class="fc-prix"'), iBillets = m.indexOf('class="fiche-cle-actions"');
  assert.ok(iH1 > 0 && iPrix > iH1 && iPrix < iBillets);
  assert.match(m, /<span class="fc-prix">dès 12 €<\/span>/);
});

test('panel10 8 : introduction des pages d\'agenda jamais coupée ; descriptions justes (Côte d\'Azur et Var)', () => {
  assert.equal(introAgenda('Phrase', '3 soirées.'), '<span class="intro-phrase">Phrase</span> <span class="intro-nb">3 soirées.</span>');
  const h = P.pageSelection({ lang: 'fr', t: TXT.fr, tr, base: '', compte: '@teufy_official', T: {}, chemin: 'nouvel-an/', maj: '', sel: P.SELECTIONS.find((x) => x.slug === 'nouvel-an'), soirees: [S()] });
  assert.match(h, /<p><span class="intro-phrase">Où fêter le 31 décembre[^<]*<\/span> <span class="intro-nb"[^>]*>[^<]+<\/span><\/p>/);
  assert.match(css, /\.hero\.court:has\(~\.agenda\) \.hero-texte>p>\.intro-phrase\{display:none\}/);
  assert.match(css, /\.hero\.court:has\(~\.agenda\) \.hero-texte>p:has\(>\.intro-phrase\)\{display:block;-webkit-line-clamp:unset;overflow:visible\}/);
  for (const l of LANGUES) {
    assert.doesNotMatch(TXT[l].homeDesc(86), /Nice, Cannes, Monaco et Antibes,|Nice, Cannes, Monaco and Antibes,/, l);
    assert.match(TXT[l].homeDesc(86), /Toulon|Tolone|Tolón|土伦|تولون/, l);
  }
  assert.match(TXT.fr.homeDesc(86), /86 soirées sur la Côte d'Azur et dans le Var/);
});

test('panel10 9 : page de soirée retirée : villes en majuscule, jamais un bout d\'adresse pris pour le lieu', () => {
  assert.equal(nomDepuisId('afterwork-06-nice-2026-12-16'), 'Afterwork 06 Nice');
  assert.equal(nomDepuisId('soiree-blanche-saint-tropez-2026-12-31'), 'Soirée blanche Saint-Tropez');
  for (const x of ['245 Rte', '23 Cours', 'Rue de France', 'Bd Victor Hugo', 'Av. Jean Médecin']) assert.equal(lieuValide(x), '', x);
  for (const x of ['Frigo 16', 'Le Dix-Huit', "L'Antre", 'High Club', 'Avenue Club']) assert.equal(lieuValide(x), x, x);
  const r = pageAncienneFiche({ id: 'chilli-no-5-2026-12-11', nom: 'Chilli No. 5', ville: '', lieu: '245 Rte', now: new Date('2026-12-09T12:00:00Z') });
  assert.doesNotMatch(r, /245 Rte/);
  assert.match(r, /<title>[^<]*Chilli No\. 5[^<]*<\/title>/);
});

test('panel10 10 : halos immobiles après un passage, barre non fixe en très petite hauteur, neige en bascule, pseudo sur une ligne, /ce-soir/ léger', () => {
  assert.match(css, /\.hero-deco span\{animation-duration:8s;animation-iteration-count:1;animation-fill-mode:forwards/);
  assert.match(css, /@media\(max-height:299px\)\{\.barre-billets,html:has\(\.tete-btn\) \.barre-billets\{display:none!important\}\}/);
  for (const l of LANGUES) assert.ok(F.TEXTES_REMETTRE.flocon[l] && F.TEXTES_REMETTRE.autre[l] && F.TEXTES_DECOR.flocon[l], l);
  assert.match(app, /remettre\.addEventListener\('click', \(\) => \{ choisirDecor\(false\); remettre\.remove\(\); decorSaison\(hero, saison, reduit, true\); \}\);/);
  assert.match(app, /choisirDecor\(true\);[^\n]*decorSaison\(hero, saison, reduit, true\); \}\);/);
  assert.match(css, /\.orga-carte \.orga-txt em,\.orga-carte \.orga-txt b\{white-space:nowrap/);
  assert.match(css, /\.orga-carte\{flex-wrap:wrap\}/);
  // /ce-soir/ : liste compacte sur téléphone (vignette 104 px), image demandée à 120 px de large, 240 px faite au build.
  assert.match(site, /<div class="grille ce-soir-liste compacte">\$\{visuelEnTeteParJour\(soir\)\.map\(\(s, i\) => carte\(s, \{ t, base, lang, prioritaire: i === 0, compacte: true \}\)\)/);
  assert.match(site, /carte\(s, \{ t, base, lang, compacte: true \}\)\)\.join\(''\)\}<\/div>/);
  assert.match(app, /className: 'grille pcs-suite-liste compacte'/);
  assert.match(css, /\.compacte \.carte\{display:grid;grid-template-columns:104px minmax\(0,1fr\)/);
  assert.match(site, /const largeurs = \/affiches\/\.test\(rel\) \? \[240, 480, 800, 1080\]/);
  assert.match(P.carte(S({ affiche: 'site/affiches/x.jpg' }), { t: TXT.fr, base: '', lang: 'fr', compacte: true }), /loading="lazy"/);
});
