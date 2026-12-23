<a id="documents"></a>
# 文件

`translate-docs` 的參考文件，此為處理 `docs[]` 設定區塊中所列 Markdown、MDX、`.astro` 及純 HTML 頁面的管線。每個區塊的 `contentPaths` 欄位會列出要翻譯的檔案或資料夾。這些檔案是以 `sourceLocale` 編寫，可以是任何語言。範例中的英文僅為示例。首次為網站新增語言嗎？請從 [為網站或文件網站新增 i18n](/zh-Hant/guide/add-i18n-to-website) 開始。儲存庫 README 和其他 Markdown 檔案，通常位於應用程式旁：[為您的 README 和 Markdown 文件新增 i18n](/zh-Hant/guide/add-i18n-to-readme)。純 HTML 頁面（每個語系一個檔案）的說明請見 [HTML 頁面](/zh-Hant/guide/documents/html-pages)。

框架外殼字串（導覽列、側邊欄、主題）會在同一次執行中翻譯，而非透過獨立的管線。下表中的框架指南說明了各框架的作法：Docusaurus 使用 `docusaurusCatalogDir`、VitePress 使用 `docsOutput.vitepressThemeCatalog`、Nextra 使用 `docs[].nextraDictionaryPath`，而 Fumadocs 使用 `docsOutput.fumadocsUiCatalog`。Nextra `_meta.ts` 和 Fumadocs `meta.json` 的側邊欄標籤會自動收集。Astro Starlight 隨附許多語系的內建 UI 字串，而可選的覆寫可以在 `docs[]` 區塊上使用 `jsonPathTemplate`。

對於嵌入在 Markdown 中的 PNG 和其他點陣圖影像，請參閱[影像與螢幕截圖](/zh-Hant/guide/images-and-screenshots/)。`translate-docs` 僅翻譯替代文字；它不複製點陣圖檔案。

若要在 README 或文件中加入選用的 **語言切換器** 區塊，請將 `docsOutput.style` 設定為 `"flat"` — 請參閱[語言切換器](/zh-Hant/guide/documents/language-switcher)。

[SVG](/zh-Hant/guide/svg-translation/) 檔案會在啟用 `features.translateSVG` 時透過 [`translate-svg`](/zh-Hant/reference/cli-commands/content#translate-svg) 翻譯 — 而非透過 `docs[]` / `contentPaths`。

與文件框架的殼層/主題字串無關的任意巢狀 UI JSON 套件應屬於 [JSON](/zh-Hant/guide/json) 管線，而非 `docs[]`。

每個 UI 區塊預設會將其 `strings.json` 作為文件的術語表提示（`uiGlossary`，預設為 `true`）。當區段中出現相符的術語時，`translate-docs` 會將這些翻譯重複用作 LLM 提示詞中的提示。對於不應納入文件提示詞的目錄，請將 `uiGlossary` 設定為 `false`。選用的 `glossary.userGlossary` 可新增產品術語的 CSV 覆寫（與 `translate-ui` 和 `proofread-ui` 共用）。為適應窄欄位而使用的精簡 UI 標籤縮寫（例如 `Size` → `Tam`）仍可用於 UI 翻譯，但會從文件術語表提示中省略。使用 `glossary-generate` 產生初始 CSV，在翻譯儀表板的 [術語表](/zh-Hant/guide/translation-dashboard/glossary) 索引標籤中編輯列，或參閱 [設定 — `glossary`](/zh-Hant/reference/configuration#glossary) 與 [術語表](/zh-Hant/guide/glossary)。

<a id="per-locale-model-overrides"></a>
### 每個地區模型覆蓋

`translate-docs` 和 `sync` 的 docs 步驟會**依目標語系**解析模型：若有設定，會先使用 `localeModels(locale)`，接著是供應商的全域 `translationModels` 鏈。當特定語言需要的模型與您的預設備援清單不同時，請使用此功能——例如，當全域鏈結難以處理葡萄牙文時，為 `pt-BR` 文件偏好使用 Gemini。請參閱 [AI 模型](/zh-Hant/guide/ai-models#model-fallback-chain) 和 [設定 - `localeModels`](/zh-Hant/reference/configuration#provider-and-providers)。

<a id="which-guide-to-read"></a>
## 閱讀哪份指南

| 您的設定 | 從此開始 |
| --- | --- |
| Docusaurus 網站 | `init -t ui-docusaurus`、`docsOutput.style = "docusaurus"` - [Docusaurus](/zh-Hant/guide/integrations/docusaurus) |
| VitePress 網站 | `init -t ui-vitepress` + `vitepressThemeCatalog` 用於主題 - [VitePress](/zh-Hant/guide/integrations/vitepress) |
| Nextra 網站 | `init -t ui-nextra` + `nextraDictionaryPath` 用於字典（側邊欄 `_meta.ts` 為自動） - [Nextra](/zh-Hant/guide/integrations/nextra) |
| Fumadocs 網站 | `init -t ui-fumadocs` + `fumadocsUiCatalog` 用於 UI（側邊欄 `meta.json` 為自動） - [Fumadocs](/zh-Hant/guide/integrations/fumadocs) |
| Astro Starlight | `init -t ui-starlight` - [Astro Starlight](/zh-Hant/guide/integrations/astro#astro-starlight) |
| 純 HTML 頁面 | `init -t docs-plain-html` - [HTML 頁面](/zh-Hant/guide/documents/html-pages) |
| 扁平文件（README、變更記錄等） | [為您的 README 和 Markdown 文件新增 i18n](/zh-Hant/guide/add-i18n-to-readme) — `init -t docs-markdown` 或 `--with-readme`。版面配置：[輸出版面配置](/zh-Hant/guide/documents/output-layouts)、[語言切換器](/zh-Hant/guide/documents/language-switcher) |
| 翻譯檔案的存放位置 | [輸出佈局](/zh-Hant/guide/documents/output-layouts) |
| 跨頁面 `#anchor` 連結 | [錨點連結](/zh-Hant/guide/documents/anchor-links) |
| 連結和資產 URL 重寫 (`regexAdjustments`) | [連結重寫](/zh-Hant/guide/documents/link-rewriting) |
| 文件中的螢幕截圖 | [影像與螢幕截圖](/zh-Hant/guide/images-and-screenshots/) |
| 產品術語與 UI/文件一致性 | [設定 — `glossary`](/zh-Hant/reference/configuration#glossary)、[術語庫](/zh-Hant/guide/glossary) |
| `translate-docs` 旗標和快取 | [CLI 選項](/zh-Hant/guide/documents/cli-options) |

<a id="step-1-initialise-for-documentation"></a>
## 步驟 1：初始化文件

```bash
ai-i18n-tools init -t ui-docusaurus -P openai
```

適用於 Astro Starlight 文件網站：

```bash
ai-i18n-tools init -t ui-starlight -P cheaperinference
```

對於 VitePress 文件網站：

```bash
ai-i18n-tools init -t ui-vitepress -P anthropic
```

為導覽/側邊欄/頁尾字串設定 `docsOutput.vitepressThemeCatalog` — 請參閱[VitePress 整合](/zh-Hant/guide/integrations/vitepress)。

對於 Nextra 文件網站：

```bash
ai-i18n-tools init -t ui-nextra -P gemini
```

為主題字典字串設定 `docs[].nextraDictionaryPath` — 請參閱[Nextra 整合](/zh-Hant/guide/integrations/nextra)。側邊欄 `_meta.ts` 標籤會自動收集。

對於 Fumadocs 文件網站：

```bash
ai-i18n-tools init -t ui-fumadocs -P groq
```

為 UI 覆寫設定 `docsOutput.fumadocsUiCatalog` — 請參閱[Fumadocs 整合](/zh-Hant/guide/integrations/fumadocs)。側邊欄 `meta.json` 標籤會自動收集。

適用於純 Astro 網站 UI（無 Starlight）：

```bash
ai-i18n-tools init -t ui-astro-website -P ollama
```

該範本僅啟用 UI 擷取。若要翻譯頁面 HTML，也請設定 `features.translateDocs` 並新增一個 `docs[]` 區塊（請參閱 [Astro 網站頁面 (剖析並取代)](/zh-Hant/guide/ui-strings/astro-website#pages-parse-and-replace))。[`examples/astro-website`](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/astro-website/) 設定會同時顯示這兩個管線。

編輯產生的 `ai-i18n-tools.config.json`：

- `provider` 和 `providers` — `init -P <provider>` 會建立該預設的鷹架；在 `translate-docs` 或 `sync` 之前設定其 API 金鑰 (Ollama 不需要金鑰)。請參閱 [供應商與 API 金鑰](/zh-Hant/guide/quick-start#provider-and-api-key)、[LLM 供應商](/zh-Hant/guide/providers-and-models) 和 [AI 模型](/zh-Hant/guide/ai-models)。
- `sourceLocale` - 來源語言 (必須與 `docusaurus.config.js` 中的 `defaultLocale` 相符)。
- `targetLocales` - BCP-47 語區代碼的陣列 (例如 `["de", "fr", "es"]`)。
- `cacheDir` - 所有管線共用的 SQLite 快取目錄 (也是 `--write-logs` 的預設記錄目錄)。
- `docs` - 文件區塊陣列。每個區塊包含可選的 `description`、`contentPaths`（字串或陣列；檔案、目錄或萬用字元模式）、`outputDir`、可選的 `docusaurusCatalogDir`、`docsOutput`、可選的 `segmentSplitting`、`translateFrontmatterFields`、`protectAttributes`、`protectKeys`、`targetLocales`、`addFrontmatter` 等。
- `docs[].description` - 給維護者的可選簡短備註。設定後，會顯示在 `translate-docs` 標題與 `status` 區塊標頭中。
- `docs[].contentPaths` - markdown/MDX/`.astro` 來源（以及 Docusaurus shell JSON 的可選 `docusaurusCatalogDir`）。
- `docs[].outputDir` - 該區塊的翻譯輸出根目錄。
- `docs[].docsOutput.style` - `"nested"`（預設）、`"flat"`、`"doc-system"`，或別名 `"docusaurus"` / `"astro-starlight"` / `"vitepress"` / `"nextra"` / `"fumadocs"`（請參閱 [輸出配置](/zh-Hant/guide/documents/output-layouts)）。
- `ui[].uiGlossary` - 當為 `true`（預設值）時，該區塊的 `strings.json` 會提供文件區段的術語提示（請參閱 [設定 — `ui`](/zh-Hant/reference/configuration#ui)）。
- `glossary.userGlossary` - 用於固定產品術語翻譯的選用 CSV；亦由 UI 管線使用，並可在 [術語表](/zh-Hant/guide/translation-dashboard/glossary) 儀表板索引標籤中編輯。

**主要與補充：** 專注於 `contentPaths` 以進行本地化頁面。當您也需要來自 `write-translations` 的 Docusaurus shell JSON 時，請設定 `docusaurusCatalogDir`。如果您只翻譯頁面，請省略 `docusaurusCatalogDir`。

<a id="step-2-translate-documents"></a>
## 步驟 2：翻譯文件

```bash
ai-i18n-tools translate-docs
```

這會將每個 `docs[]` 區塊的 `contentPaths` 中的所有檔案（以及在設定 `docusaurusCatalogDir` 時的 Docusaurus 目錄 JSON）翻譯為所有有效的文件語系。已翻譯的段落會從 SQLite 快取提供 - 只有新增或變更的段落才會傳送至 LLM。

翻譯單一地區設定：

```bash
ai-i18n-tools translate-docs --locale de
```

檢查需要翻譯的內容：

```bash
ai-i18n-tools status
```

有關旗標、快取行為和批次提示格式，請參閱[CLI 選項](/zh-Hant/guide/documents/cli-options)。

<a id="complex-markdown-and-failed-quality-checks"></a>
## 複雜的 Markdown 和失敗的品質檢查

`translate-docs` 會檢查每個翻譯片段是否保留了 Markdown 結構（包括從文件中解析出的強調標記），以及內部佔位符標記是否正確還原。在 `` `inline code` `` 周圍堆疊多個 `bold` 跨度、在粗體內嵌套反引號（例如範本字面值如 `` `fetch(\`/locales/${code}.json\`)` ``），或在長句中交織粗體與程式碼的段落非常脆弱：某些語言環境需要不同的語序，這可能會改變 `**` 和 `` ` `` 在翻譯後的對齊方式，並觸發如 `AST mismatch` 的 CLI 錯誤。

還原後，`translate-docs` 也會拒絕那些重複使用或遺漏 HTML 標籤佔位符（導致還原後的標籤與來源對應表不再匹配）的區段，或是模型憑空捏造出原始內容中不存在的額外雙大括號標記（例如虛構的詞彙表風格標記）的區段。還原前的檢查要求必須具備相同的 <code v-pre>{{…}}</code> 標記多重集，以及相同的結構標記有序子序列（<code v-pre>{{HTM_N}}</code>、提示標記）；內容標記（例如 <code v-pre>{{ILC_N}}</code>、<code v-pre>{{URL_N}}</code>）以及強調標記（如 <code v-pre>{{SE}}</code>）在確保每個 ID / 類型計數仍然相符的前提下，可以隨著自然語序移動。作者插入的內容會保留其確切拼寫，包括內部空格，例如 <code v-pre>{{ name }}</code>。這些失敗情況會使用與遺留的官方內部標記相同的模型後備路徑。

裸露的 <code v-pre>{{</code> and `}}` are ambiguous with real interpolation. Mark a literal opening brace and a literal closing brace separately, for example <code v-pre>{{</code> and `}}`，因此後續真正的佔位符不會與遺留的起始標記配對。HTML、JSON、SVG 和框架目錄區段使用相同的佔位符檢查；Markdown AST 比較僅保留在 Markdown 上。

**如果您遇到此類驗證失敗，請優先簡化來源語言文字** - 分割段落、將範例移至圍欄程式碼區塊中，或使用較少層層堆疊的粗體/程式碼配對來描述相同概念 - 而非期望每個模型和語系都能完美重現密集的行內標記。

若發生鎖定的 UI-label 缺失，三次相同的品質失敗會導致模型列表提前終止。如果批次結果或快取翻譯遺漏了鎖定的標籤，個別重試將從第一個已設定的模型開始。一旦偵測到標籤缺失，執行器會嘗試剩餘的模型，直到其中一個通過所有檢查為止，即使某些嘗試在 Markdown 或佔位符驗證上也失敗了。

當批次結果未通過品質檢查時，`translate-docs` 會先使用相同的模型個別重試每個失敗的區段。該次重試不會在主控台顯示任何訊息。若重試仍失敗，執行程序會列印批次驗證警告與個別重試行，隨後繼續處理剩餘的模型。

當針對某個區段嘗試的模型以 `AST mismatch` 失敗時，`translate-docs` 可以自動將該區段拆分為較小的部分（先以列表中間點拆分，接著是單個列表項目或較短的段落區塊），從第一個模型開始重試每個部分，並將結果重新合併到原始區段的快取鍵下。拆分功能預設為開啟（`segmentSplitting.qualityRetrySplit`）；將其設定為 `false` 即可停用。當此備援機制執行時，執行摘要會回報 `Quality split retries`。

若要查看**哪些區段失敗**、失敗頻率以及儲存的**品質/錯誤訊息**，請使用翻譯儀表板的**失敗**分頁 ([翻譯儀表板 → 失敗](/zh-Hant/guide/translation-dashboard/failures#failures-document-translation))。
