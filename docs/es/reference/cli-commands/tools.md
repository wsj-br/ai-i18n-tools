<a id="cli--dashboard--glossary"></a>
# CLI — Panel de control y glosario

<a id="dashboard"></a>
### `dashboard`

**Resumen:** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

Inicie el Panel de traducción (interfaz web local para segmentos de caché, `strings.json`, glosario, revisión de glosario, fallos, estadísticas, uso y sugerencias de modelos). El puerto predeterminado es **8675** (reintenta con el siguiente puerto si no está disponible). Con `--no-open`, el navegador predeterminado no se abre automáticamente. `dash` es un alias equivalente. El alias obsoleto `editor` sigue funcionando, pero muestra una advertencia. El encabezado del panel y el título de la pestaña del navegador añaden la carpeta del proyecto después del nombre del panel.

Si el proveedor activo requiere una clave de API y esta no se encuentra, el comando imprime el nombre de la variable de entorno necesaria y finaliza con el estado **1** antes de iniciar el servidor. Los proveedores que no requieren una clave, como Ollama, pueden iniciarse sin ella.

**Opciones clave:** `-p` / `--port`, `--no-open`

**Ver también:** [Panel de control de traducción](/es/guide/translation-dashboard/)

---

<a id="glossary-generate"></a>
### `glossary-generate`

**Resumen:** `ai-i18n-tools glossary-generate [-o <path>]`

Escribir una plantilla `glossary-user.csv` vacía. Se niega a sobrescribir un archivo existente (salida **1**).

**Opciones clave:** `-o` / `--output`

`-o`: anular la ruta de salida (predeterminada: `glossary.userGlossary` desde la configuración, o `glossary-user.csv`).

**Consulte también:** [Glosario](/es/guide/glossary), [Glosario del panel de control](/es/guide/translation-dashboard/glossary)

---

<a id="glossary-review"></a>
### `glossary-review`

**Sinopsis:** `ai-i18n-tools glossary-review <report|check|ack|fix|undo|attach|audit|prune>`

Inspeccione y mantenga las advertencias de UI-label bloqueadas. `report`, `ack`, `fix`, `undo`, `attach`, `audit` y `prune` no llaman a un modelo. `report` escribe `glossary-review-current.md` bajo `cacheDir` e imprime Markdown de forma predeterminada. `--json` imprime la misma instantánea para los agentes. `--locale`, `--path` y `--status` filtran el informe. `--snapshot` también escribe un archivo Markdown con marca de tiempo. `--dry-run` imprime sin escribir informes ni decisiones.

`check` solicita al modelo configurado que clasifique cada advertencia abierta como falso positivo, verdadero positivo o incierto. Escribe `glossary-review-llm.md` en `cacheDir` e imprime una tabla de resumen. Abra ese informe en Markdown para ver el texto de origen, las traducciones, los motivos y las correcciones sugeridas. `--locale` y `--path` limitan la comprobación. `--model` revisa solo con ese modelo, coincidiendo con el menú del modelo de Revisión de glosario del panel. Sin `--model`, la comprobación utiliza la cadena de reserva `translationModels` configurada. `--dry-run` cuenta las advertencias abiertas sin llamar a un modelo. `--json` imprime los veredictos. `check` reconoce automáticamente los falsos positivos confirmados por el modelo. `--no-apply-acks` deja esos falsos positivos abiertos. `--apply-fixes` guarda una corrección sugerida solo cuando supera la validación habitual. Los verdaderos positivos y los casos inciertos permanecen abiertos. La llamada puede generar costes.

`ack <ids...>` reconoce los problemas abiertos. `fix <id> --text <translation>` guarda una corrección validada para un segmento. `undo <ids...>` elimina las decisiones guardadas. `attach <id> --path <path> --source-hash <hash>` adjunta una decisión guardada a un segmento de origen revisado. `audit` analiza las fuentes actuales. `prune` previsualiza las decisiones no utilizadas y las elimina solo con `--yes` después de un análisis completo.

`--revision` rechaza un `glossary-review.json` obsoleto. `--dry-run` valida una decisión sin escribirla. `--recheck-glossary-warnings` sigue siendo una marca de traducción y puede llamar al modelo.

**Véase también:** [Glosario](/es/guide/glossary), [Revisión de glosario](/es/guide/translation-dashboard/glossary-review)
