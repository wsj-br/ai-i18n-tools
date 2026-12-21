<a id="failures-document-translation"></a>
# 失败（文档翻译）

“**失败**”选项卡仅用于**文档**翻译。它读取在段落无法成功翻译到某个区域设置时写入 SQLite 的失败记录，例如，模型输出为空或无效、翻译后验证错误（`AST mismatch`、占位符泄漏和类似的**质量**检查），或阻止进度的**致命**条件。

它能帮助您回答：*哪个源段落出了问题，针对哪个区域设置和模型，以及记录了什么错误文本？*

<a id="when-to-use-it"></a>
## 何时使用

- 在 `translate-docs` 或 `sync` 处理完错误、部分语言环境或混乱的日志后 — 排序和过滤失败，而不是仅仅滚动终端输出。
- 当你想要 **优先处理重做**时：按 **# 失败** 排序，以便重复失败的段落在重试中优先出现；这些是 **简化或重新格式化** 源 markdown 的强有力候选项。
- 当你需要 **确切段落** — 文件路径、行提示、源哈希和完整源文本 — 以便在你的代码库中编辑正确的段落。

<a id="why-source-edits-matter"></a>
## 源编辑为何重要

密集的内联标记（**粗体**与 `` `code` `` 混合、嵌套强调、包含许多跨度的长句）使得模型更难返回仍通过结构检查的翻译。具有**多个记录失败**的段落通常通过**重写或拆分**源（或将示例移到围栏代码块中）比通过对未更改的文本重新运行翻译更能得到改进。这与[复杂的 Markdown 和失败的质量检查](/zh-Hans/guide/documents/#complex-markdown-and-failed-quality-checks)一致。

<a id="how-to-use-the-tab"></a>
## 如何使用此选项卡

1. 在仪表板中打开 **Failures**。
2. 读取 **summary** 条栏 — 包含任何失败的片段，以及包含 **1**、**2** 或 **3+** 条失败记录的片段计数。
3. 使用标记为 **Filters** 的卡片：部分 **filename**、**locale**、**model**、**quality error**（值来自您的缓存）、**fatal only**、排序，以及可选的 **source hash**、**source text** 或 **error message** 子字符串 — 然后按 **Apply**、**Enter** 或 **Clear**。
4. 选择 **Sort: # Failures**（默认）或 **Sort: filepath + line #**。
5. 使用表格顶部或底部的分页功能。**点击一行**以展开完整源文本。**模型**列显示失败模型，并在可用时显示来自后续成功缓存条目的模型。
6. 🔗 链接控件会将文件/行提示记录到运行 `ai-i18n-tools dashboard` 的**终端**中。
7. 锁定的 UI 标签警告会在**术语表审查**中进行审核。错误为 `Glossary label missing` 的失败行仍然具有**添加跳过**功能，这会写入更广泛的 `glossary.labelCheckSkips` 条目。当仅有一个片段错误时，优先选择确认或更正。
8. 修复项目中的**源文件**，然后再次运行 `translate-docs` 或 `sync`。如果列表在成功运行后看起来**已过期**，请运行 `ai-i18n-tools sync --force-update` 并重新加载仪表板。术语表标签警告不会停止运行；请使用 `--recheck-glossary-warnings` 重新检查这些缓存的片段。

为了与 UI 并行进行基于文件的调试，请在 `translate-docs`、`translate-ui`、`translate-json`、`translate-svg` 或 `sync` 上传入全局 `--debug-failed`，以便在 `cacheDir` 下为每次被丢弃的模型尝试（提示词、原始输出、验证错误）写入一个 `FAILED-TRANSLATION` 文件，包括脚本回退警告——而不仅仅是在所有模型都失败时。参见[缓存行为和 `translate-docs` 标志](/zh-Hans/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags)。

<a id="failures-vs-markdown-issues"></a>
## 失败与 Markdown 问题

| | **失败** | **Markdown 问题** |
| --- | --- | --- |
| 记录时间 | 翻译期间（按区域设置） | 翻译之前（源扫描） |
| 典型原因 | 错误的模型输出、验证错误 | 不成对的强调、未闭合的代码跨度、链接外的粗体 |
| 修复 | 编辑源并重新翻译 | 修复源 Markdown，然后重新翻译 |

有关翻译前静态检查，请参阅[Markdown 问题](/zh-Hans/guide/translation-dashboard/markdown-issues)。
