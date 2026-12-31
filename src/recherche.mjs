// Recherche des soirées sur tout le web de la Côte d'Azur, par une IA gratuite (Gemini avec
// recherche Google, voir llm.mjs) :
//  - agendas des villes et offices de tourisme, billetteries (Shotgun via les moteurs de
//    recherche, DICE, Resident Advisor, Weezevent, Billetweb, Eventbrite…), sites des clubs,
//    presse locale, pages d'événements publiques ;
//  - posts Instagram récents des organisateurs et clubs suivis (API officielle Business Discovery),
//    avec l'affiche du post.
// Chaque soirée reçoit une note de pertinence pour les 17-30 ans ; le reste est écarté.
// Résultat mis en cache dans evenements-web.json (rafraîchi tous les N jours).
import * as LLM from './llm.mjs';
import { dateParis, heureAbsente, parisToUtc } from './dates.mjs';
import { lienInvente, titreGenerique, champSansSource, prixBilletterieDabord, MOTS_GENERIQUES, lienGenerique, offreAutreSoiree } from './filtre-agenda.mjs';
import { cleLieu, contexteComptes } from './comptes.mjs';
import { ageDuTexte } from './qualite-soirees.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'evenements-web.json');
const ORGAS = path.join(ROOT, 'contenus', 'organisateurs.json');

export const FICHIER_CACHE = CACHE;
export function lireCache() {
  return existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : { maj: null, evenements: [] };
}

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['evenements', 'comptes_instagram'],
  properties: {
    evenements: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        required: ['name', 'start', 'venue', 'city', 'price', 'styles', 'image', 'url', 'source_site', 'public_17_30', 'confiance', 'accroche', 'description', 'instagram', 'buzz', 'buzz_raison'],
        properties: {
          name: { type: 'string', description: 'Nom exact de la soirée.' },
          start: { type: 'string', description: 'Date et heure de début, ISO 8601 avec fuseau (ex. 2026-11-14T23:00:00+01:00).' },
          venue: { type: 'string' },
          city: { type: 'string' },
          price: { type: ['number', 'null'], description: 'Prix le plus bas en euros, 0 si gratuit, null si inconnu.' },
          styles: { type: 'array', items: { type: 'string' }, description: 'Styles musicaux (techno, house, afro house, shatta, rap…).' },
          image: { type: 'string', description: 'URL directe de l\'affiche si connue, sinon chaîne vide.' },
          url: { type: 'string', description: 'Page de la soirée ou de la billetterie.' },
          source_site: { type: 'string', description: 'Site ou compte où l\'info a été trouvée.' },
          public_17_30: { type: 'number', description: 'Pertinence pour les 17-30 ans, de 0 à 1.' },
          confiance: { type: 'number', description: 'Fiabilité de l\'info (date, lieu), de 0 à 1. 0.9 et plus seulement si confirmé sur la page officielle ou la billetterie.' },
          accroche: { type: 'string', description: 'Une phrase courte (max 100 caractères) qui donne envie d\'y aller, uniquement à partir de faits vérifiés (line-up, lieu, concept, ambiance annoncée). Ton Teufy, sans tiret cadratin, sans exagération inventée.' },
          description: { type: 'string', description: 'Présentation de 3 à 5 phrases (300 à 600 caractères) qui donne vraiment envie d\'y aller, écrite pour les 18-30 ans : le concept ou le thème de la soirée, qui joue (line-up, têtes d\'affiche et ce qui les rend connus), l\'ambiance et le son annoncés, le lieu, les horaires, le prix et ce qu\'il faut savoir (prévente, dress code, âge). UNIQUEMENT des faits présents dans les sources, sans rien inventer ; chaîne vide si les sources ne disent presque rien. Ton Teufy vivant, tutoiement, sans tiret cadratin, sans fausse rareté.' },
          instagram: { type: 'array', items: { type: 'string' }, description: 'Comptes Instagram de l\'organisateur, du lieu ou des artistes de cette soirée, seulement s\'ils sont certains (sans @).' },
          buzz: { type: 'number', description: 'Potentiel de buzz auprès des 17-30 ans, de 0 à 1 : notoriété de la tête d\'affiche ou du collectif, réputation du lieu, événement unique (festival, ouverture, closing, anniversaire, édition spéciale, première venue), risque de sold out, soir de week-end ou veille de férié, engagement du post de l\'organisateur (likes, commentaires rapportés aux abonnés). 0,5 = soirée ordinaire.' },
          buzz_raison: { type: 'string', description: 'En quelques mots, pourquoi (faits vérifiés seulement).' },
        },
      },
    },
    comptes_instagram: { type: 'array', items: { type: 'string' }, description: 'Comptes Instagram d\'organisateurs, clubs ou collectifs de soirées de la Côte d\'Azur repérés (sans @).' },
  },
};

const CIBLE = `Public visé par Teufy : les 17-30 ans qui sortent sur la Côte d'Azur et dans le Var (Nice, Cannes, Antibes, Juan-les-Pins, Monaco, Menton, Cagnes, Saint-Laurent-du-Var, Grasse, Fréjus, Saint-Raphaël, Saint-Tropez, Toulon, Hyères…).
À garder : soirées en club, DJ sets, techno, house, afro, shatta, amapiano, rap, RnB, électro, soirées étudiantes, open airs, rooftops, day parties, festivals, concerts qui attirent ce public, soirées à thème.
À écarter (public_17_30 bas) : théâtre, musique classique, opéra, conférences, salons, événements enfants ou seniors, dîners spectacles chers, sport.`;

// Posts récents des comptes d'organisateurs (légende + affiche), pour extraction.
async function postsOrganisateurs({ ig, api, comptes, now, log }) {
  const out = [];
  const valides = [], introuvables = [];
  for (const handle of comptes) {
    try {
      const bd = await api.businessDiscovery(handle, ig);
      valides.push(handle);
      for (const m of bd.media?.data || []) {
        if ((now - new Date(m.timestamp)) / 86400e3 > 21 || !m.caption) continue;
        out.push({ compte: handle, abonnes: bd.followers_count, likes: m.like_count, commentaires: m.comments_count, publie: m.timestamp.slice(0, 10), legende: m.caption.slice(0, 1200), affiche: m.media_type === 'VIDEO' ? '' : (m.media_url || ''), lien: m.permalink });
      }
    } catch (err) {
      // Compte inexistant, personnel ou renommé (« Invalid user id », code 110) : mis de côté 30 jours au lieu d'être relu à
      // chaque passage (21/11/2026 : 8 lectures perdues par passage sur des comptes introuvables).
      if (/code 110|Invalid user id|2207013|does not exist|cannot be found/i.test(String(err.message))) introuvables.push(handle);
      log(`  @${handle} : ${String(err.message).slice(0, 80)}`);
    }
  }
  return { posts: out.slice(0, 120), valides, introuvables };
}

// Comptes Instagram des clubs et bars (vérifiés) : contenus/lieux-nuit.json et contenus/comptes-lieux.json.
export function comptesDesLieux() {
  const lire = (f, d) => { try { return JSON.parse(readFileSync(path.join(ROOT, 'contenus', f), 'utf8')); } catch { return d; } };
  const ok = (h) => /^[a-z0-9._]{2,30}$/.test(String(h || ''));
  return [...new Set([...(lire('lieux-nuit.json', {}).lieux || []).map((l) => l.instagram), ...Object.values(lire('comptes-lieux.json', {}))].filter(ok))];
}
// Ordre de lecture : un compte de lieu est relu après 12 h, un autre après 24 h ; le plus en retard d'abord, jamais lu en tête.
export function comptesALire({ orgas = {}, lieux = [], now = new Date(), max = 8 }) {
  const lus = orgas.lus || {}, introuvables = orgas.introuvables || {};
  const ecarte = (h) => introuvables[h] && now - Date.parse(introuvables[h]) < 30 * 864e5;
  lieux = lieux.filter((h) => !ecarte(h));
  const autres = [...new Set([...(orgas.partenaires || []), ...(orgas.comptes || []), ...(orgas.suggeres || [])])].filter((h) => !lieux.includes(h) && !ecarte(h));
  const retard = (h, heures) => (lus[h] ? (now - Date.parse(lus[h])) / (heures * 3600e3) : 1e6);
  return [...lieux.map((h, i) => ({ h, r: retard(h, 12) + (lus[h] ? 0 : 1e3), i })), ...autres.map((h, i) => ({ h, r: retard(h, 24), i: i + lieux.length }))]
    .filter((x) => x.r >= 1).sort((a, b) => b.r - a.r || a.i - b.i).slice(0, max).map((x) => x.h);
}

export async function rechercherSoirees({ config, now = new Date(), ig = null, api = {}, ia = LLM, log = console.log, force = false } = {}) {
  const R = config.recherche_web || {};
  const cache = lireCache();
  if (R.actif === false) return cache;
  if (process.env.SANS_RECHERCHE === '1') return cache; // passe « site seulement » : données déjà trouvées
  const ageJours = cache.maj ? (now - new Date(cache.maj)) / 86400e3 : Infinity;
  // Entre deux recherches complètes, chaque passage relit quelques comptes Instagram (clubs d'abord) : une soirée annoncée
  // par un club apparaît dans l'heure, sans attendre la recherche du lendemain (20/11/2026, la soirée du High manquait).
  // Recherche web complète en échec (IA ou moteur indisponibles) : la date de la dernière recherche réussie n'avance pas
  // (avant : « maj » était mise à jour même avec 0 recherche aboutie, et le cache passait pour frais pendant des jours) ;
  // nouvel essai 6 h après l'échec, pour ne pas épuiser le quota gratuit du moteur à chaque passage.
  const reessaiTropTot = cache.echec_web && now - Date.parse(cache.echec_web) < 6 * 3600e3;
  const instagramSeul = !force && (ageJours < (R.rafraichir_jours ?? 3) || reessaiTropTot);
  if (instagramSeul && !(ig && api.businessDiscovery)) return cache;
  if (ia === LLM && !LLM.fournisseurs(config).length) { log('Aucune IA configurée (secret gratuit GEMINI_API_KEY) : pas de recherche web.'); return cache; }
  const jour = now.toISOString().slice(0, 10);
  const fin = new Date(now.getTime() + (R.horizon_jours ?? 45) * 86400e3).toISOString().slice(0, 10);

  // 1. Recherche sur le web : plusieurs passes ciblées (une seule recherche ne remonte qu'une vingtaine de soirées).
  log(`Recherche web des soirées du ${jour} au ${fin}…`);
  const PASSES = R.passes || [
    'la billetterie shotgun.live (pages des soirées à Nice, Cannes, Antibes, Monaco, Menton, Cagnes, Saint-Laurent-du-Var, Fréjus, Saint-Raphaël)',
    'la billetterie dice.fm (événements Nice, Côte d\'Azur, Monaco)',
    'Resident Advisor ra.co (événements Nice, Monaco, Cannes, Antibes)',
    // 22/11/2026 : Eventbrite et Shotgun bloquent désormais la lecture directe de leurs pages par nos robots (HTTP 405 / 429) ;
    // leurs soirées passent par le moteur de recherche, ville par ville (c'étaient nos plus grosses sources).
    'la billetterie eventbrite.fr : soirées, clubs et DJ à Nice et Saint-Laurent-du-Var',
    'la billetterie eventbrite.fr : soirées, clubs et concerts à Cannes, Antibes, Juan-les-Pins et Monaco',
    'la billetterie eventbrite.fr : soirées, clubs et concerts à Toulon, Hyères, Fréjus, Saint-Raphaël et Saint-Tropez',
    'la billetterie shotgun.live : soirées à Nice (Frigo 16, L\'Antre, High Club, Mama Shelter, Ghost)',
    'la billetterie ticketmaster.fr (concerts, soirées et festivals dans les Alpes-Maritimes, à Monaco et dans le Var : Nikaïa, Palais des Festivals, Zénith Toulon…)',
    'la billetterie bizouk.com (soirées afro, shatta, dancehall, kompa, zouk, bouyon et caribéennes sur la Côte d\'Azur et dans le Var)',
    'l\'agenda officiel provence-alpes-cotedazur.com rubrique « que faire / sortir / toutes les sorties » (soirées, concerts, festivals des Alpes-Maritimes et du Var)',
    'les billetteries See Tickets (seetickets.com), HelloAsso, Billetweb, Weezevent, Fever, Xceed, Festik et Yurplan pour la Côte d\'Azur et le Var',
    'les clubs et discothèques de Nice (High Club, Le Glam, Frigo 16 / Le 109, Le Ghost, Down Town, La Suite, Le Seven, L\'Antre…) et leurs pages événements',
    'les clubs et beach clubs de Cannes, Antibes, Juan-les-Pins et Monaco (Bâoli, Gotha, La Suite, Twiga, Jimmy\'z, Sea Club, Le Sporting, Medusa, Le Village, Palais Nikaïa pour les concerts)',
    'les agendas officiels et offices de tourisme (nice.fr, cannes.com, visitmonaco.com, antibesjuanlespins.com, cotedazurfrance.fr, menton-riviera-merveilles) rubrique soirées, concerts, DJ, festivals',
    'les soirées étudiantes, afterworks, day parties, rooftops et open airs de Nice, Cannes, Antibes et Monaco',
    'les festivals, concerts rap, électro et techno et les grosses dates de la Côte d\'Azur et du Var (Fréjus, Saint-Raphaël, Saint-Tropez)',
    'la presse et les médias locaux (Nice-Matin, Monaco-Matin, Nice Premium, Côte d\'Azur Dream, sortir à Nice) : agenda des soirées et nouveautés',
    'les soirées, clubs, bars et concerts du Var ouest : Toulon, La Seyne-sur-Mer, Hyères, Six-Fours, Sanary, Bandol, La Ciotat (clubs, bars de nuit, soirées étudiantes, Var Matin, billetteries)',
    'les soirées, clubs, beach clubs et festivals du Var est : Fréjus, Saint-Raphaël, Sainte-Maxime, Saint-Tropez, Ramatuelle, Draguignan, Puget et Roquebrune-sur-Argens',
    // Sources ajoutées le 10/11 : agendas ouverts, concerts, Monaco, billetteries secondaires, organisateurs.
    'OpenAgenda (openagenda.com) et les agendas municipaux qui l\'utilisent (Nice, Antibes, Cannes, Fréjus, Toulon, Hyères) : soirées, concerts, DJ sets, fêtes',
    'les agendas de concerts et de DJ : Allevents (allevents.in), Songkick, Bandsintown et Infoconcert, pour Nice, Cannes, Monaco, Antibes, Fréjus et Toulon',
    'Monaco : Monte-Carlo Société des Bains de Mer (montecarlosbm.com : Jimmy\'z, Sporting, Twiga, Buddha-Bar, Moods), Grimaldi Forum, Monaco Live Productions, Chapiteau de Fontvieille et visitmonaco.com',
    'les billetteries Billetréduc, Digitick, Fnac Spectacles, Tickeasy, TicketSwap (soirées en revente) et les liens de billetterie (Linktree, sites) des organisateurs de la Côte d\'Azur et du Var',
    'les collectifs, associations et organisateurs de soirées électro, techno, house, afro, latino et rap de la Côte d\'Azur et du Var, leurs pages événements et leurs billetteries',
  ];
  const textes = [];
  // Recherche par Tavily (offre gratuite limitée) : 6 cibles par jour, à tour de rôle, au lieu des 21.
  const parJour = ia === LLM && LLM.avecTavily(config) ? (R.passes_tavily ?? 6) : PASSES.length;
  const tour = Math.floor(now / 864e5) * parJour;
  const cibles = parJour >= PASSES.length ? PASSES : Array.from({ length: parJour }, (_, k) => PASSES[(tour + k) % PASSES.length]);
  for (const [i, cible] of (instagramSeul ? [] : cibles).entries()) {
    const t = await ia.rechercher({
      config,
      system: `Tu recenses TOUTES les soirées de la Côte d'Azur pour le média Teufy. Tu ne rapportes que des soirées réelles, trouvées sur une page web, jamais inventées.\n${CIBLE}`,
      prompt: `Cherche sur ${cible} toutes les soirées entre le ${jour} et le ${fin}. Vérifie chaque soirée sur sa page officielle ou sa billetterie (date, heure, lieu) : une info non confirmée doit être signalée comme telle. Pour chaque soirée : nom exact, ce que la page dit du concept, du line-up (et de qui sont les artistes), de l'ambiance et des infos pratiques, date et heure, lieu, ville, prix minimum, styles musicaux, URL de l'affiche si tu la vois, URL de la page de la soirée, site source, ce qui peut faire le buzz (tête d'affiche, lieu réputé, festival, ouverture/closing, sold out) et les comptes Instagram de l'organisateur et du lieu. Sois exhaustif : liste-les toutes, une par ligne.`,
    }).catch((err) => { log(`  passe ${i + 1} impossible : ${err.message}`); return ''; });
    if (t) textes.push(`### Source : ${cible}\n${t}`);
  }
  const web = textes.join('\n\n');
  if (!instagramSeul) log(`  ${textes.length}/${cibles.length} recherche(s) web abouties.`);
  if (!web && !instagramSeul) log('Pas de recherche web possible (GEMINI_API_KEY absent ou quota atteint) : seulement Instagram et les billetteries.');

  // 2. Posts Instagram des clubs, bars et organisateurs : les lieux d'abord, puis les comptes lus le moins récemment
  // (avant le 20/11/2026 : toujours les 20 mêmes comptes, surtout des DJ ; les clubs comme le High n'étaient jamais lus).
  const orgas = existsSync(ORGAS) ? JSON.parse(readFileSync(ORGAS, 'utf8')) : { comptes: [], suggeres: [] };
  let posts = [];
  if (ig && api.businessDiscovery) {
    const comptes = comptesALire({ orgas, lieux: comptesDesLieux(), now, max: instagramSeul ? (R.comptes_par_passage ?? 8) : (R.max_comptes ?? 100) });
    const r = await postsOrganisateurs({ ig, api, comptes, now, log });
    orgas.lus ||= {}; orgas.introuvables ||= {};
    for (const h of r.valides) { orgas.lus[h] = now.toISOString(); delete orgas.introuvables[h]; }
    for (const h of r.introuvables || []) orgas.introuvables[h] = now.toISOString();
    orgas.valides = [...new Set([...(orgas.valides || []), ...r.valides])];
    // Seuls les posts jamais lus partent à l'IA (moins d'appels, rien de lu deux fois).
    orgas.posts_vus ||= {};
    for (const [k, le] of Object.entries(orgas.posts_vus)) if (now - Date.parse(le) > 30 * 864e5) delete orgas.posts_vus[k];
    posts = r.posts.filter((p) => !p.lien || !orgas.posts_vus[p.lien]);
    log(`Instagram : ${comptes.length} compte(s) relu(s) (${comptes.slice(0, 12).map((h) => '@' + h).join(' ')}${comptes.length > 12 ? '…' : ''}), ${posts.length} nouveau(x) post(s).`);
  }

  // 3. Mise en forme structurée, par lots (une seule réponse JSON tronquerait la liste), puis fusion des doublons.
  if (!web && !posts.length) {
    await writeFile(ORGAS, JSON.stringify(orgas, null, 2) + '\n');
    if (!instagramSeul) { const c = { ...cache, echec_web: now.toISOString() }; await writeFile(CACHE, JSON.stringify(c, null, 2)); return c; }
    return cache;
  }
  const lots = [...textes.map((t) => ({ web: t, posts: [] }))];
  // Groq gratuit (20/11/2026) : limite de jetons par minute plus basse que Gemini, donc des lots plus petits.
  const parLot = ia === LLM && LLM.fournisseurs(config, { gratuit: true })[0] === 'groq' ? 6 : 30;
  for (let i = 0; i < posts.length; i += parLot) lots.push({ web: '', posts: posts.slice(i, i + parLot) });
  const d = { evenements: [], comptes_instagram: [] };
  let ok = 0, okWeb = 0;
  for (const lot of lots) {
    try {
      const r = await ia.json({
        config, nom: 'soirees', schema: SCHEMA, gratuit: true,
        system: `Tu transformes des informations de soirées en données propres. N'invente rien : une soirée sans date ou sans lieu certain est écartée ou reçoit une confiance basse. Dates au fuseau Europe/Paris.\n${CIBLE}`,
        prompt: `Aujourd'hui : ${jour}. Garde les soirées entre ${jour} et ${fin}, fusionne les doublons (même soirée trouvée sur plusieurs sites). Liste-les TOUTES.\n\nRésultats de la recherche web :\n${lot.web || '(aucun)'}\n\nPosts Instagram récents d'organisateurs (l'URL "affiche" est l'image du post, à reprendre comme image de la soirée annoncée) :\n${JSON.stringify(lot.posts)}`,
      });
      d.evenements.push(...(r.evenements || [])); d.comptes_instagram.push(...(r.comptes_instagram || [])); ok++; if (lot.web) okWeb++;
    } catch (err) { log(`  mise en forme d'un lot impossible (${err.message})`); }
  }
  if (!ok) { log('Mise en forme impossible : on garde le cache.'); await writeFile(ORGAS, JSON.stringify(orgas, null, 2) + '\n'); return cache; }
  for (const p of posts) if (p.lien) orgas.posts_vus[p.lien] = now.toISOString();

  const min = R.pertinence_min_site ?? 0.35; // le site recense tout ; les posts gardent leur propre seuil
  const evenements = (d.evenements || [])
    .filter((e) => e.name && !isNaN(dateParis(e.start, { dateSeule: 'minuit' })) && e.venue && e.confiance >= 0.6 && e.public_17_30 >= min)
    .map((e) => ({
      source: 'web', source_site: e.source_site, name: e.name.trim(), start: dateParis(e.start, { dateSeule: 'minuit' }).toISOString(), ...(heureAbsente(e.start) ? { heure_inconnue: true } : {}), venue: e.venue, city: e.city,
      address: '', url: /^https?:\/\//.test(e.url) ? e.url : '', image: /^https?:\/\//.test(e.image) ? e.image : '',
      price: typeof e.price === 'number' ? e.price : null, tags: e.styles || [], description: typeof e.description === 'string' && e.description.length <= 900 ? e.description.replace(/\s*—\s*/g, ', ').trim() : '', public_cible: e.public_17_30, confiance: e.confiance,
      buzz: typeof e.buzz === 'number' ? Math.max(0, Math.min(1, e.buzz)) : undefined, buzz_raison: e.buzz_raison || undefined,
      accroche: typeof e.accroche === 'string' && e.accroche.length <= 120 && !/—/.test(e.accroche) ? e.accroche.trim() : '',
      instagram: [...new Set((e.instagram || []).map((h) => String(h).replace(/^@/, '').trim().toLowerCase()).filter((h) => /^[a-z0-9._]{2,30}$/.test(h)))].slice(0, 3),
    }));
  // 31/12/2026 (« Bringue Techno Night » mise à Paris puis à Nice, « Shatta Night – Girls Only » : posts de @bringue_party pour
  // Strasbourg et Paris) : chaque soirée tirée d'un post est relue, sans IA, contre la légende de ce post (src/zone-source.mjs) :
  // ville ou lieu hors zone, ou rien qui atteste la zone, elle n'entre pas ; tournée (zone et ailleurs), jamais « vérifiée » ;
  // jour de la semaine contredit, date de la source reprise. La légende est gardée (texte_source) pour les contrôles suivants.
  { const { controlerFicheReseau } = await import('./zone-source.mjs');
    const codeP = (u) => String(u || '').match(/instagram\.com\/(?:[a-z0-9._]+\/)?(?:p|reel)\/([A-Za-z0-9_-]+)/i)?.[1] || '';
    const parCode = new Map(posts.filter((p) => codeP(p.lien)).map((p) => [codeP(p.lien), p]));
    for (let i = evenements.length - 1; i >= 0; i--) {
      const p = parCode.get(codeP(evenements[i].url)); if (!p) continue;
      const r = controlerFicheReseau(evenements[i], p.legende, { comptes: [p.compte] });
      if (!r.fiche) { log(`  Instagram : « ${evenements[i].name} » écartée (${r.raison}).`); evenements.splice(i, 1); } else evenements[i] = r.fiche;
    } }
  // On cumule avec les soirées encore à venir des recherches précédentes : la liste s'enrichit au fil des jours.
  { const L = new Set(comptesDesLieux()); for (const e of evenements) { const h = String(e.source_site || '').match(/instagram\W+@?([a-z0-9._]{2,30})/i)?.[1]?.toLowerCase(); if (h && L.has(h) && e.instagram.includes(h)) e.par_le_lieu = true; } }
  const anciennes = (cache.evenements || []).filter((e) => Date.parse(e.start) > now.getTime() - 6 * 3600e3);
  const uniques = fusionner([...evenements, ...anciennes]);
  if (!instagramSeul) await completerBilletterie({ liste: uniques, ia, config, log });
  if (!instagramSeul) await retirerLiensMorts(uniques, { log });
  const nouveaux = (d.comptes_instagram || []).map((h) => String(h).replace(/^@/, '').trim().toLowerCase()).filter((h) => /^[a-z0-9._]{2,30}$/.test(h));
  orgas.suggeres = [...new Set([...(orgas.suggeres || []), ...nouveaux])].filter((h) => !(orgas.comptes || []).includes(h)).slice(0, 80);
  const webRate = !instagramSeul && !okWeb;
  if (webRate) log(`::warning::Recherche web des soirées : aucune recherche aboutie (${textes.length}/${cibles.length} réponses, 0 mise en forme) : le cache n'est pas noté à jour, nouvel essai dans 6 h.`);
  const out = instagramSeul || webRate ? { ...cache, maj_instagram: now.toISOString(), ...(webRate ? { echec_web: now.toISOString() } : {}), evenements: uniques } : { maj: now.toISOString(), du: jour, au: fin, nb_bruts: (d.evenements || []).length, recherches_abouties: `${okWeb}/${cibles.length}`, evenements: uniques };
  await writeFile(CACHE, JSON.stringify(out, null, 2));
  await writeFile(ORGAS, JSON.stringify(orgas, null, 2) + '\n');
  log(instagramSeul ? `Instagram : ${evenements.length} soirée(s) lue(s), ${uniques.length} au total.` : `Recherche web : ${uniques.length} soirée(s) uniques gardées sur ${out.nb_bruts} trouvée(s).`);
  return out;
}

// --- Doublons : la même soirée vue sur plusieurs sites ------------------------------------
// Même nuit (heure de Paris, une soirée à 1h compte pour la veille) ET (même lieu ou nom très proche) = même soirée.
const sansAccents = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const mots = (x) => new Set(sansAccents(x).replace(/\b(w|x|feat|presents?|pres|avec|invite|le|la|les|de|du|des|at|the|soiree|party|night|nice|cannes|monaco|club)\b/g, ' ').split(/[^a-z0-9]+/).filter((w) => w.length >= 3));
const jaccard = (a, b) => { const A = mots(a), B = mots(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size); };
const nuitDe = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.parse(d) - 5 * 3600e3));
const lieuCle = (x) => sansAccents(x).replace(/[^a-z0-9]+/g, ' ').replace(/\b(le|la|les|club|nice|cannes|monaco|by|beach)\b/g, ' ').trim().split(/\s+/).filter((w) => w.length >= 3).slice(0, 2).join(' ');
// Page de billetterie normalisée : même page = même soirée (« shotgun.live/fr/events/x » = « shotgun.live/events/x »).
const pageBillet = (u) => { try { const x = new URL(u); const ch = x.pathname.replace(/^\/(fr|en|es|it|de)(?=\/)/i, '').replace(/\/+$/, ''); return ch.split('/').length > 2 ? `${x.hostname.replace(/^www\./, '')}${ch}`.toLowerCase() : ''; } catch { return ''; } };
// Heure « bouche-trou » d'une source qui ne connaît que la date (00:00 ou 23:59, heure de Paris).
const heureFloue = (d) => /^(00:00|23:59)$/.test(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(new Date(d)));
const jourDe = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(d));
const GENERIQUES = /^(session|sessions|soiree|soirees|party|night|nuit|edition|release|club|live|presente|presents|opening|closing|special|guest|guests|warm|before|after|techno|house|afro|shatta|latino|rap|music|musique|festival|frigo|concert|show|tour|tournee|avec|with|nice|cannes|monaco|antibes|toulon)$/;
const distinctifs = (x) => new Set(sansAccents(x).replace(/[^a-z0-9]+/g, ' ').split(/\s+/).filter((w) => w.length >= 5 && !GENERIQUES.test(w)));
export function memeSoiree(a, b) {
  const pa = pageBillet(a.url), pb = pageBillet(b.url);
  if (pa && pa === pb && jaccard(a.name, b.name) >= 0.8 && Math.abs(Date.parse(a.start) - Date.parse(b.start)) < 36 * 3600e3) return true; // une page peut couvrir plusieurs nuits (festival) : le nom doit aussi correspondre
  if (nuitDe(a.start) !== nuitDe(b.start)) {
    // Même date, même nom, l'une des deux heures est un bouche-trou : c'est la même soirée lue par deux sources.
    return jourDe(a.start) === jourDe(b.start) && (heureFloue(a.start) || heureFloue(b.start)) && jaccard(a.name, b.name) >= 0.8 && lieuCle(a.venue) === lieuCle(b.venue);
  }
  // Même lieu, quel que soit l'ordre des mots (« Frigo 16 - Le 109 » = « Le 109 - Frigo 16 » = « Frigo 16 »).
  const mots = (x) => new Set(sansAccents(x).replace(/[^a-z0-9]+/g, ' ').replace(/\b(le|la|les|club|nice|cannes|monaco|by|beach|bar|the)\b/g, ' ').trim().split(/\s+/).filter((w) => w.length >= 2));
  const [ma, mb] = [mots(a.venue), mots(b.venue)];
  const [petit, grand] = ma.size <= mb.size ? [ma, mb] : [mb, ma];
  const compact = (x) => sansAccents(x).replace(/[^a-z0-9]+/g, ''), [ca, cb] = [compact(a.venue), compact(b.venue)]; // « Le Servan » = « Leservan »
  const lieu = (lieuCle(a.venue) && lieuCle(a.venue) === lieuCle(b.venue)) || (petit.size > 0 && [...petit].every((w) => grand.has(w))) || (ca.length >= 5 && cb.length >= 5 && (ca.startsWith(cb) || cb.startsWith(ca)));
  // Contrôle du 21/12/2026 (31/12, Casino de Beaulieu) : « New Year's Eve : Prohibition Edition @ Casino de Beaulieu » (Salon Belle
  // Époque, 20 h) et « 31 · The Other Side · New Year's Eve · Sky Club » (« Sky Club – Casino de Beaulieu », 23 h) étaient fusionnées :
  // le lieu de l'une est contenu dans celui de l'autre (le Sky Club est une salle du casino) et les titres ne partageaient que
  // « new year eve ». Quand les lieux ne se rejoignent que par inclusion (une salle d'un lieu d'un côté, le lieu entier de l'autre),
  // les mots de fête (Nouvel An, New Year's Eve, réveillon…) et les mots des lieux ne comptent plus dans la ressemblance des titres :
  // il faut un mot propre à la soirée en commun. Les autres preuves (même billetterie, même post, débuts à moins d'une heure) restent.
  const memeLieuExact = (lieuCle(a.venue) && lieuCle(a.venue) === lieuCle(b.venue)) || (ma.size === mb.size && [...ma].every((w) => mb.has(w))) || (ca.length >= 5 && cb.length >= 5 && (ca.startsWith(cb) || cb.startsWith(ca)));
  const salleDuLieu = lieu && !memeLieuExact;
  const motsLieux = new Set([...ma, ...mb, ...mots(`${a.city || ''} ${b.city || ''}`)]);
  const motsPropres = (x) => [...mots(x)].filter((w) => !MOTS_GENERIQUES.has(w) && !motsLieux.has(w) && !/^\d+$/.test(w));
  const nomPropre = (() => { const A = motsPropres(a.name), B = new Set(motsPropres(b.name)); if (!A.length || !B.size) return 0; return A.filter((w) => B.has(w)).length / Math.min(A.length, B.size); })();
  const nom = salleDuLieu ? Math.min(jaccard(a.name, b.name), nomPropre) : jaccard(a.name, b.name);
  // Même lieu, même nuit et un mot distinctif commun (nom d'artiste, de concept) : la même soirée annoncée sous deux
  // noms par deux sources (« Caravel (+ No2theG, May-Li) » = « LQB Session #7 : Caravel », 12/11/2026).
  const da = distinctifs(a.name), db = distinctifs(b.name);
  const motCommun = [...da].some((w) => db.has(w));
  // Panel du 08/12/2026 (tour 2) : « Nouvel An 2027 » (High Club), « Nouvel An 2027 – Le Mas d'Hiver » (Puget-sur-Argens) et
  // « Grande soirée du Nouvel An 2027 » (The Place) étaient fusionnées sur le seul titre : heure, prix, comparateur et texte
  // d'autres soirées sur la fiche du High Club. Un titre proche ne suffit plus : il faut le même lieu (ou un lieu inconnu
  // d'un côté, dans la même ville, avec un mot propre à la soirée en commun). Un titre générique (Nouvel An, Réveillon,
  // Soirée…) n'est jamais rapproché d'un autre lieu.
  const generique = titreGenerique(a.name, a.venue) || titreGenerique(b.name, b.venue);
  const memeVille = sansAccents(a.city).trim() === sansAccents(b.city).trim();
  // Lieu inconnu ou écrit comme une adresse (« 5 Quai des Deux Emmanuels ») d'un côté : même ville et nom proche suffisent.
  const sansNom = (v) => !String(v || '').trim() || /^\d+[\s,]|^(?:rue|avenue|av\.|boulevard|bd|quai|place|chemin|route)\b/i.test(String(v).trim());
  const lieuInconnu = sansNom(a.venue) || sansNom(b.venue);
  const nomSeul = nom >= 0.8 && !generique && (lieu || (lieuInconnu && memeVille));
  // Panel tour 3 (08/12/2026) : « Réveillon du Nouvel An » (Magnolia Café) et « Nouvel An au Magnolia Café » (« 7 rue Bonaparte »)
  // venaient du même post Instagram, la même nuit : deux cartes. Même post + même nuit + même lieu (ou lieu écrit comme une
  // adresse d'un côté) = la même soirée. Un post qui annonce le programme de la semaine couvre plusieurs nuits : jamais fusionnées.
  const post = (u) => String(u || '').match(/instagram\.com\/(?:p|reel)\/([A-Za-z0-9_-]+)/)?.[1] || '';
  const memePost = post(a.url) && post(a.url) === post(b.url) && (lieu || (lieuInconnu && memeVille));
  // Panel tour 25 (lot données, Jimmy'z) : même lieu, même nuit, et l'un des titres n'a rien de propre à la soirée (« L'année 2027
  // s'annonce festive au Jimmy'z Monte-Carlo ! ») : la même soirée annoncée deux fois.
  const vague = (x) => titreGenerique(String(x.name || '').replace(/\b(?:annee|année|annonce|s'annonce|festive?s?|20\d\d|year|new|eve|nouvel|an|reveillon|réveillon|bonne|happy)\b/gi, ' '), `${x.venue || ''} ${x.city || ''}`);
  // 20/12/2026 (collecte du jour, L'Antre le 31/12) : « Nouvel An ininterrompu » (site du lieu, 18 h) a pour texte « SKENO … et
  // K-NET … de 21 h jusqu'au lever du jour », la soirée « NEW YEAR'S EVE: SKENO / K-NET (TRAKKASS) » (Resident Advisor, 21 h) : deux
  // cartes. Même lieu, débuts à 4 h au plus d'écart, et le texte de l'une nomme l'autre (un mot propre à son titre) sans se nommer
  // elle-même = la même soirée. Un before et l'after du lendemain matin (Révoltek, OKILEBO : 16 h d'écart) restent deux soirées.
  const texteDe = (x) => ` ${sansAccents(`${x.description || ''} ${x.accroche || ''}`).replace(/[^a-z0-9]+/g, ' ')} `;
  const nommeAutre = (x, dx, dy) => { const t = texteDe(x); return dy.size > 0 && [...dy].some((w) => t.includes(` ${w} `)) && ![...dx].some((w) => t.includes(` ${w} `)); };
  // Contrôle du 22/12/2026 : « The Other Side » (Sky Club) a reçu le texte « Direction le Sky Club au casino de Beaulieu-sur-Mer… » et
  // « New Year's Eve : Prohibition Edition @ Casino de Beaulieu » a disparu, fusionnée : « casino » et « beaulieu » venaient du nom
  // du lieu dans le titre de l'autre. Les mots du lieu et de la ville ne comptent pas comme mots propres à la soirée.
  const [pa_, pb_] = [new Set([...da].filter((w) => !motsLieux.has(w))), new Set([...db].filter((w) => !motsLieux.has(w)))];
  const parLeTexte = lieu && Math.abs(Date.parse(a.start) - Date.parse(b.start)) <= 4 * 3600e3 && (nommeAutre(a, pa_, pb_) || nommeAutre(b, pb_, pa_));
  // Contrôle du 21/12/2026 (« Arrava Winter Opening » deux fois, « Station d'Auron » et « Front de neige / domaine de Saint-Étienne-de-Tinée ») :
  // même titre propre (écrit pareil), même commune et même heure de début = la même soirée, quelle que soit l'écriture du lieu.
  const titreNet = (x) => sansAccents(x).replace(/[^a-z0-9]+/g, ' ').trim();
  const memeTitreMemeHeure = !generique && titreNet(a.name).length >= 6 && titreNet(a.name) === titreNet(b.name) && memeVille && !!sansAccents(a.city).trim() && Date.parse(a.start) === Date.parse(b.start);
  // Veille du 22/12/2026 (26/12, L'Antre à Nice) : « X-Mas Party By Nightcore » (Shotgun, « L'Antre Bar Électro Bar à Cocktails »,
  // 21 h) et « XMAS PARTY BY NIGHTCORE » (Instagram, « L'Antre Techno », 22 h) : deux cartes, les deux écritures du lieu ne se
  // rejoignaient pas. Même ville, même premier mot du nom du lieu (l'enseigne), débuts à 2 h au plus d'écart et un mot propre à la
  // soirée en commun (hors mots des lieux et de la ville) = la même soirée.
  const enseigne = (m) => [...m][0] || '';
  const propreCommun = [...da].some((w) => db.has(w) && !motsLieux.has(w));
  const memeEnseigne = memeVille && enseigne(ma).length >= 4 && enseigne(ma) === enseigne(mb) && Math.abs(Date.parse(a.start) - Date.parse(b.start)) <= 2 * 3600e3 && propreCommun;
  return nomSeul || memePost || parLeTexte || memeTitreMemeHeure || memeEnseigne || (lieu && (vague(a) || vague(b))) || (lieu && nom >= 0.8) || (lieu && nom >= 0.34) || (lieu && Math.abs(Date.parse(a.start) - Date.parse(b.start)) < 3600e3) || (lieu && motCommun)
    || !!billetterieDuClub(a, b, { memeNuit: true });
}
// Panel tour 3 (08/12/2026) : Cerrone deux fois le 31/12 à Monaco. Le compte du Jimmy'z (jimmyzmc) avait annoncé la soirée
// sur Instagram, et l'IA avait deviné le lieu « Monte Carlo Bay Resort & Hotel » ; la même soirée était sur Shotgun au
// « Jimmy'z Monte-Carlo ». Un post Instagram d'un club et la soirée de billetterie de CE club (le lieu de la billetterie est
// celui du compte, d'après contenus/comptes-lieux.json ou lieux-nuit.json), même nuit, même ville, avec un artiste ou un mot
// propre à la soirée en commun = la même soirée ; on garde le lieu de la billetterie (celui du compte). Rend la soirée de
// billetterie, sinon null. Un lieu de billetterie qui n'est pas celui du compte : jamais fusionné.
let clubsLus = null;
function compteDuLieuClub(venue) {
  if (!clubsLus) {
    const lire = (f, d) => { try { return JSON.parse(readFileSync(path.join(ROOT, 'contenus', f), 'utf8')); } catch { return d; } };
    clubsLus = new Map(Object.entries(lire('comptes-lieux.json', {})));
    for (const l of lire('lieux-nuit.json', {}).lieux || []) { const k = cleLieu(l.nom); if (k && l.instagram && !clubsLus.has(k)) clubsLus.set(k, String(l.instagram).toLowerCase()); }
  }
  return clubsLus.get(cleLieu(venue)) || '';
}
// Contact officiel du lieu (09/12/2026, panel tour 10 : 42 fiches sans aucun moyen de demander l'accès fauteuil) : compte
// Instagram vérifié du lieu (comptes-lieux.json, lieux-nuit.json), sinon son site https (lieux-nuit.json, lieux-osm.json, même
// ville). Seulement un contact déjà relevé pour ce lieu : aucune information d'accès n'est déduite ni inventée.
let sitesLus = null;
export function contactDuLieu(e) {
  const k = cleLieu(e?.venue || '');
  if (!k || k.length < 3 || /^\d/.test(String(e?.venue || '').trim())) return null;
  const insta = compteDuLieuClub(e.venue);
  if (/^[a-z0-9._]{2,30}$/.test(insta)) return { instagram: insta };
  if (!sitesLus) {
    const lire = (f, d) => { try { return JSON.parse(readFileSync(path.join(ROOT, 'contenus', f), 'utf8')); } catch { return d; } };
    sitesLus = new Map();
    for (const l of [...(lire('lieux-nuit.json', {}).lieux || []), ...(lire('lieux-osm.json', {}).lieux || [])]) {
      const c = cleLieu(l.nom || ''), v = sansAccents(l.ville || '').trim();
      if (c && c.length >= 3 && /^https:\/\/[^\s"<>]+$/.test(l.site || '') && !sitesLus.has(`${v}|${c}`)) sitesLus.set(`${v}|${c}`, l.site);
    }
  }
  const site = sitesLus.get(`${sansAccents(e.city || '').trim()}|${k}`);
  return site ? { site } : null;
}
const estPostInsta = (e) => /instagram\.com\/(?:p|reel)\//i.test(String(e?.url || ''));
export function billetterieDuClub(a, b, { memeNuit = nuitDe(a.start) === nuitDe(b.start) } = {}) {
  if (!memeNuit) return null;
  const [p, t] = estPostInsta(a) && !estPostInsta(b) ? [a, b] : estPostInsta(b) && !estPostInsta(a) ? [b, a] : [null, null];
  if (!p || !t.url || PAS_BILLETTERIE.test(plateforme(t.url))) return null;
  if (sansAccents(p.city).trim() !== sansAccents(t.city).trim()) return null;
  const h = compteDuLieuClub(t.venue);
  if (!h || !(p.instagram || []).map((x) => String(x).toLowerCase()).includes(h)) return null;
  const artistes = (e) => new Set((e.artistes || []).map((x) => sansAccents(typeof x === 'string' ? x : x?.nom).trim()).filter(Boolean));
  const [ap, at] = [artistes(p), artistes(t)];
  const artisteCommun = [...ap].some((x) => at.has(x));
  // Mot propre à la soirée (artiste, concept) : jamais le nom du lieu ou du compte (« Jimmy » dans « Friday Night au Jimmy'z »).
  const duLieu = new Set([...distinctifs(t.venue), ...distinctifs(p.venue), ...distinctifs(h.replace(/[._]/g, ' '))]);
  const dt = distinctifs(t.name), motCommun = [...distinctifs(p.name)].some((w) => dt.has(w) && !duLieu.has(w));
  return artisteCommun || motCommun ? t : null;
}
// Offres de billetterie (une par plateforme, prix le plus bas) : sert à comparer les prix sur le site.
const plateforme = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
// Réseaux sociaux et agrégateurs de liens : pas des billetteries (on n'y achète pas de place, un prix lu dans un post
// n'est pas un prix de billet). Exclus du comparateur. 09/12/2026 (panel tour 10) : ni notre propre site (teufyparty.com, repris
// par la recherche web), ni l'agrégateur allevents.in (on n'y achète pas de place).
export const PAS_BILLETTERIE = /(^|\.)(vertexaisearch\.cloud\.google|teufyparty|google|googleusercontent|instagram|facebook|fb|tiktok|x|twitter|threads|youtube|linktr|linktree|beacons|lnk|snapchat|whatsapp|t)\.(com|me|ee|bio|net|co|ai|to)$|(^|\.)allevents\.in$/i;
export function offresDe(l) {
  const m = new Map();
  for (const o of l) {
    const url = o.url || '', p = plateforme(url);
    // Songkick, identifiant fabriqué (« 32456789 »), agrégateur étranger qui ne nomme pas la soirée : jamais une offre (08/12/2026).
    if (!lienPrecis(url) || !p || PAS_BILLETTERIE.test(p) || lienInvente(url, { name: o.nom || '' })) continue;
    const prix = typeof (o.prix ?? o.price) === 'number' ? (o.prix ?? o.price) : null;
    const prev = m.get(p);
    // Disponibilité seulement quand la billetterie l'a donnée (champ `disponibilite` de l'offre ou de la soirée lue).
    const disponibilite = ['en_vente', 'complet', 'bientot'].includes(o.disponibilite) ? o.disponibilite : '';
    if (!prev || (prix != null && (prev.prix == null || prix < prev.prix))) m.set(p, { plateforme: p, url, prix, ...(disponibilite ? { disponibilite } : {}), ...(o.officielle === true || prev?.officielle ? { officielle: true } : {}) });
  }
  return [...m.values()];
}
// Données venues de l'extérieur (billetteries, web, Instagram) : jamais de balise HTML ni de prix aberrant, quel que soit
// l'endroit où elles finissent (site, légendes Instagram, e-mails). Défense en profondeur : le site échappe déjà tout.
const sansBalises = (x) => (typeof x === 'string' ? x.replace(/<[^>]*>?/g, ' ').replace(/javascript:/gi, '').replace(/\s{2,}/g, ' ').trim() : x);
/** Nom de lieu écrit en tête de l'adresse (avant le code postal ou la virgule, pas une rue) et cité dans le titre, quand le lieu
 * donné n'est pas cité dans le titre : c'est le vrai lieu (sinon ''). */
export function lieuNommeDansLeTexte(o = {}) {
  const tete = String(o.address || '').split(/,|\s\d{4,5}\b/)[0].trim();
  if (tete.length < 4 || /^\d|^(?:rue|avenue|av\.|boulevard|bd|quai|place|chemin|route|allee|allée|impasse|promenade|port)\b/i.test(tete)) return '';
  const c = (x) => sansAccents(x).replace(/[^a-z0-9]+/g, '');
  const nom = c(o.name), t = c(tete), v = c(o.venue);
  if (t.length < 4 || !nom.includes(t) || !v || v === t || nom.includes(v) || t.includes(v)) return '';
  return tete;
}
export function assainir(e) {
  const o = { ...e };
  for (const k of ['name', 'venue', 'city', 'address', 'accroche', 'description', 'organisateur']) if (typeof o[k] === 'string') o[k] = sansBalises(o[k]);
  if (Array.isArray(o.tags)) o.tags = o.tags.map(sansBalises).filter(Boolean);
  if (Array.isArray(o.artistes)) o.artistes = o.artistes.map((a) => (typeof a === 'string' ? sansBalises(a) : a)).filter(Boolean);
  if (Array.isArray(o.instagram)) o.instagram = o.instagram.map((h) => String(h).replace(/^@/, '').toLowerCase()).filter((h) => /^[a-z0-9._]{2,30}$/.test(h) && !h.includes('..'));
  // Lieu écrit comme un pseudo Instagram (20/11/2026 : « leservan_valbonne ») : le pseudo rejoint les comptes, le lieu
  // et le nom de la soirée reçoivent un nom lisible (sans la ville répétée), pour l'affichage et la fusion des doublons.
  const pseudo = String(o.venue || '').trim().match(/^@?([a-z0-9]+(?:[._][a-z0-9]+)+|@[a-z0-9._]{2,30})$/)?.[0];
  if (pseudo) {
    const h = pseudo.replace(/^@/, '').toLowerCase();
    o.instagram = [...new Set([...(Array.isArray(o.instagram) ? o.instagram : []), h])].slice(0, 3);
    const ville = sansAccents(o.city || '').replace(/[^a-z0-9]+/g, '');
    const morceaux = h.split(/[._]+/).filter(Boolean);
    const garde = morceaux.length > 1 && ville && morceaux.at(-1) === ville ? morceaux.slice(0, -1) : morceaux;
    const joli = garde.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    o.name = String(o.name || '').split(pseudo).join(joli);
    o.venue = joli;
  }
  // Pseudos Instagram restés dans le nom de la soirée (« Naya Cannes - rudboy_music x djaymoune ») : écrits lisiblement,
  // le pseudo rejoint les comptes de la soirée.
  for (const k of ['name', 'accroche', 'description']) if (typeof o[k] === 'string') o[k] = o[k].replace(/(^|[\s(@,/+&-])@?([a-z0-9]+(?:_[a-z0-9]+)+|[a-z]{3,}(?:\.[a-z]{3,})+)(?=$|[\s),/+&.:;!?-])/g, (m, avant, h) => {
    o.instagram = [...new Set([...(Array.isArray(o.instagram) ? o.instagram : []), h.toLowerCase()])].slice(0, 4);
    return avant.replace('@', '') + h.split(/[._]+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  });
  for (const k of ['url', 'image']) if (o[k] && !/^https?:\/\//i.test(o[k]) && !(k === 'image' && /^(site|contenus)\//.test(o[k]) && !/(^|[\\/])\.\.([\\/]|$)/.test(o[k]))) o[k] = ''; // 30/11/2026 : jamais de « .. » (sortie du dépôt)
  // Panel tour 25 (lot données, Jimmy'z) : lieu deviné « Casino de Monte-Carlo » alors que le titre et l'adresse nomment le Jimmy'z
  // Monte-Carlo (« Y aller » menait au mauvais endroit). Un lieu nommé dans le texte (en tête de l'adresse et dans le titre) prime.
  const nomTexte = lieuNommeDansLeTexte(o);
  if (nomTexte) o.venue = nomTexte;
  // Contrôle du 21/12/2026 (infos manquantes des 7 jours : « Merry Switch'mas », lien « shotgun.live/fr/events » alors que son offre est
  // la page exacte de la soirée) : un lien principal générique (page d'accueil, liste) est remplacé par la page exacte d'une offre de
  // la soirée elle-même (jamais celle d'une autre soirée). Rien n'est deviné : sans offre exacte, le lien reste tel quel.
  if (lienGenerique(o.url)) { const exacte = (o.offres || []).find((x) => /^https?:\/\//.test(x?.url || '') && !lienGenerique(x.url) && !offreAutreSoiree(x, o)); if (exacte) o.url = exacte.url; }
  if (o.price != null && (typeof o.price !== 'number' || !isFinite(o.price) || o.price < 0 || o.price > 2000)) o.price = null;
  // Panel tour 18 (Xmas Electro « vendredi 11 · 01h00 ») : une soirée de la recherche web enregistrée avec minuit UTC pile (date
  // sans heure, 1 h du matin à Paris) n'a pas d'heure dans sa source : date seule (23h59 à Paris), aucune heure affichée.
  if (o.source === 'web' && !o.manuel && o.heure_inconnue !== true && typeof o.start === 'string' && heureAbsente(o.start)) {
    const d = o.start.match(/^(\d{4})-(\d{2})-(\d{2})/);
    o.start = parisToUtc(+d[1], +d[2], +d[3], 23, 59).toISOString(); o.heure_inconnue = true;
  }
  return o;
}
// Fiabilité des styles (08/12/2026, panel tour 5 : Nightcore, « hard techno, hard groove, hard bounce » sur Shotgun et chez
// l'organisateur, affiché « techno, house, trance » par la recherche web) : saisie de l'équipe > billetterie ou organisateur >
// recherche web. À la fusion, les styles d'une source moins fiable ne s'ajoutent jamais à ceux d'une source plus fiable ; des
// styles qui ne viennent que de la recherche web sont marqués `styles_web` (moins fiables : à confirmer avant d'en faire une page de style).
// Contrôle terrain du 26/12/2026 : des étiquettes marquées `styles_web` restent de la recherche web, même reprises par une billetterie (dedupe).
export const rangStyles = (x) => (!Array.isArray(x?.tags) || !x.tags.length ? 0 : x.manuel ? 3 : x.styles_web === true ? 1 : x.source && x.source !== 'web' ? 2 : x.styles_web === false ? 2 : 1);
export function fusionner(liste) {
  const out = [];
  const marquer = (x) => { const r = x._rang_styles ?? rangStyles(x); delete x._rang_styles; if (r === 1) x.styles_web = true; else if (r === 2 && x.source === 'web' && !x.manuel) x.styles_web = false; else delete x.styles_web; return x; };
  for (const e0 of liste) {
    const e = assainir(e0);
    const prev = out.find((x) => memeSoiree(x, e));
    if (!prev) { out.push({ ...e, _rang_styles: rangStyles(e) }); continue; }
    // On garde la version la plus fiable et on complète les champs vides.
    // Une soirée saisie à la main par l'équipe (vérifiée) l'emporte toujours sur ce que la recherche web a trouvé.
    // 20/12/2026 (collecte du jour) : une fiche corrigée à la main d'après sa source officielle (`_note` ou `correction` : Bandol,
    // Frenchy, la Compil, RFM Party 80, Saint-Tropez…) était écrasée par la nouvelle annonce de la recherche web (même confiance) :
    // nom, texte et prix (« gratuit », jamais écrit sur la page de l'Office de Tourisme) revenaient. Elle l'emporte désormais
    // comme une saisie de l'équipe : l'autre annonce ne fait que compléter les champs vides, jamais le prix ni le texte.
    const fixe = (x) => !!(x.manuel || x._note || x.correction);
    const rang = (x) => (x.manuel ? 2 : fixe(x) ? 1 : 0) + (x.confiance ?? 0);
    const [garde, autre] = rang(e) > rang(prev) ? [{ ...e }, prev] : [prev, e];
    const gardeSrc = garde.manuel || !fixe(garde) ? garde : { ...garde, manuel: true }; // règles de prix de la saisie de l'équipe
    const rangDe = (x) => (x === prev ? (prev._rang_styles ?? rangStyles(prev)) : rangStyles(x)), rg = rangDe(garde), ra = rangDe(autre), tagsG = garde.tags, tagsA = autre.tags;
    // Panel tour 18 (Twiga : « dès 100 € » et « – 05h00 » sur une saisie de l'équipe sans prix ni heure) : l'heure d'une autre
    // source ne remplace une date seule que si cette source la donne vraiment (billetterie) et jamais pour une saisie de l'équipe.
    if (garde.heure_inconnue === true && !garde.manuel && autre.heure_inconnue !== true && Date.parse(autre.start) && !heureFloue(autre.start) && jourDe(autre.start) === jourDe(garde.start)) {
      garde.start = autre.start; delete garde.heure_inconnue; if (autre.end) garde.end = autre.end;
    }
    for (const k of Object.keys(autre)) if ((garde[k] == null || garde[k] === '' || (Array.isArray(garde[k]) && !garde[k].length)) && autre[k] != null && !champSansSource(k, gardeSrc, autre) && !(k === 'end' && !(Date.parse(autre.end) - Date.parse(garde.start) < 36 * 3600e3))) garde[k] = autre[k]; // panel tour 25 : jamais la fin d'une saison (31/12/2027) sur une soirée
    // 20/12/2026 (Nouvel An Je Dis Techno : @je_dis_techno_nice, confirmé, coupé par la limite de 3 au profit de comptes refusés
    // ou jamais vérifiés de la nouvelle annonce) : les comptes confirmés par l'API passent d'abord, les comptes refusés en dernier.
    { const { cache: cv } = contexteComptes(); const rangC = (h) => (cv[h]?.ok === true ? 0 : cv[h]?.ok === false ? 2 : 1);
      const tous = [...new Set([...(garde.instagram || []), ...(autre.instagram || [])])];
      const gardes = new Set(tous.map((h, i) => [h, i]).sort((a, b) => rangC(a[0]) - rangC(b[0]) || a[1] - b[1]).slice(0, 3).map(([h]) => h));
      garde.instagram = tous.filter((h) => gardes.has(h)); } // ordre d'origine gardé
    // Styles : seuls ceux de la source la plus fiable (équipe > billetterie / organisateur > recherche web), jamais mélangés.
    garde.tags = rg > ra ? tagsG : ra > rg ? [...tagsA] : [...new Set([...(tagsG || []), ...(tagsA || [])])];
    garde._rang_styles = Math.max(rg, ra);
    // 20/12/2026 (collecte du jour : Mansory Muzik « 18+ », la Compil 90s-2000s « interdite aux mineurs ») : la présentation
    // la plus longue remplaçait l'autre et l'âge minimum, écrit seulement dans le texte écarté, disparaissait de la fiche. L'âge
    // lu dans le texte de l'une des deux annonces de la même soirée est gardé en nombre (rien n'est deviné).
    if (garde.age_min == null && !garde.manuel) { const a = ageDuTexte(garde) ?? ageDuTexte(autre); if (a) garde.age_min = a; }
    if (!fixe(garde) && (autre.description || '').length > (garde.description || '').length) garde.description = autre.description; // la présentation la plus complète
    garde.buzz = Math.max(garde.buzz ?? 0, autre.buzz ?? 0) || garde.buzz;
    // Prix laissé vide par l'équipe : les billetteries de l'autre source restent en lien, sans leur prix (jamais « dès X € »).
    const offresAutre = [...(autre.offres || []), ...offresDe([autre])].map((o) => (champSansSource('price', gardeSrc, autre) ? { ...o, prix: null, price: null } : o));
    garde.offres = offresDe([...(garde.offres || []), ...offresDe([garde]), ...offresAutre]);
    // 24/12/2026 (organisateur de Celeste : « le bouton de billetterie renvoyait vers un autre événement ») : un lien écarté par l'équipe
    // sur une fiche saisie (liens_ecartes, evenements-manuels.json) ne revient jamais par une autre annonce de la même soirée.
    if (garde.manuel && garde.liens_ecartes?.length) garde.offres = garde.offres.filter((o) => !garde.liens_ecartes.includes(o.url));
    if (!fixe(garde)) prixBilletterieDabord(garde, autre); // comité, 19/12/2026 : le prix de la billetterie (frais compris) l'emporte
    if (garde.source_site !== autre.source_site) garde.sources_sites = [...new Set([...(garde.sources_sites || [garde.source_site]), autre.source_site])];
    // Annonce faite par le club lui-même sur son Instagram (20/11/2026 : « GTA 6 au High » s'appelait « Good Times » sur le
    // site) : son nom et son affiche l'emportent, le reste (heure, prix, billetterie) est complété par l'autre source.
    if (autre.par_le_lieu && !garde.manuel) { garde.name = autre.name; if (autre.image) garde.image = autre.image; garde.par_le_lieu = true; }
    // Affiche en grand de la page officielle du lieu (Le 109, panel tour 9) : elle remplace l'image d'une billetterie ou de la
    // recherche (vignette 150 px d'une autre soirée pour Brodinski) ; le nom, l'heure et la billetterie restent ceux de la fiche.
    if (autre.affiche_du_lieu && autre.image && !garde.manuel) { garde.image = autre.image; garde.affiche_du_lieu = true; }
    // Post Instagram d'un club fusionné avec la billetterie de ce club : le lieu (et son adresse) est celui de la billetterie,
    // jamais le lieu deviné à partir du post (panel tour 3, Cerrone au « Monte Carlo Bay » au lieu du Jimmy'z).
    const t = garde.manuel ? null : billetterieDuClub(garde, autre);
    if (t) { garde.venue = t.venue; if (t.address) garde.address = t.address; if (/instagram\.com\//i.test(garde.url || '')) garde.url = t.url; }
    // Panel tour 28 : l'image de l'autre annonce reste en secours (essayée par le site si l'image gardée est refusée).
    for (const im of [autre.image, ...(autre.images_autres || [])]) if (/^https?:\/\//.test(im || '') && im !== garde.image && !(garde.images_autres || []).includes(im)) (garde.images_autres ||= []).push(im);
    out[out.indexOf(prev)] = garde;
  }
  return out.map(marquer);
}

// --- Liens morts (02/12/2026, contrôle terrain) ------------------------------------------------------------
// Des liens « Billets » et « Infos vérifiées sur » trouvés par la recherche web menaient à des pages inexistantes (404 :
// adresses devinées sur provence-alpes-cotedazur.com, saint-raphael.com, cannes.com…). Chaque lien est ouvert une fois :
// 404 ou 410 = retiré (avec ses offres) ; un refus anti-robot (401, 403, 405, 429) ou une panne laisse le lien (pas une preuve).
export async function lienMort(url, { fetchFn = fetch } = {}) {
  try {
    const r = await fetchFn(url, { redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; TeufyBot/1.0; +https://teufyparty.com)' } });
    return r.status === 404 || r.status === 410;
  } catch (err) { return /ENOTFOUND|EAI_NONAME/.test(String(err?.cause?.code || err?.code || '')); } // contrôle terrain 09/12 : domaine inexistant (shotgun.fm) = lien mort
}
export async function retirerLiensMorts(liste, { log = console.log, fetchFn = fetch, max = 120 } = {}) {
  // 09/12/2026 : l'adresse vérifiée est notée à part (url_verifiee) ; « lien_verifie » peut être la page officielle de la soirée
  // (office de tourisme, site du lieu) et n'est plus écrasé par le lien de billetterie à chaque passage du robot (RFM Party 80).
  const a = liste.filter((e) => /^https?:\/\//.test(e.url || '') && e.lien_verifie !== e.url && e.url_verifiee !== e.url).slice(0, max);
  let morts = 0;
  for (let i = 0; i < a.length; i += 8) await Promise.all(a.slice(i, i + 8).map(async (e) => {
    if (await lienMort(e.url, { fetchFn })) { morts++; e.offres = (e.offres || []).filter((o) => o.url !== e.url); e.url = e.offres?.[0]?.url || ''; }
    else { e.url_verifiee = e.url; if (!/^https?:\/\//.test(e.lien_verifie || '')) e.lien_verifie = e.url; }
  }));
  // Offres de billetterie (comparateur) : un lien mort n'est jamais montré (panel du 08/12/2026).
  const offres = liste.flatMap((e) => (e.offres || []).filter((o) => /^https?:\/\//.test(o.url || '') && o.url !== e.lien_verifie && !(e.offres_verifiees || []).includes(o.url)).map((o) => [e, o])).slice(0, max);
  for (let i = 0; i < offres.length; i += 8) await Promise.all(offres.slice(i, i + 8).map(async ([e, o]) => {
    if (await lienMort(o.url, { fetchFn })) { morts++; e.offres = e.offres.filter((x) => x !== o); if (e.url === o.url) e.url = e.offres[0]?.url || ''; }
    else e.offres_verifiees = [...new Set([...(e.offres_verifiees || []), o.url])];
  }));
  if (a.length) log(`  liens : ${a.length} vérifié(s), ${morts} mort(s) retiré(s).`);
}

// --- Billetterie et prix manquants -----------------------------------------------------------
// Une soirée sans lien exact vers sa billetterie (ou avec seulement « shotgun.live ») ou sans prix : on cherche sa page
// de billetterie et son prix le plus bas, par lots de 8. Chaque soirée n'est cherchée qu'une fois.
const lienPrecis = (u) => /^https?:\/\/[^/]+\/.+/.test(u || '') && !/^https?:\/\/[^/]+\/?(fr|en|events?)?\/?$/i.test(u);
export async function completerBilletterie({ liste, ia, config, log = console.log, max = 48 }) {
  const a = liste.filter((e) => (!e.billetterie_cherchee && (!lienPrecis(e.url) || e.price == null)) || !e.offres_cherchees).slice(0, max);
  if (!a.length) return;
  const SCHEMA_B = { type: 'object', additionalProperties: false, required: ['soirees'], properties: { soirees: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'url', 'prix'], properties: {
    n: { type: 'integer', description: 'numéro de la soirée dans la liste' },
    url: { type: 'string', description: 'URL exacte de la page de la soirée sur sa billetterie (pas la page d\'accueil), vide si introuvable' },
    prix: { type: ['number', 'null'], description: 'prix le moins cher en euros, 0 si gratuit, null si inconnu' },
    autres: { type: 'array', description: 'AUTRES billetteries qui vendent exactement la même soirée (même date, même lieu), avec leur prix le plus bas', items: { type: 'object', additionalProperties: false, required: ['url', 'prix'], properties: { url: { type: 'string' }, prix: { type: ['number', 'null'] } } } },
  } } } } };
  let trouves = 0;
  for (let i = 0; i < a.length; i += 8) {
    const lot = a.slice(i, i + 8);
    const texte = lot.map((e, k) => `${k + 1}. ${e.name} | ${new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'full', timeStyle: 'short' }).format(new Date(e.start))} | ${e.venue}, ${e.city}${e.source_site ? ` | vu sur ${e.source_site}` : ''}`).join('\n');
    try {
      const web = await ia.rechercher({ config, gratuit: true, system: 'Tu retrouves la page de billetterie officielle de soirées précises. Tu ne donnes que des liens que tu as réellement trouvés.',
        prompt: `Pour chacune de ces soirées de la Côte d'Azur, trouve l'URL exacte de sa page de billetterie (Shotgun, DICE, Ticketmaster, Eventbrite, Bizouk, See Tickets, Weezevent, Billetweb, HelloAsso, Fever, site du club…) et son prix le moins cher. Si la même soirée est vendue sur plusieurs plateformes, donne chaque plateforme avec son prix (pour comparer) :\n${texte}` });
      if (!web) continue;
      const r = await ia.json({ config, gratuit: true, nom: 'billetterie', schema: SCHEMA_B, system: 'Tu extrais des liens et des prix sans rien inventer.', prompt: `Soirées :\n${texte}\n\nRésultats de recherche :\n${web}\n\nDonne pour chaque numéro l'URL exacte de la page de la soirée et le prix le moins cher, selon le schéma.` });
      for (const x of r.soirees || []) {
        const e = lot[x.n - 1];
        if (!e) continue;
        if (lienInvente(x.url, e)) x.url = ''; // lien inventé par la recherche (songkick.com/events/32456789…) : refusé
        if (lienPrecis(x.url) && !lienPrecis(e.url)) { e.url = x.url; trouves++; }
        if (e.price == null && typeof x.prix === 'number' && x.prix >= 0 && x.prix < 500) e.price = x.prix;
        const autres = (x.autres || []).filter((o) => o.prix == null || (o.prix >= 0 && o.prix < 500));
        e.offres = offresDe([...(e.offres || []), { url: e.url, prix: e.price }, ...(lienPrecis(x.url) ? [{ url: x.url, prix: x.prix }] : []), ...autres]);
      }
    } catch (err) { log(`  billetterie : lot impossible (${err.message})`); }
    lot.forEach((e) => { e.billetterie_cherchee = true; e.offres_cherchees = true; });
  }
  log(`  billetterie : ${trouves} lien(s) trouvé(s) pour ${a.length} soirée(s) à compléter.`);
}

// --- Grandes villes étudiantes de France : rubrique séparée du site (jamais utilisée pour les posts Instagram) --------
// Les soirées les plus attendues de chaque ville, gardées dans evenements-france.json (rafraîchi tous les 2 jours).
const CACHE_FRANCE = path.join(ROOT, 'evenements-france.json');
export const VILLES_FRANCE = ['Paris', 'Lyon', 'Marseille', 'Bordeaux', 'Lille', 'Nantes', 'Strasbourg', 'Rennes', 'Grenoble', 'Aix-en-Provence']; // Toulouse et Montpellier : rubrique Occitanie
export function lireFrance() { return existsSync(CACHE_FRANCE) ? JSON.parse(readFileSync(CACHE_FRANCE, 'utf8')) : { maj: null, evenements: [] }; }
export async function rechercherFrance({ config, now = new Date(), ia = LLM, log = console.log, force = false } = {}) {
  const R = config.recherche_web || {};
  const cache = lireFrance();
  if (R.france === false) return cache;
  if (process.env.SANS_RECHERCHE === '1') return cache; // passe « site seulement » : données déjà trouvées
  const ageJours = cache.maj ? (now - new Date(cache.maj)) / 86400e3 : Infinity;
  if (!force && ageJours < (R.rafraichir_france_jours ?? 2)) return cache;
  if (ia === LLM && !LLM.fournisseurs(config).length) return cache;
  const jour = now.toISOString().slice(0, 10);
  const fin = new Date(now.getTime() + 30 * 86400e3).toISOString().slice(0, 10);
  const evenements = [];
  for (let i = 0; i < VILLES_FRANCE.length; i += 3) {
    const villes = VILLES_FRANCE.slice(i, i + 3).join(', ');
    const web = await ia.rechercher({ config, gratuit: true,
      system: 'Tu recenses les soirées les plus attendues des grandes villes étudiantes de France. Tu ne rapportes que des soirées réelles trouvées sur une page web (billetterie, club, média).',
      prompt: `Pour chacune de ces villes : ${villes}, cherche sur Shotgun, DICE, Resident Advisor, les clubs et les médias locaux les 12 soirées les plus attendues par les 18-30 ans entre le ${jour} et le ${fin} (clubs, soirées étudiantes, techno, rap, afro, open airs, festivals). Pour chaque soirée : nom exact, ce que la page dit du concept, du line-up (et de qui sont les artistes), de l'ambiance et des infos pratiques, date et heure, lieu, ville, prix minimum, styles, URL de la page de la soirée, URL de l'affiche si tu la vois.` }).catch(() => '');
    if (!web) continue;
    try {
      const r = await ia.json({ config, nom: 'soirees', schema: SCHEMA, gratuit: true,
        system: "Tu transformes des informations de soirées en données propres. N'invente rien : une soirée sans date ou sans lieu certain est écartée. Dates au fuseau Europe/Paris. Public : les 18-30 ans qui sortent dans les grandes villes de France.",
        prompt: `Aujourd'hui : ${jour}. Garde les soirées entre ${jour} et ${fin}.\n\n${web}` });
      for (const e of r.evenements || []) {
        if (!e.name || isNaN(dateParis(e.start, { dateSeule: 'minuit' })) || !e.venue || !e.city || e.confiance < 0.75) continue;
        evenements.push({ source: 'web', source_site: e.source_site, name: e.name.trim(), start: dateParis(e.start, { dateSeule: 'minuit' }).toISOString(), ...(heureAbsente(e.start) ? { heure_inconnue: true } : {}), venue: e.venue, city: e.city, address: '',
          url: /^https?:\/\//.test(e.url) ? e.url : '', image: /^https?:\/\//.test(e.image) ? e.image : '', price: typeof e.price === 'number' ? e.price : null, tags: e.styles || [],
          description: typeof e.description === 'string' && e.description.length <= 900 ? e.description.replace(/\s*—\s*/g, ', ').trim() : '', public_cible: e.public_17_30, confiance: e.confiance, verifie: e.confiance >= 0.85, buzz: e.buzz,
          accroche: typeof e.accroche === 'string' && e.accroche.length <= 120 && !/—/.test(e.accroche) ? e.accroche.trim() : '', instagram: [] });
      }
    } catch (err) { log(`  France (${villes}) : mise en forme impossible (${err.message})`); }
  }
  if (!evenements.length) return cache;
  const anciennes = (cache.evenements || []).filter((e) => Date.parse(e.start) > now.getTime() - 6 * 3600e3);
  const out = { maj: now.toISOString(), evenements: fusionner([...evenements, ...anciennes]) };
  await writeFile(CACHE_FRANCE, JSON.stringify(out, null, 2));
  log(`France : ${out.evenements.length} soirée(s) dans ${VILLES_FRANCE.length} villes.`);
  return out;
}

// --- Occitanie : toute la région, sur le site seulement (Instagram reste 100 % Côte d'Azur) ------------------------
// Toutes les soirées (pas seulement les plus attendues), rafraîchies chaque jour dans evenements-occitanie.json.
const CACHE_OCCITANIE = path.join(ROOT, 'evenements-occitanie.json');
export const VILLES_OCCITANIE = ['Montpellier', 'Toulouse', 'Nîmes', 'Perpignan', 'Béziers', 'Sète', 'Narbonne', 'Carcassonne', 'Agde', 'La Grande-Motte',
  'Palavas-les-Flots', 'Albi', 'Montauban', 'Tarbes', 'Rodez', 'Alès', 'Castres', 'Cahors', 'Auch', 'Foix', 'Mende', 'Lourdes', 'Canet-en-Roussillon', 'Argelès-sur-Mer', 'Collioure'];
// Code postal ou ville d'Occitanie (départements 09, 11, 12, 30, 31, 32, 34, 46, 48, 65, 66, 81, 82).
const RE_CP_OCCITANIE = /\b(09|11|12|30|31|32|34|46|48|65|66|81|82)\d{3}\b/;
const sansAcc = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** La ville v est-elle citée dans t, en mot entier ? (24/11/2026 : « la » de La Grande-Motte trouvait toutes les adresses,
 *  « Rennes » trouvait Marennes, « Aix » trouvait Aix-les-Bains.) Aix seul vaut Aix-en-Provence. */
export function citeVille(t, v) {
  const n = sansAcc(t), base = sansAcc(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[- ]+/g, '[- ]+');
  const alias = /^aix-en-provence$/i.test(sansAcc(v)) ? '|aix(?![- ]+les)' : '';
  return new RegExp(`(^|[^a-z0-9])(${base}${alias})($|[^a-z0-9])`).test(n);
}
export function villeOccitanie(e) {
  const t = `${e.city || ''} ${e.address || ''} ${e.venue || ''}`;
  return VILLES_OCCITANIE.find((v) => citeVille(t, v)) || (RE_CP_OCCITANIE.test(t) ? e.city : '');
}
// Ce qui n'est pas une soirée (conférences, stand-up, ateliers, rencontres pro…) : écarté des pages billetterie.
export const PAS_SOIREE = /comedy|stand ?up|humou?r|conf[ée]rence|atelier|workshop|formation|s[ée]minaire|networking|r[ée]seautage|[ée]checs|meetup|webinar|salon|rencontre(s)? (pro|d'affaires)|apéropreneur|yoga|m[ée]ditation|visite guid|dégustation de vin|d[ée]gustation|wine tasting|tasting|wines? (?:&|and) (?:\w+ )?cheese|speed ?dating|quiz|book ?club|language exchange|[ée]change linguistique|tandem linguistique|reading hour|lecture|jeux|vide[- ]?dressing|clothes|sale\b|afterwork|after work|[ée]loquence|brocante|march[ée] de/i;
export const EST_SOIREE = /soir[ée]e|party|club|\bdj\b|techno|house|[ée]lectro|\brap\b|afro|shatta|dancehall|reggaeton|latino|kompa|zouk|open ?air|festival|night|rave|disco|bal\b|concert|live/i;
export function lireOccitanie() { return existsSync(CACHE_OCCITANIE) ? JSON.parse(readFileSync(CACHE_OCCITANIE, 'utf8')) : { maj: null, evenements: [] }; }
export async function rechercherOccitanie({ config, now = new Date(), ia = LLM, log = console.log, force = false } = {}) {
  const R = config.recherche_web || {};
  const cache = lireOccitanie();
  if (R.occitanie === false) return cache;
  if (process.env.SANS_RECHERCHE === '1') return cache; // passe « site seulement » : données déjà trouvées
  const ageJours = cache.maj ? (now - new Date(cache.maj)) / 86400e3 : Infinity;
  if (!force && ageJours < (R.rafraichir_occitanie_jours ?? 1)) return cache;
  const jour = now.toISOString().slice(0, 10);
  const fin = new Date(now.getTime() + (R.horizon_jours ?? 45) * 86400e3).toISOString().slice(0, 10);
  const evenements = [];

  // 1. Billetteries lisibles directement (pages Eventbrite par ville, config.sources_occitanie).
  try {
    const { lirePagesSources } = await import('./sources.mjs');
    const pages = await lirePagesSources(config.sources_occitanie || {}, { log });
    for (const e of pages) {
      if (!e.name || PAS_SOIREE.test(`${e.name} ${e.venue || ''}`) || !EST_SOIREE.test(`${e.name} ${(e.tags || []).join(' ')}`) || !villeOccitanie(e)) continue;
      evenements.push({ ...e, source: e.source || 'billetterie', confiance: 0.9, verifie: true, tags: e.tags || [], instagram: [] });
    }
    log(`Occitanie : ${evenements.length} soirée(s) lues sur les billetteries.`);
  } catch (err) { log(`Occitanie : billetteries illisibles (${err.message})`); }

  // 2. Recherche web par zone (IA gratuite avec recherche Google), comme pour la Côte d'Azur.
  if (!(ia === LLM && !LLM.fournisseurs(config).length)) {
    const ZONES = R.passes_occitanie || [
      'Montpellier (clubs, bars de nuit, soirées étudiantes, techno, rap, afro, open airs : Shotgun, DICE, Resident Advisor, Eventbrite, Bizouk, Midi Libre)',
      'Toulouse (clubs, soirées étudiantes, techno, house, rap, afro, open airs, festivals : Shotgun, DICE, Resident Advisor, Eventbrite, Bizouk, La Dépêche)',
      'le littoral de l\'Hérault et du Gard : Sète, Agde et Cap d\'Agde, La Grande-Motte, Palavas-les-Flots, Carnon, Le Grau-du-Roi (clubs, beach clubs, soirées)',
      'Nîmes, Alès et le Gard (clubs, soirées, concerts, férias, festivals)',
      'Perpignan et les Pyrénées-Orientales : Canet-en-Roussillon, Argelès-sur-Mer, Collioure (clubs, soirées, festivals)',
      'Béziers, Narbonne, Carcassonne et l\'Aude (clubs, soirées, férias, festivals)',
      'Albi, Castres, Montauban, Cahors, Rodez, Tarbes, Lourdes, Auch, Foix et Mende (clubs, soirées, concerts, festivals)',
      'les festivals, grosses soirées électro, techno et rap et les soirées étudiantes de toute l\'Occitanie',
    ];
    for (const [i, zone] of ZONES.entries()) {
      const web = await ia.rechercher({ config, gratuit: true,
        system: "Tu recenses TOUTES les soirées d'Occitanie pour le site Teufy. Tu ne rapportes que des soirées réelles trouvées sur une page web (billetterie, club, média), jamais inventées.",
        prompt: `Cherche les soirées à ${zone} entre le ${jour} et le ${fin}. Vérifie chaque soirée sur sa page officielle ou sa billetterie. Pour chaque soirée : nom exact, ce que la page dit du concept, du line-up (et de qui sont les artistes), de l'ambiance et des infos pratiques, date et heure, lieu, ville, prix minimum, styles musicaux, URL de la page de la soirée, URL de l'affiche si tu la vois, site source. Sois exhaustif : une par ligne.` }).catch((err) => { log(`  Occitanie passe ${i + 1} impossible : ${err.message}`); return ''; });
      if (!web) continue;
      try {
        const r = await ia.json({ config, nom: 'soirees', schema: SCHEMA, gratuit: true,
          system: "Tu transformes des informations de soirées en données propres. N'invente rien : une soirée sans date ou sans lieu certain est écartée. Dates au fuseau Europe/Paris. Seulement des soirées en Occitanie, pour les 18-30 ans.",
          prompt: `Aujourd'hui : ${jour}. Garde les soirées entre ${jour} et ${fin}.\n\n${web}` });
        for (const e of r.evenements || []) {
          if (!e.name || isNaN(dateParis(e.start, { dateSeule: 'minuit' })) || !e.venue || !e.city || e.confiance < 0.75 || !villeOccitanie(e) || PAS_SOIREE.test(e.name)) continue;
          evenements.push({ source: 'web', source_site: e.source_site, name: e.name.trim(), start: dateParis(e.start, { dateSeule: 'minuit' }).toISOString(), ...(heureAbsente(e.start) ? { heure_inconnue: true } : {}), venue: e.venue, city: e.city, address: '',
            url: /^https?:\/\//.test(e.url) ? e.url : '', image: /^https?:\/\//.test(e.image) ? e.image : '', price: typeof e.price === 'number' ? e.price : null, tags: e.styles || [],
            description: typeof e.description === 'string' && e.description.length <= 900 ? e.description.replace(/\s*—\s*/g, ', ').trim() : '', public_cible: e.public_17_30, confiance: e.confiance, verifie: e.confiance >= 0.85, buzz: e.buzz,
            accroche: typeof e.accroche === 'string' && e.accroche.length <= 120 && !/—/.test(e.accroche) ? e.accroche.trim() : '', instagram: [] });
        }
      } catch (err) { log(`  Occitanie (${zone.slice(0, 30)}…) : mise en forme impossible (${err.message})`); }
    }
  }
  if (!evenements.length) return cache;
  const anciennes = (cache.evenements || []).filter((e) => Date.parse(e.start) > now.getTime() - 6 * 3600e3);
  const out = { maj: now.toISOString(), evenements: fusionner([...evenements, ...anciennes]) };
  await writeFile(CACHE_OCCITANIE, JSON.stringify(out, null, 2));
  log(`Occitanie : ${out.evenements.length} soirée(s) à venir.`);
  return out;
}
