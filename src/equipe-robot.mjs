// Branchement de l'équipe marketing (src/equipe.mjs) dans le robot : IA réelle (Groq gratuit d'abord), comité avant chaque
// post, et réunion hebdomadaire (bilan des résultats, primes et sanctions, salle de rédaction, revue du planning, veille).
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { DOSSIER, lireEffectif, ecrireEffectif, deliberer, archiverComite, noterAvis, decisionsRH, nouveauMembre, salleDeRedaction, revuePlanning, disponibles, choisirCandidat, voixDe, trancherQuestion, revueSite, revueFonctionnement } from './equipe.mjs';

const lire = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const ROOT = path.resolve(DOSSIER, '..');

// IA des personnages : JSON vérifié par le schéma ; la direction artistique reçoit les vrais visuels (lecture d'image).
// Secours du comité avant publication (15/12/2026, après 4 jours sans post : Gemini sans crédit et Groq saturé, comité
// « impossible à réunir », donc rien publié) : si les IA gratuites échouent, le comité passe sur Claude Haiku (léger, peu
// coûteux), réservé à ce comité et aux robots automatiques. La veille, la prospection et les autres tâches restent sans Claude
// (secours_payant: false du 11/11). Désactivable : config.llm.secours_comite = false.
export function configSecoursComite(config = {}) {
  const L = config.llm || {};
  if (L.secours_comite === false || !L.payant_autorise) return null;
  return { ...config, llm: { ...L, groq: false, secours_payant: true, modele_claude: L.modele_claude_comite || 'claude-haiku-5-5' } };
}
export function iaEquipe(config, { comite = false } = {}) {
  const secours = comite ? configSecoursComite(config) : null;
  return async (_id, { system, prompt, schema, images = [] }) => {
    const llm = await import('./llm.mjs');
    if (images.length) {
      const parts = [{ text: `${system}\n\n${prompt}\n\nRéponds uniquement en JSON valide selon ce schéma :\n${JSON.stringify(schema)}` },
        ...images.slice(0, 3).filter((f) => existsSync(f)).map((f) => ({ inline_data: { mime_type: 'image/jpeg', data: readFileSync(f).toString('base64') } }))];
      const r = await llm.groqParties(parts, { config, secondaire: false });
      if (r && typeof r === 'object' && llm.ecartsSchema(schema, r).length === 0) return r;
    }
    // 11/12/2026 : le comité de 19 h 07 a eu ses avis et la vérification des faits, puis plus d'IA pour la rédaction en chef et la
    // direction (limite par minute de l'IA gratuite) : le post a été jugé « absent » et rien n'est parti. On réessaie après une
    // pause (la limite se libère en une minute), deux fois au plus.
    let derniere;
    for (const pause of [0, ...PAUSES_IA]) {
      // 12/12/2026 : après l'échéance du passage, les pauses de 30 et 65 s continuaient pour chaque personnage (réunion coupée à 12 min).
      if (llm.tempsIARestant() < pause + 5000) { derniere ||= Object.assign(new Error('IA : temps du passage écoulé'), { status: 408 }); break; }
      if (pause) await new Promise((r) => setTimeout(r, pause));
      try { return await llm.json({ config, system, prompt, schema, nom: 'equipe', gratuit: true, images }); } catch (err) { derniere = err; }
      if (secours) { try { return await llm.json({ config: secours, system, prompt, schema, nom: 'equipe', gratuit: true, images }); } catch (err) { derniere = err; } }
    }
    throw derniere;
  };
}
export const PAUSES_IA = process.env.NODE_TEST_CONTEXT ? [0, 0] : [30e3, 65e3];

// Résultats récents pour le comité (portée des 10 derniers posts mesurés).
export function resultatsRecents() {
  const a = lire(path.join(ROOT, 'apprentissage.json'), { posts: [] });
  return (a.posts || []).filter((p) => p.metrics?.reach >= 0).slice(-10).map((p) => ({ date: p.date, format: p.type, variante: p.variante, titre: p.titre, portee: p.metrics.reach, enregistrements: p.metrics.saved, partages: p.metrics.shares }));
}

// Comité avant publication. Renvoie la décision ; écrit le journal et met à jour l'effectif.
export async function comiteAvantPublication(p, dir, { config, ia = iaEquipe(config, { comite: true }), now = new Date(), base = null } = {}) {
  const effectif = lireEffectif();
  if (!disponibles(effectif).length) return { decision: 'absent', motif: 'aucun effectif (equipe/effectif.json)' };
  const images = (p.images || []).slice(0, 3).map((n) => path.join(dir, n));
  if (p.couverture) images.unshift(path.join(dir, p.couverture));
  const d = await deliberer(p, { effectif, ia, now, resultats: resultatsRecents(), images, base });
  const f = archiverComite(p, d, { effectif });
  ecrireEffectif(effectif);
  appendFileSync(path.join(DOSSIER, 'journal.md'), `- ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC · ${p.id} « ${p.titre || ''} » : **${d.decision}**${d.votes ? ` (pour ${d.votes.publier}, à corriger ${d.votes.corriger}, contre ${d.votes.refuser})` : ''} · ${String(d.motif || '').replace(/\s+/g, ' ').slice(0, 300)} · ${path.relative(ROOT, f)}\n`);
  return d;
}

// --- Urgence après un refus (directeur, 16/12/2026 : « si le comité ne valide pas un post, ça doit être une urgence ; il faut
// ultra rapidement un autre post avec les modifs, pour qu'en 10-15 min au plus il valide le post ») ----------------------------
/** Corrections exigées par le comité (rédaction en chef, direction, journaliste, améliorations des avis), sans doublon. */
export function correctionsDuComite(d = {}, max = 8) {
  const brut = [...(d.redaction?.corrections || []), ...(d.direction?.corrections || []), ...(d.faits?.erreurs || []),
    ...(d.avis || []).filter((a) => !a.erreur && a.verdict !== 'publier').map((a) => a.amelioration)];
  const vus = new Set(); const out = [];
  for (const c of brut) { const t = String(c || '').replace(/\s+/g, ' ').trim(); const k = t.toLowerCase(); if (t.length < 4 || vus.has(k)) continue; vus.add(k); out.push(t.slice(0, 300)); if (out.length >= max) break; }
  return out;
}
// 28/12/2026 (veille, cas du 27/12 : le post libre « 8 sorties qu'on valide » présenté 36 fois au comité, refusé chaque fois pour les
// mêmes phrases absentes des fiches, « réveillon géant… Promenade des Anglais… 2 salles ouvertes », « La plus attendue », #dancehall ;
// la révision par l'IA échouait et le post prévu refait reprenait les mêmes phrases ; 1 894 appels à Claude Haiku, plafond mensuel
// atteint, aucun post). Sans IA : les phrases citées entre guillemets par le comité sont retirées de la légende, et un post identique
// à un post déjà refusé le même jour n'est jamais représenté. La boucle continue (règle du directeur) mais ne paie plus deux fois.
const normal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").replace(/[\u00a0\u202f]/g, ' ').toLowerCase().replace(/\s+/g, ' ').trim();
/** Empreinte d'un post présenté au comité (format, titre, légende), insensible aux espaces, à la casse et aux accents. */
export function empreintePost(pub = {}) { return normal([pub.type || '', pub.variante || '', pub.titre || '', pub.legende || ''].join(' | ')); }
const MOT_FICHE = /\b(fiche|description|source|billetterie|programme)\b/g;
const MOT_LEGENDE = /\b(l[ée]gende|annonce|affirme|cite|retir\w*|supprim\w*|enl[eè]v\w*|intro\w*|accroche|phrase|promesse|mention\w*|ecrit|écrit|dit)\b/g;
const dernier = (re, t) => { let k = -1; for (const m of t.matchAll(re)) k = m.index; return k; };
/** Phrases de la légende visées par le comité : citations « … » des corrections, sauf celles qui citent la fiche. Hashtags à retirer. */
export function phrasesVisees(corrections = []) {
  const phrases = new Set(), hashtags = new Set();
  for (const c of corrections) {
    const t = String(c || '');
    let prec = 0, garder = true;
    for (const m of t.matchAll(/«\s*([^»]{2,200}?)\s*»|“([^”]{2,200})”|"([^"]{2,200})"/g)) {
      const avant = normal(t.slice(prec, m.index)).slice(-80);
      const f = dernier(MOT_FICHE, avant), l = dernier(MOT_LEGENDE, avant);
      if (f >= 0 || l >= 0) garder = l > f; // le mot le plus proche décide ; sinon on garde la décision de la citation précédente
      prec = m.index + m[0].length;
      const q = normal(m[1] || m[2] || m[3]).replace(/^[\s.,;:!?-]+|[\s.,;:!?-]+$/g, '');
      if (garder && q.length >= 3 && !/^#/.test(q)) phrases.add(q);
    }
    // Hashtag retiré seulement si la même proposition dit de le retirer ou qu'il n'est pas sourcé (« garder #cannes, retirer #house »).
    for (const prop of t.split(/[.;!?]\s|,\s|\s(?:et|mais)\s/)) {
      if (!/retir|absent|aucun|n'?appara|non sourc|supprim|enl[eè]v|figure pas|n'?figure|pas sur la fiche|sans style/i.test(prop)) continue;
      for (const h of prop.matchAll(/#([\p{L}\p{N}_]{2,40})/gu)) if (!/^teufy/i.test(h[1])) hashtags.add(h[1].toLowerCase());
    }
  }
  return { phrases: [...phrases], hashtags: [...hashtags] };
}
/** Légende sans les phrases visées par le comité (aucun mot ajouté) ; null si rien ne change ou s'il ne reste presque rien.
 *  `en_plus` : phrases et hashtags refusés plusieurs fois le même jour (refusDuJour). */
export function retirerPhrasesVisees(legende, corrections = [], en_plus = {}) {
  const pv = phrasesVisees(corrections);
  const phrases = [...new Set([...pv.phrases, ...(en_plus.phrases || [])])], hashtags = [...new Set([...pv.hashtags, ...(en_plus.hashtags || [])])];
  const avant = String(legende || '');
  if (!avant.trim() || (!phrases.length && !hashtags.length)) return null;
  const tous = normal(avant);
  // Une citation courte (« minuit », « 25 € ») n'est retirée que si elle n'apparaît qu'une fois : on ne touche pas la mauvaise soirée.
  // Mot entier seulement (« apero » ne vise pas @aperodesfrenchy).
  const re = new Map(phrases.filter((q) => q.length >= 4).map((q) => [q, new RegExp(`(^|[^\\p{L}\\p{N}@#_])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`, 'gu')]));
  const compte = (t, r) => (t.match(r) || []).length;
  const vise = (morceau) => { const m = normal(morceau); return [...re].some(([q, r]) => compte(m, r) > 0 && (q.length >= 12 || compte(tous, r) === 1)); };
  const lignes = avant.split('\n').map((ligne) => {
    if (/teufyparty\.com/i.test(ligne)) return ligne; // le lien du site reste toujours
    if (/^\s*→/.test(ligne)) { // ligne d'une soirée : on retire le champ visé (heure, prix), jamais la date, le nom ni le lieu
      const champs = ligne.split(' · ');
      return champs.filter((x, i) => i < 3 || !vise(x)).join(' · ');
    }
    const phr = ligne.split(/(?<=[.!?…])\s+/);
    const reste = phr.filter((p) => !vise(p));
    return reste.length === phr.length ? ligne : reste.join(' ').trim();
  });
  let t = lignes.join('\n');
  for (const h of hashtags) t = t.replace(new RegExp(`(^|\\s)#${h}(?![\\p{L}\\p{N}_])`, 'giu'), '$1');
  t = t.split('\n').map((l) => l.replace(/[ \t]{2,}/g, ' ').replace(/\s+$/, '')).filter((l) => !/^\s*[-→]\s*[.:]?\s*$/.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!t || t === avant.trim() || t.length < avant.trim().length * 0.4 || !revisionSure(avant, t)) return null;
  return t;
}
/** Posts déjà refusés aujourd'hui pour ce créneau (archives du comité, tous passages confondus) : empreintes, corrections, et
 *  phrases ou hashtags de la légende cités par au moins deux refus (« les mêmes corrections reviennent »). */
export function refusDuJour({ jour, id, dossier = path.join(DOSSIER, 'comites'), seuil = 2 } = {}) {
  const empreintes = new Set(), corrections = [], nP = new Map(), nH = new Map();
  const base = String(id || '').replace(/--choix\d+$/, '').replace(/[^a-z0-9-]/gi, '');
  const vide = { empreintes, corrections, recurrentes: { phrases: [], hashtags: [] } };
  if (!jour || !base || !existsSync(dossier)) return vide;
  const re = new RegExp(`^${jour}-${base}(--choix\\d+)?\\.json$`);
  for (const f of readdirSync(dossier).filter((x) => re.test(x))) {
    for (const c of lire(path.join(dossier, f), [])) {
      if (c?.decision !== 'refuse' || !c.post) continue;
      empreintes.add(empreintePost(c.post));
      const cs = correctionsDuComite(c, 20);
      for (const x of cs) if (!corrections.includes(x)) corrections.push(x);
      const leg = normal(c.post.legende);
      const pv = phrasesVisees(cs);
      for (const q of pv.phrases) if (leg.includes(q)) nP.set(q, (nP.get(q) || 0) + 1); // la légende citée, pas la fiche
      for (const h of pv.hashtags) if (leg.includes(`#${h}`)) nH.set(h, (nH.get(h) || 0) + 1);
    }
  }
  const garder = (m) => [...m].filter(([, n]) => n >= seuil).map(([k]) => k);
  return { empreintes, corrections, recurrentes: { phrases: garder(nP), hashtags: garder(nH) } };
}
const NOMBRES = (t) => (String(t || '').match(/\d+(?:[.,:h]\d+)?/g) || []).map((x) => x.replace(/[.,:h]/g, ':'));
/** Une révision n'ajoute aucun nombre (date, heure, prix) absent du texte d'origine : rien d'inventé. */
export function revisionSure(avant, apres) {
  const ok = new Set(NOMBRES(avant));
  return !!String(apres || '').trim() && NOMBRES(apres).every((n) => ok.has(n));
}
// 19/12/2026 (réel « Moi qui avais dit je sors pas ») : la révision a retiré les soirées mais laissé « @villedebandol » seul sur
// une ligne et écrit « TeufyParty » sans son #. On remet le # des hashtags d'origine et on retire une ligne faite seulement
// de mentions qui, dans la légende d'origine, accompagnaient une phrase désormais retirée.
export function reparerRevision(avant, apres) {
  const tags = [...String(avant || '').matchAll(/#([\p{L}\p{N}_]{2,})/gu)].map((m) => m[1]);
  let t = String(apres || '');
  for (const h of tags) t = t.replace(new RegExp(`(^|[^#\\p{L}\\p{N}_@])${h}(?![\\p{L}\\p{N}_])`, 'gmu'), (m, a) => (t.includes(`#${h}`) ? m : `${a}#${h}`));
  const seules = new Set(String(avant || '').split('\n').map((l) => l.trim()).filter((l) => /^(@[A-Za-z0-9._]{2,30}\s*)+$/.test(l)));
  // 20/12/2026 (post libre « Ça tape fort ») : la révision a rendu la légende sur une seule ligne ; publiée en un bloc illisible.
  // Si l'original avait des retours à la ligne et la révision presque plus, on les remet aux débuts de ligne d'origine.
  const nl = (x) => (String(x).match(/\n/g) || []).length;
  if (nl(avant) >= 3 && nl(t) * 3 < nl(avant)) {
    t = t.replace(/\s+(→\s)/g, '\n$1');
    const lignes = String(avant).split('\n');
    lignes.forEach((l, i) => {
      const debut = l.trim().slice(0, 24); if (debut.length < 8 || /^→/.test(debut)) return;
      const k = t.indexOf(debut); if (k <= 0 || t[k - 1] === '\n') return;
      const sep = i > 0 && !lignes[i - 1].trim() ? '\n\n' : '\n';
      t = t.slice(0, k).replace(/\s+$/, '') + sep + t.slice(k);
    });
    if (/\n\n→/.test(String(avant)) && !/\n\n→/.test(t)) t = t.replace(/\n→/, '\n\n→');
    const ht = t.search(/\s#[\p{L}\p{N}_]+(\s+#[\p{L}\p{N}_]+)*\s*$/u);
    if (ht > 0 && /\n\s*#/.test(String(avant))) t = t.slice(0, ht).replace(/\s+$/, '') + '\n\n' + t.slice(ht).trim();
  }
  t = t.split('\n').filter((l) => !/^(@[A-Za-z0-9._]{2,30}\s*)+$/.test(l.trim()) || seules.has(l.trim())).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return t;
}
const SCHEMA_REVISION = { type: 'object', additionalProperties: false, required: ['legende'], properties: { legende: { type: 'string' } } };
/** Légende réécrite selon les corrections du comité ; null si l'IA échoue ou si la révision ajoute un fait. */
export async function reviserLegende(pub, corrections, { config, ia = iaEquipe(config, { comite: true }) } = {}) {
  if (!corrections?.length || !pub?.legende) return null;
  const { nettoyerLegende } = await import('./captions.mjs');
  let r;
  try {
    r = await ia('revision', { system: "Tu es le rédacteur des légendes Instagram de Teufy (agenda des soirées de la Côte d'Azur). Tu appliques les corrections exigées par le comité marketing. Règles absolues : tutoiement (jamais « vous »), n'invente rien, n'ajoute aucune date, heure, prix, lieu, artiste ni style qui ne soit pas déjà dans la légende ; retire ce que le comité dit non sourcé ; pas d'emoji ; pas de fausse rareté ; garde les hashtags existants avec leur # ; garde les mentions @ des soirées que tu gardes, et retire la mention d'une soirée que tu retires. Réponds en français.",
      prompt: `Légende actuelle :\n${pub.legende}\n\nCorrections exigées par le comité :\n${corrections.map((c, i) => `${i + 1}. ${c}`).join('\n')}\n\nRéécris la légende complète en appliquant ces corrections.`, schema: SCHEMA_REVISION });
  } catch { return null; }
  const { tutoyer } = await import('./filtre-agenda.mjs');
  let legende = reparerRevision(pub.legende, tutoyer(nettoyerLegende(String(r?.legende || ''))));
  // 28/12/2026 : la révision repasse par la vérification sans IA contre les fiches (prix, heure, style, chiffres).
  if (pub.soirees?.length && ['incontournables', 'bonplan'].includes(pub.type)) {
    const { verifierLegende } = await import('./legende-sourcee.mjs');
    legende = verifierLegende(legende, pub.soirees, { now: pub.coherence?.now ? new Date(pub.coherence.now) : new Date() }).legende;
  }
  if (!revisionSure(pub.legende, legende) || legende === pub.legende) return null;
  return legende;
}

// Plusieurs posts préparés : le comité examine chacun (dans l'ordre, l'IA gratuite a un quota par minute), puis garde le meilleur
// approuvé (choisirCandidat). Chaque examen est archivé comme un comité ordinaire (equipe/comites/, journal.md).
export async function comiteChoisir(candidats, { config, ia = iaEquipe(config, { comite: true }), now = new Date(), examiner = comiteAvantPublication, reviser = reviserLegende, journal = path.join(DOSSIER, 'journal.md') } = {}) {
  const res = [];
  for (const c of candidats) {
    let d;
    try { d = await examiner(c.pub, c.dir, { config, ia, now }); } catch (err) { d = { decision: 'absent', motif: String(err.message || err).slice(0, 200) }; }
    // Correction dans le même tour (directeur, 16/12/2026 : « quand le comité arrête le post pour un petit truc, ça doit être modifié
    // directement dans le même tour, c'est logique, surtout si c'est juste une petite tournure de phrase ») : la légende est
    // réécrite selon les corrections (aucun fait ajouté), puis relue aussitôt par le journaliste, la rédaction en chef et la
    // direction, avec les avis déjà donnés. Deux reprises au plus ; une soirée contredite par sa source n'est jamais « un petit truc ».
    let pub = c.pub;
    for (let k = 0; k < 2 && d.decision === 'refuse' && !d.relecture_refus && pub?.legende; k++) {
      const corrections = correctionsDuComite(d); if (!corrections.length) break;
      const legende = await reviser(pub, corrections, { config, ia }); if (!legende) break;
      const revue = { ...pub, legende, corrections_appliquees: corrections };
      let d2; try { d2 = await examiner(revue, c.dir, { config, ia, now, base: d }); } catch { break; }
      if (d2.decision === 'absent') break;
      pub = revue; d = d2;
    }
    res.push({ ...c, ...(pub !== c.pub ? { pub, legende_corrigee: pub.legende, corrections_appliquees: pub.corrections_appliquees } : {}), decision_comite: d });
  }
  const g = choisirCandidat(res);
  const resume = res.map((c) => ({ id: c.id, titre: c.pub?.titre || c.pub?.type || '', decision: c.decision_comite.decision, voix: voixDe(c.decision_comite), motif: c.decision_comite.motif, corrections: correctionsDuComite(c.decision_comite) }));
  try { if (journal) appendFileSync(journal, `- ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC · choix entre ${res.length} posts : ${g ? `**${g.id}** « ${g.pub?.titre || ''} » retenu` : '**aucun approuvé, rien n’est publié**'} (${resume.map((r) => `${r.id} ${r.decision} ${r.voix}`).join(' ; ')})\n`); } catch { /* journal facultatif */ }
  return { gagnant: g ? { id: g.id, ...g.decision_comite, ...(g.legende_corrigee ? { legende_corrigee: g.legende_corrigee, corrections_appliquees: g.corrections_appliquees } : {}) } : null, candidats: resume };
}

// --- Questions en attente (equipe/questions.json) : tranchées par le comité, à n'importe quel passage ----------------------
export const F_QUESTIONS = path.join(DOSSIER, 'questions.json');
export const questionsOuvertes = (f = F_QUESTIONS) => (lire(f, { questions: [] }).questions || []).filter((q) => !q.reponse && !q.reserve_directeur);
export async function trancherQuestionsEnAttente({ config, ia = iaEquipe(config), now = new Date(), fichier = F_QUESTIONS, journal = path.join(DOSSIER, 'journal.md'), trancher = trancherQuestion } = {}) {
  const doc = lire(fichier, { questions: [] }); const effectif = lireEffectif(); const lignes = [];
  for (const [i, q] of (doc.questions || []).entries()) {
    if (q.reponse || q.reserve_directeur) continue;
    try {
      const r = await trancher(q, { effectif, ia, now, resultats: resultatsRecents() }); doc.questions[i] = r;
      lignes.push(r.reserve_directeur ? `- ${q.id} : réservée au directeur (une de ses règles écrites), pas tranchée par le comité.` : `- ${q.id} : **${r.reponse.choix}** (${r.reponse.par}). ${r.reponse.motif}${r.reponse.conditions.length ? ` Conditions : ${r.reponse.conditions.join(' ; ')}.` : ''}`);
    } catch (err) { lignes.push(`- ${q.id} : pas tranchée ce passage (${err.message}), reprise au suivant.`); }
  }
  writeFileSync(fichier, JSON.stringify(doc, null, 1) + '\n');
  ecrireEffectif(effectif);
  if (journal && lignes.length) appendFileSync(journal, `\n## Questions tranchées par le comité, ${now.toISOString().slice(0, 16).replace('T', ' ')} (avis simulés)\n\n${lignes.join('\n')}\n`);
  return lignes;
}

// Ce que le comité voit du site : texte des pages principales tel qu'il est en ligne (+ quelques pages qui tournent chaque
// semaine) et constats encore ouverts des audits. Lu dans les pages construites du dépôt, sans IA.
const PAGES_FIXES = ['', 'ce-soir', 'ce-week-end', 'soirees-nice', 'soirees-techno', 'clubs-bars', 'avantages'];
const PAGES_TOURNANTES = ['nouvel-an', 'partenaires', 'a-propos', 'faq', 'soirees-cannes', 'soirees-toulon', 'soirees-monaco', 'soirees-gratuites', 'soirees-etudiantes', 'festivals', 'restaurants', 'after', 'manger-tard', 'actus', 'ambassadeurs', 'bde', 'presse', 'soirees-house', 'soirees-rap', 'soirees-afro'];
const texteDe = (h) => h.replace(/<(script|style|svg|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/\s+/g, ' ').trim();
// Faits sur le fonctionnement, pour la revue du fonctionnement : horaires des passages du robot, avance du comité, publications des
// 14 derniers jours (heure prévue contre heure réelle, à Paris), échecs du journal de contrôle.
// Vigie des publications (directeur, 15/12/2026, après 4 jours sans post dans le fil du 12 au 15/12 : « ils n'ont pas vu que t'avais
// pas de publications ? Donc les devs du marketing sont payés à rien faire dans l'entreprise, et les managers alors ?? »).
// Sans IA : elle marche même quand Groq et Gemini sont à court (c'est pour ça que l'équipe était muette).
const jourParis = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
export function vigiePublications({ racine = ROOT, now = new Date(), jours = 7 } = {}) {
  const hist = lire(path.join(racine, 'historique.json'), []);
  const posts = (Array.isArray(hist) ? hist : []).filter((h) => h.le && !h.supprime);
  const avec = new Set(posts.map((h) => jourParis(new Date(h.le))));
  const jourAvant = (i) => jourParis(new Date(now.getTime() - i * 864e5));
  let suite = 0; while (suite < 60 && !avec.has(jourAvant(suite + 1))) suite++;
  return {
    derniere_publication: posts.map((h) => h.le).sort().at(-1) || null,
    publie_aujourdhui: avec.has(jourParis(now)),
    jours_sans_post_d_affilee: suite, // jours pleins écoulés (avant aujourd'hui) sans aucun post dans le fil
    jours_vides_7j: Array.from({ length: jours }, (_, i) => jourAvant(i + 1)).filter((j) => !avec.has(j)),
  };
}
// Les managers répondent des jours sans post : direction marketing, rédaction en chef, chef de pôle des réseaux (digital).
export const MANAGERS_PUBLICATION = (e) => (e.membres || []).filter((m) => m.statut !== 'licencie' && m.statut !== 'suspendu'
  && ((m.pole === 'direction' && /^(Direction marketing|Rédaction en chef)$/.test(m.poste)) || (m.pole === 'digital' && /^Chef de pôle/.test(m.poste))));
// À chaque passage : si un jour entier est passé sans post alors que le planning en prévoit un chaque jour, alerte écrite dans le
// journal, avertissement (-5) aux managers et réunion extraordinaire convoquée. Une fois par jour.
export function alerteSansPublication({ config = {}, racine = ROOT, dossier = DOSSIER, now = new Date(), effectif = null, sauver = true, convoquerFn = convoquer } = {}) {
  if (config.reglages?.chaque_jour === false) return null;
  const v = vigiePublications({ racine, now });
  if (v.jours_sans_post_d_affilee < 1) return null;
  const jour = jourParis(now), titre = `### ${jour} · Vigie des publications`;
  const fj = path.join(dossier, 'journal.md');
  if (existsSync(fj) && readFileSync(fj, 'utf8').includes(titre)) return null;
  const e = effectif || lireEffectif();
  const dernier = v.derniere_publication ? jourParis(new Date(v.derniere_publication)) : 'aucun';
  const motif = `${v.jours_sans_post_d_affilee} jour(s) d'affilée sans post dans le fil (dernier : ${dernier}) sans alerte de l'équipe`;
  const sanctionnes = MANAGERS_PUBLICATION(e).filter((m) => !m.embauche || m.embauche <= dernier).map((m) => { // pas un manager arrivé après le dernier post
    m.score = Math.max(0, (m.score ?? 50) - 5);
    if (m.statut === 'actif') m.statut = 'avertissement';
    m.historique = [...(m.historique || []), { le: jour, type: 'avertissement', texte: `vigie des publications : ${motif}`, points: -5 }].slice(-40);
    return m;
  });
  if (sauver && !effectif) ecrireEffectif(e);
  // 30/12/2026 : convoquer() ne convoque pas deux fois en 3 jours (ou si une convocation attend) ; le journal disait quand même
  // « réunion convoquée » le 29/12 alors qu'aucune ne l'était. La ligne dit maintenant ce qui s'est vraiment passé.
  const conv = convoquerFn({ motif: `Jours sans publication : ${motif}`, convoque_par: 'Vigie des publications (automatique)', le: now.toISOString(), now,
    ordre_du_jour: ['Pourquoi aucun post n\'est sorti (planning, comité, IA, robot) et qui devait le voir', 'Ce qui garantit un post chaque jour à partir de demain', 'Sanctions et responsabilités des managers'] });
  const lignes = [titre, '', `- **Alerte** : ${motif}. Jours vides sur 7 jours : ${v.jours_vides_7j.join(', ') || 'aucun'}.`,
    `- Avertissement (-5) aux managers responsables : ${sanctionnes.map((m) => `${m.nom} (${m.poste})`).join(', ') || 'aucun disponible'}.`,
    conv ? '- Réunion extraordinaire convoquée pour le prochain passage du robot. (Avis et personnages simulés.)'
      : '- Pas de nouvelle réunion extraordinaire : une convocation attend déjà, ou la vigie en a tenu une il y a moins de 3 jours. (Avis et personnages simulés.)', ''];
  if (sauver) appendFileSync(fj, `\n${lignes.join('\n')}\n`);
  return lignes;
}

export function contexteFonctionnement({ racine = ROOT, now = new Date() } = {}) {
  const heureParis = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(d);
  const wf = existsSync(path.join(racine, '.github/workflows/teufy-instagram.yml')) ? readFileSync(path.join(racine, '.github/workflows/teufy-instagram.yml'), 'utf8') : '';
  const config = lire(path.join(racine, 'config.json'), {});
  const hist = lire(path.join(racine, 'historique.json'), []);
  const publications = (Array.isArray(hist) ? hist : []).filter((h) => h.le && !h.supprime && Date.parse(h.le) > now.getTime() - 14 * 864e5).map((h) => {
    const le = new Date(h.le), prevue = h.publication?.heure_utc ?? h.publication?.choix?.creneau;
    const p = prevue != null && prevue !== '' ? new Date(`${h.le.slice(0, 10)}T${String(prevue).padStart(2, '0')}:00:00Z`) : null;
    return { date: h.date, titre: h.titre || h.id, prevue_paris: p ? heureParis(p) : null, reelle_paris: heureParis(le), retard_min: p ? Math.round((le - p) / 60e3) : null };
  });
  const controle = lire(path.join(racine, 'contenus', 'controle-publication.json'), []);
  // 14/12/2026 : le journal est { jours: [...] } ; l'ancienne lecture (« passages ») ne trouvait rien : l'équipe ne voyait aucun échec.
  // Tout « problème » du contrôle est un échec ; parmi les lignes « ok », seuls les retards comptent.
  const jours = (Array.isArray(controle) ? controle : controle.jours || controle.passages || []).filter((c) => !c.jour || Date.parse(c.jour) <= now.getTime());
  const echecs = jours.slice(-30).flatMap((c) => [...(c.problemes || []).map(String), ...(c.lignes || c.ok || []).map(String).filter((l) => /échec|manqu|erreur|refus|retard/i.test(l))].map((l) => (c.jour ? `${c.jour} : ${l}` : l))).slice(-15);
  // Revue de croissance du 22/12/2026 : la revue du fonctionnement du 21/12 lisait « seulement deux passages le 21/12 » alors que le robot
  // était passé 16 fois ce jour-là. Chaque jour porte maintenant son nombre de passages, et le jour en cours est marqué incomplet.
  const aujourdhui = now.toISOString().slice(0, 10);
  const passages_constates = jours.slice(-7).filter((c) => c.jour && Array.isArray(c.passages)).map((c) => ({ jour: c.jour, nombre: c.passages.length, heures_utc: c.passages, ...(c.jour === aujourdhui ? { en_cours: true, note: 'journée pas finie : les passages suivants ne sont pas encore faits' } : {}) }));
  return {
    passages_du_robot: (wf.match(/cron: "([^"]+)"/) || [])[1] || null,
    passages_note: 'horaire GitHub théorique : GitHub saute ou retarde beaucoup de passages ; les heures réellement constatées sont dans passages_constates',
    passages_constates,
    comite_avance_h: config.instagram?.comite_avance_h ?? 6,
    duree_max_preparation_min: 35,
    regle: 'le comité doit avoir approuvé un post avant l\'heure prévue ; sinon il est publié en retard ou pas du tout',
    publications,
    retard_moyen_min: (() => { const r = publications.map((p) => p.retard_min).filter((x) => x != null); return r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length) : null; })(),
    // Les retards d'avant le 19/12 venaient de pannes réparées (heure prévue mal lue après minuit, comité en retard) : la moyenne des
    // 7 derniers jours dit ce qui se passe maintenant.
    retard_moyen_7j_min: (() => { const r = publications.filter((p) => p.date && Date.parse(p.date) > now.getTime() - 7 * 864e5).map((p) => p.retard_min).filter((x) => x != null); return r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length) : null; })(),
    echecs_recents: echecs,
    vigie_publications: vigiePublications({ racine, now }), // 15/12/2026 : un jour sans post dans le fil est un échec
  };
}

// Contrôle du 22/12/2026 : la revue du site lisait « Pas de soirée annoncée Pas de soirée annoncée » sur /soirees-nice/ : deux blocs
// cachés (attribut hidden, jamais montrés au visiteur). Le texte transmis à l'équipe ne garde que ce qui est visible.
export function sansCaches(html) {
  let h = String(html || '');
  for (let n = 0; n < 2000; n++) {
    const m = /<([a-z][a-z0-9]*)\b[^>]*\shidden(?:\s|=|>|\/)[^>]*>/i.exec(h); if (!m) break;
    const tag = m[1].toLowerCase(), debut = m.index; let i = debut + m[0].length, prof = 1;
    if (/^(img|input|br|hr|meta|link|source)$/.test(tag)) { h = h.slice(0, debut) + h.slice(i); continue; }
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi'); re.lastIndex = i; let t;
    while (prof && (t = re.exec(h))) prof += t[1] ? -1 : 1;
    h = h.slice(0, debut) + (t && !prof ? h.slice(re.lastIndex) : h.slice(i)); // bloc mal fermé : seule la balise ouvrante part
  }
  return h;
}

export function contexteSite({ racine = ROOT, now = new Date() } = {}) {
  const semaine = Math.floor(now.getTime() / (7 * 864e5));
  const tour = [0, 1, 2].map((k) => PAGES_TOURNANTES[(semaine * 3 + k) % PAGES_TOURNANTES.length]);
  const pages = [];
  for (const d of [...PAGES_FIXES, ...tour]) {
    const f = path.join(racine, d, 'index.html'); if (!existsSync(f)) continue;
    const h = sansCaches(readFileSync(f, 'utf8'));
    const t = (re) => texteDe((h.match(re) || [])[1] || '');
    pages.push({ page: `/${d ? `${d}/` : ''}`, titre: t(/<title[^>]*>([\s\S]*?)<\/title>/i), description: texteDe((h.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || ''),
      h1: t(/<h1[^>]*>([\s\S]*?)<\/h1>/i), h2: [...h.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => texteDe(m[1])).filter(Boolean).slice(0, 10),
      debut: texteDe((h.match(/<main[\s\S]*?<\/main>/i) || [h])[0]).slice(0, 600),
      // Revue de croissance du 22/12/2026 : la revue du site du 21/12 disait l'accueil « sans affiches officielles » alors qu'il en
      // montre 92, avec une rangée d'affiches en tête : l'équipe ne recevait que le texte. Elle reçoit maintenant ce qui est montré.
      visuels: (() => { const main = (h.match(/<main[\s\S]*?<\/main>/i) || [h])[0]; const imgs = main.match(/<img\b[^>]*>/gi) || [];
        return { images: imgs.length, affiches_de_soirees: imgs.filter((i) => /\/affiches\//.test(i)).length,
          affiches_en_tete: /hero-affiches|hero-prochaines|rangee-affiches/.test(h) }; })() });
  }
  const reg = existsSync(path.join(racine, 'audits', 'REGISTRE.md')) ? readFileSync(path.join(racine, 'audits', 'REGISTRE.md'), 'utf8').split('\n').filter((l) => /FAILED|PARTIAL|PENDING|BLOCKED|UNKNOWN/.test(l)).slice(0, 25).map((l) => l.slice(0, 220)) : [];
  return { pages, note_visuels: 'visuels : images réellement affichées dans la page (affiches_de_soirees = vraies affiches officielles) ; ne pas dire qu\'une page est sans affiche si ce nombre est positif', constats_ouverts_des_audits: reg };
}

// --- Réunion hebdomadaire (chaque lundi, passage programmé) ------------------------------------------------------------
export async function reunionHebdo({ config, ia = iaEquipe(config), now = new Date(), agenda = [], convocation = null } = {}) {
  const effectif = lireEffectif();
  const jour = now.toISOString().slice(0, 10), rapport = [`# ${convocation ? (convocation.id === 'amelioration' ? 'Réunion d’amélioration' : 'Réunion extraordinaire') : 'Réunion'} de l'équipe marketing du ${jour}`, '', 'Personnages joués par l’IA gratuite du robot : des avis simulés, pas de vraies personnes.', '',
    ...(convocation ? [`Convoquée par : ${convocation.convoque_par}. Motif : ${convocation.motif}`, '', 'Ordre du jour :', ...(convocation.ordre_du_jour || []).map((x, i) => `${i + 1}. ${x}`), ''] : [])];
  // 1. Bilan : chaque avis donné en comité est noté d'après le résultat réel du post (48 h après publication).
  const posts = lire(path.join(ROOT, 'apprentissage.json'), { posts: [] }).posts || [];
  const mesures = posts.filter((p) => p.metrics?.reach >= 0);
  const med = (() => { const r = mesures.slice(-10).map((p) => p.metrics.reach).sort((a, b) => a - b); return r.length ? r[Math.floor(r.length / 2)] : 0; })();
  const notes = [];
  const dc = path.join(DOSSIER, 'comites');
  for (const f of existsSync(dc) ? readdirSync(dc).filter((x) => x.endsWith('.json')) : []) {
    const l = lire(path.join(dc, f), []); let change = false;
    for (const c of l) {
      if (c.note_le || c.decision !== 'valide') continue;
      const p = mesures.find((x) => x.id === c.post?.id && x.date === f.slice(0, 10));
      if (!p) continue;
      for (const n of noterAvis(c, { portee: p.metrics.reach, mediane: med })) { const m = effectif.membres.find((x) => x.id === n.id); if (m) { m.score = Math.max(0, Math.min(100, (m.score ?? 50) + n.points)); m.historique = [...(m.historique || []), { le: jour, type: n.points > 0 ? 'bon-pronostic' : 'mauvais-pronostic', texte: n.motif, points: n.points }].slice(-40); notes.push(n); } }
      c.note_le = jour; c.resultat = { portee: p.metrics.reach, mediane: med }; change = true;
    }
    if (change) writeFileSync(path.join(dc, f), JSON.stringify(l, null, 1) + '\n');
  }
  rapport.push('## Bilan des pronostics', '', notes.length ? `${notes.length} avis notés (médiane de portée : ${med} comptes).` : 'Aucun post mesuré depuis la dernière réunion.', '');
  // 2. Salle de rédaction : propositions, vote, critiques (pourquoi une proposition n'est pas retenue).
  let salle = null;
  try { salle = await salleDeRedaction({ effectif, ia, agenda, resultats: resultatsRecents(), planning: config.calendrier || config.planning || {}, concurrence: resumeConcurrence(), now }); } catch (err) { rapport.push(`Salle de rédaction impossible : ${err.message}`, ''); }
  if (salle) {
    for (const p of salle.propositions) { const m = effectif.membres.find((x) => x.id === p.auteur); if (!m) continue; const pts = p.statut === 'retenue' ? 5 : 0; m.score = Math.min(100, (m.score ?? 50) + pts); m.propositions = (m.propositions || 0) + 1; m.retenues = (m.retenues || 0) + (pts ? 1 : 0); m.historique = [...(m.historique || []), { le: jour, type: `proposition-${p.statut}`, texte: `${p.titre} : ${p.critique}`, points: pts }].slice(-40); }
    const fp = path.join(DOSSIER, 'propositions.json'); const anc = lire(fp, []);
    writeFileSync(fp, JSON.stringify([...anc, ...salle.propositions].slice(-200), null, 1) + '\n');
    rapport.push('## Salle de rédaction', '', ...salle.propositions.map((p) => `- **${p.statut === 'retenue' ? 'Retenue' : 'Refusée'}** · ${p.nom} (${p.poste}) : « ${p.titre} » (${p.format}). ${p.critique}`), '');
  }
  // 3. Revue du planning de la semaine (même comité que pour un post).
  try { const r = await revuePlanning({ effectif, ia, planning: config.calendrier || config.planning || {}, resultats: resultatsRecents(), now }); archiverComite({ id: 'planning', date: jour, titre: 'Planning de la semaine' }, r, { effectif }); rapport.push('## Revue du planning', '', `Décision : **${r.decision}**. ${r.motif}`, ...(r.direction?.corrections || []).map((c) => `- ${c}`), ''); }
  catch (err) { rapport.push(`Revue du planning impossible : ${err.message}`, ''); }
  // 3 bis. Revue du site par l'équipe (rôle global, directeur 11/12/2026) : points à améliorer, changer ou supprimer.
  try {
    const rs = await revueSite({ effectif, ia, site: contexteSite({ now }), now });
    for (const p of rs.points) { const m = effectif.membres.find((x) => x.id === p.auteur); if (!m) continue; const pts = p.statut === 'retenu' ? 3 : 0; m.score = Math.min(100, (m.score ?? 50) + pts); m.historique = [...(m.historique || []), { le: jour, type: `site-${p.statut}`, texte: `${p.page} : ${p.proposition} ${p.critique}`.trim(), points: pts }].slice(-40); }
    const fs = path.join(DOSSIER, 'site.json'); writeFileSync(fs, JSON.stringify([...lire(fs, []), ...rs.points].slice(-200), null, 1) + '\n');
    rapport.push('## Revue du site', '', ...(rs.points.length ? rs.points.map((p) => `- **${p.statut === 'retenu' ? 'Retenu' : 'Refusé'}** · ${p.nom} (${p.poste}) · ${p.page} · ${p.action} (${p.priorite}) : ${p.proposition} Constat : ${p.constat} ${p.critique}`.trim()) : ['- Aucun point (équipe du site absente).']), '');
  } catch (err) { rapport.push(`Revue du site impossible : ${err.message}`, ''); }
  // 3 bis bis. Revue du fonctionnement (directeur, 11/12/2026 : « le comité aurait dû voir de lui-même ce qui ne marche pas »).
  try { rapport.push(...(await passerRevueFonctionnement({ effectif, ia, now }))); } catch (err) { rapport.push(`Revue du fonctionnement impossible : ${err.message}`, ''); }
  // 3 ter. Questions en attente : tranchées par le comité.
  try { const q = await trancherQuestionsEnAttente({ config, ia, now }); if (q.length) rapport.push('## Questions tranchées', '', ...q, ''); } catch (err) { rapport.push(`Questions impossibles : ${err.message}`, ''); }
  // 3 quater. Relecture et nouvelles sources (directeur, 11/12/2026 : « 4 relecteurs qui relisent chaque article ou événement » ;
  // « des développeurs et des ingénieurs qui trouvent de nouvelles sources de soirées, sans que j'aie besoin d'intervenir »).
  try {
    const rel = lire(path.join(ROOT, 'contenus', 'relecture.json'), null);
    if (rel?.resume) rapport.push('## Relecture', '', `Relecteurs : ${(rel.resume.relecteurs || []).join(', ') || 'aucun'}. Soirées : ${JSON.stringify(rel.resume.soirees || {})} ; actus : ${JSON.stringify(rel.resume.actus || {})} ; infos manquantes : ${JSON.stringify(rel.resume.manquants || {})} (relevé du ${String(rel.maj).slice(0, 10)}).`, '');
    const { bilanSourcesSemaine } = await import('./nouvelles-sources.mjs');
    rapport.push('## Nouvelles sources', '', ...bilanSourcesSemaine(effectif, { root: ROOT, now }), '');
  } catch (err) { rapport.push(`Nouvelles sources impossibles : ${err.message}`, ''); }
  // 4. Ressources humaines : avertissements, suspensions, licenciements, remplacements, primes, promotions.
  for (const m of effectif.membres) if (m.statut === 'actif' && m.pole !== 'direction' && (m.propositions || 0) >= 3 && !(m.retenues || 0) && !m.alerte_propositions) { m.alerte_propositions = jour; m.score = Math.max(0, (m.score ?? 50) - 3); m.historique.push({ le: jour, type: 'pénalité', texte: 'trois propositions refusées de suite : doit revoir sa copie (voir les critiques reçues)', points: -3 }); }
  // Réunion extraordinaire : pas de seconde évaluation RH dans la semaine (un avertissement deviendrait une suspension en deux jours).
  const rh = convocation ? [] : decisionsRH(effectif, { now, recruter: (m) => nouveauMembre(m, { now, existants: effectif.membres }) });
  rapport.push('## Ressources humaines', '', ...(rh.length ? rh.map((x) => `- ${x.type} · ${x.nom} (${x.poste}) : ${x.texte}`) : ['- Rien à signaler.']), '');
  const actifs = effectif.membres.filter((m) => m.statut !== 'licencie');
  rapport.push('## Effectif', '', `${actifs.length} personnes (${effectif.membres.filter((m) => m.statut === 'suspendu').length} suspendues, ${effectif.membres.filter((m) => m.statut === 'avertissement').length} sous avertissement, ${effectif.membres.filter((m) => m.statut === 'licencie').length} départs depuis la création).`, '');
  // 5. Veille : trois chefs de pôle par semaine, à tour de rôle.
  try {
    const { rechercher } = await import('./llm.mjs');
    const chefs = effectif.membres.filter((m) => /^Chef de pôle/.test(m.poste) && m.statut !== 'licencie').sort((a, b) => (a.derniere_veille || '').localeCompare(b.derniere_veille || '')).slice(0, 3);
    const v = [];
    for (const c of chefs) { const t = await rechercher({ config, gratuit: true, system: `Tu es ${c.nom}, ${c.poste} chez Teufy (soirées de la Côte d'Azur). Réponds en français, faits sourcés avec liens, sans emoji.`, prompt: `Ta veille de la semaine (${(c.veille || []).join(', ')}) : ce qui a changé ou marche en ce moment dans ton domaine, pour un média de soirées de la Côte d'Azur visant les 17-30 ans. 5 points au plus, chacun avec sa source et ce que Teufy doit en faire. Dis s'il n'y a rien de nouveau.` }).catch(() => null); if (t) { c.derniere_veille = jour; v.push(`### ${c.nom} (${c.poste})`, '', String(t).trim(), ''); } }
    if (v.length) { mkdirSync(path.join(DOSSIER, 'veille'), { recursive: true }); writeFileSync(path.join(DOSSIER, 'veille', `${jour}.md`), `# Veille de l'équipe du ${jour}\n\n${v.join('\n')}`); rapport.push('## Veille', '', `equipe/veille/${jour}.md`, ''); }
  } catch (err) { rapport.push(`Veille impossible : ${err.message}`, ''); }
  ecrireEffectif(effectif);
  mkdirSync(path.join(DOSSIER, 'reunions'), { recursive: true });
  writeFileSync(path.join(DOSSIER, 'reunions', `${jour}${convocation ? `-${convocation.id.replace(/[^a-z0-9-]/gi, '')}` : ''}.md`), rapport.join('\n') + '\n');
  return rapport.join('\n');
}

// Revue du fonctionnement : points de l'équipe, notés (+3 au point retenu), gardés dans equipe/fonctionnement.json pour Claude.
export async function passerRevueFonctionnement({ effectif, ia, now = new Date(), racine = ROOT }) {
  const rf = await revueFonctionnement({ effectif, ia, fonctionnement: contexteFonctionnement({ racine, now }), now });
  const jour = now.toISOString().slice(0, 10);
  for (const p of rf.points) { const m = effectif.membres.find((x) => x.id === p.auteur); if (!m) continue; if (p.statut === 'retenu') m.score = Math.min(100, (m.score ?? 50) + 3); m.historique = [...(m.historique || []), { le: jour, quoi: `revue du fonctionnement : point ${p.statut}` }]; }
  const f = path.join(DOSSIER, 'fonctionnement.json'); writeFileSync(f, JSON.stringify([...lire(f, []), ...rf.points].slice(-200), null, 1) + '\n');
  const urgents = rf.points.filter((p) => p.statut === 'retenu' && p.priorite === 'haute');
  if (urgents.length) convoquer({ motif: `suivi de ${urgents.length} point(s) de fonctionnement urgents`, ordre_du_jour: urgents.map((p) => `${p.sujet} : ${p.proposition}`), now });
  return ['## Revue du fonctionnement', '', ...(rf.points.length ? rf.points.map((p) => `- **${p.statut === 'retenu' ? 'Retenu' : 'Refusé'}** · ${p.nom} (${p.poste}) · ${p.sujet} (${p.priorite}) : ${p.proposition} ${p.critique}`) : ['Aucun point.']), ''];
}

// Retard constaté (plus de 20 min après l'heure prévue) dans les 3 derniers jours : la revue du fonctionnement passe sans attendre lundi.
export function retardRecent({ racine = ROOT, now = new Date() } = {}) {
  return contexteFonctionnement({ racine, now }).publications.some((p) => p.retard_min != null && p.retard_min > 20 && Date.parse(p.date) > now.getTime() - 3 * 864e5);
}

// Une fois par jour au plus, hors réunion du lundi, quand un retard a été constaté.
export async function revueFonctionnementDuJour({ config, ia = iaEquipe(config), now = new Date() } = {}) {
  const jour = now.toISOString().slice(0, 10);
  if (lire(path.join(DOSSIER, 'fonctionnement.json'), []).some((p) => String(p.id).endsWith(jour))) return null;
  const effectif = lireEffectif();
  const lignes = await passerRevueFonctionnement({ effectif, ia, now });
  ecrireEffectif(effectif);
  appendFileSync(path.join(DOSSIER, 'journal.md'), `\n${lignes.map((l) => l.replace(/^## /, `### ${jour} · `)).join('\n')}\n`);
  return lignes;
}

// Réunions extraordinaires (directeur, 11/12/2026 : « le comité est indépendant ; c'est censé être une vraie entreprise ; ce n'est pas
// normal qu'il n'ait pas déjà fait des réunions pour voir tout ce qu'il fallait mettre en place, modifier et améliorer ») :
// equipe/convocations.json. Une convocation due est tenue au passage suivant du robot (réunion complète : propositions, planning,
// site, fonctionnement, questions, sources, ressources humaines). Le comité se convoque aussi lui-même (convoquer).
const F_CONVOCATIONS = path.join(DOSSIER, 'convocations.json');
// Réunion d'amélioration régulière, tenue par le comité de lui-même (directeur, 11/12/2026 : « la réunion extraordinaire, c'est au
// comité de la faire régulièrement pour tout améliorer ») : chaque jeudi (le lundi a déjà la réunion de la semaine), une fois.
export const ORDRE_DU_JOUR_AMELIORATION = [
  'Fonctionnement : horaires du robot, moment du comité, retards et échecs ; ce qu\'il faut mettre en place, modifier ou supprimer',
  'Formats et planning : ce qui marche le mieux d\'après les résultats réels, idées meilleures, ce que fait la concurrence',
  'Site : ce qu\'il faut améliorer, changer ou supprimer',
  'Questions en attente, relecture des soirées et nouvelles sources',
];
export function reunionReguliereDue(now = new Date(), dossier = DOSSIER) {
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
  const jeudi = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short' }).format(now) === 'Thu';
  if (!jeudi || existsSync(path.join(dossier, 'reunions', `${jour}-amelioration.md`))) return null;
  return { id: 'amelioration', le: now.toISOString(), convoque_par: 'le comité (réunion d\'amélioration régulière, chaque jeudi)', motif: 'tout ce qu\'il faut mettre en place, modifier et améliorer', ordre_du_jour: ORDRE_DU_JOUR_AMELIORATION };
}
export const convocationDue = (now = new Date()) => lire(F_CONVOCATIONS, []).find((c) => !c.tenue_le && Date.parse(c.le) <= now.getTime()) || reunionReguliereDue(now);
export function marquerConvocationTenue(id, now = new Date()) {
  const l = lire(F_CONVOCATIONS, []); const c = l.find((x) => x.id === id); if (!c) return;
  c.tenue_le = now.toISOString(); writeFileSync(F_CONVOCATIONS, JSON.stringify(l, null, 1) + '\n');
}
// Veille du 01/01/2027 : les réunions du 24/12 (amélioration), du 28/12 (lundi) et du 31/12 (amélioration) ont été « tenues » sans
// aucun avis (IA indisponible : salle de rédaction vide, revue du planning « absent ») ; le compte rendu marquait pourtant la
// réunion faite et elle n'était jamais reprise. Une réunion sans salle de rédaction ni revue du planning n'est pas tenue.
export function reunionNonTenue(rapport = '') {
  const t = String(rapport || '');
  return /Décision : \*\*absent\*\*/.test(t) && !/^- \*\*(?:Retenue|Refusée)\*\* · /m.test(t);
}
// Réunion non tenue : reprise au passage suivant (une heure plus tard), au plus une fois tous les 3 jours (règles de convoquer).
export function reprendreReunion(rapport, convocation = null, now = new Date()) {
  if (!reunionNonTenue(rapport)) return null;
  return convoquer({ convoque_par: 'Reprise automatique (réunion non tenue faute d\'IA)', le: new Date(now.getTime() + 3600e3).toISOString(), now,
    motif: `${convocation ? `réunion « ${convocation.motif} »` : 'réunion du lundi'} du ${now.toISOString().slice(0, 10)} non tenue (aucun avis : IA indisponible), reprise`,
    ordre_du_jour: convocation?.ordre_du_jour?.length ? convocation.ordre_du_jour : ORDRE_DU_JOUR_AMELIORATION });
}
// Le comité se convoque lui-même : une réunion de suivi le lendemain quand un point de priorité haute est retenu (au plus une
// convocation ouverte, et une tous les 3 jours).
export function convoquer({ motif, ordre_du_jour = [], convoque_par = 'Direction marketing (comité)', le, now = new Date() }) {
  const l = lire(F_CONVOCATIONS, []);
  if (l.some((c) => !c.tenue_le) || l.some((c) => Date.parse(c.cree_le || c.le) > now.getTime() - 3 * 864e5 && c.convoque_par === convoque_par)) return null;
  const c = { id: `reunion-${(le || new Date(now.getTime() + 864e5).toISOString()).slice(0, 10)}`, le: le || new Date(now.getTime() + 864e5).toISOString(), cree_le: now.toISOString(), convoque_par, motif, ordre_du_jour };
  writeFileSync(F_CONVOCATIONS, JSON.stringify([...l, c].slice(-100), null, 1) + '\n');
  return c;
}

// Résumé de la veille concurrentielle pour la salle de rédaction (directeur, 11/12/2026 : « tu es censé voir avec le comité de
// meilleures idées, celles qui fonctionnent le mieux, la concurrence ») : formats, meilleures accroches, repères des comptes comparables.
export function resumeConcurrence({ racine = ROOT } = {}) {
  const t = lire(path.join(racine, 'tendances-auto.json'), null);
  if (!t) return null;
  return {
    maj: t.maj, formats: t.formats,
    meilleures_accroches: (t.accroches || []).slice(0, 12).map((a) => ({ compte: a.compte, format: a.format, accroche: String(a.accroche || '').slice(0, 160) })),
    comptes: Object.fromEntries(Object.entries(t.reperes || {}).sort((a, b) => (b[1].taux_pour_cent ?? -1) - (a[1].taux_pour_cent ?? -1)).slice(0, 15).map(([k, v]) => [k, { abonnes: v.abonnes, posts_par_semaine: v.posts_par_semaine, taux_pour_cent: v.taux_pour_cent, ...(v.likes_masques ? { likes_masques: true } : {}), part_reels: v.part_reels, meilleur: (v.meilleurs || [])[0]?.accroche?.slice(0, 140) }])),
  };
}
