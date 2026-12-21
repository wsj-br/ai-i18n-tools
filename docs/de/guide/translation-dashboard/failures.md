<a id="failures-document-translation"></a>
# Fehler (Dokumentübersetzung)

Der Tab **Fehler** ist nur für die **Dokumentenübersetzung** vorgesehen. Er liest Fehlerdatensätze aus SQLite, wenn ein Segment für ein Gebietsschema nicht erfolgreich übersetzt werden konnte – zum Beispiel leere oder ungültige Modellausgaben, Validierungsfehler nach der Übersetzung (`AST mismatch`, Platzhalterlecks und ähnliche **Qualitätsprüfungen**) oder ein **fataler** Zustand, der den Fortschritt blockierte.

Es hilft Ihnen bei der Beantwortung der Frage: *Welches Quellsegment ist für welches Gebietsschema und Modell fehlerhaft, und welcher Fehlertext wurde aufgezeichnet?*

<a id="when-to-use-it"></a>
## Wann es verwendet werden sollte

- Nachdem `translate-docs` oder `sync` mit Fehlern, teilweisen Gebietsschemas oder verwirrenden Protokollen abgeschlossen wurde – sortieren und filtern Sie Fehler, anstatt nur die Terminalausgabe zu scrollen.
- Wenn Sie die **Nacharbeit priorisieren** möchten: Sortieren Sie nach **# Fehler**, damit Segmente, die bei Wiederholungsversuchen wiederholt fehlgeschlagen sind, zuerst erscheinen; diese sind starke Kandidaten, um im Quell-Markdown **vereinfacht oder neu formatiert** zu werden.
- Wenn Sie das **genaue Segment** benötigen – Dateipfad, Zeilenhinweis, Quell-Hash und vollständiger Quelltext –, um den richtigen Absatz in Ihrem Repository zu bearbeiten.

<a id="why-source-edits-matter"></a>
## Warum Quellbearbeitungen wichtig sind

Dichte Inline-Auszeichnungen (**fett** gemischt mit `` `code` ``, verschachtelte Hervorhebungen, lange Sätze mit vielen Spannen) erschweren es Modellen, Übersetzungen zurückzugeben, die noch strukturelle Prüfungen bestehen. Segmente mit **mehreren aufgezeichneten Fehlern** verbessern sich in der Regel mehr durch **Umschreiben oder Aufteilen** der Quelle (oder Verschieben von Beispielen in umgrenzte Codeblöcke) als durch erneutes Ausführen der Übersetzung auf unverändertem Text. Dies stimmt mit [Komplexes Markdown und fehlgeschlagene Qualitätsprüfungen](/de/guide/documents/#complex-markdown-and-failed-quality-checks) überein.

<a id="how-to-use-the-tab"></a>
## So verwenden Sie den Tab

1. Öffnen Sie **Failures** im Dashboard.
2. Lesen Sie den **summary**-Streifen – Segmente mit Fehlern sowie die Anzahl der Segmente mit **1**, **2** oder **3+** Fehlerdatensätzen.
3. Verwenden Sie die beschriftete **Filters**-Karte: teilweiser **filename**, **locale**, **model**, **quality error** (Werte stammen aus Ihrem Cache), **fatal only**, Sortierung sowie optional **source hash**, **source text** oder ein Teilstring der **error message** – drücken Sie anschließend auf **Apply**, **Enter** oder **Clear**.
4. Wählen Sie **Sort: # Failures** (Standard) oder **Sort: filepath + line #**.
5. Verwenden Sie die Paginierung oben oder unten in der Tabelle. **Klicken Sie auf eine Zeile**, um den vollständigen Quelltext zu erweitern. Die Spalte **Model** zeigt das Fehlermodell und, falls verfügbar, das Modell aus einem späteren erfolgreichen Cache-Eintrag.
6. Das 🔗-Link-Steuerelement protokolliert Datei-/Zeilenhinweise im **Terminal**, in dem `ai-i18n-tools dashboard` ausgeführt wird.
7. Warnungen zu gesperrten UI-Labels werden unter **Glossary Review** überprüft. Eine Failures-Zeile, deren Fehler `Glossary label missing` lautet, verfügt weiterhin über **Add skip**, wodurch ein umfassenderer `glossary.labelCheckSkips`-Eintrag geschrieben wird. Bevorzugen Sie eine Bestätigung oder Korrektur, wenn nur ein einzelnes Segment fehlerhaft ist.
8. Korrigieren Sie die **source file** in Ihrem Projekt und führen Sie dann erneut `translate-docs` oder `sync` aus. Wenn die Liste nach einem erfolgreichen Durchlauf **out of date** aussieht, führen Sie `ai-i18n-tools sync --force-update` aus und laden Sie das Dashboard neu. Eine Warnung zu einem glossary-label stoppt den Durchlauf nicht; überprüfen Sie diese zwischengespeicherten Segmente erneut mit `--recheck-glossary-warnings`.

Für das dateibasierte Debugging neben der Benutzeroberfläche übergeben Sie das globale `--debug-failed` an `translate-docs`, `translate-ui`, `translate-json`, `translate-svg` oder `sync`, um eine `FAILED-TRANSLATION`-Datei unter `cacheDir` für jeden verworfenen Modellversuch (Prompt, Rohausgabe, Validierungsfehler) zu schreiben, einschließlich Skript-Fallback-Warnungen – nicht nur, wenn jedes Modell fehlschlägt. Siehe [Cache-Verhalten und `translate-docs`-Flags](/de/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags).

<a id="failures-vs-markdown-issues"></a>
## Fehler vs. Markdown-Probleme

| | **Fehler** | **Markdown-Probleme** |
| --- | --- | --- |
| Wann aufgezeichnet | Während der Übersetzung (pro Gebietsschema) | Vor der Übersetzung (Quellscan) |
| Typische Ursache | Schlechte Modellausgabe, Validierungsfehler | Ungepaarte Hervorhebung, ungeschlossene Code-Spannen, Fett außerhalb von Links |
| Behebung | Quelle bearbeiten und neu übersetzen | Quell-Markdown korrigieren, dann neu übersetzen |

Siehe [Markdown-Probleme](/de/guide/translation-dashboard/markdown-issues) für statische Prüfungen vor der Übersetzung.
