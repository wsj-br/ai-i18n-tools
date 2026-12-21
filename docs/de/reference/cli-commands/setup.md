<a id="cli--getting-started"></a>
# CLI — Erste Schritte

<a id="version"></a>
### `version`

**Synopsis:** `ai-i18n-tools version`

Gibt die CLI-Version und den Build-Zeitstempel aus (dieselbe Information wie `-V` / `--version` im Stammprogramm).

---

<a id="upgrade"></a>
### `upgrade`

**Synopsis:** `ai-i18n-tools upgrade [--yes]`

Aktualisiert die laufende Installation auf die neueste veröffentlichte Version. Der Befehl gibt die installierte Version und die neue Version aus und wartet dann auf `y`. `--yes` beantwortet die Aufforderung, auch wenn stdin kein Terminal ist. Jede andere Antwort lässt die Installation unverändert. Eine nicht-interaktive Standardeingabe ohne `--yes` beendet den Vorgang mit einem Fehler und ändert nichts. Wenn die Installation bereits aktuell oder neuer als die veröffentlichte Version ist, gibt der Befehl dies aus und fordert nicht zur Eingabe auf.

Eine Node.js-Installation liest den `latest`-Dist-Tag aus der npm-Registry. Eine Projekt-Abhängigkeit wird in `package.json` aktualisiert (der vorhandene `^`, `~` oder der exakte Operator wird beibehalten) und mit npm, pnpm, yarn oder bun installiert, ausgewählt aus dem `packageManager`-Feld oder der Lockfile. Eine globale Node.js-Installation führt die globale Installation des jeweiligen Paketmanagers aus und bearbeitet keine `package.json` im aktuellen Verzeichnis. `workspace:`, `file:`, `link:` und Git-Spezifizierer bleiben unverändert und der Befehl wird beendet. Ein Source-Checkout dieses Repositorys wird abgelehnt.

Eine eigenständige ausführbare Datei liest das neueste GitHub-Release, lädt das Gzip-Archiv für das aktuelle Betriebssystem und die Architektur herunter, prüft `SHA256SUMS.txt` und ersetzt die laufende Datei. Die veröffentlichten Archive sind Linux x64, Linux arm64, macOS arm64, macOS x64 und Windows x64.

Andere Befehle geben eine einzeilige Benachrichtigung auf stderr aus, wenn eine neuere Version verfügbar ist; hierfür wird ein für einen Tag zwischengespeichertes Ergebnis verwendet. Siehe [Update check](/de/reference/environment-variables#update-check), um dies zu deaktivieren.

```bash
ai-i18n-tools upgrade
ai-i18n-tools upgrade --yes
```

---

<a id="init"></a>
### `init`

**Zusammenfassung:** `ai-i18n-tools init -P <provider> [-t <template>] [-o <path>] [--with-readme] [--with-translate-ignore]`

Schreiben Sie eine Starter-Konfigurationsdatei (enthält `provider` / `providers`, `concurrency`, `uiBatchConcurrency`, `batchConcurrency`, `batchSize`, `maxBatchChars` und `docs[].addFrontmatter`). Übersetzungsbefehle, die ein LLM aufrufen, erfordern den API-Schlüssel des aktiven Anbieters in der Umgebung oder `.env` (Ollama ausgenommen) – siehe [Anbieter und API-Schlüssel](/de/guide/quick-start#provider-and-api-key).

**Wichtige Optionen:** `-P` / `--provider` (erforderlich), `-t` / `--template`, `-o` / `--output`, `--with-readme`, `--with-translate-ignore`

`-P` / `--provider` ist erforderlich. Es wählt das zu gerüstende **integrierte Preset** aus. Muss einer der folgenden Werte sein: `openrouter`, `openai`, `anthropic`, `gemini`, `deepseek`, `cerebras`, `groq`, `mistral`, `xai`, `nvidia`, `alibaba`, `apikeyfan`, `cheaperinference`, `ollama`.

**Vorlagen (`-t`):**

| Wert | Vorlagen |
|-------|-----------|
| `ui-markdown` | UI-Strings plus README (flache Ausgabe, Sprachliste) |
| `ui-docusaurus` | Docusaurus UI + Docs |
| `ui-starlight` | Starlight Docs |
| `ui-vitepress` | VitePress Docs (`docsOutput.style: "vitepress"`) plus `vitepressThemeCatalog` für Theme-Strings |
| `ui-nextra` | Nextra Docs (`docsOutput.style: "nextra"`) plus `nextraDictionaryPath` für das Theme-Wörterbuch (Sidebar `_meta.ts` wird automatisch gesammelt) |
| `ui-fumadocs` | Fumadocs Docs (`docsOutput.style: "fumadocs"`) plus `fumadocsUiCatalog` für UI-Overrides (Sidebar `meta.json` wird automatisch gesammelt) |
| `ui-astro-website` | Astro Website UI-Strings |
| `ui-plain-html` | Einfacher HTML-Katalog (`data-i18n*`-Marker, flaches Locale-JSON) |
| `docs-plain-html` | Einfache HTML-Dokumente (eine Datei pro Locale, Sprachliste, hreflang) |
| `docs-markdown` | Markdown-Dokumente: README- und `.md`-Dateien, flache Ausgabe, Sprachliste |
| `ui-json-bundles` | JSON (nur `json[]`) |
| `ui-python` | Python-UI-Strings, flaches JSON, das nach dem Quellsprachen-String geschlüsselt ist, und `i18n.py` |
| `ui-python-gettext` | Python-UI-Strings mit flachem JSON und GNU `.po` / `.mo` sowie `i18n.py` |
| `ui-python-django` | Django `gettext` / `{% blocktrans %}`-Kataloge (`flatOutput: false`, Domain `django`, kein `i18n.py`) |
| `ui-python-flask` | Flask- / Jinja-Kataloge unter `translations/` (`flatOutput: false`) sowie `i18n.py` |
| `ui-dotnet` | .NET UI-Strings, flaches JSON, das mit dem Quellsprachen-String als Schlüssel versehen ist, und `I18n.cs` |
| `ui-dotnet-resx` | .NET UI-Strings als `.resx`-Satelliten (`flatOutput: false`) und `I18nResx.cs` |

`--with-readme` fügt einen `README.md`-Dokumentationsblock (`outputDir` `translated-docs`, `docsOutput.style` `"flat"`, ein `languageListBlock`) hinzu und setzt `features.translateDocs` auf true. Es tut nichts, wenn ein Dokumentationsblock bereits `README.md` auflistet, was bei `ui-markdown` und `docs-markdown` der Fall ist. Es schreibt nur die Konfiguration. Es gibt die Markerzeile aus, die in `README.md` eingefügt werden soll, und warnt, wenn diese Datei fehlt. Anleitung: [i18n zu Ihren README- und Markdown-Dokumenten hinzufügen](/de/guide/add-i18n-to-readme).

```bash
ai-i18n-tools init -t docs-markdown -P openrouter
ai-i18n-tools init -t ui-python -P openrouter --with-readme
```

`--with-translate-ignore` erstellt ein Starter-`.translate-ignore` (einschließlich Python-Virtualenv- und Cache-Verzeichnissen).

`init` erstellt auch `.gitignore` im Arbeitsverzeichnis oder hängt sie daran an. Die hinzugefügten Zeilen sind `.translation-cache/*`, `!.translation-cache/cache.db`, `benchmark-scores.json`, `.env`, `.env.local`, `.env.*.local`, `*.tmp` und `*.backup.*`, jeweils unter einem kurzen Kommentar. Bereits vorhandene Zeilen bleiben unverändert, und ein zweiter Durchlauf dupliziert sie nicht.

`ui-python`, `ui-python-gettext` und `ui-python-flask` schreiben auch `i18n.py`, wenn diese Datei fehlt. Django-Projekte behalten Djangos eigene gettext-Laufzeitumgebung bei, daher schreibt `ui-python-django` nicht `i18n.py`. `ui-dotnet` schreibt `I18n.cs`, wenn diese Datei fehlt, und gibt das `EmbeddedResource`-Element aus, das zu `.csproj` hinzugefügt werden soll. `ui-dotnet-resx` schreibt stattdessen `I18nResx.cs` und verweist `ui.resx` auf `Resources/SharedResource.<culture>.resx`. `--namespace` überschreibt den C#-Namespace. Anleitung: [.NET-Anwendungen](/de/guide/ui-strings/dotnet) und [i18n zu einer .NET ResourceManager-App hinzufügen](/de/guide/add-i18n-to-dotnet-resourcemanager).

`migrate-python-i18n` schreibt unsichere vorab ausgewertete Aufrufe (`_(f"...")`, `_("..." % expr)`, `_("...".format(...))`) in Lookup-vor-Format-Aufrufe um. Standardmäßig wird ein Probelauf durchgeführt. Übergeben Sie `--write`, um Dateien zu bearbeiten, und lesen Sie `migrate-python-i18n-report.md` für Überprüfungshinweise. Ein komplexer Ausdruck wird nach dem Ausdruck benannt, wenn dieser stabil ist (`start.isoformat()` wird zu `{start}`, `len(rows)` wird zu `{rows_count}`). Ein übrig gebliebener `{value_1}` wird gemeldet, damit er umbenannt werden kann. Generierte `i18n.py`-Dateien werden übersprungen. Ein sauberer Bericht bedeutet nicht, dass nicht umbrochene f-Strings abgedeckt wurden.

`migrate-dotnet-i18n` macht dasselbe für `T($"...")`, Verkettung und `string.Format` innerhalb von `T()`. `--wrap` markiert auch unmarkierte XAML-Labels und C#-Sinks mit hoher Konfidenz; ohne `--write` ist das ein Audit. Der Bericht ist `migrate-dotnet-i18n-report.md`. Generierte `I18n.cs` und `I18nResx.cs` werden übersprungen. Leitfaden: [.NET-Anwendungen](/de/guide/ui-strings/dotnet#rewrite-unsafe-calls).

---

<a id="doctor"></a>
### `doctor`

**Zusammenfassung:** `ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]`

Überprüfen Sie, ob das Projekt übersetzungsbereit ist. Der Bericht umfasst Konfigurationssyntax und -schema, Geschäftsregeln, die installierte Version, Quell- und Ausgabepfade, UI-Katalogdateien, Platzhalter-Diskrepanzen in diesen Katalogen, Cache-Statistiken, konfigurierte Anbieter, unterstützte Umgebungsvariablen, die gesetzt sind, und Modell-IDs. Ein Katalog mit einem umbenannten, gelöschten oder neu geschriebenen Platzhalter ist eine Warnung und nennt ein Beispiel. Der Anbieterabschnitt listet nur Anbieter auf, die in der Konfigurationsdatei genannt werden (einschließlich eines veralteten Top-Level-`openrouter`-Blocks). Der integrierte OpenRouter-Standard wird nur dann aufgeführt, wenn die Datei keinen Anbieter nennt.

Standardmäßig prüft `doctor` auch konfigurierte Modell-IDs gegen den Katalog des aktiven Anbieters und vergleicht die installierte Version mit der neuesten GitHub-Veröffentlichung. `--local` überspringt beide Netzwerkanfragen. Eine neuere Veröffentlichung oder eine fehlgeschlagene GitHub-Anfrage ist eine Warnung. Eine fehlende oder abgelaufene Modell-ID ist ein Fehler. Der Exit-Status ist 0, wenn kein Fehler vorliegt, auch wenn eine Prüfung warnt. Ein Fehler beendet den Vorgang mit Status 2. `--strict` beendet den Vorgang mit Status 1, wenn eine Prüfung warnt.

API-Schlüsselwerte werden niemals ausgegeben. Gesetzte Variablen werden alphabetisch als `Configured variables: NAME, ...` aufgelistet. Eine Variable, die kein API-Schlüssel ist, enthält ihren Wert. Wenn Variablen aus `.env` oder `.env.local` gelesen wurden, ist jede Datei eine Warnung in der Zusammenfassung.

Fehlende Eingabepfade führen zu einem Fehler. Fehlende Ausgabeverzeichnisse sind lediglich ein Hinweis, da der erste Übersetzungslauf diese erstellt. `doctor` schreibt die Konfiguration nicht um, erstellt keine Verzeichnisse und sendet keinen Quelltext an ein Modell. `--fix-gitignore` fügt fehlende `.gitignore`-Zeilen an, schreibt ein Ignore-Muster für das Cache-Verzeichnis um, damit `cache.db` nachverfolgt bleibt, und lässt alle anderen Dateien unverändert.

`doctor` warnt, wenn `.gitignore` neben der Konfiguration ein erforderliches Muster fehlt. Die Warnung weist Sie an, `ai-i18n-tools doctor --fix-gitignore` auszuführen. Wenn `.gitignore` bereits existiert, werden eine Leerzeile, der Kommentar `# ai-i18n-tools doctor fix` und nur die fehlenden Zeilen angehängt. Bereits vorhandene Zeilen werden nicht dupliziert. Eine fehlende Datei wird mit demselben Block erstellt, den `init` schreibt. Die beiden Cache-Muster folgen dem konfigurierten `cacheDir`, daher benötigt `.i18n-cache` `.i18n-cache/*` und `!.i18n-cache/cache.db` anstelle der Standard-`.translation-cache`-Zeilen. Die anderen Muster sind `benchmark-scores.json`, `.env`, `.env.local`, `.env.*.local`, `*.tmp` und `*.backup.*`. Eine Zeile, die das Cache-Verzeichnis selbst ignoriert, wie `.i18n-cache/` oder `.i18n-cache`, löst ebenfalls eine Warnung aus, da Git `cache.db` in einem ignorierten Verzeichnis nicht nachverfolgen wird. Diese Warnung weist Sie an, `ai-i18n-tools doctor --fix-gitignore` auszuführen, wodurch die Zeile zu `.i18n-cache/*` umgeschrieben wird (und eine doppelte Verzeichniszeile entfernt wird, wenn `.i18n-cache/*` bereits vorhanden ist), damit `!.i18n-cache/cache.db` weiterhin `cache.db` beibehalten kann. Die Warnung beendet den Prozess mit Exit-Code 0, es sei denn, `--strict` ist gesetzt, was zu Exit-Code 1 führt.

**Wichtige Optionen:** `--local`, `--strict`, `--json`, `--fix-gitignore`

```bash
ai-i18n-tools doctor
ai-i18n-tools doctor --local
ai-i18n-tools doctor --fix-gitignore
```

---

<a id="completions"></a>
### `completions`

**Kurzfassung:** `ai-i18n-tools completions <shell>` · `ai-i18n-tools completions install [shell]` · `ai-i18n-tools completions refresh`

Gibt ein statisches Vervollständigungsskript für `bash`, `zsh`, `fish`, `tcsh`, `ksh` oder `powershell` aus. `install` schreibt das Skript in das Benutzerverzeichnis für Vervollständigungen. `refresh` schreibt bereits installierte Vervollständigungsdateien neu. `completion` ist ein Alias. Siehe [Shell-Vervollständigungen](/de/guide/shell-completions).

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions install
ai-i18n-tools completions refresh
```

---

<a id="help"></a>
### `help`

**Synopsis:** `ai-i18n-tools help [command]`

Zeigt die Hilfe für einen Unterbefehl an (gleiche Ausgabe wie `ai-i18n-tools <command> --help`).
