<a id="glossary"></a>
# Glossaire

Le glossaire assure une terminologie produit cohérente dans toutes les traductions. Les utilisateurs peuvent définir la traduction d'un terme dans une ou plusieurs langues, permettant au modèle d'IA d'utiliser cette traduction prédéfinie au lieu d'en choisir une lui-même. Il peut également être utilisé pour conserver certains termes, tels que les noms de produits, inchangés lors de la traduction dans d'autres langues.

Deux types d'indications sont envoyés au modèle :

- **Lignes de termes** dans `glossary.userGlossary` (et, pour la documentation, le JSON et le SVG, les traductions d'interface utilisateur existantes de chaque bloc `ui` avec `uiGlossary` laissé activé). Une ligne n'est incluse que lorsque ce terme source apparaît dans le texte en cours de traduction.
- **Fichiers de contexte du projet** dans `glossary.contextFiles`. Le brief complet est injecté dans chaque invite d'interface utilisateur, de documentation, de JSON, de SVG et de relecture. Cette section se trouve [ci-dessous](#project-context-files).

<a id="how-the-glossary-works"></a>
## Fonctionnement du glossaire

<a id="where-terms-come-from"></a>
### D'où viennent les termes

| Source | Configuration | Utilisé par |
| --- | --- | --- |
| Catalogues d'interface utilisateur | `ui[].uiGlossary` (booléen, valeur par défaut `true`) — `stringsJson` de ce bloc | `translate-docs`, `translate-json`, `translate-svg` |
| CSV utilisateur | `glossary.userGlossary` | `translate-ui`, `proofread-ui`, `translate-docs`, `translate-json`, `translate-svg` |

`init` pointe `glossary.userGlossary` vers `glossary-user.csv` et ne crée pas ce fichier. Exécutez `glossary-generate` lorsqu'il est manquant, et insérez-y les termes de domaine avant le premier `translate-ui`. Une deuxième traduction d'une chaîne inchangée peut revenir formulée différemment. Le glossaire est ce qui fait que les deux exécutions concordent.

Un bloc avec `uiGlossary: true` réutilise les traductions déjà stockées dans son `strings.json` comme suggestions, afin que la documentation, le JSON et le SVG restent alignés avec l'interface utilisateur. `translate-ui` et `proofread-ui` ne lisent pas ces catalogues — ils ne prennent que les suggestions du CSV utilisateur, de sorte qu'une mauvaise traduction d'interface n'est pas réinjectée comme terme préféré. Définissez `uiGlossary` sur `false` pour un bloc qui ne doit pas influencer les autres pipelines. Lorsque plusieurs blocs partagent un terme source, le premier bloc remplit une locale et les blocs suivants n'ajoutent que les locales encore manquantes. Le CSV utilisateur l'emporte sur tous les catalogues d'interface. Une ligne dont le `locale` est un code spécifique remplace à la fois la ligne `*` et la traduction du catalogue d'interface pour cette locale. Un `locale` de `*` applique la même traduction à chaque locale cible qui n'en possède pas déjà une provenant d'un catalogue d'interface.

Les abréviations compactes des libellés d'interface (un point final tel que `Alm.`, ou une compression courte en un seul mot telle que `Size` → `Tam`) restent disponibles pour la traduction d'interface. Les prompts de documentation les ignorent, afin de ne pas pousser les modèles à inventer des jetons <code v-pre>{{…}}</code> dans le markdown ou le MDX.

Un préfixe de plusieurs mots partagé par deux ou plusieurs clés de catalogue est ajouté comme son propre terme lorsque ce préfixe n'est pas déjà une clé. Pour chaque locale, la traduction est le début partagé de ces traductions de catalogue, coupé à une limite de mot, et seulement lorsque ce début partagé fait au moins quatre caractères. `Cursor Models run out` et `Cursor Models at renewal` peuvent donner `Cursor Models` lorsque les deux chaînes allemandes commencent par `Cursor-Modelle`. Une ligne CSV utilisateur pour la même source remplace cette traduction pré-remplie.

<a id="when-a-term-is-sent"></a>
### Quand un terme est envoyé

La correspondance ne tient pas compte de la casse et s'arrête à une limite de mot (espace ou ponctuation). Les termes les plus longs sont privilégiés, et les correspondances qui se chevauchent sont écartées. Lorsqu'un terme correspond au lot en cours, le prompt reçoit une indication du type `"dashboard" → "Tableau"`. Si cette ligne comporte une note de **Contexte**, la note est ajoutée uniquement pour cette correspondance.

Le **Contexte** est un guide d'utilisation dans la langue source (ce que le terme signifie ou comment l'utiliser). Ce n'est pas une traduction. La modification d'une note de **Contexte**, ou de tout contenu `glossary.contextFiles`, actualise les traductions mises en cache pour la locale concernée lors de la prochaine exécution — vous n'avez pas besoin de `--force`. La modification de la **Traduction** préférée uniquement sur une ligne qui n'est pas **Forcer** conserve le cache existant jusqu'à ce que vous passiez `--force` ou `--force-update`. Une ligne **Forcer** (nouvelle, modifiée ou effacée) invalide le cache uniquement pour les segments dont la source contient ce terme, et seulement lorsque le texte stocké n'inclut pas déjà la traduction forcée. Laissez le **Contexte** vide sur cette ligne pour cette actualisation ciblée ; une note de Contexte actualise toujours la locale entière. Les lignes que vous avez modifiées dans le tableau de bord restent comme `user-edited`.

Les invites de document préfacent les indications du glossaire avec une note sur le libellé requis : les étiquettes d'interface utilisateur citées doivent utiliser la traduction du catalogue, et l'étiquette anglaise ne doit pas subsister. Une étiquette citée est une plage entière en gras, un titre qui est l'étiquette, un texte de lien markdown qui est l'étiquette, du code en ligne ou une ligne qui ne contient que l'étiquette. L'invite indique au modèle de conserver le libellé du catalogue et le balisage environnant, et de ne modifier que la ponctuation autour de l'étiquette. La casse des titres à l'intérieur d'une phrase est de la prose ordinaire, la traduction peut donc s'infléchir (le `Cursor account` hindi peut devenir `कर्सर खाते` plutôt que la forme de dictionnaire `कर्सर खाता`). Cette règle de prose ne s'applique pas aux étiquettes citées. Les paramètres régionaux qui nécessitent une écriture native, comme le hindi, indiquent également au modèle d'écrire les étiquettes d'interface utilisateur visibles par l'utilisateur dans cette écriture ; le latin reste autorisé pour les espaces réservés, le code, les URL, les noms de fichiers et les noms de marque du glossaire.

La traduction Markdown vérifie une étiquette d'interface utilisateur de deux à cinq mots lorsque la source la cite comme la plage entière en gras ou en code en ligne, comme un titre qui est l'étiquette, ou sur une ligne qui ne contient que l'étiquette. Une expression plus longue en gras qui contient le terme est une indication, donc `**Ask for target language**` ne nécessite pas la forme de catalogue de `Target language`. Un titre plus long qui contient le terme n'avertit que lorsque l'expression anglaise est toujours présente dans le titre traduit ; une paraphrase de ce titre est une indication. Un exemple de durée tel que `1 day` qui constitue la cellule entière du tableau en code en ligne reste une indication. Les indications d'un seul mot peuvent toujours être infléchies. Une indication CSV utilisateur qui n'est pas non plus une étiquette d'interface utilisateur reste une indication. La vérification ignore la casse et recherche le libellé du catalogue en tant que sous-chaîne, de sorte qu'une forme infléchie peut toujours échouer. Les cibles allemandes acceptent également l'orthographe du catalogue en majuscules (`Größe` comme `GRÖSSE`). Le code en ligne est restauré textuellement, donc une véritable étiquette d'interface utilisateur laissée en anglais entre accents graves nécessite généralement une modification du balisage source, et non une nouvelle tentative du modèle. Il essaie les modèles configurés restants jusqu'à ce que l'un d'eux conserve le libellé du catalogue ou que la liste des modèles soit épuisée, et il ne divise pas le segment en cas d'échec de l'étiquette. Chaque nouvelle tentative d'étiquette verrouillée nomme l'étiquette anglaise manquante et la traduction de catalogue requise. La retraduction de la révision du glossaire fait de même lorsque le texte mis en cache manque toujours l'étiquette. Si ces tentatives ne manquent que cette vérification, l'exécution conserve la tentative avec le moins d'échecs, écrit le document et met en cache le segment avec un avertissement d'étiquette de glossaire. Le code de sortie reste 0 lorsque le seul problème est cet avertissement.

À la fin de `translate-docs` ou `sync` avec la documentation activée, l'interface de ligne de commande affiche un avertissement de révision de glossaire à l'échelle du projet, même lorsque chaque fichier a été ignoré, par exemple `114 open segments (1 new this run) · 3 decisions need review`. Sur `sync`, cet avertissement fait partie du résumé global après la fin de chaque pipeline. Les segments ouverts et les étiquettes manquantes sont comptabilisés séparément. Le rapport actuel est `glossary-review-current.md` sous `cacheDir`. Les instantanés `glossary-review-*.md` horodatés restent disponibles à la demande. Examinez le backlog avec `glossary-review report` (`--json` pour les agents) ou l'onglet **Glossary Review** du tableau de bord. Si vous ne pouvez pas lire toutes les langues cibles, exécutez `glossary-review check` ou utilisez **Ask a model to review** dans cet onglet. Le modèle configuré classifie chaque avertissement ouvert comme faux positif, vrai positif ou incertain, écrit `glossary-review-llm.md` sous `cacheDir` et affiche un tableau récapitulatif. Transmettez `--model <id>` pour effectuer la révision avec un modèle, ce qui correspond au même choix que dans le menu des modèles du tableau de bord. Ouvrez ce rapport Markdown pour consulter le texte source, les traductions et les justifications. `glossary-review check` reconnaît automatiquement les faux positifs confirmés par le modèle, de sorte que vous n'intervenez que sur les vrais positifs et les cas incertains. `--no-apply-acks` laisse les faux positifs ouverts. `--apply-fixes` enregistre une correction suggérée uniquement lorsqu'elle réussit la validation habituelle. Les cas incertains restent ouverts. L'action **Ask a model to review** du tableau de bord continue d'afficher les verdicts sous forme de conseils tant que vous ne les avez pas reconnus. La vérification appelle le modèle et peut entraîner des coûts.

Un accusé de réception neutralise un faux positif pour le document, la locale, la source, la traduction choisie et le terme attendu exacts. Une correction enregistre le libellé approuvé pour un segment et est appliquée avant la mise en cache ou la sélection du modèle, y compris `--force` et une nouvelle extraction. Aucune de ces actions ne crée de règle `glossary.labelCheckSkips`. Une vérification réussie se résout automatiquement. Laissez les cas incertains ouverts.

`glossary.labelCheckSkips` reste une dérogation pour un terme, une locale et un glob de fichier facultatif. Chaque entrée nomme le `term` anglais, le `locales` à ignorer (`*` signifie chaque locale) et des globs `files` facultatifs. Le terme reste un indice de prompt. `--recheck-glossary-warnings` traduit à nouveau les segments marqués et efface le marqueur lorsque la vérification réussit désormais. `--force` les retraduit avec chaque autre segment, puis réapplique toute correction enregistrée. Le Markdown mis en cache est revérifié lorsque le fichier est traité (`--force-update`) ; un fichier ignoré par le suivi de fichiers est laissé tel quel jusqu'à ce qu'un terme **Force** dans ce fichier soit absent de la sortie, qu'une décision de révision enregistrée nécessite une actualisation de la sortie, ou que `--recheck-glossary-warnings` ouvre un fichier contenant un segment marqué. Une traduction de catalogue qui diffère de la source est requise partout où cette étiquette est citée, y compris pour un nom de produit traduit. Conservez l'orthographe source avec une ligne **Force** dont la traduction est égale à la source uniquement lorsque ce terme n'apparaît pas dans un identifiant de titre, un nom de fichier, une URL, un échantillon délimité ou en tant que mot ordinaire. Sinon, utilisez une ligne non forcée et une note **Context** ; la note ne garantit pas le libellé.

Les décisions enregistrées résident dans `glossary-review.json` à côté de la configuration du projet. Validez ce fichier lorsque l'équipe doit partager des accusés de réception et des corrections. Une modification, une suppression ou un déplacement de la source empêche l'application de l'ancienne décision ; ne l'attachez qu'après avoir examiné le segment actuel. La modification d'un terme de glossaire pertinent suspend la correction correspondante, conserve l'ancien libellé pour examen et utilise le nouveau terme lors de la traduction suivante. `glossary-review audit` analyse les sources actuelles. `glossary-review prune` prévisualise les décisions inutilisées et les supprime uniquement avec `--yes` après une analyse complète.

<a id="force"></a>
### Force

Lorsque **Force** est `true`, `yes` ou `1`, le terme source est extrait du segment brut avant que le modèle ne le voie et la traduction privilégiée est réécrite ensuite. Ce remplacement s'exécute avant que le code délimité, les identifiants de titre, le HTML, les URL, les chemins d'image et le code en ligne ne soient masqués, de sorte que le masque conserve l'étendue réécrite. `homepage-summary.png` devient `Homepage-summary.png`. Le libellé est exact, ce n'est pas une suggestion. La même règle de correspondance la plus longue s'applique.

Une correspondance nécessite des espaces ou de la ponctuation des deux côtés. `-` et `#` sont qualifiés, donc un terme correspond à l'intérieur des slugs et des noms de fichiers. La correspondance ignore la casse, donc forcer Homepage réécrit également « the docs homepage ». Une lettre de chaque côté ne correspond pas (`gethomepage.dev`).

Ne forcez pas un terme qui apparaît dans un identifiant de titre, un nom de fichier, une URL, un exemple délimité ou en tant que mot ordinaire. Utilisez une ligne non forcée plus une note **Context**, et précisez que la note ne garantit pas le libellé. Une suggestion d'un seul mot peut toujours être fléchie. Laissez **Force** vide (ou `false`) lorsque le modèle doit préférer la traduction mais peut toujours la fléchir. Sur une ligne **Force**, laissez **Context** vide pour un rafraîchissement restreint. Une note **Context** rafraîchit chaque segment mis en cache dans cette locale.

<a id="generate-a-glossary"></a>
## Générer un glossaire

`glossary-generate` écrit un CSV vide avec l'en-tête standard. Il utilise `glossary.userGlossary` depuis la config, ou `glossary-user.csv` lorsque cette clé n'est pas définie. Il refuse d'écraser un fichier déjà existant (code de sortie **1**).

```bash
ai-i18n-tools glossary-generate
# or: ai-i18n-tools glossary-generate -o i18n/glossary.csv
```

Faites pointer la config vers le fichier :

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv"
  }
}
```

Vous pouvez également créer le fichier de glossaire CSV directement depuis le tableau de bord. La première action **Ajouter** de l'onglet [Glossaire](/fr/guide/translation-dashboard/glossary) créera le fichier si `glossary.userGlossary` est spécifié et que le fichier n'existe pas déjà. Lorsque `glossary.autoAddUserEditedToGlossary` est défini sur `true` (la valeur par défaut), la correction d'une chaîne d'interface utilisateur dans le tableau de bord peut ajouter cette modification au CSV lors de la prochaine exécution de `translate-ui`. Le tableau de bord sert également d'éditeur pour le glossaire CSV, vous permettant d'ajouter, de modifier ou de filtrer des lignes directement dans l'interface.

<a id="csv-columns"></a>
## Colonnes CSV

Ligne d'en-tête :

```text
Original language string,locale,Translation,Force,Context
```

`en` ou `English` est accepté à la place de `Original language string`. `Notes` est accepté à la place de `Context`. Pour ajouter **Force** ou **Context** à un fichier existant, ajoutez d'abord ces colonnes à l'en-tête. Une ligne plus longue est rejetée.

| Colonne | Signification |
| --- | --- |
| **Chaîne dans la langue d’origine** | Terme ou expression source, dans la locale source |
| **locale** | Code de la locale cible, ou `*` pour toutes les cibles |
| **Traduction** | Traduction préférée |
| **Force** | `true`, `yes` ou `1` pour exiger ce libellé ; sinon, une suggestion |
| **Contexte** | Explication facultative dans la langue source. Envoyée uniquement lorsque ce terme correspond |

<a id="examples"></a>
## Exemples

Un terme produit pour chaque locale, un libellé allemand forcé, et une ligne française qui explique un mot que le modèle pourrait prendre au sens littéral :

```csv
"Original language string","locale","Translation","Force","Context"
"dashboard","*","Tableau","false","The analytics home, not a vehicle panel"
"Save","de","Speichern","true",""
"workspace","fr","espace de travail","false","A user's project container, not an office"
```

Combiné à un brief de projet :

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"],
    "contextMaxChars": 12000
  }
}
```

Référence des champs : [`glossary` dans Configuration](/fr/reference/configuration#glossary). Référence des commandes : [`glossary-generate`](/fr/reference/cli-commands/tools#glossary-generate) et [`glossary-review`](/fr/reference/cli-commands/tools#glossary-review).

<a id="project-context-files"></a>
## Fichiers de contexte de projet

`glossary.contextFiles` est destiné aux directives au niveau du produit qui n'appartiennent pas à une seule ligne CSV : ce qu'est le produit, à qui il est destiné, le ton et les termes faciles à mal traduire. Pointez la configuration vers un ou plusieurs fichiers `.md` / `.txt` relatifs au répertoire de travail ; ils sont concaténés dans l'ordre indiqué et injectés dans chaque invite d'interface utilisateur, de documentation, JSON, SVG et de relecture.

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"]
  }
}
```

Rédigez le brief dans le **paramètre régional source**, maintenez-le bien en dessous de `glossary.contextMaxChars` (par défaut `12000`), et stockez-le en dehors de `docs[].contentPaths`, sauf si vous souhaitez également que ce fichier soit traduit. Voir [`glossary` dans Configuration](/fr/reference/configuration#glossary).

<a id="generate-a-context-file-with-an-ai-agent"></a>
### Générer un fichier de contexte avec un agent IA

Demandez à un agent (Cursor, Claude Code, Copilot, et similaires) de lire le dépôt et de rédiger le brief. Collez une invite comme celle-ci :

```text
Create a translation-context Markdown file for this repository at i18n/product-context.md.

This file is injected verbatim into every ai-i18n-tools translation prompt (UI strings, docs, JSON, SVG, proofread). It must stay in the source language of the project (do not translate it). Translators already receive a glossary of preferred term mappings; this file should explain meaning, audience, and register — not duplicate every glossary row.

Requirements:
- Concise: aim for 1–4 KB, hard limit 8000 characters. No full manuals, README dumps, or changelog history.
- Source-language only. Short headings, bullet lists, and a few example sentences are enough.
- No secrets, API keys, credentials, personal data, internal URLs, or unpublished commercial figures.
- Do not invent product facts. If something is unclear, omit it or mark it as unknown.
- Do not put this file under a path that is also listed in docs[].contentPaths.

Cover, in this order:
1. Product in one paragraph: what it is, who uses it, and the default tone (formal / informal / technical).
2. Domain and disambiguation: terms that look ordinary in English but have a product-specific meaning (for example “dashboard” as an analytics home, not a vehicle panel).
3. Features or areas that change register (billing vs. onboarding vs. admin).
4. Things translators must preserve exactly: brand names, CLI flags, config keys, code identifiers, placeholder tokens.
5. Locale notes only when they affect meaning for every target (for example “use formal you”). Do not list per-locale translations here.

Write only the Markdown file. Afterward, remind me to add it to glossary.contextFiles in ai-i18n-tools.config.json if it is not already listed.
```

Examinez le fichier avant la prochaine exécution de `sync` / `translate-*`. La modification du fichier invalide les traductions mises en cache pour chaque paramètre régional lors de cette exécution, alors maintenez le brief stable une fois que la qualité est bonne.
