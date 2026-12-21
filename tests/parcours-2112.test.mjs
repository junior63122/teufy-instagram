import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { introCoherente, captionIncontournables, rng } from '../src/captions.mjs';
import { titreApresRetrait } from '../src/titres.mjs';
import { chooser } from '../src/learn.mjs';

// Contrôle du 21/12/2026 (parcours et robots), d'après le comité du 20/12 (equipe/comites/2026-12-20-libre--choix3.json) :
// « 8 soirées à ne pas rater » refusé : le post n'avait que 7 soirées, et l'accroche disait « Une tenue. Trois soirées. Un seul
// samedi. De Nice à Monaco » pour 7 soirées, surtout le jeudi 31, à Beaulieu, Biot, Monaco, Cannes et Nice.
const SOIREES_20_12 = [
  { name: 'Kaaris · Live Showcase', city: 'Beaulieu-sur-Mer', venue: 'Sky Club · Casino De Beaulieu', start: '2026-12-26T23:30:00+01:00' },
  { name: 'Le Réveillon du Bar Éphémère', city: 'Biot', venue: 'Auberge TAO', start: '2026-12-31T19:00:00+01:00' },
  { name: 'Tropicalia Amazónico', city: 'Monaco', venue: 'Amazónico Monte-Carlo', start: '2026-12-31T20:00:00+01:00' },
  { name: "Glass Club / New Year's Eve 2027", city: 'Cannes', venue: 'Glass Club Cannes', start: '2026-12-31T22:00:00+01:00' },
  { name: "Le Jimmy'z Monte-Carlo fête le Nouvel An", city: 'Monaco', venue: 'Jimmy’z', start: '2026-12-31T23:00:00+01:00' },
  { name: 'NEW YEAR FAST PASS HIGH CLUB', city: 'Nice', venue: 'High Club', start: '2026-12-31T23:00:00+01:00' },
  { name: "New Years Eve – Gatsby Edition", city: 'Nice', venue: 'OMA', start: '2026-12-31T23:30:00+01:00' },
];

test('accroche ajoutée : refusée si elle annonce un autre nombre de soirées que le post (cas du 20/12)', () => {
  const accroche = 'Une tenue. Trois soirées. Un seul samedi. De Nice à Monaco, à envoyer au groupe avant le prochain « on verra ».';
  assert.equal(introCoherente(accroche, SOIREES_20_12), false);
  // Même accroche sur trois soirées du samedi à Nice et Monaco : cohérente.
  const trois = [SOIREES_20_12[5], SOIREES_20_12[4], SOIREES_20_12[2]].map((e) => ({ ...e, start: '2026-12-26T23:00:00+01:00' }));
  assert.equal(introCoherente(accroche, trois), true);
});

test('accroche ajoutée : villes, « 1, 2 ou 3 », jour de la semaine et Noël vérifiés contre les soirées', () => {
  const sansMonaco = SOIREES_20_12.filter((e) => e.city !== 'Monaco');
  assert.equal(introCoherente('Les soirées de Cannes à Monaco. Tague celui qui rentre juste pour ça.', sansMonaco), false);
  assert.equal(introCoherente('Les soirées de Cannes à Monaco. Tague celui qui rentre juste pour ça.', SOIREES_20_12), true);
  assert.equal(introCoherente('Le 31 approche. Réponds 1, 2 ou 3 en com.', SOIREES_20_12), false);
  const jeudis = SOIREES_20_12.slice(1);
  assert.equal(introCoherente('Vendredi soir, la Croisette brille.', jeudis), false);
  assert.equal(introCoherente('Dernier week-end avant Noël, tout le monde est rentré.', jeudis), false);
  assert.equal(introCoherente('Noël est passé, le 31 arrive dans quelques jours.', jeudis), true);
  const avant = [{ city: 'Nice', venue: 'High Club', start: '2026-12-19T23:00:00+01:00' }];
  assert.equal(introCoherente('Noël est passé, le 31 arrive dans quelques jours.', avant), false);
  // Un début entre minuit et 6 h compte pour la nuit de la veille (samedi 26 à 1 h = nuit du vendredi 25).
  assert.equal(introCoherente('Vendredi soir, ça sort.', [{ city: 'Nice', start: '2026-12-26T01:00:00+01:00' }]), true);
  // Accroche neutre : toujours gardée.
  assert.equal(introCoherente('Certaines soirées se racontent pendant des semaines.', SOIREES_20_12), true);
});

test('la légende des incontournables ne reprend jamais une accroche ajoutée incohérente', () => {
  const tendances = JSON.parse(readFileSync(new URL('../contenus/tendances.json', import.meta.url), 'utf8'));
  const ajoutees = tendances.intros_ajoutees?.commercial || [];
  const fausses = ajoutees.filter((t) => !introCoherente(t, SOIREES_20_12));
  assert.ok(fausses.some((t) => /Trois soirées\. Un seul samedi/.test(t)), 'le cas du 20/12 doit être reconnu');
  const periode = { cle: 'autre', label: 'du 26 au 31 décembre' };
  for (let k = 0; k < 40; k++) {
    const base = chooser({ arms: {}, feats: {} }, rng(`c${k}`));
    const ch = { ...base, pick: (_cle, arr, ...rest) => (Array.isArray(arr) && typeof arr[0] === 'string' ? arr[k % arr.length] : base.pick(_cle, arr, ...rest)) };
    const l = captionIncontournables({ variante: 'commercial', events: SOIREES_20_12, from: new Date('2026-12-20'), to: new Date('2026-12-31'), ch, r: rng(`t${k}`), periode });
    for (const f of fausses) assert.ok(!l.includes(f.split('\n')[0]), `accroche incohérente reprise : ${f}`);
  }
});

test('titre du carrousel recompté quand le studio écarte une diapo', () => {
  assert.equal(titreApresRetrait('8 soirées à ne pas [rater]', 8, 7), '7 soirées à ne pas [rater]');
  assert.equal(titreApresRetrait('8 dates techno à ne pas [rater]', 8, 6), '6 dates techno à ne pas [rater]');
  assert.equal(titreApresRetrait("8 sorties qu'on [valide]", 8, 7), "7 sorties qu'on [valide]");
  // Rien d'autre ne bouge : prix, date, nombre qui ne compte pas les soirées, nombre inchangé.
  assert.equal(titreApresRetrait('10 € max', 10, 7), '10 € max');
  assert.equal(titreApresRetrait('Ton [31 décembre] sur la Côte', 31, 7), 'Ton [31 décembre] sur la Côte');
  assert.equal(titreApresRetrait('18 soirées', 8, 7), '18 soirées');
  assert.equal(titreApresRetrait('8 soirées', 8, 8), '8 soirées');
  assert.equal(titreApresRetrait(undefined, 8, 7), undefined);
  const src = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  const i = src.indexOf('gardees = entree.soirees.filter'); assert.ok(i > 0);
  const bloc = src.slice(i, i + 2600);
  assert.match(bloc, /titreApresRetrait\(entree\.titreFlash, avant, gardees\.length\)/);
  assert.match(bloc, /r = await lancer\(\)/, 'la couverture est refaite avec le bon titre');
  assert.match(bloc, /throw new Error/, 'jamais publié avec un titre faux');
});

test('comité : une source illisible n’est pas un motif de refus (Platurne, 20/12)', async () => {
  const { deliberer } = await import('../src/equipe.mjs');
  const effectif = JSON.parse(readFileSync(new URL('../equipe/effectif.json', import.meta.url), 'utf8'));
  const prompts = [];
  const ia = async (id, { prompt, schema }) => {
    prompts.push(prompt);
    if (schema.required.includes('faits_ok')) return { faits_ok: true, erreurs: [] };
    if (schema.required.includes('repliques')) return { repliques: [] };
    if (schema.required.includes('decision')) return { decision: 'valide', motif: 'ok', corrections: [] };
    return { note: 7, verdict: 'publier', arguments: ['a'], risque: 'r', amelioration: 'aucune' };
  };
  const d = await deliberer({ id: 't', type: 'incontournables', titre: 'T', legende: 'L', soirees: [] }, { effectif, ia, relecture: {} });
  assert.equal(d.decision, 'valide');
  const faits = prompts.find((p) => p.startsWith('Vérifie le post'));
  assert.match(faits, /« source_illisible »[^.]*ne confirme ni ne contredit/);
  assert.ok(prompts.some((p) => /source illisible \(ni confirmée ni contredite\)/.test(p)), 'la rédaction en chef a la même règle');
});

// Contrôle du 21/12/2026 : sous TEUFY_IA_MANUEL=1 (lancement à la main), tests/groq.test.mjs échouait : Tavily, gratuit, était
// refusé comme une IA payante et la recherche web Groq + Tavily rendait « ». Gemini et Claude restent refusés.
test('lancement manuel : Groq et Tavily (gratuits) permis, Gemini et Claude refusés', async () => {
  const os = await import('node:os'); const path = await import('node:path');
  const avant = { m: process.env.TEUFY_IA_MANUEL, b: process.env.TEUFY_BUDGET_FICHIER };
  process.env.TEUFY_IA_MANUEL = '1';
  process.env.TEUFY_BUDGET_FICHIER = path.join(os.tmpdir(), `teufy-budget-manuel-${process.pid}.json`);
  try {
    const { budgetOk } = await import('../src/llm.mjs?manuel-2112');
    assert.equal(budgetOk('tavily', {}), true);
    assert.equal(budgetOk('groq', {}), true);
    assert.equal(budgetOk('gemini', {}), false);
    assert.equal(budgetOk('anthropic', {}), false);
  } finally {
    if (avant.m === undefined) delete process.env.TEUFY_IA_MANUEL; else process.env.TEUFY_IA_MANUEL = avant.m;
    if (avant.b === undefined) delete process.env.TEUFY_BUDGET_FICHIER; else process.env.TEUFY_BUDGET_FICHIER = avant.b;
  }
});
