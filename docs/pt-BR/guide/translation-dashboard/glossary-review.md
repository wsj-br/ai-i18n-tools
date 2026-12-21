<a id="glossary-review"></a>
# Revisão de Glossário

A guia **Glossary Review** analisa avisos de rótulo de glossário deixados pela tradução do documento. O emblema da guia mostra a contagem de segmentos abertos.

Durante `translate-docs` ou `sync`, um rótulo de interface citado de duas a cinco palavras deve aparecer na tradução como a redação de catálogo do glossário. Um rótulo citado é um intervalo inteiro em negrito ou em código em linha, um cabeçalho que seja o rótulo ou uma linha que contenha apenas esse rótulo. A correspondência não diferencia maiúsculas de minúsculas e procura a frase do catálogo como uma subcadeia. O alemão também aceita a grafia do catálogo em maiúsculas.

Se todos os modelos configurados ainda ignorarem essa redação, o segmento é gravado e armazenado em cache de qualquer maneira, com um aviso de rótulo de glossário. O código de saída permanece 0. Esses avisos abertos são o acúmulo que esta guia analisa. A lista abrange todo o projeto, incluindo arquivos que a última execução de tradução ignorou.

Use esta guia quando uma tradução mantiver um aviso de rótulo de glossário, quando precisar silenciar um falso positivo ou quando quiser salvar a redação aprovada para um segmento de documento.

<a id="views"></a>
## Visualizações

| Visualização | Mostra |
| --- | --- |
| **Aberto** | Rótulos que ainda falham na verificação atual |
| **Reconhecido** | Falsos positivos silenciados para o documento, localidade, origem, tradução e termo esperado exatos |
| **Correções** | Redação de segmento aprovada |
| **Requer revisão** | Decisões cujos termos de origem, tradução ou glossário foram alterados, ou cuja saída do documento ainda está obsoleta |

A página agrupa **View**, **Filters**, **Model review**, **List actions** e **Maintenance**. Em uma tela larga, **View** fica ao lado de **Filters**, e **Model review** fica ao lado de **List actions**. Escolha uma visualização para alternar a lista imediatamente. Filtre ainda mais por localidade, arquivo ou termo e, em seguida, pressione **Apply**, **Enter** ou **Clear**. Cada item aberto mostra o original e a tradução atual lado a lado. O ícone de ajuda ao lado do resumo da página abre um modal mais amplo com tabelas de visualização e ação.

<a id="actions"></a>
## Ações

- **Acknowledge** silencia um rótulo ausente. Um segundo rótulo ausente no mesmo segmento permanece aberto.
- **Edit a correction** abre um modal para a redação aprovada e a armazena após verificações de estrutura, placeholder, script, termo forçado e rótulos restantes. O texto de origem é exibido em um campo somente leitura.
- **Accept model suggestion** aparece após **Ask a model to review** quando esse cartão inclui uma correção sugerida. Ele salva a sugestão como a tradução aprovada após as mesmas verificações de validação.
- **Open in Documentation** alterna para a guia **Documentation** com o hash de origem e a localidade daquela linha já filtrados.
- Cada cartão aberto possui um menu de modelo e **Retranslate**. Essa ação solicita que o modelo selecionado traduza o segmento novamente e grava o resultado no cache. O arquivo de documento atual permanece até o próximo `translate-docs` ou `sync`.
- **Delete translation** encontra-se no final das ações do cartão. Ele remove a tradução em cache para aquele hash de origem e localidade, para que o próximo `translate-docs` ou `sync` possa solicitar ao modelo novamente. O arquivo de documento atual permanece até essa execução. Uma correção de revisão de glossário salva ainda é aplicada até que você a desfaça.
- **Ask a model to review** encontra-se em **Model review** na visualização **Open**. Ele envia os avisos abertos para o modelo selecionado e solicita uma sugestão de correção quando uma edição apenas de tradução puder restaurar a redação do catálogo. O menu lista modelos do cache do provedor de serviço OpenRouter que ainda possuem um provedor, como `id ($blended/index)`, por exemplo `google/gemma-4-31b-it ($0.25/95.4)`. Verificações recentes são reutilizadas. Verificações expiradas são atualizadas. Um modelo sem provedor é excluído. O padrão é a primeira entrada `translationModels`. A página exibe **Loading glossary review…** enquanto carrega, e **Calling the model, please wait for the response…** enquanto a verificação é executada. Cada cartão então mostra um veredito de falso positivo, verdadeiro positivo ou incerto, além da correção sugerida quando o modelo a retorna. O cabeçalho da entrada também mostra o modelo que produziu a tradução atual. **Acknowledge model false positives** e **Apply suggested corrections** permanecem ocultos até que você aceite esses vereditos. A verificação grava `glossary-review-llm.md` em `cacheDir` e pode incorrer em custos.
- **Select all** marca todas as linhas visíveis. **Select false positives** aparece após uma execução do modelo e marca as linhas que o modelo marcou como falsos positivos. **Acknowledge selected** silencia os avisos abertos marcados. **Undo selected** aparece nas visualizações de decisões salvas.
- **Undo** remove uma decisão salva. **Undo selected** remove as decisões salvas marcadas.
- **Attach to current source** é necessário após uma edição ou movimentação de origem. O painel não realiza a correspondência por número de linha.
- **Audit** e **Preview cleanup** ficam em **Maintenance**. O Audit verifica as origens atuais e as decisões salvas, depois exibe o resultado e quaisquer descobertas em **Maintenance**. O Preview cleanup lista decisões não utilizadas e as exclui apenas após confirmação e uma verificação completa. Passe o mouse sobre esses botões, e **Undo selected**, para uma breve dica.

Essas ações gravam `glossary-review.json` ao lado da configuração do projeto. Elas não criam regras de `glossary.labelCheckSkips`. Após uma correção, execute `translate-docs` ou `sync` para atualizar o documento. Uma decisão salva não é o mesmo que um arquivo regenerado.

O mesmo snapshot está disponível em `ai-i18n-tools glossary-review report`. `ai-i18n-tools glossary-review check --model <id>` revisões com a mesma escolha de modelo do menu do painel. Consulte [Glossary](/pt-BR/guide/glossary) e [`glossary-review`](/pt-BR/reference/cli-commands/tools#glossary-review).
