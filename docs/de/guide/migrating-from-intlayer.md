<a id="migrating-from-intlayer-to-source-string-calls"></a>
# Migration von Intlayer zu Quellstring-Aufrufen

[Intlayer](https://intlayer.org/) ist ideal für Anwendungen, die Übersetzungen über typisierte Content-Wörterbücher oder Übersetzungsmanagement-Systeme verwalten. `ai-i18n-tools` zielt auf einen anderen Workflow ab: Code, der Quellstring-Aufrufe wie `t('English source')` verwendet. Der String in `t()` ist in `sourceLocale` geschrieben, was jede beliebige Sprache sein kann. Englisch in diesen Beispielen ist nur ein Beispiel. Durch das direkte Beibehalten dieses Quellstrings im Code vereinfacht dieser Ansatz die Wartung und reduziert die Komplexität. Wenn dieses Modell Ihren Anforderungen entspricht, importiert `migrate-intlayer` Ihre bestehenden Wörterbücher und schreibt kompatible Aufrufstellen automatisch um. Es lässt verbleibende Stellen unverändert und generiert einen Bericht mit spezifischen Ersetzungsanweisungen, wodurch Sie die Migration in Etappen abschließen oder den Bericht einem KI-Codierungsagenten übergeben können, um die Migration für Sie abzuschließen.

Verwenden Sie bereits i18next-JSON-Übersetzungsdateien? Dann benötigen Sie diesen Migrationsbefehl nicht; verwenden Sie stattdessen die [JSON-Pipeline](/de/guide/json#i18next-namespace-files).

::: tip Direkt übersetzen oder migrieren?
Diese Seite migriert Ihre App von Intlayer auf die Quellstring-`t()`-Aufrufe von ai-i18n-tools, wie z. B. `t('English source')`. Der String ist in `sourceLocale` geschrieben, was jede beliebige Sprache sein kann. Wenn Sie Intlayer zur Laufzeit beibehalten und nur die fehlenden Übersetzungen ergänzen möchten, verwenden Sie stattdessen [`translate-intlayer`](/de/guide/translating-intlayer) – es übersetzt die `*.content.ts` direkt.
:::

<a id="what-migrate-intlayer-does"></a>
## Was `migrate-intlayer` macht

1. Parst `*.content.ts` Standard-Exporte (`key` + `content` + `t({ locale: '…' })` Blätter).
2. Initialisiert `ui.stringsJson` und lokalspezifische Dateien unter `ui.flatOutputDir` aus dem Quell-Locale-Text und allen bereits im Wörterbuch vorhandenen Übersetzungen. Importierte Zeilen haben kein `models`-Feld (sie wurden bei diesem Durchlauf nicht maschinell übersetzt).
3. Schreibt **sichere** Aufrufstellen um:
   - `binding.path.to.leaf.value` → `t('English source')`
   - `binding.path.value.replace('{token}', expr)` → <code v-pre>t('English {{token}}', { token: expr })</code>
4. Belässt andere Verwendungen (dynamische Schlüssel, JSX-Spreads, verkettete `.replace().replace()`, Destrukturierung) zur manuellen Überprüfung. Der Bericht enthält Ersetzungsvorschläge und Importe, wo er den Quelltext auflösen kann. Nicht unterstützte Wörterbuchblätter werden separat gemeldet.
5. Standardmäßig Trockenlauf. Übergeben Sie `--write`, um die Kataloginitialisierung und sichere Umschreibungen anzuwenden. Der Bericht wird immer geschrieben. Er enthält Bereinigungskandidaten, neue Katalogschlüssel und ein Beispiel für einen Laufzeit-Bootstrap.

<a id="migrate-your-project"></a>
## Projekt migrieren

1. Installieren Sie `ai-i18n-tools` (siehe [Installation](/de/guide/installation)). Falls Ihr Projekt noch keine `ai-i18n-tools.config.json` besitzt, erstellen Sie eine:

   ```bash
   ai-i18n-tools init -P gemini
   ```

Passen Sie `sourceLocale` und `targetLocales` an die Locales an, die bereits in Ihren Intlayer-Wörterbüchern vorhanden sind, und legen Sie `ui.sourceRoots`, `ui.stringsJson` und `ui.flatOutputDir` so fest, dass sie auf die Quell- und gewünschten Katalogpfade Ihrer App verweisen — dieselben Schlüssel, die `translate-ui` verwendet, siehe [UI-Strings — Schritt 1: Initialisieren](/de/guide/ui-strings/#step-1-initialise).
2. Zunächst ein Probelauf: `ai-i18n-tools migrate-intlayer` (ohne `--write`). Lesen Sie `migrate-intlayer-report.md`, um zu sehen, was gefunden wird und welche Aufrufstellen vor etwaigen Dateiänderungen einer manuellen Überprüfung bedürfen.
3. Führen Sie `ai-i18n-tools migrate-intlayer --write` aus, um `ui.stringsJson` / `ui.flatOutputDir` zu befüllen und die unbedenklichen Aufrufstellen umzuschreiben.
4. Übergeben Sie den neu generierten Bericht `migrate-intlayer-report.md` an einen KI-Coding-Agenten (empfohlen) oder arbeiten Sie ihn selbst ab, indem Sie diesen Schritten folgen:

- Überprüfen Sie sowohl **Manuelle Überprüfung** als auch **Nicht unterstützte Wörterbuchblätter**, selbst wenn jede erkannte Aufrufstelle umgeschrieben wurde. Portieren Sie nicht unterstützte Inhalte, ohne Verhalten oder bestehende Übersetzungen zu verlieren. Wenn eine Zuordnung unaufgelöst ist, behalten Sie das Wörterbuch und den abhängigen Code bei und stoppen Sie vor der Bereinigung oder Extraktion.
   - Suchen Sie nach Konsumenten außerhalb der gescannten Pfade. Entfernen Sie nur bestätigte ungenutzte Wörterbuchdateien, Hooks und Provider.
   - Führen Sie den Bootstrap in das i18n-Modul Ihrer App zusammen, wobei die bestehende Initialisierung erhalten bleibt. In der Locale-Steuerung erwarten Sie `loadLocale(next)` und dann `i18n.changeLanguage(next)` – der erste Aufruf registriert nur das Flat-Bundle.
   - Führen Sie `ai-i18n-tools extract` immer vor dem Build aus. Es schreibt `ui-languages.json`, das der Bootstrap importiert, selbst wenn keine neue Zeichenfolge hinzugefügt wurde. Überprüfen Sie den Katalog-Diff. Führen Sie `ai-i18n-tools translate-ui` nur bei fehlenden Übersetzungen aus, wenn dies autorisiert ist. Ein vollständiger `sync` könnte auch nicht verwandte Dateien übersetzen, einschließlich des Standard-README-Blocks.
   - Testen Sie die Quell-Locale und eine migrierte Locale. Sobald nichts mehr `intlayer` oder `react-intlayer` importiert, entfernen Sie diese Abhängigkeiten und erstellen Sie neu.

<a id="run-the-example"></a>
## Beispiel ausführen

Die obigen Schritte gelten für jedes Intlayer-Projekt. Das Beispiel [intlayer-migration](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/intlayer-migration) führt sie an einer kleinen Vite + React-App mit einfachen (automatisch umschreibbaren) und komplexen (manuell zu überprüfenden) Fällen durch, sodass Sie den Bericht und den Runtime-Bootstrap sehen können, bevor Sie es mit Ihrem eigenen Code versuchen. `intlayer-pristine/` wird niemals geändert; `src/` ist die Arbeitskopie.

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
pnpm reset
pnpm migrate:dry
pnpm migrate:write
```

Übergeben Sie `migrate-intlayer-report.md` an einen KI-Codierungsagenten (oder bearbeiten Sie die markierten Dateien selbst). Passen Sie das Laufzeitmodul des Berichts für `src/i18n.ts` an und befolgen Sie die oben genannten Bereinigungsprüfungen. Das Übersetzungs-Skript des Beispiels kann Ihren Provider aufrufen.

```bash
pnpm i18n:sync
pnpm dev
```

`pnpm i18n:sync` führt zuerst `extract` aus, wodurch `ui-languages.json` erstellt wird. Der Bootstrap importiert diese Datei, starten Sie die App daher erst nach der Extraktion. Bearbeiten Sie `strings.json`, die flachen Locale-Dateien oder `ui-languages.json` nicht manuell.

`pnpm reset` kopiert `intlayer-pristine/` zurück über `src/` und löscht generierte Kataloge, damit Sie von vorne beginnen können.

Vollständige Anleitung: [examples/intlayer-migration/README.md](https://github.com/wsj-br/ai-i18n-tools/blob/main/examples/intlayer-migration/README.md).

<a id="command"></a>
## Befehl

```bash
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
```

Erfordert `ui.stringsJson` und `ui.flatOutputDir` in der Konfiguration (wie `translate-ui`). Ruft kein LLM auf.

| Option | Bedeutung |
| --- | --- |
| `[paths...]` | Zu scannende Dateien/Verzeichnisse/Globs (Standard: `ui.sourceRoots`) |
| `--write` | Katalog füllen und sichere Aufrufstellen umschreiben (Standard: Trockenlauf) |
| `--report <path>` | Berichtspfad (Standard: `migrate-intlayer-report.md`) |
| `--content-glob <glob>` | Wörterbuch-Dateinamen-Glob (Standard: `**/*.content.ts`) |
| `--t-import <specifier>` | Import-Spezifizierer für generiertes `t()` (Standard: relatives `./i18n`, falls `src/i18n.ts` existiert, ansonsten `i18next`) |

Nach `--write` folgen Sie [Ihr Projekt migrieren](#migrate-your-project). Bearbeiten Sie `strings.json`, die flachen Locale-Dateien oder `ui-languages.json` nicht manuell.

**Siehe auch:** [CLI – UI-Zeichenfolgen](/de/reference/cli-commands/ui-strings#migrate-intlayer), [i18next verdrahten](/de/guide/ui-strings/i18next-runtime)
