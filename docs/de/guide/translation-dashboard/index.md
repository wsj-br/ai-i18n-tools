<a id="translation-dashboard"></a>
# Übersetzungs-Dashboard

Das Übersetzungs-Dashboard ist eine lokale Web-Benutzeroberfläche zum Prüfen und Bearbeiten der Übersetzungsdaten Ihres Projekts. Es liest aus drei Speichern:

- SQLite-Cache (`cacheDir`) — Übersetzungen von Dokumentationssegmenten, Fehleraufzeichnungen, Scans von Markdown-Problemen, abgerechnete API-Aufrufnutzung
- `strings.json` — UI-Stringkatalog (einfache Strings und Pluralgruppen)
- **Benutzerglossar-CSV** (`glossary.userGlossary`) — Terminologiehinweise für `translate-ui` und `proofread-ui`

Verwenden Sie es nach einem Übersetzungslauf, um Probleme zu finden, fehlerhafte Ausgaben zu überschreiben oder die Cache-Abdeckung zu überprüfen – ohne manuell SQLite oder JSON durchsuchen zu müssen.

<a id="start-the-dashboard"></a>
## Dashboard starten

```bash
ai-i18n-tools dashboard
# Optional: choose port, do not auto-open browser
# ai-i18n-tools dashboard -p 8765 --no-open
```

Der Standard-Listen-Port ist **8675**. Wenn dieser Port nicht verfügbar ist, versucht der Server den nächsten Port (bis zu 1000 Versuche) und protokolliert den gewählten Port. `dash` ist ein gleichwertiger Alias. Der veraltete Alias `editor` funktioniert weiterhin, gibt aber eine Warnung aus – bevorzugen Sie `dashboard` oder `dash`.

Die Dashboard-Benutzeroberfläche verwendet dieselbe Gebietsschema-Auflösung wie die CLI: `-L` / `--ui-lang` → `AI_I18N_LANG` → Konfiguration `uiLanguage` → Betriebssystem-Gebietsschema. Siehe [Sprache der Tool-Benutzeroberfläche](/de/guide/tool-ui-language).

Die Kopfzeile und der Browser-Tab-Titel zeigen den Projektordner nach dem Dashboard-Namen an, zum Beispiel `ai-i18n-tools - Translation Dashboard - /path/to/project`.

![Übersetzungs-Dashboard mit dem Tab „Statistiken“](/translation-dashboard.png)

<a id="which-tab-should-i-use"></a>
## Welchen Tab soll ich verwenden?

| Ich möchte… | Tab | Anleitung |
| --- | --- | --- |
| Dokumentationssegmente reparieren, die bei der Übersetzung fehlgeschlagen sind | **Fehler** | [Fehler](/de/guide/translation-dashboard/failures) |
| Quell-Markdown vor der Übersetzung reparieren | **Markdown-Probleme** | [Markdown-Probleme](/de/guide/translation-dashboard/markdown-issues) |
| Eine zwischengespeicherte Dokumentationsübersetzung überschreiben | **Dokumentation** | [Dokumentations-Cache](/de/guide/translation-dashboard/documentation-cache) |
| UI-Bezeichnung korrigieren | **UI-Zeichenketten** | [UI-Zeichenketten & Pluralformen](/de/guide/translation-dashboard/ui-strings) |
| Eine Pluralform korrigieren (`one`, `other`, …) | **UI-Plurale** | [UI-Strings & Plurale](/de/guide/translation-dashboard/ui-strings) |
| Terminologie für die UI-Übersetzung sperren | **Glossar** | [Glossar](/de/guide/translation-dashboard/glossary) |
| Warnungen zu gesperrten UI-Labels überprüfen | **Glossar-Überprüfung** | [Glossar-Überprüfung](/de/guide/translation-dashboard/glossary-review) |
| Cache-Abdeckung und Modellnutzung anzeigen | **Statistiken** | [Statistiken](/de/guide/translation-dashboard/statistics) |
| API-Aufruftoken und Kosten anzeigen | **Nutzung & Kosten** | [Nutzung & Kosten](/de/guide/translation-dashboard/usage) |
| Übersetzungsmodelle auswählen | **Modelle** | [Modelle](/de/guide/translation-dashboard/models) |

<a id="after-you-edit"></a>
## Nach der Bearbeitung

| Sie haben bearbeitet… | Dann ausführen… | Vermeiden Sie… |
| --- | --- | --- |
| Dokumentations-Cache-Zeile | `sync --force-update` oder `translate-docs --force-update` | — |
| UI-String oder Plural | einfaches `sync` oder `translate-ui` | `--force` (überschreibt `user-edited`-Zeilen) |
| Glossar-Zeile | nächstes `translate-ui` oder `proofread-ui` | — |
| Bestätigung oder Korrektur der Glossar-Überprüfung | `sync` oder `translate-docs`, um Dokumente nach einer Korrektur zu aktualisieren | Bearbeiten der Dokumentations-Cache-Zeile, während eine Korrektur aktiv ist |

**Dokumentation (SQLite-Cache)** — Manuelle Bearbeitungen werden im Cache mit dem Modell `user-edited` markiert. Bearbeitungen, die die Prüfung des Gebietsschema-Schriftsystems nicht bestehen (zum Beispiel romanisiertes Hindi für `hi`), zeigen eine Warnung an; durch Bestätigen wird der Text dennoch gespeichert. Ein erneutes Ausführen von `translate-docs` oder `sync` bei unveränderter Quelle verwendet die zwischengespeicherte Übersetzung wieder (kein LLM-Aufruf). Führen Sie `sync --force-update` oder `translate-docs --force-update` aus, um das Markdown auf der Festplatte aus dem Cache zu aktualisieren. Verwenden Sie `--check-cache`, um jedes Gebietsschema erneut zu validieren, ohne jede Datei neu zu schreiben (einschließlich bestätigter Bearbeitungen mit falschem Schriftsystem). Verwenden Sie `--force` nur, wenn Sie den Cache umgehen und eine erneute Übersetzung durch das LLM erzwingen möchten (wobei manuelle Korrekturen überschrieben werden).

**UI-Strings (`strings.json`)** – Manuelle Bearbeitungen werden in `models[locale]` mit `user-edited` markiert. Wenn Sie `translate-ui` oder `sync` erneut ausführen, werden Einträge übersprungen, die bereits eine Übersetzung haben. Verwenden Sie `--force` für UI-Befehle, um manuelle Korrekturen neu zu übersetzen und zu überschreiben.

<a id="tips"></a>
## Tipps

- **Log-Link-Schaltflächen** (🔗 in Tabellenzeilen) geben Datei:Zeile-Hinweise im **Terminal** aus, in dem `ai-i18n-tools dashboard` ausgeführt wird – nützlich, um vom Browser zu Ihrem Editor zu springen. Wenn Sie eine von VS Code abgeleitete IDE verwenden (wie Cursor, Antigravity, ...), können Sie `CTRL`-klicken, um den Datei:Zeile-Link im Terminal-Fenster zu öffnen und die Datei in der angegebenen Zeile zu öffnen.
- **Schließen** (oben rechts in der Tableiste) fährt den Dashboard-Server ordnungsgemäß herunter. Wenn eine neuere Version verfügbar ist, verlinkt ein grauer Hinweis daneben auf die GitHub-Releases-Seite; führen Sie `ai-i18n-tools upgrade` aus, um sie zu installieren. Die Fußzeile zeigt die installierte Version an. Siehe [Update-Prüfung](/de/reference/environment-variables#update-check).
- Wenn der Server stoppt, während der Browser-Tab noch geöffnet ist, erscheint ein Overlay. Starten Sie `ai-i18n-tools dashboard` neu, um die Verbindung wiederherzustellen, oder schließen Sie das Fenster, wenn Sie mit dem Dashboard fertig sind.
