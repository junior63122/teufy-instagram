# Rapport qualité du site Teufy — audit du 30 novembre 2026 (semaine ISO 49)

Détail complet : `audits/2026-11-30.md` (partie B). Notes mesurées aujourd'hui ; pas une certification indépendante.

- **A. Note générale** : **90,7 / 100** en ligne (corrections sur branches, non fusionnées) ; environ 92,5 une fois fusionnées (estimation). 94,2 le 23/11 : écart dû à la sécurité (nouvelle revue) et à une mesure plus stricte des performances, pas à une régression (sauvegarde du 23/11 remesurée : mêmes chiffres).
- **B. Notes** : design 9,5/10 ; UX 9,4/10 ; performances 8,0/10 ; animations 9/10 ; fonctionnalités 14,2/15 ; compatibilité 9,3/10 ; SEO 9/10 ; contenus 4,4/5 ; médias 4,4/5 ; sécurité 4,3/5 ; accessibilité 4,6/5 ; innovation 4,6/5.
- **C. Inventaire** : 2 655 pages, 528 078 liens internes, 7 704 fichiers contrôlés, 124 fiches soirée, 10 000 parcours simulés (robots, pas des humains), 13 scénarios, 4 écrans.
- **D. Bugs** : actus injectables par une page piégée ; post de veille pouvant taguer un compte non vérifié ; rapports internes publics ; vidéos Drive ouvertes par lien ; bandeau qui défile sans pause ; Nouvel an non relié ; traductions manquantes ; pages saisonnières vides indexées.
- **E. Corrections** : 8 branches `veille/2026-11-30-…` (non fusionnées, en attente d'accord) ; sur `main` : « société privée monégasque » (1.20.07).
- **F. Tests** : 198 à 200 tests verts ; tester-site, robustesse, sécurité, données, scénarios, liens, SEO verts. Non exécutés : Firefox et WebKit en local, lecteurs d'écran.
- **G. Performances** (local, sans compression, mobile / ordinateur) : accueil 70 / 98 ; Ce soir 56 / 93 ; Nice 80 / 99 ; fiche 88 / 99 ; Actus 81 / 99 ; Manger tard 82 / 99 ; CLS ≤ 0,026.
- **H. SEO** : 2 652 URL, hreflang réciproques, 0 orpheline, JSON-LD sans erreur ; à faire : traductions, pages vides, `performer`, `lastmod`.
- **I. Compatibilité** : Chromium (iPhone 13, Pixel, tablette, ordinateur 1350-1440 px, 320 px). Aucun appareil physique.
- **J. Limites** : production non mesurée ; Search Console et tableaux de bord inaccessibles ; aucun test humain.
- **K. À améliorer** : LCP mobile de Ce soir (sprite d'icônes) ; traductions ; photos Monaco et Antibes ; prix contredits ; liens externes en https seulement.
- **L. Verdict** : 90,7 / 100 mesuré, objectif 99 non atteint ; 1 cycle complet d'amélioration fait (2 pour l'accessibilité).

---

# Rapport qualité du site Teufy — audit du 23 novembre 2026 (veille hebdomadaire, semaine ISO 48)

Détail complet : `audits/2026-11-23.md`. Notes honnêtes, mesurées aujourd'hui ; ce n'est pas une certification indépendante.

- **A. Note générale** : 93,6 au début, **94,2 / 100** à la fin (objectif 99 non atteint). Grille plus sévère que le 12/11 (97) : soirées sans affiche et Lighthouse local comptés.
- **B. Notes** : design 9,6/10 ; UX 9,6/10 ; performances 9,4/10 ; animations 9/10 ; fonctionnalités 14,4/15 ; compatibilité 9,3/10 ; SEO 9,5/10 ; contenus 4,6/5 ; médias 4,5/5 ; sécurité 4,9/5 ; accessibilité 4,8/5 ; innovation 4,6/5.
- **C. Inventaire** : 3 027 pages, 610 164 liens internes, 62 551 liens externes (non visités), 37 541 images, 2 988 blocs JSON-LD, 177 fiches soirée, 252 boutons « Itinéraire » vérifiés, 7 428 fichiers passés au contrôle de sécurité.
- **D. Bugs** : texte des lieux fermés illisible (contraste 2,1:1) ; décalage de page sur ordinateur (CLS 0,124 Ce soir, 0,093 Manger tard) ; 12 pages h1 → h3 ; agendas DATAtourisme sans soirée gardée.
- **E. Corrections** : `site/style.css` (seule l'image des lieux fermés est atténuée) ; `src/site.mjs` (police du texte préchargée, titres h2 sur Avantages et Manger tard) ; `src/agendas.mjs` (dates).
- **F. Tests** : 158 tests unitaires verts ; tester-site 4 écrans ✓ ; robustesse ✓ (seule sur la machine) ; sécurité 0 faille ; données piégées 0 faille ; liens 0 cassé ; contrôle des données 0 erreur ; audit SEO 0 bloquant. Non exécutés : CI Firefox et WebKit, tests clavier.
- **G. Performances** (local, sans compression) : mobile accueil 95, Ce soir 88-94, Nice 98, Clubs 98, Actus 91-92, Manger tard 95 ; ordinateur 100 partout ; CLS ≤ 0,023 après correction.
- **H. SEO** : 3 024 URL dans le sitemap, 0 problème bloquant ; restent 396 images sans dimensions déclarées et 13 titres longs (arabe).
- **I. Compatibilité** : Chromium, iPhone, Pixel 7, tablette, ordinateur 1350-1440 px (simulés). Aucun appareil physique.
- **J. Limites** : production non mesurée (Lighthouse en local) ; Search Console inaccessible ; formulaires non testables en réel ; captures de référence absentes.
- **K. À améliorer** : LCP mobile de Ce soir et Actus (au-dessus de 2,5 s) ; affiches manquantes (24 soirées) ; dimensions des images d'actus.
- **L. Verdict** : site fiable et sûr, 94/100 mesuré ; les écarts restants sont surtout des contenus manquants (affiches, heures, prix) et le LCP mobile de deux pages.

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
