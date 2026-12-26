// Passage des skills du fondateur (26/12/2026) : SEO et visibilité IA, anti « fait par IA », règle absolue « pas de point
// médian » (source de vérité, RESUME.md). Les titres d'onglet séparent la marque par « | » (« … | Teufy ») ; le « · » ne
// doit plus apparaître dans les noms de villes, de styles et de menus, ni dans le texte lu par les IA (llms.txt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pourTests as P, TYPES_LIEU_TRAD } from '../src/site.mjs';
import { LANGUES, TXT } from '../src/site-langues.mjs';
import { STYLES } from '../src/site-contenus.mjs';

test('noms de villes, de sons, de styles et libellé BDE : aucun point médian, dans les 6 langues', () => {
  for (const l of LANGUES) {
    const t = TXT[l];
    for (const [k, v] of Object.entries(t.villes)) assert.doesNotMatch(v, /·/, `${l} villes.${k}`);
    for (const v of t.sons) assert.doesNotMatch(v, /·/, `${l} sons ${v}`);
    if (t.bde) assert.doesNotMatch(t.bde, /·/, `${l} bde`);
  }
  for (const s of STYLES) assert.doesNotMatch(s.nom || '', /·/, `style ${s.cle}`);
  assert.equal(TXT.fr.villes.antibes, 'Antibes et Juan-les-Pins');
  assert.equal(TXT.en.villes.frejus, 'Fréjus and Saint-Raphaël');
  for (const [k, v] of Object.entries(TYPES_LIEU_TRAD)) { assert.doesNotMatch(k, /·/, k); for (const x of Object.values(v)) assert.doesNotMatch(x, /·/, `${k} ${x}`); }
});

test('llms.txt : sans point médian, avec les pages utiles (week-end, gratuites, étudiantes, styles, afters, presse)', () => {
  const l = P.llmsTxt({ soirees: [{ nom: 'Hard Bounce · Hardgroove [live]', debut: '2026-12-27T22:00:00+01:00', lieu: 'Le Lieu', ville: 'Nice', id: 'hard-bounce-2026-12-27' }], jourIso: '2026-12-26' });
  assert.doesNotMatch(l, /·/);
  for (const p of ['ce-week-end/', 'soirees-gratuites/', 'soirees-etudiantes/', 'soirees-techno/', 'soirees-shatta/', 'after/', 'presse/', 'faq/']) assert.match(l, new RegExp(`\\(https?://[^)]*/${p}\\)`), p);
  assert.match(l, /- \[Hard Bounce, Hardgroove live\]\(https?:\/\/[^)]*\/soiree\/hard-bounce-2026-12-27\/\), dim 27 déc, /);
  assert.match(l, /Soirées à Antibes et Juan-les-Pins/);
});

test('horaires traduits : l\'espace après « 1h » est gardé et les mots courants sont traduits (fiche du Petit Chicago)', async () => {
  const { horairesLangue } = await import('../src/site.mjs');
  const src = 'mar–sam dès 16h30, fermeture 1h ou 2h selon le jour';
  assert.equal(horairesLangue(src, 'en'), 'tue–sat from 4:30 pm, closes 1 am or 2 am depending on the day');
  assert.equal(horairesLangue(src, 'it'), 'mar–sab dalle 16:30, chiusura 01:00 o 02:00 a seconda del giorno');
  for (const l of ['en', 'it', 'es', 'zh', 'ar']) { const x = horairesLangue(src, l); assert.doesNotMatch(x, /\d(?:ou|o|or|أو|或)\b|dès|fermeture|selon le jour/, `${l} : ${x}`); }
  assert.equal(horairesLangue(src, 'fr'), src);
  assert.equal(horairesLangue('ven 23h30–5h', 'es'), 'vie 23:30–05:00');
});

test('plein écran en svh : aucune hauteur 100vh sans repli 100svh (barre d\'adresse du téléphone)', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of css.matchAll(/([^{}]+)\{([^}]*100vh[^}]*)\}/g)) assert.match(m[2], /100svh|100dvh/, m[1].trim());
});

test('grande vignette d\'une page de style : premier mot du nom double, dans chaque langue', async () => {
  const { styleAffiche } = await import('../src/site.mjs');
  const s = { nom: 'X', genres: 'Techno', styles: ['techno', 'rap', 'shatta', 'latino'], concert: false };
  const att = { fr: ['Rap', 'Shatta'], en: ['Rap', 'Shatta'], it: ['Rap', 'Shatta'], es: ['Rap', 'Shatta'], zh: ['说唱', 'Shatta'], ar: ['راب', 'شاتا'] };
  for (const l of LANGUES) {
    assert.equal(styleAffiche({ ...s, stylePage: 'rap' }, TXT[l], l), att[l][0], `${l} rap`);
    assert.equal(styleAffiche({ ...s, stylePage: 'shatta' }, TXT[l], l), att[l][1], `${l} shatta`);
  }
});

test('titres d\'onglet et og:title : aucun point médian, marque séparée par « | » (demande du 26/12/2026)', async () => {
  const { titrePage, titreSansPoint } = await import('../src/site.mjs');
  assert.equal(titrePage("Soirées Côte d'Azur ce soir : Nice, Cannes, Monaco · Teufy"), "Soirées Côte d'Azur ce soir : Nice, Cannes, Monaco | Teufy");
  assert.equal(titrePage('Teufy · Mentions légales'), 'Mentions légales | Teufy');
  assert.equal(titrePage('Absinthe Bar · Bar à Antibes · horaires et soirées · Teufy'), 'Absinthe Bar, Bar à Antibes, horaires et soirées | Teufy');
  const long = titrePage(`${'Très long nom de soirée '.repeat(5)}· Teufy`);
  assert.ok(long.length <= 60 && long.endsWith(' | Teufy'), long);
  assert.equal(titreSansPoint('X · Teufy'), 'X | Teufy');
  for (const l of LANGUES) for (const [k, v] of Object.entries(TXT[l])) if (typeof v === 'string' && /Titre$/.test(k)) assert.doesNotMatch(titrePage(v), /·/, `${l}.${k}`);
  const g = P.gabarit({ lang: 'fr', t: TXT.fr, titre: 'Soirées à Nice · Teufy', description: 'D', chemin: '', base: './', corps: '<p>c</p>', compte: '@teufy_official' });
  assert.match(g, /<title>Soirées à Nice \| Teufy<\/title>/);
  assert.match(g, /<meta property="og:title" content="Soirées à Nice \| Teufy">/);
  const { readFileSync } = await import('node:fs');
  for (const f of ['src/site.mjs', 'src/pilotage.mjs', 'src/tiktok.mjs']) for (const m of readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').matchAll(/<title>([^<]*)<\/title>/g)) {
    if (/titrePage\(|titreSansPoint\(/.test(m[1])) continue; assert.doesNotMatch(m[1], /·/, `${f} : ${m[1]}`);
  }
});
