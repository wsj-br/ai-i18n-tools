# Intlayer → ai-i18n-tools migration example

A small Vite + React app that starts as an Intlayer-style project (`*.content.ts` + `useIntlayer`) so you can practice [`migrate-intlayer`](https://wsj-br.github.io/ai-i18n-tools/guide/migrating-from-intlayer).

`intlayer-pristine/` is a read-only reference. `src/` is the working copy the command rewrites. `pnpm reset` copies the pristine tree back over `src/` whenever you want to start over.

## Copy or clone

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
```

From a full [ai-i18n-tools](https://github.com/wsj-br/ai-i18n-tools) clone, run `pnpm install` and `pnpm run build` at the repository root first, then `cd examples/intlayer-migration`.

## What is in the demo

**Basic (auto-rewritten)**

- `Header.tsx` — `content.title.value` and `common.navigation.helpFor.value.replace('{pageName}', pageName)`
- `Dashboard.tsx` — nested `.value` reads

**Complex (manual review in the report)**

1. `DynamicLabel.tsx` — `content[statusKey].value`
2. `SpreadWidget.tsx` — `<StatusBadge {...content} />`
3. `MultiPlaceholderBanner.tsx` — chained `.replace().replace()`

Each `*.content.ts` dictionary is declared next to the component that uses it, as [Intlayer recommends](https://intlayer.org/doc/concept/content) (for example `src/components/Header.content.ts` for `useIntlayer("app-header")`). The shared `common` dictionary lives at the source root in `src/common.content.ts` because both `Header.tsx` and `Dashboard.tsx` use it.

The Intlayer runtime here is a local Vite alias (`src/shim/`) so the example stays small. Dictionary files still use `import { t, type Dictionary } from 'intlayer'` and components use `useIntlayer` from `react-intlayer`.

## Workflow

1. `pnpm reset` — restore `src/` from `intlayer-pristine/` and clear catalogs / the report / the cache.
2. `pnpm dev` — run the Intlayer app on [http://localhost:3091](http://localhost:3091) (locale switcher still uses Intlayer leaves).
3. `pnpm migrate:dry` — write `migrate-intlayer-report.md` without changing `src/`. Confirm basic files are listed as auto-rewrites and the three complex files as manual review.
4. `pnpm migrate:write` — seed `src/locales/strings.json` + `de.json` / `fr.json` / `es.json` / `pt-BR.json`, rewrite safe call sites, regenerate the report.
5. Hand `migrate-intlayer-report.md` to an AI coding agent (or work through the checklist yourself). Resolve manual sites and any unsupported dictionary leaves. Preserve behavior and translations, check for remaining consumers, and remove only confirmed unused files.
6. Follow **Runtime bootstrap** in the report. `loadLocale` only adds a flat bundle (and returns immediately for the source locale). The locale `<select>` handler must also call `i18n.changeLanguage(next)`, or the control moves and the strings stay on the previous language.
7. Run `pnpm i18n:extract` before `pnpm dev` to write `src/locales/ui-languages.json` (the bootstrap imports it even when no new copy was added). If translations are missing and authorized, run `pnpm i18n:translate-ui` (needs a provider API key). Do not edit `strings.json`, the flat locale files, or `ui-languages.json` by hand.
8. `pnpm dev` — confirm the same UI with the locale switcher using seeded / translated flat bundles.
9. `pnpm reset` to try again from scratch.

A committed `migrate-intlayer-report.md.sample` shows the report shape from a real `--write` run (regenerate it after `pnpm reset && pnpm migrate:write` if you change the fixtures).

## Config

See `ai-i18n-tools.config.json`: `sourceLocale` is `en`, targets are `de`, `fr`, `es`, `pt-BR`, catalog at `src/locales/strings.json`.
