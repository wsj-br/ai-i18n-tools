<a id="translation-dashboard"></a>
# 翻譯儀表板

翻譯儀表板是一個本地網路使用者介面，用於檢查和編輯專案的翻譯資料。它從三個儲存區讀取：

- SQLite 快取 (`cacheDir`) — 文件區段翻譯、失敗記錄、Markdown 問題掃描、計費的 API 呼叫使用量
- `strings.json` — UI 字串目錄 (純字串和複數群組)
- **使用者詞彙表 CSV** (`glossary.userGlossary`) — 適用於 `translate-ui` 和 `proofread-ui` 的術語提示

在翻譯執行後使用它來尋找問題、覆寫錯誤輸出或檢閱快取覆蓋率 — 無需手動深入研究 SQLite 或 JSON。

<a id="start-the-dashboard"></a>
## 啟動儀表板

```bash
ai-i18n-tools dashboard
# Optional: choose port, do not auto-open browser
# ai-i18n-tools dashboard -p 8765 --no-open
```

預設的監聽連接埠為 **8675**。如果該連接埠不可用，伺服器會嘗試下一個連接埠（最多嘗試 1000 次），並記錄它所選擇的連接埠。`dash` 是一個等效的別名。已棄用的別名 `editor` 仍然有效，但會印出警告 — 請改用 `dashboard` 或 `dash`。

儀表板 UI 使用與 CLI 相同的地區解析方式：`-L` / `--ui-lang` → `AI_I18N_LANG` → 設定 `uiLanguage` → 作業系統地區。請參閱[工具 UI 語言](/zh-Hant/guide/tool-ui-language)。

標題和瀏覽器分頁標題會在儀表板名稱後顯示專案資料夾，例如 `ai-i18n-tools - Translation Dashboard - /path/to/project`。

![翻譯儀表板，其中顯示「統計資料」分頁](/translation-dashboard.png)

<a id="which-tab-should-i-use"></a>
## 我應該使用哪個分頁？

| 我想… | 分頁 | 指南 |
| --- | --- | --- |
| 修正翻譯失敗的文件區段 | **失敗** | [失敗](/zh-Hant/guide/translation-dashboard/failures) |
| 在翻譯前修正來源 Markdown | **Markdown 問題** | [Markdown 問題](/zh-Hant/guide/translation-dashboard/markdown-issues) |
| 覆寫快取的文件翻譯 | **文件** | [文件快取](/zh-Hant/guide/translation-dashboard/documentation-cache) |
| 修正 UI 標籤 | **UI 字串** | [UI 字串與複數](/zh-Hant/guide/translation-dashboard/ui-strings) |
| 修正複數形式 (`one`、`other`、…) | **UI 複數** | [UI 字串與複數](/zh-Hant/guide/translation-dashboard/ui-strings) |
| 鎖定 UI 翻譯的術語 | **詞彙表** | [詞彙表](/zh-Hant/guide/translation-dashboard/glossary) |
| 檢閱鎖定的 UI-label 警告 | **詞彙表檢閱** | [詞彙表檢閱](/zh-Hant/guide/translation-dashboard/glossary-review) |
| 查看快取覆蓋率和模型使用情況 | **統計資料** | [統計資料](/zh-Hant/guide/translation-dashboard/statistics) |
| 查看 API 呼叫權杖與費用 | **用量與費用** | [用量與費用](/zh-Hant/guide/translation-dashboard/usage) |
| 選擇翻譯模型 | **模型** | [模型](/zh-Hant/guide/translation-dashboard/models) |

<a id="after-you-edit"></a>
## 編輯後

| 您編輯了… | 然後執行… | 避免… |
| --- | --- | --- |
| 文件快取列 | `sync --force-update` 或 `translate-docs --force-update` | — |
| UI 字串或複數 | 純 `sync` 或 `translate-ui` | `--force` (覆寫 `user-edited` 列) |
| 詞彙表列 | 下一個 `translate-ui` 或 `proofread-ui` | — |
| 詞彙表檢閱確認或修正 | `sync` 或 `translate-docs` 以在修正後重新整理文件 | 在修正生效時編輯文件快取列 |

**文件（SQLite 快取）** — 手動編輯會在快取中標記為模型 `user-edited`。未通過地區書寫系統檢查的編輯（例如 `hi` 的羅馬化印地語）會顯示警告；確認後仍會儲存該文字。對未變更的來源重新執行 `translate-docs` 或 `sync` 將會重複使用快取的翻譯（不會呼叫 LLM）。執行 `sync --force-update` 或 `translate-docs --force-update` 可從快取重新整理磁碟上的 Markdown。使用 `--check-cache` 可在不重寫每個檔案的情況下重新驗證每個地區（包含已確認的錯誤指令碼編輯）。僅在您想要繞過快取並從 LLM 重新翻譯（覆寫手動修正）時才使用 `--force`。

**UI 字串 (`strings.json`)** — 手動編輯在 `models[locale]` 中會標記為 `user-edited`。重新執行 `translate-ui` 或 `sync` 會跳過已翻譯的條目。在 UI 命令上使用 `--force` 以重新翻譯並覆寫手動修正。

<a id="tips"></a>
## 提示

- **記錄連結按鈕**（表格列中的 🔗）會將 file:line 提示列印至執行 `ai-i18n-tools dashboard` 的 **終端機** — 這對於從瀏覽器跳轉至編輯器非常有用。如果您使用的是衍生自 VS Code 的 IDE（例如 Cursor、Antigravity 等），您可以 `CTRL` 點擊終端機視窗中的 file:line 連結，以在指定行開啟檔案。
- **關閉**（位於分頁列右上角）可正常關閉儀表板伺服器。當有較新版本可用時，旁邊的灰色通知會連結至 GitHub 發行頁面；執行 `ai-i18n-tools upgrade` 即可安裝。頁尾會顯示已安裝的版本。請參閱 [更新檢查](/zh-Hant/reference/environment-variables#update-check)。
- 如果伺服器在瀏覽器分頁仍開啟時停止，會出現覆蓋層。重新啟動 `ai-i18n-tools dashboard` 以重新連線，或者如果您已完成儀表板的操作，請關閉視窗。
