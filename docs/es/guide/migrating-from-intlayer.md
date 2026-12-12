<a id="migrating-from-intlayer-to-source-string-calls"></a>
# Migración de Intlayer a llamadas de cadena de origen

[Intlayer](https://intlayer.org/) es ideal para aplicaciones que gestionan traducciones mediante diccionarios de contenido tipados o sistemas de gestión de traducciones. `ai-i18n-tools` se dirige a un flujo de trabajo diferente: código que utiliza llamadas de cadena de origen como `t('English source')`. La cadena dentro de `t()` está escrita en `sourceLocale`, que puede ser cualquier idioma. El inglés en estos ejemplos es solo un ejemplo. Al mantener esa cadena de origen directamente en el código, este enfoque simplifica el mantenimiento y reduce la complejidad. Cuando este modelo se ajusta a sus necesidades, `migrate-intlayer` importa sus diccionarios existentes y reescribe automáticamente los sitios de llamada compatibles. Deja los sitios restantes sin cambios y genera un informe con instrucciones de reemplazo específicas, lo que le permite completar la migración por etapas o entregar el informe a un agente de codificación de IA para que complete la migración por usted.

¿Ya usas archivos de traducción JSON de i18next? No necesitas este comando de migración; en su lugar, utiliza la [canalización JSON](/es/guide/json#i18next-namespace-files).

::: tip ¿Traducir in situ o migrar?
Esta página traslada su aplicación de Intlayer a las llamadas de cadena de origen `t()` de ai-i18n-tools, como `t('English source')`. La cadena está escrita en `sourceLocale`, que puede ser cualquier idioma. Si desea mantener Intlayer en tiempo de ejecución y solo rellenar las traducciones que faltan, utilice [`translate-intlayer`](/es/guide/translating-intlayer) en su lugar — traduce las `*.content.ts` que deja in situ.
:::

<a id="what-migrate-intlayer-does"></a>
## Qué hace `migrate-intlayer`

1. Analiza las exportaciones predeterminadas de `*.content.ts` (`key` + `content` + `t({ locale: '…' })` elementos hoja).
2. Inicializa `ui.stringsJson` y los archivos por configuración regional en `ui.flatOutputDir` a partir del texto de la configuración regional de origen y de cualquier traducción ya existente en el diccionario. Las filas importadas no tienen campo `models` (no fueron traducidas automáticamente en esta ejecución).
3. Reescribe los sitios de llamada **seguros**:
   - `binding.path.to.leaf.value` → `t('English source')`
   - `binding.path.value.replace('{token}', expr)` → <code v-pre>t('English {{token}}', { token: expr })</code>
4. Deja otros usos (claves dinámicas, propagaciones JSX, `.replace().replace()` encadenados, desestructuración) para revisión manual. El informe proporciona sugerencias de reemplazo e importaciones donde puede resolver el texto de origen. Los elementos hoja del diccionario no compatibles se informan por separado.
5. Simulación por defecto. Pase `--write` para aplicar la inicialización del catálogo y las reescrituras seguras. El informe siempre se genera. Incluye candidatos para limpieza, nuevas claves de catálogo y un ejemplo de arranque en tiempo de ejecución.

<a id="migrate-your-project"></a>
## Migra tu proyecto

1. Instala `ai-i18n-tools` (consulta [Instalación](/es/guide/installation)). Si tu proyecto aún no tiene un `ai-i18n-tools.config.json`, genera uno:

   ```bash
   ai-i18n-tools init -P gemini
   ```

Edita `sourceLocale` y `targetLocales` para que coincidan con los locales ya presentes en tus diccionarios de Intlayer, y configura `ui.sourceRoots`, `ui.stringsJson`, `ui.flatOutputDir` para que apunten al código fuente de tu aplicación y a las rutas de catálogo deseadas — las mismas claves que usa `translate-ui`, consulta [Cadenas de UI — Paso 1: Inicializar](/es/guide/ui-strings/#step-1-initialise).
2. Ejecuta primero una prueba en seco: `ai-i18n-tools migrate-intlayer` (sin `--write`). Lee `migrate-intlayer-report.md` para ver qué encuentra y qué puntos de llamada necesitan revisión manual antes de realizar cambios en los archivos.
3. `ai-i18n-tools migrate-intlayer --write` para poblar `ui.stringsJson` / `ui.flatOutputDir` y reescribir los puntos de llamada seguros.
4. Pasa el informe regenerado `migrate-intlayer-report.md` a un agente de codificación de IA (recomendado), o revísalo tú mismo siguiendo estos pasos:

- Revise tanto la **revisión manual** como los **elementos hoja del diccionario no compatibles**, incluso si cada sitio de llamada detectado fue reescrito. Migre el contenido no compatible sin perder el comportamiento o las traducciones existentes. Si una asignación no se resuelve, mantenga el diccionario y el código dependiente y deténgase antes de la limpieza o extracción.
   - Busque consumidores fuera de las rutas escaneadas. Elimine solo los archivos de diccionario, hooks y proveedores no utilizados confirmados.
   - Combine el arranque en el módulo i18n de su aplicación, conservando la inicialización existente. En el control de configuración regional, espere a `loadLocale(next)` y luego a `i18n.changeLanguage(next)`; la primera llamada solo registra el paquete plano.
   - Ejecute siempre `ai-i18n-tools extract` antes de compilar. Escribe `ui-languages.json`, que el arranque importa, incluso cuando no se añadió ninguna cadena nueva. Revise la diferencia del catálogo. Ejecute `ai-i18n-tools translate-ui` solo para traducciones faltantes cuando esté autorizado. Una `sync` completa también podría traducir archivos no relacionados, incluido el bloque README predeterminado.
   - Pruebe la configuración regional de origen y una configuración regional migrada. Una vez que nada importe `intlayer` o `react-intlayer`, elimine esas dependencias y recompile.

<a id="run-the-example"></a>
## Ejecutar el ejemplo

Los pasos anteriores se aplican a cualquier proyecto de Intlayer. El ejemplo de [intlayer-migration](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/intlayer-migration) los recorre en una pequeña aplicación Vite + React con casos básicos (reescritura automática) y complejos (revisión manual), para que puedas ver el informe y el bootstrap de tiempo de ejecución antes de probarlo en tu propio código. `intlayer-pristine/` nunca se modifica; `src/` es la copia de trabajo.

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
pnpm reset
pnpm migrate:dry
pnpm migrate:write
```

Entregue `migrate-intlayer-report.md` a un agente de codificación de IA (o edite usted mismo los archivos marcados). Adapte el módulo de tiempo de ejecución del informe para `src/i18n.ts` y siga las comprobaciones de limpieza anteriores. El script de traducción del ejemplo puede llamar a su proveedor.

```bash
pnpm i18n:sync
pnpm dev
```

`pnpm i18n:sync` ejecuta `extract` primero, que escribe `ui-languages.json`. El bootstrap importa ese archivo, así que inicie la aplicación solo después de la extracción. No edite `strings.json`, los archivos de locale planos, ni `ui-languages.json` manualmente.

`pnpm reset` copia `intlayer-pristine/` de nuevo sobre `src/` y borra los catálogos generados para que pueda empezar de nuevo.

Tutorial completo: [examples/intlayer-migration/README.md](https://github.com/wsj-br/ai-i18n-tools/blob/main/examples/intlayer-migration/README.md).

<a id="command"></a>
## Comando

```bash
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
```

Requiere `ui.stringsJson` y `ui.flatOutputDir` en la configuración (igual que `translate-ui`). No llama a un LLM.

| Opción | Significado |
| --- | --- |
| `[paths...]` | Archivos/directorios/globos a escanear (predeterminado: `ui.sourceRoots`) |
| `--write` | Sembrar el catálogo y reescribir sitios de llamada seguros (predeterminado: ejecución en seco) |
| `--report <path>` | Ruta del informe (predeterminado: `migrate-intlayer-report.md`) |
| `--content-glob <glob>` | Patrón glob de nombres de archivo de diccionario (valor predeterminado: `**/*.content.ts`) |
| `--t-import <specifier>` | Especificador de importación para el `t()` generado (predeterminado: `./i18n` relativo si existe `src/i18n.ts`, de lo contrario `i18next`) |

Después de `--write`, siga [Migrar su proyecto](#migrate-your-project). No edite `strings.json`, los archivos de configuración regional planos, ni `ui-languages.json` manualmente.

**Ver también:** [CLI — Cadenas de interfaz de usuario](/es/reference/cli-commands/ui-strings#migrate-intlayer), [Conectar i18next](/es/guide/ui-strings/i18next-runtime)
