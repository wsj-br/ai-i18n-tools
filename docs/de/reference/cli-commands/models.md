<a id="cli--models--languages"></a>
# CLI – Modelle & Sprachen

<a id="check-models"></a>
### `check-models`

**Synopsis:** `ai-i18n-tools check-models [--refresh]`

Validieren Sie jede konfigurierte Modell-ID anhand der `GET /models`-Liste des aktiven Providers (Zugehörigkeit und `expiration_date`). Erfordert den API-Schlüssel des Providers (keiner für schlüssellose Provider wie Ollama). Beendet den Vorgang mit einem Status ungleich null, wenn eine konfigurierte ID fehlt oder abgelaufen ist, und berücksichtigt das aufgelöste Anfrage-Timeout (`requestTimeout` oder `requestTimeoutMs` beim Provider, andernfalls der Wert auf oberster Ebene). Wenn der Provider Preise zurückgibt (z. B. OpenRouter), werden auch die USD pro 1 Mio. Token für Prompt/Completion angezeigt. Jede gültige Zeile zeigt außerdem `index`, denselben Qualitätsindex wie [`suggest-models`](#suggest-models) (languagebench ChrF und Arena Score, multipliziert mit 100, eine Dezimalstelle), bewertet über die Chat-Modelle im Katalog, den dieser Befehl geladen hat. Eine Zeile, die nicht bewertet ist oder weder ChrF noch Arena aufweist, zeigt `—`. Wenn `providers.cheaperinference.zeroDataRetention` auf „true“ gesetzt ist, verwendet die Prüfung `GET /v1/models?zdr=true` und lässt eine ID fehlschlagen, die im Katalog fehlt.

Bei OpenRouter kann eine aufgeführte ID ohne `expiration_date` dennoch unbrauchbar sein. `GET /models` behält die Zeile, den Preis und die API-Routen bei, während `GET /models/<id>/endpoints` die Liste der Anbieter ist, die das Modell tatsächlich bereitstellen. Eine leere Liste entspricht dem Fehler, den der Chat zurückgibt („kein Anbieter stellt dieses Modell mehr bereit“). `check-models` fordert an, dass Endpunkte für jede konfigurierte ID dokumentiert werden, die aufgeführt und nicht abgelaufen ist, und beendet den Vorgang mit einem Status ungleich null, wenn die Liste leer ist oder die Anfrage fehlschlägt. Die aufgelöste ID wird ausgegeben, wenn OpenRouter den Slug umschreibt. `doctor` meldet dasselbe Ergebnis. `list-models`, `suggest-models` (einschließlich der Registerkarte „Modelle“ im Dashboard) und der Filter, der vor der Übersetzung ausgeführt wird, verwenden dieselbe Prüfung: Diese Befehle lassen die ID weg, anstatt den Prozess abzubrechen. Rollierende Aliase (`~…`), `openrouter/…`-Router und Zeilen mit dem Preis `-1` werden nicht geprüft, da dieses Endpunktdokument kein Anbieterverzeichnis ist und der Chat die ID weiterhin akzeptiert. Eine erfolgreiche Anbieterprüfung wird ab `<cacheDir>/openrouter-serving-providers.json` (normalerweise `.translation-cache/openrouter-serving-providers.json`) für sechs Stunden zwischengespeichert. `list-models`, `suggest-models`, `check-models`, `doctor` und der Filter, der vor der Übersetzung ausgeführt wird, nutzen diese Datei gemeinsam. Eine ID, die fehlt oder älter als sechs Stunden ist, wird erneut geprüft. Eine fehlgeschlagene Prüfung wird nicht gespeichert. `--refresh` auf `list-models`, `check-models` und `suggest-models` prüft erneut. `GET /models` wird weiterhin jedes Mal angefordert, sodass Preise und neue Zeilen aktuell bleiben. Andere Anbieter verfügen nicht über diese Endpunktliste, daher bleiben sie bei der Katalogmitgliedschaft und `expiration_date`.

**Wichtige Optionen:** `--refresh`

**Siehe auch:** [KI-Modelle](/de/guide/ai-models#check-models), [LLM-Anbieter](/de/guide/providers-and-models)

---

<a id="list-models"></a>
### `list-models`

**Synopsis:** `ai-i18n-tools list-models [--refresh]`

Listet jedes Modell auf, das der aktive Provider über seine `GET /models`-Liste bewirbt (sortiert nach ID; der aktive Provider folgt dem Konfigurationsschlüssel `provider`, Überschreibung mit `-P` / `--provider`). Erfordert den API-Schlüssel des Providers (keiner für schlüssellose Provider wie Ollama). Wenn der Provider Preise zurückgibt (z. B. OpenRouter), werden auch die USD pro 1 Mio. Token für Prompt/Completion angezeigt und Einträge nach `expiration_date` markiert. Jede Zeile zeigt außerdem `index`, denselben Qualitätsindex wie [`suggest-models`](#suggest-models), bewertet über diese Liste. Eine abgelaufene Zeile, eine Nicht-Chat-Zeile oder eine Zeile ohne ChrF oder Arena zeigt `—`. Wenn `providers.cheaperinference.zeroDataRetention` auf „true“ gesetzt ist, ist die Liste `GET /v1/models?zdr=true`. Bei OpenRouter wird eine ID, die zwar noch gelistet ist, deren Provider-Liste jedoch leer ist, ausgelassen. Eine Endpunkt-Anfrage, die fehlschlägt, behält diese ID bei und gibt an, dass die Prüfung nicht abgeschlossen wurde. Siehe [check-models](#check-models) für die Router, die diese Prüfung überspringt.

**Wichtige Optionen:** `--refresh`, `-P` / `--provider`

**Siehe auch:** [KI-Modelle](/de/guide/ai-models#list-models), [LLM-Anbieter](/de/guide/providers-and-models)

---

<a id="suggest-models"></a>
### `suggest-models`

**Synopsis:** `ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]`

Rangieren Sie die Chat-Modelle des aktiven Anbieters und geben Sie die besten (Standard 8) aus. Die Tabellenspalten sind der Reihe nach: Rang, Modell-ID, Index (Qualitätsbewertung mal 100, eine Dezimalstelle), gemessener languagebench ChrF, gemessener Arena Score, Eingabepreis, Ausgabepreis, Blended Price in USD pro 1 Million Tokens und Frontier-Tier. Eine fehlende Messung ist `—`. Der Befehl benötigt den API-Schlüssel dieses Anbieters (keinen für schlüssellose Anbieter wie Ollama). Der aktive Anbieter folgt der Konfiguration `provider`; überschreiben Sie diese mit `-P` / `--provider`.

Kandidaten stammen aus der `GET /models`-Liste des Anbieters. Wenn `providers.cheaperinference.zeroDataRetention` auf „true“ gesetzt ist, wird diese Anfrage `GET /v1/models?zdr=true`. Abgelaufene Zeilen und Nicht-Chat-Zeilen (Embeddings, Sprache, Bild, Video, Moderation, Reranker) werden ausgeschlossen. Bei OpenRouter wird eine Zeile, deren Anbieterliste leer ist oder deren Anbieterprüfung fehlschlägt, vor der Rangfolge ausgeschlossen, sodass sie nicht von `--apply` gedruckt oder geschrieben werden kann. Diese Auslassung erfolgt ohne Fehlermeldung. Siehe [check-models](#check-models) für die Router, bei denen diese Prüfung übersprungen wird. Wenn die Kataloganfrage fehlschlägt, wird der Befehl mit dem Exit-Code 1 beendet.

Der Index bezieht sich nur auf die Qualität: languagebench ChrF und Arena Score. Der Preis ist nicht Teil des Index. OpenRouter `:batch`-, `:free`- und `:tee`-IDs verwenden die Scores des Basismodells, ebenso wie GPT-5.6- und GPT-6-`-pro`-IDs. `--quality` ist der Standardwert. Die Sortierung erfolgt nach Index, dann nach günstigerem Mischpreis, wenn zwei Modelle denselben Index aufweisen. `--price` listet die Pareto-Frontier von Qualität und Preis auf, beginnend mit dem günstigsten Modell. Ein Modell gilt als dominiert, wenn ein anderes Modell nicht mehr kostet und mindestens denselben Index aufweist sowie strikt günstiger oder strikt höher im Index ist. Ein exaktes Unentschieden bei Mischpreis und Index teilt sich die Stufe. Nicht dominierte Modelle sind Stufe 1, dann Stufe 2 usw. Die Stufe entspricht dieser Tiefe, nicht dem Abstand zum besten Index. Modelle ohne Preis und Modelle unterhalb der Qualitätsuntergrenze folgen der Frontier. Die Übergabe beider Flags führt zu einem Fehler. Wenn keines der beiden übergeben wird, gilt die Qualität. Optionale `modelSuggestion`-Gewichtungen in der Konfiguration ersetzen den ChrF/Arena-Mix und die Qualitätsuntergrenze beider Profile. Siehe [Configuration](/de/reference/configuration#modelsuggestion-optional). Dasselbe Ranking wird vom [Dashboard-Tab „Models“](/de/guide/translation-dashboard/models) verwendet.

ChrF ist der Mittelwert der languagebench-Zeilen `translation_from` und `translation_to`, deren Metrik `chrf` ist, begrenzt auf die `sourceLocale` und `targetLocales` dieses Projekts. Gebietsschemas werden einem languagebench-Sprachcode zugeordnet (dem primären Subtag, mit einigen Aliasen wie `pt-BR` zu `pt` und `zh-Hant` zu `zh` und `yue`). Ein leeres Set verwendet `en`. Arena ist der LMArena-Gesamt-Arena-Score, nicht Elo.

`--locales` akzeptiert eine durch Kommas getrennte Liste von Ziellokalen, zum Beispiel `hi,zh-Hans`. Jedes Gebietsschema erhält eine eigene Tabelle. ChrF für diese Tabelle ist nur languagebench `translation_to`: Übersetzung in die Sprachcodes des Gebietsschemas aus der Mischung der Partnersprachen von languagebench. Es handelt sich nicht um eine Bewertung vom Quellgebietsschema dieses Projekts in das Zielgebietsschema. `zh-Hans` verwendet `zh`. `zh-Hant` verwendet `zh` und `yue`. Arena bleibt der allgemeine Arena Score. Der projektweite Index, der verwendet wird, wenn `--locales` weggelassen wird, bildet weiterhin den Durchschnitt beider Richtungen. Ein weggelassenes `--top` entspricht in diesem Modus 3 und andernfalls 8. Ein explizites `--top` gilt für jedes Gebietsschema. Die Preis- und Delta-Filter gelten für jede Liste. Die Überschrift nennt das Gebietsschema und die Codes, zum Beispiel `zh-Hant (into zh, yue)`. `--locales` kann nicht mit `--list` kombiniert werden. Ein doppeltes Gebietsschema führt zu einem Fehler. Ein Gebietsschema ohne Into-Language-ChrF wird dennoch gedruckt, mit einer Warnung, dass der Index nur Arena-basiert ist.

Der Blended Price beträgt `(3 × input + output) / 4` USD pro 1 Million Tokens. Seine Quelle wird in dieser Reihenfolge aufgelöst: ein nicht-null Katalogpreis, dann models.dev Eingabe- und Ausgabepreise, dann die einzelne Kostenangabe von languagebench. Ein Katalogpreis von `0` ist unbepreist, nicht kostenlos. Ein unbekannter Preis ändert den Index nicht. Bei `--quality` sortiert es zuletzt unter gleichen Indizes. Bei `--price` kommt ein unbepreistes Modell, das die Untergrenze überschreitet, nach jedem Frontier-Tier.

Ein fehlender ChrF sortiert unterhalb der Qualitätsuntergrenze. Die Platzhalterwerte `0.35` und `0.45`, die verwendet werden, wenn ChrF oder Arena fehlen, beeinflussen nur den Index; die Tabelle gibt stattdessen `—` aus. Die Spalte `frontier` ist `1` für ein undominiertes, bepreistes Modell, das die Untergrenze überschreitet, `2` für den nächsten Tier und `—`, wenn das Modell keinen Preis hat, unterhalb der Untergrenze liegt oder ein Alias ist. Zwei IDs, die ChrF, Arena Score, Eingabepreis und Ausgabepreis teilen, sind Aliase. Die kürzere ID wird beibehalten, und eine ID ohne Datum gewinnt gegenüber einer datierten (`preview-06-05`, `20241022`). Alias-Zeilen bleiben in der vollständigen Rangliste und werden aus der Tabelle, `--json` und `--apply` weggelassen. `--list` zeigt sie immer noch an. Wenn die ausgegebenen Zeilen ein dominiertes Modell enthalten, benennt eine Zeile unter der Tabelle das Tier-1-Modell, das es übertrifft.

`--quality` platziert Modelle, die die Untergrenze überschreiten, zuerst, dann höhere Indizes, dann einen günstigeren Blended Price. `--top` (Standard `8`, eine Ganzzahl von mindestens 1) begrenzt die Tabelle, das Fragment `--json` und `--apply` zusammen, nach den unten stehenden Filtern.

`--list` gibt dieselben Spalten für die konfigurierten `translationModels` des aktiven Providers in dieser Reihenfolge aus und ignoriert `--top`. Die Rangspalte ist weiterhin der Platz jedes Modells im Gesamtranking. Eine konfigurierte ID, die im Katalog fehlt, abgelaufen ist oder kein Chat-Modell ist, wird weiterhin mit `—` für Messwerte aufgelistet. `--list` kann nicht mit `--apply` kombiniert werden.

Alias-Zeilen werden zuerst entfernt, außer bei `--list`. `--max-price` behält dann Modelle bei, deren gemischter Preis pro 1 Mio. Token kleiner oder gleich diesem USD-Betrag ist. Ein Modell ohne gemischten Preis wird ausgeschlossen. `--max-output` behält dann Modelle bei, deren Ausgabepreis pro 1 Mio. Token kleiner oder gleich diesem USD-Betrag ist. Ein Modell ohne Ausgabepreis wird ausgeschlossen. `--min-delta` geht dann die verbleibenden Zeilen durch und behält ein Modell nur dann bei, wenn sich sein Index vom vorherigen beibehaltenen Modell um mindestens diesen Wert unterscheidet. Das erste verbleibende Modell wird immer beibehalten. Ein Delta von `0` verwirft keine Zeilen. Zeilen ohne Index werden ausgeschlossen, wenn das Delta größer als `0` ist. Die Rangnummern bleiben die aus der vollständigen Liste. Mit `--list` folgt der Durchlauf der `translationModels`-Reihenfolge und behält Aliase bei. Die drei Filter gelten auch für `--json` und `--apply`. Für eine Qualitätsliste, die angewendet werden soll, behalten `--max-price` und `--max-output` ein Fallback innerhalb eines Budgets bei und `--min-delta` verwirft einen kleinen Indexschritt. Eine dominierte Zeile unterhalb der Obergrenze kann verbleiben; die Frontier-Spalte und die Linie unter der Tabelle zeigen dies an. Der [Models tab](/de/guide/translation-dashboard/models) verfügt über dieselben drei Steuerelemente und lässt ebenfalls Aliase aus.

`--json` schreibt dieses Objekt in stdout (fügen Sie es in den Provider-Block ein) und sendet die Tabelle sowie die Attributions-Fußzeile an stderr:

```json
{
  "translationModels": ["model-a", "model-b"]
}
```

Mit `--locales` schreibt `--json` stattdessen dieses Fragment. Ein Gebietsschema ohne Into-Language-ChrF wird ausgelassen:

```json
{
  "localeModels": [{ "locale": "hi", "models": ["model-a", "model-b"] }]
}
```

`--apply` kopiert die aktuelle Konfiguration in eine gleichnamige `ai-i18n-tools.config.{timestamp}.backup.json` (oder `{name}.{timestamp}.backup.json`, wenn `-c` eine andere Datei benennt) und ersetzt dann `providers.<active>.translationModels` durch diese IDs. Bei einer Namenskollision werden `-2`, `-3` usw. vor `.backup.json` hinzugefügt. Wenn das Kopieren fehlschlägt, bleibt die Konfigurationsdatei unverändert. `uiModels` und `localeModels` bleiben unverändert. Bewertungen werden nicht in die Konfigurationsdatei geschrieben. Die Schaltfläche **Update config** im Dashboard auf der Registerkarte **Project** schreibt dieselbe Sicherung.

`--apply` mit `--locales` verwendet dieselbe Sicherung und führt dann ein Upsert für `providers.<active>.localeModels` für die Gebietsschemata durch, die über Into-Language-ChrF verfügen. Eine Übereinstimmung ohne Berücksichtigung der Groß-/Kleinschreibung ersetzt die Modelle dieses Eintrags und behält die gespeicherte Schreibweise bei. Ein neues Gebietsschema wird mit der von Ihnen übergebenen Schreibweise angehängt. `translationModels`, `uiModels` und andere Gebietsschema-Einträge bleiben erhalten. Ein Gebietsschema ohne Into-Language-ChrF wird übersprungen. Wenn ein Gebietsschema übersprungen wird, wird der Befehl nach dem Schreiben der anderen mit dem Exit-Code 1 beendet. Wenn jedes Gebietsschema übersprungen wird, wird die Datei nicht geändert.

OpenRouter-Anbieterprüfungen werden unter `<cacheDir>/openrouter-serving-providers.json` für sechs Stunden zwischengespeichert. `--refresh` prüft diese Katalog-IDs erneut und lädt zudem die unten beschriebenen Benchmark-Dateien neu herunter. `list-models --refresh` und `check-models --refresh` prüfen die Anbieterliste, ohne die Benchmarks neu herunterzuladen. Siehe [check-models](#check-models).

Benchmark-Daten werden für sieben Tage unter `<cacheDir>/benchmark-scores.json` (normalerweise `.translation-cache/benchmark-scores.json`) zwischengespeichert. Die Rohdatensätze werden zur Laufzeit heruntergeladen und sind nicht im Paket enthalten. `--refresh` lädt languagebench, Arena und models.dev erneut herunter. Eine Quelle, die während `--refresh` fehlschlägt, wird nicht aus dem vorherigen Cache gefüllt. Ohne `--refresh` verwendet ein fehlgeschlagener Download den zwischengespeicherten Slice erneut. Wenn languagebench oder Arena fehlschlägt, rankt der Befehl mit dem anderen und gibt an, welche Quelle fehlgeschlagen ist. Wenn beide fehlschlagen, wird mit Exit-Code 1 beendet. Ein models.dev-Fehler lässt die Katalogpreise unverändert. Das Dashboard hat keine Aktualisierungssteuerung; führen Sie `--refresh` über die CLI aus und laden Sie dann den Tab „Modelle“ neu.

Die Fußzeile nennt languagebench (CC BY-SA 4.0), den LMArena Arena Score (CC BY 4.0) und models.dev (MIT).

**Key options:** `--quality`, `--price`, `--top`, `--locales`, `--json`, `--apply`, `--list`, `--max-price`, `--max-output`, `--min-delta`, `--refresh`, `-P` / `--provider`

**Siehe auch:** [KI-Modelle](/de/guide/ai-models), [Registerkarte „Modelle“](/de/guide/translation-dashboard/models)

---

<a id="bench-models"></a>
### `bench-models`

**Zusammenfassung:** `ai-i18n-tools bench-models [--model <ids>] [--text <text> | --file <path>] [--source <locale>] [--target <locale>]`

Benchmarkt jedes konfigurierte Modell, indem es eine Probe in Isolation übersetzt (Single-Modell-Client, keine Fallback-Kette). Gibt eine Tabelle mit Modell-ID, Eingabe-/Ausgabetoken, Wanduhr-Übersetzungszeit und USD-Kosten aus (`—` für Provider, die keine Kosten melden), sowie eine Zeile mit den Gesamtwerten und pro-Modell-Fehlern.

Modelle standardmäßig auf die Vereinigung der `translationModels`-, `uiModels`- und `localeModels`-IDs des aktiven Providers (Überschreiben mit `--model`); die Probe standardmäßig auf einen eingebauten englischen Markdown-Block (Überschreiben mit `--text` / `--file`); Quelle/Ziel standardmäßig auf die Konfiguration `sourceLocale` und die erste `docs[]`-Ziel-Lokale, Fallback auf die oberste Ebene `targetLocales` (Überschreiben mit `--source` / `--target`). Führt Modelle parallel aus, begrenzt durch die Konfiguration `concurrency` (Standard 4); jedes Modell wird dennoch individuell zeitlich bemessen. Erfordert den API-Schlüssel des aktiven Providers.

**Schlüsseloptionen:** `--model`, `--text`, `--file`, `--source`, `--target`

**Siehe auch:** [KI-Modelle](/de/guide/ai-models#bench-models)

---

<a id="list-languages"></a>
### `list-languages`

**Zusammenfassung:** `ai-i18n-tools list-languages [search]`

Listet den mitgelieferten UI-Sprachenkatalog (`data/ui-languages-complete.json`) als lesbare Tabelle (Code, Textrichtung, englischer Name, natürlicher Name) auf. Benötigt keine Konfiguration oder API-Schlüssel. Optional kann ein `search`-Term übergeben werden, um nur Einträge zu behalten, deren Code, natürlicher Name, englischer Name oder Richtung ihn enthalten (groß-/kleinschreibungsunabhängig), z. B. `list-languages portuguese`, `list-languages rtl`, `list-languages zh`.
