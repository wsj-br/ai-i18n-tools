<a id="cli--dashboard--glossary"></a>
# CLI — 仪表板与术语表

<a id="dashboard"></a>
### `dashboard`

**概要：** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

启动翻译仪表板（用于缓存片段、`strings.json`、术语表、术语表审查、失败记录、统计信息、使用情况和模型建议的本地 Web UI）。默认端口为 **8675**（如果不可用，将重试下一个端口）。使用 `--no-open` 时，不会自动打开默认浏览器。`dash` 是一个等效别名。已弃用的别名 `editor` 仍然有效，但会打印警告。仪表板标题和浏览器标签页标题会在仪表板名称后附加项目文件夹。

如果当前启用的提供商需要 API 密钥但缺失该密钥，命令将打印所需的环境变量名称并以状态 **1** 退出，而不会启动服务器。不需要密钥的提供商（例如 Ollama）可以在没有密钥的情况下启动。

**主要选项：** `-p` / `--port`, `--no-open`

**另请参阅：** [翻译仪表板](/zh-Hans/guide/translation-dashboard/)

---

<a id="glossary-generate"></a>
### `glossary-generate`

**概要：** `ai-i18n-tools glossary-generate [-o <path>]`

写入一个空的 `glossary-user.csv` 模板。拒绝覆盖已有文件（退出码 **1**）。

**主要选项：** `-o` / `--output`

`-o`：覆盖输出路径（默认值：来自配置的 `glossary.userGlossary`，或 `glossary-user.csv`）。

**另请参阅：**[术语表](/zh-Hans/guide/glossary)，[仪表板术语表](/zh-Hans/guide/translation-dashboard/glossary)

---

<a id="glossary-review"></a>
### `glossary-review`

**概要：** `ai-i18n-tools glossary-review <report|check|ack|fix|undo|attach|audit|prune>`

检查并维护已锁定的 UI-label 警告。`report`、`ack`、`fix`、`undo`、`attach`、`audit` 和 `prune` 不会调用模型。`report` 在 `cacheDir` 下写入 `glossary-review-current.md` 并默认打印 Markdown。`--json` 为代理打印相同的快照。`--locale`、`--path` 和 `--status` 对报告进行筛选。`--snapshot` 还会写入一个带时间戳的 Markdown 文件。`--dry-run` 在打印时不会写入报告或决策。

`check` 要求已配置的模型将每个打开的警告分类为误报、真报或不确定。它在 `cacheDir` 下写入 `glossary-review-llm.md` 并打印汇总表。打开该 Markdown 报告以查看源文本、翻译、原因和建议的更正。`--locale` 和 `--path` 用于限制检查。`--model` 仅使用该模型进行审查，与仪表板“术语表审查”模型菜单相匹配。如果没有 `--model`，检查将使用已配置的 `translationModels` 回退链。`--dry-run` 在不调用模型的情况下统计打开的警告。`--json` 打印判定结果。`check` 自动确认模型确认的误报。`--no-apply-acks` 将这些误报保持为打开状态。`--apply-fixes` 仅在建议的更正通过常规验证时才保存它。真报和不确定情况保持打开状态。此调用可能会产生费用。

`ack <ids...>` 用于确认未解决的问题。`fix <id> --text <translation>` 为一个片段保存已验证的更正。`undo <ids...>` 用于删除已保存的决策。`attach <id> --path <path> --source-hash <hash>` 将已保存的决策附加到已审查的源片段。`audit` 用于扫描当前源文件。`prune` 用于预览未使用的决策，并仅在完整扫描后通过 `--yes` 将其删除。

`--revision` 用于拒绝过期的 `glossary-review.json`。`--dry-run` 用于验证决策而不进行写入。`--recheck-glossary-warnings` 仍然是一个翻译标志，可以调用模型。

**另请参阅：** [术语表](/zh-Hans/guide/glossary), [术语表审查](/zh-Hans/guide/translation-dashboard/glossary-review)
