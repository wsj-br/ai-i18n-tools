import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mergeWithDefaults, parseI18nConfig } from "../../src/core/config.js";
import { loadProviderModelList } from "../../src/core/list-provider-models.js";
import {
  OPENROUTER_SERVING_PROVIDER_CACHE_TTL_MS,
  openRouterServingProviderCachePath,
  readOpenRouterServingProviderCache,
} from "../../src/core/openrouter-serving-provider-cache.js";
import type { I18nConfig } from "../../src/core/types.js";

function openRouterConfig(): I18nConfig {
  return parseI18nConfig(
    mergeWithDefaults({
      sourceLocale: "en",
      targetLocales: [],
      concurrency: 1,
      batchConcurrency: 1,
      batchSize: 1,
      maxBatchChars: 100,
      cacheDir: ".translation-cache",
      features: {
        translateUIStrings: false,
        translateDocs: false,
        translateJson: false,
        translateSVG: false,
      },
      provider: "openrouter",
      providers: {
        openrouter: {
          translationModels: ["m1"],
          maxTokens: 100,
          temperature: 0,
          requestTimeoutMs: 30_000,
        },
      },
    })
  );
}

function jsonResponse(body: unknown) {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify(body),
  };
}

function catalog(ids: readonly string[]) {
  return jsonResponse({
    data: ids.map((id) => ({
      id,
      pricing: { prompt: "0.1", completion: "0.2" },
    })),
  });
}

function endpoints(id: string, providerCount: number) {
  return jsonResponse({
    data: {
      id,
      endpoints: Array.from({ length: providerCount }, () => ({ provider_name: "Test" })),
    },
  });
}

describe("OpenRouter serving-provider cache", () => {
  const dirs: string[] = [];
  let prevKey: string | undefined;

  afterEach(() => {
    vi.restoreAllMocks();
    if (prevKey === undefined) {
      delete process.env.OPENROUTER_API_KEY;
    } else {
      process.env.OPENROUTER_API_KEY = prevKey;
    }
    for (const dir of dirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  function tempCachePath(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "or-providers-"));
    dirs.push(dir);
    return path.join(dir, "openrouter-serving-providers.json");
  }

  it("builds a cache path outside of Vitest", () => {
    const previous = process.env.VITEST;
    delete process.env.VITEST;
    try {
      expect(openRouterServingProviderCachePath("/proj", ".translation-cache")).toBe(
        path.join("/proj", ".translation-cache", "openrouter-serving-providers.json")
      );
      expect(openRouterServingProviderCachePath("/proj", "/tmp/cache")).toBe(
        path.join("/tmp/cache", "openrouter-serving-providers.json")
      );
    } finally {
      if (previous === undefined) {
        delete process.env.VITEST;
      } else {
        process.env.VITEST = previous;
      }
    }
    expect(openRouterServingProviderCachePath("/proj", ".translation-cache")).toBeUndefined();
  });

  it("reuses a fresh provider check and refetches a stale one", async () => {
    prevKey = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = "sk-test";
    const cachePath = tempCachePath();
    const endpointCalls: string[] = [];
    globalThis.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
      const address = String(url);
      if (address.includes("/endpoints")) {
        endpointCalls.push(address);
        return endpoints("m1", 1);
      }
      return catalog(["m1"]);
    }) as unknown as typeof fetch;

    const first = await loadProviderModelList({
      config: openRouterConfig(),
      provider: "openrouter",
      xTitle: "test",
      verifyServingProviders: { scope: "catalog" },
      servingProviderCache: { path: cachePath, now: 0 },
    });
    expect(first.unserved).toEqual([]);
    expect(endpointCalls).toHaveLength(1);

    const second = await loadProviderModelList({
      config: openRouterConfig(),
      provider: "openrouter",
      xTitle: "test",
      verifyServingProviders: { scope: "catalog" },
      servingProviderCache: { path: cachePath, now: OPENROUTER_SERVING_PROVIDER_CACHE_TTL_MS - 1 },
    });
    expect(second.unserved).toEqual([]);
    expect(endpointCalls).toHaveLength(1);

    await loadProviderModelList({
      config: openRouterConfig(),
      provider: "openrouter",
      xTitle: "test",
      verifyServingProviders: { scope: "catalog" },
      servingProviderCache: { path: cachePath, now: OPENROUTER_SERVING_PROVIDER_CACHE_TTL_MS },
    });
    expect(endpointCalls).toHaveLength(2);
  });

  it("reuses an empty provider list and does not store a failed check", async () => {
    prevKey = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = "sk-test";
    const cachePath = tempCachePath();
    let failM2 = true;
    let endpointCalls = 0;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
      const address = String(url);
      if (address.endsWith("/models/m2/endpoints")) {
        endpointCalls += 1;
        if (failM2) {
          return { ok: false, status: 503, text: async () => "unavailable" };
        }
        return endpoints("m2", 2);
      }
      if (address.includes("/endpoints")) {
        endpointCalls += 1;
        return endpoints("m1-resolved", 0);
      }
      return catalog(["m1", "m2"]);
    }) as unknown as typeof fetch;

    const first = await loadProviderModelList({
      config: openRouterConfig(),
      provider: "openrouter",
      xTitle: "test",
      verifyServingProviders: { scope: "catalog" },
      servingProviderCache: { path: cachePath, now: 1_000 },
    });
    expect(first.unserved).toEqual([{ id: "m1", resolvedId: "m1-resolved" }]);
    expect(first.providerCheckErrors.map((item) => item.id)).toEqual(["m2"]);
    const stored = readOpenRouterServingProviderCache(cachePath);
    expect(stored?.models.m1?.providerCount).toBe(0);
    expect(stored?.models.m2).toBeUndefined();

    failM2 = false;
    const second = await loadProviderModelList({
      config: openRouterConfig(),
      provider: "openrouter",
      xTitle: "test",
      verifyServingProviders: { scope: "ids", ids: ["m1", "m2"] },
      servingProviderCache: { path: cachePath, now: 2_000 },
    });
    expect(second.unserved).toEqual([{ id: "m1", resolvedId: "m1-resolved" }]);
    expect(second.providerCheckErrors).toEqual([]);
    expect(endpointCalls).toBe(3);
  });

  it("checks again when refresh is set", async () => {
    prevKey = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = "sk-test";
    const cachePath = tempCachePath();
    let endpointCalls = 0;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string | URL) => {
      const address = String(url);
      if (address.includes("/endpoints")) {
        endpointCalls += 1;
        return endpoints("m1", 1);
      }
      return catalog(["m1"]);
    }) as unknown as typeof fetch;

    await loadProviderModelList({
      config: openRouterConfig(),
      provider: "openrouter",
      xTitle: "test",
      verifyServingProviders: { scope: "catalog" },
      servingProviderCache: { path: cachePath, now: 0 },
    });
    await loadProviderModelList({
      config: openRouterConfig(),
      provider: "openrouter",
      xTitle: "test",
      verifyServingProviders: { scope: "catalog" },
      servingProviderCache: { path: cachePath, now: 1, refresh: true },
    });
    expect(endpointCalls).toBe(2);
  });

  it("throws when the cache file is not JSON", () => {
    const cachePath = tempCachePath();
    fs.writeFileSync(cachePath, "{", "utf8");
    expect(() => readOpenRouterServingProviderCache(cachePath)).toThrow(/Could not read/);
  });
});
