// Contrôle terrain du 23/12/2026, défauts restants corrigés le 24/12/2026 : chaque défaut a son test (il l'aurait détecté).
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { pourTests as P, heureAnglaise, libelleInfos, texteIcs, fichierIcs, siteOfficielLieu, filFiche } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';
import { siteDeNosLieux } from '../src/filtre-agenda.mjs';
import { accueilDUnAutre } from '../src/comptes.mjs';

const tr = (x) => x;
const S = (o = {}) => ({ id: 'essai-2026-12-31', nom: 'Essai', debut: '2026-12-31T22:00:00.000Z', jour: '2026-12-31', lieu: 'Le Club', ville: 'Nice', prix: 10, offres: [], styles: ['techno'], tags: [], genres: 'Techno', accroche: '', filtreVille: 'nice', url: '', artistes: [], autres_dates: [], fin: '', ...o });
const fiche = (s, { lang = 'fr', soirees = [s] } = {}) => { const h = P.pageSoiree({ lang, t: TXT[lang], tr, base: '../../', compte: '@teufy_official', T: { email: 'contact@exemple.fr' }, chemin: `soiree/${s.id}/`, s, soirees, maj: '', lieux: [] }); return h.slice(h.indexOf('<main'), h.indexOf('</main>')); };
const ids = (html) => [...html.matchAll(/<article class="carte[^"]*"[^>]*data-id="([^"]+)"/g)].map((m) => m[1]);

test('C-07 : « Le même soir » s\'affiche dans l\'ordre du choix (même secteur, puis distance), pas affiche d\'abord', () => {
  // Antibes (cas du contrôle) : Nice à 19 km avec affiche et plus tôt, Cannes à 7,8 km sans affiche ; Juan-les-Pins même secteur.
  const moi = S({ id: 'moi', ville: 'Antibes', filtreVille: 'antibes', lat: 43.5808, lng: 7.1251 });
  const nice = S({ id: 'nice', ville: 'Nice', filtreVille: 'nice', lat: 43.6961, lng: 7.2718, debut: '2026-12-31T19:00:00.000Z', affiche: 'site/affiches/a.jpg' });
  const cannes = S({ id: 'cannes', ville: 'Cannes', filtreVille: 'cannes', lat: 43.5513, lng: 7.0128, debut: '2026-12-31T23:00:00.000Z' });
  const juan = S({ id: 'juan', ville: 'Antibes', filtreVille: 'antibes', lat: 43.5700, lng: 7.1100, debut: '2026-12-31T23:30:00.000Z' });
  const m = fiche(moi, { soirees: [moi, nice, cannes, juan] });
  assert.deepEqual(ids(m.slice(m.indexOf('class="similaires'))), ['juan', 'cannes', 'nice']);
  // À égalité (même secteur, distance inconnue) : affiches d'abord puis heures, comme avant (panel tour 11).
  const a = S({ id: 'a', debut: '2026-12-31T18:00:00Z' }), b = S({ id: 'b', debut: '2026-12-31T23:00:00Z', affiche: 'site/affiches/b.jpg' });
  const moi2 = S({ id: 'moi2' }), m2 = fiche(moi2, { soirees: [moi2, a, b] });
  assert.deepEqual(ids(m2.slice(m2.indexOf('class="similaires'))), ['b', 'a']);
});

test('C-11 : le fichier calendrier est dans la langue de la page (libellés et rappels), un fichier par langue', () => {
  const s = S({ url: 'https://shotgun.live/fr/events/essai', accroche: 'Une nuit techno au bord de la mer' });
  const fr = texteIcs(s, { lang: 'fr', compte: '@teufy_official' }).replace(/\r\n /g, '');
  assert.match(fr, /DESCRIPTION:Une nuit techno[^]*Billets : https/);
  assert.match(fr, /DESCRIPTION:Demain : Essai/); assert.match(fr, /DESCRIPTION:Dans 2 h : Essai/);
  const en = texteIcs(s, { lang: 'en', compte: '@teufy_official', tr: (x) => (x === s.accroche ? 'A techno night by the sea' : x) }).replace(/\r\n /g, '');
  assert.match(en, /A techno night by the sea\\nTickets : https/);
  assert.match(en, /DESCRIPTION:Tomorrow : Essai/); assert.match(en, /DESCRIPTION:In 2 hours : Essai/);
  for (const lang of LANGUES.filter((l) => l !== 'fr')) {
    const x = texteIcs(s, { lang, compte: '@teufy_official' }).replace(/\r\n /g, '');
    assert.doesNotMatch(x, /Billets :|Demain :|Dans 2 h :|Une nuit techno/, `${lang} : texte français dans l'agenda`);
  }
  assert.equal(fichierIcs('x-2026-12-31'), 'x-2026-12-31.ics');
  assert.equal(fichierIcs('x-2026-12-31', 'ar'), 'x-2026-12-31.ar.ics');
  assert.match(fiche(s, { lang: 'en' }), /href="\.\.\/\.\.\/site\/ics\/essai-2026-12-31\.en\.ics" download>Add to calendar</);
  assert.match(fiche(s), /href="\.\.\/\.\.\/site\/ics\/essai-2026-12-31\.ics" download>/);
});

test('C-13 : « Infos » vers un événement Facebook dit « Voir sur Facebook » (toutes les langues)', () => {
  const s = S({ url: 'https://www.facebook.com/events/1157920890251618/' });
  assert.equal(libelleInfos(s, TXT.fr), 'Voir sur Facebook');
  assert.equal(libelleInfos(s, TXT.en), 'See on Facebook');
  for (const l of LANGUES) assert.match(libelleInfos(s, TXT[l]), /Facebook/, l);
  assert.match(fiche(s), /class="bouton contour bouton-infos"[^>]*>Voir sur Facebook</);
  assert.equal(libelleInfos(S({ url: 'https://www.mairie-exemple.fr/agenda' }), TXT.fr), 'Infos');
  assert.equal(libelleInfos(S({ url: 'https://www.instagram.com/p/abc/' }), TXT.fr), 'Voir sur Instagram');
});

test('C-14 : « Site du lieu » ne mène jamais à l\'accueil d\'un autre site (port de Saint-Laurent-du-Var pour le Monkeys Bar)', () => {
  assert.equal(accueilDUnAutre('https://port-saint-laurent.com', 'Monkeys Bar'), true);
  assert.equal(siteOfficielLieu({ nom: 'Monkeys Bar', site: 'https://port-saint-laurent.com' }), '');
  assert.equal(siteDeNosLieux({ venue: 'Monkeys Bar', city: 'Saint-Laurent-du-Var' }, [{ nom: 'Monkeys Bar', ville: 'Saint-Laurent-du-Var', site: 'https://port-saint-laurent.com' }]), '');
  // Les vrais sites restent : domaine au nom du lieu, ou page intérieure propre au lieu.
  assert.equal(siteOfficielLieu({ nom: 'Le Zéphyr Club', site: 'https://zephyr-club-essai.fr' }), 'https://zephyr-club-essai.fr');
  assert.equal(siteOfficielLieu({ nom: 'Jimmy’z', site: 'https://www.montecarlosbm.com/fr/nightlife/jimmyz-monte-carlo' }), 'https://www.montecarlosbm.com/fr/nightlife/jimmyz-monte-carlo');
  assert.equal(siteOfficielLieu({ nom: 'Le 109', site: 'https://le109-essai.fr/' }), 'https://le109-essai.fr/');
  assert.equal(accueilDUnAutre('https://exemple.fr', ''), false, 'sans nom de lieu : pas de refus');
  assert.equal(siteDeNosLieux({ venue: 'Kosma Club', city: 'Nice' }, [{ nom: 'Kosma Club', ville: 'Nice', site: 'https://kosmaclub.com' }]), 'https://kosmaclub.com');
});

test('C-15 : 23:55 est « 11:55 pm » en anglais (comme « 23h55 » en français) ; « midnight » pour 00:00 et 23:59 seulement', () => {
  assert.equal(heureAnglaise('23:55'), '11:55 pm');
  assert.equal(heureAnglaise('23:59'), 'midnight');
  assert.equal(heureAnglaise('00:00'), 'midnight');
  const s = S({ id: 'black-code-2026-12-26', nom: 'Black Code', debut: '2026-12-26T22:55:00.000Z', jour: '2026-12-26' });
  const en = fiche(s, { lang: 'en' }), fr = fiche(s);
  assert.match(en, /11:55 pm/); assert.doesNotMatch(en.slice(0, en.indexOf('class="similaires') > 0 ? en.indexOf('class="similaires') : undefined), /midnight/);
  assert.match(fr, /23h55/);
});

test('NAV-A02 : fil d\'Ariane des fiches (soirée, lieu, actu) nommé, page en cours marquée, séparateurs cachés', () => {
  const f = filFiche('en', ['<a href="./">Teufy</a>'], 'X');
  assert.equal(f, '<nav class="ariane" aria-label="Breadcrumb"><a href="./">Teufy</a> <bdi aria-hidden="true">›</bdi> <span aria-current="page">X</span></nav>');
  for (const lang of ['fr', 'en', 'ar']) {
    const nav = fiche(S(), { lang }).match(/<nav class="ariane"[^>]*>[^]*?<\/nav>/)[0];
    assert.match(nav, /^<nav class="ariane" aria-label="[^"]+">/, lang);
    assert.match(nav, /<span aria-current="page">Essai<\/span><\/nav>$/, lang);
    assert.doesNotMatch(nav.replace(/<[^>]+>[^<]*<\/(?:a|span)>|<bdi aria-hidden="true">›<\/bdi>|<[^>]+>/g, ''), /›/, `${lang} : « › » lu à voix haute`);
  }
  // Fiches de lieu et articles d'actus : le même composant, plus aucun fil écrit à la main.
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(site, /<nav class="ariane"><a/);
  assert.equal((site.match(/\$\{filFiche\(lang, \[/g) || []).length, 3, 'soirée, actu, lieu');
});
