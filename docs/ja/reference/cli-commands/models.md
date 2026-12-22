<a id="cli--models--languages"></a>
# CLI — モデルと言語

<a id="check-models"></a>
### `check-models`

**概要:** `ai-i18n-tools check-models [--refresh]`

アクティブなプロバイダーの `GET /models` リスト（メンバーシップおよび `expiration_date`）に対して、設定された各モデル ID を検証します。プロバイダーの API キーが必要です（Ollama のようなキー不要のプロバイダーを除く）。設定された ID が欠落しているか期限切れの場合、ゼロ以外の終了コードで終了します。また、解決されたリクエストタイムアウト（プロバイダー上の `requestTimeout` または `requestTimeoutMs`、それ以外の場合はトップレベルの値）を尊重します。プロバイダーが価格（例: OpenRouter）を返す場合、プロンプト/完了ごとの 100 万トークンあたりの米ドル価格も表示されます。有効な各行には、このコマンドが読み込んだカタログ内のチャットモデル全体でスコアリングされた、[`suggest-models`](#suggest-models) と同じ品質インデックスである `index` も表示されます（languagebench の ChrF と Arena スコアを 100 倍し、小数点以下 1 桁まで）。ランク付けされていない行、または ChrF と Arena の両方がない行には `—` が表示されます。`providers.cheaperinference.zeroDataRetention` が true の場合、チェックには `GET /v1/models?zdr=true` が使用され、カタログに含まれていない ID は失敗とみなされます。

OpenRouterの場合、リストに記載されているIDであっても`expiration_date`が使用できない場合があります。`GET /models`は行、価格、およびAPIルートを保持しますが、`GET /models/<id>/endpoints`は実際にそのモデルを提供するプロバイダーのリストです。リストが空の場合は、チャットが返すエラー（「このモデルを提供するプロバイダーはもう存在しません」）と同じ状態になります。`check-models`は、リストに記載されており期限切れではない設定済みの各IDについてエンドポイントドキュメントを要求し、リストが空であるか要求が失敗した場合にはゼロ以外の終了コードで終了します。OpenRouterがスラッグを書き換えた場合、解決されたIDが出力されます。`doctor`も同様の結果を報告します。`list-models`、`suggest-models`（ダッシュボードの「Models」タブを含む）、および翻訳前に実行されるフィルターは同じチェックを使用します。これらのコマンドは、プロセスを失敗させる代わりにIDを除外します。ローリングエイリアス（`~…`）、`openrouter/…`ルーター、および`-1`と価格設定された行は、そのエンドポイントドキュメントがプロバイダー名簿ではなく、チャットが引き続きそのIDを受け入れるため、チェックされません。成功したプロバイダーチェックは、`<cacheDir>/openrouter-serving-providers.json`（通常は`.translation-cache/openrouter-serving-providers.json`）から6時間再利用されます。`list-models`、`suggest-models`、`check-models`、`doctor`、および翻訳前に実行されるフィルターは、そのファイルを共有します。IDが存在しないか、6時間以上経過している場合は、再度チェックが行われます。失敗したチェックは保存されません。`list-models`、`check-models`、および`suggest-models`での`--refresh`は、再度チェックを行います。`GET /models`は毎回要求されるため、価格と新しい行は最新の状態に保たれます。他のプロバイダーにはこのエンドポイントリストがないため、カタログのメンバーシップと`expiration_date`のままとなります。

**主要なオプション:** `--refresh`

**関連項目:** [AI モデル](/ja/guide/ai-models#check-models)、[LLM プロバイダー](/ja/guide/providers-and-models)

---

<a id="list-models"></a>
### `list-models`

**概要:** `ai-i18n-tools list-models [--refresh]`

アクティブなプロバイダーがその `GET /models` リストを通じてアドバタイズするすべてのモデルを一覧表示します（ID 順にソート。アクティブなプロバイダーは設定の `provider` キーに従い、`-P` / `--provider` で上書き可能）。プロバイダーの API キーが必要です（Ollama のようなキー不要のプロバイダーを除く）。プロバイダーが価格（例: OpenRouter）を返す場合、プロンプト/完了ごとの 100 万トークンあたりの米ドル価格も表示され、`expiration_date` を超えるエントリにはタグが付けられます。各行には、このリスト全体でスコアリングされた、[`suggest-models`](#suggest-models) と同じ品質インデックスである `index` も表示されます。期限切れの行、非チャットの行、または ChrF と Arena の両方がない行には `—` が表示されます。`providers.cheaperinference.zeroDataRetention` が true の場合、リストは `GET /v1/models?zdr=true` となります。OpenRouter の場合、リストには存在するがプロバイダーリストが空の ID は省略されます。エンドポイントリクエストが失敗した場合、その ID は保持され、チェックが完了しなかった旨が表示されます。このチェックがスキップするルーターについては、[check-models](#check-models) を参照してください。

**主要なオプション:** `--refresh`, `-P` / `--provider`

**関連項目:** [AI モデル](/ja/guide/ai-models#list-models)、[LLM プロバイダー](/ja/guide/providers-and-models)

---

<a id="suggest-models"></a>
### `suggest-models`

**概要:** `ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]`

アクティブなプロバイダーのチャットモデルをランク付けし、上位のモデルを表示します（デフォルトは8）。テーブルの列は、順に、ランク、モデルID、インデックス（品質スコアの100倍、小数点以下1桁）、測定されたlanguagebench ChrF、測定されたArena Score、入力価格、出力価格、100万トークンあたりのUSDでのブレンド価格、およびフロンティアティアです。測定値がない場合は`—`です。このコマンドには、そのプロバイダーのAPIキーが必要です（Ollamaのようなキーレスプロバイダーの場合は不要です）。アクティブなプロバイダーは設定`provider`に従います。`-P` / `--provider`で上書きできます。

候補はプロバイダーの `GET /models` リストから取得されます。`providers.cheaperinference.zeroDataRetention` が true の場合、そのリクエストは `GET /v1/models?zdr=true` されます。期限切れの行およびチャット以外の行（埋め込み、音声、画像、動画、モデレーション、リランカー）は除外されます。OpenRouter の場合、プロバイダーリストが空であるか、プロバイダーチェックに失敗した行はランキング前に除外されるため、`--apply` によって出力または書き込みを行うことはできません。この除外は通知されません。このチェックをスキップするルーターについては、[check-models](#check-models) を参照してください。カタログリクエストが失敗した場合、コマンドは 1 を返して終了します。

このインデックスは品質のみ（languagebench の ChrF および Arena スコア）に基づいています。価格はインデックスの一部ではありません。OpenRouter の `:batch`、`:free`、および `:tee` ID はベースモデルのスコアを使用し、GPT-5.6 および GPT-6 `-pro` ID も同様です。`--quality` がデフォルトです。インデックス順にソートされ、同じインデックスを示すモデルが 2 つある場合は、より安価な混合価格が優先されます。`--price` は、品質と価格のパレートフロンティアを安価な順にリストします。あるモデルが別のモデルよりもコストが高くなく、かつ同じインデックス以上であり、さらに価格が厳密に安いかインデックスが厳密に高い場合、そのモデルは支配されているとみなされます。混合価格とインデックスが完全に一致する場合は、同じ階層（ティア）を共有します。支配されていないモデルがティア 1 となり、以下同様に続きます。ティアはその深さであり、最高のインデックスからの距離ではありません。価格のないモデル、および品質基準を下回るモデルは、フロンティアの後に続きます。両方のフラグを渡すとエラーになります。どちらも渡さない場合は品質が優先されます。設定内のオプションの `modelSuggestion` 重み付けは、いずれかのプロファイルの ChrF/Arena の組み合わせおよび品質基準を置き換えます。[Configuration](/ja/reference/configuration#modelsuggestion-optional) を参照してください。同じランキングが [dashboard Models tab](/ja/guide/translation-dashboard/models) でも使用されます。

ChrF は、メトリックが `chrf` である languagebench の `translation_from` および `translation_to` の行の平均であり、このプロジェクトの `sourceLocale` および `targetLocales` に限定されます。ロケールは languagebench の言語コード (プライマリサブタグであり、`pt-BR` から `pt`、`zh-Hant` から `zh`、および `yue` のようないくつかのエイリアスがあります) にマッピングされます。空のセットは `en` を使用します。Arena は LMArena の全体的な Arena スコアであり、Elo ではありません。

`--locales` は、カンマ区切りのターゲットロケールリストを受け取ります（例: `hi,zh-Hans`）。各ロケールに対して個別のテーブルが作成されます。そのテーブルの ChrF は languagebench `translation_to` のみに基づきます。つまり、languagebench のパートナー言語の混合から、そのロケールの言語コードへの翻訳となります。これは、本プロジェクトのソースロケールからターゲットへのスコアではありません。`zh-Hans` は `zh` を使用します。`zh-Hant` は `zh` および `yue` を使用します。Arena は全体的な Arena Score のままです。`--locales` が省略された場合に使用されるプロジェクト全体のインデックスは、引き続き両方向の平均をとります。省略された `--top` は、このモードでは 3、それ以外では 8 となります。明示的な `--top` はすべてのロケールに適用されます。価格およびデルタフィルターは各リストに適用されます。見出しにはロケールとコードが記載されます（例: `zh-Hant (into zh, yue)`）。`--locales` を `--list` と組み合わせることはできません。ロケールの重複はエラーとなります。言語間 ChrF が存在しないロケールも出力されますが、インデックスが Arena のみであるという警告が表示されます。

ブレンド価格は100万トークンあたり`(3 × input + output) / 4` USDです。そのソースは、この順序で解決されます：ゼロ以外のカタログレート、次にmodels.devの入力および出力レート、次にlanguagebenchの単一コスト数値。`0`のカタログ価格は価格設定なしであり、無料ではありません。不明な価格はインデックスを変更しません。`--quality`では、同じインデックスの中で最後にソートされます。`--price`では、フロアをクリアする価格設定なしのモデルは、すべてのフロンティアティアの後に来ます。

ChrFが欠落している場合、品質フロアより下にソートされます。ChrFまたはArenaが欠落している場合に使用されるプレースホルダー値`0.35`と`0.45`はインデックスのみに影響し、テーブルには代わりに`—`が表示されます。`frontier`列は、フロアをクリアする支配されていない価格設定モデルの場合は`1`、次のティアの場合は`2`、モデルに価格がない場合、フロアを下回る場合、またはエイリアスである場合は`—`です。ChrF、Arena Score、入力価格、出力価格を共有する2つのIDはエイリアスです。短いIDが保持され、日付のないIDは日付のあるIDよりも優先されます（`preview-06-05`、`20241022`）。エイリアスの行は完全なランキングに残りますが、テーブル、`--json`、および`--apply`からは除外されます。`--list`はそれらを表示します。表示される行に支配されたモデルが含まれる場合、テーブルの下の行には、それを上回るティア1モデルの名前が示されます。

`--quality`は、フロアをクリアするモデルを最初に配置し、次に高いインデックス、次に安価なブレンド価格の順に並べます。`--top`（デフォルトは`8`、1以上の整数）は、以下のフィルターの後で、テーブル、`--json`フラグメント、および`--apply`をまとめて制限します。

`--list`は、アクティブなプロバイダーの設定済み`translationModels`に対して同じ列をその順序で表示し、`--top`を無視します。ランク列は、完全なランキングにおける各モデルの順位のままです。カタログに存在しない、期限切れである、またはチャットモデルではない設定済みのIDもリストされますが、測定値には`—`が表示されます。`--list`を`--apply`と組み合わせることはできません。

エイリアスの行は、`--list`を使用する場合を除き、最初に削除されます。次に`--max-price`は、100万トークンあたりの混合価格が指定されたUSD以下のモデルを保持します。混合価格がないモデルは除外されます。続いて`--max-output`は、100万トークンあたりの出力価格が指定されたUSD以下のモデルを保持します。出力価格がないモデルは除外されます。その後`--min-delta`は残りの行を順に確認し、そのインデックスが直前に保持されたモデルと少なくとも指定されたポイント数だけ異なる場合にのみモデルを保持します。最初に残ったモデルは常に保持されます。`0`のデルタでは行は削除されません。デルタが`0`より大きい場合、インデックスのない行は除外されます。ランク番号は完全なリストのものが維持されます。`--list`を使用すると、確認は`translationModels`順に行われ、エイリアスも保持されます。これら3つのフィルターは`--json`および`--apply`にも適用されます。適用される品質リストについては、`--max-price`と`--max-output`が予算内のフォールバックを保持し、`--min-delta`が小さなインデックスステップを削除します。上限を下回る支配的な行が残る場合があり、そのことはフロンティア列とテーブルの下の行に示されます。[Models tab](/ja/guide/translation-dashboard/models)には同じ3つのコントロールがあり、エイリアスも省略されます。

`--json`はこのオブジェクトをstdoutに書き出し（プロバイダーブロック内に貼り付けてください）、テーブルと属性フッターをstderrに送信します：

```json
{
  "translationModels": ["model-a", "model-b"]
}
```

`--locales` を指定すると、`--json` は代わりにこのフラグメントを書き込みます。言語間 ChrF が存在しないロケールは除外されます：

```json
{
  "localeModels": [{ "locale": "hi", "models": ["model-a", "model-b"] }]
}
```

`--apply` は現在の設定を兄弟ファイルの `ai-i18n-tools.config.{timestamp}.backup.json`（または `-c` が別のファイルを指定している場合は `{name}.{timestamp}.backup.json`）にコピーし、`providers.<active>.translationModels` をそれらの ID で置き換えます。名前が競合した場合は、`.backup.json` の前に `-2`、`-3` などが追加されます。コピーに失敗した場合、設定ファイルは変更されません。`uiModels` および `localeModels` は変更されません。スコアは設定ファイルに書き込まれません。**Project** タブにあるダッシュボードの **Update config** ボタンは、同じバックアップを書き込みます。

`--locales` を指定した `--apply` は同じバックアップを使用し、言語間 ChrF を持つロケールに対して `providers.<active>.localeModels` をアップサートします。大文字と小文字を区別しない一致により、そのエントリのモデルが置き換えられ、保存されているスペルが保持されます。新しいロケールは、渡されたスペルで追加されます。`translationModels`、`uiModels`、およびその他のロケールエントリは保持されます。言語間 ChrF を持たないロケールはスキップされます。ロケールがスキップされた場合、コマンドは他のロケールを書き込んだ後に 1 を返して終了します。すべてのロケールがスキップされた場合、ファイルは変更されません。

OpenRouterのプロバイダーチェックは、`<cacheDir>/openrouter-serving-providers.json`で6時間キャッシュされます。`--refresh`はそれらのカタログIDを再チェックし、以下に説明するベンチマークファイルも再ダウンロードします。`list-models --refresh`および`check-models --refresh`は、ベンチマークを再ダウンロードせずにプロバイダーリストをチェックします。[check-models](#check-models)を参照してください。

ベンチマークデータは`<cacheDir>/benchmark-scores.json` (通常は`.translation-cache/benchmark-scores.json`) に7日間キャッシュされます。生のデータセットは実行時にダウンロードされ、パッケージには同梱されません。`--refresh` はlanguagebench、Arena、およびmodels.devを再ダウンロードします。`--refresh` 中に失敗したソースは、以前のキャッシュから読み込まれません。`--refresh` がないと、ダウンロードが失敗した場合でもキャッシュされたスライスが再利用されます。languagebenchまたはArenaのいずれかが失敗した場合、コマンドはもう一方のソースでランク付けを行い、どのソースが失敗したかを報告します。両方が失敗した場合は、終了コード1で終了します。models.devの失敗は、カタログ価格をそのまま維持します。ダッシュボードには更新コントロールがありません。CLIから`--refresh` を実行し、その後「モデル」タブを再読み込みしてください。

フッターには、languagebench (CC BY-SA 4.0)、LMArena Arena Score (CC BY 4.0)、およびmodels.dev (MIT)の帰属が記載されています。

**主要オプション:** `--quality`、`--price`、`--top`、`--locales`、`--json`、`--apply`、`--list`、`--max-price`、`--max-output`、`--min-delta`、`--refresh`、`-P` / `--provider`

**関連項目:** [AI モデル](/ja/guide/ai-models)、[モデル タブ](/ja/guide/translation-dashboard/models)

---

<a id="bench-models"></a>
### `bench-models`

**概要:** `ai-i18n-tools bench-models [--model <ids>] [--text <text> | --file <path>] [--source <locale>] [--target <locale>]`

1つのサンプルを個別に翻訳することで、設定された各モデルのベンチマークを行います（単一モデルクライアント、フォールバックチェーンなし）。モデルID、入力/出力トークン、実経過翻訳時間、USDコスト（コストを報告しないプロバイダーの場合は`—`）の表に加え、合計行とモデルごとの失敗を出力します。

モデルはデフォルトで、アクティブなプロバイダーの`translationModels`、`uiModels`、`localeModels`のIDの和集合になります（`--model`で上書き）。サンプルはデフォルトで組み込みの英語マークダウンブロックになります（`--text` / `--file`で上書き）。ソース/ターゲットはデフォルトで設定の`sourceLocale`と最初の`docs[]`ターゲットロケールになり、トップレベルの`targetLocales`にフォールバックします（`--source` / `--target`で上書き）。モデルは並行して実行され、設定の`concurrency`（デフォルトは4）によって制限されます。ただし、各モデルは個別に計時されます。アクティブなプロバイダーのAPIキーが必要です。

**主なオプション:** `--model`, `--text`, `--file`, `--source`, `--target`

**関連項目:** [AI モデル](/ja/guide/ai-models#bench-models)

---

<a id="list-languages"></a>
### `list-languages`

**概要:** `ai-i18n-tools list-languages [search]`

バンドルされているUI言語カタログ（`data/ui-languages-complete.json`）を人間が読める形式の表（コード、テキスト方向、英語名、ネイティブ名）としてリスト表示します。設定やAPIキーは不要です。オプションの`search`用語を渡すと、コード、ネイティブ名、英語名、または方向にそれが含まれるエントリのみを保持します（大文字小文字を区別しません）。例: `list-languages portuguese`, `list-languages rtl`, `list-languages zh`。
