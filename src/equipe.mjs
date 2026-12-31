// Équipe marketing de Teufy (directeur, 10/12/2026) : « chaque post doit être critiqué par une équipe complète de marketing
// avant chaque publication, pareil pour la programmation des posts ; tout doit être contrôlé et critiqué ; chaque chose devra
// être validée par mes responsables ; tu as le droit d'embaucher, de licencier ou de suspendre ; crée des récompenses et des
// pénalités ». Règles complètes : equipe/CHARTE.md. Effectif : equipe/effectif.json (outils/creer-effectif.mjs).
//
// Comité avant chaque post (comiteAvantPublication) :
//   1. avis individuels (chaque membre joue son personnage : personnalité, goûts, parti pris, défaut) ;
//   2. vérification des faits par un journaliste (chaque fait doit venir de la fiche de la soirée) ;
//   3. regard de la direction artistique sur les vrais visuels (lecture d'image) ;
//   4. débat : chacun répond aux arguments des autres et peut changer son vote ;
//   5. décision de la rédaction en chef (faits) puis de la direction marketing (publier ou non).
// Refus, erreur de fait ou comité impossible à réunir : le post ne part pas (le robot passe à son format de secours, qui
// repasse devant le comité). Tout est écrit dans equipe/comites/ (lisible par le directeur).
//
// Les avis sont joués par l'IA gratuite du robot (Groq d'abord) : des personnages, pas de vraies personnes. Ils ne remplacent
// pas un test avec de vrais jeunes (toujours le dire).
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verdictSoiree, soireesContredites, lireRelecture } from './relecture.mjs';
import { prixFiche, heureFiche, heureBoucheTrou, faitsLegende } from './legende-sourcee.mjs';
import { stylesSurFiche } from './genres.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DOSSIER = path.join(ROOT, 'equipe');
const F_EFFECTIF = path.join(DOSSIER, 'effectif.json');
const lire = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };

export const lireEffectif = (f = F_EFFECTIF) => lire(f, { membres: [] });
export const ecrireEffectif = (e, f = F_EFFECTIF) => { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(e, null, 1) + '\n'); };
export const disponibles = (e) => (e.membres || []).filter((m) => m.statut === 'actif' || m.statut === 'avertissement');
const responsable = (e, poste) => disponibles(e).find((m) => m.pole === 'direction' && m.poste === poste);

// Post important (directeur : « et pareil pour chaque post important ») : comité élargi.
export const estImportant = (p = {}) => /concours|pret|reel|fete|nouvel|noel|halloween/i.test(`${p.type || ''} ${p.variante || ''} ${p.titre || ''}`) || !!p.video;

// Composition : les responsables toujours ; un journaliste, un membre de la DA ; puis un panel par pôle. On tire d'abord ceux
// qui ont le moins siégé récemment, à score égal le meilleur score (tirage reproductible : même post = même comité).
const PANEL = { digital: 2, marketing: 1, evenementiel: 1, communication: 1, polemique: 1 };
const PANEL_IMPORTANT = { digital: 3, marketing: 2, evenementiel: 2, communication: 2, polemique: 2, site: 1, app: 1, presse: 1, redaction: 1, data: 1 };
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function composerComite(e, p = {}, graine = '') {
  const pris = new Set();
  const tirer = (pole, n) => disponibles(e).filter((m) => m.pole === pole && !pris.has(m.id))
    .sort((a, b) => (a.dernier_comite || '').localeCompare(b.dernier_comite || '') || (b.score - a.score) || (hash(graine + a.id) - hash(graine + b.id)))
    .slice(0, n).map((m) => { pris.add(m.id); return m; });
  const decideur = responsable(e, 'Direction marketing'), redac = responsable(e, 'Rédaction en chef'), da = responsable(e, 'Direction artistique');
  [decideur, redac, da].forEach((m) => m && pris.add(m.id));
  const verificateur = tirer('verification', 1)[0];
  const graphiste = tirer('da', 1)[0];
  const panel = Object.entries(estImportant(p) ? PANEL_IMPORTANT : PANEL).flatMap(([pole, n]) => tirer(pole, n));
  return { decideur, redac, da, verificateur, graphiste, panel, important: estImportant(p) };
}

const fiche = (m) => `${m.nom}, ${m.poste} (${m.niveau}). Personnalité : ${m.personnalite}. Goûts : ${(m.gouts?.musique || []).join(', ')} ; formats préférés : ${(m.gouts?.formats || []).join(', ')}. Parti pris : ${m.parti_pris}. Défaut connu : ${m.defaut}. Veille : ${(m.veille || []).join(', ')}.${m.role ? ` Rôle : ${m.role}.` : ''}`;

export const REGLES = `Règles de Teufy (non négociables, écrites par le directeur) :
- Aucune information inventée : date, heure, lieu, prix, artistes, style de musique viennent de la fiche de la soirée (champ « source »). Un style absent de la fiche ne doit pas apparaître.
- Test des 15 000 personnes : si 15 000 jeunes de 17 à 30 ans de la Côte d'Azur tombent dessus, est-ce que ça donne envie, est-ce que c'est pertinent, est-ce que ça fait pro (comme Shotgun ou Dice) ? Sinon on ne publie pas.
- Montrer le sujet en vrai (affiche officielle, vraie photo), jamais un nom seul sur une photo d'ambiance.
- Pas d'emoji dans les visuels, pas d'alcool mis en avant, pas de fausse rareté (« plus que X places »), pas de collaboration demandée, seulement des comptes vérifiés tagués. Les comptes listés dans « comptes_instagram_verifies » sont déjà vérifiés : on les tague et on les mentionne, ne demande jamais de les retirer.
- Une même soirée ne repasse pas dans un post avant 10 jours. Les posts doivent tenir la promesse de leur titre (période, genre, prix).
- La DA du flux est respectée (couvertures de la grille, mises en page qui tournent, crème, corail et vraies affiches ; jamais une grille triste ou toute noire, directeur, 17/12/2026).`;

const SCHEMA_AVIS = { type: 'object', additionalProperties: false, required: ['note', 'verdict', 'arguments', 'risque', 'amelioration'], properties: {
  note: { type: 'number' }, verdict: { type: 'string', enum: ['publier', 'corriger', 'refuser'] },
  arguments: { type: 'array', items: { type: 'string' } }, risque: { type: 'string' }, amelioration: { type: 'string' } } };
const SCHEMA_FAITS = { type: 'object', additionalProperties: false, required: ['faits_ok', 'erreurs'], properties: {
  faits_ok: { type: 'boolean' }, erreurs: { type: 'array', items: { type: 'string' } } } };
const SCHEMA_DEBAT = { type: 'object', additionalProperties: false, required: ['repliques'], properties: { repliques: { type: 'array', items: {
  type: 'object', additionalProperties: false, required: ['id', 'repond_a', 'argument', 'vote_final'], properties: {
    id: { type: 'string' }, repond_a: { type: 'string' }, argument: { type: 'string' }, vote_final: { type: 'string', enum: ['publier', 'corriger', 'refuser'] } } } } } };
const SCHEMA_DECISION = { type: 'object', additionalProperties: false, required: ['decision', 'motif', 'corrections'], properties: {
  decision: { type: 'string', enum: ['valide', 'refuse'] }, motif: { type: 'string' }, corrections: { type: 'array', items: { type: 'string' } } } };

// Ce que le comité voit : le post tel qu'il partira, et pour chaque soirée la fiche d'où viennent les faits.
// Relecture (directeur, 11/12/2026 : « 4 relecteurs qui relisent chaque article ou événement ») : le comité voit, pour chaque
// soirée, le verdict des relecteurs contre la source (confirmée, contredite, corrigée, source illisible, pas encore relue).
// 25/12/2026 : le 24/12, 7 membres sur 8 ont voté contre parce que les quatre soirées étaient « source_illisible » (billetterie qui
// bloque les robots) : ils y lisaient une info non vérifiée. Le sens du statut est écrit dans le dossier lu par tous les membres.
export const SENS_RELECTURE = {
  source_illisible: "le robot de relecture n'a pas pu relire la page (protection anti-robot de la billetterie) : ni confirmée ni contredite. La fiche vient de la page officielle relevée par la collecte. Ce n'est pas un motif de refus.",
  pas_encore_relue: "les relecteurs passent tous les 3 jours : ni confirmée ni contredite. La fiche vient de la page officielle relevée par la collecte. Ce n'est pas un motif de refus.",
};
export const vueRelecture = (s, relecture) => { const r = verdictSoiree({ ...s, name: s.name || s.nom, start: s.start || s.debut }, relecture); const v = r ? { statut: r.statut, verdicts: r.verdicts, par: r.relecteur, le: String(r.relu_le || '').slice(0, 10) } : { statut: 'pas_encore_relue' }; return SENS_RELECTURE[v.statut] ? { ...v, sens: SENS_RELECTURE[v.statut] } : v; };
/** Actus vérifiées (contenus/actus.json) dont la source est `url` : titre, chapô, texte et source, pour le comité. */
export function actusDeSource(url, fichier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'contenus', 'actus.json')) {
  const u = String(url || '').trim().replace(/[?#].*$/, '').replace(/\/+$/, '');
  if (!/^https?:\/\//.test(u)) return [];
  let liste = [];
  try { const d = JSON.parse(readFileSync(fichier, 'utf8')); liste = Array.isArray(d) ? d : d.actus || d.articles || []; } catch { return []; }
  const meme = (x) => String(x || '').trim().replace(/[?#].*$/, '').replace(/\/+$/, '') === u;
  return liste.filter((a) => meme(a.source) || meme(a.url) || (a.sources || []).some((x) => meme(x?.url || x))).slice(0, 2)
    .map((a) => ({ titre: a.titre, chapo: a.chapo || '', texte: [].concat(a.texte || a.paragraphes || a.corps || []).join('\n').slice(0, 1500), source: a.source || String(url).trim(), date: a.date || a.le || undefined }));
}

// 30/12/2026 (comité, avis simulés : « Les soirées du Nouvel An » refusé 10 fois entre 11 h 19 et 11 h 51 UTC) : pour une soirée sans
// style sur la fiche, `dans_la_legende.styles` donnait les mots du NOM (« techno » de « Platurne – New Year Techno Blast », « club »
// de « Honey Club ») ; le journaliste y lisait un style annoncé par la légende contre « styles_sur_la_fiche » vide. Les mots du nom
// sont donnés à part : ils font partie du nom officiel, la légende n'annonce aucun style.
export function dansLaLegende(s = {}) {
  const e = { ...s, start: s.start || s.debut };
  const f = faitsLegende(e);
  if (stylesSurFiche(e) || !f.styles.length) return f;
  return { ...f, styles: [], mots_de_style_dans_le_nom: f.styles, note_nom: "Ces mots font partie du nom officiel de la soirée (écrit tel quel) : ce n'est pas un style annoncé par la légende, ni un motif de refus." };
}

export function dossierPost(p = {}, { resultats = [], relecture = lireRelecture() } = {}) {
  const heure = (d) => { try { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(d)); } catch { return ''; } };
  // 17/12/2026 (Afro Experience au Boka Club, vendredi 18 à minuit) : le comité lisait « samedi 19 décembre à 00:00 » et a fait
  // écrire « Sam 19 · 00h00 » à la place de « Ven 18 » : on aurait cru la soirée du samedi soir. Un début entre minuit et 6 h
  // appartient à la nuit de la veille : la fiche le dit en toutes lettres.
  const quand = (d) => { const t = heure(d); try { const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(new Date(d)));
    if (h >= 6) return t; const veille = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(new Date(d).getTime() - 6 * 3600e3));
    return `soirée du ${veille} (nuit du ${veille} au ${t})`; } catch { return t; } };
  // 28/12/2026 (comité, avis simulés : « 25 € » contre « Ticket 20/25€ », « minuit » contre 23:59) : le prix et l'heure de la fiche
  // sont ceux que la légende écrit (src/legende-sourcee.mjs) : la fourchette de la fiche, et aucune heure quand la source n'en donne
  // pas (23 h 59 bouche-trou). `dans_la_legende` dit au journaliste ce que la légende écrit de chaque soirée.
  const quandFiche = (s) => heureBoucheTrou({ start: s.start || s.debut }) && !heureFiche({ ...s, start: s.start || s.debut })
    ? `${new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(s.start || s.debut))} (heure non donnée par la source)` : quand(s.start || s.debut);
  const soirees = (p.soirees || []).map((s, i) => ({ n: i + 1, nom: s.name || s.nom, quand: quandFiche(s), lieu: [s.venue, s.city].filter(Boolean).join(', '), prix: prixFiche({ ...s, price: s.price }) || (s.price ?? null),
    ...(s.start || s.debut ? { dans_la_legende: dansLaLegende(s) } : {}),
    styles_sur_la_fiche: s.styles_web === true ? [] : (s.tags || []).slice(0, 6), source: s.url || '', site_source: s.source_site || s.source || '', styles_confirmes_par_la_source: s.styles_web !== true, relecture: vueRelecture(s, relecture),
    ...(s.end ? { fin: heure(s.end) } : {}), ...(s.description ? { description_de_la_fiche: String(s.description).slice(0, 700) } : {}), ...(s.sources_officielles ? { sources_officielles: s.sources_officielles } : {}) }));
  // 19/12/2026 : le comité a fait retirer @lebaldesfous (« compte non attesté dans la fiche ») alors que le robot l'avait vérifié
  // par l'API Instagram juste avant ; le post est parti sans aucune identification. Le dossier dit maintenant quels comptes sont
  // déjà vérifiés (nettoyerComptes passe avant le comité : toute @mention restante et toute identification le sont).
  const comptes = [...new Set([...String(p.legende || '').matchAll(/(?:^|[^\w.@])@([A-Za-z0-9._]{2,30})(?![\w])/g)].map((m) => m[1].replace(/\.+$/, '').toLowerCase()).concat((p.tags || []).flat().map((h) => String(h).toLowerCase())))].filter((h) => h && h !== 'teufy_official');
  // 21/12/2026 : un reel tiré d'une actu vérifiée (Afrochella Mountain à Isola 2000) n'a pas de fiche de soirée : l'actu et sa
  // source officielle sont sa fiche.
  const actus = (p.actus || []).map((a) => ({ titre: a.titre, chapo: a.chapo || '', texte: String(a.texte || '').slice(0, 1500), source: a.source || '' }));
  // 28/12/2026 (comité : « nb_images annoncé à 10 alors que le post présente 8 soirées ») : un carrousel de soirées a une couverture
  // et une diapo de fin en plus des soirées ; le dossier le dit.
  const nbImages = p.images?.length || (p.video ? 1 : 0);
  const composition = !p.video && soirees.length && nbImages > soirees.length ? { nb_soirees: soirees.length, composition_images: `${nbImages} images : 1 couverture, ${soirees.length} soirée(s)${nbImages - soirees.length - 1 > 0 ? `, ${nbImages - soirees.length - 1} diapo(s) de fin (appel à l'action, sans fait)` : ''}` } : soirees.length ? { nb_soirees: soirees.length } : {};
  return { format: p.type, variante: p.variante, titre: p.titre, nb_images: nbImages, ...composition, video: !!p.video, legende: p.legende || '', soirees, ...(actus.length ? { actus_sources: actus } : {}),
    ...(comptes.length ? { comptes_instagram_verifies: comptes.map((h) => `@${h}`), note_comptes: "Comptes déjà vérifiés par le robot (existence et correspondance avec le lieu, l'organisateur ou l'artiste, via l'API Instagram). Les mentionner et les identifier est voulu (règle du directeur : taguer les comptes vérifiés) ; ne jamais demander de les retirer." } : {}),
    ...(p.corrections_appliquees?.length ? { corrections_demandees_au_tour_precedent: p.corrections_appliquees } : {}),
    // 31/12/2026 (after movie du Nouvel An fourni par le directeur) : un post prêt sans fiche de soirée peut porter son contexte
    // (origine de la vidéo, accord écrit du directeur, ce que la légende n'affirme pas) ; le comité reste libre de sa décision.
    ...(p.contexte_comite ? { contexte_du_post: String(p.contexte_comite).slice(0, 800) } : {}),
    resultats_recents: resultats.slice(-8) };
}

// Comité complet. `ia(nom, {system, prompt, schema, images})` renvoie le JSON ou lève une erreur (injectable pour les tests).
// `base` (16/12/2026, directeur : « quand le comité arrête le post pour un petit truc, ça doit être modifié directement dans le même
// tour ») : décision précédente sur le même post ; ses avis et son débat sont repris, seuls le journaliste, la rédaction en chef et la
// direction relisent la légende corrigée (3 appels au lieu d'une réunion complète).
export async function deliberer(p, { effectif, ia, now = new Date(), resultats = [], images = [], relecture = lireRelecture(), base = null }) {
  const c = composerComite(effectif, p, `${p.id || ''}|${p.date || ''}`);
  // Aucune soirée contredite par sa source (date ou lieu, relecture du 11/12/2026) dans un post : refus sans débat.
  const contredites = soireesContredites(p.soirees || [], relecture);
  if (contredites.length) return { decision: 'refuse', motif: `relecture : ${contredites.map((s) => `« ${s.name || s.nom} » contredite par sa source (date ou lieu)`).join(' ; ')}`, le: now.toISOString(), votes: { publier: 0, corriger: 0, refuser: 0 }, avis: [], debat: [], comite: {}, relecture_refus: true };
  if (!c.decideur || !c.redac || !c.verificateur) return { decision: 'absent', motif: 'comité incomplet (responsable ou journaliste manquant)', comite: c };
  const dossier = JSON.stringify(dossierPost(p, { resultats, relecture }), null, 1);
  const sys = (m) => `Tu joues ${fiche(m)} Tu travailles dans l'équipe marketing de Teufy (agenda des soirées de la Côte d'Azur, compte Instagram @teufy_official, site teufyparty.com). Ton objectif : la vitalité de Teufy (portée, partages, enregistrements, abonnés, réservations). Tu connais le marché de l'événementiel et des soirées, tu fais ta veille. Tu as le droit d'être sévère, de contredire et de polémiquer, mais avec des arguments précis. Réponds en français, sans emoji.\n${REGLES}`;
  const avis = base?.avis?.length ? base.avis.map((x) => ({ ...x })) : [];
  const demander = async (m, prompt, schema, imgs) => { try { return await ia(m.id, { system: sys(m), prompt, schema, images: imgs }); } catch (err) { return { erreur: String(err.message || err).slice(0, 160) }; } };
  // 1. Avis individuels (en parallèle par petits groupes : quota de l'IA gratuite).
  const membres = [...c.panel, ...(c.graphiste ? [c.graphiste] : []), ...(c.da ? [c.da] : [])];
  for (let i = 0; !base?.avis?.length && i < membres.length; i += 4) {
    const lot = membres.slice(i, i + 4);
    const r = await Promise.all(lot.map((m) => demander(m, `Voici le post que le robot veut publier sur Instagram :\n${dossier}\n\nDonne ton avis personnel, dans ton personnage : note sur 10, verdict (publier, corriger ou refuser), tes arguments (3 au plus, concrets), le principal risque, et une amélioration concrète.${m.pole === 'da' || m.poste === 'Direction artistique' ? ' Juge aussi les visuels joints (lisibilité, DA, envie, rendu pro) et dis franchement si la couverture fait triste, terne ou trop sombre pour une appli de soirée : dans la grille, elle doit donner envie de sortir (couleurs, vraies affiches, lumière), sinon verdict « corriger ».' : ''}`,
      SCHEMA_AVIS, (m.pole === 'da' || m.poste === 'Direction artistique') ? images : [])));
    lot.forEach((m, k) => avis.push({ id: m.id, nom: m.nom, pole: m.pole, poste: m.poste, ...r[k] }));
  }
  // 2. Vérification des faits (journaliste) : rien qui ne soit sur la fiche.
  const faits = await demander(c.verificateur, `Vérifie le post suivant comme un journaliste :\n${dossier}\n\nPour chaque soirée, chaque fait de la légende (date, heure, lieu, prix, artistes, style de musique, ambiance annoncée) doit correspondre à sa fiche (champs nom, quand, lieu, prix, styles_sur_la_fiche). Un style ou une promesse absent de la fiche est une erreur. Ne sont PAS des erreurs (16/12/2026, quatre refus de suite pour ces raisons) : une relecture « pas_encore_relue » (les relecteurs passent tous les 3 jours, c'est toi qui vérifies ici), une relecture « source_illisible » (la source n'a pas pu être relue : elle ne confirme ni ne contredit la fiche, qui reste la référence ; 20/12/2026, Platurne refusé pour ce seul motif), des styles non confirmés quand la légende n'en cite pas, une information de la fiche que la légende ne reprend pas, un champ technique de la fiche qui en contredit un autre si la légende n'en parle pas. Si le dossier contient « actus_sources » (post tiré d'une actualité vérifiée), c'est la fiche : chaque fait doit y figurer, et l'absence de fiche de soirée n'est pas une erreur. Liste chaque erreur précisément (soirée, fait faux ou non sourcé). faits_ok = true seulement s'il n'y a aucune erreur.`, SCHEMA_FAITS);
  // 3. Débat : chacun répond à l'argument d'un autre et donne son vote final.
  const valides = avis.filter((a) => !a.erreur);
  const debat = base?.avis?.length ? { repliques: base.debat || [] } : valides.length >= 2 ? await demander(c.decideur, `Anime le débat de l'équipe sur ce post :\n${dossier}\n\nAvis de chacun :\n${JSON.stringify(valides.map(({ id, nom, poste, note, verdict, arguments: a, risque }) => ({ id, nom, poste, note, verdict, arguments: a, risque })), null, 1)}\n\nPour CHAQUE membre (même id), écris sa réplique : il répond à l'argument le plus fort d'un autre membre (repond_a = id de cet autre), dans son personnage, et donne son vote final (il peut changer d'avis s'il est convaincu).`, SCHEMA_DEBAT) : { repliques: [] };
  const votes = new Map(valides.map((a) => [a.id, a.verdict]));
  for (const r of debat.repliques || []) if (votes.has(r.id)) votes.set(r.id, r.vote_final);
  const compte = { publier: 0, corriger: 0, refuser: 0 }; for (const v of votes.values()) compte[v] = (compte[v] || 0) + 1;
  // 4. Rédaction en chef (faits) puis direction marketing (décision).
  const resume = `Post :\n${dossier}\n\nVérification des faits : ${JSON.stringify(faits)}\nVotes après débat : ${JSON.stringify(compte)}\nAvis : ${JSON.stringify(valides.map(({ nom, poste, note, verdict, arguments: a }) => ({ nom, poste, note, verdict, arguments: a })))}\nRépliques : ${JSON.stringify(debat.repliques || [])}`;
  const corrigee = base ? `\n\nLa légende a été corrigée dans ce même tour selon les corrections exigées au premier examen (${JSON.stringify(p.corrections_appliquees || [])}). Juge la légende ACTUELLE.` : '';
  const redac = await demander(c.redac, `${resume}${corrigee}\n\nTu es responsable de l'exactitude : refuse si un seul fait ÉCRIT dans la légende ou sur les visuels n'est pas sur la fiche. Une relecture pas encore faite ou une source illisible (ni confirmée ni contredite), des styles non confirmés que la légende ne cite pas ou une info de la fiche non reprise ne sont pas des motifs de refus. Sinon valide. Donne le motif et les corrections exigées.`, SCHEMA_DECISION);
  const finale = await demander(c.decideur, `${resume}${corrigee}\n\nDécision de la rédaction en chef : ${JSON.stringify(redac)}\n\nTu décides si le post est publié. Sois logique (directeur, 16/12/2026 : « le comité doit être logique, il ne peut pas ne vouloir d'aucun post ») : tu ne refuses que pour une raison bloquante, à citer précisément : un fait faux ou absent de la fiche, la rédaction en chef qui refuse, une règle du directeur enfreinte (emoji, fausse rareté, alcool mis en avant, compte non vérifié tagué, sujet qui ne donne pas envie au point de nuire à Teufy). Une question de goût, d'accroche ou de mise en forme n'est pas un refus : tu valides et tu écris ces améliorations dans les corrections, elles seront appliquées avant la publication.`, SCHEMA_DECISION);
  const manque = [faits, redac, finale].some((x) => x.erreur) || valides.length < Math.ceil(membres.length / 2);
  let decision = 'valide', motif = finale.motif || '';
  if (manque) { decision = 'absent'; motif = 'comité impossible à réunir (IA indisponible ou réponses invalides)'; }
  else if (faits.faits_ok !== true || (faits.erreurs || []).length) { decision = 'refuse'; motif = `faits non vérifiés : ${(faits.erreurs || []).join(' ; ') || 'vérification négative'}`; }
  else if (redac.decision !== 'valide') { decision = 'refuse'; motif = `rédaction en chef : ${redac.motif}`; }
  else if (finale.decision !== 'valide') { decision = 'refuse'; motif = `direction marketing : ${finale.motif}`; }
  // 16/12/2026 (directeur : « le comité doit être logique ») : une majorité contre ne bloque plus seule ; la direction, qui voit les
  // votes et les arguments, ne refuse que pour une raison bloquante.
  return { decision, motif, le: now.toISOString(), important: c.important, ...(base ? { revu_dans_le_tour: true } : {}), votes: compte, faits, redaction: redac, direction: finale, avis, debat: debat.repliques || [],
    comite: { decideur: c.decideur.id, redac: c.redac.id, da: c.da?.id, verificateur: c.verificateur.id, graphiste: c.graphiste?.id, panel: c.panel.map((m) => m.id) } };
}

// Journal du comité (une fiche par post) + passage noté sur chaque membre.
export function archiverComite(p, d, { effectif, dossier = DOSSIER, ecrire = true } = {}) {
  const jour = String(p.date || d.le || '').slice(0, 10);
  const f = path.join(dossier, 'comites', `${jour}-${String(p.id || 'post').replace(/[^a-z0-9-]/gi, '')}.json`);
  if (ecrire) { mkdirSync(path.dirname(f), { recursive: true }); const anciens = lire(f, []); writeFileSync(f, JSON.stringify([...(Array.isArray(anciens) ? anciens : []), { post: { id: p.id, titre: p.titre, type: p.type, variante: p.variante, legende: p.legende }, ...d }], null, 1) + '\n'); }
  const ids = new Set(Object.values(d.comite || {}).flat().filter(Boolean));
  for (const m of effectif.membres || []) if (ids.has(m.id)) { m.dernier_comite = d.le; m.comites = (m.comites || 0) + 1; }
  return f;
}

// --- Bilan des résultats, primes et sanctions -------------------------------------------------------------------------
// Après publication (48 h), chaque avis est comparé au résultat : post au-dessus de la médiane des 10 derniers = réussite.
// Bon pronostic +3, mauvais -2 ; refus d'un post qui a marché -2 ; faits manqués par le journaliste (post corrigé ensuite) -5.
export function noterAvis(comite, { portee, mediane }) {
  if (!(portee >= 0) || !(mediane > 0)) return [];
  const reussi = portee >= mediane;
  return (comite.avis || []).filter((a) => !a.erreur).map((a) => {
    const pour = a.verdict === 'publier';
    const points = pour === reussi ? 3 : -2;
    return { id: a.id, points, motif: `${pour ? 'pour' : 'contre'} le post « ${comite.post?.titre || ''} » (${portee} comptes, médiane ${mediane}) : ${points > 0 ? 'bon pronostic' : 'mauvais pronostic'}` };
  });
}

// Décisions RH de la semaine (directeur : « embaucher, licencier ou suspendre des salariés s'ils n'atteignent pas d'objectif ;
// crée des récompenses et des pénalités »). Objectif : score >= 40. Sous 40 : avertissement ; encore sous 40 la semaine suivante :
// suspension 2 semaines (ne siège plus) ; sous 25, ou sous 40 au retour de suspension : licenciement et recrutement d'un remplaçant.
// Les 3 meilleurs : prime « salarié de la semaine » (+5) ; 80 et plus deux semaines de suite : promotion d'un niveau.
const NIVEAUX = ['junior', 'confirmé', 'senior', 'expert', 'lead'];
export function decisionsRH(e, { now = new Date(), recruter = (m) => null } = {}) {
  const jour = now.toISOString().slice(0, 10), journal = [];
  const note = (m, type, texte, points = 0) => { m.score = Math.max(0, Math.min(100, (m.score ?? 50) + points)); m.historique = [...(m.historique || []), { le: jour, type, texte, points }].slice(-40); journal.push({ id: m.id, nom: m.nom, poste: m.poste, type, texte }); };
  for (const m of e.membres || []) {
    if (m.pole === 'direction' || m.statut === 'licencie') continue;
    if (m.statut === 'suspendu') {
      if (m.suspendu_jusqu_au && jour < m.suspendu_jusqu_au) continue;
      if ((m.score ?? 50) < 40) { m.statut = 'licencie'; m.depart = jour; note(m, 'licenciement', 'objectif toujours manqué au retour de suspension'); const r = recruter(m); if (r) { e.membres.push(r); journal.push({ id: r.id, nom: r.nom, poste: r.poste, type: 'embauche', texte: `remplace ${m.nom}` }); } }
      else { m.statut = 'actif'; delete m.suspendu_jusqu_au; note(m, 'retour', 'retour de suspension, objectif atteint'); }
      continue;
    }
    if (!m.comites) continue; // jamais siégé : pas jugé
    const s = m.score ?? 50;
    if (s < 25) { m.statut = 'licencie'; m.depart = jour; note(m, 'licenciement', `score ${s} sous 25`); const r = recruter(m); if (r) { e.membres.push(r); journal.push({ id: r.id, nom: r.nom, poste: r.poste, type: 'embauche', texte: `remplace ${m.nom}` }); } }
    else if (s < 40 && m.statut === 'avertissement') { m.statut = 'suspendu'; m.suspendu_jusqu_au = new Date(now.getTime() + 14 * 864e5).toISOString().slice(0, 10); note(m, 'suspension', `score ${s} sous l'objectif deux semaines de suite : suspendu 2 semaines`); }
    else if (s < 40) { m.statut = 'avertissement'; note(m, 'avertissement', `score ${s} sous l'objectif de 40`); }
    else if (m.statut === 'avertissement') { m.statut = 'actif'; note(m, 'levee', 'avertissement levé'); }
    if (s >= 80) { m.semaines_80 = (m.semaines_80 || 0) + 1; if (m.semaines_80 >= 2 && NIVEAUX.indexOf(m.niveau) < NIVEAUX.length - 1) { m.niveau = NIVEAUX[NIVEAUX.indexOf(m.niveau) + 1] || m.niveau; m.semaines_80 = 0; note(m, 'promotion', `promu ${m.niveau}`); } } else m.semaines_80 = 0;
  }
  const classes = (e.membres || []).filter((m) => m.statut === 'actif' && m.pole !== 'direction' && m.comites).sort((a, b) => b.score - a.score).slice(0, 3);
  for (const m of classes) note(m, 'prime', 'salarié de la semaine', 5);
  return journal;
}

// Remplaçant : même pôle et même poste, autre personnalité (le profil précédent n'a pas marché).
export function nouveauMembre(ancien, { now = new Date(), existants = [] } = {}) {
  const P = ['Lina', 'Rayan', 'Jade', 'Nassim', 'Zoé', 'Ilyes', 'Maya', 'Samy', 'Nour', 'Axel', 'Kenza', 'Marius', 'Aya', 'Elias', 'Louna', 'Wassim'];
  const N = ['Delmas', 'Achour', 'Morin', 'Benoit', 'Gomez', 'Rahmani', 'Petit', 'Lucas', 'Bensaid', 'Marin', 'Tissot', 'Ziani', 'Colin', 'Valette'];
  const pris = new Set(existants.map((m) => m.nom));
  let h = hash(ancien.id + now.toISOString()), nom;
  do { nom = `${P[h % P.length]} ${N[(h >>> 7) % N.length]}`; h = Math.imul(h ^ 0x5bd1e995, 2654435761) >>> 0; } while (pris.has(nom));
  const id = nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
  return { id, nom, pole: ancien.pole, poste: ancien.poste, niveau: 'confirmé', personnalite: ancien.personnalite.includes('prudent') ? 'audacieux, prend des risques mesurés ; analytique, ne croit que les chiffres' : 'prudent, voit d’abord les risques ; empathique, se met à la place du public',
    gouts: ancien.gouts, parti_pris: 'apprend des erreurs de son prédécesseur : ' + (ancien.parti_pris || ''), defaut: 'nouveau, encore en rodage', veille: ancien.veille,
    statut: 'actif', score: 50, embauche: now.toISOString().slice(0, 10), remplace: ancien.id, historique: [] };
}

// --- Salle de rédaction (propositions de posts) et revue du planning --------------------------------------------------
const SCHEMA_PROPOSITION = { type: 'object', additionalProperties: false, required: ['format', 'titre', 'accroche', 'pourquoi', 'soirees'], properties: {
  format: { type: 'string' }, titre: { type: 'string' }, accroche: { type: 'string' }, pourquoi: { type: 'string' }, soirees: { type: 'array', items: { type: 'string' } } } };
const SCHEMA_VOTE = { type: 'object', additionalProperties: false, required: ['classement', 'critiques'], properties: {
  classement: { type: 'array', items: { type: 'string' } }, critiques: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'critique'], properties: { id: { type: 'string' }, critique: { type: 'string' } } } } } };
export async function salleDeRedaction({ effectif, ia, agenda = [], resultats = [], planning = {}, concurrence = null, now = new Date(), n = 8 }) {
  const auteurs = composerComite(effectif, { type: 'redaction' }, now.toISOString().slice(0, 10)).panel.concat(composerComite(effectif, { type: 'concours' }, now.toISOString()).panel).filter((m, i, l) => l.findIndex((x) => x.id === m.id) === i).slice(0, n);
  const contexte = `Soirées à venir (fiches) : ${JSON.stringify(agenda.slice(0, 40))}\nRésultats récents : ${JSON.stringify(resultats.slice(-10))}\nPlanning actuel : ${JSON.stringify(planning)}${concurrence ? `\nConcurrence et comptes comparables (ce qui marche chez eux) : ${JSON.stringify(concurrence).slice(0, 6000)}` : ''}`;
  const props = [];
  for (const m of auteurs) {
    try { const r = await ia(m.id, { system: `Tu joues ${fiche(m)} Équipe marketing de Teufy. Objectif : la vitalité de Teufy. Réponds en français, sans emoji.\n${REGLES}`, prompt: `${contexte}\n\nPropose UN post Instagram pour la semaine (format, titre, accroche, pourquoi il marchera d'après les résultats et ta veille, soirées concrètes de la liste). Rien d'inventé.`, schema: SCHEMA_PROPOSITION }); props.push({ id: `${m.id}-${now.toISOString().slice(0, 10)}`, auteur: m.id, nom: m.nom, poste: m.poste, ...r }); }
    catch { /* membre absent cette semaine */ }
  }
  const dec = responsable(effectif, 'Direction marketing');
  let vote = { classement: [], critiques: [] };
  if (props.length >= 2 && dec) { try { vote = await ia(dec.id, { system: `Tu joues ${fiche(dec)}\n${REGLES}`, prompt: `Propositions de l'équipe :\n${JSON.stringify(props, null, 1)}\n\nClasse les propositions de la meilleure à la moins bonne (ids), et donne à CHAQUE auteur une critique franche : pourquoi elle est retenue ou pourquoi elle ne l'est pas (ce qu'il doit changer pour être accepté).`, schema: SCHEMA_VOTE }); } catch { /* vote impossible */ } }
  const retenues = vote.classement.slice(0, 3);
  return { le: now.toISOString(), propositions: props.map((p) => ({ ...p, statut: retenues.includes(p.id) ? 'retenue' : 'refusee', critique: vote.critiques.find((c) => c.id === p.id)?.critique || '' })), classement: vote.classement };
}

export async function revuePlanning({ effectif, ia, planning = {}, resultats = [], now = new Date() }) {
  const p = { id: 'planning', type: 'planning', titre: 'Planning de la semaine', legende: JSON.stringify(planning) };
  return deliberer(p, { effectif, ia, now, resultats });
}

// Choix entre plusieurs posts préparés (directeur, 11/12/2026 : « prépare toujours plusieurs posts afin que le comité ne se retrouve
// jamais sans rien à choisir »). Seuls les posts approuvés (« valide ») peuvent gagner. Classement : un post prêt validé par le
// directeur (type « pret ») passe devant ; puis le plus de voix (publier = 1, corriger = 0,5, refuser = -1, rapporté au nombre de
// votants) ; à égalité, le post prévu au planning, puis l'ordre de préparation.
export function voixDe(d = {}) {
  const v = d.votes || {}; const n = (v.publier || 0) + (v.corriger || 0) + (v.refuser || 0);
  return n ? +(((v.publier || 0) + 0.5 * (v.corriger || 0) - (v.refuser || 0)) / n).toFixed(3) : 0;
}
export function choisirCandidat(candidats = []) {
  const ok = candidats.map((c, rang) => ({ ...c, rang, voix: voixDe(c.decision_comite) })).filter((c) => c.decision_comite?.decision === 'valide');
  ok.sort((a, b) => (b.pub?.type === 'pret') - (a.pub?.type === 'pret') || b.voix - a.voix || (b.prevu === true) - (a.prevu === true) || a.rang - b.rang);
  return ok[0] || null;
}

// --- Questions tranchées par le comité (directeur, 11/12/2026 : « laisse le comité répondre à ces questions ! ») -------------
// Une question de stratégie, de contenu, de planning ou de site n'est plus posée au directeur : elle va dans
// equipe/questions.json et le comité la tranche (avis individuels, puis décision de la direction marketing parmi les options).
// Restent au directeur seulement ses règles écrites : clés secrètes, crédit IA, validation des visuels de concours,
// collaborations, et tout ce qui demanderait d'inventer une information.
export const RESERVE_DIRECTEUR = /cl[ée]s? secr[eè]te|cr[ée]dit (de l')?ia|visuels? (d[eu]s? )?concours|collaboration|inventer/i;
export const reserveeAuDirecteur = (q = {}) => RESERVE_DIRECTEUR.test(`${q.question || ''} ${(q.options || []).join(' ')}`);
const schemaAvisQuestion = (options) => ({ type: 'object', additionalProperties: false, required: ['choix', 'argument'], properties: {
  choix: { type: 'string', enum: options }, argument: { type: 'string' } } });
const schemaDecisionQuestion = (options) => ({ type: 'object', additionalProperties: false, required: ['choix', 'motif', 'conditions'], properties: {
  choix: { type: 'string', enum: options }, motif: { type: 'string' }, conditions: { type: 'array', items: { type: 'string' } } } });
export async function trancherQuestion(q, { effectif, ia, now = new Date(), resultats = [] }) {
  const options = (q.options || []).filter(Boolean);
  if (options.length < 2) throw new Error(`question ${q.id} : au moins deux options`);
  if (reserveeAuDirecteur(q)) return { ...q, reserve_directeur: true };
  const c = composerComite(effectif, { type: 'question', titre: q.question }, q.id);
  const membres = [c.redac, c.da, ...c.panel].filter(Boolean);
  const avis = [];
  const contexte = `Question : ${q.question}\nContexte : ${q.contexte || '(aucun)'}\nOptions : ${options.map((o, i) => `${i + 1}. ${o}`).join(' ; ')}\nRésultats récents : ${JSON.stringify(resultats.slice(-10))}`;
  for (const m of membres) {
    try { const r = await ia(m.id, { system: `Tu joues ${fiche(m)} Équipe marketing de Teufy. Réponds en français, sans emoji.\n${REGLES}`, prompt: `${contexte}\n\nChoisis UNE option (texte exact) et donne ton argument en une ou deux phrases, d'après les résultats et ton métier.`, schema: schemaAvisQuestion(options) });
      if (options.includes(r?.choix)) avis.push({ id: m.id, nom: m.nom, poste: m.poste, choix: r.choix, argument: r.argument }); }
    catch { /* membre absent */ }
  }
  if (avis.length < 3 || !c.decideur) throw new Error(`question ${q.id} : comité impossible à réunir (${avis.length} avis)`);
  const d = await ia(c.decideur.id, { system: `Tu joues ${fiche(c.decideur)}\n${REGLES}`, prompt: `${contexte}\n\nAvis de l'équipe :\n${JSON.stringify(avis, null, 1)}\n\nTranche : choisis UNE option (texte exact), donne le motif et les conditions à respecter pour l'appliquer (règles de Teufy comprises).`, schema: schemaDecisionQuestion(options) });
  if (!options.includes(d?.choix)) throw new Error(`question ${q.id} : décision hors des options`);
  const votes = Object.fromEntries(options.map((o) => [o, avis.filter((a) => a.choix === o).length]));
  return { ...q, reponse: { choix: d.choix, motif: d.motif, conditions: d.conditions || [], votes, avis, par: `${c.decideur.nom} (${c.decideur.poste})`, le: now.toISOString().slice(0, 10) } };
}

// --- Revue du site par le comité (directeur, 11/12/2026 : « il gère aussi le site web ! son rôle est global ; il doit voir
// s'il y a des choses à améliorer, changer ou supprimer sur le site ou autre ») : pôles site, application, DA et communication
// proposent chacun un point concret ; la direction marketing et la DA retiennent ou refusent, avec une critique.
const SCHEMA_POINT_SITE = { type: 'object', additionalProperties: false, required: ['page', 'constat', 'action', 'proposition', 'priorite'], properties: {
  page: { type: 'string' }, constat: { type: 'string' }, action: { type: 'string', enum: ['ameliorer', 'changer', 'supprimer'] },
  proposition: { type: 'string' }, priorite: { type: 'string', enum: ['haute', 'moyenne', 'basse'] } } };
// Revue du fonctionnement (directeur, 11/12/2026 : « le comité aurait dû voir de lui-même que ce n'était pas possible de se réunir
// à 18 h pour un post qui doit sortir à 18 h ; il n'a pas fait son job ») : l'équipe examine sa propre organisation (horaires du robot,
// moment où le comité se réunit, retards constatés entre l'heure prévue et l'heure réelle, échecs) et dit ce qui empêche de bien
// publier à l'heure. Les points retenus sont mis en œuvre par Claude (equipe/fonctionnement.json).
const SCHEMA_POINT_FONCTIONNEMENT = { type: 'object', additionalProperties: false, required: ['sujet', 'constat', 'proposition', 'priorite'], properties: {
  sujet: { type: 'string' }, constat: { type: 'string' }, proposition: { type: 'string' }, priorite: { type: 'string', enum: ['haute', 'moyenne', 'basse'] } } };
export async function revueFonctionnement({ effectif, ia, fonctionnement = {}, now = new Date(), n = 4 }) {
  const jour = now.toISOString().slice(0, 10);
  const pris = new Set();
  const tirer = (pole, k) => disponibles(effectif).filter((m) => m.pole === pole && !pris.has(m.id)).sort((a, b) => (a.derniere_revue_fonctionnement || '').localeCompare(b.derniere_revue_fonctionnement || '') || (b.score - a.score)).slice(0, k).map((m) => (pris.add(m.id), m));
  const auteurs = [...tirer('evenementiel', 1), ...tirer('data', 1), ...tirer('redaction', 1), ...tirer('ingenierie', 1)].slice(0, n);
  const contexte = `Comment Teufy fonctionne aujourd'hui (horaires du robot, comité, publications récentes avec heure prévue et heure réelle, échecs) :\n${JSON.stringify(fonctionnement).slice(0, 12000)}`;
  const points = [];
  for (const m of auteurs) {
    try { const r = await ia(m.id, { system: `Tu joues ${fiche(m)} Équipe de Teufy, rôle global : tu contrôles aussi l'organisation de l'équipe et du robot. Réponds en français, sans emoji.\n${REGLES}`, prompt: `${contexte}\n\nDonne UN point concret de fonctionnement qui empêche de publier à l'heure ou de bien publier (délais, horaires, ordre des étapes, moment où le comité se réunit, échecs répétés) : le sujet, ce que tu constates (chiffres ci-dessus), ta proposition précise et sa priorité. Rien d'inventé.`, schema: SCHEMA_POINT_FONCTIONNEMENT });
      m.derniere_revue_fonctionnement = jour; points.push({ id: `fonct-${m.id}-${jour}`, auteur: m.id, nom: m.nom, poste: m.poste, ...r }); }
    catch { /* membre absent */ }
  }
  const dec = responsable(effectif, 'Direction marketing');
  let vote = { classement: [], critiques: [] };
  if (points.length >= 2 && dec) { try { vote = await ia(dec.id, { system: `Tu joues ${fiche(dec)}\n${REGLES}`, prompt: `Points de l'équipe sur le fonctionnement :\n${JSON.stringify(points, null, 1)}\n\nClasse-les du plus utile au moins utile (ids) et donne à CHAQUE auteur une critique franche : retenu ou non, et pourquoi.`, schema: SCHEMA_VOTE }); } catch { /* vote impossible */ } }
  const retenus = vote.classement.slice(0, 2);
  return { le: now.toISOString(), points: points.map((p) => ({ ...p, statut: retenus.includes(p.id) ? 'retenu' : 'refuse', critique: vote.critiques.find((c) => c.id === p.id)?.critique || '' })) };
}

export async function revueSite({ effectif, ia, site = {}, now = new Date(), n = 6 }) {
  const jour = now.toISOString().slice(0, 10);
  const pris = new Set();
  const tirer = (pole, k) => disponibles(effectif).filter((m) => m.pole === pole && !pris.has(m.id)).sort((a, b) => (a.derniere_revue_site || '').localeCompare(b.derniere_revue_site || '') || (b.score - a.score)).slice(0, k).map((m) => { pris.add(m.id); return m; });
  const auteurs = [...tirer('site', 2), ...tirer('app', 1), ...tirer('da', 1), ...tirer('communication', 1), ...tirer('data', 1)].slice(0, n);
  const contexte = `Le site teufyparty.com tel qu'il est en ligne (texte des pages principales, constats des contrôles) :\n${JSON.stringify(site).slice(0, 12000)}`;
  const points = [];
  for (const m of auteurs) {
    try { const r = await ia(m.id, { system: `Tu joues ${fiche(m)} Équipe de Teufy, rôle global : Instagram ET site. Réponds en français, sans emoji.\n${REGLES}`, prompt: `${contexte}\n\nDonne UN point concret à améliorer, changer ou supprimer sur le site, vu par ton métier : la page, ce que tu constates (cité du texte ci-dessus), l'action, ta proposition précise et sa priorité. Rien d'inventé : seulement ce que tu vois dans le texte.`, schema: SCHEMA_POINT_SITE });
      m.derniere_revue_site = jour; points.push({ id: `site-${m.id}-${jour}`, auteur: m.id, nom: m.nom, poste: m.poste, ...r }); }
    catch { /* membre absent */ }
  }
  const dec = responsable(effectif, 'Direction marketing');
  let vote = { classement: [], critiques: [] };
  if (points.length >= 2 && dec) { try { vote = await ia(dec.id, { system: `Tu joues ${fiche(dec)}\n${REGLES}`, prompt: `Points de l'équipe sur le site :\n${JSON.stringify(points, null, 1)}\n\nClasse-les du plus utile au moins utile (ids) et donne à CHAQUE auteur une critique franche : retenu ou non, et pourquoi.`, schema: SCHEMA_VOTE }); } catch { /* vote impossible */ } }
  const retenus = vote.classement.slice(0, 3);
  return { le: now.toISOString(), points: points.map((p) => ({ ...p, statut: retenus.includes(p.id) ? 'retenu' : 'refuse', critique: vote.critiques.find((c) => c.id === p.id)?.critique || '' })) };
}
