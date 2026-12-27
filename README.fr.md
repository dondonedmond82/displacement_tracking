# Suivi des déplacements

[English](README.md) | **Français**

> **Disponible en français et en anglais.** Toute l'application et cette documentation existent dans les deux langues. / **Available in English and French:** see [README.md](README.md).

Une plateforme web SIG qui importe des données d'enquête sur les personnes déplacées, contrôle leur qualité, les enregistre dans PostGIS et les présente dans un tableau de bord interactif, avec des comptes utilisateurs et des droits.

> **Données fictives.** Tous les sites, chiffres et enregistrements sont inventés. Les noms de villes et leurs coordonnées approximatives sont réels. Il s'agit d'une démonstration indépendante d'Edmond Dondon. Ce n'est pas un produit officiel de Médecins Sans Frontières ni d'une autre organisation, et elle ne contient aucune de leurs données ni de leur code.

![Tableau de bord en français avec les courbes](docs/dashboard-fr.png)

## Lancer l'application

Avec Node.js 22 ou plus récent, sans base de données à installer :

```bash
npm install
npm start          # http://localhost:3000
```

Les données et les comptes sont conservés dans le dossier `.localdb`. Pour revenir aux données de démonstration, arrêtez l'application et supprimez ce dossier.

Avec Docker et un serveur PostGIS :

```bash
docker compose up --build
```

## Se connecter

| Nom d'utilisateur | Mot de passe |
|---|---|
| `admin` | `admin` |

> **Changez d'abord ce mot de passe.** Il est public : toute personne ayant accès à l'application pourrait l'utiliser. L'application affiche un avertissement tant que vous ne l'avez pas changé avec **Changer le mot de passe**. Pour définir un autre mot de passe dès le premier lancement, utilisez la variable `ADMIN_PASSWORD`.

![Page de connexion](docs/login-fr.png)

## Français et anglais

Utilisez **English | Français** sur la page de connexion ou en haut du tableau de bord. Le menu, les descriptions, les graphiques, les constats, les messages, les nombres et les dates changent de langue. Le choix est gardé dans le navigateur ; à la première visite, l'application suit la langue du navigateur. Les noms de sites et les fichiers importés restent tels qu'ils ont été saisis, et le CSV exporté garde ses noms de colonnes en anglais.

## Utilisateurs et droits

Un administrateur crée les comptes dans **Utilisateurs**, avec un nom d'utilisateur, un mot de passe et ces droits :

| Droit | Ce qu'il permet |
|---|---|
| **Lire** | Consulter toutes les pages et exporter en CSV |
| **Écrire** | Importer des fichiers d'enquête |
| **Modifier** | Modifier les chiffres d'un site |
| **Supprimer** | Supprimer les chiffres d'un site |
| **Administrateur** | Tout ce qui précède, et gérer les utilisateurs |

Écrire, Modifier et Supprimer nécessitent le droit Lire. Le serveur vérifie les droits à chaque requête, et un changement s'applique immédiatement. Les imports, modifications et suppressions sont enregistrés avec l'utilisateur, l'heure et les anciens chiffres.

![Utilisateurs et droits](docs/users-fr.png)

## L'interface

| Zone | Contenu |
|---|---|
| **Menu latéral** | Une entrée par vue : Vue d'ensemble, Graphiques, Modèles et Administration |
| **Barre du haut** | Langue, compte et déconnexion |
| **Filtres** | Cycle, préfecture, cause et type de site, avec réinitialisation, export et import CSV |
| **Chiffres clés** | Personnes déplacées, évolution depuis le cycle précédent, ménages et sites |
| **Description** | À gauche de chaque graphique, sur 40 % de la largeur : ce qu'il montre, comment le lire et le constat principal selon les filtres |
| **Graphique** | Sur 60 % de la largeur, avec les chiffres exacts au survol |

| Vue | Ce qu'elle montre | Lien |
|---|---|---|
| Carte | Sites selon leur population, sites proches d'un point, concentrations | `#map` |
| Tableau | Tous les sites, avec tri par colonne, modification et suppression selon les droits | `#table` |
| Qualité des données | Lignes rejetées, lignes à vérifier et journal des modifications | `#quality` |
| Courbes | Personnes déplacées par cause, tous les cycles | `#line` |
| Aires | Personnes déplacées par type de site, tous les cycles | `#area` |
| Carte de chaleur | Personnes déplacées par préfecture et par cycle | `#heat` |
| Barres | Personnes déplacées par besoin prioritaire | `#bar` |
| Barres horizontales | Personnes déplacées par préfecture | `#barh` |
| Secteurs | Part des personnes déplacées par cause | `#pie` |
| Histogramme | Nombre de sites selon leur population | `#hist` |
| Boîte à moustaches | Dispersion de la population par type de site | `#box` |
| Nuage de points | Ménages et personnes dans chaque site | `#scatter` |
| Régression linéaire | Droite entre ménages et personnes, vérifiée avec R² | `#linreg` |
| Régression | Prédit le cycle choisi à partir des seuls cycles précédents | `#regression` |
| Classification | Un site va-t-il augmenter de plus de 5 % ? Testée sur des cycles qu'elle n'a pas vus | `#classification` |
| Prévision | 3 prochains cycles avec un intervalle à 80 % (méthode de Holt) | `#forecast` |
| Utilisateurs | Comptes et droits (administrateurs seulement) | `#users` |

Ajoutez le lien à l'adresse pour ouvrir une vue directement, par exemple `http://localhost:3000/#heat`.

![Prévision en français](docs/forecasting-fr.png)

Le pic du cycle 5 est une erreur volontaire dans les données de démonstration : un site a une population dix fois trop élevée. Un utilisateur ayant le droit Modifier peut la corriger, et les contrôles de qualité sont alors recalculés.

## Modèles

- Ils sont écrits en TypeScript dans `src/web/models.ts`, sans bibliothèque d'apprentissage automatique.
- La régression, la classification et la prévision sont comparées à une méthode simple : répéter le cycle précédent, ou toujours donner la réponse la plus fréquente. Le tableau de bord l'indique quand la méthode simple est aussi bonne ou meilleure, ce qui arrive ici pour la régression et la prévision au cycle 12.
- Les chiffres à vérifier sont exclus. Pour la prévision, les trous dans l'historique d'un site sont comblés, et un site non réévalué garde son dernier chiffre.
- Les résultats décrivent des tendances placées dans des données fictives. Ils ne disent rien des déplacements réels.

## Importer un fichier d'enquête

Connectez-vous avec le droit Écrire et sélectionnez **Importer**. Pour essayer, utilisez `data/example_survey_round13.csv`. Pour saisir vos données, remplissez `data/example_survey_round13.xlsx`, qui contient un guide des colonnes (en anglais), puis enregistrez la feuille `survey` en **CSV UTF-8**. Les virgules et les points-virgules sont acceptés, et un fichier ne peut pas être importé deux fois.

Les contrôles portent sur les champs manquants ou non valides, les doublons, les points GPS hors du pays ou loin de la ville déclarée, les sites déplacés, les tailles de ménage inhabituelles et les changements brusques de population. Les erreurs sont rejetées ; les avertissements sont gardés pour vérification. Chaque chiffre renvoie à son fichier et à sa ligne.

En ligne de commande, vers un serveur PostGIS :

```bash
DATABASE_URL=postgres://utilisateur:motdepasse@serveur:5432/displacement npm run import -- enquete.csv
```

## Réglages

| Variable | Rôle |
|---|---|
| `ADMIN_PASSWORD` | Mot de passe du premier compte `admin`. Utilisé seulement s'il n'existe aucun compte. |
| `DATABASE_URL` | Serveur PostGIS. Sans cette variable, un PostGIS intégré est utilisé dans `.localdb`. |
| `DATA_DIR` | Autre dossier pour la base intégrée |
| `HOST` | `127.0.0.1` par défaut : seul cet ordinateur peut se connecter |
| `PORT` | 3000 par défaut |
| `COOKIE_SECURE` | `true` quand l'application est servie en HTTPS |
| `LOAD_DEMO` | `false` pour démarrer avec une base vide |

## Sécurité

- Les mots de passe sont enregistrés sous forme d'empreintes scrypt salées, et les sessions sous forme d'empreintes. Une session se termine après 8 heures.
- Le cookie de session n'est pas lisible par les scripts, et les requêtes venant d'autres sites web sont refusées.
- Après 10 mots de passe erronés, un nom d'utilisateur est bloqué 15 minutes depuis cette adresse.
- Avant d'ouvrir l'application à un réseau, changez le mot de passe par défaut, utilisez HTTPS et définissez `COOKIE_SECURE=true`. Les données réelles sur les déplacements sont sensibles et demandent aussi une analyse de protection des données.

## Technologies

TypeScript, Node.js, Express, PostgreSQL/PostGIS, Leaflet, Apache ECharts, Zod, Vitest, Docker, GitHub Actions.

```bash
npm test             # imports, contrôles, comptes, droits, modèles et API
npm run typecheck    # refuse aussi un texte qui manque en français
npm run data         # régénérer le fichier d'enquête fictif
```

## Limites

- Le contrôle du pays utilise un rectangle, pas la frontière officielle.
- Les modèles sont simples et utilisent peu de variables. Ne les utilisez pas pour des décisions opérationnelles sans validation sur des données réelles.
- Le fond de carte vient d'OpenStreetMap et nécessite une connexion internet.
- Le fond de carte et les noms de préfectures servent à la démonstration et n'impliquent aucune position sur les frontières.
