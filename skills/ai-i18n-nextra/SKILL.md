---
name: ai-i18n-nextra
description: Add or maintain Nextra documentation localization.
disable-model-invocation: true
---

# Nextra

Follow the [shared skill](../ai-i18n-tools/SKILL.md) and [Nextra layout](../ai-i18n-tools/references/documentation.md#nextra). For `t()` components beside the docs, also read the [JS reference](../ai-i18n-tools/references/javascript.md).

## Configure

- New config: `ai-i18n-tools init -t ui-nextra -P <provider>`. Do not rerun `init` over an existing config.
- Use Documents with `docsOutput.style: "nextra"`, `docsRoot: "content/en"`, and `outputDir: "content"` so locales are siblings of the source folder.
- `_meta.ts` labels are included by the preset. Set `docs[].nextraDictionaryPath` for a theme dictionary.
- Keep that dictionary in Documents. Do not move it to `json[]`.

## Verify

- Run `ai-i18n-tools sync` only when translation is authorized.
- Build the site and check locale folders, sidebar labels, and dictionary strings.
