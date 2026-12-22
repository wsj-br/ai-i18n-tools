<a id="shell-completions"></a>
# Complétions de shell

La complétion par tabulation suggère des commandes, des indicateurs et des valeurs courantes `ai-i18n-tools` tels que les paramètres régionaux, les fournisseurs et les modèles. Les scripts sont statiques : une fois installés, la touche Tab reste dans le shell et ne démarre pas la CLI.

`ai-i18n-tools` doit se trouver dans `PATH`. Les complétions ne s'attachent pas à `npx ai-i18n-tools` ou `pnpm dlx ai-i18n-tools` à moins que vous ne définissiez une fonction shell correspondante.

La première installation est facultative. Les mises à niveau ultérieures réécrivent automatiquement les fichiers de complétion déjà installés. Voir [Actualiser après une mise à niveau](#refresh-after-an-upgrade).

<a id="supported-shells"></a>
## Shells pris en charge

| Shell | Complétion programmable |
| --- | --- |
| bash 4+ | Oui. Installez le package `bash-completion` pour le chargement différé. |
| zsh | Oui. Nécessite `compinit`. |
| fish | Oui. |
| tcsh | Oui. Les suggestions contenant des espaces ne sont pas fiables. |
| ksh93 / ksh93u+m | Oui, lorsque le shell fournit `complete` / `compgen`. |
| PowerShell | Oui. |

POSIX `sh` et dash ne disposent pas de complétion par tabulation. mksh, pdksh, ksh88 et csh complètent uniquement les noms de fichiers et de commandes. Utilisez bash, zsh ou fish si vous souhaitez la complétion des commandes.

Ne placez pas `source <(ai-i18n-tools completions zsh)` dans un fichier de démarrage. Cela démarrerait la CLI à chaque nouveau terminal. Écrivez le script dans un fichier une seule fois.

<a id="install"></a>
## Installation

Afficher un script :

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion` est un alias de `completions`.

Écrire le fichier du shell actuel dans le répertoire de complétion de l'utilisateur :

```bash
ai-i18n-tools completions install
```

Transmettez un nom de shell pour en installer un différent : `ai-i18n-tools completions install zsh`.

<a id="bash"></a>
### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

Rechargez le shell ou exécutez `source ~/.local/share/bash-completion/completions/ai-i18n-tools`. Sur macOS, installez une version récente de bash et `bash-completion@2` depuis Homebrew.

<a id="zsh"></a>
### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

Ajoutez ceci à `~/.zshrc` avant `compinit` :

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Les utilisateurs d'Oh My Zsh peuvent écrire `_ai-i18n-tools` dans `~/.oh-my-zsh/completions` à la place.

<a id="fish"></a>
### fish

```fish
mkdir -p ~/.config/fish/completions
ai-i18n-tools completions fish > ~/.config/fish/completions/ai-i18n-tools.fish
```

<a id="tcsh"></a>
### tcsh

```tcsh
mkdir -p ~/.tcsh/completions
ai-i18n-tools completions tcsh > ~/.tcsh/completions/ai-i18n-tools.tcsh
echo 'source ~/.tcsh/completions/ai-i18n-tools.tcsh' >> ~/.tcshrc
```

<a id="ksh93"></a>
### ksh93

```ksh
mkdir -p ~/.ksh/completions
ai-i18n-tools completions ksh > ~/.ksh/completions/ai-i18n-tools.ksh
echo '. ~/.ksh/completions/ai-i18n-tools.ksh' >> ~/.kshrc
```

<a id="powershell"></a>
### PowerShell

```powershell
$dir = Join-Path $HOME ".config/powershell/completions"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
ai-i18n-tools completions powershell > (Join-Path $dir "ai-i18n-tools.ps1")
Add-Content $PROFILE ". `"$dir/ai-i18n-tools.ps1`""
```

Sur Windows, `completions install powershell` écrit `Documents\PowerShell\Completions\ai-i18n-tools.ps1`. Exécutez ce fichier avec dot-source depuis `$PROFILE`.

<a id="refresh-after-an-upgrade"></a>
## Actualiser après une mise à niveau

Les fichiers de complétion installés se mettent à jour automatiquement. Aucune commande supplémentaire n'est requise.

`ai-i18n-tools upgrade` les met à jour avant de se terminer. Après `npm update`, `pnpm up`, une seconde exécution de l'installateur autonome ou le remplacement d'un binaire, la commande suivante de la nouvelle version effectue la même mise à jour.

Un fichier est réécrit lorsqu'il contient toujours le marqueur `ai-i18n-tools completion` et que la version enregistrée n'est pas celle de la CLI en cours d'exécution. Un shell sans fichier de complétion installé reste dans cet état. Ouvrez un nouveau shell par la suite afin que la session actuelle charge le nouveau script.

Pour exécuter la mise à jour immédiatement :

```bash
ai-i18n-tools completions refresh
```

Définissez `AI_I18N_NO_COMPLETION_REFRESH` pour désactiver cette actualisation, y compris la commande ci-dessus. Les environnements CI l'ignorent également.

<a id="what-tab-completes"></a>
## Ce que complète la touche Tab

- Les noms de commandes, y compris les sous-commandes `dash` et `glossary-review`
- Les drapeaux pour la commande actuelle, y compris les drapeaux inversés tels que `--no-ui`
- Les valeurs connues pour les drapeaux tels que `--provider`, `--template`, `--ui-lang`, `--locale`, `--prompt-format` et `--type`
- Les noms de fichiers ou de répertoires pour les drapeaux de chemin tels que `--config`, `--path` et `--file`

`--locale` utilise le catalogue de langue fourni. `--ui-block` et les clés de fournisseur personnalisées issues d'une configuration de projet sont laissés en texte libre.
