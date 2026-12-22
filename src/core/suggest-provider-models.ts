/**
 * Fetch one provider's catalog, load benchmark scores, and rank chat models.
 * Shared by `suggest-models` and the dashboard Models tab.
 */

import type { ProviderModelEntry } from "../api/provider-models-catalog.js";
import { t } from "../i18n/index.js";
import {
  loadProviderModelList,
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
  languagebenchHasIntoChrF,
  type BenchmarkCacheFile,
} from "./model-benchmarks.js";
import { bcp47ForLocales } from "./model-match.js";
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

export interface LocaleModelRanking {
  locale: string;
  /** languagebench codes used for into-language ChrF. */
  codes: string[];
  /** False when the cache has no translation-into ChrF for `codes`. */
  intoChrF: boolean;
  models: RankedModel[];
}

export function missingIntoChrFWarning(locale: string, codes: readonly string[]): string {
  return t(
    "{{locale}} has no languagebench into-language ChrF for {{codes}}. The index is Arena only.",
    { locale, codes: codes.join(", ") }
  );
}

export interface SuggestProviderModelsResult {
  provider: string;
  profile: SuggestionProfile;
  weights: SuggestionWeights;
  models: RankedModel[];
  /** Set when the caller asked for per-locale into-language rankings. */
  localeRankings?: LocaleModelRanking[];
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
  /**
   * When set, also rank each locale by into-language ChrF only.
   * The project `models` list still uses the source locale and every target locale.
   */
  locales?: readonly string[];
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
  const localeRankings = opts.locales?.map((locale) => {
    const codes = bcp47ForLocales([locale]);
    const intoChrF = languagebenchHasIntoChrF(benchmarks.languagebench.models, codes);
    if (!intoChrF) {
      warnings.push(missingIntoChrFWarning(locale, codes));
    }
    return {
      locale,
      codes,
      intoChrF,
      models: rankProviderModels({
        provider: opts.provider,
        catalog,
        benchmarks,
        profile: opts.profile,
        weights,
        locales: [locale],
        chrfDirection: "into",
      }),
    };
  });
  return {
    provider: opts.provider,
    profile: opts.profile,
    weights,
    models,
    ...(localeRankings ? { localeRankings } : {}),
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
  servingCache?: ServingCacheUse;
}

/** Catalog rows with a confirmed serving provider. A failed check is omitted with the empty ones. */
function modelsWithServingProvider(
  catalog: Map<string, ProviderModelEntry>,
  unserved: readonly { id: string }[],
  errors: readonly { id: string }[]
): ProviderModelEntry[] {
  const hidden = new Set([...unserved, ...errors].map((item) => item.id));
  return [...catalog.values()].filter((entry) => !hidden.has(entry.id));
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
        return { catalog: [], servingCache: "missing" };
      }
      const stored = readOpenRouterServingProviderCache(servingProviderCachePath);
      const cachedIds = stored ? Object.keys(stored.models) : [];
      if (!stored || cachedIds.length === 0) {
        return { catalog: [], servingCache: "missing" };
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
    catalog: modelsWithServingProvider(loaded.catalog, loaded.unserved, loaded.providerCheckErrors),
  };
}
