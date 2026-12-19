// Directeur, 19/12/2026 : « vérifie bien que ça ne met pas auto entrepreneur sur le site ! ». Teufy est exploitée par une
// société privée monégasque (source de vérité, conflit tranché le 08/12/2026) ; l'ancienne entreprise individuelle
// ne doit jamais apparaître. (Aucun identifiant de cette ancienne structure n'est écrit ici : dépôt public.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const INTERDIT = /auto[- ]?entrepreneu|micro[- ]?entrepris|entreprise individuelle|entrepreneur individuel|sole (trader|proprietor)|self-employed|autoemprendedor|aut[oó]nomo\b|ditta individuale|Einzelunternehm/i;

test('statut juridique : la configuration du site dit « société privée monégasque », jamais auto-entrepreneur', () => {
  const c = JSON.parse(readFileSync(path.join(ROOT, 'config.json'), 'utf8')).site;
  assert.equal(c.forme, 'société privée monégasque');
  assert.ok(!c.siren && !c.siret, 'aucun numéro de l\'ancienne entreprise individuelle');
  for (const v of Object.values(c)) assert.doesNotMatch(JSON.stringify(v), INTERDIT);
  for (const f of ['src/site-contenus.mjs', 'src/site-legal.mjs']) assert.doesNotMatch(readFileSync(path.join(ROOT, f), 'utf8'), INTERDIT, f);
});

test('statut juridique : aucune page légale ni « à propos » construite ne parle d\'auto-entrepreneur (toutes les langues)', () => {
  const langues = ['', 'en/', 'es/', 'it/', 'ar/', 'zh/', 'de/'];
  let vues = 0;
  for (const l of langues) for (const p of ['mentions-legales', 'cgu', 'cgv', 'confidentialite', 'reglement-concours', 'a-propos', 'qui-sommes-nous']) {
    const f = path.join(ROOT, l, p, 'index.html');
    if (!existsSync(f)) continue;
    vues++;
    assert.doesNotMatch(readFileSync(f, 'utf8'), INTERDIT, `${l}${p}`);
  }
  assert.ok(vues >= 1);
});
