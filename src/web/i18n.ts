/** Every text of the interface, in English and French. TypeScript refuses a text that is missing in French. */
const en = {
  "app.title": "Displacement tracking", "app.country": "Central African Republic", "app.demo": "Demonstration: synthetic data",
  "group.overview": "Overview", "group.graphs": "Graphs", "group.models": "Models", "group.admin": "Administration",
  "about.what": "What it shows", "about.how": "How to read it", "about.finding": "Key finding", "about.check": "Reliability",
  "scope.all": "All rounds", "scope.files": "All imported files", "scope.latest": "Latest rounds", "round.n": "Round {n}",

  "map.menu": "Map", "map.title": "Displacement sites", "map.what": "Where the sites are. The larger the circle, the more people live there.", "map.how": "Select a circle for its details. Select any other place to list the sites around it.",
  "table.menu": "Table", "table.title": "All sites", "table.what": "The figures for every site in the round.", "table.how": "Select a column title to sort. Select it again to reverse the order.",
  "quality.menu": "Data quality", "quality.title": "Data quality log", "quality.what": "Problems found in the survey files, and the changes made since.", "quality.how": "Rejected rows are not counted. Rows to review are counted and need checking.",
  "line.menu": "Line", "line.title": "Displaced people by cause", "line.what": "Displaced people in each round, with one line for each cause.", "line.how": "A rising line means more people. A peak in a single round can be a data error: check the quality log.",
  "area.menu": "Area", "area.title": "Displaced people by site type", "area.what": "The total in each round, divided by type of site.", "area.how": "The top edge is the total. The thickness of a band is the number of people in that type of site.",
  "heat.menu": "Heatmap", "heat.title": "Displaced people by prefecture and round", "heat.what": "Every prefecture in every round, in one view.", "heat.how": "Darker means more people. Read along a row to follow a prefecture over time.",
  "bar.menu": "Bar", "bar.title": "Displaced people by priority need", "bar.what": "People living at sites that reported each priority need.", "bar.how": "The tallest bar is the need affecting the most people. Each site reports one need.",
  "barh.menu": "Horizontal bar", "barh.title": "Displaced people by prefecture", "barh.what": "Prefectures ranked by number of displaced people.", "barh.how": "Longer bars show where the most people are.",
  "pie.menu": "Pie", "pie.title": "Share of displaced people by cause", "pie.what": "The share of displaced people for each cause.", "pie.how": "A larger slice is a larger share. Use Line to see changes over time.",
  "hist.menu": "Histogram", "hist.title": "Number of sites by population size", "hist.what": "How many sites are small, medium or large.", "hist.how": "Bars on the left are small sites; bars on the right are the largest.",
  "box.menu": "Box plot", "box.title": "Spread of site population by type", "box.what": "How site populations vary within each type.", "box.how": "The box holds the middle half of the sites. The line inside is the median. Separate points are outliers.",
  "scatter.menu": "Scatter", "scatter.title": "Households and people at each site", "scatter.what": "Each point is one site.", "scatter.how": "Points normally follow a line. A point far from the others may be a counting error.",
  "linreg.menu": "Linear regression", "linreg.title": "People and households", "linreg.what": "The straight line that best links the number of households to the number of people at each site.", "linreg.how": "Use the line to estimate a site's population when only its households are known.",
  "regression.menu": "Regression", "regression.title": "Predicted and actual population", "regression.what": "A multiple regression that predicts each site from its previous population, cause, type and floods in the July to October rains. It learns only from earlier rounds.", "regression.how": "Points on the dashed line were predicted exactly. Points above it had more people than expected.",
  "classification.menu": "Classification", "classification.title": "Which sites grow by more than 5%", "classification.what": "A logistic regression that says whether a site will grow by more than 5% in a round. It learns from the earlier rounds and is tested on the latest ones.", "classification.how": "Correct answers are at top left and bottom right. The other two cells are errors.",
  "forecast.menu": "Forecasting", "forecast.title": "Displaced people in the next 3 rounds", "forecast.what": "The total recorded so far and a forecast from its recent trend (Holt's method).", "forecast.how": "The dashed line is the forecast. If the trend continues, the true figure should fall in the shaded area 8 times out of 10. The vertical axis does not start at zero.",
  "users.menu": "Users", "users.title": "New user", "users.list": "Users and privileges",

  "round": "Round", "prefecture": "Prefecture", "cause": "Cause", "type": "Site type", "all": "All", "reset": "Reset", "export": "Export CSV", "import": "Import CSV",
  "people": "People", "displaced": "Displaced people", "households": "Households", "sites": "Sites", "site": "Site", "town": "Town", "need": "Priority need", "assessed": "Assessed", "source": "Source", "actions": "Actions",
  "change": "Change", "change.since": "Change since round {n}", "na": "Not available", "n.people": "{n} people", "n.sites": "{n} site|{n} sites", "source.line": "{file}, line {row}",
  "clusters": "Show concentrations", "nearby": "Sites nearby", "within": "Within", "nearby.pick": "Select a place on the map.", "nearby.none": "No site within {km} km of this point.", "nearby.row": "{name}: {n} people, {km} km",
  "cluster.tip": "{sites} sites, {n} people",
  "code.conflict": "Conflict", "code.flood": "Flood", "code.other": "Other", "code.camp": "Camp", "code.host_community": "Host community", "code.collective_centre": "Collective centre",
  "code.water": "Water", "code.food": "Food", "code.shelter": "Shelter", "code.health": "Health", "code.protection": "Protection",

  "none": "No data matches these filters.",
  "f.map": "{sites} sites in {areas} prefectures. The largest is {name}, with {n} people.", "f.table": "{sites} sites with {n} people in {households} households.",
  "f.quality": "{rejected} problems led to a rejected row, and {review} need a review.", "f.line": "The highest point is {cause} in round {round}, with {n} people.",
  "f.area": "The total went from {a} people in round {ra} to {b} in round {rb}.", "f.heat": "The highest figure is {area} in round {round}, with {n} people.",
  "f.bar": "{need} is the leading need, at sites with {n} people ({pct}).", "f.barh": "{area} has the most displaced people: {n} ({pct}).", "f.pie": "{cause} accounts for {pct} of displaced people ({n}).",
  "f.hist": "{sites} sites, from {a} to {b} people.", "f.box": "Highest median: {type}, with {n} people.", "f.scatter": "The average household has {n} people.",
  "f.linreg": "Each extra household adds about {n} people.", "k.linreg": "R² is {r2}: households explain {pct} of the differences between sites.",
  "f.regression": "Largest gap in round {round}: {name}, with {a} people against {b} predicted.", "f.classification": "The model found {hit} of the {all} cases of growth, with {false} false alarms.",
  "k.classification": "Tested on rounds {from} to {to}. Correct in {pct} of {n} cases, against {base} when always giving the most common answer.",
  "f.forecast": "About {n} people in round {round}, probably between {low} and {high}.",
  "versus": "Average error: {a}, against {b} when simply repeating the previous round.", "versus.better": "The model does better.", "versus.worse": "The simple method does better here.", "versus.same": "The two are about equal.",
  "per.site": "{n} people per site", "few.sites": "At least 3 different sites are needed. Choose wider filters.", "few.history": "Too little history to learn from. Choose a later round or wider filters.",
  "few.growth": "Too few examples of growth to learn from. Choose wider filters.", "few.rounds": "At least 8 rounds of data are needed.",

  "ax.hist": "People per site (start of each range)", "ax.box": "People per site", "ax.predicted": "Predicted people", "ax.actual": "Actual people", "ax.prediction": "Model prediction", "ax.happened": "What happened",
  "tip.range": "{a} to {b} people: {n} sites", "tip.site": "{households} households, {n} people", "tip.line": "Line: {n}", "tip.predicted": "Predicted: {n}", "tip.actual": "Actual: {n}", "tip.outlier": "Outlier: {n} people",
  "tip.high": "Highest", "tip.q3": "Upper quartile", "tip.median": "Median", "tip.q1": "Lower quartile", "tip.low": "Lowest", "tip.cases": "{n} cases: {what}", "tip.heat": "{area}, round {round}: {n} people",
  "tip.forecast": "Round {n} (forecast)", "tip.80": "80% range: {low} to {high}", "heat.more": "More people", "heat.fewer": "Fewer",
  "fitted": "Fitted line", "perfect": "Perfect prediction", "recorded": "Recorded", "forecasted": "Forecast", "range80": "80% range",
  "growth": "Growth", "no.growth": "No growth", "correct": "correct", "missed": "missed growth", "false.alarm": "false alarm",

  "q.result": "Result", "q.rule": "Rule", "q.detail": "Detail", "q.rejected": "Rejected", "q.review": "To review", "q.unknown": "Unknown", "q.none": "No issues recorded.",
  "rule.OUTSIDE_COUNTRY": "Outside the country", "rule.FEWER_PEOPLE_THAN_HOUSEHOLDS": "Fewer people than households", "rule.HOUSEHOLD_SIZE": "Household size", "rule.SUDDEN_CHANGE": "Sudden change",
  "rule.DUPLICATE_SUBMISSION": "Duplicate submission", "rule.DUPLICATE_SITE_ROUND": "Duplicate site and round", "rule.UNKNOWN_TOWN": "Unknown town", "rule.FAR_FROM_TOWN": "Far from town", "rule.SITE_MOVED": "Site moved", "rule.INVALID_FIELD": "Invalid field",
  "detail.OUTSIDE_COUNTRY": "GPS point {lat}, {lon}", "detail.FEWER_PEOPLE_THAN_HOUSEHOLDS": "{people} people for {households} households", "detail.HOUSEHOLD_SIZE": "Average household size is {size}", "detail.HOUSEHOLD_SIZE.none": "People recorded with no household",
  "detail.SUDDEN_CHANGE": "Population went from {from} to {to}", "detail.DUPLICATE_SUBMISSION": "Submission already recorded", "detail.DUPLICATE_SITE_ROUND": "Site already assessed in round {round}", "detail.UNKNOWN_TOWN": "Unknown town code {town}",
  "detail.FAR_FROM_TOWN": "Point is {km} km from the declared town", "detail.SITE_MOVED": "Point is {km} km from the site's recorded position", "detail.INVALID_FIELD": "Missing or invalid: {fields}",
  "log.title": "Changes made in the application", "log.none": "No changes yet.", "log.when": "When", "log.who": "User", "log.what": "Action", "log.on": "Subject", "log.import": "Import", "log.update": "Edit", "log.delete": "Deletion",
  "log.imported": "{accepted} accepted, {rejected} rejected", "log.removed": "{households} households, {people} people",

  "login.title": "Log in", "login.user": "Username", "login.password": "Password", "login.button": "Log in", "logout": "Log out", "password.change": "Change password",
  "password.default": "You are using the default password, which anyone can guess. Change it before you share this application.", "password.current": "Current password", "password.new": "New password (at least 8 characters)", "password.done": "Password changed.",
  "p.can_read": "Read", "p.can_write": "Write", "p.can_update": "Update", "p.can_delete": "Delete", "p.is_admin": "Administrator",
  "p.can_read.help": "View and export", "p.can_write.help": "Import survey files", "p.can_update.help": "Edit figures", "p.can_delete.help": "Delete figures", "p.is_admin.help": "Everything, and manage users",
  "privileges": "Privileges", "user.create": "Create user", "user.created": "User {name} created.", "user.since": "Created", "user.you": "{name} (you)", "user.password": "Set password", "user.password.for": "New password for {name}", "user.delete": "Delete",
  "user.delete.ask": "Delete the user {name}? This cannot be undone.", "user.saved": "Privileges of {name} saved.",
  "edit": "Edit", "delete": "Delete", "save": "Save", "cancel": "Cancel", "close": "Close", "edit.title": "Edit {name}, round {round}", "delete.title": "Delete a figure", "delete.ask": "Delete {name}, round {round} ({n} people)? The change log keeps the old figures, but they cannot be restored from here.",
  "import.title": "Import a survey file", "import.help": "Choose a CSV file. In Excel, use Save As, then CSV UTF-8.", "import.file": "CSV file", "import.button": "Import", "import.done": "{accepted} rows accepted, {rejected} rejected, {warnings} to review.", "e.excel": "This is an Excel file. Save it as CSV UTF-8 first.",

  "e.load": "Something went wrong.", "e.offline": "The server does not answer. Check that the application is running.", "e.no_data": "No survey file has been imported yet.",
  "e.bad_login": "Wrong username or password.", "e.too_many": "Too many attempts. Try again in 15 minutes.", "e.signed_out": "Your session has ended. Log in again.", "e.forbidden": "Your account does not have this privilege.", "e.no_read": "Your account cannot view the data. Ask an administrator for the Read privilege.",
  "e.bad_current": "The current password is wrong.", "e.short_password": "The password needs at least 8 characters.", "e.read_needed": "Write, update and delete also need read.", "e.bad_username": "Username: 3 to 40 letters, digits, dots, dashes or underscores.",
  "e.name_taken": "This username already exists.", "e.own_account": "You cannot remove your own administrator account.", "e.not_found": "Not found. It may have been deleted.", "e.fewer_people": "There cannot be fewer people than households.",
  "e.not_csv": "This file is not a valid CSV.", "e.empty_file": "The file has no data rows.", "e.missing_columns": "Missing columns: {columns}", "e.already_imported": "This file has already been imported.", "e.invalid": "Some values are not valid.",
};
export type Key = keyof typeof en;

const fr: Record<Key, string> = {
  "app.title": "Suivi des déplacements", "app.country": "République centrafricaine", "app.demo": "Démo : données fictives",
  "group.overview": "Vue d'ensemble", "group.graphs": "Graphiques", "group.models": "Modèles", "group.admin": "Administration",
  "about.what": "Ce que cela montre", "about.how": "Comment le lire", "about.finding": "À retenir", "about.check": "Fiabilité",
  "scope.all": "Tous les cycles", "scope.files": "Tous les fichiers importés", "scope.latest": "Derniers cycles", "round.n": "Cycle {n}",

  "map.menu": "Carte", "map.title": "Sites de déplacés", "map.what": "L'emplacement des sites. Plus le cercle est grand, plus le site compte de personnes.", "map.how": "Sélectionnez un cercle pour voir ses détails, ou un autre endroit pour afficher les sites proches.",
  "table.menu": "Tableau", "table.title": "Tous les sites", "table.what": "Les chiffres de chaque site pour le cycle.", "table.how": "Sélectionnez un titre de colonne pour trier, une seconde fois pour inverser l'ordre.",
  "quality.menu": "Qualité des données", "quality.title": "Journal de qualité", "quality.what": "Les problèmes trouvés dans les fichiers d'enquête et les modifications faites depuis.", "quality.how": "Les lignes rejetées ne sont pas comptées. Les lignes à vérifier sont comptées et doivent être contrôlées.",
  "line.menu": "Courbes", "line.title": "Personnes déplacées par cause", "line.what": "Les personnes déplacées à chaque cycle, avec une courbe par cause.", "line.how": "Une courbe qui monte indique une hausse. Un pic sur un seul cycle peut être une erreur : consultez le journal de qualité.",
  "area.menu": "Aires", "area.title": "Personnes déplacées par type de site", "area.what": "Le total de chaque cycle, réparti par type de site.", "area.how": "Le bord supérieur est le total. L'épaisseur d'une bande est le nombre de personnes dans ce type de site.",
  "heat.menu": "Carte de chaleur", "heat.title": "Personnes déplacées par préfecture et par cycle", "heat.what": "Toutes les préfectures et tous les cycles en une seule vue.", "heat.how": "Plus la couleur est foncée, plus il y a de personnes. Lisez une ligne pour suivre une préfecture dans le temps.",
  "bar.menu": "Barres", "bar.title": "Personnes déplacées par besoin prioritaire", "bar.what": "Les personnes vivant dans les sites qui ont signalé chaque besoin.", "bar.how": "La barre la plus haute est le besoin qui touche le plus de personnes. Chaque site signale un seul besoin.",
  "barh.menu": "Barres horizontales", "barh.title": "Personnes déplacées par préfecture", "barh.what": "Les préfectures classées par nombre de personnes déplacées.", "barh.how": "Les barres les plus longues montrent où se trouvent le plus de personnes.",
  "pie.menu": "Secteurs", "pie.title": "Part des personnes déplacées par cause", "pie.what": "La part des personnes déplacées pour chaque cause.", "pie.how": "Plus le secteur est grand, plus la part est importante. Les courbes montrent l'évolution dans le temps.",
  "hist.menu": "Histogramme", "hist.title": "Nombre de sites selon leur population", "hist.what": "Combien de sites sont petits, moyens ou grands.", "hist.how": "Les petits sites sont à gauche, les plus grands à droite.",
  "box.menu": "Boîte à moustaches", "box.title": "Dispersion de la population par type de site", "box.what": "Comment la population des sites varie dans chaque type.", "box.how": "La boîte contient la moitié centrale des sites. Le trait intérieur est la médiane. Les points isolés sont des valeurs atypiques.",
  "scatter.menu": "Nuage de points", "scatter.title": "Ménages et personnes dans chaque site", "scatter.what": "Chaque point est un site.", "scatter.how": "Les points suivent normalement une droite. Un point éloigné des autres peut être une erreur de comptage.",
  "linreg.menu": "Régression linéaire", "linreg.title": "Personnes et ménages", "linreg.what": "La droite qui relie le mieux le nombre de ménages au nombre de personnes de chaque site.", "linreg.how": "La droite permet d'estimer la population d'un site quand seul le nombre de ménages est connu.",
  "regression.menu": "Régression", "regression.title": "Population prédite et réelle", "regression.what": "Une régression multiple qui prédit chaque site à partir de sa population précédente, de la cause, du type et des inondations de juillet à octobre. Elle n'apprend que des cycles précédents.", "regression.how": "Les points sur la ligne pointillée ont été prédits exactement. Ceux au-dessus comptent plus de personnes que prévu.",
  "classification.menu": "Classification", "classification.title": "Les sites qui augmentent de plus de 5 %", "classification.what": "Une régression logistique qui indique si un site va augmenter de plus de 5 % en un cycle. Elle apprend des premiers cycles et est testée sur les derniers.", "classification.how": "Les bonnes réponses sont en haut à gauche et en bas à droite. Les deux autres cases sont des erreurs.",
  "forecast.menu": "Prévision", "forecast.title": "Personnes déplacées aux 3 prochains cycles", "forecast.what": "Le total enregistré et une prévision selon la tendance récente (méthode de Holt).", "forecast.how": "La ligne pointillée est la prévision. Si la tendance continue, le chiffre réel devrait se trouver dans la zone colorée 8 fois sur 10. L'axe vertical ne commence pas à zéro.",
  "users.menu": "Utilisateurs", "users.title": "Nouvel utilisateur", "users.list": "Utilisateurs et droits",

  "round": "Cycle", "prefecture": "Préfecture", "cause": "Cause", "type": "Type de site", "all": "Tous", "reset": "Réinitialiser", "export": "Exporter", "import": "Importer",
  "people": "Personnes", "displaced": "Personnes déplacées", "households": "Ménages", "sites": "Sites", "site": "Site", "town": "Ville", "need": "Besoin prioritaire", "assessed": "Évalué le", "source": "Source", "actions": "Actions",
  "change": "Évolution", "change.since": "Évolution depuis le cycle {n}", "na": "Non disponible", "n.people": "{n} personnes", "n.sites": "{n} site|{n} sites", "source.line": "{file}, ligne {row}",
  "clusters": "Afficher les concentrations", "nearby": "Sites proches", "within": "À moins de", "nearby.pick": "Sélectionnez un endroit sur la carte.", "nearby.none": "Aucun site à moins de {km} km de ce point.", "nearby.row": "{name} : {n} personnes, {km} km",
  "cluster.tip": "{sites} sites, {n} personnes",
  "code.conflict": "Conflit", "code.flood": "Inondation", "code.other": "Autre", "code.camp": "Camp", "code.host_community": "Communauté d'accueil", "code.collective_centre": "Centre collectif",
  "code.water": "Eau", "code.food": "Nourriture", "code.shelter": "Abri", "code.health": "Santé", "code.protection": "Protection",

  "none": "Aucune donnée ne correspond à ces filtres.",
  "f.map": "{sites} sites dans {areas} préfectures. Le plus grand est {name}, avec {n} personnes.", "f.table": "{sites} sites, {n} personnes et {households} ménages.",
  "f.quality": "{rejected} problèmes ont entraîné le rejet d'une ligne et {review} sont à vérifier.", "f.line": "Point le plus haut : {cause}, cycle {round}, avec {n} personnes.",
  "f.area": "Le total est passé de {a} personnes au cycle {ra} à {b} au cycle {rb}.", "f.heat": "Chiffre le plus élevé : {area}, cycle {round}, avec {n} personnes.",
  "f.bar": "Premier besoin : {need}, dans des sites comptant {n} personnes ({pct}).", "f.barh": "Préfecture la plus touchée : {area}, avec {n} personnes ({pct}).", "f.pie": "Première cause : {cause}, avec {pct} des personnes déplacées ({n}).",
  "f.hist": "{sites} sites, de {a} à {b} personnes.", "f.box": "Médiane la plus élevée : {type}, avec {n} personnes.", "f.scatter": "Un ménage compte en moyenne {n} personnes.",
  "f.linreg": "Chaque ménage supplémentaire ajoute environ {n} personnes.", "k.linreg": "R² = {r2} : le nombre de ménages explique {pct} des différences entre les sites.",
  "f.regression": "Plus grand écart au cycle {round} : {name}, avec {a} personnes contre {b} prédites.", "f.classification": "Le modèle a trouvé {hit} des {all} cas d'augmentation, avec {false} fausses alertes.",
  "k.classification": "Testé sur les cycles {from} à {to}. Correct dans {pct} des {n} cas, contre {base} en donnant toujours la réponse la plus fréquente.",
  "f.forecast": "Environ {n} personnes au cycle {round}, probablement entre {low} et {high}.",
  "versus": "Erreur moyenne : {a}, contre {b} en répétant simplement le cycle précédent.", "versus.better": "Le modèle fait mieux.", "versus.worse": "La méthode simple fait mieux ici.", "versus.same": "Les deux se valent.",
  "per.site": "{n} personnes par site", "few.sites": "Il faut au moins 3 sites différents. Élargissez les filtres.", "few.history": "Pas assez d'historique pour apprendre. Choisissez un cycle plus récent ou élargissez les filtres.",
  "few.growth": "Trop peu d'exemples d'augmentation pour apprendre. Élargissez les filtres.", "few.rounds": "Il faut au moins 8 cycles de données.",

  "ax.hist": "Personnes par site (début de chaque tranche)", "ax.box": "Personnes par site", "ax.predicted": "Personnes prédites", "ax.actual": "Personnes réelles", "ax.prediction": "Prédiction du modèle", "ax.happened": "Réalité",
  "tip.range": "De {a} à {b} personnes : {n} sites", "tip.site": "{households} ménages, {n} personnes", "tip.line": "Droite : {n}", "tip.predicted": "Prédit : {n}", "tip.actual": "Réel : {n}", "tip.outlier": "Valeur atypique : {n} personnes",
  "tip.high": "Maximum", "tip.q3": "Quartile supérieur", "tip.median": "Médiane", "tip.q1": "Quartile inférieur", "tip.low": "Minimum", "tip.cases": "{n} cas : {what}", "tip.heat": "{area}, cycle {round} : {n} personnes",
  "tip.forecast": "Cycle {n} (prévision)", "tip.80": "Intervalle à 80 % : {low} à {high}", "heat.more": "Plus de personnes", "heat.fewer": "Moins",
  "fitted": "Droite ajustée", "perfect": "Prédiction parfaite", "recorded": "Enregistré", "forecasted": "Prévision", "range80": "Intervalle à 80 %",
  "growth": "Hausse", "no.growth": "Pas de hausse", "correct": "correct", "missed": "hausse manquée", "false.alarm": "fausse alerte",

  "q.result": "Résultat", "q.rule": "Règle", "q.detail": "Détail", "q.rejected": "Rejeté", "q.review": "À vérifier", "q.unknown": "Inconnu", "q.none": "Aucun problème enregistré.",
  "rule.OUTSIDE_COUNTRY": "Hors du pays", "rule.FEWER_PEOPLE_THAN_HOUSEHOLDS": "Moins de personnes que de ménages", "rule.HOUSEHOLD_SIZE": "Taille des ménages", "rule.SUDDEN_CHANGE": "Changement brusque",
  "rule.DUPLICATE_SUBMISSION": "Envoi en double", "rule.DUPLICATE_SITE_ROUND": "Site et cycle en double", "rule.UNKNOWN_TOWN": "Ville inconnue", "rule.FAR_FROM_TOWN": "Loin de la ville", "rule.SITE_MOVED": "Site déplacé", "rule.INVALID_FIELD": "Champ non valide",
  "detail.OUTSIDE_COUNTRY": "Point GPS {lat}, {lon}", "detail.FEWER_PEOPLE_THAN_HOUSEHOLDS": "{people} personnes pour {households} ménages", "detail.HOUSEHOLD_SIZE": "Taille moyenne des ménages : {size}", "detail.HOUSEHOLD_SIZE.none": "Personnes enregistrées sans ménage",
  "detail.SUDDEN_CHANGE": "La population est passée de {from} à {to}", "detail.DUPLICATE_SUBMISSION": "Envoi déjà enregistré", "detail.DUPLICATE_SITE_ROUND": "Site déjà évalué au cycle {round}", "detail.UNKNOWN_TOWN": "Code de ville inconnu : {town}",
  "detail.FAR_FROM_TOWN": "Point à {km} km de la ville déclarée", "detail.SITE_MOVED": "Point à {km} km de la position enregistrée du site", "detail.INVALID_FIELD": "Manquant ou non valide : {fields}",
  "log.title": "Modifications faites dans l'application", "log.none": "Aucune modification.", "log.when": "Date", "log.who": "Utilisateur", "log.what": "Action", "log.on": "Objet", "log.import": "Import", "log.update": "Modification", "log.delete": "Suppression",
  "log.imported": "{accepted} acceptées, {rejected} rejetées", "log.removed": "{households} ménages, {people} personnes",

  "login.title": "Connexion", "login.user": "Nom d'utilisateur", "login.password": "Mot de passe", "login.button": "Se connecter", "logout": "Se déconnecter", "password.change": "Changer le mot de passe",
  "password.default": "Vous utilisez le mot de passe par défaut, que tout le monde peut deviner. Changez-le avant de partager cette application.", "password.current": "Mot de passe actuel", "password.new": "Nouveau mot de passe (au moins 8 caractères)", "password.done": "Mot de passe changé.",
  "p.can_read": "Lire", "p.can_write": "Écrire", "p.can_update": "Modifier", "p.can_delete": "Supprimer", "p.is_admin": "Administrateur",
  "p.can_read.help": "Consulter et exporter", "p.can_write.help": "Importer des fichiers d'enquête", "p.can_update.help": "Modifier les chiffres", "p.can_delete.help": "Supprimer des chiffres", "p.is_admin.help": "Tout, et gérer les utilisateurs",
  "privileges": "Droits", "user.create": "Créer l'utilisateur", "user.created": "Utilisateur {name} créé.", "user.since": "Créé le", "user.you": "{name} (vous)", "user.password": "Mot de passe", "user.password.for": "Nouveau mot de passe pour {name}", "user.delete": "Supprimer",
  "user.delete.ask": "Supprimer l'utilisateur {name} ? Cette action est définitive.", "user.saved": "Droits de {name} enregistrés.",
  "edit": "Modifier", "delete": "Supprimer", "save": "Enregistrer", "cancel": "Annuler", "close": "Fermer", "edit.title": "Modifier {name}, cycle {round}", "delete.title": "Supprimer un chiffre", "delete.ask": "Supprimer {name}, cycle {round} ({n} personnes) ? Le journal garde les anciens chiffres, mais ils ne peuvent pas être rétablis d'ici.",
  "import.title": "Importer un fichier d'enquête", "import.help": "Choisissez un fichier CSV. Dans Excel, utilisez Enregistrer sous, puis CSV UTF-8.", "import.file": "Fichier CSV", "import.button": "Importer", "import.done": "{accepted} lignes acceptées, {rejected} rejetées, {warnings} à vérifier.", "e.excel": "C'est un fichier Excel. Enregistrez-le d'abord en CSV UTF-8.",

  "e.load": "Une erreur s'est produite.", "e.offline": "Le serveur ne répond pas. Vérifiez que l'application est lancée.", "e.no_data": "Aucun fichier d'enquête n'a encore été importé.",
  "e.bad_login": "Nom d'utilisateur ou mot de passe incorrect.", "e.too_many": "Trop de tentatives. Réessayez dans 15 minutes.", "e.signed_out": "Votre session est terminée. Reconnectez-vous.", "e.forbidden": "Votre compte n'a pas ce droit.", "e.no_read": "Votre compte ne peut pas consulter les données. Demandez le droit Lire à un administrateur.",
  "e.bad_current": "Le mot de passe actuel est incorrect.", "e.short_password": "Le mot de passe doit avoir au moins 8 caractères.", "e.read_needed": "Écrire, modifier et supprimer nécessitent aussi le droit Lire.", "e.bad_username": "Nom d'utilisateur : 3 à 40 lettres, chiffres, points, tirets ou tirets bas.",
  "e.name_taken": "Ce nom d'utilisateur existe déjà.", "e.own_account": "Vous ne pouvez pas retirer votre propre compte administrateur.", "e.not_found": "Introuvable. L'élément a peut-être été supprimé.", "e.fewer_people": "Il ne peut pas y avoir moins de personnes que de ménages.",
  "e.not_csv": "Ce fichier n'est pas un CSV valide.", "e.empty_file": "Le fichier ne contient aucune donnée.", "e.missing_columns": "Colonnes manquantes : {columns}", "e.already_imported": "Ce fichier a déjà été importé.", "e.invalid": "Certaines valeurs ne sont pas valides.",
};

export type Lang = "en" | "fr";
export const texts = { en, fr };
export let lang: Lang = "en";
let numbers = new Intl.NumberFormat("en-GB");
const locale = () => (lang === "fr" ? "fr-FR" : "en-GB");

export function setLang(to: Lang) {
  lang = to; numbers = new Intl.NumberFormat(locale());
}
export const num = (n: number) => numbers.format(Math.round(n));
export const dec = (n: number, digits = 1) => new Intl.NumberFormat(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
export const pct = (share: number, digits = 1) => new Intl.NumberFormat(locale(), { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(share);
export const short = (n: number) => (n >= 1000 ? `${new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(n / 1000)}k` : num(n));
export const date = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(locale(), options);
export const month = (day: string) => date(`${day}T00:00:00Z`, { month: "short", year: "numeric", timeZone: "UTC" });

/** Text in the current language. "one|many" picks the form from {n}. */
export function t(key: Key, values: Record<string, string | number> = {}): string {
  let text: string = texts[lang][key];
  // French puts a space before these signs; it must not break across lines.
  if (lang === "fr") text = text.replace(/ ([:;?!%])/g, "\u00a0$1");
  if (text.includes("|")) { const [one, many] = text.split("|"); text = (lang === "fr" ? Number(values.n) < 2 : Number(values.n) === 1) ? one! : many!; }
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
}
export const has = (key: string): key is Key => key in en;
/** Name of a survey code. Codes that are not in the list are shown as they were entered. */
export const label = (code: string) => (has(`code.${code}`) ? t(`code.${code}` as Key) : code.charAt(0).toUpperCase() + code.slice(1).replaceAll("_", " "));
