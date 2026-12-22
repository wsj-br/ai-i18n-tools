<a id="ai-models"></a>
# AI 模型

模型是您供應商上的一個具名系統，例如 `google/gemini-2.5-flash` 或 `gpt-5-mini`。`init` 會為您選擇的供應商編寫一份初始的 `translationModels` 清單。請將該清單視為一個起點。

使用 `suggest-models` 或在翻譯儀表板的 **模型** 下使用相同的排名，為此專案選擇清單。兩者都會根據已發布的基準對當前供應商的聊天模型進行排名，並可將結果寫入 `translationModels`。請先設定供應商及其 API 金鑰：[LLM 供應商](/zh-Hant/guide/providers-and-models)。

<a id="start-with-a-ranked-list"></a>
## 從排名列表開始

<a id="from-the-command-line"></a>
### 從命令列

`suggest-models` 會對目前提供者所提供的聊天模型進行排名，並列印出一份簡短的表格。**Models** 分頁也會使用相同的清單。對於 OpenRouter 而言，若某個模型沒有提供者支援，或是提供者檢查失敗，該模型會在排名作業前被排除，因此無法透過 `--apply` 進行列印或寫入。

```bash
ai-i18n-tools suggest-models
ai-i18n-tools suggest-models --top 10 --max-price 6
```

`--quality` 與 `--price` 可決定該表格的排序方式。`--quality` 為預設值。同時傳入這兩個旗標會導致錯誤。

兩種排序方式都會維持品質底線。若模型沒有 ChrF 測量值，或是任何遠低於最佳測量 ChrF 的模型，都會排在達到品質底線的模型之後。`--quality` 使用的底線比 `--price` 更嚴格。百分比與索引公式請參閱 [How the ranking chooses](#how-the-ranking-chooses)。

`--quality` 依據索引進行排序（由高至低），若索引相同，則以較便宜的混合價格作為決勝依據。索引為 languagebench 的 ChrF 與 Arena Score 乘以 100。索引越高，代表與本專案語言的匹配度越強。在此排序中，[frontier](#reading-the-frontier-column) 欄位為標籤。

`--price` 依據 [frontier](#reading-the-frontier-column) 層級進行排序：第 1 層級由最便宜到最貴，接著是第 2 層級，依此類推。第 1 層級的每個步驟成本更高且索引更高。

表格欄位包含排名、模型 ID、索引、測量 ChrF、測量 Arena Score、輸入價格、輸出價格、每百萬 token 的美元混合價格，以及 frontier 層級。缺失的測量值會顯示為 `—`。若某個 ID 的 ChrF、Arena Score、輸入價格與輸出價格與其他列重複，則會從此表格中排除。`--list` 仍會將其列印出來。

當表格正確無誤時，將該清單寫入配置：

```bash
ai-i18n-tools suggest-models --apply
ai-i18n-tools suggest-models --apply --top 10 --max-price 6
```

`--apply` 會取代 `providers.<active>.translationModels`。它會先將目前的設定檔複製到同層級的 `ai-i18n-tools.config.{timestamp}.backup.json`。`uiModels` 與 `localeModels` 將保持不變。

`--top`（預設為 8）代表表格與 `--apply` 所包含的 ID 數量。第一個 ID 是翻譯作業會優先嘗試的項目。

`--max-price`、`--max-output` 與 `--min-delta` 會在 `--top` 之前縮減該清單。價格上限可確保備用模型維持在預算範圍內。`--min-delta` 會捨棄索引與上方保留模型差距過小的模型。

`--locales hi,zh-Hans` 會針對每個目標地區分別進行排名。使用 `--apply` 時，它會將這些 ID 寫入 `localeModels`。在此模式下，預設的 `--top` 為 3。

地區的 ChrF 是 languagebench 針對該地區語言代碼的「語言內」評分（`translation_to`）。它會平均計算從 languagebench 合作語言翻譯至該語言的結果，其中包含比本專案來源地區更多的語言。當省略 `--locales` 時，會使用專案整體的索引，該索引會平均計算翻譯至本專案語言以及從本專案語言翻譯出的結果。若某個地區沒有「語言內」ChrF，則會在 `--apply` 中跳過該地區。

<a id="from-the-dashboard"></a>
### 從儀表板

**模型** 標籤頁會顯示相同的排名，且每一列都有一個核取方塊。

```bash
ai-i18n-tools dashboard
```

開啟 **Models**。**Project** 即為 `translationModels` 清單。**+** 可新增一個地區分頁，該分頁會針對該地區的模型進行排名，並可寫入 `localeModels`。

選擇 **Quality** 或 **Price**。**Quality** 即為 `--quality`。**Price** 即為 `--price`。勾選您要的列。勾選的列會依照從上到下的順序，作為翻譯作業嘗試的順序。

**Update config** 會要求確認，寫入相同類型的備份，並儲存該順序。**Copy JSON** 會在您想要自行貼上時，將對應的 JSON 片段放入剪貼簿。**Remove locale** 會刪除該 `localeModels` 項目。

**Max blended price**、**Max output price** 與 **Min index delta** 分別對應 `--max-price`、`--max-output` 與 `--min-delta`。控制項與欄位說明：[Models tab](/zh-Hant/guide/translation-dashboard/models)。

<a id="how-the-ranking-chooses"></a>
### 排名如何選擇

此清單是供應商即時通訊目錄的基準排名。首次執行會下載三個公開資料集，並且會花費一些時間。後續執行會重複使用 7 天的快取。

| 訊號 | 貢獻內容 | 來源 |
| --- | --- | --- |
| ChrF | 您專案語言的翻譯品質 | [languagebench](https://huggingface.co/spaces/fair-forward/languagebench) (CC BY-SA 4.0) |
| Arena Score | 來自一對一比較中的整體偏好 | [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0) |
| 每百萬個權杖的美元 | 輸入、輸出和混合價格 `(3 × input + output) / 4` | 供應商發佈費率時的目錄，否則為 [models.dev](https://models.dev/) (MIT) |

根據這些訊號，排名系統會為每個候選模型導出兩個值：索引（ChrF 與 Arena Score）以及 [Pareto frontier](https://en.wikipedia.org/wiki/Pareto_frontier) 層級（索引對應混合價格）。

ChrF 使用 languagebench 的翻譯分數來計算您的 `sourceLocale` 和 `targetLocales`。地區設定會對應至 languagebench 的語言代碼：即主要子標籤，並包含如 `pt-BR` 到 `pt` 以及 `zh-Hant` 到 `zh` 和 `yue` 等別名。專案索引會平均計算這些語言的翻譯進出分數。`--locales` 排名僅使用選定地區的翻譯分數。一個能妥善翻譯這些語言的模型，其排名會高於僅在一般測試中表現良好的模型。

嵌入 (Embeddings)、圖像、語音及其他非對話模型將會被略過，超過有效期限的 ID 也會被略過。

該索引將 ChrF（預設 55%）與 Arena Score（預設 45%）進行加權。每個分數都會根據提供者對話目錄中的最高分進行標準化，然後合併並四捨五入至小數點後一位（0–100 區間）。替代值（ChrF 為 `0.35`，Arena 為 `0.45`）會填補總和中缺失的測量值。表格中仍會顯示 `—`。

新增 `:batch`、`:free` 或 `:tee` 的 OpenRouter ID 使用與基礎 ID 相同的 ChrF 和 Arena 分數。該變體保留其自身的價格。從 GPT-5.6 開始，OpenAI `-pro` ID 即為專業推理模式下的相同模型，因此當基準測試未單獨對 `-pro` 代稱進行評分時，它會使用基礎 ID 的分數。

品質底線為最低 ChrF：`--quality` 為候選池中最佳 ChrF 的 70%，`--price` 則為 60%。低於此底線的模型（包括任何沒有 ChrF 測量值的模型）將排在達標模型之後，並在 frontier 欄位顯示 `—`。選用的自訂權重與底線設定位於 [`modelSuggestion`](/zh-Hant/reference/configuration#modelsuggestion-optional)。

共享相同 ChrF、Arena Score、輸入價格與輸出價格的兩個 ID 即為別名。建議保留較短的 ID，並優先選擇不含日期的 ID 而非含有日期的 ID，例如 `preview-06-05` 或 `20241022`。其他 ID 仍會保留在完整排名中，因此 `--list` 仍可顯示已設定的別名。它們會被排除在表格、`--json` 和 `--apply` 之外。

<a id="reading-the-frontier-column"></a>
#### 讀取前沿欄位

frontier 欄位代表層級 (tier)。當另一個模型價格不高於該模型（混合價格）且擁有至少相同的索引分數，同時價格嚴格更低或索引嚴格更高時，該模型即被視為「被支配」(dominated)。層級即為該鏈的長度。兩列可以顯示 `3` 和 `4`，但仍位於擊敗它們的第 1 層模型的一分之內。在 `--quality` 上，該欄位為標籤。在 `--price` 上，它是排序依據。

- `1` 表示沒有其他模型既更便宜且索引更高。在 `--price` 上，第 1 層從最便宜排到最貴，且每一步價格更高且索引更高。`--min-delta` 會隱藏僅帶來微小增益的步驟。
- `2` 表示該模型被支配，但僅被第 1 層模型支配。表格下方的行會列出擊敗每個被支配列的第 1 層模型。將滑鼠懸停在儀表板的數值上即可查看相同的模型。
- `3` 及更高層級遵循相同的規則，向下推演一步。
- `—` 表示該模型沒有價格、低於品質底線，或是其他列的別名。該列會被排除在層級比較之外。

第 1 層是效率檢查：沒有其他模型既嚴格更便宜又得分更高。更高的層級仍然可以列在清單中。供應商多樣性、速率限制、延遲和上下文視窗都在指數之外，當第 1 層模型受到速率限制或拒絕批次時，來自另一個供應商的備用方案仍然有幫助。同一模型的另一個 ID 對此沒有幫助。

非別名的精確平局（相同的混合價格和相同的指數，但代幣價格或分數不同）共享層級。指數按照表格中所示進行比較，四捨五入到一位小數。

層級是根據整個目錄計算的，因此 `--max-price`、`--max-output`、`--min-delta` 與 `--top` 會隱藏列而不重新編號。在完整清單中屬於層級 1 的模型，在設定價格上限後仍維持層級 1。`--max-price` 會捨棄超出混合預算的模型，而 `--max-output` 則會捨棄超出輸出預算的模型。兩者都不會移除上限下方的所有受支配列。邊界欄與表格下方的線條會顯示這些內容。

`suggest-models --refresh` 會重新下載資料集。之後請重新載入 **模型** 分頁。

每個旗標，包括 `--json`、`--list` 以及分數公式：[suggest-models](/zh-Hant/reference/cli-commands/models#suggest-models)。

<a id="why-the-list-has-more-than-one-model"></a>
## 為什麼列表包含多個模型

<a id="model-fallback-chain"></a>
### 模型後備鏈

`translationModels` 是一個有序清單。CLI 會嘗試第一個模型。若請求失敗、回應無法剖析，或文字的書寫系統錯誤，它會為該批次嘗試下一個 ID。

單一 ID 構成單點故障。模型可能會逾時、傳回此工具拒絕的文字，或將一種語言翻譯得好，另一種翻譯得差。常見情況是羅馬化印地語，其中 `hi` 預期天城文。羅馬化輸出會被原生文字地區設定拒絕。應保持羅馬化的地區設定需要明確的 `-Latn` 子標籤，例如 `hi-Latn`。

這就是為什麼此清單包含數個 ID，最強的優先。清單中的順序是翻譯嘗試的順序。

**解析層次** (去重，保持順序):

| 管線                                     | 順序                                                     |
| -------------------------------------------- | --------------------------------------------------------- |
| UI (`translate-ui`、複數、`proofread-ui`) | `localeModels(locale)` → `uiModels` → `translationModels` |
| 文件，JSON，SVG | `localeModels(locale)` → `translationModels` |

大多數專案只會設定 `translationModels`。另外兩個清單則是在某種類型的文字或某種語言應該先嘗試不同模型時使用。

**UI 字串。** 可選的 `uiModels` 會在任何相符的個別地區設定覆寫之後、`translationModels` 之前嘗試。UI 文案簡短且可見，因此在該鏈上使用更強的模型是常見的分流作法。`suggest-models --apply` 只會寫入 `translationModels`。

**單一地區設定。** 可選的 `localeModels` 會將 BCP-47 標籤對應至在每個管線中為該地區設定優先嘗試的模型 (`pt-br` 符合 `pt-BR`)。日文、韓文和中文通常在使用為這些字集調整的模型 (例如 `z-ai/glm-5.3` 和 `minimax/minimax-m2.7`) 時，表現會比通用的備用模型更好。當沒有項目符合時，僅會套用上述的管線層級。

範例 (OpenRouter)。這些 ID 顯示了三個清單的結構。請從 `suggest-models` 或 **模型** 分頁取得 `translationModels`。當 UI 文案或某個地區設定需要自己的鏈時，請新增 `uiModels` 或 `localeModels`。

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

來自 `init` 的預設清單，以及欄位 `provider` 和 `providers`：[設定](/zh-Hant/reference/configuration#provider-and-providers)。

<a id="check-list-and-benchmark"></a>
## 檢查、列出與基準測試

一旦清單已在配置中，這些指令會檢查它。翻譯可以在您使用它們之前執行。

<a id="check-models"></a>
### `check-models`

確認每個已設定的 ID 仍由目前作用中的供應商提供。

```bash
ai-i18n-tools check-models
ai-i18n-tools check-models --refresh
```

它會呼叫提供者的 `GET /models` 端點，檢查 `translationModels`、`uiModels` 和 `localeModels` 中的每個 ID，報告缺失或超過 `expiration_date` 的 ID，並在任何已設定的 ID 無效時以非零狀態退出。當提供者發布價格時（OpenRouter 和 Cheaper Inference 會發布），它也會顯示每 100 萬個 token 的美元價格。每個有效列都包含 `index`，即與 `suggest-models` 相同的索引。未排名或既沒有 ChrF 也沒有 Arena 分數的列會顯示 `—`。

OpenRouter 可能會在所有提供者停止服務後仍保留該列。`expiration_date` 保持為空，隨後對話會失敗並顯示「no provider serves this model anymore」。提供者清單為 `GET /models/<id>/endpoints`，而非 `GET /models` 上的列。`check-models`、`doctor`、`list-models`、`suggest-models` 以及在翻譯前執行的篩選器皆使用該提供者清單。

`check-models` 和 `doctor` 會拒絕清單為空的已設定 ID。`list-models` 和 `suggest-models` 會將其從可用模型中省略。滾動別名 (`~…`)、`openrouter/…` 路由器以及定價為 `-1` 的列會保留，因為該端點文件並非提供者名冊，且對話仍接受該 ID。

成功的提供者檢查會從 `<cacheDir>/openrouter-serving-providers.json` 起重複使用六小時。`--refresh` 在 `list-models`、`check-models` 和 `suggest-models` 上會再次進行檢查。

<a id="list-models"></a>
### `list-models`

列印提供者所發布的目錄，並按 id 排序。使用此功能可查詢排名中遺漏的 id。每一列皆包含與 `suggest-models` 相同的索引。對於 OpenRouter，若某個 id 仍被列出但提供者列表為空，則會被省略。過期的列會保留，標記為 `[expired]`，並使用 `—` 作為索引。若某列既沒有 ChrF 也沒有 Arena，也會顯示 `—`。

```bash
ai-i18n-tools list-models
ai-i18n-tools list-models --refresh
```

<a id="bench-models"></a>
### `bench-models`

透過每個已設定的模型單獨翻譯一個範例，並印出輸入和輸出的權杖、實際經過時間以及美元成本。`suggest-models` 使用上述已發佈的分數。`bench-models` 會呼叫模型，因此會花費 API 點數，並在您的帳戶上顯示延遲和價格。

```bash
ai-i18n-tools bench-models
```

來自 `translationModels`、`uiModels` 和 `localeModels` 的每個唯一 ID 都會在沒有備用選項的情況下執行。若要進行特定比較，請覆寫範例或 ID：

```bash
ai-i18n-tools bench-models --text "Hello world" --source en --target de --model openai/gpt-5-mini,google/gemini-2.5-flash
```

指令詳情：[CLI — 模型與語言](/zh-Hant/reference/cli-commands/models)。

<a id="further-reference"></a>
## 進一步參考

- [LLM 提供者](/zh-Hant/guide/providers-and-models) — 預設設定、API 金鑰，以及使用 `-P` 切換提供者。
- [模型分頁](/zh-Hant/guide/translation-dashboard/models) — 儀表板中的相同排名。
- [設定](/zh-Hant/reference/configuration#provider-and-providers) — `provider`、`providers`、`translationModels`、`uiModels`、`localeModels`、逾時與成本費率。
- [suggest-models](/zh-Hant/reference/cli-commands/models#suggest-models) — 旗標、篩選器與評分公式。

::: info 外部基準來源
分數是根據外部資料來源計算的：

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench) 依 CC-BY-SA-4.0 授權，
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) 依 CC-BY-4.0 授權，以及
- [models.dev](https://models.dev/) 價格依 MIT 授權。
:::
