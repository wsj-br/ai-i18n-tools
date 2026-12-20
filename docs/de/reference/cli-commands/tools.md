<a id="cli--dashboard--glossary"></a>
# CLI — Dashboard & Glossar

<a id="dashboard"></a>
### `dashboard`

**Synopsis:** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

Starten Sie das Translation Dashboard (lokale Web-UI für Cache-Segmente, `strings.json`, Glossar, Fehler, Statistiken, Nutzung und Modellvorschläge). Standard-Port **8675** (versucht bei Nichtverfügbarkeit den nächsten Port). Mit `--no-open` wird der Standard-Browser nicht automatisch geöffnet. `dash` ist ein gleichwertiger Alias. Der veraltete Alias `editor` funktioniert weiterhin, gibt jedoch eine Warnung aus. Die Kopfzeile des Dashboards und der Titel des Browser-Tabs hängen den Projektordner an den Namen des Dashboards an.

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
