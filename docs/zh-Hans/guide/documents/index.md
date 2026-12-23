<a id="documents"></a>
# 文档

`translate-docs` 的参考，这是用于处理在 `docs[]` 配置块中列出的 Markdown、MDX、`.astro` 和纯 HTML 页面的流水线。每个块的 `contentPaths` 字段列出了要翻译的文件或文件夹。这些文件以 `sourceLocale` 编写，可以是任何语言。示例中的英语只是一个例子。首次向网站添加语言？请从[向网站或文档站点添加 i18n](/zh-Hans/guide/add-i18n-to-website)开始。对于仓库 README 和其他通常与应用放在一起的 Markdown 文件，请参阅[向 README 和 Markdown 文档添加 i18n](/zh-Hans/guide/add-i18n-to-readme)。[HTML 页面](/zh-Hans/guide/documents/html-pages)中描述了纯 HTML 页面（每个区域设置一个文件）。

框架外壳字符串（导航栏、侧边栏、主题）在同一次运行中翻译，而不是通过单独的流水线。下表中的框架指南说明了每种框架的实现方式：Docusaurus 使用 `docusaurusCatalogDir`，VitePress 使用 `docsOutput.vitepressThemeCatalog`，Nextra 使用 `docs[].nextraDictionaryPath`，Fumadocs 使用 `docsOutput.fumadocsUiCatalog`。Nextra `_meta.ts` 和 Fumadocs `meta.json` 的侧边栏标签是自动收集的。Astro Starlight 为许多区域设置提供了内置的 UI 字符串，可选的覆盖项可以在 `docs[]` 块上使用 `jsonPathTemplate`。

对于嵌入在 Markdown 中的 PNG 和其他栅格图像，请参阅[图像和屏幕截图](/zh-Hans/guide/images-and-screenshots/)。`translate-docs` 仅翻译替代文本；它不复制栅格文件。

如需在 README 或文档中添加可选的 **语言切换器** 块，请将 `docsOutput.style` 设置为 `"flat"`——参见[语言切换器](/zh-Hans/guide/documents/language-switcher)。

[SVG](/zh-Hans/guide/svg-translation/) 文件在启用 `features.translateSVG` 时通过 [`translate-svg`](/zh-Hans/reference/cli-commands/content#translate-svg) 进行翻译——而非通过 `docs[]` / `contentPaths`。

与文档框架的外壳/主题字符串无关的任意嵌套 UI JSON 包属于 [JSON](/zh-Hans/guide/json) 管道，而不属于 `docs[]`。

每个 UI 区块默认包含其 `strings.json` 作为文档的术语表提示（`uiGlossary`，默认值为 `true`）。当段落中出现匹配术语时，`translate-docs` 会复用这些翻译作为 LLM 提示词中的提示。对于不应出现在文档提示词中的目录，请将 `uiGlossary` 设置为 `false`。可选的 `glossary.userGlossary` 可为产品术语添加 CSV 覆盖（与 `translate-ui` 和 `proofread-ui` 共享）。为适应窄列而使用的紧凑 UI 标签缩写（例如 `Size` → `Tam`）仍可用于 UI 翻译，但会从文档术语表提示中省略。使用 `glossary-generate` 生成初始 CSV，在翻译仪表板的 [术语表](/zh-Hans/guide/translation-dashboard/glossary) 选项卡中编辑行，或参阅 [配置 — `glossary`](/zh-Hans/reference/configuration#glossary) 和 [术语表](/zh-Hans/guide/glossary)。

<a id="per-locale-model-overrides"></a>
### 每个区域模型覆盖

`translate-docs` 和 `sync` 的文档步骤会 **根据目标语言环境** 解析模型：如果已配置，则优先使用 `localeModels(locale)`，然后是提供商的全局 `translationModels` 链。当特定语言需要与默认备用列表不同的模型时，请使用此功能——例如，当全局链难以处理葡萄牙语时，在 `pt-BR` 文档中优先使用 Gemini。请参阅 [AI 模型](/zh-Hans/guide/ai-models#model-fallback-chain) 和 [配置 - `localeModels`](/zh-Hans/reference/configuration#provider-and-providers)。

<a id="which-guide-to-read"></a>
## 阅读哪个指南

| 你的配置 | 从这里开始 |
| --- | --- |
| Docusaurus 站点 | `init -t ui-docusaurus`、`docsOutput.style = "docusaurus"` — [Docusaurus](/zh-Hans/guide/integrations/docusaurus) |
| VitePress 站点 | `init -t ui-vitepress` + `vitepressThemeCatalog` 用于主题 — [VitePress](/zh-Hans/guide/integrations/vitepress) |
| Nextra 站点 | `init -t ui-nextra` + `nextraDictionaryPath` 用于字典（侧边栏 `_meta.ts` 是自动的）— [Nextra](/zh-Hans/guide/integrations/nextra) |
| Fumadocs 站点 | `init -t ui-fumadocs` + `fumadocsUiCatalog` 用于 UI（侧边栏 `meta.json` 是自动的）— [Fumadocs](/zh-Hans/guide/integrations/fumadocs) |
| Astro Starlight | `init -t ui-starlight` — [Astro Starlight](/zh-Hans/guide/integrations/astro#astro-starlight) |
| 纯 HTML 页面 | `init -t docs-plain-html` - [HTML 页面](/zh-Hans/guide/documents/html-pages) |
| 扁平文档（README、更新日志等） | [向 README 和 Markdown 文档添加 i18n](/zh-Hans/guide/add-i18n-to-readme) — `init -t docs-markdown` 或 `--with-readme`。布局：[输出布局](/zh-Hans/guide/documents/output-layouts)、[语言切换器](/zh-Hans/guide/documents/language-switcher) |
| 翻译文件存放位置 | [输出布局](/zh-Hans/guide/documents/output-layouts) |
| 跨页面 `#anchor` 链接 | [锚点链接](/zh-Hans/guide/documents/anchor-links) |
| 链接和资产 URL 重写 (`regexAdjustments`) | [链接重写](/zh-Hans/guide/documents/link-rewriting) |
| 文档中的屏幕截图 | [图像和屏幕截图](/zh-Hans/guide/images-and-screenshots/) |
| 产品术语与 UI/文档一致性 | [配置 — `glossary`](/zh-Hans/reference/configuration#glossary)、[术语表](/zh-Hans/guide/glossary) |
| `translate-docs` 标志和缓存 | [CLI 选项](/zh-Hans/guide/documents/cli-options) |

<a id="step-1-initialise-for-documentation"></a>
## 步骤 1：初始化文档

```bash
ai-i18n-tools init -t ui-docusaurus -P openai
```

适用于 Astro Starlight 文档网站：

```bash
ai-i18n-tools init -t ui-starlight -P cheaperinference
```

对于 VitePress 文档站点：

```bash
ai-i18n-tools init -t ui-vitepress -P anthropic
```

为导航/侧边栏/页脚字符串设置 `docsOutput.vitepressThemeCatalog`——参见 [VitePress 集成](/zh-Hans/guide/integrations/vitepress)。

对于 Nextra 文档站点：

```bash
ai-i18n-tools init -t ui-nextra -P gemini
```

为主题字典字符串设置 `docs[].nextraDictionaryPath`——参见 [Nextra 集成](/zh-Hans/guide/integrations/nextra)。侧边栏 `_meta.ts` 标签会自动收集。

对于 Fumadocs 文档站点：

```bash
ai-i18n-tools init -t ui-fumadocs -P groq
```

为 UI 覆盖设置 `docsOutput.fumadocsUiCatalog`——参见 [Fumadocs 集成](/zh-Hans/guide/integrations/fumadocs)。侧边栏 `meta.json` 标签会自动收集。

适用于纯 Astro 网站 UI（无 Starlight）：

```bash
ai-i18n-tools init -t ui-astro-website -P ollama
```

该模板仅启用 UI 提取。对于页面 HTML 翻译，还需设置 `features.translateDocs` 并添加一个 `docs[]` 块（请参阅[Astro 网站页面（解析和替换）](/zh-Hans/guide/ui-strings/astro-website#pages-parse-and-replace))。[`examples/astro-website`](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/astro-website/) 配置一起展示了这两种流水线。

编辑生成的 `ai-i18n-tools.config.json`：

- `provider` 和 `providers` — `init -P <provider>` 会搭建该预设；请在 `translate-docs` 或 `sync` 之前设置其 API 密钥（Ollama 不需要密钥）。请参阅[提供商和 API 密钥](/zh-Hans/guide/quick-start#provider-and-api-key)、[LLM 提供商](/zh-Hans/guide/providers-and-models)和[AI 模型](/zh-Hans/guide/ai-models)。
- `sourceLocale` - 源语言（必须与 `docusaurus.config.js` 中的 `defaultLocale` 匹配）。
- `targetLocales` - BCP-47 区域设置代码数组（例如 `["de", "fr", "es"]`）。
- `cacheDir` - 适用于所有流水线的共享 SQLite 缓存目录（以及 `--write-logs` 的默认日志目录）。
- `docs` - 文档块数组。每个块包含可选的 `description`、`contentPaths`（字符串或数组；文件、目录或 glob）、`outputDir`、可选的 `docusaurusCatalogDir`、`docsOutput`、可选的 `segmentSplitting`、`translateFrontmatterFields`、`protectAttributes`、`protectKeys`、`targetLocales`、`addFrontmatter` 等。
- `docs[].description` - 为维护者提供的可选简短说明。设置后，它会显示在 `translate-docs` 标题和 `status` 章节标题中。
- `docs[].contentPaths` - markdown/MDX/`.astro` 源文件（以及用于 Docusaurus shell JSON 的可选 `docusaurusCatalogDir`）。
- `docs[].outputDir` - 该块的翻译输出根目录。
- `docs[].docsOutput.style` - `"nested"`（默认）、`"flat"`、`"doc-system"` 或别名 `"docusaurus"` / `"astro-starlight"` / `"vitepress"` / `"nextra"` / `"fumadocs"`（请参阅 [输出布局](/zh-Hans/guide/documents/output-layouts)）。
- `ui[].uiGlossary` - 当为 `true`（默认值）时，该区块的 `strings.json` 会为文档段落提供术语提示（请参阅 [配置 — `ui`](/zh-Hans/reference/configuration#ui)）。
- `glossary.userGlossary` - 用于固定产品术语翻译的可选 CSV；也用于 UI 流水线，并可在 [术语表](/zh-Hans/guide/translation-dashboard/glossary) 仪表板选项卡中编辑。

**主要与补充：** 专注于 `contentPaths` 用于本地化页面。当您还需要来自 `write-translations` 的 Docusaurus shell JSON 时，请设置 `docusaurusCatalogDir`。如果您只翻译页面，请省略 `docusaurusCatalogDir`。

<a id="step-2-translate-documents"></a>
## 步骤 2：翻译文档

```bash
ai-i18n-tools translate-docs
```

这会将每个 `docs[]` 块的 `contentPaths` 中的所有文件（以及设置 `docusaurusCatalogDir` 时的 Docusaurus 目录 JSON）翻译为所有有效的文档语言环境。已翻译的片段将从 SQLite 缓存中提供 - 只有新增或更改的片段才会发送到 LLM。

翻译单个区域设置：

```bash
ai-i18n-tools translate-docs --locale de
```

检查需要翻译的内容：

```bash
ai-i18n-tools status
```

有关标志、缓存行为和批量提示格式，请参阅[CLI 选项](/zh-Hans/guide/documents/cli-options)。

<a id="complex-markdown-and-failed-quality-checks"></a>
## 复杂的 Markdown 和未通过的质量检查

`translate-docs` 会检查每个已翻译的段落是否保留了 markdown 结构（包括从文档解析出的强调标记），以及内部占位符标记是否能干净地还原。在一段话中堆叠大量 `bold` 片段并围绕 `` `inline code` ``、在加粗中嵌套反引号（例如模板字面量 `` `fetch(\`/locales/${code}.json\`)` ``），或在长句中交织加粗与代码的写法都很脆弱：某些语言区域需要不同的语序，这会改变翻译后 `**` 与 `` ` `` 的对齐方式，并触发诸如 `AST mismatch` 之类的 CLI 错误。

恢复后，`translate-docs` 还会拒绝那些重复使用或遗漏了 HTML 标签占位符（导致恢复后的标签与源映射不再匹配）的片段，或者模型凭空捏造了源文件中不存在的多余双大括号标记（例如编造的词汇表风格标记）的片段。恢复前检查要求必须包含相同的 <code v-pre>{{…}}</code> 标记多重集，以及相同的结构标记有序子序列（<code v-pre>{{HTM_N}}</code>，提示标记）；内容标记（如 <code v-pre>{{ILC_N}}</code>、<code v-pre>{{URL_N}}</code>）以及强调标记（如 <code v-pre>{{SE}}</code>）在保持每个 ID/类型计数匹配的前提下，可以随自然语序移动。作者插入的内容保持其确切拼写，包括内部空格，例如 <code v-pre>{{ name }}</code>。这些失败情况会使用与遗留的官方内部标记相同的模型回退路径。

裸露的 <code v-pre>{{</code> and `}}` are ambiguous with real interpolation. Mark a literal opening brace and a literal closing brace separately, for example <code v-pre>{{</code> and `}}`，因此后续的真实占位符不会与遗留的起始标记配对。HTML、JSON、SVG 和框架目录片段使用相同的占位符检查；Markdown AST 比较仅保留在 Markdown 上。

**如果您遇到此类验证失败，建议优先简化源语言文本** - 拆分段落、将示例移入围栏代码块，或者用更少的嵌套粗体/代码对来描述相同的概念 - 而不是期望每个模型和语言环境都能完美重现密集的内联标记。

若未命中锁定的 UI-label，三个相同的质量故障会导致模型列表提前停止。如果批处理结果或缓存的翻译未命中锁定的标签，则单个重试将从第一个配置的模型开始。一旦检测到标签未命中，运行器会尝试剩余的模型，直到有一个通过所有检查，即使某些尝试在 Markdown 或占位符验证上也失败了。

当批处理结果未通过质量检查时，`translate-docs` 会首先使用相同的模型单独重试每个失败的片段。首次重试在控制台上不会显示任何信息。如果重试再次失败，运行过程将打印批处理验证警告和单独重试行，然后继续处理剩余的模型。

当为某个片段尝试的模型均以 `AST mismatch` 失败时，`translate-docs` 可以自动将该片段拆分为更小的部分（先按列表的中点拆分，然后是单个列表项或更短的段落块），从第一个模型开始重试每个部分，并将结果重新合并到原始片段的缓存键下。拆分功能默认开启（`segmentSplitting.qualityRetrySplit`）；将其设置为 `false` 即可禁用。当此回退机制运行时，运行摘要会报告 `Quality split retries`。

要查看**哪些段落失败了**、失败频率以及存储的**质量/错误消息**，请使用翻译仪表板的**失败**选项卡（[翻译仪表板 → 失败](/zh-Hans/guide/translation-dashboard/failures#failures-document-translation)）。
