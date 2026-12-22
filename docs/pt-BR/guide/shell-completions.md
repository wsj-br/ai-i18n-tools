<a id="shell-completions"></a>
# Preenchimento automático do shell

O preenchimento com Tab sugere comandos, sinalizadores e valores comuns do `ai-i18n-tools`, como localidades, provedores e modelos. Os scripts são estáticos: após serem instalados, o Tab permanece dentro do shell e não inicia a CLI.

O `ai-i18n-tools` deve estar no `PATH`. Os preenchimentos não são anexados ao `npx ai-i18n-tools` ou `pnpm dlx ai-i18n-tools` a menos que você defina uma função de shell correspondente.

A primeira instalação é opcional. Atualizações posteriores reescrevem automaticamente os arquivos de conclusão que já estão instalados. Consulte [Atualizar após uma atualização](#refresh-after-an-upgrade).

<a id="supported-shells"></a>
## Shells compatíveis

| Shell | Preenchimento programável |
| --- | --- |
| bash 4+ | Sim. Instale o pacote `bash-completion` para carregamento lento (lazy loading). |
| zsh | Sim. Requer `compinit`. |
| fish | Sim. |
| tcsh | Sim. Sugestões que contêm espaços não são confiáveis. |
| ksh93 / ksh93u+m | Sim, quando o shell fornece `complete` / `compgen`. |
| PowerShell | Sim. |

O `sh` POSIX e o dash não possuem preenchimento com Tab. mksh, pdksh, ksh88 e csh completam apenas nomes de arquivos e comandos. Use bash, zsh ou fish quando desejar o preenchimento de comandos.

Não coloque o `source <(ai-i18n-tools completions zsh)` em um arquivo de inicialização. Isso iniciaria a CLI a cada novo terminal. Grave o script em um arquivo uma única vez.

<a id="install"></a>
## Instalação

Exibir um script:

```bash
ai-i18n-tools completions bash
ai-i18n-tools completions zsh
ai-i18n-tools completions fish
ai-i18n-tools completions tcsh
ai-i18n-tools completions ksh
ai-i18n-tools completions powershell
```

`completion` é um alias de `completions`.

Grave o arquivo do shell atual no diretório de preenchimento do usuário:

```bash
ai-i18n-tools completions install
```

Passe um nome de shell para instalar um diferente: `ai-i18n-tools completions install zsh`.

<a id="bash"></a>
### bash

```bash
mkdir -p ~/.local/share/bash-completion/completions
ai-i18n-tools completions bash > ~/.local/share/bash-completion/completions/ai-i18n-tools
```

Recarregue o shell ou execute `source ~/.local/share/bash-completion/completions/ai-i18n-tools`. No macOS, instale um bash atual e o `bash-completion@2` via Homebrew.

<a id="zsh"></a>
### zsh

```zsh
mkdir -p ~/.zsh/completions
ai-i18n-tools completions zsh > ~/.zsh/completions/_ai-i18n-tools
```

Adicione isto ao `~/.zshrc` antes de `compinit`:

```zsh
fpath=(~/.zsh/completions $fpath)
autoload -U compinit && compinit
```

Usuários do Oh My Zsh podem escrever `_ai-i18n-tools` no `~/.oh-my-zsh/completions` em vez disso.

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

No Windows, o `completions install powershell` escreve o `Documents\PowerShell\Completions\ai-i18n-tools.ps1`. Faça o dot-source desse arquivo a partir do `$PROFILE`.

<a id="refresh-after-an-upgrade"></a>
## Atualizar após um upgrade

Os arquivos de conclusão instalados são atualizados automaticamente. Nenhum comando extra é necessário.

O `ai-i18n-tools upgrade` os atualiza antes de ser encerrado. Após `npm update`, `pnpm up`, uma segunda execução do instalador autônomo ou um binário substituído, o próximo comando da nova versão realiza a mesma atualização.

Um arquivo é reescrito quando ainda contém o marcador `ai-i18n-tools completion` e a versão registrada não é a da CLI em execução. Um shell sem arquivo de conclusão instalado permanece assim. Abra um novo shell posteriormente para que a sessão atual carregue o novo script.

Para executar a atualização imediatamente:

```bash
ai-i18n-tools completions refresh
```

Defina `AI_I18N_NO_COMPLETION_REFRESH` para desativar essa atualização, incluindo o comando acima. Ambientes de CI também a ignoram.

<a id="what-tab-completes"></a>
## O que o Tab completa

- Nomes de comandos, incluindo subcomandos `dash` e `glossary-review`
- Flags para o comando atual, incluindo flags negadas como `--no-ui`
- Valores conhecidos para flags como `--provider`, `--template`, `--ui-lang`, `--locale`, `--prompt-format` e `--type`
- Nomes de arquivos ou diretórios para flags de caminho como `--config`, `--path` e `--file`

O `--locale` usa o catálogo de idiomas incluído. O `--ui-block` e as chaves de provedor personalizadas de uma configuração de projeto são deixados como texto livre.
