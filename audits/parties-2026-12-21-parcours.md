# Contrôle complet du lundi 21/12/2026 : partie 3, parcours clients et robots

Protocole : `outils/PROMPT-PARCOURS-BOTS.md`. Branche `controle-2112-parcours`, non poussée, non fusionnée.

**Les 10 000 clients sont des simulations** (Playwright, profils tirés au hasard par `outils/tester-clients.cjs`). Ce ne sont pas de vraies personnes. Aucun test humain n'a été fait. Le comité marketing est lui aussi fait de personnages simulés.

Rien n'a été publié sur Instagram. Aucun workflow GitHub n'a été lancé à la main. Aucune clé IA n'a été utilisée : le site a été reconstruit et les tests lancés avec `GEMINI_API_KEY=`, `GROQ_API_KEY=`, `ANTHROPIC_API_KEY=` vides et `TEUFY_IA_MANUEL=1`. Aucun robots.txt ni aucune protection anti-robot n'a été contourné.

## 1. Tableau de bord

| Point | État | Preuve |
|---|---|---|
| Commit `ace9d2e21a4` (refus du comité du 20/12 traités à la source) | SUCCESS_VERIFIED | Code relu : ids des diapos identiques (`${i}-${hash(e.name)}`) au calcul et au retrait. Tests 1 à 5 de `tests/parcours-2112.test.mjs` verts. |
| Commit `ece3cd9afd8` (Tavily permis en lancement manuel) | SUCCESS_VERIFIED | `GRATUITS_PARTOUT` = groq et tavily seulement. Gemini et Claude restent refusés (test 6). |
| 10 000 parcours simulés (`CLIENTS=10000`) | SUCCESS_VERIFIED | **10 000 joués sur 10 000.** 9 833 aboutis (98,3 %), 9 627 sans souci, premier affichage moyen 873 ms (`out/clients/resume.json`, 21/12 12:08 UTC). |
| Premier passage de 10 000 (avant reprise) | FAILED (invalide) | Serveur local arrêté pendant le passage, à cause de l'interruption : 757 « connexion refusée ». Il n'est pas compté. |
| Faux défauts de l'outil des parcours | SUCCESS_VERIFIED | 3 causes corrigées (section 3). Chaque correction a son test. |
| Robots de la semaine (14 au 21/12) | PARTIAL_SUCCESS | Instagram : 103 passages, 80 réussis, 21 en échec, 2 annulés. Aucun échec depuis le 20/12 16:07 UTC (section 4). |
| Publications de la semaine | SUCCESS_VERIFIED | Un post en ligne et conforme chaque jour du 16 au 20/12 (`contenus/controle-publication.json`). Le 15/12 n'a pas de post (déjà traité le 15/12). Le post du 21/12 n'était pas encore publié au dernier relevé (« repris au prochain passage »). |
| Refus du comité des 20 et 21/12 | SUCCESS_VERIFIED | 4 causes réelles corrigées dans le code, avec tests (section 5). |
| `npm test` final | SUCCESS_VERIFIED | 1 420 tests : 1 419 réussis, 0 échec, 1 sauté (worktree propre, sans clé IA). |

## 2. Les 10 000 parcours

Le site a été reconstruit sans IA dans le worktree, puis servi par `outils/serveur-local.cjs` sur le port 8773.

| Intention | Clients | Aboutis | Taux |
|---|---|---|---|
| Ce soir | 1 637 | 1 637 | 100 % |
| Style ce week-end | 1 243 | 1 243 | 100 % |
| Recherche | 1 236 | 1 221 | 99 % |
| Billet (fiche en ligne) | 799 | 649 | 81 % |
| Billet (page « soirée terminée ») | 107 | 105 | 98 % |
| Billet (fiche retirée) | 144 | 144 | 100 % |
| Club ouvert | 738 | 738 | 100 % |
| Manger tard | 581 | 581 | 100 % |
| Page de ville | 571 | 571 | 100 % |
| Gratuit | 483 | 483 | 100 % |
| Rentrer (fiche, terminée, retirée) | 617 | 617 | 100 % |
| Favoris | 437 | 437 | 100 % |
| Date précise | 398 | 398 | 100 % |
| Actus | 386 | 386 | 100 % |
| Égaré (404), partenaire, nouveautés, bien sortir | 623 | 623 | 100 % |

**Soucis restants, tous vus en vrai.**

- **133 parcours « Billet ».** La fiche n'a ni lien de billetterie ni mention d'entrée. Elle a seulement un bouton « Infos » vers la source : spectacles de le-mensuel.com et de nouvelle-vague.com (Suzane, Bertrand Belin…), réveillons sans billetterie connue.
  - L'outil reste exigeant : « Infos » n'est pas compté comme un billet.
  - État : PENDING_VERIFICATION. Il manque la donnée, pas le code.
- **Annuaires de Toulon (7 lieux sur 12 sans photo) et d'Antibes (6 sur 10).** Ce sont des données : il manque de vraies photos de ces lieux. Aucune photo n'a été inventée.
- **78 fiches « aucune image ».** Ces soirées n'ont pas d'affiche (carte crème « fiche-billet »). Même cause de données (`contenus/soirees-sans-image.json`).
- **15 recherches « Nouvel An » sans résultat.** Faux défaut de l'outil, corrigé ensuite (section 3, C).
- **2 pages « soirée terminée » montrent un agenda vide.** Vu deux fois seulement, sous une charge machine de 17 (4 processeurs). Pas reproduit en direct. État : UNKNOWN.
- **5 fiches « heure absente ».** Ce sont des soirées dont la source ne donne pas l'heure. Rien n'est inventé.

**Passage de confirmation.** Il a été joué avec l'outil final, sur 1 000 clients simulés (graine 20261221) : 976 aboutis, 952 sans souci.
- La recherche « Nouvel An » ne sort plus en défaut.
- Il reste 1 vrai défaut de recherche : « Grande oirée du » (lettre manquante, puis un petit mot) ne trouve pas « Grande Soirée du Nouvel An 2027 à Fréjus ». Il est ouvert (P3).

## 3. Outil des parcours : faux défauts corrigés

Fichier `outils/tester-clients.cjs`. Tests dans `tests/tester-clients-balises.test.mjs`, 3 tests ajoutés. Chacun échoue sur l'ancien outil.

- **A. Pages « soirée terminée » tirées comme des fiches.**
  - Le constat : depuis le 19/12, 720 des 883 dossiers de `soiree/` sont des pages de renvoi (balise `teufy-ancienne-fiche` = `terminee`, renvoi immédiat vers l'agenda). L'outil les prenait pour des fiches. Il comptait alors, sur l'agenda où le visiteur arrive, 749 « pas d'itinéraire » et 215 « rien pour rentrer ».
  - La correction : les fiches en ligne et les pages terminées sont séparées. Une visite sur 10 arrive par un vieux lien. Elle doit alors aboutir sur l'agenda de la langue, avec des soirées ou le message d'agenda vide.
  - Rejoué : 181 visites par un vieux lien, 179 conformes.
- **B. Style « afro » cherché sans soirée afro.**
  - Le constat : il n'y avait aucune soirée afro au programme, et le site cache alors ce bouton. L'outil comptait 212 « filtre introuvable » et 212 « soirées d'un autre style ».
  - La correction : le client choisit parmi les styles que l'accueil propose vraiment. Le contrôle du style des cartes est inchangé.
- **C. Recherche qui change de page.**
  - Le constat : « Nouvel An » ouvre `/nouvel-an/` (36 soirées, vérifié deux fois dans le navigateur). L'outil comptait trop tôt.
  - La correction : il attend la nouvelle page, puis jette un seul second regard à 1,5 s. Au moins un résultat reste exigé.

## 4. Robots de la semaine (lecture seule de l'API GitHub)

| Robot | Réussis | Échecs | Annulés |
|---|---|---|---|
| Instagram automatique | 80 | 21 | 2 |
| Contrôle qualité du site | 10 | 11 | 4 |
| Mise en ligne du site | 473 | 1 | 11 |
| Veille et publication réactive | 248 | 0 | 0 |
| Veille technique | 14 | 0 | 0 |
| Lieux, Paiements, Prospection, Studio | 64 | 0 | 0 |

**Robot Instagram.**
- Les échecs du 18/12 (12) et du 20/12 (3) sont surtout l'étape « Alerte - tests en échec ». Les tests de données tombaient après la collecte (jusqu'à 13 le 20/12 16:08, dont `panel8 5` et `panel13`). Le robot a publié quand même, comme le veut la règle du 21/11.
- Ces tests ont été corrigés sur `main` le 20/12 à 19:54 (`1e443f2a33b`, inclus dans cette branche).
- Les passages du 20/12 23:25, du 21/12 09:11 et du 21/12 10:11 sont réussis.
- Autres échecs : récupération des soirées (17/12 18:07), auto-contrôle (15/12 21:07) et post gardé en avance (16/12 14:11). Ils sont antérieurs et déjà traités par les contrôles quotidiens.
- Le checkout du 18/12 20:07 a échoué une fois, sans suite. Cause non établie : UNKNOWN.

**Contrôle qualité du site.**
- Le dernier échec date du 20/12 20:02 : poids de l'accueil (377 722 octets pour un plafond de 360 000, partie fixe de 115 054 octets pour un budget de 113 864).
- Le passage suivant, le 20/12 21:13, est vert. Rien à faire dans cette partie.

## 5. Refus du comité : causes réelles corrigées

Dossiers lus : `equipe/journal.md` et `equipe/comites/2026-12-19-*`, `2026-12-20-*` et `2026-12-21-*` de `origin/main`. Tests ajoutés : `tests/parcours-2112.test.mjs`, 4 tests. Chacun échoue sans la correction (vérifié en retirant les corrections).

1. **Villes de la légende.**
   - Le constat : le 21/12 à 10:47, un secours « incontournables » de 8 soirées a été refusé. Sa légende annonçait « Soirées à Beaulieu-sur-Mer, Mandelieu-la-Napoule, Cannes et Monaco », sans Nice, qui avait 4 soirées sur 8. Le code prenait les 4 premières villes dans l'ordre des dates.
   - La correction : les villes sont rangées par nombre de soirées. Au-delà de 4, la légende ajoute « et ailleurs sur la Côte » (`villesParNombre`, `listeVilles`, `src/captions.mjs`).
2. **Hashtags de style hors sujet.**
   - Le constat : #dancehall apparaissait sans aucune soirée dancehall. Quand trop peu de hashtags passaient le filtre des styles, le repli reprenait toute la liste. Les hashtags locaux porteurs d'un style (#technocotedazur) n'étaient pas filtrés non plus.
   - La correction : le repli ne prend que des hashtags généraux, et les hashtags locaux passent par le même filtre. Vérifié sur 60 tirages × 3 formats.
3. **Prix promis par le titre.**
   - Le constat : le 20/12, « Moins de 10 € l'entrée » est arrivé au comité avec MANSORY MUZIK à 10 €.
   - La correction : `promessePrixTitre` et `controlePost` (`src/coherence.mjs`). « Moins de N € » veut dire strictement moins de N. « N € max » ou « jusqu'à N € » veut dire N au plus. Un prix inconnu est refusé. Le titre est passé à la dernière vérification avant publication (`src/run.mjs`). Un candidat incohérent n'est donc plus préparé, au lieu d'user un tour de comité.
   - « Gratuit » n'est pas contrôlé ici, parce que « entrée gratuite avant minuit » existe.
4. **Pièces de théâtre prises pour des soirées.**
   - Le constat : les parcours « billet » sont tombés sur des pièces : « Mon mari est enceint(e) » le 31/12, « Entre Ils et Elle », « Mon colocataire… », « En attendant le divorce… ». Il y avait aussi un stand-up (Pv Nova) et un spectacle de danse (Shen Yun, affiché « minuit » alors que la source dit « Mardi 2 à 20h00 »). Les 4 pièces et le stand-up sont classés « Genre : Comédie » ou « Stand-up » par la source (le-mensuel.com).
   - La correction : `GENRE_PAS_SOIREE` (`src/nouvelles-sources.mjs`) écarte un genre écrit qui n'est pas une soirée. Sans genre écrit, rien n'est deviné. Sur le relevé du 21/12, 6 sorties sont écartées : 4 comédies, 1 stand-up et 1 spectacle de danse.
   - Les fiches déjà en ligne disparaîtront à la prochaine collecte du robot. Ce n'est pas vérifié ici : PENDING_VERIFICATION.

Refus déjà traités sur `main` avant cette partie, et vérifiés présents :
- le reel tiré d'une actu (« Afrochella Mountain », « La Kermesse ») reçoit l'actu comme source (`actus_sources`, `src/equipe.mjs`) ;
- « source_illisible » n'est plus un motif de refus (`ace9d2e21a4`).

**Question posée au comité** (`equipe/questions.json`, `spectacles-sans-genre`) : 5 spectacles des nouvelles sources n'ont ni genre ni description (« Le Journal d'Anne Frank », « Ghibli Fantasy », « De Prague aux Balkans », Isabelle Aubret, « M.O.L.I.È.R.E »). Faut-il les garder ? Rien n'est retiré sans source.

## 6. Non vérifié, ouvert

- Les décisions du comité sur les nouvelles légendes et sur la question posée : elles viendront au prochain passage du robot (PENDING_VERIFICATION).
- La recherche avec une faute (« Grande oirée du ») : P3, ouverte.
- Les photos des lieux de Toulon et d'Antibes, et les affiches manquantes : données à compléter par le robot « Lieux » et la collecte. Aucune image n'a été inventée.
- Les points ouverts du contrôle terrain du 19/12 (AG-03, AG-04, CL-03, CL-04, E-03) relèvent du contrôle terrain. Ils n'ont pas été repris ici.
- Les parties 2 à 4 et 6 à 13 du protocole (psychologie, audit visuel, sécurité, 10 cycles) n'ont pas été rejouées en entier dans cette partie. Seuls les points ci-dessus l'ont été.

## 7. Tests

- Tests ajoutés :
  - `tests/parcours-2112.test.mjs` : 10 tests, dont 4 nouveaux dans cette reprise ;
  - `tests/tester-clients-balises.test.mjs` : 6 tests, dont 3 nouveaux.
- Premier `npm test`, lancé sur les données réécrites par la reconstruction locale : 1 418 réussis, 1 échec (`panel7 2`, qui lit `evenements-occitanie.json`, alors réécrit sans « The Glow »), 1 sauté.
- Après le retour des données du dépôt, `panel7` est vert (9 sur 9).
- `npm test` final sur le worktree propre, sans clé IA : **1 420 tests, 1 419 réussis, 0 échec, 1 sauté.**

## 8. Notes sur 100 (honnêtes)

| Domaine | Note | Pourquoi |
|---|---|---|
| Réussite des parcours simulés | 92 | 98,3 % d'aboutis, mais le parcours « billet » est à 81 %. Ce sont des simulations, pas des humains. |
| Fiabilité de l'outil des parcours | 85 | 3 sources de faux défauts trouvées et corrigées. Avant correction, elles faisaient compter environ 1 400 faux défauts (964 sur les pages terminées, 424 sur le style afro, 15 sur la recherche). |
| Robots Instagram (semaine) | 74 | Un post par jour du 16 au 20/12, mais 21 passages en échec, dont 15 dus aux tests de données. |
| Comité (justesse des refus) | 70 | Refus fondés sur de vrais défauts de nos légendes. Plusieurs tours ont été perdus avant d'avoir un post valide. |
| Vérité des contenus | 78 | Des pièces de théâtre et une heure fausse (« minuit ») étaient en ligne. Corrigé dans le code, pas encore dans les données. |
