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

ドキュメントのプロンプトは、必須の文言に関する注記を伴う用語集のヒントと一致させる必要があります。引用されたUIラベルはカタログの翻訳を使用し、英語のラベルは残してはなりません。引用されたラベルとは、太字の範囲全体、ラベルである見出し、ラベルであるマークダウンリンクテキスト、インラインコード、またはラベルのみの行を指します。プロンプトは、カタログの文言と周囲のマークアップを保持し、ラベルの周囲の句読点のみを変更するようにモデルに指示します。文中のタイトルケースは通常の文章であるため、翻訳時に活用される場合があります（ヒンディー語の `Cursor account` は辞書形式の `कर्सर खाता` ではなく `कर्सर खाते` になる可能性があります）。その文章に関するルールは、引用されたラベルには適用されません。ヒンディー語のようなネイティブスクリプトを必要とするロケールでは、ユーザーに見えるUIラベルをそのスクリプトで記述するようにモデルに指示します。プレースホルダー、コード、URL、ファイル名、および用語集のブランド名については、ラテン文字の使用が許可されます。

Markdown翻訳では、ソースが太字またはインラインコード全体として引用している場合、あるいはラベルのみの行や見出しである場合に、2〜5語のUIラベルをチェックします。その用語を含む長い太字のフレーズはヒントとなるため、`**Ask for target language**`は`Target language`のカタログ形式を必要としません。その用語を含む長い見出しは、翻訳された見出しの中に英語のフレーズが残っている場合にのみ警告を発します。その見出しの言い換えはヒントとなります。インラインコードのテーブルセル全体である`1 day`のような期間サンプルは、ヒントのままとなります。単語のヒントは活用される可能性があります。UIラベルではないユーザーCSVのヒントは、ヒントのままとなります。このチェックでは大文字と小文字は区別されず、カタログの文言を部分文字列として検索するため、活用された形式では一致しない可能性があります。ドイツ語のターゲットでは、大文字のカタログ表記（`Größe`を`GRÖSSE`とする）も受け入れられます。インラインコードはそのまま復元されるため、バッククォート内に英語のUIラベルが残っている場合は、通常、別のモデルでの再試行ではなく、ソースマークアップの変更が必要です。カタログの文言が維持されるかモデルリストがなくなるまで、残りの設定済みモデルで試行され、ラベルの不一致のためにセグメントを分割することはありません。各ロックされたラベルの再試行では、欠落している英語のラベルと必要なカタログ翻訳が指定されます。キャッシュされたテキストがまだラベルと一致しない場合、用語集レビューの再翻訳でも同様の処理が行われます。それらの試行でそのチェックのみが失敗した場合、実行は最も失敗の少ない試行を保持し、ドキュメントを書き込み、用語集ラベルの警告とともにセグメントをキャッシュします。その警告のみが問題である場合、終了コードは0のままとなります。

`translate-docs` または `sync` の終了時にドキュメント生成が有効になっている場合、すべてのファイルがスキップされた場合でも、CLI は `114 open segments (1 new this run) · 3 decisions need review` のようなプロジェクト全体で 1 つの用語集レビュー警告を出力します。`sync` では、その警告はすべてのパイプラインが終了した後の全体的なサマリーの一部となります。未完了のセグメントと不足しているラベルは個別にカウントされます。現在のレポートは `cacheDir` の下の `glossary-review-current.md` にあります。タイムスタンプ付きの `glossary-review-*.md` スナップショットは、オンデマンドで利用可能です。`glossary-review report`（エージェントの場合は `--json`）またはダッシュボードの **Glossary Review** タブでバックログを確認してください。すべてのターゲット言語を読み取れない場合は、`glossary-review check` を実行するか、そのタブで **Ask a model to review** を使用してください。構成されたモデルは、各未完了の警告を誤検知、真陽性、または不明として分類し、`cacheDir` の下に `glossary-review-llm.md` を書き込み、サマリーテーブルを出力します。ダッシュボードのモデルメニューと同じ選択肢である `--model <id>` を渡すと、1 つのモデルでレビューできます。ソーステキスト、翻訳、および理由については、その Markdown レポートを開いてください。`glossary-review check` はモデルによって確認された誤検知を自動的に承認するため、真陽性と不明なケースに対してのみ介入すれば済みます。`--no-apply-acks` は誤検知を未完了のままにします。`--apply-fixes` は、通常の検証に合格した場合にのみ推奨される修正を保存します。不明なケースは未完了のままになります。ダッシュボードの **Ask a model to review** アクションは、承認するまで判定をアドバイスとして表示し続けます。このチェックはモデルを呼び出すため、コストが発生する可能性があります。

承認（Acknowledgement）は、特定のドキュメント、ロケール、ソース、選択された翻訳、および期待される用語に対する1つの誤検知を抑制します。修正（Correction）は、1つのセグメントに対して承認された文言を保存し、`--force`や新規チェックアウトを含むキャッシュやモデル選択の前に適用されます。どちらの操作も`glossary.labelCheckSkips`ルールを作成することはありません。合格したチェックは自動的に解決されます。不確実なケースはオープンなままにしてください。

`glossary.labelCheckSkips`は、用語、ロケール、およびオプションのファイルグロブの免除として残ります。各エントリは、英語の`term`、スキップする`locales`（`*`はすべてのロケールを意味します）、およびオプションの`files`グロブを指定します。その用語はプロンプトのヒントとして残ります。`--recheck-glossary-warnings`はフラグが立てられたセグメントを再翻訳し、チェックが合格するとフラグをクリアします。`--force`は他のすべてのセグメントとともにそれらを再翻訳し、保存された修正を再適用します。キャッシュされたMarkdownはファイルが処理される際に再チェックされます（`--force-update`）。ファイル追跡によってスキップされたファイルは、そのファイル内の**Force**用語が出力から欠落しているか、保存されたレビュー決定が出力の更新を必要とするか、あるいは`--recheck-glossary-warnings`がフラグ付きセグメントを持つファイルを開くまで、そのままの状態にされます。ソースと異なるカタログ翻訳は、翻訳された製品名を含め、そのラベルが引用されているすべての場所で必須となります。その用語が見出しID、ファイル名、URL、囲まれたサンプル、または通常の単語として出現しない場合に限り、翻訳がソースと等しい**Force**行を使用してソースの綴りを維持してください。それ以外の場合は、強制されない行と**Context**ノートを使用してください。ノートは文言を保証するものではありません。

保存された決定は、プロジェクト設定の横にある`glossary-review.json`に格納されます。チームで承認や修正を共有する必要がある場合は、そのファイルをコミットしてください。ソースの編集、削除、または移動が行われると、古い決定は適用されなくなります。現在のセグメントを確認した後にのみ、それを適用してください。関連する用語集の用語を変更すると、一致する修正が一時停止され、レビューのために古い文言が保持され、次の翻訳で新しい用語が使用されます。`glossary-review audit`は現在のソースをスキャンします。`glossary-review prune`は未使用の決定をプレビューし、完全なスキャン後に`--yes`を使用してのみそれらを削除します。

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

フィールド参照: [`glossary` in Configuration](/ja/reference/configuration#glossary)。コマンド参照: [`glossary-generate`](/ja/reference/cli-commands/tools#glossary-generate) および [`glossary-review`](/ja/reference/cli-commands/tools#glossary-review)。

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
