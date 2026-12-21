<a id="translation-dashboard"></a>
# Painel de Tradução

O Painel de Tradução é uma interface de usuário web local para inspecionar e editar os dados de tradução do seu projeto. Ele lê de três armazenamentos:

- cache SQLite (`cacheDir`) — traduções de segmentos de documentação, registros de falha, verificações de problemas de Markdown, uso faturado de chamadas de API
- `strings.json` — catálogo de strings da UI (strings simples e grupos de plural)
- **CSV do glossário do usuário** (`glossary.userGlossary`) — dicas de terminologia para `translate-ui` e `proofread-ui`

Use-o após uma execução de tradução para encontrar problemas, substituir saídas ruins ou revisar a cobertura do cache — sem precisar vasculhar o SQLite ou JSON manualmente.

<a id="start-the-dashboard"></a>
## Iniciar o painel

```bash
ai-i18n-tools dashboard
# Optional: choose port, do not auto-open browser
# ai-i18n-tools dashboard -p 8765 --no-open
```

A porta de escuta padrão é **8675**. Se essa porta não estiver disponível, o servidor tenta a próxima porta (até 1000 tentativas) e registra a porta escolhida. `dash` é um alias equivalente. O alias obsoleto `editor` ainda funciona, mas exibe um aviso — prefira `dashboard` ou `dash`.

A interface do painel usa a mesma resolução de localidade que a CLI: `-L` / `--ui-lang` → `AI_I18N_LANG` → configuração `uiLanguage` → localidade do SO. Consulte [Idioma da interface da ferramenta](/pt-BR/guide/tool-ui-language).

O cabeçalho e o título da aba do navegador exibem a pasta do projeto após o nome do painel, por exemplo, `ai-i18n-tools - Translation Dashboard - /path/to/project`.

![Painel de Tradução mostrando a aba Estatísticas](/translation-dashboard.png)

<a id="which-tab-should-i-use"></a>
## Qual aba devo usar?

| Eu quero… | Aba | Guia |
| --- | --- | --- |
| Corrigir segmentos de documentos que falharam na tradução | **Falhas** | [Falhas](/pt-BR/guide/translation-dashboard/failures) |
| Corrigir o markdown de origem antes de traduzir | **Problemas de Markdown** | [Problemas de Markdown](/pt-BR/guide/translation-dashboard/markdown-issues) |
| Substituir uma tradução de documento em cache | **Documentação** | [Cache de documentação](/pt-BR/guide/translation-dashboard/documentation-cache) |
| Corrigir um rótulo de UI | **Strings de UI** | [Strings de UI e plurais](/pt-BR/guide/translation-dashboard/ui-strings) |
| Corrigir uma forma plural (`one`, `other`, …) | **Plurais da UI** | [Strings e plurais da UI](/pt-BR/guide/translation-dashboard/ui-strings) |
| Bloquear terminologia para tradução da UI | **Glossário** | [Glossário](/pt-BR/guide/translation-dashboard/glossary) |
| Revisar avisos de UI-label bloqueados | **Revisão de Glossário** | [Revisão de Glossário](/pt-BR/guide/translation-dashboard/glossary-review) |
| Ver cobertura de cache e uso do modelo | **Estatísticas** | [Estatísticas](/pt-BR/guide/translation-dashboard/statistics) |
| Ver tokens e custo de chamadas de API | **Uso e custos** | [Uso e custos](/pt-BR/guide/translation-dashboard/usage) |
| Escolha modelos de tradução | **Modelos** | [Modelos](/pt-BR/guide/translation-dashboard/models) |

<a id="after-you-edit"></a>
## Depois de editar

| Você editou… | Então execute… | Evite… |
| --- | --- | --- |
| Linha do cache de documentação | `sync --force-update` ou `translate-docs --force-update` | — |
| String ou plural da UI | `sync` ou `translate-ui` simples | `--force` (sobrescreve `user-edited` linhas) |
| Linha do glossário | próximo `translate-ui` ou `proofread-ui` | — |
| Confirmação ou correção da Revisão de Glossário | `sync` ou `translate-docs` para atualizar documentos após uma correção | Editar a linha de cache da Documentação enquanto uma correção está ativa |

**Documentação (cache SQLite)** — Edições manuais são marcadas com o modelo `user-edited` no cache. Edições que falham na verificação do sistema de escrita do idioma (por exemplo, hindi romanizado para `hi`) exibem um aviso; confirmar salva o texto de qualquer maneira. Executar novamente `translate-docs` ou `sync` em uma fonte inalterada reutiliza a tradução em cache (sem chamada de LLM). Execute `sync --force-update` ou `translate-docs --force-update` para atualizar o markdown em disco a partir do cache. Use `--check-cache` para revalidar cada idioma sem reescrever todos os arquivos (incluindo edições confirmadas com script incorreto). Use `--force` apenas se desejar ignorar o cache e traduzir novamente a partir do LLM (sobrescrevendo correções manuais).

**Strings da UI (`strings.json`)** — Edições manuais são marcadas com `user-edited` em `models[locale]`. Reexecutar `translate-ui` ou `sync` ignora entradas que já possuem uma tradução. Use `--force` nos comandos da UI para re-traduzir e sobrescrever correções manuais.

<a id="tips"></a>
## Dicas

- **Botões de link de log** (🔗 nas linhas da tabela) imprimem dicas de arquivo:linha no **terminal** onde `ai-i18n-tools dashboard` está sendo executado — útil para saltar do navegador para o seu editor. Se você estiver usando uma IDE derivada do VS Code (como Cursor, Antigravity, ...), você pode usar `CTRL` + clique no link de arquivo:linha na janela do Terminal para abrir o arquivo na linha indicada.
- **Fechar** (canto superior direito da barra de abas) encerra o servidor do painel de forma segura. Quando uma versão mais recente estiver disponível, um aviso cinza ao lado dele fornece um link para a página de lançamentos do GitHub; execute `ai-i18n-tools upgrade` para instalá-la. O rodapé mostra a versão instalada. Veja [Verificação de atualização](/pt-BR/reference/environment-variables#update-check).
- Se o servidor parar enquanto a aba do navegador ainda estiver aberta, uma sobreposição aparecerá. Reinicie `ai-i18n-tools dashboard` para reconectar, ou feche a janela se tiver terminado com o painel.
