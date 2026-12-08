// Reels « Guide » (12/11/2026, idée du directeur : « où manger à Cannes après la boîte », « où sont les meilleurs
// afters ») : uniquement de VRAIES adresses avec leurs horaires publiés (OpenStreetMap, fiches des clubs, soirées
// annoncées). Rien n'est inventé : sans au moins 3 adresses vérifiées pour une ville, pas de reel Guide.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireHoraires } from './horaires.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f, d) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return d; } };
const sa = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const VILLES = ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Toulon', 'Juan-les-Pins', 'Saint-Tropez', 'Fréjus', 'Menton', 'Hyères'];

// « Après la boîte » (18/11/2026, directeur : « une boîte ferme à 5 h, les gens cherchent à manger entre minuit et 7 h ;
// vérifie la cohérence avant de poster ») : une adresse n'entre dans le guide « Où manger après la boîte » que si elle est
// vraiment ouverte au cœur de la nuit : ouverte jusqu'à 2 h du matin ou plus tard (ou 24 h/24), ou boulangerie qui ouvre
// entre 3 h 30 et 6 h. Une fermeture après 8 h du matin (« 19h30–11h30 ») est presque toujours une erreur de saisie : écartée.
// Un restaurant qui ferme à 23 h ou à minuit n'y a pas sa place.
export function ouvertApresBoite(horaires, categorie = '') {
  const H = lireHoraires(horaires);
  if (!H) return false;
  return H.plages.some((p) => (p.de === '00:00' && p.a >= '23:59') || (p.a <= p.de && p.a >= '02:00' && p.a <= '08:00') || (/boulang|bakery/i.test(categorie) && p.de >= '03:30' && p.de <= '06:00'));
}
/** Le grand chiffre d'une fiche : heure de fermeture dans la nuit (« 3h », « 2h30 »), heure d'ouverture d'une boulangerie, « 24h » (ouvert jour et nuit). */
export function heureCle(horaires, categorie = '') {
  const P = lireHoraires(horaires)?.plages || [];
  const f = (x) => { const [h, m] = x.split(':'); return `${+h}h${m === '00' ? '' : m}`; };
  if (P.some((p) => p.de === '00:00' && p.a >= '23:59')) return '24h';
  if (/boulang|bakery/i.test(categorie)) { const o = P.map((p) => p.de).filter((d) => d >= '03:30' && d <= '06:00').sort()[0]; if (o) return f(o); }
  const n = P.filter((p) => p.a <= p.de && p.a <= '08:00').map((p) => p.a).sort().at(-1);
  return n ? f(n) : '';
}
/** Heure de fermeture la plus tardive dans la nuit (pour classer : les plus tardifs d'abord). */
const fermeTard = (horaires) => Math.max(0, ...(lireHoraires(horaires)?.plages || []).filter((p) => p.a <= p.de).map((p) => +p.a.slice(0, 2)));

/** Adresses par thème et par ville, à partir des données du site. */
// Noms et lieux tels que la billetterie les écrit (03/12/2026 : « K-NET – AFTER @ L'Antre – 22 bis rue Benoît Bunico – 06300
// Vieux-Nice » publié tel quel, quatre fois) : le mot « after » est déjà dans l'étiquette, l'adresse complète est sur le site.
export const nomAfter = (n = '') => String(n).replace(/\s*@.*$/, '').replace(/\s*\(after\)/gi, '').replace(/\s*[–-]\s*after(\s*party)?\s*$/i, '').trim() || String(n);
export const lieuCourt = (v = '') => String(v || '').replace(/\s+[–-]\s+\d.*$/, '').trim();
export function adressesGuide({ now = new Date(), tard = lire('contenus/nuit-tardive.json', { lieux: [] }).lieux || [], lieux = lire('contenus/lieux-nuit.json', { lieux: [] }).lieux || [], soirees = lire('evenements-web.json', {}).evenements || [] } = {}) {
  const out = { manger: {}, after: {} };
  const ajoute = (theme, ville, x) => { if (!ville || horsSaison({ nom: x.nom, ville }, now)) return; const v = VILLES.find((n) => sa(n) === sa(ville)) || ville; const l = (out[theme][v] ||= []); if (!l.some((y) => sa(y.nom) === sa(x.nom))) l.push(x); };
  for (const l of tard.filter((x) => /^https?:\/\//.test(x.source || '') && x.horaires && (x.type === 'after' || ouvertApresBoite(x.horaires, x.categorie)))) ajoute(l.type === 'after' ? 'after' : 'manger', l.ville, { nom: l.nom, quoi: l.categorie || '', horaires: l.horaires, source: l.source, adresse: String(l.adresse || '').split(',')[0].trim(), photo: l.photo || '', cuisine: l.cuisine || '' });
  for (const l of lieux) {
    const H = lireHoraires(l.details?.horaires);
    const src = (l.details?.sources || [])[0] || l.details?.source || l.site || '';
    if (/^https?:\/\//.test(src) && (H?.plages || []).some((p) => p.a >= '06:00' && p.a < '12:00')) ajoute('after', l.ville, { nom: l.nom, quoi: l.type === 'club' ? 'Club' : 'Bar', horaires: l.details.horaires, source: src });
  }
  const t = now.getTime();
  for (const e of soirees) {
    const d = Date.parse(e.start);
    if (!(d > t && d < t + 10 * 864e5) || !/^https?:\/\//.test(e.url || '') || /annul|report|cancel/i.test(`${e.name} ${e.status || ''}`)) continue; // soirée sourcée, ni annulée ni reportée
    const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(new Date(d));
    if ((h >= 4 && h < 8) || /\bafter\b|afterparty/i.test(e.name || '')) { // 9 h = brunch, pas un after
      const jour = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d));
      ajoute('after', e.city, { nom: nomAfter(e.name), lieu: lieuCourt(e.venue), quoi: 'Soirée after', horaires: `${jour}, dès ${h} h`, source: e.url || '', quand: d });
    }
  }
  for (const v of Object.values(out.after)) v.sort((a, b) => (a.quand || Infinity) - (b.quand || Infinity));
  for (const v of Object.values(out.manger)) v.sort((a, b) => fermeTard(b.horaires) - fermeTard(a.horaires));
  return out;
}

// Saisons (08/12/2026 : guide de Saint-Tropez publié le 7/12 avec Gaïo et L'Opéra, fermés l'hiver) : contenus/saisons-nuit.json.
const mmjjDe = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit' }).format(now).replace('/', '-');
const dans = (m, de, a) => (de <= a ? m >= de && m <= a : m >= de || m <= a);
export function horsSaison({ nom = '', ville = '' } = {}, now = new Date(), S = lire('contenus/saisons-nuit.json', {})) {
  const m = mmjjDe(now);
  const v = Object.entries(S.villes || {}).find(([n]) => sa(n) === sa(ville));
  if (v && !dans(m, v[1].de, v[1].a)) return true;
  const l = (S.lieux || []).find((x) => sa(x.nom).replace(/[^a-z0-9]/g, '') === sa(nom).replace(/[^a-z0-9]/g, '') && (!x.ville || sa(x.ville) === sa(ville)));
  return !!(l && !dans(m, l.de, l.a));
}

/** Le guide à écrire : thème et ville les moins faits récemment, avec au moins 3 adresses. */
export function choisirGuide({ deja = [], ...opts } = {}) {
  const A = adressesGuide(opts);
  const options = [];
  for (const theme of ['manger', 'after']) for (const [ville, l] of Object.entries(A[theme])) if (l.length >= 3) options.push({ theme, ville, lieux: l.slice(0, 6), fait: deja.filter((x) => x === `${theme}|${ville}`).length });
  if (!options.length) return null;
  const poids = (o) => o.fait * 100 - o.lieux.length - (['Nice', 'Cannes', 'Monaco'].includes(o.ville) ? 3 : 0);
  return options.sort((a, b) => poids(a) - poids(b))[0];
}
