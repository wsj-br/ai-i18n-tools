<a id="translation-dashboard"></a>
# Tableau de bord de traduction

Le tableau de bord de traduction est une interface utilisateur web locale permettant d'inspecter et de modifier les données de traduction de votre projet. Il lit à partir de trois sources :

- Cache SQLite (`cacheDir`) — traductions de segments de documentation, enregistrements d'échec, analyses des problèmes Markdown, utilisation facturée des appels d'API
- `strings.json` — catalogue de chaînes d'interface utilisateur (chaînes simples et groupes de pluriels)
- **CSV du glossaire utilisateur** (`glossary.userGlossary`) — suggestions terminologiques pour `translate-ui` et `proofread-ui`

Utilisez-le après une exécution de traduction pour trouver des problèmes, annuler une mauvaise sortie ou vérifier la couverture du cache, sans avoir à fouiller manuellement dans SQLite ou JSON.

<a id="start-the-dashboard"></a>
## Démarrer le tableau de bord

```bash
ai-i18n-tools dashboard
# Optional: choose port, do not auto-open browser
# ai-i18n-tools dashboard -p 8765 --no-open
```

Le port d'écoute par défaut est **8675**. Si ce port n'est pas disponible, le serveur essaie le port suivant (jusqu'à 1000 tentatives) et enregistre le port qu'il a choisi. `dash` est un alias équivalent. L'alias déprécié `editor` fonctionne toujours mais affiche un avertissement — préférez `dashboard` ou `dash`.

L'interface utilisateur du tableau de bord utilise la même résolution de localisation que la CLI : `-L` / `--ui-lang` → `AI_I18N_LANG` → config `uiLanguage` → localisation du système d'exploitation. Voir [Langue de l'interface utilisateur de l'outil](/fr/guide/tool-ui-language).

L'en-tête et le titre de l'onglet du navigateur affichent le dossier du projet après le nom du tableau de bord, par exemple `ai-i18n-tools - Translation Dashboard - /path/to/project`.

![Tableau de bord de traduction affichant l'onglet Statistiques](/translation-dashboard.png)

<a id="which-tab-should-i-use"></a>
## Quel onglet dois-je utiliser ?

| Je veux… | Onglet | Guide |
| --- | --- | --- |
| Corriger les segments de document qui n'ont pas été traduits | **Échecs** | [Échecs](/fr/guide/translation-dashboard/failures) |
| Corriger le Markdown source avant de traduire | **Problèmes Markdown** | [Problèmes Markdown](/fr/guide/translation-dashboard/markdown-issues) |
| Annuler une traduction de document mise en cache | **Documentation** | [Cache de documentation](/fr/guide/translation-dashboard/documentation-cache) |
| Corriger une étiquette d'interface utilisateur | **Chaînes d'interface utilisateur** | [Chaînes et pluriels d'interface utilisateur](/fr/guide/translation-dashboard/ui-strings) |
| Corriger une forme plurielle (`one`, `other`, …) | **Pluriels d'interface utilisateur** | [Chaînes et pluriels d'interface utilisateur](/fr/guide/translation-dashboard/ui-strings) |
| Verrouiller la terminologie pour la traduction de l'interface utilisateur | **Glossaire** | [Glossaire](/fr/guide/translation-dashboard/glossary) |
| Examiner les avertissements de l'interface utilisateur verrouillée | **Révision du glossaire** | [Révision du glossaire](/fr/guide/translation-dashboard/glossary-review) |
| Voir la couverture du cache et l'utilisation du modèle | **Statistiques** | [Statistiques](/fr/guide/translation-dashboard/statistics) |
| Voir les jetons et le coût des appels d'API | **Utilisation et coûts** | [Utilisation et coûts](/fr/guide/translation-dashboard/usage) |
| Choisir les modèles de traduction | **Modèles** | [Modèles](/fr/guide/translation-dashboard/models) |

<a id="after-you-edit"></a>
## Après avoir modifié

| Vous avez modifié… | Puis exécutez… | Évitez… |
| --- | --- | --- |
| Ligne du cache de documentation | `sync --force-update` ou `translate-docs --force-update` | — |
| Chaîne ou pluriel d'interface utilisateur | `sync` ou `translate-ui` simple | `--force` (écrase les lignes `user-edited`) |
| Ligne du glossaire | prochain `translate-ui` ou `proofread-ui` | — |
| Accusé de réception ou correction de la révision du glossaire | `sync` ou `translate-docs` pour actualiser les documents après une correction | Modification de la ligne de cache de la documentation pendant qu'une correction est active |

**Documentation (cache SQLite)** — Les modifications manuelles sont marquées avec le modèle `user-edited` dans le cache. Les modifications qui échouent à la vérification du système d'écriture de la locale (par exemple, le hindi romanisé pour `hi`) affichent un avertissement ; la confirmation enregistre tout de même le texte. L'exécution de `translate-docs` ou `sync` sur une source inchangée réutilise la traduction mise en cache (aucun appel LLM). Exécutez `sync --force-update` ou `translate-docs --force-update` pour actualiser le markdown sur disque à partir du cache. Utilisez `--check-cache` pour revalider chaque locale sans réécrire chaque fichier (y compris les modifications confirmées avec un script incorrect). Utilisez `--force` uniquement si vous souhaitez contourner le cache et retraduire depuis le LLM (en écrasant les corrections manuelles).

**Chaînes d'interface utilisateur (`strings.json`)** — Les modifications manuelles sont étiquetées avec `user-edited` dans `models[locale]`. Réexécuter `translate-ui` ou `sync` ignore les entrées qui ont déjà une traduction. Utilisez `--force` sur les commandes d'interface utilisateur pour retraduire et écraser les corrections manuelles.

<a id="tips"></a>
## Conseils

- Les **boutons de lien de journal** (🔗 dans les lignes du tableau) affichent des indications fichier:ligne dans le **terminal** où `ai-i18n-tools dashboard` est en cours d'exécution — utile pour passer du navigateur à votre éditeur. Si vous utilisez un IDE dérivé de VS Code (comme Cursor, Antigravity, ...), vous pouvez effectuer un `CTRL`-clic sur le lien fichier:ligne dans la fenêtre du Terminal pour ouvrir le fichier à la ligne indiquée.
- **Fermer** (en haut à droite de la barre d'onglets) arrête le serveur du tableau de bord proprement. Lorsqu'une version plus récente est disponible, une notification grise à côté indique un lien vers la page des versions GitHub ; exécutez `ai-i18n-tools upgrade` pour l'installer. Le pied de page affiche la version installée. Voir [Vérification de mise à jour](/fr/reference/environment-variables#update-check).
- Si le serveur s'arrête alors que l'onglet du navigateur est toujours ouvert, une superposition apparaît. Redémarrez `ai-i18n-tools dashboard` pour vous reconnecter, ou fermez la fenêtre si vous avez terminé avec le tableau de bord.
