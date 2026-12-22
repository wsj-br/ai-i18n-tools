<a id="ai-models"></a>
# Modelos de IA

Um modelo é um sistema nomeado no seu provedor, como `google/gemini-2.5-flash` ou `gpt-5-mini`. `init` grava uma lista `translationModels` inicial para o provedor que você escolheu. Considere essa lista como um ponto de partida.

Escolha a lista para este projeto com `suggest-models` ou com a mesma classificação no Painel de Tradução em **Modelos**. Ambos classificam os modelos de chat do provedor ativo a partir de benchmarks publicados e podem gravar o resultado em `translationModels`. Primeiro, configure o provedor e sua chave de API: [Provedores de LLM](/pt-BR/guide/providers-and-models).

<a id="start-with-a-ranked-list"></a>
## Comece com uma lista classificada

<a id="from-the-command-line"></a>
### Pela linha de comando

`suggest-models` classifica os modelos de chat que o provedor ativo oferece atualmente e imprime uma tabela curta. A aba **Models** usa essa mesma lista. Para o OpenRouter, uma linha que nenhum provedor atende, ou cuja verificação de provedor falha, é omitida antes da classificação, portanto, não pode ser impressa ou escrita com `--apply`.

```bash
ai-i18n-tools suggest-models
ai-i18n-tools suggest-models --top 10 --max-price 6
```

`--quality` e `--price` escolhem a ordem dessa tabela. `--quality` é o padrão. Passar ambos os sinalizadores é um erro.

Ambas as ordens mantêm um nível mínimo de qualidade. Um modelo sem medição ChrF, e qualquer modelo muito abaixo do melhor ChrF medido, é classificado após os modelos que atingem esse nível. `--quality` usa um nível mais rigoroso que `--price`. As porcentagens e a fórmula do índice estão em [How the ranking chooses](#how-the-ranking-chooses).

`--quality` classifica pelo índice, do maior para o menor, e desempata com o preço misto mais barato. O índice é o ChrF do languagebench e o Arena Score, multiplicados por 100. Um índice maior é uma correspondência mais forte para os idiomas deste projeto. Nesta ordem, a coluna [frontier](#reading-the-frontier-column) é um rótulo.

`--price` classifica pelo nível de [frontier](#reading-the-frontier-column): nível 1 do mais barato ao mais caro, depois nível 2 da mesma forma, e assim por diante. Cada etapa no nível 1 custa mais e tem um índice maior.

As colunas são rank, model id, index, measured ChrF, measured Arena Score, input price, output price, blended price em USD por 1M de tokens e frontier tier. Uma medição ausente é `—`. Um id que repete o ChrF, Arena Score, input price e output price de outra linha é omitido desta tabela. `--list` ainda o imprime.

Grave essa lista na configuração quando a tabela parecer correta:

```bash
ai-i18n-tools suggest-models --apply
ai-i18n-tools suggest-models --apply --top 10 --max-price 6
```

`--apply` substitui `providers.<active>.translationModels`. Ele copia a configuração atual para um `ai-i18n-tools.config.{timestamp}.backup.json` irmão primeiro. `uiModels` e `localeModels` permanecem como estão.

`--top` (padrão 8) é quantos ids a tabela e `--apply` incluem. O primeiro id é aquele que a tradução tenta primeiro.

`--max-price`, `--max-output` e `--min-delta` restringem essa lista antes de `--top`. Os limites de preço mantêm um fallback dentro do orçamento. `--min-delta` descarta um modelo cujo índice está apenas a um pequeno passo de distância daquele mantido acima dele.

`--locales hi,zh-Hans` classifica cada localidade de destino individualmente. Com `--apply`, ele escreve esses ids em `localeModels`. O `--top` padrão neste modo é 3.

O ChrF para uma localidade é a pontuação de tradução para o idioma (`translation_to`) do languagebench para os códigos de idioma dessa localidade. Ele calcula a média da tradução para esse idioma a partir dos idiomas parceiros do languagebench, que incluem mais do que a localidade de origem deste projeto. O índice de todo o projeto, usado quando `--locales` é omitido, calcula a média da tradução para dentro e para fora dos idiomas do projeto. Uma localidade sem ChrF para o idioma é ignorada em `--apply`.

<a id="from-the-dashboard"></a>
### Pelo painel

A guia **Modelos** mostra a mesma classificação, com uma caixa de seleção em cada linha.

```bash
ai-i18n-tools dashboard
```

Abra **Models**. **Project** é a lista `translationModels`. **+** adiciona uma aba de localidade que classifica modelos para essa localidade e pode escrever `localeModels`.

Escolha **Quality** ou **Price**. **Quality** é `--quality`. **Price** é `--price`. Marque as linhas que deseja. As linhas marcadas, de cima para baixo, são a ordem que a tradução tentará.

**Update config** solicita confirmação, escreve o mesmo tipo de backup e salva essa ordem. **Copy JSON** coloca o fragmento JSON correspondente na área de transferência quando você preferir colá-lo manualmente. **Remove locale** exclui essa entrada `localeModels`.

**Max blended price**, **Max output price** e **Min index delta** correspondem a `--max-price`, `--max-output` e `--min-delta`. Controles e colunas: [Models tab](/pt-BR/guide/translation-dashboard/models).

<a id="how-the-ranking-chooses"></a>
### Como a classificação escolhe

A lista é uma classificação de benchmark do catálogo de chat ao vivo do provedor. A primeira execução baixa três conjuntos de dados públicos e pode demorar um pouco. Execuções posteriores reutilizam o cache de 7 dias.

| Sinal            | O que contribui                                          | Origem                                                                                            |
| ----------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| ChrF              | Qualidade de tradução para os idiomas do seu projeto             | [languagebench](https://huggingface.co/spaces/fair-forward/languagebench) (CC BY-SA 4.0)          |
| Arena Score | Preferência geral de comparações diretas | [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0) |
| USD por 1M de tokens | Preço de entrada, saída e combinado `(3 × input + output) / 4` | O catálogo do provedor quando ele publica as taxas, caso contrário [models.dev](https://models.dev/) (MIT) |

A partir desses sinais, a classificação deriva dois valores para cada modelo candidato: o índice (ChrF e Arena Score) e o nível da [Pareto frontier](https://en.wikipedia.org/wiki/Pareto_frontier) (índice em relação ao preço misto).

O ChrF usa as pontuações de tradução do languagebench para seu `sourceLocale` e `targetLocales`. As localidades são mapeadas para um código de idioma do languagebench: o subtag primário, com aliases como `pt-BR` para `pt` e `zh-Hant` para `zh` e `yue`. O índice do projeto calcula a média da tradução para dentro e para fora desses idiomas. Um ranking `--locales` usa apenas a tradução para a localidade selecionada. Um modelo que traduz bem esses idiomas supera um que só pontua bem no geral.

Modelos de embeddings, imagem, fala e outros modelos que não são de chat são ignorados, assim como IDs que ultrapassaram sua data de expiração.

O índice pondera o ChrF (padrão 55%) e o Arena Score (padrão 45%). Cada um é normalizado em relação à pontuação mais alta no catálogo de chat do provedor, depois combinado e arredondado para uma casa decimal em uma escala de 0 a 100. Valores substitutos (`0.35` para ChrF, `0.45` para Arena) preenchem uma medição ausente dentro dessa soma. A tabela ainda exibe `—`.

Os IDs do OpenRouter que adicionam `:batch`, `:free` ou `:tee` usam as mesmas pontuações ChrF e Arena do ID base. A variante mantém seu próprio preço. Do GPT-5.6 em diante, um ID da OpenAI `-pro` é o mesmo modelo no modo de raciocínio pro, portanto, ele usa as pontuações do ID base quando os benchmarks não pontuaram o slug `-pro` separadamente.

O piso de qualidade é um ChrF mínimo: 70% do melhor ChrF do conjunto de candidatos para `--quality`, e 60% para `--price`. Modelos abaixo do piso, incluindo qualquer modelo sem medição de ChrF, são classificados após os modelos que o atingem e exibem `—` na coluna frontier. Pesos e pisos personalizados opcionais estão em [`modelSuggestion`](/pt-BR/reference/configuration#modelsuggestion-optional).

Dois IDs que compartilham ChrF, Arena Score, preço de entrada e preço de saída são aliases. As sugestões mantêm o ID mais curto, e um ID sem data nele em vez de um que tenha uma data, como `preview-06-05` ou `20241022`. Os outros IDs permanecem no ranking completo, portanto `--list` ainda pode mostrar um alias configurado. Eles são deixados de fora da tabela, `--json` e `--apply`.

<a id="reading-the-frontier-column"></a>
#### Lendo a coluna de fronteira

A coluna frontier é um nível (tier). Um modelo é dominado quando outro modelo não custa mais (preço misto) e tem pelo menos o mesmo índice, e é estritamente mais barato ou estritamente superior no índice. O nível é o comprimento dessa cadeia. Duas linhas podem exibir `3` e `4` e ainda assim ficar dentro de um ponto do modelo de nível 1 que supera ambos. Em `--quality`, a coluna é um rótulo. Em `--price`, é a ordem de classificação.

- `1` significa que nenhum outro modelo é mais barato e superior no índice. Em `--price`, o nível 1 vai do mais barato ao mais caro, e cada etapa custa mais e tem um índice maior. `--min-delta` oculta uma etapa que adiciona apenas um pequeno ganho.
- `2` significa que o modelo é dominado, mas apenas por modelos de nível 1. A linha abaixo da tabela nomeia o modelo de nível 1 que supera cada linha dominada. Passe o mouse sobre o valor no painel para ver o mesmo modelo.
- `3` e superiores seguem a mesma regra um passo abaixo.
- `—` significa que o modelo não tem preço, está abaixo do piso de qualidade ou é um alias de outra linha. Essa linha é deixada de fora da comparação de nível.

O nível 1 é uma verificação de eficiência: nada mais é estritamente mais barato e com pontuação mais alta. Um nível superior ainda pode pertencer à lista. Diversidade de fornecedores, limites de taxa, latência e janela de contexto estão fora do índice, e um fallback de outro fornecedor ainda ajuda quando um modelo de nível 1 atinge o limite de taxa ou rejeita um lote. Outro ID para o mesmo modelo não ajuda nisso.

Um empate exato que não é um alias (o mesmo preço combinado e o mesmo índice, com preços de token diferentes ou pontuações diferentes) compartilha o nível. O índice é comparado conforme mostrado na tabela, arredondado para uma casa decimal.

Os níveis (tiers) são calculados sobre todo o catálogo, portanto `--max-price`, `--max-output`, `--min-delta` e `--top` ocultam linhas sem renumerá-las. Um modelo que é nível 1 na lista completa permanece nível 1 após um limite de preço. `--max-price` descarta modelos acima de um orçamento combinado, e `--max-output` descarta modelos acima de um orçamento de saída. Nenhum deles remove todas as linhas dominadas abaixo do limite. A coluna de fronteira e a linha abaixo da tabela mostram isso.

`suggest-models --refresh` baixa novamente os conjuntos de dados. Recarregue a guia **Modelos** depois.

Todas as flags, incluindo `--json`, `--list` e a fórmula de pontuação: [suggest-models](/pt-BR/reference/cli-commands/models#suggest-models).

<a id="why-the-list-has-more-than-one-model"></a>
## Por que a lista tem mais de um modelo

<a id="model-fallback-chain"></a>
### Cadeia de fallback de modelo

`translationModels` é uma lista ordenada. A CLI tenta o primeiro modelo. Em caso de falha na solicitação, uma resposta que não consegue analisar ou um texto no sistema de escrita errado, ela tenta o próximo id para aquele lote.

Um ID é um único ponto de falha. Um modelo pode atingir o tempo limite, retornar texto que esta ferramenta rejeita ou traduzir um idioma bem e outro mal. Um caso comum é o hindi romanizado onde `hi` espera Devanagari. A saída romanizada é rejeitada para localidades com script nativo. Uma localidade que deve permanecer romanizada precisa de uma subtag `-Latn` explícita, como `hi-Latn`.

É por isso que a lista contém vários IDs, os mais fortes primeiro. A ordem na lista é a ordem que a tradução tenta.

**Camadas de resolução** (deduplicadas, ordem preservada):

| Pipeline                                     | Ordem                                                     |
| -------------------------------------------- | --------------------------------------------------------- |
| UI (`translate-ui`, plurais, `proofread-ui`) | `localeModels(locale)` → `uiModels` → `translationModels` |
| Documentos, JSON, SVG | `localeModels(locale)` → `translationModels` |

A maioria dos projetos define apenas `translationModels`. As outras duas listas existem para quando um tipo de texto, ou um idioma, deve tentar modelos diferentes primeiro.

**Strings de UI.** O `uiModels` opcional é tentado após qualquer substituição correspondente por localidade e antes de `translationModels`. O texto da UI é curto e visível, então usar um modelo mais forte nessa cadeia é uma divisão comum. `suggest-models --apply` grava apenas `translationModels`.

**Uma localidade.** O `localeModels` opcional mapeia uma tag BCP-47 para modelos tentados primeiro para essa localidade em todos os pipelines (`pt-br` corresponde a `pt-BR`). Japonês, coreano e chinês geralmente se saem melhor com modelos ajustados para essas escritas, como `z-ai/glm-5.3` e `minimax/minimax-m2.7`, do que com um fallback de uso geral. Quando nenhuma entrada corresponde, apenas as camadas de pipeline acima se aplicam.

Exemplo (OpenRouter). Os ids mostram o formato das três listas. Obtenha `translationModels` de `suggest-models` ou da guia **Modelos**. Adicione `uiModels` ou `localeModels` quando o texto da UI ou uma localidade precisar de sua própria cadeia.

```json
{
  "provider": "openrouter",
  "providers": {
    "openrouter": {
      "translationModels": [
        "google/gemini-2.5-flash",
        "deepseek/deepseek-v4-flash",
        "openai/gpt-5-mini"
      ],
      "uiModels": ["anthropic/claude-sonnet-latest", "openai/gpt-5.4"],
      "localeModels": [
        { "locale": "ja", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "ko", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hans", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] },
        { "locale": "zh-Hant", "models": ["z-ai/glm-5.3", "minimax/minimax-m2.7"] }
      ]
    }
  }
}
```

Listas predefinidas de `init`, e os campos `provider` e `providers`: [Configuration](/pt-BR/reference/configuration#provider-and-providers).

<a id="check-list-and-benchmark"></a>
## Verificar, listar e comparar

Depois que a lista estiver na configuração, esses comandos a inspecionam. A tradução pode ser executada antes de você usá-los.

<a id="check-models"></a>
### `check-models`

Confirma que cada id configurado ainda é oferecido pelo provedor ativo.

```bash
ai-i18n-tools check-models
ai-i18n-tools check-models --refresh
```

Ele chama o endpoint `GET /models` do provedor, verifica cada ID em `translationModels`, `uiModels` e `localeModels`, relata IDs que estão ausentes ou ultrapassaram `expiration_date`, e encerra com código diferente de zero quando qualquer ID configurado é inválido. Quando o provedor publica preços (o OpenRouter e o Cheaper Inference fazem isso), ele também mostra USD por 1 milhão de tokens. Cada linha válida inclui `index`, o mesmo índice que `suggest-models`. Uma linha que não está classificada, ou que não possui ChrF nem Arena, exibe `—`.

O OpenRouter pode manter uma linha depois que todos os provedores pararam de atendê-la. `expiration_date` permanece vazio, e o chat falha com "no provider serves this model anymore". A lista de provedores é `GET /models/<id>/endpoints`, não a linha em `GET /models`. `check-models`, `doctor`, `list-models`, `suggest-models` e o filtro que é executado antes da tradução usam essa lista de provedores.

`check-models` e `doctor` rejeitam um ID configurado cuja lista está vazia. `list-models` e `suggest-models` o omitem dos modelos disponíveis. Aliases rotativos (`~…`), roteadores `openrouter/…` e linhas com preço `-1` permanecem, porque o documento desses endpoints não é uma lista de provedores e o chat ainda aceita o ID.

Uma verificação de provedor bem-sucedida é reutilizada por seis horas a partir de `<cacheDir>/openrouter-serving-providers.json`. `--refresh` em `list-models`, `check-models` e `suggest-models` verifica novamente.

<a id="list-models"></a>
### `list-models`

Exibe o catálogo anunciado pelo provedor, classificado por id. Use-o para pesquisar um id que ficou de fora da classificação. Cada linha inclui o mesmo índice que `suggest-models`. Para o OpenRouter, um id que ainda está listado, mas possui uma lista de provedores vazia, é omitido. Linhas expiradas permanecem, marcadas como `[expired]`, com `—` para o índice. Uma linha sem ChrF nem Arena também exibe `—`.

```bash
ai-i18n-tools list-models
ai-i18n-tools list-models --refresh
```

<a id="bench-models"></a>
### `bench-models`

Traduz uma amostra por meio de cada modelo configurado individualmente e imprime os tokens de entrada e saída, o tempo de relógio e o custo em USD. `suggest-models` usa as pontuações publicadas acima. `bench-models` chama os modelos, então gasta crédito da API e mostra a latência e o preço na sua conta.

```bash
ai-i18n-tools bench-models
```

Cada id exclusivo de `translationModels`, `uiModels` e `localeModels` é executado sem fallback. Substitua a amostra ou os ids para uma comparação específica:

```bash
ai-i18n-tools bench-models --text "Hello world" --source en --target de --model openai/gpt-5-mini,google/gemini-2.5-flash
```

Detalhes do comando: [CLI — Modelos e idiomas](/pt-BR/reference/cli-commands/models).

<a id="further-reference"></a>
## Referência adicional

- [Provedores de LLM](/pt-BR/guide/providers-and-models) — predefinições, chaves de API e troca de provedores com `-P`.
- [Guia Modelos](/pt-BR/guide/translation-dashboard/models) — a mesma classificação no painel.
- [Configuração](/pt-BR/reference/configuration#provider-and-providers) — `provider`, `providers`, `translationModels`, `uiModels`, `localeModels`, tempos limite e taxas de custo.
- [suggest-models](/pt-BR/reference/cli-commands/models#suggest-models) — sinalizadores, filtros e a fórmula de pontuação.

::: info Fontes de Benchmark Externas
As pontuações são calculadas a partir de fontes de dados externas:

- [languagebench ChrF](https://huggingface.co/spaces/fair-forward/languagebench) licenciado sob CC-BY-SA-4.0,
- [LMArena Arena Score](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) licenciado sob CC-BY-4.0, e
- preços [models.dev](https://models.dev/) licenciados sob MIT.
:::
