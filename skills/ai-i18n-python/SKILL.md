---
name: ai-i18n-python
description: Add or maintain the generated Python helper and flat JSON catalogs.
disable-model-invocation: true
---

# Python helper

Follow the [shared skill](../ai-i18n-tools/SKILL.md) and [generated helper](../ai-i18n-tools/references/python.md#generated-helper) instructions.

When Django, Flask-Babel, or another gettext runtime is already present, keep it and follow [native gettext](../ai-i18n-tools/references/python.md#native-gettext) instead.

## Configure

- New config: `ai-i18n-tools init -t ui-python -P <provider>`. Do not rerun `init` over an existing config.
- `init` writes `i18n.py`. Keep its `locales/` directory beside the helper and ship the generated JSON in package data.
- Call `t("Welcome, {name}!", name=user_name)` with a literal message. Format after lookup. Do not use `t(f"…")` or `t(variable)`. Name placeholders for the translator. Do not emit `{value}` or `{value_2}`.
- Wrap text a person reads beyond widgets: raised errors, returned labels, progress and status text, and `format_func` entries. A clean `migrate-python-i18n` report is not coverage.
- Set the locale for each request, thread, or Streamlit run, and reset it in `finally`.

## Verify

- Run `ai-i18n-tools sync-ui` for an authorized UI refresh, then restart the app. The helper caches even missing locale files.
- Test source text, interpolation, and one target locale in the installed artifact, not only the checkout.
- Refresh `i18n.py` by comparing a disposable scaffold. Do not rerun `init` in the project to upgrade the helper.
