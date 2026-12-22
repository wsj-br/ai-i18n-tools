<a id="shell-completions"></a>
# Completado de shell

El completado con Tab sugiere comandos, flags y valores comunes de `ai-i18n-tools`, como configuraciones regionales, proveedores y plantillas. Los scripts son estáticos: una vez instalados, Tab permanece dentro del shell y no inicia la CLI.

`ai-i18n-tools` debe estar en `PATH`. Los completados no se adjuntan a `npx ai-i18n-tools` o `pnpm dlx ai-i18n-tools` a menos que defina una función de shell coincidente.

La primera instalación es opcional. Las actualizaciones posteriores sobrescriben automáticamente los archivos de autocompletado que ya están instalados. Consulte [Actualizar después de una actualización](#refresh-after-an-upgrade).

<a id="supported-shells"></a>
## Shells compatibles

| Shell | Completado programable |
| --- | --- |
| bash 4+ | Sí. Instale el paquete `bash-completion` para la carga diferida. |
| zsh | Sí. Requiere `compinit`. |
| fish | Sí. |
| tcsh | Sí. Las sugerencias que contienen espacios no son fiables. |
| ksh93 / ksh93u+m | Sí, cuando el shell proporciona `complete` / `compgen`. |
| PowerShell | Sí. |

POSIX `sh` y dash no tienen completado con Tab. mksh, pdksh, ksh88 y csh solo completan nombres de archivos y comandos. Utilice bash, zsh o fish si desea el completado de comandos.

No coloque `source <(ai-i18n-tools completions zsh)` en un archivo de inicio. Eso iniciaría la CLI en cada terminal nuevo. Escriba el script en un archivo una sola vez.

<a id="install"></a>
## Instalación

Imprimir un script:

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion` es un alias de `completions`.

Escriba el archivo del shell actual en el directorio de completado del usuario:

```bash
ai-i18n-tools completions install
```

Pase un nombre de shell para instalar uno diferente: `ai-i18n-tools completions install zsh`.

<a id="bash"></a>
### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

Reinicie el shell o ejecute `source ~/.local/share/bash-completion/completions/ai-i18n-tools`. En macOS, instale una versión actual de bash y `bash-completion@2` desde Homebrew.

<a id="zsh"></a>
### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

Añada esto a `~/.zshrc` antes de `compinit`:

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Los usuarios de Oh My Zsh pueden escribir `_ai-i18n-tools` en `~/.oh-my-zsh/completions` en su lugar.

<a id="fish"></a>
### fish

```fish
mkdir -p ~/.config/fish/completions
ai-i18n-tools completions fish > ~/.config/fish/completions/ai-i18n-tools.fish
```

<a id="tcsh"></a>
### tcsh

```tcsh
mkdir -p ~/.tcsh/completions
ai-i18n-tools completions tcsh > ~/.tcsh/completions/ai-i18n-tools.tcsh
echo 'source ~/.tcsh/completions/ai-i18n-tools.tcsh' >> ~/.tcshrc
```

<a id="ksh93"></a>
### ksh93

```ksh
mkdir -p ~/.ksh/completions
ai-i18n-tools completions ksh > ~/.ksh/completions/ai-i18n-tools.ksh
echo '. ~/.ksh/completions/ai-i18n-tools.ksh' >> ~/.kshrc
```

<a id="powershell"></a>
### PowerShell

```powershell
$dir = Join-Path $HOME ".config/powershell/completions"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
ai-i18n-tools completions powershell > (Join-Path $dir "ai-i18n-tools.ps1")
Add-Content $PROFILE ". `"$dir/ai-i18n-tools.ps1`""
```

En Windows, `completions install powershell` escribe `Documents\PowerShell\Completions\ai-i18n-tools.ps1`. Ejecute ese archivo mediante dot-source desde `$PROFILE`.

<a id="refresh-after-an-upgrade"></a>
## Actualizar tras una mejora

Los archivos de autocompletado instalados se actualizan automáticamente. No se requiere ningún comando adicional.

`ai-i18n-tools upgrade` los actualiza antes de finalizar. Después de `npm update`, `pnpm up`, una segunda ejecución del instalador independiente o un binario reemplazado, el siguiente comando de la nueva versión realiza la misma actualización.

Un archivo se sobrescribe cuando todavía contiene el marcador `ai-i18n-tools completion` y la versión registrada no es la de la CLI en ejecución. Un shell sin ningún archivo de autocompletado instalado permanece así. Abra un nuevo shell después para que la sesión actual cargue el nuevo script.

Para ejecutar la actualización inmediatamente:

```bash
ai-i18n-tools completions refresh
```

Establezca `AI_I18N_NO_COMPLETION_REFRESH` para desactivar esta actualización, incluido el comando anterior. Los entornos de CI también la omiten.

<a id="what-tab-completes"></a>
## Qué completa la tecla Tab

- Nombres de comandos, incluidos los subcomandos `dash` y `glossary-review`
- Flags para el comando actual, incluidos los flags negados como `--no-ui`
- Valores conocidos para flags como `--provider`, `--template`, `--ui-lang`, `--locale`, `--prompt-format` y `--type`
- Nombres de archivos o directorios para flags de ruta como `--config`, `--path` y `--file`

`--locale` utiliza el catálogo de idiomas incluido. `--ui-block` y las claves de proveedor personalizadas de la configuración de un proyecto se dejan como texto libre.
