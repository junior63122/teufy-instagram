// 08/12/2026 : décisions du directeur après le panel critique simulé du tour 4 (lot « site4 ») : plus de « sans commission »,
// plus d'affirmation de contrôle humain non prouvée, rien à compléter dans les mentions légales, Premium sans collaboration
// Instagram, vitrine limitée à la zone, aucune promesse de résultat, redirections des fiches retirées. Aucune IA, aucun réseau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cibleRedirection, pointFormule, partenaireDansZone, HORS_ZONE } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';
import { LEGAL, CGU } from '../src/site-contenus.mjs';

const lire = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const site = lire('../src/site.mjs'), langues = lire('../src/site-langues.mjs'), contenus = `${lire('../src/site-contenus.mjs')}\n${lire('../src/site-legal.mjs')}`; // pages juridiques dans site-legal.mjs depuis le 19/12/2026
const TR = JSON.parse(lire('../contenus/traductions.json'));
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const sansCommentaires = (x) => x.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');

test('décision 1 : plus de « sans commission » (6 langues) ; la commission reste dite dans les CGV', () => {
  assert.doesNotMatch(langues, /sans commission|no commission|senza commission|sin comisi[oó]n|不收佣金|دون عمولة/i);
  for (const l of LANGUES) assert.doesNotMatch(JSON.stringify(TXT[l].faqHome || ''), /commission|comisi|佣金|عمولة/i, l);
  assert.match(contenus, /La commission de Teufy sur les billets/);
});

test('décision 2 : aucune affirmation de contrôle humain non prouvée (6 langues)', () => {
  const textes = sansCommentaires(`${langues}\n${contenus}\n${site}`);
  for (const re of [/notre équipe se déplace/i, /chaque soirée est contrôlée/i, /checked daily/i, /vérifiée?s? chaque jour/i, /soirées vérifiées/i,
    /verified event/i, /every party/i, /oldest jazz/i, /plus vieux festivals? de jazz/i, /checks each one/i, /vérifie chacune/i,
    /verificate e aggiornate/i, /eventi verificati/i, /verificadas y actualizadas/i, /eventos verificados/i, /每天核实/, /已核实/, /逐一核实/, /يتحقق منها يوميًا/, /يُتحقق منه/,
    /On vérifie et on l'ajoute/, /vérifiées par l'équipe Teufy/, /contrôlés sur ta billetterie/]) assert.doesNotMatch(textes, re, String(re));
  // Ce qui est vraiment fait reste dit : la source officielle est citée sur chaque fiche.
  assert.match(TXT.fr.missionP1, /page officielle/);
});

test('décision 3 : mentions légales et CGU sans adresse inventée ni « À compléter »', () => {
  for (const T of [{ directeur: 'X' }, { directeur: 'X', raison_sociale: 'Teufy', forme: 'société privée monégasque', adresse: 'Monaco' }]) {
    const x = JSON.stringify([LEGAL(T, '@teufy_official'), CGU(T, '@teufy_official')]);
    assert.doesNotMatch(x, /compl[ée]ter|COMPL[ÉE]TER|undefined|RCI|capital social/);
  }
});

test('décision 4 : Premium sans « collaboration » Instagram, formulation vraie en 6 langues', () => {
  const p = '1 post ou reel dédié par mois, publié en collaboration avec ton compte';
  assert.equal(pointFormule(p), '1 post ou reel dédié par mois, publié sur le compte Teufy');
  assert.equal(pointFormule('4 stories dédiées par mois'), '4 stories dédiées par mois');
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) {
    const v = TR[`${l}|${h(pointFormule(p))}`];
    assert.ok(v && /Teufy/.test(v), l); assert.doesNotMatch(v, /collab|合作发布|تعاون/i, l);
  }
  assert.match(site, /esc\(tr\(pointFormule\(x\)\)\)/);
  assert.doesNotMatch(contenus, /reel en collaboration|en collaboration avec votre compte/);
});

test('décision 5 : vitrine limitée à la Côte d\'Azur, au Var et à Monaco ; ni VTC ni marque hors sujet', () => {
  const dehors = [{ nom: 'Apartamentos en Tudela', ville: 'Tudela' }, { nom: 'OPENDREAM', ville: 'Bali' }, { nom: 'MYNARYA', ville: 'Dubaï' },
    { nom: 'Les Bronzes du Nord', ville: 'Le Tréport' }, { nom: 'Prostcrastination', ville: 'Montpellier' }, { nom: 'Magnolia Café', ville: 'Toulouse' },
    { nom: 'Ekces Champagne Gun' }, { nom: 'Top Service VTC | Nice', ville: 'Nice' }, { nom: 'Chauffeur Côte d’Azur et concierge', ville: 'Nice' }, { nom: 'Day to Night Marseille' }];
  for (const p of dehors) assert.equal(partenaireDansZone(p), false, p.nom);
  const dedans = [{ nom: 'Frigo 16' }, { nom: 'High Club', ville: 'Nice' }, { nom: 'Jimmy\'z', ville: 'Monaco' }, { nom: 'Le Beer Truck Le Baràthym', ville: 'Toulon', adresse: '32 Boulevard Docteur Cuneo, 83000 Toulon' },
    { nom: 'L\'Élixir Club', ville: 'Saint-Mandrier-sur-Mer' }, { nom: 'House en Provence', ville: 'Saint-Cézaire-sur-Siagne' }];
  for (const p of dedans) assert.equal(partenaireDansZone(p), true, p.nom);
  assert.ok(HORS_ZONE.test('Toulouse') && HORS_ZONE.test('Montpellier') && HORS_ZONE.test('Marseille') && HORS_ZONE.test('Aix-en-Provence'));
  assert.match(site, /partenaireDansZone\(p\)\)/);
  // Le nombre affiché reste celui ordonné par le directeur.
  assert.match(site, /T\?\.nbPartenaires \|\| '200'\}\+/);
});

test('décision 6 : aucune promesse de résultat côté organisateurs', () => {
  assert.doesNotMatch(sansCommentaires(`${site}\n${contenus}`), /aide à remplir|remplir vos soirées|remplir ta salle'/);
});

test('redirection d\'une fiche retirée : même nuit, même ville ET un mot du nom en commun ; sinon l\'agenda', () => {
  const faites = ['dj-k-net-after-berlin-techno-2026-12-13', 'dolce-vita-live-2026-12-13'];
  const villeDe = new Map([['dj-k-net-after-berlin-techno-2026-12-13', 'Nice'], ['dolce-vita-live-2026-12-13', 'Cannes']]);
  assert.equal(cibleRedirection('soiree-live-music-avec-dolce-farniente-2026-12-13', { faites, villeDe, ville: 'Nice' }), '#agenda');
  assert.equal(cibleRedirection('dj-k-net-berlin-2026-12-13', { faites, villeDe, ville: 'Nice' }), 'soiree/dj-k-net-after-berlin-techno-2026-12-13/');
  assert.equal(cibleRedirection('naughty-or-nice-gift-grab-2026-12-13', { faites, villeDe, ville: 'Nice' }), '#agenda');
});
