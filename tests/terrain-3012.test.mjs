// Contrôle terrain du 30/12/2026 : chaque défaut corrigé a son contrôle automatique.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { relireSoiree, sourceAnnulee, appliquerRelecture, statutSoiree } from '../src/relecture.mjs';
import { estRetiree, soireesRetirees } from '../src/coherence.mjs';
import { duSoir, enJournee } from '../src/site.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('terrain 30/12 : une source annulée, reportée ou suspendue est reconnue (jamais un bouton « Annuler »)', () => {
  assert.equal(sourceAnnulee('<title>Annulation du feu d&#039;artifice du 31 décembre - Saint-Tropez Tourisme</title>'), 'titre');
  assert.equal(sourceAnnulee('<title>Billetterie</title><p>The publication of this page was suspended by the organizer</p>'), 'suspendue');
  assert.equal(sourceAnnulee('<script type="application/ld+json">{"@type":"Event","eventStatus":"https://schema.org/EventCancelled"}</script>'), 'statut');
  assert.equal(sourceAnnulee('<title>Céleste New Year</title><button>Annuler</button><span>cancel</span>'), '');
  const r = relireSoiree({ name: 'Feu d’artifice', start: '2026-12-31T18:30:00.000Z', venue: 'Port', city: 'Saint-Tropez' }, '<title>Annulation du feu d’artifice du 31 décembre</title><p>jeudi 31 décembre 19h30</p>');
  assert.equal(r.verdicts.annulation, 'contredit');
  assert.equal(statutSoiree(r.verdicts), 'contredite');
  const cle = 'x';
  const { soirees, retirees } = appliquerRelecture([{ name: 'A', start: '2026-12-31T18:30:00.000Z', url: 'https://ex.fr/a' }], { soirees: {} });
  assert.equal(soirees.length, 1); assert.equal(retirees.length, 0); void cle;
});

test('terrain 30/12 : une billetterie d’une autre région contredit le lieu, même si le nom du lieu y est (Bal Pop’ à Saint-Herblain)', () => {
  const html = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Event","name":"Nouvel an Ange & Démon","startDate":"2026-12-31T22:00:00+01:00","location":{"@type":"Place","name":"Le Bal Pop'","address":{"@type":"PostalAddress","postalCode":"44800","streetAddress":"91 route de Vannes"}}}</script>`;
  const r = relireSoiree({ name: "Ange ou Démon ? Nouvel An 2026 au Bal Pop'", start: '2026-12-31T21:00:00.000Z', venue: "Le Bal Pop'", city: 'Toulon' }, html, 'https://my.weezevent.com/nouvel-an-ange-demon');
  assert.equal(r.verdicts.lieu, 'contredit');
  // Même lieu dans la zone (code postal 06) : confirmé.
  const ok = relireSoiree({ name: 'Nouvel an', start: '2026-12-31T21:00:00.000Z', venue: 'Le Bal Pop', city: 'Nice' }, html.replace('44800', '06000'), 'https://ex.fr/x');
  assert.equal(ok.verdicts.lieu, 'confirme');
});

test('terrain 30/12 : soirées fausses ou annulées démenties (Keen V, Bal Pop’, Saint-Tropez, Studio 87, doublons Aztek et So Floyd)', () => {
  const l = soireesRetirees();
  assert.ok(estRetiree({ name: 'Keen V', start: '2027-01-01T19:00:00.000Z' }, l));
  for (const url of ['https://my.weezevent.com/nouvel-an-ange-demon', 'https://www.sainttropeztourisme.com/fr/fiche/feu-d-artifice-du-31-decembre-7137640',
    'https://www.billetweb.fr/soiree-du-31-decembre-2026-avec-repas-et-dj-soiree', 'https://lupop.fr/sortir/mandelieu-la-napoule/evenement/aztek-x-club-sonore-x-playa-chica-new-year-eve-3112',
    'https://www.le-mensuel.com/evenement/%e2%98%85-palais-nikaia-so-floyd-pink-floyd-show/']) assert.ok(estRetiree({ name: 'x', start: '2026-12-31T20:00:00.000Z', url }, l), url);
  // La vraie fiche Shotgun d'Aztek et le So Floyd de Ticketmaster restent.
  assert.ok(!estRetiree({ name: 'NYE Party – AZTEK & CLUB SONORE', start: '2026-12-31T18:00:00.000Z', url: 'https://shotgun.live/events/aztek-clubsonore-playachica-31decembre' }, l));
  assert.ok(!estRetiree({ name: 'So Floyd - The Pink Floyd Show', start: '2027-01-31T17:00:00.000Z', url: 'https://www.ticketmaster.fr/fr/manifestation/so-floyd-the-pink-floyd-show-billet/idmanif/661858' }, l));
});

test('terrain 30/12 : un événement qui commence l’après-midi et finit après minuit est une soirée (réveillon de Valberg)', () => {
  const valberg = { debut: '2026-12-31T15:30:00.000Z', fin: '2027-01-01T01:00:00.000Z' };
  assert.ok(duSoir(valberg)); assert.ok(!enJournee(valberg));
  assert.ok(enJournee({ debut: '2026-12-31T13:00:00.000Z', fin: '2026-12-31T17:00:00.000Z' }));
  assert.ok(enJournee({ debut: '2026-12-31T09:00:00.000Z' }));
  const ev = JSON.parse(lire('evenements-web.json'));
  const L = Object.values(ev).find((v) => Array.isArray(v) && v[0]?.name);
  const v = L.find((e) => e.city === 'Valberg' && /Saint Sylvestre/.test(e.name));
  if (v) { assert.match(v.url, /^https:\/\/cotedazurfrance\.fr\//); assert.equal(v.price, 0); }
  const c = L.find((e) => /^Celeste/.test(e.name) && e.city === 'Monaco');
  if (c) assert.ok(!/06h00/.test(c.description), 'Céleste finit à 5 h (Billetweb)');
});

test('terrain 30/12 : le lien étiré du titre ne reçoit jamais d’opacité (le clic sur l’affiche ouvrait rien)', () => {
  const css = lire('site/style.css');
  assert.ok(!/(^|[},])a:not\(\[class\]\):active/m.test(css), 'opacité sur tous les liens sans classe, h3 a compris');
  assert.match(css, /a:not\(\[class\],h3 a\):is\(:active,\.appui\)\{opacity:\.65\}/);
});

test('terrain 30/12 : bouton Menu avec aria-expanded, « Tout effacer » vide la date, « Voir N de plus » = un paquet', () => {
  const js = lire('site/app.js'), site = lire('src/site.mjs');
  assert.match(site, /data-menu aria-haspopup="dialog" aria-controls="menu" aria-expanded="false"/);
  assert.match(js, /setAttribute\('aria-expanded',v\)/);
  assert.match(js, /ex\(!1\)/); assert.match(js, /ex\(!0\)/);
  assert.match(js, /qsa\('\.choix-date input'\)\.forEach\(\(x\)=>\{x\.value=etat\.quand=='date'\?etat\.date:''\}\)/);
  assert.match(js, /const reste = Math\.min\(vis\.length - limite, PAQ\);/);
});

test('terrain 30/12 : doublons de lieux Le Pam Pam (Antibes / Juan-les-Pins) et rooftop de l’hôtel Méditerranée (Menton)', async () => {
  const { memeLieu } = await import('../src/lieux-doublons.mjs');
  assert.ok(memeLieu({ nom: 'Le Pam Pam', ville: 'Antibes' }, { nom: 'Le Pam Pam', ville: 'Juan-les-Pins' }));
  assert.ok(memeLieu({ nom: 'Le Roof Top du Méditerranée', ville: 'Menton' }, { nom: 'Le Rooftop (Hôtel Méditerranée)', ville: 'Menton' }));
  assert.ok(!memeLieu({ nom: 'Le Six', ville: 'Nice' }, { nom: 'Le Six', ville: 'Cannes' }));
  assert.ok(!memeLieu({ nom: 'Le Pam Pam', ville: 'Antibes', lat: 43.56, lng: 7.11 }, { nom: 'Le Pam Pam', ville: 'Juan-les-Pins', lat: 43.60, lng: 7.12 }), 'jamais à plus de 400 m');
});

test('terrain 30/12 : « joue à l’Aztek », offices de tourisme jamais « Billets », humour trouvé, message de l’accueil limité', async () => {
  const m = await import('../src/site.mjs');
  assert.equal(m.prepLieu('Inda House', 'Nice'), "à l'Inda House");
  assert.equal(m.prepLieu('Espace Indigo', 'Nice'), "à l'Espace Indigo");
  assert.equal(m.prepLieu('High Club', 'Nice'), 'au High Club');
  assert.equal(m.prepLieu('Le Six', 'Nice'), 'au Six');
  assert.ok(!m.lienBillet('https://www.explorenicecotedazur.com/en/event/le-nouvel-an-au-sheraton/'));
  assert.ok(!m.lienBillet('https://beehiveevents.app/fr/evenements/nice'));
  assert.ok(m.lienBillet('https://shotgun.live/events/aztek-clubsonore-playachica-31decembre'));
  const q = m.texteRechercheSoiree({ nom: 'Ana Godefroy – On s’accroche', accroche: 'Stand-up d’Ana Godefroy au Théâtre Lino Ventura', tags: [] });
  for (const w of ['humour', 'comedy', 'spectacle', 'one man show']) assert.ok(q.includes(w), w);
  assert.ok(!m.texteRechercheSoiree({ nom: 'Techno Night', accroche: 'Hard techno', tags: [] }).includes('humour'));
  for (const l of ['fr', 'en', 'it', 'es', 'zh', 'ar']) assert.ok(m.AUCUNE_ACCUEIL[l], l);
  assert.match(m.lienAgendaComplet('<section><p class="vide" id="aucune" hidden>Aucune.</p></section>', { lang: 'fr' }), /hidden>Aucune\. L(&#39;|')accueil ne montre que les prochains jours/);
});

test('terrain 30/12 : « Le même soir » des villes éparses par distance, WhatsApp précise la nuit d’une soirée à minuit', async () => {
  const site = lire('src/site.mjs');
  assert.match(site, /const memeSecteur = \(x\) => s\.filtreVille !== 'autres' && x\.filtreVille === s\.filtreVille;/);
  assert.match(site, /const villeDabord = \(l\) => \(s\.filtreVille === 'autres' \? l :/);
  assert.match(site, /\$\{avecHeure\(s, t\)\}\$\{precisionMinuit\(s, t\)/);
  const { precisionMinuit } = await import('../src/site.mjs');
  assert.equal(precisionMinuit({ debut: '2026-12-31T23:00:00.000Z' }, { locale: 'fr-FR' }), ' (nuit du 31 au 1er)');
});

test('terrain 30/12 : deux actus au même chapô mot pour mot = une seule actu (Mix Party, audit SEO)', async () => {
  const { filtrerActus } = await import('../src/filtre-agenda.mjs');
  const chapo = 'Mix Party annonce trois soirées exclusives sur la plage du Waikiki à Cannes, les 8, 15 et 22 mai 2027, pendant le Festival de Cannes.';
  const p = ['Trois dates sur la plage du Waikiki, à Cannes, en mai 2027, pendant le festival : les 8, 15 et 22 mai.'];
  const r = filtrerActus([
    { titre: 'Mix Party Cannes : trois soirées plage pendant le Festival de Cannes 2027', chapo, paragraphes: p, date: '2026-12-21T19:10:00+00:00', source: 'https://www.instagram.com/reel/DhOLqWDoCOv/' },
    { titre: 'Mix Party propose trois soirées plage pendant le Festival de Cannes 2027', chapo, paragraphes: p, date: '2026-12-26T19:05:38+00:00', source: 'https://www.instagram.com/reel/DhbDg_8Bc_H/' },
  ], {});
  assert.equal(r.actus.filter((a) => /Mix Party/.test(a.titre)).length, 1);
});

test('terrain 30/12 : pas d’ancrage de défilement sur les pages d’agenda (Retour depuis une fiche)', () => {
  assert.match(lire('site/style.css'), /html:has\(#agenda\)\{overflow-anchor:none\}/);
});
