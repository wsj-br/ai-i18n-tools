<a id="cli-reference"></a>
# CLI 参考

对命令上的每个标志运行 `ai-i18n-tools <command> --help`。下方的分组页面提供了上下文、关键选项以及指向主题指南的链接。

面向用户的 CLI 输出以针对命令、范围和试运行模式的单次运行标题开头。随后，每个阶段都会报告状态、活动、有意义的计数和经过的时间，例如 `Up to date  Docs: README — 9 of 9 targets checked · 00:01` 或 `Done  Docs: Website — 18 processed, 702 up to date · 00:07`。成功使用内敛的绿色，警告和中断使用黄色，错误使用红色；即使没有颜色，措辞依然传达其含义。翻译运行在 TTY 上保持一个紧凑的实时区域。实时阶段行以盲文旋转器开头（当该阶段正在运行时），并为 CI、管道、`--progress=plain` 和 `--write-logs` 保留完整的纯文本记录。机器可读的有效载荷（例如 `--json`）、版本输出和补全脚本保持不变。

<a id="command-overview"></a>
## 命令概览

<a id="getting-startedsetup"></a>
### [快速入门](setup)

| 命令 | 摘要 |
|---------|---------|
| [`version`](setup#version) | 打印 CLI 版本和构建时间戳。 |
| [`upgrade`](setup#upgrade) | 将运行中的安装升级到最新发布版本。 |
| [`init`](setup#init) | 编写初始配置；`-t` 选择脚手架模板。 |
| [`doctor`](setup#doctor) | 检查配置、路径、提供程序和环境是否已准备好进行翻译。 |
| [`help`](setup#help) | 显示子命令的帮助信息。 |
| [`completions`](setup#completions) | 打印、安装或刷新 shell 补全脚本。 |

<a id="models--languagesmodels"></a>
### [模型与语言](models)

| 命令 | 摘要 |
|---------|---------|
| [`check-models`](models#check-models) | 根据当前提供程序验证已配置的模型 ID。 |
| [`list-models`](models#list-models) | 列出当前提供程序公布的模型。 |
| [`suggest-models`](models#suggest-models) | 按翻译质量或价格对聊天模型进行排名，并可选择编写 `translationModels`。 |
| [`bench-models`](models#bench-models) | 在一个翻译样本上对已配置的模型进行基准测试。 |
| [`list-languages`](models#list-languages) | 列出内置的 UI 语言目录。 |

<a id="ui-stringsui-strings"></a>
### [界面字符串](ui-strings)

| 命令 | 摘要 |
|---------|---------|
| [`extract`](ui-strings#extract) | 从源文本字面量和 HTML 标记更新 `strings.json`。 |
| [`mark-html`](ui-strings#mark-html) | 将 `data-i18n*` 标记插入 HTML 文件。 |
| [`migrate-intlayer`](ui-strings#migrate-intlayer) | 导入 Intlayer `.content.ts` 词典，并将简单的 `useIntlayer` / `getIntlayer` 站点重写为 `t()`。 |
| [`translate-intlayer`](ui-strings#translate-intlayer) | 就地翻译 Intlayer `.content.ts` 字典中缺失或过时的区域设置叶节点。 |
| [`generate-ui-languages`](ui-strings#generate-ui-languages) | 根据配置的区域设置写入 `ui-languages.json`。 |
| [`translate-ui`](ui-strings#translate-ui) | 翻译 UI 字符串（`strings.json` → 区域设置 JSON）。 |
| [`sync-ui`](ui-strings#sync-ui) | 提取，然后翻译 UI 字符串。 |
| [`proofread-ui`](ui-strings#proofread-ui) | 提取，然后由 LLM 审查源区域设置的 UI 字符串。 |
| [`export-ui-xliff`](ui-strings#export-ui-xliff) | 将 `strings.json` 导出为 XLIFF 2.0。 |

<a id="documentsdocuments"></a>
### [文档](documents)

| 命令 | 摘要 |
|---------|---------|
| [`translate-docs`](documents#translate-docs) | 翻译 markdown、MDX、`.astro` 和框架目录。 |
| [`write-heading-ids`](documents#write-heading-ids) | 在 ATX 标题前插入 HTML 锚点行。 |
| [`check-markdown`](documents#check-markdown) | 扫描 markdown/MDX 以查找分隔符和强调标记问题。 |

<a id="json--svgcontent"></a>
### [JSON 与 SVG](content)

| 命令 | 摘要 |
|---------|---------|
| [`translate-json`](content#translate-json) | 根据 `json[]` 配置块翻译嵌套 JSON。 |
| [`translate-svg`](content#translate-svg) | 翻译在 `config.svg` 中配置的 SVG 文件。 |

<a id="workflows--reportingworkflows"></a>
### [工作流与报表](workflows)

| 命令 | 摘要 |
|---------|---------|
| [`sync`](workflows#sync) | 在一条流水线中运行提取 + UI + SVG + 文档 + JSON。 |
| [`status`](workflows#status) | 打印 UI、文档和 JSON 的翻译覆盖率。 |
| [`statistics`](workflows#statistics) | 打印缓存和 `strings.json` 统计信息。 |
| [`usage`](workflows#usage) | 打印已记录的模型 API 调用令牌和费用。 |

<a id="cache-maintenancemaintenance"></a>
### [缓存维护](maintenance)

| 命令 | 摘要 |
|---------|---------|
| [`cleanup`](maintenance#cleanup) | 清理过期/孤立/未配置区域设置的缓存行，并重新填充 markdown 问题。 |
| [`clean-temp`](maintenance#clean-temp) | 查找并删除 `*.log`、`*.tmp` 和缓存备份。 |
| [`purge-locale`](maintenance#purge-locale) | 移除指定区域设置的缓存行和生成的工件。 |

<a id="dashboard--glossarytools"></a>
### [仪表板与术语表](tools)

| 命令 | 摘要 |
|---------|---------|
| [`dashboard`](tools#dashboard) (`dash`) | 启动翻译仪表板 Web UI。 |
| [`glossary-generate`](tools#glossary-generate) | 写入一个空的 `glossary-user.csv` 模板。 |
| [`glossary-review`](tools#glossary-review) | 查看、确认、更正，并可选择对锁定的 UI 标签警告进行模型检查。 |

<a id="synopsis"></a>
## 概要

```bash
ai-i18n-tools version
ai-i18n-tools upgrade [--yes]
ai-i18n-tools init [-t ui-markdown|ui-docusaurus|ui-starlight|ui-vitepress|ui-nextra|ui-fumadocs|ui-astro-website|ui-plain-html|docs-plain-html|docs-markdown|ui-json-bundles|ui-python|ui-python-gettext|ui-python-django|ui-python-flask|ui-dotnet|ui-dotnet-resx] [-o path] [-P <provider>] [--namespace <name>] [--with-readme] [--with-translate-ignore]
ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]
ai-i18n-tools migrate-python-i18n [--write] [--report <path>]
ai-i18n-tools migrate-dotnet-i18n [--write] [--wrap] [--report <path>] [--ui-block <selector>]
ai-i18n-tools help [command]
ai-i18n-tools check-models
ai-i18n-tools list-models
ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]
ai-i18n-tools bench-models [--model <ids>] [--text <text>|--file <path>] [--source <locale>] [--target <locale>]
ai-i18n-tools list-languages [search]
ai-i18n-tools extract
ai-i18n-tools mark-html [paths...] [--write]
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
ai-i18n-tools translate-intlayer [paths...] [-l <codes>] [--ui-block <selector>] [--dry-run] [-j <n>]
ai-i18n-tools generate-ui-languages [--master path] [--dry-run]
ai-i18n-tools translate-ui …
ai-i18n-tools sync-ui …
ai-i18n-tools proofread-ui …
ai-i18n-tools export-ui-xliff …
ai-i18n-tools translate-docs …
ai-i18n-tools write-heading-ids …
ai-i18n-tools check-markdown [-p|--path <path>] [-f|--file <path>] [--json] [--no-cache]
ai-i18n-tools translate-json …
ai-i18n-tools translate-svg …
ai-i18n-tools sync …
ai-i18n-tools status …
ai-i18n-tools statistics …
ai-i18n-tools usage …
ai-i18n-tools cleanup …
ai-i18n-tools clean-temp …
ai-i18n-tools purge-locale -l <code> [-l <code> …] [--dry-run] [-y|--yes] [-f|--force] [--keep-files] [--backup <path>]
ai-i18n-tools dashboard …
ai-i18n-tools glossary-generate
```

<a id="root-and-global-options"></a>
### 根和全局选项

| 选项                       | 范围         | 描述                                                                                      |
|------------------------------|---------------|-------------------------------------------------------------------------------------------|
| `-V` / `--version`           | 根程序  | 输出版本号和构建时间戳（与 `version` 子命令相同的信息）。 |
| `-h` / `--help`              | 根程序  | 显示根程序或命令的帮助信息。      |
| `-c` / `--config <path>`     | 所有命令 | 配置文件路径（默认：`ai-i18n-tools.config.json`）。                                  |
| `-v` / `--verbose`           | 所有命令 | 详细日志记录。                                                                          |
| `-P` / `--provider <name>`   | 每个命令 | 此运行的活动 LLM 提供程序；覆盖配置 `provider` 键。必须在 `providers` 下进行配置。 |
| `-L` / `--ui-lang <code>` | 每个命令 | 工具自身 UI 的语言（CLI 帮助、日志/摘要、仪表板）；最高优先级的来源。该选项的帮助信息会列出随附的代码。省略 `<code>` 会打印该列表并退出。请参阅[工具 UI 语言](/zh-Hans/guide/tool-ui-language)。 |
| `-w` / `--write-logs [path]` | 已选命令 | 将控制台输出通过管道传输到 `.log` 文件（默认路径：根目录 `cacheDir` 下）。仅适用于 `translate-docs`、`translate-json`、`translate-svg`、`translate-ui`、`sync-ui`、`sync` 和 `cleanup`。在 TTY 上，日志仍会记录完整的纯文本记录，而不是实时重绘帧。捕获的行在存储时不会包含 ANSI 样式。                |
| `--progress <mode>`          | 翻译命令 | 进度显示：`auto`、`tty` 或 `plain`（默认：`auto`）。当 stdout 为终端且未设置 `CI` 时，`auto` 使用折叠式 TTY 显示；否则保持逐行日志。当 stdout 不是 TTY 时，`tty` 会回退到 `plain`。适用于 `translate-ui`、`translate-docs`、`translate-json`、`translate-svg`、`sync-ui`、`sync` 和 `cleanup`。在 TTY 上，每个阶段都会原地更新并留下一行持久的结果。纯文本输出可以将开始和结束显示为单独的事件，并保留与 TTY 运行相同的记录详情，包括重试原因、路径和时间。
| `--debug-failed`             | 翻译命令 | 在根目录 `cacheDir` 下为每次被丢弃的翻译检查（脚本错误、解析错误或质量问题）写入 `FAILED-TRANSLATION` 日志，包括回退情况——而不仅仅是在所有模型都失败时。提供商 API / 空正文错误会在控制台打印（每个模型和每条错误消息各一次），并且不会写入这些文件。适用于 `translate-ui`、`translate-docs`、`translate-json`、`translate-svg`、`sync-ui`、`sync` 和 `cleanup`。 |

<a id="per-command-help"></a>
### 按命令查看帮助

| 用法                            | 描述                        |
|----------------------------------|------------------------------------|
| `ai-i18n-tools <command> --help` | 该命令的所有选项。      |
| `ai-i18n-tools help <command>`   | 输出与 `<command> --help` 相同。 |

<a id="target-locales--l----locale"></a>
### 目标语言（`-l` / `--locale`）

| 命令 | 行为 |
|-----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translate-docs`、`translate-json`、`translate-svg`、`translate-ui`、`sync`、`sync-ui`、`export-ui-xliff` | `-l` / `--locale <codes>` — 逗号分隔的目标 BCP-47 代码（例如 `de,fr,pt-BR`）。如果省略，默认值来自配置（`json[]` 块也可以设置每个块的 `targetLocales`；UI 步骤使用 `targetLocales` 减去 `sourceLocale`）。 |
| `proofread-ui`                                                                           | `-l` / `--locale <code>` — 要审核的单个源语言（默认：配置 `sourceLocale`）。                                                            |
