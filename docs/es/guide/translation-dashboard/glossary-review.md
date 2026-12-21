<a id="glossary-review"></a>
# Revisión del glosario

La pestaña **Glossary Review** revisa las advertencias de etiquetas de glosario que quedan tras la traducción del documento. El distintivo de la pestaña muestra el recuento de segmentos abiertos.

Durante `translate-docs` o `sync`, una etiqueta de interfaz de usuario citada de dos a cinco palabras debe aparecer en la traducción como la redacción de catálogo del glosario. Una etiqueta citada es un intervalo completo en negrita o en código en línea, un encabezado que es la etiqueta o una línea que contiene solo esa etiqueta. La coincidencia no distingue entre mayúsculas y minúsculas y busca la frase del catálogo como una subcadena. El alemán también acepta la ortografía del catálogo en mayúsculas.

Si todos los modelos configurados siguen omitiendo esa redacción, el segmento se escribe y se almacena en caché de todos modos, con una advertencia de etiqueta de glosario. El código de salida permanece en 0. Esas advertencias abiertas son el trabajo pendiente que revisa esta pestaña. La lista cubre todo el proyecto, incluidos los archivos que se omitieron en la última ejecución de traducción.

Utilice esta pestaña cuando una traducción mantenga una advertencia de etiqueta de glosario, cuando necesite silenciar un falso positivo o cuando desee guardar la redacción aprobada para un segmento del documento.

<a id="views"></a>
## Vistas

| Vista | Muestra |
| --- | --- |
| **Abierto** | Etiquetas que aún no superan la comprobación actual |
| **Reconocido** | Falsos positivos silenciados para el documento, la configuración regional, el origen, la traducción y el término esperado exactos |
| **Correcciones** | Redacción de segmento aprobada |
| **Necesita revisión** | Decisiones cuyo origen, traducción o términos del glosario han cambiado, o cuya salida del documento aún no está actualizada |

La página agrupa **View**, **Filters**, **Model review**, **List actions** y **Maintenance**. En una pantalla ancha, **View** se sitúa junto a **Filters**, y **Model review** se sitúa junto a **List actions**. Elija una vista para cambiar la lista inmediatamente. Filtre más detalladamente por configuración regional, archivo o término y, a continuación, pulse **Apply**, **Enter** o **Clear**. Cada elemento abierto muestra el origen y la traducción actual uno al lado del otro. El icono de ayuda situado junto al resumen de la página abre una ventana modal más amplia con tablas de vistas y acciones.

<a id="actions"></a>
## Acciones

- **Acknowledge** silencia una etiqueta faltante. Una segunda etiqueta faltante en el mismo segmento permanece abierta.
- **Edit a correction** abre un modal para la redacción aprobada y la almacena después de las comprobaciones de estructura, marcadores de posición, scripts, términos forzados y etiquetas restantes. El texto de origen se muestra en un campo de solo lectura.
- **Accept model suggestion** aparece después de **Ask a model to review** cuando esa tarjeta incluye una corrección sugerida. Guarda la sugerencia como la traducción aprobada tras las mismas comprobaciones de validación.
- **Open in Documentation** cambia a la pestaña **Documentation** con el hash de origen y la configuración regional de esa fila ya filtrados.
- Cada tarjeta abierta tiene un menú de modelo y **Retranslate**. Esa acción solicita al modelo seleccionado que traduzca el segmento de nuevo y escribe el resultado en la caché. El archivo del documento actual permanece hasta el siguiente `translate-docs` o `sync`.
- **Delete translation** se encuentra al final de las acciones de la tarjeta. Elimina la traducción almacenada en caché para ese hash de origen y configuración regional, de modo que el siguiente `translate-docs` o `sync` pueda volver a solicitarlo al modelo. El archivo del documento actual permanece hasta esa ejecución. Una corrección de revisión de glosario guardada sigue aplicándose hasta que la deshaga.
- **Ask a model to review** se encuentra en **Model review** en la vista **Open**. Envía las advertencias abiertas al modelo seleccionado y solicita una sugerencia de corrección cuando una edición de solo traducción puede restaurar la redacción del catálogo. El menú enumera los modelos de la caché del proveedor de servicios OpenRouter que aún tienen un proveedor, como `id ($blended/index)`, por ejemplo `google/gemma-4-31b-it ($0.25/95.4)`. Las comprobaciones nuevas se reutilizan. Las comprobaciones caducadas se actualizan. Un modelo sin proveedor queda excluido. El valor predeterminado es la primera entrada de `translationModels`. La página muestra **Loading glossary review…** mientras se carga, y **Calling the model, please wait for the response…** mientras se ejecuta la comprobación. Cada tarjeta muestra entonces un veredicto de falso positivo, verdadero positivo o incierto, además de la corrección sugerida cuando el modelo ha devuelto una. El encabezado de la entrada también muestra el modelo que produjo la traducción actual. **Acknowledge model false positives** y **Apply suggested corrections** permanecen ocultos hasta que acepte esos veredictos. La comprobación escribe `glossary-review-llm.md` bajo `cacheDir` y puede incurrir en costes.
- **Select all** marca todas las filas visibles. **Select false positives** aparece después de una ejecución del modelo y marca las filas que el modelo ha señalado como falsos positivos. **Acknowledge selected** silencia las advertencias abiertas marcadas. **Undo selected** aparece en las vistas de decisiones guardadas.
- **Undo** elimina una decisión guardada. **Undo selected** elimina las decisiones guardadas marcadas.
- **Attach to current source** es necesario después de una edición o movimiento de origen. El panel no realiza coincidencias por número de línea.
- **Audit** y **Preview cleanup** se encuentran en **Maintenance**. Audit escanea los orígenes actuales y las decisiones guardadas, luego muestra el resultado y cualquier hallazgo bajo **Maintenance**. Preview cleanup enumera las decisiones no utilizadas y las elimina solo después de la confirmación y un escaneo completo. Pase el cursor sobre esos botones, y **Undo selected**, para obtener una breve sugerencia.

Estas acciones escriben `glossary-review.json` junto a la configuración del proyecto. No crean reglas de `glossary.labelCheckSkips`. Después de una corrección, ejecute `translate-docs` o `sync` para actualizar el documento. Una decisión guardada no es lo mismo que un archivo regenerado.

La misma instantánea está disponible desde `ai-i18n-tools glossary-review report`. `ai-i18n-tools glossary-review check --model <id>` revisa con la misma elección de modelo que el menú del panel. Consulte [Glossary](/es/guide/glossary) y [`glossary-review`](/es/reference/cli-commands/tools#glossary-review).
