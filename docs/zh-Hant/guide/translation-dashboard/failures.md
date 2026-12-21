<a id="failures-document-translation"></a>
# 失敗（文件翻譯）

「**失敗**」分頁僅用於**文件**翻譯。它會讀取當某個區段無法成功翻譯成某個地區設定時寫入 SQLite 的失敗記錄，例如模型輸出為空或無效、翻譯後驗證錯誤（`AST mismatch`、佔位符洩漏和類似的**品質**檢查），或阻礙進度的**嚴重**情況。

它能幫助您回答：*哪個來源區段出錯了？針對哪個地區設定和模型？記錄了什麼錯誤訊息？*

<a id="when-to-use-it"></a>
## 何時使用

- 在 `translate-docs` 或 `sync` 完成時出現錯誤、部分地區設定或令人困惑的日誌時，可以排序和篩選失敗，而不是單獨滾動終端機輸出。
- 當您想要**優先處理返工**時：按「**# 失敗**」排序，以便在重試中重複失敗的區段會首先出現；這些是**簡化或重新格式化**來源 Markdown 的有力候選者。
- 當您需要**確切的區段**時——檔案路徑、行提示、來源雜湊和完整的來源文字——以便在您的儲存庫中編輯正確的段落。

<a id="why-source-edits-matter"></a>
## 為什麼來源編輯很重要

密集的內聯標記（**粗體**與`` `code` ``混合、巢狀強調、帶有許多跨度的長句）使得模型更難返回仍能通過結構檢查的翻譯。具有**多個記錄失敗**的區段通常透過**重寫或拆分**來源（或將範例移至圍欄程式碼區塊）比在未更改的文字上重新執行翻譯更能改善。這與[複雜的 Markdown 和失敗的品質檢查](/zh-Hant/guide/documents/#complex-markdown-and-failed-quality-checks)一致。

<a id="how-to-use-the-tab"></a>
## 如何使用此分頁

1. 在儀表板中開啟 **Failures**。
2. 閱讀 **summary** 條狀區 — 包含任何失敗的區段，以及具有 **1**、**2** 或 **3+** 筆失敗記錄的區段計數。
3. 使用標示為 **Filters** 的卡片：部分 **filename**、**locale**、**model**、**quality error**（數值來自您的快取）、**fatal only**、排序，以及選用的 **source hash**、**source text** 或 **error message** 子字串 — 然後按下 **Apply**、**Enter** 或 **Clear**。
4. 選擇 **Sort: # Failures**（預設）或 **Sort: filepath + line #**。
5. 在表格頂部或底部使用分頁。**點擊列**以展開完整來源文字。**模型**欄位會顯示失敗模型，若有可用的資料，也會顯示來自後續成功快取項目的模型。
6. 🔗 連結控制項會將檔案/行提示記錄到執行 `ai-i18n-tools dashboard` 的 **終端機**。
7. 已鎖定的 UI-label 警告會在 **詞彙表審閱**上進行審閱。錯誤為 `Glossary label missing` 的失敗列仍具有 **新增略過** 功能，這會寫入更廣泛的 `glossary.labelCheckSkips` 項目。當只有一個區段錯誤時，建議優先使用確認或修正。
8. 修復專案中的 **來源檔案**，然後再次執行 `translate-docs` 或 `sync`。如果成功執行後清單看起來 **已過期**，請執行 `ai-i18n-tools sync --force-update` 並重新載入儀表板。詞彙表標籤警告不會停止執行；請使用 `--recheck-glossary-warnings` 重新檢查這些已快取的區段。

若要在 UI 旁進行基於檔案的除錯，請在 `translate-docs`、`translate-ui`、`translate-json`、`translate-svg` 或 `sync` 上傳遞全域 `--debug-failed`，以便在 `cacheDir` 下為每個被捨棄的模型嘗試（提示、原始輸出、驗證錯誤）寫入一個 `FAILED-TRANSLATION` 檔案，包括指令碼回退警告——而不僅僅是在每個模型都失敗時。請參閱[快取行為與 `translate-docs` 旗標](/zh-Hant/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags)。

<a id="failures-vs-markdown-issues"></a>
## 失敗與 Markdown 問題

| | **失敗** | **Markdown 問題** |
| --- | --- | --- |
| 記錄時間 | 翻譯期間（每個地區設定） | 翻譯之前（來源掃描） |
| 典型原因 | 錯誤的模型輸出、驗證錯誤 | 不成對的強調、未閉合的程式碼跨度、連結外部的粗體 |
| 修正 | 編輯來源並重新翻譯 | 修正來源 Markdown，然後重新翻譯 |

請參閱[Markdown 問題](/zh-Hant/guide/translation-dashboard/markdown-issues)以了解翻譯前的靜態檢查。
