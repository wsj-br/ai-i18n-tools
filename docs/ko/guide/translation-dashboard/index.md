<a id="translation-dashboard"></a>
# 번역 대시보드

번역 대시보드는 프로젝트의 번역 데이터를 검사하고 편집하기 위한 로컬 웹 UI입니다. 다음 세 가지 저장소에서 데이터를 읽습니다.

- SQLite 캐시 (`cacheDir`) — 문서 세그먼트 번역, 실패 기록, 마크다운 문제 스캔, 청구된 API 호출 사용량
- `strings.json` — UI 문자열 카탈로그 (일반 문자열 및 복수형 그룹)
- **사용자 용어집 CSV** (`glossary.userGlossary`) — `translate-ui` 및 `proofread-ui`에 대한 용어 힌트

번역 실행 후 이를 사용하여 문제를 찾거나, 잘못된 출력을 재정의하거나, 캐시 적용 범위를 검토할 수 있습니다. 수동으로 SQLite 또는 JSON을 파고들 필요가 없습니다.

<a id="start-the-dashboard"></a>
## 대시보드 시작

```bash
ai-i18n-tools dashboard
# Optional: choose port, do not auto-open browser
# ai-i18n-tools dashboard -p 8765 --no-open
```

기본 수신 대기 포트는 **8675**입니다. 해당 포트를 사용할 수 없는 경우, 서버는 다음 포트를 시도하고(최대 1000회 시도) 선택한 포트를 로그에 기록합니다. `dash`은(는) 동일한 별칭입니다. 지원 중단된 별칭 `editor`은(는) 여전히 작동하지만 경고를 출력합니다 — `dashboard` 또는 `dash`을(를) 사용하는 것을 권장합니다.

대시보드 UI는 CLI와 동일한 로케일 결정 방식을 사용합니다: `-L` / `--ui-lang` → `AI_I18N_LANG` → config `uiLanguage` → OS 로케일. [도구 UI 언어](/ko/guide/tool-ui-language)를 참조하세요.

헤더와 브라우저 탭 제목에는 대시보드 이름 뒤에 프로젝트 폴더가 표시됩니다(예: `ai-i18n-tools - Translation Dashboard - /path/to/project`).

![통계 탭이 표시된 번역 대시보드](/translation-dashboard.png)

<a id="which-tab-should-i-use"></a>
## 어떤 탭을 사용해야 합니까?

| 원하는 작업… | 탭 | 가이드 |
| --- | --- | --- |
| 번역에 실패한 문서 세그먼트 수정 | **실패** | [실패](/ko/guide/translation-dashboard/failures) |
| 번역하기 전에 원본 마크다운 수정 | **마크다운 문제** | [마크다운 문제](/ko/guide/translation-dashboard/markdown-issues) |
| 캐시된 문서 번역 재정의 | **문서** | [문서 캐시](/ko/guide/translation-dashboard/documentation-cache) |
| UI 레이블 수정 | **UI 문자열** | [UI 문자열 및 복수형](/ko/guide/translation-dashboard/ui-strings) |
| 복수형 수정 (`one`, `other`, …) | **UI 복수형** | [UI 문자열 및 복수형](/ko/guide/translation-dashboard/ui-strings) |
| UI 번역을 위한 용어 잠금 | **용어집** | [용어집](/ko/guide/translation-dashboard/glossary) |
| 검토 잠김 UI-label 경고 | **용어집 검토** | [용어집 검토](/ko/guide/translation-dashboard/glossary-review) |
| 캐시 적용 범위 및 모델 사용량 확인 | **통계** | [통계](/ko/guide/translation-dashboard/statistics) |
| API 호출 토큰 및 비용 보기 | **사용량 및 비용** | [사용량 및 비용](/ko/guide/translation-dashboard/usage) |
| 번역 모델 선택 | **모델** | [모델](/ko/guide/translation-dashboard/models) |

<a id="after-you-edit"></a>
## 편집 후

| 편집한 항목… | 다음을 실행… | 피해야 할 항목… |
| --- | --- | --- |
| 문서 캐시 행 | `sync --force-update` 또는 `translate-docs --force-update` | — |
| UI 문자열 또는 복수형 | 일반 `sync` 또는 `translate-ui` | `--force` (`user-edited` 행을 덮어씁니다) |
| 용어집 행 | 다음 `translate-ui` 또는 `proofread-ui` | — |
| 용어집 검토 승인 또는 수정 | 수정 후 문서를 새로 고치려면 `sync` 또는 `translate-docs` | 수정이 활성화된 동안 문서 캐시 행 편집 |

**문서화 (SQLite 캐시)** — 수동 편집 내용은 캐시 내에 `user-edited` 모델로 태그됩니다. 로캘 문자 체계 검사를 통과하지 못한 편집 내용(`hi`에 대한 로마자 표기 힌디어 등)은 경고를 표시하지만, 확인을 누르면 텍스트가 저장됩니다. 변경되지 않은 소스에 대해 `translate-docs` 또는 `sync`을 다시 실행하면 캐시된 번역을 재사용합니다(LLM 호출 없음). 디스크상의 마크다운을 캐시에서 새로 고치려면 `sync --force-update` 또는 `translate-docs --force-update`를 실행하십시오. 모든 파일을 다시 작성하지 않고(확인된 잘못된 스크립트 편집 포함) 모든 로캘을 다시 검증하려면 `--check-cache`을 사용하십시오. 캐시를 우회하여 LLM에서 다시 번역하려는 경우(수동 수정 사항을 덮어씀)에만 `--force`을 사용하십시오.

**UI 문자열(`strings.json`)** — 수동 편집은 `models[locale]`에서 `user-edited`로 태그됩니다. `translate-ui` 또는 `sync`를 다시 실행하면 이미 번역이 있는 항목은 건너뜁니다. UI 명령에서 `--force`를 사용하여 수동 수정을 다시 번역하고 덮어씁니다.

<a id="tips"></a>
## 팁

- **로그 링크 버튼**(테이블 행의 🔗)은 `ai-i18n-tools dashboard`이 실행 중인 **터미널**에 파일:행 힌트를 출력합니다. 브라우저에서 편집기로 이동할 때 유용합니다. Cursor, Antigravity 등 VS Code 기반 IDE를 사용하는 경우, 터미널 창에서 파일:행 링크를 `CTRL` 클릭하여 해당 행의 파일을 열 수 있습니다.
- **닫기**(탭 표시줄 오른쪽 상단)는 대시보드 서버를 정상적으로 종료합니다. 새 릴리스가 제공되면 옆에 있는 회색 알림이 GitHub 릴리스 페이지로 연결됩니다. `ai-i18n-tools upgrade`를 실행하여 설치하십시오. 바닥글에 설치된 버전이 표시됩니다. [업데이트 확인](/ko/reference/environment-variables#update-check)을 참조하십시오.
- 브라우저 탭이 열려 있는 상태에서 서버가 중지되면 오버레이가 나타납니다. `ai-i18n-tools dashboard`을 다시 시작하여 다시 연결하거나, 대시보드 작업이 완료되었으면 창을 닫으십시오.
