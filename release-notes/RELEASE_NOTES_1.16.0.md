# ai-i18n-tools 1.16.0 Release Notes

## Highlights

- **One header, live progress, and a single summary:** Translation commands print the provider, model, glossary, and concurrency once at the start. Each phase then reports state, activity, counts, and elapsed time. On a TTY, progress keeps one live line per in-flight file or UI locale and collapses a finished phase to a header. CI, pipes, `--progress=plain`, and `--write-logs` keep the full line-by-line transcript. The run ends with one indented summary table for every pipeline, including tokens, cost, elapsed time, and a Warnings section. `NO_COLOR`, `TERM=dumb`, and a non-TTY stream turn color off. Headings are short sentence case.
- **Checked work stays visible in the counts:** Docs, JSON, and SVG results include up-to-date targets and framework catalogs. An interrupted phase stays unfinished, and a dry run is reported as a preview. A rejected model attempt stays in the summary and leaves a finished docs phase successful. When a locked UI label is missing, that segment is retried on its own from the first configured model, and later Markdown or placeholder failures do not end the model chain early.
- **Glossary review for locked UI labels:** After documents are translated, the CLI prints one project-wide count of open locked-label segments, including files that were skipped. `glossary-review` can report, acknowledge, correct, undo, audit, and prune those warnings offline (`glossary-review.json`). The dashboard Glossary Review tab shows the same snapshot: filter the list, ask a model to classify a warning and accept its suggested wording (`--model` selects that model; verdicts go to `glossary-review-llm.md`), retranslate one segment, delete a cached translation so the next sync asks again, or open that row on the Documentation tab. The review list appears as soon as the snapshot is ready; the model menu fills in from the serving-provider cache afterward. A cited UI label of two to five words must use the glossary catalog wording, in the target script when the locale uses one. The segment is still written, and the exit code stays 0.
- **Label checks follow the citation:** A longer heading warns only when the English phrase remains in the translation. A whole-cell duration such as `1 day` stays a hint. German accepts the uppercase catalog spelling. A label wrapped only in backticks is a source-markup miss. The `STRONG_OUTSIDE_LINK` warning asks for `[**text**](url)`.
- **Static shell completion:** `completions <shell>` prints a Tab script for bash, zsh, fish, tcsh, ksh93, or PowerShell. `completions install` writes the user file, and `completions refresh` (plus the first command after a version change) updates a script that is already installed. Completion does not launch the CLI. The shell-completions pages highlight `tcsh` and `ksh` as bash, so the docs build stays quiet about those languages.
- **A notice when a newer release exists:** After a command finishes in a terminal, the CLI prints on stderr when a newer GitHub release is available and suggests `ai-i18n-tools upgrade`. The latest release is cached for one day. `AI_I18N_NO_UPDATE_CHECK`, `NO_UPDATE_NOTIFIER`, or `CI` disables the check. `upgrade`, `doctor`, and `dashboard` skip it. The dashboard shows a notice beside Close and the installed version in the footer.
- **Dashboard toolbars match Glossary Review:** Documentation, UI strings, UI plurals, Glossary, Failures, Markdown issues, Usage & costs, and Models use labeled card toolbars. Filters have labels, and destructive actions sit under Actions or Maintenance. Opening the documentation cache no longer reloads the glossary once per row.

## Why this release matters

Version 1.16.0 makes a translation run easier to read and gives a way to clear locked UI-label warnings without retranslating the whole project. The terminal shows one header, live progress, and a single summary; the CLI and Translation Dashboard share a glossary-review list; shell completion and an update notice cover everyday use.

---

For the full list of changes, see [`dev/CHANGELOG.md`](https://github.com/wsj-br/ai-i18n-tools/blob/main/dev/CHANGELOG.md) (`## [1.16.0] - 2026-12-21`).

---

## Documentation

- [Documentation](https://wsj-br.github.io/ai-i18n-tools/) — guides, integrations, and reference
- [Coding-agent skill](https://wsj-br.github.io/ai-i18n-tools/guide/coding-agent-skill.html) — install the consumer skill and workflow slash commands
- [AI Agent Context](https://github.com/wsj-br/ai-i18n-tools/blob/main/docs/ai-i18n-tools-context.md) — concise prompt / `AGENTS.md` entrypoint for consumer projects

---

## License

MIT © [Waldemar Scudeller Jr.](https://github.com/wsj-br/ai-i18n-tools)
