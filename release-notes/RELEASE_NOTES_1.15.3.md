# ai-i18n-tools 1.15.3 Release Notes

## Highlights

- **OpenRouter lists only models a provider is serving:** `list-models`, `suggest-models`, the dashboard Models tab, and the pre-translation filter omit an id that `GET /models` still returns when no provider is serving it. `check-models` and `doctor` still fail that id. A successful serving-provider check is reused for six hours; `--refresh` checks those ids again.
- **Variant model ids keep the base model's quality scores:** OpenRouter `:batch`, `:free`, and `:tee` ids, and GPT-5.6 and GPT-6 `-pro` ids, use the base model's ChrF and Arena scores. Price stays the variant's own rate. `list-models` and `check-models` now print the quality index, show `—` when a model is unranked or has neither score, and print `n.a.` for OpenRouter's unpublished `-1` price.
- **`suggest-models` can cap output price:** `--max-output` keeps models whose output price per 1M tokens is at most that many USD. The Models tab has the same filter.
- **Coverage percentages stay at or below 100%:** UI model×locale statistics use the full catalog (plain entries plus plural groups). Plain coverage omits `sourceLocale`; plural completeness still includes it because source-locale plural forms are generated.
- **The dashboard Models tab waits for suggestions:** A loading indicator pauses model controls until suggestions are ready. After a load error you can retry, and actions stay disabled on stale results. `dashboard` exits before starting the server when the active provider needs a missing API key.
- **`doctor --fix-gitignore` keeps `cache.db`:** A `cacheDir` or `cacheDir/` ignore line is rewritten to `cacheDir/*`, so `!cacheDir/cache.db` can keep the database.
- **Counted CLI and dashboard messages use locale plurals:** Lines such as cleanup rows pick the CLDR plural form for the active UI locale. A line that counts two nouns is split into one message per noun.

## Why this release matters

Version 1.15.3 ranks and lists translation models more accurately: OpenRouter ids without a serving provider drop out of suggestions, variant ids inherit the base model's quality scores, and unpublished prices no longer print as a huge negative rate. Coverage statistics, the Models tab, and `doctor --fix-gitignore` also match how catalogs and cache files actually work.

---

For the full list of changes, see [`dev/CHANGELOG.md`](https://github.com/wsj-br/ai-i18n-tools/blob/main/dev/CHANGELOG.md) (`## [1.15.3] - 2026-12-19`).

---

## Documentation

- [Documentation](https://wsj-br.github.io/ai-i18n-tools/) — guides, integrations, and reference
- [Coding-agent skill](https://wsj-br.github.io/ai-i18n-tools/guide/coding-agent-skill.html) — install the consumer skill and workflow slash commands
- [AI Agent Context](https://github.com/wsj-br/ai-i18n-tools/blob/main/docs/ai-i18n-tools-context.md) — concise prompt / `AGENTS.md` entrypoint for consumer projects

---

## License

MIT © [Waldemar Scudeller Jr.](https://github.com/wsj-br/ai-i18n-tools)
