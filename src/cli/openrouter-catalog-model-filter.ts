import chalk from "chalk";
import type { I18nConfig } from "../core/types.js";
import { t } from "../i18n/index.js";
import {
  loadProviderModelList,
  ProviderModelListError,
  type ProviderModelList,
} from "../core/list-provider-models.js";
import { openRouterServingProviderCachePath } from "../core/openrouter-serving-provider-cache.js";
import {
  OPENROUTER_PROVIDER_KEY,
  resolveActiveProvider,
  resolveProviderSettings,
} from "../core/llm-providers.js";

export interface FilterTranslationModelsResult {
  /** Ids to pass to `LlmClient` (`translationModels`), order preserved. */
  models: string[];
  /** Configured ids not returned by OpenRouter `GET /models`. */
  unknownIds: string[];
  /** Configured ids OpenRouter still lists, but no provider serves. */
  unservedIds: string[];
}

/**
 * Drops model ids that OpenRouter does not currently serve, so the client never targets a removed
 * slug or a row whose provider list is empty.
 *
 * Only runs when the active provider is OpenRouter. When the active provider is anything else, the
 * API key is unset, or `models` is empty, returns inputs unchanged (no network). On catalog fetch
 * failure, logs once and returns inputs unchanged. An endpoints request that fails keeps that id.
 */
export async function filterTranslationModelsAgainstOpenRouterCatalog(
  models: string[],
  config: Pick<I18nConfig, "provider" | "providers"> & { cacheDir?: string },
  projectRoot = process.cwd()
): Promise<FilterTranslationModelsResult> {
  if (models.length === 0) {
    return { models, unknownIds: [], unservedIds: [] };
  }
  let activeProvider: string;
  try {
    activeProvider = resolveActiveProvider(config);
  } catch {
    return { models, unknownIds: [], unservedIds: [] };
  }
  if (activeProvider !== OPENROUTER_PROVIDER_KEY) {
    return { models, unknownIds: [], unservedIds: [] };
  }
  const settings = resolveProviderSettings(activeProvider, config);
  const apiKey = settings.apiKeyEnv ? (process.env[settings.apiKeyEnv]?.trim() ?? "") : "";
  if (!apiKey) {
    return { models, unknownIds: [], unservedIds: [] };
  }

  let loaded: ProviderModelList;
  try {
    const servingProviderCachePath = openRouterServingProviderCachePath(
      projectRoot,
      config.cacheDir
    );
    loaded = await loadProviderModelList({
      config,
      provider: activeProvider,
      xTitle: "ai-i18n-tools",
      verifyServingProviders: { scope: "ids", ids: models },
      ...(servingProviderCachePath
        ? { servingProviderCache: { path: servingProviderCachePath } }
        : {}),
    });
  } catch (e) {
    if (!(e instanceof ProviderModelListError)) {
      throw e;
    }
    console.warn(
      chalk.yellow(
        t(
          "[models] Could not load model catalog for the active provider; using configured model ids unchanged."
        )
      )
    );
    return { models, unknownIds: [], unservedIds: [] };
  }

  const unservedIds = new Set(loaded.unserved.map((item) => item.id));
  const unknownIds = models.filter((id) => !loaded.catalog.has(id));
  const known = models.filter((id) => loaded.catalog.has(id) && !unservedIds.has(id));
  return { models: known, unknownIds, unservedIds: [...unservedIds] };
}

function warnIgnoredModelIds(header: string, ids: readonly string[]): void {
  if (ids.length === 0) {
    return;
  }
  console.warn(chalk.yellow(header));
  for (const id of ids) {
    console.warn(chalk.yellow(`  • ${id}`));
  }
  console.warn(
    chalk.yellow(
      t("[models] Edit {{configKey}} in your config, then run {{command}}.", {
        configKey: "`providers.<name>.translationModels`",
        command: "`ai-i18n-tools check-models`",
      })
    )
  );
}

/** Warn about ids removed by {@link filterTranslationModelsAgainstOpenRouterCatalog}. */
export function warnIgnoredUnknownOpenRouterModels(unknownIds: string[]): void {
  warnIgnoredModelIds(
    t(
      "[models] Ignoring {{count}} model ids not listed by the provider (removed or unknown slug):",
      { plurals: true, count: unknownIds.length }
    ),
    unknownIds
  );
}

export const MODELS_ALL_UNKNOWN_AFTER_FILTER =
  "[models] No translation models left after removing unknown OpenRouter ids. Update `openrouter.translationModels` and run `ai-i18n-tools check-models`.";
