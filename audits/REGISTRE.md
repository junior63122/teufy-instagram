# Registre maître du projet Teufy

> Tenu par la veille hebdomadaire (`outils/PROMPT-VEILLE-HEBDO.md`). Jamais de valeur de secret ici : seulement leur nom
> et leur emplacement. « Vérifié le » = date du dernier contrôle réel ; « non vérifié » si le contrôle n'a pas pu être fait.
> Créé le 20/11/2026. Mis à jour le 23/11/2026 (veille hebdomadaire S48), le 14/12/2026 (contrôle complet, section 3), le 21/12/2026 (contrôle complet) et le 28/12/2026 (veille hebdomadaire).

## 1. Site teufyparty.com

| Élément | Emplacement | Rôle | Vérifié le | État |
|---|---|---|---|---|
| Générateur du site | `src/site.mjs`, `src/site-contenus.mjs`, `src/site-langues.mjs` | pages statiques en 6 langues (fr, en, it, es, zh, ar) | 23/11/2026 | SUCCESS_VERIFIED (construction locale : 3 024 pages, 108 soirées) |
| Pages publiques | racine du dépôt (environ 3 240 `index.html`) : accueil, `ce-soir/`, `soiree/<id>/`, `soirees-<ville\|style>/`, `clubs-bars/<lieu>/`, `actus/`, `festivals/`, `manger-tard/`, `after/`, `dates/`, `restaurants/`, `activites/`, `artistes/`, `avantages/`, `bien-sortir/`, `mises-a-jour/`, `partenaires/`, `ambassadeurs/`, `bde/`, `faq/`, `a-propos/`, `occitanie/`, `france/`, pages légales | agenda et guide | 23/11/2026 | SUCCESS_VERIFIED (0 lien cassé sur 610 164, tester-site 4 écrans) |
| Page cachée | `tiktok/` (chiffrée, code `TIKTOK_CODE`) | planning TikTok du directeur | 23/11/2026 | SUCCESS_VERIFIED (code exigé, noindex) |
| Tableau de bord (nouveau 21/11) | `pilotage/` (`src/pilotage.mjs`, chiffré, même code) | robots, plannings Instagram et TikTok, chiffres, alertes | 23/11/2026 | SUCCESS_VERIFIED (noindex, contenu chiffré, aucune faille tester-securite) |
| Mesure des visites (nouveau 22/11) | `site/app.js` → GoatCounter (sans cookie) | pages vues, provenance, clics Billets | 23/11/2026 | PARTIAL_SUCCESS (pixel en place ; relevé des chiffres bloqué : secret `GOATCOUNTER_TOKEN` absent) |
| Page d'erreur | `404.html` | page introuvable | 20/11/2026 | SUCCESS_VERIFIED (21 clients simulés égarés retrouvent l'accueil) |
| Script et styles | `site/app.js` → `app.min.js`, `site/style.css` → `style.min.css` | interactions (filtres, recherche, favoris, partage) | 20/11/2026 | voir rapport |
| Index de recherche | `site/recherche.json` | « autres résultats » | 20/11/2026 | corrigé (introuvable hors du français jusqu'au 20/11) |
| Formulaires | « Propose ton avantage », « Signaler une adresse », contact pro | préparent un message Instagram (ig.me) ou e-mail : **aucun serveur, aucune donnée stockée par Teufy** | 20/11/2026 | UNKNOWN pour la réception réelle (ouvre l'application du visiteur, non testable sans envoi réel) |
| Hébergement | GitHub Pages (workflow `teufy-pages.yml`), domaine `CNAME` = teufyparty.com | mise en ligne | non vérifié | UNKNOWN (date d'expiration du domaine et du certificat : à relever chez le registrar) |
| Service worker | `sw.js` | cache hors ligne | 20/11/2026 | à surveiller (peut montrer une ancienne version quelques minutes) |

## 2. Robots (GitHub Actions)

| Robot | Fichier | Déclenchement | Rôle | IA | Vérifié le | État |
|---|---|---|---|---|---|---|
| Instagram automatique | `.github/workflows/teufy-instagram.yml` | chaque heure de 15 h à 22 h UTC (déclencheur externe + horaire) | posts, reels, stories, auto-contrôle | Groq (Gemini en pause jusqu'au 01/12) | 23/11/2026 | 9 à 10 passages par jour du 16 au 22/11 ; 12 passages en échec du 16 au 21/11, 0 le 22/11 ; un test en échec ne bloque plus la publication (21/11) ; **planning sans post le dimanche corrigé le 23/11** |
| Veille et publication réactive | `teufy-veille.yml` | toutes les 30 min (déclencheur externe), pause 2 h-8 h | actus, reconstruction du site, API billetteries | Groq + Tavily | 23/11/2026 | SUCCESS_VERIFIED (24 passages réussis sur 25 en 20 h, 1 en cours) |
| Lieux (images, carte, transports) | `teufy-site.yml` | 4 h 37, 12 h 37, 16 h 37 UTC | photos, carte, OpenStreetMap | aucune | 20/11/2026 | SUCCESS_VERIFIED (passage complet de 15 h 27, enregistré) |
| Veille technique | `teufy-veille-technique.yml` | 5 h 17 UTC | versions, modèles, billetteries, infos manquantes | aucune (liste des modèles seulement) | 23/11/2026 | SUCCESS_VERIFIED le 23/11 à 8 h 41 (relancé par la veille) après un échec à 7 h 11 (fichier absent, corrigé) ; Drive, agendas, visites, sauvegarde du jour |
| Mise en ligne | `teufy-pages.yml` | après les robots | GitHub Pages | aucune | 23/11/2026 | SUCCESS_VERIFIED (58 mises en ligne réussies sur 58 en 20 h) |
| Contrôle qualité du site | `teufy-qualite.yml` | à la main / à chaque modification | Playwright 3 navigateurs | aucune | 21/12/2026 | voir `audits/2026-12-21.md` (CI du commit de fusion) |
| Prospection | `teufy-prospection.yml` | 8 h 20 UTC du lundi au vendredi | partenaires | Groq | non vérifié | UNKNOWN |
| Paiements | `teufy-paiements.yml` | toutes les heures | suivi des paiements | Groq | 23/11/2026 | SUCCESS_VERIFIED (3 passages réussis sur 3 en 20 h) |
| Studio, test IA | `teufy-studio.yml`, `teufy-test-ia.yml` | à la main | décors, essais | selon exception | — | — |

## 3. Tâches programmées de Claude

Depuis le 14/12/2026 (économie des crédits) : veille technique, soirées et contrôle des publications les lundi, mercredi et
vendredi à 7 h 47 (toute la période depuis le passage précédent) ; chiffres, concurrents et planning le vendredi à 11 h 13 ;
réel du samedi le jeudi à 14 h 37 ; audit complet (veille, audit intégral, contrôle terrain, 10 000 parcours) le 8 du mois
à 10 h 41. Désactivées le 14/12 : veille hebdomadaire du lundi, contrôle terrain (mer/sam), contrôle quotidien des publications.

**Contrôle du 14/12/2026** (`audits/2026-12-14.md`) : domaine teufyparty.com valable jusqu'au 08/06/2027 (SUCCESS_VERIFIED) ;
certificat SSL UNKNOWN (proxy) ; 23 sauvegardes, restauration locale testée le 14/12 (SUCCESS_VERIFIED) ; robot Instagram :
passages réels seulement de 15 h 07 à 22 h 07 UTC (déclencheur externe), l'horaire GitHub ne donne qu'un passage par jour :
le comité « 6 h avant » ne peut pas fonctionner tant que le déclencheur externe ne couvre pas 9 h–14 h UTC (FAILED, action du directeur).

## 4. Connecteurs et API tiers

| Service | Usage | Secret (nom seulement) | Limites connues | État |
|---|---|---|---|---|
| Meta Graph API (Instagram) | publication, lecture, Business Discovery | `IG_ACCESS_TOKEN`, `IG_USER_ID` (et alias) | 200 appels / heure ; version utilisée v21.0 (retirée le 21/01/2027, Meta en v27.0) | jeton : date d'expiration **non relevée** (UNKNOWN) ; migration de version prévue le 24/11 |
| Groq | IA gratuite (textes, JSON, lecture d'affiches) | `GROQ_API_KEY` | limites par minute (429 fréquents) ; Llama 4 retirés, lecture d'images par `qwen/qwen3.8-27b` (branché le 23/11) ; plus de recherche web (remplacée par Tavily) | actif |
| Tavily | recherche web gratuite | `TAVILY_API_KEY` | 1 000 recherches / mois, plafond Teufy 30 / jour | SUCCESS_VERIFIED (30 recherches le 23/11, 67 ce mois) |
| Eventbrite (API officielle, 22/11) | soirées des organisateurs | `EVENTBRITE_TOKEN` | jeton privé | SUCCESS_VERIFIED (28 soirées le 23/11) |
| Ticketmaster Discovery (22/11) | concerts et soirées | `TICKETMASTER_KEY` | 5 000 appels / jour | BLOCKED (secret à ajouter par le directeur) |
| DATAtourisme (data.gouv, 22/11) | agendas des offices de tourisme | aucun | export quotidien compressé | PARTIAL_SUCCESS (69 771 événements lus, 0 gardé ; lecture des dates corrigée le 23/11, à revérifier le 24/11) |
| OpenAgenda (22/11) | agendas officiels des villes | `OPENAGENDA_KEY` | clé gratuite | BLOCKED (secret à ajouter) |
| GoatCounter (22/11) | visites du site, sans cookie | `GOATCOUNTER_TOKEN` (lecture des chiffres) | gratuit | PARTIAL_SUCCESS (mesure en place, lecture bloquée sans secret) |
| Google Drive (dossiers publics du directeur, 22/11) | vidéos de soirée et musiques des montages TikTok | aucun | dossiers publics | SUCCESS_VERIFIED (40 vidéos analysées le 23/11) ; sauvegarde privée des vidéos : espace à choisir par le directeur |
| Google Gemini | IA (en pause) | `GEMINI_API_KEY` | pause jusqu'au 01/12/2026 | BLOCKED volontaire |
| Anthropic (Claude) | IA payante (désactivée pour les tâches fréquentes) | `ANTHROPIC_API_KEY` | budget en euros | — |
| ElevenLabs | voix des vidéos | `ELEVENLABS_API_KEY` (et alias) | abonnement Riviera | non vérifié |
| Brevo | e-mails de prospection | `BREVO_API_KEY` | — | non vérifié |
| Stripe | paiements | `STRIPE_*` | — | non vérifié |
| Pexels, Pixabay | photos de secours | `PEXELS_API_KEY`, `PIXABAY_API_KEY` | — | secrets vides dans les journaux |
| OpenStreetMap, Overpass, Nominatim, Geofabrik | carte, horaires, lieux | aucun | Geofabrik injoignable une fois le 20/11 | réessai ajouté |
| Billetteries | Eventbrite, DICE, Allevents, Xceed, Shotgun, Bizouk | aucun | anti-robots (Shotgun 429) | relevé quotidien par la veille technique |

## 5. Domaine, comptes, sauvegardes

- Domaine teufyparty.com, DNS, certificat : géré hors du dépôt — dates d'expiration **à fournir par le directeur** (UNKNOWN ; le certificat n'est pas lisible depuis l'environnement de la veille le 23/11).
- Comptes critiques (GitHub, Meta, registrar, e-mail) et double authentification : **non vérifiable d'ici** (UNKNOWN).
- Sauvegarde : historique Git complet + sauvegarde quotidienne `sauvegarde-AAAA-MM-JJ` (gardée 90 jours, créée par le robot
  « Veille technique ») ; remise en ligne d'une sauvegarde : `outils/RESTAURER.md` (workflow « Mise en ligne du site », champ
  « sauvegarde », ou gel par `contenus/gel-site.txt`). Test de restauration : à faire une fois par mois (veille hebdomadaire). Au 23/11 : tags `sauvegarde-2026-11-22` et `sauvegarde-2026-11-23` présents ; aucun test de restauration réel fait (à faire avant le 20/12).
- Surveillance : auto-contrôle horaire des publications, contrôle quotidien et veille quotidienne par Claude, veille technique.

## Contrôle du 08/12/2026 (veille hebdomadaire S50, en retard d'un jour)

Rapport : `audits/2026-12-08.md`. Sécurité : 42 alertes CSP sur les pages de redirection, corrigées dans le générateur
(PENDING_VERIFICATION en ligne). Données piégées, npm audit, clés, workflows : SUCCESS_VERIFIED. `npm test` : 249 réussis.
10 000 clients **simulés** (robots, pas des humains) : 9 904 aboutis, 8 818 sans souci ; recherche avec fautes et pseudos
d'actus corrigés (v1.22.03). Compétences d'audit externes non lancées (BLOCKED). Accès à la source de vérité : BLOCKED
(autorisation du directeur nécessaire).

## Contrôle du 21/12/2026 (veille hebdomadaire, partie 1)

Rapport : `audits/parties-2026-12-21-veille.md`.
- Domaine teufyparty.com : expire le 08/06/2027 (RDAP, SUCCESS_VERIFIED). Certificat Let's Encrypt valable jusqu'au 07/02/2027
  (lu à travers le proxy, SUCCESS_VERIFIED ; renouvellement automatique par GitHub Pages).
- Sauvegardes : ce sont des **étiquettes** Git `sauvegarde-AAAA-MM-JJ` (30 au 21/12, de 2026-11-22 à 2026-12-21). Restauration
  locale de celle du 20/12 testée le 21/12 (SUCCESS_VERIFIED). Gel en ligne jamais essayé.
- Nouvelle page : `agenda/` (et ses 5 langues), agenda complet depuis le 20/12 ; l'accueil ne montre plus que 60 soirées.
- Robot Instagram : passages de 9 h à 22 h UTC (lancé par la veille de 9 h à 14 h) ; 102 passages du 14 au 21/12, 21 en échec.
- Outil `outils/revue-visuelle.cjs` : cassé du 14 au 21/12 (erreur de syntaxe), réparé ; tous les scripts de `src/` et `outils/`
  sont maintenant vérifiés par `tests/outils-syntaxe.test.mjs`.
- API Instagram : v26.0 utilisée, v27.0 sortie ; repli v21.0 valable jusqu'au 21/01/2027. Node 22 utilisé (LTS 26).
- Jeton Instagram, permissions Meta, double authentification : toujours UNKNOWN (pas d'accès).

## Contrôle complet du 21/12/2026 (4 parties fusionnées, interrompu puis repris le jour même)

Rapport : `audits/2026-12-21.md` (parties : `audits/parties-2026-12-21-{veille,audit,parcours,donnees}.md`). Version **2.11.02**.
- Après fusion sur `main` : `npm test` 1 444 tests, 0 échec ; reconstruction sans IA, liens (644 146, 0 cassé), SEO, contrôle des
  données, données piégées, tester-site, robustesse et sécurité : SUCCESS_VERIFIED en local.
- 10 000 parcours **simulés** joués sur 10 000 (pas des humains) : 9 833 aboutis.
- Corrigé à la fusion : le nom du club (mot présent dans le nom de deux autres soirées du lieu) n'est plus pris pour une autre soirée
  (`texteAutreSoiree`).
- Contrôle complet désormais **un lundi sur deux** (directeur, 21/12/2026) : prochains le 04/01 et le 18/01/2027.
- Toujours UNKNOWN : jeton Instagram, permissions Meta, double authentification, Search Console ; Lighthouse BLOCKED.

## Veille hebdomadaire du 28/12/2026

Rapport : `audits/2026-12-28-veille.md`. Version **2.12.12** (« Affiches du Nouvel an »). Captures : `audits/captures-2026-12-28/`.
- Certificat Let's Encrypt renouvelé le 25/12/2026, valable jusqu'au 25/03/2027 (SUCCESS_VERIFIED) ; domaine jusqu'au 08/06/2027 (RDAP).
- Sauvegardes : 30 étiquettes `sauvegarde-*`, dernière le 27/12 (SUCCESS_VERIFIED).
- Robot Instagram : 122 passages du 21 au 28/12 (96 réussis, 18 en échec, 8 annulés) ; un post par jour du 21 au 26/12, **aucun le
  27/12** (boucle d'urgence du comité, 36 présentations du même post refusé). Réparé le 28/12 : mémoire des refus du jour
  (`refusDuJour`, archives `equipe/comites/`), retrait sans IA des phrases refusées (`retirerPhrasesVisees`), aucun post identique
  représenté (`empreintePost`) ; test `tests/urgence-2812.test.mjs`. Premier vrai passage : PENDING_VERIFICATION.
- IA : plafond mensuel Claude atteint le 27/12 (2 501 / 2 500 appels, 27,36 € sur le mois) ; non modifié, décision du directeur.
  Jusqu'au 01/01, le comité ne tient que sur Groq et Gemini.
- Outil `outils/revue-visuelle.cjs` : navigateur en fr-FR (fausses alertes du bandeau de langue anglais) ; test `tests/veille-2812.test.mjs`.
- Page `nouvel-an/` : rangée d'affiches en tête, feuille critique du modèle « ce-soir » (`src/css-critique.mjs`).
- Toujours UNKNOWN : jeton Instagram, permissions Meta, double authentification, Search Console ; Lighthouse BLOCKED.

## Contrôle terrain du 30/12/2026

Rapport : `audits/terrain-2026-12-30.md`. Commits `d58537bcc0a` (corrections) et `087718d5795` (fusion sur `main`).
- 2 053 scénarios **simulés** (6 testeurs, Chromium seulement), 43 défauts retenus ; 23 corrections (Keen V au Zénith de Toulon
  et Bal Pop' à Toulon inventés, feu d'artifice de Saint-Tropez annulé, Studio 87 suspendu, doublons Aztek et So Floyd, clic sur
  l'affiche, saut au Retour, `aria-expanded` du menu…) ; nouveaux contrôles : fiche sans source, code postal hors zone, page annulée.
- `npm test` 1 672 réussis, 0 échec ; liens 747 010, 0 cassé ; sécurité, robustesse, SEO : SUCCESS_VERIFIED en local.
- Menu du téléphone : SUCCESS_VERIFIED. /soirees-etudiantes/ : 1 soirée.
- Restants : CLS 0,35 à 0,38 à 2 h (/soirees-nice/, /soirees-cannes/) ; budget JS épuisé (32 octets sous le plafond de app.min.js) ;
  statuts des lieux (Naya, Jimmy'z, P'tit Creux d'Azur) ; F-07, Sky Bar, NAO, Le Village, K-Net, Corsic'Havana : PENDING_VERIFICATION.
- Toujours UNKNOWN : jeton Instagram, permissions Meta, double authentification, Search Console ; Lighthouse BLOCKED.

### Suites du contrôle terrain du 30/12/2026
Rapport : `audits/terrain-2026-12-30.md` §7. Version 2.13.04.
- CLS à 2 h sur /soirees-nice/ et /soirees-cannes/ : 0,33 à 0,70 rejoué, 0,000 à 0,009 après `SCRIPT_CS` : SUCCESS_VERIFIED (local, T30-07).
- app.min.js : 316 655 / 316 900 octets (245 de marge, aucun plafond relevé) : SUCCESS_VERIFIED.
- Menu Quand vide, Arkitek « percussions live », story « à minuit », favori de fiche, Naya au Nouvel An, Jimmy'z dans Afters :
  SUCCESS_VERIFIED (tests `tests/terrain-3012-suites.test.mjs`). « Bonjour Teufy ! » traduit : SUCCESS_VERIFIED en test,
  PENDING_VERIFICATION en ligne (prochaine reconstruction). Port Hercule : écarté (DJ sets selon la source). « Ce soir » à 2 h sans
  issue : UNKNOWN (non reproduit).
- Sky Bar (byblos.com) et NAŌ (office de tourisme) : saisons relues, SUCCESS_VERIFIED. Up Town, Down Town, Le Village, DJ K-Net,
  Corsic'Havana : PENDING_VERIFICATION (sources illisibles ou absentes, rien contourné).
- `npm test` 1 681 réussis, 0 échec ; `tester-site.cjs` : tous les scénarios passent.
