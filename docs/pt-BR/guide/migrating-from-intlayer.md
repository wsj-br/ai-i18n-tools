<a id="migrating-from-intlayer-to-source-string-calls"></a>
# Migrando do Intlayer para chamadas de string de origem

[Intlayer](https://intlayer.org/) é ideal para aplicativos que gerenciam traduções por meio de dicionários de conteúdo tipados ou sistemas de gerenciamento de tradução. `ai-i18n-tools` visa um fluxo de trabalho diferente: código que usa chamadas de string de origem, como `t('English source')`. A string dentro de `t()` é escrita em `sourceLocale`, que pode ser qualquer idioma. O inglês nestes exemplos é apenas um exemplo. Ao manter essa string de origem diretamente no código, essa abordagem simplifica a manutenção e reduz a complexidade. Quando este modelo se adequa às suas necessidades, `migrate-intlayer` importa seus dicionários existentes e reescreve automaticamente os locais de chamada compatíveis. Ele deixa os locais restantes inalterados e gera um relatório com instruções de substituição específicas, permitindo que você conclua a migração em etapas ou entregue o relatório a um agente de codificação de IA para concluir a migração para você.

Já está usando arquivos de tradução JSON do i18next? Você não precisa deste comando de migração; use o [pipeline JSON](/pt-BR/guide/json#i18next-namespace-files) em vez disso.

::: tip Traduzir no local ou migrar?
Esta página migra seu app do Intlayer para as chamadas com strings de origem `t()` do ai-i18n-tools, como `t('English source')`. A string é escrita em `sourceLocale`, que pode ser qualquer idioma. Se você quiser manter o Intlayer em tempo de execução e apenas preencher as traduções ausentes, use [`translate-intlayer`](/pt-BR/guide/translating-intlayer) em vez disso — ele traduz as folhas `*.content.ts` no local.
:::

<a id="what-migrate-intlayer-does"></a>
## O que `migrate-intlayer` faz

1. Analisa as exportações padrão de `*.content.ts` (folhas `key` + `content` + `t({ locale: '…' })`).
2. Preenche `ui.stringsJson` e os arquivos por localidade em `ui.flatOutputDir` com o texto da localidade de origem e quaisquer traduções que já estejam no dicionário. As linhas importadas não têm o campo `models` (elas não foram traduzidas automaticamente nesta execução).
3. Reescreve os locais de chamada **seguros**:
   - `binding.path.to.leaf.value` → `t('English source')`
   - `binding.path.value.replace('{token}', expr)` → <code v-pre>t('English {{token}}', { token: expr })</code>
4. Deixa outros usos (chaves dinâmicas, spreads JSX, `.replace().replace()` encadeado, desestruturação) para revisão manual. O relatório fornece sugestões de substituição e importações onde consegue resolver o texto de origem. As folhas de dicionário não compatíveis são relatadas separadamente.
5. Execução de teste por padrão. Passe `--write` para aplicar o preenchimento do catálogo e as reescritas seguras. O relatório é sempre gerado. Ele inclui candidatos para limpeza, novas chaves de catálogo e um exemplo de bootstrap de tempo de execução.

<a id="migrate-your-project"></a>
## Migre seu projeto

1. Instale o `ai-i18n-tools` (consulte [Instalação](/pt-BR/guide/installation)). Se o seu projeto ainda não tiver um `ai-i18n-tools.config.json`, inicialize um:

   ```bash
   ai-i18n-tools init -P gemini
   ```

Edite `sourceLocale` e `targetLocales` para corresponder aos locales já presentes nos seus dicionários do Intlayer, e defina `ui.sourceRoots`, `ui.stringsJson`, `ui.flatOutputDir` para apontar para o código-fonte do seu aplicativo e os caminhos de catálogo desejados — as mesmas chaves que `translate-ui` usa, consulte [Strings de UI — Passo 1: Inicializar](/pt-BR/guide/ui-strings/#step-1-initialise).
2. Faça uma execução simulada primeiro: `ai-i18n-tools migrate-intlayer` (sem `--write`). Leia `migrate-intlayer-report.md` para ver o que ele encontra e quais pontos de chamada precisam de revisão manual antes de qualquer alteração nos arquivos.
3. `ai-i18n-tools migrate-intlayer --write` para popular `ui.stringsJson` / `ui.flatOutputDir` e reescrever os pontos de chamada seguros.
4. Forneça o relatório regenerado `migrate-intlayer-report.md` a um agente de codificação de IA (recomendado) ou processe-o você mesmo seguindo as etapas:

- Verifique **Revisão manual** e **Folhas de dicionário não compatíveis**, mesmo que todos os locais de chamada detectados tenham sido reescritos. Porte o conteúdo não compatível sem perder o comportamento ou as traduções existentes. Se um mapeamento não for resolvido, mantenha o dicionário e o código dependente e pare antes da limpeza ou extração.
   - Verifique se há consumidores fora dos caminhos verificados. Remova apenas arquivos de dicionário, hooks e providers confirmados como não utilizados.
   - Mescle o bootstrap no módulo i18n do seu aplicativo, preservando a inicialização existente. No controle de localidade, aguarde `loadLocale(next)` e depois `i18n.changeLanguage(next)` — a primeira chamada apenas registra o pacote simples (flat bundle).
   - Sempre execute `ai-i18n-tools extract` antes de compilar. Ele grava `ui-languages.json`, que o bootstrap importa, mesmo quando nenhuma string nova foi adicionada. Revise a diferença do catálogo (diff). Execute `ai-i18n-tools translate-ui` apenas para traduções ausentes quando autorizado. Um `sync` completo também pode traduzir arquivos não relacionados, incluindo o bloco README padrão.
   - Teste a localidade de origem e uma localidade migrada. Quando nada mais importar `intlayer` ou `react-intlayer`, remova essas dependências e compile novamente.

<a id="run-the-example"></a>
## Execute o exemplo

Os passos acima se aplicam a qualquer projeto Intlayer. O exemplo [intlayer-migration](https://github.com/wsj-br/ai-i18n-tools/tree/main/examples/intlayer-migration) percorre esses passos em um pequeno aplicativo Vite + React com casos básicos (reescrita automática) e complexos (revisão manual), para que você possa ver o relatório e o bootstrap de tempo de execução antes de testar no seu próprio código. `intlayer-pristine/` nunca é modificado; `src/` é a cópia de trabalho.

```bash
npx degit wsj-br/ai-i18n-tools/examples/intlayer-migration intlayer-migration
cd intlayer-migration
pnpm install
pnpm reset
pnpm migrate:dry
pnpm migrate:write
```

Entregue `migrate-intlayer-report.md` a um agente de codificação de IA (ou edite você mesmo os arquivos sinalizados). Adapte o módulo de tempo de execução do relatório para `src/i18n.ts` e siga as verificações de limpeza acima. O script de tradução do exemplo pode chamar seu provedor.

```bash
pnpm i18n:sync
pnpm dev
```

`pnpm i18n:sync` executa `extract` primeiro, que grava `ui-languages.json`. O bootstrap importa esse arquivo, portanto, inicie o aplicativo somente após a extração. Não edite `strings.json`, os arquivos de localidade planos ou `ui-languages.json` manualmente.

`pnpm reset` copia `intlayer-pristine/` de volta para `src/` e limpa os catálogos gerados para que você possa começar de novo.

Passo a passo completo: [examples/intlayer-migration/README.md](https://github.com/wsj-br/ai-i18n-tools/blob/main/examples/intlayer-migration/README.md).

<a id="command"></a>
## Comando

```bash
ai-i18n-tools migrate-intlayer [paths...] [--write] [--report <path>] [--content-glob <glob>] [--t-import <specifier>]
```

Requer `ui.stringsJson` e `ui.flatOutputDir` na configuração (o mesmo que `translate-ui`). Não chama um LLM.

| Opção | Significado |
| --- | --- |
| `[paths...]` | Arquivos/diretórios/globs para escanear (padrão: `ui.sourceRoots`) |
| `--write` | Preenche o catálogo e reescreve chamadas seguras (padrão: execução simulada) |
| `--report <path>` | Caminho do relatório (padrão: `migrate-intlayer-report.md`) |
| `--content-glob <glob>` | Padrão glob de nome de arquivo do dicionário (padrão: `**/*.content.ts`) |
| `--t-import <specifier>` | Especificador de importação para `t()` gerado (padrão: `./i18n` relativo se `src/i18n.ts` existir, caso contrário `i18next`) |

Após `--write`, siga [Migre seu projeto](#migrate-your-project). Não edite `strings.json`, os arquivos de localidade simples (flat) ou `ui-languages.json` manualmente.

**Veja também:** [CLI — Strings de UI](/pt-BR/reference/cli-commands/ui-strings#migrate-intlayer), [Conectar i18next](/pt-BR/guide/ui-strings/i18next-runtime)
