# Examples

Runnable projects and fixtures that show how to use [ai-i18n-tools](../README.md) in real applications. Each subdirectory focuses on a different use case, framework, or testing scenario.

Most examples need an LLM API key (typically [OpenRouter](https://openrouter.ai/)) when you re-run translation. Committed locale files and translated docs are included so you can explore outputs without calling the API first.

## Before you start

### Run one example standalone (`npx degit`)

Node.js examples can be copied without cloning the full repository. Each of those examples declares a published caret range of `ai-i18n-tools` matching the current package version and installs the CLI from npm:

```bash
npx degit wsj-br/ai-i18n-tools/examples/<name> <name>
cd <name>
pnpm install
```

Replace `<name>` with a Node.js folder in the table below. Each of those READMEs repeats the same three commands with the folder name filled in, then documents how to run it (for example `pnpm start`, `pnpm dev`, or `pnpm run docs:dev`).

Python examples (`python-streamlit`, `python-flask`, `python-fastapi`, `python-gettext`) use the same `degit` command and have no `package.json`. Skip `pnpm install`. Setup is under [Python examples](#python-examples). The release archive `ai-i18n-tools-python-examples.zip` contains the same four directories. The .NET examples use the same `degit` command. Setup is under [.NET examples](#net-examples). The release archive `ai-i18n-tools-dotnet-examples.zip` contains both directories and `assets/dotnet`.

| Example | Copy with degit |
| --- | --- |
| [console-app](./console-app/) | `npx degit wsj-br/ai-i18n-tools/examples/console-app console-app` |
| [nextjs-app](./nextjs-app/) | `npx degit wsj-br/ai-i18n-tools/examples/nextjs-app nextjs-app` |
| [astro-website](./astro-website/) | `npx degit wsj-br/ai-i18n-tools/examples/astro-website astro-website` |
| [astro-docs](./astro-docs/) | `npx degit wsj-br/ai-i18n-tools/examples/astro-docs astro-docs` |
| [vitepress-docs](./vitepress-docs/) | `npx degit wsj-br/ai-i18n-tools/examples/vitepress-docs vitepress-docs` |
| [nextra-docs](./nextra-docs/) | `npx degit wsj-br/ai-i18n-tools/examples/nextra-docs nextra-docs` |
| [fumadocs-docs](./fumadocs-docs/) | `npx degit wsj-br/ai-i18n-tools/examples/fumadocs-docs fumadocs-docs` |
| [docusaurus-docs](./docusaurus-docs/) | `npx degit wsj-br/ai-i18n-tools/examples/docusaurus-docs docusaurus-docs` |
| [plain-html](./plain-html/) | `npx degit wsj-br/ai-i18n-tools/examples/plain-html plain-html` |
| [plain-html-docs](./plain-html-docs/) | `npx degit wsj-br/ai-i18n-tools/examples/plain-html-docs plain-html-docs` |
| [multi-provider](./multi-provider/) | `npx degit wsj-br/ai-i18n-tools/examples/multi-provider multi-provider` |
| [test-markdown](./test-markdown/) | `npx degit wsj-br/ai-i18n-tools/examples/test-markdown test-markdown` |
| [intlayer-migration](./intlayer-migration/) | `npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration` |
| [intlayer-translate](./intlayer-translate/) | `npx degit wsj-br/ai-i18n-tools/examples/intlayer-translate intlayer-translate` |
| [python-streamlit](./python-streamlit/) | `npx degit wsj-br/ai-i18n-tools/examples/python-streamlit python-streamlit` |
| [python-flask](./python-flask/) | `npx degit wsj-br/ai-i18n-tools/examples/python-flask python-flask` |
| [python-fastapi](./python-fastapi/) | `npx degit wsj-br/ai-i18n-tools/examples/python-fastapi python-fastapi` |
| [python-gettext](./python-gettext/) | `npx degit wsj-br/ai-i18n-tools/examples/python-gettext python-gettext` |
| [dotnet-console](./dotnet-console/) | `npx degit wsj-br/ai-i18n-tools/examples/dotnet-console dotnet-console` |
| [dotnet-resx](./dotnet-resx/) | `npx degit wsj-br/ai-i18n-tools/examples/dotnet-resx dotnet-resx` |

### From the full ai-i18n-tools repository

If you cloned the **whole** [ai-i18n-tools](https://github.com/wsj-br/ai-i18n-tools) repository, install from the **repository root**:

```bash
pnpm install
pnpm run build
```

Examples listed as **workspace packages** in [`pnpm-workspace.yaml`](../pnpm-workspace.yaml) declare a published caret range of `ai-i18n-tools` in their `package.json`. When you install from the **monorepo root**, the workspace [`overrides`](../pnpm-workspace.yaml) entry (`ai-i18n-tools: workspace:*`) forces that dependency to the local workspace copy, so edits to the library are picked up without a manual link step. From an example folder, run `pnpm run i18n:sync` or `pnpm exec ai-i18n-tools …` — not `npx` at the repository root (that runs the published npm package). **Standalone fixtures** (`multi-provider`, `test-markdown`) use `node ../../bin/ai-i18n-tools.mjs …` from their folder. See [Installation — Cloned monorepo](https://wsj-br.github.io/ai-i18n-tools/guide/installation#cloned-monorepo) and [`dev/DEVEL.md`](../dev/DEVEL.md#running-the-cli-during-development).

| Example                             | Type               | Translation types                        | Framework / runtime              |
|-------------------------------------|--------------------|------------------------------------------|----------------------------------|
| [console-app](./console-app/)       | Workspace app      | UI strings + flat README docs            | Node.js console (i18next)        |
| [nextjs-app](./nextjs-app/)         | Workspace app      | UI + SVG + Docusaurus docs + flat README | Next.js + nested Docusaurus site |
| [docusaurus-docs](./docusaurus-docs/) | Workspace app    | Docusaurus docs only (`docusaurus` preset) | Docusaurus                     |
| [astro-website](./astro-website/)   | Workspace app      | UI + `.astro` page HTML (hybrid)         | Astro (static marketing site)    |
| [astro-docs](./astro-docs/)         | Workspace app      | Starlight / MDX docs only                | Astro Starlight                  |
| [vitepress-docs](./vitepress-docs/) | Workspace app      | VitePress docs only (`vitepress` preset) | VitePress                        |
| [nextra-docs](./nextra-docs/)       | Workspace app      | Nextra 4 MDX + `_meta.ts` / dictionary `.ts` shell (`nextra` preset) | Next.js + Nextra              |
| [fumadocs-docs](./fumadocs-docs/)   | Workspace app      | Fumadocs 4 MDX + `meta.json` / UI catalog (`fumadocs` preset, dot parser) | Next.js + Fumadocs         |
| [plain-html](./plain-html/)         | Workspace app      | Plain HTML + `data-i18n*` markers + static locale JSON                  | Static HTML (no framework) |
| [plain-html-docs](./plain-html-docs/) | Workspace app    | Plain HTML documents (one file per locale, localized images, hreflang) | Static HTML (no framework) |
| [multi-provider](./multi-provider/) | Standalone fixture | Document translation only                | CLI (compare LLM providers)      |
| [test-markdown](./test-markdown/)   | Standalone fixture | Document translation only                | CLI (markdown stress test)       |
| [intlayer-migration](./intlayer-migration/) | Workspace app | Intlayer `.content.ts` → `t()` migration (`migrate-intlayer`) | Vite + React (Intlayer shim → ai-i18n-tools/runtime) |
| [intlayer-translate](./intlayer-translate/) | Workspace app | Translate Intlayer `.content.ts` in place (`translate-intlayer`) | Vite + React (real `intlayer` / `react-intlayer` / `vite-intlayer` kept at runtime) |
| [python-streamlit](./python-streamlit/) | Python app | UI strings, `t()` / `_()`, English-key JSON | Streamlit |
| [python-flask](./python-flask/) | Python app | UI strings, `t()` / `_()`, Jinja, English-key JSON | Flask |
| [python-fastapi](./python-fastapi/) | Python app | UI strings, `t()` / `_()`, English-key JSON | FastAPI |
| [python-gettext](./python-gettext/) | Python app | Existing GNU gettext CLI, `.po` / `.mo` | stdlib `gettext` |
| [dotnet-console](./dotnet-console/) | .NET test project | `I18n.cs` helper (no LLM catalogs) | xUnit on .NET 10 |
| [dotnet-resx](./dotnet-resx/) | .NET test project | `I18nResx.cs` and `.resx` satellites | xUnit on .NET 10 |

Each example has its own README with setup, commands, and project layout. Use the links above for full walkthroughs.

### Python examples

`python-streamlit`, `python-flask`, `python-fastapi`, and `python-gettext` are not workspace packages. Skip `pnpm install` in these directories. The first three need a virtualenv and `requirements.txt`. `python-gettext` uses only the standard library. Copy a single directory with `npx degit`, or take all four from `ai-i18n-tools-python-examples.zip`.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

To re-run extraction without Node.js, install the standalone command. Linux and macOS: `curl -fsSL https://raw.githubusercontent.com/wsj-br/ai-i18n-tools/main/install.sh | bash`. Windows PowerShell: `irm https://raw.githubusercontent.com/wsj-br/ai-i18n-tools/main/install.ps1 | iex`. Then run `ai-i18n-tools` from the example directory. The same four directories are attached as `ai-i18n-tools-python-examples.zip`. They are not inside the npm tarball or the executable. From this repository, `node ../../bin/ai-i18n-tools.mjs` works after `pnpm build`. `pnpm update-all` does not run `cleanup` / `sync` inside these directories, so it will not call the translation API on the committed catalogs.

<a id="net-examples"></a>
### .NET examples

`dotnet-console` is an xUnit project that compiles the shipped `assets/dotnet/I18n.cs`. `dotnet-resx` compiles `I18nResx.cs` and checks `ResourceManager` against source-string `.resx` keys. Neither calls a translation API, and neither has an `ai-i18n-tools.config.json`. `pnpm update-all` skips both directories. From the repository root, `pnpm test:dotnet` runs both and skips when `dotnet` is not on `PATH`.

Copy one directory with `npx degit`, or take both directories and `assets/dotnet` from `ai-i18n-tools-dotnet-examples.zip`. The projects compile `../../assets/dotnet`, so that path has to stay next to `examples/`. The archive is not inside the npm tarball or the executable. Releases published before that zip do not include it. `degit` of one directory does not include `assets/dotnet`.

---

## [console-app](./console-app/)

Minimal **Node.js console application** using i18next and `t()` for UI strings.

**What it demonstrates**

- UI strings: `extract` → `translate-ui` → flat JSON in `locales/`
- Documents: translate `README.md` into `translated-docs/` (flat markdown output)
- Runtime locale switching with `--locale`
- Simple glossary and `ui-languages.json` manifest

**Good starting point if** you want the smallest end-to-end app (no web framework) or a README-only document translation config.

→ [console-app/README.md](./console-app/README.md)

---

## [nextjs-app](./nextjs-app/)

**Next.js** (TypeScript) app on port 3030, plus a nested **Docusaurus** docs site on port 3040.

**What it demonstrates**

- UI extraction from React/TSX and flat bundles under `public/locales/`
- Cardinal plurals (`t("…", { plurals: true, count })`)
- SVG translation (`translate-svg`) with per-locale assets in `public/assets/`
- Docusaurus doc pages (`docsOutput.style: "docusaurus"`) and shell JSON catalogs
- Flat README translations in `translated-docs/`
- Translation dashboard (`i18n:dashboard`)
- Locale-specific screenshot URL rewriting (config demo; PNGs not committed)

**Good starting point if** you use React/Next.js and want UI + docs + SVG in one config.

→ [nextjs-app/README.md](./nextjs-app/README.md) · [docs-site/README.md](./nextjs-app/docs-site/README.md)

---

## [docusaurus-docs](./docusaurus-docs/)

Minimal [**Docusaurus**](https://docusaurus.io/) documentation site (port **3100**) using `docsOutput.style: "docusaurus"`.

**What it demonstrates**

- English sources at `docs/`; committed translations under `i18n/<locale>/docusaurus-plugin-content-docs/current/`
- Docusaurus shell JSON from `write-translations` (`i18n/en/`) translated via `docs[].docusaurusCatalogDir`
- Same tutorial topics as [astro-docs](./astro-docs/), with Docusaurus output layout
- `init -t ui-docusaurus` style config and `pnpm run i18n:sync` to refresh translations

**Good starting point if** you document a product with Docusaurus and want committed translated markdown in the repo.

→ [docusaurus-docs/README.md](./docusaurus-docs/README.md)

---

## [astro-website](./astro-website/)

**Astro marketing site** that combines Astro built-in i18n routing with two translation pipelines on the same page.

**What it demonstrates**

- **Pipeline 1 — `translate-docs`:** English source at `src/pages/index.astro`; locale copies under `src/pages/{locale}/`
- **Pipeline 2 — `t()` + `translate-ui`:** Frontmatter data (e.g. screenshot tab labels) via flat JSON in `public/locales/`
- `markdownOutput.style: "astro-starlight"` for `.astro` page output
- Keeping `targetLocales`, `astro.config.mjs` `i18n.locales`, and `ui-languages.json` in sync
- Build-time `t()` lookup without `ai-i18n-tools/runtime`

**Good starting point if** you have a static Astro site and need both full-page HTML translation and dynamic UI strings on the same pages.

→ [astro-website/README.md](./astro-website/README.md)

---

## [astro-docs](./astro-docs/)

Multilingual **Astro Starlight** documentation site (port 3050).

**What it demonstrates**

- English sources at `src/content/docs/`; committed translations under `src/content/docs/<locale>/`
- `markdownOutput.style: "astro-starlight"` (same content model as Docusaurus demo, different layout)
- RTL locale (`ar`) and glossary-driven translation
- Locale-specific screenshot path rewriting in MDX (config demo; PNGs not committed)

Compare with [`docusaurus-docs/`](./docusaurus-docs/) — same tutorial topics, Docusaurus output style instead of Starlight.

**Good starting point if** you document a product with Starlight and want committed translated MDX in the repo.

→ [astro-docs/README.md](./astro-docs/README.md)

---

## [vitepress-docs](./vitepress-docs/)

Minimal [**VitePress**](https://vitepress.dev/) documentation site (port 3060) using `docsOutput.style: "vitepress"`.

**What it demonstrates**

- English sources at `docs/`; committed translations under `docs/pt-BR/` and `docs/zh-Hans/` only (small demo locale set)
- Same content model as the main package docs site, with two target locales for a quick read
- `init -t ui-vitepress` style config and `pnpm run i18n:sync` to refresh translations

**Good starting point if** you document a product with VitePress and want committed translated markdown in the repo.

→ [vitepress-docs/README.md](./vitepress-docs/README.md)

---

## [nextra-docs](./nextra-docs/)

Minimal [**Nextra 4**](https://nextra.site/) documentation site (port 3070) using `docsOutput.style: "nextra"`.

**What it demonstrates**

- English sources at `content/en/`; committed translations under `content/pt-BR/` and `content/zh-Hans/`
- Inline English literals in `_meta.ts` sidebar files and a `.ts` theme dictionary (`app/_dictionaries/en.ts`) — no JSON sidecars
- `translate-docs` collects and translates `_meta.ts` / `_meta.tsx` and the dictionary `.ts` automatically (`docs[].nextraDictionaryPath`)
- `init -t ui-nextra` style config and `pnpm run i18n:sync` to refresh translations

**Good starting point if** you document a product with Nextra 4 (App Router + `content/` layout) and want committed translated MDX in the repo.

→ [nextra-docs/README.md](./nextra-docs/README.md)

---

## [fumadocs-docs](./fumadocs-docs/)

Minimal [**Fumadocs**](https://www.fumadocs.dev/) 4 documentation site (port **3080**) using `docsOutput.style: "fumadocs"` with the **dot** parser.

**What it demonstrates**

- English MDX at `content/docs/`; committed dot-suffix translations (`*.pt.mdx`, `*.zh.mdx`)
- `meta.json` sidebar translation and UI catalog bootstrap from `lib/layout.shared.ts`
- `init -t ui-fumadocs` style config and `pnpm run i18n:sync` to refresh translations
- Dir-parser alternative documented in `ai-i18n-tools.config.dir.example.json`

**Good starting point if** you document a product with Fumadocs (App Router, SWR-style filename suffixes).

→ [fumadocs-docs/README.md](./fumadocs-docs/README.md)

---

## [plain-html](./plain-html/)

**Static plain HTML** demo (port 3090) using bare `data-i18n` / `data-i18n-title` / `data-i18n-placeholder` markers—the same pattern as the bundled Translation Dashboard, but with static `fetch('/locales/{locale}.json')` instead of a Node API.

**What it demonstrates**

- Marking HTML for translation without `t()` in markup
- `mark-html`, `extract`, and `translate-ui` on `.html` sources
- Drop-in `i18n.js` (same file as `ai-i18n-tools/html-runtime/i18n.js`)
- Language picker with `?locale=pt-BR` deep links

**Good starting point if** you have a legacy or static HTML app and want the smallest runnable end-to-end demo of the plain-HTML workflow.

→ [plain-html/README.md](./plain-html/README.md)

---

## [plain-html-docs](./plain-html-docs/)

**Static HTML documents** (port 3092). `translate-docs` writes `site/pt-BR/*.html` from the English pages in `site/`.

**What it demonstrates**

- HTML as a document template (text, `alt`, title, meta description)
- Locale image rename when `img/trulli-pt-BR.jpg` exists, and a shared `logo.svg`
- `<!-- ai-i18n:lang-list -->` and `<!-- ai-i18n:hreflang -->`, refreshed on the English source too

**Good starting point if** each language should be its own HTML file rather than one page that swaps strings in the browser.

→ [plain-html-docs/README.md](./plain-html-docs/README.md)

---

## [multi-provider](./multi-provider/)

Minimal fixture for **comparing LLM providers** on the same Portuguese markdown document.

**What it demonstrates**

- Multiple providers in one config (`openai`, `anthropic`, `openrouter`, `deepseek`)
- Switching provider per run with `-P` / `--provider`
- `check-models`, `list-models`, and `bench-models` against live provider catalogs
- Document translation only — no UI extraction

**Good starting point if** you are choosing a model or provider, or validating that configured model IDs still exist.

→ [multi-provider/README.md](./multi-provider/README.md)

---

## [test-markdown](./test-markdown/)

Markdown **stress-test fixture** for the document translation pipeline.

**What it demonstrates**

- Default config (`ai-i18n-tools.config.json`) runs Portuguese markdown plus MDX placeholder stress test together; English config covers the `en-GB` → CJK / Devanagari pair
- Hard cases for CJK and Devanagari targets: nested emphasis, code inside formatting, tables, long mixed paragraphs; plus Docusaurus MDX, admonitions, and every placeholder kind
- `check-markdown` on each config
- Targets include `ja`, `ko`, `zh-Hans`, `hi`, and cross-locale pairs (`pt-BR` ↔ `en-GB`)

**Good starting point if** you are tuning markdown extraction, placeholders, or translation quality for non-Latin scripts.

→ [test-markdown/README.md](./test-markdown/README.md)

---

## [intlayer-migration](./intlayer-migration/)

Practice **`migrate-intlayer`**: Intlayer `*.content.ts` dictionaries and `useIntlayer` call sites, including three complex cases that stay in the AI-agent report.

**What it demonstrates**

- Dry-run vs `--write` catalog seeding and safe `t()` rewrites
- `intlayer-pristine/` + `pnpm reset` so you can retry the migration
- Finishing manual-review sites from `migrate-intlayer-report.md`, then running with `ai-i18n-tools/runtime`

**Good starting point if** you are moving an Intlayer project onto ai-i18n-tools' English source-string `t()` schema.

→ [intlayer-migration/README.md](./intlayer-migration/README.md)

---

## [intlayer-translate](./intlayer-translate/)

Practice **`translate-intlayer`**: keep Intlayer `*.content.ts` dictionaries as the source of truth and let ai-i18n-tools fill the missing locales in place.

**What it demonstrates**

- Dictionaries ship with English and Brazilian Portuguese (`pt-BR`); Spanish (`es`) and Simplified Chinese (`zh-Hans`) are missing
- `--dry-run` counts vs a real run that writes the new lines into each `t({ … })` leaf
- Existing translations stay untouched; Intlayer `{{name}}` / `{{count}}` insertion placeholders survive the round trip
- Editing an English string makes that leaf stale and re-translates it on the next run
- `pnpm reset` restores the starting state so you can repeat the exercise

**Good starting point if** you want to keep Intlayer at runtime and only use ai-i18n-tools to translate.

→ [intlayer-translate/README.md](./intlayer-translate/README.md)

---

## Choosing an example

| Your goal | Start here |
| --- | --- |
| Smallest working app with `t()` and README translation | [console-app](./console-app/) |
| React / Next.js + plurals + dashboard | [nextjs-app](./nextjs-app/) |
| Docusaurus docs site | [docusaurus-docs](./docusaurus-docs/) |
| Next.js + Docusaurus + flat README + SVG (combined) | [nextjs-app](./nextjs-app/) |
| Astro landing page (HTML + `t()` hybrid) | [astro-website](./astro-website/) |
| Astro Starlight docs site | [astro-docs](./astro-docs/) |
| VitePress docs site | [vitepress-docs](./vitepress-docs/) |
| Nextra 4 docs site | [nextra-docs](./nextra-docs/) |
| Fumadocs 4 docs site | [fumadocs-docs](./fumadocs-docs/) |
| Plain HTML + `data-i18n*` markers | [plain-html](./plain-html/) |
| Plain HTML, one file per locale | [plain-html-docs](./plain-html-docs/) |
| Pick or benchmark an LLM provider | [multi-provider](./multi-provider/) |
| Regression-test markdown / CJK translation | [test-markdown](./test-markdown/) |
| Migrate Intlayer `.content.ts` to `t()` | [intlayer-migration](./intlayer-migration/) |
| Keep Intlayer and translate its `.content.ts` in place | [intlayer-translate](./intlayer-translate/) |

For conceptual background (catalog vs flat bundles, translation overview, config schema), see the [documentation site](https://wsj-br.github.io/ai-i18n-tools/) and [docs/ai-i18n-tools-context.md](../docs/ai-i18n-tools-context.md).
