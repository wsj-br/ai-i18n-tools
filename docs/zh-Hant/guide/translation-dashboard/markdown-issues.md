<a id="markdown-issues-static-checks"></a>
# Markdown 問題（靜態檢查）

**Markdown 問題** 頁籤會列出 `markdown_source_issues` SQLite 資料表中的資料列。每一列都是一項 **預先翻譯** 的發現結果：例如在 `translate-docs` 用於遮罩的相同 CommonMark 風格規則下，無法配對成強調或刪除線的分隔符號序列；以反引號開啟但未關閉的行內程式碼區塊；或是當 `**` / `__` 包裹 `[text](url)` 連結時出現的 `STRONG_OUTSIDE_LINK`（請將 `**` 放入 `[]` 中，格式為 `[**text**](url)`）。

這與「**失敗**」**不同**，「失敗」記錄了每個地區設定的模型輸出和翻譯後驗證問題（`AST mismatch`、佔位符洩漏等）。

<a id="when-to-use-it"></a>
## 何時使用

當您想在花費權杖之前修復**原始 Markdown** 時，請使用此分頁 — 特別是當品質檢查在「[失敗](/zh-Hant/guide/translation-dashboard/failures)」分頁中持續因結構問題而失敗時。

<a id="how-to-use-the-tab"></a>
## 如何使用此分頁

1. 閱讀 **摘要** 條列 — 總問題列數以及每個問題代碼的計數。
2. 使用標示為 **篩選器** 的卡片：檔案路徑（針對快取鍵進行部分比對，包含 `doc-block:{index}:` 前綴）、**問題代碼**、排序或 **來源雜湊**，然後按下 **套用**、**Enter** 或 **清除**。
3. 依 **檔案路徑 + 行號**（預設）或 **最新掃描時間** 進行排序。
4. 🔗 連結按鈕會將檔案/行號提示記錄到執行 `ai-i18n-tools dashboard` 的終端機中。

修復原始檔案，然後重新執行翻譯。

<a id="refreshing-rows"></a>
## 重新整理行

| 命令 / 事件 | 效果 |
| --- | --- |
| `ai-i18n-tools check-markdown` | 重新掃描已配置的文件；可選的 `-p` / `--path` 範圍、`--no-cache`、`--json` |
| `translate-docs` (預設) | 當 `docs[].warnMarkdownSourceIssues` 不是 `false` 時，重新掃描並替換每個 markdown 檔案的行 |
| 刪除某個檔案路徑的所有翻譯 | 移除該檔案路徑的 markdown 問題行（與失敗的清理方式相同） |
| `cleanup` | 清除整個 `markdown_source_issues` 表格，然後執行 `sync --force-update` 以重新填充行 |

<a id="common-issue-codes"></a>
## 常見問題代碼

| 代碼 | 意義 |
| --- | --- |
| 未配對的強調 / 刪除線 | 在 CommonMark 規則下從未關閉的分隔符號執行 |
| 未關閉的內嵌程式碼 | 反引號範圍已開啟但未關閉 |
| `STRONG_OUTSIDE_LINK` | 粗體標記包裹了 Markdown 連結 — 請將 `**` 放入 `[]` 中，格式為 `[**text**](url)` |

另請參閱[複雜的 Markdown 和失敗的品質檢查](/zh-Hant/guide/documents/#complex-markdown-and-failed-quality-checks)。
