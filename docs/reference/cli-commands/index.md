<a id="cli-reference"></a>
# CLI reference

Run `ai-i18n-tools <command> --help` for every flag on a command. Group pages below add context, key options, and links to topic guides.

Human-facing CLI output starts with one run header for the command, scope, and dry-run mode. Each phase then reports state, activity, meaningful counts, and elapsed time, for example `Up to date  Docs: README — 9 of 9 targets checked · 00:01` or `Done  Docs: Website — 18 processed, 702 up to date · 00:07`. Success uses restrained green, warnings and interruption use yellow, and errors use red; the wording still carries the meaning without color. Translation runs keep a compact live region on a TTY. The live phase line starts with a braille spinner while that phase is running, and a full plain transcript is kept for CI, pipes, `--progress=plain`, and `--write-logs`. Machine-readable payloads such as `--json`, version output, and completion scripts are unchanged.

<a id="command-overview"></a>
## Command overview

<a id="getting-startedsetup"></a>
### [Getting started](setup)

| Command | Summary |
|---------|---------|
| [`version`](setup#version) | Print CLI version and build timestamp. |
| [`upgrade`](setup#upgrade) | Upgrade the running install to the latest published version. |
| [`init`](setup#init) | Write a starter config; `-t` selects a scaffold template. |
| [`doctor`](setup#doctor) | Check that configuration, paths, providers, and the environment are ready to translate. |
| [`help`](setup#help) | Display help for a subcommand. |
| [`completions`](setup#completions) | Print, install, or refresh shell completion scripts. |

<a id="models--languagesmodels"></a>
### [Models & languages](models)

| Command | Summary |
|---------|---------|
| [`check-models`](models#check-models) | Validate configured model ids against the active provider. |
| [`list-models`](models#list-models) | List models advertised by the active provider. |
| [`suggest-models`](models#suggest-models) | Rank chat models by translation quality or price and optionally write `translationModels`. |
| [`bench-models`](models#bench-models) | Benchmark configured models on one sample translation. |
| [`list-languages`](models#list-languages) | List the bundled UI languages catalog. |

<a id="ui-stringsui-strings"></a>
### [UI strings](ui-strings)

| Command | Summary |
|---------|---------|
| [`extract`](ui-strings#extract) | Update `strings.json` from source literals and HTML markers. |
| [`mark-html`](ui-strings#mark-html) | Insert `data-i18n*` markers into HTML files. |
| [`migrate-intlayer`](ui-strings#migrate-intlayer) | Import Intlayer `.content.ts` dictionaries and rewrite simple `useIntlayer` / `getIntlayer` sites to `t()`. |
| [`translate-intlayer`](ui-strings#translate-intlayer) | Translate missing/stale locale leaves in Intlayer `.content.ts` dictionaries in place. |
| [`generate-ui-languages`](ui-strings#generate-ui-languages) | Write `ui-languages.json` from config locales. |
| [`translate-ui`](ui-strings#translate-ui) | Translate UI strings (`strings.json` → locale JSON). |
| [`sync-ui`](ui-strings#sync-ui) | Extract, then translate UI strings. |
| [`proofread-ui`](ui-strings#proofread-ui) | Extract, then LLM-review source-locale UI strings. |
| [`export-ui-xliff`](ui-strings#export-ui-xliff) | Export `strings.json` to XLIFF 2.0. |

<a id="documentsdocuments"></a>
### [Documents](documents)

| Command | Summary |
|---------|---------|
| [`translate-docs`](documents#translate-docs) | Translate markdown, MDX, `.astro`, and framework catalogs. |
| [`write-heading-ids`](documents#write-heading-ids) | Insert HTML anchor lines before ATX headings. |
| [`check-markdown`](documents#check-markdown) | Scan markdown/MDX for delimiter and emphasis issues. |

<a id="json--svgcontent"></a>
### [JSON & SVG](content)

| Command | Summary |
|---------|---------|
| [`translate-json`](content#translate-json) | Translate nested JSON per `json[]` config blocks. |
| [`translate-svg`](content#translate-svg) | Translate SVG files configured in `config.svg`. |

<a id="workflows--reportingworkflows"></a>
### [Workflows & reporting](workflows)

| Command | Summary |
|---------|---------|
| [`sync`](workflows#sync) | Run extract + UI + SVG + docs + JSON in one pipeline. |
| [`status`](workflows#status) | Print UI, documentation, and JSON translation coverage. |
| [`statistics`](workflows#statistics) | Print cache and `strings.json` statistics. |
| [`usage`](workflows#usage) | Print recorded model API-call tokens and costs. |

<a id="cache-maintenancemaintenance"></a>
### [Cache maintenance](maintenance)

| Command | Summary |
|---------|---------|
| [`cleanup`](maintenance#cleanup) | Prune stale/orphan/unconfigured-locale cache rows and repopulate markdown issues. |
| [`clean-temp`](maintenance#clean-temp) | Find and delete `*.log`, `*.tmp`, and cache backups. |
| [`purge-locale`](maintenance#purge-locale) | Remove cache rows and generated artefacts for locale(s). |

<a id="dashboard--glossarytools"></a>
### [Dashboard & glossary](tools)

| Command | Summary |
|---------|---------|
| [`dashboard`](tools#dashboard) (`dash`) | Launch the Translation Dashboard web UI. |
| [`glossary-generate`](tools#glossary-generate) | Write an empty `glossary-user.csv` template. |
| [`glossary-review`](tools#glossary-review) | Review, acknowledge, correct, and optionally model-check locked UI-label warnings. |

<a id="synopsis"></a>
## Synopsis

```bash
ai-i18n-tools version
ai-i18n-tools upgrade [--yes]
ai-i18n-tools init [-t ui-markdown|ui-docusaurus|ui-starlight|ui-vitepress|ui-nextra|ui-fumadocs|ui-astro-website|ui-plain-html|docs-plain-html|docs-markdown|ui-json-bundles|ui-python|ui-python-gettext|ui-python-django|ui-python-flask|ui-dotnet|ui-dotnet-resx] [-o path] [-P <provider>] [--namespace <name>] [--with-readme] [--with-translate-ignore]
ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]
ai-i18n-tools migrate-python-i18n [--write] [--report <path>]
ai-i18n-tools migrate-dotnet-i18n [--write] [--wrap] [--report <path>] [--ui-block <selector>]
ai-i18n-tools help [command]
ai-i18n-tools check-models
ai-i18n-tools list-models
ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]
ai-i18n-tools bench-models [--model <ids>] [--text <text>|--file <path>] [--source <locale>] [--target <locale>]
ai-i18n-tools list-languages [search]
ai-i18n-tools extract
ai-i18n-tools mark-html [paths...] [--write]
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
ai-i18n-tools translate-intlayer [paths...] [-l <codes>] [--ui-block <selector>] [--dry-run] [-j <n>]
ai-i18n-tools generate-ui-languages [--master path] [--dry-run]
ai-i18n-tools translate-ui …
ai-i18n-tools sync-ui …
ai-i18n-tools proofread-ui …
ai-i18n-tools export-ui-xliff …
ai-i18n-tools translate-docs …
ai-i18n-tools write-heading-ids …
ai-i18n-tools check-markdown [-p|--path <path>] [-f|--file <path>] [--json] [--no-cache]
ai-i18n-tools translate-json …
ai-i18n-tools translate-svg …
ai-i18n-tools sync …
ai-i18n-tools status …
ai-i18n-tools statistics …
ai-i18n-tools usage …
ai-i18n-tools cleanup …
ai-i18n-tools clean-temp …
ai-i18n-tools purge-locale -l <code> [-l <code> …] [--dry-run] [-y|--yes] [-f|--force] [--keep-files] [--backup <path>]
ai-i18n-tools dashboard …
ai-i18n-tools glossary-generate
```

<a id="root-and-global-options"></a>
### Root and global options

| Option                       | Scope         | Description                                                                               |
|------------------------------|---------------|-------------------------------------------------------------------------------------------|
| `-V` / `--version`           | Root program  | Output version number and build timestamp (same information as the `version` subcommand). |
| `-h` / `--help`              | Root program  | Display help for the root program or for a subcommand when used with a command name.      |
| `-c` / `--config <path>`     | Every command | Config file path (default: `ai-i18n-tools.config.json`).                                  |
| `-v` / `--verbose`           | Every command | Verbose logging.                                                                          |
| `-P` / `--provider <name>`   | Every command | Active LLM provider for this run; overrides the config `provider` key. Must be configured under `providers`. |
| `-L` / `--ui-lang <code>`    | Every command | Language for the tool's own UI (CLI help, logs/summaries, dashboard); highest-priority source. The option help lists the shipped codes. Omitting `<code>` prints that list and exits. See [Tool UI language](/guide/tool-ui-language). |
| `-w` / `--write-logs [path]` | Selected commands | Tee console output to a `.log` file (default path: under root `cacheDir`). Wired for `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync-ui`, `sync`, and `cleanup` only. On a TTY, the log still records the full plain transcript rather than the live redraw frames. Captured lines are stored without ANSI styling.                |
| `--progress <mode>`          | Translation commands | Progress display: `auto`, `tty`, or `plain` (default: `auto`). `auto` uses the collapsing TTY display when stdout is a terminal and `CI` is unset; otherwise it keeps the line-by-line log. `tty` falls back to `plain` when stdout is not a TTY. Applies to `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync`, and `cleanup`. On a TTY, each phase updates in place and leaves one durable result line. Plain output can show start and finish as separate events and keeps the same transcript details as a TTY run, including retry reasons, paths, and timings. |
| `--debug-failed`             | Translation commands | Write `FAILED-TRANSLATION` logs under root `cacheDir` for each discarded translation-check (wrong script, parse, or quality), including fallbacks — not only when every model fails. Provider API / empty-body errors print on the console (once per model and error message) and do not write those files. Applies to `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync`, and `cleanup`. |

<a id="per-command-help"></a>
### Per-command help

| Usage                            | Description                        |
|----------------------------------|------------------------------------|
| `ai-i18n-tools <command> --help` | All options for that command.      |
| `ai-i18n-tools help <command>`   | Same output as `<command> --help`. |

<a id="target-locales--l----locale"></a>
### Target locales (`-l` / `--locale`)

| Commands                                                                                | Behaviour                                                                                                                                              |
|-----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync`, `sync-ui`, `export-ui-xliff` | `-l` / `--locale <codes>` — comma-separated target BCP-47 codes (e.g. `de,fr,pt-BR`). When omitted, defaults come from config (`json[]` blocks may also set per-block `targetLocales`; UI steps use `targetLocales` minus `sourceLocale`). |
| `proofread-ui`                                                                           | `-l` / `--locale <code>` — single source locale to review (default: config `sourceLocale`).                                                            |
