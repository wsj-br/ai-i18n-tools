<a id="cli--dashboard--glossary"></a>
# CLI — 대시보드 및 용어집

<a id="dashboard"></a>
### `dashboard`

**개요:** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

번역 대시보드(캐시 세그먼트, `strings.json`, 용어집, 실패, 통계, 사용량 및 모델 제안을 위한 로컬 웹 UI)를 실행합니다. 기본 포트는 **8675**입니다(사용할 수 없는 경우 다음 포트로 재시도). `--no-open`을 사용하면 기본 브라우저가 자동으로 열리지 않습니다. `dash`는 동일한 별칭입니다. 더 이상 사용되지 않는 별칭인 `editor`도 여전히 작동하지만 경고 메시지가 출력됩니다. 대시보드 헤더와 브라우저 탭 제목에는 대시보드 이름 뒤에 프로젝트 폴더가 추가됩니다.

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
