<a id="glossary"></a>
# Glossary

The glossary ensures consistent product terminology across translations. Users can define a term's translation in one or multiple languages, allowing the AI model to use this predefined translation instead of choosing one itself. It can also be used to keep certain terms, such as product names, unchanged during translation into other languages.


Two kinds of guidance are sent to the model:

- **Term rows** in `glossary.userGlossary` (and, for documentation, JSON, and SVG, existing UI translations from each `ui` block with `uiGlossary` left on). A row is included only when that source term appears in the text being translated.
- **Project context files** in `glossary.contextFiles`. The full brief is injected into every UI, docs, JSON, SVG, and proofread prompt. That section is [below](#project-context-files).

<a id="how-the-glossary-works"></a>
## How the glossary works

<a id="where-terms-come-from"></a>
### Where terms come from

| Source | Config | Used by |
| --- | --- | --- |
| UI catalogs | `ui[].uiGlossary` (boolean, default `true`) — that block's `stringsJson` | `translate-docs`, `translate-json`, `translate-svg` |
| User CSV | `glossary.userGlossary` | `translate-ui`, `proofread-ui`, `translate-docs`, `translate-json`, `translate-svg` |

`init` points `glossary.userGlossary` at `glossary-user.csv` and does not create that file. Run `glossary-generate` when it is missing, and put domain terms in it before the first `translate-ui`. A second translation of an unchanged string can come back worded differently. The glossary is what makes the two runs agree.

A block with `uiGlossary: true` reuses translations already stored in its `strings.json` as hints, so documentation, JSON, and SVG stay aligned with the UI. `translate-ui` and `proofread-ui` do not read those catalogs — they only take hints from the user CSV, so a bad UI translation is not fed back in as the preferred term. Set `uiGlossary` to `false` on a block that should not steer other pipelines. When several blocks share a source term, the earlier block fills a locale and later blocks add only locales that are still missing. The user CSV wins over every UI catalog. A row whose `locale` is a specific code replaces both the `*` row and the UI-catalog translation for that locale. A `locale` of `*` applies the same translation to every target locale that does not already have one from a UI catalog.

Compact UI-label abbreviations (a trailing dot such as `Alm.`, or a short single-token compression such as `Size` → `Tam`) stay available for UI translation. Document prompts skip them, so they do not push models toward invented <code v-pre>{{…}}</code> tokens in markdown or MDX.

A multi-word prefix shared by two or more catalog keys is added as its own term when that prefix is not already a key. For each locale, the translation is the shared start of those catalog translations, cut on a word boundary, and only when that shared start is at least four characters. `Cursor Models run out` and `Cursor Models at renewal` can yield `Cursor Models` when both German strings start with `Cursor-Modelle`. A user CSV row for the same source replaces that seeded translation.

<a id="when-a-term-is-sent"></a>
### When a term is sent

Matching is case-insensitive and stops at a word boundary (whitespace or punctuation). Longer terms are preferred, and overlapping matches are dropped. When a term matches the current batch, the prompt receives a hint like `"dashboard" → "Tableau"`. If that row has a **Context** note, the note is appended for that match only.

**Context** is source-language usage guidance (what the term means, or how to use it). It is not a translation. Changing a **Context** note, or any `glossary.contextFiles` content, refreshes cached translations for the affected locale on the next run — you do not need `--force`. Changing only the preferred **Translation** on a row that is not **Force** keeps the existing cache until you pass `--force` or `--force-update`. A **Force** row (new, edited, or cleared) misses the cache only for segments whose source contains that term, and only when the stored text does not already include the forced translation. Leave **Context** empty on that row for this narrow refresh; a Context note still refreshes the whole locale. Rows you edited in the dashboard stay as `user-edited`.

Document prompts preface matching glossary hints with a required-wording note: cited UI labels must use the catalog translation, and the English label must not remain. A cited label is a whole bold span, a heading that is the label, markdown link text that is the label, inline code, or a line that is only that label. The prompt tells the model to keep the catalog wording and the surrounding markup, and to change only punctuation around the label. Title case inside a sentence is ordinary prose, so the translation may inflect (Hindi `Cursor account` may become `कर्सर खाते` rather than the dictionary form `कर्सर खाता`). That prose rule does not apply to cited labels. Locales that require a native script, such as Hindi, also tell the model to write user-visible UI labels in that script; Latin stays allowed for placeholders, code, URLs, file names, and glossary brand names.

Markdown translation checks a UI label of two to five words when the source cites it as the whole bold or inline-code span, as a heading that is the label, or on a line that is only that label. A longer bold phrase that contains the term is a hint, so `**Ask for target language**` does not require the catalog form of `Target language`. A longer heading that contains the term warns only when the English phrase is still in the translated heading; a paraphrase of that heading is a hint. A duration sample such as `1 day` that is the whole inline-code table cell stays a hint. Single-word hints may still be inflected. A user-CSV hint that is not also a UI label stays a hint. The check ignores capitalization and looks for the catalog wording as a substring, so an inflected form can still miss. German targets also accept the uppercase catalog spelling (`Größe` as `GRÖSSE`). Inline code is restored verbatim, so a real UI label left in English inside backticks usually needs a source markup change, not another model retry. It tries the remaining configured models until one keeps the catalog wording or the model list runs out, and it does not split the segment for a label miss. Each locked-label retry names the missing English label and the required catalog translation. Glossary-review retranslate does the same when the cached text still misses the label. If those attempts miss only that check, the run keeps the attempt with the fewest misses, writes the document, and caches the segment with a glossary-label warning. The exit code stays 0 when the only problem is that warning.

At the end of `translate-docs` or `sync` with docs enabled, the CLI prints one project-wide glossary-review warning even when every file was skipped, for example `114 open segments (1 new this run) · 3 decisions need review`. On `sync`, that warning is part of the overall summary after every pipeline has finished. Open segments and missing labels are counted separately. The current report is `glossary-review-current.md` under `cacheDir`. Timestamped `glossary-review-*.md` snapshots stay available on demand. Review the backlog with `glossary-review report` (`--json` for agents) or the dashboard **Glossary Review** tab. If you cannot read every target language, run `glossary-review check` or use **Ask a model to review** on that tab. The configured model classifies each open warning as a false positive, a true positive, or unsure, writes `glossary-review-llm.md` under `cacheDir`, and prints a summary table. Pass `--model <id>` to review with one model, the same choice as the dashboard model menu. Open that Markdown report for the source text, translations, and reasons. `glossary-review check` acknowledges model-confirmed false positives automatically, so you only intervene on true positives and unsure cases. `--no-apply-acks` leaves the false positives open. `--apply-fixes` saves a suggested correction only when it passes the usual validation. Unsure cases stay open. The dashboard **Ask a model to review** action still shows the verdicts as advice until you acknowledge them. The check calls the model and can incur cost.

An acknowledgement silences one false positive for the exact document, locale, source, chosen translation, and expected term. A correction stores approved wording for one segment and is applied before cache or model selection, including `--force` and a fresh checkout. Neither action creates a `glossary.labelCheckSkips` rule. A passing check resolves automatically. Leave uncertain cases open.

`glossary.labelCheckSkips` remains a term, locale, and optional file-glob waiver. Each entry names the English `term`, the `locales` to skip (`*` means every locale), and optional `files` globs. The term remains a prompt hint. `--recheck-glossary-warnings` translates flagged segments again and clears the flag when the check now passes. `--force` re-translates them with every other segment, then reapplies any saved correction. Cached markdown is rechecked when the file is processed (`--force-update`); a file that file tracking skips is left as it is until a **Force** term in that file is missing from the output, a saved review decision needs an output refresh, or `--recheck-glossary-warnings` opens a file that has a flagged segment. A catalog translation that differs from the source is required wherever that label is cited, including a translated product name. Keep the source spelling with a **Force** row whose translation equals the source only when that term does not occur in a heading id, filename, URL, fenced sample, or as an ordinary word. Otherwise use an unforced row and a **Context** note; the note does not guarantee the wording.

Saved decisions live in `glossary-review.json` beside the project config. Commit that file when the team should share acknowledgements and corrections. A source edit, removal, or move stops the old decision from applying; attach it only after reviewing the current segment. Changing a relevant glossary term suspends the matching correction, keeps the old wording for review, and uses the new term on the next translation. `glossary-review audit` scans the current sources. `glossary-review prune` previews unused decisions and deletes them only with `--yes` after a complete scan.

<a id="force"></a>
### Force

When **Force** is `true`, `yes`, or `1`, the source term is taken out of the raw segment before the model sees it and the preferred translation is written back afterward. That replacement runs before fenced code, heading ids, HTML, URLs, image paths, and inline code are masked, so the mask keeps the rewritten span. `homepage-summary.png` becomes `Homepage-summary.png`. The wording is exact, not a suggestion. The same longest-match rule applies.

A match needs whitespace or punctuation on both sides. `-` and `#` qualify, so a term matches inside slugs and filenames. Matching ignores case, so forcing Homepage also rewrites "the docs homepage". A letter on either side does not match (`gethomepage.dev`).

Do not force a term that occurs in a heading id, filename, URL, fenced sample, or as an ordinary word. Use an unforced row plus a **Context** note, and state that the note does not guarantee the wording. A single-word hint may still be inflected. Leave **Force** empty (or `false`) when the model should prefer the translation but may still inflect it. On a **Force** row, leave **Context** empty for a narrow refresh. A **Context** note refreshes every cached segment in that locale.

<a id="generate-a-glossary"></a>
## Generate a glossary

`glossary-generate` writes an empty CSV with the standard header. It uses `glossary.userGlossary` from config, or `glossary-user.csv` when that key is unset. It refuses to overwrite a file that already exists (exit **1**).

```bash
ai-i18n-tools glossary-generate
# or: ai-i18n-tools glossary-generate -o i18n/glossary.csv
```

Point config at the file:

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv"
  }
}
```

You can also create the CSV glossary file directly from the dashboard. The first **Add** action on the [Glossary](/guide/translation-dashboard/glossary) tab will create the file if `glossary.userGlossary` is specified and the file does not already exist. When `glossary.autoAddUserEditedToGlossary` is `true` (the default), correcting a UI string in the dashboard can add that change to the CSV during the next `translate-ui` run. The dashboard also serves as an editor for the CSV glossary, allowing you to add, edit, or filter rows within the UI.


<a id="csv-columns"></a>
## CSV columns

Header row:

```text
Original language string,locale,Translation,Force,Context
```

`en` or `English` is accepted instead of `Original language string`. `Notes` is accepted instead of `Context`. To add **Force** or **Context** to an existing file, add those columns to the header first. A longer row is rejected.

| Column | Meaning |
| --- | --- |
| **Original language string** | Source term or phrase, in the source locale |
| **locale** | Target locale code, or `*` for every target |
| **Translation** | Preferred translation |
| **Force** | `true`, `yes`, or `1` to require this wording; otherwise a hint |
| **Context** | Optional source-language explanation. Sent only when this term matches |

<a id="examples"></a>
## Examples

One product term for every locale, a forced German label, and a French row that explains a word the model might take literally:

```csv
"Original language string","locale","Translation","Force","Context"
"dashboard","*","Tableau","false","The analytics home, not a vehicle panel"
"Save","de","Speichern","true",""
"workspace","fr","espace de travail","false","A user's project container, not an office"
```

Combined with a project brief:

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"],
    "contextMaxChars": 12000
  }
}
```

Field reference: [`glossary` in Configuration](/reference/configuration#glossary). Command reference: [`glossary-generate`](/reference/cli-commands/tools#glossary-generate) and [`glossary-review`](/reference/cli-commands/tools#glossary-review).

<a id="project-context-files"></a>
## Project context files

`glossary.contextFiles` is for product-level guidance that does not belong in a single CSV row: what the product is, who it is for, tone, and terms that are easy to mistranslate. Point config at one or more cwd-relative `.md` / `.txt` files; they are concatenated in listed order and injected into every UI, docs, JSON, SVG, and proofread prompt.

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"]
  }
}
```

Write the brief in the **source locale**, keep it well under `glossary.contextMaxChars` (default `12000`), and store it outside `docs[].contentPaths` unless you also want that file translated. See [`glossary` in Configuration](/reference/configuration#glossary).

<a id="generate-a-context-file-with-an-ai-agent"></a>
### Generate a context file with an AI agent

Ask an agent (Cursor, Claude Code, Copilot, and similar) to read the repo and write the brief. Paste a prompt like this:

```text
Create a translation-context Markdown file for this repository at i18n/product-context.md.

This file is injected verbatim into every ai-i18n-tools translation prompt (UI strings, docs, JSON, SVG, proofread). It must stay in the source language of the project (do not translate it). Translators already receive a glossary of preferred term mappings; this file should explain meaning, audience, and register — not duplicate every glossary row.

Requirements:
- Concise: aim for 1–4 KB, hard limit 8000 characters. No full manuals, README dumps, or changelog history.
- Source-language only. Short headings, bullet lists, and a few example sentences are enough.
- No secrets, API keys, credentials, personal data, internal URLs, or unpublished commercial figures.
- Do not invent product facts. If something is unclear, omit it or mark it as unknown.
- Do not put this file under a path that is also listed in docs[].contentPaths.

Cover, in this order:
1. Product in one paragraph: what it is, who uses it, and the default tone (formal / informal / technical).
2. Domain and disambiguation: terms that look ordinary in English but have a product-specific meaning (for example “dashboard” as an analytics home, not a vehicle panel).
3. Features or areas that change register (billing vs. onboarding vs. admin).
4. Things translators must preserve exactly: brand names, CLI flags, config keys, code identifiers, placeholder tokens.
5. Locale notes only when they affect meaning for every target (for example “use formal you”). Do not list per-locale translations here.

Write only the Markdown file. Afterward, remind me to add it to glossary.contextFiles in ai-i18n-tools.config.json if it is not already listed.
```

Review the file before the next `sync` / `translate-*` run. Changing the file invalidates cached translations for each locale on that run, so keep the brief stable once quality is good.
