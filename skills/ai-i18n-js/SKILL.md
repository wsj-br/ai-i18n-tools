---
name: ai-i18n-js
description: Add or maintain source-string UI translation in a JavaScript or TypeScript app.
disable-model-invocation: true
---

# JavaScript / TypeScript UI

Follow the [shared skill](../ai-i18n-tools/SKILL.md) and [JavaScript reference](../ai-i18n-tools/references/javascript.md).

This command is for literal source-string `t()` or `i18n.t()` calls. Keep existing nested-key i18next calls such as `t("nav.home")` on the [JSON pipeline](../ai-i18n-tools/references/json.md) instead.

## Configure

- Install `ai-i18n-tools` locally when the app imports `ai-i18n-tools/runtime`. Install `i18next`, and `react-i18next` for React, separately.
- New config: `ai-i18n-tools init -P <provider>`. The default `ui-markdown` template includes UI strings and a flat README block. Do not rerun `init` over an existing config.
- Point `ui.sourceRoots`, `ui.stringsJson`, and `ui.flatOutputDir` at the app. Keep config `sourceLocale` identical to the runtime source locale.
- Wrap user-facing text in literal calls, including shown errors, returned labels, and option captions. Keep stored values stable. Interpolate after lookup. Do not wrap paths, IDs, or machine values. A clean extract is not coverage.

## Verify

- Run `ai-i18n-tools sync-ui` for authorized UI-only work. The default `sync` would also translate the scaffold's README block.
- Load the startup locale before the first render. Switch with `loadLocale(code)` and then `i18n.changeLanguage(code)`.
- Isolate mutable i18next state per SSR request.
- Build the app and test source fallback, interpolation, plurals, and RTL where used. Test a visible target-locale change without changing the stored value.
