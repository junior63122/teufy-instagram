// IndexNow (Bing Webmaster Tools, 24/12/2026 : « Avoid IndexNow Batch Mode to prevent excessive server load ») : avant, les 3 300
// pages du sitemap partaient en un seul lot à chaque publication du site, alors que la plupart n'avaient pas changé (seul le menu,
// avec ses compteurs, bouge sur toutes les pages). Maintenant : seules les pages dont le contenu a vraiment changé (titre, description,
// adresse canonique, contenu principal), les nouvelles et les pages retirées du sitemap sont signalées, en petits lots.
import { createHash } from 'node:crypto';

export const TAILLE_LOT = 100; // URL par requête
export const MAX_PAR_PASSAGE = 500; // le reste part au passage suivant (les empreintes non envoyées ne sont pas enregistrées)

/** Empreinte du contenu utile d'une page (le menu, ses compteurs et les scripts ne comptent pas). */
export function empreinte(html = '') {
  const h = String(html);
  const titre = (h.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
  const desc = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  const canon = (h.match(/<link rel="canonical" href="([^"]*)"/) || [])[1] || '';
  const robots = (h.match(/<meta name="robots" content="([^"]*)"/) || [])[1] || '';
  let corps = (h.match(/<main[\s\S]*<\/main>/) || [])[0];
  if (!corps) corps = h.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<nav[\s\S]*?<\/nav>/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  corps = corps.replace(/<small class="nb-nav"[^>]*>[\s\S]*?<\/small>/g, '').replace(/\sdata-fins="[^"]*"/g, '');
  return createHash('sha1').update([titre, desc, canon, robots, corps].join('\n')).digest('hex').slice(0, 16);
}

/** Pages à signaler : nouvelles, changées, ou retirées du sitemap ; au plus `max`. */
export function urlsAEnvoyer({ urls = [], empreintes = {}, ancien = {}, max = MAX_PAR_PASSAGE } = {}) {
  const changees = urls.filter((u) => empreintes[u] && ancien[u] !== empreintes[u]);
  const presentes = new Set(urls);
  const retirees = Object.keys(ancien).filter((u) => !presentes.has(u));
  return [...changees, ...retirees].slice(0, max);
}

/** Nouvel état : empreintes des pages envoyées (ou inchangées) ; une page retirée et signalée sort de l'état. */
export function nouvelEtat({ urls = [], empreintes = {}, ancien = {}, envoyees = [] } = {}) {
  const ok = new Set(envoyees), presentes = new Set(urls), etat = {};
  for (const u of urls) { if (!empreintes[u]) continue; if (ok.has(u) || ancien[u] === empreintes[u]) etat[u] = empreintes[u]; else if (ancien[u]) etat[u] = ancien[u]; }
  for (const u of Object.keys(ancien)) if (!(u in etat) && !presentes.has(u) && !ok.has(u)) etat[u] = ancien[u]; // retirée, pas encore signalée
  return etat;
}

export const lots = (liste, taille = TAILLE_LOT) => { const r = []; for (let i = 0; i < liste.length; i += taille) r.push(liste.slice(i, i + taille)); return r; };

/** Chemin du fichier HTML d'une URL du site (https://teufyparty.com/en/agenda/ → en/agenda/index.html). */
export const fichierDeUrl = (u) => { const p = decodeURIComponent(new URL(u).pathname).replace(/^\/+/, ''); return p === '' ? 'index.html' : p.endsWith('/') ? `${p}index.html` : p; };
