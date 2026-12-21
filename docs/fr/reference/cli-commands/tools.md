<a id="cli--dashboard--glossary"></a>
# CLI — Tableau de bord et glossaire

<a id="dashboard"></a>
### `dashboard`

**Synopsis :** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

Lancez le tableau de bord de traduction (interface web locale pour les segments de cache, `strings.json`, glossaire, révision du glossaire, échecs, statistiques, utilisation et suggestions de modèles). Port par défaut **8675** (réessaie sur le port suivant s'il n'est pas disponible). Avec `--no-open`, le navigateur par défaut ne s'ouvre pas automatiquement. `dash` est un alias équivalent. L'alias obsolète `editor` fonctionne toujours mais affiche un avertissement. L'en-tête du tableau de bord et le titre de l'onglet du navigateur ajoutent le dossier du projet après le nom du tableau de bord.

Si le fournisseur actif nécessite une clé API et qu'elle est manquante, la commande affiche le nom de la variable d'environnement requise et se termine avec le code de sortie **1** avant de démarrer le serveur. Les fournisseurs qui ne nécessitent pas de clé, comme Ollama, peuvent démarrer sans.

**Options clés :** `-p` / `--port`, `--no-open`

**Voir aussi :** [Tableau de bord de traduction](/fr/guide/translation-dashboard/)

---

<a id="glossary-generate"></a>
### `glossary-generate`

**Synopsis :** `ai-i18n-tools glossary-generate [-o <path>]`

Écrit un modèle `glossary-user.csv` vide. Refuse d'écraser un fichier existant (quitte avec le code **1**).

**Options clés :** `-o` / `--output`

`-o` : remplace le chemin de sortie (par défaut : `glossary.userGlossary` de la configuration, ou `glossary-user.csv`).

**Voir aussi :** [Glossaire](/fr/guide/glossary), [Glossaire du tableau de bord](/fr/guide/translation-dashboard/glossary)

---

<a id="glossary-review"></a>
### `glossary-review`

**Synopsis :** `ai-i18n-tools glossary-review <report|check|ack|fix|undo|attach|audit|prune>`

Inspectez et maintenez les avertissements des étiquettes d'interface verrouillées. `report`, `ack`, `fix`, `undo`, `attach`, `audit` et `prune` n'appellent pas de modèle. `report` écrit `glossary-review-current.md` sous `cacheDir` et affiche du Markdown par défaut. `--json` affiche le même instantané pour les agents. `--locale`, `--path` et `--status` filtrent le rapport. `--snapshot` écrit également un fichier Markdown horodaté. `--dry-run` affiche sans écrire de rapports ni de décisions.

`check` demande au modèle configuré de classer chaque avertissement ouvert comme faux positif, vrai positif ou incertain. Il écrit `glossary-review-llm.md` sous `cacheDir` et affiche un tableau récapitulatif. Ouvrez ce rapport Markdown pour consulter le texte source, les traductions, les raisons et les corrections suggérées. `--locale` et `--path` limitent la vérification. `--model` effectue la révision uniquement avec ce modèle, en correspondance avec le menu du modèle de révision du glossaire du tableau de bord. Sans `--model`, la vérification utilise la chaîne de secours `translationModels` configurée. `--dry-run` compte les avertissements ouverts sans appeler de modèle. `--json` affiche les verdicts. `check` acquitte automatiquement les faux positifs confirmés par le modèle. `--no-apply-acks` laisse ces faux positifs ouverts. `--apply-fixes` enregistre une correction suggérée uniquement lorsqu'elle réussit la validation habituelle. Les vrais positifs et les cas incertains restent ouverts. L'appel peut entraîner des coûts.

`ack <ids...>` reconnaît les problèmes ouverts. `fix <id> --text <translation>` enregistre une correction validée pour un segment. `undo <ids...>` supprime les décisions enregistrées. `attach <id> --path <path> --source-hash <hash>` attache une décision enregistrée à un segment source révisé. `audit` analyse les sources actuelles. `prune` prévisualise les décisions inutilisées et les supprime uniquement avec `--yes` après une analyse complète.

`--revision` rejette un `glossary-review.json` obsolète. `--dry-run` valide une décision sans l'écrire. `--recheck-glossary-warnings` reste un indicateur de traduction et peut appeler le modèle.

**Voir aussi :** [Glossaire](/fr/guide/glossary), [Révision du glossaire](/fr/guide/translation-dashboard/glossary-review)
