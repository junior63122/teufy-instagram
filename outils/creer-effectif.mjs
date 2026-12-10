// Crée l'effectif de l'équipe marketing de Teufy (directeur, 10/12/2026 : « crée-moi une vraie team complète de marketing,
// indépendante du code, avec des personnalités et des goûts différents, qui connaissent le marché de l'événementiel »).
//   node outils/creer-effectif.mjs        → equipe/effectif.json (n'écrase jamais un effectif existant)
//   node outils/creer-effectif.mjs --neuf → recrée tout (perd l'historique : seulement au premier lancement)
// Les noms sont fictifs. Tirage déterministe (même graine = même équipe), puis l'équipe vit : embauches, suspensions et
// départs sont écrits par src/equipe.mjs (bilan hebdomadaire), jamais par ce script.
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const F = path.join(ROOT, 'equipe', 'effectif.json');
if (existsSync(F) && !process.argv.includes('--neuf')) { console.log('equipe/effectif.json existe déjà : rien n’est écrasé (--neuf pour tout recréer).'); process.exit(0); }

let graine = 20261210;
const alea = () => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine / 2147483648; };
const un = (l) => l[Math.floor(alea() * l.length)];
const plusieurs = (l, n) => { const c = [...l]; const o = []; while (o.length < n && c.length) o.push(c.splice(Math.floor(alea() * c.length), 1)[0]); return o; };

const PRENOMS = ['Inès', 'Yanis', 'Léa', 'Karim', 'Chloé', 'Mathis', 'Sarah', 'Noah', 'Camille', 'Adam', 'Manon', 'Rayan', 'Jade', 'Lucas', 'Amira', 'Hugo', 'Lina', 'Théo',
  'Maëlys', 'Nassim', 'Emma', 'Enzo', 'Yasmine', 'Louis', 'Clara', 'Ilyes', 'Zoé', 'Malik', 'Alice', 'Sofiane', 'Louna', 'Gabriel', 'Nour', 'Tom', 'Anaïs', 'Mehdi',
  'Elsa', 'Kylian', 'Salomé', 'Bilal', 'Romane', 'Axel', 'Lou', 'Samy', 'Juliette', 'Ethan', 'Wassim', 'Margaux', 'Diego', 'Aya', 'Nathan', 'Océane', 'Moussa', 'Lisa',
  'Raphaël', 'Kenza', 'Valentin', 'Mélissa', 'Ayoub', 'Agathe', 'Victor', 'Imane', 'Arthur', 'Lilou', 'Jules', 'Fatou', 'Baptiste', 'Solène', 'Amine', 'Héloïse',
  'Maxime', 'Dounia', 'Paul', 'Eva', 'Kevin', 'Nina', 'Quentin', 'Rania', 'Antoine', 'Laura', 'Samuel', 'Inaya', 'Florian', 'Célia', 'Thomas', 'Assia', 'Marius',
  'Leïla', 'Clément', 'Mia', 'Dylan', 'Naël', 'Maya', 'Loïc', 'Sabrina', 'Jordan', 'Pauline', 'Ali', 'Justine', 'Elias'];
const NOMS = ['Moreau', 'Benali', 'Rossi', 'Diallo', 'Lefèvre', 'Haddad', 'Garcia', 'Nguyen', 'Martin', 'Bouzid', 'Fabre', 'Mendy', 'Ferrari', 'Laurent', 'Cohen', 'Roux',
  'Traoré', 'Blanc', 'Amrani', 'Giraud', 'Santos', 'Leroy', 'Kaci', 'Bonnet', 'Lopez', 'Mercier', 'Sow', 'Fontaine', 'Ricci', 'Chevalier', 'Meziane', 'Perrin',
  'Camara', 'Barbier', 'Esposito', 'Dupuis', 'Ouali', 'Marchetti', 'Faure', 'Keita', 'Rolland', 'Saidi', 'Colombo', 'Guerin', 'Ndiaye', 'Bertrand', 'Lambert', 'Torres',
  'Aubert', 'Mansouri', 'Lemoine', 'Pereira', 'Renard', 'Belkacem', 'Arnaud', 'Conti', 'Caron', 'Ba', 'Vidal', 'Hamdi', 'Masson', 'Romano', 'Boyer', 'Chaouch', 'Brun'];

const PERSONNALITES = ['frontal, ne mâche pas ses mots', 'analytique, ne croit que les chiffres', 'créatif, propose toujours trois idées de plus', 'prudent, voit d’abord les risques',
  'provocateur assumé, aime les débats qui piquent', 'perfectionniste, traque le moindre détail', 'rêveur, pense en histoires', 'pragmatique, veut du concret et vite',
  'sceptique, demande toujours la source', 'enthousiaste, contagieux en réunion', 'discret mais redoutable à l’écrit', 'compétitif, veut battre les concurrents',
  'empathique, se met à la place du public', 'iconoclaste, déteste ce qui ressemble à tout le monde', 'méthodique, travaille par listes et tests', 'cash, parfois cassant',
  'fin stratège, pense à six mois', 'obsédé par la tendance de la semaine', 'puriste du design', 'diplomate, cherche le compromis qui marche'];
const GOUTS_MUSIQUE = ['techno', 'hard techno', 'tekno', 'house', 'afro house', 'shatta', 'rap', 'reggaeton', 'disco', 'années 2000', 'drum & bass', 'trance', 'dancehall', 'pop', 'électro'];
const FORMATS = ['carrousels listes', 'reels bruts filmés au téléphone', 'POV et humour', 'micro-trottoirs', 'stories interactives', 'photos de foule', 'affiches officielles',
  'concours', 'memes de soirée', 'vidéos de l’appli en usage', 'avant / après', 'classements et tops', 'coulisses des organisateurs', 'débats qui divisent'];
const DEFAUTS = ['veut trop en faire', 'trop prudent', 'trop technique', 'oublie le budget', 'tombe dans le cliché', 'trop long à l’écrit', 'se fie trop à son instinct',
  'trop attaché à ses propres idées', 'sous-estime le public local', 'fasciné par Paris', 'trop centré sur les chiffres', 'trop dur avec les autres'];
const VEILLE = {
  digital: ['Meta for Creators', 'Later', 'Social Media Today', 'TikTok Creative Center', 'Instagram @creators', 'Hootsuite blog'],
  marketing: ['Shotgun (blog et réseaux)', 'DICE', 'Fever', 'Le Bonbon', 'Think with Google', 'Stratégies'],
  evenementiel: ['Resident Advisor', 'Trax', 'Tsugi', 'Shotgun Côte d’Azur', 'programmations des clubs de Nice, Cannes et Monaco', 'Boiler Room'],
  app: ['App Store et Google Play (classements)', 'AppFigures', 'Sensor Tower (blog)', 'Product Hunt', 'Shotgun et DICE (appli)', 'Lenny’s Newsletter'],
  site: ['Google Search Central', 'web.dev', 'Search Engine Journal', 'Abondance', 'Shotgun et Fever (site)', 'Ahrefs blog'],
  presse: ['Nice-Matin', 'Monaco-Matin', 'Var-Matin', 'Tsugi', 'Le Bonbon Nice', 'France Bleu Azur'],
  polemique: ['X (Twitter) tendances', 'TikTok tendances', 'Reddit r/france', 'Konbini', 'Brut', 'commentaires Instagram des concurrents'],
  communication: ['Le Bonbon', 'Konbini', 'Brut', 'comptes humour soirée', 'Stratégies', 'Meta for Creators'],
  redaction: ['Le Bonbon', 'Konbini', 'Tsugi', 'Trax', 'Nice-Matin', 'Brut'],
  verification: ['billetteries officielles (Shotgun, DICE, Weezevent, Fnac)', 'comptes Instagram officiels des organisateurs', 'sites des salles', 'offices de tourisme'],
  da: ['Behance', 'Dribbble', 'affiches de Boiler Room', 'Pinterest nightlife', 'Shotgun (visuels)', 'Are.na'],
  data: ['Meta Business Suite', 'apprentissage.json de Teufy', 'Social Insider', 'Rival IQ', 'Think with Google'],
  rh: ['Welcome to the Jungle', 'LinkedIn Talent Blog', 'Les Echos Start'],
};

// Pôles demandés par le directeur (au moins) + les fonctions de contrôle qu'il a citées (rédacteurs, journalistes, RH…).
const POLES = [
  { id: 'digital', nom: 'Experts digitaux', n: 40, postes: ['Social media manager', 'Expert Instagram', 'Expert TikTok', 'Growth hacker', 'Expert contenus courts', 'Community manager', 'Expert algorithmes', 'Expert stories'] },
  { id: 'marketing', nom: 'Experts marketing', n: 20, postes: ['Chef de produit marketing', 'Expert acquisition', 'Brand manager', 'Expert fidélisation', 'Expert partenariats', 'Expert offre et prix'] },
  { id: 'evenementiel', nom: 'Experts événementiel', n: 15, postes: ['Programmateur', 'Ancien organisateur de soirées', 'Expert clubbing Côte d’Azur', 'Expert festivals', 'Ancien physio de club', 'Expert scène techno'] },
  { id: 'app', nom: 'Experts communication d’appli mobile', n: 10, postes: ['Expert App Store (ASO)', 'Expert onboarding', 'Expert notifications', 'Expert lancement d’appli'] },
  { id: 'site', nom: 'Experts communication de site internet', n: 20, postes: ['Expert SEO', 'Expert conversion', 'Expert UX writing', 'Expert contenus du site', 'Expert recherche Google', 'Expert pages locales'] },
  { id: 'presse', nom: 'Relations presse', n: 5, postes: ['Attaché de presse', 'Responsable relations médias', 'Expert presse locale'] },
  { id: 'polemique', nom: 'Experts polémique', n: 10, postes: ['Expert débats', 'Expert buzz', 'Expert gestion de bad buzz', 'Expert réactions et commentaires'] },
  { id: 'communication', nom: 'Experts communication', n: 20, postes: ['Chargé de communication', 'Concepteur-rédacteur', 'Expert ton de marque', 'Expert communication jeune public', 'Expert storytelling'] },
  { id: 'redaction', nom: 'Rédaction', n: 8, postes: ['Rédacteur', 'Rédacteur légendes', 'Rédacteur titres', 'Secrétaire de rédaction'] },
  { id: 'verification', nom: 'Journalistes vérificateurs', n: 8, postes: ['Journaliste vérificateur', 'Fact-checker', 'Journaliste agenda'] },
  { id: 'da', nom: 'Direction artistique', n: 6, postes: ['Graphiste', 'Assistant de direction artistique', 'Motion designer', 'Photographe de nuit'] },
  { id: 'data', nom: 'Analyse des résultats', n: 5, postes: ['Data analyst', 'Analyste performance'] },
  { id: 'rh', nom: 'Ressources humaines', n: 3, postes: ['Chargé RH', 'Responsable recrutement'] },
];
// Les responsables valident (directeur : « chaque chose devra être validée par mes responsables »).
const RESPONSABLES = [
  { poste: 'Direction marketing', pole: 'direction', supervise: ['digital', 'marketing', 'evenementiel', 'polemique'], role: 'valide ou refuse chaque post et chaque planning ; tranche les débats' },
  { poste: 'Direction de la communication', pole: 'direction', supervise: ['communication', 'presse', 'app', 'site'], role: 'garant du ton de Teufy, de l’image de marque et des relations avec les organisateurs' },
  { poste: 'Rédaction en chef', pole: 'direction', supervise: ['redaction', 'verification'], role: 'aucune fausse information ne passe : chaque fait d’un post doit venir de la fiche de la soirée' },
  { poste: 'Direction artistique', pole: 'direction', supervise: ['da'], role: 'respect de la DA du flux, qualité visuelle, lisibilité dans la grille' },
  { poste: 'Responsable des données', pole: 'direction', supervise: ['data'], role: 'mesure les résultats de chaque post et la justesse des avis de chacun' },
  { poste: 'Direction des ressources humaines', pole: 'direction', supervise: ['rh'], role: 'objectifs, primes, avertissements, suspensions, licenciements et recrutements' },
];

const vus = new Set();
const nom = () => { for (;;) { const n = `${un(PRENOMS)} ${un(NOMS)}`; if (!vus.has(n)) { vus.add(n); return n; } } };
const slug = (x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const niveau = () => un(['junior', 'confirmé', 'confirmé', 'senior', 'senior', 'expert']);
const membre = (pole, poste, extra = {}) => {
  const n = nom();
  return {
    id: slug(n), nom: n, pole, poste, niveau: extra.niveau || niveau(),
    personnalite: plusieurs(PERSONNALITES, 2).join(' ; '),
    gouts: { musique: plusieurs(GOUTS_MUSIQUE, 2), formats: plusieurs(FORMATS, 2) },
    parti_pris: un(FORMATS.map((f) => `défend les ${f}`).concat(['veut moins de posts mais plus forts', 'veut plus de régularité', 'pousse la techno et la tekno', 'pousse les soirées commerciales', 'veut parler aux étudiants', 'veut viser les 25-30 ans'])),
    defaut: un(DEFAUTS),
    veille: plusieurs(VEILLE[pole] || VEILLE.communication, 3),
    statut: 'actif', score: 50, embauche: '2026-12-10', historique: [],
    ...extra,
  };
};

const effectif = [];
for (const r of RESPONSABLES) effectif.push(membre('direction', r.poste, { niveau: 'direction', supervise: r.supervise, role: r.role }));
for (const p of POLES) for (let i = 0; i < p.n; i++) effectif.push(membre(p.id, i === 0 ? `Chef de pôle ${p.nom.toLowerCase()}` : un(p.postes), i === 0 ? { niveau: 'lead' } : {}));

mkdirSync(path.dirname(F), { recursive: true });
writeFileSync(F, JSON.stringify({
  _note: 'Effectif de l’équipe marketing de Teufy (personnages fictifs joués par l’IA gratuite du robot). Statuts : actif, avertissement, suspendu, licencie. Score de 0 à 100 (50 à l’embauche). Écrit par src/equipe.mjs ; règles dans equipe/CHARTE.md.',
  cree_le: '2026-12-10', poles: Object.fromEntries([['direction', 'Direction'], ...POLES.map((p) => [p.id, p.nom])]), membres: effectif,
}, null, 1) + '\n');
console.log(`${effectif.length} membres écrits dans equipe/effectif.json`);
