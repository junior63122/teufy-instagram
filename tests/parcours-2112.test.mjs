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

// Comité du 21/12/2026 10:47 (equipe/comites/2026-12-21-bonplan-petits-prix.json), secours « incontournables » de 8 soirées :
// « Soirées à Beaulieu-sur-Mer, Mandelieu-la-Napoule, Cannes et Monaco » sans Nice (4 soirées sur 8), et #dancehall sans aucune
// soirée dancehall. Le 20/12 : « Moins de 10 € l'entrée » avec MANSORY MUZIK à 10 €.
const SOIREES_21_12 = [
  { name: 'Kaaris · Live Showcase', city: 'Beaulieu-sur-Mer', venue: 'Sky Club', start: '2026-12-26T23:30:00+01:00', tags: ['rap'], price: 26 },
  { name: "New Year's Eve : Le Grand Réveillon", city: 'Mandelieu-la-Napoule', venue: "O'Sullivans Mandelieu", start: '2026-12-31T17:00:00+01:00', tags: [], price: 0 },
  { name: "Glass Club / New Year's Eve 2027", city: 'Cannes', venue: 'Glass Club Cannes', start: '2026-12-31T22:00:00+01:00', tags: ['commercial'], price: 49.99 },
  { name: "Le Jimmy'z Monte-Carlo fête le Nouvel An", city: 'Monaco', venue: 'Jimmy’z', start: '2026-12-31T23:00:00+01:00', tags: [], price: 55 },
  { name: 'NEW YEAR FAST PASS HIGH CLUB', city: 'Nice', venue: 'High Club', start: '2026-12-31T23:00:00+01:00', tags: ['latino', 'hip-hop'], price: 40 },
  { name: 'New Years Eve – Gatsby Edition', city: 'Nice', venue: 'OMA', start: '2026-12-31T23:30:00+01:00', tags: [], price: 14.3 },
  { name: 'DJ Lucky (Cactus Jack DJ)', city: 'Nice', venue: 'OMA', start: '2027-01-08T23:55:00+01:00', tags: ['rap'], price: 14.3 },
  { name: 'Crossover Club - Fakear', city: 'Nice', venue: 'Frigo 16', start: '2027-01-29T20:00:00+01:00', tags: [], price: 19.49 },
];

test('villes de la légende : rangées par nombre de soirées, aucune tue sans le dire (cas du 21/12, Nice oubliée)', async () => {
  const { villesParNombre, listeVilles } = await import('../src/captions.mjs');
  const v = villesParNombre(SOIREES_21_12);
  assert.equal(v[0], 'Nice');
  assert.equal(listeVilles(v), 'Nice, Beaulieu-sur-Mer, Mandelieu-la-Napoule, Cannes et ailleurs sur la Côte');
  assert.equal(listeVilles(['Nice', 'Cannes', 'Monaco']), 'Nice, Cannes et Monaco');
  assert.equal(listeVilles(['Nice']), 'Nice');
  const periode = { cle: 'autre', label: 'du 26 décembre au 29 janvier' };
  for (let k = 0; k < 20; k++) {
    const base = chooser({ arms: {}, feats: {} }, rng(`v${k}`));
    const l = captionIncontournables({ variante: 'techno', events: SOIREES_21_12, from: new Date('2026-12-21'), to: new Date('2027-01-29'), ch: base, r: rng(`w${k}`), periode });
    const ligne = l.split('\n').find((x) => /Soirées (?:techno )?à /.test(x)) || '';
    assert.match(ligne, /Nice/, `Nice absente : ${ligne}`);
  }
});

test('hashtags : jamais un style absent des soirées, même quand le filtre en laisse trop peu (#dancehall du 21/12)', async () => {
  const { hashtags } = await import('../src/captions.mjs');
  const STYLE = /afro|shatta|amapiano|dancehall|afrobeat|house|techno|rave/;
  for (let k = 0; k < 60; k++) {
    const ch = chooser({ arms: {}, feats: {} }, rng(`h${k}`));
    for (const genre of ['techno', 'commercial', 'general']) {
      const h = hashtags(ch, genre, { events: SOIREES_21_12 }).split(' ');
      const faux = h.filter((t) => STYLE.test(t.toLowerCase()));
      assert.deepEqual(faux, [], `style absent des soirées (${genre}) : ${faux.join(' ')}`);
      assert.ok(h.length >= 3, `trop peu de hashtags : ${h.join(' ')}`);
    }
  }
});

test('prix promis par le titre : « moins de 10 € » refuse 10 €, « 10 € max » l\'accepte, prix inconnu refusé', async () => {
  const { controlePost, promessePrixTitre } = await import('../src/coherence.mjs');
  assert.deepEqual(promessePrixTitre("Moins de 10 € l'entrée"), { max: 10, strict: true });
  assert.deepEqual(promessePrixTitre("[10 € max] l'entrée"), { max: 10, strict: false });
  assert.equal(promessePrixTitre('8 soirées à ne pas rater'), null);
  assert.equal(promessePrixTitre('Ton [31 décembre] sur la Côte'), null);
  const futur = (j) => new Date(Date.now() + j * 864e5).toISOString();
  const mansory = { name: 'MANSORY MUZIK', city: 'Nice', venue: "L'Antre", start: futur(5), price: 10 };
  const trafalbar = { name: 'Trafalbar Techno Session', city: 'Nice', venue: 'Trafalbar', start: futur(4), price: 0 };
  const pb = controlePost({ soirees: [trafalbar, mansory], titre: "Moins de 10 € l'entrée" });
  assert.equal(pb.length, 1); assert.match(pb[0], /MANSORY MUZIK : prix 10 € contraire au titre/);
  assert.deepEqual(controlePost({ soirees: [trafalbar, mansory], titre: "[10 € max] l'entrée" }), []);
  assert.match(controlePost({ soirees: [{ ...mansory, price: null }], titre: '10 € max' })[0], /prix inconnu/);
  // Le titre est bien transmis à la dernière vérification avant publication.
  const src = readFileSync(new URL('../src/run.mjs', import.meta.url), 'utf8');
  assert.match(src, /controlePost\(\{ soirees: pub\.soirees, titre: pub\.titre \|\| '', \.\.\.pub\.coherence \}\)/);
});

test('nouvelles sources : une pièce, un stand-up ou un spectacle de danse au genre écrit n\'est pas une soirée (21/12)', async () => {
  const { GENRE_PAS_SOIREE } = await import('../src/nouvelles-sources.mjs');
  // Textes relevés sur le-mensuel.com le 21/12 (contenus/sources-auto-releve.json).
  for (const d of ['Genre : ComédieSalle : 1 Av. Ambroise Thomas, 83400 HyèresPrix : 28.00€', 'Genre : Stand-upSalle : 1 Av. Ambroise Thomas',
    'Genre : DanseSalle : Bd du Mercantour, 06200 Nice', 'Genre : Théâtre', 'Genre : Jeune public']) assert.ok(GENRE_PAS_SOIREE.test(d), d);
  // Concerts et soirées gardés ; « comédie musicale » relève déjà de HORS_SOURCE_AUTO ; sans genre écrit, rien n'est deviné.
  for (const d of ['Genre : RapSalle : Bd du Mercantour', 'Genre : Variété française / Pop', 'Genre : Tribute', 'Genre : Comédie musicale',
    'Soirée au Théâtre de Verdure avec DJ', '']) assert.ok(!GENRE_PAS_SOIREE.test(d), d);
  const src = readFileSync(new URL('../src/nouvelles-sources.mjs', import.meta.url), 'utf8');
  assert.match(src, /GENRE_PAS_SOIREE\.test\(e\.description \|\| ''\) \|\|/);
});
