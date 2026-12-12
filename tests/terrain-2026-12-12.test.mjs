// Contrôle terrain du 12/12/2026 : défauts confirmés, chacun avec le contrôle qui l'aurait détecté.
import test from 'node:test';
import assert from 'node:assert/strict';
import { artistesSource } from '../src/extract.mjs';
import { lieuDuCompte, fermeASaison } from '../src/filtre-agenda.mjs';
import { soireesRetirees } from '../src/coherence.mjs';

test('terrain 12/12 : un nom de type schema.org (« Organization ») n\'est jamais un artiste', () => {
  assert.deepEqual(artistesSource('Organization'), []);
  assert.deepEqual(artistesSource(['Person', 'Kami Octet']), ['Kami Octet']);
});

test('terrain 12/12 : lieu donné par son pseudo Instagram → nom, ville et adresse de sa fiche (Gare Croisette à Cannes, pas Nice)', () => {
  const e = lieuDuCompte({ name: 'La California Love', venue: 'garecroisette', city: 'Nice' });
  assert.equal(e.venue, 'Gare Croisette');
  assert.equal(e.city, 'Cannes');
  assert.equal(lieuDuCompte({ venue: 'Le 109', city: 'Nice' }).city, 'Nice'); // un vrai nom de lieu n'est pas touché
});

test('terrain 12/12 : soirée de la recherche web dans un lieu fermé à cette saison écartée (Jimmy\'z le 18/12), Nouvel An gardé', () => {
  const details = { 'jimmy-z-monte-carlo-monaco': { horaires: 'ven–sam 23h30–5h (mars–juin et sept.) · fermé oct.–fév. (sauf événements, ex. Nouvel An)' } };
  const e = { source: 'web', venue: 'Jimmy’z Monte‑Carlo', city: 'Monaco' };
  assert.equal(fermeASaison({ ...e, venue: "Jimmy'z Monte‑Carlo", start: '2026-12-18T21:00:00Z' }, details), true);
  assert.equal(fermeASaison({ ...e, venue: "Jimmy'z Monte-Carlo", start: '2026-12-31T22:00:00Z' }, details), false);
  assert.equal(fermeASaison({ ...e, venue: "Jimmy'z Monte-Carlo", start: '2026-07-10T21:00:00Z' }, details), false);
  assert.equal(fermeASaison({ ...e, source: 'shotgun', venue: "Jimmy'z Monte-Carlo", start: '2026-12-18T21:00:00Z' }, details), false); // billetterie : vraie soirée
});

test('terrain 12/12 : « Echoes From Morocco » (17/11 au Théâtre de Grasse, annoncé au 17/12 par nouvelle-vague.com) est retiré', () => {
  assert.ok(soireesRetirees().some((x) => /echoes-from-morocco/.test(x.url || '')));
});

test('terrain 12/12 : navigation (menu traduit, compteur accordé, Retour ferme le menu)', async () => {
  const { readFileSync } = await import('node:fs');
  const site = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.match(site, /\['faq\/', \{ zh: '常见问题', ar: 'الأسئلة الشائعة' \}\[lang\]/);
  assert.match(site, /\['after\/', \{ zh: '派对后活动', ar: 'حفلات الأفتر' \}\[lang\]/);
  assert.doesNotMatch(site, /aria-label="\$\{COMPTES_NAV\[d\]\} /, 'compteur du menu : « 1 soirées »');
  assert.match(site, /COMPTES_NAV\[d\] === 1 \? t\.js\.soiree : lang === 'ar' \? soireesAr/);
  assert.match(app, /history\.pushState\(\{ menu: 1 \}/);
  assert.match(app, /addEventListener\('popstate', \(\) => history\.state\?\.menu \|\| fermerMenu\(\)\)/);
});
