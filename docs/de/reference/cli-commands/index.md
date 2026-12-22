<a id="cli-reference"></a>
# CLI-Referenz

Führen Sie `ai-i18n-tools <command> --help` für jede Flagge in einem Befehl aus. Die nachfolgenden Seiten fügen Kontext, Schlüsseloptionen und Links zu Themenleitfäden hinzu.

Die für den Benutzer bestimmte CLI-Ausgabe beginnt mit einem Ausführungs-Header für den Befehl, den Gültigkeitsbereich und den Dry-Run-Modus. Jede Phase meldet dann den Status, die Aktivität, aussagekräftige Zählwerte und die verstrichene Zeit, zum Beispiel `Up to date  Docs: README — 9 of 9 targets checked · 00:01` oder `Done  Docs: Website — 18 processed, 702 up to date · 00:07`. Erfolgsmeldungen verwenden ein dezentes Grün, Warnungen und Unterbrechungen ein Gelb und Fehler ein Rot; der Wortlaut vermittelt die Bedeutung auch ohne Farbe. Übersetzungsläufe behalten einen kompakten Live-Bereich auf einem TTY bei. Die Live-Phasenzeile beginnt mit einem Braille-Spinner, während diese Phase läuft, und ein vollständiges Klartext-Protokoll wird für CI, Pipes, `--progress=plain` und `--write-logs` beibehalten. Maschinenlesbare Payloads wie `--json`, Versionsausgaben und Vervollständigungsskripte bleiben unverändert.

<a id="command-overview"></a>
## Befehlsübersicht

<a id="getting-startedsetup"></a>
### [Erste Schritte](setup)

| Befehl | Zusammenfassung |
|---------|---------|
| [`version`](setup#version) | Druckt die CLI-Version und den Build-Timestamp. |
| [`upgrade`](setup#upgrade) | Aktualisiert die laufende Installation auf die neueste veröffentlichte Version. |
| [`init`](setup#init) | Erstellt eine Starter-Konfiguration; `-t` wählt eine Scaffold-Vorlage aus. |
| [`doctor`](setup#doctor) | Stellen Sie sicher, dass Konfiguration, Pfade, Provider und die Umgebung zur Übersetzung bereit sind. |
| [`help`](setup#help) | Hilfe für einen Unterbefehl anzeigen. |
| [`completions`](setup#completions) | Shell-Vervollständigungsskripte ausgeben, installieren oder aktualisieren. |

<a id="models--languagesmodels"></a>
### [Modelle & Sprachen](models)

| Befehl | Zusammenfassung |
|---------|---------|
| [`check-models`](models#check-models) | Validiert konfigurierte Modell-IDs gegen den aktiven Anbieter. |
| [`list-models`](models#list-models) | Listet Modelle auf, die vom aktiven Anbieter beworben werden. |
| [`suggest-models`](models#suggest-models) | Bewerten Sie Chat-Modelle nach Übersetzungsqualität oder Preis und schreiben Sie optional `translationModels`. |
| [`bench-models`](models#bench-models) | Benchmark konfigurierte Modelle auf einer Sample-Übersetzung. |
| [`list-languages`](models#list-languages) | Listet den gebündelten UI-Sprachenkatalog auf. |

<a id="ui-stringsui-strings"></a>
### [UI-Strings](ui-strings)

| Befehl | Zusammenfassung |
|---------|---------|
| [`extract`](ui-strings#extract) | Aktualisiert `strings.json` aus Quell-Literalen und HTML-Markern. |
| [`mark-html`](ui-strings#mark-html) | Fügt `data-i18n*`-Marker in HTML-Dateien ein. |
| [`migrate-intlayer`](ui-strings#migrate-intlayer) | Intlayer `.content.ts`-Wörterbücher importieren und einfache `useIntlayer`- / `getIntlayer`-Websites in `t()` umschreiben. |
| [`translate-intlayer`](ui-strings#translate-intlayer) | Übersetzen Sie fehlende/veraltete Lokalisierungs-Einträge direkt in Intlayer `.content.ts`-Wörterbüchern. |
| [`generate-ui-languages`](ui-strings#generate-ui-languages) | Erstellt `ui-languages.json` aus Konfig-Lokalen. |
| [`translate-ui`](ui-strings#translate-ui) | Übersetzt UI-Strings (`strings.json` → Lokale JSON). |
| [`sync-ui`](ui-strings#sync-ui) | Extrahiert und übersetzt dann UI-Strings. |
| [`proofread-ui`](ui-strings#proofread-ui) | Extrahiert und überprüft dann Quell-Lokale UI-Strings mit LLM. |
| [`export-ui-xliff`](ui-strings#export-ui-xliff) | Exportiert `strings.json` nach XLIFF 2.0. |

<a id="documentsdocuments"></a>
### [Dokumente](documents)

| Befehl | Zusammenfassung |
|---------|---------|
| [`translate-docs`](documents#translate-docs) | Übersetzt Markdown, MDX, `.astro` und Framework-Kataloge. |
| [`write-heading-ids`](documents#write-heading-ids) | Fügt HTML-Ankerzeilen vor ATX-Überschriften ein. |
| [`check-markdown`](documents#check-markdown) | Scanniert Markdown/MDX auf Trennzeichen- und Betonungsprobleme. |

<a id="json--svgcontent"></a>
### [JSON & SVG](content)

| Befehl | Zusammenfassung |
|---------|---------|
| [`translate-json`](content#translate-json) | Übersetzt verschachteltes JSON pro `json[]`-Konfig-Block. |
| [`translate-svg`](content#translate-svg) | Übersetzt SVG-Dateien, die in `config.svg` konfiguriert sind. |

<a id="workflows--reportingworkflows"></a>
### [Workflows & Reporting](workflows)

| Befehl | Zusammenfassung |
|---------|---------|
| [`sync`](workflows#sync) | Führt Extraktion + UI + SVG + Dokumente + JSON in einer Pipeline aus. |
| [`status`](workflows#status) | Zeigt die Übersetzungsabdeckung von UI, Dokumentation und JSON an. |
| [`statistics`](workflows#statistics) | Zeigt Cache- und `strings.json`-Statistiken an. |
| [`usage`](workflows#usage) | Aufgezeichnete Token und Kosten für Modell-API-Aufrufe ausgeben. |

<a id="cache-maintenancemaintenance"></a>
### [Cache-Wartung](maintenance)

| Befehl | Zusammenfassung |
|---------|---------|
| [`cleanup`](maintenance#cleanup) | Veraltete/verwaiste/nicht konfigurierte Cache-Zeilen für Gebietsschemas bereinigen und Markdown-Probleme neu füllen. |
| [`clean-temp`](maintenance#clean-temp) | Sucht und löscht `*.log`, `*.tmp` und Cache-Backups. |
| [`purge-locale`](maintenance#purge-locale) | Entfernen Sie Cache-Zeilen und generierte Artefakte für Gebietsschema(s). |

<a id="dashboard--glossarytools"></a>
### [Dashboard & Glossar](tools)

| Befehl | Zusammenfassung |
|---------|---------|
| [`dashboard`](tools#dashboard) (`dash`) | Startet die Weboberfläche des Übersetzungs-Dashboards. |
| [`glossary-generate`](tools#glossary-generate) | Schreibt eine leere `glossary-user.csv`-Vorlage. |
| [`glossary-review`](tools#glossary-review) | Überprüfen, bestätigen, korrigieren und optional modellprüfen Sie gesperrte Warnmeldungen zu UI-Labels. |

<a id="synopsis"></a>
## Synopsis

```bash
ai-i18n-tools version
ai-i18n-tools upgrade [--yes]
ai-i18n-tools init [-t ui-markdown|ui-docusaurus|ui-starlight|ui-vitepress|ui-nextra|ui-fumadocs|ui-astro-website|ui-plain-html|docs-plain-html|docs-markdown|ui-json-bundles|ui-python|ui-python-gettext|ui-python-django|ui-python-flask|ui-dotnet|ui-dotnet-resx] [-o path] [-P <provider>] [--namespace <name>] [--with-readme] [--with-translate-ignore]
ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]
ai-i18n-tools migrate-python-i18n [--write] [--report <path>]
ai-i18n-tools migrate-dotnet-i18n [--write] [--wrap] [--report <path>] [--ui-block <selector>]
ai-i18n-tools help [command]
ai-i18n-tools check-models
ai-i18n-tools list-models
ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]
ai-i18n-tools bench-models [--model <ids>] [--text <text>|--file <path>] [--source <locale>] [--target <locale>]
ai-i18n-tools list-languages [search]
ai-i18n-tools extract
ai-i18n-tools mark-html [paths...] [--write]
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
ai-i18n-tools translate-intlayer [paths...] [-l <codes>] [--ui-block <selector>] [--dry-run] [-j <n>]
ai-i18n-tools generate-ui-languages [--master path] [--dry-run]
ai-i18n-tools translate-ui …
ai-i18n-tools sync-ui …
ai-i18n-tools proofread-ui …
ai-i18n-tools export-ui-xliff …
ai-i18n-tools translate-docs …
ai-i18n-tools write-heading-ids …
ai-i18n-tools check-markdown [-p|--path <path>] [-f|--file <path>] [--json] [--no-cache]
ai-i18n-tools translate-json …
ai-i18n-tools translate-svg …
ai-i18n-tools sync …
ai-i18n-tools status …
ai-i18n-tools statistics …
ai-i18n-tools usage …
ai-i18n-tools cleanup …
ai-i18n-tools clean-temp …
ai-i18n-tools purge-locale -l <code> [-l <code> …] [--dry-run] [-y|--yes] [-f|--force] [--keep-files] [--backup <path>]
ai-i18n-tools dashboard …
ai-i18n-tools glossary-generate
```

<a id="root-and-global-options"></a>
### Stamm- und globale Optionen

| Option                       | Bereich         | Beschreibung                                                                               |
|------------------------------|---------------|-------------------------------------------------------------------------------------------|
| `-V` / `--version`           | Stammprogramm  | Gibt die Versionsnummer und den Build-Zeitstempel aus (gleiche Informationen wie der Unterbefehl `version`). |
| `-h` / `--help`              | Stammprogramm  | Zeigt die Hilfe für das Stammprogramm oder für einen Unterbefehl an, wenn zusammen mit einem Befehlsnamen verwendet.      |
| `-c` / `--config <path>`     | Jeder Befehl | Pfad zur Konfigurationsdatei (Standard: `ai-i18n-tools.config.json`).                                  |
| `-v` / `--verbose`           | Jeder Befehl | Ausführliche Protokollierung.                                                                          |
| `-P` / `--provider <name>`   | Jeder Befehl | Aktiver LLM-Anbieter für diesen Lauf; überschreibt den Konfigurationsschlüssel `provider`. Muss unter `providers` konfiguriert werden. |
| `-L` / `--ui-lang <code>` | Jeder Befehl | Sprache für die Benutzeroberfläche des Tools (CLI-Hilfe, Protokolle/Zusammenfassungen, Dashboard); Quelle mit höchster Priorität. Die Option Hilfe listet die ausgelieferten Codes auf. Das Weglassen von `<code>` gibt diese Liste aus und beendet das Programm. Siehe [Sprache der Tool-Benutzeroberfläche](/de/guide/tool-ui-language). |
| `-w` / `--write-logs [path]` | Ausgewählte Befehle | Konsolenausgabe in eine `.log`-Datei umleiten (Standardpfad: unter Root `cacheDir`). Nur für `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync-ui`, `sync` und `cleanup` konfiguriert. Auf einem TTY zeichnet das Protokoll weiterhin das vollständige Klartext-Transkript auf, anstatt die Live-Neuzeichnungs-Frames. Erfasste Zeilen werden ohne ANSI-Formatierung gespeichert.                |
| `--progress <mode>`          | Übersetzungsbefehle | Fortschrittsanzeige: `auto`, `tty` oder `plain` (Standard: `auto`). `auto` verwendet die einklappbare TTY-Anzeige, wenn stdout ein Terminal ist und `CI` nicht gesetzt ist; andernfalls wird das zeilenweise Protokoll beibehalten. `tty` greift auf `plain` zurück, wenn stdout kein TTY ist. Gilt für `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync` und `cleanup`. Auf einem TTY wird jede Phase direkt aktualisiert und hinterlässt eine dauerhafte Ergebniszeile. Die einfache Ausgabe kann Start und Ende als separate Ereignisse anzeigen und behält dieselben Transkriptdetails wie ein TTY-Lauf bei, einschließlich Wiederholungsgründen, Pfaden und Zeitangaben. |
| `--debug-failed`             | Übersetzungsbefehle | Schreibt `FAILED-TRANSLATION`-Protokolle unter dem Stammverzeichnis `cacheDir` für jede verworfene Übersetzungsprüfung (falsches Skript, Analyse oder Qualität), einschließlich Fallbacks – nicht nur, wenn jedes Modell fehlschlägt. Provider-API-/leere-Body-Fehler werden auf der Konsole ausgegeben (einmal pro Modell und Fehlermeldung) und schreiben diese Dateien nicht. Gilt für `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync` und `cleanup`. |

<a id="per-command-help"></a>
### Hilfe pro Befehl

| Verwendung                            | Beschreibung                        |
|----------------------------------|------------------------------------|
| `ai-i18n-tools <command> --help` | Alle Optionen für diesen Befehl.      |
| `ai-i18n-tools help <command>`   | Gibt dieselbe Ausgabe wie `<command> --help` aus. |

<a id="target-locales--l----locale"></a>
### Zielsprachen (`-l` / `--locale`)

| Befehle | Verhalten |
|-----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync`, `sync-ui`, `export-ui-xliff` | `-l` / `--locale <codes>` – durch Kommas getrennte BCP-47-Zielcodes (z. B. `de,fr,pt-BR`). Wenn weggelassen, stammen die Standardwerte aus der Konfiguration (`json[]`-Blöcke können auch pro Block `targetLocales` festlegen; UI-Schritte verwenden `targetLocales` minus `sourceLocale`). |
| `proofread-ui`                                                                           | `-l` / `--locale <code>` — einzelnes Quellgebietsschema zur Überprüfung (Standard: Konfiguration `sourceLocale`).                                                            |
