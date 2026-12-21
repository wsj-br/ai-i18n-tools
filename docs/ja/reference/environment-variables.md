<a id="environment-variables"></a>
# 環境変数

<a id="provider-api-keys"></a>
## プロバイダーのAPIキー

`init -P <provider>`は、以下の表でその組み込みプリセットとAPIキーを選択します。あるプロバイダーの変数名を`providers.<name>.apiKeyEnv`でオーバーライドします。OllamaにはAPIキーがありません。

| 変数 | プロバイダー |
| --- | --- |
| `OPENROUTER_API_KEY` | `openrouter` |
| `OPENAI_API_KEY` | `openai` |
| `ANTHROPIC_API_KEY` | `anthropic` |
| `GOOGLE_API_KEY` | `gemini` |
| `DEEPSEEK_API_KEY` | `deepseek` |
| `CEREBRAS_API_KEY` | `cerebras` |
| `GROQ_API_KEY` | `groq` |
| `MISTRAL_API_KEY` | `mistral` |
| `XAI_API_KEY` | `xai` |
| `NVIDIA_API_KEY` | `nvidia` |
| `ALIBABA_API_KEY` | `alibaba` |
| `APIKEYFAN_API_KEY` | `apikeyfan` |
| `CHEAPERINFERENCE_API_KEY` | `cheaperinference` |

そのプロバイダーが有効な場合、キーは必須です。`apikeyfan` の場合、`APIKEYFAN_API_KEY` が設定されていないか空の場合に、レガシーの `APIFUN_API_KEY` が受け入れられます。カスタムの `apiKeyEnv` は、このフォールバックを無効にします。プリセットURL: [組み込みプロバイダー](/ja/guide/providers-and-models#built-in-providers)。

<a id="provider-base-urls"></a>
## プロバイダーのベースURL

これら2つの変数は、設定済みのプロバイダーに対して `baseUrl` を上書きします。その他のプリセットはすべて、環境変数ではなく設定ファイル (`providers.<name>.baseUrl`) 内でURLを変更します。

| 変数 | 上書き対象 |
| --- | --- |
| `OPENROUTER_BASE_URL` | `providers.openrouter.baseUrl` (そのプロバイダーが設定されている場合のみ) |
| `OLLAMA_BASE_URL` | `providers.ollama.baseUrl` (そのプロバイダーが設定されている場合のみ) |

<a id="tool-and-run"></a>
## ツールと実行

| 変数 | 説明 |
| --- | --- |
| `AI_I18N_LANG` | ツール自体のUI（CLIヘルプ、ログ、ダッシュボード）の言語。`-L` / `--ui-lang` によって上書きされ、設定 `uiLanguage` を上書きします。詳細は [ツールUIの言語](/ja/guide/tool-ui-language) を参照してください。 |
| `I18N_SOURCE_LOCALE`    | 実行時に`sourceLocale`を上書きします。                        |
| `I18N_TARGET_LOCALES`   | `targetLocales`を上書きするためのカンマ区切りのロケールコード。  |
| `I18N_LOG_LEVEL` | ロガーレベル (`debug`、`info`、`warn`、`error`)。不明な値 (`silent` を含む) は `info` にフォールバックします。 |
| `NO_COLOR`              | `1`の場合、ログ出力のANSIカラーを無効にします。              |
| `I18N_LOG_SESSION_MAX`  | ログセッションごとに保持される最大行数（既定値`5000`）。           |

<a id="update-check"></a>
### 更新チェック

ターミナルでコマンドが終了した後、CLIはGitHubの最新リリースを確認し、新しいバージョンが利用可能な場合はstderrに通知を表示します。Translation Dashboardのヘッダーにも同じ通知が表示されます。結果は`update-check.json`に1日間キャッシュされ、ユーザーキャッシュディレクトリ（Linuxでは`$XDG_CACHE_HOME/ai-i18n-tools`または`~/.cache/ai-i18n-tools`、macOSでは`~/Library/Caches/ai-i18n-tools`、Windowsでは`%LOCALAPPDATA%\ai-i18n-tools\Cache`）に保存されます。リクエストが失敗した場合もキャッシュされ、何も表示されません。チェックを無効にするには、シェルで以下のいずれかの変数を設定してください：

| 変数 | 説明 |
| --- | --- |
| `AI_I18N_NO_UPDATE_CHECK` | 空、`0`、または`false`以外の値を設定すると、チェックが無効になります。 |
| `NO_UPDATE_NOTIFIER` | `AI_I18N_NO_UPDATE_CHECK`と同じです。 |
| `CI` | `AI_I18N_NO_UPDATE_CHECK`と同じです。ほとんどのCIサービスで設定されています。 |

これらの変数は`.env`ファイルからは読み込まれません。

<a id="completion-refresh"></a>
### 補完機能の更新

アップグレード後、または新しいバージョンの最初のコマンド実行時に、CLIはインストール済みのシェル補完ファイルを書き換えます。[シェル補完](/ja/guide/shell-completions#refresh-after-an-upgrade)を参照してください。この更新をスキップするには、この変数を設定します：

| 変数 | 説明 |
| --- | --- |
| `AI_I18N_NO_COMPLETION_REFRESH` | 空、`0`、または `false` 以外の値を設定すると、更新が無効になります。 |
| `CI` | `AI_I18N_NO_COMPLETION_REFRESH` と同じです。ほとんどのCIサービスで設定されています。 |

プロバイダーAPIキーが設定されていない場合、CLIと`doctor`は、`ai-i18n-tools.config.json`を含むディレクトリから`.env`と`.env.local`を読み取ります。上記の表にある変数（およびカスタム`providers.*.apiKeyEnv`）のみがコピーされ、その変数が設定されていない場合に限ります。両方のファイルが同じ名前を設定している場合、`.env.local`が優先されます。読み取られたファイルと変数は警告に記載されます。`doctor`は、環境セクションでファイルごとに1つの警告を繰り返し、概要でそれぞれをカウントします。その警告は、`--strict`が設定されていない限り0で終了し、設定されている場合は1で終了します。エラーは2で終了します。いずれかのプロバイダーAPIキーにすでに値がある場合、どちらのファイルも読み取られません。
