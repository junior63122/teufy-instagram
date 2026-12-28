// Légendes Instagram. Écrites pour sonner comme un vrai community manager :
// phrases courtes, peu d'emojis, pas de tirets cadratins, peu de hashtags.
// Chaque formulation est choisie par le sélecteur d'apprentissage (`ch.pick`) :
// les versions qui font le plus réagir reviennent plus souvent.
// L'app Teufy n'est pas encore sortie : on pousse à s'abonner au compte, pas à télécharger.
import { comptesConfirmes } from './comptes.mjs';
import { jourCourt, jourNum, moisCourt, heure, heureSi, plage } from './dates.mjs';
import { styleLabel, sansStyleNonVerifie, vueStyles } from './genres.mjs';
import { prixFiche, sansFait } from './legende-sourcee.mjs';

// Tirage déterministe : même date → même texte (aperçu = publication réelle).
export function rng(seedStr) {
  let h = 2166136261;
  for (const c of seedStr) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
export const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

import { TENDANCES, tendancesAuto, scoreHashtag } from './tendances.mjs';

// 5 hashtags maximum (règle Instagram depuis décembre 2025) : #TeufyParty + 2 locaux + 2 du style.
// Le choix suit ce qui a marché sur le compte (apprentissage) et les tendances des autres comptes.
const PERTINENT = /nice|cannes|monaco|antibes|azur|riviera|techno|house|club|night|soir|teuf|rave|party|afro|shatta|amapiano/i;
/** Villes des soirées, de la plus représentée à la moins représentée (à égalité, dans l'ordre des soirées). */
export const villesParNombre = (events = []) => {
  const n = new Map();
  for (const e of events) if (e?.city) n.set(e.city, (n.get(e.city) || 0) + 1);
  return [...n.keys()].sort((a, b) => n.get(b) - n.get(a));
};
/** « Nice, Cannes et Monaco » ; au-delà de 4 villes, les 4 premières puis « et ailleurs sur la Côte ». */
export const listeVilles = (villes = []) => villes.length > 4 ? `${villes.slice(0, 4).join(', ')} et ailleurs sur la Côte` : villes.join(', ').replace(/, ([^,]*)$/, ' et $1');

export function hashtags(ch, genre = 'general', { events = [], sansLieux = false } = {}) {
  const H = TENDANCES.hashtags_candidats;
  const max = TENDANCES.regles_instagram.hashtags_max;
  // Hashtag d'un établissement précis (#nayaclub…) : seulement quand ses soirées sont montrées, jamais sur un débat.
  const deLieu = (t) => /club|bar|beach|plage/.test(t.replace(/nightclub|clubbing|clubnight|nightlife/g, ''));
  const tendance = Object.keys(tendancesAuto().hashtags || {}).filter((t) => PERTINENT.test(t) && t !== H.marque.toLowerCase() && !(sansLieux && deLieu(t)));
  // 17/12/2026 (comité, post « Les soirées à moins de 10 € » du 17/12) : #nouvelancotedazur sur un post sans soirée du Nouvel An.
  // Un hashtag du Nouvel An seulement si une soirée montrée est la nuit du 31 décembre.
  const nuit31 = events.some((e) => /-12-31T|-01-01T0[0-5]/.test(String(e.start || e.debut || '')));
  const horsSujet = (t) => !nuit31 && /nouvelan|newyear|reveillon|nye|saintsylvestre/i.test(t);
  const local = [...new Set([...H.local, ...tendance.filter((t) => /nice|cannes|monaco|antibes|azur|riviera/.test(t))])].filter((t) => !horsSujet(t));
  const style = [...new Set([...(H[genre] || H.general), ...tendance.filter((t) => !local.includes(t))])].filter((t) => !horsSujet(t));
  // Pertinence avant tout : hashtags locaux des villes des soirées montrées, et styles réellement à l'affiche.
  const sl = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const villes = [...new Set(events.map((e) => sl(e.city)).filter(Boolean))];
  // 27/12/2026 (comité, « 8 sorties qu'on valide », refusé 36 fois) : #dancehall sur des soirées de la recherche web dont les
  // étiquettes (écrites par l'IA de recherche) ne sont pas sur la fiche. Seuls les styles de la fiche comptent (vueStyles).
  const styles = [...new Set(events.flatMap((e) => (vueStyles(e).tags || []).map(sl)).filter(Boolean))];
  // 28/12/2026 : #tekno passait sans aucune soirée tekno sur sa fiche (vu par la vérification sans IA, src/legende-sourcee.mjs).
  const styleTenu = (t) => !/afro|shatta|amapiano|dancehall|afrobeat|house|techno|tekno|trance|disco|reggaeton|latino|hiphop|rave/.test(t) || styles.some((x) => t.includes(x.slice(0, 5)) || x.includes(t.slice(1, 6)));
  // 21/12/2026 : un hashtag local porteur d'un style (#technocotedazur) passe aussi par le filtre des styles.
  // 27/12/2026 : des soirées montrées sans aucun style sur leur fiche ne donnent plus aucun hashtag de style (#shatta, #technonice) ;
  // le filtre ne s'efface que pour un post sans soirée (débat, appel aux organisateurs).
  const filtre = styles.length > 0 || events.length > 0;
  const localOk = (villes.length ? local.filter((t) => villes.some((v) => t.includes(v.slice(0, 5))) || /cotedazur|frenchriviera|riviera|nightlifecotedazur/.test(t)) : local).filter((t) => !filtre || styleTenu(t));
  const styleOk = filtre ? style.filter(styleTenu) : style;
  const l = ch.pickMany(`hashtags-local`, localOk.length >= 2 ? localOk : local.filter((t) => !filtre || styleTenu(t)), 2, scoreHashtag);
  // 21/12/2026 (comité, « 8 soirées à ne pas rater ») : quand trop peu de hashtags passaient le filtre des styles, le repli
  // reprenait toute la liste, styles absents compris (#dancehall sans aucune soirée dancehall). Le repli complète maintenant
  // avec les hashtags généraux, jamais avec un style qui n'est pas à l'affiche.
  // 28/12/2026 (comité, avis simulés : « #toulonbynight renvoie à une ville absente du post ») : un hashtag de ville ne passe que si
  // une soirée montrée est dans cette ville.
  const VILLES_H = ['nice', 'cannes', 'monaco', 'antibes', 'toulon', 'menton', 'frejus', 'marseille', 'juan', 'hyeres', 'sainttropez', 'saintraphael', 'grasse'];
  const villeTenue = (t) => !events.length || !VILLES_H.some((v) => sl(t).includes(v)) || villes.some((v) => VILLES_H.some((x) => sl(t).includes(x) && v.includes(x)));
  const repli = [...new Set([...styleOk, ...H.general.filter((t) => !horsSujet(t))])].filter(villeTenue);
  const g = ch.pickMany(`hashtags-${genre}`, (styleOk.filter(villeTenue).length >= max - 3 ? styleOk.filter(villeTenue) : repli).filter((t) => !l.includes(t)), max - 3, scoreHashtag);
  return [H.marque, ...l, ...g].slice(0, max).join(' ');
}

/** Phrase qui donne un prix « sur place » / « à l'entrée » (décision du comité du 19/12/2026) : retirée de l'accroche du post. */
export const sansPrixSurPlace = (x) => String(x || '').split(/(?<=[.!?])\s+/).filter((p) => !(/\d\s*(?:€|euros?\b)/i.test(p) && /sur place|on site|[àa] l['’]entr[ée]e|at the door/i.test(p))).join(' ').trim();
// 27/12/2026 (comité, « 8 sorties qu'on valide », refusé 36 fois de suite) : l'accroche écrite par la recherche web venait d'une
// autre fiche de la même soirée, fusionnée ensuite (« réveillon géant sur la Promenade des Anglais avec 2 salles », « face à la mer
// au Twiga ») ; la fiche que le comité lit ne le dit pas, et la révision ne pouvait rien corriger. Une accroche n'est reprise que si
// chacun de ses mots porteurs est écrit sur la fiche (nom, lieu, ville, artistes, organisateur, description) : sinon rien.
const MOTS_VIDES = new Set(['avec', 'pour', 'dans', 'sans', 'chez', 'sous', 'plus', 'tout', 'toute', 'tous', 'toutes', 'cette', 'celle', 'ceux', 'leur', 'leurs', 'notre', 'votre', 'entre', 'depuis', 'apres', 'avant', 'aussi', 'encore', 'comme', 'mais', 'donc', 'elle', 'elles', 'nous', 'vous', 'soiree', 'soirees', 'nuit', 'nuits', 'grande', 'grand', 'bonne', 'belle', 'ambiance']);
const sansAccents = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function accrocheSourcee(texte, e = {}) {
  const t = String(texte || '').trim(); if (!t) return false;
  const fiche = ` ${sansAccents([e.name, e.venue, e.city, e.organisateur, e.address, ...(e.artistes || []), e.description].filter(Boolean).join(' ')).replace(/[^a-z0-9]+/g, ' ')} `;
  const mots = sansAccents(t).replace(/[^a-z0-9]+/g, ' ').split(' ').filter((m) => m.length >= 4 && !MOTS_VIDES.has(m) && !/^\d+$/.test(m));
  return mots.every((m) => fiche.includes(` ${m.slice(0, Math.min(m.length, 5))}`));
}
// Une ligne d'info par soirée : date, nom, styles, lieu, prix.
const ligne = (e, avecMois = false) => {
  const sa = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const lieu = [e.venue, e.city && !sa(e.venue).includes(sa(e.city).split(/[\s-]/)[0]) ? e.city : ''].filter(Boolean).join(', '); // jamais « Glass Club Cannes, Cannes »
  const style = styleLabel(e);
  // 28/12/2026 (comité, avis simulés : « 25 € » pour une fiche « Ticket 20/25€ », « minuit » pour une heure bouche-trou 23 h 59) :
  // prix et heure écrits par src/legende-sourcee.mjs, depuis la fiche, sans arrondi ni heure supposée.
  const p = prixFiche(e) ? ` · ${prixFiche(e)}` : '';
  // Accroche qui donne envie + comptes de l'organisateur et du lieu (tagués, ils sont prévenus).
  const tags = comptesConfirmes(e).slice(0, 2).map((h) => `@${h}`).join(' '); // comptes vérifiés seulement, jamais deux fois le même
  // 10/12/2026 (directeur : « n'invente jamais de données ») : l'accroche écrite par la recherche web n'est reprise que si la fiche a été lue.
  // Décision du comité du 19/12/2026 (« prix-sur-place ») : jamais un prix « sur place » dans la légende, seulement sur la fiche du site.
  const plus = [accrocheSourcee(e.accroche, e) ? sansPrixSurPlace(sansStyleNonVerifie(String(e.accroche || '').replace(/\b23[h:]59\b/g, 'minuit'), e)) : '', tags].filter(Boolean).join(' ');
  return `→ ${jourCourt(e.start)} ${jourNum(e.start)}${avecMois ? ` ${moisCourt(e.start)}` : ''} · ${e.name}${style ? ` (${style})` : ''}${lieu ? ` · ${lieu}` : ''}${heureSi(e) ? ` · ${heureSi(e)}` : ''}${p}${plus ? `\n   ${plus}` : ''}`;
};
// Le mois n'est ajouté que si les dates s'étalent sur plus de 9 jours.
const liste = (events, n = 12) => {
  const t = events.map((e) => Date.parse(e.start));
  const avecMois = Math.max(...t) - Math.min(...t) > 9 * 86400e3;
  return events.slice(0, n).map((e) => ligne(e, avecMois)).join('\n');
};

// Renvoi vers le site (le domaine écrit en clair : les liens ne sont pas cliquables dans une légende Instagram).
const SITE = [
  '🔎 Toutes les soirées de la Côte, par ville, style et prix : teufyparty.com',
  '🔎 L\'agenda complet, jour par jour : teufyparty.com',
  '🔎 Tu cherches autre chose ? Toutes les soirées sont sur teufyparty.com',
  // 28/12/2026 : « Ce soir, ce week-end, gratuit ou techno » retiré (comité, avis simulés : promesse de gratuité et de techno sans
  // aucune soirée gratuite ni techno dans le post).
];
const SUIVRE = [
  'Abonne-toi pour ne rien rater de ce qui se passe sur la Côte.',
  'Chaque semaine, les meilleures soirées de la Côte sont ici.',
  'Suis le compte : chaque semaine, les soirées à ne pas rater.',
  'Envoie-le à ceux avec qui tu sors.',
];

// --- Les incontournables de la semaine ------------------------------------

// 21/12/2026 (comité du 20/12, post « 8 soirées à ne pas rater ») : une accroche proposée par l'analyse hebdomadaire
// (contenus/tendances.json intros_ajoutees) disait « Une tenue. Trois soirées. Un seul samedi. De Nice à Monaco » sur un
// carrousel de 7 soirées, surtout le jeudi 31, à Beaulieu, Biot, Monaco et Cannes : refusée par le comité. Une accroche
// ajoutée n'est gardée que si ce qu'elle affirme colle aux soirées du post : nombre de soirées, « 1, 2 ou 3 », villes citées,
// jour de la semaine cité, avant ou après Noël.
const NOMBRES_MOTS = { deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };
const VILLES_ACCROCHE = ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Toulon', 'Menton', 'Fréjus', 'Saint-Raphaël', 'Saint-Tropez', 'Juan-les-Pins', 'Marseille', 'Hyères', 'Grasse', 'Beaulieu'];
const JOURS_ACCROCHE = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const sansAccent = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Nuit d'une soirée (un début avant 6 h compte pour la veille), à Paris : { jour 0-6, mois 1-12, date 1-31 }. */
const nuitDe = (d) => { const t = new Date(Date.parse(d) - 6 * 3600e3); if (Number.isNaN(t.getTime())) return null;
  const f = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'numeric' }).formatToParts(t).map((x) => [x.type, x.value]));
  return { jour: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(f.weekday), mois: Number(f.month), date: Number(f.day) }; };
export function introCoherente(t, events = []) {
  const txt = String(t || ''); const bas = sansAccent(txt); const n = events.length;
  if (!n) return true;
  for (const m of bas.matchAll(/\b(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|\d{1,2})\s+(soirees|ambiances|dates|plans|sorties|clubs)\b/g)) {
    const k = NOMBRES_MOTS[m[1]] ?? Number(m[1]); if (k !== n) return false; }
  if (/\b1, 2 ou 3\b/.test(txt) && n !== 3) return false;
  const villes = sansAccent(events.map((e) => [e.city, e.venue].filter(Boolean).join(' ')).join(' | '));
  for (const v of VILLES_ACCROCHE) if (new RegExp(`(^|[^a-z])${sansAccent(v).replace(/-/g, '[- ]')}([^a-z]|$)`).test(bas) && !villes.includes(sansAccent(v))) return false;
  const nuits = events.map((e) => nuitDe(e.start || e.debut)).filter(Boolean);
  if (nuits.length) {
    for (const [i, j] of JOURS_ACCROCHE.entries()) if (new RegExp(`\\b${j}s?\\b`).test(bas) && !nuits.some((x) => x.jour === i)) return false;
    const avantNoel = (x) => x.mois < 12 || (x.mois === 12 && x.date < 25);
    if (/avant noel/.test(bas) && !nuits.every(avantNoel)) return false;
    if (/(noel est passe|apres noel|entre noel et|entre la buche et)/.test(bas) && nuits.some(avantNoel)) return false;
  }
  return true;
}

export function captionIncontournables({ variante, events, from, to, ch, r, periode, theme }) {
  const tekno = variante === 'tekno';
  const techno = variante === 'techno' || tekno;
  // Période réelle des soirées (« cette semaine », « ce week-end », « en novembre », « du 13 au 18 novembre ») :
  // jamais « cette semaine » sur des dates du mois (12/11/2026).
  const P = periode || { cle: techno ? 'mois' : 'semaine', label: techno ? 'ce mois-ci' : 'cette semaine' };
  const Lc = P.label, Lmaj = Lc.charAt(0).toUpperCase() + Lc.slice(1);
  // 08/12/2026 : « week-end » seulement si les soirées sont bien du week-end (le carrousel du Nouvel An disait « les soirées du week-end »).
  const coherente = (t) => (P.cle === 'semaine' || !/semaine/i.test(t)) && (P.cle === 'mois' || !/\bmois\b/i.test(t)) && (P.cle === 'weekend' || !/week-end/i.test(t)) && introCoherente(t, events);
  // 27/12/2026 (comité, « 8 sorties qu'on valide ») : « 47 messages dans le groupe », « Du rooftop au club », cocktails, tenue ou
  // réservation : chiffre ou promesse qu'aucune fiche ne porte, refusés. Une intro ajoutée ne porte ni nombre au-delà d'un jour du mois
  // ni promesse sur le lieu (alcool, foule, tenue, réservation, rooftop).
  const sansPromesse = (t) => !/\b(?:3[2-9]|[4-9]\d|\d{3,})\b/.test(t) && !/rooftop|cocktail|bond[ée]|tenue correcte|r[ée]servation conseill|physio/i.test(t);
  // 28/12/2026 (comité, « Où sortir cette semaine », avis simulés : « Premier samedi de décembre », « trois endroits », « la tenue
  // c'est ton problème ») : une accroche écrite par l'IA (analyse hebdomadaire) ne porte que le ton, aucun fait. Elle est écartée
  // dès qu'elle affirme un prix, une heure, un style, un chiffre, un jour, un mois, une ville ou une promesse absents des fiches.
  const sourcee = (t) => sansFait(t, events, { periode: P });
  const ajoutees = theme ? [] : (TENDANCES.intros_ajoutees?.[variante] || []).filter((t) => coherente(t) && sansPromesse(t) && sourcee(t)); // proposées par l'analyse hebdomadaire
  const nouvelAn = theme === 'nouvel-an';
  const tenues = (l) => { const k = l.filter(sourcee); return k.length ? k : [`Plusieurs dates, plusieurs ambiances.\nVoilà nos coups de cœur ${Lc}.`]; };
  const intro = nouvelAn ? ch.pick('intro-nouvel-an', tenues([
    'Le 31, tout le monde pose la même question : on le passe où ?\nLes soirées du Nouvel An de la Côte, avec affiche, prix et horaires.',
    'Réveillon au club, en after ou en dîner-spectacle.\nLes soirées du 31 décembre sur la Côte, à envoyer au groupe pour choisir ensemble.',
    'Le Nouvel An se décide maintenant, pas le 30 au soir.\nVoilà où ça se passe le 31 sur la Côte.',
  ])) : ch.pick(`intro-${variante}`, tenues([...ajoutees, ...(tekno
    ? [
      `Édition Tekno 🔊 Hard techno, tekno, acid, tribe, psytrance : l'underground de la Côte ${Lc}.\nPas de house, pas de commercial. Que du son qui tape.`,
      `Pour ceux qui viennent pour le son, et rien d'autre.\nLa sélection underground ${Lc} : hard techno, tekno, acid, bounce.`,
      `Kicks lourds, lumières basses, jusqu'au lever du jour.\nL'underground de Nice et de la Côte ${Lc}.`,
    ]
    : techno
    ? [
      `Les incontournables techno ${Lc}.\nDes line-up solides, des lieux qui comptent, une communauté qui répond toujours présent.`,
      `Pas juste des soirées. Des nuits entières.\nLa sélection techno ${Lc} sur la Côte.`,
      `Pour ceux qui viennent pour la musique, et rien d'autre.\nVoilà où ça se passe ${Lc}.`,
    ]
    : [
      `${Lmaj}, la Côte d'Azur ne dort pas.\nNice, Cannes, Monaco… des ambiances, des styles, des vibes pour tous.`,
      `Plusieurs dates, plusieurs ambiances.\nVoilà nos coups de cœur ${Lc}.`,
      `Certaines soirées se racontent pendant des semaines.\nCelles-là en font partie.`,
      // 27/12/2026 (comité) : « shatta » et « électro » annoncés sans aucune soirée de ce style sur sa fiche.
      ...(['afro', 'house', 'shatta', 'electro'].every((st) => events.some((e) => (vueStyles(e).tags || []).some((x) => sansAccents(x).includes(st))))
        ? [`Afro, house, shatta, électro…\n${Lmaj}, il y en a pour toutes les envies.`] : []),
    ])]));
  const question = nouvelAn ? ch.pick('question-nouvel-an', ['Tu passes le Nouvel An où ?', 'Le 31, on fait laquelle ?', 'Envoie-le au groupe : c\'est laquelle pour le 31 ?']) : ch.pick(`question-${variante}`, techno
    ? ['Tu seras à laquelle ?', 'On se retrouve où ?', 'Laquelle t\'attire le plus ?']
    : [`Tu sors où ${Lc} ?`, 'Laquelle on fait ensemble ?', 'Ta préférée, c\'est laquelle ?']);
  const suivre = ch.pick('suivre', SUIVRE);
  // Mots-clés lisibles par la recherche Instagram (villes + période) et la soirée la plus attendue en premier.
  // 21/12/2026 (comité, « 8 soirées à ne pas rater ») : les 4 premières villes dans l'ordre des dates donnaient « Soirées à
  // Beaulieu-sur-Mer, Mandelieu-la-Napoule, Cannes et Monaco » sans Nice, qui avait 4 soirées sur 8. Les villes sont rangées par
  // nombre de soirées ; au-delà de 4, la liste le dit (« et ailleurs sur la Côte ») au lieu d'en taire une.
  const villes = villesParNombre(events);
  const motsCles = villes.length ? `📍 Soirées ${tekno ? 'techno underground ' : techno ? 'techno ' : ''}à ${listeVilles(villes)} ${Lc}` : '';
  // 27/12/2026 (comité) : « La plus attendue » est une promesse de popularité (note de l'IA de recherche), absente des fiches, et
  // la raison venait parfois d'une autre fiche (« gros risque de sold out ») : coup de cœur de la rédaction, raison seulement si la fiche la dit.
  const star0 = [...events].filter((e) => typeof e.buzz === 'number' && e.buzz >= 0.7).sort((a, b) => b.buzz - a.buzz)[0];
  const star = star0 && { ...star0, buzz_raison: accrocheSourcee(star0.buzz_raison, star0) ? star0.buzz_raison : '' };
  const coeur = star ? `🔥 Notre coup de cœur : ${star.name}${sansStyleNonVerifie(star.buzz_raison, star) ? `, ${sansStyleNonVerifie(star.buzz_raison, star).replace(/\.$/, '').replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase())}` : ''}.` : '';
  return clip(`${intro}\n${motsCles}\n\n${coeur ? `${coeur}\n\n` : ''}${liste(events)}\n\n${question} Enregistre le post pour ne pas oublier. ${suivre}\n\n${ch.pick('site', SITE)}\n\n${hashtags(ch, tekno ? 'techno' : variante, { events })}`);
}

// --- Appel aux organisateurs (#TeufyParty) -----------------------------------

export function captionOrgas({ quand, ch, r }) {
  const intro = ch.pick('orgas', [
    `Vous organisez une soirée ${quand} sur la Côte d'Azur ?\nPostez-la ici 👇\nDate, lieu, style : tout le monde passe par les commentaires.`,
    `Organisateurs, DJ, collectifs…\nVotre soirée ${quand}, c'est en commentaire que ça se passe 👇`,
    `Une soirée ${quand} à faire connaître ?\nDéposez-la ici, avec la date et le lieu 👇`,
  ]);
  return clip(`🪩 ${intro}\n\nEt si tu cherches où sortir, lis les commentaires… ou va sur teufyparty.com.\n\n${hashtags(ch)}`);
}

// --- Bons plans -------------------------------------------------------------

export function captionBonPlan({ variante, events, from, to, ch, r, manuel }) {
  const suivre = ch.pick('suivre', SUIVRE);
  if (manuel) {
    const fin = ch.pick('fin-bonplan', ['Partagez à ceux qui doivent savoir.', 'Enregistrez pour plus tard.', 'Envoyez ça à votre groupe.']);
    return clip(`${manuel.titre}\n\n${manuel.texte}\n\n${fin} ${suivre}\n\n${hashtags(ch)}`);
  }
  if (variante === 'a-reserver') {
    // 08/12/2026 (panel tour 7, règle du directeur : pas de fausse rareté) : plus de « vont partir vite », « sold out » ni
    // « c'est complet » ; on dit ce qui est vrai (billets en vente, dates à noter).
    const intro = ch.pick('intro-a-reserver', [
      `Bon plan : les grosses dates qui arrivent sur la Côte, billets déjà en vente.`,
      `Les dates à noter pour les prochaines semaines, avec le lien des billets sur chaque page.`,
      `À prévoir dès maintenant : les dates qu'on surveille pour les prochaines semaines.`,
    ]);
    const fin = ch.pick('fin-a-reserver', ['Envoie ça à ton groupe avant d\'oublier.', 'Enregistre le post pour t\'en souvenir.', 'Laquelle vous tente le plus ?']);
    return clip(`${intro}\n\n${liste(events)}\n\n${fin}\n\nBillets sur les pages des soirées (Shotgun, DICE, organisateurs). ${suivre}\n\n${ch.pick('site', SITE)}\n\n${hashtags(ch, "general", { events })}`);
  }
  const intro = ch.pick('intro-petits-prix', [
    `Bon plan : sortir sur la Côte sans se ruiner. Gratuit ou petit prix, ${plage(from, to)}.`,
    `Fin de mois difficile ? Voilà les soirées gratuites ou à petit prix des prochains jours.`,
    `Qui a dit que sortir sur la Côte coûtait une fortune ? Petits prix et entrées gratuites 👇`,
  ]);
  const fin = ch.pick('fin-petits-prix', ['Partagez à votre pote toujours fauché.', 'Tag la personne qui dit toujours que c\'est trop cher.', 'Vous connaissez d\'autres bons plans ? Partagez en commentaire.']);
  return clip(`${intro}\n\n${liste(events)}\n\n${fin}\n\n${suivre}\n\n${ch.pick('site', SITE)}\n\n${hashtags(ch, "general", { events })}`);
}

// --- Débat ------------------------------------------------------------------

export function captionDebat({ debat, ch, r }) {
  // Une seule consigne claire (A ou B en commentaire) + identification d'un pote : c'est ce qui fait tourner un débat
  // (commentaires et identifications = portée). 12/11/2026 : avant, deux questions différentes se contredisaient.
  const vote = debat.a && debat.b
    // « A. » / « B. » écrits en lettres (20/11/2026 : les 🅰️ 🅱️ étaient retirés avec les emojis et le lecteur ne savait
    // plus quelle option était A ou B).
    ? `\n\n${ch.pick('vote', ['Écris A ou B en commentaire', 'A ou B ? Ton camp en commentaire', 'Vote en commentaire : A ou B'])}\nA. ${debat.a}\nB. ${debat.b}\n\n${ch.pick('tag-debat', [`Tague le pote qui va répondre « ${debat.a} » sans hésiter.`, 'Tague le pote avec qui tu vas te disputer là-dessus.', 'Envoie ça à ton groupe et regarde qui répond quoi.'])}`
    : '';
  return clip(`${debat.legende}${vote}\n\n${hashtags(ch, 'general', { sansLieux: true })}`);
}

// --- Reels ------------------------------------------------------------------

export function captionReel({ variante, events, ch, r, elargi = false }) {
  const hooks = {
    weekend: ['Laquelle tu choisis ce week-end ? Réponds avec le numéro.', 'Ton week-end sur la Côte en 15 secondes. Tu vas à laquelle ?', 'Plus d\'excuse pour rester chez toi ce week-end.'],
    techno: ['Ce week-end ça tape. Ton numéro en commentaire.', 'La famille techno de la Côte, on se retrouve où ce week-end ?', 'Pour ceux qui rentrent quand le soleil se lève.'],
    'petits-prix': ['Sortir ce week-end sans exploser ton budget. Laquelle tu prends ?', 'Gratuit ou presque. Ton numéro en commentaire.', 'Le week-end des petits budgets sur la Côte.'],
  }[variante].filter((h) => !elargi || !/week-end/i.test(h));
  const hook = ch.pick(`legende-reel-${variante}`, hooks.length ? hooks : ['Laquelle tu choisis ? Ton numéro en commentaire.']);
  const cta = ch.pick('cta-reel', ['Envoie ce reel à ton crew.', 'Tag ceux qui viennent avec toi.', 'Enregistre pour ne pas oublier.']);
  const suivre = ch.pick('suivre', SUIVRE);
  return clip(`${hook}\n\n${events.map((e, i) => `${i + 1}. ${ligne(e).replace(/^→ /, '')}`).join('\n')}\n\n${cta} ${suivre}\n\n${ch.pick('site', SITE)}\n\n${hashtags(ch, variante === 'techno' ? 'techno' : 'general')}`);
}

function clip(s) { return s.length <= 2200 ? s : s.slice(0, 2190) + '…'; }

// --- Reel explicatif -----------------------------------------------------------

export function captionExplicatif({ sujet, ch, r }) {
  const fin = ch.pick('fin-explicatif', ['Enregistre-le et envoie-le à ton crew.', 'Enregistre pour plus tard. Tu connais d\'autres astuces ? Dis-le en commentaire.', 'Envoie-le à celui ou celle qui en a besoin.']);
  return clip(`${sujet.legende || sujet.titre}\n\n${sujet.points.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n\n${fin}\n\n${hashtags(ch)}`);
}

// --- Nettoyage final des légendes (20/11/2026, analyse de l'engagement) ---------------------------------------
// Constats : les posts du robot font 0,7 like pour 100 personnes touchées, contre 2 à 3 pour ceux de l'équipe ; les
// légendes du robot sont saturées d'emojis (le directeur : « ça fait IA ») et finissent par de l'autopromotion
// (« abonne-toi, l'appli arrive »), alors que le signal qui compte le plus pour Instagram est l'envoi en message privé.
// Donc : aucun emoji, et un appel à envoyer le post à ses potes quand la légende n'en a pas (l'appel à s'abonner, demandé
// par le directeur pour les promos, est gardé).
const EMOJI = /(\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{20E3}\u{200D}])/gu;
/** Textes d'un visuel (props d'une couverture, d'une story) sans emoji (directeur, 19/11/2026 : « pas d'emoji bizarre,
 *  ça fait IA ») : défense en profondeur, quel que soit l'endroit d'où vient le texte (IA, fichier, code). */
export function sansEmoji(v) {
  if (typeof v === 'string') return v.replace(EMOJI, '').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/gm, '').trim();
  if (Array.isArray(v)) return v.map(sansEmoji);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, /^(image|photo|src|fichier|video)$/.test(k) ? x : sansEmoji(x)]));
  return v;
}
export const APPEL_PARTAGE = ['Envoie-le à ceux avec qui tu sors.', 'Envoie-le au pote qui dit toujours « on verra ».', 'Envoie-le à ton binôme de soirée.'];
/** Texte écrit par l'IA (02/12/2026, post de veille « Nouvel An à [2h] l'Antre », « déc‑2026 », « serez‑les ») : crochets
 * parasites courts retirés, traits d'union insécables (U+2011) remplacés par de vrais tirets, espaces doublées resserrées. */
export function nettoyerTexteIA(texte) {
  return String(texte || '').replace(/\s*\[[^\]\n]{0,12}\]\s*/g, ' ').replace(/\u2011(?=\d)/g, ' ').replace(/\u2011/g, '-').replace(/[ \t]{2,}/g, ' ').trim();
}

// Revue du 11/12/2026 : le nom d'une soirée (« Ref Session #18 », « #AfterParty ») ajoutait des hashtags dans le texte. Les
// légendes des 26/11 et 02/12 en avaient 7 pour 5 permis par Instagram. Seul le paragraphe de hashtags garde ses « # ».
// Dans le texte, « #18 » devient « n°18 » et « #AfterParty » devient « AfterParty » : le nom reste le même.
export function sansHashtagsDansLeTexte(texte) {
  const seulementHashtags = (p) => /^\s*(?:#[\p{L}\p{N}_]+\s*)+$/u.test(p);
  return String(texte || '').split('\n\n').map((p) => seulementHashtags(p) ? p
    : p.replace(/(^|[\s(«"'’])#(\d+)(?![\p{L}\p{N}_])/gmu, '$1n°$2').replace(/(^|[\s(«"'’])#(?=[\p{L}_])/gmu, '$1')).join('\n\n');
}

export function nettoyerLegende(texte, k = 0) {
  const E = EMOJI.source;
  let t = nettoyerTexteIA(texte).replace(/ ?\n ?/g, '\n')
    .replace(new RegExp(`^[ \\t]*(?:${E})+[ \\t]*(?=\\S)`, 'gmu'), '- ') // puce emoji en début de ligne → tiret
    .replace(new RegExp(`([\\p{L}\\p{N}])[ \\t]*(?:${E})+[ \\t]+(?=\\p{Lu})`, 'gu'), '$1. ') // emoji entre deux phrases → point
    .replace(EMOJI, '');
  t = t.replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+|[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  t = sansHashtagsDansLeTexte(t);
  if (!/envoie|tague|partage|identifie|concours|règlement/i.test(t)) {
    // avant les hashtags de fin s'il y en a
    const m = t.match(/\n\n((?:#[\p{L}\p{N}_]+\s*)+)$/u);
    const appel = APPEL_PARTAGE[k % APPEL_PARTAGE.length];
    t = m ? `${t.slice(0, m.index)}\n\n${appel}${t.slice(m.index)}` : `${t}\n\n${appel}`;
  }
  return t;
}
