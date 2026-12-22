<a id="cli--models--languages"></a>
# CLI — Modèles et langages

<a id="check-models"></a>
### `check-models`

**Synopsis :** `ai-i18n-tools check-models [--refresh]`

Valide chaque identifiant de modèle configuré par rapport à la liste `GET /models` du fournisseur actif (appartenance et `expiration_date`). Nécessite la clé API de ce fournisseur (aucune pour les fournisseurs sans clé comme Ollama). Quitte avec un code non nul si un identifiant configuré est manquant ou expiré, et respecte le délai d'expiration de la requête résolu (`requestTimeout` ou `requestTimeoutMs` sur le fournisseur, sinon la valeur de niveau supérieur). Lorsque le fournisseur renvoie une tarification (par exemple OpenRouter), affiche également le coût en USD pour 1 million de jetons pour les invites/complétions. Chaque ligne valide affiche également `index`, le même indice de qualité que [`suggest-models`](#suggest-models) (ChrF de languagebench et score Arena, multipliés par 100, avec une décimale), calculé sur les modèles de chat du catalogue chargé par cette commande. Une ligne non classée, ou ne possédant ni ChrF ni Arena, affiche `—`. Lorsque `providers.cheaperinference.zeroDataRetention` est vrai, la vérification utilise `GET /v1/models?zdr=true` et échoue pour tout identifiant absent du catalogue.

Pour OpenRouter, un identifiant listé sans `expiration_date` peut tout de même être inutilisable. `GET /models` conserve la ligne, le prix et les routes API, tandis que `GET /models/<id>/endpoints` est la liste des fournisseurs qui le prennent réellement en charge. Une liste vide équivaut à l'erreur renvoyée par le chat (« aucun fournisseur ne prend plus en charge ce modèle »). `check-models` demande que les points de terminaison documentent chaque identifiant configuré qui est listé et non expiré, et se termine avec un code de sortie non nul lorsque la liste est vide ou que la requête échoue. L'identifiant résolu est affiché lorsque OpenRouter réécrit le slug. `doctor` rapporte le même résultat. `list-models`, `suggest-models` (y compris l'onglet Modèles du tableau de bord) et le filtre qui s'exécute avant la traduction utilisent la même vérification : ces commandes omettent l'identifiant au lieu de faire échouer le processus. Les alias tournants (`~…`), les routeurs `openrouter/…` et les lignes tarifées `-1` ne sont pas vérifiés, car ce document de points de terminaison n'est pas une liste de fournisseurs et le chat accepte toujours l'identifiant. Une vérification réussie du fournisseur est réutilisée pendant six heures à partir de `<cacheDir>/openrouter-serving-providers.json` (généralement `.translation-cache/openrouter-serving-providers.json`). `list-models`, `suggest-models`, `check-models`, `doctor` et le filtre qui s'exécute avant la traduction partagent ce fichier. Un identifiant manquant ou datant de plus de six heures est vérifié à nouveau. Une vérification ayant échoué n'est pas stockée. `--refresh` sur `list-models`, `check-models` et `suggest-models` effectue une nouvelle vérification. `GET /models` est toujours demandé à chaque fois, afin que les prix et les nouvelles lignes restent à jour. Les autres fournisseurs ne disposent pas de cette liste de points de terminaison, ils restent donc sur l'appartenance au catalogue et `expiration_date`.

**Options clés :** `--refresh`

**Voir aussi :** [Modèles d'IA](/fr/guide/ai-models#check-models), [Fournisseurs de LLM](/fr/guide/providers-and-models)

---

<a id="list-models"></a>
### `list-models`

**Synopsis :** `ai-i18n-tools list-models [--refresh]`

Liste tous les modèles annoncés par le fournisseur actif via sa liste `GET /models` (triés par identifiant ; le fournisseur actif suit la clé de configuration `provider`, remplaçable par `-P` / `--provider`). Nécessite la clé API de ce fournisseur (aucune pour les fournisseurs sans clé comme Ollama). Lorsque le fournisseur renvoie une tarification (par exemple OpenRouter), affiche également le coût en USD pour 1 million de jetons pour les invites/complétions, et marque les entrées dépassant `expiration_date`. Chaque ligne affiche également `index`, le même indice de qualité que [`suggest-models`](#suggest-models), calculé sur cette liste. Une ligne expirée, une ligne non dédiée au chat, ou une ligne sans ChrF ni Arena affiche `—`. Lorsque `providers.cheaperinference.zeroDataRetention` est vrai, la liste est `GET /v1/models?zdr=true`. Pour OpenRouter, un identifiant toujours listé mais dont la liste du fournisseur est vide est omis. Une requête de points de terminaison qui échoue conserve cet identifiant et indique que la vérification n'a pas abouti. Voir [check-models](#check-models) pour les routeurs que cette vérification ignore.

**Options clés :** `--refresh`, `-P` / `--provider`

**Voir aussi :** [Modèles d'IA](/fr/guide/ai-models#list-models), [Fournisseurs de LLM](/fr/guide/providers-and-models)

---

<a id="suggest-models"></a>
### `suggest-models`

**Synopsis :** `ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]`

Classe les modèles de chat du fournisseur actif et affiche les meilleurs (8 par défaut). Les colonnes du tableau, dans l'ordre, sont le rang, l'ID du modèle, l'indice (score de qualité multiplié par 100, une décimale), le ChrF mesuré de languagebench, le score Arena mesuré, le prix d'entrée, le prix de sortie, le prix combiné en USD par million de jetons, et le niveau de la frontière. Une mesure manquante est `—`. La commande nécessite la clé API de ce fournisseur (aucune pour les fournisseurs sans clé comme Ollama). Le fournisseur actif suit la configuration `provider` ; remplacez-la par `-P` / `--provider`.

Les candidats proviennent de la liste `GET /models` du fournisseur. Lorsque `providers.cheaperinference.zeroDataRetention` est défini sur true, cette requête est `GET /v1/models?zdr=true`. Les lignes expirées et les lignes hors chat (embeddings, parole, image, vidéo, modération, rerankers) sont exclues. Pour OpenRouter, une ligne dont la liste de fournisseurs est vide, ou dont la vérification de fournisseur échoue, est exclue avant le classement ; elle ne peut donc pas être imprimée ou écrite par `--apply`. Cette omission est silencieuse. Consultez [check-models](#check-models) pour connaître les routeurs pour lesquels cette vérification est ignorée. Si la requête de catalogue échoue, la commande se termine avec le code 1.

L'indice concerne uniquement la qualité : ChrF de languagebench et score Arena. Le prix ne fait pas partie de l'indice. Les identifiants `:batch`, `:free` et `:tee` d'OpenRouter utilisent les scores du modèle de base, tout comme les identifiants `-pro` de GPT-5.6 et GPT-6. `--quality` est la valeur par défaut. Le tri s'effectue par indice, puis par prix mixte le moins cher lorsque deux modèles présentent le même indice. `--price` liste la frontière de Pareto qualité-prix, du moins cher au plus cher. Un modèle est dominé lorsqu'un autre modèle ne coûte pas plus cher et possède au moins le même indice, tout en étant strictement moins cher ou strictement supérieur en indice. Une égalité parfaite sur le prix mixte et l'indice partage le même niveau. Les modèles non dominés sont au niveau 1, puis au niveau 2, et ainsi de suite. Le niveau correspond à cette profondeur, et non à la distance par rapport au meilleur indice. Les modèles sans prix, puis les modèles en dessous du seuil de qualité, suivent la frontière. Passer les deux indicateurs est une erreur. Ne passer aucun des deux signifie privilégier la qualité. Les pondérations optionnelles `modelSuggestion` dans la configuration remplacent le mélange ChrF/Arena et le seuil de qualité de l'un ou l'autre profil. Voir [Configuration](/fr/reference/configuration#modelsuggestion-optional). Le même classement est utilisé par l'[onglet Modèles du tableau de bord](/fr/guide/translation-dashboard/models).

ChrF est la moyenne des lignes `translation_from` et `translation_to` de languagebench dont la métrique est `chrf`, limitée aux `sourceLocale` et `targetLocales` de ce projet. Les paramètres régionaux correspondent à un code de langue languagebench (le sous-tag principal, avec quelques alias tels que `pt-BR` vers `pt` et `zh-Hant` vers `zh` et `yue`). Un ensemble vide utilise `en`. Arena est l'Arena Score global de LMArena, pas Elo.

`--locales` accepte une liste de paramètres régionaux cibles séparés par des virgules, par exemple `hi,zh-Hans`. Chaque paramètre régional obtient son propre tableau. Le score ChrF pour ce tableau concerne uniquement `translation_to` de languagebench : la traduction vers les codes de langue du paramètre régional, à partir du mélange de langues partenaires de languagebench. Il ne s'agit pas d'un score depuis la langue source de ce projet vers cette cible. `zh-Hans` utilise `zh`. `zh-Hant` utilise `zh` et `yue`. Arena reste le score Arena global. L'index à l'échelle du projet, utilisé lorsque `--locales` est omis, fait toujours la moyenne des deux directions. Un `--top` omis vaut 3 dans ce mode et 8 autrement. Un `--top` explicite s'applique à chaque paramètre régional. Les filtres de prix et de delta s'appliquent à chaque liste. L'en-tête nomme le paramètre régional et les codes, par exemple `zh-Hant (into zh, yue)`. `--locales` ne peut pas être combiné avec `--list`. Un paramètre régional répété constitue une erreur. Un paramètre régional sans ChrF vers la langue est tout de même imprimé, avec un avertissement indiquant que l'index est basé uniquement sur Arena.

Le prix combiné est de `(3 × input + output) / 4` USD par million de jetons. Sa source est résolue dans cet ordre : un taux de catalogue non nul, puis les taux d'entrée et de sortie de models.dev, puis le chiffre de coût unique de languagebench. Un prix de catalogue de `0` signifie non tarifé, pas gratuit. Un prix inconnu ne modifie pas l'indice. Sur `--quality`, il est trié en dernier parmi les indices égaux. Sur `--price`, un modèle non tarifé qui dépasse le seuil vient après chaque niveau de frontière.

Un ChrF manquant est trié en dessous du seuil de qualité. Les valeurs de remplacement `0.35` et `0.45` utilisées lorsque ChrF ou Arena est manquant n'affectent que l'indice ; le tableau affiche `—` à la place. La colonne `frontier` est `1` pour un modèle tarifé non dominé qui dépasse le seuil, `2` pour le niveau suivant, et `—` lorsque le modèle n'a pas de prix, est en dessous du seuil, ou est un alias. Deux ID qui partagent ChrF, le score Arena, le prix d'entrée et le prix de sortie sont des alias. L'ID le plus court est conservé, et un ID sans date l'emporte sur un ID daté (`preview-06-05`, `20241022`). Les lignes d'alias restent dans le classement complet et sont exclues du tableau, de `--json` et de `--apply`. `--list` les affiche toujours. Lorsque les lignes affichées incluent un modèle dominé, une ligne sous le tableau nomme le modèle de niveau 1 qui le surpasse.

`--quality` place les modèles qui dépassent le seuil en premier, puis ceux avec un indice plus élevé, puis ceux avec un prix combiné moins cher. `--top` (par défaut `8`, un entier d'au moins 1) limite le tableau, le fragment `--json` et `--apply` ensemble, après les filtres ci-dessous.

`--list` affiche les mêmes colonnes pour les `translationModels` configurés du fournisseur actif, dans cet ordre, et ignore `--top`. La colonne de rang correspond toujours à la place de chaque modèle dans le classement complet. Un identifiant configuré manquant dans le catalogue, expiré ou qui n'est pas un modèle de chat est toujours listé, avec `—` pour les mesures. `--list` ne peut pas être combiné avec `--apply`.

Les lignes d'alias sont supprimées en premier, sauf avec `--list`. `--max-price` conserve ensuite les modèles dont le prix mixte par million de jetons est inférieur ou égal à ce montant en USD. Un modèle sans prix mixte est exclu. `--max-output` conserve ensuite les modèles dont le prix de sortie par million de jetons est inférieur ou égal à ce montant en USD. Un modèle sans prix de sortie est exclu. `--min-delta` parcourt ensuite les lignes restantes et ne conserve un modèle que lorsque son index diffère du modèle conservé précédent d'au moins ce nombre de points. Le premier modèle restant est toujours conservé. Un delta de `0` ne supprime pas de lignes. Les lignes sans index sont exclues lorsque le delta est supérieur à `0`. Les numéros de classement restent ceux de la liste complète. Avec `--list`, le parcours suit l'ordre `translationModels` et conserve les alias. Les trois filtres s'appliquent également à `--json` et `--apply`. Pour une liste de qualité qui sera appliquée, `--max-price` et `--max-output` conservent une solution de secours dans un budget et `--min-delta` supprime un petit pas d'index. Une ligne dominée sous le plafond peut subsister ; la colonne frontière et la ligne sous le tableau l'indiquent. L'[onglet Modèles](/fr/guide/translation-dashboard/models) dispose des trois mêmes contrôles et omet également les alias.

`--json` écrit cet objet sur stdout (à coller dans le bloc fournisseur) et envoie le tableau ainsi que le pied de page d'attribution sur stderr :

```json
{
  "translationModels": ["model-a", "model-b"]
}
```

Avec `--locales`, `--json` écrit ce fragment à la place. Un paramètre régional sans ChrF vers la langue est exclu :

```json
{
  "localeModels": [{ "locale": "hi", "models": ["model-a", "model-b"] }]
}
```

`--apply` copie la configuration actuelle vers un `ai-i18n-tools.config.{timestamp}.backup.json` frère (ou `{name}.{timestamp}.backup.json` lorsque `-c` nomme un autre fichier), puis remplace `providers.<active>.translationModels` par ces identifiants. Une collision de noms ajoute `-2`, `-3`, et ainsi de suite avant `.backup.json`. Si la copie échoue, le fichier de configuration reste inchangé. `uiModels` et `localeModels` restent inchangés. Les scores ne sont pas écrits dans le fichier de configuration. Le bouton **Update config** du tableau de bord sous l'onglet **Project** écrit la même sauvegarde.

`--apply` avec `--locales` utilise cette même sauvegarde, puis effectue un upsert de `providers.<active>.localeModels` pour les paramètres régionaux qui disposent d'un ChrF vers la langue. Une correspondance insensible à la casse remplace les modèles de cette entrée et conserve son orthographe stockée. Un nouveau paramètre régional est ajouté avec l'orthographe que vous avez transmise. `translationModels`, `uiModels` et les autres entrées de paramètres régionaux sont conservés. Un paramètre régional sans ChrF vers la langue est ignoré. Si un paramètre régional est ignoré, la commande se termine avec le code 1 après avoir écrit les autres. Si tous les paramètres régionaux sont ignorés, le fichier n'est pas modifié.

Les vérifications des fournisseurs OpenRouter sont mises en cache sur `<cacheDir>/openrouter-serving-providers.json` pendant six heures. `--refresh` vérifie à nouveau ces identifiants de catalogue et retélécharge également les fichiers de benchmark décrits ci-dessous. `list-models --refresh` et `check-models --refresh` vérifient la liste des fournisseurs sans retélécharger les benchmarks. Voir [check-models](#check-models).

Les données de benchmark sont mises en cache à `<cacheDir>/benchmark-scores.json` (généralement `.translation-cache/benchmark-scores.json`) pendant sept jours. Les jeux de données bruts sont téléchargés à l'exécution et ne sont pas inclus dans le package. `--refresh` retélécharge languagebench, Arena et models.dev. Une source qui échoue pendant `--refresh` n'est pas remplie à partir du cache précédent. Sans `--refresh`, un téléchargement échoué réutilise la tranche mise en cache. Si l'un de languagebench ou Arena échoue, la commande classe avec l'autre et indique quelle source a échoué. Si les deux échouent, elle se termine avec le code 1. Un échec de models.dev laisse les prix du catalogue en place. Le tableau de bord n'a pas de contrôle d'actualisation ; exécutez `--refresh` depuis la CLI, puis rechargez l'onglet Modèles.

Le pied de page attribue languagebench (CC BY-SA 4.0), l'Arena Score de LMArena (CC BY 4.0) et models.dev (MIT).

**Options clés :** `--quality`, `--price`, `--top`, `--locales`, `--json`, `--apply`, `--list`, `--max-price`, `--max-output`, `--min-delta`, `--refresh`, `-P` / `--provider`

**Voir aussi :** [Modèles d'IA](/fr/guide/ai-models), [Onglet Modèles](/fr/guide/translation-dashboard/models)

---

<a id="bench-models"></a>
### `bench-models`

**Synopsis :** `ai-i18n-tools bench-models [--model <ids>] [--text <text> | --file <path>] [--source <locale>] [--target <locale>]`

Évalue chaque modèle configuré en traduisant un échantillon de manière isolée (client à modèle unique, pas de chaîne de secours). Affiche un tableau avec l'ID du modèle, les jetons d'entrée/sortie, le temps de traduction réel, et le coût en USD (`—` pour les fournisseurs qui ne signalent pas le coût), ainsi qu'une ligne de totaux et les échecs par modèle.

Les modèles sont par défaut l'union des ID `translationModels`, `uiModels` et `localeModels` du fournisseur actif (à remplacer par `--model`) ; l'échantillon est par défaut un bloc Markdown anglais intégré (à remplacer par `--text` / `--file`) ; la source/cible sont par défaut la configuration `sourceLocale` et la première locale cible `docs[]`, en revenant à la locale `targetLocales` de niveau supérieur (à remplacer par `--source` / `--target`). Exécute les modèles en parallèle, limité par la configuration `concurrency` (par défaut 4) ; chaque modèle est toujours chronométré individuellement. Nécessite la clé API du fournisseur actif.

**Options clés :** `--model`, `--text`, `--file`, `--source`, `--target`

**Voir aussi :** [Modèles d'IA](/fr/guide/ai-models#bench-models)

---

<a id="list-languages"></a>
### `list-languages`

**Synopsis :** `ai-i18n-tools list-languages [search]`

Liste le catalogue des langues d'interface utilisateur (`data/ui-languages-complete.json`) sous forme de tableau lisible (code, direction du texte, nom anglais, nom natif). Ne nécessite aucune configuration ni clé API. Passez un terme `search` facultatif pour ne conserver que les entrées dont le code, le nom natif, le nom anglais ou la direction le contiennent (insensible à la casse), par exemple `list-languages portuguese`, `list-languages rtl`, `list-languages zh`.
