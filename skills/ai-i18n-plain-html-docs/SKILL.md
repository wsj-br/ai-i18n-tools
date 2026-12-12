---
name: ai-i18n-plain-html-docs
description: Add or maintain one translated HTML tree per locale.
disable-model-invocation: true
---

# Plain HTML documents

Follow the [shared skill](../ai-i18n-tools/SKILL.md) and [plain HTML documents](../ai-i18n-tools/references/documentation.md#plain-html-documents).

This workflow writes a tree per locale. For a single page that switches languages in the browser, use [HTML markers](../ai-i18n-tools/references/javascript.md#html-markers) instead.

## Configure

- New config: `ai-i18n-tools init -t docs-plain-html -P <provider>`. Do not rerun `init` over an existing config.
- Use Documents. The template reads `site/` and writes locale copies such as `site/pt-BR/index.html` with `docsOutput.style: "nested"`.
- Translate visible text, `alt`, `<title>`, and `meta name="description"` on those copies. Do not send `src` or `href` values to the model.
- Do not add `data-i18n` markers or the browser `html-runtime` to these pages. Preserve unrelated UI blocks.

## Verify

- Run `ai-i18n-tools sync` only when translation is authorized.
- Open a source page and one locale page. Check translated copy, rewritten links, and localized images.
