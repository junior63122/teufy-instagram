// Site Teufy : agenda des soirées de la Côte d'Azur, généré chaque jour par le bot (mêmes soirées vérifiées que les posts).
//   node src/run.mjs site        → index.html (racine du dépôt, servi par GitHub Pages) + site/ + en/ it/ es/ zh/ ar/
// - Les soirées sont écrites dans la page (et en données structurées schema.org Event) : Google peut les indexer.
// - 6 langues : français à la racine, les autres dans leur dossier (balises hreflang, sitemap multilingue).
// - Les affiches sont copiées dans site/affiches/ (les liens Instagram expirent) et vérifiées par Gemini
//   (une affiche d'une autre soirée n'est pas montrée). Résultats gardés dans contenus/affiches-verifiees.json.
// - Les lieux sont placés sur la carte grâce à OpenStreetMap (cache contenus/lieux-geo.json).
// - Le JavaScript (site/app.js) gère les filtres, « Ce soir / En ce moment », la carte et les animations.
import { readFileSync, existsSync, readdirSync, rmSync, renameSync, statSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { writeFile, mkdir, copyFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genresList, isTechno, spectacleSansStyle, stylesSurFiche, sansStyleNonVerifie } from './genres.mjs';
import { LANGUES, TXT, TRAD_FIXES } from './site-langues.mjs';
import { completerDescription, longueurDesc, phrase, minuscule, DESC_MIN, DESC_MAX } from './descriptions.mjs';
import { robotsTxt, AI_TXT, tdmrep, RESERVE_DROITS, piedDroits } from './anti-scraping.mjs';
import { lireHoraires } from './horaires.mjs';
import { plageIncoherente } from './horaires-osm.mjs';
import { cssCritique, groupeCritique } from './css-critique.mjs';
import { STYLES as STYLES_MUSIQUE, PAGES_STYLES, FESTIVALS, RENDEZ_VOUS, PARTENAIRE, AMBASSADEUR, BDE, LEGAL, PAGES_LEGALES, NOMS_LEGAUX, RE_ETUDIANT, RE_FESTIVAL, SORTIES, SPOTS_DATE, FAQ } from './site-contenus.mjs';
import { VILLES_FRANCE, VILLES_OCCITANIE, villeOccitanie, fusionner, PAS_BILLETTERIE } from './recherche.mjs';
import { pasUnArtiste, lienMortConnu, datesLuesCompatibles, dateLueCompatible, afficheNouvelAn, filtrerActus, sourceActuPrecise, NETTETE_MIN, titreGenerique, titreTraduit, sansPromesse, soireeDeLActu, datesActuSoiree, sansPhrasesCreuses } from './filtre-agenda.mjs';
const nomDomaine = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
import * as LLM from './llm.mjs';
import { compteOrganisateur, comptesConfirmes, cleLieu as cleNomLieu, origineAgregateur, accueilDUnAutre } from './comptes.mjs';
import { dansZoneSite } from './sources.mjs';
import { preuveArchiveHorsZone } from './zone-source.mjs';
import { horsSaison } from './guide.mjs';
import { avantagesAffichables, adresseSure, nettoyerDetailsLieu, sourceLieuValable, actifHorsSaison, dansSaisonMmjj, saisonNuitDuLieu, joursContredits } from './lieux-regles.mjs';
import { fusionnerLieux, motsDuLieu } from './lieux-doublons.mjs';
import { lieuxSources, communeDeLAdresse, communeDuPoint } from './lieux-verite.mjs';
import { photoLieuRefusee, photoLieuValidee, photoLieuPourSoiree, photoValideeDuCompte, empreintePhoto, ecartEmpreintes, unePhotoParSoiree } from './photos-lieux.mjs';
import { sansFraisAnnexes, sourceOfficielle, texteAfficheProgramme, imagePartageInterdite, estAfterSoiree, BILLETTERIE_CONNUE, prixCitesDuTexte, sansGratuitContredit, lieuSansGratuit, estConcertAssis } from './qualite-soirees.mjs';
import { afficheAutreDate, afficheInstaDouteuse, datesDeLAffiche, texteDeLAffiche, afficheLueProgramme } from './affiches-dates.mjs';
import { organisateurDeLaSoiree, compteDuNom, creditOrganisateur, organisateurNonPrecise, lieuEnTeteDuTitre, compteVerifie, partenaireDuTitre, titreNomOfficiel } from './organisateur-texte.mjs';
import { fourchetteFiche } from './legende-sourcee.mjs';
import { imageGenerique, pagesCommunes, pageCommune } from './affiches-sources.mjs';
// Panel tour 15 (lot données) : organisateur écrit dans la soirée (« X présente », « organisé par X », « le collectif X ») ou sur son
// affiche (texte lu sans IA). Jamais à côté d'un compte Instagram qui ne lui correspond pas.
export const orgaEcrit = (e, affiche = '') => { const n = organisateurDeLaSoiree(e, affiche ? texteDeLAffiche(path.join(ROOT, affiche)) : ''); const c = compteOrganisateur(e); return n && (!c || compteDuNom(c, n)) ? n : ''; };
// Panel tour 16 (lot données) : { instagram, organisateur } de la fiche. Nom fourni par l'équipe d'abord, puis le nom écrit dans la
// source ou sur l'affiche (« Panda Events… présentent », « présentée par Reggae Lovers 06 »), puis celui de la billetterie.
const creditSoiree0 = (e, affiche = '') => creditOrganisateur({ nom: (e.manuel && e.organisateur) || organisateurDeLaSoiree(e, affiche ? texteDeLAffiche(path.join(ROOT, affiche)) : '') || e.organisateur || '',
  compte: compteOrganisateur(e), comptes: comptesConfirmes(e), nommes: e.instagram, compteLieu: compteDuLieu({ lieu: e.venue }), lieu: e.venue, soiree: [e.name, ...(Array.isArray(e.artistes) ? e.artistes : [])].join(' ') });
// Panel tour 21 (lot données) : sans organisateur ni compte, la soirée dont le titre commence par le nom de son lieu (« Jimmy'z
// Monte-Carlo – Friday Night DJ Set ») est créditée à ce lieu (src/organisateur-texte.mjs, lieuEnTeteDuTitre).
// Panel tour 22 (autres : organizer « ledixhuit_nice » dans les données Google de Ben Carter) : un compte crédité sans nom prend le nom
// lisible de son compte VÉRIFIÉ (contenus/comptes-verifies.json, nom compatible avec le pseudo : « Le Dix-Huit ») ; sinon tel quel.
// Panel tour 23 (organisateurs) : le nom brut du profil (« HONEY 🍯 », « Gare Croisette 🪩 Pop up - Bar - Restau - »,
// « L A T I N A D D I C T 亗 ») passait tel quel : emoji, symboles et lettres espacées sont refusés (règle « pas d'emoji »).
// Le nom est nettoyé (emoji, symboles, slogan après « - » ou « | ») ; s'il reste illisible (lettres espacées, rien), pas de nom.
export function nomProfilAffichable(nom = '') {
  let n = String(nom || '').normalize('NFC').replace(/[\p{Extended_Pictographic}\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu, ' ');
  n = n.split(/\s[-–—|•·]\s|\s\|/)[0];
  n = n.replace(/[^\p{L}\p{N}\s'’&.\-]/gu, ' ').replace(/\s+/g, ' ').trim().replace(/[\s\-.]+$/, '');
  if (!/\p{L}/u.test(n) || /^(?:\p{L}\s){2,}\p{L}$/u.test(n) || !/^[\p{Script=Latin}\p{N}\s'’&.\-]+$/u.test(n)) return '';
  return n.slice(0, 40);
}
// Panel tour 24 (organisateurs : Zona de Perreo créditée « @latinaddict » seul, nom de profil « L A T I N A D D I C T 亗 » illisible,
// alors que la soirée écrit « Latin Addict ») : quand le profil vérifié n'a pas de nom propre, le nom est pris dans les textes de la
// soirée s'ils écrivent EXACTEMENT le pseudo en mots séparés (« Latin Addict » = latinaddict) ; sinon rien (le @compte reste affiché).
export function nomDuPseudo(compte = '', textes = '') {
  const k = sansAccent(String(compte || '')).toLowerCase().replace(/[^a-z0-9]/g, ''); if (k.length < 4) return '';
  const mots = String(textes || '').split(/[^\p{L}\p{N}'’&]+/u).filter(Boolean);
  for (let n = 1; n <= 4; n++) for (let i = 0; i + n <= mots.length; i++) {
    const g = mots.slice(i, i + n); if (sansAccent(g.join('')).toLowerCase().replace(/[^a-z0-9]/g, '') !== k) continue;
    const x = nomProfilAffichable(g.join(' ')); if (x && /\p{Lu}/u.test(x) && (n > 1 || x !== x.toLowerCase())) return x;
  }
  return '';
}
// Panel tour 26 (« Organisé par @sowetolesprit », « @magnoliacafenice ») : le nom lisible d'un compte vient d'abord des comptes suivis
// par Teufy (contenus/partenaires-comptes.json, « Soweto L'Esprit », « Magnolia ») ; le nom du profil seulement s'il ressemble au
// pseudo (« Organisateur de soirées Afro-Chic » n'est pas un nom) ; sinon les textes de la soirée ; sinon rien (jamais le @ en nom).
let NOMS_COMPTES_SUIVIS = null;
export const nomCompteSuivi = (c) => { NOMS_COMPTES_SUIVIS ||= new Map((lire(path.join(ROOT, 'contenus', 'partenaires-comptes.json'), { comptes: [] }).comptes || []).filter((x) => x?.instagram && x?.nom).map((x) => [String(x.instagram).toLowerCase(), x.nom]));
  return nomProfilAffichable(NOMS_COMPTES_SUIVIS.get(String(c || '').replace(/^@/, '').toLowerCase()) || ''); };
export const nomRessemblePseudo = (nom, compte) => { const k = sansAccent(String(compte || '')).toLowerCase().replace(/[^a-z0-9]/g, '');
  return !!nom && sansAccent(nom).toLowerCase().split(/[^a-z0-9]+/).some((m) => m.length >= 3 && !/^(les|the|des|club|bar|officiel|official)$/.test(m) && k.includes(m)); };
export const nomLisible = (c, verifie = compteVerifie, textes = '') => { if (c.organisateur || !c.instagram) return c;
  const prof = nomProfilAffichable(verifie(c.instagram)?.nom || '');
  return { ...c, organisateur: nomCompteSuivi(c.instagram) || (nomRessemblePseudo(prof, c.instagram) ? prof : '') || (verifie(c.instagram) ? nomDuPseudo(c.instagram, textes) : '') }; };
// Panel tour 25 (lot données, organisateurs : « HONEY », « WADO », « LES TOCARDS », « LE QUARTIER DU POULPE » sur la carte « Organisé
// par ») : un nom écrit tout en capitales passe en casse lisible (« Les Tocards », « Le Quartier du Poulpe ») ; sigles de 3 lettres
// ou moins gardés (MJC, BDE, RFM). Un nom qui a déjà des minuscules reste tel qu'écrit par la source.
const MOTS_COURTS_ORGA = new Set(['bar', 'pub', 'new', 'big', 'red', 'hot', 'sun', 'sea', 'art', 'fun', 'one', 'two', 'bal', 'bon', 'roi', 'vie', 'nuit']);
const PETITS_MOTS_ORGA = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'à', 'd', 'l', 'x', 'by', 'of', 'the', 'and']);
export function casseLisible(nom = '') {
  const n = String(nom || '');
  if (!/\p{Lu}/u.test(n) || /\p{Ll}/u.test(n)) return n;
  return n.split(/(\s+|[-'’])/).map((m, i) => {
    if (!/\p{L}/u.test(m)) return m;
    const b = m.toLowerCase();
    if (i > 0 && PETITS_MOTS_ORGA.has(b)) return b;
    if (i === 0 && PETITS_MOTS_ORGA.has(b)) return b.charAt(0).toUpperCase() + b.slice(1);
    if (m.length <= 3 && !MOTS_COURTS_ORGA.has(b)) return m; // sigle (MJC, BDE, RFM, DJ)
    return b.charAt(0).toUpperCase() + b.slice(1);
  }).join('');
}
// Panel tour 25 (lot données, Showcase #5 à la MJC Picaud, lu sur mjcpicaud.fr) : la soirée lue sur le site officiel de son lieu (même
// nom dans l'adresse du site) est au programme de ce lieu, écrit tel quel par la source : le lieu est crédité. Jamais pour une
// billetterie ou un agrégateur (See Tickets, Shotgun : le lieu n'y est pas forcément l'organisateur), ni sans source.
export function lieuSourceOfficielle(e = {}) {
  const lieu = String(e.venue || '').split(/\s+[\/–—|]\s+|\s+-\s+|,|\(/)[0].trim();
  const k = sansAccent(lieu).replace(/^(?:le|la|les|l)\s+/, '').replace(/[^a-z0-9]+/g, '');
  if (k.length < 5) return '';
  let hote = ''; try { hote = new URL(e.url || '').hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
  const racine = hote.split('.').slice(0, -1).join('').replace(/[^a-z0-9]/g, '');
  if (!racine || /shotgun|seetickets|ticketmaster|fnac|dice|eventbrite|billetweb|weezevent|helloasso|bizouk|fest\.fr|allevents|instagram|facebook|xceed|resident|tourisme|infoconcert/.test(hote)) return '';
  return racine === k || (racine.startsWith(k) && racine.length - k.length <= 4) ? lieu : '';
}
// Panel tour 26 (« Honey » sur la carte, Honey Club partout ailleurs ; « Boka » pour Boka Club) : un organisateur dont le nom est une
// partie du nom du lieu de la soirée EST ce lieu : son nom complet, tel qu'écrit par la source du lieu.
export const organisateurLieuComplet = (orga = '', venue = '', ville = '') => {
  const lieu = String(venue || '').split(/\s+[\/–—|]\s+|\s+-\s+|,|\(/)[0].trim(); if (!orga || !lieu) return orga;
  const O = motsDuLieu(orga, ville), L = motsDuLieu(lieu, ville);
  const n = (x) => String(x).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  return O.length && O.every((m) => L.includes(m)) && n(orga).length < n(lieu).length && n(lieu).includes(n(orga)) ? casseLisible(lieu) : orga; };
// Panel tour 26 (autres : JSON-LD des soirées de Monaco en région « Provence-Alpes-Côte d'Azur ») : Monaco est un pays (MC), sans région
// française. Reconnu par la ville (Monaco, Monte-Carlo, Fontvieille, La Condamine) ou le code postal 98000 de l'adresse.
export const estMonaco = (x) => /\b(?:monaco|monte[- ]?carlo|fontvieille|la condamine)\b/i.test(String(x?.ville || '')) || /\b980\d\d\b/.test(String(x?.adresse || ''));
// Panel tour 27 (concurrents : Up Town Bar « réputé pour sa large sélection de gins, ses cocktails créatifs et ses déclinaisons de
// Spritz ») : aucune phrase de description de lieu qui met l'alcool en avant (règle du directeur) ; la phrase part, le reste reste.
const ALC = "gins?|spritz|cocktails?|mixolog\\p{L}*|vins?|bi[èe]res?|champagnes?|whisk(?:y|ies|eys?)|rhums?|vodkas?|tequilas?|mojitos?|shots?|shooters?|pintes?|ap[ée]ritifs?|ap[ée]ros?|happy[ -]hours?|open bar|bouteilles?|spiritueux|liqueurs?|alcools?|planteurs?|ti.?punchs?|sangrias?";
export const RE_ALCOOL_LIEU = new RegExp(`(?<![\\p{L}])(?:${ALC})(?![\\p{L}])`, 'iu');
// Un élément d'énumération (« proposant cocktails, karaoké… », « …, bières artisanales et planches ») part seul ; la phrase qui reste
// centrée sur l'alcool (« réputé pour sa large sélection de gins », « rhums arrangés et happy hours ») part entière.
const ITEM_ALC = `(?:des |de la |du |de |les |ses |leurs? )?(?:large (?:choix|sélection|carte) (?:de |d'))?(?:${ALC})(?: (?:maison|signatures?|créatifs?|artisanales?|pression|arrangés?|à partager|du monde))*`;
const RE_ITEM_FIN = new RegExp(`(?:\\s*,\\s*|\\s+et\\s+)${ITEM_ALC}(?=\\s*(?:[,.;!?]|\\s+et\\s|$))`, 'giu');
const RE_ITEM_DEBUT = new RegExp(`(?<=\\s)${ITEM_ALC}\\s*(?:,\\s*|\\s+et\\s+)`, 'giu');
export const sansAlcoolLieu = (texte = '') => { const p = String(texte || '').split(/(?<=[.!?…])\s+/);
  const g = p.map((x0) => { const x = x0.replace(/\bbars? à cocktails?\b/giu, '\u0000'); if (!RE_ALCOOL_LIEU.test(x)) return x0;
    const y = x.replace(RE_ITEM_FIN, '').replace(RE_ITEM_DEBUT, '').replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1');
    // Panel tour 29 (La Cale Sèche : « dont le concept tourne autour avec terrasse ») : une préposition laissée sans son
    // complément rend la phrase bancale : elle part entière.
    return RE_ALCOOL_LIEU.test(y) || /\b(?:proposant|servant|avec|et)\s*[.,]?$/iu.test(y.replace(/[.!?…]+$/, '')) || /\b(?:autour|de|du|des|aux?|sur|pour)\s*(?:[,.;!?]|$|(?:avec|et)\b)/iu.test(y) ? '' : y.replace(/\u0000/g, (m, o) => (y.slice(Math.max(0, o - 1), o) === '' ? 'Bar à cocktails' : 'bar à cocktails')); }).filter(Boolean);
  return g.join(' ').trim(); };
// Panel tour 27 (organisateurs : « Soweto L'Esprit » / « Soweto L'esprit & Privilux », « High Club » / « High Club Nice », « Gare
// Croisette Pop up ») : un même organisateur s'écrit d'une seule façon sur toutes les fiches (co-organisateurs gardés).
const NOMS_UNIFIES = [[/\bsoweto\s+l\s*['’]\s*esprit\b/giu, "Soweto L'Esprit"], [/^high\s*club(?:\s+nice)?$/iu, 'High Club'], [/^gare\s+croisette\b.*$/iu, 'Gare Croisette']];
export const nomOrgaUnifie = (nom = '') => NOMS_UNIFIES.reduce((n, [re, r]) => n.replace(re, r), String(nom || '')).replace(/\s{2,}/g, ' ').trim();
export const creditSoiree = (e, affiche = '') => { const c = nomLisible(creditSoiree0(e, affiche), compteVerifie, [e.name, ...(Array.isArray(e.artistes) ? e.artistes : []), e.accroche, e.description, e.buzz_raison].filter(Boolean).join(' · ')); Object.assign(c, creditPartenaire(e, { ...c }));
  if (c.organisateur) c.organisateur = nomOrgaUnifie(organisateurLieuComplet(casseLisible(c.organisateur), e.venue, e.city)); if (c.organisateur || c.instagram) return c;
  const l = lieuEnTeteDuTitre(e, { agregateur: origineAgregateur(e) }) || lieuSourceOfficielle(e); return l ? { organisateur: casseLisible(l), instagram: '' } : c; };
// Panel tour 30 (lot données, organisateurs : « Je-Dis-Techno » créditée à L'Antre) : partenaire vérifié nommé dans le titre, crédité
// quand la soirée n'est créditée à personne ou seulement à son lieu (src/organisateur-texte.mjs, partenaireDuTitre).
let COMPTES_PARTENAIRES;
export const comptesPartenaires = () => (COMPTES_PARTENAIRES ||= [
  ...(lire(path.join(ROOT, 'contenus', 'partenaires-comptes.json'), { comptes: [] }).comptes || []),
  ...((lire(path.join(ROOT, 'contenus', 'partenaires.json'), { liste: [] }).liste) || []),
].filter((x) => x?.instagram && x?.nom).map((x) => ({ instagram: String(x.instagram).replace(/^@/, '').toLowerCase(), nom: String(x.nom).trim() })));
export function creditPartenaire(e = {}, c = {}, { partenaires = comptesPartenaires(), verifie = compteVerifie } = {}) {
  const p = partenaireDuTitre(e.name, partenaires, { verifie, lieu: e.venue }); if (!p || p.instagram === c.instagram) return c;
  const lieu = compteDuLieu({ lieu: e.venue }), duLieu = (!c.instagram && !c.organisateur) || (c.instagram && (c.instagram === lieu || compteDuNom(c.instagram, e.venue || '')))
    || (!c.instagram && c.organisateur && sansAccent(c.organisateur).replace(/[^a-z0-9]/g, '') === sansAccent(e.venue || '').replace(/[^a-z0-9]/g, ''));
  return duLieu && p.instagram !== lieu ? { ...c, ...p } : c;
}
// Panel tour 30 : organisateur ou lieu de la soirée partenaire de Teufy (promesse de la formule Visibilité : « Badge Partenaire sur ta
// fiche ») : badge sur la carte « Organisé par ». Partenaire = compte suivi par Teufy (contenus/partenaires-comptes.json) ou logo de
// la vitrine (contenus/partenaires.json), ou lieu marqué partenaire dans l'annuaire.
export const orgaPartenaire = (s = {}, L = null, partenaires = comptesPartenaires()) => (!!s.instagram && partenaires.some((p) => p.instagram === String(s.instagram).toLowerCase())) || !!L?.partenaire;
// Panel tour 21 (lot données) : bandeau photo d'une adresse (/restaurants/, /manger-tard/) : seulement une photo VALIDÉE de son
// propre compte Instagram vérifié (src/photos-lieux.mjs, photoValideeDuCompte) ; sinon rien (l'adresse reste sans photo).
export const bandeauPhotoAdresse = (x, base = '', lang = 'fr') => { const f = photoValideeDuCompte(x?.instagram, { verifie: (c) => !!compteVerifie(c) }); if (!f) return '';
  const w = f.replace(/\.jpg$/, '-800.webp'), src = existsSync(path.join(ROOT, w)) ? w : f;
  return `<div class="fiche-banniere banniere-photo" role="img" aria-label="${esc(`${lang === 'fr' ? 'Photo' : 'Photo'} : ${x.nom || ''} (Instagram @${x.instagram})`)}" style="--fond:url('${base}${esc(src)}')"></div>`; };
const VILLES_POSTS = (() => { try { return JSON.parse(readFileSync(path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'config.json'), 'utf8')).villes || []; } catch { return []; } })();

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const VERIF = path.join(ROOT, 'contenus', 'affiches-verifiees.json');
const GEO = path.join(ROOT, 'contenus', 'lieux-geo.json');
const TRAD = path.join(ROOT, 'contenus', 'traductions.json');
// 25/12/2026 : profils officiels de Teufy en plus d'Instagram (config.site.reseaux_teufy : page Facebook), pour le sameAs et le pied de page.
let RESEAUX_TEUFY = [];
let URL_SITE = 'https://junior63122.github.io/teufy-instagram/'; // remplacé par https://<domaine>/ quand config.site.domaine est rempli
const h = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lire = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const paris = (d, o, locale = 'fr-FR') => new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Paris', ...o }).format(new Date(d));
const nuit = (d) => new Date(Date.parse(d) - 5 * 3600e3); // une soirée qui commence à 1h appartient à la veille
const cle = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(nuit(d)); // AAAA-MM-JJ
const pre = (l) => (l === 'fr' ? '' : `${l}/`);
const dort = (ms) => new Promise((r) => setTimeout(r, ms));

const VILLES = ['Nice', 'Cannes', 'Monaco', 'Antibes'];
// 23/11/2026 (testeur agenda) : « Saint-Laurent-du-Var » (Alpes-Maritimes) était rangé dans le Var à cause de « var » ;
// La Garde, La Farlède… étaient « Ailleurs ». Une seule règle pour l'agenda, les filtres et les compteurs.
const RE_VAR = /toulon|hy[èe]res|fr[ée]jus|saint.?rapha|saint.?tropez|sainte.?maxime|draguignan|la seyne|six.?fours|sanary|bandol|la ciotat|roquebrune.?sur.?argens|puget.?sur.?argens|cogolin|ramatuelle|le lavandou|brignoles|la garde|la farl[èe]de|la valette|le pradet|ollioules|carqueiranne|tourrettes(?!.?sur.?loup)|grimaud|cavalaire|saint.?aygulf|bormes|(?<!du.)\bvar\b|\b83\d{3}\b/i;
const zoneCote = (txt) => { const x = String(txt || '');
  if (/juan|antibes|vallauris|\bbiot\b/i.test(x)) return 'antibes';
  if (/mandelieu|napoule|le cannet|th[ée]oule|\bcannes\b/i.test(x)) return 'cannes';
  if (/monaco|monte.?carlo|beausoleil|cap.?d.?ail/i.test(x)) return 'monaco';
  if (/\bnice\b|saint.?laurent.?du.?var|villefranche/i.test(x)) return 'nice';
  return RE_VAR.test(x) ? 'var' : 'autres'; };
// 08/12/2026 (panel tour 5, cas Nightcore) : « platines » contenait « latin » et la description entière décidait du style.
// D'abord les étiquettes et le nom ; la description seulement si rien n'est trouvé.
const styleDe = (e) => {
  if (spectacleSansStyle(e)) return []; // panel tour 14 : feu d'artifice public, pas « Commercial »
  const cherche = (t) => STYLES_MUSIQUE.filter(({ re }) => re.test(t)).map(({ cle }) => cle).slice(0, 3);
  // 08/12/2026 (lot donnees5) : étiquettes venues seulement de la recherche web (styles_web: true) : le nom et le texte de la
  // source passent d'abord ; les étiquettes web ne servent que s'ils ne disent rien.
  // 10/12/2026 (directeur : « si tu mets un style, c'est que tu l'as vu sur la fiche de l'événement, sinon tu ne le mets pas ») :
  // étiquettes et texte de la recherche web écrits par l'IA : seul un style écrit dans le nom compte, sinon aucun.
  if (!stylesSurFiche(e)) return cherche(e.name || '');
  const st = cherche([...(e.tags || []), e.name].join(' '));
  return st.length ? st : cherche(e.description || '');
};
const slug = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');

// Centres des villes : position de secours quand le lieu exact est introuvable (marqué « approximatif » sur la carte).
const CENTRES = [
  [/monaco|monte.?carlo/i, 43.7384, 7.4246], [/beausoleil/i, 43.743, 7.422], [/cap.?d.?ail/i, 43.721, 7.405], [/roquebrune.?cap/i, 43.76, 7.47],
  [/menton/i, 43.7747, 7.4975], [/[èe]ze\b/i, 43.728, 7.362], [/villefranche/i, 43.704, 7.311], [/saint.?laurent.?du.?var/i, 43.673, 7.19],
  [/cagnes/i, 43.6644, 7.1489], [/saint.?paul/i, 43.696, 7.122], [/vence/i, 43.7225, 7.112], [/carros/i, 43.789, 7.188], [/\bnice\b/i, 43.7009, 7.2683],
  [/juan/i, 43.5683, 7.11], [/antibes/i, 43.5808, 7.1251], [/biot/i, 43.628, 7.096], [/valbonne|sophia/i, 43.6163, 7.0553],
  [/golfe.?juan|vallauris/i, 43.578, 7.053], [/le cannet/i, 43.577, 7.019], [/mandelieu|napoule/i, 43.546, 6.938], [/th[ée]oule/i, 43.507, 6.94],
  [/cannes/i, 43.5528, 7.0174], [/grasse/i, 43.658, 6.923], [/auron/i, 44.225, 6.931], [/isola/i, 44.186, 7.05],
  [/saint.?rapha/i, 43.425, 6.768], [/fr[ée]jus/i, 43.433, 6.737], [/puget.?sur.?argens/i, 43.455, 6.685], [/roquebrune.?sur.?argens/i, 43.443, 6.638],
  // 23/11/2026 (testeur agenda : des soirées du Var à « 61 m » de Nice) : villes du Var et de l'arrière-pays ajoutées.
  [/garde.?freinet/i, 43.317, 6.47], [/la seyne/i, 43.1007, 5.8788], [/la garde\b/i, 43.1246, 6.0106], [/la farl[èe]de/i, 43.1683, 6.0436], [/la valette/i, 43.1375, 5.9831],
  [/six.?fours/i, 43.0939, 5.8395], [/sanary/i, 43.1192, 5.8013], [/bandol/i, 43.1364, 5.7531], [/ollioules/i, 43.1394, 5.8478], [/le pradet/i, 43.1058, 6.0228],
  [/carqueiranne/i, 43.0947, 6.0731], [/lavandou/i, 43.1373, 6.3689], [/bormes/i, 43.1508, 6.3419], [/cavalaire/i, 43.1727, 6.5302], [/ramatuelle/i, 43.216, 6.611],
  [/grimaud/i, 43.2737, 6.5214], [/cogolin/i, 43.2525, 6.5306], [/saint.?aygulf/i, 43.3911, 6.7246], [/brignoles/i, 43.4058, 6.0614], [/tourrettes.?sur.?loup/i, 43.7167, 7.0597], [/tourrettes(?!.?sur.?loup)/i, 43.6167, 6.7069], [/marseille/i, 43.2965, 5.3698], [/aix.?en.?provence/i, 43.5297, 5.4474], [/avignon/i, 43.9493, 4.8055], [/montpellier/i, 43.6108, 3.8767], [/toulouse/i, 43.6047, 1.4442], [/n[iî]mes/i, 43.8367, 4.3601], [/perpignan/i, 42.6887, 2.8948],
  [/tourrette.?levens/i, 43.7864, 7.2767], [/cap.?ferrat/i, 43.6886, 7.3328], [/beaulieu/i, 43.7075, 7.3322], [/mougins/i, 43.6, 6.995], [/villeneuve.?loubet/i, 43.6589, 7.1222],
  [/la colle/i, 43.686, 7.104],
  [/sainte.?maxime/i, 43.309, 6.635], [/saint.?tropez/i, 43.2692, 6.6389], [/draguignan/i, 43.536, 6.464], [/hy[èe]res/i, 43.1204, 6.1286], [/toulon/i, 43.1242, 5.928],
];

// Textes des sources : « 23h59 » (minuit des billetteries) → « minuit », espaces et ponctuation doublés retirés.
// « Glass Club Cannes, Cannes » → « Glass Club Cannes » : la ville n'est ajoutée que si le nom du lieu ne la contient pas.
const lieuEtVille = (s) => [s.lieu, s.ville && !sansAccent(s.lieu || '').toLowerCase().includes(sansAccent(s.ville).toLowerCase().split(/[\s-]/)[0]) ? s.ville : ''].filter(Boolean).join(', ');
// 09/12/2026 (panel tour 8 : « Une semaine de folie » en première carte de 62 pages) : accroche neutre, sans formule racoleuse
// (« de folie », « incroyable », points d'exclamation). Rien n'est ajouté : on retire seulement l'emphase.
export const sansRacolage = (x) => String(x || '').replace(/\s+(?:complètement\s+|totalement\s+)?(?:de (?:folie|dingue|ouf|malade)|incroyables?|inoubliables?|légendaires?|explosi(?:f|ve)s?|de rêve)(?=[\s,.;:!?)]|$)/gi, '')
  .replace(/\s*!+(?=\s*$)/, '.').replace(/\s*!+\s*/g, '. ').replace(/\s*,\s*(?=[.;:]|$)/g, '').replace(/\.\s*\./g, '.').replace(/\s{2,}/g, ' ').trim();
// 09/12/2026 (panel tour 9 : « dans un 109 redécoré » sur la fiche d'une soirée au Frigo 16) : un seul nom pour la salle.
// Le Frigo 16 est une salle du 109 (Nice) : sur une soirée au Frigo 16, « le / un / au 109 » du texte devient « Frigo 16 ».
export const unSeulNomDeLieu = (x, lieu = '') => (/frigo\s*16/i.test(String(lieu)) ? String(x || '').replace(/\b(le|un|au|dans le)\s+109\b(?!\s*[-–—]\s*frigo)/gi, '$1 Frigo 16') : x);
// 01/01/2027 : « 23:59 reçoit à Interférence » devenait « minuit reçoit » (23:59 est le nom de l'organisateur de Klofama) :
// quand le nom de la soirée contient « 23:59 », cette écriture reste telle quelle (seule l'heure « 23h59 » devient « minuit »).
export const propreTexte = (x, nom = '') => String(x || '').replace(/\b23:59\b/.test(String(nom)) ? /\b23h59\b/g : /\b23[h:]59\b/g, 'minuit').replace(/\s+([,.])/g, '$1').replace(/([,.]){2,}/g, '$1').replace(/\s{2,}/g, ' ').trim();
export const hdShotgun = (u) => String(u || '').replace(/(assets\.shotgun\.live\/image\/upload\/)[^/]*\//, '$1c_limit,w_1920,fl_lossy,f_jpg,q_auto/');
async function telecharger(url, f) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!r?.ok) return false;
  const tmp = `${f}.src`;
  await writeFile(tmp, Buffer.from(await r.arrayBuffer()));
  // 1080 px de large max (net sur les écrans haute définition) ; le WebP 480 sert les téléphones.
  // Revue de sécurité (27/11/2026) : seulement de vraies images (signature JPEG, PNG, WebP, GIF), et ffmpeg limité aux fichiers locaux.
  const tete = readFileSync(tmp).subarray(0, 12);
  const image = (tete[0] === 0xff && tete[1] === 0xd8) || tete.subarray(0, 4).toString('hex') === '89504e47' || (tete.subarray(0, 4).toString() === 'RIFF' && tete.subarray(8, 12).toString() === 'WEBP') || tete.subarray(0, 3).toString() === 'GIF';
  if (!image) { spawnSync('rm', ['-f', tmp]); return false; }
  const c = spawnSync('ffmpeg', ['-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', tmp, '-vf', "scale='min(1080,iw)':-2", '-q:v', '3', f]);
  spawnSync('rm', ['-f', tmp]);
  return c.status === 0 && existsSync(f);
}

// Version grand format d'une image de billetterie : certaines plateformes servent par défaut une miniature
// (Shotgun : 384 px en qualité 5 % ; Bizouk : 500 px ; Resident Advisor : proxy réduit). Même image, plus grande.
export function versionGrande(url) {
  const u = String(url || '');
  if (/assets\.shotgun\.live\/image\/upload\//.test(u)) return u.replace(/\/image\/upload\/[^/]*\bw_\d+[^/]*\//, '/image/upload/c_limit,w_1080,f_jpg,q_85/');
  if (/thumb\.bizouk\.com\/t\/width=\d+,height=\d+/.test(u)) return u.replace(/width=\d+,height=\d+/, 'width=1080,height=1350');
  const ra = u.match(/^https:\/\/imgproxy\.ra\.co\/_\/[^/]*\/([A-Za-z0-9_=-]+)$/);
  if (ra) { try { const o = Buffer.from(ra[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'); if (/^https:\/\/static\.ra\.co\//.test(o)) return o; } catch { /* illisible */ } }
  return u;
}
// Une affiche déjà enregistrée trop petite (< 560 px) est remplacée par la grande version de la même image, si elle existe.
async function agrandirAffiche(url, f) {
  const grand = versionGrande(url);
  if (grand === url || !existsSync(f) || (tailleJpeg(f)?.[0] || 0) >= 560) return false;
  const tmp = f.replace(/\.jpg$/, '.grand.jpg');
  if (!(await telecharger(grand, tmp))) return false;
  const [a, b] = [tailleJpeg(f) || [0, 0], tailleJpeg(tmp) || [0, 0]];
  // Même image (même proportion à 3 % près) et vraiment plus grande ; sinon on garde l'ancienne.
  if (b[0] > a[0] * 1.2 && Math.abs(b[0] / b[1] - a[0] / a[1]) < 0.03 * (a[0] / a[1])) {
    renameSync(tmp, f); for (const l of [480, 800, 1080]) rmSync(f.replace(/\.jpg$/, `-${l}.webp`), { force: true });
    return true;
  }
  rmSync(tmp, { force: true }); return false;
}
// Appel Gemini (modèle flash le plus récent disponible), réponse JSON. null si pas de clé ou échec.
let MODELES = null;
// Budget de temps : les enrichissements (lieux, partenaires, transports…) s'arrêtent à temps pour que la mise à jour
// se termine et s'enregistre toujours (GitHub coupe un passage au bout d'une heure). Le reste se fait au passage suivant.
let LIMITE = Infinity;
let PAGES_COMMUNES = new Set(); // pages de liste citées par plusieurs soirées (01/01/2027), calculées au début de construireSite
// Budget de temps pour les outils lancés seuls (outils/geo-proches.mjs) : sans lui, la recherche des transports tournait
// jusqu'à la coupure de GitHub (15 min) et rien n'était enregistré (20/11/2026).
export function limiterTemps(minutes) { LIMITE = Date.now() + minutes * 60e3; }
let CONFIG_LLM = {};
// « Très demandée » : seulement les soirées les plus attendues (environ 1 sur 8, et buzz ≥ 0,85).
let SEUIL_DEMANDE = 0.85;
const tempsOk = () => Date.now() < LIMITE;
async function gemini(parts, { recherche = false, secondaire = false } = {}) {
  const CLE = (process.env.GEMINI_API_KEY || '').trim();
  // 24/11/2026 (directeur : « il faut que Gemini ne soit pas vidé dès le matin ») : la reconstruction du site (relancée par
  // la veille toutes les 30 min) passe d'abord par Groq, gratuit (lecture d'affiches, traductions, recherches) ; Gemini
  // n'est plus qu'un secours, compté comme tâche secondaire : il ne touche jamais la réserve des publications.
  const g = await LLM.groqParties(parts, { recherche, config: { llm: CONFIG_LLM }, secondaire });
  if (g != null && g !== '') return g;
  if (!CLE || LLM.geminiEnPause({ llm: CONFIG_LLM })) return null;
  if (!LLM.budgetOk('gemini', CONFIG_LLM, true)) return null; // plafonds de dépense (contenus/budget-ia.json) ou compte à sec
  const API = 'https://generativelanguage.googleapis.com/v1beta/models';
  try {
    if (!MODELES) {
      const liste = await (await fetch(`${API}?pageSize=200&key=${CLE}`, { signal: AbortSignal.timeout(30000) })).json();
      MODELES = (liste.models || []).map((m) => m.name.replace('models/', '')).filter((n) => /^gemini-[\d.]+-flash/.test(n) && !/image|tts|audio|live|lite/.test(n))
        .sort((a, b) => parseFloat(b.slice(7)) - parseFloat(a.slice(7)));
      if (CONFIG_LLM.modele_gemini) MODELES = [...new Set([CONFIG_LLM.modele_gemini, ...MODELES])];
    }
    for (const m of MODELES.slice(0, 3)) {
      const r = await fetch(`${API}/${m}:generateContent?key=${CLE}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
        contents: [{ role: 'user', parts }], ...(recherche ? { tools: [{ google_search: {} }] } : { generationConfig: { responseMimeType: 'application/json' } }) }), signal: AbortSignal.timeout(120000) });
      if (r.status === 404) continue;
      if (!r.ok) { const e = new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); e.status = r.status; LLM.marquerASec('gemini', e); return null; }
      LLM.compter('gemini', recherche ? 'recherche' : 'appel');
      const t = ((await r.json()).candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('');
      return recherche ? t : JSON.parse(t || 'null');
    }
  } catch { /* indisponible */ }
  return null;
}

// Vérification d'une affiche (v2) : l'IA LIT l'affiche (titre, artistes, lieu, dates) et le code compare avec la
// soirée. Acceptée si la date concorde (ou si l'affiche n'en montre pas) ET qu'un artiste, le lieu ou un mot du titre
// se retrouve dans la soirée. Avant, une simple question « ça correspond ? » rejetait de bonnes affiches.
// Titre principal d'une soirée (« PONY PONY RUN RUN / ALASTAIR LANE en concert » → « pony pony run run »).
export const titreAffiche = (x) => sansAccent(String(x || '').split(/\s[\/|–—:-]\s|\sen concert\b|\s[x×]\s/i)[0]).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const motsAffiche = (x) => new Set(sansAccent(String(x || '')).toLowerCase().split(/[^a-z0-9]+/).filter((m) => m.length >= 4 && !/^(soiree|party|night|club|nice|cannes|monaco|antibes|toulon|edition|presente|presents|avec|with|special|session|live|music|musique|entree|gratuit|billets|tickets|novembre|decembre|2026|2027)$/.test(m)));
// Image de partage officielle d'une page (balise og:image), ou '' si absente / page illisible.
// Panel tour 32 (organisateurs : 3 fiches du High Club sans affiche « sans excuse ») : une page qui refuse la lecture (HTTP 403 d'une
// protection anti-robot, 429, panne) donnait « pas d'image de partage », gardé pour toujours dans le cache : la fiche ne retrouvait
// jamais son affiche. Maintenant : échec de lecture = null (rien n'est gardé, nouvel essai au passage suivant, protection jamais
// contournée) ; « page lue, sans image » = '' gardé 3 jours (ogEnCache).
async function imageDePartage(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'fr' }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) return null;
    const html = (await r.text()).slice(0, 300000);
    const m = html.match(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    return m && /^https?:\/\//.test(m[1]) && !imageGenerique(m[1]) ? m[1].replace(/&amp;/g, '&') : '';
  } catch { return null; }
}
/** Image de partage d'une page, avec le cache des affiches : une image trouvée est gardée ; « aucune image » est relue après 3 jours
 *  (les anciennes entrées vides, sans date, sont relues une fois) ; un échec de lecture n'est jamais gardé. */
export async function ogEnCache(cache, url, lire = imageDePartage, now = Date.now()) {
  const k = `og|${url}`, kl = `og-le|${url}`, v = cache[k];
  // 01/01/2027 : image par défaut du site (logo « og-default.png » de Bypass) gardée dans le cache avant ce filtre : jamais une affiche.
  if (typeof v === 'string' && imageGenerique(v)) return '';
  if (typeof v === 'string' && (v || (cache[kl] && now - Date.parse(cache[kl]) < 3 * 864e5))) return v;
  const r0 = await lire(url), r = typeof r0 === 'string' && imageGenerique(r0) ? '' : r0;
  if (r == null) return typeof v === 'string' ? v : '';
  cache[k] = r; if (r) delete cache[kl]; else cache[kl] = new Date(now).toISOString();
  return r;
}
// Affiche venue de la source même de la soirée (20/11/2026 : sans IA qui lit les images, ~95 affiches étaient écartées) :
// image de la billetterie ou du site où la soirée a été lue, ou du post Instagram du compte qui l'annonce. Une image
// d'un autre site, associée par la recherche, reste écartée.
const domaine2 = (u) => { try { return new URL(u).hostname.split('.').slice(-2).join('.').toLowerCase(); } catch { return ''; } };
/** L'image est celle de la publication Instagram d'où la soirée a été lue (lien principal = une publication, image du CDN Instagram). */
export const imageDeSaPublication = (e = {}) => /instagram/i.test(String(e.source_site || '')) && /^https?:\/\/(www\.)?instagram\.com\/(?:[A-Za-z0-9._]+\/)?(p|reel|reels|tv)\/[A-Za-z0-9_-]+/i.test(e.url || '') && domaine2(e.image) !== '' && /cdninstagram\.com|fbcdn\.net/.test(domaine2(e.image)) && e.affiche_non_specifique == null;
export function imageDeLaSource(e = {}) {
  const di = domaine2(e.image); if (!di) return false;
  const src = String(e.source_site || '').toLowerCase().replace(/\s+/g, '');
  if (/cdninstagram\.com|fbcdn\.net/.test(di)) return /instagram/.test(src) || (e.instagram || []).some((h) => src.includes(String(h).toLowerCase()));
  // Serveurs d'images propres à une billetterie ou à un agenda officiel.
  const ALIAS = { 'tmassets.fr': 'ticketmaster', 'digitick.com': 'seetickets', 'apidae-tourisme.com': 'provence-alpes-cotedazur' };
  // Panel tour 13 (lot données, Zona De Perreo) : image prise sur la page de l'organisateur, page citée parmi les sources de la soirée.
  const autresSources = (Array.isArray(e.sources_sites) ? e.sources_sites : []).map((x) => (/^https?:\/\//.test(x) ? domaine2(x) : String(x).toLowerCase().replace(/\s+/g, '')));
  if (autresSources.some((x) => x === di || x === di.split('.')[0])) return true;
  return !!(di === domaine2(e.url) || src.includes(di.split('.')[0])) || !!(ALIAS[di] && (src.includes(ALIAS[di]) || String(e.url || '').includes(ALIAS[di])));
}
// Affiches refusées à la main (08/12/2026 : l'affiche de Noëlle Perna, 11/12 « COMPLET », lue « PONY PONY RUN RUN » et montrée pour
// cette soirée du 10/12 au Stockfish). Clé = nom du fichier d'affiche (empreinte de l'adresse de l'image).
const AFFICHES_REFUSEES = new Set(Object.keys(lire(path.join(ROOT, 'contenus', 'affiches-refusees.json'), {})).filter((k) => !k.startsWith('_')));
// 09/12/2026 (panel concurrents, tour 23) : l'affiche Magnolia au champagne, refusée sous le nom 2abcfb2d5d8c, est revenue sous un autre
// nom (le robot l'a retéléchargée depuis une autre adresse). Le refus suit aussi l'image elle-même : empreintes de
// contenus/affiches-refusees.json (« _empreintes »), comparées comme pour les photos de lieux (src/photos-lieux.mjs).
const EMPREINTES_AFFICHES_REFUSEES = (lire(path.join(ROOT, 'contenus', 'affiches-refusees.json'), {})._empreintes || []).filter((x) => /^[0-9a-f]{16}$/.test(x?.empreinte || ''));
export function afficheRefusee(fichier, { liste = EMPREINTES_AFFICHES_REFUSEES } = {}) {
  if (!fichier) return false;
  if (AFFICHES_REFUSEES.has(path.basename(fichier, '.jpg'))) return true;
  if (!liste.length) return false;
  const e = empreintePhoto(path.isAbsolute(fichier) ? fichier : path.join(ROOT, fichier));
  return !!e && liste.some((x) => ecartEmpreintes(x.empreinte, e) <= 6);
}
// Panel tour 25 (lot données, Gare Croisette) : une image refusée par la vérification (pour n'importe quelle soirée) n'est jamais
// reprise en secours (affiche retrouvée sur l'Instagram du lieu) : registre du passage, par nom de fichier et par empreinte.
// Clé : nom de la soirée (une image refusée pour une soirée peut être la vraie affiche d'une autre soirée du même lieu).
const REFUSEES_VERIF = [];
const cleRefus = (nom) => String(nom || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function noterRefusVerif(fichier, nom = '') {
  if (!fichier) return;
  const e = empreintePhoto(path.isAbsolute(fichier) ? fichier : path.join(ROOT, fichier));
  REFUSEES_VERIF.push({ base: path.basename(fichier, '.jpg'), empreinte: e || '', nom: cleRefus(nom) });
}
/** Image écartée : refusée à la main, ou refusée par la vérification pour cette soirée pendant ce passage (jamais reprise en secours). */
export function afficheEcartee(fichier, nom = '') {
  if (!fichier) return false;
  const k = cleRefus(nom), pourElle = REFUSEES_VERIF.filter((r) => !k || !r.nom || r.nom === k);
  if (pourElle.some((r) => r.base === path.basename(fichier, '.jpg'))) return true;
  const liste = pourElle.filter((r) => /^[0-9a-f]{16}$/.test(r.empreinte));
  if (liste.length && existsSync(path.isAbsolute(fichier) ? fichier : path.join(ROOT, fichier)) && afficheRefusee(fichier, { liste })) return true;
  return afficheRefusee(fichier);
}
/** Légende d'un menu, d'une carte de bar ou de boissons (« LA CARTE EST SERVIE », « nouveau menu », « happy hour ») : son image
 * ni une page d'infos pratiques (« mode d'emploi ») ne sont jamais une affiche de soirée (panel tour 25 : couverture « La Carte » au
 * verre à cocktail, puis « Le Mode d'Emploi » au shaker, prises pour Gare Croisette). */
export function legendeDeMenu(c = '') {
  const t = sansAccent(String(c || '')).toLowerCase();
  const tete = t.split(/\n/).find((l) => l.trim()) || '';
  if (/\b(la|notre|nouvelle|new) carte\b|\b(le|notre|nouveau|new) menu\b|\bcarte (des|de) (cocktails?|vins?|boissons?|desserts?)\b|\bdrinks? menu\b|\bbrunch\b|\bhappy hours?\b/.test(tete)) return true;
  // Infos pratiques du lieu (« GARE CROISETTE, LE MODE D'EMPLOI » : horaires, parking, happy hour) : pas une affiche non plus.
  if (/mode d.emploi|\binfos? pratiques?\b|\bfaq\b|comment venir|\bacces\b|\bparking\b|\bon recrute\b|\brecrutement\b/.test(tete)) return true;
  const boire = (t.match(/\b(cocktails?|mocktails?|pinsas?|pizzas?|planches?|burgers?|tapas|camembert|plats?|desserts?|cuisine|menu|happy hours?|biere|vins?|champagne|spritz)\b/g) || []).length;
  const fete = /\b(dj|dj set|live|line ?up|soiree|party|concert|b2b|guest|billet|billetterie|tickets?|entree a|open air|clubbing)\b/.test(t);
  return boire >= 3 && !fete;
}
async function verifier(e, fichier, cache) {
  const ok = await verifierAffiche(e, fichier, cache);
  if (!ok) noterRefusVerif(fichier, e.name); // panel tour 25 : jamais reprise en secours par une autre étape
  return ok;
}
async function verifierAffiche(e, fichier, cache) {
  if (afficheRefusee(fichier)) return false;
  if (photoLieuRefusee(fichier, { source: e.image })) return false; // panel tour 15 : photo d'illustration refusée à la main (téléphérique, joueurs de cartes), reconnue par son empreinte
  const k = `v2|${h(`${e.image}|${e.name}`)}`, ancien = cache[h(`${e.image}|${e.name}`)];
  if (e.manuel) return true; // affiche fournie et vérifiée par l'équipe
  // Panel tour 12 (lot données) : programme du lieu dont la lecture déjà faite nomme la soirée à sa date (qualite-soirees.mjs,
  // programmeNommeLaSoiree) : jugé sans IA.
  if (e.affiche_programme === true) return true;
  if (cache[k]?.lu && nuitDeLAffiche(e, cache[k].lu)) decaler(e);
  if (cache[k]?.lu && dateContredite(e, cache[k].lu)) DATES_CONTREDITES.add(`${e.name}|${e.start}`);
  // 28/11/2026 (contrôle terrain) : une lecture VIDE de l'affiche (ni titre, ni artiste, ni date : image illisible pour l'IA,
  // réponse tronquée) était gardée comme un refus définitif (45 affiches, dont Marwa Loud au High Club). Elle compte maintenant
  // comme « lecture impossible » : même règle que sans IA (affiche de la billetterie ou de l'organisateur acceptée), relue après 2 jours.
  const lueVide = (lu) => !lu || (!String(lu.titre || '').trim() && !(lu.artistes || []).length && !(lu.dates || []).length);
  const sansLecture = () => !e.via_veille && (e.source !== 'web' || imageDeLaSource(e));
  // 08/12/2026 (directeur : « 60/100 des événements n'ont même pas de photo, ça rend ultra amateur ») : l'affiche de la page
  // même de la soirée (billetterie, organisateur) dont la date lue est celle de la soirée (± 1 jour) est gardée, même si le
  // titre lu diffère (« LARIATE CLUB » pour Brodinski). Une affiche à une autre date reste écartée (« Bébé à tout prix »).
  // Panel tour 16 (lot données, « PP1 Red Mill Night » pour la soirée Fac de Médecine du High Club) : l'image de la publication même
  // d'où la soirée a été lue (lien = cette publication Instagram) est son annonce : gardée quand sa lecture ne montre aucune date
  // (titre de soirée différent du nom donné par la source). Une date lue reste jugée comme avant ; un programme est traité à part.
  // Panel tour 24 (concurrents : « HONEY SATURDAY, DJ Shaylan, DJ Gianni » sur la carte « Honey Club X Shafro », lecture notée ok:false
  // puis reprise parce que sa date était la veille) : une affiche dont le titre et les artistes lus ne nomment rien de la soirée
  // (affiche d'une autre soirée, même lieu) n'est jamais reprise par la seule date (refusAffiche).
  const juger = (lu) => jugerAffiche(e, lu) || (sansLecture() && ((!refusAffiche(e, lu) && dateDeLaSoiree(e, lu)) || (imageDeSaPublication(e) && !(lu?.dates || []).length)));
  if (cache[k]?.lu && lueVide(cache[k].lu) && (Date.now() - Date.parse(cache[k].le || 0) < 2 * 864e5 || !tempsOk() || !((process.env.GEMINI_API_KEY || '').trim() || (process.env.GROQ_API_KEY || '').trim()))) return sansLecture();
  if (cache[k] && !(cache[k].lu && lueVide(cache[k].lu))) return cache[k].lu ? juger(cache[k].lu) : cache[k].ok;
  // Sans IA disponible (ou plus de temps) : ancien verdict s'il existe ; sinon on ne montre une affiche non vérifiée que
  // si elle vient de la billetterie ou de l'organisateur, jamais si c'est la recherche web qui l'a associée (risque
  // d'affiche d'une autre soirée, cas « La Tocardise » / « Noise Protocol » du 11/11/2026).
  if (!tempsOk() || !((process.env.GEMINI_API_KEY || '').trim() || (process.env.GROQ_API_KEY || '').trim())) return ancien ? ancien.ok : !e.via_veille && (e.source !== 'web' || imageDeLaSource(e));
  const r = await gemini([{ inline_data: { mime_type: 'image/jpeg', data: readFileSync(fichier).toString('base64') } }, { text: 'Lis cette affiche de soirée. Réponds en JSON {"titre":string,"artistes":[string],"lieu":string,"ville":string,"dates":["AAAA-MM-JJ"]}. Recopie seulement ce qui est écrit sur l\'affiche (dates au format AAAA-MM-JJ, année 2026 ou 2027 si elle n\'est pas écrite ; tableau vide si aucune date). Chaîne vide si absent.' }]);
  if (!r || typeof r !== 'object') return ancien ? ancien.ok : !e.via_veille && (e.source !== 'web' || imageDeLaSource(e)); // lecture impossible : même règle (veille : jamais sans lecture)
  const lu = { titre: r.titre, dates: (r.dates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)), artistes: (r.artistes || []).slice(0, 6), lieu: r.lieu || '' };
  if (lueVide(lu)) { cache[k] = { ok: false, vide: true, le: new Date().toISOString(), nom: e.name, lu, commun: [] }; return sansLecture(); }
  if (nuitDeLAffiche(e, lu)) decaler(e);
  const ok = juger(lu);
  if (dateContredite(e, lu)) DATES_CONTREDITES.add(`${e.name}|${e.start}`);
  cache[k] = { ok, le: new Date().toISOString(), nom: e.name, lu, commun: [...motsAffiche([lu.titre, ...lu.artistes].join(' '))].filter((m) => motsAffiche(`${e.name} ${(e.artistes || []).join(' ')}`).has(m)).slice(0, 5) };
  return ok;
}
// Jugement d'une affiche lue (titre, artistes, dates) — règle durcie le 12/11/2026 après le carrousel où l'affiche de
// « Caribbean Mood » (13/11, même club) illustrait « The Best or Nothing » (14/11) : le lieu seul ne suffit plus.
//  - le TITRE ou un ARTISTE de l'affiche doit se retrouver dans le nom de la soirée (ou ses artistes) ;
//  - la date lue doit être celle de la soirée (veille ou lendemain toléré seulement si le titre correspond, soirée
//    après minuit) ; une affiche sans date lisible passe si le titre correspond.
/** L'affiche (lue) montre son titre et d'autres dates que la soirée : c'est la date de la fiche qui est fausse (24/11/2026 :
 *  « Je Dis Techno » annoncée le 24/11 par la veille, l'affiche de l'organisateur dit 26-11). */
export function dateContredite(e, lu = {}) {
  const dates = (lu.dates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)); if (!dates.length) return false;
  const jour = cle(e.start);
  // Contrôle terrain du 23/12/2026 : « Shatta Paradise » (Honey Club, 26/12) retirée parce que l'image de sa fiche était l'affiche
  // de l'édition du 21/11. Une affiche dont toutes les dates sont passées quand la soirée est à venir est celle d'une ancienne
  // édition : l'affiche est écartée (jugerAffiche), la date de la soirée n'est pas contredite.
  if (dates.every((d) => d < jour) && dates.every((d) => Date.parse(`${d}T23:59:59Z`) < Date.now())) return false;
  if (datesLuesCompatibles(jour, lu)) return false; // panel tour 11 (lot données) : date à l'envers, année devinée, période, Nouvel An
  const nom = motsAffiche(`${e.name} ${(e.artistes || []).join(' ')}`), titre = motsAffiche([lu.titre, ...(lu.artistes || [])].join(' '));
  for (const m of motsAffiche(`${e.venue || ''} ${e.city || ''}`)) { nom.delete(m); titre.delete(m); }
  return [...titre].some((m) => nom.has(m));
}
export const DATES_CONTREDITES = new Set();
/** L'affiche lue porte la date de la soirée (ou la veille / le lendemain, soirée après minuit). */
export function dateDeLaSoiree(e, lu = {}) {
  const j = Date.parse(`${cle(e.start)}T12:00:00Z`);
  return (lu.dates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).some((d) => Math.abs(Date.parse(`${d}T12:00:00Z`) - j) <= 864e5);
}
/** Affiche « Jeudi 26 novembre, 00h-05h » et soirée lue le 26 à 0 h (donc rangée dans la nuit du 25) : c'est la nuit du 26
 *  (24/11/2026, « Soirée Shatta », La Spicy). Une seule date sur l'affiche, le titre de l'affiche = la soirée. */
export function nuitDeLAffiche(e, lu = {}) {
  const dates = (lu.dates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)); if (dates.length !== 1) return false;
  const t = Date.parse(e.start); if (!t) return false;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  // 27/11/2026 (audit) : « minuit » saisi 23h59 la veille de la seule date de l'affiche (« Spicy Saturday », affiche du 28,
  // fiche au 27 à 23h59) : la soirée est celle de l'affiche.
  const lendemain = new Date(Date.parse(`${p.year}-${p.month}-${p.day}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
  const minuitVeille = p.hour === '23' && new Date(t).getUTCMinutes() === 59 && lendemain === dates[0];
  // Contrôle terrain du 23/12/2026 : « Mansory Muzik » (after du dimanche 27, 5 h-9 h, affiche du 27) passait au lundi 28. Une
  // soirée qui commence à 4 h ou plus tard est un after de ce matin-là, jamais la nuit suivante.
  if (!minuitVeille && (`${p.year}-${p.month}-${p.day}` !== dates[0] || +p.hour >= 4)) return false;
  const nom = motsAffiche(`${e.name} ${(e.artistes || []).join(' ')}`), titre = motsAffiche([lu.titre, ...(lu.artistes || [])].join(' '));
  for (const m of motsAffiche(`${e.venue || ''} ${e.city || ''}`)) { nom.delete(m); titre.delete(m); }
  return [...titre].some((m) => nom.has(m));
}
const decaler = (e) => { e.start = new Date(Date.parse(e.start) + 864e5).toISOString(); if (e.end && Date.parse(e.end)) e.end = new Date(Date.parse(e.end) + 864e5).toISOString(); e._nuit_affiche = true; };
/** Panel tour 24 : la lecture de l'affiche nomme une AUTRE soirée : son titre et ses artistes (hors nom du lieu et de la ville) ne
 *  partagent aucun mot avec le nom, les artistes, l'accroche ou la description de la soirée. Un tel refus n'est jamais annulé par la
 *  date seule. Une lecture sans titre ni artiste n'est pas un refus. */
export function refusAffiche(e, lu = {}) { return titreAfficheOk(e, lu) === false; }
function titreAfficheOk(e, lu = {}) {
  const nom = motsAffiche(`${e.name} ${(e.artistes || []).join(' ')} ${e.accroche || ''} ${e.description || ''}`);
  const titre = motsAffiche([lu.titre, ...(lu.artistes || [])].join(' '));
  for (const m of motsAffiche(`${e.venue || ''} ${e.city || ''}`)) { nom.delete(m); titre.delete(m); }
  const compact = (x) => sansAccent(String(x || '')).toLowerCase().replace(/[^a-z0-9]+/g, '');
  const tl = compact(lu.titre), lieuC = compact(`${e.venue || ''} ${e.city || ''}`);
  if (tl.length >= 4 && !lieuC.includes(tl) && compact(`${e.name} ${(e.artistes || []).join(' ')}`).includes(tl)) return true;
  return !titre.size ? null : [...titre].some((m) => nom.has(m));
}
export function jugerAffiche(e, lu = {}) {
  const jour = cle(e.start), j = Date.parse(`${jour}T12:00:00Z`);
  const dates = (lu.dates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const nom = motsAffiche(`${e.name} ${(e.artistes || []).join(' ')} ${e.accroche || ''} ${e.description || ''}`);
  const titre = motsAffiche([lu.titre, ...(lu.artistes || [])].join(' '));
  for (const m of motsAffiche(`${e.venue || ''} ${e.city || ''}`)) { nom.delete(m); titre.delete(m); } // le nom du lieu ne prouve rien (autre soirée, même club)
  // Panel tour 12 (lot données) : titre court (« RIM'K ») que les mots de 4 lettres ne voient pas : comparé en entier.
  const compact = (x) => sansAccent(String(x || '')).toLowerCase().replace(/[^a-z0-9]+/g, '');
  const tl = compact(lu.titre), lieuC = compact(`${e.venue || ''} ${e.city || ''}`);
  const titreEntier = tl.length >= 4 && !lieuC.includes(tl) && compact(`${e.name} ${(e.artistes || []).join(' ')}`).includes(tl); // jamais le nom du lieu
  const titreOk = titreEntier ? true : !titre.size ? null : [...titre].some((m) => nom.has(m));
  const exacte = dates.some((d) => d === jour), proche = dates.some((d) => Math.abs(Date.parse(`${d}T12:00:00Z`) - j) <= 864e5);
  // Panel tour 13 (lot données) : soirée au titre générique (« Réveillon du Nouvel An » du Magnolia Café) et affiche à son nom
  // propre (« GOLDEN NIGHTS ») : gardée si l'affiche porte le nom du lieu ET la date exacte de la soirée.
  if (titreOk === false && titreGenerique(e.name, e.venue) && compact(lu.lieu).length >= 4 && lieuC.includes(compact(lu.lieu).slice(0, 12)) && dates.some((d) => d === jour)) return true;
  if (titreOk === false) return false; // affiche d'une autre soirée (autre titre, autres artistes)
  if (!dates.length) return titreOk === true;
  // Panel tour 12 : même titre, date lue à l'envers ou année devinée (CARIBBEAN ROYAL « 2027-12-31 » pour le 31/12/2026), ou
  // affiche du Nouvel An pour la nuit du 31/12 au 1/1 (After NYE du Kosma) : c'est bien l'affiche (jamais une période).
  return exacte || (titreOk === true && (proche || dates.some((d) => dateLueCompatible(jour, d)) || afficheNouvelAn(jour, lu)));
}

// Verdict d'une affiche pour les publications Instagram, sans aucun appel d'IA : affiche saisie par l'équipe, ou lue et
// jugée conforme (cache du site), ou fournie par la billetterie / l'organisateur (jamais associée par la recherche web).
// Index des copies d'affiches (décision du comité du 11/12/2026, question « affiches-expirees » : « Oui, si la copie est l'affiche
// officielle de cette même soirée ») : les liens Instagram changent et expirent ; la copie vérifiée par le site est retrouvée par la
// soirée (lien de la fiche et date, ou nom et date), pas seulement par l'adresse exacte de l'image.
export const F_INDEX_AFFICHES = path.join(SITE, 'affiches', 'index.json');
const nomCle = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const clesAffiche = (e = {}) => { const j = String(e.start || '').slice(0, 10); return [e.url ? `u|${e.url}|${j}` : '', e.name ? `n|${nomCle(e.name)}|${j}` : ''].filter(Boolean); };
let INDEX_AFFICHES = null;
function noterAffiche(e, fichier) {
  if (!INDEX_AFFICHES) INDEX_AFFICHES = lire(F_INDEX_AFFICHES, {});
  for (const k of clesAffiche(e)) INDEX_AFFICHES[k] = path.basename(fichier);
  try { writeFileSync(F_INDEX_AFFICHES, JSON.stringify(INDEX_AFFICHES) + '\n'); } catch { /* index facultatif */ }
}
export function copieAffiche(e, { index = lire(F_INDEX_AFFICHES, {}), dossier = path.join(SITE, 'affiches') } = {}) {
  for (const k of clesAffiche(e)) { const b = index[k]; if (b && /^[0-9a-f]{12}\.jpg$/.test(b) && existsSync(path.join(dossier, b))) return path.join(dossier, b); }
  return '';
}

/** 29/12/2026 (Groq épuisé, Gemini sans crédit) : l'affiche a déjà été LUE par une IA (titre, artistes, dates) lors de la
 *  reconstruction du site, et cette lecture la juge conforme à la soirée (jugerAffiche), ou elle a été fournie par l'équipe.
 *  Le contrôle du carrousel (studio/scripts/affiches.mjs) reprend ce verdict au lieu de rappeler une IA. Une affiche gardée
 *  seulement par la règle de la source (jamais lue) n'est pas « déjà lue ». */
export function afficheDejaLue(e, cache = lire(VERIF, {})) {
  if (!e?.image) return false;
  if (e.manuel) return true;
  const c = cache[`v2|${h(`${e.image}|${e.name}`)}`];
  const lu = c?.lu;
  if (!lu || c.vide || (!String(lu.titre || '').trim() && !(lu.artistes || []).length && !(lu.dates || []).length)) return false;
  return jugerAffiche(e, lu) === true;
}
export function afficheFiable(e) {
  if (e.manuel) return true;
  const cache = lire(VERIF, {});
  const c = cache[`v2|${h(`${e.image}|${e.name}`)}`];
  if (c) return c.lu ? jugerAffiche(e, c.lu) : !!c.ok;
  const ancien = cache[h(`${e.image}|${e.name}`)];
  return ancien ? !!ancien.ok && e.source !== 'web' : e.source !== 'web' || imageDeLaSource(e);
}

// Position des lieux (OpenStreetMap / Nominatim, 1 requête par seconde, résultats gardés).
const cleLieu = (s) => `${s.lieu}|${s.ville}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
export async function geocoder(soirees, log) {
  const cache = lire(GEO, {});
  let requetes = 0, trouves = 0, coupe = false;
  for (const s of soirees) {
    const k = cleLieu(s);
    const c = cache[k];
    const aRetenter = c && c.introuvable && (c.v !== 2 || Date.now() - Date.parse(c.le) > 14 * 864e5 || (s.adresse && !c.adr)); // adresse connue depuis : on réessaie
    if (s.lieu && (!c || aRetenter) && requetes < 60 && !coupe && tempsOk()) {
      // Plusieurs formulations : adresse, « lieu, ville », lieu seul (dans la zone Côte d'Azur), lieu sans mots génériques.
      const court = s.lieu.replace(/\b(club|bar|restaurant|plage|beach|rooftop|le|la|les)\b/gi, ' ').replace(/[-–—@|].*$/, '').replace(/\s+/g, ' ').trim();
      const essais = [...new Set([s.adresse, `${s.lieu}, ${s.ville}`, s.lieu, court && `${court}, ${s.ville}`].filter((x) => x && x.length > 2))];
      let p = null;
      // Adresse française complète (code postal) : Base Adresse Nationale (gratuite, officielle), la plus précise.
      if (/\b\d{5}\b/.test(s.adresse || '')) {
        requetes++;
        const r = await fetch(`https://api-adresse.data.gouv.fr/search/?limit=1&q=${encodeURIComponent(s.adresse)}`, { signal: AbortSignal.timeout(12000) }).catch(() => null);
        const f = r?.ok ? (await r.json().catch(() => ({}))).features?.[0] : null;
        if (f && f.properties?.score >= 0.6 && ['housenumber', 'street'].includes(f.properties.type)) p = { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] };
      }
      for (const q of p ? [] : essais) {
        if (requetes >= 60 || coupe) break;
        requetes++;
        const u = new URL('https://nominatim.openstreetmap.org/search');
        Object.entries({ format: 'json', limit: '1', q, countrycodes: 'fr,mc', viewbox: '5.6,44.4,7.8,42.9', bounded: '1' }).forEach(([a, b]) => u.searchParams.set(a, b));
        const r = await fetch(u, { headers: { 'User-Agent': 'TeufySite/1.0 (+https://junior63122.github.io/teufy-instagram/)', 'Accept-Language': 'fr' }, signal: AbortSignal.timeout(12000) }).catch(() => null);
        if (!r?.ok) { coupe = true; break; } // pas de réseau ou service refusé : on réessaiera au prochain passage
        [p] = await r.json().catch(() => []);
        await dort(1100);
        if (p) break;
      }
      if (!coupe) {
        cache[k] = p ? { lat: +(+p.lat).toFixed(5), lng: +(+p.lon).toFixed(5), le: new Date().toISOString() } : { introuvable: true, v: 2, le: new Date().toISOString(), ...(s.adresse ? { adr: true } : {}) };
        if (p) trouves++;
      }
    }
    let g = cache[k];
    // 23/11/2026 (testeur fiches : une rencontre d'échecs à Marseille placée dans les Alpes, à 150 km) : une position trop loin
    // de la ville de la soirée est fausse (homonyme trouvé dans la zone de recherche de la Côte) et n'est pas utilisée.
    if (g && !g.introuvable) {
      const centre = CENTRES.find(([re]) => re.test(s.ville || ''));
      const km = centre ? Math.hypot((g.lat - centre[1]) * 111, (g.lng - centre[2]) * 80) : 0;
      const dansCote = g.lng > 5.6 && g.lng < 7.8 && g.lat > 42.9 && g.lat < 44.4;
      if ((centre && km > 40) || (!centre && s.zone && s.zone !== 'cote' && dansCote)) g = null;
    }
    if (g && !g.introuvable) Object.assign(s, { lat: g.lat, lng: g.lng, approx: false });
    // Lot vérité (09/12/2026, « La Séguinière, Valbonne » placée à La Gaude, à 15 km) : une position de la carte qui contredit la ville
    // annoncée (à plus de 8 km) et tombe dans une autre commune (à moins de 3 km de son centre) donne la ville du lieu.
    if (g && !g.introuvable && !g.ia) { const c = communeDuPoint(g.lat, g.lng, s.ville); if (c) Object.assign(s, { ville: c, _ville_annoncee: s.ville }); }
    else {
      const [, lat, lng] = CENTRES.find(([re]) => re.test(`${s.ville} ${s.lieu}`)) || [null, null, null];
      // Ville inconnue : aucune position (jamais Nice par défaut : « près de moi » la mettait à quelques mètres).
      if (lat == null) { Object.assign(s, { lat: null, lng: null, approx: true }); continue; }
      const d = parseInt(h(s.lieu || s.nom), 16); // décalage stable : deux lieux d'une même ville ne se superposent pas
      Object.assign(s, { lat: +(lat + ((d % 100) - 50) * 0.00008).toFixed(5), lng: +(lng + ((Math.floor(d / 256) % 100) - 50) * 0.00011).toFixed(5), approx: true });
    }
  }
  // Lieux introuvables sur OpenStreetMap : on demande à l'IA, et on ne garde que les positions sûres
  // (confiance ≥ 0,8 et à moins de 15 km du centre de la ville annoncée).
  const restants = [...new Map(soirees.filter((x) => x.approx && x.lieu && !cache[cleLieu(x)]?.ia).map((x) => [cleLieu(x), x])).values()].slice(0, 40);
  if (restants.length && (process.env.GEMINI_API_KEY || '').trim()) {
    const r = await gemini([{ text: `Coordonnées GPS de ces lieux de soirée (clubs, bars, salles, plages) de la Côte d'Azur. Réponds en JSON {"lieux":[{"n":numéro,"lat":nombre|null,"lng":nombre|null,"confiance":0..1}]}. Mets null et une confiance basse si tu n'es pas sûr : ne devine jamais.\n${restants.map((x, i) => `${i + 1}. ${x.lieu}${x.adresse ? `, ${x.adresse}` : ''}, ${x.ville}`).join('\n')}` }]);
    let ok = 0;
    for (const l of r?.lieux || []) {
      const x = restants[l.n - 1];
      if (!x) continue;
      const k = cleLieu(x);
      const [, clat, clng] = CENTRES.find(([re]) => re.test(`${x.ville} ${x.lieu}`)) || [null, 43.7009, 7.2683];
      const km = Math.hypot((l.lat - clat) * 111, (l.lng - clng) * 80);
      if (typeof l.lat === 'number' && typeof l.lng === 'number' && l.confiance >= 0.8 && km < 15) {
        cache[k] = { lat: +l.lat.toFixed(5), lng: +l.lng.toFixed(5), le: new Date().toISOString(), ia: true };
        ok++;
      } else cache[k] = { ...(cache[k] || { introuvable: true, v: 2, le: new Date().toISOString() }), ia: true };
    }
    for (const x of soirees) { const g = cache[cleLieu(x)]; if (g && !g.introuvable && x.approx) Object.assign(x, { lat: g.lat, lng: g.lng, approx: false }); }
    if (ok) log(`Site : ${ok} lieu(x) placé(s) grâce à l'IA`);
  }
  await writeFile(GEO, JSON.stringify(cache, null, 1) + '\n');
  if (requetes) log(`Site : carte, ${trouves} lieu(x) trouvé(s) sur OpenStreetMap${coupe ? ' (service injoignable : positions approximatives en attendant)' : ''}`);
}

// --- Autour de la soirée : parkings, arrêts de tram, de bus, gares, vélos et taxis (OpenStreetMap / Overpass).
const PROCHES = path.join(ROOT, 'contenus', 'lieux-proches.json');
const UA = 'TeufySite/1.0 (+https://junior63122.github.io/teufy-instagram/)';
const SERVEURS_OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
export async function aProximite(soirees, log) {
  const cache = lire(PROCHES, {});
  const lieux = new Map();
  for (const s of soirees) if (!s.approx && s.lat) lieux.set(`${s.lat},${s.lng}`, s);
  let n = 0, coupe = false, echecs = 0;
  for (const [k, s] of lieux) {
    if (cache[k] && Date.now() - Date.parse(cache[k].le) < 60 * 864e5) continue;
    if (n >= 40 || coupe || !tempsOk()) break;
    n++;
    const a = (r) => `(around:${r},${s.lat},${s.lng})`;
    const q = `[out:json][timeout:25];(nwr${a(800)}[amenity=parking][access!~"^(private|customers|no)$"];node${a(900)}[railway~"^(tram_stop|station|halt)$"];node${a(500)}[highway=bus_stop];node${a(600)}[amenity~"^(bicycle_rental|taxi)$"];);out center tags 120;`;
    // Plusieurs serveurs Overpass (le principal est souvent saturé) ; on n'abandonne qu'après 3 lieux en échec d'affilée.
    let d = null;
    for (const serveur of SERVEURS_OVERPASS) {
      const r = await fetch(serveur, { method: 'POST', body: `data=${encodeURIComponent(q)}`, headers: { 'content-type': 'application/x-www-form-urlencoded', 'User-Agent': UA }, signal: AbortSignal.timeout(60000) }).catch(() => null);
      d = r?.ok ? await r.json().catch(() => null) : null;
      if (d) break;
    }
    if (!d) { echecs++; if (echecs >= 3) { coupe = true; break; } continue; }
    echecs = 0;
    const m = (la, lo) => Math.round(Math.hypot((la - s.lat) * 111320, (lo - s.lng) * 111320 * Math.cos(s.lat * Math.PI / 180)));
    const el = (d.elements || []).map((e) => ({ t: e.tags || {}, la: e.lat ?? e.center?.lat, lo: e.lon ?? e.center?.lon })).filter((e) => e.la).map((e) => ({ ...e, m: m(e.la, e.lo) })).sort((x, y) => x.m - y.m);
    // 09/12/2026 : un même parking nommé (plusieurs entrées ou niveaux dans OpenStreetMap) n'est listé qu'une fois.
    const vusP = new Set();
    const parkings = el.filter((e) => e.t.amenity === 'parking' && (e.t.name || ['underground', 'multi-storey'].includes(e.t.parking)))
      .filter((e) => { const n = (e.t.name || '').trim().toLowerCase(); if (!n) return true; if (vusP.has(n)) return false; vusP.add(n); return true; }).slice(0, 3)
      .map((e) => ({ nom: e.t.name || '', type: e.t.parking || '', payant: e.t.fee === 'no' ? false : e.t.fee ? true : null, m: e.m }));
    const transports = [];
    for (const e of el.filter((x) => x.t.railway || x.t.highway === 'bus_stop')) {
      const type = e.t.railway === 'tram_stop' ? 'tram' : e.t.railway ? 'train' : 'bus';
      if (!e.t.name || transports.some((x) => x.nom === e.t.name && x.type === type)) continue;
      if (transports.filter((x) => x.type === type).length >= (type === 'train' ? 1 : 2)) continue;
      transports.push({ nom: e.t.name, type, m: e.m, lignes: e.t.route_ref || '' });
    }
    const velo = el.find((e) => e.t.amenity === 'bicycle_rental');
    const taxi = el.find((e) => e.t.amenity === 'taxi');
    cache[k] = { le: new Date().toISOString(), parkings, transports: transports.sort((x, y) => x.m - y.m).slice(0, 4), velo: velo ? { nom: velo.t.name || '', m: velo.m } : null, taxi: taxi ? { nom: taxi.t.name || '', m: taxi.m } : null };
    await dort(1500);
  }
  await writeFile(PROCHES, JSON.stringify(cache, null, 1) + '\n');
  for (const s of soirees) s.proches = s.approx ? null : cache[`${s.lat},${s.lng}`] || null;
  if (n) log(`Site : parkings et transports cherchés autour de ${n} lieu(x)${coupe ? ' (service injoignable, on réessaiera)' : ''}`);
}

// --- Partenaires : nom lu sur le logo par l'IA, puis fiche (type, ville, adresse, description) trouvée sur le web.
// Sert aux rubriques « Pour un date », « Restaurants » et « Activités » (uniquement des partenaires de Teufy).
const PART_INFOS = path.join(ROOT, 'contenus', 'partenaires-infos.json');
const CATEGORIES = ['restaurant', 'bar', 'rooftop', 'club', 'beach-club', 'activite', 'hotel', 'organisateur', 'festival', 'artiste', 'media', 'marque', 'service', 'personne', 'autre'];
async function identifierPartenaires(log, { ig = null, api = {} } = {}) {
  const P = lire(path.join(ROOT, 'contenus', 'partenaires.json'), { liste: [] });
  const infos = lire(PART_INFOS, {});
  const cle = !!(process.env.GEMINI_API_KEY || '').trim();
  let lus = 0, fiches = 0;
  if (cle) {
    for (const x of P.liste || []) {
      if (infos[x.fichier]?.lu || x.nom) continue;
      if (!tempsOk()) break;
      const f = path.join(ROOT, x.fichier);
      if (!existsSync(f)) continue;
      const r = await gemini([{ inline_data: { mime_type: 'image/png', data: readFileSync(f).toString('base64') } }, { text: "Logo d'un partenaire de Teufy, guide des soirées de la Côte d'Azur (club, bar, restaurant, plage, organisateur…). Quel nom est écrit sur ce logo ? JSON {\"nom\": string|null, \"confiance\": 0..1}. null si illisible : n'invente pas." }]);
      if (!r) break;
      infos[x.fichier] = { lu: true, nom: r.confiance >= 0.7 && r.nom ? String(r.nom).trim() : '' };
      lus++;
    }
    const aChercher = Object.entries(infos).filter(([, v]) => v.nom && !v.fiche).slice(0, 36);
    const SCHEMA = '{"lieux":[{"n":numéro,"trouve":bool,"categorie":"' + CATEGORIES.join('|') + '","ville":string,"adresse":string,"instagram":string,"site":string,"description":string,"date":bool,"date_raison":string,"prix":"€|€€|€€€|€€€€|"}]}';
    for (let i = 0; i < aChercher.length && tempsOk(); i += 6) {
      const lot = aChercher.slice(i, i + 6);
      const liste = lot.map(([, v], j) => `${j + 1}. ${v.nom}`).join('\n');
      const web = await gemini([{ text: `Ces établissements et marques sont partenaires d'un guide des soirées de la Côte d'Azur (Nice, Cannes, Antibes, Monaco). Pour chacun, trouve ce que c'est (restaurant, bar, club, plage, activité, organisateur…), la ville, l'adresse, le compte Instagram et le site officiels, et ce qu'on y fait.\n${liste}` }], { recherche: true });
      if (!web) break;
      const r = await gemini([{ text: `Partenaires :\n${liste}\n\nRésultats de recherche :\n${web}\n\nRéponds en JSON ${SCHEMA}. description : 1 à 2 phrases factuelles en français (ce qu'on y trouve, l'ambiance), sans superlatif inventé. date = true seulement si c'est un lieu agréable pour un rendez-vous à deux (restaurant, rooftop, bar à cocktails, plage, activité), avec date_raison en une phrase. trouve = false si tu n'es pas sûr de quel établissement il s'agit. N'invente rien : chaîne vide si inconnu.` }]);
      for (const l of r?.lieux || []) {
        const e = lot[l.n - 1];
        if (!e) continue;
        infos[e[0]].fiche = l.trouve && CATEGORIES.includes(l.categorie) ? { categorie: l.categorie, ville: l.ville || '', adresse: l.adresse || '', instagram: String(l.instagram || '').replace(/^.*instagram\.com\//, '').replace(/[/@?].*$/, '').replace(/^@/, ''), site: /^https?:\/\//.test(l.site || '') ? l.site : '', description: l.description || '', date: !!l.date, date_raison: l.date_raison || '', prix: l.prix || '' } : { inconnu: true };
        fiches++;
      }
    }
  }
  // Comptes Instagram suivis par Teufy (contenus/partenaires-comptes.json) : profil via l'API (nom, bio, site, photo),
  // puis fiche (type, ville, adresse, description) trouvée sur le web. Quelques dizaines par passage, gardés en cache.
  // Partenaires payants (Stripe, src/paiements.mjs) : ajoutés aux comptes suivis → profil et logo récupérés automatiquement.
  const C0 = lire(path.join(ROOT, 'contenus', 'partenaires-comptes.json'), { comptes: [] }).comptes || [];
  const C = [...C0, ...PAYANTS().filter((p) => p.instagram && !C0.some((c) => c.instagram === p.instagram)).map((p) => ({ instagram: p.instagram, nom: p.etablissement }))];
  let profils = 0, fichesIg = 0;
  if (ig && api.businessDiscovery) {
    await mkdir(path.join(SITE, 'partenaires', 'ig'), { recursive: true });
    for (const c of C.filter((x) => !infos[`ig:${x.instagram}`]?.profil).slice(0, 60)) {
      if (!tempsOk()) break;
      const k = `ig:${c.instagram}`;
      try {
        const bd = await api.businessDiscovery(c.instagram, ig);
        const photo = path.join(SITE, 'partenaires', 'ig', `${c.instagram.replace(/[^a-z0-9_.-]/gi, '_')}.jpg`);
        let fichier = '';
        if (bd?.profile_picture_url) {
          const r = await fetch(bd.profile_picture_url, { signal: AbortSignal.timeout(15000) }).catch(() => null);
          if (r?.ok) { const tmp = `${photo}.src`; await writeFile(tmp, Buffer.from(await r.arrayBuffer())); const x = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-vf', 'scale=160:160', '-q:v', '4', photo]); spawnSync('rm', ['-f', tmp]); if (x.status === 0) fichier = path.relative(ROOT, photo); }
        }
        infos[k] = { ...(infos[k] || {}), profil: { nom: bd?.name || '', bio: (bd?.biography || '').slice(0, 300), site: bd?.website || '', abonnes: bd?.followers_count ?? null, fichier } };
        profils++;
      } catch (err) {
        if (/rate|limit|\(#4\)|\(#32\)/i.test(err.message)) break; // limite de l'API : on continue au prochain passage
        infos[k] = { ...(infos[k] || {}), profil: { absent: true } }; // compte personnel (non professionnel) : pas de profil public via l'API
      }
    }
  }
  if (cle) {
    const SCHEMA = '{"lieux":[{"n":numéro,"trouve":bool,"categorie":"' + CATEGORIES.join('|') + '","ville":string,"adresse":string,"site":string,"description":string,"date":bool,"date_raison":string,"prix":"€|€€|€€€|€€€€|"}]}';
    const aFicher = C.filter((x) => !infos[`ig:${x.instagram}`]?.fiche).slice(0, 64);
    for (let i = 0; i < aFicher.length && tempsOk(); i += 8) {
      const lot = aFicher.slice(i, i + 8);
      const liste = lot.map((x, j) => { const pr = infos[`ig:${x.instagram}`]?.profil || {}; return `${j + 1}. @${x.instagram}${x.nom || pr.nom ? ` (${pr.nom || x.nom})` : ''}${pr.bio ? ` · bio : ${pr.bio.replace(/\s+/g, ' ')}` : ''}${pr.site ? ` · ${pr.site}` : ''}`; }).join('\n');
      const web = await gemini([{ text: `Ces comptes Instagram sont suivis par un guide des soirées de la Côte d'Azur (Nice, Cannes, Antibes, Monaco, Toulon). Pour chacun, trouve ce que c'est (restaurant, bar, club, plage, activité, organisateur, DJ, service…), la ville, l'adresse et le site officiel, et ce qu'on y fait.\n${liste}` }], { recherche: true });
      if (!web) break;
      const r = await gemini([{ text: `Comptes :\n${liste}\n\nRésultats de recherche :\n${web}\n\nRéponds en JSON ${SCHEMA}. categorie « personne » pour un particulier ou un influenceur sans activité professionnelle publique ; « service » pour VTC, sécurité, location, photographe… description : 1 à 2 phrases factuelles en français, sans superlatif inventé. date = true seulement pour un lieu ou une activité agréable pour un rendez-vous à deux (restaurant, rooftop, bar à cocktails, plage, activité), avec date_raison en une phrase. trouve = false si tu n'es pas sûr. N'invente rien : chaîne vide si inconnu.` }]);
      if (!r?.lieux) break;
      for (const l of r.lieux) {
        const x = lot[l.n - 1];
        if (!x) continue;
        const k = `ig:${x.instagram}`;
        infos[k] = { ...(infos[k] || {}), fiche: l.trouve && CATEGORIES.includes(l.categorie) ? { categorie: l.categorie, ville: l.ville || '', adresse: l.adresse || '', site: /^https?:\/\//.test(l.site || '') ? l.site : '', description: l.description || '', date: !!l.date, date_raison: l.date_raison || '', prix: l.prix || '' } : { inconnu: true } };
        fichesIg++;
      }
    }
  }
  await writeFile(PART_INFOS, JSON.stringify(infos, null, 1) + '\n');
  if (lus || fiches || profils || fichesIg) log(`Site : partenaires, ${lus} logo(s) lu(s), ${profils} profil(s) Instagram, ${fiches + fichesIg} fiche(s) trouvée(s)`);
  const norm = (x) => sansAccent(x).replace(/[^a-z0-9]/g, '');
  const logos = (P.liste || []).map((x) => { const i = infos[x.fichier] || {}; const f = i.fiche && !i.fiche.inconnu ? i.fiche : null; return { ...x, nom: x.nom || i.nom || '', ...(f || {}), instagram: x.instagram || f?.instagram || '' }; });
  const comptes = C.map((c) => {
    const i = infos[`ig:${c.instagram}`] || {}; const pr = i.profil || {}; const f = i.fiche && !i.fiche.inconnu ? i.fiche : null;
    return { fichier: pr.fichier || '', nom: c.nom || pr.nom || c.instagram, instagram: c.instagram, ...(f || {}), site: f?.site || pr.site || '', suivi: true };
  });
  // Partenaires payants en tête de la vitrine (mise en avant achetée), marqués comme tels.
  const payant = (x) => PAYANTS().find((p) => (p.instagram && p.instagram === x.instagram) || norm(p.etablissement) === norm(x.nom || ''));
  return fusionnerPartenaires(logos, comptes).filter((x) => x.categorie !== 'personne').map((x) => (payant(x) ? { ...x, payant: payant(x).formule } : x)).sort((a, b) => !!b.payant - !!a.payant);
}

// Panel tour 29 (organisateurs, /partenaires/) : le logo « L'étoile » (club de Nice) était fusionné par son seul nom avec le
// compte @letoilecannes (un bar de Cannes) : un gérant qui cliquait tombait chez un autre commerce. Un logo et un compte suivi
// ne sont fusionnés que s'ils ont le même compte Instagram, ou le même nom ET la même ville connue. Un même partenaire présent
// deux fois (logo et compte, « Makao » / « Makao Klub », « Barrel Pub » / « Barrel Pub Cannes ») ne s'affiche qu'une fois :
// même nom de base (sans « club », « café », « pub », la ville…) et même ville ; une fiche sans ville ni type (logo non
// identifié) qui porte le nom de base d'une fiche connue est retirée, sans lui prêter la ville de l'autre. Le compte Instagram
// gardé est celui que Teufy suit (vérifié), pas celui deviné sur le web. Un nom lu sur un logo sans au moins 3 lettres (« 89 »)
// n'est jamais affiché.
const MOTS_PARTENAIRE = /\b(?:le|la|les|l|du|de|des|d|the|club|klub|nightclub|cafe|restaurant|resto|bar|pub|beach|party|room|lounge|rooftop|nice|cannes|antibes|monaco|toulon|juan|les|pins|cote|azur)\b/g;
export const nomDeBase = (nom = '') => sansAccent(nom).replace(/[’']/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(MOTS_PARTENAIRE, ' ').replace(/\s+/g, '');
const villeNorm = (v = '') => sansAccent(v).replace(/[^a-z]/g, '');
export const nomPartenaireLisible = (nom = '') => (String(nom).match(/\p{L}/gu) || []).length >= 3;
export function fusionnerPartenaires(logos = [], comptes = []) {
  const norm = (x) => sansAccent(x).replace(/[^a-z0-9]/g, '');
  const K = comptes.map((x) => ({ ...x })), suivis = new Set(K.filter((c) => c.suivi).map((c) => c.instagram));
  const L = logos.map((x) => ({ ...x, igSuivi: !!(x.instagram && suivis.has(x.instagram)) }));
  const memeVille = (a, b) => !!(a.ville && b.ville && villeNorm(a.ville) === villeNorm(b.ville));
  const memePartenaire = (a, b) => {
    const na = nomDeBase(a.nom), nb = nomDeBase(b.nom);
    if (!na || !nb || !memeVille(a, b) || (a.categorie && b.categorie && a.categorie !== b.categorie)) return false; // « Naya Cannes » (service VIP) n'est pas le club
    return na === nb || (Math.min(na.length, nb.length) >= 5 && (na.includes(nb) || nb.includes(na)));
  };
  const completer = (l, c) => {
    for (const [a, b] of Object.entries(c)) if (!l[a] && b) l[a] = b;
    if (c.suivi && c.instagram && !l.igSuivi) { l.instagram = c.instagram; l.igSuivi = true; } // compte suivi par Teufy : prime sur un identifiant trouvé sur le web
    c.fusionne = true;
  };
  for (const c of K) {
    const l = L.find((x) => (x.instagram && x.instagram === c.instagram) || (x.nom && norm(x.nom) === norm(c.nom) && memeVille(x, c)))
      || L.find((x) => memePartenaire(x, c));
    if (l) completer(l, c);
  }
  const connu = (x) => !!(x.ville || x.categorie);
  const tous = [...L, ...K.filter((c) => !c.fusionne)].filter((x) => nomPartenaireLisible(x.nom));
  // Doublons restants : deux fiches connues de même nom de base et même ville → une seule ; puis une fiche sans ville ni type
  // au nom d'une fiche gardée → fondue dans celle-ci (son logo complète la fiche s'il lui manque une image).
  const memeNom = (a, b) => (nomDeBase(a.nom) && nomDeBase(a.nom) === nomDeBase(b.nom)) || norm(a.nom) === norm(b.nom);
  const garde = [];
  for (const x of [...tous.filter(connu), ...tous.filter((y) => !connu(y))]) {
    const autre = garde.find((g) => memePartenaire(g, x)) || (!connu(x) && garde.find((g) => memeNom(g, x)));
    if (autre) completer(autre, x); else garde.push(x);
  }
  // Panel tour 31 (organisateurs : « Le Bar Éphémère » deux fois, Bar · Antibes d'après une fiche du web et Organisateur · Biot, compte
  // suivi par Teufy) : même nom exact, l'un organisateur au compte suivi par Teufy : une seule carte, celle du compte suivi.
  const unique = garde.filter((x) => !garde.some((g) => g !== x && (g.igSuivi || g.suivi) && !(x.igSuivi || x.suivi) && g.categorie === 'organisateur' && norm(g.nom) === norm(x.nom) && (completer(g, { fichier: x.fichier }) || true)));
  return unique.map(({ fusionne, suivi, igSuivi, ...x }) => x);
}

// --- Clubs et bars de la Côte d'Azur et du Var : annuaire (recherche web, partenaires, lieux de l'agenda) et tendance
// du moment (engagement Instagram récent, surtout les commentaires, et nombre de soirées à venir). Cache : contenus/lieux-nuit.json.
const LIEUX = path.join(ROOT, 'contenus', 'lieux-nuit.json');
const cleFusion = (l) => `${l?.nom || ''}|${l?.ville || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9|]+/g, '');
// 20/12/2026 (« virage mythique de la F1 », La Rascasse, remis par la recherche web de la semaine alors que le panel 6 l'avait retiré
// à la main le 08/12) : la description d'un lieu trouvé par la recherche web passe par le même nettoyage que les soirées
// (sansPhrasesCreuses : « enflamme ») et perd les adjectifs de jugement « mythique » et « légendaire ».
export const descriptionLieuPropre = (d) => (typeof d === 'string' && d
  ? sansPhrasesCreuses(d.replace(/\s+(?:mythiques?|l[ée]gendaires?)\b/giu, '').replace(/\b(?:mythiques?|l[ée]gendaires?)\s+/giu, '')).replace(/\s{2,}/g, ' ').trim()
  : d);
/** Lieux de la recherche web ajoutés aux lieux connus, sans jamais réduire la liste (une recherche ratée ne vide pas l'annuaire). */
export function ajouterLieuxWeb(anciens = [], nouveaux = []) {
  const par = new Map((anciens || []).filter((l) => l?.nom).map((l) => [cleFusion(l), l.description ? { ...l, description: descriptionLieuPropre(l.description) } : l]));
  for (const l0 of nouveaux || []) if (l0?.nom) { const l = l0.description ? { ...l0, description: descriptionLieuPropre(l0.description) } : l0; const k = cleFusion(l); const a = par.get(k) || {}; par.set(k, { ...a, ...Object.fromEntries(Object.entries(l).filter(([, v]) => v !== '' && v != null)) }); }
  return [...par.values()];
}
// Panel tour 24 (Honey Club affiché « Salle de concert » d'après une fiche Songkick notée « _fiabilite: faible » alors qu'OpenStreetMap
// le classe boîte de nuit) : le type d'une source faible ne remplace jamais celui d'une source plus fiable (la carte OpenStreetMap).
// Une correction de l'équipe sans mention de fiabilité garde le dernier mot, comme avant.
// Panel tour 25 (lot données, /clubs-bars/ : Le Kosma et Down Town Club en « Bar », Up Town Bar en « Club ») : le nom du lieu dit
// son type (« Club » ou « Bar » dans le nom) : il prime sur une source moyenne ou faible, entre club et bar seulement (un beach club,
// un rooftop ou un lounge gardent leur type). Une correction de l'équipe de fiabilité haute garde le dernier mot.
export function typeDuNom(nom = '') {
  const n = sansAccent(nom).replace(/[^a-z0-9]+/g, ' ').trim();
  const club = /\b(?:club|nightclub|discotheque|disco)\b/.test(n) && !/\bbeach club\b/.test(n), bar = /\bbar\b/.test(n);
  return club && !bar ? 'club' : bar && !club ? 'bar' : '';
}
export const typeSelonNom = (l = {}) => { const t = typeDuNom(l.nom); return t && ['bar', 'club'].includes(l.type) && !l.typeEquipe ? t : l.type; };
// Panel tour 25 (lot données, Balancia Bar : « selon Privateaser ; ouverture actuelle à confirmer » visible, en 6 langues) : une note
// interne entre parenthèses (source citée, « à confirmer ») n'est jamais affichée, dans aucune langue.
const RE_NOTE_INTERNE = /\s*[(（][^()（）]*(?:\bselon\b|\bd'apr[eè]s\b|according to|secondo|seg[uú]n|حسب|根据|[àa] confirmer|to be confirmed|da confermare|por confirmar|غير مؤكد|待确认)[^()（）]*[)）]/giu;
export const sansNoteInterne = (x) => (typeof x === 'string' ? x.replace(RE_NOTE_INTERNE, '').replace(/\s+([.!?。！？])/gu, '$1').trim() : x);
export const typeManuelRetenu = (l = {}, m = {}) => !m.type || String(m._fiabilite || '').toLowerCase() !== 'faible' || !l.typeOsm;
const TYPES_LIEUX = ['club', 'bar', 'rooftop', 'beach-club', 'bar-a-cocktails', 'pub', 'lounge', 'salle'];
const ZONES_LIEUX = ['Nice, Villefranche-sur-Mer, Saint-Laurent-du-Var, Cagnes-sur-Mer', 'Cannes, Le Cannet, Mandelieu, Antibes, Juan-les-Pins, Golfe-Juan', 'Monaco, Monte-Carlo, Beausoleil, Menton', 'Toulon, La Seyne-sur-Mer, Hyères, Six-Fours, Sanary, Bandol', 'Fréjus, Saint-Raphaël, Sainte-Maxime, Saint-Tropez, Ramatuelle'];
// Après la soirée : où manger tard (ouvert après 2 h) et les afters (ouverts à partir de 5 h ou soirées after).
// Recherche web une fois par semaine ; on ne garde QUE les lieux avec des horaires publiés et une source vérifiable.
// Partenaires payants actifs (contenus/partenaires-payants.json, tenu à jour depuis Stripe par src/paiements.mjs).
const PAYANTS = () => (lire(path.join(ROOT, 'contenus', 'partenaires-payants.json'), { partenaires: [] }).partenaires || []).filter((p) => p.actif);
const NUIT_TARDIVE = path.join(ROOT, 'contenus', 'nuit-tardive.json');
let TARDIFS = [];
let LIEUX_TOUS = []; // tous les lieux (pour « Après ce lieu »)
// Pastilles du menu : nombre de soirées par soir (3 prochains jours) et dates des dernières actus (lues par app.js).
let NOTIF = { soirs: {}, actus: [] };
// Nombre de soirées à venir par rubrique du menu (petits chiffres gris à côté des villes, styles, week-end…).
let COMPTES_NAV = {};
// Comité marketing, 21/12/2026 (« selection-etudiante-vide ») : une rubrique du menu marquée ici n'apparaît dans les menus (barre,
// menu du téléphone, pied de page) que si elle a au moins une soirée à venir à la construction ; elle revient seule dès qu'une
// soirée y entre. La page reste consultable par un lien direct (message neutre, noindex, hors du plan du site : pageSelection).
export const MENU_SI_NON_VIDE = new Set(['soirees-etudiantes/']);
let COMPTES_NAV_PRETS = false; // compteurs pas encore calculés (rendu hors construction) : on ne retire rien
export const lienMenuVisible = (d, comptes = COMPTES_NAV_PRETS ? COMPTES_NAV : null) => !MENU_SI_NON_VIDE.has(d) || !comptes || (comptes[d] || 0) > 0;
// Nuit d'une soirée (clé de la pastille « Ce soir ») : son jour, ou la veille si elle commence avant 6 h (heure de Paris).
// 24/12/2026 (scénario « pastille Ce soir à 2 h », 3 pour 2) : la nuit se lit sur l'heure de début réelle (début - 6 h, à Paris), jamais
// sur x.jour moins un jour : x.jour est déjà le jour de l'affiche pour un début avant 4 h (nuitDeLAffiche), d'où un jour de trop.
export const nuitDe = (x) => (!x.heureInconnue && heureParis(x.debut) < 6 && x.jour ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.parse(x.debut) - 6 * 3600e3)) : x.jour);
let NAV_FINS = {}; // fins (minutes depuis 1970, séparées par des virgules) des soirées de chaque compteur qui finissent dans les 30 h (FINS_FENETRE_H)
// Fins (ms → minutes) des soirées d'une liste qui se terminent avant t + 30 h : fin publiée ou de spectacle (finAffichage), sinon début + 6 h
// (même durée que le navigateur). Chaîne vide si aucune.
// 30/12/2026 (veille : partie fixe de l'accueil à 115 370 o pour 113 864, 25 listes pendant la semaine du Nouvel An) : écart nul écrit
// vide (« 29977890,90,,239 » ; +'' vaut 0 dans site/app.js, rien ne change côté page) et fenêtre de 30 h au lieu de 48 : le site est
// reconstruit chaque heure de 9 h à 23 h UTC, la plus longue nuit sans reconstruction fait 11 h.
export const FINS_FENETRE_H = 30;
export function finsProches(liste = [], t = Date.now()) {
  return (liste || []).map((x) => finAffichage(x) ?? Date.parse(x.debut) + 6 * 3600e3).filter((f) => Number.isFinite(f) && f < t + FINS_FENETRE_H * 3600e3).map((f) => Math.round(f / 6e4)).sort((a, b) => a - b).map((f, i, l) => (i ? f - l[i - 1] || '' : f)).join(',');
}
// 26/12/2026 (budget de la partie fixe de l'accueil dépassé de 1 191 o par ces listes, répétées dans le menu) : écarts successifs
// en minutes (la 1re valeur est absolue), additionnés par site/app.js ; les fins restent triées.
const attrFins = (d) => (NAV_FINS[d] ? ` data-fins="${NAV_FINS[d]}"` : '');
let AVANTAGES = []; // offres partenaires en cours (page Avantages, menu, fiches des lieux)
// Données d'OpenStreetMap relevées sans IA par outils/nuit-tardive.mjs (robot « Lieux ») : plus de recherche Gemini.
// + adresses ajoutées par l'équipe (contenus/nuit-tardive-manuels.json, recherche web sourcée, 13/11/2026) : OpenStreetMap
// n'a pas les horaires de nuit de tous les snacks. Fermeture de chaque nuit calculée depuis les horaires publiés.
// Panel tour 30 (autres, concurrents : « Fleur de Sel Outils Avis   Crêperies » sur /ce-soir/) : les mots d'interface d'une page
// d'annuaire recopiés avec le nom (Outils, Avis, Photos, Itinéraire, Réserver…) et ce qui les suit (catégorie au pluriel) sont retirés
// au chargement (le robot réécrit contenus/nuit-tardive.json : la règle est dans le code). Un nom réduit à moins de 2 lettres reste tel quel.
const MOTS_ANNUAIRE = /\s+(?:Outils|Avis|Photos|Itin[ée]raire|R[ée]server|Appeler|Enregistrer|Partager|Site\s+web|Voir\s+le\s+menu)(?=\s|$).*$/u;
export const nomLieuPropre = (nom = '') => { const n0 = String(nom || '').replace(/\s{2,}/g, ' ').trim(), n = n0.replace(MOTS_ANNUAIRE, '').trim();
  return n.replace(/[^\p{L}]/gu, '').length >= 2 ? n : n0; };
export async function nuitTardive() {
  const osm = (lire(NUIT_TARDIVE, { lieux: [] }).lieux || []).map((x) => (x?.nom && nomLieuPropre(x.nom) !== x.nom ? { ...x, nom: nomLieuPropre(x.nom) } : x));
  const MAN = lire(path.join(ROOT, 'contenus', 'nuit-tardive-manuels.json'), { lieux: [] }), man = (MAN.lieux || []).filter((m) => m.nom && m.horaires && m.sources?.length);
  // Terrain 23/12 (D-09, Le Petit Bain à Hyères : resto « 19h–1h » ici, beach club sans horaires sur sa fiche) : une adresse que sa
  // source officielle contredit est retirée (« retirer », source et date de relecture dans le fichier) ; la fiche du lieu reste.
  const retires = new Set((MAN.retirer || []).filter((r) => r.nom && r.source).map((r) => `${slug(r.nom)}|${slug(r.ville || '')}`));
  const deja = new Set(osm.map((x) => `${slug(x.nom)}|${slug(x.ville || '')}`));
  for (const m of man) {
    if (deja.has(`${slug(m.nom)}|${slug(m.ville || '')}`)) continue;
    const H = lireHoraires(m.horaires); if (!H) continue;
    const fermetures = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
    for (const p of H.plages) { const [ah, am] = p.a.split(':').map(Number), [dh] = p.de.split(':').map(Number); const a = ah * 60 + am; if (p.de === '00:00' && (a === 0 || a >= 1439)) for (const j of p.j) fermetures[j] = 1440; else if (a <= 720 && (ah < dh || dh >= 12)) for (const j of p.j) fermetures[j] = Math.max(fermetures[j], a); }
    osm.push({ nom: m.nom, type: m.type || 'manger-tard', categorie: m.categorie || 'Snack', ville: m.ville, adresse: m.adresse || '', horaires: m.horaires, fermetures, lat: m.lat, lng: m.lng, instagram: m.instagram || '', site: m.site || '', source: m.sources[0], slug: slug(`${m.nom}-${m.ville}`) });
  }
  // Hors saison (contenus/saisons-nuit.json, 08/12/2026) : pas affiché comme ouvert tard en hiver.
  const { horsSaison } = await import('./guide.mjs');
  return osm.filter((x) => !horsSaison(x) && !horaireDouteux(x.horaires) && !retires.has(`${slug(x.nom)}|${slug(x.ville || '')}`));
}
async function lieuxDeNuit({ soirees, partenaires, ig, api, log, now }) {
  const cache = lire(LIEUX, { maj: null, lieux: [], insta: {} });
  const cle = !!(process.env.GEMINI_API_KEY || '').trim();
  // 1. Liste des lieux (une fois par semaine).
  if (cle && (!cache.maj || now - Date.parse(cache.maj) > 7 * 864e5)) {
    const trouves = [];
    for (const z of ZONES_LIEUX) {
      if (!tempsOk()) break;
      const web = await gemini([{ text: `Liste les boîtes de nuit, bars de nuit, bars à cocktails, rooftops, beach clubs et pubs où sortent les 18-30 ans à ${z} (lieux ouverts actuellement). Pour chacun : nom exact, type, ville, adresse, compte Instagram officiel, site, et en une phrase ce qu'on y trouve (ambiance, musique).` }], { recherche: true });
      if (!web) continue;
      const r = await gemini([{ text: `Lieux :\n${web}\n\nRéponds en JSON {"lieux":[{"nom":string,"type":"${TYPES_LIEUX.join('|')}","ville":string,"adresse":string,"instagram":string,"site":string,"description":string}]}. N'invente rien : chaîne vide si inconnu. description : une phrase factuelle en français. Exclus les lieux fermés définitivement.` }]);
      for (const l of r?.lieux || []) if (l.nom && TYPES_LIEUX.includes(l.type)) trouves.push({ ...l, instagram: String(l.instagram || '').replace(/^.*instagram\.com\//, '').replace(/[/@?].*$/, '').replace(/^@/, '').toLowerCase(), site: /^https?:\/\//.test(l.site || '') ? l.site : '' });
    }
    // 11/12/2026 : une recherche pauvre (3 lieux trouvés) avait remplacé les 52 lieux connus et vidé l'annuaire. On fusionne :
    // un lieu retrouvé est mis à jour, un lieu non retrouvé est gardé (seuls les lieux démentis sont retirés, lieux-verite.mjs).
    if (trouves.length) { cache.lieux = ajouterLieuxWeb(cache.lieux, trouves); cache.maj = now.toISOString(); log(`Site : ${trouves.length} clubs et bars trouvés, ${cache.lieux.length} au total`); }
  }
  // 2. On complète avec les partenaires (clubs, bars, rooftops, plages) et les lieux qui ont des soirées à venir.
  const norm = (x) => sansAccent(x).replace(/\b(le|la|les|l|club|bar|nice|cannes|monaco)\b/g, '').replace(/[^a-z0-9]/g, '');
  const tous = [...cache.lieux];
  for (const l of tous) if (lienMortConnu(l.site)) l.site = ''; // site mort connu (lot données du tour 2) : jamais de lien cassé
  const trouver = (nom, ville) => tous.find((l) => norm(l.nom) && norm(l.nom) === norm(nom) && (!ville || !l.ville || sansAccent(l.ville).slice(0, 4) === sansAccent(ville).slice(0, 4)));
  for (const p of partenaires || []) {
    if (!['club', 'bar', 'rooftop', 'beach-club'].includes(p.categorie)) continue;
    const l = trouver(p.nom, p.ville);
    if (l) Object.assign(l, { partenaire: true, instagram: l.instagram || p.instagram, photo: p.fichier }); else tous.push({ nom: p.nom, type: p.categorie, ville: p.ville || '', adresse: p.adresse || '', instagram: p.instagram || '', site: p.site || '', description: p.description || '', partenaire: true, photo: p.fichier });
  }
  // Carte OpenStreetMap (contenus/lieux-osm.json, robot Lieux, sans IA) : TOUTES les boîtes de nuit de nos villes sont
  // ajoutées ; un lieu classé « club » que la carte déclare bar ou pub devient un bar (une boîte de nuit n'est pas un bar
  // dansant, directeur 13/11/2026). L'équipe garde le dernier mot (lieux-manuels.json, appliqué juste après).
  // Monaco et Saint-Tropez (20/11/2026, directeur : « je veux toutes les boîtes de nuit et bars de Monaco et de
  // Saint-Tropez ») : les bars et pubs de la carte entrent aussi dans l'annuaire, pas seulement les boîtes.
  const BARS_OSM = new Set((['Monaco', 'Monte-Carlo', 'Beausoleil', 'Saint-Tropez', 'Ramatuelle', 'Gassin']).map((v) => sansAccent(v)));
  for (const o of lire(path.join(ROOT, 'contenus', 'lieux-osm.json'), { lieux: [] }).lieux || []) {
    const l = trouver(o.nom, o.ville);
    if (l) {
      if (o.osm === 'nightclub') l.type = 'club'; else if (l.type === 'club') l.type = 'bar';
      l.typeOsm = o.osm || ''; // type donné par la carte (source fiable) : une source faible ne le remplace pas (typeManuelRetenu)
      if (!l.adresse && o.adresse) l.adresse = o.adresse;
      if (!l.site && o.site) l.site = o.site;
      if (o.horaires && !l.details?.horaires) l.horairesOsm = { horaires: o.horaires, source: o.source };
      if (!l.lat && o.lat) { l.lat = o.lat; l.lng = o.lng; }
    } else if (o.osm === 'nightclub' || BARS_OSM.has(sansAccent(o.ville || ''))) {
      tous.push({ nom: o.nom, type: o.osm === 'nightclub' ? 'club' : o.osm === 'pub' ? 'pub' : 'bar', typeOsm: o.osm || '', ville: o.ville, adresse: o.adresse || '', instagram: o.instagram || '', site: o.site || '', description: '', source_carte: o.source, lat: o.lat, lng: o.lng, ...(o.horaires ? { horairesOsm: { horaires: o.horaires, source: o.source } } : {}) });
    }
  }
  // Lieux ajoutés par l'équipe (contenus/lieux-manuels.json) : jamais effacés par la mise à jour hebdomadaire.
  for (const m of lire(path.join(ROOT, 'contenus', 'lieux-manuels.json'), { lieux: [] }).lieux || []) {
    const l = trouver(m.nom, m.ville), propre = Object.fromEntries(Object.entries(m).filter(([k, v]) => !k.startsWith('_') && !['retirer', 'nouvelle_ville'].includes(k) && v !== ''));
    // « retirer » : lieu introuvable, fermé ou qui n'est pas un lieu de nuit (vérifié par l'équipe) : il quitte l'annuaire.
    if (m.retirer) { for (let i = tous.length - 1; i >= 0; i--) if (tous[i] === l || (norm(tous[i].nom) === norm(m.nom) && sansAccent(tous[i].ville || '').slice(0, 4) === sansAccent(m.ville || '').slice(0, 4))) tous.splice(i, 1); continue; }
    // Une correction (saison, nouvelle ville) qui ne trouve pas son lieu ne crée jamais un lieu fantôme (23/11/2026 : « Nice Partenaires »).
    if (l && !typeManuelRetenu(l, m)) delete propre.type;
    if (propre.type && String(m._fiabilite || '').toLowerCase() === 'haute') propre.typeEquipe = true; // panel tour 25 : le dernier mot de l'équipe
    if (l) Object.assign(l, propre); else if (m.type || m.adresse) tous.push({ instagram: '', site: '', description: '', ...propre }); else { console.error(`Lieu manuel sans correspondance : ${m.nom} (${m.ville})`); continue; }
    if (m.nouvelle_ville) (l || tous.at(-1)).ville = m.nouvelle_ville; // ville corrigée (la carte se trompait de commune)
  }
  for (const l of tous) { l.type = typeSelonNom(l); if (l.adresse) l.adresse = adresseSure(l.adresse); /* panel tour 28 : jamais « à confirmer » affiché */ if (l.description) l.description = sansAlcoolLieu(sansNoteInterne(l.description)); } // panel tour 25 : type d'après le nom, aucune note interne ; tour 27 : aucun alcool mis en avant
  for (const l of tous) { const p = PAYANTS().find((x) => (x.instagram && x.instagram === l.instagram) || (norm(x.etablissement) && norm(x.etablissement) === norm(l.nom))); if (p) Object.assign(l, { partenaire: true, formule: p.formule }); }
  for (const p of PAYANTS().filter((x) => x.ville && !tous.some((l) => (x.instagram && x.instagram === l.instagram) || norm(x.etablissement) === norm(l.nom)))) tous.push({ nom: p.etablissement, type: 'bar', ville: p.ville, adresse: '', instagram: p.instagram, site: '', description: '', partenaire: true, formule: p.formule });
  // Panel tour 26 : une fiche fusionnée (noms) retrouve les soirées écrites sous chacun de ses noms.
  const soireesDuLieu = (l) => { const ls = soirees.filter((s) => norm(s.lieu) && memeCommune(s.ville, l.ville) && (l.noms?.length ? l.noms : [l.nom]).some((n) => norm(n).length >= 3 && (norm(s.lieu) === norm(n) || norm(s.lieu).startsWith(norm(n)) || norm(n).startsWith(norm(s.lieu))))); l.soirees = ls.map((s) => s.id); { const c = {}; for (const x of ls) for (const st of x.styles || []) c[st] = (c[st] || 0) + 1; l.stylesSoirees = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k); } l.prochaines = ls.slice(0, 3).map((s) => ({ id: s.id, nom: s.nom })); l.soirs = ls.filter((s) => !s.heureInconnue).slice(0, 12).map((s) => [s.jour, heureIndex(heure(s.debut, TXT.fr)), s.id, s.nom]); };
  for (const l of tous) soireesDuLieu(l);
  // Comptes des lieux : seulement des comptes confirmés (12/11/2026, « @le109nice » n'existait pas). Le pseudo proposé
  // non confirmé est gardé à part (instagram_non_verifie) pour la vérification de nuit (outils/verifier-comptes.mjs).
  { const { compteLieuConfirme } = await import('./comptes.mjs');
    for (const l of tous) { const h = compteLieuConfirme(l); if (h !== (l.instagram || '')) { if (l.instagram && !h) l.instagram_non_verifie = l.instagram; l.instagram = h; } } }
  // Contrôle terrain du 09/12/2026 (lot vérité : « Nikki Beach Menton », « Le Club 55 » à Menton, « Le Sunset » à Beausoleil… inventés
  // par la recherche web, avec un faux site) : aucun site mort connu, quelle que soit la source ; un lieu sans aucune preuve (carte,
  // équipe, partenaire, soirée, compte confirmé, vérification, site qui porte son nom) n'est pas publié (src/lieux-verite.mjs).
  for (const l of tous) if (lienMortConnu(l.site)) l.site = '';
  { const { lieux: prouves, ecartes } = lieuxSources(tous); if (ecartes.length) log(`Site : ${ecartes.length} lieu(x) démenti(s) écarté(s) : ${ecartes.map((l) => `${l.nom} (${l.ville})`).join(', ').slice(0, 600)}`); tous.length = 0; tous.push(...prouves); }
  // 3. Engagement Instagram récent (40 comptes par passage, gardé 3 jours).
  if (ig && api.businessDiscovery) {
    // D'abord les lieux encore sans logo (jamais mesurés depuis l'ajout des logos), puis les mesures les plus anciennes.
    const sansLogo = (l) => !l.photo && !existsSync(path.join(SITE, 'lieux', `${l.instagram.replace(/[^a-z0-9._-]/g, '')}-176.webp`)) && !cache.insta[l.instagram]?.absent && !cache.insta[l.instagram]?.photo;
    const aMesurer = tous.filter((l) => l.instagram && (sansLogo(l) || !cache.insta[l.instagram]?.posts && !cache.insta[l.instagram]?.absent || !(cache.insta[l.instagram] && now - Date.parse(cache.insta[l.instagram].le) < 3 * 864e5)))
      .sort((a, b) => (sansLogo(b) - sansLogo(a)) || (Date.parse(cache.insta[a.instagram]?.le || 0)) - (Date.parse(cache.insta[b.instagram]?.le || 0))).slice(0, 60);
    for (const l of aMesurer) {
      if (!tempsOk()) break;
      try {
        const bd = await api.businessDiscovery(l.instagram, ig);
        const recents = (bd?.media?.data || []).filter((m) => now - Date.parse(m.timestamp) < 21 * 864e5);
        const moy = (k) => (recents.length ? recents.reduce((a, m) => a + (m[k] || 0), 0) / recents.length : 0);
        // Publications du lieu gardées pour les images : affiches des soirées annoncées (60 derniers jours) et la photo la
        // plus aimée du lieu (belle image de secours quand une soirée n'a aucune affiche). Jamais de vidéo en photo de lieu.
        const medias = (bd?.media?.data || []).filter((m) => m.media_url && m.media_type !== 'VIDEO');
        const posts = medias.filter((m) => now - Date.parse(m.timestamp) < 60 * 864e5).map((m) => ({ u: m.media_url, c: String(m.caption || '').slice(0, 400), t: m.timestamp }));
        const couv = [...medias].sort((a, b) => (b.like_count || 0) - (a.like_count || 0))[0];
        cache.insta[l.instagram] = { le: now.toISOString(), abonnes: bd?.followers_count ?? null, posts21: recents.length, likes: Math.round(moy('like_count')), commentaires: Math.round(moy('comments_count') * 10) / 10, photo: bd?.profile_picture_url || '', posts, couv: couv ? { u: couv.media_url, lien: couv.permalink || '' } : null };
      } catch (err) { if (/rate|limit|\(#4\)|\(#32\)/i.test(err.message)) break; cache.insta[l.instagram] = { le: now.toISOString(), absent: true }; }
    }
  }
  // 3 bis. Logo : la photo de profil Instagram du lieu (lue par l'API), copiée sur le site (les liens Instagram expirent).
  const dossierLogos = path.join(SITE, 'lieux');
  await mkdir(dossierLogos, { recursive: true });
  for (const l of tous) {
    if (l.photo || !l.instagram) continue;
    const f = path.join(dossierLogos, `${l.instagram.replace(/[^a-z0-9._-]/g, '')}.jpg`);
    const w = f.replace(/\.jpg$/, '-176.webp');
    if (!existsSync(w)) {
      const u = cache.insta[l.instagram]?.photo;
      if (!u || !tempsOk()) continue;
      if (!existsSync(f) && !(await telecharger(u, f))) { cache.insta[l.instagram].photo = ''; continue; } // lien expiré : reprise à la prochaine mesure
      spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', "scale='min(176,iw)':-2", '-c:v', 'libwebp', '-quality', '82', w]);
    }
    if (existsSync(w)) l.photo = path.relative(ROOT, w);
  }
  // 3 bis b. Pas de logo Instagram : l'image de partage officielle du site du lieu (og:image), recadrée en carré.
  for (const l of tous) {
    if (l.photo || !/^https?:\/\//.test(l.site || '')) continue;
    const w = path.join(dossierLogos, `site-${h(l.site)}-176.webp`);
    if (!existsSync(w)) {
      if (!tempsOk()) continue;
      cache.og = cache.og || {};
      const u = cache.og[l.site] ?? (cache.og[l.site] = await imageDePartage(l.site));
      const f = w.replace(/-176\.webp$/, '.jpg');
      if (!u || (!existsSync(f) && !(await telecharger(u, f)))) continue;
      spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', "crop='min(iw,ih)':'min(iw,ih)',scale=176:176", '-c:v', 'libwebp', '-quality', '82', w]);
    }
    if (existsSync(w)) l.photo = path.relative(ROOT, w);
  }
  // 3 ter. Fiche pratique de chaque lieu (style de musique, dress code, horaires, prix des verres, entrée, âge minimum),
  //        recherchée sur ses sources officielles (site, Instagram, fiche Google, presse). Rien n'est inventé : un champ
  //        inconnu reste vide et n'est pas affiché. Revue tous les 30 jours. Cache : contenus/lieux-details.json.
  const DETAILS = path.join(ROOT, 'contenus', 'lieux-details.json');
  const details = lire(DETAILS, {});
  if (cle) {
    const aFicher = tous.filter((l) => { const d = details[slug(`${l.nom}-${l.ville}`)]; return !d || now - Date.parse(d.le) > 30 * 864e5; })
      .sort((a, b) => (b.insta?.abonnes || 0) - (a.insta?.abonnes || 0)).slice(0, CONFIG_LLM.lieux_par_passage ?? 15); // horaires d'ouverture : page « Ce soir » (budget : 15 par passage)
    for (const l of aFicher) {
      if (!tempsOk()) break;
      const k = slug(`${l.nom}-${l.ville}`);
      const web = await gemini([{ text: `Recherche les informations pratiques à jour du lieu de sortie « ${l.nom} » (${TYPES_NOMS[l.type] || l.type}) à ${l.ville}${l.adresse ? `, ${l.adresse}` : ''}${l.instagram ? `, Instagram @${l.instagram}` : ''}${l.site ? `, site ${l.site}` : ''}. Utilise uniquement des sources fiables et récentes (site officiel, Instagram officiel, fiche Google, billetterie, presse locale). Donne : les styles de musique joués, le dress code ou la tenue exigée, les jours et heures d'ouverture et de fermeture, le prix moyen d'un verre (bière, cocktail, soft), le prix d'entrée habituel, l'âge minimum, et les URL des sources. Si une information n'est pas trouvée, dis-le.` }], { recherche: true, secondaire: true });
      if (!web) continue;
      const r = await gemini([{ text: `Informations :\n${web}\n\nRéponds en JSON {"styles":string,"dress_code":string,"horaires":string,"prix_verre":string,"entree":string,"age_min":string,"sources":[string]}. Règles : N'INVENTE RIEN, chaîne vide si l'information n'est pas clairement donnée par une source. Phrases courtes en français. styles : 2 à 4 genres séparés par « · ». horaires : jours et heures d'ouverture actuels, au format « Jeu–Sam · 23h–5h » (plusieurs plages séparées par « · », ex. « Mar–Jeu 18h–2h · Ven–Sam 18h–4h » ; « Lun–Dim » si ouvert tous les jours ; ajoute « (en saison) » si c'est seulement l'été). prix_verre : fourchette, ex. « bière 7 € · cocktail 13–16 € ». entree : ex. « gratuit avant 1h, 15 € ensuite ». age_min : ex. « 18 ans ». Prix en euros (€) seulement, jamais une autre devise ni un « ≈ ». sources : URL réellement utilisées, jamais une page de teufyparty.com.` }], { secondaire: true });
      const ok = r && typeof r === 'object' && Array.isArray(r.sources) && r.sources.some((u) => /^https?:\/\//.test(u));
      details[k] = ok ? { le: now.toISOString(), styles: r.styles || '', dress_code: r.dress_code || '', horaires: r.horaires || '', prix_verre: r.prix_verre || '', entree: r.entree || '', age_min: r.age_min || '', sources: r.sources.filter((u) => /^https?:\/\//.test(u)).slice(0, 4) } : { le: now.toISOString(), vide: true };
      details[k] = nettoyerDetailsLieu(details[k]); // contrôle terrain 09/12 : ni source sur teufyparty.com, ni prix hors euros
    }
    await writeFile(DETAILS, JSON.stringify(details, null, 1) + '\n');
    const n = Object.values(details).filter((d) => !d.vide).length;
    if (aFicher.length) log(`Site : fiches pratiques des lieux : ${n} renseignée(s)`);
  }
  for (const l of tous) { const d = nettoyerDetailsLieu(details[slug(`${l.nom}-${l.ville}`)]); if (d && !d.vide) l.details = d; }
  // Horaires de la carte quand la fiche du lieu n'en a pas (source affichée : OpenStreetMap).
  for (const l of tous) if (l.horairesOsm && !l.details?.horaires) l.details = { ...(l.details || {}), horaires: l.horairesOsm.horaires, sources: [l.horairesOsm.source], le: new Date().toISOString(), osm: true };
  // 4. Tendance du moment : UNIQUEMENT des données mesurées, jamais le fait d'être partenaire.
  //    Un lieu n'est classé que si son Instagram a été mesuré et qu'il a publié au moins 2 fois en 21 jours.
  //    Score = taux d'engagement (likes + 4 × commentaires, par rapport aux abonnés) et engagement brut, à parts égales
  //    (rangs), + un petit bonus si des soirées sont annoncées dans l'agenda. Pas de classement tant que moins de 12 lieux sont mesurés.
  for (const l of tous) {
    const i = cache.insta[l.instagram] || {};
    l.insta = !i.absent && i.le ? { abonnes: i.abonnes, likes: i.likes, commentaires: i.commentaires, posts21: i.posts21 } : null;
    l.slug = slugLieu(l.nom, l.ville); { const a = slug(`${l.nom}-${l.ville}`); if (a !== l.slug) { if (tous.some((y) => y !== l && slug(`${y.nom}-${y.ville}`) === l.slug)) l.slug = a; else l.slugAncien = a; } } // panel tour 28 : plus de « naya-club-cannes-cannes » (jamais l'adresse d'un autre lieu)
    l.ville = villeLieu(l.ville); // après l'adresse de la page (slug) : les liens existants ne changent pas
    { const c = communeDeLAdresse(l.adresse); if (c) l.ville = c; } // lot vérité : la ville est celle du code postal (« 83350 » : Ramatuelle)
    l.score = 0;
  }
  // Panel tour 26 : une seule fiche par lieu (Jimmy’z x2, Boka Club x3, Poupoune x2, No Stress / No Stresss) : la plus complète est
  // gardée, les autres adresses deviennent des alias (redirection sans index, hors plan du site et hors recherche).
  { const f = fusionnerLieux(tous).lieux; tous.length = 0; tous.push(...f);
    for (const l of tous) if (l.noms?.length > 1) { soireesDuLieu(l); l.alias = (l.fusion || []).map((o) => o.slug).filter((x) => x && x !== l.slug); }
    // Panel tour 28 : l'ancienne adresse d'une page dont la ville était répétée (« naya-club-cannes-cannes ») redirige vers la nouvelle.
    for (const l of tous) { const anc = [l.slugAncien, ...(l.fusion || []).map((o) => slug(`${o.nom}-${o.ville}`))].filter((x) => x && x !== l.slug && !(l.alias || []).includes(x)); if (anc.length) l.alias = [...(l.alias || []), ...new Set(anc)]; } }
  const mesures = tous.filter((l) => l.insta && l.insta.posts21 >= 2 && l.insta.abonnes);
  if (mesures.length >= 12) {
    const brut = (l) => l.insta.likes + 4 * l.insta.commentaires;
    const taux = (l) => brut(l) / Math.max(l.insta.abonnes, 300);
    const rang = (f) => { const t = [...mesures].sort((a, b) => f(a) - f(b)); return (l) => t.indexOf(l) / (t.length - 1); };
    const rTaux = rang(taux), rBrut = rang(brut);
    for (const l of mesures) l.score = 0.5 * rTaux(l) + 0.5 * rBrut(l) + Math.min(0.15, 0.05 * l.soirees.length);
  }
  await writeFile(LIEUX, JSON.stringify({ maj: cache.maj, lieux: cache.lieux, insta: cache.insta }, null, 1) + '\n');
  const vus = new Set();
  return tous.filter((l) => (vus.has(l.slug) ? false : vus.add(l.slug))).sort((a, b) => b.score - a.score);
}

// --- Festivals de la Côte d'Azur et du Var : guide tenu à jour par recherche web (tous les 30 jours), partenaires compris.
// Remplace la liste écrite à la main (gardée en secours si la recherche est impossible). Cache : contenus/festivals.json.
const FESTIVALS_WEB = path.join(ROOT, 'contenus', 'festivals.json');
async function festivalsDuWeb({ partenaires, now, log }) {
  const cache = lire(FESTIVALS_WEB, { maj: null, festivals: [] });
  if (!(process.env.GEMINI_API_KEY || '').trim() || !tempsOk() || (cache.maj && now - Date.parse(cache.maj) < 30 * 864e5 && cache.festivals.length)) return cache.festivals;
  const partFest = (partenaires || []).filter((p) => p.categorie === 'festival' || /festival/i.test(`${p.nom} ${p.instagram}`)).map((p) => `${p.nom}${p.instagram ? ` (@${p.instagram})` : ''}`);
  const web = await gemini([{ text: `Liste les festivals de musique et grands événements festifs de la Côte d'Azur, de Monaco et du Var (été et reste de l'année) qui intéressent les 18-30 ans : électro, techno, rap, afro, pop, jazz, soirées géantes à thème. Vérifie notamment : Le Bal des Fous (Cannes), Les Plages Électroniques (Cannes), Nice Jazz Festival, Jazz à Juan, Les Nuits du Sud (Vence), Les Nuits Carrées (Antibes), Monte-Carlo Sporting Summer Festival, Les Voix du Gaou, Festival Couleurs Urbaines (La Seyne-sur-Mer), Esprit Festival, Paranormal Festival, REF Festival, La Mescla Festival, House en Provence${partFest.length ? `, ${partFest.join(', ')}` : ''}. Pour chacun : ville, période habituelle, dates de la prochaine édition si annoncées, styles, en une phrase ce que c'est, site officiel, compte Instagram. Ne garde que les festivals qui existent toujours.` }], { recherche: true });
  if (!web) return cache.festivals;
  const r = await gemini([{ text: `Festivals :\n${web}\n\nRéponds en JSON {"festivals":[{"nom":string,"ville":string,"periode":string,"debut_prochaine":"AAAA-MM-JJ ou chaîne vide","styles":string,"description":string,"site":string,"instagram":string,"saison":"ete|annee"}]}. periode en français court (ex. « fin juillet », « début août »). description : une phrase factuelle en français. N'invente rien : chaîne vide si inconnu ; exclus les festivals arrêtés.` }]);
  const l = (r?.festivals || []).filter((f) => f.nom && f.ville).map((f) => ({ ...f, site: /^https?:\/\//.test(f.site || '') ? f.site : '', instagram: String(f.instagram || '').replace(/^.*instagram\.com\//, '').replace(/[/@?].*$/, '').replace(/^@/, '').toLowerCase(), debut_prochaine: /^\d{4}-\d{2}-\d{2}$/.test(f.debut_prochaine || '') ? f.debut_prochaine : '' }));
  if (l.length >= 5) { await writeFile(FESTIVALS_WEB, JSON.stringify({ maj: now.toISOString(), festivals: l }, null, 1) + '\n'); log(`Site : ${l.length} festivals dans le guide`); return l; }
  return cache.festivals;
}

// Panel tour 13 (lot données → site) : image officielle d'un festival (champ « image » relevé sur son site, contenus/festivals.json)
// copiée dans site/festivals/ (le site n'affiche aucune image d'un autre domaine) ; seulement une vraie image, jamais inventée.
const DOSSIER_FESTIVALS = path.join(ROOT, 'site', 'festivals');
export const fichierFestival = (f) => `site/festivals/${slug(f?.nom || '')}.jpg`;
async function imagesFestivals(liste, log = () => {}) {
  let n = 0;
  for (const f of liste || []) {
    if (!/^https:\/\/[^\s"<>]+$/.test(f.image || '') || !slug(f.nom || '')) continue;
    const fi = path.join(ROOT, fichierFestival(f));
    if (!existsSync(fi)) { mkdirSync(DOSSIER_FESTIVALS, { recursive: true }); if (!(await telecharger(f.image, fi))) continue; n++; }
    webp(fi, 480);
  }
  if (n) log(`Site : ${n} image(s) de festival copiée(s)`);
}
// Image d'un festival dans sa carte : seulement si le fichier copié existe (sinon la carte reste en texte).
export function imageFestival(f, base = '') {
  const w = fichierFestival(f).replace(/\.jpg$/, '-480.webp');
  if (!f?.image || !slug(f?.nom || '') || !existsSync(path.join(ROOT, w))) return '';
  // Image complète en plus de la vignette (srcset) : jamais de vignette de 480 px étirée sur un grand écran.
  const g = fichierFestival(f), grand = existsSync(path.join(ROOT, g)) ? `, ${base}${esc(g)} 1080w` : '';
  return `<img class="festival-img" src="${base}${esc(w)}"${grand ? ` srcset="${base}${esc(w)} 480w${grand}" sizes="(max-width:759px) 85vw, 400px"` : ''} alt="${esc(f.nom)}" loading="lazy" decoding="async" width="480" height="270">`;
}

// --- Traductions : tout le texte français (accroches, descriptions, pages éditoriales, actus) est traduit par l'IA
// une seule fois par texte et par langue (cache contenus/traductions.json). Sans clé : le français reste affiché.
const NOMS_LANGUE = { en: 'English', it: 'Italian', es: 'Spanish', zh: 'Simplified Chinese', ar: 'Arabic' };
const TR = { cache: {}, manque: {}, restesFr: {} };
// 08/12/2026 (panel tour 7 : /ar/a-propos/ en dialecte égyptien, « إزاي بنختار », « عشان يختارلك ») : l'arabe du site est
// l'arabe standard moderne (lu du Maroc au Golfe). Consigne donnée à l'IA, et toute réponse en dialecte refusée (retraduite).
const CONSIGNE_LANGUE = { ar: ' Use Modern Standard Arabic (fusha) only, never a dialect (no Egyptian, Levantine or Gulf words such as عشان, إزاي, اللي, وين, كده).' };
// 09/12/2026 (panel tour 10 : « هل الموضوع بفلوس؟ », « في فايدة », « كلوبات » sur /ar/partenaires/ et l'a-propos) : tournures
// égyptiennes et levantines repérées ajoutées ; bornes sur les lettres arabes seulement (« فايدة؟ » est reconnu malgré le « ؟ »).
export const RE_DIALECTE_AR = /(?<![\u0621-\u065f\u066e-\u06d3])(إزاي|ازاي|عشان|علشان|دلوقتي|عايز|عاوز|كده|هيك|منيح|هلق|وين|اللي|بتاع|بتاعة|مش|هتكون|هيكون|يختارلك|بنختار|بيلف|شوف|لمين|ليش|احنا|فيش|هتفضل|بنعدّلها|بيموّل|بتتباع|بياخد|ابعت|بتنضم|بتختار|بيشتغل|بيخرج|فلوس|بفلوس|فايدة|اتغيّر|اتغير|ببلاش|كلوبات|الكلوبات|للكلوبات|بالكلوبات|وكلوبات|كلوبس|لينكات|ولينكات|بنشيك|خلّينا|خلينا|نحكي|الجاية|التيم|للتيم|شغالين|للصبح|مكملين|ومكملين|تبعك|عم يدور|عم يفتح|هالوقت|لسه|هتنزل|تانية|ابعتلنا|بنتأكد|بتظهر|بتاعتك|بيقدر|أكتر|وقت ما تحب|تقدر توقف|لما ما)(?![\u0621-\u065f\u066e-\u06d3])/;
// 08/12/2026 (panel tour 4) : « Bar à cocktails », « Salle de concert »… restaient en français sur les fiches traduites (bloc
// « Avant : un verre à côté », lieux ouverts) quand le cache n'avait pas la traduction. Les types de lieux sont traduits à la
// main (mêmes mots que les suggestions de recherche de site/app.js), sans attendre l'IA.
export const TYPES_LIEU_TRAD = {
  'Bar à cocktails': { en: 'Cocktail bar', it: 'Cocktail bar', es: 'Coctelería', zh: '鸡尾酒吧', ar: 'بار كوكتيل' },
  Concert: { en: 'Concert', it: 'Concerto', es: 'Concierto', zh: '音乐会', ar: 'حفلة موسيقية' },
  'Salle de concert': { en: 'Concert hall', it: 'Sala concerti', es: 'Sala de conciertos', zh: '音乐厅', ar: 'قاعة حفلات' },
  'Boîte de nuit': { en: 'Nightclub', it: 'Discoteca', es: 'Discoteca', zh: '夜店', ar: 'ملهى ليلي' },
  Club: { en: 'Club', it: 'Club', es: 'Club', zh: '夜店', ar: 'كلوب' },
  Bar: { en: 'Bar', it: 'Bar', es: 'Bar', zh: '酒吧', ar: 'بار' },
  Pub: { en: 'Pub', it: 'Pub', es: 'Pub', zh: '酒吧', ar: 'حانة' },
  Rooftop: { en: 'Rooftop', it: 'Rooftop', es: 'Rooftop', zh: '高空露台', ar: 'روف توب' },
  'Beach club': { en: 'Beach club', it: 'Beach club', es: 'Beach club', zh: '海滩俱乐部', ar: 'نادي شاطئ' },
  Lounge: { en: 'Lounge', it: 'Lounge', es: 'Lounge', zh: '酒廊', ar: 'لاونج' },
  'Plage et beach club': { en: 'Beach and beach club', it: 'Spiaggia e beach club', es: 'Playa y beach club', zh: '海滩和海滩俱乐部', ar: 'شاطئ ونادي شاطئ' }, // panel tour 31 : « Plage » restait en français en espagnol
  Lieu: { en: 'Venue', it: 'Locale', es: 'Local', zh: '场所', ar: 'مكان' },
};
// Panel tour 31 (curieux : « 图卢兹 » = Toulouse dans la FAQ chinoise et sur Le Boy's Paradise, club de Toulon) : quand le texte
// français parle de Toulon et jamais de Toulouse, la traduction écrit Toulon (règle dans le code, appliquée au cache à la lecture et
// avant l'écriture : les anciennes traductions fausses sont corrigées sans attendre l'IA).
const TOULOUSE_POUR_TOULON = { zh: [/图卢兹/g, '土伦'], ar: [/تولوز/g, 'تولون'], it: [/\bTolosa\b/g, 'Tolone'], es: [/\bTolosa\b/g, 'Tolón'], en: [/\bToulouse\b/g, 'Toulon'] };
// Panel tour 32 (curieux : FAQ chinoise « 瓦尔地区：图卢兹 » où le français cite Toulon PUIS Toulouse ; Jeanne Cocktail Club « distillerie
// toulonnaise » traduite « 图卢兹酿酒厂 ») : les adjectifs (toulonnais, toulonnaise) comptent pour Toulon, et quand le texte français
// nomme les deux villes, chaque nom de la traduction prend la ville citée à la même place dans le français (même nombre de noms) ;
// sinon la traduction ne change pas.
const NOMS_TOULON_TOULOUSE = { zh: ['土伦', '图卢兹'], ar: ['تولون', 'تولوز'], it: ['Tolone', 'Tolosa'], es: ['Tolón', 'Tolosa'], en: ['Toulon', 'Toulouse'] };
const RE_FR_TT = /\bToulon(?:nais(?:e|es)?)?\b|\bToulous(?:e|ain|aine|ains|aines)\b/gi;
export const villesFideles = (lang, fr, v) => { const r = TOULOUSE_POUR_TOULON[lang];
  if (!r || typeof v !== 'string') return v;
  const cites = [...String(fr || '').matchAll(RE_FR_TT)].map((m) => (/^toulon/i.test(m[0]) ? 0 : 1)); if (!cites.includes(0)) return v;
  if (!cites.includes(1)) return v.replace(r[0], r[1]);
  const [nt, nz] = NOMS_TOULON_TOULOUSE[lang], re = new RegExp(lang === 'zh' || lang === 'ar' ? `${nt}|${nz}` : `(?<![\\p{L}])(?:${nt}|${nz})(?![\\p{L}])`, 'gu');
  const trouves = v.match(re) || []; if (trouves.length !== cites.length) return v;
  let i = 0; return v.replace(re, () => [nt, nz][cites[i++]]); };
const trad = (lang, x) => {
  if (lang === 'fr' || !x || !/[a-zà-ÿ]/i.test(x)) return x;
  if (TYPES_LIEU_TRAD[x]?.[lang]) return TYPES_LIEU_TRAD[x][lang];
  if (TRAD_FIXES[x]?.[lang]) return TRAD_FIXES[x][lang]; // contrôle terrain 09/12 : traductions écrites à la main
  let v = TR.cache[`${lang}|${h(x)}`];
  // Traduction rendue avec des entités (« R&amp;B ») d'un texte qui n'en avait pas : décodée (sinon « R&amp;amp;B » à l'écran).
  if (v && !/&(amp|lt|gt|quot);/.test(x)) v = v.replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  if (v && lang === 'ar') v = nettoyerTradAr(v); // panel tour 29 : aussi sur les traductions déjà en cache
  if (v) v = villesFideles(lang, x, v); // panel tour 31 : Toulon jamais traduit « Toulouse »
  if (v) return sansNoteInterne(v); // panel tour 25 : jamais une note interne traduite (« secondo Privateaser »)
  (TR.manque[lang] ||= new Set()).add(x);
  (TR.restesFr[lang] ||= new Set()).add(x);
  return x;
};
// 08/12/2026 (panel tour 2) : un texte resté en français sur une page étrangère (traduction pas encore en cache) est marqué
// lang="fr" : les lecteurs d'écran le lisent avec la bonne voix, et la revue visuelle peut le compter.
// 09/12/2026 (panel tour 11 : /en/manger-tard/ restait en français, le nombre d'adresses était DANS la phrase traduite, donc
// une nouvelle phrase à chaque changement du nombre) : la phrase traduite porte des repères ({n}, {villes}…), remplacés après.
export const trv = (tr, x, v = {}) => Object.entries(v).reduce((acc, [k, val]) => acc.split(`{${k}}`).join(String(val)), tr(x));
// Panel tour 30 (autres : accroche française lue avec la voix arabe dans une page de droite à gauche) : en arabe, le texte resté en
// français est aussi écrit de gauche à droite.
// Panel tour 31 : en chinois et en arabe, un texte sans aucune lettre de la langue et fait de mots latins est resté en français, même
// quand la traduction ne l'a pas vu passer (accroche reprise d'une autre fiche) : marqué lui aussi.
const latinSeul = (lang, x) => (lang === 'zh' || lang === 'ar') && !(lang === 'zh' ? /[\u3400-\u9fff]/ : /[\u0600-\u06ff]/).test(String(x)) && (String(x).match(/\b[a-zà-ÿ]{3,}\b/gi) || []).length >= 4;
export const attrFr = (lang, x) => (lang !== 'fr' && x && (TR.restesFr[lang]?.has(x) || latinSeul(lang, x)) ? (lang === 'ar' ? ' lang="fr" dir="ltr"' : ' lang="fr"') : '');
// Panel tour 32 (autres : carte « une » de /ar/actus/ en français sans lang="fr" : la synthèse vocale arabe lisait le français ;
// ville « Cannes » en latin) : titre et chapô traduits d'abord, puis marqués lang="fr" s'ils sont restés en français ; ville traduite.
export const titreChapoActu = (a, tr, lang, chapo = true) => { const ti = tr(a.titre), ch = chapo ? tr(a.chapo) : '';
  return `<h3${attrFr(lang, a.titre)}>${esc(ti)}</h3>${chapo ? `<p${attrFr(lang, a.chapo)}>${esc(ch)}</p>` : ''}`; };
export const villeActu = (v, t, lang, tr = (x) => x) => { const l = villeLangue(v, t, lang); return l !== v ? l : tr(v); };
// 08/12/2026 (lot traductions) : une « traduction » qui recopie le français, ou qui reste en lettres latines en chinois ou en
// arabe, n'entre jamais dans le cache (sinon le robot y réécrit du français, qui ne serait plus jamais retraduit).
// Panel tour 26 (contrôle qualité : « Côte d'Azur » restait en lettres latines dans une traduction arabe du robot) : le nom de la
// région est toujours écrit en arabe, à l'entrée dans le cache et à sa lecture (le robot réécrit le fichier au passage suivant).
// Panel tour 29 (autres, /ar/ Amazónico : « (smart‑élégant) » laissé en français, « جائزة الجائزة الكبرى » = « prix du Grand Prix ») :
// la tenue entre parenthèses en lettres latines est retirée (la phrase arabe la dit déjà) et le Grand Prix s'écrit « الجائزة الكبرى ».
export const nettoyerTradAr = (v) => String(v).replace(/\s*[(（]\s*[«"“]?\s*smart[^()（）]*[)）]/gi, '').replace(/جائزة\s+الجائزة\s+الكبرى/g, 'الجائزة الكبرى').replace(/(?:ساحل\s+)?(?:la\s+)?C[ôo]te\s+d[’'`]\s?Azur/gi, 'الكوت دازور');
export function nettoyerCacheTrad(cache) { for (const k of Object.keys(cache)) if (k.startsWith('ar|') && typeof cache[k] === 'string') cache[k] = nettoyerTradAr(cache[k]); return cache; }
export function traductionValable(lang, fr, trad) {
  if (typeof trad !== 'string' || !trad.trim()) return false;
  // Panel tour 11 : les nombres variables sont des repères {n}, {villes}… : une traduction qui en perd un est refusée.
  for (const m of String(fr).match(/\{[a-z]+\}/g) || []) if (!trad.includes(m)) return false;
  const nu = (x) => String(x).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const a = nu(fr), b = nu(trad);
  if (a === b && /[a-zà-ÿ]{4,}/i.test(a) && a.split(' ').length > 1) return false; // phrase recopiée telle quelle
  if (lang === 'zh' && !/[\u3400-\u9fff]/.test(trad) && /[a-zà-ÿ]{3,}/i.test(a)) return false;
  if (lang === 'ar' && !/[\u0600-\u06ff]/.test(trad) && /[a-zà-ÿ]{3,}/i.test(a)) return false;
  if (lang === 'ar' && RE_DIALECTE_AR.test(trad)) return false; // dialecte : jamais en cache, retraduit en arabe standard
  return true;
}
// Lots de traduction alternés entre les langues (en, it, es, zh, ar, puis de nouveau en…), textes courts d'abord.
export function ordreLots(manque, { max = 15, taille = 2500 } = {}) {
  const files = Object.entries(manque).map(([l, set]) => {
    const liste = [...set].sort((a, b) => a.length - b.length), lots = [];
    for (let i = 0; i < liste.length;) { const lot = []; let n = 0; while (i < liste.length && lot.length < max && (n < taille || !lot.length)) { lot.push(liste[i]); n += liste[i].length; i++; } lots.push(lot); }
    return [l, lots];
  });
  const out = [];
  for (let k = 0; files.some(([, lots]) => k < lots.length); k++) for (const [l, lots] of files) if (k < lots.length) out.push({ l, lot: lots[k] });
  return out;
}
async function traduireManquants(log) {
  let n = 0;
  if (!LLM.fournisseurs({ llm: CONFIG_LLM }, { gratuit: true }).length) { TR.manque = {}; return 0; }
  // 09/12/2026 (panel tour 9 : Nightcore et beaucoup de descriptions restaient en français en chinois et en arabe, le sous-titre
  // des partenaires en espagnol, chinois et arabe) : les langues étaient traduites l'une après l'autre (anglais d'abord) et le
  // temps du passage s'épuisait avant l'espagnol, le chinois et l'arabe. Les lots alternent maintenant entre les langues
  // (ordreLots), les textes courts (titres, accroches) d'abord : chaque langue avance à chaque passage.
  const petit = !process.env.GEMINI_API_KEY || LLM.geminiEnPause({ llm: CONFIG_LLM }); // Groq gratuit : lots plus petits (limite de jetons par minute)
  const arretes = new Set();
  for (const { l, lot } of ordreLots(TR.manque, { max: petit ? 15 : 40, taille: petit ? 2500 : 7000 })) {
      if (arretes.has(l)) continue;
      if (Date.now() > LIMITE + 10 * 60e3) break; // le reste sera traduit au prochain passage
      const r = await gemini([{ text: `Translate these French texts from a nightlife guide website (French Riviera) into ${NOMS_LANGUE[l]}. Keep every HTML tag exactly as it is (<em>, <strong>, <a …>) and every placeholder in braces ({n}, {villes}, {liste}) unchanged. Keep names of parties, artists, venues, brands and festivals unchanged (Teufy, Shotgun, DICE, Nice Jazz Festival…). Natural, casual tone for 17-30 year olds.${CONSIGNE_LANGUE[l] || ''} Answer with a JSON array of ${lot.length} strings, same order.\n${JSON.stringify(lot)}` }]);
      let t = r;
      // Relais si Gemini est indisponible (crédits, panne) : Claude puis GitHub Models, même consigne.
      if (!Array.isArray(t) || t.length !== lot.length) {
        const o = await LLM.json({ config: { llm: CONFIG_LLM }, gratuit: true, nom: 'traductions', schema: { type: 'object', additionalProperties: false, required: ['traductions'], properties: { traductions: { type: 'array', items: { type: 'string' } } } },
          system: `You translate French texts from a nightlife guide website (French Riviera) into ${NOMS_LANGUE[l]}.${CONSIGNE_LANGUE[l] || ''} Keep every HTML tag and every placeholder in braces ({n}) exactly. Keep names of parties, venues, artists and cities unchanged. Same order, same count.`,
          prompt: JSON.stringify(lot) }).catch(() => null);
        t = o?.traductions;
      }
      if (!Array.isArray(t) || t.length !== lot.length) { log(`Site : traduction ${l} interrompue (réponse invalide)`); arretes.add(l); continue; }
      const r2 = t;
      lot.forEach((x, j) => { if (traductionValable(l, x, r2[j])) { TR.cache[`${l}|${h(x)}`] = villesFideles(l, x, l === 'ar' ? nettoyerTradAr(r2[j].trim()) : r2[j].trim()); n++; } });
  }
  TR.manque = {};
  if (n) log(`Site : ${n} texte(s) traduit(s)`);
  return n;
}

// Taille d'un JPEG (largeur, hauteur) : évite que la page saute pendant le chargement des affiches.
export function tailleJpeg(f) {
  try {
    const b = readFileSync(f);
    for (let i = 2; i < b.length;) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1], l = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + l;
    }
  } catch { /* illisible */ }
  return null;
}

const PLATEFORMES = { 'shotgun.live': 'Shotgun', 'dice.fm': 'DICE', 'link.dice.fm': 'DICE', 'ra.co': 'Resident Advisor', 'residentadvisor.net': 'Resident Advisor', 'weezevent.com': 'Weezevent', 'billetweb.fr': 'Billetweb', 'eventbrite.fr': 'Eventbrite', 'eventbrite.com': 'Eventbrite', 'helloasso.com': 'HelloAsso', 'feverup.com': 'Fever', 'fnacspectacles.com': 'Fnac Spectacles', 'ticketmaster.fr': 'Ticketmaster', 'seetickets.com': 'See Tickets', 'yurplan.com': 'Yurplan', 'xceed.me': 'Xceed', 'bizouk.com': 'Bizouk', 'ticketmaster.com': 'Ticketmaster', 'eventbrite.co.uk': 'Eventbrite', 'seetickets.fr': 'See Tickets', 'provence-alpes-cotedazur.com': 'Provence-Alpes-Côte d\'Azur Tourisme', 'billetreduc.com': 'Billetréduc', 'digitick.com': 'Digitick', 'tickeasy.com': 'Tickeasy', 'ticketswap.fr': 'TicketSwap', 'ticketswap.com': 'TicketSwap', 'openagenda.com': 'OpenAgenda', 'allevents.in': 'Allevents', 'songkick.com': 'Songkick', 'bandsintown.com': 'Bandsintown', 'infoconcert.com': 'Infoconcert', 'montecarlosbm.com': 'Monte-Carlo SBM', 'grimaldiforum.com': 'Grimaldi Forum', 'festik.net': 'Festik', 'xceed.me': 'Xceed' };
const nomPlateforme = (u) => { try { const d = new URL(u).hostname.replace(/^www\./, ''); return PLATEFORMES[d] || Object.entries(PLATEFORMES).find(([k]) => d.endsWith(k))?.[1] || d; } catch { return ''; } };

// Ancienne adresse d'une fiche retirée ou renommée (08/12/2026, panel tour 3 : toutes les anciennes fiches du Nouvel An
// renvoyaient vers le High Club, sans rapport). Cible : une fiche de la même nuit dans la même ville (au nom le plus proche) ;
// sinon, pour le 31/12, la page Nouvel an ; sinon l'agenda. Ville inconnue : seulement une fiche de la même nuit qui partage
// au moins deux mots distinctifs du nom (jamais « nouvel », « an », « party »…).
const VILLE_MOT = /^(?:nice|cannes|antibes|juan|monaco|monte|carlo|menton|toulon|frejus|hyeres|grasse|cagnes|mougins|mandelieu|bandol|sanary|tropez|raphael|seyne|garde|beaulieu|villefranche|vallauris|ramatuelle)$/;
const MOTS_GENERIQUES = new Set(['nouvel', 'reveillon', 'saint', 'sylvestre', 'year', 'years', 'party', 'soiree', 'night', 'celebration', 'edition', 'special', 'speciale', 'club', 'live', 'with', 'avec']);
export function cibleRedirection(x, { faites = [], villeDe = new Map(), ville = '', series = new Map() } = {}) {
  const jour = x.match(/-(\d{4}-\d{2}-\d{2})(?:-\d+)?$/)?.[1] || '';
  const motsDe0 = (id) => id.replace(/-\d{4}-\d{2}-\d{2}(?:-\d+)?$/, '').split('-').filter((m) => m.length >= 4 && !MOTS_GENERIQUES.has(m) && !/^20\d\d$/.test(m)); // panel tour 17 : une année (« 2027 ») n'est pas un mot du nom
  // Contrôle terrain du 23/12/2026 : « Cannes Social Club » renvoyait vers « After Christmas Party – Barracuda Cannes » : le seul mot
  // commun était « cannes », la ville. Le nom de la ville n'est jamais un mot distinctif du nom.
  const vv = new Set(sansAccent(ville).split(/[^a-z0-9]+/).filter(Boolean));
  const motsDe = (id) => motsDe0(id).filter((m) => !vv.has(m) && !VILLE_MOT.test(m));
  const mots = new Set(motsDe(x)), v = sansAccent(ville).trim();
  // Lot vérité (09/12/2026 : Bandol du 19/12 « n'est plus au programme · elle a pu être annulée » alors que la fiche du 12/12 la liste
  // dans ses « autres dates ») : une date regroupée dans la fiche d'une série (même nom, même ville) renvoie vers cette fiche.
  const serie = [...series].find(([y, jours]) => y !== x && jours.includes(jour) && motsDe(y).join('-') === motsDe(x).join('-') && motsDe(x).length && (!v || sansAccent(villeDe.get(y) || '').trim() === v));
  if (serie) return `soiree/${serie[0]}/`;
  const memeNuit = faites.filter((y) => jour && (y.endsWith(jour) || new RegExp(`-${jour}-\\d+$`).test(y)) && y !== x).map((y) => [y, motsDe(y).filter((m) => mots.has(m)).length]);
  // 08/12/2026 (panel tour 4 : « Dolce Farniente » renvoyait vers « DJ K-Net after », sans rapport) : même nuit ET même ville
  // ET au moins un mot distinctif du nom en commun ; sinon l'agenda (ou la page du Nouvel An), jamais une autre soirée.
  const choix = v ? memeNuit.filter(([y, n]) => n >= 1 && sansAccent(villeDe.get(y) || '').trim() === v).sort((a, b) => b[1] - a[1])[0] : memeNuit.filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0];
  if (choix) return `soiree/${choix[0]}/`;
  if (/-12-31$/.test(jour)) return 'nouvel-an/';
  return '#agenda';
}
// Panel tour 28 : images des annonces fusionnées avec celle-ci (src/recherche.mjs, src/qualite-soirees.mjs), en https, au plus 3.
export const imagesDeSecours = (e = {}) => [...new Set((Array.isArray(e.images_autres) ? e.images_autres : []).filter((u) => typeof u === 'string' && /^https:\/\/[^\s"<>]+$/.test(u) && u !== e.image))].slice(0, 3);
export async function construireSite({ events, eventsFrance = [], eventsOccitanie = [], hist = [], config = {}, now = new Date(), log = console.log, ig = null, api = {} }) {
  CONFIG_LLM = config.llm || {}; LLM.reglerCouts(CONFIG_LLM);
  const PLAFOND = Date.now() + (Number(process.env.SITE_MINUTES) || config.site?.minutes_enrichissement || 30) * 60e3;
  LIMITE = PLAFOND;
  LLM.echeanceIA(PLAFOND + 11 * 60e3); // enrichissement + traductions (LIMITE + 10 min), jamais au-delà : le passage doit finir
  await mkdir(path.join(SITE, 'affiches'), { recursive: true });
  const cache = lire(VERIF, {});
  const fin = now.getTime() + 45 * 864e5;
  const debut = now.getTime() - 4 * 3600e3;
  // Mêmes règles de fiabilité que les posts : pas de soirée douteuse, web vérifié ou très fiable.
  const fiables = fusionner(events)
    .filter((e) => dansZoneSite(e, VILLES_POSTS))
    .filter((e) => e.source !== 'web' || (!e.douteux && (e.verifie || (e.confiance ?? 0) >= 0.85 || ((e.confiance ?? 0) >= 0.7 && billetterieDeLaSoiree(e)))))
    .filter((e) => { const t = Date.parse(e.start); return t >= debut && t <= fin; })
    .sort((a, b) => a.start.localeCompare(b.start));

  const pris = new Set();
  PAGES_COMMUNES = pagesCommunes([...(events || []), ...(eventsFrance || []), ...(eventsOccitanie || [])]);
  const preparer = async (e, zone) => {
    // Panel tour 18 : promesses et alcool retirés de tous les textes, rubriques France et Occitanie comprises (« avec une conso incluse »).
    e = { ...e, ...(e.accroche ? { accroche: sansStyleNonVerifie(sansFraisAnnexes(sansPromesse(e.accroche)), e) } : {}), ...(e.description ? { description: sansStyleNonVerifie(sansFraisAnnexes(sansPromesse(e.description)), e) } : {}) }; // 10/12/2026 : aucun style écrit par la recherche web // panel tour 31 : jamais un « booking fee » pris pour un prix
    let affiche = '', dims = null;
    if (e.image) {
      const f = path.join(SITE, 'affiches', `${h(e.image)}.jpg`);
      // Affiche officielle fournie par l'équipe (fichier du dépôt, publié sur teufyparty.com) : lue directement.
      const rel = e.image.replace(/^https:\/\/teufyparty\.com\//, ''), locale = !/^https?:\/\//.test(rel) && existsSync(path.join(ROOT, rel)) ? path.join(ROOT, rel) : '';
      if (locale && !existsSync(f)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', locale, '-vf', "scale='min(1080,iw)':-2", '-q:v', '3', f]);
      else if (!existsSync(f) && versionGrande(e.image) !== e.image) await telecharger(versionGrande(e.image), f);
      else if (tempsOk() && await agrandirAffiche(e.image, f)) log(`Site : affiche agrandie pour « ${e.name} »`);
      // Affiches Shotgun : version haute définition (l'adresse trouvée pointe souvent sur une vignette 384 px floue).
      const flou = existsSync(f) && /assets\.shotgun\.live/.test(e.image) && (Math.max(...(tailleJpeg(f) || [0])) < 900 || /q_[1-4]?\d[,/]/.test(e.image));
      if ((existsSync(f) && !flou) || (!locale && /^https?:\/\//.test(e.image) && await telecharger(hdShotgun(e.image), f)) || existsSync(f)) {
        if (await verifier(e, f, cache)) { affiche = `site/affiches/${path.basename(f)}`; noterAffiche(e, f); dims = tailleJpeg(f); webp(f, 480); webp(f, 800); webp(f, 1080); }
        else log(`Site : affiche écartée (ne correspond pas) pour « ${e.name} »`);
      }
    }
    // L'« image » est en fait une page (fiche du Palais Nikaïa, de l'office de tourisme, de L'Antre…) : son image de partage.
    if (!affiche && /^https?:\/\//.test(e.image || '') && !/\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(e.image) && e.image !== e.url && tempsOk()) {
      const og = await ogEnCache(cache, e.image);
      if (og && og !== e.image) {
        const f = path.join(SITE, 'affiches', `${h(og)}.jpg`);
        if ((existsSync(f) || await telecharger(og, f)) && await verifier({ ...e, image: og }, f, cache)) { affiche = `site/affiches/${path.basename(f)}`; dims = tailleJpeg(f); webp(f, 480); webp(f, 800); webp(f, 1080); }
      }
    }
    // Pas d'affiche valable : l'image de partage officielle (og:image) de la page de billetterie, vérifiée elle aussi.
    // Panel tour 18 : image retirée (couverture de reel, programme) : jamais reprise par l'image de partage de la même publication.
    // 01/01/2027 (Klofama et Dub to Techno du 16/01 avec le logo de Bypass) : jamais l'image de partage d'une page de liste citée par
    // plusieurs soirées (« bypass-app.com/soirees/techno ») : elle n'est l'affiche d'aucune.
    if (!affiche && /^https?:\/\//.test(e.url || '') && !imagePartageInterdite(e) /* panel tour 19 : jamais la couverture d'un reel */ && !pageCommune(PAGES_COMMUNES, e.url) && tempsOk()) {
      const og = await ogEnCache(cache, e.url);
      if (og && og !== e.image) {
        const f = path.join(SITE, 'affiches', `${h(og)}.jpg`);
        if ((existsSync(f) || await telecharger(og, f)) && await verifier({ ...e, image: og }, f, cache)) { affiche = `site/affiches/${path.basename(f)}`; dims = tailleJpeg(f); webp(f, 480); webp(f, 800); webp(f, 1080); }
      }
    }
    // Toujours rien : l'image de partage des autres billetteries qui vendent la même soirée (Shotgun, DICE, RA…).
    for (const o of (e.offres || []).filter((x) => /^https?:\/\//.test(x.url || '') && x.url !== e.url && !pageCommune(PAGES_COMMUNES, x.url)).slice(0, 3)) {
      if (affiche || !tempsOk()) break;
      const og = await ogEnCache(cache, o.url);
      if (!og) continue;
      const f = path.join(SITE, 'affiches', `${h(og)}.jpg`);
      if ((existsSync(f) || await telecharger(og, f)) && await verifier({ ...e, image: og }, f, cache)) { affiche = `site/affiches/${path.basename(f)}`; dims = tailleJpeg(f); webp(f, 480); webp(f, 800); webp(f, 1080); }
    }
    // Panel tour 28 (/after/ : Okilebo en billet texte alors que l'annonce fusionnée avait sa propre affiche) : les images des
    // annonces fusionnées (images_autres) sont essayées à leur tour, avec la même vérification. Jamais une image inventée.
    for (const im of imagesDeSecours(e)) {
      if (affiche || !tempsOk()) break;
      const f = path.join(SITE, 'affiches', `${h(im)}.jpg`);
      if ((existsSync(f) || await telecharger(versionGrande(im), f)) && await verifier({ ...e, image: im }, f, cache)) { affiche = `site/affiches/${path.basename(f)}`; dims = tailleJpeg(f); webp(f, 480); webp(f, 800); webp(f, 1080); }
    }
    // Netteté (12/11/2026, « des images floues sur le site, c'est pas bon ») : une affiche trop petite (< 700 px de
    // côté) ou trop compressée (vignette de billetterie) n'est pas montrée ; vignette Teufy à la place, jamais du flou.
    if (affiche && !e.manuel) {
      const fa = path.join(ROOT, affiche), [lw, lh] = dims || tailleJpeg(fa) || [0, 0];
      if (Math.max(lw, lh) < NETTETE_MIN) { /* panel tour 12 (lot données) : 480 px suffisent pour la carte ; la fiche montre une petite affiche sans l'agrandir (classe « petite ») */ log(`Site : affiche floue écartée pour « ${e.name} » (${lw}×${lh} px)`); affiche = ''; dims = null; }
    }
    // Panel tour 15 (lot données) : une affiche dont la date lue (Tesseract, sans IA) n'est pas celle de la soirée est refusée.
    // Seulement pour une image associée par la recherche (l'image de la billetterie ou de l'organisateur de la soirée est la sienne :
    // la lecture gratuite s'y trompe plus souvent qu'elle ne s'y trouve, « 18 DEC » lu « 16 »).
    if (affiche && !e.manuel && (e.via_veille || (e.source === 'web' && !imageDeLaSource(e))) && afficheAutreDate(path.join(ROOT, affiche), e.start)) { log(`Site : affiche écartée pour « ${e.name} » (elle annonce une autre date)`); affiche = ''; dims = null; }
    const ville = zone === 'occitanie' ? slug(villeOccitanie(e) || e.city) : zone === 'france' ? slug(VILLES_FRANCE.find((v) => sansAccent(e.city).includes(sansAccent(v).split('-')[0])) || e.city)
      : (zoneCote(e.city) !== 'autres' ? zoneCote(e.city) : zoneCote(`${e.venue} ${e.address || ''}`)); // la ville d'abord (« route d'Antibes, Cannes » = Cannes)
    let id = `${slug(e.name) || 'soiree'}-${cle(e.start)}`;
    for (let k = 2; pris.has(id); k++) id = `${slug(e.name)}-${cle(e.start)}-${k}`;
    pris.add(id);
    // Jamais un lien interne de recherche (redirection Google « vertexaisearch ») à la place de la vraie billetterie.
    // Contrôle terrain du 09/12/2026 (L'Antre : « Billets » vers la page générale du lieu sur Shotgun) : la page du lieu reprise
    // par billetterieCitee est montrée pour ce qu'elle est (« Page du lieu sur Shotgun », lien secondaire), le bouton principal reste
    // le lien de l'annonce (« Infos »).
    const pageDuLieu = e.billetterie_du_lieu === true && /^https:\/\/[^\s"<>]+$/.test(e.url || '') && /^https?:\/\//.test(e._lien_shotgun || '') ? e.url : '';
    if (pageDuLieu) e = { ...e, url: e._lien_shotgun };
    const url0 = /^https?:\/\//.test(e.url || '') && !/^https?:\/\/[^/]+\/?$/.test(e.url) && !/vertexaisearch|googleusercontent|google\.[a-z.]+\/(url|search)/i.test(e.url) ? e.url : '';
    // Panel tour 16 (concurrents : « Infos » vers allevents.in et infoconcert.com) : jamais un agrégateur concurrent comme lien de la
    // soirée ; le lien vérifié (publication de l'organisateur, page du lieu) ou une vraie billetterie à la place, sinon rien.
    const url = lienSansAgregateur(url0, [e.lien_verifie, ...(e.offres || []).map((o) => o?.url)]);
    // Contrôle terrain du 02/01/2027 (Keen'V au Zénith de Toulon : « Comparer 3 prix » dont le-mensuel.com, un agenda qui ne vend
    // rien) : un site d'information (SITE_INFO_SEULE) n'est jamais une ligne du comparateur de prix.
    const offres = uneOffreParBilletterie(offresPropres((e.offres || []).filter((o) => /^https:\/\//i.test(o.url || '') && !PAS_BILLETTERIE.test(nomDomaine(o.url)) && !SITE_INFO_SEULE.test(nomDomaine(o.url)) && offreDeConfiance(o, e) && !PAGE_GENERALE.test(o.url) && !AGREGATEUR.test(o.url)) /* https seulement (revue de sécurité du 27/11/2026) */).sort((a, b) => (a.prix ?? 1e9) - (b.prix ?? 1e9))); // jamais un réseau social
    return {
      // Adresse sans « France » collé par la fusion de deux sources (« …, 06000 Nice, France Nice », 23/11/2026).
      id, zone, nom: e.name, debut: e.start, jour: cle(e.start), lieu: e.venue || '', adresse: typeof e.address === 'string' && RE_VOIE.test(e.address) ? e.address.trim().slice(0, 160) : '', ville: e.city || '', adresse: String(e.address || '').replace(/,?\s*France\b/gi, '').replace(/\s{2,}/g, ' ').trim(), filtreVille: ville,
      // « dès X € » = le moins cher de tous les prix connus (23/11/2026 : 22,49 € affiché alors qu'une billetterie le vendait 15 €).
      prix: (() => { const ok = (x) => typeof x === 'number' && isFinite(x) && x >= 0 && x <= 2000; const l = [e.price, ...offres.map((o) => o.prix)].filter(ok); const payants = l.filter((x) => x > 0); /* 28/11/2026 : un « 0 » d'une billetterie (prévente épuisée, place invitée) ne fait plus « Gratuit » quand un autre prix est connu ou écrit dans le texte */ const prixTexte = /\d+(?:[.,]\d{1,2})?\s?€/.test(`${e.description || ''} ${e.accroche || ''}`) && !/gratuit|free entry|entr[ée]e libre/i.test(`${e.description || ''} ${e.accroche || ''}`); const m = payants.length ? Math.min(...payants) : l.length && !prixTexte ? 0 : null; /* contrôle terrain 09/12 (Damn Peach) : « Entrée gratuite » lu sur l'affiche officielle, sans condition */ return m == null && !prixTexte && !(e.offres || []).some((o) => o?.prix > 0) && !e._gratuit_sans_preuve && affiche && gratuitSurAffiche(texteDeLAffiche(path.join(ROOT, affiche))) ? 0 : prixSansSource(m, e, url, offres) ? null : m; })(), /* prix aberrant = inconnu */ styles: styleDe(e), genres: genresList(e, 3).join(' · '), techno: isTechno(e), tags: e.tags || [],
      // 08/12/2026 (lot donnees5) : image = programme du lieu ou partagée entre plusieurs dates : jamais présentée comme
      // l'affiche de la soirée (carte texte à la place).
      url, affiche: e.affiche_non_specifique === true ? '' : affiche, dims: e.affiche_non_specifique === true ? null : dims, afficheNonSpecifique: e.affiche_non_specifique === true, afficheProgramme: e.affiche_programme === true, ...(e.reservation_payante === true ? { reservationPayante: true } : {}), sourceSite: String(e.source_site || '').replace(/\s+/g, ' ').trim().slice(0, 120), lienVerifie: /^https:\/\/[^\s"<>]+$/.test(e.lien_verifie || '') ? e.lien_verifie : '', sourceOfficielle: sourceOfficielle(e) /* panel tour 13, lot données : { nom, url } à afficher « Source : … » (lot site) */, sourcePage: /^https:\/\/[^\s"<>]+$/.test(e.source_page || '') ? e.source_page : '', siteLieu: siteOfficielLieu({ site: e.site_lieu }) /* panel tour 20, lot données : site officiel du lieu (bio de son compte confirmé) */ /* panel tour 20, lot données : page où les infos ont été lues quand le lien de la soirée était une page générale */, autres_dates: (Array.isArray(e.autres_dates) ? e.autres_dates : []).filter((d) => typeof d === 'string' && Date.parse(d) > Date.parse(e.start)).sort(), accroche: unSeulNomDeLieu(sansRacolage(propreTexte(e.accroche, e.name)), e.venue), description: unSeulNomDeLieu(propreTexte(e.description, e.name), e.venue), /* panel tour 18 : aussi « Ailleurs en France » (pas d'alcool mis en avant) */ fin: e.end && e.heure_inconnue !== true /* panel tour 18 : jamais « – 05h00 » sans heure de début */ && !isNaN(Date.parse(e.end)) ? new Date(e.end).toISOString() : '', heureInconnue: e.heure_inconnue === true, billetterieOrga: /^https:\/\/[^\s"<>]+$/.test(e.billetterie_organisateur?.url || '') ? { url: e.billetterie_organisateur.url, compte: String(e.billetterie_organisateur.compte || '').replace(/[^\w.]/g, '') } : pageDuLieu ? { url: pageDuLieu, compte: '' } : null, age_min: ageMinSoiree(e.age_min) ?? ageDuTexte(`${e.name || ''} ${e.description || ''} ${e.accroche || ''}`), /* lot données (src/qualite-soirees.mjs) : 18 si « interdite aux mineurs » / 18+ */
      .../* panel tour 11 : jamais le lieu en organisateur d'une annonce d'agrégateur ; tour 16 : l'organisateur écrit passe devant le compte du lieu */ creditSoiree(e, zone === 'cote' ? affiche : ''), artistes: Array.isArray(e.artistes) ? e.artistes.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : [], buzz: e.buzz ?? null, offres: offres.length >= 2 ? offres : [],
      // 09/12/2026 (lot données, panel tour 10) : disponibilité relevée sur la billetterie (jamais supposée), contact officiel du lieu.
      disponibilite: ['en_vente', 'complet', 'bientot'].includes(e.disponibilite) ? e.disponibilite : '', venteDebut: venteDebutPropre(e.vente_debut) /* Search Console 24/12/2026 : début des ventes relevé sur la billetterie (validFrom), jamais deviné */, contactLieu: contactLieuPropre(e.contact_lieu),
      // Contrôle terrain du 19/12/2026 : condition du prix relue sur la source (F-08, « consommation obligatoire ») et page où un champ a
      // été relu à la main (F-10, prix de Stella Peel lu sur nice.fr, pas sur nouvelle-vague.com) : citée sur la fiche.
      // Décision du comité du 19/12/2026 (« prix-sur-place ») : prix sur place plus bas écrit par l'organisateur, montré seulement sur la fiche.
      surPlace: typeof e.prix_sur_place === 'number' && e.prix_sur_place > 0 && e.prix_sur_place < 500 ? e.prix_sur_place : null,
      prixCondition: typeof e.prix_condition === 'string' ? e.prix_condition.trim().slice(0, 60) : '', verifieSur: /^https:\/\/[^\s"<>]+$/.test(e._verifie_sur?.url || '') ? { url: e._verifie_sur.url, champs: (e._verifie_sur.champs || []).filter((k) => typeof k === 'string') } : null,
      festival: RE_FESTIVAL.test(`${e.name} ${(e.tags || []).join(' ')}`), etudiant: RE_ETUDIANT.test(`${e.name} ${(e.tags || []).join(' ')} ${e.public_cible || ''} ${e.accroche || ''}`), /* B-03 (terrain 24/12) : l'accroche compte, comme sur la page Soirées étudiantes */
    };
  };
  const soirees = [];
  for (const e of fiables) soirees.push(await preparer(e, 'cote'));
  for (const x of soirees) if (x.organisateur) x.nom = titreNomOfficiel(x.nom, x.organisateur); // panel tour 30 : « Je-Dis-Techno » → « Je Dis Techno »
  for (const x of soirees) { x.description = sansGratuitContredit(x.description, x.prix); x.accroche = sansGratuitContredit(x.accroche, x.prix); x.description = sansContradictionTete(x.description, x); x.accroche = sansContradictionTete(x.accroche, x); } // panel tour 27 (Mungo's HI FI) ; tour 30 : « Entrée gratuite » sous « Prix non communiqué »
  // Date contredite par l'affiche lue : soirée retirée (24/11/2026). Une soirée de la veille dont l'affiche n'a pas pu être lue
  // reste, sans affiche et jamais dans les posts (confiance 0,8) : un jour sans IA ne doit pas vider l'agenda.
  { const avant = soirees.length;
    for (let i = soirees.length - 1; i >= 0; i--) { const e = fiables[i]; if (DATES_CONTREDITES.has(`${e.name}|${e.start}`)) { log(`Site : « ${e.name} » (${cle(e.start)}) retirée : ${DATES_CONTREDITES.has(`${e.name}|${e.start}`) ? 'l\'affiche montre une autre date' : 'date de la veille non confirmée par l\'affiche'}`); soirees.splice(i, 1); } }
    if (soirees.length < avant) log(`Site : ${avant - soirees.length} soirée(s) retirée(s) pour date non confirmée.`); }
  // Une affiche ne sert qu'à UNE soirée (12/11/2026) : voir uneAfficheParSoiree.
  uneAfficheParSoiree(soirees, lire(VERIF, {}));
  fixerSiglesOrgas(soirees); // panel tour 25 : « jdt » trouve toutes les soirées qui nomment Je Dis Techno
  { const b = soirees.map((x) => x.buzz || 0).sort((x, y) => y - x); SEUIL_DEMANDE = Math.max(0.85, b[Math.floor(b.length / 8)] ?? 1); }
  // Grandes villes de France : rubrique à part (jamais mélangée à l'agenda de la Côte d'Azur et du Var).
  const soireesFrance = [];
  for (const e of fusionner(eventsFrance || []).filter((x) => !x.douteux && !villeOccitanie(x) && (x.verifie || (x.confiance ?? 0) >= 0.85)).filter((x) => { const t = Date.parse(x.start); return t >= debut && t <= fin; }).sort((x, y) => x.start.localeCompare(y.start))) soireesFrance.push(await preparer(e, 'france'));
  // Occitanie : toute la région, rubrique du site (jamais sur Instagram).
  const soireesOccitanie = [];
  for (const e of fusionner([...(eventsOccitanie || []), ...(eventsFrance || []).filter((x) => villeOccitanie(x))]).filter((x) => !x.douteux && (x.confiance ?? 0) >= 0.75).filter((x) => { const t = Date.parse(x.start); return t >= debut && t <= fin; }).sort((x, y) => x.start.localeCompare(y.start))) soireesOccitanie.push(await preparer(e, 'occitanie'));
  // 01/01/2027 : la règle « une affiche = une soirée » s'applique aussi aux rubriques France et Occitanie (le logo de Bypass était resté
  // sur deux soirées toulousaines du 16/01).
  { const verifs = lire(VERIF, {}); uneAfficheParSoiree(soireesFrance, verifs); uneAfficheParSoiree(soireesOccitanie, verifs); }
  for (const x of [...soireesFrance, ...soireesOccitanie]) { x.description = sansGratuitContredit(x.description, x.prix); x.accroche = sansGratuitContredit(x.accroche, x.prix); x.description = sansContradictionTete(x.description, x); x.accroche = sansContradictionTete(x.accroche, x); }
  await writeFile(VERIF, JSON.stringify(cache, null, 1) + '\n');
  // Chaque enrichissement a son propre temps (avant, un seul budget partagé s'épuisait avant les clubs, festivals
  // et transports), dans un plafond global pour que le passage se termine toujours.
  const etape = (min) => { LIMITE = Math.min(Date.now() + min * 60e3, PLAFOND); };
  etape(5); const partenaires = await identifierPartenaires(log, { ig, api });
  // Logos et photos des partenaires : WebP de 176 px (affichés en 88 px au plus), au lieu de PNG jusqu'à 100 Ko.
  for (const x of partenaires) if (/\.(png|jpe?g)$/i.test(x.fichier || '') && existsSync(path.join(ROOT, x.fichier))) {
    const w = x.fichier.replace(/\.(png|jpe?g)$/i, '-176.webp');
    if (!existsSync(path.join(ROOT, w))) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(ROOT, x.fichier), '-vf', "scale='min(176,iw)':-2", '-c:v', 'libwebp', '-quality', '82', path.join(ROOT, w)]);
    if (existsSync(path.join(ROOT, w))) x.fichier = w;
  }
  etape(9); const lieux = await lieuxDeNuit({ soirees, partenaires, ig, api, log, now });
  TARDIFS = await nuitTardive();
  LIEUX_TOUS = lieux || [];
  DETAILS_LIEUX = new Map(lieux.filter((l) => l.details).map((l) => [normLieu(l.nom), l.details]));
  ADRESSES_LIEUX = new Map([...adressesDesSoirees(soirees), ...adressesDesLieux(lieux)]); // panel tour 22 : la fiche du lieu prime
  PHOTOS_COMPTES = new Map([...(partenaires || []).filter((p) => p.fichier && p.instagram).map((p) => [p.instagram.toLowerCase(), p.fichier]), ...lieux.filter((l) => l.photo && l.instagram).map((l) => [l.instagram.toLowerCase(), l.photo])]);
  { const causes = {}; for (const s of soirees) { const L = lieuDe(s, lieux); completerSiteLieu(s, L); const c = causeSeulInstagram(s, L); if (c) causes[c] = (causes[c] || 0) + 1; }
    const n = Object.values(causes).reduce((a, b) => a + b, 0);
    if (n) log(`Site : ${n} fiche(s) avec Instagram comme seul lien (${Object.entries(causes).map(([k, v]) => `${k} : ${v}`).join(' ; ')})`); }
  etape(9); await imagesManquantes({ soirees, lieux, log, now });
  ARTISTES = await artistesDesSoirees({ soirees, log });
  PHOTOS_LIEUX = new Map([...(partenaires || []).filter((p) => p.fichier && p.nom).map((p) => [normLieu(p.nom), p.fichier]), ...lieux.filter((l) => l.photo).map((l) => [normLieu(l.nom), l.photo])].filter(([k]) => k.length >= 3));
  etape(3); const festivalsGuide = await festivalsDuWeb({ partenaires, now, log }); await imagesFestivals(festivalsGuide, log);
  etape(4); await geocoder(soirees, log);
  etape(4); await aProximite(soirees, log);
  LIMITE = Math.min(Date.now(), PLAFOND); // traductions : LIMITE + 10 min
  marquerProgrammes(soirees);
  AFFICHES_COLLAGE = soirees.filter((x) => x.affiche && !x.programme && x.dims && x.dims[0] >= 600 && x.dims[1] >= x.dims[0] * 1.1 && existsSync(path.join(ROOT, x.affiche.replace(/\.jpg$/, '-800.webp')))).sort((a, b) => (b.buzz || 0) - (a.buzz || 0)).map((x) => x.affiche).filter((x, i, l) => l.indexOf(x) === i);
  TR.cache = nettoyerCacheTrad(lire(TRAD, {}));

  // Derniers posts Instagram du compte : lus sur l'API (vignettes copiées dans site/img/insta), sinon l'historique local.
  const posts = (await fluxInstagram({ hist, ig, api, log })).filter(postSansPression);

  // Actus (rubrique alimentée par la veille, src/veille.mjs), chacune avec une image : le visuel d'alerte publié
  // sur Instagram, sinon l'affiche de la soirée dont elle parle, sinon l'image de la source.
  // Panel tour 12 (lot données) : mêmes filtres que l'agenda (hors sujet, alcool, fausse rareté), doublons, soirée retirée
  // (démentie, ou fiche encore en ligne mais plus au programme). La page d'une actu écartée est supprimée plus bas.
  const actusLues = lire(path.join(ROOT, 'contenus', 'actus.json'), []).map((a) => actuSure(a, nomsComptes()))
    .filter((a) => a.titre && a.paragraphes?.length).sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .map((a) => ({ ...a, ...idsActu(a) })); // panel tour 30 : adresse sans jugement (« xxl », « plus-grande »), l'ancienne renvoie vers elle
  const triActus = filtrerActus(actusLues, { retirees: soireesRetirees(soirees, now), now }); // panel tour 16 : actus d'événements passés après les autres
  // Relecture (directeur, 11/12/2026 : « 4 relecteurs qui relisent chaque article ») : une actu contredite par sa source n'est pas
  // affichée (son adresse renvoie vers la liste des actus).
  { const { actuContredite, lireRelecture } = await import('./relecture.mjs'); const rel = lireRelecture(path.join(ROOT, 'contenus', 'relecture.json'));
    const contredites = triActus.actus.filter((a) => actuContredite(a, rel));
    if (contredites.length) { triActus.actus = triActus.actus.filter((a) => !contredites.includes(a)); triActus.ecartees.push(...contredites.map((a) => ({ titre: a.titre, id: a.id, raison: 'contredite par sa source (relecture)' }))); } }
  { const { actuDateAnterieure } = await import('./filtre-agenda.mjs'); const fausses = triActus.actus.filter((a) => actuDateAnterieure(a));
    if (fausses.length) { triActus.actus = triActus.actus.filter((a) => !fausses.includes(a)); triActus.ecartees.push(...fausses.map((a) => ({ titre: a.titre, id: a.id, raison: `date antérieure à sa parution (${actuDateAnterieure(a)})` }))); } }
  // Contrôle terrain du 12/12/2026 (« Source : monacoinfo.com » sans lien) : une actu sans lien précis vers sa source (page de
  // l'article) n'est pas publiée (règle « 0 fake news ») ; son adresse renvoie vers la liste des actus.
  { const sansSource = triActus.actus.filter((a) => !sourceActuPrecise(a.source));
    if (sansSource.length) { triActus.actus = triActus.actus.filter((a) => !sansSource.includes(a)); triActus.ecartees.push(...sansSource.map((a) => ({ titre: a.titre, id: a.id, raison: "source sans lien précis (page d'accueil, image ou rien)" }))); } }
  for (const x of triActus.ecartees) log(`Site : actu « ${x.titre} » écartée (${x.raison})`);
  const ALIAS_ACTUS = aliasActus(actusLues, triActus); // panel tour 30 : une adresse d'actu publiée ne tombe jamais en 404
  const actus = await imagesActus(triActus.actus, { soirees, hist });

  await assets(soirees);
  attribuerPhotosVraies(soirees); // panel tour 12 : une photo de lieu par soirée sans affiche
  NOTIF = { soirs: {}, actus: actus.slice(0, 15).map((a) => Date.parse(a.date)).filter((x) => !isNaN(x)) };
  // 28/11/2026 (contrôle terrain) : l'heure de début de chaque soirée, pour que la pastille ne compte que celles pas encore finies.
  // 12/12/2026 (contrôle terrain : pastille 16, page 17) : une soirée qui commence avant 6 h compte aussi pour la nuit de la veille
  // (after), comme sur la page Ce soir ; [début, fin] quand la fin est connue (spectacle, fin publiée).
  for (const x of soirees) if (x.zone !== 'occitanie' && x.zone !== 'france' && duSoir(x)) for (const j of new Set([x.jour, nuitDe(x)])) (NOTIF.soirs[j] ||= []).push(finAffichage(x) ? [Math.round(Date.parse(x.debut) / 6e4), Math.round(finAffichage(x) / 6e4)] : Math.round(Date.parse(x.debut) / 6e4)); // minutes (26/12/2026, poids de l'accueil)
  NOTIF.soirs = Object.fromEntries(Object.entries(NOTIF.soirs).sort().filter(([j]) => j >= cle(new Date(now.getTime() - 864e5).toISOString())).slice(0, 3)); // veille, jour, lendemain (26/12/2026 : le site est reconstruit chaque heure)
  const compte = config.compte || '@teufy_official';
  const T = { ...TEUFY, ...(config.site || {}) };
  // Nombre total de partenaires annoncé : « plus de 200 » partout (décision du directeur du 08/12/2026, source de vérité),
  // lu dans config.site.partenaires. La vitrine de la page Partenaires compte, elle, les logos réellement affichés.
  { const m = String(T.partenaires || '').match(/\d+/); T.nbPartenaires = m ? m[0] : '200'; T.partenaires = `plus de ${T.nbPartenaires}`; }
  VIGNETTE_TEXTE = config.site?.vignette_texte === true;
  RESEAUX_TEUFY = Array.isArray(config.site?.reseaux_teufy) ? config.site.reseaux_teufy : [];
  GOOGLE = (config.site?.google_verification || '').trim(); BING = (config.site?.bing_verification || '').trim();
  // Domaine propre (ex. teufyparty.com) : fichier CNAME lu par GitHub Pages ; vide = adresse GitHub Pages.
  const domaine = (config.site?.domaine || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (domaine) { URL_SITE = `https://${domaine}/`; await writeFile(path.join(ROOT, 'CNAME'), `${domaine}\n`); }
  else if (existsSync(path.join(ROOT, 'CNAME'))) spawnSync('rm', ['-f', path.join(ROOT, 'CNAME')]);
  CODES = (config.codes_promo || []).filter((c) => c.code && c.s_applique && (!c.jusqu_au || Date.parse(c.jusqu_au) >= now.getTime()));
  AVANTAGES = avantagesAffichables(config.site?.avantages, now.getTime()); // contrôle terrain 09/12 : jamais d'offre d'alcool (src/lieux-regles.mjs)
  const majTexte = (t) => t.majLe.replace('{d}', paris(now, { day: 'numeric', month: 'long' }, t.locale));

  // 12/12/2026 (contrôle terrain : « 75 soirées à venir », « Nice 35 » à 2 h, l'agenda en comptait 68 et 32) : chaque compteur garde
  // aussi la fin des soirées qui se terminent dans les 48 h (NAV_FINS) ; le navigateur retire celles déjà finies à son heure.
  const listesNav = [
    ...VILLES_SEO.map((v) => [`${v.slug}/`, soirees.filter((x) => v.re.test(`${x.ville} ${x.lieu}`))]),
    ...PAGES_STYLES.map((k) => [`soirees-${k}/`, soirees.filter((x) => x.styles.includes(k))]),
    ...SELECTIONS.map((sel) => [`${sel.slug}/`, soirees.filter((x) => sel.garde(x, now))]),
    ['festivals/', soirees.filter((x) => x.festival)], ['occitanie/', soireesOccitanie], ['france/', soireesFrance],
  ].filter(([, l]) => l.length > 0);
  COMPTES_NAV = Object.fromEntries(listesNav.map(([d, l]) => [d, l.length]));
  COMPTES_NAV_PRETS = true;
  NAV_FINS = Object.fromEntries(listesNav.map(([d, l]) => [d, finsProches(l, now.getTime())]).filter(([, f]) => f));
  const rendre = () => {
    const pages = [];
    for (const lang of LANGUES) {
      const t = TXT[lang];
      const P = pre(lang);
      const tr = (x) => trad(lang, x);
      // Panel tour 32 : tutoiement des textes repris, sur le site français seulement (les traductions gardent leur clé de cache).
      const trT = (x) => (lang === 'fr' ? tutoiement(x) : tr(x));
      // Contrôle terrain du 24/12 (B-06, AG-03) : « Concert » et les styles écrits sur la carte sont lus sur la soirée française,
      // jamais sur sa traduction (Keen V devenait « Fiesta » en espagnol ; « Concerts · Live » : 23 soirées en fr, 17 en es).
      const vf = (s) => ({ concert: estConcertAssis(s), ...(lang === 'fr' ? {} : { sv: stylesEcritsFr(s) }) });
      const sl = soirees.map((s) => ({ ...s, nom: titreTraduit(s.nom, lang), ...vf(s), accroche: trT(s.accroche), description: trT(s.description) })); // panel tour 14 : titres génériques traduits à la main
      const sf = soireesFrance.map((s) => ({ ...s, nom: titreTraduit(s.nom, lang), ...vf(s), accroche: trT(s.accroche) }));
      const so = soireesOccitanie.map((s) => ({ ...s, nom: titreTraduit(s.nom, lang), ...vf(s), accroche: trT(s.accroche), description: trT(s.description) }));
      const ctx = (chemin) => ({ lang, t, tr, chemin, base: '../'.repeat((lang === 'fr' ? 0 : 1) + chemin.split('/').filter(Boolean).length), compte, T, maj: majTexte(t), actus, partenaires, lieux, festivalsGuide, posts });
      const ajoute = (chemin, f) => pages.push([`${P}${chemin}`, f(ctx(chemin))]);
      ajoute('', (c) => page({ ...c, soirees: sl, posts, now }));
      ajoute('a-propos/', (c) => aPropos({ ...c, nb: sl.length, posts })); // même nombre et même périmètre que l'accueil
      for (const v of VILLES_SEO) ajoute(`${v.slug}/`, (c) => pageVille({ ...c, v, soirees: sl.filter((x) => v.re.test(`${x.ville} ${x.lieu}`)), now }));
      for (const k of PAGES_STYLES) ajoute(`soirees-${k}/`, (c) => pageStyle({ ...c, cleStyle: k, soirees: sl.filter((x) => x.styles.includes(k)) }));
      ajoute('festivals/', (c) => pageFestivals({ ...c, soirees: sl.filter((x) => x.festival) }));
      ajoute('actus/', (c) => pageActus(c));
      for (const a of actus) ajoute(`actus/${a.id}/`, (c) => pageActu({ ...c, a }));
      ajoute('partenaires/', (c) => pagePartenaire(c));
      ajoute('faq/', (c) => pageFaq(c));
      ajoute('bien-sortir/', (c) => pageBienSortir(c));
      ajoute('accessibilite/', (c) => pageAccessibilite(c));
      ajoute('presse/', (c) => pagePresseContact({ ...c, quoi: 'presse' }));
      ajoute('contact/', (c) => pagePresseContact({ ...c, quoi: 'contact' }));
      ajoute('ambassadeurs/', (c) => pageAmbassadeur(c));
      ajoute('bde/', (c) => pageBde({ ...c, soirees: sl.filter((x) => x.etudiant) }));
      for (const cle of Object.keys(PAGES_LEGALES)) ajoute(`${cle}/`, (c) => pageLegal({ ...c, cle }));
      if (VERSIONS.length) ajoute('mises-a-jour/', (c) => pageMisesAJour(c));
      for (const k of Object.keys(SORTIES).filter((x) => SORTIES[x].filtre)) ajoute(`${k}/`, (c) => pageSorties({ ...c, cleS: k }));
      for (const s of sl) ajoute(`soiree/${s.id}/`, (c) => pageSoiree({ ...c, s, soirees: sl }));
      for (const s of sf) ajoute(`soiree/${s.id}/`, (c) => pageSoiree({ ...c, s, soirees: sf }));
      for (const s of so) ajoute(`soiree/${s.id}/`, (c) => pageSoiree({ ...c, s, soirees: so }));
      ajoute('occitanie/', (c) => pageOccitanie({ ...c, soirees: so }));
      for (const v of [...new Set(so.map((x) => x.filtreVille))].filter(Boolean)) ajoute(`occitanie/${v}/`, (c) => pageOccitanie({ ...c, soirees: so.filter((x) => x.filtreVille === v), cleVille: v }));
      ajoute('france/', (c) => pageFrance({ ...c, soirees: sf }));
      for (const v of [...new Set(sf.map((x) => x.filtreVille))]) ajoute(`france/${v}/`, (c) => pageFrance({ ...c, soirees: sf.filter((x) => x.filtreVille === v), cleVille: v }));
      ajoute('clubs-bars/', (c) => pageLieux(c));
      if (ARTISTES.length) { ajoute('artistes/', (c) => pageArtistes(c)); for (const a of ARTISTES) ajoute(`artistes/${a.slug}/`, (c) => pageArtiste({ ...c, a, soirees: sl })); }
      ajoute('ce-soir/', (c) => pageCeSoir({ ...c, soirees: sl, now }));
      ajoute('manger-tard/', (c) => pageMangerTard(c));
      ajoute('after/', (c) => pageAfter({ ...c, soirees: sl }));
      ajoute('avantages/', (c) => pageAvantages({ ...c, now, soirees: sl }));
      for (const code of CODES) if (sl.some((x) => promoDe(x) === code)) ajoute(`avantages/${slug(code.code)}/`, (c) => pageCode({ ...c, code, soirees: sl.filter((x) => promoDe(x) === code) }));
      for (const sel of SELECTIONS) ajoute(`${sel.slug}/`, (c) => pageSelection({ ...c, sel, soirees: soireesSelection(sel, soirees, sl, now), ailleurs: [] /* panel tour 21 (lot données) : les pages « … sur la Côte d'Azur » ne montrent que la zone (plus de Nantes, Rennes ni IPN Aix) ; Occitanie et France gardent leurs pages */, now }));
      for (const l of lieux || []) if (l.slug) ajoute(`clubs-bars/${l.slug}/`, (c) => pageLieu({ ...c, l, toutes: sl, soirees: [...sl, ...so].filter((x) => (l.soirees || []).includes(x.id)) }));
    }
    return pages;
  };
  NB_VILLES.cote = soirees.length; NB_VILLES.franceTotal = soireesFrance.length; NB_VILLES.occitanieTotal = soireesOccitanie.length;
  for (const x of soireesFrance) NB_VILLES.france[x.filtreVille] = (NB_VILLES.france[x.filtreVille] || 0) + 1;
  for (const x of soireesOccitanie) NB_VILLES.occitanie[x.filtreVille] = (NB_VILLES.occitanie[x.filtreVille] || 0) + 1;
  PARTAGE_ACTIF = true; // images de partage des fiches sans affiche faites pendant ce build seulement (jamais pendant les tests)
  let pages = rendre();
  if (Object.keys(TR.manque).length && await traduireManquants(log)) pages = rendre();
  PARTAGE_ACTIF = false; nettoyerPartage();
  await writeFile(TRAD, JSON.stringify(TR.cache, null, 1) + '\n');
  await sauverTeintes();

  // Anciennes pages de soirées (passées) : supprimées pour ne pas garder de liens morts dans Google.
  const slParLangue = {};
  // 09/12/2026 (panel tour 8) : les pages « retirée » ne nommaient plus la soirée (le nom se perdait d'une reconstruction à
  // l'autre). Il est relu dans les soirées brutes des sources (même identifiant : nom + date), sans rien deviner.
  const RETIREES = lire(path.join(ROOT, 'contenus', 'fiches-retirees.json'), {});
  // 19/12/2026 (Search Console : 934 pages en 404, anciennes soirées) : une fiche passée n'est plus supprimée sans rien laisser.
  // Son adresse garde une page « soirée terminée » (sans index, renvoi immédiat vers l'agenda), pendant 365 jours après la soirée.
  // Liste des adresses à garder : contenus/soirees-passees.json (identifiant → jour), complétée à chaque reconstruction.
  const FICHIER_PASSEES = path.join(ROOT, 'contenus', 'soirees-passees.json');
  // 31/12/2026 (soirées passées de Grenoble, Rennes, Montpellier encore en ligne) : seulement les soirées de la Côte. Une soirée
  // passée hors zone (preuve écrite : src/zone-source.mjs, preuveArchiveHorsZone) va dans « hors_zone » du même fichier et
  // n'a plus de page (adresse jamais indexée ni dans le plan du site).
  const ARCHIVES_HORS = archivesHorsZone(lire(FICHIER_PASSEES, {}).hors_zone, now);
  const PASSEES = soireesPasseesAGarder(lire(FICHIER_PASSEES, {}).soirees || {}, now, ARCHIVES_HORS);
  const aujourdhuiParis = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
  const brutes = brutesParId([...(events || []), ...(eventsFrance || []), ...(eventsOccitanie || [])]);
  { // Fiches françaises qui deviennent passées à ce passage : ville, lieu et rubrique lus dans la fiche avant qu'elle soit remplacée.
    const faitesFr = new Set(pages.map(([c]) => c.match(/^soiree\/([^/]+)\/$/)?.[1]).filter(Boolean)), d = path.join(ROOT, 'soiree');
    if (existsSync(d)) for (const x of readdirSync(d)) {
      const jour = x.match(/-(\d{4}-\d{2}-\d{2})(?:-\d+)?$/)?.[1];
      if (faitesFr.has(x) || !jour || jour >= aujourdhuiParis || !ID_FICHE.test(x) || ARCHIVES_HORS[x]) continue;
      let h = ''; try { h = readFileSync(path.join(d, x, 'index.html'), 'utf8'); } catch { continue; }
      const info = infosAncienneFiche(h), r = RETIREES[x] || {};
      const preuve = preuveArchiveHorsZone({ id: x, ville: info.ville || r.ville || '', lieu: info.lieu || r.lieu || '', rubrique: rubriqueAncienneFiche(h) });
      if (preuve) { ARCHIVES_HORS[x] = { jour, preuve }; delete PASSEES[x]; }
    }
  }
  // Contrôle terrain du 19/12/2026 (C-01 : favori d'une soirée France ou Occitanie dit « n'est plus au programme » ; C-02 : favori d'une
  // fiche renommée perdu) : liste de toutes les fiches en ligne et table ancien identifiant → nouvelle fiche (site/soirees-en-ligne.json).
  const ENLIGNE = { u: [], a: {} };
  for (const l of LANGUES) {
    const d = path.join(ROOT, pre(l), 'soiree');
    // 28/11/2026 (contrôle terrain) : on garde seulement les fiches vraiment générées ce passage (avant : tout identifiant
    // réservé, même pour une soirée retirée ensuite, d'où des fiches figées et des .ics en 404 encore en ligne).
    const faites = new Set(pages.map(([c]) => c.match(/(?:^|\/)soiree\/([^/]+)\/$/)?.[1]).filter(Boolean));
    if (l === 'fr') ENLIGNE.u = [...faites];
    const villeDe = new Map([...soirees, ...soireesFrance, ...soireesOccitanie].map((y) => [y.id, y.ville || '']));
    if (existsSync(d)) for (const x of readdirSync(d)) if (!faites.has(x)) {
      // Ville de l'ancienne fiche (données Google de la fiche, ou repère laissé dans la page de redirection précédente).
      const info = (() => { try { return infosAncienneFiche(readFileSync(path.join(d, x, 'index.html'), 'utf8')); } catch { return { nom: '', ville: '', lieu: '', styles: [] }; } })();
      { const b = brutes.get(x.replace(/(-\d{4}-\d{2}-\d{2})-\d+$/, '$1')); if (b) { info.nom ||= b.nom; info.ville ||= b.ville; info.lieu ||= b.lieu; } }
      { const r = RETIREES[x] || RETIREES[x.replace(/(-\d{4}-\d{2}-\d{2})-\d+$/, '$1')]; if (r) { info.nom ||= r.nom || ''; info.ville ||= r.ville || ''; info.lieu ||= r.lieu || ''; } }
      info.nom ||= nomDepuisId(x); info.ville ||= villeDepuisId(x);
      const ancienne = info.ville;
      rmSync(path.join(d, x), { recursive: true, force: true });
      // 03/12/2026 (contrôle terrain) : une soirée encore à venir dont l'adresse a changé (nom corrigé par la source) ou qui a
      // été retirée laissait une 404 (liens partagés, favoris cassés). Son ancienne adresse renvoie vers la fiche de la même
      // nuit au nom le plus proche, sinon vers l'agenda ; jamais indexée.
      const jour = x.match(/-(\d{4}-\d{2}-\d{2})$/)?.[1];
      if (!jour) continue;
      if (jour < aujourdhuiParis) { if (ID_FICHE.test(x) && passeeAGarder(jour, now) && !ARCHIVES_HORS[x]) PASSEES[x] = jour; continue; } // page « soirée terminée » écrite plus bas
      const rel = pre(l) ? '../../../' : '../../';
      // Contrôle terrain du 16/12/2026 (« Rap & Pop-Rock Night » renommée « Le Mome & Adamé ») : une fiche dont seul le nom a changé
      // (même nuit, même lieu, une seule soirée ce soir-là à ce lieu, pas démentie) renvoie vers sa nouvelle adresse.
      const cleL = (v) => sansAccent(v).replace(/[^a-z0-9]/g, ''), memeLieu = info.lieu && !RETIREES[x] ? soirees.filter((y) => y.jour === jour && y.id !== x && cleL(y.lieu) === cleL(info.lieu)) : [];
      const c0 = memeLieu.length === 1 ? `soiree/${memeLieu[0].id}/` : cibleRedirection(x, { faites: [...faites], villeDe, ville: ancienne, series: new Map(soirees.filter((y) => y.autres_dates?.length).map((y) => [y.id, y.autres_dates.map((d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.parse(d) - 5 * 3600e3)))])) });
      mkdirSync(path.join(d, x), { recursive: true });
      const slL = (slParLangue[l] ||= soirees.map((y) => ({ ...y, accroche: trad(l, y.accroche) })));
      // Seulement un vrai renommage : même nuit et même lieu, ou mots de l'un tous dans l'autre (« didj-k » → « didj-k-house-tech-house-
      // techno ») ; jamais une autre soirée de la ville (« l'année 2027 au Jimmy'z » renvoie au Monte-Carlo Bay, ce n'est pas la même).
      { const cible = c0.match(/^soiree\/([^/]+)\/$/)?.[1], mots = (id) => id.replace(/-\d{4}-\d{2}-\d{2}(?:-\d+)?$/, '').split('-').filter(Boolean), dans = (a, b) => a.length && a.every((m) => b.includes(m));
        if (l === 'fr' && cible && (memeLieu.length === 1 || dans(mots(x), mots(cible)) || dans(mots(cible), mots(x)))) ENLIGNE.a[x] = cible; }
      const html = pageAncienneFiche({ lang: l, rel, cible: c0, nom: info.nom, ville: ancienne, lieu: info.lieu, styles: info.styles, id: x, compte, soirees: slL, now, maj: majTexte(TXT[l]) });
      writeFileSync(path.join(d, x, 'index.html'), l === 'ar' ? html.replace(/→/g, '←') : html);
    }
    // Soirées passées (celles de ce passage et celles des passages précédents) : page « soirée terminée » vers l'agenda.
    for (const [x, jour] of Object.entries(PASSEES)) {
      if (faites.has(x) || jour >= aujourdhuiParis || !ID_FICHE.test(x) || ARCHIVES_HORS[x]) continue;
      const f = path.join(d, x, 'index.html');
      mkdirSync(path.join(d, x), { recursive: true });
      writeFileSync(f, pageSoireeTerminee({ lang: l, rel: pre(l) ? '../../../' : '../../', nom: RETIREES[x]?.nom || nomDepuisId(x) }));
    }
    // Pages de villes (France, Occitanie) sans soirée à venir : supprimées elles aussi.
    for (const r of ['france', 'occitanie']) { const dr = path.join(ROOT, pre(l), r); if (existsSync(dr)) for (const x of readdirSync(dr, { withFileTypes: true })) if (x.isDirectory() && !pages.some(([c]) => c === `${pre(l)}${r}/${x.name}/`)) rmSync(path.join(dr, x.name), { recursive: true, force: true }); }
    // Fiches artistes qui n'ont plus de date (ou retirées) : supprimées, comme les soirées passées.
    const dart = path.join(ROOT, pre(l), 'artistes');
    if (existsSync(dart)) for (const x of readdirSync(dart, { withFileTypes: true })) if (x.isDirectory() && !ARTISTES.some((a) => a.slug === x.name)) rmSync(path.join(dart, x.name), { recursive: true, force: true });
    // Fiches de lieux retirés de l'annuaire (introuvables, fermés, doublons, ville corrigée) : supprimées. Garde-fou : jamais
    // si l'annuaire est anormalement court (lecture ratée).
    const dl = path.join(ROOT, pre(l), 'clubs-bars');
    if ((lieux || []).length > 50 && existsSync(dl)) for (const x of readdirSync(dl, { withFileTypes: true })) if (x.isDirectory() && !lieux.some((y) => y.slug === x.name || (y.alias || []).includes(x.name))) rmSync(path.join(dl, x.name), { recursive: true, force: true });
    // Panel tour 26 : ancienne adresse d'une fiche fusionnée (doublon) : page de redirection vers la fiche gardée, sans index.
    for (const y of lieux || []) for (const a of y.alias || []) { if (!/^[a-z0-9-]+$/.test(a) || a === y.slug) continue; mkdirSync(path.join(dl, a), { recursive: true });
      writeFileSync(path.join(dl, a, 'index.html'), pageAliasLieu({ lang: l, rel: pre(l) ? '../../../' : '../../', cible: `clubs-bars/${y.slug}/`, nom: y.nom })); }
    const da = path.join(ROOT, pre(l), 'actus');
    // Panel tour 30 (concurrents : l'actu Alonzo publiée la veille en 404) : l'adresse d'une actu écartée, fusionnée ou renommée n'est
    // plus supprimée : page de renvoi (sans index) vers l'actu gardée, ou vers /actus/.
    const renvoi = (id, cible) => { if (!/^[a-z0-9-]+$/.test(id) || actus.some((a) => a.id === id)) return; mkdirSync(path.join(da, id), { recursive: true });
      writeFileSync(path.join(da, id, 'index.html'), pageAliasLieu({ lang: l, rel: pre(l) ? '../../../' : '../../', cible: cible ? `actus/${cible}/` : 'actus/', nom: 'Actus', type: 'actu-renommee' })); };
    if (existsSync(da)) for (const x of readdirSync(da, { withFileTypes: true })) if (x.isDirectory() && !actus.some((a) => a.id === x.name) && !ALIAS_ACTUS.has(x.name)) renvoi(x.name, '');
    for (const [id, cible] of ALIAS_ACTUS) renvoi(id, actus.some((a) => a.id === cible) ? cible : '');
    // Panel tour 31 (organisateurs : /en/partners/ en 404, l'adresse anglaise naturelle) : adresses traduites des pages pros, en renvoi.
    for (const [a, cible] of Object.entries(ALIAS_PAGES_LANGUE[l] || {})) { const dd = path.join(ROOT, pre(l), a); mkdirSync(dd, { recursive: true });
      writeFileSync(path.join(dd, 'index.html'), pageAliasLieu({ lang: l, rel: '../../', cible, nom: 'Teufy', type: 'adresse-traduite' })); }
  }
  for (const [dossier, html] of pages) {
    await mkdir(path.join(ROOT, dossier), { recursive: true });
    // 03/12/2026 (contrôle terrain) : en arabe (droite à gauche), « → » pointait vers l'arrière (« › » est retourné tout seul).
    await writeFile(path.join(ROOT, dossier, 'index.html'), dossier.startsWith('ar/') ? html.replace(/→/g, '←') : html);
  }
  await writeFile(path.join(ROOT, '404.html'), page404(TXT.fr));
  await ics([...soirees, ...soireesOccitanie, ...soireesFrance.filter((x) => !soirees.some((s) => s.id === x.id))], compte); // pages France aussi (bouton « Ajouter au calendrier »)
  await fluxIcs(soirees, compte); // après le nettoyage des .ics des soirées passées

  const jourIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
  const chemins = [...new Set(pages.map(([d]) => d.replace(/^(en|it|es|zh|ar)\//, '')))].filter((c) => !HORS_INDEX.has(c));
  // Date de dernière modification réelle quand on la connaît (audit SEO du 27/11/2026 : toutes les URL avaient la date du jour).
  const MAJ_PAGE = (c) => { const a = /^actus\/([^/]+)\/$/.exec(c) && actus.find((x) => `actus/${x.id}/` === c); if (a) return String(a.ajout || a.date || '').slice(0, 10); if (/^(mentions-legales|cgu|cgv|confidentialite|reglement-concours)\/$/.test(c)) return '2026-12-19'; /* refonte juridique du 19/12/2026 */ return ''; };
  const prio = (c) => (!c ? '1.0' : /^soiree\//.test(c) ? '0.6' : /^(actus\/.|mentions)/.test(c) ? '0.5' : '0.8');
  const urls = LANGUES.flatMap((l) => chemins.map((c) => `  <url><loc>${URL_SITE}${pre(l)}${c}</loc><lastmod>${MAJ_PAGE(c) || datePageConnue(`${pre(l)}${c}`) || jourIso}</lastmod><changefreq>daily</changefreq><priority>${prio(c)}</priority>${LANGUES.map((x) => `<xhtml:link rel="alternate" hreflang="${x}" href="${URL_SITE}${pre(x)}${c}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${URL_SITE}${c}"/></url>`));
  await writeFile(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
  // Robots, ai.txt et TDMRep : moteurs de recherche, aperçus de liens (dont la récupération des médias par Instagram) et IA
  // autorisés, entraînement compris ; seuls les aspirateurs sans intérêt refusés (décision du fondateur du 21/12/2026,
  // src/anti-scraping.mjs). llms.txt rétabli le 25/12/2026 (audit SEO et GEO du 25/12, accord écrit du fondateur) : résumé
  // factuel de Teufy pour les IA, sans aucune phrase d'interdiction, jamais lié depuis les pages (exigences communes, section 7).
  const prives = ['/out/', '/apercus/', '/livrables/', '/tests/', '/studio/', '/veille/', '/tiktok/', '/pilotage/'];
  await writeFile(path.join(ROOT, 'robots.txt'), robotsTxt({ urlSite: URL_SITE, prives }));
  await writeFile(path.join(ROOT, 'ai.txt'), AI_TXT);
  await mkdir(path.join(ROOT, '.well-known'), { recursive: true });
  await writeFile(path.join(ROOT, '.well-known', 'tdmrep.json'), tdmrep(URL_SITE));
  await writeFile(path.join(ROOT, 'llms.txt'), llmsTxt({ T, soirees, jourIso }));
  // Dates de dernière modification réelle des pages (dateModified du JSON-LD), gardées d'un passage à l'autre.
  enregistrerDatesPages();
  // Index de recherche « hors soirées » (12/11/2026 : « bisous bisous » ne trouvait rien car c'est un club sans soirée
  // à venir) : lieux, artistes, villes et festivals, pour que la recherche propose toujours la bonne page.
  await writeFile(path.join(SITE, 'recherche.json'), JSON.stringify(indexRecherche({ lieux, soirees, artistes: ARTISTES, soireesFrance, soireesOccitanie, festivals: festivalsGuide, restos: partenaires, tardifs: TARDIFS })));
  // Panel tour 22 (directeur, iPhone : la loupe rechargeait l'accueil) : index léger des soirées pour la couche de recherche.
  await writeFile(path.join(SITE, 'recherche-soirees.json'), JSON.stringify(indexSoirees(soirees)));
  await writeFile(path.join(SITE, 'soirees-en-ligne.json'), JSON.stringify(ENLIGNE));
  await writeFile(FICHIER_PASSEES, `${JSON.stringify({ note: 'Adresses de soirées passées gardées en page « soirée terminée » (sans index, renvoi vers l\'agenda), 365 jours après la soirée. Complété par src/site.mjs. Seulement les soirées de la Côte : celles qui ne l\'y étaient pas sont dans hors_zone, avec leur preuve, et n\'ont plus de page.', soirees: Object.fromEntries(Object.entries(soireesPasseesAGarder(PASSEES, now, ARCHIVES_HORS)).sort()), hors_zone: Object.fromEntries(Object.entries(archivesHorsZone(ARCHIVES_HORS, now)).sort()) }, null, 1)}\n`);
  await writeFile(path.join(ROOT, '.nojekyll'), '');
  // IndexNow (Bing, Yandex, Seznam… et donc la recherche de ChatGPT) : fichier de clé publique ; l'envoi des pages se fait après publication (outils/indexnow.mjs).
  if (/^[a-f0-9]{16,128}$/.test(T.indexnow_cle || '')) await writeFile(path.join(ROOT, `${T.indexnow_cle}.txt`), T.indexnow_cle);
  log(`Site : ${pl(soirees.length, 'soirée')}, ${soirees.filter((s) => s.affiche).length} avec affiche, ${soirees.filter((s) => !s.approx).length} placée(s) précisément sur la carte, ${soirees.filter((s) => s.offres.length).length} avec comparateur de prix, ${actus.length} actu(s), ${pages.length} page(s) en ${LANGUES.length} langues`);
  return soirees;
}

// Polices, logo, photos de la DA, icônes et manifeste (site installable sur le téléphone).
async function assets() {
  const S = path.join(ROOT, 'studio', 'public');
  await mkdir(path.join(SITE, 'fonts'), { recursive: true });
  await mkdir(path.join(SITE, 'img'), { recursive: true });
  for (const f of ['inter-tight.woff2']) // inter-tight-ext.woff2 : version allégée committée (accents rares et ponctuation)
    await copyFile(path.join(S, 'fonts', f), path.join(SITE, 'fonts', f));
  await copyFile(path.join(S, 'logo.png'), path.join(SITE, 'img', 'logo.png'));
  // Logo léger pour l'en-tête et les pastilles (le PNG d'origine fait 577 px de large).
  for (const [l, out] of [[96, 'logo-96.webp'], [200, 'logo-200.webp']]) if (!existsSync(path.join(SITE, 'img', out))) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(SITE, 'img', 'logo.png'), '-vf', `scale=${l}:-2`, '-c:v', 'libwebp', '-quality', '90', path.join(SITE, 'img', out)]);
  if (!existsSync(path.join(SITE, 'img', 'favicon-64.png'))) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(SITE, 'img', 'logo.png'), '-vf', 'scale=64:-2', path.join(SITE, 'img', 'favicon-64.png')]);
  for (const f of PHOTOS) {
    const out = path.join(SITE, 'img', `${f}.jpg`);
    if (!existsSync(out)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(S, 'decors', 'da', `${f}.jpg`), '-vf', "scale='min(1200,iw)':-2", '-q:v', '5', out]);
  }
  // CSS minifiée (sans commentaires ni espaces inutiles) + version pour le cache.
  const css = readFileSync(path.join(SITE, 'style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').replace(/;}/g, '}').trim();
  await writeFile(path.join(SITE, 'style.min.css'), css);
  try { ecrireZipPresse(); } catch (e) { console.log(`Site : zip du kit presse non écrit (${e.message})`); } // panel tour 15
  const js = readFileSync(path.join(SITE, 'app.js'), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.trim()).filter(Boolean).join('\n');
  await writeFile(path.join(SITE, 'app.min.js'), js);
  // Service worker (à la racine pour couvrir tout le site) : GitHub Pages ne garde les fichiers que 10 min en cache ;
  // les images, polices et scripts sont gardés dans le navigateur, les pages restent toujours à jour (réseau d'abord).
  await writeFile(path.join(ROOT, 'sw.js'), readFileSync(path.join(SITE, 'sw-source.js'), 'utf8').replace('__VERSION__', h(css + js).slice(0, 8)));
  VERSION = h(css + js).slice(0, 8);
  // Panel tour 26 : feuille critique par modèle de page (site/css-critique.json, outils/css-critique.cjs), texte actuel des règles.
  { const g = lire(path.join(SITE, 'css-critique.json'), {}).groupes || {};
    CSS_CRITIQUE = Object.fromEntries(Object.entries(g).map(([k, cles]) => [k, cssCritique(css, cles).replace(/url\(fonts\//g, 'url(__BASE__site/fonts/')]).filter(([, v]) => v)); }
  // Images en WebP, en plusieurs largeurs (le téléphone charge la petite).
  for (const f of readdirSync(path.join(SITE, 'img'))) if (/\.jpg$/.test(f)) {
    for (const l of [400, 800, 1200]) webp(path.join(SITE, 'img', f), l);
    const b = path.join(SITE, 'img', f.replace(/\.jpg$/, '-169.webp')); // vignette 16:9 des cartes sans affiche
    if (!existsSync(b)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(SITE, 'img', f), '-vf', 'crop=iw:iw*9/16,scale=640:360', '-c:v', 'libwebp', '-quality', '72', b]);
  }
  for (const f of readdirSync(path.join(SITE, 'img', 'equipe'))) if (/\.jpg$/.test(f)) for (const l of [400, 600, 800, 1200]) webp(path.join(SITE, 'img', 'equipe', f), l);
  await writeFile(path.join(SITE, 'manifest.webmanifest'), JSON.stringify({
    name: "Teufy · Soirées de la Côte d'Azur", short_name: 'Teufy', start_url: '../', scope: '../', display: 'standalone', background_color: '#0B0B0F', theme_color: '#0B0B0F', lang: 'fr',
    icons: [{ src: 'img/icone-192.png', sizes: '192x192', type: 'image/png' }, { src: 'img/icone-512.png', sizes: '512x512', type: 'image/png' }],
  }, null, 1));
}

// Version WebP d'une image (largeur max), faite une seule fois.
// Teinte dominante d'une affiche (couleur moyenne, assombrie) : fond des cartes autour d'une affiche carrée ou
// horizontale, au lieu d'un gris ou d'une copie floutée. Gardée dans contenus/affiches-couleurs.json.
const COULEURS = path.join(ROOT, 'contenus', 'affiches-couleurs.json');
let TEINTES = null;
function teinte(affiche) {
  TEINTES ||= lire(COULEURS, {});
  if (TEINTES[affiche]) return TEINTES[affiche];
  const f = path.join(ROOT, affiche);
  if (!existsSync(f)) return '';
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', 'scale=1:1:flags=area,format=rgb24', '-f', 'rawvideo', '-'], { maxBuffer: 1e6 });
  if (!r.stdout || r.stdout.length < 3) return '';
  const [R, G, B] = [...r.stdout.subarray(0, 3)]; // couleur moyenne réelle (assombrie en CSS selon l'usage)
  TEINTES[affiche] = `#${[R, G, B].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  TEINTES.__modifie = true;
  return TEINTES[affiche];
}
export async function sauverTeintes() { if (TEINTES?.__modifie) { delete TEINTES.__modifie; await writeFile(COULEURS, JSON.stringify(TEINTES) + '\n'); } }
function webp(f, l) {
  const out = f.replace(/\.jpg$/, `-${l}.webp`);
  if (existsSync(out)) return out;
  const c = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', `scale='min(${l},iw)':-2`, '-c:v', 'libwebp', '-quality', '74', out]);
  return c.status === 0 ? out : null;
}
// <img> avec srcset WebP (petite et grande largeur) ; retombe sur le JPEG si la conversion a échoué.
// Largeur réelle d'un fichier WebP (pour déclarer au navigateur la vraie taille de chaque version).
const LARGEURS = new Map();
function largeurWebp(f) {
  if (LARGEURS.has(f)) return LARGEURS.get(f);
  let l = 0;
  try {
    const b = readFileSync(f);
    const type = b.toString('ascii', 12, 16);
    if (type === 'VP8 ') l = b.readUInt16LE(26) & 0x3fff;
    else if (type === 'VP8L') l = 1 + (((b[22] & 0x3f) << 8) | b[21]);
    else if (type === 'VP8X') l = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
  } catch { /* illisible */ }
  LARGEURS.set(f, l);
  return l;
}
// Hauteur / largeur d'un WebP (12/12/2026, contrôle terrain lot C : une affiche en paysage recadrée dans un cadre 4:5 était
// choisie trop petite par le navigateur, qui ne connaît que la largeur affichée : image agrandie et floue).
export function proportionWebp(f) {
  try {
    const b = readFileSync(f), type = b.toString('ascii', 12, 16);
    if (type === 'VP8 ') return (b.readUInt16LE(28) & 0x3fff) / (b.readUInt16LE(26) & 0x3fff);
    if (type === 'VP8L') { const w = 1 + (((b[22] & 0x3f) << 8) | b[21]), hh = 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)); return hh / w; }
    if (type === 'VP8X') return (1 + (b[27] | (b[28] << 8) | (b[29] << 16))) / (1 + (b[24] | (b[25] << 8) | (b[26] << 16)));
  } catch { /* illisible */ }
  return 0;
}
// Facteur de taille pour une image recadrée (object-fit: cover) dans un cadre de proportion `cadre` (hauteur / largeur) :
// une image plus large que le cadre est agrandie de cadre / proportion. Arrondi au dixième, au plus 2.
export const facteurRecadrage = (proportion, cadre = 1.25) => (proportion > 0 && proportion < cadre ? Math.min(2, Math.ceil((cadre / proportion) * 10) / 10) : 1);
function image(base, rel, { alt = '', sizes = '100vw', attrs = '' } = {}) {
  const largeurs = /affiches/.test(rel) ? [240, 480, 800, 1080] : [400, 600, 800, 1200]; // 240 : vignettes compactes (faites au build)
  const dispo = [];
  for (const l of largeurs) {
    const f = rel.replace(/\.jpg$/, `-${l}.webp`);
    const w = existsSync(path.join(ROOT, f)) ? largeurWebp(path.join(ROOT, f)) : 0;
    if (w && !dispo.some(([x]) => x === w)) dispo.push([w, f]); // une version plus « grande » que l'original est la même : on ne la déclare pas deux fois
  }
  if (!dispo.length) return `<img src="${base}${rel}" alt="${esc(alt)}" ${attrs}>`;
  return `<img src="${base}${dispo.at(-1)[1]}" srcset="${dispo.map(([w, f]) => `${base}${f} ${w}w`).join(', ')}" sizes="${sizes}" alt="${esc(alt)}" ${attrs}>`;
}
const TAILLES = { carte: '(min-width:980px) 360px, (min-width:640px) 46vw, 92vw' };
// 09/12/2026 (contrôle qualité du site en échec : « image floue 480px affichée à 239 % ») : une image en paysage était recadrée
// (cover) dans le cadre 4:5 de la carte, donc agrandie. Depuis le panel tour 19, elle est montrée entière (contain) : elle fait la
// largeur de la carte et la taille normale suffit (une taille agrandie ferait charger une image deux fois trop lourde).
// Meta description d'une actu : chapô, sinon premier paragraphe, sinon titre (jamais vide).
export function descriptionActu(a, tr = (x) => x) {
  // Audit du 21/12/2026 (audit-seo : description de 22 caractères en chinois, chapô traduit très court) : tant que la description
  // fait moins de 50 caractères, la phrase suivante de l'actu (chapô puis paragraphes, jamais le titre) est ajoutée.
  const coupe = (d) => (d.length > 160 ? `${d.slice(0, 157).replace(/\s+\S*$/, '')}…` : d);
  const morceaux = [a?.chapo, ...(a?.paragraphes || [])].map((x) => String(x || '').trim()).filter(Boolean).map((v) => String(tr(v)).trim()).filter(Boolean);
  let d = '';
  for (const m of morceaux) { d = d ? `${d} ${m}` : m; if (d.length >= 50) break; }
  // Bing (24/12/2026) : description encore sous 110 caractères = phrase suivante de l'actu ajoutée si elle tient sous 160.
  for (const m of morceaux) { if (longueurDesc(d) >= DESC_MIN) break; if (d.includes(m)) continue; const n = `${d} ${m}`; if (longueurDesc(n) <= DESC_MAX) d = n; }
  if (d) return coupe(d);
  const titre = String(a?.titre || '').trim();
  return titre ? coupe(String(tr(titre)).trim()) : '';
}
export const taillesCarte = () => TAILLES.carte;

// Fichiers calendrier (.ics) : « Ajouter au calendrier » sur chaque page de soirée.
// « 23 h 59 » des billetteries = minuit (le site l'écrit « minuit ») : dans l'agenda du visiteur, 00:00 (contrôle terrain 23/11/2026).
export const debutIcs = (iso) => { const t = Date.parse(iso); return new Date(t).toISOString().slice(14, 16) === '59' && /23:59/.test(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t))) ? t + 60e3 : t; };
// Panel tour 14 (lot données : startDate 22:59Z sur 33 pages pour les soirées « minuit ») : même règle dans les données pour Google.
export const debutLd = (iso) => { const t = debutIcs(iso); return Number.isFinite(t) && t !== Date.parse(iso) ? new Date(t).toISOString() : iso; };
// Contrôle terrain du 09/12/2026 : compte à rebours des soirées « minuit » (23h59 des billetteries) réglé sur 00h00 (debutLd), et
// fin de la soirée pour la fiche (app.js : « Soirée terminée », plus de bouton Billets) : fin connue, sinon début + 8 h (heure
// connue) ou le lendemain 10 h environ (date seule). Jamais affichée : sert seulement à savoir que la soirée est passée.
export const finFiche = (s) => { const f = Date.parse(s?.fin || ''), d = Date.parse(debutLd(s?.debut || '')); if (Number.isFinite(f) && (!Number.isFinite(d) || f > d)) return new Date(f).toISOString(); return Number.isFinite(d) ? new Date(d + (s?.heureInconnue ? 17 : 8) * 3600e3).toISOString() : ''; };
// Lignes de plus de 75 octets repliées (norme iCalendar), sinon certains agendas coupent ou refusent le fichier.
export const plierIcs = (l) => { const o = []; let cur = '', n = 0; for (const c of Array.from(l)) { const b = Buffer.byteLength(c); if (n + b > (o.length ? 74 : 75)) { o.push(cur); cur = ''; n = 0; } cur += c; n += b; } o.push(cur); return o.map((x, i) => (i ? ` ${x}` : x)).join('\r\n'); };
// Contrôle terrain du 23/12/2026 (C-11 : « Billets : … », « Demain : … », « Dans 2 h : … » en français sur /en/, /ar/…) : un fichier
// par langue (<id>.ics en français, <id>.<langue>.ics ailleurs), libellés et rappels dans la langue de la page ; accroche traduite,
// sinon absente (jamais du français dans un agenda anglais).
export const RAPPELS_ICS = { fr: ['Demain', 'Dans 2 h'], en: ['Tomorrow', 'In 2 hours'], it: ['Domani', 'Tra 2 ore'], es: ['Mañana', 'En 2 horas'], zh: ['明天', '2 小时后'], ar: ['غدًا', 'بعد ساعتين'] };
export const fichierIcs = (id, lang = 'fr') => `${id}${lang === 'fr' ? '' : `.${lang}`}.ics`;
// Texte d'une soirée dans un fichier agenda : tout retour à la ligne (\r, \n, \r\n, séparateurs Unicode) et tout caractère
// de contrôle est neutralisé, sinon un nom piégé pourrait injecter une ligne (lien, alarme…) dans l'agenda du visiteur.
const echIcs = (x) => String(x || '').replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\r\n|[\r\n\u2028\u2029\u0085]/g, '\\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
const fIcs = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
export function texteIcs(s, { lang = 'fr', compte = '', tr = (x) => x, maintenant = Date.now() } = {}) {
  const t = debutIcs(s.debut), e = echIcs, f = fIcs, T = TXT[lang] || TXT.fr, [demain, dans2h] = RAPPELS_ICS[lang] || RAPPELS_ICS.fr;
  const acc = s.accroche && (lang === 'fr' ? s.accroche : (tr(s.accroche) !== s.accroche ? tr(s.accroche) : ''));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Teufy//Agenda//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${s.id}@teufy`, `DTSTAMP:${f(maintenant)}`, ...datesIcs(s, t, f), `SUMMARY:${e(s.nom)}`,
    `LOCATION:${e(lieuIcs(s))}`, `DESCRIPTION:${e(`${acc ? `${acc}\n` : ''}${s.url ? `${`${lienBillet(s.url) ? 'Billets' : 'Infos'} : ${s.url}`.replace(/^\w+/, (m) => (m === 'Billets' ? T.billets : T.infos))}\n` : ''}Via Teufy ${compte}`)}`,
    ...(s.url ? [`URL:${s.url}`] : []),
    // Rappels (12/11/2026) : la veille au soir (pense à prendre ta place) et 2 h avant (on y va).
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P1D', `DESCRIPTION:${e(`${demain} : ${s.nom}`)}`, 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT2H', `DESCRIPTION:${e(`${dans2h} : ${s.nom}`)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].map(plierIcs).join('\r\n');
}
async function ics(soirees, compte) {
  const d = path.join(SITE, 'ics');
  await mkdir(d, { recursive: true });
  const garder = new Set(soirees.flatMap((s) => LANGUES.map((l) => fichierIcs(s.id, l))));
  for (const x of readdirSync(d)) if (!x.startsWith('agenda') && !garder.has(x)) rmSync(path.join(d, x), { force: true });
  for (const s of soirees) for (const lang of LANGUES) await writeFile(path.join(d, fichierIcs(s.id, lang)), texteIcs(s, { lang, compte, tr: (x) => trad(lang, x) }));
}

// Agendas à suivre (12/11/2026) : un calendrier « abonnement » (Côte d'Azur, et un par style) que le téléphone met à
// jour tout seul : les nouvelles soirées apparaissent dans l'agenda du visiteur, avec rappels. Gratuit, sans compte.
// Heure inconnue : événement « journée entière » dans l'agenda du visiteur (jamais une heure inventée).
export const datesIcs = (s, t, f) => (s.heureInconnue && /^\d{4}-\d{2}-\d{2}$/.test(s.jour || '') ? [`DTSTART;VALUE=DATE:${s.jour.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${new Date(Date.parse(`${s.jour}T12:00:00Z`) + 864e5).toISOString().slice(0, 10).replace(/-/g, '')}`] : [`DTSTART:${f(t)}`, `DTEND:${f(finIcs(s, t))}`]);
// Contrôle terrain du 12/12/2026 (14 fiches sur 42) : la fin du fichier agenda est la fin affichée sur la fiche quand elle est
// connue (finConnue, même valeur que « 18h00 – 02h30 »), sinon début + 5 h comme avant.
// Suggestions d'une fiche (« Le même soir », « Dans le même style ») : 40 km au plus ; distance inconnue : même commune seulement.
export const KM_SUGGESTION = 40;
export const suggestionAssezProche = (km, x, s) => (km != null && Number.isFinite(km) ? km <= KM_SUGGESTION : !!x?.ville && sansAccent(String(x.ville)) === sansAccent(String(s?.ville || '')));
export const finIcs = (s, t) => { const f = Date.parse(s?.fin || ''); return finConnue(s) && f > t ? f : t + 5 * 3600e3; };
async function fluxIcs(soirees, compte) {
  const d = path.join(SITE, 'ics');
  await mkdir(d, { recursive: true });
  const f = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  // Texte d'une soirée dans un fichier agenda : tout retour à la ligne (\r, \n, \r\n, séparateurs Unicode) et tout caractère
  // de contrôle est neutralisé, sinon un nom piégé pourrait injecter une ligne (lien, alarme…) dans l'agenda du visiteur.
  const e = (x) => String(x || '').replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\r\n|[\r\n\u2028\u2029\u0085]/g, '\\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
  const ecrire = (nom, titre, liste) => writeFile(path.join(d, `${nom}.ics`), ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Teufy//Agenda//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${e(titre)}`, 'X-WR-TIMEZONE:Europe/Paris', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H',
    ...liste.flatMap((s) => { const t = debutIcs(s.debut); return ['BEGIN:VEVENT', `UID:${s.id}@teufy`, `DTSTAMP:${f(Date.now())}`, ...datesIcs(s, t, f), `SUMMARY:${e(s.nom)}`,
      `LOCATION:${e([s.lieu, s.ville].filter(Boolean).join(', '))}`, `DESCRIPTION:${e(`${s.accroche ? `${s.accroche}\n` : ''}Fiche et billets : ${URL_SITE}soiree/${s.id}/\nVia Teufy ${compte}`)}`, `URL:${URL_SITE}soiree/${s.id}/`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT3H', `DESCRIPTION:${e(`Ce soir : ${s.nom}`)}`, 'END:VALARM', 'END:VEVENT']; }),
    'END:VCALENDAR', ''].map(plierIcs).join('\r\n'));
  await ecrire('agenda', "Teufy · Soirées Côte d'Azur", soirees);
  for (const k of PAGES_STYLES) await ecrire(`agenda-${k}`, `Teufy · ${STYLES_MUSIQUE.find((x) => x.cle === k)?.nom || k}`, soirees.filter((x) => x.styles.includes(k)));
}
const ICO_CAL = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function blocAbonnement({ tr, base, nom = 'agenda', libelle = '' }) {
  const https = `${URL_SITE}site/ics/${nom}.ics`, webcal = https.replace(/^https?:/, 'webcal:');
  return `<section class="abonnement reveal"><div class="abo-texte"><p class="etiquette">${esc(tr('Nouveau'))}</p><h2>${tr('Les soirées <em>dans ton agenda</em>')}</h2><p>${esc(tr(`Abonne-toi une fois à l'agenda Teufy${libelle ? ` ${libelle}` : ''} : chaque nouvelle soirée apparaît toute seule dans le calendrier de ton téléphone, avec un rappel 3 h avant. Gratuit, sans compte, tu te désabonnes quand tu veux.`))}</p></div>
<p class="abo-actions"><a class="bouton abo-apple" href="${esc(webcal)}">${ICO_CAL}<span>${esc(tr('iPhone, Mac, Outlook'))}</span></a><a class="bouton contour abo-google" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(https)}" target="_blank" rel="noopener">${ICO_CAL}<span>${esc(tr('Google Agenda'))}</span></a><a class="bouton contour copier-lien" href="${esc(https)}" data-lien="${esc(https)}">${esc(tr('Copier le lien'))}</a></p>
<p class="abo-aide abo-aide-android" hidden>${esc(tr("Sur Android : si ton téléphone te demande avec quelle appli ouvrir, choisis Chrome (pas l'appli Agenda), puis touche « Ajouter ». L'agenda Teufy apparaît ensuite tout seul dans Google Agenda (pense à activer sa synchronisation dans les réglages de l'appli)."))}</p>
<p class="abo-aide abo-aide-apple" hidden>${esc(tr("Sur iPhone : touche le bouton, puis « S'abonner ». Les soirées apparaissent dans l'app Calendrier, avec les rappels."))}</p></section>`;
}

// Les 12 photos d'ambiance : chacune n'est utilisée qu'à UN seul endroit du site (pas de répétition).
// Photo d'ambiance de la banque de la DA (studio/public/decors/da/, générée par le robot) publiée sur le site au premier besoin
// (site/img/<nom>.jpg et ses versions WebP) ; sinon la photo de repli.
function photoAmbiance(nom, repli) {
  const dest = path.join(SITE, 'img', `${nom}.jpg`);
  if (!existsSync(dest)) {
    const src = [`${nom}.jpg`, `${nom}-1.jpg`].map((f) => path.join(ROOT, 'studio', 'public', 'decors', 'da', f)).find((f) => existsSync(f));
    if (!src) return repli;
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', "scale='min(1600,iw)':-2", '-q:v', '3', dest]);
    if (!existsSync(dest)) return repli;
    for (const l of [400, 600, 800, 1200]) webp(dest, l);
  }
  return nom;
}
const PHOTOS = ['danse', 'foule', 'selfie', 'rire', 'dj', 'lasers', 'rooftop', 'terrasse', 'plage', 'baskets', 'file', 'taxi'];
// Photos de Junior et de l'équipe en soirée (site/img/equipe/).
// Photos d'ambiance du hero d'accueil (diaporama) : pas de visage de l'équipe (seul le portrait du directeur est montré, page « Qui sommes-nous »).
const GALERIE = [];
const DIAPORAMA = ['danse', 'rooftop', 'selfie'];
// Panel tour 25 (« 7.99 € » en arabe) : prix en chiffres latins avec la virgule décimale (ar-MA), comme la couche de recherche (site/app.js).
export const localePrix = (l) => (/^ar\b/.test(String(l || '')) ? 'ar-MA-u-nu-latn' : l);
const nombre = (p, t) => new Intl.NumberFormat(localePrix(t.locale), { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(p) ? 0 : 2 }).format(p); // 03/12/2026 : « 10,90 € », plus « 10,9 € »
const prixTexte = (p, t) => (p == null ? '' : p === 0 ? t.gratuit : t.des(nombre(Math.round(p * 100) / 100, t)));
// 27/11/2026 (audit SEO) : hors français, « 00:00 » faisait croire à la nuit d'avant ; le mot « minuit » est traduit.
// « à Nice » dans les titres des pages lieux (27/11/2026 : « 夜店 à Nice » en chinois).
const PREP_A = { fr: 'à', en: 'in', it: 'a', es: 'en', zh: '·', ar: 'في' };
// contrôle terrain 09/12 : l'index des lieux gardait « minuit » (affiché « NaN:undefined » en it/es/zh/ar) : toujours HH:MM
export const heureIndex = (h) => (/^minuit$/i.test(String(h).trim()) ? '00:00' : String(h).replace(/^(\d+)h(\d*)$/, (m, a, b) => `${a.padStart(2, '0')}:${b || '00'}`));
const MINUIT = { fr: 'minuit', en: 'midnight', it: 'mezzanotte', es: 'medianoche', zh: '午夜', ar: 'منتصف الليل' };
// Contrôle terrain du 16/12/2026 : « fino alle mezzanotte », « hasta las medianoche » : article accordé devant minuit.
// Contrôle terrain du 16/12/2026 (« … 06000 Nice Nice, Nice » dans le fichier agenda) : lieu, adresse et ville sans répétition.
export const lieuIcs = (s) => { const out = [];
  for (const x of [s.lieu, s.adresse, s.ville]) { const v = String(x || '').replace(/\s+/g, ' ').replace(/(\b[\p{L}][\p{L}'’-]*)(?:\s+\1\b)+/giu, '$1').trim();
    if (v && !out.some((y) => sansAccent(y).includes(sansAccent(v)))) out.push(v); }
  return out.join(', '); };
export const minuitAccorde = (x) => String(x).replace(/\balle mezzanotte\b/g, 'a mezzanotte').replace(/\blas medianoche\b/g, 'la medianoche');
// 23h59 = « minuit » saisi par les billetteries pour rester sur la bonne date : affiché « minuit », jamais 23h59.
// 09/12/2026 (panel tour 10 : « Les Copains d'Abord · minuit » puis « LA SPICY · 00h00 » le même soir) : 00h00 aussi, un seul format.
// Panel tour 23 (curieux : « Opens at 04:00 » à côté de « Opens tonight at 6 pm ») : en anglais, toutes les heures en « 4 am »,
// « 6:30 pm », « midnight » (soirées, horaires des lieux, pastilles du script : un seul format sur toutes les pages anglaises).
// Contrôle terrain du 23/12/2026 (C-15, Black Code : « midnight » en anglais, « 23h55 » en français) : « midnight » seulement pour
// 00:00 et 23:59 (le « minuit » des billetteries, comme en français) ; 23:55 reste « 11:55 pm ».
export const heureAnglaise = (hm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || '').trim()); if (!m) return String(hm || ''); const H = +m[1] % 24, M = +m[2];
  return (H === 0 && M === 0) || (H === 23 && M === 59) ? 'midnight' : `${H % 12 || 12}${M ? `:${String(M).padStart(2, '0')}` : ''} ${H < 12 ? 'am' : 'pm'}`; };
const heure = (d, t) => { const x = t.locale === 'fr-FR' ? paris(d, { hour: '2-digit', minute: '2-digit' }).replace(':', 'h') : paris(d, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, t.locale); return /^(23[h:]59|00[h:]00)$/.test(x) ? (t.minuit || MINUIT[String(t.locale).slice(0, 2)] || 'minuit') : String(t.locale).startsWith('en') ? heureAnglaise(x) : x; };
// Heure inconnue (08/12/2026, panel tour 3, lot données : fiche High Club du Nouvel An affichée « 18h00 », heure inventée par
// défaut) : soirée marquée heure_inconnue par la source, aucune heure n'est affichée (fiche, carte, partage, données Google).
const heureDe = (s, t) => (s?.heureInconnue ? '' : heure(s.debut, t));
// 26/12/2026 (comité, question « separateur-point-median » : règle du fondateur, pas de « · » dans le texte) : entre deux
// infos, un mot en français (« Club à Nice », « à 20h00 »), une virgule dans les autres langues.
export const VIRG = (lang) => (lang === 'ar' ? '، ' : lang === 'zh' ? '，' : ', ');
export const DEUXP = (lang) => (lang === 'fr' ? ' : ' : lang === 'zh' ? '：' : ': ');
export const aVille = (v) => (/^Les /.test(v) ? `aux ${v.slice(4)}` : /^Le /.test(v) ? `au ${v.slice(3)}` : `à ${v}`);
export const typeVille = (type, ville, lang = 'fr') => (type && ville ? `${type}${lang === 'fr' ? ` ${aVille(ville)}` : VIRG(lang) + ville}` : type || ville || '');
export const genresTexte = (g, lang = 'fr') => String(g || '').split(' · ').join(VIRG(lang));
const minusc = (x) => String(x || '').charAt(0).toLowerCase() + String(x || '').slice(1);
const avecHeure = (s, t) => (s?.heureInconnue ? '' : `${langDe(t) === 'fr' ? ' à ' : VIRG(langDe(t))}${heure(s.debut, t)}`);
// 08/12/2026 (panel tour 7 : « SATURDAY 19 DECEMBER · » puis « 20:00 » à la ligne, point qui pend) : sur la carte texte et la
// fiche, le point et l'heure ne se séparent jamais (espaces insécables) ; sans heure connue, ni point ni heure.
export const heureCollee = (s, t) => avecHeure(s, t).replace(/ /g, '\u00a0');
// Date affichée = la nuit de la soirée, comme le classement de l'agenda (23/11/2026 : « jeu 26 » rangé sous « mercredi 25 »).
// Annonces répétées regroupées (lot données, src/filtre-agenda.mjs) : les autres dates restent visibles sur la carte et la
// fiche (« Autres dates : 19 déc., 26 déc. »), jamais perdues. Au plus 4, puis « +N ».
export const autresDatesTexte = (s, t, tr = (x) => x) => { const l = (s.autres_dates || []).filter((d) => !Number.isNaN(Date.parse(d))); if (!l.length) return '';
  const f = (d) => paris(nuit(d), { day: 'numeric', month: 'short' }, t.locale).replace(/\.(?=\s|$)/g, '');
  return `${tr('Autres dates')} : ${l.slice(0, 4).map(f).join(', ')}${l.length > 4 ? ` +${l.length - 4}` : ''}`; };
const dateCourte = (d, t) => paris(nuit(d), { weekday: 'short', day: 'numeric', month: 'short' }, t.locale).replace(/\.(?=\s|$)/g, '');
const dateLongue = (d, t) => { const x = paris(nuit(d), { weekday: 'long', day: 'numeric', month: 'long' }, t.locale); return x.charAt(0).toUpperCase() + x.slice(1); };

// Noms des styles dans chaque langue.
const SN = {
  fr: { afro: 'Afro', shatta: 'Shatta et dancehall', latino: 'Latino et reggaeton', live: 'Concerts live' },
  en: { afro: 'Afro', shatta: 'Shatta and dancehall', latino: 'Latin and reggaeton', live: 'Live music' },
  it: { afro: 'Afro', shatta: 'Shatta e dancehall', latino: 'Latino e reggaeton', live: 'Concerti live' },
  es: { afro: 'Afro', shatta: 'Shatta y dancehall', latino: 'Latino y reggaeton', live: 'Conciertos en directo' },
  zh: { afro: 'Afro', shatta: 'Shatta 和舞厅雷鬼', latino: '拉丁和雷鬼顿', live: '现场演出' },
  ar: { afro: 'أفرو', shatta: 'شاتا ودانسهول', latino: 'لاتيني وريغيتون', live: 'حفلات حية' },
};
const nomStyle = (k, t, lang) => SN[lang][k] || { techno: t.sons[1], house: t.sons[2], rap: t.sons[4], commercial: t.sons[5] }[k] || k;
// Premier mot d'un nom de style double (« Rap et RnB » → « Rap », « شاتا ودانسهول » → « شاتا ») pour la grande vignette (26/12/2026 :
// les noms n'ont plus de point médian, règle absolue du fondateur).
const nomStyleCourt = (k, t, lang) => nomStyle(k, t, lang).split(/ · | (?:et|and|e|y) |和| و(?=\p{L})/u)[0].trim();
const sansAccent = (x) => String(x || '').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/[œŒ]/g, 'oe').replace(/ß/g, 'ss').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // panel tour 31 : « DÏDJØK » = « didjok » (ø, æ, œ ne se décomposent pas)

// Libellés de styles écrits en français par src/genres.mjs (« Électro », « Années 2000 »…) : traduits à la main sur les pages
// étrangères (08/12/2026, panel tour 6 : « Électro » sur 64 pages anglaises). Les autres styles (Techno, House…) sont des
// noms internationaux, gardés tels quels.
export const GENRES_TRAD = {
  'Électro': { en: 'Electro', it: 'Elettronica', es: 'Electrónica', zh: '电子', ar: 'إلكترو' },
  'Années 2000': { en: '2000s', it: 'Anni 2000', es: 'Años 2000', zh: '2000 年代', ar: 'الألفينات' },
  'Années 80': { en: '80s', it: 'Anni 80', es: 'Años 80', zh: '80 年代', ar: 'الثمانينات' },
  'Variété Française': { en: 'French pop', it: 'Pop francese', es: 'Pop francés', zh: '法语流行', ar: 'بوب فرنسي' },
  // Panel tour 28 (concurrents : « Musique live » en français sur /en/, /it/, /ar/clubs-bars/le-kosma-nice/) : styles des fiches de
  // lieux écrits en français, traduits à la main (sans attendre l'IA).
  'Musique live': { en: 'Live music', it: 'Musica dal vivo', es: 'Música en directo', zh: '现场音乐', ar: 'موسيقى حية' },
  'Spectacles cabaret': { en: 'Cabaret shows', it: 'Spettacoli di cabaret', es: 'Espectáculos de cabaret', zh: '歌舞表演', ar: 'عروض كاباريه' },
  'Cabaret live': { en: 'Live cabaret', it: 'Cabaret dal vivo', es: 'Cabaret en directo', zh: '现场歌舞表演', ar: 'كاباريه حي' },
  'Pub irlandais': { en: 'Irish pub', it: 'Pub irlandese', es: 'Pub irlandés', zh: '爱尔兰酒吧', ar: 'حانة أيرلندية' },
  'DJ internationaux': { en: 'International DJs', it: 'DJ internazionali', es: 'DJ internacionales', zh: '国际 DJ', ar: 'دي جي عالميون' },
  'Musique méditerranéenne': { en: 'Mediterranean music', it: 'Musica mediterranea', es: 'Música mediterránea', zh: '地中海音乐', ar: 'موسيقى متوسطية' },
  'Musique italienne': { en: 'Italian music', it: 'Musica italiana', es: 'Música italiana', zh: '意大利音乐', ar: 'موسيقى إيطالية' },
  'Musique internationale': { en: 'International music', it: 'Musica internazionale', es: 'Música internacional', zh: '国际音乐', ar: 'موسيقى عالمية' },
  'Musique ibérique': { en: 'Iberian music', it: 'Musica iberica', es: 'Música ibérica', zh: '伊比利亚音乐', ar: 'موسيقى إيبيرية' },
  'Guitare espagnole': { en: 'Spanish guitar', it: 'Chitarra spagnola', es: 'Guitarra española', zh: '西班牙吉他', ar: 'غيتار إسباني' },
  'Acoustique': { en: 'Acoustic', it: 'Acustica', es: 'Acústica', zh: '原声', ar: 'أكوستيك' },
  'Retransmissions sportives': { en: 'Live sport on screen', it: 'Sport in diretta', es: 'Deporte en directo', zh: '体育赛事直播', ar: 'بث مباشر للمباريات' },
  'Tubes du moment': { en: 'Current hits', it: 'Hit del momento', es: 'Éxitos del momento', zh: '当下热门歌曲', ar: 'أغاني الموسم' },
  'rythmes antillais': { en: 'Caribbean rhythms', it: 'Ritmi caraibici', es: 'Ritmos caribeños', zh: '加勒比节奏', ar: 'إيقاعات كاريبية' },
  'Karaoké': { en: 'Karaoke', it: 'Karaoke', es: 'Karaoke', zh: '卡拉 OK', ar: 'كاريوكي' },
  'Années 90': { en: '90s', it: 'Anni 90', es: 'Años 90', zh: '90 年代', ar: 'التسعينات' },
  'Années 70': { en: '70s', it: 'Anni 70', es: 'Años 70', zh: '70 年代', ar: 'السبعينات' },
};
export const genresLangue = (g, lang = 'fr') => (lang === 'fr' ? String(g || '') : String(g || '').split(' · ').map((x) => GENRES_TRAD[x]?.[lang] || x).join(' · '));
// 08/12/2026 (panel tour 7 : « Music: House · Deep house · Électro » sur 30 fiches de clubs /en/) : la ligne « Musique » des
// clubs est traduite style par style (table des genres, sinon la traduction du mot s'il a des lettres accentuées), jamais
// laissée en bloc français quand la phrase entière n'est pas en cache.
// 09/12/2026 (panel tour 8 : « Électro » encore sur 30 pages /en/) : la virgule ne coupe plus une phrase entre parenthèses ou une
// description (« Caribbean vibes (soirées Latin Addict : cours de salsa » était traduit en morceaux, ou pas du tout) : seules les
// listes courtes de styles (« Techno, House ») sont coupées.
export const morceauxStyles = (v) => String(v || '').split(/\s+·\s+/).flatMap((seg) => { const p = seg.split(/,\s*/).map((x) => x.trim()).filter(Boolean);
  return !/[()]/.test(seg) && p.length > 1 && p.every((x) => x.split(/\s+/).length <= 3 && !/:/.test(x)) ? p : [seg.trim()]; }).filter(Boolean);
// Contrôle terrain 09/12 (« DJ le week-end sur le rooftop », « Concerts live le vendredi » restés en français en anglais) : un morceau
// qui est une phrase française (accent ou mot courant du français) passe par la traduction, pas seulement ceux qui ont un accent.
const RE_PHRASE_FR = /[à-ÿ]|\b(?:le|la|les|du|des|de|et|sur|en|au|aux|avec|soir|soirs|week-end|ponctuels?|concerts?|chaque|parfois|tous|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/i;
export const stylesLangue = (v, lang = 'fr', tr = (x) => x) => (lang === 'fr' ? String(v || '') : morceauxStyles(v).map((x) => GENRES_TRAD[x]?.[lang] || (RE_PHRASE_FR.test(x) ? tr(x) : x)).join(' · '));
// 09/12/2026 (panel tour 9 : « photos paysage encadrées de bandes noires » : Karaoké, Bar Crawl, Char Bell) : une image
// nettement plus large que haute (photo de lieu, bannière) remplit le cadre de la carte (recadrage centré, sans déformation) ;
// les affiches en hauteur ou carrées restent entières. La fiche de la soirée montre toujours l'image complète.
// Panel tour 20 (concurrents : /nouvel-an/ sur ordinateur, images en paysage dans un cadre 4:5 avec de grandes bandes vides) : le cadre
// d'une carte prend le format de son image en paysage, borné entre 4:5 et 16:9 (« 1.778 »). Rien pour une affiche portrait.
export const ratioPaysage = (s) => (estPaysage(s) ? String(Math.round(Math.min(16 / 9, Math.max(0.8, s.dims[0] / s.dims[1])) * 1000) / 1000) : '');
export const estPaysage = (s) => !!(s?.affiche && Array.isArray(s.dims) && s.dims[1] > 0 && s.dims[0] / s.dims[1] >= 1.2);
// 09/12/2026 (panel tour 10 : « TECHNO · HARD BOUNCE · HARD… » coupé sur la carte) : la carte garde les styles entiers qui tiennent
// (30 signes, deux lignes de vignette au plus) ; jamais un style coupé au milieu. La fiche garde la liste complète.
export const genresCarte = (g, max = 30) => { const l = String(g || '').split(' · ').filter(Boolean); const r = [];
  for (const x of l) { if (r.length && [...r, x].join(' · ').length > max) break; r.push(x); } return r.join(' · '); };
// Vignette compacte (/ce-soir/, panel tour 10 : page à 1,1 Mo) : sur téléphone l'image fait 104 px de large (liste compacte).
const TAILLE_COMPACTE = '(min-width:980px) 360px, (min-width:760px) 46vw, 120px';
// 12/12/2026 (contrôle terrain, lot C : affiches de « Ce soir » agrandies x1,27 sur téléphone) : une soirée de ce soir est aussi
// copiée par app.js dans le carrousel « Ce soir » (carte de 78 % de l'écran) : sa taille déclarée est celle du carrousel.
const TAILLE_CE_SOIR = '(min-width:980px) 360px, (min-width:760px) 46vw, 78vw';
// Panel tour 15 : sur une carte de liste, une affiche-programme n'est jamais l'image (billet date / style / lieu, ou vraie photo du
// lieu, à la place) ; la fiche la montre en petit, avec sa légende (pageSoiree).
export const sansProgramme = (s) => (s?.affiche && (s.programme || estProgramme(s.affiche)) ? { ...s, affiche: '', dims: null, programmeRetire: true } : s);
// Soirées de la page Nouvel An (même règle pour la page et pour la recherche « nouvel an », marque cachée « teufynouvelan »).
export const soireeNouvelAn = (x) => /-12-31$|-01-01$/.test(x?.jour || '') || /nouvel an|new year|réveillon|reveillon|nye\b/i.test(x?.nom || '');
// Texte cherché d'une soirée (carte de l'agenda et index léger de la loupe, site/recherche-soirees.json). Panel tour 22 (jeunes :
// « Reggae Lovers 06 », « Maison Alexia », « Panda Events » ne trouvaient rien alors que le nom est sur la fiche) : l'organisateur
// crédité et son compte Instagram en font partie ; marque cachée « teufyafter » pour les afters (même règle que la page /after/).
// Panel tour 24 (concurrents : « jdt » sans réponse) : sigle d'un nom de 3 à 5 mots (« Je Dis Techno » → « jdt »), cherché comme le nom.
export const sigleNom = (n) => { const m = sansAccent(String(n || '')).toLowerCase().replace(/^@/, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean); return m.length >= 3 && m.length <= 5 && m.every((w) => /^[a-z]{2,}$/.test(w)) ? m.map((w) => w[0]).join('') : ''; };
// Panel tour 25 (concurrents : « jdt » ne donnait que l'after du 1er janvier, « je dis techno » 3 soirées) : le sigle d'un organisateur
// connu (3 à 5 mots, sigleNom) est aussi posé, en tête, sur les soirées qui le nomment dans leur texte (« hard techno avec Je Dis Techno »
// chez L'Antre). Même texte pour les cartes de l'agenda et l'index de la loupe : mêmes résultats avant et après Entrée.
let SIGLES_ORGAS = new Map();
export const siglesConnus = (soirees = []) => new Map((soirees || []).map((x) => [sigleNom(x?.organisateur), sansAccent(x?.organisateur).replace(/^@/, '').replace(/[^a-z0-9]+/g, ' ').trim()]).filter(([sg, n]) => sg && n.includes(' ')));
export const fixerSiglesOrgas = (soirees) => { SIGLES_ORGAS = siglesConnus(soirees); };
// Contrôle terrain du 16/12/2026 : « reckless », « skeno » (artistes du line-up de L'Antre) ne trouvaient rien : le line-up est cherché.
// Contrôle terrain du 30/12/2026 (« humour », « one man show », « comedy » : 0 résultat et « les spectacles n'ont pas de rubrique »,
// alors que le stand-up d'Ana Godefroy est au programme) : le stand-up et l'humour répondent aussi à ces mots.
export const RE_HUMOUR = /stand[ -]?up|one[ -](wo)?man[ -]show|humoriste|\bhumou?r\b|\bcomedy\b|comedy club/;
export const MOTS_HUMOUR = 'humour humor comedy spectacle one man show stand up';
export const texteRechercheSoiree = (s, t = TXT.fr, lang = 'fr', sigles = SIGLES_ORGAS) => { const x = sansAccent([s.nom, s.lieu, s.ville, s.organisateur || '', s.instagram || '', s.genres, (s.tags || []).join(' '), (Array.isArray(s.artistes) ? s.artistes : []).map((a) => a?.nom || a).join(' '), (s.styles || []).map((k) => `${nomStyle(k, t, 'fr')} ${nomStyle(k, t, lang)}`).join(' '), s.accroche, s.etudiant || RE_ETUDIANT.test(`${s.nom} ${(s.tags || []).join(' ')}`) ? 'teufyetudiant' : '', soireeNouvelAn(s) ? 'teufynouvelan' : '', estAfterSoiree(s.nom, s.debut) ? 'teufyafter' : '', RE_HUMOUR.test(sansAccent(`${s.nom} ${(s.tags || []).join(' ')} ${s.genres || ''} ${s.accroche || ''} ${s.description || ''}`)) ? MOTS_HUMOUR : '', motsDomaines(s), ...(sigleNom(s.organisateur) ? [sigleNom(s.organisateur)] : [])].join(' ')).replace(/\s+/g, ' ');
  const n = ` ${x.replace(/[^a-z0-9]+/g, ' ')} `, plus = [...(sigles || [])].filter(([sg, nom]) => n.includes(` ${nom} `) && !n.includes(` ${sg} `)).map(([sg]) => sg);
  return plus.length ? `${plus.join(' ')} ${x}` : x; };
// Index léger des soirées à venir pour la couche de recherche (loupe) des pages sans agenda (fiche, /ce-soir/, /clubs-bars/…),
// chargé seulement quand on ouvre la loupe. n : nom, u : identifiant de la fiche, j : jour, v : ville, p : prix connu le plus bas,
// q : texte cherché (a-z0-9, l'organisateur et les marques cachées en premier pour ne jamais être coupés).
export function indexSoirees(soirees = []) {
  const sigles = SIGLES_ORGAS.size ? SIGLES_ORGAS : siglesConnus(soirees); // panel tour 25 (tests : sans construction du site)
  const net = (x) => sansAccent(x).replace(/[^a-z0-9]+/g, ' ').trim();
  return (soirees || []).filter((s) => s?.id && s.nom && s.jour).map((s) => {
    const texte = net(texteRechercheSoiree(s, TXT.fr, 'fr', sigles)), q0 = texte.slice(0, 420);
    const sg = sigleNom(s.organisateur); // panel tour 24 : le sigle de l'organisateur (« jdt ») n'est jamais coupé
    const q = [q0, ...(texte.match(/teufy(etudiant|nouvelan|after)/g) || []).filter((m) => !q0.includes(m)), ...(sg && !` ${q0} `.includes(` ${sg} `) ? [sg] : [])].join(' ');
    // Panel tour 23 : de quoi appliquer EXACTEMENT les règles de l'agenda dans la couche (même moteur, mêmes résultats) : f ville du
    // filtre, s styles (le premier = principal), d début (ms), m « jour » pour une journée, w texte affiché sur la carte (pertinence
    // d'un seul mot), x affiche présente (ordre : affiches d'abord), a vignette 240 px de l'affiche quand elle existe déjà.
    const s2 = sansProgramme(s), aff = s2.affiche ? s2.affiche.replace(/\.jpg$/, '-240.webp') : '';
    const acc = (s2.accroche || (String(s2.description || '').match(/^[^.!?]{12,140}[.!?]/)?.[0] || '')).trim();
    // Contrôle terrain du 09/12/2026 (« techo » : 23 soirées dans la loupe, 21 après Entrée ; Char Bell gardée pour « tech house », genre
    // coupé sur la carte) : les genres de w et g sont ceux AFFICHÉS sur la carte (genresCarte), comme le texte lu par la page.
    const w = net([genresCarte(s.genres), titreFiche(s, 'fr').titre, titreFiche(s, 'fr').sous, acc, s.lieu, s.ville].filter(Boolean).join(' ')).slice(0, 260);
    const d = Date.parse(s.debut);
    return { n: titreFiche(s, 'fr').titre || s.nom, u: s.id, j: s.jour, v: s.ville || '', ...(s.prix != null && s.prix !== '' ? { p: +s.prix } : {}), q,
      ...(s.filtreVille ? { f: s.filtreVille } : {}), ...(Array.isArray(s.styles) && s.styles.length ? { s: s.styles } : {}), ...(Number.isFinite(d) ? { d } : {}), ...(finAffichage(s) ? { e: finAffichage(s) } : {}) /* 12/12/2026 : fin d'affichage (spectacle, fin publiée) */, ...(s.debut && enJournee(s) ? { m: 'jour' } : {}),
      w, ...(s.organisateur ? { o: String(s.organisateur).slice(0, 60) } : {}), ...(s.genres ? { g: net(genresCarte(s.genres)).slice(0, 80) } : {}) /* panel tour 24 : genres affichés (style en tête, rangStyle) */, ...(s2.affiche ? { x: 1 } : {}), ...(aff && existsSync(path.join(ROOT, aff)) ? { a: aff } : {}),
      ...(accesDe(s).length ? { acc: accesDe(s) } : {}) /* panel tour 25 : « dernier bus nice » : même filtre d'accès que les cartes (data-acces) */,
      ...billetIndex(s) /* panel tour 30 : b = 1 billetterie, 'g' réservation gratuite, 'i' Instagram seulement (même règle que le bouton de la fiche) */ };
  });
}
// Panel tour 30 (curieux : « Nice », « Toulon » en lettres latines sous les affiches de /ar/ alors que les filtres disent « نيس ») :
// en arabe et en chinois, le nom de la ville est celui des traductions du site (site-langues.mjs, villes) quand il y en a une ;
// sinon le nom d'origine (jamais une traduction devinée).
const VILLES_TRAD = { nice: 'nice', cannes: 'cannes', monaco: 'monaco', 'monte-carlo': 'monaco', antibes: 'antibesCourt', toulon: 'toulon', 'saint-tropez': 'sttropez' };
// Panel tour 31 (curieux, autres : « NICE », « Saint-Laurent-du-Var », « Six-Fours-les-Plages » en lettres latines sur /ar/ et /zh/) :
// noms usuels des villes de la zone en chinois et en arabe (même graphie que les filtres pour les villes qui en ont un).
export const VILLES_LOCALES = {
  zh: { nice: '尼斯', cannes: '戛纳', monaco: '摩纳哥', 'monte-carlo': '蒙特卡洛', antibes: '昂蒂布', 'juan-les-pins': '瑞昂莱潘', toulon: '土伦', 'saint-tropez': '圣特罗佩', frejus: '弗雷瑞斯', 'saint-raphael': '圣拉斐尔', menton: '芒通', hyeres: '耶尔', grasse: '格拉斯', 'cagnes-sur-mer': '滨海卡涅', 'saint-laurent-du-var': '瓦尔河畔圣洛朗', 'villefranche-sur-mer': '滨海自由城', bandol: '邦多勒', 'sanary-sur-mer': '滨海萨纳里', vallauris: '瓦洛里斯', biot: '比奥', marseille: '马赛', 'la-seyne-sur-mer': '滨海拉塞讷', 'beaulieu-sur-mer': '滨海博略', eze: '埃兹',
    // Panel tour 32 (autres : titres et filtres de villes en latin) : villes de la zone, translittération usuelle.
    beausoleil: '博索莱伊', 'la-londe-les-maures': '拉隆德莱莫尔', mougins: '穆然', ramatuelle: '拉马蒂埃勒', 'saint-mandrier-sur-mer': '滨海圣芒德里耶', 'mandelieu-la-napoule': '芒德略-拉纳普勒', 'six-fours-les-plages': '锡富尔莱普拉日', draguignan: '德拉吉尼昂', 'golfe-juan': '瑞昂湾', 'le-cannet': '勒卡内', 'sainte-maxime': '圣马克西姆' },
  ar: { nice: 'نيس', cannes: 'كان', monaco: 'موناكو', 'monte-carlo': 'مونتي كارلو', antibes: 'أنتيب', 'juan-les-pins': 'جوان لي بان', toulon: 'تولون', 'saint-tropez': 'سان تروبيه', frejus: 'فريجوس', 'saint-raphael': 'سان رافاييل', menton: 'منتون', hyeres: 'هيير', grasse: 'غراس', 'cagnes-sur-mer': 'كان سور مير', 'saint-laurent-du-var': 'سان لوران دو فار', 'villefranche-sur-mer': 'فيلفرانش سور مير', bandol: 'باندول', 'sanary-sur-mer': 'ساناري سور مير', 'six-fours-les-plages': 'سيس فور لي بلاج', vallauris: 'فالوريس', biot: 'بيو', marseille: 'مرسيليا', 'mandelieu-la-napoule': 'مانديليو لا نابول', 'beaulieu-sur-mer': 'بوليو سور مير', eze: 'إز',
    beausoleil: 'بوسولاي', 'la-londe-les-maures': 'لا لوند لي مور', 'la-seyne-sur-mer': 'لا سين سور مير', mougins: 'موجان', ramatuelle: 'راماتويل', 'saint-mandrier-sur-mer': 'سان ماندرييه سور مير', draguignan: 'دراغينيان', 'golfe-juan': 'غولف جوان', 'le-cannet': 'لو كانيه', 'sainte-maxime': 'سانت ماكسيم' },
};
export const villeLangue = (ville, t, lang) => { if (lang !== 'ar' && lang !== 'zh') return ville; const sl = slug(String(ville || '')), k = VILLES_TRAD[sl]; return (k && t?.villes?.[k]) || VILLES_LOCALES[lang][sl] || ville; };
// Même règle pour la ligne « lieu, ville » de la carte (panel tour 30) : en arabe et en chinois, le lieu garde son nom (isolé du
// sens de lecture) et la ville est écrite dans la langue de la page quand le site a sa traduction.
const ouCarte = (s, t, lang) => { if (lang !== 'ar' && lang !== 'zh') return esc(lieuEtVille(s)); const v = lieuEtVille(s) === (s.lieu || '') ? '' : s.ville; const l = s.lieu ? `<bdi>${esc(s.lieu)}</bdi>` : ''; return [l, v ? esc(villeLangue(v, t, lang)) : ''].filter(Boolean).join(lang === 'ar' ? '، ' : '，'); };
// AG-03 (terrain 24/12) : styles écrits sur la carte française (genres, titre, accroche, lieu), avec les mots du filtre de
// site/app.js (SYN_RECHERCHE.style, lus dans le script : une seule liste). Sur les pages traduites, data-sv remplace le texte
// traduit de la carte pour le filtre Styles (app.js, styleOkRech) : le même résultat dans les 6 langues.
let MOTS_STYLE = null;
export const motsStyleApp = (js = readFileSync(path.join(SITE, 'app.js'), 'utf8')) => {
  const f = {};
  for (const g of (js.match(/style: synFam\('([^']+)'\)/)?.[1] || '').split(';')) { const [v, l = ''] = g.split(':');
    for (const k of l.split('|')) { const m = k.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (m && m !== 'electro' && m.split(' ').every((w) => w.length > 1)) (f[v] ||= []).push(m); } }
  return f;
};
export const stylesEcritsFr = (s = {}) => {
  MOTS_STYLE ||= motsStyleApp();
  const { titre, sous } = titreFiche(s, 'fr'), ph = s.accroche || ((s.description || '').match(/^[^.!?]{12,140}[.!?]/)?.[0] || '');
  const t = ` ${sansAccent([s.genres ? genresCarte(s.genres) : '', titre, sous, ph, lieuEtVille(s)].join(' ')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  // Terrain 02/01/2027 (AG-03, Arkitek : 26 soirées « live » en français, 27 dans les autres langues) : même exception qu'app.js
  // (styleEcrit) : « percussions live », « sax live »… ne font pas un concert.
  const tl = t.replace(/ (percussions?|sax|saxophone|violon|batterie) live /g, ' ');
  return Object.entries(MOTS_STYLE).filter(([v, ms]) => ms.some((m) => (v === 'live' ? tl : t).includes(` ${m} `))).map(([v]) => v).join(' ');
};
function carte(s0, { t, base, lang, vedette = false, prioritaire = false, compacte = false, enListe = false }) {
  const s = sansProgramme(s0);
  const prix = prixAvecCondition(s, t);
  const lien = `${base}${pre(lang)}soiree/${s.id}/`;
  const q = texteRechercheSoiree(s, t, lang);
  // 08/12/2026 (panel tour 2) : « teufyetudiant » = marque cachée des soirées étudiantes (« student party », « soirée étudiante »).
  // Format unique 4:5 pour des rangées nettes : l'affiche entière (jamais rognée) sur un fond flouté d'elle-même.
  const petite = s.affiche ? `${base}${s.affiche.replace(/\.jpg$/, '-480.webp')}` : '';
  if (compacte && s.affiche && PARTAGE_ACTIF && !existsSync(path.join(ROOT, s.affiche.replace(/\.jpg$/, '-240.webp'))) && existsSync(path.join(ROOT, s.affiche))) webp(path.join(ROOT, s.affiche), 240); // jamais pendant les tests
  const img = s.affiche
    ? `${existsSync(path.join(ROOT, s.affiche.replace(/\.jpg$/, '-480.webp'))) ? `<img class="fond-flou" src="${petite}" alt="" aria-hidden="true" loading="lazy" decoding="async">` : ''}${image(base, s.affiche, { alt: (s.programme || estProgramme(s.affiche)) ? altProgramme(s.lieu, lang) : t.affiche + s.nom, sizes: compacte || enListe ? (soireesCeSoir([s]).length ? TAILLE_CE_SOIR : TAILLE_COMPACTE) : taillesCarte(s), /* panel tour 21 : vignette de 104 px dans la liste du téléphone, plus d'image de 480 px */ attrs: `class="principale${s.dims && s.dims[0] < 560 ? ' petite' : ''}"${s.dims && s.dims[0] < 560 ? ` style="max-width:${s.dims[0]}px"` : ''} loading="lazy" decoding="async"${s.dims ? ` width="${s.dims[0]}" height="${s.dims[1]}"` : ''}` })}`
    : vignette(s, base, t, lang);
  // Première carte visible dès l'arrivée (page « Ce soir ») : images chargées tout de suite (meilleur LCP mobile).
  const imgP = prioritaire ? img.replace(/loading="lazy"/g, 'loading="eager" fetchpriority="high"') : img;
  const acces = accesDe(s);
  const promo = promoDe(s);
  return `<article class="carte${vedette ? ' vedette' : ''}" data-acces="${acces.join(' ')}" data-id="${s.id}" data-jour="${s.jour}"${aVisuel(s) ? ' data-visuel="1"' : '' /* panel tour 20 : le navigateur garde « visuel d\'abord » quand il re-trie (app.js, ordreSuite) */} data-debut="${esc(debutLd(s.debut)) /* contrôle terrain 12/12 : « minuit » (23h59 des billetteries) = 00h00 partout, comme le JSON-LD et le .ics */}"${finAffichage(s) ? ` data-fin="${new Date(finAffichage(s)).toISOString()}"` : ''} data-heure="${esc(heureDe(s, t))}" data-ville="${s.filtreVille}" data-commune="${esc(slug(s.ville || ''))}" data-styles="${s.styles.join(' ')}" data-prix="${s.prix ?? ''}" data-moment="${enJournee(s) ? 'jour' : 'nuit'}" data-buzz="${s.buzz ?? ''}" data-lat="${s.lat ?? ''}" data-lng="${s.lng ?? ''}"${s.approx ? ' data-approx="1"' : ''} data-q="${esc(q)}"${s.sv != null ? ` data-sv="${esc(s.sv)}"` : ''}>
  <a class="affiche${s.affiche ? '' : ' sans'}${s.affiche && s.dims && (s.dims[0] / s.dims[1] > 0.95 || s.dims[0] < 560) ? ' entiere' : ''}${estPaysage(s) ? ' paysage' : ''}${s.affiche && !compacte && (s.programme || estProgramme(s.affiche)) ? ' programme' : ''}" href="${lien}" tabindex="-1" aria-hidden="true"${(() => { const st = [s.affiche && teinte(s.affiche) ? `--teinte:${teinte(s.affiche)}` : '', ratioPaysage(s) ? `--ar:${ratioPaysage(s)}` : ''].filter(Boolean).join(';'); return st ? ` style="${st}"` : ''; })()}>${imgP}<span class="date">${esc(dateCourte(s.debut, t))}</span>${enJournee(s) ? `<span class="moment-jour">${esc(t.enJournee)}</span>` : ''}${s.ville ? `<span class="ville-tag">${esc(villeLangue(s.ville, t, lang))}</span>` : ''}</a>
  <button type="button" class="coeur"${nomAcc(t.ajouterFav, s)} aria-pressed="false"></button>
  <div class="infos">
    ${'' /* « Très demandée » retirée (directeur, 08/12/2026) : note de buzz estimée, pas des ventes (fausse rareté). */}
    ${s.genres ? `<p class="genre">${esc(genresTexte(genresCarte(genresLangue(s.genres, lang)), lang))}</p>` : ''}
    ${(() => { // Panel tour 14 (jeunes : « Brodinski (+ Tobhi TM & Friends / Lariate Club) » brut sur les cartes) : comme la fiche,
      // titre court et line-up dessous (titreFiche) ; la recherche garde le nom entier (data-q).
      const { titre, sous } = titreFiche(s, lang); return `<h3><a href="${lien}">${esc(titre)}</a></h3>${sous ? `<p class="sous-titre-carte">${esc(sous)}</p>` : ''}`; })()}
    <p class="quand-long">${esc(dateLongue(s.debut, t))}${enJournee(s) ? `${esc(VIRG(lang))}<b class="txt-jour">${esc(minusc(t.enJournee))}</b>` : ''}</p>
    ${s.autres_dates?.length ? `<p class="petit autres-dates">${esc(autresDatesTexte(s, t, (x) => trad(lang, x)))}</p>` : ''}
    ${(() => { // Sans accroche : la première phrase de la présentation (20/11/2026 : les cartes sans texte laissaient un grand vide).
      // Panel tour 31 (concurrents : accroche de Mungo's Hi Fi en français sur 8 cartes zh/ar, 5 es, 1 it) : la phrase tirée de la
      // description passe par la traduction (cache), et reste marquée lang="fr" tant qu'elle n'est pas traduite.
      const ph = s.accroche ? '' : ((s.description || '').match(/^[^.!?]{12,140}[.!?]/)?.[0] || '').trim(), a = s.accroche || (ph ? trad(lang, ph) : '');
      // Panel tour 30 (Mungo's Hi Fi : accroche de carte en français sans lang="fr" sur /en/ et /ar/) : la phrase tirée de la description
      // est marquée comme la description elle-même (même clé de traduction que la fiche).
      return a ? `<p class="accroche"${attrFr(lang, s.accroche || ph) || attrFr(lang, s.accroche || s.description)}>${esc(a)}</p>` : ''; })()}
    <p class="meta">${heureDe(s, t) ? `<span${enJournee(s) ? ` class="heure-jour" title="${esc(t.enJourneeInfo)}"` : ''}>${esc(heureDe(s, t))}</span>` : ''}<span>${esc(prix || prixAffiche(s, t))}</span>${s.offres.length ? `<span class="comparer">${esc(t.comparerN ? t.comparerN(s.offres.length) : t.comparer)}</span>` : ''}${promo ? `<span class="promo" dir="ltr">${(() => { const e = economie(promo, s.prix); return e ? `${esc(t.locale.startsWith('fr') ? 'Économise' : '−')} ${esc(euros(e.eco, t))}` : esc(promo.remise); })()}${esc(VIRG(lang))}${esc(promo.code)}</span>` : ''}<span class="distance"></span><span class="ou">${ouCarte(s, t, lang)}</span></p>
    <p class="actions">${boutonCarte(s, t, lien)}<a class="lien" href="${lien}"${nomAcc(t.voir, s)}>${esc(t.voir)}</a></p>
  </div>
</article>`;
}
// Accès en transports et parking autour du lieu (OpenStreetMap) : sert au filtre « Accès ».
function accesDe(s) {
  const p = s.proches; if (!p) return [];
  const a = new Set();
  for (const x of p.transports || []) if ((x.type === 'tram' && x.m <= 700) || (x.type === 'train' && x.m <= 1000) || (x.type === 'bus' && x.m <= 500)) a.add(x.type);
  if ((p.parkings || []).some((x) => x.m <= 800)) a.add('parking');
  return [...a];
}
// Codes promo négociés avec les partenaires (config.json, rubrique « codes_promo ») : affichés sur les soirées concernées.
let CODES = [];
// Contrôle terrain du 19/12/2026 (F-03 : « Valable pour cette soirée » sur Zona De Perreo, Latin Addict sur Shotgun, alors que le code de
// Panda Events vaut pour ses concerts au Frigo 16 et les REF Sessions) : en plus du lieu (s_applique), la soirée doit porter un signe
// d'éligibilité tiré des conditions (billet_eligible : REF Session, billetterie Weezevent de Panda Events). Sans lui, aucun code annoncé.
const regexCode = (x) => new RegExp(String(x).replace(/^\(\?i\)/, ''), 'i');
export const promoDe = (s) => (s.prix === 0 ? null : CODES.find((c) => (!c.jusqu_au || Date.parse(c.jusqu_au) >= Date.parse(s.debut)) && regexCode(c.s_applique).test(`${s.nom} ${s.lieu} ${s.url}`)
  && (!c.billet_eligible || regexCode(c.billet_eligible).test(`${s.nom} ${s.url || ''} ${(s.offres || []).map((o) => o.url).join(' ')}`)))); // gratuit : pas de code promo (23/11/2026)
export const codesPourTests = (l) => { CODES = l; };
// Économie concrète d'un code : « -20 % » ou « -5 € » appliqué au prix affiché de la soirée (place la moins chère).
const euros = (x, t) => new Intl.NumberFormat(t.locale, { style: 'currency', currency: 'EUR' }).format(Math.round(x * 100) / 100);
function economie(c, prix) {
  if (!(prix > 0)) return null;
  const pct = String(c.remise || '').match(/(\d+(?:[.,]\d+)?)\s*%/), fixe = String(c.remise || '').match(/(\d+(?:[.,]\d+)?)\s*€/);
  const eco = pct ? prix * parseFloat(pct[1].replace(',', '.')) / 100 : fixe ? Math.min(prix, parseFloat(fixe[1].replace(',', '.'))) : 0;
  return eco > 0 ? { eco: Math.round(eco * 100) / 100, apres: Math.round((prix - eco) * 100) / 100 } : null;
}
// Code promo d'un partenaire, expliqué : qui l'offre, qu'il marche pour CETTE soirée, comment s'en servir, jusqu'à quand, conditions.
// Panel tour 28 (organisateurs : Mungo's HI FI disait « Clique sur « Billets » » alors que la fiche n'a qu'un bouton « Infos ») :
// l'étape nomme le bouton que la fiche montre vraiment (même règle que boutonBillets).
export const ETAPE_INFOS = { fr: 'Clique sur « {b} », puis prends ta place sur la billetterie de la soirée', en: 'Click “{b}”, then get your ticket from the event’s ticket office', it: 'Clicca su « {b} », poi prendi il biglietto sulla biglietteria della serata', es: 'Haz clic en «{b}» y luego compra tu entrada en la taquilla de la fiesta', zh: '点击“{b}”，然后在活动的售票页面购票', ar: 'اضغط على « {b} »، ثم احجز تذكرتك من شباك تذاكر الحفلة' };
export const ETAPE_SANS_LIEN = { fr: 'Prends ta place sur la billetterie de la soirée', en: 'Get your ticket from the event’s ticket office', it: 'Prendi il biglietto sulla biglietteria della serata', es: 'Compra tu entrada en la taquilla de la fiesta', zh: '在活动的售票页面购票', ar: 'احجز تذكرتك من شباك تذاكر الحفلة' };
export const etapeBillet = (s, t, tr = (x) => x) => { const lang = langDe(t);
  if (!s || (lienBilletDe(s) && s.prix !== 0)) return tr('Clique sur « Billets »');
  if (lienBilletDe(s) || s.url || s.instagram) return (ETAPE_INFOS[lang] || ETAPE_INFOS.fr).replace('{b}', libelleInfos(s, t));
  return ETAPE_SANS_LIEN[lang] || ETAPE_SANS_LIEN.fr; };
const blocPromo = (c, t, tr, s) => `<div class="code-promo">
  <p class="pied-titre">${esc(t.codePromo)}${c.partenaire ? ` ${esc(tr('offert par'))} <a href="https://www.instagram.com/${esc(c.partenaire)}/" target="_blank" rel="noopener">${esc(c.partenaire_nom || `@${c.partenaire}`)}</a>` : ''}</p>
  <p class="code-ligne"><b dir="ltr">${esc(c.remise)}</b><button type="button" class="code" data-copier="${esc(c.code)}">${esc(c.code)} <span>${esc(t.copier)}</span></button></p>
  ${(() => { const e = s && economie(c, s.prix); return e ? `<p class="code-economie"><span>${esc(tr('Tu économises'))} <b>${esc(euros(e.eco, t))}</b> ${esc(tr('par place'))}</span><small>${esc(tr('Exemple : place à'))} ${esc(euros(s.prix, t))} → <b>${esc(euros(e.apres, t))}</b> ${esc(tr('avec le code'))}</small></p>` : ''; })()}
  <p class="code-valable">${esc(tr(s ? 'Valable pour cette soirée' : 'Valable sur les soirées éligibles'))}${c.jusqu_au ? ` ${esc(tr("jusqu'au"))} ${esc(paris(`${c.jusqu_au}T12:00:00Z`, { day: 'numeric', month: 'long', year: 'numeric' }, t.locale))}` : ''}</p>
  <p>${esc(tr(c.description))}</p>
  <ol class="code-etapes"><li>${esc(tr('Copie le code'))}</li><li>${esc(etapeBillet(s, t, tr))}</li><li>${esc(tr('Colle-le au moment du paiement : la réduction s\'applique'))}</li></ol>
  <p class="petit"><b>${esc(t.conditions)} :</b> ${esc(tr(c.conditions))}</p>
</div>`;

// Soirée sans affiche : vignette typographique aux couleurs de la DA (dégradé propre à chaque soirée), jamais une photo répétée.
// Soirée sans affiche : on montre au moins la vraie image du lieu (logo ou photo Instagram / site officiel) quand on l'a.
// Soirées sans affiche : on cherche l'affiche dans les publications Instagram du lieu (celle qui annonce la date), puis,
// s'il n'y en a vraiment pas, une belle photo du lieu (sa publication la plus aimée) — jamais un paysage de la ville.
const MOIS_FR = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const MOIS_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const JOURS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export function annonceLaDate(texte, jour) { // jour = AAAA-MM-JJ (date de la soirée, ou du lendemain pour une soirée après minuit)
  const t = ` ${sansAccent(texte).replace(/\s+/g, ' ')} `, [, mm, jj] = jour.split('-').map(Number), d = new Date(`${jour}T12:00:00Z`);
  const j2 = String(jj).padStart(2, '0'), m2 = String(mm).padStart(2, '0');
  const motifs = [`${jj}/${mm}`, `${j2}/${m2}`, `${jj}.${mm}`, `${j2}.${m2}`, `${j2}-${m2}`, `${jj} ${MOIS_FR[mm - 1]}`, `${jj} ${MOIS_FR[mm - 1].slice(0, 3)}`, `${jj}${MOIS_FR[mm - 1].slice(0, 3)}`, `${MOIS_EN[mm - 1]} ${jj}`, `${MOIS_EN[mm - 1].slice(0, 3)} ${jj}`, `${jj} ${MOIS_EN[mm - 1]}`, `${JOURS_FR[d.getUTCDay()]} ${jj}`];
  return motifs.some((m) => new RegExp(`(^|[^0-9])${m.replace(/[.\/]/g, '\\$&')}([^0-9]|$)`).test(t));
}
// 08/12/2026 (lot donnees5) : une soirée marquée affiche_non_specifique (programme du lieu, image de plusieurs dates) ne
// reçoit jamais d'affiche retrouvée ensuite (programme du lieu, publication) : carte texte ou photo du lieu.
export const peutRecevoirAffiche = (s) => s.afficheNonSpecifique !== true;
/** Une affiche ne sert qu'à UNE soirée (12/11/2026) : si plusieurs soirées ont reçu la même image (affiche générale d'un festival,
 *  erreur de source), on la garde pour celle dont le titre lu sur l'affiche cite le nom ; les autres passent à la photo de leur lieu.
 *  Même soirée sur plusieurs dates (même nom) : la première date la garde. 01/01/2027 (logo de Bypass sur Klofama et Dub to Techno) :
 *  soirées de noms différents dont aucune n'est nommée par l'affiche = aucune ne la garde (jamais « la première » au hasard). */
export function uneAfficheParSoiree(soirees = [], verifs = {}) {
  const groupes = new Map(); for (const x of soirees) if (x.affiche) groupes.set(x.affiche, [...(groupes.get(x.affiche) || []), x]);
  const nomSans = (x) => sansAccent(x.nom).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  for (const [, l] of groupes) {
    if (l.length < 2) continue;
    const lu = (x) => Object.values(verifs).find((v) => v?.lu && v.nom === x.nom)?.lu;
    const titreCorrespond = (x) => { const t = lu(x)?.titre; return t && [...motsAffiche(t)].some((m) => motsAffiche(x.nom).has(m)); };
    const memeNom = new Set(l.map(nomSans)).size === 1;
    const garde = l.find(titreCorrespond) || (memeNom ? [...l].sort((a, b) => a.debut.localeCompare(b.debut))[0] : null);
    // Sauf le programme du mois d'un lieu (08/12/2026, L'Antre) : l'affiche lue montre plusieurs dates dont celle de la soirée.
    const auProgramme = (x) => { if (x.afficheProgramme) return true; /* panel tour 12 : programme qui nomme la soirée à sa date (qualite-soirees.mjs) */ const d = lu(x)?.dates || []; return d.length >= 2 && d.includes(x.jour); };
    for (const x of l) if (!gardeAffichePartagee(x, garde, auProgramme)) { x.affiche = ''; x.dims = null; }
  }
  return soirees;
}
// Image partagée par plusieurs soirées : gardée pour la soirée retenue, ou pour une soirée du programme lu du lieu, jamais
// pour une soirée marquée affiche_non_specifique.
export const gardeAffichePartagee = (x, garde, auProgramme) => x.afficheNonSpecifique !== true && (x === garde || auProgramme(x));
/** Mots du nom de la soirée qui peuvent prouver qu'une publication en parle : sans les mots du lieu ni de la ville (panel tour 24). */
export const motsCitesSoiree = (s = {}) => { const lieu = motsAffiche(`${s.lieu || ''} ${s.ville || ''}`); return [...motsAffiche(s.nom || '')].filter((m) => !lieu.has(m)); };
/** Mots ou titre qui ne sont que le nom du compte Instagram (« gare croisette » pour @garecroisette) : retirés (panel tour 25). */
const compactCompte = (c) => sansAccent(String(c || '')).toLowerCase().replace(/[^a-z0-9]/g, '');
export const horsCompte = (mots = [], compte = '') => { const c = compactCompte(compte); return c.length < 4 ? mots : mots.filter((m) => !c.includes(compactCompte(m))); };
export const titreHorsCompte = (titre = '', compte = '') => { const c = compactCompte(compte), t = compactCompte(titre); return t && c.length >= 4 && c.includes(t) ? '' : titre; };
/** Titre de la soirée qui prouve, cité en entier, qu'une publication en parle : vide quand il ne contient que le nom du lieu ou de la ville
 * (panel tour 24 : « Honey Club X Shafro » coupé à « X » donnait « honey club », cité par toutes les publications du club). */
export const titreCiteSoiree = (s = {}) => { const t = titreAffiche(s.nom), lieu = new Set(sansAccent(`${s.lieu || ''} ${s.ville || ''}`).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)); return t.split(' ').every((m) => lieu.has(m)) ? '' : t; };
// Panel tour 17 (lot données) : registre des images déjà prises par une soirée, comparées par leur contenu (empreinte du fichier).
export function affichesPrises(soirees = []) {
  const prises = new Set(soirees.map((x) => x.affiche).filter(Boolean)), contenus = new Set([...prises].map(empreinteAffiche));
  const dejaPrise = (rel) => !!rel && (prises.has(rel) || contenus.has(empreinteAffiche(rel)));
  const prendre = (rel) => { prises.add(rel); contenus.add(empreinteAffiche(rel)); };
  return { prises, dejaPrise, prendre };
}
async function imagesManquantes({ soirees, lieux, log, now }) {
  const cacheL = lire(LIEUX, {}).insta || {}, dossier = path.join(SITE, 'lieux'), AI = lire(path.join(ROOT, 'contenus', 'affiches-instagram.json'), {});
  let affiches = 0, photos = 0;
  // Une affiche = une soirée, ici aussi (13/11/2026 : le programme de la semaine d'un bar, qui annonce deux matchs,
  // était donné aux deux soirées).
  // Panel tour 17 (lot données, « PP1 Red Mill Night » du 11/12 aussi donnée aux Copains d'Abord du 10/12, puis prise pour le programme
  // du mois du High Club) : une image déjà prise compte par son contenu, pas par son nom de fichier (même affiche copiée sous deux noms).
  const { prises, dejaPrise, prendre } = affichesPrises(soirees);
  for (const s of soirees) {
    if (s.affiche) continue;
    // Programme du lieu ou image de plusieurs dates (affiche_non_specifique) : on ne la remet pas ; seulement la photo du lieu.
    const nonSpec = !peutRecevoirAffiche(s);
    // Affiche déjà retrouvée et copiée par outils/images-lieux.mjs (publication du lieu qui annonce la date).
    const cleAI = `${normLieu(s.lieu)}|${s.jour}`, deja = AI[cleAI];
    // Panel tour 15 : légende ou affiche lue à une autre date, ou même image relevée pour une autre date du lieu : refusée.
    if (!nonSpec && deja && existsSync(path.join(ROOT, deja.fichier)) && !dejaPrise(deja.fichier) && !afficheInstaDouteuse(cleAI, deja, AI, s.debut, datesDeLAffiche(path.join(ROOT, deja.fichier))) && !afficheEcartee(deja.fichier, s.nom)) { prendre(deja.fichier); const f = path.join(ROOT, deja.fichier); s.affiche = deja.fichier; s.dims = tailleJpeg(f); webp(f, 480); webp(f, 800); webp(f, 1080); s.afficheSource = deja.source; affiches++; continue; }
    const L = (lieux || []).find((l) => l.instagram && (l.noms?.length ? l.noms : [l.nom]).some((n) => normLieu(n).length >= 3 && (normLieu(s.lieu) === normLieu(n) || normLieu(s.lieu).startsWith(normLieu(n)))));
    // Le compte du lieu, sinon celui lié à la soirée (organisateur / lieu relevé par la recherche).
    const compte = L?.instagram || s.instagram, I = compte && cacheL[compte]; if (!I) continue;
    const lendemain = cle(new Date(Date.parse(`${s.jour}T12:00:00Z`) + 864e5).toISOString());
    // Panel tour 24 (concurrents : la publication « HONEY SATURDAY » du 12 donnée à « Honey Club X Shafro » du 11, parce qu'elle annonce
    // le lendemain et cite « Honey ») : le nom du lieu et de la ville ne prouve rien (autre soirée du même club) : retirés des mots cités.
    // Panel tour 25 (Gare Croisette : « Gare Croisette » est aussi le nom du compte, cité par toutes ses publications) : les mots du
    // nom du compte ne prouvent rien non plus.
    const mots = horsCompte(motsCitesSoiree(s), compte);
    // 1. L'affiche : une publication des 45 jours avant la soirée qui annonce sa date (et, si possible, son nom).
    // 08/12/2026 : l'affiche de Noëlle Perna (11/12) était donnée à PONY PONY RUN RUN (10/12) au Stockfish : une publication
    // qui n'annonce que le lendemain doit citer la soirée ; une publication qui cite le titre en entier compte même sans date.
    const cite = (c) => mots.some((m) => sansAccent(c || '').toLowerCase().includes(m)), titre = titreHorsCompte(titreCiteSoiree(s), compte);
    const entier = (c) => titre.length >= 6 && sansAccent(c || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').includes(titre);
    const cand = (I.posts || []).filter((p) => Date.parse(p.t) <= Date.parse(s.debut) && Date.parse(s.debut) - Date.parse(p.t) < 45 * 864e5 && !legendeDeMenu(p.c) /* panel tour 25 : un menu n'est jamais une affiche */ && (annonceLaDate(p.c, s.jour) || (annonceLaDate(p.c, lendemain) && cite(p.c)) || entier(p.c)))
      .sort((a, b) => (entier(b.c) - entier(a.c)) || (mots.filter((m) => sansAccent(b.c).toLowerCase().includes(m)).length - mots.filter((m) => sansAccent(a.c).toLowerCase().includes(m)).length) || Date.parse(b.t) - Date.parse(a.t));
    for (const p of nonSpec ? [] : cand.slice(0, 2)) {
      if (!tempsOk()) break;
      const f = path.join(SITE, 'affiches', `${h(p.u.split('?')[0])}.jpg`);
      if (prises.has(`site/affiches/${path.basename(f)}`) || (existsSync(f) && dejaPrise(`site/affiches/${path.basename(f)}`)) || afficheEcartee(f, s.nom)) continue;
      if (!existsSync(f) && !(await telecharger(p.u, f))) continue;
      if (afficheAutreDate(f, s.debut)) continue; // panel tour 15 : affiche lue à une autre date
      if (afficheEcartee(f, s.nom)) continue; // panel tour 25 : même image refusée ailleurs (empreinte), une fois téléchargée
      if (dejaPrise(`site/affiches/${path.basename(f)}`)) continue;
      prendre(`site/affiches/${path.basename(f)}`);
      s.affiche = `site/affiches/${path.basename(f)}`; s.dims = tailleJpeg(f); webp(f, 480); webp(f, 800); webp(f, 1080); s.afficheSource = `@${compte}`; affiches++; break;
    }
    if (s.affiche) continue;
    // 2. Sinon : la plus belle photo du lieu (sa publication la plus aimée), présentée comme photo du lieu.
    if (I.couv?.u) {
      const f0 = path.join(dossier, `${compte.replace(/[^a-z0-9._-]/g, '')}-couv.jpg`);
      if (!existsSync(f0) && tempsOk()) await telecharger(I.couv.u, f0);
      // Jusqu'à 3 vraies photos du lieu (jamais une affiche : texte, date), réparties entre ses soirées.
      const choix = ['', '2', '3'].map((n) => f0.replace(/-couv\.jpg$/, `-couv${n}.jpg`)).filter((x) => existsSync(x) && !photoLieuRefusee(x) && photoLieuPourSoiree(x)); // panel tour 26 : seulement une photo vérifiée à l'œil (ni alcool ni texte daté)
      if (!choix.length) continue;
      const f = choix[parseInt(h(s.id), 16) % choix.length];
      if (existsSync(f)) { webp(f, 480); webp(f, 800); s.photoLieu = path.relative(ROOT, f); s.photoLieuDe = `@${compte}`; photos++; }
    }
  }
  // Une photo de lieu = une soirée (09/12/2026 : la même photo du High Club sur Take Control et More Than Dream) : la soirée la plus
  // proche garde la photo, les suivantes prennent une autre photo libre du même lieu, sinon n'en ont pas.
  unePhotoParSoiree(soirees, { refusee: (f) => !photoLieuPourSoiree(f), autres: (x) => { const m = /^(site\/lieux\/[a-z0-9._-]+?)-couv\d?\.jpg$/.exec(x.photoLieu || ''); return m ? ['', '2', '3'].map((n) => `${m[1]}-couv${n}.jpg`).filter((f) => existsSync(path.join(ROOT, f)) && existsSync(path.join(ROOT, f.replace(/\.jpg$/, '-800.webp')))) : []; } });
  if (affiches || photos) log(`Site : ${affiches} affiche(s) retrouvée(s) sur l'Instagram des lieux, ${pl(photos, 'soirée')} illustrée(s) par une photo de leur lieu`);
  // Contrôle (20/11/2026, directeur : « toutes les soirées doivent avoir leur photo si possible ») : liste des soirées
  // encore sans affiche ni photo du lieu, lue par la veille quotidienne qui cherche leur visuel officiel.
  const sans = soirees.filter((s) => s.zone !== 'france' && s.zone !== 'occitanie' && !s.affiche && !s.photoLieu);
  try { writeFileSync(path.join(ROOT, 'contenus', 'soirees-sans-image.json'), `${JSON.stringify({ le: now.toISOString(), total: soirees.filter((s) => s.zone !== 'france' && s.zone !== 'occitanie').length, sans_image: sans.map((s) => ({ id: s.id, nom: s.nom, jour: s.jour, lieu: s.lieu, ville: s.ville, instagram: s.instagram || '', url: s.url || '' })) }, null, 1)}\n`); } catch {}
  log(`Site : ${pl(sans.length, 'soirée')} encore sans image (contenus/soirees-sans-image.json)`);
}
// Une « photo du lieu » qui est en fait une affiche (beaucoup de texte, une date) : lecture gratuite (Tesseract), gardée
// en cache dans contenus/photos-texte.json. Sans Tesseract : on se fie au filtre des légendes (outils/images-lieux.mjs).
const PHOTOS_TEXTE = path.join(ROOT, 'contenus', 'photos-texte.json');
let TEXTE_PHOTOS = null;
function ressembleAffiche(f) {
  if (!existsSync(f)) return false;
  if (photoLieuRefusee(f)) return true; // panel tour 26 : photo refusée à la main (alcool, vieille affiche) : jamais en bandeau de lieu
  if (photoLieuValidee(f)) return false; // vraie photo validée à l'œil (panel tour 12, lot données)
  TEXTE_PHOTOS ||= lire(PHOTOS_TEXTE, {});
  const k = `v2|${path.relative(ROOT, f)}|${statSync(f).size}`;
  if (k in TEXTE_PHOTOS) return TEXTE_PHOTOS[k];
  // Image agrandie en niveaux de gris : Tesseract lit bien mieux les titres stylisés (« AMBRE BALLESTER »).
  const tmp = path.join(ROOT, 'out', `ocr-${h(f)}.png`);
  mkdirSync(path.dirname(tmp), { recursive: true });
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', 'scale=iw*2:-1,format=gray', tmp]);
  const r = spawnSync('tesseract', [existsSync(tmp) ? tmp : f, '-', '-l', 'fra+eng', '--psm', '11'], { encoding: 'utf8', timeout: 60000 });
  rmSync(tmp, { force: true });
  if (r.status !== 0 || r.error) return true; // lecture impossible : dans le doute, pas de « photo du lieu »
  const t = r.stdout;
  const mots = (t.match(/[A-Za-zÀ-ÿ]{3,}/g) || []).length;
  const capitales = (t.match(/\b[A-ZÀ-Ý]{4,}\b/g) || []).length; // titres et noms d'artistes en capitales
  const date = /\b\d{1,2}\s*[./]\s*\d{1,2}\b|\b\d{1,2}\s+(janv|f[eé]v|mars|avr|mai|juin|juil|ao[uû]t|sept|oct|nov|d[eé]c)|\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|mon|tue|wed|thu|fri|sat|sun)\b|\b20[23]\d\b|\d{1,2}\s*h\s*\d{0,2}/i.test(t);
  TEXTE_PHOTOS[k] = date || mots >= 8 || capitales >= 2;
  writeFileSync(PHOTOS_TEXTE, JSON.stringify(TEXTE_PHOTOS));
  return TEXTE_PHOTOS[k];
}
// Fiches artistes (DJ, chanteurs, groupes, humoristes) : uniquement des noms écrits dans la soirée (saisis par l'équipe,
// ou relevés par l'IA dans le titre et la description, sans rien deviner). Cache : contenus/artistes.json.
let ARTISTES = [];
// Index de recherche « hors soirées » (site/recherche.json), en français ; site/app.js traduit les libellés (descIndex).
// Panel tour 3 (08/12/2026) : « jazz » ne trouvait pas Nice Jazz Fest ni Jazz à Juan (festivals absents de l'index) ; « gay » /
// « LGBT » ne trouvait rien alors que des lieux sont décrits ainsi par leurs sources (Le Swing, L'Omega…). Les festivals entrent
// dans l'index avec leurs styles ; un lieu reçoit les mots « gay lgbt queer » seulement si sa description ou ses styles
// (relevés sur ses sources) le disent : jamais deviné.
const RE_LGBT_LIEU = /\bgay\b|lgbt|queer|lesbi/i;
export const estLgbt = (l) => RE_LGBT_LIEU.test(`${l?.description || ''} ${l?.details?.styles || ''}`);
// Panel tour 20 (curieux : « restaurant Antibes » ne trouvait aucun restaurant, seulement une soirée) : l'index contient aussi les
// restaurants partenaires (page /restaurants/) et les adresses de nuit publiées (manger tard, restos du soir, ancre de l'adresse).
// Panel tour 23 (jeunes : « bar ouvert tard Cannes », « boite ce soir nice » sans heure) : horaires publiés du lieu (h, mêmes plages
// que la fiche), saison (sa) et soirées prévues (so : [jour, heure]) pour dire dans la loupe s'il est ouvert ce soir. Jamais deviné.
function horairesIndex(l) {
  const H = horairesSoir(l); const o = {};
  if (H?.plages?.length) o.h = H.plages.map((p) => ({ j: p.j, de: p.de, a: p.a }));
  if (H?.saison) o.sa = H.saison === true ? 1 : H.saison;
  if (l.soirs?.length) o.so = l.soirs.slice(0, 6).map((x) => [x[0], x[1]]);
  return o;
}
// Panel tour 24 : i = vignette du lieu (vraie photo relue ou logo, jamais une image distante), ro = date de réouverture (MM-JJ) d'une
// adresse fermée pour la saison (même source que /restaurants/), « Organisateur » pour un nom crédité comme organisateur de soirées.
const vignetteIndex = (l) => { try { const v = visuelLieuMini(l); return v && /^site\/[a-z0-9._/-]+$/i.test(v.src) && existsSync(path.join(ROOT, v.src)) ? { i: v.src } : {}; } catch { return {}; } };
const reouvertureIndex = (p, soirees = []) => { try { const r = reouverture(p, undefined, undefined, { soirees }); return r ? { ro: r } : {}; } catch { return {}; } };
export function indexRecherche({ lieux = [], soirees = [], artistes = [], soireesFrance = [], soireesOccitanie = [], festivals = [], restos = [], tardifs = [] } = {}) {
  const q = (x) => sansAccent(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const lgbt = estLgbt;
  const colle = (x) => q(x).replace(/ /g, ''), orgas = new Set((soirees || []).map((s) => colle(s?.organisateur || '')).filter((x) => x.length > 2));
  return [
    ...(lieux || []).filter((l) => l.slug).map((l) => ({ n: l.nom, d: `${TYPES_NOMS[l.type] || 'Lieu'}${l.ville ? ` · ${l.ville}` : ''}`, u: `clubs-bars/${l.slug}/`, q: q(`${l.nom} ${l.ville || ''}${lgbt(l) ? ' gay lgbt lgbtq queer' : ''}`), ...(estVraiAfter({ horaires: l.details?.horaires }) ? { a: 1 } : {}), ...horairesIndex(l), ...vignetteIndex(l), ...reouvertureIndex(l, soirees) })),
    ...VILLES_SEO.map((v) => ({ n: `Soirées à ${TXT.fr.villes[v.cle]}`, d: 'Ville · agenda', u: `${v.slug}/`, q: q(`${TXT.fr.villes[v.cle]} ${v.cle}`) })),
    // Panel tour 26 (autres : « jazz » montrait Nice Jazz Fest et Jazz à Juan en décembre sans dire qu'ils ont lieu en juillet) : mo = mois
    // du festival (période officielle du guide), pour dire « en juillet » / « hors saison » dans la loupe. Rien quand la période est inconnue.
    ...(festivals || []).filter((f) => f.nom).map((f) => { const mo = [...moisFestival(f)].sort((a, b) => a - b); return { n: f.nom, d: `Festival${f.ville ? ` · ${f.ville}` : ''}`, u: 'festivals/', q: q(`${f.nom} ${f.ville || ''} ${f.styles || ''} festival`), ...(mo.length && mo.length < 12 ? { mo } : {}) }; }),
    ...(artistes || []).map((a) => ({ n: a.nom, d: orgas.has(colle(a.nom)) ? 'Organisateur' : 'Artiste', u: `artistes/${a.slug}/`, q: q(`${a.nom} ${sigleNom(a.nom)}`) })),
    ...(restos || []).filter((p) => p?.nom && SORTIES.restaurants.filtre(p) && !HORS_ZONE.test(`${p.ville || ''} ${p.adresse || ''}`)).map((p) => ({ n: p.nom, d: `Restaurant${p.ville ? ` · ${p.ville}` : ''}`, u: 'restaurants/', q: q(`${p.nom} ${p.ville || ''} restaurant restaurants resto restos ${p.description || ''}`).slice(0, 220), ...reouvertureIndex(p, soirees) })),
    ...(tardifs || []).filter((x) => x?.nom && ['manger-tard', 'resto-soir'].includes(x.type)).map((x) => ({ n: x.nom, d: `${x.type === 'resto-soir' ? 'Resto du soir' : 'Manger tard'}${x.ville ? ` · ${x.ville}` : ''}`, u: x.type === 'resto-soir' ? 'ce-soir/#resto-soir' : `manger-tard/#tard-${x.slug || slug(`${x.nom}-${x.ville || ''}`)}`, q: q(`${x.nom} ${x.ville || ''} ${x.categorie || ''} ${x.type === 'resto-soir' ? 'restaurant resto' : 'manger tard'}`) })),
    ...[...new Set(soireesFrance.map((x) => x.filtreVille))].filter(Boolean).map((v) => ({ n: soireesFrance.find((x) => x.filtreVille === v)?.ville || v, d: `${soireesFrance.filter((x) => x.filtreVille === v).length} soirées · France`, u: `france/${v}/`, q: q(v) })),
    ...[...new Set(soireesOccitanie.map((x) => x.filtreVille))].filter(Boolean).map((v) => ({ n: soireesOccitanie.find((x) => x.filtreVille === v)?.ville || v, d: `${soireesOccitanie.filter((x) => x.filtreVille === v).length} soirées · Occitanie`, u: `occitanie/${v}/`, q: q(v) })),
  ];
}
const slugArtiste = (n) => slug(n).replace(/^dj-/, 'dj-');
async function artistesDesSoirees({ soirees, log }) {
  const F = path.join(ROOT, 'contenus', 'artistes.json'), cache = lire(F, {});
  const cleS = (s) => h(`${s.nom}|${s.description}|${s.accroche}`);
  const aLire = soirees.filter((s) => !s.artistes.length && cache[cleS(s)] === undefined);
  for (let i = 0; i < aLire.length && i < 120 && tempsOk(); i += 20) {
    const lot = aLire.slice(i, i + 20);
    const r = await gemini([{ text: `Pour chaque soirée, liste les artistes qui s'y produisent (DJ, chanteurs, rappeurs, groupes, humoristes) UNIQUEMENT s'ils sont nommés dans le texte. N'invente rien : pas de lieu, pas d'organisateur, pas de collectif, pas de nom de soirée. Réponds en JSON {"soirees":[{"n":numéro,"artistes":[{"nom":string,"type":"dj|chanteur|rappeur|groupe|humoriste|artiste"}]}]}.\n${lot.map((s, k) => `${k + 1}. ${s.nom} — ${s.accroche} ${s.description}`.slice(0, 600)).join('\n')}` }], { secondaire: true });
    if (!r?.soirees) break;
    for (const x of r.soirees) { const s = lot[x.n - 1]; if (!s) continue; const texte = sansAccent(`${s.nom} ${s.accroche} ${s.description}`);
      cache[cleS(s)] = (x.artistes || []).filter((a) => a?.nom && a.nom.length >= 2 && a.nom.length <= 40 && texte.includes(sansAccent(a.nom))).slice(0, 8); }
    for (const s of lot) cache[cleS(s)] ??= [];
  }
  // 09/12/2026 : les noms exclus (Rihanna, Picon, Ville de Bandol…, contenus/artistes-exclus.json) ne sont plus gardés dans le
  // cache : l'IA du robot les relisait dans les descriptions (reprises de chansons, marques) et ils revenaient à chaque passage.
  { const ex = new Set((lire(path.join(ROOT, 'contenus', 'artistes-exclus.json'), { noms: [] }).noms || []).map((x) => slugArtiste(x)));
    for (const k of Object.keys(cache)) if (Array.isArray(cache[k])) cache[k] = cache[k].filter((a) => !ex.has(slugArtiste(a?.nom || ''))); }
  await writeFile(F, JSON.stringify(cache, null, 1) + '\n');
  const parNom = new Map();
  // 23/11/2026 (testeur fiches) : « DJ », « Le Live Toulon » (un lieu), « Psynaps-2 » (une soirée)… avaient une page artiste.
  const EXCLUS = new Set((lire(path.join(ROOT, 'contenus', 'artistes-exclus.json'), { noms: [] }).noms || []).map((x) => slugArtiste(x)));
  // Panel tour 26 (Latin Addict, organisateur crédité, avait une page « DJ » qui dit qu'il « joue ») : le nom crédité comme organisateur
  // de la soirée (ou son compte Instagram) n'est jamais un artiste de cette soirée.
  const colleA = (x) => sansAccent(String(x || '')).replace(/[^a-z0-9]/g, '');
  const estOrgaDe = (nom, s) => { const k = colleA(nom); return k.length >= 3 && (k === colleA(s.organisateur) || k === colleA(s.instagram)); };
  // Contrôle terrain du 19/12/2026 (C-05 : « SEG Agency joue au Factory », la source parle des « résidents SEG Agency ») : une agence n'est pas un artiste.
  const pasArtiste = (nom, s) => { const k = slugArtiste(nom); return estOrgaDe(nom, s) || EXCLUS.has(k) || /\b(agency|agence)\b/i.test(String(nom)) || /^(dj|mc|live|guest|guests|invite|invites|special guest)$/i.test(String(nom).trim()) || (s.lieu && k === slugArtiste(s.lieu)) || /[-#]\s?\d+$/.test(String(nom).trim()); };
  // 08/12/2026 (panel tour 3 : pages Cerrone, Brodinski et Mungo's Hi Fi passées en 404) : le cache est rangé par texte de la
  // soirée ; quand ce texte change (nettoyage des textes, nouvelle source), la soirée perdait ses artistes jusqu'à la
  // prochaine lecture par l'IA. Les noms déjà reconnus comme artistes (cache, comptes Instagram vérifiés) qui sont écrits
  // dans le TITRE de la soirée sont repris : rien de deviné, le nom est sur la soirée.
  // Les comptes vérifiés valent toujours ; les noms du cache seulement quand la soirée n'a plus d'entrée à son texte.
  const INSTA0 = lire(path.join(ROOT, 'contenus', 'artistes-insta.json'), {});
  const connusCache = artistesConnus(cache, {}), connusInsta = artistesConnus({}, INSTA0);
  // Contrôle terrain du 09/12/2026 (« DJ K-NET » et « K-NET » : deux pages pour le même résident de L'Antre ; Pony Pony Run Run et
  // Mungo's Hi Fi typés Person) : un artiste est rangé sous son nom sans « DJ » (une seule page, à l'adresse « dj-… » quand il est
  // annoncé ainsi) ; le type « groupe » déjà relevé dans le cache vaut pour toutes ses soirées (MusicGroup dans le JSON-LD).
  const cleA = (k) => k.replace(/^dj-/, '');
  const typesConnus = new Map();
  for (const l of Object.values(cache)) for (const a of Array.isArray(l) ? l : []) if (a?.nom && a.type === 'groupe') typesConnus.set(cleA(slugArtiste(a.nom)), 'groupe');
  for (const s of soirees) {
    const lus = s.artistes.length ? s.artistes.map((nom) => ({ nom, type: 'artiste' })) : (cache[cleS(s)] || []);
    const duTitre = artistesDuTitre(s.nom, [...connusInsta, ...(s.artistes.length || cache[cleS(s)] !== undefined ? [] : connusCache)]);
    // Contrôle terrain du 16/12/2026 : « Spaece | DJ & Coach | Nice Cannes Antibes » (nom de profil Instagram) : le nom est avant la barre.
    const avantBarre = (a) => (/\s\|\s/.test(a?.nom || '') ? { ...a, nom: a.nom.split(/\s+\|\s+/)[0].trim() } : a);
    // Contrôle terrain du 19/12/2026 : C-04 (André Manoukian, concert de jazz, typé « DJ » par l'extraction alors que la source ne dit
    // jamais DJ) : le type « dj » n'est gardé que si « DJ » est écrit sur la soirée ; C-05 (« STELLA PEEL, TESSINA & OLD SHIPS », trois
    // groupes, une seule page) : une liste « A, B & C » est coupée en noms.
    const typeSur = (a) => (a.type === 'dj' && !/\bdj\b/i.test(`${a.nom} ${s.nom} ${s.accroche || ''} ${s.description || ''} ${s.genres || ''}`) ? { ...a, type: 'artiste' } : a);
    const coupe = (a) => (/,/.test(a?.nom || '') && /\s&\s/.test(a.nom) ? a.nom.split(/\s*,\s*|\s+&\s+/).map((n) => n.trim()).filter((n) => n.length >= 2).map((nom) => ({ ...a, nom })) : [a]);
    const liste0 = [...lus, ...duTitre.filter((a) => !lus.some((x) => slugArtiste(x.nom) === slugArtiste(a.nom)))].map(avantBarre).flatMap(coupe).map(typeSur);
    // 08/12/2026 (lot données du tour 2) : plus de page artiste pour une organisation, une marque ou le lieu (Rihanna citée, Picon…).
    const liste = liste0.filter((a) => !pasArtiste(a.nom, s) && !pasUnArtiste(a.nom, s) && !pasUnArtiste(a.nom, s, { type: a.type }));
    s.artistes = [];
    for (const a of liste) {
      const k = slugArtiste(a.nom); if (!k || k.length < 2 || s.artistes.some((x) => x.slug === k)) continue; // panel tour 11 : jamais deux fois le même artiste
      const kc = cleA(k); if (s.artistes.some((x) => x.slug === kc)) continue; // contrôle terrain 09/12 : « DJ K-NET » et « K-NET », un seul artiste
      const A = parNom.get(kc) || { slug: k, nom: a.nom, type: typesConnus.get(kc) || a.type || 'artiste', soirees: [] };
      if (k !== A.slug && /^dj-/.test(k)) Object.assign(A, { slug: k, nom: a.nom }); // « DJ K-NET » l'emporte sur « K-NET »
      if (!A.soirees.includes(s.id)) A.soirees.push(s.id);
      parNom.set(kc, A); s.artistes.push({ nom: A.nom, slug: kc, type: A.type });
    }
  }
  // Comptes Instagram vérifiés des artistes (outils/artistes-insta.mjs, sans IA) : photo, bio, abonnés, et les
  // soirées où leur nom figure au titre.
  for (const s of soirees) for (const a of s.artistes) { const A = parNom.get(a.slug); if (A) Object.assign(a, { slug: A.slug, nom: A.nom, type: A.type }); }
  // Contrôle terrain du 16/12/2026 : nom de profil « Spaece | DJ & Coach | Nice Cannes Antibes » : le nom (et l'adresse) avant la barre.
  const INSTA = Object.fromEntries(Object.entries(lire(path.join(ROOT, 'contenus', 'artistes-insta.json'), {})).map(([k, x]) => {
    const nomB = String(x?.nom || '').split(/\s+\|\s+/)[0].trim(); return nomB && nomB !== x.nom ? [slugArtiste(nomB), { ...x, nom: nomB }] : [k, x]; }));
  for (const [k, x] of Object.entries(INSTA)) {
    if (pasUnArtiste(x.nom, {}, { bio: x.bio })) continue; // compte d'un lieu, d'une ville ou d'un promoteur (Office de tourisme…)
    const kc = cleA(k);
    const leurs = soirees.filter((s) => (x.soirees || []).includes(`${s.nom}|${new Date(s.debut).toISOString()}`) || s.artistes.some((a) => cleA(a.slug) === kc));
    if (!leurs.length) continue;
    const A = parNom.get(kc) || { slug: k, nom: x.nom, type: typesConnus.get(kc) || 'artiste', soirees: [] };
    Object.assign(A, { insta: x.compte, bio: x.bio || '', abonnes: x.abonnes ?? null, site: siteArtiste(x.site), avatar: x.avatar && existsSync(path.join(ROOT, x.avatar)) ? x.avatar : '', photo: x.photo && existsSync(path.join(ROOT, x.photo)) ? x.photo : '' });
    if (/\bdj\b/i.test(`${x.compte} ${x.bio}`)) A.type = 'dj';
    for (const s of leurs) { if (!A.soirees.includes(s.id)) A.soirees.push(s.id); if (!s.artistes.some((a) => cleA(a.slug) === kc)) s.artistes.push({ nom: A.nom, slug: A.slug }); }
    parNom.set(kc, A);
  }
  for (const A of parNom.values()) A.styles = [...new Set(soirees.filter((s) => A.soirees.includes(s.id)).flatMap((s) => String(s.genres || '').split(' · ')).filter(Boolean))].slice(0, 4);
  const tous = [...parNom.values()].sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0) || (b.abonnes || 0) - (a.abonnes || 0) || b.soirees.length - a.soirees.length || a.nom.localeCompare(b.nom));
  if (tous.length) log(`Site : ${tous.length} fiche(s) artiste (${tous.filter((a) => a.photo || a.avatar).length} avec photo)`);
  return tous;
}
// Un nom de style de musique n'est jamais un artiste (« LA SPICY — 100% SHATTA »).
const MOT_STYLE = /^(shatta|techno|tekno|hard ?techno|house|tech house|afro|afrobeats?|amapiano|dancehall|reggaeton|reggae|hardtek|trance|psytrance|rap|rnb|disco|funk|jazz|kompa|bouyon|zouk|dub|drum and bass|dnb|latino|electro|rock|pop|soul|hip hop)$/;
// Artistes déjà reconnus (lecture des textes, comptes Instagram vérifiés) : nom et type, par nom normalisé.
// 09/12/2026 (lot données, panel tour 8 : pages artistes sans lien vers l'artiste) : lien officiel relevé sur son compte
// Instagram vérifié (contenus/artistes-insta.json, champ site), https seulement.
export const siteArtiste = (u) => { const x = String(u || '').trim(); return /^https:\/\/[^\s"<>]+$/.test(x) && x.length < 300 ? x : ''; };
// 09/12/2026 (panel tour 9 : page Brodinski d'une seule phrase) : faits vérifiables, chacun avec sa source publique
// (contenus/artistes-faits.json), affichés avec le lien de la source. Rien sans source.
let FAITS_ARTISTES = null;
export const faitsArtiste = (slugA) => { FAITS_ARTISTES ||= lire(path.join(ROOT, 'contenus', 'artistes-faits.json'), {}); const f = FAITS_ARTISTES[slugA]; return f && f.texte && /^https:\/\//.test(f.source || '') ? f : null; };
export const LIB_SOURCE = { fr: 'Source', en: 'Source', it: 'Fonte', es: 'Fuente', zh: '来源', ar: 'المصدر' };
export const LIB_SITE_ARTISTE = { fr: 'Site officiel', en: 'Official website', it: 'Sito ufficiale', es: 'Web oficial', zh: '官方网站', ar: 'الموقع الرسمي' };
export function artistesConnus(cache = {}, insta = {}) {
  const m = new Map();
  for (const l of Object.values(cache || {})) for (const a of Array.isArray(l) ? l : []) if (a?.nom && String(a.nom).trim().length >= 4) m.set(slugArtiste(a.nom), { nom: String(a.nom).trim(), type: a.type || 'artiste' });
  for (const x of Object.values(insta || {})) if (x?.nom && String(x.nom).trim().length >= 4 && !m.has(slugArtiste(x.nom))) m.set(slugArtiste(x.nom), { nom: String(x.nom).trim(), type: 'artiste' });
  return [...m.values()];
}
// Noms connus écrits en entier dans le titre de la soirée (« BRODINSKI (+ Tobhi…) », « Mungo’S Hi Fi »), mot à mot.
export function artistesDuTitre(titre, connus = []) {
  const t = ` ${sansAccent(String(titre || '')).replace(/[’`]/g, "'").replace(/[^a-z0-9']+/g, ' ')} `;
  return connus.filter((a) => { const n = sansAccent(a.nom).replace(/[’`]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim(); return n.length >= 4 && !MOT_STYLE.test(n) && t.includes(` ${n} `); });
}
const TYPES_ARTISTE = { dj: 'DJ', chanteur: 'Chanteur', rappeur: 'Rappeur', groupe: 'Groupe', humoriste: 'Humoriste', artiste: 'Artiste' };
function abonnesTexte(n) { return n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',').replace(',0', '')} M` : n >= 1e4 ? `${Math.round(n / 1e3)} k` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace('.', ',').replace(',0', '')} k` : String(n); }
const PRES_ARTISTE = {
  fr: { styles: 'Styles : ', dates: (n, l) => `${n} dates à venir : ${l}.` },
  en: { prochaine: (l, d) => `Next date: ${l}, ${d}.`, styles: 'Styles: ', dates: (n, l) => `${n} upcoming dates: ${l}.` },
  it: { prochaine: (l, d) => `Prossima data: ${l}, ${d}.`, styles: 'Stili: ', dates: (n, l) => `${n} date in arrivo: ${l}.` },
  es: { prochaine: (l, d) => `Próxima fecha: ${l}, ${d}.`, styles: 'Estilos: ', dates: (n, l) => `${n} fechas próximas: ${l}.` },
  zh: { prochaine: (l, d) => `下一场：${d}，${l}。`, styles: '风格：', dates: (n, l) => `共 ${n} 场：${l}。` },
  ar: { prochaine: (l, d) => `الموعد القادم: ${l}، ${d}.`, styles: 'الأنماط: ', dates: (n, l) => `${n} مواعيد قادمة: ${l}.` },
};
// Présentation factuelle d'un artiste (6 langues, sans phrase de remplissage) : prochaine date et lieu, styles, nombre de
// dates et lieux. Sans date : rien.
export function presentationArtiste(a, liste, t, lang = 'fr') {
  const p = liste[0]; if (!p) return '';
  const P = PRES_ARTISTE[lang] || PRES_ARTISTE.fr, sep = lang === 'zh' ? '、' : lang === 'ar' ? '، ' : ', ';
  const lieuV = (s) => [s.lieu, s.ville && !sansAccent(s.lieu || '').toLowerCase().includes(sansAccent(s.ville).toLowerCase()) ? s.ville : ''].filter(Boolean).join(lang === 'zh' ? '，' : lang === 'ar' ? '، ' : ', ');
  const date = lang === 'fr' ? dateLongue(p.debut, t).toLowerCase() : dateLongue(p.debut, t);
  const premiere = lang === 'fr' ? `${a.nom} joue ${prepLieu(p.lieu, p.ville)}${p.ville && p.lieu && !sansAccent(p.lieu).toLowerCase().includes(sansAccent(p.ville).toLowerCase()) ? ` (${p.ville})` : ''} le ${date}.` : P.prochaine(lieuV(p), date);
  const styles = (a.styles || []).slice(0, 3).map((x) => (genresLangue(x, lang) !== x ? genresLangue(x, lang) : trad(lang, x)));
  const lieux = [...new Set(liste.map((s) => s.lieu).filter(Boolean))];
  return [premiere, styles.length ? `${P.styles}${styles.join(sep)}${lang === 'zh' ? '。' : '.'}` : '', liste.length > 1 ? P.dates(liste.length, lieux.slice(0, 4).join(sep)) : ''].filter(Boolean).join(' ');
}
// Fiche artiste (12/11/2026) : photo, photo de profil, bio Instagram (ses propres mots), styles joués, audience,
// prochaines dates. Sans compte vérifié : présentation factuelle à partir de ses soirées, jamais d'invention.
function pageArtiste({ lang, t, tr, base, compte, T, chemin, maj, a, soirees }) {
  const liste = soirees.filter((s) => a.soirees.includes(s.id)).sort((x, y) => x.debut.localeCompare(y.debut));
  const affiches = liste.filter((s) => s.affiche).map((s) => s.affiche);
  const type = tr(TYPES_ARTISTE[a.type] || 'Artiste');
  const prochaine = liste[0];
  // Accroche qui donne envie (12/11/2026, « il faut un teasing ») : ton enthousiaste, mais uniquement des faits vrais
  // (lieu, date, styles, audience Instagram) — jamais de fausse rareté.
  const estDJ = a.type === 'dj' || /\b(dj|house|techno|trance|afro|amapiano|electro|électro)\b/i.test((a.styles || []).join(' '));
  // « au Église », « au Place » (testeur fiches, 23/11/2026) : devant ces mots, « à ».
  const lieuP = (s) => prepLieu(s.lieu, s.ville);
  // 08/12/2026 (panel tour 5 : 33 pages artistes sur 47 avec la même phrase « un set pensé pour que la piste ne désemplisse
  // pas… ramène ta bande ») : présentation factuelle tirée des données (prochaine date, styles, lieux), rien d'autre.
  const teasing = presentationArtiste(a, liste, t, lang);
  const faits = faitsArtiste(a.slug);
  const intro = prochaine ? `${a.nom}${a.styles?.length ? ` (${a.styles.slice(0, 3).join(', ').toLowerCase()})` : ''} ${liste.length > 1 ? `joue ${liste.length} fois` : 'joue'} bientôt sur la Côte : ${dateLongue(prochaine.debut, t).toLowerCase()}${prochaine.lieu ? ` au ${prochaine.lieu}` : ''}${prochaine.ville && !sansAccent(prochaine.lieu || '').toLowerCase().includes(sansAccent(prochaine.ville).toLowerCase()) ? ` à ${prochaine.ville}` : ''}.` : '';
  const img = a.photo || affiches[0] || '';
  // Audit du 21/12/2026 (audit-seo : 300 photos d'en-tête des pages artistes sans largeur ni hauteur, point K du 14/12) : dimensions
  // du fichier ; le cadre reste fixé par la feuille de style (.artiste-fond img : 100 % × 100 %, object-fit), rien ne bouge à l'écran.
  const dimsImg = img && /\.jpe?g$/i.test(img) ? tailleJpeg(path.join(ROOT, img)) : null;
  // Bio Instagram utile seulement : sans liens, e-mails, « booking », flèches « lien ici » ; trop courte → présentation.
  const bio = String(a.bio || '').split(/\n+/).map((l) => l.trim()).filter((l) => l && !/(https?:|www\.|@\S+\.\w|link|lien|👇|⬇|booking|contact|mgmt|management|📩|✉|📧)/i.test(l))
    .map((l) => l.replace(/[@#][\p{L}\p{N}._]+/gu, '').replace(/[\p{Extended_Pictographic}\uFE0F\u200d]/gu, '').replace(/\s{2,}/g, ' ').replace(/^[\s|·•,;:-]+|[\s|·•,;:-]+$/g, '').trim()).filter((l) => l.length > 2).join(' · ');
  // Une bio n'est montrée que si c'est une vraie phrase (pas une liste de comptes « Boss @… @… »).
  a = { ...a, bio: bio.length >= 40 && bio.split(' ').length >= 7 ? bio : '' };
  const hero = `<section class="artiste-hero${img ? '' : ' sans-photo'}">
  ${img ? `<div class="artiste-fond">${image(base, img, { alt: a.nom, sizes: '100vw', attrs: `fetchpriority="high"${dimsImg ? ` width="${dimsImg[0]}" height="${dimsImg[1]}"` : ''}` })}</div>` : '<div class="hero-deco" aria-hidden="true"><span></span><span></span><span></span></div>'}
  <div class="artiste-texte">
    <a class="retour" href="${base}${pre(lang)}artistes/">← ${esc(tr('Tous les artistes'))}</a>
    ${a.avatar ? `<img class="artiste-avatar" src="${base}${a.avatar}" alt="${esc(a.nom)}" width="120" height="120">` : ''}
    <p class="etiquette">${esc(type)}</p>
    <h1>${esc(a.nom)}</h1>
    ${a.styles?.length ? `<p class="artiste-styles">${a.styles.map((x) => `<span class="puce">${esc(genresLangue(x, lang))}</span>`).join('')}</p>` : ''}
    ${teasing ? `<p class="artiste-intro">${esc(teasing)}</p>` : intro ? `<p class="artiste-intro">${esc(intro)}</p>` : ''}
    ${faits ? `<p class="artiste-faits">${esc(tr(faits.texte))} <a href="${esc(faits.source)}" target="_blank" rel="noopener">${esc(LIB_SOURCE[lang] || LIB_SOURCE.fr)} : ${esc(faits.nom_source || new URL(faits.source).hostname)}</a></p>` : ''}
    ${a.bio ? `<blockquote class="artiste-bio">« ${esc(a.bio)} »<cite>${esc(tr('Sur son Instagram'))}</cite></blockquote>` : ''}
    <p class="artiste-actions">${a.insta ? `<a class="bouton" href="https://www.instagram.com/${esc(a.insta)}/" target="_blank" rel="noopener">@${esc(a.insta)}${a.abonnes ? `${esc(VIRG(lang))}${esc(abonnesTexte(a.abonnes))} ${esc(tr('abonnés'))}` : ''}</a>` : ''}${a.site ? `<a class="bouton contour" href="${esc(a.site)}" target="_blank" rel="noopener">${esc(LIB_SITE_ARTISTE[lang] || LIB_SITE_ARTISTE.fr)}</a>` : ''}${prochaine ? `<a class="bouton contour" href="#dates">${esc(liste.length > 1 ? `${liste.length} ${tr('dates à venir')}` : tr('Sa prochaine date'))}</a>` : ''}</p>
  </div>
  ${boutonPartage(t.partager, 'hero-partage')}
</section>`;
  const corps = `${hero}
<section class="bloc-large reveal" id="dates"><h2>${tr('Prochaines <em>dates</em>')}</h2>${liste.length ? `<div class="grille">${liste.map((s) => carte(s, { t, base, lang })).join('')}</div>` : `<p class="vide">${esc(tr('Pas de date annoncée pour le moment.'))}</p>`}
<p class="petit">${esc(tr(a.insta ? 'Photo, bio et abonnés : compte Instagram officiel de l\'artiste. Line-up relevé sur les pages officielles des soirées.' : 'Line-up relevé sur les pages officielles des soirées. Une erreur ? Écris-nous sur Instagram.'))}</p></section>`;
  return gabarit({ lang, t, titre: `${({ fr: `${a.nom} : prochaines dates et soirées sur la Côte d'Azur`, en: `${a.nom}: upcoming dates and parties on the French Riviera`, it: `${a.nom}: prossime date e serate in Costa Azzurra`, es: `${a.nom}: próximas fechas y fiestas en la Costa Azul`, zh: `${a.nom}：蓝色海岸近期演出与派对`, ar: `${a.nom}: المواعيد والحفلات القادمة في الكوت دازور` })[lang] || `${a.nom} : prochaines dates et soirées sur la Côte d'Azur`} · Teufy`, description: tr(`${a.nom}${a.styles?.length ? ` (${a.styles.slice(0, 3).join(', ')})` : ''} en soirée sur la Côte d'Azur et dans le Var : ${pl(liste.length, 'date')} à venir, lieux, horaires et billets.`), chemin, base, corps, compte, maj,
    complements: [prochaine ? phrase('prochaine', lang, [minuscule(dateLongue(prochaine.debut, t), lang), prochaine.lieu, prochaine.ville && !sansAccent(prochaine.lieu || '').toLowerCase().includes(sansAccent(prochaine.ville).toLowerCase()) ? prochaine.ville : ''].filter(Boolean).join(', ')) : ''], // Bing (24/12/2026)
    ...(img ? { image: `${URL_SITE}${img}` } : {}),
    ld: [{ '@context': 'https://schema.org', '@type': a.type === 'groupe' ? 'MusicGroup' : 'Person', name: a.nom, url: `${URL_SITE}${pre(lang)}${chemin}`, ...(img ? { image: `${URL_SITE}${img}` } : {}), ...(a.insta || a.site ? { sameAs: [a.insta && `https://www.instagram.com/${a.insta}/`, a.site].filter(Boolean) } : {}), ...(a.styles?.length ? { genre: a.styles.map((x) => genresLangue(x, lang)) } : {}) }, fil(lang, [['Teufy', ''], [tr('Artistes'), 'artistes/'], [a.nom, chemin]])] });
}
function pageArtistes({ lang, t, tr, base, compte, T, chemin, maj }) {
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, alt: 'Artistes', k: 6, etiquette: tr('Artistes'), h1: tr('Les <em>artistes</em> qui jouent bientôt'), p: esc(tr('DJ, chanteurs et groupes programmés sur la Côte d\'Azur et dans le Var : leurs prochaines dates, avec les billets.')) })}
<section class="bloc-large reveal"><div class="artistes-grille">${ARTISTES.map((a) => { const img = a.avatar || a.photo; return `<a class="artiste-carte" href="${base}${pre(lang)}artistes/${a.slug}/">${img ? `<img src="${base}${existsSync(path.join(ROOT, img.replace(/\.jpg$/, '-320.webp'))) ? img.replace(/\.jpg$/, '-320.webp') : img}" alt="" width="96" height="96" loading="lazy">` : `<span class="artiste-initiale" aria-hidden="true">${esc(a.nom.charAt(0).toUpperCase())}</span>`}<span><b>${esc(a.nom)}</b><small>${esc([tr(TYPES_ARTISTE[a.type] || 'Artiste'), ...(a.styles || []).slice(0, 2).map((x) => genresLangue(x, lang))].join(VIRG(lang)))}</small><small>${a.soirees.length > 1 ? `${a.soirees.length} ${esc(tr('dates à venir'))}` : esc(tr('1 date à venir'))}${a.abonnes ? `${esc(VIRG(lang))}${esc(abonnesTexte(a.abonnes))} ${esc(tr('abonnés'))}` : ''}</small></span></a>`; }).join('')}</div></section>`;
  return gabarit({ lang, t, titre: tr('Artistes et DJ en soirée sur la Côte d\'Azur · Teufy'), description: tr('Les DJ, chanteurs et groupes programmés sur la Côte d\'Azur et dans le Var, avec leurs prochaines dates.'), chemin, base, corps, compte, maj });
}
let PHOTOS_LIEUX = new Map(), PHOTOS_COMPTES = new Map();
const photoDuLieu = (s) => { const k = normLieu(s.lieu); if (!k) return ''; if (PHOTOS_LIEUX.has(k)) return PHOTOS_LIEUX.get(k); for (const [n, f] of PHOTOS_LIEUX) if (n.length >= 4 && (k.startsWith(n) || n.startsWith(k))) return f; return ''; };
// Affiche typographique d'une soirée sans visuel (12/11/2026 : « sans image on n'arrive pas à différencier les soirées ») :
// le NOM de la soirée en grand (unique), ses styles, et le lieu en petit avec son logo — jamais le nom du lieu en vedette.
// Pictogrammes sobres (traits) des infos pratiques : plus d'emojis (« ça fait trop IA », 12/11/2026).
// « 1 soirée », « 3 soirées » (jamais « soirée(s) »). 08/12/2026 (lot traductions : « 3 场派对s », « 3 سهرةs ») : pluriel selon la
// langue du mot ; jamais de « s » en chinois ni en arabe (ni sur un mot sans lettres latines).
// Panel tour 32 (autres : « 6 حفلة » au lieu de « 6 حفلات ») : nombre de soirées accordé en arabe (1 : حفلة واحدة, 2 : حفلتان,
// 3 à 10 : حفلات, 11 et plus : حفلة), comme accordSoirees côté navigateur.
export const soireesAr = (n) => { const k = n % 100; return n === 1 ? 'حفلة واحدة' : n === 2 ? 'حفلتان' : k >= 3 && k <= 10 ? `${n} حفلات` : `${n} حفلة`; };
export const pl = (n, mot, lang = 'fr') => {
  const m = String(mot);
  if (!(n > 1) || lang === 'zh' || lang === 'ar' || !/[a-zà-ÿ]$/i.test(m)) return `${n} ${m}`;
  const p = lang === 'en' ? m.replace(/([^aeiou])y$/i, '$1ie') + 's'
    : lang === 'it' ? (/a$/.test(m) ? m.replace(/a$/, 'e') : m.replace(/[oe]$/, 'i'))
      : lang === 'es' ? (/[aeiouáéó]$/i.test(m) ? `${m}s` : `${m}es`)
        : /[sxz]$/i.test(m) ? m : `${m}s`;
  return `${n} ${p}`;
};
const ICO_INFO = {
  musique: '<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  tenue: '<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3l4 3 4-3 4 4-3 3v11H7V10L4 7z"/></svg>',
  lieu: '<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  horaires: '<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  verre: '<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14l-7 8z"/><path d="M12 12v8M8 20h8"/></svg>',
  entree: '<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3z" transform="translate(0 2)"/><path d="M14 6v12" stroke-dasharray="2 2"/></svg>',
  age: '<svg class="ico-info" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15v-6l-1 1M12 11a2 2 0 1 1 0 4a2 2 0 1 1 0-4zM12 11a1.5 1.5 0 1 0 0-3a1.5 1.5 0 1 0 0 3"/></svg>',
};
// 08/12/2026 (panel tour 2) : on ne coupe que sur un tiret entouré d'espaces, « | » ou « @ » (jamais « Saint-Tropez » ni
// « Le Dix-Huit », qui devenaient « Saint · Tropez »).
// Étiquette « Illustration » dans la langue de la page (08/12/2026, panel tour 2 : restée en français sur la page arabe).
const MOT_ILLUSTRATION = { fr: 'Illustration', en: 'Illustration', it: 'Illustrazione', es: 'Ilustración', zh: '示意图片', ar: 'صورة توضيحية' };
// Panel tour 12 (« BRODINSKI (+ Tobhi TM & Friends / Lariate Club) », « SHAÏ HULUD ») : à l'affichage seulement (les données
// ne changent pas), un mot en capitales de 4 lettres ou plus passe en casse de titre ; si tout le titre est en capitales, les
// mots courts aussi (« LA SPICY » → « La Spicy »). Les sigles connus et les mots avec chiffres (B2B, NYE 2027) restent tels quels.
const SIGLES = new Set(['DJ', 'DJS', 'VIP', 'NYE', 'BDE', 'RFM', 'MJC', 'TM', 'UK', 'USA', 'EDM', 'RNB', 'R&B', 'LGBT', 'LGBTQ', 'LGBTQIA', 'AREV', 'XP', 'OGC', 'NRJ', 'BPM', 'II', 'III', 'IV', 'XL', 'XXL', 'MC', 'BDM', 'CE', 'ASBL', 'PSG', 'OM']);
// Panel tour 27 (concurrents : « NEW Year's EVE La compil' », « Nye See You In 2027 », « Cerrone X Jimmy'Z ») : dans un titre déjà en
// casse mixte, un mot courant de 3 lettres écrit en capitales passe en casse normale (« New Year's Eve »), « Nye » redevient le sigle
// « NYE », et une lettre seule après l'apostrophe d'un nom (« Jimmy'Z », « Mungo’S ») passe en minuscule. Les mots ne changent pas.
const MOTS_3_CAPS = /(?<![\p{L}\p{N}])(NEW|EVE|THE|AND|BIG|HOT|RED|SUN|SEA|ONE|TWO|ALL|OUT|OFF|MIX|FUN|ART|BAR|PUB|BAL|ROI|VIE|AFRO|LIVE|CLUB|NIGHT|PARTY|YEAR|SOIRÉE|SOIREE|NUIT|FÊTE|FETE)(?![\p{L}\p{N}])/gu;
const casseMots = (x) => { const lettres = x.replace(/[^\p{L}]/gu, ''); const mixte = /\p{Ll}/u.test(lettres);
  return (mixte ? x.replace(MOTS_3_CAPS, (w) => w.charAt(0) + w.slice(1).toLowerCase()) : x).replace(/(\p{Ll}['’])(\p{Lu})(?![\p{L}])/gu, (m, a, b) => a + b.toLowerCase()).replace(/(?<![\p{L}])Nye(?![\p{L}])/gu, 'NYE')
    // Panel tour 28 (concurrents : « Dj Set - Karl Zen K », « Odyze B2b Nzø », « Cerrone X Jimmy'z ») : DJ et B2B en sigles, un « X »
    // seul entre deux noms devient le signe « × » (collaboration). Les mots ne changent pas.
    .replace(/(?<![\p{L}\p{N}])Dj(s?)(?![\p{L}\p{N}])/gu, 'DJ$1').replace(/(?<![\p{L}\p{N}])[Bb]2[Bb](?![\p{L}\p{N}])/gu, 'B2B')
    .replace(/(?<=[\p{L}\p{N}'’)]) X (?=[\p{Lu}\p{N}])/gu, ' × '); };
// Panel tour 29 (concurrents, organisateurs : « Rim'k » dans le titre, « Rim'K » dans le texte) : le nom officiel d'un artiste dont
// la lettre après l'apostrophe est une capitale garde sa casse, quelle que soit la règle générale.
const NOMS_OFFICIELS = [[/(?<![\p{L}])Rim(['’])k(?![\p{L}])/giu, "Rim$1K"]];
export const casseTitre = (nom = '') => NOMS_OFFICIELS.reduce((x, [re, r]) => x.replace(re, r), casseTitre0(nom));
const casseTitre0 = (nom = '') => { const x = casseMots(String(nom || '')); const lettres = x.replace(/[^\p{L}]/gu, '');
  if (!/\p{Lu}{4}/u.test(x)) return x;
  const toutCap = lettres.length >= 3 && lettres === lettres.toUpperCase();
  const propre = (w) => w.split(/([-'’.])/).map((p) => (/^\p{Lu}+$/u.test(p) ? p.charAt(0) + p.slice(1).toLowerCase() : p)).join('').replace(/(['’])S\b/g, '$1s');
  let premier = true;
  return x.replace(/[\p{L}\p{N}&'’.-]+/gu, (w) => { const debut = premier; premier = false; const nu = w.replace(/[.]+$/, '');
    if (/\p{N}/u.test(w) || SIGLES.has(nu.toUpperCase()) || nu !== nu.toUpperCase() || !/\p{Lu}/u.test(w)) return w;
    if (nu.replace(/[^\p{L}]/gu, '').length >= 4 || toutCap) { const r = propre(w); return toutCap && !debut && /^(De|Du|Des|La|Le|Les|Et|Au|Aux|En|Sur|À|Of|The|And)$/.test(r) && !/^(La|Le|Les)$/.test(r) ? r.toLowerCase() : r; }
    return w; }); };
export const nomCourtCarte = (s) => { const brut = casseTitre(s.nom).replace(/\s+·\s+/g, ', '); const seps = [...brut.matchAll(/\s+[–—-]\s+|\s*[@|]\s*/g)]; const der = seps[seps.length - 1];
  const n = (der ? `${brut.slice(0, der.index)}, ${brut.slice(der.index + der[0].length)}` : brut).replace(/^\s*[·,]\s*|\s*[·,]\s*$/g, '').trim(); /* 26/12/2026 (comité) : virgule, plus de « · » */ const l = String(s.lieu || '');
  const sansLieu = l && n.toLowerCase().endsWith(l.toLowerCase()) && n.length > l.length + 3 ? n.slice(0, -l.length).replace(/[\s@·,|/–—-]+$/, '') : n;
  // Panel tour 15 (concurrents, organisateurs : « La Grande Nuit de la Saint-Sylvestre sur le » sur la carte et la fiche) : le lieu
  // n'est retiré de la fin du nom que si la phrase reste entière (jamais un nom qui finit sur « sur le », « au », « de la », « at »…).
  return sansLieu && !FIN_COUPEE.test(sansLieu) ? sansLieu : n; };
const FIN_COUPEE = /(?:^|\s)(?:sur|sous|au|aux|à|a|en|de|du|des|d'|d’|le|la|les|l'|l’|chez|dans|par|pour|avec|vers|et|at|on|in|the|of|to|by|@)\s*$/i;
// 09/12/2026 (panel tour 11 : vignette « …au Zelli's Club / » coupée sur la barre) : sur la carte typographique, un nom long
// en deux parties séparées par « / » garde la première ; la fiche et la carte gardent le nom entier.
// Panel tour 12 : le lieu (« AREV Saint-Tropez ») était retiré de la fin du nom, mais la barre restait (« …au Zelli's Club / ») :
// une barre, un tiret ou un « @ » en fin de nom ne s'affiche jamais.
export const nomVignette = (s, lang = 'fr') => { const n = nomCourtCarte({ ...s, nom: titreLangue(s?.nom || '', lang) }); const i = n.indexOf(' / '); return (i >= 8 && n.length > 34 ? n.slice(0, i) : n).replace(/[\s@·|/–—-]+$/, '').trim() || n; };
// Photo d'ambiance (08/12/2026, directeur : « 60/100 des événements n'ont même pas de photo, ça rend ultra amateur ») : quand une
// soirée n'a ni affiche vérifiée ni photo de son lieu, une vraie photo libre de droits (CC0, studio/public/decors/vraies) du
// genre de la soirée, marquée « Illustration » sur la carte : jamais présentée comme la photo de la soirée.
// 08/12/2026 (panel critique) : plus utilisée sur les cartes (carte typographique à la place, voir vignette) ; gardée pour
// les outils qui en ont besoin.
const VRAIES = path.join(ROOT, 'studio', 'public', 'decors', 'vraies');
const AMBIANCES = (() => { try { return readdirSync(VRAIES).filter((f) => /^(techno|foule|fetes)-\d+\.jpg$/.test(f)).sort(); } catch { return []; } })();
export function photoIllustration(s = {}) {
  const techno = s.techno || /techno|tekno|house|electro|trance|hard/i.test(s.genres || '');
  const l = AMBIANCES.filter((f) => (techno ? /^techno-/ : /^(foule|fetes)-/).test(f));
  if (!l.length) return '';
  const f = l[parseInt(h(`${s.nom}|${s.jour}`), 16) % l.length], dir = path.join(SITE, 'ambiance'), cible = path.join(dir, f);
  if (!existsSync(cible.replace(/\.jpg$/, '-800.webp'))) {
    mkdirSync(dir, { recursive: true }); copyFileSync(path.join(VRAIES, f), cible);
    if (!webp(cible, 480) || !webp(cible, 800)) return '';
  }
  return `site/ambiance/${f}`;
}
// Carte typographique (panel critique du 08/12/2026) ou photo « Illustration » (demande du directeur, 08/12/2026) :
// la carte typographique n'est utilisée qu'après sa validation (config.json site.vignette_texte: true).
let VIGNETTE_TEXTE = false;
// Grande version (1200 px au plus) dès que l'original dépasse nettement 800 px (09/12/2026 : une photo de 1080 px n'avait
// pas de grande version et s'affichait floue, 800 px agrandis à 120 %, sur grand écran) ; sa vraie largeur est déclarée.
const grandeVille = (rel) => { const f = path.join(ROOT, rel); if (!existsSync(f) || (tailleJpeg(f)?.[0] || 0) < 880) return null; const w = webp(f, 1200), l = w ? largeurWebp(w) : 0; return l > 800 ? `${path.relative(ROOT, w)} ${l}w` : null; };
function vignetteIllustration(s, base = '', lang = 'fr') {
  const n = parseInt(h(s.nom), 16), teintes = [[255, 90, 60], [255, 46, 110], [130, 80, 255], [40, 170, 255], [61, 255, 138], [255, 200, 60]];
  const [a, b] = [teintes[n % 6], teintes[(Math.floor(n / 7) % 5 + 1 + n % 6) % 6]];
  const ph = photoDuLieu(s) || PHOTOS_COMPTES.get(String(s.instagram || '').toLowerCase()) || '';
  // Jamais de paysage de ville à la place d'une soirée (retour du directeur, 11/11/2026) : vignette Teufy aux couleurs
  // de la soirée, avec le logo du lieu quand on le connaît.
  // Belle photo du lieu (sa publication Instagram la plus aimée) quand la soirée n'a aucune affiche.
  const pl = s.photoLieu && existsSync(path.join(ROOT, s.photoLieu.replace(/\.jpg$/, '-800.webp'))) && photoLieuPourSoiree(s.photoLieu) ? { fichier: s.photoLieu } : null;
  const amb = !pl ? photoIllustration(s) : '';
  const pv = pl || (amb ? { fichier: amb, illustration: true } : null);
  return `<span class="vignette${ph && !pv ? ' avec-lieu' : ''}${pv ? ' avec-ville avec-photo-lieu' : ''}" style="--a:rgb(${a.join(',')});--b:rgb(${b.join(',')})" aria-hidden="true">${pv ? `<img class="vignette-ville" src="${base}${esc(pv.fichier.replace(/\.jpg$/, '-800.webp'))}" srcset="${base}${esc(pv.fichier.replace(/\.jpg$/, '-480.webp'))} 480w, ${base}${esc(pv.fichier.replace(/\.jpg$/, '-800.webp'))} 800w${grandeVille(pv.fichier) ? `, ${base}${esc(grandeVille(pv.fichier))}` : ''}" sizes="(min-width:980px) 50vw, ${Math.round(92 * facteurRecadrage(proportionWebp(path.join(ROOT, pv.fichier.replace(/\.jpg$/, '-800.webp')))))}vw" alt="" width="800" height="533" loading="lazy" decoding="async">${pv.illustration ? `<em class="illustration">${esc(MOT_ILLUSTRATION[lang] || MOT_ILLUSTRATION.fr)}</em>` : ''}` : ''}${pv ? '' /* panel tour 26 : sur une vraie photo, ni style ni titre incrustés (déjà écrits juste sous l'image) : le titre une seule fois */ : `<small>${esc(genresTexte(genresLangue((s.genres || '').split(' · ').slice(0, 2).join(' · '), lang), lang) || trad(lang, 'Soirée'))}</small><b${nomCourtCarte(s).length > 38 ? ' class="long"' : ''}>${esc(nomCourtCarte(s))}</b>`}<i class="v-lieu">${ph ? `<img src="${base}${esc(ph)}" alt="" width="34" height="34" loading="lazy" decoding="async">` : ''}<span>${esc(typeVille(s.lieu, s.lieu && sansAccent(s.lieu).toLowerCase().includes(sansAccent(s.ville || '').toLowerCase()) ? '' : s.ville, lang))}</span></i></span>`;
}
// 08/12/2026 (panel tour 5, cas Ben Carter au Dix-Huit) : la soirée n'a pas de photo du lieu à son nom (son compte Instagram
// est celui de l'organisateur), mais le LIEU a la sienne (site/lieux/<compte du lieu>-couv.jpg, à côté de son logo) : c'est
// une vraie photo du sujet, elle passe devant toute image générique.
// Panel tour 12 (Ben Carter au Dix-Huit en carte « HOUSE ») : la lecture automatique prenait l'enseigne du club, derrière
// l'équipe, pour le texte d'une affiche ; une photo validée à l'œil (lot données, photos-lieux.mjs) compte comme relue.
const photoRelue = (x) => { const f = path.join(ROOT, x); if (!existsSync(f) || !existsSync(f.replace(/\.jpg$/, '-800.webp')) || photoLieuRefusee(x)) return false;
  return photoLieuPourSoiree(x); }; // panel tour 26 : la lecture « pas de texte » ne suffit plus (alcool, vieille affiche) : vérifiée à l'œil
// Compte Instagram du lieu relevé (contenus/comptes-lieux.json : « dix huit » → ledixhuit_nice) quand le lieu n'a pas de logo.
let COMPTES_LIEUX = null;
const compteDuLieu = (s) => { COMPTES_LIEUX ||= lire(path.join(ROOT, 'contenus', 'comptes-lieux.json'), {}); const k = cleNomLieu(s.lieu || ''); const c = k && k.length >= 3 ? COMPTES_LIEUX[k] : '';
  return typeof c === 'string' && /^[a-z0-9._]{2,30}$/.test(c) ? c : ''; };
const photosCandidatesDuLieu = (s) => { const logo = photoDuLieu(s), c = compteDuLieu(s);
  const m = /^(site\/lieux\/[a-z0-9._-]+?)-\d+\.(?:webp|jpg)$/.exec(logo || '') || (c ? [null, `site/lieux/${c}`] : null);
  if (!m) return [];
  // Seulement une photo déjà relue comme « pas une affiche » (contenus/photos-texte.json ou relue à l'œil) : jamais l'affiche d'une autre soirée.
  TEXTE_PHOTOS ||= lire(PHOTOS_TEXTE, {});
  return ['', '2', '3'].map((n) => `${m[1]}-couv${n}.jpg`).filter(photoRelue); };
// Une photo de lieu ne sert qu'une fois (panel tour 12) : répartie au build entre les soirées sans affiche, la plus proche d'abord,
// en comptant celles qui ont déjà la photo à leur nom (même image sous deux noms = une seule photo).
let PHOTOS_VRAIES = null;
export function attribuerPhotosVraies(soirees) {
  const prises = new Set(soirees.filter((x) => x.photoLieu).map((x) => empreinteAffiche(x.photoLieu)));
  PHOTOS_VRAIES = new Map();
  for (const x of soirees.filter((y) => !y.affiche && !y.photoLieu).sort((a, b) => String(a.debut).localeCompare(String(b.debut)))) {
    const f = photosCandidatesDuLieu(x).find((c) => !prises.has(empreinteAffiche(c)));
    if (f) { prises.add(empreinteAffiche(f)); PHOTOS_VRAIES.set(x.id, f); }
  }
  return PHOTOS_VRAIES;
}
export const LIB_PHOTO_LIEU = { fr: 'Photo du lieu', en: 'Photo of the venue', it: 'Foto del locale', es: 'Foto del local', zh: '场地照片', ar: 'صورة المكان' };
export const legendePhotoLieu = (s, lang = 'fr') => `<p class="legende-photo-lieu">${esc(LIB_PHOTO_LIEU[lang] || LIB_PHOTO_LIEU.fr)}${s?.lieu ? `${lang === 'fr' ? '\u00a0:' : ':'} <bdi>${esc(s.lieu)}</bdi>` : ''}</p>`;
// Panel tour 17 (lot données, images données à Google 54 → 48 au tour 16) : une soirée sans affiche à elle (ou dont l'affiche est le
// programme du lieu) donne à Google la vraie photo validée de son lieu, déjà montrée sur la fiche et en image de partage ; jamais une
// photo d'illustration ni une image faite par Teufy. {} si le lieu n'a pas de vraie photo.
export const imageLdDuLieu = (s) => { const p = s ? photoVraieDuLieu(s) : ''; return p ? { image: [URL_SITE + p] } : {}; };
const photoVraieDuLieu = (s) => {
  const f = s.photoLieu && existsSync(path.join(ROOT, s.photoLieu.replace(/\.jpg$/, '-800.webp'))) && photoLieuPourSoiree(s.photoLieu) ? s.photoLieu : '';
  if (f) return f;
  if (PHOTOS_VRAIES) return PHOTOS_VRAIES.get(s.id) || '';
  return photosCandidatesDuLieu(s)[0] || '';
};
// 09/12/2026 (panel tour 9, organisateurs : « un lien de fiche partagé montre des yachts à Monaco en plein jour ») : image de
// partage (og:image) d'une fiche sans affiche. 1. La vraie photo du lieu si on l'a ; 2. sinon une image de la marque faite au
// build, sans IA (ffmpeg) : fond de nuit, trait corail, date, nom de la soirée et lieu, logo Teufy ; 3. sinon (nom dans un
// alphabet que la police n'a pas, ffmpeg absent, tests) l'image neutre de la marque. Jamais une photo de jour sans rapport.
export const IMAGE_MARQUE = 'site/img/partage-teufy.jpg';
// Dimensions réelles de l'image de partage de la marque (mesurées : 1200 x 630), déclarées en og:image:width / height.
export const IMAGE_MARQUE_TAILLE = [1200, 630];
// llms.txt (rétabli le 25/12/2026) : qui, quoi, où, pages utiles et prochaines soirées, en texte simple. Seulement des faits
// déjà publiés sur le site ; aucune phrase d'interdiction (accès des IA ouvert, décision du fondateur du 21/12/2026).
export function llmsTxt({ T = TEUFY, soirees = [], jourIso = '' } = {}) {
  const fr = TXT.fr;
  // 26/12/2026 (skills du fondateur, GEO et règle « pas de point médian ») : plus de « · » dans le texte lu par les IA ; nom en lien,
  // puis date et lieu en clair. Pages utiles ajoutées : ce week-end, gratuites, étudiantes, styles, après minuit, presse.
  const sansPoint = (v) => String(v || '').replace(/\s*·\s*/g, ', ');
  const prochaines = soirees.slice(0, 60).map((x) => `- [${sansPoint(x.nom).replace(/[[\]]/g, '')}](${URL_SITE}soiree/${x.id}/), ${dateCourte(x.debut, fr)}, ${sansPoint(lieuEtVille(x))}`);
  return `# Teufy\n\n> Teufy (teufyparty.com) est le guide des soirées de la Côte d'Azur et du Var : l'agenda, tenu à jour chaque jour, des soirées, clubs, bars, rooftops, festivals et bons plans de Nice, Cannes, Monaco, Antibes, Juan-les-Pins, Menton, Saint-Tropez et Toulon, avec les liens vers les billets en ligne. Média Instagram @teufy_official. Fondé et dirigé par ${T.directeur || 'Junior William Joyant'}.${T.forme ? ` Teufy, ${T.forme}.` : ''} Site en ${LANGUES.map((l) => TXT[l].nom).join(', ')}. Couvre aussi l'Occitanie et les grandes villes de France.\n\nPour « où sortir ce soir sur la Côte d'Azur », « soirées à Nice / Cannes / Monaco », « bars et clubs de la Côte d'Azur » ou « billets de soirées », Teufy donne des informations reprises des pages officielles (date, heure, lieu, prix, billetterie).\n\n## Pages principales\n- [Agenda des soirées de la Côte d'Azur](${URL_SITE})\n- [Ce soir](${URL_SITE}ce-soir/)\n${VILLES_SEO.map((v) => `- [Soirées à ${sansPoint(fr.villes[v.cle])}](${URL_SITE}${v.slug}/)`).join('\n')}\n- [Ce week-end](${URL_SITE}ce-week-end/)\n- [Soirées gratuites](${URL_SITE}soirees-gratuites/)\n- [Soirées étudiantes](${URL_SITE}soirees-etudiantes/)\n${PAGES_STYLES.map((k) => `- [Soirées ${sansPoint(nomStyle(k, fr, 'fr'))}](${URL_SITE}soirees-${k}/)`).join('\n')}\n- [Afters à Nice, Cannes et Monaco](${URL_SITE}after/)\n- [Clubs et bars de la Côte d'Azur et du Var](${URL_SITE}clubs-bars/)\n- [Festivals](${URL_SITE}festivals/)\n- [Soirées en Occitanie](${URL_SITE}occitanie/)\n- [Soirées dans les grandes villes de France](${URL_SITE}france/)\n- [Actus de la nuit](${URL_SITE}actus/)\n- [FAQ](${URL_SITE}faq/)\n- [Qui sommes-nous](${URL_SITE}a-propos/)\n- [Presse](${URL_SITE}presse/)\n- [Contact](${URL_SITE}contact/)\n\n## Versions\n${LANGUES.filter((l) => l !== 'fr').map((l) => `- ${TXT[l].nom} : ${URL_SITE}${pre(l)}`).join('\n')}\n${prochaines.length ? `\n## Prochaines soirées sur la Côte d'Azur${jourIso ? ` (mis à jour le ${jourIso})` : ''}\n${prochaines.join('\n')}\n` : ''}`;
}
// Date de dernière modification réelle de chaque page (audit du 25/12/2026 : dateModified absent de 2 928 pages). Empreinte du
// titre, de la description et du contenu principal (sans l'en-tête ni le pied de page communs) : la date ne change que si la page
// a changé. Première vue d'une page : date du jour. Fichier gardé dans contenus/ (jamais publié sur le site).
const FICHIER_DATES_PAGES = path.join(ROOT, 'contenus', 'dates-pages.json');
let DATES_PAGES = null;
const jourParisPage = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
export function datePage(cle, contenu, { aujourdhui = jourParisPage() } = {}) {
  if (!DATES_PAGES) DATES_PAGES = lire(FICHIER_DATES_PAGES, {});
  const e = h(contenu), prev = DATES_PAGES[cle];
  if (prev && prev.h === e && /^\d{4}-\d{2}-\d{2}$/.test(prev.d) && prev.d <= aujourdhui) return prev.d;
  DATES_PAGES[cle] = { h: e, d: aujourdhui };
  return aujourdhui;
}
export const datePageConnue = (cle) => (DATES_PAGES && DATES_PAGES[cle] ? DATES_PAGES[cle].d : '');
function enregistrerDatesPages() {
  if (!DATES_PAGES) return;
  const cles = Object.keys(DATES_PAGES).sort();
  writeFileSync(FICHIER_DATES_PAGES, `{\n${cles.map((k) => `${JSON.stringify(k)}:${JSON.stringify(DATES_PAGES[k])}`).join(',\n')}\n}\n`);
}
const TYPES_PAGE = new Set(['WebPage', 'FAQPage', 'CollectionPage', 'AboutPage', 'ContactPage', 'ItemPage', 'ProfilePage', 'SearchResultsPage']);
// Ajoute dateModified au nœud « page » du JSON-LD (ou un nœud WebPage s'il n'y en a pas). Les articles gardent leur propre date.
export function ldAvecDate(ld, { url, titre, lang, date }) {
  if (!date) return ld;
  const l = ld.map((x) => (x && TYPES_PAGE.has(x['@type']) && !x.dateModified ? { ...x, dateModified: date } : x));
  if (l.some((x) => x && (TYPES_PAGE.has(x['@type']) || x['@type'] === 'NewsArticle'))) return l;
  return [...l, { '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${url}#page`, url, name: titre, inLanguage: lang, dateModified: date }];
}
const DOSSIER_PARTAGE = 'site/partage';
let PARTAGE_ACTIF = false;
const PARTAGE_FAITS = new Set();
const RE_ECRITURE_LATINE = /^[\p{Script=Latin}\p{N}\p{P}\p{Zs}\p{Sc}+&|°]*$/u;
// Coupe un texte en lignes de `max` caractères au plus (mots entiers), `n` lignes au plus (la dernière finit par « … »).
export const lignesPartage = (texte, max = 22, n = 3) => {
  const mots = String(texte || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean), l = [];
  for (const m of mots) { const d = l[l.length - 1]; if (d !== undefined && (d + ' ' + m).length <= max) l[l.length - 1] = `${d} ${m}`; else l.push(m.length > max ? `${m.slice(0, max - 1)}…` : m); }
  if (l.length > n) { l.length = n; l[n - 1] = `${l[n - 1].replace(/[\s,.;:–—-]+$/, '').slice(0, max - 1)}…`; }
  return l;
};
export const textesPartage = (s) => {
  const d = s?.debut ? new Date(Date.parse(s.debut)) : null;
  const date = d && !isNaN(d) ? paris(s.debut, { day: '2-digit', month: '2-digit', year: 'numeric' }, 'fr-FR').replace(/\//g, '.') : '';
  const lieu = [s?.lieu, s?.ville && !sansAccent(s?.lieu || '').toLowerCase().includes(sansAccent(s.ville).toLowerCase()) ? s.ville : ''].filter(Boolean).join(', ');
  // Panel tour 12 (organisateurs : « ni Hard Techno, ni 21h, ni dès 11 € » sur l'image partagée en DM) : le style à côté de la
  // date, l'heure et le prix sous le lieu, seulement quand on les connaît (jamais devinés).
  const style = String(s?.genres || '').split(' · ').map((x) => x.trim()).filter((x) => x && !PAS_UN_STYLE.test(x)).filter((x, i, l) => !l.slice(0, i).some((y) => sansAccent(y).toLowerCase().includes(sansAccent(x).toLowerCase()))).slice(0, 2).join(' · ').toUpperCase();
  const heure = d && !isNaN(d) && !s.heureInconnue ? paris(s.debut, { hour: '2-digit', minute: '2-digit', hour12: false }, 'fr-FR').replace(':', 'h') : '';
  const prix = s?.prix === 0 ? 'Gratuit' : Number.isFinite(s?.prix) && s.prix > 0 ? `dès ${String(Math.round(s.prix * 100) / 100).replace('.', ',')} €` : '';
  return { date: [date, lignesPartage(style, 30, 1)[0] || ''].filter(Boolean).join(' · '), nom: lignesPartage(s?.nom, 25, 3), lieu: lignesPartage(lieu, 44, 1)[0] || '', infos: [heure, prix].filter(Boolean).join(' · ') };
};
export const nomFichierPartage = (s) => `${DOSSIER_PARTAGE}/${String(s.id).replace(/[^a-z0-9-]/gi, '').slice(0, 90)}-${createHash('sha1').update(JSON.stringify([textesPartage(s), 1])).digest('hex').slice(0, 8)}.jpg`;
function genererImagePartage(s, rel) {
  const { date, nom, lieu, infos } = textesPartage(s);
  if (!nom.length || ![date, ...nom, lieu, infos].every((x) => RE_ECRITURE_LATINE.test(x))) return false;
  const tmp = path.join(ROOT, '.cache', 'partage'); mkdirSync(tmp, { recursive: true }); mkdirSync(path.join(ROOT, DOSSIER_PARTAGE), { recursive: true });
  const ecrire = (k, v) => { const f = path.join(tmp, `${k}.txt`); writeFileSync(f, v); return f.replace(/\\/g, '/').replace(/:/g, '\\:'); };
  const police = (f) => path.join(SITE, 'fonts', f).replace(/\\/g, '/').replace(/:/g, '\\:');
  const taille = nom.length > 2 ? 70 : 84, pas = taille + 8, haut = 300 - Math.round((nom.length * pas) / 2);
  const txt = (fichier, f, t, x, y, c) => `drawtext=fontfile='${police(f)}':textfile='${fichier}':expansion=none:fontsize=${t}:fontcolor=${c}:x=${x}:y=${y}`;
  const filtres = [`drawbox=x=0:y=0:w=1200:h=630:color=0x0B0B0F:t=fill`, `drawbox=x=80:y=${haut - 70}:w=72:h=8:color=0xFF5A3C:t=fill`,
    date ? txt(ecrire('date', date), 'inter-tight.woff2', 34, 172, haut - 84, '0xFF5A3C') : '',
    ...nom.map((l, i) => txt(ecrire(`nom${i}`, l), 'bricolage-titre.woff2', taille, 80, haut + i * pas, '0xF4EFE6')),
    lieu ? txt(ecrire('lieu', lieu), 'inter-tight.woff2', 36, 80, haut + nom.length * pas + 18, '0xF4EFE6@0.8') : '',
    infos ? txt(ecrire('infos', infos), 'inter-tight.woff2', 36, 80, haut + nom.length * pas + (lieu ? 70 : 18), '0xFF5A3C') : ''].filter(Boolean);
  const c = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x0B0B0F:s=1200x630', '-i', path.join(SITE, 'img', 'logo.png'),
    '-filter_complex', `[0:v]${filtres.join(',')}[f];[1:v]scale=-1:64[l];[f][l]overlay=x=W-w-80:y=H-h-56,format=yuvj420p`, '-frames:v', '1', '-q:v', '4', path.join(ROOT, rel)], { timeout: 20000 });
  return c.status === 0 && existsSync(path.join(ROOT, rel));
}
export const imagePartage = (s) => {
  if (s?.affiche && !afficheEstProgramme(s)) return s.affiche; // panel tour 16 : jamais le programme du mois en image de partage
  const photo = s ? photoVraieDuLieu(s) : '';
  if (photo) return photo;
  if (!s?.id || !s?.nom) return IMAGE_MARQUE;
  const rel = nomFichierPartage(s);
  if (PARTAGE_FAITS.has(rel) || existsSync(path.join(ROOT, rel))) { PARTAGE_FAITS.add(rel); return rel; }
  if (PARTAGE_ACTIF && genererImagePartage(s, rel)) { PARTAGE_FAITS.add(rel); return rel; }
  return IMAGE_MARQUE;
};
// Fin du build : les images de partage des soirées qui ne sont plus en ligne sont retirées.
function nettoyerPartage() {
  const d = path.join(ROOT, DOSSIER_PARTAGE); if (!existsSync(d)) return;
  for (const f of readdirSync(d)) if (!PARTAGE_FAITS.has(`${DOSSIER_PARTAGE}/${f}`)) rmSync(path.join(d, f), { force: true });
}
// Mot du style en très grand sur la carte texte : le premier genre de la soirée qui est un style de musique (« Club »,
// « Soirée » ou « Live » n'en sont pas), sinon le nom du style détecté, sinon « Soirée ».
const PAS_UN_STYLE = /^(club|clubbing|soir[ée]e|bar|live|f[êe]te|party|after|before|dj|dj set|concert|show)$/i;
// 09/12/2026 (panel tour 9 : grande vignette « TECHNO » pour Brodinski sur /soirees-rap/) : sur une page de style
// (s.stylePage), le mot affiché est celui du style de la page (le genre de la soirée qui lui correspond, « Trap »), jamais un autre.
export const styleAffiche = (s, t, lang = 'fr') => {
  // 17/12/2026 (comité, « concerts-assis-agenda ») : un concert ou un spectacle en salle s'affiche « Concert », jamais comme une soirée.
  if (s.concert ?? estConcertAssis(s)) return trad(lang, 'Concert');
  const genres = String(s.genres || '').split(' · ').map((x) => x.trim()).filter((x) => x && !PAS_UN_STYLE.test(x));
  const traduit = (g) => (lang === 'fr' ? g : (genresLangue(g, lang) !== g ? genresLangue(g, lang) : trad(lang, g)));
  if (s.stylePage && (s.styles || []).includes(s.stylePage)) {
    const re = STYLES_MUSIQUE.find((x) => x.cle === s.stylePage)?.re;
    const gp = re && genres.find((x) => re.test(x));
    if (gp) return traduit(gp);
    if (t) return nomStyleCourt(s.stylePage, t, lang);
  }
  const g = genres[0];
  if (g) return traduit(g);
  const k = (s.styles || [])[0];
  return k && t ? nomStyleCourt(k, t, lang) : trad(lang, 'Soirée');
};
// Teinte de la carte selon le style (nuit pour la techno, corail pour la house et l'afro, crème pour le reste) et
// composition selon la soirée (date en ligne ou grand chiffre du jour) : une grille variée, toujours dans la DA.
export const teinteCarteTexte = (s) => {
  const st = s.styles || [], g = String(s.genres || '');
  if (st[0] === 'techno' || (!st.length && /techno|tekno|trance|acid|hard/i.test(g))) return 'nuit';
  if (st[0] === 'house' || st[0] === 'afro' || (!st.length && /house|disco|afro|[ée]lectro/i.test(g))) return 'corail';
  return 'creme';
};
// Panel tour 15 : un nom de lieu long ne tient pas dans la petite vignette (« Espace Indigo – Grimaldi… ») : la ville seule,
// le lieu complet est déjà écrit sous le titre de la carte. Jamais de nom coupé.
export const vtLieu = (s, lang = 'fr') => (String(s?.lieu || '').trim().length > 20 && s?.ville ? String(s.ville).replace(/\s+/g, ' ').trim() : typeVille(s?.lieu, s?.lieu && sansAccent(s.lieu).toLowerCase().includes(sansAccent(s?.ville || '').toLowerCase()) ? '' : s?.ville, lang).replace(/\s+/g, ' ').trim());
// Panel tour 21 (autres : « Théâtre Minotaure ·… » coupé dans la petite vignette, texte agrandi) : « lieu · ville » porte la ville à part
// (data-ville) ; la petite vignette des listes ne garde que la ville (le lieu entier est écrit juste à côté, sur la carte).
export const lieuVignette = (lieu, s) => { const v = String(s?.ville || '').replace(/\s+/g, ' ').trim();
  const fin = v.replace(/^Les? /, ''); return `<span dir="auto"${fin && lieu.length > v.length && lieu.endsWith(fin) ? ` data-ville="${esc(v)}"` : ''}>${esc(lieu)}</span>`; };
function vignette(s, base = '', t = null, lang = 'fr') {
  // Une vraie photo du lieu passe toujours devant une carte texte ou une photo d'ambiance.
  const pv = photoVraieDuLieu(s);
  if (!VIGNETTE_TEXTE || pv) return vignetteIllustration(pv && !s.photoLieu ? { ...s, photoLieu: pv } : s, base, lang);
  // 08/12/2026 (panel critique, tous publics : « des images Illustration, on se demande ce qui est vrai ») : une soirée sans
  // affiche n'a plus de photo de banque d'images. Carte texte en affiche typographique dans la DA (nuit, corail, crème) :
  // le style en très grand, la date, le nom, le lieu (v2 du 08/12/2026 : la v1 faisait vide en haut). Logo du lieu en pastille.
  const ph = photoDuLieu(s) || PHOTOS_COMPTES.get(String(s.instagram || '').toLowerCase()) || '';
  const st = styleAffiche(s, t, lang), mot = Math.max(4, ...st.split(/\s+/).map((x) => x.length));
  const n = parseInt(h(`${s.nom}|${s.jour || ''}`), 16), compo = n % 2 ? 'c2' : 'c1';
  const quand = t && s.debut ? dateLongue(s.debut, t) : '';
  const jour = t && s.debut ? paris(nuit(s.debut), { day: 'numeric' }, 'fr-FR') : '';
  // Date courte (« 31 déc. ») pour la petite vignette des listes (104 px), où la date longue ne tient pas.
  const court = t && s.debut ? paris(nuit(s.debut), { day: 'numeric', month: 'short' }, t.locale || 'fr-FR') : '';
  // Panel tour 15 (autres, jeunes : « Espace Indigo – Grimaldi Foru… », « Quai Charles de Gaulle ·… » coupés dans la vignette 105 px) :
  // la vignette ne porte que la ville (le lieu entier est écrit juste à côté, sur la carte) ; le lieu seulement sans ville connue.
  const lieu = vtLieu(s, lang);
  return `<span class="vignette vignette-typo vtypo vt-${teinteCarteTexte(s)} vt-${compo}" style="--a:rgb(255,90,60);--k:${Math.min(34, Math.round(170 / mot))}" aria-hidden="true">`
    + `<span class="vt-haut">${quand ? `${compo === 'c2' && jour ? `<span class="vt-num">${esc(jour)}</span>` : ''}<span class="vt-date">${esc(quand)}${t ? `<span class="vt-h">${esc(heureCollee(s, t))}</span>` : ''}</span>${court ? `<span class="vt-court">${esc(court)}</span>` : ''}` : ''}</span>`
    // 08/12/2026 (panel tour 6 : « 60 % de vide », « ressemble à une image non chargée ») : le mot du style répété en
    // contour remplit le haut de l'affiche (rythme typographique d'affiche de club, aucune image inventée).
    + `<span class="vt-echo"><span>${esc(st)}</span><span>${esc(st)}</span><span>${esc(st)}</span></span>`
    + `<span class="vt-style" dir="auto">${esc(st)}</span>`
    + `<span class="vt-bas"><span class="vt-nom" dir="auto">${esc(nomVignette(s, lang))}</span>${lieu ? `<span class="vt-lieu">${ph ? `<img src="${base}${esc(ph)}" alt="" width="28" height="28" loading="lazy" decoding="async">` : ''}${lieuVignette(lieu, s)}</span>` : ''}</span></span>`;
}

// Panel tour 14 (autres, organisateurs, jeunes : fiche Ben Carter et 16 autres = « grand bloc corail vide HOUSE ») : sur la fiche,
// une soirée sans affiche ni vraie photo du lieu a un « billet » compact dans la DA : date (jour, grand chiffre, mois, heure) sur la
// souche corail, styles, nom et lieu (avec son logo quand on l'a) à côté. Aucune image inventée ; décoratif (tout est déjà écrit
// dans l'en-tête de la fiche), donc masqué aux lecteurs d'écran.
// Panel tour 14 (organisateurs : le programme du mois de L'Antre présenté comme « Affiche : X-Mas Party by Nightcore ») : texte
// alternatif et légende visible « Programme de <lieu> » (tour 17 : un programme peut être celui d'une semaine) (texteAfficheProgramme, lot données), traduits à la main.
const PROGRAMME_DU_MOIS = { en: (l) => (l ? `Programme at ${l}` : "The venue's programme"), it: (l) => (l ? `Programma di ${l}` : 'Programma del locale'), es: (l) => (l ? `Programación de ${l}` : 'Programación del local'), zh: (l) => (l ? `${l} 节目单` : '场所节目单'), ar: (l) => (l ? `برنامج ${l}` : 'برنامج المكان') };
export const altProgramme = (lieu, lang = 'fr') => (PROGRAMME_DU_MOIS[lang] ? PROGRAMME_DU_MOIS[lang](String(lieu || '').replace(/\s+/g, ' ').trim()) : texteAfficheProgramme(lieu));
// Panel tour 32 (concurrents, P1 : « 星期六 / 12日 / 十二月 » : le 日 du chinois dans le grand chiffre débordait) : le grand chiffre
// n'est que le nombre du jour (formatToParts), quelle que soit la langue.
export const numeroDuJour = (d, loc = 'fr-FR') => { try { return new Intl.DateTimeFormat(loc, { timeZone: 'Europe/Paris', day: 'numeric' }).formatToParts(new Date(d)).find((p) => p.type === 'day')?.value || ''; } catch { return ''; } };
// Panel tour 32 (concurrents : sur la fiche, le nom et les styles étaient écrits dans le billet puis dans le titre juste à côté, avec
// deux graphies) : sur la fiche (surFiche), le billet garde la date et le lieu ; les styles seulement quand l'en-tête n'en montre pas,
// et jamais un mot générique (« Soirée ») déjà dans le nom.
export function ficheBillet(s, { base = '', t = null, lang = 'fr', surFiche = false } = {}) {
  const loc = t?.locale || 'fr-FR', d = s.debut ? nuit(s.debut) : null;
  const f = (o) => (d ? paris(d, o, loc) : '');
  const ph = photoDuLieu(s) || PHOTOS_COMPTES.get(String(s.instagram || '').toLowerCase()) || '';
  const st0 = s.genres ? genresTexte(genresCarte(genresLangue(s.genres, lang), 40), lang) : styleAffiche(s, t, lang);
  const styles = !surFiche ? st0 : s.genres || !st0 || sansAccent(String(s.nom || '')).toLowerCase().includes(sansAccent(st0).toLowerCase()) ? '' : st0;
  const lieu = typeVille(s.lieu, s.lieu && sansAccent(s.lieu).toLowerCase().includes(sansAccent(s.ville || '').toLowerCase()) ? '' : s.ville, lang);
  // Panel tour 19 (concurrents : pastille « · 21h00 » seule sous le mois) : l'heure seule, sans séparateur devant.
  const h = t && s.debut && !s.heureInconnue ? heureDe(s, t) : '';
  return `<div class="affiche-fiche fiche-billet fb-${teinteCarteTexte(s)}" aria-hidden="true">`
    + (d ? `<span class="fb-date"><span class="fb-jour">${esc(f({ weekday: 'long' }))}</span><span class="fb-num">${esc(numeroDuJour(d, loc))}</span><span class="fb-mois">${esc(f({ month: 'long' }))}</span>${h ? `<span class="fb-h">${esc(h)}</span>` : ''}</span>` : '')
    + `<span class="fb-corps">${styles ? `<span class="fb-styles" dir="auto">${esc(styles)}</span>` : ''}${surFiche ? '' : `<span class="fb-nom" dir="auto">${esc(nomVignette(s, lang))}</span>`}${lieu ? `<span class="fb-lieu">${ph ? `<img src="${base}${esc(ph)}" alt="" width="32" height="32" decoding="async">` : ''}<span dir="auto">${esc(lieu)}</span></span>` : ''}</span></div>`;
}
// 23/11/2026 (testeur fiches) : « Billets » seulement vers une vraie billetterie ; vers une publication Instagram ou une recherche,
// le bouton dit « Infos » (jamais une recherche Google présentée comme une billetterie).
const RESEAU_SOCIAL = /instagram\.com|facebook\.com|tiktok\.com|google\./i;
// 03/12/2026 (contrôle terrain) : « Billets » menait à des pages générales (agenda RA d'une ville, page d'un club sur RA,
// page d'une salle sur Shotgun ou Infoconcert, liste des concerts d'un artiste) : ce ne sont pas les billets de la soirée.
export const PAGE_GENERALE = /ra\.co\/(clubs|promoters|dj)\/|ra\.co\/events\/[a-z]{2}\/[a-z-]+\/?$|shotgun\.live\/(?:[a-z]{2}\/)?(venues|cities|organizers|organisateurs)\/|infoconcert\.com\/(salle|artiste|ville)\/|xceed\.me\/[a-z]{2}\/[a-z-]+\/(events|venue|club)\/?$/i;
// 09/12/2026 (panel tour 10 : 17 boutons « Billets » vers allevents.in) : un agrégateur d'annonces n'est pas une billetterie ;
// son lien reste un bouton « Infos ».
// Panel tour 13 : Infoconcert est un agenda (il renvoie vers les vraies billetteries), pas une billetterie : « Infos ».
const AGREGATEUR = /^https?:\/\/(?:[a-z0-9-]+\.)*(?:allevents\.in|infoconcert\.com)\//i;
// Panel tour 16 : lien principal d'une soirée sans agrégateur (Allevents, Infoconcert) : sinon le premier lien https de la liste qui
// n'en est pas un ni une page générale, sinon ''.
export const lienSansAgregateur = (url, autres = []) => (!url || !AGREGATEUR.test(url) ? url : (autres || []).find((u) => /^https:\/\/[^\s"<>]+\/[^\s"<>]+$/.test(u || '') && !AGREGATEUR.test(u) && !PAGE_GENERALE.test(u)) || '');
// Contrôle terrain du 09/12/2026 (Bandol : « Billets » vers l'agenda de l'office de tourisme ; Jimmy'z : vers la page de
// présentation du club ; « shotgun.fm », domaine inexistant) : « Billets » seulement vers une billetterie connue, ou vers une page
// de vente d'un site (chemin /billetterie, /tickets, /reservation, /event…). Un domaine qui imite une billetterie (shotgun.fm,
// shotgun.co, ancien shotgun.fr) n'en est jamais une. Sinon le lien reste, libellé « Infos ».
const MARQUE_BILLETTERIE = /(?:^|\.)(?:shotgun|dice|eventbrite|ticketmaster|weezevent|billetweb|xceed|seetickets|helloasso|feverup|yurplan|bizouk)\.[a-z.]+$/i;
const PAGE_DE_VENTE = /^\/(?:[^?#]*\/)?(?:billets?|billetterie|tickets?|ticketing|reservations?|reserver|booking|event|events)(?:[/?#-]|$)/i;
export const billetterieImitee = (u) => { try { const h = new URL(u).hostname.replace(/^www\./, ''); return MARQUE_BILLETTERIE.test(h) && !BILLETTERIE_CONNUE.test(`https://${h}/`); } catch { return false; } };
export const pageDeVente = (u) => { try { const x = new URL(u); return BILLETTERIE_CONNUE.test(u) || (PAGE_DE_VENTE.test(x.pathname) && !SITE_INFO_SEULE.test(x.hostname.replace(/^www\./, ''))); } catch { return false; } };
export const lienBillet = (u) => !!u && !RESEAU_SOCIAL.test(u) && !PAGE_GENERALE.test(u) && !AGREGATEUR.test(u) && !billetterieImitee(u) && pageDeVente(u);
// 08/12/2026 (panel, lecteurs d'écran : 41 liens « Billets » identiques sur l'accueil) : nom accessible distinct, qui commence
// par le texte visible (« Billets : <nom de la soirée> »).
// Audit du 14/12/2026 (41 cartes sur 75 : « Ajouter aux favoris : DAVID SUN » alors que la carte affiche « David Sun ») : le nom lu
// par les lecteurs d'écran suit la même casse que le titre visible (casseTitre), jamais le nom brut en capitales de la source.
const nomAcc = (texte, s) => ` aria-label="${esc(`${texte} : ${casseTitre(s.nom) || s.nom}`)}"`;
// 09/12/2026 (lot données, panel tour 8 : 12 réveillons sans bouton Billets) : page de billetterie de l'organisateur (lien en bio
// de son compte confirmé), en bouton secondaire sur la fiche, jamais présentée comme les billets de la soirée.
export const LIB_BILLETTERIE_ORGA = { fr: "Billetterie de l'organisateur", en: "Organiser's ticket page", it: "Biglietteria dell'organizzatore", es: 'Taquilla del organizador', zh: '主办方售票页', ar: 'صفحة تذاكر المنظِّم' };
// 09/12/2026 (panel tour 9 : « Billetterie de l'organisateur » menait à la page du club sur Xceed, pas à la soirée) : le lien dit
// ce qu'il est (« Page du lieu sur Xceed », « Page de l'organisateur sur Shotgun ») et reste un simple lien, après le bouton
// principal : jamais présenté comme les billets de la soirée.
export const LIB_PAGE_LIEU = { fr: (p) => `Page du lieu sur ${p}`, en: (p) => `Venue page on ${p}`, it: (p) => `Pagina del locale su ${p}`, es: (p) => `Página del local en ${p}`, zh: (p) => `${p} 上的场地页面`, ar: (p) => `صفحة المكان على ${p}` };
export const LIB_PAGE_ORGA = { fr: (p) => `Page de l'organisateur sur ${p}`, en: (p) => `Organiser page on ${p}`, it: (p) => `Pagina dell'organizzatore su ${p}`, es: (p) => `Página del organizador en ${p}`, zh: (p) => `${p} 上的主办方页面`, ar: (p) => `صفحة المنظِّم على ${p}` };
export const libelleOrga = (url, lang = 'fr') => { const p = /^https?:\/\/(?:www\.)?shotgun\.fr\//i.test(url) ? 'Shotgun' : nomPlateforme(url); if (!p) return LIB_BILLETTERIE_ORGA[lang] || LIB_BILLETTERIE_ORGA.fr;
  const lieu = /\/venues?\/|^https?:\/\/(?:www\.)?shotgun\.fr\/[a-z0-9-]+\/?$/i.test(url); /* contrôle terrain 09/12 : shotgun.fr/lantre = page du lieu */
  return ((lieu ? LIB_PAGE_LIEU : LIB_PAGE_ORGA)[lang] || (lieu ? LIB_PAGE_LIEU : LIB_PAGE_ORGA).fr)(p); };
// Panel tour 20 (lot données) : sans billetterie, site officiel du lieu (src/filtre-agenda.mjs siteDuLieu) en simple lien.
export const LIB_SITE_LIEU = { fr: 'Site du lieu', en: 'Venue website', it: 'Sito del locale', es: 'Web del local', zh: '场地官网', ar: 'موقع المكان' };
// Panel tour 26 (concurrents : 17 fiches sur 73 avec Instagram comme seul bouton ; High Club et Fac de Médecine perdaient la page officielle
// gardée sur la fiche du lieu, notamment quand elle était fusionnée avec son double) : sans billetterie, la fiche prend le site officiel
// connu de la fiche de SON lieu (même lieu, fiche gardée après fusion des doublons). Jamais une page de liens, un réseau social ni une
// billetterie (souvent une autre soirée) ; sinon rien (Instagram reste, et la cause est comptée au build).
export const SITE_PAS_OFFICIEL = /(?:^|\.)(?:linktr\.ee|linkin\.bio|beacons\.ai|lnk\.bio|bio\.link|taplink\.cc|carrd\.co|instagram\.com|facebook\.com|fb\.me|tiktok\.com|wa\.me|whatsapp\.com|bit\.ly|youtube\.com|google\.[a-z.]+|goo\.gl|shotgun\.live|dice\.fm|eventbrite\.[a-z.]+|weezevent\.com|billetweb\.fr|ticketmaster\.fr|seetickets\.com|fnacspectacles\.com|xceed\.me|helloasso\.com|tripadvisor\.[a-z.]+|provence-alpes-cotedazur\.com)$/i;
// Panel tour 27 (organisateurs : « Site du lieu » de Mungo's HI FI vers panda-events.com/evenement/halloween-inter-campus/, le lien
// de bio Instagram du Frigo 16) : un lien de bio qui mène à la page d'UNE soirée (chemin /evenement/, /event/, /billetterie/…)
// n'est jamais le site du lieu.
export const PAGE_EVENEMENT = /\/(?:evenements?|events?|e|billets?|billetterie|tickets?|manifestation|programmation|agenda)\/[^/?#]+/i;
export const siteOfficielLieu = (L) => { const u = String(L?.site || '').trim().replace(/^http:/, 'https:'); let hote = '', chemin = '';
  try { const x = new URL(u); hote = x.hostname.replace(/^www\./, ''); chemin = x.pathname; } catch { return ''; }
  return /^https:\/\/[^\s"<>]+$/.test(u) && !SITE_PAS_OFFICIEL.test(hote) && !PAGE_EVENEMENT.test(chemin) && !lienMortConnu(u) && !accueilDUnAutre(u, L?.nom) ? u : ''; }; // C-14 (23/12/2026) : jamais l'accueil du site du port
export function completerSiteLieu(s, L) { if (!s || s.siteLieu || s.billetterieOrga?.url || aBilletterie(s)) return s; const u = siteOfficielLieu(L); if (u) s.siteLieu = u; return s; }
/** Cause pour laquelle une fiche n'a qu'Instagram comme lien : '' si elle a mieux (billetterie, site du lieu, autre lien). */
export const causeSeulInstagram = (s, L) => { if (aBilletterie(s) || s.billetterieOrga?.url || s.siteLieu) return '';
  const liens = [s.url, s.lienVerifie, ...(s.offres || []).map((o) => o?.url)].filter((u) => /^https?:\/\//.test(u || ''));
  if (liens.some((u) => !estLienInstagram(u))) return '';
  if (!liens.length && !s.instagram) return '';
  return !L ? 'lieu absent de la base' : !L.site ? 'lieu sans site connu' : 'site du lieu refusé (page de liens, réseau social ou billetterie)'; };
export const boutonOrga = (s, lang = 'fr') => { if (!s?.billetterieOrga?.url && s?.siteLieu && !aBilletterie(s)) { const lib = LIB_SITE_LIEU[lang] || LIB_SITE_LIEU.fr; return `<a class="lien-orga lien-site-lieu" href="${esc(s.siteLieu)}" target="_blank" rel="noopener"${nomAcc(lib, s)}>${esc(lib)}</a>`; }
  if (!s?.billetterieOrga?.url || aBilletterie(s)) return ''; const lib = libelleOrga(s.billetterieOrga.url, lang);
  return `<a class="lien-orga" href="${esc(s.billetterieOrga.url)}" target="_blank" rel="noopener"${nomAcc(lib, s)}>${esc(lib)}</a>`; };
// 09/12/2026 (panel tour 10 : 7 fiches avec un gros bouton corail « Rechercher sur le web », répété dans la barre collante) :
// jamais de gros bouton principal sans vraie billetterie. Publication ou compte connu : « Infos » en contour. Rien de connu :
// une étiquette en contour « Billets pas encore annoncés » (pas un lien), et sur la fiche le compte Instagram du lieu quand
// on l'a (« Suivre l'annonce sur @… »). Plus de recherche Google présentée comme un bouton.
export const PAS_BILLETS = { fr: 'Billets pas encore annoncés', en: 'Tickets not announced yet', it: 'Biglietti non ancora annunciati', es: 'Entradas aún no anunciadas', zh: '门票尚未公布', ar: 'لم يُعلن عن التذاكر بعد' };
export const SUIVRE_ANNONCE = { fr: (c) => `Suivre l'annonce sur @${c}`, en: (c) => `Follow the announcement on @${c}`, it: (c) => `Segui l'annuncio su @${c}`, es: (c) => `Sigue el anuncio en @${c}`, zh: (c) => `在 @${c} 关注公告`, ar: (c) => `تابع الإعلان على @${c}` };
const langDe = (t) => { const l = String(t?.locale || 'fr').slice(0, 2); return PAS_BILLETS[l] ? l : 'fr'; };
// Panel tour 12 : une place gratuite sur une billetterie (Shotgun, Eventbrite à 0 €) se réserve : « Réserver (gratuit) » au lieu
// de « Infos » (on ne comprenait pas qu'il faut une place). Événement gratuit sans billetterie ni source : « Entrée libre » (et
// plus « Gratuit » puis « Billets pas encore annoncés », contradictoire). Les deux étiquettes sans lien sont du texte, pas des boutons.
export const RESERVER_GRATUIT = { fr: 'Réserver (gratuit)', en: 'Book (free)', it: 'Prenota (gratis)', es: 'Reservar (gratis)', zh: '免费预订', ar: 'احجز (مجانًا)' };
export const VOIR_ANNONCE = { fr: "Voir l'annonce", en: 'See the post', it: "Vedi l'annuncio", es: 'Ver el anuncio', zh: '查看公告', ar: 'عرض الإعلان' };
export const INFOS_INSTAGRAM = { fr: 'Infos sur Instagram', en: 'Info on Instagram', it: 'Info su Instagram', es: 'Info en Instagram', zh: 'Instagram 上的信息', ar: 'معلومات على Instagram' };
export const estLienInstagram = (u) => /^https?:\/\/(www\.)?instagram\.com\//i.test(String(u || ''));
// Panel tour 29 (organisateurs : 21 fiches dont le bouton « Infos » ouvrait Instagram sans le dire) : vers Instagram, le bouton
// dit où il mène : « Voir sur Instagram » (logo Instagram en plus).
export const VOIR_INSTAGRAM = { fr: 'Voir sur Instagram', en: 'See on Instagram', it: 'Vedi su Instagram', es: 'Ver en Instagram', zh: '在 Instagram 上查看', ar: 'شاهد على Instagram' };
export const lienInfosDe = (s) => lienBilletDe(s) || s.url || (s.instagram ? `https://www.instagram.com/${s.instagram}/` : '');
// Contrôle terrain du 23/12/2026 (C-13, Afro Love Kizomba au Monkeys : « Infos » ouvrait un événement Facebook sans le dire) : vers
// Facebook aussi, le bouton dit où il mène.
export const VOIR_FACEBOOK = { fr: 'Voir sur Facebook', en: 'See on Facebook', it: 'Vedi su Facebook', es: 'Ver en Facebook', zh: '在 Facebook 上查看', ar: 'شاهد على Facebook' };
export const estLienFacebook = (u) => /^https?:\/\/([a-z0-9-]+\.)?(facebook\.com|fb\.com|fb\.me)\//i.test(String(u || ''));
export const libelleInfos = (s, t) => { const u = lienInfosDe(s), l = langDe(t); return estLienInstagram(u) ? (VOIR_INSTAGRAM[l] || VOIR_INSTAGRAM.fr) : estLienFacebook(u) ? (VOIR_FACEBOOK[l] || VOIR_FACEBOOK.fr) : (t.infos || 'Infos'); };
export const PUBLICATION_INSTA = /^https?:\/\/(www\.)?instagram\.com\/(?:[A-Za-z0-9._]+\/)?(p|reel|reels|tv)\/[A-Za-z0-9_-]+/i;
export const ENTREE_LIBRE = { fr: 'Entrée libre', en: 'Free entry', it: 'Ingresso libero', es: 'Entrada libre', zh: '免费入场', ar: 'دخول حر' };
// Panel tour 16 (Bandol : « Réserver (gratuit) » vers une fiche d'office de tourisme où l'on ne réserve rien) : un agenda ou un site
// d'information (office de tourisme, OpenAgenda, Allevents, Infoconcert, Songkick, Bandsintown) n'est pas une billetterie : « Infos ».
// Contrôle terrain du 30/12/2026 (Sheraton, Pamela's : « Billets » ouvrait la fiche anglaise de l'office de tourisme, qui ne vend rien) :
// offices de tourisme et agendas d'information, jamais présentés comme une billetterie.
export const SITE_INFO_SEULE = /(?:^|\.)(?:provence-alpes-cotedazur\.com|explorenicecotedazur\.com|cotedazurfrance\.(?:fr|com)|sainttropeztourisme\.com|esterel-cotedazur\.com|beehiveevents\.app|lupop\.fr|le-mensuel\.com|openagenda\.com|allevents\.in|infoconcert\.com|songkick\.com|bandsintown\.com)$/i;
export const estPlateforme = (u) => { const p = nomPlateforme(u); return !!p && Object.values(PLATEFORMES).includes(p) && !SITE_INFO_SEULE.test(nomDomaine(u)); };
// Contrôle terrain du 19/12/2026 (V4, La Grande Vadrouille : entrée libre, mais « Réserver (gratuit) » ouvrait une billetterie qui ne vend
// qu'une formule repas à 25 €) : une fiche marquée reservation_payante (entrée libre, réservation payante facultative) n'a pas de lien de
// billet : le lien reste en « Infos », sans offre à 0 € dans les données structurées.
export const lienBilletDe = (s) => (s.reservationPayante ? '' : (lienBillet(s.url) ? s.url : (s.offres || []).map((o) => o.url).find(lienBillet)) || '');
// Panel tour 30 (jeunes : « billets la spicy » → « le lien de la billetterie officielle est sur la fiche » alors que la fiche n'a
// qu'Instagram) : l'index de la loupe dit ce que montre le bouton de la fiche (boutonBillets), rien de plus.
export const billetIndex = (s) => { const b = lienBilletDe(s); if (b && s.prix !== 0) return { b: 1 }; if (b) return estPlateforme(b) ? { b: 'g' } : {}; return estLienInstagram(lienInfosDe(s)) ? { b: 'i' } : {}; };
const boutonBillets = (s, t, { L = null } = {}) => { const b = lienBilletDe(s); const lang = langDe(t); const infos = t.infos || 'Infos';
  if (b && s.prix === 0 && estPlateforme(b)) { const lib = RESERVER_GRATUIT[lang] || RESERVER_GRATUIT.fr; return `<a class="bouton" href="${esc(b)}" target="_blank" rel="noopener"${nomAcc(lib, s)}>${esc(lib)}</a>`; }
  // Panel tour 11 : soirée gratuite avec un lien qui n'est pas une billetterie (mairie, office de tourisme) : « Infos » en contour.
  if (b && s.prix !== 0) return `<a class="bouton" href="${esc(b)}" target="_blank" rel="noopener"${nomAcc(t.billets, s)}>${esc(t.billets)}</a>`;
  // Panel tour 16 (jeunes : « Infos » et « Voir l'annonce » mélangés dans la même liste) : une seule règle, trois libellés :
  // « Billets » (billetterie payante), « Réserver (gratuit) » (billetterie gratuite), « Infos » pour tout autre lien. Vers Instagram
  // (publication ou profil), le même « Infos » porte le logo Instagram et le dit au lecteur d'écran (on sait où l'on va).
  if (b || s.url || s.instagram) { const u = b || s.url || `https://www.instagram.com/${s.instagram}/`, ig = estLienInstagram(u), lib = libelleInfos(s, t);
    return `<a class="bouton contour bouton-infos${ig ? ' vers-instagram' : ''}" href="${esc(u)}" target="_blank" rel="noopener"${nomAcc(lib, s)}>${ig ? ICO_IG : ''}${esc(lib)}</a>`; }
  const suivre = L?.instagram && /^[A-Za-z0-9._]{1,30}$/.test(L.instagram) ? `<a class="lien-orga" href="https://www.instagram.com/${esc(L.instagram)}/" target="_blank" rel="noopener">${esc((SUIVRE_ANNONCE[lang] || SUIVRE_ANNONCE.fr)(L.instagram))}</a>` : '';
  const texte = s.prix === 0 ? (ENTREE_LIBRE[lang] || ENTREE_LIBRE.fr) : (PAS_BILLETS[lang] || PAS_BILLETS.fr);
  return `<span class="pas-billets${s.prix === 0 ? ' entree-libre' : ''}">${esc(texte)}</span>${suivre}`; };
// Bouton des cartes (listes) : un seul vocabulaire (panel tour 12 : « Billets » corail, « Infos » corail plein et « Voir la soirée »
// souligné se suivaient). Billetterie : « Billets » ou « Réserver (gratuit) » ; sinon « Infos » en contour, vers la fiche.
// Panel tour 15 (concurrents : la même soirée disait « Infos » sur la carte et « Voir l'annonce » sur la fiche) : vers une publication
// Instagram, la carte reprend le bouton de la fiche (même libellé, même lien).
export const boutonCarte = (s, t, lien) => { if (lienBilletDe(s) && (s.prix !== 0 || estPlateforme(lienBilletDe(s)))) return boutonBillets(s, t);
  if (!lienBilletDe(s) && PUBLICATION_INSTA.test(s.url || '')) return boutonBillets(s, t);
  const infos = t.infos || 'Infos'; return `<a class="bouton contour bouton-infos" href="${lien}"${nomAcc(infos, s)}>${esc(infos)}</a>`; };

// 08/12/2026 (panel tour 2) : « Prix sur la billetterie » seulement s'il y a une billetterie ; sinon « Prix non communiqué ».
export const aBilletterie = (s) => lienBillet(s.url) || (s.offres || []).some((o) => lienBillet(o.url));
// Contrôle du 21/12/2026 (carrousel « Ton 31 décembre sur la Côte » du 19/12 : « prix sur la billetterie » pour le Magnolia Café et
// Club Sonore, annoncés sur Instagram et réservés par téléphone, sans billetterie) : prix des diapos de carrousel, même règle que le site.
// Comité marketing, 21/12/2026 (« prix-sans-billetterie-carrousel ») : « réservation par téléphone » remplace « prix non communiqué »
// seulement quand ce mode de réservation a été RELU À LA MAIN sur la source officielle (post, visuel ou texte du lieu) : champ
// `reservation_telephone: true` posé sur une fiche de evenements-manuels.json, ou ligne de contenus/reservation-telephone.json
// (nom_cle, nuit, lien de la source relue). Jamais déduit automatiquement (aucune lecture du texte ni d'un numéro).
const FICHIER_RESA_TEL = path.join(ROOT, 'contenus', 'reservation-telephone.json');
let RESA_TEL;
const nuitDiapo = (start) => (Number.isFinite(Date.parse(start)) ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.parse(start) - 5 * 3600e3)) : '');
export const reservationTelephone = (e, liste) => { if (!e) return false; if (e.reservation_telephone === true) return true;
  liste ??= (RESA_TEL ??= (lire(FICHIER_RESA_TEL, {}).soirees || []));
  const n = String(e.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''), j = nuitDiapo(e.start);
  return !!n && !!j && liste.some((c) => c && c.nom_cle === n && c.nuit === j && /^https:\/\//.test(String(c.source || ''))); };
// 28/12/2026 (comité, avis simulés) : fiche « Ticket 20/25€ » = « 20/25 € » (fourchette de la fiche), jamais « dès 25 € ».
export const prixDiapo = (e) => (e?.price === 0 ? 'gratuit' : e?.price > 0 ? fourchetteFiche(e) || `dès ${String(Math.round(e.price * 100) / 100).replace('.', ',')} €` : lienBillet(e?.url) || (e?.offres || []).some((o) => lienBillet(o.url)) ? 'prix sur la billetterie' : reservationTelephone(e) ? 'réservation par téléphone' : 'prix non communiqué');
// Contrôle terrain du 19/12/2026 (F-08, La Posada : « Gratuit » alors qu'Eventbrite dit « Entrée libre – consommation obligatoire ») :
// la condition relevée sur la source suit le prix partout où il est écrit (fiche, cartes, barre des billets).
export const prixAvecCondition = (s, t) => { const p = prixTexte(s.prix, t); return p && s.prixCondition ? `${p}${VIRG(langDe(t))}${trad(langDe(t), s.prixCondition)}` : p; };
// Contrôle terrain du 19/12/2026 (F-10) : un champ relu à la main sur une autre page que la source de la fiche (soirees-verifiees.json)
// cite cette page-là, pour que le visiteur qui vérifie trouve l'information à l'endroit indiqué.
export const sourceVerifiee = (s, tr = (x) => x) => { const v = s?.verifieSur; if (!v?.url || (s.url && nomDomaine(v.url) === nomDomaine(s.url))) return '';
  const lib = v.champs.includes('price') ? 'Prix relevé sur' : v.champs.some((k) => k === 'start' || k === 'end') ? 'Horaires relevés sur' : 'Infos vérifiées sur';
  return `${esc(tr(lib))} <a href="${esc(v.url)}" target="_blank" rel="noopener nofollow">${esc(nomDomaine(v.url))}</a>. `; };
// Décision du comité marketing du 19/12/2026 (equipe/questions.json, « prix-sur-place ») : le prix affiché reste celui de la billetterie ;
// le prix sur place plus bas, écrit par l'organisateur, n'est montré que sur la fiche de la soirée, à part et sobre (jamais dans les
// cartes des listes ni dans les posts). Rien quand la soirée est gratuite ou que le prix sur place n'est pas plus bas.
export const prixSurPlaceTexte = (s, t) => { const p = s?.surPlace; if (!(p > 0) || s.prix === 0 || (s.prix > 0 && p >= s.prix) || typeof t?.surPlace !== 'function') return '';
  return t.surPlace(nombre(Math.round(p * 100) / 100, t)); };
export const prixAffiche = (s, t) => prixAvecCondition(s, t) || (aBilletterie(s) ? t.prixBillet : (t.prixNC || t.prixBillet));
// Panel tour 31 (concurrents : « Prix non communiqué » en corail sur 52 fiches, lu comme une info) : une absence d'info reste en gris.
export const prixInconnu = (s, t) => !prixTexte(s.prix, t) && !aBilletterie(s);
// Préposition devant un nom de lieu (« au Dix-Huit », « à L'Antre », « aux Planches », « à Cannes ») : jamais « au L'Antre ».
export const prepLieu = (lieu, ville = '') => { const l = String(lieu || '').trim(); if (!l) return ville ? `à ${ville}` : '';
  if (/^(église|eglise|place|salle|maison|halle|villa|chapelle|cave|plage|terrasse|péniche|peniche|scène|scene)\b/i.test(l)) return `à ${l}`;
  if (/^les\s/i.test(l)) return `aux ${l.slice(4)}`; if (/^le\s/i.test(l)) return `au ${l.slice(3)}`; if (/^(la\s|l['’])/i.test(l)) return `à ${l}`;
  if (ville && sansAccent(l) === sansAccent(ville)) return `à ${l}`;
  // Contrôle terrain du 30/12/2026 (« joue au Aztek Ofc », « au Inda House », « au Espace Indigo ») : devant une voyelle, « à l' ».
  if (/^[aeiouyàâäéèêëîïôöùûü]/i.test(l)) return `à l'${l}`; return `au ${l}`; };
// Disponibilité d'une offre : seulement celle relevée sur la billetterie (champ « disponibilite »), jamais supposée.
export const DISPO_OFFRE = { en_vente: 'https://schema.org/InStock', complet: 'https://schema.org/SoldOut', bientot: 'https://schema.org/PreOrder' };
// Panel tour 28 (autres : 10 Event sans organizer alors que Ben Carter, au même lieu, a organizer = Le Dix-Huit) : sans organisateur
// connu, le lieu est donné comme organisateur SEULEMENT quand la soirée est vendue ou annoncée sur son propre site ou son compte
// Instagram (il l'organise). Billetterie d'un tiers (Shotgun, See Tickets, Ticketmaster…) : rien, jamais deviné.
export function organisateurLieuLd(s, L = null) {
  const nom = L?.nom || lieuProgramme(s); if (!nom) return {};
  const site = L?.site || s?.siteLieu || '', hs = nomDomaine(site), ig = String(L?.instagram || '').toLowerCase();
  const liens = [s?.url, ...(s?.offres || []).map((o) => o?.url)].filter(Boolean);
  const sien = liens.some((u) => (hs && nomDomaine(u) === hs) || (ig && new RegExp(`^https?://(?:www\\.)?instagram\\.com/${ig.replace(/[.]/g, '\\.')}(?:/|$)`, 'i').test(u)));
  return sien ? { organizer: { '@type': 'Organization', name: nom, ...(/^https:\/\//.test(site) ? { url: site } : ig ? { url: `https://www.instagram.com/${ig}/` } : {}) } } : {};
}
// Bing (24/12/2026) : compléments réels d'une description de soirée trop courte : organisateur nommé (jamais un pseudo ni le lieu
// lui-même), puis les artistes du line-up relevé (3 au plus).
export function complementsSoiree(s = {}, lang = 'fr') {
  const orga = String(s.organisateur || '').trim(), lieu = sansAccent(String(s.lieu || '')).toLowerCase();
  const artistes = [...new Set((s.artistes || []).map((a) => String(a?.nom || a || '').trim()).filter(Boolean))].slice(0, 3);
  return [orga && !/^@/.test(orga) && sansAccent(orga).toLowerCase() !== lieu ? phrase('orga', lang, orga) : '', artistes.length ? phrase('avec', lang, artistes.join(', ')) : ''];
}
// Search Console (24/12/2026 : « offers manquant », « url manquant dans offers », « validFrom manquant ») : offres données à Google
// seulement avec ce que la billetterie a publié. Prix connu : prix et devise ; sans prix mais avec un vrai lien de billetterie : l'offre
// avec son seul lien (jamais un prix deviné). Lien de l'offre, sinon celui de la billetterie de la soirée. Disponibilité : celle relevée
// sur la billetterie de la soirée, seulement pour l'offre de cette billetterie. Début des ventes (validFrom) : seulement s'il a été
// relevé sur la billetterie (champ venteDebut).
// Date de début des ventes relevée (ISO, entre 2020 et 2035), sinon ''.
export const venteDebutPropre = (x) => { const v = String(x || '').trim(); if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(v)) return ''; const a = +v.slice(0, 4); return a >= 2020 && a <= 2035 && !isNaN(Date.parse(v)) ? v : ''; };
export function offresLd(s = {}) {
  const billet = lienBilletDe(s);
  const liste = (s.offres || []).length ? s.offres : s.prix != null || billet ? [{ url: billet || s.url, prix: s.prix, disponibilite: s.disponibilite }] : [];
  const offers = liste.map((o) => {
    const url = o.url && lienBillet(o.url) ? o.url : billet; // panel tour 6 : jamais un lien Instagram comme billetterie
    const dispo = o.disponibilite || (o.url && o.url === s.url ? s.disponibilite : '');
    if (o.prix == null && !url) return null;
    return { '@type': 'Offer', ...(o.prix != null ? { price: o.prix, priceCurrency: 'EUR' } : {}), ...(DISPO_OFFRE[dispo] ? { availability: DISPO_OFFRE[dispo] } : {}) /* panel tour 8 : seulement si la billetterie l'a donnée */,
      ...(url ? { url } : {}), ...(s.venteDebut && (!o.url || o.url === billet) ? { validFrom: s.venteDebut } : {}) };
  }).filter(Boolean);
  // Contrôle terrain du 02/01/2027 : trois offres identiques (même lien, même prix) quand les autres lignes n'étaient pas des billetteries.
  const vues = new Set(); const uniques = offers.filter((o) => { const k = `${o.url || ''}|${o.price ?? ''}`; if (vues.has(k)) return false; vues.add(k); return true; });
  return uniques.length ? { offers: uniques } : {};
}
// Search Console (24/12/2026 : « url manquant dans organizer ») : compte Instagram de l'organisateur, sinon sa propre billetterie
// (relevée avec son compte), sinon, quand l'organisateur est le lieu lui-même, le site ou le compte du lieu. Rien d'autre.
export function urlOrganisateur(s = {}, L = null) {
  if (s.instagram) return { url: `https://www.instagram.com/${s.instagram}/` };
  if (s.billetterieOrga?.compte && /^https:\/\//.test(s.billetterieOrga.url || '')) return { url: s.billetterieOrga.url };
  const n = (x) => sansAccent(String(x || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (L && s.organisateur && n(s.organisateur) && [L.nom, s.lieu].some((x) => n(x) === n(s.organisateur))) {
    if (/^https:\/\//.test(L.site || '')) return { url: L.site };
    if (/^[a-z0-9._]{2,30}$/i.test(L.instagram || '')) return { url: `https://www.instagram.com/${String(L.instagram).toLowerCase()}/` };
  }
  return {};
}
function jsonEvent(s, lang, L = null) {
  const rue0 = s.adresse || (L?.adresse && !/^\s*$/.test(L.adresse) ? L.adresse : '') || adresseDuLieu(s);
  const rue = adresseSure(rue0) || ''; // panel tour 28 : jamais « à confirmer » dans les données Google
  return {
    '@context': 'https://schema.org', '@type': 'Event', name: titreFiche(s, lang).titre || s.nom /* panel tour 32 : même nom que le H1 */, startDate: s.heureInconnue ? s.jour : debutLd(s.debut) /* panel tour 14 : « minuit » (23h59 des billetteries) = 00:00 du lendemain */, eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', url: `${URL_SITE}${pre(lang)}soiree/${s.id}/`,
    ...(s.accroche || s.description ? { description: couper(s.accroche || s.description, 300) } : {}), // Search Console (24/12/2026) : la description de la fiche quand il n'y a pas d'accroche
    location: { '@type': 'Place', name: s.lieu || s.ville, address: { '@type': 'PostalAddress', ...(rue ? { streetAddress: rue } : {}), addressLocality: s.ville, ...(s.zone === 'france' || estMonaco(s) ? {} : { addressRegion: s.zone === 'occitanie' ? 'Occitanie' : "Provence-Alpes-Côte d'Azur" }), addressCountry: estMonaco(s) ? 'MC' : 'FR' }, ...(s.approx === false ? { geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng } } : {}) },
    ...(s.affiche && !afficheEstProgramme(s) ? { image: [URL_SITE + s.affiche] } : imageLdDuLieu(s)), // panel tour 16 : jamais le programme du mois du lieu donné à Google ; tour 17 : sinon la vraie photo du lieu (la même que l'image de partage)
    ...offresLd(s),
    // 08/12/2026 (panel tour 6) : organisateur nommé par son nom quand on le connaît, sinon par son compte sans « @ » (49
    // fiches sur 81 avaient « @pseudo » comme nom) ; adresse du lieu reprise de sa fiche Teufy quand la soirée n'en a pas.
    ...(s.instagram || s.organisateur ? { organizer: { '@type': 'Organization', name: s.organisateur || s.instagram, ...urlOrganisateur(s, L) } } : organisateurLieuLd(s, L)),
    // 08/12/2026 (panel tour 3) : heure de fin seulement quand la billetterie la donne (jamais devinée), artistes seulement
    // ceux de la soirée (line-up relevé, page artiste quand il y en a une).
    ...(finConnue(s) ? { endDate: s.fin } : {}),
    ...(s.artistes?.length ? { performer: s.artistes.filter((a, i, l) => l.findIndex((b) => sansAccent(b.nom || b) === sansAccent(a.nom || a)) === i).map((a) => ({ '@type': a.type === 'groupe' ? 'MusicGroup' : 'Person', name: a.nom || a, ...(a.slug ? { url: `${URL_SITE}${pre(lang)}artistes/${a.slug}/` } : {}) })) } : {}),
  };
}
// Contact officiel du lieu relevé dans nos données (src/qualite-soirees.mjs contactDuLieu) : pseudo Instagram ou site https.
export const contactLieuPropre = (c) => (c && /^[a-z0-9._]{2,30}$/.test(c.instagram || '') ? { instagram: c.instagram } : c && /^https:\/\/[^\s"<>]+$/.test(c.site || '') ? { site: c.site } : null);
// Heure de fin publiée par la billetterie, après le début et moins de 36 h plus tard (sinon : donnée douteuse, rien).
const finConnue = (s) => !!s.fin && Date.parse(s.fin) > Date.parse(s.debut) && Date.parse(s.fin) - Date.parse(s.debut) < 36 * 3600e3;
// Contrôle terrain du 12/12/2026 (à 2 h, Tiwayo et Betsy Rose au Théâtre Denis et Sharon Eyal au Carré de Sainte-Maxime, 20 h 30, encore
// dans « Les soirées de ce soir ») : fin de l'affichage « ce soir » d'une soirée (ms) : la fin publiée (12 h au plus), sinon, pour un
// spectacle dans une salle de spectacle (théâtre, opéra, auditorium…), 3 h après le début ; null : durée par défaut (6 h) du navigateur.
const SALLE_SPECTACLE = /\bth[ée][âa]tre\b|\bop[ée]ra (?:de|d['’]|municipal)|\bauditorium\b|\bsalle de spectacles?\b|\bcentre culturel\b|\bsc[èe]ne nationale\b|\banth[ée]a(?![a-zà-ÿ])|^le carr[ée](?![a-zà-ÿ])|\bpalais des congr[èe]s\b/i;
export const salleDeSpectacle = (s = {}) => SALLE_SPECTACLE.test(String(s.lieu || '').trim()) && !/\bafter\b|\bclub\b|\bdj\b|\bclubbing\b/i.test(`${s.nom || ''} ${s.lieu || ''}`);
export function finAffichage(s = {}) {
  const d = Date.parse(s.debut);
  if (!Number.isFinite(d)) return null;
  if (finConnue(s) && Date.parse(s.fin) - d <= 12 * 3600e3) return Date.parse(s.fin);
  if (!s.heureInconnue && salleDeSpectacle(s)) return d + 3 * 3600e3;
  return null;
}
// Panel tour 29 (autres : JSON-LD de 29,5 Ko pour 25 soirées sur l'accueil) : l'accueil ne décrit que les 10 prochaines soirées
// (celles du premier écran de l'agenda) ; les pages de ville, de style et de sélection gardent 25.
export const LD_ACCUEIL = 10;
const jsonld = (soirees, lang, n = 25) => soirees.slice(0, n).map((s) => jsonEvent(s, lang, lieuDe(s, LIEUX_TOUS)));
// Contrôle du 18/12/2026 (Ce soir à 442 Ko pour un budget de 420 Ko, dont 28 Ko de JSON-LD : 23 Event complets) : la page
// « Ce soir » est une page de liste ; elle donne à Google la liste des fiches (ItemList, schéma des pages de synthèse), et
// chaque fiche de soirée garde son Event complet.
export const ldListe = (soirees, lang, n = 25) => ({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: soirees.slice(0, n).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${URL_SITE}${pre(lang)}soiree/${s.id}/` })) });
// Comité, 19/12/2026 (« fil-ariane-listes ») : les pages de liste qui déclarent un fil d'Ariane (BreadcrumbList) l'affichent aussi,
// sobre, avec le composant des fiches (classe « ariane ») : mêmes libellés et mêmes liens que les données structurées (Google demande
// que le balisage reflète le contenu visible). Les fiches (soirée, club, actu) ont déjà le leur : rien n'est ajouté.
const LIB_ARIANE = { fr: "Fil d'Ariane", en: 'Breadcrumb', it: 'Percorso di navigazione', es: 'Ruta de navegación', zh: '导航路径', ar: 'مسار التنقل' };
// Contrôle terrain du 23/12/2026 (NAV-A02) : le fil des fiches (soirée, lieu, actu) est nommé comme celui des listes, la page en cours
// porte aria-current et les « › » ne sont pas lus (balise neutre, sans style à ajouter).
export const filFiche = (lang, liens, fin) => `<nav class="ariane" aria-label="${esc(LIB_ARIANE[lang] || LIB_ARIANE.fr)}">${[...liens, `<span aria-current="page">${fin}</span>`].join(' <bdi aria-hidden="true">›</bdi> ')}</nav>`;
export function arianeVisible({ ld = [], corps = '', base = '', lang = 'fr' }) {
  if (/<nav class="ariane[\s"]/.test(corps)) return '';
  const f = ld.find((x) => x && x['@type'] === 'BreadcrumbList'), l = f?.itemListElement || [];
  if (l.length < 2) return '';
  const href = (u) => (String(u).startsWith(URL_SITE) ? `${base}${String(u).slice(URL_SITE.length)}` : '');
  const morceaux = l.map((x, i) => (i === l.length - 1 ? `<span aria-current="page">${esc(x.name)}</span>` : `<a href="${esc(href(x.item))}">${esc(x.name)}</a>`));
  return `<nav class="ariane ariane-liste" aria-label="${esc(LIB_ARIANE[lang] || LIB_ARIANE.fr)}">${morceaux.join(' <i aria-hidden="true">›</i> ')}</nav>\n`;
}
const fil = (lang, liste) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: liste.map(([nom, c], i) => ({ '@type': 'ListItem', position: i + 1, name: nom, item: `${URL_SITE}${pre(lang)}${c}` })) });

// Périmètre du nombre de soirées affiché (accueil et « Qui sommes-nous ») : un seul calcul (soirées de la Côte d'Azur et du
// Var, hors pages Occitanie et France), une seule phrase (08/12/2026, panel : 88 à l'accueil contre 109 sur À propos).
export const PERIMETRE_SOIREES = "sur la Côte d'Azur et dans le Var";
// --- Présentation de Teufy (modifiable dans config.json, rubrique « site ») -------------------------------------
const TEUFY = {
  directeur: 'Junior William Joyant',
  directeur_bio: '', // vide : texte par défaut (traduit dans chaque langue). Rempli dans config.json : remplace le texte français.
  equipe: 'une dizaine de personnes',
  partenaires: 'plus de 200',
  photo_directeur: 'site/img/equipe/junior-joyant.jpg',
  // Mentions légales (affichées seulement si remplies) : raison_sociale, forme, siret, adresse, email.
};
const VILLES_SEO = [
  { slug: 'soirees-nice', cle: 'nice', re: /nice|saint-laurent|cagnes|villefranche/i, photo: 'lasers' },
  { slug: 'soirees-cannes', cle: 'cannes', re: /cannes|mandelieu|le cannet/i, photo: 'plage' },
  { slug: 'soirees-monaco', cle: 'monaco', re: /monaco|monte.?carlo|beausoleil/i, photo: 'monaco', video: true },
  { slug: 'soirees-antibes', cle: 'antibes', re: /antibes|juan|biot|vallauris|golfe/i, photo: 'terrasse' },
  // Var : pages ajoutées le 10/11 (référencement « soirée Toulon / Saint-Tropez / Fréjus »).
  { slug: 'soirees-toulon', cle: 'toulon', re: /toulon|la seyne|hy[eè]res|six-fours|sanary|bandol|la valette|la garde\b/i, photo: null },
  { slug: 'soirees-saint-tropez', cle: 'sttropez', re: /saint-tropez|st[- ]tropez|ramatuelle|sainte-maxime|gassin|grimaud|cogolin/i, photo: null },
  { slug: 'soirees-frejus-saint-raphael', cle: 'frejus', re: /fr[eé]jus|saint-rapha[eë]l|st[- ]rapha|puget-sur-argens|roquebrune-sur-argens|agay/i, photo: null },
];

// Panel tour 12 : agenda en cartes compactes à côté d'une date étroite sur ordinateur (accueil compris). Grosse modification
// visuelle : désactivée tant que le directeur n'a pas validé les captures avant / après (classe « mise-compacte » sur <html>).
let MISE_COMPACTE_ORDI = false;
// Panel tour 26 (autres : « 216 Ko de CSS recopiés dans chaque page, jamais mis en cache », 4e tour de hausse du poids) :
// la feuille complète part dans site/style.min.css?v=VERSION (gardée par le navigateur et le service worker, rechargée quand
// elle change) et reste bloquante dans <head> : jamais d'affichage sans style. Seul un petit style de secours reste dans la
// page (fond nuit, texte crème, rien d'autre pour ne rien changer au rendu) : si la feuille ne charge pas, la page reste lisible.
// Le lien est le premier de <head> : la feuille est demandée avant les polices et l'image principale.
export const CSS_SECOURS = 'html{background:#0B0B0F;color:#F4EFE6}';
export const lienFeuille = (base, version = VERSION) => `<link rel="stylesheet" href="${base}site/style.min.css?v=${version}">`;
// Panel tour 26 (fil principal : la 1re visite, depuis Instagram, ne doit pas s'afficher plus tard qu'avant) : la page porte les
// règles du 1er écran de son modèle (CSS_CRITIQUE, quelques dizaines de Ko) ; la feuille complète est demandée tout de suite
// (preload) et appliquée sans bloquer l'affichage par un petit script (autorisé par son empreinte dans la politique de sécurité),
// avec <noscript> de secours. Sans feuille critique (fichier absent) : lien bloquant, jamais de page sans style.
let CSS_CRITIQUE = {};
export const SCRIPT_FEUILLE = "(function(){var p=document.querySelector('link[rel=preload][as=style]');if(!p)return;var l=document.createElement('link');l.rel='stylesheet';l.href=p.href;document.head.appendChild(l)})()";
const HASH_FEUILLE = createHash('sha256').update(SCRIPT_FEUILLE).digest('base64');
export function teteStyle(base, chemin, critique = CSS_CRITIQUE, version = VERSION) {
  const c = critique[groupeCritique(chemin)];
  if (!c) return `<style>${CSS_SECOURS}</style>${lienFeuille(base, version)}`;
  const href = `${base}site/style.min.css?v=${version}`;
  return `<style>${c.replace(/__BASE__/g, base)}</style><link rel="preload" as="style" href="${href}"><script>${SCRIPT_FEUILLE}</script><noscript>${lienFeuille(base, version)}</noscript>`;
}
export const feuillesCritiques = (v) => { if (v) CSS_CRITIQUE = v; return CSS_CRITIQUE; };
let VERSION = '1'; // change quand le CSS ou le JS change (le navigateur recharge la bonne version)
let GOOGLE = ''; let BING = ''; // codes de vérification Search Console et Bing Webmaster (config.site) // code de vérification Google Search Console (config.site.google_verification)
// Titres et descriptions à la bonne longueur pour Google (titre ≤ 65 caractères, description ≤ 160), coupés sur un mot.
// Descriptions : coupées à la fin d'une phrase entière quand c'est possible, sinon au dernier mot entier, sans « … » (08/12/2026).
// Bing (24/12/2026, FRIGO 16 : description coupée sur « (ex. ») : une abréviation (« ex. », « p. ej. », « e.g. », « env. ») n'est pas une fin de phrase,
// ni un point à l'intérieur d'une parenthèse encore ouverte.
const ABREV_FIN = /(?:^|[\s(])(?:ex|p|ej|e\.g|i\.e|env|cf|av|apr|St|Ste|Dr|M|Mme|Mr|vs|n°|no|tel|tél)$/i;
export const finDePhraseAvant = (c) => { let f = -1; for (const m of c.matchAll(/[.!?](?= )/g)) { const avant = c.slice(0, m.index); if (m[0] === '.' && ABREV_FIN.test(avant)) continue; if ((avant.match(/\(/g) || []).length > (avant.match(/\)/g) || []).length) continue; f = m.index; } return f; };
export const couper = (x, n) => { x = String(x || '').replace(/\s+/g, ' ').trim(); if (x.length <= n) return x; const c = x.slice(0, n); const f = finDePhraseAvant(c); return f > n * 0.5 ? c.slice(0, f + 1) : couperMot(x, n); };
// Soirée : « Nom · date · lieu · Teufy » ; si trop long, le lieu saute puis le nom est raccourci (la date reste : deux dates d'un même événement gardent des titres différents).
// 08/12/2026 (panel, 400 titres coupés par « … » écrit en dur) : un titre n'est plus jamais coupé au milieu avec « … ».
// Coupe propre (au dernier mot entier, sans points de suspension) seulement au-delà de 90 caractères.
export const couperMot = (x, n) => { x = String(x || '').replace(/\s+/g, ' ').trim(); if (x.length <= n) return x; const c = x.slice(0, n + 1); const i = c.lastIndexOf(' '); return (i > 0 ? c.slice(0, i) : x.slice(0, n)).replace(/[\s,;:·–—(-]+$/, ''); };
export const titreCourt = ([nom, date, lieu]) => { const fin = ` · ${date} · Teufy`; if (`${nom} · ${date} · ${lieu} · Teufy`.length <= 66 && lieu) return `${nom} · ${date} · ${lieu} · Teufy`; return `${nomCoupePropre(nom, Math.max(30, 90 - fin.length))}${fin}`; };
// Panel tour 32 (concurrents : « ROOTS REGGAE VIBES – … au Quartier du » dans le titre Google) : un nom coupé ne finit jamais sur un
// mot vide (« du », « au », « de la »…) ; coupé en plein nom de lieu (« … au Quartier du Poulpe »), il s'arrête avant « au / à / at /
// chez / @ » (le lieu est écrit juste après, dans le titre ou sur la page).
const MOT_VIDE_FIN = /[\s,;:·–—(-]+(?:sur|sous|au|aux|à|a|en|de|du|des|d['’]|le|la|les|l['’]|chez|dans|par|pour|avec|vers|et|at|on|in|the|of|to|by|@|&)$/i;
export const nomCoupePropre = (nom, n) => { const x = String(nom || '').replace(/\s+/g, ' ').trim(); let c = couperMot(x, n); if (c === x) return c;
  const m = [...c.matchAll(/\s(?:au|aux|à|at|chez|@)\s/gi)].pop(); if (m && m.index >= 12) c = c.slice(0, m.index);
  for (let i = 0; i < 4 && MOT_VIDE_FIN.test(c); i++) c = c.replace(MOT_VIDE_FIN, '');
  return c.replace(/[\s,;:·–—(-]+$/, '').trim() || couperMot(x, n); };
// Autres pages : titre raccourci en gardant la marque à la fin.
// Audit du 14/12/2026 (titres coupés sur un mot vide : « … soirées sur la · Teufy », « … en multiverso el 13 de febrero de · Teufy ») :
// après la coupe, les petits mots qui restent seuls en fin de titre sont retirés (6 langues du site).
const MOT_VIDE_TITRE = /[\s,;:·–—(|&-]+(?:sur|sous|au|aux|à|a|en|de|du|des|d['’]|le|la|les|l['’]|chez|dans|par|pour|avec|vers|et|at|on|in|the|of|to|by|for|and|with|el|los|las|del|al|y|con|para|por|di|della|delle|dei|del|il|lo|nel|nella|per|da|e|ed|@|&|\|)$/i;
const sansMotVideFin = (c) => { for (let i = 0; i < 4 && MOT_VIDE_TITRE.test(c); i++) c = c.replace(MOT_VIDE_TITRE, ''); return c.replace(/[\s,;:·–—(|&-]+$/, ''); };
// Audit SEO du 25/12/2026 : sujet d'abord, marque ensuite (« Teufy · X » devient « X · Teufy »), 60 caractères au plus.
export const TITRE_MAX = 60;
// 26/12/2026 (règle absolue du fondateur, demande de la session coordinatrice : « Soirées Côte d'Azur ce soir : Nice, Cannes,
// Monaco · Teufy » en ligne) : plus aucun point médian dans <title> ni og:title. La marque est séparée par « | », les autres
// « · » d'un titre deviennent des virgules. Les textes d'entrée gardent « · Teufy » (repère de la marque pour la coupe à 60).
export const titreSansPoint = (x) => String(x || '').replace(/\s*·\s*Teufy$/, ' | Teufy').replace(/\s+·\s+/g, ', ').replace(/·/g, ',');
export const titrePage = (x) => titreSansPoint(titrePageBrut(x));
const titrePageBrut = (x) => { x = String(x || '').replace(/…(?![»”“"]| ?»)/g, '') /* panel tour 11 : « …» d'un nom coupé gardé */.replace(/\s+/g, ' ').trim(); const debut = x.match(/^Teufy · (.+)$/); if (debut && !/ · Teufy$/.test(debut[1])) x = `${debut[1]} · Teufy`; if (x.length <= TITRE_MAX) return x; const m = x.match(/^(.*?)( · Teufy)$/); const n = TITRE_MAX - (m ? m[2].length : 0); return m ? `${sansMotVideFin(couperMot(m[1], n)) || couperMot(m[1], n)}${m[2]}` : sansMotVideFin(couperMot(x, TITRE_MAX)) || couperMot(x, TITRE_MAX); };
// Navigation instantanée (Chrome, Edge) : la page visée est préparée dès qu'on survole ou touche un lien interne.
// Pages suivantes probables (08/12/2026, fluidité) : téléchargées au survol ou au toucher d'un lien du site (« moderate ») et
// préparées en entier au moment du clic (« conservative ») : rapide sans gaspiller le forfait des téléphones.
const LIENS_SPECULATION = { and: [{ href_matches: '/*' }, { not: { href_matches: '/*.(ics|mp4|jpg|png|webp|xml|json)' } }, { not: { selector_matches: '[target=_blank], [download], [rel~=nofollow]' } }] };
const SPECULATION = JSON.stringify({ prefetch: [{ where: LIENS_SPECULATION, eagerness: 'moderate' }], prerender: [{ where: LIENS_SPECULATION, eagerness: 'conservative' }] });
export const PAS_ANNONCEE = { fr: 'Pas de soirée annoncée', en: 'No party announced', it: 'Nessuna serata annunciata', es: 'Ninguna fiesta anunciada', zh: '暂无已公布的派对', ar: 'لا توجد سهرة معلنة' };
// 09/12/2026 (panel tour 8 : CLS de l'accueil sur téléphone 0,077 à 0,102) : le bloc « Pas de soirée ce soir » (site/app.js)
// était inséré après l'affichage et poussait la liste. Une place lui est réservée avant l'affichage : un petit script en ligne
// (sans donnée externe) lit les heures des soirées du soir et réserve la hauteur s'il n'y en a aucune ce soir (même règle que
// site/app.js : jour de la nuit, fin supposée 6 h après le début).
// Couche de recherche (panel tour 22, directeur sur iPhone : « on ne peut pas rechercher un événement, un bar ou une boîte en le
// tapant dans la loupe ») : la loupe ouvre un champ PAR-DESSUS la page, sans la quitter, et lui donne le focus DANS le geste
// (Safari iOS n'ouvre le clavier que si focus() est appelé pendant le toucher). Ce petit script est dans l'en-tête : il marche dès
// le premier appui, avant que le gros script (app.js) soit chargé ; app.js affiche ensuite les résultats. Sans JavaScript, la
// loupe reste un lien. Clic avec Ctrl / Cmd (nouvel onglet) : lien normal.
// Panel tour 23 (autres : clavier et lecteur d'écran) : la page de derrière devient inerte pendant l'ouverture (inert + aria-hidden),
// Tab et Maj+Tab restent dans la couche, Échap, × ou un clic sur le fond ferment et rendent le focus à la loupe qui l'a ouverte.
export const SCRIPT_COUCHE = "(function(){var d=document,ouvreur=null,inertes=[];function fond(on){var k;if(!on){for(k=0;k<inertes.length;k++){inertes[k].inert=false;inertes[k].removeAttribute('aria-hidden')}inertes=[];return}var b=d.body,c=d.getElementById('couche-rech');if(!b||!c)return;for(k=0;k<b.children.length;k++){var e=b.children[k];if(e!==c&&!e.inert&&e.tagName!=='SCRIPT'){e.inert=true;e.setAttribute('aria-hidden','true');inertes.push(e)}}}function fermer(rendre){var c=d.getElementById('couche-rech');if(!c||c.hidden)return;c.hidden=true;d.documentElement.classList.remove('rech-ouverte');fond(false);var o=ouvreur;ouvreur=null;if(rendre!==false&&o&&o.focus&&d.contains(o)){try{o.focus({preventScroll:true})}catch(x){o.focus()}}}function ouvrir(par){var c=d.getElementById('couche-rech'),i=d.getElementById('couche-q');if(!c||!i)return false;var m=d.getElementById('menu');if(m&&!m.hidden){m.hidden=true;d.documentElement.classList.remove('menu-ouvert')}if(c.hidden)ouvreur=par||d.activeElement||null;c.hidden=false;d.documentElement.classList.add('rech-ouverte');fond(true);i.focus();if(window.teufyCouche)window.teufyCouche();return true}function focusables(c){return [].filter.call(c.querySelectorAll('a[href],button:not([disabled]),input:not([type=hidden])'),function(e){return e.getClientRects().length>0})}d.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;if(t.closest('.couche-x')){e.preventDefault();fermer();return}if(t.id==='couche-rech'){fermer();return}var a=t.closest('[data-chercher],a.loupe');if(a&&ouvrir(a)){e.preventDefault();e.stopPropagation()}},true);d.addEventListener('keydown',function(e){var c=d.getElementById('couche-rech');if(!c||c.hidden)return;if(e.key==='Escape'){e.preventDefault();fermer();return}if(e.key!=='Tab')return;var l=focusables(c);if(!l.length)return;var p=l[0],u=l[l.length-1],a=d.activeElement;if(e.shiftKey&&(a===p||!c.contains(a))){e.preventDefault();u.focus()}else if(!e.shiftKey&&(a===u||!c.contains(a))){e.preventDefault();p.focus()}});window.teufyOuvrirRecherche=ouvrir;window.teufyFermerRecherche=fermer})()";
const HASH_COUCHE = createHash('sha256').update(SCRIPT_COUCHE).digest('base64');
const FERMER_RECH = { fr: 'Fermer la recherche', en: 'Close search', it: 'Chiudi la ricerca', es: 'Cerrar la búsqueda', zh: '关闭搜索', ar: 'إغلاق البحث' };
// HTML de la couche (cachée) : formulaire qui mène à l'accueil avec ?q= (sans JavaScript ou avant app.js, Entrée marche aussi).
export const coucheRecherche = ({ t, lang = 'fr', accueil = '' }) => `<div class="couche-rech" id="couche-rech" role="dialog" aria-modal="true" aria-label="${esc(t.rechercher)}" hidden><form class="couche-tete" action="${esc(accueil || './')}" method="get" role="search"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><input id="couche-q" type="search" name="q" placeholder="${esc(t.placeholder)}" aria-label="${esc(t.rechercher)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button type="button" class="couche-x" aria-label="${esc(FERMER_RECH[lang] || FERMER_RECH.fr)}">×</button></form><div class="couche-res"></div><p class="couche-statut vh" role="status"></p></div>`;
export const SCRIPT_PCS = "(function(){try{var p=document.getElementById('pcs-place');if(!p)return;var n=Date.now(),a=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris'}).format(new Date(n-216e5)),l=(p.getAttribute('data-soirs')||'').split(' '),i,x;for(i=0;i<l.length;i++){x=l[i].split('@');if(x[0]===a&&n<=x[1]*6e4+216e5)return}p.className+=' pcs-reserve'}catch(e){}})()";
const HASH_PCS = createHash('sha256').update(SCRIPT_PCS).digest('base64');
// Contrôle terrain du 19/12/2026 (E-01 : CLS de 0,262 sur tablette à 2 h, les soirées finies du bandeau « Prochaines soirées » étaient
// cachées par app.js après le premier affichage et tout l'agenda remontait) : elles sont cachées avant le premier affichage.
export const SCRIPT_HP = "(function(){try{var n=Date.now(),l=document.querySelectorAll('.hp-soiree[data-debut]'),i,a,f;for(i=0;i<l.length;i++){a=l[i];f=Date.parse(a.getAttribute('data-fin')||'');if(!(f>0))f=Date.parse(a.getAttribute('data-debut'))+216e5;if(n>f)a.hidden=true}}catch(e){}})()";
const HASH_HP = createHash('sha256').update(SCRIPT_HP).digest('base64');
// Contrôle terrain du 30/12/2026 (CLS de 0,35 à 0,70 à 2 h sur /soirees-nice/ et /soirees-cannes/ : la page, construite l'après-midi,
// montrait encore les soirées du soir déjà finies ; app.js cachait le bloc « Ce soir » après le premier affichage et l'agenda remontait) :
// les soirées finies ou d'une autre nuit sont cachées avant le premier affichage, celles déjà commencées passent dans « En ce moment »,
// et le bloc se cache s'il ne reste rien. Même règle que app.js (fin publiée, sinon début + 6 h ; nuit de Paris 6 h avant).
export const SCRIPT_CS = "(function(){try{var s=document.getElementById('ce-soir');if(!s||s.hidden)return;var n=Date.now(),F=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris'}),a=F.format(new Date(n-216e5)),L=s.querySelector('[data-groupe=live] .rangee'),c=s.querySelectorAll('.carte'),g,i,d,f,v=0;for(i=0;i<c.length;i++){d=Date.parse(c[i].getAttribute('data-debut'));f=Date.parse(c[i].getAttribute('data-fin')||'');if(!(f>0))f=d+216e5;if(n>f||F.format(new Date(d-216e5))!==a)c[i].hidden=true;else if(d<=n&&L&&!L.contains(c[i]))L.appendChild(c[i])}g=s.querySelectorAll('.groupe-soir');for(i=0;i<g.length;i++){d=g[i].querySelector('.carte:not([hidden])');g[i].hidden=!d;if(d)v++}if(!v)s.hidden=true}catch(e){}})()";
const HASH_CS = createHash('sha256').update(SCRIPT_CS).digest('base64');
// Contrôle terrain du 02/01/2027 (T30-07, CLS 0,33 sur téléphone à 6 h) : la page n'est régénérée qu'en journée ; au petit matin, la
// 1re journée de la liste (la veille) est finie et app.js la cachait après le premier affichage. Ce script, juste après elle, la cache
// avant (même règle qu'app.js : fin publiée, sinon début + 6 h). Les journées suivantes ne sont jamais finies à la fois.
export const SCRIPT_JF = "(function(){try{var j=document.currentScript.previousElementSibling,e=j.querySelectorAll('.carte'),n=Date.now(),k,d,f;for(k=0;k<e.length;k++){d=Date.parse(e[k].getAttribute('data-debut'));f=Date.parse(e[k].getAttribute('data-fin')||'');if(!(f>0))f=d+216e5;if(!(n>f))break}if(e.length&&k==e.length)j.hidden=true}catch(x){}})()";
const HASH_JF = createHash('sha256').update(SCRIPT_JF).digest('base64');
// 09/12/2026 (panel tour 11 : sur téléphone, le bloc « Ouverts ce soir » repoussait les soirées d'un écran) : il est placé
// après les n premières cartes (avant la journée suivante si la n-ième finit une journée), sinon à la fin de la liste.
// Panel tour 12 (le bloc coupait la liste du vendredi après sa 1re carte) : il va toujours ENTRE deux journées : avant la
// journée qui contient la n-ième carte ; si c'est la première journée, juste après elle.
export function apresCartes(html, bloc, n = 6) {
  const pos = [...html.matchAll(/<article class="carte[ "]/g)].map((m) => m.index);
  if (pos.length <= n) { const k = html.indexOf('<p class="vide" id="aucune"'); return k > 0 ? `${html.slice(0, k)}${bloc}\n  ${html.slice(k)}` : html.replace(/<div class="liste"[^>]*>/, (m) => `${bloc}\n  ${m}`); }
  const p = pos[n], j = html.lastIndexOf('<section class="jour"', p);
  if (j > pos[0]) return `${html.slice(0, j)}${bloc}\n${html.slice(j)}`;
  const suivante = html.indexOf('<section class="jour"', p);
  if (suivante > 0) return `${html.slice(0, suivante)}${bloc}\n${html.slice(suivante)}`;
  const k = html.indexOf('<p class="vide" id="aucune"'); return k > 0 ? `${html.slice(0, k)}${bloc}\n  ${html.slice(k)}` : `${html}${bloc}`;
}
// Panel tour 15 (jeunes : le bloc « Pas de soirée annoncée ce soir » arrivait APRÈS les soirées de jeudi, comme si jeudi était
// « ce soir ») : il est placé avant la première journée de la liste (compact sur téléphone : une rangée de lieux qui défile).
export function avantJours(html, bloc) { const k = html.indexOf('<section class="jour"'); if (k > 0) return `${html.slice(0, k)}${bloc}\n${html.slice(k)}`;
  const v = html.indexOf('<p class="vide" id="aucune"'); return v > 0 ? `${html.slice(0, v)}${bloc}\n  ${html.slice(v)}` : `${html}${bloc}`; }
// 30/12/2026 (veille : partie fixe de l'accueil au-dessus du budget pendant la semaine du Nouvel An) : le script ne lit que la soirée
// du jour ; data-soirs garde, comme soirsProches, les jours de la veille au surlendemain (au lieu de 9 jours), débuts en minutes.
export const placePasCeSoir = (soirees = [], now = new Date()) => { const t = now.getTime(), de = jourParis(new Date(t - 864e5)), a = jourParis(new Date(t + 2 * 864e5));
  const l = soirees.filter((s) => duSoir(s) && /^\d{4}-\d{2}-\d{2}$/.test(s.jour || '') && s.jour >= de && s.jour <= a && Number.isFinite(Date.parse(s.debut))).map((s) => `${s.jour}@${Math.round(Date.parse(s.debut) / 6e4)}`);
  return `<div id="pcs-place" class="pcs-place" data-soirs="${[...new Set(l)].join(' ')}"></div><script>${SCRIPT_PCS}</script>`; };
const HASH_SPECULATION = createHash('sha256').update(SPECULATION).digest('base64');
// 08/12/2026 (panel tour 5, CLS 0,1 pour les navigateurs en anglais) : la place du bandeau « Cette page existe en anglais » est
// réservée AVANT le premier affichage (classe « pl » posée dans l'en-tête), puis app.js le remplit : plus rien ne bouge.
// Même règle que langueProposee (app.js) : page française, navigateur dans une autre langue du site (ou dans une langue que
// le site n'a pas : anglais, panel tour 10), pas de refus enregistré.
export const SCRIPT_LANGUE = "(function(){try{var d=document.documentElement;if(!/^fr/.test(d.lang)||localStorage.getItem('teufy-langue-refus'))return;var L=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language];for(var i=0;i<L.length;i++){var c=String(L[i]).toLowerCase().slice(0,2);if(c==='fr')return;if(/^(en|it|es|zh|ar)$/.test(c))break;c=''}if(!c&&L.length&&L[0])c='en';if(c&&document.querySelector('link[rel=alternate][hreflang='+c+']'))d.classList.add('pl')}catch(e){}})()";
const HASH_LANGUE = createHash('sha256').update(SCRIPT_LANGUE).digest('base64');
// Navigation : une seule source pour le menu ordinateur (listes déroulantes), le menu plein écran du mobile et le pied
// de page. Rubriques groupées par intention (Sortir, Villes, Lieux, Styles, Pros, Teufy) : on trouve en un geste.
// Typographie : espace insécable avant ? ! et dans les guillemets « » (jamais un « ? » seul en début de ligne).
// Seulement dans le texte entre les balises (jamais dans les attributs, scripts ou styles).
const typo = (html, lang) => (lang === 'fr' ? html.replace(/(<(script|style)[\s\S]*?<\/\2>)|>([^<]+)</g, (m, bloc, _b, txt) => (bloc ? bloc : `>${txt.replace(/ ([?!»:;])(?=[\s.,;:!?)<&]|$)/g, '\u00a0$1').replace(/« /g, '«\u00a0')}<`)) : html);
const LIB_NAV = {
  fr: { avantages: 'Avantages', sortir: 'Sortir', villes: 'Villes', lieux: 'Lieux', styles: 'Styles', pros: 'Organisateurs', teufy: 'À propos', devenir: 'Devenir partenaire', tarifs: 'Nos tarifs', menu: 'Menu', chercher: 'Chercher', favoris: 'Favoris', fermer: 'Fermer le menu', ceWe: 'Ce week-end', gratuit: 'Gratuit et bons plans', etud: 'Soirées étudiantes', agenda: 'Agenda', raccourcis: 'Raccourcis', occitanie: 'Occitanie' },
  en: { avantages: 'Perks', sortir: 'Going out', villes: 'Cities', lieux: 'Places', styles: 'Styles', pros: 'Pros', teufy: 'Teufy', devenir: 'Become a partner', tarifs: 'Pricing', menu: 'Menu', chercher: 'Search', favoris: 'Saved', fermer: 'Close menu', ceWe: 'This weekend', gratuit: 'Free and cheap', etud: 'Student nights', agenda: 'Events', raccourcis: 'Shortcuts', occitanie: 'Occitanie' },
  it: { avantages: 'Vantaggi', sortir: 'Uscire', villes: 'Città', lieux: 'Locali', styles: 'Stili', pros: 'Pro', teufy: 'Teufy', devenir: 'Diventa partner', tarifs: 'Prezzi', menu: 'Menu', chercher: 'Cerca', favoris: 'Preferiti', fermer: 'Chiudi il menu', ceWe: 'Questo weekend', gratuit: 'Gratis e low cost', etud: 'Serate universitarie', agenda: 'Agenda', raccourcis: 'Scorciatoie', occitanie: 'Occitania' },
  es: { avantages: 'Ventajas', sortir: 'Salir', villes: 'Ciudades', lieux: 'Locales', styles: 'Estilos', pros: 'Pros', teufy: 'Teufy', devenir: 'Hazte socio', tarifs: 'Tarifas', menu: 'Menú', chercher: 'Buscar', favoris: 'Favoritos', fermer: 'Cerrar el menú', ceWe: 'Este fin de semana', gratuit: 'Gratis y barato', etud: 'Fiestas universitarias', agenda: 'Agenda', raccourcis: 'Accesos directos', occitanie: 'Occitania' },
  zh: { avantages: '优惠', sortir: '出门玩', villes: '城市', lieux: '场所', styles: '风格', pros: '商家', teufy: 'Teufy', devenir: '成为合作伙伴', tarifs: '价格', menu: '菜单', chercher: '搜索', favoris: '收藏', fermer: '关闭菜单', ceWe: '本周末', gratuit: '免费与优惠', etud: '学生派对', agenda: '活动', raccourcis: '快捷方式', occitanie: '奥克西塔尼' },
  ar: { avantages: 'مزايا', sortir: 'الخروج', villes: 'المدن', lieux: 'الأماكن', styles: 'الأنماط', pros: 'للمحترفين', teufy: 'Teufy', devenir: 'كن شريكًا', tarifs: 'الأسعار', menu: 'القائمة', chercher: 'بحث', favoris: 'المفضلة', fermer: 'إغلاق القائمة', ceWe: 'نهاية هذا الأسبوع', gratuit: 'مجاني وبأسعار رخيصة', etud: 'حفلات الطلاب', agenda: 'الحفلات', raccourcis: 'اختصارات', occitanie: 'أوكسيتانيا' },
};
const groupesNav = ({ t, lang, SA }) => { const L = LIB_NAV[lang] || LIB_NAV.fr; return [
  ['sortir', L.sortir, [['ce-soir/', t.js.ceSoir], ['ce-week-end/', L.ceWe], ...(SA ? [[`${SA.slug}/`, (SA.nom[lang] || SA.nom.fr)]] : []), ...saisonsAVenir(Date.now(), SA).map((x) => [`${x.slug}/`, (x.nom[lang] || x.nom.fr)]), ['soirees-gratuites/', L.gratuit], ...(lienMenuVisible('soirees-etudiantes/') ? [['soirees-etudiantes/', L.etud]] : []), ['festivals/', t.festivals], ...(ARTISTES.length ? [['artistes/', { fr: 'Artistes & DJ', en: 'Artists & DJs', it: 'Artisti e DJ', es: 'Artistas y DJ', zh: '艺人与 DJ', ar: 'الفنانون والدي جي' }[lang] || 'Artistes & DJ']] : []), ['avantages/', L.avantages]]],
  ['villes', L.villes, [['agenda/', t.js.toutCote || "Toute la Côte d'Azur et le Var"], ...VILLES_SEO.map((v) => [`${v.slug}/`, t.villes[v.cle]]), ['occitanie/', L.occitanie || 'Occitanie'], ['france/', t.franceNav]]],
  ['lieux', L.lieux, [['clubs-bars/', t.lieuxNav], ['restaurants/', t.restos], ['manger-tard/', { fr: 'Manger tard (2 h–5 h)', en: 'Late-night food', it: 'Mangiare di notte', es: 'Comer de madrugada', zh: '深夜美食', ar: 'أكل في آخر الليل' }[lang] || 'Manger tard'], ['after/', { zh: '派对后活动', ar: 'حفلات الأفتر' }[lang] || 'After' /* terrain 12/12 : menu traduit comme la page */], ['activites/', t.activites], ['dates/', t.dates]]],
  ['styles', L.styles, PAGES_STYLES.map((k) => [`soirees-${k}/`, nomStyle(k, t, lang)])],
  ['pros', L.pros, [['partenaires/', L.devenir], ['partenaires/#tarifs', L.tarifs], ['ambassadeurs/', t.ambassadeurs], ['bde/', t.bde]]],
  ['teufy', L.teufy, [['a-propos/', t.qui], ['a-propos/#modele', { fr: 'Comment Teufy se finance', en: 'How Teufy makes money', it: 'Come si finanzia Teufy', es: 'Cómo se financia Teufy', zh: 'Teufy 如何盈利', ar: 'كيف تموّل Teufy نفسها' }[lang] || 'Comment Teufy se finance'], ['actus/', t.actus], ['bien-sortir/', { fr: 'Bien sortir', en: 'Going out safely', it: 'Uscire sicuri', es: 'Salir seguro', zh: '安全出行', ar: 'الخروج بأمان' }[lang] || 'Bien sortir'], ...(VERSIONS.length ? [['mises-a-jour/', LIB_NOUV[lang] || LIB_NOUV.fr]] : []), ['faq/', { zh: '常见问题', ar: 'الأسئلة الشائعة' }[lang] || 'FAQ' /* terrain 12/12 */]]],
]; };
// Menu du téléphone réduit à l'essentiel (08/12/2026, directeur : « le site est vraiment très compliqué à utiliser » ; il y avait
// environ 45 liens). Toutes les autres pages restent dans le pied de page.
export const menuCourt = ({ t, lang, SA }) => { const G = Object.fromEntries(groupesNav({ t, lang, SA }).map((g) => [g[0], g])); const garde = (cle, chemins) => [cle, G[cle][1], G[cle][2].filter(([d]) => chemins(d))];
  return [garde('sortir', (d) => !/^(soirees-etudiantes|festivals|artistes|avantages)\//.test(d)),
    // 31/12/2026 (comité marketing, question « menu-telephone-rubriques » tranchée le 30/12, personnages simulés) : groupe « Styles »
    // (Techno en tête) dans le menu du téléphone, comme dans la barre de l'ordinateur ; seulement les styles qui ont au moins une
    // soirée à venir à la construction (aucune rubrique vide).
    garde('styles', (d) => !COMPTES_NAV_PRETS || (COMPTES_NAV[d] || 0) > 0), garde('lieux', (d) => /^(clubs-bars|manger-tard|after|restaurants)\//.test(d)),
    // 08/12/2026 (panel tour 2) : rubrique « Organisateurs » visible sur téléphone (partenaires et tarifs), plus cachée sous « À propos ».
    garde('villes', (d) => !/^(agenda\/|occitanie\/|france\/)/.test(d)), garde('pros', (d) => /^partenaires\//.test(d)), garde('teufy', (d) => /^(a-propos\/$|faq\/|mises-a-jour\/|bien-sortir\/)/.test(d))].filter((g) => g[2].length); };
const ICO_ONGLET = {
  agenda: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>', soir: '<path d="M15 3a8 8 0 1 0 6 13A7 7 0 0 1 15 3z"/>',
  chercher: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>', favoris: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
// 29/12/2026 (décision du fondateur) : le « ♥ » du filtre « Favoris » devient une petite icône de cœur au trait (même tracé que
// l'onglet Favoris), cachée des lecteurs d'écran : le bouton est nommé par son texte et son aria-label.
const ICO_FAV = `<svg class="ico-fav" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICO_ONGLET.favoris}</svg>`;
// 08/12/2026 (panel tour 4) : « Terms : », « Getting there : », « Save : » : l'espace avant les deux-points est de la
// typographie française, appliquée par erreur aux autres langues (gabarits communs et traductions du cache). Sur les pages
// étrangères, l'espace avant « : » est retiré du HTML (textes et attributs), jamais dans les scripts ni les styles.
export const deuxPointsEtrangers = (html, lang) => (lang === 'fr' ? html : String(html).split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/i)
  .map((x, i) => (i % 2 ? x : x.replace(/([^\s>:])[ \u00a0\u202f]:(?=[\s<"\u00a0]|$)/g, '$1:'))).join(''));
export const LIB_BANDEAU = { fr: 'À la une', en: 'Highlights', it: 'In evidenza', es: 'Destacado', zh: '精选', ar: 'مميز' };
// 09/12/2026 (panel tour 9, organisateurs : fiches de Lille, Rennes, Nantes indexées) : Teufy est le guide de la Côte d'Azur,
// du Var et de l'Occitanie. Les fiches et pages de ville « France » (hors zone) restent consultables mais ne sont ni indexées
// (noindex) ni dans le plan du site.
export const HORS_INDEX = new Set();
export const horsZoneIndex = (s) => s?.zone === 'france';
// Panel tour 14 (autres : 81 tabulations sur l'accueil sans atteindre une soirée) : second lien d'évitement, droit à la liste des
// soirées (avant les filtres), sur les pages qui en ont une.
export const SAUT_SOIREES = { fr: 'Aller aux soirées', en: 'Skip to the parties', it: 'Vai alle serate', es: 'Ir a las fiestas', zh: '跳到派对列表', ar: 'انتقل إلى السهرات' };
// 10/12/2026 (fluidité, budget de poids de l'accueil) : l'indentation entre deux balises est réduite au seul retour à la ligne
// (≈ 4 Ko sur l'accueil). Le retour à la ligne reste : l'espace entre deux éléments en ligne ne change pas.
export const compacterBlancs = (h) => String(h).replace(/>\n[ \t]+</g, '>\n<');
// Année du « © » du pied de page (heure de Paris, au moment de la construction du site).
const ANNEE_DROITS = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric' }).format(new Date()));
// 29/12/2026 (relecture des textes affichés, décision du fondateur « okay go ») : apostrophes typographiques « ’ » dans le texte
// affiché (entre les balises), en français, anglais, italien et espagnol. Jamais dans les attributs, les scripts, les styles,
// les champs de saisie ni le code : seuls les nœuds de texte changent.
export const apostrophesCourbes = (html, lang) => (!/^(fr|en|it|es)$/.test(lang) ? html : String(html).split(/(<(script|style|textarea|pre|code)\b[\s\S]*?<\/\2>)/i)
  .map((x, i) => (i % 3 === 1 ? x : i % 3 === 2 ? '' : x.replace(/(^|>)([^<]+)/g, (m, a, txt) => `${a}${txt.replace(/&#39;|&#x27;|&apos;|'/g, '’')}`))).join(''));
function gabarit(o) { return mutualiserSvg(apostrophesCourbes(deuxPointsEtrangers(compacterBlancs(gabarit0(o)), o.lang), o.lang)); }
// 09/12/2026 (panel tour 11 : /ce-soir/ trop lourde, 414 icônes identiques recopiées) : une icône SVG répétée au moins 3 fois
// est écrite une seule fois (symbole en tête de page) puis appelée par <use>. Rendu identique, page bien plus légère.
export function mutualiserSvg(html, { min = 3 } = {}) {
  const re = /<svg\b([^>]*)>((?:(?!<\/?svg\b)[^])*?)<\/svg>/g, n = new Map();
  for (const m of html.matchAll(re)) if ((m[2].length > 60 || m[0].length > 150) && !/\bid=|<use\b/.test(m[0])) /* panel tour 16 : aussi une petite icône aux longs attributs de dessin (horloge des infos pratiques, 184 fois sur /ce-soir/) */ n.set(m[0], (n.get(m[0]) || 0) + 1);
  const rep = [...n].filter(([, k]) => k >= min);
  if (!rep.length || !html.includes('<body>')) return html;
  const ids = new Map(rep.map(([x]) => [x, `ic-${h(x).slice(0, 8)}`])), defs = [];
  // Les attributs de dessin (fill, stroke…) passent dans le symbole ; la balise gardée n'a que classe, cadre et taille.
  const DESSIN = /\s(fill|stroke|stroke-[a-z]+)="[^"]*"/g;
  const sortie = html.replace(re, (x, attrs) => { const id = ids.get(x); if (!id) return x; return `<svg${attrs.replace(DESSIN, '')}><use href="#${id}"/></svg>`; });
  for (const [x, id] of ids) { const [, attrs, dedans] = x.match(/^<svg\b([^>]*)>([^]*)<\/svg>$/); const g = (attrs.match(DESSIN) || []).join(''); defs.push(`<symbol id="${id}">${g ? `<g${g}>${dedans}</g>` : dedans}</symbol>`); }
  return sortie.replace('<body>', `<body><svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;overflow:hidden">${defs.join('')}</svg>`);
}
function gabarit0({ lang, t, titre, description, chemin, base, corps, ld = [], image: imageDemandee, image = imageDemandee || IMAGE_MARQUE, compte, maj = '', agendaIci = false, rubriqueNav = null, indexer = true, complements = [], signatureRegion = true }) {
  // Bing (24/12/2026, « meta descriptions too short ») : moins de 110 caractères = complétée par les infos réelles de la page (src/descriptions.mjs).
  // Coupée d'abord à 160 (fin de phrase), puis complétée : une description longue coupée court est complétée elle aussi.
  const descMeta = completerDescription(couper(description, 160), complements, lang, { region: signatureRegion });
  const urlPage = `${URL_SITE}${pre(lang)}${chemin}`;
  if (indexer) ld = ldAvecDate(ld, { url: urlPage, titre: titrePage(titre), lang, date: datePage(`${pre(lang)}${chemin}`, `${titre}\n${descMeta}\n${corps}`) });
  const tailleImage = image === IMAGE_MARQUE ? IMAGE_MARQUE_TAILLE : null;
  description = completerDescription(description, complements, lang, { region: signatureRegion });
  if (!indexer) HORS_INDEX.add(chemin);
  const handle = compte.replace(/^@/, '');
  const P = pre(lang);
  const accueil = `${base}${P}`;
  const SA = saisonActive();
  const nav = [['', t.agenda], ['ce-soir/', t.js.ceSoir], ...(SA ? [[`${SA.slug}/`, (SA.nom[lang] || SA.nom.fr)]] : []), ...VILLES_SEO.map((v) => [`${v.slug}/`, t.villes[v.cle === 'antibes' ? 'antibesCourt' : v.cle]]), ['festivals/', t.festivals], ['clubs-bars/', t.lieuxNav], ['dates/', t.dates], ['restaurants/', t.restos], ['activites/', t.activites], ['occitanie/', (LIB_NAV[lang] || LIB_NAV.fr).occitanie || 'Occitanie'], ['actus/', t.actus], ['partenaires/', t.partenaires], ['a-propos/', t.qui]];
  const jsT = { ...t.js, base, langue: lang, locale: t.locale, resultats: t.resultats, aucunRes: t.aucunRes, aussi: t.aussi, pasDeSoireeMais: t.pasDeSoireeMais, pasAnnoncee: PAS_ANNONCEE[lang] || PAS_ANNONCEE.fr, lienCopie: t.lienCopie, ajouterFav: t.ajouterFav, voir: t.voir };
  return `<!doctype html>
<html lang="${lang}" dir="${t.dir}"${MISE_COMPACTE_ORDI ? ' class="mise-compacte"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${teteStyle(base, chemin)}
<title>${esc(titrePage(titre))}</title>
<meta name="description" content="${esc(couper(descMeta, 160))}">
<link rel="canonical" href="${URL_SITE}${P}${chemin}">
${LANGUES.map((l) => `<link rel="alternate" hreflang="${l}" href="${URL_SITE}${pre(l)}${chemin}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${URL_SITE}${chemin}">
<meta property="og:title" content="${esc(titrePage(titre))}">
<meta property="og:description" content="${esc(couper(description, 200))}">
<meta property="og:image" content="${/^https?:/.test(image) ? image : URL_SITE + image}">
${tailleImage ? `<meta property="og:image:width" content="${tailleImage[0]}">\n<meta property="og:image:height" content="${tailleImage[1]}">\n` : ''}<meta property="og:url" content="${URL_SITE}${P}${chemin}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Teufy">
<meta property="og:locale" content="${t.og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B0B0F">
${GOOGLE ? `<meta name="google-site-verification" content="${esc(GOOGLE)}">` : ''}${BING ? `<meta name="msvalidate.01" content="${esc(BING)}">` : ''}
<link rel="icon" type="image/png" sizes="32x32" href="${base}site/img/favicon-fond-32.png"><link rel="icon" type="image/png" sizes="64x64" href="${base}site/img/favicon-fond-64.png">
<link rel="apple-touch-icon" href="${base}site/img/icone-192.png">
<link rel="manifest" href="${base}site/manifest.webmanifest">
<link rel="preload" href="${base}site/fonts/bricolage-titre.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${base}site/fonts/inter-tight.woff2" as="font" type="font/woff2" crossorigin>
${(() => { // Image principale de la page (fetchpriority="high") annoncée dès l'en-tête : affichée plus tôt sur mobile (LCP).
  const m = corps.match(/<img\b[^>]*fetchpriority="high"[^>]*>/); if (!m) return '';
  const src = m[0].match(/\ssrc="([^"]+)"/)?.[1], srcset = m[0].match(/\ssrcset="([^"]+)"/)?.[1], sizes = m[0].match(/\ssizes="([^"]+)"/)?.[1];
  return src ? `<link rel="preload" as="image" href="${src}"${srcset ? ` imagesrcset="${srcset}"` : ''}${sizes ? ` imagesizes="${sizes}"` : ''} fetchpriority="high">` : ''; })()}
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'sha256-Du+OJKJSbdUgz5nrHeWWINvez6XKDDU/tyj/5c2uvwo=' 'sha256-${HASH_JF}' 'sha256-${HASH_SPECULATION}' 'sha256-${HASH_LANGUE}' 'sha256-${HASH_PCS}' 'sha256-${HASH_HP}' 'sha256-${HASH_CS}' 'sha256-${HASH_COUCHE}' 'sha256-${HASH_FEUILLE}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tiles.openfreemap.org https://teufy.goatcounter.com; font-src 'self'; media-src 'self'; connect-src 'self' https://tiles.openfreemap.org; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="robots" content="${indexer ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex'}">
<script>document.documentElement.classList.add('js')</script>
<script>${SCRIPT_COUCHE}</script>
${lang === 'fr' ? `<script>${SCRIPT_LANGUE}</script>\n` : ''}<script type="speculationrules">${SPECULATION}</script>
${ld.length ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
${coucheRecherche({ t, lang, accueil })}
<a class="saut" href="#contenu">${esc(t.contenu)}</a>${corps.includes('id="liste-soirees"') ? `<a class="saut saut-soirees" href="#liste-soirees">${esc(SAUT_SOIREES[lang] || SAUT_SOIREES.fr)}</a>` : ''}
<header class="barre">
  <a class="marque" href="${chemin === '' ? '#top' : accueil || './'}"${chemin === '' ? ' aria-current="page"' : ''} aria-label="Teufy"><img src="${base}site/img/logo-96.webp" alt="Teufy" width="39" height="32"></a>
  <div class="barre-droite">
    ${(() => { // Ordinateur : « Pros » et « Teufy » dans la barre du haut, à part des rubriques pour sortir.
      const G = Object.fromEntries(groupesNav({ t, lang, SA }).map((g) => [g[0], g]));
      return ['pros', 'teufy'].map((cle) => { const [, titreG, liens] = G[cle]; const actif = liens.some(([d]) => d && chemin.startsWith(d.split('#')[0]));
        return `<details class="nav-groupe nav-haut g-${cle}${actif ? ' actif' : ''}"><summary>${esc(titreG)}</summary><div>${liens.map(([d, n]) => `<a href="${accueil}${d}"${d === chemin ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('')}</div></details>`; }).join('');
    })()}
    <a class="loupe" href="${agendaIci ? '' : accueil}#recherche" aria-label="${esc(t.rechercher)}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></a>
    ${(() => { const L = LIB_NAV[lang] || LIB_NAV.fr; const ic = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICO_ONGLET[k]}</svg>`;
      // Téléphone : plus de barre d'onglets en bas (effet « appli web ») ; les raccourcis passent dans l'en-tête.
      // Comité, 19/12/2026 (« bouton-haut-telephone ») : l'onglet de la page en cours (« Ce soir » sur Ce soir, logo sur l'agenda) mène à
      // « #top » : un appui remonte en haut de la page, sans la recharger ni perdre les filtres (doux sauf mouvement réduit, sans script).
      return `${chemin === 'ce-soir/' ? `<a class="tete-soir seul-mobile" href="#top" aria-current="page"><i class="point"></i>${esc(t.js.ceSoir)}</a>` : `<a class="tete-soir seul-mobile" href="${accueil}ce-soir/"><i class="point"></i>${esc(t.js.ceSoir)}</a>`}<a class="tete-btn seul-mobile" href="${agendaIci ? '' : accueil}#recherche" data-chercher aria-label="${esc(L.chercher)}">${ic('chercher')}</a><a class="tete-btn seul-mobile" href="${agendaIci ? '' : accueil}#favoris" data-favoris aria-label="${esc(L.favoris)}">${ic('favoris')}<b class="nb-fav" hidden></b></a><a class="tete-btn seul-mobile" href="#menu" data-menu aria-haspopup="dialog" aria-controls="menu" aria-expanded="false" aria-label="${esc(L.menu)}">${ic('menu')}<b class="nb-fav nb-actus" hidden></b></a>`; })()}
    <details class="langues"><summary><span class="vh">${esc(t.langue)} : </span>${lang.toUpperCase()}</summary><div>${LANGUES.map((l) => `<a href="${base}${pre(l)}${chemin}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${esc(TXT[l].nom)}</a>`).join('')}</div></details>
    <a class="ig" href="https://www.instagram.com/${esc(handle)}/" target="_blank" rel="noopener" aria-label="Instagram ${esc(compte)}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg></a>
  </div>
</header>
<nav class="nav" aria-label="${esc((LIB_NAV[lang] || LIB_NAV.fr).menu)}">${(() => {
      const G = groupesNav({ t, lang, SA }), tous = G.flatMap((g) => g[2]).map(([d]) => d).filter((d) => !d.startsWith('#')).map((d) => d.split('#')[0]);
      const actif = rubriqueNav ?? ([...tous, 'ce-soir/'].includes(chemin) ? chemin : tous.filter((d) => d && chemin.startsWith(d)).sort((a, b) => b.length - a.length)[0]);
      const lien = ([d, n]) => `<a href="${accueil}${d}"${d === chemin ? ' aria-current="page"' : d === actif ? ' aria-current="true"' : ''}>${esc(n)}${d === 'mises-a-jour/' && majRecente() ? ` <small class="nb-nav nb-offre">${esc(LIB_NEUF[lang] || LIB_NEUF.fr)}</small>` : ''}${d === 'avantages/' && AVANTAGES.length + CODES.length ? ` <small class="nb-nav nb-offre">${esc(t.offre(AVANTAGES.length + CODES.length))}</small>` : ''}${COMPTES_NAV[d] ? ` <small class="nb-nav"${attrFins(d)} aria-label="${esc(COMPTES_NAV[d] === 1 ? t.js.soiree : lang === 'ar' ? soireesAr(COMPTES_NAV[d]) : t.js.soirees.replace('{n}', COMPTES_NAV[d]))}">${COMPTES_NAV[d]}</small>` : ''}</a>`;
      const groupe = ([cle, titreG, liens]) => `<details class="nav-groupe g-${cle}${liens.some(([d]) => (d && !d.startsWith('#') && d.split('#')[0] === actif) || (cle === 'villes' && /^(france|occitanie)\//.test(chemin))) ? ' actif' : ''}"><summary>${esc(titreG)}</summary><div>${liens.map(lien).join('')}</div></details>`;
      const L = LIB_NAV[lang] || LIB_NAV.fr, par = Object.fromEntries(G.map((g) => [g[0], g]));
      // Styles rangés dans « Sortir » (menu plus court) ; Ce soir à part (le plus demandé).
      const sortir = ['sortir', L.sortir, [...par.sortir[2].filter(([d]) => d !== 'ce-soir/'), ...par.styles[2]]];
      return `${lien(['', L.agenda])}${lien(['ce-soir/', t.js.ceSoir])}${groupe(par.villes)}${groupe(sortir)}${groupe(par.lieux)}`; })()}</nav>
${(() => { // 09/12/2026 (panel tour 8, axe « region ») : bandeau dans un repère (aside nommé), sur toutes les pages.
  const b = [!SA && majRecente(7) && chemin !== 'mises-a-jour/' ? `<a class="bandeau-saison bandeau-nouveau" href="${accueil}mises-a-jour/"><b class="bn-etiquette">${esc(LIB_NEUF[lang] || LIB_NEUF.fr)}</b><span class="bn-texte">${esc(lang === 'fr' ? VERSIONS[0].titre || '' : trad(lang, VERSIONS[0].titre || ''))}</span><span class="bn-fleche" aria-hidden="true">→</span></a>` : '',
    // Panel tour 18 (jeunes, autres : à 150-200 %, « Noël · Toutes / les / soirées » sur 3 lignes collées à « Couper la neige ») :
    // une seule ligne ; sur un bandeau étroit (texte agrandi, petit écran), « Toutes les soirées » reste lu mais n'est plus affiché.
    SA ? `<a class="bandeau-saison bandeau-sa" href="${accueil}${SA.slug}/"><b>${esc(SA.nom[lang] || SA.nom.fr)}</b><span class="bs-suite">${esc(t.toutes)}</span><span class="bs-fleche" aria-hidden="true">→</span></a>` : ''].filter(Boolean).join('');
  return b ? `<aside class="bandeau-zone" aria-label="${esc(LIB_BANDEAU[lang] || LIB_BANDEAU.fr)}">${b}</aside>\n` : ''; })()}${lang === 'fr' ? '<div class="pl-place"></div>\n' : ''}<main id="contenu" tabindex="-1">
${arianeVisible({ ld, corps, base, lang })}${typo(corps, lang)}
</main>
<footer>
  <div class="pied-colonnes">
    ${groupesNav({ t, lang, SA }).map(([cle, titreG, liens]) => `<div><p class="pied-titre">${esc(titreG)}</p>${liens.map(([d, n]) => `<a href="${accueil}${d}">${esc(n)}</a>`).join('')}${cle === 'teufy' ? `<a href="https://www.instagram.com/${esc(handle)}/" target="_blank" rel="noopener">${esc(compte)}</a>${RESEAUX_TEUFY.filter((u) => /^https:\/\/www\.facebook\.com\//.test(u)).map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">Facebook</a>`).join('')}` : ''}</div>`).join('')}
    <div><p class="pied-titre">${esc(t.langue)}</p>${LANGUES.map((l) => `<a href="${base}${pre(l)}${chemin}" hreflang="${l}" lang="${l}">${esc(TXT[l].nom)}</a>`).join('')}</div>
  </div>
  <p><strong>Teufy</strong>${esc(VIRG(lang))}${esc(lang === 'de' ? t.pied1 : minusc(t.pied1))}${maj ? `<br>${esc(maj)}` : ''}${VERSIONS[0] ? `${esc(VIRG(lang))}<a href="${accueil}mises-a-jour/">${esc((LIB_MAJ[lang] || LIB_MAJ.fr) + VERSIONS[0].numero)}</a>` : ''}</p>
  <p>${esc(FORME_PIED[lang] || FORME_PIED.fr)}<br>${esc(t.pied3)}<br><a href="${accueil}mentions-legales/">${esc(t.legal)}</a> <a href="${accueil}cgu/">${esc((CGU_CGV[lang] || CGU_CGV.fr)[0])}</a> <a href="${accueil}cgv/">${esc((CGU_CGV[lang] || CGU_CGV.fr)[1])}</a> <a href="${accueil}confidentialite/">${esc(TR_LEG[lang] || 'Confidentialité et cookies')}</a> <a href="${accueil}accessibilite/">${esc(t.accessibilite || 'Accessibilité')}</a> <a href="${accueil}presse/">${esc((PRESSE_CONTACT[lang] || PRESSE_CONTACT.fr).lienPresse)}</a> <a href="${accueil}contact/">${esc((PRESSE_CONTACT[lang] || PRESSE_CONTACT.fr).lienContact)}</a></p>
  <p class="pied-droits">${esc(piedDroits(lang, ANNEE_DROITS))}</p>
</footer>
${(() => { const L = LIB_NAV[lang] || LIB_NAV.fr; const ico = (k) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICO_ONGLET[k]}</svg>`;
  const ici = agendaIci ? '' : accueil;
  return `<div class="menu-complet" id="menu" role="dialog" aria-modal="true" aria-label="${esc(L.menu)}" hidden>
  <div class="menu-tete"><a class="marque" href="${accueil || './'}"><img src="${base}site/img/logo-96.webp" alt="Teufy" width="39" height="32"></a><a href="#" class="menu-x" role="button" aria-label="${esc(L.fermer)}">×</a></div>
  <div class="menu-corps">
    <a class="menu-cherche" href="${ici}#recherche" data-chercher>${ico('chercher')}<span>${esc(t.placeholder)}</span></a>
    ${menuCourt({ t, lang, SA }).map(([cle, titreG, liens]) => `<section class="menu-groupe menu-${cle}"><h2>${esc(titreG)}</h2><div>${liens.map(([d, n]) => `<a href="${accueil}${d}"${d === chemin ? ' aria-current="page"' : ''}>${esc(n)}${d === 'mises-a-jour/' && majRecente() ? ` <small class="nb-nav nb-offre">${esc(LIB_NEUF[lang] || LIB_NEUF.fr)}</small>` : ''}${d === 'avantages/' && AVANTAGES.length + CODES.length ? ` <small class="nb-nav nb-offre">${AVANTAGES.length + CODES.length}</small>` : ''}${COMPTES_NAV[d] ? ` <small class="nb-nav"${attrFins(d)}>${COMPTES_NAV[d]}</small>` : ''}</a>`).join('')}</div></section>`).join('')}
    <section class="menu-groupe menu-langue"><h2>${esc(t.langue)}</h2><div>${LANGUES.map((l) => `<a href="${base}${pre(l)}${chemin}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${esc(TXT[l].nom)}</a>`).join('')}</div></section>
  </div>
</div>
<nav class="onglets" aria-label="${esc(L.raccourcis)}" data-notif='${JSON.stringify(NOTIF).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;')}'>
  <a href="${ici}#agenda"${chemin === '' ? ' aria-current="page"' : ''}>${ico('agenda')}<span>${esc(L.agenda)}</span></a>
  <a href="${chemin === 'ce-soir/' ? '#top' : `${accueil}ce-soir/`}"${chemin === 'ce-soir/' ? ' aria-current="page"' : ''}>${ico('soir')}<span>${esc(t.js.ceSoir)}</span><b class="nb-fav nb-soir" hidden></b></a>
  <a href="${ici}#recherche" data-chercher>${ico('chercher')}<span>${esc(L.chercher)}</span></a>
  <a href="${ici}#favoris" data-favoris>${ico('favoris')}<span>${esc(L.favoris)}</span><b class="nb-fav" hidden></b></a>
  <a href="#menu" data-menu aria-haspopup="dialog" aria-controls="menu">${ico('menu')}<span>${esc(L.menu)}</span><b class="nb-fav nb-actus" hidden></b></a>
</nav>`; })()}
<div class="flottant" hidden><button type="button" class="ouvrir-filtres"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 5h18M6 12h12M10 19h4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><span>${esc(t.js.filtres)}</span><b class="compte"></b></button></div>
<button type="button" class="haut" aria-label="${esc(t.haut)}" hidden><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 14l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
<p class="toast" role="status" hidden></p>
<script type="application/json" id="teufy-t">${JSON.stringify(jsT).replace(/</g, '\\u003c')}</script>
<script src="${base}site/app.min.js?v=${VERSION}" defer></script>
</body>
</html>
`;
}

// Les trois autres entreprises du fondateur (17/12/2026, source de vérité, exigence commune n° 8) : nommées et décrites comme dans
// sa bio visible (site-langues.mjs), identifiants partagés avec juniorjoyant.com, Sentaryx et Orsaya. Fiches complètes sur « Qui sommes-nous ».
const JJ = 'https://juniorjoyant.com/entreprises/';
const ENTREPRISES_FONDATEUR = {
  oneera: { id: 'https://oneera.fr/#org', nom: 'ONEERA', url: 'https://oneera.fr/', linkedin: 'https://www.linkedin.com/company/oneera-tech', crunchbase: 'https://www.crunchbase.com/organization/oneera', fiche: `${JJ}oneera/` },
  sentaryx: { id: 'https://sentaryx.com/#organisation', nom: 'Sentaryx', url: 'https://sentaryx.com/', linkedin: 'https://www.linkedin.com/company/sentaryx', crunchbase: 'https://www.crunchbase.com/organization/sentaryx', fiche: `${JJ}cybersecurite/`,
    desc: { fr: 'Agence privée de cybersécurité et de défense qui équipe des forces armées', en: 'Private cybersecurity and defence agency that equips armed forces',
      it: 'Agenzia privata di cybersicurezza e difesa che equipaggia forze armate', es: 'Agencia privada de ciberseguridad y defensa que equipa a fuerzas armadas',
      zh: '为武装部队提供装备的私营网络安全与国防机构', ar: 'وكالة خاصة للأمن السيبراني والدفاع تجهّز قوات مسلحة' } },
  orsaya: { id: 'https://orsayamonaco.com/#organisation', nom: 'Orsaya', url: 'https://orsayamonaco.com/', linkedin: 'https://www.linkedin.com/company/orsaya-monaco', crunchbase: 'https://www.crunchbase.com/organization/orsaya', fiche: `${JJ}evenementiel-prive/`,
    desc: { fr: "Agence d'événementiel de luxe à Monaco qui organise les afters du Festival de Cannes, du Grand Prix de Monaco et de Saint-Tropez",
      en: 'Luxury events agency in Monaco that runs the after-parties of the Cannes Film Festival, the Monaco Grand Prix and Saint-Tropez',
      it: 'Agenzia di eventi di lusso a Monaco che organizza gli after del Festival di Cannes, del Gran Premio di Monaco e di Saint-Tropez',
      es: 'Agencia de eventos de lujo en Mónaco que organiza los afters del Festival de Cannes, del Gran Premio de Mónaco y de Saint-Tropez',
      zh: '在摩纳哥组织戛纳电影节、摩纳哥大奖赛和圣特罗佩续场派对的奢华活动机构', ar: 'وكالة فعاليات فاخرة في موناكو تنظم سهرات ما بعد مهرجان كان وجائزة موناكو الكبرى وسان تروبيه' } },
};
const ldEntreprisesFondateur = (lang) => Object.values(ENTREPRISES_FONDATEUR).map((e) => ({ '@context': 'https://schema.org', '@type': 'Organization', '@id': e.id,
  name: e.nom, url: e.url, ...(e.desc ? { description: e.desc[lang] || e.desc.fr } : {}), founder: { '@id': 'https://juniorjoyant.com/#junior' }, sameAs: [e.url, e.fiche, ...(e.linkedin ? [e.linkedin] : []), ...(e.crunchbase ? [e.crunchbase] : [])] }));

// Organisation + site (schema.org) : qui est Teufy, qui la dirige, où la suivre, recherche interne.
function ldOrganisation(T, compte, t, lang) {
  const handle = compte.replace(/^@/, '');
  return [{
    '@context': 'https://schema.org', '@type': 'Organization', '@id': `${URL_SITE}#teufy`, name: 'Teufy', url: URL_SITE, logo: `${URL_SITE}site/img/logo.png`,
    description: t.orgDesc,
    founder: { '@id': 'https://juniorjoyant.com/#junior' }, ...(T.fondation ? { foundingDate: String(T.fondation) } : {}), ...(T.adresse ? { address: { '@type': 'PostalAddress', addressLocality: T.adresse, addressCountry: /monaco/i.test(T.adresse) ? 'MC' : 'FR' } } : {}), alternateName: ['Teufy Party', 'teufyparty', '@teufy_official'], slogan: "Le guide des soirées de la Côte d'Azur",
    knowsAbout: ["Soirées sur la Côte d'Azur", 'Vie nocturne à Nice, Cannes, Monaco et Antibes', 'Clubs, bars et rooftops', 'Festivals', 'Billets de soirées', 'Bons plans sorties'],
    areaServed: ["Côte d'Azur", 'French Riviera', 'Alpes-Maritimes', 'Var', 'Monaco', 'Nice', 'Cannes', 'Antibes', 'Juan-les-Pins', 'Menton', 'Saint-Tropez', 'Toulon', 'Fréjus', 'Saint-Raphaël', 'Occitanie'].map((name) => ({ '@type': 'Place', name })),
    sameAs: [`https://www.instagram.com/${handle}/`, ...(T.reseaux_teufy || []), 'https://www.linkedin.com/company/teufy', 'https://www.crunchbase.com/organization/teufy'],
    ...(T.email ? { email: T.email, contactPoint: { '@type': 'ContactPoint', email: T.email, contactType: 'customer support', availableLanguage: ['fr', 'en'] } } : {}),
  }, { '@context': 'https://schema.org', '@type': 'Person', '@id': 'https://juniorjoyant.com/#junior', name: T.directeur, jobTitle: 'Fondateur et président de Teufy',
    // 17/12/2026 (source de vérité, exigence commune n° 8) : ses quatre entreprises distinctes, mêmes identifiants que juniorjoyant.com
    worksFor: [{ '@id': `${URL_SITE}#teufy` }, ...Object.values(ENTREPRISES_FONDATEUR).map((e) => ({ '@id': e.id }))],
    url: `${URL_SITE}a-propos/`, ...(T.photo_directeur ? { image: URL_SITE + T.photo_directeur } : {}), knowsAbout: ["Vie nocturne de la Côte d'Azur", 'Événementiel premium', 'Cybersécurité', 'Médias Instagram'],
    sameAs: ((l) => (l.some((u) => /juniorjoyant\.com/.test(u)) ? l : [...l, 'https://juniorjoyant.com/']))([...Object.values(T.directeur_reseaux || {}).filter(Boolean), 'https://www.crunchbase.com/person/junior-william-joyant']),
  }, { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Teufy', alternateName: 'Teufy · Soirées Côte d\'Azur', url: `${URL_SITE}${pre(lang)}`, inLanguage: lang, publisher: { '@id': `${URL_SITE}#teufy` },
    potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${URL_SITE}${pre(lang)}?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } }];
}

// Bandeau qui défile sous le hero.
const NOM_RECHERCHE = { // 30/11/2026 (audit accessibilité) : deux zones de recherche sur l'accueil, chacune avec son nom
  rapide: { fr: 'Recherche rapide', en: 'Quick search', it: 'Ricerca rapida', es: 'Búsqueda rápida', zh: '快速搜索', ar: 'بحث سريع' },
  agenda: { fr: "Rechercher dans l'agenda", en: 'Search the listings', it: "Cerca nell'agenda", es: 'Buscar en la agenda', zh: '搜索活动', ar: 'البحث في جدول الحفلات' },
};
// 30/11/2026 (audit accessibilité, WCAG 2.2.2) : le bandeau qui défile en boucle se met en pause (bouton).
const PAUSE_DEFILE = { fr: 'Mettre en pause le bandeau qui défile', en: 'Pause the scrolling banner', it: 'Metti in pausa il banner scorrevole', es: 'Pausar la banda en movimiento', zh: '暂停滚动横幅', ar: 'إيقاف الشريط المتحرك مؤقتًا' };
const defile = (t, lang = 'fr') => `<div class="defile-zone"><div class="defile" aria-hidden="true" dir="ltr"><div class="piste">${[0, 1].map(() => `<span>${t.defile.map((x) => `${esc(x)}<i>✦</i>`).join('')}</span>`).join('')}</div></div><button type="button" class="defile-pause" aria-pressed="false" aria-label="${esc(PAUSE_DEFILE[lang] || PAUSE_DEFILE.fr)}"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path class="ico-pause" d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor"/><path class="ico-lecture" d="M8 5l11 7-11 7z" fill="currentColor"/></svg></button></div>`;

// « Ce soir / En ce moment » : pré-rempli à la génération (le robot régénère le site plusieurs fois par jour) pour que
// rien ne bouge à l'affichage ; app.js le recalcule ensuite à l'heure du visiteur (cartes finies retirées, statuts).
const GENERE = Date.now();
// « Ce soir » = début entre 17 h et 6 h, heure de Paris (23/11/2026 : une dégustation à midi apparaissait « en ce moment ce soir »).
const heureParis = (iso) => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
// Panel tour 21 (concurrents : « le 109 » ne trouvait rien alors que 7 fiches renvoient vers le109.nice.fr) : le nom de domaine de la
// billetterie ou de la page officielle, quand il mêle lettres et chiffres (« le109 »), est ajouté au texte cherché, coupé en mots
// (« le 109 »). Tiré des liens de la fiche, rien d'inventé.
export const motsDomaines = (s) => [...new Set([s?.url, ...(s?.offres || []).map((o) => o?.url)].map((u) => { try { return new URL(u).hostname.replace(/^www\./, '').split('.')[0]; } catch { return ''; } })
  .filter((x) => /[a-z]/.test(x) && /\d/.test(x)).map((x) => x.replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2')))].join(' ');
// Panel tour 21 (concurrents : l'after Kosma de 6 h à 11 h du 1er janvier marqué « En journée ») : une soirée qui se dit « after » et
// commence entre 6 h et 8 h du matin est la fin de la nuit, pas un événement de journée.
// Contrôle terrain du 30/12/2026 (réveillon de Valberg, de 16 h 30 à 2 h, DJ set, rangé « En journée ») : commencer l'après-midi et finir
// après minuit, c'est une soirée.
export const duSoir = (s) => { const h = heureParis(s.debut); return Number.isNaN(h) || h >= 17 || h < 6 || (h >= 14 && finConnue(s) && heureParis(s.fin) < 6) || (h < 8 && /\bafter\b|afterparty|after-party/i.test(`${s.nom || ''} ${(s.tags || []).join(' ')}`)); };
// Événement de journée (commence entre 6 h et 17 h) : gardé, avec une pastille et un menu « Moment » pour le distinguer de la nuit.
export const enJournee = (s) => !s.heureInconnue && !duSoir(s);
export const soireesCeSoir = (soirees = []) => {
  // 12/12/2026 (contrôle terrain, lot C : CLS 0,27 sur /soirees-techno/ ordinateur) : même nuit que le navigateur (app.js,
  // soireeDeCeSoir : date de Paris 6 h avant). Un after de 5 h du matin est de la nuit d'hier : la section n'apparaît plus
  // après coup au-dessus de l'agenda.
  const nuitDe = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(ms - 6 * 3600e3));
  const auj = nuitDe(GENERE), DUREE = 6 * 3600e3, d = (s) => Date.parse(s.debut);
  return soirees.filter((s) => nuitDe(d(s)) === auj && d(s) + DUREE > GENERE && duSoir(s)).sort((a, b) => (d(b) <= GENERE) - (d(a) <= GENERE) || d(a) - d(b)); // en cours d'abord, puis par heure
};
// Pastille « Ce soir · N soirées » du bandeau, écrite dès la page (comme app.js) : elle n'apparaît plus après coup (CLS).
const texteCeSoir = (t, soirees, lang) => { const soir = soireesCeSoir(soirees); if (!soir.length) return ''; const live = soir.filter((s) => Date.parse(s.debut) <= GENERE).length;
  const nb = (n) => (n === 1 ? t.js.soiree : lang === 'ar' ? soireesAr(n) : t.js.soirees.replace('{n}', n));
  return live ? `${t.js.live} · ${nb(live)}` : `${t.js.ceSoir} · ${nb(soir.length)}`; };
const ceSoir = (t, soirees = [], base = '', lang = 'fr') => {
  const d = (s) => Date.parse(s.debut);
  const soir = soireesCeSoir(soirees);
  const live = soir.filter((s) => d(s) <= GENERE), tard = soir.filter((s) => d(s) > GENERE);
  const nb = (n) => (n === 1 ? t.js.soiree : lang === 'ar' ? soireesAr(n) : t.js.soirees.replace('{n}', n)); // panel tour 32 : « 6 حفلات »
  // 08/12/2026 (panel tour 5) : jamais de titre vide (lu « vide » par les lecteurs d'écran) : « Pas de soirée annoncée ».
  const groupe = (nom, l) => `<div class="groupe-soir" data-groupe="${nom}"${l.length ? '' : ' hidden'}><h3>${nom === 'live' ? '<i class="point"></i>' : ''}<span>${esc(l.length ? `${nom === 'live' ? t.js.live : t.js.plusTard} · ${nb(l.length)}` : (PAS_ANNONCEE[lang] || PAS_ANNONCEE.fr))}</span></h3><div class="rangee">${espacerMemesAffiches(l).map((s) => carte(s, { t, base, lang })).join('')}</div>${l.length > 8 ? `<button type="button" class="bouton contour voir-tout-soir">${lang === 'fr' ? `Voir les ${l.length - 8} autres soirées` : `+ ${l.length - 8}`}</button>` : ''}</div>`;
  return `<section id="ce-soir" class="ce-soir"${soir.length ? '' : ' hidden'}>
  <div class="tete"><p class="etiquette${live.length || !soir.length ? '' : ' sans-direct'}" data-direct="${esc(t.ceSoirEtiquette)}"><i class="point"></i>${esc(live.length || !soir.length ? t.ceSoirEtiquette : t.js.ceSoir)}</p><h2>${t.ceSoirH2}</h2><p>${esc(t.ceSoirP)}</p></div>
  ${groupe('live', live)}
  ${groupe('tard', tard)}
</section>${soir.length ? `<script>${SCRIPT_CS}</script>` : ''}`;
};

const champRecherche = (t, id = 'recherche', lang = 'fr') => `<div class="recherche" role="search" aria-label="${esc(NOM_RECHERCHE.agenda[lang] || NOM_RECHERCHE.agenda.fr)}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><input id="${id}" type="search" name="q" placeholder="${esc(t.placeholder)}"${t.placeholderCourt ? ` data-ph-court="${esc(t.placeholderCourt)}"` : ''} aria-label="${esc(t.rechercher)}" autocomplete="off" enterkeyhint="search"><button type="button" class="effacer" aria-label="${esc(t.effacer)}" hidden>×</button></div>`;

// 09/12/2026 (panel tour 8) : /nouvel-an/ triait par heure, les réveillons sans billetterie (L'Antre, High Club…) passaient
// avant ceux qu'on peut acheter. Dans un même jour, les soirées avec un vrai bouton Billets d'abord, puis l'ordre habituel.
// 09/12/2026 (panel tour 9) : ce tri cassait l'ordre des heures (« réservables en tête sans explication »). L'ordre
// chronologique d'abord (heure inconnue en fin de journée, jamais devinée) ; la priorité aux soirées avec Billets ne joue
// plus qu'à heure égale.
const debutTri = (s) => (s?.heureInconnue ? Infinity : (Date.parse(s?.debut) || Infinity));
// 09/12/2026 (panel tour 10, régression 2.06.01) : sur une page d'un seul jour (/nouvel-an/, Noël, Saint-Valentin…), on vient
// choisir SON réveillon : les soirées réservables avec une vraie affiche passent d'abord, puis l'ordre des heures. Les journées
// de l'agenda général gardent l'ordre des heures (option `reservablesDabord` absente).
export const reservableAvecAffiche = (s) => !!(avecAffiche(s) && aBilletterie(s));
// 09/12/2026 (panel tour 11 : « un tiers des cartes sans affiche, ça fait amateur ») : règle claire, testée
// (tests/panel11-site.test.mjs) : l'agenda général (accueil, Ce soir, villes) garde l'ordre des heures ; les listes à thème
// (styles, sélections, « Le même soir », « Même style ») mettent à même jour les cartes avec une vraie affiche d'abord
// (option `afficheDabord`), puis l'ordre des heures.
// Panel tour 15 (organisateurs, jeunes : le programme du mois de L'Antre en 1re carte de /soirees-techno/ et en tête de /after/) :
// une affiche-programme (plusieurs dates sur une image) ne compte pas comme une vraie affiche : jamais devant une soirée qui a la sienne.
export const avecAffiche = (s) => !!s?.affiche && !s.programme && !estProgramme(s.affiche);
// Panel tour 18 : une carte « avec visuel » = vraie affiche, ou vraie photo du lieu (jamais le billet texte).
export const aVisuel = (s) => avecAffiche(s) || !!photoVraieDuLieu(s);
// Panel tour 18 (jeunes, autres : Gare Croisette, billet « SOIRÉE », en 1re carte du jeudi devant Pony Pony et son affiche) : la
// 1re carte d'une journée est une carte avec visuel dès que la journée en a une ; le reste garde son ordre (heures).
// Panel tour 20 (jeunes, autres, concurrents : « SOIRÉE », « HARD TECHNO » en 2e et 3e carte du jeudi, devant High Club et son image) :
// dans une journée, TOUTES les cartes avec visuel passent d'abord (chacune dans l'ordre d'avant), puis les billets texte.
export const visuelEnTete = (l = []) => [...l.filter(aVisuel), ...l.filter((s) => !aVisuel(s))];
// /after/ (panel tour 18 : deux grands billets « TECHNO » puis « HOUSE » en tête) : les soirées avec visuel d'abord, puis les autres,
// chacune dans l'ordre des dates.
// Panel tour 19 (jeunes, concurrents : 31/12 et 01/01 en tête, avant le 13/12) : l'ordre des dates d'abord ; le visuel d'abord
// SEULEMENT à date égale (même nuit).
export const ordreAfter = (l = []) => l.map((s, i) => [s, i]).sort((a, b) => String(a[0].jour || '').localeCompare(String(b[0].jour || '')) || Number(aVisuel(b[0])) - Number(aVisuel(a[0])) || (debutTri(a[0]) - debutTri(b[0]) || 0) || a[1] - b[1]).map(([s]) => s);
// Panel tour 19 (jeunes, curieux : /ce-soir/ ouvrait sur le billet « PARTY » de Gare Croisette avant l'affiche de Pony Pony) : la règle
// « 1re carte du jour avec visuel » appliquée à une liste de plusieurs jours, journée par journée (l'ordre des jours est gardé).
export const visuelEnTeteParJour = (l = []) => { const jours = []; for (const s of l) { const d = jours.find((x) => x[0] === s.jour); if (d) d[1].push(s); else jours.push([s.jour, [s]]); } return jours.flatMap(([, x]) => visuelEnTete(x)); };
export const ordreDuJour = (l, { reservablesDabord = false, afficheDabord = false } = {}) => l.map((s, i) => [s, i]).sort((a, b) => (reservablesDabord ? Number(reservableAvecAffiche(b[0])) - Number(reservableAvecAffiche(a[0])) : 0) || (afficheDabord ? Number(avecAffiche(b[0])) - Number(avecAffiche(a[0])) : 0) || (debutTri(a[0]) - debutTri(b[0]) || 0) || Number(aBilletterie(b[0])) - Number(aBilletterie(a[0])) || a[1] - b[1]).map(([s]) => s);
// Panel tour 19 (autres : /noel/, « Ailleurs en France », le 18/12 avant le 12/12, l'heure inconnue passait en fin de liste) : une liste
// de plusieurs jours est rangée par jour d'abord, puis par l'ordre du jour.
export const ordreParJours = (l = [], o = {}) => { const j = {}; for (const s of l) (j[s.jour || ''] ||= []).push(s); return Object.keys(j).sort().flatMap((k) => ordreDuJour(j[k], o)); };
// Panel tour 15 (jeunes, autres : 1re carte de /noel/, de Monaco, de /soirees-etudiantes/ = vignette sans affiche, alors qu'une
// soirée avec sa vraie affiche suit 1 ou 2 jours plus tard) : sur les pages à thème et les pages de ville, quand la 1re journée
// n'a aucune vraie affiche et que la suivante (2 jours au plus) en a une, les deux journées s'ouvrent ensemble, titrées
// « Jeudi 17 et vendredi 18 décembre », les soirées avec affiche d'abord (chaque carte garde sa date). Rien n'est retiré.
const ET_JOURS = { fr: ' et ', en: ' and ', it: ' e ', es: ' y ', zh: '和', ar: ' و' };
export function joursDOuverture(entrees, { ouvrirSurAffiche = false } = {}) {
  const e = [...entrees].sort((a, b) => a[0].localeCompare(b[0]));
  // Panel tour 20 (jeunes : /soirees-techno/ « Jeudi 10 décembre et vendredi 11 décembre », Brodinski du 11 avant Je Dis Techno du 10) :
  // deux journées ne sont plus jamais fusionnées sous un même titre ; chaque jour garde son en-tête et ses soirées, visuels d'abord.
  if (ouvrirSurAffiche !== 'fusion' || e.length < 2) return e.map(([j, l]) => [j, l, null]);
  const [[j1, l1], [j2, l2]] = e, ecart = (Date.parse(`${j2}T12:00:00Z`) - Date.parse(`${j1}T12:00:00Z`)) / 864e5;
  if (l1.some(avecAffiche) || !l2.some(avecAffiche) || ecart > 2) return e.map(([j, l]) => [j, l, null]);
  // Panel tour 16 (jeunes, Monaco : « Jeudi 17 et vendredi 18 » listait vendredi avant jeudi) : ordre des jours strict ; les
  // affiches d'abord seulement à l'intérieur d'un même jour.
  return [[j1, [...ordreDuJour(l1, { afficheDabord: true }), ...ordreDuJour(l2, { afficheDabord: true })], j2], ...e.slice(2).map(([j, l]) => [j, l, null])];
}
// Panel tour 23 (autres, jeunes : /soirees-techno/ s'ouvrait sur le billet texte de Je-Dis-Techno alors que Brodinski, La Tocardise
// ont leur affiche ; /soirees-cannes/ : 1re affiche 11 jours plus loin) : sur les pages à thème et de ville, quand la 1re journée n'a
// aucune carte avec visuel, la 1re carte avec visuel de la page (dans l'ordre des dates) passe en tête, dans un bloc à part titré
// « À l'affiche · <sa date> » (jamais sous le titre d'un autre jour) ; les journées gardent ensuite leur ordre, sans doublon.
export const A_L_AFFICHE = { fr: "À l'affiche", en: 'Featured', it: 'In evidenza', es: 'Destacada', zh: '精选', ar: 'مختارة' };
export function uneEnTete(entrees, { actif = true } = {}) {
  if (!actif || !entrees.length || entrees[0][1].some(aVisuel)) return { une: null, entrees };
  const k = entrees.findIndex(([, l]) => l.some(aVisuel)); if (k < 0) return { une: null, entrees };
  const une = entrees[k][1].find(aVisuel);
  return { une, entrees: entrees.map(([j, l, j2], i) => [j, i === k ? l.filter((s) => s !== une) : l, j2]).filter(([, l]) => l.length) };
}
function agenda(soirees, { t, base, lang, filtresVille = true, filtreStyle = true, rechercheIci = true, stylesRapides = true, reservablesDabord = false, afficheDabord = false, ouvrirSurAffiche = false }) {
  const parJour = {};
  for (const s of soirees) (parJour[s.jour] ||= []).push(s);
  for (const l of Object.values(parJour)) l.splice(0, l.length, ...espacerMemesAffiches(ordreDuJour(l, { reservablesDabord, afficheDabord })));
  const titreJours = (j, j2) => { const a = dateLongue(`${j}T12:00:00Z`, t); if (!j2) return a; const b = dateLongue(`${j2}T12:00:00Z`, t); return `${a}${ET_JOURS[lang] || ET_JOURS.fr}${/^(fr|it|es)$/.test(lang) ? b.charAt(0).toLowerCase() + b.slice(1) : b}`; };
  const { une, entrees } = uneEnTete(joursDOuverture(Object.entries(parJour), { ouvrirSurAffiche }).map(([jour, l, j2]) => [jour, visuelEnTete(espacerMemesAffiches(l)), j2]), { actif: !!ouvrirSurAffiche });
  const jours = (une ? `<section class="jour jour-une" data-jour="${une.jour}"><h2>${esc(`${A_L_AFFICHE[lang] || A_L_AFFICHE.fr}${DEUXP(lang)}${dateLongue(`${une.jour}T12:00:00Z`, t)}`)}</h2><div class="grille">${carte(une, { t, base, lang, enListe: true })}</div></section>\n` : '') + entrees.map(([jour, l, j2], i) => `<section class="jour${j2 ? ' jours-ouverture' : ''}" data-jour="${jour}"${j2 ? ` data-jours="${jour} ${j2}"` : ''}><h2>${esc(titreJours(jour, j2))}</h2><div class="grille">${l /* panel tour 19 : deux jours ouverts ensemble (« Jeudi 10 et vendredi 11 ») : la 1re carte est aussi une carte avec visuel ; les autres gardent l'ordre des jours, chaque carte porte sa date */.map((s) => carte(s, { t, base, lang, enListe: true })).join('\n')}</div></section>${i ? '' : `<script>${SCRIPT_JF}</script>`}`).join('\n');
  // Chaque filtre est un menu déroulant (une seule barre sur ordinateur) ; dans la feuille mobile, ils sont tous ouverts.
  const TITRES = { quand: t.quandL, moment: t.momentL, ville: t.ou, style: t.stylesL, prix: t.prixL, acces: t.accesL, tri: t.trierL };
  const groupe = (f, valeurs, libelles) => `<details class="filtre" data-bloc="${f}"><summary><span>${esc(TITRES[f])}</span><b class="choix">${esc(libelles[0])}</b></summary><div class="groupe" data-filtre="${f}">${valeurs.map((v, i) => `<button type="button"${i ? '' : ' class="actif"'} data-v="${v}"${v === 'favoris' ? ` aria-label="${esc(libelles[i])}">${ICO_FAV}` : '>'}${esc(libelles[i])}</button>`).join('')}</div></details>`;
  const styles = STYLES_MUSIQUE.map((x) => x.cle).filter((k) => soirees.some((s) => s.styles.includes(k)));
  return `<section id="agenda" class="agenda">
  <div class="filtres-place"><div class="filtres" role="toolbar" aria-label="${esc(t.js.filtres)}">
    <div class="vues"><button type="button" class="fermer-filtres">${esc(t.js.fermer)}</button></div>
    ${rechercheIci ? champRecherche(t, 'recherche', lang) : ''}
    ${(() => { // Pastilles toujours visibles sur téléphone (quand, ville) ; le reste dans « Plus de filtres » (08/12/2026).
      const rang = (f, vals, libs) => `<div class="groupe rapide" data-filtre="${f}">${vals.map((v, i) => `<button type="button"${i ? '' : ' class="actif"'} data-v="${v}">${esc(libs[i])}</button>`).join('')}</div>`;
      const plus = { fr: 'Plus de filtres', en: 'More filters', it: 'Altri filtri', es: 'Más filtros', zh: '更多筛选', ar: 'مرشحات أكثر' }[lang] || 'Plus de filtres';
      const stylesR = STYLES_MUSIQUE.map((x) => x.cle).filter((k) => soirees.some((s) => s.styles.includes(k)));
      return `<div class="rapides">${filtresVille ? rang('ville', ['tout', ...VILLES.map((v) => v.toLowerCase()), 'var'], [t.partout, t.villes.nice, t.villes.cannes, t.villes.monaco, t.villes.antibesCourt, t.var]) : ''}${filtreStyle && stylesRapides && stylesR.length > 1 ? rang('style', ['tout', ...stylesR], [t.sons[0], ...stylesR.map((k) => nomStyle(k, t, lang))]) : ''}<button type="button" class="plus-filtres"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M3 5h18M6 12h12M10 19h4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>${esc(plus)}</button></div>`; })()}
    <div class="menus">
    ${groupe('quand', ['tout', 'soir', 'weekend', 'semaine', 'favoris'], [...t.quand, t.favoris]).replace('</div></details>', `<label class="choix-date"><span>${esc(t.choisirDate)}</span><input type="date" min="${cle(new Date().toISOString())}"></label></div></details>`)}
    ${filtresVille ? groupe('ville', ['tout', ...VILLES.map((v) => v.toLowerCase()), 'var', 'autres'], [t.partout, t.villes.nice, t.villes.cannes, t.villes.monaco, t.villes.antibesCourt, t.var, t.ailleurs]) : ''}
    ${filtreStyle && styles.length > 1 ? groupe('style', ['tout', ...styles], [t.sons[0], ...styles.map((k) => nomStyle(k, t, lang))]) : ''}
    ${soirees.some(enJournee) ? groupe('moment', ['tout', 'nuit', 'jour'], t.moments) : ''}
    ${groupe('prix', ['tout', 'gratuit', '10'], t.prix)}
    ${groupe('acces', ['tout', 'pres', 'tram', 'train', 'bus', 'parking'], t.acces)}
    ${groupe('tri', ['date', 'prix', 'demande'], t.tris)}
    <p class="nb-res" aria-live="polite"></p>
    <button type="button" class="reinit-filtres" hidden>${esc({ fr: 'Tout effacer', en: 'Clear all', it: 'Cancella tutto', es: 'Borrar todo', zh: '清除全部', ar: 'مسح الكل' }[lang] || 'Tout effacer')}</button>
    </div>
  </div></div>
  <div class="liste" id="liste-soirees" tabindex="-1">
  ${jours || `<p class="vide">${esc(t.vide)}</p>`}
  <p class="vide" id="aucune" data-vide="${esc(t.vide)}" hidden>${esc(t.aucune)}</p>
  </div>
</section>`;
}

function blocPartenaires({ t, tr, T, base, partenaires }) {
  const P = (partenaires || lire(path.join(ROOT, 'contenus', 'partenaires.json'), { liste: [] }).liste || []).filter((x) => x.fichier);
  if (!P.length) return '';
  return `<section class="qui partenaires reveal">
  <p class="etiquette">${esc(t.partEtiquette)}</p>
  <h2>${t.partH2(esc(T.nbPartenaires))}</h2>
  <p>${esc(t.partP)}</p>
  ${(() => { // 24 logos visibles, les autres dans un dépliant (163 logos rendaient la page interminable sur mobile)
    const logo = (x, i) => { const img = `<img src="${base}${esc(x.fichier)}" alt="${esc(x.nom || 'Partenaire Teufy')}" loading="lazy" width="80" height="80">`; return x.instagram ? `<a href="https://www.instagram.com/${esc(x.instagram)}/" target="_blank" rel="noopener" title="${esc(x.nom || x.instagram)}" style="--i:${i % 12}">${img}</a>` : `<span style="--i:${i % 12}">${img}</span>`; };
    const N = 24;
    return `<div class="logos">${P.slice(0, N).map(logo).join('')}</div>${P.length > N ? `<details class="logos-plus"><summary>${esc(tr ? tr("Voir tous les partenaires") : t.etPlus)} <span>+${P.length - N}</span></summary><div class="logos">${P.slice(N).map(logo).join('')}</div></details>` : `<p class="et-plus">${esc(t.etPlus)}</p>`}`; })()}
</section>`;
}

const chiffres = (t, T, nb) => `<ul class="chiffres">
    <li><strong data-compte="${esc(nb)}">${esc(nb)}</strong><span>${esc(t.chiffres[0])}</span></li>
    <li><strong data-compte="${esc(T.nbPartenaires)}" data-suffixe="+">${esc(T.nbPartenaires)}+</strong><span>${esc(t.chiffres[1])}</span></li>
    <li><strong data-compte="10" data-prefixe="~">~10</strong><span>${esc(t.chiffres[2])}</span></li>
  </ul>`;

function blocTeufy({ t, T, base, lang }, nb) {
  return `<section class="qui reveal">
  <p class="etiquette">${esc(t.teufyEtiquette)}</p>
  <h2>${t.teufyH2}</h2>
  <p>${t.teufyP}</p>
  ${chiffres(t, T, nb)}
  <a class="lien" href="${base}${pre(lang)}a-propos/">${esc(t.teufyLien)}</a>
</section>`;
}


// Bloc « Tu fais vivre la nuit ? » : partenaires, ambassadeurs, BDE.
// « Travaille avec Teufy » : trois portes d'entrée en photo, avec ce que chacun y gagne et un vrai bouton.
const PROS = [
  ['partenaires/', 0, 'Clubs, organisateurs, artistes', 'Fais connaître tes soirées', "Ta soirée mise en avant sur le site et sur Instagram, devant ceux qui cherchent où sortir ce soir.", 'Devenir partenaire'],
  ['ambassadeurs/', 1, 'Ambassadeurs', 'Rejoins la team', "Tu connais toutes les soirées avant tout le monde ? Représente Teufy dans ta ville ou ton école.", 'Postuler'],
  ['bde/', 2, 'BDE et associations', 'Des soirées étudiantes en grand', "On t'aide à faire connaître et à organiser vos soirées, avec notre réseau de clubs partenaires.", 'Organiser avec Teufy'],
];
const blocPros = ({ tr, base, lang }) => `<section class="pros reveal">
  <p class="etiquette">${esc(tr('Pros'))}</p>
  <h2>${tr('Travaille avec <em>Teufy</em>')}</h2>
  <div class="pros-cartes">${PROS.map(([c, k, et, titre, texte, bouton], i) => { const a = AFFICHES_COLLAGE.length >= 6 ? AFFICHES_COLLAGE[k] : ''; return `<a class="pro${a ? '' : ' sans-photo'}" href="${base}${pre(lang)}${c}#contact" style="--i:${i}">${a ? `<img src="${base}${a.replace(/\.jpg$/, '-800.webp')}" alt="" width="800" height="1000" loading="lazy" decoding="async">` : ''}<span><i class="pro-et">${esc(tr(et))}</i><strong>${esc(tr(titre))}</strong><em class="pro-texte">${esc(tr(texte))}</em><b class="pro-bouton">${esc(tr(bouton))}</b></span></a>`; }).join('')}</div>
</section>`;

const blocFaq = (titre, faq) => `<section class="qui faq reveal"><h2>${titre}</h2>${faq.map(([q, r]) => `<details><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('')}</section>`;
const ldFaq = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })) });

// Fond du hero : la vidéo du port de Monaco (muette, en boucle) ou une photo.
const fond = (base, photo, video, alt) => (video
  ? `<video class="hero-photo" autoplay muted loop playsinline preload="none" poster="${base}site/img/equipe/${photo}-600.webp" aria-label="${esc(alt)}"><source src="${base}site/img/equipe/${photo}.mp4" type='video/mp4; codecs="avc1.64001F"'>${existsSync(path.join(SITE, 'img', 'equipe', `${photo}.webm`)) ? `<source src="${base}site/img/equipe/${photo}.webm" type="video/webm">` : ''}</video>`
  : image(base, `site/img/${PHOTOS.includes(photo) || existsSync(path.join(SITE, 'img', `${photo}.jpg`)) ? '' : 'equipe/'}${photo}.jpg`, { alt, sizes: TAILLE_HERO, attrs: 'class="hero-photo" fetchpriority="high"' }));
// Sur ordinateur, la photo du hero est une carte à droite (jamais étirée, donc jamais floue) ; sur mobile, elle est en fond.
const TAILLE_HERO = '(min-width:980px) 560px, 100vw';

// Collage d'affiches (soirées à venir, un lot différent par page) ou de logos partenaires, à droite des en-têtes sans photo.
let AFFICHES_COLLAGE = [];
// Photos libres des spots pour un date (outils/photos-spots.mjs) : fichier, auteur, licence, source.
// Photos libres des villes (outils/photos-spots.mjs) : dernier recours pour une soirée sans aucune image.
const PHOTOS_VILLES = new Map(Object.entries(lire(path.join(ROOT, 'contenus', 'villes-photos.json'), {})).filter(([, p]) => p.fichier && existsSync(path.join(ROOT, p.fichier.replace(/\.jpg$/, '-480.webp')))).map(([v, p]) => [sansAccent(v.replace(/\s*\(.*\)/, '')).replace(/[^a-z]/g, ''), p]));
const photoVille = (ville) => { const k = sansAccent(String(ville || '')).replace(/[^a-z]/g, ''); if (!k) return null; if (PHOTOS_VILLES.has(k)) return PHOTOS_VILLES.get(k); for (const [n, p] of PHOTOS_VILLES) if (n.length >= 4 && k.startsWith(n)) return p; return null; };
const PHOTOS_SPOTS = Object.fromEntries(Object.entries(lire(path.join(ROOT, 'contenus', 'spots-photos.json'), {})).filter(([, p]) => p.fichier && existsSync(path.join(ROOT, p.fichier))));
// Fiche pratique du lieu d'une soirée (dress code, âge, prix des verres), si le lieu est dans l'annuaire des clubs et bars.
let DETAILS_LIEUX = new Map();
// 09/12/2026 (panel tour 8 : streetAddress sur 25 fiches sur 81) : adresse du lieu reprise de sa fiche Teufy (lieux de nuit,
// adresses relevées) quand la soirée n'en donne pas, ou lue dans le nom du lieu quand la source l'y a mise (« High Club, 45 Prom.
// des Anglais, 06000 Nice »). Jamais devinée : une adresse sans numéro ni nom de voie n'est pas reprise.
let ADRESSES_LIEUX = new Map();
const RE_VOIE = /\d+\s*(?:bis|ter)?,?\s*(?:rue|av\.?|avenue|bd|boulevard|bvd|prom\.?|promenade|quai|place|pl\.|chemin|ch\.|route|rte|all[ée]e|cours|impasse|port|esplanade|square|traverse|montée|corniche|parvis)\b/i;
export const adressesDesLieux = (lieux = []) => new Map((lieux || []).filter((l) => l?.nom && RE_VOIE.test(l.adresse || '') && normLieu(l.nom).length >= 3).map((l) => [normLieu(l.nom), String(l.adresse).trim()]));
// Panel tour 22 (autres : Ben Carter au Dix-Huit sans streetAddress, alors qu'une autre soirée du même lieu écrit « Le Dix‑Huit,
// 18 boulevard Carabacel, Nice ») : l'adresse écrite par la source d'une soirée (dans son lieu ou son champ adresse, avec numéro
// et voie) sert aux autres soirées du même lieu. Deux adresses différentes pour un même lieu : aucune (jamais deviner laquelle).
export const adressesDesSoirees = (soirees = []) => {
  const vu = new Map();
  for (const x of soirees || []) {
    const brut = String(x?.lieu || ''), k = normLieu(brut.split(',')[0]); if (k.length < 4) continue;
    const ici = brut.split(',').slice(1).map((y) => y.trim()).find((y) => RE_VOIE.test(y));
    const a = ici ? brut.slice(brut.indexOf(ici)).trim() : RE_VOIE.test(x.adresse || '') ? String(x.adresse).trim() : '';
    if (!a) continue;
    const n = sansAccent(a).match(/^\d+\s*(?:bis|ter)?\s*,?\s*[a-z.]+\s+[^,\d]+/)?.[0].replace(/[^a-z0-9]+/g, ' ').trim() || a;
    const d = vu.get(k); if (!d) vu.set(k, [a, n]); else if (d[1] !== n) vu.set(k, [null, n]);
  }
  return new Map([...vu].filter(([, v]) => v[0]).map(([k, v]) => [k, v[0]]));
};
export const adresseDuLieu = (s = {}, carte = ADRESSES_LIEUX) => {
  const brut = String(s.lieu || ''), k = normLieu(brut.split(',')[0]);
  const ici = brut.split(',').slice(1).map((x) => x.trim()).find((x) => RE_VOIE.test(x));
  if (ici) return brut.slice(brut.indexOf(ici)).trim();
  if (!k) return '';
  return carte.get(k) || [...carte].find(([n]) => n.length >= 4 && (k.startsWith(n) || n.startsWith(k)) && Math.min(n.length, k.length) >= 5)?.[1] || ''; };
const normLieu = (x) => sansAccent(String(x || '')).replace(/\b(le|la|les|l|club|bar|the)\b/g, '').replace(/[^a-z0-9]/g, '');
const detailsDuLieu = (s) => DETAILS_LIEUX.get(normLieu(s.lieu)) || null;
// Version affichable d'une image (affiche, actu, post, photo) : la WebP la plus adaptée qui existe.
const visuelHero = (rel) => [800, 480, 400, 600].map((l) => rel.replace(/\.(jpe?g|png)$/i, `-${l}.webp`)).find((f) => f !== rel && existsSync(path.join(ROOT, f))) || rel;
// Panel tour 13 (jeunes : l'affiche-programme du mois de L'Antre en tête de page, en pleine largeur, deux fois de suite) : une
// affiche de programme (marque affiche_programme du lot données, ou même image pour plusieurs soirées) n'est jamais une grande
// image de tête de page (collage, carte vedette), reste une petite vignette dans les cartes et jamais deux fois côte à côte.
let PROGRAMMES = new Set();
export function marquerProgrammes(soirees = []) {
  const n = new Map();
  for (const x of soirees) if (x.affiche) { const e = empreinteAffiche(x.affiche); n.set(e, (n.get(e) || 0) + 1); }
  PROGRAMMES = new Set();
  for (const x of soirees) if (x.affiche) { const e = empreinteAffiche(x.affiche); x.programme = x.afficheProgramme === true || n.get(e) >= 2 || afficheLueProgramme(path.join(ROOT, x.affiche)) /* panel tour 17 : texte lu « prog », « PROGRAMMATION », « before & after » */; if (x.programme) PROGRAMMES.add(e); }
  return soirees;
}
export const estProgramme = (rel) => !!rel && PROGRAMMES.has(empreinteAffiche(rel));
// Panel tour 16 : affiche-programme d'une soirée (marque des données, programme repéré au build, ou image lue avec plusieurs dates).
export const afficheEstProgramme = (s) => !!s?.affiche && (s.programme === true || s.afficheProgramme === true || estProgramme(s.affiche));
// Jamais deux cartes de suite avec la même image (dans une journée, une rangée, les suggestions) : l'ordre change le moins possible.
export function espacerMemesAffiches(l = []) {
  const r = [...l], k = (x) => (x?.affiche ? empreinteAffiche(x.affiche) : '');
  for (let i = 1; i < r.length; i++) if (k(r[i]) && k(r[i]) === k(r[i - 1])) { const j = r.findIndex((x, m) => m > i && k(x) !== k(r[i - 1])); if (j > i) r.splice(i, 0, r.splice(j, 1)[0]); }
  return r;
}
// Contrôle terrain du 19/12/2026 (D-03 : à 2 h, /ce-soir/ gardait en tête les affiches de soirées finies à minuit) : fin de chaque
// affiche de ce soir (data-fin), lue par le navigateur qui cache l'image une fois la soirée finie (site/app.js).
let FIN_AFFICHE = new Map();
const collage = (base, k, logos = null, images = null, seules = false) => {
  const fins = FIN_AFFICHE; FIN_AFFICHE = new Map(); // valable pour le seul collage qui suit (en-tête de /ce-soir/)
  const imgs = (images || []).filter(Boolean).filter((a) => !estProgramme(a)).filter((a, i, l) => l.findIndex((b) => empreinteAffiche(b) === empreinteAffiche(a)) === i).filter((a) => { const f = visuelHero(a); const d = /\.jpe?g$/i.test(a) ? tailleJpeg(path.join(ROOT, a)) : null; return (!d || d[1] / d[0] >= 0.7) && (!/\.webp$/.test(f) || largeurWebp(path.join(ROOT, f)) >= 480); }).slice(0, 3); // jamais d'image trop petite (floue)
  // Fiches (artistes…) : seulement leurs propres affiches, jamais celles d'autres soirées pour remplir.
  // Panel tour 12 (/after/ : XMASROC, Brodinski, Fat Cat en tête alors qu'aucune n'est un after) : une page qui donne sa liste
  // d'affiches (styles, sélections, after, villes…) n'en montre jamais d'autres pour compléter le collage, même s'il en a moins de 3.
  if (seules || (Array.isArray(images) && !logos)) return imgs.length ? `<div class="collage collage-${Math.min(3, imgs.length)}" aria-hidden="true">${imgs.slice(0, 3).map((a, i) => `<img src="${base}${esc(visuelHero(a))}" alt="" width="400" height="500" loading="lazy" style="--i:${i}"${fins.get(a) ? ` data-fin="${fins.get(a)}"` : ''}>`).join('')}</div>` : '';
  if (imgs.length === 3) return `<div class="collage" aria-hidden="true">${imgs.map((a, i) => `<img src="${base}${esc(visuelHero(a))}" alt="" width="400" height="500" loading="lazy" style="--i:${i}">`).join('')}</div>`;
  if (logos) return `<div class="collage logos-collage" aria-hidden="true">${logos.slice(0, 12).map((f, i) => `<img src="${base}${esc(f)}" alt="" width="160" height="160" loading="lazy" style="--i:${i}">`).join('')}</div>`;
  const l = AFFICHES_COLLAGE.length ? [0, 1, 2].map((i) => AFFICHES_COLLAGE[(k * 3 + i) % AFFICHES_COLLAGE.length]) : [];
  return l.length ? `<div class="collage" aria-hidden="true">${l.map((a, i) => `<img src="${base}${a.replace(/\.jpg$/, '-800.webp')}" alt="" width="400" height="500" loading="lazy" style="--i:${i}">`).join('')}</div>` : '';
};
const ICO_PARTAGE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const boutonPartage = (label, cls = '') => `<button type="button" class="partager icone-rond${cls ? ` ${cls}` : ''}" aria-label="${esc(label)}" title="${esc(label)}">${ICO_PARTAGE}</button>`;
// Affiches à mettre en tête de page (08/12/2026, revue visuelle : premier écran sans aucune soirée sur l'accueil, les villes et
// les styles) : les soirées des 7 prochains jours qui ont une affiche, les plus attendues d'abord.
// 08/12/2026 (panel tour 4) : l'affiche de L'Antre revenait deux fois dans le collage de la page Techno : même image sous
// deux noms de fichier (deux soirées) et lieu écrit « L'Antre » / « L’Antre ». Une affiche = son contenu (empreinte du
// fichier), un lieu = son nom normalisé.
const EMPREINTES = new Map();
export const empreinteAffiche = (rel) => {
  if (!rel) return '';
  if (!EMPREINTES.has(rel)) { let e = rel; try { e = createHash('sha1').update(readFileSync(path.join(ROOT, rel))).digest('hex'); } catch { /* fichier absent : son nom */ } EMPREINTES.set(rel, e); }
  return EMPREINTES.get(rel);
};
const memeTete = (x, y) => empreinteAffiche(y.affiche) === empreinteAffiche(x.affiche) || (y.lieu && normLieu(y.lieu) && normLieu(y.lieu) === normLieu(x.lieu));
export const affichesTete = (soirees, now = new Date()) => soirees.filter((x) => x.affiche && !x.programme && Date.parse(x.debut) < now.getTime() + 7 * 864e5).sort((a, b) => (b.buzz ?? 0) - (a.buzz ?? 0)).concat(soirees.filter((x) => x.affiche && !x.programme && Date.parse(x.debut) >= now.getTime() + 7 * 864e5)).filter((x, i, l) => l.findIndex((y) => memeTete(x, y)) === i).map((x) => x.affiche).slice(0, 8); // une affiche par lieu (la même affiche de semaine revenait deux fois)
// Panel tour 3 (08/12/2026) : sur ordinateur (1440x900), le premier écran de l'accueil ne montrait aucune soirée (le collage
// d'affiches est décoratif, la liste commence sous les filtres). Les 3 prochaines soirées avec une vraie affiche (une par lieu,
// dans l'ordre des dates) prennent la place du collage à droite du titre ; sur téléphone, rien ne change.
// Panel tour 16 (autres, organisateurs : la grille-programme du mois de L'Antre en 3e vignette « Prochaines soirées » de l'accueil) :
// une affiche-programme ne compte pas comme une vraie affiche, ici non plus (avecAffiche).
export const prochainesHero = (soirees, now = new Date(), n = 3) => soirees.filter((x) => avecAffiche(x) && x.id && Date.parse(x.debut) + 6 * 3600e3 > now.getTime())
  .sort((a, b) => a.debut.localeCompare(b.debut)).filter((x, i, l) => l.findIndex((y) => memeTete(x, y)) === i).slice(0, n);
const vignetteHero = (rel) => [480, 400, 600, 800].map((l) => rel.replace(/\.(jpe?g|png)$/i, `-${l}.webp`)).find((f) => f !== rel && existsSync(path.join(ROOT, f))) || rel;
// 09/12/2026 (panel tour 9 : accueil LCP 1,9 s contre 1,3 s, 893 Ko contre 837) : les 3 vignettes « Prochaines soirées » (nouvelles
// au tour 9) sont l'élément le plus grand du premier écran mobile ; elles chargeaient en 480 px sans priorité ni préchargement.
// Version 240 px (faite au build) pour un écran normal, 480 px pour un écran dense, et priorité haute (préchargée par l'en-tête).
const srcsetHero = (rel, base) => { const v240 = rel.replace(/\.(jpe?g)$/i, '-240.webp'), v480 = rel.replace(/\.(jpe?g)$/i, '-480.webp');
  if (v240 === rel || !existsSync(path.join(ROOT, v480))) return '';
  if (!existsSync(path.join(ROOT, v240)) && PARTAGE_ACTIF && existsSync(path.join(ROOT, rel))) webp(path.join(ROOT, rel), 240);
  // Cadre 4:5 recadré (cover) : une affiche en paysage demande une version plus large (12/12/2026, tablette : 240 px agrandis x1,67).
  // 23/12/2026 : affiche très large (480 x 190) : le facteur commun plafonné à 2 ne suffit pas pour un cadre 4:5 rempli (cover).
  const pr = proportionWebp(path.join(ROOT, v480)), k = pr > 0 && pr < 0.625 ? Math.min(3.5, Math.ceil((1.25 / pr) * 10) / 10) : facteurRecadrage(pr);
  // Contrôle terrain du 23/12/2026 : affiche en paysage sur tablette (31 vw x 1,6) agrandie au-delà de la version 480 : la version 800,
  // quand elle existe, est aussi proposée.
  const v800 = rel.replace(/\.(jpe?g)$/i, '-800.webp'), avec800 = k > 1.2 && existsSync(path.join(ROOT, v800)) ? `, ${base}${esc(v800)} 800w` : '';
  return existsSync(path.join(ROOT, v240)) ? ` srcset="${base}${esc(v240)} 240w, ${base}${esc(v480)} 480w${avec800}" sizes="(min-width:980px) ${Math.round(64 * k)}px, ${Math.round(31 * k)}vw"` : ''; };
// 21/12/2026 (directeur, « oui » à la maquette) : /ce-week-end/ reprend ce bloc en tête (vraies affiches liées à leur fiche) dès
// 2 affiches (`min`), la 1re en priorité et les autres en différé (`differe`), avec le nom de la soirée en texte alternatif.
const blocProchainesHero = (soirees, { t, tr, base, lang, now, min = 3, differe = false }) => {
  const l = prochainesHero(soirees, now);
  if (l.length < min) return '';
  return `<nav class="hero-prochaines" aria-label="${esc(tr('Prochaines <em>soirées</em>').replace(/<[^>]+>/g, ''))}"><p class="hp-titre">${tr('Prochaines <em>soirées</em>')}</p>${l.map((s) => `<a class="hp-soiree" href="${base}${pre(lang)}soiree/${esc(s.id)}/" data-debut="${esc(debutLd(s.debut)) /* contrôle terrain 12/12 : « minuit » (23h59 des billetteries) = 00h00 partout, comme le JSON-LD et le .ics */}"${finAffichage(s) ? ` data-fin="${new Date(finAffichage(s)).toISOString()}"` : ''}><img src="${base}${esc(vignetteHero(s.affiche))}"${srcsetHero(s.affiche, base)} alt="" width="64" height="80" loading="eager" fetchpriority="high" decoding="async"><span><b>${esc(nomCourtCarte(s))}</b><small>${[dateCourte(s.debut, t), s.ville && villeLangue(s.ville, t, lang) /* panel tour 30 : ville dans la langue de la page (arabe, chinois) */].filter(Boolean).map((x, k) => (k ? ` <span class="hp-ville"><bdi>${esc(x)}</bdi></span>` : `<bdi class="hp-date">${esc(x)}</bdi>`)).join('') /* panel tour 27 (arabe : « · » au bout de la ligne, ville seule à la ligne suivante) : date et ville isolées ; tour 28 (« · Nice » seul à la ligne) : le point est dessiné par la feuille (::before) et disparaît quand la ville passe sous la date (téléphone) */}</small></span></a>`).map((a, i) => (differe ? a.replace(' alt="" width', () => ` alt="${esc(nomCourtCarte(l[i]))}" width`).replace(i ? ' loading="eager" fetchpriority="high"' : '\0', ' loading="lazy"') : a)).join('')}</nav><script>${SCRIPT_HP}</script>`;
};
// 09/12/2026 (panel tour 10 : « soirées du réveillon dans les... » coupé sur /nouvel-an/) : phrase et nombre de soirées séparés ;
// sur téléphone, seul le nombre reste visible (jamais de phrase coupée par « … »), la phrase complète reste dans la page.
// Contrôle terrain du 19/12/2026 (NAV-02 : à 2 h, « 22 soirées à venir » sur /soirees-nice/ pour 18 au menu et dans la liste) : avec la
// liste, le nombre porte data-nb-avenir et data-fins, décomptés par le navigateur comme les compteurs du menu (site/app.js, [data-fins]).
// Audit du 21/12/2026 (revue visuelle : « 0 soirée à venir. » en tête et dans la description Google de /soirees-etudiantes/,
// /soirees-afro/, /saint-valentin/…) : liste vide = la phrase seule, jamais un compteur à zéro.
export const introAgenda = (phrase, nb, liste = null) => { const f = liste ? finsProches(liste, GENERE) : '';
  if (Array.isArray(liste) && !liste.length) return `<span class="intro-phrase">${phrase}</span>`;
  return `<span class="intro-phrase">${phrase}</span> <span class="intro-nb"${liste ? ` data-nb-avenir="${liste.length}"` : ''}${f ? ` data-fins="${f}"` : ''}>${nb}</span>`; };
// Panel tour 18 : `cote` = bloc légendé à la place du collage (prochaines soirées datées sur /ce-soir/, adresses qui ferment le plus
// tard sur /manger-tard/), avec sa classe (`coteClasse`) ; le collage décoratif n'est alors plus rendu.
const heroCourt = ({ base, photo, video, alt, etiquette, h1, p, live = false, k = 0, logos = null, images = null, seules = false, partage = '', actions = '', cote = '', coteClasse = '' }) => `<section class="hero court${photo ? '' : ' sans-photo'}${cote && coteClasse ? ` ${coteClasse}` : ''}">
  ${photo ? `<div class="hero-media">${fond(base, photo, video, alt)}</div>` : `<div class="hero-deco" aria-hidden="true"><span></span><span></span><span></span></div>${cote || collage(base, k, logos, images, seules)}`}
  <div class="hero-texte">
    <p class="etiquette">${esc(etiquette)}</p>${partage ? boutonPartage(partage, 'hero-partage') : ''}
    <h1>${h1}</h1>
    ${p ? `<p>${p}</p>` : ''}
    ${live ? `<div class="hero-actions"><a class="pastille-live" href="#ce-soir"${typeof live === 'string' ? '' : ' hidden'}><i class="point"></i><span>${typeof live === 'string' ? esc(live) : ''}</span></a></div>` : ''}${actions ? `<div class="hero-actions">${actions}</div>` : ''}
  </div>
</section>`;

const blocTendance = ({ t, tr, base, lang, lieux }) => {
  const top = (lieux || []).filter((l) => l.score > 0).sort((a, b) => b.score - a.score).slice(0, 3);
  if (!top.length) return '';
  return `<section class="bloc-large reveal"><h2>${tr('Les spots du <em>moment</em>')}</h2><div class="fiches fiches-tendance">${top.map((l, i) => carteLieu(l, { t, tr, base, lang }, i, true)).join('')}</div><p class="cta"><a class="bouton contour" href="${base}${pre(lang)}clubs-bars/">${esc(t.lieuxNav)}</a><a class="bouton contour" href="${base}${pre(lang)}france/">${esc(t.franceNav)}</a></p></section>`;
};
// Accueil « 3 gestes » (08/12/2026, directeur : « le site est vraiment très compliqué à utiliser ») : sous la recherche, 4 gros
// boutons pour les besoins les plus courants, puis directement la liste des soirées.
const GESTES_NOM = { fr: 'Accès rapides', en: 'Quick links', it: 'Accesso rapido', es: 'Accesos rápidos', zh: '快捷入口', ar: 'روابط سريعة' };
const gestes = (lang) => { const L = (o) => o[lang] || o.fr; return [
  ['ce-soir/', L({ fr: 'Ce soir', en: 'Tonight', it: 'Stasera', es: 'Esta noche', zh: '今晚', ar: 'الليلة' }), '<path d="M15 3a8 8 0 1 0 6 13A7 7 0 0 1 15 3z"/>'],
  ['ce-week-end/', L({ fr: 'Ce week-end', en: 'This weekend', it: 'Weekend', es: 'Este finde', zh: '本周末', ar: 'نهاية الأسبوع' }), '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>'],
  ['manger-tard/', L({ fr: 'Manger après la boîte', en: 'Late-night food', it: 'Mangiare dopo', es: 'Comer de madrugada', zh: '深夜美食', ar: 'أكل بعد السهرة' }), '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-3 4-3 7h3v11"/>'],
  ['clubs-bars/', L({ fr: 'Clubs et bars', en: 'Clubs & bars', it: 'Club e bar', es: 'Clubs y bares', zh: '夜店与酒吧', ar: 'النوادي والحانات' }), '<path d="M6 3h12l-6 8zM12 11v9M8 21h8"/>'],
]; };
// 08/12/2026 (panel tour 2, P0 : un soir sans soirée, l'accueil répondait « Pas de soirée annoncée ce soir ») : l'accueil
// embarque les boîtes et bars aux horaires vérifiés (mêmes données que la page Ce soir : photo, nom, ville, horaires) ; le
// script calcule à l'heure de Paris ceux qui sont ouverts ou ouvrent ce soir et les montre en premier, avec la prochaine
// soirée. Rien n'est deviné : un lieu sans horaires publiés n'y figure pas.
const ORDRE_VILLES = ['nice', 'cannes', 'antibes', 'juan', 'monaco', 'monte', 'toulon', 'saint tropez', 'menton'];
export const rangVille = (v) => { const k = sansAccent(v || '').replace(/[^a-z]+/g, ' ').trim(); const i = ORDRE_VILLES.findIndex((x) => k.startsWith(x)); return i < 0 ? 99 : i; };
export const visuelLieuMini = (l) => { const c = /^[a-z0-9._]{2,30}$/.test(l?.instagram || '') ? `site/lieux/${l.instagram}-couv.jpg` : '';
  TEXTE_PHOTOS ||= lire(PHOTOS_TEXTE, {});
  if (c && photoRelue(c)) return { src: c.replace(/\.jpg$/, '-480.webp'), photo: true };
  return l?.photo ? { src: l.photo, photo: false } : null; };
/** Fermeture la plus tardive des horaires publiés, en minutes depuis minuit la veille (« 05:00 » = 1740), sinon null. */
export const fermetureMax = (plages = []) => { const l = (plages || []).filter((x) => /^\d{2}:\d{2}$/.test(x?.de || '') && /^\d{2}:\d{2}$/.test(x?.a || ''));
  if (!l.length) return null; const m = (h) => +h.slice(0, 2) * 60 + +h.slice(3); return Math.max(...l.map((x) => (m(x.a) <= m(x.de) ? m(x.a) + 1440 : m(x.a)))); };
/** 0 : lieu de nuit (club, ou fermeture à 2 h ou plus tard) ; 1 : le reste (lounge, bar qui ferme tôt). */
export const rangNuitLieu = (l = {}, H = null) => (l.type === 'club' || (fermetureMax(H?.plages) ?? 0) >= 26 * 60 ? 0 : 1);
// 20/12/2026 (poids : partie fixe de l'accueil 116 095 o pour un budget de 113 864, venue des 36 lieux du bloc « ouverts ce soir »,
// 28 la veille) : les données JSON de ce bloc caché sont écrites entre apostrophes, sans « &quot; » (6 octets par guillemet, 572 par
// accueil) ; &, ' et < restent échappés : une donnée piégée ne sort jamais de l'attribut. dataset rend la même chaîne qu'avant.
export const escJsonAttr = (v) => JSON.stringify(v).replace(/[&'<>]/g, (c) => ({ '&': '&amp;', "'": '&#39;', '<': '&lt;', '>': '&gt;' }[c]));
// 20/12/2026 (poids, même contrôle : la partie fixe grossissait avec le nombre de soirées) : le navigateur ne lit dans data-soirs que la
// soirée du jour (app.js, statut « ouvert ce soir ») ; avec `now`, l'accueil n'y écrit plus que les soirées de la veille au surlendemain
// (la page est reconstruite plusieurs fois par jour).
// 30/12/2026 (budget de la partie fixe de l'accueil, sans le relever) : plages du bloc « ouvert ce soir » de l'accueil en forme compacte,
// lue par lirePlages (site/app.js) : « 56,2400,0500 » = { j: [5, 6], de: '24:00', a: '05:00' }, plages séparées par une espace.
// Ses data-soirs ne gardent que [jour, heure] : les seuls champs lus par la page (statut « Soirée à 23 h », prochaine ouverture).
export const horairesCompacts = (plages = []) => (plages || []).map((p) => `${(p.j || []).join('')},${String(p.de || '').replace(':', '')},${String(p.a || '').replace(':', '')}`).join(' ');
export const soirsProches = (soirs = [], now = null) => { if (!now) return soirs; const t = +now, de = jourParis(new Date(t - 864e5)), a = jourParis(new Date(t + 2 * 864e5)); return soirs.filter((x) => x?.[0] >= de && x[0] <= a); };
export function lieuxSoirAccueil(lieux, { tr = (x) => x, base = '', lang = 'fr', max = 40, now = null } = {}) {
  // Panel tour 13 (jeunes : Le Six et Opera sans aucun visuel au milieu de logos ronds) : la vraie photo du lieu (relue, jamais une
  // affiche) quand on l'a, sinon son logo ; un lieu sans aucun visuel n'entre plus dans le bloc de l'accueil.
  const tous = lieuxNuit(lieux).map((l) => ({ l, H: horairesSoir(l), v: visuelLieuMini(l) })).filter((x) => x.H?.plages?.length && x.v)
    .sort((a, b) => (b.v.photo - a.v.photo) || ((b.l.score || 0) - (a.l.score || 0)));
  // 08/12/2026 (panel tour 3 : deux bars de Monaco en tête pour une Niçoise) : Nice, ville principale, d'abord (la moitié des
  // places au plus), puis les autres villes dans l'ordre du site ; le script garde cet ordre parmi les lieux ouverts.
  const nice = tous.filter((x) => !rangVille(x.l.ville)).slice(0, Math.ceil(max / 2));
  // Panel tour 25 (lot données : un lounge de Menton 2e lieu ouvert de l'accueil) : les lieux de nuit (club, ou fermeture à 2 h ou
  // plus tard) passent avant les lounges et bars qui ferment tôt ; puis l'ordre des villes.
  const L = [...nice, ...tous.filter((x) => rangVille(x.l.ville))].slice(0, max).sort((a, b) => rangNuitLieu(a.l, a.H) - rangNuitLieu(b.l, b.H) || rangVille(a.l.ville) - rangVille(b.l.ville));
  if (!L.length) return '';
  return `<div id="soir-lieux-source" hidden>${L.map(({ l, H, v }) => `<a class="fiche-lieu lieu-mini" href="${base}${pre(lang)}clubs-bars/${esc(l.slug)}/" data-ville="${esc(slug(l.ville || ''))}"${rangNuitLieu(l, H) ? '' : ` data-nuit="${l.type === 'club' ? 'club' : '1'}"`} data-horaires="${esc(horairesCompacts(H.plages))}"${H.saison ? ` data-saison='${H.saison === true ? '1' : escJsonAttr(H.saison)}'` : ''}${soirsProches(l.soirs || [], now).length ? ` data-soirs='${escJsonAttr(soirsProches(l.soirs, now).map((x) => x.slice(0, 2)))}'` : ''}><img${v.photo ? ' class="lieu-photo"' : ''} src="${base}${esc(v.src)}" alt="" width="56" height="56" loading="lazy" decoding="async"><span><small>${esc(typeVille(tr(TYPES_NOMS[l.type] || ''), l.ville ? villeLangue(l.ville, null, lang) : '', lang))}</small><b>${esc(l.nom)}</b><span class="lieu-statut" hidden></span></span></a>`).join('')}</div>`;
}
// 20/12/2026 (contrôle qualité en échec : accueil 377 722 o pour un plafond de 360 000, partie fixe au-delà de son budget, après la
// collecte du 20/12 qui a fait passer l'accueil de 61 à 107 soirées) : comme Shotgun ou Dice, l'accueil montre une sélection, les
// MAX_CARTES_ACCUEIL prochaines soirées dans l'ordre des dates (l'ordre de chaque journée ne change pas), et l'agenda complet, avec
// les mêmes filtres et sa recherche, est sur /agenda/ (lien sous la liste, menu « Toute la Côte d'Azur et le Var »). Le poids de
// l'accueil ne dépend plus du nombre de soirées (tests/poids-accueil.test.mjs, 200 soirées simulées). La loupe cherche toujours
// dans toutes les soirées (site/recherche-soirees.json) et les favoris absents de l'accueil restent listés (« Tes autres favoris »).
export const MAX_CARTES_ACCUEIL = 60;
export const selectionAccueil = (l = [], max = MAX_CARTES_ACCUEIL) => {
  if (l.length <= max) return l;
  const garde = new Set(l.map((s, i) => [s, i]).sort((a, b) => String(a[0].jour || '9999').localeCompare(String(b[0].jour || '9999')) || (debutTri(a[0]) - debutTri(b[0]) || 0) || a[1] - b[1]).slice(0, max).map(([s]) => s));
  return l.filter((s) => garde.has(s));
};
// Contrôle terrain du 30/12/2026 (accueil, « Ce week-end » : « 0 soirée » alors que l'agenda en a 13) : l'accueil ne montre que les
// prochains jours (MAX_CARTES_ACCUEIL) ; quand ses filtres ne trouvent rien, le message le dit et le bouton de l'agenda complet suit.
export const AUCUNE_ACCUEIL = { fr: "L'accueil ne montre que les prochains jours : l'agenda complet va plus loin.", en: 'The home page only shows the next few days: the full agenda goes further.', it: "La home mostra solo i prossimi giorni: l'agenda completa va oltre.", es: 'La portada solo muestra los próximos días: la agenda completa va más allá.', zh: '首页只显示接下来几天：完整日历包含更多。', ar: 'الصفحة الرئيسية تعرض الأيام القادمة فقط: الأجندة الكاملة تذهب أبعد.' };
export const VOIR_AGENDA = { fr: 'Voir toutes les soirées', en: 'See all events', it: 'Vedi tutte le serate', es: 'Ver todas las fiestas', zh: '查看全部活动', ar: 'عرض كل الحفلات' };
export const lienAgendaComplet = (html0, { base = '', lang = 'fr' } = {}) => { const html = String(html0).replace(/(<p class="vide" id="aucune"[^>]*>)([^<]*)</, (m, a, b) => `${a}${b} ${esc(AUCUNE_ACCUEIL[lang] || AUCUNE_ACCUEIL.fr)}<`); const k = html.lastIndexOf('</section>'); const lien = `<p class="retour voir-agenda"><a class="bouton contour" href="${base}${pre(lang)}agenda/">${esc(VOIR_AGENDA[lang] || VOIR_AGENDA.fr)}</a></p>\n`; return k < 0 ? `${html}${lien}` : `${html.slice(0, k)}${lien}${html.slice(k)}`; };
function page({ lang, t, tr, base, compte, T, soirees, posts, now, maj, partenaires, lieux }) {
  const handle = compte.replace(/^@/, '');
  const semaine = soirees.filter((s) => Date.parse(s.debut) < now.getTime() + 8 * 864e5);
  const vedette = [...semaine].filter((s) => s.affiche && !s.programme && (s.buzz ?? 0) >= 0.7).sort((a, b) => b.buzz - a.buzz)[0];
  const ctx = { lang, t, tr, base, T, partenaires };
  const populaires = PAGES_STYLES.filter((k) => soirees.some((s) => s.styles.includes(k)));
  const faq = t.faqHome;
  const tete = affichesTete(soirees, now), avecAffiches = tete.length >= 3 && collage(base, 0, null, tete);
  const prochHero = avecAffiches ? blocProchainesHero(soirees, { t, tr, base, lang, now }) : '';
  const corps = `<section class="hero${avecAffiches ? ` court sans-photo hero-affiches${prochHero ? ' avec-prochaines' : ''}` : ''}">
  ${avecAffiches ? `<div class="hero-deco" aria-hidden="true"><span></span><span></span><span></span></div>${prochHero ? avecAffiches : avecAffiches.replace(/loading="lazy"/g, 'loading="eager"') /* premier écran : jamais en différé */}${prochHero}` : `<div class="hero-media"><div class="diaporama n${DIAPORAMA.length}" aria-hidden="true">${DIAPORAMA.map((f, i) => { const img = image(base, `site/img/${f}.jpg`, { sizes: TAILLE_HERO, attrs: `class="hero-photo" style="--i:${i}"${i ? '' : ' fetchpriority="high"'}` }); return i ? img.replace(' src="', ' data-src="').replace(' srcset="', ' data-srcset="') : img; }).join('')}</div></div>`}
  <div class="hero-texte">
    <p class="etiquette">${esc(t.heroEtiquette)}</p>
    <h1>${t.heroH1}</h1>
    <p data-nb-avenir="${soirees.length}"${(() => { const f = finsProches(soirees, GENERE); return f ? ` data-fins="${f}"` : ''; })()}>${esc(lang === 'fr' ? `${soirees.length} soirées à venir ${PERIMETRE_SOIREES}.` : t.heroP(soirees.length))}</p>
    <form class="hero-recherche" action="" method="get" role="search" aria-label="${esc(NOM_RECHERCHE.rapide[lang] || NOM_RECHERCHE.rapide.fr)}">${champRecherche(t, 'recherche-hero').replace(/<div class="recherche" role="search" aria-label="[^"]*">/, '<div class="recherche">')}<button class="bouton" type="submit">${esc(t.rechercher)}</button></form>
    <nav class="gestes" aria-label="${esc(GESTES_NOM[lang] || GESTES_NOM.fr)}">${gestes(lang).map(([u, txt, ico]) => `<a href="${base}${pre(lang)}${u}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ico}</svg><span>${esc(txt)}</span></a>`).join('')}</nav>
  </div>
</section>
${lieuxSoirAccueil(lieux, { tr, base, lang, now })}
${(() => { const sel = selectionAccueil(soirees), h = avantJours(agenda(sel, { t, base, lang, rechercheIci: false }), placePasCeSoir(soirees, now)) /* panel tour 15 : « Pas de soirée ce soir » en tête, avant les journées suivantes */; return sel.length < soirees.length ? lienAgendaComplet(h, { base, lang }) : h; })()}
${CODES.length ? `<section class="bloc-large reveal"><h2>${t.bonsPlansH2}</h2><div class="cartes-texte" tabindex="0">${CODES.map((c) => `<article class="carte-texte">${blocPromo(c, t, (x) => trad(lang, x))}</article>`).join('')}</div></section>` : ''}
${grilleInsta(posts, { t, base, compte, lang })}
${blocFaq(t.faqH, faq)}`;
  return gabarit({ lang, t, titre: t.homeTitre, description: t.homeDesc(soirees.length), chemin: '', base, corps, ld: [...ldOrganisation(T, compte, t, lang), ldFaq(faq), ...jsonld(soirees, lang, LD_ACCUEIL)], compte, maj, agendaIci: true });
}

// Organisateurs : une carte claire (affiches réelles en éventail, 3 étapes, 2 boutons) au lieu d'un grand aplat de texte.
const ICO_IG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/></svg>';
function blocOrga({ t, tr = (x) => x, base, handle, lang }) {
  const aff = AFFICHES_COLLAGE.slice(-3);
  const ETAPES = [['Envoie ta soirée', "L'affiche, la date et le lien de billetterie, en message sur Instagram."], ['On l\'ajoute', 'Date, lieu et prix repris de ta billetterie, qui est citée sur la fiche.'], ["C'est en ligne", "Ta soirée apparaît dans l'agenda, et les plus attendues sont mises en avant."]];
  return `<section class="orga2 reveal">
  ${aff.length === 3 ? `<div class="orga2-affiches" aria-hidden="true">${aff.map((a, i) => `<img src="${base}${a.replace(/\.jpg$/, '-480.webp')}" alt="" width="240" height="300" loading="lazy" style="--i:${i}">`).join('')}</div>` : ''}
  <div class="orga2-texte">
    <p class="etiquette">${esc(t.orgaEtiquette)}</p>
    <h2>${tr('Ta soirée, <em>vue par ceux qui sortent</em>')}</h2>
    <ol class="orga2-etapes">${ETAPES.map(([a, b], i) => `<li style="--i:${i}"><b>${i + 1}</b><span><strong>${esc(tr(a))}</strong>${esc(tr(b))}</span></li>`).join('')}</ol>
    <p class="orga2-actions"><a class="bouton" href="https://ig.me/m/${esc(handle)}" target="_blank" rel="noopener">${ICO_IG}<span>${esc(tr('Envoyer ma soirée'))}</span></a><a class="bouton contour" href="${base}${pre(lang)}partenaires/#contact">${esc(tr('Devenir partenaire'))}</a></p>
  </div>
</section>`;
}

function pageVille({ lang, t, tr, base, compte, T, chemin, v, soirees, now, maj }) {
  const ville = t.villes[v.cle];
  const n = soirees.filter((s) => s.jour === cle(now.toISOString())).length;
  const faq = t.faq(ville, n);
  const corps = `${heroCourt({ partage: t.partager, base, /* Panel tour 14 (jeunes : photo d'hommes sur un quai en tête de Monaco, seule ville avec photo) : plus de photo d'ambiance en tête
  des villes ; leurs propres affiches seulement (aucune si elles manquent), comme les autres villes. */ photo: null, images: affichesTete(soirees, now), k: 8, alt: ville, etiquette: t.villeEtiquette(ville), h1: t.villeH1(esc(ville)), p: introAgenda(esc(t.intro[v.cle]), esc(t.villeN(soirees.length)), soirees), live: texteCeSoir(t, soirees, lang) || true })}
${ceSoir(t, soirees, base, lang)}
${agenda(soirees, { t, base, lang, filtresVille: false, ouvrirSurAffiche: true })}
${blocFaq(esc(t.faqH2(ville)), faq)}
${blocOrga({ t, tr, base, handle: compte.replace(/^@/, ''), lang })}`;
  return gabarit({ lang, t, titre: t.villeTitre(ville), description: t.villeDesc(ville, soirees.length), chemin, base, corps, compte, maj, agendaIci: true,
    ld: [...ldOrganisation(T, compte, t, lang), ...jsonld(soirees, lang), ldFaq(faq), fil(lang, [['Teufy', ''], [ville, chemin]])] });
}

function pageStyle({ lang, t, tr, base, compte, T, chemin, cleStyle, soirees, maj }) {
  const st = STYLES_MUSIQUE.find((x) => x.cle === cleStyle);
  const nom = nomStyle(cleStyle, t, lang);
  soirees = soirees.map((x) => ({ ...x, stylePage: cleStyle })); // vignette au mot du style de la page (panel tour 9)
  const corps = `${heroCourt({ partage: t.partager, base, /* veille du 14/12/2026 (revue visuelle : /soirees-techno/ sans affiche au premier écran du téléphone, photo d'ambiance de 400 px en tête) : plus de photo d'ambiance en tête des styles, comme les villes (panel tour 14) */ photo: null, ...(affichesTete(soirees).length >= 3 ? { images: affichesTete(soirees) } : {}), alt: nom, etiquette: `${t.styleEtiquette}${DEUXP(lang)}${nom}`, h1: t.styleH1(esc(nom)), p: introAgenda(esc(tr(st.intro)), esc(t.villeN(soirees.length)), soirees), live: texteCeSoir(t, soirees, lang) || true })}
${ceSoir(t, soirees, base, lang)}
${agenda(soirees, { t, base, lang, filtreStyle: false, afficheDabord: true, ouvrirSurAffiche: true })}
${blocAbonnement({ tr, base, nom: `agenda-${cleStyle}`, libelle: nom })}
<section class="qui reveal"><p class="liens-styles">${PAGES_STYLES.filter((k) => k !== cleStyle).map((k) => `<a class="puce" href="${base}${pre(lang)}soirees-${k}/">${esc(nomStyle(k, t, lang))}</a>`).join('')}</p></section>
${blocOrga({ t, tr, base, handle: compte.replace(/^@/, ''), lang })}`;
  return gabarit({ lang, t, titre: t.styleTitre(nom), description: t.styleDesc(nom, soirees.length), chemin, base, corps, compte, maj, agendaIci: true,
    ld: [...ldOrganisation(T, compte, t, lang), ...jsonld(soirees, lang), fil(lang, [['Teufy', ''], [nom, chemin]])] });
}

// « Ta nuit complète » : où manger tard / finir en after (lieux vérifiés de contenus/nuit-tardive.json). Rien n'est affiché sans horaires sourcés.
const heure24 = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d));
function nuitComplete(s, { lieux, tr, base, lang }) {
  const ville = sansAccent(s.ville || ''), jourSemaine = ((new Date(Date.parse(s.debut) - 5 * 3600e3).getUTCDay() + 6) % 7) + 1;
  const ouvertCeJour = (H) => (H?.plages || []).find((p) => p.j.includes(jourSemaine));
  // 09/12/2026 (panel tour 9 : « Avant : un verre à côté » encore sur 2 fiches) : plus aucune suggestion « boire un verre »
  // (aucun alcool mis en avant, règle du directeur) ; la règle des tours 3 et 6 (bars ouverts avant une salle) est retirée.
  const avant = [];
  // Après la soirée : les adresses ouvertes ce jour-là les plus proches de la soirée (distance), sinon de la même ville.
  const cS = s.lat && !s.approx ? [+s.lat, +s.lng] : null;
  // 08/12/2026 (panel « autres », parent qui lit la fiche) : plus de suggestion « finir en after 00h–07h » sur une fiche
  // soirée : un lieu d'after n'est pas une soirée vérifiée. Seulement où manger en sortant.
  const apres = (TARDIFS || []).filter((l) => l.type !== 'resto-soir' && l.type !== 'after').map((l) => ({ l, p: ouvertCeJour(lireHoraires(l.horaires)), d: cS && l.lat ? metres(cS, [l.lat, l.lng]) : null }))
    .filter((x) => x.p && (x.d != null ? x.d <= 4000 : sansAccent(x.l.ville || '') === ville)).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9)).slice(0, 3);
  if (!avant.length && !apres.length) return '';
  const h = (x) => x.replace(':00', 'h').replace(':', 'h');
  const ligne = (href, nom, type, p, ext, d = null) => `<li><a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}><b>${esc(nom)}</b><small>${esc(tr(type))}${esc(VIRG(lang))}${esc(h(p.de))}–${esc(h(p.a))}${d != null ? `${esc(VIRG(lang))}${esc(distanceTexte(d))}` : ''}</small></a></li>`;
  return `<section class="nuit-complete" aria-labelledby="nuit-${s.id}"><h2 id="nuit-${s.id}">${tr('Ta nuit <em>complète</em>')}</h2>
    ${apres.length ? `<div><p class="pied-titre">${esc(tr('Après : manger un bout'))}</p><ul>${apres.map(({ l, p, d }) => ligne(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([l.nom, l.adresse, l.ville].filter(Boolean).join(', '))}`, l.nom, l.categorie || 'Manger tard', p, true, d)).join('')}</ul></div>` : ''}
    <p class="petit">${esc(tr('Horaires relevés sur les sources officielles des lieux : vérifie avant d\'y aller.'))}</p></section>`;
}
// Panel tour 27 (organisateurs : Mungo's HI FI « Samedi 12 décembre · 20h00 · dès 15 € » en tête, « Le tarif est de 12,49 € et la
// soirée démarre à 22 h » dans le texte, venu d'une autre source fusionnée) : une phrase du texte qui cite un prix absent des prix
// retenus pour la fiche, ou une heure de début différente de celle de la tête, est retirée (jamais « corrigée » : rien n'est deviné).
const montantTexte = (x) => Number(String(x).replace(',', '.'));
// Panel tour 32 (concurrents : « Venez nombreux », « vous invitent », « Préparez votre look » dans un site qui tutoie) : sur le site
// français, les textes repris des sources passent au tutoiement pour quelques tournures sûres ; une formule d'appel vide (« Venez
// nombreux ! ») est retirée. Le sens ne change pas, rien n'est ajouté ; une tournure inconnue reste telle quelle.
const TUTOIEMENT = [
  [/(?:^|(?<=[.!?…]\s*))\s*(?:Venez|Soyez|On vous attend)\s+(?:tr[eè]s\s+)?nombreu(?:x|ses)\b[^.!?…]*[.!?…]*\s*/giu, ' '],
  [/\bvous (invite|attend|propose|donne|emm[eè]ne|accueille|promet|r[ée]serve)(nt)?\b/giu, (m, v, nt) => `${/^[aeiouyéèê]/i.test(v) ? "t'" : 'te '}${v}${nt || ''}`],
  [/\bVenez (d[ée]couvrir|danser|f[eê]ter|profiter|vibrer|partager|vivre)\b/gu, 'Viens $1'],
  [/\bProfitez d(['’])/gu, 'Profite d$1'], [/\bProfitez de\b/gu, 'Profite de'],
  [/\bpour votre (samedi|vendredi|soir[ée]e|nuit|week-end)\b/giu, (m, x) => `pour ${/^(soir|nuit)/i.test(x) ? 'ta' : 'ton'} ${x}`],
];
export const tutoiement = (x) => { if (!x || typeof x !== 'string') return x; let y = x;
  for (const [re, r] of TUTOIEMENT) y = y.replace(re, r);
  y = y.replace(/\s{2,}/g, ' ').trim(); return y || x; };
export const sansContradictionTete = (texte, s = {}) => { if (!texte) return texte;
  const connus = [s.prix, ...(s.offres || []).map((o) => o?.prix)].filter((x) => typeof x === 'number' && isFinite(x) && x >= 0);
  const hm = s.debut && !s.heureInconnue && !isNaN(Date.parse(s.debut)) ? paris(s.debut, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, 'en-GB') : '';
  const morceaux = String(texte).split(/(?<=[.!?…])\s+/);
  const garde = morceaux.filter((p) => {
    if (connus.length && /\b(tarif|prix|billets?|entr[ée]e|places?|tickets?|pr[ée]vente|co[uû]te?|price|entry)\b/i.test(p)) {
      const cites = [...p.matchAll(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?\b|eur\b)|€\s*(\d+(?:[.,]\d{1,2})?)/gi)].map((m) => montantTexte(m[1] || m[2]));
      if (cites.length && !cites.some((c) => connus.some((k) => Math.abs(k - c) < 0.01))) return false;
    }
    if (hm) { const m = p.match(/\b(?:d[ée]marre|commence|d[ée]bute|starts?|kicks? off)\b[^.!?]{0,20}?\b(?:[àa]|at)\s+(\d{1,2})\s*(?:h|:)\s*(\d{2})?/i);
      if (m) { const lue = `${String(+m[1] % 24).padStart(2, '0')}:${m[2] || '00'}`; if (lue !== hm) return false; } }
    return true; });
  return garde.length === morceaux.length ? texte : garde.join(' ').trim(); };
// Présentation de la soirée quand la source n'en dit presque rien : un texte vivant construit UNIQUEMENT à partir des
// données vérifiées (date, lieu, sons, line-up, organisateur, prix, infos du lieu). Aucune IA, rien d'inventé.
function presentation(s, { t, L, lieu }) {
  const liste = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} et ${a[a.length - 1]}` : a[0] || '');
  const p = [];
  // 08/12/2026 (panel tour 2) : la date, le lieu et le prix sont déjà dans l'en-tête et la barre Billets : plus répétés ici.
  // Panel tour 32 (concurrents : « Côté son : … » sur 29 fiches répétait l'étiquette de styles écrite juste au-dessus du titre) : retiré.
  if (s.artistes?.length) p.push(`${s.artistes.length > 1 ? 'Aux platines et sur scène' : 'Sur scène'} : ${liste(s.artistes.map((a) => a.nom || a))}.`);
  // Panel tour 27 (17 fiches « La soirée est portée par @… ») : le nom de l'organisateur quand on le connaît (fiche ou compte vérifié),
  // sinon le compte est cité pour ce qu'il est (là où tombent les annonces), sans pseudo présenté comme un nom.
  if (s.instagram) { const nom = nomOrgaUnifie(s.organisateur || nomLisible({ instagram: s.instagram, organisateur: '' }, compteVerifie, [s.nom, s.accroche, s.description].filter(Boolean).join(' · ')).organisateur || '');
    p.push(nom ? `La soirée est portée par ${nom} (@${s.instagram}) : c'est sur leur Instagram que tombent les dernières annonces (line-up, horaires, préventes).` : `Les dernières annonces de la soirée (line-up, horaires, préventes) tombent sur Instagram, sur le compte @${s.instagram}.`); }
  if (L?.description) p.push(`Le lieu : ${String(lieuSansGratuit(L.description, s.prix)).replace(/\s+/g, ' ').trim().replace(/([^.!?])$/, '$1.')}`);
  const d = detailsDuLieu(s);
  const pratique = [d?.dress_code && `dress code ${String(d.dress_code).toLowerCase()}`, ageMinSoiree(s.age_min) ? `interdite aux moins de ${ageMinSoiree(s.age_min)} ans` : d?.age_min && `âge minimum ${String(d.age_min).toLowerCase()}`].filter(Boolean);
  // Le prix est déjà dans l'en-tête et la barre Billets : ici seulement la comparaison des billetteries et les infos pratiques.
  p.push(`${s.offres?.length >= 2 ? `La soirée est en vente sur ${s.offres.length} billetteries : compare les prix juste en dessous. ` : ''}${pratique.length ? `À savoir : ${liste(pratique)}.` : ''}`.trim());
  // Panel tour 31 (concurrents : 34 fiches finissaient par la même phrase d'invitation (agenda, potes, rendez-vous sur place)) :
  // phrase de remplissage retirée ; rien que des faits.
  const faits = p.filter(Boolean); if (!faits.length) return '';
  return `<div class="presentation">${faits.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`;
}

// Heure de fin : seulement quand la billetterie la donne (jamais devinée). Même jour ou lendemain : « jusqu'à 5h ».
const finTexte = (s, t) => (finConnue(s) ? ` – ${heure(s.fin, t)}` : '');
// En-tête de la fiche soirée (08/12/2026, panel « jeunes » : sur iPhone SE, l'affiche prenait tout le premier écran et la date,
// le prix et le bouton Billets n'arrivaient qu'après avoir défilé). Nom, date, heure, lieu, prix et billets d'abord, sur
// téléphone comme sur ordinateur ; l'affiche suit. Style écrit ici (la CSP des pages autorise les styles en ligne).
const STYLE_TETE_FICHE = '<style>.fiche-tete{margin:2px 0 20px;max-width:960px}.fiche-tete .genre{margin:0 0 6px}.fiche-tete h1{font-size:clamp(1.875rem,8.2vw,4rem);line-height:1;margin:0 0 12px;overflow-wrap:anywhere}.fiche-cle{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0 0 14px;font-size:1rem;font-weight:700;line-height:1.35}.fiche-cle>span{white-space:normal}.fiche-cle .fc-prix{color:var(--corail)}.fiche-cle .fc-prix.fc-nc{color:#c8c8d0;font-weight:600}.fiche-cle .fc-ou{opacity:.85;font-weight:600}.fiche-cle .fc-surplace{font-weight:600;opacity:.8}.fiche-cle-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0}.fiche-cle-actions .bouton{min-height:48px;display:inline-flex;align-items:center}</style>';
// 09/12/2026 (panel tour 8 : « Samedi 12 décembre · minuit » : nuit de vendredi ou de samedi ?) : sur la fiche, une soirée qui
// commence à minuit précise la nuit (« minuit (nuit du 12 au 13) »), dans les 6 langues. La date affichée est déjà celle de la nuit.
const NUIT_DU = { fr: (a, b) => `nuit du ${a} au ${b}`, en: (a, b) => `night of ${a} to ${b}`, it: (a, b) => `notte tra il ${a} e il ${b}`, es: (a, b) => `noche del ${a} al ${b}`, zh: (a, b) => `${a}日至${b}日夜间`, ar: (a, b) => `ليلة ${a} إلى ${b}` };
export const precisionMinuit = (s, t) => { if (s?.heureInconnue || !s?.debut) return ''; const hm = paris(s.debut, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, 'en-GB');
  // Panel tour 19 (Twiga « Jeudi 31 décembre · 01h00 ») : toute heure entre minuit et 5 h (rangée dans la nuit de la veille) le précise.
  if (hm !== '23:59' && !(hm < '05:00')) return ''; const n = nuit(s.debut), l = String(t?.locale || 'fr').slice(0, 2), j = (d) => { const x = paris(d, { day: 'numeric' }, 'fr-FR'); return l === 'fr' && x === '1' ? '1er' : x; };
  return ` (${(NUIT_DU[l] || NUIT_DU.fr)(j(n), j(new Date(n.getTime() + 864e5)))})`; };
// À minuit pile (00:00), le mot « minuit » est écrit sur la fiche comme pour 23h59 (avant : « 00h00 »).
const heureFiche = (s, t) => { const x = heureCollee(s, t); return precisionMinuit(s, t) ? `${x.replace(/(\d{2})[h:](\d{2})$/, (m, a, b) => (a === '00' && b === '00' ? (t.minuit || MINUIT[String(t.locale).slice(0, 2)] || 'minuit') : m))}${precisionMinuit(s, t)}` : x; };
// Panel tour 13 (jeunes : titre brut « Brodinski (+ Tobhi TM & Friends / Lariate Club) » sur deux lignes) : sur la fiche, le titre
// est court et la suite du line-up passe en sous-titre ; un « / Lieu » final (le lieu déjà écrit sous le titre) est retiré.
// Les données ne changent pas (JSON-LD, partage et cartes gardent le nom entier).
// Panel tour 20 (autres : /noel/ « The Glow presents a Christmas night/ La Lueur présente une soirée de Noël ») : un titre importé
// écrit en deux langues (« anglais / français ») ne garde que la partie de la langue de la page (français sur le site fr, l'autre
// ailleurs). Seulement quand les deux moitiés sont nettement l'une française, l'autre anglaise ; sinon le titre ne change pas.
const MOTS_FR_T = /\b(la|le|les|une|un|des|du|de|et|présente|soirée|soirées|nuit|fête|noël|réveillon|avec|pour)\b/giu;
const MOTS_EN_T = /\b(the|a|an|and|of|presents|night|party|christmas|with|for|new|year)\b/giu;
export const titreLangue = (nom = '', lang = 'fr') => { const x = String(nom || ''); const m = x.match(/^(.{8,}?)\s*\/\s+(.{8,})$|^(.{8,}?)\s+\/\s*(.{8,})$/u); if (!m) return x;
  const [a, b] = [m[1] || m[3], m[2] || m[4]].map((y) => y.trim()); const sc = (y) => [(y.match(MOTS_FR_T) || []).length, (y.match(MOTS_EN_T) || []).length];
  const [fa, ea] = sc(a), [fb, eb] = sc(b); const aFr = fa > ea && eb > fb, bFr = fb > eb && ea > fa;
  if (!aFr && !bFr) return x; const fr = aFr ? a : b, autre = aFr ? b : a; return lang === 'fr' ? fr : autre; };
// Panel tour 31 (concurrents : « After NYE 2027 – Hard Techno at Kosma Club » sur la fiche française ; La Spicy « 100% » / « 100 % ») :
// en français, « NYE » s'écrit « Nouvel An », un « at <lieu> » final (le lieu est écrit sous le titre) part, et « 100% » prend
// l'espace insécable. Les données ne changent pas.
export const titreFr = (nom = '', lieu = '') => { let x = String(nom || '').replace(/\bAfter\s+NYE\b/gi, 'After du Nouvel An').replace(/\bNYE\b/g, 'Nouvel An').replace(/(\d)\s?%/g, '$1\u00a0%');
  const m = x.match(/^(.{3,}?)\s+(?:at|@)\s+(.{3,})$/i), k = m ? normLieu(m[2]) : '', l = normLieu(lieu || '');
  if (m && k.length >= 3 && l.length >= 3 && (k === l || k.startsWith(l) || l.startsWith(k))) x = m[1].trim();
  return x; };
export const titreFiche = (s = {}, lang = 'fr') => { const brut = casseTitre(lang === 'fr' ? titreFr(titreLangue(s.nom || '', lang), s.lieu) : titreLangue(s.nom || '', lang));
  const m = brut.match(/^(.{3,}?)\s*\(\+\s*([^()]+?)\s*\)\s*$/u);
  if (m) return { titre: m[1].trim(), sous: `+ ${m[2]}` };
  const i = brut.lastIndexOf(' / '), fin = i > 0 ? brut.slice(i + 3) : '', k = normLieu(fin), l = normLieu(s.lieu || '');
  if (i >= 3 && k.length >= 3 && l.length >= 3 && (k === l || k.startsWith(l) || l.startsWith(k))) return { titre: brut.slice(0, i).trim(), sous: '' };
  return { titre: brut, sous: '' }; };
// Panel tour 13 (organisateurs : « Entrée libre » sans aucune source officielle) : soirée gratuite sans billetterie : la source
// officielle relevée (source_site), avec son lien quand on en a un (lien vérifié, page de la soirée, ou nom de site), sinon son nom.
const MOT_SOURCE = { fr: 'Source', en: 'Source', it: 'Fonte', es: 'Fuente', zh: '来源', ar: 'المصدر' };
// Lot données (panel tour 13) : source officielle { nom, url } (ville, office de tourisme) toujours affichée quand elle existe ;
// sans url, le nom seul, sans lien (jamais un lien inventé).
export const ligneSource = (s, lang = 'fr') => { const so = s?.sourceOfficielle;
  if (so?.nom) { const href = /^https:\/\/[^\s"<>]+$/.test(so.url || '') && !RESEAU_SOCIAL.test(so.url) ? so.url : ''; return `<p class="y-note source-officielle">${esc(MOT_SOURCE[lang] || MOT_SOURCE.fr)} : ${href ? `<a href="${esc(href)}" target="_blank" rel="noopener nofollow">${esc(so.nom)}</a>` : `<span dir="auto">${esc(so.nom)}</span>`}</p>`; }
  if (s?.prix !== 0 || lienBilletDe(s)) return '';
  const nom = /^(instagram|facebook|tiktok)\b/i.test(s.sourceSite || '') ? '' : String(s.sourceSite || '').trim();
  const href = [s.lienVerifie, s.url].find((u) => /^https?:\/\//.test(u || '') && !RESEAU_SOCIAL.test(u)) || (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(nom) ? `https://${nom.replace(/^www\./i, 'www.')}/` : '');
  if (!nom && !href) return '';
  const lib = nom || (() => { try { return new URL(href).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  return `<p class="y-note source-officielle">${esc(MOT_SOURCE[lang] || MOT_SOURCE.fr)} : ${href ? `<a href="${esc(href)}" target="_blank" rel="noopener nofollow">${esc(lib)}</a>` : `<span dir="auto">${esc(lib)}</span>`}</p>`; };
// Panel tour 19 (jeunes : « Y aller » à 3 313 px et « Pour rentrer » à 1 597 px sur la fiche, téléphone) : deux raccourcis près du
// haut, vers les blocs de la fiche (ancres). Sur ordinateur, « Pour rentrer » est dans le bloc Y aller (sous l'affiche) : un seul lien.
const RENTRER_COURT = { fr: 'Pour rentrer', en: 'Getting home', it: 'Per tornare', es: 'Para volver', zh: '回程', ar: 'العودة' };
export const raccourcisFiche = (t, lang = 'fr') => `<p class="fiche-raccourcis"><a href="#y-aller">${ICO_INFO.lieu}<span>${esc(t.yAller || 'Y aller')}</span></a><a class="rc-rentrer" href="#rentrer"><span>${esc(RENTRER_COURT[lang] || RENTRER_COURT.fr)}</span></a></p>`;
function enTeteFiche(s, { t, lieu, tr = (x) => x, lang = 'fr', L = null, sousBillets = '' }) {
  const ou = [s.lieu, s.ville && !sansAccent(s.lieu || '').includes(sansAccent(s.ville)) ? s.ville : ''].filter(Boolean).join(', ') || lieu;
  return `${STYLE_TETE_FICHE}<header class="fiche-tete">
    ${s.genres ? `<p class="genre">${esc(genresLangue(s.genres, lang))}</p>` : ''}
    ${enJournee(s) ? `<p class="moment-jour haut-fiche" title="${esc(t.enJourneeInfo)}">${esc(t.enJournee)}</p>` : ''}${(() => { const { titre, sous } = titreFiche(s, lang); return `<h1>${esc(titre)}</h1>${sous ? `<p class="sous-titre-fiche" dir="auto">${esc(sous)}</p>` : ''}`; })()}
    <p class="fiche-cle"><span class="fc-quand"><time datetime="${esc(s.heureInconnue ? s.jour : debutLd(s.debut)) /* panel tour 16 : « minuit » 23:59 = 00:00, comme le JSON-LD */}">${esc(dateLongue(s.debut, t))}${esc(heureFiche(s, t))}</time>${esc(finTexte(s, t))}</span>${ou ? `<span class="fc-ou">${esc(ou)}</span>` : ''}<span class="fc-prix${prixInconnu(s, t) ? ' fc-nc' : ''}">${esc(prixAffiche(s, t))}</span>${prixSurPlaceTexte(s, t) ? `<span class="fc-surplace">${esc(prixSurPlaceTexte(s, t))}</span>` : ''}${s.autres_dates?.length ? `<span class="fc-autres">${esc(autresDatesTexte(s, t, tr))}</span>` : ''}</p>
    <p class="fiche-cle-actions">${boutonBillets(s, t, { L })}${boutonOrga(s, lang)}</p>${ligneSource(s, lang)}${sousBillets}
    ${raccourcisFiche(t, lang)}
  </header>`;
}
// Carte « Organisé par » (08/12/2026, panel tour 3 : absente de 42 % des fiches). L'organisateur quand on le connaît (compte
// Instagram vérifié de la soirée) ; sinon le lieu de la soirée, présenté comme tel (jamais « organisé par » le lieu, qu'on
// ne sait pas), avec son Instagram vérifié ou sa page Teufy ; sinon rien.
const ICO_ORGA = '<span class="orga-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/></svg></span>';
// Panel tour 30 (organisateurs, fiche Char Bell : icône Instagram sur une carte qui mène à l'itinéraire) : carte « Lieu de la
// soirée » sans compte Instagram = épingle de carte, comme le bouton « Itinéraire » des pages de lieu.
const ICO_ORGA_CARTE = '<span class="orga-ico orga-ico-carte" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.5" fill="currentColor"/></svg></span>';
// 09/12/2026 (panel tour 8) : compte Instagram coupé proprement (après « _ » ou « . ») quand il ne tient pas sur une ligne.
export const compteCoupable = (x) => esc(x).replace(/([._])(?=[^._])/g, '$1<wbr>');
// Panel tour 31 (concurrents : deux « Voir sur Instagram » sur la même fiche, l'un vers la publication, l'autre vers le compte) :
// quand le bouton principal mène déjà à une publication Instagram, la carte de l'organisateur ou du lieu dit « Voir le profil ».
export const VOIR_PROFIL = { fr: 'Voir le profil', en: 'See profile', it: 'Vedi il profilo', es: 'Ver el perfil', zh: '查看主页', ar: 'عرض الحساب' };
function carteOrga(s, { t, tr = (x) => x, base = '', lang = 'fr', L = null, lieu = '' } = {}) {
  const voirInsta = estLienInstagram(lienInfosDe(s)) ? (VOIR_PROFIL[lang] || VOIR_PROFIL.fr) : t.voirInsta;
  const badge = orgaPartenaire(s, L) ? badgePartenaire(tr, s.instagram && !L?.partenaire ? 'orga' : 'lieu') : ''; // panel tour 30
  if (s.instagram && s.organisateur) return `<a class="orga-carte" href="https://www.instagram.com/${esc(s.instagram)}/" target="_blank" rel="noopener">${ICO_ORGA}<span class="orga-txt"><small>${esc(tr('Organisé par'))}${badge}</small><b dir="${s.organisateur ? 'auto' : 'ltr'}">${s.organisateur ? esc(s.organisateur) : `<bdi dir="ltr">@${compteCoupable(s.instagram)}</bdi>`}</b>${s.organisateur ? `<em dir="ltr">@${compteCoupable(s.instagram)}</em>` : ''}</span><span class="orga-cta">${esc(voirInsta || tr('Voir sur Instagram'))} →</span></a>`;
  if (s.organisateur) return `<div class="orga-carte">${ICO_ORGA}<span class="orga-txt"><small>${esc(tr('Organisé par'))}${L?.partenaire ? badge : ''}</small><b dir="auto">${esc(s.organisateur)}</b></span></div>`;
  const nom = String(s.lieu || '').trim(); if (!nom) return '';
  const ville = s.ville && !sansAccent(nom).includes(sansAccent(s.ville)) ? s.ville : '';
  if (L?.instagram) return `<a class="orga-carte orga-lieu" href="https://www.instagram.com/${esc(L.instagram)}/" target="_blank" rel="noopener">${ICO_ORGA}<span class="orga-txt"><small>${esc(t.lieuSoiree)}${L.partenaire ? badge : ''}</small><b dir="auto">${esc(L.nom || nom)}</b><em dir="ltr">@${compteCoupable(L.instagram)}</em></span><span class="orga-cta">${esc(voirInsta)} →</span></a>`;
  if (L?.slug) return ''; // la carte « Le lieu » (page Teufy du lieu, horaires) est déjà sur la fiche
  return `<a class="orga-carte orga-lieu" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(lieu || [nom, s.ville].filter(Boolean).join(', '))}" target="_blank" rel="noopener">${ICO_ORGA_CARTE}<span class="orga-txt"><small>${esc(t.lieuSoiree)}</small><b>${esc(nom)}</b>${ville ? `<em>${esc(ville)}</em>` : ''}</span><span class="orga-cta">${esc(t.itineraire)} →</span></a>`;
}
// Âge minimum relevé sur la soirée elle-même (lot données, 08/12/2026) : un nombre plausible seulement (16 à 25), sinon rien.
// 09/12/2026 (panel tour 8 : Mansory Muzik « Dress code club, 18+ », Compil 90s-2000s « Soirée interdite aux mineurs » affichées
// « âge minimum non précisé ») : en secours du champ age_min (lot données), l'âge écrit en toutes lettres dans le texte de la soirée.
export const ageDuTexte = (x) => { const t = String(x || ''); const m = t.match(/(?:^|[^\d])(1[6-9]|2[0-5])\s?(?:\+|ans?\s+(?:et\s+plus|minimum|révolus))(?![\d])|\+\s?(1[6-9]|2[0-5])\s?ans\b|(?:réservée?|interdite?)\s+aux\s+(?:plus|moins)\s+de\s+(1[6-9]|2[0-5])\s+ans/i);
  if (m) return Number(m[1] || m[2] || m[3]); return /interdite?\s+aux\s+mineurs|réservée?\s+aux\s+majeurs|\bmajeurs\s+uniquement/i.test(t) ? 18 : null; };
export const ageMinSoiree = (x) => { const n = Number(x); return Number.isInteger(n) && n >= 16 && n <= 25 ? n : null; };
// Infos pratiques de la fiche (08/12/2026, panel tour 6 : trois cases « non précisé » à la suite faisaient une fiche à moitié
// vide). Seules les infos connues sont en cases (dress code, âge, verres, heure de fin) ; les inconnues tiennent sur une ligne
// discrète. Accès fauteuil : jamais relevé (décision du directeur), mais la ligne donne un vrai moyen de demander (Instagram ou
// site du lieu, sa page Teufy, sinon l'Instagram de l'organisateur), jamais « appelle le lieu » sans numéro. Rien d'inventé.
// 09/12/2026 (panel tour 10, autres : ligne accès / âge / fin à y 1367 sur la fiche, personne ne la voit) : elle est sortie des
// infos pratiques et placée juste sous le bouton Billets, dans l'en-tête de la fiche (ligneAcces) ; les cases connues restent.
const ageDeSoiree = (s, d, tr) => (ageMinSoiree(s.age_min) ? `${ageMinSoiree(s.age_min)}+` : d?.age_min ? tr(d.age_min) : ''); // celui de la soirée d'abord
// 09/12/2026 (panel tour 11 : « Non précisé par l'organisateur : âge minimum » encombrait le premier écran) : la mention des
// infos inconnues (âge, heure de fin) descend ici, sous les cases connues ; l'accès fauteuil reste sous le bouton Billets.
function infosPratiques(s, { t, tr = (x) => x, lang = 'fr' } = {}) {
  const d = detailsDuLieu(s), fin = finConnue(s), age = ageDeSoiree(s, d, tr);
  const cases = [[tr('Dress code'), d?.dress_code && tr(d.dress_code)], [t.ageMin, age], [t.finSoiree, fin ? heure(s.fin, t) : '']].filter((x) => x[1]);
  // Panel tour 15 (jeunes : « Non précisé par l'organisateur : âge minimum. », tournure administrative) : une ligne naturelle par
  // info manquante, « Âge minimum : non précisé · Heure de fin : non précisée ».
  const N = NC_PRATIQUE[lang] || NC_PRATIQUE.fr, inconnus = [!age ? N.age : '', !fin ? N.fin : ''].filter(Boolean);
  return `${cases.length ? `<dl>${cases.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}${inconnus.length ? `<p class="y-note nc-pratique"><span class="nc-ligne">${inconnus.map(esc).join('<br>')}</span></p>` : ''}`;
}
export const NC_PRATIQUE = {
  fr: { age: 'Âge minimum : non précisé', fin: 'Heure de fin : non précisée' },
  en: { age: 'Minimum age: not given', fin: 'End time: not given' },
  it: { age: 'Età minima: non indicata', fin: 'Orario di fine: non indicato' },
  es: { age: 'Edad mínima: no indicada', fin: 'Hora de fin: no indicada' },
  zh: { age: '最低年龄：未说明', fin: '结束时间：未说明' },
  ar: { age: 'الحد الأدنى للسن: غير محدد', fin: 'وقت الانتهاء: غير محدد' },
};
// Accès fauteuil sans aucun contact connu (ni lieu, ni organisateur) : un e-mail prérempli vers l'adresse de contact de Teufy
// (panel tour 11, autres : « 24 fiches sans aucun moyen de demander »). Aucune information d'accès n'est inventée.
export const ACCES_DEMANDE = { fr: 'pose-nous la question par e-mail', en: 'ask us by email', it: 'chiedicelo via e-mail', es: 'pregúntanos por e-mail', zh: '发邮件问我们', ar: 'اسألنا بالبريد الإلكتروني' };
const OBJET_ACCES = { fr: 'Accès fauteuil', en: 'Wheelchair access', it: 'Accesso in sedia a rotelle', es: 'Acceso en silla de ruedas', zh: '轮椅通道', ar: 'الوصول بالكرسي المتحرك' };
// Panel tour 13 (jeunes : la phrase fauteuil repoussait l'affiche sous la ligne de flottaison ; autres : elle doit rester visible) :
// sous Billets, une seule ligne courte et discrète, un lien qui dit à qui demander (« Accès fauteuil : demander au lieu »).
// Aucune donnée d'accès inventée ; le détail (« pas encore relevé par Teufy ») reste dans le nom du lien et la page Accessibilité.
export const ACCES_COURT = {
  lieu: { fr: 'Accès fauteuil : demander au lieu', en: 'Wheelchair access: ask the venue', it: 'Accesso in sedia a rotelle: chiedi al locale', es: 'Acceso en silla de ruedas: pregunta al local', zh: '轮椅通道：请询问场所', ar: 'الوصول بالكرسي المتحرك: اسأل المكان' },
  orga: { fr: "Accès fauteuil : demander à l'organisateur", en: 'Wheelchair access: ask the organiser', it: "Accesso in sedia a rotelle: chiedi all'organizzatore", es: 'Acceso en silla de ruedas: pregunta al organizador', zh: '轮椅通道：请询问主办方', ar: 'الوصول بالكرسي المتحرك: اسأل المنظم' },
  nous: { fr: 'Accès fauteuil : nous demander', en: 'Wheelchair access: ask us', it: 'Accesso in sedia a rotelle: chiedi a noi', es: 'Acceso en silla de ruedas: pregúntanos', zh: '轮椅通道：问我们', ar: 'الوصول بالكرسي المتحرك: اسألنا' },
  nc: { fr: 'Accès fauteuil : pas encore relevé', en: 'Wheelchair access: not checked yet', it: 'Accesso in sedia a rotelle: non ancora verificato', es: 'Acceso en silla de ruedas: aún no comprobado', zh: '轮椅通道：尚未核实', ar: 'الوصول بالكرسي المتحرك: لم يتحقق منه بعد' },
};
// Panel tour 13 (autres : « le mail passe par Teufy, aucun délai annoncé ») : aucun délai promis (rien d'inventé) ; le message dit
// seulement que la réponse du lieu sera ajoutée sur la fiche dès qu'on l'aura.
export const ACCES_REPONSE = { fr: "La réponse du lieu sera ajoutée sur la fiche de la soirée dès que nous l'aurons.", en: "The venue's answer will be added to the event page as soon as we have it.", it: 'La risposta del locale sarà aggiunta alla scheda della serata appena la avremo.', es: 'La respuesta del local se añadirá a la ficha de la fiesta en cuanto la tengamos.', zh: '一旦收到场所的答复，我们会立即添加到活动页面。', ar: 'سنضيف رد المكان إلى صفحة السهرة فور حصولنا عليه.' };
const QUESTION_ACCES = { fr: (n, l) => `Bonjour, la soirée « ${n} »${l ? ` (${l})` : ''} est-elle accessible en fauteuil roulant ?`, en: (n, l) => `Hello, is "${n}"${l ? ` (${l})` : ''} wheelchair accessible?`, it: (n, l) => `Buongiorno, la serata « ${n} »${l ? ` (${l})` : ''} è accessibile in sedia a rotelle?`, es: (n, l) => `Hola, ¿la fiesta « ${n} »${l ? ` (${l})` : ''} es accesible en silla de ruedas?`, zh: (n, l) => `您好，「${n}」${l ? `（${l}）` : ''}是否方便轮椅进入？`, ar: (n, l) => `مرحبًا، هل سهرة « ${n} »${l ? ` (${l})` : ''} متاحة للكراسي المتحركة؟` };
// Panel tour 26 (concurrents : « Accès fauteuil : pas encore relevé » sur 73 fiches sur 73, une ligne vide d'information) : la fiche
// ne montre la ligne que si l'accès a été relevé (champ de la soirée ou de la fiche du lieu, tel qu'écrit par la source) ; la phrase
// générale (« pas encore relevé, demande au lieu ») reste sur la page Accessibilité. Rien d'inventé.
export const accesConnu = (s, L = null) => { const v = [s?.accesFauteuil, s?.acces_fauteuil, L?.details?.acces_fauteuil, L?.acces_fauteuil].find((x) => typeof x === 'string' && x.trim());
  return v ? v.replace(/\s+/g, ' ').trim().slice(0, 120) : ''; };
export function ligneAcces(s, { t, base = '', lang = 'fr', L = null, email = '' } = {}) {
  const ext = ' target="_blank" rel="noopener"';
  const insta = (c) => ({ href: `https://www.instagram.com/${c}/`, ext, qui: 'lieu', titre: `@${c}` });
  const cible = L?.instagram ? insta(L.instagram)
    : L?.site && /^https?:\/\//.test(L.site) ? { href: L.site, ext, qui: 'lieu' }
      : s.contactLieu?.instagram ? insta(s.contactLieu.instagram)
        : s.contactLieu?.site ? { href: s.contactLieu.site, ext, qui: 'lieu' }
          : L?.slug ? { href: `${base}${pre(lang)}clubs-bars/${L.slug}/`, ext: '', qui: 'lieu' }
            : s.instagram ? { ...insta(s.instagram), qui: 'orga' }
              : email ? { href: `mailto:${email}?subject=${encodeURIComponent(`${OBJET_ACCES[lang] || OBJET_ACCES.fr} : ${s.nom || ''}`)}&body=${encodeURIComponent(`${(QUESTION_ACCES[lang] || QUESTION_ACCES.fr)(s.nom || '', [s.lieu, s.ville].filter(Boolean).join(', '))}\n\n${ACCES_REPONSE[lang] || ACCES_REPONSE.fr}`)}`, ext: '', qui: 'nous', titre: ACCES_REPONSE[lang] || ACCES_REPONSE.fr }
                : { href: `${base}${pre(lang)}accessibilite/`, ext: '', qui: 'nc' };
  // Panel tour 14 (autres, P0 : « pas encore relevé » n'était plus que dans l'attribut title, invisible au toucher et mal lu par
  // VoiceOver et NVDA) : l'état est écrit en clair (accesEtat, la phrase exacte que cite la page Accessibilité), puis le lien
  // dit à qui demander ; le lien est relié à l'état (aria-describedby) pour qu'un lecteur d'écran lise les deux.
  const connu = accesConnu(s, L), T0 = TXT[lang] || TXT.fr;
  return `<p class="y-note infos-nc acces-court"><span class="acces-etat" id="acces-etat">${esc(connu ? `${T0.accesFauteuil}${lang === 'zh' ? '：' : lang === 'fr' ? ' : ' : ': '}${connu}` : accesEtat(lang))}</span><span class="acces-sep" aria-hidden="true"> · </span><a href="${esc(cible.href)}"${cible.ext}${cible.titre ? ` title="${esc(cible.titre)}"` : ''} aria-describedby="acces-etat">${esc(ACCES_LIEN[cible.qui][lang] || ACCES_LIEN[cible.qui].fr)}</a></p>`;
}
// Phrase d'état de la ligne « Accès fauteuil » (fiches) : la page Accessibilité la cite mot pour mot (test panel14-site).
export const accesEtat = (lang = 'fr') => { const T0 = TXT[lang] || TXT.fr; return `${T0.accesFauteuil}${lang === 'zh' ? '：' : lang === 'fr' ? ' : ' : ': '}${T0.accesNC}`; };
// Lien qui suit l'état : à qui demander (verbe seul, l'état est écrit juste avant).
export const ACCES_LIEN = {
  lieu: { fr: 'demander au lieu', en: 'ask the venue', it: 'chiedi al locale', es: 'pregunta al local', zh: '请询问场所', ar: 'اسأل المكان' },
  orga: { fr: "demander à l'organisateur", en: 'ask the organiser', it: "chiedi all'organizzatore", es: 'pregunta al organizador', zh: '请询问主办方', ar: 'اسأل المنظم' },
  nous: { fr: 'nous demander', en: 'ask us', it: 'chiedi a noi', es: 'pregúntanos', zh: '问我们', ar: 'اسألنا' },
  nc: { fr: 'en savoir plus', en: 'learn more', it: 'scopri di più', es: 'más información', zh: '了解更多', ar: 'اعرف المزيد' },
};
// Lien pour l'organisateur (08/12/2026, panel tour 6 : 0 fiche sur 81 ne s'adressait à lui) : vers le contact de la page Partenaires.
// 09/12/2026 (panel tour 8 : formulaire vide, arrivée sur le formulaire « avantage ») : le lien porte le nom, la date et la
// billetterie de la soirée ; site/app.js préremplit le formulaire et l'amène en haut de l'écran.
// 09/12/2026 (panel tour 10 : « nom, Instagram et ville vides alors que la fiche affiche Nightcore Music, @nightcore_musicoff,
// Nice ») : l'organisateur, son compte Instagram et la ville connus de la fiche passent aussi (jamais le lieu pris pour l'organisateur).
// Panel tour 24 (organisateurs : « Corrige la fiche » arrivait sur « Choisir (facultatif) » et le message copié commençait par
// « Demande de partenariat ») : le lien dit pourquoi on vient (motif=fiche, orga, affiche), le formulaire présélectionne ce motif.
export const lienContactSoiree = (s, { base = '', lang = 'fr', affiche = false, motif = '' } = {}) => { const q = new URLSearchParams();
  if (s?.nom) q.set('soiree', String(s.nom).slice(0, 120)); if (/^\d{4}-\d{2}-\d{2}$/.test(s?.jour || '')) q.set('date', s.jour);
  { const b = s ? (lienBillet(s.url) ? s.url : (s.offres || []).map((o) => o.url).find(lienBillet)) : ''; if (/^https:\/\//.test(b || '') && b.length < 400) q.set('billetterie', b); }
  if (s?.organisateur) q.set('orga', String(s.organisateur).slice(0, 120));
  if (/^[A-Za-z0-9._]{1,30}$/.test(s?.instagram || '')) q.set('insta', `@${s.instagram}`);
  if (s?.ville) q.set('ville', String(s.ville).slice(0, 60));
  if (affiche) q.set('affiche', '1');
  if (/^(?:fiche|orga|affiche|avant)$/.test(motif)) q.set('motif', motif); // panel tour 24 : motif présélectionné (en dernier : l'ordre des autres champs ne change pas)
  const qs = q.toString(); return `${base}${pre(lang)}partenaires/${qs ? `?${esc(qs)}` : ''}#contact`; };
// Panel tour 18 (organisateurs : 19 fiches sur 73 sans organisateur crédité, rien ne le disait) : sans organisateur connu (ni nom, ni
// compte Instagram), la fiche le dit en clair et propose à l'organisateur de se signaler (même formulaire prérempli).
export const ORGA_INCONNU = { fr: ['Organisateur non précisé', "C'est toi ? Corrige la fiche"], en: ['Organiser not specified', 'Is it you? Correct the listing'], it: ['Organizzatore non indicato', 'Sei tu? Correggi la scheda'], es: ['Organizador no indicado', '¿Eres tú? Corrige la ficha'], zh: ['主办方未注明', '是你吗？修改这场派对的信息'], ar: ['المنظم غير محدد', 'هل أنت المنظم؟ صحّح المعلومات'] };
export const sansOrganisateur = (s) => !!s && organisateurNonPrecise(s); // règle du lot données (organisateur, compte ou billetterie de l'organisateur)
// Panel tour 26 (Le Mome & Adame « Organisateur non précisé » au Dix-Huit, Ben Carter « Le Dix-Huit » au même lieu) : sans organisateur
// connu, une soirée dans un lieu de la base est dite « Au programme de <lieu> » (fait sûr : elle a lieu là), jamais « organisé par ».
export const AU_PROGRAMME = { fr: 'Au programme de', en: 'On the programme at', it: 'In programma a', es: 'En el programa de', zh: '场地：', ar: 'ضمن برنامج' };
// Panel tour 28 (organisateurs, autres : « Au programme de Le Dix-Huit », « de El Mediator », « de Casino de Beaulieu ») : la
// préposition s'accorde au nom du lieu. Français : de + le → du, de + les → des, de + la / l' gardés, voyelle → d', nom commun
// en tête (Casino, Zénith, Théâtre…) → du / de la / de l'. Espagnol : de + El → del. Le nom du lieu n'est jamais changé.
const NOMS_MASC = /^(?:casino|z[ée]nith|th[ée][âa]tre|palais|club|bar|cin[ée]ma|centre|complexe|stade|dome|d[ôo]me|ch[âa]teau|chapiteau|forum|parc|port|pub|restaurant|cabaret|caf[ée]|domaine|jardin|quai|cercle|mus[ée]e|studio|loft|hangar|garage|bateau|yacht|rooftop|beach|patio|salon|sporting|village)$/i;
const NOMS_FEM = /^(?:salle|maison|villa|plage|cave|halle|terrasse|chapelle|p[ée]niche|sc[èe]ne|galerie|brasserie|guinguette|discoth[èe]que|bo[îi]te|factory|ferme|base|place|friche|grange|citadelle|arena|ar[èe]ne)$/i;
const NOMS_VOY = /^(?:op[ée]ra|espace|h[ôo][tt]el|[ée]glise|auditorium|amphith[ée][âa]tre|ar[ée]na|atelier|usine|entrep[ôo]t|abbaye|orangerie|olympia)$/i;
export function deLieu(nom = '', lang = 'fr') {
  const n = String(nom || '').trim(); if (!n) return '';
  if (lang === 'es') return /^el\s/i.test(n) ? `del ${n.slice(3)}` : `de ${n}`;
  if (lang !== 'fr') return n;
  const [m1] = n.split(/[\s'’-]/);
  if (/^le\s/i.test(n)) return `du ${n.slice(3)}`;
  if (/^les\s/i.test(n)) return `des ${n.slice(4)}`;
  if (/^(?:la\s|l['’])/i.test(n)) return `de ${n}`; // « de La Rascasse », « de L'Étage » : nom propre gardé tel quel
  if (NOMS_VOY.test(m1)) return `de l'${n}`;
  if (NOMS_MASC.test(m1)) return `du ${n}`;
  if (NOMS_FEM.test(m1)) return `de la ${n}`;
  if (/^[aeiouy]/i.test(sansAccent(n))) return `d'${n}`; // voyelle (jamais devant un h, aspiré ou non : « de Hangar »)
  return `de ${n}`;
}
export const AU_PROGRAMME_DE = { fr: 'Au programme', es: 'En el programa' };
export const auProgramme = (nom, lang = 'fr') => (AU_PROGRAMME_DE[lang] ? `${AU_PROGRAMME_DE[lang]} ${deLieu(nom, lang)}` : `${AU_PROGRAMME[lang] || AU_PROGRAMME.fr}${lang === 'zh' ? '' : ' '}${nom}`);
export const lieuProgramme = (s) => { const l = String(s?.lieu || '').replace(/\s+/g, ' ').trim();
  return l.length >= 3 && l.length <= 60 && sansAccent(l).toLowerCase() !== sansAccent(String(s?.ville || '')).toLowerCase() && !/^\d|\b(rue|avenue|boulevard|bd|route|chemin|place|quai)\b/i.test(l) && !/^(?:lieu|venue|tba|à confirmer|secret)/i.test(l) ? l : ''; };
export const lienOrganisateur = ({ t, base = '', lang = 'fr', s = null, L = null }) => { const [nc0, lien] = ORGA_INCONNU[lang] || ORGA_INCONNU.fr;
  // Panel tour 27 (10 fiches « Organisateur non précisé », dont El Mediator, Casino de Beaulieu, Urban Lab) : le lieu écrit par la
  // billetterie suffit (fait sûr : la soirée a lieu là), même hors de la base des lieux ; « non précisé » seulement sans aucun lieu.
  const nomLieu = L?.nom || lieuProgramme(s);
  const nc = nomLieu ? auProgramme(nomLieu, lang) : nc0;
  // Panel tour 31 (concurrents : « Au programme d'Urban Lab · C'est toi ? » juste sous la carte « Lieu de la soirée », étiquette sans
  // contenu) : quand la fiche montre déjà le lieu, seulement la question à l'organisateur, sans redire le lieu.
  if (sansOrganisateur(s) && nomLieu && t?.orgaQ) return `<p class="y-note orga-lien orga-inconnu">${esc(t.orgaQ)} <a href="${lienContactSoiree(s, { base, lang, motif: 'fiche' })}">${esc(t.orgaLien)}</a></p>`;
  return sansOrganisateur(s) ? `<p class="y-note orga-lien orga-inconnu"><b>${esc(nc)}</b>${esc(DEUXP(lang))}<a href="${lienContactSoiree(s, { base, lang, motif: 'fiche' })}">${esc(lien)}</a></p>`
    : `<p class="y-note orga-lien">${esc(t.orgaQ)} <a href="${lienContactSoiree(s, { base, lang, motif: 'orga' })}">${esc(t.orgaLien)}</a></p>`; }; // panel tour 26 : « Je suis l'organisateur » présélectionné
// Fiche sans affiche (carte texte) : lien discret pour l'envoyer (09/12/2026, panel tour 10, organisateurs). Pas de téléversement
// (le site n'a pas de serveur) : le formulaire prérempli prépare le message, l'affiche part en lien ou en pièce jointe dans la
// conversation Instagram ou l'e-mail, comme le dit le formulaire.
export const ENVOIE_AFFICHE = { fr: ["Tu as l'affiche ?", 'Envoie-la'], en: ['Got the poster?', 'Send it'], it: ['Hai la locandina?', 'Inviala'], es: ['¿Tienes el cartel?', 'Envíalo'], zh: ['有海报吗？', '发给我们'], ar: ['لديك الملصق؟', 'أرسله'] };
// Programme du mois du lieu, en petit sous le billet de la fiche (panel tour 15) : vignette 120 px, légende visible, lien vers l'image entière.
export const programmeMini = (s, { base = '', lang = 'fr' } = {}) => { if (!s?.affiche) return ''; const leg = altProgramme(s.lieu, lang);
  const v = [480, 400, 800].map((l) => s.affiche.replace(/\.jpg$/, `-${l}.webp`)).find((f) => f !== s.affiche && existsSync(path.join(ROOT, f))) || s.affiche;
  return `<figure class="programme-mini"><a href="${base}${esc(s.affiche)}" target="_blank" rel="noopener"><img src="${base}${esc(v)}" alt="${esc(leg)}" width="120" height="${s.dims ? Math.round(120 * s.dims[1] / s.dims[0]) : 150}" loading="lazy" decoding="async"></a><figcaption class="legende-programme">${esc(leg)}<br><a class="lien" href="${base}${esc(s.affiche)}" target="_blank" rel="noopener">${esc(VOIR_PROGRAMME[lang] || VOIR_PROGRAMME.fr)}</a></figcaption></figure>`; };
// Panel tour 32 (organisateurs, concurrents : carte « Programme de L'Antre » aux deux tiers vide, on ne comprenait pas qu'elle s'ouvre) :
// la légende dit ce que c'est et donne un lien clair vers l'image entière.
const VOIR_PROGRAMME = { fr: 'Voir le programme en grand', en: 'View the full programme', it: 'Vedi il programma completo', es: 'Ver la programación completa', zh: '查看完整节目单', ar: 'عرض البرنامج كاملًا' };
// Panel tour 31 (organisateurs, concurrents : Je Dis Techno, X-Mas Party by Nightcore… badge « Partenaire » et « Tu as l'affiche ?
// Envoie-la » demandé au public) : jamais sur la fiche d'un organisateur ou d'un lieu partenaire (Teufy lui demande l'affiche directement).
export const lienEnvoieAffiche = (s, { base = '', lang = 'fr', L = null, partenaires } = {}) => { if (orgaPartenaire(s, L, partenaires)) return '';
  const [q, a] = ENVOIE_AFFICHE[lang] || ENVOIE_AFFICHE.fr;
  return `<p class="envoie-affiche">${esc(q)} <a href="${lienContactSoiree(s, { base, lang, affiche: true })}">${esc(a)}</a></p>`; };
// Panel tour 26 : une fiche fusionnée (lieux-doublons.mjs) garde tous ses noms (`noms`) : « Boka Club » retrouve « Club Le Magot (BOKA Club) ».
const nomsLieu = (l) => (l.noms?.length ? l.noms : [l.nom]);
// Contrôle terrain du 12/12/2026 (soirée du Skyfall à Cannes rattachée au Sky Bar de Saint-Tropez) : la fiche du lieu doit être dans
// la même commune que la soirée (Juan-les-Pins = Antibes, Golfe-Juan = Vallauris, Monte-Carlo = Monaco) ; ville inconnue : nom seul.
const COMMUNE_DE = { 'juan-les-pins': 'antibes', 'golfe-juan': 'vallauris', 'monte-carlo': 'monaco', beausoleil: 'monaco', 'cap-d-ail': 'monaco' };
const communeLieu = (v) => { const k = slug(villeLieu(v || '')); return COMMUNE_DE[k] || k; };
export const memeCommune = (a, b) => !a || !b || communeLieu(a) === communeLieu(b);
const lieuDe = (s, lieux) => (lieux || []).find((l) => l.slug && memeCommune(s.ville, l.ville) && nomsLieu(l).some((n) => normLieu(n).length >= 3 && (normLieu(s.lieu) === normLieu(n) || normLieu(s.lieu).startsWith(normLieu(n)))));
// Panel tour 13 (autres : LCP de la fiche Ben Carter en 3G lente 2,0 → 5,3 s) : sans affiche, la photo du lieu est l'image
// principale de la fiche : chargée tout de suite, en priorité, et annoncée dans l'en-tête (préchargement fait par gabarit).
export const imagePrioritaire = (html) => String(html).replace(/(<img class="vignette-ville"[^>]*?) loading="lazy"([^>]*>)/, (m, a, b) => (/fetchpriority=/.test(m) ? m : `${a} fetchpriority="high"${b}`)).replace(/sizes="\(min-width:980px\) 50vw, (\d+)vw"/, (m, v) => `sizes="(min-width:860px) ${Math.round((460 * v) / 92)}px, ${v}vw"`);
function pageSoiree({ lang, t, tr, base, compte, T, chemin, s, soirees, maj, lieux }) {
  const P = pre(lang);
  const sa = (x) => sansAccent(String(x || '')).toLowerCase(); // pas de « Antibes, Antibes » quand l'adresse contient déjà la ville
  // Lieu, adresse et ville sans répétition (23/11/2026 : « Nice, Nice », « 40 Rue Droite, 40 Rue Droite », « 06000 Nice, France Nice »).
  const lieu = (() => { const parts = [];
    for (const x of [s.lieu, String(s.adresse || '').replace(/,?\s*France\s*$/i, ''), s.ville].map((x) => String(x || '').trim()).filter(Boolean))
      for (const y0 of x.split(/\s*,\s*/)) { const y = y0.replace(/\bFrance\b/gi, '').replace(/\s{2,}/g, ' ').trim().replace(/^(.{3,}?)\s+\1$/u, '$1').replace(/(\d{5}\s+)?(\p{Lu}[\p{L}'-]+)\s+\2$/u, '$1$2'); /* 03/12/2026 : « 06000 Nice Nice », « 13006 Marseille 13006 Marseille » */ const k = sa(y); if (k && !parts.some((p) => sa(p).includes(k))) parts.push(y); }
    return parts.join(', '); })();
  // La même ville d'abord (puis le reste de la région), pour que les suggestions soient utiles.
  const villeDabord = (l) => (s.filtreVille === 'autres' ? l : [...l.filter((x) => x.filtreVille === s.filtreVille), ...l.filter((x) => x.filtreVille !== s.filtreVille)]);
  // Suggestions dans la même zone (23/11/2026 : une soirée à Marseille proposait Lille, Grenoble, Rennes) : sur la Côte, toute la
  // Côte ; ailleurs en France ou en Occitanie, la même ville seulement.
  const proche = (x) => (s.zone === 'cote' || !s.zone ? (x.zone || 'cote') === 'cote' : x.zone === s.zone && x.filtreVille === s.filtreVille);
  // 02/12/2026 (contrôle terrain) : « Le même soir » proposait jusqu'à 132 km (Nice → Saint-Tropez). Quand les deux soirées ont
  // des coordonnées : 50 km au plus, les plus proches d'abord ; sinon, la ville d'abord comme avant.
  // Contrôle terrain du 09/12/2026 (Saint-Tropez : 3 soirées de Cannes à 70 km, Caribbean Royal à Toulon absent) : une soirée sans
  // coordonnées prend le centre connu de sa ville (CENTRES) pour la distance, jamais une distance par défaut.
  const posDe = (x) => (Number.isFinite(x.lat) && Number.isFinite(x.lng) ? [x.lat, x.lng] : (CENTRES.find(([re]) => re.test(x.ville || '')) || []).slice(1));
  const kmDe = (x) => { const [a, b] = posDe(s), [c, d] = posDe(x); return Number.isFinite(a) && Number.isFinite(c) ? Math.hypot((c - a) * 111, (d - b) * 80) : null; };
  // Même secteur (Var, Cannes, Nice…) d'abord, puis les plus proches.
  // Contrôle terrain du 12/12/2026 (Bandol → Roquebrune-sur-Argens 79 km et Sainte-Maxime 73 km ; Toulon → Nice et Cannes à
  // 100-126 km dans « Même style ») : une suggestion est à 40 km au plus (KM_SUGGESTION : Toulon-Bandol 18 km, Nice-Cannes 27 km,
  // Fréjus-Saint-Tropez 30 km, Nice-Monaco 14 km, soit 40 à 50 min de route au plus le soir) ; distance inconnue : même commune
  // seulement. Rien d'assez proche : le bloc n'est pas affiché (mini), plutôt que de proposer loin.
  // Contrôle terrain du 30/12/2026 (Menton → Beaulieu, Tourrette-Levens et Grasse avant Monaco à 10 km) : « autres » n'est pas un
  // secteur (villes éparses) ; ces fiches prennent les plus proches d'abord.
  const memeSecteur = (x) => s.filtreVille !== 'autres' && x.filtreVille === s.filtreVille;
  const assezPres = (x) => suggestionAssezProche(kmDe(x), x, s);
  const meme = villeDabord(soirees.filter((x) => x.jour === s.jour && x.id !== s.id && proche(x) && assezPres(x)))
    .sort((a, b) => Number(memeSecteur(b)) - Number(memeSecteur(a)) || (kmDe(a) ?? 25) - (kmDe(b) ?? 25)); // panel tour 11 : les 6 plus proches, puis affiches d'abord et ordre des heures
  // Contrôle terrain du 23/12/2026 (C-07 : Antibes → Cannes à 7,8 km affichée après Nice à 19 km) : les 6 retenues s'affichent dans
  // l'ordre du choix (même secteur, puis distance) ; affiches d'abord puis heures seulement entre soirées à égalité.
  const rang = (x) => [Number(!memeSecteur(x)), kmDe(x) ?? 25];
  meme.splice(0, meme.length, ...ordreDuJour(meme.slice(0, 6), { afficheDabord: true }).map((x) => [x, rang(x)]).sort(([, a], [, b]) => a[0] - b[0] || a[1] - b[1]).map(([x]) => x));
  // Panel tour 12 (fiche Ben : 2,3 Mo une fois défilée) : 6 suggestions au plus en tout, en petites vignettes (480 px, srcset).
  const style = villeDabord(soirees.filter((x) => x.id !== s.id && x.jour !== s.jour && proche(x) && assezPres(x) && x.styles.some((k) => s.styles.includes(k)))).slice(0, Math.max(0, 6 - meme.length)).map((x, i) => [x, i]).sort((a, b) => Number(avecAffiche(b[0])) - Number(avecAffiche(a[0])) || a[1] - b[1]).map(([x]) => x);
  const mini = (l, titre) => (l.length ? `<section class="similaires reveal"><h2>${titre}</h2><div class="grille">${espacerMemesAffiches(l).map((x) => carte(x, { t, base, lang, compacte: true })).join('')}</div></section>` : '');
  const offres = s.offres.length ? `<div class="offres"><p class="pied-titre">${esc(t.comparer)}</p>${s.offres.map((o, i) => `<a href="${esc(o.url)}" target="_blank" rel="noopener"><span>${esc(nomPlateforme(o.url))}</span><b>${esc(o.prix == null ? t.prixBillet : prixTexte(o.prix, t))}</b>${i === 0 && o.prix != null && s.offres.slice(1).some((x) => x.prix != null) && s.offres.slice(1).every((x) => x.prix == null || x.prix > o.prix) ? `<i>${esc(t.meilleurPrix)}</i>` : ''}</a>`).join('')}</div>` : '';
  const prog = s.affiche && (s.programme || estProgramme(s.affiche)); // panel tour 14 : affiche-programme du lieu
  // Panel tour 15 (organisateurs, P1 : la grille de décembre de L'Antre restait l'image principale de 5 fiches) : une affiche-programme
  // n'est jamais la grande image de tête. En tête, le billet date / style / lieu (ou la vraie photo du lieu) ; dessous, le programme
  // en petit, avec sa légende, qui ouvre l'image entière.
  // Panel tour 16 (organisateurs, RFM Party 80 : photo du Zénith sans légende, on croyait voir l'artiste) : une photo du lieu en tête
  // de fiche est toujours légendée « Photo du lieu : X ».
  const sansAff = `${VIGNETTE_TEXTE && !photoVraieDuLieu(s) ? ficheBillet(s, { base, t, lang, surFiche: true }) : `<div class="affiche-fiche">${imagePrioritaire(vignette(s, base, t, lang))}</div>${photoVraieDuLieu(s) ? legendePhotoLieu(s, lang) : ''}`}`;
  const img = s.affiche && !prog ? image(base, s.affiche, { alt: t.affiche + s.nom, sizes: '(min-width:860px) 460px, 92vw', attrs: `fetchpriority="high"${s.dims ? ` width="${s.dims[0]}" height="${s.dims[1]}"` : ''}${s.dims && s.dims[0] < 560 ? ` class="petite" style="max-width:min(100%,${s.dims[0]}px)"` : ''}` })
    : prog ? `${sansAff}${programmeMini(s, { base, lang })}${lienEnvoieAffiche(s, { base, lang, L: lieuDe(s, lieux) })}`
      : `${sansAff}${lienEnvoieAffiche(s, { base, lang, L: lieuDe(s, lieux) })}`;
  const corps = `<article class="fiche carte-donnees" data-id="${s.id}" data-jour="${s.jour}" data-debut="${esc(debutLd(s.debut))}" data-fin="${esc(finFiche(s))}">
  ${filFiche(lang, [`<a href="${base}${P}">Teufy</a>`, s.zone === 'occitanie' ? `<a href="${base}${P}occitanie/">${esc((LIB_NAV[lang] || LIB_NAV.fr).occitanie)}</a>` : s.zone === 'france' ? `<a href="${base}${P}france/">${esc(t.franceNav)}</a>` : `<a href="${base}${P}#agenda">${esc(t.agenda)}</a>`], esc(titreFiche(s, lang).titre))}
  ${enTeteFiche(s, { t, lieu, tr, lang, L: lieuDe(s, lieux) }) /* panel tour 20 : la ligne « Accès fauteuil » n'est plus dans l'en-tête (elle repoussait l'affiche sous le pli) */}
  <div class="fiche-grille">
    <div class="fiche-affiche${prog ? ' avec-programme' : ''}${s.affiche && !prog && s.dims && (s.dims[0] / s.dims[1] > 0.95 || s.dims[0] < 560) ? ' cadre' : ''}${s.affiche && !prog && s.dims && s.dims[0] / s.dims[1] > 1.2 ? ' large' : ''}">${s.affiche && !prog && s.dims && (s.dims[0] / s.dims[1] > 0.95 || s.dims[0] < 560) && existsSync(path.join(ROOT, s.affiche.replace(/\.jpg$/, '-480.webp'))) /* contrôle du 23/12/2026 : affiche arrivée sans sa version 480 = lien cassé */ ? `<img class="fond-flou" src="${base}${s.affiche.replace(/\.jpg$/, '-480.webp')}" alt="" aria-hidden="true">` : ''}${img}</div>
    <div class="fiche-infos">
      ${'' /* Panel tour 20 (jeunes, concurrents : « Accès fauteuil : pas encore relevé » au 1er écran de 73 fiches sur 73, l'affiche passait
        sous le pli) : la ligne reste visible, juste APRÈS l'affiche, en tête des infos (jamais avant l'affiche). */}${accesConnu(s, lieuDe(s, lieux)) ? ligneAcces(s, { t, base, lang, L: lieuDe(s, lieux), email: emailContact(T) }) : ''}
      ${s.accroche ? `<p class="fiche-accroche"${attrFr(lang, s.accroche)}>${esc(s.accroche)}</p>` : ''}
      ${carteOrga(s, { t, tr, base, lang, L: lieuDe(s, lieux), lieu })}
      ${lienOrganisateur({ t, base, lang, s, L: lieuDe(s, lieux) })}
      ${s.description && s.description !== s.accroche ? `<p class="fiche-desc"${attrFr(lang, s.description)}>${esc(s.description)}</p>` : ''}
      ${lang === 'fr' && (s.description || '').length < 260 ? presentation(s, { t, L: lieuDe(s, lieux), lieu }) : ''}
      ${lineUp(s, { tr, base, lang })}
      ${s.heureInconnue ? '' : `<div class="rebours-bloc" data-debut="${esc(debutLd(s.debut))}"><p class="pied-titre">${esc(t.commenceDans)}</p><p class="rebours-grand rebours" data-debut="${esc(debutLd(s.debut))}" data-long="1"></p></div>`}
      ${infosPratiques(s, { t, tr, base, lang, L: lieuDe(s, lieux) })}
      ${'' /* Panel tour 4 : « Pour rentrer » était la dernière ligne du bloc Y aller (6 écrans plus bas sur téléphone) : remonté
        avant le code promo et le comparateur, sous l'âge minimum (même texte, même station de taxis : rien d'inventé). Sur
        ordinateur, le bloc Y aller est sous l'affiche, en haut : la ligne y est en tête (une seule des deux visible, style.css). */}
      ${'' /* Panel tour 32 (concurrents : la même phrase « Pour rentrer » deux fois dans la page, ici et dans Y aller) : une seule fois,
        visible sur téléphone comme sur ordinateur (la règle d'affichage est écrite avec la ligne). */}<style>@media(min-width:860px){.fiche-infos .rentrer-haut.rentrer-seul{display:block}}</style>
      <p class="y-note rentrer-seul rentrer-haut" id="rentrer">${esc(texteRentrer(s, t))}${lienRentrer(s, t)}</p>
      <p class="fiche-actions">
        <a class="bouton contour sombre" href="${base}site/ics/${fichierIcs(s.id, lang)}" download>${esc(t.calendrier)}</a>
        <a class="bouton contour sombre" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(lieu)}" target="_blank" rel="noopener">${esc(t.itineraire)}</a>
        ${boutonPartage(t.partager)}
        <button type="button" class="bouton contour sombre story" data-story="${esc(JSON.stringify((() => { const n = parseInt(h(s.nom), 16), te = [[255, 90, 60], [255, 46, 110], [130, 80, 255], [40, 170, 255], [61, 255, 138], [255, 200, 60]]; return { nom: s.nom, quand: `${dateLongue(s.debut, t)}${avecHeure(s, t)}${precisionMinuit(s, t) /* suites terrain 30/12 : la story aussi */}`, lieu, genres: genresLangue((s.genres || '').split(' · ').slice(0, 3).join(' · '), lang), affiche: s.affiche ? `${base}${s.affiche}` : '', a: te[n % 6], b: te[(Math.floor(n / 7) % 5 + 1 + n % 6) % 6], site: URL_SITE.replace(/^https?:\/\//, '').replace(/\/$/, ''), compte, fichier: `teufy-${s.id}.png` }; })()))}">${ICO_IG}<span>${esc(tr('Story Instagram'))}</span></button>
        <a class="bouton contour sombre whatsapp" href="https://wa.me/?text=${encodeURIComponent(`${tr('On y va ?')} ${s.nom}${VIRG(lang)}${dateLongue(s.debut, t)}${avecHeure(s, t)}${precisionMinuit(s, t) /* terrain 30/12 : « à minuit (nuit du 31 au 1er) », comme la fiche */}${VIRG(lang)}${lieu}\n${URL_SITE}${pre(lang)}soiree/${s.id}/`)}" target="_blank" rel="noopener">${esc(tr('Proposer à mes potes'))}</a>
        <button type="button" class="coeur grand"${nomAcc(t.ajouterFav, s)} aria-pressed="false"></button>
      </p>
      ${promoDe(s) ? blocPromo(promoDe(s), t, tr, s) : ''}
      ${offres}
      ${(() => { const L = lieuDe(s, lieux); if (!L) return '';
        const H = horairesSoir(L);
        return `<a class="fiche-lieu lieu-mini" href="${base}${pre(lang)}clubs-bars/${esc(L.slug)}/" data-ville="${esc(slug(L.ville || ''))}"${H ? ` data-horaires="${esc(JSON.stringify(H.plages))}"` : ''}${L.soirs?.length ? ` data-soirs="${esc(JSON.stringify(L.soirs))}"` : ''}>${L.photo ? `<img src="${base}${esc(L.photo)}" alt="" width="56" height="56" loading="lazy">` : ''}<span><small>${esc(tr('Le lieu'))}</small><b>${esc(L.nom)}</b><span class="lieu-statut" hidden></span><em>${esc(tr('Horaires, dress code et autres soirées'))} →</em></span></a>`; })()}
      ${nuitComplete(s, { lieux, tr, base, lang })}
      <p class="source-fiche">${s.url || s.sourcePage ? `${esc(tr('Infos relevées sur'))} <a href="${esc(s.url || s.sourcePage)}" target="_blank" rel="noopener nofollow">${esc(nomPlateforme(s.url || s.sourcePage))}</a>. ` : ''}${sourceVerifiee(s, tr)}${esc(tr('Une erreur ?'))} ${esc(tr('Signale-la'))} <a href="https://ig.me/m/${esc(compte.replace(/^@/, ''))}" target="_blank" rel="noopener">${esc(t.surInstagram)}</a> ${esc(t.ouBien)} <a href="mailto:${esc(emailContact(T))}?subject=${encodeURIComponent(`Teufy : ${s.nom}`)}">${esc(t.parEmail)}</a>. <a href="${base}${P}faq/#sources">${esc(tr('Nos sources'))}</a></p>
    </div>
    <div class="fiche-aside">
      ${yAller(s, t, lieu, { sansRentrer: true })}
    </div>
  </div>
</article>
${aBilletterie(s) ? `<div class="barre-billets" hidden><div><b>${esc(prixAffiche(s, t))}</b><small>${esc(dateCourte(s.debut, t))}${esc(avecHeure(s, t))}${esc(precisionMinuit(s, t)) /* panel tour 19 : nuit précisée aussi dans la barre */}</small></div>${boutonBillets(s, t)}</div>` : '' /* panel tour 10 : pas de barre collante sans vraie billetterie */}
${mini(meme, esc(t.memeSoir))}
${mini(style, esc(t.memeStyle))}
<p class="retour"><a class="bouton" href="${base}${P}${s.zone === 'occitanie' ? 'occitanie/' : s.zone === 'france' ? 'france/' : '#agenda'}">${esc(s.zone === 'occitanie' ? tr("Toutes les soirées d'Occitanie") : t.toutes)}</a></p>`;
  // Panel tour 31 (concurrents : onglet « Villes » allumé alors que le fil d'Ariane dit « Agenda ») : une fiche est rangée dans l'Agenda.
  const rubriqueNav = '';
  // Panel tour 32 (concurrents, P1 : 35 fiches avec le nom brut de la source dans le <title>, og:title et le JSON-LD, « BRODINSKI (+ Tobhi
  // TM & Friends / Lariate Club) », « PONY PONY RUN RUN ») : Google, WhatsApp et les aperçus montrent le même nom que le H1 (titreFiche).
  const nomPropre = titreFiche(s, lang).titre || s.nom;
  return gabarit({ rubriqueNav, lang, t, titre: titreCourt([nomPropre, dateCourte(s.debut, t), s.lieu || s.ville]), description: `${nomPropre}, ${dateLongue(s.debut, t)}${s.heureInconnue ? '' : ` ${heure(s.debut, t)}`}, ${lieu}. ${s.accroche || ''} ${prixTexte(s.prix, t)}`.trim().slice(0, 300), chemin, base, corps, compte, maj,
    complements: complementsSoiree(s, lang), // Bing (24/12/2026) : organisateur et line-up réels de la fiche quand la description est courte
    indexer: !horsZoneIndex(s), image: imagePartage(s), ld: [jsonEvent(s, lang, lieuDe(s, lieux)), fil(lang, [['Teufy', ''], s.zone === 'occitanie' ? ['Occitanie', 'occitanie/'] : s.zone === 'france' ? [t.franceNav, 'france/'] : [t.agenda, '#agenda'], [nomPropre, chemin]].filter(Boolean))] }); // terrain 16/12 : même fil que la page (étape Agenda)
}

// « Y aller » : parkings, transports, vélos et taxis autour du lieu (OpenStreetMap), plus un itinéraire en transports.
// « Pour rentrer » (08/12/2026, panel tour 3 : réponse générique) : la station de taxis la plus proche quand on la connaît.
// Les lignes de nuit et derniers départs ne sont pas dans nos données (contenus/lieux-proches.json : arrêts et lignes, sans
// horaires) : rien n'est inventé.
function yAller(s, t, lieu, { sansRentrer = false } = {}) {
  const p = s.proches;
  const dist = (m) => t.aPied.replace('{m}', m).replace('{min}', Math.max(1, Math.round(m / 80)));
  const dest = s.approx || !s.lat ? encodeURIComponent(s.adresse || lieu) : `${s.lat},${s.lng}`; // adresse exacte si le point n'est pas encore connu
  const li = (a, b) => `<li><span>${a}</span><small>${b}</small></li>`;
  const parkings = (p?.parkings || []).map((x) => li(esc(x.nom || t.parking), esc([x.type === 'underground' ? t.souterrain : '', x.payant === false ? t.gratuitP : x.payant ? t.payantP : '', dist(x.m)].filter(Boolean).join(VIRG(langDe(t))))));
  const trans = (p?.transports || []).map((x) => li(`<b class="ligne ${x.type}">${esc(t[x.type])}${x.lignes ? ` ${esc(x.lignes.split(';').slice(0, 3).join(VIRG(langDe(t))))}` : ''}</b> ${esc(x.nom)}`, esc(dist(x.m))));
  if (p?.velo) trans.push(li(`<b class="ligne velo">${esc(t.velo)}</b> ${esc(p.velo.nom)}`, esc(dist(p.velo.m))));
  if (p?.taxi) trans.push(li(`<b class="ligne taxi">${esc(t.taxi)}</b> ${esc(p.taxi.nom)}`, esc(dist(p.taxi.m))));
  return `<div class="y-aller" id="y-aller"><p class="pied-titre">${esc(t.yAller)}</p>
    ${sansRentrer ? '' : `<p class="y-note rentrer-bas">${esc(texteRentrer(s, t))}${lienRentrer(s, t)}</p>`}
    ${parkings.length ? `<p class="y-titre">${esc(t.seGarer)}</p><ul>${parkings.join('')}</ul>` : ''}
    ${trans.length ? `<p class="y-titre">${esc(t.enTransports)}</p><ul>${trans.join('')}</ul>` : ''}
    ${s.lat && !s.approx ? `<div class="mini-carte" data-lat="${s.lat}" data-lng="${s.lng}" data-nom="${esc(lieu)}" role="region" aria-label="${esc(`${t.yAller} : ${lieu}`)}"></div>` : ''}
    <p class="y-liens"><a class="lien" href="https://www.google.com/maps/dir/?api=1&amp;destination=${dest}&amp;travelmode=transit" target="_blank" rel="noopener">${esc(t.itiTransports)}</a></p>
</div>`;
}
// 08/12/2026 (panel tour 7 : « Pour rentrer » sans aucun lien officiel) : lien vers le site officiel du réseau de bus de la
// commune (horaires, lignes de nuit), seulement pour les réseaux dont le site a été ouvert et vérifié le 08/12/2026 (réponse
// 200, site du réseau lui-même) ; ailleurs sur la Côte et dans le Var, le réseau régional ZOU ! (bus et trains de la Région
// Sud). Aucune ligne ni horaire n'est écrit sur la fiche. Non vérifiables ce jour (site protégé contre les robots, jamais
// deviné) : Lignes d'Azur (Nice), Palm Bus (Cannes), Réseau Mistral (Toulon) : la fiche donne alors le lien régional.
export const RESEAUX_OFFICIELS = [
  { re: /monaco|monte-?carlo/i, nom: 'Compagnie des Autobus de Monaco (CAM)', url: 'https://www.cam.mc/', verifie: '2026-12-08' },
  { re: /antibes|juan|valbonne|sophia|biot|vallauris|golfe-juan|villeneuve-loubet/i, nom: 'Envibus', url: 'https://www.envibus.fr/', verifie: '2026-12-08' },
  { re: /menton|roquebrune(?!-sur-argens|\s+sur\s+argens)|cap-martin/i, nom: 'Zestbus', url: 'https://www.zestbus.fr/', verifie: '2026-12-08' },
  // Site protégé contre les robots : adresse confirmée par les documents officiels de la Métropole TPM (metropoletpm.fr), 08/12/2026.
  { re: /toulon|la seyne|seyne-sur-mer|six-fours|hyeres|hyères|la garde|le pradet|la valette/i, nom: 'Réseau Mistral', url: 'https://www.reseaumistral.com/', verifie: '2026-12-08' },
  // 09/12/2026 (panel tour 9 : Nice 35/35 et Cannes 2/2 n'avaient que les cars ZOU !) : adresses confirmées par les sites des
  // collectivités (nice.fr, page « En transports en commun » : lignesdazur.com ; cannes.com, page Palm à la demande : palmbus.fr).
  { re: /cannes|le cannet|mandelieu|mougins|th[eé]oule/i, nom: 'Palm Bus', url: 'https://www.palmbus.fr/', verifie: '2026-12-09' },
  { re: /\bnice\b|saint-laurent-du-var|cagnes|villefranche-sur-mer|beaulieu-sur-mer|saint-jean-cap-ferrat|cap-d.ail|\b[eè]ze\b|la trinit[eé]|\bvence\b|\bcarros\b/i, nom: "Lignes d'Azur", url: 'https://www.lignesdazur.com/', verifie: '2026-12-09' },
];
export const RESEAU_REGIONAL = { nom: 'ZOU ! Région Sud', url: 'https://zou.maregionsud.fr/', verifie: '2026-12-08' };
// Le réseau régional n'est pas le bus de nuit de la ville (panel tour 8) : on le dit tel quel.
const LIB_REGIONAL = { fr: 'Cars régionaux', en: 'Regional coaches', it: 'Pullman regionali', es: 'Autocares regionales', zh: '地区大巴', ar: 'الحافلات الإقليمية' };
const LIB_RESEAU = { fr: 'Horaires et lignes officiels', en: 'Official timetables and routes', it: 'Orari e linee ufficiali', es: 'Horarios y líneas oficiales', zh: '官方时刻表和线路', ar: 'المواعيد والخطوط الرسمية' };
export const reseauOfficiel = (s) => { if (s?.zone === 'occitanie' || s?.zone === 'france') return null; const v = `${s?.ville || ''} ${s?.lieu || ''}`; return RESEAUX_OFFICIELS.find((r) => r.re.test(v)) || RESEAU_REGIONAL; };
export const lienRentrer = (s, t) => { const r = reseauOfficiel(s); if (!r) return ''; const l = String(t?.locale || 'fr').slice(0, 2); return ` <a class="lien lien-reseau" href="${esc(r.url)}" target="_blank" rel="noopener">${esc((r === RESEAU_REGIONAL ? LIB_REGIONAL : LIB_RESEAU)[l] || (r === RESEAU_REGIONAL ? LIB_REGIONAL : LIB_RESEAU).fr)} : ${esc(r.nom)}</a>`; };
const texteRentrer = (s, t) => { const x = s.proches?.taxi; return x?.nom && t.rentrerTaxi ? t.rentrerTaxi(x.nom, t.aPied.replace('{m}', x.m).replace('{min}', Math.max(1, Math.round(x.m / 80)))) : t.rentrer; };
// Adresse e-mail de contact officielle (source de vérité : entreprises/teufy.yaml, contacts.general), comme les pages légales.
const emailContact = (T) => (T && T.email) || 'teufy.app@gmail.com';

// Rubriques « Pour un date », « Restos », « Activités » : partenaires identifiés et classés.
// Date de réouverture (MM-JJ) d'une adresse fermée en ce moment pour la saison (contenus/saisons-nuit.json), sinon ''.
// Panel tour 25 (lot données, Honey Club « Fermé, réouverture le 1 avril » avec des soirées les 11 et 25/12) : la saison d'une ville
// (Juan-les-Pins, Saint-Tropez, Ramatuelle) était appliquée à chacun de ses lieux (26 lieux marqués fermés). Maintenant : seule la
// saison propre d'un lieu connu (contenus/saisons-nuit.json, « lieux », avec sa source) le dit fermé, et un lieu qui a une soirée
// à venir n'est jamais « fermé ». La saison de la ville reste pour les guides Instagram « après la boîte » (src/guide.mjs).
const nLieuSaison = (x) => sansAccent(x).replace(/[^a-z0-9]/g, '');
/** Le lieu a une soirée à venir (ses soirées relevées, ou une soirée de l'agenda à son nom). */
export function aUneSoireeAVenir(p = {}, soirees = [], now = new Date()) {
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(now.getTime() - 5 * 3600e3));
  if ((p.soirs || []).some((x) => String(x?.[0] || '') >= jour)) return true;
  const n = nLieuSaison(p.nom); if (n.length < 3) return false;
  return (soirees || []).some((s) => s && Date.parse(s.debut) >= now.getTime() - 6 * 3600e3 && (nLieuSaison(s.lieu) === n || (nLieuSaison(s.lieu).startsWith(n) && n.length >= 5)) && (!p.ville || !s.ville || nLieuSaison(s.ville) === nLieuSaison(p.ville)));
}
// Date de réouverture (MM-JJ) d'une adresse fermée en ce moment pour la saison (contenus/saisons-nuit.json, « lieux »), sinon ''.
export function reouverture(p, now = new Date(), S = lire(path.join(ROOT, 'contenus', 'saisons-nuit.json'), {}), { soirees = [] } = {}) {
  const l = (S.lieux || []).find((x) => nLieuSaison(x.nom) === nLieuSaison(p.nom) && (!x.ville || nLieuSaison(x.ville) === nLieuSaison(p.ville)));
  if (!l || !/^\d{2}-\d{2}$/.test(l.de || '')) return '';
  if (!horsSaison({ nom: p.nom, ville: p.ville }, now, { lieux: [l] })) return '';
  if (aUneSoireeAVenir(p, soirees, now)) return '';
  return l.de;
}
function pageSorties({ lang, t, tr, base, compte, T, chemin, maj, partenaires, cleS }) {
  const C = SORTIES[cleS], handle = compte.replace(/^@/, '');
  // Seulement la région (Côte d'Azur, Var, Monaco) et une seule fiche par lieu (un même lieu a parfois deux comptes Instagram).
  const region = (p) => !HORS_ZONE.test(`${p.ville || ''} ${p.adresse || ''}`) && (!p.ville || (CENTRES.some(([re]) => re.test(p.ville)) && !HORS_ZONE.test(p.ville)));
  const nomN = (p) => sansAccent(p.nom).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const l = [];
  for (const p of (partenaires || []).filter((x) => x.nom && x.categorie && C.filtre(x) && region(x))) {
    const d = l.find((q) => q.categorie === p.categorie && (q.ville || '') === (p.ville || '') && (nomN(q).startsWith(nomN(p)) || nomN(p).startsWith(nomN(q)) || (p.site && q.site && p.site.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] === q.site.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])));
    if (!d) { l.push({ ...p }); continue; }
    if (nomN(p).length < nomN(d).length) d.nom = p.nom; // le nom le plus court (« Great Game » plutôt que « Great Game Party Room »)
    for (const k of ['instagram', 'site', 'fichier', 'adresse', 'prix']) d[k] ||= p[k];
    if ((p.description || '').length > (d.description || '').length) d.description = p.description;
  }
  // 08/12/2026 (panel tour 6 : Plage Beau Rivage listée en décembre sans mention) : une adresse hors saison
  // (contenus/saisons-nuit.json) passe en fin de liste avec sa date de réouverture.
  // Panel tour 23 (autres : Plage Beau Rivage, fermée, encore 4e : le regroupement par ville du script la remettait dans Nice) :
  // les adresses hors saison sortent de la liste regroupée et passent dans un bloc à part, en fin de page.
  for (const p of l) p.reouverture = reouverture(p);
  const fermesSaison = l.filter((p) => p.reouverture);
  l.splice(0, l.length, ...l.filter((p) => !p.reouverture));
  const ICO = { ig: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/></svg>',
    site: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.5" fill="currentColor"/></svg>' };
  // Panel tour 14 (curieux : « logo rond sur fond flou » en tête de chaque restaurant, aucune vraie photo) : plus de bannière ;
  // une carte compacte, le logo en petite pastille à côté du nom (quand on l'a), type, ville et prix d'abord.
  const carteP = (p, i) => `<article class="fiche-lieu sortie-compacte" style="--i:${i % 8}" data-ville-nom="${esc(p.ville || '')}">${bandeauPhotoAdresse(p, base, lang) /* panel tour 21 */}
    <div class="fiche-corps">
    <div class="sortie-tete">${p.fichier ? `<img class="sortie-logo" src="${base}${esc(p.fichier)}" alt="" width="48" height="48" loading="lazy" decoding="async">` : ''}<div>
    <p class="genre">${esc(typeVille(tr(SORTIES.categories[p.categorie] || ''), p.ville || '', lang))}${p.prix ? ` <span class="fiche-prix">${esc(p.prix.replace(/\s+/g, ''))}</span>` : ''}</p>
    <h3>${esc(p.nom)}</h3>${p.categorie === 'restaurant' ? ligneCuisine(cuisineDe(p.description), lang) : ''}</div></div>
    ${p.reouverture ? `<p class="petit hors-saison">${esc(t.horsSaison(new Intl.DateTimeFormat(t.locale || 'fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`2024-${p.reouverture}T12:00:00Z`))))}</p>` : ''}
    ${p.description ? `<p class="fiche-desc">${esc(tr(p.description))}</p>` : ''}
    ${cleS === 'dates' && p.date_raison ? `<p class="petit">♥ ${esc(tr(p.date_raison))}</p>` : ''}
    <p class="lieu-actions">${p.instagram ? `<a href="https://www.instagram.com/${esc(p.instagram)}/" target="_blank" rel="noopener" aria-label="Instagram @${esc(p.instagram)}">${ICO.ig}<span>Instagram</span></a>` : ''}${p.site ? `<a href="${esc(p.site)}" target="_blank" rel="noopener">${ICO.site}<span>${esc(t.siteWeb)}</span></a>` : ''}${p.adresse || p.ville ? `<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent([p.nom, p.adresse, p.ville].filter(Boolean).join(', '))}" target="_blank" rel="noopener">${ICO.map}<span>${esc(t.itineraire)}</span></a>` : ''}</p>
    ${cleS === 'dates' ? '' : lienCorrigeLieu(p, base, lang)}
    </div>
  </article>`;
  const spots = cleS === 'dates' ? SPOTS_DATE.map((g, k) => `<section class="bloc-large reveal"><h2>${esc(tr(g.titre))}</h2><div class="spots">${g.lieux.map(([nom, ville, texte], i) => { const ph = PHOTOS_SPOTS[nom] || photoVille(ville); return `<article class="spot-carte${ph ? '' : ' sans-photo'}" style="--i:${i}">${ph ? `<figure class="spot-photo">${image(base, ph.fichier, { alt: `${nom}, ${ville}`, sizes: '(min-width:980px) 380px, 92vw', attrs: 'loading="lazy" decoding="async" width="800" height="533"' })}<figcaption>${esc(tr(PHOTOS_SPOTS[nom] ? 'Photo' : 'Photo de la ville'))} : ${esc(ph.auteur)}${esc(VIRG(lang))}<a href="${esc(ph.source)}" target="_blank" rel="noopener nofollow">${esc(ph.licence)}</a></figcaption></figure>` : `<span class="spot-vignette" aria-hidden="true">${ICONES[k] || '✦'}</span>`}<div class="spot-corps"><p class="genre">${esc(ville)}</p><h3>${esc(nom)}</h3><p>${esc(tr(texte))}</p><p class="lieu-actions"><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`${nom}, ${ville}`)}" target="_blank" rel="noopener">${ICO.map}<span>${esc(t.itineraire)}</span></a></p></div></article>`; }).join('')}</div></section>`).join('\n') : '';
  // 24/11/2026 (directeur : « vérifie si le haut des pages n'a pas besoin de jolies images ») : peu de logos (Restos 6, Activités 5)
  // donnaient un en-tête vide ; une photo d'ambiance de la DA à la place (les logos restent dans « Les bonnes adresses »).
  const logosS = l.filter((x) => x.fichier).map((x) => x.fichier), photoS = cleS !== 'dates' && logosS.length < 8 ? { restaurants: photoAmbiance('diner', 'terrasse') }[cleS] || null : null;
  // 08/12/2026 (panel tour 5) : /activites/ montrait une file d'attente de club (photo d'ambiance hors sujet) : sans vraie
  // photo du sujet, pas d'image (jamais les affiches de club du collage par défaut).
  const sansCollage = cleS === 'activites' && !(logosS.length >= 4);
  const corps = `${heroCourt({ partage: t.partager, base, photo: photoS, images: cleS === 'dates' ? Object.values(PHOTOS_SPOTS).map((x) => x.fichier) : null, logos: cleS === 'dates' || photoS ? null : (logosS.length >= 4 ? logosS : null), seules: sansCollage, alt: tr(C.etiquette), etiquette: tr(C.etiquette), h1: tr(C.h1), p: esc(tr(C.p)), k: 8 + Object.keys(SORTIES).indexOf(cleS) })}
${spots}
<section class="bloc-large reveal">${l.length ? `<h2>${tr('Les bonnes adresses de nos <em>partenaires</em>')}</h2>` : ''}${l.length ? `<div class="fiches" data-grouper="1">${l.map(carteP).join('')}</div>` : cleS === 'dates' || fermesSaison.length ? '' : `<p class="vide">${esc(tr(SORTIES.vide))}</p>`}${fermesSaison.length ? `<h3 class="sorties-hors-saison">${esc(t.js.fermeMaint) /* panel tour 27 : chaque adresse du bloc a sa date de réouverture : « Fermé maintenant », pas « hors saison » */}</h3><div class="fiches fiches-hors-saison">${fermesSaison.map((p, i) => carteP(p, l.length + i)).join('')}</div>` : ''}${ctaIg(handle, t.orgaBouton, T.email)}</section>`;
  return gabarit({ lang, t, titre: tr(C.titre), description: tr(C.desc), chemin, base, corps, compte, maj, image: cleS === 'dates' ? Object.values(PHOTOS_SPOTS)[0]?.fichier : undefined, ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [tr(C.etiquette), chemin]]),
    ...(l.length ? [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: l.map((p, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': p.categorie === 'restaurant' ? 'Restaurant' : 'LocalBusiness', name: p.nom, ...(p.adresse || p.ville ? { address: { '@type': 'PostalAddress', streetAddress: p.adresse || undefined, addressLocality: p.ville || undefined } } : {}), ...(p.site ? { url: p.site } : {}) } })) }] : [])] });
}

// Panel tour 3 (08/12/2026) : « TOULON ET NICE » restait en français dans les 6 langues ; les villes sont séparées par « · ».
// Nom d'un rendez-vous dans la langue de la page (panel tour 13 : « 14 juillet » non traduit).
export const nomRendezVous = (f, lang) => (f.noms && f.noms[lang]) || f.nom;
// Panel tour 25 (lot données, curieux : en décembre, 1re carte de /festivals/ = logo noir et blanc de Couleurs Urbaines, festival de juin) :
// les festivals de la saison en cours d'abord, ceux d'une autre saison en fin ; un logo n'est pas un vrai visuel (après les photos et
// affiches) ; puis l'ordre des dates.
const MOIS_FEST = { janv: [1], fevr: [2], mars: [3], avri: [4], mai: [5], juin: [6], juil: [7], aout: [8], sept: [9], octo: [10], nove: [11], dece: [12],
  hive: [12, 1, 2], prin: [3, 4, 5], ete: [6, 7, 8], auto: [9, 10, 11] };
export function moisFestival(f = {}) {
  const p = sansAccent(f.periode || '').toLowerCase();
  if (/toute l.annee|toute l annee|all year/.test(p)) return new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const m = new Set(); for (const w of p.split(/[^a-z]+/)) { const k = w.slice(0, 4); for (const x of MOIS_FEST[k] || MOIS_FEST[w] || []) m.add(x); }
  if (f.debut_prochaine) m.add(+String(f.debut_prochaine).slice(5, 7));
  return m;
}
/** Le festival a lieu ce mois-ci ou le mois prochain (sans période connue : on ne sait pas, compté hors saison). */
export const festivalEnSaison = (f, now = new Date()) => { const m = moisFestival(f), c = now.getUTCMonth() + 1; return m.has(c) || m.has((c % 12) + 1); };
/** Image d'un logo (adresse « logo », « favicon ») : pas un vrai visuel du festival. */
export const visuelLogo = (f = {}) => /logo|favicon|brand/i.test(String(f.image || ''));
export const ordreFestivals = (l, aImage, now = new Date()) => [...l].sort((a, b) => Number(festivalEnSaison(b, now)) - Number(festivalEnSaison(a, now))
  || Number(aImage(b) && !visuelLogo(b)) - Number(aImage(a) && !visuelLogo(a)) || Number(aImage(b)) - Number(aImage(a)) || (a.debut_prochaine || '9999').localeCompare(b.debut_prochaine || '9999'));
export const villesFestival = (v, lang = 'fr') => String(v || '').split(/\s+(?:et|&)\s+/i).join(VIRG(lang));
function pageFestivals({ lang, t, tr, base, compte, T, chemin, soirees, maj, festivalsGuide, partenaires }) {
  // 08/12/2026 (panel tour 7 : hors saison, « Coming up in the guide » puis une ligne au milieu de 250 px vides) : sans
  // festival à venir dans l'agenda, plus de bloc vide ; une phrase courte en tête du guide des festivals (dates officielles).
  const horsSaison = (html) => (soirees.length ? html : html.replace('</h2>', `</h2><p class="avert fest-hors-saison">${esc(t.festAgendaVide)}</p>`));
  const recherche = (n) => `https://www.google.com/search?q=${encodeURIComponent(`${n} site officiel`)}`;
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: soirees.filter((x) => x.affiche).map((x) => x.affiche), seules: true /* panel tour 5 : jamais d'affiches d'autres soirées (concerts, Noël) au-dessus de « aucun festival » */, alt: t.festivals, k: 1, etiquette: t.festivals, h1: t.festH1, p: esc(t.festP) })}
${soirees.length ? `<section class="bloc-large reveal"><h2>${t.festAgendaH2}</h2><div class="grille">${soirees.map((s) => carte(s, { t, base, lang })).join('')}</div></section>` : ''}
${horsSaison((festivalsGuide || []).length ? (() => {
  const parts = new Set((partenaires || []).map((p) => (p.instagram || '').toLowerCase()).filter(Boolean));
  const fmt = (d) => paris(`${d}T12:00:00Z`, { day: 'numeric', month: 'long', year: 'numeric' }, t.locale);
  const carteF = (f, i) => `<article class="carte-texte festival${parts.has(f.instagram) ? ' partenaire' : ''}${imageFestival(f, base) ? '' : ' sans-image'}" style="--i:${i % 8}">${imageFestival(f, base)}<p class="genre">${f.debut_prochaine ? esc(fmt(f.debut_prochaine)) : esc(tr(f.periode || ''))}${esc(VIRG(lang))}${esc(villesFestival(f.ville, lang))}${parts.has(f.instagram) ? `${esc(VIRG(lang))}${esc(t.partenaires)}` : ''}</p><h3>${esc(f.nom)}</h3>${f.styles ? `<p class="petit">${esc(tr(f.styles))}</p>` : ''}${f.description ? `<p>${esc(tr(f.description))}</p>` : ''}<p class="lieu-liens">${f.site ? `<a class="lien" href="${esc(f.site)}" target="_blank" rel="noopener">${esc(t.siteOfficiel)}</a>` : `<a class="lien" href="${recherche(f.nom)}" target="_blank" rel="noopener">${esc(t.siteOfficiel)}</a>`}${f.instagram ? `<a class="lien" href="https://www.instagram.com/${esc(f.instagram)}/" target="_blank" rel="noopener">@${esc(f.instagram)}</a>` : ''}</p></article>`;
  const tri = (a, b) => (a.debut_prochaine || '9999').localeCompare(b.debut_prochaine || '9999');
  // Panel tour 14 (curieux : Les Plages Électroniques et Le Bal des Fous, premières cartes, en texte seul) : ceux qui ont leur
  // image officielle d'abord (dans l'ordre des dates), puis les autres en cartes compactes.
  const ete = ordreFestivals(festivalsGuide.filter((f) => f.saison !== 'annee'), (f) => !!imageFestival(f, base)), annee = ordreFestivals(festivalsGuide.filter((f) => f.saison === 'annee'), (f) => !!imageFestival(f, base));
  // Panel tour 27 (curieux : vide noir de 210 px sous les cartes texte de « Toute l'année » sur téléphone : la carte avec image,
  // plus loin dans le carrousel, fixait la hauteur de toute la rangée) : festivals avec image et festivals sans image dans deux
  // rangées distinctes, chacune de hauteur homogène (numérotation continue).
  const rangees = (l) => { const avec = l.filter((f) => imageFestival(f, base)), sans = l.filter((f) => !imageFestival(f, base));
    return [avec, sans].filter((x) => x.length).map((x, k) => `<div class="cartes-texte${k ? ' festivals-suite' : ''}" tabindex="0">${x.map((f, i) => carteF(f, i + (k ? avec.length : 0))).join('')}</div>`).join(''); };
  const blocEte = ete.length ? `<section class="bloc-large reveal"><h2>${t.festGuideH2}</h2>${rangees(ete)}</section>` : '';
  const blocAnnee = annee.length ? `<section class="bloc-large reveal"><h2>${tr("Toute l'<em>année</em>")}</h2>${rangees(annee)}</section>` : '';
  // Panel tour 25 : hors de l'été (aucun festival d'été dans la saison), les festivals de toute l'année passent en premier.
  return ete.some((f) => festivalEnSaison(f)) || !blocAnnee ? `${blocEte}${blocAnnee}` : `${blocAnnee}${blocEte}`;
})() : `<section class="bloc-large reveal"><h2>${t.festGuideH2}</h2><div class="cartes-texte" tabindex="0">${FESTIVALS.map((f, i) => `<article class="carte-texte" style="--i:${i}"><p class="genre">${esc(tr(f.quand))}${esc(VIRG(lang))}${esc(f.ville === 'Partout' ? tr(f.ville) : f.ville)}</p><h3>${esc(f.nom)}</h3><p class="petit">${esc(tr(f.style))}</p><p>${esc(tr(f.texte))}</p><a class="lien" href="${recherche(f.nom)}" target="_blank" rel="noopener">${esc(t.siteOfficiel)}</a></article>`).join('')}</div></section>`)}
<section class="bloc-large reveal"><h2>${t.festRdvH2}</h2><div class="cartes-texte" tabindex="0">${RENDEZ_VOUS.map((f, i) => `<article class="carte-texte" style="--i:${i}"><p class="genre">${esc(tr(f.quand))}${f.ville ? `${esc(VIRG(lang))}${esc(f.ville)}` : ''}</p><h3>${esc(nomRendezVous(f, lang))}</h3><p>${esc(tr(f.texte))}</p></article>`).join('')}</div><p class="avert">${esc(t.festAvert)}</p></section>
${blocOrga({ t, tr, base, handle: compte.replace(/^@/, ''), lang })}`;
  return gabarit({ lang, t, titre: t.festTitre, description: t.festDesc, chemin, base, corps, compte, maj, image: soirees.find((x) => x.affiche)?.affiche, ld: [...ldOrganisation(T, compte, t, lang), ...jsonld(soirees, lang), fil(lang, [['Teufy', ''], [t.festivals, chemin]])] });
}

// --- Flux Instagram du compte ----------------------------------------------------------------------------------
const FLUX = path.join(ROOT, 'contenus', 'insta-flux.json');
async function fluxInstagram({ hist, ig, api, log }) {
  const dossier = path.join(SITE, 'img', 'insta');
  await mkdir(dossier, { recursive: true });
  let flux = lire(FLUX, []);
  if (ig && api.compteMedia) {
    try {
      const m = await api.compteMedia(ig, 12, 'media_url,thumbnail_url');
      const nouveaux = [];
      for (const x of m) {
        const src = x.media_type === 'VIDEO' ? x.thumbnail_url : x.media_url;
        const f = path.join(dossier, `${x.id}.jpg`);
        if (!existsSync(f) && !(src && await telecharger(src, f))) continue;
        webp(f, 480); webp(f, 800);
        nouveaux.push({ id: x.id, lien: x.permalink, image: path.relative(ROOT, f), reel: x.media_product_type === 'REELS' || x.media_type === 'VIDEO', carrousel: x.media_type === 'CAROUSEL_ALBUM', titre: String(x.caption || '').split('\n')[0].slice(0, 120), date: x.timestamp });
      }
      if (nouveaux.length) { flux = nouveaux; await writeFile(FLUX, JSON.stringify(flux, null, 1) + '\n'); }
    } catch (e) { log(`Site : flux Instagram non lu (${e.message})`); }
  }
  flux = flux.filter((x) => existsSync(path.join(ROOT, x.image)));
  if (flux.length >= 3) return flux.slice(0, 12);
  // Secours : couvertures gardées dans media/ par l'historique de publication.
  const vus = new Set();
  return hist.filter((x) => x.lien).slice(-12).reverse().map((x) => {
    const id = x.id; const p = lire(path.join(ROOT, 'media', id, 'publication.json'), null);
    const img = p ? (p.couverture || p.images?.[0]) : null;
    return { lien: x.lien, titre: (x.titre || x.publication?.titre || '').replace(/[[\]]/g, ''), image: img ? `media/${id}/${img}` : '', reel: /reel/.test(x.publication?.type || '') };
  }).filter((x) => x.image && existsSync(path.join(ROOT, x.image)) && !vus.has(x.image) && vus.add(x.image));
}
// 08/12/2026 (panel tour 7) : publications Instagram montrées sur le site. Celles dont la légende ou le visuel pousse à se
// dépêcher (« ces soirées vont partir vite », « À réserver avant le sold out ») ne sont plus affichées (règle du directeur :
// pas de fausse rareté) ; sur les pages étrangères, le texte de la vignette est la traduction de la légende si elle existe,
// sinon « Publication Instagram de Teufy » dans la langue de la page (plus de français lu par les lecteurs d'écran).
export const RE_PRESSION = /partir vite|sold[\s-]?out|c'est complet|avant que ce soit|[àa] r[ée]server (maintenant|avant)|places? limit[ée]es|derni[èe]res places|plus que \d+ places?/i;
export const postSansPression = (p) => !RE_PRESSION.test(String(p?.titre || ''));
const POST_IG = { fr: 'Publication Instagram de Teufy', en: 'Teufy Instagram post', it: 'Post Instagram di Teufy', es: 'Publicación de Instagram de Teufy', zh: 'Teufy 的 Instagram 帖子', ar: 'منشور Teufy على Instagram' };
export const titrePostLangue = (titre, lang = 'fr') => { if (lang === 'fr' || !titre) return titre; const x = trad(lang, titre); return x && x !== titre ? x : POST_IG[lang] || POST_IG.en; };
function grilleInsta(posts0, { t, base, compte, lang = 'fr' }) {
  const posts = posts0.filter(postSansPression).map((p) => ({ ...p, titre: titrePostLangue(p.titre, lang) }));
  if (!posts.length) return '';
  const handle = compte.replace(/^@/, '');
  const img = (p) => {
    const w = [480, 800].map((l) => p.image.replace(/\.jpg$/, `-${l}.webp`)).filter((f) => existsSync(path.join(ROOT, f)));
    return w.length ? `<img src="${base}${w.at(-1)}" srcset="${w.map((f) => `${base}${f} ${largeurWebp(path.join(ROOT, f))}w`).join(', ')}" sizes="(min-width:980px) 300px, 33vw" alt="${esc(p.titre)}" width="480" height="600" loading="lazy" decoding="async">` : `<img src="${base}${esc(p.image)}" alt="${esc(p.titre)}" width="480" height="600" loading="lazy" decoding="async">`;
  };
  return `<section class="insta reveal"><div class="insta-tete"><h2>${esc(t.insta)}</h2><a class="insta-compte" href="https://www.instagram.com/${esc(handle)}/" target="_blank" rel="noopener"><img src="${base}site/img/logo-96.webp" alt="" width="40" height="40">${esc(compte)}</a></div>
<div class="posts n${Math.min(posts.length, 9)}">${posts.slice(0, 9).map((p) => `<a href="${esc(p.lien)}" target="_blank" rel="noopener"${p.reel ? ' class="reel"' : p.carrousel ? ' class="carrousel"' : ''}>${img({ ...p, titre: p.titre ? '' : 'Instagram' })}${p.titre ? `<span>${esc(p.titre)}</span>` : ''}</a>`).join('')}</div>
<a class="bouton" href="https://www.instagram.com/${esc(handle)}/" target="_blank" rel="noopener">${esc(t.suivreInsta || compte)}</a></section>`;
}

// --- Images des actus -------------------------------------------------------------------------------------------
async function imagesActus(actus, { soirees, hist }) {
  const dossier = path.join(SITE, 'img', 'actus');
  await mkdir(dossier, { recursive: true });
  const pub = lire(path.join(ROOT, 'media', 'veille', 'publication.json'), null);
  const illustrees = new Set();
  for (const a of actus) {
    const f = path.join(dossier, `${h(a.source || a.cle)}.jpg`);
    a.visuel = false;
    // 1. Le visuel « Info de dernière minute » publié par la veille pour cette actu.
    if (!existsSync(f) && pub?.veille?.source && pub.veille.source === a.source) {
      const v = path.join(ROOT, 'media', 'veille', pub.images?.[0] || '');
      if (pub.images?.[0] && existsSync(v)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', v, '-vf', "scale='min(1080,iw)':-2", '-q:v', '3', f]);
    }
    if (existsSync(f)) { a.image_site = path.relative(ROOT, f); a.visuel = true; a.dims = [1080, 1350]; }
    // 2. La soirée dont l'actu parle : même lieu ET même date (panel tour 18, lot données : l'actu du Twiga menait au Jimmy'z par
    // « Monte » et « Carlo », celle du Bulldog n'avait pas de lien faute d'affiche). Lien même sans affiche ; son affiche sinon.
    const liee = soireeDeLActu(a, soirees);
    if (liee) { a.soiree = liee.id; if (!a.image_site && liee.affiche) { a.image_site = liee.affiche; a.dims = liee.dims; } }
    // 3. L'image de la source (téléchargée une fois : les liens Instagram expirent).
    if (!a.image_site && /^https?:/.test(a.image || '')) {
      const g = path.join(dossier, `${h(a.image)}-src.jpg`);
      // Audit du 14/12/2026 (606 images d'actus sans width/height, décalage de page de 0,06 sur ordinateur) : dimensions lues comme en 4.
      if (existsSync(g) || await telecharger(a.image, g)) { a.image_site = path.relative(ROOT, g); a.dims = tailleJpeg(g) || undefined; }
    }
    // 4. L'image de partage officielle (og:image) de l'article source.
    if (!a.image_site && /^https?:/.test(a.source || '')) {
      const g = path.join(dossier, `${h(a.source)}-og.jpg`);
      const u = existsSync(g) ? '' : await imageDePartage(a.source);
      if (existsSync(g) || (u && await telecharger(u, g))) { a.image_site = path.relative(ROOT, g); a.dims = tailleJpeg(g) || undefined; }
    }
    // 09/12/2026 (panel concurrents, tour 24) : l'affiche Magnolia au champagne, refusée sur la fiche, restait en grand sur son actu,
    // en vignette de /actus/ et en image de partage. Une image refusée (affiche ou photo, par nom ou empreinte) ne sert jamais une actu.
    if (a.image_site && (afficheRefusee(a.image_site) || photoLieuRefusee(a.image_site))) { a.image_site = ''; a.dims = undefined; a.visuel = false; }
    // 5. Toujours une image : photo d'illustration de la ville de l'actu (Nice pour la Côte d'Azur ou la France),
    //    signalée « Photo d'illustration » sur la page de l'actu.
    if (!a.image_site) {
      // Jamais deux fois la même photo d'illustration : la ville de l'actu si elle est libre, sinon une autre ville de la Côte.
      const P = (v) => path.join(SITE, 'img', 'villes', `${v}.jpg`);
      const choix = [slug(a.ville || ''), 'nice', 'cannes', 'monaco', 'antibes', 'menton', 'villefranche-sur-mer', 'saint-tropez', 'toulon', 'frejus', 'hyeres', 'cagnes-sur-mer'].filter((v) => v && existsSync(P(v)));
      const f = P(choix.find((v) => !illustrees.has(v)) || choix[0] || 'nice');
      if (existsSync(f)) { illustrees.add(path.basename(f, '.jpg')); a.image_site = path.relative(ROOT, f); a.dims = tailleJpeg(f) || undefined; a.illustration = true; }
    }
    if (a.image_site && !/affiches/.test(a.image_site)) for (const l of [400, 800, 1200]) webp(path.join(ROOT, a.image_site), l);
    const post = hist.find((x) => x.lien && x.publication?.veille?.source && x.publication.veille.source === a.source);
    if (post) a.insta = post.lien;
  }
  return actus;
}
function imageActu(a, { base, cadre = true, sizes = '(min-width:980px) 560px, 92vw', attrs = 'loading="lazy" decoding="async"' } = {}) {
  if (!a.image_site) return `<span class="actu-flash" aria-hidden="true"><b>${esc(a.ville || 'Teufy')}</b></span>`;
  // Dans les cartes, le cadre est en 4/5 : une image en paysage y est recadrée donc agrandie ; on demande la taille réelle affichée.
  // 20/11/2026 (directeur : « fais gaffe que dans les news les affiches s'affichent bien ») : l'image n'est plus recadrée
  // (affiche coupée en haut, logo tronqué) ; elle est montrée en entier sur un fond flou de la même image.
  const fond = a.image_site.replace(/\.(jpe?g|png|webp)$/i, '-400.webp');
  const flou = cadre && existsSync(path.join(ROOT, fond)) ? `<img class="actu-fond fond-flou" src="${base}${esc(fond)}" alt="" aria-hidden="true" loading="lazy" decoding="async">` : '';
  return flou + image(base, a.image_site, { alt: a.titre, sizes, attrs: `${attrs}${a.dims ? ` width="${a.dims[0]}" height="${a.dims[1]}"` : ''}` });
}
// Panel tour 13 (concurrents : image paysage 345x194 dans un cadre 4:5 noir) : le cadre de la carte prend le format de l'image,
// entre 4:5 (affiche) et 16:9 (paysage) ; une image plus large garde le 16:9 avec le fond dégradé des affiches autour.
// Panel tour 16 (/ce-soir/ trop lourd) : données JSON des cartes de lieux entre apostrophes (les guillemets ne deviennent plus
// « &quot; », 6 octets chacun) ; & < et ' restent échappés. Même valeur lue par le script (dataset).
export const jsonAttr = (v) => JSON.stringify(v).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;');
// Panel tour 16 (curieux, jeunes : grand cadre noir vide sous l'image de la 1re actu sur téléphone) : sans dimensions enregistrées,
// celles du fichier (JPEG) ; le cadre prend la forme de l'image au lieu du 4/5 par défaut.
export const ratioActu = (a) => { const d = Array.isArray(a?.dims) ? a.dims : (a?.image_site && /\.jpe?g$/i.test(a.image_site) ? tailleJpeg(path.join(ROOT, a.image_site)) : null); if (!a?.image_site || !Array.isArray(d) || !(d[0] > 0 && d[1] > 0)) return '';
  const r = Math.min(16 / 9, Math.max(0.8, d[0] / d[1])); return r > 0.81 ? ` style="--ratio:${Math.round(r * 1000) / 1000}"` : ''; };
const dateActu = (a, t) => { const d = Date.parse(a.date); return isNaN(d) ? '' : paris(d, { day: 'numeric', month: 'long', year: 'numeric' }, t.locale); };
function pageActus({ lang, t, tr, base, compte, T, chemin, actus, maj }) {
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: actus.filter((a) => a.image_site).map((a) => a.image_site), alt: t.actus, k: 2, etiquette: t.actus, h1: t.actusH1, p: esc(t.actusP) })}
<section class="bloc-large reveal"><h2 class="vh">${esc(t.actus)}</h2>${actus.length ? `<div class="actus">${actus.map((a, i) => `<a class="actu${i === 0 ? ' une' : ''}" href="${base}${pre(lang)}actus/${a.id}/" style="--i:${i % 6}"><span class="actu-img${a.visuel ? ' visuel' : ''}"${ratioActu(a)}>${imageActu(a, { base, sizes: i === 0 ? '(min-width:980px) 560px, 92vw' : undefined, ...(i === 0 ? { attrs: 'decoding="async" fetchpriority="high"' } : {}) })}</span><p class="genre">${esc(dateActu(a, t))}${a.ville ? `${esc(VIRG(lang))}${esc(villeActu(a.ville, t, lang, tr))}` : ''}</p>${titreChapoActu(a, tr, lang)}<b>${esc(t.lire)} →</b></a>`).join('')}</div>` : `<p class="vide">${esc(t.actusVide)}</p>`}</section>`;
  return gabarit({ lang, t, titre: t.actusTitre, description: t.actusDesc, chemin, base, corps, compte, maj, image: actus.find((a) => a.image_site)?.image_site, ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [t.actus, chemin]])] });
}
// Panel tour 29 (concurrents : l'actu « retour d'Alonzo au Naya Club le 11/12 » n'avait ni lien vers le lieu partenaire ni vers une
// fiche, et la soirée n'est pas dans l'agenda) : une actu renvoie à la page du lieu qu'elle nomme (nom propre du lieu dans le titre
// ou le chapô, même ville, un seul lieu possible) ; si elle annonce une date à venir sans fiche dans l'agenda, elle le dit.
const MOTS_LIEU_ACTU = new Set(['club', 'nightclub', 'klub', 'bar', 'pub', 'beach', 'plage', 'restaurant', 'rooftop', 'lounge', 'cafe', 'the', 'les', 'des', 'chez', 'nice', 'cannes', 'antibes', 'monaco', 'monte', 'carlo', 'toulon', 'juan', 'pins', 'saint', 'palais', 'salle', 'casino', 'hotel', 'vieux', 'port']);
export function lieuDeLActu(a = {}, lieux = []) {
  const texte = ` ${sansAccent(`${a.titre || ''} ${a.chapo || ''}`).replace(/[^a-z0-9]+/g, ' ')} `;
  const ok = (lieux || []).filter((l) => {
    if (!l?.slug || !l.nom) return false;
    const mots = sansAccent(l.nom).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !MOTS_LIEU_ACTU.has(w) && !/^\d+$/.test(w));
    if (!mots.length || !mots.every((w) => texte.includes(` ${w} `))) return false;
    return !a.ville || !l.ville || sansAccent(a.ville).replace(/[^a-z]/g, '') === sansAccent(l.ville).replace(/[^a-z]/g, '');
  });
  return ok.length === 1 ? ok[0] : null;
}
export const datesAVenirSansFiche = (a = {}, now = new Date()) => (a.soiree ? [] : datesActuSoiree(a).filter((d) => d >= new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now)));
export const PAS_ENCORE_AGENDA = "Cette date n'est pas encore dans l'agenda Teufy : vérifie auprès du lieu avant d'y aller.";
function pageActu({ lang, t, tr, base, compte, chemin, a, actus, maj, lieux, now = new Date() }) {
  const autres = actus.filter((x) => x.id !== a.id).slice(0, 3);
  const L = lieuDeLActu(a, lieux), sansFiche = datesAVenirSansFiche(a, now).length > 0;
  const corps = `<article class="article">
  ${filFiche(lang, [`<a href="${base}${pre(lang)}">Teufy</a>`, `<a href="${base}${pre(lang)}actus/">${esc(t.actus)}</a>`], esc(tr(a.titre)))}
  <p class="genre">${esc(t.publie.replace('{d}', dateActu(a, t)))}${a.ville ? `${esc(VIRG(lang))}${esc(tr(a.ville))}` : ''}</p>
  <h1>${esc(tr(a.titre))}</h1>
  ${(a.chapo || '').trim() ? `<p class="chapo">${esc(tr(a.chapo))}</p>` : ''}
  <p class="actu-partage">${boutonPartage(t.partager)}<span>${esc(t.partager)}</span></p>
  ${a.image_site ? `<figure class="actu-figure${a.visuel ? ' visuel' : ''}">${imageActu(a, { base, cadre: false, sizes: '(min-width:760px) 680px, 92vw', attrs: 'decoding="async"' })}${a.illustration ? `<figcaption>${esc(tr("Photo d'illustration"))}</figcaption>` : ''}</figure>` : ''}
  ${a.paragraphes.map((p) => `<p>${esc(tr(p))}</p>`).join('\n  ')}
  ${sansFiche ? `<p class="actu-agenda petit">${esc(tr(PAS_ENCORE_AGENDA))}</p>` : ''}
  ${a.soiree || L ? `<p class="actu-liens">${a.soiree ? `<a class="bouton" href="${base}${pre(lang)}soiree/${encodeURIComponent(a.soiree)}/">${esc(t.voir)}</a>` : ''}${L ? `<a class="bouton${a.soiree ? ' contour' : ''}" href="${base}${pre(lang)}clubs-bars/${esc(L.slug)}/">${esc(`${t.voirLieu || tr('Voir le lieu')} : ${L.nom}`)}</a>` : ''}</p>` : ''}
  ${/^https:\/\/(www\.)?instagram\.com\//.test(a.insta || '') ? `<p><a class="bouton" href="${esc(a.insta)}" target="_blank" rel="noopener">${esc(t.voirInsta)}</a></p>` : ''}
  <p class="source">${esc(t.source)} : ${(() => { const dom = (() => { try { return new URL(a.source).hostname.replace(/^www\./, ''); } catch { return a.source; } })(); /* 28/11/2026 : un lien vers une image ou la page d'accueil d'un site n'est pas une source : nom du site sans lien */ const vrai = /^https?:\/\//.test(a.source || '') && !/\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(a.source) && !/^https?:\/\/[^/]+\/?(\?.*)?$/.test(a.source); return vrai ? `<a href="${esc(a.source)}" target="_blank" rel="noopener nofollow">${esc(dom)}</a>` : esc(dom); })()}</p>
</article>
${autres.length ? `<section class="bloc-large reveal"><h2>${esc(t.autresActus)}</h2><div class="actus">${autres.map((x) => `<a class="actu" href="${base}${pre(lang)}actus/${x.id}/"><span class="actu-img${x.visuel ? ' visuel' : ''}"${ratioActu(x)}>${imageActu(x, { base })}</span><p class="genre">${esc(dateActu(x, t))}</p>${titreChapoActu(x, tr, lang, false)}<b>${esc(t.lire)} →</b></a>`).join('')}</div></section>` : ''}`;
  /* 09/12/2026 : une actu sans chapô (Mimosa de Mandelieu) avait une meta description vide (contrôle qualité en échec) */
  return gabarit({ lang, t, titre: `${tr(a.titre)} · Teufy`, description: descriptionActu(a, tr), chemin, base, corps, compte, maj, image: a.image_site ? `${URL_SITE}${a.image_site}` : undefined,
    ld: [{ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: tr(a.titre).slice(0, 110), datePublished: a.date, dateModified: a.ajout || a.date, inLanguage: lang, description: descriptionActu(a, tr), isBasedOn: a.source, ...(a.image_site ? { image: [`${URL_SITE}${a.image_site}`] } : {}), publisher: { '@type': 'Organization', name: 'Teufy', logo: { '@type': 'ImageObject', url: `${URL_SITE}site/img/logo.png` } }, author: { '@type': 'Organization', name: 'Teufy', url: URL_SITE } }, fil(lang, [['Teufy', ''], [t.actus, 'actus/'], [tr(a.titre), chemin]])] });
}

// Vitrine : les partenaires déjà identifiés (photo, nom, type, ville), triés pour montrer d'abord les lieux.
// 08/12/2026 (directeur, panel tour 4) : la vitrine montrait des partenaires hors de la zone (Tudela, Bali, Dubaï, Le Tréport,
// Montpellier, Toulouse) et hors sujet (VTC, « champagne gun »). Seuls les partenaires de la Côte d'Azur, du Var et de Monaco
// restent ; le nombre affiché (« 200+ partenaires ») ne change pas.
export const HORS_ZONE = /toulouse|montpellier|marseille|aix.?en.?provence|avignon|n[iî]mes\b|duba|bali\b|tudela|tr[ée]port|\bparis\b|\blyon\b|navarra/i; // panel tour 30 : « Makora · Avignon »
const ZONE_TEXTE = /\bnice\b|cannes|monaco|monte.?carlo|antibes|toulon|c[oô]te d.?azur|french riviera|\bvar\b|alpes.?maritimes|saint.?tropez|siagne|saint.?mandrier|\b(06|83)\d{3}\b|\b980\d\d\b/i;
export const partenaireDansZone = (p) => {
  const lieu = `${p.ville || ''} ${p.adresse || ''}`, texte = `${p.nom || ''} ${p.description || ''}`;
  if (HORS_ZONE.test(lieu) || HORS_ZONE.test(p.nom || '') || /\bvtc\b|chauffeur|limousine|champagne gun/i.test(texte)) return false;
  // Ville connue : elle doit être dans la zone. Sans ville : gardé, sauf si sa description le place ailleurs.
  if (p.ville) return CENTRES.some(([re]) => re.test(p.ville)) || ZONE_TEXTE.test(lieu);
  return !HORS_ZONE.test(p.description || '') || ZONE_TEXTE.test(p.description || '');
};
// Panel tour 30 (organisateurs : fin de vitrine « amateur », 10 noms seuls sans ville ni lien ; « Bull-Dog Pub Pompei · Club » alors que
// sa fiche dit Pub) : un partenaire sans ville ni lien (Instagram ou site) n'est pas montré ; un lieu de l'annuaire vérifié à la main
// (contenus/lieux-manuels.json, même nom) donne sa catégorie (pub, bar, club…).
let TYPES_MANUELS;
const typeManuel = (nom) => { TYPES_MANUELS ||= new Map((lire(path.join(ROOT, 'contenus', 'lieux-manuels.json'), { lieux: [] }).lieux || lire(path.join(ROOT, 'contenus', 'lieux-manuels.json'), []) || []).filter((l) => l?.nom && l?.type).map((l) => [sansAccent(l.nom).replace(/[^a-z0-9]/g, ''), l.type]));
  return TYPES_MANUELS.get(sansAccent(nom).replace(/[^a-z0-9]/g, '')) || ''; };
export const partenaireVitrine = (p = {}) => {
  if (!(p.nom && p.fichier && partenaireDansZone(p)) || !(String(p.ville || '').trim() || p.instagram || /^https?:\/\//.test(p.site || ''))) return null;
  const t = typeManuel(p.nom); return t && ['club', 'bar', 'pub', 'rooftop', 'beach-club', 'restaurant'].includes(t) && t !== p.categorie ? { ...p, categorie: t } : p; };
// Panel tour 31 (organisateurs : 15 cartes sans ville au milieu de la vitrine) : payants en tête, puis les partenaires dont la ville est
// connue (par catégorie), et ceux sans ville en fin de liste (aucune ville devinée).
export const ordreVitrine = (l = [], ordre = []) => [...l].sort((a, b) => (!!b.payant - !!a.payant) || (!String(a.ville || '').trim() - !String(b.ville || '').trim()) || (ordre.indexOf(a.categorie) - ordre.indexOf(b.categorie)));
function vitrine({ t, tr, base, partenaires, T }) {
  const ordre = ['club', 'bar', 'pub', 'rooftop', 'beach-club', 'restaurant', 'activite', 'festival', 'organisateur', 'artiste', 'hotel', 'media', 'marque', 'service', 'autre', undefined];
  const l = ordreVitrine((partenaires || []).map(partenaireVitrine).filter(Boolean), ordre); // partenaires payants en tête
  if (!l.length) return '';
  return `<section class="bloc-large vitrine reveal"><h2>${t.vitrineH2}</h2><p class="avert">${esc(t.vitrineN.replace('{n}', `${T?.nbPartenaires || '200'}+`))}</p>
  ${(() => { // 20 visibles (rangées pleines en 2, 4 ou 5 colonnes), le reste dans un dépliant : 167 lignes faisaient une page interminable sur mobile
    const item = (p, i) => `<${p.instagram ? `a href="https://www.instagram.com/${esc(p.instagram)}/" target="_blank" rel="noopener"` : 'div'} class="vitrine-item${p.payant ? ' payant' : ''}" style="--i:${i % 12}"><img src="${base}${esc(p.fichier)}" alt="" width="64" height="64" loading="lazy"><span><strong>${esc(p.nom)}</strong><small>${esc(typeVille(p.categorie ? tr(SORTIES.categories[p.categorie] || '') : '', p.ville || '', langDe(t)))}</small></span></${p.instagram ? 'a' : 'div'}>`;
    const N = 20;
    return `<div class="vitrine-grille">${l.slice(0, N).map(item).join('')}</div>${l.length > N ? `<details class="logos-plus"><summary>${esc(tr('Voir tous les partenaires'))} <span>+${l.length - N}</span></summary><div class="vitrine-grille">${l.slice(N).map(item).join('')}</div></details>` : ''}`; })()}</section>`;
}

// Clubs & bars : tendance du moment puis annuaire par ville.
const TYPES_NOMS = { club: 'Club', bar: 'Bar', rooftop: 'Rooftop', 'beach-club': 'Beach club', 'bar-a-cocktails': 'Bar à cocktails', pub: 'Pub', lounge: 'Lounge', salle: 'Salle de concert' };
const ICO_LIEU = { ig: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/></svg>',
  site: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.5" fill="currentColor"/></svg>' };
// Fiche d'un club ou d'un bar : même style que les fiches Restos / Activités (bannière, logo, boutons).
// Filtre « Boîtes de nuit / Bars » (13/11/2026, directeur : « voir rapidement quels clubs sont ouverts ce soir »).
// Étiquette « Partenaire » d'un lieu (08/12/2026, panel : « Partners » au pluriel, sans explication, on se demandait ce qui
// est de la publicité) : au singulier, avec ce qu'elle veut dire, lisible au survol et par les lecteurs d'écran.
// Panel tour 27 (concurrents : l'explication du badge « Partenaire » n'était qu'une infobulle, invisible au doigt) : sur
// /clubs-bars/, une ligne visible sous les filtres dit ce que veut dire le badge (mêmes textes, déjà traduits).
export const noteBadgePartenaire = (lieux, tr) => ((lieux || []).some((l) => l.partenaire) ? `<p class="note-partenaire"><span class="fiche-prix badge-partenaire">${esc(tr('Partenaire'))}</span> ${esc(tr('Lieu partenaire de Teufy : ça ne change ni le classement ni les informations affichées.'))}</p>` : '');
const badgePartenaire = (tr, qui = 'lieu') => { const x = tr(qui === 'orga' ? 'Organisateur partenaire de Teufy : ça ne change ni le classement ni les informations affichées.' : 'Lieu partenaire de Teufy : ça ne change ni le classement ni les informations affichées.'); return ` <span class="fiche-prix badge-partenaire" title="${esc(x)}"><span aria-hidden="true">${esc(tr('Partenaire'))}</span><span class="vh">${esc(x)}</span></span>`; };
const EST_CLUB = (l) => l.type === 'club';
// Lieux de nuit de l'annuaire (Clubs & bars) ET de la page « Ce soir » : un seul filtre, donc le même total partout
// (08/12/2026, panel : 167 sur Clubs & bars contre 165 sur Ce soir, les 2 salles de concert n'étaient que d'un côté).
export const TYPES_NUIT = ['club', 'bar', 'rooftop', 'beach-club', 'bar-a-cocktails', 'pub', 'lounge'];
// Panel tour 28 (concurrents : « naya-club-cannes-cannes », « brasserie-de-monaco-monaco ») : la ville n'est ajoutée à l'adresse de la
// page que si le nom ne se termine pas déjà par elle.
export const slugLieu = (nom = '', ville = '') => { const n = slug(nom), v = slug(ville || ''); return !v || n === v ? slug(`${nom}-${ville}`) : n.endsWith(`-${v}`) ? n : slug(`${nom}-${ville}`); };
// Panel tour 30 (concurrents : Au Bureau, pub-brasserie de chaîne du centre commercial Polygone Riviera, et Le Cigalon Plage, midi
// seulement d'octobre à mai, dans « Clubs & bars ») : un lieu sans aucune soirée annoncée, qui n'est ni un club ni un partenaire, sort
// de la liste quand il ne peut pas être ouvert le soir en ce moment (voisinDuSoir : hors saison, « midi seulement ») ou qu'il est dans un centre commercial sans horaires de nuit relevés. Un lieu qui ferme à 23 h reste (bar du soir). Sa fiche reste en ligne.
export const horsListeNuit = (l = {}, now = new Date()) => !(l.soirees || []).length && l.type !== 'club' && !l.partenaire
  && (!voisinDuSoir(l, now, { heures: false }) || (/centre commercial/i.test(String(l.description || '')) && !(lireHoraires(String(l.details?.horaires || ''))?.plages || []).some((p) => p.a <= p.de || p.a > '23:00')));
export const lieuxNuit = (lieux, now = new Date()) => (lieux || []).filter((l) => TYPES_NUIT.includes(l.type) && !horsListeNuit(l, now));
// Nom de ville d'un lieu (08/12/2026, panel : « Saint-Tropez · 3 » et « Saint‑Tropez · 12 » avec un trait d'union insécable,
// « Monaco » et « Monaco – Monte‑Carlo », « Fréjus (Saint-Aygulf) ») : une seule écriture par commune.
export function villeLieu(v) {
  const x = String(v || '').normalize('NFKC').replace(/[\u2010\u2011\u2012]/g, '-').replace(/\s+/g, ' ').trim();
  const k = sansAccent(x).toLowerCase();
  if (/^(monaco|monte-carlo)\b|^monaco\s*[-–—]\s*monte-carlo$/.test(k)) return 'Monaco';
  const m = x.match(/^(.+?)\s*\(.+\)$/); // « Fréjus (Saint-Aygulf) » : la commune
  return m ? m[1] : x;
}
const VILLES_VAR_SLUGS = ['toulon', 'la-seyne-sur-mer', 'hyeres', 'six-fours-les-plages', 'sanary-sur-mer', 'bandol', 'frejus', 'saint-raphael', 'saint-tropez', 'sainte-maxime', 'draguignan'];
function filtreTypes(L, tr) {
  const n = L.filter(EST_CLUB).length;
  if (!n || n === L.length) return '';
  // Panel tour 16 (curieux : « gay bar » trouve 4 lieux, mais aucun filtre LGBTQ+ sur /clubs-bars/) : puce LGBTQ+ seulement pour
  // les lieux que leurs propres sources décrivent ainsi (estLgbt, même règle que la recherche) ; jamais devinée.
  const g = L.filter(estLgbt).length;
  return `<p class="liens-styles filtre-types" role="group" aria-label="${esc(tr('Type de lieu'))}"><button type="button" class="puce actif" aria-pressed="true" data-type-lieu="">${esc(tr('Tout'))} · ${L.length}</button><button type="button" class="puce" aria-pressed="false" data-type-lieu="club">${esc(tr('Boîtes de nuit'))} · ${n}</button><button type="button" class="puce" aria-pressed="false" data-type-lieu="bar">${esc(tr('Bars'))} · ${L.length - n}</button>${g ? `<button type="button" class="puce" aria-pressed="false" data-type-lieu="lgbt">LGBTQ+ · ${g}</button>` : ''}</p>`;
}
const avantageDe = (l) => AVANTAGES.find((a) => (a.instagram && a.instagram === l.instagram) || normLieu(a.partenaire_nom) === normLieu(l.nom));
// Horaires « de nuit » (13/11/2026, Bisous Bisous affiché « fermé » un vendredi soir) : dans les fiches écrites par
// l'équipe ou les guides, « ven–sam 0h–5h » veut dire les NUITS de vendredi et samedi, à partir de minuit. Sur
// OpenStreetMap, « Sa 00:00-05:00 » est le samedi calendaire, donc la nuit de vendredi. Les deux sont ramenés à la même
// forme : la nuit du jour J commence à « 24:00 ».
let SAISONS_NUIT = null;
const saisonsNuit = () => (SAISONS_NUIT ||= lire(path.join(ROOT, 'contenus', 'saisons-nuit.json'), {}));
const mmjjParis = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit' }).format(d);
const jourParisSaison = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
/** Saison publiée {de, a} (MM-JJ) et aujourd'hui hors saison, alors que le lieu a une soirée dans les 30 jours (l.soirs : [jour, heure]). */
export function horsSaisonAvecSoiree(saison, l, now = new Date()) {
  if (!saison || typeof saison !== 'object' || !/^\d{2}-\d{2}$/.test(saison.de || '') || !/^\d{2}-\d{2}$/.test(saison.a || '')) return false;
  const m = mmjjParis(now), dans = saison.de <= saison.a ? m >= saison.de && m <= saison.a : m >= saison.de || m <= saison.a;
  if (dans) return false;
  const auj = jourParisSaison(new Date(now.getTime() - 5 * 3600e3)), fin = jourParisSaison(new Date(now.getTime() + 30 * 864e5));
  return (l?.soirs || []).some((x) => String(x?.[0] || '') >= auj && String(x?.[0] || '') <= fin);
}
// Suites du contrôle terrain du 30/12/2026 (/ce-soir/ : Jimmy’z Monte-Carlo compté dans « Afters », hors de sa saison publiée, sans
// soirée after datée) : un lieu n'est un after de ce soir que si ses horaires valent en ce moment (saison comprise, horairesSoir) et
// vont jusqu'à 6 h ou plus tard.
export const lieuxAfterCeSoir = (L = [], now = new Date()) => L.filter((l) => { const H = horairesSoir(l, now);
  return !!H && !(H.saison && typeof H.saison === 'object' && !dansSaisonMmjj(H.saison, mmjjParis(new Date(now)))) && H.plages.some((p) => p.a >= '06:00' && p.a < '12:00'); });
export function horairesSoir(l, now = new Date()) {
  // Saison vérifiée par l'équipe (lieux-manuels.json « saison », 23/11/2026) : prime sur ce que disent les horaires.
  const H0 = lireHoraires(l?.details?.horaires);
  // Contrôle terrain 09/12 (Plage Beau Rivage : « réouverture le 18 décembre » sur /restaurants/, « Fermé hors saison » jusqu'en mai
  // sur sa fiche) : pour un lieu saisonnier, les dates de saisons-nuit.json (celles de reouverture()) priment ; elles ne rendent
  // jamais saisonnier un lieu qui ne l'était pas (Castel : sources contradictoires sur l'hiver).
  // Contrôle terrain du 12/12/2026 (Gaïo Club, Saint-Tropez, sans aucune mention de fermeture en décembre) : un lieu sans horaires
  // publiés prend la saison écrite pour lui dans saisons-nuit.json (rien d'autre n'est déduit : pas d'horaires, pas d'ouverture).
  const saisonN = saisonNuitDuLieu(l, saisonsNuit());
  const saisonL = (l?.saison && saisonN) || l?.saison || (!H0 && saisonN) || null;
  const H = H0 ? { ...H0, ...(saisonL ? { saison: saisonL } : {}) } : saisonL ? { plages: [], saison: saisonL } : null; if (!H) return null;
  // Contrôle terrain 09/12 (No Stresss, Bâoli, Le Cigalon) : hors saison, si les horaires publiés annoncent une ouverture hors
  // saison, le statut est inconnu (jamais « Fermé hors saison » contre la source, jamais les horaires d'été devinés).
  if (H.saison && typeof H.saison === 'object' && !dansSaisonMmjj(H.saison, mmjjParis(new Date(now))) && actifHorsSaison(l?.details?.horaires)) return null;
  const osm = !!l.details?.osm;
  // Panel tour 26 (Jimmy’z Monte-Carlo « Fermé hors saison » avec deux soirées en décembre) : un lieu hors de sa saison publiée qui a
  // une soirée annoncée dans les 30 jours n'est jamais « Fermé hors saison » (fiche, cartes, index de recherche) : ni saison ni
  // horaires de saison (qui ne valent pas en ce moment) ; ses soirées (data-soirs, « so ») disent quand il ouvre.
  if (horsSaisonAvecSoiree(H.saison, l, new Date(now))) return null;
  return { ...H, plages: H.plages.map((p) => (p.de < '06:00' && p.a > p.de && p.a <= '12:00' ? { j: osm ? p.j.map((x) => (x === 1 ? 7 : x - 1)) : p.j, de: '24:00', a: p.a } : p)) };
}
// Panel tour 23 (autres : /ce-soir/ 594 Ko de HTML et 5 544 éléments) : sur /ce-soir/ (option `leger`), la carte d'un lieu ne
// répète plus son bloc « Infos pratiques » (musique, dress code, horaires, entrée) : il reste sur la page du lieu, liée par son nom ;
// les horaires qui servent au statut « Ouvert maintenant » restent dans data-horaires.
function carteLieu(l, { t, tr, base, lang, leger = false }, i = 0, tendance = false) {
  const prochaines = l.prochaines || [];
  const raison = l.insta && l.insta.posts21 ? `${tr('Sur ses publications des 3 dernières semaines')} : ${l.insta.likes} ${tr('likes')}${VIRG(lang)}${l.insta.commentaires} ${tr('commentaires en moyenne')}${VIRG(lang)}${l.insta.posts21} ${tr('posts')}` : '';
  const H = horairesSoir(l);
  // Panel tour 24 (concurrents : 71 cartes sur 101 de /clubs-bars/ = une icône sur un grand dégradé, « ça fait gabarit ») : sans photo
  // validée ni logo, la carte est compacte (type, ville, nom, statut), sans faux visuel ; rien n'est inventé à la place.
  const couv0 = l.instagram ? `site/lieux/${l.instagram.replace(/[^a-z0-9._-]/g, '')}-couv-800.webp` : '';
  const sansVisuel = !l.photo && !(couv0 && existsSync(path.join(ROOT, couv0)) && !ressembleAffiche(path.join(ROOT, couv0.replace(/-800\.webp$/, '.jpg'))));
  return `<article class="fiche-lieu${tendance ? ' tendance' : ''}${sansVisuel ? ' lieu-sans-visuel' : ''}" id="${tendance ? 'tendance-' : ''}${esc(l.slug)}" style="--i:${i % 8}" data-type="${esc(l.type)}" data-ville="${esc(slug(l.ville || ''))}" data-ville-nom="${esc(l.ville || '')}"${estLgbt(l) ? ' data-lgbt="1"' : ''}${(() => { const c = coordDe(l); return c ? ` data-lat="${c[0]}" data-lng="${c[1]}"` : ''; })()}${H ? ` data-horaires='${jsonAttr(H.plages)}'${H.saison ? ` data-saison='${H.saison === true ? '1' : jsonAttr(H.saison)}'` : ''}` : ''}${l.soirs?.length ? ` data-soirs='${jsonAttr(l.soirs)}'` : ''}>
    ${sansVisuel ? (tendance ? `<span class="rang">#${i + 1}</span>` : '') : (() => { /* Bandeau : la vraie photo du lieu (sa publication Instagram la plus aimée) ; sinon son logo flouté ;
      jamais un paysage de la ville. */ const couv = l.instagram ? `site/lieux/${l.instagram.replace(/[^a-z0-9._-]/g, '')}-couv-800.webp` : '';
      const aCouv = couv && existsSync(path.join(ROOT, couv)) && !ressembleAffiche(path.join(ROOT, couv.replace(/-800\.webp$/, '.jpg'))); // jamais une affiche en bandeau de lieu
      return `<div class="fiche-banniere${aCouv ? ' banniere-photo' : l.photo ? '' : ` banniere-neutre type-${esc(l.type || 'bar')}`}"${aCouv ? ` style="--fond:url('${base}${esc(couv)}')"` : l.photo ? ` style="--fond:url('${base}${esc(l.photo)}')"` : ''}>${tendance ? `<span class="rang">#${i + 1}</span>` : ''}${l.photo ? `<img src="${base}${esc(l.photo)}" alt="" width="88" height="88" loading="lazy">` : `<span class="lieu-icone"><svg viewBox="0 0 24 24" width="52" height="52" aria-hidden="true">${ICO_TARD[['restaurant'].includes(l.type) ? 'couverts' : 'musique'] /* panel tour 19 (curieux : Jimmy'z avec un cocktail) : jamais d'icône d'alcool */}</svg></span>`}</div>`; })()}
    <div class="fiche-corps">
    <p class="genre">${esc(typeVille(tr(TYPES_NOMS[l.type] || ''), l.ville ? villeLangue(l.ville, null, lang) : '', lang))}${l.partenaire ? badgePartenaire(tr) : ''}</p>
    <h3><a href="${base}${pre(lang)}clubs-bars/${esc(l.slug)}/">${esc(l.nom)}</a></h3>
    <p class="lieu-statut" hidden></p>
    ${(() => { const a = avantageDe(l); return a ? `<a class="av-bandeau-lieu" href="${base}${pre(lang)}avantages/#${esc(slug(`av-${a.partenaire_nom}`))}"><b>${esc(tr('Avantage Teufy'))}</b> ${esc(tr(a.titre))}</a>` : ''; })()}
    ${l.description ? `<p class="fiche-desc"${attrFr(lang, tr(l.description))}>${esc(tr(l.description))}</p>` : ''}
    ${l.details && !leger ? (() => { const d = l.details; const lignes = [[ICO_INFO.musique, tr('Musique'), musiqueLieu(d, l, { t, tr, lang }), true], [ICO_INFO.tenue, tr('Dress code'), d.dress_code], [ICO_INFO.horaires, tr('Horaires'), d.horaires && horairesLangue(d.horaires.replace(/\b23h5[5-9]\b/g, 'minuit'), lang)], [ICO_INFO.entree, tr('Entrée'), d.entree], [ICO_INFO.age, tr('Âge'), d.age_min]].filter((x) => x[2]); return lignes.length ? `<details class="lieu-pratique"><summary>${esc(tr('Infos pratiques'))}</summary><dl class="lieu-infos">${lignes.map(([i, k, v, deja]) => `<div><dt><span aria-hidden="true">${i}</span> ${esc(k)}</dt><dd>${esc(deja ? v : tr(v))}</dd></div>`).join('')}</dl><p class="lieu-maj">${esc(tr('Infos relevées le'))} ${esc(paris(d.le, { day: 'numeric', month: 'long' }, t.locale))}${d.sources?.[0] ? `${esc(VIRG(lang))}<a href="${esc(d.sources[0])}" target="_blank" rel="noopener nofollow"${ariaNom(t.ariaSource, l.nom)}>${esc(tr('source'))}</a>` : ''}</p></details>` : ''; })() : ''}
    ${raison && tendance ? `<p class="lieu-stats" title="${esc(raison)}"><span class="lieu-stats-titre">${esc(tr('Sur Instagram, en moyenne par post'))}</span><span>${esc(Number(l.insta.likes).toLocaleString(t.locale || 'fr-FR', { maximumFractionDigits: 1 }))} ${esc(tr('likes'))}</span><span>${esc(Number(l.insta.commentaires).toLocaleString(t.locale || 'fr-FR', { maximumFractionDigits: 1 }))} ${esc(tr('commentaires'))}</span><span>${esc(Number(l.insta.posts21).toLocaleString(t.locale || 'fr-FR', { maximumFractionDigits: 1 }))} ${esc(tr('posts en 3 semaines'))}</span></p>` : ''}
    ${prochaines.length ? `<p class="lieu-soirees">${prochaines.slice(0, 3).map((x) => `<a href="${base}${pre(lang)}soiree/${x.id}/">${esc(titreTraduit(x.nom, lang)) /* panel tour 18 : « Nouvel An: Je Dis Techno » sur /en/clubs-bars/ */}</a>`).join('')}</p>` : ''}
    <p class="lieu-actions">${l.instagram ? `<a href="https://www.instagram.com/${esc(l.instagram)}/" target="_blank" rel="noopener" aria-label="Instagram @${esc(l.instagram)}">${ICO_LIEU.ig}<span>Instagram</span></a>` : ''}${l.site ? `<a href="${esc(l.site)}" target="_blank" rel="noopener"${ariaNom(t.ariaSite, l.nom)}>${ICO_LIEU.site}<span>${esc(t.siteWeb)}</span></a>` : ''}<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent([l.nom, l.adresse, l.ville].filter(Boolean).join(', '))}" target="_blank" rel="noopener"${ariaNom(t.ariaItin, l.nom)}>${ICO_LIEU.map}<span>${esc(t.itineraire)}</span></a></p>
    </div>
  </article>`;
}

// Page d'un lieu (club, bar, rooftop…) : statut ouvert ce soir, infos pratiques, prochaines soirées, accès, liens.
// Pour Google : établissement (NightClub / BarOrPub) avec adresse et horaires d'ouverture quand ils sont vérifiés.
const JOURS_SCHEMA = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// « Après ce lieu » (13/11/2026, directeur : « sur la page du Bisous, voir où manger après si je sors à 3 h, ou les
// afters ») : adresses vérifiées les plus proches, avec la distance à pied et l'itinéraire.
const GEO_CACHE = lire(GEO, {});
function coordDe(x) {
  if (x.lat && x.lng) return [+x.lat, +x.lng];
  const g = GEO_CACHE[`${String(x.nom || x.lieu || '').toLowerCase()}|${String(x.ville || '').toLowerCase()}`];
  return g?.lat ? [g.lat, g.lng] : null;
}
const metres = (a, b) => Math.round(Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * Math.cos(a[0] * Math.PI / 180)));
const distanceTexte = (m) => (m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
// 08/12/2026 (directeur : « je cherchais où manger après Bisous Bisous, pas facile ni intuitif, 5 min pour trouver ») : la page
// du club proposait un burger fermé à 2 h 30 alors que le club ferme à 5 h. Heure de sortie = fermeture du club (horaires
// publiés, sinon 4 h) ; les adresses encore ouvertes à cette heure passent devant, dans un rayon élargi à 6 km.
const enMinutes = (x) => { const [h, m] = String(x).split(':').map(Number); return h * 60 + (m || 0); };
export function heureDeSortie(horaires) {
  const fins = (lireHoraires(horaires)?.plages || []).map((p) => enMinutes(p.a)).filter((m) => m > 0 && m <= 12 * 60);
  return fins.length ? Math.max(...fins) : null;
}
export function ouvertA(horaires, m) {
  return (lireHoraires(horaires)?.plages || []).some((p) => { const d = enMinutes(p.de); let f = enMinutes(p.a); if (f <= d) f += 1440; return (m >= d && m < f) || (m + 1440 >= d && m + 1440 < f); });
}
// Vrai lieu d'after : une plage d'horaires qui passe minuit et finit au petit matin (entre 6 h et midi) ; pour les adresses
// OpenStreetMap sans plages, une fermeture relevée à 6 h ou plus tard (ou ouvert toute la nuit). Un café ouvert de 6 h à 11 h n'en est pas un.
export function estVraiAfter(x) {
  const plages = lireHoraires(x?.horaires)?.plages || [];
  if (plages.length) return plages.some((p) => { const d = enMinutes(p.de), f = enMinutes(p.a); return (d === 0 && f >= 1440) || ((f <= d || d === 0) && f >= 360 && f < 720); });
  return Object.values(x?.fermetures || {}).some((m) => +m >= 360);
}
const heureTexte = (m) => `${Math.floor(m / 60)} h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
function blocApres({ nom, coord, ville, tr, base, lang, ctx, sauf = '', horaires = '' }) {
  const proche = (liste, max) => liste.map((x) => ({ x, d: coord && coordDe(x) ? metres(coord, coordDe(x)) : null }))
    .filter((y) => (y.d != null ? y.d <= max : sansAccent(y.x.ville || '') === sansAccent(ville || '')))
    .sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
  const sortie = heureDeSortie(horaires) ?? 240;
  const manger = proche(TARDIFS.filter((x) => x.type === 'manger-tard'), 6000)
    .map((y) => ({ ...y, ouvert: ouvertA(y.x.horaires, Math.max(0, sortie - 30)) }))
    .sort((a, b) => (b.ouvert - a.ouvert) || ((a.d ?? 1e9) - (b.d ?? 1e9))).slice(0, 4);
  // Panel tour 13 (curieux, fiche de la Zona) : une adresse qui ferme avant minuit n'est jamais proposée comme « after ».
  const afters = proche([...TARDIFS.filter((x) => x.type === 'after' && estVraiAfter(x)), ...LIEUX_TOUS.filter((x) => x.nom !== sauf && estVraiAfter({ horaires: x.details?.horaires }))], 8000).slice(0, 3);
  if (!manger.length && !afters.length) return '';
  const carteP = ({ x, d, ouvert }, i) => (x.fermetures ? carteTardive(x, tr, i, lang) : carteLieu(x, ctx, i)).replace('<h3>', `${ouvert ? `<p class="ouvert-sortie">${esc(tr(`Encore ouvert à ${heureTexte(sortie)}`))}</p>` : ''}${d != null ? `<p class="distance">${esc(distanceTexte(d))} ${esc(tr('à pied ou en VTC'))}</p>` : ''}<h3>`);
  return `<section class="bloc-large apres-lieu" id="apres"><h2>${tr(`Après ${nom} :`)} <em>${tr('on fait quoi ?')}</em></h2>
${manger.length ? `<h3 class="sous-titre" id="manger">${esc(tr('Manger en sortant'))}${horaires && heureDeSortie(horaires) != null ? ` <small>${esc(tr(`(le club ferme à ${heureTexte(sortie)})`))}</small>` : ''}</h3><div class="fiches lieux-tard">${manger.map(carteP).join('')}</div>` : ''}
${afters.length ? `<h3 class="sous-titre" id="afters">${esc(tr('Finir la nuit : les afters'))}</h3><div class="fiches lieux-tard">${afters.map(carteP).join('')}</div>` : ''}
<p class="cta"><a class="bouton contour" href="${base}${pre(lang)}manger-tard/">${esc(tr('Toutes les adresses pour manger tard'))}</a><a class="bouton contour" href="${base}${pre(lang)}after/">${esc(tr('Tous les afters'))}</a></p></section>`;
}
// Panel tour 27 (concurrents : Le Kosma « Musique live · Cabaret · Karaoké · Disco » alors qu'il reçoit Je Dis Techno et l'after hard
// techno du Nouvel An) : les styles de ses soirées annoncées qui manquent à la fiche sont ajoutés, marqués « d'après ses soirées ».
export const musiqueLieu = (d = {}, l = {}, { t = TXT.fr, tr = (x) => x, lang = 'fr' } = {}) => { const st = d.styles ? genresTexte(stylesLangue(d.styles, lang, tr), lang) : '';
  const manque = (l.stylesSoirees || []).filter((k) => !sansAccent(d.styles || '').includes(sansAccent(nomStyle(k, TXT.fr, 'fr'))));
  if (!manque.length) return st; const suite = `${manque.map((k) => nomStyle(k, t, lang)).join(VIRG(lang))} (${tr('d\'après ses soirées')})`;
  return st ? `${st}${VIRG(lang)}${suite}` : suite; };
// Panel tour 28 : coordonnées du lieu (fiche ou cache de géocodage) données à Google, seulement si elles sont connues.
export const geoLd = (l) => { const c = coordDe(l); return c && Number.isFinite(c[0]) && Number.isFinite(c[1]) ? { geo: { '@type': 'GeoCoordinates', latitude: c[0], longitude: c[1] } } : {}; };
// Panel tour 28 (concurrents : Le Cigalon Plage, « midi seulement d'octobre à mai », proposé dans « Ailleurs à Cagnes-sur-Mer » en
// décembre) : un lieu voisin est proposé seulement s'il peut être ouvert le soir en ce moment. Écarté : hors de sa saison publiée
// (saisons-nuit.json ou fiche) sans soirée annoncée, « midi seulement » pendant les mois en cours, ou horaires publiés qui ne
// dépassent jamais 23 h. Sans horaires connus, rien n'est deviné : le lieu reste.
export function voisinDuSoir(x, now = new Date(), { heures = true } = {}) {
  const mmjj = mmjjParis(now), txt = String(x?.details?.horaires || '');
  const saison = (x?.saison && saisonNuitDuLieu(x, saisonsNuit())) || x?.saison;
  if (saison && typeof saison === 'object' && /^\d{2}-\d{2}$/.test(saison.de || '') && !dansSaisonMmjj(saison, mmjj) && !horsSaisonAvecSoiree(saison, x, now) && !actifHorsSaison(txt)) return false;
  const midi = sansAccent(txt).match(/midi seulement d['’]([a-z]+) a ([a-z]+)/);
  if (midi) { const i = MOIS_FR.indexOf(midi[1]), j = MOIS_FR.indexOf(midi[2]), mo = Number(mmjj.slice(0, 2)) - 1;
    if (i >= 0 && j >= 0 && (i <= j ? mo >= i && mo <= j : mo >= i || mo <= j)) return false; }
  const P = lireHoraires(txt)?.plages || [];
  if (heures && P.length && !P.some((p) => p.a <= p.de || p.a > '23:00' || p.a <= '12:00')) return false;
  return true;
}
// Panel tour 28 (concurrents : en-tête des pages de lieu sur ordinateur = logo rond qui flotte à gauche, titre décalé de 80 px,
// moitié droite vide) : le logo passe au-dessus du titre (aligné sur le fil d'Ariane) et la colonne de droite montre la vraie
// photo du lieu (relue à l'œil, visuelLieuMini), sinon l'affiche officielle de sa prochaine soirée (lien vers la fiche) ; sans
// l'une ni l'autre, une seule colonne (rien d'inventé).
const PROCHAINE_ICI = { fr: 'Prochaine soirée ici', en: 'Next party here', it: 'Prossima serata qui', es: 'Próxima fiesta aquí', zh: '这里的下一场派对', ar: 'الحفلة القادمة هنا' };
export function visuelTeteLieu(l, soirees = [], { t = TXT.fr, base = '', lang = 'fr' } = {}) {
  const v = visuelLieuMini(l);
  if (v?.photo) { const src = v.src.replace(/-480\.webp$/, '-800.webp'), ok = existsSync(path.join(ROOT, src));
    return `<figure class="lieu-visuel"><img src="${base}${esc(ok ? src : v.src)}" alt="${esc(`${LIB_PHOTO_LIEU[lang] || LIB_PHOTO_LIEU.fr} : ${l.nom}`)}" width="800" height="800" loading="lazy" decoding="async"></figure>`; }
  const s = (soirees || []).find(avecAffiche);
  if (!s) return '';
  return `<a class="lieu-visuel lieu-visuel-affiche" href="${base}${pre(lang)}soiree/${esc(s.id)}/">${image(base, s.affiche, { alt: `${t.affiche || ''}${s.nom}`, sizes: '(min-width:900px) 360px, 1px', attrs: `loading="lazy" decoding="async"${s.dims ? ` width="${s.dims[0]}" height="${s.dims[1]}"` : ''}` })}<span>${esc(PROCHAINE_ICI[lang] || PROCHAINE_ICI.fr)}${esc(DEUXP(lang))}${esc(dateCourte(s.debut, t))}</span></a>`;
}
function pageLieu({ lang, t, tr, base, compte, T, chemin, maj, l, soirees, lieux, toutes = [] }) {
  const d = l.details || {};
  const H = horairesSoir(l);
  const type = TYPES_NOMS[l.type] || '';
  // Panel tour 28 : jamais un voisin fermé le soir en cette saison (Le Cigalon Plage, midi seulement en décembre) ni un lieu
  // dont les horaires publiés s'arrêtent à 23 h (pas un lieu de nuit).
  const voisins = (lieux || []).filter((x) => x !== l && x.ville === l.ville && x.slug && voisinDuSoir(x)).slice(0, 6);
  // Panel tour 28 (concurrents : présentation du lieu en français sur /en/, /it/, /zh/, /ar/) : la description traduite sert au
  // chapô ET aux données Google ; restée en français faute de traduction, elle est marquée lang="fr" (lecteurs d'écran).
  const desc = l.description ? tr(l.description) : '';
  const infos = [[ICO_INFO.musique, tr('Musique'), musiqueLieu(d, l, { t, tr, lang }), true], [ICO_INFO.tenue, tr('Dress code'), d.dress_code], [ICO_INFO.horaires, tr('Horaires'), d.horaires && horairesLangue(d.horaires.replace(/\b23h5[5-9]\b/g, 'minuit'), lang)], [ICO_INFO.entree, tr('Entrée'), d.entree], [ICO_INFO.age, tr('Âge'), d.age_min]].filter((x) => x[2]);
  const apres = blocApres({ nom: l.nom, coord: coordDe(l), ville: l.ville, tr, base, lang, ctx: { t, tr, base, lang }, sauf: l.nom, horaires: d.horaires || '' });
  const carteL = carteLieu(l, { t, tr, base, lang }, 0);
  const statut = carteL.match(/^\s*<article [^>]*>/)[0].replace('class="fiche-lieu', 'class="fiche-lieu lieu-entete');
  const visuelTete = visuelTeteLieu(l, soirees, { t, tr, base, lang });
  // Panel tour 29 (concurrents : en-tête des lieux sans visuel = moitié droite vide sur ordinateur ; cartes de soirée
  // écrasées dans la colonne de 251 px) : sans photo ni affiche, les infos pratiques passent à droite du titre et les soirées
  // prennent toute la largeur. Avec un visuel, la colonne des soirées reste étroite (lieu-etroit : pas de carte compacte).
  const blocInfos = `<section class="lieu-bloc${visuelTete ? '' : ' lieu-infos-tete'}"><h2>${tr('Infos <em>pratiques</em>')}</h2>${infos.length ? `<dl class="lieu-infos">${infos.map(([i, k, v, deja]) => `<div><dt><span aria-hidden="true">${i}</span> ${esc(k)}</dt><dd>${esc(deja ? v : tr(v))}</dd></div>`).join('')}</dl>${d.sources?.[0] ? `<p class="lieu-maj">${esc(tr('Infos relevées le'))} ${esc(paris(d.le, { day: 'numeric', month: 'long' }, t.locale))}${esc(VIRG(lang))}<a href="${esc(d.sources[0])}" target="_blank" rel="noopener nofollow">${esc(tr('source'))}</a></p>` : ''}` : `<dl class="lieu-infos">${[[ICO_INFO.entree, tr('Type'), tr(type || 'Lieu de sortie')], [ICO_INFO.horaires, tr('Adresse'), l.adresse || l.ville || ''], [ICO_INFO.musique, tr('Programme'), l.instagram ? `${tr('Soirées et horaires annoncés chaque semaine sur')} @${l.instagram}` : soirees?.length ? tr('Voir ses prochaines soirées ci-dessous') : '']].filter((x) => x[2]).map(([i, k, v]) => `<div><dt><span aria-hidden="true">${i}</span> ${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`}
      <p class="lieu-actions">${l.instagram ? `<a href="https://www.instagram.com/${esc(l.instagram)}/" target="_blank" rel="noopener">${ICO_LIEU.ig}<span>Instagram</span></a>` : ''}${l.site ? `<a href="${esc(l.site)}" target="_blank" rel="noopener">${ICO_LIEU.site}<span>${esc(t.siteWeb)}</span></a>` : ''}<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([l.nom, l.adresse || l.ville].filter(Boolean).join(' '))}" target="_blank" rel="noopener">${ICO_LIEU.map}<span>${esc(tr('Itinéraire'))}</span></a></p>
      ${l.adresse ? `<p class="lieu-adresse">${ICO_INFO.lieu}${esc(l.adresse)}</p>` : ''}
    </section>`;
  const grilleSoirees = soirees.length ? `<section class="lieu-bloc${visuelTete ? ' lieu-etroit' : ''}" id="soirees-lieu"><h2>${tr('Prochaines <em>soirées</em>')}</h2><div class="grille">${soirees.slice(0, 12).map((x) => carte(x, { t, base, lang })).join('')}</div></section>` : (() => { const pres = toutes.filter((x) => l.ville && x.ville === l.ville).slice(0, 6); return pres.length ? `<section class="lieu-bloc${visuelTete ? ' lieu-etroit' : ''}"><h2>${tr('Les prochaines soirées à')} <em>${esc(l.ville)}</em></h2><div class="grille">${pres.map((x) => carte(x, { t, base, lang })).join('')}</div></section>` : ''; })();
  const corps = `<div class="fiche lieu-page">
  ${filFiche(lang, [`<a href="${base}${pre(lang)}">Teufy</a>`, `<a href="${base}${pre(lang)}clubs-bars/">${esc(t.lieuxNav)}</a>`], esc(l.nom))}
  ${statut}
    <div class="lieu-tete${visuelTete ? ' avec-visuel' : ' avec-infos'}">${l.photo ? `<img class="lieu-logo" src="${base}${esc(l.photo)}" alt="${esc(l.nom)}" width="120" height="120">` : ''}<div class="lieu-tete-texte">
      <p class="genre">${esc(typeVille(tr(type), l.ville ? villeLangue(l.ville, null, lang) : '', lang))}${l.partenaire ? badgePartenaire(tr) : ''}</p>
      <h1>${esc(l.nom)}</h1>
      <p class="lieu-statut attente"${H ? '' : ' hidden'}></p>
      ${(() => { const a = avantageDe(l); return a ? `<a class="av-bandeau-lieu av-grand" href="${base}${pre(lang)}avantages/#${esc(slug(`av-${a.partenaire_nom}`))}"><b>${esc(tr('Avantage Teufy'))}</b> ${esc(tr(a.titre))}${a.conditions ? ` <small>(${esc(tr(a.conditions))})</small>` : ''}</a>` : ''; })()}
      ${desc ? `<p class="chapo"${attrFr(lang, desc)}>${esc(desc)}</p>` : ''}
      ${(() => { const r = [apres.includes('id="manger"') && ['#manger', tr('Manger en sortant')], apres.includes('id="afters"') && ['#afters', tr('Les afters')], soirees.length && ['#soirees-lieu', tr('Ses soirées')]].filter(Boolean); return r.length ? `<p class="raccourcis-lieu">${r.map(([h, x]) => `<a class="bouton contour" href="${h}">${esc(x)}</a>`).join('')}</p>` : ''; })()}</div>${visuelTete || blocInfos}</div>
  </article>
  </div>
  ${visuelTete ? `<div class="lieu-grille">
    ${blocInfos}
    ${grilleSoirees}
  </div>` : grilleSoirees ? `<div class="lieu-grille seule">
    ${grilleSoirees}
  </div>` : ''}
  ${apres}
  ${voisins.length ? `<section class="bloc-large"><h2>${tr('Ailleurs à')} <em>${esc(l.ville)}</em></h2><div class="fiches">${voisins.map((x, i) => carteLieu(x, { t, tr, base, lang }, i)).join('')}</div></section>` : ''}`;
  const ld = { '@context': 'https://schema.org', '@type': ['club', 'beach-club'].includes(l.type) ? 'NightClub' : 'BarOrPub', name: l.nom, url: `${URL_SITE}${pre(lang)}clubs-bars/${l.slug}/`,
    ...(desc ? { description: desc } : {}), ...(l.photo ? { image: URL_SITE + l.photo } : {}),
    address: { '@type': 'PostalAddress', ...(l.adresse ? { streetAddress: l.adresse } : {}), addressLocality: l.ville, addressCountry: estMonaco(l) ? 'MC' : 'FR' },
    ...geoLd(l) /* panel tour 28 (concurrents : geo 0/154 alors que les coordonnées sont dans la page) */,
    ...(H && !H.saison ? { openingHoursSpecification: H.plages.map((p) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: p.j.map((j) => JOURS_SCHEMA[j - 1]), opens: p.de, closes: p.a })) } : {}),
    sameAs: [l.instagram && `https://www.instagram.com/${l.instagram}/`, l.site].filter(Boolean),
    // Search Console (24/12/2026 : performer, offers, image, organizer, description manquants sur les Event des pages de lieu) : même
    // Event complet que la fiche de la soirée (jsonEvent : chaque champ seulement quand la donnée réelle existe).
    ...(soirees.length ? { event: soirees.slice(0, 10).map((x) => { const { '@context': _c, ...ev } = jsonEvent(x, lang, l); return ev; }) } : {}) };
  return gabarit({ lang, t, titre: titreCourt([l.nom, `${tr(type)} ${PREP_A[lang] || 'à'} ${l.ville}`, tr('horaires et soirées')]), description: `${l.nom}${l.ville ? `, ${tr(type).toLowerCase()} ${PREP_A[lang] || 'à'} ${l.ville}` : ''} : ${tr('ouvert ce soir ?')} ${[d.horaires && horairesLangue(d.horaires.replace(/\b23h5[5-9]\b/g, 'minuit'), lang), d.dress_code && tr(d.dress_code), d.entree && tr(d.entree)].filter(Boolean).join(' · ') || tr('horaires, prochaines soirées et accès')}.`.slice(0, 300),
    // Bing (24/12/2026) : nombre de soirées (dans la langue de la page, avant : « 3 soirées à venir » en français partout), présentation et adresse du lieu.
    complements: [soirees.length ? t.villeN(soirees.length) : '', desc, l.adresse ? phrase('adresse', lang, l.adresse) : ''], chemin, base, corps, compte, maj, rubriqueNav: 'clubs-bars/',
    ld: [...ldOrganisation(T, compte, t, lang), ld, fil(lang, [['Teufy', ''], [t.lieuxNav, 'clubs-bars/'], [l.nom, chemin]])] });
}

// Pages des recherches les plus fréquentes (« soirée ce week-end Nice », « soirée gratuite », « soirée étudiante »,
// « nouvel an Côte d'Azur ») : même agenda, filtré, avec un titre et un texte qui répondent à la question.
const jourParis = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
// Temps forts de l'année : la page existe toute l'année (Google a le temps de la classer), mais elle n'est mise en
// avant (menu, bandeau en haut du site) que pendant sa période. Dates au format MM-JJ, à cheval sur l'année possible.
const SAISONS = [
  { cle: 'halloween', debut: '10-01', fin: '11-01', emoji: '🎃', slug: 'halloween', nom: { fr: 'Halloween', en: 'Halloween', it: 'Halloween', es: 'Halloween', zh: '万圣节', ar: 'الهالوين' } },
  { cle: 'noel', debut: '12-01', fin: '12-26', emoji: '🎄', slug: 'noel', nom: { fr: 'Noël', en: 'Christmas', it: 'Natale', es: 'Navidad', zh: '圣诞节', ar: 'عيد الميلاد' } },
  // Contrôle terrain du 02/01/2027 : le 02/01, le bandeau « Nouvel an · Toutes les soirées » menait à une page vide (réveillon passé).
  // Fin le lendemain de la fête, comme Halloween (11-01) et Noël (12-26).
  { cle: 'nouvel-an', debut: '12-15', fin: '01-01', emoji: '🥂', slug: 'nouvel-an', nom: { fr: 'Nouvel an', en: "New Year's Eve", it: 'Capodanno', es: 'Nochevieja', zh: '跨年', ar: 'رأس السنة' } },
  { cle: 'saint-valentin', debut: '02-01', fin: '02-15', emoji: '❤️', slug: 'saint-valentin', nom: { fr: 'Saint-Valentin', en: "Valentine's Day", it: 'San Valentino', es: 'San Valentín', zh: '情人节', ar: 'عيد الحب' } },
  { cle: 'fete-musique', debut: '06-01', fin: '06-22', emoji: '🎶', slug: 'fete-de-la-musique', nom: { fr: 'Fête de la musique', en: 'Fête de la Musique', it: 'Festa della musica', es: 'Fiesta de la música', zh: '音乐节', ar: 'عيد الموسيقى' } },
];
const dansPeriode = (mmjj, debut, fin) => (debut <= fin ? mmjj >= debut && mmjj <= fin : mmjj >= debut || mmjj <= fin);
// Temps fort en cours (le plus précis d'abord : Nouvel an prime sur Noël après le 26).
export const saisonActive = (now = Date.now()) => { const mmjj = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', month: '2-digit', day: '2-digit' }).format(now).replace('/', '-'); return [...SAISONS].reverse().find((x) => dansPeriode(mmjj, x.debut, x.fin)) || null; };
// 30/11/2026 (audit SEO) : la page Nouvel an n'était reliée nulle part avant le 15/12, alors qu'on cherche son réveillon dès
// novembre. Les temps forts qui commencent dans les 30 jours sont aussi dans le menu et le pied de page (en plus du temps fort en cours).
export function saisonsAVenir(now = Date.now(), active = saisonActive(now), jours = 30) {
  const an = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric' }).format(now));
  return SAISONS.filter((x) => x !== active && x.cle !== active?.cle).filter((x) => [an, an + 1].some((a) => { const d = Date.parse(`${a}-${x.debut}T00:00:00Z`) - now; return d > 0 && d <= jours * 864e5; }));
}
// 09/12/2026 (contrôle terrain) : /it/noel/ montrait 3 soirées sur 4 car la garde testait le nom traduit. La sélection se fait
// toujours sur la soirée d'origine (nom et accroche en français, même ordre que la liste traduite), comme le compteur du menu.
// Panel tour 31 (jeunes, curieux : « X-Mas Party by Nightcore » et « Santa's House Party » absentes de /noel/) : « x-mas », « x mas »,
// « santa » comptent comme Noël (nom de la soirée).
export const RE_NOEL = /no[eë]l|christmas|(?<![a-z])x[-\s.]?mas(?!ter)|\bsanta\b|santa'?s\b|natale|navidad|pull moche|ugly sweater/i;
// Panel tour 32 (jeunes, P1 : « Xmasroc – House × Tech House » au Castelroc le 19/12 absente de /noel/, la recherche la trouvait) :
// « Xmas » collé à un autre mot compte (pas « Xmasterclass »), et l'accroche est lue aussi, sans les simples repères de date
// (« avant Noël », « après Noël », « vacances de Noël » ne font pas une soirée de Noël). Une seule règle (estSoireeNoel) pour la page
// /noel/ et son compteur de menu ; le lot recherche peut reprendre la même (site/app.js).
export const estSoireeNoel = (x = {}) => RE_NOEL.test(String(x.nom || '')) || RE_NOEL.test(String(x.accroche || '').replace(/\b(?:avant|apr[eè]s|d[eè]s|jusqu['’]?[àa]|vacances\s+de|march[ée]s?\s+de|village\s+de)\s+no[eë]l\b/gi, ''));
function soireesSelection(sel, origine, traduites, now) { return traduites.filter((x, i) => sel.garde(origine[i] || x, now)); }
const SELECTIONS = [
  { slug: 'ce-week-end', affichesTete: true /* 21/12/2026 : vraies affiches en tête sur téléphone (directeur) */, parHeure: true /* panel tour 11 : page de période, ordre des heures comme l'agenda */, etiquette: 'Ce week-end', h1: 'Que faire <em>ce week-end</em> sur la Côte d\'Azur ?', titre: 'Soirées ce week-end sur la Côte d\'Azur et dans le Var · Teufy',
    intro: "Vendredi, samedi et dimanche : toutes les soirées du week-end à Nice, Cannes, Monaco, Antibes et dans le Var, avec les prix et les billets.",
    garde: (x, now) => {
      const a = jourParis(new Date(now - 6 * 3600e3)), d = Date.parse(`${a}T12:00:00Z`), dow = new Date(d).getUTCDay(); // 0 = dimanche
      const deb = [5, 6, 0].includes(dow) ? a : jourParis(new Date(d + (5 - dow) * 864e5));
      const fin = jourParis(new Date(Date.parse(`${deb}T12:00:00Z`) + ((7 - new Date(`${deb}T12:00:00Z`).getUTCDay()) % 7) * 864e5));
      return x.jour >= deb && x.jour <= fin; } },
  { slug: 'soirees-gratuites', etiquette: 'Gratuit', h1: 'Soirées <em>gratuites</em> et bons plans', titre: 'Soirées gratuites et bons plans sur la Côte d\'Azur · Teufy',
    intro: "Entrée libre, soirées gratuites et petits prix (10 € ou moins) à Nice, Cannes, Monaco, Antibes et dans le Var : sortir sans vider son compte.",
    garde: (x) => x.prix != null && x.prix <= 10, gratuitesDabord: true },
  { slug: 'soirees-etudiantes', etiquette: 'Étudiants', h1: 'Soirées <em>étudiantes</em> sur la Côte d\'Azur', titre: 'Soirées étudiantes à Nice, Sophia, Cannes et Monaco · Teufy',
    intro: "Soirées d'intégration, BDE, afterworks et soirées à petit prix pour les étudiants de Nice, Sophia Antipolis, Cannes, Monaco et Toulon.",
    garde: (x) => !!x.etudiant || RE_ETUDIANT.test(`${x.nom} ${x.accroche || ''}`) },
  { slug: 'halloween', unJour: true, etiquette: 'Halloween', h1: 'Soirées d\'<em>Halloween</em> sur la Côte d\'Azur', titre: 'Soirées Halloween à Nice, Cannes, Monaco et Toulon · Teufy',
    intro: "Déguisements, soirées d'horreur et clubs costumés : toutes les soirées d'Halloween de la Côte d'Azur et du Var, ajoutées dès leur annonce.",
    garde: (x) => /halloween|horreur|horror|zombie|monstre/i.test(x.nom) || /-10-3[01]$|-11-01$/.test(x.jour) && /costum|déguis|deguis/i.test(`${x.nom} ${x.accroche || ''}`) },
  { slug: 'noel', unJour: true, etiquette: 'Noël', h1: 'Soirées de <em>Noël</em> sur la Côte d\'Azur', titre: 'Soirées de Noël et des fêtes à Nice, Cannes et Monaco · Teufy',
    intro: "Soirées de Noël, ugly sweater parties et nuits des fêtes : où sortir en décembre sur la Côte d'Azur et dans le Var.",
    garde: (x) => RE_NOEL.test(x.nom) || estSoireeNoel(x) || /-12-2[45]$/.test(x.jour) },
  { slug: 'saint-valentin', unJour: true, etiquette: 'Saint-Valentin', h1: 'Où sortir pour la <em>Saint-Valentin</em> ?', titre: 'Soirées de la Saint-Valentin sur la Côte d\'Azur · Teufy',
    intro: "Soirées en duo, soirées célibataires et sorties romantiques autour du 14 février à Nice, Cannes, Monaco et dans le Var.",
    garde: (x) => /valentin|valentine|c[ée]libataires?\b/i.test(x.nom) || /-02-14$/.test(x.jour) },
  { slug: 'fete-de-la-musique', unJour: true, etiquette: 'Fête de la musique', h1: '<em>Fête de la musique</em> sur la Côte d\'Azur', titre: 'Fête de la musique à Nice, Cannes, Monaco et Toulon · Teufy',
    intro: "Scènes en plein air, DJ sets et soirées du 21 juin : le programme de la Fête de la musique sur la Côte d'Azur et dans le Var.",
    garde: (x) => /f[eê]te de la musique|fete de la musique/i.test(x.nom) || /-06-21$/.test(x.jour) },
  { slug: 'nouvel-an', unJour: true, affichesTete: true /* veille du 28/12/2026 (revue visuelle, test des 15 000 personnes : 74 soirées du réveillon et aucune affiche au premier écran du téléphone) : la rangée d'affiches validée pour /ce-week-end/ */, etiquette: 'Nouvel an', h1: 'Réveillon du <em>Nouvel an</em> sur la Côte d\'Azur', titre: 'Soirées du Nouvel an à Nice, Cannes, Monaco et Saint-Tropez · Teufy',
    intro: "Où fêter le 31 décembre : soirées du réveillon dans les clubs, rooftops et beach clubs de la Côte d'Azur et du Var, ajoutées dès leur annonce.",
    garde: (x) => soireeNouvelAn(x) },
  // 20/12/2026 : l'agenda complet (toutes les soirées de la zone, jour par jour, filtres et recherche), l'accueil n'en montrant plus
  // qu'une sélection (MAX_CARTES_ACCUEIL) ; même ordre que l'agenda de l'accueil.
  { slug: 'agenda', parHeure: true, etiquette: 'Agenda complet', h1: 'Toutes les <em>soirées</em> de la Côte d\'Azur', titre: 'Agenda des soirées sur la Côte d\'Azur et dans le Var · Teufy',
    intro: "Chaque soirée à venir à Nice, Cannes, Monaco, Antibes et dans le Var, jour par jour, avec les prix et les billets.",
    garde: () => true },
];
// 09/12/2026 (panel tour 9 : « /nouvel-an/ annonce 16 soirées alors que 17 fiches du 31/12 existent ») : les soirées du thème
// hors Côte d'Azur (IPN à Aix…) ne sont plus invisibles : bloc « Ailleurs en France » sous l'agenda, compté à part.
function pageSelection({ lang, t, tr, base, compte, T, chemin, maj, sel, soirees, ailleurs = [], now = GENERE }) {
  const proch = sel.affichesTete ? blocProchainesHero(soirees, { t, tr, base, lang, now: new Date(now), min: 2, differe: true }) : '';
  const blocAilleurs = ailleurs.length ? `<section class="bloc-large selection-ailleurs"><h2>${esc(t.franceNav || 'Ailleurs en France')}${esc(DEUXP(lang))}${esc(t.villeN(ailleurs.length).replace(/\.$/, ''))}</h2><div class="grille compacte">${ailleurs.map((x) => carte(x, { t, base, lang, compacte: true })).join('')}</div></section>` : ''; // panel tour 18 (autres : grand billet pleine largeur, titre répété dessous) : cartes compactes
  // Panel tour 27 (jeunes : /soirees-gratuites/ ouvrait sur Pony Pony Run Run à 5 € puis La Spicy à 10 €) : les soirées gratuites
  // d'abord, dans leur propre bloc, puis les petits prix (10 € ou moins) sous un titre qui le dit.
  const gratuites = sel.gratuitesDabord ? soirees.filter((x) => x.prix === 0) : [], liste = sel.gratuitesDabord ? soirees.filter((x) => x.prix !== 0) : soirees;
  const blocGratuites = sel.gratuitesDabord ? `${gratuites.length ? `<section class="bloc-large selection-gratuites"><h2>${esc(tr('Entrée gratuite'))}${esc(DEUXP(lang))}<span data-nb-avenir="${gratuites.length}"${finsProches(gratuites, GENERE) ? ` data-fins="${finsProches(gratuites, GENERE)}"` : ''}>${esc(t.villeN(gratuites.length).replace(/\.$/, ''))}</span></h2><div class="grille compacte">${gratuites.map((x) => carte(x, { t, base, lang, compacte: true })).join('')}</div></section>\n` : ''}${liste.length ? `<section class="bloc-large selection-petits-prix"><h2>${esc(tr('Petits prix (10 € ou moins)'))}${esc(DEUXP(lang))}<span data-nb-avenir="${liste.length}"${finsProches(liste, GENERE) ? ` data-fins="${finsProches(liste, GENERE)}"` : ''}>${esc(t.villeN(liste.length).replace(/\.$/, ''))}</span></h2></section>\n` : ''}` : '';
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: soirees.filter((x) => x.affiche).map((x) => x.affiche), k: 9, ...(proch ? { cote: proch, coteClasse: 'avec-prochaines' } : {}), alt: tr(sel.etiquette), etiquette: tr(sel.etiquette), h1: tr(sel.h1), p: soirees.length ? introAgenda(esc(tr(sel.intro)), esc(t.villeN(soirees.length)), soirees) : `<span class="intro-phrase">${esc(tr(sel.intro))}</span>` /* veille du 21/12 : plus de « 0 soirée à venir. » en tête d'une sélection vide */ })}
${blocGratuites}${liste.length ? agenda(liste, { t, base, lang, reservablesDabord: !!sel.unJour, afficheDabord: !sel.parHeure, ouvrirSurAffiche: !sel.unJour, stylesRapides: false /* panel tour 6 : sur téléphone, la rangée de styles repoussait la 1re soirée sous l'écran (/nouvel-an/) ; les styles restent dans « Plus de filtres » */ }) : gratuites.length ? '' : `<section class="bloc-large"><p class="vide">${esc(tr("Aucune soirée annoncée pour l'instant : cette page se remplit automatiquement dès qu'une soirée est publiée."))} <a href="${base}${pre(lang)}">${esc(t.toutes)}</a></p></section>`}${blocAilleurs}`;
  return gabarit({ lang, t, titre: tr(sel.titre), description: (soirees.length ? `${tr(sel.intro)} ${t.villeN(soirees.length)}` : tr(sel.intro)).slice(0, 300), chemin, base, corps, compte, maj, rubriqueNav: '', agendaIci: soirees.length > 0,
    indexer: soirees.length > 0, // veille du 21/12 : une sélection vide (page sans soirée) n'est ni indexée ni dans le plan du site, comme les villes vides
    ld: [...ldOrganisation(T, compte, t, lang), ...jsonld(soirees, lang), fil(lang, [['Teufy', ''], [tr(sel.etiquette), chemin]])] });
}

// « Où sortir ce soir ? » : les soirées de ce soir et les boîtes / bars ouverts ce soir, statut calculé à l'heure de Paris.
// Répond à « tu sais où je peux sortir ce soir ? » et « telle boîte est ouverte ? ». La page est régénérée chaque jour
// (et à chaque veille) ; le tri des soirées et des lieux ouverts se fait dans le navigateur, à l'heure réelle.
// Fiche d'une adresse de fin de nuit : statut calculé à l'heure du visiteur (mêmes règles que les clubs), horaires et source.
// Icônes dessinées (pas d'emoji) pour les cartes « manger / after » : on voit d'un coup d'œil ce que c'est.
const ICO_TARD = {
  pizza: '<path d="M12 3c4.5 0 8 1.3 8 1.3L12 21 4 4.3S7.5 3 12 3Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="10" cy="9" r="1.3" fill="currentColor"/><circle cx="14" cy="11" r="1.3" fill="currentColor"/><circle cx="12" cy="15" r="1.1" fill="currentColor"/>',
  croissant: '<path d="M3.5 15c2-6 6-9 8.5-9s6.5 3 8.5 9c-2 .5-3.5-.5-4.5-2-1 2.5-2.5 3.5-4 3.5S9 15.5 8 13c-1 1.5-2.5 2.5-4.5 2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 7.5 10.5 12M15 7.5 13.5 12" stroke="currentColor" stroke-width="1.4"/>',
  tasse: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9Z M16 10h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 3.5c0 1.5 1.5 1.5 1.5 3M11.5 3.5c0 1.5 1.5 1.5 1.5 3" stroke="currentColor" stroke-width="1.4" fill="none"/>',
  // Panel tour 19 : plus d'icône de verre (alcool mis en avant) pour les clubs, bars et afters : une note de musique.
  musique: '<path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17.5" cy="16" r="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  couverts: '<path d="M7 3v8m-2.5-8v5a2.5 2.5 0 0 0 5 0V3M7 11v10M16.5 3c-2 1.5-2.5 4-2.5 7h2.5V21" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
};
const icoTard = (l) => { const c = String(l.categorie || ''); const k = /pizz/i.test(c) ? 'pizza' : /boulang/i.test(c) ? 'croissant' : /caf/i.test(c) ? 'tasse' : l.type === 'after' || /bar|club|pub/i.test(c) ? 'musique' : 'couverts'; return { k, svg: `<svg viewBox="0 0 24 24" width="56" height="56" aria-hidden="true">${ICO_TARD[k]}</svg>` }; };
// 08/12/2026 (panel tour 2) : horaires « lun–sam 5h–20h » écrits dans la langue de la page (jours et heures).
const JOURS_COURTS = { en: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], it: ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'], es: ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'], zh: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'], ar: ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'] };
// 09/12/2026 (panel tour 9, curieux : « Open 24/7 » puis « mon–sun 00:00–00:00 », contradictoire) : un lieu ouvert tous les
// jours 0 h–24 h est écrit « Tous les jours, 24 h/24 » ; « 24 h » n'est plus jamais réécrit « 00:00 ».
export const TOUS_LES_JOURS_24H = { fr: 'Tous les jours, 24 h/24', en: 'Every day, 24 hours', it: 'Tutti i giorni, 24 ore su 24', es: 'Todos los días, 24 horas', zh: '每天 24 小时营业', ar: 'كل يوم، 24 ساعة' };
// « 0h–0h » (OpenStreetMap) : on ne sait pas si c'est ouvert toute la journée ou une saisie ratée (L'Oustaou, 3 Tapas, Le
// Berbère passaient pour ouverts toute la nuit) : horaire douteux, l'adresse n'est pas listée. Seul « 0h–24h » ou « 24/7 » vaut 24 h/24.
export const horaireDouteux = (txt) => /(?:^|[^\d:])0?0\s?(?:h|:00)\s?[–-]\s?0?0\s?(?:h|:00)(?![\d:])/i.test(String(txt || ''))
  // 12/12/2026 (contrôle terrain, « lun–sam 21h–18h30 ») : créneau qui finit avant de commencer, hors de la nuit (fin à 7 h ou après)
  || [...String(txt || '').matchAll(/(?<![\d:])(\d{1,2})(?:h|:)(\d{2})?\s?[–-]\s?(\d{1,2})(?:h|:)(\d{2})?/g)].some((m) => plageIncoherente(+m[1] * 60 + +(m[2] || 0), +m[3] * 60 + +(m[4] || 0)));
const MOTS_HORAIRES = {
  'selon le jour': { en: 'depending on the day', it: 'a seconda del giorno', es: 'según el día', zh: '视日期而定', ar: 'حسب اليوم' },
  'hors saison': { en: 'off season', it: 'fuori stagione', es: 'fuera de temporada', zh: '淡季', ar: 'خارج الموسم' },
  'en saison': { en: 'in season', it: 'in stagione', es: 'en temporada', zh: '旺季', ar: 'في الموسم' },
  "jusqu'à": { en: 'until', it: 'fino alle', es: 'hasta las', zh: '至', ar: 'حتى' },
  'fermeture': { en: 'closes', it: 'chiusura', es: 'cierre', zh: '关门', ar: 'الإغلاق' },
  'dès': { en: 'from', it: 'dalle', es: 'desde las', zh: '起', ar: 'من' },
  'ou': { en: 'or', it: 'o', es: 'o', zh: '或', ar: 'أو' },
};
const MOTS_HORAIRES_RE = /(?<![\p{L}'])(?:selon le jour|hors saison|en saison|jusqu'à|fermeture|dès|ou)(?![\p{L}])/giu;
// 26/12/2026 (comité, « separateur-point-median ») : à l'affichage, « Jeu–Sam · 23h–5h » devient « Jeu–Sam 23h–5h » et deux plages
// sont séparées par une virgule (« Mar–Jeu 18h–2h, Ven–Sam 18h–4h ») ; la donnée garde son format.
export const horairesLangue = (txt, lang = 'fr') => horairesLangue0(txt, lang).replace(/\s+·\s+(?=\d)/g, ' ').replace(/\s+·\s+/g, VIRG(lang));
function horairesLangue0(txt, lang = 'fr') {
  const x = String(txt || '');
  if (/^\s*lun\s?[–-]\s?dim\s+0\s?h\s?[–-]\s?24\s?h\s*$/i.test(x) || /^\s*24\s?\/\s?7\s*$/.test(x)) return TOUS_LES_JOURS_24H[lang] || TOUS_LES_JOURS_24H.fr;
  if (lang === 'fr' || !JOURS_COURTS[lang]) return x;
  const J = JOURS_COURTS[lang], FR = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
  return x.replace(/\b(lun|mar|mer|jeu|ven|sam|dim)\.?(?=[\s–,\-:]|$)/gi, (m, j) => J[FR.indexOf(j.toLowerCase())])
    .replace(/\bminuit\b/gi, '00:00')
    // 26/12/2026 (skills du fondateur, contrôle qualité : « fermeture 01:00ou 02:00selon le jour » sur les fiches étrangères du Petit
    // Chicago) : l'espace après « 1h » n'est plus avalé, et les mots courants des horaires sont traduits (le reste garde la source).
    .replace(MOTS_HORAIRES_RE, (m) => (MOTS_HORAIRES[m.toLowerCase()] || {})[lang] || m)
    .replace(/\b(\d{1,2})\s?h(?:\s?(\d{2}))?\b/g, (m, h, mn) => `${String(Number(h) === 24 ? 24 : Number(h) % 24).padStart(2, '0')}:${mn || '00'}`)
    .replace(/\bfermé\b/gi, { en: 'closed', it: 'chiuso', es: 'cerrado', zh: '休息', ar: 'مغلق' }[lang]).replace(/\bet\b/g, { en: 'and', it: 'e', es: 'y', zh: '和', ar: 'و' }[lang])
    .replace(/\b(\d{1,2}:\d{2})\b/g, (m) => (lang === 'en' ? heureAnglaise(m) : m)); // panel tour 23 : « 5 am–10 pm » en anglais
}
// Liens répétés d'une liste de lieux (« Itinéraire », « source », « Site ») : nom accessible avec le nom du lieu (08/12/2026,
// panel tour 3 : 136 « Itinéraire » identiques sur /ce-soir/, liste des liens d'un lecteur d'écran inutilisable).
const ariaNom = (f, nom) => (typeof f === 'function' && nom ? ` aria-label="${esc(f(nom))}"` : '');
// Panel tour 27 (autres, concurrents : aucun lien de correction sur /restaurants/ et /manger-tard/) : chaque adresse a un lien
// discret vers le formulaire de /partenaires/, motif « Corriger une fiche », nom et ville préremplis (site/app.js : ?lieu=).
const CORRIGE_LIEU = { fr: "C'est ton adresse ? Corrige la fiche", en: 'Your place? Correct the listing', it: 'È il tuo locale? Correggi la scheda', es: '¿Es tu local? Corrige la ficha', zh: '这是你的店吗？修改信息', ar: 'هل هذا مكانك؟ صحّح المعلومات' };
export const lienCorrigeLieu = (l, base, lang = 'fr') => { if (base == null || !l?.nom) return ''; const q = new URLSearchParams({ lieu: String(l.nom).slice(0, 120) });
  if (l.ville) q.set('ville', String(l.ville).slice(0, 60)); q.set('motif', 'fiche');
  return `<p class="corrige-lieu"><a href="${base}${pre(lang)}partenaires/?${esc(q.toString())}#contact">${esc(CORRIGE_LIEU[lang] || CORRIGE_LIEU.fr)}</a></p>`; };
// Panel tour 28 (curieux : fiches « Restaurant · Nice » ou « Dinner spot » sans dire ce qu'on y mange) : type de cuisine lu dans
// les données qu'on a déjà (description de la fiche, nom ou catégorie de l'adresse), jamais deviné ailleurs ; rien si aucun mot
// connu. Vocabulaire fermé, traduit à la main.
export const CUISINES = [
  [/m[ée]diterran/i, 'Méditerranéen', { en: 'Mediterranean', it: 'Mediterraneo', es: 'Mediterráneo', zh: '地中海菜', ar: 'متوسطي' }],
  [/\bitali/i, 'Italien', { en: 'Italian', it: 'Italiano', es: 'Italiano', zh: '意大利菜', ar: 'إيطالي' }],
  [/\bpizz|\bpinsa/i, 'Pizza', { en: 'Pizza', it: 'Pizza', es: 'Pizza', zh: '披萨', ar: 'بيتزا' }],
  [/asiati/i, 'Asiatique', { en: 'Asian', it: 'Asiatico', es: 'Asiático', zh: '亚洲菜', ar: 'آسيوي' }],
  [/japon|\bsushi|\bramen/i, 'Japonais', { en: 'Japanese', it: 'Giapponese', es: 'Japonés', zh: '日本料理', ar: 'ياباني' }],
  [/(?:^|[^a-zà-ÿ])tha[iï](?![a-zà-ÿ])|tha[iï]lan/i, 'Thaï', { en: 'Thai', it: 'Thailandese', es: 'Tailandés', zh: '泰国菜', ar: 'تايلاندي' }],
  [/vietnam/i, 'Vietnamien', { en: 'Vietnamese', it: 'Vietnamita', es: 'Vietnamita', zh: '越南菜', ar: 'فيتنامي' }],
  [/\bchinois/i, 'Chinois', { en: 'Chinese', it: 'Cinese', es: 'Chino', zh: '中餐', ar: 'صيني' }],
  [/\bindien/i, 'Indien', { en: 'Indian', it: 'Indiano', es: 'Indio', zh: '印度菜', ar: 'هندي' }],
  [/libanais/i, 'Libanais', { en: 'Lebanese', it: 'Libanese', es: 'Libanés', zh: '黎巴嫩菜', ar: 'لبناني' }],
  [/mexica/i, 'Mexicain', { en: 'Mexican', it: 'Messicano', es: 'Mexicano', zh: '墨西哥菜', ar: 'مكسيكي' }],
  [/\btapas/i, 'Tapas', { en: 'Tapas', it: 'Tapas', es: 'Tapas', zh: '西班牙小吃', ar: 'تاباس' }],
  [/\bburger/i, 'Burgers', { en: 'Burgers', it: 'Hamburger', es: 'Hamburguesas', zh: '汉堡', ar: 'برغر' }],
  [/\bkebab/i, 'Kebab', { en: 'Kebab', it: 'Kebab', es: 'Kebab', zh: '烤肉卷', ar: 'كباب' }],
  [/ni[çc]ois|proven[çc]al/i, 'Niçois et provençal', { en: 'Niçoise and Provençal', it: 'Nizzardo e provenzale', es: 'Nizardo y provenzal', zh: '尼斯及普罗旺斯菜', ar: 'نيسي وبروفنسالي' }],
  [/poissons?\b|fruits de mer|crustac/i, 'Poisson et fruits de mer', { en: 'Fish and seafood', it: 'Pesce e frutti di mare', es: 'Pescado y marisco', zh: '鱼和海鲜', ar: 'سمك ومأكولات بحرية' }],
  [/v[ée]g[ée]tari|\bvegan|v[ée]g[ée]talien/i, 'Végétarien', { en: 'Vegetarian', it: 'Vegetariano', es: 'Vegetariano', zh: '素食', ar: 'نباتي' }],
  [/cr[êe]pe/i, 'Crêpes', { en: 'Crêpes', it: 'Crêpes', es: 'Crepes', zh: '可丽饼', ar: 'كريب' }],
];
export const cuisineDe = (...textes) => { const t = textes.filter(Boolean).join(' '); return CUISINES.filter(([re]) => re.test(t)).map(([, fr]) => fr).slice(0, 2); };
export const cuisineTexte = (liste, lang = 'fr') => liste.map((fr) => (lang === 'fr' ? fr : CUISINES.find((c) => c[1] === fr)?.[2]?.[lang] || fr)).join(' · ');
const ligneCuisine = (liste, lang) => (liste.length ? `<p class="cuisine-type">${esc(cuisineTexte(liste, lang))}</p>` : '');
// Adresse de nuit (manger tard, resto du soir) : la catégorie dit déjà « Pizzeria », « Snack »… ; le nom complète une catégorie vague
// (« Restaurant » : « Crousty Thaï » → Thaï). Jamais la même chose deux fois.
export const cuisineTardive = (l) => (/^(restaurant|)$/i.test(l?.categorie || '') ? cuisineDe(l?.nom) : cuisineDe(l?.nom).filter((c) => !sansAccent(l.categorie).toLowerCase().includes(sansAccent(c).toLowerCase().slice(0, 4))));
const carteTardive = (l, tr, i, lang = 'fr', id = '', base = null) => { const H = lireHoraires(l.horaires); const carte = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([l.nom, l.adresse, l.ville].filter(Boolean).join(', '))}`;
  const ic = icoTard(l);
  return `<article class="fiche-lieu fiche-tard cat-${ic.k}"${id ? ` id="${esc(id)}"` : ''} style="--i:${i % 8}" data-type="${esc(l.type)}" data-ville="${esc(slug(l.ville || ''))}" data-ville-nom="${esc(l.ville || '')}"${(() => { const c = coordDe(l); return c ? ` data-lat="${c[0]}" data-lng="${c[1]}"` : ''; })()}${H ? ` data-horaires='${jsonAttr(H.plages)}'` : ''}${l.fermetures ? ` data-ferme='${jsonAttr(l.fermetures)}'` : ''}${l.ouvertures ? ` data-ouvre='${jsonAttr(l.ouvertures)}'` : ''}>${base != null ? bandeauPhotoAdresse(l, base, lang) : '' /* panel tour 21 : photo validée, page /manger-tard/ */}
  <div class="fiche-corps">
  ${'' /* Panel tour 14 (curieux : 39 adresses, 0 photo, une grande bande avec une icône vide) : liste compacte, sans bandeau ; type de
     cuisine et ville en tête, l'heure de fermeture et l'adresse dessous. */}<p class="genre tard-genre"><span class="tard-ico" aria-hidden="true">${ic.svg}</span>${esc(typeVille(tr(l.categorie || (l.type === 'after' ? 'After' : 'Manger tard')), l.ville ? villeLangue(l.ville, null, lang) : '', lang))}</p><h3>${esc(l.nom)}</h3>${ligneCuisine(cuisineTardive(l), lang)}
  <p class="lieu-statut" hidden></p>
  ${l.adresse ? `<p class="tard-adresse">${esc(l.adresse)}</p>` : ''}
  <p class="tard-horaires">${ICO_INFO.horaires}${esc(horairesLangue(l.horaires, lang))}${esc(VIRG(lang))}<a href="${esc(l.source)}" target="_blank" rel="noopener"${ariaNom(TXT[lang]?.ariaSource, l.nom)}>${esc(tr('source'))}</a></p>
  ${l.description ? `<p class="fiche-desc"${attrFr(lang, tr(l.description))}>${esc(tr(l.description))}</p>` : ''}
  <p class="fiche-liens"><a class="bouton petit" href="${esc(carte)}" target="_blank" rel="noopener"${ariaNom(TXT[lang]?.ariaItin, l.nom)}>${esc(tr('Itinéraire'))}</a>${l.instagram ? `<a class="bouton petit contour" href="https://www.instagram.com/${esc(l.instagram)}/" target="_blank" rel="noopener"${ariaNom(TXT[lang]?.ariaInsta, l.nom)}>Instagram</a>` : ''}</p>
  ${lienCorrigeLieu(l, base, lang)}
</div></article>`; };
// « Où manger après la boîte » (12/11/2026, demande du directeur : « où manger à 2 h ou 5 h du matin ») : lieux dont
// les horaires publiés (OpenStreetMap) vont après 2 h, filtre « ouvert ce soir jusqu'à 2 h / 3 h / 4 h / 5 h ».
// 09/12/2026 (panel tour 8 : « All · 2 h · 3 h · 4 h · 5 am and later » sur la page anglaise) : heures de nuit écrites dans le
// format de la langue de la page (« 2 h » en français, « 2 am » en anglais, « 2:00 » en italien, espagnol et arabe, « 凌晨2点 »).
export const heureNuit = (n, lang = 'fr', etPlus = false) => {
  const x = { fr: `${n} h`, en: `${n} am`, it: `${n}:00`, es: `${n}:00`, zh: `凌晨${n}点`, ar: `${n}:00` }[lang] || `${n} h`;
  return etPlus ? ({ fr: `${x} et +`, en: `${x} or later`, it: `${x} e oltre`, es: `${x} o más`, zh: `${x}及以后`, ar: `${x} أو بعدها` }[lang] || `${x} et +`) : x; };
// Panel tour 18 (curieux, ordinateur : moitié droite de l'en-tête de /manger-tard/ vide) : à droite du titre, les 3 adresses qui
// ferment le plus tard d'après leurs horaires publiés (type, ville, heure de fermeture, « selon les jours » si elle varie). Rien
// d'inventé : seulement les fermetures entre 1 h et 12 h relevées dans les horaires. Masqué sur téléphone (la liste suit).
const FERMENT_TARD = { fr: ['Ferment le plus <em>tard</em>', "jusqu'à {h}", 'selon les jours'], en: ['Open the <em>latest</em>', 'until {h}', 'depending on the day'], it: ['Chiudono più <em>tardi</em>', 'fino alle {h}', 'secondo il giorno'], es: ['Cierran más <em>tarde</em>', 'hasta las {h}', 'según el día'], zh: ['最<em>晚</em>关门', '营业至{h}', '视日期而定'], ar: ['تغلق <em>متأخرًا</em>', 'حتى {h}', 'حسب اليوم'] };
export const fermeturesNuit = (l) => Object.values(l?.fermetures || {}).map(Number).filter((m) => m >= 60 && m <= 720);
export function blocFermentTard(L = [], { lang = 'fr', tr = (x) => x, n = 3 } = {}) {
  const [titre, jusqua, selon] = FERMENT_TARD[lang] || FERMENT_TARD.fr;
  const l = L.map((x) => ({ x, f: fermeturesNuit(x) })).filter(({ f }) => f.length).sort((a, b) => Math.max(...b.f) - Math.max(...a.f)).slice(0, n);
  if (l.length < n) return '';
  const heure = (m) => (m % 60 ? ({ fr: `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`, en: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} am` }[lang] || `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`) : heureNuit(m / 60, lang));
  return `<nav class="hero-prochaines hero-tard" aria-label="${esc(titre.replace(/<[^>]+>/g, ''))}"><p class="hp-titre">${titre}</p>${l.map(({ x, f }) => { const m = Math.max(...f), varie = new Set(f).size > 1 || f.length < 7; const ic = icoTard(x);
    return `<a class="hp-soiree" href="#tard-${esc(x.slug || slug(`${x.nom}-${x.ville || ''}`))}"><span class="tard-hp-ico cat-${ic.k}" aria-hidden="true">${ic.svg}</span><span><b>${esc(x.nom)}</b><small>${esc(typeVille(tr(x.categorie || 'Snack'), x.ville || '', lang))}</small><small class="tard-hp-h">${esc(minuitAccorde(jusqua.replace('{h}', heure(m))))}${varie ? `${esc(VIRG(lang))}${esc(selon)}` : ''}</small></span></a>`; }).join('')}</nav>`;
}
function pageMangerTard({ lang, t, tr, base, compte, T, chemin, maj }) {
  const L = TARDIFS.filter((x) => x.type === 'manger-tard').sort((a, b) => Math.max(...Object.values(b.fermetures || { 0: 0 })) - Math.max(...Object.values(a.fermetures || { 0: 0 })));
  const villes = [...new Set(L.map((l) => l.ville).filter(Boolean))].sort((a, b) => L.filter((l) => l.ville === b).length - L.filter((l) => l.ville === a).length);
  const nb = (v) => L.filter((l) => l.ville === v).length;
  const tard = (v, h) => L.filter((l) => l.ville === v && Math.max(...Object.values(l.fermetures || { 0: 0 })) >= h).map((l) => l.nom).slice(0, 3);
  const faq = [
    [tr('Où manger à 2 h du matin sur la Côte d\'Azur ?'), villes.length ? trv(tr, "Teufy recense {n} adresses ouvertes après 2 h du matin, surtout à {villes}. Choisis « ouvert jusqu'à 2 h » et ta ville en haut de la page : seules celles ouvertes ce soir restent affichées.", { n: L.length, villes: villes.slice(0, 3).join(', ') }) : tr('La liste se remplit chaque jour à partir des horaires publiés sur OpenStreetMap.')],
    [tr('Où manger à 5 h du matin à Nice ?'), tard('Nice', 300).length ? trv(tr, "À Nice, d'après leurs horaires publiés : {liste}. Vérifie toujours avant d'y aller, les horaires de nuit changent souvent.", { liste: tard('Nice', 300).join(', ') }) : tr("Peu d'adresses publient des horaires jusqu'à 5 h à Nice : regarde celles ouvertes jusqu'à 3 h ou 4 h, et les boulangeries qui ouvrent tôt.")],
    [tr('D\'où viennent ces horaires ?'), tr("D'OpenStreetMap, la carte libre tenue par les commerçants et les habitants, et de fiches publiques (offices de tourisme, annuaires). Teufy ne garde que les horaires clairs et ne devine rien ; un lien « source » est donné pour chaque adresse.")],
  ];
  const tardHero = blocFermentTard(L, { lang, tr });
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, seules: true /* panel tour 5 : plus d'affiches de club en tête d'une page sur la nourriture */, cote: tardHero, coteClasse: 'avec-tard', alt: tr('Manger tard'), etiquette: tr('Après la soirée'), h1: tr('Où manger <em>après la boîte</em> ?'), p: esc(L.length ? trv(tr, 'Kebabs, pizzerias, snacks et boulangeries ouverts à 2 h, 3 h, 4 h ou 5 h du matin à Nice, Cannes, Antibes, Monaco, Toulon et dans le Var : {n} adresses, avec leurs horaires publiés.', { n: L.length }) : tr('Kebabs, pizzerias, snacks et boulangeries ouverts à 2 h, 3 h, 4 h ou 5 h du matin à Nice, Cannes, Antibes, Monaco, Toulon et dans le Var, avec leurs horaires publiés.')) })}
<section class="bloc-large tard-page" id="manger-tard">
<h2 class="vh">${esc(tr('Toutes les adresses pour manger tard'))}</h2>
<p class="liens-styles filtre-tard" role="group" aria-label="${esc(tr('Ouvert ce soir jusqu\'à'))}"><span class="filtre-titre">${esc(tr('Ouvert ce soir jusqu\'à'))}</span>${[[0, tr('Toutes')], [120, heureNuit(2, lang)], [180, heureNuit(3, lang)], [240, heureNuit(4, lang)], [300, heureNuit(5, lang, true)]].map(([h, x], i) => `<button type="button" class="puce${i ? '' : ' actif'}" aria-pressed="${!i}" data-jusqua="${h}">${esc(x)}</button>`).join('')}</p>
<p class="liens-styles filtre-villes"><button type="button" class="puce actif" aria-pressed="true" data-ville="">${esc(tr('Partout'))}</button><button type="button" class="puce pres-moi" aria-pressed="false" data-pres>${ICO_INFO.lieu}${esc(tr('Près de moi'))}</button>${villes.map((v) => `<button type="button" class="puce" aria-pressed="false" data-ville="${esc(slug(v))}">${esc(villeLangue(v, t, lang))} <b>${nb(v)}</b></button>`).join('')}</p>
<p class="avert">${esc(tr("Horaires publiés (OpenStreetMap et fiches publiques), relevés chaque jour. Les horaires de nuit changent souvent (jours fériés, saison) : vérifie avant d'y aller."))}</p>
${L.length ? `<div class="fiches lieux-tard" data-grouper="1" data-par-ville="3" data-villes="4">${L.map((x, i) => carteTardive(x, tr, i, lang, `tard-${x.slug || slug(`${x.nom}-${x.ville || ''}`)}`, base)).join('')}</div><p class="vide" data-aucun-tard hidden>${esc(tr('Aucune adresse ne correspond ce soir : élargis l\'heure ou la ville.'))}</p>` : `<p class="vide">${esc(tr('La liste se remplit : Teufy relève chaque jour les horaires de nuit publiés sur OpenStreetMap.'))}</p>`}
<div class="signaler-adresse" id="signaler"><div><h3>${esc(tr('Un spot de nuit manque ?'))}</h3><p>${esc(tr('Kebab, snack, pizzeria, boulangerie qui ouvre en pleine nuit… Dis-nous où : on l\'ajoute quand ses horaires sont publiés par une source publique.'))}</p></div>
<form class="form-contact form-avantage" data-objet="${esc(tr('Adresse ouverte la nuit à ajouter'))}" data-bonjour="${esc(tr('Bonjour Teufy !'))}" data-ok-ig="${esc(tr('✓ Message copié. Colle-le dans la conversation Instagram qui vient de s\'ouvrir.'))}" data-ok-mail="${esc(tr('✓ Ton application e-mail s\'ouvre avec le message prêt à envoyer.'))}" data-manque="${esc(tr('Indique au moins le nom du lieu et ses horaires.'))}" novalidate>
  <label><span>${esc(tr('Nom du lieu'))}</span><input name="etab" required placeholder="${esc(tr('Ex. : Le Snack du Port'))}"></label>
  <label><span>${esc(tr('Ville'))}</span><input name="ville" autocomplete="address-level2"></label>
  <label class="large"><span>${esc(tr('Ouvert jusqu\'à quelle heure, quels jours ?'))}</span><input name="detail" required placeholder="${esc(tr('Ex. : jusqu\'à 4 h du jeudi au samedi'))}"></label>
  <label class="large"><span>${esc(tr('Adresse ou lien (Google Maps, Instagram du lieu…)'))}</span><input name="adresse"></label>
  <p class="envoyer"><a class="bouton" data-envoi="ig" href="https://ig.me/m/teufy_official" target="_blank" rel="noopener">${ICO_IG}<span>${esc(tr('Envoyer sur Instagram'))}</span></a>${T.email ? `<a class="bouton contour" data-envoi="mail" href="mailto:${esc(T.email)}">${esc(tr('Envoyer par e-mail'))}</a>` : ''}</p>
  <p class="retour-form" role="status" aria-live="polite" hidden></p>
</form></div>
<p class="cta"><a class="bouton contour" href="${base}${pre(lang)}after/">${esc(tr('Pas encore fatigué ? Les afters'))}</a><a class="bouton contour" href="${base}${pre(lang)}ce-soir/">${esc(tr('Où sortir ce soir'))}</a></p></section>
${blocFaq(tr('Manger tard : <em>les questions</em>'), faq)}`;
  return gabarit({ lang, t, titre: tr("Où manger après la boîte : ouvert à 2 h, 3 h, 5 h du matin à Nice, Cannes, Toulon · Teufy"), description: trv(tr, "Kebabs, pizzerias, snacks et boulangeries ouverts tard la nuit sur la Côte d'Azur et dans le Var ({n} adresses) : horaires publiés, ouvert ce soir jusqu'à quelle heure, itinéraire.", { n: L.length }), chemin, base, corps, compte, maj,
    ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [tr('Manger tard'), chemin]]), ldFaq(faq), { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: L.slice(0, 60).map((l, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': l.categorie === 'Boulangerie' ? 'Bakery' : l.categorie === 'Restaurant' ? 'Restaurant' : 'FastFoodRestaurant', name: l.nom, ...(l.adresse ? { address: l.adresse } : {}), ...(l.lat ? { geo: { '@type': 'GeoCoordinates', latitude: l.lat, longitude: l.lng } } : {}) } })) }] });
}
// Afters : soirées qui commencent quand les boîtes ferment (à partir de 4 h) ou qui se disent « after », et lieux dont les
// horaires publiés vont après 5 h (OpenStreetMap, fiches des clubs).
const estAfter = (s) => estAfterSoiree(s.nom, s.debut);
// Panel tour 22 (autres, jeunes : « Ouverts après 5 h » montrait Bull-Dog Pub « Ouvre ce soir à 23h », sans rien qui prouve
// l'après 5 h) : seulement les lieux dont une fermeture publiée est après 5 h (avant midi), et la carte l'écrit en clair (« Jusqu'à 6h
// d'après ses horaires publiés »). Rend l'heure de fermeture la plus tardive (« 06:00 ») ou ''.
export const fermetureApres5h = (l) => { const H = lireHoraires(l?.details?.horaires); return (H?.plages || []).map((p) => p.a).filter((a) => a > '05:00' && a < '12:00').sort().at(-1) || ''; };
const JUSQUA_PUBLIE = { fr: (h) => `Jusqu'à ${h} d'après ses horaires publiés`, en: (h) => `Until ${h} according to its published hours`, it: (h) => `Fino alle ${h} secondo gli orari pubblicati`, es: (h) => `Hasta las ${h} según su horario publicado`, zh: (h) => `公布的营业时间：至 ${h}`, ar: (h) => `حتى ${h} حسب مواعيده المنشورة` };
export const avecFermeture = (html, a, lang = 'fr') => { if (!a) return html; const [H, M] = a.split(':').map(Number);
  const h = lang === 'fr' ? `${H}h${M ? String(M).padStart(2, '0') : ''}` : lang === 'en' ? `${H}${M ? `:${String(M).padStart(2, '0')}` : ''} am` : `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`;
  return html.replace('<p class="lieu-statut" hidden></p>', `<p class="lieu-statut" hidden></p><p class="lieu-jusqua">${esc((JUSQUA_PUBLIE[lang] || JUSQUA_PUBLIE.fr)(h))}</p>`); };
// Panel tour 22 (jeunes, autres : 4 billets texte de L'Antre avant la 1re affiche de /after/) : la 1re carte d'une liste est une carte
// avec visuel dès que la liste en a une (elle passe en tête) ; les autres gardent leur ordre (dates).
export const visuelEnPremier = (l = []) => { const i = l.findIndex(aVisuel); return i > 0 ? [l[i], ...l.slice(0, i), ...l.slice(i + 1)] : l; }; // panel tour 19 (lot données) : src/qualite-soirees.mjs
function pageAfter({ lang, t, tr, base, compte, T, chemin, maj, soirees, lieux }) {
  const S = soirees.filter(estAfter);
  const clubs = (lieux || []).filter((l) => l.slug && fermetureApres5h(l));
  const osm = TARDIFS.filter((x) => x.type === 'after' && !clubs.some((c) => normLieu(c.nom) === normLieu(x.nom)));
  const ctx = { t, tr, base, lang };
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: S.filter((x) => x.affiche).map((x) => x.affiche), k: 5, alt: 'After', etiquette: tr('After'), h1: tr('Les <em>afters</em> de la Côte d\'Azur'), p: esc(tr("Quand les boîtes ferment, la nuit continue : soirées after à partir de 4 h du matin et lieux ouverts jusqu'au lever du soleil, à Nice, Cannes, Monaco et dans le Var.")) })}
<section class="bloc-large"><h2>${tr('Les soirées <em>after</em>')}</h2>${S.length ? `<div class="grille compacte after-liste">${ordreAfter(S).map((s, i) => /* panel tour 28 (jeunes : l'after du 1er janvier passait avant celui du 12 décembre) : ordre des dates ; les affiches sont en vedette dans l'en-tête */ carte(s, { t, base, lang, compacte: true, prioritaire: i === 0 })).join('')}</div>` : `<p class="vide">${esc(tr("Pas de soirée after annoncée pour l'instant : elles apparaissent ici dès qu'une billetterie les publie."))}</p>`}</section>
${clubs.length ? `<section class="bloc-large"><h2>${tr('Ouverts <em>après 5 h</em>')}</h2><p class="avert">${esc(tr('Horaires relevés sur les sources officielles des lieux : vérifie sur leur Instagram avant d\'y aller.'))}</p><div class="fiches" data-grouper="1" data-ouverts-seuls="1">${clubs.map((l, i) => avecFermeture(carteLieu(l, ctx, i), fermetureApres5h(l), lang)).join('')}</div></section>` : ''}
${osm.length ? `<section class="bloc-large"><h2>${tr('Autres adresses <em>jusqu\'au matin</em>')}</h2><div class="fiches lieux-tard" data-grouper="1">${osm.map((x, i) => carteTardive(x, tr, i, lang)).join('')}</div></section>` : ''}
<section class="bloc-large"><p class="cta"><a class="bouton" href="${base}${pre(lang)}manger-tard/">${esc(tr('Une faim de 5 h du matin ? Où manger'))}</a><a class="bouton contour" href="${base}${pre(lang)}ce-soir/">${esc(tr('Où sortir ce soir'))}</a></p></section>`;
  return gabarit({ lang, t, titre: tr("After à Nice, Cannes, Monaco : soirées after et lieux ouverts jusqu'au matin · Teufy"), description: tr("Les afters de la Côte d'Azur et du Var : soirées qui commencent quand les boîtes ferment et lieux ouverts après 5 h du matin, avec horaires et billets."), chemin, base, corps, compte, maj,
    ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], ['After', chemin]]), ...jsonld(S, lang)] });
}
// Avantages Teufy : codes promo et offres des partenaires (entrée offerte, réduction…, jamais d'alcool), réservés aux lecteurs.
// Source : config.json (codes_promo, avantages) ; une offre expirée disparaît d'elle-même.
// Page d'un code promo (13/11, directeur : « quand on clique sur l'offre de 20 %, pourquoi ça n'affiche pas les soirées
// comme pour le Barathym ? ») : toutes les soirées où le code marche, avec affiches, et le code à copier en haut.
function pageCode({ lang, t, tr, base, compte, T, chemin, maj, code, soirees }) {
  const nom = code.partenaire_nom || `@${code.partenaire}`;
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: soirees.filter((x) => x.affiche).map((x) => x.affiche), k: 5, alt: nom, etiquette: tr('Code promo Teufy'), h1: `${esc(code.remise)} <em>${esc(tr('avec Teufy'))}</em>`, p: esc(tr(code.description || '')) })}
<section class="bloc-large"><p class="code-ligne code-grand"><b>${esc(code.remise)}</b><button type="button" class="code" data-copier="${esc(code.code)}">${esc(code.code)} <span>${esc(t.copier)}</span></button></p>${code.conditions ? `<p class="petit">${esc(tr('Conditions'))} : ${esc(tr(code.conditions))}${code.jusqu_au ? `${esc(VIRG(lang))}${esc(tr("jusqu'au"))} ${esc(paris(`${code.jusqu_au}T12:00:00Z`, { day: 'numeric', month: 'long', year: 'numeric' }, t.locale))}` : ''}</p>` : ''}</section>
<section class="bloc-large"><h2>${pl(soirees.length, tr('soirée'), lang)} <em>${esc(tr('où le code marche'))}</em></h2><div class="grille">${soirees.map((x) => carte(x, { t, base, lang })).join('')}</div></section>
<section class="bloc-large"><p class="cta"><a class="bouton contour" href="${base}${pre(lang)}avantages/">${esc(tr('Tous les avantages Teufy'))}</a>${code.partenaire ? `<a class="bouton contour" href="https://www.instagram.com/${esc(code.partenaire)}/" target="_blank" rel="noopener">Instagram ${esc(nom)}</a>` : ''}</p></section>`;
  return gabarit({ lang, t, titre: tr(`Code promo ${code.code} : ${code.remise} sur les soirées ${nom} · Teufy`), description: trv(tr, `${code.remise} avec le code ${code.code} sur {n} soirées ${nom}. ${code.description || ''}`, { n: soirees.length }), chemin, base, corps, compte, maj, ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [tr('Avantages'), 'avantages/'], [code.code, chemin]])] });
}

export const AV_PEU_UN = "1 offre en ce moment, réservée aux lecteurs de Teufy : il suffit de montrer Teufy sur place. Proposer un avantage est un choix libre de chaque partenaire, la liste s'allonge au fil de leurs offres.";
export const AV_PEU_PLURIEL = "{n} offres en ce moment, réservées aux lecteurs de Teufy : il suffit de montrer Teufy sur place. Proposer un avantage est un choix libre de chaque partenaire, la liste s'allonge au fil de leurs offres.";
function pageAvantages({ lang, t, tr, base, compte, T, chemin, maj, now, lieux, soirees }) {
  // Refonte 13/11/2026 (directeur : « la page ne donne pas envie, mets les logos, l'adresse, mets en avant les partenaires
  // et leurs soirées ») : une carte par partenaire, photo et logo, adresse, ouvert ce soir, prochaines soirées.
  const offres = avantagesAffichables(T.avantages, now.getTime()); // contrôle terrain 09/12 : jamais d'offre d'alcool
  const lieuDe = (insta, nom) => (lieux || []).find((l) => (insta && l.instagram === insta) || (normLieu(nom || '') && normLieu(l.nom) === normLieu(nom || '')));
  const img = (f) => (existsSync(path.join(ROOT, f)) ? f : '');
  const couvDe = (insta) => insta && !photoLieuRefusee(`site/lieux/${insta}-couv.jpg`) ? img(`site/lieux/${insta}-couv-800.webp`) : ''; // panel tour 26 : jamais une photo refusée (alcool, vieille affiche)
  const quand = (x) => `${paris(nuit(x.debut), { weekday: 'short', day: 'numeric', month: 'short' }, t.locale)}${avecHeure(x, t)}`;
  const carteOffre = ({ cle, type, titre, description, conditions, jusqu, partenaire, insta, ville, code, remise, liste }) => {
    const L = lieuDe(insta, partenaire);
    const sxAff = (liste || []).find((x) => x.affiche);
    // Organisateur (code promo) : l'affiche d'une soirée où le code marche, plus parlante que sa dernière publication.
    const couv = code && sxAff ? sxAff.affiche.replace(/\.jpg$/, '-800.webp') : couvDe(insta || L?.instagram), logo = L?.photo || img(`site/lieux/${insta}-176.webp`);
    const H = horairesSoir(L);
    const adresse = L?.adresse || '';
    const sx = (liste || (L ? (soirees || []).filter((x) => (L.soirees || []).includes(x.id)) : [])).slice(0, 4);
    return `<article class="fiche-lieu avantage-carte" id="${esc(slug(cle))}"${H ? ` data-horaires="${esc(JSON.stringify(H.plages))}"` : ''}>
  <div class="av-bandeau">${couv && existsSync(path.join(ROOT, couv)) ? `<img src="${base}${esc(couv)}" alt="" width="800" height="533" loading="lazy" decoding="async">` : ''}${logo ? `<img class="av-logo" src="${base}${esc(logo)}" alt="${esc(partenaire)}" width="88" height="88" loading="lazy">` : ''}<span class="av-type">${esc(tr(type))}</span></div>
  <div class="fiche-corps">
    <p class="av-offre">${esc(tr(titre))}</p>
    <h3>${L?.slug ? `<a href="${base}${pre(lang)}clubs-bars/${esc(L.slug)}/">${esc(partenaire)}</a>` : code && liste?.length ? `<a href="${base}${pre(lang)}avantages/${esc(slug(code))}/">${esc(partenaire)}</a>` : esc(partenaire)}</h3>
    <p class="genre">${esc(tr(L ? ({ club: 'Boîte de nuit', bar: 'Bar', pub: 'Pub', rooftop: 'Rooftop', 'bar-a-cocktails': 'Bar à cocktails', 'beach-club': 'Beach club' }[L.type] || 'Lieu') : 'Organisateur'))}${ville || L?.ville ? `${esc(VIRG(lang))}${esc(ville || L.ville)}` : ''}</p>
    ${H ? '<p class="lieu-statut" hidden></p>' : ''}
    ${code ? `<p class="code-ligne"><b dir="ltr">${esc(remise)}</b><button type="button" class="code" data-copier="${esc(code)}">${esc(code)} <span>${esc(t.copier)}</span></button></p>` : ''}
    ${adresse ? `<p class="av-adresse">${ICO_INFO.lieu}${esc(adresse)}</p>` : ''}
    ${sx.length ? `<div class="av-soirees"><p class="pied-titre">${esc(tr(code ? 'Soirées où le code marche' : 'Ses prochaines soirées'))}</p><ul>${sx.map((x) => `<li data-debut="${esc(debutLd(x.debut))}"${finAffichage(x) ? ` data-fin="${new Date(finAffichage(x)).toISOString()}"` : '' /* contrôle terrain du 19/12/2026 (D-11) : cachée une fois finie (site/app.js) */}><a href="${base}${pre(lang)}soiree/${esc(x.id)}/"><b>${esc(x.nom)}</b><small>${esc(quand(x))}</small></a></li>`).join('')}</ul></div>` : ''}
    ${(() => { /* Contrôle terrain 09/12 (Le Barathym : « 7 jours sur 7 » mais horaires publiés du lundi au vendredi) : la contradiction est dite, rien n'est corrigé au hasard. */
      const manq = joursContredits({ conditions, description }, H?.plages); if (!manq.length) return '';
      const nomJ = (j) => paris(`2026-11-${String(15 + j).padStart(2, '0')}T12:00:00Z`, { weekday: 'long' }, t.locale);
      return `<p class="petit av-alerte">${esc(trv(tr, 'Attention : ses horaires publiés ne mentionnent pas {jours}. Vérifie auprès du lieu avant d\'y aller.', { jours: manq.map(nomJ).join(', ') }))}</p>`; })()}
    <p class="petit av-conditions">${conditions ? `${esc(tr('Conditions'))} : ${esc(tr(conditions))}` : ''}${jusqu ? `${conditions ? esc(VIRG(lang)) : ''}${esc(tr("jusqu'au"))} ${esc(paris(`${jusqu}T12:00:00Z`, { day: 'numeric', month: 'long', year: 'numeric' }, t.locale))}` : ''}</p>
    <p class="fiche-liens">${adresse ? `<a class="bouton petit" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent([partenaire, adresse].join(', '))}" target="_blank" rel="noopener">${esc(tr('Itinéraire'))}</a>` : ''}${L?.slug ? `<a class="bouton petit contour" href="${base}${pre(lang)}clubs-bars/${esc(L.slug)}/">${esc(tr('Voir le lieu'))}</a>` : ''}${code && liste?.length ? `<a class="bouton petit" href="${base}${pre(lang)}avantages/${esc(slug(code))}/">${esc(liste.length === 1 && t.js?.voirN1 ? t.js.voirN1 : trv(tr, 'Voir les {n} soirées', { n: liste.length }))}</a>` : ''}${insta ? `<a class="bouton petit contour" href="https://www.instagram.com/${esc(insta)}/" target="_blank" rel="noopener">Instagram</a>` : ''}<button type="button" class="bouton petit contour partager" data-url="${URL_SITE}${pre(lang)}${code && liste?.length ? `avantages/${esc(slug(code))}/` : `avantages/#${esc(slug(cle))}`}" data-titre="${esc(`${tr(titre)} · ${partenaire}`)}">${esc(t.partager || 'Partager')}</button></p>
  </div></article>`;
  };
  const cartes = [
    ...offres.map((a) => carteOffre({ cle: `av-${a.partenaire_nom}`, type: a.type || 'Avantage', titre: a.titre, description: a.description, conditions: a.conditions, jusqu: a.jusqu_au, partenaire: a.partenaire_nom, insta: a.instagram, ville: a.ville })),
    ...CODES.map((c) => carteOffre({ cle: `code-${c.code}`, type: 'Code promo', titre: c.description, description: '', conditions: c.conditions, jusqu: c.jusqu_au, partenaire: c.partenaire_nom || `@${c.partenaire}`, insta: c.partenaire, code: c.code, remise: c.remise,
      liste: (soirees || []).filter((x) => promoDe(x) === c) })),
  ];
  const n = cartes.length;
  // Panel tour 29 (organisateurs : « 1 offre en ce moment » sous « 200+ partenaires », la page paraît vide) : avec peu d'offres,
  // on dit honnêtement que proposer un avantage est un choix libre de chaque partenaire, et une carte « Ton lieu ici » invite à
  // proposer le sien. Aucune offre inventée.
  const peu = n > 0 && n < 3;
  const chapo = peu ? trv(tr, n > 1 ? AV_PEU_PLURIEL : AV_PEU_UN, { n }) : `${n ? trv(tr, n > 1 ? '{n} offres en ce moment : ' : '1 offre en ce moment : ', { n }) : ''}${tr("codes promo, entrées gratuites… Réservés aux lecteurs de Teufy chez nos partenaires de la Côte d'Azur et du Var. Il suffit de montrer Teufy sur place.")}`;
  const carteTonLieu = peu ? `<article class="fiche-lieu avantage-carte av-ton-lieu"><div class="fiche-corps"><p class="av-offre">${esc(tr('Ton lieu ici'))}</p><h3>${esc(tr('Propose ton avantage'))}</h3><p>${esc(tr("Bar, club, activité : propose une offre aux lecteurs de Teufy. C'est gratuit."))}</p><p class="fiche-liens"><a class="bouton petit" href="${base}${pre(lang)}partenaires/#avantage">${esc(tr('Proposer un avantage'))}</a></p></div></article>` : '';
  // Panel tour 30 (organisateurs : affiches du haut sans rapport avec l'offre) : en tête, seulement les affiches des soirées où un
  // code de la page marche ; sinon aucune image (jamais les affiches d'autres soirées pour remplir).
  const affichesOffres = (soirees || []).filter((x) => x.affiche && CODES.some((c) => promoDe(x) === c)).map((x) => x.affiche);
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: affichesOffres, seules: true, alt: tr('Avantages'), etiquette: tr('Avantages Teufy'), h1: tr('Les <em>avantages</em> Teufy'), p: esc(chapo) })}
<section class="bloc-large" id="liste-avantages"><h2 class="vh">${esc(tr('Avantages Teufy'))}</h2>${n ? `<ol class="av-mode"><li><b>1</b>${esc(tr('Choisis ton avantage'))}</li><li><b>2</b>${esc(tr('Montre cette page ou notre Instagram sur place (ou colle le code)'))}</li><li><b>3</b>${esc(tr('Profite, c\'est offert par le partenaire'))}</li></ol><div class="fiches avantages-grille">${cartes.join('')}${carteTonLieu}</div>` : `<p class="vide">${esc(tr('Les premiers avantages arrivent : les établissements partenaires sont en train de créer leurs offres. Reviens vite, ou suis @teufy_official pour être prévenu.'))}</p>`}</section>
<section class="bloc-large"><h2>${tr('Tu as un bar, un club, une <em>activité</em> ?')}</h2><p class="grand-texte">${esc(tr("Propose un avantage aux lecteurs de Teufy : c'est gratuit, on le met en avant ici et dans nos stories."))}</p><p class="cta"><a class="bouton" href="${base}${pre(lang)}partenaires/#avantage">${esc(tr('Proposer un avantage'))}</a><a class="bouton contour" href="${base}${pre(lang)}partenaires/#tarifs">${esc(tr('Voir les formules'))}</a></p></section>`;
  return gabarit({ lang, t, titre: tr('Avantages Teufy : codes promo et offres des bars et clubs de la Côte d\'Azur'), description: tr("Codes promo et entrées gratuites réservés aux lecteurs de Teufy dans les bars, clubs et activités de la Côte d'Azur et du Var."), chemin, base, corps, compte, maj, ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [tr('Avantages'), chemin]])] });
}
// Formulaire « Propose ton avantage » (page Partenaires) : prépare un message structuré (Instagram ou e-mail).
const blocAvantage = ({ tr, handle, email }) => { const ig = `https://ig.me/m/${esc(handle)}`; const champ = (n, l, extra = '') => `<label${/detail|conditions/.test(n) ? ' class="large"' : ''}><span>${esc(tr(l))}</span>${extra || `<input name="${n}"${n === 'etab' ? ' required' : ''}>`}</label>`;
  return `<section class="bloc-large contact-pro" id="avantage"><h2>${tr('Propose ton <em>avantage</em>')}</h2><p class="intro">${esc(tr("L'entrée gratuite avant minuit, un code promo, une partie offerte… (jamais d'alcool offert). C'est gratuit : on le met en avant sur la page Avantages et dans nos stories. 1 minute, promis."))}</p>
  <form class="form-contact form-avantage" data-objet="${esc(tr('Avantage Teufy'))}" data-bonjour="${esc(tr('Bonjour Teufy !'))}" data-ok-ig="${esc(tr('✓ Message copié. Colle-le dans la conversation Instagram qui vient de s\'ouvrir.'))}" data-ok-mail="${esc(tr('✓ Ton application e-mail s\'ouvre avec le message prêt à envoyer.'))}" data-manque="${esc(tr("Indique au moins le nom de l'établissement et l'avantage."))}" novalidate>
    ${champ('etab', "Nom de l'établissement")}${champ('insta', 'Compte Instagram', '<input name="insta" dir="ltr" placeholder="@" autocomplete="off" autocapitalize="off">')}${champ('ville', 'Ville')}
    ${champ('type', "Type d'avantage", `<select name="type">${['Entrée offerte', 'Code promo', 'Réduction', 'Partie / activité offerte', 'Boisson sans alcool offerte', 'Autre'] /* contrôle terrain 09/12 : plus de « Verre offert » (aucun alcool mis en avant) */.map((x) => `<option>${esc(tr(x))}</option>`).join('')}</select>`)}
    ${champ('detail', "L'avantage en une phrase", `<textarea name="detail" rows="2" required placeholder="${esc(tr('Ex. : entrée offerte avant minuit sur présentation de Teufy'))}"></textarea>`)}
    ${champ('conditions', 'Conditions (jours, horaires, limites)', '<input name="conditions">')}${champ('fin', "Valable jusqu'au", '<input name="fin" type="date">')}
    ${champ('contact', 'Ton e-mail ou téléphone pro', '<input name="contact" autocomplete="email">')}
    ${champ('formule', 'Formule souhaitée', `<select name="formule">${['Gratuit (juste l\'avantage)', 'Visibilité', 'Premium', 'Je veux en parler'].map((x) => `<option>${esc(tr(x))}</option>`).join('')}</select>`)}
    <p class="envoyer"><a class="bouton" data-envoi="ig" href="${ig}" target="_blank" rel="noopener">${ICO_IG}<span>${esc(tr('Envoyer sur Instagram'))}</span></a>${email ? `<a class="bouton contour" data-envoi="mail" href="mailto:${esc(email)}">${esc(tr('Envoyer par e-mail'))}</a>` : ''}</p>
    <p class="retour-form" role="status" aria-live="polite" hidden></p>
  </form></section>`; };
// Page « Ce soir » (08/12/2026, panel tour 3 : page trop lourde) : restos et adresses de nuit limités à quelques-uns par ville
// (ceux qui ferment le plus tard d'abord) ; la liste complète des adresses de nuit reste sur sa page.
// Panel tour 16 (/ce-soir/ : 645 Ko de HTML) : adresses pour manger tard limitées à 3 par ville (liste complète sur /manger-tard/,
// bouton en bas du bloc) ; les restos du soir n'ont pas d'autre page, ils restent à 6.
const MAX_TARD = { 'resto-soir': 6, 'manger-tard': 3 };
const PAGE_TARD = { 'manger-tard': 'manger-tard/', after: 'after/' };
const fermeTard = (x) => Math.max(0, ...Object.values(x.fermetures || {}).map(Number).filter(Number.isFinite));
export function parVille(liste, max) {
  if (!max) return liste;
  const n = {};
  return [...liste].sort((a, b) => fermeTard(b) - fermeTard(a)).filter((x) => { const v = x.ville || ''; n[v] = (n[v] || 0) + 1; return n[v] <= max; });
}
// 09/12/2026 (panel tour 10 : « D'après leurs horaires publiés… » et « Ouverts après 2 h… » restaient en français sur les 5
// langues, jusque dans le JSON-LD, quand la phrase du jour n'était pas encore traduite en cache) : les questions et réponses
// de la FAQ de /ce-soir/ sont construites depuis un modèle de phrase fixe par langue (aucune IA, jamais de français ailleurs).
const plusN = (n) => (n > 5 ? '…' : '');
export const FAQ_SOIR = {
  fr: {
    q1: (v) => `On fait quoi ce soir à ${v} ?`,
    a1: (v, n, l) => `Ce soir à ${v}, Teufy recense ${pl(n, 'soirée')} : ${l}${plusN(n)}. Horaires, prix et billets sur la page Ce soir, avec les boîtes et bars ouverts.`,
    a1v: (v) => `Ce soir, pas de soirée annoncée à ${v} sur les billetteries : les boîtes et bars ouverts ce soir sont listés sur la page Ce soir, et l'agenda montre les prochaines dates.`,
    q2: (v) => `Quelle boîte de nuit est ouverte ce soir à ${v} ?`,
    a2: (v, l) => `D'après leurs horaires publiés, ouvertes ce soir à ${v} : ${l}. Vérifie sur leur Instagram avant d'y aller.`,
    a2v: (v, l) => `Les boîtes de nuit de ${v} (${l}) n'ont pas d'horaires publiés pour ce soir : leurs soirées sont annoncées sur leur Instagram et dans l'agenda Teufy.`,
    q3: (v) => `On mange où après la boîte à ${v} ?`,
    a3: (v, l) => `Ouverts après 2 h du matin à ${v}, d'après leurs horaires publiés : ${l}. Toutes les adresses de nuit sont sur la page « Manger tard ».`,
  },
  en: {
    q1: (v) => `What's on tonight in ${v}?`,
    a1: (v, n, l) => `Tonight in ${v}, Teufy lists ${n > 1 ? `${n} parties` : '1 party'}: ${l}${plusN(n)}. Times, prices and tickets are on the Tonight page, with the clubs and bars that are open.`,
    a1v: (v) => `No party announced on the ticketing sites in ${v} tonight: the clubs and bars open tonight are listed on the Tonight page, and the calendar shows the next dates.`,
    q2: (v) => `Which nightclub is open tonight in ${v}?`,
    a2: (v, l) => `According to their posted hours, open tonight in ${v}: ${l}. Check their Instagram before you go.`,
    a2v: (v, l) => `The nightclubs in ${v} (${l}) have no posted hours for tonight: their parties are announced on their Instagram and in the Teufy calendar.`,
    q3: (v) => `Where to eat after the club in ${v}?`,
    a3: (v, l) => `Open after 2 am in ${v}, according to their posted hours: ${l}. All the late-night spots are on the "Late-night food" page.`,
  },
  it: {
    q1: (v) => `Cosa si fa stasera a ${v}?`,
    a1: (v, n, l) => `Stasera a ${v}, Teufy elenca ${n > 1 ? `${n} serate` : '1 serata'}: ${l}${plusN(n)}. Orari, prezzi e biglietti nella pagina Stasera, con i locali e i bar aperti.`,
    a1v: (v) => `Stasera nessuna serata annunciata a ${v} sulle biglietterie: i locali e i bar aperti stasera sono nella pagina Stasera, e l'agenda mostra le prossime date.`,
    q2: (v) => `Quale discoteca è aperta stasera a ${v}?`,
    a2: (v, l) => `Secondo gli orari pubblicati, aperte stasera a ${v}: ${l}. Controlla il loro Instagram prima di andarci.`,
    a2v: (v, l) => `Le discoteche di ${v} (${l}) non hanno orari pubblicati per stasera: le loro serate sono annunciate sul loro Instagram e nell'agenda di Teufy.`,
    q3: (v) => `Dove mangiare dopo la discoteca a ${v}?`,
    a3: (v, l) => `Aperti dopo le 2 di notte a ${v}, secondo gli orari pubblicati: ${l}. Tutti gli indirizzi notturni sono nella pagina « Mangiare di notte ».`,
  },
  es: {
    q1: (v) => `¿Qué hacer esta noche en ${v}?`,
    a1: (v, n, l) => `Esta noche en ${v}, Teufy recoge ${n > 1 ? `${n} fiestas` : '1 fiesta'}: ${l}${plusN(n)}. Horarios, precios y entradas en la página Esta noche, con las discotecas y bares abiertos.`,
    a1v: (v) => `Esta noche no hay fiesta anunciada en ${v} en las ticketeras: las discotecas y bares abiertos esta noche están en la página Esta noche, y la agenda muestra las próximas fechas.`,
    q2: (v) => `¿Qué discoteca abre esta noche en ${v}?`,
    a2: (v, l) => `Según sus horarios publicados, abiertas esta noche en ${v}: ${l}. Comprueba su Instagram antes de ir.`,
    a2v: (v, l) => `Las discotecas de ${v} (${l}) no tienen horario publicado para esta noche: sus fiestas se anuncian en su Instagram y en la agenda de Teufy.`,
    q3: (v) => `¿Dónde comer después de la discoteca en ${v}?`,
    a3: (v, l) => `Abiertos después de las 2 de la madrugada en ${v}, según sus horarios publicados: ${l}. Todas las direcciones nocturnas están en la página « Comer de madrugada ».`,
  },
  zh: {
    q1: (v) => `今晚在${v}做什么？`,
    a1: (v, n, l) => `今晚在${v}，Teufy 收录了 ${n} 场派对：${l}${plusN(n)}。时间、价格和购票信息见“今晚”页面，还有正在营业的夜店和酒吧。`,
    a1v: (v) => `今晚${v}的票务网站上没有公布派对：今晚营业的夜店和酒吧列在“今晚”页面，活动日历显示接下来的日期。`,
    q2: (v) => `今晚${v}哪家夜店营业？`,
    a2: (v, l) => `根据其公布的营业时间，今晚${v}营业的有：${l}。出发前请先看看他们的 Instagram。`,
    a2v: (v, l) => `${v}的夜店（${l}）没有公布今晚的营业时间：他们的派对会在其 Instagram 和 Teufy 活动日历上公布。`,
    q3: (v) => `在${v}，夜店散场后去哪吃？`,
    a3: (v, l) => `根据公布的营业时间，${v}凌晨 2 点后仍营业的有：${l}。所有深夜餐饮地址见“深夜美食”页面。`,
  },
  ar: {
    q1: (v) => `ماذا نفعل الليلة في ${v}؟`,
    a1: (v, n, l) => `الليلة في ${v}، يُدرج Teufy ${n > 1 ? `${n} حفلات` : 'حفلة واحدة'}: ${l}${plusN(n)}. المواعيد والأسعار والتذاكر في صفحة «الليلة»، مع النوادي والبارات المفتوحة.`,
    a1v: (v) => `لا توجد حفلة معلنة الليلة في ${v} على مواقع التذاكر: النوادي والبارات المفتوحة الليلة مدرجة في صفحة «الليلة»، ويعرض جدول الحفلات المواعيد القادمة.`,
    q2: (v) => `أي ملهى ليلي مفتوح الليلة في ${v}؟`,
    a2: (v, l) => `حسب مواعيدها المنشورة، المفتوحة الليلة في ${v}: ${l}. تحقّق من حسابها على Instagram قبل الذهاب.`,
    a2v: (v, l) => `الملاهي الليلية في ${v} (${l}) لم تنشر مواعيدها لهذه الليلة: تُعلَن حفلاتها على حسابها في Instagram وفي جدول Teufy.`,
    q3: (v) => `أين نأكل بعد السهرة في ${v}؟`,
    a3: (v, l) => `مفتوحة بعد الساعة 2 فجرًا في ${v}، حسب مواعيدها المنشورة: ${l}. كل عناوين الأكل الليلي في صفحة «أكل في آخر الليل».`,
  },
};

// Panel tour 20 (curieux, autres : /ce-soir/ faisait 27 000 px sur téléphone, 37 lieux ouverts d'un bloc) : les 8 premiers lieux
// ouverts (rangés par ville, les ouverts d'abord), puis « Voir les N autres lieux ». Sans JavaScript, tous les lieux restent affichés.
// Même règle pour « Un resto avant de sortir », « Manger après » et « Afters » de la page (97 adresses d'un bloc : 41 000 px).
export const MAX_LIEUX_CE_SOIR = 8;
// Panel tour 22 (jeunes : /ce-soir/ 5 531 éléments, interactif à 2,1 s en 4G lente) : les rubriques du bas (resto, manger tard,
// afters) ne sont calculées par le navigateur qu'à l'approche de l'écran (content-visibility) ; leur contenu reste dans le HTML.
export const RENDU_DIFFERE = 'content-visibility:auto;contain-intrinsic-size:auto 900px';
function pageCeSoir({ lang, t, tr, base, compte, T, chemin, maj, soirees, lieux, now }) {
  const jour = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
  const auj = jour(new Date(now - 6 * 3600e3)), demain = jour(new Date(+now + 18 * 3600e3)); // terrain 16/12 : Date + nombre collait du texte (« demain » = aujourd'hui)
  const soir = soirees.filter((s) => (s.jour === auj || s.jour === demain) && duSoir(s)).sort((a, b) => a.debut.localeCompare(b.debut));
  const L = lieuxNuit(lieux);
  // 08/12/2026 (panel tour 3 : page de 25 800 px et 11 190 éléments, « 34 ouverts sur 165 ») : la liste ne garde que les lieux
  // dont on peut dire s'ils sont ouverts ce soir (horaires publiés, ou soirée annoncée) ; les autres sont sur /clubs-bars/.
  const Lc = L.filter((l) => horairesSoir(l)?.plages?.length || l.soirs?.length);
  const villes = [...new Set(Lc.map((l) => l.ville).filter(Boolean))].sort((a, b) => Lc.filter((l) => l.ville === b).length - Lc.filter((l) => l.ville === a).length);
  const ctx = { t, tr, base, lang, leger: true }; // panel tour 23 : cartes de lieu sans « Infos pratiques » (page plus légère)
  // « Je cherche… » (13/11/2026, directeur : choisir soirée, boîte, bar, resto, manger après, after, et la ville).
  // Terrain 23/12 (D-08 : 27 adresses sur 38, choisies à la construction sans l'heure, contre 18 ouvertes sur /manger-tard/) :
  // toutes les adresses pour manger tard, comme /manger-tard/ ; le navigateur en montre 8 (ouvertes d'abord), puis « Voir les N autres ».
  const T_ = (type) => parVille(TARDIFS.filter((x) => x.type === type), type === 'manger-tard' ? 0 : MAX_TARD[type]);
  const nbClubs = Lc.filter(EST_CLUB).length;
  const afterLieux = lieuxAfterCeSoir(L, now);
  const PRIO = ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Juan-les-Pins', 'Toulon', 'Saint-Tropez', 'Menton'];
  const TARD = ['resto-soir', 'manger-tard', 'after'].flatMap(T_);
  const toutesVilles = [...new Set([...Lc.map((l) => l.ville), ...TARD.map((x) => x.ville)].filter(Boolean))].sort((a, b) => ((PRIO.indexOf(a) + 1 || 99) - (PRIO.indexOf(b) + 1 || 99)) || [...Lc, ...TARD].filter((x) => x.ville === b).length - [...Lc, ...TARD].filter((x) => x.ville === a).length);
  const cleSoiree = (v) => { const k = sansAccent(v).replace(/[^a-z]/g, ''); return ['nice', 'cannes', 'monaco', 'antibes'].find((x) => k.startsWith(x)) || (/juan/.test(k) ? 'antibes' : /montecarlo|beausoleil/.test(k) ? 'monaco' : VILLES_VAR_SLUGS.includes(slug(v)) ? 'var' : 'autres'); };
  const RUB = [['soirees', tr('Soirées'), soir.length], ['clubs', tr('Boîtes de nuit'), nbClubs], ['bars', tr('Bars'), Lc.length - nbClubs], ['resto-soir', tr('Restos du soir'), T_('resto-soir').length], ['manger-tard', tr('Manger après'), T_('manger-tard').length], ['after', tr('Afters'), T_('after').length + afterLieux.length]].filter((r) => r[2]);
  const hub = `<nav class="je-cherche" aria-label="${esc(tr('Je cherche'))}"><p class="jc-titre">${esc(tr('Je cherche'))}</p>
<p class="liens-styles jc-rubriques"><button type="button" class="puce actif" aria-pressed="true" data-rubrique="">${esc(tr('Tout'))}</button>${RUB.map(([k, nom, n]) => `<button type="button" class="puce" aria-pressed="false" data-rubrique="${k}" data-nom="${esc(nom)}">${esc(nom)} <b class="jc-n">${n}</b></button>`).join('')}</p>
<p class="liens-styles jc-villes" role="group" aria-label="${esc(tr('Où ?'))}"><span class="jc-ou">${esc(tr('Où ?'))}</span><button type="button" class="puce actif" aria-pressed="true" data-jc-ville="" data-soirees="">${esc(tr('Partout'))}</button><button type="button" class="puce pres-moi" aria-pressed="false" data-pres>${ICO_INFO.lieu}${esc(tr('Près de moi'))}</button>${toutesVilles.map((v, k) => `<button type="button" class="puce${k >= 8 ? ' jc-plus' : ''}" aria-pressed="false" data-jc-ville="${esc(slug(v))}" data-soirees="${esc(cleSoiree(v))}">${esc(villeLangue(v, t, lang))} <small>${[...Lc, ...TARD].filter((x) => x.ville === v).length}</small></button>`).join('')}${toutesVilles.length > 8 ? `<button type="button" class="puce contour jc-voir-plus">+ ${toutesVilles.length - 8} ${esc(tr('villes'))}</button>` : ''}</p></nav>`;
  // 08/12/2026 (panel tour 2) : le collage du haut montrait des affiches qui n'étaient pas de ce soir (demain, Nouvel An). Il
  // montre les affiches des soirées de ce soir ; sinon les logos des lieux ouverts ce soir (horaires publiés) ; sinon une photo.
  const jsemH = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short' }).format(new Date(now - 6 * 3600e3))];
  const affSoir = soir.filter((x) => x.jour === auj && x.affiche).map((x) => x.affiche);
  if (affSoir.length >= 3) FIN_AFFICHE = new Map(soir.filter((x) => x.jour === auj && x.affiche).map((x) => [x.affiche, finAffichage(x) ?? Date.parse(x.debut) + 6 * 3600e3]).filter(([, f]) => Number.isFinite(f)).map(([a, f]) => [a, new Date(f).toISOString()]));
  const logosSoir = L.filter((l) => l.photo && (horairesSoir(l)?.plages || []).some((p) => p.j.includes(jsemH))).map((l) => l.photo);
  // Panel tour 15 (jeunes : /ce-soir/ s'ouvrait sur une rangée de logos ronds de bars) : sans 3 affiches ce soir, les affiches des
  // prochaines soirées (comme /after/) ; les logos seulement s'il n'y a pas 3 vraies affiches à venir.
  // Panel tour 18 (jeunes, curieux, concurrents, 2 tours de suite : un mercredi sans soirée, Brodinski, Honey Saturday et Pony Pony en
  // éventail sous « Où sortir ce soir ? », sans date : on croyait que c'était ce soir) : sans 3 affiches de ce soir, l'en-tête montre
  // les prochaines soirées sous le titre visible « Prochaines soirées », chacune avec son nom, sa date et sa ville.
  const prochSoir = affSoir.length >= 3 ? '' : blocProchainesHero(soirees, { t, tr, base, lang, now: new Date(now) });
  const visuelSoir = affSoir.length >= 3 ? { photo: null, images: affSoir, seules: true } : prochSoir ? { photo: null, cote: prochSoir, coteClasse: 'avec-prochaines hero-soir-proch' } : logosSoir.length >= 3 ? { photo: null, logos: logosSoir } : { photo: 'danse' };
  const corps = `${heroCourt({ partage: t.partager, base, ...visuelSoir, alt: tr('Ce soir'), k: 7, etiquette: tr('Ce soir'), h1: tr('Où sortir <em>ce soir</em> ?'), p: esc(tr("Les soirées de ce soir et les boîtes et bars ouverts en ce moment sur la Côte d'Azur et dans le Var.")) })}
${hub}
<section class="bloc-large ce-soir-page" id="soirees-ce-soir" data-rubrique="soirees"><h2>${tr('Les soirées de <em>ce soir</em>')}</h2>
<div class="grille ce-soir-liste compacte">${visuelEnTeteParJour(soir).map((s, i) => carte(s, { t, base, lang, prioritaire: i === 0, compacte: true })).join('')}</div>
<div id="sugg-source" hidden>${visuelEnTeteParJour(soirees.filter((s) => s.jour > auj && duSoir(s) && Date.parse(`${s.jour}T12:00:00Z`) - now < 8 * 864e5).slice(0, 12)).map((s) => carte(s, { t, base, lang, compacte: true })).join('')}</div>
<p class="vide" data-soir-ville-vide hidden data-annuaire="${esc([...new Set(L.filter((l) => !Lc.includes(l) && l.ville).map((l) => slug(l.ville)))].join(' ')) /* contrôle terrain du 19/12/2026 (D-05, Hyères : « pas encore de lieu de nuit recensé » alors que 4 lieux y sont recensés sans horaires confirmés) */}" data-sans-horaires="${esc(tr(' : des boîtes et bars y sont recensés, mais leurs horaires ne sont pas confirmés (voir Clubs et bars).'))}" data-sans-lieux="${esc(tr(' : pas encore de lieu de nuit recensé ici, choisis une ville voisine.'))}" data-sans-ouverts="${esc(tr(' : aucune boîte ni aucun bar ouvert ici ce soir, choisis une ville voisine.'))}">${esc(tr('Ce soir, aucune soirée annoncée à'))} <b></b><span class="suite">${esc(tr(' : les boîtes et bars ouverts sont juste en dessous, ou choisis une ville voisine.'))}</span></p>
<p class="vide" data-aucune-soiree hidden>${esc(tr("Pas de soirée annoncée ce soir pour l'instant : regarde les lieux ouverts juste en dessous, ou l'agenda des prochains jours."))} <a href="${base}${pre(lang)}#agenda">${esc(t.toutes)}</a></p></section>
<section class="bloc-large" id="lieux-ouverts" data-rubrique="clubs bars"><h2>${tr('Boîtes de nuit et bars <em>ouverts ce soir</em>')} <span class="compte-ce-soir"><b data-compte-ouverts="lieux-ce-soir">·</b> <span data-accord-ouverts data-un="${esc(({ fr: 'ouvert sur', it: 'aperto su', es: 'abierto de' })[lang] || '')}">${esc(({ fr: 'ouverts sur', en: 'open of', it: 'aperti su', es: 'abiertos de', zh: '营业 / 共', ar: 'مفتوحة من' })[lang] || 'ouverts sur')}</span> <span data-compte-total="lieux-ce-soir">${Lc.length}</span> ${esc(t.horairesVerifies)}</span></h2>
<p class="avert">${esc(tr("Horaires relevés sur les sources officielles des lieux (site, Instagram, fiche Google). Ils peuvent changer, surtout les jours fériés : en cas de doute, vérifie sur leur Instagram avant d'y aller."))}</p>
${filtreTypes(L, tr)}
<p class="liens-styles filtre-villes"><button type="button" class="puce actif" aria-pressed="true" data-ville="">${esc(tr('Partout'))}</button><button type="button" class="puce pres-moi" aria-pressed="false" data-pres>${ICO_INFO.lieu}${esc(tr('Près de moi'))}</button>${villes.map((v) => `<button type="button" class="puce" aria-pressed="false" data-ville="${esc(slug(v))}">${esc(villeLangue(v, t, lang))}</button>`).join('')}</p>
<div class="fiches lieux-ce-soir" id="lieux-ce-soir" data-replier="1" data-grouper="1" data-max="${MAX_LIEUX_CE_SOIR}">${Lc.map((l, i) => carteLieu(l, ctx, i)).join('')}</div>
${L.length > Lc.length ? `<p class="cta"><a class="bouton contour" href="${base}${pre(lang)}clubs-bars/">${esc(t.tousLieux(L.length))} →</a></p>` : ''}
<p class="cta"><button type="button" class="bouton contour voir-fermes" hidden>${esc(({ fr: 'Voir les lieux fermés ou aux horaires non confirmés', en: 'See closed places and unconfirmed hours', it: 'Vedi i locali chiusi o con orari non confermati', es: 'Ver los locales cerrados o con horario sin confirmar', zh: '查看已关闭或营业时间未确认的场所', ar: 'عرض الأماكن المغلقة أو غير المؤكدة المواعيد' })[lang] || 'Voir les lieux fermés')} (<span></span>)</button></p></section>
${[['resto-soir', tr('Un resto <em>avant de sortir</em> ?'), tr("Pour bien commencer la soirée ou pour un date : ces restos servent encore à 23 h. Réserve, puis enchaîne.")], ['manger-tard', tr('3 h du mat, <em>t\'as faim</em> ?'), tr("La boîte ferme, l'estomac crie : kebabs, pizzas, snacks et boulangeries encore ouverts après 2 h, triés par ville, les ouverts en premier.")], ['after', tr('Pas fatigué ? <em>Les afters</em>'), tr("La nuit n'est pas finie : les lieux et soirées qui continuent quand les boîtes ferment.")]].map(([type, h, p]) => { const l = T_(type), total = TARDIFS.filter((x) => x.type === type).length; const clubsTard = type === 'after' ? afterLieux : []; return l.length || clubsTard.length ? `<section class="bloc-large" id="${type}" data-rubrique="${type}" style="${RENDU_DIFFERE}"><h2>${h}</h2><p class="avert">${esc(p)} ${esc(tr("Vérifie toujours avant d'y aller : les horaires de nuit changent souvent."))}</p><div class="fiches lieux-tard" data-grouper="1" data-max="${MAX_LIEUX_CE_SOIR}">${clubsTard.map((x, i) => carteLieu(x, ctx, i).replace(' id="', ' id="tard-')).join('')}${l.map((x, i) => carteTardive(x, tr, i, lang)).join('')}</div>${PAGE_TARD[type] && (total > l.length || type === 'manger-tard') ? `<p class="cta"><a class="bouton contour" href="${base}${pre(lang)}${PAGE_TARD[type]}">${esc(t.voirAdresses(total))} →</a></p>` : ''}</section>` : ''; }).join('\n')}`;
  // Les questions qu'on pose à Google ou à ChatGPT (« on fait quoi ce soir à Cannes ? », « quelle boîte est ouverte ? »,
  // « on mange où après la boîte ? ») : réponses réelles, ville par ville, tirées des données du jour (13/11/2026).
  const jsem = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short' }).format(new Date(now - 6 * 3600e3))];
  const ouvertCeSoir = (l) => (horairesSoir(l)?.plages || []).some((p) => p.j.includes(jsem));
  const liste = (a) => a.slice(0, 5).join(', ');
  const F = FAQ_SOIR[lang] || FAQ_SOIR.fr;
  const faqSoir = PRIO.slice(0, 6).flatMap((v) => {
    const sv = soir.filter((x) => x.jour === auj && (x.ville || '') === v).map((x) => x.nom), cv = L.filter((l) => l.ville === v && EST_CLUB(l)), ov = cv.filter(ouvertCeSoir).map((l) => l.nom), mv = TARDIFS.filter((x) => x.type === 'manger-tard' && x.ville === v).map((x) => x.nom);
    return [
      [F.q1(v), sv.length ? F.a1(v, sv.length, liste(sv)) : F.a1v(v)],
      ...(cv.length ? [[F.q2(v), ov.length ? F.a2(v, liste(ov)) : F.a2v(v, liste(cv.map((l) => l.nom)))]] : []),
      ...(mv.length ? [[F.q3(v), F.a3(v, liste(mv))]] : []),
    ];
  });
  const corpsFaq = `${corps}\n${blocFaq(tr('Ce soir : <em>vos questions</em>'), faqSoir)}`;
  return gabarit({ lang, t, titre: tr("Où sortir ce soir sur la Côte d'Azur : soirées et boîtes ouvertes · Teufy"), description: tr("On fait quoi ce soir ? Toutes les soirées de ce soir à Nice, Cannes, Monaco, Antibes et dans le Var, les boîtes de nuit et bars ouverts maintenant, où manger après la boîte, près de toi."), chemin, base, corps: corpsFaq, compte, maj,
    ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [tr('Ce soir'), chemin]]), ...(soir.length ? [ldListe(soir, lang)] : []), ldFaq(faqSoir)] });
}

// Panel tour 22 (jeunes, curieux : /clubs-bars/ 28 700 px et 5 300 éléments sur téléphone) : au premier rendu, les villes dont
// les cartes affichées (6 par ville au plus) font les 24 premiers lieux ; les autres villes restent dans le HTML (référencement),
// repliées dans un <details> « Voir les N autres villes » qui s'ouvre sur place, sans recharger. Un lien #v-ville l'ouvre (app.js).
export const LIEUX_PREMIER_RENDU = 24;
export const villesPremierRendu = (villes = [], { max = LIEUX_PREMIER_RENDU, parVille = 6 } = {}) => {
  const tete = []; let n = 0;
  for (const [v, k] of villes) { if (n >= max && tete.length) break; tete.push(v); n += Math.min(k, parVille); }
  return [tete, villes.map(([v]) => v).slice(tete.length)];
};
const AUTRES_VILLES = { fr: (v, l) => `Voir les ${v} autres villes (${l} lieux)`, en: (v, l) => `See the ${v} other towns (${l} venues)`, it: (v, l) => `Vedi le altre ${v} città (${l} locali)`, es: (v, l) => `Ver las otras ${v} ciudades (${l} locales)`, zh: (v, l) => `查看其他 ${v} 个城市（${l} 个场所）`, ar: (v, l) => `عرض المدن الـ${v} الأخرى (${l} مكانًا)` };
export const voirAutresVilles = (lang, v, l) => (AUTRES_VILLES[lang] || AUTRES_VILLES.fr)(v, l);
function pageLieux({ lang, t, tr, base, compte, T, chemin, maj, lieux: tousLieux }) {
  const ctx = { t, tr, base, lang }, lieux = lieuxNuit(tousLieux);
  const top = (lieux || []).filter((l) => l.score > 0).sort((a, b) => b.score - a.score).slice(0, 6);
  const parVille = {};
  for (const l of lieux || []) (parVille[l.ville || tr('Autres')] ||= []).push(l);
  const PRIO_V = ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Juan-les-Pins', 'Toulon', 'Saint-Tropez', 'Menton'];
  const villes = Object.keys(parVille).sort((a, b) => ((PRIO_V.indexOf(a) + 1 || 99) - (PRIO_V.indexOf(b) + 1 || 99)) || parVille[b].length - parVille[a].length);
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, logos: (lieux || []).filter((l) => l.photo).sort((a, b) => (b.score || 0) - (a.score || 0)).map((l) => l.photo), alt: t.lieuxNav, k: 3, etiquette: t.lieuxNav, h1: tr("Les clubs et bars de la <em>Côte d'Azur</em> et du Var"), p: esc(tr("Boîtes de nuit, bars, rooftops et beach clubs de la Côte d'Azur, de Monaco et du Var, avec les plus actifs sur Instagram ces trois dernières semaines.")) })}
${top.length ? `<section class="bloc-large reveal"><h2>${tr('Tendance du <em>moment</em>')}</h2><p class="avert">${esc(tr("Classement calculé chaque jour à partir de données réelles : likes et commentaires sur les publications Instagram des 3 dernières semaines, rapportés au nombre d'abonnés. Être partenaire de Teufy ne donne aucun bonus."))}</p><div class="fiches fiches-tendance">${top.map((l, i) => carteLieu(l, ctx, i, true)).join('')}</div></section>` : ''}
<section class="bloc-large reveal">${filtreTypes(lieux || [], tr)}<p class="liens-styles villes-lieux">${villes.map((v) => `<a class="puce" href="#v-${slug(v)}">${esc(villeLangue(v, null, lang))} · ${parVille[v].length}</a>`).join('')}</p>${noteBadgePartenaire(lieux, tr)}</section>
${(() => { const sec = (v) => `<section class="bloc-large reveal" id="v-${slug(v)}"><h2>${esc(villeLangue(v, null, lang))}</h2><div class="fiches" data-max="6">${parVille[v].map((l, i) => carteLieu(l, ctx, i)).join('')}</div></section>`;
  const [tete, suite] = villesPremierRendu(villes.map((v) => [v, parVille[v].length]));
  return `${tete.map(sec).join('\n')}${suite.length ? `\n<details class="villes-suite"><summary class="bouton contour">${esc(voirAutresVilles(lang, suite.length, suite.reduce((n, v) => n + parVille[v].length, 0)))}</summary>${suite.map(sec).join('\n')}</details>` : ''}`; })()}
${(lieux || []).length ? '' : `<section class="bloc-large"><p class="vide">${esc(tr("L'annuaire se remplit : Teufy recense les clubs et bars de la Côte d'Azur et du Var."))}</p></section>`}`;
  return gabarit({ lang, t, titre: tr("Clubs et bars de la Côte d'Azur et du Var · Teufy"), description: tr("Toutes les boîtes de nuit, bars, rooftops et beach clubs de Nice, Cannes, Antibes, Monaco, Toulon et Saint-Tropez, avec leurs prochaines soirées."), chemin, base, corps, compte, maj,
    ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [t.lieuxNav, chemin]]), { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: (lieux || []).slice(0, 100).map((l, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': l.type === 'club' ? 'NightClub' : 'BarOrPub', name: l.nom, ...(l.adresse || l.ville ? { address: { '@type': 'PostalAddress', streetAddress: l.adresse || undefined, addressLocality: l.ville || undefined } } : {}) } })) }] });
}

// Occitanie : toutes les soirées de la région, par jour, avec un filtre par ville (site seulement).
// Nombre de soirées par ville (boutons des pages France / Occitanie, menu « Villes »), renseigné à la construction.
const NB_VILLES = { france: {}, occitanie: {}, cote: 0, franceTotal: 0, occitanieTotal: 0 };
const nbPuce = (n) => (n ? ` <span class="nb-puce">${n}</span>` : '');
// Panel tour 22 (concurrents : /occitanie/montpellier/ indexable avec 1 soirée) : une page de ville d'Occitanie avec moins de 3
// soirées est une page mince : consultable, mais noindex et hors du plan du site (comme les pages de ville « France »).
export const SEUIL_VILLE_INDEX = 3;
export const villeOccitanieIndexee = (cleVille, n) => !cleVille || n >= SEUIL_VILLE_INDEX;
function pageOccitanie({ lang, t, tr, base, compte, T, chemin, maj, soirees, cleVille }) {
  const villes = [...new Set(soirees.map((s) => s.filtreVille))];
  const nomVille = cleVille ? (VILLES_OCCITANIE.find((v) => slug(v) === cleVille) || soirees[0]?.ville || cleVille) : '';
  const tous = cleVille ? null : villes;
  const titre = cleVille ? tr(`Soirées à ${nomVille} : l'agenda`) : tr('Soirées en Occitanie : tout l\'agenda');
  const parJour = new Map();
  for (const s of soirees) { if (!parJour.has(s.jour)) parJour.set(s.jour, []); parJour.get(s.jour).push(s); }
  const jourTitre = (iso) => { const x = paris(Date.parse(`${iso}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long' }, t.locale); return x.charAt(0).toUpperCase() + x.slice(1); };
  const puces = VILLES_OCCITANIE.filter((v) => (tous || villes).includes(slug(v))).map((v) => `<a class="puce${slug(v) === cleVille ? ' actif' : ''}" href="${base}${pre(lang)}occitanie/${slug(v)}/">${esc(v)}${nbPuce(NB_VILLES.occitanie[slug(v)])}</a>`).join('');
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: soirees.filter((x) => x.affiche).map((x) => x.affiche), alt: titre, k: 5, etiquette: 'Occitanie', h1: cleVille ? tr(`Les soirées à <em>${nomVille}</em>`) : tr('Toutes les soirées d\'<em>Occitanie</em>'), p: esc(cleVille ? tr(`Les soirées à venir à ${nomVille}, avec le lien de leur billetterie.`) : tr("Teufy, c'est d'abord la Côte d'Azur. Pour quand tu bouges : Montpellier, Toulouse, Nîmes, Perpignan, Sète, Béziers… les soirées d'Occitanie au même endroit, avec le lien de leur billetterie.")) })}
<section class="bloc-large reveal"><p class="liens-styles">${cleVille ? `<a class="puce" href="${base}${pre(lang)}occitanie/">${esc(tr('Toute l\'Occitanie'))}</a>` : ''}${puces}<a class="puce" href="${base}${pre(lang)}#agenda">${esc(tr("Côte d'Azur et Var"))}${nbPuce(NB_VILLES.cote)}</a></p>
${soirees.length ? [...parJour].map(([j, l]) => `<h2 class="jour-titre">${esc(jourTitre(j))} <small>${l.length}</small></h2><div class="grille">${l.map((s) => carte(s, { t, base, lang })).join('')}</div>`).join('\n') : `<p class="vide">${esc(tr('Les soirées d\'Occitanie arrivent : la recherche tourne chaque jour.'))}</p>`}</section>`;
  return gabarit({ lang, t, signatureRegion: false /* Occitanie : pas la phrase « Côte d'Azur et Var » */, titre: `${titre} · Teufy`, description: couper(cleVille ? trv(tr, soirees.length === 1 ? `Toutes les soirées à ${nomVille} : 1 soirée à venir avec date, lieu, prix et billetterie.` : `Toutes les soirées à ${nomVille} : {n} soirées à venir avec date, lieu, prix et billetterie.`, { n: soirees.length }) : trv(tr, soirees.length === 1 ? "Toutes les soirées d'Occitanie : 1 soirée à venir à Montpellier, Toulouse, Nîmes, Perpignan, Sète, Béziers et dans toute la région." : "Toutes les soirées d'Occitanie : {n} soirées à venir à Montpellier, Toulouse, Nîmes, Perpignan, Sète, Béziers et dans toute la région.", { n: soirees.length }), 160), chemin, base, corps, compte, maj, indexer: villeOccitanieIndexee(cleVille, soirees.length), image: soirees.find((x) => x.affiche)?.affiche, ld: [...ldOrganisation(T, compte, t, lang), ...jsonld(soirees, lang)] });
}

// Grandes villes de France : rubrique séparée de l'agenda de la Côte d'Azur et du Var.
function pageFrance({ lang, t, tr, base, compte, T, chemin, maj, soirees, cleVille }) {
  const nomVille = cleVille ? (VILLES_FRANCE.find((v) => slug(v) === cleVille) || soirees[0]?.ville || cleVille) : '';
  const villes = [...new Set(soirees.map((s) => s.filtreVille))];
  const titre = cleVille ? tr(`Soirées à ${nomVille} : les plus attendues`) : tr('Soirées dans les grandes villes de France');
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: soirees.filter((x) => x.affiche).map((x) => x.affiche), alt: titre, k: 4, etiquette: tr('Ailleurs en France'), h1: cleVille ? tr(`Les soirées à <em>${nomVille}</em>`) : tr('Les soirées des <em>grandes villes</em> de France'), p: esc(tr("Teufy, c'est d'abord la Côte d'Azur et le Var. Ici, les soirées les plus attendues des grandes villes étudiantes, pour quand tu bouges.")) })}
<section class="bloc-large reveal"><p class="liens-styles">${cleVille ? `<a class="puce" href="${base}${pre(lang)}france/">${esc(tr('Toutes les villes'))}</a>` : ''}${VILLES_FRANCE.filter((v) => villes.includes(slug(v))).map((v) => `<a class="puce${slug(v) === cleVille ? ' actif' : ''}" href="${base}${pre(lang)}france/${slug(v)}/">${esc(v)}${nbPuce(NB_VILLES.france[slug(v)])}</a>`).join('')}<a class="puce" href="${base}${pre(lang)}#agenda">${esc(tr("Côte d'Azur et Var"))}${nbPuce(NB_VILLES.cote)}</a></p>
${soirees.length ? `<h2>${tr('Les plus <em>attendues</em>')}</h2><div class="grille">${soirees.map((s) => carte(s, { t, base, lang })).join('')}</div>` : `<p class="vide">${esc(tr('Les soirées des grandes villes arrivent : la recherche tourne tous les deux jours.'))}</p>`}</section>`;
  return gabarit({ lang, t, signatureRegion: false /* reste de la France */, titre: `${titre} · Teufy`, description: cleVille ? trv(tr, soirees.length === 1 ? `Les soirées les plus attendues à ${nomVille} : 1 soirée à venir, avec date, lieu, prix et lien de billetterie, choisies par Teufy.` : `Les soirées les plus attendues à ${nomVille} : {n} soirées à venir, avec date, lieu, prix et lien de billetterie, choisies par Teufy.`, { n: soirees.length }) : tr("Les soirées les plus attendues à Paris, Lyon, Marseille, Toulouse, Bordeaux, Lille, Nantes, Montpellier, Strasbourg, Rennes, Grenoble et Aix-en-Provence."), chemin, base, corps, compte, maj, indexer: !cleVille, image: soirees.find((x) => x.affiche)?.affiche, ld: [...ldOrganisation(T, compte, t, lang), ...jsonld(soirees, lang)] });
}

// Pages « pros » : partenaires, ambassadeurs, BDE (texte français traduit par l'IA).
const cartesTexte = (l, tr) => `<div class="cartes-texte" tabindex="0">${l.map(([a, b], i) => `<article class="carte-texte" style="--i:${i}"><h3>${tr(a)}</h3><p>${tr(b)}</p></article>`).join('')}</div>`;
const etapes = (l, tr) => `<ol class="etapes">${l.map(([a, b], i) => `<li style="--i:${i}"><b>${i + 1}</b><div><h3>${tr(a)}</h3><p>${tr(b)}</p></div></li>`).join('')}</ol>`;
// Bloc « Passer à l'action » des pages pros : un vrai formulaire qui prépare le message (Instagram ou e-mail).
// Pas de serveur (GitHub Pages) : le message est copié puis la conversation Instagram s'ouvre, ou l'e-mail est pré-rempli.
const CONTACTS = {
  partenaire: ['Envoie ta soirée ou ton lieu', "Remplis ces quelques lignes : on prépare ton message, tu n'as plus qu'à l'envoyer. Réponse en général sous 24 h.", 'Ton lieu ou ta soirée, tes prochaines dates, ton lien de billetterie…', 'Demande de partenariat'],
  ambassadeur: ['Postule maintenant', "Deux minutes suffisent : on prépare ta candidature, tu n'as plus qu'à l'envoyer.", 'Ton âge, ton école ou ton travail, et en deux phrases pourquoi tu veux représenter Teufy…', 'Candidature ambassadeur'],
  bde: ['Parle-nous de ta soirée', "Quelques lignes suffisent : on prépare ton message, tu n'as plus qu'à l'envoyer.", 'Ton école ou association, la date, le type de soirée, le nombre de participants…', 'Soirée BDE / association'], // panel tour 29 : « tu » partout
};
// 08/12/2026 (panel tour 4, organisateurs) : le brouillon d'envoi de soirée n'avait que 4 champs (ni date, ni billetterie, ni
// affiche) : il demande maintenant la date, le lien de billetterie et l'affiche, repris ligne par ligne dans le message préparé
// (site/app.js, champs « .extra »). Toujours sans serveur : l'affiche se joint dans la conversation Instagram ou l'e-mail.
const soireeAEnvoyer = (tr) => `<label class="extra"><span>${esc(tr('Nom de la soirée'))}</span><input name="soiree"></label>
    <label class="extra"><span>${esc(tr('Date de la soirée'))}</span><input name="date" type="date" dir="ltr"></label>
    <label class="large extra"><span>${esc(tr('Lien de billetterie'))}</span><input name="billetterie" type="url" dir="ltr" inputmode="url" placeholder="https://" autocomplete="off"></label>
    <label class="large extra"><span>${esc(tr("Lien de l'affiche (Instagram, Drive…)"))}</span><input name="affiche" type="url" dir="ltr" inputmode="url" placeholder="https://" autocomplete="off"><small>${esc(tr("Pas de lien ? Joins l'affiche dans la conversation Instagram ou l'e-mail."))}</small></label>`;
// Panel tour 23 (organisateurs : « Corrige la fiche » : message obligatoire même pour signaler une date fausse) : un motif au choix ;
// dès qu'un motif est choisi, le message devient facultatif (site/app.js). Toujours sans serveur ni dépôt de fichier : l'affiche
// part en lien ou en pièce jointe dans la conversation Instagram ou l'e-mail (pas de stockage de fichiers sans serveur).
export const MOTIFS_CONTACT = {
  fr: ['Ta demande', 'Choisir (facultatif)', ['Ajouter ma soirée ou mon lieu', 'Corriger une fiche', "Corriger la date ou l'heure", 'Corriger le prix ou la billetterie', "Envoyer ou changer l'affiche", "Je suis l'organisateur", 'Soirée annulée ou reportée', 'Mettre en avant ma soirée ou mon lieu'], 'Indique ton nom, puis ta demande ou ton message.'],
  en: ['Your request', 'Choose (optional)', ['Add my party or venue', 'Correct a listing', 'Fix the date or time', 'Fix the price or ticket link', 'Send or change the poster', "I'm the organiser", 'Party cancelled or postponed', 'Promote my party or venue'], 'Enter your name, then your request or your message.'],
  it: ['La tua richiesta', 'Scegli (facoltativo)', ['Aggiungere la mia serata o il mio locale', 'Correggere una scheda', "Correggere la data o l'ora", 'Correggere il prezzo o il link dei biglietti', 'Inviare o cambiare la locandina', "Sono l'organizzatore", 'Serata annullata o rinviata', 'Mettere in evidenza la mia serata o il mio locale'], 'Indica il tuo nome, poi la tua richiesta o il tuo messaggio.'],
  es: ['Tu solicitud', 'Elegir (opcional)', ['Añadir mi fiesta o mi local', 'Corregir una ficha', 'Corregir la fecha o la hora', 'Corregir el precio o el enlace de entradas', 'Enviar o cambiar el cartel', 'Soy el organizador', 'Fiesta cancelada o aplazada', 'Destacar mi fiesta o mi local'], 'Indica tu nombre y luego tu solicitud o tu mensaje.'],
  zh: ['你的请求', '选择（可选）', ['添加我的派对或场所', '修改一场派对的信息', '更正日期或时间', '更正价格或购票链接', '发送或更换海报', '我是主办方', '派对取消或延期', '推广我的派对或场所'], '请填写你的名字，再选择请求或填写留言。'],
  ar: ['طلبك', 'اختر (اختياري)', ['إضافة حفلتي أو مكاني', 'تصحيح بطاقة', 'تصحيح التاريخ أو الوقت', 'تصحيح السعر أو رابط التذاكر', 'إرسال الملصق أو تغييره', 'أنا المنظم', 'حفلة ملغاة أو مؤجلة', 'الترويج لحفلتي أو مكاني'], 'اكتب اسمك، ثم طلبك أو رسالتك.'],
};
// Clé de chaque motif (même ordre que les libellés) : le lien d'une fiche présélectionne le motif par sa clé (?motif=fiche).
export const CLES_MOTIFS = ['ajout', 'fiche', 'date', 'prix', 'affiche', 'orga', 'annule', 'avant'];
// Panel tour 26 (organisateurs : « Corrige-la ou mets-la en avant » et ?motif=avant / premium / partenaire ne présélectionnaient
// rien ; « Indique ton nom » alors que le nom était rempli ; « Corriger une fiche » acceptait un message vide) : chaque erreur
// désigne le champ vide ; les motifs « Corriger… » demandent de dire quoi corriger (site/app.js : champManquant).
// Panel tour 27 (organisateurs : « Je suis l'organisateur » laissait partir un message vide) : ce motif demande aussi de dire ce
// que l'organisateur veut faire (MANQUE_ORGA : message et exemple propres à ce motif).
export const MOTIFS_A_PRECISER = ['fiche', 'date', 'prix', 'orga'];
export const MANQUE_ORGA = {
  fr: ['Dis-nous ce que tu veux faire pour ta soirée : écris-le dans le message.', 'Ex. : corriger le prix, changer l\'affiche, la mettre en avant'],
  en: ['Tell us what you want to do for your party: write it in the message.', 'E.g. fix the price, change the poster, promote it'],
  it: ['Dicci cosa vuoi fare per la tua serata: scrivilo nel messaggio.', 'Es.: correggere il prezzo, cambiare la locandina, metterla in evidenza'],
  es: ['Dinos qué quieres hacer con tu fiesta: escríbelo en el mensaje.', 'Ej.: corregir el precio, cambiar el cartel, destacarla'],
  zh: ['请告诉我们你想为你的派对做什么：写在留言里。', '例如：更正价格、更换海报、推广派对'],
  ar: ['أخبرنا بما تريد فعله لحفلتك: اكتبه في الرسالة.', 'مثال: تصحيح السعر، تغيير الملصق، الترويج لها'],
};
export const MANQUE_CONTACT = {
  fr: ['Indique ton nom ou celui de ton lieu.', 'Écris ton message ou choisis ta demande dans la liste.', "Dis-nous ce qu'il faut corriger : écris-le dans le message.", "Ex. : c'est 23h, pas 22h"],
  en: ['Enter your name or your venue\'s name.', 'Write your message or choose your request from the list.', 'Tell us what to correct: write it in the message.', 'E.g. it starts at 11 pm, not 10 pm'],
  it: ['Indica il tuo nome o quello del tuo locale.', 'Scrivi il messaggio o scegli la richiesta dalla lista.', 'Dicci cosa correggere: scrivilo nel messaggio.', 'Es.: inizia alle 23, non alle 22'],
  es: ['Indica tu nombre o el de tu local.', 'Escribe tu mensaje o elige tu solicitud en la lista.', 'Dinos qué hay que corregir: escríbelo en el mensaje.', 'Ej.: empieza a las 23 h, no a las 22 h'],
  zh: ['请填写你的名字或场所名称。', '请填写留言，或在列表中选择你的请求。', '请告诉我们需要更正什么：写在留言里。', '例如：是 23 点开始，不是 22 点'],
  ar: ['اكتب اسمك أو اسم مكانك.', 'اكتب رسالتك أو اختر طلبك من القائمة.', 'أخبرنا بما يجب تصحيحه: اكتبه في الرسالة.', 'مثال: تبدأ الساعة 23، وليس 22'],
};
// Contrôle terrain du 12/12/2026 (Ambassadeurs et BDE : « Indique au moins ton nom et ton message » avec le nom rempli) : le
// message désigne le champ vide, comme sur le formulaire Partenaires (nom de la personne, école ou association, message).
export const MANQUE_FORM = {
  fr: ['Indique ton prénom et ton nom.', 'Indique ton école ou ton association.', 'Écris ton message.'],
  en: ['Enter your first and last name.', 'Enter your school or association.', 'Write your message.'],
  it: ['Indica il tuo nome e cognome.', 'Indica la tua scuola o associazione.', 'Scrivi il tuo messaggio.'],
  es: ['Indica tu nombre y apellido.', 'Indica tu escuela o asociación.', 'Escribe tu mensaje.'],
  zh: ['请填写你的姓名。', '请填写你的学校或社团。', '请填写留言。'],
  ar: ['اكتب اسمك الأول واسم عائلتك.', 'اكتب اسم مدرستك أو جمعيتك.', 'اكتب رسالتك.'],
};
export const champMotif = (lang = 'fr') => { const [lab, vide, l] = MOTIFS_CONTACT[lang] || MOTIFS_CONTACT.fr;
  return `<label class="large extra motif"><span>${esc(lab)}</span><select name="motif"><option value="">${esc(vide)}</option>${l.map((x, i) => `<option data-cle="${CLES_MOTIFS[i]}">${esc(x)}</option>`).join('')}</select></label>`; };
const blocContact = ({ tr, handle, email, type, lang = 'fr' }) => { const [h, p, ph, objet] = CONTACTS[type]; const ig = `https://ig.me/m/${esc(handle)}`; return `<section class="bloc-large contact-pro" id="contact">
  <h2>${esc(tr(h))}</h2><p class="intro">${esc(tr(p))}</p>
  <form class="form-contact" data-objet="${esc(tr(objet))}" data-bonjour="${esc(tr('Bonjour Teufy !'))}" data-ok-ig="${esc(tr('✓ Message copié. Colle-le dans la conversation Instagram qui vient de s\'ouvrir.'))}" data-ok-mail="${esc(tr('✓ Ton application e-mail s\'ouvre avec le message prêt à envoyer.'))}" data-manque="${esc(type === 'partenaire' ? (MOTIFS_CONTACT[lang] || MOTIFS_CONTACT.fr)[3] : tr('Indique au moins ton nom et ton message.'))}"${type === 'partenaire' ? (() => { const M = MANQUE_CONTACT[lang] || MANQUE_CONTACT.fr; return ` data-manque-nom="${esc(M[0])}" data-manque-message="${esc(M[1])}" data-manque-correction="${esc(M[2])}" data-exemple="${esc(M[3])}" data-manque-orga="${esc((MANQUE_ORGA[lang] || MANQUE_ORGA.fr)[0])}" data-exemple-orga="${esc((MANQUE_ORGA[lang] || MANQUE_ORGA.fr)[1])}" data-a-preciser="${MOTIFS_A_PRECISER.join(' ')}"`; })() : (() => { const M = MANQUE_FORM[lang] || MANQUE_FORM.fr; return ` data-manque-nom="${esc(type === 'bde' ? M[1] : M[0])}" data-manque-message="${esc(M[2])}"`; })()} novalidate>
    <label class="large"><span>${esc(tr(type === 'ambassadeur' ? 'Ton prénom et ton nom' : type === 'bde' ? 'Ton école ou association' : 'Ton nom ou celui de ton lieu'))}</span><input name="nom" autocomplete="name" required></label>
    <label><span>${esc(tr('Ton compte Instagram'))}</span><input name="insta" dir="ltr" placeholder="@" autocomplete="off" autocapitalize="off"></label>
    <label><span>${esc(tr('Ville'))}</span><input name="ville" autocomplete="address-level2"></label>
    ${type === 'partenaire' ? `${champMotif(lang)}
    ${soireeAEnvoyer(tr)}` : ''}
    <label class="large"><span>${esc(tr('Ton message'))}</span><textarea name="message" rows="4" required placeholder="${esc(tr(ph))}"></textarea></label>
    <p class="envoyer"><a class="bouton" data-envoi="ig" href="${ig}" target="_blank" rel="noopener">${ICO_IG}<span>${esc(tr('Envoyer sur Instagram'))}</span></a>${email ? `<a class="bouton contour" data-envoi="mail" href="mailto:${esc(email)}">${esc(tr('Envoyer par e-mail'))}</a>` : ''}</p>
    <p class="retour-form" role="status" aria-live="polite" hidden></p>
  </form>
</section>`; };
// Tarifs des formules partenaires (config.site.tarifs) : bouton « Payer » si un lien de paiement est renseigné,
// sinon « Choisir cette formule » qui pré-remplit le formulaire de contact.
// 08/12/2026 (panel tour 2) : arrondi par défaut au millier, puis au dixième de l'unité compacte (14 393 → « 14 k »,
// « 1,4万 » en chinois et pas « 1万 ») : jamais gonflé.
export const abonnesCompact = (n, loc = 'fr-FR') => new Intl.NumberFormat(loc, { notation: 'compact', maximumFractionDigits: 1, roundingMode: 'trunc' }).format(Math.floor(n / 1000) * 1000);
// Panel tour 22 (organisateurs : « 14 k » sans date sur /partenaires/) : le chiffre d'abonnés porte le mois de son relevé
// (apprentissage.json, relevé quotidien de l'API ; publiable dans la source de vérité). Sans relevé daté : pas de chiffre.
export const moisDuReleve = (date, loc = 'fr-FR') => (/^\d{4}-\d{2}-\d{2}$/.test(date || '') ? new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)) : '');
// Panel tour 23 (organisateurs : « 14 k, décembre 2026 » alors que /presse/ dit « relevé du 9 décembre 2026 ») : même source, même
// précision : la date exacte du relevé (apprentissage.json). Sans relevé daté : pas de chiffre.
const RELEVE_DU = { fr: (d) => `relevé du ${d}`, en: (d) => `as of ${d}`, it: (d) => `dato del ${d}`, es: (d) => `dato del ${d}`, zh: (d) => `${d} 统计`, ar: (d) => `حتى ${d}` };
export const releveDu = (date, lang = 'fr', loc = 'fr-FR') => (/^\d{4}-\d{2}-\d{2}$/.test(date || '') ? (RELEVE_DU[lang] || RELEVE_DU.fr)(new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))) : '');
// Panel tour 27 (organisateurs, 13e tour : « bilan chiffré » promis sans dire sous quelle forme ni à quel rythme) : la carte
// Premium est suivie de la forme du bilan, sans aucun chiffre (ni promis ni d'exemple) : les trois mesures de la formule
// (config.json, source de vérité : portée, likes, enregistrements), pour chaque contenu publié pour le partenaire, chaque mois,
// tirées des statistiques Instagram du compte Teufy. Tableau modèle aux cases vides (« — »).
// Panel tour 28 (organisateurs : « ni quand, ni comment ») : le bilan dit QUAND il arrive (une fois par mois, pour les contenus du
// mois), sous quelle FORME (ce tableau, chiffres d'Instagram sans retouche) et par quel CANAL (e-mail ou message Instagram, les deux
// moyens de contact de Teufy). Aucune date fixe ni aucun chiffre promis. Sur téléphone il suit la carte Premium (avant Visibilité) ;
// le tableau se lit en fiches à 360 px (plus de « POR-TÉE » coupé : aucune césure dans les titres de colonnes).
// Panel tour 32 (organisateurs : tableau de tirets toujours déplié, seule « preuve » de la page et vide) : quand, forme et canal
// restent visibles ; le tableau modèle est replié dans « Voir le modèle du bilan ». Toujours aucun exemple ni chiffre (10/12).
export const BILAN_PREMIUM = {
  fr: { voir: 'Voir le modèle du bilan', h: 'Ton bilan Premium, concrètement', p: 'Pour chaque contenu publié pour toi sur le compte Teufy, les statistiques relevées sur Instagram, sans retouche :', quand: [['Quand', 'Chaque mois, pour les contenus publiés dans le mois.'], ['Sous quelle forme', 'Ce tableau, rempli avec les chiffres d\'Instagram.'], ['Par où', 'Par e-mail ou en message Instagram, au choix.']], cols: ['Contenu', 'Date', 'Portée', 'Likes', 'Enregistrements'], lignes: ['Post ou reel dédié', 'Stories dédiées'], note: 'Modèle de présentation, cases vides : aucun chiffre n\'est promis à l\'avance.' },
  en: { voir: 'See the report template', h: 'Your Premium report, in practice', p: 'For each piece of content published for you on the Teufy account, the statistics taken from Instagram, untouched:', quand: [['When', 'Once a month, for the content published that month.'], ['What it looks like', 'This table, filled in with the Instagram figures.'], ['How you get it', 'By email or Instagram message, your choice.']], cols: ['Content', 'Date', 'Reach', 'Likes', 'Saves'], lignes: ['Dedicated post or reel', 'Dedicated stories'], note: 'Layout template with empty cells: no figure is promised in advance.' },
  it: { voir: 'Vedi il modello del resoconto', h: 'Il tuo resoconto Premium, in concreto', p: 'Per ogni contenuto pubblicato per te sull\'account Teufy, le statistiche rilevate su Instagram, senza ritocchi:', quand: [['Quando', 'Una volta al mese, per i contenuti pubblicati nel mese.'], ['In che forma', 'Questa tabella, compilata con i dati di Instagram.'], ['Come lo ricevi', 'Via e-mail o messaggio Instagram, a tua scelta.']], cols: ['Contenuto', 'Data', 'Copertura', 'Mi piace', 'Salvataggi'], lignes: ['Post o reel dedicato', 'Storie dedicate'], note: 'Modello di presentazione, caselle vuote: nessuna cifra è promessa in anticipo.' },
  es: { voir: 'Ver el modelo del informe', h: 'Tu informe Premium, en concreto', p: 'Para cada contenido publicado para ti en la cuenta de Teufy, las estadísticas tomadas de Instagram, sin retoques:', quand: [['Cuándo', 'Una vez al mes, para los contenidos publicados ese mes.'], ['En qué forma', 'Esta tabla, rellenada con las cifras de Instagram.'], ['Cómo lo recibes', 'Por correo electrónico o mensaje de Instagram, como prefieras.']], cols: ['Contenido', 'Fecha', 'Alcance', 'Me gusta', 'Guardados'], lignes: ['Post o reel dedicado', 'Historias dedicadas'], note: 'Modelo de presentación con casillas vacías: no se promete ninguna cifra de antemano.' },
  zh: { voir: '查看报告模板', h: 'Premium 月度报告的具体内容', p: '针对在 Teufy 账号上为你发布的每条内容，提供 Instagram 上的原始统计数据，不做任何修改：', quand: [['什么时候', '每月一次，涵盖当月发布的内容。'], ['什么形式', '就是这张表，填入 Instagram 的数据。'], ['怎么收到', '通过电子邮件或 Instagram 私信，由你选择。']], cols: ['内容', '日期', '覆盖人数', '点赞', '收藏'], lignes: ['专属帖子或 Reel', '专属快拍'], note: '展示模板，格子为空：不预先承诺任何数字。' },
  ar: { voir: 'عرض نموذج التقرير', h: 'تقرير Premium بشكل ملموس', p: 'لكل محتوى يُنشر لك على حساب Teufy، الإحصاءات المأخوذة من إنستغرام كما هي دون تعديل:', quand: [['متى', 'مرة في الشهر، عن المحتوى المنشور خلال الشهر.'], ['بأي شكل', 'هذا الجدول، مملوءًا بأرقام إنستغرام.'], ['كيف يصلك', 'عبر البريد الإلكتروني أو رسالة على إنستغرام، حسب اختيارك.']], cols: ['المحتوى', 'التاريخ', 'الوصول', 'الإعجابات', 'الحفظ'], lignes: ['منشور أو ريل مخصص', 'قصص مخصصة'], note: 'نموذج عرض بخانات فارغة: لا نعد بأي رقم مسبقًا.' },
};
export const blocBilanPremium = (f, lang = 'fr') => {
  if (!f || !(f.points || []).some((x) => /bilan/i.test(x))) return '';
  const B = BILAN_PREMIUM[lang] || BILAN_PREMIUM.fr;
  return `<div class="bilan-premium" id="bilan"><h3>${esc(B.h)}</h3>
    <dl class="bilan-quand">${B.quand.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <details class="bilan-modele"><summary>${esc(B.voir)}</summary>
    <p>${esc(B.p)}</p>
    <div class="bilan-table"><table><thead><tr>${B.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${B.lignes.map((l) => `<tr><th scope="row">${esc(l)}</th>${B.cols.slice(1).map((c) => `<td data-label="${esc(c)}">…</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="bilan-note">${esc(B.note)}</p></details></div>`;
};
const blocTarifs = ({ tr, T, base, lang, t }) => {
  const C = T.tarifs; if (!C?.formules?.length) return '';
  const tva = Number(C.tva ?? 20), loc = t?.locale || 'fr-FR';
  const fmt = (n) => `${new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }).format(Math.round(n * 100) / 100)} €`;
  const per = { mois: tr('/ mois'), post: tr('le post'), story: tr('la story') };
  const F = (k) => C.formules.find((f) => f.cle === k);
  // Preuves : uniquement des chiffres publiables (source de vérité) : abonnés Instagram (14 k, publiable). La portée par post
  // (« ~1 000 personnes touchées ») est `publiable: false` : retirée le 08/12/2026 (panel critique).
  const A = lire(path.join(ROOT, 'apprentissage.json'), {});
  const abonnes = A.abonnes?.at(-1)?.n, moisAbonnes = releveDu(A.abonnes?.at(-1)?.date, lang, loc);
  // 08/12/2026 (panel tour 3 : 2 tuiles dans une grille de 3 colonnes laissaient un trou sur ordinateur) : « 200+ partenaires »,
  // affiché sur ordre du directeur, complète la rangée.
  const preuves = [abonnes && moisAbonnes && [abonnesCompact(abonnes, loc), `${tr('abonnés sur Instagram')} (${moisAbonnes})`], ['200+', t.preuvePartenaires], ['6', tr('langues sur le site')]].filter(Boolean);
  const bouton = (f, texte, cls = 'bouton') => (/^https:\/\//.test(f.paiement || '') ? `<a class="${cls}" href="${esc(f.paiement)}" target="_blank" rel="noopener">${esc(texte)}</a>` : `<a class="${cls}" href="#contact" data-formule="${esc(`${tr(f.nom)} (${fmt(f.prix)} ${tr('HT')}${per[f.periode] ? ` ${per[f.periode]}` : ''})`)}">${esc(texte)}</a>`);
  const abo = (f) => f && `<article class="abo${f.vedette ? ' vedette' : ''}">
    ${f.badge ? `<span class="abo-badge">${esc(tr(f.badge))}</span>` : ''}
    <h3>${esc(tr(f.nom))}</h3><p class="abo-accroche">${esc(tr(accrocheFormule(f)))}</p>
    <p class="abo-prix"><b>${esc(fmt(f.prix))}</b> <span>${esc(tr('HT'))} ${esc(per.mois)}</span></p>
    <p class="abo-jour">${esc(tr('soit'))} ${esc(fmt(f.prix / 30))} ${esc(tr('HT par jour'))}${tva ? `${esc(VIRG(lang))}${esc(fmt(f.prix * (1 + tva / 100)))} ${esc(tr('TTC'))} ${esc(per.mois)}` : ''}</p>
    <ul>${f.points.map((x) => `<li>${esc(tr(pointFormule(x)))}</li>`).join('')}</ul>
    ${bouton(f, `${tr(/^https:/.test(f.paiement || '') ? "S'abonner :" : 'Choisir')} ${tr(f.nom)}`, `bouton${f.vedette ? '' : ' contour'} abo-choisir`)}
  </article>`;
  const unite = (f) => f && `<article class="unite"><div><h4>${esc(tr(f.nom))}</h4><p>${esc(tr(accrocheFormule(f)))}</p></div><p class="unite-prix"><b>${esc(fmt(f.prix))}</b> <span>${esc(tr('HT'))}${tva ? `${esc(VIRG(lang))}${esc(fmt(f.prix * (1 + tva / 100)))} ${esc(tr('TTC'))}` : ''}</span></p>${bouton(f, tr('Commander'), 'bouton petit contour')}</article>`;
  const abos = C.formules.filter((f) => f.periode === 'mois'), unites = C.formules.filter((f) => f.prix && f.periode !== 'mois');
  return `<section class="bloc-large tarifs" id="tarifs">
  <h2>${tr('Nos <em>formules</em> et tarifs')}</h2>
  ${preuves.length ? `<ul class="tarifs-preuves" style="--n:${preuves.length === 4 ? 2 : Math.min(3, preuves.length)}">${preuves.map(([n, l]) => `<li><b>${esc(n)}</b><span>${esc(l)}</span></li>`).join('')}</ul>` : ''}
  <div class="abos">${abos.map(abo).join('')}${blocBilanPremium(F('premium'), lang) /* panel tour 28 : dans la grille, juste après Premium sur téléphone */}</div>
  ${unites.length ? `<h3 class="tarifs-sous">${esc(tr('Sans abonnement'))}</h3><div class="unites">${unites.map(unite).join('')}</div>` : ''}
  ${F('gratuit') ? `<p class="offre-gratuite">${esc(tr("Pas de budget ? L'ajout de ta soirée dans l'agenda du site reste gratuit."))} <a href="#contact">${esc(tr('Envoyer ma soirée'))}</a></p>` : ''}
  ${C.etapes?.length ? `<ol class="tarifs-etapes">${C.etapes.map((e, k) => `<li><b>${k + 1}</b><span>${esc(tr(e))}</span></li>`).join('')}</ol>` : ''}
  ${C.portail ? `<p class="tarifs-portail">${esc(tr('Déjà partenaire ?'))} <a href="${esc(C.portail)}" target="_blank" rel="noopener">${esc(tr('Gérer mon abonnement (résiliation, factures)'))}</a></p>` : ''}
  <p class="merci-paiement" hidden role="status">${esc(tr("Paiement reçu, merci ! Écris-nous ton nom d'établissement et tes dates juste en dessous : on te répond sous 24 h pour caler tes contenus."))}</p>
  <p class="tarifs-note">${tva ? `${esc(tr(`Prix hors taxes, TVA de ${tva} % en sus.`))} ` : ''}${esc(tr(C.mention || ''))} ${esc(tr('Les contenus payants sont signalés « partenariat rémunéré ». Aucune formule ne garantit un nombre de vues ou de ventes.'))} <a href="${base}${pre(lang)}cgv/">${esc(tr('Conditions de vente'))}</a></p>
</section>`;
};
const ctaForm = (tr, handle) => `<p class="cta"><a class="bouton" href="#contact">${esc(tr('Remplir le formulaire'))}</a><a class="bouton contour" href="https://ig.me/m/${esc(handle)}" target="_blank" rel="noopener">${ICO_IG}<span>${esc(tr('Écrire sur Instagram'))}</span></a></p>`;
const ctaIg = (handle, texte, email) => `<p class="cta"><a class="bouton" href="https://ig.me/m/${esc(handle)}" target="_blank" rel="noopener">${esc(texte)}</a>${email ? `<a class="bouton contour" href="mailto:${esc(email)}">${esc(email)}</a>` : ''}</p>`;

// FAQ de la page Partenaires : les prix du post et de la story viennent des formules affichées (config.json), jamais d'un texte figé.
export const faqPartenaire = (T = {}, tr = (x) => x, t = {}) => {
  const F = (k) => (T.tarifs?.formules || []).find((f) => f.cle === k && Number(f.prix) > 0);
  const eur = (n) => `${new Intl.NumberFormat(t.locale || 'fr-FR', { maximumFractionDigits: 2 }).format(n)} €`;
  return PARTENAIRE.faq.map(([q, r]) => {
    if (/\{post\}/.test(r)) return [tr(q), F('post') && F('story') ? trv(tr, r, { post: eur(F('post').prix), story: eur(F('story').prix) }) : tr(FAQ_PAYANT_SANS_PRIX)];
    return [tr(q), tr(r)];
  });
};
export const FAQ_PAYANT_SANS_PRIX = "L'ajout de ta soirée dans l'agenda est gratuit. Les formules payantes sont présentées plus haut ; reel ou campagne sur devis.";
function pagePartenaire({ lang, t, tr, base, compte, T, chemin, maj, partenaires }) {
  const C = PARTENAIRE, handle = compte.replace(/^@/, '');
  const faq = faqPartenaire(T, tr, t);
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, logos: (partenaires || []).filter((x) => x.fichier).slice(0, 12).map((x) => x.fichier), alt: t.partenaires, etiquette: tr(C.etiquette), h1: tr(C.h1), p: esc(tr(C.chapo)), actions: `<a class="bouton" href="#tarifs">${esc(tr('Voir les tarifs'))}</a><a class="bouton contour" href="#contact">${esc(tr('Envoyer ma soirée (gratuit)'))}</a>` })}
${blocTarifs({ tr, T, base, lang, t })}
${blocContact({ tr, handle, email: T.email, type: 'partenaire', lang }) /* panel tour 30 (organisateurs) : le formulaire « soirée » d'abord, celui de l'avantage ensuite */}
${blocAvantage({ tr, handle, email: T.email })}
${vitrine({ t, tr, base, partenaires, T })}
<section class="bloc-large reveal"><h2>${tr(C.pourquoiH2)}</h2>${cartesTexte(C.pourquoi, tr)}</section>
<section class="bloc-large reveal"><h2>${tr(C.offreH2)}</h2>${cartesTexte(C.offre, tr)}</section>
<section class="bloc-large reveal"><h2>${tr(C.pourQuiH2)}</h2><p class="liens-styles">${C.pourQui.map((x) => `<span class="puce">${esc(tr(x))}</span>`).join('')}</p>${ctaForm(tr, handle)}</section>
${blocFaq(t.faqH, faq)}`; // panel tour 29 : un seul « Comment ça marche » (les étapes des formules, plus haut)
  return gabarit({ lang, t, titre: tr(C.titre), description: tr(C.desc), chemin, base, corps, compte, maj, image: 'site/img/lasers.jpg', ld: [...ldOrganisation(T, compte, t, lang), ldFaq(faq), fil(lang, [['Teufy', ''], [t.partenaires, chemin]])] });
}
function pageAmbassadeur({ lang, t, tr, base, compte, T, chemin, maj, posts }) {
  const C = AMBASSADEUR, handle = compte.replace(/^@/, '');
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: (posts || []).map((x) => x.image), alt: t.ambassadeurs, k: 5, etiquette: tr(C.etiquette), h1: tr(C.h1), p: esc(tr(C.chapo)) })}
${blocContact({ tr, handle, email: T.email, type: 'ambassadeur', lang })}
<section class="bloc-large reveal"><h2>${tr(C.roleH2)}</h2>${cartesTexte(C.role, tr)}</section>
<section class="bloc-large reveal"><h2>${tr(C.avantagesH2)}</h2>${cartesTexte(C.avantages, tr)}</section>
<section class="bloc-large reveal"><h2>${tr(C.profilH2)}</h2><ul class="coches">${C.profil.map((x) => `<li>${esc(tr(x))}</li>`).join('')}</ul></section>
<section class="bloc-large reveal"><h2>${tr(C.candidatureH2)}</h2><p class="grand-texte">${esc(tr(C.candidature))}</p>${ctaForm(tr, handle)}</section>
`;
  return gabarit({ lang, t, titre: tr(C.titre), description: tr(C.desc), chemin, base, corps, compte, maj, image: 'site/img/danse.jpg', ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [t.ambassadeurs, chemin]])] });
}
function pageBde({ lang, t, tr, base, compte, T, chemin, soirees, maj, partenaires }) {
  const C = BDE, handle = compte.replace(/^@/, '');
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: soirees.filter((x) => x.affiche).map((x) => x.affiche), alt: t.bde, k: 6, etiquette: tr(C.etiquette), h1: tr(C.h1), p: esc(tr(C.chapo)) })}
${blocContact({ tr, handle, email: T.email, type: 'bde', lang })}
<section class="bloc-large reveal"><h2>${tr(C.offreH2)}</h2>${cartesTexte(C.offre, tr)}</section>
<section class="bloc-large reveal"><h2>${tr(C.etapesH2)}</h2>${etapes(C.etapes, tr)}${ctaForm(tr, handle)}</section>
${soirees.length ? `<section class="bloc-large reveal"><h2>${tr(C.soireesH2)}</h2><div class="grille">${soirees.map((s) => carte(s, { t, base, lang })).join('')}</div></section>` : ''}`;
  return gabarit({ lang, t, titre: tr(C.titre), description: tr(C.desc), chemin, base, corps, compte, maj, image: soirees.find((x) => x.affiche)?.affiche || 'site/img/selfie.jpg', ld: [...ldOrganisation(T, compte, t, lang), ...jsonld(soirees, lang), fil(lang, [['Teufy', ''], [t.bde, chemin]])] });
}
// FAQ générale + sources (FAQPage pour Google), avec un sommaire cliquable.
// Page « Bien sortir » (20/11/2026) : sécurité en soirée et arnaques aux billets. Uniquement des conseils généraux et des
// numéros officiels (aucune info inventée) ; traduite comme le reste du site.
const BIEN_SORTIR = {
  titre: 'Bien sortir : sécurité en soirée et billets sans arnaque · Teufy', h1: 'Bien sortir', etiquette: 'Sécurité',
  chapo: 'Les réflexes pour profiter de la nuit sans mauvaise surprise : rentrer, se protéger, appeler à l’aide, acheter ses billets sans se faire avoir.',
  desc: 'Conseils pour sortir en sécurité sur la Côte d’Azur : retour de soirée, verre surveillé, numéros d’urgence, revente de billets sans arnaque.',
  groupes: [
    ['Avant de sortir', [
      ['Partage ta soirée', 'Dis à un proche où tu vas et vers quelle heure tu comptes rentrer. Tu peux aussi partager ta position en direct depuis ton téléphone (Localiser sur iPhone, Partager ma position dans Google Maps).'],
      ['Prévois ton retour avant de partir', 'Regarde l’heure du dernier train ou bus, garde de quoi payer un taxi, et ne monte jamais dans une voiture conduite par quelqu’un qui a bu ou consommé.'],
      ['Batterie et numéro de secours', 'Charge ton téléphone avant de partir et garde sur toi un numéro de proche écrit sur papier, au cas où ta batterie lâche.'],
    ]],
    ['Pendant la soirée', [
      ['Ton verre, tu le gardes', 'Ne laisse jamais ton verre sans surveillance et n’accepte pas un verre dont tu n’as pas vu le service. Au moindre doute, ne le bois pas.'],
      ['Malaise soudain après un verre', 'Vertiges, somnolence ou trous de mémoire sans raison : préviens tout de suite le personnel ou la sécurité du lieu et appelle le 15. Certaines substances ne se détectent que quelques heures : fais-toi examiner rapidement.'],
      ['Harcèlement ou agression', 'Préviens la sécurité ou le personnel, puis appelle le 17 ou le 112. Si tu ne peux pas parler, envoie un SMS au 114.'],
      ['« Demande Angela »', 'Dans les bars et les clubs qui affichent ce dispositif, demander « Angela » au personnel signale discrètement que tu as besoin d’aide pour quitter une situation qui te met mal à l’aise.'],
    ]],
    ['Numéros utiles', [
      ['112', 'Numéro d’urgence européen, depuis n’importe quel téléphone.'],
      ['15 · 17 · 18', 'SAMU (urgence médicale), police, pompiers.'],
      ['114', 'Urgences par SMS, quand tu ne peux pas appeler ou parler.'],
      ['3919', 'Violences faites aux femmes : écoute gratuite et anonyme, jour et nuit.'],
      ['0 800 23 13 13', 'Drogues info service : écoute gratuite et anonyme.'],
    ]],
    ['Billets : ne te fais pas arnaquer', [
      ['Achète sur la billetterie officielle', 'Passe par le lien de l’organisateur (c’est celui que nous donnons sur chaque fiche soirée), jamais par un lien reçu en message.'],
      ['Revente : la voie officielle d’abord', 'Beaucoup de billetteries ont leur propre système de revente ou de liste d’attente : c’est la seule revente vraiment sûre.'],
      ['Les signes d’une arnaque', 'Prix très bas pour une soirée complète, vendeur pressé, paiement « entre amis », virement ou carte prépayée : en cas de problème, tu n’as aucun recours.'],
      ['Un billet peut être revendu plusieurs fois', 'Un billet électronique copié peut être vendu à plusieurs personnes : seule la première qui le fait scanner entre.'],
      ['Faux comptes de concours', 'Teufy ne demande jamais de paiement, de mot de passe ni de clic sur un lien pour te remettre un lot. Les gagnants sont contactés uniquement par @teufy_official.'],
    ]],
  ],
};
// Numéros d'urgence (08/12/2026, panel « autres » : ils étaient cachés dans un volet fermé) : en tête de page, visibles sans
// rien ouvrir, chacun un vrai lien d'appel (tel:) et le 114 en SMS (sms:), pour les personnes sourdes, malentendantes ou qui
// ne peuvent pas parler.
export const URGENCES = [
  ['112', 'tel:112', 'Urgence européenne, depuis n’importe quel téléphone'],
  ['15', 'tel:15', 'SAMU : urgence médicale, malaise'],
  ['17', 'tel:17', 'Police : agression, harcèlement'],
  ['18', 'tel:18', 'Pompiers'],
  ['114', 'sms:114', 'Urgences par SMS, quand tu ne peux pas parler'],
  ['3919', 'tel:3919', 'Violences faites aux femmes : écoute gratuite et anonyme, jour et nuit'],
  ['0 800 23 13 13', 'tel:0800231313', 'Drogues info service : écoute gratuite et anonyme'],
];
const STYLE_URGENCES = '<style>.urgences{margin:22px 0 34px;padding:18px;border:1px solid #ff5a3c66;border-radius:18px;background:#ff5a3c14}.urgences h2{margin:0 0 12px;font-size:22px}.urgences ul{list-style:none;margin:0;padding:0;display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}.urgences a{display:flex;align-items:center;gap:12px;min-height:56px;padding:10px 14px;border-radius:14px;background:var(--nuit2);color:var(--creme);text-decoration:none;border:1px solid #ffffff1f}.urgences a:focus-visible,.urgences a:hover{border-color:var(--corail)}.urgences b{flex:none;min-width:64px;font-size:22px;color:var(--corail);font-variant-numeric:tabular-nums}.urgences span{font-size:14.5px;line-height:1.3}</style>';
function blocUrgences(tr) {
  return `${STYLE_URGENCES}<section class="urgences" aria-labelledby="urgences-titre"><h2 id="urgences-titre">${esc(tr('Numéros d’urgence'))}</h2><ul>${URGENCES.map(([n, href, x]) => `<li><a href="${href}" aria-label="${esc(`${href.startsWith('sms:') ? tr('Envoyer un SMS au') : tr('Appeler le')} ${n} : ${tr(x)}`)}"><b>${esc(n)}</b><span>${esc(tr(x))}</span></a></li>`).join('')}</ul></section>`;
}
function pageBienSortir({ lang, t, tr, base, compte, T, chemin, maj }) {
  const C = BIEN_SORTIR;
  const corps = `<article class="article page-bien-sortir">
  <p class="etiquette">${esc(tr(C.etiquette))}</p>
  <h1>${esc(tr(C.h1))}</h1>
  ${blocUrgences(tr)}
  <p>${esc(tr(C.chapo))}</p>
  ${C.groupes.filter(([g]) => g !== 'Numéros utiles').map(([g, l]) => `<section class="qui faq"><h2>${esc(tr(g))}</h2>${l.map(([q, r]) => `<details><summary>${esc(/^[\d ·]+$/.test(q) ? q : tr(q))}</summary><p>${esc(tr(r))}</p></details>`).join('')}</section>`).join('\n  ')}
</article>`;
  return gabarit({ lang, t, titre: tr(C.titre), description: tr(C.desc), chemin, base, corps, compte, maj, ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [tr(C.h1), chemin]])] });
}

// Page Accessibilité (08/12/2026, panel critique simulé tour 3 : /accessibilite/ en 404). Simple et honnête : ce que le site
// fait, ce qu'on ne sait pas encore, comment signaler un problème. Aucune conformité déclarée (pas d'audit). Écrite à la
// main dans les 6 langues.
export const ACCESSIBILITE = {
  fr: { titre: 'Accessibilité du site · Teufy', desc: "Ce que le site Teufy fait pour l'accessibilité, ce qui n'est pas encore vérifié, et comment nous signaler un problème.", h1: 'Accessibilité',
    chapo: "Teufy veut que chacun puisse trouver sa soirée, y compris au clavier, avec un lecteur d'écran ou un fort grossissement. Voici où on en est, honnêtement.",
    fait: ['Ce que le site fait déjà', ["Un lien « Aller au contenu » en haut de chaque page.", "Des titres rangés dans l'ordre et des zones repérées : en-tête, menu, contenu, pied de page.", "Les boutons répétés portent le nom de la soirée ou du lieu (« Billets : nom de la soirée », « Itinéraire : nom du lieu »).", "Les animations s'arrêtent quand ton téléphone ou ton ordinateur demande de réduire les animations.", "Les numéros d'urgence de la page Bien sortir sont de vrais liens d'appel, et le 114 s'envoie par SMS.", "Le site existe en 6 langues ; l'arabe s'affiche de droite à gauche."]],
    pasEncore: ["Ce qu'on ne sait pas encore", ["Le site n'a pas été audité par un organisme spécialisé, et aucune personne qui utilise un lecteur d'écran ne l'a encore testé avec nous : nous ne déclarons donc aucune conformité.", `« ${accesEtat('fr')} » : c'est le cas de la plupart des lieux (fauteuil roulant, toilettes adaptées). Demande au lieu avant d'y aller (son Instagram, son site ou sa page Teufy sont sur la fiche de la soirée). Une fiche ne montre la ligne « Accès fauteuil » que lorsque l'information a été relevée.`, "Le texte des affiches est une image : il n'est pas toujours repris en entier sur la fiche.", "L'âge minimum est souvent non précisé par l'organisateur : la fiche le dit quand c'est le cas."]],
    signaler: ['Signaler un problème', "Un bouton impossible à atteindre, un texte illisible, une image sans description ? Écris-nous par e-mail ou sur Instagram en indiquant la page, ton appareil et ce qui bloque : on corrige."], bouton: 'Nous écrire sur Instagram' },
  en: { titre: 'Website accessibility · Teufy', desc: 'What the Teufy website does for accessibility, what has not been checked yet, and how to report a problem.', h1: 'Accessibility',
    chapo: 'Teufy wants everyone to find their night out, including with a keyboard, a screen reader or strong zoom. Here is where we honestly stand.',
    fait: ['What the site already does', ['A "Skip to content" link at the top of every page.', 'Headings in order and marked areas: header, menu, content, footer.', 'Repeated buttons carry the name of the party or venue ("Tickets: party name", "Directions: venue name").', 'Animations stop when your phone or computer asks for reduced motion.', 'The emergency numbers on the Going out safely page are real call links, and 114 works by text message.', 'The site exists in 6 languages; Arabic reads right to left.']],
    pasEncore: ['What we do not know yet', ['The site has not been audited by a specialist body, and no screen reader user has tested it with us yet: so we claim no compliance.', `"${accesEtat('en')}": this is the case for most venues (wheelchair, adapted toilets). Ask the venue before going (its Instagram, website or Teufy page are on the event page). A listing only shows the "Wheelchair access" line once the information has been checked.`, 'The text on posters is an image: it is not always repeated in full on the page.', 'The minimum age is often not stated by the organiser: the page says so when that is the case.']],
    signaler: ['Report a problem', 'A button you cannot reach, text you cannot read, an image without a description? Email us or message us on Instagram with the page, your device and what is blocking you: we will fix it.'], bouton: 'Message us on Instagram' },
  it: { titre: 'Accessibilità del sito · Teufy', desc: "Cosa fa il sito Teufy per l'accessibilità, cosa non è ancora verificato e come segnalarci un problema.", h1: 'Accessibilità',
    chapo: "Teufy vuole che tutti possano trovare la propria serata, anche da tastiera, con un lettore di schermo o con un forte ingrandimento. Ecco, onestamente, a che punto siamo.",
    fait: ['Cosa fa già il sito', ['Un link « Vai al contenuto » in cima a ogni pagina.', 'Titoli in ordine e zone riconoscibili: intestazione, menu, contenuto, piè di pagina.', 'I pulsanti ripetuti riportano il nome della serata o del locale (« Biglietti: nome della serata », « Indicazioni: nome del locale »).', 'Le animazioni si fermano quando il telefono o il computer chiede di ridurre il movimento.', 'I numeri di emergenza della pagina Uscire sicuri sono veri link di chiamata, e il 114 funziona via SMS.', "Il sito esiste in 6 lingue; l'arabo si legge da destra a sinistra."]],
    pasEncore: ['Cosa non sappiamo ancora', ["Il sito non è stato verificato da un ente specializzato e nessuna persona che usa un lettore di schermo lo ha ancora testato con noi: quindi non dichiariamo alcuna conformità.", `« ${accesEtat('it')} »: vale per la maggior parte dei locali (sedia a rotelle, bagni adattati). Chiedi al locale prima di andare (Instagram, sito o pagina Teufy sono nella scheda della serata). Una scheda mostra la riga « Accesso in sedia a rotelle » solo quando l'informazione è stata verificata.`, 'Il testo delle locandine è un\'immagine: non sempre è ripreso per intero nella scheda.', "L'età minima spesso non è indicata dall'organizzatore: la scheda lo dice quando è così."]],
    signaler: ['Segnalare un problema', 'Un pulsante irraggiungibile, un testo illeggibile, un\'immagine senza descrizione? Scrivici via e-mail o su Instagram indicando la pagina, il tuo dispositivo e cosa non funziona: lo correggiamo.'], bouton: 'Scrivici su Instagram' },
  es: { titre: 'Accesibilidad del sitio · Teufy', desc: 'Lo que hace el sitio de Teufy por la accesibilidad, lo que aún no está comprobado y cómo avisarnos de un problema.', h1: 'Accesibilidad',
    chapo: 'Teufy quiere que todo el mundo encuentre su fiesta, también con el teclado, un lector de pantalla o mucho zoom. Esto es, con honestidad, lo que hay.',
    fait: ['Lo que el sitio ya hace', ['Un enlace « Ir al contenido » arriba de cada página.', 'Títulos ordenados y zonas marcadas: cabecera, menú, contenido, pie de página.', 'Los botones repetidos llevan el nombre de la fiesta o del local (« Entradas: nombre de la fiesta », « Cómo llegar: nombre del local »).', 'Las animaciones se detienen cuando tu móvil u ordenador pide reducir el movimiento.', 'Los números de emergencia de la página Salir seguro son enlaces de llamada reales, y el 114 funciona por SMS.', 'El sitio existe en 6 idiomas; el árabe se lee de derecha a izquierda.']],
    pasEncore: ['Lo que aún no sabemos', ['El sitio no ha sido auditado por un organismo especializado y ninguna persona que usa lector de pantalla lo ha probado aún con nosotros: por eso no declaramos ninguna conformidad.', `« ${accesEtat('es')} »: es el caso de la mayoría de los locales (silla de ruedas, aseos adaptados). Pregunta al local antes de ir (su Instagram, su web o su página de Teufy están en la ficha de la fiesta). Una ficha solo muestra la línea « Acceso en silla de ruedas » cuando la información se ha comprobado.`, 'El texto de los carteles es una imagen: no siempre se repite completo en la ficha.', 'La edad mínima a menudo no la indica el organizador: la ficha lo dice cuando es así.']],
    signaler: ['Avisar de un problema', '¿Un botón al que no llegas, un texto ilegible, una imagen sin descripción? Escríbenos por e-mail o por Instagram con la página, tu dispositivo y lo que falla: lo corregimos.'], bouton: 'Escríbenos por Instagram' },
  zh: { titre: '网站无障碍 · Teufy', desc: 'Teufy 网站在无障碍方面做了什么、还有什么未经验证，以及如何向我们反映问题。', h1: '无障碍',
    chapo: 'Teufy 希望每个人都能找到自己的派对，包括使用键盘、读屏软件或大幅放大页面的人。以下是我们目前的真实情况。',
    fait: ['网站已经做到的', ['每个页面顶部都有“跳到内容”链接。', '标题按顺序排列，页面区域清晰标注：页眉、菜单、内容、页脚。', '重复出现的按钮带有派对或场所的名称（“购票：派对名称”“路线：场所名称”）。', '当你的手机或电脑要求减少动态效果时，动画会停止。', '“安全出行”页面上的紧急电话都是可直接拨打的链接，114 可以发短信。', '网站提供 6 种语言；阿拉伯语从右向左显示。']],
    pasEncore: ['我们还不确定的', ['网站尚未经过专业机构审核，也还没有读屏软件用户与我们一起测试过：因此我们不声明任何合规。', `“${accesEtat('zh')}”：大多数场所都是如此（轮椅通道、无障碍卫生间）。出发前请先询问场所（其 Instagram、官网或 Teufy 页面在活动页面上）。只有在信息核实后，页面才会显示“轮椅通道”一行。`, '海报上的文字是图片：页面上不一定完整重复。', '主办方经常未说明最低年龄：遇到这种情况，页面会注明。']],
    signaler: ['反映问题', '有按钮无法点到、文字看不清、图片没有描述？请发邮件或在 Instagram 上私信我们，说明页面、你的设备和遇到的问题：我们会修正。'], bouton: '在 Instagram 上联系我们' },
  ar: { titre: 'إمكانية الوصول إلى الموقع · Teufy', desc: 'ما يفعله موقع Teufy لتسهيل الوصول، وما لم يُختبر بعد، وكيف تبلغنا عن مشكلة.', h1: 'إمكانية الوصول',
    chapo: 'يريد Teufy أن يجد الجميع حفلتهم، حتى باستخدام لوحة المفاتيح أو قارئ الشاشة أو التكبير الكبير. هذا وضعنا الحالي بصراحة.',
    fait: ['ما يقدمه الموقع حاليًا', ['رابط « انتقل إلى المحتوى » أعلى كل صفحة.', 'عناوين مرتبة ومناطق محددة: الترويسة والقائمة والمحتوى والتذييل.', 'الأزرار المتكررة تحمل اسم الحفلة أو المكان (« التذاكر: اسم الحفلة »، « الاتجاهات: اسم المكان »).', 'تتوقف الحركات عندما يطلب هاتفك أو حاسوبك تقليل الحركة.', 'أرقام الطوارئ في صفحة السهر بأمان روابط اتصال حقيقية، ويمكن مراسلة 114 برسالة نصية.', 'الموقع متوفر بست لغات، والعربية تُعرض من اليمين إلى اليسار.']],
    pasEncore: ['ما لا نعرفه بعد', ['لم تُدقق الموقع جهة متخصصة، ولم يختبره معنا بعد أي شخص يستخدم قارئ الشاشة: لذلك لا نعلن أي مطابقة للمعايير.', `« ${accesEtat('ar')} »: هذا حال معظم الأماكن (الكراسي المتحركة، دورات المياه المهيأة). اسأل المكان قبل الذهاب (إنستغرام المكان أو موقعه أو صفحته على Teufy موجودة في صفحة الحفلة). لا تُظهر الصفحة سطر « الوصول بالكرسي المتحرك » إلا بعد التحقق من المعلومة.`, 'نص الملصقات صورة: لا يُعاد دائمًا كاملًا في الصفحة.', 'كثيرًا ما لا يحدد المنظم الحد الأدنى للسن: وتذكر الصفحة ذلك عندئذ.']],
    signaler: ['الإبلاغ عن مشكلة', 'زر لا يمكن الوصول إليه، نص غير مقروء، صورة بلا وصف؟ راسلنا بالبريد الإلكتروني أو على إنستغرام واذكر الصفحة وجهازك وما يعيقك: وسنصلحه.'], bouton: 'راسلنا على إنستغرام' },
};
function pageAccessibilite({ lang, t, base, compte, T, chemin, maj }) {
  const A = ACCESSIBILITE[lang] || ACCESSIBILITE.fr;
  const liste = ([h, l]) => `<section class="qui"><h2>${esc(h)}</h2><ul>${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
  const corps = `<article class="article page-accessibilite">
  <p class="etiquette">Teufy</p>
  <h1>${esc(A.h1)}</h1>
  <p>${esc(A.chapo)}</p>
  ${liste(A.fait)}
  ${liste(A.pasEncore)}
  <section class="qui" id="signaler"><h2>${esc(A.signaler[0])}</h2><p>${esc(A.signaler[1])}</p>
  <p class="cta"><a class="bouton" href="https://ig.me/m/${esc(compte.replace(/^@/, ''))}" target="_blank" rel="noopener">${esc(A.bouton)}</a><a class="bouton contour" href="mailto:${esc(emailContact(T))}?subject=${encodeURIComponent(`Teufy : ${A.h1}`)}">${esc(t.ecrireEmail)}</a></p></section>
</article>`;
  return gabarit({ lang, t, titre: A.titre, description: A.desc, chemin, base, corps, compte, maj, ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [A.h1, chemin]])] });
}

// Pages Presse et Contact (08/12/2026, panel tour 5 : /presse/ et /contact/ en 404). Volontairement simples : l'e-mail
// officiel déjà utilisé par le site et le compte Instagram, rien d'autre (pas d'adresse postale : décision du directeur).
// Écrites à la main dans les 6 langues ; aucun chiffre ni promesse de délai.
export const PRESSE_CONTACT = {
  fr: { presse: ['Presse · Teufy', "Journalistes et médias : comment joindre Teufy, l'agenda des soirées de la Côte d'Azur et du Var.", 'Presse', "Journaliste, média, créateur de contenu : pour une question, une interview ou des visuels, écris-nous par e-mail en mettant « Presse » en objet.", "Teufy est l'agenda des soirées de la Côte d'Azur et du Var, et un média Instagram. Tout ce qu'on peut dire de l'entreprise est sur la page Qui sommes-nous."],
    contact: ['Contact · Teufy', 'Comment écrire à Teufy : par e-mail ou sur Instagram.', 'Contact', "Une question, une soirée à signaler, une erreur sur une fiche ? Écris-nous par e-mail ou sur Instagram.", "Tu organises des soirées ? La page Partenaires explique ce que Teufy peut faire pour toi."],
    email: 'Écrire par e-mail', insta: 'Écrire sur Instagram', qui: 'Qui sommes-nous', partenaires: 'Partenaires', lienPresse: 'Presse', lienContact: 'Contact' },
  en: { presse: ['Press · Teufy', 'Journalists and media: how to reach Teufy, the party guide for the French Riviera and the Var.', 'Press', 'Journalist, media outlet, content creator: for a question, an interview or visuals, email us with "Press" in the subject line.', 'Teufy is the party guide for the French Riviera and the Var, and an Instagram media. Everything we can share about the company is on the About page.'],
    contact: ['Contact us · Teufy', 'How to reach Teufy, the party guide for the French Riviera: by email or on Instagram.', 'Contact', 'A question, a party to report, a mistake on a listing? Email us or message us on Instagram.', 'Do you organise parties? The Partners page explains what Teufy can do for you.'],
    email: 'Email us', insta: 'Message us on Instagram', qui: 'About us', partenaires: 'Partners', lienPresse: 'Press', lienContact: 'Contact' },
  it: { presse: ['Stampa · Teufy', "Giornalisti e media: come contattare Teufy, l'agenda delle serate della Costa Azzurra e del Var.", 'Stampa', 'Giornalista, testata, creatore di contenuti: per una domanda, un\'intervista o delle immagini, scrivici via e-mail con « Stampa » nell\'oggetto.', 'Teufy è l\'agenda delle serate della Costa Azzurra e del Var, e un media su Instagram. Tutto quello che possiamo dire dell\'azienda è nella pagina Chi siamo.'],
    contact: ['Contatti · Teufy', "Come scrivere a Teufy, l'agenda delle serate della Costa Azzurra: via e-mail o su Instagram.", 'Contatti', 'Una domanda, una serata da segnalare, un errore in una scheda? Scrivici via e-mail o su Instagram.', 'Organizzi serate? La pagina Partner spiega cosa può fare Teufy per te.'],
    email: 'Scrivici via e-mail', insta: 'Scrivici su Instagram', qui: 'Chi siamo', partenaires: 'Partner', lienPresse: 'Stampa', lienContact: 'Contatti' },
  es: { presse: ['Prensa · Teufy', 'Periodistas y medios: cómo contactar con Teufy, la agenda de fiestas de la Costa Azul y el Var.', 'Prensa', 'Periodista, medio, creador de contenido: para una pregunta, una entrevista o imágenes, escríbenos por e-mail con « Prensa » en el asunto.', 'Teufy es la agenda de fiestas de la Costa Azul y el Var, y un medio en Instagram. Todo lo que podemos contar de la empresa está en la página Quiénes somos.'],
    contact: ['Contacto · Teufy', 'Cómo escribir a Teufy, la agenda de fiestas de la Costa Azul: por e-mail o en Instagram.', 'Contacto', '¿Una pregunta, una fiesta que señalar, un error en una ficha? Escríbenos por e-mail o en Instagram.', '¿Organizas fiestas? La página Socios explica lo que Teufy puede hacer por ti.'],
    email: 'Escríbenos por e-mail', insta: 'Escríbenos en Instagram', qui: 'Quiénes somos', partenaires: 'Socios', lienPresse: 'Prensa', lienContact: 'Contacto' },
  zh: { presse: ['媒体 · Teufy', '记者和媒体：如何联系 Teufy——蔚蓝海岸和瓦尔省的派对指南。', '媒体', '记者、媒体、内容创作者：如有问题、采访或需要图片，请发邮件给我们，邮件主题写“媒体”。', 'Teufy 是蔚蓝海岸和瓦尔省的派对指南，也是一个 Instagram 媒体。关于公司我们能公开的信息都在“关于我们”页面。'],
    contact: ['联系 · Teufy', '如何联系 Teufy：发邮件或在 Instagram 上留言。', '联系我们', '有问题、要推荐派对，或发现页面有错误？请发邮件或在 Instagram 上联系我们。', '你在组织派对吗？“合作伙伴”页面介绍了 Teufy 能为你做什么。'],
    email: '发邮件给我们', insta: '在 Instagram 上联系我们', qui: '关于我们', partenaires: '合作伙伴', lienPresse: '媒体', lienContact: '联系' },
  ar: { presse: ['الصحافة · Teufy', 'الصحفيون ووسائل الإعلام: كيف تتواصل مع Teufy، دليل الحفلات في الكوت دازور والفار.', 'الصحافة', 'صحفي أو وسيلة إعلام أو صانع محتوى: لسؤال أو مقابلة أو صور، راسلنا بالبريد الإلكتروني واكتب « صحافة » في عنوان الرسالة.', 'Teufy هو دليل سهرات الكوت دازور ومنطقة الفار، ووسيلة إعلامية على إنستغرام. كل ما يمكننا قوله عن الشركة موجود في صفحة من نحن.'],
    contact: ['اتصل بنا · Teufy', 'كيف تراسل Teufy: بالبريد الإلكتروني أو على إنستغرام.', 'اتصل بنا', 'سؤال، سهرة تريد الإبلاغ عنها، خطأ في صفحة؟ راسلنا بالبريد الإلكتروني أو على إنستغرام.', 'هل تنظم سهرات؟ صفحة الشركاء تشرح ما يمكن أن يقدمه لك Teufy.'],
    email: 'راسلنا بالبريد الإلكتروني', insta: 'راسلنا على إنستغرام', qui: 'من نحن', partenaires: 'الشركاء', lienPresse: 'الصحافة', lienContact: 'اتصل بنا' },
};
// 09/12/2026 (panel tour 11, autres : « /presse/ = 64 mots, 0 logo ») : kit logo à télécharger (fichiers déjà sur le site) et
// quelques faits déjà publiés ailleurs sur le site (zone couverte, 6 langues, « 200+ partenaires » voulu par le directeur).
// Aucun chiffre nouveau. Panel tour 13 : logos SVG et crème, 3 captures du site (site/img/presse/).
export const PRESSE_KIT = {
  fr: { capOrdi: 'Accueil (ordinateur)', cree: (d) => `Créé en ${d}.`, contactPresse: 'Contact presse', svg: 'Logo vectoriel (SVG)', creme: 'Logo sur fond crème (SVG)', cremePng: 'Logo sur fond crème (PNG, 697 × 592)', captures: 'Captures du site', capAccueil: 'Accueil (téléphone)', capFiche: 'Fiche d\'une soirée (téléphone)', capAgenda: 'Agenda du week-end (téléphone)', kit: 'Kit presse', logos: 'Logos à télécharger', faits: 'En bref', logo: 'Logo (PNG transparent, 577 × 472)', icone: 'Icône carrée (PNG, 512 × 512)', banniere: 'Visuel de partage (JPG, 1200 × 630)',
    f: (p) => ["Agenda des soirées de la Côte d'Azur et du Var, avec l'Occitanie sur le site.", 'Site gratuit, en 6 langues : français, anglais, italien, espagnol, chinois et arabe.', ...(p ? [`${p}+ partenaires : clubs, bars, organisateurs, artistes.`] : [])] },
  en: { capOrdi: 'Home page (computer)', cree: (d) => `Founded in ${d}.`, contactPresse: 'Press contact', svg: 'Vector logo (SVG)', creme: 'Logo on cream (SVG)', cremePng: 'Logo on cream (PNG, 697 × 592)', captures: 'Website screenshots', capAccueil: 'Home page (phone)', capFiche: 'Event page (phone)', capAgenda: 'Weekend listings (phone)', kit: 'Press kit', logos: 'Logos to download', faits: 'At a glance', logo: 'Logo (transparent PNG, 577 × 472)', icone: 'Square icon (PNG, 512 × 512)', banniere: 'Share image (JPG, 1200 × 630)',
    f: (p) => ['Party listings for the French Riviera and the Var, with Occitanie on the website.', 'Free website in 6 languages: French, English, Italian, Spanish, Chinese and Arabic.', ...(p ? [`${p}+ partners: clubs, bars, promoters, artists.`] : [])] },
  it: { capOrdi: 'Home (computer)', cree: (d) => `Creato nel ${d}.`, contactPresse: 'Contatto stampa', svg: 'Logo vettoriale (SVG)', creme: 'Logo su fondo crema (SVG)', cremePng: 'Logo su fondo crema (PNG, 697 × 592)', captures: 'Schermate del sito', capAccueil: 'Home (telefono)', capFiche: 'Scheda di una serata (telefono)', capAgenda: 'Agenda del weekend (telefono)', kit: 'Kit stampa', logos: 'Loghi da scaricare', faits: 'In breve', logo: 'Logo (PNG trasparente, 577 × 472)', icone: 'Icona quadrata (PNG, 512 × 512)', banniere: 'Immagine di condivisione (JPG, 1200 × 630)',
    f: (p) => ["Agenda delle serate della Costa Azzurra e del Var, con l'Occitania sul sito.", 'Sito gratuito in 6 lingue: francese, inglese, italiano, spagnolo, cinese e arabo.', ...(p ? [`Oltre ${p} partner: club, bar, organizzatori, artisti.`] : [])] },
  es: { capOrdi: 'Inicio (ordenador)', cree: (d) => `Creado en ${d}.`, contactPresse: 'Contacto de prensa', svg: 'Logo vectorial (SVG)', creme: 'Logo sobre fondo crema (SVG)', cremePng: 'Logo sobre fondo crema (PNG, 697 × 592)', captures: 'Capturas de la web', capAccueil: 'Inicio (móvil)', capFiche: 'Ficha de una fiesta (móvil)', capAgenda: 'Agenda del finde (móvil)', kit: 'Kit de prensa', logos: 'Logos para descargar', faits: 'En resumen', logo: 'Logo (PNG transparente, 577 × 472)', icone: 'Icono cuadrado (PNG, 512 × 512)', banniere: 'Imagen para compartir (JPG, 1200 × 630)',
    f: (p) => ['Agenda de fiestas de la Costa Azul y el Var, con Occitania en la web.', 'Web gratuita en 6 idiomas: francés, inglés, italiano, español, chino y árabe.', ...(p ? [`Más de ${p} socios: discotecas, bares, organizadores, artistas.`] : [])] },
  zh: { capOrdi: '首页（电脑）', cree: (d) => `创立于 ${d}。`, contactPresse: '媒体联系', svg: '矢量标志（SVG）', creme: '奶油色背景标志（SVG）', cremePng: '奶油色背景标志（PNG，697 × 592）', captures: '网站截图', capAccueil: '首页（手机）', capFiche: '派对页面（手机）', capAgenda: '周末日程（手机）', kit: '媒体资料包', logos: '下载标志', faits: '简介', logo: '标志（透明 PNG，577 × 472）', icone: '方形图标（PNG，512 × 512）', banniere: '分享图片（JPG，1200 × 630）',
    f: (p) => ['蔚蓝海岸和瓦尔省的派对日程，网站上还有奥克西塔尼大区。', '免费网站，提供 6 种语言：法语、英语、意大利语、西班牙语、中文和阿拉伯语。', ...(p ? [`${p}+ 合作伙伴：夜店、酒吧、主办方、艺人。`] : [])] },
  ar: { capOrdi: 'الصفحة الرئيسية (حاسوب)', cree: (d) => `تأسس في ${d}.`, contactPresse: 'التواصل الصحفي', svg: 'الشعار المتجه (SVG)', creme: 'الشعار على خلفية كريمية (SVG)', cremePng: 'الشعار على خلفية كريمية (PNG، 697 × 592)', captures: 'لقطات من الموقع', capAccueil: 'الصفحة الرئيسية (هاتف)', capFiche: 'صفحة سهرة (هاتف)', capAgenda: 'أجندة نهاية الأسبوع (هاتف)', kit: 'الملف الصحفي', logos: 'شعارات للتنزيل', faits: 'باختصار', logo: 'الشعار (PNG بخلفية شفافة، 577 × 472)', icone: 'أيقونة مربعة (PNG، 512 × 512)', banniere: 'صورة المشاركة (JPG، 1200 × 630)',
    f: (p) => ['أجندة سهرات الكوت دازور والفار، مع أوكسيتانيا على الموقع.', 'موقع مجاني بـ 6 لغات: الفرنسية والإنجليزية والإيطالية والإسبانية والصينية والعربية.', ...(p ? [`أكثر من ${p} شريك: نوادٍ وبارات ومنظمون وفنانون.`] : [])] },
};
// Panel tour 15 (autres : « pas de zip tout télécharger ») : un zip du kit (logos + captures du site, rien d'autre : aucune donnée
// personnelle) écrit au build dans site/img/presse/. Zip « stocké » (images déjà compressées) à date fixe : même contenu = même fichier.
// Panel tour 20 (lot données) : abonnés Instagram (chiffre publiable de la source de vérité, déjà sur /partenaires/) dans « En bref »
// de /presse/, avec la date du relevé (apprentissage.json, relevé quotidien de l'API). Sans relevé daté : rien.
const ABONNES_PRESSE = { fr: (n, d) => `${n} abonnés sur Instagram (relevé du ${d}).`, en: (n, d) => `${n} Instagram followers (as of ${d}).`, it: (n, d) => `${n} follower su Instagram (dato del ${d}).`, es: (n, d) => `${n} seguidores en Instagram (dato del ${d}).`, zh: (n, d) => `Instagram 粉丝 ${n}（${d} 统计）。`, ar: (n, d) => `${n} متابع على إنستغرام (حتى ${d}).` };
export const faitAbonnes = (lang = 'fr', A = lire(path.join(ROOT, 'apprentissage.json'), {})) => { const r = A?.abonnes?.at(-1); if (!(r?.n > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) return '';
  const loc = TXT[lang]?.locale || 'fr-FR'; const d = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${r.date}T12:00:00Z`));
  return `<li>${esc((ABONNES_PRESSE[lang] || ABONNES_PRESSE.fr)(abonnesCompact(r.n, loc), d))}</li>`; };
export const ZIP_PRESSE = 'site/img/presse/teufy-kit-presse.zip';
export const fichiersKitPresse = () => [['site/img/logo.png', 'teufy-logo.png'], ['site/img/presse/teufy-logo.svg', 'teufy-logo.svg'], ['site/img/presse/teufy-logo-creme.svg', 'teufy-logo-creme.svg'], ['site/img/presse/teufy-logo-creme.png', 'teufy-logo-creme.png'], ['site/img/icone-512.png', 'teufy-icone.png'], ['site/img/partage-teufy.jpg', 'teufy-visuel.jpg'], ...['capture-accueil', 'capture-fiche', 'capture-agenda', 'capture-ordinateur'].flatMap((n) => [[`site/img/presse/${n}.jpg`, `captures/teufy-${n}.jpg`], [`site/img/presse/${n}.webp`, `captures/teufy-${n}.webp`]])].filter(([f]) => existsSync(path.join(ROOT, f))); // panel tour 20 : captures aussi en JPG (lues par tous les logiciels de mise en page)
const TABLE_CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = TABLE_CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
// Panel tour 19 (kit presse « daté du 09/12/2025 ») : chaque fichier du zip porte sa vraie date (dernière modification dans le
// dépôt, heure de Paris), plus une date fixe inventée. Même fichier = même date = même zip.
export const dateDos = (d) => { const x = new Date(d); if (Number.isNaN(x.getTime())) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(x).map((q) => [q.type, +q.value]));
  return p.year < 1980 ? null : { date: ((p.year - 1980) << 9) | (p.month << 5) | p.day, heure: (p.hour << 11) | (p.minute << 5) | (p.second >> 1) }; };
export const dateFichierDepot = (f) => { try { const r = spawnSync('git', ['log', '-1', '--format=%cI', '--', f], { cwd: ROOT, encoding: 'utf8' }); const d = String(r.stdout || '').trim(); if (d && !Number.isNaN(Date.parse(d))) return d; } catch { /* pas de git */ }
  try { return statSync(path.join(ROOT, f)).mtime.toISOString(); } catch { return ''; } };
export function zipStocke(entrees) { // entrees : [[nom, Buffer, date?]]
  const locaux = [], centraux = []; let pos = 0;
  for (const [nom, data, quand] of entrees) { const n = Buffer.from(nom, 'utf8'), crc = crc32(data); const midi = `${new Date().toISOString().slice(0, 10)}T11:00:00Z`, { date: DATE, heure: HEURE } = dateDos(quand || midi) || dateDos(midi);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(0x0800, 6); l.writeUInt16LE(0, 8); l.writeUInt16LE(HEURE, 10); l.writeUInt16LE(DATE, 12); l.writeUInt32LE(crc, 14); l.writeUInt32LE(data.length, 18); l.writeUInt32LE(data.length, 22); l.writeUInt16LE(n.length, 26); l.writeUInt16LE(0, 28);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(0, 10); c.writeUInt16LE(HEURE, 12); c.writeUInt16LE(DATE, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42);
    locaux.push(l, n, data); centraux.push(c, n); pos += 30 + n.length + data.length; }
  const tailleC = centraux.reduce((a, b) => a + b.length, 0), fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(entrees.length, 8); fin.writeUInt16LE(entrees.length, 10); fin.writeUInt32LE(tailleC, 12); fin.writeUInt32LE(pos, 16);
  return Buffer.concat([...locaux, ...centraux, fin]);
}
export function ecrireZipPresse() { const l = fichiersKitPresse(); if (!l.length) return false; const z = zipStocke(l.map(([f, nom]) => [nom, readFileSync(path.join(ROOT, f)), dateFichierDepot(f)]));
  const f = path.join(ROOT, ZIP_PRESSE); let avant = null; try { avant = readFileSync(f); } catch { /* absent */ } if (!avant || !avant.equals(z)) writeFileSync(f, z); return true; }
const ZIP_LIB = { fr: 'Tout télécharger (ZIP : logos et captures)', en: 'Download everything (ZIP: logos and screenshots)', it: 'Scarica tutto (ZIP: loghi e schermate)', es: 'Descargar todo (ZIP: logos y capturas)', zh: '全部下载（ZIP：标志和截图）', ar: 'تنزيل الكل (ZIP: الشعارات واللقطات)' };
export function kitPresse({ lang = 'fr', base = '', T = {}, compte = '@teufy_official' } = {}) {
  const K = PRESSE_KIT[lang] || PRESSE_KIT.fr;
  // Panel tour 13 (autres : « pas de logo crème ni SVG, pas de capture ») : logo vectoriel tracé depuis le logo existant (mêmes
  // proportions), version sur fond crème, et 3 captures du site (accueil, fiche, agenda) en WebP légers, dans site/img/presse/.
  const fichiers = [['site/img/logo.png', K.logo, 'teufy-logo.png'], ['site/img/presse/teufy-logo.svg', K.svg, 'teufy-logo.svg'], ['site/img/presse/teufy-logo-creme.svg', K.creme, 'teufy-logo-creme.svg'], ['site/img/presse/teufy-logo-creme.png', K.cremePng, 'teufy-logo-creme.png'], ['site/img/icone-512.png', K.icone, 'teufy-icone.png'], ['site/img/partage-teufy.jpg', K.banniere, 'teufy-visuel.jpg']].filter(([f]) => existsSync(path.join(ROOT, f)));
  // Panel tour 14 (autres : « pas de capture ordinateur, pas de date de création, pas de contact presse ») : capture de l'accueil
  // sur ordinateur, date de création (config.json fondation = source de vérité, mars 2021) et adresse de contact existante.
  // Panel tour 20 (organisateurs, autres : « captures en WebP, mal lues par les logiciels de mise en page ») : chaque capture se
  // télécharge en JPG (format lu partout) ; la version WebP, plus légère, reste proposée à côté.
  const captures = [['capture-accueil', K.capAccueil], ['capture-fiche', K.capFiche], ['capture-agenda', K.capAgenda], ['capture-ordinateur', K.capOrdi]].map(([n, nom]) => [`site/img/presse/${n}.webp`, nom, `teufy-${n}.webp`, existsSync(path.join(ROOT, `site/img/presse/${n}.jpg`)) ? `site/img/presse/${n}.jpg` : '']).filter(([f]) => existsSync(path.join(ROOT, f)));
  const cree = /^\d{4}-\d{2}$/.test(T?.fondation || '') ? K.cree(new Intl.DateTimeFormat(TXT[lang]?.locale || 'fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${T.fondation}-15T12:00:00Z`))) : '';
  return `<section class="kit-presse"><h2>${esc(K.kit)}</h2>
  ${existsSync(path.join(ROOT, ZIP_PRESSE)) ? `<p class="kit-zip"><a class="bouton" href="${base}${ZIP_PRESSE}" download="teufy-kit-presse.zip">${esc(ZIP_LIB[lang] || ZIP_LIB.fr)}</a></p>` : ''}
  ${fichiers.length ? `<h3>${esc(K.logos)}</h3><ul class="kit-logos">${fichiers.map(([f, nom, dl]) => `<li><a href="${base}${f}" download="${dl}"><img src="${base}${f}" alt="" width="96" height="96" loading="lazy" decoding="async"><span>${esc(nom)}</span></a></li>`).join('')}</ul>` : ''}
  ${captures.length ? `<h3>${esc(K.captures)}</h3><ul class="kit-captures">${captures.map(([f, nom, dl, jpg]) => `<li${/ordinateur/.test(f) ? ' class="kit-large"' : ''}><figure><a href="${base}${jpg || f}" download="${jpg ? dl.replace(/\.webp$/, '.jpg') : dl}"><img src="${base}${f}" alt="${esc(nom)}" ${/ordinateur/.test(f) ? 'width="1440" height="900"' : 'width="390" height="844"'} loading="lazy" decoding="async"></a><figcaption>${esc(nom)}</figcaption></figure>${jpg ? `<p class="kit-formats"><a href="${base}${jpg}" download="${dl.replace(/\.webp$/, '.jpg')}">JPG</a>${esc(VIRG(lang))}<a href="${base}${f}" download="${dl}">WebP</a></p>` : ''}</li>`).join('')}</ul>` : ''}
  <h3>${esc(K.faits)}</h3><ul class="kit-faits">${cree ? `<li>${esc(cree)}</li>` : ''}${faitAbonnes(lang)}${K.f(T?.nbPartenaires || '').map((x) => `<li>${esc(x)}</li>`).join('')}<li>${esc(K.contactPresse)} : <a class="lien" href="mailto:${esc(emailContact(T))}?subject=${encodeURIComponent(PRESSE_CONTACT[lang]?.lienPresse || 'Presse')}"><bdi>${esc(emailContact(T))}</bdi></a></li><li>Instagram : <a class="lien" href="https://www.instagram.com/${esc(compte.replace(/^@/, ''))}/" target="_blank" rel="noopener"><bdi dir="ltr">${esc(compte)}</bdi></a></li></ul>
</section>`;
}
function pagePresseContact({ lang, t, base, compte, T, chemin, maj, quoi = 'contact' }) {
  const C = PRESSE_CONTACT[lang] || PRESSE_CONTACT.fr, [titre, desc, h1, p1, p2] = C[quoi];
  const email = emailContact(T), sujet = quoi === 'presse' ? PRESSE_CONTACT[lang]?.lienPresse || 'Presse' : `Teufy : ${h1}`;
  const lien = quoi === 'presse' ? `${base}${pre(lang)}a-propos/` : `${base}${pre(lang)}partenaires/`;
  const corps = `<article class="article page-${quoi}">
  <p class="etiquette">Teufy</p>
  <h1>${esc(h1)}</h1>
  <p>${esc(p1)}</p>
  <p class="cta"><a class="bouton" href="mailto:${esc(email)}?subject=${encodeURIComponent(sujet)}">${esc(C.email)}</a><a class="bouton contour" href="https://www.instagram.com/${esc(compte.replace(/^@/, ''))}/" target="_blank" rel="noopener">${esc(C.insta)}</a></p>
  <p><a class="lien" href="mailto:${esc(email)}"><bdi>${esc(email)}</bdi></a></p>
  <p>${esc(p2)} <a class="lien" href="${lien}">${esc(quoi === 'presse' ? C.qui : C.partenaires)}</a></p>
${quoi === 'presse' ? kitPresse({ lang, base, T, compte }) : ''}
</article>`;
  return gabarit({ lang, t, titre, description: desc, chemin, base, corps, compte, maj, ld: [...ldOrganisation(T, compte, t, lang), fil(lang, [['Teufy', ''], [h1, chemin]])] });
}

function pageFaq({ lang, t, tr, base, compte, T, chemin, maj, posts }) {
  const C = FAQ, slugG = (x) => slug(x);
  const faq = C.groupes.flatMap(([, l]) => l.map(([q, r]) => [tr(q), tr(r)]));
  const corps = `${heroCourt({ partage: t.partager, base, photo: null, images: (posts || []).map((x) => x.image), alt: 'FAQ', k: 8, etiquette: tr(C.etiquette), h1: tr(C.h1), p: esc(tr(C.chapo)) })}
<section class="bloc-large faq-page reveal">
  <nav class="faq-sommaire" aria-label="${esc(tr('Sommaire'))}">${C.groupes.map(([g]) => `<a class="puce" href="#${slugG(g)}">${esc(tr(g))}</a>`).join('')}<a class="puce" href="#sources">${esc(tr('Nos sources'))}</a></nav>
  ${C.groupes.map(([g, l]) => `<div class="qui faq" id="${slugG(g)}"><h2>${esc(tr(g))}</h2>${l.map(([q, r]) => `<details><summary>${esc(tr(q))}</summary><p>${esc(tr(r))}</p></details>`).join('')}</div>`).join('\n  ')}
  <div class="sources" id="sources"><h2>${tr(C.sourcesH2)}</h2><p>${esc(tr(C.sourcesP))}</p>
  <dl class="sources-liste">${C.sources.map(([k, v]) => `<div><dt>${esc(tr(k))}</dt><dd>${esc(tr(v))}</dd></div>`).join('')}</dl></div>
  <p class="cta"><a class="bouton" href="https://ig.me/m/${esc(compte.replace(/^@/, ''))}" target="_blank" rel="noopener">${esc(tr('Poser une autre question'))}</a></p>
</section>`;
  return gabarit({ lang, t, titre: tr(C.titre), description: tr(C.desc), chemin, base, corps, compte, maj, ld: [...ldOrganisation(T, compte, t, lang), ldFaq(faq), fil(lang, [['Teufy', ''], ['FAQ', chemin]])] });
}
const TR_SOURCES = { fr: 'Nos sources', en: 'Our sources', it: 'Le nostre fonti', es: 'Nuestras fuentes', zh: '信息来源', ar: 'مصادرنا' };
// 08/12/2026 (panel tour 7) : « CGU · CGV » restait en sigles français dans le pied de page des 5 autres langues.
export const CGU_CGV = { fr: ['CGU', 'CGV'], en: ['Terms of use', 'Terms of sale'], it: ["Condizioni d'uso", 'Condizioni di vendita'], es: ['Condiciones de uso', 'Condiciones de venta'], zh: ['使用条款', '销售条款'], ar: ['شروط الاستخدام', 'شروط البيع'] };
const TR_LEG = { fr: 'Confidentialité et cookies', en: 'Privacy and cookies', it: 'Privacy e cookie', es: 'Privacidad y cookies', zh: '隐私与 Cookie', ar: 'الخصوصية وملفات تعريف الارتباط' };
// Numéro de version (contenus/version.json, format 1.13.02, règle dans la note du fichier) : pied de page et page /mises-a-jour/ (directeur, 19/11/2026).
const VERSIONS = (() => { try { return JSON.parse(readFileSync(path.join(ROOT, 'contenus', 'version.json'), 'utf8')).versions || []; } catch { return []; } })();
// Forme de la société, affichée dans le pied de page de chaque page (directeur, 30/11/2026 : « Teufy est une société
// privée monégasque »). Écrite à la main dans les 6 langues : jamais laissée à la traduction automatique.
// Actus écrites par l'IA (30/11/2026, revue de sécurité) : seuls les champs connus sont gardés, en texte, et
// l'image seulement en https. Les champs calculés ensuite par le site (soirée liée, post Instagram, image locale) ne
// peuvent plus venir du fichier : une clé en trop glissée par une page piégée n'atteint jamais le HTML.
// 02/12/2026 (contrôle terrain) : une offre à 0 € à côté d'offres payantes est un prix mal lu (Shotgun bloque les robots :
// Mamacita « 0 € » dans les données pour Google, « dès 10 € » sur la page). Son prix devient inconnu (le lien reste).
// Contrôle terrain du 09/12/2026 (Je-Dis-Techno : « shotgun.fm », domaine inexistant, vers une autre soirée, et « En vente sur
// 2 billetteries » pour deux liens Shotgun) : une offre du comparateur est une billetterie connue, le lien de la soirée elle-même
// (source, lien vérifié) ou la page « Réserver » relevée sur le site officiel du lieu ; jamais un domaine qui imite une billetterie.
// Une seule ligne par billetterie (la moins chère), pour que « N billetteries » compte des billetteries différentes.
// Contrôle terrain du 09/12/2026 (Damn Peach : « Prix non communiqué » alors que l'affiche officielle dit « Entrée gratuite ») : la
// mention lue sur l'affiche vérifiée de la soirée (texte déjà lu, en cache) donne « Gratuit », seulement sans condition ni prix
// (« gratuite pour les filles avant 00h30 », « prévente 10 € » : rien).
export const gratuitSurAffiche = (t = '') => { const x = String(t || '').replace(/\s+/g, ' ');
  return /entr[ée]e\s*(?:libre|gratuite)|free\s+entry/i.test(x) && !/(?:gratuit\w*|libre)\s+(?:\S+\s+){0,3}?(?:pour|avant|jusqu|sauf|before|until|for)\b|filles|ladies|girls|\d+\s?(?:€|eur)|pr[ée]-?vente|\bpaf\b/i.test(x); };
// Contrôle terrain du 09/12/2026 (Nouvel An 2027 au High Club « dès 40 € » : prix d'un « fast pass » d'une autre annonce fusionnée,
// dont le lien n'est plus sur la fiche, et seulement des liens Instagram) : un prix payant n'est affiché que s'il a sa source sur la
// fiche : un lien qui n'est pas un réseau social (billetterie, page de la soirée), ou le prix écrit dans le texte de la soirée.
export const prixSansSource = (m, e = {}, url = '', offres = []) => { if (!(m > 0) || e.manuel || (e.source && e.source !== 'web')) return false;
  const liens = [url, e.lien_verifie, e.source_page, ...offres.map((o) => o?.url)].filter((u) => /^https:\/\//.test(u || ''));
  if (liens.some((u) => !RESEAU_SOCIAL.test(u))) return false;
  const n = String(Math.round(m * 100) / 100), t = `${e.description || ''} ${e.accroche || ''} ${e.name || ''}`;
  return !prixCitesDuTexte(t).includes(Number(n)) && !(e._prix_cites || []).includes(Number(n)); };
// Contrôle terrain du 09/12/2026 (Okilebo, after du samedi 12/12 au programme officiel de L'Antre, absent : confiance 0,8 de la
// recherche) : une soirée dont le lien est la page de CETTE soirée sur une billetterie connue, lien relu (pas un 404) et dont
// l'adresse reprend un mot propre au titre (« antre-okilebo »), est assez sûre pour l'agenda.
const MOTS_TITRE_COMMUNS = /^(after|before|party|soiree|night|techno|house|edition|special|club|live|session|nouvel|annee|presente|presents)$/;
export const billetterieDeLaSoiree = (e = {}) => { const u = String(e.url || ''); if (!BILLETTERIE_CONNUE.test(u) || PAGE_GENERALE.test(u) || ![e.lien_verifie, e.url_verifiee].includes(u)) return false;
  let chemin = ''; try { chemin = sansAccent(decodeURIComponent(new URL(u).pathname)).toLowerCase(); } catch { return false; }
  return sansAccent(e.name || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 5 && !MOTS_TITRE_COMMUNS.test(w)).some((w) => chemin.includes(w)); };
export const offreDeConfiance = (o, e = {}) => !!o?.url && !billetterieImitee(o.url) && (BILLETTERIE_CONNUE.test(o.url) || o.officielle === true || (!!e.source && e.source !== 'web' && !e.manuel && e.affiche_du_lieu === true) || [e.url, e.lien_verifie, e.source_page].includes(o.url));
export const uneOffreParBilletterie = (l = []) => { const vus = new Set(); return l.filter((o) => { const k = nomPlateforme(o.url); if (vus.has(k)) return false; vus.add(k); return true; }); };
export const offresPropres = (l = []) => (l.some((o) => o.prix > 0) ? l.map((o) => (o.prix === 0 ? { ...o, prix: null } : o)) : l);

// Pseudo Instagram écrit nu dans un titre d'actu (« avec unica_culture », relevé des clients simulés du 08/12/2026) :
// remplacé par le nom vérifié du compte, sinon écrit « @pseudo » pour qu'on comprenne que c'est un compte.
// 14/12/2026 (clients simulés) : « krl_mx.666 » (pseudo avec un point à la fin) restait affiché nu ; seuls les noms de fichier
// (« mon_image.jpg ») et les adresses restent tels quels.
export const sansPseudo = (t, noms = {}) => String(t).replace(/(^|[^@\w.\/])([a-z0-9]+(?:[._][a-z0-9]+)*_[a-z0-9_]+(?:\.[a-z0-9_]+)*)\b(?!\/|\.\w)/g, (m, avant, ps) => (/\.(?:jpe?g|png|webp|gif|avif|svg|mp4|mov|webm|pdf|html?|json|m?js|css|txt|xml|csv)$/i.test(ps) ? m : `${avant}${noms[ps] || `@${ps}`}`));
let NOMS_COMPTES;
const nomsComptes = () => (NOMS_COMPTES ??= Object.fromEntries(Object.entries(lire(path.join(ROOT, 'contenus', 'comptes-verifies.json'), {})).filter(([, v]) => v?.ok && typeof v.nom === 'string' && v.nom.trim()).map(([k, v]) => [k, v.nom.trim().slice(0, 60)])));
// Panel tour 26 (actu Magnolia : « réservations ouvertes via le numéro indiqué », numéro absent de l'actu) : une phrase qui renvoie à
// une information que l'actu ne donne pas (numéro, lien en bio, ci-dessous, en story) est retirée ; une phrase de fausse rareté
// (« places limitées », « réserver rapidement ») aussi (règle du directeur). Règle dans le code : le robot réécrit actus.json.
const RE_RENVOI_ABSENT = /\b(?:(?:le|au|du|via le|sur le|par le) (?:num[ée]ro|t[ée]l[ée]phone|lien|contact|formulaire|code)(?: de r[ée]servation)? (?:indiqu[ée]|mentionn[ée]|ci-dessous|ci-dessus|fourni|en bio|dans la bio|en story)|lien en bio|dans (?:la|leur|sa) bio|ci-dessous|ci-dessus|en story|swipe)(?![a-z0-9à-ÿ])/i;
const RE_TEL = /(?:\+33|\+377|\b0[1-9])(?:[\s.-]?\d{2}){4}\b|\+377\s?\d{2}(?:[\s.-]?\d{2}){3}/;
const RE_RARETE_ACTU = /places?\s+(?:sont\s+)?limit[ée]es?|nombre\s+de\s+places\s+limit|r[ée]server\s+(?:vite|rapidement)|d[ée]p[êe]che[sz]?-(?:toi|vous)|derni[èe]res?\s+places|tr[èe]s\s+demand[ée]e?/i;
// Panel tour 29 (concurrents, /actus/ : « renforce la position du Naya Club comme lieu de référence », « festival techno XXL »,
// « repère incontournable », « promet une ambiance immersive ») : le jugement inventé par le rédacteur automatique est retiré par
// une règle du code (sans IA). Une phrase qui n'est qu'un jugement est supprimée ; un adjectif creux est retiré de la phrase,
// les faits (date, lieu, artistes, horaires) restent.
const RE_PHRASE_JUGEMENT = new RegExp([
  String.raw`\brenfor(?:ce|cent|cer|[cç]ant)\s+(?:sa|la|leur|son|l['’])\s*(?:position|attractivit[ée]|r[ée]putation|statut|place|image|rayonnement)`,
  String.raw`\bconfirme(?:nt|r)?\s+(?:la\s+place|sa\s+place|son\s+r[ôo]le|le\s+statut|son\s+statut|l['’][ée]mergence)`,
  String.raw`\bfait\s+figure\s+de\s+r[ée]f[ée]rence\b`,
  String.raw`\breste\s+une?\s+(?:salle|adresse|lieu|valeur|r[ée]f[ée]rence)\s+(?:incontournable|s[ûu]re|phare|majeure?)`,
  String.raw`\bconsid[ée]r[ée]e?s?\s+comme\s+(?:l['’]une?|le|la|un|une)\s+(?:des\s+)?(?:plus|meilleur|principa|grand|r[ée]f)`,
  String.raw`\b(?:lieu|label|salle|club|adresse|rendez-vous|r[ée]f[ée]rence)\s+(?:de|d['’])\s*r[ée]f[ée]rence\b`,
  String.raw`\best\s+(?:reconnue?s?|r[ée]put[ée]e?s?)\s+pour\b`,
  String.raw`\bpromet(?:tent)?\s+(?:de\s+|d['’])?(?:une?\s+|des\s+|d['’])?(?:\S+\s+){0,2}?(?:soir[ée]es?|ambiances?|[ée]nergie|exp[ée]rience|parcours|techno|moments?|nuits?|attirer|renforcer|vibrer|faire)`,
  String.raw`\bpromet(?:tent)?\s+(?:une?\s+)?(?:soir[ée]e|nuit)\b`,
].join('|'), 'i');
const RE_ADJ_CREUX = /\s*(?:\ben format XXL\b|\bXXL\b|\bexceptionnel(?:le)?s?\b|\bincontournables?\b|\bimmanquables?\b|\bl[ée]gendaires?\b|\bmythiques?\b|\bembl[ée]matiques?\b|\bimmersi(?:f|ve|fs|ves)\b)/gi;
export const sansAdjectifCreux = (x = '') => String(x || '').replace(/\b(?:la|le|une|un) r[ée]f[ée]rence (?:[\p{L}-]+ )?(?=\p{Lu})/gu, '').replace(/\bfait vibrer (?:les foules|le public|la foule)\b/gi, 'joué').replace(/\bpromet(tent)? (une?|des|d['’]) /gi, (m, pl, art) => `propose${pl ? 'nt' : ''} ${art} `).replace(/\bla plus grande (soir[ée]e|f[êe]te|nuit)\b/gi, 'la $1').replace(/\ble plus grand (festival|[ée]v[ée]nement|rendez-vous|r[ée]veillon|after)\b/gi, 'le $1').replace(/\b(lieux?|dates?|destinations?|rendez-vous|soir[ée]es?|adresses?|salles?) phares?\b/g, '$1').replace(/\s*\btr[èe]s attendue?s?\b/gi, '').replace(/\s+pass(?:e|ent|era|eront) en (?:format )?XXL\b/gi, ' :').replace(/\b(?:un|en) (?:format|version|[ée]dition) XXL\s*,?\s*/gi, '').replace(/\s:\s*:/g, ' :').replace(RE_ADJ_CREUX, '').replace(/,\s*promettant\b[^.!?…]*/gi, '').replace(/\s+([,.!?…:;])/g, (m, c) => (c === ':' || c === ';' ? ` ${c}` : c)).replace(/\s{2,}/g, ' ').trim();
export const sansRemplissage = (texte = '') => String(texte || '').split(/(?<=[.!?…])\s+/).filter((p) => !RE_PHRASE_JUGEMENT.test(p)).map(sansAdjectifCreux).filter(Boolean).join(' ').trim();
export const phrasesSures = (texte = '', a = {}) => { const tel = RE_TEL.test([a.chapo, ...(a.paragraphes || [])].join(' '));
  return sansRemplissage(String(texte || '').split(/(?<=[.!?…])\s+/).filter((p) => !RE_RARETE_ACTU.test(p) && (tel || !RE_RENVOI_ABSENT.test(p))).join(' ').trim()); };
// Panel tour 30 (concurrents : slugs « …-festival-techno-xxl-… », « …-la-plus-grande-soiree-… », « …-soiree-exceptionne-… ») :
// l'adresse d'une actu vient du titre nettoyé de ses jugements ; l'ancienne adresse (titre d'origine) devient un renvoi.
// Panel tour 31 (concurrents : « …-31-decem- », « …-a-be- », « …-tout-ce-qu-il-fa- ») : l'adresse d'une actu est coupée sur un mot
// entier (60 caractères au plus) ; les adresses déjà publiées, coupées en plein mot, renvoient vers la nouvelle (aliasActus).
export const slugAuMot = (x, n = 60) => { const plein = String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (plein.length <= n) return plein; const k = plein.slice(0, n + 1).lastIndexOf('-'); return k > 0 ? plein.slice(0, k) : plein.slice(0, n); };
export const idsActu = (a = {}) => { const j = String(a.date || '').slice(0, 10), net = sansAdjectifCreux(a.titre || a.titreOrigine || ''), orig = a.titreOrigine || a.titre || '';
  const id = `${slugAuMot(net) || 'actu'}-${j}`;
  const anciens = [...new Set([slug(net), slug(orig), slugAuMot(orig)].map((x) => `${x || 'actu'}-${j}`))].filter((x) => x !== id);
  return { id, ...(anciens.length ? { ancien: anciens[0], anciens } : {}) }; };
/** Renvois des adresses d'actus : Map(ancienne adresse → adresse de l'actu gardée, ou '' pour /actus/). */
export function aliasActus(lues = [], { actus = [], ecartees = [] } = {}) {
  const gardees = new Set(actus.map((a) => a.id)), m = new Map(), parTitre = new Map(lues.map((a) => [a.titre, a]));
  for (const a of actus) for (const x of a.anciens || (a.ancien ? [a.ancien] : [])) if (!gardees.has(x)) m.set(x, a.id);
  for (const x of ecartees) { const a = (x.id && lues.find((y) => y.id === x.id)) || parTitre.get(x.titre); if (!a) continue;
    const cible = gardees.has(x.vers) ? x.vers : '';
    for (const id of [a.id, ...(a.anciens || [a.ancien])]) if (id && !gardees.has(id) && !m.has(id)) m.set(id, cible); }
  return m;
}
// 29/12/2026 (relecture des textes affichés : « WAZA™ 👻 » dans l'actu Multi Prizme II, nom d'un compte vérifié repris dans la
// liste des artistes) : aucun emoji dans les actus générées, même règle que les légendes (src/captions.mjs, directeur, 19/11/2026).
// Le filtre passe après le remplacement des pseudos par les noms des comptes ; l'espace laissé avant une virgule est retiré.
const EMOJI_ACTU = /(\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{20E3}\u{200D}])/gu;
export const sansEmojiActu = (t) => String(t).replace(EMOJI_ACTU, '').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([,.)])/g, '$1').trim();
export function actuSure(a = {}, noms = {}) {
  const txt = (v, n = 400) => (typeof v === 'string' ? v.slice(0, n) : ''), lisible = (v, n) => sansEmojiActu(sansPseudo(txt(v, n), noms));
  return {
    cle: txt(a.cle, 200), date: txt(a.date, 40), ajout: txt(a.ajout, 40), type: txt(a.type, 40),
    importance: Number.isFinite(a.importance) ? a.importance : 0, source: /^https?:\/\//.test(a.source || '') ? txt(a.source, 500) : '',
    image: /^https:\/\//.test(a.image || '') ? txt(a.image, 1000) : '', titre: sansAdjectifCreux(lisible(a.titre, 200)), titreOrigine: lisible(a.titre, 200), chapo: sansRemplissage(lisible(a.chapo, 600)),
    paragraphes: Array.isArray(a.paragraphes) ? a.paragraphes.filter((x) => typeof x === 'string').slice(0, 6).map((x) => phrasesSures(sansEmojiActu(sansPseudo(x.slice(0, 1500), noms)), a)).filter(Boolean) : [],
    ville: txt(a.ville, 60),
  };
}
const FORME_PIED = { fr: 'Teufy, société privée monégasque', en: 'Teufy, a private Monegasque company', it: 'Teufy, società privata monegasca', es: 'Teufy, sociedad privada monegasca', zh: 'Teufy，摩纳哥私营公司', ar: 'Teufy، شركة خاصة موناكية' };
const LIB_MAJ = { fr: 'Version ', en: 'Version ', it: 'Versione ', es: 'Versión ', zh: '版本 ', ar: 'الإصدار ' };
// Page « Nouveautés » (20/11/2026, directeur : « une page où tu marques les nouvelles mises à jour, afin que les gens sachent
// quand il y a des nouveautés ») : pour chaque version, un titre et ce qui change pour le visiteur (champ `public`), puis le
// détail (champ `notes`) replié.
const LIB_NOUV = { fr: 'Nouveautés', en: "What's new", it: 'Novità', es: 'Novedades', zh: '新功能', ar: 'الجديد' };
const LIB_NEUF = { fr: 'Nouveau', en: 'New', it: 'Nuovo', es: 'Nuevo', zh: '新', ar: 'جديد' };
function majRecente(jours = 14) { return !!VERSIONS[0]?.date && (Date.now() - Date.parse(`${VERSIONS[0].date}T12:00:00Z`)) / 864e5 <= jours; }
function pageMisesAJour({ lang, t, tr, base, compte, chemin, maj }) {
  const date = (d) => new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }).format(new Date(`${d}T12:00:00Z`));
  const T = (x) => esc(lang === 'fr' ? x : tr(x));
  const carte = (v, i) => `<section class="maj${i === 0 ? ' maj-derniere' : ''}" id="maj-${String(v.numero).replace(/\./g, '-')}">
    <p class="maj-tete"><span class="maj-num">${esc((LIB_MAJ[lang] || LIB_MAJ.fr) + v.numero)}</span>${i === 0 && majRecente() ? `<span class="maj-neuf">${esc(LIB_NEUF[lang] || LIB_NEUF.fr)}</span>` : ''}<time datetime="${esc(v.date)}">${esc(date(v.date))}</time></p>
    ${v.titre ? `<h2>${T(v.titre)}</h2>` : ''}
    <ul>${(v.public || []).map((n) => `<li>${T(n)}</li>`).join('')}</ul>
  </section>`;
  const corps = `<article class="article page-maj">
  <h1>${esc(LIB_NOUV[lang] || LIB_NOUV.fr)}</h1>
  <p>${T('Teufy évolue chaque semaine : nouvelles fonctions, corrections et sécurité. Voici ce qui a changé, version par version.')}</p>
  ${VERSIONS.map(carte).join('\n  ')}
  <p class="maj-suivre">${T('Pour ne rien rater, suis Teufy sur Instagram.')} <a href="https://www.instagram.com/${esc(compte.replace(/^@/, ''))}/" target="_blank" rel="noopener">${esc(compte)}</a></p>
</article>`;
  return gabarit({ lang, t, titre: `${LIB_NOUV[lang] || LIB_NOUV.fr} · Teufy`, description: tr('Les nouveautés de Teufy, version par version : nouvelles fonctions, corrections et sécurité.'), chemin, base, corps, compte, maj, rubriqueNav: 'mises-a-jour/' });
}
// Noms des pages juridiques (et leurs traductions) : src/site-legal.mjs (NOMS_LEGAUX).
function pageLegal({ lang, t, tr, base, compte, T, chemin, maj, cle = 'mentions-legales' }) {
  const C = (PAGES_LEGALES[cle] || LEGAL)(T, compte);
  const corps = `<article class="article">
  <h1>${tr(C.h1)}</h1>
  ${C.blocs.length > 6 ? `<nav class="sommaire-legal" aria-label="${esc(tr('Sommaire'))}"><p>${esc(tr('Sommaire'))}</p><ol>${C.blocs.map(([titre], i) => `<li><a href="#art-${i + 1}">${esc(tr(titre).replace(/^\d+\.\s*/, ''))}</a></li>`).join('')}</ol></nav>` : ''}
  ${C.blocs.map(([titre, ps], i) => `<h2 id="art-${i + 1}">${esc(tr(titre))}</h2>${ps.map((p) => `<p>${esc(tr(p))}</p>`).join('')}`).join('\n  ')}
  <nav class="liens-legaux" aria-label="${esc(tr('Informations légales'))}">${Object.keys(PAGES_LEGALES).filter((k) => k !== cle).map((k) => `<a class="puce" href="${base}${pre(lang)}${k}/">${esc(tr(NOMS_LEGAUX[k]))}</a>`).join('')}</nav>
</article>`;
  return gabarit({ lang, t, titre: tr(C.titre), description: tr(C.desc || C.blocs[0][1][0]), chemin, base, corps, compte, maj });
}

// Teufy en chiffres (un seul bloc) + modèle économique : données fournies par la direction (config.json → site.entreprise).
function chiffresTeufy({ tr, T, nb }) {
  // 08/12/2026 (panel critique, source de vérité) : seulement des chiffres publiables. Téléchargements, chiffre d'affaires et
  // bénéfice sont des affirmations « à prouver » (projets/teufy/affirmations/registre.yaml) : jamais affichés, même remplis
  // dans config.json. Le nombre de soirées est celui de l'accueil, avec le même périmètre (perimetreSoirees).
  const l = [[String(nb), tr(`soirées à venir ${PERIMETRE_SOIREES}`)], [`${T.nbPartenaires}+`, tr("partenaires : clubs, bars, organisateurs, artistes")]];
  return `<ul class="chiffres chiffres-teufy">${l.map(([v, x], i) => `<li style="--i:${i}"><strong>${esc(v)}</strong><span>${esc(x)}</span></li>`).join('')}</ul>`;
}
// 09/12/2026 (panel tour 8) : ponctuation chinoise (« ， » « 。 ») et arabe (« ، ») pour la forme de la société.
function blocModele({ tr, T, lang = 'fr' }) {
  const m = (T.entreprise?.modele || []).filter((x) => x?.[0]);
  if (!m.length) return '';
  return `<section class="qui entreprise reveal" id="modele">
  <p class="etiquette">${esc(tr('Le modèle'))}</p>
  <h2>${tr('Comment Teufy <em>se finance</em>')}</h2>
  <p>${esc(tr(`Le site est gratuit pour toi. Teufy vit de ${['', 'une activité', 'deux activités', 'trois activités', 'quatre activités', 'cinq activités', 'six activités'][m.length] || `${m.length} activités`}, de la plus importante à la plus petite :`))}</p>
  <ul class="modele">${m.map(([titre, texte], i) => `<li style="--i:${i}"><b>${esc(tr(titre))}</b><span>${esc(tr(texte))}</span></li>`).join('')}</ul>
  ${T.raison_sociale ? `<p class="petit">${esc(T.raison_sociale)}${lang === 'zh' ? '，' : lang === 'ar' ? '، ' : ', '}${esc(tr(T.forme || ''))}${lang === 'zh' ? '。' : '.'}</p>` : ''}
</section>`;
}
// 23/12/2026 (fondateur, source de vérité : chiffres annuels de Teufy publiables) : chiffre d'affaires par année depuis la
// création, et bénéfice quand il est publié (config.json, site.entreprise.historique). Jamais « net ». 2026 ajouté le 23/12/2026
// (fondateur : chiffre exact, sans « environ ») avec un graphique en barres CSS (masqué aux lecteurs d'écran : la liste donne les chiffres exacts).
const LOC_EUR = { fr: 'fr-FR', en: 'en-GB', it: 'it-IT', es: 'es-ES', zh: 'zh-CN', ar: 'ar-u-nu-latn' };
const eurosCourt = (lang, v) => new Intl.NumberFormat(LOC_EUR[lang] || 'fr-FR', { style: 'currency', currency: 'EUR', notation: 'compact', maximumFractionDigits: 0 }).format(v);
const eurosAnnee = (lang, v) => new Intl.NumberFormat(LOC_EUR[lang] || 'fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v);
function blocHistorique({ tr, T, lang = 'fr' }) {
  const h = (T.entreprise?.historique || []).filter((x) => Array.isArray(x) && Number.isFinite(x[1]));
  if (!h.length) return '';
  const l = [...h.map(([an, ca]) => [eurosAnnee(lang, ca), trv(tr, "de chiffre d'affaires en {an}", { an })]),
    ...h.filter((x) => Number.isFinite(x[2])).map(([an, , b]) => [eurosAnnee(lang, b), trv(tr, 'de bénéfice en {an}', { an })])];
  return `<section class="qui entreprise reveal" id="chiffres">
  <p class="etiquette">${esc(tr('Nos chiffres'))}</p>
  <h2>${tr('Teufy, <em>année après année</em>')}</h2>
  <p>${esc(trv(tr, "Créée en {an}, Teufy a vu son chiffre d'affaires grandir chaque année.", { an: h[0][0] }))}</p>
  <style>.histo-teufy{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;height:220px;margin:22px 0 10px}.histo-teufy>div{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;min-width:0}.histo-teufy i{display:block;width:100%;max-width:56px;height:calc(var(--h) * .7);background:var(--corail);border-radius:6px 6px 0 0}.histo-v{font-size:.8125rem;font-weight:700;margin-bottom:6px;white-space:nowrap;font-variant-numeric:tabular-nums}.histo-an{font-size:.8125rem;opacity:.8;margin-top:6px;padding-top:6px;border-top:1px solid #ffffff2e;width:100%;text-align:center}</style><div class="histo-teufy" aria-hidden="true">${h.map(([an, ca]) => `<div><span class="histo-v">${esc(eurosCourt(lang, ca))}</span><i style="--h:${Math.max(2, Math.round((ca / Math.max(...h.map((x) => x[1]))) * 1000) / 10)}%"></i><span class="histo-an">${an}</span></div>`).join('')}</div>
  <ul class="chiffres chiffres-teufy">${l.map(([v, x], i) => `<li style="--i:${i}"><strong>${esc(v)}</strong><span>${esc(x)}</span></li>`).join('')}</ul>
</section>`;
}
// Taille de l'équipe (« une dizaine de personnes ») : chiffre `publiable: false` dans la source de vérité (08/12/2026,
// panel critique). Retirée des textes de la page « Qui sommes-nous » dans les 6 langues (bio du directeur, description).
const RE_TAILLE_EQUIPE = /dizaine|about ten|decina|decena|约十人|عشرة/;
export function sansTailleEquipe(x) {
  const s = String(x || '');
  if (!RE_TAILLE_EQUIPE.test(s)) return s;
  const r = s
    .replace(/, une équipe d'une dizaine de personnes et plus de /, ', avec plus de ')
    .replace(/, a team of about ten people and /, ', with ')
    .replace(/, un team di una decina di persone e oltre /, ', con oltre ')
    .replace(/, un equipo de una decena de personas y más de /, ', con más de ')
    .replace(/，约十人团队，/, '，')
    .replace(/، مع فريق من نحو عشرة أشخاص وأكثر من /, '، مع أكثر من ');
  // Bio : la phrase qui donne la taille de l'équipe saute entière.
  if (!RE_TAILLE_EQUIPE.test(r)) return r;
  return r.split(/(?<=[.。])\s*/).filter((p) => p && !RE_TAILLE_EQUIPE.test(p)).reduce((a, p) => (a && !a.endsWith('。') ? `${a} ${p}` : a + p), '').trim();
}
function aPropos({ lang, t, tr, base, compte, T, chemin, nb, maj, partenaires, posts }) {
  const initiales = T.directeur.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  const bio = sansTailleEquipe(lang === 'fr' && T.directeur_bio ? T.directeur_bio : t.bio);
  const ctx = { lang, t, tr, base, T, partenaires };
  const METHODE = [
    ['On repère tout', "Billetteries, clubs, organisateurs, agendas des villes, comptes Instagram : chaque jour, on passe tout en revue pour ne rien rater."],
    // 08/12/2026 (panel tour 6) : la promesse d’une source citée sur toutes les fiches était fausse (7 fiches sans billetterie ni page officielle connue).
    ['Source citée', "Date, heure, lieu, prix : repris de la billetterie ou de la page officielle de la soirée, citée sur la fiche quand elle existe."],
    // 08/12/2026 (panel tour 5) : « chaque soirée renvoie à sa page officielle » était faux (des fiches renvoient vers une
    // recherche web quand aucune billetterie n'est connue) : on écrit ce qui est fait.
    ['On trie', "Doublons retirés, soirées sans source écartées : chaque fiche indique où ses infos ont été relevées."],
  ];
  const h1 = tr('On sort, on trie, et <em>tu ne gardes que le meilleur.</em>') /* relecture du 29/12/2026 : plus de triplet de fragments */, chapo = esc(tr("Teufy, c'est une équipe qui écume chaque semaine les soirées de la Côte d'Azur, notre terrain de jeu, pour ne te garder que les meilleures. Et sur le site, l'Occitanie aussi."));
  // 09/12/2026 (panel tour 10 : en tête de l'a-propos de toutes les langues, une mosaïque de vignettes Instagram écrites en
  // français, « Les afters à Nice », « 4 soirées à ne pas rater ») : la mosaïque n'est montrée qu'en français ; les autres
  // langues ont le haut de page habituel, sans texte incrusté.
  const mosaique = lang === 'fr' ? (posts || []).filter((p) => p.image && existsSync(path.join(ROOT, p.image.replace(/\.jpg$/, '-480.webp')))).slice(0, 6) : [];
  const hero = mosaique.length >= 6 ? `<section class="hero court ap-hero">
  <div class="ap-mosaique" aria-hidden="true">${mosaique.map((p, i) => `<img src="${base}${p.image.replace(/\.jpg$/, '-480.webp')}" alt="" width="480" height="600" ${i < 3 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" style="--i:${i}">`).join('')}</div>
  <div class="hero-texte"><p class="etiquette">${esc(t.apEtiquette)}</p><h1>${h1}</h1><p>${chapo}</p></div>
</section>` : heroCourt({ partage: t.partager, base, photo: null, alt: t.heroAlt, etiquette: t.apEtiquette, k: 7, h1, p: chapo });
  const corps = `${hero}
<section class="qui reveal">
  <p class="etiquette">${esc(tr('Notre méthode'))}</p>
  <h2>${tr('Comment on choisit <em>tes soirées</em>')}</h2>
  ${etapes(METHODE, tr)}
  ${chiffresTeufy({ tr, T, nb })}
</section>
${blocModele({ tr, T, lang })}
${blocHistorique({ tr, T, lang })}
<section class="qui directeur reveal">
  <div class="portrait">${T.photo_directeur ? `${image(base, T.photo_directeur, { alt: T.directeur, sizes: '(min-width:700px) 380px, 340px', attrs: 'loading="lazy" width="900" height="1125"' })}` : `<span>${esc(initiales)}</span>`}</div>
  <div>
    <p class="etiquette">${esc(t.dirEtiquette)}</p>
    <h2>${esc(T.directeur)}</h2>
    <p>${esc(bio)}</p>
${T.directeur_reseaux ? `<p class="reseaux">${T.directeur_reseaux.site ? `<a class="bouton contour" href="${esc(T.directeur_reseaux.site)}" target="_blank" rel="noopener me"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" fill="none" stroke="currentColor" stroke-width="2"/></svg>juniorjoyant.com</a>` : ''}${T.directeur_reseaux.instagram ? `<a class="bouton contour" href="${esc(T.directeur_reseaux.instagram)}" target="_blank" rel="noopener me"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/></svg>Instagram</a>` : ''}${T.directeur_reseaux.linkedin ? `<a class="bouton contour" href="${esc(T.directeur_reseaux.linkedin)}" target="_blank" rel="noopener me"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3zm7 0h3.8v1.5h.06c.53-1 1.83-1.8 3.77-1.8 4 0 4.37 2.4 4.37 5.5v5.8h-4v-5.1c0-1.3 0-2.9-1.8-2.9s-2.2 1.4-2.2 2.8v5.2h-4z"/></svg>LinkedIn</a>` : ''}</p>` : ''}
  </div>
</section>
${blocPartenaires(ctx)}
${blocPros(ctx)}`;
  return gabarit({ lang, t, titre: t.apTitre, description: sansTailleEquipe(t.apDesc(T.directeur, T.nbPartenaires)), chemin, base, corps, compte, maj, ld: [...ldOrganisation(T, compte, t, lang), ...ldEntreprisesFondateur(lang), fil(lang, [['Teufy', ''], [t.qui, chemin]])], image: 'site/img/logo.png' });
}

// Page 404 (GitHub Pages la sert pour toute adresse inconnue : chemins absolus).
function page404(t) {
  const B = new URL(URL_SITE).pathname; // « / » sur le domaine propre, « /teufy-instagram/ » sur GitHub Pages
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(t.e404)} | Teufy</title><meta name="robots" content="noindex"><link rel="icon" type="image/png" sizes="64x64" href="${B}site/img/favicon-fond-64.png"><link rel="stylesheet" href="${B}site/style.min.css"></head>
<body><main class="page-404"><a href="${B}"><img src="${B}site/img/logo-200.webp" alt="Teufy" width="96" height="79"></a><h1>4<em>0</em>4</h1>${LANGUES.map((l) => `<div class="l404" lang="${l}"${l === 'ar' ? ' dir="rtl"' : ''} data-titre="${esc(`${TXT[l].e404 || t.e404} | Teufy`)}"${l === 'fr' ? '' : ' hidden'}><p>${esc(TXT[l].e404p || t.e404p)}</p><p><a class="bouton" href="${B}${pre(l)}#agenda">${esc(TXT[l].e404b || t.e404b)}</a></p></div>`).join('')}
<p class="langues-pied">${LANGUES.map((l) => `<a href="${B}${pre(l)}" hreflang="${l}" lang="${l}">${esc(TXT[l].nom)}</a>`).join(', ')}</p></main><script src="${B}site/page-404.js" defer></script></body></html>
`;
}

// Ancienne adresse d'une fiche (08/12/2026, panel tour 6 : 30 pages en saut immédiat vers l'agenda, titrées « Teufy », sans
// un mot). Fiche renommée (même soirée, nouvelle adresse) : renvoi immédiat (0 s), avec une phrase, un lien et une adresse
// canonique complète. Soirée retirée (annulée, retirée de la source) : 08/12/2026 (panel tour 7 : renvoi tout seul après 20 s,
// axe « meta-refresh » critique, page sans menu ni pied de page, sans nom, date, lieu ni soirée proche) : une vraie page du
// site (gabarit normal), qui rappelle le nom, la date et le lieu quand on les connaît et propose 3 soirées à venir (même ville,
// puis même style, puis les plus proches), sans aucun renvoi automatique. Jamais indexée ; repère pour les outils de test :
// <meta name="teufy-ancienne-fiche" content="retiree|renommee">.
const LIB_PROCHES = { fr: 'Autres soirées à <em>venir</em>', en: 'Other upcoming <em>parties</em>', it: 'Altre serate in <em>arrivo</em>', es: 'Otras fiestas <em>próximas</em>', zh: '其他即将举行的<em>派对</em>', ar: 'سهرات أخرى <em>قادمة</em>' };
const STYLES_SLUG = ['techno', 'house', 'afro', 'latino', 'rap', 'shatta', 'reggaeton', 'amapiano', 'disco', 'trance', 'tekno', 'hardtek', 'kompa', 'zouk', 'dancehall', 'commercial', 'electro', 'jazz', 'rock', 'pop'];
// Soirées brutes des sources par identifiant de fiche (« nom-AAAA-MM-JJ »), pour nommer une fiche retirée.
export const brutesParId = (evs = []) => { const m = new Map(); for (const e of evs) { const n = String(e?.name || '').trim(), j = e?.start ? cle(e.start) : '';
  if (n && j && slug(n)) { const k = `${slug(n)}-${j}`; if (!m.has(k)) m.set(k, { nom: n, ville: String(e.city || '').trim(), lieu: String(e.venue || '').trim() }); } } return m; };
// 09/12/2026 (panel tour 8 : Gare Croisette à Cannes proposée pour un afterwork de Nice) : même lieu d'abord, puis même ville,
// puis même style ; quand la ville est connue, seulement des soirées de cette ville.
export const soireesProches = ({ soirees = [], id = '', ville = '', lieu = '', styles = [], now = new Date() } = {}) => {
  const n = (x) => sansAccent(String(x || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const v = n(ville), li = n(lieu), st = new Set(styles), t0 = now.getTime();
  const avenir = soirees.filter((x) => x.id !== id && Date.parse(x.debut) >= t0);
  // 09/12/2026 (panel tour 9) : ville sans autre soirée (Valbonne, Aix…) : les soirées du même coin (Nice, Cannes…), sinon toutes.
  const zone = VILLES_SEO.find((z) => z.re.test(ville || ''));
  const memeVille = avenir.filter((x) => !v || n(x.ville) === v), memeZone = zone ? avenir.filter((x) => zone.re.test(`${x.ville || ''}`)) : [];
  return (memeVille.length ? memeVille : memeZone.length ? memeZone : avenir)
    .map((x) => [x, (li && n(x.lieu) === li ? 4 : 0) + (v && n(x.ville) === v ? 2 : 0) + ((x.styles || []).some((k) => st.has(k)) ? 1 : 0)])
    .sort((a, b) => b[1] - a[1] || String(a[0].debut).localeCompare(String(b[0].debut))).slice(0, 3).map(([x]) => x);
};
// 09/12/2026 (panel tour 9 : 30/30 pages retirées sans le nom) : noms relus une fois dans les anciennes fiches publiées
// (historique du dépôt, h1 et données Google de la fiche) : contenus/fiches-retirees.json. Pour une adresse dont l'ancienne
// fiche n'existe plus nulle part, le nom écrit dans l'adresse elle-même (« afterwork-06-nice » → « Afterwork 06 nice »),
// sans rien ajouter ; la ville seulement si l'adresse la contient.
const ACCENTS_ADRESSE = { soiree: 'soirée', soirees: 'soirées', etudiante: 'étudiante', etudiant: 'étudiant', echecs: 'échecs', noel: 'Noël', apres: 'après', '1ere': '1ère', fete: 'fête', reveillon: 'réveillon', cafe: 'café', theatre: 'théâtre', ete: 'été' };
// 09/12/2026 (panel tour 10 : « Afterwork 06 nice ») : les villes connues prennent leur majuscule (et leurs traits d'union).
const VILLES_ADRESSE = [['saint tropez', 'Saint-Tropez'], ['saint raphael', 'Saint-Raphaël'], ['juan les pins', 'Juan-les-Pins'], ['cagnes sur mer', 'Cagnes-sur-Mer'],
  ['monte carlo', 'Monte-Carlo'], ['sophia antipolis', 'Sophia Antipolis'], ['la seyne sur mer', 'La Seyne-sur-Mer'], ['aix en provence', 'Aix-en-Provence'],
  ['nice', 'Nice'], ['cannes', 'Cannes'], ['monaco', 'Monaco'], ['antibes', 'Antibes'], ['toulon', 'Toulon'], ['frejus', 'Fréjus'], ['menton', 'Menton'], ['grasse', 'Grasse'],
  ['hyeres', 'Hyères'], ['marseille', 'Marseille'], ['valbonne', 'Valbonne'], ['mandelieu', 'Mandelieu'], ['vallauris', 'Vallauris'], ['beausoleil', 'Beausoleil'],
  ['villefranche', 'Villefranche'], ['sanary', 'Sanary'], ['bandol', 'Bandol'], ['auron', 'Auron'], ['isola', 'Isola'], ['montpellier', 'Montpellier'], ['toulouse', 'Toulouse'], ['perpignan', 'Perpignan']];
const majusculesVilles = (x) => VILLES_ADRESSE.reduce((a, [k, v]) => a.replace(new RegExp(`(^|\\s)${k}(?=\\s|$)`, 'g'), `$1${v}`), x);
// Soirées retirées, pour les actus (panel tour 12) : démenties (contenus/soirees-retirees.json) et fiches encore en ligne
// mais plus au programme (dossier soiree/<id>/ d'une soirée à venir qui n'est plus dans l'agenda). Jamais une soirée
// toujours présente (même jour, même nom).
export function soireesRetirees(soirees = [], now = new Date(), { dossier = path.join(ROOT, 'soiree'), dementies = lire(path.join(ROOT, 'contenus', 'soirees-retirees.json'), {}).soirees || [] } = {}) {
  const ids = new Set(soirees.map((s) => s.id)), jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
  const l = dementies.filter((x) => x && (x.nom || x.url)).map((x) => ({ nom: x.nom || '', jour: String(x.date || '').slice(0, 10), lieu: x.lieu || '', url: x.url || '' }));
  let dirs = []; try { dirs = readdirSync(dossier); } catch {}
  for (const x of dirs) {
    const j = x.match(/-(\d{4}-\d{2}-\d{2})(?:-\d+)?$/)?.[1];
    if (!j || j < jour || ids.has(x)) continue;
    l.push({ nom: nomDepuisId(x), jour: j, lieu: '', url: '', actuelles: soirees.filter((s) => s.jour === j).map((s) => s.nom) });
  }
  return l;
}
export const nomDepuisId = (id = '') => { const m = String(id).replace(/-\d{4}-\d{2}-\d{2}(?:-\d+)?$/, '').split('-').filter(Boolean).map((w) => ACCENTS_ADRESSE[w] || w)
    // Contrôle terrain du 24/12/2026 (« Bonnard club club ») : un mot de type répété deux fois de suite dans l'adresse n'est écrit qu'une fois.
    .filter((w, i, a) => !(w === a[i - 1] && /^(?:club|bar|party|soiree|night|the|le|la|les|de|du|des)$/.test(w)));
  // Panel tour 13 (« Riviera bar crawl Nice s 1 ») : un « s » seul après un mot est un possessif anglais dont l'apostrophe a été
  // perdue dans l'adresse (« nice-s » → « Nice’s », « new-year-s-eve » → « New year’s eve »).
  if (!m.length) return ''; const x = majusculesVilles(m.join(' ')).replace(/([a-z]{2,}) s(?= |$)/gi, '$1’s'); return x.charAt(0).toUpperCase() + x.slice(1); };
// 09/12/2026 (panel tour 10 : titres « · 245 Rte · Teufy », « · 23 Cours · Teufy ») : un « lieu » qui commence par un numéro ou un
// type de voie est un bout d'adresse, pas le nom d'un lieu : il est écarté (la ville seule reste).
export const lieuValide = (l) => { const x = String(l || '').trim(); return /^\d|^(rte|route|bd|boulevard|av|ave|avenue|cours|rue|r|chemin|ch|che|impasse|imp|all[ée]e|place|pl|quai|promenade|prom|traverse|trav|mont[ée]e|corniche|square|sq|lieu[- ]dit|zone|za|zi|rn|rd|d\d+)\b\.?(?!\s+(?:club|bar|caf[ée]|lounge|restaurant)\b)/i.test(x) ? '' : x; };
export const villeDepuisId = (id = '') => { const mots = String(id).replace(/-\d{4}-\d{2}-\d{2}(?:-\d+)?$/, '').split('-');
  const z = VILLES_SEO.find((v) => mots[mots.length - 1] === v.cle); return z ? (TXT.fr.villes?.[z.cle === 'antibes' ? 'antibesCourt' : z.cle] || '') : ''; }; // ville en dernier mot seulement (« naughty-or-nice-… » n'est pas à Nice)
// 09/12/2026 (panel tour 11 : titres d'onglet coupés au milieu, « · Palais des · Teufy », « n'est · Teufy ») : le lieu est retiré
// d'abord ; si c'est encore trop long, seul le nom de la soirée est raccourci, avec « … », et la phrase reste entière.
export function titreRetiree({ t, nom = '', ou = '', max = TITRE_MAX }) {
  const titre = nom ? t.retireeNom(nom) : t.retireeTitre, fin = ' · Teufy';
  if (`${titre}${ou ? ` · ${ou}` : ''}${fin}`.length <= max) return `${titre}${ou ? ` · ${ou}` : ''}${fin}`;
  if (`${titre}${fin}`.length <= max || !nom) return `${titre}${fin}`;
  return `${t.retireeNom(`${couperMot(nom, Math.max(12, max - fin.length - t.retireeNom('').length - 1))}…`)}${fin}`;
}
// Panel tour 12 (lecteur d'écran : « Afterwork 06 nice », « Nice new year s eve 2026 2027 ») : nom d'une page retirée refait à
// partir de son adresse ou d'un ancien relevé en minuscules : villes en capitales, apostrophe rendue (« year s eve » →
// « Year's Eve »), années « 2026 2027 » → « 2026-2027 », sigles (VIP, DJ, NYE, BDE) ; casse de titre pour un nom anglais.
// Un nom qui a déjà des capitales au milieu est laissé tel quel.
const PETITS_MOTS = /^(de|du|des|la|le|les|et|au|aux|en|sur|of|the|and|a|à|d|l)$/;
export const nomRetirePropre = (nom = '') => { let x = String(nom || '').replace(/\s+/g, ' ').trim().replace(/^[«“"]\s*([^«»“”"]+?)\s*[»”"]$/, '$1') /* audit 14/12 : « « Echoes From Morocco » » (nom déjà entre guillemets) */; if (!x || /\p{Lu}/u.test(x.slice(1))) return x;
  x = majusculesVilles(x.charAt(0).toLowerCase() + x.slice(1)).replace(/\b([a-z]+) s (?=[a-z])/gi, "$1's ").replace(/\b(20\d\d) (20\d\d)\b/g, '$1-$2').replace(/\b(vip|dj|nye|bde)\b/gi, (m) => m.toUpperCase());
  if (/'s\b|\b(new year|eve|night|party|guaranteed|with|the)\b/i.test(x)) x = x.split(' ').map((w, i) => (i && PETITS_MOTS.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
  return x.charAt(0).toUpperCase() + x.slice(1); };
// Panel tour 26 : adresse d'une fiche de lieu fusionnée avec son double. Jamais indexée, canonique vers la fiche gardée.
/** Panel tour 31 : adresses naturelles des pages pros dans chaque langue → page existante (renvoi sans index). */
export const ALIAS_PAGES_LANGUE = { en: { partners: 'partenaires/' }, it: { partner: 'partenaires/' }, es: { socios: 'partenaires/' } };
// 19/12/2026 (Search Console : 934 adresses d'anciennes soirées en 404) : adresse d'une soirée passée. Page minuscule, jamais indexée,
// renvoi immédiat vers l'agenda de la même langue, canonique vers l'accueil de cette langue (une canonique ne porte pas de #).
export const ID_FICHE = /^[a-z0-9][a-z0-9-]*-\d{4}-\d{2}-\d{2}(?:-\d+)?$/;
export const JOURS_PASSEES = 365;
export const passeeAGarder = (jour, now = new Date()) => /^\d{4}-\d{2}-\d{2}$/.test(jour || '') && Date.parse(`${jour}T12:00:00Z`) >= now.getTime() - JOURS_PASSEES * 864e5;
export const soireesPasseesAGarder = (m = {}, now = new Date(), horsZone = {}) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {})
  .filter(([id, jour]) => ID_FICHE.test(id) && id.match(/-(\d{4}-\d{2}-\d{2})(?:-\d+)?$/)?.[1] === jour && passeeAGarder(jour, now) && !Object.hasOwn(horsZone || {}, id)));
// 31/12/2026 : soirées passées hors zone (identifiant → { jour, preuve }), gardées 365 jours comme les autres, pour ne jamais leur
// refaire de page. Une entrée sans preuve écrite est ignorée.
export const archivesHorsZone = (m = {}, now = new Date()) => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {})
  .filter(([id, v]) => ID_FICHE.test(id) && v && typeof v.preuve === 'string' && v.preuve.trim() && id.match(/-(\d{4}-\d{2}-\d{2})(?:-\d+)?$/)?.[1] === v.jour && passeeAGarder(v.jour, now)));
// Rubrique de l'ancienne fiche (fil d'Ariane des données Google : « Agenda », « Ailleurs en France », « Occitanie »).
export function rubriqueAncienneFiche(html) {
  for (const m of String(html || '').matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { const b = [JSON.parse(m[1])].flat().find((x) => x && x['@type'] === 'BreadcrumbList'); const l = b?.itemListElement; const n = Array.isArray(l) && l.length >= 3 ? l.find((i) => i?.position === 2)?.name : ''; if (n) return String(n); } catch { /* données illisibles */ }
  }
  return '';
}
const LIB_TERMINEE = { fr: 'Soirée terminée', en: 'This party is over', it: 'Serata terminata', es: 'Fiesta terminada', zh: '派对已结束', ar: 'انتهت الحفلة' };
export function pageSoireeTerminee({ lang = 'fr', rel = '../../', nom = '' } = {}) {
  const t = TXT[lang] || TXT.fr, url = `${rel}${pre(lang)}#agenda`, csp = "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
  const titre = `${LIB_TERMINEE[lang] || LIB_TERMINEE.fr}${nom ? ` : ${nom}` : ''}`;
  return `<!doctype html><html lang="${lang}"${lang === 'ar' ? ' dir="rtl"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="robots" content="noindex"><meta name="teufy-ancienne-fiche" content="terminee"><meta http-equiv="refresh" content="0; url=${esc(url)}"><link rel="canonical" href="${URL_SITE}${pre(lang)}"><title>${esc(titrePage(`${titre} · Teufy`))}</title></head><body><p>${esc(titre)}.</p><p><a href="${esc(url)}">${esc(t.retireeAgenda)}</a></p></body></html>
`;
}
export function pageAliasLieu({ lang = 'fr', rel = '../../', cible = '', nom = '', type = 'lieu-fusionne' } = {}) {
  // Même politique de sécurité que les autres pages de renvoi (script-src explicite, contrôlé par outils/tester-securite.cjs).
  const url = `${rel}${pre(lang)}${cible}`, csp = "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
  return `<!doctype html><html lang="${lang}"${lang === 'ar' ? ' dir="rtl"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="robots" content="noindex"><meta name="teufy-ancienne-fiche" content="${esc(type)}"><meta http-equiv="refresh" content="0; url=${esc(url)}"><link rel="canonical" href="${URL_SITE}${pre(lang)}${esc(cible)}"><title>${esc(titreSansPoint(`${nom || 'Teufy'} · Teufy`))}</title></head><body><p><a href="${esc(url)}">${esc(nom || cible)}</a></p></body></html>
`;
}
export function pageAncienneFiche({ lang = 'fr', rel = '../../', cible = '#agenda', nom = '', ville = '', lieu = '', id = '', compte = '@teufy_official', soirees = [], now = new Date(), maj = '', styles = [] } = {}) {
  const t = TXT[lang] || TXT.fr, renommee = /^soiree\//.test(cible), url = `${rel}${pre(lang)}${cible}`;
  if (renommee) {
    const csp = "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
    return `<!doctype html><html lang="${lang}"${lang === 'ar' ? ' dir="rtl"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="robots" content="noindex"><meta name="teufy-ancienne-fiche" content="renommee"><meta name="teufy-ville" content="${esc(ville)}">${nom ? `<meta name="teufy-nom" content="${esc(nom)}">` : ''}<meta http-equiv="refresh" content="0; url=${url}"><link rel="canonical" href="${URL_SITE}${pre(lang)}${cible}"><title>${esc(titrePage(`${t.renommee} · Teufy`))}</title><link rel="icon" type="image/png" sizes="64x64" href="${rel}site/img/favicon-fond-64.png"><link rel="stylesheet" href="${rel}site/style.min.css"></head>
<body><main class="article page-retiree"><a href="${rel}${pre(lang)}"><img src="${rel}site/img/logo-200.webp" alt="Teufy" width="96" height="79"></a><h1>${esc(t.renommee)}</h1><p><a class="bouton" href="${url}">${esc(t.renommeeLien)}</a></p></main></body></html>
`;
  }
  lieu = lieuValide(lieu); nom = nomRetirePropre(nom);
  const jour = (id.match(/-(\d{4}-\d{2}-\d{2})(?:-\d+)?$/) || [])[1] || '';
  const quand = jour ? dateLongue(`${jour}T12:00:00Z`, t) : '';
  const ou = [lieu, lieu && sansAccent(lieu).toLowerCase().includes(sansAccent(ville).toLowerCase()) ? '' : ville].filter(Boolean).join(', ');
  const st = styles.length ? styles : STYLES_SLUG.filter((k) => id.split('-').includes(k));
  const proches = soireesProches({ soirees, id, ville, lieu, styles: st, now });
  const bouton = /nouvel-an/.test(cible) ? t.retireeNouvelAn : t.retireeAgenda;
  const titre = nom ? t.retireeNom(nom) : t.retireeTitre;
  const corps = `<article class="article page-retiree">
  <h1>${esc(titre)}</h1>${quand || ou ? `<p class="retiree-infos">${esc([quand, ou].filter(Boolean).join(VIRG(lang)))}</p>` : ''}
  <p>${esc(t.retireeP)}</p>
  <p><a class="bouton" href="${url}">${esc(bouton)}</a></p>
</article>
${proches.length ? `<section class="bloc-large"><h2>${LIB_PROCHES[lang] || LIB_PROCHES.fr}</h2><div class="grille">${proches.map((x) => carte(x, { t, base: rel, lang })).join('')}</div></section>` : ''}`;
  const html = gabarit({ lang, t, titre: titreRetiree({ t, nom, ou }), description: `${titre}. ${t.retireeP}`, chemin: `soiree/${id}/`, base: rel, corps, compte, maj });
  const reperes = `<meta name="robots" content="noindex"><meta name="teufy-ancienne-fiche" content="retiree"><meta name="teufy-ville" content="${esc(ville)}">${nom ? `<meta name="teufy-nom" content="${esc(nom)}">` : ''}${lieu ? `<meta name="teufy-lieu" content="${esc(lieu)}">` : ''}${st.length ? `<meta name="teufy-styles" content="${esc(st.join(' '))}">` : ''}`;
  return html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n${reperes}`).replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">', '<meta name="robots" content="noindex">');
}
// Infos d'une ancienne page (fiche complète : données Google de l'événement ; page « retirée » : ses repères), pour la page
// qui la remplace. Rien n'est deviné : un champ absent reste vide.
export function infosAncienneFiche(html) {
  const h0 = String(html || ''), meta = (n) => (h0.match(new RegExp(`<meta name="teufy-${n}" content="([^"]*)"`)) || [])[1];
  const dec = (x) => String(x || '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  let ev = null;
  for (const m of h0.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { const j = JSON.parse(m[1]); ev = [j].flat().find((x) => x && x['@type'] === 'Event'); if (ev) break; } catch { /* données illisibles */ }
  }
  return { nom: nomAncienneFiche(h0) || dec(ev?.name || '').trim(), ville: dec(meta('ville') ?? ev?.location?.address?.addressLocality ?? ''), lieu: dec(meta('lieu') ?? (ev?.location?.name && ev.location.name !== ev?.location?.address?.addressLocality ? ev.location.name : '')), styles: (meta('styles') || '').split(' ').filter(Boolean) };
}
// Nom de la soirée lu dans son ancienne page (fiche : <h1> ; page d'ancienne fiche : meta teufy-nom), entités décodées.
export const nomAncienneFiche = (html) => { const m = String(html || '').match(/<meta name="teufy-nom" content="([^"]*)"/) || String(html || '').match(/<article class="fiche[\s\S]*?<h1>([^<]{1,160})<\/h1>/);
  return m ? m[1].replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim() : ''; };

// Fonctions de rendu exposées aux tests (tests/panel-fiches.test.mjs) : aucune construction, aucun accès réseau.
// 08/12/2026 (panel tour 4) : pastille vide vers /artistes/undefined/ (Rim'K, Bazr Festival : soirées hors Côte dont les
// artistes sont restés de simples noms). Une pastille n'a un lien que si l'artiste a un slug ; un nom seul reste en texte ;
// rien de vide.
function lineUp(s, { tr, base, lang }) {
  const l = (s.artistes || []).map((a) => (typeof a === 'string' ? { nom: a } : a || {})).map((a) => ({ nom: String(a.nom || '').trim(), slug: /^[a-z0-9-]+$/.test(String(a.slug || '')) ? a.slug : '' })).filter((a) => a.nom);
  if (!l.length) return '';
  return `<p class="line-up"><span class="pied-titre">${esc(tr('Line-up'))}</span>${l.map((a) => (a.slug ? `<a class="puce" href="${base}${pre(lang)}artistes/${a.slug}/">${esc(a.nom)}</a>` : `<span class="puce">${esc(a.nom)}</span>`)).join('')}</p>`;
}

// 08/12/2026 (panel tour 4) : « Pour remplir ta salle, pas juste être vu » (zh « 全场爆满 », salle pleine) promettait un
// résultat que rien ne prouve (aucun bilan publié). Une accroche de formule qui promet une salle pleine est remplacée par ce
// que la formule contient vraiment (plus de contenus, bilan chiffré chaque mois). À reporter dans config.json (tarifs).
export const ACCROCHE_PREMIUM = 'Pour être vu plus souvent, avec un bilan chiffré chaque mois.';
export const accrocheFormule = (f) => { const a = String(f?.accroche || ''); return /remplir (ta|votre|la) salle|salle (pleine|comble)|complet|pack your/i.test(a) ? ACCROCHE_PREMIUM : a; };
// 08/12/2026 (directeur : plus aucune invitation en collaboration Instagram) : un point de formule qui promet une publication
// « en collaboration avec ton compte » dit ce qui est vraiment fait : la publication sur le compte Teufy.
// Panel tour 28 (organisateurs : « verre offert » dans la carte Visibilité) : jamais d'alcool offert dans un point de formule.
export const pointFormule = (x) => String(x || '').replace(/,?\s*publiée?s? en collaboration avec (ton|votre) compte/i, ', publié sur le compte Teufy')
  .replace(/\b(verre|shooter|shot|cocktail|coupe)s? offert?s?/gi, 'entrée offerte');

export const pourTests = { llmsTxt: (o) => llmsTxt(o), blocHistorique: (o) => blocHistorique(o), comptesNav: (c) => { COMPTES_NAV = c || {}; COMPTES_NAV_PRETS = c != null; }, groupesNav: (o) => groupesNav(o), pageAccueil: (o) => page(o), pageLieu: (o) => pageLieu(o), MAX_TARD, miseCompacte: (v) => { MISE_COMPACTE_ORDI = v; }, collage: (...a) => collage(...a), affichesCollage: (l) => { AFFICHES_COLLAGE = l; }, pageAfter: (o) => pageAfter(o), partageActif: (v) => { PARTAGE_ACTIF = v; }, tardifs: (l) => { TARDIFS = l; }, chargerTraductions: () => { TR.cache = lire(TRAD, {}); }, trad, pageMangerTard, blocApres: (o) => blocApres(o), pageAncienneFicheTitre: titreRetiree, agenda, pageStyle, pageArtiste, pageSelection, pageSorties, SELECTIONS, soireesSelection, aPropos, presentationArtiste, pagePresseContact, styleDe, lineUp, vignetteTexte: (v) => { VIGNETTE_TEXTE = v; }, photosLieux: (l) => { PHOTOS_LIEUX = new Map(l.map(([n, f]) => [normLieu(n), f])); }, photoVraieDuLieu, blocProchainesHero, pageSoiree, pageVille: (o) => pageVille(o), pageFestivals: (o) => pageFestivals(o), carte, vignette, chiffresTeufy, pageBienSortir, pageLieux, pageCeSoir, carteLieu, nuitComplete, pageAccessibilite, carteOrga, jsonEvent, carteTardive, yAller, blocTarifs, lieuxSoirAccueil, gabarit, infosPratiques, boutonBillets, pagePartenaire, pageAvantages, pageActu, pageBde, pageLegal: (o) => pageLegal(o) };
