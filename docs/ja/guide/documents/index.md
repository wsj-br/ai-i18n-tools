<a id="documents"></a>
# ドキュメント

`translate-docs`、Markdown、MDX、`.astro`、および`docs[]`設定ブロックにリストされているプレーンなHTMLページ用のパイプラインのリファレンスです。各ブロックの`contentPaths`フィールドには、翻訳するファイルまたはフォルダーがリストされています。これらのファイルは`sourceLocale`で書かれており、任意の言語を使用できます。例の英語は単なるサンプルです。初めてサイトに言語を追加しますか？[ウェブサイトまたはドキュメントサイトにi18nを追加する](/ja/guide/add-i18n-to-website)から始めてください。リポジトリのREADMEやその他のMarkdownファイル（通常はアプリの隣にあるもの）：[READMEとMarkdownドキュメントにi18nを追加する](/ja/guide/add-i18n-to-readme)。プレーンなHTMLページ（ロケールごとに1ファイル）については、[HTMLページ](/ja/guide/documents/html-pages)で説明されています。

フレームワークのシェル文字列（ナビゲーションバー、サイドバー、テーマ）は、別のパイプラインではなく、同じ実行で翻訳されます。以下の表にあるフレームワークガイドは、それぞれがどのように行うかを説明しています：Docusaurusの場合は`docusaurusCatalogDir`、VitePressの場合は`docsOutput.vitepressThemeCatalog`、Nextraの場合は`docs[].nextraDictionaryPath`、Fumadocsの場合は`docsOutput.fumadocsUiCatalog`です。Nextraの`_meta.ts`とFumadocsの`meta.json`のサイドバーラベルは自動的に収集されます。Astro Starlightは多くのロケール向けに組み込みのUI文字列を提供しており、オプションの上書きは`docs[]`ブロックで`jsonPathTemplate`を使用できます。

Markdownに埋め込まれたPNGやその他のラスター画像については、[画像とスクリーンショット](/ja/guide/images-and-screenshots/)を参照してください。`translate-docs`は代替テキストのみを翻訳し、ラスターファイルをコピーしません。

README またはドキュメント内のオプションの **言語スイッチャー** ブロックについては、`docsOutput.style` を `"flat"` に設定してください - [言語スイッチャー](/ja/guide/documents/language-switcher) を参照してください。

[SVG](/ja/guide/svg-translation/) ファイルは、`features.translateSVG` が有効な場合に [`translate-svg`](/ja/reference/cli-commands/content#translate-svg) を介して翻訳されます - `docs[]` / `contentPaths` は経由しません。

ドキュメントフレームワークのシェル/テーマ文字列とは無関係な任意のネストされたUI JSONバンドルは、`docs[]`ではなく、[JSON](/ja/guide/json)パイプラインに属します。

各UIブロックには、デフォルトでドキュメント用の用語集ヒントとして`strings.json`が含まれます（`uiGlossary`、デフォルトは`true`）。`translate-docs`は、セグメントに一致する用語が登場した際に、それらの翻訳をLLMプロンプトのヒントとして再利用します。ドキュメントプロンプトに含めないカタログでは、`uiGlossary`を`false`に設定します。オプションの`glossary.userGlossary`により、製品用語のCSVオーバーライドが追加されます（`translate-ui`および`proofread-ui`と共有）。狭い列に収めるために使用されるコンパクトなUIラベル略語（例：`Size` → `Tam`）は、UI翻訳では引き続き使用できますが、ドキュメントの用語集ヒントからは除外されます。`glossary-generate`でスターターCSVを生成し、翻訳ダッシュボードの[用語集](/ja/guide/translation-dashboard/glossary)タブで行を編集するか、[設定 — `glossary`](/ja/reference/configuration#glossary)および[用語集](/ja/guide/glossary)を参照してください。

<a id="per-locale-model-overrides"></a>
### ロケールごとのモデルオーバーライド

`translate-docs` と `sync` の docs ステップは、**ターゲットロケールごとに**モデルを解決します。設定されている場合は `localeModels(locale)` が最初に、次にプロバイダーのグローバルな `translationModels` チェーンが使用されます。この機能は、特定の言語でデフォルトのフォールバックリストとは異なるモデルが必要な場合に使用します。例えば、グローバルチェーンがポルトガル語をうまく処理できない場合に、`pt-BR` ドキュメントには Gemini を優先的に使用するなどです。[AI モデル](/ja/guide/ai-models#model-fallback-chain) および [設定 - `localeModels`](/ja/reference/configuration#provider-and-providers) を参照してください。

<a id="which-guide-to-read"></a>
## 読むべきガイド

| あなたのセットアップ | ここから始める |
| --- | --- |
| Docusaurus サイト | `init -t ui-docusaurus`, `docsOutput.style = "docusaurus"` - [Docusaurus](/ja/guide/integrations/docusaurus) |
| VitePress サイト | テーマ用に `init -t ui-vitepress` + `vitepressThemeCatalog` - [VitePress](/ja/guide/integrations/vitepress) |
| Nextra サイト | 辞書用に `init -t ui-nextra` + `nextraDictionaryPath` (サイドバー `_meta.ts` は自動) - [Nextra](/ja/guide/integrations/nextra) |
| Fumadocs サイト | UI 用に `init -t ui-fumadocs` + `fumadocsUiCatalog` (サイドバー `meta.json` は自動) - [Fumadocs](/ja/guide/integrations/fumadocs) |
| Astro Starlight | `init -t ui-starlight` - [Astro Starlight](/ja/guide/integrations/astro#astro-starlight) |
| プレーンHTMLページ | `init -t docs-plain-html` - [HTMLページ](/ja/guide/documents/html-pages) |
| フラットドキュメント（README、変更履歴など） | [READMEとMarkdownドキュメントにi18nを追加する](/ja/guide/add-i18n-to-readme) — `init -t docs-markdown`または`--with-readme`。レイアウト：[出力レイアウト](/ja/guide/documents/output-layouts)、[言語スイッチャー](/ja/guide/documents/language-switcher) |
| 翻訳されたファイルの保存場所 | [出力レイアウト](/ja/guide/documents/output-layouts) |
| ページ間の`#anchor`リンク | [アンカーリンク](/ja/guide/documents/anchor-links) |
| リンクとアセットの URL 書き換え (`regexAdjustments`) | [リンクの書き換え](/ja/guide/documents/link-rewriting) |
| ドキュメント内のスクリーンショット | [画像とスクリーンショット](/ja/guide/images-and-screenshots/) |
| 製品用語とUI/ドキュメントの一貫性 | [設定 — `glossary`](/ja/reference/configuration#glossary)、[用語集](/ja/guide/glossary) |
| `translate-docs`フラグとキャッシュ | [CLIオプション](/ja/guide/documents/cli-options) |

<a id="step-1-initialise-for-documentation"></a>
## ステップ1: ドキュメントの初期化

```bash
ai-i18n-tools init -t ui-docusaurus -P openai
```

Astro Starlight ドキュメントサイトの場合：

```bash
ai-i18n-tools init -t ui-starlight -P cheaperinference
```

VitePressドキュメントサイトの場合:

```bash
ai-i18n-tools init -t ui-vitepress -P anthropic
```

ナビ/サイドバー/フッター文字列のために `docsOutput.vitepressThemeCatalog` を設定します - [VitePress 統合](/ja/guide/integrations/vitepress) を参照してください。

Nextraドキュメントサイトの場合:

```bash
ai-i18n-tools init -t ui-nextra -P gemini
```

テーマ辞書文字列のために `docs[].nextraDictionaryPath` を設定します - [Nextra 統合](/ja/guide/integrations/nextra) を参照してください。サイドバーの `_meta.ts` ラベルは自動的に収集されます。

Fumadocsドキュメントサイトの場合:

```bash
ai-i18n-tools init -t ui-fumadocs -P groq
```

UI オーバーライドのために `docsOutput.fumadocsUiCatalog` を設定します - [Fumadocs 統合](/ja/guide/integrations/fumadocs) を参照してください。サイドバーの `meta.json` ラベルは自動的に収集されます。

プレーンなAstroウェブサイトUI（Starlightなし）の場合：

```bash
ai-i18n-tools init -t ui-astro-website -P ollama
```

このテンプレートはUIの抽出のみを有効にします。ページHTMLの翻訳には、`features.translateDocs`も設定し、`docs[]`ブロックを追加してください（[Astroウェブサイトページ（解析と置換）](/ja/guide/ui-strings/astro-website#pages-parse-and-replace)を参照）。[`examples/astro-website`](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/astro-website/)設定には、両方のパイプラインが一緒に示されています。

生成された`ai-i18n-tools.config.json`を編集します。

- `provider` と `providers` — `init -P <provider>` がそのプリセットをスキャフォールドします。`translate-docs` または `sync` の前に API キーを設定してください (Ollama にはキーは不要です)。[プロバイダーと API キー](/ja/guide/quick-start#provider-and-api-key)、[LLM プロバイダー](/ja/guide/providers-and-models)、[AI モデル](/ja/guide/ai-models) を参照してください。
- `sourceLocale` - ソース言語 (`docusaurus.config.js` の `defaultLocale` と一致させる必要があります)。
- `targetLocales` - BCP-47 ロケールコードの配列 (例: `["de", "fr", "es"]`)。
- `cacheDir` - すべてのパイプラインで共有される SQLite キャッシュディレクトリ (および `--write-logs` のデフォルトのログディレクトリ)。
- `docs` - ドキュメントブロックの配列。各ブロックにはオプションの`description`、`contentPaths`（文字列または配列、ファイル、ディレクトリ、またはglob）、`outputDir`、オプションの`docusaurusCatalogDir`、`docsOutput`、オプションの`segmentSplitting`、`translateFrontmatterFields`、`protectAttributes`、`protectKeys`、`targetLocales`、`addFrontmatter`などがあります。
- `docs[].description` - メンテナ向けのオプションの短いメモ。設定すると、`translate-docs`の見出しと`status`のセクションヘッダーに表示されます。
- `docs[].contentPaths` - markdown/MDX/`.astro`ソース（およびDocusaurusシェルJSON用のオプションの`docusaurusCatalogDir`）。
- `docs[].outputDir` - そのブロックの翻訳出力ルート。
- `docs[].docsOutput.style` - `"nested"`（デフォルト）、`"flat"`、`"doc-system"`、またはエイリアス`"docusaurus"` / `"astro-starlight"` / `"vitepress"` / `"nextra"` / `"fumadocs"`（[出力レイアウト](/ja/guide/documents/output-layouts)を参照）。
- `ui[].uiGlossary` - `true`（デフォルト）の場合、そのブロックの`strings.json`がドキュメントセグメントの用語ヒントを提供します（[設定 — `ui`](/ja/reference/configuration#ui)を参照）。
- `glossary.userGlossary` - 固定された製品用語翻訳用のオプションCSV。UIパイプラインでも使用され、ダッシュボードの[用語集](/ja/guide/translation-dashboard/glossary)タブで編集可能です。

**プライマリ対サプライメンタリ：** ローカライズされたページには `contentPaths` を使用してください。`write-translations` から Docusaurus シェルの JSON も必要な場合は、`docusaurusCatalogDir` を設定します。ページの翻訳のみを行う場合は、`docusaurusCatalogDir` を省略してください。

<a id="step-2-translate-documents"></a>
## ステップ2: ドキュメントを翻訳する

```bash
ai-i18n-tools translate-docs
```

これは、すべての `docs[]` ブロックの `contentPaths` 内のすべてのファイル（および `docusaurusCatalogDir` が設定されている場合の Docusaurus カタログ JSON）を、すべての有効なドキュメントロケールに翻訳します。すでに翻訳されたセグメントは SQLite キャッシュから提供され、新規または変更されたセグメントのみが LLM に送信されます。

単一のロケールを翻訳するには：

```bash
ai-i18n-tools translate-docs --locale de
```

翻訳が必要な内容を確認するには：

```bash
ai-i18n-tools status
```

フラグ、キャッシュの動作、およびバッチプロンプトの形式については、[CLIオプション](/ja/guide/documents/cli-options)を参照してください。

<a id="complex-markdown-and-failed-quality-checks"></a>
## 複雑なMarkdownと品質チェックの失敗

`translate-docs`は、翻訳された各セグメントがMarkdownの構造（ドキュメントから解析された強調を含む）を保持し、内部のプレースホルダートークンが正しく復元されるかどうかをチェックします。`` `inline code` ``の周囲に多数の`bold`スパンを重ねたり、太字の中にバッククォートをネストしたり（例えば`` `fetch(\`/locales/${code}.json\`)` ``のようなテンプレートリテラル）、1つの長い文の中に太字とコードを織り交ぜたりする段落は脆弱です。一部のロケールでは異なる語順が必要になるため、翻訳後に`**`と`` ` ``の並びが変わり、`AST mismatch`のようなCLIエラーがトリガーされる可能性があります。

復元後、`translate-docs`は、HTMLタグのプレースホルダーが再利用または削除された（その結果、復元されたタグがソースマップと一致しなくなった）セグメントや、モデルがソースに含まれていない余分な二重波括弧トークン（例えば、架空の用語集スタイルのトークンなど）を生成したセグメントも拒否します。復元前のチェックでは、同じ<code v-pre>{{…}}</code>トークンのマルチセットと、同じ順序の構造トークン（<code v-pre>{{HTM_N}}</code>、注意喚起マーカー）のサブシーケンスが必要です。<code v-pre>{{ILC_N}}</code>、<code v-pre>{{URL_N}}</code>、および<code v-pre>{{SE}}</code>のような強調マーカーといったコンテンツトークンは、各IDやタイプの数が一致していれば、自然な語順に合わせて移動させることができます。作成者による補間は、<code v-pre>{{ name }}</code>のように、内部のスペースを含めて正確な綴りを維持します。これらの失敗は、公式の内部トークンの残骸と同じモデルフォールバックパスを使用します。

単独の<code v-pre>{{</code> and `}}` are ambiguous with real interpolation. Mark a literal opening brace and a literal closing brace separately, for example <code v-pre>{{</code> and `}}`は、後続の実際のプレースホルダーが残存する開始タグとペアにならないようにします。HTML、JSON、SVG、およびフレームワークカタログのセグメントは同じプレースホルダーチェックを使用しますが、Markdown ASTの比較はMarkdownのみに適用されます。

**そのような検証エラーが発生した場合は、ソース言語のテキストを簡略化することをお勧めします** - 段落を分割する、例をコードブロックに移動する、または階層化された太字/コードのペアを減らして同じ概念を説明するなど - すべてのモデルとロケールが密集したインラインマークアップを完全に再現することを期待するのではなく。

ロックされたUIラベルの不一致が発生しない場合、同一の品質エラーが3回続くとモデルリストの処理が早期に停止します。バッチ結果またはキャッシュされた翻訳でロックされたラベルが欠落している場合、個別の再試行は最初に設定されたモデルから開始されます。ラベルの不一致が検出されると、一部の試行でMarkdownやプレースホルダーの検証に失敗した場合でも、いずれかのモデルがすべてのチェックを通過するまで、ランナーは残りのモデルを試行します。

バッチ結果が品質チェックに失敗した場合、`translate-docs` はまず同じモデルを使用して、失敗した各セグメントを個別に再試行します。最初の再試行はコンソールに何も出力されません。それでも失敗した場合は、実行時にバッチ検証の警告と個別の再試行行が表示され、その後、残りのモデルの処理が続行されます。

セグメントに対して試行されたモデルが`AST mismatch`で失敗した場合、`translate-docs`は自動的にそのセグメントをより小さな部分（リストの中間点から開始し、次に単一のリスト項目または短い段落の塊）に分割し、各部分を最初のモデルから再試行して、元のセグメントキャッシュキーの下で結果を再結合できます。分割はデフォルトで有効（`segmentSplitting.qualityRetrySplit`）になっています。無効にするには`false`に設定してください。このフォールバックが実行されると、実行サマリーに`Quality split retries`が報告されます。

どの**セグメントが失敗したか**、その頻度、および保存されている**品質/エラーメッセージ**を確認するには、翻訳ダッシュボードの**失敗**タブ（[翻訳ダッシュボード → 失敗](/ja/guide/translation-dashboard/failures#failures-document-translation)）を使用します。
