<a id="environment-variables"></a>
# 环境变量

<a id="provider-api-keys"></a>
## 提供商 API 密钥

`init -P <provider>` 选择下表中的该内置预设和 API 密钥。使用 `providers.<name>.apiKeyEnv` 覆盖一个提供商的变量名。Ollama 没有 API 密钥。

| 变量 | 提供商 |
| --- | --- |
| `OPENROUTER_API_KEY` | `openrouter` |
| `OPENAI_API_KEY` | `openai` |
| `ANTHROPIC_API_KEY` | `anthropic` |
| `GOOGLE_API_KEY` | `gemini` |
| `DEEPSEEK_API_KEY` | `deepseek` |
| `CEREBRAS_API_KEY` | `cerebras` |
| `GROQ_API_KEY` | `groq` |
| `MISTRAL_API_KEY` | `mistral` |
| `XAI_API_KEY` | `xai` |
| `NVIDIA_API_KEY` | `nvidia` |
| `ALIBABA_API_KEY` | `alibaba` |
| `APIKEYFAN_API_KEY` | `apikeyfan` |
| `CHEAPERINFERENCE_API_KEY` | `cheaperinference` |

当该提供程序处于活动状态时，密钥是必需的。对于 `apikeyfan`，当 `APIKEYFAN_API_KEY` 未设置或为空时，旧版 `APIFUN_API_KEY` 被接受。自定义 `apiKeyEnv` 会禁用此回退。预设 URL：[内置提供程序](/zh-Hans/guide/providers-and-models#built-in-providers)。

<a id="provider-base-urls"></a>
## 提供商基础 URL

这两个变量会覆盖已配置提供商的 `baseUrl`。所有其他预设均在配置 (`providers.<name>.baseUrl`) 中更改其 URL，而非通过环境变量。

| 变量 | 覆盖对象 |
| --- | --- |
| `OPENROUTER_BASE_URL` | `providers.openrouter.baseUrl`（仅当配置了该提供商时） |
| `OLLAMA_BASE_URL` | `providers.ollama.baseUrl`（仅当配置了该提供商时） |

<a id="tool-and-run"></a>
## 工具与运行

| 变量 | 描述 |
| --- | --- |
| `AI_I18N_LANG` | 工具自身界面（CLI 帮助、日志、仪表板）的语言。会被 `-L` / `--ui-lang` 覆盖；并会覆盖配置 `uiLanguage`。请参阅 [工具 UI 语言](/zh-Hans/guide/tool-ui-language)。 |
| `I18N_SOURCE_LOCALE`   | 在运行时覆盖 `sourceLocale`。                        |
| `I18N_TARGET_LOCALES`  | 以逗号分隔的语言代码，用于覆盖 `targetLocales`。  |
| `I18N_LOG_LEVEL` | 记录器级别 (`debug`、`info`、`warn`、`error`)。未知值（包括 `silent`）将回退到 `info`。 |
| `NO_COLOR`             | 当 `1` 时，禁用日志输出中的 ANSI 颜色。              |
| `I18N_LOG_SESSION_MAX` | 每个日志会话保留的最大行数（默认 `5000`）。           |

<a id="update-check"></a>
### 更新检查

在终端中执行命令结束后，CLI 会检查 GitHub 上的最新发布版本，并在有新版本可用时向 stderr 打印通知。翻译仪表板（Translation Dashboard）也会在其页眉中显示相同的通知。检查结果会在 `update-check.json` 中缓存一天，存放于用户缓存目录（Linux 上为 `$XDG_CACHE_HOME/ai-i18n-tools` 或 `~/.cache/ai-i18n-tools`，macOS 上为 `~/Library/Caches/ai-i18n-tools`，Windows 上为 `%LOCALAPPDATA%\ai-i18n-tools\Cache`）。请求失败时也会进行缓存，且不会打印任何内容。在 shell 中设置以下任意变量即可关闭该检查：

| 变量 | 说明 |
| --- | --- |
| `AI_I18N_NO_UPDATE_CHECK` | 设置为除空值、`0` 或 `false` 以外的任何值均可禁用检查。 |
| `NO_UPDATE_NOTIFIER` | 与 `AI_I18N_NO_UPDATE_CHECK` 相同。 |
| `CI` | 与 `AI_I18N_NO_UPDATE_CHECK` 相同。大多数 CI 服务都会设置此变量。 |

这些变量不会从 `.env` 文件中读取。

<a id="completion-refresh"></a>
### 补全刷新

在升级后，或在运行新版本的第一个命令时，CLI 会重写已安装的 shell 补全文件。请参阅 [Shell 补全](/zh-Hans/guide/shell-completions#refresh-after-an-upgrade)。设置此变量可跳过该刷新过程：

| 变量 | 说明 |
| --- | --- |
| `AI_I18N_NO_COMPLETION_REFRESH` | 除空值、`0` 或 `false` 之外的任何值都会禁用刷新。 |
| `CI` | 与 `AI_I18N_NO_COMPLETION_REFRESH` 相同。大多数 CI 服务都会设置此变量。 |

当未设置提供商 API 密钥时，CLI 和 `doctor` 会从包含 `ai-i18n-tools.config.json` 的目录中读取 `.env` 和 `.env.local`。仅复制上面表格中的变量（以及自定义的 `providers.*.apiKeyEnv`），并且仅当该变量未设置时。当两个文件设置了相同的名称时，`.env.local` 优先。警告会指明读取的文件和变量。`doctor` 会在“环境”部分为每个文件重复一条警告，并在摘要中统计每个警告。该警告以 0 退出，除非设置了 `--strict`，此时以 1 退出。错误以 2 退出。如果任何提供商 API 密钥已具有值，则不读取任何文件。
