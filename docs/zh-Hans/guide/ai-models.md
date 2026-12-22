<a id="ai-models"></a>
# AI 模型

模型是提供商上的一个命名系统，例如 `google/gemini-2.5-flash` 或 `gpt-5-mini`。`init` 会为您选择的提供商编写一个初始的 `translationModels` 列表。请将该列表视为一个起点。

使用 `suggest-models` 或在翻译信息中心的 **模型** 下使用相同的排名，为该项目选择列表。两者都会根据已发布的基准对当前提供商的聊天模型进行排名，并可将结果写入 `translationModels`。请先设置提供商及其 API 密钥：[LLM 提供商](/zh-Hans/guide/providers-and-models)。

<a id="start-with-a-ranked-list"></a>
## 从排名列表开始

<a id="from-the-command-line"></a>
### 从命令行

`suggest-models` 会对当前提供商所提供的聊天模型进行排名，并打印出一个简短的表格。**Models** 选项卡使用了相同的列表。对于 OpenRouter，如果某一行没有提供商支持，或者提供商检查失败，则会在排名之前将其剔除，因此它无法被打印或通过 `--apply` 写入。

```bash
ai-i18n-tools suggest-models
ai-i18n-tools suggest-models --top 10 --max-price 6
```

`--quality` 和 `--price` 用于选择该表格的排序方式。`--quality` 是默认选项。同时传递这两个标志会导致错误。

两种排序方式都保持了质量底线。没有 ChrF 测量值的模型，以及任何 ChrF 测量值远低于最佳值的模型，其排序都会排在达到底线的模型之后。`--quality` 使用的底线比 `--price` 更严格。百分比和索引公式详见 [排名选择方式](#how-the-ranking-chooses)。

`--quality` 按索引从高到低排序，如果索引相同，则按更便宜的混合价格进行平局决胜。索引是 languagebench ChrF 和 Arena Score 的乘积（乘以 100）。索引越高，与本项目语言的匹配度就越强。在此排序中，[frontier](#reading-the-frontier-column) 列是一个标签。

`--price` 按 [frontier](#reading-the-frontier-column) 层级排序：先按第 1 层级从最便宜到最贵排序，然后按同样方式对第 2 层级排序，依此类推。第 1 层级的每一步成本更高，且索引也更高。

表格列包括：排名、模型 ID、索引、测得的 ChrF、测得的 Arena Score、输入价格、输出价格、以每百万 token 美元计的混合价格，以及 frontier 层级。缺失的测量值显示为 `—`。如果某个 ID 的 ChrF、Arena Score、输入价格和输出价格与另一行重复，则会从该表中剔除。`--list` 仍会打印它。

当表格无误时，将该列表写入配置：

```bash
ai-i18n-tools suggest-models --apply
ai-i18n-tools suggest-models --apply --top 10 --max-price 6
```

`--apply` 会替换 `providers.<active>.translationModels`。它首先将当前配置复制到同级的 `ai-i18n-tools.config.{timestamp}.backup.json` 中。`uiModels` 和 `localeModels` 保持不变。

`--top`（默认值为 8）是表格和 `--apply` 中包含的 ID 数量。第一个 ID 是翻译尝试使用的首选模型。

`--max-price`、`--max-output` 和 `--min-delta` 会在 `--top` 之前缩小该列表。价格上限确保了回退模型在预算范围内。`--min-delta` 会丢弃那些索引与上方保留模型仅有微小差距的模型。

`--locales hi,zh-Hans` 会对每个目标区域设置进行单独排名。使用 `--apply` 时，它会将这些 ID 写入 `localeModels`。在此模式下，默认的 `--top` 为 3。

区域设置的 ChrF 是 languagebench 针对该区域语言代码的“译入语言”得分（`translation_to`）。它计算了从 languagebench 合作伙伴语言（包含比本项目源区域设置更多的语言）翻译成该语言的平均值。当省略 `--locales` 时，使用的项目级索引是翻译进出本项目语言的平均值。没有“译入语言”ChrF 的区域设置将在 `--apply` 中被跳过。

<a id="from-the-dashboard"></a>
### 从仪表板

**模型** 标签页会显示相同的排名，每行都有一个复选框。

```bash
ai-i18n-tools dashboard
```

打开 **Models**。**Project** 是 `translationModels` 列表。**+** 会添加一个区域设置选项卡，用于对该区域设置的模型进行排名，并可以写入 `localeModels`。

选择 **Quality** 或 **Price**。**Quality** 即 `--quality`。**Price** 即 `--price`。勾选您想要的行。勾选的行将按照从上到下的顺序作为翻译尝试的顺序。

**Update config** 会请求确认，写入相同类型的备份，并保存该顺序。**Copy JSON** 会在您希望自行粘贴时，将匹配的 JSON 片段放入剪贴板。**Remove locale** 会删除该 `localeModels` 条目。

**Max blended price**、**Max output price** 和 **Min index delta** 分别对应 `--max-price`、`--max-output` 和 `--min-delta`。控件和列说明：[Models 选项卡](/zh-Hans/guide/translation-dashboard/models)。

<a id="how-the-ranking-chooses"></a>
### 排名选择机制

该列表是提供商实时聊天目录的基准排名。首次运行会下载三个公共数据集，可能需要一些时间。后续运行会重用 7 天的缓存。

| 信号 | 贡献内容 | 来源 |
| --- | --- | --- |
| ChrF | 项目语言的翻译质量 | [languagebench](https://huggingface.co/spaces/fair-forward/languagebench) (CC BY-SA 4.0) |
| Arena Score | 来自一对一比较的总体偏好 | [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0) |
| 每百万令牌美元 | 输入、输出和混合价格 `(3 × input + output) / 4` | 提供商发布费率时的目录，否则为 [models.dev](https://models.dev/) (MIT) |

根据这些信号，排名为每个候选模型推导出两个值：索引（ChrF 和 Arena Score）以及 [Pareto frontier](https://en.wikipedia.org/wiki/Pareto_frontier) 层级（索引与混合价格的对比）。

ChrF 使用 languagebench 的翻译分数来计算您的 `sourceLocale` 和 `targetLocales`。区域设置映射到 languagebench 语言代码：即主要子标签，并包含诸如 `pt-BR` 到 `pt` 以及 `zh-Hant` 到 `zh` 和 `yue` 等别名。项目索引会对这些语言的互译进行平均。`--locales` 排名仅使用针对所选区域设置的翻译。一个能很好地翻译这些语言的模型，其排名会高于仅在一般情况下得分较高的模型。

嵌入、图像、语音和其他非聊天模型将被跳过，超过过期日期的 ID 也会被跳过。

该索引对 ChrF（默认 55%）和 Arena Score（默认 45%）进行加权。每一项都根据提供商聊天目录中的最高分进行归一化，然后合并并四舍五入到 0–100 范围内的一位小数。替代值（ChrF 为 `0.35`，Arena 为 `0.45`）用于填充该总和中缺失的测量值。表格中仍会打印 `—`。

添加 `:batch`、`:free` 或 `:tee` 的 OpenRouter ID 使用与基础 ID 相同的 ChrF 和 Arena 分数。该变体保留其自己的价格。从 GPT-5.6 开始，OpenAI `-pro` ID 即为专业推理模式下的同一模型，因此当基准测试未单独对 `-pro` 标识符进行评分时，它会使用基础 ID 的分数。

质量底线是 ChrF 的最小值：对于 `--quality`，为候选池中最佳 ChrF 的 70%；对于 `--price`，为 60%。低于此底线的模型（包括任何没有 ChrF 测量值的模型）将排在达标模型之后，并在 frontier 列中显示 `—`。可选的自定义权重和底线位于 [`modelSuggestion`](/zh-Hans/reference/configuration#modelsuggestion-optional) 中。

共享 ChrF、Arena Score、输入价格和输出价格的两个 ID 为别名。建议保留较短的 ID，并优先保留不含日期的 ID 而非含日期的 ID，例如 `preview-06-05` 或 `20241022`。其他 ID 保留在完整排名中，因此 `--list` 仍可显示已配置的别名。它们不会出现在表格、`--json` 和 `--apply` 中。

<a id="reading-the-frontier-column"></a>
#### 读取前沿列

frontier 列是一个层级。当另一个模型成本不更高（混合价格）且具有至少相同的索引，且价格严格更低或索引严格更高时，该模型即被支配。层级是该链的长度。两行可以显示 `3` 和 `4`，但仍位于击败它们两者的 1 级模型的一分之内。在 `--quality` 上，该列是一个标签。在 `--price` 上，它是排序顺序。

- `1` 表示没有其他模型既更便宜且索引又更高。在 `--price` 上，1 级从最便宜到最贵排列，每一步成本更高且索引更高。`--min-delta` 隐藏了仅带来微小收益的步骤。
- `2` 表示该模型被支配，但仅被 1 级模型支配。表格下方的行指出了击败每个被支配行的 1 级模型。将鼠标悬停在仪表板中的值上即可查看相同的模型。
- `3` 及更高层级遵循相同的规则，向下推进一步。
- `—` 表示该模型没有价格、低于质量底线，或者是另一行的别名。该行不参与层级比较。

第 1 层是效率检查：没有其他模型既严格更便宜又得分更高。更高的层级仍然可以出现在列表中。供应商多样性、速率限制、延迟和上下文窗口都在指标之外，当第 1 层模型受到速率限制或拒绝批处理时，来自其他供应商的备用方案仍然有所帮助。同一模型的另一个 ID 对此没有帮助。

非别名的精确平局（相同的混合价格和相同的指标，但令牌价格或分数不同）共享层级。指标按照表格中所示进行比较，四舍五入到一位小数。

层级是根据整个目录计算的，因此 `--max-price`、`--max-output`、`--min-delta` 和 `--top` 会隐藏行而不重新编号。在完整列表中处于第 1 层的模型在设置价格上限后仍保持第 1 层。`--max-price` 会剔除超出混合预算的模型，`--max-output` 会剔除超出输出预算的模型。两者都不会移除上限之下的所有受控行。前沿列和表格下方的线条会显示这些内容。

`suggest-models --refresh` 会重新下载数据集。之后请重新加载 **模型** 选项卡。

所有标志（包括 `--json`、`--list`）和分数公式：[suggest-models](/zh-Hans/reference/cli-commands/models#suggest-models)。

<a id="why-the-list-has-more-than-one-model"></a>
## 为什么列表中包含多个模型

<a id="model-fallback-chain"></a>
### 模型回退链

`translationModels` 是一个有序列表。CLI 会尝试第一个模型。如果请求失败、响应无法解析或文本的书写系统错误，它会尝试该批次的下一个 ID。

一个 ID 是一个单点故障。模型可能会超时、返回此工具拒绝的文本，或者一种语言翻译得好而另一种翻译得差。一个常见情况是罗马化印地语，其中 `hi` 期望天城文。原生脚本区域设置会拒绝罗马化输出。应保持罗马化的区域设置需要一个显式的 `-Latn` 子标签，例如 `hi-Latn`。

这就是为什么该列表包含多个 ID，最强的优先。列表中的顺序是翻译尝试的顺序。

**分辨率层级**（去重，保留顺序）:

| 流水线                                     | 顺序                                                     |
| -------------------------------------------- | --------------------------------------------------------- |
| UI (`translate-ui`, 复数, `proofread-ui`) | `localeModels(locale)` → `uiModels` → `translationModels` |
| 文档，JSON，SVG | `localeModels(locale)` → `translationModels` |

大多数项目只设置 `translationModels`。当某一类文本或某一种语言应该首先尝试不同的模型时，才会使用另外两个列表。

**界面字符串。** 在任何匹配的按区域设置覆盖之后以及 `translationModels` 之前，会尝试使用可选的 `uiModels`。界面文案简短且可见，因此在该链中使用更强大的模型是一种常见的拆分方式。`suggest-models --apply` 仅写入 `translationModels`。

**单个区域设置。** 可选的 `localeModels` 将一个 BCP-47 标签映射到模型，这些模型会在每个流水线中为该区域设置首先尝试（`pt-br` 匹配 `pt-BR`）。对于日语、韩语和中文，使用为这些文字调整过的模型（例如 `z-ai/glm-5.3` 和 `minimax/minimax-m2.7`）通常比使用通用后备模型效果更好。当没有条目匹配时，仅应用上述的流水线层级。

示例 (OpenRouter)。这些 ID 展示了这三个列表的结构。从 `suggest-models` 或 **模型** 选项卡中获取 `translationModels`。当 UI 文案或某个区域设置需要自己的链时，添加 `uiModels` 或 `localeModels`。

```json
{
  "provider": "openrouter",
  "providers": {
    "openrouter": {
      "translationModels": [
        "google/gemini-2.5-flash",
        "deepseek/deepseek-v4-flash",
        "openai/gpt-5-mini"
      ],
      "uiModels": ["anthropic/claude-sonnet-latest", "openai/gpt-5.4"],
      "localeModels": [
        { "locale": "ja", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "ko", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hans", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hant", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] }
      ]
    }
  }
}
```

来自 `init` 的预设列表，以及字段 `provider` 和 `providers`：[Configuration](/zh-Hans/reference/configuration#provider-and-providers)。

<a id="check-list-and-benchmark"></a>
## 检查、列出与基准测试

一旦列表已在配置中，这些命令会检查它。您使用这些命令之前，翻译即可运行。

<a id="check-models"></a>
### `check-models`

确认每个配置的 ID 仍由当前活动的提供商提供。

```bash
ai-i18n-tools check-models
ai-i18n-tools check-models --refresh
```

它调用提供商的 `GET /models` 端点，检查 `translationModels`、`uiModels` 和 `localeModels` 中的每个 ID，报告缺失或超过 `expiration_date` 的 ID，并在任何已配置的 ID 无效时以非零状态退出。当提供商发布价格时（OpenRouter 和 Cheaper Inference 会发布），它还会显示每 100 万个 token 的美元价格。每个有效行都包含 `index`，即与 `suggest-models` 相同的索引。未排名或既没有 ChrF 也没有 Arena 的行显示 `—`。

OpenRouter 可以在每个提供商停止服务后保留一行。`expiration_date` 保持为空，随后聊天会失败并显示“no provider serves this model anymore”。提供商列表是 `GET /models/<id>/endpoints`，而不是 `GET /models` 上的行。`check-models`、`doctor`、`list-models`、`suggest-models` 以及在翻译前运行的过滤器都使用该提供商列表。

`check-models` 和 `doctor` 会拒绝列表为空的已配置 ID。`list-models` 和 `suggest-models` 会将其从可用模型中剔除。滚动别名 (`~…`)、`openrouter/…` 路由器和定价为 `-1` 的行会保留，因为该端点文档不是提供商名册，且聊天仍接受该 ID。

成功的提供商检查将从 `<cacheDir>/openrouter-serving-providers.json` 起重复使用六小时。`--refresh` 在 `list-models`、`check-models` 和 `suggest-models` 上会再次检查。

<a id="list-models"></a>
### `list-models`

打印提供商发布的目录，并按 id 排序。使用此命令查找排名中遗漏的 id。每一行都包含与 `suggest-models` 相同的索引。对于 OpenRouter，如果某个 id 仍在列表中但提供商列表为空，则会被忽略。过期行会保留，标记为 `[expired]`，索引显示为 `—`。如果某行既没有 ChrF 也没有 Arena，也会显示 `—`。

```bash
ai-i18n-tools list-models
ai-i18n-tools list-models --refresh
```

<a id="bench-models"></a>
### `bench-models`

单独通过每个配置的模型翻译一个示例，并打印输入和输出令牌、实际运行时间和美元成本。`suggest-models` 使用上述公布的分数。`bench-models` 会调用模型，因此会花费 API 信用额度，并显示您账户上的延迟和价格。

```bash
ai-i18n-tools bench-models
```

来自 `translationModels`、`uiModels` 和 `localeModels` 的每个唯一 ID 都会在没有后备模型的情况下运行。覆盖示例或 ID 以进行特定比较：

```bash
ai-i18n-tools bench-models --text "Hello world" --source en --target de --model openai/gpt-5-mini,google/gemini-2.5-flash
```

命令详情：[CLI — 模型和语言](/zh-Hans/reference/cli-commands/models)。

<a id="further-reference"></a>
## 更多参考

- [LLM 提供商](/zh-Hans/guide/providers-and-models) — 预设、API 密钥以及使用 `-P` 切换提供商。
- [模型选项卡](/zh-Hans/guide/translation-dashboard/models) — 仪表板中的相同排名。
- [配置](/zh-Hans/reference/configuration#provider-and-providers) — `provider`、`providers`、`translationModels`、`uiModels`、`localeModels`、超时和费率。
- [suggest-models](/zh-Hans/reference/cli-commands/models#suggest-models) — 标志、过滤器和评分公式。

::: info 外部基准来源
分数根据外部数据源计算：

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench) 采用 CC-BY-SA-4.0 许可，
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) 采用 CC-BY-4.0 许可，以及
- [models.dev](https://models.dev/) 价格采用 MIT 许可。
:::
