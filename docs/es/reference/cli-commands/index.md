<a id="cli-reference"></a>
# Referencia de la CLI

Ejecute `ai-i18n-tools <command> --help` para cada indicador en un comando. Las páginas siguientes añaden contexto, opciones clave y enlaces a guías temáticas.

La salida de la CLI orientada al usuario comienza con un encabezado de ejecución para el comando, el ámbito y el modo de prueba (dry-run). A continuación, cada fase informa sobre el estado, la actividad, los recuentos significativos y el tiempo transcurrido, por ejemplo `Up to date  Docs: README — 9 of 9 targets checked · 00:01` o `Done  Docs: Website — 18 processed, 702 up to date · 00:07`. El éxito utiliza un verde moderado, las advertencias y las interrupciones utilizan amarillo, y los errores utilizan rojo; la redacción sigue transmitiendo el significado sin necesidad de color. Las ejecuciones de traducción mantienen una región activa compacta en una TTY. La línea de fase activa comienza con un indicador de carga (spinner) en braille mientras se ejecuta dicha fase, y se mantiene una transcripción completa en texto plano para CI, tuberías, `--progress=plain` y `--write-logs`. Las cargas útiles legibles por máquina, como `--json`, la salida de versión y los scripts de finalización, permanecen sin cambios.

<a id="command-overview"></a>
## Descripción general de los comandos

<a id="getting-startedsetup"></a>
### [Primeros pasos](setup)

| Comando | Resumen |
|---------|---------|
| [`version`](setup#version) | Imprime la versión de la CLI y la marca de tiempo de compilación. |
| [`upgrade`](setup#upgrade) | Actualizar la instalación en ejecución a la última versión publicada. |
| [`init`](setup#init) | Escribe una configuración inicial; `-t` selecciona una plantilla de andamiaje. |
| [`doctor`](setup#doctor) | Verifique que la configuración, las rutas, los proveedores y el entorno estén listos para traducir. |
| [`help`](setup#help) | Mostrar ayuda para un subcomando. |
| [`completions`](setup#completions) | Imprime, instala o actualiza los scripts de autocompletado de shell. |

<a id="models--languagesmodels"></a>
### [Modelos y lenguajes](models)

| Comando | Resumen |
|---------|---------|
| [`check-models`](models#check-models) | Valida los ID de modelo configurados con el proveedor activo. |
| [`list-models`](models#list-models) | Lista los modelos anunciados por el proveedor activo. |
| [`suggest-models`](models#suggest-models) | Clasifique los modelos de chat por calidad de traducción o precio y, opcionalmente, escriba `translationModels`. |
| [`bench-models`](models#bench-models) | Compara los modelos configurados en una traducción de muestra. |
| [`list-languages`](models#list-languages) | Lista el catálogo de idiomas de la interfaz de usuario incluido. |

<a id="ui-stringsui-strings"></a>
### [Cadenas de interfaz de usuario](ui-strings)

| Comando | Resumen |
|---------|---------|
| [`extract`](ui-strings#extract) | Actualiza `strings.json` a partir de literales de origen y marcadores HTML. |
| [`mark-html`](ui-strings#mark-html) | Inserta marcadores `data-i18n*` en archivos HTML. |
| [`migrate-intlayer`](ui-strings#migrate-intlayer) | Importar diccionarios de Intlayer `.content.ts` y reescribir sitios simples de `useIntlayer` / `getIntlayer` a `t()`. |
| [`translate-intlayer`](ui-strings#translate-intlayer) | Traducir las entradas de configuración regional faltantes/obsoletas directamente en los diccionarios `.content.ts` de Intlayer. |
| [`generate-ui-languages`](ui-strings#generate-ui-languages) | Escribe `ui-languages.json` a partir de configuraciones regionales. |
| [`translate-ui`](ui-strings#translate-ui) | Traduce cadenas de interfaz de usuario (`strings.json` → JSON de configuración regional). |
| [`sync-ui`](ui-strings#sync-ui) | Extrae y luego traduce cadenas de interfaz de usuario. |
| [`proofread-ui`](ui-strings#proofread-ui) | Extrae y luego revisa con LLM las cadenas de interfaz de usuario de la configuración regional de origen. |
| [`export-ui-xliff`](ui-strings#export-ui-xliff) | Exporta `strings.json` a XLIFF 2.0. |

<a id="documentsdocuments"></a>
### [Documentos](documents)

| Comando | Resumen |
|---------|---------|
| [`translate-docs`](documents#translate-docs) | Traduce markdown, MDX, `.astro` y catálogos de frameworks. |
| [`write-heading-ids`](documents#write-heading-ids) | Inserta líneas de anclaje HTML antes de los encabezados ATX. |
| [`check-markdown`](documents#check-markdown) | Escanea markdown/MDX en busca de problemas de delimitadores y énfasis. |

<a id="json--svgcontent"></a>
### [JSON y SVG](content)

| Comando | Resumen |
|---------|---------|
| [`translate-json`](content#translate-json) | Traduce JSON anidado según los bloques de configuración de `json[]`. |
| [`translate-svg`](content#translate-svg) | Traduce archivos SVG configurados en `config.svg`. |

<a id="workflows--reportingworkflows"></a>
### [Flujos de trabajo e informes](workflows)

| Comando | Resumen |
|---------|---------|
| [`sync`](workflows#sync) | Ejecuta la extracción + UI + SVG + documentos + JSON en una sola canalización. |
| [`status`](workflows#status) | Imprime la cobertura de traducción de la UI, la documentación y JSON. |
| [`statistics`](workflows#statistics) | Imprime las estadísticas de la caché y de `strings.json`. |
| [`usage`](workflows#usage) | Imprimir los tokens y costos registrados de las llamadas a la API del modelo. |

<a id="cache-maintenancemaintenance"></a>
### [Mantenimiento de caché](maintenance)

| Comando | Resumen |
|---------|---------|
| [`cleanup`](maintenance#cleanup) | Elimina las filas de caché obsoletas/huérfanas/con configuración regional no configurada y vuelve a rellenar los problemas de markdown. |
| [`clean-temp`](maintenance#clean-temp) | Busca y elimina `*.log`, `*.tmp` y las copias de seguridad de la caché. |
| [`purge-locale`](maintenance#purge-locale) | Elimine las filas de la caché y los artefactos generados para la(s) localización(es). |

<a id="dashboard--glossarytools"></a>
### [Panel de control y glosario](tools)

| Comando | Resumen |
|---------|---------|
| [`dashboard`](tools#dashboard) (`dash`) | Inicia la interfaz de usuario web del Panel de traducción. |
| [`glossary-generate`](tools#glossary-generate) | Escribe una plantilla `glossary-user.csv` vacía. |
| [`glossary-review`](tools#glossary-review) | Revisar, confirmar, corregir y, opcionalmente, realizar una comprobación de modelo de las advertencias de etiquetas de interfaz bloqueadas. |

<a id="synopsis"></a>
## Sinopsis

```bash
ai-i18n-tools version
ai-i18n-tools upgrade [--yes]
ai-i18n-tools init [-t ui-markdown|ui-docusaurus|ui-starlight|ui-vitepress|ui-nextra|ui-fumadocs|ui-astro-website|ui-plain-html|docs-plain-html|docs-markdown|ui-json-bundles|ui-python|ui-python-gettext|ui-python-django|ui-python-flask|ui-dotnet|ui-dotnet-resx] [-o path] [-P <provider>] [--namespace <name>] [--with-readme] [--with-translate-ignore]
ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]
ai-i18n-tools migrate-python-i18n [--write] [--report <path>]
ai-i18n-tools migrate-dotnet-i18n [--write] [--wrap] [--report <path>] [--ui-block <selector>]
ai-i18n-tools help [command]
ai-i18n-tools check-models
ai-i18n-tools list-models
ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]
ai-i18n-tools bench-models [--model <ids>] [--text <text>|--file <path>] [--source <locale>] [--target <locale>]
ai-i18n-tools list-languages [search]
ai-i18n-tools extract
ai-i18n-tools mark-html [paths...] [--write]
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
ai-i18n-tools translate-intlayer [paths...] [-l <codes>] [--ui-block <selector>] [--dry-run] [-j <n>]
ai-i18n-tools generate-ui-languages [--master path] [--dry-run]
ai-i18n-tools translate-ui …
ai-i18n-tools sync-ui …
ai-i18n-tools proofread-ui …
ai-i18n-tools export-ui-xliff …
ai-i18n-tools translate-docs …
ai-i18n-tools write-heading-ids …
ai-i18n-tools check-markdown [-p|--path <path>] [-f|--file <path>] [--json] [--no-cache]
ai-i18n-tools translate-json …
ai-i18n-tools translate-svg …
ai-i18n-tools sync …
ai-i18n-tools status …
ai-i18n-tools statistics …
ai-i18n-tools usage …
ai-i18n-tools cleanup …
ai-i18n-tools clean-temp …
ai-i18n-tools purge-locale -l <code> [-l <code> …] [--dry-run] [-y|--yes] [-f|--force] [--keep-files] [--backup <path>]
ai-i18n-tools dashboard …
ai-i18n-tools glossary-generate
```

<a id="root-and-global-options"></a>
### Opciones raíz y globales

| Opción                       | Alcance         | Descripción                                                                               |
|------------------------------|---------------|-------------------------------------------------------------------------------------------|
| `-V` / `--version`           | Programa raíz  | Muestra el número de versión y la marca de tiempo de compilación (misma información que el subcomando `version`). |
| `-h` / `--help`              | Programa raíz  | Muestra la ayuda para el programa raíz o para un subcomando cuando se usa con un nombre de comando.      |
| `-c` / `--config <path>`     | Todos los comandos | Ruta del archivo de configuración (por defecto: `ai-i18n-tools.config.json`).                                  |
| `-v` / `--verbose`           | Todos los comandos | Registro detallado (verbose logging).                                                                          |
| `-P` / `--provider <name>`   | Cada comando | Proveedor de LLM activo para esta ejecución; anula la clave `provider` de la configuración. Debe configurarse en `providers`. |
| `-L` / `--ui-lang <code>` | Cada comando | Idioma para la interfaz de usuario propia de la herramienta (ayuda de CLI, registros/resúmenes, panel de control); fuente de máxima prioridad. La opción de ayuda muestra los códigos disponibles. Si se omite `<code>`, se imprime esa lista y se sale. Consulte [Idioma de la interfaz de usuario de la herramienta](/es/guide/tool-ui-language). |
| `-w` / `--write-logs [path]` | Comandos seleccionados | Redirige la salida de la consola a un archivo `.log` (ruta predeterminada: bajo la raíz `cacheDir`). Conectado solo para `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync-ui`, `sync` y `cleanup`. En una TTY, el registro aún guarda la transcripción completa en texto plano en lugar de los fotogramas de redibujado en vivo. Las líneas capturadas se almacenan sin estilo ANSI.                |
| `--progress <mode>`          | Comandos de traducción | Visualización de progreso: `auto`, `tty` o `plain` (predeterminado: `auto`). `auto` utiliza la visualización TTY colapsable cuando stdout es una terminal y `CI` no está configurado; de lo contrario, mantiene el registro línea por línea. `tty` recurre a `plain` cuando stdout no es una TTY. Se aplica a `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync` y `cleanup`. En una TTY, cada fase se actualiza en el lugar y deja una línea de resultado permanente. La salida en texto plano puede mostrar el inicio y el final como eventos separados y mantiene los mismos detalles de transcripción que una ejecución en TTY, incluidos los motivos de reintento, las rutas y los tiempos. |
| `--debug-failed` | Comandos de traducción | Escribe registros `FAILED-TRANSLATION` bajo la raíz `cacheDir` para cada verificación de traducción descartada (script, análisis o calidad incorrectos), incluyendo las alternativas, no solo cuando todos los modelos fallan. Los errores de API del proveedor o de cuerpo vacío se imprimen en la consola (una vez por modelo y mensaje de error) y no escriben esos archivos. Se aplica a `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync` y `cleanup`. |

<a id="per-command-help"></a>
### Ayuda por comando

| Uso                            | Descripción                        |
|----------------------------------|------------------------------------|
| `ai-i18n-tools <command> --help` | Todas las opciones para ese comando.      |
| `ai-i18n-tools help <command>`   | Mismo resultado que `<command> --help`. |

<a id="target-locales--l----locale"></a>
### Configuraciones regionales de destino (`-l` / `--locale`)

| Comandos | Comportamiento |
|-----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync`, `sync-ui`, `export-ui-xliff` | `-l` / `--locale <codes>` — códigos BCP-47 de destino separados por comas (por ejemplo, `de,fr,pt-BR`). Cuando se omite, los valores predeterminados provienen de la configuración (los bloques `json[]` también pueden establecer `targetLocales` por bloque; los pasos de la interfaz de usuario usan `targetLocales` menos `sourceLocale`). |
| `proofread-ui`                                                                           | `-l` / `--locale <code>` — locale de origen única a revisar (predeterminado: configuración `sourceLocale`).                                                            |
