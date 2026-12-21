# Contrôle complet du lundi 21/12/2026 : partie 1, veille hebdomadaire

Protocole : `outils/PROMPT-VEILLE-HEBDO.md`. Branche `controle-2112-veille` (worktree séparé, rien poussé sur `main`).
Site reconstruit en local sans IA (`TEUFY_IA_MANUEL=1`, aucune clé), servi sur `http://localhost:8771/`.
Aucune publication Instagram, aucun workflow GitHub lancé, aucune clé IA utilisée. Les pages reconstruites n'ont pas été committées.
Les équipes et les clients cités ailleurs sont des **simulations** ; aucun designer ni test humain n'a validé le site.

## Résumé en 30 secondes

| Feu | Domaine | Constat |
|---|---|---|
| Vert | Sécurité | tester-securite : 0 faille (15 901 fichiers, 8 268 pages, 5 injections) ; données piégées : 0 faille (204 pages) ; npm audit racine et studio : 0 ; aucune clé dans le code ni dans l'historique de la semaine |
| Vert | Sauvegardes | 30 sauvegardes (`sauvegarde-2026-11-22` à `sauvegarde-2026-12-21`, ce sont des **étiquettes**, pas des branches) ; restauration locale de celle du 20/12 testée |
| Vert | Domaine et SSL | domaine jusqu'au 08/06/2027 ; certificat Let's Encrypt jusqu'au 07/02/2027 (lu à travers le proxy, renouvellement automatique GitHub Pages) |
| Orange | Robots | Instagram : 79 réussis, 21 en échec, 2 annulés sur 7 jours ; 0 échec depuis le 20/12 17 h 07 UTC ; 12 échecs le 18/12 (11 tests en échec, 1 coupure de GitHub) |
| Orange | Site | 3 défauts corrigés (outil de revue visuelle cassé, page étudiante « 0 soirée à venir », entrée de workflow collée dans une commande) ; première soirée de /ce-week-end/ sans affiche (donnée manquante, rien inventé) |
| Orange | Outils | `seo-geo` bloqué (dossier de recherche exigé absent) ; `security-review` en échec au lancement ; `site-audit` sans ses fichiers de critères |
| Vert (amélioration) | Horaires du comité | 27 passages du robot Instagram entre 9 h et 15 h UTC cette semaine (1 la semaine du 14/12) |

**3 actions pour le directeur** : aucune urgente. À prévoir : (1) le repli de l'API Instagram en v21.0 n'est valable que jusqu'au
21/01/2027 (v26.0 utilisée, v27.0 sortie) ; (2) Node 22 utilisé, LTS actuelle 26 ; (3) des tests avec de vraies personnes
(5 jeunes de 18 à 25 ans, 10 minutes chacun) restent à organiser : aucun humain n'a validé le site.

**Ce qui expire ou risque de casser sous 30 jours** : repli Graph API v21.0 (21/01/2027, dans 31 jours) ; date d'expiration du jeton
Instagram : UNKNOWN (secret non lisible ici).

## 1. Changements depuis le 14/12

668 commits sur `main` (dont la grande majorité des robots `[skip ci]`). Changements humains notables : un post par jour (15/12),
robot Instagram dès 9 h UTC lancé par la veille (16/12), comité en boucle jusqu'à un post approuvé (16/12), refonte DA (17/12),
reprise du checkout après coupure GitHub (18/12), dossiers internes plus publiés et refonte juridique (19/12), prix « sur place »
seulement sur la fiche (20/12), **accueil allégé à 60 soirées et nouvelle page /agenda/** (20/12, 21 h 12 UTC).
10 commits ont touché `.github/workflows` (relus, voir section 6).

Points ouverts le 14/12 :
- Comité « 6 h avant » impossible (FAILED) : **résolu** (27 passages entre 9 h et 15 h UTC, contre 1).
- Gemini 402 / Groq 429 : non revérifié cette semaine (UNKNOWN ; aucune clé IA ici).
- Certificat SSL UNKNOWN : **lu** cette semaine (SUCCESS_VERIFIED).
- Compétence `seo-geo` BLOCKED : toujours BLOCKED (même cause, voir section 9).

## 2. Résultats des contrôles

| Contrôle | État | Preuve |
|---|---|---|
| Construction du site sans IA | SUCCESS_VERIFIED | `node src/run.mjs site --force`, sortie 0 |
| `outils/tester-securite.cjs` | SUCCESS_VERIFIED | « Aucune faille trouvée (15901 fichiers, 8268 pages, 5 injections tentées) » ; la CSP a même bloqué l'injection d'axe-core (contournée pour le seul test d'accessibilité avec `bypassCSP`) |
| `outils/tester-donnees-piegees.mjs` | SUCCESS_VERIFIED | « Soirée piégée retrouvée sur 204 page(s) ; 0 faille(s) » ; `evenements-manuels.json` restauré (diff vide) |
| `npm audit --omit=dev` racine et `studio/` | SUCCESS_VERIFIED | 0 vulnérabilité des deux côtés ; aucune version corrigée en attente, règle des 2 jours sans objet |
| Clés dans le code | SUCCESS_VERIFIED | `git grep` (motifs Google, Anthropic, Groq, GitHub, Meta, Tavily, clés privées) sur le code, la config et les textes : 0 |
| Clés dans l'historique | SUCCESS_VERIFIED (périmètre : commits depuis le 13/12) | `git log -p` sur le même périmètre : 0 ; aucun `.env`, `.pem`, `credentials.json` jamais versionné. Les semaines précédentes ont couvert l'historique antérieur |
| Revue des workflows (aucune entrée collée) | FAILED puis corrigé | `teufy-instagram.yml` collait `${{ inputs.quoi }}` dans le script de « Quelle publication ? ». Risque faible (liste de choix, lancement réservé aux membres), mais règle du directeur enfreinte. Passé par `env:` ; test `tests/workflows-entrees.test.mjs` (échoue sur l'ancienne version, réussit sur la nouvelle). Les autres `${{ }}` dans les commandes sont des cases à cocher ou des comparaisons (`startsWith`), sans texte libre |
| Robots de la semaine (API GitHub, lecture seule) | PARTIAL_SUCCESS | 932 passages du 14 au 21/12 : voir section 3 |
| Sauvegardes | SUCCESS_VERIFIED | 30 étiquettes `sauvegarde-*`, la dernière du 21/12 |
| Restauration (`outils/RESTAURER.md`) | SUCCESS_VERIFIED (locale) | sauvegarde du 20/12 extraite dans un worktree jetable, servie en local : `/` 200, `/ce-soir/` 200, `/actus/` 200, `/en/` 200 ; `/agenda/` 404 normal (page créée après la sauvegarde) ; rien poussé, worktree et étiquette locale supprimés. Le gel en ligne (`contenus/gel-site.txt`) n'a pas été essayé (il agirait sur la production) |
| Domaine teufyparty.com | SUCCESS_VERIFIED | RDAP Verisign : expiration 2027-06-08, statut « client transfer prohibited » |
| Certificat SSL | SUCCESS_VERIFIED | `curl -v` : Let's Encrypt YR2, du 09/11/2026 au 07/02/2027 (48 jours). `openssl` direct est intercepté par la passerelle de sortie et n'est pas une preuve |
| En-têtes HTTP | PARTIAL_SUCCESS | GitHub Pages ne permet pas d'en-têtes de sécurité (pas de HSTS servi) ; la CSP est dans chaque page (vérifiée par tester-securite) |
| Revue visuelle `outils/revue-visuelle.cjs` | FAILED puis corrigé, puis PARTIAL_SUCCESS | l'outil ne se lançait plus depuis la fusion du 14/12 (« SyntaxError: missing ) after argument list », ligne 42) : **la revue visuelle n'a donc pas pu tourner depuis une semaine**. Corrigé, test `tests/outils-syntaxe.test.mjs` (`node --check` sur tous les scripts). Relancée : 36 pages × 2 écrans, 3 alertes (section 4) |
| Accessibilité (axe-core 4.10.2, WCAG 2.2 AA) | SUCCESS_VERIFIED | accueil, /agenda/, /en/agenda/, /ar/agenda/, une fiche, téléphone et ordinateur : 0 erreur JS, lien d'évitement en premier, focus visible (3 px). 2 alertes de contraste vérifiées à la main : fausses (texte #b8b2a8 à 80 % sur fond #0b0b0f, rapport supérieur à 4,5 ; le violet signalé par axe est le bandeau 12 px plus bas, capture à l'appui) ; l'alerte sur le prix (`.fiche-prix`) disparaît une fois la page chargée |
| SEO technique (code et en ligne) | SUCCESS_VERIFIED | /agenda/ : canonique propre, hreflang 6 langues + x-default, dans le plan du site ; accueil 270 Ko, /agenda/ 381 Ko (sous 2 Mo) ; plan du site 3 042 adresses, 2,99 Mo. Défaut trouvé : /soirees-etudiantes/ vide mais indexable (corrigé, section 4) |
| TikTok | SUCCESS_VERIFIED | `contenus/tiktok.json` : en pause depuis le 25/11 ; `outils/VEILLE-TIKTOK.md` non modifié |
| `npm test` | voir section 8 | |

## 3. Robots du 14 au 21/12 (API GitHub, lecture seule)

| Robot | Réussis | Échecs | Annulés |
|---|---|---|---|
| Veille et publication réactive | 246 | 0 | 0 |
| Mise en ligne du site | 468 | 1 | 11 (remplacés par le passage suivant) |
| Instagram automatique | 79 | 21 | 2 |
| Contrôle qualité du site | 10 | 11 | 4 |
| Lieux (images, carte, transports) | 30 | 0 | 0 |
| Paiements | 26 | 0 | 0 |
| Veille technique | 14 | 0 | 0 |
| Prospection | 5 | 0 | 0 |
| Studio (décors) | 3 | 0 | 0 |

Causes relues dans les journaux :
- Instagram, 21 échecs : presque tous l'étape « Alerte - tests en échec » (publication faite, test rouge signalé ensuite, règle du
  21/11) : 15/12 (2), 16/12 (1), 17/12 (3), 18/12 (11, avec « Comité marketing : aucun post à examiner » à 10 h 14), 20/12 (3, tests
  de données après la collecte, réparés par le commit « Tests de données au vert après la collecte du 20/12 »). 18/12 à 20 h 07 :
  échec du checkout (robot Instagram et mise en ligne du site), **coupure de GitHub** (« Could not connect to server », puis 503),
  reprise ajoutée le soir même. 0 échec depuis le 20/12 17 h 07 UTC (9 passages).
- Contrôle qualité, 11 échecs (19 et 20/12) : scénarios navigateur (recherche « shatta » qui ne filtre pas, bouton WhatsApp, poids
  de l'accueil 377 722 octets au-delà du plafond de 360 000). Résolu par l'accueil allégé du 20/12 : passage suivant (21 h 13 UTC) réussi.
- Publications dans le fil (`contenus/controle-publication.json`) : un post en ligne et conforme les 16, 17, 18, 19 (2), 20/12 ;
  **rien le 15/12** (connu, vigie mise en place ce jour-là) ; le 21/12 à 9 h 17, « bonplan-petits-prix » pas encore publié (passage suivant).

Comparaison avec la semaine précédente : 64 passages Instagram suivis, 7 échecs ; cette semaine 102 passages (le robot passe
aussi de 9 h à 14 h UTC) et 21 échecs, dont 19 sans effet sur la publication. Taux d'échec réel de publication : 1 jour sans post sur 7.

## 4. Problèmes trouvés et corrections (chacun rejoué, chacun avec un test)

1. **Revue visuelle cassée depuis le 14/12** (gravité moyenne : un contrôle obligatoire du lundi ne tournait plus, sans alerte).
   Cause : fonction fléchée à deux instructions sans accolades, ajoutée à la fusion du 14/12. Corrigé (`outils/revue-visuelle.cjs`).
   Test : `tests/outils-syntaxe.test.mjs` (vérifie la syntaxe de chaque script de `src/` et `outils/`, et qu'une erreur injectée est vue).
2. **Entrée de workflow collée dans une commande** (gravité faible, règle du directeur). `teufy-instagram.yml`, étape « Quelle
   publication ? ». Corrigé par `env: QUOI_ENTREE`. Test : `tests/workflows-entrees.test.mjs`.
3. **/soirees-etudiantes/ affichait « 0 soirée à venir. »** puis un grand vide, et restait indexable et dans le plan du site
   (vu en local et en ligne). Test des 15 000 personnes : non. Corrigé dans `pageSelection` (`src/site.mjs`) : texte sans le « 0 »,
   `noindex`, hors du plan du site tant que la page est vide (comme les villes vides). Test : `tests/selection-vide.test.mjs`.
   Question de contenu écrite pour le comité (`equipe/questions.json`, `selection-etudiante-vide`) : garder la page au menu quand elle est vide ?
4. **Test fragile** `panel7 2` : il lisait une soirée du 18/12 dans les données du jour et cassait dès que la collecte la retirait
   (constaté ici après reconstruction ; il aurait cassé sur `main` à la prochaine collecte). Copie de la fiche gardée dans le
   test, assertion inchangée.

Non corrigé (rien à inventer) : première soirée de /ce-week-end/ (Honey Club, Juan-les-Pins) montrée avec la photo du lieu, sans
affiche officielle ; la veille technique liste 4 soirées des 7 prochains jours sans affiche ni photo. Sources : 18 sans soirée lue
(Eventbrite 405, Shotgun 429) : protection anti-robot, **non contournée**.

Version du site : aucune ligne ajoutée à `contenus/version.json` dans cette partie (les autres parties du contrôle du jour
touchent aussi le site ; la version est à poser une seule fois à la fusion). La correction 3 est visible : elle mérite le
dernier nombre +1.

## 5. Revue visuelle à l'œil (test des 15 000 personnes)

Planche locale `out/revue-visuelle/2026-12-21/index.html` (non committée), 36 modèles × téléphone et ordinateur, regardée en entier.
Ensemble cohérent : affiches de Noël et du Nouvel An en tête de l'accueil, de /ce-soir/, des pages de ville et de style ; la page
/agenda/ ouvre directement sur la recherche, les filtres et la première soirée. Ça donne envie sur l'accueil et les pages d'agenda.
Ce qui ne passe pas le test : la page étudiante vide (corrigée), et les pages dont la première carte n'a pas d'affiche officielle.
Remarque : l'outil ouvre les pages avec un navigateur anglais ; le bandeau « This page exists in English » apparaît donc sur toutes
les pages françaises et pousse le contenu de 60 px environ (comportement voulu pour un visiteur anglophone). En navigateur
français, la première carte de /ce-week-end/ est visible au premier écran (y 531 à 661 sur 664).
Toujours aucun avis de designer ni de vrai utilisateur.

## 6. Instagram et API (lecture seule)

- Version Graph API utilisée : v26.0 ; dernière : v27.0 (`contenus/veille-technique.json` du 21/12 7 h 12). Repli v21.0 valable
  jusqu'au 21/01/2027 : à surveiller (PENDING_VERIFICATION).
- Expiration du jeton, permissions de l'application, webhooks, quotas : UNKNOWN (aucun accès au compte ni aux secrets ici).
- Publications vérifiées par le robot lui-même (`verifierMedia`) ; contre-vérification indépendante sur Instagram : non faite
  (pas d'accès), UNKNOWN.

## 7. Registre maître

`audits/REGISTRE.md` mis à jour (section « Contrôle du 21/12/2026 ») : nouvelle page `/agenda/` ; sauvegardes notées comme étiquettes ;
domaine, certificat et restauration ; robot Instagram de 9 h à 22 h UTC.

## 8. Tests

`npm test` dans le worktree (avant nettoyage des données reconstruites) : 1 413 tests, 1 411 réussis, 1 échec (`panel7 2`, corrigé,
point 4), 1 ignoré (« rsync absent », outil manquant sur cette machine, déjà connu). Résultat final après nettoyage et corrections :
voir la fin de ce rapport.

## 9. Outils et compétences

| Outil | État | Détail |
|---|---|---|
| `seo-audit:technical-seo-code-audit` | SUCCESS_VERIFIED | zones modifiées (accueil, /agenda/, plan du site, robots.txt) : aucun blocage d'indexation ; seul défaut : sélection vide indexable (corrigé) |
| `seo-audit:seo-audit` | SUCCESS_VERIFIED | 7 pages en ligne + robots.txt + plan du site : toutes 200, canoniques propres, aucune `noindex` erronée ; même défaut de page vide en ligne |
| `seo-aeo-geo-ultimate:seo-geo` | BLOCKED | exige un dossier de recherche (`research-pack.json`) et des observations datées de moteurs IA, absents. Constat manuel seulement : Organisation cohérente (nom, adresse, comptes) ; /agenda/ porte 25 Event pour 108 soirées ; `ai.txt` présent, pas de `llms.txt` (non exigé) |
| `claude-site-audit:site-audit` | PARTIAL_SUCCESS | fichiers de critères absents (`~/.claude/skills/site-audit/references/`) ; contrôles faits à la main sur 3 pages : langue, viewport, un seul h1, 0 image sans alt (311 images), lien d'évitement, description, image de partage, données structurées |
| `design:accessibility-review` | SUCCESS_VERIFIED | voir section 2 (axe-core, clavier, contraste) ; pas de vrai lecteur d'écran |
| Revue de sécurité (`security-review`) | FAILED (outil) | la compétence échoue au lancement (`origin/HEAD` introuvable). Revue manuelle des ajouts de la semaine dans `src/`, `outils/`, `.github/`, `site/app.js` : aucun `exec`/`spawn` shell, `innerHTML`, `eval` ou `new Function` ajouté ; workflows : point 2. PARTIAL_SUCCESS pour la revue elle-même |
| Lighthouse, Firefox, WebKit, vrais téléphones, Search Console | UNKNOWN | non disponibles ici |

## 10. Notes sur 100 (jamais gonflées)

| Domaine | 14/12 | 21/12 | Justification |
|---|---|---|---|
| Sécurité | 95 | 94 | tous les tests verts ; une entrée de workflow collée trouvée (corrigée) ; revue outillée impossible |
| Sauvegardes et continuité | 90 | 92 | 30 sauvegardes, restauration locale réussie ; gel en ligne jamais essayé |
| Stabilité des bots | 85 | 82 | 21 échecs Instagram (12 le 18/12), 11 du contrôle qualité ; 0 depuis le 20/12 au soir ; 1 jour sans post |
| Respect des horaires du comité | 40 | 80 | 27 passages entre 9 h et 15 h UTC ; pas mesuré heure prévue contre heure réelle de chaque post |
| SEO technique | 90 | 90 | rien de bloquant ; une page vide indexée (corrigée) |
| Qualité visuelle | non notée | 78 | ensemble pro et cohérent ; cartes sans affiche ; aucun avis humain |
| Outillage de la veille | non noté | 60 | revue visuelle cassée une semaine sans alerte ; 1 compétence bloquée, 1 en échec, 1 incomplète |

## 11. Domaine approfondi

Rotation : cette semaine **qualité visuelle et responsive** (l'outil de revue visuelle remis en marche, 72 captures relues).
Semaine prochaine : bots Instagram en profondeur.

## 12. Non vérifié, et pourquoi

Jeton Instagram et permissions Meta (pas d'accès) ; échantillon de 10 publications revérifiées sur Instagram (pas d'accès) ;
coûts des API IA (pas d'accès aux consoles) ; double authentification des comptes ; Search Console ; Lighthouse en production ;
envoi réel des formulaires (ils ouvrent l'application du visiteur, rien n'est stocké par Teufy) ; état de Gemini et Groq (aucune clé ici).

## Résultat final

`npm test` sur la branche `controle-2112-veille`, données remises à l'état du dépôt : **1 413 tests, 1 412 réussis, 0 échec**,
1 ignoré (« rsync absent » sur cette machine). Serveur local arrêté ; pages reconstruites non committées.

Incident de fin de partie : l'arrêt de mon serveur (port 8771) a été fait avec un motif trop large et a aussi coupé le serveur
local de la partie « parcours » (port 8773, `/home/user/wt-parcours`). Il a été relancé aussitôt (réponse 200 vérifiée), mais des
parcours joués pendant la coupure ont pu échouer en « connexion refusée » : à relire dans le rapport de cette partie.
