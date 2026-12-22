<a id="shell-completions"></a>
# Shell 自動補全

Tab 鍵自動補全會建議 `ai-i18n-tools` 指令、旗標以及常見的值，例如地區設定、提供者和範本。這些指令碼是靜態的：安裝完成後，Tab 鍵功能會保留在 Shell 內部，不會啟動 CLI。

`ai-i18n-tools` 必須位於 `PATH` 中。除非您定義了對應的 Shell 函式，否則自動補全功能不會附加到 `npx ai-i18n-tools` 或 `pnpm dlx ai-i18n-tools`。

首次安裝為選擇性加入。後續升級會自動覆寫已安裝的補全檔案。請參閱 [升級後重新整理](#refresh-after-an-upgrade)。

<a id="supported-shells"></a>
## 支援的 Shell

| Shell | 可程式化自動補全 |
| --- | --- |
| bash 4+ | 是。請安裝 `bash-completion` 套件以進行延遲載入。 |
| zsh | 是。需要 `compinit`。 |
| fish | 是。 |
| tcsh | 是。包含空格的建議可能無法穩定運作。 |
| ksh93 / ksh93u+m | 是，當 Shell 提供 `complete` / `compgen` 時。 |
| PowerShell | 是。 |

POSIX `sh` 和 dash 沒有 Tab 鍵自動補全功能。mksh、pdksh、ksh88 和 csh 僅能補全檔案和指令名稱。若您需要指令自動補全，請使用 bash、zsh 或 fish。

請勿將 `source <(ai-i18n-tools completions zsh)` 放入啟動檔案中。這會在每個新終端機啟動時執行 CLI。請將指令碼寫入檔案一次即可。

<a id="install"></a>
## 安裝

列印指令碼：

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion` 是 `completions` 的別名。

將目前 Shell 的檔案寫入使用者自動補全目錄：

```bash
ai-i18n-tools completions install
```

傳遞 Shell 名稱以安裝不同的 Shell：`ai-i18n-tools completions install zsh`。

<a id="bash"></a>
### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

重新載入 Shell，或執行 `source ~/.local/share/bash-completion/completions/ai-i18n-tools`。在 macOS 上，請從 Homebrew 安裝最新的 bash 和 `bash-completion@2`。

<a id="zsh"></a>
### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

在 `compinit` 之前將此內容加入 `~/.zshrc`：

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Oh My Zsh 使用者可以改為將 `_ai-i18n-tools` 寫入 `~/.oh-my-zsh/completions`。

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

在 Windows 上，`completions install powershell` 會寫入 `Documents\PowerShell\Completions\ai-i18n-tools.ps1`。請從 `$PROFILE` 點來源（dot-source）該檔案。

<a id="refresh-after-an-upgrade"></a>
## 升級後重新整理

已安裝的補全檔案會自動更新。無需執行額外指令。

`ai-i18n-tools upgrade` 會在結束前更新它們。在執行 `npm update`、`pnpm up`、第二次執行獨立安裝程式或替換二進位檔案後，新版本的下一個指令會執行相同的更新。

當檔案仍包含 `ai-i18n-tools completion` 標記且記錄的版本並非執行中的 CLI 時，該檔案將會被覆寫。未安裝補全檔案的 Shell 將保持原狀。之後請開啟新的 Shell，以便目前的工作階段載入新指令碼。

若要立即執行更新：

```bash
ai-i18n-tools completions refresh
```

設定 `AI_I18N_NO_COMPLETION_REFRESH` 以關閉此重新整理功能（包含上述指令）。CI 環境也會跳過此步驟。

<a id="what-tab-completes"></a>
## Tab 鍵可完成的內容

- 指令名稱，包含 `dash` 和 `glossary-review` 子指令
- 目前指令的旗標，包含否定旗標（例如 `--no-ui`）
- 旗標的已知值，例如 `--provider`、`--template`、`--ui-lang`、`--locale`、`--prompt-format` 和 `--type`
- 路徑旗標的檔案或目錄名稱，例如 `--config`、`--path` 和 `--file`

`--locale` 使用隨附的語言目錄。`--ui-block` 以及來自專案設定的自訂提供者金鑰將保留為自由文字。
