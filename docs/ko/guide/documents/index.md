<a id="documents"></a>
# 문서

`translate-docs`는 `docs[]` 구성 블록에 나열된 Markdown, MDX, `.astro` 및 일반 HTML 페이지용 파이프라인에 대한 참조입니다. 각 블록의 `contentPaths` 필드에는 번역할 파일 또는 폴더가 나열됩니다. 이 파일들은 `sourceLocale`로 작성되며, 어떤 언어든 될 수 있습니다. 예제의 영어는 샘플일 뿐입니다. 사이트에 처음으로 언어를 추가하시나요? [웹사이트 또는 문서 사이트에 i18n 추가](/ko/guide/add-i18n-to-website)에서 시작하세요. 리포지토리 README 및 일반적으로 앱과 함께 있는 기타 Markdown 파일의 경우: [README 및 Markdown 문서에 i18n 추가](/ko/guide/add-i18n-to-readme). 일반 HTML 페이지(로케일당 하나의 파일)는 [HTML 페이지](/ko/guide/documents/html-pages)에 설명되어 있습니다.

프레임워크 셸 문자열(탐색 모음, 사이드바, 테마)은 별도의 파이프라인이 아닌 동일한 실행에서 번역됩니다. 아래 표의 프레임워크 가이드에서 각각의 방법을 설명합니다. Docusaurus는 `docusaurusCatalogDir`, VitePress는 `docsOutput.vitepressThemeCatalog`, Nextra는 `docs[].nextraDictionaryPath`, Fumadocs는 `docsOutput.fumadocsUiCatalog`입니다. Nextra `_meta.ts` 및 Fumadocs `meta.json` 사이드바 레이블은 자동으로 수집됩니다. Astro Starlight는 많은 로케일에 대한 내장 UI 문자열을 제공하며, 선택적 재정의는 `docs[]` 블록에서 `jsonPathTemplate`을 사용할 수 있습니다.

마크다운에 포함된 PNG 및 기타 래스터 이미지에 대해서는 [이미지 및 스크린샷](/ko/guide/images-and-screenshots/)을 참조하십시오. `translate-docs`는 alt 텍스트만 번역하며 래스터 파일을 복사하지 않습니다.

README나 문서에서 선택적 **언어 전환기** 블록을 사용하려면 `docsOutput.style`를 `"flat"`로 설정하세요 — [언어 전환기](/ko/guide/documents/language-switcher)를 참조하세요.

[SVG](/ko/guide/svg-translation/) 파일은 `features.translateSVG`가 활성화된 경우 [`translate-svg`](/ko/reference/cli-commands/content#translate-svg)를 통해 번역됩니다 — `docs[]` / `contentPaths`를 통하지 않습니다.

문서 프레임워크의 셸/테마 문자열과 관련 없는 임의의 중첩된 UI JSON 번들은 `docs[]`이 아닌 [JSON](/ko/guide/json) 파이프라인에 속합니다.

각 UI 블록은 기본적으로 문서용 용어집 힌트로 `strings.json`을(를) 포함합니다(`uiGlossary`, 기본값 `true`). `translate-docs`은(는) 세그먼트에 일치하는 용어가 나타날 때 LLM 프롬프트의 힌트로 해당 번역을 재사용합니다. 문서 프롬프트에서 제외해야 하는 카탈로그의 `uiGlossary`을(를) `false`(으)로 설정합니다. 선택 사항인 `glossary.userGlossary`은(는) 제품 용어에 대한 CSV 재정의를 추가합니다(`translate-ui` 및 `proofread-ui`과(와) 공유됨). 좁은 열에 맞추기 위해 사용되는 간결한 UI 레이블 약어(예: `Size` → `Tam`)는 UI 번역에는 계속 사용할 수 있지만 문서 용어집 힌트에서는 제외됩니다. `glossary-generate`을(를) 사용하여 시작 CSV를 생성하고, 번역 대시보드의 [용어집](/ko/guide/translation-dashboard/glossary) 탭에서 행을 편집하거나, [구성 — `glossary`](/ko/reference/configuration#glossary) 및 [용어집](/ko/guide/glossary)을(를) 참조하십시오.

<a id="per-locale-model-overrides"></a>
### 로케일별 모델 재정의

`translate-docs` 및 `sync`의 문서 단계는 **대상 로케일별로** 모델을 확인합니다. 구성된 경우 `localeModels(locale)`를 먼저 확인하고, 그 다음 공급자의 전역 `translationModels` 체인을 확인합니다. 특정 언어에 기본 대체 목록과 다른 모델이 필요한 경우 이 기능을 사용하세요. 예를 들어 전역 체인이 포르투갈어를 처리하는 데 어려움을 겪을 때 `pt-BR` 문서에 Gemini를 선호하는 경우입니다. [AI 모델](/ko/guide/ai-models#model-fallback-chain) 및 [구성 - `localeModels`](/ko/reference/configuration#provider-and-providers)을 참조하세요.

<a id="which-guide-to-read"></a>
## 어떤 가이드를 읽어야 할까요?

| 설정 | 시작하기 |
| --- | --- |
| Docusaurus 사이트 | `init -t ui-docusaurus`, `docsOutput.style = "docusaurus"` - [Docusaurus](/ko/guide/integrations/docusaurus) |
| VitePress 사이트 | 테마용 `init -t ui-vitepress` + `vitepressThemeCatalog` - [VitePress](/ko/guide/integrations/vitepress) |
| Nextra 사이트 | 사전용 `init -t ui-nextra` + `nextraDictionaryPath` (sidebar `_meta.ts`는 자동) - [Nextra](/ko/guide/integrations/nextra) |
| Fumadocs 사이트 | UI용 `init -t ui-fumadocs` + `fumadocsUiCatalog` (sidebar `meta.json`는 자동) - [Fumadocs](/ko/guide/integrations/fumadocs) |
| Astro Starlight | `init -t ui-starlight` - [Astro Starlight](/ko/guide/integrations/astro#astro-starlight) |
| 일반 HTML 페이지 | `init -t docs-plain-html` - [HTML 페이지](/ko/guide/documents/html-pages) |
| 플랫 문서(README, 변경 로그 등) | [README 및 Markdown 문서에 i18n 추가](/ko/guide/add-i18n-to-readme) — `init -t docs-markdown` 또는 `--with-readme`. 레이아웃: [출력 레이아웃](/ko/guide/documents/output-layouts), [언어 전환기](/ko/guide/documents/language-switcher) |
| 번역된 파일이 저장되는 위치 | [출력 레이아웃](/ko/guide/documents/output-layouts) |
| 페이지 간 `#anchor` 링크 | [앵커 링크](/ko/guide/documents/anchor-links) |
| 링크 및 애셋 URL 재작성(`regexAdjustments`) | [링크 재작성](/ko/guide/documents/link-rewriting) |
| 문서의 스크린샷 | [이미지 및 스크린샷](/ko/guide/images-and-screenshots/) |
| 제품 용어 및 UI/문서 일관성 | [구성 — `glossary`](/ko/reference/configuration#glossary), [용어집](/ko/guide/glossary) |
| `translate-docs` 플래그 및 캐시 | [CLI 옵션](/ko/guide/documents/cli-options) |

<a id="step-1-initialise-for-documentation"></a>
## 1단계: 문서 초기화

```bash
ai-i18n-tools init -t ui-docusaurus -P openai
```

Astro Starlight 문서 사이트의 경우:

```bash
ai-i18n-tools init -t ui-starlight -P cheaperinference
```

VitePress 문서 사이트의 경우:

```bash
ai-i18n-tools init -t ui-vitepress -P anthropic
```

nav/sidebar/footer 문자열에 대해 `docsOutput.vitepressThemeCatalog`를 설정하세요 — [VitePress 통합](/ko/guide/integrations/vitepress)을 참조하세요.

Nextra 문서 사이트의 경우:

```bash
ai-i18n-tools init -t ui-nextra -P gemini
```

테마 사전 문자열에 대해 `docs[].nextraDictionaryPath`를 설정하세요 — [Nextra 통합](/ko/guide/integrations/nextra)을 참조하세요. Sidebar `_meta.ts` 레이블은 자동으로 수집됩니다.

Fumadocs 문서 사이트의 경우:

```bash
ai-i18n-tools init -t ui-fumadocs -P groq
```

UI 재정의에 대해 `docsOutput.fumadocsUiCatalog`를 설정하세요 — [Fumadocs 통합](/ko/guide/integrations/fumadocs)을 참조하세요. Sidebar `meta.json` 레이블은 자동으로 수집됩니다.

일반 Astro 웹사이트 UI(스타라이트 없음)의 경우:

```bash
ai-i18n-tools init -t ui-astro-website -P ollama
```

해당 템플릿은 UI 추출만 활성화합니다. 페이지 HTML을 번역하려면 `features.translateDocs`을 설정하고 `docs[]` 블록을 추가하세요([Astro 웹사이트 페이지(구문 분석 및 바꾸기)](/ko/guide/ui-strings/astro-website#pages-parse-and-replace) 참조). [`examples/astro-website`](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/astro-website/) 구성은 두 파이프라인을 함께 보여줍니다.

생성된 `ai-i18n-tools.config.json`을 편집하세요:

- `provider` 및 `providers` — `init -P <provider>`는 해당 사전 설정을 스캐폴딩합니다. `translate-docs` 또는 `sync` 전에 API 키를 설정하세요(Ollama는 키가 필요하지 않습니다). [공급자 및 API 키](/ko/guide/quick-start#provider-and-api-key), [LLM 공급자](/ko/guide/providers-and-models), [AI 모델](/ko/guide/ai-models)을 참조하세요.
- `sourceLocale` - 소스 언어(`docusaurus.config.js`의 `defaultLocale`와 일치해야 함).
- `targetLocales` - BCP-47 로케일 코드 배열(예: `["de", "fr", "es"]`).
- `cacheDir` - 모든 파이프라인에 대한 공유 SQLite 캐시 디렉터리(`--write-logs`의 기본 로그 디렉터리).
- `docs` - 문서 블록 배열. 각 블록에는 선택적 `description`, `contentPaths`(문자열 또는 배열; 파일, 디렉터리 또는 glob), `outputDir`, 선택적 `docusaurusCatalogDir`, `docsOutput`, 선택적 `segmentSplitting`, `translateFrontmatterFields`, `protectAttributes`, `protectKeys`, `targetLocales`, `addFrontmatter` 등이 있습니다.
- `docs[].description` - 유지 관리자를 위한 선택적 짧은 메모. 설정하면 `translate-docs` 헤드라인과 `status` 섹션 헤더에 나타납니다.
- `docs[].contentPaths` - markdown/MDX/`.astro` 소스(및 Docusaurus 셸 JSON을 위한 선택적 `docusaurusCatalogDir`).
- `docs[].outputDir` - 해당 블록의 번역된 출력 루트.
- `docs[].docsOutput.style` - `"nested"`(기본값), `"flat"`, `"doc-system"` 또는 별칭 `"docusaurus"` / `"astro-starlight"` / `"vitepress"` / `"nextra"` / `"fumadocs"`([출력 레이아웃](/ko/guide/documents/output-layouts) 참조).
- `ui[].uiGlossary` - `true`(기본값)인 경우, 해당 블록의 `strings.json`이(가) 문서 세그먼트에 대한 용어 힌트를 제공합니다([구성 — `ui`](/ko/reference/configuration#ui) 참조).
- `glossary.userGlossary` - 고정된 제품 용어 번역을 위한 선택적 CSV로, UI 파이프라인에서도 사용되며 [용어집](/ko/guide/translation-dashboard/glossary) 대시보드 탭에서 편집할 수 있습니다.

**주요 vs 보조:** 로컬화된 페이지에 대해 `contentPaths`에 집중하십시오. `docusaurusCatalogDir`을 설정하면 `write-translations`에서 Docusaurus 셸 JSON도 필요할 때입니다. 페이지만 번역하는 경우 `docusaurusCatalogDir`는 생략하십시오.

<a id="step-2-translate-documents"></a>
## 2단계: 문서 번역

```bash
ai-i18n-tools translate-docs
```

이것은 모든 `docs[]` 블록의 `contentPaths`(및 `docusaurusCatalogDir`가 설정된 경우 Docusaurus 카탈로그 JSON)에 있는 모든 파일을 모든 유효한 문서 로케일로 번역합니다. 이미 번역된 세그먼트는 SQLite 캐시에서 제공되며 - 새롭거나 변경된 세그먼트만 LLM으로 전송됩니다.

단일 로케일을 번역하려면:

```bash
ai-i18n-tools translate-docs --locale de
```

번역이 필요한 항목을 확인하려면:

```bash
ai-i18n-tools status
```

플래그, 캐시 동작 및 배치 프롬프트 형식에 대한 자세한 내용은 [CLI 옵션](/ko/guide/documents/cli-options)을 참조하십시오.

<a id="complex-markdown-and-failed-quality-checks"></a>
## 복잡한 마크다운 및 품질 검사 실패

`translate-docs`는 각 번역된 세그먼트가 마크다운 구조(문서에서 파싱된 강조 포함)를 유지하고 내부 플레이스홀더 토큰이 깔끔하게 복원되는지 확인합니다. `` `inline code` `` 주변에 여러 `bold` 스팬을 쌓거나, 굵게 안에 백틱을 중첩하거나(예: `` `fetch(\`/locales/${code}.json\`)` ``와 같은 템플릿 리터럴), 하나의 긴 문장에 굵게와 코드를 엮는 단락은 취약합니다. 일부 로캘은 다른 어순이 필요하므로, 번역 후 `**` 및 `` ` ``가 정렬되는 방식이 변경되어 `AST mismatch`과 같은 CLI 오류가 발생할 수 있습니다.

복원 후, `translate-docs`은(는) HTML 태그 플레이스홀더가 재사용되거나 누락되어 복원된 태그가 소스 맵과 더 이상 일치하지 않는 세그먼트나, 모델이 소스에 없던 불필요한 이중 중괄호 토큰(예: 임의로 생성된 용어집 스타일 토큰)을 생성한 세그먼트도 거부합니다. 복원 전 검사에는 동일한 <code v-pre>{{…}}</code> 토큰 다중 집합과 동일한 구조적 토큰 순서(예: <code v-pre>{{HTM_N}}</code>, 주의 마커)가 필요합니다. <code v-pre>{{ILC_N}}</code>, <code v-pre>{{URL_N}}</code>와 같은 콘텐츠 토큰 및 <code v-pre>{{SE}}</code>와 같은 강조 마커는 각 ID/유형 개수가 일치하는 한 자연스러운 어순에 따라 이동할 수 있습니다. 작성자 삽입 항목은 <code v-pre>{{ name }}</code>와 같이 내부 공백을 포함하여 정확한 철자를 유지합니다. 이러한 실패는 남은 공식 내부 토큰과 동일한 모델 폴백 경로를 사용합니다.

<code v-pre>{{</code> and `}}` are ambiguous with real interpolation. Mark a literal opening brace and a literal closing brace separately, for example <code v-pre>{{</code> and `}}`이(가) 노출되어, 나중에 나오는 실제 플레이스홀더가 남은 여는 태그와 쌍을 이루지 못하게 됩니다. HTML, JSON, SVG 및 프레임워크 카탈로그 세그먼트는 동일한 플레이스홀더 검사를 사용하며, Markdown AST 비교는 Markdown에만 적용됩니다.

**이러한 종류의 유효성 검사 실패가 발생하면, 소스 언어 텍스트를 단순화하는 것을 선호하십시오** - 단락을 분할하거나, 예제를 펜스 코드 블록으로 이동하거나, 겹겨진 굵게/코드 쌍을 줄여 동일한 아이디어를 설명하십시오 - 모든 모델과 로케일이 조밀한 인라인 마크업을 완벽하게 재현할 것으로 기대하지 마십시오.

잠긴 UI-label 누락이 발생하지 않으면, 동일한 품질 오류가 3회 발생할 경우 모델 목록이 조기에 중단됩니다. 배치 결과나 캐시된 번역에서 잠긴 레이블이 누락되면, 개별 재시도가 첫 번째 구성된 모델부터 시작됩니다. 레이블 누락이 감지되면, 일부 시도가 Markdown 또는 자리 표시자 유효성 검사에 실패하더라도 러너는 하나가 모든 검사를 통과할 때까지 나머지 모델을 시도합니다.

배치 결과가 품질 검사를 통과하지 못하면 `translate-docs`은(는) 먼저 동일한 모델을 사용하여 실패한 각 세그먼트를 개별적으로 재시도합니다. 첫 번째 재시도는 콘솔에 아무런 메시지를 출력하지 않습니다. 이 재시도마저 실패하면, 실행 시 배치 유효성 검사 경고와 개별 재시도 줄이 출력된 다음 나머지 모델에 대한 작업이 계속됩니다.

세그먼트에 대해 시도된 모델이 `AST mismatch` 오류로 실패하면, `translate-docs`은 해당 세그먼트를 더 작은 부분(목록 중간 지점 우선, 그 다음 단일 목록 항목이나 더 짧은 단락 단위)으로 자동으로 분할하고, 각 부분을 첫 번째 모델부터 다시 시도한 뒤, 원래 세그먼트 캐시 키 아래에 결과를 다시 결합할 수 있습니다. 분할은 기본적으로 켜져 있으며(`segmentSplitting.qualityRetrySplit`), 이를 비활성화하려면 `false`으로 설정하십시오. 이 대체 작업이 실행되면 실행 요약에 `Quality split retries`가 보고됩니다.

**어떤 세그먼트가 실패했는지**, 얼마나 자주 실패했는지, 저장된 **품질/오류 메시지**를 확인하려면 번역 대시보드의 **실패** 탭([번역 대시보드 → 실패](/ko/guide/translation-dashboard/failures#failures-document-translation))을 사용하십시오.
