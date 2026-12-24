// Panel tour 23 (09/12/2026), lot « pages » : une correction = un test qui l'aurait détectée. Aucun appel réseau, aucune IA.
// Les panels critiques sont simulés : ce ne sont pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pourTests as P, uneEnTete, A_L_AFFICHE, reouverture, releveDu, heureAnglaise, horairesLangue, MOTIFS_CONTACT, champMotif,
} from '../src/site.mjs';
import { TXT } from '../src/site-langues.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const site = lireF('src/site.mjs'), app = lireF('site/app.js'), css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const t = TXT.fr, tr = (x) => x;
const S = (o = {}) => ({ id: 'essai-2026-12-12', nom: 'Essai', debut: '2026-12-12T19:30:00.000Z', jour: '2026-12-12', lieu: 'Lieu Sans Photo Connue', ville: 'Nice', prix: 18, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', zone: 'cote', ...o });
const VRAIE = 'site/affiches/4dfe2612ef89.jpg';
const AFF = (o) => S({ affiche: VRAIE, dims: [844, 1126], ...o });
const regles = (sel) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split(',').map((x) => x.trim()).includes(sel)).map((m) => m[2]);

test('panel23 1 : /restaurants/ : une adresse hors saison sort de la liste regroupée par ville et passe en fin, dans un bloc à part', () => {
  const beau = { nom: 'Plage Beau Rivage', categorie: 'restaurant', ville: 'Nice', instagram: 'plagebeaurivage' };
  const autres = ['Gioia Restaurant', 'Diva Restaurant', 'Magnolia'].map((nom) => ({ nom, categorie: 'restaurant', ville: 'Nice' }));
  const h = P.pageSorties({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: {}, chemin: 'restaurants/', maj: '', cleS: 'restaurants', partenaires: [beau, ...autres] });
  const groupee = h.slice(h.indexOf('data-grouper="1"'), h.indexOf('</div>', h.lastIndexOf('<article', h.indexOf('fiches-hors-saison') > 0 ? h.indexOf('fiches-hors-saison') : h.length)));
  if (reouverture(beau)) { // hors saison aujourd'hui (contenus/saisons-nuit.json)
    const i = h.indexOf('<div class="fiches fiches-hors-saison">');
    assert.ok(i > 0, 'bloc des adresses fermées en ce moment');
    assert.ok(h.indexOf('Plage Beau Rivage') > i, 'Plage Beau Rivage après toutes les adresses ouvertes');
    assert.ok(autres.every((a) => h.indexOf(a.nom) < i));
    assert.doesNotMatch(h.slice(h.indexOf('data-grouper="1"'), i), /Plage Beau Rivage/, 'jamais dans la liste regroupée par ville (le script la remettait 4e)');
    assert.match(h.slice(i), /Fermé en ce moment, réouverture annoncée le/);
    assert.match(h, /<h3 class="sorties-hors-saison">Fermé maintenant<\/h3>/); // panel tour 27 : chaque adresse du bloc a sa date de réouverture
  } else assert.ok(groupee.includes('Plage Beau Rivage'));
  // La règle ne dépend pas d'un nom : toute adresse hors saison suit le même chemin.
  assert.match(site, /const fermesSaison = l\.filter\(\(p\) => p\.reouverture\);/);
});

test('panel23 2 : pages d\'agenda : la 1re carte affichée a une vraie affiche dès que la page en a une ; jours dans l\'ordre ensuite', () => {
  const jdt = S({ id: 'je-dis-techno-2026-12-10', jour: '2026-12-10', debut: '2026-12-10T20:00:00.000Z' });
  const brod = AFF({ id: 'brodinski-2026-12-11', jour: '2026-12-11', debut: '2026-12-11T19:00:00.000Z' });
  const brod2 = AFF({ id: 'autre-affiche-2026-12-11', jour: '2026-12-11', debut: '2026-12-11T22:00:00.000Z' });
  const loin = AFF({ id: 'cannes-2026-12-21', jour: '2026-12-21', debut: '2026-12-21T19:00:00.000Z' });
  // Fonction pure : une seule carte passe en tête, les journées gardent leur ordre, rien n'est dupliqué ni perdu.
  const r = uneEnTete([['2026-12-10', [jdt], null], ['2026-12-11', [brod, brod2], null]]);
  assert.equal(r.une.id, 'brodinski-2026-12-11');
  assert.deepEqual(r.entrees.map(([j, l]) => [j, l.map((x) => x.id)]), [['2026-12-10', ['je-dis-techno-2026-12-10']], ['2026-12-11', ['autre-affiche-2026-12-11']]]);
  // /soirees-cannes/ : 1re affiche 11 jours plus loin : elle passe quand même en tête ; une journée vidée disparaît.
  const r2 = uneEnTete([['2026-12-10', [jdt], null], ['2026-12-21', [loin], null]]);
  assert.equal(r2.une.id, 'cannes-2026-12-21'); assert.deepEqual(r2.entrees.map(([j]) => j), ['2026-12-10']);
  assert.equal(uneEnTete([['2026-12-10', [brod], null]]).une, null, '1re journée avec affiche : rien ne bouge');
  assert.equal(uneEnTete([['2026-12-10', [jdt], null]]).une, null, 'aucune affiche : rien ne bouge');
  assert.equal(uneEnTete([['2026-12-10', [jdt], null], ['2026-12-11', [brod], null]], { actif: false }).une, null, 'agenda général : ordre des heures');
  // Page rendue : bloc « À l'affiche · <sa date> » en tête, puis jeudi, puis vendredi ; jamais deux jours sous un même titre.
  const ag = P.agenda([jdt, brod, brod2], { t, base: '', lang: 'fr', filtreStyle: false, afficheDabord: true, ouvrirSurAffiche: true });
  assert.match(ag, /<section class="jour jour-une" data-jour="2026-12-11"><h2>À l&#39;affiche · Vendredi 11 décembre<\/h2>/);
  const premiere = ag.slice(ag.indexOf('<article'), ag.indexOf('</article>'));
  assert.match(premiere, /data-id="brodinski-2026-12-11"[^>]*data-visuel="1"/);
  assert.ok(ag.indexOf('data-jour="2026-12-10"><h2>Jeudi 10 décembre') < ag.indexOf('data-jour="2026-12-11"><h2>Vendredi 11 décembre'));
  assert.equal(ag.split('data-id="brodinski-2026-12-11"').length, 2, 'la carte n\'est pas en double');
  assert.doesNotMatch(ag, /jours-ouverture|et vendredi/);
  assert.equal(Object.keys(A_L_AFFICHE).length, 6);
  // La carte mise en tête redit sa date (la date du titre du bloc suit sur la carte).
  assert.ok(regles('.liste .jour.jour-une .carte .quand-long').some((d) => /display:block!important/.test(d)));
});

test('panel23 3 : /partenaires/ : le chiffre d\'abonnés porte la date exacte du relevé, comme /presse/', () => {
  assert.equal(releveDu('2026-12-09'), 'relevé du 9 décembre 2026');
  assert.equal(releveDu('2026-12-09', 'en', 'en-GB'), 'as of 9 December 2026');
  assert.equal(releveDu(''), '', 'sans relevé daté : rien');
  const h = P.blocTarifs({ tr, T: { tarifs: { tva: 20, formules: [{ cle: 'premium', nom: 'Premium', prix: 50, periode: 'mois', points: ['x'] }] } }, base: '../', lang: 'fr', t });
  assert.match(h, /<span>abonnés sur Instagram \(relevé du \d{1,2} [a-zéû]+ \d{4}\)<\/span>/);
});

test('panel23 4 : pages en anglais : une seule écriture des heures (« 4 am », « 6:30 pm », « midnight »)', () => {
  assert.equal(heureAnglaise('04:00'), '4 am'); assert.equal(heureAnglaise('18:00'), '6 pm'); assert.equal(heureAnglaise('18:30'), '6:30 pm');
  assert.equal(heureAnglaise('00:00'), 'midnight'); assert.equal(heureAnglaise('24:00'), 'midnight'); assert.equal(heureAnglaise('12:00'), '12 pm');
  assert.equal(horairesLangue('lun–dim 05:00–22:00', 'en'), 'mon–sun 5 am–10 pm');
  assert.equal(horairesLangue('mar–jeu 17h30–3h · ven 17h30–4h', 'en'), 'tue–thu 5:30 pm–3 am · fri 5:30 pm–4 am');
  assert.equal(horairesLangue('lun–dim 05:00–22:00', 'it'), 'lun–dom 05:00–22:00', 'les autres langues gardent 24 h');
  assert.equal(horairesLangue('lun–dim 05:00–22:00', 'fr'), 'lun–dim 05:00–22:00');
  // Heures des soirées : la carte anglaise écrit « 8 pm », jamais « 20:00 ».
  const c = P.carte(S({ debut: '2026-12-12T19:00:00.000Z' }), { t: TXT.en, base: '', lang: 'en' });
  assert.match(c, /<span>8 pm<\/span>/); assert.doesNotMatch(c, /<span>20:00<\/span>/);
  // Pastilles du script (« Opens at … ») : 12 h en anglais, minuit écrit en toutes lettres.
  assert.match(app, /return LG === 'en' \? `\$\{H % 12 \|\| 12\}/);
  assert.match(app, /function heureLangue\(h, LG\) \{ if \(\/\^\(00:00\|23:5\[5-9\]\|24:00\|minuit\|midnight\)\$\/i\.test\(String\(h\)\.trim\(\)\)\)/); // contrôle terrain 09/12 : « minuit » de l'index des lieux aussi // fusion tours 23 : format partagé (heureLangue)
});

test('panel23 5 : ordinateur : grille de soirées tassée en colonnes (plus de trou sous une carte courte), sans étirer de carte', () => {
  assert.match(app, /const tasser = \(g\) => \{/);
  assert.match(app, /g\.style\.gridAutoRows = '1px'; g\.style\.rowGap = '0px';/);
  // Panel tour 24 : chaque carte couvre sa hauteur réelle, placée sous la précédente de sa colonne (écart compris) par planGrille.
  assert.match(app, /c\.style\.gridRow = `\$\{t \+ 1\} \/ span \$\{h\}`; bas\[k\] = t \+ h;/);
  // E-03 (terrain 24/12) : le sélecteur GR couvre les grilles de soirées (main .grille) et celles des lieux.
  assert.match(app, /const GR = 'main \.grille,[^']*';/);
  assert.match(app, /const completerRangees = \(\) => \{ completerRangees0\(\); qsa\(GR\)\.forEach\(tasser\); \};/);
  assert.match(app, /contentvisibilityautostatechange/, 'une journée hors écran est tassée quand elle s\'affiche');
  assert.doesNotMatch(app.slice(app.indexOf('const tasser'), app.indexOf('const completerRangees = ')), /alignSelf = 'stretch'/);
});

test('panel23 6 : /ce-soir/ plus légère : les cartes de lieu n\'y répètent plus leur bloc « Infos pratiques »', () => {
  const lieu = { nom: 'Club Essai', slug: 'club-essai', type: 'club', ville: 'Nice', details: { le: '2026-12-09', dress_code: 'Smart', entree: '20 €', horaires: 'jeu–sam 23h30–6h' }, horaires: 'jeu–sam 23h30–6h' };
  assert.match(P.carteLieu(lieu, { t, tr, base: '../', lang: 'fr' }), /<details class="lieu-pratique">/, 'ailleurs : inchangé');
  assert.doesNotMatch(P.carteLieu(lieu, { t, tr, base: '../', lang: 'fr', leger: true }), /lieu-pratique/);
  assert.match(site, /const ctx = \{ t, tr, base, lang, leger: true \};/);
});

test('panel23 7 : « Corrige la fiche » : un motif au choix rend le message facultatif ; aucun dépôt de fichier sans serveur', () => {
  for (const l of Object.values(MOTIFS_CONTACT)) { assert.equal(l[2].length, 8); assert.ok(l[3]); } // panel tour 24 : + « Corriger une fiche » ; tour 26 : + « Mettre en avant »
  const f = champMotif('fr');
  assert.match(f, /<label class="large extra motif"><span>Ta demande<\/span><select name="motif"><option value="">Choisir \(facultatif\)<\/option>/);
  assert.match(f, /<option data-cle="date">Corriger la date ou l&#39;heure<\/option>/);
  const h = P.pagePartenaire({ lang: 'fr', t, tr, base: '../', compte: '@teufy_official', T: { email: 'x@y.z' }, chemin: 'partenaires/', maj: '', partenaires: [] });
  assert.match(h, /<select name="motif">/);
  assert.doesNotMatch(h, /type="file"/, 'pas de dépôt de fichier : le site n\'a pas de serveur');
  // Panel tour 26 : même intention (un motif rend le message facultatif), sauf les motifs « Corriger… » (tests/panel26-pages.test.mjs).
  assert.match(app, /if \(!String\(message\)\.trim\(\) && \(!motif \|\| aPreciser\.includes\(motif\)\)\) return/);
  assert.match(app, /msg\.required = !c \|\| p;/);
});
