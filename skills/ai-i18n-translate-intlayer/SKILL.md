---
name: ai-i18n-translate-intlayer
description: Fill missing and stale Intlayer dictionary translations in place.
disable-model-invocation: true
---

# Translate Intlayer in place

Follow the [shared skill](../ai-i18n-tools/SKILL.md) for inspection, credentials, and provider cost. Intlayer stays at runtime and the `*.content.ts` dictionaries stay the source of truth.

Stop when the user wants to leave Intlayer and ask them to run `/ai-i18n-migrate-intlayer`. Do not rewrite call sites to `t()` from this command. `sync` does not update Intlayer leaves.

## Configure

- If `ai-i18n-tools.config.json` is missing, run `ai-i18n-tools init -P <provider>` once. Do not rerun `init` over an existing config.
- Set `sourceLocale` and `targetLocales` to the dictionary locales. Use a dedicated UI block with its own `ui.stringsJson` and `ui.flatOutputDir` to avoid translating unrelated UI rows. If the block is not the first one, pass `--ui-block <selector>` on both runs.
- `features.translateUIStrings` must be enabled. The command uses the same engine as `translate-ui`.

## Translate

1. Dry-run first: `ai-i18n-tools translate-intlayer src --dry-run`. Replace `src` with the actual roots. Scope with `-l de,fr` when needed. Review missing and stale counts; no model is called.
2. When authorized, repeat the same command without `--dry-run`. Missing translations are added and stale ones replaced. Other dictionary values should stay unchanged.
3. Keep the tracking cache. Staleness compares source text against a prior run. Existing, untracked translations get a baseline on the first non-dry run; the tool cannot tell if they were already outdated.

`{{token}}` placeholders pass through. Single-brace `{token}` placeholders are restored to that form on write. Leaves that use `insert("…")` stay wrapped in `insert(…)`.

## Verify

- Compare the dictionary diff and confirm untouched locales did not change.
- Run the app and check one newly filled locale. Repeat the dry run to check for remaining work; do not change real source copy just to test staleness.
