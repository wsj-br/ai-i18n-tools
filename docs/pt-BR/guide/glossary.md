<a id="glossary"></a>
# Glossário

O glossário garante uma terminologia consistente do produto em todas as traduções. Os usuários podem definir a tradução de um termo em um ou vários idiomas, permitindo que o modelo de IA use esta tradução predefinida em vez de escolher uma por conta própria. Ele também pode ser usado para manter certos termos, como nomes de produtos, inalterados durante a tradução para outros idiomas.

Dois tipos de orientação são enviados ao modelo:

- **Linhas de termos** em `glossary.userGlossary` (e, para documentação, JSON e SVG, traduções de UI existentes de cada bloco `ui` com `uiGlossary` habilitado). Uma linha é incluída apenas quando esse termo de origem aparece no texto sendo traduzido.
- **Arquivos de contexto do projeto** em `glossary.contextFiles`. O briefing completo é injetado em cada prompt de UI, documentação, JSON, SVG e revisão. Essa seção está [abaixo](#project-context-files).

<a id="how-the-glossary-works"></a>
## Como o glossário funciona

<a id="where-terms-come-from"></a>
### De onde vêm os termos

| Fonte | Configuração | Usado por |
| --- | --- | --- |
| Catálogos de UI | `ui[].uiGlossary` (booleano, padrão `true`) — `stringsJson` desse bloco | `translate-docs`, `translate-json`, `translate-svg` |
| CSV do usuário | `glossary.userGlossary` | `translate-ui`, `proofread-ui`, `translate-docs`, `translate-json`, `translate-svg` |

`init` aponta `glossary.userGlossary` para `glossary-user.csv` e não cria esse arquivo. Execute `glossary-generate` quando ele estiver faltando e coloque termos de domínio nele antes do primeiro `translate-ui`. Uma segunda tradução de uma string inalterada pode retornar com uma redação diferente. O glossário é o que faz as duas execuções concordarem.

Um bloco com `uiGlossary: true` reutiliza traduções já armazenadas em seu `strings.json` como sugestões, para que a documentação, o JSON e o SVG permaneçam alinhados com a UI. `translate-ui` e `proofread-ui` não leem esses catálogos — eles aceitam sugestões apenas do CSV do usuário, para que uma tradução de UI ruim não seja reinserida como o termo preferencial. Defina `uiGlossary` como `false` em um bloco que não deve orientar outros pipelines. Quando vários blocos compartilham um termo de origem, o bloco anterior preenche uma localidade e os blocos posteriores adicionam apenas as localidades que ainda estão faltando. O CSV do usuário prevalece sobre qualquer catálogo de UI. Uma linha cujo `locale` é um código específico substitui tanto a linha `*` quanto a tradução do catálogo de UI para essa localidade. Um `locale` de `*` aplica a mesma tradução a todas as localidades de destino que ainda não possuem uma tradução do catálogo de UI.

Abreviações compactas de rótulos de UI (um ponto final como `Alm.`, ou uma compressão curta de token único como `Size` → `Tam`) permanecem disponíveis para tradução de UI. Os prompts de documentação as ignoram, para que não induzam os modelos a criar tokens <code v-pre>{{…}}</code> inventados em markdown ou MDX.

Um prefixo de várias palavras compartilhado por duas ou mais chaves de catálogo é adicionado como seu próprio termo quando esse prefixo ainda não é uma chave. Para cada localidade, a tradução é o início compartilhado dessas traduções de catálogo, cortado em um limite de palavra, e somente quando esse início compartilhado tiver pelo menos quatro caracteres. `Cursor Models run out` e `Cursor Models at renewal` podem gerar `Cursor Models` quando ambas as strings em alemão começam com `Cursor-Modelle`. Uma linha CSV de usuário para a mesma fonte substitui essa tradução inicial.

<a id="when-a-term-is-sent"></a>
### Quando um termo é enviado

A correspondência não diferencia maiúsculas de minúsculas e para em um limite de palavra (espaço em branco ou pontuação). Termos mais longos são preferidos, e correspondências sobrepostas são descartadas. Quando um termo corresponde ao lote atual, o prompt recebe uma dica como `"dashboard" → "Tableau"`. Se essa linha tiver uma anotação de **Contexto**, a anotação é adicionada apenas para essa correspondência.

**Contexto** é uma orientação de uso na língua de origem (o que o termo significa ou como usá-lo). Não é uma tradução. Alterar uma nota de **Contexto**, ou qualquer conteúdo `glossary.contextFiles`, atualiza as traduções em cache para a localidade afetada na próxima execução — você não precisa de `--force`. Alterar apenas a **Tradução** preferida em uma linha que não é **Forçar** mantém o cache existente até que você passe `--force` ou `--force-update`. Uma linha **Forçar** (nova, editada ou limpa) perde o cache apenas para segmentos cuja fonte contém esse termo, e somente quando o texto armazenado ainda não inclui a tradução forçada. Deixe **Contexto** vazio nessa linha para esta atualização restrita; uma nota de Contexto ainda atualiza a localidade inteira. As linhas que você editou no painel permanecem como `user-edited`.

Os prompts do documento prefaciavam as dicas do glossário correspondente com uma nota de redação obrigatória: os rótulos de interface citados devem usar a tradução do catálogo, e o rótulo em inglês não deve permanecer. Um rótulo citado é um intervalo inteiro em negrito, um cabeçalho que é o rótulo, um texto de link markdown que é o rótulo, código em linha ou uma linha que contém apenas o rótulo. O prompt instrui o modelo a manter a redação do catálogo e a marcação ao redor, e a alterar apenas a pontuação ao redor do rótulo. O uso de maiúsculas dentro de uma frase é prosa comum, portanto, a tradução pode sofrer flexão (o `Cursor account` em hindi pode se tornar `कर्सर खाते` em vez da forma de dicionário `कर्सर खाता`). Essa regra de prosa não se aplica a rótulos citados. Locais que exigem um script nativo, como o hindi, também instruem o modelo a escrever rótulos de interface visíveis ao usuário nesse script; o alfabeto latino permanece permitido para espaços reservados, código, URLs, nomes de arquivos e nomes de marcas do glossário.

A tradução em Markdown verifica um rótulo de interface de duas a cinco palavras quando a fonte o cita como o intervalo inteiro em negrito ou código em linha, como um cabeçalho que é o rótulo ou em uma linha que contém apenas o rótulo. Uma frase mais longa em negrito que contém o termo é uma dica, portanto, `**Ask for target language**` não requer a forma de catálogo de `Target language`. Um cabeçalho mais longo que contém o termo avisa apenas quando a frase em inglês ainda está no cabeçalho traduzido; uma paráfrase desse cabeçalho é uma dica. Uma amostra de duração como `1 day` que é a célula inteira da tabela de código em linha permanece uma dica. Dicas de uma única palavra ainda podem ser flexionadas. Uma dica de CSV de usuário que não é também um rótulo de interface permanece uma dica. A verificação ignora o uso de maiúsculas e minúsculas e procura pela redação do catálogo como uma subcadeia, portanto, uma forma flexionada ainda pode falhar. Destinos em alemão também aceitam a grafia do catálogo em maiúsculas (`Größe` como `GRÖSSE`). O código em linha é restaurado literalmente, portanto, um rótulo de interface real deixado em inglês entre crases geralmente precisa de uma alteração na marcação de origem, não de outra nova tentativa do modelo. Ele tenta os modelos configurados restantes até que um mantenha a redação do catálogo ou a lista de modelos se esgote, e não divide o segmento por uma falha de rótulo. Cada nova tentativa de rótulo bloqueado nomeia o rótulo em inglês ausente e a tradução de catálogo necessária. A re-tradução de revisão de glossário faz o mesmo quando o texto em cache ainda perde o rótulo. Se essas tentativas falharem apenas nessa verificação, a execução mantém a tentativa com o menor número de falhas, escreve o documento e armazena o segmento em cache com um aviso de rótulo de glossário. O código de saída permanece 0 quando o único problema é esse aviso.

Ao final de `translate-docs` ou `sync` com a documentação habilitada, a CLI exibe um aviso de revisão de glossário para todo o projeto, mesmo quando todos os arquivos foram ignorados, por exemplo `114 open segments (1 new this run) · 3 decisions need review`. Em `sync`, esse aviso faz parte do resumo geral após a conclusão de cada pipeline. Segmentos abertos e rótulos ausentes são contados separadamente. O relatório atual está `glossary-review-current.md` em `cacheDir`. Snapshots `glossary-review-*.md` com carimbo de data/hora permanecem disponíveis sob demanda. Revise o backlog com `glossary-review report` (`--json` para agentes) ou na aba **Glossary Review** do painel. Se você não conseguir ler todos os idiomas de destino, execute `glossary-review check` ou use **Ask a model to review** nessa aba. O modelo configurado classifica cada aviso aberto como falso positivo, verdadeiro positivo ou incerto, escreve `glossary-review-llm.md` em `cacheDir` e exibe uma tabela de resumo. Passe `--model <id>` para revisar com um modelo, a mesma escolha do menu de modelos do painel. Abra esse relatório em Markdown para ver o texto original, as traduções e os motivos. `glossary-review check` reconhece automaticamente os falsos positivos confirmados pelo modelo, para que você intervenha apenas em casos de verdadeiros positivos e incertos. `--no-apply-acks` deixa os falsos positivos abertos. `--apply-fixes` salva uma correção sugerida apenas quando ela passa pela validação usual. Casos incertos permanecem abertos. A ação **Ask a model to review** do painel ainda mostra os vereditos como conselhos até que você os reconheça. A verificação chama o modelo e pode gerar custos.

Um reconhecimento silencia um falso positivo para o documento, localidade, fonte, tradução escolhida e termo esperado exatos. Uma correção armazena a redação aprovada para um segmento e é aplicada antes da seleção de cache ou modelo, incluindo `--force` e um novo checkout. Nenhuma das ações cria uma regra `glossary.labelCheckSkips`. Uma verificação aprovada é resolvida automaticamente. Deixe casos incertos em aberto.

`glossary.labelCheckSkips` permanece um termo, localidade e isenção de glob de arquivo opcional. Cada entrada nomeia o `term` em inglês, o `locales` a ser ignorado (`*` significa todas as localidades) e globs de `files` opcionais. O termo permanece uma dica de prompt. `--recheck-glossary-warnings` traduz segmentos sinalizados novamente e limpa o sinalizador quando a verificação passa. `--force` retraduz esses segmentos com todos os outros, e então reaplica qualquer correção salva. O Markdown em cache é verificado novamente quando o arquivo é processado (`--force-update`); um arquivo que o rastreamento de arquivos ignora é deixado como está até que um termo **Force** nesse arquivo esteja ausente da saída, uma decisão de revisão salva precise de uma atualização de saída ou `--recheck-glossary-warnings` abra um arquivo que tenha um segmento sinalizado. Uma tradução de catálogo que difere da fonte é necessária onde quer que esse rótulo seja citado, incluindo um nome de produto traduzido. Mantenha a grafia da fonte com uma linha **Force** cuja tradução seja igual à fonte apenas quando esse termo não ocorrer em um ID de cabeçalho, nome de arquivo, URL, amostra cercada ou como uma palavra comum. Caso contrário, use uma linha não forçada e uma nota **Context**; a nota não garante a redação.

As decisões salvas residem em `glossary-review.json` ao lado da configuração do projeto. Faça commit desse arquivo quando a equipe precisar compartilhar reconhecimentos e correções. Uma edição, remoção ou movimentação da fonte impede a aplicação da decisão antiga; anexe-a apenas após revisar o segmento atual. Alterar um termo de glossário relevante suspende a correção correspondente, mantém a redação antiga para revisão e usa o novo termo na próxima tradução. `glossary-review audit` verifica as fontes atuais. `glossary-review prune` visualiza decisões não utilizadas e as exclui apenas com `--yes` após uma verificação completa.

<a id="force"></a>
### Forçar

Quando **Force** é `true`, `yes` ou `1`, o termo de origem é removido do segmento bruto antes que o modelo o veja e a tradução preferencial é gravada de volta posteriormente. Essa substituição é executada antes que códigos delimitados, IDs de cabeçalho, HTML, URLs, caminhos de imagem e código em linha sejam mascarados, portanto, a máscara mantém o intervalo reescrito. `homepage-summary.png` torna-se `Homepage-summary.png`. A redação é exata, não uma sugestão. A mesma regra de correspondência mais longa se aplica.

Uma correspondência precisa de espaço em branco ou pontuação em ambos os lados. `-` e `#` se qualificam, portanto, um termo corresponde dentro de slugs e nomes de arquivo. A correspondência ignora maiúsculas e minúsculas, portanto, forçar Homepage também reescreve "the docs homepage". Uma letra em qualquer um dos lados não corresponde (`gethomepage.dev`).

Não force um termo que ocorra em um ID de cabeçalho, nome de arquivo, URL, exemplo delimitado ou como uma palavra comum. Use uma linha sem forçar mais uma nota de **Context** e declare que a nota não garante a redação. Uma dica de palavra única ainda pode ser flexionada. Deixe **Force** vazio (ou `false`) quando o modelo deve preferir a tradução, mas ainda pode flexioná-la. Em uma linha **Force**, deixe **Context** vazio para uma atualização restrita. Uma nota de **Context** atualiza cada segmento em cache nesse local.

<a id="generate-a-glossary"></a>
## Gerar um glossário

`glossary-generate` grava um CSV vazio com o cabeçalho padrão. Ele usa `glossary.userGlossary` da configuração, ou `glossary-user.csv` quando essa chave não está definida. Ele se recusa a sobrescrever um arquivo já existente (código de saída **1**).

```bash
ai-i18n-tools glossary-generate
# or: ai-i18n-tools glossary-generate -o i18n/glossary.csv
```

Aponte a configuração para o arquivo:

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv"
  }
}
```

Você também pode criar o arquivo de glossário CSV diretamente no painel. A primeira ação **Adicionar** na aba [Glossário](/pt-BR/guide/translation-dashboard/glossary) criará o arquivo se `glossary.userGlossary` for especificado e o arquivo ainda não existir. Quando `glossary.autoAddUserEditedToGlossary` for `true` (o padrão), corrigir uma string de UI no painel pode adicionar essa alteração ao CSV durante a próxima execução de `translate-ui`. O painel também atua como um editor para o glossário CSV, permitindo que você adicione, edite ou filtre linhas na UI.

<a id="csv-columns"></a>
## Colunas CSV

Linha de cabeçalho:

```text
Original language string,locale,Translation,Force,Context
```

`en` ou `English` são aceitos em vez de `Original language string`. `Notes` é aceito em vez de `Context`. Para adicionar **Force** ou **Context** a um arquivo existente, adicione essas colunas ao cabeçalho primeiro. Uma linha mais longa é rejeitada.

| Coluna | Significado |
| --- | --- |
| **String no idioma original** | Termo ou frase de origem, no idioma de origem |
| **locale** | Código do idioma de destino, ou `*` para todos os destinos |
| **Tradução** | Tradução preferencial |
| **Force** | `true`, `yes` ou `1` para exigir esse texto; caso contrário, uma sugestão |
| **Context** | Explicação opcional no idioma de origem. Enviada apenas quando esse termo corresponde |

<a id="examples"></a>
## Exemplos

Um termo de produto para cada idioma, um rótulo em alemão forçado e uma linha em francês que explica uma palavra que o modelo pode interpretar literalmente:

```csv
"Original language string","locale","Translation","Force","Context"
"dashboard","*","Tableau","false","The analytics home, not a vehicle panel"
"Save","de","Speichern","true",""
"workspace","fr","espace de travail","false","A user's project container, not an office"
```

Combinado com um briefing de projeto:

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"],
    "contextMaxChars": 12000
  }
}
```

Referência de campo: [`glossary` em Configuration](/pt-BR/reference/configuration#glossary). Referência de comando: [`glossary-generate`](/pt-BR/reference/cli-commands/tools#glossary-generate) e [`glossary-review`](/pt-BR/reference/cli-commands/tools#glossary-review).

<a id="project-context-files"></a>
## Arquivos de contexto do projeto

`glossary.contextFiles` é para orientação em nível de produto que não pertence a uma única linha CSV: o que o produto é, para quem ele é, tom e termos que são fáceis de traduzir incorretamente. Aponte a configuração para um ou mais arquivos `.md` / `.txt` relativos ao diretório de trabalho atual; eles são concatenados na ordem listada e injetados em cada UI, documentos, JSON, SVG e prompt de revisão.

```json
{
  "glossary": {
    "userGlossary": "i18n/glossary.csv",
    "contextFiles": ["i18n/product-context.md"]
  }
}
```

Escreva o resumo no **idioma de origem**, mantenha-o bem abaixo de `glossary.contextMaxChars` (padrão `12000`) e armazene-o fora de `docs[].contentPaths`, a menos que você também queira que esse arquivo seja traduzido. Consulte [`glossary` em Configuração](/pt-BR/reference/configuration#glossary).

<a id="generate-a-context-file-with-an-ai-agent"></a>
### Gerar um arquivo de contexto com um agente de IA

Peça a um agente (Cursor, Claude Code, Copilot e similares) para ler o repositório e escrever o resumo. Cole um prompt como este:

```text
Create a translation-context Markdown file for this repository at i18n/product-context.md.

This file is injected verbatim into every ai-i18n-tools translation prompt (UI strings, docs, JSON, SVG, proofread). It must stay in the source language of the project (do not translate it). Translators already receive a glossary of preferred term mappings; this file should explain meaning, audience, and register — not duplicate every glossary row.

Requirements:
- Concise: aim for 1–4 KB, hard limit 8000 characters. No full manuals, README dumps, or changelog history.
- Source-language only. Short headings, bullet lists, and a few example sentences are enough.
- No secrets, API keys, credentials, personal data, internal URLs, or unpublished commercial figures.
- Do not invent product facts. If something is unclear, omit it or mark it as unknown.
- Do not put this file under a path that is also listed in docs[].contentPaths.

Cover, in this order:
1. Product in one paragraph: what it is, who uses it, and the default tone (formal / informal / technical).
2. Domain and disambiguation: terms that look ordinary in English but have a product-specific meaning (for example “dashboard” as an analytics home, not a vehicle panel).
3. Features or areas that change register (billing vs. onboarding vs. admin).
4. Things translators must preserve exactly: brand names, CLI flags, config keys, code identifiers, placeholder tokens.
5. Locale notes only when they affect meaning for every target (for example “use formal you”). Do not list per-locale translations here.

Write only the Markdown file. Afterward, remind me to add it to glossary.contextFiles in ai-i18n-tools.config.json if it is not already listed.
```

Revise o arquivo antes da próxima execução de `sync` / `translate-*`. Alterar o arquivo invalida as traduções em cache para cada localidade nessa execução, portanto, mantenha o resumo estável assim que a qualidade for boa.
