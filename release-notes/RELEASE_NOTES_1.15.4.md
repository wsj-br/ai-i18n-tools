# ai-i18n-tools 1.15.4 Release Notes

## Highlights

- **Leftover `{{` no longer swallows later markup:** Markdown scanners stop an unmatched `{{` at a nested opener, backtick, tag, or line, so a leftover brace cannot consume later code or interpolation. Source text that looks like a reserved marker, such as `{{URL_0}}` or `{{SE}}`, is isolated before masking and restored afterwards. Author interpolations keep their exact spelling.
- **Invented glossary placeholders fail document translation:** `translate-docs` rejects glossary `{{…}}` wrappers that a model invented with spaces, accents, or non-Latin letters, such as `{{Configuración}}`, `{{Résumé quotidien}}`, or `{{संस्करण}}`. Those results fail quality checks, retry the next model, and are not reused from the segment cache. Source-owned forms such as `{{count}}`, `'{{.Config.Image}}'`, and JSX `style={{…}}` object literals stay allowed.
- **Literal doubled braces no longer fail document translation:** `translate-docs` no longer treats unpaired `{{` and `}}` across restored markup as an invented placeholder. A sentence that documents those literal braces can translate the surrounding words without failing quality checks.
- **Placeholder checks cover more translation paths:** HTML, JSON, SVG, and catalog translations run the same placeholder checks on batch, retry, and cache hits. In UI strings, a stray `{{` no longer swallows a later `{{name}}`, and malformed doubled braces are not treated as Python `{name}` fields.
- **`--check-cache` re-validates without `--force`:** File tracking re-opens for every locale so cached segments can be checked again. Valid cache rows are still reused.
- **The dashboard title names the project folder:** The header and browser tab title append the project folder after `ai-i18n-tools - Translation Dashboard`, so several open dashboards stay distinguishable. A visible gap sits between the title and the project-folder dash.

## Why this release matters

Version 1.15.4 keeps document and UI translations from losing interpolation or shipping invented placeholder wrappers, lets pages that mention literal doubled braces finish translating, and lets `--check-cache` re-validate cached segments without a full `--force` run. Each Translation Dashboard window is also labelled with the project folder it is serving.

---

For the full list of changes, see [`dev/CHANGELOG.md`](https://github.com/wsj-br/ai-i18n-tools/blob/main/dev/CHANGELOG.md) (`## [1.15.4] - 2026-12-20`).

---

## Documentation

- [Documentation](https://wsj-br.github.io/ai-i18n-tools/) — guides, integrations, and reference
- [Coding-agent skill](https://wsj-br.github.io/ai-i18n-tools/guide/coding-agent-skill.html) — install the consumer skill and workflow slash commands
- [AI Agent Context](https://github.com/wsj-br/ai-i18n-tools/blob/main/docs/ai-i18n-tools-context.md) — concise prompt / `AGENTS.md` entrypoint for consumer projects

---

## License

MIT © [Waldemar Scudeller Jr.](https://github.com/wsj-br/ai-i18n-tools)
