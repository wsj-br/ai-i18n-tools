# ai-i18n-tools 1.15.2 Release Notes

## Highlights

- **Consumer skills match the pipelines they run:** Workflow commands link to their shared references. .NET JSON and RESX setup are separate. Dotenv and installation guidance is corrected, and translation and verification stay scoped to the pipeline in use.
- **Intlayer migration waits on unsupported leaves:** The `migrate-intlayer` skill and generated checklist require those leaves to be resolved before dictionary cleanup. App initialization is preserved, and the manifest is still written when nothing needs translation.
- **`doctor` treats env-file reads as warnings:** A variable read from `.env` or `.env.local` shows up as a warning in the summary. The command exits 0 when there is no error, including when a check only warns. `--strict` exits 1 for a warning and 2 for an error.
- **`css-what` and `websocket-driver` advisories are closed:** Overrides pin `css-what` to `^8.1.0` and `websocket-driver` to `^0.8.3`. `pnpm audit` is clean.

## Why this release matters

Version 1.15.2 corrects the consumer skills and the Intlayer migration checklist so agents follow the pipeline they are running and resolve unsupported leaves before dictionary cleanup. `doctor` now reports variables read from a config-local env file as warnings, and dependency overrides close the `css-what` and `websocket-driver` advisories.

---

For the full list of changes, see [`dev/CHANGELOG.md`](https://github.com/wsj-br/ai-i18n-tools/blob/main/dev/CHANGELOG.md) (`## [1.15.2] - 2026-12-12`).

---

## Documentation

- [Documentation](https://wsj-br.github.io/ai-i18n-tools/) — guides, integrations, and reference
- [Coding-agent skill](https://wsj-br.github.io/ai-i18n-tools/guide/coding-agent-skill.html) — install the consumer skill and workflow slash commands
- [AI Agent Context](https://github.com/wsj-br/ai-i18n-tools/blob/main/docs/ai-i18n-tools-context.md) — concise prompt / `AGENTS.md` entrypoint for consumer projects

---

## License

MIT © [Waldemar Scudeller Jr.](https://github.com/wsj-br/ai-i18n-tools)
