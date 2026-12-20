# ai-i18n-tools 1.15.4 Release Notes

## Highlights

- **The dashboard title names the project folder:** The header and browser tab title append the project folder after `ai-i18n-tools - Translation Dashboard`, so several open dashboards stay distinguishable. A visible gap sits between the title and the project-folder dash.
- **Invented glossary placeholders fail document translation:** `translate-docs` rejects glossary `{{…}}` wrappers that a model invented with spaces, accents, or non-Latin letters, such as `{{Configuración}}`, `{{Résumé quotidien}}`, or `{{संस्करण}}`. Those results fail quality checks, retry the next model, and are not reused from the segment cache. Source-owned forms such as `{{count}}`, `'{{.Config.Image}}'`, and JSX `style={{…}}` object literals stay allowed.
- **Literal doubled braces no longer fail document translation:** `translate-docs` no longer treats unpaired `{{` and `}}` across restored markup as an invented placeholder. A sentence that documents those literal braces can translate the surrounding words without failing quality checks.

## Why this release matters

Version 1.15.4 keeps document translations from shipping invented placeholder wrappers that would break interpolation, lets pages that mention literal doubled braces finish translating, and labels each Translation Dashboard window with the project folder it is serving.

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
