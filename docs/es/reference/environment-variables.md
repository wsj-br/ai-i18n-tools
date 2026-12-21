<a id="environment-variables"></a>
# Variables de entorno

<a id="provider-api-keys"></a>
## Claves de API de proveedor

`init -P <provider>` selecciona ese preajuste integrado y la clave de API en la tabla siguiente. Sobrescriba el nombre de la variable para un proveedor con `providers.<name>.apiKeyEnv`. Ollama no tiene clave de API.

| Variable | Proveedor |
| --- | --- |
| `OPENROUTER_API_KEY` | `openrouter` |
| `OPENAI_API_KEY` | `openai` |
| `ANTHROPIC_API_KEY` | `anthropic` |
| `GOOGLE_API_KEY` | `gemini` |
| `DEEPSEEK_API_KEY` | `deepseek` |
| `CEREBRAS_API_KEY` | `cerebras` |
| `GROQ_API_KEY` | `groq` |
| `MISTRAL_API_KEY` | `mistral` |
| `XAI_API_KEY` | `xai` |
| `NVIDIA_API_KEY` | `nvidia` |
| `ALIBABA_API_KEY` | `alibaba` |
| `APIKEYFAN_API_KEY` | `apikeyfan` |
| `CHEAPERINFERENCE_API_KEY` | `cheaperinference` |

La clave es necesaria cuando ese proveedor está activo. Para `apikeyfan`, la `APIFUN_API_KEY` heredada se acepta cuando `APIKEYFAN_API_KEY` no está establecida o está vacía. Una `apiKeyEnv` personalizada deshabilita esta alternativa. URL preestablecidas: [Proveedores integrados](/es/guide/providers-and-models#built-in-providers).

<a id="provider-base-urls"></a>
## URLs base de proveedor

Estas dos variables sustituyen a `baseUrl` para un proveedor configurado. Cualquier otro ajuste preestablecido cambia su URL en la configuración (`providers.<name>.baseUrl`), no mediante una variable de entorno.

| Variable | Sustituye a |
| --- | --- |
| `OPENROUTER_BASE_URL` | `providers.openrouter.baseUrl` (solo cuando ese proveedor está configurado) |
| `OLLAMA_BASE_URL` | `providers.ollama.baseUrl` (solo cuando ese proveedor está configurado) |

<a id="tool-and-run"></a>
## Herramienta y ejecución

| Variable | Descripción |
| --- | --- |
| `AI_I18N_LANG` | Idioma para la propia interfaz de usuario de la herramienta (ayuda de la CLI, registros, panel de control). Sustituido por `-L` / `--ui-lang`; sobrescribe la configuración `uiLanguage`. Consulte [Idioma de la interfaz de usuario de la herramienta](/es/guide/tool-ui-language). |
| `I18N_SOURCE_LOCALE`    | Anula `sourceLocale` en tiempo de ejecución.               |
| `I18N_TARGET_LOCALES`   | Códigos de configuración regional separados por comas para anular `targetLocales`.  |
| `I18N_LOG_LEVEL` | Nivel del registrador (`debug`, `info`, `warn`, `error`). Los valores desconocidos (incluido `silent`) vuelven a `info`. |
| `NO_COLOR`              | Cuando vale `1`, desactiva los colores ANSI en la salida del registro.             |
| `I18N_LOG_SESSION_MAX`  | Número máximo de líneas guardadas por sesión de registro (por defecto `5000`).           |

<a id="update-check"></a>
### Comprobación de actualizaciones

Después de que un comando finaliza en un terminal, la CLI comprueba la última versión de GitHub y muestra un aviso en stderr cuando hay una versión más reciente disponible. El Translation Dashboard muestra el mismo aviso en su encabezado. El resultado se almacena en caché durante un día en `update-check.json` dentro del directorio de caché del usuario (`$XDG_CACHE_HOME/ai-i18n-tools` o `~/.cache/ai-i18n-tools` en Linux, `~/Library/Caches/ai-i18n-tools` en macOS, `%LOCALAPPDATA%\ai-i18n-tools\Cache` en Windows). Una solicitud fallida también se almacena en caché y no muestra nada. Establezca cualquiera de estas variables en el shell para desactivar la comprobación:

| Variable | Descripción |
| --- | --- |
| `AI_I18N_NO_UPDATE_CHECK` | Cualquier valor distinto de vacío, `0` o `false` desactiva la comprobación. |
| `NO_UPDATE_NOTIFIER` | Igual que `AI_I18N_NO_UPDATE_CHECK`. |
| `CI` | Igual que `AI_I18N_NO_UPDATE_CHECK`. La mayoría de los servicios de CI lo establecen. |

Estas variables no se leen desde archivos `.env`.

<a id="completion-refresh"></a>
### Actualización de la finalización

Tras una actualización, o al ejecutar el primer comando de una nueva versión, la CLI sobrescribe los archivos de finalización de shell que ya están instalados. Consulte [Finalizaciones de shell](/es/guide/shell-completions#refresh-after-an-upgrade). Establezca esta variable para omitir dicha actualización:

| Variable | Descripción |
| --- | --- |
| `AI_I18N_NO_COMPLETION_REFRESH` | Cualquier valor distinto de vacío, `0` o `false` deshabilita la actualización. |
| `CI` | Igual que `AI_I18N_NO_COMPLETION_REFRESH`. La mayoría de los servicios de CI la establecen. |

Cuando no se configura ninguna clave de API del proveedor, la CLI y `doctor` leen `.env` y `.env.local` del directorio que contiene `ai-i18n-tools.config.json`. Solo se copian las variables de las tablas anteriores (además de una `providers.*.apiKeyEnv` personalizada), y solo cuando esa variable no está configurada. `.env.local` prevalece cuando ambos archivos establecen el mismo nombre. Una advertencia indica el archivo y las variables que se leyeron. `doctor` repite una advertencia por archivo en la sección de Entorno y las cuenta en el resumen. Esa advertencia sale con código 0 a menos que `--strict` esté configurado, lo que sale con código 1. Un error sale con código 2. Si alguna clave de API del proveedor ya tiene un valor, no se lee ninguno de los archivos.
