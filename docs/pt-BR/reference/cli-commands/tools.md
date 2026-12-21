<a id="cli--dashboard--glossary"></a>
# CLI — Painel e glossário

<a id="dashboard"></a>
### `dashboard`

**Sinopse:** `ai-i18n-tools dashboard [-p <port>] [--no-open]`

Inicie o Painel de Tradução (interface web local para segmentos de cache, `strings.json`, glossário, revisão de glossário, falhas, estatísticas, uso e sugestões de modelo). A porta padrão é **8675** (tenta a próxima porta caso esteja indisponível). Com `--no-open`, o navegador padrão não é aberto automaticamente. `dash` é um alias equivalente. O alias obsoleto `editor` ainda funciona, mas exibe um aviso. O cabeçalho do painel e o título da aba do navegador acrescentam a pasta do projeto após o nome do painel.

Se o provedor ativo exigir uma chave de API e ela estiver ausente, o comando exibirá o nome da variável de ambiente necessária e será encerrado com o status **1** antes de iniciar o servidor. Provedores que não exigem uma chave, como o Ollama, podem ser iniciados sem uma.

**Opções principais:** `-p` / `--port`, `--no-open`

**Ver também:** [Painel de Tradução](/pt-BR/guide/translation-dashboard/)

---

<a id="glossary-generate"></a>
### `glossary-generate`

**Sinopse:** `ai-i18n-tools glossary-generate [-o <path>]`

Escreve um modelo `glossary-user.csv` vazio. Recusa-se a sobrescrever um arquivo existente (saída **1**).

**Opções principais:** `-o` / `--output`

`-o`: substitui o caminho de saída (padrão: `glossary.userGlossary` da configuração, ou `glossary-user.csv`).

**Veja também:** [Glossário](/pt-BR/guide/glossary), [Glossário do Painel](/pt-BR/guide/translation-dashboard/glossary)

---

<a id="glossary-review"></a>
### `glossary-review`

**Sinopse:** `ai-i18n-tools glossary-review <report|check|ack|fix|undo|attach|audit|prune>`

Inspecione e mantenha avisos de UI-label bloqueados. `report`, `ack`, `fix`, `undo`, `attach`, `audit` e `prune` não chamam um modelo. `report` grava `glossary-review-current.md` em `cacheDir` e imprime Markdown por padrão. `--json` imprime o mesmo snapshot para agentes. `--locale`, `--path` e `--status` filtram o relatório. `--snapshot` também grava um arquivo Markdown com carimbo de data/hora. `--dry-run` imprime sem gravar relatórios ou decisões.

O `check` solicita ao modelo configurado que classifique cada aviso aberto como um falso positivo, um verdadeiro positivo ou incerto. Ele grava `glossary-review-llm.md` em `cacheDir` e exibe uma tabela de resumo. Abra esse relatório Markdown para ver o texto de origem, traduções, motivos e correções sugeridas. `--locale` e `--path` limitam a verificação. O `--model` realiza a revisão apenas com esse modelo, correspondendo ao menu do modelo de Revisão de Glossário no painel. Sem o `--model`, a verificação utiliza a cadeia de fallback `translationModels` configurada. O `--dry-run` conta os avisos abertos sem chamar um modelo. O `--json` imprime os vereditos. O `check` reconhece automaticamente os falsos positivos confirmados pelo modelo. O `--no-apply-acks` mantém esses falsos positivos abertos. O `--apply-fixes` salva uma correção sugerida apenas quando ela passa pela validação usual. Verdadeiros positivos e casos incertos permanecem abertos. A chamada pode gerar custos.

`ack <ids...>` reconhece problemas em aberto. `fix <id> --text <translation>` salva uma correção validada para um segmento. `undo <ids...>` remove decisões salvas. `attach <id> --path <path> --source-hash <hash>` anexa uma decisão salva a um segmento de origem revisado. `audit` verifica as fontes atuais. `prune` visualiza decisões não utilizadas e as exclui apenas com `--yes` após uma verificação completa.

`--revision` rejeita um `glossary-review.json` obsoleto. `--dry-run` valida uma decisão sem gravá-la. `--recheck-glossary-warnings` permanece como uma flag de tradução e pode chamar o modelo.

**Veja também:** [Glossário](/pt-BR/guide/glossary), [Revisão de Glossário](/pt-BR/guide/translation-dashboard/glossary-review)
