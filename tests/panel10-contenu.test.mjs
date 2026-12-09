// 09/12/2026 : panel critique simulé, tour 10 (lot « contenu ») : FAQ de /ce-soir/ sans français dans les 5 autres langues,
// arabe standard sur /ar/partenaires/ et l'a-propos, bandeau de langue pour les navigateurs non pris en charge, mosaïque de
// l'a-propos par langue, nuit en cours comptée comme « ce soir ». Aucun appel réseau, aucune IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pourTests as P, FAQ_SOIR, RE_DIALECTE_AR, SCRIPT_LANGUE, traductionValable } from '../src/site.mjs';
import { TXT, LANGUES } from '../src/site-langues.mjs';

const TR = JSON.parse(readFileSync(new URL('../contenus/traductions.json', import.meta.url), 'utf8'));
const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
const tete = app.slice(app.indexOf('// --- Décor de saison (08/12/2026)'), app.indexOf('(() => {\n  const T = JSON.parse'));
const F = new Function(`${tete}; return { langueProposee, titreSuite };`)();

// Mots et tournures qui trahissent une phrase française restée telle quelle.
const RE_FR = /D'après|Ouverts après|ce soir|horaires publiés|Vérifie|boîte|soirée|On mange|On fait quoi|recense|billetteries|Manger tard/i;
const lieu = (nom, ville, type = 'club', horaires = 'Lun–Dim 23h–5h') => ({ nom, ville, type, slug: nom.toLowerCase().replace(/[^a-z0-9]+/g, '-'), details: horaires ? { horaires, le: '2026-12-01T00:00:00Z', sources: ['https://exemple.fr/'] } : null });

test('panel10 : FAQ de /ce-soir/ (page et JSON-LD) sans phrase française dans les 5 autres langues, même sans traduction en cache', () => {
  const lieux = [lieu('Le Six', 'Nice'), lieu('Opera', 'Nice'), lieu('Club Sans Horaires', 'Monaco', 'club', ''), lieu('Club Cannes', 'Cannes')];
  const soirees = [{ id: 's-2026-12-09', nom: 'Soirée Test', jour: '2026-12-09', debut: '2026-12-09T22:00:00.000Z', ville: 'Nice', lieu: 'Le Six', styles: ['techno'], offres: [], tags: [] }];
  for (const lang of LANGUES) {
    // tr = identité : simule une traduction absente du cache (cas constaté en ligne).
    const h = P.pageCeSoir({ lang, t: TXT[lang], tr: (x) => x, base: '../', compte: '@teufy_official', T: { directeur: 'X' }, chemin: 'ce-soir/', maj: '', soirees, lieux, now: new Date('2026-12-09T21:00:00+01:00') });
    const faq = h.slice(h.indexOf('<section class="qui faq'), h.indexOf('</section>', h.indexOf('<section class="qui faq')));
    const qr = [...faq.matchAll(/<summary>([^<]*)<\/summary><p>([^<]*)<\/p>/g)].flatMap((m) => [m[1], m[2]]).map((x) => x.replace(/[\u00a0\u202f]/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    assert.ok(qr.length >= 6, lang);
    const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('');
    assert.match(ld, /FAQPage/, lang);
    if (lang === 'fr') { assert.ok(qr.some((x) => x.includes('horaires publiés, ouvertes ce soir à Nice : Le Six, Opera.')), qr.join(' | ')); continue; }
    for (const x of qr) assert.doesNotMatch(x.replace(/Soirée Test|Club Sans Horaires/g, ''), RE_FR, `${lang} : ${x}`);
    assert.doesNotMatch(ld.replace(/Soirée Test|Club Sans Horaires/g, '').match(/"FAQPage"[\s\S]*/)[0], RE_FR, lang);
  }
});

test('panel10 : modèles de phrase de la FAQ /ce-soir/ complets et sans français dans chaque langue', () => {
  for (const lang of LANGUES) {
    const F = FAQ_SOIR[lang];
    assert.ok(F, lang);
    const phrases = [F.q1('Nice'), F.a1('Nice', 1, 'A'), F.a1('Nice', 7, 'A, B'), F.a1v('Nice'), F.q2('Nice'), F.a2('Nice', 'A'), F.a2v('Nice', 'A'), F.q3('Nice'), F.a3('Nice', 'A')];
    for (const p of phrases) { assert.ok(p.includes('Nice'), `${lang} : ${p}`); if (lang !== 'fr') assert.doesNotMatch(p, RE_FR, `${lang} : ${p}`); }
    if (lang === 'ar') for (const p of phrases) assert.doesNotMatch(p, RE_DIALECTE_AR, p);
    if (lang === 'zh' || lang === 'ar') for (const p of phrases) assert.doesNotMatch(p.replace(/Teufy|Instagram|Nice/g, ''), /[a-z]{4,}/i, p);
  }
  assert.match(FAQ_SOIR.en.a1('Nice', 7, 'A'), /7 parties: A…/);
  assert.match(FAQ_SOIR.en.a1('Nice', 1, 'A'), /1 party: A\./);
});

test('panel10 : arabe standard sur /ar/partenaires/ et l\'a-propos ; tournures dialectales connues reconnues et refusées', () => {
  for (const x of ['هل الموضوع بفلوس؟', 'سهرتي موجودة على DICE، هل في فايدة؟', 'في معلومة غلط أو البوستر اتغيّر', 'تقدر توقف أي باقة شهرية وقت ما تحب', 'شركاء: كلوبات، بارات', 'خلّينا نحكي بالموضوع', 'مواعيدك الجاية', 'انضم للتيم', 'عم يفتح تطبيق الإيميل تبعك']) assert.ok(RE_DIALECTE_AR.test(x), x);
  for (const x of ['هل الخدمة مدفوعة؟', 'كيف نختار سهراتك', 'نوادٍ وحانات ومنظّمون وفنانون', 'يمكنك إيقاف أي باقة شهرية متى شئت']) assert.ok(!RE_DIALECTE_AR.test(x), x);
  assert.equal(traductionValable('ar', "Est-ce que c'est payant ?", 'هل الموضوع بفلوس؟'), false);
  assert.equal(TR['ar|c5852b09ecf3'], 'هل الخدمة مدفوعة؟'); // Est-ce que c'est payant ?
  assert.match(TR['ar|196a9e2a2cf6'], /فائدة/); // … est-ce utile ?
  assert.match(TR['ar|15e2f194dd67'], /متى شئت/); // Sans engagement : chaque formule mensuelle s'arrête quand tu veux…
  assert.equal(TR['ar|bcbb9734b3b6'], 'شريك: نوادٍ وحانات ومنظّمون وفنانون'); // a-propos : « partenaires : clubs, bars, organisateurs, artistes »
  const dialecte = Object.entries(TR).filter(([k, v]) => k.startsWith('ar|') && RE_DIALECTE_AR.test(v)).map(([k]) => k);
  assert.deepEqual(dialecte, []);
});

test('panel10 : descriptions importées vues en français sur /en/ /it/ /es/ /zh/ /ar/ le 09/12 : traduites dans les 5 langues', () => {
  const h = (x) => createHash('sha1').update(x).digest('hex').slice(0, 12);
  for (const fr of ['Une semaine à la Gare Maritime: afterwork, karaoké, drag‑DJ set et festival créateurs, tout gratuit à Cannes.', "Nuit alternative darkwave et post-punk jusqu'à 3h du matin au Studio 13 à Cannes.", 'La soirée de Noël house et tech house sur le Rocher, avec Diego (CO), Arkitek et Nico Farow.', 'Passe le réveillon du Nouvel An sur la plage de Cannes avec un show de drones géant.']) {
    for (const l of ['en', 'it', 'es', 'zh', 'ar']) { const v = TR[`${l}|${h(fr)}`]; assert.ok(v && traductionValable(l, fr, v), `${l} : ${fr}`); }
  }
});

test('panel10 : bandeau de langue : navigateur en allemand, néerlandais, russe ou portugais : on propose l\'anglais', () => {
  for (const n of [['de-DE', 'de'], ['nl-NL'], ['ru-RU', 'ru'], ['pt-BR', 'pt']]) assert.equal(F.langueProposee('fr', n), 'en', n.join());
  assert.equal(F.langueProposee('fr', ['de-DE', 'it']), 'it'); // une langue du site plus bas dans la liste passe avant l'anglais
  assert.equal(F.langueProposee('fr', ['de-DE', 'fr']), null); // il lit aussi le français
  assert.equal(F.langueProposee('fr', ['fr-FR']), null);
  assert.equal(F.langueProposee('fr', []), null);
  assert.equal(F.langueProposee('en', ['de-DE']), null);
  // Script de l'en-tête (place réservée avant l'affichage) : même règle.
  const essai = (langues, refus = null) => {
    const classes = new Set();
    const document = { documentElement: { lang: 'fr', classList: { add: (c) => classes.add(c) } }, querySelector: (q) => (/hreflang=(en|it|es|zh|ar)\]/.test(q) ? {} : null) };
    new Function('document', 'navigator', 'localStorage', SCRIPT_LANGUE)(document, { languages: langues, language: langues[0] }, { getItem: () => refus });
    return classes.has('pl');
  };
  assert.equal(essai(['de-DE']), true); assert.equal(essai(['pt-BR', 'pt']), true); assert.equal(essai(['en-GB']), true);
  assert.equal(essai(['fr-FR', 'de']), false); assert.equal(essai(['de-DE'], 'en'), false);
});

test('panel10 : /ce-soir/ entre minuit et 6 h : la soirée du jour même est « plus tard aujourd\'hui », pas « la prochaine »', () => {
  const t = Date.parse('2026-12-09T02:19:00+01:00'); // mercredi 2 h 19 à Paris
  assert.equal(F.titreSuite('en', t, '2026-12-09'), 'Later today: the next parties');
  assert.equal(F.titreSuite('fr', t, '2026-12-09'), "Plus tard aujourd'hui : les prochaines soirées");
  assert.equal(F.titreSuite('en', t, '2026-12-10'), 'No party tonight: the next ones');
  assert.equal(F.titreSuite('en', Date.parse('2026-12-09T21:00:00+01:00'), '2026-12-10'), 'No party tonight: the next ones');
  for (const l of LANGUES) assert.ok(F.titreSuite(l, t, '2026-12-09'), l);
  assert.match(app, /textContent: titreSuite\(langueCourte\(\), maintenant, suite\[0\]\.dataset\.jour\)/);
});

test('panel10 : a-propos : mosaïque de vignettes Instagram (texte français incrusté) seulement en français', () => {
  const posts = Array.from({ length: 6 }, () => ({ image: 'site/affiches/007ebb1d908c.jpg' }));
  for (const lang of LANGUES) {
    const h = P.aPropos({ lang, t: TXT[lang], tr: (x) => x, base: '../', compte: '@teufy_official', T: { directeur: 'Xavier Test' }, chemin: 'a-propos/', nb: 80, maj: '', partenaires: [], posts });
    if (lang === 'fr') assert.match(h, /class="ap-mosaique"/); else assert.doesNotMatch(h, /class="ap-mosaique"/, lang);
  }
});
