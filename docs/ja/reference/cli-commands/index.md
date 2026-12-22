<a id="cli-reference"></a>
# CLI リファレンス

コマンドの各フラグに対して `ai-i18n-tools <command> --help` を実行します。以下のグループページでは、コンテキスト、主なオプション、およびトピックガイドへのリンクを追加しています。

人間向けのCLI出力は、コマンド、スコープ、およびドライランモードを示す1つの実行ヘッダーから始まります。各フェーズでは、状態、アクティビティ、意味のあるカウント、および経過時間が報告されます（例：`Up to date  Docs: README — 9 of 9 targets checked · 00:01`や`Done  Docs: Website — 18 processed, 702 up to date · 00:07`）。成功時には控えめな緑色が使用され、警告や中断には黄色、エラーには赤色が使用されますが、色に頼らなくても意味が伝わるような表現になっています。翻訳の実行時には、TTY上でコンパクトなライブ領域が維持されます。ライブフェーズの行は、そのフェーズの実行中に点字スピナーで始まり、CI、パイプ、`--progress=plain`、`--write-logs`のために完全なプレーンテキストの記録が保持されます。`--json`、バージョン出力、補完スクリプトなどの機械可読なペイロードは変更されません。

<a id="command-overview"></a>
## コマンド概要

<a id="getting-startedsetup"></a>
### [はじめに](setup)

| コマンド | 概要 |
|---------|---------|
| [`version`](setup#version) | CLIのバージョンとビルドタイムスタンプを表示します。 |
| [`upgrade`](setup#upgrade) | 実行中のインストールを最新の公開バージョンにアップグレードします。 |
| [`init`](setup#init) | 初期設定ファイルを書き出します。`-t` がスキャフォールドテンプレートを選択します。 |
| [`doctor`](setup#doctor) | 設定、パス、プロバイダー、および環境が翻訳可能であることを確認します。 |
| [`help`](setup#help) | サブコマンドのヘルプを表示します。 |
| [`completions`](setup#completions) | シェル補完スクリプトの出力、インストール、または更新を行います。 |

<a id="models--languagesmodels"></a>
### [モデルと言語](models)

| コマンド | 概要 |
|---------|---------|
| [`check-models`](models#check-models) | 設定されたモデルIDをアクティブなプロバイダーに対して検証します。 |
| [`list-models`](models#list-models) | アクティブなプロバイダーが提供するモデルを一覧表示します。 |
| [`suggest-models`](models#suggest-models) | 翻訳品質や価格に基づいてチャットモデルをランク付けし、必要に応じて `translationModels` を記述します。 |
| [`bench-models`](models#bench-models) | 設定されたモデルを1つのサンプル翻訳でベンチマークします。 |
| [`list-languages`](models#list-languages) | バンドルされているUI言語カタログを一覧表示します。 |

<a id="ui-stringsui-strings"></a>
### [UI文字列](ui-strings)

| コマンド | 概要 |
|---------|---------|
| [`extract`](ui-strings#extract) | ソースリテラルとHTMLマーカーから `strings.json` を更新します。 |
| [`mark-html`](ui-strings#mark-html) | HTMLファイルに `data-i18n*` マーカーを挿入します。 |
| [`migrate-intlayer`](ui-strings#migrate-intlayer) | Intlayerの`.content.ts`辞書をインポートし、シンプルな`useIntlayer` / `getIntlayer`サイトを`t()`に書き換えます。 |
| [`translate-intlayer`](ui-strings#translate-intlayer) | Intlayer `.content.ts` 辞書内の不足している、または古いロケールのリーフをその場で翻訳します。 |
| [`generate-ui-languages`](ui-strings#generate-ui-languages) | 設定のロケールから `ui-languages.json` を書き出します。 |
| [`translate-ui`](ui-strings#translate-ui) | UI文字列を翻訳します (`strings.json` → ロケールJSON)。 |
| [`sync-ui`](ui-strings#sync-ui) | UI文字列を抽出してから翻訳します。 |
| [`proofread-ui`](ui-strings#proofread-ui) | UI文字列を抽出してから、ソースロケールのUI文字列をLLMでレビューします。 |
| [`export-ui-xliff`](ui-strings#export-ui-xliff) | `strings.json` をXLIFF 2.0にエクスポートします。 |

<a id="documentsdocuments"></a>
### [ドキュメント](documents)

| コマンド | 概要 |
|---------|---------|
| [`translate-docs`](documents#translate-docs) | Markdown、MDX、`.astro`、およびフレームワークカタログを翻訳します。 |
| [`write-heading-ids`](documents#write-heading-ids) | ATX見出しの前にHTMLアンカー行を挿入します。 |
| [`check-markdown`](documents#check-markdown) | Markdown/MDXをスキャンして区切り文字と強調の問題を検出します。 |

<a id="json--svgcontent"></a>
### [JSONとSVG](content)

| コマンド | 概要 |
|---------|---------|
| [`translate-json`](content#translate-json) | `json[]` 設定ブロックに従ってネストされたJSONを翻訳します。 |
| [`translate-svg`](content#translate-svg) | `config.svg` で設定されたSVGファイルを翻訳します。 |

<a id="workflows--reportingworkflows"></a>
### [ワークフローとレポート](workflows)

| コマンド | 概要 |
|---------|---------|
| [`sync`](workflows#sync) | 抽出 + UI + SVG + ドキュメント + JSON を1つのパイプラインで実行します。 |
| [`status`](workflows#status) | UI、ドキュメント、およびJSONの翻訳カバレッジを出力します。 |
| [`statistics`](workflows#statistics) | キャッシュと`strings.json`の統計を出力します。 |
| [`usage`](workflows#usage) | 記録されたモデルAPI呼び出しのトークンとコストを出力します。 |

<a id="cache-maintenancemaintenance"></a>
### [キャッシュのメンテナンス](maintenance)

| Command | Summary |
|---------|---------|
| [`cleanup`](maintenance#cleanup) | 古い/孤立した/未設定ロケールのキャッシュ行を削除し、Markdownのissueを再作成します。 |
| [`clean-temp`](maintenance#clean-temp) | `*.log`、`*.tmp`、およびキャッシュのバックアップを検索して削除します。 |
| [`purge-locale`](maintenance#purge-locale) | ロケール用のキャッシュ行および生成された成果物を削除します。 |

<a id="dashboard--glossarytools"></a>
### [ダッシュボードと用語集](tools)

| コマンド | 概要 |
|---------|---------|
| [`dashboard`](tools#dashboard) (`dash`) | 翻訳ダッシュボードのWeb UIを起動します。 |
| [`glossary-generate`](tools#glossary-generate) | 空の`glossary-user.csv`テンプレートを書き込みます。 |
| [`glossary-review`](tools#glossary-review) | ロックされたUIラベルの警告を確認、承認、修正し、必要に応じてモデルチェックを行います。 |

<a id="synopsis"></a>
## 概要

```bash
ai-i18n-tools version
ai-i18n-tools upgrade [--yes]
ai-i18n-tools init [-t ui-markdown|ui-docusaurus|ui-starlight|ui-vitepress|ui-nextra|ui-fumadocs|ui-astro-website|ui-plain-html|docs-plain-html|docs-markdown|ui-json-bundles|ui-python|ui-python-gettext|ui-python-django|ui-python-flask|ui-dotnet|ui-dotnet-resx] [-o path] [-P <provider>] [--namespace <name>] [--with-readme] [--with-translate-ignore]
ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]
ai-i18n-tools migrate-python-i18n [--write] [--report <path>]
ai-i18n-tools migrate-dotnet-i18n [--write] [--wrap] [--report <path>] [--ui-block <selector>]
ai-i18n-tools help [command]
ai-i18n-tools check-models
ai-i18n-tools list-models
ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]
ai-i18n-tools bench-models [--model <ids>] [--text <text>|--file <path>] [--source <locale>] [--target <locale>]
ai-i18n-tools list-languages [search]
ai-i18n-tools extract
ai-i18n-tools mark-html [paths...] [--write]
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
ai-i18n-tools translate-intlayer [paths...] [-l <codes>] [--ui-block <selector>] [--dry-run] [-j <n>]
ai-i18n-tools generate-ui-languages [--master path] [--dry-run]
ai-i18n-tools translate-ui …
ai-i18n-tools sync-ui …
ai-i18n-tools proofread-ui …
ai-i18n-tools export-ui-xliff …
ai-i18n-tools translate-docs …
ai-i18n-tools write-heading-ids …
ai-i18n-tools check-markdown [-p|--path <path>] [-f|--file <path>] [--json] [--no-cache]
ai-i18n-tools translate-json …
ai-i18n-tools translate-svg …
ai-i18n-tools sync …
ai-i18n-tools status …
ai-i18n-tools statistics …
ai-i18n-tools usage …
ai-i18n-tools cleanup …
ai-i18n-tools clean-temp …
ai-i18n-tools purge-locale -l <code> [-l <code> …] [--dry-run] [-y|--yes] [-f|--force] [--keep-files] [--backup <path>]
ai-i18n-tools dashboard …
ai-i18n-tools glossary-generate
```

<a id="root-and-global-options"></a>
### ルートおよびグローバルオプション

| オプション                       | スコープ         | 説明                                                                               |
|------------------------------|---------------|-------------------------------------------------------------------------------------------|
| `-V` / `--version`           | ルートプログラム  | バージョン番号とビルド日時を出力します（`version`サブコマンドと同じ情報）。 |
| `-h` / `--help`              | ルートプログラム  | ルートプログラムまたはコマンド名と併用した場合のサブコマンドのヘルプを表示します。      |
| `-c` / `--config <path>`     | すべてのコマンド | 設定ファイルのパス（デフォルト: `ai-i18n-tools.config.json`）。                                  |
| `-v` / `--verbose`           | すべてのコマンド | 詳細ログ出力。                                                                          |
| `-P` / `--provider <name>`   | すべてのコマンド | この実行のアクティブな LLM プロバイダー。設定の `provider` キーをオーバーライドします。`providers` の下で設定する必要があります。 |
| `-L` / `--ui-lang <code>` | すべてのコマンド | ツールのUI（CLIヘルプ、ログ/サマリー、ダッシュボード）の言語。最も優先度の高いソースです。このオプションは、提供されているコードを一覧表示します。`<code>`を省略すると、そのリストが表示され、終了します。[ツールのUI言語](/ja/guide/tool-ui-language)を参照してください。 |
| `-w` / `--write-logs [path]` | 選択されたコマンド | コンソール出力を `.log` ファイルにティー出力します（デフォルトパス: ルート `cacheDir` 配下）。`translate-docs`、`translate-json`、`translate-svg`、`translate-ui`、`sync-ui`、`sync`、および `cleanup` 専用に接続されています。TTY上では、ライブ再描画フレームではなく、完全なプレーンテキストの記録がログに保存されます。キャプチャされた行は、ANSIスタイルなしで保存されます。                |
| `--progress <mode>`          | 翻訳コマンド | 進捗表示: `auto`、`tty`、または `plain`（デフォルト: `auto`）。`auto` は、stdoutが端末であり、かつ `CI` が設定されていない場合に折りたたみ可能なTTY表示を使用します。それ以外の場合は、行ごとのログを保持します。`tty` は、stdoutがTTYではない場合に `plain` にフォールバックします。`translate-ui`、`translate-docs`、`translate-json`、`translate-svg`、`sync-ui`、`sync`、および `cleanup` に適用されます。TTY上では、各フェーズはその場で更新され、1つの永続的な結果行を残します。プレーン出力では、開始と終了を別々のイベントとして表示でき、再試行の理由、パス、タイミングなど、TTY実行と同じ記録詳細を保持します。 |
| `--debug-failed`             | 翻訳コマンド | 破棄された翻訳チェック（スクリプトの誤り、解析、または品質）ごとに、ルート `cacheDir` 配下に `FAILED-TRANSLATION` ログを書き込みます。これにはフォールバックも含まれます — すべてのモデルが失敗した場合だけでありません。プロバイダー API / 空のボディエラーはコンソールに出力され（モデルおよびエラーメッセージごとに1回）、これらのファイルは書き込まれません。`translate-ui`、`translate-docs`、`translate-json`、`translate-svg`、`sync-ui`、`sync`、および `cleanup` に適用されます。 |

<a id="per-command-help"></a>
### コマンドごとのヘルプ

| 使用法                            | 説明                        |
|----------------------------------|------------------------------------|
| `ai-i18n-tools <command> --help` | そのコマンドのすべてのオプション。      |
| `ai-i18n-tools help <command>`   | `<command> --help` と同じ出力。 |

<a id="target-locales--l----locale"></a>
### ターゲットロケール（`-l` / `--locale`）

| コマンド | 動作 |
|-----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translate-docs`、`translate-json`、`translate-svg`、`translate-ui`、`sync`、`sync-ui`、`export-ui-xliff` | `-l` / `--locale <codes>` — コンマ区切りのターゲット BCP-47 コード (例: `de,fr,pt-BR`)。省略した場合、デフォルトは設定から取得されます (`json[]` ブロックはブロックごとの `targetLocales` を設定することもできます。UI ステップは `targetLocales` から `sourceLocale` を引いたものを使用します)。 |
| `proofread-ui`                                                                           | `-l` / `--locale <code>` — レビュー対象の単一ソースロケール（デフォルト：設定の`sourceLocale`）。                                                            |
