<a id="cli--dashboard--glossary"></a>
# CLI — 대시보드 및 용어집

<a id="dashboard"></a>
### `dashboard`

**개요:** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

번역 대시보드(캐시 세그먼트, `strings.json`, 용어집, 용어집 검토, 실패, 통계, 사용량 및 모델 제안을 위한 로컬 웹 UI)를 실행합니다. 기본 포트는 **8675**입니다(사용 중인 경우 다음 포트로 재시도). `--no-open`을 사용하면 기본 브라우저가 자동으로 열리지 않습니다. `dash`는 동일한 별칭입니다. 더 이상 사용되지 않는 별칭 `editor`은 여전히 작동하지만 경고를 출력합니다. 대시보드 헤더와 브라우저 탭 제목에는 대시보드 이름 뒤에 프로젝트 폴더가 추가됩니다.

활성 공급자가 API 키를 요구하는데 해당 키가 누락된 경우, 이 명령은 서버를 시작하기 전에 필요한 환경 변수 이름을 출력하고 상태 **1**(으)로 종료합니다. Ollama와 같이 키를 요구하지 않는 공급자는 키 없이 시작할 수 있습니다.

**주요 옵션:** `-p` / `--port`, `--no-open`

**참고:** [번역 대시보드](/ko/guide/translation-dashboard/)

---

<a id="glossary-generate"></a>
### `glossary-generate`

**개요:** `ai-i18n-tools glossary-generate [-o <path>]`

빈 `glossary-user.csv` 템플릿을 작성합니다. 기존 파일은 덮어쓰지 않습니다(종료 코드 **1**).

**주요 옵션:** `-o` / `--output`

`-o`: 출력 경로를 재정의합니다(기본값: 설정의 `glossary.userGlossary`, 또는 `glossary-user.csv`).

**참고:** [용어집](/ko/guide/glossary), [대시보드 용어집](/ko/guide/translation-dashboard/glossary)

---

<a id="glossary-review"></a>
### `glossary-review`

**개요:** `ai-i18n-tools glossary-review <report|check|ack|fix|undo|attach|audit|prune>`

잠긴 UI-label 경고를 검사하고 유지 관리합니다. `report`, `ack`, `fix`, `undo`, `attach`, `audit` 및 `prune`은(는) 모델을 호출하지 않습니다. `report`은(는) `cacheDir` 아래에 `glossary-review-current.md`을(를) 작성하고 기본적으로 Markdown을 출력합니다. `--json`은(는) 에이전트에 대해 동일한 스냅샷을 출력합니다. `--locale`, `--path` 및 `--status`은(는) 보고서를 필터링합니다. `--snapshot`은(는) 타임스탬프가 포함된 Markdown 파일도 작성합니다. `--dry-run`은(는) 보고서나 결정을 작성하지 않고 출력합니다.

`check`은(는) 구성된 모델에 각 열린 경고를 오탐(false positive), 정탐(true positive) 또는 불확실(unsure)로 분류하도록 요청합니다. 이 명령은 `cacheDir` 아래에 `glossary-review-llm.md`을(를) 작성하고 요약 표를 출력합니다. 해당 마크다운 보고서를 열어 원문, 번역, 이유 및 제안된 수정 사항을 확인하십시오. `--locale` 및 `--path`은(는) 검사를 제한합니다. `--model`은(는) 대시보드의 용어집 검토(Glossary Review) 모델 메뉴와 일치하는 해당 모델로만 검토를 수행합니다. `--model`이(가) 없으면 검사는 구성된 `translationModels` 대체 체인을 사용합니다. `--dry-run`은(는) 모델을 호출하지 않고 열린 경고의 수를 셉니다. `--json`은(는) 판정 결과를 출력합니다. `check`은(는) 모델이 확인한 오탐을 자동으로 승인합니다. `--no-apply-acks`은(는) 해당 오탐을 열린 상태로 둡니다. `--apply-fixes`은(는) 일반적인 유효성 검사를 통과할 때만 제안된 수정 사항을 저장합니다. 정탐 및 불확실 사례는 열린 상태로 유지됩니다. 이 호출에는 비용이 발생할 수 있습니다.

`ack <ids...>`은(는) 열린 문제를 승인합니다. `fix <id> --text <translation>`은(는) 하나의 세그먼트에 대해 검증된 수정 사항을 저장합니다. `undo <ids...>`는 저장된 결정을 제거합니다. `attach <id> --path <path> --source-hash <hash>`은(는) 검토된 소스 세그먼트에 저장된 결정을 첨부합니다. `audit`는 현재 소스를 스캔합니다. `prune`는 사용되지 않는 결정을 미리 보고 전체 스캔 후 `--yes`을(를) 통해서만 삭제합니다.

`--revision`은(는) 오래된 `glossary-review.json`을(를) 거부합니다. `--dry-run`는 결정을 작성하지 않고 검증합니다. `--recheck-glossary-warnings`은(는) 번역 플래그로 유지되며 모델을 호출할 수 있습니다.

**참고 항목:** [용어집](/ko/guide/glossary), [용어집 검토](/ko/guide/translation-dashboard/glossary-review)
