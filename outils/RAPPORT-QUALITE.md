# Rapport qualité du site Teufy — audit du 21 décembre 2026 (contrôle complet du lundi, partie 2)

Protocole `outils/PROMPT-AUDIT.md` et `.claude/commands/audit.md`, copie du site reconstruite en local sans IA (jamais publiée,
pages reconstruites jamais committées). Chaque défaut a été reproduit sur la copie locale avant d'être corrigé avec un test. Notes
honnêtes ; ce n'est pas une certification indépendante, et aucun designer ni test humain n'a validé le site.

- **A. Note générale** : 94,4 au début, **94,6 / 100** à la fin (objectif 99 non atteint).
- **B. Notes** (avant → après) : design 9,6/10 (alerte nouvelle : /ce-week-end/ sans affiche au premier écran du téléphone) ; UX 9,6/10 ;
  performances 9,3/10 (non remesurées, voir J) ; animations 9/10 ; fonctionnalités 14,5/15 ; compatibilité 9,3/10 ; SEO 9,6 → 9,7/10 ;
  contenus 4,6 → 4,7/5 ; médias 4,5/5 (35 soirées sur 108 sans affiche) ; sécurité 4,9/5 ; accessibilité 4,9/5 (non remesurée) ; innovation 4,6/5.
- **C. Inventaire** : 3 165 pages au contrôle SEO (3 042 URL dans le sitemap, 32 494 images, 3 120 blocs JSON-LD) ; 625 042 liens internes
  vérifiés ; revue visuelle 36 pages × 2 écrans (72 captures) ; tester-site (scénarios de bout en bout et budget de poids) ; robustesse
  (données piégées) ; tester-securite (5 injections). Formulaires : ouvrent Instagram ou l'e-mail, pas de serveur d'envoi. Aucune vidéo.
- **D. Bugs** (reproduits) : 1. `outils/revue-visuelle.cjs` en erreur de syntaxe depuis la fusion du 14/12 (revue impossible à lancer) ;
  2. « 0 soirée à venir. » en tête et dans la description Google des pages de sélection vides (/soirees-etudiantes/…) ; 3. 300 photos
  d'en-tête des pages artistes sans largeur ni hauteur ; 4. `/favicon.ico` absent (404) ; 5. descriptions Presse et Contact de 42 à 49
  caractères (6 langues) ; 6. description d'actu de 22 caractères en chinois (chapô traduit très court) ; 7. deux tests en échec après
  reconstruction (forme du code de la revue visuelle ; fiche « The Glow » passée retirée des données).
- **E. Corrections** : `src/site.mjs` (`introAgenda` sans compteur sur liste vide, description des sélections sans « 0 » ; dimensions
  de la photo d'artiste ; `PRESSE_CONTACT` ; `descriptionActu` ajoute la phrase suivante sous 50 caractères, jamais le titre) ; `favicon.ico`
  (16 et 32 px) ; `outils/revue-visuelle.cjs` ; `tests/panel7-donnees.test.mjs` (fiche copiée, même vérification) ; tests
  `tests/audit-21-12.test.mjs` (6 tests, en échec avant correction).
- **F. Tests** : `npm test` 1 412 réussis, 0 échec, 1 sauté (rsync absent) ; tester-site ✓ ; robustesse ✓ ; sécurité ✓ ; liens 0 cassé ;
  SEO 0 bloquant (324 avertissements, 502 le 14/12 : 201 titres de 76 à 90 caractères, 122 pages volontairement en noindex, 1 description courte
  corrigée ensuite) ; revue visuelle 3 alertes : /ce-week-end/ (téléphone, voir K) et /soirees-etudiantes/ (téléphone et ordinateur :
  aucune soirée étudiante annoncée, donc aucune affiche à montrer ; le message « aucune soirée annoncée » est bien affiché).
- **G. Performances** : budgets de poids relevés (`node outils/tester-site.cjs --poids`) : `app.min.js` 313 959 o pour 319 736 (98,2 %,
  101 Ko compressé) ; `style.css` 281 585 o pour 287 194 (98,0 %, 67 Ko compressé) ; accueil 270 392 o (plafond 360 000), partie fixe
  111 770 pour 113 864 (98,2 %), carte moyenne 2 373 pour 2 452 (61 cartes), 47,7 Ko compressé. Tout tient dans le budget, sans
  allègement nécessaire aujourd'hui, mais la marge n'est que d'environ 2 %. Lighthouse non mesuré (outil absent de la copie, machine
  chargée à 10-12 sur 4 cœurs : mesure non significative).
- **H. SEO** : 0 problème bloquant ; images des artistes avec dimensions ; `/favicon.ico` servi (200) ; restent 201 titres longs (sous la
  limite du site de 90 caractères).
- **I. Compatibilité** : Chromium seulement (iPhone 13 et ordinateur pour la revue visuelle ; écrans de tester-site). Ni Firefox, ni
  WebKit, ni appareil physique en local.
- **J. Limites** : Lighthouse et axe-core non relancés (performances et accessibilité reprises du 14/12, non remesurées) ; production
  non mesurée ; Search Console inaccessible ; formulaires sans envoi réel testable.
- **K. À améliorer** : /ce-week-end/ sur téléphone n'a aucune affiche au premier écran (la 1re soirée du vendredi 25/12 n'a qu'une
  photo, et aucune soirée de ce jour n'a d'affiche) : proposition seulement, maquette avant / après dans `out/avant-apres-2026-12-21/`
  (rangée de 3 vraies affiches du week-end sous l'en-tête), question posée au comité (`equipe/questions.json`,
  `ce-week-end-affiches-en-tete`) et accord du directeur sur les captures avant toute mise en ligne ; soirées sans affiche (35 sur 108) ;
  marge des budgets de poids (2 %) ; test humain du site (5 personnes de 18 à 25 ans).
- **L. Verdict** : 94,6/100 mesuré, objectif 99 non atteint. Le site est fiable (0 lien cassé, tous les scénarios passent, aucune faille
  trouvée) ; les corrections du jour enlèvent des défauts visibles (compteur à zéro, descriptions trop courtes) et l'outil de revue
  visuelle remarche. Les écarts restants : affiches manquantes, mesures de performance et d'accessibilité à refaire hors charge.

---

# Rapport qualité du site Teufy — audit du 14 décembre 2026 (veille hebdomadaire, semaine ISO 51)

Protocole `outils/PROMPT-AUDIT.md`, copie du site reconstruite en local sans IA (jamais publiée). Chaque défaut a été reproduit
deux fois avant d'être corrigé. Notes honnêtes, mesurées aujourd'hui ; ce n'est pas une certification indépendante.

- **A. Note générale** : 93,8 au début, **94,6 / 100** à la fin (objectif 99 non atteint). Grille du 23/11 gardée.
- **B. Notes** (avant → après) : design 9,5 → 9,7/10 ; UX 9,6/10 ; performances 9,2 → 9,3/10 ; animations 9/10 ; fonctionnalités 14,5/15 ;
  compatibilité 9,3/10 ; SEO 9,4 → 9,6/10 ; contenus 4,6 → 4,7/5 ; médias 4,4 → 4,5/5 ; sécurité 4,9/5 ; accessibilité 4,8 → 4,9/5 ;
  innovation 4,6/5. Justification : 26 soirées sur 74 sans affiche (médias), mesures Lighthouse prises sur une machine chargée
  (performances), pas de Safari ni Firefox en local (compatibilité), animations inchangées.
- **C. Inventaire** : 3 204 pages et 501 038 liens internes vérifiés ; 2 529 pages au contrôle SEO (24 322 images, 2 490 blocs
  JSON-LD) ; 71 modèles de pages (fr, en, ar, zh ; fiches, artistes, actus, lieux, 404) × 3 écrans (390, 768, 1440) × 3 passages
  = 639 chargements (console, requêtes, débordements, images, h1, liens vides ; axe-core WCAG 2.2 AA sur 2 passages) ; revue visuelle 35 pages × 2
  écrans (2 passages) ; 48 interactions (clavier, menu, Échap, favoris en double clic et après rechargement, recherche piégée et
  très longue, langue, retour, calendrier .ics, partage, 404) × 3 écrans ; 24 pages d'agenda × 2 langues de navigateur (affiche au
  premier écran) ; 24 mesures Lighthouse. Formulaires (contact, ambassadeurs, BDE, partenaires) : ouvrent Instagram ou l'e-mail, pas
  de serveur d'envoi. Aucune vidéo sur le site.
- **D. Bugs** (reproduits 2 fois) : 1. pages Techno, Afro, Shatta, Latino et Rap sans aucune affiche au premier écran du téléphone
  (photo d'ambiance de 300 px en tête, règle du directeur du 08/12) ; 2. titres d'onglet coupés sur un petit mot (« … soirées sur la ·
  Teufy », « … el 13 de febrero de · Teufy »), 6 langues ; 3. lecteurs d'écran : 41 cartes sur 75 lisaient « Ajouter aux favoris :
  DAVID SUN » quand la carte affiche « David Sun » ; 4. pages de soirée retirée : « « Echoes From Morocco » » (guillemets doublés) ;
  5. 306 images d'actus sans largeur ni hauteur (décalage de page 0,045 à 0,063 sur ordinateur) ; 6. outil de revue visuelle :
  faux « grand vide » (cartes pas encore apparues, questions repliées de la FAQ).
- **E. Corrections** : `src/site.mjs` (en-tête des pages de style comme celui des villes : leurs propres affiches, plus de photo
  d'ambiance ; `titrePage` retire le petit mot final après la coupe ; `nomAcc` suit la casse du titre visible ; `nomRetirePropre`
  enlève les guillemets d'un nom déjà cité ; dimensions lues pour l'image source des actus) ; `outils/revue-visuelle.cjs` (cartes
  et questions repliées comptées) ; tests `tests/audit-14-12.test.mjs` (5 tests, en échec avant correction).
- **F. Tests** : `npm test` 1 257 réussis, 0 échec ; tester-site 4 écrans ✓ (version corrigée) ; robustesse ✓ ; liens 0 cassé ;
  SEO 0 bloquant (808 → 502 avertissements) ; revue visuelle 6 → 2 alertes (les 2 restantes : boutons en arabe, fausse alerte
  vérifiée en capture) ; axe-core : 0 vraie violation (les alertes « cible cachée » de /ce-soir/ et d'une fiche de lieu viennent du
  rendu différé des rubriques hors écran : 0 après défilement complet, vérifié 2 fois) ; interactions 47/48 (le seul « KO » : la
  tablette 768 px a la barre de navigation d'ordinateur, pas de bouton menu, comportement voulu). Non exécutés : Firefox, WebKit.
- **G. Performances** (Lighthouse local, sans compression, machine chargée par deux autres contrôles : charge 7 à 11 sur 4 cœurs) :
  1er / 2e passage : mobile accueil 88 / 95, Ce soir 88 / 92, fiche 100 / 99, Techno 98 (après correction), actu 98, Clubs 90 / 90 ; ordinateur 92-100 (écarts dus à la charge de la machine, pas aux corrections) ; LCP ≤ 2,3 s ; CLS ≤ 0,01
  sur les pages mesurées, actus 0,063 → 0,000 sur ordinateur. Le temps de blocage mobile (150 à 480 ms) varie avec la charge.
- **H. SEO** : 2 496 URL dans le sitemap, hreflang 6 langues, 0 problème bloquant ; restent 160 titres de 76 à 90 caractères (limite
  du site : 90) et 300 images d'en-tête des pages artistes sans dimensions (cadre de taille fixe, pas de décalage mesuré).
- **I. Compatibilité** : Chromium seulement (simulations iPhone 13, 390, 768, 1440 px), fr, en, ar, zh. Aucun appareil physique.
- **J. Limites** : Lighthouse en local sur machine chargée (production non mesurée) ; Search Console inaccessible ; formulaires sans
  envoi réel testable ; compétence `claude-site-audit:site-audit` chargée mais ses fichiers de critères et de rapport PDF sont absents
  (PARTIAL : contrôles faits à la main) ; `design:accessibility-review` appliquée (axe-core + clavier), pas de lecteur d'écran réel.
- **K. À améliorer** : soirées sans affiche (26 sur 74 ; /soirees-rap/ et /occitanie/ n'ont aucune affiche à montrer en tête) ;
  temps de blocage mobile de l'accueil, de Ce soir et des Clubs (script principal de 313 Ko) ; `/favicon.ico` absent (404 pour les
  outils qui ne lisent pas la balise icon) ; dimensions des photos d'en-tête des artistes ; test humain du site (5 personnes de 18 à 25 ans).
- **L. Verdict** : 94,6/100 mesuré, objectif 99 non atteint. Le site est fiable (aucune erreur JavaScript sur 639 chargements, 0 lien
  cassé, tous les parcours passent) ; les corrections du jour rendent les vraies affiches visibles en tête des pages de style et
  suppriment le dernier décalage de page mesuré. Les écarts restants sont surtout des affiches manquantes et la mesure de
  performance en production.

---

# Rapport qualité du site Teufy — audit du 12 novembre 2026 (revue complète du design, page par page)

Demande du directeur (captures à l'appui) : textes qui se superposent, cœur mal placé, emojis « qui font IA », soirées
sans image impossibles à distinguer, grand espace blanc à côté de The Purge, fiche « More Than Dream » cassée ; vérifier
chaque page, chaque clic, chaque menu, chaque lien, ajouter ce qui manque, soigner le référencement.

| | |
|---|---|
| Note | **97 / 100** (objectif 99 non atteint, voir limites) |
| Corrigé (passage 1, déjà en ligne) | Cœur des favoris remis dans son coin ; soirée sans visuel = vraie affiche typographique (nom en grand, lieu et logo en petit, couleurs propres à la soirée) au lieu du même logo partout ; plus d'emojis (icônes dessinées) ; noms longs qui ne passent plus sous l'étiquette de date ; lieu très long qui revient à la ligne ; The Purge et More Than Dream réparées ; photos de lieu qui étaient en fait des affiches d'autres soirées écartées (lecture du texte de l'image) |
| Corrigé (ce passage) | Crédit « Photo de la ville » affiché sous une fiche sans photo de ville ; vitrine des partenaires qui dépassait de l'écran sur iPhone (2ᵉ colonne coupée) ; vignettes minuscules de « Dans le même style » (nom coupé en plein mot, déjà écrit à côté) → couleur + logo du lieu ; 2 images servies trop petites sur grand écran (photo de lieu dans les grandes cartes, image d'actu à la une) ; bouton « Voir les lieux fermés » mal aligné ; photos des artistes jamais récupérées (la vérification des comptes épuisait la limite Instagram avant leur tour : ordre inversé, erreurs désormais écrites dans le journal) |
| Ajouté | **Agendas à suivre** : « Les soirées dans ton agenda » (accueil + chaque page de style) — un abonnement calendrier (iPhone/Mac/Outlook, Google Agenda, lien à copier) qui ajoute tout seul chaque nouvelle soirée dans le téléphone avec un rappel 3 h avant ; un agenda Côte d'Azur + un par style (techno, house, afro, shatta, latino, rap). Gratuit, sans compte, sans IA. Rappels la veille et 2 h avant dans « Ajouter au calendrier » |
| Tests | `tester-site` 4 écrans ✓ (tous les scénarios) ; 52 tests unitaires ✓ ; 0 lien cassé (3 559 pages, 687 875 liens, liens d'abonnement compris) ; contrôle des données 0 erreur (400 fiches) ; sécurité 0 faille (5 injections) ; données piégées 0 faille (48 pages) ; SEO 0 problème bloquant |
| Lighthouse (local, mobile simulé, sans compression) | Accueil 92, fiche soirée 99, Ce soir 96, Nice 87–92, Artistes 91 ; accessibilité, bonnes pratiques et SEO : 100 sur les 5 pages ; CLS ≤ 0,015 |
| Limites | Mesures Lighthouse faites en local (la production compresse : notes habituellement plus hautes) ; photos des artistes : arrivent au prochain passage du robot « Lieux » ; aucun appareil physique ; titres un peu longs sur quelques pages en arabe (non bloquant) |

---

# Rapport qualité du site Teufy — audit du 11 novembre 2026 (7ᵉ passage, audit intégral du soir)

Résumé de ce passage (détail des passages précédents de la journée plus bas, toujours valable).

| | |
|---|---|
| Note | **97 / 100** (objectif 99 non atteint) |
| Corrigé | « Voir les lieux fermés » affichait des lieux ouverts ; vide sous la photo des fiches soirée ; panneau « week-end » absent de la page Ce soir ; bandeaux de lieux en paysage de ville → vraie photo du lieu ; cartes seules sur leur rangée (lieux, festivals, partenaires, BDE, activités) ; robot de publication sans IA → carrousel des soirées au lieu de rien |
| Ajouté | Fiches artistes + line-up cliquable ; affiches retrouvées sur l'Instagram des lieux et organisateurs ; « Ta nuit complète » ; « Proposer à mes potes » ; recherche en phrase |
| Tests | Batterie complète (4 écrans) ✓ ; 0 lien cassé (3 175 pages) ; 38 tests unitaires ✓ ; sécurité 0 faille ; robustesse ✓ ; tous les boutons « voir… » vérifiés sur leur contenu réel |
| Production (Lighthouse) | Mobile : accueil 95, Ce soir 93, fiche 99, Nice 98, Clubs & bars 93, Partenaires 100. Ordinateur : 97–100. Accessibilité, bonnes pratiques, SEO : 100 sur 12 mesures |
| Images | Accueil : 83 affiches officielles, 8 photos du lieu, 12 logos du lieu, 50 sans image (31 sur Shotgun/Eventbrite, qui bloquent les robots) |
| Limites | CI WebKit / Firefox non confirmée (runs annulés par les mises à jour successives) ; GitHub Models (secours IA gratuit) répond « OK » sans contenu ; aucun appareil physique |

---

# Rapport qualité du site Teufy — audit du 11 novembre 2026 (6ᵉ passage : vides, ajouts, navigation)

Protocole : `outils/PROMPT-AUDIT.md`. Notes honnêtes : une note n'est donnée que pour ce qui a été mesuré ou testé ;
ce qui n'a pas pu l'être est listé en J. Ce n'est pas une certification indépendante.
Demande du directeur : analyser ce qui manque et ce qu'il faut améliorer (grands espacements, espaces vides…),
ajouter ce qui manque (y compris des fonctionnalités utiles non demandées), puis exécuter l'audit complet.

## A. Note générale

| | Note |
|---|---|
| Rapport précédent (11/11, après-midi) | 97 / 100 |
| Début de cet audit | **95 / 100** : paysages de ville à la place de visuels de soirée, trous dans les rangées de l'agenda (journées à 1–2 soirées, 5 journées concernées rien que sur la page Nice), bloc « Ce soir » vide avec une seule soirée, cartes de lieux tassées, chiffre du menu illisible au survol, « Pros / Teufy » mal placés, contrôle CI 3 navigateurs en échec (miroir Ubuntu) |
| Fin de cet audit | **97 / 100** |
| Objectif | 99 / 100 : **non atteint** (voir K et L) |

## B. Notes par catégorie

| Catégorie | Note | Justification |
|---|---|---|
| Design et cohérence | 9,8 / 10 | Plus de paysage à la place d'une soirée (vignette Teufy + logo du lieu) ; journées courtes en tuile calendrier (grand chiffre) et soirée seule en grand format : 0 rangée trouée (test automatique) ; actus alignées ; cartes de lieux à 3 par rangée. |
| UX et navigation | 9,8 / 10 | Ligne de navigation réservée à « sortir » ; Pros / Teufy dans la barre du haut ; compteurs gris lisibles même survolés ; suggestions quand il y a peu de soirées ce soir ; recherche en phrase. |
| Performances | 9,6 / 10 | Production : ordinateur 97–100 (6 pages) ; mobile 95 accueil, 98 fiche, 97 Nice, 96 actus, 99 partenaires, **91–92 Ce soir** (LCP 3,3 s : délai d'affichage dû à l'apparition animée des cartes). CLS ≤ 0,023 partout. |
| Animations | 9 / 10 | Inchangées ; mouvements réduits respectés. L'apparition des cartes retarde le LCP de Ce soir (choix gardé, voir K). |
| Fonctionnalités | 14,7 / 15 | Nouvelles : « Ta nuit complète » (bars ouverts avant la soirée, filtrés sur l'heure de début ; manger tard / after quand le robot en a trouvé), « Proposer à mes potes » (WhatsApp, message prêt avec lien). Tous les parcours passent. |
| Compatibilité | 9,5 / 10 | CI réparée et relancée : Chromium ✓ (robustesse, sécurité, usage), Firefox usage ✓, WebKit robustesse ✓ ; deux points de test ajustés (voir F). Simulations 390 / 768 / 800 / 1024 / 1440 / 1920 px, arabe. Aucun appareil physique. |
| SEO | 9,9 / 10 | 3 139 pages, 616 030 liens internes, 0 cassé, 0 problème bloquant ; SEO Lighthouse 100 sur 12 mesures. |
| Contenus | 4,9 / 5 | Textes ajoutés en 6 langues (suggestions) ; aucune donnée inventée (horaires sourcés, affiches officielles uniquement). |
| Images et vidéos | 4,9 / 5 | Aucun visuel trompeur ; tuile « week-end » avec les vraies affiches ; image principale annoncée dès l'en-tête (preload). |
| Sécurité et robustesse | 4,8 / 5 | `tester-securite` 0 faille (6 143 fichiers, 5 injections) ; robustesse ✓. Pas d'en-têtes HTTP configurables (GitHub Pages). |
| Accessibilité | 5 / 5 | Lighthouse 100 sur 12 mesures ; tuile date avec `aria-label` du titre d'origine ; cibles ≥ 44 px dans « Ta nuit complète ». |
| Innovation et finitions | 5 / 5 | « Ta nuit complète » et le partage WhatsApp prêt à envoyer, sans compte ni coût. |
| **Total** | **96,9 → 97 / 100** | |

## C. Inventaire des tests

- **Analyse des vides** : 24 pages × 3 écrans (1440, iPad Mini, iPhone 13) par mesure automatique des bandes vides et
  des rangées incomplètes, puis vérification en capture (faux positifs écartés : grands dégradés des vignettes).
- **Parcours** (`tester-site`, 4 écrans) : tous ✓ sur la version précédente ; relancé sur la version finale (voir F).
  Nouveaux tests : 0 journée trouée dans l'agenda (Nice), bouton WhatsApp avec lien de la soirée, compteurs du menu.
- **Menus** : listes Pros / Teufy dans l'écran à 1440, 1024 et 800 px ; absentes de la barre sur mobile (menu plein écran).
- **Lighthouse production** : 12 mesures + 2 mesures de contrôle de Ce soir.

## D. Bugs trouvés pendant cet audit (corrigés)

| Bug | Gravité | Conséquence |
|---|---|---|
| Photo de paysage de la ville à la place d'une soirée sans affiche | Haute | Image trompeuse, dessert Teufy |
| Rangées trouées dans l'agenda (journées à 1–2 soirées) | Moyenne | Grands vides sur ordinateur |
| Bloc « Ce soir » vide avec une seule soirée | Moyenne | Page qui paraît vide |
| « Ta nuit complète » : bar fermé à 17h30 proposé avant une soirée de 20h (1ʳᵉ version) | Moyenne | Conseil faux — corrigé avant la mise en ligne |
| Chiffre du menu invisible sur l'élément survolé / sélectionné | Faible | Information perdue |
| Cartes de lieux à 4 par rangée, texte tassé | Faible | Lisibilité |
| Pros / Teufy mal placés sur ordinateur | Faible | Navigation confuse |
| CI : miroir Ubuntu d'Azure injoignable, verrou apt entre deux essais | Moyenne (outil) | Pas de test Safari / Firefox |

## E. Corrections (fichiers)

`src/site.mjs` (vignette sans paysage, « Ta nuit complète », bouton WhatsApp, compteurs du menu, Pros / Teufy dans la
barre du haut, preload de l'image principale), `site/app.js` (journées courtes en tuile calendrier, soirée seule en grand
format, suggestions « ce soir », pastilles), `site/style.css`, `src/site-langues.mjs` (textes en 6 langues),
`outils/tester-site.cjs`, `outils/tester-robustesse.cjs`, `.github/workflows/teufy-qualite.yml`.

## F. Résultats des tests

| Test | Local | GitHub (CI) | Production |
|---|---|---|---|
| Liens + SEO + balises | ✓ 0 cassé | statique ✓ | ✓ |
| Tests unitaires | ✓ 37 / 37 | — | — |
| Sécurité | ✓ 0 faille | Chromium ✓ | — |
| Robustesse | ✓ | Chromium ✓, WebKit ✓, Firefox : images interrompues revérifiées (relancé) | — |
| Usage (4 écrans) | ✓ (version précédente) ; version finale relancée | Chromium ✓, Firefox ✓ ; WebKit : « Voir plus » vérifié trop tôt et fonds de carte externes, tests ajustés (relancé) | Lighthouse 12 mesures ✓ |

## G. Performances (Lighthouse, production teufyparty.com)

| Page | Mobile | Ordinateur |
|---|---|---|
| Accueil | 95 (TBT 206 ms) | 100 |
| Ce soir | 91–92 (LCP 3,3 s) | 100 |
| Fiche soirée | 98 | 97 |
| Nice | 97 | 100 |
| Actus | 96 | 100 |
| Partenaires | 99 | 100 |

Accessibilité, bonnes pratiques et SEO : 100 sur les 12 mesures. Mesures faites machine au repos. Pas de données de
visiteurs réels (Core Web Vitals terrain indisponibles sans mesure d'audience).

## H. SEO

Sitemap, hreflang 6 langues, données structurées (Event, FAQPage), robots, titres uniques, balises équilibrées ;
aucune URL modifiée par ce passage.

## I. Compatibilité réellement testée

Simulations iPhone 13, iPad Mini, 800 / 1024 / 1440 / 1920 px, arabe ; Chromium local ; Chromium, Firefox, WebKit via la
CI. **Aucun appareil physique.** Le moteur WebKit n'a pas pu être installé localement (serveur de téléchargement bloqué).

## J. Limites

- « Après : manger tard / after » ne s'affiche que lorsque le robot a trouvé des lieux avec horaires sourcés (recherche
  hebdomadaire) ; aujourd'hui seule la partie « Avant » est visible.
- Transports autour du Green Musik : service OpenStreetMap injoignable depuis GitHub pour l'instant.
- Formulaires sans serveur : réception réelle non testée ; paiement réel non testé.
- Search Console, mesure d'audience : à brancher par le directeur.

## K. Améliorations restantes pour viser 99

1. Ce soir mobile : LCP 3,3 s — faire apparaître sans animation les cartes visibles dès l'arrivée.
2. Confirmer la série CI complète WebKit / Firefox ; test sur un vrai iPhone.
3. Traductions IA des nouveaux textes (FAQ, offres) au prochain passage.

## L. Verdict

**97 / 100, objectif de 99 non atteint.** Les vides signalés sont corrigés et un test empêche leur retour ; aucun
visuel trompeur ; deux fonctionnalités utiles ajoutées (« Ta nuit complète », « Proposer à mes potes ») ; navigation
clarifiée. Accessibilité, bonnes pratiques et SEO à 100 ; ordinateur 97–100 ; mobile 91–99. Restent : le LCP mobile de
Ce soir, la confirmation WebKit / Firefox et un appareil physique.
