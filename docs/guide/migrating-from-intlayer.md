<a id="migrating-from-intlayer-to-source-string-calls"></a>
# Migrating from Intlayer to source-string calls


[Intlayer](https://intlayer.org/) is ideal for applications that manage translations via typed content dictionaries or translation management systems. `ai-i18n-tools` targets a different workflow: code that uses source-string calls such as `t('English source')`. The string inside `t()` is written in `sourceLocale`, which can be any language. English in these examples is only a sample. By keeping that source string directly in the code, this approach simplifies maintenance and reduces complexity. When this model fits your needs, `migrate-intlayer` imports your existing dictionaries and automatically rewrites compatible call sites. It leaves remaining sites unchanged and generates a report with specific replacement instructions, allowing you to complete the migration in stages or give the report to an AI coding agent to complete the migration for you.


Already using i18next JSON translation files? You do not need this migration command; use the [JSON pipeline](/guide/json#i18next-namespace-files) instead.

::: tip Translate in place, or migrate off?
This page moves your app off Intlayer onto ai-i18n-tools' source-string `t()` calls, such as `t('English source')`. The string is written in `sourceLocale`, which can be any language. If you want to keep Intlayer at runtime and only fill the missing translations, use [`translate-intlayer`](/guide/translating-intlayer) instead — it translates the `*.content.ts` leaves in place.
:::

<a id="what-migrate-intlayer-does"></a>
## What `migrate-intlayer` does

1. Parses `*.content.ts` default exports (`key` + `content` + `t({ locale: '…' })` leaves).
2. Seeds `ui.stringsJson` and per-locale files under `ui.flatOutputDir` from the source-locale text and any translations already in the dictionary. Imported rows have no `models` field (they were not machine-translated by this run).
3. Rewrites **safe** call sites:
   - `binding.path.to.leaf.value` → `t('English source')`
   - `binding.path.value.replace('{token}', expr)` → <code v-pre>t('English {{token}}', { token: expr })</code>
4. Leaves other uses (dynamic keys, JSX spreads, chained `.replace().replace()`, destructuring) for manual review. The report gives replacement suggestions and imports where it can resolve the source text. Unsupported dictionary leaves are reported separately.
5. Dry run by default. Pass `--write` to apply catalog seeding and safe rewrites. The report is always written. It includes cleanup candidates, new catalog keys and an example runtime bootstrap.

<a id="migrate-your-project"></a>
## Migrate your project

1. Install `ai-i18n-tools` (see [Installation](/guide/installation)). If your project has no `ai-i18n-tools.config.json` yet, scaffold one:

   ```bash
   ai-i18n-tools init -P gemini
   ```

   Edit `sourceLocale` and `targetLocales` to match the locales already in your Intlayer dictionaries, and set `ui.sourceRoots`, `ui.stringsJson`, `ui.flatOutputDir` to point at your app's source and desired catalog paths — same keys `translate-ui` uses, see [UI strings — Step 1: Initialise](/guide/ui-strings/#step-1-initialise).
2. Dry run first: `ai-i18n-tools migrate-intlayer` (no `--write`). Read `migrate-intlayer-report.md` to see what it finds and which call sites need manual review before any file changes.
3. `ai-i18n-tools migrate-intlayer --write` to seed `ui.stringsJson` / `ui.flatOutputDir` and rewrite the safe call sites.
4. Give the regenerated report `migrate-intlayer-report.md` to an AI coding agent (recommended), or work through it yourself by following the steps:


   - Check both **Manual review** and **Unsupported dictionary leaves**, even if every detected call site was rewritten. Port unsupported content without losing behavior or existing translations. If a mapping is unresolved, keep the dictionary and dependent code and stop before cleanup or extraction.
   - Check for consumers outside the scanned paths. Remove only confirmed unused dictionary files, hooks and providers.
   - Merge the bootstrap into your app's i18n module, preserving existing initialization. In the locale control, await `loadLocale(next)` and then `i18n.changeLanguage(next)` — the first call only registers the flat bundle.
   - Always run `ai-i18n-tools extract` before building. It writes `ui-languages.json`, which the bootstrap imports, even when no new string was added. Review the catalog diff. Run `ai-i18n-tools translate-ui` only for missing translations when authorized. A full `sync` could also translate unrelated files, including the default README block.
   - Test the source locale and a migrated locale. Once nothing imports `intlayer` or `react-intlayer`, remove those dependencies and rebuild.

<a id="run-the-example"></a>
## Run the example

The steps above apply to any Intlayer project. The [intlayer-migration](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/intlayer-migration) example walks through them on a small Vite + React app with basic (auto-rewritable) and complex (manual-review) cases, so you can see the report and the runtime bootstrap before trying it on your own code. `intlayer-pristine/` is never modified; `src/` is the working copy.

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
pnpm reset
pnpm migrate:dry
pnpm migrate:write
```

Hand `migrate-intlayer-report.md` to an AI coding agent (or edit the flagged files yourself). Adapt the report's runtime module for `src/i18n.ts` and follow the cleanup checks above. The example's translation script can call your provider.

```bash
pnpm i18n:sync
pnpm dev
```

`pnpm i18n:sync` runs `extract` first, which writes `ui-languages.json`. The bootstrap imports that file, so start the app only after extract. Do not edit `strings.json`, the flat locale files, or `ui-languages.json` by hand.

`pnpm reset` copies `intlayer-pristine/` back over `src/` and clears generated catalogs so you can start over.

Full walkthrough: [examples/intlayer-migration/README.md](https://github.com/wsj-br/ai-i18n-tools/blob/main/examples/intlayer-migration/README.md).

<a id="command"></a>
## Command

```bash
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
```

Requires `ui.stringsJson` and `ui.flatOutputDir` in config (same as `translate-ui`). Does not call an LLM.

| Option | Meaning |
| --- | --- |
| `[paths...]` | Files/dirs/globs to scan (default: `ui.sourceRoots`) |
| `--write` | Seed the catalog and rewrite safe call sites (default: dry run) |
| `--report <path>` | Report path (default: `migrate-intlayer-report.md`) |
| `--content-glob <glob>` | Dictionary filename glob (default: `**/*.content.ts`) |
| `--t-import <specifier>` | Import specifier for generated `t()` (default: relative `./i18n` if `src/i18n.ts` exists, otherwise `i18next`) |

After `--write`, follow [Migrate your project](#migrate-your-project). Do not edit `strings.json`, the flat locale files, or `ui-languages.json` by hand.

**See also:** [CLI — UI strings](/reference/cli-commands/ui-strings#migrate-intlayer), [Wire i18next](/guide/ui-strings/i18next-runtime)
