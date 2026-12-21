<a id="cli--documents"></a>
# CLI — Documentos

<a id="translate-docs"></a>
### `translate-docs`

**Sinopsis:** `ai-i18n-tools translate-docs [options]`

Traduce markdown, MDX, `.astro`, JSON de catálogo opcional de Docusaurus (`docusaurusCatalogDir`), `_meta.ts`/diccionario `.ts` opcional de Nextra y catálogo de temas opcional de VitePress para cada bloque `docs`.

**Opciones clave:** `-l`, `-j`, `-b`, `--prompt-format`, `--force`, `--force-update`, `--check-cache`, `--recheck-glossary-warnings`, `-p` / `-f`, `--dry-run`

`-j`: número máximo de configuraciones regionales paralelas; `-b`: número máximo de llamadas a la API por lotes paralelas por archivo. `--prompt-format`: formato de conexión por lotes (`xml` | `json-array` | `json-object`).

Al finalizar la ejecución, `translate-docs` imprime un resumen de revisión del glosario de todo el proyecto cuando alguna advertencia de etiqueta bloqueada o decisión guardada aún requiere atención, incluso cuando se omitió cada archivo. Esas advertencias aparecen en una sección final de **Warnings**, después de una tabla de resumen general cuando se ejecutó más de un bloque `docs[]`.

**Véase también:** [Comportamiento de la caché y flags de `translate-docs`](/es/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags), [Formato de prompt por lotes](/es/guide/documents/cli-options#batch-prompt-format), [`glossary-review`](tools#glossary-review)

---

<a id="write-heading-ids"></a>
### `write-heading-ids`

**Sinopsis:** `ai-i18n-tools write-heading-ids [options]`

Requiere al menos un bloque `docs[]`. Recopila `.md` / `.mdx` bajo el `contentPaths` de cada bloque (respeta `.translate-ignore`). Por defecto, inserta una línea de anclaje HTML `<a id="slug"></a>` inmediatamente antes de cada encabezado ATX plano `#` (omite los encabezados dentro de bloques de código cercados). Los ID de encabezado existentes de cualquier forma (línea de anclaje HTML, sufijo clásico `{#id}`, comentario MDX `{/* #id */}`) se reemplazan con el estilo seleccionado; el slug siempre se deriva del texto del encabezado actual. Cuando varios anclajes HTML se apilan sobre un encabezado, solo se mantiene el anclaje para el texto del encabezado actual, y los enlaces de markdown en el repositorio que apuntaban a un ID eliminado se actualizan al ID que permanece. Un `<a id>` que no está directamente encima de un encabezado se deja en su lugar. Con `--slug-style mdx-comment`, escribe un sufijo de comentario MDX de Docusaurus en la línea del encabezado en su lugar (mismo algoritmo de slug estilo GitHub) y elimina el bloque de anclaje HTML precedente cuando está presente. `--remove` elimina todas esas formas de ID de encabezado y no escribe nada en su lugar.

Después de actualizar los archivos de origen, el comando también recorre el markdown traducido existente de cada configuración regional (con el mismo mapeo de ruta `docsOutput` que `translate-docs`). Copia los ID de encabezado de la **configuración regional de origen** en los encabezados ATX coincidentes en orden de documento — nunca genera un slug a partir del título traducido — y mueve un `{#id}` / `{/* #id */}` (o un `<a id>` HTML extraviado) a mitad de encabezado de nuevo a la forma que Docusaurus / el estilo elegido espera. El idioma de origen es `sourceLocale` y puede ser cualquier idioma. Los archivos traducidos que faltan se omiten. `--remove` también elimina los ID de encabezado de esos archivos traducidos, incluidos los tokens a mitad de línea mal ubicados.

Cuando los ID de encabezado de un archivo traducido se reubican o reparan, el segmento traducido en caché coincidente (identificado por el hash del segmento de origen) también se actualiza, si el contenido de origen y el contenido traducido antiguo y nuevo tienen el mismo número de segmentos. Una discrepancia en el recuento omite ese archivo y configuración regional. Un `sync --force-update` posterior vuelve a ensamblar el archivo a partir de la fila de caché actualizada.

**Opciones clave:** `-p` / `--path`, `-f` / `--file`, `--slug-style`, `--remove`, `--dry-run`

`--slug-style`: `github` (predeterminado; doctoc / anchor-markdown-header), `bitbucket`, `gitlab`, `pymdown`, `azure-devops`, `mdx-comment` (sufijo Docusaurus `{/* #… */}`). Con `pymdown`, opcional `--pymdown-case`, `--pymdown-normalize`, `--pymdown-percent-encode` / `--no-pymdown-percent-encode`. `--remove` no se puede combinar con `--pymdown-*`.

**Véase también:** [Enlaces de anclaje](/es/guide/documents/anchor-links)

---

<a id="check-markdown"></a>
### `check-markdown`

**Sinopsis:** `ai-i18n-tools check-markdown [options]`

Escanea markdown/MDX bajo el `contentPaths` de cada bloque `docs[]` (mismo descubrimiento que `translate-docs`, respeta `.translate-ignore`): emparejamiento de delimitadores, código en línea no cerrado y `STRONG_OUTSIDE_LINK` cuando `**`/`__` envuelven un enlace `[text](url)`.

Imprime `relativePath:line: [ISSUE_CODE] message` líneas a stderr; sale con el código **1** si se encuentra algún problema. `--json`: Informe JSON en stdout. Escribe `markdown_source_issues` en `cacheDir` a menos que `--no-cache`. `-v` añade hashes de origen a las líneas de stderr.

**Opciones clave:** `-p` / `--path`, `-f` / `--file`, `--json`, `--no-cache`

**Véase también:** [Problemas de Markdown](/es/guide/translation-dashboard/markdown-issues)
