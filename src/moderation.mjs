// Modération des commentaires et des messages (fondateur, 25/12/2026, 22 h 04 : « fais-le toi-même », en réponse à la
// proposition de laisser le robot lire les messages, répondre directement, corriger quand des gens signalent des erreurs sur
// les publications et répondre aux commentaires). Remplace la règle « le directeur répond lui-même pour le moment ».
//   node src/moderation.mjs          (étape du passage horaire automatique du robot Instagram)
//
// À chaque passage :
// 1. Permissions du jeton (debug_token) : s'il en manque, UNE ligne d'avertissement dans le journal de contrôle
//    (contenus/controle-publication.json), jamais d'erreur ; chaque partie qui n'a pas sa permission est sautée.
// 2. Lecture des nouveaux commentaires des posts Instagram des 14 derniers jours et des messages privés Instagram ; si
//    config.facebook.actif, ceux de la page teufy_official (100254999368619, jamais la page en double 100081867996808).
//    État : contenus/moderation.json (chaque message traité une seule fois, jamais deux réponses).
// 3. Classement : question simple, signalement d'erreur, spam, insulte, plainte ou sujet sensible, autre. Les règles sans
//    IA passent d'abord (spam, insulte, plainte, argent, presse, partenariat, données personnelles) ; l'IA classe le reste.
// 4. Effets :
//    - spam ou insulte : commentaire masqué (hide), jamais supprimé ;
//    - plainte, litige, argent, presse, partenariat, données personnelles : AUCUNE réponse, note pour le directeur
//      (equipe/journal.md et contenus/moderation.json, liste « directeur ») ;
//    - signalement d'erreur : la fiche de la soirée est relue contre sa source (src/relecture.mjs). Erreur confirmée = la
//      donnée est corrigée (verdict écrit dans contenus/relecture.json, appliqué au site et à l'agenda par
//      appliquerRelecture) et une réponse donne la bonne info de la source ; source qui ne tranche pas = réponse « on
//      vérifie », sans affirmation ;
//    - question simple : réponse courte tirée uniquement de la fiche de la soirée, avec le lien du site Teufy.
// 5. Semaine de validation (jusqu'au config.moderation.validation_jusqu_au inclus, heure de Paris) : toute réponse passe au
//    comité (journaliste vérificateur, rédaction en chef, direction marketing ; personnages simulés) et ne part que s'il la
//    valide. Ensuite : réponse automatique pour les questions simples et les corrections confirmées, le reste au comité.
// 6. Ton : tutoiement, 2 phrases au plus, pas d'emoji, pas de fausse rareté, pas de promesse, pas de @mention. Messages
//    privés : réponse seulement dans la fenêtre de 24 h de Meta.
// IA : celle du comité (Gemini, puis Claude Haiku en secours), seulement dans les passages automatiques ; JAMAIS Groq
// (directeur, 20/11/2026 : jamais Groq pour les commentaires).
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { relireSoiree, statutSoiree, liensSoiree, cleSoiree, normUrl, jourParis, nuitParis, heureParis, sansAccent } from './relecture.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };

export const PAGE_OFFICIELLE = '100254999368619';
export const PAGES_INTERDITES = ['100081867996808'];
export const PERMISSIONS_MODERATION = ['instagram_manage_comments', 'instagram_manage_messages', 'pages_manage_engagement', 'pages_read_user_content', 'pages_messaging', 'pages_manage_posts'];
// Permissions dont chaque partie a besoin (une partie sans sa permission est sautée, sans erreur).
export const BESOINS = {
  ig_commentaires: ['instagram_manage_comments'],
  ig_messages: ['instagram_manage_messages'],
  fb_commentaires: ['pages_read_user_content', 'pages_manage_engagement'],
  fb_messages: ['pages_messaging'],
};
export const FENETRE_MESSAGES_H = 24;
const SITE = 'https://teufyparty.com/';
const RESEAU_SOCIAL = /^https?:\/\/(?:[a-z0-9-]+\.)*(?:instagram\.com|facebook\.com|fb\.me|tiktok\.com|x\.com|twitter\.com|threads\.net)\//i;
const EMOJI = /(\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{20E3}\u{200D}])/u;

export function configModeration(config = {}) {
  const m = config.moderation || {};
  return { actif: m.actif === true, validation_jusqu_au: m.validation_jusqu_au || '2027-01-01', max: Number(m.max_reponses_passage ?? 10), jours_posts: Number(m.jours_posts ?? 14), max_ia: Number(m.max_messages_ia ?? 30) };
}
/** Semaine de validation en cours ? (jour de Paris ≤ validation_jusqu_au, inclus). */
export const enValidation = (cfg, now = new Date()) => jourParis(now.toISOString()) <= cfg.validation_jusqu_au;

// --- Classement sans IA (prioritaire : les cas sensibles ne dépendent jamais de l'IA) ------------------------------------
const SPAM = /(bitcoin|crypto|forex|trading|investis(sement|sez)|onlyfans|followers? (gratuits?|free)|abonn[ée]s gratuits|buy followers|promote (it|your)|send (us )?(a )?(dm|pic)|check (my|our) (bio|profile|page)|t\.me\/|wa\.me\/|bit\.ly\/|gagne[rz]? \d+ ?(€|euros)|cliquez? sur (le )?lien dans (ma|notre) bio)/i;
// Mots entiers, accents compris (\b de JavaScript coupe « débité » ou « réservé » au mauvais endroit).
const mots = (src) => new RegExp(`(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`, 'iu');
const INSULTE = mots(String.raw`(?:connard|connasse|conne|salope|salaud|pute|putain de (bot|page|compte)|encul[ée]s?|fdp|ntm|nique (ta|ton|vos|votre)|b[aâ]tard|abruti|d[ée]bile|cr[ée]tin|ta gueule|tg|bouffon|sale (arabe|noir|juif|blanc|pd)|pd|tapette|negro|bougnoule)s?`);
const SENSIBLE = [
  ['litige', mots(String.raw`rembours\p{L}*|arnaqu\p{L}*|escroc\p{L}*|plainte|porter plainte|avocat|justice|tribunal|litige|mise en demeure|police|gendarmerie`)],
  ['argent', mots(String.raw`argent|paiement|pay[ée]s?|d[ée]bit[ée]s?|factur\p{L}*|carte bancaire|iban|virement|frais de service|double paiement`)],
  ['securite', mots(String.raw`agress\p{L}*|harc[eè]l\p{L}*|bless[ée]s?|malaise|drogu[ée]s?|violence|vol[ée]s?|menace\p{L}*`)],
  ['presse', mots(String.raw`journaliste|presse|m[ée]dia|interview|reportage|r[ée]daction de|article sur vous`)],
  ['partenariat', mots(String.raw`partenariat|partenaire|collab\p{L}*|sponsor\p{L}*|placement de produit|ambassadeur|devis|tarif pour (une|un) (post|story)|mettre en avant (ma|notre) soir[ée]e`)],
  ['donnees', mots(String.raw`rgpd|cnil|donn[ée]es personnelles|mes donn[ée]es|supprim\p{L}* mes|effac\p{L}* mes|droit (à|a) l'image|retir\p{L}* (la|ma|cette|une) (photo|vid[ée]o)|photo de moi|vid[ée]o de moi|mineure?s?`)],
  ['plainte', mots(String.raw`honteux|honte|inadmissible|scandale|d[ée]gueulasse|nul(le)? (à chier)?|plus jamais|je vais (signaler|porter)`)],
];
export function classerSansIA(texte = '') {
  const t = String(texte || '');
  if (SPAM.test(t)) return { categorie: 'spam', motif: 'règle anti-spam' };
  if (INSULTE.test(t)) return { categorie: 'insulte', motif: 'insulte ou propos haineux' };
  for (const [sujet, re] of SENSIBLE) if (re.test(t)) return { categorie: 'plainte', sujet, motif: `sujet sensible (${sujet}) : jamais de réponse automatique` };
  return null;
}
const SIGNALEMENT = /(erreur|faux|fausse|c'est pas (le|la|à|a)|ce n'est pas (le|la|à)|c pas (le|la)|mauvais(e)? (date|heure|lieu|prix|adresse)|annul[ée]e?|report[ée]e?|vous vous [eê]tes tromp|tu t'es tromp|plut[oô]t (le|à|a)|c'est (le|à) .* pas|corrige)/i;
const QUESTION = /(\?|c'est (quand|où|ou|combien)|quelle heure|quel prix|combien|o[uù] (ça|ca|est-ce)|lien|billet|places?|entr[ée]e)/i;
const CHAMP = [['annulation', /annul|report/i], ['date', /\b(date|jour|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|\d{1,2}\/\d{1,2}|demain|ce soir)\b/i], ['heure', /\b(heure|horaire|\d{1,2} ?h\b|\d{1,2}h\d{2}|minuit|ouvre|commence)\b/i], ['prix', /\b(prix|€|euros?|gratuit|payant|tarif|combien)\b/i], ['lieu', /\b(lieu|adresse|o[uù]|salle|club|ville)\b/i], ['billetterie', /\b(lien|billet|billetterie|places?|r[ée]serv\w*)\b/i], ['styles', /\b(style|musique|techno|house|rap|afro|reggaeton|dj)\b/i]];
/** Classement de secours sans IA (l'IA indisponible ne doit jamais faire répondre à côté) : question, signalement ou autre. */
export function classerParRegles(texte = '') {
  const r = classerSansIA(texte); if (r) return r;
  const champ = CHAMP.find(([, re]) => re.test(texte))?.[0] || '';
  if (SIGNALEMENT.test(texte)) return { categorie: 'signalement', champ };
  if (QUESTION.test(texte)) return { categorie: 'question', champ };
  return { categorie: 'autre', champ: '' };
}

// --- Fiches des soirées ---------------------------------------------------------------------------------------------------
const slug = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');
/** Lien du site Teufy pour une soirée : sa fiche si elle existe dans le site construit, sinon l'accueil. */
export function lienSite(e = {}, { racine = ROOT } = {}) {
  for (const j of [jourParis(e.start), nuitParis(e.start)].filter(Boolean)) {
    const id = `${slug(e.name || '')}-${j}`;
    if (e.name && existsSync(path.join(racine, 'soiree', id, 'index.html'))) return `${SITE}soiree/${id}/`;
  }
  return SITE;
}
/** Fiches des soirées d'un post (historique : liste d'adresses), retrouvées dans l'agenda. */
export function fichesDuPost(h = {}, agenda = []) {
  const urls = new Set([...(h.soirees || []), ...((h.publication?.soirees || []).map((s) => s?.url))].filter(Boolean).map(normUrl));
  if (!urls.size) return [];
  return agenda.filter((e) => liensSoiree(e).some((u) => urls.has(normUrl(u))));
}
/** Soirées de l'agenda citées par leur nom dans un message (messages privés : pas de post pour situer). */
export function fichesCitees(texte = '', agenda = [], now = new Date()) {
  const t = sansAccent(texte);
  const mots = (n) => sansAccent(n).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  return agenda.filter((e) => { const ms = mots(e.name || ''); const tt = Date.parse(e.start); return ms.length && tt > now - 6 * 3600e3 && tt < now.getTime() + 30 * 864e5 && ms.filter((w) => t.includes(w)).length >= Math.min(2, ms.length); }).slice(0, 5);
}
const JOUR_LONG = (iso) => { try { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso)); } catch { return ''; } };
const JOUR_ISO_LONG = (j) => JOUR_LONG(`${j}T12:00:00+01:00`);
const heureFr = (h) => (h ? h.replace(':', ' h ').replace(/ h 00$/, ' h') : '');
/** Ce que dit la fiche, en clair (seule matière autorisée pour une réponse). */
export function resumeFiche(e = {}) {
  const h = heureParis(e.start);
  const heure = h && h !== '00:00' && h !== '23:59' && e.heure_inconnue !== true ? h : '';
  // Début entre minuit et 6 h : la soirée est celle de la veille (même règle que le comité, 17/12/2026).
  const nuit = nuitParis(e.start), jour = jourParis(e.start);
  const quand = heure && nuit !== jour ? `${JOUR_ISO_LONG(nuit)} (début ${JOUR_LONG(e.start)} à ${heureFr(heure)})` : `${JOUR_LONG(e.start)}${heure ? ` à ${heureFr(heure)}` : ''}`;
  const prix = typeof e.price === 'number' ? (e.price === 0 ? 'gratuit' : `${String(e.price).replace('.', ',')} €`) : '';
  const lieu = [e.venue, e.city].filter(Boolean).join(', ');
  const billetterie = liensSoiree(e).find((u) => !RESEAU_SOCIAL.test(u)) || '';
  return { nom: e.name || '', quand, jour: nuit || jour, heure, lieu, prix, billetterie, styles: Array.isArray(e.tags) ? e.tags.slice(0, 4) : [] };
}

// --- Règles de ton ---------------------------------------------------------------------------------------------------------
const RARETE = /(plus que \d|derni[eè]res? places|bient[oô]t complet|presque complet|quasi complet|d[ée]p[eê]che[- ]toi|fonce avant|vite avant|sold.?out|places limit[ée]es)/i;
const PROMESSE = /\b(promis|promets|promet|garanti\w*|on t'assure|je t'assure|sans faute|c'est s[uû]r que|tu vas forc[ée]ment|rembours\w*)\b/i;
const VOUVOIEMENT = /\b(vous|votre|vos)\b/i;
const phrases = (t) => String(t).split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
/** Écarts d'une réponse aux règles de ton et de faits. `autorise` = textes d'où peuvent venir les nombres (fiche, source). */
export function ecartsReponse(texte, { autorise = '', lien = true } = {}) {
  const t = String(texte || '').trim(), pb = [];
  if (!t) return ['réponse vide'];
  if (t.length > 300) pb.push('plus de 300 caractères');
  if (phrases(t).length > 2) pb.push('plus de 2 phrases');
  if (EMOJI.test(t)) pb.push('emoji');
  if (RARETE.test(t)) pb.push('fausse rareté');
  if (PROMESSE.test(t)) pb.push('promesse');
  if (/(^|[^\w.])@[A-Za-z0-9._]{2,}/.test(t)) pb.push('mention @ (aucun tag dans une réponse)');
  if (/#[\p{L}\p{N}_]{2,}/u.test(t)) pb.push('hashtag');
  if (VOUVOIEMENT.test(t)) pb.push('vouvoiement (Teufy tutoie)');
  if (lien && !/teufyparty\.com/.test(t)) pb.push('lien du site Teufy absent');
  const permis = new Set(String(autorise).match(/\d+/g) || []);
  const ajoutes = (t.replace(/https?:\/\/\S+/g, '').match(/\d+/g) || []).filter((n) => !permis.has(n));
  if (ajoutes.length) pb.push(`nombre absent de la fiche : ${[...new Set(ajoutes)].join(', ')}`);
  return pb;
}
const texteAutorise = (r, lien) => [r.nom, r.quand, r.lieu, r.prix, r.heure, r.jour, lien].join(' ');

/** Réponse à une question simple, écrite seulement avec la fiche (repli quand l'IA échoue ou sort des règles). */
export function reponseQuestion(e, champ = '', { racine = ROOT } = {}) {
  const r = resumeFiche(e), lien = lienSite(e, { racine });
  if (!r.nom) return null;
  let a;
  if (champ === 'prix') a = r.prix ? `Pour ${r.nom}, le prix indiqué sur la fiche est ${r.prix}.` : null;
  else if (champ === 'heure') a = r.heure ? `${r.nom}, c'est ${r.quand}.` : null;
  else if (champ === 'lieu') a = r.lieu ? `${r.nom}, c'est à ${r.lieu}, ${r.quand}.` : null;
  else if (champ === 'billetterie') a = `${r.nom}, ${r.quand}${r.lieu ? ` à ${r.lieu}` : ''}.`;
  else a = `${r.nom}, c'est ${r.quand}${r.lieu ? ` à ${r.lieu}` : ''}.`;
  if (!a) return null; // la fiche ne donne pas l'info : on ne devine rien
  return `${a} Toutes les infos et la billetterie sur ${lien}`;
}

// --- Vérification d'un signalement contre la source -------------------------------------------------------------------------
async function lirePageSource(url, { lireHtml, robots }) {
  if (!url) return { illisible: 'aucune source' };
  if (RESEAU_SOCIAL.test(url)) return { illisible: 'réseau social : lecture sans compte impossible (jamais contournée)' };
  const r = await robots(url); if (!r.ok) return { illisible: r.raison };
  try { return { html: await lireHtml(url) }; } catch (err) { return { illisible: `source refusée ou illisible (${String(err.message || err).slice(0, 80)})` }; }
}
/** { issue: 'confirmee' | 'exacte' | 'a_verifier', champs, verdicts, details, url, raison? } */
export async function verifierSignalement(e, champ, deps) {
  if (!e) return { issue: 'a_verifier', raison: 'soirée non identifiée' };
  if (champ === 'annulation') return { issue: 'a_verifier', raison: 'annulation ou report : la source ne permet pas de trancher automatiquement' };
  const url = liensSoiree(e).find((u) => !RESEAU_SOCIAL.test(u)) || liensSoiree(e)[0];
  const p = await lirePageSource(url, deps);
  if (p.illisible) return { issue: 'a_verifier', raison: p.illisible, url };
  const r = relireSoiree(e, p.html, url);
  const vus = champ && r.verdicts[champ] ? [champ] : Object.keys(r.verdicts);
  const contredits = vus.filter((c) => r.verdicts[c] === 'contredit');
  if (contredits.length) return { issue: 'confirmee', champs: contredits, verdicts: r.verdicts, details: r.details, url, fiche_trouvee: r.fiche_trouvee };
  if (champ && r.verdicts[champ] === 'confirme') return { issue: 'exacte', champs: [champ], verdicts: r.verdicts, details: r.details, url };
  return { issue: 'a_verifier', raison: 'la source ne confirme ni ne contredit', verdicts: r.verdicts, url };
}
/** Correction confirmée : verdict de la source écrit dans contenus/relecture.json (appliqué au site et à l'agenda). */
export function appliquerCorrection(doc, e, v, m, now = new Date()) {
  doc.soirees ||= {};
  const k = cleSoiree(v.url, e.start);
  doc.soirees[k] = { nom: e.name, jour: nuitParis(e.start), url: v.url, lieu: [e.venue, e.city].filter(Boolean).join(', '), relu_le: now.toISOString(),
    relecteur: `Modération (signalement de ${m.auteur ? `@${m.auteur}` : 'un abonné'} sur ${m.plateforme})`, relecteur_id: null, manquants: doc.soirees[k]?.manquants || [],
    statut: statutSoiree(v.verdicts), verdicts: v.verdicts, details: v.details, fiche_trouvee: v.fiche_trouvee, signalement: { cle: m.cle, texte: m.texte.slice(0, 300) } };
  return k;
}
const SOURCE_DIT = {
  date: (d) => (d?.source ? `la page officielle annonce la soirée le ${JOUR_ISO_LONG(d.source)}` : ''),
  heure: (d) => (d?.source ? `la page officielle annonce le début à ${heureFr(d.source)}` : ''),
  prix: (d) => (typeof d?.source === 'number' ? `la page officielle indique ${String(d.source).replace('.', ',')} €` : ''),
  lieu: (d) => (d?.source ? `la page officielle annonce la soirée à ${d.source}` : ''),
  styles: () => 'les styles affichés ne figurent pas sur la page officielle',
};
export function reponseSignalement(e, v, { racine = ROOT } = {}) {
  const lien = e ? lienSite(e, { racine }) : SITE;
  if (v.issue === 'confirmee') {
    const c = v.champs.find((x) => SOURCE_DIT[x]?.(v.details?.[x])) || v.champs[0];
    const dit = SOURCE_DIT[c]?.(v.details?.[c]) || 'la page officielle dit autre chose que notre fiche';
    return { texte: `Merci, tu as raison : ${dit}. On corrige la fiche sur ${lien}`, autorise: `${JSON.stringify(v.details || {})} ${JOUR_ISO_LONG(v.details?.date?.source || '')} ${lien}` };
  }
  if (v.issue === 'exacte') {
    const r = resumeFiche(e), c = v.champs[0];
    const fait = c === 'prix' ? `le prix indiqué est ${r.prix}` : c === 'heure' ? `le début est à ${heureFr(r.heure)}` : c === 'lieu' ? `c'est bien à ${r.lieu}` : `c'est bien ${r.quand}`;
    return { texte: `On a revérifié sur la page officielle de ${r.nom} : ${fait}. Si tu as une autre source, envoie-la en message et on regarde.`, autorise: `${texteAutorise(r, lien)}` };
  }
  return { texte: "Merci pour le signalement, on vérifie auprès de la source officielle et on corrige si besoin.", autorise: '' };
}

// --- IA (Gemini, puis Claude Haiku en secours ; jamais Groq) -----------------------------------------------------------------
export function iaModeration(config = {}, { llm = null } = {}) {
  const sansGroqConfig = (c) => ({ ...c, llm: { ...(c.llm || {}), groq: false } });
  return async (_id, { system, prompt, schema }) => {
    const L = llm || await import('./llm.mjs');
    const { configSecoursComite } = await import('./equipe-robot.mjs');
    const secours = configSecoursComite(config);
    try { return await L.json({ config: sansGroqConfig(config), system, prompt, schema, nom: 'moderation', gratuit: true, sansGroq: true }); }
    catch (err) { if (!secours) throw err; }
    return L.json({ config: sansGroqConfig(secours), system, prompt, schema, nom: 'moderation', gratuit: true, sansGroq: true });
  };
}
const SCHEMA_CLASSEMENT = { type: 'object', additionalProperties: false, required: ['messages'], properties: { messages: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'categorie', 'soiree', 'champ', 'reponse'], properties: {
  id: { type: 'string' },
  categorie: { type: 'string', enum: ['question', 'signalement', 'spam', 'insulte', 'plainte', 'autre'] },
  soiree: { type: 'integer', description: 'Numéro (n) de la soirée concernée dans « soirees », 0 si aucune ou si on ne sait pas.' },
  champ: { type: 'string', enum: ['date', 'heure', 'lieu', 'prix', 'billetterie', 'styles', 'annulation', 'general', ''] },
  reponse: { type: 'string', description: 'Pour une question seulement : réponse de 2 phrases au plus, tutoiement, sans emoji, sans @, avec le lien donné ; vide sinon.' },
} } } } };
const SYSTEME_CLASSEMENT = `Tu tries les commentaires et messages reçus par Teufy (agenda des soirées de la Côte d'Azur, compte @teufy_official, site teufyparty.com).
Catégories : « question » (date, heure, lieu, prix, lien de billetterie d'une soirée), « signalement » (quelqu'un dit qu'une info publiée est fausse : date, heure, lieu, prix, style, soirée annulée), « spam », « insulte », « plainte » (plainte, litige, argent, remboursement, presse, partenariat, données personnelles, sécurité : aucune réponse automatique), « autre » (compliment, tag d'un ami, avis, blague : pas de réponse).
Pour une question, écris la réponse UNIQUEMENT avec les champs de la fiche de la soirée (nom, quand, lieu, prix) et termine par le lien donné. N'invente jamais une date, une heure, un prix, un lieu, une règle d'entrée. Si la fiche ne donne pas l'info demandée, reponse vide.
Ton : tutoiement, 2 phrases au plus, pas d'emoji, pas de hashtag, aucune mention @, pas de promesse, pas de fausse rareté, jamais dire que tu es une IA. Réponds en français.`;

// --- Comité des réponses (même circuit que les posts : journaliste, rédaction en chef, direction marketing) -------------------
const SCHEMA_LOT = { type: 'object', additionalProperties: false, required: ['avis'], properties: { avis: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'decision', 'motif'], properties: {
  id: { type: 'string' }, decision: { type: 'string', enum: ['valide', 'refuse'] }, motif: { type: 'string' } } } } } };
export async function comiteReponses(liste, { effectif, ia, now = new Date(), dossierEquipe = path.join(ROOT, 'equipe'), ecrire = true } = {}) {
  const { composerComite, archiverComite, ecrireEffectif } = await import('./equipe.mjs');
  const c = composerComite(effectif, { type: 'reponse' }, `moderation|${now.toISOString().slice(0, 13)}`);
  const out = new Map();
  if (!liste.length) return out;
  if (!c.decideur || !c.redac || !c.verificateur) { for (const r of liste) out.set(r.cle, { decision: 'absent', motif: 'comité incomplet' }); return out; }
  const dossier = JSON.stringify(liste.map((r) => ({ id: r.cle, reseau: r.plateforme, type: r.canal, message_recu: r.texte, classement: r.categorie, reponse_proposee: r.reponse, fiche_de_la_soiree: r.fiche || null, verification_source: r.verification || null })), null, 1);
  const sys = (m) => `Tu joues ${m.nom}, ${m.poste} de l'équipe marketing de Teufy (personnage simulé). Personnalité : ${m.personnalite || ''}. Tu relis les réponses que le robot veut envoyer aux commentaires et messages. Règles du directeur : rien d'inventé (chaque fait vient de la fiche de la soirée ou de sa source), tutoiement, 2 phrases au plus, pas d'emoji, pas de fausse rareté, pas de promesse, aucun compte tagué, jamais de réponse à une plainte, un litige, l'argent, la presse, un partenariat ou des données personnelles. Réponds en français, sans emoji.`;
  const demander = async (m, consigne) => { try { const r = await ia(m.id, { system: sys(m), prompt: `Réponses proposées :\n${dossier}\n\n${consigne}\nUn avis par id (même id).`, schema: SCHEMA_LOT }); return new Map((r.avis || []).map((a) => [a.id, a])); } catch (err) { return { erreur: String(err.message || err).slice(0, 160) }; } };
  const faits = await demander(c.verificateur, 'Vérifie chaque réponse comme un journaliste : chaque date, heure, lieu, prix et nom doit figurer dans fiche_de_la_soiree ou verification_source. « refuse » si un fait manque ou est faux, ou si le message reçu est une plainte ou un sujet sensible.');
  const redac = await demander(c.redac, 'Tu es la rédaction en chef, responsable de l\'exactitude et du ton. « refuse » seulement pour un fait non sourcé, un ton contraire aux règles ou un message qui ne devait pas recevoir de réponse ; sinon « valide ».');
  const finale = await demander(c.decideur, 'Tu es la direction marketing et tu décides. Sois logique : tu ne refuses que pour une raison bloquante (fait faux ou absent de la fiche, règle du directeur enfreinte, réponse qui nuirait à Teufy). Une question de goût n\'est pas un refus.');
  for (const r of liste) {
    const a = [faits, redac, finale].map((x) => (x.erreur ? null : x.get(r.cle)));
    let d;
    if (a.some((x) => !x)) d = { decision: 'absent', motif: 'comité impossible à réunir (IA indisponible ou avis manquant)' };
    else if (a.every((x) => x.decision === 'valide')) d = { decision: 'valide', motif: a[2].motif };
    else d = { decision: 'refuse', motif: a.filter((x) => x.decision !== 'valide').map((x) => x.motif).join(' ; ').slice(0, 400) };
    out.set(r.cle, { ...d, le: now.toISOString(), avis: { journaliste: a[0], redaction: a[1], direction: a[2] } });
  }
  const p = { id: `moderation-${now.toISOString().slice(11, 16).replace(':', '')}`, titre: 'Réponses aux commentaires et messages', type: 'moderation', date: now.toISOString().slice(0, 10), legende: liste.map((r) => `${r.cle} : ${r.reponse}`).join('\n') };
  const bilan = { decision: [...out.values()].every((d) => d.decision === 'valide') ? 'valide' : 'mixte', le: now.toISOString(), reponses: Object.fromEntries(out), comite: { decideur: c.decideur.id, redac: c.redac.id, verificateur: c.verificateur.id } };
  const f = archiverComite(p, bilan, { effectif, dossier: dossierEquipe, ecrire });
  if (ecrire) {
    ecrireEffectif(effectif, path.join(dossierEquipe, 'effectif.json'));
    const v = [...out.values()], n = (k) => v.filter((d) => d.decision === k).length;
    appendFileSync(path.join(dossierEquipe, 'journal.md'), `- ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC · comité des réponses (modération, avis simulés) : ${liste.length} réponse(s), validées ${n('valide')}, refusées ${n('refuse')}, comité absent ${n('absent')} · ${path.relative(path.dirname(dossierEquipe), f)}\n`);
  }
  return out;
}

// --- API Meta ----------------------------------------------------------------------------------------------------------------
async function graph(method, chemin, params, token, f) {
  const { VERSION } = await import('./instagram.mjs');
  const url = new URL(`https://graph.facebook.com/${process.env.FB_API_VERSION || VERSION}/${chemin}`);
  const body = new URLSearchParams({ ...params, access_token: token });
  let res;
  if (method === 'GET') { for (const [k, v] of body) url.searchParams.set(k, v); res = await f(url, { signal: AbortSignal.timeout(60000) }); }
  else res = await f(url, { method, body, signal: AbortSignal.timeout(60000) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const e = json.error || {};
    const err = new Error(`Meta ${chemin.replace(/\?.*/, '')} : ${e.message || res.status} (code ${e.code ?? '?'})`);
    err.permission = /permission|scope/i.test(e.message || '') || [10, 200, 210, 230].includes(e.code);
    err.fenetre = e.code === 10 && e.error_subcode === 2018278 || /outside of allowed window|24 hour/i.test(e.message || '');
    throw err;
  }
  return json;
}
/** Permissions du jeton : { scopes (null si illisibles), manquantes }. Ne lève jamais. */
export async function permissionsJeton(token, f) {
  try {
    const d = (await graph('GET', 'debug_token', { input_token: token }, token, f)).data || {};
    const scopes = Array.isArray(d.scopes) ? d.scopes : null;
    return { scopes, manquantes: scopes ? PERMISSIONS_MODERATION.filter((p) => !scopes.includes(p)) : [] };
  } catch (err) { return { scopes: null, manquantes: [], illisible: err.message.slice(0, 120) }; }
}
const peut = (perm, partie) => !perm.scopes || BESOINS[partie].every((p) => perm.scopes.includes(p));

async function lireInstagram({ ig, hist, cfg, f, now, moi }) {
  const out = [];
  const recents = hist.filter((h) => h.media && !h.supprime && now - new Date(h.le || h.date) < cfg.jours_posts * 864e5).slice(-20);
  for (const h of recents) {
    const j = await graph('GET', `${h.media}/comments`, { fields: 'id,text,username,timestamp,hidden,replies{id,username,text}', limit: '50' }, ig.token, f);
    for (const c of j.data || []) {
      if ((c.username || '').toLowerCase() === moi) continue;
      const dejaRepondu = (c.replies?.data || []).some((r) => (r.username || '').toLowerCase() === moi);
      out.push({ cle: `instagram:${c.id}`, id: c.id, plateforme: 'instagram', canal: 'commentaire', auteur: c.username || '', texte: String(c.text || '').slice(0, 800), le: c.timestamp, post: h.id, post_lien: h.lien, h, deja_repondu: dejaRepondu, masque: c.hidden === true });
    }
  }
  return out;
}
async function lireMessages({ page, plateforme, f, now, moiIds }) {
  const out = [];
  const j = await graph('GET', `${page.id}/conversations`, { ...(plateforme === 'instagram' ? { platform: 'instagram' } : {}), fields: 'id,updated_time,messages.limit(5){id,message,from,created_time}', limit: '25' }, page.token, f);
  for (const conv of j.data || []) {
    const msgs = (conv.messages?.data || []).slice().sort((a, b) => Date.parse(b.created_time) - Date.parse(a.created_time));
    const dernier = msgs[0];
    if (!dernier || moiIds.has(String(dernier.from?.id)) || !dernier.message) continue; // on a déjà répondu en dernier
    out.push({ cle: `${plateforme}:${dernier.id}`, id: dernier.id, plateforme, canal: 'message', auteur: dernier.from?.username || dernier.from?.name || '', expediteur: String(dernier.from?.id || ''), texte: String(dernier.message).slice(0, 800), le: dernier.created_time, conversation: conv.id });
  }
  return out;
}
async function lireFacebook({ page, cfg, f, now }) {
  const out = [];
  const posts = (await graph('GET', `${page.id}/published_posts`, { fields: 'id,created_time,permalink_url', limit: '15' }, page.token, f)).data || [];
  for (const p of posts.filter((x) => now - Date.parse(x.created_time) < cfg.jours_posts * 864e5)) {
    const j = await graph('GET', `${p.id}/comments`, { fields: 'id,message,from{id,name},created_time,is_hidden,comments{from{id}}', limit: '50' }, page.token, f);
    for (const c of j.data || []) {
      if (String(c.from?.id) === page.id) continue;
      out.push({ cle: `facebook:${c.id}`, id: c.id, plateforme: 'facebook', canal: 'commentaire', auteur: c.from?.name || '', texte: String(c.message || '').slice(0, 800), le: c.created_time, post: p.id, post_lien: p.permalink_url, deja_repondu: (c.comments?.data || []).some((r) => String(r.from?.id) === page.id), masque: c.is_hidden === true });
    }
  }
  return out;
}
async function jetonPage(pageId, token, f) {
  if (PAGES_INTERDITES.includes(pageId)) throw new Error(`page ${pageId} refusée (page en double vide)`);
  const p = await graph('GET', pageId, { fields: 'id,access_token' }, token, f);
  if (String(p.id) !== pageId || !p.access_token) throw Object.assign(new Error(`pas de jeton pour la page ${pageId}`), { permission: true });
  return { id: pageId, token: p.access_token };
}
async function envoyer(m, texte, { ig, page, f }) {
  if (m.canal === 'message') return graph('POST', `${page.id}/messages`, { recipient: JSON.stringify({ id: m.expediteur }), message: JSON.stringify({ text: texte }), messaging_type: 'RESPONSE' }, page.token, f);
  if (m.plateforme === 'instagram') return graph('POST', `${m.id}/replies`, { message: texte }, ig.token, f);
  return graph('POST', `${m.id}/comments`, { message: texte }, page.token, f);
}
async function masquer(m, { ig, page, f }) {
  if (m.plateforme === 'instagram') return graph('POST', m.id, { hide: 'true' }, ig.token, f);
  return graph('POST', m.id, { is_hidden: 'true' }, page.token, f);
}

// --- Passage -------------------------------------------------------------------------------------------------------------------
export function lireEtat(f) {
  return lire(f, { _note: "Modération des commentaires et messages (src/moderation.mjs, fondateur 25/12/2026 : « fais-le toi-même »). Clé : <réseau>:<id>. Statuts : repondu, masque, au_directeur, en_attente_comite, refuse_comite, sans_reponse, fenetre_expiree, a_reessayer. Un message n'est traité qu'une fois. « directeur » : messages qui attendent le directeur (aucune réponse automatique).", messages: {}, directeur: [] });
}
const dansFenetre = (m, now) => m.canal !== 'message' || now - Date.parse(m.le) < FENETRE_MESSAGES_H * 3600e3;

/**
 * Un passage de modération. Tout est injectable pour les tests (fetch, ia, lireHtml, robots, agenda, hist, now, racine).
 * Ne lève jamais : rend { ligne (avertissement de permissions ou null), bilan, etat }.
 */
export async function passerModeration({ config = lire(path.join(ROOT, 'config.json'), {}), env = process.env, now = new Date(), racine = ROOT, fetch: f = globalThis.fetch,
  ia = iaModeration(config), lireHtml, robots, agenda, hist, effectif, ecrire = true, log = console.log } = {}) {
  const cfg = configModeration(config);
  const F = path.join(racine, 'contenus', 'moderation.json');
  const etat = lireEtat(F); etat.messages ||= {}; etat.directeur ||= [];
  const bilan = { lus: 0, nouveaux: 0, repondu: 0, masque: 0, au_directeur: 0, comite: 0, corrige: 0, en_attente: 0 };
  const fin = (ligne) => {
    etat.dernier_passage = now.toISOString(); etat.bilan = bilan; etat.avertissement = ligne || null;
    const cles = Object.keys(etat.messages); for (const k of cles.slice(0, Math.max(0, cles.length - 3000))) delete etat.messages[k];
    etat.directeur = etat.directeur.slice(-200);
    if (ecrire) { mkdirSync(path.dirname(F), { recursive: true }); writeFileSync(F, JSON.stringify(etat, null, 1) + '\n'); ligneControle(racine, now, ligne || null); }
    return { ligne: ligne || null, bilan, etat };
  };
  if (!cfg.actif) return fin(null);
  const token = String(env.IG_ACCESS_TOKEN || '').trim(), user = String(env.IG_USER_ID || '').trim();
  if (!token || !user) return fin('Modération : pas de jeton Instagram (IG_ACCESS_TOKEN, IG_USER_ID), rien de lu.');
  const ig = { token, user };
  const perm = await permissionsJeton(token, f);
  const avert = [];
  if (perm.manquantes.length) avert.push(`permission(s) manquante(s) sur le jeton de teufy-bot : ${perm.manquantes.join(', ')}`);
  const fbActif = config.facebook?.actif === true;
  const pageId = String(config.facebook?.page_id || PAGE_OFFICIELLE).trim();
  let page = null;
  const besoinPage = peut(perm, 'ig_messages') || (fbActif && (peut(perm, 'fb_commentaires') || peut(perm, 'fb_messages')));
  if (besoinPage) { try { page = await jetonPage(pageId, String(env.FACEBOOK_PAGE_TOKEN || token).trim(), f); } catch (err) { avert.push(`page ${pageId} inaccessible (${err.message.slice(0, 100)})`); } }

  // 1. Lecture.
  let recus = [];
  const essai = async (partie, fn) => {
    if (!peut(perm, partie)) return;
    try { recus.push(...await fn()); }
    catch (err) { avert.push(err.permission ? `${partie} : permission refusée par Meta (${err.message.slice(0, 80)})` : `${partie} illisible (${err.message.slice(0, 80)})`); }
  };
  let moi = '';
  const histo = hist || lire(path.join(racine, 'historique.json'), []);
  if (peut(perm, 'ig_commentaires')) { try { moi = String((await graph('GET', user, { fields: 'username' }, token, f)).username || '').toLowerCase(); } catch { /* nom illisible : nos réponses repérées par l'état */ } }
  await essai('ig_commentaires', () => lireInstagram({ ig, hist: histo, cfg, f, now, moi }));
  if (page) await essai('ig_messages', () => lireMessages({ page, plateforme: 'instagram', f, now, moiIds: new Set([user, page.id]) }));
  if (page && fbActif) {
    await essai('fb_commentaires', () => lireFacebook({ page, cfg, f, now }));
    await essai('fb_messages', () => lireMessages({ page, plateforme: 'facebook', f, now, moiIds: new Set([page.id]) }));
  }
  bilan.lus = recus.length;

  // 2. Nouveaux messages seulement (jamais deux traitements, jamais deux réponses).
  const nouveaux = recus.filter((m) => { const e = etat.messages[m.cle]; if (m.deja_repondu && !e) { etat.messages[m.cle] = { statut: 'deja_repondu', le: now.toISOString() }; return false; } return !e || (e.statut === 'a_reessayer' && (e.tentatives || 0) < 3); });
  bilan.nouveaux = nouveaux.length;
  const ag = agenda || (nouveaux.length ? await (await import('./relecture.mjs')).agendaLocal(racine) : []);
  const noter = (m, x) => { etat.messages[m.cle] = { ...(etat.messages[m.cle] || {}), reseau: m.plateforme, type: m.canal, id: m.id, auteur: m.auteur, texte: m.texte, recu_le: m.le, post: m.post || undefined, ...(m.canal === 'message' ? { expediteur: m.expediteur, conversation: m.conversation } : {}), traite_le: now.toISOString(), ...x }; return etat.messages[m.cle]; };
  const auDirecteur = (m, raison) => {
    noter(m, { statut: 'au_directeur', categorie: 'plainte', raison });
    etat.directeur.push({ cle: m.cle, reseau: m.plateforme, type: m.canal, auteur: m.auteur, texte: m.texte, post: m.post_lien || m.post || null, recu_le: m.le, raison, le: now.toISOString() });
    if (ecrire) { mkdirSync(path.join(racine, 'equipe'), { recursive: true }); appendFileSync(path.join(racine, 'equipe', 'journal.md'), `- ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC · **modération, pour le directeur** (${m.plateforme}, ${m.canal}${m.auteur ? `, ${m.auteur}` : ''}) : « ${m.texte.replace(/\s+/g, ' ').slice(0, 200)} » · ${raison} · aucune réponse automatique\n`); }
    bilan.au_directeur++;
  };

  // 3. Classement : règles d'abord (cas sensibles), IA pour le reste, règles en secours.
  const fichesDe = (m) => (m.h ? fichesDuPost(m.h, ag) : fichesCitees(m.texte, ag, now));
  const aIA = [];
  for (const m of nouveaux) {
    const r = classerSansIA(m.texte);
    if (r) m.classe = r; else aIA.push(m);
  }
  if (aIA.length) {
    const lot = aIA.slice(0, cfg.max_ia);
    const soireesDe = new Map(lot.map((m) => [m.cle, fichesDe(m)]));
    try {
      const prompt = JSON.stringify(lot.map((m) => ({ id: m.cle, reseau: m.plateforme, type: m.canal, texte: m.texte, soirees: soireesDe.get(m.cle).map((e, i) => ({ n: i + 1, ...resumeFiche(e), lien: lienSite(e, { racine }) })) })), null, 1);
      const res = await ia('moderation', { system: SYSTEME_CLASSEMENT, prompt: `Messages reçus (avec les fiches des soirées du post ou citées) :\n${prompt}\n\nUn élément par message (même id).`, schema: SCHEMA_CLASSEMENT });
      const par = new Map((res.messages || []).map((x) => [x.id, x]));
      for (const m of lot) { const x = par.get(m.cle); if (x) m.classe = { categorie: x.categorie, champ: x.champ === 'general' ? '' : x.champ, soiree: x.soiree, brouillon: x.reponse, par_ia: true }; }
    } catch (err) { log(`Modération : IA indisponible (${String(err.message || err).slice(0, 120)}), classement par règles.`); }
    for (const m of aIA) if (!m.classe) m.classe = { ...classerParRegles(m.texte), sans_ia: true };
    for (const m of aIA.slice(cfg.max_ia)) m.classe = { categorie: 'reporte' };
  }

  // 4. Effets.
  const validation = enValidation(cfg, now);
  const relecture = lire(path.join(racine, 'contenus', 'relecture.json'), { soirees: {}, actus: {} });
  let relectureModifiee = false;
  const deps = { lireHtml: lireHtml || (async (u) => (await import('./sources.mjs')).fetchHtml(u, 2)), robots: robots || (await import('./robots.mjs')).gardienRobots() };
  const preparees = [];
  for (const m of nouveaux) {
    const c = m.classe || {};
    if (c.categorie === 'reporte') continue;
    if (c.categorie === 'spam' || c.categorie === 'insulte') {
      if (m.canal === 'message') { noter(m, { statut: 'ignore', categorie: c.categorie, raison: c.motif || 'message privé : rien à masquer' }); continue; }
      if (m.masque) { noter(m, { statut: 'masque', categorie: c.categorie, raison: 'déjà masqué' }); continue; }
      try { await masquer(m, { ig, page, f }); noter(m, { statut: 'masque', categorie: c.categorie, raison: c.motif || 'classé par l\'IA', masque_le: now.toISOString() }); bilan.masque++; }
      catch (err) { const e = noter(m, { statut: 'a_reessayer', categorie: c.categorie, erreur: err.message.slice(0, 160) }); e.tentatives = (e.tentatives || 0) + 1; if (err.permission) avert.push(`masquage refusé par Meta (${m.plateforme}) : permission manquante`); }
      continue;
    }
    if (c.categorie === 'plainte') { auDirecteur(m, c.motif || 'plainte, litige ou sujet sensible (classé par l\'IA)'); continue; }
    if (c.sans_ia && c.categorie !== 'autre') { const e = noter(m, { statut: 'a_reessayer', categorie: c.categorie, raison: 'IA indisponible : réponse reportée au passage suivant' }); e.tentatives = (e.tentatives || 0) + 1; continue; }
    const fiches = fichesDe(m);
    const e = c.soiree > 0 ? fiches[c.soiree - 1] : fiches.length === 1 ? fiches[0] : null;
    if (c.categorie === 'signalement') {
      const v = await verifierSignalement(e, c.champ, deps);
      let correction = null;
      if (v.issue === 'confirmee') { correction = appliquerCorrection(relecture, e, v, m, now); relectureModifiee = true; bilan.corrige++; }
      const rep = reponseSignalement(e, v, { racine });
      const pb = ecartsReponse(rep.texte, { autorise: rep.autorise, lien: false });
      if (pb.length) { noter(m, { statut: 'sans_reponse', categorie: 'signalement', verification: v.issue, raison: `réponse hors règles (${pb.join(', ')})`, correction }); continue; }
      preparees.push({ m, categorie: v.issue === 'confirmee' ? 'correction_confirmee' : v.issue === 'exacte' ? 'signalement_exact' : 'signalement_a_verifier', reponse: rep.texte, fiche: e ? resumeFiche(e) : null, verification: { issue: v.issue, champs: v.champs, details: v.details, source: v.url, raison: v.raison }, correction });
      if (v.issue === 'a_verifier') etat.directeur.push({ cle: m.cle, reseau: m.plateforme, type: m.canal, auteur: m.auteur, texte: m.texte, post: m.post_lien || m.post || null, recu_le: m.le, raison: `signalement à vérifier à la main (${v.raison})`, le: now.toISOString() });
      continue;
    }
    if (c.categorie === 'question') {
      if (!e) { noter(m, { statut: 'sans_reponse', categorie: 'question', raison: 'soirée non identifiée : aucune réponse devinée' }); continue; }
      const r = resumeFiche(e), lien = lienSite(e, { racine });
      let texte = String(c.brouillon || '').trim();
      if (!texte || ecartsReponse(texte, { autorise: texteAutorise(r, lien) }).length) texte = reponseQuestion(e, c.champ, { racine }) || '';
      if (!texte || ecartsReponse(texte, { autorise: texteAutorise(r, lien) }).length) { noter(m, { statut: 'sans_reponse', categorie: 'question', raison: 'la fiche ne donne pas l\'info demandée' }); continue; }
      preparees.push({ m, categorie: 'question', reponse: texte, fiche: r });
      continue;
    }
    noter(m, { statut: 'sans_reponse', categorie: c.categorie || 'autre' });
  }
  if (relectureModifiee && ecrire) writeFileSync(path.join(racine, 'contenus', 'relecture.json'), JSON.stringify(relecture, null, 1) + '\n');
  for (const p of preparees) noter(p.m, { statut: 'en_attente_comite', categorie: p.categorie, reponse: p.reponse, fiche: p.fiche, verification: p.verification, correction: p.correction || undefined });

  // 5. Réponses : comité pendant la semaine de validation ; ensuite automatique pour les questions et les corrections confirmées.
  const attente = Object.entries(etat.messages).filter(([, e]) => e.statut === 'en_attente_comite').map(([cle, e]) => ({ cle, ...e, plateforme: e.reseau, canal: e.type, le: e.recu_le }));
  for (const a of attente) if (!dansFenetre(a, now)) { etat.messages[a.cle].statut = 'fenetre_expiree'; }
  const vivantes = attente.filter((a) => dansFenetre(a, now));
  const auto = validation ? [] : vivantes.filter((a) => a.categorie === 'question' || a.categorie === 'correction_confirmee');
  const pourComite = vivantes.filter((a) => !auto.includes(a)).slice(0, cfg.max);
  let decisions = new Map();
  if (pourComite.length) {
    const eff = effectif || lire(path.join(racine, 'equipe', 'effectif.json'), { membres: [] });
    decisions = await comiteReponses(pourComite, { effectif: eff, ia, now, dossierEquipe: path.join(racine, 'equipe'), ecrire });
    bilan.comite = pourComite.length;
  }
  let envoyees = 0;
  for (const a of [...auto, ...pourComite]) {
    const e = etat.messages[a.cle];
    const d = decisions.get(a.cle);
    if (d) e.comite = { decision: d.decision, motif: d.motif, le: d.le };
    if (!auto.includes(a)) {
      if (!d || d.decision === 'absent') { bilan.en_attente++; continue; } // réexaminé au passage suivant
      if (d.decision !== 'valide') { e.statut = 'refuse_comite'; continue; }
    }
    if (envoyees >= cfg.max) { bilan.en_attente++; continue; }
    const pb = ecartsReponse(e.reponse, { autorise: `${texteAutorise(e.fiche || {}, '')} ${JSON.stringify(e.verification?.details || {})} ${JOUR_ISO_LONG(e.verification?.details?.date?.source || '')}`, lien: e.categorie === 'question' });
    if (pb.length) { e.statut = 'sans_reponse'; e.raison = `contrôle final : ${pb.join(', ')}`; continue; }
    try { await envoyer(a, e.reponse, { ig, page, f }); e.statut = 'repondu'; e.repondu_le = now.toISOString(); e.envoi = auto.includes(a) ? 'automatique' : 'valide_par_le_comite'; envoyees++; bilan.repondu++; }
    catch (err) { if (err.fenetre) { e.statut = 'fenetre_expiree'; continue; } e.erreur = err.message.slice(0, 160); e.essais_envoi = (e.essais_envoi || 0) + 1; if (e.essais_envoi >= 3) e.statut = 'sans_reponse'; if (err.permission) avert.push(`réponse refusée par Meta (${a.plateforme}) : permission manquante`); }
  }
  const ligne = avert.length ? `Modération : ${[...new Set(avert)].join(' ; ')}. Rien n'est bloqué, les publications continuent.` : null;
  log(`Modération : ${bilan.lus} lu(s), ${bilan.nouveaux} nouveau(x), ${bilan.repondu} réponse(s) envoyée(s), ${bilan.masque} masqué(s), ${bilan.au_directeur} pour le directeur, ${bilan.corrige} correction(s), ${bilan.comite} au comité${validation ? ' (semaine de validation)' : ''}.${ligne ? `\n${ligne}` : ''}`);
  return fin(ligne);
}

/** Une seule ligne d'avertissement dans le journal de contrôle du jour (remplacée à chaque passage, jamais une erreur). */
export function ligneControle(racine, now, ligne) {
  const fj = path.join(racine, 'contenus', 'controle-publication.json');
  const j = lire(fj, { _note: 'Auto-contrôle des publications (src/run.mjs controle), à chaque passage horaire. Le plus récent en dernier.', jours: [] });
  const jour = jourParis(now.toISOString());
  let x = j.jours.find((d) => d.jour === jour);
  if (!ligne) { if (x?.moderation) { delete x.moderation; writeFileSync(fj, JSON.stringify(j, null, 1) + '\n'); } return; }
  if (!x) { x = { jour, le: now.toISOString(), passages: [], ok: [], problemes: [] }; j.jours.push(x); }
  x.moderation = ligne;
  writeFileSync(fj, JSON.stringify(j, null, 1) + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await passerModeration(); } catch (err) { console.error(`Modération : passage interrompu (${err.message}) ; rien ne bloque les publications.`); }
}
