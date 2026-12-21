<a id="architecture"></a>
# 架構

<a id="architecture-overview"></a>
## 架構總覽

程式碼庫分為四層。本節用於建立心智模型；需要檔案級別的詳細資訊時，請開啟[原始碼樹](#source-tree)。

<a id="how-a-sync-run-fits-together"></a>
### `sync` 執行如何協同運作

`sync`（以及個別的翻譯指令）依序執行已啟用的功能：

| 步驟 | 指令 | 功能 |
| --- | --- | --- |
| 1 | `extract` → `translate-ui` | 掃描 UI 原始碼 → 更新 `strings.json` → 填寫平面語言環境 JSON (`de.json`，…) |
| 2 | `translate-svg` *(選用)* | 翻譯 `config.svg` 下的 SVG 文字 |
| 3 | `translate-docs` | 翻譯 markdown、MDX、`.astro` 頁面；Docusaurus 目錄 JSON；Nextra `_meta` / 字典 `.ts`；VitePress 主題目錄 |
| 4 | `translate-json` *(選用)* | 翻譯 `json[]` 下的巢狀 JSON 葉節點 |

每個管線都遵循相同的核心迴圈：**提取區段 → 保護語法 → 批次處理 → 快取查詢或 LLM 呼叫 → 寫入輸出**。中間的共用服務 — 設定、預留位置、快取、詞彙表、`LlmClient` — 在[共用基礎設施](#shared-infrastructure)下描述。

<a id="module-map"></a>
### 模組對應

| 層 | 資料夾 | 角色 |
| --- | --- | --- |
| **入口** | `src/cli/` | CLI 指令：`init`、`extract`、`mark-html`、`translate-ui`、`translate-docs`、`translate-json`、`translate-svg`、`sync`、`status`、`dashboard`，… |
| **管線** | `src/extractors/` | 從 JS/TS、HTML 標記、Markdown、JSON、SVG、`.astro` 提取區段 |
| | `src/processors/` | 預留位置保護、批次處理、驗證、連結重寫 |
| **共用** | `src/core/` | 設定、類型、SQLite 快取、提示、輸出路徑、語言環境工具 |
| | `src/api/` | `LlmClient` — 與供應商無關的聊天用戶端 (Vercel AI SDK)，具有模型備援 |
| | `src/glossary/` | 詞彙表載入、術語提示，以及用於提示詞的選用專案情境檔案 |
| | `src/utils/` | 記錄器、雜湊、忽略解析器、顯示寬度表格、`.env` 載入器 |
| **您的應用程式執行階段** | `src/runtime/` | i18next 輔助程式和顯示工具 — 匯出為 `'ai-i18n-tools/runtime'` ([執行階段輔助程式](/zh-Hant/guide/runtime-helpers)) |
| **工具使用者介面** *(內部測試)* | `src/i18n/`、`src/dashboard-app/`、`src/server/` | 本套件的 CLI 和翻譯儀表板的本地化 — 與您的專案內容分開 ([自我本地化](#self-localisation-tool-ui)) |

所有用於程式化用途的內容都從 `src/index.ts` 重新匯出 ([程式化 API](/zh-Hant/reference/programmatic-api))。

<a id="pipeline-summaries"></a>
### 管線摘要

| 管道 | 區段 | 輸入 → 輸出 |
| --- | --- | --- |
| UI 字串 | [UI 字串內部](#ui-strings-internals) | 原始檔案 → `strings.json` → 平面 `{locale}.json` |
| 文件 | [文件內部](#documents-internals) | Markdown / MDX / `.astro` / Docusaurus JSON → `docs[].outputDir` 下的每個地區設定檔案 |
| JSON 捆綁包 | [JSON 內部](#json-internals) | `json[]` 下的巢狀 JSON → 每個地區設定的 JSON 檔案 |
| SVG | [文件內部 — 擷取器](#extractors) | `config.svg` 下的 SVG 檔案 → 翻譯的 SVG 副本 |

---

<a id="ui-strings-internals"></a>
## UI 字串內部結構

| 步驟 | 元件 | 結果 |
| --- | --- | --- |
| 1 | 原始檔案 (JS/TS；選用 `.astro` / `.html`) | 磁碟上的檔案 |
| 2 | `UIStringExtractor` (透過 `ui-string-babel.ts` 的 Babel) | 以 MD5 雜湊鍵控的片段 |
| 3 | `strings.json` | 主要目錄：`{ hash: { source, translated, models?, locations? } }` |
| 4 | `LlmClient.translateUIBatch()` | 原始字串的 JSON 陣列 → 翻譯 (+ 每批次的模型 ID) |
| 5 | `de.json`、`pt-BR.json`、… | 平面對應：原始字串 → 翻譯 (無模型中繼資料) |

<a id="uistringextractor"></a>
### `UIStringExtractor`

`extractUiCallsFromFileContent` 在 `ui-string-babel.ts` 中尋找 `t("literal")` 和 `i18n.t("literal")` 呼叫。JS 和 TS 檔案使用 `@babel/parser` 解析（模組原始碼、TypeScript 和 JSX）。對於 `.astro` 來源（當列於 `ui.uiExtractor.extensions` 中時），相同的函數會解析前置內容和範本 `{expression}` 區塊，並套用相同的 `funcNames` 規則。函數名稱和檔案副檔名可透過 `ui.uiExtractor` 設定（`ui.reactExtractor` 是支援的別名）。`extract` **也會將額外輸入合併到相同的目錄中：** 當 `includePackageDescription` 啟用時（預設），專案的 `package.json` `description`；以及當 `includeUiLanguageEnglishNames` 為 `true` 時，來自捆綁的 ui-languages 主目錄（建立自 `sourceLocale` + `targetLocales`）的每個 `englishName`（已在原始碼中找到的字串保持優先；不讀取 `languagesManifestPath`）。`extract` 也會在 `languagesManifestPath` 重新產生 `ui-languages.json`。片段雜湊是修剪過的原始字串的 **MD5 前 8 個十六進位字元** — 這些成為 `strings.json` 中的鍵。

對於 `.html` / `.htm` 來源 (當列於 `ui.uiExtractor.extensions` 中時)，`extract` 會改為透過 `html-i18n-marks.ts` 路由檔案，後者會掃描 `data-i18n` / `data-i18n-title` / `data-i18n-placeholder` / `data-i18n-alt` / `data-i18n-aria-label` 標記屬性 (可透過 `ui.uiExtractor.htmlI18nAttributes` 配置)。裸標記會從元素本身的 `textContent` 或屬性中取得其原始文字；帶值標記 (`data-i18n="Key"`) 則使用該值。`data-i18n-locale-src` 和 `data-i18n-locale-href` 保留給瀏覽器執行階段，永不提取。相同的模組驅動著 `mark-html` 命令，該命令會自動插入裸標記 (包括 `alt` 和 `aria-label`)，且永不插入地區設定 URL 標記。HTML 檔案永不進入 Babel 處理階段。文件 `outputDir` 下產生的地區設定 HTML 會從此掃描中排除。

純 Astro SSG 網站可以略過 i18next：在建置時載入扁平的 `{locale}.json`，並透過來源文字索引鍵來解析 `t('source text')`。來源語言是 `sourceLocale`，且可以是任何語言 (請參閱 `examples/astro-website/src/i18n/t.ts` 和 [UI 字串 — Astro 網站](/zh-Hant/guide/ui-strings/astro-website))。

純 HTML 應用程式遵循相同的目錄模型，帶有標記屬性而非 `t()` 呼叫 — 請參閱[標記 HTML 以供翻譯](/zh-Hant/guide/ui-strings/plain-html#marking-html-for-translation)。現成的指令碼為 `ai-i18n-tools/html-runtime/i18n.js`。

應成為每個地區設定一個檔案的靜態 HTML 屬於文件管線（`translate-docs` 內的 `HtmlTemplateExtractor`），而非此目錄。請參閱 [HTML 頁面](/zh-Hant/guide/documents/html-pages)。

<a id="stringsjson"></a>
### `strings.json`

主目錄的結構如下：

```json
{
  "a1b2c3d4": {
    "source": "The English string",
    "translated": {
      "de": "Der deutsche Text",
      "pt-BR": "O texto em português"
    },
    "models": {
      "de": "anthropic/claude-3.5-haiku",
      "pt-BR": "openai/gpt-4o"
    },
    "locations": [{ "file": "src/app/page.tsx", "line": 51 }]
  }
}
```

`models`（選用）— 每個語系中，該語系上次成功執行 `translate-ui` 後產生該翻譯的模型（若文字是從翻譯儀表板儲存的則為 `user-edited`）。`locations`（選用）— `extract` 找到該字串的位置（掃描器 + 套件描述行；內建主目錄 `englishName` 字串可省略 `locations`）。

`extract` 會新增索引鍵，並為掃描中仍存在的索引鍵（掃描器字面值、選用描述、選用內建主目錄 `englishName`）保留既有的 `translated` / `models` 資料。`translate-ui` 會填入缺失的 `translated` 項目、更新其翻譯之語系的 `models`，並寫入扁平的語系檔案。

`ui-languages.json` **manifest** — `{ code, label, englishName, direction }` 的 JSON 陣列（BCP-47 `code`、UI `label`、參考 `englishName`、`"ltr"` 或 `"rtl"`）。使用 `generate-ui-languages` 或 `extract` 從 `sourceLocale` + `targetLocales` 與內建主目錄 `data/ui-languages-complete.json` 建置專案檔。

<a id="flat-locale-files"></a>
### 扁平化地區設定檔案

每個目標地區設定都會獲得一個扁平化的 JSON 檔案 (`de.json`) 將來源字串對應到翻譯 (沒有 `models` 欄位)：

```json
{
  "The English string": "Der deutsche Text",
  "Save": "Speichern"
}
```

i18next 會將這些載入為資源套件，並透過來源字串 (預設值即金鑰模型) 來查找翻譯。

<a id="ui-translation-prompts"></a>
### UI 翻譯提示

`buildUIPromptMessages` 建置系統 + 使用者訊息，這些訊息會：

- 識別來源與目標語言（透過 `localeDisplayNames` 或 `ui-languages.json` 的顯示名稱）。
- 當目標地區具有預期的書寫系統時（明確的 BCP-47 腳本，或語言預設值，例如 `hi` → 天城文，`ar` → 阿拉伯文，`ja` → 日文假名/漢字），請在前面加上腳本指令。
- 傳送字串的 JSON 陣列，並要求傳回翻譯的 JSON 陣列。
- 可用時包含詞彙表提示。

`LlmClient.translateUIBatch` 依序嘗試每個模型，在剖析、網路或錯誤指令碼錯誤時回退 (包括針對原生指令碼地區設定的羅馬化/拉丁文回退)。CLI 會根據 `localeModels`、選用的 `uiModels` 和 `translationModels` 為每個目標地區設定建立該清單 (請參閱 [AI 模型](/zh-Hant/guide/ai-models#model-fallback-chain))。

---

<a id="documents-internals"></a>
## 文件內部結構

| 步驟 | 元件 | 結果 |
| --- | --- | --- |
| 1 | Markdown / MDX / JSON / `.astro` 檔案 (`translate-docs`) | 原始檔案 |
| 2 | `MarkdownExtractor` / `JsonExtractor` / `AstroTemplateExtractor` | `segments[]` — 帶有雜湊 + 內容的類型化區段 |
| 3 | `PlaceholderHandler` | 受保護的文字 — HTML、提示、錨點、MDX、URL、行內程式碼、以標記遮罩的強調 |
| 4 | `splitTranslatableIntoBatches` | `batches[]` — 按計數 + 字元限制分組 |
| 5 | `TranslationCache` 查詢 | 快取命中 → 跳過；未命中 → `LlmClient.translateDocumentBatch` |
| 6 | `PlaceholderHandler.restoreAfterTranslation` | 最終文字 — 預留位置已還原 |
| 7 | `resolveDocumentationOutputPath` | 輸出檔案 — Docusaurus 版面配置或平面版面配置 |

<a id="extractors"></a>
### 提取器

所有提取器都會擴充 `BaseExtractor` 並實作 `extract(content, filepath): Segment[]`。

- `MarkdownExtractor` - 將 markdown 分割為具類型的區段：`frontmatter`、`heading`、`paragraph`、`code`、`admonition`。YAML frontmatter 被歸類為**不可翻譯** (`slug`、`id` 和其他路由索引鍵保持穩定)。頂層 `export ...` 區塊 (例如 React 元件定義) 被歸類為不可翻譯的 `other` 區段，與現有的 `import ...` 處理方式並行。以大寫 JSX 標籤開頭的多行區塊 (例如 `<Tabs>` 區塊) 被歸類為可翻譯的段落。不可翻譯的區段 (程式碼區塊、原始 HTML) 會逐字保留。
- `AstroTemplateExtractor` - 針對 `.astro` 行銷頁面進行剖析和取代 (在 `doc-translate.ts` 中透過 `translateAstroFile` 使用 `translate-docs`)。擷取使用者可見的 HTML 文字節點和可翻譯的屬性 (`alt`、`title`、`aria-label`、`placeholder`)，以及範本 `{expression}` 區塊內使用者可見的字串常值。略過 frontmatter TypeScript、`<script>`、`<style>`、受保護的屬性/索引鍵值，以及 `t('…')` 內的常值。當輸出路徑較深時 (例如 `src/pages/de/index.astro`)，重新組合會調整相對匯入。請參閱 [Astro 網站頁面](/zh-Hant/guide/ui-strings/astro-website#pages-parse-and-replace)。
- `JsonExtractor` - 從 Docusaurus JSON 標籤檔案中擷取字串值 (Docusaurus UI 目錄，而非 MDX 主體)。
- `SvgExtractor` - 從 SVG 擷取 `<text>`、`<title>` 和 `<desc>` 內容 (由 `translate-svg` 用於 `config.svg` 下的檔案，而非 `translate-docs`)。
- `html-i18n-marks.ts` - 一個專注的 HTML 標記掃描器，由 `extract` 用於 `.html` / `.htm` 來源，並由 `mark-html` 命令使用。`collectHtmlI18nStrings` / `collectHtmlI18nLocations` 讀取 `data-i18n*` 標記屬性（純標記 → 元素 `textContent` / `title` / `placeholder`；有值標記 → 該值），而 `markHtmlContent` 會將純標記插入到葉面文字 / 標題 / 預留位置元素中（結果相同，尊重 `data-i18n-ignore`，並略過類似程式碼和混合內容的元素）。共用的 `normalizeI18nText` 輔助工具可確保建置時的索引鍵與瀏覽器執行階段的索引鍵相同。

<a id="astro-hybrid-sites-ui--page-html"></a>
### Astro 混合網站 (UI + 頁面 HTML)

純 Astro 應用程式通常在一個設定中同時啟用 **UI 字串**和文件（參考：`examples/astro-website/`）：

| 層 | 機制 | 輸出 |
| --- | --- | --- |
| 範本 HTML | `AstroTemplateExtractor` + `translate-docs` | `docs[].outputDir` 下的每個地區設定 `.astro` |
| Frontmatter / `t('…')` | `ui-string-babel.ts` + `extract` + `translate-ui` | 扁平 `public/locales/{locale}.json` (來源語言字串作為索引鍵；`sourceLocale` 可以是任何語言) |

`sync` 命令會依序執行已啟用的步驟：**提取**，然後是 **翻譯 UI**（當 `features.translateUIStrings` 時）→ 可選的 **翻譯 SVG** → **翻譯文件** → 可選的 **翻譯 JSON**（除非使用 `--no-ui`、`--no-svg`、`--no-docs` 或 `--no-json` 跳過）。初始化模板 `ui-astro-website` 僅搭建 UI 字串；新增 `docs[]` 和 `features.translateDocs` 以用於頁面 HTML。

<a id="heading-anchor-insertion-write-heading-ids-cli"></a>
### 標題錨點插入 (`write-heading-ids` CLI)

`write-heading-ids` 命令是一個 **本機、非 LLM** 的文件 Markdown 預處理器。實作方式：`src/cli/write-heading-ids.ts` 負責協調檔案發現；`src/markdown/write-heading-ids-core.ts` 解析行內容並插入錨點。

它需要一個有效的設定，內含至少一個 **at least one `docs[]` block**。對於每個區塊，它會收集 `contentPaths` 下的 `.md` / `.mdx` 檔案，套用專案的 `.translate-ignore` 規則（概念與文件翻譯相同），並可選擇使用 `--path` / `--file` 限制於子樹狀結構。每個檔案都會透過 `applyHeadingAnchorsToMarkdown` 進行轉換：對於每個位於圍欄程式碼區塊外的 **flat ATX heading**（`# …` 至 `###### …`），任何形式的現有標題 ID 都會被替換為所選樣式。HTML 樣式會在無後綴標題的上一行寫入 `<a id="slug"></a>`；`--slug-style mdx-comment` 會在標題行寫入 `{/* #slug */}`（並移除前面的 HTML 錨點）。Slug 一律取自目前的標題文字。`--remove` 會移除 HTML 錨點、傳統的 `{#id}` 後綴，以及 MDX 註解 ID，而不寫入新的。Slug 演算法符合常見的生態系統 — `github`（預設）、`bitbucket`、`gitlab`、`pymdown`（可選的 Unicode 正規化 / 百分比編碼旗標）、`azure-devops`，以及 `mdx-comment`（github slug + MDX 註解輸出）— 這樣錨點 ID 就能與現有工具保持一致（doctoc、PyMdown、Docusaurus 等）。`--dry-run` 會報告將進行的編輯而不實際寫入。

在來源遍歷之後，同一指令會將這些英文 id 重新定位到各語系現有的翻譯 markdown（`resolveTranslatedOutputPath`）上。翻譯後的標題絕不會重新產生 slug；標題中間的 `{#id}` / `{/* #id */}` 會被移回至所選樣式預期的後綴（或 HTML 錨點）位置。缺少的語系檔案會被略過。

此命令**不會**在 `translate-docs` 或 `sync` 中執行；當您希望在翻譯或發佈前，原始檔案中有穩定的片段 ID 時，請明確執行此命令。

<a id="placeholder-protection"></a>
### 佔位符保護

在翻譯之前，敏感語法會被替換為不透明的 token，以防止 LLM 損壞，按此順序套用（還原是反向的）：

1. **圍欄式程式碼區塊**（三個或更多反引號或波浪號，包括一個較長的圍欄包覆較短的圍欄）- 整個圍欄，包括資訊字串，會被替換為 <code v-pre>{{CDF_N}}</code> 並與其他結構性標記保持順序。這會將 `::: code-group` 或 `::: tip` 等容器內的範例固定在原位。圍欄資訊字串（VitePress 標籤）會保留原始語言。未關閉的開頭標記會保留為文字，以避免後續的容器關閉標記被吞噬。
2. **標題 ID 尾碼**（傳統的 `{#id}` / MDX `{/* #id */}` 位於 ATX 標題末尾）— 會從該行完全剝離，且**不會**傳送給模型。恢復後，它們會被重新釘選到匹配標題的末尾，以便 Docusaurus 仍能識別有效的 ID。標題中間的註解會保留在文字中，並由後續的 MDX / `{#…}` 層處理。遮罩圍欄內的標題不會被剝離。
3. **HTML 標籤和註解**（`<strong>`、`<!-- ... -->` 等）- 來自已知允許清單的小寫 HTML 標籤會被替換為 <code v-pre>{{HTM_N}}</code> 標記。大寫的 JSX 標籤（`<Highlight>`、`<Tabs>`、`</Tab>`）會由 MDX 層（步驟 6）單獨處理。
4. **警示標記**（`:::note`、`:::`）- 只有開頭行的指令前綴會被替換為 <code v-pre>{{ADM_OPEN_N}}</code>；任何同行的標題會留給模型翻譯。恢復時會使用確切的原始文字。
5. **文件錨點** (HTML `<a id="…">`、殘留的標題中 Docusaurus `{#…}`) - 逐字保留。
6. **僅限 MDX 的結構** (`src/processors/mdx-placeholders.ts`):
   - **MDX 註解** (`{/* … */}`，包括非行尾後綴的標題中 `{/* #my-id */}`) 被 <code v-pre>{{MDX_N}}</code> 取代。
   - **大寫的 JSX 標籤** (`<Highlight>`、`<Tabs>`、`<TabItem>`、`<TOCInline />`、`</Highlight>`) - 保留為 <code v-pre>{{MDX_N}}</code>，具有可翻譯的字串屬性 (`label`、`tooltip`、`aria-label`)，在標籤內重寫為 <code v-pre>{{JXA_N}}</code>，除非屬性名稱出現在 `docs[].protectAttributes` 中；`<Tabs values={[ { label: '…' } ]}>` 物件字面值內的 `label:` (可透過 `docs[].protectKeys` 跳過) 以及 `<TabItem value="…">` (當不存在 `label` 屬性時，跳過小寫的 slug 類值) 也會被擷取。作為 `||JXA_N: …||` 行附加到區段，由 `restoreMdx` 合併回來。
   - **MDX 大括號運算式** (`{frontMatter.title}`、<code v-pre>style={{…}}</code>) - 深度感知匹配，被 <code v-pre>{{MDX_N}}</code> 取代。
7. **Markdown URL** (`](url)`、`src="…"`) - 翻譯後從對應表中還原。
8. **行內程式碼範圍** (`` `code` ``) 和**粗體包覆的行內程式碼** (`**`code`**`) - 保留。
9. **Markdown 強調** (選用，為 CJK/RTL 語系自動啟用) - 強調分隔符會被遮罩。

模型傳回後，`translate-docs` 會還原對應表並驗證區段：必須存在相同的雙大括號權杖多重集，結構性權杖 (<code v-pre>{{HTM_N}}</code>、告誡標記、<code v-pre>{{CDF_N}}</code>) 必須保持其有序的子序列 (內容權杖例如 <code v-pre>{{ILC_N}}</code> / <code v-pre>{{URL_N}}</code> / <code v-pre>{{SE}}</code> 可隨字序移動)，還原的 HTML 標籤種類必須與未受保護的來源相符，且任何剩餘的雙大括號識別碼都必須已存在於來源中 (因此自創的權杖會失敗)。文件提示也會要求模型將每個權杖複製一次、保持結構性權杖的順序，且不要自創新的雙大括號包裝器；機械式檢查仍具權威性。

Astro 模板和 MDX JSX 的共享屬性/鍵保護在 `src/processors/expression-attribute-protection.ts` 中實現，並由 `docs[].protectAttributes` 和 `docs[].protectKeys` 按區塊驅動（請參閱 [protectAttributes / protectKeys](/zh-Hant/reference/configuration#protectattributes-protectkeys)）。

<a id="cache-translationcache"></a>
### 快取（`TranslationCache`）

SQLite 資料庫（透過 `node:sqlite`）儲存列，其金鑰為 `(source_hash, locale)`，包含 `translated_text`、`model`、`filepath`、`last_hit_at` 和相關欄位。雜湊是正規化內容（空白字元折疊）的前 16 個十六進位字元的 SHA-256。

每次執行時，區段會依雜湊 × 地區設定進行查詢。只有快取未命中才會傳送至 LLM。翻譯後，針對目前翻譯範圍中未命中的區段列，`last_hit_at` 會重設。文件翻譯期間成功的快取命中會清除該區段的過時 `translation_failures` 列。

`cleanup` 會先執行 `sync --force-update`，然後：

- 移除過時的區段列 (空值 `last_hit_at` / 空檔案路徑)；
- 當解析的來源路徑在磁碟上遺失時，修剪 `file_tracking` 鍵 (例如 `doc-block:…`、`json-block:…`、`svg-files:…` 等)；
- 移除其中繼資料檔案路徑指向遺失檔案的翻譯列；
- 修剪孤立的 `translation_failures` 列；
- 修剪其解析的來源路徑在磁碟上遺失的孤立 `markdown_source_issues` 列；
- 捨棄設定中不存在的地區設定的快取列 (`sourceLocale`、根 `targetLocales`，以及任何每個區塊的 `docs[]` / `json[]` `targetLocales`)；(僅限 SQLite — 使用 `purge-locale` 刪除產生的檔案)。

除非傳遞 `--backup <path>`，否則它不會備份 `cache.db`，這會先將備份寫入該路徑。

計費的模型呼叫（已接受的翻譯與已捨棄的重試）會儲存在 `api_calls` 中。在執行記錄呼叫的命令後，超過七個 UTC 曆日的詳細資料列會彙總至月度 `api_totals`。`usage` 與儀表板的「使用量與成本」檢視會合併這兩個資料表。請參閱[使用量與成本](/zh-Hant/guide/translation-dashboard/usage)。

詞彙表 `Context` 註釋與 `glossary.contextFiles` 會經過指紋識別 (`prompt_context_hash`) 並注入到 UI、文件、JSON、SVG 以及校對提示詞中。變更該指引會使下一次執行時的匹配快取區段與檔案追蹤列失效。儀表板 `user-edited` 快取列會被保留。僅變更非強制列的建議詞彙表翻譯，會保留現有快取，直到 `--force` / `--force-update` 為止。`Force` 列僅會在來源包含該術語且儲存的文字尚未包含強制翻譯時，才會發生快取未命中，且若檔案輸出仍缺少該翻譯，則會拒絕跳過未變更的檔案。請將 `Context` 留空；「內容」註釋仍會重新整理整個地區設定。文件提示詞包含一個詞彙表序言，要求引用的 UI 標籤必須使用目錄用語，並禁止保留英文標籤。引用標籤規則與散文變格規則是分開的：引用標籤保持目錄格式，而句子內部的標題大小寫則可變格。如印地語等原生指令碼地區設定，也要求使用者可見的 UI 標籤必須使用目標指令碼。Markdown 也會拒絕遺漏已引用之兩到五個單字 UI 標籤（目錄鍵或已植入的標籤狀前綴）的翻譯區段。引用是指粗體、行內程式碼、作為標籤的標題，或僅包含該標籤的行。包含該術語的較長標題，僅在翻譯後的標題中仍保留英文片語時才會發出警告。如 `1 day` 這種作為整個行內程式碼表格儲存格的持續時間範例，將維持為提示。句子內部的標題大小寫為提示，因此翻譯可以變格（印地語 `Cursor account` 可能會變成 `कर्सर खाते` 而非字典形式 `कर्सर खाता`）。如 `Sign in` 這樣的單一內容單字標籤將維持為提示。檢查會忽略翻譯中的大小寫，因此即使來源引用了該標籤，句子中的小寫標籤仍會被計算在內。使用相同單字的普通散文可以對其進行變格。已植入的前綴必須是首字母大寫的標籤，其共用翻譯為不含預留位置的短片語；句子詞幹不會被植入。該檢查會重試剩餘已設定的模型，且不會分割區段。每次鎖定標籤重試，以及在快取仍未命中標籤時進行的詞彙表審閱重新翻譯，都會標示出遺失的英文標籤與所需的目錄翻譯。

`translate-docs` 指令也會使用 **檔案追蹤**，因此未變更且已有最新輸出的來源檔案可以完全跳過處理工作。`--check-cache` 會重新開啟每個地區設定，以便重新驗證快取區段；`--force-update` 會針對每個地區設定重新執行檔案處理，同時仍會使用區段快取；`--force` 會清除檔案追蹤，並在 API 翻譯時略過區段快取讀取。當模型嘗試處理的 Markdown 區段未通過 AST 驗證時，`translate-docs` 可以逐步分割該區段並重試較小的部分（`docs[].segmentSplitting.qualityRetrySplit`，預設為開啟）。若發生三次相同的品質錯誤，將會提早結束該模型清單。請參閱 [Documents — cache behaviour and flags](/zh-Hant/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags) 以取得完整的旗標表格。

**批次提示格式：** `translate-docs --prompt-format` 僅為 `LlmClient.translateDocumentBatch` 選擇 XML (`<seg>` / `<t>`) 或 JSON 陣列/物件形狀；提取、佔位符和驗證保持不變。請參閱 [批次提示格式](/zh-Hant/guide/documents/cli-options#batch-prompt-format)。

<a id="output-path-resolution"></a>
### 輸出路徑解析

`resolveDocumentationOutputPath(config, cwd, locale, relPath, kind)` 將相對於來源的路徑對應至輸出路徑：

- `nested` 樣式（預設）：用於 Markdown 的 `{outputDir}/{locale}/{relPath}`。
- `doc-system` 樣式：在 `docsRoot` 下，輸出使用 `{outputDir}/{locale}/[localeSubpath/]{relativeToDocsRoot}`；`docsRoot` 以外的路徑會回溯到巢狀佈局。別名：`docusaurus`（預設 `localeSubpath` = Docusaurus 外掛程式路徑）、`astro-starlight`（預設為空 `localeSubpath`）、`vitepress`（與 `doc-system` 相同，但 `localeSubpath` 為空；保留 BCP-47 資料夾大小寫）。
- `flat` 樣式：`{outputDir}/{stem}.{locale}{extension}`。當 `flatPreserveRelativeDir` 為 `true` 時，來源子目錄會保留在 `outputDir` 下。
- **自訂** `pathTemplate`：任何使用 `{outputDir}`、`{locale}`、`{LOCALE}`、`{relPath}`、`{stem}`、`{basename}`、`{extension}`、`{docsRoot}`、`{relativeToDocsRoot}` 的 Markdown 佈局。
- **自訂** `jsonPathTemplate`：為 JSON 標籤檔案提供獨立的自訂佈局，使用相同的佔位符。
- `linkRewriteDocsRoot` 協助平面連結重寫器在翻譯輸出位於預設專案根目錄以外的位置時計算正確的前置詞。

<a id="flat-link-rewriting"></a>
### 平面連結重寫

當 `docsOutput.style === "flat"` 時，翻譯後的 markdown 檔案會與源檔案並排放置，並帶有語系後綴。頁面之間的相對連結會被改寫，使 `readme.de.md` 中的 `[Guide](./guide.md)` 指向 `guide.de.md`。由 `rewriteRelativeLinks` 控制（扁平樣式且無自訂 `pathTemplate` 時自動啟用）。同一遍次會在 `postProcessing.regexAdjustments` 執行前，為非 markdown 資源 URL 加上按檔案深度的前綴 — 參見[扁平連結改寫器](/zh-Hant/guide/images-and-screenshots/link-rewriting#the-flat-link-rewriter-and-two-step-flow)。

---

<a id="json-internals"></a>
## JSON 內部結構

| 步驟 | 元件 | 結果 |
| --- | --- | --- |
| 1 | `json[].contentPaths` | 檔案已解析（檔案、目錄或 glob） |
| 2 | `NestedJsonExtractor` | 字串葉子由 `keyPolicy` 選取（點路徑 + minimatch） |
| 3 | `PlaceholderHandler` + 批次 + `TranslationCache` | 快取命中 → 跳過；未命中 → `LlmClient.translateDocumentBatch` (共享 SQLite) |
| 4 | `NestedJsonExtractor.reassemble` | 透過 `expandJsonBlockOutputPath(outputPathTemplate)` 輸出檔案 |

- `NestedJsonExtractor` (`src/extractors/nested-json-extractor.ts`) 遍歷任意巢狀 JSON，並為每個可翻譯的字串葉節點發出一個區段。`keyPolicy.mode` (`allowlist`、`denylist` 或 `both`) 使用點符號上的 minimatch 過濾路徑（像 `slug` 這樣的裸名稱匹配最終的鍵區段）。
- 快取檔案追蹤使用 `json-block:{blockIndex}:{projectRelPath}` 在 `file_tracking` 中（與文件和 SVG 相同的 `cacheDir`）。
- **不**適用於 Docusaurus `write-translations` 目錄 (`{ message, description }` 形狀) — 這些使用文件 (`docs[].docusaurusCatalogDir` + `JsonExtractor` 在 `translate-docs` 內部)。
- **不**適用於 `t()` UI 字串 — UI 字串 (`strings.json` + 扁平套件)。
- CLI：`translate-json`；協調在 `src/cli/translate-json-run.ts`。初始化範本：`ui-json-bundles`。

---

<a id="shared-infrastructure"></a>
## 共用基礎結構

<a id="llmclient"></a>
### `LlmClient`

基於 Vercel AI SDK（`ai` + `@ai-sdk/openai-compatible`）建置的提供者無關的聊天用戶端。它會從 `provider` / `providers` 解析作用中的提供者，為該提供者的 `baseUrl` + API 金鑰建置一個 OpenAI 相容的用戶端（`createOpenAICompatible`），並透過 `generateText` 路由所有呼叫。`OpenRouterClient` 保留為已淘汰的別名。主要行為：

- **模型回退**：依序嘗試解析清單中的每個模型；在請求或解析失敗時回退。每個目標語言環境都有其自己的解析鏈：如果已設定，則 `localeModels(locale)` 優先，然後是 `uiModels` (僅限 UI 管線)，然後是 `translationModels`。文件、JSON 和 SVG 翻譯會為每個語言環境建立一個使用非 UI 鏈的用戶端。`bench-models` 命令則為每個已設定的 ID 建立一個單一模型用戶端 (`translationModels`、`uiModels` 和 `localeModels` 的聯集；`translationModels: [id]`，無回退)，以便獨立計時和定價每個模型。
- **請求逾時**：在作用中的提供者上為 `requestTimeout` (秒) 或 `requestTimeoutMs`，否則為設定頂部的相同鍵 (預設 120 秒)，透過 `AbortSignal.timeout` 中止每個請求。當 CLI 為 `check-models` (任何提供者) 載入提供者的模型清單時，相同的值也適用於 `GET /models`。選擇性的預檢篩選器 (用於捨棄未知模型 ID) 僅在作用中的提供者為 OpenRouter 時執行。
- **OpenRouter 額外功能** (僅在 `openrouter` 作用中時)：透過 `provider` 請求欄位和 `HTTP-Referer` / `X-Title` 標頭進行吞吐量路由。每個提供者都會報告權杖使用量。OpenRouter 和 Cheaper Inference 也會傳回已計費的美元金額 (`usage.cost`；Cheaper Inference 回退至 `cheaper_inference.billing.billed_cost_usd`)。當提供者省略該金額時，美元成本會從 `providers.<name>.modelPricing` 計算，然後是提供者範圍的 `pricing` 預設值，然後是 models.dev 的輸入和輸出定價，並儲存在 `api_calls` 列上。提供者報告的成本 (包括 `0`) 絕不會被取代。未知成本保持未設定。定價呼叫僅讀取 `<cacheDir>/benchmark-scores.json` 的 models.dev 片段；它不會下載 languagebench 或 Arena 檔案。
- **偵錯流量日誌**：如果設定了 `debugTrafficFilePath`，則將請求和回應 JSON 附加到檔案 (程式化)。CLI `--debug-failed` 會在 `cacheDir` 下寫入 `FAILED-TRANSLATION` 檔案，其中包含系統/使用者提示、原始助理回覆，以及針對失敗的 UI、文件、JSON 和 SVG 翻譯檢查嘗試的驗證錯誤。提供者 API / 空主體失敗會在控制台列印，而不是傾印僅包含提示的檔案。

`suggest-models` 和儀表板的「模型」分頁不會呼叫 LLM。它們會使用來自 languagebench ChrF 和 LMArena Arena Score 的品質指數，對活躍供應商的聊天目錄進行排名。價格是 3:1 的混合費率，以每百萬個權杖的美元計價（目錄、models.dev，然後是 languagebench）。`--quality` 依指數排序；`--price` 則沿著品質-價格的帕累托前沿移動。它們可以選擇性地取代 `providers.<name>.translationModels`。聚合資料位於 `<cacheDir>/benchmark-scores.json` 中。請參閱 [AI 模型](/zh-Hant/guide/ai-models) 和 [suggest-models](/zh-Hant/reference/cli-commands/models#suggest-models)。

<a id="config-loading"></a>
### 設定載入

`loadI18nConfigFromFile(configPath, cwd)` 管道：

1. 讀取並剖析 `ai-i18n-tools.config.json`（JSON）。
2. `mergeWithDefaults` — 與 `defaultI18nConfigPartial` 深度合併，並將任何 `docs[].sourceFiles` 項目合併至 `contentPaths`。
3. `expandTargetLocalesFileReferenceInRawInput` — 將 `targetLocales` 強制轉換為陣列，並拒絕路徑狀項目（必須為 BCP-47 代碼，而非通往 `ui-languages.json` 的路徑）；在 `mergeWithDefaults` 期間，`languagesManifestPath` 預設為 `{ui.flatOutputDir}/ui-languages.json`。
4. `expandDocumentationTargetLocalesInRawInput` — 對每個 `docs[].targetLocales` 項目執行相同操作。
5. `expandJsonTargetLocalesInRawInput` - 每個 `json[].targetLocales` 條目都相同。
6. `parseI18nConfig` - Zod 驗證 + `validateI18nBusinessRules`。
7. `applyProviderOverrideToRawInput` - 當 `-P` / `--provider` 在 CLI 上傳遞時。
8. `applyEnvOverrides` - 設定時應用 `OPENROUTER_BASE_URL`、`OLLAMA_BASE_URL`、`I18N_SOURCE_LOCALE` 和 `I18N_TARGET_LOCALES`（API 金鑰在 `LlmClient` 內部為每個提供者單獨解析）。
9. `augmentConfigWithUiLanguagesMaster` - 從捆綁的主目錄中附加清單顯示名稱。
10. `assertEffectiveLocalesInUiLanguagesMaster` - 在適用時根據主目錄驗證地區設定代碼。

`init` 會從 `initConfigTemplates` 寫入入門設定檔：`ui-markdown` (UI 字串加上單層 README 區塊)、`docs-markdown` (僅 README 與 Markdown)、`ui-docusaurus`、`ui-starlight`、`ui-vitepress` (VitePress 文件 + `vitepressThemeCatalog`)、`ui-nextra` (Nextra 文件 + `nextraDictionaryPath`)、`ui-astro-website` (純 Astro UI；新增 `docs[]` 以進行 `.astro` 頁面翻譯)、`ui-json-bundles` (僅 JSON `json[]`)、`ui-python`、`ui-python-gettext`、`ui-python-django` 及 `ui-python-flask`。`--with-readme` 會將相同的 README 區塊附加至任何尚未列出 `README.md` 的範本，並開啟 `translateDocs`。請參閱 [UI 字串 — 初始化](/zh-Hant/guide/ui-strings/#step-1-initialise)、[將 i18n 新增至您的 README 與 Markdown 文件](/zh-Hant/guide/add-i18n-to-readme) 及 [Python 應用程式](/zh-Hant/guide/ui-strings/python)。

<a id="logger"></a>
### 記錄器

`Logger` 支援 `debug`、`info`、`warn`、`error` 層級，並帶有 ANSI 顏色輸出。詳細模式（`-v`）啟用 `debug`。當設定了 `logFilePath` 時，記錄行也會寫入該檔案。

<a id="self-localisation-tool-ui"></a>
### 自我本地化 (工具使用者介面)

此工具會將其自己的使用者介面 — CLI 說明、高流量日誌/摘要/錯誤訊息，以及翻譯儀表板 — 與其為您翻譯的內容分開進行本地化。

- **地區解析** (`resolveUiLocale` 在 `src/core/ui-locale.ts` 中)：從 `-L` / `--ui-lang` > `AI_I18N_LANG` > 設定 `uiLanguage` > 主機作業系統地區 (`Intl.DateTimeFormat().resolvedOptions().locale`) 中選取 UI 地區。候選地區會經過標準化，並與隨附的套件集進行精確匹配或尋找最接近的變體 (例如 `pt-PT` → `pt-BR`，`en-US` → `en-GB`)，若無法匹配則回退至來源地區 (`en-GB`)。CLI 會在建立說明文件前（預解析 argv 掃描）以及載入設定後各解析一次，以確保 `uiLanguage` 生效（旗標與環境變數仍具有最高優先權）。
- **執行階段** (`src/i18n/index.ts`)：一個極簡的 `t(source, vars)`，包含 <code v-pre>{{name}}</code> 插值，以英文來源字串為鍵，對應 `src/i18n/locales/<code>.json` 中每個地區的扁平化套件（建置時複製到 `dist/i18n/locales`）。使用 `plurals: true` 的呼叫會從該套件的 `<hash>_<form>` 鍵中選取 CLDR 基數形式，包含來源地區檔案。遺失的鍵或套件會回傳來源文字。純字串保持「鍵即預設值」——不會對其進行雜湊查詢。一則訊息僅能對一個計數進行複數化；若有第二個計數名詞，則為獨立的 `t()` 呼叫，並在日誌或儀表板中合併顯示。
- **儀表板**：伺服器會公開 `GET /api/ui-i18n` 並為已解析的 UI 地區回傳 `{ locale, dir, bundle }`；前端會設定 `<html lang>` / `dir`，透過 `data-i18n*` 屬性在地化靜態標記，並從相同的套件解析複數呼叫。
- **內部使用**：這些套件由 `pnpm i18n:self` (`sync-ui --ui-block src/i18n/strings.json`) 產生，該工具會提取並翻譯 `ai-i18n-tools.config.json` 中的 CLI 與儀表板 `ui` 區塊。目錄鍵來自 `src/cli/` 與 `src/i18n/` 中的 `t()` 呼叫，以及 `src/dashboard-app/index.html` 中儀表板的 `data-i18n*` 標記。

---

<a id="extension-points"></a>
## 擴充點

<a id="custom-function-names-ui-extraction"></a>
### 自訂函式名稱（UI 提取）

透過設定新增非標準翻譯函式名稱：

```json
{
  "ui": {
    "uiExtractor": {
      "funcNames": ["t", "i18n.t", "translate", "i18n.translate"],
      "extensions": [".js", ".jsx", ".ts", ".tsx", ".astro", ".html"],
      "htmlI18nAttributes": ["data-i18n", "data-i18n-title", "data-i18n-placeholder", "data-i18n-alt", "data-i18n-aria-label"]
    }
  }
}
```

（`ui.reactExtractor` 是 `ui.uiExtractor` 的完全支援別名。）

將 `.html` / `.htm` 加入 `extensions` 中，以便在 `extract` 期間掃描 HTML 標記屬性。`ui.uiExtractor.htmlI18nAttributes` 是選用的，預設為 `["data-i18n", "data-i18n-title", "data-i18n-placeholder"]`；`data-i18n` 對應到元素的 `textContent`，而 `data-i18n-<attr>` 對應到該屬性的值（例如 `data-i18n-aria-label`）。

<a id="custom-extractors"></a>
### 自訂提取器

實作套件中的 `ContentExtractor`：

```ts
import { BaseExtractor, type Segment } from 'ai-i18n-tools';

class MyExtractor extends BaseExtractor {
  readonly name = 'my-format';
  canHandle(filepath: string) { return filepath.endsWith('.myext'); }
  extract(content: string, filepath: string): Segment[] { /* … */ }
  reassemble(segments: Segment[], translations: Map<string, string>): string { /* … */ }
}
```

透過擴展從 `'ai-i18n-tools'` 匯出的公共提取器類別來註冊自訂提取器（例如子類別 `MarkdownExtractor`）。CLI 在內部連接內建提取器；不支援深度匯入 `doc-translate.ts`。

<a id="custom-output-paths"></a>
### 自訂輸出路徑

對任何檔案配置使用 `docsOutput.pathTemplate`：

```json
{
  "docs": [
    {
      "docsOutput": {
        "pathTemplate": "{outputDir}/{locale}/{relativeToDocsRoot}"
      }
    }
  ]
}
```

---

<a id="source-tree"></a>
## 原始碼樹

<details>
<summary>完整的 <code>src/</code> 版面配置（檔案級參考）</summary>

```text
src/
├── index.ts                        Public API re-exports
│
├── cli/
│   ├── index.ts                    CLI entry point (commander)
│   ├── extract-strings.ts          `extract` command implementation
│   ├── mark-html.ts                `mark-html` command (insert bare `data-i18n*` markers into HTML)
│   ├── translate-ui-strings.ts     `translate-ui` command implementation
│   ├── doc-translate.ts            `translate-docs` command (documentation files only)
│   ├── translate-json-run.ts       `translate-json` command (`json[]` nested locale bundles)
│   ├── translate-svg.ts            `translate-svg` command (SVG files from `config.svg`)
│   ├── write-heading-ids.ts        `write-heading-ids` command (markdown heading anchors)
│   ├── bench-models.ts             `bench-models` command (per-model translate latency/token/cost benchmark)
│   ├── helpers.ts                  Shared CLI utilities
│   └── file-utils.ts               File collection helpers
│
├── markdown/
│   └── write-heading-ids-core.ts   Slug styles + `<a id="…">` insertion for `write-heading-ids`
│
├── core/
│   ├── types.ts                    Zod schemas + TypeScript types for all config shapes
│   ├── config.ts                   Config loading, merging, validation, init templates
│   ├── cache.ts                    SQLite translation cache (node:sqlite)
│   ├── prompt-builder.ts           LLM prompt construction for docs and UI strings
│   ├── output-paths.ts             Docusaurus / flat output path resolution
│   ├── ui-languages.ts             ui-languages.json loading and locale resolution
│   ├── ui-locale.ts                Resolve the tool's own UI locale (flag/env/config/OS → shipped bundle)
│   ├── locale-utils.ts             BCP-47 normalisation, locale list parsing, script/Han-variant validation
│   └── errors.ts                   Typed error classes
│
├── extractors/
│   ├── base-extractor.ts           Abstract base class for all extractors
│   ├── ui-string-extractor.ts      JS/TS and `.astro` UI scanner (Babel via `ui-string-babel.ts`)
│   ├── ui-string-babel.ts          Babel `t()` discovery (`extractUiCallsFromFileContent`)
│   ├── ui-string-locations.ts      Source locations for extracted UI strings
│   ├── html-i18n-marks.ts          HTML `data-i18n*` marker scanner + `mark-html` annotator
│   ├── classify-segment.ts         Heuristic segment type classification
│   ├── markdown-extractor.ts       Markdown / MDX segment extraction
│   ├── markdown-segment-split.ts   Optional segment splitting for long markdown blocks
│   ├── frontmatter-fields.ts       Selective YAML front matter field translation
│   ├── astro-template-extractor.ts `.astro` parse-and-replace (HTML + template expressions; used by `translate-docs`)
│   ├── json-extractor.ts           Docusaurus catalog JSON extraction (`translate-docs`)
│   ├── nested-json-extractor.ts    Arbitrary nested JSON leaves (`translate-json`, `json[]`)
│   └── svg-extractor.ts            SVG text extraction
│
├── processors/
│   ├── placeholder-handler.ts      Chain: HTML → admonitions → anchors → MDX → URLs → emphasis
│   ├── expression-attribute-protection.ts  Shared protected attribute/key lists (Astro + MDX JSX)
│   ├── url-placeholders.ts         Markdown URL protection/restore
│   ├── admonition-placeholders.ts  Docusaurus admonition protection/restore
│   ├── anchor-placeholders.ts      HTML anchor / heading ID protection/restore
│   ├── html-tag-placeholders.ts    Lowercase HTML tag / comment protection ({{HTM_N}})
│   ├── placeholder-integrity.ts    Pre/post-restore token sequence + tag-kind + invented {{IDENT}} checks
│   ├── mdx-placeholders.ts         MDX comments, JSX tags, brace expressions, JSX attribute extraction
│   ├── batch-processor.ts          Segment → batch grouping (count + char limits)
│   ├── validator.ts                Post-translation structural checks
│   └── flat-link-rewrite.ts        Relative link rewriting for flat output
│
├── api/
│   ├── llm-client.ts               LlmClient: provider-agnostic chat client (AI SDK) with model fallback chain
│   └── provider-models-catalog.ts  Fetch/parse any provider's OpenAI-compatible GET /models catalog
│
├── glossary/
│   ├── glossary.ts                 Glossary loading (CSV + auto-build from strings.json)
│   ├── matcher.ts                  Term hint extraction for prompts
│   └── translation-context.ts      contextFiles loader and guidance fingerprints
│
├── runtime/
│   ├── index.ts                    Runtime re-exports
│   ├── template.ts                 interpolateTemplate, flipUiArrowsForRtl
│   ├── ui-language-display.ts      getUILanguageLabel, getUILanguageLabelNative
│   └── i18next-helpers.ts          RTL detection, i18next setup factories
│
├── i18n/                           Self-localisation runtime for the tool's own UI
│   ├── index.ts                    t(source, vars) + bundle/manifest loaders (keyed by English source string)
│   └── locales/                    Shipped UI bundles (de.json, es.json, …; generated by `pnpm i18n:self`)
│
├── dashboard-app/
│   ├── index.html                  Translation Dashboard static UI (HTML/CSS/JS)
│   ├── app.js
│   └── styles.css
│
├── server/
│   └── translation-dashboard.ts    Express app for Translation Dashboard (cache / strings.json / glossary)
│
└── utils/
    ├── logger.ts                   Leveled logger with ANSI support
    ├── hash.ts                     Segment hash (SHA-256 first 16 hex)
    ├── table.ts                    Display-width aware table rendering (CJK/emoji column alignment)
    ├── load-dotenv.ts              Load `.env` / `.env.local` beside the config when no API key is set
    └── ignore-parser.ts            .translate-ignore file parser
```

</details>
