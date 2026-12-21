<a id="failures-document-translation"></a>
# Fallos (traducción de documentos)

La pestaña **Fallos** es solo para la traducción de **documentación**. Lee los registros de fallos escritos en SQLite cuando un segmento no pudo traducirse correctamente para una configuración regional, por ejemplo, una salida de modelo vacía o no válida, errores de validación post-traducción (`AST mismatch`, fugas de marcadores de posición y comprobaciones de **calidad** similares), o una condición **fatal** que bloqueó el progreso.

Le ayuda a responder: *¿qué segmento de origen falló, para qué configuración regional y modelo, y qué texto de error se registró?*

<a id="when-to-use-it"></a>
## Cuándo usarlo

- Después de que `translate-docs` o `sync` finalicen con errores, configuraciones regionales parciales o registros confusos: ordene y filtre los fallos en lugar de solo desplazarse por la salida del terminal.
- Cuando desee **priorizar la reelaboración**: ordene por **# Fallos** para que los segmentos que fallaron repetidamente en los reintentos aparezcan primero; estos son candidatos sólidos para **simplificar o reformatear** en el markdown de origen.
- Cuando necesite el **segmento exacto** (ruta de archivo, sugerencia de línea, hash de origen y texto de origen completo) para editar el párrafo correcto en su repositorio.

<a id="why-source-edits-matter"></a>
## Por qué son importantes las ediciones de origen

El marcado en línea denso (**negrita** mezclada con `` `code` ``, énfasis anidado, oraciones largas con muchos tramos) dificulta que los modelos devuelvan traducciones que aún pasen las comprobaciones estructurales. Los segmentos con **múltiples fallos registrados** generalmente mejoran más al **reescribir o dividir** el origen (o mover ejemplos a bloques de código cercados) que al volver a ejecutar la traducción en texto sin cambios. Esto se alinea con [Markdown complejo y comprobaciones de calidad fallidas](/es/guide/documents/#complex-markdown-and-failed-quality-checks).

<a id="how-to-use-the-tab"></a>
## Cómo usar la pestaña

1. Abra **Failures** en el panel de control.
2. Lea la franja de **summary**: segmentos con cualquier error, además de los recuentos para segmentos con **1**, **2** o **3+** registros de error.
3. Utilice la tarjeta de **Filters** etiquetada: **filename** parcial, **locale**, **model**, **quality error** (los valores provienen de su caché), **fatal only**, orden y, opcionalmente, **source hash**, **source text** o subcadena de **error message**; luego presione **Apply**, **Enter** o **Clear**.
4. Elija **Sort: # Failures** (predeterminado) o **Sort: filepath + line #**.
5. Utilice la paginación en la parte superior o inferior de la tabla. **Haga clic en una fila** para expandir el texto fuente completo. La columna **Model** muestra el modelo de fallo y, cuando está disponible, el modelo de una entrada de caché correcta posterior.
6. El control de enlace 🔗 registra sugerencias de archivo/línea en la **terminal** donde se está ejecutando `ai-i18n-tools dashboard`.
7. Las advertencias de etiquetas de interfaz bloqueadas se revisan en **Glossary Review**. Una fila de fallos cuyo error es `Glossary label missing` aún dispone de **Add skip**, que escribe una entrada `glossary.labelCheckSkips` más amplia. Prefiera una confirmación o corrección cuando solo un segmento sea incorrecto.
8. Corrija el **source file** en su proyecto y, a continuación, vuelva a ejecutar `translate-docs` o `sync`. Si la lista parece **out of date** después de una ejecución correcta, ejecute `ai-i18n-tools sync --force-update` y recargue el panel. Una advertencia de etiqueta de glosario no detiene la ejecución; vuelva a comprobar esos segmentos almacenados en caché con `--recheck-glossary-warnings`.

Para la depuración basada en archivos junto con la interfaz de usuario, pase el global `--debug-failed` en `translate-docs`, `translate-ui`, `translate-json`, `translate-svg` o `sync` para escribir un archivo `FAILED-TRANSLATION` en `cacheDir` para cada intento de modelo descartado (solicitud, salida sin procesar, error de validación), incluidas las advertencias de script-fallback, no solo cuando todos los modelos fallan. Consulte [Comportamiento de la caché y banderas `translate-docs`](/es/guide/documents/cli-options#cache-behaviour-and-translate-docs-flags).

<a id="failures-vs-markdown-issues"></a>
## Fallos vs. problemas de Markdown

| | **Fallos** | **Problemas de Markdown** |
| --- | --- | --- |
| Cuándo se registran | Durante la traducción (por configuración regional) | Antes de la traducción (escaneo de origen) |
| Causa típica | Mala salida del modelo, errores de validación | Énfasis no emparejado, tramos de código no cerrados, negrita fuera de los enlaces |
| Solución | Editar origen y volver a traducir | Corregir el markdown de origen, luego volver a traducir |

Consulte [Problemas de Markdown](/es/guide/translation-dashboard/markdown-issues) para las comprobaciones estáticas previas a la traducción.
