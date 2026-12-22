import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProviderModelEntry } from "../../src/api/provider-models-catalog.js";
import { benchmarkIndexesForCatalog } from "../../src/core/benchmark-index.js";
import { mergeWithDefaults, parseI18nConfig } from "../../src/core/config.js";
import { BENCHMARK_CACHE_FILENAME, emptyBenchmarkCache } from "../../src/core/model-benchmarks.js";
import * as modelBenchmarks from "../../src/core/model-benchmarks.js";
import type { I18nConfig } from "../../src/core/types.js";

function config(): I18nConfig {
  return parseI18nConfig(
    mergeWithDefaults({
      sourceLocale: "en",
      targetLocales: ["de"],
      concurrency: 1,
      batchConcurrency: 1,
      batchSize: 1,
      maxBatchChars: 100,
      cacheDir: ".cache",
      features: {
        translateUIStrings: false,
        translateDocs: false,
        translateJson: false,
        translateSVG: false,
      },
      provider: "openai",
      providers: {
        openai: {
          translationModels: ["alpha"],
          maxTokens: 100,
          temperature: 0,
          requestTimeoutMs: 30_000,
        },
      },
    })
  );
}

const alpha: ProviderModelEntry = {
  id: "alpha",
  name: "Alpha",
  pricing: { prompt: "0.00000025", completion: "0.0000015" },
};

describe("benchmarkIndexesForCatalog", () => {
  const roots: string[] = [];

  afterEach(() => {
    vi.restoreAllMocks();
    for (const root of roots.splice(0)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  function tempRoot(): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-bidx-"));
    roots.push(root);
    return root;
  }

  it("surfaces languagebench and Arena source errors as warnings", async () => {
    const projectRoot = tempRoot();
    const cache = emptyBenchmarkCache();
    const now = new Date().toISOString();
    cache.sources.languagebench.fetchedAt = now;
    cache.sources.arena.fetchedAt = now;
    cache.sources.modelsDev.fetchedAt = now;
    cache.sources.languagebench.error = "lb down";
    cache.sources.arena.error = "arena down";
    cache.languagebench.models = {
      alpha: {
        chrfByBcp47: { en: { from: { sum: 0, n: 0 }, to: { sum: 0.9, n: 1 } } },
        cost: null,
      },
    };
    cache.arena.models = [{ model: "alpha", vendor: "test", score: 1000, publishDate: null }];
    cache.modelsDev.pricing = { keep: { input: 1, output: 2 } };
    const dir = path.join(projectRoot, ".cache");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, BENCHMARK_CACHE_FILENAME), JSON.stringify(cache));

    const result = await benchmarkIndexesForCatalog({
      config: config(),
      projectRoot,
      provider: "openai",
      catalog: [alpha],
    });
    expect(result.warnings).toEqual(["languagebench: lb down", "Arena: arena down"]);
    expect(result.indexes.get("alpha")).toBeTypeOf("number");
  });

  it("returns a warning when the cache load throws a non-Error", async () => {
    vi.spyOn(modelBenchmarks, "ensureBenchmarkCache").mockRejectedValue("cache exploded");
    const result = await benchmarkIndexesForCatalog({
      config: config(),
      projectRoot: tempRoot(),
      provider: "openai",
      catalog: [alpha],
    });
    expect(result.indexes.size).toBe(0);
    expect(result.warnings).toEqual(["cache exploded"]);
  });
});
