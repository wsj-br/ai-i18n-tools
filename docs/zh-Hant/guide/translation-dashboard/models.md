<a id="models"></a>
# 模型

「**模型**」分頁會為現用供應商的對話模型進行排序，讓您不必手動複製 ID 即可選擇 `translationModels`。此分頁使用的排序方式與 [`suggest-models`](/zh-Hant/reference/cli-commands/models#suggest-models) 相同。如需逐步操作說明，以及瞭解清單為何包含多個模型，請參閱 [AI 模型](/zh-Hant/guide/ai-models)。

頁面分為兩個窗格。**目前組態**是已為所選供應商儲存的備援鏈。第一列會優先嘗試。**建議**是您可以檢查、重新排序並寫回的排名目錄。變更供應商或優先順序會重新載入兩個窗格。即使組態中缺少某個 ID，它仍會顯示在**目前組態**中，並標示為不在目錄中。

分頁標籤列位於窗格上方。**Project** 是 `translationModels` 排名，其標題核取方塊預設為 8。每個 `localeModels` 項目都是一個獨立的分頁。**+** 會要求輸入 BCP-47 標記，提供專案的目標在地化語言，並在不寫入設定的情況下開啟該分頁。在地化分頁根據對應語言代碼的目標語言 ChrF 進行排名（`zh-Hans` 使用 `zh`；`zh-Hant` 使用 `zh` 和 `yue`）。**Suggestions** 下方的文字說明這並非來源對目標的評分。標題核取方塊預設為 3。**Update config** 會寫入該筆 `localeModels` 項目。**Copy JSON** 會複製一個單項 `localeModels` 片段。**Remove locale** 會關閉尚未儲存的分頁。對於已儲存的項目，它會要求確認、寫入備份、刪除該項目，然後返回 **Project**。切換提供者會清除未儲存的分頁並返回 **Project**。

選擇 **品質** 或 **價格**。**品質** 會依據索引進行排序（由高至低），若數值相同則以較低的混合價格作為判斷依據。Frontier 欄位是該順序上的標籤。**價格** 則依據 frontier 層級排序：第 1 層由最便宜到最貴，第 2 層依此類推。兩者皆會維持品質下限，因此沒有評測數據的模型會排在有評分模型之後。當設定中包含多個供應商時，會出現 **供應商** 選單；預設值為啟動儀表板時所使用的供應商（`provider`，或在 `dashboard` 指令上的 `-P` / `--provider`）。選用權重位於 [`modelSuggestion`](/zh-Hant/reference/configuration#modelsuggestion-optional) 中。

兩個窗格共用分數和價格欄位：模型 ID、索引 (品質分數乘以 100)、測量的 ChrF、測量的 Arena 分數、輸入價格、輸出價格、每 1M 權杖的混合價格 (美元)，以及前沿層級。缺少測量值時會顯示一個長破折號。將滑鼠游標懸停在任一窗格的欄位標頭上，即可查看該欄位的簡短說明。將滑鼠游標懸停在 2 或更高的前沿值上，即可查看哪個第 1 層模型主導該列。該數字表示該鏈的深度，而不是索引與最佳模型的距離。重複另一列的 ChrF、Arena 分數和權杖價格的 ID 會從**建議**中省略。較短的 ID 會保留，且沒有日期的 ID 會優先於有日期的 ID。已設定的別名仍會顯示在**目前組態**中。混合價格和索引完全相同時，會共用層級。如何閱讀該欄位：[閱讀前沿欄位](/zh-Hant/guide/ai-models#reading-the-frontier-column)。

**目前組態**會新增一個順序欄位。該數字是模型在儲存鏈中的位置。

**建議**會新增重新排序控制項、核取方塊和排名。排名數字是模型在完整排名中的位置，位於下方篩選器之前。拖曳列的控點，或使用其向上和向下按鈕，以變更其在此表格中的位置。**更新**會再次載入排名順序。

控制項位於三個卡片中。**排序** 具有標記為 **優先級** 和 **提供者** 的選單（當設定中有多個提供者時，會出現提供者選單）。**篩選器** 具有標記為 **最高混合價格**、**最高輸出價格**、**最小索引增量** 和 **更新** 的選項。**動作** 包含 **複製 JSON**、**更新設定**，以及在地區分頁上的 **移除地區**。在數字欄位中按下 Enter 鍵即可重新整理表格。變更選單也會執行相同的操作。

**最高混合價格**會保留每 100 萬個 Token 的混合價格 `(3 × input + output) / 4` 不超過該數值（美元）的模型。沒有混合價格的模型將被排除。**最高輸出價格**會保留每 100 萬個 Token 的輸出價格不超過該數值（美元）的模型。沒有輸出價格的模型將被排除。**最小索引差值**僅在模型的索引與前一個保留模型的索引差值至少達到該數值時，才會保留該模型。第一個剩餘的模型將始終被保留。將方塊留空即可跳過該篩選器。在品質排序中，請在執行**更新設定**之前設定上限：它們能在預算範圍內保留備援方案，而索引間距則會捨棄與上方模型差距甚微的模型。上限之下的受支配列仍可能保留，這會顯示在 frontier 欄位中。

勾選您想要的模型。狀態列會顯示已選取的數量，例如 `8 models selected.`。核取方塊欄標題中的窄數字（在 **Project** 上預設為 8，在地區設定索引標籤上為 3）代表該核取方塊會選取多少個前導列。勾選它即可選取這些列。取消勾選則會清除所有核取方塊。已勾選的列由上而下即為後備順序。**Update config** 會要求確認，將目前的設定複製到旁邊的 `ai-i18n-tools.config.{timestamp}.backup.json`，然後寫入該順序。在 **Project** 上，寫入動作會針對 `providers.<selected>.translationModels` 進行，而 `uiModels` 與 `localeModels` 則保持不變。在地區設定索引標籤上，寫入動作會更新插入該地區設定的 `localeModels` 項目，並使 `translationModels` 保持不變。若地區設定沒有目標語言的 ChrF，則無法寫入。**Copy JSON** 會將相符的片段放入剪貼簿。`suggest-models --apply` 會寫入相同類型的備份。

首次載入時，若快取為空，系統會下載 languagebench、Arena 和 models.dev，這可能需要一些時間。後續載入會重複使用位於 `<cacheDir>/benchmark-scores.json` 的 7 天快取。此頁籤沒有重新整理按鈕。請使用 CLI 指令 `ai-i18n-tools suggest-models --refresh` 重新整理快取，然後重新載入頁籤。相同的指令也可以列印或套用該清單。

::: info 外部基準來源
分數是根據外部資料來源計算的：

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench) 依 CC-BY-SA-4.0 授權，
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) 依 CC-BY-4.0 授權，以及
- [models.dev](https://models.dev/) 價格依 MIT 授權。
:::
