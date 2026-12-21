<a id="cli--documents"></a>
# CLI — Documents

<a id="translate-docs"></a>
### `translate-docs`

**Synopsis:** `ai-i18n-tools translate-docs [options]`

Translate markdown, MDX, `.astro`, optional Docusaurus catalog JSON (`docusaurusCatalogDir`), optional Nextra `_meta.ts`/dictionary `.ts`, and optional VitePress theme catalog for each `docs` block.

**Key options:** `-l`, `-j`, `-b`, `--prompt-format`, `--force`, `--force-update`, `--check-cache`, `--recheck-glossary-warnings`, `-p` / `-f`, `--dry-run`

`-j`: max parallel locales; `-b`: max parallel batch API calls per file. `--prompt-format`: batch wire format (`xml` | `json-array` | `json-object`).

At the end of the run, `translate-docs` prints a project-wide glossary-review summary when any locked-label warning or saved decision still needs attention, including when every file was skipped. Those warnings appear in a final **Warnings** section, after an overall summary table when more than one `docs[]` block ran.

**See also:** [Cache behaviour and `translate-docs` flags](/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags), [Batch prompt format](/guide/documents/cli-options#batch-prompt-format), [`glossary-review`](tools#glossary-review)

---

<a id="write-heading-ids"></a>
### `write-heading-ids`

**Synopsis:** `ai-i18n-tools write-heading-ids [options]`

Requires at least one `docs[]` block. Collects `.md` / `.mdx` under each block's `contentPaths` (honours `.translate-ignore`). By default inserts an HTML anchor line `<a id="slug"></a>` immediately before each flat ATX `#` heading (skips headings inside fenced code blocks). Existing heading ids of any form (HTML anchor line, classic `{#id}` suffix, MDX `{/* #id */}` comment) are replaced with the selected style; the slug is always derived from the current heading text. When several HTML anchors are stacked above one heading, only the anchor for the current heading text is kept, and in-repo markdown links that pointed at a removed id are updated to the id that remains. An `<a id>` that is not directly above a heading is left in place. With `--slug-style mdx-comment`, writes a Docusaurus MDX comment suffix on the heading line instead (same github-style slug algorithm) and drops the preceding HTML-anchor block when present. `--remove` strips all of those heading-id forms and writes nothing in their place.

After updating source files, the command also walks each locale's existing translated markdown (same `docsOutput` path mapping as `translate-docs`). It copies the **source-locale** heading ids onto the matching ATX headings in document order — it never slugs the translated title — and moves a mid-heading `{#id}` / `{/* #id */}` (or stray HTML `<a id>`) back to the form Docusaurus / the chosen style expects. The source language is `sourceLocale` and can be any language. Missing translated files are skipped. `--remove` strips heading ids from those translated files as well, including misplaced mid-line tokens.

When a translated file's heading ids are repositioned or repaired, the matching cached translated segment (keyed by the source-segment hash) is updated too, if the source and the old and new translated content have the same number of segments. A count mismatch skips that file and locale. A later `sync --force-update` then reassembles the file from the updated cache row.

**Key options:** `-p` / `--path`, `-f` / `--file`, `--slug-style`, `--remove`, `--dry-run`

`--slug-style`: `github` (default; doctoc / anchor-markdown-header), `bitbucket`, `gitlab`, `pymdown`, `azure-devops`, `mdx-comment` (Docusaurus `{/* #… */}` suffix). With `pymdown`, optional `--pymdown-case`, `--pymdown-normalize`, `--pymdown-percent-encode` / `--no-pymdown-percent-encode`. `--remove` cannot be combined with `--pymdown-*`.

**See also:** [Anchor links](/guide/documents/anchor-links)

---

<a id="check-markdown"></a>
### `check-markdown`

**Synopsis:** `ai-i18n-tools check-markdown [options]`

Scans markdown/MDX under each `docs[]` block's `contentPaths` (same discovery as `translate-docs`, honours `.translate-ignore`): delimiter pairing, unclosed inline code, and `STRONG_OUTSIDE_LINK` when `**`/`__` wrap a `[text](url)` link.

Prints `relativePath:line: [ISSUE_CODE] message` lines to stderr; exits with code **1** if any issue is found. `--json`: JSON report on stdout. Writes `markdown_source_issues` in `cacheDir` unless `--no-cache`. `-v` adds source hashes to stderr lines.

**Key options:** `-p` / `--path`, `-f` / `--file`, `--json`, `--no-cache`

**See also:** [Markdown issues](/guide/translation-dashboard/markdown-issues)
