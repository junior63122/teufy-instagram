// 28/12/2026 : contrôle SEO hors ligne des pages publiées (outils/verifier-seo.mjs, même commande que `npm run test:seo`).
// sitemap.xml bien formé et complet, robots.txt ouvert aux moteurs et aux robots d'IA, canoniques sur le domaine,
// JSON-LD lisible, un seul numéro de téléphone. Lecture des fichiers seulement : aucun réseau, aucune IA (environ 10 s).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const EXCLURE = 'node_modules,studio,media,src,tests,outils,equipe,contenus,audits,decors,out';

test('SEO hors ligne : sitemap, robots.txt, canoniques et JSON-LD des pages publiées', () => {
  let code = 0, out = '';
  try { out = execFileSync('node', ['outils/verifier-seo.mjs', '--racine', '.', '--site', 'https://teufyparty.com', '--exclure', EXCLURE], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); }
  catch (e) { code = e.status ?? 1; out = String(e.stdout || e.message); }
  assert.equal(code, 0, out.split('\n').filter((l) => /^ERREUR/.test(l)).slice(0, 20).join('\n'));
});
