/**
 * Fetch one provider's catalog, load benchmark scores, and rank chat models.
 * Shared by `suggest-models` and the dashboard Models tab.
 */

import type { ProviderModelEntry } from "../api/provider-models-catalog.js";
import { rankingProviderCheckWarning } from "../cli/suggest-model-warnings.js";
import {
  loadProviderModelList,
  withoutUnservedModels,
  type OpenRouterProviderCheckError,
  type OpenRouterUnservedModel,
} from "./list-provider-models.js";
import { OPENROUTER_PROVIDER_KEY } from "./llm-providers.js";
import {
  openRouterServingProviderCachePath,
  readOpenRouterServingProviderCache,
  type OpenRouterServingProviderCacheFile,
} from "./openrouter-serving-provider-cache.js";
import {
  benchmarkCachePath,
  ensureBenchmarkCache,
  type BenchmarkCacheFile,
} from "./model-benchmarks.js";
import {
  rankProviderModels,
  resolveSuggestionWeights,
  type RankedModel,
  type SuggestionProfile,
  type SuggestionWeights,
} from "./model-suggestion.js";
import type { I18nConfig } from "./types.js";

/** `catalog` ranks the live provider list. `cache` ranks OpenRouter ids already in the serving-provider cache. */
export type SuggestServingList = "catalog" | "cache";

export type ServingCacheUse = "missing" | "applied";

export interface SuggestProviderModelsResult {
  provider: string;
  profile: SuggestionProfile;
  weights: SuggestionWeights;
  models: RankedModel[];
  warnings: string[];
  /**
   * Set when `servingList` is `cache`. `missing` means there is no serving-provider cache to list.
   * `applied` means the ranking used that cache, including a refresh of expired rows.
   */
  servingCache?: ServingCacheUse;
  attribution: {
    languagebench: { license: string; url: string };
    arena: { license: string; url: string };
    modelsDev: { license: string; url: string };
  };
}

export async function suggestProviderModels(opts: {
  config: I18nConfig;
  projectRoot: string;
  provider: string;
  profile: SuggestionProfile;
  refresh?: boolean;
  /**
   * `cache` lists only OpenRouter models already stored in the serving-provider cache.
   * Rows with no provider are left out. Fresh checks are reused; expired checks are refreshed
   * by `loadProviderModelList`.
   */
  servingList?: SuggestServingList;
}): Promise<SuggestProviderModelsResult> {
  const servingList = opts.servingList ?? "catalog";
  const loaded = await loadSuggestionCatalog({
    config: opts.config,
    projectRoot: opts.projectRoot,
    provider: opts.provider,
    ...(opts.refresh === true ? { refresh: true } : {}),
    servingList,
  });
  const catalog = loaded.catalog;
  const cachePath = benchmarkCachePath(opts.projectRoot, opts.config.cacheDir);
  const benchmarks: BenchmarkCacheFile = await ensureBenchmarkCache(cachePath, {
    refresh: opts.refresh === true,
  });
  const warnings: string[] = [];
  if (loaded.providerCheckErrors.length > 0) {
    warnings.push(rankingProviderCheckWarning(loaded.providerCheckErrors.length));
  }
  if (benchmarks.sources.languagebench.error) {
    warnings.push(`languagebench: ${benchmarks.sources.languagebench.error}`);
  }
  if (benchmarks.sources.arena.error) {
    warnings.push(`Arena: ${benchmarks.sources.arena.error}`);
  }
  if (benchmarks.sources.modelsDev.error) {
    warnings.push(`models.dev: ${benchmarks.sources.modelsDev.error}`);
  }
  const weights = resolveSuggestionWeights(opts.config, opts.profile);
  const locales = [opts.config.sourceLocale, ...opts.config.targetLocales];
  const models = rankProviderModels({
    provider: opts.provider,
    catalog,
    benchmarks,
    profile: opts.profile,
    weights,
    locales,
  });
  return {
    provider: opts.provider,
    profile: opts.profile,
    weights,
    models,
    warnings,
    ...(loaded.servingCache ? { servingCache: loaded.servingCache } : {}),
    attribution: {
      languagebench: {
        license: benchmarks.sources.languagebench.license,
        url: benchmarks.sources.languagebench.url,
      },
      arena: {
        license: benchmarks.sources.arena.license,
        url: benchmarks.sources.arena.url,
      },
      modelsDev: {
        license: benchmarks.sources.modelsDev.license,
        url: benchmarks.sources.modelsDev.url,
      },
    },
  };
}

interface LoadedSuggestionCatalog {
  catalog: ProviderModelEntry[];
  providerCheckErrors: OpenRouterProviderCheckError[];
  servingCache?: ServingCacheUse;
}

/**
 * Cache rows are the candidate list. A row with no provider is omitted.
 * `unserved` already includes fresh empty checks and expired checks that refreshed to empty.
 * A failed refresh keeps the previous served row and drops a previous empty row.
 */
function modelsFromServingCache(
  catalog: Map<string, ProviderModelEntry>,
  stored: OpenRouterServingProviderCacheFile,
  unserved: readonly OpenRouterUnservedModel[],
  errors: readonly OpenRouterProviderCheckError[]
): ProviderModelEntry[] {
  const hidden = new Set(unserved.map((item) => item.id));
  const failed = new Set(errors.map((item) => item.id));
  const listed: ProviderModelEntry[] = [];
  for (const [id, entry] of Object.entries(stored.models)) {
    if (hidden.has(id)) {
      continue;
    }
    if (failed.has(id) && entry.providerCount === 0) {
      continue;
    }
    const row = catalog.get(id);
    if (row) {
      listed.push(row);
    }
  }
  return listed;
}

async function loadSuggestionCatalog(opts: {
  config: I18nConfig;
  projectRoot: string;
  provider: string;
  refresh?: boolean;
  servingList: SuggestServingList;
}): Promise<LoadedSuggestionCatalog> {
  const servingProviderCachePath = openRouterServingProviderCachePath(
    opts.projectRoot,
    opts.config.cacheDir
  );
  switch (opts.servingList) {
    case "cache": {
      if (opts.provider !== OPENROUTER_PROVIDER_KEY) {
        break;
      }
      if (!servingProviderCachePath) {
        return { catalog: [], providerCheckErrors: [], servingCache: "missing" };
      }
      const stored = readOpenRouterServingProviderCache(servingProviderCachePath);
      const cachedIds = stored ? Object.keys(stored.models) : [];
      if (!stored || cachedIds.length === 0) {
        return { catalog: [], providerCheckErrors: [], servingCache: "missing" };
      }
      const loaded = await loadProviderModelList({
        config: opts.config,
        provider: opts.provider,
        xTitle: "ai-i18n-tools suggest-models",
        verifyServingProviders: { scope: "ids", ids: cachedIds },
        servingProviderCache: {
          path: servingProviderCachePath,
          ...(opts.refresh === true ? { refresh: true } : {}),
        },
      });
      return {
        catalog: modelsFromServingCache(
          loaded.catalog,
          stored,
          loaded.unserved,
          loaded.providerCheckErrors
        ),
        providerCheckErrors: loaded.providerCheckErrors,
        servingCache: "applied",
      };
    }
    case "catalog":
      break;
    default: {
      const exhaustive: never = opts.servingList;
      throw new Error(`Unknown serving list: ${String(exhaustive)}`);
    }
  }

  const loaded = await loadProviderModelList({
    config: opts.config,
    provider: opts.provider,
    xTitle: "ai-i18n-tools suggest-models",
    verifyServingProviders: { scope: "catalog" },
    ...(servingProviderCachePath
      ? {
          servingProviderCache: {
            path: servingProviderCachePath,
            ...(opts.refresh === true ? { refresh: true } : {}),
          },
        }
      : {}),
  });
  return {
    catalog: withoutUnservedModels(loaded.catalog, loaded.unserved),
    providerCheckErrors: loaded.providerCheckErrors,
  };
}
