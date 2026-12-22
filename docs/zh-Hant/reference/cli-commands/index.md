<a id="cli-reference"></a>
# CLI 參考

為指令上的每個旗標執行 `ai-i18n-tools <command> --help`。下方的群組頁面提供了額外的上下文、關鍵選項以及主題指南的連結。

面向使用者的 CLI 輸出會以一行執行標頭開始，包含指令、範圍與試運行模式。接著每個階段會報告狀態、活動、有意義的計數以及經過的時間，例如 `Up to date  Docs: README — 9 of 9 targets checked · 00:01` 或 `Done  Docs: Website — 18 processed, 702 up to date · 00:07`。成功時使用內斂的綠色，警告與中斷時使用黃色，錯誤時則使用紅色；即使不使用顏色，文字本身仍能傳達其含義。翻譯執行過程會在 TTY 上保持一個精簡的即時區域。即時階段行在該階段執行時會以點字旋轉圖示開頭，並為 CI、管線、`--progress=plain` 與 `--write-logs` 保留完整的純文字記錄。機器可讀的酬載（例如 `--json`）、版本輸出與完成指令碼則保持不變。

<a id="command-overview"></a>
## 指令概覽

<a id="getting-startedsetup"></a>
### [快速入門](setup)

| 指令 | 摘要 |
|---------|---------|
| [`version`](setup#version) | 印出 CLI 版本與建置時間戳記。 |
| [`upgrade`](setup#upgrade) | 升級正在運行的安裝至最新發佈的版本。 |
| [`init`](setup#init) | 寫入入門設定；`-t` 選擇骨架範本。 |
| [`doctor`](setup#doctor) | 確認配置、路徑、提供者和環境已準備好進行翻譯。 |
| [`help`](setup#help) | 顯示子命令的說明。 |
| [`completions`](setup#completions) | 列印、安裝或重新整理 shell 自動補全指令碼。 |

<a id="models--languagesmodels"></a>
### [模型與語言](models)

| 指令 | 摘要 |
|---------|---------|
| [`check-models`](models#check-models) | 根據目前使用的供應商驗證已設定的模型 ID。 |
| [`list-models`](models#list-models) | 列出目前使用的供應商所提供的模型。 |
| [`suggest-models`](models#suggest-models) | 根據翻譯品質或價格對聊天模型進行排名，並可選擇編寫 `translationModels`。 |
| [`bench-models`](models#bench-models) | 在一個翻譯範本上對已設定的模型進行基準測試。 |
| [`list-languages`](models#list-languages) | 列出內建的 UI 語言目錄。 |

<a id="ui-stringsui-strings"></a>
### [介面字串](ui-strings)

| 指令 | 摘要 |
|---------|---------|
| [`extract`](ui-strings#extract) | 從來源字面值與 HTML 標記更新 `strings.json`。 |
| [`mark-html`](ui-strings#mark-html) | 將 `data-i18n*` 標記插入 HTML 檔案中。 |
| [`migrate-intlayer`](ui-strings#migrate-intlayer) | 匯入 Intlayer `.content.ts` 字典，並將簡單的 `useIntlayer` / `getIntlayer` 網站重寫為 `t()`。 |
| [`translate-intlayer`](ui-strings#translate-intlayer) | 就地翻譯 Intlayer `.content.ts` 字典中遺失/過時的語系葉節點。 |
| [`generate-ui-languages`](ui-strings#generate-ui-languages) | 根據設定的語系寫入 `ui-languages.json`。 |
| [`translate-ui`](ui-strings#translate-ui) | 翻譯 UI 字串 (`strings.json` → 語系 JSON)。 |
| [`sync-ui`](ui-strings#sync-ui) | 擷取並翻譯 UI 字串。 |
| [`proofread-ui`](ui-strings#proofread-ui) | 擷取並由 LLM 審查來源語系的 UI 字串。 |
| [`export-ui-xliff`](ui-strings#export-ui-xliff) | 將 `strings.json` 匯出為 XLIFF 2.0。 |

<a id="documentsdocuments"></a>
### [文件](documents)

| 指令 | 摘要 |
|---------|---------|
| [`translate-docs`](documents#translate-docs) | 翻譯 Markdown、MDX、`.astro` 與框架目錄。 |
| [`write-heading-ids`](documents#write-heading-ids) | 在 ATX 標題前插入 HTML 錨點行。 |
| [`check-markdown`](documents#check-markdown) | 掃描 Markdown/MDX 以找出分隔符號與強調語法的問題。 |

<a id="json--svgcontent"></a>
### [JSON 與 SVG](content)

| 指令 | 摘要 |
|---------|---------|
| [`translate-json`](content#translate-json) | 根據 `json[]` 設定區塊翻譯巢狀 JSON。 |
| [`translate-svg`](content#translate-svg) | 翻譯在 `config.svg` 中設定的 SVG 檔案。 |

<a id="workflows--reportingworkflows"></a>
### [工作流程與報表](workflows)

| 命令 | 摘要 |
|---------|---------|
| [`sync`](workflows#sync) | 在單一管線中執行擷取 + UI + SVG + 文件 + JSON。 |
| [`status`](workflows#status) | 列印 UI、文件與 JSON 翻譯覆蓋率。 |
| [`statistics`](workflows#statistics) | 列印快取與 `strings.json` 統計資料。 |
| [`usage`](workflows#usage) | 列印已記錄的模型 API 呼叫代幣與成本。 |

<a id="cache-maintenancemaintenance"></a>
### [快取維護](maintenance)

| 指令 | 摘要 |
|---------|---------|
| [`cleanup`](maintenance#cleanup) | 清理過時/孤立/未設定語系的快取列並重新填充 Markdown 問題。 |
| [`clean-temp`](maintenance#clean-temp) | 尋找並刪除 `*.log`、`*.tmp` 與快取備份。 |
| [`purge-locale`](maintenance#purge-locale) | 移除快取列和針對地區設定產生的構件。 |

<a id="dashboard--glossarytools"></a>
### [儀表板與詞彙表](tools)

| 命令 | 摘要 |
|---------|---------|
| [`dashboard`](tools#dashboard) (`dash`) | 啟動翻譯儀表板網頁介面。 |
| [`glossary-generate`](tools#glossary-generate) | 寫入空白的 `glossary-user.csv` 範本。 |
| [`glossary-review`](tools#glossary-review) | 審閱、確認、修正，並可選擇對鎖定的 UI 標籤警告進行模型檢查。 |

<a id="synopsis"></a>
## 概要

```bash
ai-i18n-tools version
ai-i18n-tools upgrade [--yes]
ai-i18n-tools init [-t ui-markdown|ui-docusaurus|ui-starlight|ui-vitepress|ui-nextra|ui-fumadocs|ui-astro-website|ui-plain-html|docs-plain-html|docs-markdown|ui-json-bundles|ui-python|ui-python-gettext|ui-python-django|ui-python-flask|ui-dotnet|ui-dotnet-resx] [-o path] [-P <provider>] [--namespace <name>] [--with-readme] [--with-translate-ignore]
ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]
ai-i18n-tools migrate-python-i18n [--write] [--report <path>]
ai-i18n-tools migrate-dotnet-i18n [--write] [--wrap] [--report <path>] [--ui-block <selector>]
ai-i18n-tools help [command]
ai-i18n-tools check-models
ai-i18n-tools list-models
ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]
ai-i18n-tools bench-models [--model <ids>] [--text <text>|--file <path>] [--source <locale>] [--target <locale>]
ai-i18n-tools list-languages [search]
ai-i18n-tools extract
ai-i18n-tools mark-html [paths...] [--write]
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
ai-i18n-tools translate-intlayer [paths...] [-l <codes>] [--ui-block <selector>] [--dry-run] [-j <n>]
ai-i18n-tools generate-ui-languages [--master path] [--dry-run]
ai-i18n-tools translate-ui …
ai-i18n-tools sync-ui …
ai-i18n-tools proofread-ui …
ai-i18n-tools export-ui-xliff …
ai-i18n-tools translate-docs …
ai-i18n-tools write-heading-ids …
ai-i18n-tools check-markdown [-p|--path <path>] [-f|--file <path>] [--json] [--no-cache]
ai-i18n-tools translate-json …
ai-i18n-tools translate-svg …
ai-i18n-tools sync …
ai-i18n-tools status …
ai-i18n-tools statistics …
ai-i18n-tools usage …
ai-i18n-tools cleanup …
ai-i18n-tools clean-temp …
ai-i18n-tools purge-locale -l <code> [-l <code> …] [--dry-run] [-y|--yes] [-f|--force] [--keep-files] [--backup <path>]
ai-i18n-tools dashboard …
ai-i18n-tools glossary-generate
```

<a id="root-and-global-options"></a>
### 根目錄和全域選項

| 選項                       | 範圍         | 說明                                                                                      |
|------------------------------|---------------|-------------------------------------------------------------------------------------------|
| `-V` / `--version`           | 根程式碼  | 輸出版本號和建置時間戳記（與 `version` 子命令的資訊相同）。 |
| `-h` / `--help`              | 根程式  | 顯示根程式或與命令名稱一起使用的子命令的說明。      |
| `-c` / `--config <path>`     | 每個命令 | 設定檔路徑（預設值：`ai-i18n-tools.config.json`）。                                  |
| `-v` / `--verbose`           | 每個命令 | 詳細記錄。                                                                          |
| `-P` / `--provider <name>`   | 每個指令 | 此執行緒的活躍 LLM 提供者；會覆寫組態 `provider` 鍵。必須在 `providers` 下進行組態。 |
| `-L` / `--ui-lang <code>` | 每個指令 | 工具本身的 UI 語言 (CLI 說明、日誌/摘要、儀表板)；最高優先級的來源。該選項的說明會列出隨附的代碼。省略 `<code>` 會列印該清單並退出。請參閱 [工具 UI 語言](/zh-Hant/guide/tool-ui-language)。 |
| `-w` / `--write-logs [path]` | 已選指令 | 將主控台輸出導向至 `.log` 檔案（預設路徑：位於根目錄 `cacheDir` 下）。僅適用於 `translate-docs`、`translate-json`、`translate-svg`、`translate-ui`、`sync-ui`、`sync` 和 `cleanup`。在 TTY 上，記錄檔仍會儲存完整的純文字記錄，而非即時重繪的畫面。擷取的行數儲存時不含 ANSI 樣式。                |
| `--progress <mode>`          | 翻譯指令 | 進度顯示：`auto`、`tty` 或 `plain`（預設：`auto`）。當 stdout 為終端機且未設定 `CI` 時，`auto` 會使用摺疊式 TTY 顯示；否則將保留逐行日誌。當 stdout 不是 TTY 時，`tty` 會回退至 `plain`。適用於 `translate-ui`、`translate-docs`、`translate-json`、`translate-svg`、`sync-ui`、`sync` 和 `cleanup`。在 TTY 上，每個階段都會原地更新並留下一行持久的結果。純文字輸出可以將開始與結束顯示為獨立事件，並保留與 TTY 執行相同的記錄細節，包括重試原因、路徑和時間。
| `--debug-failed`             | 翻譯指令 | 在根目錄 `cacheDir` 下為每次被捨棄的翻譯檢查（錯誤腳本、解析或品質）撰寫 `FAILED-TRANSLATION` 日誌，包含備用方案——不僅在所有模型失敗時才撰寫。供應商 API / 空請求體錯誤會在控制台印出（每個模型和錯誤訊息各一次），且不會寫入這些檔案。適用於 `translate-ui`、`translate-docs`、`translate-json`、`translate-svg`、`sync-ui`、`sync` 和 `cleanup`。 |

<a id="per-command-help"></a>
### 命令說明

| 用法                            | 說明                        |
|----------------------------------|------------------------------------|
| `ai-i18n-tools <command> --help` | 該命令的所有選項。      |
| `ai-i18n-tools help <command>`   | 與 `<command> --help` 相同的輸出。 |

<a id="target-locales--l----locale"></a>
### 目標地區設定（`-l` / `--locale`）

| 命令 | 行為 |
|-----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translate-docs`、`translate-json`、`translate-svg`、`translate-ui`、`sync`、`sync-ui`、`export-ui-xliff` | `-l` / `--locale <codes>` — 以逗號分隔的目標 BCP-47 代碼（例如 `de,fr,pt-BR`）。省略時，預設值來自設定（`json[]` 區塊也可以設定每個區塊的 `targetLocales`；UI 步驟使用 `targetLocales` 減去 `sourceLocale`）。 |
| `proofread-ui`                                                                           | `-l` / `--locale <code>` — 要審核的單一來源語言（預設：設定檔 `sourceLocale`）。                                                            |
