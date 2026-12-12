---
name: ai-i18n-dotnet
description: Configures .NET localization for C#, Razor and XAML with embedded JSON or existing ResourceManager and IStringLocalizer RESX catalogs.
disable-model-invocation: true
---

# .NET localization

Follow the [shared skill](../ai-i18n-tools/SKILL.md) and [common call rules](../ai-i18n-tools/references/dotnet.md#calls). Choose one backend before editing. Preserve existing configuration and helpers; `init` is for new configurations only.

## Embedded JSON

For apps without a resource loader: `ai-i18n-tools init -t ui-dotnet -P <provider>`. Follow [embedded JSON](../ai-i18n-tools/references/dotnet.md#embedded-json) for `I18n.cs`. Embed the locale JSON in the project, set both cultures before `I18n.SetLocale`, and rebuild after translation. Verify the published app can load a target bundle without the source tree.

## RESX

For `ResourceManager` or `IStringLocalizer`: `ai-i18n-tools init -t ui-dotnet-resx -P <provider>`. Follow [RESX](../ai-i18n-tools/references/dotnet.md#resx) for `I18nResx.cs`. Match `ui.resx` to the existing resource names and verify the satellite assemblies. Keep named keys unless explicitly migrating them. For ASP.NET, preserve request-local culture selection.

## Verify

- Preview unsafe calls with `ai-i18n-tools migrate-dotnet-i18n` when migrating. Use literal `T("Saved to {0}", path)`, not interpolated strings.
- For an authorized UI refresh run `ai-i18n-tools sync-ui`. Review extraction warnings and check one target locale, formatting, source fallback and stable stored values in the built app. If `dotnet` is unavailable, report the runtime check as skipped.
