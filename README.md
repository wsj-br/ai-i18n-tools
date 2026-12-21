<p align="center">
  <img src="docs/public/ai-i18n-tools_logo.png" alt="ai-i18n-tools logo" width="128" />
</p>

<a id="ai-i18n-tools"></a>
# ai-i18n-tools

<small id="lang-list">[English (UK)](./README.md) · [Deutsch](./translated-docs/README.de.md) · [Español](./translated-docs/README.es.md) · [Français](./translated-docs/README.fr.md) · [हिन्दी](./translated-docs/README.hi.md) · [日本語](./translated-docs/README.ja.md) · [한국어](./translated-docs/README.ko.md) · [Português (Brasil)](./translated-docs/README.pt-BR.md) · [简体中文](./translated-docs/README.zh-Hans.md) · [繁體中文](./translated-docs/README.zh-Hant.md)</small>

[![npm version](https://img.shields.io/npm/v/ai-i18n-tools.svg)](https://www.npmjs.com/package/ai-i18n-tools) [![npm downloads](https://img.shields.io/npm/dm/ai-i18n-tools.svg)](https://www.npmjs.com/package/ai-i18n-tools) [![Node.js](https://img.shields.io/node/v/ai-i18n-tools.svg)](https://nodejs.org/) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/wsj-br/ai-i18n-tools/blob/main/LICENSE) [![CI](https://github.com/wsj-br/ai-i18n-tools/actions/workflows/ci.yml/badge.svg?event=release)](https://github.com/wsj-br/ai-i18n-tools/actions/workflows/ci.yml) [![skills.sh](https://skills.sh/b/wsj-br/ai-i18n-tools)](https://skills.sh/wsj-br/ai-i18n-tools)

[![Linux x64](https://img.shields.io/badge/Linux-x64-FCC624?logo=linux&logoColor=black)](https://github.com/wsj-br/ai-i18n-tools/releases) [![Linux arm64](https://img.shields.io/badge/Linux-arm64-FCC624?logo=linux&logoColor=black)](https://github.com/wsj-br/ai-i18n-tools/releases) [![macOS arm64](https://img.shields.io/badge/macOS-arm64-000000?logo=apple&logoColor=white)](https://github.com/wsj-br/ai-i18n-tools/releases) [![macOS x64](https://img.shields.io/badge/macOS-x64-000000?logo=apple&logoColor=white)](https://github.com/wsj-br/ai-i18n-tools/releases) [![Windows x64](https://img.shields.io/badge/Windows-x64-0078D6?logo=windows&logoColor=white)](https://github.com/wsj-br/ai-i18n-tools/releases)



**Translate your app, website, and docs with the models you choose on any LLM provider. One config, cached reruns.**

CLI and toolkit that adds languages to JavaScript/TypeScript apps, Python apps, .NET apps, and documentation sites. The language you start from is `sourceLocale`, and it can be any language. It finds the text, translates it, and writes the files your project loads. Built-in presets cover OpenAI, Anthropic, Gemini, OpenRouter, Ollama, and any OpenAI-compatible API. Switch provider or model per project or per locale.

Works with [VitePress](https://vitepress.dev/), [Starlight](https://starlight.astro.build/), [Docusaurus](https://docusaurus.io/), [Nextra](https://nextra.site/), [Fumadocs](https://www.fumadocs.dev/), [Astro](https://astro.build/), [plain Markdown](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-readme) (a repository README and other `.md` files), and plain HTML. Python apps use `t()` / `_()` or GNU gettext (Streamlit, FastAPI, Flask, Django, and desktop toolkits). .NET apps use `T()` in C# and `{loc:Tr '...'}` in XAML, with a generated `I18n.cs` (Avalonia, WPF, MAUI, ASP.NET, Blazor, and console). Keeps your existing [i18next](https://www.i18next.com/) catalogs (namespace JSON or `t()` source strings). Works with [Intlayer](https://intlayer.org/) in two ways: keep Intlayer and fill its dictionaries with `translate-intlayer`, or move to source-string `t()` calls with `migrate-intlayer`. Intlayer stays a good fit for typed content dictionaries and translation management systems.

<a id="features"></a>
## Features

| | |
| --- | --- |
| **UI strings** | Extract `t("…")` / `_()` from JS/TS/Astro and Python, `T("…")` from C# and XAML, or `data-i18n*` in one HTML file → flat per-locale JSON, `.resx` satellites, or GNU gettext |
| **Documents** | Translate Markdown, MDX, `.astro`, and HTML pages (one file per locale) |
| **JSON** | Translate nested locale bundles when copy lives outside `t()` calls |
| **SVG** | Translate illustrated SVG labels via `translate-svg` |
| **Smart cache** | Shared SQLite cache — only new or changed segments hit the model |
| **One `sync`** | Runs extract → UI → SVG → docs → JSON in the right order from one config |
| **Python** | Standalone executable on each GitHub Release — the CLI runs with no Node.js install |
| **Ranked models** | `suggest-models` ranks the active provider's chat models and can write `translationModels` |

<a id="where-do-i-start"></a>
## Where do I start?

| You have | Start here |
| --- | --- |
| A JS/TS app (React, Next.js, Node, CLI) with plain text in the source | [Add i18n to a JS/TS app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-js) |
| A Python app (Streamlit, FastAPI, Flask, desktop, scripts) | [Add i18n to a Python app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-python) |
| A .NET app (Avalonia, WPF, MAUI, ASP.NET, Blazor, console) | [Add i18n to a .NET app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-dotnet) |
| A Django app, Flask-Babel catalogs, or an app that already uses GNU gettext | [Add i18n to a Django / Python gettext app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-django-gettext) |
| A website or docs site (VitePress, Docusaurus, Starlight, Nextra, Fumadocs, Astro, plain HTML) | [Add i18n to a website or docs site](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-website) |
| A repository README and other Markdown files (with or without an app) | [Add i18n to your README and Markdown docs](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-readme) |
| Code that already calls `t()` or `_()` | [UI strings](https://wsj-br.github.io/ai-i18n-tools/guide/ui-strings/) |
| Standalone nested JSON locale files | [JSON](https://wsj-br.github.io/ai-i18n-tools/guide/json) |
| SVG diagrams with text labels | [SVG translation](https://wsj-br.github.io/ai-i18n-tools/guide/svg-translation/) |
| Intlayer dictionaries (keep Intlayer, or move to source-string calls) | [Translating Intlayer in place](https://wsj-br.github.io/ai-i18n-tools/guide/translating-intlayer) · [Migrating from Intlayer to source-string calls](https://wsj-br.github.io/ai-i18n-tools/guide/migrating-from-intlayer) |

See [What is ai-i18n-tools?](https://wsj-br.github.io/ai-i18n-tools/guide/what-is-ai-i18n-tools) for how the pipelines fit together.

<a id="install"></a>
## Install

ESM-only. Requires Node.js `>=22.16.0`.

```bash
pnpm add -D ai-i18n-tools
# or: npm install --save-dev ai-i18n-tools
```

Set an API key for the provider you pass to `init` (Ollama needs none):

```bash
export OPENROUTER_API_KEY=sk-or-v1-your-key-here
# or, for OpenAI: export OPENAI_API_KEY=sk-your-key-here
```

Configure the bare `ai-i18n-tools` command (direnv, PATH, `package.json` scripts, or `npx`) — see [Installation](https://wsj-br.github.io/ai-i18n-tools/guide/installation). Tab completion: [Shell completions](https://wsj-br.github.io/ai-i18n-tools/guide/shell-completions).

<a id="python-no-nodejs"></a>
### Python, no Node.js

Linux and macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/wsj-br/ai-i18n-tools/main/install.sh | bash
```

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/wsj-br/ai-i18n-tools/main/install.ps1 | iex
```

The installer downloads a gzip archive for this machine, checks `SHA256SUMS.txt`, unpacks it, installs the command as `ai-i18n-tools`, and adds it to `PATH`. The binaries are not notarized or Authenticode-signed. Manual download steps: [Standalone executables](https://wsj-br.github.io/ai-i18n-tools/guide/installation#standalone-executables).

The four Python examples are in the repository and in `ai-i18n-tools-python-examples.zip` on the release. The two .NET examples are in `ai-i18n-tools-dotnet-examples.zip`, together with `assets/dotnet`. Neither archive is inside the npm tarball or the executable. Releases published before the .NET archive do not include it.

<a id="quick-start"></a>
## Quick start

Scaffold the config for what you have, then follow the guide for your path:

| You have | Scaffold | Then follow |
| --- | --- | --- |
| A JS/TS app | `ai-i18n-tools init -P openrouter` | [Add i18n to a JS/TS app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-js) |
| A Python app | `ai-i18n-tools init -t ui-python -P openrouter` | [Add i18n to a Python app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-python) |
| A .NET app | `ai-i18n-tools init -t ui-dotnet -P openrouter` | [Add i18n to a .NET app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-dotnet) |
| A .NET app that already uses `ResourceManager` or `IStringLocalizer` | `ai-i18n-tools init -t ui-dotnet-resx -P openrouter` | [Add i18n to a .NET ResourceManager app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-dotnet-resourcemanager) |
| A Django or GNU gettext app | `ai-i18n-tools init -t ui-python-django -P openrouter` (or `ui-python-gettext`, `ui-python-flask`) | [Add i18n to a Django / Python gettext app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-django-gettext) |
| A website or docs site | `ai-i18n-tools init -t ui-vitepress -P openrouter` (swap the template for your framework) | [Add i18n to a website or docs site](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-website) |
| A README, with or without an app | `ai-i18n-tools init -P openrouter` (JS/TS app + README) or `init -t docs-markdown` | [Add i18n to your README and Markdown docs](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-readme) |

When the project is ready, run `ai-i18n-tools sync`, then `ai-i18n-tools status` to see what was translated.

A JS/TS app must wrap its text in `t()` first. Run on plain text, `sync` finishes without error and writes nothing useful. Your site framework must also have its own i18n routing enabled before `sync`.

Templates for websites: `ui-starlight`, `ui-docusaurus`, `ui-vitepress`, `ui-nextra`, `ui-fumadocs`, `ui-astro-website`, and `ui-plain-html` or `docs-plain-html`. README and Markdown only: `docs-markdown`. Add `--with-readme` to any other template to include the README block. Python gettext apps: `ui-python-django`, `ui-python-flask`, `ui-python-gettext`. .NET apps: `ui-dotnet` (embedded JSON and `I18n.cs`) or `ui-dotnet-resx` (`.resx` satellites and `I18nResx.cs`). `migrate-dotnet-i18n` rewrites `T($"…")` into `T("…{0}…", arg)` and lists named resx keys such as `Resources.LoginButton` as suggestions. Nested i18next JSON: `ui-json-bundles`. Full list: [CLI setup reference](https://wsj-br.github.io/ai-i18n-tools/reference/cli-commands/setup).

`suggest-models` ranks the active provider's chat models from published benchmarks, and `suggest-models --apply` replaces `translationModels`. The same ranking is on the [Models](https://wsj-br.github.io/ai-i18n-tools/guide/translation-dashboard/models) tab. Guide: [AI Models](https://wsj-br.github.io/ai-i18n-tools/guide/ai-models). Command reference: [suggest-models](https://wsj-br.github.io/ai-i18n-tools/reference/cli-commands/models#suggest-models).

Prefer `sync` over chaining individual translate commands. Full walkthrough: [Quick start](https://wsj-br.github.io/ai-i18n-tools/guide/quick-start). More than one kind of content in one project: [Combining pipelines](https://wsj-br.github.io/ai-i18n-tools/guide/combining-pipelines).

<a id="documentation"></a>
## Documentation

- [Documentation site](https://wsj-br.github.io/ai-i18n-tools/) — guides, integrations, and reference
- [Installation](https://wsj-br.github.io/ai-i18n-tools/guide/installation) · [Quick start](https://wsj-br.github.io/ai-i18n-tools/guide/quick-start) · [LLM providers](https://wsj-br.github.io/ai-i18n-tools/guide/providers-and-models) · [AI Models](https://wsj-br.github.io/ai-i18n-tools/guide/ai-models)
- [UI strings](https://wsj-br.github.io/ai-i18n-tools/guide/ui-strings/) · [Plain HTML](https://wsj-br.github.io/ai-i18n-tools/guide/ui-strings/plain-html) · [Python](https://wsj-br.github.io/ai-i18n-tools/guide/ui-strings/python) · [.NET](https://wsj-br.github.io/ai-i18n-tools/guide/ui-strings/dotnet) · [ResourceManager](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-dotnet-resourcemanager) · [Documents](https://wsj-br.github.io/ai-i18n-tools/guide/documents/) · [HTML pages](https://wsj-br.github.io/ai-i18n-tools/guide/documents/html-pages) · [JSON](https://wsj-br.github.io/ai-i18n-tools/guide/json) · [SVG](https://wsj-br.github.io/ai-i18n-tools/guide/svg-translation/)
- [Intlayer](https://intlayer.org/) — [translate dictionaries in place](https://wsj-br.github.io/ai-i18n-tools/guide/translating-intlayer) · [move to source-string calls](https://wsj-br.github.io/ai-i18n-tools/guide/migrating-from-intlayer)
- [Integrations](https://wsj-br.github.io/ai-i18n-tools/guide/integrations/) — VitePress, Nextra, Fumadocs, Docusaurus, Astro, and [Python](https://wsj-br.github.io/ai-i18n-tools/guide/integrations/python)
- [Add i18n to your project](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-your-project) — [JS/TS app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-js) · [Python app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-python) · [.NET app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-dotnet) · [Django / gettext app](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-django-gettext) · [website or docs site](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-website) · [README and Markdown docs](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-readme) · [Combining pipelines](https://wsj-br.github.io/ai-i18n-tools/guide/combining-pipelines)
- [CLI reference](https://wsj-br.github.io/ai-i18n-tools/reference/cli-commands/) · [Configuration](https://wsj-br.github.io/ai-i18n-tools/reference/configuration) · [Runtime helpers](https://wsj-br.github.io/ai-i18n-tools/guide/runtime-helpers)
- [Examples](https://wsj-br.github.io/ai-i18n-tools/examples) — runnable demos (`npx degit …`)
- [AI Agent Context](https://github.com/wsj-br/ai-i18n-tools/blob/main/docs/ai-i18n-tools-context.md) — concise prompt / `AGENTS.md` entrypoint for consumer projects
- [Portable Agent Skills](https://github.com/wsj-br/ai-i18n-tools/tree/main/skills) — one install, then a slash command per workflow: `npx skills add wsj-br/ai-i18n-tools --all -y` (Node.js 22.20+); [install guide](https://wsj-br.github.io/ai-i18n-tools/guide/coding-agent-skill)

<a id="contributing"></a>
## Contributing

Issues and pull requests are welcome. Maintainer workflows for this repository: [`AGENTS.md`](https://github.com/wsj-br/ai-i18n-tools/blob/main/AGENTS.md) and [`dev/DEVEL.md`](https://github.com/wsj-br/ai-i18n-tools/blob/main/dev/DEVEL.md).

<a id="license"></a>
## License

MIT — see [LICENSE](https://github.com/wsj-br/ai-i18n-tools/blob/main/LICENSE).

Copyright © 2026 Waldemar Scudeller Jr.

<br/>

Product names and icons belong to their respective owners and are used for identification purposes only. This software is not affiliated with or endorsed by those brands.

<small>

> **Note on UI and documentation translations:** All interface and documentation languages except English (UK) were translated with AI using this package (ai-i18n-tools); the wording may be imprecise or contain errors.

</small>
