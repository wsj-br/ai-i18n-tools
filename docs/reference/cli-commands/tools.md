<a id="cli--dashboard--glossary"></a>
# CLI — Dashboard & glossary

<a id="dashboard"></a>
### `dashboard`

**Synopsis:** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

Launch the Translation Dashboard (local web UI for cache segments, `strings.json`, glossary, glossary review, failures, statistics, usage, and model suggestions). Default port **8675** (retries next port if unavailable). With `--no-open`, the default browser is not opened automatically. `dash` is an equivalent alias. The deprecated alias `editor` still works but prints a warning. The dashboard header and browser tab title append the project folder after the dashboard name.

If the active provider requires an API key and it is missing, the command prints the required environment variable name and exits with status **1** before starting the server. Providers that do not require a key, such as Ollama, can start without one.

**Key options:** `-p` / `--port`, `--no-open`

**See also:** [Translation Dashboard](/guide/translation-dashboard/)

---

<a id="glossary-generate"></a>
### `glossary-generate`

**Synopsis:** `ai-i18n-tools glossary-generate [-o <path>]`

Write an empty `glossary-user.csv` template. Refuses to overwrite an existing file (exit **1**).

**Key options:** `-o` / `--output`

`-o`: override the output path (default: `glossary.userGlossary` from config, or `glossary-user.csv`).

**See also:** [Glossary](/guide/glossary), [Dashboard glossary](/guide/translation-dashboard/glossary)

---

<a id="glossary-review"></a>
### `glossary-review`

**Synopsis:** `ai-i18n-tools glossary-review <report|check|ack|fix|undo|attach|audit|prune>`

Inspect and maintain locked UI-label warnings. `report`, `ack`, `fix`, `undo`, `attach`, `audit`, and `prune` do not call a model. `report` writes `glossary-review-current.md` under `cacheDir` and prints Markdown by default. `--json` prints the same snapshot for agents. `--locale`, `--path`, and `--status` filter the report. `--snapshot` also writes a timestamped Markdown file. `--dry-run` prints without writing reports or decisions.

`check` asks the configured model to classify each open warning as a false positive, a true positive, or unsure. It writes `glossary-review-llm.md` under `cacheDir` and prints a summary table. Open that Markdown report for source text, translations, reasons, and suggested corrections. `--locale` and `--path` limit the check. `--model` reviews with that model only, matching the dashboard Glossary Review model menu. Without `--model`, the check uses the configured `translationModels` fallback chain. `--dry-run` counts the open warnings without calling a model. `--json` prints the verdicts. `check` acknowledges model-confirmed false positives automatically. `--no-apply-acks` leaves those false positives open. `--apply-fixes` saves a suggested correction only when it passes the usual validation. True positives and unsure cases stay open. The call can incur cost.

`ack <ids...>` acknowledges open issues. `fix <id> --text <translation>` saves a validated correction for one segment. `undo <ids...>` removes saved decisions. `attach <id> --path <path> --source-hash <hash>` attaches a saved decision to a reviewed source segment. `audit` scans current sources. `prune` previews unused decisions and deletes them only with `--yes` after a complete scan.

`--revision` rejects a stale `glossary-review.json`. `--dry-run` validates a decision without writing it. `--recheck-glossary-warnings` remains a translation flag and can call the model.

**See also:** [Glossary](/guide/glossary), [Glossary Review](/guide/translation-dashboard/glossary-review)
