<a id="cli--workflows--reporting"></a>
# CLI — Flux de travail et rapports

<a id="sync"></a>
### `sync`

**Synopsis :** `ai-i18n-tools sync [options]`

Extraction (si activée), puis traduction de l'interface utilisateur, puis `translate-svg` lorsque `features.translateSVG` et `config.svg` sont définis, puis traduction de la documentation, puis `translate-json` lorsque `features.translateJson` et `json[]` sont définis — sauf si ignoré avec `--no-ui`, `--no-svg`, `--no-docs` ou `--no-json`.

**Principales options :** `-l`, `-p` / `-f`, `--dry-run`, `-j`, `-b`, `--force`, `--force-update`, `--check-cache`, `--recheck-glossary-warnings`, `--no-ui`, `--no-svg`, `--no-docs`, `--no-json`

Chaque pipeline activé affiche toujours son propre résumé. À la fin de l'exécution, `sync` imprime un tableau récapitulatif global : une colonne par pipeline, une colonne **Total**, ainsi que tout avertissement relatif à la révision du glossaire ou autre avertissement d'exécution sous le tableau. `--force` efface le cache des segments et le suivi des fichiers pour la documentation, le JSON et le SVG. Cette commande n'est pas transmise à la traduction de l'interface utilisateur ; utilisez `translate-ui --force` ou `sync-ui --force` pour retraduire `strings.json`. `--force-update` s'applique à la documentation, au JSON et au SVG (pas à l'interface utilisateur). `--no-ui`, `--no-svg`, `--no-docs` et `--no-json` ignorent cette étape pour une exécution. `--file` limite les fichiers traduits tout en réécrivant les liens frères plats en utilisant chaque fichier markdown dans le bloc de documentation. `--check-cache` est transmis à la documentation, au JSON et au SVG : il revalide les segments mis en cache pour chaque locale, même lorsque le suivi des fichiers les ignorerait. La phase de documentation transmet également `--emphasis-placeholders` (avec la même signification que `translate-docs`). La commande globale `--debug-failed` écrit les journaux `FAILED-TRANSLATION` sous `cacheDir` pour chaque tentative de modèle rejetée (y compris les solutions de secours des scripts SVG/docs), et pas seulement lorsque tous les modèles de la chaîne échouent. `--prompt-format` n'est pas un indicateur `sync` ; les étapes de documentation et JSON utilisent la valeur par défaut intégrée (`json-array`).

---

<a id="status"></a>
### `status`

**Synopsis :** `ai-i18n-tools status [--max-columns <n>]`

Lorsque `features.translateUIStrings` est activé, affiche la couverture de l'interface utilisateur par locale (`Translated` / `Missing` / `Placeholder issues` / `Total`). `Placeholder issues` compte les lignes dont la traduction stockée renomme, supprime, invente ou redirige un espace réservé. Ensuite, affiche l'état de la traduction Markdown par fichier × locale (sans filtre `--locale` ; les locales proviennent de la configuration). Lorsque `features.translateJson` est activé et que `json[]` est configuré, affiche également l'état du bundle JSON par bloc. Les listes de locales volumineuses sont divisées en tableaux répétés de jusqu'à `n` colonnes de locales (par défaut **9**) afin que les lignes restent étroites dans le terminal.

**Options clés :** `--max-columns`

---

<a id="statistics"></a>
### `statistics`

**Synopsis :** `ai-i18n-tools statistics [--max-columns <n>]`

Affiche les statistiques du cache de documentation et de `strings.json` (mêmes agrégats que Tableau de bord de traduction → Statistiques). `--max-columns` : nombre maximal de colonnes de locales par tableau modèle × locale (par défaut **6**).

**Options clés :** `--max-columns`

**Voir aussi :** [Statistiques du tableau de bord](/fr/guide/translation-dashboard/statistics)

---

<a id="usage"></a>
### `usage`

**Synopsis :** `ai-i18n-tools usage [--since <when>] [--provider <name>] [--model <id>] [--operation <name>] [-l <code>] [--outcome accepted|discarded] [--clear] [--older-than <when>] [--dry-run]`

Affiche les statistiques des appels d'API du modèle enregistré (appels, jetons et coût unique en USD). Le coût est le `usage.cost` du fournisseur lorsqu'il est présent (y compris `0`), sinon `providers.<name>.modelPricing` pour ce modèle, sinon le `providers.<name>.pricing` par défaut du fournisseur, sinon le prix catalogue d'entrée et de sortie models.dev pour cet identifiant de modèle. Un coût signalé et un taux de configuration explicite ne sont jamais remplacés. Un coût inconnu reste `—`, jamais `$0.00`. Les nouveaux appels stockent le montant ; les lignes plus anciennes qui contiennent des jetons mais aucun coût stocké sont estimées lors de l'exécution du rapport. Il s'agit des mêmes agrégats que dans Tableau de bord de traduction → Utilisation et coûts. Les lignes de détail antérieures à sept jours civils UTC sont regroupées dans des `api_totals` mensuels ; les rapports combinent les deux tables. `--since` accepte `YYYY-MM-DD`, une durée (`30m`, `1h`, `6h`, `12h`, `24h`, `7d`, `30d`), ou une fenêtre de mois civil (`1mo`, `2mo`, `3mo`). `--clear` supprime les lignes de détail et les totaux mensuels (`--older-than` est `1mo`, `2mo`, `3mo`, `6mo`, `1y` ou `all` ; `--dry-run` signale le nombre sans supprimer).

**Options clés :** `--since`, `--provider`, `--model`, `--operation`, `-l` / `--locale`, `--outcome`, `--clear`, `--older-than`, `--dry-run`

**Voir aussi :** [Utilisation et coûts du tableau de bord](/fr/guide/translation-dashboard/usage)
