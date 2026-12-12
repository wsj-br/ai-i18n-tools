<a id="migrating-from-intlayer-to-source-string-calls"></a>
# 从 Intlayer 迁移到源字符串调用

[Intlayer](https://intlayer.org/) 非常适合通过类型化内容字典或翻译管理系统管理翻译的应用程序。`ai-i18n-tools` 针对不同的工作流程：使用源字符串调用的代码，例如 `t('English source')`。在 `t()` 内部的字符串是用 `sourceLocale` 编写的，可以是任何语言。这些示例中的英语仅为示例。通过将该源字符串直接保留在代码中，这种方法简化了维护并降低了复杂性。当此模型符合您的需求时，`migrate-intlayer` 会导入您现有的字典并自动重写兼容的调用点。它会使剩余的调用点保持不变，并生成一份包含具体替换说明的报告，使您能够分阶段完成迁移，或者将报告交给 AI 编码代理来为您完成迁移。

已在使用 i18next JSON 翻译文件？您无需使用此迁移命令；请改用 [JSON 管道](/zh-Hans/guide/json#i18next-namespace-files)。

::: tip 就地翻译还是迁出？
本页面将帮助您将应用从 Intlayer 迁出，转而使用 ai-i18n-tools 的源字符串 `t()` 调用（例如 `t('English source')`）。字符串是用 `sourceLocale` 编写的，它可以是任何语言。如果您想在运行时保留 Intlayer，只填充缺失的翻译，请改用 [`translate-intlayer`](/zh-Hans/guide/translating-intlayer) — 它会就地翻译，并保留 `*.content.ts` 调用。
:::

<a id="what-migrate-intlayer-does"></a>
## `migrate-intlayer` 的作用

1. 解析 `*.content.ts` 默认导出（`key` + `content` + `t({ locale: '…' })` 叶子）。
2. 从源语言文本和字典中已有的任何翻译，填充 `ui.stringsJson` 以及 `ui.flatOutputDir` 下的各语言环境文件。导入的行没有 `models` 字段（它们未在此次运行中进行机器翻译）。
3. 重写 **安全** 调用点：
   - `binding.path.to.leaf.value` → `t('English source')`
   - `binding.path.value.replace('{token}', expr)` → <code v-pre>t('English {{token}}', { token: expr })</code>
4. 其他用法（动态键、JSX 展开、链式 `.replace().replace()`、解构）留待手动审查。报告会提供替换建议，并在可以解析源文本的地方提供导入。不支持的字典叶子会单独报告。
5. 默认情况下为试运行。传递 `--write` 以应用目录填充和安全重写。报告始终会生成。它包括清理候选项、新目录键和运行时引导示例。

<a id="migrate-your-project"></a>
## 迁移您的项目

1. 安装 `ai-i18n-tools`（请参阅[安装](/zh-Hans/guide/installation)）。如果您的项目还没有 `ai-i18n-tools.config.json`，请使用脚手架创建一个：

   ```bash
   ai-i18n-tools init -P gemini
   ```

修改 `sourceLocale` 和 `targetLocales` 以匹配 Intlayer 字典中已有的区域设置，并将 `ui.sourceRoots`、`ui.stringsJson`、`ui.flatOutputDir` 设置为指向应用的源代码和所需目录路径——与 `translate-ui` 使用的键相同，请参阅 [UI 字符串 — 第 1 步：初始化](/zh-Hans/guide/ui-strings/#step-1-initialise)。
2. 首先进行试运行：`ai-i18n-tools migrate-intlayer`（不带 `--write`）。阅读 `migrate-intlayer-report.md` 以查看其发现的内容以及在更改任何文件之前哪些调用点需要手动审查。
3. 运行 `ai-i18n-tools migrate-intlayer --write` 以填充 `ui.stringsJson` / `ui.flatOutputDir` 并重写安全的调用点。
4. 将重新生成的报告 `migrate-intlayer-report.md` 提供给 AI 编程智能体（推荐），或者按照以下步骤自行处理：

- 检查 **手动审查** 和 **不支持的字典叶子**，即使每个检测到的调用点都已重写。在不丢失行为或现有翻译的情况下移植不支持的内容。如果映射未解析，请保留字典和依赖代码，并在清理或提取之前停止。
   - 检查扫描路径之外的使用者。仅删除确认未使用的字典文件、钩子和提供者。
   - 将引导程序合并到你的应用程序的 i18n 模块中，保留现有初始化。在语言环境控制中，等待 `loadLocale(next)`，然后等待 `i18n.changeLanguage(next)` — 第一次调用只注册扁平包。
   - 在构建之前始终运行 `ai-i18n-tools extract`。它会写入 `ui-languages.json`，引导程序会导入它，即使没有添加新字符串。审查目录差异。仅在获得授权时才运行 `ai-i18n-tools translate-ui` 来处理缺失的翻译。完整的 `sync` 也可能翻译不相关的文件，包括默认的 README 块。
   - 测试源语言环境和已迁移的语言环境。一旦没有东西导入 `intlayer` 或 `react-intlayer`，请删除这些依赖项并重新构建。

<a id="run-the-example"></a>
## 运行示例

上述步骤适用于任何 Intlayer 项目。[intlayer-migration](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/intlayer-migration) 示例通过一个小型的 Vite + React 应用演示了这些步骤，涵盖了基础（可自动重写）和复杂（需人工审查）的用例，以便您在自己的代码上尝试之前查看报告和运行时引导代码。`intlayer-pristine/` 永远不会被修改；`src/` 是工作副本。

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
pnpm reset
pnpm migrate:dry
pnpm migrate:write
```

将 `migrate-intlayer-report.md` 交给 AI 编码代理（或自行编辑标记的文件）。调整报告的运行时模块以用于 `src/i18n.ts`，并遵循上述清理检查。示例的翻译脚本可以调用你的提供者。

```bash
pnpm i18n:sync
pnpm dev
```

`pnpm i18n:sync` 首先运行 `extract`，它会写入 `ui-languages.json`。引导程序会导入该文件，因此请在提取完成后再启动应用。请勿手动编辑 `strings.json`、扁平化区域设置文件或 `ui-languages.json`。

`pnpm reset` 将 `intlayer-pristine/` 复制回 `src/` 并清除生成的目录，以便您可以重新开始。

完整演练：[examples/intlayer-migration/README.md](https://github.com/wsj-br/ai-i18n-tools/blob/main/examples/intlayer-migration/README.md)。

<a id="command"></a>
## 命令

```bash
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
```

需要在配置中设置 `ui.stringsJson` 和 `ui.flatOutputDir`（与 `translate-ui` 相同）。不会调用 LLM。

| 选项 | 含义 |
| --- | --- |
| `[paths...]` | 要扫描的文件/目录/通配符（默认：`ui.sourceRoots`） |
| `--write` | 填充目录并改写安全的调用点（默认：试运行） |
| `--report <path>` | 报告路径（默认：`migrate-intlayer-report.md`） |
| `--content-glob <glob>` | 字典文件名 glob（默认值：`**/*.content.ts`） |
| `--t-import <specifier>` | 生成的 `t()` 的导入说明符（默认：如果 `src/i18n.ts` 存在则为相对路径 `./i18n`，否则为 `i18next`） |

在 `--write` 之后，遵循 [迁移你的项目](#migrate-your-project)。不要手动编辑 `strings.json`、扁平语言环境文件或 `ui-languages.json`。

**另请参阅：**[CLI — UI 字符串](/zh-Hans/reference/cli-commands/ui-strings#migrate-intlayer)，[接入 i18next](/zh-Hans/guide/ui-strings/i18next-runtime)
