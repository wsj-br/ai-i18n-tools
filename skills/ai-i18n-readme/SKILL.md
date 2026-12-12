---
name: ai-i18n-readme
description: Add or maintain README and repository Markdown translation.
disable-model-invocation: true
---

# README and Markdown

Follow the [shared skill](../ai-i18n-tools/SKILL.md) and [repository Markdown](../ai-i18n-tools/references/documentation.md#repository-markdown) instructions.

This command is for flat Markdown output. A docs framework uses its own command.

## Configure

- Markdown only: `ai-i18n-tools init -t docs-markdown -P <provider>`.
- Markdown beside another new template: add `--with-readme` to that `init` command. It is a no-op when the template already has a README block.
- Do not rerun `init` over an existing config. Add the README block by editing the config.
- Use `docsOutput.style: "flat"`. `README.md` becomes `translated-docs/README.de.md`. Set `flatPreserveRelativeDir: true` when files in different folders share a basename.
- If the user wants a language list, add `<small id="lang-list"></small>` once in the source, or match the project's custom markers.

## Verify

- For an authorized README-only refresh in a mixed project, use `ai-i18n-tools sync --no-ui --no-svg --no-json --path README.md`.
- Check the locale-suffixed files, relative links and any generated language list. Edit the source Markdown and regenerate; do not patch `translated-docs/`.
