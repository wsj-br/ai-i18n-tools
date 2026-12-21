<a id="environment-variables"></a>
# 환경 변수

<a id="provider-api-keys"></a>
## 공급자 API 키

`init -P <provider>`는 아래 표에서 해당 내장 프리셋과 API 키를 선택합니다. 한 공급자의 변수 이름을 `providers.<name>.apiKeyEnv`로 재정의합니다. Ollama는 API 키가 없습니다.

| 변수 | 공급자 |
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

해당 공급자가 활성 상태일 때 키가 필요합니다. `apikeyfan`의 경우, `APIKEYFAN_API_KEY`가 설정되지 않았거나 비어 있을 때 레거시 `APIFUN_API_KEY`은(는) 허용됩니다. 사용자 지정 `apiKeyEnv`은(는) 이 대체 기능을 비활성화합니다. 사전 설정 URL: [내장 공급자](/ko/guide/providers-and-models#built-in-providers).

<a id="provider-base-urls"></a>
## 공급자 기본 URL

이 두 변수는 구성된 공급자에 대해 `baseUrl`을(를) 재정의합니다. 다른 모든 사전 설정은 환경 변수가 아닌 구성(`providers.<name>.baseUrl`)을 통해 URL을 변경합니다.

| 변수 | 재정의 대상 |
| --- | --- |
| `OPENROUTER_BASE_URL` | `providers.openrouter.baseUrl` (해당 공급자가 구성된 경우에만) |
| `OLLAMA_BASE_URL` | `providers.ollama.baseUrl` (해당 공급자가 구성된 경우에만) |

<a id="tool-and-run"></a>
## 도구 및 실행

| 변수 | 설명 |
| --- | --- |
| `AI_I18N_LANG` | 도구 자체 UI(CLI 도움말, 로그, 대시보드)에 대한 언어입니다. `-L` / `--ui-lang`에 의해 재정의되며, 구성 `uiLanguage`을(를) 재정의합니다. [도구 UI 언어](/ko/guide/tool-ui-language)를 참조하세요. |
| `I18N_SOURCE_LOCALE`    | 런타임에 `sourceLocale`을 재정의합니다.                        |
| `I18N_TARGET_LOCALES`   | `targetLocales`을 재정의할 쉼표로 구분된 로케일 코드입니다.  |
| `I18N_LOG_LEVEL` | 로거 레벨(`debug`, `info`, `warn`, `error`). 알 수 없는 값(`silent` 포함)은 `info`으로 대체됩니다. |
| `NO_COLOR`              | `1`인 경우 로그 출력에서 ANSI 색상을 비활성화합니다.              |
| `I18N_LOG_SESSION_MAX`  | 로그 세션당 유지되는 최대 줄 수(기본값 `5000`).           |

<a id="update-check"></a>
### 업데이트 확인

터미널에서 명령이 완료되면 CLI는 최신 GitHub 릴리스를 확인하고 더 새로운 버전을 사용할 수 있는 경우 stderr에 알림을 출력합니다. Translation Dashboard의 헤더에도 동일한 알림이 표시됩니다. 결과는 사용자 캐시 디렉터리 내의 `update-check.json`에 하루 동안 캐시됩니다(Linux의 경우 `$XDG_CACHE_HOME/ai-i18n-tools` 또는 `~/.cache/ai-i18n-tools`, macOS의 경우 `~/Library/Caches/ai-i18n-tools`, Windows의 경우 `%LOCALAPPDATA%\ai-i18n-tools\Cache`). 요청이 실패해도 캐시되며 아무것도 출력되지 않습니다. 확인 기능을 끄려면 셸에서 다음 변수 중 하나를 설정하십시오:

| 변수 | 설명 |
| --- | --- |
| `AI_I18N_NO_UPDATE_CHECK` | 비어 있지 않거나 `0` 또는 `false`가 아닌 값을 설정하면 확인 기능이 비활성화됩니다. |
| `NO_UPDATE_NOTIFIER` | `AI_I18N_NO_UPDATE_CHECK`과 동일합니다. |
| `CI` | `AI_I18N_NO_UPDATE_CHECK`과 동일합니다. 대부분의 CI 서비스에서 이 변수를 설정합니다. |

이 변수들은 `.env` 파일에서 읽어오지 않습니다.

<a id="completion-refresh"></a>
### 완성 새로 고침

업그레이드 후 또는 새 버전의 첫 번째 명령 실행 시, CLI는 이미 설치된 셸 완성 파일을 다시 작성합니다. [셸 완성](/ko/guide/shell-completions#refresh-after-an-upgrade)을(를) 참조하십시오. 이 새로 고침을 건너뛰려면 이 변수를 설정하십시오:

| 변수 | 설명 |
| --- | --- |
| `AI_I18N_NO_COMPLETION_REFRESH` | 비어 있거나 `0` 또는 `false`가 아닌 다른 값을 설정하면 새로 고침이 비활성화됩니다. |
| `CI` | `AI_I18N_NO_COMPLETION_REFRESH`과(와) 동일합니다. 대부분의 CI 서비스에서 이 값을 설정합니다. |

공급자 API 키가 설정되지 않은 경우 CLI와 `doctor`은 `ai-i18n-tools.config.json`을 포함하는 디렉터리에서 `.env` 및 `.env.local`를 읽습니다. 위 표의 변수(및 사용자 지정 `providers.*.apiKeyEnv`)만 복사되며, 해당 변수가 설정되지 않은 경우에만 복사됩니다. 두 파일이 동일한 이름을 설정하면 `.env.local`가 우선합니다. 경고에는 읽은 파일과 변수의 이름이 표시됩니다. `doctor`은 환경 섹션에서 파일당 하나의 경고를 반복하고 요약에서 각각을 계산합니다. 해당 경고는 0으로 종료되지만, `--strict`이 설정된 경우에는 1로 종료됩니다. 오류가 발생하면 2로 종료됩니다. 공급자 API 키에 이미 값이 있으면 두 파일 중 어느 것도 읽지 않습니다.
