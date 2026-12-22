<a id="cli--models--languages"></a>
# CLI — 模型與語言

<a id="check-models"></a>
### `check-models`

**概要：** `ai-i18n-tools check-models [--refresh]`

針對使用中提供者的 `GET /models` 清單（成員資格與 `expiration_date`）驗證每個已設定的模型 ID。需要該提供者的 API 金鑰（無金鑰提供者如 Ollama 則不需要）。當任何已設定的 ID 缺失或過期時，將以非零值退出，並遵循已解析的請求逾時設定（`requestTimeout` 或提供者端的 `requestTimeoutMs`，否則使用頂層值）。當提供者回傳定價資訊（例如 OpenRouter）時，也會顯示每 100 萬個 Token 的提示詞/完成詞美元價格。每個有效的列也會顯示 `index`，這是與 [`suggest-models`](#suggest-models) 相同的品質索引（languagebench ChrF 與 Arena 分數，乘以 100，取一位小數），並根據此指令載入的目錄中的聊天模型進行評分。未排名，或既無 ChrF 也無 Arena 分數的列會顯示 `—`。當 `providers.cheaperinference.zeroDataRetention` 為 true 時，檢查會使用 `GET /v1/models?zdr=true`，並將目錄中遺漏的 ID 視為失敗。

對於 OpenRouter 而言，即使列出的 ID 沒有 `expiration_date`，該模型也可能無法使用。`GET /models` 會保留資料列、價格與 API 路由，而 `GET /models/<id>/endpoints` 則是實際提供該模型的供應商清單。清單為空時，其結果與聊天功能回傳的錯誤相同（「沒有供應商再提供此模型」）。`check-models` 會針對每個已設定、已列出且未過期的 ID 請求端點文件，若清單為空或請求失敗，則會以非零狀態碼退出。當 OpenRouter 重寫別名（slug）時，會列印出解析後的 ID。`doctor` 會回報相同的結果。`list-models`、`suggest-models`（包含儀表板的「模型」頁籤）以及翻譯前執行的篩選器皆使用相同的檢查機制：這些指令會略過該 ID 而不會導致程序失敗。滾動別名（`~…`）、`openrouter/…` 路由器以及價格為 `-1` 的資料列不會被檢查，因為該端點文件並非供應商名冊，且聊天功能仍接受該 ID。成功的供應商檢查結果會從 `<cacheDir>/openrouter-serving-providers.json`（通常為 `.translation-cache/openrouter-serving-providers.json`）起重複使用六小時。`list-models`、`suggest-models`、`check-models`、`doctor` 以及翻譯前執行的篩選器皆共用該檔案。遺失或超過六小時的 ID 會被重新檢查。失敗的檢查結果不會被儲存。`--refresh` 在 `list-models`、`check-models` 與 `suggest-models` 上會再次進行檢查。`GET /models` 仍會每次被請求，因此價格與新資料列會保持最新狀態。其他供應商沒有此端點清單，因此它們會維持在目錄成員資格與 `expiration_date` 狀態。

**主要選項：** `--refresh`

**另請參閱：** [人工智慧模型](/zh-Hant/guide/ai-models#check-models)、[大型語言模型供應商](/zh-Hant/guide/providers-and-models)

---

<a id="list-models"></a>
### `list-models`

**概要：** `ai-i18n-tools list-models [--refresh]`

列出使用中提供者透過其 `GET /models` 清單所宣告的每個模型（按 ID 排序；使用中提供者遵循設定中的 `provider` 金鑰，可使用 `-P` / `--provider` 覆寫）。需要該提供者的 API 金鑰（無金鑰提供者如 Ollama 則不需要）。當提供者回傳定價資訊（例如 OpenRouter）時，也會顯示每 100 萬個 Token 的提示詞/完成詞美元價格，並標記超過 `expiration_date` 的項目。每一列也會顯示 `index`，這是與 [`suggest-models`](#suggest-models) 相同的品質索引，並根據此清單進行評分。過期的列、非聊天模型的列，或既無 ChrF 也無 Arena 分數的列會顯示 `—`。當 `providers.cheaperinference.zeroDataRetention` 為 true 時，清單會進行 `GET /v1/models?zdr=true`。對於 OpenRouter，若某個 ID 仍被列出但其提供者清單為空，則會被省略。若端點請求失敗，則會保留該 ID 並顯示檢查未完成。請參閱 [check-models](#check-models) 以了解此檢查會跳過的路由器。

**主要選項：** `--refresh`、`-P` / `--provider`

**另請參閱：** [人工智慧模型](/zh-Hant/guide/ai-models#list-models)、[大型語言模型供應商](/zh-Hant/guide/providers-and-models)

---

<a id="suggest-models"></a>
### `suggest-models`

**概要：** `ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]`

排名活躍供應商的聊天模型並列印前幾名（預設為 8 個）。表格欄位依序為：排名、模型 ID、索引（品質分數乘以 100，一位小數）、測量的 languagebench ChrF、測量的 Arena 分數、輸入價格、輸出價格、每百萬個權杖的美元混合價格，以及前沿層級。缺少測量值時為 `—`。此指令需要該供應商的 API 金鑰（對於 Ollama 等無金鑰供應商則不需要）。活躍供應商遵循設定 `provider`；使用 `-P` / `--provider` 覆寫它。

候選項目來自提供者的 `GET /models` 清單。當 `providers.cheaperinference.zeroDataRetention` 為 true 時，該請求會被 `GET /v1/models?zdr=true`。過期的列以及非聊天列（嵌入、語音、圖像、影片、審核、重排序器）會被排除。對於 OpenRouter，若某列的提供者清單為空，或其提供者檢查失敗，則會在排序前被排除，因此無法由 `--apply` 列印或寫入。此類省略不會發出提示。請參閱 [check-models](#check-models) 以了解此檢查會跳過的路由器。如果目錄請求失敗，指令將以 1 退出。

該索引僅代表品質：languagebench ChrF 與 Arena 分數。價格不包含在索引中。OpenRouter `:batch`、`:free` 與 `:tee` ID 使用基礎模型的評分，GPT-5.6 與 GPT-6 `-pro` ID 亦同。`--quality` 為預設值。它會先按索引排序，若兩個模型索引相同，則按較便宜的混合價格排序。`--price` 會列出品質與價格的帕累托前沿（Pareto frontier），由最便宜者開始。當另一個模型價格不高於該模型且具有至少相同的索引，且價格嚴格更低或索引嚴格更高時，該模型即被佔優。混合價格與索引完全相同的模型共享同一層級。未被佔優的模型為第 1 層，依此類推。層級代表深度，而非與最佳索引的距離。無價格的模型，以及低於品質底線的模型，會排在該前沿之後。同時傳入兩個旗標會導致錯誤。兩者皆不傳入則預設為品質排序。設定中選用的 `modelSuggestion` 權重會取代任一設定檔的 ChrF/Arena 組合與品質底線。請參閱 [Configuration](/zh-Hant/reference/configuration#modelsuggestion-optional)。相同的排名方式也用於 [dashboard Models tab](/zh-Hant/guide/translation-dashboard/models) 中。

ChrF 是 languagebench `translation_from` 和 `translation_to` 列的平均值，其指標為 `chrf`，僅限於此專案的 `sourceLocale` 和 `targetLocales`。語系會對應至 languagebench 語言代碼 (主要子標籤，帶有一些別名，例如 `pt-BR` 對應至 `pt`，`zh-Hant` 對應至 `zh`，以及 `yue`)。空集合使用 `en`。Arena 是 LMArena 的整體 Arena 分數，而非 Elo。

`--locales` 接受以逗號分隔的目標語言環境清單，例如 `hi,zh-Hans`。每個語言環境都會有自己的表格。該表格的 ChrF 僅限於 languagebench `translation_to`：即翻譯成該語言環境的語言代碼，來源為 languagebench 的合作夥伴語言組合。這並非從本專案的來源語言環境到該目標的評分。`zh-Hans` 使用 `zh`。`zh-Hant` 使用 `zh` 和 `yue`。Arena 保持為整體的 Arena Score。當省略 `--locales` 時所使用的專案範圍索引，仍會對兩個方向進行平均。省略的 `--top` 在此模式下為 3，否則為 8。明確指定的 `--top` 適用於每個語言環境。價格和增量篩選器適用於每個清單。標題會標示語言環境和代碼，例如 `zh-Hant (into zh, yue)`。`--locales` 無法與 `--list` 結合使用。重複的語言環境會導致錯誤。沒有「目標語言」ChrF 的語言環境仍會被列印，並會出現索引僅為 Arena 的警告。

混合價格為每百萬個權杖 `(3 × input + output) / 4` 美元。其來源依此順序解析：非零的目錄費率，然後是 models.dev 的輸入和輸出費率，最後是 languagebench 的單一成本數字。目錄價格為 `0` 表示未定價，而非免費。未知價格不會改變索引。在 `--quality` 上，它在相同索引中排在最後。在 `--price` 上，通過下限但未定價的模型會排在所有前沿層級之後。

缺少 ChrF 的模型會排在品質下限之下。當 ChrF 或 Arena 缺失時使用的預留位置值 `0.35` 和 `0.45` 只會影響索引；表格會改為列印 `—`。`frontier` 欄位對於通過下限且未被支配的定價模型顯示為 `1`，對於下一個層級顯示為 `2`，而當模型沒有價格、低於下限或為別名時則顯示為 `—`。兩個共享 ChrF、Arena 分數、輸入價格和輸出價格的 ID 互為別名。較短的 ID 會被保留，且沒有日期的 ID 優於有日期的 ID (`preview-06-05`、`20241022`)。別名行會保留在完整排名中，但會從表格、`--json` 和 `--apply` 中排除。`--list` 仍然會顯示它們。當列印的行包含被支配的模型時，表格下方會有一行標示擊敗它的第 1 層模型。

`--quality` 會將通過下限的模型排在最前面，然後是較高的指數，然後是較低的混合價格。`--top`（預設為 `8`，一個至少為 1 的整數）會在下方篩選器之後，共同限制表格、`--json` 片段和 `--apply`。

`--list` 會為當前供應商已配置的 `translationModels` 列印相同的欄位（依該順序），並忽略 `--top`。排名欄位仍為每個模型在完整排名中的位置。若已配置的 ID 在目錄中缺失、已過期或非聊天模型，仍會列出，並顯示 `—` 作為測量值。`--list` 無法與 `--apply` 結合使用。

別名列會優先被移除，除非使用 `--list`。接著，`--max-price` 會保留每 100 萬個 token 的混合價格小於或等於該美元數值的模型。沒有混合價格的模型將被排除。隨後，`--max-output` 會保留每 100 萬個 token 的輸出價格小於或等於該美元數值的模型。沒有輸出價格的模型將被排除。接著，`--min-delta` 會遍歷剩餘的列，僅在模型的索引與前一個保留模型的索引差異至少達到該數值時才保留該模型。第一個剩餘的模型總是會被保留。增量為 `0` 時不會刪除任何列。當增量大於 `0` 時，沒有索引的列會被排除。排名數字將維持完整列表中的數值。使用 `--list` 時，遍歷會遵循 `translationModels` 順序並保留別名。這三個篩選器也適用於 `--json` 和 `--apply`。對於將要應用的品質列表，`--max-price` 和 `--max-output` 會在預算內保留一個備用選項，而 `--min-delta` 會捨棄較小的索引步長。上限之下被佔優的列可能會保留；邊界欄和表格下方的線會顯示這一點。[Models tab](/zh-Hant/guide/translation-dashboard/models) 具有相同的三個控制項，並且同樣會省略別名。

`--json` 將此物件寫入 stdout（請貼上至供應商區塊內），並將表格與歸屬頁尾發送至 stderr：

```json
{
  "translationModels": ["model-a", "model-b"]
}
```

使用 `--locales` 時，`--json` 會改為寫入此片段。沒有「目標語言」ChrF 的語言環境會被排除：

```json
{
  "localeModels": [{ "locale": "hi", "models": ["model-a", "model-b"] }]
}
```

`--apply` 會將目前的設定複製到同層級的 `ai-i18n-tools.config.{timestamp}.backup.json`（或當 `-c` 指定其他檔案時為 `{name}.{timestamp}.backup.json`），然後將 `providers.<active>.translationModels` 取代為這些識別碼。名稱衝突會導致在 `.backup.json` 之前加入 `-2`、`-3` 等。如果複製失敗，設定檔將保持不變。`uiModels` 和 `localeModels` 保持不變。評分不會寫入設定檔。**Project** 頁籤上的 **Update config** 按鈕會寫入相同的備份。

`--apply` 搭配 `--locales` 會使用該相同的備份，然後針對具有「目標語言」ChrF 的語言環境執行 `providers.<active>.localeModels`（upsert）。不區分大小寫的匹配會取代該項目的模型，並保留其儲存的拼寫。新的語言環境會以您傳入的拼寫附加。`translationModels`、`uiModels` 以及其他語言環境項目會保留。沒有「目標語言」ChrF 的語言環境會被跳過。如果跳過了任何語言環境，指令在寫入其他項目後會以 1 退出。如果所有語言環境都被跳過，檔案則不會變更。

OpenRouter 供應商檢查結果會快取於 `<cacheDir>/openrouter-serving-providers.json`，為期六小時。`--refresh` 會再次檢查這些目錄 ID，並重新下載下方描述的基準測試檔案。`list-models --refresh` 與 `check-models --refresh` 會檢查供應商清單，但不會重新下載基準測試檔案。請參閱 [check-models](#check-models)。

基準測試資料會快取在 `<cacheDir>/benchmark-scores.json` (通常是 `.translation-cache/benchmark-scores.json`) 七天。原始資料集會在執行時下載，不隨套件提供。`--refresh` 會重新下載 languagebench、Arena 和 models.dev。在 `--refresh` 期間失敗的來源不會從先前的快取中填入。如果沒有 `--refresh`，失敗的下載會重複使用快取的片段。如果 languagebench 或 Arena 其中之一失敗，該命令會使用另一個進行排名，並說明哪個來源失敗。如果兩者都失敗，則會以 1 結束。models.dev 失敗會保留目錄價格。儀表板沒有重新整理控制項；請從 CLI 執行 `--refresh`，然後重新載入「模型」分頁。

頁尾標註了 languagebench (CC BY-SA 4.0)、LMArena Arena Score (CC BY 4.0) 以及 models.dev (MIT)。

**主要選項：** `--quality`, `--price`, `--top`, `--locales`, `--json`, `--apply`, `--list`, `--max-price`, `--max-output`, `--min-delta`, `--refresh`, `-P` / `--provider`

**另請參閱：** [人工智慧模型](/zh-Hant/guide/ai-models)、[「模型」分頁](/zh-Hant/guide/translation-dashboard/models)

---

<a id="bench-models"></a>
### `bench-models`

**簡介：** `ai-i18n-tools bench-models [--model <ids>] [--text <text> | --file <path>] [--source <locale>] [--target <locale>]`

透過獨立翻譯一個範例（單一模型客戶端，無備援鏈）對每個已設定的模型進行基準測試。印出包含模型 ID、輸入/輸出權杖、實際翻譯時間與 USD 成本（對於不回報成本的提供者為 `—`）的表格，加上總計列與每個模型的失敗數。

模型預設為作用中提供者之 `translationModels`、`uiModels` 與 `localeModels` ID 的聯集（使用 `--model` 覆寫）；範例預設為內建的英文 Markdown 區塊（使用 `--text` / `--file` 覆寫）；來源/目標預設為設定 `sourceLocale` 與第一個 `docs[]` 目標語言環境，並備援至頂層 `targetLocales`（使用 `--source` / `--target` 覆寫）。並行執行模型，受設定 `concurrency` 限制（預設為 4）；每個模型仍會單獨計時。需要作用中提供者的 API 金鑰。

**關鍵選項：** `--model`, `--text`, `--file`, `--source`, `--target`

**另請參閱：** [人工智慧模型](/zh-Hant/guide/ai-models#bench-models)

---

<a id="list-languages"></a>
### `list-languages`

**簡介：** `ai-i18n-tools list-languages [search]`

將隨附的 UI 語言目錄（`data/ui-languages-complete.json`）列為人類可讀的表格（代碼、文字方向、英文名稱、原生名稱）。不需要設定或 API 金鑰。傳遞選用的 `search` 詞彙，以僅保留代碼、原生名稱、英文名稱或方向包含該詞彙的項目（不區分大小寫），例如 `list-languages portuguese`、`list-languages rtl`、`list-languages zh`。
