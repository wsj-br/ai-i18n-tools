<a id="migrating-from-intlayer-to-source-string-calls"></a>
# Intlayer에서 소스 문자열 호출로 마이그레이션

[Intlayer](https://intlayer.org/)는 유형화된 콘텐츠 사전 또는 번역 관리 시스템을 통해 번역을 관리하는 애플리케이션에 이상적입니다. `ai-i18n-tools`는 `t('English source')`와 같은 소스 문자열 호출을 사용하는 코드와 같은 다른 워크플로를 대상으로 합니다. `t()` 내부의 문자열은 어떤 언어든 될 수 있는 `sourceLocale`로 작성됩니다. 이 예시들에서 영어는 단지 예시일 뿐입니다. 해당 소스 문자열을 코드에 직접 유지함으로써, 이 접근 방식은 유지 관리를 단순화하고 복잡성을 줄입니다. 이 모델이 귀하의 요구 사항에 부합할 때, `migrate-intlayer`는 기존 사전을 가져오고 호환 가능한 호출 사이트를 자동으로 다시 작성합니다. 나머지 사이트는 변경되지 않은 상태로 두고, 특정 교체 지침이 포함된 보고서를 생성하여, 마이그레이션을 단계별로 완료하거나 보고서를 AI 코딩 에이전트에게 제공하여 귀하를 위해 마이그레이션을 완료하도록 할 수 있습니다.

이미 i18next JSON 번역 파일을 사용하고 계신가요? 이 마이그레이션 명령어는 필요하지 않습니다. 대신 [JSON 파이프라인](/ko/guide/json#i18next-namespace-files)을 사용하십시오.

::: tip 인플레이스 번역 또는 마이그레이션?
이 페이지에서는 앱을 Intlayer에서 ai-i18n-tools의 `t('English source')`과 같은 소스 문자열 `t()` 호출로 전환하는 방법을 설명합니다. 문자열은 `sourceLocale`로 작성되며, 이는 모든 언어가 될 수 있습니다. 런타임에 Intlayer를 유지하고 누락된 번역만 채우려면 대신 [`translate-intlayer`](/ko/guide/translating-intlayer)를 사용하세요. 이 도구는 `*.content.ts`를 인플레이스 방식으로 번역합니다.
:::

<a id="what-migrate-intlayer-does"></a>
## `migrate-intlayer`의 기능

1. `*.content.ts` 기본 내보내기(`key` + `content` + `t({ locale: '…' })` 리프)를 구문 분석합니다.
2. 원본 로케일 텍스트와 사전에 이미 있는 번역을 사용하여 `ui.flatOutputDir` 아래에 `ui.stringsJson` 및 로케일별 파일을 시드합니다. 가져온 행에는 `models` 필드가 없습니다(이번 실행에서 기계 번역되지 않았습니다).
3. **안전한** 호출 사이트를 다시 작성합니다.
   - `binding.path.to.leaf.value` → `t('English source')`
   - `binding.path.value.replace('{token}', expr)` → <code v-pre>t('English {{token}}', { token: expr })</code>
4. 다른 사용 사례(동적 키, JSX 스프레드, 연결된 `.replace().replace()`, 구조 분해)는 수동 검토를 위해 남겨둡니다. 보고서는 원본 텍스트를 해결할 수 있는 경우 대체 제안과 가져오기를 제공합니다. 지원되지 않는 사전 리프는 별도로 보고됩니다.
5. 기본적으로 드라이 런(시험 실행)입니다. 카탈로그 시딩 및 안전한 다시 쓰기를 적용하려면 `--write`를 전달하세요. 보고서는 항상 작성됩니다. 여기에는 정리 후보, 새 카탈로그 키 및 런타임 부트스트랩 예제가 포함됩니다.

<a id="migrate-your-project"></a>
## 프로젝트 마이그레이션

1. `ai-i18n-tools` 설치([설치](/ko/guide/installation) 참조). 프로젝트에 아직 `ai-i18n-tools.config.json`이(가) 없다면 스캐폴딩합니다:

   ```bash
   ai-i18n-tools init -P gemini
   ```

Intlayer 사전에 이미 있는 로캘과 일치하도록 `sourceLocale` 및 `targetLocales`을(를) 편집하고, `ui.sourceRoots`, `ui.stringsJson`, `ui.flatOutputDir`을(를) 앱의 소스 및 원하는 카탈로그 경로를 가리키도록 설정합니다. 이는 `translate-ui`에서 사용하는 키와 동일합니다. [UI 문자열 — 1단계: 초기화](/ko/guide/ui-strings/#step-1-initialise)를 참조하세요.
2. 먼저 드라이 런을 실행합니다: `ai-i18n-tools migrate-intlayer` (`--write` 없음). 파일 변경 전에 어떤 항목을 찾았는지, 어떤 호출 사이트가 수동 검토가 필요한지 확인하려면 `migrate-intlayer-report.md`을(를) 읽어보세요.
3. `ui.stringsJson` / `ui.flatOutputDir`을(를) 시드하고 안전한 호출 사이트를 다시 작성하려면 `ai-i18n-tools migrate-intlayer --write`을(를) 실행합니다.
4. 재생성된 보고서 `migrate-intlayer-report.md`을(를) AI 코딩 에이전트에게 전달하거나(권장), 다음 단계에 따라 직접 처리합니다.

- 감지된 모든 호출 사이트가 다시 작성되었더라도 **수동 검토**와 **지원되지 않는 사전 리프**를 모두 확인하세요. 동작이나 기존 번역을 잃지 않고 지원되지 않는 콘텐츠를 포팅하세요. 매핑이 해결되지 않은 경우, 사전과 종속 코드를 유지하고 정리 또는 추출 전에 중지하세요.
   - 스캔된 경로 외부에 있는 소비자를 확인하세요. 확인된 사용되지 않는 사전 파일, 훅 및 프로바이더만 제거하세요.
   - 부트스트랩을 앱의 i18n 모듈로 병합하여 기존 초기화를 유지하세요. 로케일 제어에서 `loadLocale(next)`를 기다린 다음 `i18n.changeLanguage(next)`를 기다리세요. 첫 번째 호출은 플랫 번들만 등록합니다.
   - 빌드하기 전에 항상 `ai-i18n-tools extract`를 실행하세요. 새 문자열이 추가되지 않았더라도 부트스트랩이 가져오는 `ui-languages.json`를 작성합니다. 카탈로그 차이를 검토하세요. 승인된 경우에만 누락된 번역에 대해 `ai-i18n-tools translate-ui`를 실행하세요. 전체 `sync`는 기본 README 블록을 포함하여 관련 없는 파일도 번역할 수 있습니다.
   - 원본 로케일과 마이그레이션된 로케일을 테스트하세요. `intlayer` 또는 `react-intlayer`를 아무것도 가져오지 않으면 해당 종속성을 제거하고 다시 빌드하세요.

<a id="run-the-example"></a>
## 예제 실행

위의 단계는 모든 Intlayer 프로젝트에 적용됩니다. [intlayer-migration](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/intlayer-migration) 예제에서는 기본(자동 재작성 가능) 및 복잡한(수동 검토) 사례가 포함된 작은 Vite + React 앱에서 이 단계를 진행하므로, 자체 코드에 적용해 보기 전에 보고서와 런타임 부트스트랩을 확인할 수 있습니다. `intlayer-pristine/`은(는) 수정되지 않으며, `src/`이(가) 작업 사본입니다.

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
pnpm reset
pnpm migrate:dry
pnpm migrate:write
```

`migrate-intlayer-report.md`를 AI 코딩 에이전트에 전달하거나(또는 플래그가 지정된 파일을 직접 편집하세요) `src/i18n.ts`에 맞게 보고서의 런타임 모듈을 조정하고 위의 정리 확인 사항을 따르세요. 예제의 번역 스크립트가 프로바이더를 호출할 수 있습니다.

```bash
pnpm i18n:sync
pnpm dev
```

먼저 `pnpm i18n:sync`에서 `extract`을 실행하면 `ui-languages.json`가 생성됩니다. 부트스트랩에서 해당 파일을 불러오므로 추출 작업 후에만 앱을 시작하십시오. `strings.json`, 플랫 로케일 파일 또는 `ui-languages.json`는 수동으로 편집하지 마십시오.

`pnpm reset`는 `intlayer-pristine/`를 `src/` 위로 다시 복사하고 생성된 카탈로그를 지워서 다시 시작할 수 있게 합니다.

전체 안내: [examples/intlayer-migration/README.md](https://github.com/wsj-br/ai-i18n-tools/blob/main/examples/intlayer-migration/README.md).

<a id="command"></a>
## 명령

```bash
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
```

구성에 `ui.stringsJson` 및 `ui.flatOutputDir`가 필요합니다(`translate-ui`와 동일). LLM을 호출하지 않습니다.

| 옵션 | 의미 |
| --- | --- |
| `[paths...]` | 스캔할 파일/디렉터리/글로브(기본값: `ui.sourceRoots`) |
| `--write` | 카탈로그를 시드하고 안전한 호출 위치를 다시 작성합니다(기본값: 드라이 런) |
| `--report <path>` | 보고서 경로(기본값: `migrate-intlayer-report.md`) |
| `--content-glob <glob>` | 사전 파일명 글롭(기본값: `**/*.content.ts`) |
| `--t-import <specifier>` | 생성된 `t()`의 가져오기 지정자(기본값: `src/i18n.ts`가 존재하면 상대적 `./i18n`, 그렇지 않으면 `i18next`) |

`--write` 후에 [프로젝트 마이그레이션](#migrate-your-project)을 따르세요. `strings.json`, 플랫 로케일 파일 또는 `ui-languages.json`를 수동으로 편집하지 마세요.

**참고 항목:** [CLI — UI 문자열](/ko/reference/cli-commands/ui-strings#migrate-intlayer), [i18next 연결](/ko/guide/ui-strings/i18next-runtime)
