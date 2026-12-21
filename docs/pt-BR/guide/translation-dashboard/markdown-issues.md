<a id="markdown-issues-static-checks"></a>
# Problemas de Markdown (verificações estáticas)

A guia **Markdown issues** lista linhas da tabela SQLite `markdown_source_issues`. Cada linha é uma constatação de **pré-tradução**: por exemplo, sequências de delimitadores que nunca formam pares como ênfase/tachado sob as mesmas regras de estilo CommonMark que o `translate-docs` usa para mascaramento, um intervalo de código em linha aberto com crases mas nunca fechado, ou `STRONG_OUTSIDE_LINK` quando `**` / `__` envolvem um link `[text](url)` (coloque o `**` dentro do `[]` como `[**text**](url)`).

Isso **não** é o mesmo que **Falhas**, que registra a saída do modelo por localidade e problemas de validação pós-tradução (`AST mismatch`, vazamentos de placeholders e similares).

<a id="when-to-use-it"></a>
## Quando usar

Use esta aba quando quiser corrigir o **markdown de origem** antes de gastar tokens — especialmente quando as verificações de qualidade continuam falhando na estrutura na aba [Falhas](/pt-BR/guide/translation-dashboard/failures).

<a id="how-to-use-the-tab"></a>
## Como usar a aba

1. Leia a faixa de **summary** — total de linhas de problemas e contagens por código de problema.
2. Use o cartão de **Filters** rotulado: caminho do arquivo (correspondência parcial com a chave de cache, incluindo prefixos `doc-block:{index}:`), **issue code**, classificação ou **source hash**, e pressione **Apply**, **Enter** ou **Clear**.
3. Classifique por **filepath + line** (padrão) ou por **newest scan time**.
4. O botão de link 🔗 registra dicas de arquivo/linha no terminal onde o `ai-i18n-tools dashboard` está sendo executado.

Corrija o arquivo de origem e, em seguida, execute a tradução novamente.

<a id="refreshing-rows"></a>
## Atualizando linhas

| Comando / evento | Efeito |
| --- | --- |
| `ai-i18n-tools check-markdown` | Reescaneia documentos configurados; escopo opcional `-p` / `--path`, `--no-cache`, `--json` |
| `translate-docs` (padrão) | Reescaneia e substitui linhas para cada arquivo markdown quando `docs[].warnMarkdownSourceIssues` não é `false` |
| Excluir todas as traduções para um caminho de arquivo | Remove linhas de problemas de markdown para esse caminho de arquivo (mesma limpeza que falhas) |
| `cleanup` | Limpa toda a tabela `markdown_source_issues` e, em seguida, executa `sync --force-update` para repopular as linhas |

<a id="common-issue-codes"></a>
## Códigos de problema comuns

| Código | Significado |
| --- | --- |
| Ênfase / riscado não pareados | Sequências de delimitadores que nunca fecham sob as regras CommonMark |
| Código inline não fechado | Trecho de crase aberto, mas não fechado |
| `STRONG_OUTSIDE_LINK` | Marcadores de negrito envolvem um link markdown — coloque o `**` dentro do `[]` como `[**text**](url)` |

Veja também [Markdown complexo e verificações de qualidade falhas](/pt-BR/guide/documents/#complex-markdown-and-failed-quality-checks).
