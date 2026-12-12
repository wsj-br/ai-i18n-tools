---
name: ai-i18n-starlight
description: Add or maintain Astro Starlight documentation localization.
disable-model-invocation: true
---

# Astro Starlight

Follow the [shared skill](../ai-i18n-tools/SKILL.md) and [Starlight routing example](../ai-i18n-tools/references/documentation.md#starlight).

For a vanilla Astro site, use [Astro website](../ai-i18n-tools/references/documentation.md#astro-website) instead.

## Configure

- New config: `ai-i18n-tools init -t ui-starlight -P <provider>`. Do not rerun `init` over an existing config.
- Use Documents with `docsOutput.style: "astro-starlight"`. Replace sample `contentPaths` with the site's source pages under `src/content/docs/`. Exclude generated locale folders and remove any unused sample screenshot rewrite.
- Starlight locale paths default to lowercase. Map those route codes to the BCP-47 catalog codes when they differ.
- Starlight ships its own UI translations. A custom override uses a separate Documents block with `jsonPathTemplate`, not `json[]`.

## Verify

- Run `ai-i18n-tools sync` only when translation is authorized.
- Build the Starlight site and check locale routes, sidebar labels, and heading fragments.
