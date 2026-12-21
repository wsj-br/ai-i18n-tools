<a id="cli--dashboard--glossary"></a>
# CLI — Dashboard & Glossar

<a id="dashboard"></a>
### `dashboard`

**Synopsis:** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

Starten Sie das Translation Dashboard (lokale Web-UI für Cache-Segmente, `strings.json`, Glossar, Glossar-Überprüfung, Fehler, Statistiken, Nutzung und Modellvorschläge). Standard-Port **8675** (versucht bei Nichtverfügbarkeit den nächsten Port). Mit `--no-open` wird der Standardbrowser nicht automatisch geöffnet. `dash` ist ein äquivalenter Alias. Der veraltete Alias `editor` funktioniert weiterhin, gibt jedoch eine Warnung aus. Die Kopfzeile des Dashboards und der Titel des Browser-Tabs hängen den Projektordner an den Namen des Dashboards an.

Wenn der aktive Provider einen API-Schlüssel erfordert und dieser fehlt, gibt der Befehl den Namen der erforderlichen Umgebungsvariable aus und beendet den Vorgang mit dem Status **1**, bevor der Server gestartet wird. Provider, die keinen Schlüssel erfordern, wie z. B. Ollama, können ohne einen solchen gestartet werden.

**Wichtige Optionen:** `-p` / `--port`, `--no-open`

**Siehe auch:** [Übersetzungs-Dashboard](/de/guide/translation-dashboard/)

---

<a id="glossary-generate"></a>
### `glossary-generate`

**Synopsis:** `ai-i18n-tools glossary-generate [-o <path>]`

Schreibt eine leere `glossary-user.csv`-Vorlage. Verweigert das Überschreiben einer bestehenden Datei (Exit-Code **1**).

**Wichtige Optionen:** `-o` / `--output`

`-o`: Überschreibt den Ausgabepfad (Standard: `glossary.userGlossary` aus der Konfiguration oder `glossary-user.csv`).

**Siehe auch:** [Glossar](/de/guide/glossary), [Dashboard-Glossar](/de/guide/translation-dashboard/glossary)

---

<a id="glossary-review"></a>
### `glossary-review`

**Kurzfassung:** `ai-i18n-tools glossary-review <report|check|ack|fix|undo|attach|audit|prune>`

Überprüfen und verwalten Sie gesperrte UI-label-Warnungen. `report`, `ack`, `fix`, `undo`, `attach`, `audit` und `prune` rufen kein Modell auf. `report` schreibt `glossary-review-current.md` unter `cacheDir` und gibt standardmäßig Markdown aus. `--json` gibt denselben Snapshot für Agents aus. `--locale`, `--path` und `--status` filtern den Bericht. `--snapshot` schreibt zusätzlich eine Markdown-Datei mit Zeitstempel. `--dry-run` gibt Daten aus, ohne Berichte oder Entscheidungen zu schreiben.

`check` weist das konfigurierte Modell an, jede offene Warnung als False Positive, True Positive oder unsicher zu klassifizieren. Es schreibt `glossary-review-llm.md` unter `cacheDir` und gibt eine Zusammenfassungstabelle aus. Öffnen Sie diesen Markdown-Bericht für Quelltext, Übersetzungen, Gründe und Korrekturvorschläge. `--locale` und `--path` schränken die Prüfung ein. `--model` führt die Überprüfung nur mit diesem Modell durch, entsprechend dem Menü „Glossary Review model“ im Dashboard. Ohne `--model` verwendet die Prüfung die konfigurierte `translationModels`-Fallback-Kette. `--dry-run` zählt die offenen Warnungen, ohne ein Modell aufzurufen. `--json` gibt die Ergebnisse aus. `check` bestätigt vom Modell erkannte False Positives automatisch. `--no-apply-acks` lässt diese False Positives offen. `--apply-fixes` speichert einen Korrekturvorschlag nur dann, wenn er die übliche Validierung besteht. True Positives und unsichere Fälle bleiben offen. Der Aufruf kann Kosten verursachen.

`ack <ids...>` bestätigt offene Probleme. `fix <id> --text <translation>` speichert eine validierte Korrektur für ein Segment. `undo <ids...>` entfernt gespeicherte Entscheidungen. `attach <id> --path <path> --source-hash <hash>` fügt einem überprüften Quellsegment eine gespeicherte Entscheidung hinzu. `audit` scannt aktuelle Quellen. `prune` zeigt eine Vorschau ungenutzter Entscheidungen an und löscht diese nur mit `--yes` nach einem vollständigen Scan.

`--revision` lehnt ein veraltetes `glossary-review.json` ab. `--dry-run` validiert eine Entscheidung, ohne sie zu schreiben. `--recheck-glossary-warnings` bleibt ein Übersetzungs-Flag und kann das Modell aufrufen.

**Siehe auch:** [Glossary](/de/guide/glossary), [Glossary Review](/de/guide/translation-dashboard/glossary-review)
