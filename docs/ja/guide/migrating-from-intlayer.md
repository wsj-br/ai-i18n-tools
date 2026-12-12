<a id="migrating-from-intlayer-to-source-string-calls"></a>
# Intlayerからソース文字列呼び出しへの移行

[イントレイヤー](https://intlayer.org/)は、型付きコンテンツ辞書や翻訳管理システムを介して翻訳を管理するアプリケーションに最適です。`ai-i18n-tools`は、`t('English source')`のようなソース文字列呼び出しを使用するコードという、異なるワークフローを対象としています。`t()`内の文字列は`sourceLocale`で書かれており、これは任意の言語で構いません。これらの例における英語は単なるサンプルです。そのソース文字列をコード内に直接保持することで、このアプローチはメンテナンスを簡素化し、複雑さを軽減します。このモデルがニーズに合致する場合、`migrate-intlayer`は既存の辞書をインポートし、互換性のある呼び出しサイトを自動的に書き換えます。残りのサイトは変更せずに残し、特定の置換指示を含むレポートを生成します。これにより、段階的に移行を完了したり、そのレポートをAIコーディングエージェントに渡して移行を完了させたりすることができます。

すでに i18next の JSON 翻訳ファイルを使用していますか？この移行コマンドは不要です。代わりに [JSON パイプライン](/ja/guide/json#i18next-namespace-files) を使用してください。

::: tip インプレースで翻訳するか、移行するか
このページでは、アプリを Intlayer から `t('English source')` のような ai-i18n-tools のソース文字列 `t()` 呼び出しへ移行します。文字列は `sourceLocale` で記述され、これは任意の言語でかまいません。実行時に Intlayer を維持し、不足している翻訳のみを埋めたい場合は、代わりに [`translate-intlayer`](/ja/guide/translating-intlayer) を使用してください。これは `*.content.ts` のリーフをインプレースで翻訳します。
:::

<a id="what-migrate-intlayer-does"></a>
## `migrate-intlayer`の機能

1. `*.content.ts` のデフォルトエクスポート（`key` + `content` + `t({ locale: '…' })` リーフ）を解析します。
2. ソースロケールのテキストと、辞書にすでに存在する翻訳から、`ui.stringsJson` および `ui.flatOutputDir` 配下のロケールごとのファイルをシードします。インポートされた行には `models` フィールドがありません（これらは今回の実行で機械翻訳されたものではありません）。
3. **安全な**呼び出しサイトを書き換えます。
   - `binding.path.to.leaf.value` → `t('English source')`
   - `binding.path.value.replace('{token}', expr)` → <code v-pre>t('English {{token}}', { token: expr })</code>
4. その他の使用箇所（動的キー、JSXスプレッド、チェーンされた `.replace().replace()`、分割代入）は手動レビューのために残します。レポートは、ソーステキストを解決できる場合に置換候補とインポートを提供します。サポートされていない辞書リーフは別途報告されます。
5. デフォルトではドライランです。カタログのシードと安全な書き換えを適用するには `--write` を渡します。レポートは常に書き込まれます。これには、クリーンアップ候補、新しいカタログキー、およびランタイムブートストラップの例が含まれます。

<a id="migrate-your-project"></a>
## プロジェクトの移行

1. `ai-i18n-tools` をインストールします（[インストール](/ja/guide/installation)を参照）。プロジェクトにまだ `ai-i18n-tools.config.json` がない場合は、スキャフォールドを生成します。

   ```bash
   ai-i18n-tools init -P gemini
   ```

`sourceLocale`と`targetLocales`を編集して、Intlayer辞書に既に存在するロケールと一致させ、`ui.sourceRoots`、`ui.stringsJson`、`ui.flatOutputDir`を設定して、アプリのソースおよび目的のカタログパスを指すようにします。これは`translate-ui`が使用するのと同じキーです。[UI文字列 — ステップ1: 初期化](/ja/guide/ui-strings/#step-1-initialise)を参照してください。
2. まずドライランを実行します: `ai-i18n-tools migrate-intlayer`（`--write`なし）。`migrate-intlayer-report.md`を読んで、何が見つかるか、およびファイル変更前にどの呼び出し箇所を手動でレビューする必要があるかを確認します。
3. `ai-i18n-tools migrate-intlayer --write`を実行して`ui.stringsJson` / `ui.flatOutputDir`をシードし、安全な呼び出し箇所を書き換えます。
4. 再生成されたレポート`migrate-intlayer-report.md`をAIコーディングエージェントに渡す（推奨）か、以下の手順に従って自分で作業します:

- 検出されたすべての呼び出しサイトが書き換えられた場合でも、**手動レビュー**と**サポートされていない辞書リーフ**の両方を確認してください。動作や既存の翻訳を失うことなく、サポートされていないコンテンツを移植してください。マッピングが解決されない場合は、辞書と依存コードを保持し、クリーンアップまたは抽出の前に停止してください。
   - スキャンされたパス外のコンシューマーを確認してください。確認済みの未使用の辞書ファイル、フック、プロバイダーのみを削除してください。
   - 既存の初期化を保持しながら、ブートストラップをアプリのi18nモジュールにマージしてください。ロケール制御では、`loadLocale(next)` を待機してから `i18n.changeLanguage(next)` を実行してください。最初の呼び出しはフラットバンドルを登録するだけです。
   - ビルドする前に必ず `ai-i18n-tools extract` を実行してください。新しい文字列が追加されなかった場合でも、ブートストラップがインポートする `ui-languages.json` を書き込みます。カタログの差分を確認してください。許可されている場合にのみ、不足している翻訳に対して `ai-i18n-tools translate-ui` を実行してください。完全な `sync` は、デフォルトのREADMEブロックを含む、関連性のないファイルも翻訳する可能性があります。
   - ソースロケールと移行されたロケールをテストしてください。`intlayer` または `react-intlayer` をインポートするものがなくなったら、それらの依存関係を削除して再ビルドしてください。

<a id="run-the-example"></a>
## サンプルを実行する

上記の手順は、あらゆる Intlayer プロジェクトに適用されます。[intlayer-migration](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/intlayer-migration) の例では、基本的な（自動書き換え可能な）ケースと複雑な（手動レビューが必要な）ケースを含む小規模な Vite + React アプリでこれらの手順を順に説明しており、自身のコードで試す前にレポートとランタイムブートストラップを確認できます。`intlayer-pristine/` が変更されることはなく、`src/` が作業用コピーです。

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
pnpm reset
pnpm migrate:dry
pnpm migrate:write
```

`migrate-intlayer-report.md` をAIコーディングエージェントに渡すか（またはフラグが付けられたファイルを自分で編集する）かしてください。`src/i18n.ts` 用にレポートのランタイムモジュールを適応させ、上記のクリーンアップチェックに従ってください。例の翻訳スクリプトは、あなたのプロバイダーを呼び出すことができます。

```bash
pnpm i18n:sync
pnpm dev
```

`pnpm i18n:sync` は最初に `extract` を実行し、`ui-languages.json` を書き込みます。ブートストラップはそのファイルをインポートするため、抽出後にアプリを起動してください。`strings.json`、フラットロケールファイル、または `ui-languages.json` を手動で編集しないでください。

`pnpm reset`は`intlayer-pristine/`を`src/`にコピーし直し、生成されたカタログをクリアして、やり直せるようにします。

完全なウォークスルー：[examples/intlayer-migration/README.md](https://github.com/wsj-br/ai-i18n-tools/blob/main/examples/intlayer-migration/README.md)。

<a id="command"></a>
## コマンド

```bash
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
```

設定に`ui.stringsJson`と`ui.flatOutputDir`が必要です（`translate-ui`と同じ）。LLMは呼び出しません。

| オプション | 意味 |
| --- | --- |
| `[paths...]` | スキャン対象のファイル/ディレクトリ/グロブ（デフォルト：`ui.sourceRoots`） |
| `--write` | カタログのシードと安全な呼び出し箇所の書き換えを実行（デフォルト：ドライラン） |
| `--report <path>` | レポートのパス（デフォルト：`migrate-intlayer-report.md`） |
| `--content-glob <glob>` | 辞書ファイル名のglob（デフォルト: `**/*.content.ts`） |
| `--t-import <specifier>` | 生成された`t()`のインポート指定子（デフォルト：`src/i18n.ts`が存在する場合は相対`./i18n`、それ以外は`i18next`） |

`--write` の後、[プロジェクトを移行する](#migrate-your-project) に従ってください。`strings.json`、フラットロケールファイル、または `ui-languages.json` を手動で編集しないでください。

**関連項目：** [CLI — UI文字列](/ja/reference/cli-commands/ui-strings#migrate-intlayer)、[i18nextの組み込み](/ja/guide/ui-strings/i18next-runtime)
