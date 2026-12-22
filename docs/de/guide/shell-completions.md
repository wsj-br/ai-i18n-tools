<a id="shell-completions"></a>
# Shell-Vervollständigungen

Die Tab-Vervollständigung schlägt `ai-i18n-tools`-Befehle, Flags und gängige Werte wie Locales, Provider und Templates vor. Die Skripte sind statisch: Sobald sie installiert sind, bleibt die Tab-Taste innerhalb der Shell und startet nicht die CLI.

`ai-i18n-tools` muss sich im `PATH` befinden. Vervollständigungen werden nicht an `npx ai-i18n-tools` oder `pnpm dlx ai-i18n-tools` angehängt, es sei denn, Sie definieren eine entsprechende Shell-Funktion.

Die Erstinstallation erfolgt auf Opt-in-Basis. Spätere Upgrades überschreiben automatisch bereits installierte Vervollständigungsdateien. Siehe [Aktualisierung nach einem Upgrade](#refresh-after-an-upgrade).

<a id="supported-shells"></a>
## Unterstützte Shells

| Shell | Programmierbare Vervollständigung |
| --- | --- |
| bash 4+ | Ja. Installieren Sie das `bash-completion`-Paket für Lazy Loading. |
| zsh | Ja. Erfordert `compinit`. |
| fish | Ja. |
| tcsh | Ja. Vorschläge, die Leerzeichen enthalten, sind unzuverlässig. |
| ksh93 / ksh93u+m | Ja, sofern die Shell `complete` / `compgen` bereitstellt. |
| PowerShell | Ja. |

POSIX `sh` und dash bieten keine Tab-Vervollständigung. mksh, pdksh, ksh88 und csh vervollständigen nur Datei- und Befehlsnamen. Verwenden Sie bash, zsh oder fish, wenn Sie Befehlsvervollständigung wünschen.

Fügen Sie `source <(ai-i18n-tools completions zsh)` nicht in eine Startdatei ein. Dies würde die CLI bei jedem neuen Terminal starten. Schreiben Sie das Skript stattdessen einmalig in eine Datei.

<a id="install"></a>
## Installation

Skript ausgeben:

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion` ist ein Alias für `completions`.

Schreiben Sie die Datei der aktuellen Shell in das Vervollständigungsverzeichnis des Benutzers:

```bash
ai-i18n-tools completions install
```

Übergeben Sie einen Shell-Namen, um eine andere Shell zu installieren: `ai-i18n-tools completions install zsh`.

<a id="bash"></a>
### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

Starten Sie die Shell neu oder führen Sie `source ~/.local/share/bash-completion/completions/ai-i18n-tools` aus. Installieren Sie unter macOS eine aktuelle bash und `bash-completion@2` über Homebrew.

<a id="zsh"></a>
### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

Fügen Sie dies vor `compinit` zu `~/.zshrc` hinzu:

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Benutzer von Oh My Zsh können stattdessen `_ai-i18n-tools` in `~/.oh-my-zsh/completions` schreiben.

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

Unter Windows schreibt `completions install powershell` die Datei `Documents\PowerShell\Completions\ai-i18n-tools.ps1`. Führen Sie diese Datei mittels Dot-Sourcing aus `$PROFILE` aus.

<a id="refresh-after-an-upgrade"></a>
## Aktualisierung nach einem Upgrade

Installierte Vervollständigungsdateien werden automatisch aktualisiert. Es ist kein zusätzlicher Befehl erforderlich.

`ai-i18n-tools upgrade` aktualisiert sie vor dem Beenden. Nach `npm update`, `pnpm up`, einem zweiten Durchlauf des eigenständigen Installers oder einer ersetzten Binärdatei führt der nächste Befehl der neuen Version dieselbe Aktualisierung durch.

Eine Datei wird überschrieben, wenn sie noch die `ai-i18n-tools completion`-Markierung enthält und die aufgezeichnete Version nicht der ausgeführten CLI entspricht. Eine Shell ohne installierte Vervollständigungsdatei bleibt in diesem Zustand. Öffnen Sie anschließend eine neue Shell, damit die aktuelle Sitzung das neue Skript lädt.

So führen Sie die Aktualisierung sofort aus:

```bash
ai-i18n-tools completions refresh
```

Setzen Sie `AI_I18N_NO_COMPLETION_REFRESH`, um diese Aktualisierung zu deaktivieren, einschließlich des oben genannten Befehls. CI-Umgebungen überspringen sie ebenfalls.

<a id="what-tab-completes"></a>
## Was Tab vervollständigt

- Befehlsnamen, einschließlich `dash` und `glossary-review` Unterbefehlen
- Flags für den aktuellen Befehl, einschließlich negierter Flags wie `--no-ui`
- Bekannte Werte für Flags wie `--provider`, `--template`, `--ui-lang`, `--locale`, `--prompt-format` und `--type`
- Datei- oder Verzeichnisnamen für Pfad-Flags wie `--config`, `--path` und `--file`

`--locale` verwendet den mitgelieferten Sprachkatalog. `--ui-block` und benutzerdefinierte Anbieter-Schlüssel aus einer Projektkonfiguration werden als freier Text belassen.
