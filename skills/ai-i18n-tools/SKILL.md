---
name: ai-i18n-tools
description: Installs and maintains ai-i18n-tools internationalization in consumer projects. Use when adding languages, configuring ai-i18n-tools.config.json, or translating JavaScript, TypeScript, Python, .NET, Django, gettext, VitePress, Starlight, Docusaurus, Nextra, Fumadocs, Astro websites, plain HTML, README or Markdown, JSON bundles, or SVG assets. For migrating off Intlayer or translating Intlayer dictionaries in place, use the ai-i18n-migrate-intlayer or ai-i18n-translate-intlayer skill.
---

# ai-i18n-tools for consumer projects

Use this skill in projects using the tool, not for upstream implementation work.
Follow the consuming project's instructions and preserve its existing runtime and conventions.

## Load only relevant references

Read these files relative to this skill directory, not the project working directory:

- [JavaScript / TypeScript](references/javascript.md): literal UI messages, i18next, browser/SSR wiring, HTML markers.
- [Python](references/python.md): generated helper, gettext, Django, Flask-Babel, deployment.
- [.NET](references/dotnet.md): C# and XAML calls, embedded JSON (`I18n.cs`) or ResourceManager satellites (`I18nResx.cs`).
- [Documentation](references/documentation.md): README, docs frameworks, static pages, framework shell catalogs.
- [Assets, links, and SVG](references/assets-and-links.md): localized media, SVG labels, anchors, broken translated links.
- [JSON](references/json.md): nested source-locale JSON, i18next namespaces, key policies and output layouts.
- [Providers and models](references/providers.md): provider selection, model fallback chains, credentials, cost.
- [Glossary](references/glossary.md): terminology consistency, user CSV, forced terms, context files.

Mixed projects need multiple references. Do not load every reference by default.
Read [providers and models](references/providers.md) when choosing or changing a provider/model, and [glossary](references/glossary.md) when terminology consistency matters.

## Workflow commands

Workflow skills are explicit slash commands. Use the same routing for prose requests. Read the matching section, not every framework. If a workflow is missing, use the reference here or the matching release's `skills/` tree.

| Workflow skill | Read |
| --- | --- |
| `ai-i18n-js` | [JS/TS UI](references/javascript.md) or [existing namespace JSON](references/json.md) |
| `ai-i18n-python` | [Generated helper](references/python.md#generated-helper) |
| `ai-i18n-dotnet` | [Embedded JSON](references/dotnet.md#embedded-json) or [ResourceManager](references/dotnet.md#resx) |
| `ai-i18n-django` | [Native gettext, Django and Flask-Babel](references/python.md#native-gettext) |
| `ai-i18n-vitepress` | [VitePress](references/documentation.md#vitepress) |
| `ai-i18n-starlight` | [Starlight](references/documentation.md#starlight) |
| `ai-i18n-docusaurus` | [Docusaurus](references/documentation.md#docusaurus) |
| `ai-i18n-nextra` | [Nextra](references/documentation.md#nextra) |
| `ai-i18n-fumadocs` | [Fumadocs](references/documentation.md#fumadocs) |
| `ai-i18n-readme` | [Repository Markdown](references/documentation.md#repository-markdown) |
| `ai-i18n-plain-html-docs` | [Per-locale HTML](references/documentation.md#plain-html-documents) |
| `ai-i18n-plain-html` | [Browser markers](references/javascript.md#html-markers) |
| `ai-i18n-astro-website` | [Build-time UI](references/javascript.md#astro) and [static pages](references/documentation.md#astro-website) |

Intlayer is an exception to the normal `sync` workflow:

- Leaving Intlayer (`ai-i18n-migrate-intlayer`): dry-run `ai-i18n-tools migrate-intlayer`, review the report before `--write`, and resolve manual sites and unsupported leaves before cleanup. Always run `extract` before building. Translate only missing UI strings when authorized.
- Keeping Intlayer (`ai-i18n-translate-intlayer`): preview `ai-i18n-tools translate-intlayer <paths> --dry-run`, then omit `--dry-run` when authorized. Keep the dictionaries and call sites.

## 1. Inspect before changing

- Inspect project scripts and lockfiles. If installed, check `ai-i18n-tools --version`.
- Locate `ai-i18n-tools.config.json` or the project's custom `-c <path>` configuration.
- Identify source content, existing localization runtime, source locale, target locales, and deployment layout.
- Preserve established gettext, i18next namespace JSON, routing, and provider choices rather than migrating them unnecessarily.
- Resolve requirements that cannot be inferred: requested languages, translation scope, provider, and output locations.
- Check project policy before model calls. An explicitly authorized sync does not need redundant approval.

## 2. Install or configure

The npm CLI requires Node.js >=22.16. Use the project's package manager and version pinning.
A standalone executable is available for Python/docs-only projects without Node.js.
A global CLI or executable does not supply application imports: projects importing `ai-i18n-tools/runtime` need a local package dependency available wherever that code runs/builds.
Use the project's script, local executable, or configured PATH; do not silently fetch a different CLI version.

For a new configuration, choose a template from the relevant reference and a built-in provider preset from `init --help`:

```bash
ai-i18n-tools init -P <provider> -t <template>
```

`init` overwrites the selected configuration, including a custom output target. Do not run it over existing configuration; edit that configuration instead. Inspect scaffolded paths and model choices before syncing.

Configure `providers.<name>` and select `provider` (optional with one configured provider); see [providers and models](references/providers.md) for fallback chains, per-locale models, and cost.
Use the provider's documented API-key environment variable; never paste secrets into config, logs, or commits.
If any recognized provider key is already set, the CLI skips both dotenv files. Otherwise it reads `.env` and `.env.local` beside the resolved config, with non-empty environment values taking precedence.

Once config exists, run `ai-i18n-tools doctor` and address relevant failures before translating. Use `doctor --local` to skip the provider catalog and release checks. Use the same `-c <path>` for diagnostics and translation.

## 3. Choose pipelines and prepare sources

- `ui`: literal translation calls in JS/TS/Python/.NET or HTML `data-i18n*` markers; generates the catalog and runtime outputs.
- `docs[]`: Markdown/MDX/Astro/HTML pages and supported documentation-framework shell catalogs.
- `json[]`: standalone nested locale JSON, not generated UI flat bundles or framework shell catalogs.
- `svg`: human-readable SVG text labels, not raster text or outlined paths.

One project may configure all four. Feature flags are `translateUIStrings`, `translateDocs`, `translateJson`, and `translateSVG` under `features`.
Align config `sourceLocale` with the actual runtime source locale; no particular exported constant name is required.
Keep `targetLocales`, runtime locale loaders, language manifests, and framework routes aligned.
Use literal messages; interpolate values after lookup. Do not expect extraction to discover unmarked prose or arbitrary dynamic keys.
Before translating, review any existing glossary. If terminology matters, agree on terms and add a [user glossary](references/glossary.md). Do not create an empty CSV as a prerequisite.

### Artifact contract

- `ui.stringsJson` is an extraction/translation catalog. Ordinary row IDs are MD5-8 hashes of trimmed source strings; contextual gettext IDs also include context.
- Flat UI JSON uses source-language messages as keys, not catalog hashes. Contextual gettext keys and plurals have specialized forms.
- Custom flat lookup helpers fall back to the source message. Use the supplied runtime/helper for plural or contextual behavior rather than inventing hash lookup.
- Extraction preserves translations for surviving discovered rows, but can remove manual-only entries. Fix source literals rather than hand-seeding dynamic keys.
- Generated locale files and translated page trees are outputs. Fix source/configuration, then regenerate; do not hand-patch outputs.

## 4. Sync

```bash
ai-i18n-tools sync
```

Run this only for an authorized refresh of all enabled pipelines: UI extraction and translation, SVG, documents, then JSON. No separate extraction command is needed.
For custom config, use `ai-i18n-tools -c <path> sync`.
Narrow the command to the authorized scope, even if a workflow shows plain `sync`. Use `-l de,fr` for selected locales. In a mixed project:

- UI only: `ai-i18n-tools sync-ui`. `translate-ui` alone does not extract.
- Documents only: `ai-i18n-tools sync --no-ui --no-svg --no-json`. Add `--path README.md` for just that file.
- Standalone JSON only: `ai-i18n-tools translate-json`.
- SVG only: `ai-i18n-tools translate-svg`.

For setup or review without translation authorization, stop before model calls and report the command to run later.

## 5. Verify and maintain

Review the diff for scope, secrets and locale paths. Run relevant tests and builds. Check a source and target example in the packaged output when available. Apply only the checks for the affected pipelines:

- UI: a clean extract or migration report is not coverage. Audit visible text, including accessibility labels, progress, returned labels and errors. Report unresolved sites with file, line and reason. Test actual text changes, not just locale selection: exercise a validation message, returned label and option caption where present, keep stored values unchanged, then switch back. Check interpolation, plurals, fallback and RTL where used. Placeholder counts do not prove positional order.
- Documents: check the translated page, links, assets and anchors. On framework sites check routing and shell labels; for a README check filenames and the language list if configured.
- JSON: compare keys, structure, skipped values and placeholders; load the target namespace in the existing runtime.
- SVG: inspect the rendered labels, clipping, fonts and direction. Confirm the consuming page loads the intended file.

### UI safeguards

Keep machine values, logs and API contracts stable. Translate labels at display time. Keep model prompts in their intended language with a separate translator; never switch a global locale around async work. Do not merge similar-looking messages without checking meaning. `translate-ui --force` can overwrite `user-edited` translations; use it only when explicitly intended.

### Maintenance

- After source or target changes, refresh only the authorized pipelines and check manifests/routing when applicable.
- Before upgrades, record/pin the current version and preserve config, cache, and customized helpers. Review release changes; do not rerun `init` as an upgrade mechanism.
- Update copied skills/references from the same release as the CLI. An npm upgrade does not refresh a separately copied skill or generated Python helper.
- Report changes, validation results, and anything not run. Do not claim live model translations or cross-agent compatibility testing without executing them.

## Further reference

Use installed `--help` for version-specific flags. Online documentation may describe a newer release:
[installation](https://wsj-br.github.io/ai-i18n-tools/guide/installation),
[coding-agent skill](https://wsj-br.github.io/ai-i18n-tools/guide/coding-agent-skill),
[configuration](https://wsj-br.github.io/ai-i18n-tools/reference/configuration),
[providers](https://wsj-br.github.io/ai-i18n-tools/guide/providers-and-models),
[CLI reference](https://wsj-br.github.io/ai-i18n-tools/reference/cli-commands/).
