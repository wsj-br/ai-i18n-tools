/**
 * Quality index for catalog rows, the same score `suggest-models` prints.
 * A failed benchmark load leaves the map empty and returns a warning instead of
 * failing the catalog command.
 */

import type { ProviderModelEntry } from "../api/provider-models-catalog.js";
import {
  benchmarkCachePath,
  ensureBenchmarkCache,
  type BenchmarkCacheFile,
} from "./model-benchmarks.js";
import { rankProviderModels, resolveSuggestionWeights } from "./model-suggestion.js";
import type { I18nConfig } from "./types.js";

export interface BenchmarkIndexResult {
  /**
   * Catalog id → quality index (score × 100, one decimal). Unranked ids are
   * absent, and so are ranked ids with neither ChrF nor Arena: those rows use
   * the stand-in floor, which `list-models` and `check-models` print as `—`.
   */
  indexes: ReadonlyMap<string, number>;
  warnings: string[];
}

function sourceWarnings(benchmarks: BenchmarkCacheFile): string[] {
  const warnings: string[] = [];
  if (benchmarks.sources.languagebench.error) {
    warnings.push(`languagebench: ${benchmarks.sources.languagebench.error}`);
  }
  if (benchmarks.sources.arena.error) {
    warnings.push(`Arena: ${benchmarks.sources.arena.error}`);
  }
  return warnings;
}

/**
 * Rank `catalog` with the quality profile and return each ranked id's index.
 * Expired and non-chat rows are left out of the map, as are rows with neither
 * ChrF nor Arena. The scale is the max ChrF and Arena score in this catalog, so
 * a printed number matches `suggest-models` when the catalog is the same.
 */
export async function benchmarkIndexesForCatalog(opts: {
  config: I18nConfig;
  projectRoot: string;
  provider: string;
  catalog: readonly ProviderModelEntry[];
}): Promise<BenchmarkIndexResult> {
  let benchmarks: BenchmarkCacheFile;
  try {
    benchmarks = await ensureBenchmarkCache(
      benchmarkCachePath(opts.projectRoot, opts.config.cacheDir)
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { indexes: new Map(), warnings: [message] };
  }
  const ranked = rankProviderModels({
    provider: opts.provider,
    catalog: opts.catalog,
    benchmarks,
    profile: "quality",
    weights: resolveSuggestionWeights(opts.config, "quality"),
    locales: [opts.config.sourceLocale, ...opts.config.targetLocales],
  });
  return {
    indexes: new Map(
      ranked
        .filter((row) => row.chrf !== null || row.arenaScore !== null)
        .map((row) => [row.id, row.index])
    ),
    warnings: sourceWarnings(benchmarks),
  };
}
