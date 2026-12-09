// Contrôle terrain du 09/12/2026, lot « lieux » (pages des lieux, /ce-soir/, statuts ouvert / fermé, avantages) : chaque défaut
// reproduit deux fois par les testeurs simulés reçoit le test qui l'aurait détecté. Aucun appel réseau, aucune IA.
// Les testeurs sont des simulations, pas de vrais humains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TXT, LANGUES, TRAD_FIXES } from '../src/site-langues.mjs';
import { avantageAlcool, avantagesAffichables, joursContredits, nettoyerDetailsLieu, sourceLieuValable, defautsDetailsLieu, actifHorsSaison, saisonNuitDuLieu, dansSaisonMmjj } from '../src/lieux-regles.mjs';

const lireF = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const app = lireF('site/app.js'), site = lireF('src/site.mjs');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const A = new Function(`${tete}; return { statutLieu, texteStatutLieu, prochainJourOuverture, texteProchaineLieu, texteAilleurs, champInvalide, TEXTES_COUCHE: typeof TEXTES_COUCHE !== 'undefined' ? TEXTES_COUCHE : null };`)();

test('avantages sur téléphone : une seule colonne (la règle « compacte » ne réécrase plus le bloc @media)', () => {
  const css = lireF('site/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
  // Dernière règle hors @media qui donne deux colonnes à .avantage-carte…
  const regles = [...css.matchAll(/(^|\})\s*\.avantage-carte\{[^}]*grid-template-columns:([^;}]+)/g)];
  assert.ok(regles.length, 'règle de grille des avantages');
  const derniere = regles[regles.length - 1].index;
  // … doit être suivie d'un @media (max-width:760px) qui la remet sur une colonne.
  const apres = css.slice(derniere);
  assert.match(apres, /@media \(max-width:760px\)\{[^@]*\.avantage-carte\{grid-template-columns:(1fr|minmax\(0,1fr\))\}/);
});

test('avantages : aucune offre d’alcool affichée (« 1 shooter offert »), sans inventer d’autre offre', () => {
  assert.equal(avantageAlcool({ type: 'Verre offert', titre: '1 shooter offert sur présentation de Teufy' }), true);
  assert.equal(avantageAlcool({ titre: '2 bières achetées, 1 offerte' }), true);
  assert.equal(avantageAlcool({ titre: 'Happy hour prolongé' }), true);
  assert.equal(avantageAlcool({ type: 'Entrée offerte', titre: 'Entrée gratuite avant minuit', conditions: 'demi-tarif le jeudi' }), false);
  assert.equal(avantageAlcool({ type: 'Boisson sans alcool offerte', titre: 'Un soft offert' }), false);
  const config = JSON.parse(lireF('config.json'));
  const aff = avantagesAffichables(config.site?.avantages, Date.parse('2026-12-09'));
  assert.ok(!aff.some(avantageAlcool), 'config : plus aucune offre d’alcool affichée');
  assert.match(site, /AVANTAGES = avantagesAffichables\(/);
  assert.match(site, /const offres = avantagesAffichables\(T\.avantages/);
  assert.doesNotMatch(site, /'Verre offert', 'Entrée offerte'/, 'formulaire : plus de type « Verre offert »');
  assert.doesNotMatch(site, /Montre Teufy, c'est tout/);
});

test('stories : une offre d’alcool n’est jamais proposée', async () => {
  const { offreDuJour } = await import('../src/stories.mjs');
  const config = { site: { avantages: [{ partenaire_nom: 'Bar', titre: '1 shooter offert', jusqu_au: '2027-01-01' }] }, codes_promo: [] };
  assert.equal(offreDuJour(config, Date.parse('2026-12-09T18:00:00Z'), []), null);
});

test('avantage « 7 jours sur 7 » contre des horaires publiés du lundi au vendredi : la contradiction est signalée', () => {
  const plages = [{ j: [1, 2, 3, 4], de: '17:30', a: '02:00' }, { j: [5], de: '17:30', a: '04:00' }];
  assert.deepEqual(joursContredits({ conditions: '7 jours sur 7' }, plages), [6, 7]);
  assert.deepEqual(joursContredits({ conditions: 'le jeudi' }, plages), []);
  assert.deepEqual(joursContredits({ conditions: 'tous les jours' }, null), [], 'sans horaires publiés : rien n’est affirmé');
  assert.match(site, /joursContredits\(\{ conditions, description \}, H\?\.plages\)/);
});

test('fiche pratique : jamais une source sur teufyparty.com, jamais un prix hors euros (Gustave « ≈20 $ »)', () => {
  assert.equal(sourceLieuValable('https://teufyparty.com/clubs-bars/gustave-monaco-monte-carlo'), false);
  assert.equal(sourceLieuValable('https://www.teufyparty.com/x'), false);
  assert.equal(sourceLieuValable('pas une url'), false);
  assert.equal(sourceLieuValable('https://www.montecarlosbm.com/fr/nightlife/gustave'), true);
  const d = nettoyerDetailsLieu({ le: 'x', entree: '≈20 $', prix_verre: 'budget moyen 10–20 €', sources: ['https://teufyparty.com/a', 'https://www.montecarlosbm.com/fr/a'] });
  assert.equal(d.entree, '');
  assert.equal(d.prix_verre, 'budget moyen 10–20 €', '« moyen » n’est pas une devise');
  assert.deepEqual(d.sources, ['https://www.montecarlosbm.com/fr/a']);
  assert.equal(nettoyerDetailsLieu({ le: 'x', sources: ['https://teufyparty.com/a'] }).vide, true, 'plus aucune source : rien d’affiché');
  const details = JSON.parse(lireF('contenus/lieux-details.json'));
  const defauts = Object.entries(details).flatMap(([k, v]) => defautsDetailsLieu(k, v));
  assert.deepEqual(defauts, []);
  assert.match(site, /nettoyerDetailsLieu\(details\[slug/);
});

const inst = (jour, h, m = 0, mmjj = '12-09') => { let min = h * 60 + m, j = jour; if (min < 360) { j = jour === 1 ? 7 : jour - 1; min += 1440; } return { jour: j, min, mmjj }; };
test('305 Vice Club (OSM « We-Su 00:00-07:00 ») : « Ouvre ce soir à minuit » à 15 h et 23 h 30, ouvert à 2 h et à 6 h 30', () => {
  const plages = [{ j: [1], de: '00:00', a: '07:00' }, { j: [3, 4, 5, 6, 7], de: '00:00', a: '07:00' }];
  const r15 = A.statutLieu({ plages }, inst(3, 15));
  assert.equal(r15.cls, 'bientot');
  assert.equal(A.texteStatutLieu(r15, TXT.fr.js, 'fr'), 'Ouvre ce soir à minuit');
  assert.equal(A.texteStatutLieu(r15, TXT.en.js, 'en'), 'Opens tonight at midnight');
  assert.equal(A.statutLieu({ plages }, inst(3, 23, 30)).cls, 'bientot');
  const r2 = A.statutLieu({ plages }, inst(4, 2)); // jeudi 2 h = nuit de mercredi
  assert.equal(r2.cls, 'ouvert');
  assert.equal(A.statutLieu({ plages }, inst(4, 6, 30)).cls, 'ouvert', 'jusqu’à 7 h');
  assert.equal(A.statutLieu({ plages }, inst(4, 7, 30)).cls, 'bientot', 'fermé à 7 h, rouvre la nuit suivante');
  assert.equal(A.statutLieu({ plages }, inst(1, 23)).cls, 'ferme', 'lundi soir : la nuit du lundi au mardi n’est pas dans les horaires');
  // Les plages déjà ramenées à « 24:00 » (Bisous Bisous) et le 24 h/24 ne bougent pas.
  assert.equal(A.statutLieu({ plages: [{ j: [4, 5, 6], de: '24:00', a: '05:00' }] }, inst(4, 23)).cls, 'bientot');
  assert.equal(A.statutLieu({ plages: [{ j: [1, 2, 3, 4, 5, 6, 7], de: '00:00', a: '24:00' }] }, inst(3, 15)).cle, 'h24');
});

test('« Boîtes de nuit · rouvrent demain » : un lieu hors saison ne compte pas (No Stresss en décembre)', () => {
  const noStress = { plages: [{ j: [3, 4, 5, 6, 7], de: '24:00', a: '05:00' }], soirs: [], saison: { de: '07-01', a: '08-31' } };
  assert.equal(A.prochainJourOuverture([noStress], 2, '2026-12-08', '12-08'), null);
  assert.equal(A.prochainJourOuverture([noStress], 2, '2026-07-07', '07-07'), 1, 'en saison : rouvre demain');
  assert.equal(A.prochainJourOuverture([{ ...noStress, soirs: [['2026-12-10', '23:00']] }], 2, '2026-12-08', '12-08'), 2, 'une soirée datée compte toujours');
  assert.match(app, /prochainJourOuverture\(clubs, jsem, auj, instantParis\(maintenant\)\.mmjj\)/);
});

test('loupe par nom de lieu : statut calculé, et « Prochaine soirée : ce soir » le soir même', () => {
  assert.equal(A.texteProchaineLieu({ so: [['2026-12-12', '00:00', 'x', 'Soirée']] }, '2026-12-12', 'fr', 'fr-FR'), 'Prochaine soirée : ce soir');
  assert.equal(A.texteProchaineLieu({ so: [['2026-12-12', '00:00', 'x', 'Soirée']] }, '2026-12-12', 'en', 'en-GB'), 'Next party: tonight');
  assert.match(A.texteProchaineLieu({ so: [['2026-12-13', '23:00', 'x', 'Soirée']] }, '2026-12-12', 'fr', 'fr-FR'), /^Prochaine soirée : dim/);
  assert.match(app, /if \(!pi\.statuts\?\.size\) \{ const s0 = x && \(x\.h \|\| x\.sa \|\| x\.so\) \? statutIndex\(x\) : null;/);
});

test('un seul libellé pour un lieu sans horaires (loupe et /ce-soir/), dans chaque langue', () => {
  assert.ok(A.TEXTES_COUCHE?.sansHoraire, 'TEXTES_COUCHE.sansHoraire');
  LANGUES.forEach((l, i) => {
    assert.equal(A.TEXTES_COUCHE.sansHoraire[i], TXT[l].js.nonConfirmes, l);
    assert.equal(TXT[l].js.horairesInconnus, TXT[l].js.nonConfirmes, l);
  });
});

test('/ce-soir/ avec une ville sans boîte ni bar : chiffres de la ville, jamais « 0 ouvert sur 0 », soirées d’ailleurs annoncées', () => {
  assert.equal(A.texteAilleurs('fr', 'Hyères'), 'Pas de soirée annoncée à Hyères : les prochaines ailleurs sur la Côte');
  for (const l of LANGUES) assert.match(A.texteAilleurs(l, 'Hyères'), /Hyères/, l);
  assert.match(app, /function majVilleSansSoiree\(v, nomV\)/);
  assert.match(app, /majVilleSansSoiree\(v, nomV\);/, 'appelée à chaque changement de ville');
  assert.match(app, /htmlPasCeSoir\(L, \{ \.\.\.p\.__args, ouverts \}, echap\)/, 'encadré recalculé avec les lieux de la ville');
  assert.match(app, /\/\/ contrôle terrain 09\/12 : jamais « 0 ouvert sur 0 »[^\n]*\n[^\n]*c\.hidden = !l\.length; \}/);
  assert.match(lireF('site/style.css'), /#lieux-ouverts\.sans-lieu-ville\{display:none\}/);
});

test('saison : « Fermé hors saison » jamais affirmé contre la source ; Plage Beau Rivage, même date partout', async () => {
  assert.equal(actifHorsSaison('mer–dim 0h–5h (juillet–août) · ven–dim hors saison (heures non précisées)'), true);
  assert.equal(actifHorsSaison("lun–dim 20h–5h (1er mai–31 oct. 2026 ; hors saison selon l'affluence)"), true);
  assert.equal(actifHorsSaison("lun–dim 12h–15h · lun–dim 19h–23h (juin–sept ; midi seulement d'octobre à mai)"), true);
  assert.equal(actifHorsSaison('ven–sam 23h–5h (fermé hors saison)'), false);
  assert.equal(actifHorsSaison("lun–dim d'avril à octobre"), false);
  const S = JSON.parse(lireF('contenus/saisons-nuit.json'));
  assert.deepEqual(saisonNuitDuLieu({ nom: 'Plage Beau Rivage', ville: 'Nice' }, S), { de: '12-18', a: '11-15' });
  const { reouverture, pourTests: P } = await import('../src/site.mjs');
  assert.equal(reouverture({ nom: 'Plage Beau Rivage', ville: 'Nice' }, new Date('2026-12-09T12:00:00Z'), S), '12-18');
  assert.equal(dansSaisonMmjj({ de: '12-18', a: '11-15' }, '12-19'), true, 'rouvert le 19/12 sur la fiche aussi');
  // Fiche générée (date du jour) : No Stresss hors saison → aucune saison ni horaires (statut inconnu), en saison → horaires.
  const ctx = { t: TXT.fr, tr: (x) => x, base: '../', lang: 'fr' };
  const mmjj = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit' }).format(new Date());
  const ns = { nom: 'No Stresss', ville: 'La Seyne-sur-Mer', type: 'club', slug: 'no-stresss', saison: { de: '07-01', a: '08-31' }, details: { horaires: 'mer–dim 0h–5h (juillet–août) · ven–dim hors saison (heures non précisées)', sources: ['https://exemple.fr/'], le: '2026-12-01T10:00:00Z' } };
  const html = P.carteLieu(ns, ctx, 0);
  if (dansSaisonMmjj(ns.saison, mmjj)) assert.match(html, /data-saison=/); else assert.doesNotMatch(html, /data-saison=|data-horaires=/);
  const br = P.carteLieu({ nom: 'Plage Beau Rivage', ville: 'Nice', type: 'beach-club', slug: 'plage-beau-rivage-nice', saison: { de: '05-01', a: '09-15' }, details: { horaires: 'lun–dim 10h–18h', sources: ['https://exemple.fr/'], le: '2026-12-01T10:00:00Z' } }, ctx, 0);
  assert.match(br, /data-saison='\{"de":"12-18","a":"11-15"\}'/);
});

test('formulaire partenaires : lien invalide et date passée refusés avant de préparer le message', () => {
  const champ = (type, value) => ({ type, value, msg: '', setCustomValidity(m) { this.msg = m; } });
  const f = (l) => ({ querySelectorAll: () => l });
  const url = champ('url', 'pas une url');
  assert.equal(A.champInvalide(f([url]), '2026-12-09', 'fr'), url);
  assert.match(url.msg, /https:\/\//);
  const d = champ('date', '2020-01-01');
  assert.equal(A.champInvalide(f([champ('url', 'https://shotgun.live/fr/events/x'), d]), '2026-12-09', 'en'), d);
  assert.equal(d.msg, 'This date has already passed.');
  assert.equal(A.champInvalide(f([champ('url', ''), champ('date', '2026-12-31')]), '2026-12-09', 'fr'), null);
  assert.match(app, /const invalide = champInvalide\(f,/);
  assert.match(app, /invalide\.reportValidity\?\.\(\)/);
});

test('traductions : champ Musique en phrase française traduit, « Avantages Teufy » écrit à la main', async () => {
  const { stylesLangue, pourTests: P } = await import('../src/site.mjs');
  const vus = [];
  stylesLangue('DJ le week-end sur le rooftop', 'en', (x) => { vus.push(x); return 'Weekend DJ on the rooftop'; });
  assert.deepEqual(vus, ['DJ le week-end sur le rooftop']);
  assert.equal(stylesLangue('house · techno', 'en', () => 'NON'), 'house · techno', 'genres connus : table des genres');
  assert.equal(P.trad('en', 'Avantages Teufy'), 'Teufy perks');
  assert.match(P.trad('en', 'Les <em>avantages</em> Teufy'), /perks/);
  for (const [fr, v] of Object.entries(TRAD_FIXES)) for (const l of ['en', 'it', 'es', 'zh', 'ar']) {
    assert.ok(v[l], `${l} : ${fr.slice(0, 30)}`);
    for (const m of fr.match(/\{[a-z]+\}/g) || []) assert.ok(v[l].includes(m), `${l} garde ${m}`);
  }
  assert.doesNotMatch(TRAD_FIXES["codes promo, entrées gratuites… Réservés aux lecteurs de Teufy chez nos partenaires de la Côte d'Azur et du Var. Il suffit de montrer Teufy sur place."].en, /all about it/);
});

test('festivals : « aucun festival dans notre agenda », sans promettre qu’il n’y en a nulle part', () => {
  for (const l of LANGUES) {
    const v = TXT[l].festAgendaVide;
    assert.ok(v, l);
    assert.doesNotMatch(v, /beaux jours|sunny|bella stagione|buen tiempo|天气转暖|المشمسة/, l);
  }
  assert.match(TXT.fr.festAgendaVide, /^Aucun festival dans notre agenda/);
  assert.match(TXT.en.festAgendaVide, /events listing/);
});
