<a id="architecture"></a>
# 架构

<a id="architecture-overview"></a>
## 架构概述

代码库分为四个层。本节用于心智模型；当您需要文件级详细信息时，请打开[源代码树](#source-tree)。

<a id="how-a-sync-run-fits-together"></a>
### `sync` 运行如何协同工作

`sync`（以及各个翻译命令）按顺序运行已启用的功能：

| 步骤 | 命令 | 功能 |
| --- | --- | --- |
| 1 | `extract` → `translate-ui` | 扫描 UI 源 → 更新 `strings.json` → 填充平面区域设置 JSON (`de.json`, …) |
| 2 | `translate-svg` *(可选)* | 翻译 `config.svg` 下的 SVG 文本 |
| 3 | `translate-docs` | 翻译 markdown、MDX、`.astro` 页面；Docusaurus 目录 JSON；Nextra `_meta` / 字典 `.ts`；VitePress 主题目录 |
| 4 | `translate-json` *(可选)* | 翻译 `json[]` 下的嵌套 JSON 叶子 |

每个管道都遵循相同的核心循环：**提取段 → 保护语法 → 批处理 → 缓存查找或 LLM 调用 → 写入输出**。中间的共享服务——配置、占位符、缓存、词汇表、`LlmClient`——在[共享基础设施](#shared-infrastructure)下描述。

<a id="module-map"></a>
### 模块映射

| 层 | 文件夹 | 角色 |
| --- | --- | --- |
| **入口** | `src/cli/` | CLI 命令：`init`、`extract`、`mark-html`、`translate-ui`、`translate-docs`、`translate-json`、`translate-svg`、`sync`、`status`、`dashboard`、… |
| **管道** | `src/extractors/` | 从 JS/TS、HTML 标记、Markdown、JSON、SVG、`.astro` 中提取段 |
| | `src/processors/` | 占位符保护、批处理、验证、链接重写 |
| **共享** | `src/core/` | 配置、类型、SQLite 缓存、提示、输出路径、区域设置实用程序 |
| | `src/api/` | `LlmClient` — 与提供商无关的聊天客户端（Vercel AI SDK），带模型回退 |
| | `src/glossary/` | 术语表加载、术语提示以及用于提示词的可选项目上下文文件 |
| | `src/utils/` | 记录器、哈希、忽略解析器、显示宽度表、`.env` 加载器 |
| **您的应用运行时** | `src/runtime/` | i18next 助手和显示实用程序 — 导出为 `'ai-i18n-tools/runtime'` ([运行时助手](/zh-Hans/guide/runtime-helpers)) |
| **工具UI** *(内部测试)* | `src/i18n/`、`src/dashboard-app/`、`src/server/` | 本地化此包自身的命令行界面和翻译仪表盘 — 与您的项目内容分开（[自我本地化](#self-localisation-tool-ui)） |

所有用于编程用途的内容都从 `src/index.ts` 重新导出 ([编程 API](/zh-Hans/reference/programmatic-api))。

<a id="pipeline-summaries"></a>
### 管道摘要

| 管道 | 部分 | 输入 → 输出 |
| --- | --- | --- |
| UI 字符串 | [UI 字符串内部](#ui-strings-internals) | 源文件 → `strings.json` → 平面 `{locale}.json` |
| 文档 | [文档内部](#documents-internals) | Markdown / MDX / `.astro` / Docusaurus JSON → `docs[].outputDir` 下的每个区域设置文件 |
| JSON 包 | [JSON 内部](#json-internals) | `json[]` 下的嵌套 JSON → 每个区域设置的 JSON 文件 |
| SVG | [文档内部 — 提取器](#extractors) | `config.svg` 下的 SVG 文件 → 翻译的 SVG 副本 |

---

<a id="ui-strings-internals"></a>
## UI 字符串内部结构

| 步骤 | 组件 | 结果 |
| --- | --- | --- |
| 1 | 源文件 (JS/TS; 可选 `.astro` / `.html`) | 磁盘上的文件 |
| 2 | `UIStringExtractor` (Babel via `ui-string-babel.ts`) | 分段以MD5哈希为键 |
| 3 | `strings.json` | 主目录：`{ hash: { source, translated, models?, locations? } }` |
| 4 | `LlmClient.translateUIBatch()` | 源字符串的 JSON 数组 → 翻译（+ 每批模型 ID） |
| 5 | `de.json`、`pt-BR.json`、… | 平面映射：源字符串 → 翻译（无模型元数据） |

<a id="uistringextractor"></a>
### `UIStringExtractor`

`extractUiCallsFromFileContent` 在 `ui-string-babel.ts` 中查找 `t("literal")` 和 `i18n.t("literal")` 调用。JS 和 TS 文件使用 `@babel/parser` 解析（模块源、TypeScript 和 JSX）。对于 `.astro` 源文件（当列在 `ui.uiExtractor.extensions` 中时），同一函数会解析 frontmatter 和模板 `{expression}` 块，并应用相同的 `funcNames` 规则。函数名和文件扩展名可通过 `ui.uiExtractor` 配置（`ui.reactExtractor` 是一个受支持的别名）。`extract` **还会将额外输入合并到同一目录中：** 当 `includePackageDescription` 启用时（默认），项目 `package.json` `description`；以及当 `includeUiLanguageEnglishNames` 为 `true` 时，来自捆绑的 UI 语言主目录（基于 `sourceLocale` + `targetLocales` 构建）的每个 `englishName`（源中已有的字符串保持优先；不读取 `languagesManifestPath`）。`extract` 还会重新生成 `ui-languages.json` 在 `languagesManifestPath` 处。段哈希是修剪后的源字符串的 **MD5 前 8 个十六进制字符** — 这些将成为 `strings.json` 中的键。

对于 `.html` / `.htm` 来源（当列在 `ui.uiExtractor.extensions` 中时），`extract` 会改为通过 `html-i18n-marks.ts` 路由文件，该文件会扫描 `data-i18n` / `data-i18n-title` / `data-i18n-placeholder` / `data-i18n-alt` / `data-i18n-aria-label` 标记属性（可通过 `ui.uiExtractor.htmlI18nAttributes` 配置）。裸标记从元素自身的 `textContent` 或属性获取其源文本；有值标记 (`data-i18n="Key"`) 则使用该值。`data-i18n-locale-src` 和 `data-i18n-locale-href` 保留给浏览器运行时，从不提取。同一模块驱动 `mark-html` 命令，该命令会自动插入裸标记（包括 `alt` 和 `aria-label`），并且从不插入区域设置 URL 标记。HTML 文件从不会到达 Babel 传递。文档 `outputDir` 下生成的区域设置 HTML 将从此扫描中排除。

普通 Astro SSG 站点可以跳过 i18next：在构建时加载扁平的 `{locale}.json`，并按源文本键解析 `t('source text')`。源语言为 `sourceLocale`，并且可以是任何语言（请参阅 `examples/astro-website/src/i18n/t.ts` 和 [界面字符串 — Astro 网站](/zh-Hans/guide/ui-strings/astro-website)）。

普通 HTML 应用遵循相同的目录模型，使用标记属性而不是 `t()` 调用 — 参见 [标记 HTML 以进行翻译](/zh-Hans/guide/ui-strings/plain-html#marking-html-for-translation)。现成的脚本是 `ai-i18n-tools/html-runtime/i18n.js`。

应转换为每个语言环境一个文件的静态 HTML 属于文档管道（`translate-docs` 内的 `HtmlTemplateExtractor`），而非此目录。请参阅 [HTML 页面](/zh-Hans/guide/documents/html-pages)。

<a id="stringsjson"></a>
### `strings.json`

主目录的结构如下：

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

`models`（可选）—— 按区域设置，在最后一次针对该区域设置的成功 `translate-ui` 运行后生成该翻译的模型（如果文本是从翻译仪表板保存的，则为 `user-edited`）。`locations`（可选）—— `extract` 找到字符串的位置（扫描器 + 包描述行；捆绑主 `englishName` 字符串可能会省略 `locations`）。

`extract` 添加新键，并为扫描中仍然存在的键（扫描器字面量、可选描述、可选的捆绑主 `englishName`）保留现有的 `translated` / `models` 数据。`translate-ui` 填充缺失的 `translated` 条目，为其翻译的区域设置更新 `models`，并写入扁平的区域设置文件。

`ui-languages.json` **清单** —— `{ code, label, englishName, direction }` 的 JSON 数组（BCP-47 `code`、UI `label`、参考 `englishName`、`"ltr"` 或 `"rtl"`）。使用 `generate-ui-languages` 或 `extract` 从 `sourceLocale` + `targetLocales` 和捆绑的主 `data/ui-languages-complete.json` 构建项目文件。

<a id="flat-locale-files"></a>
### 扁平化区域设置文件

每个目标区域设置都有一个扁平化的 JSON 文件（`de.json`），将源字符串映射到翻译（没有 `models` 字段）：

```json
{
  "The English string": "Der deutsche Text",
  "Save": "Speichern"
}
```

i18next 将这些加载为资源包，并通过源字符串（键即默认模型）查找翻译。

<a id="ui-translation-prompts"></a>
### UI 翻译提示

`buildUIPromptMessages` 构建系统 + 用户消息，这些消息：

- 根据显示名称（来自 `localeDisplayNames` 或 `ui-languages.json`）识别源语言和目标语言。
- 当目标区域设置具有预期的书写系统时（显式 BCP-47 脚本，或语言默认值，例如 `hi` → 天城文，`ar` → 阿拉伯文，`ja` → 日文假名/汉字），在前面添加脚本指令。
- 发送一个字符串 JSON 数组，并请求返回一个翻译 JSON 数组。
- 在可用时包含词汇表提示。

`LlmClient.translateUIBatch` 依次尝试每个模型，在解析、网络或脚本错误（包括针对本地脚本语言环境的罗马化/拉丁语回退）时回退。命令行界面根据每个目标语言环境从 `localeModels`、可选的 `uiModels` 和 `translationModels` 构建该列表（请参阅[AI 模型](/zh-Hans/guide/ai-models#model-fallback-chain)）。

---

<a id="documents-internals"></a>
## 文档内部结构

| 步骤 | 组件 | 结果 |
| --- | --- | --- |
| 1 | Markdown / MDX / JSON / `.astro` 文件 (`translate-docs`) | 源文件 |
| 2 | `MarkdownExtractor` / `JsonExtractor` / `AstroTemplateExtractor` | `segments[]` — 带有哈希 + 内容的类型化段 |
| 3 | `PlaceholderHandler` | 受保护文本 — HTML、提示、锚点、MDX、URL、内联代码、强调作为标记被屏蔽 |
| 4 | `splitTranslatableIntoBatches` | `batches[]` — 按计数 + 字符限制分组 |
| 5 | `TranslationCache` 查找 | 缓存命中 → 跳过；未命中 → `LlmClient.translateDocumentBatch` |
| 6 | `PlaceholderHandler.restoreAfterTranslation` | 最终文本 — 占位符已恢复 |
| 7 | `resolveDocumentationOutputPath` | 输出文件 — Docusaurus 布局或平面布局 |

<a id="extractors"></a>
### 提取器

所有提取器都扩展 `BaseExtractor` 并实现 `extract(content, filepath): Segment[]`。

- `MarkdownExtractor` - 将 Markdown 拆分为类型化片段：`frontmatter`、`heading`、`paragraph`、`code`、`admonition`。YAML frontmatter 被分类为 **不可翻译**（`slug`、`id` 和其他路由键保持稳定）。顶层 `export ...` 块（例如 React 组件定义）会与现有的 `import ...` 处理一起，被分类为不可翻译的 `other` 片段。以大写 JSX 标签开头的多行块（例如 `<Tabs>` 块）会被分类为可翻译段落。不可翻译片段（代码块、原始 HTML）会逐字保留。
- `AstroTemplateExtractor` - 对 `.astro` 营销页面进行解析并替换（`doc-translate.ts` 中通过 `translateAstroFile` 的 `translate-docs`）。提取面向用户的 HTML 文本节点和可翻译属性（`alt`、`title`、`aria-label`、`placeholder`），以及模板 `{expression}` 块中面向用户的字符串字面量。跳过 frontmatter TypeScript、`<script>`、`<style>`、受保护的属性/键值，以及 `t('…')` 内的字面量。当输出路径更深时，重新组装会调整相对导入（例如 `src/pages/de/index.astro`）。请参阅 [Astro 网站页面](/zh-Hans/guide/ui-strings/astro-website#pages-parse-and-replace)。
- `JsonExtractor` - 从 Docusaurus JSON 标签文件中提取字符串值（Docusaurus 界面目录，而不是 MDX 正文）。
- `SvgExtractor` - 从 SVG 中提取 `<text>`、`<title>` 和 `<desc>` 内容（由 `translate-svg` 用于 `config.svg` 下的文件，而不是由 `translate-docs` 使用）。
- `html-i18n-marks.ts` - 一个集中的 HTML 标签扫描器，由 `extract` 用于 `.html` / `.htm` 源，并由 `mark-html` 命令使用。`collectHtmlI18nStrings` / `collectHtmlI18nLocations` 读取 `data-i18n*` 标记属性（裸标记 → 元素 `textContent` / `title` / `placeholder`；带值的标记 → 值），并且 `markHtmlContent` 将裸标记插入到叶文本/标题/占位符元素中（幂等的，尊重 `data-i18n-ignore`，跳过类似代码和混合内容元素）。共享的 `normalizeI18nText` 助手使构建时密钥与浏览器运行时保持一致。

<a id="astro-hybrid-sites-ui--page-html"></a>
### Astro 混合站点（UI + 页面 HTML）

普通的 Astro 应用程序通常在一个配置中同时启用 **UI 字符串和文档**（参考：`examples/astro-website/`）：

| 层 | 机制 | 输出 |
| --- | --- | --- |
| 模板 HTML | `AstroTemplateExtractor` + `translate-docs` | `docs[].outputDir` 下的每个区域设置 `.astro` |
| Frontmatter / `t('…')` | `ui-string-babel.ts` + `extract` + `translate-ui` | 扁平 `public/locales/{locale}.json`（源语言字符串作为键；`sourceLocale` 可以是任何语言） |

`sync` 命令按顺序运行启用的步骤：**提取**，然后是 **翻译 UI**（当 `features.translateUIStrings` 时）→ 可选的 **翻译 SVG** → **翻译文档** → 可选的 **翻译 JSON**（除非通过 `--no-ui`、`--no-svg`、`--no-docs` 或 `--no-json` 跳过）。初始化模板 `ui-astro-website` 仅搭建 UI 字符串；添加 `docs[]` 和 `features.translateDocs` 用于页面 HTML。

<a id="heading-anchor-insertion-write-heading-ids-cli"></a>
### 标题锚点插入（`write-heading-ids` CLI）

命令 `write-heading-ids` 是一个 **本地、非 LLM** 的文档 markdown 预处理器。实现：`src/cli/write-heading-ids.ts` 协调文件发现；`src/markdown/write-heading-ids-core.ts` 解析行并插入锚点。

它需要一个有效的配置，且**至少包含一个 `docs[]` 块**。对于每个块，它会收集 `contentPaths` 下的 `.md` / `.mdx` 文件，应用项目的 `.translate-ignore` 规则（与文档翻译的思路相同），并可选择使用 `--path` / `--file` 限制到某个子树。每个文件都使用 `applyHeadingAnchorsToMarkdown` 进行转换：对于围栏代码块之外的每个**扁平 ATX 标题**（从 `# …` 到 `###### …`），任何形式的现有标题 ID 都会被替换为所选样式。HTML 样式在无后缀标题的上一行写入 `<a id="slug"></a>`；`--slug-style mdx-comment` 在标题行写入 `{/* #slug */}`（并丢弃前面的 HTML 锚点）。Slug 始终来自当前标题文本。`--remove` 会剥离 HTML 锚点、经典的 `{#id}` 后缀和 MDX 注释 ID，但不写入新的 ID。Slug 算法与常见的生态系统相匹配——`github`（默认）、`bitbucket`、`gitlab`、`pymdown`（可选的 Unicode 规范化 / 百分号编码标志）、`azure-devops`，以及 `mdx-comment`（github slug + MDX 注释输出）——因此锚点 ID 与现有工具（doctoc、PyMdown、Docusaurus 等）保持一致。`--dry-run` 报告将要进行的编辑而不实际写入。

在源文件处理之后，同一条命令会将这些英文 id 重新定位到每个区域设置已有的翻译 markdown（`resolveTranslatedOutputPath`）上。翻译后的标题永远不会重新生成 slug；标题中间的 `{#id}` / `{/* #id */}` 会被移回所选样式所期望的后缀（或 HTML 锚点）位置。缺失的区域设置文件会被跳过。

此命令 **不** 在 `translate-docs` 或 `sync` 中运行；当您希望在翻译或发布之前源文件中的片段 ID 稳定时，请显式运行它。

<a id="placeholder-protection"></a>
### 占位符保护

在翻译之前，敏感语法会被替换为不透明的令牌，以防止 LLM 损坏，按此顺序应用（恢复顺序相反）：

1. **围栏代码块**（三个或更多反引号或波浪号，包括一个更长的围栏包裹一个更短的围栏）——整个围栏，包括信息字符串，被替换为 <code v-pre>{{CDF_N}}</code> 并与其他结构化标记保持顺序。这会将 `::: code-group` 或 `::: tip` 等容器内的示例固定在原位。围栏信息字符串（VitePress 标签）保留源语言。未闭合的起始标记将保留为文本，以防止后续的容器结束标记被吞噬。
2. **标题ID后缀**（经典 `{#id}` / MDX `{/* #id */}` 在 ATX 标题末尾）——完全从行中剥离，并且**不**发送到模型。恢复后，它们会被重新固定到匹配标题的末尾，以便 Docusaurus 仍然能看到有效的 ID。标题中间的注释保留在文本中，并由后续的 MDX / `{#…}` 层处理。遮罩围栏内的标题不会被剥离。
3. **HTML 标签和注释**（`<strong>`、`<!-- ... -->` 等）——来自已知允许列表的小写 HTML 标签被替换为 <code v-pre>{{HTM_N}}</code> 标记。大写的 JSX 标签（`<Highlight>`、`<Tabs>`、`</Tab>`）由 MDX 层（步骤 6）单独处理。
4. **提示标记**（`:::note`、`:::`）——只有起始行上的指令前缀被替换为 <code v-pre>{{ADM_OPEN_N}}</code>；任何同行的标题都留给模型翻译。恢复时使用精确的原始文本。
5. **文档锚点**（HTML `<a id="…">`，以及标题中间残留的 Docusaurus `{#…}`）- 按原样保留。
6. **仅限 MDX 的结构**（`src/processors/mdx-placeholders.ts`）：
   - **MDX 注释**（`{/* … */}`，包括并非行尾后缀的标题中间的 `{/* #my-id */}`）替换为 <code v-pre>{{MDX_N}}</code>。
   - **大写的 JSX 标签**（`<Highlight>`、`<Tabs>`、`<TabItem>`、`<TOCInline />`、`</Highlight>`）- 作为 <code v-pre>{{MDX_N}}</code> 保留，其可翻译的字符串属性（`label`、`tooltip`、`aria-label`）在标签内被重写为 <code v-pre>{{JXA_N}}</code>，除非属性名称出现在 `docs[].protectAttributes` 中；`<Tabs values={[ { label: '…' } ]}>` 对象字面量内的 `label:`（可通过 `docs[].protectKeys` 跳过）以及 `<TabItem value="…">`（当不存在 `label` 属性时，跳过小写的 slug 式值）也会被提取。作为 `||JXA_N: …||` 行附加到段落，由 `restoreMdx` 合并回来。
   - **MDX 花括号表达式**（`{frontMatter.title}`、<code v-pre>style={{…}}</code>）- 深度感知匹配，替换为 <code v-pre>{{MDX_N}}</code>。
7. **Markdown URL**（`](url)`、`src="…"`）- 翻译后从映射中恢复。
8. **内联代码段**（`` `code` ``）和**粗体包裹的内联代码**（`**`code`**`）- 保留。
9. **Markdown 强调**（可选，为 CJK/RTL 区域设置自动启用）- 强调分隔符被屏蔽。

模型返回后，`translate-docs` 会恢复映射并验证段落：必须存在相同的双花括号令牌多重集，结构化令牌（<code v-pre>{{HTM_N}}</code>、告诫标记、<code v-pre>{{CDF_N}}</code>）必须保持其有序子序列（<code v-pre>{{ILC_N}}</code> / <code v-pre>{{URL_N}}</code> / <code v-pre>{{SE}}</code> 等内容令牌可以随词序移动），恢复的 HTML 标签类型必须与未受保护的源匹配，并且任何剩余的双花括号标识符必须已存在于源中（因此自创的令牌会失败）。文档提示还要求模型将每个令牌复制一次，保持结构化令牌的顺序，并且不要自创新的双花括号包装器；机械检查仍然具有权威性。

Astro 模板和 MDX JSX 的共享属性/键保护在 `src/processors/expression-attribute-protection.ts` 中实现，并由 `docs[].protectAttributes` 和 `docs[].protectKeys` 按块驱动（参见 [保护属性 / 保护键](/zh-Hans/reference/configuration#protectattributes-protectkeys)）。

<a id="cache-translationcache"></a>
### 缓存（`TranslationCache`）

SQLite 数据库（通过 `node:sqlite`）存储行，键由 `(source_hash, locale)` 加上 `translated_text`、`model`、`filepath`、`last_hit_at` 和相关字段组成。哈希值是规范化内容（折叠空格后）的前 16 个十六进制字符的 SHA-256。

每次运行时，都会根据哈希值 × 语言环境查找段。只有缓存未命中才会发送到 LLM。翻译完成后，将为当前翻译范围中未命中的段行重置 `last_hit_at`。文档翻译期间成功的缓存命中会清除该段的陈旧 `translation_failures` 行。

`cleanup` 首先运行 `sync --force-update`，然后：

- 移除陈旧的段行（null `last_hit_at` / 空文件路径）；
- 当解析的源路径在磁盘上缺失时，清理 `file_tracking` 键（`doc-block:…`、`json-block:…`、`svg-files:…` 等）；
- 移除元数据文件路径指向缺失文件的翻译行；
- 清理孤立的 `translation_failures` 行；
- 清理解析的源路径在磁盘上缺失的孤立 `markdown_source_issues` 行；
- 删除配置中不存在的语言环境的缓存行（`sourceLocale`、根 `targetLocales` 以及任何每个块的 `docs[]` / `json[]` `targetLocales`；仅限 SQLite — 使用 `purge-locale` 删除生成的文件）。

它不会备份 `cache.db`，除非传入 `--backup <path>`，这会首先将备份写入该路径。

计费的模型调用（已接受的翻译和已丢弃的重试）存储在 `api_calls` 中。在执行记录调用的命令后，超过 7 个 UTC 日历日的明细行将汇总到月度 `api_totals` 中。`usage` 和仪表板的“使用量与成本”视图会合并这两个表。请参阅[使用量与成本](/zh-Hans/guide/translation-dashboard/usage)。

术语表 `Context` 注释和 `glossary.contextFiles` 会被指纹化 (`prompt_context_hash`) 并注入到 UI、文档、JSON、SVG 和校对提示词中。更改该指南将导致匹配的缓存片段和文件跟踪行在下次运行时失效。仪表板 `user-edited` 缓存行会被保留。仅更改非强制行上的首选术语表翻译会保留现有缓存，直到 `--force` / `--force-update`。`Force` 行仅在源文本包含该术语且存储的文本尚未包含强制翻译时才会错过缓存，并且对于输出中仍缺少该术语的文件，将拒绝跳过未更改的文件。在该行上将 `Context` 留空；上下文注释仍会刷新整个区域设置。文档提示词包含一个术语表序言，要求引用的 UI 标签使用目录措辞，并禁止保留英文标签。引用标签规则和散文变格规则是分开的：引用标签保持目录形式，而句子中的标题大小写可以变格。诸如印地语之类的原生脚本区域设置也要求用户可见的 UI 标签使用目标脚本。Markdown 还会拒绝丢弃已引用的两到五个单词的 UI 标签（目录键或种子标签形状的前缀）的翻译片段。引用是指粗体、内联代码、作为标签的标题，或仅为该标签的行。包含该术语的较长标题仅在翻译后的标题中仍保留英文短语时才会发出警告。诸如 `1 day` 这样作为整个内联代码表格单元格的持续时间样本将保持为提示。句子中的标题大小写是一个提示，因此翻译可以变格（印地语 `Cursor account` 可能变为 `कर्सर खाते` 而不是字典形式 `कर्सर खाता`）。诸如 `Sign in` 这样的单个内容词标签将保持为提示。检查会忽略翻译中的大小写，因此句子中的小写标签在源文本引用它时仍然有效。使用相同单词的普通散文可以对其进行变格。种子前缀必须是一个大写标签，其共享翻译是一个不带占位符的短语；句子词干不是种子。该检查会重试剩余配置的模型，并且不会拆分片段。每次锁定标签重试以及缓存仍未命中标签时的术语表审查重新翻译，都会指明缺失的英文标签和所需的目录翻译。

`translate-docs` 命令也使用 **文件追踪**，因此对于具有现有最新输出且未更改的源文件，可以完全跳过处理工作。`--check-cache` 会重新打开每个区域设置，以便重新验证缓存的片段；`--force-update` 会为每个区域设置重新运行文件处理，同时仍使用片段缓存；`--force` 会清除文件追踪并绕过 API 翻译的片段缓存读取。当模型尝试处理的 Markdown 片段未通过 AST 验证时，`translate-docs` 可以逐步拆分该片段并重试较小的部分（`docs[].segmentSplitting.qualityRetrySplit`，默认开启）。如果连续三次出现相同的质量错误，则会提前结束该模型列表。有关完整标志表，请参阅 [Documents — cache behaviour and flags](/zh-Hans/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags) 。

**批量提示格式：** `translate-docs --prompt-format` 仅为 `LlmClient.translateDocumentBatch` 选择 XML (`<seg>` / `<t>`) 或 JSON 数组/对象形状；提取、占位符和验证保持不变。请参阅 [批量提示格式](/zh-Hans/guide/documents/cli-options#batch-prompt-format)。

<a id="output-path-resolution"></a>
### 输出路径解析

`resolveDocumentationOutputPath(config, cwd, locale, relPath, kind)` 将相对于源的路径映射到输出路径：

- `nested` 样式（默认）：用于 Markdown 的 `{outputDir}/{locale}/{relPath}`。
- `doc-system` 样式：在 `docsRoot` 下，输出使用 `{outputDir}/{locale}/[localeSubpath/]{relativeToDocsRoot}`；`docsRoot` 之外的路径回退到嵌套布局。别名：`docusaurus`（默认 `localeSubpath` = Docusaurus 插件路径）、`astro-starlight`（默认空 `localeSubpath`）、`vitepress`（与 `doc-system` 相同，但 `localeSubpath` 为空；保留 BCP-47 文件夹大小写）。
- `flat` 样式：`{outputDir}/{stem}.{locale}{extension}`。当 `flatPreserveRelativeDir` 为 `true` 时，源子目录保留在 `outputDir` 下。
- **自定义** `pathTemplate`：任何使用 `{outputDir}`、`{locale}`、`{LOCALE}`、`{relPath}`、`{stem}`、`{basename}`、`{extension}`、`{docsRoot}`、`{relativeToDocsRoot}` 的 Markdown 布局。
- **自定义** `jsonPathTemplate`：为 JSON 标签文件提供单独的自定义布局，使用相同的占位符。
- `linkRewriteDocsRoot` 帮助扁平链接重写器在翻译输出位于非默认项目根目录的其他位置时计算正确的路径前缀。

<a id="flat-link-rewriting"></a>
### 扁平链接重写

当 `docsOutput.style === "flat"` 时，翻译后的 markdown 文件会带有区域设置后缀放置在源文件旁边。页面之间的相对链接会被重写，使 `readme.de.md` 中的 `[Guide](./guide.md)` 指向 `guide.de.md`。由 `rewriteRelativeLinks` 控制（对于没有自定义 `pathTemplate` 的扁平样式自动启用）。同一遍处理会在 `postProcessing.regexAdjustments` 运行之前，为非 markdown 资产 URL 添加按文件深度的前缀 — 参见[扁平链接重写器](/zh-Hans/guide/images-and-screenshots/link-rewriting#the-flat-link-rewriter-and-two-step-flow)。

---

<a id="json-internals"></a>
## JSON 内部结构

| 步骤 | 组件 | 结果 |
| --- | --- | --- |
| 1 | `json[].contentPaths` | 文件已解析（文件、目录或 glob） |
| 2 | `NestedJsonExtractor` | 由 `keyPolicy` 选择的字符串叶子（点路径 + minimatch） |
| 3 | `PlaceholderHandler` + 批处理 + `TranslationCache` | 缓存命中 → 跳过；未命中 → `LlmClient.translateDocumentBatch`（共享 SQLite） |
| 4 | `NestedJsonExtractor.reassemble` | 通过 `expandJsonBlockOutputPath(outputPathTemplate)` 输出文件 |

- `NestedJsonExtractor` (`src/extractors/nested-json-extractor.ts`) 遍历任意嵌套的 JSON，并为每个可翻译的字符串叶子发出一个段。`keyPolicy.mode` (`allowlist`、`denylist` 或 `both`) 使用点表示法（如 `slug` 这样的裸名称匹配最终的键段）通过 minimatch 过滤路径。
- 缓存文件跟踪在 `file_tracking` 中使用 `json-block:{blockIndex}:{projectRelPath}`（与文档和 SVG 使用相同的 `cacheDir`）。
- **不**适用于 Docusaurus `write-translations` 目录（`{ message, description }` 形状）— 那些使用文档（`docs[].docusaurusCatalogDir` + `JsonExtractor` 在 `translate-docs` 内部）。
- **不**适用于 `t()` UI 字符串 — UI 字符串（`strings.json` + 扁平包）。
- CLI：`translate-json`；编排在 `src/cli/translate-json-run.ts` 中。初始化模板：`ui-json-bundles`。

---

<a id="shared-infrastructure"></a>
## 共享基础设施

<a id="llmclient"></a>
### `LlmClient`

基于 Vercel AI SDK（`ai` + `@ai-sdk/openai-compatible`）构建的提供商无关的聊天客户端。它从 `provider` / `providers` 解析活动提供商，为该提供商的 `baseUrl` + API 密钥构建一个 OpenAI 兼容的客户端（`createOpenAICompatible`），并通过 `generateText` 路由所有调用。`OpenRouterClient` 保留为已弃用的别名。关键行为：

- **模型回退**：按顺序尝试已解析列表中的每个模型；在请求或解析失败时回退。每个目标语言环境都有其自己的已解析链：如果已配置，则`localeModels(locale)`优先，然后是`uiModels`（仅限UI管道），然后是`translationModels`。文档、JSON和SVG翻译会为每个语言环境创建一个使用非UI链的客户端。`bench-models`命令会为每个已配置ID构建一个单模型客户端（`translationModels`、`uiModels`和`localeModels`的并集；`translationModels: [id]`，无回退），以便独立地对每个模型进行计时和定价。
- **请求超时**：活动提供商上的`requestTimeout`（秒）或`requestTimeoutMs`，否则使用配置顶部的相同键（默认120秒），通过`AbortSignal.timeout`中止每个请求。当CLI为`check-models`（任何提供商）加载提供商的模型列表时，相同的值也适用于`GET /models`。仅当活动提供商为OpenRouter时，才会运行用于删除未知模型ID的可选预检过滤器。
- **OpenRouter附加功能**（仅当`openrouter`处于活动状态时）：通过`provider`请求字段和`HTTP-Referer` / `X-Title`标头进行吞吐量路由。每个提供商都会报告令牌使用情况。OpenRouter和Cheaper Inference还会返回已计费的美元金额（`usage.cost`；Cheaper Inference回退到`cheaper_inference.billing.billed_cost_usd`）。当提供商省略该金额时，美元成本将根据`providers.<name>.modelPricing`、然后是提供商范围的`pricing`默认值、然后是models.dev的输入和输出标价计算，并存储在`api_calls`行中。提供商报告的成本（包括`0`）永远不会被替换。未知成本保持未设置状态。对调用进行定价时，仅读取`<cacheDir>/benchmark-scores.json`的models.dev切片；它不会下载languagebench或Arena文件。
- **调试流量日志**：如果设置了`debugTrafficFilePath`，则将请求和响应JSON附加到文件中（编程方式）。CLI `--debug-failed`会在`cacheDir`下写入`FAILED-TRANSLATION`文件，其中包含系统/用户提示、原始助手回复以及失败的UI、文档、JSON和SVG翻译检查尝试的验证错误。提供商API/空正文失败会在控制台打印，而不是转储仅包含提示的文件。

`suggest-models`和仪表盘中的“模型”选项卡不会调用LLM。它们根据语言基准ChrF和LMArena Arena评分，为活跃提供商的聊天目录生成质量指数。价格采用3:1混合的每百万令牌美元费率（依次为目录、models.dev、语言基准）。`--quality`按指数排序；`--price`遍历质量-价格帕累托前沿。它们可选择替换`providers.<name>.translationModels`。聚合数据位于`<cacheDir>/benchmark-scores.json`中。请参阅[AI模型](/zh-Hans/guide/ai-models)和[suggest-models](/zh-Hans/reference/cli-commands/models#suggest-models)。

<a id="config-loading"></a>
### 加载配置

`loadI18nConfigFromFile(configPath, cwd)` 管道：

1. 读取并解析 `ai-i18n-tools.config.json` (JSON)。
2. `mergeWithDefaults` - 与 `defaultI18nConfigPartial` 深度合并，并将任何 `docs[].sourceFiles` 条目合并到 `contentPaths` 中。
3. `expandTargetLocalesFileReferenceInRawInput` - 将 `targetLocales` 强制转换为数组并拒绝类路径条目（必须是 BCP-47 代码，而不是指向 `ui-languages.json` 的路径）；在 `mergeWithDefaults` 期间 `languagesManifestPath` 默认为 `{ui.flatOutputDir}/ui-languages.json`。
4. `expandDocumentationTargetLocalesInRawInput` - 对每个 `docs[].targetLocales` 条目执行相同操作。
5. `expandJsonTargetLocalesInRawInput` - 每个 `json[].targetLocales` 条目都相同。
6. `parseI18nConfig` - Zod 验证 + `validateI18nBusinessRules`。
7. `applyProviderOverrideToRawInput` - 当 `-P` / `--provider` 在 CLI 上传递时。
8. `applyEnvOverrides` - 设置时应用 `OPENROUTER_BASE_URL`、`OLLAMA_BASE_URL`、`I18N_SOURCE_LOCALE` 和 `I18N_TARGET_LOCALES` (API 密钥在 `LlmClient` 内部按提供程序单独解析)。
9. `augmentConfigWithUiLanguagesMaster` - 从捆绑的主目录中附加清单显示名称。
10. `assertEffectiveLocalesInUiLanguagesMaster` - 在适用时根据主目录验证区域设置代码。

`init` 从 `initConfigTemplates` 写入入门配置：`ui-markdown`（UI 字符串和一个扁平的 README 块）、`docs-markdown`（仅 README 和 Markdown）、`ui-docusaurus`、`ui-starlight`、`ui-vitepress`（VitePress 文档 + `vitepressThemeCatalog`）、`ui-nextra`（Nextra 文档 + `nextraDictionaryPath`）、`ui-astro-website`（纯 Astro UI；添加 `docs[]` 以进行 `.astro` 页面翻译）、`ui-json-bundles`（仅 JSON `json[]`）、`ui-python`、`ui-python-gettext`、`ui-python-django` 和 `ui-python-flask`。`--with-readme` 会将相同的 README 块附加到任何尚未列出 `README.md` 的模板，并开启 `translateDocs`。请参阅 [UI 字符串 — 初始化](/zh-Hans/guide/ui-strings/#step-1-initialise)、[将 i18n 添加到你的 README 和 Markdown 文档](/zh-Hans/guide/add-i18n-to-readme) 和 [Python 应用程序](/zh-Hans/guide/ui-strings/python)。

<a id="logger"></a>
### 日志记录器

`Logger` 支持 `debug`、`info`、`warn`、`error` 级别，并带有 ANSI 颜色输出。详细模式（`-v`）启用 `debug`。当设置了 `logFilePath` 时，日志行也会写入该文件。

<a id="self-localisation-tool-ui"></a>
### 自我本地化（工具UI）

该工具将其自身的 UI — 命令行界面帮助、高流量日志/摘要/错误消息以及翻译仪表盘 — 与其为您翻译的内容分开进行本地化。

- **区域设置解析** (`resolveUiLocale` 在 `src/core/ui-locale.ts` 中)：从 `-L` / `--ui-lang` > `AI_I18N_LANG` > 配置 `uiLanguage` > 主机操作系统区域设置 (`Intl.DateTimeFormat().resolvedOptions().locale`) 中选择 UI 区域设置。候选值经过标准化，并与已发布的包集进行精确匹配或通过最接近的变体进行匹配（例如 `pt-PT` → `pt-BR`，`en-US` → `en-GB`），最后回退到源区域设置 (`en-GB`)。CLI 在构建帮助信息之前（预解析 argv 扫描）解析一次，并在加载配置后再次解析，以便 `uiLanguage` 生效（标志和环境变量仍然优先）。
- **运行时** (`src/i18n/index.ts`)：一个带有 <code v-pre>{{name}}</code> 插值的最小化 `t(source, vars)`，通过英语源字符串针对 `src/i18n/locales/<code>.json` 中的扁平化各区域设置包进行键控（在构建时复制到 `dist/i18n/locales`）。带有 `plurals: true` 的调用会从该包的 `<hash>_<form>` 键中选择 CLDR 基数形式，包括源区域设置文件。缺失的键或包将返回源文本。普通字符串保持“键即默认值”——它们没有哈希查找。一条消息只能对一个计数进行复数化；第二个计数的名词是日志或仪表板中连接的单独 `t()` 调用。
- **仪表板**：服务器公开 `GET /api/ui-i18n`，为已解析的 UI 区域设置返回 `{ locale, dir, bundle }`；前端设置 `<html lang>` / `dir`，通过 `data-i18n*` 属性本地化静态标记，并从同一个包中解析复数调用。
- **内部使用**：这些包由 `pnpm i18n:self` (`sync-ui --ui-block src/i18n/strings.json`) 生成，它提取并翻译 `ai-i18n-tools.config.json` 中的 CLI 和仪表板 `ui` 块。目录键来自 `src/cli/` 和 `src/i18n/` 中的 `t()` 调用，以及 `src/dashboard-app/index.html` 中仪表板的 `data-i18n*` 标记。

---

<a id="extension-points"></a>
## 扩展点

<a id="custom-function-names-ui-extraction"></a>
### 自定义函数名称（UI 提取）

通过配置添加非标准翻译函数名称：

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

（`ui.reactExtractor` 是 `ui.uiExtractor` 的完全支持的别名。）

将 `.html` / `.htm` 添加到 `extensions` 中，以便在 `extract` 期间扫描 HTML 标记属性。`ui.uiExtractor.htmlI18nAttributes` 是可选的，默认为 `["data-i18n", "data-i18n-title", "data-i18n-placeholder"]`；`data-i18n` 映射到元素 `textContent`，而 `data-i18n-<attr>` 映射到该属性的值（例如 `data-i18n-aria-label`）。

<a id="custom-extractors"></a>
### 自定义提取器

实现包中的 `ContentExtractor`：

```ts
import { BaseExtractor, type Segment } from 'ai-i18n-tools';

class MyExtractor extends BaseExtractor {
  readonly name = 'my-format';
  canHandle(filepath: string) { return filepath.endsWith('.myext'); }
  extract(content: string, filepath: string): Segment[] { /* … */ }
  reassemble(segments: Segment[], translations: Map<string, string>): string { /* … */ }
}
```

通过扩展从 `'ai-i18n-tools'` 导出的公共提取器类来注册自定义提取器 (例如子类 `MarkdownExtractor`)。CLI 在内部连接内置提取器；不支持深度导入 `doc-translate.ts`。

<a id="custom-output-paths"></a>
### 自定义输出路径

对任何文件布局都使用 `docsOutput.pathTemplate`：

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
## 源目录结构

<details>
<summary>完整 <code>src/</code> 布局 (文件级参考)</summary>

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
