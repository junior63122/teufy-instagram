// Protection contre le scraping et l'IA (décision du fondateur du 16/12/2026, « bloquer sauf citation » ; source de vérité :
// standards/exigences-communes.md section 7). Refus de l'entraînement des IA, de la lecture à la demande par les assistants et
// du scraping, SANS sortir des moteurs de recherche classiques (Google, Bing…), sans casser les aperçus de liens, et en restant
// CITÉ avec un lien dans les réponses des moteurs de recherche à IA (OAI-SearchBot, Claude-SearchBot, PerplexityBot…).
// L'essai du 15/12 bloquait aussi ces robots de citation : remplacé. CRITIQUE : Instagram et Meta récupèrent les images et vidéos
// des publications sur ce site (/media/) : facebookexternalhit et meta-externalfetcher restent autorisés partout. Plus de llms.txt.
// Limite honnête : robots.txt et les balises sont des demandes, pas des verrous ; GitHub Pages ne permet ni en-têtes ni blocage
// côté serveur (couches 1 et 2 seulement).

/** Moteurs de recherche classiques : autorisés, sauf les dossiers privés. */
export const MOTEURS = ['Googlebot', 'Bingbot', 'DuckDuckBot', 'Applebot', 'Qwantbot', 'Qwantify', 'YandexBot'];
/** Aperçus de liens et récupération des médias par les réseaux sociaux : autorisés partout (y compris /media/). */
export const APERCUS = ['facebookexternalhit', 'meta-externalfetcher', 'Twitterbot', 'LinkedInBot', 'WhatsApp', 'TelegramBot', 'Slackbot', 'Discordbot'];
/** Robots de citation des moteurs de recherche à IA (réponse avec un lien vers Teufy) : autorisés, sauf les dossiers privés. */
// ChatGPT-User, Claude-User et Perplexity-User (récupération quand un utilisateur pose une question) : autorisés (décision du fondateur du 2026-12-19).
export const CITATION = ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'DuckAssistBot', 'MistralAI-Index', 'Amzn-SearchBot', 'meta-webindexer',
  'ChatGPT-User', 'Claude-User', 'Perplexity-User'];
/** Robots d'entraînement d'IA, agents de lecture à la demande et aspirateurs : refusés sur tout le site. */
export const ROBOTS_IA = ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'Claude-Web',
  'Google-Extended', 'GoogleOther', 'Applebot-Extended', 'meta-externalagent', 'Meta-ExternalAgent', 'FacebookBot',
  'CCBot', 'Bytespider', 'Amazonbot', 'cohere-ai', 'cohere-training-data-crawler', 'Diffbot', 'YouBot', 'MistralAI-Training', 'MistralAI-User',
  'AI2Bot', 'Ai2Bot-Dolma', 'Timpibot', 'ImagesiftBot', 'Omgilibot', 'omgili', 'webzio-extended', 'PanguBot', 'Kangaroo Bot', 'img2dataset', 'Scrapy',
  'DataForSeoBot', 'magpie-crawler', 'Sidetrade indexer bot', 'SemrushBot-OCOB', 'iaskspider/2.0', 'VelenPublicWebCrawler', 'QualifiedBot',
  'TurnitinBot', 'Brightbot 1.0'];
/** Signaux de contenu (Cloudflare) : recherche et réponses d'IA avec citation oui, entraînement non. */
export const CONTENT_SIGNAL = 'search=yes, ai-input=yes, ai-train=no';

export function robotsTxt({ urlSite, prives = [] }) {
  const groupe = (a, lignes) => `User-agent: ${a}\n${lignes.join('\n')}\n`;
  const limite = ['Allow: /', ...prives.map((d) => `Disallow: ${d}`)];
  return [
    '# Teufy : moteurs de recherche, aperçus de liens et citation avec lien par les moteurs à IA bienvenus ; entraînement d\'IA, lecture à la demande et scraping refusés.',
    '# Réserve de fouille de textes et de données : CPI art. L. 122-5-3, directive (UE) 2019/790 art. 4, règlement (UE) 2024/1689 art. 53.',
    groupe('*', [`Content-Signal: ${CONTENT_SIGNAL}`, ...limite]),
    groupe('__usage_ai-training', ['Disallow: /']),
    ...MOTEURS.map((a) => groupe(a, limite)),
    ...CITATION.map((a) => groupe(a, limite)),
    ...APERCUS.map((a) => groupe(a, ['Allow: /'])),
    ...ROBOTS_IA.map((a) => groupe(a, ['Disallow: /'])),
    `Sitemap: ${urlSite}sitemap.xml`, ''].join('\n');
}

/** ai.txt (Spawning) : aucun jeu de données ni entraînement d'IA (la citation avec lien par les moteurs relève de robots.txt). */
export const AI_TXT = '# Teufy : textes, images, vidéos et code de ce site interdits pour les jeux de données et l\'entraînement d\'IA. La citation avec lien par les moteurs de recherche reste permise (robots.txt).\nUser-Agent: *\nDisallow: /\nDisallow: *\n';

/** /.well-known/tdmrep.json (W3C TDMRep) : réserve sur tout le site. */
export const tdmrep = (urlSite) => JSON.stringify(['/', '/*'].map((location) => ({ location, 'tdm-reservation': 1, 'tdm-policy': `${urlSite}cgu/` })), null, 1) + '\n';

/** Réserve juridique (mentions légales et CGU). Titulaire : Teufy (raison sociale, config.json site.raison_sociale). */
export const RESERVE_DROITS = [
  "Les contenus, textes, visuels, design et code du site Teufy sont protégés par le droit d'auteur. Leur reproduction, leur extraction automatisée (scraping), la fouille de textes et de données et leur utilisation pour entraîner un système d'intelligence artificielle sont interdites sans autorisation écrite de Teufy.",
  "L'indexation par les moteurs de recherche, y compris les moteurs de recherche à intelligence artificielle, et la citation des pages avec un lien vers Teufy dans leurs réponses restent permises.",
  "Teufy s'oppose expressément à la fouille de textes et de données de son site, au titre de l'article L. 122-5-3 du Code de la propriété intellectuelle (exception prévue par l'article 4 de la directive (UE) 2019/790) et de l'article 53 du règlement (UE) 2024/1689 sur l'intelligence artificielle. Cette opposition est aussi exprimée de façon lisible par machine (robots.txt, balises des pages, protocole TDMRep).",
];

/** Pied de page : « © <année> Teufy. Reproduction et scraping interdits. » dans les 6 langues. */
const PIED = { fr: 'Reproduction et scraping interdits.', en: 'Reproduction and scraping prohibited.', it: 'Riproduzione e scraping vietati.', es: 'Prohibidos la reproducción y el scraping.', zh: '禁止复制和抓取。', ar: 'يُمنع النسخ والاستخراج الآلي (scraping).' };
export const piedDroits = (lang = 'fr', annee = new Date().getFullYear(), titulaire = 'Teufy') => `© ${annee} ${titulaire}${lang === 'zh' ? '。' : '.'} ${PIED[lang] || PIED.fr}`;
