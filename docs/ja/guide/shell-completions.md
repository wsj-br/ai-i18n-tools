<a id="shell-completions"></a>
# シェル補完

Tabキーによる補完では、`ai-i18n-tools`のコマンド、フラグ、およびロケール、プロバイダー、テンプレートといった一般的な値が提案されます。スクリプトは静的であり、インストール後はTabキーによる補完処理はシェル内で行われ、CLIは起動しません。

`ai-i18n-tools`は`PATH`に含まれている必要があります。一致するシェル関数を定義しない限り、補完は`npx ai-i18n-tools`や`pnpm dlx ai-i18n-tools`にはアタッチされません。

初回インストールはオプトイン方式です。その後のアップグレードでは、インストール済みの補完ファイルが上書きされます。[アップグレード後の更新](#refresh-after-an-upgrade)を参照してください。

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

### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

シェルを再読み込みするか、`source ~/.local/share/bash-completion/completions/ai-i18n-tools`を実行してください。macOSの場合は、Homebrewから最新のbashと`bash-completion@2`をインストールしてください。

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

Windows では、`completions install powershell` が `Documents\PowerShell\Completions\ai-i18n-tools.ps1` を書き込みます。`$PROFILE` からそのファイルをドットソース（dot-source）してください。

## アップグレード後の更新

`ai-i18n-tools upgrade` は、新しい CLI に対して既にインストールされている補完ファイルを更新するよう要求します。新しいバージョンの最初の通常コマンドでも同様のチェックが行われます。これは `npm update`、`pnpm up`、スタンドアロンインストーラーの2回目の実行、および手動でのバイナリ置換を対象としています。

更新は、ファイルに `ai-i18n-tools completion` マーカーが含まれている場合にのみファイルを書き換えます。補完が一度もインストールされていないシェルに対してはファイルを作成しません。更新後は新しいシェルを開き、現在のセッションで新しいスクリプトが読み込まれるようにしてください。

自身で同じチェックを実行します：

```bash
ai-i18n-tools completions refresh
```

自動更新をスキップするには `AI_I18N_NO_COMPLETION_REFRESH` を設定します。CI 環境でも自動的にスキップされます。

## Tab キーで補完されるもの

- コマンド名（`dash` および `glossary-review` サブコマンドを含む）
- 現在のコマンドのフラグ（`--no-ui` のような否定フラグを含む）
- `--provider`、`--template`、`--ui-lang`、`--locale`、`--prompt-format`、`--type` といったフラグの既知の値
- `--config`、`--path`、`--file` といったパスフラグのファイル名またはディレクトリ名

`--locale` はバンドルされている言語カタログを使用します。`--ui-block` およびプロジェクト設定からのカスタムプロバイダーキーは、フリーテキストとして扱われます。
