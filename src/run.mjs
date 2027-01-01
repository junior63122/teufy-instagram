#!/usr/bin/env node
import { createHash } from 'node:crypto';
// Usage :
//   node src/run.mjs auto   [preparer|publier]   → la publication prévue aujourd'hui dans le calendrier (ou rien)
//   node src/run.mjs mois                          → aperçu des publications du mois (jamais publié)
//   node src/run.mjs collecter [--cerveau]         → relève les statistiques Instagram (apprentissage.json, RAPPORT.md)
//                                                    et, une fois par semaine, l'analyse IA gratuite (veille Meta, pourquoi, tests)
//   node src/run.mjs <type>[:variante] [preparer|publier]
//        types : incontournables:commercial, incontournables:techno, bonplan:petits-prix, bonplan:a-reserver,
//                debat, reel:weekend, reel:techno, reel:petits-prix
// Options : --dry-run  --now=2026-11-09T12:00:00Z  --fixtures=tests/fixtures
//           --quoi (affiche seulement la publication du jour)  --horaire (avec --quoi : attend l'heure apprise)
import { readFile, writeFile, rm, mkdir, appendFile, readdir, copyFile, rename, cp } from 'node:fs/promises';
import { existsSync, copyFileSync, readFileSync, readdirSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectEvents, filterEvents, enrich } from './sources.mjs';
import { TITRES_COMMERCIAL, fenetreNouvelAn } from './themes-posts.mjs';
import { windowFor, rolling, isoLocal, plage, slotOfDay, daysOfMonth, minutesUtcJourParis } from './dates.mjs';
import { isTechno, isUnderground } from './genres.mjs';
import { captionIncontournables, captionBonPlan, captionDebat, captionReel, captionOrgas, captionExplicatif, rng } from './captions.mjs';
import { nettoyerComptes, tagsPret, legendeFinale, abonnesDe, comptesConfirmes, comptesSursVeille, mentionsSuresVeille } from './comptes.mjs';
import { igConfig, publishCarousel, publishSingle, publishReel, publishStory, permalink, insights, followers, businessDiscovery, compteMedia, publicationInconnue } from './instagram.mjs';
const jourParisDe = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
import { TENDANCES, analyserComptes } from './tendances.mjs';
import { buildModel, chooser, selectBest, eventFeatures, collect, hash, loadData } from './learn.mjs';
import { filtrerCoherentes, controlePost, choixLibre, famillesRecentes } from './coherence.mjs';
import { nomDiapo, titreFrais, titreApresRetrait } from './titres.mjs';
import { BANQUE, BANQUE_VRAIES, LUMINEUSES, MISES_VRAIES, choisirMise, choisirPhoto, couverturePret, misesRecentes, photosRecentes, versVraies } from './photos.mjs';
import { lirePlan, ecrirePlan, engouements, planifierSuite, extrasDu, nettoyer, jourSource, replanifier, sectionRapport, SERIES, serieEnEchec } from './reactif.mjs';
import { theme } from './theme.mjs';
import { adresseVersionnee, servieIdentique, LOCAUX } from './medias-en-ligne.mjs';
import { dejaMontree, lieuAConfirmer } from './repetition.mjs';
import { estConcertAssis } from './qualite-soirees.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a === `--${n}` || a.startsWith(`--${n}=`));
const val = (n) => flag(n)?.split('=').slice(1).join('=');
const [cible = 'auto', etape = 'tout'] = args.filter((a) => !a.startsWith('--'));
const DRY = !!flag('dry-run') || process.env.DRY_RUN === 'true' || cible === 'mois';
const NOW = val('now') ? new Date(val('now')) : new Date();
const DEBUT_PASSAGE = Date.now(); // 16/12/2026 : limite de la boucle d'urgence du comité (fin du passage)
const MEDIA_DIR = path.join(ROOT, 'media');
const HIST_FILE = path.join(ROOT, 'historique.json');

const config = JSON.parse(await readFile(path.join(ROOT, 'config.json'), 'utf8'));
// Médias publiés sur Instagram : servis par le site (domaine propre s'il est branché, sinon l'adresse GitHub Pages).
const MEDIA_BASE = (config.site?.domaine ? `https://${config.site.domaine}/media` : process.env.MEDIA_BASE_URL || 'https://junior63122.github.io/teufy-instagram/media').replace(/\/$/, '');
// Crédit Gemini épuisé (config.llm.gemini_pause_jusqu_au) : la clé est retirée pour ce passage et tous les scripts lancés
// d'ici (décors, affiches, scénariste) ; les secours sans Gemini prennent le relais, les publications passent toujours.
{ const d = config.llm?.gemini_pause_jusqu_au; if (d && Date.now() < Date.parse(`${d}T00:00:00+01:00`) && process.env.GEMINI_API_KEY) { delete process.env.GEMINI_API_KEY; console.error(`Gemini en pause jusqu'au ${d} (crédit épuisé) : secours sans Gemini.`); } }
const R = config.reglages;
const hist = existsSync(HIST_FILE) ? JSON.parse(await readFile(HIST_FILE, 'utf8')) : [];
let PHOTO_COUV = null; // photo de couverture choisie pour la publication en cours (src/photos.mjs)
let VRAIE_COUV = false; // 08/12/2026 : couverture en vraie photo (pas d'étiquette IA)
let COUV_SECOURS = false; // couverture de reel tombée en secours (image de la vidéo) : signalée par l'auto-contrôle
let MISE_COUV; // mise en page de la couverture de la publication en cours (null = à choisir ; undefined = hors publication)
let ID_COUV = null; // créneau de la publication en cours : sa mise précédente est évitée (03/12/2026)
let COMITE_DIFFERE = false; // 11/12/2026 : plusieurs posts préparés, le comité les examine ensemble puis choisit (choisirParComite)
const AMORCE_PHOTOS = (() => { try { return JSON.parse(readFileSync(path.join(ROOT, 'contenus', 'photos-grille.json'), 'utf8')).amorce || []; } catch { return []; } })();
const usedHere = new Set(); // débats / bons plans déjà pris dans ce lancement (aperçu du mois)
const MODEL = buildModel();
// Heures de publication (UTC) : seulement celles qui laissent au moins une heure de rattrapage avant l'heure limite à Paris
// (12/11/2026 : le créneau 20h UTC = 21h à Paris ne laissait qu'un seul passage, et 21h UTC = 22h ne publiait jamais).
const CRENEAUX = (() => {
  const [mh, mm] = String(config.instagram?.heure_max_paris || '21:30').split(':').map(Number);
  const paris = (h) => { const d = new Date(NOW); d.setUTCHours(h, 7, 0, 0); return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(d)); };
  const ok = (R.creneaux_utc || []).map(Number).filter((h) => paris(h) * 60 + 7 <= mh * 60 + (mm || 0) - 60);
  return (ok.length >= 2 ? ok : [15, 16, 17, 18, 19]).map(String);
})();
// Heure de publication du jour (UTC), choisie selon ce qui a le mieux marché.
const creneauDuJour = (d) => chooser(MODEL, rng(`${slotOfDay(d).date}-creneau`)).pick('creneau', CRENEAUX, (x) => x);
// Heure UTC où un post du planning doit partir (même calcul pour le passage qui décide et pour l'historique).
// 20/12/2026 : l'historique ne gardait que le créneau tiré au sort (« 17 ») alors que le réel du samedi, second post du jour,
// était prévu à 18 h ; le comité comptait 70 min de retard au lieu de 10 et a proposé de déplacer ses réunions.
function heurePrevueSlot(s, d) {
  const premier = +creneauDuJour(d), dernier = Math.max(...CRENEAUX.map(Number));
  return s?.heure_utc != null ? Number(s.heure_utc) : s?.second ? Math.min(premier + Number(R.ecart_reel_h ?? 2) * (s.troisieme ? 2 : 1), dernier) : premier;
}

// --- Quelle(s) publication(s) ? --------------------------------------------

// Planning réactif (src/reactif.mjs) : jours déplacés par le robot selon les résultats, suites des publications qui décollent.
const PLAN = lirePlan();
const slotFor = (d) => { const s = slotOfDay(d); const src = jourSource(PLAN, 'post', s.jour); return src == null ? undefined : config.calendrier.find((c) => c.jour === src && c.rang === s.rang); };
const slotId = (s) => [s.type, s.variante, s.suite && 'suite'].filter(Boolean).join('-');
// Deux publications le même jour possibles (13/11/2026, directeur : « au minimum 3 reels et 4 posts par semaine, même
// s'il faut une vidéo et un post le même jour ») : le post du calendrier, puis le reel de config.calendrier_reels, au
// moins config.reglages.ecart_reel_h heures plus tard (sans dépasser le dernier créneau).
// Épisodes du Grand Débat déposés à la main (media/grand-debat/*.mp4 + .txt), le plus ancien non publié d'abord.
// Spots promo de Teufy (18/11/2026, directeur : « minimum 2 par semaine, des spots créatifs qui ne se ressemblent pas,
// certains sur certaines fonctionnalités, d'autres sur d'autres ; essaie des hooks différents, vois ceux qui marchent le
// mieux et améliore-toi ») : vidéos motion design faites à part (studio/generateur-gsap) et déposées dans media/spot-promo/
// (NN-sujet.mp4 + .txt légende + .couverture.txt + .json { accroche, fonctionnalites }). Quand plusieurs attendent,
// l'apprentissage choisit (choix « accroche-spot ») : le type d'accroche qui a le mieux marché passe en premier, avec
// toujours une part d'essai pour les autres.
function episodeGrandDebat(serie = 'grand-debat', choisir = null) {
  const dir = path.join(ROOT, 'media', serie); if (!existsSync(dir)) return null;
  const faits = new Set(hist.map((h) => h.concept).filter(Boolean));
  const attente = readdirSync(dir).filter((x) => x.endsWith('.mp4')).sort().filter((x) => !faits.has(`${serie}-${x.replace(/\.mp4$/, '')}`));
  const meta = (x) => { try { return JSON.parse(readFileSync(path.join(dir, x.replace(/\.mp4$/, '.json')), 'utf8')); } catch { return {}; } };
  const f = choisir && attente.length > 1 ? choisir(attente.map((x) => ({ f: x, ...meta(x) }))).f : attente[0];
  if (!f) return null;
  const base = f.replace(/\.mp4$/, ''), txt = path.join(dir, `${base}.txt`);
  const nom = serie === 'serie-nuit' ? 'Et toi, t\'aurais fait quoi ?' : serie === 'spot-promo' ? 'Teufy' : serie === 'tague-ton-pote' ? 'Tague ton pote' : 'Le Grand Débat';
  const legende = existsSync(txt) ? readFileSync(txt, 'utf8').trim() : `${nom} Tu votes quoi ? Un mot en commentaire.`;
  // Couverture aux couleurs de la DA (15/11/2026, directeur : « ne ruine pas la DA de la grille ») : NN-sujet.couverture.txt
  // = 1re ligne le titre de la couverture, 2e ligne (facultative) la photo de decors/da/ (sans .jpg).
  const cf = path.join(dir, `${base}.couverture.txt`);
  const [couvTitre, couvPhoto] = existsSync(cf) ? readFileSync(cf, 'utf8').split('\n').map((x) => x.trim()) : [];
  const m = meta(f);
  return { id: `${serie}-${base}`, video: path.join(dir, f), legende, titre: `${nom} · ${base.replace(/[-_]/g, ' ')}`, nom, couvTitre: couvTitre || legende.split('\n')[0].replace(/^Le Grand Débat #\d+\s*\u{1F94A}?\s*/u, '').slice(0, 60), couvPhoto: couvPhoto || null, accroche: m.accroche || null, fonctionnalites: m.fonctionnalites || [] };
}
// Un épisode du Grand Débat n'est prévu que s'il y en a un en attente (sinon le créneau reste libre).
// Clé d'une soirée (pour ne pas remontrer les mêmes soirées dans deux posts rapprochés).
const cleSoiree = (e) => e.url || `${e.name || e.nom}|${String(e.start || e.debut || '').slice(0, 10)}`;
// Série en échec (src/reactif.mjs, serieEnEchec) : le créneau passe à son remplaçant dès qu'un épisode de celui-ci attend.
const ECHECS = Object.fromEntries((config.calendrier_reels || []).filter((c) => c.remplacant).map((c) => [c.variante, serieEnEchec(loadData().posts, c.variante, { now: NOW })]));
for (const [serie, e] of Object.entries(ECHECS)) if (e) console.error(`${serie} ne marche pas (note ${e.note} sur ${e.episodes} épisodes, contre ${e.reference} pour les autres reels) : remplacé quand un épisode du remplaçant est prêt.`);
const remplace = (c) => (c.remplacant && ECHECS[c.variante] && episodeGrandDebat(c.remplacant) ? { ...c, variante: c.remplacant } : c);
const slotsFor = (d) => {
  const s = slotOfDay(d), srcReel = jourSource(PLAN, 'reel', s.jour);
  // Série sans épisode en attente : le reel de secours (`secours`, ex. un guide en vraies images) part à la place, le créneau n'est jamais vide.
  // Créneau promo : un spot promo en attente (media/spot-promo/) passe avant la promo automatique du studio.
  const spot = (c) => (c.variante === 'promo' && episodeGrandDebat('spot-promo') ? { ...c, variante: 'spot-promo' } : c);
  const base = [slotFor(d), ...(config.calendrier_reels || []).filter((c) => c.jour === srcReel).map(spot).map(remplace).map((c) => (SERIES.includes(c.variante) && !episodeGrandDebat(c.variante) ? (c.secours ? { ...c, variante: c.secours } : null) : c)).filter(Boolean).map((c) => ({ ...c, second: true }))].filter(Boolean);
  // Suites programmées après un engouement : en plus du reste, après les publications prévues (même écart).
  // Extra « à la place de » (remplace: 'post' ou 'reel') : il prend la place du post ou du reel prévu ce jour-là, pour rester
  // à 2 publications par jour (19/11/2026 : concours Frigo 16 à la place du reel guide, l'Édition Tekno reste).
  // Post prêt : jamais publié sans la validation du directeur (publication.json « valide »: true ; consigne du 19/11/2026).
  const pretValide = (x) => x.type !== 'pret' || (() => { try { return JSON.parse(readFileSync(path.join(ROOT, 'media', 'posts-prets', String(x.variante).replace(/[^a-z0-9-]/gi, ''), 'publication.json'), 'utf8')).valide === true; } catch { return false; } })();
  const aLaPlace = extrasDu(PLAN, s.date).filter(pretValide).find((x) => ['post', 'reel'].includes(x.remplace));
  if (aLaPlace) {
    const nouveau = { type: aLaPlace.type, variante: aLaPlace.variante || undefined, ...(aLaPlace.heure_utc != null ? { heure_utc: Number(aLaPlace.heure_utc) } : {}) };
    const i = aLaPlace.remplace === 'reel' ? base.findIndex((c) => c.type === 'reel') : base.findIndex((c) => c.type !== 'reel');
    if (i >= 0) base[i] = { ...nouveau, ...(base[i].second ? { second: true } : {}) };
    else if (aLaPlace.remplace === 'post') base.unshift(nouveau); else base.push({ ...nouveau, second: true });
    // « premier »: true : cette publication passe en premier dans la journée, les autres deviennent secondes.
    if (aLaPlace.premier) { const k = base.findIndex((c) => c.type === nouveau.type && c.variante === nouveau.variante); if (k > 0) { const [x] = base.splice(k, 1); delete x.second; base.unshift(x); for (const c of base.slice(1)) c.second = true; } else if (k === 0) delete base[0].second; }
  }
  const extras = extrasDu(PLAN, s.date).filter(pretValide).filter((x) => x !== aLaPlace).map((x) => (x.premier ? { type: x.type, variante: x.variante || undefined, premier: true, ...(x.heure_utc != null ? { heure_utc: Number(x.heure_utc) } : {}) } : { type: x.type, variante: x.variante || undefined, suite: true, second: true, troisieme: base.length > 1 }))
    .filter((x) => !SERIES.includes(x.variante) || episodeGrandDebat(x.variante));
  // 23/11/2026 (directeur : « la dernière publication date d'il y a deux jours, c'est absolument pas normal ») : jamais un jour
  // sans publication dans le fil ; un jour sans rien de prévu reçoit un post libre.
  // 08/12/2026 : levée par le directeur (« à toi de voir ce qui est le mieux ») : config.reglages.chaque_jour = false, les jours
  // sans format fort n'ont que des stories (3 posts forts par semaine touchaient plus de monde que 7 à 10 faibles).
  if (!base.length && !extras.length && config.reglages?.chaque_jour !== false) base.push({ type: 'libre' });
  // Extra « premier » sans remplacement (11/12/2026, directeur : « le post d'Ornella, poste-le vers 18 h ») : il passe en tête à son
  // heure (heure_utc), le post prévu du jour reste et devient second.
  const tete = extras.filter((x) => x.premier);
  if (tete.length) { for (const c of base) c.second = true; return [...tete, ...base, ...extras.filter((x) => !x.premier)]; }
  return [...base, ...extras];
};
const optionsLibre = (now) => choixLibre({ now, historique: hist, slots: slotsFor, jourDe: (d) => slotOfDay(d).date });
const dejaPublie = (s) => hist.some((h) => h.id === slotId(s) && h.date === slotOfDay(NOW).date);
const slotDuMoment = () => slotsFor(NOW).find((s) => !dejaPublie(s));

let jobs;
if (cible === 'collecter') {
  const ig = igConfig();
  if (!ig) { console.log('IG_ACCESS_TOKEN / IG_USER_ID absents : pas de statistiques.'); process.exit(0); }
  const t = await analyserComptes({ ig, api: { businessDiscovery }, force: !!flag('force') });
  if (!t.deja) console.log(`Tendances : ${Object.keys(t.comptes || {}).length} compte(s) analysé(s), ${Object.keys(t.hashtags || {}).length} hashtag(s) repéré(s).`);
  // Jeton Instagram : alerte (échec du workflow = e-mail de GitHub) s'il est invalide ou expire dans moins de 10 jours.
  const { etatJeton } = await import('./instagram.mjs');
  const jeton = await etatJeton(ig);
  if (jeton.permissions?.length) console.log(`Jeton Instagram : permissions ${jeton.permissions.join(', ')}`);
  if (!jeton.valide) { console.error(`::error::Jeton Instagram invalide (${jeton.message || 'expiré'}) : régénère IG_ACCESS_TOKEN dans les secrets GitHub.`); process.exitCode = 1; }
  else if (jeton.jours != null && jeton.jours < 10) { console.error(`::error::Le jeton Instagram expire dans ${jeton.jours} jour(s) (${jeton.expire.toISOString().slice(0, 10)}) : régénère IG_ACCESS_TOKEN dans les secrets GitHub.`); process.exitCode = 1; }
  else console.log(`Jeton Instagram valide${jeton.jours != null ? `, expire dans ${jeton.jours} jours` : ''}.`);
  const n = await collect({ hist, ig, api: { insights, followers, compteMedia } });
  console.log(`Statistiques mises à jour pour ${n} publication(s). Voir RAPPORT.md`);
  for (const c of replanifier(PLAN, loadData(), config, NOW)) console.log(`Planning réactif : ${c.texte}`);
  await ecrirePlan(PLAN);
  // Analyse hebdomadaire par IA gratuite (veille Meta, pourquoi, nouveaux tests), une fois par semaine.
  const derniere = TENDANCES.derniere_analyse ? new Date(TENDANCES.derniere_analyse) : null;
  // Rythme du « cerveau » (veille Instagram + analyse + nouveaux tests) : chaque jour par défaut (config.llm.cerveau_jours).
  const rythme = Number(config.llm?.cerveau_jours ?? 1);
  if (flag('cerveau') || !derniere || (NOW - derniere) / 86400e3 >= Math.max(0.9, rythme - 0.1)) {
    const { analyserSemaine } = await import('./cerveau.mjs');
    try {
      const res = await analyserSemaine({ now: NOW });
      if (res) {
        const f = path.join(ROOT, 'contenus', 'tendances.json');
        const t = JSON.parse(await readFile(f, 'utf8'));
        t.derniere_analyse = NOW.toISOString();
        await writeFile(f, JSON.stringify(t, null, 2) + '\n');
        await collect({ hist, ig, api: { insights, followers } }); // régénère RAPPORT.md avec l'analyse
      }
    } catch (err) { console.error(`Analyse hebdomadaire impossible : ${err.message}`); }
  }
  await appendFile(path.join(ROOT, 'RAPPORT.md'), sectionRapport(PLAN)); // ce que le robot a changé tout seul
  process.exit(0);
}
// Auto-contrôle du jour (19/11/2026, directeur : « tout ce qui doit être publié doit être publié, et tu dois contrôler que ça
// l'a été ; un ok ne suffit pas »). À chaque passage : ce qui était prévu aujourd'hui, ce qui est vraiment en ligne (relu sur
// Instagram), les couvertures, les stories. Journal dans contenus/controle-publication.json. Tout manque passé l'heure
// limite ou toute publication non conforme fait échouer l'étape (e-mail de GitHub) ; un manque avant l'heure limite est
// repris par le passage horaire suivant.
if (cible === 'controle') {
  const { verifierMedia } = await import('./instagram.mjs');
  const S = await import('./stories.mjs');
  const ig = igConfig();
  const jour = slotOfDay(NOW).date;
  const hp = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(NOW).split(':').map(Number);
  const [mh, mm] = String(config.instagram?.heure_max_paris || '21:30').split(':').map(Number);
  const passe = hp[0] * 60 + hp[1] > mh * 60 + (mm || 0);
  const lignes = [], problemes = [];
  for (const sl of slotsFor(NOW)) {
    const sid = slotId(sl), h = hist.find((x) => x.id === sid && x.date === jour);
    // 23/11/2026 : un post prévu à 17 h 07 et toujours absent à 19 h 11 était noté « ok ». Passé son créneau d'une heure, il est
    // signalé « EN RETARD » (sans faire échouer l'étape avant l'heure limite : le passage suivant le reprend).
    const prevu = heurePrevueSlot(sl, NOW) * 60 + 7;
    // 21/12/2026 : à 23 h 26 UTC le 20/12 (0 h 26 à Paris, donc déjà le jour du 21/12), le post prévu le 21 à 17 h 07 était
    // noté « EN RETARD » : l'heure UTC du jour d'avant était comparée à l'heure prévue du jour de Paris. On compte désormais
    // les minutes UTC depuis minuit à Paris (négatives juste après minuit).
    const hUtc = minutesUtcJourParis(NOW);
    if (!h) { (passe ? problemes : lignes).push(`${sid} : ${passe ? 'PAS PUBLIÉ aujourd\'hui' : hUtc > prevu + 60 ? `EN RETARD (prévu à ${new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(Date.UTC(NOW.getUTCFullYear(), NOW.getUTCMonth(), NOW.getUTCDate(), 0, prevu))).replace(':', ' h ')}, repris au prochain passage)` : 'pas encore publié (repris au prochain passage)'}`); continue; }
    // 11/12/2026 : post retiré d'Instagram par le directeur (infos fausses) : ni panne, ni republication.
    if (h.supprime) { lignes.push(`${sid} : supprimé par le ${h.supprime.par || 'directeur'} le ${h.supprime.le || '?'}, pas republié`); continue; }
    if (!ig || !h.media) { lignes.push(`${sid} : noté publié (${h.lien || 'sans lien'}), non relu (pas d'accès Instagram)`); continue; }
    const p = h.publication || {};
    const v = await verifierMedia(h.media, ig, { /* le format réellement publié (un carrousel peut remplacer un reel en secours, 23/11/2026) */ type: p.type ? (p.type === 'reel' || (p.type === 'pret' && !(p.nb_images > 0)) /* réel prêt (vidéo, 28/11/2026) */ ? 'reel' : p.nb_images > 1 ? 'carrousel' : 'image') : h.duree || /reel/.test(sid) ? 'reel' : p.nb_images > 1 ? 'carrousel' : 'image', images: p.nb_images > 1 ? p.nb_images : undefined, legende: p.legende });
    const pb = [...v.problemes, ...(Array.isArray(h.verifie) ? h.verifie.filter((x) => !v.problemes.includes(x)) : [])];
    if (pb.length) problemes.push(`${sid} (${h.lien || h.media}) : ${pb.join(' ; ')}`);
    else lignes.push(`${sid} : en ligne et conforme (${h.lien})`);
  }
  const fh = path.join(ROOT, S.FICHIER_HISTO);
  const histo = existsSync(fh) ? JSON.parse(readFileSync(fh, 'utf8')) : [];
  const hPar = hp[0];
  for (const st of S.planDuJour(NOW)) {
    if (hPar < st.h) continue;
    const b = S.bilanStory(st, histo.find((x) => x.jour === jour && x.type === st.type), hPar);
    if (b.probleme) problemes.push(b.probleme); else lignes.push(b.ok);
  }
  // Relais Facebook (25/12/2026) : reprise de chaque post des dernières 36 h pas encore en ligne et conforme sur teufy_official.
  // Un échec Facebook ne devient un problème (étape en échec) qu'après l'heure limite ; permission manquante = simple ligne.
  const facebook = [];
  try {
    const FB = await import('./facebook.mjs');
    const fe = path.join(ROOT, 'contenus', 'facebook.json');
    const etat = FB.lireEtat(fe);
    for (const { cle, e } of await FB.reprendreFacebook(etat, FB.fbConfig(config), { now: NOW })) {
      const b = FB.bilanFacebook(cle, e);
      facebook.push(b.texte);
      (b.probleme && passe ? problemes : lignes).push(b.texte);
    }
    await FB.ecrireEtat(fe, etat);
  } catch (err) { facebook.push(`Facebook : contrôle impossible (${err.message.slice(0, 120)})`); lignes.push(facebook.at(-1)); }
  console.log(`Auto-contrôle du ${jour} (${hp[0]}h${String(hp[1]).padStart(2, '0')} à Paris) :`);
  for (const l of lignes) console.log(`  ok  ${l}`);
  for (const l of problemes) console.error(`::error::Auto-contrôle : ${l}`);
  const fj = path.join(ROOT, 'contenus', 'controle-publication.json');
  const journal = existsSync(fj) ? JSON.parse(readFileSync(fj, 'utf8')) : { _note: 'Auto-contrôle des publications (src/run.mjs controle), à chaque passage horaire. Le plus récent en dernier.', jours: [] };
  // 14/12/2026 : heures réelles des passages (UTC) gardées pour l'équipe : l'horaire GitHub « 7 9-22 » n'est pas ce qui tourne
  // vraiment (GitHub saute ou retarde ses horaires ; seul le déclencheur externe est à l'heure).
  const avant = journal.jours.find((x) => x.jour === jour);
  const passages = [...new Set([...(avant?.passages || []), NOW.toISOString().slice(11, 16)])].sort();
  journal.jours = [...journal.jours.filter((x) => x.jour !== jour), { jour, le: NOW.toISOString(), passages, ok: lignes, problemes }].slice(-30);
  if (facebook.length) journal.jours.at(-1).facebook = facebook; // relais Facebook du passage (25/12/2026)
  await writeFile(fj, JSON.stringify(journal, null, 1) + '\n');
  if (problemes.length) process.exitCode = 1;
  else if (!ig) console.log('  Aucun manque dans le journal, mais rien n\'a été relu sur Instagram (pas d\'accès) : ce n\'est pas une preuve.');
  else console.log('  Tout ce qui devait être publié à cette heure est en ligne et conforme.');
  process.exit();
}
if (cible === 'reactif') {
  // Toutes les 2 h au plus (passages horaires) : chiffres frais des publications du robot de moins de 48 h.
  const ig = igConfig();
  if (!ig) { console.log('IG_ACCESS_TOKEN / IG_USER_ID absents : pas de contrôle réactif.'); process.exit(0); }
  if (PLAN.dernier_controle && (NOW - new Date(PLAN.dernier_controle)) / 3600e3 < 1.9 && !flag('force')) { console.log('Contrôle réactif déjà fait il y a moins de 2 h.'); process.exit(0); }
  PLAN.dernier_controle = NOW.toISOString();
  nettoyer(PLAN, NOW);
  const recents = [];
  for (const h of hist.filter((x) => x.media && x.publication && (NOW - new Date(x.le)) / 3600e3 >= 2 && (NOW - new Date(x.le)) / 3600e3 <= 48)) {
    const metrics = await insights(h.media, h.publication.type === 'reel', ig).catch(() => null);
    if (metrics) recents.push({ media: h.media, id: h.id, type: h.publication.type, variante: h.publication.variante, titre: h.titre || h.publication.titre, metrics });
  }
  const top = engouements(recents, loadData().posts);
  for (const e of top) { const r = planifierSuite(PLAN, e, NOW, { episodeDispo: (sr) => !!episodeGrandDebat(sr) }); if (r) console.log(r.texte || `Suite programmée le ${r.date} : ${slotId(r)} (${e.raison})`); if (r?.urgent) console.error(`::warning::${r.texte}`); }
  console.log(`Contrôle réactif : ${recents.length} publication(s) récente(s), ${top.length} engouement(s).`);
  await ecrirePlan(PLAN);
  process.exit(0);
}
// Planning Instagram des 14 prochains jours (22/11/2026, directeur : « mets-moi le planning Instagram dans la partie admin,
// comme pour TikTok ») : mêmes règles que le robot (slotsFor, heure apprise, écart du 2e créneau, stories du jour),
// écrit dans contenus/planning-instagram.json et affiché sur /pilotage/. Simple aperçu : rien n'est publié d'ici.
async function ecrirePlanningInstagram(jours = 14) {
  const { planDuJour } = await import('./stories.mjs');
  const parisH = (h) => { const d = new Date(NOW); d.setUTCHours(h, 7, 0, 0); return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(d).replace(':', ' h '); };
  const sortie = [];
  for (let k = 0; k < jours; k++) {
    const d = new Date(NOW.getTime() + k * 864e5);
    const date = slotOfDay(d).date;
    let pubs = [];
    try { pubs = slotsFor(d); } catch (err) { console.error(`Planning Instagram : ${date} illisible (${err.message})`); }
    const premier = +creneauDuJour(d), dernier = Math.max(...CRENEAUX.map(Number));
    sortie.push({ date, pause: R.pause_publication || null,
      publications: pubs.map((s) => {
        const h = s.second ? Math.min(premier + Number(R.ecart_reel_h ?? 2) * (s.troisieme ? 2 : 1), dernier) : premier;
        const fait = hist.find((x) => x.id === slotId(s) && x.date === date);
        return { id: slotId(s), type: s.type, variante: s.variante || null, heure: parisH(h), suite: !!s.suite, fait: !!fait, lien: fait?.permalink || fait?.lien || null };
      }),
      stories: planDuJour(d).map((x) => ({ heure: `${x.h} h`, type: x.type, cle: x.cle || null })) });
  }
  await writeFile(path.join(ROOT, 'contenus', 'planning-instagram.json'), JSON.stringify({ le: new Date().toISOString(), jours: sortie }, null, 1) + '\n');
  return sortie;
}
// Réunion de l'équipe marketing (src/equipe-robot.mjs). --si-lundi : seulement le lundi (heure de Paris), une fois.
if (cible === 'equipe') {
  const jourP = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(NOW);
  const lundi = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short' }).format(NOW) === 'Mon';
  // 15/12/2026 (directeur : « ils n'ont pas vu que t'avais pas de publications ? ») : vigie sans IA à chaque passage, avant tout le
  // reste ; elle convoque la réunion extraordinaire tenue juste après.
  try { const { alerteSansPublication } = await import('./equipe-robot.mjs'); const a = alerteSansPublication({ config, now: NOW }); if (a) console.log(a.join('\n')); } catch (err) { console.error(`Vigie des publications : ${err.message}`); }
  const { convocationDue, marquerConvocationTenue } = await import('./equipe-robot.mjs');
  const convocation = convocationDue(NOW); // réunion extraordinaire convoquée (directeur ou comité lui-même), tenue à n'importe quel jour
  // 12/12/2026 : la réunion extraordinaire, coupée à 12 min par le robot, n'était jamais finie ni marquée tenue et recommençait
  // à chaque passage horaire. Plafond IA sous la limite de l'étape : la réunion finit (parties restantes notées « impossibles »),
  // le compte rendu est écrit et la convocation marquée tenue.
  (await import('./llm.mjs')).plafondGlobalIA(Date.now() + (Number(process.env.REUNION_BUDGET_MIN) || 9) * 60e3);
  if (process.argv.includes('--si-lundi') && !convocation && (!lundi || existsSync(path.join(ROOT, 'equipe', 'reunions', `${jourP}.md`)))) {
    // Hors réunion : les questions en attente sont tranchées par le comité à n'importe quel passage (directeur, 11/12/2026).
    const { questionsOuvertes, trancherQuestionsEnAttente, retardRecent, revueFonctionnementDuJour } = await import('./equipe-robot.mjs');
    // Retard de publication constaté : l'équipe revoit son fonctionnement sans attendre lundi (directeur, 11/12/2026).
    if (retardRecent({ now: NOW })) { try { const r = await revueFonctionnementDuJour({ config, now: NOW }); if (r) console.log(r.join('\n')); } catch (err) { console.error(`Revue du fonctionnement : ${err.message}`); } }
    if (questionsOuvertes().length) { console.log((await trancherQuestionsEnAttente({ config, now: NOW })).join('\n')); process.exit(0); }
    console.log('Réunion de l’équipe : pas aujourd’hui.'); process.exit(0);
  }
  const web = (() => { try { const x = JSON.parse(readFileSync(path.join(ROOT, 'evenements-web.json'), 'utf8')); return Array.isArray(x) ? x : x.evenements || []; } catch { return []; } })();
  const { stylesSurFiche } = await import('./genres.mjs');
  const agenda = web.filter((e) => e.name && Date.parse(e.start) > NOW.getTime() && Date.parse(e.start) < NOW.getTime() + 21 * 864e5)
    .map((e) => ({ nom: e.name, debut: e.start, lieu: [e.venue, e.city].filter(Boolean).join(', '), prix: e.price ?? null, styles_sur_la_fiche: stylesSurFiche(e) ? (e.tags || []).slice(0, 4) : [], source: e.url }));
  const { reunionHebdo } = await import('./equipe-robot.mjs');
  const compteRendu = await reunionHebdo({ config, now: NOW, agenda, convocation });
  console.log(compteRendu);
  if (convocation) marquerConvocationTenue(convocation.id, NOW);
  { const { reprendreReunion } = await import('./equipe-robot.mjs'); const r = reprendreReunion(compteRendu, convocation, NOW); if (r) console.log(`Réunion non tenue (aucun avis) : reprise convoquée pour ${r.le}.`); }
  process.exit(0);
}
if (cible === 'planning') { const p = await ecrirePlanningInstagram(); for (const j of p) console.log(j.date, j.publications.map((x) => `${x.heure} ${x.id}`).join(' | ')); process.exit(0); }

// Échéance de la préparation (03/12/2026) : les passages de 15 h 07 et 16 h 07 ont tourné 110 min (coupés par GitHub,
// aucun post). Passé ce délai, plus aucun appel d'IA n'est lancé : la préparation finit sans IA et le post sort.
if (etape === 'preparer') (await import('./llm.mjs')).plafondGlobalIA(Date.now() + (Number(process.env.PREP_BUDGET_MIN) || 80) * 60e3);

if (cible === 'auto') {
  const s = slotDuMoment();
  if (flag('quoi')) {
    let rep = s ? slotId(s) : 'rien';
    let enAvance = false;
    // Pause : la nouvelle direction artistique doit être validée avant toute publication automatique.
    if (R.pause_publication) { console.error(`Publications automatiques en pause : ${R.pause_publication}`); rep = 'rien'; }
    if (s?.type === 'reel' && config.studio?.reels_en_pause) { console.error(`Reels en pause : ${config.studio.reels_en_pause}`); rep = 'rien'; }
    if (s && hist.some((h) => h.id === slotId(s) && h.date === slotOfDay(NOW).date)) rep = 'rien'; // déjà publié aujourd'hui
    else if (s && flag('horaire')) {
      // Heure imposée par le planning (extra « heure_utc », 27/11/2026 : réel du samedi avancé à 18 h à Paris).
      const choisi = heurePrevueSlot(s, NOW);
      // Comité réuni en avance (directeur, 11/12/2026 : « le comité doit se réunir bien avant l'heure de post, sinon il ne pourra
      // jamais poster à l'heure ») : « --avance » répond le post à préparer dans les heures qui précèdent (comite_avance_h).
      // 6 h (directeur, 11/12/2026 : « il devrait se réunir 6 h avant, afin que si un post ne convient pas, il puisse refaire
      // plusieurs passages de création et de réunion ») : chaque passage horaire de cette fenêtre refait création et comité tant
      // qu'aucun post n'est approuvé ; dès qu'il y en a un, les passages suivants n'y touchent plus.
      const avance = Number(config.instagram?.comite_avance_h ?? 6);
      enAvance = rep !== 'rien' && NOW.getUTCHours() < choisi && NOW.getUTCHours() >= choisi - avance && !dejaPrepare(rep, NOW);
      if (NOW.getUTCHours() < choisi) { console.error(`Publication prévue vers ${choisi}h UTC.`); rep = 'rien'; }
      // Jamais de post tard le soir (le 11/11, un rattrapage est parti à 22h58) : au-delà de 21h30 à Paris, le post du
      // jour n'est plus publié par les passages de rattrapage (config.instagram.heure_max_paris pour changer).
      const hp = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(NOW).split(':').map(Number);
      const [mh, mm] = String(config.instagram?.heure_max_paris || '21:30').split(':').map(Number);
      // 25/11/2026 : un passage en retard de GitHub (lancé à 23h50 UTC) a publié à 0h55 : après minuit, l'heure de Paris
      // repassait sous la limite. On exige maintenant aussi une heure minimale (heure_min_paris, 12h par défaut).
      const [nh, nm] = String(config.instagram?.heure_min_paris || '12:00').split(':').map(Number);
      if (rep !== 'rien' && (hp[0] * 60 + hp[1] > mh * 60 + (mm || 0) || hp[0] * 60 + hp[1] < nh * 60 + (nm || 0))) { console.error(`Trop tard pour publier (${hp[0]}h${String(hp[1]).padStart(2, '0')} à Paris, limite ${mh}h${String(mm || 0).padStart(2, '0')}).`); rep = 'rien'; }
    }
    if (flag('avance')) rep = enAvance && s ? slotId(s) : 'rien';
    await output('slot', rep === 'rien' ? '' : rep);
    console.log(rep);
    process.exit(0);
  }
  if (!s) { console.log(`Rien de prévu le ${slotOfDay(NOW).date} dans le calendrier.`); process.exit(0); }
  jobs = [{ slot: s, now: NOW }];
} else if (cible === 'stories') {
  // Stories du jour (src/stories.mjs) : « stories --quoi » = nombre dues, « stories preparer », « stories publier ».
  jobs = [];
} else if (cible === 'mois') {
  jobs = daysOfMonth(NOW).flatMap((d) => slotsFor(d).map((slot) => ({ slot, now: d })));
  console.log(`Aperçu du mois : ${jobs.length} publications`);
} else {
  const [type, variante] = cible.split(':');
  jobs = [{ slot: { type, variante }, now: NOW }];
}

let cache;
async function events() {
  if (!cache) {
    const fixtures = val('fixtures');
    let webEvents = [];
    if (!fixtures) {
      // Soirées trouvées sur le web et chez les organisateurs Instagram (IA gratuite), cache de quelques jours.
      const { rechercherSoirees } = await import('./recherche.mjs');
      try {
        const ig = igConfig();
        webEvents = (await rechercherSoirees({ config, now: NOW, ig, api: ig ? { businessDiscovery } : {}, force: !!flag('recherche') })).evenements || [];
      } catch (err) { console.error(`Recherche web impossible : ${err.message}`); webEvents = (await import('./recherche.mjs')).lireCache().evenements || []; }
    }
    cache = await collectEvents(config, { root: ROOT, debugDir: path.join(ROOT, 'out', 'debug'), fixturesDir: fixtures && path.resolve(fixtures), webEvents });
    // Soirées démenties (contenus/soirees-retirees.json) : retirées partout, même si une billetterie les annonce encore.
    { const { estRetiree } = await import('./coherence.mjs'); const avant = cache.events.length; cache.events = cache.events.filter((e) => !estRetiree(e)); if (cache.events.length < avant) console.log(`  → ${avant - cache.events.length} soirée(s) démentie(s) retirée(s)`); }
    console.log('Sources :');
    for (const r of cache.report) console.log(`  ${r.source.padEnd(8)} ${r.erreur ? '✗ ' + r.erreur : `${r.evenements} événement(s)`}  ${r.url || ''}`);
    console.log(`  → ${cache.events.length} événement(s) uniques au total`);
  }
  return cache.events;
}

// Site internet : agenda des soirées vérifiées, régénéré chaque jour (index.html + site/).
if (cible === 'site') {
  // Planning TikTok (src/tiktok.mjs) : à chaque passage, même si le site est déjà à jour (créneaux du jour).
  try { (await import('./tiktok.mjs')).construireTiktok({ now: NOW }); } catch (err) { console.error(`TikTok : planning impossible (${err.message})`); }
  try { await ecrirePlanningInstagram(); } catch (err) { console.error(`Planning Instagram : impossible (${err.message})`); }
  // Tableau de bord du directeur (/pilotage/, même code que /tiktok/), à chaque passage.
  try { (await import('./pilotage.mjs')).construirePilotage({ now: NOW }); } catch (err) { console.error(`Pilotage : tableau de bord impossible (${err.message})`); }
  // Une fois par jour suffit (sauf --force) : l'agenda change peu dans la journée.
  const marque = path.join(ROOT, 'site', '.maj');
  // Une fois par jour, ou dès qu'une nouvelle actu ou une nouvelle soirée est arrivée (rubrique « Actus » alimentée par la veille).
  const actusF = path.join(ROOT, 'contenus', 'actus.json');
  const evF = path.join(ROOT, 'evenements-web.json');
  const empreinte = async (f) => (existsSync(f) ? createHash('sha1').update(await readFile(f)).digest('hex').slice(0, 10) : '');
  // 22/11/2026 : le code du site compte aussi (un changement de script ou de style n'était mis en ligne qu'au passage
  // suivant d'une nouvelle soirée : la mesure des visites est restée plusieurs heures sans effet).
  const code = (await Promise.all(['site/app.js', 'site/style.css', 'src/site.mjs', 'src/site-contenus.mjs', 'src/site-langues.mjs'].map((f) => empreinte(path.join(ROOT, f))))).join('');
  const signature = `${isoLocal(NOW)}|${await empreinte(actusF)}|${await empreinte(evF)}|${createHash('sha1').update(code).digest('hex').slice(0, 10)}`;
  if (!flag('force') && existsSync(marque) && (await readFile(marque, 'utf8')).trim() === signature) { console.log('Site déjà à jour.'); process.exit(0); }
  const { construireSite } = await import('./site.mjs');
  const LLM_SITE = await import('./llm.mjs');
  // Heure limite globale de la mise à jour (le passage de la veille coupe à 15 min) : toutes les étapes à IA s'arrêtent avant,
  // et la construction des pages garde au moins 4 minutes.
  const FIN_SITE = Date.now() + (Number(process.env.SITE_BUDGET_MIN) || 12) * 60e3;
  LLM_SITE.plafondGlobalIA(FIN_SITE - 4 * 60e3);
  const igSite = igConfig();
  const { rechercherFrance, rechercherOccitanie } = await import('./recherche.mjs');
  // Rubriques France et Occitanie (22/11/2026) : leur recherche se relançait à chaque passage tant qu'elle n'avait pas réussi,
  // et avec l'IA gratuite saturée elle prenait les 15 minutes du passage : le site n'était plus reconstruit. Désormais :
  // 5 minutes au plus, puis pas de nouvel essai avant 6 h (en attendant, leurs soirées déjà trouvées restent affichées).
  const ESSAI_REG = path.join(ROOT, 'contenus', 'regions-essai.json');
  const dernierEssai = (() => { try { return Date.parse(JSON.parse(readFileSync(ESSAI_REG, 'utf8')).le) || 0; } catch { return 0; } })();
  const sansRegions = Date.now() - dernierEssai < 6 * 3600e3 && !flag('force');
  const avant = process.env.SANS_RECHERCHE;
  if (sansRegions) process.env.SANS_RECHERCHE = '1';
  else { writeFileSync(ESSAI_REG, JSON.stringify({ le: new Date().toISOString() }) + '\n'); LLM_SITE.echeanceIA(Date.now() + 5 * 60e3); }
  const france = await rechercherFrance({ config, now: NOW }).catch((err) => { console.error(`France : ${err.message}`); return { evenements: [] }; });
  // Occitanie : rubrique du site uniquement (les posts Instagram restent 100 % Côte d'Azur).
  const occitanie = await rechercherOccitanie({ config, now: NOW }).catch((err) => { console.error(`Occitanie : ${err.message}`); return { evenements: [] }; });
  if (avant === undefined) delete process.env.SANS_RECHERCHE; else process.env.SANS_RECHERCHE = avant;
  // Soirées des API officielles (Eventbrite, Ticketmaster) des rubriques France et Occitanie (22/11/2026, directeur : « ce n'est pas
  // que la Côte d'Azur, mais aussi les grandes villes ») : ajoutées à leurs rubriques, sans doublon.
  try {
    const { rubriqueDe } = await import('./sources.mjs'); const { PAS_SOIREE } = await import('./recherche.mjs');
    const { pourJeunes } = await import('./qualite-soirees.mjs'); // orgue, classique, thé dansant… : pas pour les jeunes (24/11/2026)
    const lireEv = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, 'contenus', f), 'utf8')).evenements || []; } catch { return []; } };
    // 01/01/2027 : + les fiches saisies par l'équipe hors de la Côte (evenements-manuels.json, source officielle relue : Klofama à
    // Interférence, Dub to Techno au Rex), sinon elles n'apparaissaient dans aucune rubrique.
    const manuels = (() => { try { return JSON.parse(readFileSync(path.join(ROOT, 'evenements-manuels.json'), 'utf8')).filter((e) => e?.name && e.start && !isNaN(Date.parse(e.start))).map((e) => ({ source: 'teufy', ...e, start: new Date(Date.parse(e.start)).toISOString(), ...(e.end ? { end: new Date(Date.parse(e.end)).toISOString() } : {}), manuel: true })); } catch { return []; } })();
    const api = [...lireEv('api-billetteries.json'), ...lireEv('agendas.json'), ...manuels.filter((e) => rubriqueDe(e) !== 'cote')]; // + agendas ouverts (DATAtourisme, OpenAgenda)
    const ajouter = (cible, rub) => { const vus = new Set((cible.evenements ||= []).map((e) => e.url || `${e.name}|${String(e.start).slice(0, 10)}`));
      for (const e of api) if (rubriqueDe(e) === rub && Date.parse(e.start) > Date.now() - 6 * 3600e3 && !vus.has(e.url) && !PAS_SOIREE.test(`${e.name} ${e.description || ''}`) && pourJeunes(e)) cible.evenements.push(e); };
    ajouter(france, 'france'); ajouter(occitanie, 'occitanie');
  } catch { /* pas encore de relevé des API */ }
  LLM_SITE.echeanceIA();
  // Soirées de la Côte (recherche, Instagram, billetteries) : 6 minutes d'IA au plus, le site doit sortir dans le passage.
  LLM_SITE.echeanceIA(Date.now() + 6 * 60e3);
  const evCote = await events();
  LLM_SITE.echeanceIA();
  // Rubriques France et Occitanie : même règle « pour les jeunes » que la Côte (directeur, 24/11/2026).
  // 08/12/2026 (panel tour 4) : textes qui contredisent la fiche (Urban Nation 6 € / « 10 € », « porte à minuit »), superlatifs et emoji.
  // 08/12/2026 (panel tour 5) : hors de notre zone, une soirée de la recherche web sans aucun lien précis (seulement la page lieu
  // d'un club d'Aix, textes inventés) n'est pas vérifiable : pas montrée ; affiches de programme mises de côté.
  { const { pourJeunes, verifierFiche, sourceVerifiable, affichesNonSpecifiques, sansSourceDeListe } = await import('./qualite-soirees.mjs'); const { filtrerAgenda } = await import('./filtre-agenda.mjs'); for (const r of [france, occitanie]) r.evenements = affichesNonSpecifiques(filtrerAgenda(sansSourceDeListe(r.evenements || []).filter(pourJeunes)).soirees.map(verifierFiche).filter(sourceVerifiable)); } // 01/01/2027 : jamais une fiche tirée d'une page de liste commune (sansSourceDeListe)
  // Contrôle terrain du 26/12/2026 (« Soirées Nouvel An à Nîmes », source sans rapport, démentie) : les soirées démenties
  // (contenus/soirees-retirees.json) sont aussi retirées des rubriques France et Occitanie, pas seulement de la Côte.
  { const { estRetiree } = await import('./coherence.mjs'); for (const r of [france, occitanie]) r.evenements = (r.evenements || []).filter((e) => !estRetiree(e)); }
  await construireSite({ events: evCote, eventsFrance: france.evenements || [], eventsOccitanie: occitanie.evenements || [], hist, config, now: NOW, ig: igSite, api: igSite ? { businessDiscovery, compteMedia } : {} });
  await writeFile(marque, signature + '\n');
  process.exit(0);
}

// Aperçu du mois : on efface seulement les aperçus (dossiers datés), jamais les médias à garder (stories « à la une »…).
if (cible === 'mois') for (const d of await readdir(MEDIA_DIR).catch(() => [])) if (/^\d{4}-\d{2}-\d{2}-/.test(d)) await rm(path.join(MEDIA_DIR, d), { recursive: true, force: true });
const echecs = [];
if (cible === 'stories') {
  const S = await import('./stories.mjs');
  if (flag('quoi')) { console.log(S.storiesDues(NOW).length); process.exit(0); }
  if (etape === 'preparer' || etape === 'tout') await storiesPreparer(S);
  if (etape === 'publier' || etape === 'tout') await storiesPublier(S);
  process.exit(0);
}
// Banque de photos de la DA enrichie chaque jour (23/11/2026, directeur : « tout se ressemble, même les photos »), avant de préparer
// le premier post du jour ; jamais bloquant (une panne de l'image ne retarde pas la publication).
if (cible === 'auto' && (etape === 'preparer' || etape === 'tout') && jobs.length) { try { await enrichirDA(); } catch (err) { console.error(`Banque DA : ${err.message}`); } }
for (const j of jobs) {
  const id = cible === 'mois' ? `${isoLocal(j.now)}-${slotId(j.slot)}` : slotId(j.slot);
  try {
    // Post déjà préparé et approuvé par le comité aujourd'hui (passage en avance) : on publie celui-là, sans tout refaire.
    const dejaPret = cible === 'auto' && (etape === 'preparer' || etape === 'tout') && dejaPrepare(id, j.now);
    if (dejaPret) console.log(`[${id}] déjà préparé et approuvé par le comité (${dejaPret}) : publié tel quel à l'heure prévue.`);
    if ((etape === 'preparer' || etape === 'tout') && !dejaPret) {
      // 11/12/2026 (directeur : « prépare toujours plusieurs posts afin que le comité ne se retrouve jamais sans rien à choisir ») :
      // en passage automatique, le post prévu et d'autres formats sont préparés sans comité, puis le comité les examine tous et choisit.
      // Post prêt dont le directeur a ordonné la publication par écrit (« publication_ordonnee », 11/12/2026 : « allez, poste-la ! ») :
      // publié tel quel, sans autre candidat ni comité (le directeur passe avant le comité).
      const ordonne = j.slot.type === 'pret' && ordreDuDirecteur(j.slot.variante);
      const avecChoix = cible === 'auto' && !DRY && !ordonne && (config.equipe?.candidats ?? 3) > 1;
      COMITE_DIFFERE = avecChoix;
      try {
      try { await prepare(j.slot, j.now, id); }
      catch (err) {
        // Jour sans IA disponible (crédit épuisé, panne) : plutôt que de ne rien publier, le carrousel des soirées
        // à venir, construit sans IA, part à la place du reel (même créneau, même identifiant pour l'historique).
        // Texte refusé par le contrôle : le carrousel des soirées (déjà contrôlé) part à la place.
        if (cible === 'auto' && /Texte refusé|Post incohérent/.test(err.message) && j.slot.type !== 'incontournables') { console.error(`[${id}] ✗ ${err.message} → carrousel des soirées à la place.`); await prepareSecours(j, id, err); }
        // Carrousel Guide sans 3 adresses vérifiées : reel Flash à la place (le post sort toujours).
        else if (cible === 'auto' && ['guide', 'libre'].includes(j.slot.type) && /Guide/.test(err.message)) { console.error(`[${id}] ✗ ${err.message} → reel Flash à la place.`); await prepare({ type: 'reel', variante: 'flash' }, j.now, id); }
        else if (cible === 'auto' && j.slot.type === 'reel' && /IA|Scénariste|reel écrit/i.test(err.message)) {
          console.error(`[${id}] ✗ ${err.message} → format de secours sans IA (30/11/2026 : jamais deux fois le même genre le même jour).`);
          await prepareSecours(j, id, err);
        } else {
        // Toute autre panne (bug, fichier abîmé…) : la publication du jour sort quand même (règle « les publications
        // passent toujours ») avec le premier format de secours qui se prépare, et l'erreur est signalée.
        if (cible !== 'auto' || /valid/i.test(err.message)) throw err;
        console.error(`::error::[${id}] préparation impossible : ${err.message}`);
        await prepareSecours(j, id, err);
        }
      }
      } catch (err) { if (!avecChoix) throw err; console.error(`[${id}] post prévu impossible (${err.message}) : le comité choisira parmi les autres.`); }
      finally { COMITE_DIFFERE = false; }
      if (avecChoix) await choisirParComite(j, id);
    }
    if (etape === 'publier' || etape === 'tout') await publishPrepared(id);
  } catch (err) {
    console.error(`[${id}] ✗ ${err.message}`);
    echecs.push(id);
  }
}
if (echecs.length) die(`Échec : ${echecs.join(', ')}`);

// --- Préparation ------------------------------------------------------------

// Ordre écrit du directeur de publier un post prêt (publication.json « publication_ordonnee ») : renvoie sa phrase, sinon ''.
function ordreDuDirecteur(variante) {
  try { const m = JSON.parse(readFileSync(path.join(ROOT, 'media', 'posts-prets', String(variante || '').replace(/[^a-z0-9-]/gi, ''), 'publication.json'), 'utf8')); return m.valide === true && typeof m.publication_ordonnee === 'string' && m.publication_ordonnee.length > 10 ? m.publication_ordonnee : ''; } catch { return ''; }
}

// Post de media/<id>/ préparé le même jour (heure de Paris) et approuvé par le comité : renvoie l'heure de préparation, sinon ''.
function dejaPrepare(id, now) {
  try {
    const p = JSON.parse(readFileSync(path.join(MEDIA_DIR, String(id).replace(/[^a-z0-9-]/gi, ''), 'publication.json'), 'utf8'));
    if (p.comite?.decision !== 'valide' || !p.prepare_le) return '';
    const le = new Date(p.prepare_le);
    if (Number.isNaN(+le) || jourParisDe(le) !== jourParisDe(now) || le > new Date(+now + 60e3)) return '';
    return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(le);
  } catch { return ''; }
}

// Identifiant du créneau sans le suffixe des candidats (« incontournables-techno--choix2 » → « incontournables-techno »).
function baseId(id) { return String(id).replace(/--choix\d+$/, ''); }

// Choix par le comité (directeur, 11/12/2026 : « prépare toujours plusieurs posts afin que le comité ne se retrouve jamais sans rien
// à choisir ») : le post prévu est déjà dans media/<id>/ (ou absent s'il n'a pas pu se préparer) ; d'autres formats qui marchent
// (src/secours.mjs) sont préparés dans media/<id>--choixN/, sans comité. Le comité examine chaque candidat (faits, avis, débat,
// décision) ; parmi les posts approuvés, il garde celui qui a le plus de voix (le post prévu à égalité, et toujours un post prêt
// validé par le directeur s'il est approuvé). Le gagnant prend la place de media/<id>/, les autres sont effacés. Aucun approuvé :
// rien n'est publié.
async function choisirParComite(j, id) {
  const { secoursPossibles, genresDuJour, libelleSecours } = await import('./secours.mjs');
  const { comiteChoisir } = await import('./equipe-robot.mjs');
  const N = Math.max(2, config.equipe?.candidats ?? 3);
  const lirePub = (d) => { try { return JSON.parse(readFileSync(path.join(MEDIA_DIR, d, 'publication.json'), 'utf8')); } catch { return null; } };
  const candidats = [];
  const prevu = lirePub(id);
  if (prevu) candidats.push({ id, dossier: id, pub: prevu, prevu: true });
  const deja = genresDuJour(MEDIA_DIR, jourParisDe(j.now), id);
  if (prevu?.type) deja.add(prevu.type);
  // 24/12/2026 : « 10 € max » trois jours de suite (21-23/12) car le 1er candidat de secours est le bon plan : une famille publiée la veille
  // ou aujourd'hui (bon plan, guide) n'est plus préparée comme candidat.
  for (const f of famillesRecentes({ now: j.now, historique: hist, jourDe: (d) => slotOfDay(d).date })) deja.add(f);
  const autres = secoursPossibles(prevu ? { type: prevu.type, variante: prevu.variante } : j.slot, deja);
  COMITE_DIFFERE = true;
  try {
    for (const sl of autres) {
      if (candidats.length >= N) break;
      const cid = `${id}--choix${candidats.length + 1}`;
      try { await prepare(sl, j.now, cid); const pub = lirePub(cid); if (pub) candidats.push({ id: cid, dossier: cid, pub, format: libelleSecours(sl) }); }
      catch (err) { console.error(`[${id}] candidat ${libelleSecours(sl)} impossible : ${err.message}`); await rm(path.join(MEDIA_DIR, cid), { recursive: true, force: true }); }
    }
  } finally { COMITE_DIFFERE = false; }
  // 28/12/2026 (27/12 : 36 présentations du même post refusé pour les mêmes phrases, 1 894 appels à Claude Haiku, plafond mensuel
  // atteint, aucun post) : mémoire des refus du jour (archives du comité, tous passages confondus). Avant chaque présentation, les
  // phrases que le comité a refusées plusieurs fois sont retirées sans IA, et un post identique à un post déjà refusé n'est jamais
  // représenté (aucun appel payé pour une réponse connue). La boucle ne s'arrête pas pour autant : autre format, autre tirage.
  const { refusDuJour, empreintePost, retirerPhrasesVisees } = await import('./equipe-robot.mjs');
  const jourComite = prevu?.date || jourParisDe(j.now);
  let memoire = refusDuJour({ jour: jourComite, id });
  const presentes = new Set();
  const assainir = async (c) => {
    // 28/12/2026 (comité, avis simulés : « Où sortir cette semaine » refusé trois fois pour des faits absents des fiches) : sans IA,
    // juste avant le comité, chaque prix, heure et style de la légende est remis d'après la fiche ou retiré (src/legende-sourcee.mjs).
    if (c.pub?.legende && c.pub.soirees?.length && ['incontournables', 'bonplan'].includes(c.pub.type)) {
      const { verifierLegende } = await import('./legende-sourcee.mjs');
      const v = verifierLegende(c.pub.legende, c.pub.soirees, { now: c.pub.coherence?.now ? new Date(c.pub.coherence.now) : j.now });
      if (v.legende !== c.pub.legende) {
        console.log(`[${id}] « ${c.pub.titre || c.pub.type} » : légende vérifiée contre les fiches (${v.retraits.length} retrait(s)) : ${v.retraits.join(' ; ')}`);
        c.pub = { ...c.pub, legende: v.legende, faits_verifies_sans_ia: v.retraits };
        await writeFile(path.join(MEDIA_DIR, c.dossier, 'publication.json'), JSON.stringify(c.pub, null, 2));
        await writeFile(path.join(MEDIA_DIR, c.dossier, 'legende.txt'), v.legende + '\n').catch(() => {});
      }
      const { periodeTitre } = await import('./coherence.mjs');
      const pt = periodeTitre(c.pub.titre, c.pub.soirees, c.pub.coherence?.now ? new Date(c.pub.coherence.now) : j.now);
      if (pt) { console.error(`[${id}] « ${c.pub.titre} » (${c.id}) : ${pt} ; pas présenté au comité.`); if (c.dossier !== id) await rm(path.join(MEDIA_DIR, c.dossier), { recursive: true, force: true }); return false; }
    }
    const l = retirerPhrasesVisees(c.pub.legende, [], memoire.recurrentes);
    if (l) {
      c.pub = { ...c.pub, legende: l, phrases_retirees_sans_ia: true };
      await writeFile(path.join(MEDIA_DIR, c.dossier, 'publication.json'), JSON.stringify(c.pub, null, 2));
      await writeFile(path.join(MEDIA_DIR, c.dossier, 'legende.txt'), l + '\n').catch(() => {});
    }
    const e = empreintePost(c.pub);
    if (memoire.empreintes.has(e) || presentes.has(e)) {
      console.error(`[${id}] « ${c.pub.titre || c.pub.type} » (${c.id}) identique à un post déjà présenté ou refusé : pas représenté au comité.`);
      if (c.dossier !== id) await rm(path.join(MEDIA_DIR, c.dossier), { recursive: true, force: true });
      return false;
    }
    presentes.add(e);
    return true;
  };
  const filtrerNeufs = async (liste) => { const ok = []; for (const c of liste) if (await assainir(c)) ok.push(c); return ok; };
  const retenus = await filtrerNeufs(candidats);
  candidats.splice(0, candidats.length, ...retenus);
  // Tous déjà refusés tels quels (passage relancé) : un autre format, sans IA pour le préparer, plutôt qu'un comité pour rien.
  if (!candidats.length) {
    const dejaAutres = new Set([...genresDuJour(MEDIA_DIR, jourParisDe(j.now), id), ...famillesRecentes({ now: j.now, historique: hist, jourDe: (d) => slotOfDay(d).date })]);
    COMITE_DIFFERE = true;
    try {
      for (const sl of secoursPossibles(j.slot, dejaAutres)) {
        if (candidats.length >= N) break;
        const cid = `${id}--choix${candidats.length + 1 + retenus.length + 10}`;
        try { await prepare(sl, j.now, cid); const pub = lirePub(cid); const n = pub && { id: cid, dossier: cid, pub, format: libelleSecours(sl) }; if (n && await assainir(n)) candidats.push(n); }
        catch (err) { console.error(`[${id}] candidat ${libelleSecours(sl)} impossible : ${err.message}`); await rm(path.join(MEDIA_DIR, cid), { recursive: true, force: true }); }
      }
    } finally { COMITE_DIFFERE = false; }
  }
  console.log(`[${id}] ${candidats.length} post(s) préparé(s) pour le comité : ${candidats.map((c) => `« ${c.pub.titre || c.pub.type} »`).join(', ') || 'aucun'}`);
  try {
    if (!candidats.length) throw new Error('Comité marketing : aucun post à examiner (tous les formats ont échoué ou ont déjà été refusés tels quels)');
    const examinerBrut = (liste) => comiteChoisir(liste.map((c) => ({ ...c, pub: { ...c.pub, id: c.id }, dir: path.join(MEDIA_DIR, c.dossier) })), { config });
    // Après chaque examen, la mémoire des refus est relue (archives) et complétée par la réponse (même sans archive).
    const examiner = async (liste) => {
      const r = await examinerBrut(liste);
      memoire = refusDuJour({ jour: jourComite, id });
      for (const x of r.candidats || []) {
        if (x.decision !== 'refuse') continue;
        const c = liste.find((y) => y.id === x.id); if (c) memoire.empreintes.add(empreintePost(c.pub));
      }
      return r;
    };
    let res = await examiner(candidats);
    // Urgence (directeur, 16/12/2026 : « si le comité ne valide pas un post, ça doit être une urgence ; il faut ultra rapidement un
    // autre post avec les modifs, pour qu'en 10-15 min au plus il valide le post ») : dans le même passage, les posts refusés sont
    // corrigés selon les corrections exigées (légende réécrite, aucun fait ajouté) et un format pas encore présenté est préparé ;
    // le comité les réexamine aussitôt, sans limite de tours (directeur, 16/12/2026 : « tant qu'il valide pas ça doit continuer »).
    // 16/12/2026, le même jour (directeur : « tant qu'il valide pas, ça doit continuer ! ») : plus de nombre de tours ; la boucle
    // tourne jusqu'à un post approuvé, dans la limite du temps du passage (URGENCE_FIN_MIN après le début du passage). Si le temps
    // manque, un nouveau passage est relancé aussitôt (fichier out/relancer-comite, lu par le workflow), sans attendre l'heure suivante.
    const U = config.equipe || {}, t0 = Date.now(), finPassage = DEBUT_PASSAGE + (Number(process.env.URGENCE_FIN_MIN) || Number(U.urgence_fin_passage_min) || 75) * 60e3;
    const { reviserLegende } = await import('./equipe-robot.mjs');
    const delai = finPassage - t0;
    const echoues = new Set();
    for (let tour = 1; !res.gagnant && Date.now() < finPassage; tour++) {
      const refuses = res.candidats.filter((r) => r.decision === 'refuse').sort((a, b) => (b.voix || 0) - (a.voix || 0)); // les mieux notés d'abord
      if (!refuses.length && res.candidats.every((r) => r.decision === 'absent')) {
        // Comité impossible à réunir (IA saturée) : courte pause, puis les mêmes posts sont réexaminés.
        console.error(`::warning::[${id}] urgence (tour ${tour}) : comité impossible à réunir (IA), nouvel essai dans 60 s.`);
        await new Promise((r) => setTimeout(r, 60e3));
        const memes = candidats.filter((c) => res.candidats.some((r) => r.id === c.id));
        res = await examiner(memes);
        continue;
      }
      console.error(`::warning::[${id}] URGENCE (tour ${tour}) : aucun post approuvé, corrections et nouveau post soumis au comité tout de suite.`);
      const nouveaux = [];
      for (const r of refuses.slice(0, 2)) {
        const c = candidats.find((x) => x.id === r.id); if (!c || !r.corrections?.length) continue;
        // D'abord sans IA : retrait des phrases citées par le comité (et de celles refusées plusieurs fois aujourd'hui) ; l'IA ne
        // réécrit que si ce retrait ne change rien.
        const legende = retirerPhrasesVisees(c.pub.legende, r.corrections, memoire.recurrentes) || await reviserLegende(c.pub, r.corrections, { config });
        if (!legende) { console.error(`[${id}] urgence : « ${c.pub.titre || c.pub.type} » non corrigeable sans inventer (révision refusée).`); continue; }
        const cid = `${id}--choix${candidats.length + nouveaux.length + 1}`;
        await rm(path.join(MEDIA_DIR, cid), { recursive: true, force: true });
        await cp(path.join(MEDIA_DIR, c.dossier), path.join(MEDIA_DIR, cid), { recursive: true });
        const pub = { ...c.pub, legende, corrections_appliquees: r.corrections, corrige_de: c.id };
        await writeFile(path.join(MEDIA_DIR, cid, 'publication.json'), JSON.stringify(pub, null, 2));
        const n = { id: cid, dossier: cid, pub, format: `${c.format || c.pub.type} corrigé` };
        if (await assainir(n)) nouveaux.push(n);
      }
      // Un format pas encore présenté (type et variante), en dehors des genres déjà publiés aujourd'hui.
      const presente = (sl) => candidats.some((c) => c.pub?.type === sl.type && (c.pub?.variante || '') === (sl.variante || ''));
      // 28/12/2026 : le type du post prévu n'écarte plus l'autre liste du même type (27/12 : « incontournables » prévu, donc la
      // liste techno jamais essayée ; seul le post prévu était refait, 36 fois). Restent écartés les genres déjà publiés aujourd'hui
      // ou la veille (famillesRecentes) et chaque format déjà présenté.
      const dejaAutres = new Set([...genresDuJour(MEDIA_DIR, jourParisDe(j.now), id), ...famillesRecentes({ now: j.now, historique: hist, jourDe: (d) => slotOfDay(d).date })]);
      const formats = [...secoursPossibles(j.slot, deja), ...secoursPossibles(j.slot, dejaAutres)].filter((sl, i, a) => a.findIndex((x) => x.type === sl.type && x.variante === sl.variante) === i);
      COMITE_DIFFERE = true;
      try {
        // Un format qui n'a pas pu se préparer dans ce passage n'est pas retenté à chaque tour (27/12 : petits prix et guide refaits 36 fois).
        for (const sl of formats.filter((sl) => !presente(sl) && !echoues.has(libelleSecours(sl)))) {
          if (Date.now() - t0 > delai) break;
          const cid = `${id}--choix${candidats.length + nouveaux.length + 1}`;
          try { await prepare(sl, j.now, cid); const pub = lirePub(cid); const n = pub && { id: cid, dossier: cid, pub, format: libelleSecours(sl) }; if (n && await assainir(n)) { nouveaux.push(n); break; } }
          catch (err) { echoues.add(libelleSecours(sl)); console.error(`[${id}] urgence : ${libelleSecours(sl)} impossible : ${err.message}`); await rm(path.join(MEDIA_DIR, cid), { recursive: true, force: true }); }
        }
        // Moins de 2 nouveaux posts : le post prévu est refait (autre tirage : titre, soirées, photo, mise en page), phrases déjà
        // refusées retirées ; identique à un post déjà refusé, il n'est pas présenté.
        if (nouveaux.length < 2 && Date.now() - t0 < delai) {
          const cid = `${id}--choix${candidats.length + nouveaux.length + 1}`;
          try { await prepare(j.slot, j.now, cid); const pub = lirePub(cid); const n = pub && { id: cid, dossier: cid, pub, format: 'post prévu refait' }; if (n && await assainir(n)) nouveaux.push(n); }
          catch (err) { console.error(`[${id}] urgence : post prévu refait impossible : ${err.message}`); await rm(path.join(MEDIA_DIR, cid), { recursive: true, force: true }); }
        }
      } finally { COMITE_DIFFERE = false; }
      if (!nouveaux.length) { console.error(`[${id}] urgence : aucun nouveau post possible.`); break; }
      candidats.push(...nouveaux);
      res = await examiner(nouveaux);
      console.log(`[${id}] urgence tour ${tour} (${Math.round((Date.now() - t0) / 60e3)} min) : ${res.gagnant ? `« ${res.gagnant.id} » approuvé` : 'toujours aucun post approuvé'}.`);
    }
    if (!res.gagnant) { try { mkdirSync(path.join(ROOT, 'out'), { recursive: true }); writeFileSync(path.join(ROOT, 'out', 'relancer-comite'), `${id}\n`); } catch { /* relance facultative */ } }
    if (!res.gagnant) throw new Error(`Comité marketing : aucun des ${candidats.length} posts approuvé (${res.candidats.map((c) => `${c.id} ${c.decision}`).join(', ')})`);
    const g = candidats.find((c) => c.id === res.gagnant.id);
    if (g.dossier !== id) { await rm(path.join(MEDIA_DIR, id), { recursive: true, force: true }); await rename(path.join(MEDIA_DIR, g.dossier), path.join(MEDIA_DIR, id)); }
    // Légende corrigée dans le même tour par le comité (16/12/2026) : c'est elle qui part.
    // 31/12/2026 (contrôle du soir) : le post « libre » a été validé « avec corrections » (8 corriger, 0 refuser) et il est parti tel
    // quel, sans les corrections. Post validé : les phrases que ses corrections citent sont retirées sans IA (aucun mot ajouté, la
    // date, le nom et le lieu d'une soirée restent toujours).
    if (!res.gagnant.legende_corrigee) {
      const cs = res.candidats.find((c) => c.id === res.gagnant.id)?.corrections || [];
      const l = cs.length ? retirerPhrasesVisees(g.pub.legende, cs) : null;
      if (l) { res.gagnant.legende_corrigee = l; res.gagnant.corrections_appliquees = cs; console.log(`[${id}] corrections du comité appliquées au post validé (phrases citées retirées).`); }
    }
    if (res.gagnant.legende_corrigee) { g.pub = { ...g.pub, legende: res.gagnant.legende_corrigee, corrections_appliquees: res.gagnant.corrections_appliquees }; await writeFile(path.join(MEDIA_DIR, id, 'legende.txt'), res.gagnant.legende_corrigee + '\n').catch(() => {}); }
    const pub = { ...g.pub, id, prepare_le: new Date().toISOString(), comite: { decision: 'valide', motif: res.gagnant.motif, votes: res.gagnant.votes, le: res.gagnant.le, choix: res.candidats.map((c) => ({ id: baseId(c.id) === c.id ? c.id : c.id.replace(/^.*--/, ''), titre: c.titre, decision: c.decision, voix: c.voix })) } };
    await writeFile(path.join(MEDIA_DIR, id, 'publication.json'), JSON.stringify(pub, null, 2));
    console.log(`[${id}] le comité a choisi « ${pub.titre || pub.type} » parmi ${candidats.length} posts.`);
  } finally {
    for (const c of candidats) if (c.dossier !== id) await rm(path.join(MEDIA_DIR, c.dossier), { recursive: true, force: true });
  }
}


// Formats de secours, dans l'ordre, sans IA : carrousel des soirées, puis vidéos déjà prêtes (spots, « Tague ton pote »).
async function prepareSecours(j, id, erreur) {
  // 23/11/2026 : la liste était une constante déclarée après la boucle principale (« Cannot access 'SECOURS' before
  // initialization ») : aucun secours ne partait et le post du jour sautait. Elle est maintenant dans la fonction.
  // 25/11/2026 : plus de spot promo en secours (directeur : « on avait dit qu'on arrêtait les réels comme ça »).
  // 27/11/2026 : le carrousel du vendredi n'a pas trouvé 3 affiches officielles et le secours a publié un « Tague ton pote »,
  // format arrêté le jour même. Plus aucun format arrêté en secours : d'autres carrousels de soirées, puis le guide d'adresses.
  // 30/11/2026 : liste et ordre dans src/secours.mjs ; un genre déjà publié aujourd'hui par un autre créneau est sauté.
  const { secoursPossibles, genresDuJour, libelleSecours } = await import('./secours.mjs');
  const deja = genresDuJour(path.join(ROOT, 'media'), jourParisDe(j.now), id);
  let derniere = erreur;
  for (const sl of secoursPossibles(j.slot, deja)) {
    try { await prepare(sl, j.now, id); console.error(`::warning::[${id}] publié en secours : ${libelleSecours(sl)}.`); return; }
    catch (err) { console.error(`[${id}] secours ${libelleSecours(sl)} impossible : ${err.message}`); derniere = err; } // contrôle du 09/12/2026 : « secours guide undefined »
  }
  throw derniere;
}

async function prepare(slot, now, id) {
  PHOTO_COUV = null; VRAIE_COUV = false; MISE_COUV = null; COUV_SECOURS = false; ID_COUV = baseId(id);
  const { renderPages, carouselPages, reelPages, debatPage, bonPlanManuelPage, afficheProgramme } = await import('./render.mjs');
  const { photoSource } = await import('./photos.mjs');
  const dir = path.join(MEDIA_DIR, id);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const stamp = isoLocal(now);
  const seed = `${stamp}-${id}`;
  const r = rng(seed);
  const ch = chooser(MODEL, r);
  // Reel « viral » (13/11/2026, directeur : « je cherche la viralité, garde tout et améliore avec ce qui marche ») :
  // guide (vraies adresses), humour / POV vécus, histoire illustrée ; l'apprentissage ramène plus souvent le format qui
  // marche le mieux chez nous, et la veille des concurrents (Le Bonbon…) nourrit les scénarios. Jamais de reel de soirées.
  // 16/11/2026 (directeur, chiffres du compte) : ce qui se partage = vraies infos et plans concrets en vraies images ;
  // plus de reels illustrés (humour, histoire) dans le tirage.
  if (slot.type === 'reel' && slot.variante === 'viral') slot = { ...slot, variante: val('format') || ch.pick('format-reel-viral', ['guide'], (x) => x) };
  // Post « libre » (14/11/2026, directeur : « le planning n'est pas fixe, tu es censé évoluer ») : les jeudis sans Édition
  // Tekno, l'apprentissage choisit entre un guide (manger tard / afters) et un bon plan, et ramène plus souvent ce qui marche.
  // Cohérence (18/11/2026, directeur : planning « plus cohérent ») : jamais deux guides ou deux bons plans d'affilée — le
  // type publié la veille, ou prévu le jour même ou le lendemain (post ou reel guide), est écarté s'il reste un autre choix.
  if (slot.type === 'libre') { const ok = optionsLibre(now); const o = ch.pick('post-libre', ok, (x) => x); slot = o === 'guide' ? { ...slot, type: 'guide' } : o === 'weekend' ? { ...slot, type: 'incontournables', variante: 'commercial' } : { ...slot, type: 'bonplan', variante: o }; }
  if (cible === 'auto') ch.choix.creneau = String(Math.min(Math.max(NOW.getUTCHours(), +CRENEAUX[0]), +CRENEAUX.at(-1)));
  const villes = config.villes;
  const debugDir = path.join(ROOT, 'out', 'debug');
  // Soirées de la période, complétées par leur page de détail (affiche, style, prix), puis filtrées.
  // Pas de soirée du soir même : au moins `delai_min_heures` entre la publication et le début.
  const debutMin = now.getTime() + (R.delai_min_heures ?? 24) * 3600e3;
  const pickEv = async (win, pred = () => true) => {
    // Les posts parlent de soirées : les événements de journée (gardés sur le site avec leur pastille, 24/11/2026) n'y entrent pas.
    const list = filterEvents((await events()).filter((e) => !e.journee), { ...win, villes }).filter((e) => Date.parse(e.start) >= debutMin);
    if (!val('fixtures')) await enrich(list.slice(0, 60), { debugDir });
    // Soirées trouvées sur le web : gardées seulement si leur page les confirme (ou très fiables).
    // Posts : soirées fiables ET pertinentes pour les 17-30 ans (le site, lui, recense plus large).
    // 31/12/2026 (« Girls Night Bringue », Paris, publiée à Nice) : une fiche dont la source n'atteste pas la zone, ou prouve une ville
    // hors zone (src/zone-source.mjs, marques posées par la collecte et par enrich), n'entre jamais dans un post.
    return list.filter((e) => !e.hors_zone && !e.ville_non_attestee && !e._jour_contredit)
      .filter((e) => e.source !== 'web' || (!e.douteux && (e.verifie || (e.confiance ?? 0) >= 0.85) && (e.public_cible ?? 1) >= (config.recherche_web?.pertinence_min ?? 0.5))).filter(pred)
      .filter((e) => !dejaMontree(e, hist, now)) // directeur, 10/12/2026 : jamais la même soirée dans deux posts à quelques jours d'écart
      .filter((e) => !lieuAConfirmer(e) && !estConcertAssis(e)); // 17/12/2026 (comité) : un concert en salle n'entre pas dans un post de soirées. 16/12/2026 : comité refusé 4 fois (« Nice (lieu à confirmer) ») : un lieu non confirmé n'entre pas dans un post
  };
  const best = (list, n) => selectBest(list, n, MODEL, r);
  // Carrousel : jusqu'à 8 soirées (10 diapos avec couverture et fin), mais seulement les bonnes. Le seuil de qualité
  // (potentiel de buzz minimum) est lui-même appris : le bot garde celui qui donne les meilleures notes.
  // Revue du 04/12/2026 : le bon plan « petits prix » (1 643 comptes touchés le 18/11, notre meilleur post) n'est plus sorti :
  // le choix prenait des soirées dont l'affiche était ensuite écartée (non vérifiée), et le carrousel tombait sous 3 affiches
  // alors que d'autres soirées à petit prix avaient une affiche fiable. On choisit d'abord parmi celles-là.
  const { afficheFiable } = await import('./site.mjs');
  // Même règle que le contrôle du carrousel : affiche vérifiée, et jamais une image partagée par plusieurs soirées.
  const affichesFiables = (l) => { const nb = {}; for (const e of l) if (e.image && afficheFiable(e)) nb[e.image] = (nb[e.image] || 0) + 1; return l.filter((e) => e.image && nb[e.image] === 1); };
  const lesBonnes = (list) => {
    const max = Math.min(8, R.soirees_par_carrousel ?? 8);
    const fiables = affichesFiables(list);
    if (fiables.length >= 3) list = fiables;
    // Rappel du directeur (12/11/2026) : toujours les soirées au plus fort potentiel de clics (buzz + audience des
    // comptes de l'organisateur et du lieu), pas les premières venues.
    const classees = best(list, Math.max(max * 3, 18)).filter((e) => e.image).sort((a, b) => potentiel(b) - potentiel(a));
    const seuil = ch.pick('seuil-qualite', [0.55, 0.6, 0.65, 0.7], (x) => x);
    const bonnes = classees.filter((e) => (e.buzz ?? 0.6) >= seuil);
    // Pas assez de « bonnes » : les 5 meilleures (pas 3), pour qu'une affiche écartée au contrôle ne fasse pas tomber le carrousel.
    return (bonnes.length >= 3 ? bonnes : classees.slice(0, 5)).slice(0, max);
  };
  // Les programmes de soirées sont toujours en carrousel : le post unique est réservé aux annonces
  // exceptionnelles repérées par la veille (une vraie raison d'exister, pas une soirée parmi d'autres).
  const formatPost = () => 'carrousel';
  const programme = (pages, chosen, opts) => (formatPost(chosen.length) === 'unique' ? afficheProgramme({ ...opts, events: chosen }) : pages);
  const cheap = (e) => e.price != null && e.price <= R.petit_prix_max;
  const MOIS = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', month: 'long' }).format(d);
  const sousPlage = (win) => plage(win.from, win.to).toUpperCase();
  const visuel = async (univers, opts = {}) => {
    const th = theme(now, univers);
    const photos = await photoSource({ univers, saison: th.saison, fetes: !!th.tempsFort?.fetes, ch, r, ...opts });
    return { th, photos };
  };
  let pub;

  // Conversation : débat, ou appel aux organisateurs #TeufyParty (le format qui fait le plus commenter).
  const format = slot.type === 'debat' ? ch.pick('format-conversation', ['debat', 'orgas'], (x) => x) : null;
  if (slot.type === 'pret') {
    // Post prêt (19/11/2026 : concours Frigo 16 demandé par le directeur) : media/posts-prets/<dossier>/ contient le
    // carrousel déjà fait (01.jpg, 02.jpg…), legende.txt et publication.json (titre, photo, story). Publié tel quel, à la
    // date prévue dans contenus/planning-auto.json ; les mentions passent par la même vérification des comptes.
    const src = path.join(ROOT, 'media', 'posts-prets', String(slot.variante || '').replace(/[^a-z0-9-]/gi, ''));
    if (!slot.variante || !existsSync(path.join(src, 'legende.txt'))) throw new Error(`Post prêt introuvable : ${slot.variante}`);
    const meta = existsSync(path.join(src, 'publication.json')) ? JSON.parse(readFileSync(path.join(src, 'publication.json'), 'utf8')) : {};
    if (meta.valide !== true) throw new Error(`Post prêt ${slot.variante} : pas encore validé par le directeur (publication.json « valide »).`);
    // Réel prêt (27/11/2026 : montage des vraies vidéos de soirée du Drive) : video.mp4 + couverture.jpg dans le dossier.
    if (existsSync(path.join(src, 'video.mp4'))) {
      // 31/12/2026 : une couverture par mise (couverture-<mise>.jpg), choisie ici avec la rotation de la grille (couverturePret).
      const variante = existsSync(path.join(src, 'couverture.jpg')) ? null : couverturePret(readdirSync(src), misesRecentes([...AMORCE_PHOTOS, ...hist]));
      if (!variante && !existsSync(path.join(src, 'couverture.jpg'))) throw new Error(`Réel prêt ${slot.variante} : couverture.jpg manquante`);
      const video = path.join(dir, 'pret-video.mp4'), cover = path.join(dir, 'pret-couverture.jpg');
      await copyFile(path.join(src, 'video.mp4'), video); await copyFile(path.join(src, variante ? variante.fichier : 'couverture.jpg'), cover);
      if (variante) console.log(`[${id}] couverture « ${variante.mise} » (rotation de la grille)`);
      pub = { video, couverture: cover, legende: readFileSync(path.join(src, 'legende.txt'), 'utf8').trim(), titre: meta.titre || slot.variante, photo: meta.photo || null, ia: meta.ia ?? false, rubrique: meta.rubrique || 'Soirées',
        ...(variante || meta.mise ? { mise: variante ? variante.mise : meta.mise } : {}),
        ...(typeof meta.contexte_comite === 'string' && meta.contexte_comite ? { contexte_comite: meta.contexte_comite } : {}),
        // 19/12/2026 : le réel du samedi est passé devant le comité sans ses fiches ; ses trois soirées, vérifiées sur leur source
        // officielle, ont été retirées de la légende. Comme pour les carrousels prêts, publication.json « soirees » va au comité.
        ...(Array.isArray(meta.soirees) && meta.soirees.length ? { soirees: meta.soirees } : {}) };
      console.log(`[${id}] réel prêt « ${pub.titre} »`);
    } else {
    const images = [];
    for (const f of readdirSync(src).filter((x) => /^\d+[^/]*\.jpe?g$/i.test(x)).sort()) { const d = path.join(dir, `pret-${f}`); await copyFile(path.join(src, f), d); images.push(d); }
    if (!images.length || images.length > 10) throw new Error(`Post prêt ${slot.variante} : ${images.length} image(s) (1 à 10)`);
    pub = { images, legende: readFileSync(path.join(src, 'legende.txt'), 'utf8').trim(), titre: meta.titre || slot.variante, photo: meta.photo || null,
      tags: tagsPret(meta.tags, images.length, readFileSync(path.join(src, 'legende.txt'), 'utf8')), // identifications par image (vérifiées avant publication)
      // Fiche de la soirée (11/12/2026 : le comité a refusé La Grande Vadrouille faute de fiche pour vérifier les faits) : le post
      // prêt porte la fiche officielle dans publication.json « soirees », que le journaliste du comité compare à la légende.
      ...(Array.isArray(meta.soirees) && meta.soirees.length ? { soirees: meta.soirees } : {}),
      // Invitation en collaboration demandée par le directeur pour CE post (11/12/2026, La Grande Vadrouille : « tu peux les demander
      // en collaboration ») : seulement les comptes de publication.json « collabs », vérifiés comme les autres, même si
      // config.collaborations.actif est à false (règle générale du 08/12 inchangée).
      ...(Array.isArray(meta.collabs) && meta.collabs.length && meta.collabs_directeur ? { collabs: meta.collabs.slice(0, 3), collabs_directeur: String(meta.collabs_directeur) } : {}) };
    if (meta.story && existsSync(path.join(src, meta.story))) { await copyFile(path.join(src, meta.story), path.join(dir, 'story-pret.jpg')); pub.storyPrete = 'story-pret.jpg'; }
    console.log(`[${id}] post prêt « ${pub.titre} » (${images.length} images)`);
    }
  } else if (slot.type === 'veille') {
    // Veille : un post unique tout de suite si une annonce exceptionnelle et vérifiée vient de tomber.
    // Jour de fête (Noël, Nouvel An…) : un post spécial bonus, à l'heure prévue, une seule fois par an.
    const fete = feteDue(now);
    if (fete && !R.pause_publication) {
      const an = String(new Date(now).getFullYear());
      const fichier = await couvertureDA({ theme: fete.id, photo: await photoFete(fete), rubrique: fete.rubrique, titre: fete.titre.replace('{annee}', an), sous: (fete.sous || '').replace('{annee}', an) }, path.join(dir, `fete-${stamp}.jpg`), 'special');
      pub = { images: [fichier], legende: fete.legende.replace(/\{annee\}/g, String(new Date(now).getFullYear())), titre: fete.titre.replace('{annee}', String(new Date(now).getFullYear())).replace(/[[\]]/g, ''), fete: `${fete.id}-${new Date(now).getFullYear()}` };
      console.log(`[${id}] post de fête : ${fete.id}`);
    }
    const { veiller } = await import('./veille.mjs');
    const ig = igConfig();
    const v = pub ? { apublier: null, fete: true } : await veiller({ config, now, ig, api: ig ? { businessDiscovery } : {}, dryRun: DRY });
    if (v.fete) { /* post de fête prêt */ } else {
    if (R.pause_publication) v.apublier = null; // pause : la veille note les sujets mais ne publie pas
    if (!v.apublier) { await output('rien', 'true'); console.log('Veille : rien à publier tout de suite.'); return; }
    const s = v.apublier;
    const STUDIO = path.join(ROOT, 'studio');
    let image;
    if (/^https?:/.test(s.image || '')) {
      // Délai maximum et vraie image (avant : sans délai, et une page HTML d'erreur pouvait être prise pour l'affiche).
      const res = await fetch(s.image, { signal: AbortSignal.timeout(30000) }).catch(() => null);
      if (res?.ok && /^image\//i.test(res.headers.get('content-type') || '')) { image = `evenements/auto/flash-${hash(s.titre)}.jpg`; await mkdir(path.join(STUDIO, 'public', 'evenements', 'auto'), { recursive: true }); await writeFile(path.join(STUDIO, 'public', image), Buffer.from(await res.arrayBuffer())); }
    }
    const jourH = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(s.date_publication)).toUpperCase();
    const domaine = (() => { try { return new URL(s.source_url).hostname.replace(/^www\./, ''); } catch { return s.source_url; } })();
    const f = { type: s.type, surtitre: s.post.surtitre.toUpperCase().slice(0, 22), titre: (await import('./captions.mjs')).nettoyerTexteIA(s.post.titre), sous_titre: s.post.sous_titre, faits: s.post.faits.slice(0, 4), source: comptesSursVeille(s.comptes_instagram)[0] ? `@${comptesSursVeille(s.comptes_instagram)[0]} · ${domaine}` : domaine, date: jourH, image };
    if (!existsSync(path.join(STUDIO, 'node_modules'))) spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: STUDIO, stdio: 'inherit' });
    const fichier = path.join(dir, `flash-${stamp}.jpg`);
    // 25/11/2026 (directeur : « tu as utilisé 3 fois la même photo sur les 3 derniers posts ») : le post de veille prenait toujours
    // la photo de foule sans la noter ; il passe maintenant par la même rotation que les autres couvertures (notée dans l'historique).
    const photoVeille = cheminCouv(s.type === 'actu' ? ['foule', 'danse', 'dj', 'rire'] : ['lasers', 'dj', 'foule']);
    const B = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
    const rr = spawnSync(path.join(STUDIO, 'node_modules', '.bin', 'remotion'), ['still', 'src/index.ts', 'flash', fichier, `--props=${JSON.stringify({ ...(await import('./captions.mjs')).sansEmoji({ f }), photo: photoVeille })}`, '--image-format=jpeg', '--jpeg-quality=92', '--log=error', ...(existsSync(B) ? [`--browser-executable=${B}`] : [])], { cwd: STUDIO, stdio: 'inherit' });
    if (rr.status !== 0) throw new Error('Rendu du post de veille impossible');
    pub = { images: [fichier], legende: mentionsSuresVeille(s.post.legende, comptesSursVeille((s.comptes_instagram || []).concat([...String(s.post.legende || '').matchAll(/@([A-Za-z0-9._]{2,30})/g)].map((m) => m[1])))), titre: (await import('./captions.mjs')).nettoyerTexteIA(s.post.titre), veille: { titre: s.titre, source: s.source_url, importance: s.importance }, tags: [comptesSursVeille(s.comptes_instagram).slice(0, 5)] }; // seulement des comptes déjà vérifiés (30/11/2026)
    console.log(`[${id}] post de veille : « ${s.post.titre} » (${s.importance}/100, ${s.source_url})`);
    }
  } else if (format === 'orgas') {
    const th = theme(now, 'club');
    const nouvelAn = th.tempsFort?.titre?.includes('Nouvel An');
    const quand = nouvelAn ? 'pour le Nouvel An' : 'ce week-end';
    const photos = await photoSource({ univers: 'club', saison: th.saison, fetes: !!th.tempsFort?.fetes, ch, r });
    const files = [await couvertureDA({ photo: cheminCouv(['dj', 'foule', 'danse']), rubrique: 'Organisateurs', titre: `Tu organises une soirée ${quand} ? [Poste-la ici]`, sous: `Mets le lien en commentaire avec ${th.hashtag}` }, path.join(dir, `orgas-${stamp}.jpg`))];
    pub = { images: files, legende: captionOrgas({ quand, ch, r }), format: 'orgas' };
  } else if (slot.type === 'guide') {
    // Carrousel « Guide » (idée du directeur) : « Où manger à Cannes après la boîte », « Les afters à Nice »… Le format
    // qu'on enregistre. Construit SANS IA à partir des vraies adresses et de leurs horaires publiés.
    const { choisirGuide } = await import('./guide.mjs');
    const G = choisirGuide({ now, deja: hist.map((h) => h.guide).filter(Boolean) });
    if (!G) throw new Error('Guide : pas encore 3 adresses vérifiées pour une ville');
    const L = G.lieux.slice(0, 5);
    // Test des 15 000 personnes (directeur, 08/12/2026) : un guide sans vraie photo du lieu ni type de cuisine ne donne envie à
    // personne. Chaque adresse doit avoir les deux (« photo » : fichier d'une vraie photo du lieu, « cuisine » : ce qu'on y mange).
    { const manque = L.filter((l) => !l.photo || !existsSync(path.join(ROOT, l.photo)) || (G.theme === 'manger' && !l.cuisine)); if (manque.length) throw new Error(`Guide refusé (pas de vraie photo du lieu ou pas de type de cuisine) : ${manque.map((l) => l.nom).join(', ')}`); }
    // Contrôle de cohérence AVANT publication (18/11/2026) : chaque adresse doit correspondre au titre du carrousel.
    if (G.theme === 'manger') { const { ouvertApresBoite } = await import('./guide.mjs'); const hors = L.filter((l) => !ouvertApresBoite(l.horaires, l.quoi)); if (hors.length) throw new Error(`Guide incohérent : ${hors.map((l) => `${l.nom} (${l.horaires})`).join(', ')} pas ouvert(s) après la boîte`); }
    const titre = G.theme === 'manger' ? `Où manger à [${G.ville}] après la boîte ?` : `Les [afters] à ${G.ville}`;
    // 08/12/2026 (directeur, guide de Saint-Tropez : « ce genre de post c'est vraiment pas possible ») : plus de photos IA de
    // gens sans rapport avec l'adresse. Couverture et fin en vraies photos (sans étiquette IA), une fiche claire par adresse
    // sur le papier crème (nom, rue, horaires). Sans banque de vraies photos : l'ancienne présentation.
    const vraies = config.reglages?.vraies_photos !== false && BANQUE_VRAIES.length >= 4;
    const sousCouv = G.theme === 'manger' ? 'Ouvert quand tout le reste est fermé. Enregistre-le.' : 'Pour ceux qui ne veulent pas rentrer. Enregistre-le.';
    const ficheSous = (l) => [l.lieu || l.adresse, l.horaires].filter(Boolean).join(' · ');
    let files;
    if (vraies) {
      const recentes = photosRecentes([...AMORCE_PHOTOS, ...hist]).filter((x) => String(x).startsWith('vraies/')).map((x) => x.slice(7));
      const { heureCle } = await import('./guide.mjs');
      const couv = choisirPhoto(['foule'], recentes, BANQUE_VRAIES), fin = choisirPhoto(['foule'], [couv, ...recentes], BANQUE_VRAIES);
      PHOTO_COUV = `vraies/${couv}`; VRAIE_COUV = true; MISE_COUV = choisirMise(misesRecentes([...AMORCE_PHOTOS, ...hist]), ['centre', 'bas']);
      files = [await rendreCouverture({ photo: `decors/vraies/${couv}.jpg`, mise: MISE_COUV, grand: G.theme === 'manger' ? '4h' : '6h', rubrique: 'Guide', titre, sous: sousCouv }, path.join(dir, `guide-${stamp}-0.jpg`), 'couverture')];
      for (const [i, l] of L.entries()) files.push(await rendreCouverture({ fond: 'creme', grand: heureCle(l.horaires, l.quoi) || undefined, rubrique: `${i + 1}/${L.length} · ${l.quoi || (G.theme === 'manger' ? 'Manger tard' : 'After')}`, titre: l.nom.replace(/[[\]]/g, ''), sous: ficheSous(l) }, path.join(dir, `guide-${stamp}-${i + 1}.jpg`), 'couverture'));
      files.push(await rendreCouverture({ photo: `decors/vraies/${fin}.jpg`, mise: 'bas', rubrique: 'La liste complète', titre: `Toutes les adresses sur [teufyparty.com]`, sous: 'Horaires publiés, mis à jour chaque jour. Vérifie avant d\'y aller.' }, path.join(dir, `guide-${stamp}-fin.jpg`), 'couverture'));
    } else {
    const photos = G.theme === 'manger' ? ['taxi', 'terrasse', 'rire', 'plage', 'rooftop', 'taxi', 'terrasse'] : ['dj', 'lasers', 'danse', 'rooftop', 'selfie', 'rire', 'terrasse']; // une photo différente par slide
    { const c = photoCouv(photos); photos.splice(photos.indexOf(c) >= 0 ? photos.indexOf(c) : 0, photos.includes(c) ? 1 : 0); photos.unshift(c); }
    files = [await couvertureDA({ photo: `decors/da/${photos[0]}.jpg`, rubrique: 'Guide', titre, sous: sousCouv }, path.join(dir, `guide-${stamp}-0.jpg`))];
    for (const [i, l] of L.entries()) files.push(await couvertureDA({ photo: `decors/da/${photos[(i + 1) % photos.length]}.jpg`, rubrique: `${i + 1}/${L.length} · ${l.quoi || (G.theme === 'manger' ? 'Manger tard' : 'After')}`, titre: l.nom.replace(/[[\]]/g, ''), sous: ficheSous(l) }, path.join(dir, `guide-${stamp}-${i + 1}.jpg`)));
    files.push(await couvertureDA({ photo: `decors/da/${photos[L.length + 1] || photos.at(-1)}.jpg`, rubrique: 'La liste complète', titre: `Toutes les adresses sur [teufyparty.com]`, sous: 'Horaires publiés, mis à jour chaque jour. Vérifie avant d\'y aller.' }, path.join(dir, `guide-${stamp}-fin.jpg`)));
    }
    const accroche = G.theme === 'manger' ? `4 h du matin à ${G.ville}, la boîte ferme et t'as faim. On a la liste.` : `La boîte ferme, mais toi tu ne rentres pas. Les afters à ${G.ville}.`;
    const legende = `${accroche}\n\n${L.map((l, i) => `${i + 1}. ${l.nom}${l.lieu ? ` @ ${l.lieu}` : l.quoi ? ` (${l.quoi})` : ''} · ${l.horaires}`).join('\n')}\n\nHoraires publiés : vérifie avant d'y aller. Toutes les adresses sur teufyparty.com (${G.theme === 'manger' ? 'Manger tard' : 'After'}).\n\n${ch.pick('cta-guide', ['Enregistre ce post pour ta prochaine sortie.', 'Envoie ça à ton pote qui a toujours faim à 4 h.', 'Envoie ça au groupe avant samedi.'])}\n\n#TeufyParty #${sansAccentTag(G.ville)} #cotedazur #nightlife #${G.theme === 'manger' ? 'streetfood' : 'afterparty'}`;
    pub = { images: files, legende, titre: titre.replace(/[[\]]/g, ''), guide: `${G.theme}|${G.ville}`, textes_visuels: [titre, ...L.flatMap((l) => [l.nom, ficheSous(l)])] };
  } else if (slot.type === 'debat') {
    const used = new Set([...hist.map((h) => h.debat).filter(Boolean), ...usedHere]);
    const all = JSON.parse(await readFile(path.join(ROOT, 'contenus', 'debats.json'), 'utf8'));
    let pool = all.filter((d) => !used.has(d.id));
    if (!pool.length) pool = all; // tout a été utilisé : on recommence
    const debat = ch.pick('debat', pool, (d) => d.id);
    usedHere.add(debat.id);
    const files = [await couvertureDA({ photo: cheminCouv(['lasers', 'rooftop', 'foule', 'terrasse', 'rire']), fond: 'nuit', rubrique: 'Débat', titre: debat.q, options: [debat.a, debat.b] }, path.join(dir, `debat-${stamp}.jpg`))];
    pub = { images: files, legende: captionDebat({ debat, ch, r }), debat: debat.id };
  } else if (slot.type === 'bonplan') {
    const manuel = await bonPlanManuel(now);
    if (manuel) {
      usedHere.add(manuel.titre);
      const files = [await couvertureDA({ fond: 'nuit', photo: cheminCouv(['terrasse', 'rire', 'foule']), rubrique: 'Bon plan', titre: manuel.titre, sous: String(manuel.texte).split(/(?<=[.!?])\s/)[0] }, path.join(dir, `bonplan-${stamp}.jpg`))];
      pub = { images: files, legende: captionBonPlan({ manuel, ch, r }), bonplan: manuel.titre };
    } else {
      let variante = slot.variante;
      // Deux bons plans par semaine possibles (mercredi + post libre) : pas les soirées déjà montrées ces 6 derniers jours.
      const vues = new Set(hist.filter((h) => (now - new Date(h.le)) / 86400e3 < 6).flatMap((h) => h.soirees || []));
      const pickEv0 = pickEv; const pickEvN = async (w, pr) => { const l = await pickEv0(w, pr); const f = l.filter((e) => !vues.has(cleSoiree(e))); return f.length >= 3 ? f : l; };
      let win = rolling(now, 0, 10);
      let list = variante === 'petits-prix' ? await pickEvN(win, cheap) : [];
      const prixMax = R.petit_prix_max;
      if (list.length < 3) { variante = 'a-reserver'; win = rolling(now, 7, 45); list = await pickEvN(win); }
      if (list.length < 3) { win = rolling(now, 2, 45); list = await pickEvN(win); }
      // Cohérence avec le titre (« moins de X € » = prix connu et sous le plafond ; « à réserver » = pas complet).
      const coh = { format: variante, fenetre: { from: win.from, to: win.to }, now, prixMax };
      list = filtrerCoherentes(list, coh);
      need(list, 2);
      const chosen = chrono(lesBonnes(list));
      const reserve = variante === 'a-reserver';
      // 03/12/2026 : même titre chaque mardi ; on change de titre d'une fois sur l'autre (jamais celui du dernier bon plan).
      const dernierTitre = [...hist].reverse().find((h) => h.id === baseId(id) && h.titre)?.titre;
      const titresBP = reserve ? ['Les grosses dates à [réserver]', 'Les dates à [bloquer]', 'À noter dans [ton agenda]'] : [`Sortir pour [${prixMax} € max]`, `Les soirées à [${prixMax} € max]`, `[${prixMax} € max] l'entrée`]; // 21/12/2026 : « Moins de 10 € » refusé par le comité, une soirée à 10 € pile (la règle garde ≤ 10 €)
      const titreBP = ch.pick('titre-bonplan', titresBP.filter((t) => t.replace(/[[\]]/g, '') !== dernierTitre).length ? titresBP.filter((t) => t.replace(/[[\]]/g, '') !== dernierTitre) : titresBP);
      const files = await carrouselDA({ chosen, id, dir, now, rubrique: 'Bon plan', question: reserve ? 'Tu prends [laquelle] ?' : 'Tu fais [laquelle] ?',
        titreFlash: titreBP, alternatives: titresBP, titre: ['', reserve ? 'les grosses dates' : 'sans se ruiner'] });
      pub = { images: files, legende: captionBonPlan({ variante, events: chosen, ...win, ch, r }), titre: chosen.titrePost || titreBP.replace(/[[\]]/g, ''), soirees: chosen, coherence: coh };
    }
  } else if (slot.type === 'incontournables') {
    // « Édition Tekno » (chaque jeudi) : soirées techno UNDERGROUND des 7 prochains jours, jamais de house.
    const tekno = slot.variante === 'tekno';
    const techno = slot.variante === 'techno' || tekno;
    const pred = tekno ? isUnderground : techno ? isTechno : (e) => !isTechno(e);
    // Techno : un carrousel des incontournables techno DU MOIS (30 jours), pour avoir de vraies grosses dates.
    // 08/12/2026 : « La techno en décembre » est sortie trois fois en six jours. Une liste techno du mois déjà publiée dans les
    // 10 derniers jours : celle-ci couvre les 9 prochains jours (moins de 10 jours : titre « N dates techno », jamais « en décembre » deux fois).
    const technoRecente = techno && !tekno && hist.some((h) => /^incontournables-techno/.test(h.id || '') && (now - Date.parse(`${h.date}T12:00:00Z`)) / 864e5 < 10);
    let win = tekno ? rolling(now, 0, 14) : techno ? rolling(now, 0, technoRecente ? 9 : 30) : windowFor([1, 2, 3, 4, 5, 6, 7], now);
    win.from = new Date(Math.max(win.from.getTime(), now.getTime() - 6 * 3600e3));
    // Analyse du 24/11/2026 : les listes à thème daté marchent 3 à 8 fois mieux que « nos coups de cœur » (Nouvel An 2025 :
    // 3 900 comptes touchés et 58 partages ; Halloween : 5 442 et 174 partages). En décembre (jusqu'au 30), le carrousel
    // « commercial » devient « Les soirées du Nouvel An » dès qu'il y a 4 soirées du 31 avec affiche, une fois par semaine.
    const nouvelAn = !techno ? fenetreNouvelAn(now, hist, config.reglages?.nouvel_an_listes) : null;
    let list = nouvelAn ? await pickEv(nouvelAn) : [];
    if (nouvelAn && list.filter((e) => e.image).length >= 4) win = nouvelAn; else list = await pickEv(win, pred);
    const estNouvelAn = win === nouvelAn;
    let elargi = false;
    const avecAffiche = (l) => l.filter((e) => e.image).length;
    if (!estNouvelAn && avecAffiche(list) < 4) { win = rolling(now, 0, tekno ? 21 : techno ? 45 : 14); list = await pickEv(win, pred); elargi = true; }
    // Trop peu de dates de ce genre : on prend toutes les soirées plutôt qu'un carrousel maigre.
    let melange = false;
    if (!tekno && !estNouvelAn && avecAffiche(list) < 4) { const tout = await pickEv(win); if (avecAffiche(tout) > avecAffiche(list)) { list = tout; melange = true; } } // l'édition Tekno ne se mélange jamais
    // Cohérence avec le titre : période annoncée, genre de l'édition (Tekno = underground, techno, commercial sans techno).
    const coh = { format: tekno ? 'tekno' : techno && !melange ? 'techno' : melange || estNouvelAn ? null : 'commercial', fenetre: { from: win.from, to: win.to }, now };
    list = filtrerCoherentes(list, coh);
    need(list, 3);
    const chosen = chrono(lesBonnes(list));
    const { th, photos } = await visuel(techno ? 'techno' : 'club');
    const fort = !techno && th.tempsFort?.titre;
    const enTechno = techno && !melange; // carrousel élargi à tous les genres : on ne l'annonce plus comme « techno »
    const titre = enTechno
      ? ch.pick('titre-techno', ['Les incontournables techno du mois', 'Les dates techno à ne pas manquer ce mois-ci'])
      : estNouvelAn ? 'Les soirées du Nouvel An sur la Côte'
      : fort || ch.pick('titre-commercial', TITRES_COMMERCIAL);
    const pages = carouselPages({ mise: ch.pick('mise-couverture', ['centre', 'bas'], (x) => x),
      th, photos, events: chosen, titre,
      sous: estNouvelAn ? 'Le 31 décembre' : fort ? `En ${MOIS(now)}` : elargi ? 'Ces prochains jours' : 'Cette semaine',
      fin: techno
        ? { texte: 'On se voit sur le dancefloor.\nTu seras à laquelle ?', pied: 'Toutes les soirées sur teufyparty.com' }
        : { texte: 'Tu sors où cette semaine ?\nDis-le en commentaire.', pied: 'Toutes les soirées sur teufyparty.com' },
    });
    let files = null;
    // Carrousel du studio (affiches officielles, DA éditoriale) ; repli sur l'ancien gabarit si impossible.
    files = await carrouselDA({ chosen, id, dir, now, edition: tekno ? 'tekno' : enTechno ? 'techno' : 'commercial', titre: [titre, ''],
      ...(estNouvelAn ? { titreFlash: 'Les soirées du [Nouvel An]', alternatives: ['Ton [31 décembre] sur la Côte', 'Le [réveillon] sur la Côte', 'Nouvel An : les [grosses dates]'], question: 'Tu passes le réveillon [où] ?', rubrique: "Nouvel An · Côte d'Azur" } : {}) });
    if (!files) throw new Error('Carrousel de la DA impossible (studio absent ou moins de 2 affiches) : rien n\'est publié.');
    files ||= await renderPages(programme(pages, chosen, { th, photos, titre, sous: fort ? `En ${MOIS(now)}` : elargi ? 'Ces prochains jours' : 'Cette semaine' }), dir, `incontournables-${stamp}`, { width: 1080, height: 1350 });
    pub = { images: files, legende: captionIncontournables({ variante: enTechno || !techno ? slot.variante : 'commercial', events: chosen, ...win, ch, r, periode: chosen.periode, theme: estNouvelAn ? 'nouvel-an' : undefined }), soirees: chosen, titre: chosen.titrePost || titre, coherence: coh, ...(estNouvelAn ? { theme: 'nouvel-an' } : {}) };
  } else if (slot.type === 'reel' && ['grand-debat', 'serie-nuit', 'spot-promo', 'tague-ton-pote'].includes(slot.variante)) {
    // « Le Grand Débat » (14/11/2026, directeur : 2 épisodes par semaine) : épisodes fabriqués à part (série animée
    // Kévin / Léo) et déposés dans media/grand-debat/ : episode.mp4 + episode.txt (légende). Le plus ancien non publié part.
    // Spots promo (media/spot-promo/) : même principe, le spot est choisi par l'apprentissage selon son type d'accroche.
    const ep = episodeGrandDebat(slot.variante, slot.variante === 'spot-promo' ? (l) => (l.some((x) => MODEL.arms[`accroche-spot:${x.accroche || 'autre'}`]) ? ch.pick('accroche-spot', l, (x) => x.accroche || 'autre') : l[0]) : null);
    if (!ep) throw new Error(`${slot.variante} : aucun épisode en attente dans media/${slot.variante}/`);
    const video = path.join(dir, `reel-${stamp}.mp4`), cover = path.join(dir, `reel-${stamp}-couverture.jpg`);
    await copyFile(ep.video, video);
    // Couverture : jamais une image du dessin animé (elle casse la DA de la grille et de l'onglet Reels) ; gabarit de la DA
    // (photo de nuit sombre + titre), comme les autres reels. Image de l'épisode seulement si le gabarit échoue.
    await couvertureReel({ photo: cheminCouv([ep.couvPhoto || (slot.variante === 'serie-nuit' ? 'lasers' : slot.variante === 'spot-promo' ? 'foule' : slot.variante === 'tague-ton-pote' ? 'selfie' : 'rire')]), rubrique: ep.nom, titre: ep.couvTitre }, cover, id, video, 0.4);
    const d = parseFloat(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).stdout?.toString()) || 0;
    if (ep.accroche) ch.choix['accroche-spot'] = ep.accroche; // aussi quand un seul spot attendait : la mesure compte
    for (const f of ep.fonctionnalites) (ch.choix['fonction-spot'] ||= []).push(f);
    pub = { video, couverture: cover, legende: ep.legende, titre: ep.titre, concept: ep.id, duree: +d.toFixed(1), rubrique: slot.variante === 'serie-nuit' ? 'Et toi, t\'aurais fait quoi ?' : slot.variante === 'spot-promo' ? 'Spot Teufy' : slot.variante === 'tague-ton-pote' ? 'Tague ton pote' : 'Le Grand Débat', hors_grille: slot.variante === 'serie-nuit' }; // la série n'apparaît que dans l'onglet Reels
    console.log(`[${id}] Grand Débat : épisode « ${ep.titre} » (${d.toFixed(1)} s)`);
  } else if (slot.type === 'reel' && config.studio?.actif && ['flash', 'histoire', 'nouveau', 'tendance', 'explicatif', 'humour', 'immersif', 'guide', 'teufy', 'promo'].includes(slot.variante)) { // « guide » manquait : le reel Guide retombait sur un reel de soirées
    // Reels = créations du studio (Remotion) : explicatif, humour ou immersif, jamais un catalogue de soirées.
    const STUDIO = path.join(ROOT, 'studio');
    const dirC = path.join(STUDIO, 'scripts', 'concepts');
    const tous = await Promise.all((await readdir(dirC)).filter((f) => f.endsWith('.json')).map(async (f) => ({fichier: path.join(dirC, f), ...JSON.parse(await readFile(path.join(dirC, f), 'utf8'))})));
    const faits = new Set([...hist.map((h) => h.concept).filter(Boolean), ...usedHere]);
    // Les promos de Teufy (concepts « promo ») ne servent qu'au créneau promo, jamais comme reel Flash ordinaire.
    const dispo = tous.filter((c) => !faits.has(c.id) && !c.promo);
    // Promo de Teufy (20/11/2026, directeur : « tous les 2 jours une vidéo de promotion de Teufy, pour que les gens aillent
    // sur le site, suivent le compte et attendent l'appli ; mets en avant les fonctionnalités »). Scénarios écrits à
    // l'avance (studio/scripts/concepts/promo-*.json, sans IA), à tour de rôle : la moins publiée d'abord. Les images
    // sont des captures du vrai site prises juste avant le rendu (donc toujours à jour).
    const choisirPromo = async () => {
      const nb = (x) => hist.filter((h) => h.concept === x.id).length;
      const P = tous.filter((x) => x.promo).sort((a, b) => nb(a) - nb(b) || a.id.localeCompare(b.id));
      const c = P[0]; if (!c) return null;
      for (const pl of c.extra?.plans || []) if (pl.capture) { const f = path.join(STUDIO, 'public', pl.photo); try { await captureSite(pl.capture, f); } catch (err) { console.error(`[${id}] capture ${pl.capture} impossible : ${err.message}`); } if (!existsSync(f)) pl.photo = 'decors/da/foule.jpg'; }
      await writeFile(c.fichier, JSON.stringify(Object.fromEntries(Object.entries(c).filter(([k]) => k !== 'fichier')), null, 1));
      return c;
    };
    // reel:nouveau = forcer un reel inédit écrit par l'IA (sans passer par la banque).
    // Format validé : « Flash ». La rubrique est choisie par l'apprentissage (celle qui marche le mieux revient plus souvent).
    const rubriqueFlash = () => ch.pick('rubrique-reel', ['Explicatif', 'Astuce', 'Humour', 'Actu nuit'], (x) => x);
    // Tendance : format viral repéré par la veille, écrit à neuf ; si l'écriture échoue, reel Flash de la banque (le post sort toujours).
    let c = slot.variante === 'promo' ? await choisirPromo()
      : slot.variante === 'guide' ? await nouveauFlash(STUDIO, id, 'Guide').catch((err) => { console.error(`[${id}] reel Guide impossible (${err.message}) : reel Humour à la place.`); return DRY ? dispo.find((x) => x.concept === 'reelflash') : nouveauFlash(STUDIO, id, 'Humour').catch(() => dispo.find((x) => x.concept === 'reelflash') || null); })
      : slot.variante === 'tendance' ? await nouveauFlash(STUDIO, id, 'Tendance').catch((err) => { console.error(`[${id}] reel Tendance impossible (${err.message}) : reel Flash de la banque.`); return dispo.find((x) => x.concept === 'reelflash') || null; })
      : slot.variante === 'nouveau' ? await nouveauFlash(STUDIO, id, rubriqueFlash())
      : slot.variante === 'teufy' && !DRY ? await nouveauFlash(STUDIO, id, 'Teufy').catch((err) => { console.error(`[${id}] reel Teufy impossible (${err.message}) : reel Humour.`); return nouveauFlash(STUDIO, id, 'Humour').catch(() => null); })
      : slot.variante === 'humour' && !DRY ? await nouveauFlash(STUDIO, id, 'Humour').catch((err) => { console.error(`[${id}] reel Humour impossible (${err.message}) : histoire illustrée.`); return dispo.find((x) => ['histoire', 'potesfluide'].includes(x.concept)) || null; })
      : val('concept') ? tous.find((x) => x.id === val('concept'))
      // Flash (12/11/2026) : écrit à neuf avec la fiche cible (contenus/cible.json) ; la réserve ne sert qu'en secours.
      : slot.variante === 'flash' && !DRY ? await nouveauFlash(STUDIO, id, rubriqueFlash()).catch((err) => { console.error(`[${id}] reel Flash inédit impossible (${err.message}) : réserve.`); return dispo.find((x) => x.concept === 'reelflash') || null; })
      : slot.variante === 'flash' ? dispo.find((x) => x.concept === 'reelflash')
      : slot.variante === 'histoire' ? dispo.find((x) => ['histoire', 'potesfluide'].includes(x.concept))
      : dispo.find((x) => x.type === slot.variante) || dispo[0];
    if (!c && slot.variante === 'histoire') c = DRY ? tous.find((x) => x.concept === 'histoire') : await nouvelleHistoire(STUDIO, id);
    if (!c && slot.variante === 'flash' && DRY) c = tous.find((x) => x.concept === 'reelflash');
    // Deux tentatives (deux rubriques) si la relecture refuse le premier script : le reel du jour sort quand même.
    if (!c && slot.variante === 'flash') { try { c = await nouveauFlash(STUDIO, id, rubriqueFlash()); } catch (err) { console.error(`[${id}] ${err.message} : nouvel essai avec une autre rubrique.`); c = await nouveauFlash(STUDIO, id, ['Astuce', 'Explicatif', 'Humour'][new Date().getDay() % 3]); } }
    if (!c) throw new Error('Banque de concepts de reels épuisée : ajoute des concepts dans studio/scripts/concepts (voir studio/LISEZMOI.md).');
    usedHere.add(c.id);
    if (!existsSync(path.join(STUDIO, 'node_modules'))) spawnSync('npm', ['ci', '--no-audit', '--no-fund'], {cwd: STUDIO, stdio: 'inherit'});
    const dejaRendu = DRY && existsSync(path.join(STUDIO, 'out', `${c.id}.mp4`)); // aperçu du mois : pas de rendu en double
    const r = dejaRendu ? {status: 0} : spawnSync('node', [path.join(STUDIO, 'scripts', 'produire.mjs'), c.fichier], {cwd: STUDIO, stdio: 'inherit', env: {...process.env, NODE_USE_ENV_PROXY: '1'}});
    if (r.status !== 0) throw new Error(`Studio : rendu ou contrôle qualité en échec pour « ${c.id} »`);
    const video = path.join(dir, `reel-${stamp}.mp4`);
    await copyFile(path.join(STUDIO, 'out', `${c.id}.mp4`), video);
    const cover = path.join(dir, `reel-${stamp}-couverture.jpg`);
    // Couverture : gabarit de la DA (cohérent avec les posts dans la grille), sinon une image du reel.
    let couvDA = false;
    if (c.concept === 'reelflash') {
      const photo = c.extra?.plans?.[c.couverture_scene ?? 0]?.photo;
      const props = { photo, rubrique: c.rubrique || 'Explicatif', titre: c.titre_couverture || c.titre };
      couvDA = await couvertureDA(props, cover, 'couverture-reel').then(() => true, () => false);
      if (!couvDA) console.error(`[${id}] couverture DA non conforme, image du reel à la place.`);
    }
    // Toujours une couverture DA (directeur, 19/11/2026) : photo de la banque si le reel n'a pas sa propre photo.
    if (!couvDA) await couvertureReel({ photo: cheminCouv(['foule', 'dj', 'danse', 'rire']), rubrique: c.rubrique || 'Teufy', titre: c.titre_couverture || c.titre }, cover, id, video, c.couverture ?? 1.5);
    const d = parseFloat(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).stdout?.toString()) || 0;
    // 21/12/2026 : le reel Flash « Afrochella Mountain à Isola 2000 » (tiré d'une actu vérifiée de la veille) a été refusé trois
    // fois par le comité, « aucune fiche source » : le dossier ne contenait pas l'actu. L'actu d'origine part avec le reel.
    const actus = (await import('./equipe.mjs')).actusDeSource(c.source);
    pub = { video, couverture: cover, legende: c.legende, titre: c.titre, concept: c.id, duree: +d.toFixed(1), rubrique: c.rubrique, ...(c.source ? { source: c.source } : {}), ...(actus.length ? { actus } : {}) };
    console.log(`[${id}] reel studio « ${c.id} » (${c.type}) ${d.toFixed(1)} s`);
  } else if (slot.type === 'reel') {
    let variante = slot.variante;
    // 3e reel du mois : petits prix ou explicatif (astuces, sujets du moment) ; le bot garde ce qui marche.
    if (variante === 'petits-prix') variante = ch.pick('format-reel-3', ['petits-prix', 'explicatif'], (x) => x);
    const motion = await import('./motion.mjs');
    // Voix off (Piper) : voix féminine, masculine ou sans voix ; le bot garde ce qui marche.
    const { voixDisponibles } = await import('./audio.mjs');
    const dispo = voixDisponibles(config);
    // ElevenLabs : voix off sur tous les reels (avec ou sans, le bot peut le tester via voix_off.tester_sans_voix).
    const choixVoix = val('voix') || (dispo.length ? (config.voix_off?.tester_sans_voix ? ch.pick('voix-off', [...dispo, 'aucune'], (x) => x) : dispo[0]) : 'aucune');
    const voix = choixVoix === 'aucune' ? null : choixVoix;
    const jourDit = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long' }).format(new Date(Date.parse(d) - 5 * 3600e3));
    const tmp = path.join(ROOT, 'out', `reel-${id}`);
    const video = path.join(dir, `reel-${stamp}.mp4`);
    let res;
    // Montage sur vraies vidéos de soirée, calé sur un son Instagram du moment (sinon boucle générée).
    const { montageReel, GRAMMAIRES } = await import('./montage.mjs');
    const genreDe = (v) => (v === 'techno' ? 'techno' : 'club');
    const monter = async ({ th, contenu, genre }) => {
      const { rassemblerRushes } = await import('./rushes.mjs');
      const rushes = await rassemblerRushes({ r });
      if (rushes.length < 4) throw new Error(`pas assez de rushes vidéo (${rushes.length})`);
      const { choisirSon } = await import('./son.mjs');
      const son = await choisirSon({ ig: igConfig(), genre, dossier: `${tmp}-son`, r, deja: hist.slice(-12).map((h) => h.son?.audio_id).filter(Boolean) }).catch(() => null);
      const grammaire = val('grammaire') || ch.pick('grammaire-reel', GRAMMAIRES, (x) => x);
      const videoIG = son ? video.replace(/\.mp4$/, '-instagram.mp4') : null;
      // Sans son Instagram (pas de jeton, API indisponible) : boucle générée au tempo du montage.
      let musique = son?.fichier || null;
      if (!musique) {
        const { genererBeat } = await import('./beat.mjs');
        await mkdir(`${tmp}-son`, { recursive: true });
        musique = await genererBeat({ style: genre, duree: 30, sortie: path.join(`${tmp}-son`, 'beat.wav'), seed: hash(seed) });
      }
      const m = await montageReel({ th, contenu, rushes, out: video, outSansMusique: videoIG, tmp, genre, grammaire, seed: hash(seed), compte: config.compte, now,
        musique, tempo: son ? { bpm: son.bpm, phase: son.phase } : null });
      return { ...m, voix: null, musique: son ? `${son.titre} – ${son.artiste} (son Instagram, ${son.bpm} BPM)` : m.musique,
        son: son ? { audio_id: son.audio_id, titre: son.titre, artiste: son.artiste, bpm: son.bpm } : null, video_instagram: videoIG };
    };
    if (variante === 'explicatif') {
      const used = new Set([...hist.map((h) => h.sujet).filter(Boolean), ...usedHere]);
      const tous = JSON.parse(await readFile(path.join(ROOT, 'contenus', 'sujets-reels.json'), 'utf8'));
      const pool = tous.filter((x) => !used.has(x.id));
      const sujet = ch.pick('sujet-reel', pool.length ? pool : tous, (x) => x.id);
      usedHere.add(sujet.id);
      const { th, photos } = await visuel(/techno/.test(sujet.sous || '') ? 'techno' : 'club');
      try {
        res = await monter({ th, genre: 'club', contenu: { hook: { titre: sujet.titre, sous: sujet.sous }, points: sujet.points, fin: 'enregistre pour plus tard' } });
      } catch (err) {
        console.error(`[${id}] montage impossible (${err.message}), motion simple.`);
        const scenes = [...motion.scenesExplication(th, { titre: sujet.titre, sous: sujet.sous, points: sujet.points, photos }),
          motion.sceneFin(th, { compte: config.compte, photo: photos.next(), texte: 'Enregistre pour plus tard' })];
        res = await motion.motionReel({ scenes, out: video, root: ROOT, genre: 'club', tmp, voix, config });
      }
      pub = { video, video_instagram: res.video_instagram || undefined, son: res.son || undefined, legende: captionExplicatif({ sujet, ch, r }), duree: +res.total.toFixed(1), titre: sujet.titre, sujet: sujet.id };
    } else {
      // Week-end visé : celui de la semaine, ou le suivant s'il est déjà trop entamé (règle des 24 h).
      const weFor = () => { const w = windowFor([5, 6, 7], now); return w.to.getTime() - debutMin < 36 * 3600e3 ? windowFor([5, 6, 7], new Date(now.getTime() + 7 * 86400e3)) : w; };
      let win = weFor();
      const preds = { weekend: () => true, techno: isTechno, 'petits-prix': cheap };
      let list = await pickEv(win, preds[variante]);
      let elargi = false;
      if (list.length < 3 && variante !== 'weekend') { win = rolling(now, 0, 9); list = await pickEv(win, preds[variante]); elargi = true; }
      if (list.length < 3) { variante = 'weekend'; win = weFor(); list = await pickEv(win); elargi = false; }
      if (list.length < 2) { win = rolling(now, 1, 10); list = await pickEv(win); elargi = true; }
      need(list, 2);
      const chosen = pickReel(best(list, 40), voix ? Math.min(4, R.soirees_par_reel) : R.soirees_par_reel);
      const hooks = TENDANCES.accroches_reels;
      const sansWeekend = hooks[variante].filter((h) => !elargi || !/week-end/i.test(h.titre + h.sous));
      // Accroches tirées des vraies soirées de la semaine (chiffre, villes, prix), en plus de celles de tendances.json.
      const quand = elargi ? 'ces prochains jours' : 'ce week-end';
      const villes = [...new Set(chosen.map((e) => (e.city || 'Nice').replace(/^Saint-/i, 'St-')))].slice(0, 3);
      const prixMax = Math.max(...chosen.map((e) => e.price ?? 0));
      const generees = {
        weekend: [
          { titre: `${chosen.length} soirées où tu DOIS être ${quand}`, sous: villes.join(' · ') },
          { titre: `Arrête de scroller, ton plan ${quand} est là`, sous: villes.join(' · ') },
          { titre: `${villes[0]} ${quand}, c'est ça ou rien`, sous: `${chosen.length} soirées` },
        ],
        techno: [
          { titre: `${chosen.length} raves à pas rater ${quand}`, sous: villes.join(' · ') },
          { titre: `Techno ${quand} : voilà où ça tape`, sous: villes.join(' · ') },
        ],
        'petits-prix': [
          { titre: `${chosen.length} soirées à moins de ${Math.max(5, Math.ceil(prixMax))} €`, sous: quand },
          { titre: `Sortir ${quand} sans te ruiner`, sous: villes.join(' · ') },
        ],
      }[variante] || [];
      const pool = [...(sansWeekend.length ? sansWeekend : hooks[variante]), ...generees];
      const hook = ch.pick(`hook-${variante}`, pool, (h) => hash(h.titre));
      const { th, photos } = await visuel(variante === 'techno' ? 'techno' : 'club');
      const question = variante === 'techno' ? 'Tu seras où ?' : variante === 'petits-prix' ? 'Laquelle tu prends ?' : 'Laquelle tu choisis ?';
      // Motion design : accroche animée, une scène par soirée, question, fin.
      const scenes = [
        motion.sceneAccroche(th, { titre: hook.titre, sous: hook.sous, photo: photos.next(), duree: Math.max(1.6, TENDANCES.regles_instagram.accroche_max_s + 0.4) }),
        ...chosen.map((e, i) => motion.sceneSoiree(th, { e, n: i + 1, haut: photos.next(), bas: photos.next(), milieu: e.image ? undefined : photos.next(), duree: Math.max(1.8, R.secondes_par_soiree_reel),
          voix: `Numéro ${i + 1}. ${jourDit(e.start)}, ${e.name}${e.venue ? `, ${e.venue}` : ''}${e.city ? ` à ${e.city}` : ''}.${e.accroche && e.accroche.length <= 90 ? ` ${e.accroche}` : ''}` })),
        motion.sceneQuestion(th, { question, events: chosen, photo: photos.next() }),
        motion.sceneFin(th, { compte: config.compte, photo: photos.next() }),
      ];
      try {
        try {
          res = await monter({ th, genre: genreDe(variante), contenu: { hook, events: chosen, question } });
        } catch (err) {
          console.error(`[${id}] montage impossible (${err.message}), motion simple.`);
          res = await motion.motionReel({ scenes, out: video, root: ROOT, genre: genreDe(variante), tmp, voix, config });
        }
      } catch (err) {
        // Repli : diaporama simple si le rendu animé échoue.
        console.error(`[${id}] motion impossible (${err.message}), diaporama simple.`);
        const pages = reelPages({ th, photos, events: chosen, titre: hook.titre, sous: hook.sous, compte: config.compte, question });
        const imgs = await renderPages(pages, tmp, 'reel', { width: 1080, height: 1920, png: true });
        const { buildReel } = await import('./reel.mjs');
        res = await buildReel(imgs, video, { root: ROOT, durees: [1.6, ...chosen.map(() => 1.8), 2.6, 1.8], genre: variante === 'techno' ? 'techno' : 'club' });
      }
      pub = { video, video_instagram: res.video_instagram || undefined, son: res.son || undefined, legende: captionReel({ variante, events: chosen, ch, r, elargi }), soirees: chosen, duree: +res.total.toFixed(1), titre: hook.titre };
    }
    // Couverture DA (19/11/2026 : jamais une image tirée de la vidéo, sauf panne).
    const cover = path.join(dir, `reel-${stamp}-couverture.jpg`);
    await couvertureReel({ photo: cheminCouv(variante === 'techno' ? ['lasers', 'dj', 'foule'] : ['danse', 'foule', 'dj', 'lasers']), rubrique: 'Sorties', titre: String(hook.titre || 'Les soirées de la semaine') }, cover, id, video, 1.2);
    pub.couverture = cover;
    console.log(`[${id}] reel ${variante} ${res.total.toFixed(1)} s${res.grammaire ? `, montage ${res.grammaire} (${res.etalonnage})` : ''}, musique : ${res.son ? res.musique : res.musique ? path.basename(String(res.musique)) : 'aucune'}`);
  } else {
    throw new Error(`Type inconnu : ${slot.type}`);
  }

  const rel = (f) => path.basename(f);
  // Identifications par image : diapo 1 = couverture, puis une diapo par soirée (même ordre que `soirees`).
  if (pub.images && pub.soirees) {
    pub.tags = pub.images.length === 1
      ? [[...new Set(pub.soirees.flatMap((e) => comptesConfirmes(e)))].slice(0, 5)] // post unique : tous les comptes sur l'image
      : [[], ...pub.soirees.slice(0, 8).map((e) => comptesConfirmes(e))];
  }
  // Collaboration : les organisateurs des 3 soirées vedettes (celles affichées sur la couverture).
  if (pub.soirees?.length && pub.images?.length > 1 && !pub.collabs_directeur) { pub.collabs = comptesCollab(pub.soirees); console.error(`Collaborations proposées (du plus suivi au moins suivi) : ${pub.collabs.map((h) => `@${h} (${abonnesDe(h) || '?'})`).join(', ')}`); }
  // Dernière vérification avant publication : la moindre incohérence restante bloque le post.
  if (pub.soirees?.length && pub.coherence) { const pb = controlePost({ soirees: pub.soirees, titre: pub.titre || '', ...pub.coherence }); if (pb.length) throw new Error(`Post incohérent, rien n'est publié : ${pb.join(' ; ')}`); }
  if (pub.coherence) delete pub.coherence;
  const out = { id, type: slot.type, variante: slot.variante || null, date: stamp, ...pub, heure_utc: pub.heure_utc ?? heurePrevueSlot(slot, now), photo: pub.photo || PHOTO_COUV, ...(VRAIE_COUV && pub.ia == null ? { ia: false } : {}), mise: pub.mise || MISE_COUV || undefined, couverture_secours: COUV_SECOURS || undefined, choix: ch.choix,
    features: (pub.soirees || []).flatMap(eventFeatures), nb_images: pub.images?.length || 0 };
  if (out.images) out.images = out.images.map(rel);
  if (out.video) { out.video = rel(out.video); out.couverture = rel(out.couverture); if (out.video_instagram) out.video_instagram = rel(out.video_instagram); }
  // Hashtags : 5 au maximum (règle Instagram), #TeufyParty en premier, sans doublon, regroupés en fin de légende.
  if (out.legende) out.legende = (await import('./captions.mjs')).nettoyerLegende(out.legende, hist.length); // sans emoji, appel au partage
  if (out.legende) {
    const tags = [...new Set(['#TeufyParty', ...(out.legende.match(/(?<=^|\s)#\p{L}[\p{L}\p{N}_]*/gmu) || [])].map((h) => (h.toLowerCase() === '#teufyparty' ? '#TeufyParty' : h)))].slice(0, R.hashtags_max ?? 5);
    out.legende = `${out.legende.replace(/(^|[ \t])#\p{L}[\p{L}\p{N}_]*(?=[ \t]*(\n|$|#))/gmu, '$1').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()}\n\n${tags.join(' ')}`;
  }
  // Story qui relaie la publication (image : visuel 9:16 de la DA ; reel : la vidéo elle-même).
  if (out.images?.length) {
    try {
      const STUDIO = path.join(ROOT, 'studio');
      const src = path.join('evenements', 'auto', `story-${id}.jpg`);
      await mkdir(path.join(STUDIO, 'public', 'evenements', 'auto'), { recursive: true });
      await copyFile(path.join(dir, out.images[0]), path.join(STUDIO, 'public', src));
      const texte = String(out.titre || pub.titre || '').replace(/[[\]]/g, '').trim();
      const props = { image: src, rubrique: out.fete ? 'Nouveau post' : slot.type === 'veille' ? 'Info de dernière minute' : 'Nouveau post', ...(texte ? { texte: `${texte} : le post complet est sur le profil` } : {}) };
      const B = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
      const rs = spawnSync(path.join(STUDIO, 'node_modules', '.bin', 'remotion'), ['still', 'src/index.ts', 'story', path.join(dir, 'story.jpg'), `--props=${JSON.stringify((await import('./captions.mjs')).sansEmoji(props))}`, '--image-format=jpeg', '--jpeg-quality=92', '--log=error', ...(existsSync(B) ? [`--browser-executable=${B}`] : [])], { cwd: STUDIO, stdio: 'inherit' });
      if (rs.status === 0) out.story = 'story.jpg'; else console.error(`[${id}] story non conforme : pas de story pour ce post.`);
    } catch (err) { console.error(`[${id}] story impossible : ${err.message}`); }
  } else if (out.video) out.story_video = out.video;
  if (pub.storyPrete) { out.story = pub.storyPrete; delete out.storyPrete; }
  // Débat en STORY (12/11/2026, directeur : « ça c'est une story à la rigueur, c'est nul pour un post ») : le jour
  // prévu (calendrier « story: debat »), le fil reçoit un vrai post et le débat part en story à côté.
  if (slot.story === 'debat') {
    try {
      const used = new Set([...hist.map((h) => h.debat).filter(Boolean), ...usedHere]);
      const all = JSON.parse(await readFile(path.join(ROOT, 'contenus', 'debats.json'), 'utf8'));
      // Test du partage (contenus/cible.json) : en story, seulement des situations VÉCUES par les fêtards de la Côte
      // (file d'attente, entrée à 20 €, retour en taxi…), pas des concepts imaginaires (« laser game dans un hangar »,
      // relu le 13/11/2026 : personne ne l'envoie à un pote). Les concepts restent pour les sondages de formats.
      const vecus = all.filter((d) => d.vecu !== false);
      let pool = vecus.filter((d) => !used.has(d.id));
      if (!pool.length) pool = vecus.length ? vecus : all;
      const debat = ch.pick('debat', pool, (d) => d.id);
      usedHere.add(debat.id);
      const img = await couvertureDA({ photo: cheminCouv(['lasers', 'rooftop', 'foule', 'terrasse', 'rire']), fond: 'nuit', rubrique: 'Débat', titre: debat.q, options: [debat.a, debat.b] }, path.join(dir, `debat-${stamp}.jpg`));
      const STUDIO = path.join(ROOT, 'studio');
      const src = path.join('evenements', 'auto', `debat-${id}.jpg`);
      await mkdir(path.join(STUDIO, 'public', 'evenements', 'auto'), { recursive: true });
      await copyFile(img, path.join(STUDIO, 'public', src));
      const props = { image: src, rubrique: 'Ton avis', texte: 'A ou B ? Réponds en message' }; // « Débat » est déjà écrit sur la carte
      const B = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
      const rs = spawnSync(path.join(STUDIO, 'node_modules', '.bin', 'remotion'), ['still', 'src/index.ts', 'story', path.join(dir, 'story-debat.jpg'), `--props=${JSON.stringify(props)}`, '--image-format=jpeg', '--jpeg-quality=92', '--log=error', ...(existsSync(B) ? [`--browser-executable=${B}`] : [])], { cwd: STUDIO, stdio: 'inherit' });
      if (rs.status === 0) { out.story_debat = 'story-debat.jpg'; out.debat = debat.id; console.log(`[${id}] débat en story : « ${debat.q} »`); }
    } catch (err) { console.error(`[${id}] débat en story impossible : ${err.message}`); }
  }
  // Contrôle des textes (légende, titre, textes des visuels) : un texte cassé ne part jamais (directeur, 12/11/2026).
  { const { controlerPublication } = await import('./controle-texte.mjs'); controlerPublication(out, pub.textes_visuels || []); }
  // Dès la préparation (l'aperçu montre la vraie légende) ; refait juste avant de publier.
  { const igv = igConfig(); await nettoyerComptes(out, { ig: igv, businessDiscovery }); }
  // Comité marketing (directeur, 10/12/2026 : « chaque post doit être critiqué par une équipe complète de marketing avant chaque
  // publication ; chaque chose devra être validée par mes responsables ») : avis, vérification des faits, débat, décision
  // (src/equipe.mjs, equipe/CHARTE.md). Refusé ou comité impossible à réunir : rien n'est écrit, le format de secours est essayé.
  const ordre = slot.type === 'pret' ? ordreDuDirecteur(slot.variante) : '';
  if (ordre) { out.comite = { decision: 'valide', motif: `publication ordonnée par le directeur : ${ordre}`, le: new Date().toISOString() }; out.prepare_le = new Date().toISOString(); console.log(`[${id}] publication ordonnée par le directeur : pas de comité.`); }
  else if (COMITE_DIFFERE) out.comite = { decision: 'en_attente', motif: 'candidat : le comité examine tous les posts préparés puis choisit' };
  else if (!DRY) {
    const { comiteAvantPublication } = await import('./equipe-robot.mjs');
    const d = await comiteAvantPublication({ ...out, id }, dir, { config });
    out.comite = { decision: d.decision, motif: d.motif, votes: d.votes, le: d.le };
    out.prepare_le = new Date().toISOString();
    if (d.decision !== 'valide') throw new Error(`Comité marketing : post ${d.decision === 'absent' ? 'non examiné' : 'refusé'} (${String(d.motif || '').replace(/valid/gi, 'approuv').replace(/\s+/g, ' ').slice(0, 300)})`);
  } else out.comite = { decision: 'apercu', motif: 'aperçu local : comité non réuni, publication impossible en l’état' };
  await writeFile(path.join(dir, 'publication.json'), JSON.stringify(out, null, 2));
  await writeFile(path.join(dir, 'legende.txt'), out.legende + '\n');
  console.log(`\n[${id}] prêt dans media/${id}/\n${out.legende.split('\n').map((l) => '   ' + l).join('\n')}`);
}

async function bonPlanManuel(now) {
  const f = path.join(ROOT, 'contenus', 'bons-plans.json');
  if (!existsSync(f)) return null;
  const used = new Set([...hist.map((h) => h.bonplan).filter(Boolean), ...usedHere]);
  const list = JSON.parse(await readFile(f, 'utf8'));
  const today = isoLocal(now);
  return list.find((b) => b.titre && b.texte && !used.has(b.titre) && (!b.du || b.du <= today) && (!b.au || b.au >= today)) || null;
}

// Pour le reel : les plus belles affiches, une soirée différente par jour si possible, ordre chronologique.
function pickReel(list, max) {
  const withImg = list.filter((e) => e.image);
  const pool = withImg.length >= 3 ? withImg : list;
  const out = [];
  const days = new Set();
  for (const e of pool) { const d = isoLocal(new Date(Date.parse(e.start) - 5 * 3600e3)); if (!days.has(d)) { out.push(e); days.add(d); } if (out.length >= max) break; }
  for (const e of pool) { if (out.length >= max) break; if (!out.includes(e)) out.push(e); }
  return chrono(out);
}

function chrono(l) { return [...l].sort((a, b) => a.start.localeCompare(b.start)); }
function need(list, n) {
  if (list.length < n) throw new Error(`Pas assez de soirées trouvées (${list.length}). Rien n'est publié. Voir out/debug/ pour les pages récupérées.`);
}

// --- Publication ------------------------------------------------------------

async function publishPrepared(id) {
  const dir = path.join(MEDIA_DIR, id);
  const f = path.join(dir, 'publication.json');
  if (!existsSync(f)) { if (id === 'veille') return; throw new Error(`Rien de préparé (media/${id}/publication.json absent).`); }
  const p = JSON.parse(await readFile(f, 'utf8'));
  const ig = igConfig();
  if (DRY || !ig) { console.log(`[${id}] ${DRY ? 'Aperçu' : 'IG_ACCESS_TOKEN / IG_USER_ID absents'} : pas de publication Instagram.`); return; }
  if (hist.some((h) => h.id === id && h.date === p.date && (id !== 'veille' || (h.publication?.titre || h.titre) === p.titre)) && !process.env.FORCE) {
    console.log(`[${id}] Déjà publié le ${p.date}. (FORCE=1 pour republier)`);
    return;
  }
  // Aucun post ne part sans la validation du comité marketing (10/12/2026), même avec FORCE.
  if (p.comite?.decision !== 'valide') throw new Error(`Comité marketing : pas de validation pour ce post (${p.comite?.decision || 'jamais examiné'}), rien n'est publié.`);

  // Comptes tagués, invités et mentionnés : uniquement ceux dont l'existence est confirmée (jamais d'identifiant inventé).
  await nettoyerComptes(p, { ig, businessDiscovery });
  await writeFile(f, JSON.stringify(p, null, 2));

  let base = MEDIA_BASE;
  // Adresse unique liée au contenu (10/12/2026) : les fichiers gardent le même nom d'une semaine à l'autre, et le cache du site
  // servait l'ancienne image à Instagram (carrousel Nouvel An du 09/12 publié avec des slides du 02/12).
  const url = (name) => adresseVersionnee(`${base}/${id}/${name}`, path.join(dir, name));
  const urls = () => (p.video ? [url(p.video), url(p.couverture), ...(p.video_instagram ? [url(p.video_instagram)] : [])] : [...p.images.map(url), ...(p.story ? [url(p.story)] : []), ...(p.story_debat ? [url(p.story_debat)] : [])]);
  if (!(await waitOnline(urls(), 12 * 60e3))) {
    const fb = process.env.MEDIA_FALLBACK_URL;
    if (!fb) throw new Error(`Les fichiers ne sont pas en ligne sur ${MEDIA_BASE} après 12 min.`);
    console.log(`[${id}] GitHub Pages pas encore à jour, on utilise ${fb}`);
    base = fb.replace(/\/$/, '');
    if (!(await waitOnline(urls(), 3 * 60e3))) throw new Error(`Fichiers introuvables aussi sur ${fb}.`);
  }

  // Étiquette IA (directeur, 21/11/2026) : un visuel contient une photo de la DA (studio/public/decors/**, générées par Gemini) ou
  // le format est marqué « ia » ; jamais pour les affiches officielles ni les vraies photos et vidéos (ia: false explicite).
  const ia = p.ia ?? (!!p.photo || /decors\//.test(JSON.stringify(p.images || [])));
  const publier = async () => (p.video
    ? await publishReel(url(p.son?.audio_id && p.video_instagram ? p.video_instagram : p.video), url(p.couverture), p.legende, ig,
      { essai: !!TENDANCES.reels_essai?.actif, audio: p.son?.audio_id ? { audio_id: p.son.audio_id } : null, videoSecours: url(p.video), grille: !p.hors_grille, ia })
    : p.images.length === 1
      ? await publishSingle(url(p.images[0]), p.legende, ig, { tags: p.tags, ia, legende: (ok) => legendeFinale(p.legende, p.a_tester, ok) })
      : await publishCarousel(p.images.map(url), p.legende, ig, { tags: p.tags, ia, collabs: config.collaborations?.actif || (p.type === 'pret' && p.collabs_directeur) ? p.collabs : [], legende: (ok) => legendeFinale(p.legende, p.a_tester, ok) }));
  // 25/11/2026 : le carrousel « petits prix » est parti deux fois (17 h 23 puis 19 h 10) : le premier passage avait publié, mais
  // l'enregistrement de l'historique n'était pas arrivé sur GitHub (conflit), et le passage suivant a republié (légende récrite
  // par l'IA, donc différente). Avant tout envoi, on relit le profil : une publication du même genre (carrousel, image ou réel),
  // faite aujourd'hui (heure de Paris) et absente de l'historique, est prise pour celle-ci : on n'envoie rien et on la note.
  let dejaEnLigne = null;
  if (!flag('forcer')) {
    try {
      const genre = p.video ? 'VIDEO' : p.images.length === 1 ? 'IMAGE' : 'CAROUSEL_ALBUM';
      dejaEnLigne = publicationInconnue(await compteMedia(ig, 8), hist, { genre, jour: jourParisDe(NOW) });
      if (dejaEnLigne) console.error(`::warning::[${id}] une publication du même genre est déjà en ligne aujourd'hui sans être dans l'historique (${dejaEnLigne.permalink || dejaEnLigne.id}) : pas de deuxième envoi, elle est notée comme celle-ci.`);
    } catch (err) { console.error(`[${id}] profil illisible avant publication (${err.message}) : on continue.`); }
  }
  let res;
  const debutEnvoi = Date.now();
  // Erreur de l'API alors que le post est peut-être parti (réponse perdue, délai dépassé) : on regarde d'abord le profil,
  // pour ne jamais republier en double ni noter « échec » un post qui est en ligne.
  const dejaParti = async () => { try { const { correspondPublication } = await import('./instagram.mjs'); const m = correspondPublication(await compteMedia(ig, 5), p.legende, debutEnvoi); if (m) console.error(`::warning::[${id}] l'API a répondu par une erreur, mais le post est en ligne (${m.permalink || m.id}) : noté publié, pas de second envoi.`); return m ? { id: m.id } : null; } catch { return null; } };
  try { res = dejaEnLigne ? { id: dejaEnLigne.id } : await publier(); } catch (err) {
    res = await dejaParti();
    if (res) { /* déjà en ligne */ } else {
    // Instagram n'arrive pas à télécharger les médias depuis teufyparty.com (pare-feu Cloudflare, panne du domaine…) :
    // une seconde tentative depuis l'adresse de secours GitHub, qui ne passe pas par le domaine.
    const fb = process.env.MEDIA_FALLBACK_URL;
    if (!fb || base === fb.replace(/\/$/, '') || !/(media|image|video|download|fetch|url|2207|9004|36000|36001|36003)/i.test(err.message)) throw err;
    console.log(`[${id}] Instagram n'a pas pu lire les médias sur ${base} (${err.message.slice(0, 120)}) : nouvel essai depuis ${fb}`);
    base = fb.replace(/\/$/, '');
    if (!(await waitOnline(urls(), 3 * 60e3))) throw err;
    try { res = await publier(); } catch (err2) { res = await dejaParti(); if (!res) throw err2; }
    }
  }
  // Historique écrit TOUT DE SUITE (20/11/2026) : avant, il ne l'était qu'après la relecture et les stories (jusqu'à
  // 20 min) ; un arrêt entre-temps (délai du job, panne) laissait un post en ligne sans trace, republié au passage suivant.
  const entreeHist = { id, date: p.date, media: res.id, lien: null, fete: p.fete, titre: p.titre, guide: p.guide, debat: p.debat, bonplan: p.bonplan, sujet: p.sujet, son: p.son, concept: p.concept, photo: p.photo || null, mise: p.mise || undefined, ia: ia || undefined, verifie: 'en cours', hors_grille: p.hors_grille || undefined, soirees: (p.soirees || []).map(cleSoiree), le: new Date().toISOString(),
    publication: { id: p.id, type: p.type, variante: p.variante, date: p.date, heure_utc: p.heure_utc, choix: p.choix, features: p.features, nb_images: p.nb_images, duree: p.duree, legende: p.legende, titre: p.titre, theme: p.theme } };
  hist.push(entreeHist);
  await writeFile(HIST_FILE, JSON.stringify(hist.slice(-300), null, 2));
  // Post de veille : le sujet ne compte comme publié qu'à partir d'ici (avant : dès la préparation, même si rien ne partait).
  if (p.veille?.titre) await (await import('./veille.mjs')).confirmerPublicationVeille(p.veille.titre).catch((err) => console.error(`Veille : sujet non confirmé (${err.message})`));
  const link = await permalink(res.id, ig);
  entreeHist.lien = link;
  // Auto-contrôle : on relit la publication sur Instagram (un « ok » de l'API ne suffit pas, directeur 19/11/2026).
  const { verifierMedia } = await import('./instagram.mjs');
  const attendu = { type: p.video ? 'reel' : p.images.length === 1 ? 'image' : 'carrousel', images: p.video ? undefined : p.images.length, legende: p.legende, ia,
    fichiers: p.video ? undefined : p.images.map((n) => path.join(dir, n)) }; // chaque image en ligne comparée à celle préparée (10/12/2026)
  let verif = await verifierMedia(res.id, ig, attendu);
  if (!verif.ok) { await new Promise((ok) => setTimeout(ok, 30e3)); verif = await verifierMedia(res.id, ig, attendu); } // le temps qu'Instagram termine
  if (p.couverture_secours) verif.problemes.push('couverture du reel tombée en secours (image de la vidéo au lieu de la couverture DA)');
  if (verif.problemes.length) console.error(`::error::[${id}] publication vérifiée avec ${verif.problemes.length} problème(s) : ${verif.problemes.join(' ; ')}`);
  else console.log(`[${id}] ✅ vérifié sur Instagram : ${attendu.type}${attendu.images ? ` de ${attendu.images} image(s)` : ''}, légende et lien en ligne${p.video ? ', couverture DA' : ''}.`);
  console.log(`[${id}] ✅ publié : ${link || res.id}`);
  // Relais en story (une erreur ici ne remet pas en cause la publication).
  const imagesFausses = verif.problemes.some((x) => /différente de celle préparée|contrôle impossible/.test(x));
  if (imagesFausses) console.error(`::error::[${id}] IMAGES EN LIGNE NON CONFORMES : post à supprimer sur Instagram, pas de relais en story.`);
  if ((p.story || p.story_video) && config.stories?.actif !== false && !imagesFausses) {
    try {
      const st = await publishStory(url(p.story || p.story_video), ig, { video: !p.story });
      console.log(`[${id}] ✅ story publiée (${st.id})`);
    } catch (err) { console.error(`[${id}] story impossible : ${err.message}`); }
  }
  if (p.story_debat) {
    try { const st = await publishStory(url(p.story_debat), ig); console.log(`[${id}] ✅ débat publié en story (${st.id})`); }
    catch (err) { console.error(`[${id}] débat en story impossible : ${err.message}`); }
  }
  entreeHist.verifie = verif.problemes.length ? verif.problemes : true;
  await writeFile(HIST_FILE, JSON.stringify(hist.slice(-300), null, 2));
  // Relais sur la page Facebook teufy_official (fondateur, 25/12/2026 : « à partir de maintenant il faudra publier sur ces profils
  // Facebook des publications et tout »). Tout en dernier : Instagram (post, relecture, stories) est déjà fait ; une panne Facebook
  // est notée dans contenus/facebook.json et reprise par l'auto-contrôle, sans doublon. Jamais d'erreur levée ici.
  if (!imagesFausses) {
    try {
      const FB = await import('./facebook.mjs');
      const cfg = FB.fbConfig(config);
      const fe = path.join(ROOT, 'contenus', 'facebook.json');
      const etat = FB.lireEtat(fe), cle = `${id}|${p.date}`;
      const pub = { ig_media: res.id, type: p.video ? 'reel' : p.images.length === 1 ? 'image' : 'carrousel', urls: p.video ? [url(p.video)] : p.images.map(url), legende: p.legende };
      if (!etat.posts?.[cle]) { etat.posts = { ...(etat.posts || {}), [cle]: { ig_media: res.id, type: pub.type, urls: pub.urls, legende: FB.legendeFacebook(pub.legende), cree_le: new Date().toISOString(), tentatives: 0, etat: 'a_reprendre' } }; await FB.ecrireEtat(fe, etat); } // trace avant l'envoi : un arrêt ici sera repris
      const e = await FB.relayerFacebook(cle, pub, etat, cfg);
      await FB.ecrireEtat(fe, etat);
      const b = FB.bilanFacebook(cle, e);
      if (e.etat === 'permission_manquante' || e.etat === 'desactive') console.log(`::warning::[${id}] ${b.texte}`);
      else if (b.probleme) console.error(`::warning::[${id}] ${b.texte}`);
      else console.log(`[${id}] ${b.texte}`);
    } catch (err) { console.error(`::warning::[${id}] relais Facebook impossible (${err.message}) : repris au prochain auto-contrôle.`); }
  }
}

// GitHub Pages met 1 à 5 min à mettre les fichiers en ligne après le push.
async function waitOnline(urls, timeoutMs) {
  const t0 = Date.now();
  for (const u of urls) {
    for (;;) {
      if (await servieIdentique(u, LOCAUX.get(u))) break;
      if (Date.now() - t0 > timeoutMs) { console.error(`::warning::Pas en ligne (ou ancienne version servie) : ${u}`); return false; }
      await new Promise((r) => setTimeout(r, 15000));
    }
  }
  return true;
}

async function output(k, v) { if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); }
function die(msg) { console.error(msg); process.exit(1); }

// Reel « plan continu illustré » inédit : le scénariste IA écrit le sujet et le script, Gemini dessine les décors.
// Un décor qui n'a pas pu être généré est remplacé par un décor existant du même type de lieu.
async function nouvelleHistoire(STUDIO, id) {
  const env = { ...process.env, NODE_USE_ENV_PROXY: '1' };
  if (!existsSync(path.join(STUDIO, 'node_modules'))) spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: STUDIO, stdio: 'inherit' });
  const e = spawnSync('node', [path.join(STUDIO, 'scripts', 'ecrire.mjs')], { cwd: STUDIO, env, stdio: ['ignore', 'pipe', 'inherit'] });
  const sortie = (e.stdout?.toString() || '').trim().split('\n');
  console.log(sortie.slice(0, -1).join('\n'));
  const fichier = sortie.at(-1);
  if (e.status !== 0 || !fichier || !existsSync(fichier)) throw new Error('Scénariste : aucun script de reel écrit.');
  const c = JSON.parse(await readFile(fichier, 'utf8'));
  if (process.env.GEMINI_API_KEY) spawnSync('node', [path.join(STUDIO, 'scripts', 'decors.mjs'), path.join(STUDIO, 'scripts', 'decors', `${c.id}.json`)], { cwd: STUDIO, env, stdio: 'inherit' });
  else console.error(`[${id}] GEMINI_API_KEY absente : décors de secours.`);
  const SECOURS = { 'sfx/ambiance-club.mp3': ['decors/potes/dancefloor.jpg', 'decors/potes/dj.jpg'], 'sfx/ambiance-rue.mp3': ['decors/potes/kebab.jpg'], 'sfx/ambiance-mer.mp3': ['decors/potes/matin.jpg'] };
  c.extra.mondes.forEach((m, i) => {
    if (existsSync(path.join(STUDIO, 'public', m.decor))) return;
    const l = SECOURS[m.ambiance] || SECOURS['sfx/ambiance-club.mp3'];
    m.decor = l[i % l.length];
    console.error(`[${id}] décor ${i + 1} manquant, secours : ${m.decor}`);
  });
  await writeFile(fichier, JSON.stringify(c, null, 2) + '\n');
  return { fichier, ...c };
}

// --- DA « Flash nuit » : carrousels et couvertures rendus par le studio, avec contrôle visuel ----------------------
function sansAccentTag(x) { return String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); }
// Stories : une photo différente chaque jour, parmi les thèmes demandés et toutes leurs variantes (23/11/2026 : avant, la même toute la semaine).
function photoDA(noms, now) { const l = noms.flatMap((n) => BANQUE.filter((b) => b === n || b.startsWith(`${n}-`))); const liste = l.length ? l : noms; return `decors/da/${liste[Math.floor(now / 864e5) % liste.length]}.jpg`; }
// Couverture de la grille : photo qui colle au sujet, jamais une des 9 dernières couvertures (src/photos.mjs).
function photoCouv(preferees) { PHOTO_COUV = choisirPhoto(preferees, photosRecentes([...AMORCE_PHOTOS, ...hist])); return PHOTO_COUV; }
// 17/12/2026 : chemin complet de la couverture, en vraie photo quand la banque existe (src/photos.mjs, versVraies), sinon la banque IA.
function cheminCouv(preferees) {
  if (config.reglages?.vraies_photos !== false && BANQUE_VRAIES.length >= 4) {
    const recentes = photosRecentes([...AMORCE_PHOTOS, ...hist]).filter((x) => String(x).startsWith('vraies/')).map((x) => x.slice(7));
    const c = choisirPhoto(versVraies(preferees), recentes, BANQUE_VRAIES);
    PHOTO_COUV = `vraies/${c}`; VRAIE_COUV = true;
    return `decors/vraies/${c}.jpg`;
  }
  return `decors/da/${photoCouv(preferees)}.jpg`;
}

// Mise en page de la couverture : choisie une fois par publication (toutes les images d'un même post gardent la même),
// celle qui n'a pas servi depuis le plus longtemps dans la grille (src/photos.mjs).
function miseCouv() { if (MISE_COUV === null) MISE_COUV = choisirMise(misesRecentes([...AMORCE_PHOTOS, ...hist]), undefined, [...hist].reverse().find((h) => h.id === ID_COUV && h.mise)?.mise); return MISE_COUV || 'bas'; }

// Couverture de reel : gabarit de la DA (bouton lecture, mise en page qui tourne), deux essais ; l'image de la vidéo
// seulement en dernier recours, et alors signalée (::error:: dans le journal + auto-contrôle du jour).
async function couvertureReel(props, cover, id, video, ss) {
  for (const essai of [1, 2]) {
    try { await couvertureDA(props, cover, 'couverture-reel'); return true; }
    catch (err) { console.error(`[${id}] couverture DA, essai ${essai} : ${err.message}`); if (essai === 1) MISE_COUV = 'bas'; }
  }
  console.error(`::error::[${id}] couverture DA impossible : image de la vidéo à la place (à corriger).`);
  COUV_SECOURS = true;
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(ss), '-i', video, '-frames:v', '1', '-q:v', '2', cover]);
  return false;
}

async function couvertureDA(props, fichier, composition = 'couverture') {
  if (MISE_COUV !== undefined && !props.mise && /^couverture/.test(composition) && props.photo && props.fond !== 'creme') {
    try { return await rendreCouverture({ ...props, mise: miseCouv() }, fichier, composition); }
    catch (err) { if (MISE_COUV === 'bas') throw err; console.error(`Couverture « ${MISE_COUV} » refusée par le contrôle visuel : mise « bas » à la place.`); MISE_COUV = 'bas'; }
    return rendreCouverture({ ...props, mise: 'bas' }, fichier, composition);
  }
  return rendreCouverture(props, fichier, composition);
}
async function rendreCouverture(props, fichier, composition) {
  props = (await import('./captions.mjs')).sansEmoji(props); // aucun emoji dans les visuels (directeur, 19/11/2026)
  const STUDIO = path.join(ROOT, 'studio');
  if (!existsSync(path.join(STUDIO, 'node_modules'))) spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: STUDIO, stdio: 'inherit' });
  const B = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
  const r = spawnSync(path.join(STUDIO, 'node_modules', '.bin', 'remotion'), ['still', 'src/index.ts', composition, fichier, `--props=${JSON.stringify(props)}`, '--image-format=jpeg', '--jpeg-quality=92', '--log=error', ...(existsSync(B) ? [`--browser-executable=${B}`] : [])], { cwd: STUDIO, stdio: 'inherit' });
  if (r.status !== 0) throw new Error('Visuel non conforme à la DA (contrôle visuel en échec) : rien n\'est publié plutôt qu\'un visuel raté.');
  return fichier;
}

async function carrouselDA({ chosen, id, dir, now, titre = [], titreFlash, alternatives = [], rubrique, question, edition }) {
  const STUDIO = path.join(ROOT, 'studio');
  if (!existsSync(path.join(STUDIO, 'node_modules'))) spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: STUDIO, stdio: 'inherit' });
  if (chosen.filter((e) => e.image).length < 2) throw new Error('Moins de 2 soirées avec affiche officielle : pas de carrousel.');
      const { heure, heureSi } = await import('./dates.mjs');
      const { genresList } = await import('./genres.mjs');
      const jourC = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(Date.parse(d) - 5 * 3600e3)).replace(/^./, (c) => c.toUpperCase());
      // Contrôle qualité des affiches (12/11/2026, sans IA) : seulement des affiches dont on est sûr qu'elles annoncent
      // CETTE soirée (mêmes règles que le site : saisie de l'équipe, affiche lue et conforme, ou billetterie/organisateur),
      // jamais la même image pour deux soirées, et en haute définition (vignettes Shotgun 384 px floues remplacées).
      const { afficheFiable, afficheDejaLue } = await import('./site.mjs');
      const hd = (u) => String(u || '').replace(/(assets\.shotgun\.live\/image\/upload\/)[^/]*\//, '$1c_limit,w_1920,fl_lossy,f_jpg,q_auto/');
      // Image partagée par plusieurs soirées : gardée seulement pour celle dont elle est vraiment l'affiche (vérifiée),
      // et pour aucune si plusieurs passent (ambigu).
      const fiable = new Map(chosen.filter((e) => e.image).map((e) => [e, afficheFiable(e)]));
      const okParImage = {}; for (const [e, ok] of fiable) if (ok) okParImage[e.image] = (okParImage[e.image] || 0) + 1;
      const refus = chosen.filter((e) => e.image && (!fiable.get(e) || okParImage[e.image] > 1));
      for (const e of refus) console.error(`Affiche écartée (non vérifiée ou partagée par plusieurs soirées) : ${e.name}`);
      // Affiche déjà vérifiée et téléchargée par le site (même fichier net que sur teufyparty.com) : réutilisée telle quelle.
      const { createHash } = await import('node:crypto');
      const autoDir = path.join(ROOT, 'studio', 'public', 'evenements', 'auto');
      await mkdir(autoDir, { recursive: true });
      const { copieAffiche, nomVignette, prixDiapo } = await import('./site.mjs');
      // Lien Instagram changé ou expiré (403) : copie vérifiée de l'affiche officielle de CETTE soirée (décision du comité, 11/12/2026).
      const locale = (e) => { let f = path.join(ROOT, 'site', 'affiches', `${createHash('sha1').update(String(e.image)).digest('hex').slice(0, 12)}.jpg`);
        if (!existsSync(f)) f = copieAffiche(e);
        if (!f) return ''; const dst = path.join(autoDir, path.basename(f)); copyFileSync(f, dst); return `evenements/auto/${path.basename(f)}`; };
      // Lien d'affiche Instagram expiré sans copie : image du jour du MÊME post, relue sur le compte du lieu (contrôle du 17/12/2026).
      const fraiches = new Map(); const igF = igConfig();
      if (igF) { const { imageFraiche } = await import('./affiches-fraiches.mjs');
        for (const e of chosen.filter((x) => x.image && !refus.includes(x)).slice(0, 8)) {
          if (existsSync(path.join(ROOT, 'site', 'affiches', `${createHash('sha1').update(String(e.image)).digest('hex').slice(0, 12)}.jpg`)) || copieAffiche(e)) continue;
          const u = await imageFraiche(e, { ig: igF, businessDiscovery }).catch(() => '');
          if (u) { fraiches.set(e, u); console.log(`Affiche « ${e.name} » : lien Instagram expiré, image du même post relue sur le compte du lieu.`); } } }
      // 29/12/2026 : affiche déjà lue et jugée conforme par la reconstruction du site (afficheDejaLue) : le studio reprend ce verdict
      // sans rappeler d'IA (Groq épuisé le 28/12, Gemini sans crédit). Calculé sur l'adresse d'origine de l'image (clé du cache).
      const dejaLue = new Set(chosen.filter((e) => e.image && afficheDejaLue(e)));
      const avecImage = chosen.filter((e) => e.image && !refus.includes(e)).map((e) => ({ ...e, image: locale(e) || fraiches.get(e) || hd(e.image), _affiche_lue: dejaLue.has(e) })).slice(0, 8);
      const villes = [...new Set(avecImage.map((e) => e.city).filter(Boolean))];
      // Titres calculés sur les dates RÉELLES des soirées gardées (jamais « cette semaine » pour des dates du mois).
      const { periodeDe } = await import('./periode.mjs');
      const P = periodeDe(avecImage.map((e) => e.start), now); chosen.periode = P;
      if (edition) {
        const nb = avecImage.length, sem = Math.floor(now / (7 * 864e5));
        // 01/01/2027 (revue de croissance) : titres par période dans titresListe (src/titres.mjs).
        const { titresListe } = await import('./titres.mjs');
        const T = titresListe(edition, P, nb);
        // 29/12/2026 (revue de croissance) : l'an dernier, « Les premières soirées techno de l'année » (02/01/2026) a touché 3 821
        // comptes avec 80 partages, et nos titres génériques de fin décembre (« Ton week-end est réglé », « Où sortir ce week-end »)
        // 206 à 227. Toutes les soirées gardées dans les 15 premiers jours de janvier : titre « premières … de l'année » d'abord
        // (contrôlé par periodeTitre, src/coherence.mjs).
        const { titresDebutAnnee } = await import('./coherence.mjs');
        const annee = titresDebutAnnee(avecImage.map((e) => e.start), edition);
        // 17/12/2026 : jamais le titre d'une des 9 dernières cases de la grille (src/titres.mjs).
        titreFlash = titreFrais([titreFlash, ...alternatives, ...(alternatives.length ? [] : [...annee, ...T.slice(sem % T.length), ...T])], hist);
        question ||= edition === 'tekno' ? `Tu vas raver [où] ${P.label} ?` : `Tu vas [où] ${P.label} ?`;
        rubrique ||= edition === 'tekno' ? "Édition Tekno · Côte d'Azur" : undefined;
        chosen.titrePost = titreFlash.replace(/[[\]]/g, '');
        console.log(`Carrousel : période « ${P.label} », titre « ${chosen.titrePost} »`);
      } else if (titreFlash) { titreFlash = titreFrais([titreFlash, ...alternatives], hist); chosen.titrePost = titreFlash.replace(/[[\]]/g, ''); }
      const dts = avecImage.map((e) => new Date(Date.parse(e.start) - 5 * 3600e3)).sort((a, b) => a - b);
      const fmt = (d, o) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...o }).format(d);
      const sous = dts.length ? (fmt(dts[0], { day: 'numeric', month: 'long' }) === fmt(dts.at(-1), { day: 'numeric', month: 'long' }) ? `le ${fmt(dts[0], { weekday: 'long', day: 'numeric', month: 'long' })}`
        : `du ${fmt(dts[0], { day: 'numeric', ...(fmt(dts[0], { month: 'long' }) === fmt(dts.at(-1), { month: 'long' }) ? {} : { month: 'long' }) })} au ${fmt(dts.at(-1), { day: 'numeric', month: 'long' })}`) : '';
      // 21/12/2026 : prix des diapos par prixDiapo (src/site.mjs) : « prix sur la billetterie » seulement s'il y a une billetterie.
      const entree = { photo: cheminCouv(edition === 'tekno' || edition === 'techno' ? ['lasers', 'dj', 'foule', 'danse'] : ['danse', 'foule', 'dj', 'rire', 'terrasse', 'plage', 'lasers']), sous, titre, titreFlash, rubrique, question, lieu: (villes.length === 1 ? villes[0] : "CÔTE D'AZUR").toUpperCase(), pied: villes.slice(0, 3).map((v) => v.replace(/-du-.*$/i, '')).join(' · ').toUpperCase(),
        soirees: avecImage.map((e, i) => ({ id: `${i}-${hash(e.name)}`, vedette: vedettes(avecImage).includes(e), nom: nomDiapo(e, nomVignette), genre: (genresList(e).slice(0, 2).join(' & ') || 'soirée').toLowerCase(), jour: jourC(e.start), debut: e.start, heures: heureSi(e) ? `dès ${heureSi(e)}` : '', // 23h59 bouche-trou : aucune heure (voir dates.mjs, 28/12/2026)
          prix: prixDiapo(e), lieu: [e.venue, e.city && !String(e.venue || '').toLowerCase().includes(String(e.city).toLowerCase().split(/[\s-]/)[0]) ? e.city : ''].filter(Boolean).join(' · '), image: e.image, ...(e._affiche_lue ? { affiche_lue: true } : {}) })) };
      const fe = path.join(ROOT, 'out', `carrousel-${id}.json`);
      await mkdir(path.dirname(fe), { recursive: true });
      entree.mise = miseCouv();
      // 08/12/2026 : test des vraies photos (src/photos.mjs, BANQUE_VRAIES) : couverture et diapo de fin en vraie photo, mise
      // « cadre » ou « bandeau » (photos paysage), publication sans étiquette IA (aucune image générée).
      if (config.reglages?.vraies_photos !== false && BANQUE_VRAIES.length >= 4) {
        const recentes = photosRecentes([...AMORCE_PHOTOS, ...hist]).filter((x) => String(x).startsWith('vraies/')).map((x) => x.slice(7));
        const pref = edition === 'tekno' || edition === 'techno' ? ['techno', 'foule'] : (chosen.periode?.label === 'le 31 décembre' ? ['fetes', 'foule'] : ['foule', 'potes', 'fetes']);
        const couv = choisirPhoto(pref, recentes, BANQUE_VRAIES);
        const fin = choisirPhoto(pref, [couv, ...recentes], BANQUE_VRAIES);
        entree.photo = `decors/vraies/${couv}.jpg`; entree.photoFin = `decors/vraies/${fin}.jpg`;
        PHOTO_COUV = `vraies/${couv}`; VRAIE_COUV = true;
        if (!MISES_VRAIES.includes(entree.mise)) entree.mise = MISE_COUV = choisirMise(misesRecentes([...AMORCE_PHOTOS, ...hist]), MISES_VRAIES);
        // 17/12/2026 : la mise « bandeau » ne prend qu'une photo claire (la moitié haute de la case est la photo).
        if (entree.mise === 'bandeau' && !LUMINEUSES.includes(couv)) { const claire = choisirPhoto(pref, recentes, BANQUE_VRAIES.filter((x) => LUMINEUSES.includes(x))); if (claire && LUMINEUSES.includes(claire)) { entree.photo = `decors/vraies/${claire}.jpg`; PHOTO_COUV = `vraies/${claire}`; } }
      }
      const lancer = async () => { await writeFile(fe, JSON.stringify(entree)); return spawnSync('node', [path.join(ROOT, 'studio', 'scripts', 'affiches.mjs'), fe, dir], { cwd: path.join(ROOT, 'studio'), stdio: 'inherit', timeout: 15 * 60e3, env: { ...process.env, NODE_USE_ENV_PROXY: '1', GEMINI_EN_PAUSE: (await import('./llm.mjs')).geminiEnPause(config) ? '1' : '0' } }); };
      let r = await lancer();
      // Mise en page refusée par le contrôle visuel (texte trop long…) : on refait avec la composition d'origine.
      if (r.status !== 0 && r.status !== 3 && entree.mise !== 'bas') { console.error(`Couverture « ${entree.mise} » refusée : mise « bas » à la place.`); entree.mise = MISE_COUV = 'bas'; r = await lancer(); }
      if (r.status === 0) {
        let fichiers = JSON.parse(await readFile(path.join(dir, 'carrousel.json'), 'utf8')).fichiers;
        let gardesIds = new Set(JSON.parse(await readFile(path.join(dir, 'carrousel.json'), 'utf8')).soirees);
        // 21/12/2026 (comité du 20/12, « 8 soirées à ne pas rater » refusé : 7 soirées dans le post) : le studio écarte une diapo
        // (affiche illisible…) après que le titre a compté les soirées. Le titre et la couverture sont refaits sur les soirées gardées.
        const avant = entree.soirees.length, gardees = entree.soirees.filter((x) => gardesIds.has(x.id));
        const titreJuste = titreApresRetrait(entree.titreFlash, avant, gardees.length);
        if ((titreJuste !== entree.titreFlash || (!entree.titreFlash && gardees.length < avant)) && gardees.length >= 2) {
          console.error(`Carrousel : ${avant - gardees.length} diapo(s) écartée(s) par le studio, titre refait (« ${String(entree.titreFlash).replace(/[[\]]/g, '')} » → « ${titreJuste.replace(/[[\]]/g, '')} »).`);
          entree.soirees = gardees; if (titreJuste) { entree.titreFlash = titreFlash = titreJuste; chosen.titrePost = titreJuste.replace(/[[\]]/g, ''); }
          // Période de la couverture recalculée sur les soirées gardées (« du 26 au 31 décembre »).
          const dg = gardees.map((x) => new Date(Date.parse(x.debut) - 5 * 3600e3)).sort((a, b) => a - b);
          if (dg.length) entree.sous = fmt(dg[0], { day: 'numeric', month: 'long' }) === fmt(dg.at(-1), { day: 'numeric', month: 'long' }) ? `le ${fmt(dg[0], { weekday: 'long', day: 'numeric', month: 'long' })}`
            : `du ${fmt(dg[0], { day: 'numeric', ...(fmt(dg[0], { month: 'long' }) === fmt(dg.at(-1), { month: 'long' }) ? {} : { month: 'long' }) })} au ${fmt(dg.at(-1), { day: 'numeric', month: 'long' })}`;
          r = await lancer();
          if (r.status !== 0) throw new Error('Carrousel refait après retrait d\'une diapo : contrôle visuel en échec, rien n\'est publié plutôt qu\'un titre faux.');
          fichiers = JSON.parse(await readFile(path.join(dir, 'carrousel.json'), 'utf8')).fichiers;
          gardesIds = new Set(JSON.parse(await readFile(path.join(dir, 'carrousel.json'), 'utf8')).soirees);
          if (gardesIds.size !== gardees.length && (titreApresRetrait(entree.titreFlash, gardees.length, gardesIds.size) !== entree.titreFlash || !entree.titreFlash)) throw new Error('Carrousel : le nombre de soirées du titre ne correspond toujours pas aux diapos, rien n\'est publié.');
        }
        chosen.splice(0, chosen.length, ...avecImage.filter((e, i) => gardesIds.has(`${i}-${hash(e.name)}`)).map(({ _affiche_lue, ...e }) => e));
        return fichiers;
      }
      throw new Error('Carrousel non conforme à la DA (contrôle visuel en échec ou moins de 2 affiches officielles) : rien n\'est publié plutôt qu\'un visuel raté.');
}

// Reel « Flash » inédit : le scénariste IA écrit (sujet utile, script, plans), Gemini fait les photos verticales.
// Une photo manquante est remplacée par une photo de la banque de la DA (même style).
// Capture d'une page du site, comme sur un téléphone, au format du reel (1080×1920).
async function captureSite(pageDemandee, f) {
  // « page@2 » : même page, faite défiler de 2 écrans (pour ne pas montrer deux fois la même image dans un reel).
  const [page, defile] = String(pageDemandee).split('@');
  const { chromium } = await import('playwright');
  const PAGES = { accueil: '', 'ce-soir': 'ce-soir/', 'pres-de-moi': 'ce-soir/', 'manger-tard': 'manger-tard/', avantages: 'avantages/', 'clubs-bars': 'clubs-bars/' };
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 693 }, deviceScaleFactor: 1080 / 390, isMobile: true, hasTouch: true, geolocation: { latitude: 43.6961, longitude: 7.2718 }, permissions: ['geolocation'], locale: 'fr-FR' });
    const p = await ctx.newPage();
    await p.goto(`https://teufyparty.com/${PAGES[page] ?? ''}`, { waitUntil: 'networkidle', timeout: 60000 });
    await p.waitForTimeout(1200);
    if (page === 'pres-de-moi') { await p.click('[data-pres]').catch(() => {}); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('.dist-moi')?.closest('section')?.scrollIntoView()); await p.waitForTimeout(800); }
    else if (page !== 'accueil' || defile) { const k = Number(defile || 1); await p.evaluate((k) => scrollBy(0, innerHeight * 0.9 * k), k); await p.waitForTimeout(900); }
    mkdirSync(path.dirname(f), { recursive: true });
    await p.screenshot({ path: f, type: 'jpeg', quality: 92 });
  } finally { await b.close(); }
}

async function nouveauFlash(STUDIO, id, rubrique) {
  const env = { ...process.env, NODE_USE_ENV_PROXY: '1' };
  if (!existsSync(path.join(STUDIO, 'node_modules'))) spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: STUDIO, stdio: 'inherit' });
  const e = spawnSync('node', [path.join(STUDIO, 'scripts', 'ecrire-flash.mjs'), rubrique], { cwd: STUDIO, env, stdio: ['ignore', 'pipe', 'inherit'] });
  const sortie = (e.stdout?.toString() || '').trim().split('\n');
  console.log(sortie.slice(0, -1).join('\n'));
  const fichier = sortie.at(-1);
  if (e.status !== 0 || !fichier || !existsSync(fichier)) throw new Error('Scénariste : aucun reel écrit.');
  const c = JSON.parse(await readFile(fichier, 'utf8'));
  // Captures du vrai site (rubrique « Teufy ») : nettes, 1080×1920, prises avant les décors générés.
  const fd = path.join(STUDIO, 'scripts', 'decors', `reel-${c.id}.json`);
  const decorsC = existsSync(fd) ? JSON.parse(await readFile(fd, 'utf8')) : { decors: [] };
  for (const d of decorsC.decors || []) {
    const m = String(d.prompt || '').match(/^capture:([a-z-]+)/); if (!m) continue;
    const f = path.join(STUDIO, 'public', 'decors', `reel-${c.id}`, `${d.id}.jpg`);
    try { await captureSite(m[1], f); console.log(`[${id}] capture du site « ${m[1]} »`); } catch (err) { console.error(`[${id}] capture ${m[1]} impossible : ${err.message}`); }
  }
  if (process.env.GEMINI_API_KEY) spawnSync('node', [path.join(STUDIO, 'scripts', 'decors.mjs'), fd], { cwd: STUDIO, env, stdio: 'inherit' });
  // Sans Gemini (crédit épuisé) : tout le stock d'images déjà générées, jamais une image prise dans les 40 derniers plans
  // (avant : toujours les 6 mêmes photos, d'un reel à l'autre — remarque du directeur 13/11/2026).
  const fu = path.join(ROOT, 'contenus', 'decors-utilises.json');
  const utilises = existsSync(fu) ? JSON.parse(readFileSync(fu, 'utf8')) : [];
  const stock = [];
  const fouille = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) fouille(p); else if (/\.jpg$/.test(e.name) && !/couv|carrousel|logo/.test(p)) stock.push(path.relative(path.join(STUDIO, 'public'), p)); } };
  fouille(path.join(STUDIO, 'public', 'decors'));
  const libres = stock.filter((x) => !utilises.slice(-40).includes(x) && !x.includes(`reel-${c.id}/`)).sort(() => Math.random() - 0.5);
  c.extra.plans.forEach((pl, i) => {
    if (existsSync(path.join(STUDIO, 'public', pl.photo))) return;
    pl.photo = libres[i % Math.max(1, libres.length)] || 'decors/da/danse.jpg';
    console.error(`[${id}] photo ${i + 1} manquante : ${pl.photo} (stock, pas encore utilisée récemment).`);
  });
  writeFileSync(fu, JSON.stringify([...utilises, ...c.extra.plans.map((pl) => pl.photo)].slice(-200)) + '\n');
  await writeFile(fichier, JSON.stringify(c, null, 2) + '\n');
  return { fichier, ...c };
}

// Les 3 soirées vedettes d'un carrousel : meilleur potentiel de buzz parmi celles dont l'organisateur a un compte
// Instagram certain. Elles sont en couverture ET leurs organisateurs sont invités en collaboration.
function vedettes(soirees) {
  return [...soirees].filter((e) => comptesConfirmes(e).length).sort((a, b) => potentiel(b) - potentiel(a)).slice(0, 3);
}
// Potentiel de clics d'une soirée : buzz estimé (tête d'affiche, lieu, événement unique…) et audience des comptes
// Instagram liés (organisateur, lieu, artistes) — un compte suivi par 30 000 personnes qui partage le post en
// collaboration, c'est autant de vues en plus.
function potentiel(e) {
  const aud = Math.max(0, ...comptesConfirmes(e).map(abonnesDe)); // comptes vérifiés seulement
  return 0.6 * (e.buzz ?? 0.5) + 0.4 * Math.min(1, Math.log10(1 + aud) / 5); // 100 000 abonnés = audience maximale
}
// Comptes à inviter en collaboration : tous les comptes liés aux soirées du carrousel, du plus suivi au moins suivi
// (la vérification garde ensuite les 3 premiers comptes confirmés).
function comptesCollab(soirees) {
  const tous = [...new Set(soirees.flatMap((e) => comptesConfirmes(e)))]; // jamais un pseudo deviné
  return tous.sort((a, b) => abonnesDe(b) - abonnesDe(a)).slice(0, 8);
}

// --- Jours de fête : posts spéciaux bonus (hors calendrier) ------------------------------------
function feteDue(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit', hour: 'numeric', hourCycle: 'h23', year: 'numeric' }).formatToParts(now).map((x) => [x.type, x.value]));
  const jour = `${parts.month}-${parts.day}`;
  const f = (config.fetes?.liste || []).find((x) => x.date === jour && x.actif !== false); // carte retirée par le comité (11/12/2026)
  if (!f || config.fetes?.actif === false) return null;
  if (+parts.hour < (f.heure ?? 12) || +parts.hour > 22) return null;
  if (hist.some((h) => h.fete === `${f.id}-${parts.year}`)) return null; // déjà fait cette année
  return f;
}

// Deux nouvelles photos par jour dans la banque de la DA (studio/public/decors/da), jusqu'à 72 : même style (flash 35 mm, nuit),
// mêmes thèmes que les 12 photos d'origine, scène différente à chaque fois. Gemini seulement (robots automatiques, budget commun).
async function enrichirDA({ parJour = 2, max = 72 } = {}) {
  if (!process.env.GEMINI_API_KEY) return;
  const STUDIO = path.join(ROOT, 'studio'), dir = path.join(STUDIO, 'public', 'decors', 'da');
  const marque = path.join(ROOT, 'contenus', 'da-enrichie.txt'), jour = slotOfDay(NOW).date;
  if (existsSync(marque) && readFileSync(marque, 'utf8').trim() === jour) return;
  const presentes = readdirSync(dir).filter((f) => f.endsWith('.jpg')).map((f) => f.replace(/\.jpg$/, ''));
  if (presentes.length >= max) return;
  const da = JSON.parse(await readFile(path.join(STUDIO, 'scripts', 'decors', 'da.json'), 'utf8'));
  const n = (t) => presentes.filter((x) => x === t || x.startsWith(`${t}-`)).length;
  const lieux = ['a packed club dancefloor', 'a beach bar at night', 'a narrow old-town street at night', 'a rooftop with city lights', 'a taxi back seat', 'a terrace with string lights', 'a festival crowd near the sea', 'a house party kitchen', 'a karaoke bar', 'a club entrance queue'];
  const choix = [...da.decors].sort((a, b) => n(a.id) - n(b.id) || Math.random() - 0.5).slice(0, parJour);
  const decors = choix.map((d) => { const k = n(d.id) + 1; return { id: `${d.id}-${k}`, format: '4:5', prompt: `${d.prompt} New scene, different from previous photos of this series: different people, outfits and setting (${lieux[(k + d.id.length) % lieux.length]}), different camera angle.` }; });
  const def = path.join(ROOT, 'out', 'da-enrichie.json');
  await mkdir(path.dirname(def), { recursive: true });
  await writeFile(def, JSON.stringify({ concept: 'da', style: da.style, qualite: 'premium', decors }));
  spawnSync('node', [path.join(STUDIO, 'scripts', 'decors.mjs'), def], { cwd: STUDIO, stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  const faites = decors.filter((d) => existsSync(path.join(dir, `${d.id}.jpg`))).map((d) => d.id);
  await writeFile(marque, `${jour}\n`);
  console.log(`Banque DA : ${faites.length} nouvelle(s) photo(s) (${faites.join(', ') || 'aucune'}), ${presentes.length + faites.length} au total.`);
}

// Photo de la fête : générée une fois par Gemini dans le style de la DA (puis gardée), sinon une photo de la banque.
async function photoFete(f) {
  const STUDIO = path.join(ROOT, 'studio');
  const rel = `decors/fetes/${f.id}.jpg`;
  if (!existsSync(path.join(STUDIO, 'public', rel)) && process.env.GEMINI_API_KEY) {
    const da = JSON.parse(await readFile(path.join(STUDIO, 'scripts', 'decors', 'da.json'), 'utf8'));
    const def = path.join(ROOT, 'out', `fete-${f.id}.json`);
    await mkdir(path.dirname(def), { recursive: true });
    await writeFile(def, JSON.stringify({ concept: 'fetes', style: da.style, decors: [{ id: f.id, format: '4:5', prompt: f.photo }] }));
    spawnSync('node', [path.join(STUDIO, 'scripts', 'decors.mjs'), def], { cwd: STUDIO, stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  }
  return existsSync(path.join(STUDIO, 'public', rel)) ? rel : 'decors/da/danse.jpg';
}

// --- Stories du jour (sans IA) ------------------------------------------------------------------------------
async function storyStill(props, fichier) {
  props = (await import('./captions.mjs')).sansEmoji(props); // aucun emoji dans les visuels (directeur, 19/11/2026)
  const STUDIO = path.join(ROOT, 'studio');
  if (!existsSync(path.join(STUDIO, 'node_modules'))) spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: STUDIO, stdio: 'inherit' });
  const B = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
  const r = spawnSync(path.join(STUDIO, 'node_modules', '.bin', 'remotion'), ['still', 'src/index.ts', 'story', fichier, `--props=${JSON.stringify(props)}`, '--image-format=jpeg', '--jpeg-quality=92', '--log=error', ...(existsSync(B) ? [`--browser-executable=${B}`] : [])], { cwd: STUDIO, stdio: 'inherit' });
  if (r.status !== 0) throw new Error('story non conforme au contrôle visuel');
  return fichier;
}
function versStudio(fichier) { const rel = path.join('evenements', 'auto', path.basename(fichier)); mkdirSync(path.join(ROOT, 'studio', 'public', 'evenements', 'auto'), { recursive: true }); copyFileSync(fichier, path.join(ROOT, 'studio', 'public', rel)); return rel; }

async function storiesPreparer(S) {
  const histo = existsSync(path.join(ROOT, S.FICHIER_HISTO)) ? JSON.parse(readFileSync(path.join(ROOT, S.FICHIER_HISTO), 'utf8')) : [];
  const dues = S.storiesDues(NOW, histo);
  const dir = path.join(MEDIA_DIR, 'stories');
  await mkdir(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (/^\d{4}-\d{2}-\d{2}/.test(f) && f.slice(0, 10) < S.jourParis(new Date(NOW - 3 * 864e5))) rmSync(path.join(dir, f), { force: true });
  const { fautesTexte } = await import('./controle-texte.mjs');
  const { afficheFiable, tailleJpeg } = await import('./site.mjs');
  const { createHash } = await import('node:crypto');
  const { heure } = await import('./dates.mjs');
  const evts = (await import('./recherche.mjs')).lireCache().evenements || [];
  // Affiche vérifiée, déjà téléchargée nette par le site (même règle que les carrousels).
  const affiche = (e) => { if (!e.image || !afficheFiable(e)) return ''; const f = path.join(ROOT, 'site', 'affiches', `${createHash('sha1').update(String(e.image)).digest('hex').slice(0, 12)}.jpg`); if (!existsSync(f)) return ''; const d = tailleJpeg(f); return d && Math.max(d[0], d[1]) < 420 ? '' : f; }; // trop petite = floue en story
  const jour = S.jourParis(NOW), plan = [];
  const lieuDe = (e) => [e.venue, e.city && !String(e.venue || '').toLowerCase().includes(String(e.city).toLowerCase()) ? e.city : ''].filter(Boolean).join(', ');
  const cadre = async (props, nom) => { for (const t of [props.rubrique, props.texte]) { const f = fautesTexte(t); if (f.length) throw new Error(`texte refusé (${f.join(', ')}) : « ${t} »`); } return path.basename(await storyStill(props, path.join(dir, `${jour}-${nom}.jpg`))); };
  const question = async (cle) => {
    const q = S.questionDuJour(NOW.getTime(), histo, { postes: hist.map((h) => h.debat).filter(Boolean) });
    if (!q) return null;
    const carte = await couvertureDA(q.debat ? { photo: photoDA(['rire', 'selfie', 'danse', 'terrasse'], NOW), fond: 'nuit', rubrique: 'Débat', titre: q.q, options: [q.a, q.b] } : { photo: photoDA(['rire', 'selfie', 'danse', 'terrasse'], NOW), rubrique: 'Question', titre: q.q }, path.join(dir, `${jour}-${cle}-carte.jpg`));
    return { cles: [q.cle], frames: [{ image: await cadre({ image: versStudio(carte), rubrique: 'Ton avis', texte: q.debat ? 'A ou B ? Réponds en message' : 'Réponds en message' }, cle) }] };
  };
  for (const s of dues) {
    let r = null;
    try {
      if (s.fichiers) {
        // Story prête : fichiers déjà faits (contenus/stories-pretes.json), seulement dans media/ (jamais un chemin hors du dépôt).
        r = { cles: [s.type], frames: [] };
        for (const [i, f] of s.fichiers.entries()) {
          const srcF = path.resolve(ROOT, f);
          if (!srcF.startsWith(path.join(ROOT, 'media') + path.sep) || !existsSync(srcF)) { console.error(`Story prête introuvable : ${f}`); continue; }
          const nom = `${jour}-${s.type}-${i + 1}.jpg`; copyFileSync(srcF, path.join(dir, nom)); r.frames.push({ image: nom });
        }
      } else if (s.type === 'soirees') {
        const x = S.soireesDuSoir(evts, NOW.getTime(), { potentiel, afficheOk: (e) => !!affiche(e) });
        if (x) r = { cles: x.soirees.map((e) => e.name), frames: [] };
        // Une affiche refusée (trop petite, texte trop long) n'emporte plus toute la story (20/11/2026 : une affiche de
        // 155×200 px a privé la story de ses 15 soirées) : on l'écarte et on garde les autres.
        for (const [i, e] of (x?.soirees || []).entries()) {
          try { r.frames.push({ image: await cadre({ image: versStudio(affiche(e)), entier: true, rubrique: `${x.quand} · ${heure(e.start)}`, texte: `${e.name} · ${lieuDe(e)}` }, `soirees-${i}`) }); }
          catch (err) { r.cles = r.cles.filter((c) => c !== e.name); r.erreur = err.message; console.error(`Story soirees : « ${e.name} » écartée (${err.message})`); }
        }
      } else if (s.type === 'offre') {
        const o = S.offreDuJour(config, NOW.getTime(), histo);
        if (o) {
          const carte = await couvertureDA({ photo: photoDA(['terrasse', 'rooftop', 'rire'], NOW), rubrique: 'Avantage Teufy', titre: o.titre, sous: [o.partenaire, o.ville, o.conditions].filter(Boolean).join(' · ') }, path.join(dir, `${jour}-offre-carte.jpg`));
          r = { cles: [o.cle], frames: [{ image: await cadre({ image: versStudio(carte), rubrique: 'Bon plan', texte: o.code ? `Code ${o.code} sur la billetterie` : 'Montre cette story sur place' }, 'offre') }] };
        }
      } else if (s.type === 'repost') {
        const ig = igConfig();
        const medias = ig ? await compteMedia(ig, 50, 'media_url,like_count,comments_count') : [];
        const x = S.repostDuJour(hist, medias, NOW.getTime(), histo);
        // La vidéo est copiée chez nous (21/11/2026 : le lien temporaire d'Instagram expirait et l'envoi échouait, erreur 2207076).
        let local = '';
        if (x) { try { const rep = await fetch(x.url, { signal: AbortSignal.timeout(60000) }); const b = Buffer.from(await rep.arrayBuffer()); if (rep.ok && b.length > 50000 && /video|octet/.test(rep.headers.get('content-type') || 'video')) { local = `${jour}-repost.mp4`; writeFileSync(path.join(dir, local), b); } } catch (err) { console.error(`Story repost : vidéo non téléchargée (${err.message})`); } }
        r = x && local ? { cles: [x.cle], frames: [{ video: local, local: true }] } : await question('repost'); // rien à reposter (ou vidéo introuvable) : une question
      } else if (s.type === 'question') {
        r = await question('question');
      } else if (s.type === 'videos') {
        const mail = config.site?.email || 'teufy.app@gmail.com';
        const carte = await couvertureDA({ photo: photoDA(['foule', 'danse', 'lasers', 'selfie'], NOW), rubrique: 'Ta vidéo', titre: 'Ta meilleure vidéo de soirée ?', sous: `Envoie-la en WeTransfer à ${mail} : on la reposte en te créditant` }, path.join(dir, `${jour}-videos-carte.jpg`));
        r = { cles: [`v-${jour}`], frames: [{ image: await cadre({ image: versStudio(carte), rubrique: 'Qualité originale', texte: 'WeTransfer, en HD : ta soirée sur Teufy' }, 'videos') }] };
      } else if (s.type === 'astuce') {
        const a = S.astuceDuJour(NOW.getTime(), histo);
        if (a) {
          const carte = await couvertureDA({ photo: photoDA(['rire', 'terrasse', 'foule', 'rooftop'], NOW), rubrique: 'Astuce', titre: a.titre, sous: a.sous }, path.join(dir, `${jour}-astuce-carte.jpg`));
          r = { cles: [a.cle], frames: [{ image: await cadre({ image: versStudio(carte), rubrique: 'Le bon réflexe', texte: 'Envoie-la à ton pote qui en a besoin' }, 'astuce') }] };
        }
      } else if (s.type === 'coeur') {
        const montrees = new Set([...histo.filter((h) => h.type === 'soirees' && Date.parse(h.le) > NOW - 3 * 864e5).flatMap((h) => h.cles || []), ...plan.filter((p) => p.type === 'soirees').flatMap((p) => p.cles)]);
        const x = S.coupDeCoeur(evts.filter((e) => !montrees.has(e.name)), NOW.getTime(), histo, { potentiel, afficheOk: (e) => !!affiche(e), comptes: comptesConfirmes });
        if (x) r = { cles: [x.cle], frames: [{ image: await cadre({ image: versStudio(affiche(x.soiree)), entier: true, rubrique: `Coup de cœur · ${S.quandTexte(x.soiree.start)}`, texte: `${x.soiree.name} · @${x.compte}` }, 'coeur') }] };
      }
    } catch (err) { console.error(`Story ${s.type} : ${err.message}`); r = { cles: [], frames: [], erreur: err.message }; }
    // Panne (rendu, API, quota) : notée, pour que la story soit reprise au passage suivant au lieu d'être notée « vide ».
    plan.push({ type: s.type, cles: r?.cles || [], frames: r?.frames || [], ...(r?.erreur && !r.frames?.length ? { erreur: String(r.erreur).slice(0, 200) } : {}) });
    console.log(`Story ${s.type} : ${r?.frames?.length || 0} image(s)${r?.cles?.length ? ` (${r.cles.join(', ')})` : ''}`);
  }
  await writeFile(path.join(dir, 'plan.json'), JSON.stringify({ jour, plan }, null, 2));
}

async function storiesPublier(S) {
  const f = path.join(MEDIA_DIR, 'stories', 'plan.json');
  if (!existsSync(f)) return console.log('Stories : rien de préparé.');
  const { jour, plan } = JSON.parse(await readFile(f, 'utf8'));
  // Plan d'un autre jour (préparation du jour en échec) : jamais publié (« Ce soir » d'hier montré aujourd'hui).
  if (jour !== S.jourParis(NOW)) { console.error(`::warning::Stories : le plan préparé date du ${jour}, pas d'aujourd'hui : rien n'est publié.`); return; }
  const ig = igConfig();
  const fh = path.join(ROOT, S.FICHIER_HISTO);
  const histo = existsSync(fh) ? JSON.parse(readFileSync(fh, 'utf8')) : [];
  let base = MEDIA_BASE;
  const url = (n) => adresseVersionnee(`${base}/stories/${n}`, path.join(MEDIA_DIR, 'stories', n));
  const images = S.fichiersEnLigne(plan).map(url); // images et vidéos copiées (repost)
  if (images.length && !DRY && ig && !(await waitOnline(images, 4 * 60e3))) { // sinon l'adresse de secours GitHub, en ligne dès l'envoi
    const fb = process.env.MEDIA_FALLBACK_URL;
    if (!fb) throw new Error('Stories : fichiers pas en ligne.');
    base = fb.replace(/\/$/, '');
    if (!(await waitOnline(S.fichiersEnLigne(plan).map(url), 3 * 60e3))) throw new Error('Stories : fichiers introuvables.');
  }
  // Auto-contrôle (19/11/2026) : une story n'est notée « faite » que si TOUTES ses images sont en ligne ; sinon le passage
  // suivant republie seulement celles qui manquent (avant, une story ratée était notée faite et jamais refaite).
  const { storiesEnLigne } = await import('./instagram.mjs');
  for (const p of plan) {
    const deja = histo.find((x) => x.jour === jour && x.type === p.type);
    if (S.storyFaite(deja)) continue;
    // Story sans aucune image : notée « vide », jamais « faite ». Vide à cause d'une panne (`erreur`) : reprise au passage
    // suivant tant que sa fenêtre est ouverte ; vide faute de contenu conforme : rien d'autre à faire aujourd'hui.
    if (!p.frames?.length) {
      if (!DRY && ig) { if (deja) Object.assign(deja, { erreur: p.erreur || undefined, le: new Date().toISOString() }); else histo.push({ jour, type: p.type, vide: true, ids: [], ...(p.erreur ? { erreur: p.erreur } : {}), le: new Date().toISOString() }); }
      console.error(p.erreur ? `::warning::Story ${p.type} : panne (${p.erreur}), reprise au prochain passage.` : `Story ${p.type} : aucune image conforme, pas publiée aujourd'hui.`);
      continue;
    }
    if (deja?.vide) { delete deja.vide; delete deja.erreur; deja.cles = p.cles; } // story reprise après une panne
    const entree = deja || { jour, type: p.type, cles: p.cles, ids: [], faites: [] };
    entree.faites ||= entree.ids.map((_, k) => k); // anciennes entrées : tout ce qui a un id
    for (const [k, fr] of p.frames.entries()) {
      if (entree.faites.includes(k)) continue;
      if (DRY || !ig) { console.log(`Story ${p.type} (aperçu) : ${fr.image || fr.video}`); continue; }
      try { const st = await publishStory(fr.image ? url(fr.image) : fr.local ? url(fr.video) : fr.video, ig, { video: !!fr.video }); entree.ids.push(st.id); entree.faites.push(k); console.log(`✅ story ${p.type} publiée (${st.id})`); }
      catch (err) { console.error(`Story ${p.type} impossible : ${err.message}`); }
    }
    if (DRY || !ig) continue;
    // Relecture sur Instagram : une story acceptée par l'API mais absente des stories en ligne n'est jamais dite « en ligne »
    // (avant le 20/11/2026 : erreur affichée puis « ✅ vérifiée » juste après). Un second essai laisse à Instagram le temps.
    let enLigne = await storiesEnLigne(ig);
    if (enLigne && entree.ids.some((sid) => !enLigne.includes(sid))) { await new Promise((ok) => setTimeout(ok, 20e3)); enLigne = await storiesEnLigne(ig); }
    entree.relue = !!enLigne;
    entree.absentes = enLigne ? entree.ids.filter((sid) => !enLigne.includes(sid)) : [];
    for (const sid of entree.absentes) console.error(`::error::Story ${p.type} ${sid} : publiée selon l'API mais absente des stories en ligne.`);
    entree.manquantes = p.frames.map((_, k) => k).filter((k) => !entree.faites.includes(k));
    if (entree.manquantes.length) console.error(`::error::Story ${p.type} : ${entree.manquantes.length} image(s) pas publiée(s), nouvel essai au prochain passage.`);
    else if (!enLigne) console.error(`::warning::Story ${p.type} : ${entree.ids.length} image(s) acceptée(s) par l'API, liste des stories illisible : pas relue.`);
    else if (!entree.absentes.length) console.log(`✅ story ${p.type} vérifiée : ${entree.ids.length} image(s) en ligne.`);
    entree.le = new Date().toISOString();
    if (!deja) histo.push(entree);
  }
  await writeFile(fh, JSON.stringify(histo.slice(-400), null, 1) + '\n');
}
