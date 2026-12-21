<a id="glossary"></a>
# Glosario

La pestaña **Glosario** edita su CSV de glosario de usuario (`glossary.userGlossary` en la configuración). Las entradas aquí son sugerencias de terminología para `translate-ui`, `proofread-ui` y `translate-docs` (a través del glosario compartido). Las abreviaturas compactas de etiquetas de interfaz de usuario (por ejemplo, `Size` → `Tam` / `Tam.`) se mantienen para la traducción de la interfaz de usuario, pero se omiten al crear las indicaciones del documento, para que no empujen a los modelos hacia tokens <code v-pre>{{…}}</code> inventados en markdown/MDX.

La pestaña está oculta cuando `glossary.userGlossary` no está configurado.

<a id="csv-columns"></a>
## Columnas CSV

| Columna | Significado |
| --- | --- |
| **Cadena de idioma original** | Término o frase de origen |
| **locale** | Configuración regional de destino, o `*` para todas las configuraciones regionales |
| **Traducción** | Traducción preferida |
| **Contexto** | Explicación opcional en el idioma de origen del significado o uso previsto. Se envía solo cuando este término coincide con el lote actual. |
| **Forzar** | Cuando está marcada, el término debe traducirse exactamente como se indica |

<a id="add-a-row"></a>
## Añadir una fila

La página agrupa **Add row** y **Filters**. Utilice la tarjeta **Add row**:

1. Introduzca **Original**, **idioma** (`*` o un código de idioma de destino) y **Traducción**.
2. Opcionalmente, añada **Contexto** (notas de uso) y marque **Forzar**.
3. Haga clic en **Añadir**.

El archivo CSV se crea la primera vez que se añade si aún no existe.

<a id="edit-or-delete"></a>
## Editar o eliminar

- **Edición en línea** — cambie los campos directamente en la tabla y haga clic en **Guardar** en esa fila.
- **Eliminar** — elimine una fila con el control de eliminación.

Los cambios surten efecto en la siguiente ejecución de `translate-ui`, `proofread-ui`, `translate-docs` o `sync`. La edición de una nota de **Contexto** (o `glossary.contextFiles` en la configuración) actualiza automáticamente las traducciones en caché para el idioma afectado; no necesita `--force`.

<a id="label-check-skips"></a>
## Exclusiones de verificación de etiquetas

Debajo de la tabla CSV, la tarjeta **Label check skips** edita `glossary.labelCheckSkips` en la configuración del proyecto. Cada fila desactiva la comprobación de etiquetas de interfaz bloqueadas para un término en inglés y uno o más idiomas. Los patrones de archivo opcionales limitan la omisión a los documentos coincidentes. El término permanece como una sugerencia de aviso.

Añada una fila desde este panel o utilice **Add skip** en una fila de Failures cuyo error sea `Glossary label missing`. Al guardar, se escribe la configuración y se deja una `.backup.json` con marca de tiempo junto a ella. La siguiente ejecución de `translate-docs` o `sync` utiliza la lista. Una fila de caché marcada se reintenta con `--recheck-glossary-warnings`. Las confirmaciones y correcciones por segmento pertenecen a [Glossary Review](/es/guide/translation-dashboard/glossary-review).

Mantén los archivos de contexto como resúmenes concisos en Markdown o texto plano fuera de los árboles `docs[]` traducidos. El texto se envía al LLM en cada solicitud coincidente; no incluyas secretos ni datos personales. Cómo se crean esos archivos y el CSV se explica en [Glosario](/es/guide/glossary).

<a id="filters"></a>
## Filtros

Filtre por **original text**, **locale** (incluido `*`), **translation text** o subcadena de **Context** y, a continuación, pulse **Apply filters**, **Enter** o **Clear**.

<a id="dashboard-edits-and-glossary-auto-add"></a>
## Ediciones del panel y adición automática al glosario

Cuando corrige una cadena de interfaz de usuario en la pestaña **Cadenas de interfaz de usuario** o **Plurales de interfaz de usuario**, la siguiente ejecución de `translate-ui` puede añadir esa corrección al glosario automáticamente si `glossary.autoAddUserEditedToGlossary` es `true`. Utilice la pestaña Glosario para revisar, ajustar o eliminar esas filas añadidas automáticamente.
