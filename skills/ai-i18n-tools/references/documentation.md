# Documentation sites and static pages

Use Documents for localized Markdown, MDX, Astro, and HTML pages, plus framework shell catalogs.
Read the matching section below. For nonstandard layouts also read [Configure paths explicitly](#configure-paths-explicitly). The framework still owns routing and serving.

## Start safely

- Inspect existing config, framework locale settings, source roots, and generated outputs first.
- Preserve an existing config; `init` rewrites it, so do not rerun scaffolding blindly.
- For a new config: `ai-i18n-tools init -t <template> -P <provider>`.
- Configure the selected provider/model and credentials before translation.
- Align `sourceLocale`, `targetLocales`, framework locales, and language-switcher links.
- Set `features.translateDocs: true`; keep other pipelines enabled only when needed.
- Point `docs[].contentPaths` at source-language content, not generated locale trees.
- Keep framework shell catalogs in Documents, not `json[]`.

## VitePress

Use `ui-vitepress` and style `"vitepress"`. Replace sample `contentPaths` with actual source pages or directories. `docsRoot` and `outputDir` are normally `docs`, giving `docs/de/guide/start.md` for `docs/guide/start.md`.

Set `docsOutput.vitepressThemeCatalog.configPath` to the site's actual config and `catalogPath` to the source theme JSON. Load the generated theme files in the site's locale config. Use site routes such as `/guide/start`, not repository paths. Outside fences, protect interpolation examples with `<code v-pre>{{name}}</code>`.

## Starlight

Use `ui-starlight`. Replace the sample `contentPaths` with actual source files or source-only directories. Remove the scaffold's screenshot rewrite if the site has no per-locale screenshots. For English at the root, merge this example into the scaffold, keeping provider settings:

```json
{
  "sourceLocale": "en",
  "targetLocales": ["pt-BR"],
  "docs": [{
    "contentPaths": ["src/content/docs/index.mdx", "src/content/docs/guide/install.md"],
    "outputDir": "src/content/docs",
    "docsOutput": { "style": "astro-starlight", "docsRoot": "src/content/docs" }
  }]
}
```

The second page becomes `src/content/docs/pt-br/guide/install.md`. Merge these options into `starlight(...)` in the Astro config, preserving other locales:

```js
{
  defaultLocale: 'root',
  locales: {
    root: { label: 'English', lang: 'en' },
    'pt-br': { label: 'Português (Brasil)', lang: 'pt-BR' },
  },
}
```

The route key matches the lowercase folder; `lang` keeps the language tag. Starlight supplies UI translations. For custom overrides use a separate Documents block with `jsonPathTemplate`. Check the locale switcher, sidebar and `/pt-br/guide/install/` under the site's base path.

## Docusaurus

Use `ui-docusaurus`, style `"docusaurus"`, `docsRoot: "docs"` and `outputDir: "i18n"`. Pages go under `i18n/{locale}/docusaurus-plugin-content-docs/current/`. Register the target locales in the site config. Run Docusaurus `write-translations` for the source locale and point `docs[].docusaurusCatalogDir` at its directory, for example `i18n/en`. Verify both pages and `{ message, description }` catalogs.

## Nextra

Use `ui-nextra` and style `"nextra"`. For `content/en/intro.mdx` → `content/de/intro.mdx`, set `docsRoot: "content/en"` and `outputDir: "content"`. The preset includes `_meta.ts` labels. Point `docs[].nextraDictionaryPath` at the actual source theme dictionary or omit it if unused. Check locale routing and dictionary loading in the app.

## Fumadocs

Use `ui-fumadocs` and style `"fumadocs"`. Match `docsOutput.fumadocsParser` to the site's loader: `"dot"` writes `page.de.mdx` beside `page.mdx`; `"dir"` uses the source-locale folder for `docsRoot` and its parent for `outputDir`. The preset includes `meta.json` labels. If using `docsOutput.fumadocsUiCatalog`, set `sourcePath` and `catalogPath` to the actual layout and source catalog; otherwise omit it.

## Repository Markdown

Use `docs-markdown` or add `--with-readme` to another new template. Style `"flat"` writes `translated-docs/README.de.md` from `README.md`. Include only requested Markdown files and set `flatPreserveRelativeDir: true` for duplicate basenames. For a language list, add `<small id="lang-list"></small>` to the source README once, matching the configured markers. Check relative links from the generated file.

## Plain HTML documents

Use `docs-plain-html`, style `"nested"` with `docsRoot` and `outputDir` set to `site` for `site/index.html` → `site/de/index.html`. Check page titles, alt text, links and localized images. Do not add browser markers to these pages. For a single page that switches languages, use [HTML markers](javascript.md#html-markers) instead.

## Astro website

`ui-astro-website` covers [build-time UI](javascript.md#astro) only. For translated page markup also enable `features.translateDocs` and add a block with `contentPaths: ["src/pages/index.astro"]`, `outputDir: "src/pages"`, `addFrontmatter: false` and `docsOutput: { style: "astro-starlight", docsRoot: "src/pages", localePathLowercase: true }`. This layout does not require Starlight. Astro script frontmatter and `t()` arguments are not page prose. Check the generated page and its UI labels separately.

## Configure paths explicitly

Merge this Documents fragment into a configured project; provider and locale settings are omitted:

```json
{
  "features": { "translateDocs": true },
  "docs": [{
    "contentPaths": ["docs/index.md", "docs/guide"],
    "outputDir": "docs",
    "docsOutput": {
      "style": "vitepress",
      "docsRoot": "docs"
    }
  }]
}
```

- `outputDir` belongs to the `docs[]` block; `docsRoot` belongs inside `docsOutput`.
- Direct `style: "doc-system"` requires `localeSubpath`, including `""` for no intermediate folder.
- `pathTemplate` overrides page paths; `jsonPathTemplate` overrides Documents JSON paths.
- Templates accept `{outputDir}`, `{locale}`, `{llocale}`, `{LOCALE}`, `{relPath}`, `{stem}`, `{basename}`, `{extension}`, `{docsRoot}`, `{relativeToDocsRoot}`.
- Resolved custom paths must remain inside the block's `outputDir`.
- `localePathLowercase` affects built-in paths; custom templates need `{llocale}` explicitly.
- Starlight defaults to lowercase locale paths; map route codes to BCP-47 bundle codes where needed.
- Flat output discards directories by default; use `flatPreserveRelativeDir: true` to avoid duplicate-basename collisions.

## Ownership and verification

1. Edit source-language content, config, and runtime/framework wiring, not generated translations.
2. Run `ai-i18n-tools sync` when a translation refresh is authorized.
3. Run the consumer project's existing site build command; inspect its scripts rather than guessing.
4. Check source and target routes, dropdown navigation, sidebar labels, visible attributes, asset URLs, and heading fragments. Load one target locale in the running site.
5. Check RTL layout, missing imports, locale casing, and deployment base paths.
6. Fix source/config and rerun sync instead of patching generated locale files.

See [assets and links](assets-and-links.md) for screenshots, link rewriting, and stable anchors.

## Published guides

- [Website setup](https://wsj-br.github.io/ai-i18n-tools/guide/add-i18n-to-website)
- [Framework integrations](https://wsj-br.github.io/ai-i18n-tools/guide/integrations/)
- [Output layouts and templates](https://wsj-br.github.io/ai-i18n-tools/guide/documents/output-layouts)
- [Configuration](https://wsj-br.github.io/ai-i18n-tools/reference/configuration)
