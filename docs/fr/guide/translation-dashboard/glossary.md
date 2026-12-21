<a id="glossary"></a>
# Glossaire

L'onglet **Glossaire** modifie votre fichier CSV de glossaire utilisateur (`glossary.userGlossary` dans la configuration). Les entrées ici sont des suggestions terminologiques pour `translate-ui`, `proofread-ui` et `translate-docs` (via le glossaire partagé). Les abréviations compactes des étiquettes d'interface utilisateur (par exemple `Size` → `Tam` / `Tam.`) sont conservées pour la traduction de l'interface utilisateur, mais ignorées lors de la création d'invites de document, afin qu'elles n'incitent pas les modèles à utiliser des jetons <code v-pre>{{…}}</code> inventés dans markdown/MDX.

L'onglet est masqué lorsque `glossary.userGlossary` n'est pas configuré.

<a id="csv-columns"></a>
## Colonnes CSV

| Colonne | Signification |
| --- | --- |
| **Chaîne de langue originale** | Terme ou expression source |
| **locale** | Locale cible, ou `*` pour toutes les locales |
| **Traduction** | Traduction préférée |
| **Contexte** | Explication facultative dans la langue source de la signification ou de l'utilisation prévue. Envoyé uniquement lorsque ce terme correspond au lot actuel. |
| **Forcer** | Lorsque cette option est cochée, le terme doit être traduit exactement tel qu'il est donné |

<a id="add-a-row"></a>
## Ajouter une ligne

La page regroupe **Add row** et **Filters**. Utilisez la carte **Add row** :

1. Saisissez **Original**, **locale** (`*` ou un code de locale cible) et **Traduction**.
2. Ajoutez éventuellement un **Contexte** (notes d'utilisation) et cochez **Forcer**.
3. Cliquez sur **Ajouter**.

Le fichier CSV est créé lors du premier ajout s'il n'existe pas encore.

<a id="edit-or-delete"></a>
## Modifier ou supprimer

- **Modification en ligne** — modifiez les champs directement dans le tableau et cliquez sur **Enregistrer** sur cette ligne.
- **Supprimer** — supprimez une ligne avec le contrôle de suppression.

Les modifications prennent effet lors de la prochaine exécution de `translate-ui`, `proofread-ui`, `translate-docs` ou `sync`. La modification d'une note de **Contexte** (ou `glossary.contextFiles` dans la configuration) actualise automatiquement les traductions mises en cache pour la locale affectée – vous n'avez pas besoin de `--force`.

<a id="label-check-skips"></a>
## Exclusions de vérification d'étiquettes

Sous le tableau CSV, la carte **Label check skips** modifie `glossary.labelCheckSkips` dans la configuration du projet. Chaque ligne désactive la vérification de l'étiquette d'interface verrouillée pour un terme anglais et une ou plusieurs locales. Des globes de fichiers optionnels limitent l'exclusion aux documents correspondants. Le terme reste une suggestion d'invite.

Ajoutez une ligne depuis ce panneau, ou utilisez **Add skip** sur une ligne Failures dont l'erreur est `Glossary label missing`. L'enregistrement écrit la configuration et laisse un `.backup.json` horodaté à côté. La prochaine exécution de `translate-docs` ou `sync` utilise la liste. Une ligne de cache marquée est réessayée avec `--recheck-glossary-warnings`. Les accusés de réception et corrections par segment se trouvent dans [Glossary Review](/fr/guide/translation-dashboard/glossary-review).

Conservez les fichiers de contexte sous forme de notes concises en Markdown ou en texte brut, en dehors des arborescences `docs[]` traduites. Le texte est envoyé au LLM à chaque requête correspondante ; n’incluez pas de secrets ni de données personnelles. La façon dont ces fichiers et le CSV sont générés est expliquée dans [Glossaire](/fr/guide/glossary).

<a id="filters"></a>
## Filtres

Filtrez par **original text**, **locale** (y compris `*`), **translation text** ou sous-chaîne de **Context**, puis appuyez sur **Apply filters**, **Enter** ou **Clear**.

<a id="dashboard-edits-and-glossary-auto-add"></a>
## Modifications du tableau de bord et ajout automatique au glossaire

Lorsque vous corrigez une chaîne d'interface utilisateur dans l'onglet **Chaînes d'interface utilisateur** ou **Pluriels d'interface utilisateur**, la prochaine exécution de `translate-ui` peut ajouter automatiquement cette correction au glossaire si `glossary.autoAddUserEditedToGlossary` est `true`. Utilisez l'onglet Glossaire pour examiner, ajuster ou supprimer ces lignes ajoutées automatiquement.
