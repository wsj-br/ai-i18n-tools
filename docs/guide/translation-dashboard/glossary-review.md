<a id="glossary-review"></a>
# Glossary Review

The **Glossary Review** tab reviews glossary-label warnings left by document translation. The tab badge shows the open-segment count.

During `translate-docs` or `sync`, a cited UI label of two to five words must appear in the translation as the glossary's catalog wording. A cited label is a whole bold or inline-code span, a heading that is the label, or a line that is only that label. The match is case-insensitive and looks for the catalog phrase as a substring. German also accepts the uppercase catalog spelling.

If every configured model still misses that wording, the segment is written and cached anyway, with a glossary-label warning. The exit code stays 0. Those open warnings are the backlog this tab reviews. The list covers the whole project, including files that the last translation run skipped.

Use this tab when a translation kept a glossary-label warning, when you need to silence a false positive, or when you want to save approved wording for one document segment.

<a id="views"></a>
## Views

| View | Shows |
| --- | --- |
| **Open** | Labels that still fail the current check |
| **Acknowledged** | False positives silenced for the exact document, locale, source, translation, and expected term |
| **Corrections** | Approved segment wording |
| **Needs review** | Decisions whose source, translation, or glossary terms changed, or whose document output is still stale |

The page groups **View**, **Filters**, **Model review**, **List actions**, and **Maintenance**. On a wide screen, **View** sits beside **Filters**, and **Model review** sits beside **List actions**. Choose a view to switch the list immediately. Filter further by locale, file, or term, then press **Apply**, **Enter**, or **Clear**. Each open item shows the source and current translation side by side. The help icon beside the page summary opens a wider modal with view and action tables.

<a id="actions"></a>
## Actions

- **Acknowledge** silences one missing label. A second missing label in the same segment stays open.
- **Edit a correction** opens a modal for the approved wording and stores it after structure, placeholder, script, forced-term, and remaining-label checks. The source text is shown in a read-only field.
- **Accept model suggestion** appears after **Ask a model to review** when that card includes a suggested correction. It saves the suggestion as the approved translation after the same validation checks.
- **Open in Documentation** switches to the **Documentation** tab with that row's source hash and locale already filtered.
- Each open card has a model menu and **Retranslate**. That action asks the selected model to translate the segment again and writes the result to the cache. The current document file stays until the next `translate-docs` or `sync`.
- **Delete translation** sits at the end of the card actions. It removes the cached translation for that source hash and locale, so the next `translate-docs` or `sync` can ask the model again. The current document file stays until that run. A saved glossary-review correction still applies until you undo it.
- **Ask a model to review** sits in **Model review** on the **Open** view. It sends the open warnings to the selected model and asks for a correction suggestion when a translation-only edit can restore the catalog wording. The menu lists models from the OpenRouter serving-provider cache that still have a provider, as `id ($blended/index)`, for example `google/gemma-4-31b-it ($0.25/95.4)`. Fresh checks are reused. Expired checks are refreshed. A model with no provider is left out. The default is the first `translationModels` entry. The page shows **Loading glossary review…** while it loads, and **Calling the model, please wait for the response…** while the check runs. Each card then shows a false-positive, true-positive, or unsure verdict, plus the suggested correction when the model returned one. The entry header also shows the model that produced the current translation. **Acknowledge model false positives** and **Apply suggested corrections** stay hidden until you accept those verdicts. The check writes `glossary-review-llm.md` under `cacheDir` and can incur cost.
- **Select all** checks every visible row. **Select false positives** appears after a model run and checks rows the model marked as false positives. **Acknowledge selected** silences the checked open warnings. **Undo selected** appears on the saved-decision views.
- **Undo** removes a saved decision. **Undo selected** removes the checked saved decisions.
- **Attach to current source** is required after a source edit or move. The dashboard does not match by line number.
- **Audit** and **Preview cleanup** sit in **Maintenance**. Audit scans the current sources and saved decisions, then shows the result and any findings under **Maintenance**. Preview cleanup lists unused decisions and deletes them only after confirmation and a complete scan. Hover those buttons, and **Undo selected**, for a short hint.

These actions write `glossary-review.json` beside the project config. They do not create `glossary.labelCheckSkips` rules. After a correction, run `translate-docs` or `sync` to refresh the document. A saved decision is not the same as a regenerated file.

The same snapshot is available from `ai-i18n-tools glossary-review report`. `ai-i18n-tools glossary-review check --model <id>` reviews with the same model choice as the dashboard menu. See [Glossary](/guide/glossary) and [`glossary-review`](/reference/cli-commands/tools#glossary-review).
