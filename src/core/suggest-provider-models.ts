/**
 * Fetch one provider's catalog, load benchmark scores, and rank chat models.
 * Shared by `suggest-models` and the dashboard Models tab.
 */

import { rankingProviderCheckWarning } from "../cli/suggest-model-warnings.js";
import { loadProviderModelList, withoutUnservedModels } from "./list-provider-models.js";
import { openRouterServingProviderCachePath } from "./openrouter-serving-provider-cache.js";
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

export interface SuggestProviderModelsResult {
  provider: string;
  profile: SuggestionProfile;
  weights: SuggestionWeights;
  models: RankedModel[];
  warnings: string[];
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
}): Promise<SuggestProviderModelsResult> {
  const servingProviderCachePath = openRouterServingProviderCachePath(
    opts.projectRoot,
    opts.config.cacheDir
  );
  const loaded = await loadProviderModelList({
    config: opts.config,
    provider: opts.provider,
    xTitle: "ai-i18n-tools suggest-models",
    verifyServingProviders: { scope: "catalog" },
    ...(servingProviderCachePath
      ? {
          servingProviderCache: {
            path: servingProviderCachePath,
            refresh: opts.refresh === true,
          },
        }
      : {}),
  });
  const catalog = withoutUnservedModels(loaded.catalog, loaded.unserved);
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
