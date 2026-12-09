// Stories quotidiennes (12/11/2026, directeur : « montrer une vraie présence et inciter la communauté à nous parler ») :
// soirées de ce soir, offres des partenaires, questions et débats, repost de nos reels qui ont marché et qui sont encore
// utiles, coup de cœur d'un organisateur. Construites SANS IA, mêmes contrôles que les posts (affiches vérifiées, textes).
// L'API d'Instagram ne permet ni sondage, ni lien, ni mention cliquable en story : les questions se font « en message ».
import { avantageAlcool } from './lieux-regles.mjs'; // contrôle terrain 09/12 : jamais d'offre d'alcool en story
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f, d) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return d; } };
export const FICHIER_HISTO = 'contenus/stories.json';

const paris = (d, o) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...o }).format(d);
export const jourParis = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
const heureParis = (d) => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(d);
const jourSemaine = (d) => ({ Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 })[new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short' }).format(d)];

/** Programme du jour (heures de Paris) : 3 à 4 stories, en plus de la story qui relaie le post. */
// Stories prêtes (19/11/2026, concours Frigo 16) : visuels déjà faits, à publier tel jour à telle heure
// (contenus/stories-pretes.json : jour, h, cle, fichiers, valide). Jamais publiées sans « valide »: true (directeur, 19/11/2026).
export const storiesPretes = (now, liste = lire('contenus/stories-pretes.json', [])) => liste.filter((x) => x.valide === true && x.jour === jourParis(now) && Array.isArray(x.fichiers) && x.fichiers.length).map((x) => ({ h: x.h, type: `pret-${x.cle}`, fichiers: x.fichiers, jusqu: 23 }));
// 25/11/2026 : la story « dernier jour » du concours, prévue à 11 h, n'est jamais partie : le robot ne passe qu'entre 16 h et
// 23 h (heure de Paris) et une story n'était due que dans les 3 h suivant son heure. Une story prête validée reste due jusqu'à 23 h.
export function planDuJour(now) {
  const j = jourSemaine(now);
  return [
    ...storiesPretes(now),
    { h: 16, type: 'soirees', jusqu: 23 }, // « ce soir » : encore utile jusqu'à 23 h si un passage a échoué (20/11/2026)
    { h: 18, type: [1, 3, 5, 7].includes(j) ? 'offre' : 'repost' },
    { h: 20, type: 'question' },
    ...([4, 5, 6].includes(j) ? [{ h: 22, type: 'coeur' }] : []),
    // Astuces en story (directeur 13/11/2026 : « les reels explicatifs ne donnent pas envie, mieux en story »).
    ...([2, 3, 7].includes(j) ? [{ h: 17, type: 'astuce' }] : []),
    // Appel aux vidéos de soirée (13/11/2026) : le lundi, « envoie ta meilleure vidéo en WeTransfer, on la reposte ».
    ...(j === 1 ? [{ h: 19, type: 'videos' }] : []),
  ];
}

/** Story vraiment terminée : toutes ses images publiées, ou rien à montrer ce jour-là. Une story restée vide à cause
 *  d'une panne (rendu, API, quota : `erreur`) n'est PAS terminée : elle est reprise tant que sa fenêtre est ouverte
 *  (20/11/2026 : avant, une panne passagère la notait « vide » pour toute la journée et l'auto-contrôle la disait ok). */
/** Fichiers déposés chez nous qu'Instagram ira chercher : images ET vidéos copiées (repost). Avant le 30/11/2026, seules
 * les images étaient attendues en ligne : la vidéo du repost, déposée à l'instant, n'était pas encore sur le site quand
 * Instagram la demandait (erreur 2207076 les 26 et 28/11), et la story ne partait qu'au passage suivant. */
export const fichiersEnLigne = (plan = []) => plan.flatMap((p) => (p.frames || []).filter((x) => x.image || x.local).map((x) => x.image || x.video));
export const storyFaite = (x) => !!x && !x.manquantes?.length && !(x.vide && x.erreur);

/** Stories dues maintenant : heure passée (moins de 3 h de retard), pas encore faites aujourd'hui. */
export function storiesDues(now, histo = lire(FICHIER_HISTO, [])) {
  const jour = jourParis(now), h = heureParis(now);
  return planDuJour(now).filter((s) => h >= s.h && h < (s.jusqu ?? s.h + 3) && !histo.some((x) => x.jour === jour && x.type === s.type && storyFaite(x)));
}

/** Bilan d'une story prévue pour l'auto-contrôle : { ok } ou { probleme }, jamais « ok » sans preuve.
 *  `st` = entrée de planDuJour, `e` = entrée de contenus/stories.json (ou undefined), `h` = heure de Paris. */
export function bilanStory(st, e, h) {
  const fin = st.jusqu ?? st.h + 3;
  if (!e) return h >= fin ? { probleme: `story ${st.type} (${st.h} h) : pas publiée` } : { ok: `story ${st.type} : en attente` };
  if (e.vide && e.erreur) return h >= fin ? { probleme: `story ${st.type} : aucune image publiée (panne : ${String(e.erreur).slice(0, 120)})` } : { ok: `story ${st.type} : en panne (${String(e.erreur).slice(0, 80)}), reprise au prochain passage` };
  if (e.vide) return { ok: `story ${st.type} : rien de conforme à montrer aujourd'hui (rien publié plutôt qu'un visuel raté)` };
  if (e.manquantes?.length) return { probleme: `story ${st.type} : ${e.manquantes.length} image(s) pas publiée(s)` };
  if (!e.ids?.length) return { probleme: `story ${st.type} : notée faite sans aucune image en ligne` };
  if (e.absentes?.length) return { probleme: `story ${st.type} : ${e.absentes.length} image(s) acceptée(s) par l'API mais absente(s) des stories en ligne` };
  // 30/11/2026 (audit des fausses validations) : une story acceptée par l'API mais jamais relue sur Instagram n'est pas une
  // preuve. Tant que la fenêtre est ouverte, on attend (UNKNOWN temporaire) ; après, c'est un problème, jamais un « ok ».
  if (e.relue === false) return h >= fin ? { probleme: `story ${st.type} : ${e.ids.length} image(s) acceptée(s) par l'API mais jamais relue(s) sur Instagram (état inconnu)` } : { ok: `story ${st.type} : ${e.ids.length} image(s) acceptée(s), relecture sur Instagram en attente` };
  return { ok: `story ${st.type} : ${e.ids.length} image(s) en ligne` };
}

// --- Choix du contenu (sans IA) ------------------------------------------------------------------------
const recentes = (histo, type, jours, now) => histo.filter((x) => x.type === type && Date.parse(x.le) > now - jours * 864e5).flatMap((x) => x.cles || []);

/** Soirées de ce soir (sinon de demain), affiche vérifiée, les plus porteuses d'abord. */
export function soireesDuSoir(evts, now, { potentiel = () => 0.5, afficheOk = (e) => !!e.image } = {}) {
  const auj = jourParis(new Date(now - 5 * 3600e3));
  const soir = (d) => jourParis(new Date(Date.parse(d) - 5 * 3600e3));
  const demain = jourParis(new Date(Date.parse(`${auj}T12:00:00Z`) + 864e5));
  for (const [quand, jour] of [['Ce soir', auj], ['Demain', demain]]) {
    const l = evts.filter((e) => e.start && soir(e.start) === jour && afficheOk(e)).sort((a, b) => potentiel(b) - potentiel(a)).slice(0, 3);
    if (l.length) return { quand, soirees: l };
  }
  return null;
}

/** Offres des partenaires encore valables (avantages + codes promo), une différente à chaque fois. */
export function offreDuJour(config, now, histo = []) {
  const valide = (x) => !x.jusqu_au || Date.parse(`${x.jusqu_au}T23:59:59Z`) > now;
  const l = [
    ...(config.site?.avantages || []).filter((a) => valide(a) && !avantageAlcool(a)).map((a) => ({ cle: `av-${a.partenaire_nom}-${a.titre}`, titre: a.titre, partenaire: a.partenaire_nom, ville: a.ville, conditions: a.conditions, code: '', instagram: a.instagram })),
    ...(config.codes_promo || []).filter(valide).map((c) => ({ cle: `code-${c.code}`, titre: `${c.remise} avec le code ${c.code}`, partenaire: c.partenaire_nom || c.partenaire, ville: '', conditions: c.description, code: c.code, instagram: c.partenaire })),
  ];
  if (!l.length) return null;
  const deja = recentes(histo, 'offre', 6, now);
  return l.find((x) => !deja.includes(x.cle)) || l[Math.floor(now / 864e5) % l.length];
}

/** Question ou débat pas posé depuis 30 jours (story et posts confondus). */
export function questionDuJour(now, histo = [], { questions = lire('contenus/questions-stories.json', []), debats = lire('contenus/debats.json', []), postes = [] } = {}) {
  const deja = new Set([...recentes(histo, 'question', 30, now), ...postes]);
  // Vendredi et samedi : « tu manges où à 4 h ? » (les réponses alimentent la page Manger tard, après vérification).
  const j = jourSemaine(new Date(now));
  if ([5, 6].includes(j)) {
    const recFaim = new Set(recentes(histo, 'question', 12, now));
    const f = questions.filter((x) => x.theme === 'faim' && !recFaim.has(`q-${x.id}`));
    if (f.length) { const x = f[Math.floor(now / 864e5) % f.length]; return { cle: `q-${x.id}`, q: x.q, debat: false, faim: true }; }
  }
  const debat = Math.floor(now / 864e5) % 2 === 0;
  const q = questions.filter((x) => x.theme !== 'faim' && !deja.has(`q-${x.id}`)), d = debats.filter((x) => x.vecu !== false && !deja.has(`d-${x.id}`) && !deja.has(x.id)); // situations vécues seulement (test du partage)
  const pick = (l) => l[Math.floor(now / 864e5) % l.length];
  if ((debat && d.length) || !q.length) { if (!d.length) return null; const x = pick(d); return { cle: `d-${x.id}`, q: x.q, a: x.a, b: x.b, debat: true }; }
  const x = pick(q);
  return { cle: `q-${x.id}`, q: x.q, debat: false };
}

/** Reel à reposter : déjà publié depuis 7 jours, toujours utile (pas lié à une date), parmi les plus aimés. */
export function repostDuJour(hist, medias, now, histo = []) {
  const deja = recentes(histo, 'repost', 30, now);
  const datés = /weekend|week-end|techno|petits-prix|ce-soir|halloween|noel|nouvel|saint|fete|tekno|incontournables|bonplan|veille/i;
  const ok = hist.filter((h) => h.media && h.publication?.type === 'reel' && !datés.test(`${h.id} ${h.publication?.variante || ''}`)
    && !/actu/i.test(h.publication?.rubrique || '') && Date.parse(h.le || h.date) < now - 7 * 864e5 && !deja.includes(`r-${h.media}`));
  const parId = new Map(medias.map((m) => [m.id, m]));
  const cand = ok.map((h) => ({ h, m: parId.get(h.media) })).filter((x) => x.m?.media_url && x.m.media_type === 'VIDEO')
    .sort((a, b) => ((b.m.like_count || 0) + 3 * (b.m.comments_count || 0)) - ((a.m.like_count || 0) + 3 * (a.m.comments_count || 0)));
  return cand[0] ? { cle: `r-${cand[0].h.media}`, url: cand[0].m.media_url, titre: cand[0].h.titre || '' } : null;
}

/** Coup de cœur : la soirée la plus porteuse des 7 prochains jours d'un organisateur ou d'un lieu au compte vérifié. */
export function coupDeCoeur(evts, now, histo = [], { potentiel = () => 0.5, afficheOk = (e) => !!e.image, comptes = () => [] } = {}) {
  const deja = recentes(histo, 'coeur', 14, now);
  const l = evts.filter((e) => { const d = Date.parse(e.start); return d > now && d < now + 7 * 864e5 && afficheOk(e) && comptes(e).length && !deja.includes(`c-${e.name}`); })
    .sort((a, b) => potentiel(b) - potentiel(a));
  return l[0] ? { cle: `c-${l[0].name}`, soiree: l[0], compte: comptes(l[0])[0] } : null;
}

export const quandTexte = (d) => paris(new Date(d), { weekday: 'long', day: 'numeric', month: 'long' });

/** Astuce du jour (contenus/astuces-stories.json), pas répétée avant 30 jours. */
export function astuceDuJour(now, histo = [], { astuces = lire('contenus/astuces-stories.json', []) } = {}) {
  const deja = new Set(recentes(histo, 'astuce', 30, now));
  const l = astuces.filter((x) => !deja.has(`a-${x.id}`));
  const x = (l.length ? l : astuces)[Math.floor(now / 864e5) % (l.length || astuces.length || 1)];
  return x ? { cle: `a-${x.id}`, titre: x.titre, sous: x.sous } : null;
}
