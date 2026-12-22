<a id="cli-reference"></a>
# Referência da CLI

Execute `ai-i18n-tools <command> --help` para cada flag em um comando. As páginas abaixo adicionam contexto, opções-chave e links para guias de tópicos.

A saída da CLI voltada para o usuário começa com um cabeçalho de execução para o comando, escopo e modo de simulação (dry-run). Cada fase então relata o estado, a atividade, contagens significativas e o tempo decorrido, por exemplo, `Up to date  Docs: README — 9 of 9 targets checked · 00:01` ou `Done  Docs: Website — 18 processed, 702 up to date · 00:07`. O sucesso utiliza um verde contido, avisos e interrupções utilizam amarelo, e erros utilizam vermelho; a redação ainda transmite o significado sem a cor. As execuções de tradução mantêm uma região ativa compacta em um TTY. A linha da fase ativa começa com um spinner em braille enquanto essa fase está em execução, e uma transcrição completa em texto simples é mantida para CI, pipes, `--progress=plain` e `--write-logs`. Payloads legíveis por máquina, como `--json`, saída de versão e scripts de conclusão, permanecem inalterados.

<a id="command-overview"></a>
## Visão geral do comando

<a id="getting-startedsetup"></a>
### [Primeiros passos](setup)

| Comando | Resumo |
|---------|---------|
| [`version`](setup#version) | Imprime a versão da CLI e o carimbo de data/hora da compilação. |
| [`upgrade`](setup#upgrade) | Atualizar a instalação em execução para a versão mais recente publicada. |
| [`init`](setup#init) | Grava uma configuração inicial; `-t` seleciona um modelo de scaffold. |
| [`doctor`](setup#doctor) | Verifique se a configuração, os caminhos, os provedores e o ambiente estão prontos para traduzir. |
| [`help`](setup#help) | Exibir ajuda para um subcomando. |
| [`completions`](setup#completions) | Imprime, instala ou atualiza scripts de preenchimento automático do shell. |

<a id="models--languagesmodels"></a>
### [Modelos e idiomas](models)

| Comando | Resumo |
|---------|---------|
| [`check-models`](models#check-models) | Valida os IDs de modelo configurados em relação ao provedor ativo. |
| [`list-models`](models#list-models) | Lista os modelos anunciados pelo provedor ativo. |
| [`suggest-models`](models#suggest-models) | Classifique modelos de chat por qualidade de tradução ou preço e, opcionalmente, escreva `translationModels`. |
| [`bench-models`](models#bench-models) | Avalia modelos configurados em uma tradução de amostra. |
| [`list-languages`](models#list-languages) | Lista o catálogo de idiomas da UI incluído. |

<a id="ui-stringsui-strings"></a>
### [Strings da UI](ui-strings)

| Comando | Resumo |
|---------|---------|
| [`extract`](ui-strings#extract) | Atualiza `strings.json` a partir de literais de origem e marcadores HTML. |
| [`mark-html`](ui-strings#mark-html) | Insere marcadores `data-i18n*` em arquivos HTML. |
| [`migrate-intlayer`](ui-strings#migrate-intlayer) | Importe dicionários `.content.ts` do Intlayer e reescreva sites `useIntlayer` / `getIntlayer` simples para `t()`. |
| [`translate-intlayer`](ui-strings#translate-intlayer) | Traduza no local as folhas de localidade ausentes/desatualizadas nos dicionários `.content.ts` do Intlayer. |
| [`generate-ui-languages`](ui-strings#generate-ui-languages) | Grava `ui-languages.json` a partir de localidades de configuração. |
| [`translate-ui`](ui-strings#translate-ui) | Traduz strings da UI (`strings.json` → JSON de localidade). |
| [`sync-ui`](ui-strings#sync-ui) | Extrai e, em seguida, traduz strings da UI. |
| [`proofread-ui`](ui-strings#proofread-ui) | Extrai e, em seguida, revisa strings da UI de localidade de origem com LLM. |
| [`export-ui-xliff`](ui-strings#export-ui-xliff) | Exporta `strings.json` para XLIFF 2.0. |

<a id="documentsdocuments"></a>
### [Documentos](documents)

| Comando | Resumo |
|---------|---------|
| [`translate-docs`](documents#translate-docs) | Traduz markdown, MDX, `.astro` e catálogos de framework. |
| [`write-heading-ids`](documents#write-heading-ids) | Insere linhas de âncora HTML antes dos títulos ATX. |
| [`check-markdown`](documents#check-markdown) | Escaneia markdown/MDX em busca de problemas de delimitador e ênfase. |

<a id="json--svgcontent"></a>
### [JSON e SVG](content)

| Comando | Resumo |
|---------|---------|
| [`translate-json`](content#translate-json) | Traduz JSON aninhado por blocos de configuração `json[]`. |
| [`translate-svg`](content#translate-svg) | Traduz arquivos SVG configurados em `config.svg`. |

<a id="workflows--reportingworkflows"></a>
### [Fluxos de trabalho e relatórios](workflows)

| Comando | Resumo |
|---------|---------|
| [`sync`](workflows#sync) | Executa extração + UI + SVG + docs + JSON em um pipeline. |
| [`status`](workflows#status) | Imprime a cobertura de tradução da UI, da documentação e do JSON. |
| [`statistics`](workflows#statistics) | Imprime estatísticas de cache e `strings.json`. |
| [`usage`](workflows#usage) | Imprimir tokens e custos registrados de chamadas de API do modelo. |

<a id="cache-maintenancemaintenance"></a>
### [Manutenção de cache](maintenance)

| Comando | Resumo |
|---------|---------|
| [`cleanup`](maintenance#cleanup) | Remove linhas de cache obsoletas/órfãs/com localidade não configurada e repopula problemas de markdown. |
| [`clean-temp`](maintenance#clean-temp) | Encontra e exclui backups de `*.log`, `*.tmp` e cache. |
| [`purge-locale`](maintenance#purge-locale) | Remova as linhas de cache e os artefatos gerados para a(s) localidade(s). |

<a id="dashboard--glossarytools"></a>
### [Painel e glossário](tools)

| Comando | Resumo |
|---------|---------|
| [`dashboard`](tools#dashboard) (`dash`) | Inicia a interface de usuário web do Painel de Tradução. |
| [`glossary-generate`](tools#glossary-generate) | Grava um modelo `glossary-user.csv` vazio. |
| [`glossary-review`](tools#glossary-review) | Revise, reconheça, corrija e, opcionalmente, verifique o modelo de avisos de rótulos de interface bloqueados. |

<a id="synopsis"></a>
## Sinopse

```bash
ai-i18n-tools version
ai-i18n-tools upgrade [--yes]
ai-i18n-tools init [-t ui-markdown|ui-docusaurus|ui-starlight|ui-vitepress|ui-nextra|ui-fumadocs|ui-astro-website|ui-plain-html|docs-plain-html|docs-markdown|ui-json-bundles|ui-python|ui-python-gettext|ui-python-django|ui-python-flask|ui-dotnet|ui-dotnet-resx] [-o path] [-P <provider>] [--namespace <name>] [--with-readme] [--with-translate-ignore]
ai-i18n-tools doctor [--local] [--strict] [--json] [--fix-gitignore]
ai-i18n-tools migrate-python-i18n [--write] [--report <path>]
ai-i18n-tools migrate-dotnet-i18n [--write] [--wrap] [--report <path>] [--ui-block <selector>]
ai-i18n-tools help [command]
ai-i18n-tools check-models
ai-i18n-tools list-models
ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]
ai-i18n-tools bench-models [--model <ids>] [--text <text>|--file <path>] [--source <locale>] [--target <locale>]
ai-i18n-tools list-languages [search]
ai-i18n-tools extract
ai-i18n-tools mark-html [paths...] [--write]
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
ai-i18n-tools translate-intlayer [paths...] [-l <codes>] [--ui-block <selector>] [--dry-run] [-j <n>]
ai-i18n-tools generate-ui-languages [--master path] [--dry-run]
ai-i18n-tools translate-ui …
ai-i18n-tools sync-ui …
ai-i18n-tools proofread-ui …
ai-i18n-tools export-ui-xliff …
ai-i18n-tools translate-docs …
ai-i18n-tools write-heading-ids …
ai-i18n-tools check-markdown [-p|--path <path>] [-f|--file <path>] [--json] [--no-cache]
ai-i18n-tools translate-json …
ai-i18n-tools translate-svg …
ai-i18n-tools sync …
ai-i18n-tools status …
ai-i18n-tools statistics …
ai-i18n-tools usage …
ai-i18n-tools cleanup …
ai-i18n-tools clean-temp …
ai-i18n-tools purge-locale -l <code> [-l <code> …] [--dry-run] [-y|--yes] [-f|--force] [--keep-files] [--backup <path>]
ai-i18n-tools dashboard …
ai-i18n-tools glossary-generate
```

<a id="root-and-global-options"></a>
### Opções raiz e globais

| Opção                        | Escopo        | Descrição                                                                               |
|------------------------------|---------------|-------------------------------------------------------------------------------------------|
| `-V` / `--version`           | Programa raiz | Exibe o número da versão e o carimbo de data da compilação (mesmas informações do subcomando `version`). |
| `-h` / `--help`              | Programa raiz | Exibe ajuda para o programa raiz ou para um subcomando quando usado com um nome de comando.      |
| `-c` / `--config <path>`     | Todos os comandos | Caminho do arquivo de configuração (padrão: `ai-i18n-tools.config.json`).                                  |
| `-v` / `--verbose`           | Todos os comandos | Registro detalhado (verbose logging).                                                                          |
| `-P` / `--provider <name>`   | Todo comando | Provedor de LLM ativo para esta execução; substitui a chave `provider` da configuração. Deve ser configurado em `providers`. |
| `-L` / `--ui-lang <code>` | Todo comando | Idioma para a interface do usuário da própria ferramenta (ajuda da CLI, logs/resumos, painel); fonte de maior prioridade. A opção ajuda lista os códigos enviados. Omitir `<code>` imprime essa lista e sai. Consulte [Idioma da interface do usuário da ferramenta](/pt-BR/guide/tool-ui-language). |
| `-w` / `--write-logs [path]` | Comandos selecionados | Redireciona a saída do console para um arquivo `.log` (caminho padrão: sob a raiz `cacheDir`). Disponível apenas para `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync-ui`, `sync` e `cleanup`. Em um TTY, o log ainda registra a transcrição completa em texto simples, em vez dos quadros de redesenho em tempo real. As linhas capturadas são armazenadas sem formatação ANSI.                |
| `--progress <mode>`          | Comandos de tradução | Exibição de progresso: `auto`, `tty` ou `plain` (padrão: `auto`). `auto` utiliza a exibição TTY recolhível quando stdout é um terminal e `CI` não está definido; caso contrário, mantém o log linha por linha. `tty` recorre a `plain` quando stdout não é um TTY. Aplica-se a `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync` e `cleanup`. Em um TTY, cada fase é atualizada no local e deixa uma linha de resultado durável. A saída simples pode mostrar o início e o fim como eventos separados e mantém os mesmos detalhes de transcrição de uma execução em TTY, incluindo motivos de novas tentativas, caminhos e tempos.
| `--debug-failed` | Comandos de tradução | Grava logs `FAILED-TRANSLATION` sob a raiz `cacheDir` para cada verificação de tradução descartada (script, análise ou qualidade incorretos), incluindo fallbacks — não apenas quando todos os modelos falham. Erros de API do provedor / corpo vazio são impressos no console (uma vez por modelo e mensagem de erro) e não gravam esses arquivos. Aplica-se a `translate-ui`, `translate-docs`, `translate-json`, `translate-svg`, `sync-ui`, `sync` e `cleanup`. |

<a id="per-command-help"></a>
### Ajuda por comando

| Uso                            | Descrição                        |
|----------------------------------|------------------------------------|
| `ai-i18n-tools <command> --help` | Todas as opções para esse comando.      |
| `ai-i18n-tools help <command>`   | Saída idêntica à de `<command> --help`. |

<a id="target-locales--l----locale"></a>
### Localidades de destino (`-l` / `--locale`)

| Comandos | Comportamento |
|-----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| `translate-docs`, `translate-json`, `translate-svg`, `translate-ui`, `sync`, `sync-ui`, `export-ui-xliff` | `-l` / `--locale <codes>` — códigos BCP-47 de destino separados por vírgulas (por exemplo, `de,fr,pt-BR`). Quando omitido, os padrões vêm da configuração (blocos `json[]` também podem definir `targetLocales` por bloco; as etapas da UI usam `targetLocales` menos `sourceLocale`). |
| `proofread-ui`                                                                           | `-l` / `--locale <code>` — local de origem único para revisar (padrão: configuração `sourceLocale`).                                                            |
