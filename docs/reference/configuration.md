<a id="configuration-reference"></a>
# Configuration reference

<a id="sourcelocale"></a>
### `sourceLocale`

BCP-47 code for the source language (for example `"en-GB"`, `"pt-BR"`, or `"ja"`). Any language is valid. English appears in the examples because many projects start there. No translation file is generated for this locale — the key string itself is the source text.

**Must match** `SOURCE_LOCALE` exported from your runtime i18n setup file (`src/i18n.ts` / `src/i18n.js`).

---

<a id="targetlocales"></a>
### `targetLocales`

Array of BCP-47 locale codes to translate to (e.g. `["de", "fr", "es", "pt-BR"]`).

`targetLocales` is the primary locale list for UI translation and the default locale list for documentation blocks. Use `generate-ui-languages` to build the `ui-languages.json` manifest from `sourceLocale` + `targetLocales`.

---

<a id="uilanguage-optional"></a>
### `uiLanguage` (optional)

BCP-47 code for the tool's own UI language (CLI help, logs/summaries, and the Translation Dashboard). It is independent of `sourceLocale` / `targetLocales`, and is overridden by the `-L` / `--ui-lang` flag and the `AI_I18N_LANG` environment variable. Unknown values degrade gracefully to the source locale (`en-GB`) — there is no strict validation. See [Tool UI language](/guide/tool-ui-language).

---

<a id="languagesmanifestpath-optional"></a>
### `languagesManifestPath` (optional)

Root-level optional string. The docs language switcher reads this path. When omitted, it defaults to the first UI block's manifest: that block's `languagesManifestPath`, or `{flatOutputDir}/ui-languages.json`. Each UI block can set its own `languagesManifestPath`; block 0 uses this root path when the block omits its own.

Use this when:

- The manifest should live outside `ui.flatOutputDir` (for example next to app helpers under `src/i18n/`).
- You want [language switcher post-processing](#language-switcher-languagelistblock) (`languageListBlock`) to build locale labels from the project manifest rather than only the bundled master catalog.

`includeUiLanguageEnglishNames` does **not** read this file — it uses the bundled master catalog (see `ui.uiExtractor` below).

**Legacy:** root-level `uiLanguagesPath` is still accepted when loading a config file and is rewritten automatically to `languagesManifestPath`.

---

<a id="concurrency-optional"></a>
### `concurrency` (optional)

Maximum target locales translated at the same time (`translate-ui`, `translate-docs`, `translate-svg`, and the matching steps inside `sync`). If omitted, the CLI uses **4** for UI translation and **3** for documentation translation (built-in defaults). Override per run with `-j` / `--concurrency`.

---

<a id="batchconcurrency-optional"></a>
### `batchConcurrency` (optional)

**translate-docs**, **translate-svg**, and **translate-json** (and the matching steps inside `sync`): maximum parallel LLM **batch** requests per file (each batch can contain many segments). Default **4** when omitted. Does not apply to `translate-ui` — use `uiBatchConcurrency` instead. Override with `-b` / `--batch-concurrency`.

---

<a id="uibatchconcurrency-optional"></a>
### `uiBatchConcurrency` (optional)

**translate-ui**, **sync-ui**, and the UI step of `sync`: maximum parallel LLM **batch** requests **within a single locale** (plain-string chunks of 50, then plural groups). Default **2** when omitted. Independent of `concurrency` (parallel target locales) and `batchConcurrency` (docs/JSON/SVG). No CLI flag; set it in config or pass `uiBatchConcurrency` to programmatic `runTranslateUI`.

**Example:**

```json
{
  "uiBatchConcurrency": 2
}
```

With the default locale concurrency of **4**, that is up to **8** in-flight UI API calls. Raise this when translating one large locale (`-l de`); keep it low if the provider rate-limits.

---

<a id="fileconcurrency-optional"></a>
### `fileConcurrency` (optional)

Maximum number of files processed concurrently **within a single locale** during `translate-docs` and `sync`. When set to a value greater than **1**, files within the same locale are processed in parallel using a semaphore to control memory usage. Default **1** (sequential processing) when omitted. Higher values can significantly improve throughput for I/O-bound operations, especially when all segments are already cached (no API calls needed).

**Example:**

```json
{
  "fileConcurrency": 4
}
```

**Use case:** Set this to `2-4` when running `sync --force-update` with 100% cache hits to reduce total processing time. The improvement is most noticeable with many small files.

---

<a id="batchsize--maxbatchchars-optional"></a>
### `batchSize` / `maxBatchChars` (optional)

Segment batching for **translate-docs**, **translate-svg**, and **translate-json**: how many segments per API request, and a character ceiling. Defaults: **20** segments, **4096** characters (when omitted).

---

<a id="requesttimeout--requesttimeoutms-optional"></a>
### `requestTimeout` / `requestTimeoutMs` (optional)

Maximum time to wait for each LLM request, for every provider. `requestTimeout` is whole seconds; `requestTimeoutMs` is milliseconds. Default: **120** seconds when both are omitted. Set only one of the two. A provider that sets either field uses that value instead, for that provider only.

---

<a id="provider-and-providers"></a>
### `provider` and `providers`

`provider` (top-level, optional) selects the active provider key from `providers`. It is optional when exactly one provider is configured; required when more than one is configured.

`providers` (top-level) maps a provider key to its block. Built-in keys (see the preset table below) need only `translationModels`; any other key defines a custom OpenAI-compatible endpoint and requires `baseUrl` (plus `apiKeyEnv` unless the endpoint needs no key).

Each `providers.<name>` block accepts:

- `translationModels`
  Preferred ordered list of model IDs (plain upstream ids, no `provider/` prefix; OpenRouter ids keep their native `vendor/model` form). The first is tried first; later entries are fallbacks on error. This is the global default chain for every pipeline when no more specific tier applies.
- `uiModels` (optional)
  Ordered UI-only model list for `translate-ui`, plural generation (Step 0 and Pass B), and `proofread-ui`. Tried after any matching `localeModels` entry for the target locale, before `translationModels`.
- `localeModels` (optional)
  Per-locale overrides for **all** translation pipelines. Array of `{ "locale": "<BCP-47>", "models": ["…"] }` objects. Locale tags are matched case-insensitively (`pt-br` = `pt-BR`). Each locale's list is tried first for that locale only, then pipeline-specific tiers (`uiModels` for UI) and `translationModels`. Duplicate normalised locale keys are rejected at config load.
- `baseUrl`
  OpenAI-compatible base URL. Overrides the preset base URL; required for a non-preset provider.
- `apiKeyEnv`
  Environment variable holding the API key. Overrides the preset env var.
- `headers`
  Extra HTTP headers sent with every request to this provider.
- `maxTokens`
  Max completion tokens per request. Default: `8192`.
- `temperature`
  Sampling temperature. Default: `0.2`.
- `requestTimeout`
  Maximum time in seconds to wait for each request to this provider. Overrides the top-level `requestTimeout` / `requestTimeoutMs`. When neither this provider nor the top-level config sets a timeout, the default is `120` seconds. Set only one of `requestTimeout` and `requestTimeoutMs` on the same object.
- `requestTimeoutMs`
  Maximum time in milliseconds to wait for each request to this provider. Overrides the top-level `requestTimeout` / `requestTimeoutMs`. When neither this provider nor the top-level config sets a timeout, the default is `120000` (120 seconds). Set only one of `requestTimeout` and `requestTimeoutMs` on the same object.
- `pricing` (optional)
  Provider-wide USD per 1M tokens: `{ "inputPerMTokens": 0.15, "outputPerMTokens": 0.6 }`. When a billed call has no provider-reported `usage.cost` (most providers besides OpenRouter and Cheaper Inference), this rate is applied to that call's input and output tokens. The amount is included in the translation summary and stored on the `api_calls` row.

  The cost source is resolved in this order:

  1. a matching `modelPricing` entry (overrides this provider default);
  2. a provider-reported cost (never replaced);
  3. this `pricing` rate;
  4. the models.dev list price for that model id (input and output USD per 1M tokens).

  Rows that were stored without a cost can still be estimated later by [`usage`](/reference/cli-commands/workflows#usage) and [Usage & costs](/guide/translation-dashboard/usage). If none of those sources apply, the cost stays unknown (`—`), never `$0.00`.
- `modelPricing` (optional)
  Per-model USD per 1M tokens: `{ "<model-id>": { "inputPerMTokens": 2.5, "outputPerMTokens": 10 } }`. Overrides `pricing` for that model id. Applied at call time when the provider omitted `usage.cost`, and stored with the call.
- `zeroDataRetention` (optional, `providers.cheaperinference` only)
  When `true`, chat requests send `"zdr": true` and `list-models`, `check-models`, and `suggest-models` load `GET /v1/models?zdr=true`. Omitted means off. See [Zero data retention](/guide/providers-and-models#cheaperinference-zero-data-retention).

Built-in provider presets (key — base URL — API-key env var):

<div class="provider-presets">

| Provider | Base URL | API-key env var |
| --- | --- | --- |
| `alibaba` | `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` | `ALIBABA_API_KEY` |
| `anthropic` | `https://api.anthropic.com/v1` | `ANTHROPIC_API_KEY` |
| `apikeyfan` | `https://api.apikey.fan/v1` | `APIKEYFAN_API_KEY` |
| `cerebras` | `https://api.cerebras.ai/v1` | `CEREBRAS_API_KEY` |
| `cheaperinference` | `https://api.cheaperinference.com/v1` | `CHEAPERINFERENCE_API_KEY` |
| `deepseek` | `https://api.deepseek.com` | `DEEPSEEK_API_KEY` |
| `gemini` | `https://generativelanguage.googleapis.com/v1beta/openai` | `GOOGLE_API_KEY` |
| `groq` | `https://api.groq.com/openai/v1` | `GROQ_API_KEY` |
| `mistral` | `https://api.mistral.ai/v1` | `MISTRAL_API_KEY` |
| `nvidia` | `https://integrate.api.nvidia.com/v1` | `NVIDIA_API_KEY` |
| `ollama` | `http://localhost:11434/v1` | (none) |
| `openai` | `https://api.openai.com/v1` | `OPENAI_API_KEY` |
| `openrouter` | `https://openrouter.ai/api/v1` | `OPENROUTER_API_KEY` |
| `xai` | `https://api.x.ai/v1` | `XAI_API_KEY` |

</div>

The `apifun` preset was renamed to `apikeyfan`. Update the `provider` and `providers` keys in existing configurations; `APIFUN_API_KEY` remains an alias for `APIKEYFAN_API_KEY`.

A legacy top-level `openrouter` block (with `baseUrl`, `translationModels`, `defaultModel`, `fallbackModel`, `maxTokens`, `temperature`, `requestTimeout`, `requestTimeoutMs`) is still accepted and is auto-migrated to `providers.openrouter` (with `provider: "openrouter"`) on load; `defaultModel` / `fallbackModel` fold into `translationModels`.

For a runnable example that configures several providers in one config and switches between them with `-P`, see [`examples/multi-provider`](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/multi-provider/) (`openai`, `anthropic`, `openrouter`, and `deepseek` on the same document).

**Why use multiple models:** Different providers and models have varying costs and offer different levels of quality across languages and locales. Configure `translationModels` as an ordered fallback chain so the CLI can attempt the next model if a request fails. The guide for building that list is [AI Models](/guide/ai-models).

Treat the list below as a **baseline**. Replace it from the benchmark ranking on [AI Models](/guide/ai-models). If translation for a specific locale stays poor, add a `localeModels` entry for that language or script, or add further ids from the provider's catalog.

These model ids are what `ai-i18n-tools init -P openrouter` writes. Other presets get native model ids from `init -P <provider>` — see [Built-in providers](/guide/providers-and-models#built-in-providers).

This list was **tested for broad locale coverage** across a large documentation project with 36 target locales; it serves as a practical default, but is not guaranteed to perform well for every locale.

Example `translationModels` (OpenRouter list from `ai-i18n-tools init -P openrouter`):

<details>
<summary>OpenRouter translationModels list</summary>

```json
"translationModels": [
  "google/gemini-2.5-flash",
  "meta-llama/llama-3.3-70b-instruct",
  "openai/gpt-4o-mini",
  "google/gemma-4-26b-a4b-it",
  "~anthropic/claude-haiku-latest",
  "z-ai/glm-5.2",
  "google/gemini-3.5-flash",
  "~anthropic/claude-sonnet-latest"
  // … add more fallback models as needed
]
```

</details>

**Recommended `uiModels`:** UI strings are short but highly visible — a premium model often improves tone, plurals, and consistency. Optional `uiModels` is tried after any matching `localeModels` entry and before `translationModels` (see the field list above). Example:

<details>
<summary>Recommended uiModels for UI translation</summary>

```json
"uiModels": [
  "~anthropic/claude-sonnet-latest",
  "z-ai/glm-5.2"
]
```

</details>

**Recommended `localeModels` for Asian languages:** Japanese, Korean, and Chinese locales often benefit from models tuned for those scripts. Add per-locale overrides that are tried **first** (before `uiModels` / `translationModels`) when the target locale matches:

<details>
<summary>Recommended localeModels for ja, ko, zh-Hans, zh-Hant</summary>

```json
"localeModels": [
  { "locale": "ja",      "models": [ "z-ai/glm-5.2", "minimax/minimax-m2.7" ] },
  { "locale": "ko",      "models": [ "z-ai/glm-5.2", "minimax/minimax-m2.7" ] },
  { "locale": "zh-Hans", "models": [ "z-ai/glm-5.2", "minimax/minimax-m2.7" ] },
  { "locale": "zh-Hant", "models": [ "z-ai/glm-5.2", "minimax/minimax-m2.7" ] }
]
```

</details>

<br />

Set the active provider's API-key env var (see the [preset table](/guide/providers-and-models#built-in-providers)) in your environment or `.env` file.

Before changing model lists, run `ai-i18n-tools check-models`. For any provider it verifies each configured model id (`translationModels`, `uiModels`, and all `localeModels` entries) against that provider's live model list (`GET /models`), reports ids that are missing or past `expiration_date`, lists the valid models, and exits non-zero when any configured id is invalid. When the provider returns pricing (e.g. OpenRouter) it also shows estimated input/output pricing (USD per 1M tokens). For OpenRouter it also rejects an id that is still listed but whose `GET /models/<id>/endpoints` provider list is empty.

To compare the configured models on real translation work, run `ai-i18n-tools bench-models`. It benchmarks every unique model id from `translationModels`, `uiModels`, and `localeModels` by translating one sample through each in isolation (in parallel, bounded by `concurrency`) and prints per-model input/output tokens, wall-clock time, and USD cost, so you can weigh speed against price before settling on model lists.

---

<a id="features"></a>
### `features`


| Field                | Pipeline | Description                                                                                                                                                        |
|----------------------|----------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translateUIStrings` | 1        | Extract `t("…")` / `i18n.t("…")` into `strings.json`, then translate entries and write per-locale flat JSON (extract runs automatically; use standalone `extract` to refresh the catalog only). |
| `translateDocs`      | 2        | Translate `.md` / `.mdx` / `.astro` / `.html` / `.htm` pages; Docusaurus shell JSON when `docs[].docusaurusCatalogDir` is set; Nextra `_meta` / dictionary when configured; VitePress theme when `docsOutput.vitepressThemeCatalog` is set; Fumadocs `meta.json` / UI catalog when `docsOutput.style` is `"fumadocs"`. |
| `translateJson`      | 3        | Arbitrary nested JSON under `json[]` (`translate-json`).                                                                                                           |
| `translateSVG`       | —        | Translate `.svg` files (requires the top-level `svg` block).                                                                                                       |

Each flag defaults to `true` when the key is omitted. The behaviour is:

- An omitted `true` with nothing to translate is skipped: no UI block has `sourceRoots`, no docs block has `contentPaths` or `docusaurusCatalogDir`, `json[]` has no `contentPaths`, or `svg` is unset.
- Writing the flag as `true` when that pipeline has no work is a config error.
- Writing `false` turns that pipeline off for `sync` even when sources exist.
- `--no-ui`, `--no-docs`, `--no-json`, and `--no-svg` skip the step for one run.

**Translate** SVG files with `translate-svg` when `features.translateSVG` is true and a top-level `svg` block is configured. The `sync` command runs that step when the flag is on and `svg` is set (unless `--no-svg`).

---

<a id="ui"></a>
### `ui`

One catalog object, or an array of catalog blocks (the same idea as `docs[]`). A single object is accepted at load and wrapped to a one-element array; the file on disk is not rewritten. After parse, `config.ui` is always an array.

`extract`, `translate-ui`, `sync-ui`, the UI phase of `sync`, `proofread-ui`, `export-ui-xliff`, `generate-ui-languages`, and `purge-locale` walk every block that has `sourceRoots`. Pass `--ui-block` with a zero-based index, the block's `description`, or its `stringsJson` path to run one block. `status` and `statistics` list every block that has sources or an existing catalog. The Translation Dashboard lists every such catalog and shows a selector when there is more than one.

Resolved `stringsJson`, `flatOutputDir`, and manifest paths must be unique across blocks. `description` values must be unique when set, because `--ui-block` matches them exactly.

- `description`
  Optional note for people reading the config (not sent to the model). Shown as `ui[i] — description` in command headers, `status`, `statistics`, and the dashboard.
- `sourceRoots`
  Directories or glob patterns (relative to cwd) scanned for `t("…")` calls. Supports patterns like `src/` or `["src/**/*.ts"]`. A block with an empty list is skipped unless `--ui-block` names it, which is an error.
- `stringsJson`
  Path to this block's master catalog file. Updated by `extract`.
- `flatOutputDir`
  Directory where this block's per-locale JSON files are written (`de.json`, etc.).
- `flatOutput`
  When `true` (the default), `translate-ui` writes one flat JSON file per locale. Set `false` to emit only gettext or resx. A block with `flatOutput: false` must set `gettext` or `resx`.
- `resx`
  Optional .NET `.resx` output. `outputDir` (default `Resources`) and `baseName` (default `SharedResource`) write `{baseName}.resx` plus `{baseName}.{culture}.resx`. `writeNeutral` (default true) puts the source text in the neutral file so `ResourceManager` can fall back. `localeFormat` is `bcp47` (default, `pt-BR`) or `posix` (`pt_BR`). `ingestExistingResx` (default true) reads satellites during `extract`. `neutralFile` maps legacy named keys such as `LoginButton` through the neutral value. Context keys use U+2404. Plural forms are separate entries named `{singular}[{form}]`. A block with `flatOutput: false` must set `gettext` or `resx`.
- `gettext`
  Optional GNU gettext output for this block. `outputDir` (default `./locales`) receives `<locale>/LC_MESSAGES/<domain>.po` and, when `compileMo` is true (the default), the matching `.mo`. `domain` defaults to `messages`. `potPath` is the template catalog. `ingestExistingPo` (default `true`) fills empty `strings.json` slots from non-fuzzy `msgstr` values during `extract` and does not replace a non-empty or user-edited translation. `localeFormat` is `posix` (default, `pt_BR`) or `bcp47` (`pt-BR`). Contextual rows use the gettext `\u0004` separator. The same source-language string in two contexts does not share a catalog id.
- `targetLocales`
  Optional locale list for this block. When omitted or empty, the block uses root `targetLocales`.
- `languagesManifestPath`
  Optional path where `extract` and `generate-ui-languages` write this block's `ui-languages.json`. When omitted, block 0 uses root `languagesManifestPath` (which itself defaults to this block's `{flatOutputDir}/ui-languages.json`). Later blocks default to `{flatOutputDir}/ui-languages.json`.
- `uiGlossary`
  When `true` (the default), this block's `strings.json` is a glossary hint source for `translate-docs`, `translate-json`, and `translate-svg`. `translate-ui`, `proofread-ui`, and source linting use only `glossary.userGlossary`. Set `false` to keep a catalog out of those hints (for example a CLI string catalog that should not steer documentation).
- `uiExtractor.funcNames` (or legacy `reactExtractor.funcNames`)
  Additional function names to scan (default: `["t", "i18n.t"]`).
- `uiExtractor.extensions` (or legacy `reactExtractor.extensions`)
  File extensions to include (default: `[".js", ".jsx", ".ts", ".tsx"]`). Add `.astro` for Astro frontmatter and template expressions.
- `uiExtractor.includePackageDescription` (or legacy `reactExtractor.includePackageDescription`)
  When `true` (default), `extract` also includes `package.json` `description` as a UI string when present. Set `false` on extra blocks so the same description is not extracted into every catalog.
- `uiExtractor.packageJsonPath` (or legacy `reactExtractor.packageJsonPath`)
  Custom path to the `package.json` file used for that optional description extraction.
- `uiExtractor.includeUiLanguageEnglishNames` (or legacy `reactExtractor.includeUiLanguageEnglishNames`)

  When `true` (default `false`), `extract` also adds each `englishName` from the bundled ui-languages master catalog (built from `sourceLocale` + the block's effective `targetLocales`) to `strings.json` when not already present from the source scan (same hash keys). Does not read `languagesManifestPath`.
- `uiExtractor.placeholderStyle`
  `default` (mustache, Python format fields, and printf) or `dotnet` (`{0}`, `{0,-10}`, `{0:format}` only). In the `dotnet` style a percent sign is literal text and doubled braces are literal braces. The `ui-dotnet` template sets `dotnet`.
- `uiExtractor.exclude`
  Minimatch patterns, relative to the project root, dropped after the scan. `bin`, `obj`, `.vs`, `TestResults`, and `packages` are already skipped by directory name. The `ui-dotnet` and `ui-dotnet-resx` templates exclude `**/Tests/**`, `**/*.Tests/**`, and `**/TrExtension.cs`.

`glossary.uiGlossary` and `glossary.uiGlossaryFromStringsJson` are no longer accepted. Config load fails and the error explains the replacement: delete the key. Hints now come from each block's `uiGlossary` flag (default `true`).

---

<a id="cachedir"></a>
### `cacheDir`

- `cacheDir`
SQLite cache directory (shared by all `docs` blocks). Default `.translation-cache`. Reuse across runs. If you are migrating from a custom doc translation cache, archive or delete it — `cacheDir` creates its own SQLite database and is not compatible with other schemas. `suggest-models` also stores benchmark aggregates in `<cacheDir>/benchmark-scores.json`. That file is a cache, like the rest of the directory, and is not part of the published package.


<a id="best-practice-for-git-exclusions"></a>
#### Best practice for git exclusions:

- Exclude the contents of the translation cache folder (for example, using `.gitignore` or `.git/info/exclude`) to prevent committing temporary cache artefacts.
- Retain `cache.db` (do not routinely delete it), as preserving the SQLite cache prevents re-translating unchanged segments. This saves both runtime and API costs when updating or modifying software that uses `ai-i18n-tools`.
- Exclude environment files and temporary files so secrets and backups are not committed.


<br/>

**Example:**

`init` writes this block for the default `cacheDir`. When `cacheDir` is different, the two cache lines use that directory, for example `.i18n-cache/*` and `!.i18n-cache/cache.db`.

```gitignore
# Cache
.translation-cache/*
!.translation-cache/cache.db
benchmark-scores.json

# Environment
.env
.env.local
.env.*.local

# Temporary files
*.tmp
*.backup.*
```

---

<a id="docs"></a>
### `docs`

Array of documentation pipeline blocks. `translate-docs` and the docs phase of `sync` **process each** block in order. Legacy keys are still accepted at load time and rewritten when the config file is writable; prefer current names in new configs.

| Legacy key | Current key / behaviour |
| --- | --- |
| `documentations` | `docs` |
| `markdownOutput` | `docs[].docsOutput` |
| `jsonSource` | `docs[].docusaurusCatalogDir` |
| top-level `openrouter` | `providers.openrouter` + `provider: "openrouter"` |
| `features.translateMarkdown` | `features.translateDocs` |
| `features.translateJSON` | removed (use `docs[].docusaurusCatalogDir` or `json[]`) |
| `features.extractUIStrings` | removed (`extract` runs before UI translation) |
| `glossary.uiGlossary` and `glossary.uiGlossaryFromStringsJson` | removed; config load fails. Use `ui[].uiGlossary` (boolean, default `true`) |
| `ui.reactExtractor` | `ui.uiExtractor` (alias still accepted) |
| `svg.svgExtractor.forceLowercase` | `svg.forceLowercase` |

**Content sources**

- `description`
Optional human-readable note for this block (not used for translation). Prefixed in the `translate-docs` `🌐` headline when set; also shown in `status` section headers.
- `contentPaths`
Markdown/MDX page bodies and `.astro` templates to translate (`translate-docs` scans these for `.md`, `.mdx`, and `.astro`). Supports **directory paths or glob patterns** (e.g. `"docs/**/*.md"`, `"guides/*.mdx"`, `"src/pages/index.astro"`). That is where localised documentation prose comes from.
- `sourceFiles`
Optional alias merged into `contentPaths` at load.
- `targetLocales`
Optional subset of locales for this block only (otherwise root `targetLocales`). Effective documentation locales are the union across blocks.
- `docusaurusCatalogDir`
Optional. Source directory for Docusaurus JSON label catalogs for this block (e.g. `"i18n/en"` from `docusaurus write-translations`). Page bodies always come from `contentPaths`; `docusaurusCatalogDir` only supplies shell/UI JSON, not MDX.
- `nextraMetaGlob`
Optional glob(s) for Nextra `_meta.ts` / `_meta.tsx` / `_meta.js` under `docsRoot`. When `docsOutput.style` is `"nextra"` and this is omitted, all `_meta` files under `docsRoot` are collected automatically.
- `nextraMetaTranslatableKeys`
Optional property names whose string values are translated in Nextra `_meta` objects (default: `title`, `display`, `breadcrumb`).
- `nextraDictionaryPath`
Optional English Nextra theme dictionary module (e.g. `"app/_dictionaries/en.ts"`). Translated to `{dir}/{locale}.ts` during `translate-docs`.
- `nextraDictionaryOutputTemplate`
Optional output template for locale dictionary modules (default: `{dir}/{locale}.ts` relative to the dictionary directory).

<a id="docsoutput"></a>
#### `docsOutput`

Output layout for this block.

- `outputDir`
Root directory for translated output for this block.
- `docsOutput.style`
`"nested"` (default), `"flat"`, `"doc-system"`, or aliases `"docusaurus"` / `"astro-starlight"` / `"vitepress"` / `"nextra"`.
- `docsOutput.localeSubpath`
Path segment between `{locale}/` and `{relativeToDocsRoot}` for `doc-system` (required when using `style: "doc-system"` directly; preset when using an alias). Use `""` for Starlight-style locale folders.
- `docsOutput.docsRoot`
Source docs root for Docusaurus layout (e.g. `"docs"`). Default `"docs"` when omitted.
- `docsOutput.pathTemplate`
Custom markdown output path. Placeholders: <code>"{outputDir}"</code>, <code>"{locale}"</code>, <code>"{LOCALE}"</code>, <code>"{llocale}"</code>, <code>"{relPath}"</code>, <code>"{stem}"</code>, <code>"{basename}"</code>, <code>"{extension}"</code>, <code>"{docsRoot}"</code>, <code>"{relativeToDocsRoot}"</code>.
- `docsOutput.jsonPathTemplate`
Custom JSON output path for label files. Supports the same placeholders as `pathTemplate`.
- `docsOutput.localePathLowercase`
When `true`, built-in output layouts (`nested`, `flat`, `doc-system` without `pathTemplate`) use lowercased locale segments in paths. Default `false`; `astro-starlight` and `doc-system` with empty `localeSubpath` default to `true` at config load.
- `docsOutput.flatPreserveRelativeDir`
When `docsOutput.style = "flat"`, keep source subdirectories so files with the same basename do not collide. Default `false`.
- `docsOutput.rewriteRelativeLinks`
Rewrite relative links after translation (auto-enabled when `docsOutput.style = "flat"` and no custom `pathTemplate`).
- `docsOutput.linkRewriteDocsRoot`
Repo root used when computing flat-link rewrite prefixes. Usually leave this as `"."` unless your translated docs live under a different project root.
- `docsOutput.rewriteVitepressLinks`
When `true`, run the VitePress link normaliser after translation. Defaults to enabled when `docsOutput.style` is `"vitepress"`. Use with any `doc-system` layout where locale folders sit beside the source-locale files under `docsRoot`. The source language is `sourceLocale` and can be any language. Rewrites README-style `docs/guide/…` paths to site routes (`/guide/…`) and locale-relative `../guide/…` links. For links to repo files outside the VitePress tree (`LICENSE`, `examples/`), use full URLs in the source-locale files — see [VitePress integration — README as the docs homepage](/guide/integrations/vitepress#readme-and-the-docs-homepage).
- `docsOutput.rewriteNextraLinks`
When `true`, run the Nextra link normaliser after translation. Defaults to enabled when `docsOutput.style` is `"nextra"`. Rewrites `content/en/…` and relative `.mdx` paths to locale-neutral site routes (`/guide/…`) for Next.js `i18n`. See [Nextra integration — Link conventions](/guide/integrations/nextra#link-conventions).
- `docsOutput.fumadocsParser`
`"dot"` (default) or `"dir"`. Dot writes `stem.{locale}.mdx` beside the source-locale files; dir writes locale folders like Nextra. The source language is `sourceLocale` and can be any language. See [Fumadocs integration — Page layout](/guide/integrations/fumadocs#page-layout).
- `docsOutput.rewriteFumadocsLinks`
When `true`, run the Fumadocs link normaliser after translation. Defaults to enabled when `docsOutput.style` is `"fumadocs"`. Rewrites content paths and relative `.mdx` links to `/docs/…` routes.
- `docsOutput.fumadocsUiCatalog`
Optional. Fumadocs UI override catalog bootstrap + translation inside `translate-docs`. Fields: `sourcePath` (e.g. `lib/layout.shared.ts`), `catalogPath` (generated English JSON), optional `outputPathTemplate` (default: `ui.{locale}.json` beside `catalogPath`).
- `docs[].fumadocsMetaGlob`
Optional glob(s) for `meta.json` collection when `docsOutput.style` is `"fumadocs"`. Default: recursive `meta.json` under `docsOutput.docsRoot`.
- `docs[].fumadocsMetaTranslatableKeys`
Property names whose string values are translated in Fumadocs `meta.json` (default: `title`, `description`).
- `docsOutput.localizedAssets`
Optional rename of image and icon URLs in translated HTML when a locale file exists. Fields: `include` (default `img/**`), `pattern` (default `{stem}-{locale}{ext}`), `onlyIfExists` (default `true`), `assetRoot` (directory used to test root-relative URLs; default is the HTML file's directory). Placeholders: `{stem}`, `{ext}`, `{basename}`, `{locale}`, `{llocale}`, `{LOCALE}`. CSS `url()` is not rewritten. See [HTML pages](/guide/documents/html-pages#links-and-images).
- `docsOutput.html`
Optional language list and hreflang for HTML documents. Default comments are `<!-- ai-i18n:lang-list -->` … `<!-- /ai-i18n:lang-list -->` and `<!-- ai-i18n:hreflang -->` … `<!-- /ai-i18n:hreflang -->`. `languageList.format` is `links` or `select`. `languageList.label` is `local`, `english`, or `both`. `hreflang.siteUrl` prefixes alternate links; when omitted, links are relative and a warning is logged. `hreflang.xDefault` defaults to `sourceLocale`. `hreflang.stripIndexHtml` turns `index.html` into a directory URL. For HTML, `docsRoot` is stripped before the locale folder is added (`site/index.html` → `site/{locale}/index.html` when `docsRoot` is `site`). See [HTML pages](/guide/documents/html-pages).
- `docsOutput.vitepressThemeCatalog`
Optional. VitePress theme/nav/sidebar catalog bootstrap + translation inside `translate-docs`. Fields: `configPath` (VitePress config with theme strings), `catalogPath` (generated English nested JSON), optional `outputPathTemplate` (default: `theme.{locale}.json` beside `catalogPath`).

**Post-processing**

- `docsOutput.postProcessing`
Optional transforms on the translated **markdown body** (YAML keys and non-prose front matter values are preserved). Runs after segment reassembly and link rewriting (flat or VitePress), and before `addFrontmatter`.
- `docsOutput.postProcessing.regexAdjustments`
Ordered list of `{ "description"?, "search", "replace" }`. `search` is a regex pattern (plain string uses flag `g`, or `/pattern/flags`). `replace` supports placeholders such as `${translatedLocale}`, `${sourceLocale}`, `${sourceFullPath}`, `${translatedFullPath}`, `${sourceFilename}`, `${translatedFilename}`, `${sourceBasedir}`, `${translatedBasedir}`.
<a id="language-switcher-languagelistblock"></a>
- `docsOutput.postProcessing.languageListBlock`
`{ "start", "end", "separator", "label"? }` — regenerates a bounded "read in other languages" link row in source and translated markdown. Requires `languagesManifestPath` (or a manifest at `ui.flatOutputDir/ui-languages.json`) for endonym labels when `label: "local"`.

**Behaviour and metadata**

- `translateFrontmatterFields`
Same level as `docsOutput` (per `docs[]` block). Default `true`: translate user-facing YAML prose for Starlight/Docusaurus (`title`, `description`, `sidebar.label`, `sidebar_label`, `keywords`, `hero.title`, `hero.tagline`, `hero.image.alt`, `hero.actions[].text`, `pagination_label`, `prev`/`next` labels). Set `false` to keep the entire front matter block unchanged; pass a string array to restrict to specific dot-paths.
- `segmentSplitting`
Same level as `docsOutput` (per `docs[]` block). Optional finer-grained segments for `translate-docs` extraction: `{ "enabled", "maxCharsPerSegment"?, "splitPipeTables"?, "splitDenseParagraphs"?, "maxLinesPerParagraphChunk"?, "splitLongLists"?, "maxListItemsPerChunk"?, "qualityRetrySplit"?, "maxQualityRetrySplitDepth"? }`. When `enabled` is `true` (default when `segmentSplitting` is omitted), dense paragraphs, GFM pipe tables (first chunk includes header, separator, and first data row), and long lists are split; sub-parts rejoin with single newlines (`tightJoinPrevious`). Set `"enabled": false` to use one segment per blank-line-delimited body block only. When `qualityRetrySplit` is `true` (default), markdown segments that fail AST validation after the model list stops are split progressively and retried from the first model. The list stops early when the same quality error has occurred three times. `maxQualityRetrySplitDepth` (default `3`) caps recursive splits.
- `warnMarkdownSourceIssues`
When `true` (default when omitted), each `translate-docs` run rescans markdown segments for risky delimiters / unclosed inline code, prints terminal warnings, and replaces `markdown_source_issues` rows for that file's cache filepath. Set `false` to skip warnings and SQLite updates for this block.
- `addFrontmatter`
When `true` (default when omitted), translated markdown files include YAML keys: `translation_last_updated`, `source_file_mtime`, `source_file_hash`, `translation_language`, `source_file_path`, and when at least one segment has model metadata, `translation_models` (sorted list of model ids from the active provider). Set to `false` to skip.
- `emphasisPlaceholders`
Per `docs[]` block. When `true`, mask markdown emphasis delimiters as placeholders before translation. Defaults to `true` for CJK locales (`zh`, `ja`, `ko`) and for locales listed in `rtlLocales`; otherwise defaults to `false`. Overridable via CLI `--emphasis-placeholders` / `--no-emphasis-placeholders`.
- `rtlLocales`
Optional array of BCP-47 codes treated as RTL for emphasis-placeholder defaults (merged with built-in RTL detection).

<a id="protectattributes-protectkeys"></a>
- `protectAttributes`
Optional. Extra JSX/HTML attribute names whose **quoted string values** must not be sent to the translator. Merged with built-in defaults (`class`, `id`, `style`, `src`, `href`, `type`, `data-*`, most `aria-*`, etc.). Case-insensitive. Applies to:

  - `.astro` parse-and-replace extraction (static HTML tags and string literals after `attr=` inside `{expression}` blocks).
  - MDX placeholder extraction during markdown/Astro segment translation (`label`, `tooltip`, and `aria-label` on capitalised JSX tags, plus `TabItem` `value` when applicable).

  Example: `"protectAttributes": ["variant", "size"]` keeps `variant="primary"` inside `{items.map(...)}` unchanged across locales.

  You can also list normally translatable attributes (for example `"title"` or `"aria-label"`) when you want those values copied verbatim from English.

- `protectKeys`
Optional. Extra **object property names** whose quoted string values must not be translated inside template `{expression}` blocks and MDX object literals (for example `label:` inside `<Tabs values={[ … ]}>`). Merged with built-in defaults (`class`, `key`, `id`, `href`, `src`, etc.). Case-insensitive.

  Example: `"protectKeys": ["slug", "code"]` skips `{ slug: 'getting-started', title: 'Getting started' }` → only `title` is translated when `slug` is protected.

<br/>

**Example (`docsOutput.style = "flat"` — screenshot paths + optional language list wrapper):**

<details>
<summary>Flat layout postProcessing example (screenshots + languageListBlock)</summary>

```json
"docsOutput": {
  "style": "flat",
  "postProcessing": {
    "regexAdjustments": [
      {
        "description": "Per-locale screenshot folders",
        "search": "images/screenshots/[^/]+/",
        "replace": "images/screenshots/${translatedLocale}/"
      }
    ],
    "languageListBlock": {
      "start": "<small id=\"lang-list\">",
      "end": "</small>",
      "separator": " · ",
      "label": "local"
    }
  }
}
```

</details>

---

<a id="json"></a>
### `json`

Top-level array of nested JSON translation pipelines. Used only when `features.translateJson` is true (`translate-json` or the JSON stage of `sync`). See [JSON](/guide/json).

| Field | Description |
|-------|-------------|
| `description` | Optional note for CLI / `status` (not translated). |
| `contentPaths` | Source `.json` files, directories, or globs under the project root. Typical i18next namespace files (`public/locales/en/*.json`) are supported: nested objects, arrays, <code v-pre>{{var}}</code> interpolation in string values, and independent plural suffix keys (`key_one`, `key_other`). |
| `outputPathTemplate` | Required output path per target locale. Placeholders: `{locale}`, `{LOCALE}`, `{llocale}`, `{stem}`, `{basename}`, `{extension}`, `{relativeToSourceRoot}`. |
| `targetLocales` | Optional subset for this block; otherwise root `targetLocales`. |
| `keyPolicy.mode` | `allowlist`, `denylist`, or `both`. |
| `keyPolicy.translateKeys` | Dot paths / globs to include when mode is `allowlist` or `both`. |
| `keyPolicy.skipKeys` | Dot paths / globs to exclude (default denylist includes `id`, `slug`, `href`, `url`, `key`, `code`). |

---

<a id="svg"></a>
### `svg`

Top-level paths and layout for SVG files. Translation runs only when `features.translateSVG` is true (via `translate-svg` or the SVG stage of `sync`).

| Field            | Description                                                                                                                                                                                                                                                        |
|------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `sourcePath`     | One or more directories **or glob patterns** (e.g. `"images/*.svg"`, `"**/icons/*.svg"`). The patterns are resolved relative to the project root and scanned recursively for `.svg` files.                                                                         |
| `outputDir`      | Root directory for translated SVG output.                                                                                                                                                                                                                          |
| `style`          | `"flat"` or `"nested"` when `pathTemplate` is unset.                                                                                                                                                                                                               |
| `pathTemplate`   | Custom SVG output path. Placeholders: <code>"{outputDir}"</code>, <code>"{locale}"</code>, <code>"{LOCALE}"</code>, <code>"{llocale}"</code>, <code>"{relPath}"</code>, <code>"{stem}"</code>, <code>"{basename}"</code>, <code>"{extension}"</code>, <code>"{relativeToSourceRoot}"</code>. |
| `localePathLowercase` | When `true`, built-in `flat` / `nested` SVG layouts use lowercased locale segments. Custom `pathTemplate` values are unchanged; use `{llocale}` for lowercase segments. |
| `forceLowercase` | Lower-case translated text on SVG reassembly. Useful for designs that rely on all-lowercase labels.                                                                                                                                                                |

---

<a id="modelsuggestion-optional"></a>
### `modelSuggestion` (optional)

ChrF and Arena weights, plus an optional quality floor, for [`suggest-models`](/reference/cli-commands/models#suggest-models) and the [dashboard Models tab](/guide/translation-dashboard/models). The index is quality only. Omit the block, or omit one profile, and that profile keeps the built-in weights. The block is not rewritten by `--apply` or **Update config**; those write model ids only. A legacy `price` weight on a profile is removed when the config is loaded.

- `quality` — default ChrF `0.55`, Arena `0.45`, quality floor `0.7`
- `price` — default ChrF `0.55`, Arena `0.45`, quality floor `0.6`

Each profile object requires `chrf` and `arena`. Each value is finite and at least `0`, and at least one is greater than `0`. They are normalised to sum to 1, so `55` and `45` match the defaults. `qualityFloor` is optional, in the range `(0, 1]`, and is the fraction of the best ChrF in the candidate pool. Models under the floor, including any model with no ChrF measurement, sort after those that clear it. The two profiles share the same default mix; they differ in sort order (`--quality` by index, `--price` by Pareto frontier) and in the floor.

```json
"modelSuggestion": {
  "quality": { "chrf": 0.55, "arena": 0.45, "qualityFloor": 0.7 },
  "price": { "chrf": 0.55, "arena": 0.45, "qualityFloor": 0.6 }
}
```

---

<a id="glossary"></a>
### `glossary`

| Field          | Description                                                                                                                                                                 |
|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `userGlossary` | Path to a CSV with columns `Original language string` (or `en`), `locale`, `Translation`, optional `Force`, and optional `Context` - one row per source term and target locale (`locale` may be `*` for all targets). |
| `autoAddUserEditedToGlossary` | When `true`, dashboard edits to UI strings can be appended to the user glossary automatically. |
| `contextFiles` | Optional cwd-relative Markdown or plain-text files (`.md`, `.markdown`, `.txt`) with product or feature explanations. Loaded at command start and injected into UI, docs, JSON, SVG, and proofread prompts. Do not put these files in `docs[].contentPaths` unless you also want them translated. URLs are rejected. The full text is sent to the configured LLM provider and may appear in `--debug-failed` logs — do not include secrets or PII. |
| `contextMaxChars` | Maximum characters of concatenated context-file text sent to the model (default `12000`, hard cap `100000`). Excess text is truncated with a warning. |
| `labelCheckSkips` | Optional list of locked UI-label checks to skip. Each entry has `term` (English glossary term), `locales` (target codes, or `*` for every locale; default `*`), optional `files` (cwd-relative globs), and optional `note`. The term stays a prompt hint. A skip applies on the next `translate-docs` run. |

`translate-docs`, `translate-json`, and `translate-svg` also take hints from each UI block whose `uiGlossary` is `true` (the default). That reuses translations already stored in that block's `strings.json`. Set `uiGlossary` to `false` on a block to leave it out. `translate-ui` and `proofread-ui` do not use those catalogs as hints. Compact UI-label abbreviations (trailing-dot forms such as `Alm.`, or short single-token compressions such as `Size` → `Tam`) are skipped so document prompts are not steered toward invented <code v-pre>{{…}}</code> tokens. Full product terms and non-abbreviated UI translations are still hinted.

The optional `Context` CSV column is source-language usage guidance for that term (definition, grammatical use, product meaning). It is included only when the term matches the current batch. Changing a term's `Context` note or any `contextFiles` content invalidates the matching locale's cached segments and file-tracking rows on the next run, so translations refresh automatically. Changing only a preferred `Translation` on a non-forced row still uses the existing cache unless you pass `--force` / `--force-update`. A `Force` row misses only segments whose source contains that term, when the stored text does not already include the forced translation. Dashboard user-edited cache rows are kept. UI catalogs also seed a shared multi-word prefix as its own term when that prefix is a capitalized label (at least two content words) and the shared translation is a short phrase without a placeholder. Markdown translation requires a two-to-five-word UI label to keep its catalog translation when the source cites it as the whole bold or inline-code span, as a heading that is the label, or on a line that is only that label. A longer bold phrase that merely contains the term is a hint. A longer heading that contains the term warns only when the English phrase is still in the translated heading. A duration sample such as `1 day` that is the whole inline-code table cell stays a hint. Title case inside a sentence is a hint, so the translation can inflect (Hindi `Cursor account` may become `कर्सर खाते` rather than the dictionary form `कर्सर खाता`). A label with a single content word, such as `Sign in`, stays a hint. The check ignores capitalization. German targets also accept the uppercase catalog spelling. It still requires the catalog wording as a substring, so a grammatically inflected form can fail. Inline code is restored verbatim, so a real label left in English inside backticks may need a source markup change. That failure is a warning: the segment is written, cached with a glossary-label flag, and listed in the project-wide `glossary-review-current.md` report under `cacheDir`. Acknowledge a false positive or save a correction with `glossary-review`, or use the dashboard **Glossary Review** tab. `glossary-review check` can ask the configured model to classify warnings you cannot read. `--model <id>` reviews with that model only. `labelCheckSkips` remains a broader term waiver. `--recheck-glossary-warnings` retries flagged rows. `--force` re-translates flagged rows along with every other segment, then reapplies saved corrections.

Example:

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md", "i18n/billing-feature.md"],
    "contextMaxChars": 12000,
    "labelCheckSkips": [
      {
        "term": "Target language",
        "locales": ["uk"],
        "files": ["website/src/content/docs/docs/transform.md"],
        "note": "Inflected inside a bold phrase"
      }
    ]
  }
}
```

**Generate an empty glossary CSV:**

```bash
ai-i18n-tools glossary-generate
```

To draft `contextFiles` from the repository, use the copy-paste agent prompt in [Generate a context file with an AI agent](/guide/glossary#generate-a-context-file-with-an-ai-agent). See [Glossary](/guide/glossary) for how term rows and context files are applied.
