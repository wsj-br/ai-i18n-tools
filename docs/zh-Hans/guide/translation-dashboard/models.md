<a id="models"></a>
# 模型

“**模型**”选项卡会对当前提供商的聊天模型进行排名，以便您选择 `translationModels`，而无需手动复制 ID。它使用的排名与 [`suggest-models`](/zh-Hans/reference/cli-commands/models#suggest-models) 中的排名相同。相关演练（包括该列表为何包含多个模型的原因）请参阅 [AI 模型](/zh-Hans/guide/ai-models)。

页面分为两个窗格。“**当前配置**”是为所选提供商存储的备用链。第一行优先尝试。“**建议**”是您可以查看、重新排序并写回的排名目录。更改提供商或优先级会重新加载两个窗格。目录中缺失的已配置 ID 仍会显示在“**当前配置**”中，并标记为不在目录中。

标签栏位于窗格上方。**Project** 是 `translationModels` 排名，其标题复选框默认为 8。每个 `localeModels` 条目都是一个独立的标签页。**+** 会请求 BCP-47 标签，提供项目的目标语言区域，并在不写入配置的情况下打开该标签页。语言区域标签页按映射语言代码的译入语 ChrF 进行排名（`zh-Hans` 使用 `zh`；`zh-Hant` 使用 `zh` 和 `yue`）。**Suggestions** 下方的行说明这不是源语言到目标语言的评分。标题复选框默认为 3。**Update config** 会写入该 `localeModels` 条目。**Copy JSON** 会复制一个单条目 `localeModels` 片段。**Remove locale** 会关闭一个从未保存过的标签页。对于已保存的条目，它会请求确认，写入备份，删除该条目，并返回到 **Project**。切换提供程序会清除未保存的标签页并返回到 **Project**。

选择 **质量** 或 **价格**。**质量** 按索引从高到低排序，若索引相同则以混合价格较低者优先。Frontier 列是该顺序下的标签。**价格** 按 Frontier 层级排序：第 1 层级从最便宜到最贵，第 2 层级依此类推。两者均设有质量下限，因此没有测量数据的模型将排在有评分的模型之后。当配置中包含多个提供商时，会显示 **提供商** 菜单；默认选项为启动仪表板时所用的提供商（`provider`，或 `dashboard` 命令中的 `-P` / `--provider`）。可选权重位于 [`modelSuggestion`](/zh-Hans/reference/configuration#modelsuggestion-optional) 中。

两个窗格共享分数和价格列：模型 ID、指数（质量分数乘以 100）、测量的 ChrF、测量的 Arena 分数、输入价格、输出价格、每 100 万个令牌的美元混合价格以及前沿层级。缺失的测量值显示为长划线。将鼠标悬停在任一窗格的列标题上，可查看该列的简短说明。将鼠标悬停在 2 或更高的前沿值上，可查看哪个第 1 层模型在该行中占主导地位。该数字表示链的深度，而不是指数与最佳模型的距离。重复另一行 ChrF、Arena 分数和令牌价格的 ID 将从“**建议**”中排除。保留较短的 ID，不带日期的 ID 优先于带日期的 ID。已配置的别名仍会显示在“**当前配置**”中。混合价格和指数完全相同则共享层级。如何读取该列：[读取前沿列](/zh-Hans/guide/ai-models#reading-the-frontier-column)。

“**当前配置**”添加了一个“顺序”列。该数字是模型在存储链中的位置。

“**建议**”添加了重新排序控件、一个复选框和排名。排名数字是模型在完整排名中的位置，在下面的过滤器之前。拖动行的句柄，或使用其向上和向下按钮，以更改其在此表中的位置。“**更新**”会再次加载排名顺序。

控件位于三个卡片中。**Ranking** 包含标记为 **Priority** 和 **Provider** 的菜单（当配置中包含多个提供程序时，会出现提供程序菜单）。**Filters** 包含标记为 **Max blended price**、**Max output price**、**Min index delta** 和 **Update** 的选项。**Actions** 包含 **Copy JSON**、**Update config**，以及在语言区域标签页上的 **Remove locale**。在数字字段中按 Enter 键可刷新表格。更改菜单也会执行相同操作。

**最大混合价格**保留每 1M token 的混合价格为`(3 × input + output) / 4`（美元）及以下的模型。没有混合价格的模型将被排除。**最大输出价格**保留每 1M token 的输出价格为该数值（美元）及以下的模型。没有输出价格的模型将被排除。**最小索引增量**仅在模型的索引与上一个保留模型的索引相差至少该数值时才保留该模型。第一个剩余的模型始终会被保留。将框留空可跳过该筛选器。在质量排名中，请在**更新配置**之前设置上限：它们可以在预算范围内保留回退方案，而索引间距则会剔除那些与上方模型差异极小的模型。上限之下的劣势行仍可能保留。前沿列显示了这一点。

勾选您需要的模型。状态栏会显示已选中的数量，例如 `8 models selected.`。复选框列标题中的窄数字（在 **Project** 上默认为 8，在语言区域标签页上为 3）表示该复选框选中的前几行数量。勾选它会选中这些行。取消勾选则会清除所有复选框。从上到下选中的行即为回退顺序。**Update config** 会请求确认，将当前配置复制到旁边的 `ai-i18n-tools.config.{timestamp}.backup.json`，然后写入该顺序。在 **Project** 上，写入操作会发送至 `providers.<selected>.translationModels`，而 `uiModels` 和 `localeModels` 保持不变。在语言区域标签页上，写入操作会更新（upsert）该语言区域的 `localeModels` 条目，并保持 `translationModels` 不变。没有译入语 ChrF 的语言区域无法写入。**Copy JSON** 会将匹配的片段放入剪贴板。`suggest-models --apply` 会写入相同类型的备份。

首次加载会在缓存未命中时下载 languagebench、Arena 和 models.dev，可能需要一些时间。后续加载会重复使用位于 `<cacheDir>/benchmark-scores.json` 的 7 天缓存。该选项卡没有刷新按钮。请使用 `ai-i18n-tools suggest-models --refresh` 从 CLI 刷新缓存，然后重新加载选项卡。同一命令可以打印或应用该列表。

::: info 外部基准来源
分数根据外部数据源计算：

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench) 采用 CC-BY-SA-4.0 许可，
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) 采用 CC-BY-4.0 许可，以及
- [models.dev](https://models.dev/) 价格采用 MIT 许可。
:::
