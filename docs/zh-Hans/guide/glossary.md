<a id="glossary"></a>
# 词汇表

术语表确保了所有翻译中产品术语的一致性。用户可以在一种或多种语言中定义术语的翻译，从而让 AI 模型使用这种预定义的翻译，而不是自行选择。它还可以用于在翻译成其他语言时，保持某些术语（例如产品名称）不变。

系统会向模型发送两种类型的指导：

- `glossary.userGlossary` 中的**术语行**（对于文档、JSON 和 SVG，还包括启用了 `uiGlossary` 的每个 `ui` 块中的现有 UI 翻译）。仅当该源术语出现在待翻译文本中时，才会包含对应行。
- `glossary.contextFiles` 中的**项目上下文文件**。完整说明会注入到每个 UI、文档、JSON、SVG 和校对提示中。该部分见[下文](#project-context-files)。

<a id="how-the-glossary-works"></a>
## 术语表的工作原理

<a id="where-terms-come-from"></a>
### 术语的来源

| 来源 | 配置 | 使用方 |
| --- | --- | --- |
| UI 目录 | `ui[].uiGlossary`（布尔值，默认值为 `true`）— 该块的 `stringsJson` | `translate-docs`、`translate-json`、`translate-svg` |
| 用户 CSV | `glossary.userGlossary` | `translate-ui`、`proofread-ui`、`translate-docs`、`translate-json`、`translate-svg` |

`init` 将 `glossary.userGlossary` 指向 `glossary-user.csv`，并且不创建该文件。当它缺失时，运行 `glossary-generate`，并在第一个 `translate-ui` 之前将领域术语放入其中。对未更改字符串的第二次翻译可能会有不同的措辞。术语表确保两次运行一致。

启用了 `uiGlossary: true` 的块会复用已存储在其 `strings.json` 中的翻译作为提示，从而使文档、JSON 和 SVG 与 UI 保持一致。`translate-ui` 和 `proofread-ui` 不会读取这些目录——它们仅从用户 CSV 中获取提示，因此错误的 UI 翻译不会被作为首选术语反馈回去。对于不应影响其他流水线的块，请将 `uiGlossary` 设置为 `false`。当多个块共享同一个源术语时，排在前面的块会填充某个语言区域，而排在后面的块仅补充仍然缺失的语言区域。用户 CSV 的优先级高于任何 UI 目录。如果某行的 `locale` 为特定代码，则会同时替换该语言区域的 `*` 行和 UI 目录翻译。如果 `locale` 为 `*`，则会将同一翻译应用于所有尚未从 UI 目录获取翻译的目标语言区域。

紧凑的 UI 标签缩写（如带有尾随点的 `Alm.`，或简短的单词元压缩如 `Size` → `Tam`）仍可用于 UI 翻译。文档提示会跳过它们，因此它们不会促使模型在 markdown 或 MDX 中生成虚构的 <code v-pre>{{…}}</code> 词元。

当两个或更多目录键共享的多词前缀尚未是键时，该前缀将作为其自身的术语添加。对于每个区域设置，翻译是这些目录翻译的共享开头，在词边界处截断，并且仅当该共享开头至少有四个字符时。当两个德语字符串都以 `Cursor-Modelle` 开头时，`Cursor Models run out` 和 `Cursor Models at renewal` 可以产生 `Cursor Models`。相同源的用户 CSV 行会替换该种子翻译。

<a id="when-a-term-is-sent"></a>
### 何时发送术语

匹配不区分大小写，并在词边界（空格或标点符号）处停止。优先匹配较长的术语，并丢弃重叠的匹配项。当术语与当前批次匹配时，提示词会接收到类似 `"dashboard" → "Tableau"` 的提示。如果该行包含 **Context** 注释，则仅针对该匹配项附加该注释。

**上下文**是源语言使用指南（该术语的含义或如何使用它）。它不是翻译。更改 **上下文** 备注或任何 `glossary.contextFiles` 内容，会在下次运行时刷新受影响区域设置的缓存翻译 — 您不需要 `--force`。仅更改非 **强制** 行上的首选 **翻译** 会保留现有缓存，直到您传递 `--force` 或 `--force-update`。**强制** 行（新建、编辑或清除）仅在源包含该术语的段中缓存未命中，并且仅当存储的文本尚未包含强制翻译时。对于此窄范围刷新，请将该行上的 **上下文** 留空；上下文备注仍然会刷新整个区域设置。您在仪表板中编辑的行将保持为 `user-edited`。

文档提示前言需匹配术语表提示，并附带强制用词说明：引用的 UI 标签必须使用目录中的译文，且不得保留英文标签。引用的标签是指整个加粗跨度、作为标签的标题、作为标签的 Markdown 链接文本、行内代码，或仅包含该标签的行。提示要求模型保留目录用词及周围的标记，仅更改标签周围的标点符号。句子中的标题大小写属于普通散文，因此翻译时可以进行词形变化（例如印地语 `Cursor account` 可能变为 `कर्सर खाते` 而非字典形式 `कर्सर खाता`）。该散文规则不适用于引用的标签。需要原生脚本的语言环境（如印地语）也要求模型以该脚本编写用户可见的 UI 标签；拉丁字母仅允许用于占位符、代码、URL、文件名和术语表中的品牌名称。

Markdown 翻译检查会核对两到五个字的 UI 标签，前提是源文本将其作为整个加粗或行内代码跨度引用，或者作为仅包含该标签的标题或行。包含该术语的较长加粗短语仅作为提示，因此 `**Ask for target language**` 不需要 `Target language` 的目录形式。包含该术语的较长标题仅在翻译后的标题中仍保留英文短语时才会发出警告；对该标题的改写仅作为提示。诸如 `1 day` 这样作为整个行内代码表格单元格的持续时间样本仅作为提示。单字提示仍可进行词形变化。非 UI 标签的用户 CSV 提示仅作为提示。检查会忽略大小写并查找作为子字符串的目录用词，因此词形变化后的形式仍可能无法匹配。德语目标语言也接受大写的目录拼写（`Größe` 作为 `GRÖSSE`）。行内代码会原样恢复，因此反引号内保留的真实英文 UI 标签通常需要更改源标记，而非再次重试模型。系统会尝试剩余配置的模型，直到其中一个保留了目录用词或模型列表用尽，且不会因标签缺失而拆分段落。每次锁定标签的重试都会指明缺失的英文标签和所需的目录译文。术语表审查重译在缓存文本仍缺失标签时执行相同操作。如果这些尝试仅在该检查中失败，运行将保留错误最少的尝试，写入文档，并缓存带有术语表标签警告的段落。当唯一的问题是该警告时，退出代码保持为 0。

在 `translate-docs` 或 `sync` 结束且启用文档功能时，即使跳过了所有文件，CLI 也会打印一条项目范围的术语表审查警告，例如 `114 open segments (1 new this run) · 3 decisions need review`。在 `sync` 上，该警告是每个流水线完成后整体摘要的一部分。开放的片段和缺失的标签会分别计数。当前报告位于 `cacheDir` 下的 `glossary-review-current.md`。带时间戳的 `glossary-review-*.md` 快照可按需获取。请使用 `glossary-review report`（代理使用 `--json`）或仪表板的 **Glossary Review** 选项卡查看积压工作。如果您无法阅读所有目标语言，请运行 `glossary-review check` 或在该选项卡上使用 **Ask a model to review**。配置的模型会将每个开放的警告分类为误报、漏报或不确定，并将 `glossary-review-llm.md` 写入 `cacheDir` 下，同时打印一份摘要表格。传递 `--model <id>` 以使用一个模型进行审查，这与仪表板模型菜单中的选择相同。打开该 Markdown 报告以查看源文本、翻译和原因。`glossary-review check` 会自动确认模型判定为误报的内容，因此您只需处理漏报和不确定的情况。`--no-apply-acks` 会保留误报状态。`--apply-fixes` 仅在通过常规验证时才会保存建议的更正。不确定的情况将保持开放状态。仪表板的 **Ask a model to review** 操作仍会将判定结果作为建议显示，直到您确认它们为止。此检查会调用模型，可能会产生费用。

确认操作会针对特定的文档、区域设置、源语言、选定的译文和预期术语消除一个误报。更正操作会存储一个段落的已批准用语，并在缓存或模型选择之前应用，包括 `--force` 和全新检出。这两种操作都不会创建 `glossary.labelCheckSkips` 规则。通过的检查会自动解决。不确定的情况请保持打开状态。

`glossary.labelCheckSkips` 仍然是一个术语、区域设置和可选的文件通配符豁免。每个条目命名英文 `term`、要跳过的 `locales`（`*` 表示每个区域设置）以及可选的 `files` 通配符。该术语仍然是一个提示建议。`--recheck-glossary-warnings` 会再次翻译标记的段落，并在检查通过后清除标记。`--force` 会将其与所有其他段落一起重新翻译，然后重新应用任何已保存的更正。缓存的 Markdown 在文件处理时会重新检查（`--force-update`）；文件跟踪跳过的文件将保持原样，直到该文件中的 **Force** 术语在输出中缺失、保存的审查决定需要刷新输出，或者 `--recheck-glossary-warnings` 打开了一个包含已标记段落的文件。无论该标签在何处被引用，包括翻译后的产品名称，都要求使用与源文本不同的目录翻译。仅当该术语未出现在标题 ID、文件名、URL、代码块示例或作为普通单词出现时，才通过翻译等于源文本的 **Force** 行保留源拼写。否则，请使用非强制行和 **Context** 注释；注释不能保证用语。

保存的决定存储在项目配置旁边的 `glossary-review.json` 中。当团队需要共享确认和更正时，请提交该文件。源文件的编辑、删除或移动会停止旧决定的应用；仅在审查当前段落后才附加它。更改相关的术语表术语会暂停匹配的更正，保留旧用语以供审查，并在下一次翻译时使用新术语。`glossary-review audit` 会扫描当前源文件。`glossary-review prune` 会预览未使用的决定，并仅在完整扫描后使用 `--yes` 删除它们。

<a id="force"></a>
### 强制

当 **Force** 为 `true`、`yes` 或 `1` 时，源术语会在模型看到之前从原始片段中取出，并在之后写回首选翻译。该替换操作在屏蔽代码块、标题 ID、HTML、URL、图像路径和行内代码之前运行，因此屏蔽操作会保留重写后的范围。`homepage-summary.png` 将变为 `Homepage-summary.png`。用词是精确的，而非建议。同样适用最长匹配规则。

匹配项的两侧需要空格或标点符号。`-` 和 `#` 符合条件，因此术语可以在别名 (slug) 和文件名内匹配。匹配忽略大小写，因此强制使用 Homepage 也会重写“the docs homepage”。两侧有字母则不匹配（`gethomepage.dev`）。

不要强制使用出现在标题 ID、文件名、URL、代码块示例或普通单词中的术语。请使用非强制行加上 **Context** 注释，并说明该注释不能保证最终用词。单字提示仍可能发生词形变化。当模型应优先选择该翻译但仍允许词形变化时，请将 **Force** 留空（或设为 `false`）。在 **Force** 行上，将 **Context** 留空以进行窄范围刷新。**Context** 注释会刷新该区域设置中每个缓存的片段。

<a id="generate-a-glossary"></a>
## 生成术语表

`glossary-generate` 会写入一个带有标准表头的空 CSV。它使用配置中的 `glossary.userGlossary`，如果未设置该键，则使用 `glossary-user.csv`。它拒绝覆盖已存在的文件（退出代码 **1**）。

```bash
ai-i18n-tools glossary-generate
# or: ai-i18n-tools glossary-generate -o i18n/glossary.csv
```

将配置指向该文件：

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv"
  }
}
```

您也可以直接从仪表板创建 CSV 术语表文件。在 [术语表](/zh-Hans/guide/translation-dashboard/glossary) 选项卡上首次执行 **添加** 操作时，如果指定了 `glossary.userGlossary` 且该文件尚不存在，系统将创建该文件。当 `glossary.autoAddUserEditedToGlossary` 为 `true`（默认值）时，在仪表板中更正 UI 字符串可以在下一次 `translate-ui` 运行期间将该更改添加到 CSV 中。仪表板还可用作 CSV 术语表的编辑器，允许您在 UI 中添加、编辑或筛选行。

<a id="csv-columns"></a>
## CSV列

表头行：

```text
Original language string,locale,Translation,Force,Context
```

可以使用 `en` 或 `English` 代替 `Original language string`。可以使用 `Notes` 代替 `Context`。要将 **Force** 或 **Context** 添加到现有文件，请先将这些列添加到标题行。更长的行将被拒绝。

| 列 | 含义 |
| --- | --- |
| **原始语言字符串** | 源语言区域中的源术语或短语 |
| **语言区域** | 目标语言区域代码，或表示所有目标的 `*` |
| **翻译** | 首选翻译 |
| **强制** | 使用 `true`、`yes` 或 `1` 来强制要求此措辞；否则仅作为提示 |
| **上下文** | 可选的源语言说明。仅在匹配此术语时发送 |

<a id="examples"></a>
## 示例

每个语言区域对应一个产品术语、一个强制使用的德语标签，以及一行用于解释模型可能会按字面意思理解的词语的法语内容：

```csv
"Original language string","locale","Translation","Force","Context"
"dashboard","*","Tableau","false","The analytics home, not a vehicle panel"
"Save","de","Speichern","true",""
"workspace","fr","espace de travail","false","A user's project container, not an office"
```

结合项目简报：

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"],
    "contextMaxChars": 12000
  }
}
```

字段参考：[`glossary` in Configuration](/zh-Hans/reference/configuration#glossary)。命令参考：[`glossary-generate`](/zh-Hans/reference/cli-commands/tools#glossary-generate) 和 [`glossary-review`](/zh-Hans/reference/cli-commands/tools#glossary-review)。

<a id="project-context-files"></a>
## 项目上下文文件

`glossary.contextFiles` 用于存放不适合放在单个 CSV 行中的产品级指南：产品是什么、面向谁、语气，以及容易误译的术语。将配置指向一个或多个相对于 cwd 的 `.md` / `.txt` 文件；它们会按列出顺序拼接，并注入到每个 UI、文档、JSON、SVG 和校对提示词中。

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"]
  }
}
```

用**源语言环境**编写简报，将其长度控制在远低于 `glossary.contextMaxChars`（默认为 `12000`）的范围内，并将其存储在 `docs[].contentPaths` 之外，除非你也希望翻译该文件。请参阅[配置中的 `glossary`](/zh-Hans/reference/configuration#glossary)。

<a id="generate-a-context-file-with-an-ai-agent"></a>
### 使用 AI 代理生成上下文文件

让代理（Cursor、Claude Code、Copilot 等）读取代码库并编写简报。粘贴如下提示词：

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

在下一次 `sync` / `translate-*` 运行前检查该文件。更改该文件会使该次运行中每个语言环境的缓存翻译失效，因此一旦质量达标，请保持简报稳定。
