// Contenus éditoriaux du site (en français). Les autres langues sont traduites par l'IA au moment de générer le site
// (cache contenus/traductions.json) : on n'écrit qu'une fois, on corrige ici.
// Règle : rien d'inventé. Pas de chiffre, de prix ou de promesse qu'on ne peut pas tenir.

// --- Styles musicaux : filtres de l'agenda + pages « Soirées techno / shatta / … » (référencement) -------------
export const STYLES = [
  { cle: 'techno', re: /techno|hard ?(groove|techno|core|bounce)|\bacid|\brave\b|\bindus|minimal|tekno|schranz/i /* 03/12/2026 : « travelers », « entrance » ne font plus techno. 08/12/2026 (panel tour 6) : ni la trance / psytrance (Shaï Hulud), ni « aux raves » dans un texte (Mungo's Hi Fi, sound system) */, nom: 'Techno',
    intro: "Hard groove, acid, minimal ou techno industrielle : toutes les soirées techno de Nice, Cannes, Monaco et de la Côte d'Azur, des caves du Vieux-Nice aux open airs, mises à jour chaque jour." },
  { cle: 'house', re: /\b(?:(?:deep|tech|afro|melodic) ?)?house\b|\bdisco\b|\bdeep house\b|\bgarage\b(?![\s-]?rock)|french touch|nu.?disco|balearic/i /* 08/12/2026 (panel tour 6) : « électro » (toute musique électronique : « la scène électro niçoise », Skip The Use) et « garage rock » ne font plus house */, nom: 'House',
    intro: "Deep house, tech house, disco et french touch : les soirées house de la Côte d'Azur, rooftops, beach clubs et clubs, avec horaires, prix et billetterie." },
  { cle: 'afro', re: /afro(?![\s‑-]?latin)|amapiano|afrobeat|afro.?house|ndombolo|coup[ée].?d[ée]cal[ée]|\bkompas?\b|\bkonpa\b|kizomba/i /* 08/12/2026 (panel tour 6) : kompa et kizomba ici, plus dans Shatta (Kompa Raboday, étiquette « Afro · Kompa ») */, nom: 'Afro',
    intro: "Afrobeats, amapiano, afro house : toutes les soirées afro de Nice, Cannes, Antibes et Monaco, mises à jour chaque jour." },
  { cle: 'shatta', re: /shatta|dancehall|bouyon|zouk|soca|antillais|carib/i, nom: 'Shatta et dancehall',
    intro: "Shatta, dancehall, bouyon, kompa et zouk : les soirées caribéennes et shatta de la Côte d'Azur, avec horaires, prix et billetterie." },
  { cle: 'latino', re: /\b(?:reggaeton|(?<!afro[\s‑-]?)latin[oa]?s?(?![\s‑-]?tech)|salsa|bachata|perreo|cumbia|baile|dembow)\b/i /* 08/12/2026 (panel tour 6) : « rythmes afro-latins » et « latin tech » (Ben Carter, afro house) ne font pas latino */, nom: 'Latino et reggaeton',
    intro: "Reggaeton, perreo, salsa et bachata : toutes les soirées latino de Nice, Cannes, Antibes et Monaco, mises à jour chaque jour." },
  { cle: 'rap', re: /\brap\b|hip.?hop|\btrap\b|\bdrill\b|\burban\b|(?<!pop\s)\burbain(?:e|es|s)?\b|^(?![\s\S]*\b(?:soul|funk|blues)\b)[\s\S]*(?:\brnb\b|r&b|r'n'b)/i /* 08/12/2026 (panel tour 6) : le RnB soul / funk / old school (Tiwayo, Nico Pac) et la « pop urbaine » ne sont pas du rap */, nom: 'Rap et RnB',
    intro: "Rap, hip-hop, RnB, trap et drill : les soirées urbaines de la Côte d'Azur et les concerts rap de Nice à Monaco." },
  { cle: 'commercial', re: /commercial|ann[ée]es ?(80|90|2000)|\b(80|90|2000)s?\b|pop|g[ée]n[ée]raliste|open format|hits|tubes|disco ?fever/i, nom: 'Commercial',
    intro: "Hits, années 2000, généraliste et open format : les soirées commerciales de la Côte d'Azur." },
  { cle: 'live', re: /concert|live|jazz|rock|band|groupe|acoustique|showcase/i, nom: 'Concerts live',
    intro: "Concerts, showcases et lives : la musique en vrai sur la Côte d'Azur." },
];
export const PAGES_STYLES = ['techno', 'house', 'afro', 'shatta', 'latino', 'rap'];

// --- Festivals : guide (sans dates inventées : « généralement ») ----------------------------------------------
export const FESTIVALS = [
  { nom: 'Nice Jazz Festival', ville: 'Nice', quand: 'Généralement en juillet', style: 'Jazz, soul, rap, électro', texte: "Le grand festival de l'été à Nice, dans les jardins au bord de la Promenade. Malgré son nom, la programmation va bien au-delà du jazz : soul, funk, rap, pop et électro." },
  { nom: 'Jazz à Juan', ville: 'Juan-les-Pins', quand: 'Généralement en juillet', style: 'Jazz, soul, blues', texte: "Le festival de jazz de Juan-les-Pins, sous les pins face à la mer. Ambiance plus posée, cadre unique, et des soirées qui continuent dans les bars de Juan." },
  { nom: 'Les Nuits du Sud', ville: 'Vence', quand: "Généralement de juillet à début août", style: 'Musiques du monde, latino, afro, reggae', texte: "Le festival des musiques du monde sur la place du Grand Jardin à Vence : on y danse sur du latino, de l'afro, du reggae et de la cumbia." },
  { nom: 'Monte-Carlo Sporting Summer Festival', ville: 'Monaco', quand: "Généralement de juillet à août", style: 'Têtes d\'affiche internationales', texte: "La série de concerts de l'été à la Salle des Étoiles du Sporting Monte-Carlo, avec de très grosses têtes d'affiche internationales. Plus chic, plus cher." },
  { nom: 'Les Plages Électroniques', ville: 'Cannes', quand: "Généralement en été", style: 'Électro, house, techno', texte: "Le rendez-vous électro de l'été à Cannes, sur la plage, les pieds dans le sable, avec des DJ internationaux." },
  { nom: 'Les Nuits Carrées', ville: 'Antibes', quand: "Généralement en début d'été", style: 'Électro, pop, indé', texte: "Un festival à taille humaine au pied du Fort Carré d'Antibes, entre électro, pop et découvertes." },
  { nom: 'Fête de la musique', ville: 'Partout', quand: 'Le 21 juin', style: 'Tous les styles', texte: "Gratuit, partout, toute la nuit : scènes dans les rues de Nice, Cannes, Antibes et Monaco, et soirées spéciales dans les clubs." },
];
export const RENDEZ_VOUS = [
  { nom: 'Carnaval de Nice', quand: 'Généralement en février', texte: "Défilés, batailles de fleurs et soirées : deux semaines de fête dans les rues de Nice." },
  { nom: 'Fête du Citron', ville: 'Menton', quand: 'Généralement en février', texte: "Le grand rendez-vous de Menton, avec ses sculptures géantes d'agrumes et ses corsos." },
  { nom: 'Festival de Cannes', quand: 'Généralement en mai', texte: "Douze jours où Cannes ne dort plus : plages privées, soirées de films et clubs pleins. Beaucoup de soirées sont privées, l'agenda Teufy montre celles qui sont ouvertes." },
  { nom: 'Grand Prix de Monaco', quand: 'Généralement fin mai ou début juin', texte: "Le week-end le plus fou de Monaco : soirées sur le port, sur les yachts et dans les clubs de Monte-Carlo." },
  // Panel tour 13 (09/12/2026) : « 14 juillet » restait en français sur /en/festivals/ ; le nom est traduit (les autres sont des noms propres).
  { nom: '14 juillet', noms: { en: 'Bastille Day (14 July)', it: '14 luglio, festa nazionale', es: '14 de julio, fiesta nacional', zh: '7月14日 法国国庆节', ar: '14 يوليو، العيد الوطني الفرنسي' }, quand: 'Le 14 juillet', texte: "Feux d'artifice sur toute la Côte (Nice, Cannes, Antibes, Monaco) et soirées en plein air." },
];

// --- Pages « pros » ----------------------------------------------------------------------------------------
export const PARTENAIRE = {
  titre: 'Devenir partenaire Teufy · Clubs, organisateurs, BDE, marques',
  desc: "Clubs, bars, beach clubs, organisateurs, festivals, artistes : rejoins les partenaires de Teufy, le guide des soirées de la Côte d'Azur. Agenda en six langues, posts, stories et reels.",
  etiquette: 'Partenaires', h1: 'Fais connaître ta soirée avec <em>Teufy</em>',
  chapo: "Teufy, c'est l'agenda des soirées de la Côte d'Azur et le média Instagram des 18-25 ans qui sortent. On met ta soirée devant les gens qui cherchent où sortir ce soir.",
  pourquoiH2: 'Pourquoi <em>Teufy</em>',
  pourquoi: [
    ["Un public qui sort vraiment", "Les 18-25 ans de Nice, Cannes, Antibes et Monaco qui cherchent leur prochaine soirée, au moment où ils la cherchent."],
    // 08/12/2026 (panel tour 2) : « agenda vérifié chaque jour » est une affirmation à prouver (registre agenda_verifie) :
    // on décrit ce qui est fait, sans promesse.
    ['Les infos de la source officielle', "Date, heure, lieu, prix et lien de billetterie sont repris de la page officielle de la soirée (billetterie ou organisateur), et chaque fiche indique sa source."],
    ['Six langues, Google compris', "Le site est traduit en anglais, italien, espagnol, chinois et arabe, et chaque soirée a sa page optimisée pour Google : les touristes et les étudiants étrangers te trouvent aussi."],
    ['Le lien direct vers ta billetterie', "Le bouton « Billets » envoie directement sur ta page Shotgun, DICE, Weezevent ou ton site."],
  ],
  offreH2: 'Ce que Teufy fait pour <em>toi</em>',
  offre: [
    // 08/12/2026 (panel tour 2) : promesses alignées sur ce qui est vraiment fait (affiche seulement si l'organisateur l'envoie,
    // plus de carrousel du lundi, plus d'invitations en collaboration ni d'annonces de dernière minute : décisions du directeur).
    ["Ta soirée dans l'agenda", "Elle apparaît sur le site (dans 6 langues), dans la page de ta ville et de ton style, avec le plan d'accès au lieu, et ton affiche officielle dès que tu nous l'envoies."],
    ['Les sélections de la semaine', "Chaque semaine, Teufy publie sur Instagram des sélections de soirées (petits prix, techno, week-end). Ta soirée peut y être retenue."],
    ['Stories', "Ta soirée relayée en story sur le compte Teufy, avec ton compte mentionné pour que l'audience arrive chez toi."],
    ['Reels et contenus sur mesure', "Annonce de line-up, ouverture de billetterie, aftermovie, présentation de ton lieu : on en parle ensemble."],
  ],
  pourQuiH2: 'Pour <em>qui</em> ?',
  pourQui: ['Clubs et discothèques', 'Bars et rooftops', 'Beach clubs et plages privées', 'Organisateurs et collectifs', 'Festivals', 'DJ et artistes', 'BDE et associations', 'Marques et lieux'],
  etapesH2: 'Comment ça <em>marche</em>',
  etapes: [
    ['Écris-nous sur Instagram', 'Présente ton lieu ou ton projet, ton compte Instagram et tes prochaines dates.'],
    ['On en parle', "On te propose ce qui colle à ta soirée : agenda, carrousel, story, reel."],
    ['Ta soirée est en ligne', "Elle apparaît sur le site et sur Instagram. Envoie-nous tes nouvelles dates au fil de l'eau."],
  ],
  faq: [
    // Panel tour 29 (organisateurs : « proposition adaptée » alors que la page affiche les prix ; « sous 24 h » et « dans la journée ») :
    // les prix affichés plus haut sont repris (lus dans config.json, {post} et {story}), un seul délai partout (24 h).
    ["Est-ce que c'est payant ?", "L'ajout de ta soirée dans l'agenda est gratuit. Post dédié : {post} HT, story dédiée : {story} HT, formules mensuelles Visibilité et Premium ci-dessus ; reel ou campagne sur devis."],
    ['Comment ajouter ma soirée ?', "Envoie l'affiche, la date, l'heure, le lieu et le lien de billetterie en message à @teufy_official. On l'ajoute à l'agenda."],
    ['Ma soirée est déjà sur Shotgun ou DICE, est-ce utile ?', "Oui : Teufy la montre à des gens qui ne te suivent pas encore, sur Instagram, sur Google et dans six langues, et renvoie directement vers ta billetterie."],
    ['Une information est fausse ou mon affiche a changé', "Écris-nous : on corrige sous 24 h."],
  ],
  cta: 'Devenir partenaire',
};

export const AMBASSADEUR = {
  titre: 'Programme ambassadeur Teufy · Représente la nuit de ta ville',
  desc: "Deviens ambassadeur Teufy à Nice, Cannes, Antibes, Monaco ou dans ton école : repère les soirées, crée du contenu et fais partie de l'équipe du guide des soirées de la Côte d'Azur.",
  etiquette: 'Ambassadeurs', h1: 'Deviens <em>ambassadeur</em> Teufy',
  chapo: "Tu connais toutes les soirées avant tout le monde ? Tu es la personne à qui tes potes demandent « on sort où ce soir ? » Représente Teufy dans ta ville ou ton école.",
  roleH2: 'Le <em>rôle</em>',
  role: [
    ['Repérer', "Tu nous signales les soirées, les nouveaux lieux et les annonces de ta ville ou de ton école avant tout le monde."],
    ['Partager', "Tu relaies les sélections Teufy dans tes groupes, ta promo, ton association."],
    ['Créer', "Si tu aimes ça : photos, vidéos et stories en soirée pour le compte Teufy, avec l'accord des organisateurs."],
    ['Connecter', "Tu nous mets en relation avec les BDE, organisateurs et artistes que tu connais."],
  ],
  avantagesH2: 'Ce que tu y <em>gagnes</em>',
  avantages: [
    ["Faire partie de l'équipe", "Tu rejoins l'équipe Teufy et tu vois comment fonctionne un média de l'événementiel de l'intérieur."],
    ['Une vraie expérience à valoriser', "Repérage, réseaux sociaux, relation avec les organisateurs : de quoi enrichir ton CV, ton portfolio ou ton stage."],
    ['Le réseau', "Tu rencontres les organisateurs, les clubs, les DJ et les partenaires de Teufy."],
    ['Des avantages en soirée', "Quand nos partenaires en proposent : invitations, entrées en liste et réductions, réservées aux ambassadeurs."],
  ],
  profilH2: 'Le <em>profil</em>',
  profil: ['Avoir 18 ans ou plus', "Vivre ou étudier sur la Côte d'Azur (Nice, Cannes, Antibes, Monaco, Menton, Sophia…)", 'Sortir régulièrement et aimer partager les bons plans', 'Être actif sur Instagram', 'Être fiable : on ne relaie que des informations vérifiées'],
  candidatureH2: 'Comment <em>postuler</em>',
  candidature: "Envoie-nous un message sur Instagram avec : ton prénom, ton âge, ta ville, ton école ou ton travail, ton compte Instagram et en deux phrases pourquoi tu veux représenter Teufy.",
  cta: 'Postuler sur Instagram',
};

// Panel tour 29 (organisateurs : page BDE en « vous », formulaire en « tu ») : « tu » partout, comme le reste du site (traductions
// reprises de celles des anciennes phrases, même sens, dans contenus/traductions.json).
export const BDE = {
  titre: 'BDE et associations étudiantes · Partenariat Teufy',
  desc: "BDE, BDS, associations étudiantes de Nice, Sophia Antipolis, Cannes et Monaco : fais connaître tes soirées gratuitement sur Teufy et organise tes événements avec nos partenaires.",
  etiquette: 'BDE et associations', h1: 'Tes soirées étudiantes, <em>en grand</em>',
  chapo: "BDE, BDS, BDA, associations d'Université Côte d'Azur, de Sophia Antipolis, des écoles de Nice, Cannes et Monaco : Teufy t'aide à faire connaître tes soirées et à les organiser.",
  offreH2: 'Ce que Teufy te <em>propose</em>',
  offre: [
    ['Tes soirées dans l\'agenda, gratuitement', "Ta soirée apparaît sur le site, dans la page de ta ville et sur Google, avec le lien vers ta billetterie (HelloAsso, Shotgun, Weezevent…)."],
    ['Une mise en avant sur Instagram', "Les soirées étudiantes qui se démarquent entrent dans les sélections Teufy, publiées sur le compte Teufy."],
    ['Le bon lieu pour ta soirée', "Teufy travaille avec de nombreux clubs, bars, beach clubs et salles de la Côte : on te met en relation avec ceux qui accueillent des soirées étudiantes."],
    ["Des conditions négociées", "Quand c'est possible, on t'aide à obtenir de meilleures conditions auprès de nos partenaires pour tes événements (privatisation, tarifs de groupe)."],
    ['Un ambassadeur dans ton école', "Un membre du bureau peut devenir ambassadeur Teufy et relayer tes événements en priorité."],
  ],
  etapesH2: 'Comment ça <em>marche</em>',
  etapes: [
    ['Écris-nous', "Nom de l'association, école, compte Instagram et tes prochaines dates."],
    ['On construit ensemble', "Agenda, mise en avant, recherche de lieu : on voit ce dont tu as besoin."],
    ['Tes soirées sont en ligne', "Envoie-nous chaque nouvelle date : on l'ajoute et on la relaie."],
  ],
  soireesH2: 'Les soirées <em>étudiantes</em> à venir',
  cta: 'Écrire à Teufy',
};
export const RE_ETUDIANT = /[ée]tudiant|student|\bbde\b|\bbds\b|erasmus|\besn\b|integ|campus|universit|[ée]cole|skema|edhec|iae|polytech|kedge|ipag|sup de co/i;
export const RE_FESTIVAL = /festival|open ?air|fest\b|plages [ée]lectroniques|nuits (du sud|carr[ée]es)|jazz [àa] juan/i;

// Date de création (source de vérité : mars 2021, décision du fondateur du 15/12/2026) : « 2021-03 » → « mars 2021 ».
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const dateFondation = (f) => { const m = String(f || '').match(/^(\d{4})-(\d{2})/); return m ? `${MOIS_FR[Number(m[2]) - 1]} ${m[1]}` : String(f || ''); };
// Pages juridiques (mentions légales, CGU, CGV, confidentialité, règlement des concours) : src/site-legal.mjs,
// écrites dans les six langues (refonte du 19/12/2026).
export { LEGAL, CGU, CGV, CONFIDENTIALITE, REGLEMENT_CONCOURS, PAGES_LEGALES, NOMS_LEGAUX } from './site-legal.mjs';

// Rubriques « sorties » : uniquement des partenaires de Teufy (identifiés automatiquement, voir src/site.mjs).
export const SORTIES = {
  dates: {
    filtre: (p) => p.date && ['restaurant', 'bar', 'rooftop', 'beach-club', 'activite'].includes(p.categorie) && !/[ée]cole|school|cours|formation|academy|acad[ée]mie|vtc|s[ée]curit/i.test(`${p.nom} ${p.description || ''}`),
    titre: "Les meilleurs endroits pour un date sur la Côte d'Azur · Teufy", desc: "Mont Boron, colline du Château, Parc Phoenix, musées, îles de Lérins, sentiers du littoral et bonnes adresses : où aller en date à Nice, Cannes, Antibes et Monaco.",
    etiquette: 'Pour un date', h1: 'Les meilleurs spots pour un <em>date</em>', p: "Couchers de soleil, balades au bord de l'eau, jardins, musées, escapades : les endroits de la Côte d'Azur qui marchent à tous les coups, et les bonnes adresses de nos partenaires.", photo: 'rooftop',
  },
  restaurants: {
    filtre: (p) => p.categorie === 'restaurant' || (p.categorie === 'beach-club' && /restaurant|cuisine|d[îi]ner|d[ée]jeuner/i.test(p.description || '')),
    titre: "Restaurants partenaires de Teufy sur la Côte d'Azur · Nice, Cannes, Monaco", desc: "Les restaurants partenaires de Teufy à Nice, Cannes, Antibes et Monaco : où dîner avant de sortir.",
    etiquette: 'Restos', h1: 'Où dîner avant de <em>sortir</em>', p: "Les restaurants partenaires de Teufy : pour dîner avant la soirée, entre potes ou en date.", photo: 'terrasse',
  },
  activites: {
    filtre: (p) => p.categorie === 'activite' && !/vtc|s[ée]curit|photograph/i.test(`${p.nom} ${p.description || ''}`),
    titre: "Activités sur la Côte d'Azur : idées de sorties avec les partenaires Teufy", desc: "Activités et sorties entre amis ou en date sur la Côte d'Azur, proposées par les partenaires de Teufy.",
    etiquette: 'Activités', h1: 'Des <em>activités</em> pour changer', p: "Quand tu veux faire autre chose que danser : les activités des partenaires Teufy, entre potes ou en date.", photo: 'rire',
  },
  vide: "La sélection arrive : Teufy identifie ses partenaires un par un. Tu es un restaurant, un bar ou une activité de la Côte ? Rejoins les partenaires Teufy.",
  categories: { restaurant: 'Restaurant', bar: 'Bar', rooftop: 'Rooftop', club: 'Club', 'beach-club': 'Plage et beach club', activite: 'Activité', hotel: 'Hôtel', organisateur: 'Organisateur', festival: 'Festival', artiste: 'Artiste', media: 'Média', marque: 'Marque', service: 'Service', pub: 'Pub', autre: 'Partenaire' }, // panel tour 30 : « Naya Cannes » (service) et les pubs avaient une catégorie vide
};

// Spots pour un date : de vrais lieux (pas que des partenaires), choisis à la main. Pas d'horaires ni de prix : ils changent.
export const SPOTS_DATE = [
  { titre: 'Couchers de soleil et vues', lieux: [
    ['Colline du Château', 'Nice', "La vue sur la Baie des Anges, le port et le Vieux-Nice, à quelques minutes à pied de la Promenade. Parfait au coucher du soleil."],
    ['Mont Boron', 'Nice', "Les sentiers boisés au-dessus du port, les points de vue sur la rade de Villefranche et la mer : calme, large vue sur la mer, idéal pour une balade à deux."],
    ['Le Suquet', 'Cannes', "La vieille ville de Cannes, en haut de ses ruelles : vue sur la baie, le port et les îles de Lérins."],
    ['Mont Faron', 'Toulon', "On monte en téléphérique au-dessus de la rade de Toulon : panorama sur la mer et la ville."],
  ] },
  { titre: 'Balades au bord de la mer', lieux: [
    ['Sentier du littoral de Saint-Jean-Cap-Ferrat', 'Saint-Jean-Cap-Ferrat', "Une balade entre pins et criques à l'eau turquoise, avec des coins pour se poser et se baigner."],
    ['Sentier de Tire-Poil, Cap d\'Antibes', 'Antibes', "Le chemin taillé dans la roche face à la mer, au bout du Cap d'Antibes : spectaculaire en fin de journée."],
    ['Promenade des Anglais', 'Nice', "Le grand classique : la promenade au bord de l'eau, une glace, les chaises bleues et le coucher de soleil."],
    ['Rade de Villefranche-sur-Mer', 'Villefranche-sur-Mer', "Une des plus belles rades de la Méditerranée, ses maisons colorées et ses petits restaurants sur le port."],
  ] },
  { titre: 'Parcs et jardins', lieux: [
    ['Parc Phoenix', 'Nice', "Le parc floral de Nice, avec sa grande serre tropicale et ses animaux : une sortie originale et posée."],
    ['Jardin exotique d\'Èze', 'Èze', "Des cactus, la mer à perte de vue et le village perché d'Èze autour : romantique à souhait."],
    ['Jardins de la Villa Ephrussi de Rothschild', 'Saint-Jean-Cap-Ferrat', "Neuf jardins à thème au-dessus de la mer et une villa Belle Époque."],
  ] },
  { titre: 'Musées et culture', lieux: [
    ['MAMAC', 'Nice', "Le Musée d'Art Moderne et d'Art Contemporain de Nice, et sa terrasse sur le toit avec vue sur la ville."],
    ['Musée Matisse', 'Nice', "Dans une villa rouge au milieu des oliviers de Cimiez : l'œuvre de Matisse et un parc parfait pour flâner après."],
    ['Musée Picasso, château Grimaldi', 'Antibes', "Les œuvres de Picasso dans un château au bord de la mer, avec une terrasse sur les remparts."],
    ['Musée océanographique', 'Monaco', "Le musée sur le Rocher, ses aquariums et sa terrasse avec vue sur la mer."],
    ['Fondation Maeght', 'Saint-Paul-de-Vence', "Art moderne dans les pins, puis balade dans le village de Saint-Paul-de-Vence."],
  ] },
  { titre: 'Escapades', lieux: [
    ['Île Sainte-Marguerite, îles de Lérins', 'Cannes', "Quinze minutes de bateau depuis Cannes : pinèdes, criques et pique-nique les pieds dans l'eau."],
    ['Village d\'Èze', 'Èze', "Le village médiéval perché au-dessus de la mer, ses ruelles en pierre et ses terrasses."],
    ['Saint-Paul-de-Vence', 'Saint-Paul-de-Vence', "Le village fortifié des artistes : galeries, remparts et vue sur les collines jusqu'à la mer."],
  ] },
];

// --- FAQ générale (page /faq/) : uniquement des faits établis sur le site ou fournis par la direction ------------------
export const FAQ = {
  titre: 'FAQ Teufy : soirées, billets, codes promo, sources · Teufy',
  desc: "Toutes les réponses sur Teufy : comment on choisit les soirées, où acheter ses billets, les codes promo, nos sources, les favoris, l'Occitanie et comment ajouter ta soirée.",
  etiquette: 'FAQ', h1: 'Toutes tes <em>questions</em>',
  chapo: "Comment on choisit les soirées, où acheter tes billets, à quoi servent les codes promo, d'où viennent nos infos : tout est ici.",
  groupes: [
    ['Teufy', [
      ["C'est quoi Teufy ?", "Teufy, c'est le guide des soirées de la Côte d'Azur et du Var, de Montpellier à Menton. Concrètement : un agenda des soirées mis à jour chaque jour sur teufyparty.com (clubs, bars, beach clubs, collectifs, festivals, soirées étudiantes), un média Instagram (@teufy_official) qui sélectionne les meilleures et une app. L'idée est simple : savoir en 10 secondes où sortir ce soir, à quel prix, et comment y aller. Teufy est une société privée monégasque."],
      ['Quelles villes sont couvertes ?', "Toute la Côte d'Azur, notre cœur : Nice, Cannes, Monaco, Antibes, Juan-les-Pins, Menton, Cagnes-sur-Mer, Saint-Laurent-du-Var… Le Var aussi : Toulon, Hyères, Fréjus, Saint-Raphaël, Saint-Tropez, Sanary, Bandol. Le site présente en plus toute l'Occitanie (Montpellier, Toulouse, Nîmes, Perpignan, Sète…) et les grandes villes de France, dans des rubriques séparées pour ne pas noyer l'agenda de la Côte."],
      ["Le compte Instagram parle aussi de l'Occitanie ?", "Non : le compte Instagram reste 100 % Côte d'Azur et Var. Les soirées d'Occitanie sont uniquement sur le site, dans la rubrique Occitanie (menu Villes)."],
      ['Le site est-il gratuit ?', "Oui, entièrement : pas d'inscription, pas de compte, pas d'abonnement. Tu consultes l'agenda, tu enregistres tes favoris, tu compares les prix, et tu ne paies que ton billet, directement sur la billetterie de la soirée."],
      ['Passer par Teufy coûte plus cher ?', "Non. Le bouton « Billets » t'envoie sur la billetterie officielle et tu paies exactement le prix qu'elle affiche, sans frais ajoutés par Teufy. Quand une soirée est vendue sur plusieurs billetteries, Teufy t'aide même à payer moins cher grâce au comparateur de prix."],
      ['Comment Teufy gagne de l’argent ?', "Surtout grâce à l'investissement dans des événements et des festivals (que Teufy sponsorise) et aux afters coproduits avec d'autres organisateurs de la Côte d'Azur : c'est la plus grosse part des bénéfices. Ensuite : les soirées organisées par Teufy, les partenariats avec des lieux, des organisateurs et des marques, la location de matériel événementiel, et une commission sur les billets vendus grâce à la plateforme, déjà comprise dans le prix. Le site reste gratuit pour toi, et les soirées ne sont pas classées selon qui paie : un partenaire est signalé par un badge. Le détail est sur la page « Qui sommes-nous »."],
    ]],
    ['Trouver sa soirée', [
      ['Comment trouver vite une soirée qui me correspond ?', "Le plus rapide : écris ce que tu veux dans la recherche, comme tu le dirais à un pote. Par exemple « soirée techno ce soir à Cannes », « rap gratuit samedi Toulon » ou « house ce week-end Nice ». Teufy comprend le moment (ce soir, demain, samedi, ce week-end, cette semaine), la ville, le style de musique et le prix (gratuit, pas cher), et applique les bons filtres. S'il n'y a rien d'exact, il te montre les soirées les plus proches et te dit ce qu'il a élargi (une autre date, un autre style…)."],
      ['Je peux combiner plusieurs filtres ?', "Oui. Dans l'agenda (bouton « Chercher » sur mobile), tu peux choisir quand (ce soir, ce week-end, 7 jours, une date précise), une ou plusieurs villes, un ou plusieurs styles, un prix (gratuit, moins de 10 €) et l'accès (près de moi, tram, train, bus, parking), tout en même temps. Le nombre de soirées trouvées s'affiche en direct, et tu peux trier par date, par prix ou par soirées les plus attendues."],
      ['Que trouver sur la page « Ce soir » ?', "Les soirées de ce soir pas encore terminées, les clubs et bars ouverts ce soir (avec un compteur par ville), où manger tard après la soirée et les afters, avec leurs horaires publiés. C'est la page à ouvrir quand tu te décides au dernier moment."],
      ['Comment vous choisissez les soirées ?', "On repère tout ce qui se passe : billetteries, clubs, organisateurs, agendas des villes, comptes Instagram. Chaque fiche indique la page officielle d'où viennent la date, le lieu, le prix et le lien des billets. Une soirée sans source officielle n'est pas publiée."],
      ["L'agenda est mis à jour quand ?", "Chaque jour. Les soirées passées disparaissent automatiquement, les nouvelles arrivent dès qu'elles sont confirmées, et une soirée annulée ou déplacée est corrigée dès qu'on le sait."],
      ["Pourquoi certaines soirées n'ont pas d'affiche ?", "On ne montre que l'affiche officielle de la soirée, et on vérifie qu'elle correspond bien (date, lieu, artistes). Quand on ne la trouve pas ou qu'elle ne correspond pas, on préfère une vignette Teufy plutôt qu'une image trompeuse."],
      ["Une info est fausse ou a changé, je fais comment ?", "Écris-nous sur Instagram (@teufy_official) ou utilise le lien « Signale-la » en bas de chaque soirée : on corrige au plus vite. Avant de partir, vérifie toujours l'heure et le lieu sur la billetterie officielle, qui fait foi."],
    ]],
    ['Billets, prix et bons plans', [
      ['Où j’achète mes billets ?', "Sur la billetterie officielle de la soirée (Shotgun, DICE, Weezevent, Eventbrite, Ticketmaster, site du club…) : le bouton « Billets » de chaque soirée y mène directement, au bon événement. Teufy ne revend pas de billets."],
      ['Le prix affiché est-il le bon ?', "C'est le prix le plus bas constaté sur la billetterie officielle, d'où le « dès … ». Les prix changent souvent (tarifs early, paliers, prix sur place) : le prix final est toujours celui de la billetterie au moment où tu paies."],
      ['C’est quoi « Comparer les prix » ?', "Quand une même soirée est vendue sur plusieurs billetteries, on affiche chacune avec son prix, la moins chère en premier. Tu choisis où acheter."],
      ['Comment marche un code promo ?', "Sur la page de la soirée : copie le code d'un geste, clique sur « Billets », puis colle-le au moment du paiement sur la billetterie. Le bloc indique qui offre le code, la remise, jusqu'à quand il est valable et ses conditions."],
      ['C’est quoi la page Avantages ?', "Les bons plans offerts par nos partenaires aux lecteurs de Teufy : entrée offerte, réduction, code promo… (jamais d'alcool offert). Chaque avantage indique le lieu, les conditions et la date de fin. Il suffit en général de montrer la page ou de donner le code sur place."],
      ['Il y a des soirées gratuites ?', "Oui, beaucoup. Écris « gratuit » dans la recherche ou choisis le filtre « Gratuit », ou ouvre la page Soirées gratuites. Pour les petits budgets, le filtre « Moins de 10 € » est aussi là."],
    ]],
    ['Pratique', [
      ['Comment garder une soirée en favori ?', "Touche le cœur sur la soirée. Tes favoris restent sur ton appareil (pas de compte, rien n'est envoyé à Teufy), les soirées passées en sont retirées toutes seules, et l'onglet « Favoris » les retrouve de n'importe quelle page."],
      ['Je peux envoyer ma sélection à mes potes ?', "Oui. Dans tes favoris, le bouton « Partager ma liste » crée un lien : tes amis voient les mêmes soirées et peuvent les ajouter à leurs favoris en un geste. Sur chaque soirée, le bouton Partager envoie aussi la page sur WhatsApp, Instagram ou par SMS."],
      ['Comment ajouter une soirée à mon agenda ?', "Sur la page de la soirée, « Ajouter au calendrier » télécharge un fichier compatible avec iPhone, Android, Google Agenda et Outlook, avec l'heure, le lieu et le lien des billets."],
      ['Comment venir à la soirée et rentrer ?', "La page de chaque soirée montre le lieu sur un plan, l'itinéraire en transports en commun, et, quand on les connaît, les arrêts de tram, bus et train, les parkings, les vélos en libre-service et la station de taxis la plus proche, avec le temps à pied. Pense au retour avant de sortir : derniers transports, taxi ou VTC, ou un conducteur qui ne boit pas."],
      ['Dress code, âge minimum : où je le vois ?', "Quand le lieu les publie, ils sont affichés sur la page de la soirée et sur la page du lieu (Clubs & bars), avec les horaires et le prix moyen d'un verre. En cas de doute, le lieu ou la billetterie fait foi : prévois toujours une pièce d'identité."],
      ['Le site existe dans d’autres langues ?', "Oui : français, anglais, italien, espagnol, chinois et arabe. Le bouton de langue (FR) est en haut de page."],
      ['Teufy utilise des cookies ?', "Non : Teufy ne dépose aucun cookie. Les visites sont comptées de façon anonyme, sans cookie (GoatCounter). Tes favoris et ta position (« Près de moi ») restent sur ton téléphone. Les détails sont dans la page Confidentialité et cookies."],
    ]],
    ['Organisateurs et pros', [
      ['Comment ajouter ma soirée ?', "Gratuitement : envoie l'affiche, la date et le lien de billetterie par message Instagram (@teufy_official) ou via le formulaire de la page Partenaires. On l'ajoute à l'agenda."],
      ['Quelles sont les formules pour les établissements ?', "Il existe une offre gratuite (ta soirée dans l'agenda) et des formules payantes sans engagement, présentées sur la page Partenaires : Visibilité à 20 € HT par mois, Premium à 50 € HT par mois (la plus complète : post ou reel sur le compte Teufy, stories et bilan chiffré), un post dédié à 40 € HT ou une story dédiée à 15 € HT. Le paiement se fait en ligne et ta mise en avant (badge, logo) s'active automatiquement."],
      ['Comment proposer un avantage à vos lecteurs ?', "Avec le formulaire « Propose ton avantage » de la page Partenaires (une minute) : entrée offerte, code promo, réduction… (jamais d'alcool offert). C'est gratuit, et ton avantage est mis en avant sur la page Avantages et dans nos stories."],
      ['Comment résilier ou retrouver mes factures ?', "Depuis l'espace client accessible sur la page Partenaires (lien « Gérer mon abonnement ») : résiliation en un clic à la fin de la période en cours, carte bancaire et historique des factures."],
      ['Comment devenir ambassadeur ou BDE partenaire ?', "Tout est expliqué sur les pages « Ambassadeurs » et « BDE et associations », avec le formulaire pour candidater."],
      ['Comment vous contacter ?', "Par message Instagram (@teufy_official), le plus rapide, ou par e-mail à teufy.app@gmail.com."],
    ]],
  ],
  sourcesH2: 'Nos <em>sources</em>',
  sourcesP: "Chaque soirée vient d'une source publique, et la page de chaque soirée indique d'où viennent ses infos. Les dates, horaires et prix font toujours foi sur la billetterie officielle.",
  sources: [
    ['Billetteries', 'Shotgun, DICE, Resident Advisor, Eventbrite, Ticketmaster, Weezevent, Bizouk, See Tickets, HelloAsso, Billetweb, Fever, Xceed, Festik, Yurplan.'],
    ['Lieux et organisateurs', "Les sites et comptes Instagram officiels des clubs, bars, beach clubs, collectifs et festivals (comptes vérifiés par Teufy)."],
    ['Agendas officiels', "Offices de tourisme et villes (Nice, Cannes, Monaco, Antibes…), agenda de la région Provence-Alpes-Côte d'Azur."],
    ['Presse locale', 'Nice-Matin, Monaco-Matin, Var-Matin, Midi Libre, La Dépêche et les médias locaux de la nuit.'],
    ['Lieux et transports', 'OpenStreetMap (plans, arrêts, parkings), OpenFreeMap pour les cartes.'],
    ['Photos', "Affiches officielles des soirées, photos de l'équipe Teufy et, pour les spots, photos libres de Wikimedia Commons créditées à leur auteur."],
  ],
};
