<a id="cli--cache-maintenance"></a>
# CLI — Mantenimiento de caché

<a id="cleanup"></a>
### `cleanup`

**Resumen:** `ai-i18n-tools cleanup [--dry-run] [--backup <path>]`

Borra toda la tabla `markdown_source_issues`, luego ejecuta `sync --force-update` (extracción, UI, SVG, documentos y `translate-json` cuando está habilitado) para que los problemas de markdown se vuelvan a poblar para los documentos configurados actualmente. Luego:

- elimina filas de segmentos obsoletos (`last_hit_at` nulo / ruta de archivo vacía);
- elimina filas de `file_tracking` cuya ruta de origen resuelta falta en el disco;
- elimina filas de traducción cuyos metadatos de `filepath` apuntan a un archivo que falta;
- poda filas de `translation_failures` huérfanas;
- elimina filas de caché para locales ausentes de la configuración (`sourceLocale`, raíz `targetLocales` y cualquier `docs[]` / `json[]` `targetLocales` por bloque).

Solo caché para configuraciones regionales retiradas: los documentos generados, los archivos de interfaz de usuario planos y las entradas de `strings.json` se dejan intactos (utilice [`purge-locale`](#purge-locale) para eliminarlos). `cleanup` informa sobre la preparación y la limpieza de la caché como fases independientes y, a continuación, imprime su propio resultado después de la limpieza, incluso cuando la sincronización se realizó correctamente pero la limpieza falló. Los recuentos de limpieza abarcan los segmentos obsoletos, las `file_tracking` huérfanas, las traducciones huérfanas, los errores huérfanos, las configuraciones regionales no configuradas y el recuento inicial de eliminación de problemas de Markdown.

**Opciones clave:** `--dry-run`, `--backup`

`--backup <path>` escribe una copia de seguridad de SQLite en la ruta especificada antes de las modificaciones (no se crea una copia de seguridad a menos que se establezca esta marca).

---

<a id="clean-temp"></a>
### `clean-temp`

**Resumen:** `ai-i18n-tools clean-temp [-r | --root <path>] [-f | --force] [--dry-run]`

No requiere configuración. Recorre un árbol de directorios (predeterminado: cwd) en busca de `*.log`, `*.tmp` y `cache.db.backup*.sqlite`, e imprime rutas `./…` como `find -print`. Con coincidencias: solicita confirmación `Delete these files? (y/n)` a menos que se especifique `-f` / `--force` (eliminar sin solicitar confirmación). Sin coincidencias: sale sin solicitar confirmación. `--dry-run`: solo lista, sin solicitar confirmación ni eliminar (anula `--force`).

**Opciones clave:** `-r` / `--root`, `-f` / `--force`, `--dry-run`

---

<a id="purge-locale"></a>
### `purge-locale`

**Resumen:** `ai-i18n-tools purge-locale -l <code> [-l <code> …] [options]`

Eliminar todas las filas en caché para la(s) configuración(es) regional(es) dada(s) de `translations`, `file_tracking` y `translation_failures`, y los artefactos generados para esa configuración regional: documentos traducidos (salidas `.md` / `.mdx` / `.astro` resueltas de `docs[]`, incluyendo salidas huérfanas cuyo origen fue eliminado — encontradas al rastrear el árbol de salida de cada bloque, excepto cuando se configura un `pathTemplate` personalizado), el archivo de interfaz de usuario plano por configuración regional (`<flatOutputDir>/<locale>.json`), el `.po` / `.mo` de Gettext de la configuración regional cuando está configurado, el satélite `.resx` de la configuración regional (`{baseName}.{culture}.resx`; el `{baseName}.resx` neutro permanece), y las entradas de la configuración regional en `strings.json`.

Los locales se pasan a través de `-l` / `--locale` repetibles (normalizados a BCP-47). Imprime recuentos por local (filas de caché, documentos, entradas de `strings.json`, archivo plano); advierte (no da error) para los locales sin nada que purgar. Solicita confirmación a menos que `-y` / `--yes` / `-f` / `--force`. `--dry-run`: informa los recuentos y los archivos que se eliminarían, no elimina nada. `--keep-files`: purga solo la caché de SQLite, dejando los archivos generados y `strings.json` intactos. No se realiza una copia de seguridad de SQLite a menos que se pase `--backup <path>`, lo que escribe una copia de seguridad en esa ruta antes de la eliminación.

**Opciones clave:** `-l` / `--locale`, `--dry-run`, `-y` / `--yes`, `-f` / `--force`, `--keep-files`, `--backup`
