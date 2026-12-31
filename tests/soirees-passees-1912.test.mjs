// 19/12/2026 (Search Console : 934 adresses d'anciennes soirées en 404) : l'adresse d'une soirée passée garde une page
// « soirée terminée », jamais indexée, qui renvoie tout de suite vers l'agenda, pendant 365 jours après la soirée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageSoireeTerminee, soireesPasseesAGarder, passeeAGarder, ID_FICHE, JOURS_PASSEES } from '../src/site.mjs';
import { LANGUES } from '../src/site-langues.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = readFileSync(path.join(ROOT, 'src/site.mjs'), 'utf8');

test('soirée passée : page sans index, renvoi immédiat vers l\'agenda de sa langue, canonique sans #', () => {
  for (const l of LANGUES) {
    const rel = l === 'fr' ? '../../' : '../../../';
    const h = pageSoireeTerminee({ lang: l, rel, nom: 'Techno <Night>' });
    assert.match(h, /<meta name="robots" content="noindex">/, l);
    assert.match(h, /<meta name="teufy-ancienne-fiche" content="terminee">/, l); // repère des outils de test (pages ignorées)
    const cible = `${rel}${l === 'fr' ? '' : `${l}/`}#agenda`;
    assert.ok(h.includes(`<meta http-equiv="refresh" content="0; url=${cible}">`), l);
    assert.ok(h.includes(`<a href="${cible}">`), l);
    const canon = h.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
    assert.ok(canon && !canon.includes('#'), `${l} : canonique sans fragment (${canon})`);
    assert.match(canon, /^https:\/\//, l); // adresse complète (URL_SITE)
    assert.match(h, /script-src 'self'/, l); // même politique de sécurité que les autres pages de renvoi
    assert.ok(!h.includes('<Night>'), `${l} : nom échappé`);
    assert.match(h, new RegExp(`<html lang="${l}"`));
  }
  assert.match(pageSoireeTerminee({ lang: 'ar' }), /dir="rtl"/);
});

test('soirées passées gardées 365 jours, identifiants vérifiés', () => {
  const now = new Date('2026-12-19T10:00:00Z');
  assert.equal(JOURS_PASSEES, 365);
  assert.equal(passeeAGarder('2026-12-01', now), true);
  assert.equal(passeeAGarder('2025-12-01', now), false);
  assert.equal(passeeAGarder('n-importe', now), false);
  const m = soireesPasseesAGarder({ 'techno-nice-2026-11-28': '2026-11-28', 'deux-2026-11-28-2': '2026-11-28', 'vieille-2025-06-01': '2025-06-01',
    '../etc-2026-11-28': '2026-11-28', 'faux-jour-2026-11-28': '2026-11-29', 'sans-date': '2026-11-28' }, now);
  assert.deepEqual(Object.keys(m).sort(), ['deux-2026-11-28-2', 'techno-nice-2026-11-28']);
  assert.ok(!ID_FICHE.test('../x-2026-11-28') && !ID_FICHE.test('X-2026-11-28') && ID_FICHE.test('a-2026-11-28'));
});

test('site.mjs : les fiches passées ne sont plus supprimées sans page, la liste est relue et enregistrée', () => {
  assert.match(site, /contenus', 'soirees-passees\.json'/);
  // 31/12/2026 : sauf les soirées passées hors zone (contenus/soirees-passees.json, hors_zone ; tests/archives-zone.test.mjs).
  assert.match(site, /if \(jour < aujourdhuiParis\) \{ if \(ID_FICHE\.test\(x\) && passeeAGarder\(jour, now\) && !ARCHIVES_HORS\[x\]\) PASSEES\[x\] = jour; continue; \}/);
  assert.match(site, /if \(faites\.has\(x\) \|\| jour >= aujourdhuiParis \|\| !ID_FICHE\.test\(x\) \|\| ARCHIVES_HORS\[x\]\) continue;/);
  assert.match(site, /for \(const \[x, jour\] of Object\.entries\(PASSEES\)\) \{\n\s+if \(faites\.has\(x\)/);
  assert.match(site, /pageSoireeTerminee\(\{ lang: l,/);
  assert.match(site, /await writeFile\(FICHIER_PASSEES,/);
});

test('contenus/soirees-passees.json : adresses valides, jour cohérent avec l’adresse', () => {
  const j = JSON.parse(readFileSync(path.join(ROOT, 'contenus/soirees-passees.json'), 'utf8'));
  const ids = Object.entries(j.soirees || {});
  assert.ok(ids.length > 0);
  for (const [id, jour] of ids) {
    assert.ok(ID_FICHE.test(id), id);
    assert.equal(id.match(/-(\d{4}-\d{2}-\d{2})(?:-\d+)?$/)[1], jour, id);
  }
});
