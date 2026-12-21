<a id="glossary"></a>
# 용어집

용어집은 번역 전반에 걸쳐 일관된 제품 용어를 보장합니다. 사용자는 하나 이상의 언어로 용어의 번역을 정의할 수 있으며, 이를 통해 AI 모델은 자체적으로 번역을 선택하는 대신 미리 정의된 이 번역을 사용하게 됩니다. 또한 제품 이름과 같은 특정 용어가 다른 언어로 번역되는 동안 변경되지 않도록 유지하는 데 사용될 수도 있습니다.

모델에는 두 가지 유형의 가이드가 전송됩니다.

- `glossary.userGlossary`의 **용어 행**(문서, JSON, SVG의 경우 `uiGlossary`이(가) 활성화된 각 `ui` 블록의 기존 UI 번역 포함). 행은 해당 소스 용어가 번역 대상 텍스트에 나타나는 경우에만 포함됩니다.
- `glossary.contextFiles`의 **프로젝트 컨텍스트 파일**. 전체 브리프는 모든 UI, 문서, JSON, SVG 및 교정 프롬프트에 주입됩니다. 해당 섹션은 [아래](#project-context-files)에 있습니다.

<a id="how-the-glossary-works"></a>
## 용어집 작동 방식

<a id="where-terms-come-from"></a>
### 용어 출처

| 소스 | 구성 | 사용 대상 |
| --- | --- | --- |
| UI 카탈로그 | `ui[].uiGlossary`(부울, 기본값 `true`) — 해당 블록의 `stringsJson` | `translate-docs`, `translate-json`, `translate-svg` |
| 사용자 CSV | `glossary.userGlossary` | `translate-ui`, `proofread-ui`, `translate-docs`, `translate-json`, `translate-svg` |

`init`는 `glossary.userGlossary`이 `glossary-user.csv`를 가리키도록 하며 해당 파일을 생성하지 않습니다. `glossary-generate`이(가) 없을 때 실행하고, 첫 번째 `translate-ui` 앞에 도메인 용어를 넣으세요. 변경되지 않은 문자열의 두 번째 번역은 다르게 표현될 수 있습니다. 용어집이 두 번의 실행을 일치시킵니다.

`uiGlossary: true`이(가) 포함된 블록은 `strings.json`에 이미 저장된 번역을 힌트로 재사용하므로 문서, JSON 및 SVG가 UI와 일관성을 유지합니다. `translate-ui` 및 `proofread-ui`은(는) 해당 카탈로그를 읽지 않고 사용자 CSV에서만 힌트를 가져오므로, 잘못된 UI 번역이 선호 용어로 다시 반영되지 않습니다. 다른 파이프라인에 영향을 주지 않아야 하는 블록에서는 `uiGlossary`을(를) `false`(으)로 설정합니다. 여러 블록이 소스 용어를 공유하는 경우, 앞선 블록이 로케일을 채우고 뒤이어 오는 블록은 아직 누락된 로케일만 추가합니다. 사용자 CSV가 모든 UI 카탈로그보다 우선합니다. `locale`이(가) 특정 코드인 행은 해당 로케일에 대한 `*` 행과 UI 카탈로그 번역을 모두 대체합니다. `locale`이(가) `*`인 경우 UI 카탈로그의 번역이 아직 없는 모든 대상 로케일에 동일한 번역을 적용합니다.

간결한 UI 레이블 약어(`Alm.`과(와) 같은 후행 점 또는 `Size` → `Tam`과(와) 같은 짧은 단일 토큰 압축)는 UI 번역에 계속 사용할 수 있습니다. 문서 프롬프트는 이를 건너뛰므로, 모델이 마크다운이나 MDX에서 <code v-pre>{{…}}</code> 토큰을 임의로 생성하도록 유도하지 않습니다.

둘 이상의 카탈로그 키가 공유하는 여러 단어로 구성된 접두사는 해당 접두사가 아직 키가 아닌 경우 자체 용어로 추가됩니다. 각 로케일에서 번역은 해당 카탈로그 번역의 공유 시작 부분이며, 단어 경계에서 잘라내고, 해당 공유 시작 부분이 최소 4자 이상인 경우에만 해당됩니다. `Cursor Models run out` 및 `Cursor Models at renewal`은(는) 두 독일어 문자열이 `Cursor-Modelle`(으)로 시작할 때 `Cursor Models`을(를) 생성할 수 있습니다. 동일한 소스에 대한 사용자 CSV 행은 해당 시드 번역을 대체합니다.

<a id="when-a-term-is-sent"></a>
### 용어가 전송되는 시점

일치는 대소문자를 구분하지 않으며 단어 경계(공백 또는 문장 부호)에서 중지됩니다. 더 긴 용어가 우선하며, 겹치는 일치는 삭제됩니다. 용어가 현재 배치와 일치하면 프롬프트는 `"dashboard" → "Tableau"`과(와) 같은 힌트를 받습니다. 해당 행에 **컨텍스트** 참고 사항이 있는 경우, 해당 참고 사항은 해당 일치 항목에만 추가됩니다.

**컨텍스트**는 소스 언어 사용 지침(용어의 의미 또는 사용 방법)입니다. 번역이 아닙니다. **컨텍스트** 메모 또는 `glossary.contextFiles` 콘텐츠를 변경하면 다음 실행 시 영향을 받는 로케일의 캐시된 번역이 새로 고쳐집니다. `--force`이(가) 필요하지 않습니다. **강제**가 아닌 행에서 기본 설정 **번역**만 변경하면 `--force` 또는 `--force-update`을(를) 전달할 때까지 기존 캐시가 유지됩니다. **강제** 행(신규, 편집 또는 삭제)은 해당 용어가 포함된 소스의 세그먼트에 대해서만, 그리고 저장된 텍스트에 강제 번역이 아직 포함되지 않은 경우에만 캐시를 누락합니다. 이 좁은 새로 고침을 위해 해당 행에서 **컨텍스트**를 비워 둡니다. 컨텍스트 메모는 여전히 전체 로케일을 새로 고칩니다. 대시보드에서 편집한 행은 `user-edited`(으)로 유지됩니다.

문서 프롬프트는 필수 문구 참고 사항과 함께 용어집 힌트를 일치시키는 서문을 제공합니다. 인용된 UI 레이블은 카탈로그 번역을 사용해야 하며 영어 레이블은 남겨두어서는 안 됩니다. 인용된 레이블은 전체 굵게 표시된 범위, 레이블인 제목, 레이블인 마크다운 링크 텍스트, 인라인 코드 또는 레이블만 있는 줄입니다. 프롬프트는 모델에게 카탈로그 문구와 주변 마크업을 유지하고 레이블 주변의 문장 부호만 변경하도록 지시합니다. 문장 내의 제목 대소문자는 일반적인 산문이므로 번역 시 굴절될 수 있습니다(힌디어 `Cursor account`은 사전 형식 `कर्सर खाता` 대신 `कर्सर खाते`이 될 수 있음). 이 산문 규칙은 인용된 레이블에는 적용되지 않습니다. 힌디어와 같이 고유 스크립트가 필요한 로캘은 모델에게 사용자에게 표시되는 UI 레이블을 해당 스크립트로 작성하도록 지시합니다. 라틴 문자는 자리 표시자, 코드, URL, 파일 이름 및 용어집 브랜드 이름에 대해서만 허용됩니다.

마크다운 번역은 소스가 전체 굵게 표시된 범위나 인라인 코드 범위, 레이블인 제목 또는 레이블만 있는 줄로 인용할 때 2~5단어의 UI 레이블을 확인합니다. 해당 용어를 포함하는 더 긴 굵게 표시된 구문은 힌트이므로 `**Ask for target language**`은 `Target language`의 카탈로그 형식을 요구하지 않습니다. 해당 용어를 포함하는 더 긴 제목은 영어 구문이 번역된 제목에 여전히 남아 있을 때만 경고합니다. 해당 제목의 의역은 힌트입니다. 전체 인라인 코드 표 셀인 `1 day`와 같은 기간 샘플은 힌트로 유지됩니다. 한 단어 힌트는 여전히 굴절될 수 있습니다. UI 레이블이 아닌 사용자 CSV 힌트는 힌트로 유지됩니다. 확인은 대소문자를 무시하고 카탈로그 문구를 하위 문자열로 찾으므로 굴절된 형식은 여전히 누락될 수 있습니다. 독일어 대상은 대문자 카탈로그 철자(`Größe`을 `GRÖSSE`로)도 허용합니다. 인라인 코드는 그대로 복원되므로 백틱 안에 남겨진 실제 UI 레이블은 일반적으로 소스 마크업 변경이 필요하며 다른 모델 재시도가 필요하지 않습니다. 카탈로그 문구가 유지되거나 모델 목록이 소진될 때까지 나머지 구성된 모델을 시도하며 레이블 누락을 위해 세그먼트를 분할하지 않습니다. 각 잠긴 레이블 재시도는 누락된 영어 레이블과 필수 카탈로그 번역을 명명합니다. 용어집 검토 재번역은 캐시된 텍스트가 여전히 레이블을 누락할 때 동일한 작업을 수행합니다. 해당 시도가 해당 확인만 누락되면 실행은 누락이 가장 적은 시도를 유지하고 문서를 작성하며 용어집 레이블 경고와 함께 세그먼트를 캐시합니다. 유일한 문제가 해당 경고일 때 종료 코드는 0으로 유지됩니다.

문서화 기능이 활성화된 `translate-docs` 또는 `sync`이 종료되면, 모든 파일이 건너뛰어진 경우에도 CLI는 `114 open segments (1 new this run) · 3 decisions need review`와 같은 프로젝트 전체 용어집 검토 경고를 출력합니다. `sync`에서는 모든 파이프라인이 완료된 후 전체 요약의 일부로 해당 경고가 표시됩니다. 열린 세그먼트와 누락된 레이블은 별도로 집계됩니다. 현재 보고서는 `cacheDir` 아래의 `glossary-review-current.md`입니다. 타임스탬프가 찍힌 `glossary-review-*.md` 스냅샷은 요청 시 계속 사용할 수 있습니다. `glossary-review report`(에이전트의 경우 `--json`) 또는 대시보드의 **Glossary Review** 탭을 통해 백로그를 검토하십시오. 모든 대상 언어를 읽을 수 없는 경우 `glossary-review check`를 실행하거나 해당 탭에서 **Ask a model to review**를 사용하십시오. 구성된 모델은 각 열린 경고를 오탐, 정탐 또는 불확실로 분류하고 `cacheDir` 아래에 `glossary-review-llm.md`을 작성한 뒤 요약 표를 출력합니다. 대시보드 모델 메뉴와 동일한 선택 항목인 단일 모델로 검토하려면 `--model <id>`를 전달하십시오. 소스 텍스트, 번역 및 이유를 확인하려면 해당 Markdown 보고서를 여십시오. `glossary-review check`은 모델이 확인한 오탐을 자동으로 승인하므로, 정탐 및 불확실한 경우에만 개입하면 됩니다. `--no-apply-acks`는 오탐을 열린 상태로 둡니다. `--apply-fixes`는 일반적인 유효성 검사를 통과할 때만 제안된 수정 사항을 저장합니다. 불확실한 경우는 열린 상태로 유지됩니다. 대시보드의 **Ask a model to review** 작업은 사용자가 승인하기 전까지는 판정 결과를 조언으로 계속 표시합니다. 이 검사는 모델을 호출하며 비용이 발생할 수 있습니다.

승인은 정확한 문서, 로캘, 소스, 선택된 번역 및 예상 용어에 대한 하나의 오탐지를 침묵시킵니다. 수정 사항은 한 세그먼트에 대해 승인된 문구를 저장하며 `--force` 및 새로 체크아웃을 포함하여 캐시 또는 모델 선택 전에 적용됩니다. 두 작업 모두 `glossary.labelCheckSkips` 규칙을 생성하지 않습니다. 통과된 검사는 자동으로 해결됩니다. 불확실한 경우는 열어 두십시오.

`glossary.labelCheckSkips`은 용어, 로캘 및 선택적 파일 글로브 면제로 유지됩니다. 각 항목은 영어 `term`, 건너뛸 `locales`(`*`은 모든 로캘을 의미), 선택적 `files` 글로브를 지정합니다. 용어는 프롬프트 힌트로 유지됩니다. `--recheck-glossary-warnings`는 플래그가 지정된 세그먼트를 다시 번역하고 검사가 통과되면 플래그를 지웁니다. `--force`은 다른 모든 세그먼트와 함께 다시 번역한 다음 저장된 수정 사항을 다시 적용합니다. 캐시된 마크다운은 파일이 처리될 때(`--force-update`) 다시 확인됩니다. 파일 추적에서 건너뛴 파일은 해당 파일의 **Force** 용어가 출력에서 누락되거나, 저장된 검토 결정에 출력 새로 고침이 필요하거나, `--recheck-glossary-warnings`이 플래그가 지정된 세그먼트가 있는 파일을 열 때까지 그대로 유지됩니다. 번역된 제품 이름을 포함하여 해당 레이블이 인용되는 모든 곳에서 소스와 다른 카탈로그 번역이 필요합니다. 해당 용어가 제목 ID, 파일 이름, URL, 펜싱된 샘플 또는 일반 단어로 나타나지 않는 경우에만 번역이 소스와 동일한 **Force** 행으로 소스 철자를 유지하십시오. 그렇지 않으면 강제되지 않은 행과 **Context** 메모를 사용하십시오. 메모는 문구를 보장하지 않습니다.

저장된 결정은 프로젝트 구성 옆의 `glossary-review.json`에 저장됩니다. 팀이 승인 및 수정 사항을 공유해야 할 때 해당 파일을 커밋하십시오. 소스 편집, 제거 또는 이동은 이전 결정이 적용되는 것을 중지합니다. 현재 세그먼트를 검토한 후에만 첨부하십시오. 관련 용어집 용어를 변경하면 일치하는 수정 사항이 일시 중단되고, 검토를 위해 이전 문구가 유지되며, 다음 번역에서 새 용어가 사용됩니다. `glossary-review audit`은 현재 소스를 스캔합니다. `glossary-review prune`는 사용되지 않은 결정을 미리 보고 전체 스캔 후 `--yes`을 통해서만 삭제합니다.

<a id="force"></a>
### 강제 적용

**Force**가 `true`, `yes` 또는 `1`인 경우, 소스 용어는 모델이 확인하기 전에 원시 세그먼트에서 제거되고 선호하는 번역이 나중에 다시 작성됩니다. 해당 교체 작업은 펜싱된 코드, 헤딩 ID, HTML, URL, 이미지 경로 및 인라인 코드가 마스킹되기 전에 실행되므로 마스크는 다시 작성된 범위를 유지합니다. `homepage-summary.png`은 `Homepage-summary.png`가 됩니다. 문구는 제안이 아닌 정확한 값입니다. 동일한 최장 일치 규칙이 적용됩니다.

일치는 양쪽에 공백이나 문장 부호가 필요합니다. `-` 및 `#`은 조건을 충족하므로 슬러그 및 파일 이름 내에서 용어가 일치합니다. 일치 항목은 대소문자를 구분하지 않으므로 Homepage를 강제하면 "the docs homepage"도 다시 작성됩니다. 양쪽에 문자가 있으면 일치하지 않습니다(`gethomepage.dev`).

헤딩 ID, 파일 이름, URL, 펜싱된 샘플 또는 일반 단어로 나타나는 용어는 강제하지 마십시오. 강제되지 않은 행과 **Context** 메모를 사용하고, 메모가 문구의 정확성을 보장하지 않는다고 명시하십시오. 단일 단어 힌트는 여전히 굴절될 수 있습니다. 모델이 번역을 선호해야 하지만 여전히 굴절될 수 있는 경우에는 **Force**를 비워 두거나(또는 `false`) 하십시오. **Force** 행에서는 좁은 범위의 새로 고침을 위해 **Context**를 비워 두십시오. **Context** 메모는 해당 로캘의 모든 캐시된 세그먼트를 새로 고칩니다.

<a id="generate-a-glossary"></a>
## 용어집 생성

`glossary-generate`은(는) 표준 헤더가 있는 빈 CSV를 작성합니다. 구성의 `glossary.userGlossary`을(를) 사용하거나, 해당 키가 설정되지 않은 경우 `glossary-user.csv`을(를) 사용합니다. 이미 존재하는 파일을 덮어쓰지 않습니다(종료 **1**).

```bash
ai-i18n-tools glossary-generate
# or: ai-i18n-tools glossary-generate -o i18n/glossary.csv
```

구성에서 파일을 지정합니다.

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv"
  }
}
```

대시보드에서 직접 CSV 용어집 파일을 생성할 수도 있습니다. [용어집](/ko/guide/translation-dashboard/glossary) 탭에서 처음 **추가** 작업을 수행할 때 `glossary.userGlossary`이(가) 지정되어 있고 파일이 아직 존재하지 않으면 파일이 생성됩니다. `glossary.autoAddUserEditedToGlossary`이(가) `true`(기본값)로 설정된 경우 대시보드에서 UI 문자열을 수정하면 다음 `translate-ui` 실행 시 해당 변경 내용이 CSV에 추가됩니다. 또한 대시보드는 CSV 용어집 편집기 역할을 하여 UI 내에서 행을 추가, 편집 또는 필터링할 수 있습니다.

<a id="csv-columns"></a>
## CSV 열

헤더 행:

```text
Original language string,locale,Translation,Force,Context
```

`Original language string` 대신 `en` 또는 `English`이 허용됩니다. `Context` 대신 `Notes`이 허용됩니다. 기존 파일에 **Force** 또는 **Context**를 추가하려면 먼저 헤더에 해당 열을 추가하십시오. 더 긴 행은 거부됩니다.

| 열 | 의미 |
| --- | --- |
| **원본 언어 문자열** | 소스 로케일의 소스 용어 또는 구문 |
| **로케일** | 대상 로케일 코드, 또는 모든 대상에 대한 `*` |
| **번역** | 선호하는 번역 |
| **강제** | 이 문구를 강제하려면 `true`, `yes` 또는 `1`를 지정하고, 그렇지 않으면 힌트로 사용 |
| **컨텍스트** | 선택 사항인 소스 언어 설명. 이 용어가 일치할 때만 전송됨 |

<a id="examples"></a>
## 예시

모든 로케일에 대한 제품 용어 하나, 강제된 독일어 레이블, 그리고 모델이 문자 그대로 받아들일 수 있는 단어를 설명하는 프랑스어 행:

```csv
"Original language string","locale","Translation","Force","Context"
"dashboard","*","Tableau","false","The analytics home, not a vehicle panel"
"Save","de","Speichern","true",""
"workspace","fr","espace de travail","false","A user's project container, not an office"
```

프로젝트 요약과 결합 시:

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"],
    "contextMaxChars": 12000
  }
}
```

필드 참조: [`glossary` in Configuration](/ko/reference/configuration#glossary). 명령 참조: [`glossary-generate`](/ko/reference/cli-commands/tools#glossary-generate) 및 [`glossary-review`](/ko/reference/cli-commands/tools#glossary-review).

<a id="project-context-files"></a>
## 프로젝트 컨텍스트 파일

`glossary.contextFiles`는 단일 CSV 행에 속하지 않는 제품 수준의 가이드를 위한 것입니다: 제품이 무엇인지, 누구를 위한 것인지, 어조, 그리고 오역하기 쉬운 용어입니다. config를 하나 이상의 cwd 상대 경로의 `.md` / `.txt` 파일로 지정하면, 나열된 순서대로 연결되어 모든 UI, 문서, JSON, SVG 및 교정 프롬프트에 주입됩니다.

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"]
  }
}
```

브리프를 **소스 로케일**로 작성하고, `glossary.contextMaxChars`(기본값 `12000`)를 크게 밑도록 유지하며, 해당 파일도 번역하려는 경우가 아니라면 `docs[].contentPaths` 외부에 저장하십시오. [구성의 `glossary`](/ko/reference/configuration#glossary)를 참조하십시오.

<a id="generate-a-context-file-with-an-ai-agent"></a>
### AI 에이전트로 컨텍스트 파일 생성

에이전트(Cursor, Claude Code, Copilot 등)에게 리포지토리를 읽고 브리프를 작성하도록 요청하십시오. 다음과 같은 프롬프트를 붙여넣으십시오:

```text
Create a translation-context Markdown file for this repository at i18n/product-context.md.

This file is injected verbatim into every ai-i18n-tools translation prompt (UI strings, docs, JSON, SVG, proofread). It must stay in the source language of the project (do not translate it). Translators already receive a glossary of preferred term mappings; this file should explain meaning, audience, and register — not duplicate every glossary row.

Requirements:
- Concise: aim for 1–4 KB, hard limit 8000 characters. No full manuals, README dumps, or changelog history.
- Source-language only. Short headings, bullet lists, and a few example sentences are enough.
- No secrets, API keys, credentials, personal data, internal URLs, or unpublished commercial figures.
- Do not invent product facts. If something is unclear, omit it or mark it as unknown.
- Do not put this file under a path that is also listed in docs[].contentPaths.

Cover, in this order:
1. Product in one paragraph: what it is, who uses it, and the default tone (formal / informal / technical).
2. Domain and disambiguation: terms that look ordinary in English but have a product-specific meaning (for example “dashboard” as an analytics home, not a vehicle panel).
3. Features or areas that change register (billing vs. onboarding vs. admin).
4. Things translators must preserve exactly: brand names, CLI flags, config keys, code identifiers, placeholder tokens.
5. Locale notes only when they affect meaning for every target (for example “use formal you”). Do not list per-locale translations here.

Write only the Markdown file. Afterward, remind me to add it to glossary.contextFiles in ai-i18n-tools.config.json if it is not already listed.
```

다음 `sync` / `translate-*` 실행 전에 파일을 검토하십시오. 파일을 변경하면 해당 실행에서 각 로케일의 캐시된 번역이 무효화되므로, 품질이 양호해지면 브리프를 안정적으로 유지하십시오.
