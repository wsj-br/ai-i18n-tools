<a id="shell-completions"></a>
# シェル補完

Tabキーによる補完では、`ai-i18n-tools`のコマンド、フラグ、およびロケール、プロバイダー、テンプレートといった一般的な値が提案されます。スクリプトは静的であり、インストール後はTabキーによる補完処理はシェル内で行われ、CLIは起動しません。

`ai-i18n-tools`は`PATH`に含まれている必要があります。一致するシェル関数を定義しない限り、補完は`npx ai-i18n-tools`や`pnpm dlx ai-i18n-tools`にはアタッチされません。

初回インストールはオプトイン方式です。以降のアップグレードでは、インストール済みの補完ファイルが自動的に書き換えられます。「[アップグレード後の更新](#refresh-after-an-upgrade)」を参照してください。

<a id="supported-shells"></a>
## サポートされているシェル

| シェル | プログラマブル補完 |
| --- | --- |
| bash 4+ | はい。遅延読み込みのために`bash-completion`パッケージをインストールしてください。 |
| zsh | はい。`compinit`が必要です。 |
| fish | はい。 |
| tcsh | はい。スペースを含む提案は不安定になる場合があります。 |
| ksh93 / ksh93u+m | はい（シェルが`complete` / `compgen`を提供している場合）。 |
| PowerShell | はい。 |

POSIX `sh`およびdashにはTab補完機能はありません。mksh、pdksh、ksh88、およびcshは、ファイル名とコマンド名のみを補完します。コマンド補完が必要な場合は、bash、zsh、またはfishを使用してください。

`source <(ai-i18n-tools completions zsh)`をスタートアップファイルに記述しないでください。記述すると、新しいターミナルを開くたびにCLIが起動してしまいます。スクリプトは一度だけファイルに書き込んでください。

<a id="install"></a>
## インストール

スクリプトを出力します：

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion`は`completions`のエイリアスです。

現在のシェルのファイルをユーザー補完ディレクトリに書き込みます：

```bash
ai-i18n-tools completions install
```

別のシェルをインストールするには、シェル名を渡します：`ai-i18n-tools completions install zsh`。

<a id="bash"></a>
### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

シェルを再読み込みするか、`source ~/.local/share/bash-completion/completions/ai-i18n-tools`を実行してください。macOSの場合は、Homebrewから最新のbashと`bash-completion@2`をインストールしてください。

<a id="zsh"></a>
### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

`compinit` の前に `~/.zshrc` へ以下を追加します：

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Oh My Zsh ユーザーは、代わりに `~/.oh-my-zsh/completions` へ `_ai-i18n-tools` を記述できます。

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

Windows では、`completions install powershell` が `Documents\PowerShell\Completions\ai-i18n-tools.ps1` を書き込みます。`$PROFILE` からそのファイルをドットソース（dot-source）してください。

<a id="refresh-after-an-upgrade"></a>
## アップグレード後の更新

インストール済みの補完ファイルは自動的に更新されます。追加のコマンドは不要です。

`ai-i18n-tools upgrade` は終了前にそれらを更新します。`npm update`、`pnpm up`、スタンドアロンインストーラーの2回目の実行、またはバイナリの置き換えが行われた後、新しいバージョンの最初のコマンド実行時に同様の更新が行われます。

ファイル内に `ai-i18n-tools completion` マーカーが含まれており、記録されたバージョンが実行中の CLI と異なる場合にファイルが書き換えられます。インストール済みの補完ファイルがないシェルは、そのままの状態が維持されます。現在のセッションで新しいスクリプトを読み込むには、その後新しいシェルを開いてください。

すぐに更新を実行するには、以下を実行します。

```bash
ai-i18n-tools completions refresh
```

上記のコマンドを含め、この更新機能を無効にするには `AI_I18N_NO_COMPLETION_REFRESH` を設定します。CI 環境でも同様にスキップされます。

<a id="what-tab-completes"></a>
## タブ補完の対象

- コマンド名（`dash` および `glossary-review` サブコマンドを含む）
- 現在のコマンドのフラグ（`--no-ui` のような否定フラグを含む）
- `--provider`、`--template`、`--ui-lang`、`--locale`、`--prompt-format`、`--type` といったフラグの既知の値
- `--config`、`--path`、`--file` といったパスフラグのファイル名またはディレクトリ名

`--locale` はバンドルされている言語カタログを使用します。`--ui-block` およびプロジェクト設定からのカスタムプロバイダーキーは、フリーテキストとして扱われます。
