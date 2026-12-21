# Contrôle complet du 21/12/2026 — partie 2 : audit intégral du site

Branche `controle-2112-audit` (non poussée, non fusionnée). Protocole `outils/PROMPT-AUDIT.md` + `.claude/commands/audit.md`.
Copie du site reconstruite sans IA (`TEUFY_IA_MANUEL=1`, clés vides), servie en local sur le port 8772. Aucune publication
Instagram, aucun workflow lancé, aucune clé IA. Pages et données reconstruites annulées (jamais committées). Rapport A à L :
`outils/RAPPORT-QUALITE.md` (en tête).

## Reprise

La partie avait été interrompue avec des corrections non committées dans le worktree (aucun commit sur la branche). Examinées
fichier par fichier : gardées `src/site.mjs`, `tests/audit-21-12.test.mjs`, `favicon.ico`, `outils/revue-visuelle.cjs`,
`equipe/questions.json` ; annulés les 3 497 fichiers réécrits par la reconstruction (pages, `site/ics`, `site/affiches`,
`sitemap.xml`, `contenus/*.json`, `evenements-occitanie.json`). Le `sitemap.xml` réécrit contenait une soirée piégée
(`piege-alert-…`) laissée par un test de données piégées antérieur : annulé ; après la nouvelle reconstruction, 0 occurrence.

## États

| Point | État | Preuve |
|---|---|---|
| Reconstruction locale sans IA | SUCCESS_VERIFIED | 108 soirées, 73 avec affiche, 72 actus, 3 162 pages en 6 langues, sortie 0 |
| Liens internes | SUCCESS_VERIFIED | `verifier-liens.mjs` : 625 042 liens, 0 cassé |
| SEO | SUCCESS_VERIFIED | `audit-seo.mjs` : 0 bloquant, 324 avertissements (502 le 14/12) ; description zh de 22 car. corrigée + test |
| Robustesse (données piégées) | SUCCESS_VERIFIED | `tester-robustesse.cjs` : « Le site résiste à tous les scénarios piégés » |
| Scénarios de bout en bout + budget de poids | SUCCESS_VERIFIED | `tester-site.cjs` : « Tous les scénarios passent », sortie 0 |
| Sécurité | SUCCESS_VERIFIED | `tester-securite.cjs` : 15 999 fichiers, 8 268 pages, 5 injections, aucune faille |
| Revue visuelle | PARTIAL_SUCCESS | 72 captures ; 3 alertes : /ce-week-end/ téléphone (vraie, proposition au comité) ; /soirees-etudiantes/ ×2 (page sans aucune soirée : rien à montrer, message « aucune soirée annoncée » présent) |
| Budgets de poids | SUCCESS_VERIFIED | app.min.js 313 959 / 319 736 o ; style.css 281 585 / 287 194 o ; accueil fixe 111 770 / 113 864 o, total 270 392 / 360 000 o ; marge ≈ 2 %, pas d'allègement nécessaire |
| Lighthouse | BLOCKED | outil absent de la copie ; charge machine 10-12 sur 4 cœurs |
| axe-core (accessibilité) | PENDING_VERIFICATION | non relancé aujourd'hui ; note reprise du 14/12 |
| Firefox, WebKit, appareils réels | UNKNOWN | non disponibles en local |
| `npm test` | SUCCESS_VERIFIED | 1 413 tests : 1 412 réussis, 0 échec, 1 sauté (rsync absent) |

## Corrections (toutes avec test)

1. `outils/revue-visuelle.cjs` : erreur de syntaxe depuis la fusion du 14/12 (outil impossible à lancer). Test : tous les scripts de
   `outils/` et `src/` passent `node --check`.
2. Pages de sélection vides : « 0 soirée à venir. » retiré de l'en-tête et de la description (`introAgenda`, `pageSelection`).
3. Photo d'en-tête des pages artistes : largeur et hauteur du fichier (cadre fixé par la feuille de style, rien ne bouge).
4. `/favicon.ico` (16 et 32 px, 7,3 Ko) : plus de 404.
5. Descriptions Presse et Contact allongées dans les 6 langues, sans chiffre.
6. `descriptionActu` : sous 50 caractères, la phrase suivante de l'actu est ajoutée (jamais le titre).
7. Deux tests en échec après reconstruction, réparés sans les affaiblir : forme du code de la revue visuelle rétablie ; fiche « The Glow »
   (soirée passée, retirée des données par la reconstruction) copiée dans le test, même assertion.

Tests : `tests/audit-21-12.test.mjs` (6 tests), `tests/panel7-donnees.test.mjs`.

## Proposition (non mise en ligne)

/ce-week-end/ sur téléphone : aucune affiche au premier écran (la 1re carte, « La Sauvagerie de Noël », a une photo ; aucune soirée du
vendredi 25/12 n'a d'affiche). Maquette dans `out/avant-apres-2026-12-21/` (non committée) : `ce-week-end-telephone-avant.jpg`,
`ce-week-end-telephone-apres-maquette.jpg` (rangée de 3 vraies affiches du week-end sous l'en-tête, repousse la 1re soirée d'environ
450 px), `reference-soirees-nice-telephone.jpg`. Question au comité (personnages simulés) : `equipe/questions.json`,
`ce-week-end-affiches-en-tete`. Grosse modification visible : captures à montrer au directeur avant toute mise en ligne.

## Notes (sur 100, non gonflées)

94,4 au début → 94,6 à la fin. Détail par catégorie dans `outils/RAPPORT-QUALITE.md` (B). Performances (9,3) et accessibilité (4,9)
non remesurées aujourd'hui. Aucun test humain ni designer n'a validé le site.
