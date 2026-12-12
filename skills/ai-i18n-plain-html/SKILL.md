---
name: ai-i18n-plain-html
description: Add or maintain one HTML file that switches language in the browser.
disable-model-invocation: true
---

# Plain HTML app

Follow the [shared skill](../ai-i18n-tools/SKILL.md) and [HTML markers](../ai-i18n-tools/references/javascript.md#html-markers).

This workflow keeps one HTML file. For separate files per locale use [HTML documents](../ai-i18n-tools/references/documentation.md#plain-html-documents) instead.

## Configure

- New config: `ai-i18n-tools init -t ui-plain-html -P <provider>`. Do not rerun `init` over an existing config.
- Mark text with `data-i18n` and supported attribute markers such as `data-i18n-alt`. Include `.html` in the extractor extensions.
- Copy `ai-i18n-tools/html-runtime/i18n.js` into the site and serve that copy. The browser cannot import the package bare.
- `data-i18n-locale-src` and `data-i18n-locale-href` switch assets at runtime. They are not extracted messages.
- Do not include this page in a Documents block. Preserve unrelated pipelines.

## Verify

- Run `ai-i18n-tools sync-ui` only when UI translation is authorized.
- Open the single page, switch locale, and confirm text, attributes, and localized assets change without a reload.
