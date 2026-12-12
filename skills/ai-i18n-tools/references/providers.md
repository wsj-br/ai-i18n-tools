# Providers and models

The LLM transport is provider-agnostic. Configure one or more named providers,
then select the active one. The same selection drives every pipeline (UI,
Documents, JSON, SVG).

## Select a provider

- `init -P <provider>` requires a built-in preset (`ai-i18n-tools init --help`). For a custom provider, edit the scaffold's `providers` and `provider` before running translation.
- With exactly one provider configured, `provider` is optional.
- The global `-P` / `--provider` flag overrides the configured `provider` for a
  single run. Use it to A/B a provider without editing config.

## Configure a provider block

Merge into an already-configured project; pick model ids the provider actually
serves:

```json
{
  "provider": "openrouter",
  "providers": {
    "openrouter": {
      "translationModels": ["openai/gpt-4.1-mini", "openai/gpt-4.1"]
    }
  }
}
```

- `translationModels`: ordered fallback chain of plain upstream model ids (no
  provider prefix). The next model is tried when one fails.
- `uiModels`: optional chain for UI work (`translate-ui`, plural generation,
  `proofread-ui`), tried after `localeModels` and before `translationModels`.
- `localeModels`: optional per-locale overrides (`{ "locale": "ja", "models": ["..."] }`),
  tried first for that locale.
- `baseUrl` + `apiKeyEnv`: point at any OpenAI-compatible endpoint without a
  built-in preset. Known providers inherit these from their preset.
- `headers`, `maxTokens`, `temperature`, `requestTimeout` / `requestTimeoutMs`:
  optional per-provider overrides.
- `pricing`: optional USD-per-1M-token rates recorded when the provider reports no
  cost; a reported cost is never overwritten.

## Credentials

- Supply the API key through the provider's documented environment variable, not
  in config, logs, or commits.
- The CLI looks beside the resolved config, including a custom `-c` path. If **any**
  recognized provider key is already non-empty in the environment (including an
  alias or configured `apiKeyEnv`), it skips both `.env` and `.env.local`, even
  if the key belongs to another provider.
- Otherwise, for variables the tool uses, non-empty values win in this order:
  environment, `.env.local`, `.env`. No manual sourcing is needed. Diagnose a
  missing key with `ai-i18n-tools doctor --local` and variable names, not values.

## Inspect and verify

- `ai-i18n-tools list-models` and `check-models` inspect the active provider's
  catalog and connectivity. `doctor` runs the provider catalog and release checks;
  `--local` skips both.
- `suggest-models` and `bench-models` help compare candidates before committing a
  chain.
- Keep source-content transmission and provider cost within the user's
  authorization before any model call.

## Published guides

- [Providers and models](https://wsj-br.github.io/ai-i18n-tools/guide/providers-and-models)
- [AI models](https://wsj-br.github.io/ai-i18n-tools/guide/ai-models)
- [Configuration](https://wsj-br.github.io/ai-i18n-tools/reference/configuration#provider-and-providers)
