// Classe une soirée « techno » ou « commerciale » (house, shatta, afro, électro, rap…)
// à partir du nom, des tags Shotgun/DICE, de la description et du lieu.

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const TECHNO = [
  'techno', 'hard techno', 'hardtechno', 'acid', 'industrial', 'rave', 'warehouse', 'minimal', 'tekno', 'schranz',
  'peak time', 'peaktime', 'hardgroove', 'hard groove', 'ebm', 'hardcore', 'gabber', 'hard dance', 'free party',
  'dark disco', 'melodic techno', 'raw', 'berlin', 'boiler', 'bpm 140', 'hypnotic', 'detroit', 'trance',
];
const COMMERCIAL = [
  'house', 'shatta', 'afro', 'amapiano', 'dancehall', 'reggaeton', 'latino', 'latin', 'rap', 'hip hop', 'hip-hop', 'rnb', 'r&b',
  'electro', 'disco', 'funk', 'commercial', 'generaliste', 'annees 2000', '2000', 'annees 90', '90s', '80s', 'student', 'etudiant',
  'afterwork', 'sunset', 'rooftop', 'brunch', 'pop', 'baile', 'kompa', 'zouk', 'drill', 'urban', 'open format', 'tech house', 'deep house',
  'bachata', 'salsa', 'kizomba', 'soca', 'french touch', 'ladies night', 'girls',
];
// Mots trompeurs : « tech house » est commercial, pas techno.
const FAUX_TECHNO = ['tech house', 'tech-house', 'techhouse'];

export function genreOf(e) {
  const txt = ' ' + norm([e.name, ...(e.tags || []), e.description, e.venue].join(' ')).replace(/[^a-z0-9& ]+/g, ' ') + ' ';
  const has = (w) => txt.includes(' ' + w + ' ') || txt.includes(' ' + w.replace(/ /g, '') + ' ') || (w.length > 5 && txt.includes(w));
  const tagTxt = norm((e.tags || []).join(' '));
  let t = TECHNO.filter(has).length;
  if (FAUX_TECHNO.some((w) => txt.includes(w))) t -= 1;
  if (/techno|hard ?groove|schranz|acid/.test(tagTxt) && !/tech ?house/.test(tagTxt)) t += 2; // tags = info la plus fiable
  const c = COMMERCIAL.filter(has).length;
  if (t > 0 && t >= c) return 'techno';
  return 'commercial';
}

export const isTechno = (e) => genreOf(e) === 'techno';

// Petit libellé de style à afficher sur les visuels (« Afro · Shatta »).
export function styleLabelBrut(e) {
  const txt = norm([e.name, ...(e.tags || []), e.description].join(' '));
  const map = [
    ['hard techno', 'Hard techno'], ['hardgroove', 'Hardgroove'], ['acid', 'Acid'], ['techno', 'Techno'], ['trance', 'Trance'],
    ['tech house', 'Tech house'], ['amapiano', 'Amapiano'], ['shatta', 'Shatta'], ['dancehall', 'Dancehall'], ['afro', 'Afro'],
    ['reggaeton', 'Reggaeton'], ['latino', 'Latino'], ['rap', 'Rap'], ['hip hop', 'Hip-hop'], ['rnb', 'RnB'], ['r&b', 'RnB'],
    ['disco', 'Disco'], ['house', 'House'], ['electro', 'Électro'], ['2000', 'Années 2000'], ['funk', 'Funk'],
  ];
  const out = [];
  for (const [k, label] of map) {
    if (out.length >= 2) break;
    if (txt.includes(k) && !out.some((x) => x.toLowerCase().includes(label.toLowerCase()) || label.toLowerCase().includes(x.toLowerCase()))) out.push(label);
  }
  return out.join(' · ');
}

// Liste des styles affichée dans le bandeau du bas (« Techno, Bass House, Disco »),
// tirée des tags Shotgun/DICE puis du nom et de la description de la soirée.
const GENRES = [
  'Melodic Techno', 'Hard Techno', 'Hardgroove', 'Hard Bounce', 'Acid Techno', 'Industrial', 'Minimal', 'Trance', 'Techno', 'Acid',
  'Afro House', 'Tech House', 'Deep House', 'Bass House', 'Disco House', 'Electro House', 'Progressive House', 'House',
  'Drum & Bass', 'Dubstep', 'Afrobeat', 'Amapiano', 'Afro', 'Shatta', 'Dancehall', 'Reggaeton', 'Baile Funk', 'Latino', 'Kompa', 'Zouk',
  'Hip Hop', 'Rap', 'RnB', 'Jersey Club', 'Disco', 'Funk', 'Électro', 'Variété Française', 'Années 2000', 'Années 80', 'Pop', 'Indie', 'Progressive', 'Club',
];
const LARGES = new Set(['Club', 'Électro', 'Pop', 'Indie', 'Progressive', 'Variété Française']);
const ALIAS = { 'hip-hop': 'hip hop', 'r&b': 'rnb', 'r n b': 'rnb', electro: 'électro', 'variete francaise': 'variété française', 'annees 2000': 'années 2000', '2000s': 'années 2000', 'annees 80': 'années 80', 'dnb': 'drum & bass', 'drum and bass': 'drum & bass', 'hard groove': 'hardgroove', hardbounce: 'hard bounce', hardtechno: 'hard techno' };

// Panel tour 12 (09/12/2026) : « Fête de la Saint-Sylvestre : Drone Show & Nuit du Nouvel An sur la Croisette » affichée
// « ÉLECTRO · POP » (étiquettes « Musiques de films remixées », « Électro-Pop » de la ville) : un spectacle de drones, un feu
// d'artifice ou un son et lumière n'est pas une soirée électro. Sans DJ, club ni concert dans le titre : aucun style musical.
const SPECTACLE_CIEL = /\bdrones?\b|feux? d.artifice|fireworks?|pyrotechni|son (?:et|&) lumi[eè]re|spectacle (?:de )?lumi[eè]res?|\bmapping\b/i;
const NOM_SOIREE_CLUB = /\bdjs?\b|dj set|clubbing|\bclub\b|concert|\blive\b|party|\brave\b|techno|house/i;
// Panel tour 14 (09/12/2026 : « La Grande Nuit de la Saint-Sylvestre sur le Port de Saint-Tropez », rassemblement gratuit de la
// ville autour du feu d'artifice, classé « Commercial » à cause de « musique open format ») : une fête publique gratuite en plein
// air (port, place, quai, plage…) dont l'accroche annonce un feu d'artifice n'a pas de style musical non plus.
const LIEU_PUBLIC = /\b(?:port|place|quais?|plages?|promenade|baie|esplanade|parc|vieux.port|front de mer|croisette)\b/i;
export const spectacleSansStyle = (e = {}) => !NOM_SOIREE_CLUB.test(e.name || '') && (SPECTACLE_CIEL.test(e.name || '')
  || (Number(e.price) === 0 && LIEU_PUBLIC.test(`${e.venue || ''} ${e.name || ''}`) && SPECTACLE_CIEL.test(`${e.accroche || ''}`)));
export function genresListBrut(e, max = 6) {
  if (spectacleSansStyle(e)) return [];
  let txt = ' ' + norm([...(e.tags || []), e.name, e.description].join(' | ')).replace(/[^a-z0-9&|]+/g, ' ') + ' ';
  for (const [a, b] of Object.entries(ALIAS)) txt = txt.split(` ${norm(a).replace(/[^a-z0-9&]+/g, ' ')} `).join(` ${norm(b)} `);
  // 08/12/2026 (panel tour 7 : « DJ RÉVOLTEK » étiqueté Trance alors que ses étiquettes disent d'abord techno, Coachellito
  // « Melodic Techno » alors que la source dit « afro house », « Zona de Perreo » étiquetée Shatta) : les styles sont rangés
  // dans l'ordre où la source les donne (étiquettes d'abord, puis nom et texte), plus dans l'ordre de cette liste. Le
  // texte trouvé est masqué à longueur égale pour garder les positions.
  const trouves = [];
  for (const g of GENRES) {
    const k = ` ${norm(g)} `;
    const i = txt.indexOf(k);
    if (i >= 0) {
      txt = txt.split(k).join(` ${'|'.repeat(k.length - 2)} `);
      if (!trouves.some((o) => norm(o.g).startsWith(norm(g)))) trouves.push({ g, i }); // « Afro » inutile si « Afrobeat »
    }
  }
  // Les mots larges (« Club », « Électro », « Pop »…) passent après les styles précis (« Électro · Techno · Club » pour Brodinski).
  const large = (g) => LARGES.has(g);
  return trouves.sort((a, b) => large(a.g) - large(b.g) || a.i - b.i).slice(0, max).map((x) => x.g);
}

// Techno UNDERGROUND (« Édition Tekno », demande du directeur 12/11/2026) : tekno, hard techno, hardtek, tribe, acid,
// industrial, bounce, rave, gabber, psytrance… jamais la house (melodic, organic, deep, tech house) ni le commercial.
const UNDERGROUND = ['tekno', 'hard techno', 'hardtechno', 'hardtek', 'tribe', 'acid', 'acidcore', 'industrial', 'schranz', 'hardgroove',
  'hard groove', 'bounce', 'rave', 'neorave', 'gabber', 'hardcore', 'free party', 'free-party', 'mental', 'psytrance', 'hard trance',
  'hardtrance', 'forest', 'fast techno', 'dark psy', 'techno'];
const HOUSE = ['house', 'melodic', 'organic', 'deep', 'downtempo', 'dark disco', 'indie dance', 'ambient', 'afro', 'disco', 'funk', 'pop', 'eurodance'];
export function isUnderground(e) {
  if (!isTechno(e)) return false;
  const tags = norm((e.tags || []).join(' | ') || [e.name, e.description].join(' '));
  const u = UNDERGROUND.filter((w) => tags.includes(w)).length;
  const h = HOUSE.filter((w) => tags.includes(w)).length;
  return u > 0 && u > h;
}

// Directeur, 10/12/2026 : « N'invente jamais de données ! Si tu mets un style de musique, c'est que tu l'as vu sur la fiche de
// l'événement en question précisément, sinon tu ne le mets pas » (Xmas Party by Nightcore affichée « Techno & House » alors que le
// programme de L'Antre dit « Hardgroove / Hardbounce »). Styles AFFICHÉS : seulement ceux de la fiche de la soirée (billetterie
// lue directement, soirée saisie à la main, ou étiquettes confirmées par la billetterie : styles_web === false). Soirée trouvée
// par la recherche web (étiquettes et texte écrits par l'IA de recherche) : seulement un style écrit dans son nom, sinon aucun.
export const stylesSurFiche = (e = {}) => !!e.manuel || e.styles_web === false || !(e.source === 'web' || e.styles_web === true);
export const vueStyles = (e = {}) => (stylesSurFiche(e) ? e : { ...e, tags: [], description: '', accroche: '' });
export const genresList = (e, max = 6) => genresListBrut(vueStyles(e), max);
export const styleLabel = (e) => styleLabelBrut(vueStyles(e));

// Phrases du texte (accroche, description) écrites par la recherche web : une phrase qui annonce un style absent du nom de la
// soirée est retirée (directeur, 10/12/2026 : « techno directe et groove » sur DJ Révoltek, « techno sombre et trap » sur Brodinski).
const MOTS_STYLE = [...new Set([...GENRES, 'psytrance', 'psy', 'tekno', 'acid', 'acidcore', 'rave', 'hardgroove', 'hard groove', 'hard bounce', 'hardbounce',
  'schranz', 'tribe', 'trap', 'groove', 'dnb', 'drum and bass', 'dub', 'dubstep', 'reggae', 'soul', 'rnb', 'r&b', 'jazz', 'rock', 'metal', 'electro', 'electronique',
  'berlinoise', 'hardtek', 'hardcore', 'gabber', 'trance', 'minimal', 'deep', 'afro', 'latino', 'latin', 'shatta', 'kompa', 'zouk', 'rap', 'hip hop', 'funk', 'disco', 'pop',
  'industrial', 'industrielle', 'mentalcore', 'breakbeat', 'garage', 'ambient', 'downtempo', 'eurodance', 'variete'].map(norm))];
export const motsStyleDe = (t) => { const x = ` ${norm(t).replace(/[^a-z0-9&]+/g, ' ')} `; return MOTS_STYLE.filter((m) => x.includes(` ${m} `)); };
export function sansStyleNonVerifie(texte, e = {}) {
  if (!texte || stylesSurFiche(e)) return texte;
  const permis = new Set(motsStyleDe(e.name || ''));
  return String(texte).split(/(?<=[.!?…])\s+/).filter((ph) => motsStyleDe(ph).every((m) => permis.has(m))).join(' ').trim();
}
