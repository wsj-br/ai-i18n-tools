<a id="cli--workflows--reporting"></a>
# CLI – Workflows und Reporting

<a id="sync"></a>
### `sync`

**Übersicht:** `ai-i18n-tools sync [options]`

Extraktion (falls aktiviert), dann UI-Übersetzung, dann `translate-svg`, wenn `features.translateSVG` und `config.svg` gesetzt sind, dann Dokumentationsübersetzung, dann `translate-json`, wenn `features.translateJson` und `json[]` gesetzt sind – es sei denn, sie werden mit `--no-ui`, `--no-svg`, `--no-docs` oder `--no-json` übersprungen.

**Wichtige Optionen:** `-l`, `-p` / `-f`, `--dry-run`, `-j`, `-b`, `--force`, `--force-update`, `--check-cache`, `--recheck-glossary-warnings`, `--no-ui`, `--no-svg`, `--no-docs`, `--no-json`, `--progress`

Zu Beginn des Laufs gibt `sync` eine Kopfzeile aus, die den Befehl, die aktivierten Pipelines und den Dry-Run-Modus benennt, gefolgt von einem gemeinsamen Block für Provider, Modell, Glossar und Nebenläufigkeit. Jede Phase hat einen stabilen Namen, einschließlich Extraktion, UI-Quell-Plurale, jedes Docs- und JSON-Blocks sowie SVG. Auf einem TTY behält `--progress=auto` (der Standard) einen kurzen Live-Bereich für die aktuelle Phase bei: einen Braille-Spinner am Anfang der Phasenzeile, gefolgt von einer begrenzten Menge an aktiven Datei- oder Gebietsschema-Zeilen, wobei Dateiname, Status und Zähler bei geringer Breite sichtbar bleiben. Wenn eine Phase abgeschlossen ist, wird dieser Bereich zu einem dauerhaften Ergebnis wie `Done  Docs: Website — 18 processed, 702 up to date · 00:07` reduziert. Aktuelle Arbeit zählt als geprüft, Wiederholungsversuche erhöhen die Gesamtzahl nicht, und ein Probelauf wird als Vorschau gemeldet. Am Ende des Laufs gibt `sync` eine allgemeine Zusammenfassungstabelle aus: eine Spalte pro Pipeline, eine **Total**-Spalte sowie alle Glossar-Überprüfungen oder andere Laufwarnungen unter der Tabelle. Zusammenfassungen zum Abschluss pro Pipeline werden während `sync` weggelassen; `translate-ui`, `translate-docs`, `translate-svg` und `translate-json` behalten ihre eigenen Zusammenfassungen bei. `--progress=plain` behält das vollständige zeilenweise Protokoll bei, das von CI, Pipes und `--write-logs` verwendet wird. `--force` löscht den Cache und die Dateinachverfolgung für Docs-, JSON- und SVG-Segmente. Dies wird nicht an die UI-Übersetzung weitergeleitet; verwenden Sie `translate-ui --force` oder `sync-ui --force`, um `strings.json` neu zu übersetzen. `--force-update` gilt für Docs, JSON und SVG (nicht für UI). `--no-ui`, `--no-svg`, `--no-docs` und `--no-json` überspringen diesen Schritt für einen Lauf. `--file` begrenzt, welche Dateien übersetzt werden, und schreibt dennoch flache gleichgeordnete Links unter Verwendung jeder Markdown-Datei im Docs-Block um. `--check-cache` wird an Docs, JSON und SVG weitergeleitet: Es validiert zwischengespeicherte Segmente für jedes Gebietsschema neu, selbst wenn die Dateinachverfolgung dies überspringen würde. Die Docs-Phase leitet auch `--emphasis-placeholders` weiter (gleiche Bedeutung wie `translate-docs`). Das globale `--debug-failed` schreibt `FAILED-TRANSLATION`-Protokolle unter `cacheDir` für jeden verworfenen Modellversuch (einschließlich SVG/Docs-Skript-Fallbacks), nicht nur, wenn jedes Modell in der Kette fehlschlägt. `--prompt-format` ist kein `sync`-Flag; die Docs- und JSON-Schritte verwenden den integrierten Standard (`json-array`).

---

<a id="status"></a>
### `status`

**Übersicht:** `ai-i18n-tools status [--max-columns <n>]`

Wenn `features.translateUIStrings` aktiviert ist, wird die UI-Abdeckung pro Locale ausgegeben (`Translated` / `Missing` / `Placeholder issues` / `Total`). `Placeholder issues` zählt Zeilen, deren gespeicherte Übersetzung einen Platzhalter umbenennt, entfernt, erfindet oder neu ausrichtet. Dann wird der Markdown-Übersetzungsstatus pro Datei × Locale ausgegeben (kein `--locale`-Filter; die Locales stammen aus der Konfiguration). Wenn `features.translateJson` aktiviert ist und `json[]` konfiguriert ist, wird auch der JSON-Bundle-Status pro Block ausgegeben. Große Locale-Listen werden in wiederholte Tabellen mit bis zu `n` Locale-Spalten aufgeteilt (Standard **9**), damit die Zeilen im Terminal schmal bleiben.

**Wichtige Optionen:** `--max-columns`

---

<a id="statistics"></a>
### `statistics`

**Übersicht:** `ai-i18n-tools statistics [--max-columns <n>]`

Gibt Dokumentations-Cache- und `strings.json`-Statistiken aus (dieselben Aggregate wie Übersetzungs-Dashboard → Statistiken). `--max-columns`: maximale Gebietsschema-Spalten pro Modell × Gebietsschema-Tabelle (Standard **6**).

**Wichtige Optionen:** `--max-columns`

**Siehe auch:** [Dashboard-Statistiken](/de/guide/translation-dashboard/statistics)

---

<a id="usage"></a>
### `usage`

**Zusammenfassung:** `ai-i18n-tools usage [--since <when>] [--provider <name>] [--model <id>] [--operation <name>] [-l <code>] [--outcome accepted|discarded] [--clear] [--older-than <when>] [--dry-run]`

Gibt die aufgezeichneten API-Aufrufstatistiken des Modells aus (Aufrufe, Token und Kosten in USD). Die Kosten entsprechen dem `usage.cost` des Anbieters, sofern vorhanden (einschließlich `0`), andernfalls dem `providers.<name>.modelPricing` für dieses Modell, andernfalls dem anbieterweiten `providers.<name>.pricing`-Standardwert oder andernfalls dem in models.dev aufgeführten Listenpreis für Ein- und Ausgaben für diese Modell-ID. Gemeldete Kosten und explizit konfigurierte Tarife werden niemals überschrieben. Unbekannte Kosten bleiben `—` und werden niemals als `$0.00` angezeigt. Neue Aufrufe speichern den Betrag; bei älteren Zeilen, die Token enthalten, aber keine gespeicherten Kosten aufweisen, erfolgt eine Schätzung bei Ausführung des Berichts. Es werden dieselben Aggregate wie unter „Translation Dashboard → Usage & costs“ verwendet. Detailzeilen, die älter als sieben UTC-Kalendertage sind, werden in monatliche `api_totals` zusammengefasst; Berichte kombinieren beide Tabellen. `--since` akzeptiert `YYYY-MM-DD`, eine Zeitdauer (`30m`, `1h`, `6h`, `12h`, `24h`, `7d`, `30d`) oder ein Kalendermonat-Fenster (`1mo`, `2mo`, `3mo`). `--clear` löscht Detailzeilen und Monatssummen (`--older-than` ist `1mo`, `2mo`, `3mo`, `6mo`, `1y` oder `all`; `--dry-run` gibt die Anzahl ohne Löschvorgang aus).

**Wichtige Optionen:** `--since`, `--provider`, `--model`, `--operation`, `-l` / `--locale`, `--outcome`, `--clear`, `--older-than`, `--dry-run`

**Siehe auch:** [Dashboard-Nutzung & Kosten](/de/guide/translation-dashboard/usage)
