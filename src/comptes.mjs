// Vérification des comptes Instagram avant chaque publication (identifications sur les images, invitations
// en collaboration, @mentions de la légende). L'IA propose parfois un identifiant qui « ressemble » au bon
// (@jedistechno au lieu du vrai compte, deux versions du même lieu…) : on ne garde que les comptes dont
// l'existence est confirmée.
//   - confirmé : compte suivi par @teufy_official (liste des partenaires, relevée à la main), ou compte
//     professionnel trouvé par l'API Instagram (Business Discovery) ;
//   - identifiant approximatif : remplacé par le vrai compte (voir resoudre) ;
//   - sinon : testé par Instagram au moment de publier (refusé = retiré de l'image et de la légende).
// Résultats gardés dans contenus/comptes-verifies.json (confirmé : revérifié après 30 jours ; introuvable : après 7).
import { readFileSync, existsSync, statSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'contenus', 'comptes-verifies.json');
const lire = (f, d) => { try { return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : d; } catch { return d; } };
const propre = (h) => String(h || '').trim().replace(/^@/, '').toLowerCase();
const RE_MENTION = /(^|[^\w.@])@([A-Za-z0-9._]{2,30})(?![\w])/g;

function suivis() {
  const s = new Set();
  const c = lire(path.join(ROOT, 'contenus', 'partenaires-comptes.json'), []);
  for (const x of Array.isArray(c) ? c : c.comptes || []) if (x.instagram) s.add(propre(x.instagram));
  const o = lire(path.join(ROOT, 'contenus', 'organisateurs.json'), {});
  for (const h of o.partenaires || []) s.add(propre(typeof h === 'string' ? h : h.instagram));
  s.add('teufy_official');
  return s;
}

/** Renvoie l'ensemble des identifiants confirmés parmi `handles`. */
// Le compte existe-t-il ET est-ce bien celui du lieu, de l'organisateur ou de l'artiste ? (12/11/2026 : des pseudos
// « plausibles » comme @le109nice étaient proposés par l'IA ; le vrai compte du 109 est @le109_officiel.)
// contextes : Map(compte → [noms du lieu, de la soirée, de l'organisateur…]). Sans contexte : existence seule.
const VIDES = new Set(['le', 'la', 'les', 'l', 'de', 'du', 'des', 'et', 'the', 'and', 'by', 'x', 'w', 'with', 'feat', 'club', 'bar', 'nice', 'cannes', 'monaco',
  'antibes', 'toulon', 'frejus', 'juan', 'pins', 'menton', 'cote', 'azur', 'officiel', 'official', 'events', 'event', 'music', 'party', 'soiree', 'session', 'live',
  'dj', 'night', 'nuit', 'presents', 'pres', 'edition', 'concert', 'festival', 'tour', 'restaurant', 'hotel', 'beach', 'plage', 'rooftop', 'lounge', 'house', 'techno']);
const mots = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((m) => m.length >= 3 && !VIDES.has(m));
export function correspond(h, fiche, textes = []) {
  if (!textes.length) return true;
  const profil = `${propre(h).replace(/[._]/g, '')} ${mots(fiche?.nom).join(' ')} ${mots(fiche?.bio).join(' ')}`.replace(/\s+/g, ' ');
  const ctx = mots(textes.join(' '));
  const c = coeur(h);
  // Panel tour 20 (La Tocardise, édition Hard : @_lestocards_, « LES TOCARDS », non reconnu) : un mot du NOM du compte (6 lettres
  // ou plus, sans le « s » du pluriel) qui commence un mot du titre ou du lieu (« tocard » → « Tocardise ») désigne aussi ce compte.
  const racines = mots(fiche?.nom).map((m) => m.replace(/s$/, '')).filter((m) => m.length >= 6);
  return ctx.some((m) => profil.includes(m)) || (c.length >= 4 && ctx.join('').includes(c)) || ctx.some((m) => racines.some((r) => m.startsWith(r)));
}
const convient = (h, fiche, contextes) => correspond(h, fiche, contextes?.get?.(propre(h)) || []);
// Corrections confirmées (directeur ou robot) : faux compte → vrai compte. contenus/comptes-corrections.json
export const corrections = () => { const c = lire(path.join(ROOT, 'contenus', 'comptes-corrections.json'), {}); return c.comptes || {}; };

export async function verifierComptes(handles, { ig, businessDiscovery, now = Date.now(), log = console.log, contextes } = {}) {
  const cache = lire(CACHE, {});
  const ok = new Set();
  const confiance = suivis();
  let modifie = false;
  for (const h of [...new Set(handles.map(propre).filter(Boolean))]) {
    if (confiance.has(h)) { ok.add(h); continue; }
    const c = cache[h];
    const age = c ? now - Date.parse(c.le) : Infinity;
    if (c && ((c.ok && age < 30 * 864e5 && c.abonnes != null && c.bio != null) || (!c.ok && age < 7 * 864e5))) { if (c.ok && convient(h, c, contextes)) ok.add(h); continue; }
    if (c?.ok && (!ig || !businessDiscovery)) { if (convient(h, c, contextes)) ok.add(h); continue; }
    if (!ig || !businessDiscovery) continue; // impossible de vérifier : on ne prend pas le risque
    try {
      const bd = await businessDiscovery(h, ig);
      if (bd?.username && propre(bd.username) === h) { cache[h] = { ok: true, nom: bd.name || '', bio: String(bd.biography || '').slice(0, 300), site: bd.website || '', abonnes: bd.followers_count ?? null, le: new Date(now).toISOString() }; modifie = true; if (convient(h, cache[h], contextes)) ok.add(h); }
    } catch (err) {
      // Compte inexistant ou personnel : l'API répond « utilisateur invalide ». Autre erreur (réseau, quota) : pas mis en cache.
      if (/invalid user|cannot be found|does not exist|110|2207013/i.test(err.message)) { cache[h] = { ok: false, le: new Date(now).toISOString() }; modifie = true; }
      else log(`Comptes : vérification de @${h} impossible (${err.message})`);
    }
  }
  if (modifie) await writeFile(CACHE, JSON.stringify(cache, null, 1) + '\n');
  return ok;
}

// --- Retrouver le vrai compte derrière un identifiant approximatif ---------------------------------------------
/** Comptes déjà vérifiés par nous (partenaires, organisateurs suivis, comptes confirmés des lieux). 30/11/2026, revue de
 * sécurité : le post de veille ne tague et n'affiche QUE ceux-là. Les comptes proposés par l'IA à partir d'une page web
 * n'étaient vérifiés que sur leur existence (aucun contexte) : une page piégée pouvait faire taguer un compte d'arnaque. */
export function comptesVerifies() {
  const s = suivis();
  for (const h of Object.values(lire(path.join(ROOT, 'contenus', 'comptes-lieux.json'), {}))) if (typeof h === 'string' && h) s.add(propre(h));
  s.delete('teufy_official');
  return s;
}
/** Légende du post de veille : une @mention hors des comptes vérifiés devient le nom sans @ (aucun tag, aucun lien). */
export const mentionsSuresVeille = (legende = '', surs = []) => String(legende || '').replace(/(^|[^\w.@])@([A-Za-z0-9._]{2,30})(?![\w])/g, (m, avant, h) => (surs.includes(propre(h).replace(/\.+$/, '')) ? m : `${avant}${h}`)); // « @compte. » : le point final n'est pas dans le nom
export const comptesSursVeille = (liste = [], surs = comptesVerifies()) => [...new Set((liste || []).map(propre))].filter((h) => surs.has(h));

// Annuaire des comptes sûrs : suivis par @teufy_official, confirmés par l'API (cache), profils de partenaires lus
// par l'API (contenus/partenaires-infos.json). Les comptes cités dans leurs bios (ex. « Before : @lantretechno »)
// sont des candidats, vérifiés avant usage.
const n = (h) => propre(h).replace(/[^a-z0-9]/g, '');
const SUFFIXES = /(nice|cannes|monaco|antibes|toulon|frejus|cotedazur|official|officiel|events?|club|mc|06|83|fr)$/;
const coeur = (h) => { let c = n(h); for (let k = 0; k < 3; k++) { const d = c.replace(SUFFIXES, ''); if (d.length >= 5 && d !== c) c = d; else break; } return c; };
function annuaire() {
  const surs = new Set(suivis()), candidats = new Set();
  for (const [h, c] of Object.entries(lire(CACHE, {}))) if (c.ok) surs.add(h);
  for (const [k, v] of Object.entries(lire(path.join(ROOT, 'contenus', 'partenaires-infos.json'), {}))) {
    if (!k.startsWith('ig:') || !v.profil) continue;
    surs.add(propre(k.slice(3)));
    for (const m of String(v.profil.bio || '').matchAll(/@([A-Za-z0-9._]{2,30})/g)) candidats.add(propre(m[1]));
  }
  return { surs, candidats };
}
export function resoudre(h, { surs, candidats }) {
  const c = coeur(h);
  if (c.length < 5) return null;
  const trouve = (pool) => [...pool].filter((v) => { const nv = n(v), cv = coeur(v); return v !== propre(h) && (nv === n(h) || nv.startsWith(c) || (cv.length >= 5 && c.startsWith(cv))); });
  const a = trouve(surs);
  if (a.length === 1) return { compte: a[0], sur: true };
  if (a.length) return null; // plusieurs possibilités : on ne devine pas
  const b = trouve(candidats);
  return b.length === 1 ? { compte: b[0], sur: false } : null;
}

/**
 * Corrige les comptes d'une publication (identifications, collaborations, @mentions) :
 *   confirmé → gardé ; approximatif → remplacé par le vrai compte ; inconnu → « à tester » (p.a_tester) :
 *   Instagram le teste à la publication (un compte personnel existant est accepté, un compte inexistant refusé),
 *   et il n'apparaît dans la légende que s'il a été accepté.
 */
export async function nettoyerComptes(p, opts = {}) {
  const log = opts.log || console.log;
  const mentions = [...String(p.legende || '').matchAll(RE_MENTION)].map((m) => m[2]);
  const tous = [...new Set([...(p.tags || []).flat(), ...(p.collabs || []), ...mentions].map(propre).filter((h) => h && h !== 'teufy_official'))];
  const ann = annuaire();
  const remplace = {};
  const corr = corrections();
  for (const h of tous) if (corr[h]) remplace[h] = propre(corr[h]);
  // Contexte de chaque compte : lieu, nom, organisateur des soirées où il apparaît.
  const contextes = new Map();
  for (const e of p.soirees || []) for (const h of e.instagram || []) { const k = propre(remplace[propre(h)] || h); contextes.set(k, [...(contextes.get(k) || []), e.venue, e.name, e.organisateur, ...(e.artistes || [])].filter(Boolean)); }
  opts = { ...opts, contextes };
  for (const h of await verifierComptes(tous.map((x) => remplace[x] || x), opts)) ann.surs.add(h); // d'abord les comptes confirmés tels quels
  for (const h of tous) {
    if (remplace[h] || ann.surs.has(h)) continue;
    const r = resoudre(h, ann);
    if (r) remplace[h] = r.compte;
  }
  const apres = [...new Set(tous.map((h) => remplace[h] || h))];
  const ok = await verifierComptes(apres, opts);
  // Règle du directeur : on ne tague QUE des comptes vérifiés (existence + correspondance). Plus de compte « à tester ».
  const aTester = [];
  const map = (h) => remplace[propre(h)] || propre(h);
  if (p.tags) p.tags = p.tags.map((l) => [...new Set((l || []).map(map))].filter((h) => ok.has(h)).slice(0, 5));
  if (p.collabs) p.collabs = [...new Set(p.collabs.map(map))].filter((h) => ok.has(h)).slice(0, 3); // invitations : comptes confirmés seulement, les 3 plus suivis (liste déjà triée)
  if (p.legende) p.legende = p.legende.replace(RE_MENTION, (m, avant, h) => (propre(h) === 'teufy_official' ? m : ok.has(map(h)) ? `${avant}@${map(h)}` : avant))
    .replace(/(@[\w.]+)(\s+\1)+(?!\w|\.\w)/g, '$1'); // deux comptes corrigés vers le même : une seule mention
  p.a_tester = aTester;
  if (Object.keys(remplace).length) log(`Comptes corrigés : ${Object.entries(remplace).map(([a, b]) => `@${a} → @${b}`).join(', ')}`);
  const retires = apres.filter((h) => !ok.has(h));
  if (retires.length) log(`Comptes non vérifiés, jamais tagués : ${retires.map((h) => `@${h}`).join(', ')}`);
  return { remplace, aTester, confirmes: [...ok] };
}

// Directeur, 19/12/2026 (« tu es censé taguer les gens non ? ») : le post prêt du Bal des Fous est parti sans aucune
// identification (« tags »: [[], []] dans son dossier). Un post prêt sans identification tague sur sa 1re image les comptes
// cités dans sa légende ; nettoyerComptes ne garde ensuite que les comptes vérifiés (jamais un compte inventé).
export function tagsPret(tags, n, legende = '') {
  const l = Array.isArray(tags) ? tags.slice(0, n) : [];
  if (l.some((x) => Array.isArray(x) && x.length)) return l;
  const cites = [...new Set([...String(legende).matchAll(/(?:^|[^\w.@])@([A-Za-z0-9._]{2,30})(?![\w])/g)].map((m) => m[1].replace(/\.+$/, '').toLowerCase()))].filter((h) => h !== 'teufy_official');
  return cites.length ? [cites.slice(0, 5), ...Array.from({ length: Math.max(0, n - 1) }, () => [])] : l;
}

/** Légende finale : retire les @mentions des comptes « à tester » qu'Instagram a refusés. */
export function legendeFinale(legende, aTester = [], acceptes = []) {
  const refuses = new Set(aTester.map(propre).filter((h) => !acceptes.map(propre).includes(h)));
  if (!refuses.size) return legende;
  return legende.replace(RE_MENTION, (m, avant, h) => (refuses.has(propre(h)) ? avant : m)).replace(/[ \t]+$/gm, '').replace(/(\S) {2,}/g, '$1 ');
}

// Audience connue d'un compte Instagram (abonnés), toutes sources gratuites confondues : vérification des comptes,
// fiches des lieux, infos des partenaires. Sert à choisir les soirées et les collaborations au plus fort potentiel.
let AUDIENCE;
export function abonnesDe(handle) {
  if (!AUDIENCE) {
    AUDIENCE = {};
    const lire = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, 'contenus', f), 'utf8')); } catch { return {}; } };
    for (const [h, x] of Object.entries(lire('lieux-nuit.json').insta || {})) if (x?.abonnes) AUDIENCE[propre(h)] = x.abonnes;
    for (const [k, x] of Object.entries(lire('partenaires-infos.json'))) { const h = propre(k.startsWith('ig:') ? k.slice(3) : x?.fiche?.instagram || ''); if (h && x?.profil?.abonnes) AUDIENCE[h] = Math.max(AUDIENCE[h] || 0, x.profil.abonnes); }
    for (const [h, x] of Object.entries(lire('comptes-verifies.json'))) if (x?.abonnes) AUDIENCE[propre(h)] = Math.max(AUDIENCE[propre(h)] || 0, x.abonnes);
  }
  return AUDIENCE[propre(handle)] || 0;
}

// Comptes Instagram CONFIRMÉS d'une soirée (corrections appliquées, existence vérifiée par l'API, compte qui correspond
// au lieu / à l'organisateur / aux artistes), plus le compte confirmé de son lieu s'il est connu.
// Sans vérification faite : aucun compte (jamais un pseudo deviné sur le site ou sur Instagram).
// Fichiers relus seulement s'ils ont changé (20/11/2026 : comptesConfirmes relisait et analysait ~130 Ko de JSON à chaque
// appel, y compris dans les comparaisons de tri des soirées : des milliers de lectures par passage). Lecture seule.
const fige = new Map();
const empreinte = (f) => { try { const st = statSync(f); return `${st.mtimeMs}|${st.size}`; } catch { return 'absent'; } };
const FICHIERS_COMPTES = () => [CACHE, ...['comptes-corrections.json', 'comptes-lieux.json', 'partenaires-comptes.json', 'organisateurs.json'].map((f) => path.join(ROOT, 'contenus', f))];
export function contexteComptes() {
  const cle = FICHIERS_COMPTES().map(empreinte).join(';');
  if (fige.get('cle') !== cle) { fige.set('cle', cle); fige.set('v', { cache: lire(CACHE, {}), corr: corrections(), lieux: lire(path.join(ROOT, 'contenus', 'comptes-lieux.json'), {}), surs: suivis() }); }
  return fige.get('v');
}
export function comptesConfirmes(e) {
  const { cache, corr, lieux, surs } = contexteComptes();
  const textes = [e.venue, e.name, e.organisateur, ...(e.artistes || [])].filter(Boolean);
  const out = [];
  for (const brut of e.instagram || []) {
    const h = propre(corr[propre(brut)] || brut);
    if (surs.has(h) || (cache[h]?.ok && correspond(h, cache[h], textes))) out.push(h);
  }
  const k = mots(e.venue).join(' ');
  const hl = k && lieux[k];
  if (hl && cache[hl]?.ok) out.push(hl);
  return [...new Set(out)];
}

// Panel tour 11 (09/12/2026) : « Organisé par @lachapanice » sur une annonce Allevents / Eventbrite (« 5 Free Shots ») vendue par
// un autre organisateur, qui ne fait que donner rendez-vous à La Chapa. Sur un agrégateur ou une billetterie ouverte à tous
// (Allevents, Eventbrite), le compte du LIEU ne prouve pas qui organise : il n'est pas présenté comme organisateur (la fiche le
// montre comme « Lieu de la soirée »). Ailleurs (billetterie du club, publication du compte), règle inchangée.
const AGREGATEUR_ORGA = /allevents|eventbrite/i;
export function origineAgregateur(e = {}) {
  const sources = [e.source, e.url, e.source_site, ...(Array.isArray(e.sources_sites) ? e.sources_sites : [])].map((x) => String(x || ''));
  const autre = [e.url, ...(e.offres || []).map((o) => o?.url)].some((u) => /^https?:\/\//.test(u || '') && !AGREGATEUR_ORGA.test(u) && !/teufyparty\.com/.test(u));
  return sources.some((x) => AGREGATEUR_ORGA.test(x)) && !autre;
}
export function compteOrganisateur(e = {}) {
  const l = comptesConfirmes(e);
  if (!origineAgregateur(e)) return l[0] || '';
  const { cache, corr, lieux } = contexteComptes();
  const k = mots(e.venue).join(' ');
  const duLieu = (h) => (k && lieux[k] === h) || (e.venue && cache[h]?.ok && correspond(h, cache[h], [e.venue]) && !correspond(h, cache[h], [e.name, e.organisateur, ...(e.artistes || [])].filter(Boolean)));
  // Contrôle du 18/12/2026 : @eventbrite (vérifié par l'API) sortait « organisateur » d'une annonce Allevents ; une billetterie
  // ou un agrégateur n'organise jamais la soirée.
  return l.map((h) => propre(corr[propre(h)] || h)).find((h) => !duLieu(h) && !BILLETTERIE_COMPTE.test(h)) || '';
}
const BILLETTERIE_COMPTE = /^(?:eventbrite\w*|allevents\w*|shotgun\w*|dicefm|dice\.fm|xceed\w*|ticketmaster\w*|fnacspectacles|weezevent|billetweb|helloasso|fever_?\w*)$/i;

// Contrôle terrain du 23/12/2026 : @casinodemontecarlo (« Casino de Montecarlo · Suba », site tcgroupsas.com.co, un casino de
// Bogotá) passait pour le compte de la Place du Casino de Monaco : son nom et sa bio (« Terraza bar Mónaco ») contenaient des
// mots d'ici. Un compte dont le site est sous le domaine d'un autre pays n'est jamais pris comme compte d'un lieu de la Côte.
const DOMAINE_ETRANGER = /\.(?:com?\.)?(?:co|mx|ar|cl|pe|br|ve|ec|uy|py|bo|cr|pa|do|gt|hn|sv|ni|cu|es|pt|us|ca|uk|au|nz|za|de|at|nl|be|ch|lu|pl|cz|ro|ru|ua|tr|ma|tn|dz|in|cn|jp|kr|ph|id|th|vn)(?:[/:?#]|$)/i;
export const compteEtranger = (c = {}) => { let h = ''; try { h = new URL(String(c.site || '').trim()).hostname; } catch { return false; } return DOMAINE_ETRANGER.test(h + '/'); };

// Contrôle terrain du 23/12/2026 (C-14 : « Site du lieu » du Monkeys Bar vers port-saint-laurent.com, le site du port) : la page
// d'accueil d'un domaine qui ne porte aucun mot du nom du lieu (port, hôtel, annuaire de la ville) n'est pas le site du lieu.
// Une page intérieure (montecarlosbm.com/…/jimmyz-monte-carlo) reste possible : elle est propre au lieu.
const compactNom = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
export const accueilDUnAutre = (u, nom) => { let x; try { x = new URL(String(u || '').trim()); } catch { return false; }
  if (!/^\/?$/.test(x.pathname) || x.search) return false;
  const hote = compactNom(x.hostname.replace(/^www\./, '').replace(/\.[a-z]+$/, '')), m = mots(nom);
  return m.length > 0 && !m.some((w) => hote.includes(w.length > 4 ? w.slice(0, 5) : w)) && !(hote.length >= 4 && compactNom(nom).includes(hote)); };

// Clé d'un lieu (mots significatifs de son nom) : la même partout (vérification, site, publications).
export const cleLieu = (x) => mots(x).join(' ');
// Compte Instagram d'un lieu, seulement s'il est confirmé (compte suivi par Teufy, client, ou vérifié par l'API et qui
// correspond au nom du lieu). Sinon '' : le pseudo proposé est gardé à part pour la prochaine vérification.
export function compteLieuConfirme(l, { surs = suivis(), cache = lire(CACHE, {}), lieux = lire(path.join(ROOT, 'contenus', 'comptes-lieux.json'), {}), corr = corrections() } = {}) {
  const k = cleLieu(l.nom);
  if (k && lieux[k] && cache[lieux[k]]?.ok && !compteEtranger(cache[lieux[k]])) return lieux[k];
  const h = propre(corr[propre(l.instagram)] || l.instagram);
  if (!h) return '';
  if (surs.has(h) || l.partenaire || (cache[h]?.ok && correspond(h, cache[h], [l.nom]))) return h;
  return '';
}
