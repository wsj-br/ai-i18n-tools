<a id="glossary"></a>
# 词汇表

**词汇表**选项卡用于编辑您的用户词汇表 CSV（配置中的 `glossary.userGlossary`）。此处的条目是 `translate-ui`、`proofread-ui` 和 `translate-docs` 的术语提示（通过共享词汇表）。紧凑的 UI 标签缩写（例如 `Size` → `Tam` / `Tam.`）会保留用于 UI 翻译，但在构建文档提示时会跳过，因此它们不会促使模型在 markdown/MDX 中编造 <code v-pre>{{…}}</code> 标记。

当未配置`glossary.userGlossary`时，该选项卡将隐藏。

<a id="csv-columns"></a>
## CSV列

| 列 | 含义 |
| --- | --- |
| **原始语言字符串** | 源术语或短语 |
| **区域设置** | 目标区域设置，或所有区域设置的`*` |
| **翻译** | 首选翻译 |
| **上下文** | 对预期含义或用法的可选源语言解释。仅在此术语与当前批次匹配时发送。 |
| **强制** | 选中时，该术语必须完全按给定方式翻译 |

<a id="add-a-row"></a>
## 添加行

该页面将 **添加行** 和 **筛选器** 分组。使用 **添加行** 卡片：

1. 输入**原文**、**区域设置**（`*` 或目标区域设置代码）和**翻译**。
2. 可选地添加**上下文**（用法说明）并勾选**强制**。
3. 点击**添加**。

如果CSV文件尚不存在，则在首次添加时创建。

<a id="edit-or-delete"></a>
## 编辑或删除

- **内联编辑** — 直接在表格中更改字段，然后点击该行上的**保存**。
- **删除** — 使用删除控件删除一行。

更改将在下次运行 `translate-ui`、`proofread-ui`、`translate-docs` 或 `sync` 时生效。编辑 **上下文** 说明（或配置中的 `glossary.contextFiles`）会自动刷新受影响区域设置的缓存翻译——你不需要 `--force`。

<a id="label-check-skips"></a>
## 标签检查跳过

在 CSV 表格下方，**标签检查跳过** 卡片可编辑项目配置中的 `glossary.labelCheckSkips`。每一行都会针对一个英语术语和一个或多个区域设置关闭锁定的界面标签检查。可选的文件全局匹配模式可将跳过范围限制为匹配的文档。该术语将保留为提示信息。

从该面板添加一行，或在错误为 `Glossary label missing` 的“失败”行上使用 **添加跳过**。保存操作会写入配置，并在其旁边留下一个带时间戳的 `.backup.json`。下一次 `translate-docs` 或 `sync` 运行将使用该列表。标记的缓存行会通过 `--recheck-glossary-warnings` 进行重试。分段确认和更正请参阅 [术语表审查](/zh-Hans/guide/translation-dashboard/glossary-review)。

将上下文文件保留为简洁的 Markdown 或纯文本摘要，并置于已翻译的 `docs[]` 树之外。该文本会在每次匹配的请求中发送给 LLM；请勿包含机密信息或个人数据。有关如何构建这些文件和 CSV 的说明，请参见[术语表](/zh-Hans/guide/glossary)。

<a id="filters"></a>
## 筛选器

按 **原始文本**、**区域设置**（包括 `*`）、**翻译文本** 或 **上下文** 子字符串进行筛选，然后按 **应用筛选器**、**Enter** 或 **清除**。

<a id="dashboard-edits-and-glossary-auto-add"></a>
## 仪表板编辑和词汇表自动添加

当您在 **界面字符串** 或 **UI 复数** 选项卡中修复界面字符串时，如果 `glossary.autoAddUserEditedToGlossary` 为 `true`，则下次运行 `translate-ui` 时可以将该修正自动添加到词汇表中。请使用“词汇表”选项卡来审查、调整或删除这些自动添加的行。
