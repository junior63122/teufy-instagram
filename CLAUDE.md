<!-- source-de-verite:debut -->
## Source de vérité (obligatoire, dans CHAQUE conversation)

Toutes les informations officielles (moi, mes entreprises, ce projet, ses chiffres, prix, clients, marque et décisions) sont dans le dépôt privé :
**https://github.com/junior63122/source-de-verite**

**Au début de chaque tâche :**
1. Si `../source-de-verite` n'existe pas : `git clone https://github.com/junior63122/source-de-verite ../source-de-verite`. Sinon : `git -C ../source-de-verite pull --rebase`.
2. Lis `../source-de-verite/CLAUDE.md` et suis ses règles. Il t'explique comment trouver la fiche de ce projet.

**Pendant la tâche :**
- En cas de différence entre ce dépôt de code et la source de vérité, **c'est la source de vérité qui a raison** : corrige ce dépôt.
- N'écris jamais un chiffre, un prix, un nom de client ou une affirmation qui n'y est pas.

**À la fin de chaque tâche (et dès qu'une info importante apparaît) :**
- Lance **en arrière-plan** un sous-agent de synchronisation (`../source-de-verite/prompts/synchro.md`) qui relit la conversation et le code et met à jour la source de vérité (sections 5 à 8 de son `CLAUDE.md`). **Ne m'attends pas et ne me fais pas attendre** : je continue à te parler pendant ce temps.
- Quand il a fini, dis-moi en 3 lignes ce qu'il a ajouté ou changé, et les conflits à trancher.
- Tout travail long (première synchronisation, audit, corrections en série) se fait en **workflow multi-agents en arrière-plan** (section 8 de son `CLAUDE.md`).

Pour un audit complet de ce projet : suis `../source-de-verite/prompts/crash-test.md`.
<!-- source-de-verite:fin -->

# Teufy — consignes pour les sessions Claude

- Textes destinés au directeur et au site : en français. Pousser directement sur `main` (pas de PR sauf demande).
- **Tous les droits** (directeur, 10/12/2026 : « Tu as tous les droits ! Inscris-le et arrête de me poser des questions de
  droits ») : agir sans demander d'autorisation sur tout le projet (code, site, robots, planning, formats, publications, outils,
  dépôts, déclencheurs). Ne plus jamais poser de question d'autorisation ; décider, faire, puis rendre compte. Seules restent ses
  propres règles écrites ci-dessous (clés secrètes, crédit IA réservé aux robots, validation des visuels de concours, pas de
  collaborations, rien d'inventé), tant qu'il ne les lève pas lui-même.
- **Équipe marketing et validation obligatoire** (directeur, 10/12/2026 : « chaque post doit être critiqué par une équipe complète de
  marketing avant chaque publication, pareil pour la programmation ; tout doit être contrôlé ; chaque chose devra être validée par mes
  responsables ; tu as le droit d'embaucher, de licencier ou de suspendre ; crée des récompenses et des pénalités ; tu as carte
  blanche ») : équipe de 186 personnages (176 à la création) (`equipe/`, charte `equipe/CHARTE.md`, effectif `equipe/effectif.json`), joués par l'IA
  gratuite du robot (`src/equipe.mjs`, `src/equipe-robot.mjs`). Avant chaque post : avis individuels, vérification des faits par un
  journaliste, regard de la DA sur les vrais visuels, débat, validation par la rédaction en chef puis la direction marketing ; refus,
  fait non vérifié ou comité impossible à réunir = **rien n'est publié** (le comité prend un autre des posts préparés, s'il en a approuvé un). Chaque lundi :
  bilan des avis d'après les résultats, salle de rédaction (propositions, critiques), revue du planning, veille, décisions RH
  (avertissement, suspension, licenciement et remplacement, primes, promotions). Claude dirige l'équipe : il lit `equipe/journal.md`
  et `equipe/reunions/` au contrôle quotidien et aux tâches du mardi et du vendredi, reprend les propositions retenues dans le
  planning, et peut embaucher, suspendre ou licencier lui-même (en l'écrivant dans l'historique du membre). Toujours dire que ce sont
  des avis simulés, pas de vraies personnes. Toujours plusieurs posts préparés (3 par passage : le prévu et deux autres formats qui marchent), le comité choisit parmi
  les approuvés (directeur, 11/12/2026 : « prépare toujours plusieurs posts afin que le comité ne se retrouve jamais sans rien à choisir » ;
  « tu peux publier mais le comité contrôle de toute façon »). **Le comité tranche les questions et son rôle est global** (directeur, 11/12/2026 :
  « laisse le comité répondre à ces questions ! Il gère aussi le site web ! Son rôle est global, donc il doit aussi voir s'il y a des choses
  à améliorer, changer ou supprimer sur le site ou autre ») : ne plus poser au directeur les questions de stratégie, de contenu, de planning
  ou de site ; les écrire dans `equipe/questions.json` (question, contexte chiffré, options) : le comité les tranche au passage suivant du
  robot, Claude applique la décision et le dit au directeur. Restent au directeur seulement ses règles écrites (clés, crédit IA, visuels
  de concours, collaborations, rien d'inventé). Chaque lundi, revue du site par l'équipe (`revueSite`, `equipe/site.json` : améliorer,
  changer, supprimer) ; Claude met en œuvre les points retenus qui passent le test des 15 000 personnes (tests, puis rapport). Plus aucune soirée dans deux posts à moins de 10 jours (`src/repetition.mjs`) ; style
  affiché seulement s'il est sur la fiche de la soirée (`stylesSurFiche`, `src/genres.mjs`) ; chaque image en ligne comparée à celle
  préparée après publication (`ecartImage`, `src/instagram.mjs`). **Comité réuni 6 h avant** (directeur, 11/12/2026 : « il devrait se réunir 6 h avant, afin que si un post ne convient pas, il puisse refaire plusieurs passages de création et de réunion ») : dans les 6 h qui précèdent l'heure prévue (`comite_avance_h`, passages horaires dès 9 h UTC), chaque passage prépare et réunit le comité tant qu'aucun post n'est approuvé ; le post approuvé est gardé dans le dépôt et publié tel quel à l'heure (`dejaPrepare`, `src/run.mjs`). **Revue du fonctionnement** (directeur, 11/12/2026 : « le comité aurait dû voir de lui-même que ce n'était pas possible ; il n'a pas fait son job ») : l'équipe examine aussi sa propre organisation (horaires du robot, moment du comité, heure prévue contre heure réelle, échecs : `contexteFonctionnement`, `revueFonctionnement`) chaque lundi et dès qu'un retard de plus de 20 min est constaté ; points dans `equipe/fonctionnement.json`, que Claude met en œuvre comme ceux du site. Avertissements du 11/12 : Adam Renard et Emma Diallo. **Vigie des publications** (directeur, 15/12/2026, après 4 jours sans post : « ils n'ont pas vu que t'avais pas de publications ? les devs du marketing sont payés à rien faire, et les managers alors ?? ») : à chaque passage du robot, sans IA (`alerteSansPublication`, `src/equipe-robot.mjs`), un jour entier sans post dans le fil = alerte dans `equipe/journal.md`, avertissement (-5) à la direction marketing, à la rédaction en chef et au chef de pôle digital, et réunion extraordinaire au passage suivant. Le 15/12 : Adam Renard licencié (remplacé par Rayan Gomez), Diego Sow et Quentin Diallo avertis. **Secours IA du comité** (15/12/2026, le soir même : comité « impossible à réunir », Gemini sans crédit et Groq saturé) : le comité avant publication, et lui seul, passe sur Claude Haiku quand les IA gratuites échouent (`configSecoursComite`, `config.llm.secours_comite`). **Refus du comité = urgence** (directeur, 16/12/2026 : « si le comité ne valide pas un post, ça doit être une urgence ; il faut ultra rapidement un autre post avec les modifs, pour qu'en 10-15 min au plus il valide le post ») : dans le même passage, la légende des posts refusés est réécrite selon les corrections exigées (`reviserLegende`, aucun nombre ajouté), un format pas encore présenté ou le post prévu refait est préparé, et le comité réexamine aussitôt. Puis (même jour : « tant qu'il valide pas ça doit continuer ! pourquoi attendre ? le comité doit être logique, il ne peut pas refuser tous les posts ») : tours sans limite tant que le passage a du temps (75 min, `config.equipe.urgence_fin_passage_min`), puis nouveau passage relancé aussitôt par le workflow (`out/relancer-comite`, jusqu'à 21 h 30 Paris) ; le comité ne refuse que pour une raison bloquante (fait faux ou absent de la fiche, refus de la rédaction en chef, règle du directeur enfreinte), sinon il valide avec ses corrections (`deliberer`, `src/equipe.mjs`). **Passages du robot de 9 h à 14 h UTC** (directeur, 15/12/2026 : « mets des délais logiques ») : le robot de veille (toutes les 30 min) lance le robot Instagram comme un passage automatique s'il n'est pas passé depuis 50 min, pour que le comité ait vraiment ses 6 h. **Réunions extraordinaires** (directeur, 11/12/2026 : « le comité est indépendant ; c'est censé être une vraie entreprise ; ce n'est pas normal qu'il n'ait pas déjà fait des réunions pour voir tout ce qu'il fallait mettre en place, modifier et améliorer ») : `equipe/convocations.json` ; une convocation due est tenue au passage suivant du robot, quel que soit le jour (réunion complète, sans seconde évaluation RH) ; le comité se convoque lui-même quand un point de fonctionnement urgent est retenu (`convoquer`). **Réunion d'amélioration chaque jeudi**, tenue par le comité de lui-même (directeur, 11/12/2026 : « c'est au comité de la faire régulièrement pour tout améliorer ; j'ai pas besoin de compte rendu ») : `reunionReguliereDue` ; pas de compte rendu au directeur, Claude applique les décisions retenues. **Relecteurs et ingénieurs sources** (directeur, 11/12/2026 : « Il faut que tu embauches 4 relecteurs qui relisent chaque article
  ou événement afin de vérifier que les infos sont justes et pas inventées ou manquantes ! Pareil, tu dois créer des développeurs et des
  ingénieurs qui ont pour but de toujours trouver de nouvelles façons d'obtenir de nouvelles sources de soirées en plus, sans que j'aie
  besoin d'intervenir ! ») : 4 relecteurs (pôle `relecture`) et 6 ingénieurs (pôle `ingenierie`), soit 186 personnages. Chaque matin,
  dans le robot « Veille technique » (sans IA) : `src/relecture.mjs` relit chaque soirée des 14 jours et chaque actu contre sa source
  (tous les 3 jours au plus, `contenus/relecture.json` ; source illisible jamais contournée ni confirmée) ; date ou lieu contredit =
  soirée retirée de l'agenda et des posts, prix, heure ou style contredit = champ retiré, actu contredite masquée, manquants dans
  `veille-technique.json` ; `src/nouvelles-sources.mjs` trouve et teste de nouvelles sources (robots.txt respecté, `src/robots.mjs`,
  `contenus/sources-auto.json`), lues ensuite par la collecte ; prime +3 le lundi à l'ingénieur dont la source apporte des soirées publiées.
- Site internet (teufyparty.com, généré par `src/site.mjs`) : à chaque modification importante, appliquer le
  protocole qualité `outils/PROTOCOLE-QUALITE.md` (tests, notes honnêtes sur 100, rapport A à L).
- **Commande « audit »** : quand le directeur écrit simplement `audit` (ou `/audit`), lancer immédiatement l'audit
  intégral décrit dans `outils/PROMPT-AUDIT.md` (prompt complet du directeur) en suivant `.claude/commands/audit.md`.
- Ne jamais demander ni afficher de clé secrète dans la conversation ; ne jamais utiliser une clé trouvée ailleurs.
- Instagram : ne taguer / mentionner que des comptes vérifiés (`src/comptes.mjs`). **Plus aucune invitation en collaboration** (directeur, 08/12/2026 : « arrête de demander tout le monde en collaboration, Jeudi Techno refuse à chaque fois ») : `collaborations.actif: false`, à ne relancer que sur sa demande.
- Pas de fausse rareté (jamais « plus que X places ») ; ne jamais inventer d'informations.
- **Relais Facebook EN PAUSE** (fondateur, 25/12/2026, 21 h 07 : « pour le moment oublie les dernières consignes sur les posts » ; `facebook.actif: false`, à ne relancer que sur sa demande). Fonctionnement prévu (25/12/2026 : « à partir de maintenant il faudra publier sur ces profils Facebook des publications et tout ») : chaque post publié sur Instagram (après validation du comité) part aussi sur la page teufy_official (ID 100254999368619, jamais la page en double vide 100081867996808), même image, carrousel en photos multiples ou vidéo du reel, même légende sans emoji (`src/facebook.mjs`, `config.json` `facebook`) ; une panne Facebook ne bloque ni ne retarde jamais Instagram : notée dans `contenus/facebook.json`, reprise par l'auto-contrôle sans doublon (ID du post Facebook gardé). Le jeton de teufy-bot doit avoir `pages_manage_posts` et `pages_read_engagement`.
- **Crédit IA (Gemini, Claude) réservé aux robots automatiques** (règle du directeur, tous dépôts et tous projets) :
  posts, veille, prospection, site, lancés par l'horaire GitHub ou par le déclencheur externe. Tout le reste (développement,
  demandes faites dans la conversation, lancements manuels) utilise uniquement des solutions gratuites. Ne jamais lancer à
  la main un workflow qui utilise une IA ; tester en local (aucune clé IA ici). Seule exception : quand le directeur écrit
  explicitement que c'est une exception (case « exception_ia » des workflows). Garde-fous dans le code : les workflows
  lancés à la main n'ont pas les clés IA (TEUFY_IA_MANUEL=1) ; seul le workflow « Lieux (images, carte, transports) » peut
  être lancé, il n'a pas de clé IA. Le robot de veille reçoit Gemini et Claude seulement avec la case « horaire » (déclencheur externe) ;
  Groq et Tavily (gratuits) restent permis partout. Reconstruction du site : Groq d'abord, Gemini en secours secondaire ; dépense
  secondaire étalée sur la journée (15 % du budget à 8 h, 75 % à 22 h), le reste gardé pour les publications (24/11/2026).
  Rôles (directeur, 24/11/2026) : Gemini = marketing (images, scénarios et légendes des réels, option `marketing` de `json`) ;
  Claude = analyse et stratégie ; Groq = le quotidien. **Commentaires et messages : le robot modère et répond** (fondateur,
  25/12/2026, 22 h 04, sur la proposition de laisser le robot lire les messages, répondre et corriger les erreurs signalées :
  « fais-le toi-même ») : `src/moderation.mjs`, `config.json` `moderation`, état `contenus/moderation.json`. Commentaires des posts
  Instagram (14 jours), messages privés Instagram, et page Facebook teufy_official (100254999368619, jamais 100081867996808) si
  `facebook.actif`. Spam et insultes masqués, jamais supprimés ; plainte, litige, argent, presse, partenariat, données
  personnelles : aucune réponse, note pour le directeur (`equipe/journal.md`, liste « directeur ») ; signalement d'erreur relu
  contre la source (`src/relecture.mjs`) : erreur confirmée = fiche corrigée (`contenus/relecture.json`) et bonne info dans la
  réponse, sinon « on vérifie », jamais d'affirmation ; question simple : réponse tirée de la fiche, avec le lien du site.
  Semaine de validation jusqu'au 01/01/2027 inclus (`moderation.validation_jusqu_au`) : chaque réponse passe au comité (avis
  simulés) et ne part que s'il la valide ; ensuite, questions simples et corrections confirmées partent seules, le reste au
  comité. IA du comité (Gemini, puis Claude Haiku), passages automatiques seulement, **jamais Groq**. Tutoiement, 2 phrases au
  plus, sans emoji, sans fausse rareté, sans promesse, sans tag ; messages privés seulement dans la fenêtre de 24 h de Meta.
  Permission manquante sur le jeton : une ligne dans `contenus/controle-publication.json` (champ `moderation`), rien ne bloque.
  `src/commentaires.mjs` s'arrête de lui-même quand la modération est active. Historique : jusqu'au 25/12/2026, « Commentaires
  Instagram : le directeur répond lui-même pour le moment. »
- **Les publications passent toujours** (sauf refus du comité marketing, règle du 10/12/2026 ci-dessus) : le plafond IA du jour ne doit jamais empêcher de créer ou de poster
  (TEUFY_PUBLICATION=1 : dépassement du plafond du jour en exception ; sans IA du tout, carrousel des soirées de secours).
- **Série animée Le Grand Débat** (« Et toi, t'aurais fait quoi ? » abandonnée le 16/11/2026) : produire les épisodes avec le moteur de `riviera-studio` et
  les voix ElevenLabs (crédits de l'abonnement Riviera) est autorisé **sans redemander** (directeur, 14/11/2026). Livrer dans
  `media/grand-debat/` (`NN-sujet.mp4` + `.txt` + `.couverture.txt`), après vérification à l'œil et contrôle qualité.
- **Cohérence des posts avec leur titre** (directeur, 18/11/2026) : chaque format a sa promesse (période, genre, prix, « après la
  boîte »…). `src/coherence.mjs` et `src/guide.mjs` (`ouvertApresBoite`) retirent ce qui ne colle pas, et le post est bloqué
  juste avant publication s'il reste une incohérence. Tout nouveau format doit ajouter sa règle et son test.
- **Spots promo de Teufy** (directeur, 18/11/2026 : « minimum 2 par semaine de ce style, des spots créatifs qui ne se
  ressemblent pas, certains sur certaines fonctionnalités, d'autres sur d'autres ; essaie des hooks différents, vois ceux qui
  marchent le mieux et améliore-toi ») : motion design GSAP (`studio/generateur-gsap/`, modèle `promo-teufy/`). Voix ElevenLabs
  (crédits de l'abonnement Riviera) autorisée **sans redemander** (réponse du directeur le 18/11/2026 : « Oui, sans
  redemander »). Livrer dans `media/spot-promo/` (`NN-sujet.mp4` + `.txt` + `.couverture.txt` + `.json`
  `{accroche, fonctionnalites}`) après zone sûre, `controle.py` et vérification à l'œil. Ils passent dans les créneaux promo
  (avant la promo automatique) ; l'apprentissage choisit d'abord le type d'accroche qui marche (`accroche-spot`). Analyse du 24/11/2026 : les
  spots touchent le moins de monde (268 à 524 vues, 3 à 4 s regardées sur 13). **Arrêtés sur Instagram le 25/11/2026**
  (directeur : « ton dernier réel est vraiment horrible, on avait dit qu'on arrêtait les réels comme ça », 249 vues contre
  4 076 pour le carrousel « Sortir à moins de 10 € ») : le mercredi passe en carrousel bon plan « petits prix », plus de spot en
  secours. Les spots déjà faits peuvent servir sur TikTok seulement ; n'en produire de nouveaux que sur demande du directeur. Avant d'en
  produire : `node outils/bilan-spots.mjs`, puis varier accroche, décor, rythme et fonctionnalités par rapport aux précédents.
  Couverture DA avec bouton lecture (vraie photo de `decors/vraies/` depuis le 17/12/2026, `decors/da/` en secours). Chiffres affichés : relevés sur le site le jour même, sinon pas de chiffre.
- **Mise à jour hebdomadaire** (directeur, 19/11/2026 : « toutes les semaines, vois s'il y a des mises à jour à faire, des
  fonctionnalités à rajouter ; contrôle complet, tests de hacking, de pénétration, de contrôle d'accès et de tentative malveillante
  de modification des textes ou images ; si tu trouves des failles, répare-les dans la mise à jour ; mets le numéro de la mise à jour
  sur le site ») : au contrôle complet (un lundi sur deux depuis le 21/12/2026), `node outils/tester-securite.cjs` (site servi par `outils/serveur-local.cjs`),
  `node outils/tester-donnees-piegees.mjs`, `npm audit --omit=dev` (racine et `studio/`, faille corrigée dès que la version corrigée
  a 2 jours au plus tard, directeur, 03/12/2026 : « 2 jours c'est le max »), recherche de clés dans le code et l'historique, revue des workflows (aucune entrée collée dans une commande),
  vérification que la veille et les posts actus tournent, idées de fonctionnalités ; puis réparer, tester (`npm test`), ajouter la
  version suivante en tête de `contenus/version.json` (format « 1.13.02 » : corrections → dernier nombre +1 ; nouvelle
  fonctionnalité → nombre du milieu +1 et dernier à 01 ; énorme nouveauté → premier nombre +1, « 2.01.01 » ; date ; « public » : 1 à 3 phrases simples pour les visiteurs, sans détail technique, sans nom de prestataire ni de clé (directeur, 20/11/2026 : « pas autant de détails ») ; « notes » : détail interne, jamais affiché) et faire un rapport au directeur.
  Ne jamais committer les pages reconstruites localement par les tests (le robot reconstruit le site).
- **Concours** (directeur, 19/11/2026, valable pour tous les concours) : on doit comprendre **tout de suite** que c'est un
  concours (le mot « Concours » et le lot visibles sur la couverture), mais le visuel **reste dans la DA du flux** (couverture
  standard du studio : photo de nuit, étiquette corail, titre, affiches en vignettes). **Le directeur valide les visuels avant
  toute publication** : un post prêt (`media/posts-prets/<date-nom>/`) et ses stories (`contenus/stories-pretes.json`) ne partent
  que si `"valide": true`, mis seulement après son accord écrit. Toujours : règlement (gratuit, 18 ans et plus, date et heure du
  tirage, nombre de gagnants et de places, « Instagram n'est ni organisateur ni partenaire »), mise en garde contre les faux
  comptes, tags vérifiés seulement. Rendu **pro** : aucun cadeau, gadget ou décor fantaisie (directeur : « fais que ça fasse
  pro ») ; **dès la couverture**, on voit quelles soirées sont en jeu (affiche, date, nom, style de chacune) et ce qu'on gagne.
  Modèle : `media/posts-prets/2026-11-19-concours-frigo16/sources/visuels.html`.
- **Pas d'emoji** (directeur, 19/11/2026 : « pas d'emoji bizarre, ça fait IA ») : aucun emoji dans les visuels (couvertures,
  slides, stories, vidéos), ni dans les légendes des concours et des posts prêts ; on compte avec « 1. », « 2. ».
- **Couvertures de la grille** (directeur, 19/11/2026 : « tu devais faire une image de couverture pour les réels », « tous les
  posts ont la même couverture (image + texte en bas), triste et monotone ») : chaque reel a sa couverture DA avec bouton lecture
  (jamais une image tirée de la vidéo, sauf panne, signalée dans le journal). Sept mises en page de la DA tournent (`affiche`,
  `affiche-haut`, `cadre`, `bandeau`, `bas`, `haut`, `centre` : `studio/src/da/Posts.tsx`, choix dans `src/photos.mjs` `choisirMise`) :
  jamais la même que la case de gauche, celle du dessus ni celle deux rangées au-dessus, jamais deux tons pareils côte à côte
  (crème, corail, affiche, sombre), en plus de la règle des photos. **Refonte du 17/12/2026** (directeur : « trop sombre et triste
  comme DA pour une app de soirée ») : vraie affiche en héros, crème et corail en tête de rotation ; toutes les couvertures en vraies
  photos (`studio/public/decors/vraies`, `cheminCouv`), la banque IA `decors/da/` seulement en secours (19/12/2026 : trois lots Gemini générés en exception, `da-lumiere`, `da-jeune`, `da-jeune-2`, « tu pourras utiliser les 3 lots » ; 42 images retenues à l'œil dans `decors/da/`, cible 18-25 ans, tenues variées ; images d'été de `da-lumiere` gardées pour la saison ; écartées : faux noms de lieux, texte lisible, marque, image déformée) ; ni photo trop sombre ni
  alcool ; titre jamais repris dans les 9 dernières cases (`src/titres.mjs`) ; ronds « à la une » corail et crème (`media/a-la-une/`). Toute nouvelle mise est vérifiée à l'œil (texte long, débat, vignettes, reel).
  Grille du profil (relevé du 20/11/2026) : vignettes recadrées en 3:4, icône Instagram en haut à droite, nombre de vues en bas
  à gauche ; rien d'important dans ces coins (posts : 150 px libres en bas ; reels : contenu entre y 300 et y 1500 sur 1920).
  Vérifier chaque nouvelle couverture dans les deux grilles (profil 3:4 et onglet Réels 9:16).
  **Du crème dans la grille** (directeur, 03/12/2026 : « met moi du crème aussi, ça fait respirer ») : la mise `cadre` est posée
  sur le papier crème (environ une couverture sur cinq) ; la règle « grille toujours sombre » du 25/11 est retirée (mauvaise
  lecture de sa remarque). Le post de veille passe aussi par la rotation des photos.
- **Auto-contrôle permanent** (directeur, 19/11/2026 : « tout ce qui doit être publié doit être publié, tu dois contrôler que ça
  l'a été, et si ce n'est pas fait, tout faire jusqu'à ce que ce soit publié ; un ok ne suffit pas, vérifie que chaque étape a
  fonctionné complètement ») : chaque publication est relue sur Instagram après l'envoi (`verifierMedia`) ; `node src/run.mjs
  controle` à chaque passage horaire (journal `contenus/controle-publication.json`) ; stories reprises tant qu'une image manque ;
  format de secours si un post ne se prépare pas ; quota de l'API gardé pour les publications. Contrôle quotidien par Claude
  (tâche programmée, 20 h 37, après le dernier créneau de publication et avant les passages de rattrapage) : lire le journal et tous les passages depuis le contrôle précédent, réparer ce qui a cassé, et vérifier que la réparation marche.
  Les reels portent la pastille « RÉEL » sur leur couverture (on les distingue des posts dans la grille).
- **Revue visuelle du site complet** (directeur, 08/12/2026 : « le site ne rend pas beau, on dirait une vieille web app, tu l'as
  fait tester par des designers ? » puis « ta veille doit être faite sur le site complet ! ») : les robots vérifient que tout
  MARCHE, pas que c'est BEAU. Chaque lundi (et après toute modification visible), `node outils/revue-visuelle.cjs` (site servi par
  `outils/serveur-local.cjs`) : capture de chaque modèle de page sur téléphone et ordinateur, planche contact
  `out/revue-visuelle/<date>/index.html`, et règles vérifiées : jamais de décor par-dessus un texte, de vraies affiches de soirée
  au premier écran des pages d'agenda, pas de grand vide, pas de texte coupé ni de débordement, zones tactiles assez grandes, pas
  d'image déformée. Puis regarder la planche à l'œil avec le test des 15 000 personnes (est-ce que ça donne envie ? est-ce que ça
  fait pro, comme Shotgun ou Dice ?), corriger, et envoyer au directeur les captures avant / après de toute grosse modification
  visuelle avant de la mettre en ligne. Aucun designer ni test humain n'a encore validé le site : le dire, et proposer des tests
  avec de vraies personnes (5 jeunes de 18 à 25 ans, 10 minutes chacun).
- **Test des 15 000 personnes** (directeur, 08/12/2026, guide « Où manger à 4 h » jugé nul : « aucun visuel des lieux, juste le nom
  sans le style de nourriture ; avant de poster, demande-toi si 15 000 personnes tombent dessus, que vont-ils se dire, est-ce que ça
  donne envie, est-ce que c'est pertinent ») : avant tout post (et avant d'ajouter ou de garder un format), se poser ces questions ;
  si la réponse n'est pas un oui franc, on ne publie pas. Toujours montrer le sujet en vrai (affiche officielle, vraie photo du lieu)
  et ce qui fait envie (style de musique, type de cuisine, prix, ambiance) ; jamais un nom seul sur une photo d'ambiance ; jamais
  une adresse fermée à cette saison (`contenus/saisons-nuit.json`). Guide « après la boîte » retiré tant que chaque adresse n'a pas
  une vraie photo du lieu et son type de cuisine (verrou dans `src/run.mjs`).
- **Planning et croissance confiés à Claude** (directeur, 20/11/2026 : « je te fais confiance, à toi de gérer le planning ; tous les
  2-3 jours vérifie les chiffres, vois ce que font les concurrents et prends des mesures de toi-même ; respecte toujours le design
  de la grille ; ~~minimum 1 réel de promotion de Teufy par semaine~~ (levé le 25/11) ; les soirées tekno fonctionnent ; analyse bien les concurrents »).
  **Refonte du 08/12/2026** (directeur : « arrête avec tes infos de dernière minute inutiles ; re imagine tout le système de
  publication », puis « à toi de voir ce qui est le mieux, re analyse tout ») : moins de posts, tous forts (2025 : 3 posts par semaine,
  1 450 comptes par post ; robot : 7 à 10 par semaine, 340 par post, et moins de vues au total). Mercredi petits prix, jeudi techno
  ou Tekno, vendredi liste à thème daté (Nouvel An en décembre), samedi réel en vraies vidéos s'il est prêt et validé ; dimanche : plus de guide (retiré le 08/12, voir « test des 15 000 personnes ») ;
  ~~lundi et mardi stories seulement~~ : **un post dans le fil chaque jour depuis le 15/12/2026** (directeur : « réactive les publications » ; `reglages.chaque_jour: true`, post libre les jours sans format prévu) ; plus de reels de remplissage, de « À
  réserver » ni de post Instagram de veille (`veille.instagram: false`, Actus du site gardées). Test des vraies photos (CC0,
  `studio/public/decors/vraies/`, sans étiquette IA) sur les carrousels de soirées, bilan le 22/12. Détail : `ANALYSE-ENGAGEMENT.md`.
  Tâche programmée (mardi et vendredi, 11 h 13) : chiffres (`apprentissage.json`, `RAPPORT.md`), comptes comparables (`tendances-auto.json`,
  `contenus/tendances.json`), décisions écrites dans `ANALYSE-ENGAGEMENT.md` (journal daté), planning dans `config.json`, plus de stock de
  spots ni de « Tague ton pote » (arrêtés les 25 et 27/11, trop peu vus). Ce qui marche le mieux (20/11) : ~~actus « un nom vient de
  tomber »~~ (arrêtées le 08/12), techno / Tekno, concours, posts où l'on se reconnaît et où l'on tague. Légendes sans emoji (`nettoyerLegende`).
- **Groq** (IA gratuite, secret `GROQ_API_KEY`, 20/11/2026 ; directeur : « aide-toi d'elle sur tout ce qui te semble pertinent,
  sauf les commentaires Instagram ») : secours gratuit de Gemini partout (veille et actus avec recherche web, vérification des
  affiches par lecture d'image, traductions du site, scénarios de reels, analyse, prospection, appels directs du site via
  `groqParties`). Jamais pour répondre aux commentaires Instagram. Une réponse vide ou non conforme n'est jamais prise pour un succès.
- **TikTok EN PAUSE depuis le 25/11/2026** (directeur : « mets en pause les générations TikTok, je n'ai pas encore commencé à
  poster ») : `contenus/tiktok.json` `pause` ; ni planning, ni archivage, ni nouvelle vidéo TikTok tant qu'il ne relance pas.
- **TikTok** (directeur, 20/11/2026 : il publie lui-même, 1 à 2 vidéos par jour ; « mets aussi les photos de couverture ») :
  planning automatique `src/tiktok.mjs` (12 h 30 et 19 h 30, page cachée `/tiktok/`, jamais la même vidéo en 14 jours). Chaque
  vidéo a sa couverture dans la charte (`media/tiktok/couvertures/<id>.jpg` : composition `couverture-reel`, mises en page qui
  tournent, sans pastille RÉEL ni bouton lecture) : à faire pour chaque nouvel épisode ou spot. Règles TikTok : accroche dans
  les 2 premières secondes, 7 à 15 s idéal, texte hors des zones de l'interface, mots-clés dans le texte et la légende, aucun
  alcool mis en avant, pas de musique sous droits dans le fichier (le directeur ajoute un son tendance dans TikTok ; seule exception :
  les montages du Drive, où la musique sert de repère de rythme et où il remet le même son depuis TikTok), droit à
  l'image respecté pour les vidéos de soirée qu'il fournit.
- **Liberté créative des vidéos** (directeur, 24/11/2026 : « je t'autorise à inventer à partir de maintenant ; n'hésite pas à faire
  des vidéos comme les comptes qui fonctionnent bien ; souvent elles sont virales même sans texte ; vérifie quoi faire à chaque fois,
  peut-être que la spontanéité c'est mieux ; c'est à toi d'analyser ») : dans les vidéos, mises en scène, situations et phrases
  inventées sont permises (« grâce à Teufy j'ai fait ça », POV, dialogues). Jamais pour les faits de l'agenda (dates, lieux, prix,
  artistes) ni pour un faux témoignage chiffré. Avant chaque vidéo, regarder ce qui marche sur les comptes comparables (vidéos brutes
  sans texte, son tendance, spontanéité…) et alterner les styles ; comparer ensuite les résultats (`accroche-spot`).
- **Vidéos TikTok et réels : partir de la veille** (directeur, 22/11/2026 : « réfléchis de toi-même ; tu es censé avoir fait des veilles
  sur les vidéos d'applis et de soirées qui marchent le mieux, quel montage, pourquoi, quels hashtags ») : avant toute vidéo, relire
  `outils/VEILLE-TIKTOK.md` (nos chiffres, veille extérieure, règles, formats prioritaires) et la mettre à jour à chaque veille du
  lundi. Une vidéo de Teufy doit être concrète (vraies soirées datées ou l'appli montrée en usage), concerner le spectateur dès
  1,5 s (sa ville, son week-end, son groupe), faire de Teufy la solution de l'histoire et déclencher un geste (envoyer, taguer,
  enregistrer). Jamais d'ambiance générique seule. Moteur : `studio/montage/tiktok.py` (récit, affiches, écran du site filmé).
- **Vidéos et musiques du Drive** (directeur, 22/11/2026 : « fais le montage avec les sons que je t'ai donnés, moi je mettrai les
  mêmes sons depuis la bibliothèque TikTok » ; vidéos de soirée dont il a l'accord des créateurs) : `src/drive.mjs` relève chaque
  matin les deux dossiers (`config.json` `drive`) dans le robot « Veille technique » (fiche qualité de chaque vidéo, doublons,
  tempo des musiques ; `contenus/drive.json`). Montages : `studio/montage/` (`rythme.py`, `analyse_video.py`, `composer.py`,
  `montage.py`) : coupes sur les temps, étalonnage commun, grain commun, texte dans la zone sûre, 11-15 s, 1080x1920, ≈ 10 Mo.
  Livraison dans `media/tiktok/<id>.mp4` + `.txt` (légende) + `.json` `{son:{titre, depart}}` (affiché sur la page TikTok :
  le directeur met le même son, démarré au même endroit, et le son d'origine à 0) + couverture `couverture-reel`. Jamais de
  bouteille ni d'alcool mis en avant, jamais de lieu inventé (les vidéos ne viennent pas forcément de la Côte : accroches
  générales). Musiques du commerce : jamais recopiées dans le dépôt (seulement l'extrait de 13 s du montage) ; vidéos brutes du
  Drive : jamais dans ce dépôt public ni ses « releases » (visages) ; sauvegarde privée : dossier Drive « Teufy / Sauvegarde vidéos de
  soirée (Claude) » (`config.json` `drive.sauvegarde`, 27/11/2026), complétée par Claude avec le connecteur Google Drive. Seuls les montages finis, destinés à être publiés, vont dans `media/tiktok/`.
- **Veille quotidienne** (fréquences rétablies le 15/12/2026, directeur : « Réactive tout », après l'essai d'économie du 14/12 : veille tous les jours 7 h 47 ; contrôle des publications tous les jours 20 h 37 ; chiffres, concurrents et planning mardi et vendredi 11 h 13 ; contrôle terrain mercredi et samedi 14 h 23 ; contrôle complet un lundi sur deux 10 h 41 (directeur, 21/12/2026 : « tous les 15 jours pour celui-là » ; prochains le 04/01 et le 18/01/2027) ; veille hebdomadaire (branche `veille-hebdo`) lundi 6 h 53 ; réel du samedi jeudi 14 h 37 ; détail `source-de-verite/veille/taches-programmees.md` ; ne pas baisser ces fréquences sans demande du directeur) (directeur, 20/11/2026 : « surveille toutes les mises à jour de tout ce qu'on utilise pour ne jamais être
  pris de cours ; une fois par jour ; en cas de souci, répare sans me demander » ; idem pour les règles des réseaux sociaux et pour
  les soirées : « qu'il ne manque jamais d'informations » ; « connecte toutes les billetteries utiles ») : le robot
  `teufy-veille-technique.yml` (sans IA) écrit chaque matin `contenus/veille-technique.json` (API Instagram, modèles Groq et Gemini,
  actions GitHub, Node, failles npm, état de chaque billetterie de `config.json` `sources`, infos manquantes des soirées).
  Tâche programmée quotidienne de Claude (7 h 47, toute la période depuis le passage précédent) : lire ce relevé, lire les annonces officielles (Meta / Instagram, TikTok, Groq, Google,
  GitHub, ElevenLabs), réparer et mettre à jour sans demander (tests, push, version), tenir `VEILLE.md` (journal daté :
  changements repérés, règles de publication mises à jour, décisions), puis compte rendu court au directeur.
- **Protocoles qualité du directeur** (20/11/2026 : « chaque semaine, applique le prompt 3 ; toutes les semaines, ajoute en
  alternance le prompt 1 puis le prompt 2, en mode récurrent ; après chaque modification importante du site ou des bots, applique
  aussi le prompt concerné ; tu as tous les droits pour les exécuter et mettre en œuvre ce que les analyses diront ») :
  `outils/PROMPT-VEILLE-HEBDO.md` (veille hebdomadaire), `outils/PROMPT-AUDIT.md` (audit intégral du site) et
  `outils/PROMPT-PARCOURS-BOTS.md` (parcours clients `outils/tester-clients.cjs` + fiabilisation des bots) : **les trois un lundi sur deux (depuis le 21/12/2026), avec 10 000 parcours clients, et le contrôle terrain (6 testeurs en parallèle) le mercredi et le samedi** (`CLIENTS=10000`, directeur, 27/11/2026). **Un contrôle n'est jamais coupé** (directeur,
  27/11/2026 : « si je te demande quelque chose entre-temps, tu dois continuer le contrôle après ») : répondre, puis reprendre le
  contrôle là où il en était et le finir jusqu'au rapport.
  **Outils ajoutés le 27/11/2026** (directeur : « mets en place la veille avec les nouveaux outils utiles et corrige quand ils notent
  des choses à corriger ») : au contrôle complet (un lundi sur deux), compétences `seo-audit:seo-audit`, `seo-audit:technical-seo-code-audit`,
  `seo-aeo-geo-ultimate:seo-geo`, `claude-site-audit:site-audit`, `design:accessibility-review`, revue de sécurité du code ;
  le mardi et le vendredi, `marketing:competitive-brief` et `marketing:performance-report` ; chaque matin, connecteur Google Drive
  (sauvegarde des vidéos). Tout constat est rejoué, puis corrigé avec un test qui l'aurait détecté ; outil absent : le dire. Rapports datés dans `audits/AAAA-MM-JJ.md`, registre maître `audits/REGISTRE.md`. États explicites
  (SUCCESS_VERIFIED, PENDING_VERIFICATION, FAILED, PARTIAL_SUCCESS, UNKNOWN, BLOCKED) ; jamais de note gonflée ; les 1 000 clients
  sont des simulations, pas des tests humains (toujours le dire). Modification importante du site → audit du site ; des bots ou des
  parcours → prompt parcours et bots (au moins la partie concernée). Jamais de publication Instagram pendant un audit.
- **Étiquette « contenu généré par IA » RETIRÉE le 08/12/2026** (directeur : « enlève le contenu IA stp ») : `ETIQUETTE_IA = false`
  dans `src/instagram.mjs` ; ne la remettre que sur sa demande. Historique : **Étiquette « contenu généré par IA »** (directeur, 21/11/2026 : « oui, marque image générée par IA quand c'est nécessaire ») :
  sur Instagram, toute publication dont un visuel contient une image réaliste générée par IA (photos de décor `studio/public/decors/**`,
  générées par Gemini, voir `CREDITS.json`) porte l'étiquette IA de Meta ; jamais sur les affiches officielles ni les vraies photos.
  En place depuis le 24/11/2026 : paramètre `is_ai_generated` (carrousel : conteneur principal seulement), mis quand la publication
  a une photo de la DA (`p.photo`) ou `ia: true` ; `ia: false` explicite pour les vraies photos et vidéos ; relu par `verifierMedia`.
  API Instagram en v26.0 par défaut (`IG_API_VERSION`), repli automatique sur v21.0 (valable jusqu'au 21/01/2027) si refusée.
- **Tests et publication** (autorisation du directeur, 21/11/2026) : un test en échec ne bloque plus le robot Instagram ; il publie,
  puis finit le passage en erreur (« Alerte - tests en échec ») ; le contrôle quotidien répare le test le jour même.
- **Versions et sauvegardes** (directeur, 21/11/2026 : « tu es censé faire le versionning » ; « des sauvegardes pour revenir à une
  version précédente ») : chaque jour où le site change visiblement (pas les simples mises à jour des soirées), ajouter la version le
  jour même dans `contenus/version.json` (titre de 28 caractères au plus, testé par `tests/versions.test.mjs`). Sauvegarde quotidienne
  `sauvegarde-AAAA-MM-JJ` (90 jours) ; retour en arrière et gel du site : `outils/RESTAURER.md`.
