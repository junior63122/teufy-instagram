// Dates en heure de Paris (fuseau de la Côte d'Azur), sans dépendance externe.
const TZ = 'Europe/Paris';

function parts(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return p;
}

// Instant UTC correspondant à une date/heure locale de Paris.
export function parisToUtc(y, m, d, h = 0, min = 0) {
  const guess = Date.UTC(y, m - 1, d, h, min);
  const p = parts(new Date(guess));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return new Date(guess - (asUtc - guess));
}

// Date lue dans une source (IA, JSON-LD, saisie) : une heure SANS fuseau est l'heure de Paris, jamais celle du serveur
// (en UTC sur GitHub : une soirée annoncée « 2026-11-21T23:00:00 » passait à minuit, une à 0 h 30 changeait de nuit).
// dateSeule 'minuit' : une date sans heure devient 23h59 à Paris (convention des billetteries, affichée « minuit ») au
// lieu de 1 h du matin le lendemain (minuit UTC), qui la rangeait dans la nuit de la veille.
/** Date donnée sans heure par la source : « 2026-12-12 », ou minuit UTC pile (« 2026-12-12T00:00:00Z », bouche-trou de la
 *  recherche web : 1 h du matin à Paris, jamais une vraie heure d'ouverture). */
export const heureAbsente = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(?:[T ]00:00(?::00(?:\.0+)?)?(?:Z|[+-]00:?00))?$/i.test(v.trim());

export function dateParis(v, { dateSeule = null } = {}) {
  if (v == null || v === '') return new Date(NaN);
  if (typeof v !== 'string') return new Date(v);
  const t = v.trim();
  // Panel tour 18 (Xmas Electro « 01h00 ») : la recherche web écrit parfois une date sans heure « 2026-12-12T00:00:00Z » ;
  // avec dateSeule, c'est une date seule (23h59 à Paris), jamais 1 h du matin.
  if (dateSeule === 'minuit' && heureAbsente(t)) { const d = t.match(/^(\d{4})-(\d{2})-(\d{2})/); return parisToUtc(+d[1], +d[2], +d[3], 23, 59); }
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(t)) return new Date(t);
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);
  if (m) return parisToUtc(+m[1], +m[2], +m[3], +m[4], +m[5]);
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m && dateSeule === 'minuit') return parisToUtc(+m[1], +m[2], +m[3], 23, 59);
  return new Date(t);
}

// Lundi 00:00 (Paris) de la semaine contenant `now`.
export function mondayOf(now = new Date()) {
  const p = parts(now);
  const dow = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
  const local = new Date(Date.UTC(+p.year, +p.month - 1, +p.day - (dow - 1)));
  return parisToUtc(local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate());
}

// Fenêtre couvrant les jours ISO donnés (1 = lundi … 7 ou 0 = dimanche).
// La nuit déborde jusqu'à 6 h le lendemain du dernier jour.
export function windowFor(jours, now = new Date()) {
  const iso = jours.map((j) => (j === 0 ? 7 : j));
  const lo = Math.min(...iso), hi = Math.max(...iso);
  const mon = mondayOf(now);
  const p = parts(mon);
  const base = (offset, h) => {
    const local = new Date(Date.UTC(+p.year, +p.month - 1, +p.day + offset));
    return parisToUtc(local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate(), h);
  };
  return { from: base(lo - 1, 6), to: base(hi, 6) };
}

const fmt = (opts) => new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, ...opts });
// Une soirée qui commence avant 5 h appartient à la nuit de la veille (00h30 dim. → « Sam ») ; un after à 5 h est du jour même.
const nuit = (d) => new Date(new Date(d).getTime() - 5 * 3600e3);
export const jourCourt = (d) => cap(fmt({ weekday: 'short' }).format(nuit(d)).replace('.', ''));
export const jourLong = (d) => cap(fmt({ weekday: 'long' }).format(nuit(d)));
export const jourNum = (d) => fmt({ day: 'numeric' }).format(nuit(d));
export const moisCourt = (d) => fmt({ month: 'short' }).format(nuit(d)).replace('.', '');
export const heure = (d) => { const x = fmt({ hour: '2-digit', minute: '2-digit' }).format(new Date(d)).replace(':', 'h'); return x === '23h59' ? 'minuit' : x; }; // 23h59 = minuit (convention des billetteries)
// 26/12/2026 (carrousel du 25/12 : « minuit » affiché pour une soirée sans heure, lue à 23 h 59 sur un agenda) : jamais d'heure inventée.
// 28/12/2026 (comité, avis simulés : LE CRIME TICKETS HIGH CLUB écrit « minuit » alors que la fiche n'a pas d'heure, lue à 23 h 59) :
// 23 h 59 sans marque « heure inconnue » est aussi l'heure bouche-trou d'une date sans heure ; « minuit » seulement si la fiche l'écrit.
// 31/12/2026 (contrôle du soir : « Girls Night Bringue · 00h00 », « DJ Dixon Hill · 00h00 », « Dernière soirée avant fermeture ·
// 00h00 » dans le post du jour, aucune heure sur les sources) : 00 h 00 est aussi l'heure bouche-trou d'une date lue sans heure
// dans un post Instagram, une page Facebook ou un agrégateur (sources-auto). Elle n'est affichée que si la fiche l'écrit ; une
// billetterie (heure exacte de l'API) garde son 00h00.
const sansHeureFiable = (e) => e?.source === 'source-auto' || e?.via_veille === true || /instagram|facebook/i.test(String(e?.source_site || ''));
const MINUIT_ECRIT = /\bminuit\b|\b0?0h(?:00)?\b|\b0?0:00\b|\b23[h:]59\b|\bmidnight\b/i;
export const heureSi = (e) => { if (e?.heure_inconnue === true || e?.heureInconnue) return ''; const h = heure(e.start);
  const ecrit = MINUIT_ECRIT.test(`${e.name || ''} ${e.description || ''}`);
  if (h === 'minuit' && !ecrit) return '';
  return h === '00h00' && sansHeureFiable(e) && !ecrit ? '' : h; };
export const dateLongue = (d) => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d));
export const isoLocal = (d) => { const p = parts(new Date(d)); return `${p.year}-${p.month}-${p.day}`; };

export function plage(from, to) {
  const last = new Date(to.getTime() - 7 * 3600e3); // la veille au soir
  const a = fmt({ day: 'numeric' }).format(from);
  const b = fmt({ day: 'numeric', month: 'long' }).format(last);
  return fmt({ month: 'short' }).format(from) === fmt({ month: 'short' }).format(last) ? `du ${a} au ${b}` : `du ${a} ${fmt({ month: 'long' }).format(from)} au ${b}`;
}

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// Jour ISO (1 = lundi … 7 = dimanche) et rang de ce jour dans le mois (1er, 2e… lundi du mois).
export function slotOfDay(now = new Date()) {
  const p = parts(now);
  const dow = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
  return { jour: dow, rang: Math.ceil(+p.day / 7), date: `${p.year}-${p.month}-${p.day}` };
}

// Toutes les dates du mois de `now` (midi heure de Paris).
export function daysOfMonth(now = new Date()) {
  const p = parts(now);
  const out = [];
  for (let d = 1; d <= 31; d++) {
    const t = parisToUtc(+p.year, +p.month, d, 12);
    if (parts(t).month !== p.month) break;
    out.push(t);
  }
  return out;
}

// Fenêtre glissante : de `now` + a jours à `now` + b jours.
export function rolling(now, a, b) {
  return { from: new Date(now.getTime() + a * 86400e3), to: new Date(now.getTime() + b * 86400e3) };
}

/** Minutes UTC écoulées depuis minuit (heure de Paris) du jour de Paris en cours : à 0 h 26 à Paris (23 h 26 UTC la veille),
 *  donne -34 ; à 18 h 10 à Paris en hiver, 1030 (17 h 10 UTC). Sert à comparer avec une heure prévue en UTC du même jour. */
export function minutesUtcJourParis(d) {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d).split(':').map(Number);
  const local = h * 60 + m, utc = d.getUTCHours() * 60 + d.getUTCMinutes();
  const decalage = ((local - utc) % 1440 + 1440) % 1440;
  return local - decalage;
}
