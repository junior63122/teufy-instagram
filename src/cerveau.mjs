// Le « cerveau » hebdomadaire du bot (IA gratuite : Gemini ou GitHub Models, voir llm.mjs) :
//  1. Veille : cherche sur le web les nouveautés Instagram / Meta des 14 derniers jours
//     (sources officielles en priorité) et leur impact pour un compte de soirées.
//  2. Analyse : lit les notes /100 de tous les posts (bot et équipe), les traits qui font
//     monter ou baisser la note et les tendances des autres comptes, explique pourquoi.
//  3. Décide : propose de nouvelles accroches, intros et débats à tester, ajuste les règles
//     (hashtags max, durée des reels…) si une source officielle le confirme, fixe l'objectif.
// Tout passe par des garde-fous dans le code avant d'être appliqué, et est journalisé
// dans ANALYSE.md (repris dans RAPPORT.md) et veille/AAAA-MM-JJ.md.
import * as LLM from './llm.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData, scorePosts, note, effets, objectif, buildModel, hash } from './learn.mjs';
import { tendancesAuto } from './tendances.mjs';
import { texteCible } from './cible.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TENDANCES_FILE = path.join(ROOT, 'contenus', 'tendances.json');
const DEBATS_FILE = path.join(ROOT, 'contenus', 'debats.json');
const ANALYSE_FILE = path.join(ROOT, 'ANALYSE.md');
const CONFIG_FILE = path.join(ROOT, 'config.json');
const CONCEPTS_FILE = path.join(ROOT, 'contenus', 'concepts-reels.json');

// Sans recherche web (pas de clé Gemini) : veille par les flux RSS officiels de Meta.
const FLUX = ['https://about.fb.com/news/feed/', 'https://about.instagram.com/blog/rss'];
export const HEURE_MAX_UTC = 18;
export async function veilleRss(now = new Date(), get = fetch) {
  const lignes = [];
  for (const url of FLUX) {
    try {
      const res = await get(url, { headers: { 'user-agent': 'TeufyBot/1.0 (+veille RSS)' }, signal: AbortSignal.timeout(20000) });
      if (!res.ok) continue;
      const xml = await res.text();
      for (const it of xml.split(/<item[\s>]/).slice(1)) {
        const champ = (n) => (it.match(new RegExp(`<${n}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${n}>`)) || [])[1]?.trim() || '';
        const date = new Date(champ('pubDate'));
        const titre = champ('title');
        if (!titre || isNaN(date) || now - date > 14 * 86400e3) continue;
        if (!/instagram|reels?|threads|creator|algorithm|meta ai/i.test(titre + champ('description'))) continue;
        lignes.push(`- ${date.toISOString().slice(0, 10)} · ${titre} (${champ('link')}) [officiel]`);
      }
    } catch { /* flux indisponible */ }
  }
  return lignes.length ? `Annonces officielles Meta des 14 derniers jours :\n${lignes.slice(0, 20).join('\n')}` : 'Aucune annonce officielle Instagram repérée dans les flux RSS de Meta ces 14 derniers jours.';
}

const STYLE = `Ton de @teufy_official : français, phrases courtes et sensorielles, proche du public des soirées de la Côte d'Azur.
Exemples réels du compte : « Cette semaine, la Côte d'Azur ne dort pas. Nice, Cannes, Monaco… des ambiances, des styles, des vibes pour tous. »,
« Les soirées du Nouvel An arrivent. Pas juste une soirée. Des ambiances complètement différentes… », « Vous organisez une soirée pour le Nouvel An ? Postez-la ici 👇 ».
Interdits : tiret cadratin (—), « lien en bio », toute invitation à télécharger l'app Teufy (pas encore sortie), promesses que le compte ne peut pas tenir, ton publicitaire ou « IA ».`;

// --- Garde-fous ---------------------------------------------------------------

const texteOk = (s, max) => typeof s === 'string' && s.trim().length > 2 && s.length <= max && !/—|lien en bio|t[ée]l[ée]charg/i.test(s);
const hashtagOk = (h) => /^#[\p{L}\p{N}_]{2,40}$/u.test(h);

export async function analyserSemaine({ now = new Date(), dryRun = false, log = console.log, ia = LLM, config } = {}) {
  config ||= existsSync(CONFIG_FILE) ? JSON.parse(readFileSync(CONFIG_FILE, 'utf8')) : {};
  if (ia === LLM && !LLM.fournisseurs(config).length) {
    log('Aucune IA configurée (secret gratuit GEMINI_API_KEY) : pas d\'analyse hebdomadaire.');
    return null;
  }
  const today = now.toISOString().slice(0, 10);
  const tendances = JSON.parse(readFileSync(TENDANCES_FILE, 'utf8'));
  const data = loadData();
  const posts = scorePosts(data).sort((a, b) => String(b.publie_le).localeCompare(String(a.publie_le)));
  const model = buildModel(data);

  // 1. Veille web ---------------------------------------------------------------
  let veille = await ia.rechercher({
    config,
    system: 'Tu fais la veille Instagram d\'un compte de soirées (Côte d\'Azur, France). Tu ne rapportes que des faits vérifiables, avec source et date.',
    prompt: `Nous sommes le ${today}. Cherche les nouveautés Instagram et Meta des 14 derniers jours qui peuvent changer ce qu'un compte de soirées doit publier : algorithme, règles (hashtags, formats, durée des reels, originalité), nouvelles fonctions (carrousels, reels, trial reels, musique), API de publication (Graph API, changelog développeurs), tendances de formats et de sons. Priorité aux sources officielles (about.instagram.com, creators.instagram.com, about.fb.com, developers.facebook.com, déclarations d'Adam Mosseri), puis médias spécialisés. Pour chaque point : date, source (URL), si c'est officiel ou non, et l'impact concret pour nous. Ajoute aussi ce qui fonctionne le mieux EN CE MOMENT (sur les 30 derniers jours) pour les comptes de sorties, nightlife et événementiel 17-30 ans : formats les plus viraux (types de reels, carrousels, photo dumps, posts collab, trial reels, stories, canaux), signaux que l'algorithme récompense (partages en message privé, temps de visionnage, enregistrements, originalité), sons et tendances d'écriture qui montent, sujets qui font réagir, et meilleures heures de publication pour un public français (jours et heures, heure de Paris). ENFIN, le plus important (directeur, 12/11/2026 : « mets-toi à la place des fêtards de la Côte ») : ce qui buzze CETTE SEMAINE chez les fêtards de 17-30 ans, en France et dans le monde, sur TikTok et Instagram : formats de reels de soirée qui se partagent en message privé (POV, « les types de… », avant/après, défis, memes), sons et musiques qui montent dans les soirées, tendances de mode de soirée, sujets qui font débattre les jeunes qui sortent, comptes de soirée ou d'humour fêtard qui explosent et pourquoi. Pour chaque tendance : où elle est vue (URL), depuis quand, et comment Teufy peut l'adapter aux soirées de Nice, Cannes, Monaco et du Var. Cite tes sources. Dis clairement s'il n'y a rien de nouveau.`,
  });
  if (!veille) veille = await veilleRss(now);
  log('Veille faite.');

  // 2 et 3. Analyse et décisions (sortie JSON contrôlée par un schéma) -----------
  const resumePosts = posts.slice(0, 40).map((p) => ({
    date: p.date, par: p.source === 'manuel' ? 'équipe' : 'bot', type: [p.type, p.variante].filter(Boolean).join('-'),
    titre: p.titre || null, accroche: (p.legende || p.caption || '').split('\n')[0].slice(0, 120), note: note(p),
    portee: p.metrics.reach, likes: p.metrics.likes, commentaires: p.metrics.comments, enregistrements: p.metrics.saved,
    partages: p.metrics.shares, abonnes_gagnes: p.metrics.follows ?? null, choix: p.choix || null,
  }));
  const armsTestes = Object.entries(model.arms).filter(([, s]) => s.n >= 2).map(([k, s]) => ({ option: k, posts: s.n, note_moy: Math.round(50 * s.sum / s.n) }));
  const t = tendancesAuto();
  const contexte = {
    date: today,
    objectif_actuel: objectif(data),
    posts_notes: resumePosts,
    traits_effet_sur_note: effets(data).slice(0, 25).concat(effets(data).slice(-15)),
    options_deja_testees: armsTestes.slice(0, 60),
    accroches_reels_actuelles: tendances.accroches_reels,
    intros_ajoutees: tendances.intros_ajoutees || {},
    regles_actuelles: tendances.regles_instagram,
    tendances_autres_comptes: { formats: t.formats, heures: t.heures, hashtags: Object.keys(t.hashtags || {}).slice(0, 20), accroches: (t.accroches || []).slice(0, 10) },
    // Ce qui marche chez les concurrents (Le Bonbon…) et aux États-Unis (applis de sortie, marques au marketing viral).
    inspirations: (() => { const us = new Set(tendances.inspirations_internationales?.liste || []), fr = new Set(tendances.concurrents?.liste || []); return { etats_unis: (t.accroches || []).filter((a) => us.has(a.compte)).slice(0, 12), concurrents: (t.accroches || []).filter((a) => fr.has(a.compte)).slice(0, 12) }; })(),
    concepts_deja_proposes: (existsSync(CONCEPTS_FILE) ? JSON.parse(readFileSync(CONCEPTS_FILE, 'utf8')) : []).slice(-30).map((c) => ({ titre: c.titre, format: c.format, statut: c.statut, note: c.note ?? null })),
  };
  const schema = {
    type: 'object', additionalProperties: false,
    required: ['concepts_reels', 'resume', 'nouveautes', 'analyse', 'regles', 'nouvelles_accroches', 'nouvelles_intros', 'nouveaux_debats', 'nouveaux_sujets_reels', 'hashtags_a_tester', 'objectif_prochaine_semaine', 'formats_a_tester', 'creneaux_utc'],
    properties: {
      resume: { type: 'string', description: 'Résumé de la semaine en 3 à 6 phrases, en français, pour le fondateur.' },
      nouveautes: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['titre', 'date', 'source', 'officiel', 'impact'], properties: { titre: { type: 'string' }, date: { type: 'string' }, source: { type: 'string' }, officiel: { type: 'boolean' }, impact: { type: 'string' } } } },
      analyse: { type: 'array', description: 'Pourquoi certains posts marchent mieux : constat, preuve chiffrée, action.', items: { type: 'object', additionalProperties: false, required: ['constat', 'preuve', 'action'], properties: { constat: { type: 'string' }, preuve: { type: 'string' }, action: { type: 'string' } } } },
      regles: { type: 'object', additionalProperties: false, required: ['hashtags_max', 'reel_duree_min_s', 'reel_duree_max_s', 'accroche_max_s', 'source_officielle'], description: 'Valeurs à appliquer. Ne change une valeur que si une source officielle récente le justifie, sinon recopie la valeur actuelle.', properties: { hashtags_max: { type: 'integer' }, reel_duree_min_s: { type: 'integer' }, reel_duree_max_s: { type: 'integer' }, accroche_max_s: { type: 'number' }, source_officielle: { type: 'string', description: 'URL officielle justifiant un changement, ou chaîne vide.' } } },
      nouvelles_accroches: { type: 'array', description: 'Au plus 4 accroches de reels à tester (texte court, lisible sans le son).', items: { type: 'object', additionalProperties: false, required: ['variante', 'titre', 'sous'], properties: { variante: { type: 'string', enum: ['weekend', 'techno', 'petits-prix'] }, titre: { type: 'string' }, sous: { type: 'string' } } } },
      nouvelles_intros: { type: 'array', description: 'Au plus 4 débuts de légende à tester pour les incontournables.', items: { type: 'object', additionalProperties: false, required: ['variante', 'texte'], properties: { variante: { type: 'string', enum: ['commercial', 'techno'] }, texte: { type: 'string' } } } },
      nouveaux_debats: { type: 'array', description: 'Au plus 2 sujets de débat (A ou B) qui font commenter, sans polémique blessante.', items: { type: 'object', additionalProperties: false, required: ['q', 'a', 'b', 'legende'], properties: { q: { type: 'string' }, a: { type: 'string' }, b: { type: 'string' }, legende: { type: 'string' } } } },
      nouveaux_sujets_reels: { type: 'array', description: 'Au plus 2 sujets de reels explicatifs utiles ou drôles pour les 17-30 ans qui sortent (astuces, sujets du moment dans l\'événementiel ou la nuit, nouveautés locales), uniquement à partir de faits vérifiés dans la veille.', items: { type: 'object', additionalProperties: false, required: ['titre', 'sous', 'points', 'legende'], properties: { titre: { type: 'string' }, sous: { type: 'string' }, points: { type: 'array', items: { type: 'string' } }, legende: { type: 'string' } } } },
      hashtags_a_tester: { type: 'array', description: 'Au plus 5 hashtags pertinents (Côte d\'Azur, nightlife, styles) à tester.', items: { type: 'string' } },
      objectif_prochaine_semaine: { type: 'integer', description: 'Note /100 visée pour les posts de la semaine prochaine.' },
      formats_a_tester: { type: 'array', description: 'Au plus 5 formats viraux (en priorité ceux vus chez les fêtards cette semaine) adaptés à la Côte d\'Azur, qui passent le test du partage en message privé, ou manières de poster qui marchent en ce moment (veille + chiffres du compte), avec la source.', items: { type: 'object', additionalProperties: false, required: ['format', 'pourquoi', 'source'], properties: { format: { type: 'string' }, pourquoi: { type: 'string' }, source: { type: 'string' } } } },
      concepts_reels: { type: 'array', description: "2 ou 3 concepts de reels VIRAUX inventés à partir des inspirations (concurrents, comptes américains : applis de sortie, marques au marketing viral comme Duolingo ou Ryanair) et du vécu des fêtards de la Côte. Jamais un catalogue de soirées, jamais un explicatif. On doit vouloir l'envoyer à un pote en 1 seconde.", items: { type: 'object', additionalProperties: false, required: ['titre', 'format', 'accroche', 'plans', 'musique', 'legende', 'cta', 'inspire_de', 'pourquoi_viral', 'test_du_partage'], properties: {
        titre: { type: 'string', description: 'Nom interne du concept (≤ 60 caractères).' },
        format: { type: 'string', enum: ['POV', 'classement', 'guide', 'avant-apres', 'reaction', 'challenge', 'personnage', 'autre'] },
        accroche: { type: 'string', description: "Texte affiché dès la 1re seconde, ≤ 60 caractères, qui donne envie de rester (ex. « POV : ton pote dit \"on rentre à 2 h\" »)." },
        plans: { type: 'array', description: '4 à 8 plans de 0,5 à 1,5 s.', items: { type: 'object', additionalProperties: false, required: ['texte', 'video'], properties: { texte: { type: 'string', description: 'Phrase entière affichée (≤ 60 caractères), jamais un mot isolé.' }, video: { type: 'string', description: 'Mots-clés en anglais pour trouver une vraie vidéo de soirée (ex. « crowd dancing club lights »).' } } } },
        musique: { type: 'string', description: 'Ambiance musicale (ex. « afro house énergique 122 bpm »).' },
        legende: { type: 'string', description: 'Légende Instagram ≤ 400 caractères, ton Teufy.' },
        cta: { type: 'string', description: 'Dernier plan : appel à taguer ou partager (≤ 80 caractères).' },
        inspire_de: { type: 'string', description: 'Compte ou lien qui a inspiré le concept (parmi les inspirations fournies).' },
        pourquoi_viral: { type: 'string', description: '≤ 200 caractères.' },
        test_du_partage: { type: 'string', description: 'À qui on l\'envoie et pourquoi (≤ 120 caractères).' },
      } } },
      creneaux_utc: { type: 'array', description: 'De 3 à 5 heures UTC (entiers de 15 à 18) où publier, d\'après les chiffres du compte (heures des meilleurs posts), les autres comptes et la veille. Rends la liste actuelle si rien ne justifie un changement.', items: { type: 'integer' } },
    },
  };
  let d;
  try {
    d = await ia.json({
      config, nom: 'decision', schema,
      system: `${texteCible()}\n\nTu es le directeur de la stratégie Instagram de Teufy (soirées de la Côte d'Azur). Ton but : faire monter la note /100 des posts (engagement, enregistrements, partages, abonnés gagnés) à chaque fois. Tu raisonnes à partir des chiffres fournis, tu expliques pourquoi un post a mieux marché (heure, jour, sujet, titre, photo, lieu, nom et source de l'événement, styles, hashtags, forme de la légende) et tu proposes des tests précis.\n\n${STYLE}`,
      prompt: `Veille de la semaine :\n${veille}\n\nDonnées du compte (JSON) :\n${JSON.stringify(contexte)}\n\nRends ta décision selon le schéma. Peu de données (moins de 8 posts notés) : dis-le dans le résumé et privilégie des tests variés.`,
    });
  } catch (err) { log(`Analyse impossible (${err.message}), rien n'est appliqué.`); return null; }

  // 4. Application avec garde-fous ----------------------------------------------
  const appliques = [];
  const r = d.regles || {};
  const R = tendances.regles_instagram;
  const officiel = typeof r.source_officielle === 'string' && /^https:\/\/(about\.instagram\.com|creators\.instagram\.com|about\.fb\.com|developers\.facebook\.com|help\.instagram\.com|www\.facebook\.com\/business)/.test(r.source_officielle);
  if (officiel) {
    if (Number.isInteger(r.hashtags_max) && r.hashtags_max >= 1 && r.hashtags_max <= 30 && r.hashtags_max !== R.hashtags_max) { appliques.push(`hashtags max ${R.hashtags_max} → ${r.hashtags_max}`); R.hashtags_max = r.hashtags_max; }
    if (r.reel_duree_min_s >= 3 && r.reel_duree_max_s <= 180 && r.reel_duree_min_s < r.reel_duree_max_s && `${r.reel_duree_min_s},${r.reel_duree_max_s}` !== String(R.reel_duree_cible_s)) { appliques.push(`durée reels → ${r.reel_duree_min_s}-${r.reel_duree_max_s} s`); R.reel_duree_cible_s = [r.reel_duree_min_s, r.reel_duree_max_s]; }
    if (r.accroche_max_s >= 0.8 && r.accroche_max_s <= 3 && r.accroche_max_s !== R.accroche_max_s) { appliques.push(`accroche → ${r.accroche_max_s} s`); R.accroche_max_s = r.accroche_max_s; }
    if (appliques.length) R._derniere_maj = `${today} (${r.source_officielle})`;
  }
  for (const a of (d.nouvelles_accroches || []).slice(0, 4)) {
    const liste = tendances.accroches_reels[a.variante];
    if (liste && texteOk(a.titre, 70) && texteOk(a.sous, 30) && !liste.some((x) => x.titre === a.titre)) { liste.push({ titre: a.titre, sous: a.sous, ajout: today }); appliques.push(`accroche ${a.variante} : « ${a.titre} »`); }
  }
  tendances.intros_ajoutees ||= { commercial: [], techno: [] };
  for (const i of (d.nouvelles_intros || []).slice(0, 4)) {
    const liste = tendances.intros_ajoutees[i.variante];
    if (liste && texteOk(i.texte, 260) && !liste.includes(i.texte)) { liste.push(i.texte); appliques.push(`intro ${i.variante} : « ${i.texte.split('\n')[0]} »`); }
  }
  const H = tendances.hashtags_candidats;
  for (const h of (d.hashtags_a_tester || []).slice(0, 5).map((x) => String(x).toLowerCase())) {
    const cible = /nice|cannes|monaco|antibes|azur|riviera|juan/.test(h) ? H.local : /techno|rave|underground/.test(h) ? H.techno : H.commercial;
    if (hashtagOk(h) && !cible.includes(h) && h !== H.marque.toLowerCase()) { cible.push(h); appliques.push(`hashtag ${h}`); }
  }
  // Élagage : une option testée au moins 4 fois et nettement sous la moyenne est retirée.
  const faible = (pool, id) => { const s = model.arms[`${pool}:${id}`]; return s && s.n >= 4 && s.sum / s.n < 0.75; };
  for (const [v, liste] of Object.entries(tendances.accroches_reels)) {
    if (!Array.isArray(liste)) continue;
    const garde = liste.filter((h) => !faible(`hook-${v}`, hash(h.titre)));
    if (garde.length >= 2 && garde.length < liste.length) { appliques.push(`accroches ${v} retirées : ${liste.length - garde.length}`); tendances.accroches_reels[v] = garde; }
  }
  const debats = JSON.parse(readFileSync(DEBATS_FILE, 'utf8'));
  for (const db of (d.nouveaux_debats || []).slice(0, 2)) {
    if ([db.q, db.a, db.b].every((x) => texteOk(x, 160)) && texteOk(db.legende, 500)) {
      const id = `ia-${today}-${hash(db.q)}`;
      if (!debats.some((x) => x.q === db.q)) { debats.push({ id, q: db.q, a: db.a, b: db.b, legende: String(db.legende).replace(/(^|\s)#[\p{L}\p{N}_]+/gu, '').replace(/[ \t]+$/gm, '').trim(), ajout: today }); /* hashtags retirés : le robot les ajoute à la fin (5 au plus) */ appliques.push(`débat « ${db.q} »`); }
    }
  }
  const SUJETS_FILE = path.join(ROOT, 'contenus', 'sujets-reels.json');
  const sujets = existsSync(SUJETS_FILE) ? JSON.parse(readFileSync(SUJETS_FILE, 'utf8')) : [];
  for (const sj of (d.nouveaux_sujets_reels || []).slice(0, 2)) {
    const pts = (sj.points || []).slice(0, 5);
    if (texteOk(sj.titre, 60) && texteOk(sj.sous, 30) && texteOk(sj.legende, 300) && pts.length >= 2 && pts.every((x) => texteOk(x, 160)) && !sujets.some((x) => x.titre === sj.titre)) {
      sujets.push({ id: `ia-${today}-${hash(sj.titre)}`, titre: sj.titre, sous: sj.sous, points: pts, legende: sj.legende, ajout: today });
      appliques.push(`sujet de reel « ${sj.titre} »`);
    }
  }
  // 23/12/2026 : 20 h à Paris (19 h UTC) est l'heure qui touche le moins (340 comptes en moyenne contre 531 à 603 de 17 h à 19 h,
  // ANALYSE-ENGAGEMENT.md) ; l'analyse IA l'avait remise le 23/12. Plus de créneau après 18 h UTC ; les passages jusqu'à 21 h 30 restent du rattrapage.
  // Heures de publication : seulement dans la fenêtre des passages du bot (15h-19h UTC, pour garder du rattrapage avant 21h30 à Paris), 3 à 5 créneaux, sans doublon.
  const cr = [...new Set((d.creneaux_utc || []).map(Number))].filter((h) => Number.isInteger(h) && h >= 15 && h <= HEURE_MAX_UTC).sort((a, b) => a - b);
  if (cr.length >= 3 && cr.length <= 5 && config.reglages?.creneaux_utc && cr.join() !== config.reglages.creneaux_utc.join()) { appliques.push(`heures de publication (UTC) ${config.reglages.creneaux_utc.join(', ')} → ${cr.join(', ')}`); config.reglages.creneaux_utc = cr; if (!dryRun) await writeFile(CONFIG_FILE, JSON.stringify(config, null, 2) + '\n'); }
  // Concepts de reels inventés par le bot (13/11/2026) : en attente de validation du directeur tant que les reels sont en pause.
  const concepts = existsSync(CONCEPTS_FILE) ? JSON.parse(readFileSync(CONCEPTS_FILE, 'utf8')) : [];
  for (const c of (d.concepts_reels || []).slice(0, 3)) {
    const plans = (c.plans || []).slice(0, 8).filter((p) => texteOk(p.texte, 70) && p.texte.trim().split(/\s+/).length >= 2 && texteOk(p.video, 80));
    if (texteOk(c.titre, 60) && texteOk(c.accroche, 70) && plans.length >= 4 && texteOk(c.legende, 450) && texteOk(c.cta, 90) && !concepts.some((x) => x.titre === c.titre)) {
      concepts.push({ id: `c-${today}-${hash(c.titre)}`, ...c, plans, statut: 'propose', ajout: today });
      appliques.push(`concept de reel « ${c.titre} » (${c.format}, inspiré de ${c.inspire_de})`);
    }
  }
  tendances.formats_a_tester = (d.formats_a_tester || []).slice(0, 5).filter((f) => texteOk(f.format, 120) && texteOk(f.pourquoi, 300)).map((f) => ({ ...f, ajout: today }));
  tendances.objectif_semaine = Math.max(objectif(data), Math.min(100, Number(d.objectif_prochaine_semaine) || 0));

  const md = `## Analyse de la semaine du ${today}

${d.resume}

**Objectif des prochains posts : ${tendances.objectif_semaine}/100**

### Nouveautés Instagram / Meta
${(d.nouveautes || []).map((n) => `- ${n.officiel ? '🟢 officiel' : '🟡 non officiel'} · ${n.date} · **${n.titre}** : ${n.impact} ([source](${n.source}))`).join('\n') || '- Rien de nouveau cette semaine.'}

### Pourquoi certains posts marchent mieux
${(d.analyse || []).map((a) => `- **${a.constat}** (${a.preuve}) → ${a.action}`).join('\n') || '-'}

### Formats et manières de poster à tester
${(tendances.formats_a_tester || []).map((f) => `- **${f.format}** : ${f.pourquoi} ([source](${f.source}))`).join('\n') || '-'}

### Concepts de reels inventés cette semaine (à valider)
${(d.concepts_reels || []).map((c) => `- **${c.titre}** (${c.format}, inspiré de ${c.inspire_de}) : « ${c.accroche} » → ${c.pourquoi_viral}`).join('\n') || '-'}

### Ce que le bot a changé
${appliques.map((x) => `- ${x}`).join('\n') || '- Rien.'}
`;
  if (dryRun) { log(md); return { decision: d, appliques, md }; }
  await writeFile(TENDANCES_FILE, JSON.stringify(tendances, null, 2) + '\n');
  await writeFile(DEBATS_FILE, JSON.stringify(debats, null, 2) + '\n');
  await writeFile(SUJETS_FILE, JSON.stringify(sujets, null, 2) + '\n');
  await writeFile(CONCEPTS_FILE, JSON.stringify(concepts.slice(-80), null, 2) + '\n');
  await writeFile(ANALYSE_FILE, md);
  await mkdir(path.join(ROOT, 'veille'), { recursive: true });
  await writeFile(path.join(ROOT, 'veille', `${today}.md`), `${md}\n### Veille brute\n\n${veille}\n`);
  log(md);
  return { decision: d, appliques, md };
}

export function derniereAnalyse() {
  return existsSync(ANALYSE_FILE) ? readFileSync(ANALYSE_FILE, 'utf8') : '';
}
