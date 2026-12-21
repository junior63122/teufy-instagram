# Contrôle du 21/12/2026 : partie 4, données et site

Points restés ouverts dans `audits/terrain-2026-12-19.md` et dans `VEILLE.md` (entrées du 20 et du 21/12).

Branche `controle-2112-donnees` (worktree `/home/user/wt-donnees`), partie de `origin/main` (d8a0c1cfd32). Rien n'est poussé sur `main`.

Conditions du contrôle :
- Aucune publication Instagram, aucun workflow GitHub lancé, aucune clé IA.
- Site reconstruit deux fois sans IA (`TEUFY_IA_MANUEL=1`, `node src/run.mjs site --force`), puis servi sur le port local 8774. Le serveur est arrêté.
- Aucun robots.txt ni aucune protection contournés : Shotgun (403 sur robots.txt) et Instagram (lecture sans compte impossible) n'ont pas été lus.
- Les pages reconstruites n'ont pas été commitées : elles ont été remises à leur état d'origine et les nouveaux fichiers non suivis supprimés.

## Résumé

| # | Point | État | Note /100 |
|---|---|---|---|
| 1 | Fusion à tort Prohibition Edition / The Other Side | SUCCESS_VERIFIED | 85 |
| 2 | Les Bonnes Franquettes « hors zone » | PENDING_VERIFICATION (constat non reproduit) | 60 |
| 3 | Panneau « Toutes les soirées du week-end » vide | SUCCESS_VERIFIED | 85 |
| 4 | Source Club 55 Menton | SUCCESS_VERIFIED (données) | 75 |
| 5 | À propos et textes visibles, cible 18-25 ans | PARTIAL_SUCCESS | 70 |
| 6 | « prix sur la billetterie » dans le carrousel | SUCCESS_VERIFIED (unitaire), PENDING_VERIFICATION (prochain post) | 75 |
| 7 | Infos manquantes des 7 prochains jours | PARTIAL_SUCCESS | 45 |

Résultat de `npm test` dans le worktree, après remise en état des fichiers générés : **1 417 tests, 1 416 réussis, 0 en échec, 1 sauté** (ce test était déjà sauté avant).

Nouveaux tests : `tests/donnees-2112.test.mjs`, 10 tests. Ces tests échouaient tous sur le code d'avant, sauf le test 2 sur La Séguinière, qui garde un comportement déjà juste.

## 1. Prohibition Edition et The Other Side (31/12, Casino de Beaulieu) : SUCCESS_VERIFIED

**Constat rejoué.** Dans `evenements-web.json`, à la collecte du 20/12 (commit 3fd8cb2e97f), « 31 · The Other Side · New Year's Eve · Sky Club » avait pris à « New Year's Eve : Prohibition Edition @ Casino de Beaulieu » :
- son texte (« Salon Belle Époque », « Enzo Trulli et JT ») ;
- son offre à 20 € et son `lien_verifie` ;
- ses styles nu-disco, deep house et tech house.

La fiche Prohibition avait disparu.

`memeSoiree` (src/recherche.mjs) donnait `true` pour la paire, rejoué deux fois.

**Cause.** Les mots du lieu « Casino de Beaulieu » sont tous contenus dans « Sky Club – Casino de Beaulieu ». La règle concluait donc « même lieu ». Les deux titres ne partageaient que « new year eve » : leur ressemblance valait 0,5, au-dessus du seuil de 0,34.

**Correction.**
- Quand deux lieux ne se rejoignent que par inclusion, ce qui est le cas d'une salle comparée au lieu entier, les mots de fête (MOTS_GENERIQUES) et les mots des lieux ne comptent plus dans la ressemblance des titres. Les autres preuves restent valables : même billetterie, même post, débuts à moins d'une heure, mot distinctif commun.
- Sur toutes les soirées du cache, avant et après le 20/12, aucune autre paire ne change de verdict : 0 différence.
- `fusionnerMemeNuit` (src/qualite-soirees.mjs) ne fusionnait pas cette paire. Un test la couvre quand même.
- `outils/controle-donnees.mjs` : la clé de doublon coupait le nom du lieu à 16 lettres. « Casino de Beaulieu » et « Casino de Beaulieu - Sky Club » auraient donc eu la même clé. Le nom entier compte maintenant.

**Données réparées.**
- Prohibition Edition est remise dans `evenements-web.json`, telle qu'enregistrée le 19/12 (commit 7edb6ef26a9), avec une `_note`.
- The Other Side perd le texte, l'accroche, la raison du buzz, les styles et l'offre de l'autre soirée. Son affiche, relue le 20/12 (`affiches-verifiees.json`), dit : NEW YEAR'S EVE, DJ SEIGHT, MC TAYLOR SOSSA, SKY CLUB.
- `contenus/corrections-auto.json` ne contenait aucune entrée sur ces soirées : rien à réparer.

**Vérifié sur le site reconstruit.**
- Deux fiches séparées : `soiree/new-year-s-eve-prohibition-edition-2026-12-31/` (20 h, dès 20 €) et `soiree/31-the-other-side-new-year-s-eve-sky-club-2026-12-31/` (23 h, dès 26 €, sans aucun texte de Prohibition).
- L'ancienne adresse `...-casino-de-beaulieu-2026-12-31/` redirige vers la nouvelle fiche.

**Limite.** La description de The Other Side est vide. Son texte d'origine a été écrasé le 20/12 et n'est pas retrouvable sans lire Shotgun, qui est bloqué. Rien n'a été inventé à sa place.

## 2. Les Bonnes Franquettes, La Séguinière : PENDING_VERIFICATION (constat non reproduit)

**Rejoué.** La soirée du 19/12 (passée) est enregistrée « La Séguinière, Valbonne » (Shotgun, lue par la recherche web).

Toutes les données placent ce lieu dans les Alpes-Maritimes :
- Position en cache (`lieux-geo.json`) : 43.72058, 7.16498. Le géocodage inverse d'OpenStreetMap, lu le 21/12, donne « Route de Saint-Laurent du Var, La Gaude, 06610 ».
- La deuxième annonce de la même soirée, un post Instagram de @les.bonnesfranquettes, donne « 2416 Route de Saint-Laurent ».
- Le code (`communeDuPoint`) corrige déjà la ville en La Gaude depuis le 09/12.

La Séguinière est aussi le nom d'une commune du Maine-et-Loire (49, Nominatim). Rien ne relie la soirée à cette commune. Le constat « hors zone » vient très probablement de cette homonymie. Je n'ai donc pas modifié le filtre de zone : exclure ce lieu serait une erreur.

Un test garde ce comportement : la position est dans le 06, et la ville affichée est La Gaude.

**Non vérifié.** La page Shotgun (robots.txt en 403) et la publication Instagram n'ont pas été lues. Une recherche web n'a rien trouvé sur « La Séguinière » à La Gaude. À confirmer par un humain sur la billetterie.

## 3. Panneau « Toutes les soirées du week-end » vide sur ordinateur : SUCCESS_VERIFIED

**Reproduit** avec Playwright, en 1440 px, sur `/` et `/agenda/`, avec l'ancien `app.min.js` servi à la place du nouveau :
- Dimanche 27/12 à 18 h : panneau « Toutes les soirées du week-end » affiché avec **0 soirée**. Reproduit deux fois.
- Mercredi 23/12 : 4 soirées, normal.

**Cause** (`site/app.js`, `suggerer`) :
- Le samedi, « vendredi » désignait le vendredi suivant : aucune date ne pouvait tomber entre lui et dimanche.
- Le dimanche, aucune soirée ne pouvait être à la fois après aujourd'hui et au plus tard dimanche.
- Le panneau s'affichait même quand sa liste était vide.

**Correction.**
- Le samedi, le panneau montre le week-end en cours ; le dimanche, le week-end suivant.
- S'il ne reste aucune soirée dans ce week-end, il montre les prochaines soirées, sous le titre « Les prochaines soirées », traduit à la main dans les 6 langues (`suggProchaines`).
- Sans aucune soirée à venir, le panneau ne s'affiche pas.

**Vérifié après correction**, deux passages identiques :
- Dimanche sur `/` : « Les prochaines soirées », 4 soirées.
- Dimanche sur `/agenda/` : « Toutes les soirées du week-end », 4 soirées (01/01 au 03/01).
- Mercredi : inchangé, 4 soirées.

Le cas du samedi est couvert par un test unitaire de la fenêtre de dates. Dans le navigateur, le samedi 26/12, le panneau ne s'affiche pas : il y a au moins 3 soirées ce soir-là, ce qui est normal.

**Poids.** `app.js` grossit de 394 octets, et de 262 octets une fois minifié.
- Les plafonds des tests panel31 et panel32 sont relevés de 300 et 250 octets, avec la raison écrite (même procédé que le 19/12).
- Le budget de `outils/tester-site.cjs` (319 736 octets) est inchangé et respecté.

## 4. Source « Club 55 Menton » : SUCCESS_VERIFIED (données)

- « Le Club 55 » à Menton est déjà dans `contenus/lieux-dementis.json` (domaine inexistant, 09/12). Il est écarté à chaque construction : le journal de la construction l'affiche dans les « 7 lieu(x) démenti(s) ».
- Sa fiche pratique (`lieux-details.json`, `le-club-55-menton`) citait club55.fr et riviera-villages.com/club-55. Ce sont les pages du Club 55 de Ramatuelle. La fiche datait du 07/12, d'avant le démenti.
- J'ai retiré cette fiche, ainsi que celles des 4 autres lieux démentis (Nikki Beach Menton, Bar Le 8, Le Sunset, Le Bar des Amis), qui citaient d'autres établissements.
- La source `https://www.club55.fr` lue par `sites-clubs` est le vrai site du Club 55 de Ramatuelle. Elle donne 0 soirée, ce qui est cohérent avec « fermé jusqu'au 24 mars 2027 » (`saisons-nuit.json`, relu le 19/12). Elle ne produit donc aucune soirée fausse et n'est pas retirée.
- Un test vérifie qu'aucun lieu démenti n'a de fiche pratique, et qu'aucune fiche hors Ramatuelle ou Saint-Tropez ne cite club55.fr.

## 5. Textes visibles et cible 18-25 ans : PARTIAL_SUCCESS

**Source.** `source-de-verite/projets/teufy/a-reporter-dans-le-code.md`, synchro du 19/12 : « Cible principale : 18-25 ans surtout (directeur, 19/12) ». La source signale `a-propos/index.html:63`, `site-langues.mjs:29` et `qualite-soirees.mjs:31`.

**Corrigé : « 18-30 » devient « 18-25 » dans tous les textes affichés.**
- `config.json` `site.entreprise.modele` : la page À propos, dans les 6 langues.
- `src/site-contenus.mjs`, page Partenaires : le chapô et « Un public qui sort vraiment ».
- `src/site-langues.mjs`, bloc « Organisateurs » (`orgaP`, 6 langues). L'espagnol et l'arabe disaient même « 17 a 30 ».
- Les traductions des nouveaux textes (15 entrées dans `contenus/traductions.json`) ont été faites à la main, à partir des traductions déjà relues, en changeant seulement la tranche d'âge. Aucune IA n'a été utilisée.

**Vérifié après reconstruction.** Plus aucun « 18-30 » ni « 17-30 » sur `/a-propos/` et `/partenaires/`, en français, en anglais, en espagnol et en arabe.

**Laissé tel quel, et pourquoi.**
- Les consignes internes des robots, qui ne sont pas affichées : `src/site.mjs`:918 et 1095, `src/veille.mjs`, `src/cerveau.mjs`, et le commentaire `qualite-soirees.mjs:31`.
- La source de vérité permet de garder une tranche large pour le tri des soirées. Changer les prompts de l'IA sans pouvoir les tester (aucune clé IA ici) n'est pas sûr. Je ne l'ai pas fait.

Aucun autre chiffre n'a été ajouté.

## 6. « prix sur la billetterie » pour des soirées réservées par téléphone : SUCCESS_VERIFIED (unitaire), PENDING_VERIFICATION (prochain post)

**Source du libellé.** `src/run.mjs`, diapos de carrousel : « prix sur la billetterie » s'écrivait pour toute soirée sans prix, même sans billetterie. C'était le cas du Magnolia Café et de Club Sonore, annoncés sur Instagram.

**Correction.** Nouveau `prixDiapo` (`src/site.mjs`), qui suit la même règle que le site (`aBilletterie`) :
- « prix sur la billetterie » seulement s'il y a une vraie billetterie, sur le lien principal ou dans les offres ;
- sinon « prix non communiqué ».

**Testé** sur 5 cas. Le mode « réservation par téléphone » n'est écrit dans aucune donnée relue : je ne l'ai pas ajouté. La question est posée au comité (`equipe/questions.json`, `prix-sans-billetterie-carrousel`).

**Non vérifié.** Je n'ai généré aucun carrousel : cela aurait préparé un post. À regarder sur le prochain carrousel.

## 7. Infos manquantes des 7 prochains jours : PARTIAL_SUCCESS

**Relevé** (`veille-technique.json` `donnees` : 29 soirées ; 3 sans heure, 6 sans prix, 10 sans affiche, 4 sans billetterie), soirée par soirée.

**Complété par le code, sans rien inventer.**
- **Merry Switch'mas (Switch Club, 26/12).** Son lien principal était « shotgun.live/fr/events », alors que son offre est la page exacte de la soirée.
  - Nouvelle règle dans `assainir` : un lien générique est remplacé par la page exacte d'une offre de la soirée, jamais par celle d'une autre soirée (`offreAutreSoiree`).
  - Donnée réparée.
- **Arrava Winter Opening (27/12) enregistrée deux fois** (« Station d'Auron » et « Front de neige / domaine de Saint-Étienne-de-Tinée »).
  - Nouvelle règle : même titre (hors titres génériques), même commune et même heure de début, c'est la même soirée.
  - Les deux fiches sont fusionnées. L'offre générique est retirée.

**Non complété, faute de source lisible.**
- Affiches de soirées Shotgun (bloqué) et Instagram (illisible sans compte) : Santa's House Party, Nico Pac, Arrava, Sauvagerie de Noël, brunchs.
- Prix de Technoël (L'Antre), Barathym, Mama Claus et Bandol. Pour Bandol, l'office de tourisme, relu le 19/12, ne donne pas de prix.
- Pandaprès : `panda-events.com` a été lu, robots.txt respecté. La soirée n'y figure pas. Heure, prix et billetterie restent inconnus.
- Le Marché de Noël, Holiday on Ice et la White Winter Party n'ont pas de billetterie : ce ne sont pas des soirées à billet. Le site les filtre déjà en partie.

Note basse : la plupart des manques restent ouverts.

## Ce qui n'a pas pu être vérifié, ou n'a pas été fait

- Shotgun et Instagram : non lus, pour les points 1 (texte de The Other Side), 2 et 7.
- Le carrousel n'a pas été généré (point 6).
- Je n'ai pas ajouté de version dans `contenus/version.json`. D'autres branches du contrôle du jour en ajoutent sûrement une : à faire à la fusion, avec une correction visible (« 2.11.02 » ou la suivante, titre proposé : « Week-end et prix plus justes »).
- Le test `panel7 2` lit `evenements-occitanie.json`. Il échoue quand la reconstruction locale régénère ce fichier (« The Glow » disparaît) et passe sur le fichier suivi. Ce test dépend des données du jour : il pourra casser après une collecte.
- Aucun test humain. Tout a été vérifié par des tests, des scripts Playwright et une relecture des données.

## Commits

- `ebfba0c411a` : données (doublons de salles, liens génériques, Arrava, fiches de lieux démentis).
- `c5cd1556d41` : site (panneau week-end, prix des carrousels, cible 18-25 ans, tests).
- Ce rapport.
