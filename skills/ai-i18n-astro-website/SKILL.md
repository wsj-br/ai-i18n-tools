---
name: ai-i18n-astro-website
description: Add or maintain localization for a vanilla Astro website.
disable-model-invocation: true
---

# Astro website

Follow the [shared skill](../ai-i18n-tools/SKILL.md). Read [Astro UI](../ai-i18n-tools/references/javascript.md#astro) for build-time strings and [Astro pages](../ai-i18n-tools/references/documentation.md#astro-website) for translated markup.

For Starlight docs use [Starlight](../ai-i18n-tools/references/documentation.md#starlight) instead.

## Configure

- New config: `ai-i18n-tools init -t ui-astro-website -P <provider>`. Do not rerun `init` over an existing config.
- The template scaffolds UI extraction for literal `t()` calls, including `.astro` files. It leaves `docs` empty.
- Add a Documents block for page HTML when those pages should be translated. Documents leaves Astro frontmatter and `t()` arguments untranslated.
- Preserve existing routing and runtime choices. For static pages, Astro routing and build-time lookups need no additional runtime.
- Map route codes such as `pt-br` to the BCP-47 bundle filenames.

## Verify

- Run `ai-i18n-tools sync` only for authorized pipelines. Use `sync-ui` for UI alone.
- Build the site and open the source route and one prefixed locale route. Check both translated page copy and dynamic `t()` strings.
