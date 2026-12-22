<a id="cli-reference"></a>
# Référence de la CLI

Exécutez `ai-i18n-tools <command> --help` pour chaque indicateur de commande. Les pages de groupe ci-dessous ajoutent un contexte, des options clés et des liens vers des guides de sujet.

La sortie CLI destinée à l'utilisateur commence par un en-tête d'exécution pour la commande, la portée et le mode simulation (dry-run). Chaque phase rapporte ensuite l'état, l'activité, les décomptes significatifs et le temps écoulé, par exemple `Up to date  Docs: README — 9 of 9 targets checked · 00:01` ou `Done  Docs: Website — 18 processed, 702 up to date · 00:07`. Le succès utilise un vert sobre, les avertissements et interruptions utilisent le jaune, et les erreurs utilisent le rouge ; le libellé conserve sa signification sans recourir à la couleur. Les exécutions de traduction maintiennent une zone active compacte sur un TTY. La ligne de phase active commence par un indicateur de chargement en braille pendant que cette phase est en cours, et une transcription complète en texte brut est conservée pour l'intégration continue (CI), les tubes (pipes), `--progress=plain` et `--write-logs`. Les charges utiles lisibles par machine telles que `--json`, la sortie de version et les scripts de complétion restent inchangées.

<a id="command-overview"></a>
## Présentation des commandes

<a id="getting-startedsetup"></a>
### [Premiers pas](setup)

| Commande | Résumé |
|---------|---------|
| [`version`](setup#version) | Affiche la version et l'horodatage de construction de la CLI. |
| [`upgrade`](setup#upgrade) | Mettre à niveau l'installation en cours vers la dernière version publiée. |
| [`init`](setup#init) | Écrivez une configuration de démarrage ; `-t` sélectionne un modèle d'armature. |
| [`doctor`](setup#doctor) | Vérifiez que la configuration, les chemins, les fournisseurs et l'environnement sont prêts à traduire. |
| [`help`](setup#help) | Afficher l'aide pour une sous-commande. |
| [`completions`](setup#completions) | Imprimer, installer ou actualiser les scripts de complétion du shell. |

<a id="models--languagesmodels"></a>
### [Modèles et langues](models)

| Commande | Résumé |
|---------|---------|
| [`check-models`](models#check-models) | Valide les identifiants de modèle configurés par rapport au fournisseur actif. |
| [`list-models`](models#list-models) | Liste les modèles annoncés par le fournisseur actif. |
| [`suggest-models`](models#suggest-models) | Classez les modèles de chat par qualité de traduction ou par prix et rédigez éventuellement `translationModels`. |
| [`bench-models`](models#bench-models) | Benchmark des modèles configurés sur un échantillon de traduction. |
| [`list-languages`](models#list-languages) | Liste le catalogue des langues d'interface utilisateur intégrées. |

<a id="ui-stringsui-strings"></a>
### [Chaînes d'interface utilisateur](ui-strings)

| Commande | Résumé |
|---------|---------|
| [`extract`](ui-strings#extract) | Met à jour `strings.json` à partir de littéraux source et de marqueurs HTML. |
| [`mark-html`](ui-strings#mark-html) | Insère des marqueurs `data-i18n*` dans les fichiers HTML. |
| [`migrate-intlayer`](ui-strings#migrate-intlayer) | Importer les dictionnaires Intlayer `.content.ts` et réécrire les sites `useIntlayer` / `getIntlayer` simples en `t()`. |
| [`translate-intlayer`](ui-strings#translate-intlayer) | Traduire les feuilles de locale manquantes/obsolètes dans les dictionnaires Intlayer `.content.ts` sur place. |
| [`generate-ui-languages`](ui-strings#generate-ui-languages) | Écrit `ui-languages.json` à partir de locales de configuration. |
| [`translate-ui`](ui-strings#translate-ui) | Traduit les chaînes d'interface utilisateur (`strings.json` → JSON de locale). |
| [`sync-ui`](ui-strings#sync-ui) | Extrait, puis traduit les chaînes d'interface utilisateur. |
| [`proofread-ui`](ui-strings#proofread-ui) | Extrait, puis examine les chaînes d'interface utilisateur de la locale source à l'aide d'un LLM. |
| [`export-ui-xliff`](ui-strings#export-ui-xliff) | Exporte `strings.json` vers XLIFF 2.0. |

<a id="documentsdocuments"></a>
### [Documents](documents)

| Commande | Résumé |
|---------|---------|
| [`translate-docs`](documents#translate-docs) | Traduit le markdown, le MDX, `.astro` et les catalogues de framework. |
| [`write-heading-ids`](documents#write-heading-ids) | Insère des lignes d'ancre HTML avant les en-têtes ATX. |
| [`check-markdown`](documents#check-markdown) | Analyse le markdown/MDX pour les problèmes de délimiteur et d'accentuation. |

<a id="json--svgcontent"></a>
### [JSON et SVG](content)

| Commande | Résumé |
|---------|---------|
| [`translate-json`](content#translate-json) | Traduit le JSON imbriqué par blocs de configuration `json[]`. |
| [`translate-svg`](content#translate-svg) | Traduit les fichiers SVG configurés dans `config.svg`. |

<a id="workflows--reportingworkflows"></a>
### [Workflows et rapports](workflows)

| Commande | Résumé |
|---------|---------|
| [`sync`](workflows#sync) | Exécute l'extraction + l'interface utilisateur + le SVG + les documents + le JSON dans un seul pipeline. |
| [`status`](workflows#status) | Affiche la couverture des traductions de l'interface utilisateur, de la documentation et du JSON. |
| [`statistics`](workflows#statistics) | Affiche les statistiques du cache et de `strings.json`. |
| [`usage`](workflows#usage) | Afficher les jetons et les coûts des appels API du modèle enregistrés. |

<a id="cache-maintenancemaintenance"></a>
### [Maintenance du cache](maintenance)

| Commande | Résumé |
|---------|---------|
| [`cleanup`](maintenance#cleanup) | Élimine les lignes de cache obsolètes/orphelines/de paramètres régionaux non configurés et repeuple les problèmes de markdown. |
| [`clean-temp`](maintenance#clean-temp) | Trouve et supprime les sauvegardes `*.log`, `*.tmp` et du cache. |
| [`purge-locale`](maintenance#purge-locale) | Supprimez les lignes de cache et les artefacts générés pour les paramètres régionaux. |

<a id="dashboard--glossarytools"></a>
### [Tableau de bord et glossaire](tools)

| Commande | Résumé |
|---|---|
| [`dashboard`](tools#dashboard) (`dash`) | Lance l'interface utilisateur web du tableau de bord de traduction. |
| [`glossary-generate`](tools#glossary-generate) | Écrit un modèle `glossary-user.csv` vide. |
| [`glossary-review`](tools#glossary-review) | Examiner, accuser réception, corriger et, éventuellement, vérifier la conformité au modèle des avertissements d'interface utilisateur verrouillés. |

<a id="synopsis"></a>
## Synopsis

```bash
ai-i18n-tools version
ai-i18n-tools upgrade [--yes]
ai-i18n-tools init [-t ui-markdown|ui-docusaurus|ui-starlight|ui-vitepress|ui-nextra|ui-fumadocs|ui-astro-website|ui-plain-html|docs-plain-html|docs-markdown|ui-json-bundles|ui-python|ui-python-gettext|ui-python-django|ui-python-flask|ui-dotnet|ui-dotnet-resx] [-o path] [-P <provider>] [--namespace <name>] [--with-readme] [--with-translate-ignore]
ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]
ai-i18n-tools migrate-python-i18n [--write] [--report <path>]
ai-i18n-tools migrate-dotnet-i18n [--write] [--wrap] [--report <path>] [--ui-block <selector>]
ai-i18n-tools help [command]
ai-i18n-tools check-models
ai-i18n-tools list-models
ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]
ai-i18n-tools bench-models [--model <ids>] [--text <text>|--file <path>] [--source <locale>] [--target <locale>]
ai-i18n-tools list-languages [search]
ai-i18n-tools extract
ai-i18n-tools mark-html [paths...] [--write]
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
ai-i18n-tools translate-intlayer [paths...] [-l <codes>] [--ui-block <selector>] [--dry-run] [-j <n>]
ai-i18n-tools generate-ui-languages [--master path] [--dry-run]
ai-i18n-tools translate-ui …
ai-i18n-tools sync-ui …
ai-i18n-tools proofread-ui …
ai-i18n-tools export-ui-xliff …
ai-i18n-tools translate-docs …
ai-i18n-tools write-heading-ids …
ai-i18n-tools check-markdown [-p|--path <path>] [-f|--file <path>] [--json] [--no-cache]
ai-i18n-tools translate-json …
ai-i18n-tools translate-svg …
ai-i18n-tools sync …
ai-i18n-tools status …
ai-i18n-tools statistics …
ai-i18n-tools usage …
ai-i18n-tools cleanup …
ai-i18n-tools clean-temp …
ai-i18n-tools purge-locale -l <code> [-l <code> …] [--dry-run] [-y|--yes] [-f|--force] [--keep-files] [--backup <path>]
ai-i18n-tools dashboard …
ai-i18n-tools glossary-generate
```

<a id="root-and-global-options"></a>
### Options racine et globales

| Option                       | Portée         | Description                                                                               |
|------------------------------|---------------|-------------------------------------------------------------------------------------------|
| `-V` / `--version`           | Programme racine  | Affiche le numéro de version et l'horodatage de compilation (même information que la sous-commande `version`). |
| `-h` / `--help`              | Programme racine  | Affiche l'aide pour le programme racine ou pour une sous-commande lorsqu'utilisé avec un nom de commande.      |
| `-c` / `--config <path>`     | Chaque commande | Chemin du fichier de configuration (par défaut : `ai-i18n-tools.config.json`).                                  |
| `-v` / `--verbose`           | Chaque commande | Journalisation détaillée.                                                                          |
| `-P` / `--provider <name>`   | Chaque commande | Fournisseur LLM actif pour cette exécution ; remplace la clé de configuration `provider`. Doit être configuré sous `providers`. |
| `-L` / `--ui-lang <code>` | Chaque commande | Langue de l'interface utilisateur propre à l'outil (aide de la CLI, journaux/résumés, tableau de bord) ; source de la plus haute priorité. L'option d'aide répertorie les codes fournis. L'omission de `<code>` affiche cette liste et quitte. Voir [Langue de l'interface utilisateur de l'outil](/fr/guide/tool-ui-language). |
| `-w` / `--write-logs [path]` | Commandes sélectionnées | Rediriger la sortie de la console vers un fichier `.log` (chemin par défaut : sous la racine `cacheDir`). Disponible uniquement pour `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync-ui`, `sync` et `cleanup`. Sur un TTY, le journal enregistre toujours la transcription complète en texte brut plutôt que les images de redessin en direct. Les lignes capturées sont stockées sans style ANSI.                |
| `--progress <mode>`          | Commandes de traduction | Affichage de la progression : `auto`, `tty` ou `plain` (par défaut : `auto`). `auto` utilise l'affichage TTY réductible lorsque stdout est un terminal et que `CI` n'est pas défini ; sinon, il conserve le journal ligne par ligne. `tty` revient à `plain` lorsque stdout n'est pas un TTY. S'applique à `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync` et `cleanup`. Sur un TTY, chaque phase se met à jour sur place et laisse une ligne de résultat durable. La sortie brute peut afficher le début et la fin comme des événements distincts et conserve les mêmes détails de transcription qu'une exécution TTY, y compris les raisons de nouvelle tentative, les chemins et les minutages. |
| `--debug-failed` | Commandes de traduction | Écrit les journaux `FAILED-TRANSLATION` sous la racine `cacheDir` pour chaque vérification de traduction ignorée (script, analyse ou qualité incorrects), y compris les solutions de repli — pas seulement lorsque tous les modèles échouent. Les erreurs d'API du fournisseur ou de corps vide s'affichent sur la console (une fois par modèle et par message d'erreur) et n'écrivent pas ces fichiers. S'applique à `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync` et `cleanup`. |

<a id="per-command-help"></a>
### Aide par commande

| Utilisation                            | Description                        |
|----------------------------------|------------------------------------|
| `ai-i18n-tools <command> --help` | Toutes les options pour cette commande.      |
| `ai-i18n-tools help <command>`   | Même sortie que `<command> --help`. |

<a id="target-locales--l----locale"></a>
### Paramètres régionaux cibles (`-l` / `--locale`)

| Commandes | Comportement |
|-----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync`, `sync-ui`, `export-ui-xliff` | `-l` / `--locale <codes>` — codes BCP-47 cibles séparés par des virgules (par exemple, `de,fr,pt-BR`). Si omis, les valeurs par défaut proviennent de la configuration (les blocs `json[]` peuvent également définir `targetLocales` par bloc ; les étapes de l’interface utilisateur utilisent `targetLocales` moins `sourceLocale`). |
| `proofread-ui`                                                                           | `-l` / `--locale <code>` — locale source unique à examiner (par défaut : configuration `sourceLocale`).                                                            |
