<a id="glossary"></a>
# Glossário

A aba **Glossário** edita seu CSV de glossário de usuário (`glossary.userGlossary` na configuração). As entradas aqui são dicas de terminologia para `translate-ui`, `proofread-ui` e `translate-docs` (através do glossário compartilhado). Abreviações compactas de rótulos de UI (por exemplo, `Size` → `Tam` / `Tam.`) são mantidas para tradução de UI, mas ignoradas ao construir prompts de documento, para que não empurrem os modelos para tokens <code v-pre>{{…}}</code> inventados em markdown/MDX.

A aba fica oculta quando `glossary.userGlossary` não está configurado.

<a id="csv-columns"></a>
## Colunas CSV

| Coluna | Significado |
| --- | --- |
| **Cadeia de caracteres do idioma original** | Termo ou frase de origem |
| **locale** | Localidade de destino, ou `*` para todas as localidades |
| **Tradução** | Tradução preferencial |
| **Contexto** | Explicação opcional na língua de origem sobre o significado ou uso pretendido. Enviado apenas quando este termo corresponde ao lote atual. |
| **Forçar** | Quando marcada, o termo deve ser traduzido exatamente como fornecido |

<a id="add-a-row"></a>
## Adicionar uma linha

A página agrupa **Add row** e **Filters**. Use o cartão **Add row**:

1. Insira **Original**, **locale** (`*` ou um código de localidade de destino) e **Translation**.
2. Opcionalmente, adicione **Contexto** (notas de uso) e marque **Forçar**.
3. Clique em **Adicionar**.

O arquivo CSV é criado na primeira adição, se ainda não existir.

<a id="edit-or-delete"></a>
## Editar ou excluir

- **Edição em linha** — altere os campos diretamente na tabela e clique em **Salvar** nessa linha.
- **Excluir** — remova uma linha com o controle de exclusão.

As alterações entram em vigor na próxima execução de `translate-ui`, `proofread-ui`, `translate-docs` ou `sync`. A edição de uma nota de **Contexto** (ou `glossary.contextFiles` na configuração) atualiza automaticamente as traduções em cache para a localidade afetada — você não precisa de `--force`.

<a id="label-check-skips"></a>
## Ignorar verificações de rótulo

Abaixo da tabela CSV, o cartão **Label check skips** edita `glossary.labelCheckSkips` na configuração do projeto. Cada linha desativa a verificação de UI-label bloqueada para um termo em inglês e um ou mais idiomas. Globs de arquivo opcionais limitam a omissão a documentos correspondentes. O termo permanece como uma dica de prompt.

Adicione uma linha a partir deste painel ou use **Add skip** em uma linha de Failures cujo erro seja `Glossary label missing`. Salvar grava a configuração e deixa um `.backup.json` com carimbo de data/hora ao lado dela. A próxima execução de `translate-docs` ou `sync` usa a lista. Uma linha de cache sinalizada é tentada novamente com `--recheck-glossary-warnings`. Confirmações e correções por segmento pertencem ao [Glossary Review](/pt-BR/guide/translation-dashboard/glossary-review).

Mantenha os arquivos de contexto como resumos concisos em Markdown ou texto simples fora das árvores `docs[]` traduzidas. O texto é enviado ao LLM em cada requisição correspondente; não inclua segredos nem dados pessoais. Como esses arquivos e o CSV são criados é abordado no [Glossário](/pt-BR/guide/glossary).

<a id="filters"></a>
## Filtros

Filtre por **original text**, **locale** (incluindo `*`), **translation text** ou substring de **Context**, então pressione **Apply filters**, **Enter** ou **Clear**.

<a id="dashboard-edits-and-glossary-auto-add"></a>
## Edições do painel e adição automática de glossário

Ao corrigir uma string de UI nas abas **Strings de UI** ou **Plurais de UI**, a próxima execução do `translate-ui` pode anexar essa correção ao glossário automaticamente se `glossary.autoAddUserEditedToGlossary` estiver `true`. Use a aba Glossário para revisar, ajustar ou remover essas linhas adicionadas automaticamente.
