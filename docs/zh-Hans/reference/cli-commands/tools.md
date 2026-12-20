<a id="cli--dashboard--glossary"></a>
# CLI — 仪表板与术语表

<a id="dashboard"></a>
### `dashboard`

**概要：** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

启动翻译仪表板（用于缓存片段、`strings.json`、术语表、失败记录、统计信息、使用情况和模型建议的本地 Web UI）。默认端口为 **8675**（如果不可用，将重试下一个端口）。使用 `--no-open` 时，不会自动打开默认浏览器。`dash` 是一个等效别名。已弃用的别名 `editor` 仍然有效，但会打印一条警告。仪表板标题和浏览器标签页标题会在仪表板名称后附加项目文件夹。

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
