<a id="architecture"></a>
# アーキテクチャ

<a id="architecture-overview"></a>
## アーキテクチャの概要

コードベースは4つのレイヤーで構成されています。このセクションは概念モデルとして使用し、ファイルレベルの詳細が必要な場合は[ソースツリー](#source-tree)を開いてください。

<a id="how-a-sync-run-fits-together"></a>
### `sync`の実行の仕組み

`sync`（および個々の翻訳コマンド）は、有効な機能を次の順序で実行します。

| ステップ | コマンド | 実行内容 |
| --- | --- | --- |
| 1 | `extract` → `translate-ui` | UIソースのスキャン → `strings.json`の更新 → フラットなロケールJSON（`de.json`など）の入力 |
| 2 | `translate-svg` *(オプション)* | `config.svg`配下のSVGテキストを翻訳 |
| 3 | `translate-docs` | Markdown、MDX、`.astro` ページを翻訳。Docusaurus カタログ JSON。Nextra `_meta` / 辞書 `.ts`。VitePress テーマカタログ |
| 4 | `translate-json` *(オプション)* | `json[]`配下のネストされたJSONリーフを翻訳 |

すべてのパイプラインは、**セグメントの抽出 → 構文の保護 → バッチ処理 → キャッシュ検索またはLLM呼び出し → 出力の書き込み**という同じコアループに従います。設定、プレースホルダー、キャッシュ、用語集、`LlmClient`などの中央の共有サービスについては、[共有インフラストラクチャ](#shared-infrastructure)で説明しています。

<a id="module-map"></a>
### モジュールマップ

| レイヤー | フォルダー | 役割 |
| --- | --- | --- |
| **エントリ** | `src/cli/` | CLIコマンド: `init`、`extract`、`mark-html`、`translate-ui`、`translate-docs`、`translate-json`、`translate-svg`、`sync`、`status`、`dashboard`、… |
| **パイプライン** | `src/extractors/` | JS/TS、HTMLマーカー、Markdown、JSON、SVG、`.astro`からのセグメント抽出 |
| | `src/processors/` | プレースホルダー保護、バッチ処理、検証、リンク書き換え |
| **共有** | `src/core/` | 設定、型、SQLiteキャッシュ、プロンプト、出力パス、ロケールユーティリティ |
| | `src/api/` | `LlmClient` — プロバイダーに依存しないチャットクライアント（Vercel AI SDK）、モデルフォールバック付き |
| | `src/glossary/` | プロンプト用の用語集読み込み、用語ヒント、およびオプションのプロジェクトコンテキストファイル |
| | `src/utils/` | ロガー、ハッシュ化、無視パーサー、表示幅テーブル、`.env`ローダー |
| **アプリのランタイム** | `src/runtime/` | i18nextヘルパーと表示ユーティリティ — `'ai-i18n-tools/runtime'`としてエクスポートされます（[ランタイムヘルパー](/ja/guide/runtime-helpers)） |
| **ツールUI** *（ドッグフーディング）* | `src/i18n/`、`src/dashboard-app/`、`src/server/` | このパッケージ自身のCLIと翻訳ダッシュボードをローカライズします — プロジェクトコンテンツとは別に（[自己ローカライズ](#self-localisation-tool-ui)) |

プログラムによる使用を目的としたものはすべて`src/index.ts`から再エクスポートされます（[プログラムAPI](/ja/reference/programmatic-api)）。

<a id="pipeline-summaries"></a>
### パイプラインの概要

| パイプライン | セクション | 入力 → 出力 |
| --- | --- | --- |
| UI 文字列 | [UI 文字列の内部](#ui-strings-internals) | ソースファイル → `strings.json` → フラットな `{locale}.json` |
| ドキュメント | [ドキュメントの内部](#documents-internals) | Markdown / MDX / `.astro` / Docusaurus JSON → `docs[].outputDir` 以下のロケールごとのファイル |
| JSON バンドル | [JSON の内部](#json-internals) | `json[]` 以下のネストされた JSON → ロケールごとの JSON ファイル |
| SVG | [ドキュメントの内部 — エクストラクター](#extractors) | `config.svg` 以下の SVG ファイル → 翻訳された SVG コピー |

---

<a id="ui-strings-internals"></a>
## UI 文字列の内部構造

| ステップ | コンポーネント | 結果 |
| --- | --- | --- |
| 1 | ソースファイル (JS/TS; オプションの `.astro` / `.html`) | ディスク上のファイル |
| 2 | `UIStringExtractor` (Babel via `ui-string-babel.ts`) | MD5ハッシュでキー付けされたセグメント |
| 3 | `strings.json` | マスターカタログ: `{ hash: { source, translated, models?, locations? } }` |
| 4 | `LlmClient.translateUIBatch()` | ソース文字列の JSON 配列 → 翻訳 (+ バッチごとのモデル ID) |
| 5 | `de.json`、`pt-BR.json`、… | フラットマップ: ソース文字列 → 翻訳 (モデルメタデータなし) |

<a id="uistringextractor"></a>
### `UIStringExtractor`

`extractUiCallsFromFileContent` は `ui-string-babel.ts` 内で `t("literal")` と `i18n.t("literal")` の呼び出しを検出します。JSファイルとTSファイルは、`@babel/parser` (モジュールソース、TypeScript、およびJSX) で解析されます。`.astro` ソースの場合 (`ui.uiExtractor.extensions` にリストされている場合)、同じ関数がフロントマターとテンプレートの `{expression}` ブロックを解析し、同じ `funcNames` ルールを適用します。関数名とファイル拡張子は、`ui.uiExtractor` を介して設定可能です (`ui.reactExtractor` はサポートされているエイリアスです)。`extract` **は、追加の入力を同じカタログにマージします。** 具体的には、`includePackageDescription` が有効になっている場合 (デフォルト) のプロジェクトの `package.json` `description`、および `includeUiLanguageEnglishNames` が `true` の場合のバンドルされたui-languagesマスターカタログ (`sourceLocale` + `targetLocales` から構築) からの各 `englishName` です (ソースですでに検出された文字列が優先されます。`languagesManifestPath` は読み込まれません)。`extract` も `languagesManifestPath` で `ui-languages.json` を再生成します。セグメントハッシュは、トリミングされたソース文字列の **MD5 の最初の8桁の16進数文字** です — これらが `strings.json` のキーになります。

`.html` / `.htm` ソース ( `ui.uiExtractor.extensions` にリストされている場合) の場合、`extract` は代わりにファイルを `html-i18n-marks.ts` 経由でルーティングし、`data-i18n` / `data-i18n-title` / `data-i18n-placeholder` / `data-i18n-alt` / `data-i18n-aria-label` マーカー属性をスキャンします ( `ui.uiExtractor.htmlI18nAttributes` で設定可能)。ベアマーカーは、要素自身の `textContent` または属性からソーステキストを取得します。値を持つマーカー ( `data-i18n="Key"` ) はその値を使用します。`data-i18n-locale-src` および `data-i18n-locale-href` はブラウザランタイムのために予約されており、抽出されることはありません。同じモジュールが `mark-html` コマンドを動かします。このコマンドは、ベアマーカーを自動的に挿入し ( `alt` および `aria-label` を含む)、ロケールURLマーカーは挿入しません。HTMLファイルはBabelパスに到達しません。ドキュメント `outputDir` の下にある生成されたロケールHTMLは、このスキャンから除外されます。

プレーンな Astro SSG サイトでは i18next を省略できます。ビルド時にフラットな `{locale}.json` を読み込み、ソーステキストのキーで `t('source text')` を解決します。ソース言語は `sourceLocale` で、任意の言語を使用できます (`examples/astro-website/src/i18n/t.ts` と [UI 文字列 — Astro ウェブサイト](/ja/guide/ui-strings/astro-website) を参照)。

通常のHTMLアプリは、`t()`の呼び出しの代わりにマーカー属性を使用して、同じカタログモデルに従います — [HTMLを翻訳用にマークする](/ja/guide/ui-strings/plain-html#marking-html-for-translation)を参照してください。すぐに使えるスクリプトは`ai-i18n-tools/html-runtime/i18n.js`です。

ロケールごとに 1 つのファイルとなる静的 HTML は、このカタログではなくドキュメントパイプライン（`translate-docs` 内の `HtmlTemplateExtractor`）です。[HTML ページ](/ja/guide/documents/html-pages) を参照してください。

<a id="stringsjson"></a>
### `strings.json`

マスターカタログの構造は以下の通りです。

```json
{
  "a1b2c3d4": {
    "source": "The English string",
    "translated": {
      "de": "Der deutsche Text",
      "pt-BR": "O texto em português"
    },
    "models": {
      "de": "anthropic/claude-3.5-haiku",
      "pt-BR": "openai/gpt-4o"
    },
    "locations": [{ "file": "src/app/page.tsx", "line": 51 }]
  }
}
```

`models` (オプション) — ロケールごとに、そのロケールの最後に成功した`translate-ui`実行後にどのモデルがその翻訳を生成したか（または、テキストが翻訳ダッシュボードから保存された場合は`user-edited`）。`locations` (オプション) — `extract`が文字列を見つけた場所（スキャナー + パッケージの説明行；バンドルされたマスター`englishName`文字列は`locations`を省略する場合があります）。

`extract`は新しいキーを追加し、スキャンにまだ存在するキー（スキャナーリテラル、オプションの説明、オプションのバンドルされたマスター`englishName`）の既存の`translated` / `models`データを保持します。`translate-ui`は欠落している`translated`エントリを埋め、翻訳するロケールの`models`を更新し、フラットなロケールファイルを書き込みます。

`ui-languages.json` **マニフェスト** — `{ code, label, englishName, direction }`のJSON配列（BCP-47 `code`、UI `label`、参照`englishName`、`"ltr"`または`"rtl"`）。`sourceLocale` + `targetLocales`およびバンドルされたマスター`data/ui-languages-complete.json`からプロジェクトファイルを構築するには、`generate-ui-languages`または`extract`を使用します。

<a id="flat-locale-files"></a>
### フラットなロケールファイル

各ターゲットロケールには、ソース文字列 → 翻訳（`models` フィールドなし）をマッピングするフラットなJSONファイル（`de.json`）が割り当てられます。

```json
{
  "The English string": "Der deutsche Text",
  "Save": "Speichern"
}
```

i18nextはこれらをリソースバンドルとして読み込み、ソース文字列（キーをデフォルトとするモデル）で翻訳を検索します。

<a id="ui-translation-prompts"></a>
### UI 翻訳プロンプト

`buildUIPromptMessages` は以下の内容を含むシステムおよびユーザー向けメッセージを構築します。

- ソース言語とターゲット言語を特定します（`localeDisplayNames`または`ui-languages.json`の表示名を使用）。
- ターゲットロケールに期待される書記体系がある場合、スクリプトディレクティブを先頭に付加します（明示的なBCP-47スクリプト、または`hi` → デーヴァナーガリー、`ar` → アラビア文字、`ja` → 日本語の仮名/漢字などの言語デフォルト）。
- 文字列のJSON配列を送信し、翻訳のJSON配列を返すよう要求します。
- 利用可能な場合は用語集のヒントを含めます。

`LlmClient.translateUIBatch` は各モデルを順番に試行し、解析エラー、ネットワークエラー、またはスクリプトエラー（ネイティブスクリプトのロケールに対するローマ字/ラテン文字のフォールバックを含む）が発生した場合はフォールバックします。CLIは、ターゲットロケールごとに`localeModels`、オプションの`uiModels`、および`translationModels`からそのリストを構築します（[AIモデル](/ja/guide/ai-models#model-fallback-chain))を参照）。

---

<a id="documents-internals"></a>
## ドキュメントの内部構造

| ステップ | コンポーネント | 結果 |
| --- | --- | --- |
| 1 | Markdown / MDX / JSON / `.astro` ファイル (`translate-docs`) | ソースファイル |
| 2 | `MarkdownExtractor` / `JsonExtractor` / `AstroTemplateExtractor` | `segments[]` — ハッシュ + コンテンツを含む型付きセグメント |
| 3 | `PlaceholderHandler` | 保護されたテキスト — HTML、アドモニッション、アンカー、MDX、URL、インラインコード、トークンとしてマスクされた強調 |
| 4 | `splitTranslatableIntoBatches` | `batches[]` — カウント + 文字数制限でグループ化 |
| 5 | `TranslationCache` ルックアップ | キャッシュヒット → スキップ; ミス → `LlmClient.translateDocumentBatch` |
| 6 | `PlaceholderHandler.restoreAfterTranslation` | 最終テキスト — プレースホルダーが復元されたもの |
| 7 | `resolveDocumentationOutputPath` | 出力ファイル — Docusaurus レイアウトまたはフラットレイアウト |

<a id="extractors"></a>
### エクストラクター

すべてのエクストラクターは `BaseExtractor` を継承し、`extract(content, filepath): Segment[]` を実装しています。

- `MarkdownExtractor` - マークダウンを型付きセグメント（`frontmatter`、`heading`、`paragraph`、`code`、`admonition`）に分割します。YAML フロントマターは**翻訳不可**として分類されます（`slug`、`id`、およびその他のルーティングキーは変更されません）。トップレベルの `export ...` ブロック（React コンポーネント定義など）は、既存の `import ...` 処理と並行して、翻訳不可の `other` セグメントとして分類されます。大文字の JSX タグで始まる複数行ブロック（`<Tabs>` ブロックなど）は、翻訳可能な段落として分類されます。翻訳不可のセグメント（コードブロック、生の HTML）はそのまま保持されます。
- `AstroTemplateExtractor` - `.astro` マーケティングページの解析と置換（`doc-translate.ts` 内の `translateAstroFile` を介した `translate-docs`）。ユーザー向けの HTML テキストノードと翻訳可能な属性（`alt`、`title`、`aria-label`、`placeholder`）を抽出し、さらにユーザー向けの場合はテンプレート `{expression}` ブロック内の文字列リテラルも抽出します。フロントマターの TypeScript、`<script>`、`<style>`、保護された属性/キーの値、および `t('…')` 内のリテラルはスキップします。再構築時に、出力パスが深くなる場合（`src/pages/de/index.astro` など）は相対インポートを調整します。[Astro ウェブサイトのページ](/ja/guide/ui-strings/astro-website#pages-parse-and-replace) を参照してください。
- `JsonExtractor` - Docusaurus の JSON ラベルファイルから文字列値を抽出します（MDX 本文ではなく、Docusaurus UI カタログ）。
- `SvgExtractor` - SVG から `<text>`、`<title>`、および `<desc>` のコンテンツを抽出します（`translate-docs` ではなく、`translate-svg` によって `config.svg` 以下のファイルに使用されます）。
- `html-i18n-marks.ts` - `extract`が`.html` / `.htm`ソースに使用し、`mark-html`コマンドによって使用される、集中型のHTMLタグスキャナー。`collectHtmlI18nStrings` / `collectHtmlI18nLocations`は`data-i18n*`マーカー属性（ベアマーカー → 要素の`textContent` / `title` / `placeholder`、値を持つマーカー → 値）を読み取り、`markHtmlContent`はベアマーカーをリーフテキスト/タイトル/プレースホルダー要素に挿入します（冪等性があり、`data-i18n-ignore`を尊重し、コードのような要素や混合コンテンツ要素はスキップします）。共有の`normalizeI18nText`ヘルパーは、ビルド時のキーをブラウザランタイムと同じにします。

<a id="astro-hybrid-sites-ui--page-html"></a>
### Astro ハイブリッドサイト (UI + ページHTML)

プレーンな Astro アプリは、UI 文字列とドキュメントの**両方**を1つの設定で有効にすることがよくあります（参照: `examples/astro-website/`）。

| レイヤー | メカニズム | 出力 |
| --- | --- | --- |
| テンプレート HTML | `AstroTemplateExtractor` + `translate-docs` | `docs[].outputDir` 以下のロケールごとの `.astro` |
| フロントマター / `t('…')` | `ui-string-babel.ts` + `extract` + `translate-ui` | フラットな `public/locales/{locale}.json` (ソース言語の文字列をキーとする。`sourceLocale` は任意の言語で可) |

`sync` コマンドは、有効なステップを順に実行します: **extract**、次に **translate-ui**（`features.translateUIStrings` の場合）→ オプションの **translate-svg** → **translate-docs** → オプションの **translate-json**（`--no-ui`、`--no-svg`、`--no-docs`、または `--no-json` でスキップされない限り）。初期テンプレート `ui-astro-website` は UI 文字列のみを足場として提供します。ページ HTML には `docs[]` と `features.translateDocs` を追加します。

<a id="heading-anchor-insertion-write-heading-ids-cli"></a>
### 見出しアンカーの挿入（`write-heading-ids` CLI）

`write-heading-ids` コマンドは、ドキュメントの Markdown 用の**ローカルかつ非LLM**な前処理ツールです。実装：`src/cli/write-heading-ids.ts` がファイルの検出を調整し、`src/markdown/write-heading-ids-core.ts` が行を解析してアンカーを挿入します。

有効な設定には、**少なくとも1つの `docs[]` ブロック**が必要です。各ブロックについて、`contentPaths` の下にある `.md` / `.mdx` ファイルを収集し、プロジェクトの `.translate-ignore` ルール（ドキュメント翻訳と同じ考え方）を適用し、オプションで `--path` / `--file` を使用してサブツリーに制限します。各ファイルは `applyHeadingAnchorsToMarkdown` で変換されます。コードブロック外のすべての**フラットなATX見出し**（`# …` から `###### …` まで）について、任意の形式の既存の見出しIDが選択したスタイルに置き換えられます。HTMLスタイルは、サフィックスのない見出しの上の行に `<a id="slug"></a>` を書き込みます。`--slug-style mdx-comment` は見出し行に `{/* #slug */}` を書き込みます（また、先行するHTMLアンカーを削除します）。スラッグは常に現在の見出しテキストから取得されます。`--remove` はHTMLアンカー、古典的な `{#id}` サフィックス、およびMDXコメントIDを削除しますが、新しいものは書き込みません。スラッグアルゴリズムは一般的なエコシステムに一致します — `github`（デフォルト）、`bitbucket`、`gitlab`、`pymdown`（オプションのUnicode正規化 / パーセントエンコーディングフラグ）、`azure-devops`、および `mdx-comment`（githubスラッグ + MDXコメント出力） — そのため、アンカーIDは既存のツール（doctoc、PyMdown、Docusaurusなど）と一貫性を保ちます。`--dry-run` は書き込まずに編集予定の内容を報告します。

ソースパスの後、同じコマンドがそれらの英語IDを各ロケールの既存の翻訳済みマークダウン（`resolveTranslatedOutputPath`）に再配置します。翻訳されたタイトルは再スラッグ化されません。見出し途中の`{#id}` / `{/* #id */}`は、選択されたスタイルが期待するサフィックス（またはHTMLアンカー）に戻されます。存在しないロケールファイルはスキップされます。

このコマンドは `translate-docs` や `sync` 内では**実行されません**。翻訳または公開前に、ソースファイル内で安定したフラグメントIDを確保したい場合に明示的に実行してください。

<a id="placeholder-protection"></a>
### プレースホルダー保護

翻訳前に、LLMによる破損を防ぐために、機微な構文が不透明なトークンに置き換えられます。以下の順序で適用されます（復元は逆順）：

1. **フェンスコードブロック**（3つ以上のバッククォートまたはチルダ。長いフェンスが短いフェンスを囲む場合を含む） - フェンス全体（情報文字列を含む）は <code v-pre>{{CDF_N}}</code> に置き換えられ、他の構造トークンと順序が保たれます。これにより、`::: code-group` や `::: tip` などのコンテナ内のサンプルがそのまま保持されます。フェンス情報文字列（VitePressのタブラベル）はソース言語のままです。閉じられていない開始フェンスはテキストとして残され、後続のコンテナクローザーが飲み込まれないようにします。
2. **見出しIDサフィックス**（ATX見出しの末尾にある従来の `{#id}` / MDX `{/* #id */}`）— 行から完全に取り除かれ、モデルには**送信されません**。復元後、対応する見出しの末尾に再び付加され、Docusaurusが有効なIDを認識できるようにします。見出し途中のコメントはテキストに残り、後のMDX / `{#…}` レイヤーで処理されます。マスクされたフェンス内の見出しは取り除かれません。
3. **HTMLタグとコメント**（`<strong>`、`<!-- ... -->`など） - 既知の許可リストにある小文字のHTMLタグは <code v-pre>{{HTM_N}}</code> トークンに置き換えられます。大文字のJSXタグ（`<Highlight>`、`<Tabs>`、`</Tab>`）はMDXレイヤー（ステップ6）で個別に処理されます。
4. **アドモニションマーカー**（`:::note`、`:::`） - 開始行のディレクティブプレフィックスのみが <code v-pre>{{ADM_OPEN_N}}</code> に置き換えられます。同じ行のタイトルはモデルが翻訳するために残されます。元のテキストと完全に同じ形で復元されます。
5. **ドキュメントアンカー**（HTMLの`<a id="…">`、見出しの途中に残ったDocusaurusの`{#…}`） - そのまま保持されます。
6. **MDX専用の構文**（`src/processors/mdx-placeholders.ts`）:
   - **MDXコメント**（行末の接尾辞ではない見出しの途中の`{/* #my-id */}`を含む`{/* … */}`）は<code v-pre>{{MDX_N}}</code>に置き換えられます。
   - **大文字のJSXタグ**（`<Highlight>`、`<Tabs>`、`<TabItem>`、`<TOCInline />`、`</Highlight>`） - <code v-pre>{{MDX_N}}</code>として保持され、翻訳可能な文字列属性（`label`、`tooltip`、`aria-label`）は、属性名が`docs[].protectAttributes`に含まれていない限り、タグ内で<code v-pre>{{JXA_N}}</code>に書き換えられます。`<Tabs values={[ { label: '…' } ]}>`オブジェクトリテラル内（`docs[].protectKeys`でスキップ可能）の`label:`と`<TabItem value="…">`（`label`属性が存在せず、小文字のスラッグのような値をスキップする場合）も抽出されます。`||JXA_N: …||`行としてセグメントに追加され、`restoreMdx`によってマージされて戻されます。
   - **MDXの波括弧式**（`{frontMatter.title}`、<code v-pre>style={{…}}</code>） - 深さを考慮したマッチングで、<code v-pre>{{MDX_N}}</code>に置き換えられます。
7. **MarkdownのURL**（`](url)`、`src="…"`） - 翻訳後にマップから復元されます。
8. **インラインコードスパン**（`` `code` ``）と**太字で囲まれたインラインコード**（`**`code`**`） - 保持されます。
9. **Markdownの強調**（オプション、CJK/RTLロケールでは自動的に有効化） - 強調の区切り文字はマスクされます。

モデルが応答を返した後、`translate-docs`はマップを復元し、セグメントを検証します。同じ二重波括弧トークンの多重集合が存在する必要があり、構造トークン（<code v-pre>{{HTM_N}}</code>、アドモニションマーカー、<code v-pre>{{CDF_N}}</code>）はその順序付けられた部分シーケンスを維持する必要があります（<code v-pre>{{ILC_N}}</code> / <code v-pre>{{URL_N}}</code> / <code v-pre>{{SE}}</code>などのコンテンツトークンは語順とともに移動する場合があります）。復元されたHTMLタグの種類は、保護されていないソースと一致する必要があり、また、残った二重波括弧の識別子は、ソースに既に存在していたものでなければなりません（したがって、作成されたトークンは失敗します）。ドキュメントのプロンプトはまた、各トークンを1回コピーし、構造トークンの順序を維持し、新しい二重波括弧のラッパーを作成しないようにモデルに要求します。機械的なチェックが引き続き権威を持ちます。

AstroテンプレートとMDX JSXの共有属性/キー保護は`src/processors/expression-attribute-protection.ts`で実装されており、`docs[].protectAttributes`と`docs[].protectKeys`によってブロックごとに駆動されます（[protectAttributes / protectKeys](/ja/reference/configuration#protectattributes-protectkeys)を参照）。

<a id="cache-translationcache"></a>
### キャッシュ (`TranslationCache`)

SQLiteデータベース (`node:sqlite` 経由) は、`(source_hash, locale)` をキーとして `translated_text`、`model`、`filepath`、`last_hit_at` および関連フィールドを持つ行を格納します。ハッシュは、正規化されたコンテンツ（空白文字を圧縮）のSHA-256の最初の16文字の16進数です。

各実行時、セグメントはハッシュとロケールで検索されます。キャッシュミスのみがLLMに送られます。翻訳後、現在の翻訳スコープ内でヒットしなかったセグメント行に対して`last_hit_at`がリセットされます。ドキュメント翻訳中のキャッシュヒットが成功すると、そのセグメントの古い`translation_failures`行がクリアされます。

`cleanup` は最初に `sync --force-update` を実行し、その後：

- 古いセグメント行（null `last_hit_at` / 空のファイルパス）を削除します。
- 解決されたソースパスがディスク上に存在しない場合（`doc-block:…`、`json-block:…`、`svg-files:…`など）、`file_tracking`キーを削除します。
- メタデータファイルパスが欠落しているファイルを指している翻訳行を削除します。
- 孤立した`translation_failures`行を削除します。
- 解決されたソースパスがディスク上に存在しない孤立した`markdown_source_issues`行を削除します。
- 設定にないロケール（`sourceLocale`、ルート`targetLocales`、およびブロックごとの`docs[]` / `json[]` `targetLocales`）のキャッシュ行を削除します（SQLiteのみ — 生成されたファイルを削除するには`purge-locale`を使用します）。

まずそのパスにバックアップを書き込むことになる`--backup <path>`が渡されない限り、`cache.db`をバックアップしません。

課金対象のモデル呼び出し (採用された翻訳と破棄された再試行) は `api_calls` に保存されます。呼び出しを記録するコマンドの実行後、UTC暦日で7日を超えた詳細行は月次の `api_totals` にロールアップされます。`usage` とダッシュボードの「使用量とコスト」ビューでは、両方のテーブルが統合されます。[使用量とコスト](/ja/guide/translation-dashboard/usage) を参照してください。

用語集 `Context` の注記および `glossary.contextFiles` はフィンガープリント化 (`prompt_context_hash`) され、UI、ドキュメント、JSON、SVG、および校正プロンプトに挿入されます。そのガイダンスを変更すると、次回の実行時に一致するキャッシュ済みセグメントおよびファイル追跡行が無効になります。ダッシュボード `user-edited` のキャッシュ行は保持されます。強制ではない行で推奨される用語集の翻訳のみを変更した場合、`--force` / `--force-update` までは既存のキャッシュがそのまま残ります。`Force` 行は、保存されたテキストに強制翻訳がまだ含まれておらず、出力にその翻訳が欠落しているファイルに対して未変更ファイルのスキップが拒否された場合にのみ、セグメントのソースにその用語が含まれているとキャッシュミスが発生します。その行の `Context` は空のままにしてください。コンテキスト注記は引き続きロケール全体を更新します。ドキュメントプロンプトには用語集の序文が含まれており、引用されたUIラベルにはカタログの文言を使用することが求められ、英語のラベルをそのまま残すことは禁止されています。引用ラベルのルールと散文の活用ルールは別個のものです。引用ラベルはカタログの形式を維持しますが、文中のタイトルケースは活用される場合があります。ヒンディー語のようなネイティブスクリプトのロケールでも、ユーザーが目にするUIラベルはターゲットスクリプトで記述する必要があります。Markdownでは、引用された2〜5語のUIラベル（カタログキーまたはシードされたラベル形式のプレフィックス）を削除した翻訳済みセグメントも拒否されます。引用とは、太字、インラインコード、ラベルである見出し、またはラベルのみの行を指します。用語を含む長い見出しは、翻訳された見出しに英語のフレーズが残っている場合にのみ警告されます。`1 day` のような期間のサンプルがインラインコードのテーブルセル全体である場合は、ヒントとして保持されます。文中のタイトルケースはヒントであるため、翻訳は活用可能です（ヒンディー語の `Cursor account` は、辞書形式の `कर्सर खाता` ではなく `कर्सर खाते` になる場合があります）。`Sign in` のような単一の内容語ラベルはヒントとして保持されます。チェックでは翻訳内の大文字と小文字の区別は無視されるため、ソースが引用している場合、文中の小文字のラベルもカウントされます。同じ単語を使用する通常の散文は、それら活用させることができます。シードされたプレフィックスは、共有翻訳がプレースホルダーのない短いフレーズである大文字のラベルである必要があり、文の語幹はシードされません。そのチェックは、設定された残りのモデルを再試行し、セグメントを分割しません。各ロック済みラベルの再試行、およびキャッシュがまだラベルを見逃している場合の用語集レビューの再翻訳では、欠落している英語のラベルと必要なカタログ翻訳が指定されます。

`translate-docs` コマンドは **ファイル追跡** も使用するため、変更されていないソースで既存の最新出力がある場合は、作業を完全にスキップできます。`--check-cache` はすべてのロケールを再度開いてキャッシュされたセグメントを再検証し、`--force-update` はセグメントキャッシュを使用しつつすべてのロケールのファイル処理を再実行します。`--force` はファイル追跡をクリアし、API 翻訳のセグメントキャッシュ読み取りをバイパスします。Markdown セグメントに対して試行されたモデルが AST 検証に失敗した場合、`translate-docs` はセグメントを段階的に分割して小さなパーツで再試行できます（`docs[].segmentSplitting.qualityRetrySplit`、デフォルトで有効）。同じ品質エラーが 3 回発生すると、そのモデルリストは早期に終了します。フラグの完全な表については、[Documents — cache behaviour and flags](/ja/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags) を参照してください。

**バッチプロンプト形式:** `translate-docs --prompt-format`は、`LlmClient.translateDocumentBatch`のみのXML（`<seg>` / `<t>`）またはJSON配列/オブジェクトの形式を選択します。抽出、プレースホルダー、検証は変更されません。[バッチプロンプト形式](/ja/guide/documents/cli-options#batch-prompt-format)を参照してください。

<a id="output-path-resolution"></a>
### 出力パスの解決

`resolveDocumentationOutputPath(config, cwd, locale, relPath, kind)`はソース相対パスを出力パスにマッピングします：

- `nested` スタイル (デフォルト): Markdown には `{outputDir}/{locale}/{relPath}` を使用します。
- `doc-system` スタイル: `docsRoot` の下では、出力は `{outputDir}/{locale}/[localeSubpath/]{relativeToDocsRoot}` を使用します。`docsRoot` 外のパスはネストされたレイアウトにフォールバックします。エイリアス: `docusaurus` (デフォルト `localeSubpath` = Docusaurus プラグインパス)、`astro-starlight` (デフォルトは空の `localeSubpath`)、`vitepress` (空の `doc-system` と同じ `localeSubpath`; BCP-47 フォルダの大文字と小文字を保持)。
- `flat` スタイル: `{outputDir}/{stem}.{locale}{extension}`。`flatPreserveRelativeDir` が `true` の場合、ソースサブディレクトリは `outputDir` の下に保持されます。
- **カスタム** `pathTemplate`: `{outputDir}`、`{locale}`、`{LOCALE}`、`{relPath}`、`{stem}`、`{basename}`、`{extension}`、`{docsRoot}`、`{relativeToDocsRoot}` を使用する任意の Markdown レイアウト。
- **カスタム** `jsonPathTemplate`: JSON ラベルファイル用の個別のカスタムレイアウト。同じプレースホルダーを使用。
- `linkRewriteDocsRoot` は、翻訳された出力がデフォルトのプロジェクトルート以外に配置される場合に、フラットリンク書き換えツールが正しいプレフィックスを計算できるようにする。

<a id="flat-link-rewriting"></a>
### フラットリンクの書き換え

`docsOutput.style === "flat"`の場合、翻訳されたMarkdownファイルは、ロケールサフィックス付きでソースと並んで配置されます。ページ間の相対リンクは、`readme.de.md`内の`[Guide](./guide.md)`が`guide.de.md`を指すように書き換えられます。`rewriteRelativeLinks`によって制御されます（カスタム`pathTemplate`のないフラットスタイルでは自動的に有効になります）。同じパスは、`postProcessing.regexAdjustments`が実行される前に、Markdown以外のアセットURLにファイルごとの深さのプレフィックスを付加します — [Flat link rewriter](/ja/guide/images-and-screenshots/link-rewriting#the-flat-link-rewriter-and-two-step-flow)を参照してください。

---

<a id="json-internals"></a>
## JSON の内部構造

| ステップ | コンポーネント | 結果 |
| --- | --- | --- |
| 1 | `json[].contentPaths` | ファイルが解決されました（ファイル、ディレクトリ、またはグロブ） |
| 2 | `NestedJsonExtractor` | `keyPolicy`によって選択された文字列リーフ（ドットパス + ミニマッチ） |
| 3 | `PlaceholderHandler` + バッチ + `TranslationCache` | キャッシュヒット → スキップ; ミス → `LlmClient.translateDocumentBatch`（共有SQLite） |
| 4 | `NestedJsonExtractor.reassemble` | `expandJsonBlockOutputPath(outputPathTemplate)`を介した出力ファイル |

- `NestedJsonExtractor` (`src/extractors/nested-json-extractor.ts`) は任意のネストされた JSON を走査し、翻訳可能な文字列リーフごとに1つのセグメントを出力します。`keyPolicy.mode` (`allowlist`、`denylist`、または `both`) は、ドット表記の minimatch でパスをフィルタリングします（`slug` のようなベア名は最終キーセグメントに一致します）。
- キャッシュファイルの追跡は `file_tracking` の `json-block:{blockIndex}:{projectRelPath}` を使用します（ドキュメントや SVG と同じ `cacheDir`）。
- Docusaurus `write-translations` カタログ (`{ message, description }` 形式) には**使用されません**。これらはドキュメント (`translate-docs` 内の `docs[].docusaurusCatalogDir` + `JsonExtractor`) を使用します。
- `t()` UI 文字列には**使用されません**。UI 文字列 (`strings.json` + フラットバンドル) を使用します。
- CLI：`translate-json`；オーケストレーションは`src/cli/translate-json-run.ts`内。initテンプレート：`ui-json-bundles`。

---

<a id="shared-infrastructure"></a>
## 共有インフラストラクチャ

<a id="llmclient"></a>
### `LlmClient`

Vercel AI SDK (`ai` + `@ai-sdk/openai-compatible`) 上に構築された、プロバイダーに依存しないチャットクライアント。アクティブなプロバイダーを `provider` / `providers` から解決し、そのプロバイダーの `baseUrl` + API キー用の OpenAI 互換クライアント (`createOpenAICompatible`) を構築し、すべての呼び出しを `generateText` 経由でルーティングします。`OpenRouterClient` は非推奨のエイリアスとして保持されます。主な動作:

- **モデルフォールバック**: 解決済みリスト内の各モデルを順番に試行し、リクエストまたは解析の失敗時にフォールバックします。各ターゲットロケールは独自の解決済みチェーンを取得します。設定されている場合は`localeModels(locale)`が最初、次に`uiModels`（UIパイプラインのみ）、そして`translationModels`です。ドキュメント、JSON、SVGの翻訳は、非UIチェーンを持つロケールごとのクライアントを作成します。代わりに`bench-models`コマンドは、設定されたIDごとに1つのシングルモデルクライアントを構築し（`translationModels`、`uiModels`、および`localeModels`の結合。`translationModels: [id]`、フォールバックなし）、各モデルの時間を計測し、独立して価格設定できるようにします。
- **リクエストタイムアウト**: アクティブなプロバイダーで`requestTimeout`（秒）または`requestTimeoutMs`が指定されている場合、または設定の最上位にある同じキー（デフォルト120秒）が、`AbortSignal.timeout`を介して各リクエストを中止します。CLIが`check-models`（任意のプロバイダー）のためにプロバイダーのモデルリストをロードする際、同じ値が`GET /models`に適用されます。未知のモデルIDを破棄するオプションの事前フライトフィルターは、アクティブなプロバイダーがOpenRouterの場合にのみ実行されます。
- **OpenRouter追加機能**（`openrouter`がアクティブな場合のみ）：`provider`リクエストフィールドおよび`HTTP-Referer`/`X-Title`ヘッダーを介したスループットルーティング。トークン使用量はすべてのプロバイダーで報告されます。OpenRouterとCheaper Inferenceは、請求されたUSD金額（`usage.cost`。Cheaper Inferenceは`cheaper_inference.billing.billed_cost_usd`にフォールバック）も返します。プロバイダーがその金額を省略した場合、USDコストは`providers.<name>.modelPricing`、次にプロバイダー全体の`pricing`デフォルト、次にmodels.devの入力および出力リスト価格から計算され、`api_calls`行に保存されます。プロバイダーが報告したコスト（`0`を含む）は決して置き換えられません。不明なコストは未設定のままです。呼び出しの価格設定は`<cacheDir>/benchmark-scores.json`のmodels.devスライスのみを読み取り、languagebenchやArenaファイルをダウンロードしません。
- **デバッグトラフィックログ**: `debugTrafficFilePath`が設定されている場合、リクエストとレスポンスのJSONをファイルに追記します（プログラムによる）。CLI `--debug-failed`は、失敗したUI、ドキュメント、JSON、SVGの翻訳チェック試行について、システム/ユーザープロンプト、生のアシスタント応答、および検証エラーを含む`FAILED-TRANSLATION`ファイルを`cacheDir`の下に書き込みます。プロバイダーAPI / 空のボディの失敗は、プロンプトのみのファイルをダンプする代わりにコンソールに表示されます。

``suggest-models`` とダッシュボードの「モデル」タブはLLMを呼び出しません。これらは、languagebench ChrFとLMArena Arena Scoreから得られる品質インデックスを用いて、アクティブなプロバイダーのチャットカタログをランク付けします。価格は、100万トークンあたりのUSDレートを3:1の割合でブレンドしたものです（カタログ、次にmodels.dev、次にlanguagebench）。``--quality`` はインデックスでソートし、``--price`` は品質と価格のパレートフロンティアをたどります。これらはオプションで ``providers.<name>.translationModels`` を置き換えます。集計は ``<cacheDir>/benchmark-scores.json`` に格納されています。[AIモデル](/ja/guide/ai-models) および [suggest-models](/ja/reference/cli-commands/models#suggest-models) を参照してください。

<a id="config-loading"></a>
### 設定の読み込み

`loadI18nConfigFromFile(configPath, cwd)`パイプライン：

1. `ai-i18n-tools.config.json` (JSON) を読み取って解析します。
2. `mergeWithDefaults` - `defaultI18nConfigPartial`とディープマージし、`docs[].sourceFiles`エントリを`contentPaths`にマージします。
3. `expandTargetLocalesFileReferenceInRawInput` - `targetLocales`を配列に強制変換し、パスのようなエントリを拒否します（`ui-languages.json`へのパスではなく、BCP-47コードである必要があります）；`languagesManifestPath`は`mergeWithDefaults`中に`{ui.flatOutputDir}/ui-languages.json`にデフォルト設定されます。
4. `expandDocumentationTargetLocalesInRawInput` - 各`docs[].targetLocales`エントリについても同様です。
5. `expandJsonTargetLocalesInRawInput` - 各 `json[].targetLocales` エントリで同じです。
6. `parseI18nConfig` - Zod 検証 + `validateI18nBusinessRules`。
7. `applyProviderOverrideToRawInput` - CLI で `-P` / `--provider` が渡された場合。
8. `applyEnvOverrides` - `OPENROUTER_BASE_URL`、`OLLAMA_BASE_URL`、`I18N_SOURCE_LOCALE`、および `I18N_TARGET_LOCALES` が設定されている場合に適用します (API キーは `LlmClient` 内でプロバイダーごとに個別に解決されます)。
9. `augmentConfigWithUiLanguagesMaster` - バンドルされたマスターカタログからマニフェスト表示名を添付します。
10. `assertEffectiveLocalesInUiLanguagesMaster` - 該当する場合、マスターカタログに対してロケールコードを検証します。

`init`は`initConfigTemplates`からスターター設定を書き込みます: `ui-markdown` (UI文字列とフラットなREADMEブロック)、`docs-markdown` (READMEとMarkdownのみ)、`ui-docusaurus`、`ui-starlight`、`ui-vitepress` (VitePressドキュメント + `vitepressThemeCatalog`)、`ui-nextra` (Nextraドキュメント + `nextraDictionaryPath`)、`ui-astro-website` (プレーンなAstro UI。`.astro`ページの翻訳には`docs[]`を追加)、`ui-json-bundles` (JSON `json[]`のみ)、`ui-python`、`ui-python-gettext`、`ui-python-django`、`ui-python-flask`。`--with-readme`は、`README.md`をまだリストしていないテンプレートに同じREADMEブロックを追加し、`translateDocs`をオンにします。詳細は[UI文字列 — 初期化](/ja/guide/ui-strings/#step-1-initialise)、[READMEとMarkdownドキュメントにi18nを追加する](/ja/guide/add-i18n-to-readme)、[Pythonアプリケーション](/ja/guide/ui-strings/python)を参照してください。

<a id="logger"></a>
### ロガー

`Logger`は、ANSIカラー出力で`debug`、`info`、`warn`、`error`レベルをサポートします。詳細モード（`-v`）では`debug`が有効になります。`logFilePath`が設定されている場合、ログ行はそのファイルにも書き込まれます。

<a id="self-localisation-tool-ui"></a>
### 自己ローカライズ（ツールUI）

このツールは、CLIヘルプ、トラフィックの多いログ/サマリー/エラーメッセージ、および翻訳ダッシュボードといった自身のUIを、ユーザーのために翻訳するコンテンツとは別にローカライズします。

- **ロケールの解決** (`resolveUiLocale` / `src/core/ui-locale.ts`): UIロケールを `-L` / `--ui-lang` > `AI_I18N_LANG` > 設定 `uiLanguage` > ホストOSのロケール (`Intl.DateTimeFormat().resolvedOptions().locale`) の順で選択します。候補は正規化された後、同梱されたバンドルセットと完全一致、または最も近いバリエーション（例: `pt-PT` → `pt-BR`、`en-US` → `en-GB`）で照合され、ソースロケール (`en-GB`) にフォールバックします。CLIはヘルプ構築前（事前解析のargvスキャン）に一度解決を行い、設定読み込み後にもう一度解決を行うため、`uiLanguage`が適用されます（フラグと環境変数が優先されます）。
- **ランタイム** (`src/i18n/index.ts`): <code v-pre>{{name}}</code> 補間を備えた最小限の `t(source, vars)` であり、英語のソース文字列をキーとして `src/i18n/locales/<code>.json` 内のロケールごとのフラットなバンドル（ビルド時に `dist/i18n/locales` へコピー）を参照します。`plurals: true` を使用した呼び出しにより、ソースロケールファイルを含むそのバンドルの `<hash>_<form>` キーからCLDRの基数形式が選択されます。キーやバンドルが見つからない場合はソーステキストが返されます。プレーンな文字列はキーがそのままデフォルト値となり、ハッシュ検索は行われません。メッセージ内で複数形にできるカウントは1つのみです。2つ目のカウント対象名詞は、ログやダッシュボードで結合される別の `t()` 呼び出しとして扱われます。
- **ダッシュボード**: サーバーは解決されたUIロケールに対応する `{ locale, dir, bundle }` を返す `GET /api/ui-i18n` を公開します。フロントエンドは `<html lang>` / `dir` を設定し、`data-i18n*` 属性を介して静的マークアップをローカライズし、同じバンドルから複数形の呼び出しを解決します。
- **ドッグフーディング**: バンドルは `pnpm i18n:self` (`sync-ui --ui-block src/i18n/strings.json`) によって生成されます。これは `ai-i18n-tools.config.json` 内のCLIおよびダッシュボードの `ui` ブロックを抽出・翻訳します。カタログキーは `src/cli/` および `src/i18n/` 全体での `t()` 呼び出しと、`src/dashboard-app/index.html` 内のダッシュボードの `data-i18n*` マーカーから取得されます。

---

<a id="extension-points"></a>
## 拡張ポイント

<a id="custom-function-names-ui-extraction"></a>
### カスタム関数名（UI抽出）

設定を通じて非標準の翻訳関数名を追加します。

```json
{
  "ui": {
    "uiExtractor": {
      "funcNames": ["t", "i18n.t", "translate", "i18n.translate"],
      "extensions": [".js", ".jsx", ".ts", ".tsx", ".astro", ".html"],
      "htmlI18nAttributes": ["data-i18n", "data-i18n-title", "data-i18n-placeholder", "data-i18n-alt", "data-i18n-aria-label"]
    }
  }
}
```

（`ui.reactExtractor`は`ui.uiExtractor`の完全にサポートされたエイリアスです。）

`.html` / `.htm`を`extensions`に追加して、`extract`中にHTMLマーカー属性をスキャンします。`ui.uiExtractor.htmlI18nAttributes`はオプションで、デフォルトは`["data-i18n", "data-i18n-title", "data-i18n-placeholder"]`です。`data-i18n`は要素の`textContent`にマッピングされ、`data-i18n-<attr>`はその属性の値にマッピングされます（例：`data-i18n-aria-label`）。

<a id="custom-extractors"></a>
### カスタムエクストラクタ

パッケージから `ContentExtractor` を実装します。

```ts
import { BaseExtractor, type Segment } from 'ai-i18n-tools';

class MyExtractor extends BaseExtractor {
  readonly name = 'my-format';
  canHandle(filepath: string) { return filepath.endsWith('.myext'); }
  extract(content: string, filepath: string): Segment[] { /* … */ }
  reassemble(segments: Segment[], translations: Map<string, string>): string { /* … */ }
}
```

`'ai-i18n-tools'` からエクスポートされたパブリックエクストラクタクラスを拡張して、カスタムエクストラクタを登録します (例: `MarkdownExtractor` をサブクラス化します)。CLI は組み込みエクストラクタを内部的に接続します。`doc-translate.ts` のディープインポートはサポートされていません。

<a id="custom-output-paths"></a>
### カスタム出力パス

任意のファイルレイアウトには `docsOutput.pathTemplate` を使用します

```json
{
  "docs": [
    {
      "docsOutput": {
        "pathTemplate": "{outputDir}/{locale}/{relativeToDocsRoot}"
      }
    }
  ]
}
```

---

<a id="source-tree"></a>
## ソースツリー

<details>
<summary>完全な <code>src/</code> レイアウト (ファイルレベルの参照)</summary>

```text
src/
├── index.ts                        Public API re-exports
│
├── cli/
│   ├── index.ts                    CLI entry point (commander)
│   ├── extract-strings.ts          `extract` command implementation
│   ├── mark-html.ts                `mark-html` command (insert bare `data-i18n*` markers into HTML)
│   ├── translate-ui-strings.ts     `translate-ui` command implementation
│   ├── doc-translate.ts            `translate-docs` command (documentation files only)
│   ├── translate-json-run.ts       `translate-json` command (`json[]` nested locale bundles)
│   ├── translate-svg.ts            `translate-svg` command (SVG files from `config.svg`)
│   ├── write-heading-ids.ts        `write-heading-ids` command (markdown heading anchors)
│   ├── bench-models.ts             `bench-models` command (per-model translate latency/token/cost benchmark)
│   ├── helpers.ts                  Shared CLI utilities
│   └── file-utils.ts               File collection helpers
│
├── markdown/
│   └── write-heading-ids-core.ts   Slug styles + `<a id="…">` insertion for `write-heading-ids`
│
├── core/
│   ├── types.ts                    Zod schemas + TypeScript types for all config shapes
│   ├── config.ts                   Config loading, merging, validation, init templates
│   ├── cache.ts                    SQLite translation cache (node:sqlite)
│   ├── prompt-builder.ts           LLM prompt construction for docs and UI strings
│   ├── output-paths.ts             Docusaurus / flat output path resolution
│   ├── ui-languages.ts             ui-languages.json loading and locale resolution
│   ├── ui-locale.ts                Resolve the tool's own UI locale (flag/env/config/OS → shipped bundle)
│   ├── locale-utils.ts             BCP-47 normalisation, locale list parsing, script/Han-variant validation
│   └── errors.ts                   Typed error classes
│
├── extractors/
│   ├── base-extractor.ts           Abstract base class for all extractors
│   ├── ui-string-extractor.ts      JS/TS and `.astro` UI scanner (Babel via `ui-string-babel.ts`)
│   ├── ui-string-babel.ts          Babel `t()` discovery (`extractUiCallsFromFileContent`)
│   ├── ui-string-locations.ts      Source locations for extracted UI strings
│   ├── html-i18n-marks.ts          HTML `data-i18n*` marker scanner + `mark-html` annotator
│   ├── classify-segment.ts         Heuristic segment type classification
│   ├── markdown-extractor.ts       Markdown / MDX segment extraction
│   ├── markdown-segment-split.ts   Optional segment splitting for long markdown blocks
│   ├── frontmatter-fields.ts       Selective YAML front matter field translation
│   ├── astro-template-extractor.ts `.astro` parse-and-replace (HTML + template expressions; used by `translate-docs`)
│   ├── json-extractor.ts           Docusaurus catalog JSON extraction (`translate-docs`)
│   ├── nested-json-extractor.ts    Arbitrary nested JSON leaves (`translate-json`, `json[]`)
│   └── svg-extractor.ts            SVG text extraction
│
├── processors/
│   ├── placeholder-handler.ts      Chain: HTML → admonitions → anchors → MDX → URLs → emphasis
│   ├── expression-attribute-protection.ts  Shared protected attribute/key lists (Astro + MDX JSX)
│   ├── url-placeholders.ts         Markdown URL protection/restore
│   ├── admonition-placeholders.ts  Docusaurus admonition protection/restore
│   ├── anchor-placeholders.ts      HTML anchor / heading ID protection/restore
│   ├── html-tag-placeholders.ts    Lowercase HTML tag / comment protection ({{HTM_N}})
│   ├── placeholder-integrity.ts    Pre/post-restore token sequence + tag-kind + invented {{IDENT}} checks
│   ├── mdx-placeholders.ts         MDX comments, JSX tags, brace expressions, JSX attribute extraction
│   ├── batch-processor.ts          Segment → batch grouping (count + char limits)
│   ├── validator.ts                Post-translation structural checks
│   └── flat-link-rewrite.ts        Relative link rewriting for flat output
│
├── api/
│   ├── llm-client.ts               LlmClient: provider-agnostic chat client (AI SDK) with model fallback chain
│   └── provider-models-catalog.ts  Fetch/parse any provider's OpenAI-compatible GET /models catalog
│
├── glossary/
│   ├── glossary.ts                 Glossary loading (CSV + auto-build from strings.json)
│   ├── matcher.ts                  Term hint extraction for prompts
│   └── translation-context.ts      contextFiles loader and guidance fingerprints
│
├── runtime/
│   ├── index.ts                    Runtime re-exports
│   ├── template.ts                 interpolateTemplate, flipUiArrowsForRtl
│   ├── ui-language-display.ts      getUILanguageLabel, getUILanguageLabelNative
│   └── i18next-helpers.ts          RTL detection, i18next setup factories
│
├── i18n/                           Self-localisation runtime for the tool's own UI
│   ├── index.ts                    t(source, vars) + bundle/manifest loaders (keyed by English source string)
│   └── locales/                    Shipped UI bundles (de.json, es.json, …; generated by `pnpm i18n:self`)
│
├── dashboard-app/
│   ├── index.html                  Translation Dashboard static UI (HTML/CSS/JS)
│   ├── app.js
│   └── styles.css
│
├── server/
│   └── translation-dashboard.ts    Express app for Translation Dashboard (cache / strings.json / glossary)
│
└── utils/
    ├── logger.ts                   Leveled logger with ANSI support
    ├── hash.ts                     Segment hash (SHA-256 first 16 hex)
    ├── table.ts                    Display-width aware table rendering (CJK/emoji column alignment)
    ├── load-dotenv.ts              Load `.env` / `.env.local` beside the config when no API key is set
    └── ignore-parser.ts            .translate-ignore file parser
```

</details>
