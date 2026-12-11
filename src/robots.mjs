// Respect des robots.txt (11/12/2026, relecture et nouvelles sources) : un robot honnête (TeufyBot) lit le robots.txt d'un site
// avant toute page, et ne lit jamais ce qu'il interdit. Règles de la RFC 9309 : groupe « TeufyBot » s'il existe, sinon « * » ;
// la règle la plus longue l'emporte, « Allow » à égalité ; jokers « * » et « $ ». robots.txt absent (404) : tout est permis ;
// robots.txt refusé (401, 403) ou en panne (5xx) : rien n'est lu (on respecte le refus, on ne contourne jamais).
import { fetchHtml } from './sources.mjs';

export const NOM_ROBOT = 'teufybot';

/** Règles qui s'appliquent à notre robot : [{ type: 'allow'|'disallow', chemin }]. */
export function reglesRobots(txt = '', ua = NOM_ROBOT) {
  const groupes = []; let courant = null, dernierUa = false;
  for (const brut of String(txt).split(/\r?\n/)) {
    const ligne = brut.replace(/#.*$/, '').trim(); if (!ligne) continue;
    const m = ligne.match(/^([a-z-]+)\s*:\s*(.*)$/i); if (!m) continue;
    const cle = m[1].toLowerCase(), val = m[2].trim();
    if (cle === 'user-agent') {
      if (!dernierUa || !courant) { courant = { agents: [], regles: [] }; groupes.push(courant); }
      courant.agents.push(val.toLowerCase()); dernierUa = true; continue;
    }
    dernierUa = false;
    if (!courant || !['allow', 'disallow'].includes(cle)) continue;
    courant.regles.push({ type: cle, chemin: val });
  }
  const nom = ua.toLowerCase();
  const pourNous = groupes.filter((g) => g.agents.some((a) => a !== '*' && a.split('/')[0] === nom));
  const choisis = pourNous.length ? pourNous : groupes.filter((g) => g.agents.includes('*'));
  return choisis.flatMap((g) => g.regles);
}

const motif = (chemin) => new RegExp(`^${chemin.split('*').map((s) => s.replace(/[.+?^{}()|[\]\\]/g, '\\$&')).join('.*')}`); // « $ » final : fin du chemin
/** Le chemin (avec sa requête) est-il permis par ce robots.txt ? */
export function robotsPermet(txt, url, ua = NOM_ROBOT) {
  let chemin; try { const u = new URL(url); chemin = `${u.pathname}${u.search}`; } catch { return false; }
  let meilleur = null;
  for (const r of reglesRobots(txt, ua)) {
    if (r.type === 'disallow' && !r.chemin) continue; // « Disallow: » vide = tout permis
    if (!motif(r.chemin).test(chemin)) continue;
    const l = r.chemin.length;
    if (!meilleur || l > meilleur.l || (l === meilleur.l && r.type === 'allow')) meilleur = { l, type: r.type };
  }
  return !meilleur || meilleur.type === 'allow';
}

/** Lecteur de robots.txt avec cache par site. `lire(url)` rend le texte ou lève une erreur portant `status` (injectable). */
export function gardienRobots({ lire = lireRobotsTxt } = {}) {
  const cache = new Map();
  return async (url) => {
    let origine; try { origine = new URL(url).origin; } catch { return { ok: false, raison: 'adresse invalide' }; }
    if (!cache.has(origine)) cache.set(origine, (async () => {
      try { return { txt: await lire(`${origine}/robots.txt`) }; }
      catch (err) {
        const s = err.status || Number(String(err.message).match(/HTTP (\d{3})/)?.[1]) || 0;
        if (s === 404 || s === 410) return { txt: '' }; // pas de robots.txt : tout est permis
        // Panne réseau (pas de réponse du site) : rien n'est lu ce passage-ci, on réessaiera (ce n'est pas un refus).
        return s ? { refus: `robots.txt inaccessible (HTTP ${s}) : lecture refusée par prudence` } : { refus: `robots.txt injoignable (${String(err.message || err).slice(0, 60)})`, panne: true };
      }
    })());
    const r = await cache.get(origine);
    if (r.refus) return { ok: false, raison: r.refus, ...(r.panne ? { panne: true } : {}) };
    return robotsPermet(r.txt, url) ? { ok: true } : { ok: false, raison: 'robots.txt interdit cette page à notre robot' };
  };
}

async function lireRobotsTxt(url) {
  try { return await fetchHtml(url, 1); }
  catch (err) { const s = Number(String(err.message).match(/HTTP (\d{3})/)?.[1]) || 0; const e = new Error(err.message); e.status = s; throw e; }
}
