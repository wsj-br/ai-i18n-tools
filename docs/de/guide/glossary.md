<a id="glossary"></a>
# Glossar

Das Glossar gewährleistet eine konsistente Produktterminologie über alle Übersetzungen hinweg. Benutzer können die Übersetzung eines Begriffs in einer oder mehreren Sprachen definieren, wodurch das KI-Modell diese vordefinierte Übersetzung verwenden kann, anstatt selbst eine auszuwählen. Es kann auch verwendet werden, um bestimmte Begriffe, wie Produktnamen, bei der Übersetzung in andere Sprachen unverändert beizubehalten.

Zwei Arten von Vorgaben werden an das Modell gesendet:

- **Begriffszeilen** in `glossary.userGlossary` (und für Dokumentation, JSON und SVG vorhandene UI-Übersetzungen aus jedem `ui`-Block, bei dem `uiGlossary` aktiviert ist). Eine Zeile wird nur dann aufgenommen, wenn der entsprechende Quellbegriff im zu übersetzenden Text vorkommt.
- **Projektkontextdateien** in `glossary.contextFiles`. Das vollständige Briefing wird in jeden UI-, Dokumentations-, JSON-, SVG- und Korrekturlese-Prompt eingefügt. Dieser Abschnitt folgt [unten](#project-context-files).

<a id="how-the-glossary-works"></a>
## Funktionsweise des Glossars

<a id="where-terms-come-from"></a>
### Herkunft der Begriffe

| Quelle | Konfiguration | Verwendet von |
| --- | --- | --- |
| UI-Kataloge | `ui[].uiGlossary` (boolesch, Standard `true`) — `stringsJson` dieses Blocks | `translate-docs`, `translate-json`, `translate-svg` |
| Benutzer-CSV | `glossary.userGlossary` | `translate-ui`, `proofread-ui`, `translate-docs`, `translate-json`, `translate-svg` |

`init` verweist `glossary.userGlossary` auf `glossary-user.csv` und erstellt diese Datei nicht. Führen Sie `glossary-generate` aus, wenn sie fehlt, und tragen Sie Domänenbegriffe darin ein, vor dem ersten `translate-ui`. Eine zweite Übersetzung einer unveränderten Zeichenfolge kann anders formuliert sein. Das Glossar sorgt dafür, dass die beiden Durchläufe übereinstimmen.

Ein Block mit `uiGlossary: true` verwendet die bereits in seinem `strings.json` gespeicherten Übersetzungen als Hinweise, damit Dokumentation, JSON und SVG mit der UI synchron bleiben. `translate-ui` und `proofread-ui` lesen diese Kataloge nicht — sie beziehen Hinweise ausschließlich aus der Benutzer-CSV, damit eine fehlerhafte UI-Übersetzung nicht als bevorzugter Begriff zurück in den Prozess gelangt. Setzen Sie `uiGlossary` auf `false` für einen Block, der andere Pipelines nicht beeinflussen soll. Wenn mehrere Blöcke denselben Quellbegriff verwenden, füllt der erste Block eine Locale auf, und nachfolgende Blöcke ergänzen nur die noch fehlenden Locales. Die Benutzer-CSV hat stets Vorrang vor allen UI-Katalogen. Eine Zeile, deren `locale` ein spezifischer Code ist, ersetzt sowohl die `*`-Zeile als auch die Übersetzung aus dem UI-Katalog für diese Locale. Ein `locale` von `*` wendet dieselbe Übersetzung auf alle Ziel-Locales an, für die noch keine Übersetzung aus einem UI-Katalog vorliegt.

Kompakte Abkürzungen für UI-Bezeichnungen (ein abschließender Punkt wie `Alm.` oder eine kurze Kompression in einem einzelnen Token wie `Size` → `Tam`) bleiben für die UI-Übersetzung verfügbar. Dokumentations-Prompts überspringen sie, damit sie Modelle nicht dazu verleiten, erfundene <code v-pre>{{…}}</code>-Tokens in Markdown oder MDX zu erzeugen.

Ein mehrteiliges Präfix, das von zwei oder mehr Katalogschlüsseln gemeinsam genutzt wird, wird als eigener Begriff hinzugefügt, wenn dieses Präfix nicht bereits ein Schlüssel ist. Für jedes Gebietsschema ist die Übersetzung der gemeinsame Anfang dieser Katalogübersetzungen, an einer Wortgrenze abgeschnitten, und nur wenn dieser gemeinsame Anfang mindestens vier Zeichen lang ist. `Cursor Models run out` und `Cursor Models at renewal` können `Cursor Models` ergeben, wenn beide deutschen Zeichenfolgen mit `Cursor-Modelle` beginnen. Eine Benutzer-CSV-Zeile für dieselbe Quelle ersetzt diese vorab generierte Übersetzung.

<a id="when-a-term-is-sent"></a>
### Wann ein Begriff gesendet wird

Der Abgleich erfolgt ohne Berücksichtigung der Groß-/Kleinschreibung und endet an einer Wortgrenze (Leerzeichen oder Satzzeichen). Längere Begriffe werden bevorzugt, und überlappende Treffer werden verworfen. Wenn ein Begriff im aktuellen Batch übereinstimmt, erhält der Prompt einen Hinweis wie `"dashboard" → "Tableau"`. Enthält diese Zeile eine **Kontext**-Notiz, wird die Notiz nur für diesen Treffer angehängt.

**Kontext** sind Nutzungshinweise in der Ausgangssprache (was der Begriff bedeutet oder wie er zu verwenden ist). Es ist keine Übersetzung. Das Ändern einer **Kontext**-Notiz oder jeglichen `glossary.contextFiles`-Inhalts aktualisiert zwischengespeicherte Übersetzungen für das betroffene Gebietsschema beim nächsten Durchlauf – Sie benötigen `--force` nicht. Das Ändern nur der bevorzugten **Übersetzung** in einer Zeile, die nicht **Erzwingen** ist, behält den vorhandenen Cache bei, bis Sie `--force` oder `--force-update` übergeben. Eine **Erzwingen**-Zeile (neu, bearbeitet oder gelöscht) führt nur für Segmente, deren Quelle diesen Begriff enthält, zu einem Cache-Miss, und nur wenn der gespeicherte Text die erzwungene Übersetzung noch nicht enthält. Lassen Sie **Kontext** in dieser Zeile für diese eingeschränkte Aktualisierung leer; eine Kontext-Notiz aktualisiert weiterhin das gesamte Gebietsschema. Zeilen, die Sie im Dashboard bearbeitet haben, bleiben als `user-edited`.

Dokument-Prompts leiten den Abgleich mit Glossar-Hinweisen mit einem Hinweis zur erforderlichen Formulierung ein: Zitierte UI-Bezeichnungen müssen die Katalogübersetzung verwenden, und die englische Bezeichnung darf nicht beibehalten werden. Eine zitierte Bezeichnung ist eine vollständige fettgedruckte Spanne, eine Überschrift, die die Bezeichnung ist, ein Markdown-Linktext, der die Bezeichnung ist, Inline-Code oder eine Zeile, die nur aus der Bezeichnung besteht. Der Prompt weist das Modell an, die Katalogformulierung und die umgebende Formatierung beizubehalten und nur die Interpunktion um die Bezeichnung herum zu ändern. Großschreibung innerhalb eines Satzes ist gewöhnliche Prosa, daher kann die Übersetzung flektiert werden (Hindi `Cursor account` kann zu `कर्सर खाते` werden statt der Wörterbuchform `कर्सर खाता`). Diese Prosaregel gilt nicht für zitierte Bezeichnungen. Gebietsschemata, die eine native Schrift erfordern, wie Hindi, weisen das Modell auch an, für den Benutzer sichtbare UI-Bezeichnungen in dieser Schrift zu schreiben; lateinische Schrift bleibt für Platzhalter, Code, URLs, Dateinamen und Glossar-Markennamen zulässig.

Die Markdown-Übersetzung prüft eine UI-Bezeichnung von zwei bis fünf Wörtern, wenn die Quelle sie als vollständige fettgedruckte oder Inline-Code-Spanne, als Überschrift, die die Bezeichnung ist, oder in einer Zeile, die nur aus der Bezeichnung besteht, zitiert. Eine längere fettgedruckte Phrase, die den Begriff enthält, ist ein Hinweis, daher erfordert `**Ask for target language**` nicht die Katalogform von `Target language`. Eine längere Überschrift, die den Begriff enthält, warnt nur, wenn die englische Phrase noch in der übersetzten Überschrift steht; eine Paraphrasierung dieser Überschrift ist ein Hinweis. Ein Dauer-Beispiel wie `1 day`, das die gesamte Inline-Code-Tabellenzelle ist, bleibt ein Hinweis. Ein-Wort-Hinweise können weiterhin flektiert werden. Ein Benutzer-CSV-Hinweis, der keine UI-Bezeichnung ist, bleibt ein Hinweis. Die Prüfung ignoriert die Groß-/Kleinschreibung und sucht nach der Katalogformulierung als Teilzeichenfolge, sodass eine flektierte Form dennoch fehlschlagen kann. Deutsche Zielvorgaben akzeptieren auch die Katalogschreibweise in Großbuchstaben (`Größe` als `GRÖSSE`). Inline-Code wird unverändert wiederhergestellt, daher erfordert eine echte UI-Bezeichnung, die in Backticks auf Englisch belassen wurde, normalerweise eine Änderung der Quellformatierung und keinen weiteren Modell-Neustart. Es versucht die verbleibenden konfigurierten Modelle, bis eines die Katalogformulierung beibehält oder die Modellliste erschöpft ist, und es teilt das Segment bei einem Fehler der Bezeichnung nicht auf. Jeder erneute Versuch mit gesperrter Bezeichnung nennt die fehlende englische Bezeichnung und die erforderliche Katalogübersetzung. Die Glossar-Überprüfung führt dasselbe aus, wenn der zwischengespeicherte Text die Bezeichnung immer noch nicht enthält. Wenn diese Versuche nur bei dieser Prüfung fehlschlagen, behält der Durchlauf den Versuch mit den wenigsten Fehlern bei, schreibt das Dokument und speichert das Segment mit einer Glossar-Bezeichnungs-Warnung zwischen. Der Exit-Code bleibt 0, wenn das einzige Problem diese Warnung ist.

Am Ende von `translate-docs` oder `sync` mit aktivierter Dokumentation gibt die CLI eine projektweite Warnung zur Glossarprüfung aus, selbst wenn jede Datei übersprungen wurde, zum Beispiel `114 open segments (1 new this run) · 3 decisions need review`. Auf `sync` ist diese Warnung Teil der Gesamtzusammenfassung, nachdem jede Pipeline abgeschlossen wurde. Offene Segmente und fehlende Bezeichnungen werden separat gezählt. Der aktuelle Bericht befindet sich unter `glossary-review-current.md` in `cacheDir`. Zeitgestempelte `glossary-review-*.md`-Snapshots bleiben bei Bedarf verfügbar. Überprüfen Sie den Rückstand mit `glossary-review report` (`--json` für Agents) oder über die Registerkarte **Glossary Review** im Dashboard. Wenn Sie nicht jede Zielsprache lesen können, führen Sie `glossary-review check` aus oder verwenden Sie **Ask a model to review** auf dieser Registerkarte. Das konfigurierte Modell klassifiziert jede offene Warnung als falsch-positiv, richtig-positiv oder unsicher, schreibt `glossary-review-llm.md` unter `cacheDir` und gibt eine Zusammenfassungstabelle aus. Übergeben Sie `--model <id>`, um die Überprüfung mit einem Modell durchzuführen; dies entspricht der Auswahl im Modellmenü des Dashboards. Öffnen Sie diesen Markdown-Bericht für den Quelltext, die Übersetzungen und die Begründungen. `glossary-review check` bestätigt vom Modell bestätigte falsch-positive Ergebnisse automatisch, sodass Sie nur bei richtig-positiven und unsicheren Fällen eingreifen müssen. `--no-apply-acks` lässt die falsch-positiven Ergebnisse offen. `--apply-fixes` speichert einen Korrekturvorschlag nur dann, wenn er die übliche Validierung besteht. Unsichere Fälle bleiben offen. Die Aktion **Ask a model to review** im Dashboard zeigt die Urteile weiterhin als Empfehlung an, bis Sie diese bestätigen. Die Prüfung ruft das Modell auf und kann Kosten verursachen.

Eine Bestätigung unterdrückt ein falsch positives Ergebnis für das genaue Dokument, das Gebietsschema, die Quelle, die gewählte Übersetzung und den erwarteten Begriff. Eine Korrektur speichert die genehmigte Formulierung für ein Segment und wird vor dem Cache oder der Modellauswahl angewendet, einschließlich `--force` und einem neuen Checkout. Keine der beiden Aktionen erstellt eine `glossary.labelCheckSkips`-Regel. Eine bestandene Prüfung wird automatisch aufgelöst. Lassen Sie unsichere Fälle offen.

`glossary.labelCheckSkips` bleibt ein Begriff, ein Gebietsschema und ein optionaler Datei-Glob-Verzicht. Jeder Eintrag benennt das englische `term`, das zu überspringende `locales` (`*` bedeutet jedes Gebietsschema) und optionale `files`-Globs. Der Begriff bleibt ein Prompt-Hinweis. `--recheck-glossary-warnings` übersetzt markierte Segmente erneut und löscht die Markierung, wenn die Prüfung nun besteht. `--force` übersetzt sie mit jedem anderen Segment neu und wendet dann jede gespeicherte Korrektur erneut an. Zwischengespeichertes Markdown wird erneut geprüft, wenn die Datei verarbeitet wird (`--force-update`); eine Datei, die die Dateiverfolgung überspringt, bleibt so, wie sie ist, bis ein **Force**-Begriff in dieser Datei in der Ausgabe fehlt, eine gespeicherte Überprüfungsentscheidung eine Ausgabeaktualisierung erfordert oder `--recheck-glossary-warnings` eine Datei öffnet, die ein markiertes Segment enthält. Eine Katalogübersetzung, die von der Quelle abweicht, ist überall dort erforderlich, wo diese Bezeichnung zitiert wird, einschließlich eines übersetzten Produktnamens. Behalten Sie die Quellschreibweise mit einer **Force**-Zeile bei, deren Übersetzung der Quelle entspricht, nur wenn dieser Begriff nicht in einer Überschriften-ID, einem Dateinamen, einer URL, einem eingezäunten Beispiel oder als gewöhnliches Wort vorkommt. Verwenden Sie andernfalls eine nicht erzwungene Zeile und einen **Context**-Hinweis; der Hinweis garantiert die Formulierung nicht.

Gespeicherte Entscheidungen befinden sich in `glossary-review.json` neben der Projektkonfiguration. Committen Sie diese Datei, wenn das Team Bestätigungen und Korrekturen teilen soll. Eine Quellenbearbeitung, Entfernung oder Verschiebung verhindert, dass die alte Entscheidung angewendet wird; hängen Sie sie erst an, nachdem Sie das aktuelle Segment überprüft haben. Das Ändern eines relevanten Glossarbegriffs setzt die entsprechende Korrektur aus, behält die alte Formulierung zur Überprüfung bei und verwendet den neuen Begriff bei der nächsten Übersetzung. `glossary-review audit` scannt die aktuellen Quellen. `glossary-review prune` zeigt eine Vorschau ungenutzter Entscheidungen an und löscht sie nur mit `--yes` nach einem vollständigen Scan.

<a id="force"></a>
### Force

Wenn **Force** `true`, `yes` oder `1` ist, wird der Quellbegriff aus dem Rohsegment entfernt, bevor das Modell ihn sieht, und die bevorzugte Übersetzung wird danach zurückgeschrieben. Dieser Ersetzungsvorgang wird ausgeführt, bevor eingegrenzter Code, Überschriften-IDs, HTML, URLs, Bildpfade und Inline-Code maskiert werden, sodass die Maske den umgeschriebenen Bereich beibehält. `homepage-summary.png` wird zu `Homepage-summary.png`. Die Formulierung ist exakt, kein Vorschlag. Es gilt dieselbe Regel der längsten Übereinstimmung.

Eine Übereinstimmung erfordert Leerzeichen oder Satzzeichen auf beiden Seiten. `-` und `#` qualifizieren sich, daher stimmt ein Begriff innerhalb von Slugs und Dateinamen überein. Bei der Übereinstimmung wird die Groß-/Kleinschreibung ignoriert, daher schreibt das Erzwingen von Homepage auch „the docs homepage“ um. Ein Buchstabe auf einer der beiden Seiten führt zu keiner Übereinstimmung (`gethomepage.dev`).

Erzwingen Sie keinen Begriff, der in einer Überschriften-ID, einem Dateinamen, einer URL, einem eingegrenzten Beispiel oder als gewöhnliches Wort vorkommt. Verwenden Sie eine nicht erzwungene Zeile plus einen **Context**-Hinweis und geben Sie an, dass der Hinweis die Formulierung nicht garantiert. Ein Wort-Hinweis kann weiterhin flektiert werden. Lassen Sie **Force** leer (oder `false`), wenn das Modell die Übersetzung bevorzugen, sie aber dennoch flektieren darf. Lassen Sie in einer **Force**-Zeile **Context** für eine gezielte Aktualisierung leer. Ein **Context**-Hinweis aktualisiert jedes zwischengespeicherte Segment in diesem Gebietsschema.

<a id="generate-a-glossary"></a>
## Ein Glossar erstellen

`glossary-generate` schreibt eine leere CSV-Datei mit der Standard-Kopfzeile. Dabei wird `glossary.userGlossary` aus der Konfiguration verwendet oder `glossary-user.csv`, wenn dieser Schlüssel nicht gesetzt ist. Eine bereits vorhandene Datei wird nicht überschrieben (Exit-Code **1**).

```bash
ai-i18n-tools glossary-generate
# or: ai-i18n-tools glossary-generate -o i18n/glossary.csv
```

Verweisen Sie in der Konfiguration auf die Datei:

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv"
  }
}
```

Sie können die CSV-Glossardatei auch direkt über das Dashboard erstellen. Die erste **Hinzufügen**-Aktion auf der Registerkarte [Glossar](/de/guide/translation-dashboard/glossary) erstellt die Datei, wenn `glossary.userGlossary` angegeben ist und die Datei noch nicht vorhanden ist. Wenn `glossary.autoAddUserEditedToGlossary` auf `true` (die Standardeinstellung) gesetzt ist, kann das Korrigieren eines UI-Strings im Dashboard diese Änderung während des nächsten `translate-ui`-Durchlaufs zur CSV-Datei hinzufügen. Das Dashboard dient auch als Editor für das CSV-Glossar und ermöglicht es Ihnen, Zeilen innerhalb der Benutzeroberfläche hinzuzufügen, zu bearbeiten oder zu filtern.

<a id="csv-columns"></a>
## CSV-Spalten

Kopfzeile:

```text
Original language string,locale,Translation,Force,Context
```

`en` oder `English` wird anstelle von `Original language string` akzeptiert. `Notes` wird anstelle von `Context` akzeptiert. Um einer bestehenden Datei **Force** oder **Context** hinzuzufügen, fügen Sie diese Spalten zuerst dem Header hinzu. Eine längere Zeile wird abgelehnt.

| Spalte | Bedeutung |
| --- | --- |
| **Ausgangssprachlicher Begriff** | Quellbegriff oder -phrase in der Ausgangssprache |
| **locale** | Zielgebietsschema-Code oder `*` für jedes Ziel |
| **Übersetzung** | Bevorzugte Übersetzung |
| **Force** | `true`, `yes` oder `1`, um diesen Wortlaut zu erzwingen; andernfalls ein Hinweis |
| **Context** | Optionale Erklärung in der Ausgangssprache. Wird nur gesendet, wenn dieser Begriff übereinstimmt |

<a id="examples"></a>
## Beispiele

Ein Produktbegriff für jedes Gebietsschema, eine erzwungene deutsche Bezeichnung und eine französische Zeile, die ein Wort erklärt, das das Modell wörtlich nehmen könnte:

```csv
"Original language string","locale","Translation","Force","Context"
"dashboard","*","Tableau","false","The analytics home, not a vehicle panel"
"Save","de","Speichern","true",""
"workspace","fr","espace de travail","false","A user's project container, not an office"
```

Kombiniert mit einer Projektübersicht:

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"],
    "contextMaxChars": 12000
  }
}
```

Feldreferenz: [`glossary` in Configuration](/de/reference/configuration#glossary). Befehlsreferenz: [`glossary-generate`](/de/reference/cli-commands/tools#glossary-generate) und [`glossary-review`](/de/reference/cli-commands/tools#glossary-review).

<a id="project-context-files"></a>
## Projektkontextdateien

`glossary.contextFiles` ist für produktbezogene Anleitungen gedacht, die nicht in eine einzelne CSV-Zeile gehören: Was das Produkt ist, für wen es bestimmt ist, der Ton und Begriffe, die leicht falsch übersetzt werden können. Konfigurieren Sie eine oder mehrere cwd-relative `.md`- / `.txt`-Dateien; diese werden in der angegebenen Reihenfolge zusammengeführt und in jede UI-, Dokumentations-, JSON-, SVG- und Korrekturaufforderung eingefügt.

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"]
  }
}
```

Verfassen Sie das Briefing im **Quellgebietsschema**, halten Sie es deutlich unter `glossary.contextMaxChars` (Standard `12000`) und speichern Sie es außerhalb von `docs[].contentPaths`, es sei denn, Sie möchten auch diese Datei übersetzen lassen. Siehe [`glossary` in der Konfiguration](/de/reference/configuration#glossary).

<a id="generate-a-context-file-with-an-ai-agent"></a>
### Kontextdatei mit einem KI-Agenten generieren

Bitten Sie einen Agenten (Cursor, Claude Code, Copilot und ähnliche), das Repository zu lesen und das Briefing zu verfassen. Fügen Sie eine Aufforderung wie diese ein:

```text
Create a translation-context Markdown file for this repository at i18n/product-context.md.

This file is injected verbatim into every ai-i18n-tools translation prompt (UI strings, docs, JSON, SVG, proofread). It must stay in the source language of the project (do not translate it). Translators already receive a glossary of preferred term mappings; this file should explain meaning, audience, and register — not duplicate every glossary row.

Requirements:
- Concise: aim for 1–4 KB, hard limit 8000 characters. No full manuals, README dumps, or changelog history.
- Source-language only. Short headings, bullet lists, and a few example sentences are enough.
- No secrets, API keys, credentials, personal data, internal URLs, or unpublished commercial figures.
- Do not invent product facts. If something is unclear, omit it or mark it as unknown.
- Do not put this file under a path that is also listed in docs[].contentPaths.

Cover, in this order:
1. Product in one paragraph: what it is, who uses it, and the default tone (formal / informal / technical).
2. Domain and disambiguation: terms that look ordinary in English but have a product-specific meaning (for example “dashboard” as an analytics home, not a vehicle panel).
3. Features or areas that change register (billing vs. onboarding vs. admin).
4. Things translators must preserve exactly: brand names, CLI flags, config keys, code identifiers, placeholder tokens.
5. Locale notes only when they affect meaning for every target (for example “use formal you”). Do not list per-locale translations here.

Write only the Markdown file. Afterward, remind me to add it to glossary.contextFiles in ai-i18n-tools.config.json if it is not already listed.
```

Überprüfen Sie die Datei vor dem nächsten `sync`- / `translate-*`-Lauf. Das Ändern der Datei macht zwischengespeicherte Übersetzungen für jedes Gebietsschema in diesem Lauf ungültig. Halten Sie das Briefing daher stabil, sobald die Qualität gut ist.
