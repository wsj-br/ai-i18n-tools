<a id="cli--workflows--reporting"></a>
# CLI — Workflows & reporting

<a id="sync"></a>
### `sync`

**Synopsis:** `ai-i18n-tools sync [options]`

Extract (if enabled), then UI translation, then `translate-svg` when `features.translateSVG` and `config.svg` are set, then documentation translation, then `translate-json` when `features.translateJson` and `json[]` are set — unless skipped with `--no-ui`, `--no-svg`, `--no-docs`, or `--no-json`.

**Key options:** `-l`, `-p` / `-f`, `--dry-run`, `-j`, `-b`, `--force`, `--force-update`, `--check-cache`, `--recheck-glossary-warnings`, `--no-ui`, `--no-svg`, `--no-docs`, `--no-json`, `--progress`

At the start of the run, `sync` prints one header that names the command, enabled pipelines, and dry-run mode, then one shared provider, model, glossary, and concurrency block. Each phase has one stable name, including extraction, UI source plurals, each docs and JSON block, and SVG. On a TTY, `--progress=auto` (the default) keeps a short live region for the current phase: a braille spinner at the start of the phase line, then a bounded set of in-flight file or locale rows, with filename, status, and counts kept visible at narrow widths. When a phase finishes, that region collapses to one durable result such as `Done  Docs: Website — 18 processed, 702 up to date · 00:07`. Up-to-date work counts as checked, retries do not advance the total, and a dry run is reported as a preview. At the end of the run, `sync` prints one overall summary table: one column per pipeline, a **Total** column, and any glossary-review or other run warnings under the table. Per-pipeline completion summaries are omitted during `sync`; `translate-ui`, `translate-docs`, `translate-svg`, and `translate-json` keep their own summaries. `--progress=plain` keeps the full line-by-line log used by CI, pipes, and `--write-logs`. `--force` clears the docs, JSON, and SVG segment cache and file tracking. It is not forwarded to UI translation; use `translate-ui --force` or `sync-ui --force` to retranslate `strings.json`. `--force-update` applies to docs, JSON, and SVG (not UI). `--no-ui`, `--no-svg`, `--no-docs`, and `--no-json` skip that step for one run. `--file` limits which files are translated and still rewrites flat sibling links using every markdown file in the docs block. `--check-cache` is forwarded to docs, JSON, and SVG: it re-validates cached segments for every locale even when file tracking would skip. Docs phase also forwards `--emphasis-placeholders` (same meaning as `translate-docs`). Global `--debug-failed` writes `FAILED-TRANSLATION` logs under `cacheDir` for each discarded model attempt (including SVG/docs script fallbacks), not only when every model in the chain fails. `--prompt-format` is not a `sync` flag; docs and JSON steps use the built-in default (`json-array`).

---

<a id="status"></a>
### `status`

**Synopsis:** `ai-i18n-tools status [--max-columns <n>]`

When `features.translateUIStrings` is on, prints UI coverage per locale (`Translated` / `Missing` / `Placeholder issues` / `Total`). `Placeholder issues` counts rows whose stored translation renames, drops, invents, or retargets a placeholder. Then prints markdown translation status per file × locale (no `--locale` filter; locales come from config). When `features.translateJson` is on and `json[]` is configured, also prints JSON bundle status per block. Large locale lists are split into repeated tables of up to `n` locale columns (default **9**) so lines stay narrow in the terminal.

**Key options:** `--max-columns`

---

<a id="statistics"></a>
### `statistics`

**Synopsis:** `ai-i18n-tools statistics [--max-columns <n>]`

Print documentation cache and `strings.json` statistics (same aggregates as Translation Dashboard → Statistics). `--max-columns`: max locale columns per model × locale table (default **6**).

**Key options:** `--max-columns`

**See also:** [Dashboard statistics](/guide/translation-dashboard/statistics)

---

<a id="usage"></a>
### `usage`

**Synopsis:** `ai-i18n-tools usage [--since <when>] [--provider <name>] [--model <id>] [--operation <name>] [-l <code>] [--outcome accepted|discarded] [--clear] [--older-than <when>] [--dry-run]`

Print recorded model API-call statistics (calls, tokens, and a single USD cost). Cost is the provider's `usage.cost` when present (including `0`), otherwise `providers.<name>.modelPricing` for that model, otherwise the provider-wide `providers.<name>.pricing` default, otherwise the models.dev input and output list price for that model id. A reported cost and an explicit config rate are never replaced. Unknown cost stays `—`, never `$0.00`. New calls store the amount; older rows that have tokens and no stored cost are estimated when the report runs. Same aggregates as Translation Dashboard → Usage & costs. Detail rows older than seven UTC calendar days are rolled into monthly `api_totals`; reports combine both tables. `--since` accepts `YYYY-MM-DD`, a duration (`30m`, `1h`, `6h`, `12h`, `24h`, `7d`, `30d`), or a calendar-month window (`1mo`, `2mo`, `3mo`). `--clear` deletes detail rows and monthly totals (`--older-than` is `1mo`, `2mo`, `3mo`, `6mo`, `1y`, or `all`; `--dry-run` reports the count without deleting).

**Key options:** `--since`, `--provider`, `--model`, `--operation`, `-l` / `--locale`, `--outcome`, `--clear`, `--older-than`, `--dry-run`

**See also:** [Dashboard usage & costs](/guide/translation-dashboard/usage)
