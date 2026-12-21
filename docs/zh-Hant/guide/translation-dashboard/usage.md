<a id="usage--costs"></a>
# 使用與費用

「**用量與費用**」分頁總結此專案已發生的計費模型 API 呼叫 — 包括後來被捨棄的重試 — 並顯示權杖計數和單一美元費用。

相同的彙總資料可在命令列透過 `ai-i18n-tools usage` 取得。

使用它來回答：*我們做了多少次呼叫、哪些模型與操作消耗了 token，以及成本是多少？*

<a id="what-is-recorded"></a>
## 記錄內容

每筆詳細列代表一次回傳使用量的 HTTP 完成（即使該翻譯後來因解析/腳本/品質問題被拒絕，並嘗試了下一個備援模型）。從未產生計費回應內容的傳輸失敗不會被記錄。

在呼叫 API 的指令完成後，超過 **七個完整的 UTC 日曆天**（從今日 UTC 00:00 減去 7 天）的列會彙總到月度總計 (`api_totals`) 並從詳細記錄中移除。最近一週會保留為個別的 `api_calls` 列。摘要表格會合併所選時間範圍的兩個來源。

<a id="cost-reporting"></a>
## 成本回報

每個呼叫、摘要卡片和表格都顯示**單一**美元成本：

1. 當回應包含 `usage.cost` 時（目前為 OpenRouter 和 Cheaper Inference），使用提供者的該數值。包含 `0` 的已報告成本絕不會被取代。
2. 否則，使用來自 `providers.<name>.modelPricing` 或提供者層級 `pricing` 預設值的金額，並套用於該次呼叫的輸入與輸出 Token。
3. 否則，使用該模型 ID 的 models.dev 定價（每 100 萬個 Token 的輸入與輸出美元價格），該價格來自 `suggest-models` 維護的相同快取。`suggest-models --refresh` 會更新該快取。翻譯或此報告不會僅為了對呼叫進行定價而下載 languagebench 或 Arena。

新的呼叫會將該金額儲存於 `api_calls` 列中。在開啟報告時，先前儲存且未包含成本的舊列會以相同方式定價，然後加總至相同的「成本」數值中——它們不會顯示為第二個欄位。如果上述三個來源皆不適用，該儲存格將顯示為 `—`，絕不會顯示為 `$0.00`。變更已設定的費率或後續的 models.dev 重新整理，不會覆寫已經儲存成本的列。每月彙總仍會保留已儲存成本的呼叫計數（`ncost_acc` / `ncost_dis`），因此在壓縮後 `$0.00` 仍能與「未知」區分開來。

<a id="filters"></a>
## 篩選器

此頁面將 **篩選器** 與 **維護** 分組。您可以按時間範圍、提供者、模型、操作 (`translate-docs`、`translate-ui`、`translate-json`、`translate-svg`、`proofread-ui`、`bench-models`)、地區設定以及結果（已接受與已捨棄）進行篩選，然後按下 **套用** 或 **清除**。

時間範圍：

- 短範圍（`Last 30 minutes` 至 `Last 30 days`）使用滾動時長。**Usage over time** 會為該範圍內仍有詳細記錄的每個 UTC 日曆天顯示一列。
- `Last 2 months` / `Last 3 months` 從當前日曆月第一天 UTC 00:00 起往前推 1 / 2 個月開始。**Usage over time** 會顯示保留的每日列，加上每個月一列。
- `All time` 包含所有月度總計與保留的每日列。

若要刪除舊的使用記錄，請使用 **維護**：在 **刪除早於以下時間的項目** 下選擇一個時間範圍 (`> 1 month`、`> 2 months`、`> 3 months`、`> 6 months`、`> 1 year` 或 `all data (clear)`)，然後點選 **刪除資料**。選單預設為 `-`，在選擇時間範圍前，**刪除資料** 按鈕將保持停用狀態。相同的時間範圍也適用於 `ai-i18n-tools usage --clear [--older-than 1mo|2mo|3mo|6mo|1y|all]`。日曆截止日期會保留當前月份 (`1mo`) 或當前月份加上之前的月份。

<a id="command-line"></a>
## 命令列

```bash
ai-i18n-tools usage
# ai-i18n-tools usage --since 7d --operation translate-docs
# ai-i18n-tools usage --since 2mo
# ai-i18n-tools usage --clear --older-than 3mo --dry-run
```
