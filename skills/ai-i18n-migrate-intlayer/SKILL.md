---
name: ai-i18n-migrate-intlayer
description: Migrate an Intlayer app to source-string t() calls.
disable-model-invocation: true
---

# Migrate off Intlayer

Follow the [shared skill](../ai-i18n-tools/SKILL.md) and [i18next wiring](../ai-i18n-tools/references/javascript.md#i18next-wiring). Only migrate when the user wants to leave Intlayer. To keep it, use `/ai-i18n-translate-intlayer` instead.

`migrate-intlayer` does not call a model. Do not use `sync` for migration; it may also translate unrelated documents, JSON and SVG.

## Configure

- If no config exists, run `ai-i18n-tools init -P <provider>` once. The default scaffold enables README translation; disable it if out of scope.
- Ensure the app has local `ai-i18n-tools` and `i18next` dependencies, plus `react-i18next` for React.
- Set `sourceLocale` and `targetLocales` to the locales already in the dictionaries. Point `ui.sourceRoots`, `ui.stringsJson`, and `ui.flatOutputDir` at the app. Both catalog paths are required.

## Migrate

1. Dry-run `ai-i18n-tools migrate-intlayer`. It writes `migrate-intlayer-report.md`. Check scan roots, seeded locales, manual sites and unsupported dictionary leaves separately. Zero manual sites does not imply zero unsupported leaves.
2. After review and authorization, run `ai-i18n-tools migrate-intlayer --write` with the same scan options. Check the regenerated report, seeded translations and safe rewrites.
3. Resolve every manual site and port every unsupported leaf, preserving its behavior and translations. Use the report's concrete replacements and imports when available. If any mapping is unclear, keep the original dictionary and dependent code, report the file and leaf, and stop before cleanup or extraction.
4. Merge the runtime bootstrap into the app without discarding custom initialization. Await `loadLocale(next)` and then `i18n.changeLanguage(next)`.
5. Only after checking all consumers, including outside the scan roots, remove unused hooks, providers and `*.content.ts` files. Keep any file still in use. Confirm no required translations exist only in a dictionary before removing it.
6. Always run `ai-i18n-tools extract` before building, even with no new strings. It writes `ui-languages.json`, which the bootstrap imports. Check the catalog diff for lost rows.
7. Only if UI translations are missing and authorized, run `ai-i18n-tools translate-ui`. Otherwise skip model calls and report any gaps.

Do not hand-edit `strings.json`, the flat locale files, or `ui-languages.json`.

## Verify

- Build and open the app in the source locale and one migrated locale.
- Check dynamic keys, spreads, chained replacements and any manually ported leaves. Remove the `intlayer` and `react-intlayer` dependencies only once nothing imports them and the app works. Rebuild after removal.
