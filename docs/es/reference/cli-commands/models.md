<a id="cli--models--languages"></a>
# CLI — Modelos y lenguajes

<a id="check-models"></a>
### `check-models`

**Sinopsis:** `ai-i18n-tools check-models [--refresh]`

Valida cada id de modelo configurado con respecto a la lista `GET /models` del proveedor activo (pertenencia y `expiration_date`). Requiere la clave de API de dicho proveedor (ninguna para proveedores sin clave como Ollama). Finaliza con un código distinto de cero cuando falta algún id configurado o ha caducado, y respeta el tiempo de espera de solicitud resuelto (`requestTimeout` o `requestTimeoutMs` en el proveedor; de lo contrario, el valor de nivel superior). Cuando el proveedor devuelve precios (p. ej., OpenRouter), también muestra el valor en USD por cada millón de tokens para prompt/completion. Cada fila válida también muestra `index`, el mismo índice de calidad que [`suggest-models`](#suggest-models) (ChrF de languagebench y puntuación Arena, multiplicado por 100, con un decimal), puntuado sobre los modelos de chat en el catálogo que cargó este comando. Una fila que no está clasificada, o que no tiene ni ChrF ni Arena, muestra `—`. Cuando `providers.cheaperinference.zeroDataRetention` es true, la comprobación utiliza `GET /v1/models?zdr=true` y marca como fallido un id que el catálogo omite.

Para OpenRouter, un ID listado sin `expiration_date` puede seguir siendo inutilizable. `GET /models` mantiene la fila, el precio y las rutas de la API, mientras que `GET /models/<id>/endpoints` es la lista de proveedores que realmente lo ofrecen. Una lista vacía es el mismo error que devuelve el chat ("ningún proveedor ofrece este modelo ya"). `check-models` solicita que los endpoints documenten cada ID configurado que esté listado y no haya caducado, y termina con un código distinto de cero cuando la lista está vacía o la solicitud falla. El ID resuelto se imprime cuando OpenRouter reescribe el slug. `doctor` informa del mismo resultado. `list-models`, `suggest-models` (incluida la pestaña Modelos del panel de control) y el filtro que se ejecuta antes de la traducción utilizan la misma comprobación: esos comandos omiten el ID en lugar de fallar el proceso. Los alias dinámicos (`~…`), los enrutadores `openrouter/…` y las filas con precio `-1` no se comprueban, porque ese documento de endpoints no es una lista de proveedores y el chat sigue aceptando el ID. Una comprobación de proveedor exitosa se reutiliza durante seis horas desde `<cacheDir>/openrouter-serving-providers.json` (normalmente `.translation-cache/openrouter-serving-providers.json`). `list-models`, `suggest-models`, `check-models`, `doctor` y el filtro que se ejecuta antes de la traducción comparten ese archivo. Un ID que falte o que tenga más de seis horas se vuelve a comprobar. Una comprobación fallida no se almacena. `--refresh` en `list-models`, `check-models` y `suggest-models` vuelve a comprobar. `GET /models` se sigue solicitando cada vez, por lo que los precios y las nuevas filas se mantienen actualizados. Otros proveedores no tienen esta lista de endpoints, por lo que permanecen en la pertenencia al catálogo y `expiration_date`.

**Opciones clave:** `--refresh`

**Véase también:** [Modelos de IA](/es/guide/ai-models#check-models), [Proveedores de LLM](/es/guide/providers-and-models)

---

<a id="list-models"></a>
### `list-models`

**Sinopsis:** `ai-i18n-tools list-models [--refresh]`

Enumera todos los modelos que el proveedor activo anuncia a través de su lista `GET /models` (ordenados por id; el proveedor activo sigue la clave de configuración `provider`, se puede anular con `-P` / `--provider`). Requiere la clave de API de dicho proveedor (ninguna para proveedores sin clave como Ollama). Cuando el proveedor devuelve precios (p. ej., OpenRouter), también muestra el valor en USD por cada millón de tokens para prompt/completion, y etiqueta las entradas que superan `expiration_date`. Cada fila también muestra `index`, el mismo índice de calidad que [`suggest-models`](#suggest-models), puntuado sobre esta lista. Una fila caducada, una fila que no es de chat o una fila sin ChrF ni Arena muestra `—`. Cuando `providers.cheaperinference.zeroDataRetention` es true, la lista es `GET /v1/models?zdr=true`. Para OpenRouter, se omite un id que todavía aparece en la lista pero cuya lista de proveedores está vacía. Una solicitud de endpoints que falla mantiene ese id e indica que la comprobación no finalizó. Consulte [check-models](#check-models) para ver los routers que esta comprobación omite.

**Opciones clave:** `--refresh`, `-P` / `--provider`

**Véase también:** [Modelos de IA](/es/guide/ai-models#list-models), [Proveedores de LLM](/es/guide/providers-and-models)

---

<a id="suggest-models"></a>
### `suggest-models`

**Sinopsis:** `ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]`

Clasifica los modelos de chat del proveedor activo e imprime los principales (8 por defecto). Las columnas de la tabla, en orden, son: clasificación, ID de modelo, índice (puntuación de calidad multiplicada por 100, un decimal), ChrF de languagebench medido, Puntuación de Arena medida, precio de entrada, precio de salida, precio combinado en USD por 1M de tokens y nivel de frontera. Una medición faltante es `—`. El comando necesita la clave API de ese proveedor (ninguna para proveedores sin clave como Ollama). El proveedor activo sigue la configuración `provider`; anúlala con `-P` / `--provider`.

Los candidatos provienen de la lista `GET /models` del proveedor. Cuando `providers.cheaperinference.zeroDataRetention` es true, esa solicitud se `GET /v1/models?zdr=true`. Las filas caducadas y las que no son de chat (embeddings, voz, imagen, vídeo, moderación, rerankers) se excluyen. Para OpenRouter, una fila cuya lista de proveedores esté vacía o cuya comprobación de proveedor falle se excluye antes de la clasificación, por lo que no puede ser impresa ni escrita por `--apply`. Dicha omisión es silenciosa. Consulte [check-models](#check-models) para ver los routers que omiten esta comprobación. Si la solicitud de catálogo falla, el comando finaliza con un código de salida 1.

El índice es solo de calidad: ChrF de languagebench y puntuación Arena. El precio no forma parte del índice. Los ids de OpenRouter `:batch`, `:free` y `:tee` utilizan las puntuaciones del modelo base, al igual que los ids de GPT-5.6 y GPT-6 `-pro`. `--quality` es el valor predeterminado. Se ordena por índice y, a continuación, por precio combinado más barato cuando dos modelos muestran el mismo índice. `--price` enumera la frontera de Pareto de calidad-precio, empezando por el más barato. Un modelo está dominado cuando otro modelo no cuesta más y tiene al menos el mismo índice, y es estrictamente más barato o tiene un índice estrictamente superior. Un empate exacto en el precio combinado y el índice comparte el nivel. Los modelos no dominados son de nivel 1, luego de nivel 2, y así sucesivamente. El nivel es esa profundidad, no la distancia desde el mejor índice. Los modelos sin precio, seguidos de los modelos por debajo del umbral de calidad, siguen a la frontera. Pasar ambos flags es un error. No pasar ninguno significa calidad. Los pesos opcionales de `modelSuggestion` en la configuración reemplazan la combinación de ChrF/Arena y el umbral de calidad de cualquier perfil. Consulte [Configuration](/es/reference/configuration#modelsuggestion-optional). La misma clasificación es utilizada por la [pestaña Modelos del panel](/es/guide/translation-dashboard/models).

ChrF es la media de las filas `translation_from` y `translation_to` de languagebench cuya métrica es `chrf`, limitada a `sourceLocale` y `targetLocales` de este proyecto. Las configuraciones regionales se asignan a un código de idioma de languagebench (la subetiqueta principal, con algunos alias como `pt-BR` a `pt` y `zh-Hant` a `zh` y `yue`). Un conjunto vacío utiliza `en`. Arena es la puntuación general de Arena de LMArena, no Elo.

`--locales` acepta una lista de configuraciones regionales de destino separadas por comas, por ejemplo `hi,zh-Hans`. Cada configuración regional obtiene su propia tabla. ChrF para esa tabla es solo languagebench `translation_to`: traducción a los códigos de idioma de la configuración regional, a partir de la combinación de idiomas asociados de languagebench. No es una puntuación desde la configuración regional de origen de este proyecto hacia ese destino. `zh-Hans` utiliza `zh`. `zh-Hant` utiliza `zh` y `yue`. Arena permanece como la Puntuación de Arena general. El índice de todo el proyecto, utilizado cuando se omite `--locales`, sigue promediando ambas direcciones. Un `--top` omitido es 3 en este modo y 8 en caso contrario. Un `--top` explícito se aplica a cada configuración regional. Los filtros de precio y delta se aplican a cada lista. El encabezado nombra la configuración regional y los códigos, por ejemplo `zh-Hant (into zh, yue)`. `--locales` no se puede combinar con `--list`. Una configuración regional repetida es un error. Una configuración regional sin ChrF de idioma de destino se imprime de todos modos, con una advertencia de que el índice es solo de Arena.

El precio combinado es de `(3 × input + output) / 4` USD por 1M de tokens. Su origen se resuelve en este orden: una tarifa de catálogo no nula, luego las tarifas de entrada y salida de models.dev, y luego la cifra de costo única de languagebench. Un precio de catálogo de `0` no tiene precio, no es gratuito. Un precio desconocido no cambia el índice. En `--quality` se ordena al final entre índices iguales. En `--price`, un modelo sin precio que supera el umbral viene después de cada nivel de frontera.

Un ChrF faltante se ordena por debajo del umbral de calidad. Los valores de marcador de posición `0.35` y `0.45` utilizados cuando falta ChrF o Arena afectan solo al índice; la tabla imprime `—` en su lugar. La columna `frontier` es `1` para un modelo con precio no dominado que supera el umbral, `2` para el siguiente nivel, y `—` cuando el modelo no tiene precio, está por debajo del umbral o es un alias. Dos ID que comparten ChrF, Puntuación de Arena, precio de entrada y precio de salida son alias. Se mantiene el ID más corto, y un ID sin fecha prevalece sobre uno con fecha (`preview-06-05`, `20241022`). Las filas de alias permanecen en la clasificación completa y se excluyen de la tabla, `--json` y `--apply`. `--list` todavía las muestra. Cuando las filas impresas incluyen un modelo dominado, una línea debajo de la tabla nombra el modelo de nivel 1 que lo supera.

`--quality` coloca primero los modelos que superan el umbral, luego los de índice más alto, y luego los de precio combinado más barato. `--top` (valor predeterminado `8`, un número entero de al menos 1) limita la tabla, el fragmento `--json` y `--apply` juntos, después de los filtros siguientes.

`--list` imprime las mismas columnas para los `translationModels` configurados del proveedor activo, en ese orden, e ignora `--top`. La columna de rango sigue siendo la posición de cada modelo en la clasificación completa. Un ID configurado que no esté en el catálogo, que haya caducado o que no sea un modelo de chat se sigue listando, con `—` para las mediciones. `--list` no se puede combinar con `--apply`.

Las filas de alias se eliminan primero, excepto con `--list`. `--max-price` mantiene entonces los modelos cuyo precio combinado por 1M de tokens sea menor o igual a esa cantidad en USD. Un modelo sin precio combinado se excluye. `--max-output` mantiene entonces los modelos cuyo precio de salida por 1M de tokens sea menor o igual a esa cantidad en USD. Un modelo sin precio de salida se excluye. `--min-delta` recorre entonces las filas restantes y mantiene un modelo solo cuando su índice difiere del modelo anterior conservado en al menos esa cantidad de puntos. El primer modelo restante siempre se conserva. Un delta de `0` no elimina filas. Las filas sin índice se excluyen cuando el delta es mayor que `0`. Los números de rango siguen siendo los de la lista completa. Con `--list`, el recorrido sigue el orden de `translationModels` y mantiene los alias. Los tres filtros también se aplican a `--json` y `--apply`. Para una lista de calidad que se aplicará, `--max-price` y `--max-output` mantienen una alternativa dentro de un presupuesto y `--min-delta` descarta un paso de índice pequeño. Una fila dominada por debajo del límite puede permanecer; la columna de frontera y la línea debajo de la tabla lo muestran. La [pestaña Modelos](/es/guide/translation-dashboard/models) tiene los mismos tres controles y también omite los alias.

`--json` escribe este objeto en stdout (péguelo dentro del bloque del proveedor) y envía la tabla y el pie de página de atribución a stderr:

```json
{
  "translationModels": ["model-a", "model-b"]
}
```

Con `--locales`, `--json` escribe este fragmento en su lugar. Se excluye una configuración regional sin ChrF de idioma de destino:

```json
{
  "localeModels": [{ "locale": "hi", "models": ["model-a", "model-b"] }]
}
```

`--apply` copia la configuración actual a un `ai-i18n-tools.config.{timestamp}.backup.json` hermano (o `{name}.{timestamp}.backup.json` cuando `-c` nombra otro archivo) y, a continuación, reemplaza `providers.<active>.translationModels` con esos identificadores. Una colisión de nombres añade `-2`, `-3`, y así sucesivamente antes de `.backup.json`. Si la copia falla, el archivo de configuración se deja sin cambios. `uiModels` y `localeModels` se dejan sin cambios. Las puntuaciones no se escriben en el archivo de configuración. El botón **Update config** del panel en la pestaña **Project** escribe la misma copia de seguridad.

`--apply` con `--locales` utiliza esa misma copia de seguridad y, a continuación, realiza una operación upsert de `providers.<active>.localeModels` para las configuraciones regionales que tienen ChrF de idioma de destino. Una coincidencia que no distingue entre mayúsculas y minúsculas reemplaza los modelos de esa entrada y mantiene su ortografía almacenada. Se añade una nueva configuración regional con la ortografía que usted indicó. `translationModels`, `uiModels` y otras entradas de configuración regional permanecen. Se omite una configuración regional sin ChrF de idioma de destino. Si se omite alguna configuración regional, el comando finaliza con un código de salida 1 después de escribir las demás. Si se omiten todas las configuraciones regionales, el archivo no se modifica.

Las comprobaciones de proveedores de OpenRouter se almacenan en caché en `<cacheDir>/openrouter-serving-providers.json` durante seis horas. `--refresh` vuelve a comprobar esos IDs del catálogo y también vuelve a descargar los archivos de referencia descritos a continuación. `list-models --refresh` y `check-models --refresh` comprueban la lista de proveedores sin volver a descargar las referencias. Consulte [check-models](#check-models).

Los datos de referencia se almacenan en caché en `<cacheDir>/benchmark-scores.json` (normalmente `.translation-cache/benchmark-scores.json`) durante siete días. Los conjuntos de datos sin procesar se descargan en tiempo de ejecución y no se incluyen en el paquete. `--refresh` vuelve a descargar languagebench, Arena y models.dev. Una fuente que falla durante `--refresh` no se rellena desde la caché anterior. Sin `--refresh`, una descarga fallida reutiliza la porción en caché. Si uno de languagebench o Arena falla, el comando clasifica con el otro e indica qué fuente falló. Si ambos fallan, sale con código 1. Un fallo de models.dev deja los precios del catálogo en su lugar. El panel de control no tiene control de actualización; ejecuta `--refresh` desde la CLI y luego recarga la pestaña Modelos.

El pie de página atribuye languagebench (CC BY-SA 4.0), LMArena Arena Score (CC BY 4.0) y models.dev (MIT).

**Opciones clave:** `--quality`, `--price`, `--top`, `--locales`, `--json`, `--apply`, `--list`, `--max-price`, `--max-output`, `--min-delta`, `--refresh`, `-P` / `--provider`

**Véase también:** [Modelos de IA](/es/guide/ai-models), [Pestaña Modelos](/es/guide/translation-dashboard/models)

---

<a id="bench-models"></a>
### `bench-models`

**Resumen:** `ai-i18n-tools bench-models [--model <ids>] [--text <text> | --file <path>] [--source <locale>] [--target <locale>]`

Realiza un benchmark de cada modelo configurado traduciendo una muestra en aislamiento (cliente de un solo modelo, sin cadena de respaldo). Imprime una tabla con el id del modelo, tokens de entrada/salida, tiempo de traducción en el reloj de pared y costo en USD (`—` para proveedores que no informan el costo), más una fila de totales y fallos por modelo.

Los modelos predeterminados son la unión de los id `translationModels`, `uiModels` y `localeModels` del proveedor activo (anula con `--model`); la muestra predeterminada es un bloque de markdown en inglés integrado (anula con `--text` / `--file`); la fuente/destino predeterminadas son la configuración `sourceLocale` y la primera `docs[]` configuración de idioma de destino, con un valor predeterminado de `targetLocales` (anula con `--source` / `--target`). Ejecuta los modelos en paralelo, limitado por la configuración `concurrency` (predeterminado 4); cada modelo sigue siendo cronometrado individualmente. Requiere la clave de API del proveedor activo.

**Opciones clave:** `--model`, `--text`, `--file`, `--source`, `--target`

**Véase también:** [Modelos de IA](/es/guide/ai-models#bench-models)

---

<a id="list-languages"></a>
### `list-languages`

**Resumen:** `ai-i18n-tools list-languages [search]`

Enumera el catálogo de idiomas de la interfaz de usuario integrada (`data/ui-languages-complete.json`) como una tabla legible para humanos (código, dirección del texto, nombre en inglés, nombre nativo). No requiere configuración ni clave de API. Puede pasar un término `search` opcional para conservar solo las entradas cuyo código, nombre nativo, nombre en inglés o dirección contengan el término (sin distinguir mayúsculas y minúsculas), por ejemplo `list-languages portuguese`, `list-languages rtl`, `list-languages zh`.
