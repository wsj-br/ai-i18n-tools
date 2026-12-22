<a id="cli--models--languages"></a>
# CLI — Modelos e idiomas

<a id="check-models"></a>
### `check-models`

**Sinopse:** `ai-i18n-tools check-models [--refresh]`

Valida cada id de modelo configurado em relação à lista `GET /models` do provedor ativo (associação e `expiration_date`). Requer a chave de API desse provedor (nenhuma para provedores sem chave, como o Ollama). Sai com um código diferente de zero quando qualquer id configurado está ausente ou expirado, e respeita o tempo limite de solicitação resolvido (`requestTimeout` ou `requestTimeoutMs` no provedor, caso contrário, o valor de nível superior). Quando o provedor retorna preços (por exemplo, OpenRouter), também mostra o valor em USD por 1 milhão de tokens para prompt/conclusão. Cada linha válida também mostra `index`, o mesmo índice de qualidade que [`suggest-models`](#suggest-models) (ChrF do languagebench e Arena Score, multiplicados por 100, com uma casa decimal), pontuado sobre os modelos de chat no catálogo que este comando carregou. Uma linha que não está classificada, ou que não possui ChrF nem Arena, mostra `—`. Quando `providers.cheaperinference.zeroDataRetention` é verdadeiro, a verificação usa `GET /v1/models?zdr=true` e falha em um id que o catálogo omite.

Para o OpenRouter, um ID listado sem `expiration_date` ainda pode estar inutilizável. `GET /models` mantém a linha, o preço e as rotas da API, enquanto `GET /models/<id>/endpoints` é a lista de provedores que realmente o atendem. Uma lista vazia é a mesma falha que o chat retorna ("nenhum provedor atende mais a este modelo"). `check-models` solicita que os endpoints documentem cada ID configurado que esteja listado e não expirado, e encerra com um código diferente de zero quando a lista está vazia ou a solicitação falha. O ID resolvido é impresso quando o OpenRouter reescreve o slug. `doctor` relata o mesmo resultado. `list-models`, `suggest-models` (incluindo a guia Modelos do painel) e o filtro executado antes da tradução usam a mesma verificação: esses comandos omitem o ID em vez de falhar no processo. Aliases rotativos (`~…`), roteadores `openrouter/…` e linhas com preço `-1` não são verificados, porque esse documento de endpoints não é uma lista de provedores e o chat ainda aceita o ID. Uma verificação de provedor bem-sucedida é reutilizada por seis horas a partir de `<cacheDir>/openrouter-serving-providers.json` (geralmente `.translation-cache/openrouter-serving-providers.json`). `list-models`, `suggest-models`, `check-models`, `doctor` e o filtro executado antes da tradução compartilham esse arquivo. Um ID ausente ou com mais de seis horas é verificado novamente. Uma verificação com falha não é armazenada. `--refresh` em `list-models`, `check-models` e `suggest-models` verifica novamente. `GET /models` ainda é solicitado a cada vez, portanto, os preços e as novas linhas permanecem atualizados. Outros provedores não possuem essa lista de endpoints, portanto, eles permanecem na associação ao catálogo e `expiration_date`.

**Opções principais:** `--refresh`

**Consulte também:** [Modelos de IA](/pt-BR/guide/ai-models#check-models), [Provedores de LLM](/pt-BR/guide/providers-and-models)

---

<a id="list-models"></a>
### `list-models`

**Sinopse:** `ai-i18n-tools list-models [--refresh]`

Lista todos os modelos que o provedor ativo anuncia por meio de sua lista `GET /models` (classificados por id; o provedor ativo segue a chave de configuração `provider`, substitua com `-P` / `--provider`). Requer a chave de API desse provedor (nenhuma para provedores sem chave, como o Ollama). Quando o provedor retorna preços (por exemplo, OpenRouter), também mostra o valor em USD por 1 milhão de tokens para prompt/conclusão e marca entradas após `expiration_date`. Cada linha também mostra `index`, o mesmo índice de qualidade que [`suggest-models`](#suggest-models), pontuado sobre esta lista. Uma linha expirada, uma linha que não é de chat ou uma linha sem ChrF nem Arena mostra `—`. Quando `providers.cheaperinference.zeroDataRetention` é verdadeiro, a lista é `GET /v1/models?zdr=true`. Para o OpenRouter, um id que ainda está listado, mas cuja lista de provedores está vazia, é omitido. Uma solicitação de endpoints que falha mantém esse id e informa que a verificação não foi concluída. Consulte [check-models](#check-models) para os roteadores que esta verificação ignora.

**Opções principais:** `--refresh`, `-P` / `--provider`

**Consulte também:** [Modelos de IA](/pt-BR/guide/ai-models#list-models), [Provedores de LLM](/pt-BR/guide/providers-and-models)

---

<a id="suggest-models"></a>
### `suggest-models`

**Sinopse:** `ai-i18n-tools suggest-models [--quality | --price] [--top <n>] [--locales <list>] [--json] [--apply] [--list] [--max-price <usd>] [--max-output <usd>] [--min-delta <points>] [--refresh]`

Classifique os modelos de chat do provedor ativo e imprima os principais (padrão 8). As colunas da tabela, em ordem, são classificação, ID do modelo, índice (pontuação de qualidade vezes 100, uma casa decimal), ChrF languagebench medido, Arena Score medido, preço de entrada, preço de saída, preço combinado em USD por 1M de tokens e nível de fronteira. Uma medição ausente é `—`. O comando precisa da chave de API desse provedor (nenhuma para provedores sem chave, como Ollama). O provedor ativo segue a configuração `provider`; substitua-a com `-P` / `--provider`.

Os candidatos vêm da lista `GET /models` do provedor. Quando `providers.cheaperinference.zeroDataRetention` é verdadeiro, essa solicitação é `GET /v1/models?zdr=true`. Linhas expiradas e linhas que não são de chat (embeddings, fala, imagem, vídeo, moderação, rerankers) são excluídas. Para o OpenRouter, uma linha cuja lista de provedores está vazia, ou cuja verificação de provedor falha, é excluída antes da classificação, portanto, não pode ser impressa ou escrita por `--apply`. Essa omissão é silenciosa. Consulte [check-models](#check-models) para os roteadores que esta verificação ignora. Se a solicitação de catálogo falhar, o comando é encerrado com código 1.

O índice é apenas de qualidade: ChrF do languagebench e Arena Score. O preço não faz parte do índice. Os ids `:batch`, `:free` e `:tee` do OpenRouter usam as pontuações do modelo base, assim como os ids `-pro` do GPT-5.6 e GPT-6. `--quality` é o padrão. Ele classifica pelo índice e, em seguida, pelo preço misto mais barato quando dois modelos apresentam o mesmo índice. `--price` lista a fronteira de Pareto de qualidade-preço, do mais barato para o mais caro. Um modelo é dominado quando outro modelo não custa mais e tem pelo menos o mesmo índice, e é estritamente mais barato ou estritamente superior no índice. Um empate exato no preço misto e no índice compartilha o nível. Modelos não dominados são de nível 1, depois nível 2, e assim por diante. O nível é essa profundidade, não a distância do melhor índice. Modelos sem preço, seguidos por modelos abaixo do piso de qualidade, seguem a fronteira. Passar ambos os sinalizadores é um erro. Não passar nenhum significa qualidade. Pesos opcionais de `modelSuggestion` na configuração substituem a combinação ChrF/Arena e o piso de qualidade de qualquer perfil. Consulte [Configuration](/pt-BR/reference/configuration#modelsuggestion-optional). A mesma classificação é usada pela [guia Modelos do painel](/pt-BR/guide/translation-dashboard/models).

ChrF é a média das linhas `translation_from` e `translation_to` do languagebench cuja métrica é `chrf`, limitada a `sourceLocale` e `targetLocales` deste projeto. Locales mapeiam para um código de idioma do languagebench (a subtag primária, com alguns aliases como `pt-BR` para `pt` e `zh-Hant` para `zh` e `yue`). Um conjunto vazio usa `en`. Arena é o Arena Score geral do LMArena, não Elo.

`--locales` aceita uma lista de localidades de destino separadas por vírgula, por exemplo, `hi,zh-Hans`. Cada localidade obtém sua própria tabela. O ChrF para essa tabela é apenas `translation_to` do languagebench: tradução para os códigos de idioma da localidade, a partir da combinação de idiomas parceiros do languagebench. Não é uma pontuação da localidade de origem deste projeto para esse destino. `zh-Hans` usa `zh`. `zh-Hant` usa `zh` e `yue`. O Arena permanece como a Pontuação Geral do Arena. O índice de todo o projeto, usado quando `--locales` é omitido, ainda calcula a média de ambas as direções. Um `--top` omitido é 3 neste modo e 8 caso contrário. Um `--top` explícito se aplica a cada localidade. Os filtros de preço e delta se aplicam a cada lista. O cabeçalho nomeia a localidade e os códigos, por exemplo, `zh-Hant (into zh, yue)`. `--locales` não pode ser combinado com `--list`. Uma localidade repetida é um erro. Uma localidade sem ChrF de idioma de destino ainda é impressa, com um aviso de que o índice é apenas do Arena.

O preço combinado é `(3 × input + output) / 4` USD por 1M de tokens. Sua origem é resolvida nesta ordem: uma taxa de catálogo não zero, depois as taxas de entrada e saída de models.dev, depois o valor de custo único do languagebench. Um preço de catálogo de `0` é sem preço, não gratuito. Um preço desconhecido não altera o índice. Em `--quality`, ele classifica por último entre índices iguais. Em `--price`, um modelo sem preço que atinge o piso vem depois de cada nível de fronteira.

Um ChrF ausente classifica abaixo do piso de qualidade. Os valores de placeholder `0.35` e `0.45` usados quando ChrF ou Arena estão ausentes afetam apenas o índice; a tabela imprime `—` em vez disso. A coluna `frontier` é `1` para um modelo precificado não dominado que atinge o piso, `2` para o próximo nível, e `—` quando o modelo não tem preço, está abaixo do piso ou é um alias. Dois IDs que compartilham ChrF, Arena Score, preço de entrada e preço de saída são aliases. O ID mais curto é mantido, e um ID sem data prevalece sobre um datado (`preview-06-05`, `20241022`). Linhas de alias permanecem na classificação completa e são excluídas da tabela, `--json` e `--apply`. `--list` ainda as mostra. Quando as linhas impressas incluem um modelo dominado, uma linha abaixo da tabela nomeia o modelo de nível 1 que o supera.

`--quality` coloca os modelos que atingem o piso primeiro, depois índice mais alto, depois um preço combinado mais barato. `--top` (padrão `8`, um número inteiro de pelo menos 1) limita a tabela, o fragmento `--json` e `--apply` juntos, após os filtros abaixo.

`--list` imprime as mesmas colunas para os `translationModels` configurados do provedor ativo, nessa ordem, e ignora `--top`. A coluna de classificação ainda é a posição de cada modelo na classificação completa. Um ID configurado que esteja ausente do catálogo, expirado ou que não seja um modelo de chat ainda é listado, com `—` para as medições. `--list` não pode ser combinado com `--apply`.

As linhas de alias são removidas primeiro, exceto com `--list`. `--max-price` então mantém modelos cujo preço combinado por 1 milhão de tokens seja menor ou igual a esse valor em USD. Um modelo sem preço combinado é deixado de fora. `--max-output` então mantém modelos cujo preço de saída por 1 milhão de tokens seja menor ou igual a esse valor em USD. Um modelo sem preço de saída é deixado de fora. `--min-delta` então percorre as linhas restantes e mantém um modelo apenas quando seu índice difere do modelo mantido anteriormente em pelo menos esse número de pontos. O primeiro modelo restante é sempre mantido. Um delta de `0` não descarta linhas. Linhas sem índice são deixadas de fora quando o delta é maior que `0`. Os números de classificação permanecem os da lista completa. Com `--list`, a caminhada segue a ordem `translationModels` e mantém os aliases. Os três filtros também se aplicam a `--json` e `--apply`. Para uma lista de qualidade que será aplicada, `--max-price` e `--max-output` mantêm um fallback dentro de um orçamento e `--min-delta` descarta um pequeno passo de índice. Uma linha dominada abaixo do limite pode permanecer; a coluna de fronteira e a linha abaixo da tabela a mostram. A [aba Modelos](/pt-BR/guide/translation-dashboard/models) possui os mesmos três controles e também omite aliases.

`--json` grava este objeto na saída padrão (cole-o dentro do bloco do provedor) e envia a tabela e o rodapé de atribuição para a saída de erro padrão:

```json
{
  "translationModels": ["model-a", "model-b"]
}
```

Com `--locales`, `--json` escreve este fragmento em vez disso. Uma localidade sem ChrF de idioma de destino é excluída:

```json
{
  "localeModels": [{ "locale": "hi", "models": ["model-a", "model-b"] }]
}
```

`--apply` copia a configuração atual para um `ai-i18n-tools.config.{timestamp}.backup.json` irmão (ou `{name}.{timestamp}.backup.json` quando `-c` nomeia outro arquivo), então substitui `providers.<active>.translationModels` por esses IDs. Uma colisão de nomes adiciona `-2`, `-3` e assim por diante antes de `.backup.json`. Se a cópia falhar, o arquivo de configuração permanece inalterado. `uiModels` e `localeModels` permanecem inalterados. As pontuações não são gravadas no arquivo de configuração. O botão **Update config** do painel na guia **Project** grava o mesmo backup.

`--apply` com `--locales` usa esse mesmo backup e, em seguida, faz o upsert de `providers.<active>.localeModels` para as localidades que possuem ChrF de idioma de destino. Uma correspondência que não diferencia maiúsculas de minúsculas substitui os modelos dessa entrada e mantém sua grafia armazenada. Uma nova localidade é anexada com a grafia que você passou. `translationModels`, `uiModels` e outras entradas de localidade permanecem. Uma localidade sem ChrF de idioma de destino é ignorada. Se alguma localidade for ignorada, o comando é encerrado com código 1 após gravar as outras. Se todas as localidades forem ignoradas, o arquivo não será alterado.

As verificações de provedor do OpenRouter são armazenadas em cache em `<cacheDir>/openrouter-serving-providers.json` por seis horas. `--refresh` verifica esses IDs de catálogo novamente e também baixa novamente os arquivos de benchmark descritos abaixo. `list-models --refresh` e `check-models --refresh` verificam a lista de provedores sem baixar novamente os benchmarks. Consulte [check-models](#check-models).

Os dados de benchmark são armazenados em cache em `<cacheDir>/benchmark-scores.json` (geralmente `.translation-cache/benchmark-scores.json`) por sete dias. Os conjuntos de dados brutos são baixados em tempo de execução e não são enviados no pacote. `--refresh` baixa novamente languagebench, Arena e models.dev. Uma fonte que falha durante `--refresh` não é preenchida a partir do cache anterior. Sem `--refresh`, um download falho reutiliza a fatia em cache. Se um dos languagebench ou Arena falhar, o comando classifica com o outro e informa qual fonte falhou. Se ambos falharem, ele sai com 1. Uma falha em models.dev mantém os preços do catálogo. O painel não possui controle de atualização; execute `--refresh` a partir da CLI e, em seguida, recarregue a aba Modelos.

O rodapé atribui o languagebench (CC BY-SA 4.0), o LMArena Arena Score (CC BY 4.0) e o models.dev (MIT).

**Opções principais:** `--quality`, `--price`, `--top`, `--locales`, `--json`, `--apply`, `--list`, `--max-price`, `--max-output`, `--min-delta`, `--refresh`, `-P` / `--provider`

**Consulte também:** [Modelos de IA](/pt-BR/guide/ai-models), [Guia Modelos](/pt-BR/guide/translation-dashboard/models)

---

<a id="bench-models"></a>
### `bench-models`

**Sinopse:** `ai-i18n-tools bench-models [--model <ids>] [--text <text> | --file <path>] [--source <locale>] [--target <locale>]`

Avalia cada modelo configurado traduzindo uma amostra isoladamente (cliente de modelo único, sem cadeia de fallback). Imprime uma tabela com ID do modelo, tokens de entrada/saída, tempo de tradução (wall-clock) e custo em USD (`—` para provedores que não informam o custo), além de uma linha de totais e falhas por modelo.

Os modelos padrão são a união dos IDs `translationModels`, `uiModels` e `localeModels` do provedor ativo (substitua por `--model`); a amostra padrão é um bloco de markdown em inglês integrado (substitua por `--text` / `--file`); a origem/destino padrão é a configuração `sourceLocale` e o primeiro local de destino `docs[]`, retornando ao `targetLocales` de nível superior (substitua por `--source` / `--target`). Executa modelos em paralelo, limitado pela configuração `concurrency` (padrão 4); cada modelo ainda é cronometrado individualmente. Requer a chave de API do provedor ativo.

**Opções principais:** `--model`, `--text`, `--file`, `--source`, `--target`

**Consulte também:** [Modelos de IA](/pt-BR/guide/ai-models#bench-models)

---

<a id="list-languages"></a>
### `list-languages`

**Sinopse:** `ai-i18n-tools list-languages [search]`

Lista o catálogo de idiomas da UI (`data/ui-languages-complete.json`) como uma tabela legível (código, direção do texto, nome em inglês, nome nativo). Não requer configuração ou chave de API. Passe um termo `search` opcional para manter apenas as entradas cujo código, nome nativo, nome em inglês ou direção o contenham (sem distinção entre maiúsculas e minúsculas), por exemplo, `list-languages portuguese`, `list-languages rtl`, `list-languages zh`.
