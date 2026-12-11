# Équipe marketing de Teufy : charte

Créée le 10/12/2026 à la demande du directeur : « chaque post doit être critiqué par une équipe complète de marketing avant chaque
publication, pareil pour la programmation des posts ; chaque chose devra être validée par mes responsables ; tu as le droit
d'embaucher, de licencier ou de suspendre ; crée des récompenses et des pénalités ».

**Ce que c'est, honnêtement.** Les membres sont des personnages fictifs, joués par l'IA gratuite du robot (Groq d'abord). Leurs
avis sont simulés : ils ne remplacent ni un test avec de vrais jeunes de 18 à 25 ans, ni l'avis d'un vrai designer. Ils servent
de garde-fou systématique et de contradicteurs. Ils ne sont jamais présentés comme de vraies personnes en dehors de cette équipe.

## Organisation (176 personnes à la création, 186 depuis le 11/12/2026)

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
| Relecteurs (11/12/2026) | 4 | Relisent chaque soirée et chaque actu contre sa source |
| Ingénieurs sources (11/12/2026) | 6 | Trouvent et testent de nouvelles sources de soirées |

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

## Relecteurs

Embauchés le 11/12/2026 à la demande du directeur : « Il faut que tu embauches 4 relecteurs qui relisent chaque article ou
événement afin de vérifier que les infos sont justes et pas inventées ou manquantes ! ».

- **Qui** : 4 relecteurs (pôle `relecture`), dont une cheffe de la relecture. Personnages simulés, comme le reste de l'équipe.
- **Quoi** : chaque soirée des 14 prochains jours et chaque actu de `contenus/actus.json`, relue contre sa source au plus une
  fois tous les 3 jours, à tour de rôle (le nom du relecteur est écrit). Sans IA : la page source est lue par un robot honnête
  (TeufyBot), robots.txt respecté ; les données structurées de la page (schema.org), sinon son texte.
- **Verdict par champ** (date, heure, lieu, prix, styles affichés, artistes) : `confirme`, `contredit`, `absent_de_la_source`.
  Source refusée ou illisible (Shotgun et Eventbrite refusent souvent les robots depuis GitHub, Instagram exige un compte) :
  `source_illisible`, jamais contournée et jamais comptée comme confirmée. Infos manquantes sur notre fiche : heure, prix,
  affiche, billetterie.
- **Effets** : date ou lieu contredit = soirée retirée de l'agenda publié et des posts (le comité refuse tout post qui en
  contient une) ; prix, heure ou style contredit = ce champ retiré de la fiche (jamais remplacé par une valeur devinée) ; actu
  contredite = pas affichée ; manquants = relevé de la veille technique. Le comité voit le verdict de chaque soirée.
- **Fichiers** : `contenus/relecture.json`, code `src/relecture.mjs`, robot « Veille technique » chaque matin.

## Ingénieurs sources

Embauchés le 11/12/2026 à la demande du directeur : « Pareil, tu dois créer des développeurs et des ingénieurs qui ont pour but
de toujours trouver de nouvelles façons d'obtenir de nouvelles sources de soirées en plus, sans que j'aie besoin d'intervenir ! ».

- **Qui** : 6 personnes (pôle `ingenierie`) : une cheffe de pôle, un ingénieur données, quatre développeurs.
- **Quoi** : chaque matin, sans IA et sans le directeur, ils cherchent des candidats (sites des organisateurs suivis, sites des
  lieux pas encore lus, billetteries citées dans nos fiches et inconnues de la collecte, pages « agenda » trouvées par le moteur de
  recherche gratuit si sa clé est là) et les testent : robots.txt respecté, page lisible, soirées extraites, au moins une soirée
  future dans notre zone qui est bien une soirée Teufy. 4 minutes et 25 candidats au plus par passage.
- **Résultat** : `contenus/sources-auto.json` (active, rejetee, a_retester ; ingénieur qui l'a trouvée). Une source active est
  lue par la collecte, avec les mêmes filtres que les autres ; trois passages de suite sans soirée : elle repasse à retester.
- **Réunion du lundi** : section « Nouvelles sources » (trouvées, activées, rejetées, soirées en plus) ; **prime +3** à
  l'ingénieur dont la source apporte des soirées publiées sur le site (une fois par semaine et par source).
- Code : `src/nouvelles-sources.mjs`, `src/robots.mjs`.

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
