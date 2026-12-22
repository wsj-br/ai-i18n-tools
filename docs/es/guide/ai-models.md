<a id="ai-models"></a>
# Modelos de IA

Un modelo es un sistema con nombre en tu proveedor, como `google/gemini-2.5-flash` o `gpt-5-mini`. `init` escribe una lista `translationModels` de inicio para el proveedor que has elegido. Considera esa lista como un punto de partida.

Elige la lista para este proyecto con `suggest-models` o con la misma clasificación en el panel de traducción, en **Modelos**. Ambos clasifican los modelos de chat del proveedor activo a partir de benchmarks publicados y pueden escribir el resultado en `translationModels`. Primero, configura el proveedor y su clave de API: [Proveedores de LLM](/es/guide/providers-and-models).

<a id="start-with-a-ranked-list"></a>
## Empiece con una lista clasificada

<a id="from-the-command-line"></a>
### Desde la línea de comandos

`suggest-models` clasifica los modelos de chat que ofrece actualmente el proveedor activo e imprime una tabla breve. La pestaña **Models** utiliza esa misma lista. Para OpenRouter, una fila que ningún proveedor sirve, o cuyo proveedor no supera la comprobación, se excluye antes de la clasificación, por lo que no se puede imprimir ni escribir con `--apply`.

```bash
ai-i18n-tools suggest-models
ai-i18n-tools suggest-models --top 10 --max-price 6
```

`--quality` y `--price` eligen el orden de esa tabla. `--quality` es el valor predeterminado. Pasar ambos indicadores es un error.

Ambos órdenes mantienen un nivel mínimo de calidad. Un modelo sin medición ChrF, y cualquier modelo demasiado alejado del mejor ChrF medido, se ordena después de los modelos que superan el nivel mínimo. `--quality` utiliza un nivel más estricto que `--price`. Los porcentajes y la fórmula del índice se encuentran en [How the ranking chooses](#how-the-ranking-chooses).

`--quality` ordena por índice, de mayor a menor, y desempata con el precio combinado más económico. El índice es el ChrF de languagebench y la puntuación Arena, multiplicados por 100. Un índice más alto es una mejor coincidencia para los idiomas de este proyecto. En este orden, la columna [frontier](#reading-the-frontier-column) es una etiqueta.

`--price` ordena por nivel de [frontier](#reading-the-frontier-column): nivel 1 del más barato al más caro, luego nivel 2 de la misma manera, y así sucesivamente. Cada paso en el nivel 1 cuesta más y tiene un índice más alto.

Las columnas son rango, id del modelo, índice, ChrF medido, puntuación Arena medida, precio de entrada, precio de salida, precio combinado en USD por 1M de tokens y nivel de frontera. Una medición faltante es `—`. Un id que repite el ChrF, la puntuación Arena, el precio de entrada y el precio de salida de otra fila se excluye de esta tabla. `--list` aún lo imprime.

Escriba esa lista en la configuración cuando la tabla se vea correcta:

```bash
ai-i18n-tools suggest-models --apply
ai-i18n-tools suggest-models --apply --top 10 --max-price 6
```

`--apply` reemplaza a `providers.<active>.translationModels`. Primero copia la configuración actual a un `ai-i18n-tools.config.{timestamp}.backup.json` hermano. `uiModels` y `localeModels` permanecen como están.

`--top` (predeterminado 8) es cuántos ids incluyen la tabla y `--apply`. El primer id es el que la traducción intenta primero.

`--max-price`, `--max-output` y `--min-delta` reducen esa lista antes de `--top`. Los límites de precio mantienen una alternativa dentro del presupuesto. `--min-delta` descarta un modelo cuyo índice está solo a un pequeño paso del que se mantiene por encima.

`--locales hi,zh-Hans` clasifica cada configuración regional de destino por separado. Con `--apply`, escribe esos ids en `localeModels`. El `--top` predeterminado en este modo es 3.

El ChrF para una configuración regional es la puntuación de languagebench hacia el idioma (`translation_to`) para los códigos de idioma de esa configuración regional. Promedia la traducción hacia ese idioma desde los idiomas asociados de languagebench, que incluyen más que la configuración regional de origen de este proyecto. El índice de todo el proyecto, utilizado cuando se omite `--locales`, promedia la traducción hacia y desde los idiomas del proyecto. Una configuración regional sin ChrF hacia el idioma se omite en `--apply`.

<a id="from-the-dashboard"></a>
### Desde el panel de control

La pestaña **Modelos** muestra la misma clasificación, con una casilla de verificación en cada fila.

```bash
ai-i18n-tools dashboard
```

Abra **Models**. **Project** es la lista `translationModels`. **+** añade una pestaña de configuración regional que clasifica los modelos para esa configuración regional y puede escribir `localeModels`.

Elija **Quality** o **Price**. **Quality** es `--quality`. **Price** es `--price`. Marque las filas que desee. Las filas marcadas, de arriba a abajo, son el orden que intentará la traducción.

**Update config** solicita confirmación, escribe el mismo tipo de copia de seguridad y guarda ese orden. **Copy JSON** coloca el fragmento JSON coincidente en el portapapeles cuando prefiera pegarlo usted mismo. **Remove locale** elimina esa entrada `localeModels`.

**Max blended price**, **Max output price** y **Min index delta** coinciden con `--max-price`, `--max-output` y `--min-delta`. Controles y columnas: [Models tab](/es/guide/translation-dashboard/models).

<a id="how-the-ranking-chooses"></a>
### Cómo funciona la clasificación

La lista es una clasificación de referencia del catálogo de chat en vivo del proveedor. La primera ejecución descarga tres conjuntos de datos públicos y puede tardar un tiempo. Las ejecuciones posteriores reutilizan la caché de 7 días.

| Señal            | Qué aporta                                          | Fuente                                                                                            |
| ----------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| ChrF              | Calidad de traducción para los idiomas de su proyecto             | [languagebench](https://huggingface.co/spaces/fair-forward/languagebench) (CC BY-SA 4.0)          |
| Puntuación Arena | Preferencia general de comparaciones directas | [Puntuación Arena de LMArena](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0) |
| USD por 1 millón de tokens | Precio de entrada, salida y combinado `(3 × input + output) / 4` | El catálogo del proveedor cuando publica tarifas; de lo contrario, [models.dev](https://models.dev/) (MIT) |

A partir de estas señales, la clasificación deriva dos valores para cada modelo candidato: el índice (ChrF y puntuación Arena) y el nivel de [Pareto frontier](https://en.wikipedia.org/wiki/Pareto_frontier) (índice frente a precio combinado).

ChrF utiliza las puntuaciones de traducción de languagebench para `sourceLocale` y `targetLocales`. Las configuraciones regionales se asignan a un código de idioma de languagebench: el subetiqueta principal, con alias como `pt-BR` para `pt` y `zh-Hant` para `zh` y `yue`. El índice del proyecto promedia la traducción hacia y desde esos idiomas. Una clasificación `--locales` utiliza solo la traducción a la configuración regional seleccionada. Un modelo que traduce bien esos idiomas supera a uno que solo obtiene buenas puntuaciones en general.

Los modelos de incrustaciones (embeddings), imagen, voz y otros modelos que no son de chat se omiten, al igual que los identificadores que han superado su fecha de caducidad.

El índice pondera ChrF (55% por defecto) y Arena Score (45% por defecto). Cada uno se normaliza respecto a la puntuación más alta en el catálogo de chat del proveedor, luego se combina y se redondea a un decimal en una escala de 0 a 100. Los valores de sustitución (`0.35` para ChrF, `0.45` para Arena) completan una medición faltante dentro de esa suma. La tabla sigue mostrando `—`.

Los identificadores de OpenRouter que añaden `:batch`, `:free` o `:tee` utilizan las mismas puntuaciones ChrF y Arena que el identificador base. La variante mantiene su propio precio. A partir de GPT-5.6, un identificador de OpenAI `-pro` es el mismo modelo en modo de razonamiento pro, por lo que utiliza las puntuaciones del identificador base cuando los benchmarks no puntuaron el slug `-pro` por separado.

El umbral de calidad es un ChrF mínimo: 70% del mejor ChrF del grupo de candidatos para `--quality`, y 60% para `--price`. Los modelos por debajo del umbral, incluido cualquier modelo sin medición de ChrF, se ordenan después de los modelos que lo superan y muestran `—` en la columna de frontera. Las ponderaciones y umbrales personalizados opcionales se encuentran en [`modelSuggestion`](/es/reference/configuration#modelsuggestion-optional).

Dos identificadores que comparten ChrF, Arena Score, precio de entrada y precio de salida son alias. Las sugerencias conservan el identificador más corto, y un identificador sin fecha sobre uno que sí la tiene, como `preview-06-05` o `20241022`. Los otros identificadores permanecen en la clasificación completa, por lo que `--list` aún puede mostrar un alias configurado. Se excluyen de la tabla, `--json` y `--apply`.

<a id="reading-the-frontier-column"></a>
#### Lectura de la columna de frontera

La columna de frontera es un nivel. Un modelo está dominado cuando otro modelo no cuesta más (precio combinado) y tiene al menos el mismo índice, y es estrictamente más barato o tiene un índice estrictamente más alto. El nivel es la longitud de esa cadena. Dos filas pueden mostrar `3` y `4` y aun así situarse a un punto del modelo de nivel 1 que supera a ambos. En `--quality` la columna es una etiqueta. En `--price` es el orden de clasificación.

- `1` significa que ningún otro modelo es a la vez más barato y tiene un índice más alto. En `--price`, el nivel 1 va de más barato a más caro, y cada paso cuesta más y tiene un índice más alto. `--min-delta` oculta un paso que añade solo una pequeña ganancia.
- `2` significa que el modelo está dominado, pero solo por modelos de nivel 1. La línea debajo de la tabla nombra el modelo de nivel 1 que supera a cada fila dominada. Pase el cursor sobre el valor en el panel para ver el mismo modelo.
- `3` y superiores siguen la misma regla un paso más abajo.
- `—` significa que el modelo no tiene precio, está por debajo del umbral de calidad o es un alias de otra fila. Esa fila se excluye de la comparación de niveles.

El nivel 1 es una verificación de eficiencia: nada más es a la vez estrictamente más barato y de mayor puntuación. Un nivel superior aún puede pertenecer a la lista. La diversidad de proveedores, los límites de velocidad, la latencia y la ventana de contexto quedan fuera del índice, y un respaldo de otro proveedor sigue siendo útil cuando un modelo de nivel 1 está limitado por velocidad o rechaza un lote. Otro ID para el mismo modelo no ayuda con eso.

Un empate exacto que no es un alias (el mismo precio combinado y el mismo índice, con diferentes precios de token o diferentes puntuaciones) comparte el nivel. El índice se compara como se muestra en la tabla, redondeado a un decimal.

Los niveles se calculan sobre todo el catálogo, por lo que `--max-price`, `--max-output`, `--min-delta` y `--top` ocultan filas sin volver a numerarlas. Un modelo que es de nivel 1 en la lista completa sigue siendo de nivel 1 después de un límite de precio. `--max-price` elimina los modelos por encima de un presupuesto combinado, y `--max-output` elimina los modelos por encima de un presupuesto de salida. Ninguno elimina todas las filas dominadas por debajo del límite. La columna de frontera y la línea debajo de la tabla muestran esos elementos.

`suggest-models --refresh` vuelve a descargar los conjuntos de datos. Después, vuelve a cargar la pestaña **Modelos**.

Todas las marcas, incluidas `--json`, `--list` y la fórmula de puntuación: [suggest-models](/es/reference/cli-commands/models#suggest-models).

<a id="why-the-list-has-more-than-one-model"></a>
## Por qué la lista contiene más de un modelo

<a id="model-fallback-chain"></a>
### Cadena de reserva de modelos

`translationModels` es una lista ordenada. La CLI prueba el primer modelo. Si una solicitud falla, si recibe una respuesta que no puede analizar o texto en el sistema de escritura incorrecto, prueba el siguiente ID para ese lote.

Un ID es un único punto de fallo. Un modelo puede agotar el tiempo de espera, devolver texto que esta herramienta rechaza, o traducir un idioma bien y otro mal. Un caso común es el hindi romanizado donde `hi` espera Devanagari. La salida romanizada se rechaza para las configuraciones regionales con escritura nativa. Una configuración regional que deba permanecer romanizada necesita una subetiqueta `-Latn` explícita, como `hi-Latn`.

Por eso la lista contiene varios ID, los más fuertes primero. El orden en la lista es el orden que la traducción prueba.

**Niveles de resolución** (deduplicados, orden conservado):

| Canalización                                     | Orden                                                     |
| -------------------------------------------- | --------------------------------------------------------- |
| UI (`translate-ui`, plurales, `proofread-ui`) | `localeModels(locale)` → `uiModels` → `translationModels` |
| Documentos, JSON, SVG | `localeModels(locale)` → `translationModels` |

La mayoría de los proyectos solo establecen `translationModels`. Las otras dos listas existen para cuando un tipo de texto o un idioma deba probar primero modelos diferentes.

**Cadenas de interfaz.** La `uiModels` opcional se intenta después de cualquier anulación por configuración regional coincidente y antes de `translationModels`. El texto de la interfaz es breve y visible, por lo que un modelo más potente en esa cadena es una división común. `suggest-models --apply` escribe solo `translationModels`.

**Una configuración regional.** El `localeModels` opcional asigna una etiqueta BCP-47 a los modelos que se prueban primero para esa configuración regional en todas las canalizaciones (`pt-br` coincide con `pt-BR`). El japonés, el coreano y el chino suelen funcionar mejor con modelos ajustados para esas escrituras, como `z-ai/glm-5.3` y `minimax/minimax-m2.7`, que con un modelo de reserva de uso general. Cuando ninguna entrada coincide, solo se aplican los niveles de canalización superiores.

Ejemplo (OpenRouter). Los ID muestran la forma de las tres listas. Toma `translationModels` de `suggest-models` o de la pestaña **Modelos**. Añade `uiModels` o `localeModels` cuando el texto de la IU o una configuración regional necesiten su propia cadena.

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

Listas preestablecidas de `init`, y los campos `provider` y `providers`: [Configuration](/es/reference/configuration#provider-and-providers).

<a id="check-list-and-benchmark"></a>
## Comprobar, listar y comparar

Una vez que la lista está en la configuración, estos comandos la inspeccionan. La traducción puede ejecutarse antes de que los use.

<a id="check-models"></a>
### `check-models`

Confirma que cada ID configurado sigue siendo ofrecido por el proveedor activo.

```bash
ai-i18n-tools check-models
ai-i18n-tools check-models --refresh
```

Llama al punto de conexión `GET /models` del proveedor, comprueba cada identificador en `translationModels`, `uiModels` y `localeModels`, informa de los identificadores que faltan o han superado `expiration_date`, y sale con un código distinto de cero cuando cualquier identificador configurado no es válido. Cuando el proveedor publica precios (OpenRouter y Cheaper Inference lo hacen), también muestra USD por cada 1M de tokens. Cada fila válida incluye `index`, el mismo índice que `suggest-models`. Una fila que no está clasificada, o que no tiene ni ChrF ni Arena, muestra `—`.

OpenRouter puede mantener una fila después de que todos los proveedores hayan dejado de ofrecerla. `expiration_date` permanece vacío, y el chat falla entonces con "no provider serves this model anymore". La lista de proveedores es `GET /models/<id>/endpoints`, no la fila en `GET /models`. `check-models`, `doctor`, `list-models`, `suggest-models` y el filtro que se ejecuta antes de la traducción utilizan esa lista de proveedores.

`check-models` y `doctor` rechazan un identificador configurado cuya lista está vacía. `list-models` y `suggest-models` lo omiten de los modelos disponibles. Los alias rotativos (`~…`), los enrutadores `openrouter/…` y las filas con precio `-1` permanecen, porque ese documento de puntos de conexión no es una lista de proveedores y el chat sigue aceptando el identificador.

Una comprobación de proveedor exitosa se reutiliza durante seis horas desde `<cacheDir>/openrouter-serving-providers.json`. `--refresh` en `list-models`, `check-models` y `suggest-models` vuelve a comprobar.

<a id="list-models"></a>
### `list-models`

Imprime el catálogo que anuncia el proveedor, ordenado por id. Úselo para buscar un id que la clasificación haya omitido. Cada fila incluye el mismo índice que `suggest-models`. Para OpenRouter, se omite un id que todavía aparece en la lista pero tiene una lista de proveedores vacía. Las filas caducadas permanecen, marcadas como `[expired]`, con `—` para el índice. Una fila que no tiene ni ChrF ni Arena también muestra `—`.

```bash
ai-i18n-tools list-models
ai-i18n-tools list-models --refresh
```

<a id="bench-models"></a>
### `bench-models`

Traduce una muestra a través de cada modelo configurado de forma individual e imprime los tokens de entrada y salida, el tiempo de reloj y el coste en USD. `suggest-models` usa las puntuaciones publicadas anteriormente. `bench-models` llama a los modelos, por lo que gasta crédito de la API y muestra la latencia y el precio en tu cuenta.

```bash
ai-i18n-tools bench-models
```

Cada ID único de `translationModels`, `uiModels` y `localeModels` se ejecuta sin reserva. Anula la muestra o los ID para una comparación específica:

```bash
ai-i18n-tools bench-models --text "Hello world" --source en --target de --model openai/gpt-5-mini,google/gemini-2.5-flash
```

Detalles del comando: [CLI: modelos e idiomas](/es/reference/cli-commands/models).

<a id="further-reference"></a>
## Referencia adicional

- [Proveedores de LLM](/es/guide/providers-and-models) — ajustes preestablecidos, claves de API y cambio de proveedores con `-P`.
- [Pestaña Modelos](/es/guide/translation-dashboard/models) — la misma clasificación en el panel de control.
- [Configuración](/es/reference/configuration#provider-and-providers) — `provider`, `providers`, `translationModels`, `uiModels`, `localeModels`, tiempos de espera y tasas de coste.
- [suggest-models](/es/reference/cli-commands/models#suggest-models) — flags, filtros y la fórmula de puntuación.

::: info Fuentes de Referencia Externas
Las puntuaciones se calculan a partir de fuentes de datos externas:

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench) con licencia CC-BY-SA-4.0,
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) con licencia CC-BY-4.0, y
- [models.dev](https://models.dev/) precios con licencia MIT.
:::
