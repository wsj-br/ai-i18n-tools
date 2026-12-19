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

La traduction Markdown vérifie une étiquette d'interface utilisateur de deux à cinq mots lorsque la source la cite comme l'intégralité d'une étendue en gras ou en code intégré, dans un titre, ou sur une ligne qui ne contient que cette étiquette. Une phrase en gras plus longue qui contient le terme est un indice, donc `**Ask for target language**` n'exige pas la forme de catalogue de `Target language`. Les indices d'un seul mot peuvent toujours être fléchis. Un indice CSV utilisateur qui n'est pas également une étiquette d'interface utilisateur reste un indice. La vérification ignore la casse et recherche le libellé du catalogue comme une sous-chaîne, de sorte qu'une forme fléchie peut toujours être manquée. Elle essaie le modèle suivant jusqu'à ce que la même erreur de qualité se soit produite trois fois ou que la liste des modèles soit épuisée, et elle ne divise pas le segment pour une étiquette manquante. Si ces tentatives ne manquent que cette vérification, l'exécution conserve la tentative avec le moins de manques, écrit le document et met en cache le segment avec un avertissement d'étiquette de glossaire. Le résumé liste ces avertissements, et `cacheDir` reçoit `glossary-review-*.md`, une invite que vous pouvez coller à une IA pour marquer chaque manque comme un faux positif ou un vrai manque. Le code de sortie reste 0 lorsque le seul problème est cet avertissement.

Un faux positif peut être ignoré avec `glossary.labelCheckSkips` dans la configuration du projet (l'onglet Glossaire du tableau de bord modifie la même liste). Chaque entrée nomme le `term` anglais, la `locales` à ignorer (`*` signifie toutes les locales) et des globs `files` optionnels. Le terme reste une suggestion d'invite. `--recheck-glossary-warnings` traduit à nouveau les segments signalés et efface le signalement lorsque la vérification réussit désormais. `--force` les retraduit avec chaque autre segment. Le markdown mis en cache est revérifié lorsque le fichier est traité (`--force-update`) ; un fichier ignoré par le suivi de fichiers est laissé tel quel jusqu'à ce qu'un terme **Force** dans ce fichier soit absent de la sortie, ou jusqu'à ce que `--recheck-glossary-warnings` ouvre un fichier contenant un segment signalé. Une traduction de catalogue différente de la source est requise partout où cette étiquette est citée, y compris pour un nom de produit traduit. Conservez l'orthographe source avec une ligne **Force** dont la traduction est égale à la source uniquement lorsque ce terme n'apparaît pas dans un identifiant de titre, un nom de fichier, une URL, un exemple délimité ou en tant que mot ordinaire. Sinon, utilisez une ligne non forcée et une note **Context** ; la note ne garantit pas le libellé.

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

Référence du champ : [`glossary` dans Configuration](/fr/reference/configuration#glossary). Référence de la commande : [`glossary-generate`](/fr/reference/cli-commands/tools#glossary-generate).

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
