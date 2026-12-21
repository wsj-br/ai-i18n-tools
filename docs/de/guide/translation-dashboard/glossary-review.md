<a id="glossary-review"></a>
# Glossar-Überprüfung

Der Tab **Glossary Review** überprüft Warnungen zu Glossar-Labels, die bei der Dokumentenübersetzung übrig geblieben sind. Das Badge des Tabs zeigt die Anzahl der offenen Segmente an.

Während `translate-docs` oder `sync` muss ein zitiertes UI-Label mit zwei bis fünf Wörtern in der Übersetzung als Katalogformulierung des Glossars erscheinen. Ein zitiertes Label ist ein vollständiger fettgedruckter Bereich oder ein Inline-Code-Bereich, eine Überschrift, die dem Label entspricht, oder eine Zeile, die nur aus diesem Label besteht. Der Abgleich erfolgt unabhängig von der Groß- und Kleinschreibung und sucht nach der Katalogphrase als Teilzeichenfolge. Deutsch akzeptiert auch die Katalogschreibweise in Großbuchstaben.

Wenn jedes konfigurierte Modell diese Formulierung weiterhin nicht erkennt, wird das Segment dennoch geschrieben und zwischengespeichert, wobei eine Warnung zum Glossar-Label ausgegeben wird. Der Exit-Code bleibt 0. Diese offenen Warnungen bilden den Rückstand, den dieser Tab überprüft. Die Liste deckt das gesamte Projekt ab, einschließlich der Dateien, die beim letzten Übersetzungslauf übersprungen wurden.

Verwenden Sie diesen Tab, wenn eine Übersetzung eine Glossar-Label-Warnung beibehalten hat, wenn Sie ein falsch-positives Ergebnis unterdrücken müssen oder wenn Sie eine genehmigte Formulierung für ein Dokumentensegment speichern möchten.

<a id="views"></a>
## Ansichten

| Ansicht | Zeigt | 
| --- | --- |
| **Offen** | Labels, die die aktuelle Prüfung weiterhin nicht bestehen |
| **Bestätigt** | Falsch-positive Ergebnisse, die für das exakte Dokument, das Gebietsschema, die Quelle, die Übersetzung und den erwarteten Begriff unterdrückt wurden |
| **Korrekturen** | Genehmigte Segmentformulierung |
| **Überprüfung erforderlich** | Entscheidungen, deren Quelle, Übersetzung oder Glossarbegriffe sich geändert haben oder deren Dokumentausgabe noch veraltet ist |

Die Seite gruppiert **View**, **Filters**, **Model review**, **List actions** und **Maintenance**. Auf einem breiten Bildschirm befindet sich **View** neben **Filters** und **Model review** neben **List actions**. Wählen Sie eine Ansicht aus, um die Liste sofort zu wechseln. Filtern Sie weiter nach Gebietsschema, Datei oder Begriff und drücken Sie dann **Apply**, **Enter** oder **Clear**. Jedes geöffnete Element zeigt die Quelle und die aktuelle Übersetzung nebeneinander. Das Hilfesymbol neben der Seitenzusammenfassung öffnet ein breiteres modales Fenster mit Ansichts- und Aktionstabellen.

<a id="actions"></a>
## Aktionen

- **Acknowledge** blendet ein fehlendes Label aus. Ein zweites fehlendes Label im selben Segment bleibt offen.
- **Edit a correction** öffnet ein modales Fenster für den genehmigten Wortlaut und speichert diesen nach der Überprüfung von Struktur, Platzhaltern, Skripten, erzwungenen Begriffen und verbleibenden Labels. Der Quelltext wird in einem schreibgeschützten Feld angezeigt.
- **Accept model suggestion** erscheint nach **Ask a model to review**, wenn diese Karte einen Korrekturvorschlag enthält. Es speichert den Vorschlag nach denselben Validierungsprüfungen als genehmigte Übersetzung.
- **Open in Documentation** wechselt zum Tab **Documentation**, wobei der Quell-Hash und das Gebietsschema der jeweiligen Zeile bereits gefiltert sind.
- Jede offene Karte verfügt über ein Modellmenü und **Retranslate**. Diese Aktion weist das ausgewählte Modell an, das Segment erneut zu übersetzen, und schreibt das Ergebnis in den Cache. Die aktuelle Dokumentdatei bleibt bis zum nächsten `translate-docs` oder `sync` erhalten.
- **Delete translation** befindet sich am Ende der Kartenaktionen. Es entfernt die zwischengespeicherte Übersetzung für diesen Quell-Hash und das Gebietsschema, sodass das nächste `translate-docs` oder `sync` das Modell erneut abfragen kann. Die aktuelle Dokumentdatei bleibt bis zu diesem Durchlauf erhalten. Eine gespeicherte Korrektur der Glossarüberprüfung bleibt so lange gültig, bis Sie sie rückgängig machen.
- **Ask a model to review** befindet sich unter **Model review** in der **Open**-Ansicht. Es sendet die offenen Warnungen an das ausgewählte Modell und bittet um einen Korrekturvorschlag, wenn eine reine Übersetzungsbearbeitung den Katalogtext wiederherstellen kann. Das Menü listet Modelle aus dem OpenRouter-Serving-Provider-Cache auf, die noch einen Provider haben, wie `id ($blended/index)`, zum Beispiel `google/gemma-4-31b-it ($0.25/95.4)`. Neue Prüfungen werden wiederverwendet. Abgelaufene Prüfungen werden aktualisiert. Ein Modell ohne Provider wird ausgelassen. Der Standardwert ist der erste `translationModels`-Eintrag. Die Seite zeigt **Loading glossary review…** während des Ladevorgangs und **Calling the model, please wait for the response…** während die Prüfung läuft. Jede Karte zeigt dann ein Urteil (falsch-positiv, wahr-positiv oder unsicher) sowie den vorgeschlagenen Korrekturvorschlag an, sofern das Modell einen solchen zurückgegeben hat. Der Kopfbereich des Eintrags zeigt zudem das Modell an, das die aktuelle Übersetzung erstellt hat. **Acknowledge model false positives** und **Apply suggested corrections** bleiben ausgeblendet, bis Sie diese Urteile akzeptieren. Die Prüfung schreibt `glossary-review-llm.md` unter `cacheDir` und kann Kosten verursachen.
- **Select all** markiert jede sichtbare Zeile. **Select false positives** erscheint nach einem Modelldurchlauf und markiert Zeilen, die das Modell als falsch-positiv eingestuft hat. **Acknowledge selected** unterdrückt die markierten offenen Warnungen. **Undo selected** erscheint in den Ansichten für gespeicherte Entscheidungen.
- **Undo** entfernt eine gespeicherte Entscheidung. **Undo selected** entfernt die markierten gespeicherten Entscheidungen.
- **Attach to current source** ist nach einer Bearbeitung oder Verschiebung der Quelle erforderlich. Das Dashboard führt keinen Abgleich nach Zeilennummern durch.
- **Audit** und **Preview cleanup** befinden sich unter **Maintenance**. Audit scannt die aktuellen Quellen und gespeicherten Entscheidungen und zeigt das Ergebnis sowie alle Funde unter **Maintenance** an. Preview cleanup listet nicht verwendete Entscheidungen auf und löscht diese erst nach Bestätigung und einem vollständigen Scan. Bewegen Sie den Mauszeiger über diese Schaltflächen sowie über **Undo selected**, um einen kurzen Hinweis zu erhalten.

Diese Aktionen schreiben `glossary-review.json` neben die Projektkonfiguration. Sie erstellen keine `glossary.labelCheckSkips`-Regeln. Führen Sie nach einer Korrektur `translate-docs` oder `sync` aus, um das Dokument zu aktualisieren. Eine gespeicherte Entscheidung entspricht nicht einer neu generierten Datei.

Derselbe Snapshot ist über `ai-i18n-tools glossary-review report` verfügbar. `ai-i18n-tools glossary-review check --model <id>` überprüft mit derselben Modellauswahl wie das Dashboard-Menü. Siehe [Glossary](/de/guide/glossary) und [`glossary-review`](/de/reference/cli-commands/tools#glossary-review).
