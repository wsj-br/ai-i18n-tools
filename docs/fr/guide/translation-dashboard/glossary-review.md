<a id="glossary-review"></a>
# Révision du glossaire

L'onglet **Glossary Review** permet d'examiner les avertissements de type glossary-label laissés par la traduction du document. Le badge de l'onglet indique le nombre de segments ouverts.

Lors de `translate-docs` ou `sync`, une étiquette d'interface citée de deux à cinq mots doit apparaître dans la traduction sous la forme du libellé de catalogue du glossaire. Une étiquette citée est une étendue entière en gras ou en code en ligne, un titre qui constitue l'étiquette, ou une ligne composée uniquement de cette étiquette. La correspondance ne tient pas compte de la casse et recherche la phrase du catalogue en tant que sous-chaîne. L'allemand accepte également l'orthographe du catalogue en majuscules.

Si tous les modèles configurés omettent encore ce libellé, le segment est écrit et mis en cache malgré tout, avec un avertissement de type glossary-label. Le code de sortie reste 0. Ces avertissements ouverts constituent le backlog que cet onglet permet d'examiner. La liste couvre l'ensemble du projet, y compris les fichiers ignorés lors de la dernière exécution de la traduction.

Utilisez cet onglet lorsqu'une traduction a conservé un avertissement de libellé de glossaire, lorsque vous devez ignorer un faux positif ou lorsque vous souhaitez enregistrer une formulation approuvée pour un segment de document.

<a id="views"></a>
## Vues

| Vue | Affiche |
| --- | --- |
| **Ouvert** | Les libellés qui échouent toujours à la vérification actuelle |
| **Reconnu** | Les faux positifs ignorés pour le document, la locale, la source, la traduction et le terme attendu exacts |
| **Corrections** | La formulation de segment approuvée |
| **À réviser** | Les décisions dont la source, la traduction ou les termes du glossaire ont changé, ou dont la sortie de document est toujours obsolète |

La page regroupe **View**, **Filters**, **Model review**, **List actions** et **Maintenance**. Sur un écran large, **View** se trouve à côté de **Filters**, et **Model review** se trouve à côté de **List actions**. Choisissez une vue pour changer immédiatement de liste. Filtrez davantage par paramètres régionaux, fichier ou terme, puis appuyez sur **Apply**, **Enter** ou **Clear**. Chaque élément ouvert affiche la source et la traduction actuelle côte à côte. L'icône d'aide située à côté du résumé de la page ouvre une fenêtre modale plus large contenant des tableaux de vues et d'actions.

<a id="actions"></a>
## Actions

- **Acknowledge** masque une étiquette manquante. Une deuxième étiquette manquante dans le même segment reste ouverte.
- **Edit a correction** ouvre une fenêtre modale pour le libellé approuvé et l'enregistre après les vérifications de structure, d'espaces réservés, de script, de termes imposés et d'étiquettes restantes. Le texte source est affiché dans un champ en lecture seule.
- **Accept model suggestion** apparaît après **Ask a model to review** lorsque cette carte inclut une correction suggérée. Il enregistre la suggestion en tant que traduction approuvée après les mêmes vérifications de validation.
- **Open in Documentation** bascule vers l'onglet **Documentation** avec le hash source et la locale de cette ligne déjà filtrés.
- Chaque carte ouverte dispose d'un menu de modèle et de **Retranslate**. Cette action demande au modèle sélectionné de traduire à nouveau le segment et écrit le résultat dans le cache. Le fichier de document actuel est conservé jusqu'au prochain `translate-docs` ou `sync`.
- **Delete translation** se trouve à la fin des actions de la carte. Elle supprime la traduction mise en cache pour ce hachage source et cette locale, afin que le prochain `translate-docs` ou `sync` puisse interroger à nouveau le modèle. Le fichier de document actuel est conservé jusqu'à cette exécution. Une correction de révision de glossaire enregistrée reste appliquée jusqu'à ce que vous l'annuliez.
- **Ask a model to review** se trouve dans **Model review** sur la vue **Open**. Elle envoie les avertissements ouverts au modèle sélectionné et demande une suggestion de correction lorsqu'une modification de traduction seule peut restaurer le libellé du catalogue. Le menu répertorie les modèles du cache du fournisseur de service OpenRouter qui disposent encore d'un fournisseur, comme `id ($blended/index)`, par exemple `google/gemma-4-31b-it ($0.25/95.4)`. Les vérifications récentes sont réutilisées. Les vérifications expirées sont actualisées. Un modèle sans fournisseur est exclu. La valeur par défaut est la première entrée `translationModels`. La page affiche **Loading glossary review…** pendant le chargement, et **Calling the model, please wait for the response…** pendant l'exécution de la vérification. Chaque carte affiche ensuite un verdict de faux positif, vrai positif ou incertain, ainsi que la correction suggérée lorsque le modèle en a renvoyé une. L'en-tête de l'entrée affiche également le modèle qui a produit la traduction actuelle. **Acknowledge model false positives** et **Apply suggested corrections** restent masqués jusqu'à ce que vous acceptiez ces verdicts. La vérification écrit `glossary-review-llm.md` sous `cacheDir` et peut entraîner des coûts.
- **Select all** coche chaque ligne visible. **Select false positives** apparaît après une exécution du modèle et coche les lignes que le modèle a marquées comme faux positifs. **Acknowledge selected** désactive les avertissements ouverts cochés. **Undo selected** apparaît sur les vues des décisions enregistrées.
- **Undo** supprime une décision enregistrée. **Undo selected** supprime les décisions enregistrées cochées.
- **Attach to current source** est requis après une modification ou un déplacement de source. Le tableau de bord n'effectue pas de correspondance par numéro de ligne.
- **Audit** et **Preview cleanup** se trouvent dans **Maintenance**. Audit analyse les sources actuelles et les décisions enregistrées, puis affiche le résultat et toutes les conclusions sous **Maintenance**. Preview cleanup liste les décisions inutilisées et les supprime uniquement après confirmation et une analyse complète. Survolez ces boutons, ainsi que **Undo selected**, pour obtenir une courte astuce.

Ces actions écrivent `glossary-review.json` à côté de la configuration du projet. Elles ne créent pas de règles `glossary.labelCheckSkips`. Après une correction, exécutez `translate-docs` ou `sync` pour actualiser le document. Une décision enregistrée n'est pas identique à un fichier régénéré.

Le même instantané est disponible depuis `ai-i18n-tools glossary-review report`. `ai-i18n-tools glossary-review check --model <id>` examine avec le même choix de modèle que le menu du tableau de bord. Consultez [Glossary](/fr/guide/glossary) et [`glossary-review`](/fr/reference/cli-commands/tools#glossary-review).
