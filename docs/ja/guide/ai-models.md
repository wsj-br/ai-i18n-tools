<a id="ai-models"></a>
# AIモデル

モデルとは、`google/gemini-2.5-flash`や`gpt-5-mini`など、プロバイダー上の名前付きシステムのことです。`init`は、選択したプロバイダー用のスターター`translationModels`リストを書き込みます。そのリストは出発点として扱ってください。

このプロジェクト用のリストは、`suggest-models`を使用するか、翻訳ダッシュボードの**モデル**にある同じランキングを使用して選択します。どちらの方法でも、公開されているベンチマークに基づいてアクティブなプロバイダーのチャットモデルをランク付けし、その結果を`translationModels`に書き込むことができます。まず、プロバイダーとそのAPIキーを設定してください: [LLMプロバイダー](/ja/guide/providers-and-models)。

<a id="start-with-a-ranked-list"></a>
## ランク付けされたリストから始める

<a id="from-the-command-line"></a>
### コマンドラインから

`suggest-models` は、現在アクティブなプロバイダーが提供するチャットモデルをランク付けし、短い表を出力します。**Models** タブでも同じリストが使用されます。OpenRouter の場合、プロバイダーが提供していない行、またはプロバイダーのチェックに失敗した行は、ランク付けの前に除外されるため、`--apply` で出力または書き込みを行うことはできません。

```bash
ai-i18n-tools suggest-models
ai-i18n-tools suggest-models --top 10 --max-price 6
```

`--quality` と `--price` は、その表の順序を選択します。`--quality` がデフォルトです。両方のフラグを渡すとエラーになります。

どちらの順序でも品質の最低基準が維持されます。ChrF の測定値がないモデルや、測定された最高の ChrF からかけ離れすぎているモデルは、基準を満たすモデルよりも後に並べ替えられます。`--quality` は `--price` よりも厳しい基準を使用します。パーセンテージとインデックスの計算式については、[How the ranking chooses](#how-the-ranking-chooses) を参照してください。

`--quality` はインデックスが高い順に並べ替え、同点の場合は混合価格が安い方を優先します。インデックスは languagebench の ChrF と Arena Score に 100 を掛けたものです。インデックスが高いほど、このプロジェクトの言語との適合性が高いことを示します。この順序では、[frontier](#reading-the-frontier-column) 列がラベルとして機能します。

`--price` は [frontier](#reading-the-frontier-column) の階層で並べ替えます。階層 1 は安い順、階層 2 も同様に並べ替えられます。階層 1 の各ステップはコストが高く、インデックスも高くなります。

列は、ランク、モデル ID、インデックス、測定された ChrF、測定された Arena Score、入力価格、出力価格、100 万トークンあたりの米ドルでの混合価格、およびフロンティア階層です。測定値がない場合は `—` となります。他の行の ChrF、Arena Score、入力価格、出力価格と重複する ID は、この表から除外されます。`--list` はそれらも出力します。

テーブルが正しく表示されたら、そのリストをconfigに書き込みます。

```bash
ai-i18n-tools suggest-models --apply
ai-i18n-tools suggest-models --apply --top 10 --max-price 6
```

`--apply` は `providers.<active>.translationModels` を置き換えます。まず現在の設定を兄弟要素である `ai-i18n-tools.config.{timestamp}.backup.json` にコピーします。`uiModels` と `localeModels` はそのまま維持されます。

`--top` (デフォルトは 8) は、表と `--apply` に含める ID の数です。最初の ID が、翻訳で最初に試行されるモデルとなります。

`--max-price`、`--max-output`、および `--min-delta` は、`--top` の前にリストを絞り込みます。価格上限により、予算内でフォールバックが維持されます。`--min-delta` は、インデックスが直上のモデルとわずかな差しかないモデルを除外します。

`--locales hi,zh-Hans` はターゲットロケールごとにランク付けを行います。`--apply` を指定すると、それらの ID が `localeModels` に書き込まれます。このモードでのデフォルトの `--top` は 3 です。

ロケールの ChrF は、そのロケールの言語コードに対する languagebench の言語内スコア (`translation_to`) です。これは、プロジェクトのソースロケールよりも多くの言語を含む languagebench のパートナー言語から、その言語への翻訳を平均したものです。`--locales` が省略された場合に使用されるプロジェクト全体のインデックスは、プロジェクトの言語への翻訳と、プロジェクトの言語からの翻訳を平均したものです。言語内 ChrF がないロケールは `--apply` ではスキップされます。

<a id="from-the-dashboard"></a>
### ダッシュボードから

**モデル**タブには同じランキングが表示され、各行にチェックボックスがあります。

```bash
ai-i18n-tools dashboard
```

**Models** を開きます。**Project** が `translationModels` リストです。**+** を押すと、そのロケールのモデルをランク付けし、`localeModels` を書き込むことができるロケールタブが追加されます。

**Quality** または **Price** を選択します。**Quality** は `--quality` です。**Price** は `--price` です。必要な行にチェックを入れます。チェックされた行は、上から順に翻訳で試行される順序となります。

**Update config** は確認を求め、同じ種類のバックアップを作成し、その順序を保存します。**Copy JSON** は、自分で貼り付けたい場合に備えて、対応する JSON フラグメントをクリップボードにコピーします。**Remove locale** はその `localeModels` エントリを削除します。

**Max blended price**、**Max output price**、および **Min index delta** は、`--max-price`、`--max-output`、および `--min-delta` に対応しています。コントロールと列については、[Models tab](/ja/guide/translation-dashboard/models) を参照してください。

<a id="how-the-ranking-chooses"></a>
### ランク付けの選択方法

このリストは、プロバイダーのライブチャットカタログのベンチマークランキングです。初回実行時には3つの公開データセットをダウンロードするため、時間がかかる場合があります。それ以降の実行では、7日間のキャッシュを再利用します。

| 信号 | 貢献内容 | ソース |
| --- | --- | --- |
| ChrF | プロジェクト言語の翻訳品質 | [languagebench](https://huggingface.co/spaces/fair-forward/languagebench) (CC BY-SA 4.0) |
| アリーナスコア | 直接比較による全体的な好み | [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0) |
| 100万トークンあたりのUSD | 入力、出力、およびブレンド価格 `(3 × input + output) / 4` | プロバイダーが料金を公開している場合はそのカタログ、それ以外の場合は[models.dev](https://models.dev/) (MIT) |

これらの信号から、ランク付けは各候補モデルに対して、インデックス (ChrF および Arena Score) と [Pareto frontier](https://en.wikipedia.org/wiki/Pareto_frontier) 階層 (インデックス対混合価格) の 2 つの値を導き出します。

ChrFは、`sourceLocale`および`targetLocales`に対してlanguagebenchの翻訳スコアを使用します。ロケールはlanguagebenchの言語コード（プライマリサブタグ）にマッピングされ、`pt-BR`から`pt`、`zh-Hant`から`zh`および`yue`といったエイリアスが設定されます。プロジェクトインデックスは、それらの言語への翻訳およびそれらの言語からの翻訳を平均化します。`--locales`ランキングは、選択されたロケールへの翻訳のみを使用します。これらの言語への翻訳能力が高いモデルは、一般的なスコアのみが高いモデルよりも上位にランク付けされます。

埋め込み、画像、音声、およびその他のチャット以外のモデルはスキップされ、有効期限が切れたIDも同様に除外されます。

インデックスはChrF（デフォルト55%）とArena Score（デフォルト45%）を重み付けします。それぞれがプロバイダーのチャットカタログ内の最高スコアに対して正規化され、結合された後、0～100のスケールで小数点第1位まで四捨五入されます。合計値内の欠損測定値は、代替値（ChrFには`0.35`、Arenaには`0.45`）で埋められます。テーブルには引き続き`—`が表示されます。

`:batch`、`:free`、または`:tee`を追加するOpenRouter IDは、ベースIDと同じChrFスコアおよびArenaスコアを使用します。バリアントは独自の価格を維持します。GPT-5.6以降、OpenAI `-pro` IDはプロ推論モードにおける同一モデルであるため、ベンチマークで`-pro`スラッグが個別にスコアリングされていない場合は、ベースIDのスコアを使用します。

品質の下限はChrFの最小値であり、`--quality`の場合は候補プール内の最高ChrFの70%、`--price`の場合は60%です。この下限を下回るモデル（ChrF測定値がないモデルを含む）は、下限をクリアしたモデルの後に並べられ、フロンティア列には`—`が表示されます。カスタムの重みと下限のオプションは[`modelSuggestion`](/ja/reference/configuration#modelsuggestion-optional)に記載されています。

ChrF、Arena Score、入力価格、および出力価格が共通する2つのIDはエイリアスです。提案では短い方のIDが保持され、日付が含まれるIDよりも日付が含まれないIDが優先されます（例: `preview-06-05`や`20241022`）。その他のIDは完全なランキングに残るため、`--list`で設定されたエイリアスが表示される場合があります。これらはテーブル、`--json`、および`--apply`からは除外されます。

<a id="reading-the-frontier-column"></a>
#### フロンティア列の読み方

フロンティア列は階層を示します。あるモデルが別のモデルによって支配されているとは、他のモデルの方が（混合価格で）高価ではなく、インデックスが同等以上であり、かつ価格が厳密に安いか、インデックスが厳密に高い場合を指します。階層はその連鎖の長さです。2つの行が`3`および`4`を表示していても、両方を上回る階層1のモデルから1ポイント以内の範囲に収まることがあります。`--quality`では、この列はラベルです。`--price`では、これが並べ替え順序となります。

- `1`は、より安価でインデックスが高いモデルが他に存在しないことを意味します。`--price`では、階層1は最も安いものから高いものへと並び、各ステップで価格が上がり、インデックスも高くなります。`--min-delta`は、わずかな向上しか得られないステップを非表示にします。
- `2`は、そのモデルが階層1のモデルによってのみ支配されていることを意味します。テーブルの下の行には、各支配された行を上回る階層1のモデル名が表示されます。ダッシュボードの値をホバーすると、同じモデルを確認できます。
- `3`以降は、同じルールがさらに下のステップに適用されます。
- `—`は、モデルに価格がない、品質の下限を下回っている、または他の行のエイリアスであることを意味します。その行は階層比較から除外されます。

ティア1は効率性チェックです。厳密に安価で、かつスコアが高いものは他にありません。より高いティアもリストに含めることができます。ベンダーの多様性、レート制限、レイテンシ、コンテキストウィンドウはインデックスの対象外であり、ティア1モデルがレート制限されたりバッチを拒否したりした場合でも、別のベンダーからのフォールバックは依然として役立ちます。同じモデルの別のIDは、その役には立ちません。

エイリアスではない完全な同点（同じブレンド価格とインデックスで、トークン価格またはスコアが異なる場合）は、ティアを共有します。インデックスはテーブルに示されているように比較され、小数点以下1桁に丸められます。

ティアはカタログ全体で計算されるため、`--max-price`、`--max-output`、`--min-delta`、および `--top` は行を非表示にしても番号を振り直しません。フルリストでティア 1 のモデルは、価格上限が適用された後もティア 1 のままです。`--max-price` はブレンド予算を超えるモデルを除外し、`--max-output` は出力予算を超えるモデルを除外します。どちらも、上限以下のすべての支配された行を削除するわけではありません。フロンティア列とテーブルの下の線にそれらが表示されます。

`suggest-models --refresh`はデータセットを再ダウンロードします。その後、**「モデル」** タブをリロードしてください。

`--json`、`--list`、およびスコア計算式を含むすべてのフラグについては、[suggest-models](/ja/reference/cli-commands/models#suggest-models)を参照してください。

<a id="why-the-list-has-more-than-one-model"></a>
## リストに複数のモデルが含まれる理由

<a id="model-fallback-chain"></a>
### モデルのフォールバックチェーン

`translationModels`は順序付きリストです。CLIは最初のモデルを試します。リクエストが失敗した場合、解析できないレスポンスを受け取った場合、またはテキストが間違った書記体系である場合、そのバッチに対して次のIDを試します。

1つのIDは単一障害点です。モデルはタイムアウトしたり、このツールが拒否するテキストを返したり、ある言語はうまく翻訳し、別の言語はうまく翻訳できない場合があります。よくあるケースは、`hi`がデーヴァナーガリー文字を期待しているのに、ローマ字化されたヒンディー語が使われる場合です。ネイティブスクリプトのロケールでは、ローマ字化された出力は拒否されます。ローマ字化されたままであるべきロケールには、たとえば`hi-Latn`のような明示的な`-Latn`サブタグが必要です。

そのため、リストには複数のIDが含まれており、強度の高いものが最初に来ます。リスト内の順序は、翻訳が試行する順序です。

**解決階層** (重複排除、順序保持):

| パイプライン                                     | 順序                                                     |
| -------------------------------------------- | --------------------------------------------------------- |
| UI (`translate-ui`、複数形、`proofread-ui`) | `localeModels(locale)` → `uiModels` → `translationModels` |
| ドキュメント、JSON、SVG | `localeModels(locale)` → `translationModels` |

ほとんどのプロジェクトでは`translationModels`のみを設定します。他の2つのリストは、特定の種類のテキストや言語に対して、最初に異なるモデルを試すべき場合に使用します。

**UI文字列。** オプションの`uiModels`は、一致するロケールごとのオーバーライドの後、`translationModels`の前に試行されます。UIのテキストは短く目に見えるものであるため、そのチェーンでより強力なモデルを使用するのが一般的な分割方法です。`suggest-models --apply`は`translationModels`のみを書き込みます。

**1つのロケール。** オプションの`localeModels`は、BCP-47タグを、すべてのパイプラインでそのロケールに対して最初に試行されるモデルにマッピングします(`pt-br`は`pt-BR`に一致します)。日本語、韓国語、中国語は、汎用のフォールバックよりも、`z-ai/glm-5.3`や`minimax/minimax-m2.7`のような、それらの書記体系に合わせて調整されたモデルの方がうまくいくことがよくあります。一致するエントリがない場合は、上記のパイプライン階層のみが適用されます。

例 (OpenRouter)。ID は 3 つのリストの形状を示します。`suggest-models` または **モデル** タブから `translationModels` を取得します。UI コピーまたは 1 つのロケールに独自のチェーンが必要な場合は、`uiModels` または `localeModels` を追加します。

```json
{
  "provider": "openrouter",
  "providers": {
    "openrouter": {
      "translationModels": [
        "google/gemini-2.5-flash",
        "deepseek/deepseek-v4-flash",
        "openai/gpt-5-mini"
      ],
      "uiModels": ["anthropic/claude-sonnet-latest", "openai/gpt-5.4"],
      "localeModels": [
        { "locale": "ja", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "ko", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hans", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hant", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] }
      ]
    }
  }
}
```

`init`からのプリセットリスト、およびフィールド`provider`と`providers`: [Configuration](/ja/reference/configuration#provider-and-providers)。

<a id="check-list-and-benchmark"></a>
## チェック、リスト化、およびベンチマーク

リストがconfigに設定されると、これらのコマンドでそれを検査できます。それらを使用する前に翻訳を実行できます。

<a id="check-models"></a>
### `check-models`

設定された各IDが、アクティブなプロバイダーによってまだ提供されているかを確認します。

```bash
ai-i18n-tools check-models
ai-i18n-tools check-models --refresh
```

これはプロバイダーの`GET /models`エンドポイントを呼び出し、`translationModels`、`uiModels`、および`localeModels`内のすべてのIDを確認し、欠落しているIDや`expiration_date`を過ぎたIDを報告します。設定されたIDが無効な場合は、ゼロ以外の終了コードを返します。プロバイダーが価格を公開している場合（OpenRouterおよびCheaper Inferenceなど）、100万トークンあたりの米ドル価格も表示されます。有効な各行には`index`が含まれており、これは`suggest-models`と同じインデックスです。ランク付けされていない行、またはChrFとArenaの両方がない行には`—`が表示されます。

OpenRouterは、すべてのプロバイダーが提供を停止した後も行を保持する場合があります。`expiration_date`は空のままとなり、チャットを実行すると「no provider serves this model anymore.」というエラーが発生します。プロバイダーリストは`GET /models/<id>/endpoints`であり、`GET /models`の行ではありません。`check-models`、`doctor`、`list-models`、`suggest-models`、および翻訳前に実行されるフィルターはすべてそのプロバイダーリストを使用します。

`check-models`および`doctor`は、リストが空の設定済みIDを拒否します。`list-models`および`suggest-models`は、それを利用可能なモデルから除外します。ローリングエイリアス（`~…`）、`openrouter/…`ルーター、および価格設定された行`-1`は保持されます。これは、エンドポイントドキュメントがプロバイダー名簿ではなく、チャットが引き続きそのIDを受け入れるためです。

成功したプロバイダーチェックは、`<cacheDir>/openrouter-serving-providers.json`から6時間再利用されます。`list-models`、`check-models`、および`suggest-models`での`--refresh`は、再チェックを行います。

<a id="list-models"></a>
### `list-models`

プロバイダーがアドバタイズするカタログをid順に並べ替えて出力します。ランキングから漏れたidを検索する際に使用してください。各行には`suggest-models`と同じインデックスが含まれます。OpenRouterの場合、リストには存在していてもプロバイダーリストが空のidは省略されます。期限切れの行は残りますが、`[expired]`とマークされ、インデックスには`—`が表示されます。ChrFとArenaのどちらも含まれない行には`—`も表示されます。

```bash
ai-i18n-tools list-models
ai-i18n-tools list-models --refresh
```

<a id="bench-models"></a>
### `bench-models`

設定された各モデルで個別に1つのサンプルを翻訳し、入力トークンと出力トークン、実時間、USDコストを出力します。`suggest-models`は上記の公開スコアを使用します。`bench-models`はモデルを呼び出すため、APIクレジットを消費し、アカウントでのレイテンシと価格を表示します。

```bash
ai-i18n-tools bench-models
```

`translationModels`、`uiModels`、`localeModels`の各ユニークIDは、フォールバックなしで実行されます。特定の比較を行うには、サンプルまたはIDをオーバーライドします:

```bash
ai-i18n-tools bench-models --text "Hello world" --source en --target de --model openai/gpt-5-mini,google/gemini-2.5-flash
```

コマンドの詳細: [CLI — モデルと言語](/ja/reference/cli-commands/models)。

<a id="further-reference"></a>
## さらなる参照

- [LLMプロバイダー](/ja/guide/providers-and-models) — プリセット、APIキー、および`-P`を使用したプロバイダーの切り替え。
- [モデルタブ](/ja/guide/translation-dashboard/models) — ダッシュボード内の同じランキング。
- [構成](/ja/reference/configuration#provider-and-providers) — `provider`、`providers`、`translationModels`、`uiModels`、`localeModels`、タイムアウト、およびコストレート。
- [suggest-models](/ja/reference/cli-commands/models#suggest-models) — フラグ、フィルター、およびスコア計算式。

::: info 外部ベンチマークソース
スコアは外部データソースから計算されます。

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench) (CC-BY-SA-4.0ライセンス)
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC-BY-4.0ライセンス)、および
- [models.dev](https://models.dev/) の価格（MITライセンス）。
:::
