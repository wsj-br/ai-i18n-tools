<a id="cli--models--languages"></a>
# CLI — 모델 및 언어

<a id="check-models"></a>
### `check-models`

**개요:** `ai-i18n-tools check-models [--refresh]`

활성 공급자의 `GET /models` 목록(멤버십 및 `expiration_date`)을 기준으로 구성된 각 모델 ID를 검증합니다. 해당 공급자의 API 키가 필요합니다(Ollama와 같이 키가 필요 없는 공급자는 제외). 구성된 ID가 누락되었거나 만료된 경우 0이 아닌 값으로 종료되며, 확인된 요청 시간 제한(`requestTimeout` 또는 공급자의 `requestTimeoutMs`, 그렇지 않은 경우 최상위 값)을 준수합니다. 공급자가 가격 정보를 반환하는 경우(예: OpenRouter), 프롬프트/완성 토큰 100만 개당 USD 가격도 표시합니다. 각 유효한 행에는 이 명령이 로드한 카탈로그의 채팅 모델을 기준으로 점수가 매겨진 [`suggest-models`](#suggest-models)와 동일한 품질 지수인 `index`(languagebench ChrF 및 Arena 점수에 100을 곱하고 소수점 첫째 자리까지 표시)가 표시됩니다. 순위가 지정되지 않았거나 ChrF 및 Arena 점수가 모두 없는 행에는 `—`이 표시됩니다. `providers.cheaperinference.zeroDataRetention`이 true이면 검사 시 `GET /v1/models?zdr=true`을 사용하며 카탈로그에 없는 ID는 실패 처리합니다.

OpenRouter의 경우, 나열된 ID라도 `expiration_date`가 없으면 사용할 수 없을 수 있습니다. `GET /models`은 행, 가격 및 API 경로를 유지하며, `GET /models/<id>/endpoints`는 실제로 해당 모델을 제공하는 공급자 목록입니다. 빈 목록은 채팅에서 반환하는 오류("더 이상 이 모델을 제공하는 공급자가 없습니다")와 동일합니다. `check-models`은 나열되어 있고 만료되지 않은 각 구성된 ID에 대해 엔드포인트 문서를 요청하며, 목록이 비어 있거나 요청이 실패하면 0이 아닌 값으로 종료됩니다. OpenRouter가 슬러그를 다시 작성하면 확인된 ID가 출력됩니다. `doctor`도 동일한 결과를 보고합니다. `list-models`, `suggest-models`(대시보드 모델 탭 포함) 및 번역 전에 실행되는 필터는 동일한 검사를 사용합니다. 즉, 해당 명령은 프로세스를 실패시키는 대신 ID를 생략합니다. 롤링 별칭(`~…`), `openrouter/…` 라우터 및 `-1` 가격이 책정된 행은 해당 엔드포인트 문서가 공급자 명단이 아니고 채팅에서 여전히 ID를 허용하기 때문에 검사되지 않습니다. 성공적인 공급자 검사는 `<cacheDir>/openrouter-serving-providers.json`(보통 `.translation-cache/openrouter-serving-providers.json`)로부터 6시간 동안 재사용됩니다. `list-models`, `suggest-models`, `check-models`, `doctor` 및 번역 전에 실행되는 필터는 해당 파일을 공유합니다. 누락되었거나 6시간보다 오래된 ID는 다시 검사됩니다. 실패한 검사는 저장되지 않습니다. `list-models`, `check-models` 및 `suggest-models`에서의 `--refresh`은 다시 검사합니다. `GET /models`은 매번 요청되므로 가격과 새 행은 최신 상태로 유지됩니다. 다른 공급자는 이 엔드포인트 목록을 가지고 있지 않으므로 카탈로그 멤버십 및 `expiration_date` 상태를 유지합니다.

**주요 옵션:** `--refresh`

**참고:** [AI 모델](/ko/guide/ai-models#check-models), [LLM 제공업체](/ko/guide/providers-and-models)

---

<a id="list-models"></a>
### `list-models`

**개요:** `ai-i18n-tools list-models [--refresh]`

활성 공급자가 `GET /models` 목록을 통해 알리는 모든 모델을 나열합니다(ID순 정렬, 활성 공급자는 구성 `provider` 키를 따르며 `-P` / `--provider`으로 재정의 가능). 해당 공급자의 API 키가 필요합니다(Ollama와 같이 키가 필요 없는 공급자는 제외). 공급자가 가격 정보를 반환하는 경우(예: OpenRouter), 프롬프트/완성 토큰 100만 개당 USD 가격도 표시하며 `expiration_date`를 초과하는 항목에 태그를 지정합니다. 각 행에는 이 목록을 기준으로 점수가 매겨진 [`suggest-models`](#suggest-models)와 동일한 품질 지수인 `index`가 표시됩니다. 만료된 행, 채팅이 아닌 행 또는 ChrF와 Arena 점수가 모두 없는 행에는 `—`이 표시됩니다. `providers.cheaperinference.zeroDataRetention`이 true이면 목록은 `GET /v1/models?zdr=true`입니다. OpenRouter의 경우, 나열되어 있지만 공급자 목록이 비어 있는 ID는 생략됩니다. 엔드포인트 요청이 실패하면 해당 ID는 유지되며 검사가 완료되지 않았음을 알립니다. 이 검사를 건너뛰는 라우터는 [check-models](#check-models)를 참조하십시오.

**주요 옵션:** `--refresh`, `-P` / `--provider`

**참고:** [AI 모델](/ko/guide/ai-models#list-models), [LLM 제공업체](/ko/guide/providers-and-models)

---

<a id="suggest-models"></a>
### `suggest-models`

**개요:** `ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]`

활성 공급자의 채팅 모델 순위를 매기고 상위 모델(기본값 8개)을 출력합니다. 테이블 열은 순서대로 순위, 모델 ID, 인덱스(품질 점수 * 100, 소수점 이하 한 자리), 측정된 languagebench ChrF, 측정된 Arena 점수, 입력 가격, 출력 가격, 100만 토큰당 USD 혼합 가격, 프론티어 티어입니다. 누락된 측정값은 `—`입니다. 이 명령에는 해당 공급자의 API 키가 필요합니다(Ollama와 같이 키가 필요 없는 공급자는 제외). 활성 공급자는 구성 `provider`을 따릅니다. `-P` / `--provider`으로 재정의할 수 있습니다.

후보 모델은 공급자의 `GET /models` 목록에서 가져옵니다. `providers.cheaperinference.zeroDataRetention`이(가) true이면 해당 요청은 `GET /v1/models?zdr=true`됩니다. 만료된 행과 채팅용이 아닌 행(임베딩, 음성, 이미지, 비디오, 조정, 리랭커)은 제외됩니다. OpenRouter의 경우, 공급자 목록이 비어 있거나 공급자 확인에 실패한 행은 순위 지정 전에 제외되므로 `--apply`을(를) 통해 출력하거나 기록할 수 없습니다. 이 생략은 별도의 알림 없이 처리됩니다. 이 확인 절차를 건너뛰는 라우터에 대해서는 [check-models](#check-models)를 참조하십시오. 카탈로그 요청이 실패하면 명령은 1을 반환하며 종료됩니다.

이 지수는 languagebench ChrF 및 Arena 점수로만 구성된 품질 지수입니다. 가격은 지수에 포함되지 않습니다. OpenRouter `:batch`, `:free` 및 `:tee` ID는 기본 모델의 점수를 사용하며, GPT-5.6 및 GPT-6 `-pro` ID도 마찬가지입니다. `--quality`가 기본값입니다. 지수별로 정렬한 다음, 두 모델의 지수가 같을 경우 혼합 가격이 더 저렴한 순으로 정렬합니다. `--price`는 품질-가격 파레토 최적 경계선을 가장 저렴한 순으로 나열합니다. 다른 모델보다 비용이 높지 않으면서 지수는 같거나 더 높고, 가격이 더 저렴하거나 지수가 더 높은 모델이 있으면 해당 모델은 지배된 것으로 간주합니다. 혼합 가격과 지수가 정확히 일치하면 동일한 계층으로 분류됩니다. 지배되지 않은 모델은 1계층이 되며, 그다음은 2계층이 되는 식입니다. 계층은 최상의 지수로부터의 거리가 아닌 해당 깊이를 의미합니다. 가격이 없는 모델과 품질 하한선 미만의 모델은 경계선 뒤에 배치됩니다. 두 플래그를 모두 전달하면 오류가 발생합니다. 둘 다 전달하지 않으면 품질 기준으로 정렬합니다. 구성의 선택적 `modelSuggestion` 가중치는 각 프로필의 ChrF/Arena 혼합 및 품질 하한선을 대체합니다. [Configuration](/ko/reference/configuration#modelsuggestion-optional)을 참조하십시오. 동일한 순위 지정 방식이 [dashboard Models tab](/ko/guide/translation-dashboard/models)에서도 사용됩니다.

ChrF는 메트릭이 `chrf`인 languagebench `translation_from` 및 `translation_to` 행의 평균이며, 이 프로젝트의 `sourceLocale` 및 `targetLocales`로 제한됩니다. 로케일은 languagebench 언어 코드(기본 하위 태그이며, `pt-BR`를 `pt`으로, `zh-Hant`을 `zh`으로, 그리고 `yue`와 같은 몇 가지 별칭이 있습니다)로 매핑됩니다. 빈 세트는 `en`을 사용합니다. Arena는 LMArena 전체 Arena 점수이며, Elo가 아닙니다.

`--locales`은(는) 쉼표로 구분된 대상 로캘 목록을 인자로 받습니다(예: `hi,zh-Hans`). 각 로캘은 별도의 표로 생성됩니다. 해당 표의 ChrF는 languagebench `translation_to` 전용입니다. 즉, languagebench의 파트너 언어 조합에서 해당 로캘의 언어 코드로 번역된 값입니다. 이는 이 프로젝트의 소스 로캘에서 대상 로캘로의 점수가 아닙니다. `zh-Hans`은(는) `zh`을(를) 사용합니다. `zh-Hant`은(는) `zh` 및 `yue`을(를) 사용합니다. Arena는 전체 Arena 점수를 유지합니다. `--locales`이(가) 생략될 때 사용되는 프로젝트 전체 인덱스는 여전히 양방향의 평균을 구합니다. 생략된 `--top`은(는) 이 모드에서 3, 그 외의 경우 8입니다. 명시적인 `--top`은(는) 모든 로캘에 적용됩니다. 가격 및 델타 필터는 각 목록에 적용됩니다. 제목에는 로캘과 코드가 표시됩니다(예: `zh-Hant (into zh, yue)`). `--locales`은(는) `--list`과(와) 결합할 수 없습니다. 로캘이 중복되면 오류가 발생합니다. 언어 간 ChrF가 없는 로캘도 인덱스가 Arena 전용이라는 경고와 함께 출력됩니다.

혼합 가격은 100만 토큰당 `(3 × input + output) / 4` USD입니다. 그 출처는 다음 순서로 결정됩니다. 0이 아닌 카탈로그 요율, 그 다음 models.dev 입력 및 출력 요율, 그 다음 languagebench의 단일 비용 수치입니다. `0`의 카탈로그 가격은 가격이 책정되지 않은 것이지 무료가 아닙니다. 알 수 없는 가격은 인덱스를 변경하지 않습니다. `--quality`에서는 동일한 인덱스 중에서 마지막으로 정렬됩니다. `--price`에서는 하한선을 통과한 가격이 책정되지 않은 모델이 모든 프론티어 티어 뒤에 옵니다.

누락된 ChrF는 품질 하한선 아래로 정렬됩니다. ChrF 또는 Arena가 누락되었을 때 사용되는 플레이스홀더 값 `0.35` 및 `0.45`은 인덱스에만 영향을 미칩니다. 테이블에는 대신 `—`가 출력됩니다. `frontier` 열은 하한선을 통과한 지배되지 않는 가격 책정 모델의 경우 `1`이고, 다음 티어의 경우 `2`이며, 모델에 가격이 없거나, 하한선 미만이거나, 별칭인 경우 `—`입니다. ChrF, Arena 점수, 입력 가격 및 출력 가격을 공유하는 두 ID는 별칭입니다. 더 짧은 ID가 유지되며, 날짜가 없는 ID가 날짜가 있는 ID보다 우선합니다(`preview-06-05`, `20241022`). 별칭 행은 전체 순위에 남아 있으며 테이블, `--json` 및 `--apply`에서는 제외됩니다. `--list`은 여전히 이를 표시합니다. 출력된 행에 지배된 모델이 포함된 경우, 테이블 아래의 줄은 이를 능가하는 티어 1 모델의 이름을 지정합니다.

`--quality`는 하한선을 통과한 모델을 먼저 배치하고, 그 다음 더 높은 인덱스, 그 다음 더 저렴한 혼합 가격을 배치합니다. `--top`(기본값 `8`, 1 이상의 정수)는 아래 필터 적용 후 테이블, `--json` 조각, `--apply`를 함께 제한합니다.

`--list`은 활성 공급자의 구성된 `translationModels`에 대해 동일한 열을 해당 순서대로 출력하며 `--top`는 무시합니다. 순위 열은 여전히 전체 순위에서의 각 모델 위치를 나타냅니다. 카탈로그에서 누락되었거나, 만료되었거나, 채팅 모델이 아닌 구성된 ID도 측정값에 `—`을 표시하며 나열됩니다. `--list`는 `--apply`와 결합할 수 없습니다.

별칭 행은 `--list`을 사용하는 경우를 제외하고 먼저 제거됩니다. 그런 다음 `--max-price`은 100만 토큰당 혼합 가격이 해당 USD 이하인 모델을 유지합니다. 혼합 가격이 없는 모델은 제외됩니다. 이어서 `--max-output`는 100만 토큰당 출력 가격이 해당 USD 이하인 모델을 유지합니다. 출력 가격이 없는 모델은 제외됩니다. 그 후 `--min-delta`은 나머지 행을 순회하며 인덱스가 이전에 유지된 모델과 최소한 해당 포인트만큼 차이가 나는 경우에만 모델을 유지합니다. 첫 번째로 남은 모델은 항상 유지됩니다. `0`의 델타 값은 행을 삭제하지 않습니다. 델타가 `0`보다 크면 인덱스가 없는 행은 제외됩니다. 순위 번호는 전체 목록의 번호를 유지합니다. `--list`을 사용하면 순회는 `translationModels` 순서를 따르며 별칭을 유지합니다. 세 가지 필터는 `--json` 및 `--apply`에도 적용됩니다. 적용될 품질 목록의 경우, `--max-price` 및 `--max-output`은 예산 내에서 대체 모델을 유지하고 `--min-delta`는 작은 인덱스 단계를 삭제합니다. 상한선 아래의 지배된 행은 남을 수 있으며, 프런티어 열과 표 아래의 선이 이를 보여줍니다. [Models tab](/ko/guide/translation-dashboard/models)에도 동일한 세 가지 컨트롤이 있으며 별칭도 생략합니다.

`--json`은 이 객체를 stdout에 기록하고(공급자 블록 내에 붙여넣기), 테이블과 속성 바닥글을 stderr로 보냅니다:

```json
{
  "translationModels": ["model-a", "model-b"]
}
```

`--locales`을(를) 사용하면 `--json`은(는) 이 조각을 대신 작성합니다. 언어 간 ChrF가 없는 로캘은 제외됩니다:

```json
{
  "localeModels": [{ "locale": "hi", "models": ["model-a", "model-b"] }]
}
```

`--apply`은(는) 현재 구성을 형제 `ai-i18n-tools.config.{timestamp}.backup.json` 파일(또는 `-c`이(가) 다른 파일을 지정할 경우 `{name}.{timestamp}.backup.json`)로 복사한 다음, `providers.<active>.translationModels`을(를) 해당 ID로 바꿉니다. 이름이 충돌하면 `.backup.json` 앞에 `-2`, `-3` 등이 추가됩니다. 복사에 실패하면 구성 파일은 변경되지 않습니다. `uiModels` 및 `localeModels`은(는) 변경되지 않습니다. 점수는 구성 파일에 기록되지 않습니다. **Project** 탭의 대시보드 **Update config** 버튼은 동일한 백업을 작성합니다.

`--locales`과(와) 함께 `--apply`을(를) 사용하면 동일한 백업을 사용한 다음, 언어 간 ChrF가 있는 로캘에 대해 `providers.<active>.localeModels`을(를) 업서트(upsert)합니다. 대소문자를 구분하지 않는 일치 항목은 해당 항목의 모델을 교체하고 저장된 철자를 유지합니다. 새 로캘은 전달한 철자와 함께 추가됩니다. `translationModels`, `uiModels` 및 기타 로캘 항목은 유지됩니다. 언어 간 ChrF가 없는 로캘은 건너뜁니다. 로캘을 건너뛰면 명령은 다른 항목을 작성한 후 1을 반환하며 종료됩니다. 모든 로캘을 건너뛰면 파일은 변경되지 않습니다.

OpenRouter 공급자 검사는 `<cacheDir>/openrouter-serving-providers.json`에 6시간 동안 캐시됩니다. `--refresh`은 해당 카탈로그 ID를 다시 검사하고 아래에 설명된 벤치마크 파일을 다시 다운로드합니다. `list-models --refresh` 및 `check-models --refresh`은 벤치마크를 다시 다운로드하지 않고 공급자 목록을 검사합니다. [check-models](#check-models)를 참조하십시오.

벤치마크 데이터는 `<cacheDir>/benchmark-scores.json`(일반적으로 `.translation-cache/benchmark-scores.json`)에 7일 동안 캐시됩니다. 원시 데이터 세트는 런타임에 다운로드되며 패키지에 포함되어 제공되지 않습니다. `--refresh`는 languagebench, Arena 및 models.dev를 다시 다운로드합니다. `--refresh` 중에 실패한 소스는 이전 캐시에서 채워지지 않습니다. `--refresh`가 없으면 실패한 다운로드는 캐시된 슬라이스를 재사용합니다. languagebench 또는 Arena 중 하나가 실패하면, 명령은 다른 하나로 순위를 매기고 어떤 소스가 실패했는지 알려줍니다. 둘 다 실패하면 1로 종료됩니다. models.dev 실패는 카탈로그 가격을 그대로 유지합니다. 대시보드에는 새로 고침 제어가 없습니다. CLI에서 `--refresh`를 실행한 다음 모델 탭을 다시 로드하십시오.

바닥글은 languagebench(CC BY-SA 4.0), LMArena Arena 점수(CC BY 4.0) 및 models.dev(MIT)의 출처를 밝힙니다.

**주요 옵션:** `--quality`, `--price`, `--top`, `--locales`, `--json`, `--apply`, `--list`, `--max-price`, `--max-output`, `--min-delta`, `--refresh`, `-P` / `--provider`

**참고:** [AI 모델](/ko/guide/ai-models), [모델 탭](/ko/guide/translation-dashboard/models)

---

<a id="bench-models"></a>
### `bench-models`

**개요:** `ai-i18n-tools bench-models [--model <ids>] [--text <text> | --file <path>] [--source <locale>] [--target <locale>]`

하나의 샘플을 격리 상태에서 번역하여 구성된 각 모델을 벤치마크합니다(단일 모델 클라이언트, 폴백 체인 없음). 모델 ID, 입력/출력 토큰, 실제 번역 시간, USD 비용(비용을 보고하지 않는 프로바이더의 경우 `—`)의 표를 출력하며, 합계 행과 모델별 실패도 함께 표시합니다.

모델은 기본적으로 활성 프로바이더의 `translationModels`, `uiModels`, `localeModels` ID의 합집합입니다(`--model`로 재정의 가능); 샘플은 기본적으로 내장 영어 마크다운 블록입니다(`--text` / `--file`로 재정의 가능); 소스/타겟은 기본적으로 구성 `sourceLocale` 및 첫 번째 `docs[]` 타겟 로케일이며, 최상위 `targetLocales`로 폴백합니다(`--source` / `--target`로 재정의 가능). 모델을 병렬로 실행하며, 구성 `concurrency`(기본값 4)에 의해 제한됩니다; 각 모델은 여전히 개별적으로 시간이 측정됩니다. 활성 프로바이더의 API 키가 필요합니다.

**주요 옵션:** `--model`, `--text`, `--file`, `--source`, `--target`

**참고:** [AI 모델](/ko/guide/ai-models#bench-models)

---

<a id="list-languages"></a>
### `list-languages`

**개요:** `ai-i18n-tools list-languages [search]`

번들된 UI 언어 카탈로그(`data/ui-languages-complete.json`)를 사람이 읽을 수 있는 표(코드, 텍스트 방향, 영어 이름, 원어 이름)로 나열합니다. 구성이나 API 키가 필요하지 않습니다. 선택적 `search` 용어를 전달하여 코드, 원어 이름, 영어 이름 또는 방향에 해당 용어가 포함된 항목만 유지합니다(대소문자 구분 안 함)(예: `list-languages portuguese`, `list-languages rtl`, `list-languages zh`).
