<a id="cli--workflows--reporting"></a>
# CLI — 워크플로 및 보고

<a id="sync"></a>
### `sync`

**개요:** `ai-i18n-tools sync [options]`

추출(활성화된 경우), UI 번역, `features.translateSVG` 및 `config.svg`가 설정된 경우 `translate-svg`, 문서 번역, `features.translateJson` 및 `json[]`가 설정된 경우 `translate-json` 순으로 실행됩니다 — 단, `--no-ui`, `--no-svg`, `--no-docs` 또는 `--no-json`로 건너뛴 경우는 예외입니다.

**주요 옵션:** `-l`, `-p` / `-f`, `--dry-run`, `-j`, `-b`, `--force`, `--force-update`, `--check-cache`, `--recheck-glossary-warnings`, `--no-ui`, `--no-svg`, `--no-docs`, `--no-json`

활성화된 각 파이프라인은 여전히 자체 요약을 출력합니다. 실행이 끝나면 `sync`은 전체 요약 테이블 하나를 출력합니다. 여기에는 파이프라인당 하나의 열, **Total** 열, 그리고 테이블 아래에 용어집 검토 또는 기타 실행 경고가 포함됩니다. `--force`은 문서, JSON 및 SVG 세그먼트 캐시와 파일 추적을 지웁니다. 이는 UI 번역으로 전달되지 않으므로, `strings.json`를 다시 번역하려면 `translate-ui --force` 또는 `sync-ui --force`을 사용하십시오. `--force-update`는 문서, JSON 및 SVG에 적용됩니다(UI는 제외). `--no-ui`, `--no-svg`, `--no-docs` 및 `--no-json`는 한 번의 실행 동안 해당 단계를 건너뜁니다. `--file`은 번역할 파일을 제한하면서도 문서 블록의 모든 마크다운 파일을 사용하여 플랫 형제 링크를 다시 작성합니다. `--check-cache`은 문서, JSON 및 SVG로 전달됩니다. 이 옵션은 파일 추적에서 건너뛰는 경우에도 모든 로캘에 대해 캐시된 세그먼트의 유효성을 다시 검사합니다. 문서 단계에서도 `--emphasis-placeholders`를 전달합니다(`translate-docs`과 동일한 의미). 전역 `--debug-failed`는 모든 모델 체인이 실패할 때뿐만 아니라, 폐기된 각 모델 시도(SVG/문서 스크립트 폴백 포함)에 대해 `cacheDir` 아래에 `FAILED-TRANSLATION` 로그를 기록합니다. `--prompt-format`은 `sync` 플래그가 아니며, 문서 및 JSON 단계는 기본 제공되는 기본값(`json-array`)을 사용합니다.

---

<a id="status"></a>
### `status`

**개요:** `ai-i18n-tools status [--max-columns <n>]`

`features.translateUIStrings`가 켜져 있으면 로케일별 UI 적용 범위(`Translated` / `Missing` / `Placeholder issues` / `Total`)를 출력합니다. `Placeholder issues`는 저장된 번역이 플레이스홀더의 이름을 바꾸거나, 삭제하거나, 새로 만들거나, 대상을 변경하는 행을 계산합니다. 그런 다음 파일 × 로케일별 마크다운 번역 상태를 출력합니다(`--locale` 필터는 적용되지 않으며, 로케일은 구성에서 가져옵니다). `features.translateJson`가 켜져 있고 `json[]`가 구성되어 있으면 블록별 JSON 번들 상태도 출력합니다. 큰 로케일 목록은 터미널에서 줄이 좁게 유지되도록 최대 `n`개의 로케일 열(기본값 **9**)로 구성된 반복 테이블로 분할됩니다.

**주요 옵션:** `--max-columns`

---

<a id="statistics"></a>
### `statistics`

**개요:** `ai-i18n-tools statistics [--max-columns <n>]`

문서 캐시 및 `strings.json` 통계를 출력합니다(번역 대시보드 → 통계와 동일한 집계). `--max-columns`: 모델 × 로케일 테이블당 최대 로케일 열 수(기본값 **6**).

**주요 옵션:** `--max-columns`

**참고:** [대시보드 통계](/ko/guide/translation-dashboard/statistics)

---

<a id="usage"></a>
### `usage`

**개요:** `ai-i18n-tools usage [--since <when>] [--provider <name>] [--model <id>] [--operation <name>] [-l <code>] [--outcome accepted|discarded] [--clear] [--older-than <when>] [--dry-run]`

기록된 모델 API 호출 통계(호출 횟수, 토큰, 단일 USD 비용)를 출력합니다. 비용은 제공업체의 `usage.cost`가 존재할 경우( `0` 포함) 해당 값을 사용하며, 그렇지 않으면 해당 모델의 `providers.<name>.modelPricing`, 그 다음으로는 제공업체 전체 `providers.<name>.pricing` 기본값, 마지막으로 해당 모델 ID에 대한 models.dev 입출력 정가를 사용합니다. 보고된 비용과 명시적 구성 요율은 절대 대체되지 않습니다. 알 수 없는 비용은 `—`로 유지되며 `$0.00`로 표시되지 않습니다. 새 호출은 금액을 저장하며, 토큰은 있지만 저장된 비용이 없는 이전 행은 보고서 실행 시 추정됩니다. Translation Dashboard → Usage & costs와 동일한 집계 방식을 사용합니다. 7일(UTC 기준)이 지난 세부 행은 월별 `api_totals`으로 통합되며, 보고서는 두 테이블을 모두 결합합니다. `--since`은 `YYYY-MM-DD`, 기간(`30m`, `1h`, `6h`, `12h`, `24h`, `7d`, `30d`), 또는 달력 기준 월 단위(`1mo`, `2mo`, `3mo`)를 허용합니다. `--clear`는 세부 행과 월별 합계를 삭제합니다(`--older-than`은 `1mo`, `2mo`, `3mo`, `6mo`, `1y` 또는 `all`입니다. `--dry-run`은 삭제하지 않고 개수만 보고합니다).

**주요 옵션:** `--since`, `--provider`, `--model`, `--operation`, `-l` / `--locale`, `--outcome`, `--clear`, `--older-than`, `--dry-run`

**참고:** [대시보드 사용량 및 비용](/ko/guide/translation-dashboard/usage)
