<a id="shell-completions"></a>
# Shell-Vervollständigungen

Die Tab-Vervollständigung schlägt `ai-i18n-tools`-Befehle, Flags und gängige Werte wie Locales, Provider und Templates vor. Die Skripte sind statisch: Sobald sie installiert sind, bleibt die Tab-Taste innerhalb der Shell und startet nicht die CLI.

`ai-i18n-tools` muss sich im `PATH` befinden. Vervollständigungen werden nicht an `npx ai-i18n-tools` oder `pnpm dlx ai-i18n-tools` angehängt, es sei denn, Sie definieren eine entsprechende Shell-Funktion.

Die erste Installation erfolgt auf freiwilliger Basis (Opt-in). Spätere Upgrades überschreiben bereits installierte Vervollständigungsdateien. Siehe [Aktualisierung nach einem Upgrade](#refresh-after-an-upgrade).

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

### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

Starten Sie die Shell neu oder führen Sie `source ~/.local/share/bash-completion/completions/ai-i18n-tools` aus. Installieren Sie unter macOS eine aktuelle bash und `bash-completion@2` über Homebrew.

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

### fish

```fish
mkdir -p ~/.config/fish/completions
ai-i18n-tools completions fish > ~/.config/fish/completions/ai-i18n-tools.fish
```

### tcsh

```tcsh
mkdir -p ~/.tcsh/completions
ai-i18n-tools completions tcsh > ~/.tcsh/completions/ai-i18n-tools.tcsh
echo 'source ~/.tcsh/completions/ai-i18n-tools.tcsh' >> ~/.tcshrc
```

### ksh93

```ksh
mkdir -p ~/.ksh/completions
ai-i18n-tools completions ksh > ~/.ksh/completions/ai-i18n-tools.ksh
echo '. ~/.ksh/completions/ai-i18n-tools.ksh' >> ~/.kshrc
```

### PowerShell

```powershell
$dir = Join-Path $HOME ".config/powershell/completions"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
ai-i18n-tools completions powershell > (Join-Path $dir "ai-i18n-tools.ps1")
Add-Content $PROFILE ". `"$dir/ai-i18n-tools.ps1`""
```

Unter Windows schreibt `completions install powershell` die Datei `Documents\PowerShell\Completions\ai-i18n-tools.ps1`. Führen Sie diese Datei mittels Dot-Sourcing aus `$PROFILE` aus.

## Aktualisierung nach einem Upgrade

`ai-i18n-tools upgrade` fordert die neue CLI auf, bereits installierte Vervollständigungsdateien zu aktualisieren. Der erste reguläre Befehl einer neuen Version führt dieselbe Prüfung durch. Dies deckt `npm update`, `pnpm up`, einen zweiten Durchlauf des eigenständigen Installers sowie einen manuellen Austausch der Binärdatei ab.

Die Aktualisierung überschreibt eine Datei nur dann, wenn sie noch die Markierung `ai-i18n-tools completion` enthält. Für eine Shell, in der noch nie Vervollständigungen installiert wurden, werden keine Dateien erstellt. Öffnen Sie nach einer Aktualisierung eine neue Shell, damit die aktuelle Sitzung das neue Skript lädt.

Führen Sie die Prüfung selbst aus:

```bash
ai-i18n-tools completions refresh
```

Setzen Sie `AI_I18N_NO_COMPLETION_REFRESH`, um die automatische Aktualisierung zu überspringen. CI-Umgebungen überspringen diese ebenfalls.

## Was Tab vervollständigt

- Befehlsnamen, einschließlich `dash` und `glossary-review` Unterbefehlen
- Flags für den aktuellen Befehl, einschließlich negierter Flags wie `--no-ui`
- Bekannte Werte für Flags wie `--provider`, `--template`, `--ui-lang`, `--locale`, `--prompt-format` und `--type`
- Datei- oder Verzeichnisnamen für Pfad-Flags wie `--config`, `--path` und `--file`

`--locale` verwendet den mitgelieferten Sprachkatalog. `--ui-block` und benutzerdefinierte Anbieter-Schlüssel aus einer Projektkonfiguration werden als freier Text belassen.
