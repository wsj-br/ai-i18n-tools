<a id="cli--dashboard--glossary"></a>
# CLI — 儀表板與詞彙表

<a id="dashboard"></a>
### `dashboard`

**概要：** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

啟動翻譯儀表板（用於快取片段、`strings.json`、詞彙表、詞彙表審閱、失敗記錄、統計資料、使用量與模型建議的本機網頁使用者介面）。預設連接埠為 **8675**（若該連接埠無法使用，將會重試下一個連接埠）。使用 `--no-open` 時，不會自動開啟預設瀏覽器。`dash` 是對等的別名。已棄用的別名 `editor` 仍然有效，但會顯示警告訊息。儀表板標頭與瀏覽器分頁標題會在儀表板名稱後方附加專案資料夾名稱。

若目前啟用的提供者需要 API 金鑰但該金鑰缺失，指令會列印出所需的環境變數名稱，並在啟動伺服器前以狀態 **1** 結束。不需要金鑰的提供者（例如 Ollama）則可以在沒有金鑰的情況下啟動。

**主要選項：** `-p` / `--port`, `--no-open`

**另請參閱：** [翻譯儀表板](/zh-Hant/guide/translation-dashboard/)

---

<a id="glossary-generate"></a>
### `glossary-generate`

**概要：** `ai-i18n-tools glossary-generate [-o <path>]`

寫入一個空的 `glossary-user.csv` 範本。拒絕覆寫現有檔案（結束代碼 **1**）。

**主要選項：** `-o` / `--output`

`-o`：覆寫輸出路徑（預設：來自設定的 `glossary.userGlossary`，或 `glossary-user.csv`）。

**另請參閱：**[詞彙表](/zh-Hant/guide/glossary)，[儀表板詞彙表](/zh-Hant/guide/translation-dashboard/glossary)

---

<a id="glossary-review"></a>
### `glossary-review`

**概要：** `ai-i18n-tools glossary-review <report|check|ack|fix|undo|attach|audit|prune>`

檢查並維護已鎖定的 UI-label 警告。`report`、`ack`、`fix`、`undo`、`attach`、`audit` 以及 `prune` 不會呼叫模型。`report` 會在 `cacheDir` 下寫入 `glossary-review-current.md`，並預設列印 Markdown。`--json` 會為代理程式列印相同的快照。`--locale`、`--path` 以及 `--status` 會篩選報告。`--snapshot` 同時也會寫入一個帶有時間戳記的 Markdown 檔案。`--dry-run` 僅進行列印，不會寫入報告或決策。

`check` 會要求已設定的模型將每個開啟的警告分類為誤報、真報或不確定。它會在 `cacheDir` 下寫入 `glossary-review-llm.md` 並列印一份摘要表格。開啟該 Markdown 報告以查看原始文字、翻譯、原因以及建議的修正。`--locale` 和 `--path` 可限制檢查範圍。`--model` 僅使用該模型進行審查，這與儀表板中的「詞彙表審查模型」選單相符。若沒有 `--model`，檢查將使用已設定的 `translationModels` 後備鏈。`--dry-run` 會計算開啟的警告數量，而不會呼叫模型。`--json` 會列印判定結果。`check` 會自動確認模型所判定的誤報。`--no-apply-acks` 則會將這些誤報保持為開啟狀態。`--apply-fixes` 僅在建議的修正通過一般驗證時才會儲存。真報和不確定的案例將保持開啟。此呼叫可能會產生費用。

`ack <ids...>` 用於確認開啟的問題。`fix <id> --text <translation>` 可為單一片段儲存已驗證的修正。`undo <ids...>` 可移除已儲存的決策。`attach <id> --path <path> --source-hash <hash>` 可將已儲存的決策附加至已審閱的來源片段。`audit` 可掃描目前的來源。`prune` 可預覽未使用的決策，並僅在完整掃描後搭配 `--yes` 進行刪除。

`--revision` 用於拒絕過時的 `glossary-review.json`。`--dry-run` 可驗證決策而不進行寫入。`--recheck-glossary-warnings` 仍作為翻譯旗標，並可呼叫模型。

**參閱：** [詞彙表](/zh-Hant/guide/glossary)、[詞彙表審閱](/zh-Hant/guide/translation-dashboard/glossary-review)
