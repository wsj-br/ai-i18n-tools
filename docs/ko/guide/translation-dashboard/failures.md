<a id="failures-document-translation"></a>
# 번역 실패 (문서 번역)

**실패** 탭은 **문서** 번역 전용입니다. 로케일에 대해 세그먼트를 성공적으로 번역할 수 없을 때 SQLite에 기록된 실패 기록을 읽습니다. 예를 들어 빈 또는 잘못된 모델 출력, 번역 후 유효성 검사 오류(`AST mismatch`, 플레이스홀더 누수 및 유사한 **품질** 확인) 또는 진행을 차단한 **치명적인** 조건입니다.

이것은 다음 질문에 대한 답을 도와줍니다: *어느 소스 세그먼트가 깨졌는지, 어느 로케일과 모델에서, 그리고 어떤 오류 텍스트가 기록되었는지?*

<a id="when-to-use-it"></a>
## 언제 사용하는가

- `translate-docs` 또는 `sync`이 오류, 부분 로케일 또는混乱한 로그와 함께 완료된 후 — 터미널 출력만 스크롤하는 대신 실패를 정렬하고 필터링합니다.
- **재작업**을 우선순위로 할 때: **# 실패**으로 정렬하여 재시도에서 반복적으로 실패한 세그먼트가 먼저 나타나도록 합니다. 이러한 세그먼트는 소스 마크다운에서 **간소화** 또는 **재형식화**할 강력한 후보입니다.
- 정확한 세그먼트 — 파일 경로, 줄 힌트, 소스 해시 및 전체 소스 텍스트 —를 편집하여 리포지토리에서 올바른 단락을 편집할 때 필요합니다.

<a id="why-source-edits-matter"></a>
## 소스 편집이 중요한 이유

.Dense 인라인 마크업 (**굵은** 기호가 `` `code` ``와 섞여 있거나, 강조가 중첩되거나, 여러 스팬이 있는 긴 문장)으로 인해 모델이 구조적 검사를 통과하는 번역을 반환하기가 더 어려워집니다. **여러 번 기록된 실패**가 있는 세그먼트는 일반적으로 번역을 다시 실행하는 것보다 소스를 **재작성하거나 분할**하거나(또는 예제를 코드 블록으로 이동하는 것보다) 더 많은 개선이 있습니다. 이는 [복잡한 마크다운과 실패한 품질 검사](/ko/guide/documents/#complex-markdown-and-failed-quality-checks)와 일치합니다.

<a id="how-to-use-the-tab"></a>
## 사용 방법

1. 대시보드에서 **Failures**를 엽니다.
2. **summary** 스트립을 읽습니다. 여기에는 실패가 발생한 세그먼트와 **1**, **2** 또는 **3+** 개의 실패 기록이 있는 세그먼트의 개수가 표시됩니다.
3. 레이블이 지정된 **Filters** 카드를 사용합니다. 부분 **filename**, **locale**, **model**, **quality error** (값은 캐시에서 가져옴), **fatal only**, 정렬, 그리고 선택 사항인 **source hash**, **source text** 또는 **error message** 하위 문자열을 입력한 다음 **Apply**, **Enter** 또는 **Clear**를 누릅니다.
4. **Sort: # Failures** (기본값) 또는 **Sort: filepath + line #** 를 선택합니다.
5. 테이블 상단이나 하단에서 페이지 매김을 사용하세요. **행을 클릭**하면 전체 원문이 확장됩니다. **Model** 열에는 실패 모델과, 사용 가능한 경우 이후 성공한 캐시 항목의 모델이 표시됩니다.
6. 🔗 링크 컨트롤은 `ai-i18n-tools dashboard`이 실행 중인 **터미널**에 파일/행 힌트를 기록합니다.
7. 잠긴 UI-label 경고는 **Glossary Review**에서 검토됩니다. 오류가 `Glossary label missing`인 실패 행에는 여전히 **Add skip**이 있으며, 이를 클릭하면 더 광범위한 `glossary.labelCheckSkips` 항목이 작성됩니다. 단일 세그먼트만 잘못된 경우에는 승인 또는 수정을 우선적으로 선택하세요.
8. 프로젝트의 **source file**을 수정한 다음 `translate-docs` 또는 `sync`를 다시 실행하세요. 성공적으로 실행한 후에도 목록이 **out of date** 상태로 보이면 `ai-i18n-tools sync --force-update`를 실행하고 대시보드를 새로 고침하세요. glossary-label 경고는 실행을 중단시키지 않으며, `--recheck-glossary-warnings`을 사용하여 해당 캐시된 세그먼트를 다시 확인하세요.

UI와 함께 파일 기반 디버깅을 수행하려면, `translate-docs`, `translate-ui`, `translate-json`, `translate-svg` 또는 `sync`에서 전역 `--debug-failed`을(를) 전달하여 버려진 각 모델 시도(프롬프트, 원시 출력, 유효성 검사 오류)마다 `cacheDir` 아래에 `FAILED-TRANSLATION` 파일을 작성하도록 합니다. 여기에는 스크립트 폴백 경고도 포함되며, 모든 모델이 실패할 때만 해당하는 것은 아닙니다. [캐시 동작 및 `translate-docs` 플래그](/ko/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags)를 참조하세요.

<a id="failures-vs-markdown-issues"></a>
## 실패 vs 마크다운 문제

| | **실패** | **마크다운 문제** |
| --- | --- | --- |
| 기록된 시점 | 번역 중(로케일당) | 번역 전(소스 스캔) |
| 일반적인 원인 | 모델 출력이 나쁨, 유효성 검사 오류 | 일치하지 않는 강조, 닫히지 않은 코드 범위, 링크 외부의 볼드 |
| 수정 | 소스를 수정하고 다시 번역 | 소스 마크다운을 수정한 다음 다시 번역 |

[마크다운 문제](/ko/guide/translation-dashboard/markdown-issues)를 참조하여 사전 번역 정적 확인을 수행하십시오.
