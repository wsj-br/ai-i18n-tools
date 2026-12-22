import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProviderModelEntry } from "../../src/api/provider-models-catalog.js";
import { runCheckModels } from "../../src/cli/check-models.js";
import { runListModels } from "../../src/cli/list-models.js";
import { mergeWithDefaults, parseI18nConfig } from "../../src/core/config.js";
import { BENCHMARK_CACHE_FILENAME, emptyBenchmarkCache } from "../../src/core/model-benchmarks.js";
import { rankProviderModels, resolveSuggestionWeights } from "../../src/core/model-suggestion.js";
import type { I18nConfig } from "../../src/core/types.js";
import { stripAnsi } from "../../src/utils/logger.js";

function minimalConfig(translationModels: string[]): I18nConfig {
  return parseI18nConfig(
    mergeWithDefaults({
      sourceLocale: "en",
      targetLocales: [],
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
          translationModels,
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
const beta: ProviderModelEntry = {
  id: "beta",
  name: "Beta",
  pricing: { prompt: "0.000001", completion: "0.000002" },
};
const embed: ProviderModelEntry = { id: "text-embedding-3-small", name: "Embed" };
const gamma: ProviderModelEntry = {
  id: "gamma",
  name: "Gamma",
  pricing: { prompt: "0.000002", completion: "0.000004" },
};
const old: ProviderModelEntry = {
  id: "old",
  name: "Old",
  expiration_date: "2000-01-01",
  pricing: { prompt: "0.000009", completion: "0.000009" },
};

function sampleCache() {
  const cache = emptyBenchmarkCache();
  const now = new Date().toISOString();
  cache.sources.languagebench.fetchedAt = now;
  cache.sources.arena.fetchedAt = now;
  cache.sources.modelsDev.fetchedAt = now;
  cache.languagebench.models = {
    alpha: { chrfByBcp47: { en: { from: { sum: 0, n: 0 }, to: { sum: 0.9, n: 1 } } }, cost: null },
    beta: { chrfByBcp47: { en: { from: { sum: 0, n: 0 }, to: { sum: 0.45, n: 1 } } }, cost: null },
    old: { chrfByBcp47: { en: { from: { sum: 0, n: 0 }, to: { sum: 0.99, n: 1 } } }, cost: null },
  };
  cache.arena.models = [
    { model: "alpha", vendor: "test", score: 1000, publishDate: null },
    { model: "beta", vendor: "test", score: 1400, publishDate: null },
    { model: "old", vendor: "test", score: 2000, publishDate: null },
  ];
  cache.modelsDev.pricing = { keep: { input: 1, output: 2 } };
  return cache;
}

function writeCache(projectRoot: string): void {
  const dir = path.join(projectRoot, ".cache");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, BENCHMARK_CACHE_FILENAME), JSON.stringify(sampleCache()));
}

describe("benchmark index column", () => {
  const roots: string[] = [];
  let prevKey: string | undefined;

  afterEach(() => {
    vi.restoreAllMocks();
    if (prevKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = prevKey;
    }
    for (const root of roots.splice(0)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  function tempRoot(): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-index-"));
    roots.push(root);
    return root;
  }

  function mockCatalog(rows: ProviderModelEntry[]): void {
    prevKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "sk-openai";
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ data: rows }),
    }) as unknown as typeof fetch;
  }

  it("prints the catalog quality index on list-models and an em dash when unranked", async () => {
    const projectRoot = tempRoot();
    writeCache(projectRoot);
    const rows = [beta, embed, old, alpha, gamma];
    mockCatalog(rows);
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const config = minimalConfig(["alpha"]);
    const ranked = rankProviderModels({
      provider: "openai",
      catalog: rows,
      benchmarks: sampleCache(),
      profile: "quality",
      weights: resolveSuggestionWeights(config, "quality"),
      locales: [config.sourceLocale, ...config.targetLocales],
    });
    const alphaIndex = ranked.find((row) => row.id === "alpha")?.index;
    const gammaRow = ranked.find((row) => row.id === "gamma");
    const alone = rankProviderModels({
      provider: "openai",
      catalog: [alpha],
      benchmarks: sampleCache(),
      profile: "quality",
      weights: resolveSuggestionWeights(config, "quality"),
      locales: [config.sourceLocale, ...config.targetLocales],
    });

    const result = await runListModels(config, projectRoot);
    const output = stripAnsi(logSpy.mock.calls.map((call) => String(call[0] ?? "")).join("\n"));

    expect(result.exitCode).toBe(0);
    expect(alphaIndex).toBeDefined();
    expect(alphaIndex).not.toBe(alone[0]?.index);
    expect(gammaRow?.chrf).toBeNull();
    expect(gammaRow?.arenaScore).toBeNull();
    expect(gammaRow?.index).toBe(39.5);
    expect(output).toContain(
      `input:   $0.250   output:   $1.500   index: ${alphaIndex!.toFixed(1).padStart(5)}`
    );
    expect(output).toContain("text-embedding-3-small");
    expect(output).toMatch(/gamma\s+input:\s+\$2\.000\s+output:\s+\$4\.000\s+index:\s+—/);
    expect(output).not.toContain("index:  39.5");
    expect(output).toContain("index:     —");
    expect(output).toContain("[expired]");
  });

  it("scores check-models against the loaded catalog, not only the configured id", async () => {
    const projectRoot = tempRoot();
    writeCache(projectRoot);
    const rows = [alpha, beta];
    mockCatalog(rows);
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const config = minimalConfig(["alpha"]);
    const ranked = rankProviderModels({
      provider: "openai",
      catalog: rows,
      benchmarks: sampleCache(),
      profile: "quality",
      weights: resolveSuggestionWeights(config, "quality"),
      locales: [config.sourceLocale, ...config.targetLocales],
    });
    const alphaIndex = ranked.find((row) => row.id === "alpha")?.index;

    const result = await runCheckModels(config, projectRoot);
    const output = stripAnsi(logSpy.mock.calls.map((call) => String(call[0] ?? "")).join("\n"));

    expect(result.exitCode).toBe(0);
    expect(output).not.toContain("\n  beta");
    expect(output).toContain(
      `input:   $0.250   output:   $1.500   index: ${alphaIndex!.toFixed(1).padStart(5)}`
    );
    expect(output).not.toContain("index: 100.0");
  });

  it("prints an em dash on check-models when a configured model has neither ChrF nor Arena", async () => {
    const projectRoot = tempRoot();
    writeCache(projectRoot);
    const rows = [alpha, gamma];
    mockCatalog(rows);
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const config = minimalConfig(["gamma"]);
    const ranked = rankProviderModels({
      provider: "openai",
      catalog: rows,
      benchmarks: sampleCache(),
      profile: "quality",
      weights: resolveSuggestionWeights(config, "quality"),
      locales: [config.sourceLocale, ...config.targetLocales],
    });
    const gammaRow = ranked.find((row) => row.id === "gamma");

    const result = await runCheckModels(config, projectRoot);
    const output = stripAnsi(logSpy.mock.calls.map((call) => String(call[0] ?? "")).join("\n"));

    expect(result.exitCode).toBe(0);
    expect(gammaRow?.index).toBe(39.5);
    expect(output).toMatch(/gamma\s+input:\s+\$2\.000\s+output:\s+\$4\.000\s+index:\s+—/);
    expect(output).not.toContain("index:  39.5");
  });

  it("keeps the column and exits 0 when benchmark scores are unavailable", async () => {
    const projectRoot = tempRoot();
    mockCatalog([alpha]);
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const result = await runCheckModels(minimalConfig(["alpha"]), projectRoot);
    const output = stripAnsi(logSpy.mock.calls.map((call) => String(call[0] ?? "")).join("\n"));

    expect(result.exitCode).toBe(0);
    expect(output).toContain("Cannot rank models");
    expect(output).toContain("index:     —");
  });
});
