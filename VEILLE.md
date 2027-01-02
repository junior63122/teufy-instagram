# Veille quotidienne Teufy

Journal daté (le plus récent en premier) : changements des prestataires et des réseaux sociaux, règles de publication
mises à jour, sources de soirées réparées ou ajoutées, décisions prises. Tenu par la tâche programmée quotidienne
(demande du directeur du 20/11/2026), à partir de `contenus/veille-technique.json` et des annonces officielles.

## 02/01/2027

- Technique : relevé du robot du 01/01 à 13 h 41 (celui du 02/01 n'a pas encore tourné à 6 h 54 UTC : passage habituel vers 7 h 12 puis vers 13 h, rien de cassé). Instagram v26 (v27 sortie le 04/11), 0 faille npm (racine et studio), modèles Groq et Gemini configurés ouverts, actions GitHub à jour (cache en v6 depuis hier), Node 22. Shotgun (429) et Eventbrite (405) toujours fermés aux robots, jamais contournés. Réparé : le repli de l'API Instagram visait v21.0, fermée le 21/01/2027 ; il vise maintenant v25.0, ouverte jusqu'au 29/07/2028 (`REPLI`, `src/instagram.mjs`, test `tests/veille-0201.test.mjs`).
- Annonces depuis le 01/01 : Meta, rien de nouveau depuis v27 (rappels : v21.0 retirée le 21/01/2027, v22.0 le 20/05/2027, aucune des deux utilisée ; `total_video_consumption_rate` plus renvoyé, non demandé ici). Groq : aucun retrait annoncé. Google : gemini-3.7-flash fermé le 28/01/2027, non utilisé (3.8 en service). ElevenLabs : bascule de Lipsync vers Gemini 3.8 le 23/01, non utilisé. GitHub Actions : rien. Aucune règle de publication Instagram ou TikTok modifiée.
- Publications depuis le contrôle d'hier soir : passages de 22 h 07 et 23 h 29 UTC verts, aucun « ::error:: », « ✗ » ni écart d'image ; le contrôle de 23 h 30 note pour aujourd'hui la liste techno et le réel du samedi « pas encore publiés » (normal avant le créneau). Réel « Résolution 2027 : sortir chaque samedi » : prêt, `valide: true`, fait de la légende revérifié ce matin sur bandoltourisme.fr (« Du 12/12/2026 au 02/01/2027, le samedi de 18h à 23h », quai Charles de Gaulle, « 3 espaces, 3 ambiances » ; la page affiche aussi « Toutes les dates sont passées », message automatique du site contredit par sa propre période et par Fréquence Sud : gardé). Liste techno : sur le site en ligne, 8 soirées techno avec affiche du 03 au 16/01 (Lyllian, Ritual Of Bass, Pump Up 3, DJ K-Net, Anl B2B Disrupt Tchaï, DJ K-NET du 16/01, Edition Esterel Arena), donc au moins 3 affiches possibles ; la vérification officielle des affiches se fait à la préparation (secours habituel sinon).
- Soirées des 7 prochains jours (index du site en ligne, 02/01 au 08/01) : 24 (Nice 13, Cannes 3, Monaco 2, Toulon 2, Bandol, Juan-les-Pins, Saint-Laurent-du-Var, Villeneuve-Loubet 1 chacune), dont 12 ce samedi. Relevé du 01/01 : sans heure 11, sans prix 17, sans affiche 15, sans billetterie 1. Rien à ajouter : aucune grosse soirée de Saint-Tropez ni de Cannes ce week-end sur les sources lisibles ; rien inventé.
- Comité (personnages simulés) : la réunion reprise le 01/01 à 9 h 26 n'a tenu que la salle de rédaction (planning, site et fonctionnement « absents » : Groq à sa limite du jour, Gemini sans crédit) ; la reprise automatique la reconvoquera (au plus une fois tous les 3 jours). Questions `archives-france-occitanie` et `jeudi-techno-07-01` tranchées et appliquées hier ; aucune question, aucun point de site ou de fonctionnement retenu sans suite.
- Drive : aucune nouvelle vidéo dans le dossier des vidéos depuis le 30/12 (connecteur Google Drive), rien à copier.
- Reste : suivre la sortie du réel et de la liste techno au contrôle du soir ; Gemini toujours sans crédit (à recharger par le directeur s'il le souhaite).

## 01/01/2027

- Technique : relevé du robot du 31/12 à 13 h 09 (celui du 01/01 passe vers midi). Instagram v26 (v27 sortie le 04/11, repli v21 valable jusqu'au 21/01/2027), 0 faille npm (racine et studio), modèles Groq et Gemini configurés ouverts, actions GitHub à jour, Node 22. Shotgun (429) et Eventbrite (405) toujours fermés aux robots, jamais contournés. Gemini toujours sans crédit (402 à chaque passage du 31/12 au soir). Compteur Claude revenu à 0 au 01/01 (vérifié sur le code : nouveau mois = compteur neuf ; 2 843 / 3 000 au 31/12) : le secours du comité avant publication est disponible, la réserve Groq fermée.
- Annonces depuis le 31/12 : Google, tarif officiel de gemini-3.8-flash : fin du prix de lancement le 01/01/2027 (0,75 → 1,50 $ le million de jetons en entrée, 3,75 → 7,50 $ en sortie) ; coût estimé d'un appel Gemini doublé dans `config.json` (`cout_eur.gemini_appel` 0,004 → 0,008 €), pour que le plafond Gemini reste juste quand le crédit sera rechargé. Meta (Graph API v27 du 04/11, rien de nouveau), Groq (aucun retrait), GitHub Actions (rien), ElevenLabs (entrée sur les prix Gemini de ses agents, non utilisés). Aucune règle de publication modifiée.
- Publications depuis le contrôle d'hier soir : passages de 21 h 07, 22 h 07 et 22 h 39 UTC verts (« tout est en ligne et conforme »), aucun « ::error:: » ni écart d'image ; nuit calme comme d'habitude (aucun passage entre 22 h 52 et 7 h UTC). Story « coup de cœur » OMA Club publiée à 21 h 11 UTC : relue sur l'affiche officielle (jeudi 31 décembre, dès 23 h, 6 rue Halévy, Nice). Post du 31/12 (Girls Night Bringue) : laissé en l'état, décision du directeur.
- Aujourd'hui : réel after movie `2027-01-01-reel-nouvel-an` prêt (vidéo, légende, quatre couvertures, `valide: true` sur accord écrit du directeur du 31/12, planning à 16 h UTC) ; comité réunissable (Groq neuf, Claude à 0). Demain : réel du samedi prêt et validé, liste techno (assez d'affiches officielles du 02 au 10/01 : Moussayon Baltazart, Ritual Of Bass, Pump Up 3, DJ K-NET, Anl B2B Disrupt Tchaï).
- Soirées des 7 prochains jours (index du site en ligne, 01/01 au 07/01) : 18 seulement (Nice 9, Cannes 3, Monaco 2, Toulon 2, Mandelieu 1, Bandol 1), dont 10 le samedi 02/01 : creux habituel de l'après-Nouvel An. Relevé du 31/12 : sans heure 11, sans prix 39, sans affiche 28, sans billetterie 6. Week-end : BeeHive et Lupop (techno Nice, clubbing 06) ne montrent aucune soirée de club de plus le 02/01 ; les sites des clubs (High Club, Jimmy'z) refusent la lecture (403), rien ajouté, rien inventé. Filtre de zone : aucune soirée écartée par la source (`controlerFicheReseau`) dans les passages du 31/12 au soir, donc aucune soirée de la Côte écartée à tort.
- Comité (personnages simulés) : la réunion d'amélioration du jeudi 31/12 a été « tenue » sans aucun avis (IA indisponible : Groq gardé pour les publications, Gemini sans crédit), comme celles du 24/12 et du 28/12, et n'était jamais reprise. Réparé : une réunion sans salle de rédaction ni revue du planning n'est plus tenue, le robot la reconvoque une heure plus tard (au plus une fois tous les 3 jours, `reunionNonTenue` / `reprendreReunion`, `src/equipe-robot.mjs`, test `tests/veille-0101.test.mjs`) ; celle du 31/12 est reconvoquée pour aujourd'hui (`equipe/convocations.json`). Question `archives-france-occitanie` pas encore tranchée (comité impossible à réunir à 21 h 12, 22 h 08 et 22 h 40 UTC, même cause) : reprise au prochain passage. Aucun point de site ou de fonctionnement retenu sans suite.
- Drive : aucune nouvelle vidéo (dernière ajoutée le 21/11), rien à copier.
- Reste : suivre le comité et la sortie du réel de 16 h UTC au contrôle du soir ; décision du comité sur les archives France et Occitanie à appliquer.

## 31/12/2026

- Technique : relevé du robot du 30/12 à 12 h 52 (celui du 31 passe vers midi). Instagram v26 (v27 sortie le 04/11, repli v21 valable jusqu'au 21/01/2027), 0 faille npm (racine et studio ; ws et js-yaml du studio mis à jour ce matin par la tâche de sécurité), modèles Groq et Gemini configurés ouverts, actions GitHub à jour, Node 22. Gemini toujours sans crédit (402). Groq épuisé le 30/12 au soir (qwen 100 / 100 requêtes). Shotgun (429) et Eventbrite (405) toujours fermés aux robots ; Resident Advisor, essayé comme source de remplacement, refuse aussi notre robot (403) : rien de contourné, aucune autre source officielle lisible trouvée pour les soirées Shotgun.
- Risque du Nouvel An (comité, personnages simulés) : 2 823 appels Claude sur 3 000 au matin, après 257 pris le 30/12 par le comité (11 tours avant validation). La réserve Groq (passages hors publication arrêtés à 40 appels pour garder Groq au comité) ne s'ouvrait qu'au plafond atteint, donc trop tard. Réparé avant les passages de 9 h UTC : elle s'ouvre dès qu'il reste moins de 300 appels Claude dans le mois (`reserve_groq_si_claude_restant_sous`, `src/llm.mjs`), test `tests/veille-3112.test.mjs`. Le correctif du 30/12 (style tiré du nom retiré du dossier du comité) devrait éviter la série de refus d'hier ; à vérifier aux passages de 11 h à 17 h UTC.
- CI « Contrôle qualité du site » rouge sur main depuis le 30/12 à 15 h 30 (2 envois) : `outils/controle-donnees.mjs` jugeait « événement de journée » une soirée de 16 h 30 à 1 h (réveillon de Valberg) que le contrôle terrain du 30/12 avait justement rangée en soirée (`duSoir` : début à partir de 14 h et fin après minuit). Contrôle aligné sur la règle du site. Et `outils/tester-site.cjs` aurait échoué aujourd'hui sur « filtre Ce soir incorrect (57) » : les 57 soirées de l'accueil sont toutes du 31/12, « Ce soir » les garde toutes à juste titre ; le contrôle n'exige la réduction que si la liste compte plusieurs jours.
- Annonces depuis le 30/12 : Meta (Graph API v27 du 04/11, aucune entrée en décembre ; changelog Instagram sans entrée depuis le 30/07), Groq (dernier retrait en septembre, nos trois modèles non concernés), Google (dernière entrée le 22/12, gemini-3.8-flash sans arrêt annoncé), GitHub Actions (rien après le 18/12), ElevenLabs (dernière entrée le 21/12). Aucune règle de publication modifiée. TikTok en pause.
- Publications depuis le contrôle d'hier soir : passages de 20 h, 21 h, 22 h et 22 h 45 UTC verts, « tout est en ligne et conforme », aucun « ::error:: » ni écart d'image. Post du 30/12 « Les soirées du Nouvel An » sorti à 17 h 12 UTC (prévu 17 h), stories du 30/12 en ligne (soirées 3, offre, question, astuce). Faits relus ce matin sur les billetteries officielles : CELESTE au Méridien Beach Plaza, 31/12 de 22 h à 5 h (Billetweb) ; La compil' Hits 90s 2000s au Palais de la Méditerranée, 31/12 de 20 h à 2 h (Weezevent). Platurne, L'Antre (Skeno) et Honey Club (Shotgun, 429), Bar Éphémère et Skyfall (Instagram) : sources fermées aux robots, ni confirmés ni contredits. Tests : 1 689, 0 échec (dont panel9, photo Mama Shelter refusée).
- Soirées (relevé du 30/12) : 119 sur 7 jours (Nice 51, Toulon 12, Cannes 10, Monaco 9, Fréjus 6, Mandelieu 4) ; sans heure 14, sans prix 39, sans affiche 25, sans billetterie 6. Reconstruction locale : 149 soirées à venir, les 61 de l'accueil toutes le 31/12. Relecture : « NEW YEAR'S EVE 2026 – Twiga Monte Carlo » (source qui montre une autre soirée à Barcelone) et « NEW YEAR FAST PASS HIGH CLUB » (date de 2024) contredites et retirées par le robot ; le réveillon du Twiga reste par sa fiche Xceed. Rien ajouté à la main.
- Comité (personnages simulés) : question « menu-telephone-rubriques » tranchée le 30/12 à 21 h 08 (8 voix pour l'option 1) : appliquée, groupe « Styles » (Techno, House, Afro, Shatta, Latino, Rap) dans le menu du téléphone juste après « Sortir », seulement les styles qui ont des soirées à venir. Partie fixe de l'accueil après reconstruction locale : 113 185 o pour 113 864 (budget inchangé, marge 679 o). Version 2.13.05. Aucun point de site ou de fonctionnement retenu sans suite.
- Drive : aucune nouvelle vidéo depuis le 20/12, rien à copier.
- Reste : marge de 679 o seulement sur la partie fixe de l'accueil, à surveiller au contrôle qualité des prochains envois ; comité du post du 31/12 à suivre (passages de 11 h à 17 h UTC).

## 30/12/2026

- Technique : relevé du robot du 29/12 à 13 h 34 (celui du 30 passe vers midi). Instagram v26 (v27 sortie le 04/11, repli v21 valable jusqu'au 21/01/2027), 0 faille npm (racine et studio), modèles Groq et Gemini configurés ouverts, actions GitHub à jour, Node 22. Shotgun (429) toujours fermé aux robots, jamais contourné. Xceed Cannes, Toulon et Saint-Tropez répondent mais n'affichent aucune soirée (vérifié à la main : page vide, pas une panne ; Nice en affiche 8).
- Annonces depuis le 29/12 : Meta (Graph API : dernière version v27 du 04/11 ; changelog Instagram sans entrée depuis juillet), Groq (dernier retrait en septembre, nos trois modèles non concernés), Google (22/12 : `Agent.base_environment` déprécié, non utilisé ; gemini-3.8-flash sans arrêt prévu), GitHub (rien sur Actions), ElevenLabs (dernière entrée le 21/12, rien pour la synthèse vocale). Aucune règle de publication modifiée. TikTok en pause.
- CI « Contrôle qualité du site » rouge depuis le 29/12 à 7 h 09 (5 envois) : 1) partie fixe de l'accueil à 113 998 puis 115 370 o pour 113 864 : les listes par soirée (fins des compteurs du menu, soirées du bloc « ouvert ce soir ») grossissent la semaine du Nouvel An ; 2) depuis les apostrophes typographiques du 29/12, le test cherchait « Type d'avantage » avec une apostrophe droite dans le message du formulaire partenaires. Réparé sans relever le budget : écarts nuls écrits vides et fenêtre de 30 h pour `data-fins`, `data-soirs` de la veille au surlendemain en minutes (au lieu de 9 jours en millisecondes) ; ces listes de données sortent de la partie fixe, comme les cartes, avec leur propre plafond (4 000 o) ; test accepte l'apostrophe typographique. Reconstruction locale : partie fixe sous le budget. Tests `tests/veille-3012.test.mjs`.
- Correction (même jour) : la sortie de `data-fins` et `data-soirs` hors de la partie fixe, avec leur propre plafond de 4 000 o, était un assouplissement du budget : annulée, budget de l'accueil rétabli tel quel (fixe 113 864 o, tout compté, sans plafond à part). Vraie économie de 2 166 o (reconstruction locale, même agenda : partie fixe 113 667 → 111 501 o, total 269 098 → 266 932 o, marge 2 363 o) : horaires du bloc « ouvert ce soir » de l'accueil écrits en forme compacte (« 56,2400,0500 » au lieu du JSON, lus par `lirePlages` dans site/app.js, ancien format toujours lu sur les autres pages) et `data-soirs` de ce bloc réduit à [jour, heure], les seuls champs lus par la page. app.js allégé d'autant (formats de date de Paris en double remplacés par `jourParisMs` et `heureParisMs`) : 316 676 o minifié, plafonds de poids inchangés. Tests : `tests/veille-3012.test.mjs` (budget sans plafond à part, aller-retour des plages), deux tests adaptés au nouveau format.
- Publications : le post du 29/12 « 8 sorties qu'on valide » (liste du 31/12 au 02/01, 8 soirées) est sorti à 19 h 11 Paris, en ligne et conforme ; stories du 29/12 en ligne (sauf « soirées », rien de conforme, rien publié). Le passage de 18 h 07 UTC a fini en « tests en échec » (emoji dans l'actu Multi Prizme II), réparé dans l'heure par la relecture du 29/12 ; passages suivants verts. Faits relus aujourd'hui sur les pages officielles : Twiga (Xceed : 31/12, 1 h ; 150 € était le 2e tarif, épuisé, 175 € en vente ; règle déjà ajoutée hier soir), High Club NEW YEAR (23 h, 40 €), Le Crime (02/01, 20 € épuisé, 25 € en vente), Frenchy à l'Allianz Riviera (19 h 30). Les 4 soirées Shotgun (Playa Chica, Jimmy'z, Glass Club, OMA) : page fermée aux robots (429), ni confirmées ni contredites. Post du 30/12 (liste du Nouvel An, 18 h 07 Paris) pas encore préparé à 7 h UTC, normal.
- Soirées (relevé du 29/12) : 115 sur 7 jours (Nice 48, Toulon 12, Cannes 9, Monaco 9, Fréjus 6, Mandelieu 4) ; sans heure 13, sans prix 35, sans affiche 23, sans billetterie 6. Doublons du Nouvel An retirés (contenus/soirees-retirees.json, motif écrit) : « New Year's Eve Party Francis Key » = réveillon du Twiga (Beehive le place au Twiga Monte-Carlo, 00:30) ; « New Year's Eve 2026/2027 – Kosma Club » (1er/01 à 18 h, heure absente de son texte) = l'after compris dans « Je Dis Techno + After » (23 h à 11 h) ; « Nouvel An Cannes 2027 » (reel, Gare Maritime, 30 €) = « Platurne – New Year Techno Blast » (Shotgun, Gare Croisette, 28,25 €) : le prix de la billetterie reste (règle du 19/12), point Platurne fermé. Restent ouverts : heure du Maat (after du 1er janvier, carte le 01/01 sans heure ; Shotgun illisible), affiche du Kosma « 01.12 ». La relecture du 28/12 qui contredisait « Club Francis Key » (30/12) comparait une soirée récurrente à sa date du 28/12 (page Beehive : 30/12, 1/01 et 2/01 à 00:30) : contradiction non fondée, la carte reste.
- Comité (personnages simulés) : décision « reveillon-31-post » (liste datée le 31/12) appliquée, rien à changer : le 31/12 reste « libre » et la règle du 24/12 en fait la liste datée (vérifié). Refus du 29/12 (style « club » absent de la fiche, titre sans la période) justifiés, le 3e post a été validé. Vigie du 29/12 : le journal disait « réunion extraordinaire convoquée » alors qu'aucune ne l'était (déjà une le 28/12, moins de 3 jours) ; il dit maintenant ce qui s'est vraiment passé (`src/equipe-robot.mjs`). Aucun point de site ou de fonctionnement retenu sans suite.
- Drive : aucune nouvelle vidéo depuis le 20/12 (dernière ajoutée le 21/11), rien à copier.

## 29/12/2026

- Technique : relevé du robot du 28/12 à 14 h 21 (celui du 29 passe vers midi). Instagram v26 (v27 sortie le 04/11, repli v21 valable jusqu'au 21/01/2027), 0 faille npm (racine et studio), modèles Groq et Gemini configurés ouverts, actions GitHub à jour, Node 22. Shotgun (429) et Eventbrite (405) toujours fermés aux robots, jamais contournés. Gemini toujours sans crédit (402).
- Publications : toujours aucun post dans le fil depuis le réel du 26/12 ; le bon plan du 28/12 n'est pas sorti (« PAS PUBLIÉ » à 21 h 07 et 22 h 07 UTC). Causes lues dans le passage de 20 h 23 UTC : Groq épuisé (jetons de qwen à 195 510 / 200 000, requêtes de gpt-oss-20b à 100 / 100), puis le comité (personnages simulés), réuni sur Claude après le relèvement du plafond du mois (3 000), a refusé pour des faits faux (« 25 € » pour « 20/25 € », titre « cette semaine » sur des soirées du 31/12 au 2/01), refus justifié ; enfin aucune affiche vérifiable sans Groq (vision), donc pas de carrousel de secours. Le contrôle du soir a déjà réparé les légendes (vérifiées contre les fiches avant le comité, 642eef4) et la réserve Groq en jetons (d1d84b7) : non refait ici.
- Réparé : le journal du robot écrivait « plafond du jour atteint pour anthropic, appel évité » à chaque appel du comité alors que l'appel partait en exception pour publier (plafond du jour seul) ; diagnostic faussé. Message écrit seulement quand l'appel est vraiment refusé (`src/llm.mjs`), test `tests/veille-2912.test.mjs`. Aujourd'hui Claude est à 2 538 / 3 000 appels du mois : le comité a son secours.
- Annonces depuis le 28/12 : rien de nouveau chez Meta (changelog Graph API : dernière version v27 du 04/11, aucune annonce de décembre), Groq (dernier retrait en juin), Google, GitHub Actions. ElevenLabs : entrée du 21/12 sur des modèles tiers de ses agents (non utilisés). TikTok en pause.
- Soirées des 7 prochains jours : 112 (Nice 45, Toulon 12, Cannes 9, Monaco 9, Fréjus 6, Mandelieu 4) ; sans heure 12, sans prix 32, sans affiche 22, sans billetterie 7. Nouvel An bien couvert : Cannes 7 (Gare Maritime, Platurne, Glass Club, Elva, Skyfall, Croisette, Naya), Monaco 9 (Jimmy'z, Twiga, Buddha-Bar, Rascasse, Celeste, Amazónico, Blue Gin, Port Hercule, Place du Casino), Toulon 10, Saint-Tropez 2 (AREV, port ; clubs fermés l'hiver). Rien ajouté à la main.
- Comité (personnages simulés) : réunion du lundi 28/12 « absente » (IA indisponible) ; réunion extraordinaire convoquée par la vigie (2 jours sans post), tenue au prochain passage ; avertissements automatiques à Diego Sow et Rayan Gomez. Aucune question en attente, aucun point de site ou de fonctionnement retenu sans suite.
- Drive : aucune nouvelle vidéo ni musique (relevé du 28/12, 81 vidéos), rien à copier.
- Reste : post du 29/12 (libre) à suivre au contrôle du soir ; si le comité refuse encore, regarder les refus contre les nouvelles légendes sourcées.

## 28/12/2026

- Technique : relevé du robot du 28/12 à 7 h 12. Instagram v26 (v27 sortie le 04/11, repli v21 valable jusqu'au 21/01/2027), modèles Groq et Gemini configurés ouverts (gemini-3.8-flash sans date d'arrêt), actions GitHub à jour, Node 22 (fin de vie avril 2027). npm audit non refait (veille hebdomadaire de ce matin). Shotgun (429) et Eventbrite (405) toujours fermés aux robots, jamais contournés. Gemini toujours sans crédit (402).
- Cause réelle du post manquant du 27/12 : plafond du mois de Claude atteint (2 501 / 2 500) et Gemini sans crédit, le comité (personnages simulés) ne tient plus que sur Groq. La documentation Groq confirme 100 requêtes par jour et par modèle (gpt-oss-120b, gpt-oss-20b, qwen3.8-27b). Le 27/12, Groq était déjà épuisé à 9 h 11 UTC par les passages hors publication, avant la fenêtre du comité ; à 0 h 56 UTC le 28/12, la réunion extraordinaire de nuit l'a de nouveau vidé (« Used 100 »). Réparé : tant que Claude ne peut pas relayer le comité, les passages hors publication (veille, site, réunions) s'arrêtent à 40 appels Groq réussis par jour (`max_appels_groq_hors_publication_jour`), le reste est gardé pour le comité et le post. Plafond Claude non modifié (décision du directeur en attente). Test `tests/groq-reserve-2812.test.mjs`. Poussé à 7 h 18 UTC, avant la fenêtre du comité.
- CI « Contrôle qualité du site » en échec sur le commit de la veille hebdomadaire (8ea058c) : « grille avec un trou visible » sur ordinateur (accueil, /soirees-nice/). Reproduit en local avec l'horloge du test (29/12, 23 h 30) : la seule soirée du jour, sans affiche (billet compact), restait collée en haut à côté du panneau « week-end », 269 px de vide noir dessous ; la règle du billet (align-self:start, plus précise) battait celle du panneau du 20/12. Réparé dans `site/style.css` (carte et billet étirés sur la rangée), test `tests/suggestion-2812.test.mjs`, tester-site vert après reconstruction locale, budgets inchangés (style.css 281 922 caractères pour 282 000, app.js non touché). Version 2.12.13.
- Annonces depuis le 27/12 : rien de nouveau chez Meta (changelog Graph API : aucune annonce de décembre), Google (dernière entrée le 18/12), GitHub (seulement des détecteurs de secrets, rien sur Actions), Groq (limites confirmées, aucun retrait). TikTok en pause. ElevenLabs : rien de nouveau repéré.
- Publications : aucun post dans le fil depuis le réel du 26/12. Après 19 h 50 UTC le 27/12 : passages de 20 h 02 (comité impossible à réunir, 7 tours sans IA), 21 h 07 et 22 h 07 (auto-contrôle « libre : PAS PUBLIÉ »), 0 h 56 (nuit, sans post). Le post du 27/12 n'est donc jamais sorti ; stories du 27/12 en ligne. Post du 28/12 (bon plan petits prix, 17 h 07) : pas encore préparé à 7 h 30 UTC, normal (comité dans les 6 h avant) ; la boucle réparée ce matin prend un autre format si le bon plan n'a pas 2 affiches officielles (`tests/urgence-2812.test.mjs`, vert).
- Soirées des 7 prochains jours : 103 (Nice 42, Toulon 9, Monaco 9, Cannes 8, Mandelieu 4, Fréjus 4) ; sans heure 11, sans prix 25, sans affiche 20, sans billetterie 6. Ajouté : « Le Nouvel An au Sheraton » (Nice, 31/12, 20 h 30 à 2 h, dès 149 €, dîner puis DJ set), relu sur la fiche de l'office de tourisme. Gotha (Cannes) : aucune soirée du 31/12 sur une source lisible ; Saint-Tropez : 2 soirées (AREV, port), clubs fermés l'hiver ; Jimmy'z (SBM) refuse les robots. Fiches douteuses relevées dans la collecte (« Offre de billets cadeaux 2027 », Caribbean Royal en double à « Nice (lieu à confirmer) », Blakeys sans lieu, Nameless à Mandelieu classé à Nice) : déjà écartées du site par les filtres de lieu, rien de publié.
- Comité (personnages simulés) : réunion extraordinaire tenue à 1 h UTC (vigie : aucun post le 27/12), revue du planning « absent » faute d'IA ; avertissements automatiques à Diego Sow et Rayan Gomez. Aucune question en attente (toutes appliquées), aucun point de site ou de fonctionnement retenu sans suite.
- Drive : aucune nouvelle vidéo (dernière ajoutée le 21/11), sauvegarde à jour.
- Reste : la réunion du lundi (passage de 9 h UTC) et le comité dépendent de Groq seul jusqu'au 01/01 ou jusqu'à la décision du directeur sur le plafond Claude ; si Groq refuse quand même, aucun post ne part (règle du 10/12).

## 27/12/2026

- Technique : relevé du robot du 26/12 à 11 h 42 (celui du 27 passe vers midi, retard habituel). Instagram v26 (v27 sortie, repli v21 valable jusqu'au 21/01/2027), 0 faille npm (racine et studio), modèles Groq et Gemini configurés ouverts, actions GitHub à jour, Node 22. Gemini toujours sans crédit (402 le 26/12 à 12 h 11, à recharger par le directeur) : le comité est passé sur Claude Haiku, rien de bloqué. Groq : aucun 429 réel dans les passages du soir. Modération : permissions Facebook toujours absentes du jeton (pages_manage_engagement, pages_read_user_content, pages_messaging, pages_manage_posts), rien de bloqué. Shotgun (429) et Eventbrite (405) toujours fermés aux robots, jamais contournés.
- Annonces depuis le 26/12 : rien de nouveau chez Meta (changelog Instagram), Groq (aucun retrait, baisse des limites gratuites toujours non confirmée par Groq), Google (gemini-3.8-flash sans date d'arrêt), GitHub Actions (seul CodeQL Action v3 retiré en décembre, non utilisé), TikTok (en pause). ElevenLabs : Lipsync (21/12) et Voice Changer v2 (14/12), sans effet sur nous. Règle Meta du 02/12 (IA réaliste sans étiquette non recommandée) : toujours sans risque, les couvertures sont en vraies photos depuis le 17/12.
- Publications : rien depuis le réel du 26/12 (18 h 11 UTC, vérifié hier soir). Stories du 26/12 toutes en ligne (soirées 3, rappel du Bal des Fous, question, repost, coeur Twiga) ; tous les passages du 26/12 au soir réussis, aucun « ::error:: », aucun écart d'image. Post du jour (dimanche, chaque_jour) pas encore sorti : prévu cet après-midi.
- Soirées des 7 prochains jours : 106 (Nice 43, Toulon 9, Monaco 9, Cannes 7, Mandelieu 4, Fréjus 4) ; sans heure 11, sans prix 24, sans affiche 21, sans billetterie 6. Nuit du 31/12 : 97 soirées du 31/12 au 3/01. Doublon trouvé : Nouvel An du Town (Vieux Nice) en deux cartes, « Journée de l'An 2027 – Town » (20 h) et « Uptown Nice New Year's Eve » (22 h), mêmes 10 €, même DJ, même « 25 Rue Benoit Bunico » dans les deux textes, titres sans mot commun. Réparé : même lieu, même nuit, 3 h d'écart au plus, même adresse écrite dans les deux textes et aucun prix différent = une soirée (`fusionnerMemeNuit`, test `tests/veille-2712.test.mjs`). Ajouté : « Le Nouvel An de Ginger & Misstik x Pamela's Restaurant » (Nice, 31/12, 20 h à 1 h 30, 65 €), relu sur la fiche de l'office de tourisme (evenements-manuels.json). Gotha et Baoli (Cannes) : aucune soirée du 31/12 annoncée sur une source lisible ; Jimmy'z (Monte-Carlo SBM) refuse les robots (403).
- Comité (personnages simulés) : les 4 points de fonctionnement « retenus » des 25 et 26/12 (comité 12 h avant, rappel automatique) notés traités sans changement : la règle du directeur fixe le comité 6 h avant, et 6 des 7 derniers posts sont sortis 10 à 11 min après l'heure prévue (seul le 24/12, panne du secours, réparée). Le point revient chaque jour à cause du retard du 24/12, qui sort de la fenêtre de 3 jours ce soir. Comité impossible à réunir à 2 h 30 le 26/12 (IA de nuit), tranché à 9 h 12. Le refus du « 8 sorties qu'on valide » (styles « Techno, Shatta » sur le High Club) était justifié : déjà réparé le 26/12 à 14 h 21 (contrôle terrain). Aucune question en attente.
- Outils de test du site (reconstruction locale) : `outils/tester-site.cjs` se plaçait au samedi suivant (02/01, 23 h 30) alors que l'accueil, limité aux 60 prochaines soirées, s'arrête au 31/12 : « agenda presque vide (0) » sur tous les écrans, et le contrôle qualité aurait échoué à chaque envoi jusqu'au 02/01. Il prend maintenant le premier jour à venir de l'accueil quand le samedi tombe après, et ses deux styles de test parmi ceux proposés (aucune soirée house à l'accueil avant le Nouvel An : plus de bouton « house », étape arrêtée). `outils/tester-scenarios.cjs` jugeait illisible le mot en dégradé or du thème Nouvel An (couleur « transparente » lue comme du noir) : la mesure prend la couleur la plus sombre du dégradé. Site reconstruit en local (worktree) : tester-site et tester-scenarios verts, budgets d'app.js inchangés.
- Drive : aucune nouvelle vidéo (dernière ajoutée le 21/11), sauvegarde à jour.

## 26/12/2026

- CI « Contrôle qualité du site » en échec depuis le 25/12 au soir (5 passages) : la partie fixe de l'accueil pesait 115 055 o pour un budget de 113 864 o. Cause : les listes par soirée (fins des soirées dans le menu, répétées 4 fois ; pastille « Ce soir » en millisecondes) grossissent avec l'agenda (153 soirées à venir). Réparé sans relever le budget : `data-fins` en écarts de minutes, pastille en minutes, `data-notif` entre apostrophes, 3 jours au lieu de 4 → 113 658 o (reconstruction locale). Tests : `tests/poids-accueil-2612.test.mjs`, deux tests adaptés au nouveau format (même comportement vérifié).
- Post du 25/12 (« Où sortir ce week-end ») : « Live Music » des Folies d'Edmonde montré deux fois (l'agenda Beehive donnait l'adresse comme lieu) et « minuit » affiché pour une soirée sans heure (lue à 23 h 59). Réparé : même numéro et même rue = même lieu, titre court contenu dans l'autre = même soirée (`fusionnerMemeNuit`) ; aucune heure affichée pour une soirée sans heure (`heureSi`, diapos, légende, rendu, motion). Test : `tests/veille-2612.test.mjs`.
- Resté ouvert : heure du Twiga (Solly Smith) affichée 20 h, l'affiche officielle dit « from 00:30 » ; source Instagram illisible pour les robots, non tranché.
- Technique : relevé du 25/12 à 12 h 16, rien de nouveau (Instagram v26, v27 sortie ; 0 faille npm). Soirées des 7 prochains jours : 121 (Nice 48, Monaco 11, Toulon 9, Cannes 9). Drive : rien de nouveau. Comité (simulé) : décision techno-debut-janvier appliquée hier soir, rien en attente.

## 25/12/2026

- Technique : dernier relevé du robot le 24/12 à 12 h 30 (celui du 25 tourne vers 12 h 20, retard habituel de GitHub, pas un échec). API Instagram v26 (v27 sortie, v26 reste valable), 0 faille npm (racine et studio), Gemini 3.8 Flash ouvert, modèles Groq utilisés ouverts (les listes de préférence de `src/llm.mjs` sont filtrées sur les modèles ouverts), actions GitHub à jour, Node 22 (fin de vie avril 2027).
- Annonces officielles : rien de nouveau repéré depuis le 24/12 dans le relevé (seul l'en-tête Meta v27.0, déjà noté). Pas de lecture web complète ce matin (jour férié, pas de changelog nouveau signalé par le robot).
- Soirées des 7 prochains jours : 121 (Nice 44, Cannes 11, Monaco 11, Toulon 10, La Garde 5, Fréjus 5) ; manquants : prix 28, affiche 18, billetterie 5, heure 0. 18 sources sans soirée lue (Shotgun 429, Eventbrite 405 : protections anti-robots, jamais contournées).
- Relecture : Twiga NYE et High Club Fast Pass retirés (contredits par leur source) ; Celeste confirmé (date, heure, lieu) sur Billetweb, seuls les styles « house / tech house » retirés (absents de la fiche officielle).
- Publications : le post du 24/12 (« Ton week-end est réglé », publié à 20 h 18 Paris après le correctif du secours) et ses stories sont en ligne et conformes (contrôle du soir). Aucun passage en échec depuis.
- Comité (personnages simulés) : aucune question ni point de site ou de fonctionnement en attente.
- Drive : aucune nouvelle vidéo ni musique (81 vidéos relevées).

## 24/12/2026 : veille quotidienne

- Technique : dernier relevé du robot le 23/12 à 12 h 21 (celui du jour, prévu à 5 h 17 UTC, est retardé par GitHub comme chaque jour, pas en échec). API Instagram v26 (v27 sortie, v26 reste valable), 0 faille npm (racine et studio), modèles Groq et Gemini configurés tous ouverts, actions GitHub à jour. Billetteries : Shotgun 429 et Eventbrite 405, inchangés (protections anti-robot, jamais contournées).
- Nuit du 23 au 24/12 : contrôle terrain fini et mis en ligne (version 2.12.06), CI qualité verte sur f73d0ba2613. L'échec CI de 1 h 43 venait du test « casser le site » (puce de ville masquée la nuit), corrigé.
- Relecture : deux fiches contredites retirées automatiquement, à juste titre (« NEW YEAR'S EVE 2026 – Twiga Monte Carlo » : la source renvoie à une soirée de Barcelone de 2025 ; « NEW YEAR FAST PASS HIGH CLUB »).
- Soirées du 24 au 27/12 : 42 (Nice 16, Cannes 5, Antibes 3, La Garde 3, Monaco 2, Toulon 2…). Prix manquants surtout sur les soirées du 116 av. de Digne et les « After Christmas Party » : non publiés par les organisateurs, rien d'inventé.
- Publications : rien de sorti depuis le post du 23/12 (vérifié hier soir). Aujourd'hui jeudi : créneau techno.
- Comité (personnages simulés) : décision « libre-trois-bons-plans » appliquée. Bon plan sorti la veille : le post libre devient la liste datée des soirées. Cause réelle des trois « 10 € max » : le bon plan était le premier candidat de secours du comité. Les candidats ne reprennent plus une famille publiée la veille (`famillesRecentes`). Aucun point retenu en attente dans `site.json` ni `fonctionnement.json`.
- Drive : aucune nouvelle vidéo, sauvegarde à jour (les 8 vidéos non copiées du 21/11 ne sont pas des vidéos de soirée : cuisine, déco, recettes).

## 23/12/2026 : veille quotidienne

- Technique : relevé du robot du 22/12 à 12 h 44. API Instagram v26 (v27 disponible, repli v21 jusqu'au 21/01/2027), 0 faille npm, Node 22. Gemini : modèle configuré gemini-3.8-flash, sans date d'arrêt annoncée ; la liste des modèles se règle seule. Aucun passage de robot en échec depuis le contrôle du soir.
- Relecture : « La Grande Nuit de la Saint-Sylvestre sur le Port de Saint-Tropez » était « contredite » (date et heure), donc retirée de l'agenda à tort. La page officielle (Saint-Tropez Tourisme) dit « Jeudi 31 décembre à partir de 19h30. Gratuit », comme notre fiche. Cause : la source donne une date seule, écrite minuit UTC (31/12 à 01:00 heure de Paris), lue comme la nuit du 30. Même erreur pour la fiche Xceed du Twiga. `relireSoiree` (src/relecture.mjs) compare maintenant le jour seul pour une source à minuit et lit l'heure dans le texte ; test ajouté. Les deux verdicts faux sont retirés de contenus/relecture.json : la relecture de demain les refait.
- Autres contredites, à juste titre : la fiche High Club « NEW YEAR FAST PASS » (lien Xceed 149721 vers une soirée de Barcelone de 2024), la fiche Twiga Francis Key (retirée hier). La fiche High Club avec le bon lien (148674) reste.
- Soirées : 45 dans les 7 jours (Nice 19, Cannes 4, Toulon 3, Antibes 3, La Garde 3…), 11 sans prix, 6 sans affiche, 7 sans heure, 4 sans billetterie. Week-end du 25 au 28/12 : 34 soirées.
- Publications : 22/12 « Les soirées à 10 € max » en ligne et conforme (vérifiée hier soir). Post du 23/12 pas encore sorti (prévu à 17 h).
- Comité (personnages simulés) : deux points de fonctionnement du 22/12 traités. Heure cible à 17 h : déjà en place. Publier dès la validation : refusé (règle du directeur, publication à l'heure prévue). Les retards de 176 et 162 min cités sont réels (16 et 18/12), réparés depuis ; ils sortent de la moyenne le 25/12. Aucune question en attente.
- Drive : aucune nouvelle vidéo depuis le 18/12, sauvegarde à jour.

## 22/12/2026 : veille quotidienne

- Technique : relevé du robot du 21/12 13 h (celui du 22 pas encore passé). API Instagram v26 (v27 disponible, repli v21 jusqu'au 21/01/2027), 0 faille npm, Node 22, pas de retrait de modèle Groq ou Gemini annoncé depuis hier. Billetteries anti-robot inchangées (Shotgun 429, Eventbrite 405 : jamais contournées).
- CI qualité en échec le 21/12 à 22 h 05 (9e5f95b, accès des IA ouvert, décision du fondateur du 21/12) : `outils/tester-securite.cjs` exigeait encore le blocage de GPTBot, ClaudeBot, CCBot et Google-Extended. Test adapté au nouveau standard (`standards/exigences-communes.md`) : ces robots doivent être autorisés (Allow: /) avec /out/ fermé, les aspirateurs (Bytespider, img2dataset) toujours refusés. Rejoué en local : aucune faille.
- Soirées : 36 dans les 7 jours (Nice 15, Toulon et La Garde 6, Monaco 2, Cannes 2, Antibes 2…), 10 sans prix, 10 sans affiche, 4 sans heure, 3 sans billetterie. Doublon trouvé pour le 26/12 : « X-Mas Party By Nightcore » (Shotgun, « L'Antre Bar Électro », 21 h) et « XMAS PARTY BY NIGHTCORE » (Instagram, « L'Antre Techno », 22 h). Règle ajoutée dans `memeSoiree` (même enseigne, même ville, 2 h d'écart au plus, un mot propre en commun) avec test ; les deux salles du casino de Beaulieu restent séparées. À surveiller : « La Sauvagerie de Noël » au Honey Club (nuit du 24 à minuit, 15 €, et 25 à 22 h, 12 €) : deux posts Instagram, impossible de trancher sans lire la source.
- Publications : 21/12 bon plan « 10 € max l'entrée » en ligne et conforme, 4 stories. Post du 22/12 pas encore publié (prévu dans l'après-midi).
- Comité (personnages simulés) : question `concerts-sans-texte` tranchée (lecture stricte gardée), notée appliquée sans changement. Aucun point retenu en attente dans `site.json` ni `fonctionnement.json`.
- Drive : aucune nouvelle vidéo depuis le 18/12, sauvegarde à jour.

## 21/12/2026 : veille quotidienne

- **Publications du 20/12** : post libre « Ça tape fort du 31 décembre au 16 janvier » (16 h 10 UTC) et 5 stories, faits relus sur les billetteries (RA, Shotgun) : conformes. Légende sortie sur une ligne après révision du comité : `reparerRevision` remet les retours à la ligne (soir du 20/12). Contrôle qualité du site de nouveau au vert (version 2.11.01, accueil limité aux 60 prochaines soirées, page /agenda/).
- **Faux retard après minuit** : à 0 h 26 à Paris, le bon plan du lundi prévu à 17 h 07 était noté « EN RETARD » (heure UTC de la veille comparée au jour de Paris). Minutes comptées depuis minuit à Paris (`minutesUtcJourParis`, src/dates.mjs) et heure prévue réelle du créneau.
- **Comité (personnages simulés)** : 20/12, 3 refus d'un reel Flash tiré d'une actu vérifiée (Afrochella Mountain, Isola 2000) faute de fiche : l'actu et sa source partent maintenant dans le dossier (`actusDeSource`, `actus_sources`). 3 refus de « Moins de 10 € l'entrée » pour une soirée à 10 € pile : titres « 10 € max », la règle reste à 10 € ou moins. Décision `prix-sur-place` appliquée le 20/12.
- **Technique** : relevé du 20/12 (celui de ce matin pas encore passé). Instagram v26.0 (v27.0 disponible, rien d'obligatoire ; v21.0, notre repli, s'arrête le 21/01/2027) ; aucun retrait Groq annoncé, nos modèles (gpt-oss-120b, gpt-oss-20b, qwen3.8-27b) ouverts ; Gemini 3.8 Flash ouvert ; actions GitHub à jour, 0 faille npm, Node 22. Shotgun (429) et Eventbrite (405) toujours bloqués aux robots, non contournés.
- **Soirées (7 jours)** : 26 (Nice 15, Toulon 3, Antibes 2, autres 6) ; sans heure 3, sans prix 12, sans affiche 8, sans billetterie 3. Semaine de Noël plus creuse ; nouvelle-vague.com toujours active (12 soirées publiées).
- **Drive** : aucune nouvelle vidéo depuis le 18/12, sauvegarde à jour.
- **Reste** : fusion à tort « Prohibition Edition » (Casino de Beaulieu) avec « The Other Side » (Sky Club) le 31/12 (contrôle complet de ce lundi) ; ligne Club Sonore du carrousel du 31/12 à corriger à la main par le directeur.

## 20/12/2026 : veille quotidienne

- **Publications du 19/12** : carrousel « Ton 31 décembre sur la Côte » (16 h 10 UTC) et réel du samedi (18 h 10 UTC), relus conformes ; tous les passages jusqu'à 1 h 11 UTC réussis. Erreur de lieu dans le carrousel (« New Years on the Beach » : Playa Chica, Mandelieu-la-Napoule, 22 h, et non Club Sonore, Nice, 19 h) corrigée dans les données le 19/12 au soir ; légende à corriger à la main par le directeur.
- **Contrôle qualité du site en échec depuis le 19/12** : faux doublon « New Year's Eve » (La Rascasse et Monte-Carlo Bay, même titre affiché) : le lieu entre dans la clé des doublons, correction automatique erronée retirée. Scénarios d'usage et 2 tests réparés (testeur sur une fiche passée, style « shatta » absent des données, poids de l'accueil, trou dans la grille du samedi, « mythique » remis par la recherche des lieux) : contrôle qualité au vert à 7 h 57 UTC (version 2.10.02). Filtres à 0 résultat du 19/12 à 20 h 46 non reproduits. Restent pour lundi : panneau « week-end » vide quand plus aucune soirée d'ici dimanche, soirée de La Séguinière (Maine-et-Loire) hors zone.
- **Comité (personnages simulés)** : 3 points de fonctionnement retenus sur un « retard moyen de 76 min ». Mesure fausse : l'historique gardait le créneau tiré au sort, pas l'heure prévue du second post. Heure prévue réelle désormais gardée ; propositions (réunion à 12 h, 3 h, approbation automatique) non appliquées, contraires aux règles du directeur.
- **Technique** : relevé du 19/12 (le robot de ce matin n'est pas encore passé). API Instagram v27.0 disponible (on reste en v26.0, repli v21.0) ; rien de nouveau au changelog Instagram depuis le 05/10. Groq : aucun retrait annoncé ; une baisse des limites gratuites au 14/12 est rapportée par un blog, non confirmée par Groq. npm : 0 faille. Drive : aucune nouvelle vidéo depuis le 18/12.

## 19/12/2026 : veille quotidienne

- **Publications du 18/12** : aucun post de 10 h 11 à 19 h 07 UTC (carrousels « décembre » avec 1 ou 2 affiches vérifiées sur 3). Le post prêt du Bal des Fous a été avancé au 18/12. Le passage de 20 h 07 UTC n'a pas démarré (panne réseau de GitHub, checkout impossible, reprise du checkout ajoutée au workflow). Le passage programmé, lancé en retard à 20 h 28 UTC, a publié à 20 h 41 UTC (21 h 41 Paris) : https://www.instagram.com/p/DhGordTGq9H/, plus une story, contrôlé conforme. Tous les passages de 21 h 07 à 0 h 22 UTC ont réussi.
- **Post du 19/12** (réel du samedi, validé, prévu vers 16 h UTC) : faits relus ce matin sur les sources officielles. Bandol (soirées DJ du village de Noël, samedis du 12/12 au 02/01, 18 h-23 h, quai Charles-de-Gaulle) sur bandoltourisme.fr. Xmasroc (19/12, 19 h 30, Castelroc, Monaco ; Diego (CO), Arkitek, Nico Farow) sur Eventbrite. Stella Peel, Tessina et Old Ships (19/12, 20 h 30, Salle Blackbox, Nice) sur nice.fr. Tout est conforme.
- **Réparé** : la relecture laissait les soirées DJ de Bandol en « date absente » ; la page donne une période (« Du 12/12/2026 au 02/01/2027, le samedi »). `periodeEcrite` confirme maintenant une date comprise dans une période écrite, seulement si la page nomme aussi ce jour de la semaine (test `relecture-1912`).
- **Relevé du robot** : dernier relevé le 18/12 à 11 h 22 UTC (celui de ce matin pas encore passé). Instagram v26.0 (Meta en v27.0, rien d'obligatoire) ; actions GitHub à jour ; 0 faille npm ; Node 22. Shotgun (429) et Eventbrite (405) toujours bloqués aux robots, non contournés. Une source trouvée par les ingénieurs (nouvelle-vague.com, 14 soirées publiées).
- **Annonces** : rien de nouveau chez Meta (dernier changelog Instagram le 05/10/2026 ; v21.0 retirée le 21/01/2027).
- **Soirées 18-24/12** (relevé du robot) : 46 ; 18 sans prix, 14 sans affiche, 4 sans heure.
- **Comité (personnages simulés)** : aucune question ouverte. Revue du fonctionnement du 19/12 : 2 points retenus. Le premier est déjà en place (réunion 6 h avant, rien sans approbation, /pilotage/). Le second, vérifier tôt qu'un format a ses 3 affiches, est gardé pour le contrôle complet de lundi.
- **Drive** : aucune nouvelle vidéo, sauvegarde à jour.
- `npm test` : 1 338 sur 1 338.

## 18/12/2026 : veille quotidienne

- **Publications du 17/12** : carrousel « Les soirées à moins de 10 € » en ligne (20 h 27 Paris, conforme), 4 séries de stories en ligne. Le contrôle du soir a déjà réparé les causes du retard (affiche Instagram expirée, installation en échec à 13 h 12). Passages de 21 h à 1 h 27 sans erreur. Post du 18/12 : « incontournables commercial », préparé à partir de 9 h UTC.
- **Réparé** : une soirée trouvée par la recherche web, « Jimmy'z – Friday Night DJ Set (DJ Karl Hannaberg) » (18/12, 150 €), avait pour source la page générale du club, sans cette date ni cette heure ; le programme officiel du Jimmy'z publié s'arrête en septembre (seul le Nouvel An est annoncé en décembre). Règle ajoutée à la relecture : source lisible sans la date ni l'heure = soirée retirée de l'agenda et des posts ; une soirée récurrente dont l'heure est lue (Bandol, « tous les samedis ») reste. Test ajouté.
- **Contrôle qualité du site** : un échec à 19 h 44 UTC (3 pages de bars de Monaco, une carte de soirée écrasée dans une 4e colonne en trop sur ordinateur) ; passage suivant (22 h 50) réussi, non reproduit sur le site en ligne (1 180, 1 440 et 1 920 px). Correctif préparé (ne compter que les colonnes de même largeur) mais non poussé : il dépasse le budget de poids de app.js fixé par les tests ; à reprendre au contrôle complet de lundi.
- **Relevé du robot** : dernier relevé le 17/12 à 11 h 42 UTC (celui de ce matin pas encore passé). Instagram v26.0 (Meta en v27.0, rien d'obligatoire) ; actions GitHub à jour ; 0 faille npm ; Node 22. Gemini toujours sans crédit (402), Groq limité par moments (429).
- **Annonces** : rien de nouveau chez Meta depuis octobre (dernier changelog Instagram le 05/10/2026).
- **Soirées 18-24/12** : 42 (Nice 20, Toulon 4, Cannes 3, Antibes 2, La Garde 2, Monaco 1, autres 10) ; 16 sans prix, 11 sans affiche. Shotgun (429) et Eventbrite (405) toujours bloqués aux robots, non contournés.
- **Comité (personnages simulés)** : aucune question en attente ; 2 points de fonctionnement « retenus » (publier sans validation, canal Slack, cron après l'approbation) non appliqués, motifs écrits dans `equipe/fonctionnement.json`.
- **Drive** : aucune nouvelle vidéo, sauvegarde à jour.

## 17/12/2026 : veille quotidienne

- **Publications du 16/12** : carrousel « Les soirées du Nouvel An sur la Côte » en ligne (19 h 55, conforme), 5 séries de stories en ligne ; passages de 20 h 07 à 23 h 07 et de 1 h 24 sans erreur de publication. Post du 17/12 (« incontournables Tekno ») préparé à partir de 9 h UTC, avec la nouvelle DA (crème, corail ou affiche).
- **Groq épuisé** : depuis le 16/12 au soir, les trois modèles JSON répondent 429 (limite du jour) ; questions et réunion du jeudi « comité absent ». Une baisse des limites gratuites au 14/12 (100 appels par jour et par modèle) est rapportée par des sources secondaires, pas confirmée par Groq. **Réparé** : un modèle épuisé pour la journée est mis de côté pour le passage, sans les attentes de 2 × 12 s par appel, et le type de limite reste dans le journal (`src/llm.mjs`, test `tests/groq-limite-jour.test.mjs`). Le comité avant publication garde son secours Claude Haiku. Gemini toujours sans crédit (402).
- **Comité (personnages simulés)** : question `concerts-assis-agenda` tranchée (« étiquette Concert ») et **appliquée** (`estConcertAssis`, étiquette « Concert » sur le site, concerts en salle hors des posts de soirées ; version 2.08.08). Question `nouvel-an-calendrier-posts` toujours ouverte (Groq). 6 points de fonctionnement « retenus » non appliqués, motifs écrits : contraires à la règle du comité réuni 6 h avant, ou canal de discussion sans personne réelle.
- **Relevé du robot** : la « Veille technique » de 5 h 17 UTC n'a pas encore tourné (retard habituel des horaires GitHub ; dernière le 16/12 à 16 h UTC, succès). 18 sources sans soirée (Eventbrite 405, Shotgun 429, déjà connues), 9 soirées des 7 jours sans affiche, 1 soirée contredite par sa source (Grande Vadrouille du 19/12, champ retiré par la relecture).
- **Soirées 17-23/12** : 32 sur le site (Nice 14, Cannes 4, Antibes 3, Toulon 3, Monaco 1, Var 7) ; 8 sans prix, 12 sans affiche.
- **Annonces** : Meta, rien de nouveau (Graph API v26.0 ; v21.0 retirée le 21/01/2027) ; Groq, pas de retrait annoncé pour nos modèles.
- **Drive** : aucune nouvelle vidéo depuis la dernière sauvegarde (27/11).
- **DA** : grille jugée « trop sombre et triste » par le directeur : nouvelles couvertures (crème, corail, vraie affiche en héros), voiles allégés, photos trop sombres retirées.

## 16/12/2026 : veille quotidienne

- **Publications du 15/12** : aucun post dans le fil (3 stories en ligne). Cause : les passages de 17 h à 21 h (Paris) tournaient encore avec l'ancien planning (pas de post le mardi) ; « un post chaque jour » n'est arrivé qu'à 21 h 33, et les passages de 22 h 07 et 23 h 07 dépassent l'heure limite de publication (21 h 30). Le comité n'était pas en cause. Simulation du 16/12 : post libre préparé et jugé de 13 h à 18 h (Paris), publié vers 19 h. La vigie a bien donné l'alerte (avertissements, réunion extraordinaire tenue). Le secours Claude Haiku du comité (ajouté hier soir) n'a pas encore servi.
- **Relevé du robot** (16/12, 1 h 14 UTC) : Instagram v26.0 (Meta en v27.0, rien d'obligatoire ; v21.0 retirée le 21/01/2027, repli seulement) ; Groq et Gemini ouverts (gemini-3.8-flash sans date de fin) ; actions GitHub à jour ; Node 22 (LTS 26).
- **Réparé** : 5 failles modérées dans le studio (semver 7.5.3 figé par Remotion, ReDoS, version corrigée 7.8.6 du 02/11) : substitution ciblée `semver@7.5.3` → 7.8.6, 0 faille, studio recompilé (liste des compositions lue).
- **Annonces** : rien de nouveau chez Meta depuis octobre ; baisse des limites gratuites de Groq toujours non confirmée par Groq (429 constatés hier soir) ; Gemini toujours sans crédit (402), à recharger par le directeur.
- **Comité** : décision « carmen-opera » appliquée (opéra, art lyrique et ballet hors de l'agenda principal et des posts ; pas de page culture sur le site, donc non affichés). Test ajouté.
- **Soirées (7 jours)** : 59 (Nice 28) ; sans heure 7, sans prix 21, sans affiche 12, sans billetterie 3 ; 10 soirées proches sans affiche ni photo. Shotgun (429) et Eventbrite (405) toujours bloqués aux robots, non contournés.
- **Drive** : aucune nouvelle vidéo, sauvegarde à jour.
- `npm test` : 1 278 sur 1 278.

## 14/12/2026 : veille quotidienne

- **Relevé du robot** : dernier relevé le 13/12 à 19 h 57 UTC (horaire GitHub en retard, déclencheur de 7 h 11 à venir). Rien de cassé : Instagram v26.0 (Meta à v27.0), Groq et Gemini ouverts, 0 faille npm, actions GitHub à jour.
- **Groq** : la baisse des limites gratuites annoncée pour aujourd'hui (100 requêtes par jour et par modèle) n'est toujours confirmée que par un blog, pas par Groq. Réparé : le message d'erreur 429 de Groq gardait seulement 200 caractères et coupait le type de limite ; il garde maintenant « requests per day (RPD): Limit N, Used N » pour savoir dans les journaux si la limite du jour est atteinte.
- **Gemini** : crédits prépayés toujours à recharger par le directeur (402 depuis le 12/12).
- **Tests** : 7 tests de données échouaient sur main ce matin, sans panne du site : des soirées passées (Années 80 et Showcase #5 du 12/12, une date de Bandol, Roots Reggae) sont sorties des données du jour, et la prime +3 d'un ingénieur sources changeait son score. Réparé sans affaiblir les vérifications : copie figée de ces soirées (`tests/soirees-figees.json`, reprise de l'historique du 11/12) utilisée quand la soirée n'est plus dans les données ; score vérifié comme nombre. 1 252 tests réussis.
- **Soirées (7 jours)** : 42 soirées (Nice 23) ; sans heure 4, sans prix 14, sans affiche 12, sans billetterie 3. Shotgun (429) et Eventbrite (405) toujours bloqués aux robots, non contournés.
- **Drive** : aucune nouvelle vidéo, sauvegarde à jour.

## 13/12/2026 : veille quotidienne

- **Relevé du robot** : dernier relevé le 12/12 à 20 h 45 UTC. L'horaire GitHub de 5 h 17 part avec jusqu'à 15 h de retard ; le déclencheur externe de 7 h 11 fait le relevé du matin. Rien de cassé.
- **Instagram** : v26.0 utilisée, Meta annonce v27.0 (en-tête). Aucune entrée nouvelle au changelog de la plateforme depuis octobre. Rien à changer.
- **Gemini** : crédits prépayés épuisés (HTTP 402) constatés le 12/12 au soir par le robot. Le relevé ne le voit pas (il ne lit que la liste des modèles, sans dépense). Le robot passe à Groq, puis au carrousel de secours sans IA : les publications ne sont pas bloquées. À recharger par le directeur dans AI Studio. Aucun retrait de modèle annoncé (gemini-3.8-flash en service).
- **Groq** : aucun retrait de modèle annoncé. Un article signale, sans confirmation officielle, un courriel de Groq annonçant des limites gratuites plus basses à partir du 14/12 (10 requêtes par minute, 100 par jour et par modèle). Si c'est confirmé, le comité marketing (186 personnages simulés) dépassera ces limites : à surveiller dans les passages du 14/12 (429 en série).
- **GitHub, Node, npm** : actions à jour ; Node 22 utilisé, LTS 26 ; 0 faille (racine et studio).
- **Sources** : Shotgun 429 et Eventbrite 405 toujours bloqués aux robots, non contournés. Nouvelles sources actives : nouvelle-vague.com (12 soirées, 11 publiées).
- **Soirées (7 jours)** : 61 soirées (Nice 30) ; sans heure 5, sans prix 21, sans affiche 17, sans billetterie 6. 8 soirées proches sans affiche ni photo.
- **Relecture** : La Grande Vadrouille (19/12) : le style « DJ set » est retiré de la fiche du site (absent de la page source relue). Le post publié reste juste : l'affiche officielle annonce « Menu, DJs, horaires, réservation ».
- **Réparé hier soir (contrôle des publications)** : la réunion extraordinaire de l'équipe était coupée à 12 min à chaque passage horaire. Elle a maintenant un plafond IA de 9 min, sans pause après l'échéance. Tenue le 12/12 à 21 h 12 (heure de Paris), partielle faute d'IA.
- **Drive** : aucune nouvelle vidéo depuis le 21/11, sauvegarde à jour.

## 12/12/2026 : veille quotidienne
- **Relevé technique** : celui de 5 h 17 UTC n'est pas encore parti à 6 h 50 (horaire retardé par GitHub, comme chaque jour ;
  le robot de veille le relance vers 7 h 10). Dernier relevé : 11/12 à 21 h 59 UTC, réussi. API Instagram en v26.0 (Meta en
  v27.0, rien d'obligatoire). Groq (gpt-oss-120b, gpt-oss-20b, qwen3.8-27b) et Gemini (gemini-3.8-flash) : ouverts. Actions
  GitHub et Node : rien en fin de vie. npm : 0 faille (racine et studio). Rien à changer dans `src/llm.mjs`.
- **Réparé le 11/12 au soir** (post de La Grande Vadrouille) : comité refusé faute de fiche (fiche officielle maintenant
  transmise), appels d'IA du comité réessayés après la limite par minute, publication ordonnée par le directeur sans nouveau
  comité, réunion de l'équipe plafonnée à 12 min (elle avait bloqué la file du robot 30 min et plus), invitations en
  collaboration demandées par le directeur gardées (elles étaient remplacées par celles des soirées : l'invitation à
  @lagrandevadrouille.cannes n'est pas partie, à ajouter dans l'appli). Post en ligne à 20 h 14 (Paris) : instagram.com/p/Dg0dJfQjvKy.
  `npm test` : 1 213 sur 1 213 en local. Sur GitHub, le test « recherche web sans Gemini » (Groq + Tavily) a échoué une fois
  au passage manuel de 19 h 58 UTC alors qu'il passe en local : à surveiller.
- **Relecture** : La Grande Vadrouille relue contre Weezevent : date, heure et lieu confirmés ; le style « DJ set » retiré (la
  page Weezevent ne cite pas de DJ, le post officiel si) ; affiche absente de la fiche. Rien d'autre contredit.
- **Sources de soirées** : Eventbrite toujours en 405 (12 pages), Shotgun en 429 (anti-robots, non contourné). Nouvelle source
  nouvelle-vague.com : 14 soirées lues, 8 publiées. 122 candidates rejetées, 5 à retester.
- **Annonces officielles** :
  - Meta / Instagram : rien de nouveau au changelog Instagram depuis le 05/10, ni à la Graph API depuis la v27.0.
  - Groq : toujours aucune annonce officielle de la baisse des limites gratuites du 14/12 (un seul blog tiers). À vérifier le 14/12.
  - Gemini : gemini-3.8-flash sans date d'arrêt annoncée ; `gemini-2.5-flash` (dernier secours de la liste) redirigé par Google
    vers un modèle récent, il répond toujours.
  - GitHub Actions, ElevenLabs, TikTok (en pause) : rien qui nous touche. Aucune règle de publication changée.
- **Soirées des 7 prochains jours** (relevé du 11/12 au soir) : 65 (Nice 32, Cannes 5, Antibes 5, Monaco 4, Toulon 3…).
  Manquent : 6 heures, 25 prix, 19 affiches, 8 billetteries. Week-end : 20 soirées le 12-13/12 (Take Control au High Club,
  Mungo's Hi Fi au 109, Okilebo, La California Love, Switch To Vido, Kompa Raboday à Toulon…). Monaco : rien de neuf au Jimmy'z
  avant le Nouvel An ; la page « Electro Winter Party » du Grimaldi Forum répond 404 (rien ajouté). Rien inventé.
- **Vidéos du Drive** : aucune vidéo ajoutée depuis le 21/11 ; sauvegarde à jour, aucune copie faite. Rien supprimé, déplacé ni partagé.

## 11/12/2026 : veille quotidienne
- **Relevé technique** : celui du matin n'est pas encore parti à 6 h 50 UTC (horaire retardé par GitHub, comme les jours
  précédents). Dernier relevé : 10/12 à 20 h 55 UTC, réussi. API Instagram en v26.0 (Meta en v27.0, rien d'obligatoire).
  Groq (gpt-oss-120b, gpt-oss-20b, qwen3.8-27b) et Gemini (gemini-3.8-flash) : ouverts. Actions GitHub et Node : rien en fin
  de vie. npm : 0 faille, à la racine comme dans le studio. Rien à changer dans `src/llm.mjs`.
- **Réparé** : le test « relecture d'une slide d'un autre post » (ajouté le 10/12 au soir) lisait des images de
  `tests/fixtures/`, dossier ignoré par git : elles n'avaient jamais été envoyées et le test échouait partout ailleurs. Il
  fabrique maintenant ses images lui-même avec ffmpeg (même image recompressée : écart 0,05 ; autre image : 59,8 ; seuil 6).
  `npm test` : 1 167 sur 1 167.
- **Post disparu (à voir avec le directeur)** : le carrousel « incontournables techno » du 10/12 (17 h 07,
  instagram.com/p/DgxqfahDb3d) était en ligne et conforme au contrôle de 21 h 07, puis introuvable à 22 h 07 et 23 h 07
  (« Object does not exist »). Il a donc été supprimé entre 21 h 07 et 22 h 07 : par le directeur ou par Instagram, **non
  vérifiable** sans la clé. Rien republié (aucune publication pendant la veille). Les deux passages Instagram de 22 h 07 et
  23 h 07 sont en échec pour cette seule raison.
- **Sources de soirées** : Eventbrite répond toujours 405 aux pages web (12 pages) au relevé du soir ; Shotgun 429
  (anti-robots, non contourné). Les autres sources répondent (Allevents, Bizouk région, Xceed, Le 109, Zénith de Toulon,
  Tandem, Le Télégraphe). Xceed Cannes, Saint-Tropez et Toulon : pages lues, aucune soirée publiée (basse saison).
- **Annonces officielles** :
  - Meta / Instagram : rien de nouveau au changelog Instagram (dernier ajout le 30/07) ni à la Graph API depuis la v27.0.
  - Groq : aucune dépréciation depuis le 21/09 ; la baisse des limites gratuites au 14/12 n'est toujours annoncée que par un
    blog tiers, rien dans la documentation officielle. À surveiller le 14/12.
  - Gemini : depuis le 01/12, `gemini-2.5-pro` et `gemini-2.5-flash` sont redirigés vers des modèles récents (non utilisés
    par nous) ; `lyria-realtime-exp` arrêté le 15/12 (non utilisé) ; rien sur gemini-3.8-flash.
  - GitHub Actions : rien de nouveau qui nous touche. ElevenLabs : nouveaux SDK (07/12) et retrait de modèles GPT dans ses
    agents (non utilisés). TikTok : rien depuis les règles du 24/09 (et TikTok est en pause).
  - Aucune règle de publication changée : ni code, ni gabarit, ni CLAUDE.md modifiés.
- **Soirées des 7 prochains jours** (relevé du 10/12 au soir) : 70 (Nice 33, Cannes 8, Toulon 5, Antibes 4, Monaco 3, La
  Garde 2…). Manquent : 12 heures, 30 prix, 16 affiches, 7 billetteries. Sans affiche ce week-end : Showcase #5 (MJC Picaud),
  Ben Carter (Le Dix-Huit), Take Control (High Club, site derrière Cloudflare, non contourné). Week-end vérifié : Brodinski
  (11/12) et Mungo's Hi Fi (12/12) au 109, Take Control au High Club, Honey Club, Switch Club, L'Antre, Boka Club : présents.
  Monaco : aucune soirée annoncée au Jimmy'z ce week-end (Nouvel An le 31/12). Saint-Tropez : rien (basse saison). Toulon :
  Dire Straits Experience au Zénith (source branchée). Rien ajouté à la main, rien inventé.
- **Vidéos du Drive** : 81 vidéos dans le dossier, aucune nouvelle depuis le 21/11 ; 73 copies dans la sauvegarde (81 moins
  les 8 doublons notés). Sauvegarde à jour, aucune copie faite. Rien supprimé, déplacé ni partagé.

## 10/12/2026 : veille quotidienne
- **Relevé technique** : celui du matin n'est pas encore parti (horaire retardé par GitHub, comme les jours précédents). Le dernier
  relevé date du 09/12 à 18 h 59 UTC et a réussi. API Instagram en v26.0 (Meta est en v27.0 depuis le 04/11 ; rien d'obligatoire
  pour nous, la v26.0 reste valable). Groq (gpt-oss-120b, gpt-oss-20b, qwen3.8-27b) et Gemini (gemini-3.8-flash) : ouverts.
  Actions GitHub et Node : rien en fin de vie. npm : 0 faille, à la racine comme dans le studio.
- **Sources de soirées** : les trois nouvelles sources gratuites du Var branchées le 09/12 (Tandem, Zénith de Toulon et Le Live,
  Le Télégraphe) fonctionnent en production : leurs concerts sont sur /soirees-toulon/ et sur les pages de lieu de Toulon.
  Restent muets : Shotgun (429, protection anti-robots, non contournée) et Eventbrite (405 au relevé du soir ; il répondait
  200 le 09/12 au matin : refus selon l'heure, à revoir au prochain relevé).
- **Annonces officielles** :
  - Meta : Graph API v27.0 (04/11) : modifier l'étiquette IA d'un post déjà publié devient possible ; les changements cassants
    touchent les catalogues et les audiences publicitaires, que nous n'utilisons pas. Rien de nouveau au changelog Instagram.
  - **Groq** : un blog de développeur parle d'un mail de Groq annonçant des limites plus basses pour l'offre gratuite à
    partir du 14/12 (10 requêtes par minute et 100 par jour et par modèle). Ce n'est **pas confirmé** dans la documentation
    officielle. Pas de changement de code pour l'instant : la reconstruction du site passe déjà d'un modèle à l'autre et
    finit sur Gemini en secours. À surveiller le 14/12 dans le relevé et les passages du robot.
  - Gemini : aucun arrêt annoncé pour gemini-3.8-flash. GitHub Actions, ElevenLabs, TikTok : rien qui nous touche.
- **Robots** : depuis le 09/12 à 6 h UTC, 89 passages réussis et 2 en échec : une mise en ligne (raté passager de GitHub Pages,
  les suivantes ont réussi) et un contrôle qualité sur la version 2.08.01 (actu « XXL » et carte serrée sur une page de lieu
  de Toulon, réparés le soir même, contrôle vert ensuite). La réparation de la veille réactive du 09/12 tient : aucun « envoi
  refusé » depuis.
- **Soirées des 7 prochains jours** (relevé du 09/12 au soir) : 61 (Nice 30, Cannes 7, Toulon 5, Antibes 3, La Garde 2…).
  Manquent : 14 heures, 28 prix, 15 affiches, 5 billetteries. Trois soirées du 12/12 sans affiche : Take Control (High Club,
  site derrière Cloudflare, non contourné), Ben Carter (Le Dix-Huit), Showcase #5 (MJC Picaud). Rien ajouté à la main, rien
  inventé.
- **Vidéos du Drive** : aucune nouvelle vidéo depuis le 06/12, la sauvegarde est à jour. Rien supprimé, déplacé ni partagé.

## 09/12/2026 : veille quotidienne
- **Relevé technique** : celui de 5 h 17 UTC n'est pas encore parti (GitHub retarde ses horaires : les 06, 07 et 08/12, il
  est parti entre 14 h 26 et 17 h 02 UTC). Ce n'est pas une panne : relancé automatiquement à 7 h 11 UTC par la veille réactive (garde-fou prévu).
  Dernier relevé enregistré : 08/12 à 16 h 45 UTC, réussi. Relevé refait ici sans clé (rien enregistré) :
  - API Instagram en v26.0 (Meta est en v27.0 ; la v21.0 de secours reste valable jusqu'au 21/01/2027).
  - Groq (gpt-oss-120b, gpt-oss-20b, qwen3.8-27b) et Gemini (gemini-3.8-flash) : tous ouverts au relevé du 08/12.
  - Actions GitHub et Node : rien en fin de vie. npm : 0 faille, à la racine comme dans le studio.
  - Eventbrite répond de nouveau 200 (12 pages, 8 à 20 soirées chacune) ; Allevents, Bizouk (page région) et Le 109 lus.
    Restent muets : Shotgun (429, protection anti-robots, non contournée) et Xceed Cannes, Saint-Tropez, Toulon et Lilly's
    Club (pages lues, aucune soirée publiée en ce moment : basse saison, pas une panne).
- **Annonces officielles** :
  - **Meta, 02/12/2026 (important)** : sur Instagram et Facebook, une image, une vidéo ou un son réaliste fait par IA et publié
    **sans l'étiquette IA** n'est plus proposé en recommandation (Explorer, Réels suggérés) ; un compte qui le fait souvent
    peut perdre la recommandation pour tout son profil. Le dessin animé et les petites retouches ne sont pas concernés ;
    l'étiquette elle-même ne réduit pas la portée, selon Meta. Or l'étiquette a été retirée le 08/12 sur demande du directeur,
    et nos photos de décor (`studio/public/decors/**`) sont des images réalistes faites par Gemini. **Décision au directeur**
    (code non modifié, sa consigne du 08/12 prime) : remettre l'étiquette (`ETIQUETTE_IA = true` dans `src/instagram.mjs`)
    quand une photo de décor faite par IA est utilisée, ou passer aux vraies photos (test en cours, bilan le 22/12).
  - Changelog Instagram (développeurs) : rien de nouveau depuis le 30/07. Groq : aucune dépréciation depuis le 21/09, nos
    modèles ne sont pas concernés. Gemini (08/12) : Nano Banana 3 disponible, `lyria-realtime-exp` arrêté le 15/12 (non
    utilisé) ; rien sur gemini-3.8-flash. GitHub Actions : rien qui nous touche (Node 20 déjà retiré, nous sommes sur des
    actions récentes). ElevenLabs : anciens modèles GPT retirés de ses agents (non utilisés par nous). TikTok : rien de
    nouveau depuis les règles du 24/09.
- **Robot de veille réactive** : 8 passages en échec le 08/12 (« envoi refusé » au moment d'enregistrer : un autre robot avait
  poussé entre-temps et le script s'arrêtait au lieu de réessayer). Déjà réparé à 00 h 35 UTC (commit 568164a41c9) ; à
  confirmer sur les passages de la journée.
- **Déclencheur externe** : il tourne de 7 h 11 à 22 h 41 UTC (veille réactive toutes les 30 min, Instagram de 15 h 07 à
  22 h 07). Rien la nuit, c'est normal : reparti à l'heure le 09/12 à 7 h 11 UTC.
- **Soirées des 7 prochains jours** (relevé local de 6 h 48 UTC) : 54 (Nice 27, Toulon 5, Cannes 5, Antibes 3, La Garde 2…).
  Manquent : 12 heures, 23 prix, 12 affiches, 5 billetteries. Week-end vérifié : Brodinski (11/12) et Mungo's Hi Fi (12/12)
  au 109, Take Control au High Club, Honey Club, Switch Club, L'Antre : présents avec billetterie. Site du High Club derrière
  Cloudflare (non contourné, lu par Xceed). Monaco : rien ce week-end (Jimmy'z le 18/12, Nouvel An au Twiga relevé).
  Les fausses fiches de cotedazurdream.com (« Fête du Citron » au 13/12, « Cannes-Series ») sont dans le fichier brut mais
  écartées du site (`sourceMorte`). Rien ajouté : aucune soirée officielle manquante trouvée, rien inventé.
- **Drive** : 81 vidéos dans le dossier, aucune nouvelle depuis le 21/11 ; la sauvegarde est à jour, aucune copie à faire.

## 04/12/2026 : veille quotidienne
- **Relevé technique** du 04/12 à 5 h 58 UTC, réussi.
  - API Instagram en v26.0 (Meta est en v27.0, la v21.0 de secours reste valable jusqu'au 21/01/2027).
  - Groq (gpt-oss-120b, gpt-oss-20b, qwen3.8-27b) et Gemini (gemini-3.8-flash) : tous ouverts.
  - Actions GitHub et Node : rien en fin de vie. npm : 0 faille, à la racine comme dans le studio.
- **Annonces officielles** : rien de nouveau au changelog Instagram (dernier ajout le 05/10), ni aux dépréciations Groq et
  Gemini (dernier changement le 08/10 : 3.7-flash remplacé par 3.8-flash, déjà utilisé). Rien à adapter.
- **Eventbrite** : ses 12 pages web répondent 405 aux machines de GitHub ce matin (déjà le 01/12, normales les 02 et 03/12).
  Depuis une autre machine, elles répondent 200 : c'est un blocage passager des robots, pas un changement de site. Le
  robot garde les soirées déjà lues d'une source en panne, et l'API officielle d'Eventbrite alimente toujours l'agenda
  (relevé du 03/12 à 21 h 22). Rien à réparer.
- **Soirées des 7 prochains jours** : 55 (Nice 27, Cannes 6, Toulon 5…), aucune à Monaco ni à Saint-Tropez cette semaine
  (sources lues, la soirée du Nouvel An au Jimmy'z est bien relevée). Manquent : 12 heures, 21 prix, 12 affiches,
  5 billetteries. Les « rencontres d'échecs » du relevé de 6 h sont déjà écartées du fichier des soirées (filtre `PAS_SOIREE`).
- **Drive** : aucune nouvelle vidéo depuis le 01/12. La sauvegarde est à jour.

## 03/12/2026 : veille quotidienne
- **Relevé technique** du 03/12 à 5 h 04 UTC, réussi. Pour la première fois depuis le 28/11, l'horaire est tenu à l'heure.
  - API Instagram en v26.0 (Meta est en v27.0 ; la v21.0 de secours reste valable jusqu'au 21/01/2027).
  - Modèles Groq et Gemini utilisés : tous ouverts.
  - Actions GitHub et Node : rien en fin de vie.
- **Annonces officielles** : rien de nouveau depuis fin octobre au changelog Instagram, ni dans les dépréciations Groq, ni au
  changelog Gemini. Rien à adapter.
- **npm du studio : réparé**. Nouvelle règle du directeur (03/12) : une faille est corrigée dès que la version corrigée a
  2 jours (au lieu de 2 semaines). `cross-spawn` est imposé en 7.1.2 (publié le 29/11) et `terser` en 5.51.4 (publié le
  20/11). npm audit : 0 faille, à la racine comme dans le studio. Rendus vérifiés : une couverture (image) et une vidéo de
  3 s, l'une et l'autre correctes.
- **Sources** : 10 sans soirée lue (Shotgun 429, Allevents, Xceed Cannes et Monaco, Bizouk). Sur la Côte, l'API
  Eventbrite et la recherche web alimentent toujours l'agenda.
- **Soirées des 7 prochains jours** : 58 (Nice 25, Toulon 8, Cannes 6…). Manquent : 12 heures, 24 prix, 11 affiches,
  5 billetteries.
  - Parmi les soirées sans affiche : La Grande Nuit du Disco, Mamacita, Switch Dimension avec Ranyo, PLK au Palais Nikaïa.
  - Rien n'est inventé : les affiches viennent des billetteries et des organisateurs quand elles y sont publiées.
- **Contrôle terrain du 02/12 terminé** (audits/terrain-2026-12-02.md, version 1.20.09).
- **Drive** : aucune nouvelle vidéo dans le dossier des vidéos depuis le 01/12. La sauvegarde est à jour.

## 03/12/2026 : contrôle des publications
- **Passages de 15 h 07 et 16 h 07 UTC bloqués** 110 min dans la préparation, coupés par GitHub, sans publication. Cause :
  la vérification des affiches par Gemini (`studio/scripts/affiches.mjs`) n'avait aucun délai maximal, et l'échéance d'IA ne
  valait que pour Groq. Réparé : délais sur chaque appel, script limité à 15 min, échéance pour toutes les IA, préparation
  limitée à 35 min d'IA (test `tests/delais-reseau.test.mjs`). En local, la préparation tourne en 2 min.
- **Post du jeudi publié au passage de 18 h 07** (19 h 06 UTC) : les incontournables Tekno n'avaient que 2 affiches
  officielles vérifiées (il en faut 3), les deux bons plans non plus, donc guide « Les afters à Nice » en secours, relu en
  ligne et conforme (https://www.instagram.com/p/Dgf2TLWEQnp/). Stories : soirées (2), repost, question, toutes relues.
- **Défaut de la légende** : les noms reprenaient « – AFTER @ L'Antre – 22 bis rue… » (4 fois). Corrigé pour les prochains
  guides (`nomAfter`, `lieuCourt`) ; le post publié n'est pas modifié.

## 02/12/2026 : veille quotidienne
- **Relevé technique** du 01/12 à 23 h 56 UTC (réussi). API Instagram v26.0 (Meta en v27.0). Aucune nouvelle annonce
  trouvée chez Meta, Groq ou Google.
- **Réparé : npm audit du studio** (1 critique, 6 hautes, 1 moyenne). `ws` est imposé en 8.23.0 (publié le 12/11, plus de
  2 semaines) : les 6 failles hautes (Remotion via `ws`) disparaissent. Rendu d'image et de vidéo vérifiés, 212 tests verts.
  Restent :
  - `cross-spawn` : critique mais seulement sous Windows (nos robots sont sous Linux), correctif publié le 28/11, à
    reprendre le 12/12 ;
  - `terser` : moyenne, outil de compilation, correctif du 20/11, à reprendre le 04/12.
  La solution proposée par npm (Remotion 3.0.23, très ancienne) est écartée : elle casserait le studio.
- **Sources** : toujours 22 sans soirée lue (pages Eventbrite en 405 anti-robot depuis GitHub, Shotgun 429, Allevents,
  Bizouk, Xceed hors Nice) ; l'API Eventbrite et la recherche web continuent d'alimenter l'agenda.
- **Soirées des 7 prochains jours** : 49 (Nice 22, Cannes 7, Toulon 4…). Manquent : 9 heures, 16 prix, 9 affiches,
  1 billetterie.
- **Drive** : aucune nouvelle vidéo.

## 01/12/2026 : veille quotidienne
- **Relevé technique** du 30/11 à 16 h 58 UTC (l'horaire de 5 h 17 UTC est toujours lancé avec environ 9 h de retard par
  GitHub). Échec du 30/11 à 7 h 11 : conflit d'envoi Git, réussi au passage suivant. Failles npm : 0. API Instagram v26.0
  (Meta en v27.0). Rien de nouveau au changelog Instagram depuis le 05/10.
- **Eventbrite** : les pages de recherche répondent 405 (anti-robot) depuis les serveurs GitHub, depuis le 30/11. Elles
  répondent normalement depuis ici. Pas de contournement de la protection. L'API officielle marche (25 soirées le 30/11) et
  relit chaque jour les organisateurs déjà connus. Seule la découverte de nouveaux organisateurs passe maintenant par la
  recherche web. 22 sources sans soirée lue : Eventbrite (pages), Shotgun (429), Allevents, Xceed (sauf Nice), Bizouk.
- **Gemini** : crédit prépayé épuisé (HTTP 402 le 30/11 au soir). À recharger par le directeur dans Google AI Studio. Des
  utilisateurs signalent aussi des 402 malgré un solde positif (défaut de synchronisation chez Google). En attendant, Groq
  passe d'abord et Claude ensuite (schéma corrigé le 30/11).
- **Soirées des 7 prochains jours** : 44 au relevé (Nice 20, Cannes 5, Toulon 3…). Manquent : 7 heures, 13 prix,
  14 affiches. « Vars en Scène » (station des Hautes-Alpes) est dans le relevé brut mais écartée du site par le filtre de zone.
- **Drive** : aucune nouvelle vidéo depuis le 21/11. La sauvegarde est passée en privé le 30/11 (accord du directeur).

## 30/11/2026 : veille quotidienne
- Relevé technique : celui d'hier (14 h 17 UTC) est le dernier ; l'horaire de 5 h 17 UTC est lancé par GitHub avec 9 h de
  retard depuis 3 jours (14 h 13 le 28/11, 14 h 17 le 29/11). Pas une panne ; pas relancé à la main (seul le robot Lieux
  peut l'être). Failles npm : 0 (racine et studio). API Instagram v26.0, Meta en v27.0, repli v21.0 jusqu'au 21/01/2027.
- Annonces officielles :
  - **Meta** : rien de nouveau depuis le 05/10 (réponses rapides par téléphone ou e-mail désactivées, sans effet pour Teufy).
  - **Groq** : aucun retrait prévu ; les noms déjà retirés (compound, llama-3.3) sont ignorés automatiquement, car la liste
    des modèles ouverts est lue à chaque passage.
  - **Gemini** : modèles vocaux et audio en aperçu retirés le 17/11 ; aucun n'est utilisé par Teufy. La 3.7 Flash est
    redirigée vers la 3.8 Flash, que nous utilisons déjà.
  - Rien à changer dans le code.
- **Panne trouvée (veille hebdomadaire)** : la story repost était refusée par Instagram (erreur 2207076) les 26 et 28/11,
  car la vidéo était envoyée avant d'être en ligne sur le site. Correction sur la branche `veille/2026-11-30-story-repost`,
  en attente de l'accord du directeur (règle de la veille hebdomadaire : rien sur `main`).
- Soirées des 7 prochains jours : 36 au relevé d'hier. Manquent : 5 heures, 13 prix, 9 affiches, 1 billetterie.
  Shotgun est toujours bloqué (429) ; Bizouk, Allevents et Xceed ne donnent rien.
- Drive : 81 vidéos dans le dossier du directeur, aucune nouvelle depuis le 21/11. Les 73 non doublons sont déjà dans
  « Teufy / Sauvegarde vidéos de soirée (Claude) » : rien à copier.

## 29/11/2026 : veille quotidienne
- Relevé technique d'hier (15 h 14) lu ; celui de ce matin pas encore passé. Failles npm : 0. API Instagram en v26.0.
- Sources : les pages Eventbrite répondent de nouveau (8 à 20 soirées chacune) ; Shotgun toujours bloqué (429, trop de requêtes),
  bizouk et allevents muets.
- Soirées des 7 prochains jours : 36 (Nice 15, Toulon 5, Cannes 5…), relevé fait samedi après-midi : le week-end sort de la
  fenêtre et le début de semaine est calme. Le correctif des affiches (lecture vide ≠ refus) passe en ligne avec la
  reconstruction du site ; « Tourette » sera corrigé au prochain relevé.
- Sauvegarde Drive : aucune nouvelle vidéo depuis le 27/11.
- Instagram : réel en vraies vidéos publié samedi à 18 h 11, relu en ligne (contrôle corrigé pour les réels prêts).

## 28/11/2026 : veille quotidienne
- Relevé technique : celui de 6 h 17 pas encore passé à 7 h 50 ; relevé d'hier (16 h 08) lu. Failles npm : 0. API Instagram :
  Teufy en v26.0 (v27.0 disponible, journal des changements toujours pas lisible d'ici).
- Soirées des 7 prochains jours : 52 (Nice 21, Toulon 7, Cannes 5, Monaco 3…) ; 8 sans heure, 21 sans prix, 10 sans affiche.
  Baisse par rapport à hier (67) : la fenêtre glisse après le week-end, et peu de soirées commerciales ont une affiche vérifiée
  (carrousel du vendredi annulé : 1 seule affiche officielle). À creuser au contrôle terrain de ce samedi.
- Sauvegarde Drive : aucune nouvelle vidéo depuis la copie du 27/11 (73 vidéos sauvegardées).
- Sources muettes inchangées (Shotgun 429, pages Eventbrite 405 remplacées par l'API).

## 27/11/2026 : premier passage des nouveaux outils (directeur : « corrige quand ils notent des choses à corriger »)
- Référencement et visibilité dans les IA (seo-audit, seo-geo) : 10 constats. Corrigés : « 00:00 » hors français (soirées à minuit
  affichées la veille) → « minuit » traduit ; « minuit » saisi 23h59 la veille de la date de l'affiche → nuit de l'affiche (Spicy
  Saturday passée du 27 au 28) ; lieu de chaque soirée dans le schéma des pages lieux ; titres des pages lieux traduits ; fil
  d'Ariane sans niveau en double ; PetalBot (moteur de recherche) autorisé ; offres plus marquées « en stock » d'office.
  Restants : dates du plan du site toutes au jour même, image du schéma des actus. Google-Extended reste bloqué (refus de
  l'entraînement ; peut empêcher Gemini de citer le site, sans effet sur la recherche Google).
- Accessibilité (accessibility-review, site-audit, axe-core) : 12 constats. Corrigés : feuille des filtres du téléphone sans nom et
  sans piège du focus (haute) ; Échap dans un filtre perdait le focus ; anneau de focus corail illisible sur les cartes crème
  (2,2:1) ; mini-carte déclarée « image » alors qu'elle contient des boutons. Restants (basse) : bandeau défilant sans pause,
  bordure du champ de recherche, bandeau « Nouveau » hors des repères, « Fermer » du menu sans la touche Espace.
- Sécurité du code : 3 constats, tous corrigés : nom de ville échappé dans la page (app.js), offres du comparateur en https
  seulement, images vérifiées (signature) et ffmpeg limité aux fichiers locaux. Aucun secret dans le code ni l'historique.
- Vérifié : npm test (195), 12 scénarios rejoués sur le site reconstruit, test des données piégées (offres piégées ajoutées) :
  0 faille.

## 27/11/2026 : veille quotidienne
- Relevé technique : celui de 6 h 17 pas encore passé à 7 h 50 ; relevé d'hier (16 h 20) lu.
- API Instagram : v27.0 toujours la plus récente, Teufy reste en v26.0 (publications d'hier relues en ligne et conformes) ;
  journal des changements de Meta toujours pas lisible depuis la session.
- Node : robots en Node 22 (fin de support avril 2027), LTS actuelle 26 : passage prévu à une veille de semaine, hors créneaux.
- Failles npm : 0. Gemini : gemini-3.8-flash ouvert.
- Soirées des 7 prochains jours : 67 (Nice 26, Toulon 11, Cannes 7, Monaco 4, Juan-les-Pins 3…) ; 13 sans heure, 25 sans prix,
  10 sans affiche, 2 sans billetterie. Sources muettes inchangées (Shotgun 429, pages Eventbrite 405 remplacées par l'API).

## 26/11/2026 : veille quotidienne
- Relevé technique : celui de 6 h 17 pas encore passé à 7 h 50 (GitHub saute souvent cet horaire ; hier il a tourné à 16 h 37) ;
  relevé d'hier lu.
- API Instagram : Meta annonce la v27.0 (en-tête facebook-api-version des réponses). Teufy reste en v26.0, qui fonctionne
  (publications d'hier relues en ligne et conformes) ; le journal des changements de la v27.0 n'a pas pu être lu depuis la session
  (site de Meta non joignable d'ici). Bascule seulement après lecture, à la prochaine veille.
- Failles npm : 0 (racine et studio). Actions GitHub : toutes à jour (checkout v7, setup-node v7, upload-artifact v7, Pages v5,
  cache v6) ; fichier .well-known/tdmrep.json bien en ligne après le passage en Pages v5.
- Soirées des 7 prochains jours : 71 (Nice 24, Toulon 13, Cannes 10, Monaco 5, Juan-les-Pins 3, La Garde 3…) ; 18 sans heure,
  28 sans prix, 9 sans affiche, 2 sans billetterie. Sources muettes inchangées (Shotgun 429, pages Eventbrite 405 : remplacées par
  l'API officielle Eventbrite ; allevents 404).
- Rappels des changements d'hier (Instagram) : plus de réel promo, mercredi en carrousel « petits prix », pas de publication hors
  12 h - 21 h 30, garde-fou anti-doublon (profil relu avant envoi), grille toujours sombre, TikTok en pause.

## 25/11/2026 : veille quotidienne
- Relevé technique : celui de 6 h 17 pas encore passé à 7 h (le robot de veille le relance dès 7 h) ; relevé d'hier 19 h 12 lu.
- DATAtourisme : premier vrai relevé en JSON-LD réussi (9 soirées gardées : Réveillon au Bikini et Kalinka à Toulouse, concerts
  à Aix, Marseille, Tarbes, Cahors). « Reconversion au féminin » (Cahors) n'est pas une soirée : « reconversion » et « formation »
  ajoutés aux exclusions.
- Actions GitHub : upload-artifact v4 → v7 (robots Instagram et veille, aperçus seulement), cache v4 → v6 (contrôle qualité),
  upload-pages-artifact v3 → v5 et deploy-pages v4 → v5 (mise en ligne du site), avec include-hidden-files: true : depuis la v4,
  les fichiers cachés ne partaient plus et .well-known/tdmrep.json (pas d'entraînement des IA) aurait disparu. Vérification
  ajoutée après chaque mise en ligne. Changé à 7 h, hors des créneaux de publication.
- Meta (changelog) : 18/11, la recherche par hashtag (top_media) sera limitée à 200 résultats à partir du 16/02/2027 ; Teufy ne
  l'utilise pas. Rien d'autre depuis le 22/11 qui touche la publication.
- Soirées des 7 prochains jours : 68 (Nice 21, Toulon 13, Cannes 12, Monaco 3, Juan-les-Pins 3, La Garde 3…) ; 18 sans heure,
  25 sans prix, 7 sans affiche, 2 sans billetterie. Sources muettes inchangées (Shotgun 429, pages Eventbrite 405 : remplacées par
  l'API officielle Eventbrite).

## 24/11/2026 : veille quotidienne
- API Instagram (tâche programmée de 14 h 23) : documentation officielle relue (changelog Instagram, versions Graph API, référence
  POST /{ig-user-id}/media). Dernière version v26.0 (29/07/2026) ; v21.0 expire le 21/01/2027. Métriques supprimées depuis v22
  (impressions, plays, clips_replays_count, ig_reels_aggregated_all_plays_count) : aucune n'est demandée par Teufy (views, reach,
  saved, shares, total_interactions, ig_reels_avg_watch_time). Bascule en v26.0 par défaut (IG_API_VERSION), prospection comprise ;
  repli automatique sur v21.0 si Meta refuse la version. Étiquette « IA info » : paramètre is_ai_generated=true (changelog du
  22/06/2026, toutes versions ; carrousel : conteneur principal seulement), mis quand un visuel contient une photo de la DA
  (générée par Gemini) ; relu après publication (GET ?fields=is_ai_generated) ; champ « ia » dans l'historique. À vérifier au
  premier passage de publication de ce soir.
  Résultat (contrôle de 19 h 53) : passages de 16 h, 17 h et 18 h (UTC) en v26.0 sans repli ; carrousel bons plans et réel « Tague
  ton pote » publiés, relus en ligne et conformes (ia = true dans l'historique, aucune alerte « étiquette absente ») ; story repost
  refusée une fois par Instagram (code 2207076), reprise et en ligne au passage suivant. 2 tests de l'IA échouaient sur le robot
  (vrai compteur de dépense au plafond) : rendus indépendants du compteur.
- Relevé technique : celui de la veille a tourné à 16 h 59 (horaire de 6 h 17 sauté par GitHub, relancé ensuite) ; celui du jour sera
  relancé par le robot de veille à partir de 7 h.
- Actions GitHub : checkout et setup-node passés en v7 sur tous les robots (essayées 2 jours sur la veille technique sans souci).
  Restent en essai séparé : upload-artifact (v7), upload-pages-artifact (v5), deploy-pages (v5), cache (v6).
- DATAtourisme : 67 879 lignes lues, toutes écartées « sans nom ni date » (le découpage des lignes ne suit pas l'en-tête) :
  séparateur détecté automatiquement et aperçu brut des premières lignes dans le journal du prochain relevé.
  Suite (fin de matinée) : l'aperçu montre que le « CSV simplifié » publié sur data.gouv.fr (data.cquest.org) ne contient plus que
  l'identifiant, le titre et le type ; dates, villes et liens sont vides sur toutes les lignes. Réparé : lecture de l'export complet
  JSON-LD du même jeu de données (700 Mo, lu en flux en 10 s), heure prise sur la fiche ou ses horaires (jamais inventée), tri des
  vraies sorties (pas d'exposition, de marché, de visite, d'église ni de concert classique). Essai sur l'export du 23/11 : 67 301
  fiches, 12 638 dans les 60 jours, 9 soirées gardées (Toulouse, Cahors, Tarbes, Aix, Marseille) ; aucune sur la Côte, où l'agenda
  officiel ne recense presque pas la nuit. 2 517 fiches sans heure de début écartées (dont une dizaine de réveillons et bals).
  Au passage : villes reconnues en mot entier (« Rennes » trouvait Marennes, « la » de La Grande-Motte classait en Occitanie toute
  adresse contenant « la », dont deux soirées de Gênes).
- Meta : aucune dépréciation de publication annoncée ; nouveautés de l'API de publication (28/09/2026) : sondages et invitations à
  commenter en complément de légende, et paramètre is_ai_generated (étiquette IA) à la création du média (migration prévue aujourd'hui).
  Source : developers.facebook.com/docs/instagram-platform/changelog.
- Gemini rouvert hier soir (crédit rechargé par le directeur) : réels avec scénario et 2 nouvelles photos de la DA par jour.
- Soirées des 7 prochains jours (relevé de la veille) : 40, dont 12 sans heure, 12 sans prix, 11 sans affiche.

## 23/11/2026

- **Robot « Veille technique »** : relevé du jour pas encore fait à 7 h 50 (horaire GitHub sauté, comme souvent) ; la veille le relance
  dès 8 h. Premier passage des **agendas ouverts** (DATAtourisme, OpenAgenda) avec lui : contrôle prévu à 9 h 15.
- **Actions GitHub** : essai des nouvelles versions majeures sur le seul robot sans publication (checkout v7, setup-node v7 dans
  « Veille technique ») ; si son passage d'aujourd'hui est bon, généralisation aux autres robots, hors créneaux de publication.
- **Meta / Instagram** : pas d'annonce de novembre trouvée (dernière entrée du changelog : 05/10/2026). À retenir pour la migration
  du 24/11 : depuis le 28/09/2026, l'API de publication accepte le paramètre `is_ai_generated` à la création du conteneur
  (étiquette « contenu généré par IA », demandée par le directeur le 21/11), ainsi que des sondages en légende.
- **Failles npm** : 0 (racine et studio). **Groq** : toujours pas de modèle de lecture d'image ni de recherche web (secours en place).
- **Soirées** : 36 dans les 7 prochains jours (Nice 19, Toulon 4, Cannes 4…) ; Eventbrite par son API (clé du directeur) ajouté
  le 22/11, Ticketmaster et OpenAgenda en attente de leur clé.

## 22/11/2026

- **Eventbrite bloque nos robots** (HTTP 405, vérification anti-robot) sur ses 12 pages depuis le 20/11, et Shotgun (429) :
  c'étaient nos plus grosses sources ; le site est passé à 67 soirées. On ne contourne pas un blocage : leurs soirées passent
  désormais par le moteur de recherche (Tavily), ville par ville (3 recherches Eventbrite + 1 Shotgun Nice en plus), 12 recherches
  de soirées par jour au lieu de 6, 15 résultats par recherche au lieu de 8 (même coût). Budget : environ 22 recherches par jour
  sur 30 autorisées. État : PENDING_VERIFICATION (prochaine recherche complète demain matin).
- **Robot « Veille technique » : horaire de 6 h 17 encore sauté par GitHub** (dernier relevé le 21/11 à 14 h 29). Réparé : le robot
  de veille le relance maintenant dès 7 h (Paris) s'il n'a pas tourné le jour même (avant : seulement après 20 h sans passage).
  Sauvegarde du jour créée par ce passage. État : PENDING_VERIFICATION (premier passage de la veille vers 8 h).
- **Failles npm (studio)** : 10 « hautes » venant de zod < 4.6.6 (épuisement mémoire sur collections énormes, GHSA-mrhx-c7xc-m3w5),
  embarqué par Remotion. Corrigé en imposant zod 4.6.7 (publié le 12/10/2026, plus de 2 semaines) ; `npm audit` : 0 faille.
  Rendu d'une story vérifié à l'œil (Remotion signale qu'il attend zod 4.5.4 exact : avertissement seulement, rendu correct ;
  à revoir à la prochaine mise à jour de Remotion).
- **Node 20 en fin de vie** : les workflows Instagram, Contrôle qualité et Test IA passent à Node 22 (changé à 8 h, hors
  créneaux de publication). Actions GitHub (checkout, setup-node, cache, upload/deploy-pages) : nouvelles versions majeures
  publiées ; GitHub les fait déjà tourner sous Node 24 ; montée de version prévue à la veille hebdomadaire de lundi, une à la
  fois, hors créneaux de publication.
- **Billetteries** : DICE Monaco n'existe plus (404) : retirée. Bizouk répond mais n'a aucune soirée de la Côte en ce moment
  (lecture correcte, seulement des soirées d'Île-de-France et des Antilles). Shotgun bloque les robots (429), Allevents et Xceed
  Cannes/Monaco renvoient 0 : non joignables depuis l'environnement de Claude, à examiner depuis le robot (veille hebdomadaire).
- **Annonces officielles** : rien de nouveau trouvé pour Meta / Instagram (dernières entrées : v26 du 29/07/2026, réponses
  rapides désactivées le 05/10/2026) ni pour Groq (dernier retrait : groq/compound le 21/09/2026 ; gpt-oss-120b toujours ouvert).
  API Instagram v21 : migration toujours prévue le 24/11 (retrait le 21/01/2027).
- **Soirées** : 37 dans les 7 prochains jours (Nice 22, Cannes 5, Toulon 3, La Seyne 3, Roquebrune 2, Monaco 1) ; 11 sans affiche.
- **Hier soir aussi** : mise en ligne du site fiabilisée (deuxième essai si GitHub ne voit pas encore l'envoi : 9 échecs et
  autant de mails le 21/11), mise à jour du site plafonnée à 15 min, appels IA avec échéance, tableau de bord /pilotage/.

## 21/11/2026

- **Robot « Veille technique » : n'a jamais tourné** (GitHub n'a pas déclenché l'horaire de 6 h 17 du nouveau robot). Réparé :
  le robot de veille (toutes les 30 min) le relance s'il n'a pas tourné depuis 20 h. État : PENDING_VERIFICATION (premier relevé
  attendu au prochain passage de la veille, vers 8 h).
- **API Instagram (Meta Graph API)** : nous utilisons v21.0, **retirée le 21/01/2027** (source : blog développeurs Meta, annonce de la
  v26). Dernière version : v26.0 (juillet 2026). Décision : migration à préparer cette semaine (vérifier les métriques des
  statistiques, plusieurs ont changé depuis la v22), à tester sur un passage hors créneau de publication, avant le 15/12.
- **Instagram (changelog)** : nouveautés de 2026 utiles : étiquette « contenu généré par IA » à la publication (`is_ai_generated`),
  étiquette « Partenariat rémunéré », réels d'essai (Trial Reels), suppression de média par l'API, sondages en légende. À décider :
  marquer « IA » les visuels dont le décor est une photo générée par IA (règles de Meta sur les images réalistes générées).
- **Groq** : `groq/compound` (recherche web) retiré le 21/09/2026 (confirme l'absence de recherche web chez Groq → Tavily) ;
  `llama-3.3-70b-versatile` retiré le 16/08/2026 ; nos modèles principaux (gpt-oss-120b / 20b) restent ouverts. Aucune fin annoncée
  pour novembre.
- **Soirées** : 35 soirées dans les 7 prochains jours (Nice 20, Cannes 5, Toulon 3, La Seyne 3, Roquebrune 2, Monaco 1) : trop peu,
  surtout Monaco. Cause principale : recherche web arrêtée tant que la clé Tavily n'est pas ajoutée. Instagram des clubs : 93
  comptes relus en 24 h (rotation OK). Billetteries : 15 soirées (Allevents 10, Xceed 3, DICE 2) ; Eventbrite, Shotgun, Bizouk
  muets. Sites des clubs : 37 sites sur 68 lus, **0 soirée** extraite (les sites ne publient pas de données structurées) : lecture
  à améliorer (pages « événement » des clubs).

## 20/11/2026 — mise en place

- Relevé automatique quotidien créé (`outils/veille-technique.mjs`, workflow « Veille technique », 6 h 17 à Paris).
- Points déjà repérés, à traiter : Node 20 en fin de vie (workflows qualité, test IA et Instagram encore en Node 20) ;
  10 failles « hautes » dans les dépendances de `studio/` (npm audit) ; API Instagram en v21.0 (vérifier la date de fin de
  vie annoncée par Meta et monter de version après une publication de test) ; modèles Groq de lecture d'images
  (llama-4-scout / maverick) absents de la liste des modèles ouverts du compte : lecture des affiches par Groq à rebrancher.
- Billetteries ajoutées : Eventbrite (musique, Saint-Tropez, Fréjus), DICE Monaco, Allevents, Xceed, Shotgun Nice. Le relevé
  dira lesquelles donnent vraiment des soirées ; celles qui restent muettes seront réparées ou remplacées.

### 23/11/2026 (suite) : relevé des agendas ouverts
- Veille technique de 07 h 11 : échec à l'enregistrement (`git add` sur `contenus/visites.json`, absent tant que la clé GoatCounter
  n'est pas mise ; erreur de ma part). Rien n'a été enregistré (agendas, fiches des 40 vidéos du Drive, relevé). Corrigé : seuls les
  fichiers présents sont ajoutés. Les actions checkout@v7 / setup-node@v7 ont fonctionné.
- DATAtourisme : l'export « événements » est compressé (gzip) malgré son nom en .csv ; 52 166 lignes illisibles, 0 soirée gardée.
  Corrigé : décompression si besoin et lecture des champs sur plusieurs lignes (test ajouté). Vérification au prochain relevé.
- 10 h 30 : bilan des soirées. Le site affiche 108 soirées (67 le 22/11). Recherche web : 88 soirées à venir (Shotgun 34,
  Instagram 28, autres billetteries et sites) ; API Eventbrite : 28 ; Tavily : 30 recherches aujourd'hui (plafond atteint, pas
  dépassé). DATAtourisme : la décompression marche (69 771 événements lus) mais 0 gardé ; lecture des dates rendue tolérante
  (plusieurs dates dans une case, format français) et motifs de rejet écrits dans le journal. Vérification au relevé de demain matin.
- Veille hebdomadaire + audit du site (S48) : rapport `audits/2026-11-23.md`. Lecture des affiches par Groq rebranchée
  (`qwen/qwen3.8-27b`, les Llama 4 sont retirés) ; plus d'alerte quotidienne pour la recherche web de Groq (Tavily la remplace).
- Vérification de l'état réel des 142 lieux de l'annuaire (recherche web, sources citées : `audits/verif-lieux/2026-11-23.json`),
  après le signalement du directeur (Gotha fermé définitivement, Bâoli annoncé ouvert hors saison) : 17 lieux retirés (3 fermés
  définitivement : Gotha, MK Club Monaco, Explorers Pub ; 4 doublons ; 10 introuvables ou qui ne sont pas des lieux de nuit),
  27 saisons enregistrées (« Fermé hors saison » affiché hors période), 11 villes corrigées (Grimaud, Ramatuelle, Monaco).
  Restent 64 lieux « incertains » (pas de preuve datée 2025-2026) : à revérifier au prochain contrôle.
