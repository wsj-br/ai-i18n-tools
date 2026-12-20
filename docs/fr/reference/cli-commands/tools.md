<a id="cli--dashboard--glossary"></a>
# CLI — Tableau de bord et glossaire

<a id="dashboard"></a>
### `dashboard`

**Synopsis :** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

Lancez le tableau de bord de traduction (interface web locale pour les segments de cache, `strings.json`, le glossaire, les échecs, les statistiques, l'utilisation et les suggestions de modèles). Le port par défaut est **8675** (il tente le port suivant s'il n'est pas disponible). Avec `--no-open`, le navigateur par défaut ne s'ouvre pas automatiquement. `dash` est un alias équivalent. L'alias obsolète `editor` fonctionne toujours mais affiche un avertissement. L'en-tête du tableau de bord et le titre de l'onglet du navigateur ajoutent le dossier du projet après le nom du tableau de bord.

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
