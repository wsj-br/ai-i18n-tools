<a id="shell-completions"></a>
# Shell completions

Tab completion suggests `ai-i18n-tools` commands, flags, and common values such as locales, providers, and templates. The scripts are static: after they are installed, Tab stays inside the shell and does not start the CLI.

`ai-i18n-tools` must be on `PATH`. Completions do not attach to `npx ai-i18n-tools` or `pnpm dlx ai-i18n-tools` unless you define a matching shell function.

The first install is opt-in. Later upgrades automatically rewrite completion files that are already installed. See [Refresh after an upgrade](#refresh-after-an-upgrade).

<a id="supported-shells"></a>
## Supported shells

| Shell | Programmable completion |
| --- | --- |
| bash 4+ | Yes. Install the `bash-completion` package for lazy loading. |
| zsh | Yes. Needs `compinit`. |
| fish | Yes. |
| tcsh | Yes. Suggestions that contain spaces are unreliable. |
| ksh93 / ksh93u+m | Yes, when the shell provides `complete` / `compgen`. |
| PowerShell | Yes. |

POSIX `sh` and dash have no Tab completion. mksh, pdksh, ksh88, and csh complete file and command names only. Use bash, zsh, or fish when you want command completion.

Do not put `source <(ai-i18n-tools completions zsh)` in a startup file. That starts the CLI on every new terminal. Write the script to a file once.

<a id="install"></a>
## Install

Print a script:

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion` is an alias of `completions`.

Write the current shell's file into the user completion directory:

```bash
ai-i18n-tools completions install
```

Pass a shell name to install a different one: `ai-i18n-tools completions install zsh`.

<a id="bash"></a>
### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

Reload the shell, or run `source ~/.local/share/bash-completion/completions/ai-i18n-tools`. On macOS, install a current bash and `bash-completion@2` from Homebrew.

<a id="zsh"></a>
### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

Add this to `~/.zshrc` before `compinit`:

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Oh My Zsh users can write `_ai-i18n-tools` to `~/.oh-my-zsh/completions` instead.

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

On Windows, `completions install powershell` writes `Documents\PowerShell\Completions\ai-i18n-tools.ps1`. Dot-source that file from `$PROFILE`.

<a id="refresh-after-an-upgrade"></a>
## Refresh after an upgrade

Installed completion files update automatically. No extra command is required.

`ai-i18n-tools upgrade` updates them before it exits. After `npm update`, `pnpm up`, a second run of the standalone installer, or a replaced binary, the next command of the new version does the same update.

A file is rewritten when it still contains the `ai-i18n-tools completion` marker and the recorded version is not the running CLI. A shell with no installed completion file stays that way. Open a new shell afterward so the current session loads the new script.

To run the update immediately:

```bash
ai-i18n-tools completions refresh
```

Set `AI_I18N_NO_COMPLETION_REFRESH` to turn this refresh off, including the command above. CI environments skip it as well.

<a id="what-tab-completes"></a>
## What Tab completes

- Command names, including `dash` and `glossary-review` subcommands
- Flags for the current command, including negated flags such as `--no-ui`
- Known values for flags such as `--provider`, `--template`, `--ui-lang`, `--locale`, `--prompt-format`, and `--type`
- File or directory names for path flags such as `--config`, `--path`, and `--file`

`--locale` uses the bundled language catalog. `--ui-block` and custom provider keys from a project config are left as free text.
