<a id="glossary"></a>
# 用語集

用語集は、翻訳全体で製品用語の一貫性を確保します。ユーザーは、1つまたは複数の言語で用語の翻訳を定義でき、これによりAIモデルは、自身で選択する代わりに、この事前定義された翻訳を使用できます。また、他の言語への翻訳時に、製品名などの特定の用語を変更せずに維持するためにも使用できます。

モデルには2種類のガイダンスが送信されます。

- `glossary.userGlossary`内の**用語行**（およびドキュメント、JSON、SVGについては、`uiGlossary`をオンのままにした各`ui`ブロックからの既存のUI翻訳）。行は、該当するソース用語が翻訳対象テキストに出現する場合にのみ含まれます。
- `glossary.contextFiles`内の**プロジェクトコンテキストファイル**。完全なブリーフは、すべてのUI、ドキュメント、JSON、SVG、および校正プロンプトに注入されます。該当セクションは[以下](#project-context-files)を参照してください。

<a id="how-the-glossary-works"></a>
## 用語集の仕組み

<a id="where-terms-come-from"></a>
### 用語の取得元

| ソース | 設定 | 使用元 |
| --- | --- | --- |
| UIカタログ | `ui[].uiGlossary`（ブール値、デフォルトは`true`）— そのブロックの`stringsJson` | `translate-docs`、`translate-json`、`translate-svg` |
| ユーザーCSV | `glossary.userGlossary` | `translate-ui`、`proofread-ui`、`translate-docs`、`translate-json`、`translate-svg` |

`init` は `glossary.userGlossary` を `glossary-user.csv` に指定しますが、そのファイルは作成しません。そのファイルが存在しない場合は `glossary-generate` を実行し、最初の `translate-ui` の前にドメイン用語を記述してください。変更されていない文字列を再度翻訳すると、異なる表現になる可能性があります。用語集を使用することで、2回の実行で一致させることができます。

`uiGlossary: true`が設定されたブロックは、その`strings.json`にすでに保存されている翻訳をヒントとして再利用するため、ドキュメント、JSON、SVGがUIと整合性を保ちます。`translate-ui`と`proofread-ui`はこれらのカタログを読み取らず、ユーザーCSVからのみヒントを取得するため、不適切なUI翻訳が優先用語としてフィードバックされることはありません。他のパイプラインを誘導しないようにするブロックでは、`uiGlossary`を`false`に設定します。複数のブロックが1つのソース用語を共有する場合、先行するブロックがロケールを埋め、後続のブロックはまだ不足しているロケールのみを追加します。ユーザーCSVはすべてのUIカタログに優先します。`locale`が特定のコードである行は、そのロケールにおける`*`行とUIカタログの翻訳の両方を置き換えます。`*`の`locale`は、UIカタログからの翻訳がまだ存在しないすべてのターゲットロケールに同じ翻訳を適用します。

簡潔なUIラベル略語（`Alm.`のような末尾のドット、または`Size` → `Tam`のような短い単一トークン圧縮）は、UI翻訳で引き続き使用できます。ドキュメントプロンプトはこれらをスキップするため、モデルがmarkdownやMDXで<code v-pre>{{…}}</code>トークンを勝手に生成する方向に誘導されることはありません。

複数のカタログキーに共通する複数単語のプレフィックスは、そのプレフィックスがまだキーでない場合、それ自体が用語として追加されます。各ロケールでは、翻訳はそれらのカタログ翻訳の共通の開始部分であり、単語の区切りで切り取られ、その共通の開始部分が4文字以上である場合に限られます。両方のドイツ語文字列が`Cursor-Modelle`で始まる場合、`Cursor Models run out`と`Cursor Models at renewal`は`Cursor Models`を生成できます。同じソースに対するユーザーCSV行は、そのシードされた翻訳を置き換えます。

<a id="when-a-term-is-sent"></a>
### 用語が送信されるタイミング

マッチングは大文字と小文字を区別せず、単語の境界（空白または句読点）で停止します。長い用語が優先され、重複するマッチは破棄されます。用語が現在のバッチにマッチすると、プロンプトは`"dashboard" → "Tableau"`のようなヒントを受け取ります。その行に**コンテキスト**ノートがある場合、そのノートはそのマッチに対してのみ追加されます。

**Context**は、ソース言語での使用ガイダンス（用語の意味や使用方法）です。これは翻訳ではありません。**Context**ノート、または`glossary.contextFiles`コンテンツを変更すると、次回の実行時に影響を受けるロケールのキャッシュされた翻訳が更新されます。`--force`は必要ありません。**Force**ではない行で、優先される**Translation**のみを変更した場合、`--force`または`--force-update`を渡すまで既存のキャッシュが保持されます。**Force**行（新規、編集済み、またはクリア済み）は、ソースにその用語が含まれるセグメントに対してのみ、また保存されたテキストに強制翻訳がまだ含まれていない場合にのみ、キャッシュミスします。この限定的な更新のために、その行の**Context**は空のままにしてください。Contextノートは依然としてロケール全体を更新します。ダッシュボードで編集した行は`user-edited`として残ります。

Markdown翻訳は、ソースがそのラベル全体を太字またはインラインコードスパン、見出し、あるいはそのラベルのみの行として引用している場合、2〜5語のUIラベルをチェックします。その用語を含むより長い太字のフレーズはヒントと見なされるため、`**Ask for target language**`は`Target language`のカタログ形式を必要としません。単語のヒントは、活用形であっても有効な場合があります。UIラベルではないユーザーCSVヒントは、ヒントとして扱われます。チェックでは大文字と小文字を区別せず、カタログの語句を部分文字列として検索するため、活用形でも見落とされる可能性があります。同じ品質エラーが3回発生するか、モデルリストがなくなるまで次のモデルを試行し、ラベルの見落としのためにセグメントを分割しません。これらの試行がそのチェックのみを見落とした場合、実行は最も見落としの少ない試行を保持し、ドキュメントを書き込み、用語集ラベル警告とともにセグメントをキャッシュします。概要にはこれらの警告が一覧表示され、`cacheDir`は`glossary-review-*.md`を受け取ります。これは、各見落としを誤検知または実際の見落としとしてマークするためにAIに貼り付けることができるプロンプトです。唯一の問題がその警告である場合、終了コードは0のままです。

誤検知は、プロジェクト設定の `glossary.labelCheckSkips` でスキップできます（ダッシュボードの Glossary タブでも同じリストを編集可能です）。各エントリには、英語の `term`、スキップする `locales`（`*` はすべてのロケールを意味します）、およびオプションの `files` グロブを指定します。その用語はプロンプトのヒントとして残ります。`--recheck-glossary-warnings` はフラグが立てられたセグメントを再翻訳し、チェックが通過すればフラグをクリアします。`--force` は他のすべてのセグメントとともにそれらを再翻訳します。キャッシュされたマークダウンはファイルが処理される際に再チェックされます（`--force-update`）。ファイル追跡でスキップされたファイルは、そのファイル内の **Force** 用語が出力から欠落するか、`--recheck-glossary-warnings` がフラグ付きセグメントを含むファイルを開くまで、そのままの状態になります。そのラベルが引用される場所では、翻訳された製品名を含め、ソースと異なるカタログ翻訳が必要です。**Force** 行の翻訳がソースと一致する場合、その用語が見出し ID、ファイル名、URL、囲まれたサンプル、または通常の単語として出現しない場合にのみ、ソースのスペルを維持してください。それ以外の場合は、強制しない行と **Context** メモを使用してください。メモは文言を保証するものではありません。

<a id="force"></a>
### 強制

**Force** が `true`、`yes`、または `1` の場合、ソース用語はモデルが認識する前に生のセグメントから取り除かれ、優先される翻訳が後で書き戻されます。その置換は、囲まれたコード、見出し ID、HTML、URL、画像パス、およびインラインコードがマスクされる前に実行されるため、マスクは書き換えられた範囲を保持します。`homepage-summary.png` は `Homepage-summary.png` になります。文言は正確であり、提案ではありません。同じ最長一致ルールが適用されます。

一致には、両側に空白または句読点が必要です。`-` と `#` は条件を満たすため、用語はスラッグやファイル名の中で一致します。一致判定では大文字と小文字が区別されないため、Homepage を強制すると "the docs homepage" も書き換えられます。両側に文字がある場合は一致しません（`gethomepage.dev`）。

見出し ID、ファイル名、URL、囲まれたサンプル、または通常の単語として出現する用語は強制しないでください。強制しない行と **Context** メモを使用し、そのメモは文言を保証するものではないと明記してください。単語のヒントは活用される可能性があります。モデルが翻訳を優先すべきだが活用を許可する場合は、**Force** を空（または `false`）のままにしてください。**Force** 行では、限定的な更新を行うために **Context** を空のままにしてください。**Context** メモは、そのロケール内のキャッシュされたすべてのセグメントを更新します。

<a id="generate-a-glossary"></a>
## 用語集の生成

`glossary-generate`は、標準ヘッダーを持つ空のCSVを書き込みます。構成からは`glossary.userGlossary`を使用し、そのキーが設定されていない場合は`glossary-user.csv`を使用します。すでに存在するファイルの上書きは拒否されます（終了コード**1**）。

```bash
ai-i18n-tools glossary-generate
# or: ai-i18n-tools glossary-generate -o i18n/glossary.csv
```

構成でファイルを指定します。

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv"
  }
}
```

ダッシュボードから直接CSV用語集ファイルを作成することもできます。[用語集](/ja/guide/translation-dashboard/glossary)タブで最初に**追加**操作を行うと、`glossary.userGlossary`が指定されており、かつファイルがまだ存在しない場合にファイルが作成されます。`glossary.autoAddUserEditedToGlossary`が`true`（デフォルト）の場合、ダッシュボードでUI文字列を修正すると、次回の`translate-ui`の実行時にその変更内容がCSVに追加されます。ダッシュボードはCSV用語集のエディターとしても機能し、UI内で行の追加、編集、またはフィルタリングが行えます。

<a id="csv-columns"></a>
## CSV列

ヘッダー行：

```text
Original language string,locale,Translation,Force,Context
```

`Original language string` の代わりに `en` または `English` を使用できます。`Context` の代わりに `Notes` を使用できます。既存のファイルに **Force** または **Context** を追加するには、まずヘッダーにそれらの列を追加してください。行が長すぎる場合は拒否されます。

| 列 | 意味 |
| --- | --- |
| **元の言語の文字列** | ソースロケールでのソース用語またはフレーズ |
| **ロケール** | ターゲットロケールコード、またはすべてのターゲットに対する`*` |
| **翻訳** | 推奨される翻訳 |
| **強制** | この表記を必須とする場合は`true`、`yes`、または`1`を指定。それ以外の場合はヒント |
| **コンテキスト** | オプションのソース言語による説明。この用語が一致した場合にのみ送信されます |

<a id="examples"></a>
## 例

各ロケールに対する1つの製品用語、強制適用されるドイツ語のラベル、そしてモデルが文字通り解釈してしまう可能性のある単語を説明するフランス語の行：

```csv
"Original language string","locale","Translation","Force","Context"
"dashboard","*","Tableau","false","The analytics home, not a vehicle panel"
"Save","de","Speichern","true",""
"workspace","fr","espace de travail","false","A user's project container, not an office"
```

プロジェクトブリーフと組み合わせた場合：

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"],
    "contextMaxChars": 12000
  }
}
```

フィールドリファレンス：[設定の`glossary`](/ja/reference/configuration#glossary)。コマンドリファレンス：[`glossary-generate`](/ja/reference/cli-commands/tools#glossary-generate)。

<a id="project-context-files"></a>
## プロジェクトコンテキストファイル

`glossary.contextFiles`は、単一のCSV行には属さないプロダクトレベルのガイダンス用です。プロダクトの内容、対象ユーザー、トーン、誤訳しやすい用語などが含まれます。設定でcwd相対の1つ以上の`.md` / `.txt`ファイルを指定します。これらは記載順に連結され、すべてのUI、ドキュメント、JSON、SVG、および校正プロンプトに注入されます。

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"]
  }
}
```

ブリーフは**ソースロケール**で記述し、`glossary.contextMaxChars`（デフォルト`12000`）を大幅に下回るように保ち、そのファイルも翻訳したい場合を除いて`docs[].contentPaths`の外に保存してください。[設定の`glossary`](/ja/reference/configuration#glossary)を参照してください。

<a id="generate-a-context-file-with-an-ai-agent"></a>
### AIエージェントを使用してコンテキストファイルを生成する

エージェント（Cursor、Claude Code、Copilotなど）にリポジトリを読み取らせてブリーフを記述させます。次のようなプロンプトを貼り付けてください。

```text
Create a translation-context Markdown file for this repository at i18n/product-context.md.

This file is injected verbatim into every ai-i18n-tools translation prompt (UI strings, docs, JSON, SVG, proofread). It must stay in the source language of the project (do not translate it). Translators already receive a glossary of preferred term mappings; this file should explain meaning, audience, and register — not duplicate every glossary row.

Requirements:
- Concise: aim for 1–4 KB, hard limit 8000 characters. No full manuals, README dumps, or changelog history.
- Source-language only. Short headings, bullet lists, and a few example sentences are enough.
- No secrets, API keys, credentials, personal data, internal URLs, or unpublished commercial figures.
- Do not invent product facts. If something is unclear, omit it or mark it as unknown.
- Do not put this file under a path that is also listed in docs[].contentPaths.

Cover, in this order:
1. Product in one paragraph: what it is, who uses it, and the default tone (formal / informal / technical).
2. Domain and disambiguation: terms that look ordinary in English but have a product-specific meaning (for example “dashboard” as an analytics home, not a vehicle panel).
3. Features or areas that change register (billing vs. onboarding vs. admin).
4. Things translators must preserve exactly: brand names, CLI flags, config keys, code identifiers, placeholder tokens.
5. Locale notes only when they affect meaning for every target (for example “use formal you”). Do not list per-locale translations here.

Write only the Markdown file. Afterward, remind me to add it to glossary.contextFiles in ai-i18n-tools.config.json if it is not already listed.
```

次回の`sync` / `translate-*`実行前にファイルを確認してください。ファイルを変更すると、その実行で各ロケールのキャッシュされた翻訳が無効化されるため、品質が良好になったらブリーフを安定させてください。
