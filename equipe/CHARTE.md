# Équipe marketing de Teufy : charte

Créée le 10/12/2026 à la demande du directeur : « chaque post doit être critiqué par une équipe complète de marketing avant chaque
publication, pareil pour la programmation des posts ; chaque chose devra être validée par mes responsables ; tu as le droit
d'embaucher, de licencier ou de suspendre ; crée des récompenses et des pénalités ».

**Ce que c'est, honnêtement.** Les membres sont des personnages fictifs, joués par l'IA gratuite du robot (Groq d'abord). Leurs
avis sont simulés : ils ne remplacent ni un test avec de vrais jeunes de 18 à 25 ans, ni l'avis d'un vrai designer. Ils servent
de garde-fou systématique et de contradicteurs. Ils ne sont jamais présentés comme de vraies personnes en dehors de cette équipe.

## Organisation (176 personnes à la création)

| Pôle | Effectif | Rôle |
|---|---|---|
| Direction | 6 | Direction marketing (valide ou refuse chaque post et le planning), Direction de la communication (ton, image, relations avec les organisateurs), Rédaction en chef (aucune fausse information), Direction artistique (DA du flux), Responsable des données (résultats), Direction des ressources humaines |
| Experts digitaux | 40 | Instagram, TikTok, algorithmes, stories, contenus courts, croissance |
| Experts marketing | 20 | Acquisition, marque, fidélisation, partenariats, offre et prix |
| Experts événementiel | 15 | Programmateurs, anciens organisateurs, clubbing Côte d'Azur, scène techno, festivals |
| Communication d'appli mobile | 10 | Fiches des stores, onboarding, notifications, lancement |
| Communication de site internet | 20 | Référencement, conversion, textes, pages locales |
| Relations presse | 5 | Presse locale et spécialisée |
| Experts polémique | 10 | Débats, buzz, gestion de bad buzz, commentaires |
| Experts communication | 20 | Ton de marque, rédaction publicitaire, jeune public, storytelling |
| Rédaction | 8 | Légendes, titres, secrétariat de rédaction |
| Journalistes vérificateurs | 8 | Chaque fait doit venir de la fiche de la soirée |
| Direction artistique | 6 | Graphisme, motion, photo de nuit |
| Analyse des résultats | 5 | Mesure des posts et des pronostics |
| Ressources humaines | 3 | Suivi des objectifs, recrutements |

Chaque membre a un nom (fictif), un poste, un niveau, une personnalité, des goûts musicaux, des formats préférés, un parti
pris, un défaut connu et ses sources de veille (`effectif.json`). Ils sont faits pour ne pas être d'accord.

## Avant chaque post : le comité

1. **Avis individuels** : 6 membres tirés au sort par pôle (16 pour un post important : concours, réel, fête, post prêt), plus
   un graphiste et la direction artistique, qui jugent les vrais visuels. Chacun donne une note sur 10, un verdict (publier,
   corriger, refuser), ses arguments, le risque principal et une amélioration.
2. **Vérification des faits** : un journaliste compare chaque fait (date, heure, lieu, prix, artistes, style, ambiance) à la
   fiche de la soirée. Un style ou une promesse absent de la fiche est une erreur.
3. **Débat** : chacun répond à l'argument le plus fort d'un autre et peut changer son vote.
4. **Validation** : la rédaction en chef (exactitude), puis la direction marketing (test des 15 000 personnes).

**Le post ne part pas** si : un fait n'est pas vérifié, la rédaction en chef ou la direction marketing refuse, la majorité
vote contre après le débat, ou le comité ne peut pas se réunir (IA indisponible). Rien n'est publié sans validation, même en
relançant à la main.

**Toujours plusieurs posts à choisir** (directeur, 11/12/2026 : « prépare toujours plusieurs posts afin que le comité ne se
retrouve jamais sans rien à choisir ») : à chaque passage automatique, le robot prépare le post prévu et jusqu'à deux autres
formats qui marchent (petits prix, techno, liste des soirées ; `src/secours.mjs`), soit 3 posts (`config.equipe.candidats`).
Le comité examine chacun, puis garde, parmi les posts approuvés, celui qui a le plus de voix (le post prévu à égalité ; un
post prêt validé par le directeur passe devant s'il est approuvé). Aucun approuvé : rien n'est publié. Le choix est écrit
dans `journal.md` et dans `publication.json` (`comite.choix`).

**Le comité tranche les questions** (directeur, 11/12/2026 : « laisse le comité répondre à ces questions ! ») : toute question de
stratégie, de contenu, de planning ou de site est écrite dans `questions.json` (question, contexte chiffré, deux options ou plus).
Au passage suivant du robot, la rédaction en chef, la DA et un panel donnent chacun leur choix et leur argument ; la direction
marketing tranche parmi les options, avec motif et conditions (`trancherQuestion`). Comité impossible à réunir : la question
attend le passage suivant. Restent au directeur seulement ses règles écrites (clés secrètes, crédit IA, validation des visuels de
concours, collaborations, rien d'inventé) : une telle question est marquée `reserve_directeur` et n'est pas tranchée ici.

**Rôle global : le site aussi** (directeur, 11/12/2026 : « il gère aussi le site web ! Son rôle est global, il doit aussi voir s'il
y a des choses à améliorer, changer ou supprimer sur le site ou autre ») : chaque lundi, deux membres du pôle site, un de
l'application, un de la DA, un de la communication et un de la data lisent les pages principales du site telles qu'elles sont en
ligne (plus trois pages qui changent chaque semaine) et les constats encore ouverts des audits, puis proposent chacun un point
concret (page, constat cité, améliorer, changer ou supprimer, priorité). La direction marketing en retient trois, avec une
critique pour chacun (`revueSite`, `site.json`). Point retenu : +3 au score de l'auteur. Claude met en œuvre les points retenus
qui passent le test des 15 000 personnes, avec les tests du site.

Tout est écrit : `comites/AAAA-MM-JJ-<post>.json` (avis, débat, décision) et `journal.md` (une ligne par comité).

## Chaque lundi : la réunion

- **Bilan** : chaque avis est noté d'après le résultat réel du post (portée comparée à la médiane des 10 derniers). Bon
  pronostic +3, mauvais -2.
- **Salle de rédaction** : 8 membres proposent chacun un post (format, titre, accroche, soirées concrètes, pourquoi). La
  direction marketing classe les propositions et donne à chaque auteur une critique franche : pourquoi c'est retenu, ou ce qu'il
  doit changer. Proposition retenue +5 ; trois refus de suite sans aucune retenue : -3 et obligation de revoir sa copie.
  Les propositions retenues sont reprises dans le planning (`propositions.json`).
- **Revue du planning** de la semaine par un comité complet.
- **Veille** : trois chefs de pôle par semaine, à tour de rôle, avec sources (`veille/AAAA-MM-JJ.md`).
- **Ressources humaines** (`reunions/AAAA-MM-JJ.md`).

## Objectifs, primes et sanctions

- Score de 0 à 100, 50 à l'embauche. **Objectif : 40 ou plus.**
- Sous 40 : **avertissement**. Encore sous 40 la semaine suivante : **suspension 2 semaines** (ne siège plus). Au retour,
  toujours sous 40 : **licenciement**. Sous 25 : licenciement direct.
- Chaque départ est **remplacé** dans le même pôle par une nouvelle recrue au profil différent (le précédent n'a pas marché).
- Les 3 meilleurs de la semaine : **prime « salarié de la semaine »** (+5). 80 ou plus deux semaines de suite : **promotion**
  d'un niveau (junior, confirmé, senior, expert, lead).
- La direction n'est pas notée automatiquement : c'est Claude qui la juge, et le directeur qui la juge en dernier.

## Règles que l'équipe applique (celles du directeur)

Aucune information inventée ; test des 15 000 personnes ; le sujet montré en vrai ; pas d'emoji dans les visuels ; pas
d'alcool mis en avant ; pas de fausse rareté ; pas de collaboration demandée ; seulement des comptes vérifiés ; une même
soirée pas deux fois en 10 jours ; promesse du titre tenue ; DA du flux respectée. Les visuels de concours restent validés
par le directeur lui-même, en plus du comité.

## Fichiers

- `effectif.json` : l'équipe (statuts, scores, historique). Créé par `outils/creer-effectif.mjs`, puis tenu par le robot.
- `comites/`, `journal.md`, `reunions/`, `propositions.json`, `veille/` : écrits par le robot.
- Code : `src/equipe.mjs` (règles), `src/equipe-robot.mjs` (branchement), tests `tests/equipe.test.mjs`.
