<a id="ai-models"></a>
# AI 모델

모델은 공급자에 있는 이름이 지정된 하나의 시스템입니다(예: `google/gemini-2.5-flash` 또는 `gpt-5-mini`). `init`는 선택한 공급자에 대한 시작 `translationModels` 목록을 작성합니다. 이 목록을 시작점으로 사용하세요.

`suggest-models`를 사용하거나 번역 대시보드의 **모델** 아래에서 동일한 순위를 사용하여 이 프로젝트의 목록을 선택하세요. 두 방법 모두 게시된 벤치마크를 기준으로 활성 공급자의 채팅 모델 순위를 매기고 그 결과를 `translationModels`에 쓸 수 있습니다. 먼저 공급자와 해당 API 키를 설정하세요. [LLM 공급자](/ko/guide/providers-and-models).

<a id="start-with-a-ranked-list"></a>
## 순위 목록으로 시작하기

<a id="from-the-command-line"></a>
### 명령줄에서

`suggest-models`은(는) 현재 활성 공급자가 제공하는 채팅 모델의 순위를 매기고 간단한 표를 출력합니다. **Models** 탭은 동일한 목록을 사용합니다. OpenRouter의 경우, 공급자가 제공하지 않거나 공급자 확인에 실패한 행은 순위 지정 전에 제외되므로 `--apply`을(를) 사용하여 출력하거나 기록할 수 없습니다.

```bash
ai-i18n-tools suggest-models
ai-i18n-tools suggest-models --top 10 --max-price 6
```

`--quality` 및 `--price`은(는) 해당 표의 순서를 결정합니다. `--quality`이(가) 기본값입니다. 두 플래그를 모두 전달하는 것은 오류입니다.

두 순서 모두 품질 하한선을 유지합니다. ChrF 측정값이 없는 모델과 최상의 측정 ChrF보다 너무 낮은 모든 모델은 하한선을 통과한 모델 뒤에 정렬됩니다. `--quality`은(는) `--price`보다 더 엄격한 하한선을 사용합니다. 백분율 및 인덱스 공식은 [순위 결정 방식](#how-the-ranking-chooses)에 나와 있습니다.

`--quality`은(는) 인덱스 기준(높은 순)으로 정렬하며, 동점일 경우 더 저렴한 혼합 가격을 기준으로 합니다. 인덱스는 languagebench ChrF와 Arena Score에 100을 곱한 값입니다. 인덱스가 높을수록 이 프로젝트의 언어와 더 잘 일치합니다. 이 순서에서 [frontier](#reading-the-frontier-column) 열은 레이블입니다.

`--price`은(는) [frontier](#reading-the-frontier-column) 계층별로 정렬합니다. 계층 1은 가장 저렴한 것부터 비싼 순으로, 그다음 계층 2도 같은 방식으로 정렬됩니다. 계층 1의 각 단계는 비용이 더 높고 인덱스도 더 높습니다.

열은 순위, 모델 ID, 인덱스, 측정된 ChrF, 측정된 Arena Score, 입력 가격, 출력 가격, 100만 토큰당 USD 기준 혼합 가격, frontier 계층입니다. 측정값이 누락된 경우 `—`으로 표시됩니다. 다른 행의 ChrF, Arena Score, 입력 가격 및 출력 가격과 중복되는 ID는 이 표에서 제외됩니다. `--list`은(는) 이를 계속 출력합니다.

테이블이 올바르게 보일 때 해당 목록을 구성에 작성합니다:

```bash
ai-i18n-tools suggest-models --apply
ai-i18n-tools suggest-models --apply --top 10 --max-price 6
```

`--apply`은(는) `providers.<active>.translationModels`을(를) 대체합니다. 먼저 현재 구성을 동일한 위치의 `ai-i18n-tools.config.{timestamp}.backup.json`에 복사합니다. `uiModels` 및 `localeModels`은(는) 그대로 유지됩니다.

`--top`(기본값 8)은(는) 표와 `--apply`에 포함할 ID의 개수입니다. 첫 번째 ID는 번역 시 가장 먼저 시도하는 모델입니다.

`--max-price`, `--max-output` 및 `--min-delta`은(는) `--top` 이전에 해당 목록을 좁힙니다. 가격 상한선은 예산 내에서 대체 모델을 유지합니다. `--min-delta`은(는) 인덱스가 바로 위에 유지된 모델과 차이가 거의 없는 모델을 삭제합니다.

`--locales hi,zh-Hans`은(는) 각 대상 로캘의 순위를 개별적으로 매깁니다. `--apply`을(를) 사용하면 해당 ID를 `localeModels`에 기록합니다. 이 모드에서 기본 `--top`은(는) 3입니다.

로캘에 대한 ChrF는 해당 로캘의 언어 코드에 대한 languagebench의 언어 내 점수(`translation_to`)입니다. 이는 이 프로젝트의 소스 로캘보다 더 많은 언어를 포함하는 languagebench의 파트너 언어에서 해당 언어로의 번역을 평균한 값입니다. `--locales`이(가) 생략될 때 사용되는 프로젝트 전체 인덱스는 프로젝트 언어로의 번역 및 프로젝트 언어로부터의 번역을 평균합니다. 언어 내 ChrF가 없는 로캘은 `--apply`에서 건너뜁니다.

<a id="from-the-dashboard"></a>
### 대시보드에서

**모델** 탭에는 동일한 순위가 표시되며 각 행에 확인란이 있습니다.

```bash
ai-i18n-tools dashboard
```

**Models**를 엽니다. **Project**는 `translationModels` 목록입니다. **+** 를 누르면 해당 로캘에 대한 모델 순위를 매기고 `localeModels`을(를) 기록할 수 있는 로캘 탭이 추가됩니다.

**Quality** 또는 **Price**를 선택합니다. **Quality**는 `--quality`입니다. **Price**는 `--price`입니다. 원하는 행을 선택하십시오. 선택된 행은 위에서 아래로 번역 시 시도할 순서가 됩니다.

**Update config**는 확인을 요청하고 동일한 종류의 백업을 기록한 후 해당 순서를 저장합니다. **Copy JSON**는 직접 붙여넣기를 원하는 경우 일치하는 JSON 조각을 클립보드에 복사합니다. **Remove locale**는 해당 `localeModels` 항목을 삭제합니다.

**Max blended price**, **Max output price** 및 **Min index delta**는 `--max-price`, `--max-output` 및 `--min-delta`와 일치합니다. 컨트롤 및 열: [Models 탭](/ko/guide/translation-dashboard/models).

<a id="how-the-ranking-chooses"></a>
### 순위 결정 방식

해당 목록은 공급자의 라이브 채팅 카탈로그에 대한 벤치마크 순위입니다. 첫 실행은 세 개의 공개 데이터셋을 다운로드하며 시간이 다소 걸릴 수 있습니다. 이후 실행은 7일 캐시를 재사용합니다.

| 신호 | 기여 항목 | 출처 |
| --- | --- | --- |
| ChrF | 프로젝트 언어에 대한 번역 품질 | [languagebench](https://huggingface.co/spaces/fair-forward/languagebench) (CC BY-SA 4.0) |
| Arena Score | 일대일 비교를 통한 전반적인 선호도 | [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0) |
| 100만 토큰당 USD | 입력, 출력 및 혼합 가격 `(3 × input + output) / 4` | 공급자가 요율을 게시할 때의 카탈로그, 그렇지 않으면 [models.dev](https://models.dev/) (MIT) |

이러한 신호로부터 순위 지정은 각 후보 모델에 대해 인덱스(ChrF 및 Arena Score)와 [Pareto frontier](https://en.wikipedia.org/wiki/Pareto_frontier) 계층(인덱스 대 혼합 가격)이라는 두 가지 값을 도출합니다.

ChrF는 `sourceLocale` 및 `targetLocales`에 대해 languagebench의 번역 점수를 사용합니다. 로캘은 languagebench 언어 코드(기본 하위 태그)에 매핑되며, `pt-BR`에서 `pt`으로, `zh-Hant`에서 `zh` 및 `yue`으로의 별칭과 같은 매핑이 포함됩니다. 프로젝트 지수는 해당 언어로의 번역 및 해당 언어로부터의 번역을 평균화합니다. `--locales` 순위는 선택한 로캘로의 번역만 사용합니다. 해당 언어를 잘 번역하는 모델이 전반적으로 좋은 점수를 받는 모델보다 높은 순위를 차지합니다.

임베딩, 이미지, 음성 및 기타 채팅 이외의 모델은 건너뛰며, 만료 날짜가 지난 ID도 마찬가지입니다.

지수는 ChrF(기본값 55%)와 Arena Score(기본값 45%)에 가중치를 둡니다. 각 점수는 제공업체의 채팅 카탈로그 내 최고 점수를 기준으로 정규화된 다음, 결합되어 0~100 척도에서 소수점 첫째 자리까지 반올림됩니다. 합계 내에서 측정값이 누락된 경우 대체 값(`0.35`은 ChrF, `0.45`은 Arena)이 채워집니다. 표에는 여전히 `—`가 표시됩니다.

`:batch`, `:free` 또는 `:tee`를 추가하는 OpenRouter ID는 기본 ID와 동일한 ChrF 및 Arena 점수를 사용합니다. 변형 모델은 자체 가격을 유지합니다. GPT-5.6부터 OpenAI `-pro` ID는 프로 추론 모드의 동일한 모델이므로, 벤치마크에서 `-pro` 슬러그를 별도로 점수화하지 않은 경우 기본 ID의 점수를 사용합니다.

품질 하한선은 최소 ChrF입니다. `--quality`의 경우 후보 풀 내 최고 ChrF의 70%, `--price`의 경우 60%입니다. ChrF 측정값이 없는 모델을 포함하여 하한선 미만의 모델은 하한선을 통과한 모델 뒤에 정렬되며 frontier 열에 `—`가 표시됩니다. 선택적 사용자 지정 가중치 및 하한선은 [`modelSuggestion`](/ko/reference/configuration#modelsuggestion-optional)에서 확인할 수 있습니다.

ChrF, Arena Score, 입력 가격 및 출력 가격을 공유하는 두 ID는 별칭입니다. 제안 사항에서는 더 짧은 ID를 유지하며, 날짜가 포함된 ID보다 날짜가 없는 ID(예: `preview-06-05` 또는 `20241022`)를 우선합니다. 다른 ID는 전체 순위에 남아 있으므로 `--list`에서 구성된 별칭을 계속 표시할 수 있습니다. 해당 ID는 표, `--json` 및 `--apply`에서 제외됩니다.

<a id="reading-the-frontier-column"></a>
#### frontier 열 읽기

frontier 열은 계층(tier)입니다. 다른 모델이 (혼합 가격 기준으로) 더 비싸지 않으면서 지수는 최소한 같고, 가격이 엄격하게 더 저렴하거나 지수가 엄격하게 더 높으면 해당 모델은 지배당하는 것으로 간주됩니다. 계층은 해당 체인의 길이입니다. 두 행에 `3` 및 `4`이 표시되더라도 두 모델 모두를 능가하는 1계층 모델의 범위 내에 있을 수 있습니다. `--quality`에서 이 열은 레이블입니다. `--price`에서 이 열은 정렬 순서입니다.

- `1`은 더 저렴하면서 지수가 더 높은 다른 모델이 없음을 의미합니다. `--price`에서 1계층은 가장 저렴한 것부터 가장 비싼 것 순으로 나열되며, 각 단계는 비용이 더 높고 지수가 더 높습니다. `--min-delta`는 작은 이득만 추가하는 단계를 숨깁니다.
- `2`은 모델이 지배당하지만 1계층 모델에 의해서만 지배당함을 의미합니다. 표 아래의 줄에는 각 지배당하는 행을 능가하는 1계층 모델의 이름이 나열됩니다. 대시보드에서 값을 가리키면 동일한 모델을 볼 수 있습니다.
- `3` 이상은 동일한 규칙을 한 단계 더 아래로 따릅니다.
- `—`는 모델에 가격이 없거나, 품질 하한선 미만이거나, 다른 행의 별칭임을 의미합니다. 해당 행은 계층 비교에서 제외됩니다.

티어 1은 효율성 검사입니다. 다른 어떤 것도 엄격히 더 저렴하면서 점수가 더 높지 않습니다. 더 높은 티어도 목록에 포함될 수 있습니다. 공급업체 다양성, 속도 제한, 지연 시간 및 컨텍스트 창은 인덱스 외부에 있으며, 티어 1 모델이 속도 제한에 걸리거나 배치를 거부할 때 다른 공급업체의 대체 모델이 여전히 도움이 됩니다. 동일한 모델의 다른 ID는 도움이 되지 않습니다.

별칭이 아닌 정확한 동점(동일한 혼합 가격 및 동일한 인덱스, 다른 토큰 가격 또는 다른 점수)은 티어를 공유합니다. 인덱스는 테이블에 표시된 대로 소수점 첫째 자리까지 반올림하여 비교됩니다.

티어는 전체 카탈로그를 기준으로 계산되므로 `--max-price`, `--max-output`, `--min-delta` 및 `--top`은(는) 행 번호를 다시 매기지 않고 행을 숨깁니다. 전체 목록에서 티어 1인 모델은 가격 상한 적용 후에도 티어 1로 유지됩니다. `--max-price`은(는) 혼합 예산을 초과하는 모델을 제외하고, `--max-output`은(는) 출력 예산을 초과하는 모델을 제외합니다. 두 경우 모두 상한선 아래의 모든 지배된 행을 제거하지는 않습니다. 프런티어 열과 테이블 아래의 선이 이를 보여줍니다.

`suggest-models --refresh`는 데이터 세트를 다시 다운로드합니다. 그 후에 **모델** 탭을 다시 로드하세요.

`--json`, `--list` 및 점수 공식을 포함한 모든 플래그: [suggest-models](/ko/reference/cli-commands/models#suggest-models).

<a id="why-the-list-has-more-than-one-model"></a>
## 목록에 모델이 하나 이상인 이유

<a id="model-fallback-chain"></a>
### 모델 폴백 체인

`translationModels`는 순서가 있는 목록입니다. CLI는 첫 번째 모델을 시도합니다. 요청이 실패하거나, 구문 분석할 수 없는 응답을 받거나, 또는 잘못된 쓰기 시스템의 텍스트가 있는 경우, 해당 배치의 다음 ID를 시도합니다.

하나의 ID는 단일 실패 지점입니다. 모델은 시간 초과되거나, 이 도구가 거부하는 텍스트를 반환하거나, 한 언어는 잘 번역하고 다른 언어는 제대로 번역하지 못할 수 있습니다. 일반적인 경우는 `hi`이(가) 데바나가리어를 예상하는 로마자화된 힌디어입니다. 로마자화된 출력은 기본 스크립트 로케일에서는 거부됩니다. 로마자화를 유지해야 하는 로케일에는 `hi-Latn`와 같은 명시적인 `-Latn` 하위 태그가 필요합니다.

그렇기 때문에 목록에는 여러 ID가 포함되어 있으며, 가장 강력한 것이 먼저 옵니다. 목록의 순서는 번역이 시도하는 순서입니다.

**해결 계층** (중복 제거, 순서 유지):

| 파이프라인 | 순서 |
| -------------------------------------------- | --------------------------------------------------------- |
| UI (`translate-ui`, 복수형, `proofread-ui`) | `localeModels(locale)` → `uiModels` → `translationModels` |
| 문서, JSON, SVG | `localeModels(locale)` → `translationModels` |

대부분의 프로젝트는 `translationModels`만 설정합니다. 다른 두 목록은 한 종류의 텍스트나 한 언어에서 다른 모델을 먼저 시도해야 할 때 사용됩니다.

**UI 문자열.** 선택 사항인 `uiModels`는 일치하는 로캘별 재정의 다음에, 그리고 `translationModels` 전에 시도됩니다. UI 카피는 짧고 눈에 잘 띄므로 해당 체인에서 더 강력한 모델을 사용하는 것이 일반적인 분할 방식입니다. `suggest-models --apply`는 `translationModels`만 씁니다.

**단일 로캘.** 선택 사항인 `localeModels`는 BCP-47 태그를 모든 파이프라인에서 해당 로캘에 대해 먼저 시도되는 모델에 매핑합니다(`pt-br`가 `pt-BR`와 일치). 일본어, 한국어, 중국어는 범용 대체 모델을 사용할 때보다 `z-ai/glm-5.3` 및 `minimax/minimax-m2.7`와 같이 해당 스크립트에 맞게 조정된 모델에서 더 나은 성능을 보이는 경우가 많습니다. 일치하는 항목이 없으면 위의 파이프라인 계층만 적용됩니다.

예시(OpenRouter). ID는 세 목록의 형태를 보여줍니다. `suggest-models` 또는 **모델** 탭에서 `translationModels`를 가져옵니다. UI 카피나 단일 로캘에 자체 체인이 필요한 경우 `uiModels` 또는 `localeModels`를 추가하세요.

```json
{
  "provider": "openrouter",
  "providers": {
    "openrouter": {
      "translationModels": [
        "google/gemini-2.5-flash",
        "deepseek/deepseek-v4-flash",
        "openai/gpt-5-mini"
      ],
      "uiModels": ["anthropic/claude-sonnet-latest", "openai/gpt-5.4"],
      "localeModels": [
        { "locale": "ja", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "ko", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hans", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hant", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] }
      ]
    }
  }
}
```

`init`의 사전 설정 목록과 `provider` 및 `providers` 필드: [Configuration](/ko/reference/configuration#provider-and-providers).

<a id="check-list-and-benchmark"></a>
## 확인, 나열 및 벤치마킹

목록이 구성에 있으면 다음 명령을 사용하여 이를 검사할 수 있습니다. 번역은 이 명령을 사용하기 전에 실행될 수 있습니다.

<a id="check-models"></a>
### `check-models`

구성된 각 ID가 활성 공급자에 의해 여전히 제공되는지 확인합니다.

```bash
ai-i18n-tools check-models
ai-i18n-tools check-models --refresh
```

이 기능은 제공업체의 `GET /models` 엔드포인트를 호출하고, `translationModels`, `uiModels` 및 `localeModels`의 모든 ID를 확인하며, 누락되었거나 `expiration_date`가 지난 ID를 보고하고, 구성된 ID가 유효하지 않으면 0이 아닌 값으로 종료합니다. 제공업체가 가격을 게시하는 경우(OpenRouter 및 Cheaper Inference가 해당함), 100만 토큰당 USD도 표시합니다. 각 유효한 행에는 `index`가 포함되며, 이는 `suggest-models`과 동일한 지수입니다. 순위가 지정되지 않았거나 ChrF 또는 Arena가 없는 행에는 `—`이 표시됩니다.

OpenRouter는 모든 제공업체가 서비스 제공을 중단한 후에도 행을 유지할 수 있습니다. `expiration_date`은 비어 있게 되며, 채팅 시 "no provider serves this model anymore." 오류가 발생합니다. 제공업체 목록은 `GET /models/<id>/endpoints`이며, `GET /models`의 행이 아닙니다. `check-models`, `doctor`, `list-models`, `suggest-models` 및 번역 전에 실행되는 필터는 모두 해당 제공업체 목록을 사용합니다.

`check-models` 및 `doctor`은 목록이 비어 있는 구성된 ID를 거부합니다. `list-models` 및 `suggest-models`은 사용 가능한 모델에서 해당 ID를 생략합니다. 롤링 별칭(`~…`), `openrouter/…` 라우터 및 `-1`으로 가격이 책정된 행은 해당 엔드포인트 문서가 제공업체 명단이 아니며 채팅에서 여전히 해당 ID를 허용하므로 유지됩니다.

성공적인 제공업체 확인은 `<cacheDir>/openrouter-serving-providers.json`부터 6시간 동안 재사용됩니다. `list-models`, `check-models` 및 `suggest-models`에서의 `--refresh`은 다시 확인합니다.

<a id="list-models"></a>
### `list-models`

제공자가 광고하는 카탈로그를 id별로 정렬하여 출력합니다. 순위에서 제외된 id를 조회할 때 사용하세요. 각 행에는 `suggest-models`와 동일한 인덱스가 포함됩니다. OpenRouter의 경우, 목록에는 있지만 제공자 목록이 비어 있는 id는 생략됩니다. 만료된 행은 `[expired]`로 표시되어 유지되며, 인덱스에는 `—`가 표시됩니다. ChrF와 Arena가 모두 없는 행에는 `—`도 표시됩니다.

```bash
ai-i18n-tools list-models
ai-i18n-tools list-models --refresh
```

<a id="bench-models"></a>
### `bench-models`

구성된 각 모델을 통해 샘플 하나를 개별적으로 번역하고 입력 및 출력 토큰, 실제 경과 시간, USD 비용을 출력합니다. `suggest-models`는 위에서 게시된 점수를 사용합니다. `bench-models`는 모델을 호출하므로 API 크레딧을 사용하고 계정의 지연 시간과 가격을 표시합니다.

```bash
ai-i18n-tools bench-models
```

`translationModels`, `uiModels`, `localeModels`의 각 고유 ID는 대체(fallback) 없이 실행됩니다. 특정 비교를 수행하려면 샘플 또는 ID를 재정의하세요.

```bash
ai-i18n-tools bench-models --text "Hello world" --source en --target de --model openai/gpt-5-mini,google/gemini-2.5-flash
```

명령어 세부정보: [CLI — 모델 및 언어](/ko/reference/cli-commands/models).

<a id="further-reference"></a>
## 추가 참조

- [LLM 제공자](/ko/guide/providers-and-models) — 사전 설정, API 키 및 `-P`를 사용한 제공자 전환.
- [모델 탭](/ko/guide/translation-dashboard/models) — 대시보드 내 동일한 순위.
- [구성](/ko/reference/configuration#provider-and-providers) — `provider`, `providers`, `translationModels`, `uiModels`, `localeModels`, 시간 초과 및 비용 요율.
- [suggest-models](/ko/reference/cli-commands/models#suggest-models) — 플래그, 필터 및 점수 공식.

::: info 외부 벤치마크 출처
점수는 외부 데이터 소스에서 계산됩니다:

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench), CC-BY-SA-4.0 라이선스
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset), CC-BY-4.0 라이선스
- [models.dev](https://models.dev/) 가격, MIT 라이선스
:::
