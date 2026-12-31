import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { extractEvents, dedupe, keyOf } from './extract.mjs';
import { fusionner, villeOccitanie, citeVille, VILLES_FRANCE, PAS_SOIREE, EST_SOIREE } from './recherche.mjs';
import { dateParis } from './dates.mjs';
import { genresListBrut as genresList } from './genres.mjs'; // tri des soirées (pas l'affichage)
import { pasUneSoireeTeufy, BILLETTERIES } from './filtre-agenda.mjs';
import { preuveHorsZone, zoneDeLaSource, jourContredit, ficheDeReseau } from './zone-source.mjs';

// 08/12/2026 : robot annoncé honnêtement (avant : faux navigateur Chrome). Les billetteries qui acceptent les robots répondent
// pareil ; celles qui les refusent (Shotgun, Eventbrite depuis les serveurs de GitHub) ne sont pas contournées.
export const UA = 'Mozilla/5.0 (compatible; TeufyBot/1.0; +https://teufyparty.com)';

export async function collectEvents(config, { root, debugDir, fixturesDir, webEvents = [] } = {}) {
  const all = [];
  const report = [];
  // Pages Eventbrite déjà lues : gardées 7 jours (contenus/eventbrite-pages.json) pour ne relire que les nouvelles.
  const FICHIER_EB = path.join(root || '.', 'contenus', 'eventbrite-pages.json');
  const ebCache = existsSync(FICHIER_EB) ? JSON.parse(await readFile(FICHIER_EB, 'utf8').catch(() => '{}')) : {};
  const vus = new Map(Object.entries(ebCache).filter(([, v]) => Date.now() - Date.parse(v.le) < 7 * 864e5).map(([k, v]) => [k, v.d]));
  const nouvelles = { n: 0 };
  // Pages allevents déjà lues (08/12/2026) : même principe, fichier à part (contenus/allevents-pages.json).
  const FICHIER_AE = path.join(root || '.', 'contenus', 'allevents-pages.json');
  const aeCache = existsSync(FICHIER_AE) ? JSON.parse(await readFile(FICHIER_AE, 'utf8').catch(() => '{}')) : {};
  const aeVus = new Map(Object.entries(aeCache).filter(([, v]) => Date.now() - Date.parse(v.le) < 7 * 864e5).map(([k, v]) => [k, v.d]));
  const aeNouvelles = { n: 0 };
  // Billetteries lues toutes les 6 h au plus, 4 à la fois (20/11/2026 : une vingtaine de sources, une billetterie lente ne
  // doit jamais retarder les publications) ; entre deux lectures, le dernier relevé (contenus/billetteries.json).
  const FICHIER_BIL = path.join(root || '.', 'contenus', 'billetteries.json');
  const bil = !fixturesDir && existsSync(FICHIER_BIL) ? JSON.parse(await readFile(FICHIER_BIL, 'utf8').catch(() => '{}')) : {};
  const frais = !fixturesDir && bil.maj && Date.now() - Date.parse(bil.maj) < 6 * 3600e3;
  // Revue du 04/12/2026 : les pages des billetteries passaient sans le filtre « pas une soirée » (rencontres d'échecs, échange
  // de langues, heure de lecture se retrouvaient candidates au bon plan « petits prix ») ; même règle que pour l'API.
  const { PAS_SOIREE: PAS } = await import('./recherche.mjs');
  const soiree = (e) => !PAS.test(`${e.name || ''} ${e.description || ''}`);
  if (frais) {
    // Règles d'allevents du jour appliquées aussi au relevé gardé 6 h (panel tour 10).
    const motsAe = await import('./recherche.mjs');
    const evs = (bil.evenements || []).filter((e) => Date.parse(e.start) > Date.now() - 6 * 3600e3 && (e.source !== 'allevents' || soireeAllevents(e, motsAe))).map(nettoyerAllevents);
    report.push({ source: 'billetteries', evenements: evs.length, url: `(relevé du ${bil.maj.slice(11, 16)} UTC)` });
    all.push(...reporterTexteComplet(evs, ebCache).filter(soiree));
  } else {
    const taches = Object.entries(config.sources).filter(([, urls]) => Array.isArray(urls)).flatMap(([source, urls]) => urls.map((url) => ({ source, url })));
    const trouves = [];
    let i = 0;
    const travail = async () => {
      while (i < taches.length) {
        const { source, url } = taches[i++];
        let html = '';
        try {
          html = fixturesDir ? await readFixture(fixturesDir, source, url) : await fetchHtml(url, 2);
        } catch (err) {
          report.push({ source, url, erreur: String(err.message || err) });
          continue;
        }
        if (debugDir) {
          await mkdir(debugDir, { recursive: true });
          await writeFile(path.join(debugDir, `${source}-${slug(url)}.html`), html);
        }
        let evs = source === 'bizouk' && !fixturesDir ? await soireesBizouk(html, url)
          : source === 'allevents' && !fixturesDir ? await soireesAllevents(html, url, aeVus, aeNouvelles)
          : source === 'xceed' && !fixturesDir ? await soireesXceed(html, url)
          : source === 'le109' && !fixturesDir ? await soireesLe109(html, url)
          : LECTEURS_GRATUITS[source] && !fixturesDir ? await LECTEURS_GRATUITS[source].soirees(html, url)
          : extractEvents(html, { source, baseUrl: url });
        if (source === 'eventbrite' && !fixturesDir) evs = await heuresEventbrite(evs, vus, nouvelles);
        report.push({ source, url, evenements: evs.length });
        trouves.push(...evs);
      }
    };
    await Promise.all(Array.from({ length: fixturesDir ? 1 : 4 }, travail));
    // Billetterie en panne ce passage-ci : ses soirées du relevé précédent sont gardées (avant : le relevé partiel était
    // enregistré comme frais et ses soirées disparaissaient du site et des posts pendant 6 h).
    const repris = fixturesDir ? [] : reprendreEnPanne(report, bil.evenements || [], Date.now());
    if (repris.length) report.push({ source: 'billetteries', evenements: repris.length, url: '(relevé précédent des billetteries en panne)' });
    trouves.push(...repris);
    reporterTexteComplet(trouves, ebCache);
    all.push(...trouves.filter(soiree));
    if (!fixturesDir && trouves.length) await writeFile(FICHIER_BIL, JSON.stringify({ maj: new Date().toISOString(), evenements: trouves, en_panne: [...new Set(report.filter((r) => r.erreur).map((r) => r.url))] }, null, 1) + '\n').catch(() => {});
  }
  if (!fixturesDir && aeNouvelles.n) await writeFile(FICHIER_AE, JSON.stringify(Object.fromEntries([...aeVus].map(([k, d]) => [k, { le: aeCache[k]?.le || new Date().toISOString(), d }])), null, 1) + '\n').catch(() => {});
  if (!fixturesDir && nouvelles.n) await writeFile(FICHIER_EB, JSON.stringify(cacheEventbriteAGarder(ebCache, vus), null, 1) + '\n').catch(() => {});
  // API officielles (Eventbrite, Ticketmaster), 22/11/2026 : remplacent la lecture des pages bloquées. Sans clé : sautées.
  if (!fixturesDir && root) {
    try { const { lireApiBilletteries } = await import('./api-billetteries.mjs'); const r = await lireApiBilletteries({ root, villes: (e) => !!rubriqueDe(e) });
      report.push(...r.rapport); const { PAS_SOIREE } = await import('./recherche.mjs'); // règles du jour appliquées aussi au relevé gardé 6 h
      all.push(...r.evenements.filter((e) => rubriqueDe(e) === 'cote' && !PAS_SOIREE.test(`${e.name} ${e.description || ''}`))); }
    catch (err) { report.push({ source: 'api', erreur: String(err.message || err) }); }
  }
  // Agendas ouverts (DATAtourisme, OpenAgenda), relevés chaque matin par src/agendas.mjs : soirées de la Côte.
  if (!fixturesDir && root && existsSync(path.join(root, 'contenus', 'agendas.json'))) {
    try { const ag = JSON.parse(await readFile(path.join(root, 'contenus', 'agendas.json'), 'utf8'));
      const ev = (ag.evenements || []).filter((e) => rubriqueDe(e) === 'cote' && Date.parse(e.start) > Date.now() - 6 * 3600e3);
      report.push({ source: 'agendas', evenements: ev.length, url: `(relevé du ${String(ag.maj).slice(0, 10)})` }); all.push(...ev); }
    catch (err) { report.push({ source: 'agendas', erreur: String(err.message || err) }); }
  }
  if (webEvents.length || !fixturesDir) report.push({ source: 'web', evenements: webEvents.length });
  all.push(...webEvents);
  // Sites officiels des clubs et bars (sans IA, relevé gardé 12 h).
  if (!fixturesDir && root) {
    try { const { lireSitesClubs } = await import('./sites-clubs.mjs'); const ev = await lireSitesClubs({ root }); report.push({ source: 'clubs', evenements: ev.length }); all.push(...ev); }
    catch (err) { report.push({ source: 'clubs', erreur: String(err.message || err) }); }
  }
  // Nouvelles sources trouvées et testées par les ingénieurs (directeur, 11/12/2026 : « toujours trouver de nouvelles façons
  // d'obtenir de nouvelles sources de soirées, sans que j'aie besoin d'intervenir ») : sources « actives » de
  // contenus/sources-auto.json, lues sans IA (robots.txt respecté, 2 minutes et 20 sources au plus, relevé gardé 12 h).
  if (!fixturesDir && root) {
    try { const { lireSourcesAuto } = await import('./nouvelles-sources.mjs'); const ev = await lireSourcesAuto({ root }); report.push({ source: 'sources-auto', evenements: ev.length }); all.push(...ev); }
    catch (err) { report.push({ source: 'sources-auto', erreur: String(err.message || err) }); }
  }
  const manual = await readManual(root);
  report.push({ source: 'manuel', evenements: manual.length });
  all.push(...manual);
  // Doublons exacts, puis la même soirée vue sur plusieurs sources (même nuit + même lieu ou nom proche).
  // 23/11/2026 (directeur, captures) : les pages Eventbrite mélangent tout ; webinaires et dégustations (journée, alcool mis
  // en avant) ne sont pas des soirées. Stand-up, blind tests, quiz restent (sorties du soir, en attente de l'avis du directeur).
  // 08/12/2026 (panel tour 5 : soirées de Monaca en Pennsylvanie via allevents, de Turin, Cuneo et Marseille via les pages
  // Eventbrite) : le filtre de zone (Côte d'Azur, Var, Monaco) s'applique à toutes les sources ajoutées (billetteries, allevents,
  // API, agendas, recherche web, sites des clubs), pas seulement à l'affichage. Les soirées saisies par l'équipe restent.
  const garde = dansZoneCollecte(all, config.villes).filter((e) => e.source !== 'eventbrite' || !HORS_SOIREE_EB.test(`${e.name} ${e.description || ''}`));
  const { nettoyerSoirees } = await import('./qualite-soirees.mjs');
  const { contactDuLieu } = await import('./recherche.mjs');
  let events = nettoyerSoirees(fusionner(dedupe(garde)), { log: (m) => report.push({ source: 'qualite', evenements: 0, url: m.trim() }) })
    .map((e) => { if (e.contact_lieu) return e; const c = contactDuLieu(e); return c ? { ...e, contact_lieu: c } : e; });
  // 29/12/2026 (fondateur, captures « Pré-Party Réveillon ») : soirées connues seulement par un événement Facebook (salsa06.com)
  // complétées par l'API officielle de Meta (affiche, heure, description), jamais par la page (robots.txt de facebook.com).
  if (!fixturesDir && root) {
    try { const { completerDepuisFacebook } = await import('./facebook-evenements.mjs');
      const r = await completerDepuisFacebook(events, { root, log: (m) => report.push({ source: 'facebook-api', evenements: 0, url: m }) });
      events = r.events; }
    catch (err) { report.push({ source: 'facebook-api', erreur: String(err.message || err) }); }
  }
  // Relecture contre la source (directeur, 11/12/2026, src/relecture.mjs) : date ou lieu contredit = soirée retirée de l'agenda
  // et des posts ; prix, heure ou style contredit = ce champ retiré (jamais remplacé par une valeur devinée).
  if (root) {
    try { const { appliquerRelecture, lireRelecture } = await import('./relecture.mjs');
      const r = appliquerRelecture(events, lireRelecture(path.join(root, 'contenus', 'relecture.json')));
      for (const x of r.retirees) report.push({ source: 'relecture', evenements: 0, url: `« ${x.name} » écartée (${x.raison})` });
      return { events: r.soirees, report }; }
    catch (err) { report.push({ source: 'relecture', erreur: String(err.message || err) }); }
  }
  return { events, report };
}

/** Soirées à venir du relevé précédent pour les sources dont au moins une page a échoué ce passage-ci. */
export function reprendreEnPanne(report, anciennes, now = Date.now()) {
  const enPanne = new Set(report.filter((r) => r.erreur && r.source).map((r) => r.source));
  return anciennes.filter((e) => enPanne.has(e.source) && Date.parse(e.start) > now - 6 * 3600e3);
}

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/** Délai demandé par un « Retry-After » (secondes ou date HTTP), borné à 60 s ; 10 s s'il manque. */
export function delaiRetryAfter(v, now = Date.now()) {
  const s = String(v ?? '').trim();
  let ms = /^\d+$/.test(s) ? Number(s) * 1000 : Date.parse(s) - now;
  if (!Number.isFinite(ms) || ms <= 0) ms = 10000;
  return Math.min(ms, 60000);
}

// Lecture d'une page de billetterie (08/12/2026) : en-têtes d'un robot honnête ; HTTP 429 → une seule nouvelle tentative
// après le délai demandé (Retry-After) ; vérification anti-robot ou refus des robots (403, 405) → abandon immédiat, sans
// insister ni contourner ; panne réseau ou 5xx → nouvelles tentatives espacées.
export async function fetchHtml(url, tries = 3, { fetchFn = fetch, pause = attendre } = {}) {
  let last, deja429 = false;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetchFn(url, {
        headers: { 'user-agent': UA, 'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8', accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        // Page de vérification anti-robot (Vercel, Cloudflare, AWS…) : inutile d'insister, et on ne la contourne pas.
        if (/Security Checkpoint|cf-chl|challenge-platform|captcha|awswaf/i.test(txt)) { const e = new Error(`bloqué par une vérification anti-robot (HTTP ${res.status})`); e.definitif = true; throw e; }
        if (res.status === 429 && !deja429) { deja429 = true; await pause(delaiRetryAfter(res.headers?.get?.('retry-after'))); i--; continue; }
        const e = new Error(res.status === 429 ? 'HTTP 429 (trop de requêtes, même après le délai demandé)' : `HTTP ${res.status}`);
        // 403, 405, 429 répété : refus du site (robots), une 2e et une 3e tentative ne changent rien. 404 : page disparue.
        if ([403, 404, 405, 410, 429].includes(res.status)) e.definitif = true;
        throw e;
      }
      return await res.text();
    } catch (err) {
      last = err;
      if (err.definitif) break;
      if (i < tries - 1) await pause(2000 * (i + 1));
    }
  }
  throw last;
}

async function readFixture(dir, source, url) {
  const f = path.join(dir, `${source}-${slug(url)}.html`);
  if (!existsSync(f)) throw new Error('pas de fixture');
  return readFile(f, 'utf8');
}

async function readManual(root) {
  const f = path.join(root, 'evenements-manuels.json');
  if (!existsSync(f)) return [];
  const list = JSON.parse(await readFile(f, 'utf8'));
  return list.filter((e) => e.name && e.start).map((e) => ({
    source: 'teufy', venue: '', city: '', address: '', url: '', image: '', price: null, end: null, ...e,
    start: dateParis(e.start).toISOString(), ...(e.end ? { end: dateParis(e.end).toISOString() } : {}), manuel: true,
  }));
}

function slug(url) { return url.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 80); }

// --- filtres ---------------------------------------------------------------

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'").replace(/\s+/g, '-');

// Zone du site (Côte d'Azur, Monaco et Var), au-delà des villes des posts (20/11/2026 : des soirées de Monaca aux
// États-Unis, de Marseille et de Vars apparaissaient dans « Le même soir »).
export const VILLES_SITE = ['toulon', 'seyne', 'la-garde', 'farlede', 'valette', 'hyeres', 'six-fours', 'sanary', 'bandol', 'ollioules', 'pradet', 'carqueiranne', 'la-crau', 'cuers', 'sollies', 'draguignan', 'puget', 'roquebrune', 'lavandou', 'bormes', 'londe', 'mandrier', 'cogolin', 'gassin', 'grimaud', 'brignoles', 'maximin', 'le-luc', 'le-muy', 'les-arcs', 'isola', 'auron', 'valberg', 'tende', 'vesubie', 'beausoleil', 'turbie', 'tourrette', 'tourette', 'opio', 'roquefort', 'rouret', 'chateauneuf', 'peymeinade', 'cezaire', 'fayence', 'aygulf', 'agay', 'saint-jeannet', 'gattieres', 'levens', 'contes', 'drap', 'trinite', 'falicon', 'mouans', 'pegomas', 'tanneron', 'la-gaude'];
export const dansZoneSite = (e, villes = []) => isCoteAzur(e, [...villes, ...VILLES_SITE]);
/** Soirées de la collecte dans la zone du site (les soirées saisies par l'équipe restent toujours). */
export const dansZoneCollecte = (events, villes = []) => events.filter((e) => e.manuel || dansZoneSite(e, villes || []));
const HORS_SOIREE_EB = /webinar|webinaire|d[ée]gustation|tasting|wines? (?:&|and) (?:\w+ )?(?:cheese|charcuterie)/i;
const EN_LIGNE = /webinar|webinaire|\ben ligne\b|\bonline\b|\bvirtual\b|\bvirtuel(le)?\b|livestream/i;
export function isCoteAzur(e, villes) {
  const lieu = norm([e.city, e.address].join(' '));
  // 23/11/2026 : un événement en ligne (webinaire HBR sans lieu) passait pour une soirée de la Côte. Sans lieu, on ne
  // garde que ce qui vient d'une page « ville » d'une billetterie qui donne d'habitude le lieu, jamais Eventbrite (sans lieu = en ligne).
  if (EN_LIGNE.test(`${e.name || ''} ${e.venue || ''}`)) return false;
  // 31/12/2026 (« Girls Night Bringue » à « Bringue, Nice » : post de @bringue_party pour @la.nuit.paris, à Paris) : la ville de la
  // fiche ne suffit plus quand la source (ou le texte de la fiche lue sur un réseau social) prouve une ville ou un lieu hors zone.
  if (!e.manuel && preuveHorsZone(e, { villes })) return false;
  if (!lieu.replace(/-/g, '')) return e.source !== 'eventbrite';
  if (/\b0?6\d{3}\b|\b83\d{3}\b|98000/.test(lieu)) return true; // codes postaux 06, 83, Monaco
  // 11/12/2026 (nouvelles sources : salles d'Aix-en-Provence et de Saint-Rémy-de-Provence prises pour Vence) : une ville se
  // reconnaît par un mot entier (« vence » n'est pas dans « provence »).
  return villes.some((v) => { const x = norm(v); return !!x && new RegExp(`(?:^|[^a-z0-9])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`).test(lieu); });
}

export function filterEvents(events, { from, to, villes }) {
  return events
    .filter((e) => { const t = Date.parse(e.start); return t >= from.getTime() && t < to.getTime(); })
    .filter((e) => isCoteAzur(e, villes))
    .sort((a, b) => score(b) - score(a) || a.start.localeCompare(b.start));
}

// Classement : événements Teufy d'abord, puis ceux avec visuel, lieu et lien.
function score(e) {
  return (e.manuel ? 100 : 0) + (e.mise_en_avant ? 50 : 0) + (e.image ? 10 : 0) + (e.venue ? 4 : 0) + (e.url ? 2 : 0) + (e.sources ? 3 : 0);
}

// Complète les soirées retenues (affiche, style, description, prix) en lisant leur page de détail.
export async function enrich(events, { max = 25, debugDir } = {}) {
  let n = 0;
  for (const e of events) {
    if (n >= max) break;
    if (!e.url || e.enrichi || (e.source !== 'web' && e.image && e.tags?.length && e.price != null)) continue;
    n++;
    e.enrichi = true;
    try {
      const html = await fetchHtml(e.url, 2);
      if (debugDir) { await mkdir(debugDir, { recursive: true }); await writeFile(path.join(debugDir, `detail-${slug(e.url)}.html`), html); }
      const found = extractEvents(html, { source: e.source, baseUrl: e.url });
      const m = found.find((x) => keyOf(x) === keyOf(e)) || found.find((x) => x.start.slice(0, 10) === e.start.slice(0, 10)) || found[0];
      // Vérification : le nom de la soirée figure sur sa page, et la date annoncée concorde.
      const txt = norm(html);
      const mots = norm(e.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
      e.verifie = mots.length > 0 && mots.filter((w) => txt.includes(w)).length / mots.length >= 0.6;
      // 31/12/2026 (« Girls Night Bringue » vérifiée parce que son nom était dans la légende, publiée à Nice un vendredi alors que le
      // post annonçait SAMEDI 2 JANVIER à @la.nuit.paris) : le nom ne suffit plus. Une fiche lue sur un réseau social ou par la veille
      // n'est vérifiée que si le texte de sa source (titre et description de partage, compte qui publie) atteste une commune de la
      // zone, sans ville hors zone, et si le jour écrit concorde avec la date. Une ville hors zone prouvée rend la fiche douteuse.
      const reseau = ficheDeReseau(e) || /instagram\.com|facebook\.com/i.test(e.url);
      const meta = [...html.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:title|og:description|description|og:url)["'][^>]*content=["']([^"']+)["']/gi)].map((x) => x[1]).join(' \n ')
        .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
      const auteur = (meta.match(/instagram\.com\/([a-z0-9._]{2,30})\/(?:p|reel)\//i) || [])[1];
      if (reseau && meta.trim()) {
        const z = zoneDeLaSource(meta, { comptes: [...(e.instagram || []), ...(auteur ? [auteur] : [])] });
        e._texte_source = meta.slice(0, 700);
        if (z.verdict === 'hors') { e.hors_zone = `source lue : ${z.hors.join(' ; ')}`; e.douteux = true; e.verifie = false; }
        else if (z.verdict !== 'cote') { e.ville_non_attestee = true; e.verifie = false; }
        const j = jourContredit(meta, e.start);
        if (j) { e.douteux = true; e.verifie = false; e._jour_contredit = j.preuve; }
      } else if (reseau) e.verifie = false; // page sans texte de partage (connexion demandée) : rien n'est attesté
      // Même soirée sur la page mais à une autre date (écart de plus de 30 h) : info douteuse.
      const memeNom = m && m.name && norm(m.name).includes(norm(e.name).slice(0, 12));
      if (memeNom && Math.abs(Date.parse(m.start) - Date.parse(e.start)) > 30 * 3600e3) e.douteux = true;
      if (m) {
        for (const f of ['image', 'venue', 'city', 'address', 'description', 'popularite']) if (!e[f] && m[f]) e[f] = m[f];
        if (e.price == null && m.price != null) e.price = m.price;
        // Comité, 19/12/2026 (« prix-frais-compris ») : la page lue est la billetterie officielle de la soirée (même soirée, même
        // jour) : son prix, frais compris, remplace celui de la recherche web ou du texte de l'organisateur.
        else if (m.price > 0 && e.price !== m.price && !e.manuel && BILLETTERIES.test(e.url) && (keyOf(m) === keyOf(e) || m.start?.slice(0, 10) === e.start?.slice(0, 10))) {
          if (typeof e.price === 'number') e._prix_organisateur = e.price;
          e.price = m.price;
          if (Array.isArray(e.offres)) e.offres = e.offres.map((o) => (o?.url === e.url ? { ...o, prix: m.price } : o));
        }
        if (m.tags?.length) e.tags = [...new Set([...(e.tags || []), ...m.tags])];
      }
      // Pas d'affiche dans les données : image de partage de la page (og:image), souvent l'affiche.
      if (!e.image) {
        const og = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]*content=["']([^"']+)["']/i)
          || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["']/i);
        if (og && /^https?:\/\//.test(og[1]) && !/logo|favicon|default/i.test(og[1])) e.image = og[1].replace(/&amp;/g, '&');
      }
    } catch { /* page indisponible : on garde ce qu'on a */ }
  }
  return events;
}

// Eventbrite : les listes ne donnent que la date (sans heure). On lit la page de chaque soirée (40 au plus par
// passage, requêtes espacées) pour l'heure exacte, le prix et la grande image. Sans heure fiable, la soirée est
// écartée plutôt qu'affichée avec une heure inventée (elle sera retentée au passage suivant).
// Panel tour 21 (09/12/2026) : « Reggae Lovers 06 vous donne rendez-vous… » (texte complet de la page Eventbrite de Roots Reggae
// Vibes) avait été recopié à la main dans contenus/billetteries.json au tour 20 ; le robot réécrit ce relevé à chaque passage avec
// les seules cartes de la liste (sans texte complet) et le cache des pages ne gardait que 7 jours : « Organisateur non précisé »
// revenait. Désormais, à chaque relevé : le texte complet déjà lu d'une page est reporté sur la soirée de la liste (même lien), et
// une page lue n'est retirée du cache que lorsque sa soirée est passée (elle n'est pas relue pour autant : seulement 7 jours).
/** Recopie `texte_complet` (et rien d'autre) depuis le cache des pages Eventbrite lues, sur les soirées de même lien. */
export function reporterTexteComplet(evs = [], ebCache = {}) {
  for (const e of evs) {
    const t = e && !e.texte_complet && e.url ? ebCache[e.url]?.d?.texte_complet : '';
    if (t) e.texte_complet = t;
  }
  // 09/12/2026 : une même soirée Xceed (Twiga, Nouvel An) revenait deux fois dans le relevé, dont une sans organisateur :
  // l'organisateur donné par la billetterie sur l'une est reporté sur les autres cartes du même lien (jamais inventé).
  const orga = new Map();
  for (const e of evs) if (e?.url && e.organisateur && !orga.has(e.url)) orga.set(e.url, e.organisateur);
  for (const e of evs) if (e?.url && !e.organisateur && orga.has(e.url)) e.organisateur = orga.get(e.url);
  return evs;
}
/** Cache des pages Eventbrite à écrire : pages lues ces 7 jours (`vus`), plus les plus anciennes dont la soirée n'est pas passée. */
export function cacheEventbriteAGarder(ebCache = {}, vus = new Map(), maintenant = Date.now()) {
  const out = {};
  for (const [k, v] of Object.entries(ebCache)) if (v?.d && Date.parse(v.d.end || v.d.start) > maintenant - 864e5) out[k] = v;
  for (const [k, d] of vus) out[k] = { le: ebCache[k]?.le || new Date(maintenant).toISOString(), d };
  return out;
}
async function heuresEventbrite(evs, vus, nouvelles = { n: 0 }) {
  const sortie = [];
  for (const e of evs) {
    if (!/T00:00:00(\.000)?Z$/.test(e.start || '')) { sortie.push(e); continue; }
    let d = vus.get(e.url);
    if (d === undefined) {
      if (!e.url || nouvelles.n >= 40) continue;
      nouvelles.n++;
      d = null;
      try {
        await new Promise((r) => setTimeout(r, 1200));
        const detail = extractEvents(await fetchHtml(e.url, 2), { source: 'eventbrite', baseUrl: e.url });
        d = detail.find((x) => x.start && !/T00:00:00(\.000)?Z$/.test(x.start)) || null;
      } catch { d = null; }
      vus.set(e.url, d);
    }
    if (d) sortie.push({ ...e, start: d.start, end: d.end || e.end, price: d.price ?? e.price, image: d.image || e.image, venue: e.venue || d.venue, city: e.city || d.city, address: e.address || d.address, ...(d.texte_complet ? { texte_complet: d.texte_complet } : {}) });
  }
  return sortie;
}

// Bizouk (soirées afro, zouk, shatta, kompa…) : pas de page par ville. La page d'accueil liste les soirées avec leur
// ville (« Clubbing · Nice ») ; on garde celles de la Côte d'Azur, de Monaco et du Var, puis on lit leur page
// (données structurées de l'événement : date et heure, lieu, prix, image).
/** Rubrique du site d'une soirée (22/11/2026) : « cote » (Côte d'Azur, Monaco, Var), « occitanie », « france » (grandes villes), ou ''. */
export function rubriqueDe(e) {
  const t = `${e.city || ''} ${e.address || ''} ${e.venue || ''}`;
  if (VILLES_COTE.test(t)) return 'cote';
  if (villeOccitanie(e)) return 'occitanie';
  return VILLES_FRANCE.some((v) => citeVille(t, v)) ? 'france' : '';
}
const VILLES_COTE = /\b(nice|cannes|antibes|juan|monaco|monte.?carlo|menton|cagnes|saint.?laurent.?du.?var|villeneuve.?loubet|grasse|mougins|le cannet|mandelieu|vallauris|golfe.?juan|beausoleil|villefranche|toulon|la seyne|hy[eè]res|six.?fours|sanary|bandol|fr[ée]jus|saint.?rapha[eë]l|sainte.?maxime|saint.?tropez|draguignan|puget|brignoles|la valette|la garde)\b/i;
/** Fiches Bizouk candidates d'une page de liste. Page d'accueil (nationale) : seulement celles dont la ville est sur la
 * Côte ; page de la région PACA (« ?region=provence-alpes-cote-d-azur », 08/12/2026) : toutes, la ville est contrôlée sur
 * la fiche (la carte ne donne que le nom du lieu). */
export function liensBizouk(html, url = '') {
  const liens = new Map();
  const region = /[?&]region=provence-alpes-cote-d-azur/.test(url);
  for (const m of html.matchAll(/<div class="[^"]*kicker[^"]*">([^<]*)<\/div>\s*<a[^>]+href="(https:\/\/www\.bizouk\.com\/events\/details\/[^"]+)"/g)) {
    const ville = (m[1].split('·').pop() || '').trim();
    if (VILLES_COTE.test(ville)) liens.set(m[2], ville);
  }
  for (const m of html.matchAll(/href="(https:\/\/www\.bizouk\.com\/events\/details\/[^"]+)"/g)) {
    if (liens.has(m[1])) continue;
    if (region) { liens.set(m[1], ''); continue; }
    // Repli : toute fiche dont le texte voisin cite une ville de la Côte.
    const autour = html.slice(Math.max(0, m.index - 600), m.index + 400).replace(/<[^>]+>/g, ' ');
    if (VILLES_COTE.test(autour)) liens.set(m[1], '');
  }
  return [...liens.keys()];
}
export async function soireesBizouk(html, url = '', { lire = fetchHtml } = {}) {
  const evs = [];
  for (const u of liensBizouk(html, url).slice(0, 30)) {
    try {
      await attendre(1200);
      const e = extractEvents(await lire(u, 2), { source: 'bizouk', baseUrl: u })[0];
      if (e && VILLES_COTE.test(`${e.city} ${e.address} ${e.venue}`)) evs.push({ ...e, url: e.url || u });
    } catch { /* fiche illisible : ignorée */ }
  }
  return evs;
}

// allevents.in (08/12/2026) : les pages de ville ne contiennent plus de données structurées des soirées (0 lue depuis
// des semaines) et « nice/all », « toulon/all » sont passées en 404. On lit les pages « parties » des villes de la Côte
// (Nice : « nice-fr »), on garde les liens des soirées situées sur la Côte (la ville est dans l'adresse de la fiche), puis
// on lit la fiche de chacune (JSON-LD : date et heure, lieu, adresse, affiche). Fiches gardées 7 jours
// (contenus/allevents-pages.json), 40 nouvelles au plus par passage, une à la fois, espacées de 1,5 s.
const VILLES_AE = /\b(nice|cannes|antibes|juan les pins|monaco|monte carlo|menton|cagnes sur mer|saint laurent du var|villeneuve loubet|grasse|mougins|le cannet|mandelieu|vallauris|golfe juan|beausoleil|villefranche sur mer|vence|saint paul de vence|cap d ail|eze|toulon|la seyne sur mer|hyeres|six fours les plages|sanary sur mer|bandol|frejus|saint raphael|sainte maxime|saint tropez|draguignan|la valette du var|la garde|roquebrune cap martin)\b/;
/** Liens des fiches allevents d'une page de liste dont la ville (1er segment de l'adresse) est sur la Côte. */
export function liensAllevents(html) {
  const out = new Set();
  for (const m of html.matchAll(/href="(https:\/\/allevents\.in\/([a-z0-9-]+)\/[^"/?#]+\/(\d{10,}))(?:[?#][^"]*)?"/gi)) {
    const ville = m[2].toLowerCase().replace(/-/g, ' ').replace(/^st /, 'saint ').replace(/ city$/, '');
    if (VILLES_AE.test(ville)) out.add(m[1]);
  }
  return [...out];
}
/** Soirée décrite par une fiche allevents (son JSON-LD), ou null. */
export function soireeFicheAllevents(html, url) {
  const evs = extractEvents(html, { source: 'allevents', baseUrl: url });
  const id = (url.match(/\/(\d{10,})/) || [])[1];
  const e = evs.find((x) => id && String(x.url).includes(id)) || evs[0];
  return e ? { ...e, url: e.url || url } : null;
}
// Les pages « parties » d'allevents mélangent tout (chorales, jogging, ateliers, salons) : en plus des filtres communs, on
// n'y garde que ce qui se présente comme une soirée (mêmes mots que pour l'API Eventbrite) et commence le soir (17 h à 5 h,
// heure de Paris).
const HEURE_PARIS = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' });
// 09/12/2026 (panel tour 10 : ballet Béjart, lecture de poésie, gala de musée, parade de Noël, raclette, dégustation de whisky
// importés comme des soirées) : sur allevents, seules les vraies soirées restent, sans IA. Il faut un style de musique reconnu
// (src/genres.mjs, plus rock, reggae, jazz, salsa…) ou un mot de soirée clair (DJ, party, after, Nouvel An, bal masqué…), et
// rien qui annonce un spectacle, un gala, une exposition, une dégustation, un marché ou une sortie en famille.
const HORS_AE_NOM = /ballet|\bdanse\b|th[ée][âa]tre|spectacle|com[ée]die musicale|\bmusical\b|op[ée]ra\b|cabaret|\bgala\b|exposition|\bexpo\b|vernissage|mus[ée]e|po[ée]sie|po[èe]mes?\b|lecture|whisk(?:e)?y|d[ée]gustation|tasting|\bvins?\b|\bwines?\b|bi[èe]res?\b|\bbeers?\b|brasserie|raclette|fondue|choucroute|march[ée]s?\b|parade|feux? d.artifice|\bcarols?\b|chorale|chantent|jogging|\bcourse\b|pilates|\byoga\b|cin[ée]\b|cin[ée]ma|\bclip\b|figurants?|conf[ée]rence|\bsalon\b|des jeux\b|motors?\b|classic week|top marques|enfants?\b|famille|p[èe]re no[ëe]l|jardin magique|rotary|workshop|atelier|\bquiz\b|darts|fl[ée]chettes|\bski\b|th[ée] dansant|apr[èe]s.midi dansant/i;
const HORS_AE_TEXTE = /ballet|po[ée]sie|d[ée]gustation|tasting|vernissage|com[ée]die musicale|pi[èe]ce de th[ée][âa]tre/i;
const STYLE_AE = /\b(?:rock|metal|punk|reggae|ska|soul|jazz|blues|dnb|dubstep|jungle|salsa|bachata|kizomba|zouk|kompa|latino|reggaeton|electro|techno)\b/i;
const FETE_AE = /\bdjs?\b|party|clubbing|\brave\b|\bafter\b|nouvel an|new year|r[ée]veillon|saint.sylvestre|soir[ée]e dansante|bal masqu|open ?air|\bteuf\b|night ?club|\bclub\b/i;
const STYLES_LARGES_AE = new Set(['Club', 'Pop', 'Indie', 'Progressive']);
export function soireeAllevents(e, { PAS_SOIREE }) {
  const t = `${e.name || ''} ${e.description || ''}`;
  if (PAS_SOIREE.test(t) || HORS_SOIREE_EB.test(t)) return false;
  if (pasUneSoireeTeufy(e)) return false; // panel tour 11 : tournée des bars, Candlelight, stage de danse, offre d'alcool
  if (HORS_AE_NOM.test(sansAccentS(e.name || '')) || HORS_AE_NOM.test(e.name || '') || HORS_AE_TEXTE.test(e.description || '')) return false;
  const style = genresList(e).some((g) => !STYLES_LARGES_AE.has(g)) || STYLE_AE.test(sansAccentS(t));
  if (!style && !FETE_AE.test(sansAccentS(t))) return false;
  const d = new Date(e.start);
  if (isNaN(d)) return false;
  const h = parseInt(HEURE_PARIS.format(d), 10);
  return h >= 17 || h < 5;
}
// Fiche allevents rendue lisible (panel tour 10) : titre sans la date ni les « // » (« ROLLER DISCO // VEN.18 DÉCEMBRE 2026 //
// 109 » → « ROLLER DISCO »), sans point final ; adresse sans la ville répétée (« …, 06300 Nice, France Nice »). Rien n'est ajouté.
const MOIS_AE = 'janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|fev|f[ée]v|mar|apr|avr|jun|jul|juil|aug|sep|sept|oct|nov|dec|d[ée]c';
const SEGMENT_DATE = new RegExp(`^(?:(?:lun|mar|mer|jeu|ven|sam|dim)[a-z]*\\.?\\s*)?\\d{1,2}(?:er)?[./ ]?\\s*(?:${MOIS_AE})\\.?(?:\\s+\\d{4})?$|^(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\s+\\d{1,2}(?:er)?\\s+(?:${MOIS_AE})(?:\\s+\\d{4})?$|^\\d{1,2}[./]\\d{1,2}(?:[./]\\d{2,4})?$`, 'i');
export function titreAllevents(nom, { venue = '', city = '' } = {}) {
  const n0 = String(nom || '').replace(/\s+/g, ' ').trim();
  const cle = (x) => sansAccentS(x).toLowerCase().replace(/[^a-z0-9]+/g, '');
  const parts = n0.split(/\s*\/\/\s*|\s+[-–—]\s+/).map((x) => x.trim()).filter(Boolean);
  const gardes = parts.filter((x, i) => !SEGMENT_DATE.test(x.replace(/[\p{Extended_Pictographic}\uFE0F]+/gu, '').replace(/[.,!\s]+$/, '').trim()) && !(i > 0 && (x.length <= 4 || cle(x) === cle(city) || (cle(venue) && cle(venue).includes(cle(x))))));
  const n = (gardes.length === parts.length ? n0 : gardes.length ? gardes.join(' – ') : n0).replace(/(?<!\.)\.\s*$/, '').trim();
  return n.length >= 3 ? n : n0;
}
export function adresseAllevents(a, city = '') {
  // « 1 Allee du Palais, 06000 Nice, France Nice » : allevents ajoute « France » et la ville de sa page après l'adresse.
  let s = String(a || '').replace(/\s+,/g, ',').replace(/,(?=\S)/g, ', ').replace(/,\s*,/g, ',').replace(/\s{2,}/g, ' ').trim();
  s = s.replace(/,?\s*\bFrance\b.*$/i, '').trim();
  // « No. 52 Rue Jean Jaures Cannes, Cannes Cannes », « 1715 route de Nice, Antibes Antibes » : ville répétée à la fin.
  const n = (x) => sansAccentS(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  for (let i = 0; i < 4; i++) {
    const m = s.match(/^(.*\S)[,\s]+([^,\d]+)$/);
    if (!m) break;
    const fin = n(m[2]), avant = n(m[1]);
    if (fin && avant.split(' ').slice(-fin.split(' ').length).join(' ') === fin) s = m[1].replace(/[,\s]+$/, ''); else break;
  }
  s = s.replace(/[,\s]+$/, '').trim();
  // Ville seule (« Frejus », « Monaco City ») : ce n'est pas une adresse.
  return /\d/.test(s) || /\b(?:rue|avenue|av\.|boulevard|bd|place|quai|chemin|route|promenade|corniche|plage|all[ée]e|square|esplanade|port)\b/i.test(s) ? s : '';
}
/** Commune écrite dans l'adresse (« …, 83000 Toulon ») : elle l'emporte sur la ville de la page allevents (« la-seyne-sur-mer »). */
export function villeAllevents(a, city = '') {
  const m = String(a || '').match(/\b(?:0[4-6]|83|98)\d{3}\s+([A-Za-zÀ-ÿ' -]+?)(?:\s*,|\s+France\b|$)/);
  return m && m[1].trim().length >= 3 ? m[1].trim() : city;
}
export const nettoyerAllevents = (e) => { if (!e || e.source !== 'allevents') return e; const city = villeAllevents(e.address, e.city);
  return { ...e, name: titreAllevents(e.name, e), city, ...(e.address ? { address: adresseAllevents(e.address, city) } : {}) }; };
const fileAllevents = { p: Promise.resolve() };
export async function soireesAllevents(html, url, vus = new Map(), nouvelles = { n: 0 }, { lire = fetchHtml, pause = 1500 } = {}) {
  const evs = extractEvents(html, { source: 'allevents', baseUrl: url }); // si la page de liste en redonne un jour
  for (const u of liensAllevents(html)) {
    let d = vus.get(u);
    if (d === undefined) {
      if (nouvelles.n >= 40) continue;
      nouvelles.n++;
      // Une seule fiche à la fois pour tout allevents, même quand plusieurs villes sont lues en parallèle.
      const tache = fileAllevents.p.then(async () => { await attendre(pause); return soireeFicheAllevents(await lire(u, 2), u); });
      fileAllevents.p = tache.catch(() => {});
      try { d = await tache; vus.set(u, d); } catch { continue; } // panne passagère : pas mise en cache, relue au passage suivant
    }
    if (d) evs.push(d);
  }
  const mots = await import('./recherche.mjs');
  return dedupe(evs).filter((e) => soireeAllevents(e, mots)).map(nettoyerAllevents);
}

// Xceed (09/12/2026, directeur : « trouve des solutions pour augmenter le nombre ») : les pages de ville et de club ne
// donnent dans leurs données que 1 à 3 soirées, mais listent les liens de toutes leurs soirées ; chaque fiche de soirée
// (données JSON-LD complètes : date, lieu, prix, affiche) est lue, une à la fois, pour les villes de la zone seulement.
// Xceed accepte la lecture par les robots (robots.txt), les fiches passées sont écartées par la date.
const VILLES_XCEED = /^(nice|cannes|monaco|antibes|juan-les-pins|menton|saint-tropez|toulon|frejus|saint-raphael|hyeres)$/;
export const liensXceed = (html) => [...new Set([...String(html || '').matchAll(/\/(?:fr|en)\/([a-z-]+)\/event\/([a-z0-9-]+)\/(\d+)/g)]
  .filter((m) => VILLES_XCEED.test(m[1])).map((m) => `https://xceed.me/fr/${m[1]}/event/${m[2]}/${m[3]}`))];
const fileXceed = { p: Promise.resolve(), n: 0 };
export async function soireesXceed(html, url, { lire = fetchHtml, pause = 1000, max = 25, now = Date.now() } = {}) {
  const evs = extractEvents(html, { source: 'xceed', baseUrl: url });
  const connus = new Set(evs.map((e) => e.url));
  for (const u of liensXceed(html).filter((x) => !connus.has(x))) {
    if (fileXceed.n >= max) break;
    fileXceed.n++;
    const tache = fileXceed.p.then(async () => { await attendre(pause); return extractEvents(await lire(u, 2), { source: 'xceed', baseUrl: u }); });
    fileXceed.p = tache.catch(() => {});
    try { for (const e of await tache) if (Date.parse(e.start) > now - 6 * 3600e3) evs.push({ ...e, url: e.url || u }); } catch { /* fiche indisponible : relue au passage suivant */ }
  }
  return dedupe(evs);
}

// Le 109 (pôle de cultures contemporaines de la Ville de Nice, qui abrite le Frigo 16), 09/12/2026, panel tour 9 : Brodinski et
// Mungo's Hi Fi n'avaient qu'une vignette de Ticketmaster d'une autre soirée (150 px, « Bébé à tout prix ! »). La page
// « programmation » de chaque soirée sur le site officiel donne son affiche en grand (/files/…), sa date, son heure, son prix et
// son lien « Réserver ». Site public sans robots.txt restrictif ; une page à la fois. Expositions et journées (sans heure de
// soirée) écartées, comme tout ce qui n'a pas lieu au Frigo 16 (spectacles, résidences).
const MOIS_LE109 = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const sansAccentS = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const decode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&#8217;/g, '’').replace(/&quot;/g, '"').replace(/&ocirc;/g, 'ô').replace(/&eacute;/g, 'é').replace(/&nbsp;/g, ' ');
/** Heure de Paris → ISO avec le bon décalage (hiver +01:00, été +02:00). */
export function isoParis(a, m, j, h, mi = 0) {
  const t = Date.UTC(a, m - 1, j, h, mi);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  const dec = (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - t) / 60e3;
  return new Date(t - dec * 60e3).toISOString();
}
export const liensLe109 = (html) => [...new Set([...String(html || '').matchAll(/href=["'](?:https:\/\/le109\.nice\.fr)?(\/programmation\/[a-z0-9-]+)["']/g)].map((m) => `https://le109.nice.fr${m[1]}`))];
/** Une page « programmation » du 109 → soirée (ou null : exposition, journée, page sans date ni heure). */
export function soireeLe109(html, url) {
  const h = String(html || '');
  const titre = decode(h.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] || '');
  const texte = decode(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, '\n')).replace(/[ \t]+/g, ' ');
  const d = sansAccentS(texte).toLowerCase().match(/(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+(\d{1,2})(?:er)?\s+([a-z]+)\s+(\d{4})\s+a\s+(\d{1,2})h(\d{2})?/);
  if (!titre || !d) return null;
  const mois = MOIS_LE109.indexOf(d[2]) + 1, heure = +d[4];
  if (!mois || (heure < 19 && heure >= 6)) return null; // concert de l'après-midi, atelier, visite : pas une soirée
  const name = titre.replace(/\s*\|.*$/, '').replace(/\s+-\s+(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b.*$/i, '').trim();
  // Seulement les nuits du Frigo 16 (le club du 109) : pas les spectacles, sorties de résidence ni ouvertures d'atelier du pôle.
  if (!name || !/frigo\s*16/i.test(`${name}\n${texte}`)) return null;
  const start = isoParis(+d[3], mois, +d[1], heure, +(d[5] || 0));
  // Heure de fin écrite dans le texte (« De 20h à 04h ») : le lendemain si elle est avant l'heure de début.
  const f = sansAccentS(texte).toLowerCase().match(/\bde\s+(\d{1,2})h(?:\d{2})?\s+a\s+(\d{1,2})h(\d{2})?/);
  let end = '';
  if (f && +f[1] === heure) { const fin = Date.parse(isoParis(+d[3], mois, +d[1], +f[2], +(f[3] || 0))); end = new Date(fin <= Date.parse(start) ? fin + 864e5 : fin).toISOString(); }
  const prix = texte.match(/[àa] partir de\s*(\d+(?:[.,]\d{1,2})?)\s*€/i)?.[1];
  const og = h.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] || '';
  const fichier = og.split('/').slice(-2).join('/');
  // L'affiche entière (/files/…), pas la vignette recadrée 600x315 de l'aperçu de partage.
  const grande = fichier && h.match(new RegExp(`https://le109\\.nice\\.fr/files/${fichier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))?.[0];
  const reserver = decode(h.match(/<a[^>]+href=["'](https:\/\/[^"']+)["'][^>]*>\s*R[ée]server\s*</i)?.[1] || '');
  return {
    source: 'le109', name, start, ...(end ? { end } : {}),
    venue: 'Le 109 – Frigo 16', city: 'Nice',
    url, image: grande || (/^https:\/\//.test(og) ? og : ''), price: prix ? Number(prix.replace(',', '.')) : null, tags: [], description: '',
    affiche_du_lieu: true, ...(reserver ? { offres: [{ plateforme: new URL(reserver).hostname.replace(/^www\./, ''), url: reserver, ...(prix ? { prix: Number(prix.replace(',', '.')) } : {}) }] } : {}),
  };
}
const file109 = { p: Promise.resolve(), n: 0 };
export async function soireesLe109(html, url, { lire = fetchHtml, pause = 1000, max = 25, now = Date.now() } = {}) {
  const evs = [];
  for (const u of liensLe109(html)) {
    if (file109.n >= max) break;
    file109.n++;
    const tache = file109.p.then(async () => { await attendre(pause); return soireeLe109(await lire(u, 2), u); });
    file109.p = tache.catch(() => {});
    try { const e = await tache; if (e && Date.parse(e.start) > now - 6 * 3600e3) evs.push(e); } catch { /* page indisponible : relue au passage suivant */ }
  }
  return evs;
}

// --- Sources gratuites officielles du Var (10/12/2026) ---------------------------------------------------------------------
// Directeur : « cherche des sources de soirées supplémentaires gratuites et incorpore-les automatiquement » (panel : agenda trop
// mince hors de Nice). Seuls des sites officiels de salles, lus comme un visiteur : robots.txt sans interdiction, aucune
// vérification anti-robot (un 403 / 429 / Cloudflare = abandon, jamais contourné), ni compte ni clé. Une page à la fois, pause
// d'une seconde, 25 fiches au plus par passage. On ne reprend que les faits (nom, date, heure, lieu, prix écrit, lien officiel,
// affiche officielle de la soirée) ; pas de texte de présentation recopié au-delà d'un court extrait servant au tri.
// Écartés (vérifié le 10/12/2026) : JDS et Fréquence Sud (mentions légales : reproduction de leur base interdite), Infoconcert,
// Grimaldi Forum, Spectable (vérification Cloudflare / HTTP 403), Songkick, Bandsintown (robots, données de tiers), offices de
// tourisme Woody/Apidae (liste chargée en JavaScript, mêmes données que DATAtourisme), Monte-Carlo SBM (pas d'heure de début).
const MOIS_FR = { janvier: 1, janv: 1, jan: 1, fevrier: 2, fevr: 2, fev: 2, mars: 3, mar: 3, avril: 4, avr: 4, mai: 5, juin: 6, juillet: 7, juil: 7, aout: 8, septembre: 9, sept: 9, sep: 9, octobre: 10, oct: 10, novembre: 11, nov: 11, decembre: 12, dec: 12 };
const texteBrut = (h) => decode(String(h || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>|<\/h\d>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/&#8211;|&ndash;/g, '–').replace(/&#8230;/g, '…').replace(/&[a-z]+;/g, ' ').replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
/** « 24 octobre 2027 » + « 18h » / « 20h30 » → ISO (heure de Paris) ; null si l'heure manque (jamais inventée). */
export function dateHeureFr(texte, heureTexte = texte) {
  const t = sansAccentS(String(texte || '')).toLowerCase();
  const d = t.match(/\b(\d{1,2})(?:er)?\s+([a-z]+)\.?\s+(\d{4})\b/);
  const h = sansAccentS(String(heureTexte || '')).toLowerCase().match(/\b(\d{1,2})\s*h\s*(\d{2})?\b/);
  if (!d || !h || !MOIS_FR[d[2]] || +h[1] > 23) return null;
  return isoParis(+d[3], MOIS_FR[d[2]], +d[1], +h[1], +(h[2] || 0));
}
/** Plus petit prix écrit (« 15 à 19€ », « 46,00€ ») ; 0 si « gratuit » ; null si aucun. Tarifs réservés (adhérents, réduit…) ignorés. */
export function prixMinEcrit(texte) {
  const lignes = String(texte || '').split(/\n|<br\s*\/?>|\s\/\s|\s\|\s/i).filter((l) => !/adh[ée]rent|r[ée]duit|solidaire|abonn|enfant|ch[oô]meur|jeune|[ée]tudiant|moins de|-\s?\d+\s?ans|demandeur|rsa|pmr|groupe|parking/i.test(l));
  const n = lignes.flatMap((l) => [...l.matchAll(/(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:€|euros?)|(\d{1,4}(?:[.,]\d{1,2})?)\s+(?:[àa]|et)\s+\d{1,4}(?:[.,]\d{1,2})?\s*€/gi)].map((m) => Number((m[1] || m[2]).replace(',', '.')))).filter((x) => Number.isFinite(x) && x >= 0 && x < 1000);
  if (n.length) return Math.min(...n);
  return lignes.some((l) => /\bgratuit|entr[ée]e libre|free entry/i.test(l)) ? 0 : null;
}
// Ce que ces salles programment aussi et qui n'est pas une soirée : humour, théâtre, danse, classique, jeune public…
const HORS_SALLE = /humou?r(?:iste)?|stand.?up|comedy|com[ée]die|th[ée][âa]tre (?!denis|l.escale|de l.esplanade)|op[ée]ra\b|ballet|cirque|magie|magicien|hypno|imitat|ventriloqu|on ice|sur glace|jeune public|enfants?\b|en famille|conf[ée]rence|\btalk\b|dialogue|symphoni|orchestre|philharmon|lyrique|spectacle musical|com[ée]die musicale|shen yun|salon\b|foire\b|\bmatch\b|catch\b|patinage/i;
/** Concert ou soirée au sens de Teufy (sinon : spectacle, conférence, jeune public…). */
export function soireeSalle(e) {
  const nom = `${e.name || ''}`, debut = String(e.description || '').slice(0, 400), t = `${nom} ${debut}`;
  if (PAS_SOIREE.test(nom) || HORS_SALLE.test(nom) || HORS_SALLE.test(debut) || pasUneSoireeTeufy(e)) return false;
  return EST_SOIREE.test(t) || genresList(e).length > 0 || /\bconcerts?\b/i.test(String(e.url || ''));
}
/** File d'attente commune d'une source : une fiche à la fois, pause entre deux, plafond par passage. */
const fileSource = () => ({ p: Promise.resolve(), n: 0 });
function lireEnFile(file, u, { lire, pause, max, analyser }) {
  if (file.n >= max) return Promise.resolve(null);
  file.n++;
  const tache = file.p.then(async () => { await attendre(pause); return analyser(await lire(u, 2), u); });
  file.p = tache.catch(() => {});
  return tache.catch(() => null); // page indisponible : relue au passage suivant
}

// Zénith de Toulon et Le Live (salle de 50 à 700 places du même bâtiment), site officiel zenith-toulon.com (WordPress, robots.txt
// n'interdit que /wp-admin/). La page d'accueil liste toute la programmation : nom, date et heure, « À partir de … € », affiche
// officielle (724x1024), salle (zenith, le-live, le-son-by-toulon ; palais-neptune = congrès, ignoré). La fiche de chaque date
// donne l'adresse, le lien « Réservez vos places » et la présentation (tri : humour, opéra, ballet, cirque écartés).
/** Cartes de la programmation du Zénith : { url, salle, name, date, prix, image }. */
export function cartesZenith(html) {
  const out = [];
  for (const part of String(html || '').split(/class="block group relative"/).slice(1)) {
    const url = part.match(/href="(https:\/\/zenith-toulon\.com\/programmation\/[a-z0-9-]+\/)"/)?.[1];
    const salle = part.match(/data-categorie="([a-z-]+)"/)?.[1] || '';
    const name = decode(part.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] || '').replace(/\s+/g, ' ').trim();
    const date = (part.match(/<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/)?.[1] || '').replace(/\s+/g, ' ').trim();
    if (!url || !name || !date || salle === 'palais-neptune') continue;
    const img = part.match(/<img src="(https:\/\/zenith-toulon\.com\/wp-content\/uploads\/[^"]+)"/)?.[1] || '';
    out.push({ url, salle, name, date, prix: prixMinEcrit(texteBrut(part.match(/[àa] partir de[^<]*/i)?.[0] || '')), image: img });
  }
  return out;
}
const SALLES_ZENITH = { zenith: 'Zénith de Toulon', 'le-live': 'Le Live', 'le-son-by-toulon': 'Le Son by Toulon' };
/** Fiche d'une date du Zénith (+ sa carte) → soirée, ou null (pas une soirée, date ou heure illisible). */
export function soireeZenith(html, carte) {
  const h = String(html || '');
  const start = dateHeureFr(carte.date, carte.date.split(/\s[-–]\s/).pop());
  if (!start) return null;
  const lieu = texteBrut(h.match(/<span class="font-semibold">([\s\S]*?)<\/p>/)?.[1] || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const cp = lieu.map((l) => l.match(/\b(83\d{3}|06\d{3}|98000)\s+(.+)$/)).find(Boolean);
  // Présentation seule (sans l'encart parking « … pour la soirée », qui faisait passer un spectacle d'humour pour une soirée).
  const infos = texteBrut(h.split(/>\s*Informations\s*<\/h2>/)[1]?.split(/Restons en contact|<footer|Gagnez du temps|R[ée]servez votre place de parking/)[0] || '');
  const reserver = decode(h.match(/<a href="(https:\/\/[^"]+)"[^>]*>\s*R[ée]servez vos places/i)?.[1] || '');
  const tarifs = prixMinEcrit(texteBrut(h.match(/<div class="mt-8 text-lg[^"]*prose[\s\S]*?<\/div>/)?.[0] || ''));
  const prix = carte.prix ?? tarifs;
  const e = {
    source: 'zenith-toulon', name: carte.name, start,
    venue: lieu[0] || SALLES_ZENITH[carte.salle] || 'Zénith de Toulon', city: cp ? cp[2].trim() : 'Toulon', address: lieu.slice(1).join(', '),
    url: carte.url, image: /-(?:[5-9]\d\d|\d{4,})x\d{3,}\.(?:jpe?g|png|webp)$|\/[^/-]+\.(?:jpe?g|png|webp)$/i.test(carte.image) ? carte.image : '',
    price: prix, tags: [], description: coupePropreLocal(infos, 200), affiche_du_lieu: true,
    ...(reserver ? { offres: [{ plateforme: new URL(reserver).hostname.replace(/^www\./, ''), url: reserver, ...(prix != null ? { prix } : {}) }] } : {}),
  };
  return soireeSalle(e) ? e : null;
}
const coupePropreLocal = (t, max) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); if (s.length <= max) return s; const c = s.slice(0, max); return `${c.slice(0, Math.max(c.lastIndexOf(' '), 1)).replace(/[,;:\s]+$/, '')}…`; };
const fileZenith = fileSource();
export async function soireesZenith(html, url, { lire = fetchHtml, pause = 1000, max = 25, now = Date.now() } = {}) {
  // Les plus proches d'abord (les fiches lointaines seront lues aux passages suivants, quand elles approchent).
  const cartes = cartesZenith(html).map((c) => ({ ...c, t: Date.parse(dateHeureFr(c.date, c.date.split(/\s[-–]\s/).pop()) || '') }))
    .filter((c) => c.t > now - 6 * 3600e3).sort((a, b) => a.t - b.t);
  const evs = [];
  for (const c of cartes) { const e = await lireEnFile(fileZenith, c.url, { lire, pause, max, analyser: (h) => soireeZenith(h, c) }); if (e) evs.push(e); }
  return evs;
}

// Tandem, scène de musiques actuelles (SMAC) du Var (tandem83.com, WordPress, robots.txt « Disallow: » vide) : près de 60
// concerts par an dans tout le département (Le Live à Toulon, Théâtre Denis à Hyères, L'Escale à La Garde, Draguignan…).
// La page « programmation » liste les fiches ; chaque fiche donne la date, la salle et la ville, l'heure (« Début des
// concerts »), les tarifs, le lien de billetterie et le visuel officiel (1500x750). Le jeune public est écarté.
export const liensTandem = (html) => [...new Set([...String(html || '').matchAll(/href="(https:\/\/tandem83\.com\/evenement\/[a-z0-9_-]+\/)"/g)].map((m) => m[1]))];
export function soireeTandem(html, url) {
  const h = String(html || '');
  const bloc = (id) => texteBrut(h.match(new RegExp(`<div id="${id}">([\\s\\S]*?)<\\/div>`))?.[1] || '');
  const date = bloc('datevt'), lieu = bloc('lieuevt').replace(/\s+/g, ' ');
  const horaire = texteBrut(h.match(/<div class="horaire">([\s\S]*?)<\/div>/)?.[1] || '');
  const start = dateHeureFr(date, horaire);
  // Les artistes de l'affiche (« Nenia Ira + Virages »), sinon le titre de la page.
  const artistes = [...(h.match(/<h1 class="titevt[\s\S]*?<\/h1>/)?.[0] || '').matchAll(/<span class="titarthome">([\s\S]*?)<\/span>/g)].map((m) => texteBrut(m[1])).filter(Boolean);
  const titre = artistes.join(' + ') || decode(h.match(/<meta property="og:title" content="([^"]+)"/)?.[1] || '').replace(/\s*\|.*$/, '').trim();
  if (!start || !titre) return null;
  const [salle, ville] = lieu.split(/\s+[—–-]\s+/).map((x) => x.trim());
  const tournee = bloc('nomsoireevt');
  const tarifs = h.match(/<div id="titarif">TARIFS<\/div>([\s\S]*?)<div id="compinfotar">/)?.[1] || '';
  const og = h.match(/<meta property="og:image" content="([^"]+)"/)?.[1] || '';
  const largeur = +(h.match(/<meta property="og:image:width" content="(\d+)"/)?.[1] || 0);
  const billet = decode(h.match(/<a href="(https:\/\/[^"]+)"[^>]*class="lkbill"/)?.[1] || '');
  const presentation = texteBrut(h.split(/<div id="relatedpost" class="reldesk">/)[1]?.split(/<\/div>\s*<\/div>\s*<\/div>/).slice(1).join(' ').split(/Bientôt près de chez vous/)[0] || '');
  const e = {
    source: 'tandem', name: tournee && !titre.toLowerCase().includes(tournee.toLowerCase()) ? `${titre} – ${tournee}` : titre, start,
    venue: salle || '', city: ville || '', address: '', url, image: /^https:\/\//.test(og) && largeur >= 600 ? og : '',
    price: prixMinEcrit(texteBrut(tarifs)), tags: [], description: coupePropreLocal(presentation, 200), affiche_du_lieu: true,
    ...(billet ? { offres: [{ plateforme: new URL(billet).hostname.replace(/^www\./, ''), url: billet }] } : {}),
  };
  return /jeune.public/i.test(`${url} ${titre}`) || !soireeSalle(e) ? null : e;
}
const fileTandem = fileSource();
export async function soireesTandem(html, url, { lire = fetchHtml, pause = 1000, max = 25, now = Date.now() } = {}) {
  const evs = [];
  for (const u of liensTandem(html).filter((x) => !/jeune_public/.test(x))) {
    const e = await lireEnFile(fileTandem, u, { lire, pause, max, analyser: soireeTandem });
    if (e && Date.parse(e.start) > now - 6 * 3600e3) evs.push(e);
  }
  return evs;
}

// Le Télégraphe (tiers-lieu de Toulon, letelegraphe.org, robots.txt sans interdiction) : concerts, scène actuelle, DJ sets. La
// page d'accueil liste les dates à venir ; la fiche donne le jour, le mois et l'heure, sans l'année : c'est la prochaine
// occurrence de ce jour (dans les 11 mois qui viennent, sinon la soirée est écartée plutôt que datée au hasard).
export const liensTelegraphe = (html) => [...new Set([...String(html || '').matchAll(/href="(?:https:\/\/(?:www\.)?letelegraphe\.org)?(\/fr\/agenda\/\d+\/[a-z0-9-]+)"/g)].map((m) => `https://letelegraphe.org${m[1]}`))];
export function soireeTelegraphe(html, url, now = Date.now()) {
  const h = String(html || '');
  const bloc = h.split('data-event-date-block')[1] || '';
  const morceaux = texteBrut(bloc.split(/data-event-time[^>]*>/)[0]).split('\n').map((x) => x.trim()).filter(Boolean);
  const heure = texteBrut(bloc.match(/data-event-time[^>]*>([\s\S]*?)<\/div>/)?.[1] || '');
  const jour = +morceaux.find((x) => /^\d{1,2}$/.test(x)), mois = MOIS_FR[sansAccentS(morceaux.find((x) => /^[a-zéû.]{3,9}$/i.test(x) && MOIS_FR[sansAccentS(x).toLowerCase().replace('.', '')]) || '').toLowerCase().replace('.', '')];
  const hm = heure.match(/(\d{1,2})\s*h\s*(\d{2})?/);
  const titre = decode(h.match(/<meta property="og:title" content="([^"]+)"/)?.[1] || '').replace(/\s*-\s*Le Telegraphe\s*$/i, '').trim();
  if (!jour || !mois || !hm || !titre) return null;
  const an0 = +new Date(now).toISOString().slice(0, 4);
  const start = [an0, an0 + 1].map((a) => isoParis(a, mois, jour, +hm[1], +(hm[2] || 0))).find((s) => Date.parse(s) > now - 6 * 3600e3);
  if (!start || Date.parse(start) > now + 335 * 864e5) return null;
  const genre = texteBrut(h.match(/<p class="mt-0 text-\[50px\][^>]*>([\s\S]*?)<\/p>/)?.[1] || '');
  const tarif = texteBrut(h.match(/>\s*(Tarif[^<]*)</)?.[1] || '');
  const corps = texteBrut((h.split(/>\s*Partager\s*</)[1] || '').split(/>\s*[àa] venir\s*</)[0].replace(/^[^<]*>/, ''));
  const e = { source: 'telegraphe', name: titre, start, venue: 'Le Télégraphe', city: 'Toulon', address: '',
    url, image: '', price: prixMinEcrit(tarif), tags: [], description: coupePropreLocal(`${genre}. ${corps}`, 200) };
  return /^concert|dj|soir[ée]e|sc[eè]ne/i.test(genre) && soireeSalle(e) ? e : null;
}
const fileTelegraphe = fileSource();
export async function soireesTelegraphe(html, url, { lire = fetchHtml, pause = 1000, max = 15, now = Date.now() } = {}) {
  const evs = [];
  for (const u of liensTelegraphe(html)) {
    const e = await lireEnFile(fileTelegraphe, u, { lire, pause, max, analyser: (x, v) => soireeTelegraphe(x, v, now) });
    if (e) evs.push(e);
  }
  return evs;
}
// --- Sources ajoutées le 30/12/2026 (directeur : « ajoute ces sources pour les événements ») -----------------------------------
// Panda Events (panda-events.com, diffuseur du 109, du Frigo 16 et du Théâtre Lino Ventura à Nice ; robots.txt n'interdit que les
// vues du calendrier /calendar/action~…/, pas /agenda/ ni /evenement/ ; pas de mentions légales restrictives). La page « agenda »
// liste les fiches ; chaque fiche donne le nom, la salle, le prix (« à partir de 10 € + FL* », « GRATUIT »), la date
// (« 22 janvier, 2027 »), l'heure dans les infos pratiques (« 🕕 20h00 – 04h00 », « À partir de 20h00 », « De 20h à 04h »), le
// lien de billetterie et l'affiche officielle (og:image). Heure absente : fiche écartée (jamais devinée).
export const liensPanda = (html) => [...new Set([...String(html || '').matchAll(/(?:data-url|href)="(https:\/\/www\.panda-events\.com\/evenement\/[a-z0-9-]+\/)"/g)].map((m) => m[1]))];
const HORLOGE = /[\u{1F550}-\u{1F567}⏰⌚]/u;
/** Heure de début (et de fin) écrite : « 🕕 20h00 – 04h00 », « 🕗 À partir de 20h00 », « De 20h à 04h » ; null si rien d'écrit. */
export function heuresEcrites(texte) {
  const lignes = String(texte || '').split('\n');
  const l = lignes.find((x) => HORLOGE.test(x) && /\d\s*h/i.test(x)) || lignes.find((x) => /\bde\s+\d{1,2}\s*h\s*\d{0,2}\s*(?:[àa]|jusqu)/i.test(x)) || '';
  const m = l.match(/(\d{1,2})\s*h\s*(\d{2})?(?:\s*(?:[–>-]|[àa]|jusqu.[àa])\s*(\d{1,2})\s*h\s*(\d{2})?)?/i);
  if (!m || +m[1] > 23 || (m[3] && +m[3] > 23)) return null;
  return { h: +m[1], mi: +(m[2] || 0), ...(m[3] ? { fh: +m[3], fmi: +(m[4] || 0) } : {}) };
}
const finApres = (start, hr) => { if (hr?.fh == null) return null; const d = new Date(start); const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d).split('-').map(Number);
  const fin = isoParis(p[0], p[1], p[2], hr.fh, hr.fmi); return Date.parse(fin) > Date.parse(start) ? fin : new Date(Date.parse(fin) + 864e5).toISOString(); };
const BILLETTERIE_LIEN = /^https:\/\/(?:[a-z0-9-]+\.)*(?:shotgun\.live|weezevent\.com|dice\.fm|fnacspectacles\.com|ticketmaster\.fr|seetickets\.com|billetweb\.fr|helloasso\.com|digitick\.com|eventbrite\.[a-z.]+|pass\.culture\.fr)\//i;
export function soireePanda(html, url) {
  const h = String(html || '');
  const champs = [...h.matchAll(/jet-listing-dynamic-field__content"\s*>([^<]*)</g)].map((m) => texteBrut(m[1])).filter(Boolean);
  const name = texteBrut(h.match(/<h1 class="elementor-heading-title[^"]*">([\s\S]*?)<\/h1>/)?.[1] || '');
  const date = champs.find((c) => /\b\d{1,2}(?:er)?\s+[a-zéû]+,?\s+\d{4}\b/i.test(c)) || '';
  const corps = texteBrut(h.split(/<body/i)[1] || h);
  const pratiques = corps.split(/Infos Pratiques/i)[1]?.split(/BILLETTERIE EN LIGNE|PANDA EVENTS\n/)[0] || '';
  const hr = heuresEcrites(pratiques) || heuresEcrites(corps.split(/INFORMATIONS\s*:/i)[1]?.split(/Infos Pratiques/i)[0] || '');
  if (!name || !date || !hr) return null;
  const start = dateHeureFr(date.replace(',', ''), `${hr.h}h${String(hr.mi).padStart(2, '0')}`);
  if (!start) return null;
  const venue = champs.find((c) => c !== date && !/€|gratuit|^\s*$/i.test(c)) || '';
  const prixTexte = champs.find((c) => /€|gratuit/i.test(c)) || '';
  const lieu = pratiques.split('\n').find((x) => /\b(?:06|83)\d{3}\b|98000/.test(x)) || '';
  const cp = lieu.match(/\b((?:06|83)\d{3}|98000)\s+([A-Za-zÀ-ÿ’' -]+?)\s*\.?$/);
  const ogTitre = decode(h.match(/<meta property="og:title" content="([^"]+)"/)?.[1] || '');
  const city = cp ? cp[2].trim() : (ogTitre.match(/\s[àa]\s([A-ZÀ-Ý][\wÀ-ÿ’' -]+?)\s*\|\s*Panda Events/)?.[1] || '').trim();
  const og = h.match(/<meta property="og:image" content="([^"]+)"/)?.[1] || '';
  const largeur = +(h.match(/<meta property="og:image:width" content="(\d+)"/)?.[1] || 0);
  // Lien de billetterie sans ses paramètres de suivi (« ?uhandle=…&utm_… » : pseudo de la personne qui a partagé le lien).
  const billet = ([...h.matchAll(/<a [^>]*href="(https:\/\/[^"]+)"/g)].map((m) => decode(m[1])).find((u) => BILLETTERIE_LIEN.test(u)) || '').replace(/[?#].*$/, '');
  const infos = corps.split(/INFORMATIONS\s*:/i)[1]?.split(/Infos Pratiques|\*frais de location/i)[0] || '';
  const fin = finApres(start, hr);
  const prix = prixMinEcrit(prixTexte);
  const e = {
    source: 'panda-events', name, start, ...(fin ? { end: fin } : {}), venue, city, address: cp ? lieu.replace(/^[^\w\d]+/u, '').replace(/\.$/, '').trim() : '',
    url, image: /^https:\/\//.test(og) && largeur >= 600 ? og : '', price: prix, tags: [], description: coupePropreLocal(infos, 200), affiche_du_lieu: true,
    organisateur: 'Panda Events',
    ...(billet ? { offres: [{ plateforme: new URL(billet).hostname.replace(/^www\./, ''), url: billet, ...(prix != null ? { prix } : {}) }] } : {}),
  };
  return soireeSalle(e) ? e : null;
}
const filePanda = fileSource();
export async function soireesPanda(html, url, { lire = fetchHtml, pause = 1000, max = 20, now = Date.now() } = {}) {
  const evs = [];
  for (const u of liensPanda(html)) {
    const e = await lireEnFile(filePanda, u, { lire, pause, max, analyser: soireePanda });
    if (e && Date.parse(e.start) > now - 6 * 3600e3) evs.push(e);
  }
  return evs;
}

// Office de Tourisme Métropolitain Nice Côte d'Azur (explorenicecotedazur.com, « Agenda de la semaine ») : robots.txt permet tout
// sauf l'administration, avec « Crawl-delay: 5 » (une page toutes les 5 secondes, respecté) ; mentions légales : reproduction sur
// support électronique autorisée en citant clairement la source, d'où « source_site » (affiché « Source : … » avec le lien de la
// fiche). La liste (4 pages) donne pour chaque sortie le nom, la commune, la catégorie et le thème ; seules les sorties du soir
// (concert, festival, bal, DJ, soirée dansante ou à thème, Nouvel An, réveillon) sont ouvertes ; expositions, musées, ateliers,
// sport, théâtre et classique écartés. La fiche donne l'événement en schema.org (nom, lieu, commune, image) et l'heure écrite
// (« Toutes les dates et horaires : Jeudi 31 décembre 2026, à partir de 22h. ») ; sans heure écrite, la sortie est écartée.
export const SOURCE_OT_NICE = 'Office de Tourisme Métropolitain Nice Côte d’Azur';
const CATEGORIES_SOIR = /^(?:concert|festival|bal|dj|soir[ée]e dansante|soir[ée]e [àa] th[èe]me|musique [ée]lectronique|musique de vari[ée]t[ée]|musique du monde|jazz|rock|pop|rap|hip.hop|reggae|blues|soul|funk)$/i;
const CATEGORIES_JOUR = /^(?:exposition|th[ée][âa]tre|comique|spectacle|danse|musique classique|musique sacr[ée]e|chorale|conf[ée]rence.*|lecture|atelier.*|march[ée]|comp[ée]tition sportive|ski.*|sports?.*|visite.*|d[ée]gustation|d[ée]monstration|noël|traditions|fête traditionnelle|fête foraine.*|feux d.artifice|descente aux flambeaux|cabaret|jeune public|enfants?)$/i;
const TITRE_SOIR = /\bsoir[ée]e\b|nouvel an|r[ée]veillon|saint.sylvestre|\bparty\b|\bdj\b|\bclub|\bconcert|\bfestival|\bbal\b|f[êe]te de la musique|\blive\b|techno|house|[ée]lectro/i;
const TITRE_JOUR = /\bexpo(?:sition)?\b|mus[ée]e|atelier|stage|visite|conf[ée]rence|enfants?|baby|pilates|yoga|lecture|march[ée]|ski\b|luge|grimpe|escalade|natation|calèche|cr[èe]che|patinoire|jeune public|famille|ch[œo]e?ur\b|conservatoire|lyrique|op[ée]ra/i;
/** Cartes de la liste : { url, name, ville, etiquettes }. */
export function cartesOtNice(html) {
  const out = [];
  for (const part of String(html || '').split(/<li class="wpet-block-list__offer"/).slice(1)) {
    const url = part.match(/href="(https:\/\/www\.explorenicecotedazur\.com\/evenement\/[a-z0-9-]+\/)"/)?.[1];
    const name = decoderEntitesLocal(part.match(/data-layer-wpet-offer-title="([^"]*)"/)?.[1] || '').trim();
    const ville = decoderEntitesLocal(part.match(/data-layer-wpet-offer-location="([^"]*)"/)?.[1] || '').trim();
    const etiquettes = [...part.split('iris-card__media')[0].matchAll(/<span class="content"\s*>([\s\S]*?)<\/span>/g)].map((m) => texteBrut(m[1])).filter(Boolean);
    // Période écrite sur la carte (« Le 31 déc. 2026 », « 19 juin 2026 09 mai 2027 », « 20 févr. 31 déc. 2026 » : année reprise
    // de la date suivante) : premier et dernier jour, AAAA-MM-JJ ; sert seulement à choisir les pages et les fiches à lire.
    const jours = [...part.matchAll(/iris-card__period__day"\s*>\s*(\d{1,2})[\s\S]*?iris-card__period__shortMonthName"\s*>\s*([^<\s]+)\s*<\/span>(?:\s*<span class="iris-card__period__year"\s*>\s*(\d{4}))?/g)]
      .map((m) => ({ j: +m[1], mo: MOIS_FR[sansAccentS(m[2]).toLowerCase().replace('.', '')], a: m[3] ? +m[3] : null })).filter((d) => d.mo);
    for (let i = jours.length - 2; i >= 0; i--) if (!jours[i].a) jours[i].a = jours[i + 1].a;
    const iso = (d) => (d?.a ? `${d.a}-${String(d.mo).padStart(2, '0')}-${String(d.j).padStart(2, '0')}` : '');
    if (url && name) out.push({ url, name, ville, etiquettes, du: iso(jours[0]), au: iso(jours[jours.length - 1]) });
  }
  return out;
}
const decoderEntitesLocal = (s) => String(s || '').replace(/&#0?39;|&rsquo;|&#8217;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
/** La carte annonce-t-elle une sortie du soir (et pas une sortie de journée) ? */
export function carteOtNiceSoir(c) {
  if (TITRE_JOUR.test(c.name) || c.etiquettes.some((x) => CATEGORIES_JOUR.test(x) && !CATEGORIES_SOIR.test(x)) && !c.etiquettes.some((x) => CATEGORIES_SOIR.test(x))) return false;
  if (c.etiquettes.some((x) => /^musique classique$|^musique sacr[ée]e$|^chorale$|^th[ée][âa]tre$|^comique$|^art lyrique$|^magie$|^concours.*|^produits du terroir$|^fleurs.*|^sports?.*/i.test(x))) return false;
  return c.etiquettes.some((x) => CATEGORIES_SOIR.test(x)) || TITRE_SOIR.test(c.name);
}
export function soireeOtNice(html, carte, now = Date.now()) {
  const h = String(html || '');
  let ld = null;
  for (const m of h.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) { try { const j = JSON.parse(m[1]); if (/Event$/.test([].concat(j['@type'] || []).join(' '))) { ld = j; break; } } catch { /* bloc illisible */ } }
  if (!ld) return null;
  const corps = texteBrut(h.split(/<body/i)[1] || h);
  const horaires = corps.split(/Toutes les dates et horaires\n/).slice(-1)[0]?.split(/\nTarifs\n|\nÀ télécharger|\nPlan d.accès/)[0] || '';
  const start = horaires.split('\n').map((l) => dateHeureFr(l)).find((s) => s && Date.parse(s) > now - 6 * 3600e3);
  if (!start) return null;
  const tarifs = corps.split(/\nTarifs\n/).slice(-1)[0]?.split(/\nÀ télécharger|\nPlan d.accès|\nFAQ/)[0] || '';
  const lignesT = tarifs.split('\n').map((x) => x.trim()).filter(Boolean);
  const price = lignesT.some((l) => /^(?:gratuit|entr[ée]e (?:libre|gratuite))\.?$/i.test(l)) ? 0 : prixMinEcrit(tarifs.split(/compl[ée]mentaire/i)[0]);
  const loc = ld.location || {}, adr = loc.address || {};
  const image = [].concat(ld.image || []).find((u) => /^https:\/\//.test(u)) || '';
  const fin = finApres(start, heuresEcrites(horaires)); // fin seulement si elle est écrite (« de 21h à 2h »)
  const e = {
    source: 'explorenice', name: decoderEntitesLocal(ld.name || carte.name).trim(), start, ...(fin ? { end: fin } : {}),
    venue: decoderEntitesLocal(loc.name || '').trim(), city: decoderEntitesLocal(adr.addressLocality || carte.ville || '').trim(),
    address: [adr.streetAddress, [adr.postalCode, adr.addressLocality].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    url: carte.url, image, price, tags: carte.etiquettes.slice(0, 4), description: coupePropreLocal(decoderEntitesLocal(ld.description || ''), 200),
    source_site: SOURCE_OT_NICE,
  };
  // Concert dans une église ou une chapelle (récital, chant sacré) : pas une sortie de nuit.
  if (/[ée]glise|chapelle|cath[ée]drale|basilique/i.test(e.venue)) return null;
  return soireeSalle({ ...e, description: `${e.description} ${carte.etiquettes.join(' ')}` }) || TITRE_SOIR.test(e.name) ? e : null;
}
const fileOtNice = fileSource();
const jourParis = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
/** Agenda de l'office de tourisme : pages lues dans l'ordre (la liste est triée par date de début) jusqu'à dépasser l'horizon,
 *  puis fiches des sorties du soir dont la période touche les `horizon` prochains jours. Une lecture toutes les 5 s (Crawl-delay). */
export async function soireesOtNice(html, url, { lire = fetchHtml, pause = 5000, maxPages = 10, max = 15, horizon = 35, now = Date.now() } = {}) {
  const auj = jourParis(now), fin = jourParis(now + horizon * 864e5);
  const cartes = cartesOtNice(html);
  const derniere = Math.max(1, ...[...String(html || '').matchAll(/\/page\/(\d+)\/"/g)].map((m) => +m[1]));
  const base = String(url).replace(/page\/\d+\/?$/, '').replace(/\/?$/, '/');
  for (let n = 2; n <= Math.min(derniere, maxPages); n++) {
    if (cartes.length && cartes[cartes.length - 1].du > fin) break; // la suite commence après l'horizon
    const x = await lireEnFile(fileOtNice, `${base}page/${n}/`, { lire, pause, max: maxPages + max, analyser: (t) => t });
    if (!x) break;
    cartes.push(...cartesOtNice(x));
  }
  const vues = new Set(), evs = [];
  for (const c of cartes.filter((c) => carteOtNiceSoir(c) && (!c.au || c.au >= auj) && (!c.du || c.du <= fin))) {
    if (vues.has(c.url) || vues.size >= max) continue; vues.add(c.url);
    const e = await lireEnFile(fileOtNice, c.url, { lire, pause, max: maxPages + max, analyser: (x) => soireeOtNice(x, c, now) });
    if (e) evs.push(e);
  }
  return evs;
}
/** Lecteur d'une source gratuite par son nom (config.json `sources`), ou null : collecte, essai réel et veille l'utilisent. */
export const LECTEURS_GRATUITS = { 'zenith-toulon': { soirees: soireesZenith, liens: (h) => cartesZenith(h).length }, tandem: { soirees: soireesTandem, liens: (h) => liensTandem(h).length }, telegraphe: { soirees: soireesTelegraphe, liens: (h) => liensTelegraphe(h).length }, 'panda-events': { soirees: soireesPanda, liens: (h) => liensPanda(h).length }, explorenice: { soirees: soireesOtNice, liens: (h) => cartesOtNice(h).length /* sorties listées (la 1re page n'a que les expositions en cours) */ } };

// Pages de billetterie d'une autre région (Occitanie : rubrique du site seulement, jamais sur Instagram).
// Même lecture que pour la Côte d'Azur (JSON-LD, heure réelle lue sur la page Eventbrite), sans les soirées manuelles.
export async function lirePagesSources(sources = {}, { log = console.log } = {}) {
  const all = [], vus = new Map(), nouvelles = { n: 0 };
  for (const [source, urls] of Object.entries(sources)) {
    if (!Array.isArray(urls)) continue;
    for (const url of urls) {
      try {
        const html = await fetchHtml(url, 2);
        let evs = LECTEURS_GRATUITS[source] ? await LECTEURS_GRATUITS[source].soirees(html, url) : extractEvents(html, { source, baseUrl: url });
        if (source === 'eventbrite') evs = await heuresEventbrite(evs, vus, nouvelles);
        all.push(...evs);
      } catch (err) { log(`  ${source} ${url} : ${err.message}`); }
    }
  }
  return dedupe(all);
}
