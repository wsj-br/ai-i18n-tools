<a id="translation-dashboard"></a>
# Panel de traducción

El Panel de control de traducción es una interfaz de usuario web local para inspeccionar y editar los datos de traducción de su proyecto. Lee de tres almacenes:

- Caché de SQLite (`cacheDir`) — traducciones de segmentos de documentación, registros de fallos, escaneos de problemas de markdown, uso de llamadas a la API facturadas
- `strings.json` — catálogo de cadenas de UI (cadenas simples y grupos plurales)
- **CSV del glosario de usuario** (`glossary.userGlossary`) — sugerencias de terminología para `translate-ui` y `proofread-ui`

Úselo después de una ejecución de traducción para encontrar problemas, anular resultados incorrectos o revisar la cobertura de la caché, sin tener que buscar manualmente en SQLite o JSON.

<a id="start-the-dashboard"></a>
## Iniciar el panel de control

```bash
ai-i18n-tools dashboard
# Optional: choose port, do not auto-open browser
# ai-i18n-tools dashboard -p 8765 --no-open
```

El puerto de escucha predeterminado es **8675**. Si ese puerto no está disponible, el servidor intenta el siguiente puerto (hasta 1000 intentos) y registra el puerto que eligió. `dash` es un alias equivalente. El alias obsoleto `editor` sigue funcionando, pero imprime una advertencia; prefiera `dashboard` o `dash`.

La interfaz de usuario del panel de control utiliza la misma resolución de configuración regional que la CLI: `-L` / `--ui-lang` → `AI_I18N_LANG` → configuración `uiLanguage` → configuración regional del SO. Consulte [Idioma de la interfaz de usuario de la herramienta](/es/guide/tool-ui-language).

El encabezado y el título de la pestaña del navegador muestran la carpeta del proyecto después del nombre del panel, por ejemplo, `ai-i18n-tools - Translation Dashboard - /path/to/project`.

![Panel de traducción que muestra la pestaña Estadísticas](/translation-dashboard.png)

<a id="which-tab-should-i-use"></a>
## ¿Qué pestaña debo usar?

| Quiero… | Pestaña | Guía |
| --- | --- | --- |
| Corregir segmentos de documentos que fallaron en la traducción | **Fallos** | [Fallos](/es/guide/translation-dashboard/failures) |
| Corregir el Markdown de origen antes de traducir | **Problemas de Markdown** | [Problemas de Markdown](/es/guide/translation-dashboard/markdown-issues) |
| Anular una traducción de documento en caché | **Documentación** | [Caché de documentación](/es/guide/translation-dashboard/documentation-cache) |
| Corregir una etiqueta de la interfaz de usuario | **Cadenas de la interfaz de usuario** | [Cadenas y plurales de la interfaz de usuario](/es/guide/translation-dashboard/ui-strings) |
| Corregir una forma plural (`one`, `other`, …) | **Plurales de la interfaz de usuario** | [Cadenas y plurales de la interfaz de usuario](/es/guide/translation-dashboard/ui-strings) |
| Bloquear la terminología para la traducción de la interfaz de usuario | **Glosario** | [Glosario](/es/guide/translation-dashboard/glossary) |
| Revisar advertencias de etiquetas de interfaz bloqueadas | **Revisión del glosario** | [Revisión del glosario](/es/guide/translation-dashboard/glossary-review) |
| Ver la cobertura de la caché y el uso del modelo | **Estadísticas** | [Estadísticas](/es/guide/translation-dashboard/statistics) |
| Ver tokens y coste de llamadas a la API | **Uso y costes** | [Uso y costes](/es/guide/translation-dashboard/usage) |
| Seleccionar modelos de traducción | **Modelos** | [Modelos](/es/guide/translation-dashboard/models) |

<a id="after-you-edit"></a>
## Después de editar

| Ha editado… | Luego ejecute… | Evite… |
| --- | --- | --- |
| Fila de la caché de documentación | `sync --force-update` o `translate-docs --force-update` | — |
| Cadena o plural de la interfaz de usuario | `sync` o `translate-ui` simple | `--force` (sobrescribe `user-edited` filas) |
| Fila del glosario | siguiente `translate-ui` o `proofread-ui` | — |
| Reconocimiento o corrección de la revisión del glosario | `sync` o `translate-docs` para actualizar los documentos tras una corrección | Edición de la fila de caché de la documentación mientras una corrección está activa |

**Documentación (caché de SQLite)** — Las ediciones manuales se marcan con el modelo `user-edited` en la caché. Las ediciones que no superan la comprobación del sistema de escritura de la configuración regional (por ejemplo, hindi romanizado para `hi`) muestran una advertencia; al confirmar, el texto se guarda de todos modos. Volver a ejecutar `translate-docs` o `sync` en una fuente sin cambios reutiliza la traducción almacenada en caché (sin llamada a LLM). Ejecute `sync --force-update` o `translate-docs --force-update` para actualizar el markdown en disco desde la caché. Utilice `--check-cache` para volver a validar cada configuración regional sin sobrescribir todos los archivos (incluidas las ediciones con script incorrecto confirmadas). Utilice `--force` solo si desea omitir la caché y volver a traducir desde el LLM (sobrescribiendo las correcciones manuales).

**Cadenas de interfaz de usuario (`strings.json`)** — Las ediciones manuales se etiquetan con `user-edited` en `models[locale]`. Volver a ejecutar `translate-ui` o `sync` omite las entradas que ya tienen una traducción. Use `--force` en los comandos de la interfaz de usuario para volver a traducir y sobrescribir las correcciones manuales.

<a id="tips"></a>
## Consejos

- Los **botones de enlace de registro** (🔗 en las filas de la tabla) imprimen sugerencias de archivo:línea en la **terminal** donde se está ejecutando `ai-i18n-tools dashboard`; esto es útil para saltar desde el navegador a su editor. Si utiliza un IDE derivado de VS Code (como Cursor, Antigravity, ...), puede hacer `CTRL`-clic en el enlace de archivo:línea en la ventana de la Terminal para abrir el archivo en la línea indicada.
- **Cerrar** (en la parte superior derecha de la barra de pestañas) cierra el servidor del panel de control de forma correcta. Cuando hay una versión más reciente disponible, un aviso gris junto a él enlaza a la página de versiones de GitHub; ejecute `ai-i18n-tools upgrade` para instalarla. El pie de página muestra la versión instalada. Consulte [Comprobación de actualizaciones](/es/reference/environment-variables#update-check).
- Si el servidor se detiene mientras la pestaña del navegador sigue abierta, aparecerá una superposición. Reinicie `ai-i18n-tools dashboard` para volver a conectar, o cierre la ventana si ha terminado con el panel de control.
