<a id="ai-models"></a>
# KI-Modelle

Ein Modell ist ein benanntes System bei Ihrem Anbieter, wie z. B. `google/gemini-2.5-flash` oder `gpt-5-mini`. `init` schreibt eine anfängliche `translationModels`-Liste für den von Ihnen ausgewählten Anbieter. Betrachten Sie diese Liste als Ausgangspunkt.

Wählen Sie die Liste für dieses Projekt mit `suggest-models` aus oder mit derselben Rangliste im Translation-Dashboard unter **Modelle**. Beide erstellen eine Rangliste der Chat-Modelle des aktiven Anbieters anhand veröffentlichter Benchmarks und können das Ergebnis in `translationModels` schreiben. Richten Sie zuerst den Anbieter und seinen API-Schlüssel ein: [LLM-Anbieter](/de/guide/providers-and-models).

<a id="start-with-a-ranked-list"></a>
## Mit einer Rangliste beginnen

<a id="from-the-command-line"></a>
### Über die Befehlszeile

`suggest-models` bewertet die Chat-Modelle, die der aktuelle Anbieter derzeit bereitstellt, und gibt eine kurze Tabelle aus. Der Tab **Models** verwendet dieselbe Liste. Bei OpenRouter wird eine Zeile, die von keinem Anbieter bedient wird oder deren Anbieterprüfung fehlschlägt, vor der Bewertung ausgeschlossen, sodass sie nicht mit `--apply` ausgegeben oder geschrieben werden kann.

```bash
ai-i18n-tools suggest-models
ai-i18n-tools suggest-models --top 10 --max-price 6
```

`--quality` und `--price` bestimmen die Reihenfolge dieser Tabelle. `--quality` ist der Standardwert. Die Übergabe beider Flags führt zu einem Fehler.

Beide Sortierungen halten ein Qualitätsminimum ein. Ein Modell ohne ChrF-Messung sowie jedes Modell, das zu weit unter dem besten gemessenen ChrF-Wert liegt, wird nach den Modellen sortiert, die das Minimum erfüllen. `--quality` verwendet ein strengeres Minimum als `--price`. Die Prozentsätze und die Indexformel finden Sie unter [How the ranking chooses](#how-the-ranking-chooses).

`--quality` sortiert nach dem Index, beginnend mit dem höchsten Wert, und löst Gleichstände mit dem günstigeren Mischpreis auf. Der Index entspricht dem languagebench-ChrF und dem Arena Score, multipliziert mit 100. Ein höherer Index bedeutet eine stärkere Übereinstimmung mit den Sprachen dieses Projekts. In dieser Reihenfolge ist die Spalte [frontier](#reading-the-frontier-column) eine Bezeichnung.

`--price` sortiert nach der [frontier](#reading-the-frontier-column)-Stufe: Stufe 1 von am günstigsten bis am teuersten, dann Stufe 2 auf die gleiche Weise und so weiter. Jeder Schritt in Stufe 1 kostet mehr und hat einen höheren Index.

Die Spalten sind Rang, Modell-ID, Index, gemessener ChrF, gemessener Arena Score, Eingabepreis, Ausgabepreis, Mischpreis in USD pro 1 Mio. Token und Frontier-Stufe. Eine fehlende Messung ist `—`. Eine ID, die den ChrF-Wert, den Arena Score, den Eingabepreis und den Ausgabepreis einer anderen Zeile wiederholt, wird aus dieser Tabelle ausgeschlossen. `--list` gibt sie dennoch aus.

Tragen Sie diese Liste in die Konfiguration ein, wenn die Tabelle korrekt aussieht:

```bash
ai-i18n-tools suggest-models --apply
ai-i18n-tools suggest-models --apply --top 10 --max-price 6
```

`--apply` ersetzt `providers.<active>.translationModels`. Es kopiert zuerst die aktuelle Konfiguration in eine gleichnamige `ai-i18n-tools.config.{timestamp}.backup.json`. `uiModels` und `localeModels` bleiben unverändert.

`--top` (Standardwert 8) gibt an, wie viele IDs die Tabelle und `--apply` enthalten. Die erste ID ist diejenige, die die Übersetzung zuerst versucht.

`--max-price`, `--max-output` und `--min-delta` schränken diese Liste vor `--top` ein. Die Preisobergrenzen halten einen Fallback innerhalb des Budgets. `--min-delta` verwirft ein Modell, dessen Index nur einen kleinen Schritt von dem darüber liegenden Modell entfernt ist.

`--locales hi,zh-Hans` bewertet jede Ziellokalisierung einzeln. Mit `--apply` schreibt es diese IDs in `localeModels`. Der Standardwert für `--top` in diesem Modus ist 3.

Der ChrF für eine Lokalisierung ist der „Into-the-Language“-Score von languagebench (`translation_to`) für die Sprachcodes dieser Lokalisierung. Er mittelt die Übersetzung in diese Sprache aus den Partnersprachen von languagebench, die mehr als die Quell-Lokalisierung dieses Projekts umfassen. Der projektweite Index, der verwendet wird, wenn `--locales` weggelassen wird, mittelt die Übersetzung in die und aus den Sprachen des Projekts. Eine Lokalisierung ohne „Into-Language“-ChrF wird bei `--apply` übersprungen.

<a id="from-the-dashboard"></a>
### Über das Dashboard

Der Tab **Modelle** zeigt dieselbe Rangliste mit einem Kontrollkästchen in jeder Zeile.

```bash
ai-i18n-tools dashboard
```

Öffnen Sie **Models**. **Project** ist die `translationModels`-Liste. **+** fügt einen Lokalisierungs-Tab hinzu, der Modelle für diese Lokalisierung bewertet und `localeModels` schreiben kann.

Wählen Sie **Quality** oder **Price**. **Quality** ist `--quality`. **Price** ist `--price`. Markieren Sie die gewünschten Zeilen. Die markierten Zeilen werden von oben nach unten in der Reihenfolge versucht, die die Übersetzung verwendet.

**Update config** fragt nach einer Bestätigung, schreibt die gleiche Art von Backup und speichert diese Reihenfolge. **Copy JSON** legt das passende JSON-Fragment in die Zwischenablage, falls Sie es lieber selbst einfügen möchten. **Remove locale** löscht diesen `localeModels`-Eintrag.

**Max blended price**, **Max output price** und **Min index delta** entsprechen `--max-price`, `--max-output` und `--min-delta`. Steuerelemente und Spalten: [Models tab](/de/guide/translation-dashboard/models).

<a id="how-the-ranking-chooses"></a>
### Wie die Rangfolge bestimmt wird

Die Liste ist ein Benchmark-Ranking des Live-Chat-Katalogs des Anbieters. Der erste Durchlauf lädt drei öffentliche Datensätze herunter und kann eine Weile dauern. Spätere Durchläufe verwenden den 7-Tage-Cache wieder.

| Signal            | Was es beiträgt                                          | Quelle                                                                                            |
| ----------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| ChrF              | Übersetzungsqualität für die Sprachen Ihres Projekts             | [languagebench](https://huggingface.co/spaces/fair-forward/languagebench) (CC BY-SA 4.0)          |
| Arena Score | Gesamtpräferenz aus Kopf-an-Kopf-Vergleichen | [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0) |
| USD pro 1 Mio. Tokens | Eingabe-, Ausgabe- und kombinierter Preis `(3 × input + output) / 4` | Der Katalog des Anbieters, wenn er Tarife veröffentlicht, andernfalls [models.dev](https://models.dev/) (MIT) |

Aus diesen Signalen leitet die Bewertung zwei Werte für jedes Kandidatenmodell ab: den Index (ChrF und Arena Score) und die [Pareto frontier](https://en.wikipedia.org/wiki/Pareto_frontier)-Stufe (Index im Verhältnis zum Mischpreis).

ChrF verwendet die Übersetzungswerte von languagebench für Ihre `sourceLocale` und `targetLocales`. Locales werden einem languagebench-Sprachcode zugeordnet: dem primären Subtag, mit Aliasen wie `pt-BR` für `pt` sowie `zh-Hant` für `zh` und `yue`. Der Projektindex mittelt die Übersetzung in diese Sprachen hinein und aus ihnen heraus. Ein `--locales`-Ranking verwendet nur die Übersetzung in die ausgewählte Locale. Ein Modell, das diese Sprachen gut übersetzt, rangiert höher als eines, das nur allgemein gut abschneidet.

Embeddings, Bild-, Sprach- und andere Nicht-Chat-Modelle werden übersprungen, ebenso wie IDs, deren Ablaufdatum überschritten ist.

Der Index gewichtet ChrF (Standard 55 %) und Arena Score (Standard 45 %). Jeder Wert wird anhand des höchsten Werts im Chat-Katalog des Anbieters normalisiert, dann kombiniert und auf einer Skala von 0–100 auf eine Dezimalstelle gerundet. Ersatzwerte (`0.35` für ChrF, `0.45` für Arena) füllen eine fehlende Messung innerhalb dieser Summe. Die Tabelle zeigt weiterhin `—` an.

OpenRouter-IDs, die `:batch`, `:free` oder `:tee` hinzufügen, verwenden dieselben ChrF- und Arena-Scores wie die Basis-ID. Die Variante behält ihren eigenen Preis bei. Ab GPT-5.6 ist eine OpenAI-`-pro`-ID dasselbe Modell im Pro-Reasoning-Modus; daher verwendet sie die Scores der Basis-ID, wenn die Benchmarks den `-pro`-Slug nicht separat bewertet haben.

Die Qualitätsuntergrenze ist ein minimaler ChrF-Wert: 70 % des besten ChrF des Kandidatenpools für `--quality` und 60 % für `--price`. Modelle unterhalb dieser Grenze, einschließlich aller Modelle ohne ChrF-Messung, werden nach den Modellen sortiert, die diese Grenze erreichen, und zeigen `—` in der Frontier-Spalte an. Optionale benutzerdefinierte Gewichtungen und Untergrenzen finden Sie unter [`modelSuggestion`](/de/reference/configuration#modelsuggestion-optional).

Zwei IDs, die sich ChrF, Arena Score, Eingabepreis und Ausgabepreis teilen, sind Aliase. Vorschläge behalten die kürzere ID bei, und eine ID ohne Datum wird einer ID mit Datum vorgezogen, wie etwa `preview-06-05` oder `20241022`. Die anderen IDs verbleiben im vollständigen Ranking, sodass `--list` weiterhin einen konfigurierten Alias anzeigen kann. Sie werden aus der Tabelle, `--json` und `--apply` ausgeschlossen.

<a id="reading-the-frontier-column"></a>
#### Lesen der Frontier-Spalte

Die Frontier-Spalte ist eine Stufe. Ein Modell gilt als dominiert, wenn ein anderes Modell nicht mehr kostet (Mischpreis) und mindestens den gleichen Index aufweist sowie strikt günstiger oder strikt höher im Index ist. Die Stufe entspricht der Länge dieser Kette. Zwei Zeilen können `3` und `4` anzeigen und dennoch innerhalb eines Punktes des Stufe-1-Modells liegen, das beide übertrifft. Auf `--quality` ist die Spalte eine Bezeichnung. Auf `--price` ist sie die Sortierreihenfolge.

- `1` bedeutet, dass kein anderes Modell sowohl günstiger als auch höher im Index ist. Auf `--price` verläuft Stufe 1 von am günstigsten bis am teuersten, wobei jeder Schritt mehr kostet und einen höheren Index aufweist. `--min-delta` verbirgt einen Schritt, der nur einen geringen Gewinn bringt.
- `2` bedeutet, dass das Modell dominiert wird, jedoch nur von Stufe-1-Modellen. Die Zeile unter der Tabelle nennt das Stufe-1-Modell, das die jeweilige dominierte Zeile übertrifft. Bewegen Sie den Mauszeiger über den Wert im Dashboard, um dasselbe Modell zu sehen.
- `3` und höher folgen derselben Regel einen Schritt weiter unten.
- `—` bedeutet, dass das Modell keinen Preis hat, unter der Qualitätsuntergrenze liegt oder ein Alias einer anderen Zeile ist. Diese Zeile wird vom Stufenvergleich ausgeschlossen.

Stufe 1 ist eine Effizienzprüfung: Nichts anderes ist sowohl streng günstiger als auch höher bewertet. Eine höhere Stufe kann immer noch auf der Liste stehen. Anbieterdiversität, Ratenbegrenzungen, Latenz und Kontextfenster liegen außerhalb des Index, und ein Fallback von einem anderen Anbieter hilft immer noch, wenn ein Stufe-1-Modell ratenbegrenzt ist oder einen Batch ablehnt. Eine andere ID für dasselbe Modell hilft dabei nicht.

Ein exakter Gleichstand, der kein Alias ist (der gleiche Blended Price und der gleiche Index, mit unterschiedlichen Token-Preisen oder unterschiedlichen Scores), teilt sich die Stufe. Der Index wird wie in der Tabelle gezeigt verglichen, auf eine Dezimalstelle gerundet.

Die Stufen werden über den gesamten Katalog berechnet, daher blenden `--max-price`, `--max-output`, `--min-delta` und `--top` Zeilen aus, ohne sie neu zu nummerieren. Ein Modell, das in der vollständigen Liste Stufe 1 ist, bleibt nach einer Preisobergrenze Stufe 1. `--max-price` verwirft Modelle, die über einem gemischten Budget liegen, und `--max-output` verwirft Modelle, die über einem Ausgabe-Budget liegen. Keines davon entfernt jede dominierte Zeile unter der Obergrenze. Die Frontier-Spalte und die Linie unter der Tabelle zeigen diese an.

`suggest-models --refresh` lädt die Datensätze erneut herunter. Laden Sie danach den Tab **Modelle** neu.

Jedes Flag, einschließlich `--json`, `--list` und die Bewertungsformel: [Modelle vorschlagen](/de/reference/cli-commands/models#suggest-models).

<a id="why-the-list-has-more-than-one-model"></a>
## Warum die Liste mehr als ein Modell enthält

<a id="model-fallback-chain"></a>
### Modell-Fallback-Kette

`translationModels` ist eine geordnete Liste. Die CLI versucht das erste Modell. Bei einer fehlgeschlagenen Anfrage, einer Antwort, die sie nicht parsen kann, oder Text in einem falschen Schriftsystem, versucht sie die nächste ID für diesen Batch.

Eine ID ist ein Single Point of Failure. Ein Modell kann ein Timeout haben, Text zurückgeben, den dieses Tool ablehnt, oder eine Sprache gut und eine andere schlecht übersetzen. Ein häufiger Fall ist romanisiertes Hindi, wo `hi` Devanagari erwartet. Romanisierte Ausgabe wird für Gebietsschemas mit nativer Schrift abgelehnt. Ein Gebietsschema, das romanisiert bleiben soll, benötigt einen expliziten `-Latn`-Untertag, wie zum Beispiel `hi-Latn`.

Deshalb enthält die Liste mehrere IDs, die stärksten zuerst. Die Reihenfolge in der Liste ist die Reihenfolge, in der die Übersetzung versucht wird.

**Auflösungsstufen** (dedupliziert, Reihenfolge beibehalten):

| Pipeline                                     | Reihenfolge                                                     |
| -------------------------------------------- | --------------------------------------------------------- |
| UI (`translate-ui`, Plurale, `proofread-ui`) | `localeModels(locale)` → `uiModels` → `translationModels` |
| Dokumente, JSON, SVG | `localeModels(locale)` → `translationModels` |

Die meisten Projekte setzen nur `translationModels`. Die anderen beiden Listen sind vorhanden, wenn eine Textart oder eine Sprache zuerst verschiedene Modelle ausprobieren soll.

**UI-Zeichenketten.** `uiModels` wird optional nach jeder passenden gebietsschemaspezifischen Überschreibung und vor `translationModels` versucht. UI-Texte sind kurz und sichtbar, daher ist ein stärkeres Modell in dieser Kette eine gängige Aufteilung. `suggest-models --apply` schreibt nur `translationModels`.

**Ein Locale.** Optionales `localeModels` ordnet einen BCP-47-Tag Modellen zu, die zuerst für dieses Locale in jeder Pipeline versucht werden (`pt-br` entspricht `pt-BR`). Japanisch, Koreanisch und Chinesisch schneiden oft besser mit Modellen ab, die für diese Schriften optimiert sind, wie z.B. `z-ai/glm-5.3` und `minimax/minimax-m2.7`, als mit einem allgemeinen Fallback. Wenn kein Eintrag übereinstimmt, gelten nur die oben genannten Pipeline-Stufen.

Beispiel (OpenRouter). Die IDs zeigen die Struktur der drei Listen. Nehmen Sie `translationModels` von `suggest-models` oder dem Tab **Modelle**. Fügen Sie `uiModels` oder `localeModels` hinzu, wenn UI-Text oder ein Locale eine eigene Kette benötigt.

```json
{
  "provider": "openrouter",
  "providers": {
    "openrouter": {
      "translationModels": [
        "google/gemini-2.5-flash",
        "deepseek/deepseek-v4-flash",
        "openai/gpt-5-mini"
      ],
      "uiModels": ["anthropic/claude-sonnet-latest", "openai/gpt-5.4"],
      "localeModels": [
        { "locale": "ja", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "ko", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hans", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hant", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] }
      ]
    }
  }
}
```

Voreingestellte Listen von `init` sowie die Felder `provider` und `providers`: [Configuration](/de/reference/configuration#provider-and-providers).

<a id="check-list-and-benchmark"></a>
## Prüfen, auflisten und benchen

Sobald die Liste in der Konfiguration ist, prüfen diese Befehle sie. Die Übersetzung kann ausgeführt werden, bevor Sie sie verwenden.

<a id="check-models"></a>
### `check-models`

Bestätigt, dass jede konfigurierte ID noch vom aktiven Anbieter angeboten wird.

```bash
ai-i18n-tools check-models
ai-i18n-tools check-models --refresh
```

Es ruft den `GET /models`-Endpunkt des Anbieters auf, prüft jede ID in `translationModels`, `uiModels` und `localeModels`, meldet IDs, die fehlen oder deren `expiration_date` überschritten ist, und beendet den Vorgang mit einem Fehlercode ungleich Null, wenn eine konfigurierte ID ungültig ist. Wenn der Anbieter Preise veröffentlicht (wie OpenRouter und Cheaper Inference), zeigt es auch USD pro 1 Mio. Token an. Jede gültige Zeile enthält `index`, den gleichen Index wie `suggest-models`. Eine Zeile, die nicht gerankt ist oder weder ChrF noch Arena aufweist, zeigt `—` an.

OpenRouter kann eine Zeile beibehalten, nachdem jeder Anbieter die Bereitstellung eingestellt hat. `expiration_date` bleibt leer, und der Chat schlägt dann mit "no provider serves this model anymore" fehl. Die Anbieterliste ist `GET /models/<id>/endpoints`, nicht die Zeile auf `GET /models`. `check-models`, `doctor`, `list-models`, `suggest-models` und der Filter, der vor der Übersetzung ausgeführt wird, verwenden alle diese Anbieterliste.

`check-models` und `doctor` lehnen eine konfigurierte ID ab, deren Liste leer ist. `list-models` und `suggest-models` lassen sie bei den verfügbaren Modellen weg. Rollierende Aliase (`~…`), `openrouter/…`-Router und Zeilen mit dem Preis `-1` bleiben erhalten, da das Dokument dieses Endpunkts kein Anbieterverzeichnis ist und der Chat die ID weiterhin akzeptiert.

Eine erfolgreiche Anbieterprüfung wird ab `<cacheDir>/openrouter-serving-providers.json` für sechs Stunden wiederverwendet. `--refresh` auf `list-models`, `check-models` und `suggest-models` prüft erneut.

<a id="list-models"></a>
### `list-models`

Gibt den vom Anbieter beworbenen Katalog aus, sortiert nach id. Verwenden Sie dies, um eine id nachzuschlagen, die im Ranking ausgelassen wurde. Jede Zeile enthält denselben Index wie `suggest-models`. Bei OpenRouter wird eine id, die zwar noch gelistet ist, aber eine leere Anbieterliste aufweist, weggelassen. Abgelaufene Zeilen bleiben erhalten und sind mit `[expired]` gekennzeichnet, wobei `—` für den Index verwendet wird. Eine Zeile, die weder ChrF noch Arena enthält, zeigt ebenfalls `—` an.

```bash
ai-i18n-tools list-models
ai-i18n-tools list-models --refresh
```

<a id="bench-models"></a>
### `bench-models`

Übersetzt eine Stichprobe durch jedes konfigurierte Modell einzeln und gibt Eingabe- und Ausgabe-Token, die Echtzeit und die USD-Kosten aus. `suggest-models` verwendet die oben veröffentlichten Bewertungen. `bench-models` ruft die Modelle auf, verbraucht also API-Guthaben und zeigt Latenz und Preis in Ihrem Konto an.

```bash
ai-i18n-tools bench-models
```

Jede eindeutige ID von `translationModels`, `uiModels` und `localeModels` läuft ohne Fallback. Überschreiben Sie die Stichprobe oder die IDs für einen spezifischen Vergleich:

```bash
ai-i18n-tools bench-models --text "Hello world" --source en --target de --model openai/gpt-5-mini,google/gemini-2.5-flash
```

Details zum Befehl: [CLI – Modelle und Sprachen](/de/reference/cli-commands/models).

<a id="further-reference"></a>
## Weitere Referenzen

- [LLM-Anbieter](/de/guide/providers-and-models) — Voreinstellungen, API-Schlüssel und Anbieterwechsel mit `-P`.
- [Modelle-Tab](/de/guide/translation-dashboard/models) — dasselbe Ranking im Dashboard.
- [Konfiguration](/de/reference/configuration#provider-and-providers) — `provider`, `providers`, `translationModels`, `uiModels`, `localeModels`, Timeouts und Kostensätze.
- [suggest-models](/de/reference/cli-commands/models#suggest-models) — Flags, Filter und die Bewertungsformel.

::: info Externe Benchmark-Quellen
Die Scores werden aus externen Datenquellen berechnet:

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench) lizenziert unter CC-BY-SA-4.0,
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) lizenziert unter CC-BY-4.0, und
- [models.dev](https://models.dev/) Preise lizenziert unter MIT.
:::
