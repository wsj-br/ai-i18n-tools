<a id="ai-models"></a>
# Modèles d'IA

Un modèle est un système nommé sur votre fournisseur, tel que `google/gemini-2.5-flash` ou `gpt-5-mini`. `init` écrit une liste `translationModels` de démarrage pour le fournisseur que vous avez choisi. Considérez cette liste comme un point de départ.

Choisissez la liste pour ce projet avec `suggest-models`, ou avec le même classement dans le tableau de bord de traduction sous **Modèles**. Les deux classent les modèles de chat du fournisseur actif à partir de benchmarks publiés et peuvent écrire le résultat dans `translationModels`. Configurez d'abord le fournisseur et sa clé d'API : [Fournisseurs de LLM](/fr/guide/providers-and-models).

<a id="start-with-a-ranked-list"></a>
## Commencer avec une liste classée

<a id="from-the-command-line"></a>
### Depuis la ligne de commande

`suggest-models` classe les modèles de chat actuellement proposés par le fournisseur actif et affiche un tableau récapitulatif. L'onglet **Models** utilise cette même liste. Pour OpenRouter, une ligne qui n'est desservie par aucun fournisseur, ou dont la vérification du fournisseur échoue, est exclue avant le classement ; elle ne peut donc pas être affichée ou écrite avec `--apply`.

```bash
ai-i18n-tools suggest-models
ai-i18n-tools suggest-models --top 10 --max-price 6
```

`--quality` et `--price` déterminent l'ordre de ce tableau. `--quality` est la valeur par défaut. Passer les deux options simultanément génère une erreur.

Les deux ordres maintiennent un seuil de qualité minimal. Un modèle sans mesure ChrF, ainsi que tout modèle trop éloigné du meilleur score ChrF mesuré, est classé après les modèles qui atteignent ce seuil. `--quality` utilise un seuil plus strict que `--price`. Les pourcentages, ainsi que la formule de l'index, sont détaillés dans [How the ranking chooses](#how-the-ranking-chooses).

`--quality` effectue un tri par index, du plus élevé au plus bas, et départage les égalités par le prix mixte le plus bas. L'index correspond au score ChrF de languagebench et à l'Arena Score, multipliés par 100. Un index plus élevé indique une meilleure adéquation avec les langues de ce projet. Dans cet ordre, la colonne [frontier](#reading-the-frontier-column) sert d'étiquette.

`--price` effectue un tri par niveau de [frontier](#reading-the-frontier-column) : niveau 1 du moins cher au plus cher, puis niveau 2 de la même manière, et ainsi de suite. Chaque étape du niveau 1 coûte plus cher et possède un index plus élevé.

Les colonnes sont : rang, identifiant du modèle, index, ChrF mesuré, Arena Score mesuré, prix d'entrée, prix de sortie, prix mixte en USD pour 1 million de jetons, et niveau de frontier. Une mesure manquante est indiquée par `—`. Un identifiant qui répète le ChrF, l'Arena Score, le prix d'entrée et le prix de sortie d'une autre ligne est exclu de ce tableau. `--list` l'affiche tout de même.

Enregistrer cette liste dans la configuration lorsque le tableau semble correct :

```bash
ai-i18n-tools suggest-models --apply
ai-i18n-tools suggest-models --apply --top 10 --max-price 6
```

`--apply` remplace `providers.<active>.translationModels`. Il copie d'abord la configuration actuelle vers un fichier `ai-i18n-tools.config.{timestamp}.backup.json` associé. `uiModels` et `localeModels` restent inchangés.

`--top` (8 par défaut) définit le nombre d'identifiants inclus dans le tableau et `--apply`. Le premier identifiant est celui que la traduction tente d'utiliser en priorité.

`--max-price`, `--max-output` et `--min-delta` réduisent cette liste avant `--top`. Les plafonds de prix permettent de conserver une solution de secours respectant le budget. `--min-delta` supprime un modèle dont l'index n'est qu'à une faible distance de celui conservé au-dessus.

`--locales hi,zh-Hans` classe chaque locale cible individuellement. Avec `--apply`, il écrit ces identifiants dans `localeModels`. La valeur par défaut de `--top` dans ce mode est 3.

Le ChrF pour une locale correspond au score « vers la langue » de languagebench (`translation_to`) pour les codes de langue de cette locale. Il fait la moyenne de la traduction vers cette langue à partir des langues partenaires de languagebench, qui incluent davantage de langues que la locale source de ce projet. L'index global du projet, utilisé lorsque `--locales` est omis, fait la moyenne de la traduction vers et depuis les langues du projet. Une locale sans ChrF « vers la langue » est ignorée avec `--apply`.

<a id="from-the-dashboard"></a>
### Depuis le tableau de bord

L'onglet **Modèles** affiche le même classement, avec une case à cocher sur chaque ligne.

```bash
ai-i18n-tools dashboard
```

Ouvrez **Models**. **Project** correspond à la liste `translationModels`. **+** ajoute un onglet de locale qui classe les modèles pour cette locale et peut écrire `localeModels`.

Choisissez **Quality** ou **Price**. **Quality** correspond à `--quality`. **Price** correspond à `--price`. Cochez les lignes souhaitées. Les lignes cochées, de haut en bas, déterminent l'ordre dans lequel la traduction effectuera ses tentatives.

**Update config** demande une confirmation, écrit le même type de sauvegarde et enregistre cet ordre. **Copy JSON** place le fragment JSON correspondant dans le presse-papiers si vous préférez le coller vous-même. **Remove locale** supprime cette entrée `localeModels`.

**Max blended price**, **Max output price** et **Min index delta** correspondent à `--max-price`, `--max-output` et `--min-delta`. Contrôles et colonnes : [Models tab](/fr/guide/translation-dashboard/models).

<a id="how-the-ranking-chooses"></a>
### Comment le classement effectue son choix

La liste est un classement de référence du catalogue de chat en direct du fournisseur. La première exécution télécharge trois jeux de données publics et peut prendre un certain temps. Les exécutions ultérieures réutilisent le cache de 7 jours.

| Signal            | Contribution                                                 | Source                                                                                            |
| ----------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| ChrF              | Qualité de traduction pour les langues de votre projet       | [languagebench](https://huggingface.co/spaces/fair-forward/languagebench) (CC BY-SA 4.0)          |
| Arena Score | Préférence globale issue de comparaisons directes | [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0) |
| USD par million de jetons | Prix d'entrée, de sortie et combiné `(3 × input + output) / 4` | Le catalogue du fournisseur lorsqu'il publie les tarifs, sinon [models.dev](https://models.dev/) (MIT) |

À partir de ces signaux, le classement dérive deux valeurs pour chaque modèle candidat : l'index (ChrF et Arena Score) et le niveau de [Pareto frontier](https://en.wikipedia.org/wiki/Pareto_frontier) (index par rapport au prix mixte).

ChrF utilise les scores de traduction de languagebench pour vos `sourceLocale` et `targetLocales`. Les paramètres régionaux correspondent à un code de langue languagebench : le sous-tag principal, avec des alias tels que `pt-BR` vers `pt` et `zh-Hant` vers `zh` et `yue`. L'index du projet fait la moyenne de la traduction vers et depuis ces langues. Un classement `--locales` utilise uniquement la traduction vers la locale sélectionnée. Un modèle qui traduit bien ces langues surpasse celui qui n'obtient de bons scores qu'en général.

Les modèles d'embeddings, d'image, de parole et autres modèles non-chat sont ignorés, tout comme les identifiants ayant dépassé leur date d'expiration.

L'index pondère ChrF (55 % par défaut) et Arena Score (45 % par défaut). Chacun est normalisé par rapport au score le plus élevé du catalogue de chat du fournisseur, puis combiné et arrondi à une décimale sur une échelle de 0 à 100. Des valeurs de remplacement (`0.35` pour ChrF, `0.45` pour Arena) comblent une mesure manquante dans cette somme. Le tableau affiche toujours `—`.

Les identifiants OpenRouter qui ajoutent `:batch`, `:free` ou `:tee` utilisent les mêmes scores ChrF et Arena que l'identifiant de base. La variante conserve son propre prix. À partir de GPT-5.6, un identifiant OpenAI `-pro` correspond au même modèle en mode de raisonnement pro ; il utilise donc les scores de l'identifiant de base lorsque les benchmarks n'ont pas évalué le slug `-pro` séparément.

Le seuil de qualité est un ChrF minimum : 70 % du meilleur ChrF du pool de candidats pour `--quality`, et 60 % pour `--price`. Les modèles en dessous du seuil, y compris tout modèle sans mesure ChrF, sont triés après les modèles qui le dépassent et affichent `—` dans la colonne frontier. Les poids et seuils personnalisés optionnels se trouvent dans [`modelSuggestion`](/fr/reference/configuration#modelsuggestion-optional).

Deux identifiants qui partagent le même ChrF, Arena Score, prix d'entrée et prix de sortie sont des alias. Les suggestions conservent l'identifiant le plus court, et un identifiant sans date plutôt qu'un identifiant qui en contient une, comme `preview-06-05` ou `20241022`. Les autres identifiants restent dans le classement complet, donc `--list` peut toujours afficher un alias configuré. Ils sont exclus du tableau, `--json` et `--apply`.

<a id="reading-the-frontier-column"></a>
#### Lecture de la colonne frontière

La colonne frontier est un niveau. Un modèle est dominé lorsqu'un autre modèle ne coûte pas plus cher (prix mixte) et a au moins le même index, et est strictement moins cher ou strictement plus élevé sur l'index. Le niveau correspond à la longueur de cette chaîne. Deux lignes peuvent afficher `3` et `4` tout en restant à un point du modèle de niveau 1 qui les surpasse toutes deux. Sur `--quality`, la colonne est une étiquette. Sur `--price`, il s'agit de l'ordre de tri.

- `1` signifie qu'aucun autre modèle n'est à la fois moins cher et mieux classé sur l'index. Sur `--price`, le niveau 1 va du moins cher au plus cher, et chaque étape coûte plus cher et a un index plus élevé. `--min-delta` masque une étape qui n'apporte qu'un gain mineur.
- `2` signifie que le modèle est dominé, mais uniquement par des modèles de niveau 1. La ligne sous le tableau nomme le modèle de niveau 1 qui surpasse chaque ligne dominée. Survolez la valeur dans le tableau de bord pour voir le même modèle.
- `3` et supérieur suivent la même règle une étape plus bas.
- `—` signifie que le modèle n'a pas de prix, qu'il est en dessous du seuil de qualité, ou qu'il est un alias d'une autre ligne. Cette ligne est exclue de la comparaison de niveau.

Le niveau 1 est un contrôle d'efficacité : rien d'autre n'est à la fois strictement moins cher et plus performant. Un niveau supérieur peut toujours figurer sur la liste. La diversité des fournisseurs, les limites de débit, la latence et la fenêtre contextuelle ne font pas partie de l'indice, et un mécanisme de repli vers un autre fournisseur reste utile lorsqu'un modèle de niveau 1 est soumis à des limites de débit ou rejette un lot. Un autre identifiant pour le même modèle n'aide pas à cela.

Une égalité exacte qui n'est pas un alias (le même prix combiné et le même indice, avec des prix de jetons ou des scores différents) partage le même niveau. L'indice est comparé tel qu'affiché dans le tableau, arrondi à une décimale.

Les niveaux sont calculés sur l'ensemble du catalogue, donc `--max-price`, `--max-output`, `--min-delta` et `--top` masquent des lignes sans les renuméroter. Un modèle de niveau 1 dans la liste complète reste de niveau 1 après un plafonnement de prix. `--max-price` supprime les modèles dépassant un budget mixte, et `--max-output` supprime les modèles dépassant un budget de sortie. Aucun des deux ne supprime toutes les lignes dominées sous le plafond. La colonne frontière et la ligne sous la table les indiquent.

`suggest-models --refresh` retélécharge les jeux de données. Rechargez ensuite l'onglet **Modèles**.

Tous les indicateurs, y compris `--json`, `--list` et la formule de score : [suggest-models](/fr/reference/cli-commands/models#suggest-models).

<a id="why-the-list-has-more-than-one-model"></a>
## Pourquoi la liste contient plus d'un modèle

<a id="model-fallback-chain"></a>
### Chaîne de secours des modèles

`translationModels` est une liste ordonnée. L'interface en ligne de commande essaie le premier modèle. En cas d'échec d'une requête, d'une réponse qu'elle ne peut pas analyser ou d'un texte dans le mauvais système d'écriture, elle essaie l'ID suivant pour ce lot.

Un seul identifiant est un point de défaillance unique. Un modèle peut expirer, renvoyer du texte que cet outil rejette, ou traduire correctement une langue et mal une autre. Un cas courant est l'hindi romanisé où `hi` attend le devanagari. La sortie romanisée est rejetée pour les paramètres régionaux à script natif. Un paramètre régional qui doit rester romanisé nécessite un sous-tag `-Latn` explicite, tel que `hi-Latn`.

C'est pourquoi la liste contient plusieurs identifiants, les plus forts en premier. L'ordre dans la liste est l'ordre dans lequel la traduction est tentée.

**Niveaux de résolution** (dédupliqués, ordre préservé) :

| Pipeline                                     | Ordre                                                     |
| -------------------------------------------- | --------------------------------------------------------- |
| UI (`translate-ui`, pluriels, `proofread-ui`) | `localeModels(locale)` → `uiModels` → `translationModels` |
| Documents, JSON, SVG | `localeModels(locale)` → `translationModels` |

La plupart des projets ne définissent que `translationModels`. Les deux autres listes sont utilisées lorsqu'un type de texte ou une langue doit essayer d'autres modèles en premier.

**Chaînes d'interface.** `uiModels` facultatif est tenté après toute substitution par paramètres régionaux correspondante et avant `translationModels`. Le texte de l'interface est court et visible, il est donc courant de diviser la chaîne en utilisant un modèle plus puissant pour cette partie. `suggest-models --apply` écrit uniquement `translationModels`.

**Un seul paramètre régional.** Le paramètre facultatif `localeModels` mappe une étiquette BCP-47 sur des modèles essayés en premier pour ce paramètre régional dans chaque pipeline (`pt-br` correspond à `pt-BR`). Le japonais, le coréen et le chinois donnent souvent de meilleurs résultats avec des modèles adaptés à ces écritures, tels que `z-ai/glm-5.3` et `minimax/minimax-m2.7`, qu'avec un modèle de secours générique. Lorsqu'aucune entrée ne correspond, seuls les niveaux de pipeline supérieurs s'appliquent.

Exemple (OpenRouter). Les ID montrent la forme des trois listes. Prenez `translationModels` dans `suggest-models` ou dans l'onglet **Modèles**. Ajoutez `uiModels` ou `localeModels` lorsque le texte de l'interface utilisateur ou un paramètre régional a besoin de sa propre chaîne.

```json
{
  "provider": "openrouter",
  "providers": {
    "openrouter": {
      "translationModels": [
        "google/gemini-2.5-flash",
        "deepseek/deepseek-v4-flash",
        "openai/gpt-5-mini"
      ],
      "uiModels": ["anthropic/claude-sonnet-latest", "openai/gpt-5.4"],
      "localeModels": [
        { "locale": "ja", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "ko", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hans", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hant", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] }
      ]
    }
  }
}
```

Listes prédéfinies de `init`, et les champs `provider` et `providers` : [Configuration](/fr/reference/configuration#provider-and-providers).

<a id="check-list-and-benchmark"></a>
## Vérifier, lister et évaluer

Une fois la liste dans la configuration, ces commandes l'inspectent. La traduction peut s'exécuter avant que vous ne les utilisiez.

<a id="check-models"></a>
### `check-models`

Confirme que chaque ID configuré est toujours proposé par le fournisseur actif.

```bash
ai-i18n-tools check-models
ai-i18n-tools check-models --refresh
```

Il appelle le point de terminaison `GET /models` du fournisseur, vérifie chaque identifiant dans `translationModels`, `uiModels` et `localeModels`, signale les identifiants manquants ou dépassant `expiration_date`, et se termine avec un code non nul si un identifiant configuré est invalide. Lorsque le fournisseur publie les prix (ce que font OpenRouter et Cheaper Inference), il affiche également le coût en USD pour 1 million de jetons. Chaque ligne valide inclut `index`, le même index que `suggest-models`. Une ligne qui n'est pas classée, ou qui n'a ni ChrF ni Arena, affiche `—`.

OpenRouter peut conserver une ligne après que chaque fournisseur a cessé de la servir. `expiration_date` reste vide, et le chat échoue alors avec "no provider serves this model anymore." La liste des fournisseurs est `GET /models/<id>/endpoints`, pas la ligne sur `GET /models`. `check-models`, `doctor`, `list-models`, `suggest-models` et le filtre qui s'exécute avant la traduction utilisent tous cette liste de fournisseurs.

`check-models` et `doctor` rejettent un identifiant configuré dont la liste est vide. `list-models` et `suggest-models` l'omettent des modèles disponibles. Les alias dynamiques (`~…`), les routeurs `openrouter/…` et les lignes tarifées `-1` restent, car ce document de points de terminaison n'est pas une liste de fournisseurs et le chat accepte toujours l'identifiant.

Une vérification réussie du fournisseur est réutilisée pendant six heures à partir de `<cacheDir>/openrouter-serving-providers.json`. `--refresh` sur `list-models`, `check-models` et `suggest-models` effectue une nouvelle vérification.

<a id="list-models"></a>
### `list-models`

Affiche le catalogue annoncé par le fournisseur, trié par id. Utilisez cette commande pour rechercher un id omis par le classement. Chaque ligne inclut le même index que `suggest-models`. Pour OpenRouter, un id qui est toujours listé mais dont la liste des fournisseurs est vide est omis. Les lignes expirées sont conservées et marquées `[expired]`, avec `—` pour l'index. Une ligne ne contenant ni ChrF ni Arena affiche également `—`.

```bash
ai-i18n-tools list-models
ai-i18n-tools list-models --refresh
```

<a id="bench-models"></a>
### `bench-models`

Traduit un échantillon via chaque modèle configuré individuellement, et affiche les jetons d'entrée et de sortie, le temps d'horloge et le coût en USD. `suggest-models` utilise les scores publiés ci-dessus. `bench-models` appelle les modèles, elle consomme donc du crédit d'API et affiche la latence et le prix sur votre compte.

```bash
ai-i18n-tools bench-models
```

Chaque ID unique de `translationModels`, `uiModels` et `localeModels` s'exécute sans solution de secours. Remplacez l'échantillon ou les ID pour une comparaison spécifique :

```bash
ai-i18n-tools bench-models --text "Hello world" --source en --target de --model openai/gpt-5-mini,google/gemini-2.5-flash
```

Détails de la commande : [CLI — Modèles et langues](/fr/reference/cli-commands/models).

<a id="further-reference"></a>
## Référence complémentaire

- [Fournisseurs LLM](/fr/guide/providers-and-models) — préréglages, clés API et changement de fournisseur avec `-P`.
- [Onglet Modèles](/fr/guide/translation-dashboard/models) — le même classement dans le tableau de bord.
- [Configuration](/fr/reference/configuration#provider-and-providers) — `provider`, `providers`, `translationModels`, `uiModels`, `localeModels`, délais d'expiration et tarifs.
- [suggest-models](/fr/reference/cli-commands/models#suggest-models) — indicateurs, filtres et formule de score.

::: info Sources de référence externes
Les scores sont calculés à partir de sources de données externes :

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench) sous licence CC-BY-SA-4.0,
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) sous licence CC-BY-4.0, et
- les prix de [models.dev](https://models.dev/) sous licence MIT.
:::
