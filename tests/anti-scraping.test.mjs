// Protection contre le scraping et l'IA (décision du fondateur du 16/12/2026, « bloquer sauf citation », source de vérité :
// standards/exigences-communes.md section 7) : entraînement, lecture à la demande et aspirateurs refusés ; moteurs de recherche,
// robots de citation des moteurs à IA et aperçus de liens autorisés (Instagram récupère les médias sur /media/),
// balises dans chaque page, TDMRep servi malgré le point (.nojekyll + include-hidden-files), plus de llms.txt, mention juridique.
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
  test(`${nom} : entraînement et aspirateurs refusés partout ; moteurs, citation et aperçus autorisés, médias Instagram toujours lisibles`, () => {
    for (const ua of ['GPTBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Perplexity-User', 'MistralAI-User', 'MistralAI-Training', '__usage_ai-training',
      'Google-Extended', 'GoogleOther', 'Applebot-Extended', 'meta-externalagent', 'CCBot', 'Bytespider', 'Amazonbot', 'Diffbot', 'img2dataset', 'Scrapy', ...ROBOTS_IA]) {
      assert.equal(robotsPermet(txt, `${U}/`, ua.split('/')[0]), false, `${ua} doit être refusé`);
      assert.equal(robotsPermet(txt, `${U}/media/x.jpg`, ua.split('/')[0]), false, `${ua} doit être refusé sur /media/`);
    }
    for (const ua of ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'DuckAssistBot', 'MistralAI-Index', 'Amzn-SearchBot', 'meta-webindexer'])
      assert.ok(CITATION.includes(ua) && !ROBOTS_IA.includes(ua), `${ua} : robot de citation`);
    for (const ua of [...MOTEURS, ...CITATION]) {
      assert.equal(robotsPermet(txt, `${U}/`, ua), true, `${ua} : accueil`);
      assert.equal(robotsPermet(txt, `${U}/soirees-nice/`, ua), true, `${ua} : pages`);
      assert.equal(robotsPermet(txt, `${U}/studio/`, ua), false, `${ua} : dossier privé`);
    }
    for (const ua of APERCUS) for (const chemin of ['/', '/media/posts/1.jpg', '/media/tiktok/a.mp4', '/site/img/x.webp', '/apercus/a.png'])
      assert.equal(robotsPermet(txt, `${U}${chemin}`, ua), true, `${ua} doit pouvoir lire ${chemin}`);
    assert.match(txt, /User-agent: facebookexternalhit\nAllow: \/\n/);
    assert.match(txt, /User-agent: meta-externalfetcher\nAllow: \/\n/);
    assert.match(txt, /^User-agent: \*\nContent-Signal: search=yes, ai-input=yes, ai-train=no\n/m);
    assert.match(txt, /User-agent: __usage_ai-training\nDisallow: \/\n/);
    assert.doesNotMatch(txt, /noarchive|nocache|nosnippet|ai-grounding/i);
    assert.match(txt, /Sitemap: https:\/\/teufyparty\.com\/sitemap\.xml/);
    // Aucun groupe de moteur ou d'aperçu ne bloque tout le site.
    for (const ua of [...MOTEURS, ...CITATION, ...APERCUS]) assert.doesNotMatch(txt, new RegExp(`User-agent: ${ua}\\nDisallow: /\\n`));
  });
}

test('balises de chaque page : noai, noimageai et tdm-reservation (sans nosnippet), indexation gardée', () => {
  for (const l of LANGUES) {
    const g = P.gabarit({ lang: l, t: TXT[l], titre: 'T', description: 'D', chemin: 'x/', base: '../', corps: '<p>c</p>', compte: '@teufy_official' });
    assert.match(g, /<meta name="robots" content="max-image-preview:large, noai, noimageai">/, l);
    assert.match(g, /<meta name="tdm-reservation" content="1">/, l);
    assert.doesNotMatch(g, /nosnippet|noindex/, l);
    const pied = g.slice(g.indexOf('<footer>'), g.indexOf('</footer>'));
    assert.match(pied, /© 20\d\d Teufy/, `${l} : © dans le pied de page`);
  }
  assert.equal(piedDroits('fr', 2026), '© 2026 Teufy. Reproduction et scraping interdits.');
});

test('/.well-known/tdmrep.json réservé et réellement publié (dossier caché : .nojekyll et include-hidden-files)', () => {
  for (const json of [tdmrep(`${U}/`), lire('.well-known/tdmrep.json')]) {
    const t = JSON.parse(json);
    assert.ok(t.some((x) => x.location === '/' && x['tdm-reservation'] === 1));
    assert.ok(t.every((x) => x['tdm-reservation'] === 1));
  }
  assert.ok(existsSync(new URL('../.nojekyll', import.meta.url)));
  const pages = lire('.github/workflows/teufy-pages.yml');
  assert.match(pages, /include-hidden-files: true/);
  assert.match(pages, /touch _site\/\.nojekyll/);
  assert.doesNotMatch(pages, /--exclude='\.well-known|--exclude='\.\*'/);
  assert.match(lire('ai.txt'), /User-Agent: \*\nDisallow: \//);
  assert.equal(lire('ai.txt'), AI_TXT);
});

test('plus de llms.txt : ni fichier, ni génération, ni lien', () => {
  assert.equal(existsSync(new URL('../llms.txt', import.meta.url)), false);
  const site = lire('src/site.mjs');
  assert.doesNotMatch(site, /writeFile\([^)]*llms\.txt/);
  for (const w of ['teufy-veille.yml', 'teufy-instagram.yml', 'teufy-paiements.yml']) assert.doesNotMatch(lire(`.github/workflows/${w}`), /llms\.txt/, w);
  const g = P.gabarit({ lang: 'fr', t: TXT.fr, titre: 'T', description: 'D', chemin: '', base: './', corps: '<p>c</p>', compte: '@teufy_official' });
  assert.doesNotMatch(g, /llms/);
});

test('mention juridique : droit d\'auteur, scraping, fouille, IA, CPI L. 122-5-3, directive 2019/790, règlement 2024/1689 art. 53', () => {
  const T = { raison_sociale: 'Teufy', forme: 'société privée monégasque', directeur: 'X' };
  for (const C of [LEGAL(T, '@teufy_official'), CGU(T, '@teufy_official')]) {
    const x = JSON.stringify(C);
    for (const re of [/droit d'auteur/, /scraping/, /fouille de textes et de données/, /entraîner un système d'intelligence artificielle/, /citation des pages avec un lien vers Teufy/,
      /L\. 122-5-3 du Code de la propriété intellectuelle/, /directive \(UE\) 2019\/790/, /article 53 du règlement \(UE\) 2024\/1689/, /autorisation écrite/]) assert.match(x, re);
  }
  assert.equal(RESERVE_DROITS.length, 3);
  assert.doesNotMatch(RESERVE_DROITS.join(' '), /alimenter ou interroger/);
  for (const f of RESERVE_DROITS) for (const l of ['en', 'it', 'es', 'zh', 'ar']) assert.ok(TRAD_FIXES[f]?.[l], `traduction ${l} : ${f.slice(0, 40)}`);
});
