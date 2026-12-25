// Accès des robots (décision du fondateur du 21/12/2026, qui remplace celle du 16/12/2026 « bloquer sauf citation » ; source de
// vérité : standards/exigences-communes.md section 7) : moteurs de recherche, robots des IA (entraînement compris) et aperçus de
// liens autorisés (Instagram récupère les médias sur /media/) ; seuls les aspirateurs sans intérêt refusés ; plus de balises noai
// ni de réserve TDM ; TDMRep servi malgré le point (.nojekyll + include-hidden-files) ; pas de llms.txt ; mention juridique.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { robotsTxt, ROBOTS_IA, MOTEURS, CITATION, APERCUS, AI_TXT, tdmrep, RESERVE_DROITS, piedDroits } from '../src/anti-scraping.mjs';
import { robotsPermet } from '../src/robots.mjs';
import { pourTests as P } from '../src/site.mjs';
import { LEGAL, CGU } from '../src/site-contenus.mjs';
import { LANGUES, TXT, TRAD_FIXES } from '../src/site-langues.mjs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const U = 'https://teufyparty.com';
const prives = ['/out/', '/apercus/', '/livrables/', '/tests/', '/studio/', '/veille/', '/tiktok/', '/pilotage/'];

for (const [nom, txt] of [['robots.txt généré', robotsTxt({ urlSite: `${U}/`, prives })], ['robots.txt du dépôt', lire('robots.txt')]]) {
  test(`${nom} : seuls les aspirateurs sans intérêt refusés ; moteurs, IA et aperçus autorisés, médias Instagram toujours lisibles`, () => {
    assert.deepEqual([...ROBOTS_IA].sort(), ['Bytespider', 'Diffbot', 'ImagesiftBot', 'Kangaroo Bot', 'Omgilibot', 'PanguBot', 'Scrapy', 'Timpibot', 'img2dataset']);
    for (const ua of ROBOTS_IA) {
      assert.equal(robotsPermet(txt, `${U}/`, ua), false, `${ua} doit être refusé`);
      assert.equal(robotsPermet(txt, `${U}/media/x.jpg`, ua), false, `${ua} doit être refusé sur /media/`);
    }
    for (const ua of ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'Google-Extended', 'GoogleOther',
      'Applebot-Extended', 'PerplexityBot', 'Perplexity-User', 'Amazonbot', 'meta-externalagent', 'meta-webindexer', 'MistralAI-User', 'MistralAI-Index', 'DuckAssistBot', 'cohere-ai', 'CCBot'])
      assert.ok(CITATION.includes(ua) && !ROBOTS_IA.includes(ua), `${ua} : robot des IA autorisé`);
    for (const ua of [...MOTEURS, ...CITATION, 'FacebookBot', 'YouBot']) {
      assert.equal(robotsPermet(txt, `${U}/`, ua), true, `${ua} : accueil`);
      assert.equal(robotsPermet(txt, `${U}/soirees-nice/`, ua), true, `${ua} : pages`);
      assert.equal(robotsPermet(txt, `${U}/studio/`, ua), false, `${ua} : dossier privé`);
    }
    for (const ua of APERCUS) for (const chemin of ['/', '/media/posts/1.jpg', '/media/tiktok/a.mp4', '/site/img/x.webp', '/apercus/a.png'])
      assert.equal(robotsPermet(txt, `${U}${chemin}`, ua), true, `${ua} doit pouvoir lire ${chemin}`);
    assert.match(txt, /User-agent: facebookexternalhit\nAllow: \/\n/);
    assert.match(txt, /User-agent: meta-externalfetcher\nAllow: \/\n/);
    assert.match(txt, /^User-agent: \*\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\n/m);
    assert.doesNotMatch(txt, /__usage_ai-training|ai-train=no/);
    assert.doesNotMatch(txt, /noarchive|nocache|nosnippet|ai-grounding/i);
    assert.match(txt, /Sitemap: https:\/\/teufyparty\.com\/sitemap\.xml/);
    // Aucun groupe de moteur, d'IA ou d'aperçu ne bloque tout le site.
    for (const ua of [...MOTEURS, ...CITATION, ...APERCUS]) assert.doesNotMatch(txt, new RegExp(`User-agent: ${ua}\\nDisallow: /\\n`));
  });
}

test('balises de chaque page : indexation, aperçus larges, sans noai, noimageai ni tdm-reservation (sans nosnippet)', () => {
  for (const l of LANGUES) {
    const g = P.gabarit({ lang: l, t: TXT[l], titre: 'T', description: 'D', chemin: 'x/', base: '../', corps: '<p>c</p>', compte: '@teufy_official' });
    assert.match(g, /<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">/, l);
    assert.doesNotMatch(g, /noai|noimageai|tdm-reservation/, l);
    assert.doesNotMatch(g, /nosnippet|noindex/, l);
    const pied = g.slice(g.indexOf('<footer>'), g.indexOf('</footer>'));
    assert.match(pied, /© 20\d\d Teufy/, `${l} : © dans le pied de page`);
  }
  assert.equal(piedDroits('fr', 2026), '© 2026 Teufy. Droits d’auteur et droit à l’image réservés.');
});

test('/.well-known/tdmrep.json sans réserve et réellement publié (dossier caché : .nojekyll et include-hidden-files) ; ai.txt ouvert', () => {
  for (const json of [tdmrep(`${U}/`), lire('.well-known/tdmrep.json')]) {
    const t = JSON.parse(json);
    assert.ok(t.some((x) => x.location === '/' && x['tdm-reservation'] === 0));
    assert.ok(t.every((x) => x['tdm-reservation'] === 0));
  }
  assert.ok(existsSync(new URL('../.nojekyll', import.meta.url)));
  const pages = lire('.github/workflows/teufy-pages.yml');
  assert.match(pages, /include-hidden-files: true/);
  assert.match(pages, /touch _site\/\.nojekyll/);
  assert.doesNotMatch(pages, /--exclude='\.well-known|--exclude='\.\*'/);
  assert.match(lire('ai.txt'), /User-Agent: \*\nAllow: \//);
  assert.doesNotMatch(lire('ai.txt'), /Disallow/);
  assert.equal(lire('ai.txt'), AI_TXT);
});

test('llms.txt rétabli (25/12/2026) : généré à chaque construction, factuel, sans interdiction, jamais lié depuis les pages', () => {
  const site = lire('src/site.mjs');
  assert.match(site, /writeFile\(path\.join\(ROOT, 'llms\.txt'\), llmsTxt\(/);
  assert.doesNotMatch(site, /rmSync\([^)]*llms\.txt/);
  for (const w of ['teufy-instagram.yml', 'teufy-paiements.yml']) assert.match(lire(`.github/workflows/${w}`), /ai\.txt llms\.txt/, w);
  const l = P.llmsTxt({ soirees: [], jourIso: '2026-12-25' });
  assert.match(l, /^# Teufy\n\n> Teufy \(teufyparty\.com\)/);
  assert.match(l, /\/faq\/\)/);
  assert.doesNotMatch(l, /noai|interdit|Disallow|refus/i);
  const g = P.gabarit({ lang: 'fr', t: TXT.fr, titre: 'T', description: 'D', chemin: '', base: './', corps: '<p>c</p>', compte: '@teufy_official' });
  assert.doesNotMatch(g, /llms/);
});

test('mention juridique : moteurs et IA autorisés (L. 122-5-3, directive 2019/790), droits d\'auteur et droit à l\'image réservés', () => {
  const T = { raison_sociale: 'Teufy', forme: 'société privée monégasque', directeur: 'X' };
  for (const C of [LEGAL(T, '@teufy_official'), CGU(T, '@teufy_official')]) {
    const x = JSON.stringify(C);
    for (const re of [/droit d'auteur|droits d'auteur/, /intelligence artificielle/, /entraînement des modèles/, /ne s'oppose pas à la fouille de textes et de données/,
      /L\. 122-5-3 du Code de la propriété intellectuelle/, /directive \(UE\) 2019\/790/, /droit à l'image/, /autorisation écrite/]) assert.match(x, re);
    assert.doesNotMatch(x, /s'oppose expressément|entraîner un système d'intelligence artificielle sont interdites/);
  }
  assert.equal(RESERVE_DROITS.length, 2);
  for (const f of RESERVE_DROITS) for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.ok(TRAD_FIXES[f]?.[l], `traduction ${l} : ${f.slice(0, 40)}`);
});
