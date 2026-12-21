<a id="glossary"></a>
# 詞彙表

詞彙表確保了所有翻譯中產品術語的一致性。使用者可以在一種或多種語言中定義術語的翻譯，讓 AI 模型使用這個預先定義的翻譯，而不是自行選擇。它也可以用於在翻譯成其他語言時，保持某些術語（例如產品名稱）不變。

系統會將兩種指引傳送給模型：

- **術語列**於 `glossary.userGlossary` 中（針對文件、JSON 和 SVG，亦包含來自每個 `ui` 區塊的現有 UI 翻譯，且 `uiGlossary` 保持開啟）。僅當該來源術語出現在正在翻譯的文字中時，才會納入該列。
- **專案內容檔案**於 `glossary.contextFiles` 中。完整的專案簡述會注入至每個 UI、文件、JSON、SVG 和校對提示中。該區段位於[下方](#project-context-files)。

<a id="how-the-glossary-works"></a>
## 術語表的運作方式

<a id="where-terms-come-from"></a>
### 術語的來源

| 來源 | 設定 | 使用於 |
| --- | --- | --- |
| UI 目錄 | `ui[].uiGlossary`（布林值，預設為 `true`）— 該區塊的 `stringsJson` | `translate-docs`、`translate-json`、`translate-svg` |
| 使用者 CSV | `glossary.userGlossary` | `translate-ui`、`proofread-ui`、`translate-docs`、`translate-json`、`translate-svg` |

`init` 將 `glossary.userGlossary` 指向 `glossary-user.csv`，且不會建立該檔案。當該檔案遺失時，請執行 `glossary-generate`，並在第一個 `translate-ui` 之前將領域術語放入其中。即使是未更改的字串，第二次翻譯也可能產生不同的措辭。詞彙表正是讓兩次執行結果保持一致的關鍵。

具有 `uiGlossary: true` 的區塊會重複使用已儲存在其 `strings.json` 中的翻譯作為提示，使文件、JSON 和 SVG 與 UI 保持一致。`translate-ui` 和 `proofread-ui` 不會讀取這些目錄 — 它們僅從使用者 CSV 取得提示，因此錯誤的 UI 翻譯不會被回饋為首選術語。對於不應引導其他管線的區塊，請將 `uiGlossary` 設定為 `false`。當多個區塊共用同一個來源術語時，較早的區塊會填入某個語言區域，而較晚的區塊僅新增仍然缺少的語言區域。使用者 CSV 的優先順序高於所有 UI 目錄。若某列的 `locale` 為特定代碼，則會同時取代該語言區域的 `*` 列和 UI 目錄翻譯。若 `locale` 為 `*`，則會將相同的翻譯套用於所有尚未從 UI 目錄取得翻譯的目標語言區域。

精簡的 UI 標籤縮寫（例如結尾帶點的 `Alm.`，或簡短的單一權杖壓縮如 `Size` → `Tam`）仍可用於 UI 翻譯。文件提示會略過它們，因此不會促使模型在 markdown 或 MDX 中產生虛構的 <code v-pre>{{…}}</code> 權杖。

當兩個或多個目錄鍵共用一個多詞前綴，且該前綴尚未是鍵時，它會作為其自身的術語添加。對於每個語言環境，翻譯是這些目錄翻譯的共享開頭，在詞語邊界處截斷，並且僅當該共享開頭至少有四個字元時。當兩個德語字串都以 `Cursor-Modelle` 開頭時，`Cursor Models run out` 和 `Cursor Models at renewal` 可以產生 `Cursor Models`。相同來源的使用者 CSV 列會取代該預設翻譯。

<a id="when-a-term-is-sent"></a>
### 術語傳送的時機

比對不區分大小寫，並在單字邊界（空白或標點符號）停止。系統會優先採用較長的術語，並捨棄重疊的比對結果。當術語與目前批次相符時，提示會收到類似 `"dashboard" → "Tableau"` 的提示。如果該列具有 **Context** 註解，則僅針對該比對結果附加此註解。

**上下文** 是來源語言使用指南（該術語的含義，或如何使用它）。它不是翻譯。更改 **上下文** 備註或任何 `glossary.contextFiles` 內容，會在下次執行時重新整理受影響語言環境的快取翻譯 — 您不需要 `--force`。僅更改非 **強制** 列上偏好的 **翻譯** 會保留現有快取，直到您傳遞 `--force` 或 `--force-update`。一個 **強制** 列（新增、編輯或清除）僅針對其來源包含該術語的區段未命中快取，並且僅當儲存的文字尚未包含強制翻譯時。為了這次精確重新整理，請將該列上的 **上下文** 留空；上下文備註仍然會重新整理整個語言環境。您在儀表板中編輯的列會保持為 `user-edited`。

文件提示前言會配合詞彙表提示並附帶強制用語說明：引用的 UI 標籤必須使用目錄中的譯文，且不得保留英文標籤。引用的標籤是指整個粗體範圍、作為標籤的標題、作為標籤的 Markdown 連結文字、行內程式碼，或是僅包含該標籤的行。提示要求模型保留目錄中的用語及周圍的標記，且僅能更改標籤周圍的標點符號。句子內部的標題大小寫屬於一般散文，因此翻譯時可以進行詞形變化（例如印地語的 `Cursor account` 可能會變成 `कर्सर खाते` 而非字典形式的 `कर्सर खाता`）。該散文規則不適用於引用的標籤。需要原生腳本的地區（例如印地語）也要求模型以該腳本編寫使用者可見的 UI 標籤；拉丁字母僅保留用於預留位置、程式碼、URL、檔案名稱及詞彙表中的品牌名稱。

Markdown 翻譯檢查會針對二至五個字的 UI 標籤進行驗證，前提是來源將其標示為整個粗體或行內程式碼範圍、作為標籤的標題，或位於僅包含該標籤的行上。包含該術語的較長粗體短語僅為提示，因此 `**Ask for target language**` 不需要使用 `Target language` 的目錄形式。包含該術語的較長標題僅在翻譯後的標題中仍保留英文短語時才會發出警告；該標題的釋義僅為提示。如 `1 day` 這種作為整個行內程式碼表格儲存格的持續時間範例仍為提示。單字提示仍可進行詞形變化。非 UI 標籤的使用者 CSV 提示仍為提示。檢查會忽略大小寫並搜尋目錄中的用語作為子字串，因此詞形變化的形式仍可能導致檢查失敗。德語目標語言也接受大寫的目錄拼寫（`Größe` 作為 `GRÖSSE`）。行內程式碼會原樣還原，因此反引號內保留的真實英文 UI 標籤通常需要更改來源標記，而非再次重試模型。系統會嘗試剩餘已設定的模型，直到其中一個保留了目錄用語或模型列表用盡為止，且不會為了標籤缺失而拆分區段。每次鎖定標籤的重試都會列出缺失的英文標籤及所需的目錄譯文。當快取文字仍缺少標籤時，詞彙表審閱重新翻譯也會執行相同的操作。如果這些嘗試僅遺漏該檢查，執行程序將保留錯誤最少的嘗試，寫入文件，並以詞彙表標籤警告快取該區段。當唯一的問題是該警告時，結束代碼仍為 0。

在 `translate-docs` 或 `sync` 啟用文件功能結束時，即使跳過了所有檔案，CLI 也會列印一則專案範圍的詞彙表審閱警告，例如 `114 open segments (1 new this run) · 3 decisions need review`。在 `sync` 上，該警告是每個管線完成後整體摘要的一部分。開放的區段與遺失的標籤會分開計算。目前的報告位於 `cacheDir` 下的 `glossary-review-current.md`。帶有時間戳記的 `glossary-review-*.md` 快照可隨時按需取得。請使用 `glossary-review report`（代理程式使用 `--json`）或儀表板的 **詞彙表審閱** 頁籤來檢閱待辦事項。如果您無法閱讀所有目標語言，請執行 `glossary-review check` 或使用該頁籤上的 **要求模型進行審閱**。已設定的模型會將每個開放的警告分類為誤報、正確警報或不確定，並將 `glossary-review-llm.md` 寫入 `cacheDir` 下，同時列印摘要表格。傳遞 `--model <id>` 以使用單一模型進行審閱，這與儀表板模型選單中的選擇相同。請開啟該 Markdown 報告以查看來源文字、翻譯與原因。`glossary-review check` 會自動確認模型判定為誤報的項目，因此您只需針對正確警報與不確定的案例進行介入。`--no-apply-acks` 則會保留誤報項目為開啟狀態。`--apply-fixes` 僅在通過一般驗證時才會儲存建議的修正。不確定的案例將保持開啟。儀表板的 **要求模型進行審閱** 動作仍會將判斷結果顯示為建議，直到您確認它們為止。此檢查會呼叫模型，並可能產生費用。

確認（acknowledgement）可針對特定文件、地區設定、來源、選定的翻譯及預期術語消除一個誤報。修正（correction）會儲存一個區段的核准用語，並在快取或模型選擇前套用，包括 `--force` 與全新的檢出。上述任一操作皆不會建立 `glossary.labelCheckSkips` 規則。通過的檢查會自動解決。請將不確定的案例保持開啟狀態。

`glossary.labelCheckSkips` 仍然是一個術語、地區設定與選用的檔案萬用字元豁免項目。每個項目都會命名英文 `term`、要跳過的 `locales`（`*` 代表所有地區設定）以及選用的 `files` 萬用字元。該術語仍作為提示。`--recheck-glossary-warnings` 會再次翻譯已標記的區段，並在檢查通過後清除標記。`--force` 會將其與所有其他區段一起重新翻譯，然後套用任何已儲存的修正。當檔案被處理時（`--force-update`），快取的 Markdown 會被重新檢查；若檔案追蹤跳過了某個檔案，則該檔案會保持原樣，直到該檔案中的 **Force** 術語在輸出中缺失、已儲存的檢閱決策需要重新整理輸出，或 `--recheck-glossary-warnings` 開啟了含有已標記區段的檔案為止。只要引用了該標籤，就必須使用與來源不同的目錄翻譯，包括翻譯後的產品名稱。僅在該術語未出現在標題 ID、檔案名稱、URL、程式碼範例中，或未作為普通單字出現時，才使用翻譯與來源相同的 **Force** 列來保留來源拼寫。否則，請使用未強制執行的列與 **Context** 註解；該註解不保證用語正確。

已儲存的決策位於專案設定檔旁邊的 `glossary-review.json` 中。當團隊需要共用確認與修正時，請提交該檔案。來源編輯、移除或移動會導致舊的決策無法套用；請僅在檢閱目前區段後再附加該決策。變更相關的詞彙表術語會暫停對應的修正，保留舊用語以供檢閱，並在下次翻譯時使用新術語。`glossary-review audit` 會掃描目前的來源。`glossary-review prune` 可預覽未使用的決策，並僅在完整掃描後透過 `--yes` 將其刪除。

<a id="force"></a>
### 強制

當 **Force** 為 `true`、`yes` 或 `1` 時，來源術語會在模型讀取前從原始區段中移除，並在之後寫入慣用的翻譯。此替換作業會在遮罩程式碼區塊、標題 ID、HTML、URL、影像路徑及行內程式碼之前執行，因此遮罩會保留已重寫的範圍。`homepage-summary.png` 會變成 `Homepage-summary.png`。此用詞為精確要求，而非建議。同樣適用最長匹配規則。

匹配項目需要在兩側包含空白字元或標點符號。`-` 與 `#` 皆符合條件，因此術語可在網址別名與檔案名稱內進行匹配。匹配時會忽略大小寫，因此強制使用 Homepage 也會重寫「the docs homepage」。若兩側有字母則不匹配（`gethomepage.dev`）。

請勿強制使用出現在標題 ID、檔案名稱、URL、程式碼區塊範例或作為一般單字的術語。請使用未強制執行的列加上 **Context** 註解，並說明該註解無法保證最終用詞。單字提示仍可能進行詞形變化。當模型應優先採用該翻譯但仍可進行詞形變化時，請將 **Force** 留空（或設為 `false`）。在 **Force** 列上，若要進行窄範圍重新整理，請將 **Context** 留空。**Context** 註解會重新整理該地區設定中所有已快取的區段。

<a id="generate-a-glossary"></a>
## 產生術語表

`glossary-generate` 會寫入帶有標準標頭的空白 CSV。它會使用設定中的 `glossary.userGlossary`，或在未設定該金鑰時使用 `glossary-user.csv`。它會拒絕覆寫已存在的檔案（結束 **1**）。

```bash
ai-i18n-tools glossary-generate
# or: ai-i18n-tools glossary-generate -o i18n/glossary.csv
```

將設定指向該檔案：

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv"
  }
}
```

您也可以直接從儀表板建立 CSV 術語表檔案。在 [術語表](/zh-Hant/guide/translation-dashboard/glossary) 索引標籤上首次執行 **新增** 動作時，如果已指定 `glossary.userGlossary` 且檔案尚不存在，系統便會建立該檔案。當 `glossary.autoAddUserEditedToGlossary` 為 `true`（預設值）時，在儀表板中修正 UI 字串，即可在下次執行 `translate-ui` 時將該變更新增至 CSV。儀表板也可作為 CSV 術語表的編輯器，讓您在 UI 中新增、編輯或篩選列。

<a id="csv-columns"></a>
## CSV 欄位

標頭列：

```text
Original language string,locale,Translation,Force,Context
```

接受使用 `en` 或 `English` 來代替 `Original language string`。接受使用 `Notes` 來代替 `Context`。若要將 **Force** 或 **Context** 新增至現有檔案，請先將這些欄位新增至標頭。較長的列將會被拒絕。

| 欄位 | 意義 |
| --- | --- |
| **原始語言字串** | 來源語言區域中的來源術語或片語 |
| **語言區域** | 目標語言區域代碼，或適用於所有目標的 `*` |
| **翻譯** | 首選翻譯 |
| **強制** | 設為 `true`、`yes` 或 `1` 以強制使用此措辭；否則僅作為提示 |
| **上下文** | 選用的來源語言說明。僅在此術語相符時傳送 |

<a id="examples"></a>
## 範例

每個語言區域一個產品術語、一個強制的德文標籤，以及一個解釋模型可能會照字面理解的詞語的法文資料列：

```csv
"Original language string","locale","Translation","Force","Context"
"dashboard","*","Tableau","false","The analytics home, not a vehicle panel"
"Save","de","Speichern","true",""
"workspace","fr","espace de travail","false","A user's project container, not an office"
```

結合專案簡報：

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"],
    "contextMaxChars": 12000
  }
}
```

欄位參考：[`glossary` in Configuration](/zh-Hant/reference/configuration#glossary)。指令參考：[`glossary-generate`](/zh-Hant/reference/cli-commands/tools#glossary-generate) 與 [`glossary-review`](/zh-Hant/reference/cli-commands/tools#glossary-review)。

<a id="project-context-files"></a>
## 專案上下文檔案

`glossary.contextFiles` 用於不屬於單一 CSV 列的產品級指南：產品是什麼、目標對象是誰、語氣，以及容易誤譯的術語。將設定指向一個或多個相對於 cwd 的 `.md` / `.txt` 檔案；它們會按列出順序串接，並注入到每個 UI、文件、JSON、SVG 和校對提示中。

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"]
  }
}
```

以**來源語言**撰寫簡介，長度應遠低於 `glossary.contextMaxChars`（預設為 `12000`），並將其儲存在 `docs[].contentPaths` 之外，除非您也希望翻譯該檔案。請參閱[設定中的 `glossary`](/zh-Hant/reference/configuration#glossary)。

<a id="generate-a-context-file-with-an-ai-agent"></a>
### 使用 AI 代理程式產生上下文檔案

要求代理（Cursor、Claude Code、Copilot 等）讀取儲存庫並撰寫簡介。貼上類似以下的提示：

```text
Create a translation-context Markdown file for this repository at i18n/product-context.md.

This file is injected verbatim into every ai-i18n-tools translation prompt (UI strings, docs, JSON, SVG, proofread). It must stay in the source language of the project (do not translate it). Translators already receive a glossary of preferred term mappings; this file should explain meaning, audience, and register — not duplicate every glossary row.

Requirements:
- Concise: aim for 1–4 KB, hard limit 8000 characters. No full manuals, README dumps, or changelog history.
- Source-language only. Short headings, bullet lists, and a few example sentences are enough.
- No secrets, API keys, credentials, personal data, internal URLs, or unpublished commercial figures.
- Do not invent product facts. If something is unclear, omit it or mark it as unknown.
- Do not put this file under a path that is also listed in docs[].contentPaths.

Cover, in this order:
1. Product in one paragraph: what it is, who uses it, and the default tone (formal / informal / technical).
2. Domain and disambiguation: terms that look ordinary in English but have a product-specific meaning (for example “dashboard” as an analytics home, not a vehicle panel).
3. Features or areas that change register (billing vs. onboarding vs. admin).
4. Things translators must preserve exactly: brand names, CLI flags, config keys, code identifiers, placeholder tokens.
5. Locale notes only when they affect meaning for every target (for example “use formal you”). Do not list per-locale translations here.

Write only the Markdown file. Afterward, remind me to add it to glossary.contextFiles in ai-i18n-tools.config.json if it is not already listed.
```

在下一次 `sync` / `translate-*` 執行前檢視該檔案。變更該檔案會使該次執行中每個語言地區的快取翻譯失效，因此一旦品質良好，請保持簡介穩定。
