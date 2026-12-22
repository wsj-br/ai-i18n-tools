<a id="cli--models--languages"></a>
# CLI — 模型与语言

<a id="check-models"></a>
### `check-models`

**概要：** `ai-i18n-tools check-models [--refresh]`

根据当前提供商的 `GET /models` 列表（成员资格和 `expiration_date`）验证每个已配置的模型 id。需要该提供商的 API 密钥（Ollama 等无密钥提供商则不需要）。当任何已配置的 id 缺失或过期时，将以非零状态退出，并遵循已解析的请求超时设置（提供商上的 `requestTimeout` 或 `requestTimeoutMs`，否则使用顶层值）。当提供商返回定价信息（例如 OpenRouter）时，还会显示每 100 万 token 的提示/补全美元价格。每个有效行还会显示 `index`，即与 [`suggest-models`](#suggest-models) 相同的质量指数（languagebench ChrF 和 Arena 分数，乘以 100，保留一位小数），该分数是基于此命令加载的目录中的聊天模型计算得出的。未排名或既没有 ChrF 也没有 Arena 分数的行将显示 `—`。当 `providers.cheaperinference.zeroDataRetention` 为 true 时，检查将使用 `GET /v1/models?zdr=true`，并使目录中遗漏的 id 验证失败。

对于 OpenRouter，列出的 ID 如果没有 `expiration_date` 仍可能无法使用。`GET /models` 保留了行、价格和 API 路由，而 `GET /models/<id>/endpoints` 则是实际提供该模型的服务商列表。列表为空时，其结果与聊天返回的错误一致（“没有服务商再提供此模型”）。`check-models` 会请求端点文档以获取每个已配置且未过期的 ID，若列表为空或请求失败，则会以非零状态码退出。当 OpenRouter 重写别名（slug）时，会打印解析后的 ID。`doctor` 会报告相同的结果。`list-models`、`suggest-models`（包括仪表板中的“模型”选项卡）以及翻译前运行的过滤器使用相同的检查逻辑：这些命令会忽略该 ID 而不是导致进程失败。滚动别名（`~…`）、`openrouter/…` 路由器以及定价为 `-1` 的行不会被检查，因为该端点文档并非服务商名册，且聊天功能仍接受该 ID。成功的服务商检查结果会从 `<cacheDir>/openrouter-serving-providers.json`（通常为 `.translation-cache/openrouter-serving-providers.json`）起缓存六小时。`list-models`、`suggest-models`、`check-models`、`doctor` 以及翻译前运行的过滤器共享该文件。缺失或超过六小时的 ID 将被重新检查。失败的检查不会被存储。`--refresh` 在 `list-models`、`check-models` 和 `suggest-models` 上会再次检查。`GET /models` 仍会每次被请求，因此价格和新行保持最新。其他服务商没有此端点列表，因此它们仍保留在目录成员资格和 `expiration_date` 中。

**主要选项：** `--refresh`

**另请参阅：**[AI 模型](/zh-Hans/guide/ai-models#check-models)、[LLM 提供商](/zh-Hans/guide/providers-and-models)

---

<a id="list-models"></a>
### `list-models`

**概要：** `ai-i18n-tools list-models [--refresh]`

列出当前提供商通过其 `GET /models` 列表发布的所有模型（按 id 排序；当前提供商遵循配置 `provider` 键，可通过 `-P` / `--provider` 覆盖）。需要该提供商的 API 密钥（Ollama 等无密钥提供商则不需要）。当提供商返回定价信息（例如 OpenRouter）时，还会显示每 100 万 token 的提示/补全美元价格，并标记超过 `expiration_date` 的条目。每一行还会显示 `index`，即与 [`suggest-models`](#suggest-models) 相同的质量指数，基于此列表计算得出。过期的行、非聊天行或既没有 ChrF 也没有 Arena 分数的行将显示 `—`。当 `providers.cheaperinference.zeroDataRetention` 为 true 时，列表将为 `GET /v1/models?zdr=true`。对于 OpenRouter，如果某个 id 仍在列表中但其提供商列表为空，则会被忽略。如果端点请求失败，将保留该 id 并提示检查未完成。有关此检查跳过的路由器，请参阅 [check-models](#check-models)。

**主要选项：** `--refresh`, `-P` / `--provider`

**另请参阅：**[AI 模型](/zh-Hans/guide/ai-models#list-models)、[LLM 提供商](/zh-Hans/guide/providers-and-models)

---

<a id="suggest-models"></a>
### `suggest-models`

**概要：** `ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]`

对活跃提供商的聊天模型进行排名，并打印排名靠前的模型（默认为 8 个）。表格列依次为：排名、模型 ID、指数（质量分数乘以 100，保留一位小数）、测得的 languagebench ChrF、测得的 Arena 分数、输入价格、输出价格、每百万 token 的混合价格（美元）和前沿层级。缺失的测量值为 `—`。该命令需要该提供商的 API 密钥（对于 Ollama 等无密钥提供商则不需要）。活跃提供商遵循配置 `provider`；使用 `-P` / `--provider` 覆盖它。

候选模型来自提供商的 `GET /models` 列表。当 `providers.cheaperinference.zeroDataRetention` 为 true 时，该请求将被 `GET /v1/models?zdr=true`。过期的行和非聊天行（嵌入、语音、图像、视频、内容审核、重排序器）将被排除。对于 OpenRouter，如果某行的提供商列表为空，或者提供商检查失败，则该行会在排名之前被排除，因此无法通过 `--apply` 打印或写入。此省略过程不会发出提示。有关此检查跳过的路由器，请参阅 [check-models](#check-models)。如果目录请求失败，命令将以退出代码 1 终止。

该指数仅代表质量：languagebench ChrF 和 Arena 分数。价格不计入该指数。OpenRouter `:batch`、`:free` 和 `:tee` id 使用基础模型的分数，GPT-5.6 和 GPT-6 `-pro` id 也是如此。`--quality` 是默认设置。它首先按指数排序，当两个模型显示相同的指数时，按更便宜的混合价格排序。`--price` 按质量-价格帕累托前沿（Pareto frontier）列出，最便宜的优先。当另一个模型成本不高于当前模型且至少具有相同的指数，且价格更低或指数更高时，该模型即被视为受支配（dominated）。混合价格和指数完全相同的模型共享同一层级。未受支配的模型为第 1 层，依此类推。层级代表深度，而非与最佳指数的距离。没有价格的模型，以及低于质量底线的模型，将排在前沿之后。同时传递两个标志会导致错误。两个都不传递则意味着按质量排序。配置中的可选 `modelSuggestion` 权重将替换任一配置文件的 ChrF/Arena 组合和质量底线。请参阅 [Configuration](/zh-Hans/reference/configuration#modelsuggestion-optional)。相同的排名方式也用于 [dashboard Models tab](/zh-Hans/guide/translation-dashboard/models)。

ChrF 是 languagebench `translation_from` 和 `translation_to` 行的平均值，其指标为 `chrf`，限于此项目的 `sourceLocale` 和 `targetLocales`。区域设置映射到 languagebench 语言代码（主子标签，带有一些别名，例如 `pt-BR` 到 `pt`，`zh-Hant` 到 `zh` 以及 `yue`）。空集使用 `en`。Arena 是 LMArena 的整体 Arena 分数，而非 Elo。

`--locales` 接受以逗号分隔的目标区域设置列表，例如 `hi,zh-Hans`。每个区域设置都会生成其对应的表格。该表格的 ChrF 仅针对 languagebench `translation_to`：即翻译成该区域设置的语言代码，源自 languagebench 的合作语言组合。它并非从本项目源区域设置到该目标的得分。`zh-Hans` 使用 `zh`。`zh-Hant` 使用 `zh` 和 `yue`。Arena 保持为整体 Arena Score。当省略 `--locales` 时使用的项目范围索引仍会对两个方向取平均值。在此模式下，省略的 `--top` 默认为 3，否则为 8。显式的 `--top` 适用于每个区域设置。价格和增量过滤器适用于每个列表。标题会注明区域设置和代码，例如 `zh-Hant (into zh, yue)`。`--locales` 不能与 `--list` 结合使用。重复的区域设置会导致错误。即使区域设置没有对应的目标语言 ChrF，系统仍会打印该区域设置，并发出索引仅为 Arena 的警告。

混合价格为每百万 token `(3 × input + output) / 4` 美元。它的来源按以下顺序解析：非零目录费率，然后是 models.dev 的输入和输出费率，然后是 languagebench 的单一成本数据。目录价格为 `0` 表示未定价，而非免费。未知价格不会改变指数。在 `--quality` 上，它在相同指数中排在最后。在 `--price` 上，清除了下限的未定价模型排在所有前沿层级之后。

缺失的 ChrF 排在质量下限之下。当 ChrF 或 Arena 缺失时使用的占位符值 `0.35` 和 `0.45` 仅影响指数；表格则打印 `—`。`frontier` 列对于清除下限的未被支配的定价模型为 `1`，对于下一层级为 `2`，当模型没有价格、低于下限或是一个别名时为 `—`。共享 ChrF、Arena 分数、输入价格和输出价格的两个 ID 是别名。保留较短的 ID，不带日期的 ID 优先于带日期的 ID (`preview-06-05`, `20241022`)。别名行保留在完整排名中，但不包含在表格、`--json` 和 `--apply` 中。`--list` 仍然显示它们。当打印的行包含被支配的模型时，表格下方的一行会列出击败它的第 1 层模型。

`--quality` 将通过下限的模型排在首位，然后是更高的指数，然后是更便宜的混合价格。`--top`（默认 `8`，一个至少为 1 的整数）在应用以下过滤器后，共同限制表格、`--json` 片段和 `--apply`。

`--list` 为活跃提供商配置的 `translationModels` 打印相同的列（按该顺序），并忽略 `--top`。排名列仍为每个模型在完整排名中的位置。配置中存在但目录中缺失、已过期或非聊天模型的 ID 仍会列出，测量值显示为 `—`。`--list` 不能与 `--apply` 结合使用。

别名行会首先被移除，除非使用了 `--list`。随后，`--max-price` 会保留每百万 token 混合价格小于或等于该美元数值的模型。没有混合价格的模型会被排除。接着，`--max-output` 会保留每百万 token 输出价格小于或等于该美元数值的模型。没有输出价格的模型会被排除。然后，`--min-delta` 会遍历剩余的行，仅当模型的索引与上一个保留模型的索引之差至少为该数值时才保留该模型。第一个剩余的模型总是会被保留。增量为 `0` 时不会丢弃任何行。当增量大于 `0` 时，没有索引的行会被排除。排名数字保持完整列表中的数值。使用 `--list` 时，遍历将遵循 `translationModels` 顺序并保留别名。这三个过滤器也适用于 `--json` 和 `--apply`。对于将要应用的质量列表，`--max-price` 和 `--max-output` 会在预算内保留一个回退选项，而 `--min-delta` 会丢弃较小的索引步长。上限之下的受控行可能会保留；前沿列和表格下方的行会显示它。[Models tab](/zh-Hans/guide/translation-dashboard/models) 具有相同的三个控件，并且也会省略别名。

`--json` 将此对象写入 stdout（将其粘贴到提供商块内），并将表格和归属页脚发送到 stderr：

```json
{
  "translationModels": ["model-a", "model-b"]
}
```

使用 `--locales` 时，`--json` 会写入此片段。没有目标语言 ChrF 的区域设置将被排除：

```json
{
  "localeModels": [{ "locale": "hi", "models": ["model-a", "model-b"] }]
}
```

`--apply` 将当前配置复制到同级的 `ai-i18n-tools.config.{timestamp}.backup.json`（或当 `-c` 指定其他文件时为 `{name}.{timestamp}.backup.json`），然后用这些 ID 替换 `providers.<active>.translationModels`。名称冲突会在 `.backup.json` 之前添加 `-2`、`-3` 等。如果复制失败，配置文件将保持不变。`uiModels` 和 `localeModels` 保持不变。得分不会写入配置文件。**Project** 选项卡上的 **Update config** 仪表板按钮会写入相同的备份。

带有 `--locales` 的 `--apply` 会使用相同的备份，然后为具有目标语言 ChrF 的区域设置执行 `providers.<active>.localeModels` 更新插入操作。不区分大小写的匹配会替换该条目的模型并保留其存储的拼写。新的区域设置将以您传入的拼写追加。`translationModels`、`uiModels` 和其他区域设置条目保持不变。没有目标语言 ChrF 的区域设置将被跳过。如果跳过了任何区域设置，命令在写入其他区域设置后将以退出代码 1 终止。如果所有区域设置都被跳过，文件将不会更改。

OpenRouter 服务商检查结果在 `<cacheDir>/openrouter-serving-providers.json` 处缓存六小时。`--refresh` 会再次检查这些目录 ID，并重新下载下述基准测试文件。`list-models --refresh` 和 `check-models --refresh` 会检查服务商列表，但不会重新下载基准测试文件。请参阅 [check-models](#check-models)。

基准数据缓存在 `<cacheDir>/benchmark-scores.json`（通常是 `.translation-cache/benchmark-scores.json`）七天。原始数据集在运行时下载，不随软件包提供。`--refresh` 会重新下载 languagebench、Arena 和 models.dev。在 `--refresh` 期间失败的源不会使用之前的缓存来填充。如果没有 `--refresh`，失败的下载会重用缓存的切片。如果 languagebench 或 Arena 中的一个失败，命令会使用另一个进行排名，并说明哪个源失败了。如果两者都失败，它会退出并返回 1。models.dev 失败会保留目录价格不变。仪表板没有刷新控件；从 CLI 运行 `--refresh`，然后重新加载“模型”选项卡。

页脚注明了 languagebench (CC BY-SA 4.0)、LMArena 竞技场评分 (CC BY 4.0) 和 models.dev (MIT)。

**主要选项：** `--quality`, `--price`, `--top`, `--locales`, `--json`, `--apply`, `--list`, `--max-price`, `--max-output`, `--min-delta`, `--refresh`, `-P` / `--provider`

**另请参阅：**[AI 模型](/zh-Hans/guide/ai-models)、[“模型”选项卡](/zh-Hans/guide/translation-dashboard/models)

---

<a id="bench-models"></a>
### `bench-models`

**概要：** `ai-i18n-tools bench-models [--model <ids>] [--text <text> | --file <path>] [--source <locale>] [--target <locale>]`

对每个已配置的模型进行基准测试，通过独立翻译一个样本来完成（单模型客户端，无回退链）。输出一个包含模型 ID、输入/输出 token 数、实际翻译耗时和 USD 成本的表格（对于不报告成本的提供商显示 `—`），以及汇总行和每个模型的失败情况。

模型默认为当前提供商的 `translationModels`、`uiModels` 和 `localeModels` ID 的并集（可通过 `--model` 覆盖）；样本默认为内置的英文 markdown 块（可通过 `--text` / `--file` 覆盖）；源语言/目标语言默认为配置的 `sourceLocale` 和第一个 `docs[]` 目标区域设置，回退到顶层 `targetLocales`（可通过 `--source` / `--target` 覆盖）。并行运行模型，受配置 `concurrency` 限制（默认为 4）；每个模型仍单独计时。需要当前提供商的 API 密钥。

**主要选项：** `--model`, `--text`, `--file`, `--source`, `--target`

**另请参阅：**[AI 模型](/zh-Hans/guide/ai-models#bench-models)

---

<a id="list-languages"></a>
### `list-languages`

**概要：** `ai-i18n-tools list-languages [search]`

列出内置 UI 语言目录（`data/ui-languages-complete.json`），以人类可读的表格形式呈现（代码、文本方向、英文名称、原生名称）。无需配置或 API 密钥。可传入可选的 `search` 搜索词，仅保留代码、原生名称、英文名称或方向中包含该词的条目（不区分大小写），例如 `list-languages portuguese`、`list-languages rtl`、`list-languages zh`。
