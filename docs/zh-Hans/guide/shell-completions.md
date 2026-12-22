<a id="shell-completions"></a>
# Shell 补全

Tab 补全功能会建议 `ai-i18n-tools` 命令、标志以及常用值，例如区域设置、提供程序和模板。这些脚本是静态的：安装完成后，Tab 补全功能会保留在 shell 内部，而不会启动 CLI。

`ai-i18n-tools` 必须位于 `PATH` 中。除非定义了匹配的 shell 函数，否则补全功能不会附加到 `npx ai-i18n-tools` 或 `pnpm dlx ai-i18n-tools` 上。

首次安装为选择性加入。后续升级会自动重写已安装的补全文件。请参阅 [升级后刷新](#refresh-after-an-upgrade)。

<a id="supported-shells"></a>
## 支持的 shell

| Shell | 可编程补全 |
| --- | --- |
| bash 4+ | 是。安装 `bash-completion` 软件包以实现延迟加载。 |
| zsh | 是。需要 `compinit`。 |
| fish | 是。 |
| tcsh | 是。包含空格的建议可能不可靠。 |
| ksh93 / ksh93u+m | 是，当 shell 提供 `complete` / `compgen` 时。 |
| PowerShell | 是。 |

POSIX `sh` 和 dash 不支持 Tab 补全。mksh、pdksh、ksh88 和 csh 仅补全文件和命令名称。如果需要命令补全，请使用 bash、zsh 或 fish。

不要将 `source <(ai-i18n-tools completions zsh)` 放入启动文件中。这会导致每次打开新终端时都启动 CLI。请将脚本写入文件一次即可。

<a id="install"></a>
## 安装

打印脚本：

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion` 是 `completions` 的别名。

将当前 shell 的文件写入用户补全目录：

```bash
ai-i18n-tools completions install
```

传递 shell 名称以安装其他 shell 的补全：`ai-i18n-tools completions install zsh`。

<a id="bash"></a>
### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

重新加载 shell，或运行 `source ~/.local/share/bash-completion/completions/ai-i18n-tools`。在 macOS 上，请从 Homebrew 安装当前的 bash 和 `bash-completion@2`。

<a id="zsh"></a>
### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

将此内容添加到 `~/.zshrc` 中 `compinit` 之前：

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Oh My Zsh 用户可以将 `_ai-i18n-tools` 写入 `~/.oh-my-zsh/completions` 来代替。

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

在 Windows 上，`completions install powershell` 会写入 `Documents\PowerShell\Completions\ai-i18n-tools.ps1`。请从 `$PROFILE` 中点源（dot-source）该文件。

<a id="refresh-after-an-upgrade"></a>
## 升级后刷新

已安装的补全文件会自动更新。无需额外命令。

`ai-i18n-tools upgrade` 会在退出前更新它们。在 `npm update`、`pnpm up`、独立安装程序的第二次运行或替换二进制文件后，新版本的下一条命令会执行相同的更新。

当文件仍包含 `ai-i18n-tools completion` 标记且记录的版本并非当前运行的 CLI 时，该文件会被重写。未安装补全文件的 shell 将保持原样。之后请打开一个新的 shell，以便当前会话加载新脚本。

若要立即运行更新：

```bash
ai-i18n-tools completions refresh
```

设置 `AI_I18N_NO_COMPLETION_REFRESH` 以关闭此刷新功能，包括上述命令。CI 环境也会跳过此操作。

<a id="what-tab-completes"></a>
## Tab 补全的内容

- 命令名称，包括 `dash` 和 `glossary-review` 子命令
- 当前命令的标志，包括否定标志（例如 `--no-ui`）
- 标志的已知值，例如 `--provider`、`--template`、`--ui-lang`、`--locale`、`--prompt-format` 和 `--type`
- 路径标志的文件或目录名称，例如 `--config`、`--path` 和 `--file`

`--locale` 使用捆绑的语言目录。`--ui-block` 和来自项目配置的自定义提供程序键将作为自由文本保留。
