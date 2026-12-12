<a id="migrating-from-intlayer-to-source-string-calls"></a>
# 從 Intlayer 遷移到原始字串呼叫

[Intlayer](https://intlayer.org/) 非常適合透過型別化內容字典或翻譯管理系統來管理翻譯的應用程式。`ai-i18n-tools` 針對的是不同的工作流程：使用原始字串呼叫（例如 `t('English source')`）的程式碼。`t()` 內的字串是以 `sourceLocale` 撰寫的，可以是任何語言。這些範例中的英文僅為範例。透過將原始字串直接保留在程式碼中，這種方法簡化了維護並降低了複雜性。當此模型符合您的需求時，`migrate-intlayer` 會匯入您現有的字典並自動重寫相容的呼叫點。它會讓其餘的呼叫點保持不變，並產生一份包含具體替換說明的報告，讓您可以分階段完成遷移，或將報告交給 AI 編碼代理來為您完成遷移。

已經在使用 i18next JSON 翻譯檔案嗎？您不需要使用此遷移命令；請改用 [JSON 管線](/zh-Hant/guide/json#i18next-namespace-files)。

::: tip 就地翻譯，還是遷移？
此頁面會將您的應用程式從 Intlayer 移至 ai-i18n-tools 的來源字串 `t()` 呼叫，例如 `t('English source')`。字串是以 `sourceLocale` 撰寫，可以是任何語言。如果您想在執行階段保留 Intlayer 且僅填補缺少的翻譯，請改用 [`translate-intlayer`](/zh-Hant/guide/translating-intlayer) — 它會就地翻譯 `*.content.ts`。
:::

<a id="what-migrate-intlayer-does"></a>
## `migrate-intlayer` 的功能

1. 解析 `*.content.ts` 預設匯出 (`key` + `content` + `t({ locale: '…' })` 葉子)。
2. 從來源語系文字和字典中已有的任何翻譯，將 `ui.stringsJson` 和每個語系的檔案植入 `ui.flatOutputDir` 之下。匯入的行沒有 `models` 欄位 (它們未經本次執行進行機器翻譯)。
3. 重寫 **安全** 呼叫點：
   - `binding.path.to.leaf.value` → `t('English source')`
   - `binding.path.value.replace('{token}', expr)` → <code v-pre>t('English {{token}}', { token: expr })</code>
4. 保留其他用法 (動態鍵、JSX 展開、鏈接的 `.replace().replace()`、解構) 以供手動審查。報告會提供替換建議，並在可以解析來源文字的地方進行匯入。不支援的字典葉子會單獨報告。
5. 預設為模擬執行。傳遞 `--write` 以應用目錄植入和安全重寫。報告總是會寫入。它包含清理候選項目、新的目錄鍵和一個執行時啟動程式範例。

<a id="migrate-your-project"></a>
## 遷移您的專案

1. 安裝 `ai-i18n-tools`（請參閱[安裝](/zh-Hant/guide/installation)）。如果您的專案還沒有 `ai-i18n-tools.config.json`，請建立一個：

   ```bash
   ai-i18n-tools init -P gemini
   ```

編輯 `sourceLocale` 和 `targetLocales` 以符合 Intlayer 字典中已有的地區設定，並將 `ui.sourceRoots`、`ui.stringsJson`、`ui.flatOutputDir` 設定為指向您應用程式的來源與所需的目錄路徑——與 `translate-ui` 使用的索引鍵相同，請參閱 [UI 字串 — 步驟 1：初始化](/zh-Hant/guide/ui-strings/#step-1-initialise)。
2. 先進行試執行：`ai-i18n-tools migrate-intlayer`（不含 `--write`）。閱讀 `migrate-intlayer-report.md` 以查看其尋找到的內容，以及在任何檔案變更前哪些呼叫站點需要手動檢閱。
3. 執行 `ai-i18n-tools migrate-intlayer --write` 以植入 `ui.stringsJson` / `ui.flatOutputDir` 並重寫安全的呼叫站點。
4. 將重新產生的報告 `migrate-intlayer-report.md` 提供給 AI 程式碼代理程式（建議），或依照以下步驟自行處理：

- 檢查 **手動審查** 和 **不支援的字典葉子**，即使每個偵測到的呼叫點都已重寫。移植不支援的內容，同時不遺失行為或現有翻譯。如果映射未解析，請保留字典和依賴的程式碼，並在清理或提取之前停止。
   - 檢查掃描路徑之外的消費者。僅移除已確認未使用的字典檔案、hook 和 provider。
   - 將啟動程式合併到您的應用程式的 i18n 模組中，保留現有的初始化。在語系控制中，等待 `loadLocale(next)` 然後 `i18n.changeLanguage(next)` — 第一次呼叫只註冊平面套件。
   - 在建置之前總是執行 `ai-i18n-tools extract`。它會寫入 `ui-languages.json`，啟動程式會匯入它，即使沒有新增字串。審查目錄差異。僅在授權時才執行 `ai-i18n-tools translate-ui` 以處理遺失的翻譯。完整的 `sync` 也可能翻譯不相關的檔案，包括預設的 README 區塊。
   - 測試來源語系和已遷移的語系。一旦沒有任何東西匯入 `intlayer` 或 `react-intlayer`，請移除這些依賴項並重新建置。

<a id="run-the-example"></a>
## 執行範例

上述步驟適用於任何 Intlayer 專案。[intlayer-migration](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/intlayer-migration) 範例在一個小型 Vite + React 應用程式上逐步解說這些步驟，其中包含基本（可自動重寫）與複雜（需手動檢閱）的案例，讓您在自己的程式碼上嘗試之前，可以先查看報告與執行階段啟動程式碼。`intlayer-pristine/` 絕不會被修改；`src/` 是工作複本。

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
pnpm reset
pnpm migrate:dry
pnpm migrate:write
```

將 `migrate-intlayer-report.md` 交給 AI 編碼代理 (或自行編輯標記的檔案)。調整報告的執行時模組以用於 `src/i18n.ts`，並遵循上述清理檢查。範例的翻譯腳本可以呼叫您的 provider。

```bash
pnpm i18n:sync
pnpm dev
```

`pnpm i18n:sync` 會先執行 `extract`，並寫入 `ui-languages.json`。啟動程序會匯入該檔案，因此請在擷取完成後再啟動應用程式。請勿手動編輯 `strings.json`、扁平語系檔案或 `ui-languages.json`。

`pnpm reset` 會將 `intlayer-pristine/` 複製回 `src/` 並清除已產生的目錄，讓您可以重新開始。

完整逐步說明：[examples/intlayer-migration/README.md](https://github.com/wsj-br/ai-i18n-tools/blob/main/examples/intlayer-migration/README.md)。

<a id="command"></a>
## 指令

```bash
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
```

需要在設定中包含 `ui.stringsJson` 和 `ui.flatOutputDir`（與 `translate-ui` 相同）。不會呼叫 LLM。

| 選項 | 意義 |
| --- | --- |
| `[paths...]` | 要掃描的檔案/目錄/glob（預設：`ui.sourceRoots`） |
| `--write` | 植入目錄並改寫安全呼叫點（預設：模擬執行） |
| `--report <path>` | 報告路徑（預設：`migrate-intlayer-report.md`） |
| `--content-glob <glob>` | 字典檔名萬用字元（預設：`**/*.content.ts`） |
| `--t-import <specifier>` | 產生的 `t()` 的匯入指定子（預設：若 `src/i18n.ts` 存在則為相對 `./i18n`，否則為 `i18next`） |

在 `--write` 之後，遵循 [遷移您的專案](#migrate-your-project)。請勿手動編輯 `strings.json`、平面語系檔案或 `ui-languages.json`。

**另請參閱：** [CLI — UI 字串](/zh-Hant/reference/cli-commands/ui-strings#migrate-intlayer)、[接入 i18next](/zh-Hant/guide/ui-strings/i18next-runtime)
