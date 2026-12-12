<a id="migrating-from-intlayer-to-source-string-calls"></a>
# Migration d'Intlayer vers les appels de chaînes source

[Intlayer](https://intlayer.org/) est idéal pour les applications qui gèrent les traductions via des dictionnaires de contenu typés ou des systèmes de gestion de traduction. `ai-i18n-tools` cible un flux de travail différent : le code qui utilise des appels de chaînes source tels que `t('English source')`. La chaîne à l'intérieur de `t()` est écrite en `sourceLocale`, qui peut être n'importe quelle langue. L'anglais dans ces exemples n'est qu'un échantillon. En gardant cette chaîne source directement dans le code, cette approche simplifie la maintenance et réduit la complexité. Lorsque ce modèle correspond à vos besoins, `migrate-intlayer` importe vos dictionnaires existants et réécrit automatiquement les sites d'appel compatibles. Il laisse les sites restants inchangés et génère un rapport avec des instructions de remplacement spécifiques, vous permettant de terminer la migration par étapes ou de donner le rapport à un agent de codage IA pour qu'il termine la migration à votre place.

Vous utilisez déjà des fichiers de traduction JSON i18next ? Vous n'avez pas besoin de cette commande de migration ; utilisez plutôt le [pipeline JSON](/fr/guide/json#i18next-namespace-files).

::: tip Traduire en place, ou migrer ?
Cette page fait passer votre application d'Intlayer vers les appels de chaînes source `t()` de ai-i18n-tools, tels que `t('English source')`. La chaîne est écrite en `sourceLocale`, qui peut être n'importe quelle langue. Si vous souhaitez conserver Intlayer à l'exécution et ne remplir que les traductions manquantes, utilisez plutôt [`translate-intlayer`](/fr/guide/translating-intlayer) — il traduit les `*.content.ts` qu'il laisse en place.
:::

<a id="what-migrate-intlayer-does"></a>
## Ce que fait `migrate-intlayer`

1. Analyse les exportations par défaut de `*.content.ts` (feuilles `key` + `content` + `t({ locale: '…' })`).
2. Alimente `ui.stringsJson` et les fichiers par langue sous `ui.flatOutputDir` à partir du texte de la langue source et de toute traduction déjà présente dans le dictionnaire. Les lignes importées n'ont pas de champ `models` (elles n'ont pas été traduites automatiquement lors de cette exécution).
3. Réécrit les sites d'appel **sûrs** :
   - `binding.path.to.leaf.value` → `t('English source')`
   - `binding.path.value.replace('{token}', expr)` → <code v-pre>t('English {{token}}', { token: expr })</code>
4. Laisse les autres utilisations (clés dynamiques, décompositions JSX, `.replace().replace()` chaînés, déstructuration) pour une révision manuelle. Le rapport fournit des suggestions de remplacement et des importations lorsqu'il peut résoudre le texte source. Les feuilles de dictionnaire non prises en charge sont signalées séparément.
5. Exécution à blanc par défaut. Transmettez `--write` pour appliquer l'alimentation du catalogue et les réécritures sûres. Le rapport est toujours généré. Il inclut des candidats au nettoyage, de nouvelles clés de catalogue et un exemple d'amorçage d'exécution.

<a id="migrate-your-project"></a>
## Migrer votre projet

1. Installez `ai-i18n-tools` (voir [Installation](/fr/guide/installation)). Si votre projet n'a pas encore de `ai-i18n-tools.config.json`, initialisez-en un :

   ```bash
   ai-i18n-tools init -P gemini
   ```

Modifiez `sourceLocale` et `targetLocales` pour qu'ils correspondent aux locales déjà présentes dans vos dictionnaires Intlayer, et configurez `ui.sourceRoots`, `ui.stringsJson`, `ui.flatOutputDir` pour pointer vers le code source de votre application et les chemins de catalogue souhaités — les mêmes clés que celles utilisées par `translate-ui`, voir [Chaînes d'interface utilisateur — Étape 1 : Initialisation](/fr/guide/ui-strings/#step-1-initialise).
2. Faites d'abord une simulation : `ai-i18n-tools migrate-intlayer` (sans `--write`). Lisez `migrate-intlayer-report.md` pour voir ce qu'il trouve et quels sites d'appel nécessitent une révision manuelle avant toute modification de fichier.
3. `ai-i18n-tools migrate-intlayer --write` pour initialiser `ui.stringsJson` / `ui.flatOutputDir` et réécrire les sites d'appel sûrs.
4. Transmettez le rapport régénéré `migrate-intlayer-report.md` à un agent de codage IA (recommandé), ou traitez-le vous-même en suivant les étapes :

- Vérifiez à la fois les sections **Révision manuelle** et **Feuilles de dictionnaire non prises en charge**, même si chaque site d'appel détecté a été réécrit. Portez le contenu non pris en charge sans perdre le comportement ou les traductions existantes. Si un mappage n'est pas résolu, conservez le dictionnaire et le code dépendant, puis arrêtez-vous avant le nettoyage ou l'extraction.
   - Recherchez les consommateurs en dehors des chemins analysés. Ne supprimez que les fichiers de dictionnaire, les hooks et les fournisseurs confirmés comme étant inutilisés.
   - Fusionnez l'amorçage dans le module i18n de votre application, en préservant l'initialisation existante. Dans le contrôle de la langue, attendez `loadLocale(next)` puis `i18n.changeLanguage(next)` — le premier appel ne fait qu'enregistrer le bundle plat.
   - Exécutez toujours `ai-i18n-tools extract` avant la compilation. Il écrit `ui-languages.json`, que l'amorçage importe, même si aucune nouvelle chaîne n'a été ajoutée. Examinez le diff du catalogue. Exécutez `ai-i18n-tools translate-ui` uniquement pour les traductions manquantes lorsque vous y êtes autorisé. Un `sync` complet pourrait également traduire des fichiers non liés, y compris le bloc README par défaut.
   - Testez la langue source et une langue migrée. Une fois que plus rien n'importe `intlayer` ou `react-intlayer`, supprimez ces dépendances et recompilez.

<a id="run-the-example"></a>
## Exécuter l'exemple

Les étapes ci-dessus s'appliquent à tout projet Intlayer. L'exemple [intlayer-migration](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/intlayer-migration) les détaille sur une petite application Vite + React avec des cas basiques (réécritures automatiques) et complexes (révision manuelle), afin que vous puissiez voir le rapport et le code d'amorçage à l'exécution avant de l'essayer sur votre propre code. `intlayer-pristine/` n'est jamais modifié ; `src/` est la copie de travail.

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
pnpm reset
pnpm migrate:dry
pnpm migrate:write
```

Transmettez `migrate-intlayer-report.md` à un agent de codage IA (ou modifiez vous-même les fichiers signalés). Adaptez le module d'exécution du rapport pour `src/i18n.ts` et suivez les vérifications de nettoyage ci-dessus. Le script de traduction de l'exemple peut appeler votre fournisseur.

```bash
pnpm i18n:sync
pnpm dev
```

`pnpm i18n:sync` exécute d'abord `extract`, qui écrit `ui-languages.json`. Le bootstrap importe ce fichier, démarrez donc l'application uniquement après l'extraction. Ne modifiez pas manuellement `strings.json`, les fichiers de paramètres régionaux à plat, ni `ui-languages.json`.

`pnpm reset` recopie `intlayer-pristine/` sur `src/` et efface les catalogues générés afin que vous puissiez recommencer.

Procédure complète : [examples/intlayer-migration/README.md](https://github.com/wsj-br/ai-i18n-tools/blob/main/examples/intlayer-migration/README.md).

<a id="command"></a>
## Commande

```bash
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
```

Nécessite `ui.stringsJson` et `ui.flatOutputDir` dans la configuration (identique à `translate-ui`). N'appelle pas de LLM.

| Option | Signification |
| --- | --- |
| `[paths...]` | Fichiers/répertoires/globs à scanner (par défaut : `ui.sourceRoots`) |
| `--write` | Initialiser le catalogue et réécrire les sites d'appel sûrs (par défaut : exécution à blanc) |
| `--report <path>` | Chemin du rapport (par défaut : `migrate-intlayer-report.md`) |
| `--content-glob <glob>` | Motif glob de nom de fichier de dictionnaire (par défaut : `**/*.content.ts`) |
| `--t-import <specifier>` | Spécificateur d'importation pour `t()` généré (par défaut : `./i18n` relatif si `src/i18n.ts` existe, sinon `i18next`) |

Après `--write`, suivez les instructions de la section [Migrer votre projet](#migrate-your-project). Ne modifiez pas manuellement `strings.json`, les fichiers de langue plats ou `ui-languages.json`.

**Voir aussi :** [CLI — Chaînes d'interface utilisateur](/fr/reference/cli-commands/ui-strings#migrate-intlayer), [Connecter i18next](/fr/guide/ui-strings/i18next-runtime)
