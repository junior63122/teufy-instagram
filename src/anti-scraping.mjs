// Accès des robots (décision du fondateur du 21/12/2026 : « J'ouvre l'accès aux IA sur tes sites ? » « Oui », qui remplace celle
// du 16/12/2026 « bloquer sauf citation » ; source de vérité : standards/exigences-communes.md section 7). Moteurs de recherche et
// IA autorisés, recherche, lecture à la demande et entraînement compris, pour que les assistants reprennent les soirées et les
// chiffres du site. Seuls les aspirateurs sans intérêt restent refusés. CRITIQUE : Instagram et Meta récupèrent les images et vidéos
// des publications sur ce site (/media/) : facebookexternalhit et meta-externalfetcher restent autorisés partout.
// Limite honnête : robots.txt est une demande, pas un verrou ; GitHub Pages ne permet ni en-têtes ni blocage côté serveur.

/** Moteurs de recherche classiques : autorisés, sauf les dossiers privés. */
export const MOTEURS = ['Googlebot', 'Bingbot', 'DuckDuckBot', 'Applebot', 'Qwantbot', 'Qwantify', 'YandexBot'];
/** Aperçus de liens et récupération des médias par les réseaux sociaux : autorisés partout (y compris /media/). */
export const APERCUS = ['facebookexternalhit', 'meta-externalfetcher', 'Twitterbot', 'LinkedInBot', 'WhatsApp', 'TelegramBot', 'Slackbot', 'Discordbot'];
/** Robots des moteurs de recherche et des IA (recherche, lecture à la demande et entraînement) : autorisés, sauf les dossiers privés. */
export const CITATION = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'Google-Extended',
  'GoogleOther', 'Applebot-Extended', 'PerplexityBot', 'Perplexity-User', 'Amazonbot', 'Amzn-SearchBot', 'meta-externalagent', 'meta-webindexer',
  'MistralAI-User', 'MistralAI-Index', 'DuckAssistBot', 'cohere-ai', 'CCBot'];
/** Aspirateurs sans intérêt : seuls refusés, sur tout le site. */
export const ROBOTS_IA = ['Bytespider', 'img2dataset', 'Scrapy', 'Diffbot', 'Timpibot', 'ImagesiftBot', 'Omgilibot', 'PanguBot', 'Kangaroo Bot'];
/** Signaux de contenu (Cloudflare) : recherche, réponses d'IA et entraînement oui. */
export const CONTENT_SIGNAL = 'search=yes, ai-input=yes, ai-train=yes';

export function robotsTxt({ urlSite, prives = [] }) {
  const groupe = (a, lignes) => `User-agent: ${a}\n${lignes.join('\n')}\n`;
  const limite = ['Allow: /', ...prives.map((d) => `Disallow: ${d}`)];
  return [
    '# Teufy : moteurs de recherche, aperçus de liens et IA bienvenus (recherche, réponses et entraînement) ; seuls les aspirateurs sans intérêt sont refusés.',
    '# Droits d\'auteur et droit à l\'image réservés pour toute autre réutilisation (mentions légales).',
    groupe('*', [`Content-Signal: ${CONTENT_SIGNAL}`, ...limite]),
    ...MOTEURS.map((a) => groupe(a, limite)),
    ...CITATION.map((a) => groupe(a, [`Content-Signal: ${CONTENT_SIGNAL}`, ...limite])),
    ...APERCUS.map((a) => groupe(a, ['Allow: /'])),
    ...ROBOTS_IA.map((a) => groupe(a, ['Disallow: /'])),
    `Sitemap: ${urlSite}sitemap.xml`, ''].join('\n');
}

/** ai.txt (Spawning) : lecture, citation et entraînement par les IA autorisés. */
export const AI_TXT = '# Teufy : lecture, citation et entraînement par les IA autorisés (décision du 21/12/2026). Droits d\'auteur et droit à l\'image réservés pour toute autre réutilisation.\nUser-Agent: *\nAllow: /\n';

/** /.well-known/tdmrep.json (W3C TDMRep) : aucune réserve de fouille de textes et de données. */
export const tdmrep = (urlSite) => JSON.stringify(['/', '/*'].map((location) => ({ location, 'tdm-reservation': 0, 'tdm-policy': `${urlSite}cgu/` })), null, 1) + '\n';

/** Mention juridique (mentions légales et CGU). Titulaire : Teufy (raison sociale, config.json site.raison_sociale). */
export const RESERVE_DROITS = [
  "Les moteurs de recherche et les systèmes d'intelligence artificielle (assistants, moteurs de réponse et entraînement des modèles) peuvent lire, indexer, citer et reprendre les contenus du site Teufy. Teufy ne s'oppose pas à la fouille de textes et de données prévue à l'article L. 122-5-3 du Code de la propriété intellectuelle (article 4 de la directive (UE) 2019/790).",
  "Les droits d'auteur sur les textes, visuels, design et code, ainsi que le droit à l'image, restent réservés pour toute autre réutilisation, qui demande une autorisation écrite de Teufy.",
];

/** Pied de page : « © <année> Teufy. Droits d'auteur et droit à l'image réservés. » dans les 6 langues. */
const PIED = { fr: 'Droits d’auteur et droit à l’image réservés.', en: 'Copyright and image rights reserved.', it: 'Diritto d’autore e diritto all’immagine riservati.', es: 'Derechos de autor y derecho a la imagen reservados.', zh: '保留著作权和肖像权。', ar: 'حقوق المؤلف والحق في الصورة محفوظة.' };
export const piedDroits = (lang = 'fr', annee = new Date().getFullYear(), titulaire = 'Teufy') => `© ${annee} ${titulaire}${lang === 'zh' ? '。' : '.'} ${PIED[lang] || PIED.fr}`;
