// 19/12/2026 : chaque entreprise reliée à sa page LinkedIn officielle (source de vérité) dans les données structurées,
// pour que Google la distingue de ses homonymes ; jamais de dénomination sociale (legalName) dans l'Organization.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/site.mjs', import.meta.url), 'utf8');

test('sameAs : pages LinkedIn officielles de Teufy et des trois autres entreprises', () => {
  const debut = src.indexOf('function ldOrganisation(');
  const org = src.slice(debut, src.indexOf("'@type': 'Person'", debut));
  assert.match(org, /sameAs: .*'https:\/\/www\.linkedin\.com\/company\/teufy'/);
  assert.doesNotMatch(org, /legalName/);
  assert.match(org, /foundingDate/);
  assert.match(org, /logo:/);
  for (const u of ['oneera-tech', 'sentaryx', 'orsaya-monaco']) assert.ok(src.includes(`linkedin: 'https://www.linkedin.com/company/${u}'`), u);
  assert.match(src, /sameAs: \[e\.url, e\.fiche, \.\.\.\(e\.linkedin \? \[e\.linkedin\] : \[\]\)/);
});

// 25/12/2026 : page Facebook officielle de Teufy (sameAs et pied de page) et Facebook du fondateur (sameAs de la Person).
test('sameAs : Facebook de Teufy et du fondateur (profils vérifiés le 25/12/2026)', () => {
  const conf = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  assert.deepEqual(conf.site.reseaux_teufy, ['https://www.facebook.com/teufyofficial']);
  assert.equal(conf.site.directeur_reseaux.facebook, 'https://www.facebook.com/juniorjoyant');
  assert.match(src, /sameAs: \[`https:\/\/www\.instagram\.com\/\$\{handle\}\/`, \.\.\.\(T\.reseaux_teufy \|\| \[\]\)/);
  assert.match(src, /RESEAUX_TEUFY\.filter\(\(u\) => \/\^https:\\\/\\\/www\\\.facebook\\\.com\\\/\/\.test\(u\)\)/);
});
