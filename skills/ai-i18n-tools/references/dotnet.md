# .NET

For C#, Razor, XAML and AXAML, choose **one** lookup strategy. Existing `ResourceManager` or `IStringLocalizer` apps use [RESX](#resx). Apps without an existing loader can use [embedded JSON](#embedded-json). The templates provide source files, not a NuGet package.

## Calls

- `T("Sign in")`, `T("Saved to {0}", path)` — lookup, then `string.Format`.
- `Tn("1 sample", "{0} samples", count)` — plural. `{0}` is the count.
- `Tp("menu", "Open")` — context plus source. Let the helper encode the key.
- `N("Light")` — extracted, not looked up. Display with `T(label)`.
- `{loc:Tr 'Sign in'}` in `.xaml` and `.axaml` requires an app-provided markup extension calling the selected helper's `T`. Register its type name in `ui.uiExtractor.funcNames` (default includes `Tr`). Keep bindings and resource references intact.

Do not catalog `$"..."`, concatenation, `string.Format(...)` passed into `T`, or an arbitrary `T(variable)`. `T(label)` is valid when `label` is an `N("literal")` result. `extract` warns. `{name}` fails extraction. `placeholderStyle` is `dotnet`: `%` is literal, `{{` and `}}` are literal braces, and `{0}`, `{0,-10}`, `{0:C}` are preserved. A clean extract or migrate report is not coverage. Also review returned labels, shown validation text, progress, dictionaries, and XAML element content. Do not store `T(...)` results in a static dictionary.

Translate at display time. For example, keep an enum value stable and recompute its caption on `LocaleChanged`. Binding `StringFormat` is not extracted; format the translated string in the view model. Leave logs, identifiers and machine values alone.

`migrate-dotnet-i18n` previews unsafe `T()` argument rewrites. `--wrap` audits unmarked XAML attributes and high-confidence C# sinks. Review the diff before applying `--write`. `extract` skips generated helpers with the `ai-i18n-tools-i18n-cs:` marker.

## Embedded JSON

`ui-dotnet` generates `I18n.cs` (.NET 6+, `System.Text.Json`). Embed the configured flat bundles, e.g. `<EmbeddedResource Include="locales/*.json" />` in a `.csproj` item group. Rebuild after translation. `I18n.Loc["Show token"]` is also available. Context keys use U+0004.

For a language menu, load the deployed `ui-languages.json` or the app's equivalent. Map `code`, `label` and `englishName` to `LocaleInfo`. Set `Locales` and any loader overrides together via `I18n.Configure(I18nOptions)`. Each call replaces `Strict`, `FlatDirectory` and `OpenLocale`; null `Locales` keeps the current list. The loader uses `OpenLocale` first, otherwise `FlatDirectory`, otherwise embedded resources. Do not set `FlatDirectory` unless shipping loose catalogs: it disables embedded fallback.

Set both cultures before `I18n.SetLocale`, which raises `LocaleChanged` immediately. Parent cultures are tried (`pt-BR` can load `pt.json`). A missing key returns source text unless strict mode is enabled. The map and locale are static: isolate tests that mutate them and restore state. Never switch them per request on a shared server.

[Embedded JSON guide](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-dotnet)

## RESX

`ui-dotnet-resx` generates `I18nResx.cs` and sets `ui.flatOutput: false`. Keep the existing loader. Align `ui.resx.outputDir` and `baseName` with the app. If the neutral catalog is elsewhere, set `ui.resx.neutralFile`. Preserve existing resources and review the generated diff before accepting rewrites.

`translate-ui` writes `Resources/SharedResource.resx` and `Resources/SharedResource.<culture>.resx` by default. The SDK builds satellite assemblies; verify they ship in the publish output. Match `I18nResx.ResourceBaseName` to the manifest name, e.g. `MyApp.Resources.SharedResource`. Override it with `I18nResx.Configure(string resourceBaseName)` if necessary. Do not add JSON loader options or a second helper.

Keys are source strings; context uses U+2404 and plurals use `{singular}[{form}]`. Register custom indexer names such as `_localizer` in `ui.uiExtractor.funcNames`. Existing `Resources.LoginButton` references can be mapped via the neutral value. Treat suggestions in `migrate-dotnet-i18n-report.md` as review items, not permission to rewrite named keys.

On desktop `I18nResx.SetLocale` sets both cultures. On a server keep request-local culture and the framework localizer; the helper's plural locale is static.

[ResourceManager guide](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-dotnet-resourcemanager)

## Optional desktop integration

For live switching, refresh view-model properties and markup extensions on `LocaleChanged` and unsubscribe when detached. Keep UI types out of the helper. Exclude `**/TrExtension.cs` from extraction. In Avalonia, defer combo item refreshes until after `SelectionChanged` to avoid re-entry.
